import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import RecurrenceRule, Task, UserSkill, WorkLog
from ..schemas import TaskCreate, TaskLogRequest, TaskLogResponse, TaskOut, TaskUpdate
from ..services.drift_engine import (
    advance_recurrence,
    effective_est_mins,
    matches_context_filter,
    recalculate_parent_rollups,
    recalculate_recurring_est,
)
from ..services.skill_engine import increment_skill_bar, serialize_user_skill

router = APIRouter(tags=["tasks"])


def _apply_recurrence(db: Session, task: Task, rec_in) -> None:
    days_json = json.dumps(rec_in.days_of_week) if rec_in.days_of_week else None
    if task.recurrence_rule:
        task.recurrence_rule.mode = rec_in.mode
        task.recurrence_rule.interval_days = rec_in.interval_days
        task.recurrence_rule.days_of_week = days_json
    else:
        rule = RecurrenceRule(
            task_id=task.id,
            mode=rec_in.mode,
            interval_days=rec_in.interval_days,
            days_of_week=days_json,
        )
        db.add(rule)


@router.get("/api/tasks", response_model=List[TaskOut])
def list_tasks(
    assignee_id: Optional[int] = Query(default=None),
    status: Optional[str] = Query(default=None),
    context_filter: Optional[str] = Query(default=None),
    top_level_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    q = db.query(Task)
    if assignee_id is not None:
        q = q.filter(Task.assignee_id == assignee_id)
    if status is not None:
        q = q.filter(Task.status == status)
    if top_level_only:
        q = q.filter(Task.parent_id.is_(None))
    tasks = q.order_by(Task.id.asc()).all()

    if context_filter and context_filter != "all":
        user_skills = {(us.user_id, us.skill_id): us for us in db.query(UserSkill).all()}
        filtered = []
        for t in tasks:
            us = user_skills.get((t.assignee_id, t.skill_id)) if t.assignee_id and t.skill_id else None
            if matches_context_filter(t, effective_est_mins(t), context_filter, us):
                filtered.append(t)
        return filtered
    return tasks


@router.post("/api/tasks", response_model=TaskOut, status_code=201)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    data = payload.model_dump(exclude={"recurrence"})
    task = Task(**data)
    db.add(task)
    db.flush()

    if payload.recurrence:
        _apply_recurrence(db, task, payload.recurrence)

    db.commit()
    db.refresh(task)
    if task.parent_id:
        recalculate_parent_rollups(db, task.parent_id)
        db.commit()
        db.refresh(task)
    return task


@router.patch("/api/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    old_parent_id = task.parent_id
    data = payload.model_dump(exclude_unset=True, exclude={"recurrence"})
    for k, v in data.items():
        setattr(task, k, v)

    if payload.recurrence is not None:
        _apply_recurrence(db, task, payload.recurrence)

    db.commit()
    db.refresh(task)

    if old_parent_id:
        recalculate_parent_rollups(db, old_parent_id)
    if task.parent_id and task.parent_id != old_parent_id:
        recalculate_parent_rollups(db, task.parent_id)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    parent_id = task.parent_id
    db.delete(task)
    db.commit()
    if parent_id:
        recalculate_parent_rollups(db, parent_id)
        db.commit()
    return None


@router.post("/api/tasks/{task_id}/log", response_model=TaskLogResponse)
def log_task_work(task_id: int, payload: TaskLogRequest, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    now = datetime.now(timezone.utc)
    user_id = payload.user_id or task.assignee_id
    delta = payload.progress_delta
    if payload.mark_done:
        delta = max(delta, 100 - task.progress_pct)

    log = WorkLog(
        task_id=task.id,
        user_id=user_id,
        skill_id=task.skill_id,
        minutes_logged=payload.minutes_logged,
        progress_delta=delta,
        timestamp=now,
    )
    db.add(log)

    task.last_touched_at = now
    task.progress_pct = min(100, task.progress_pct + delta)

    completed_cycle = False
    if payload.mark_done or task.progress_pct >= 100:
        completed_cycle = True
        if task.recurrence_rule:
            recalculate_recurring_est(db, task)
            advance_recurrence(task, task.recurrence_rule)
        else:
            task.status = "done"
            task.progress_pct = 100

    skill_updated = None
    if task.skill_id and user_id:
        us = (
            db.query(UserSkill)
            .filter(UserSkill.user_id == user_id, UserSkill.skill_id == task.skill_id)
            .first()
        )
        if us:
            mins = payload.minutes_logged if payload.minutes_logged > 0 else 5
            increment_skill_bar(us, mins)
            db.flush()
            skill_updated = serialize_user_skill(us)

    db.flush()
    if task.parent_id:
        recalculate_parent_rollups(db, task.parent_id)

    db.commit()
    db.refresh(task)
    return {
        "task": task,
        "completed_cycle": completed_cycle,
        "skill_updated": skill_updated,
    }
