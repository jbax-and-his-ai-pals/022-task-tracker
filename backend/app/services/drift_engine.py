import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from ..models import Profile, RecurrenceRule, Skill, Task, UserSkill, WorkLog
from .skill_engine import serialize_user_skill

DAY_MAP = {
    "mon": 0,
    "tue": 1,
    "wed": 2,
    "thu": 3,
    "fri": 4,
    "sat": 5,
    "sun": 6,
}


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _today_start_utc() -> datetime:
    now = datetime.now(timezone.utc)
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def effective_est_mins(task: Task) -> int:
    if task.calc_est_mins is not None and task.calc_est_mins > 0:
        return task.calc_est_mins
    if task.manual_est_mins is not None and task.manual_est_mins > 0:
        return task.manual_est_mins
    return 15


def recalculate_parent_rollups(db: Session, parent_id: Optional[int]) -> None:
    """Walk up parent_id chain, recomputing calc_est_mins (sum of uncompleted children)
    and progress_pct (mean of children's progress_pct).
    """
    current_id = parent_id
    visited = set()
    while current_id is not None and current_id not in visited:
        visited.add(current_id)
        parent = db.query(Task).filter(Task.id == current_id).first()
        if not parent:
            break
        children = db.query(Task).filter(Task.parent_id == parent.id, Task.status != "archived").all()
        if children:
            uncompleted = [c for c in children if c.status != "done" and c.progress_pct < 100]
            parent.calc_est_mins = sum(effective_est_mins(c) for c in uncompleted) if uncompleted else 0
            parent.progress_pct = int(round(sum(c.progress_pct for c in children) / len(children)))
            if all(c.status == "done" for c in children):
                parent.status = "done"
                parent.progress_pct = 100
        current_id = parent.parent_id


def recalculate_recurring_est(db: Session, task: Task) -> None:
    """Rolling average of total WorkLog.minutes_logged across the last 5 completed cycles."""
    logs = (
        db.query(WorkLog)
        .filter(WorkLog.task_id == task.id, WorkLog.minutes_logged > 0)
        .order_by(WorkLog.timestamp.desc())
        .limit(5)
        .all()
    )
    if logs:
        avg = int(round(sum(l.minutes_logged for l in logs) / len(logs)))
        if avg > 0:
            task.calc_est_mins = avg


def advance_recurrence(task: Task, rule: RecurrenceRule) -> None:
    """Reset progress_pct = 0 and set next due_date without accumulating overdue debt."""
    now = datetime.now(timezone.utc)
    task.progress_pct = 0
    task.status = "active"

    if rule.mode == "rolling":
        days = rule.interval_days or 7
        task.due_date = now + timedelta(days=days)
        return

    # Fixed mode
    if rule.days_of_week:
        try:
            days_list = json.loads(rule.days_of_week)
            target_weekdays = sorted({DAY_MAP[d.lower()] for d in days_list if d.lower() in DAY_MAP})
            if target_weekdays:
                today_wd = now.weekday()
                for offset in range(1, 8):
                    if (today_wd + offset) % 7 in target_weekdays:
                        task.due_date = now + timedelta(days=offset)
                        return
        except (ValueError, TypeError):
            pass

    days = rule.interval_days or 1
    task.due_date = now + timedelta(days=days)


def compute_heat_score(task: Task, user_skill: Optional[UserSkill] = None) -> float:
    now = datetime.now(timezone.utc)
    ref_time = _ensure_utc(task.last_touched_at) or _ensure_utc(task.created_at) or now
    days_since = max(0.0, (now - ref_time).total_seconds() / 86400.0)

    score = min(40.0, days_since * 4.0)

    # Quick-finish bonus
    if task.progress_pct >= 70:
        score += 25.0

    # Friction / Ramp-up bonus for seed-stage skills or MVS/prep
    if user_skill and user_skill.ramp_stage == "seed" and task.session_size in ("mvs", "prep"):
        score += 18.0
    elif task.session_size == "mvs":
        score += 10.0

    return round(score, 2)


def matches_context_filter(
    task: Task,
    eff_mins: int,
    context_filter: str,
    user_skill: Optional[UserSkill] = None,
) -> bool:
    if not context_filter or context_filter == "all":
        return True
    if context_filter == "10m":
        return eff_mins <= 15 or task.session_size == "mvs"
    if context_filter == "low_energy":
        return task.energy_level == "low" or task.progress_pct >= 75
    if context_filter == "quick_finish":
        return task.progress_pct >= 70
    if context_filter == "try_new":
        is_seed = user_skill is not None and user_skill.ramp_stage == "seed"
        is_untouched = task.last_touched_at is None and task.progress_pct == 0
        return is_seed or is_untouched
    return True


def _today_log_stats(db: Session, task_id: int) -> Tuple[int, int]:
    start = _today_start_utc()
    logs = (
        db.query(WorkLog)
        .filter(WorkLog.task_id == task_id, WorkLog.timestamp >= start)
        .all()
    )
    mins = sum(l.minutes_logged for l in logs)
    delta = sum(l.progress_delta for l in logs)
    return mins, delta


def _compute_preteen_streak(db: Session, preteen_id: int) -> int:
    """Count consecutive days (ending today or yesterday) with >=1 logged routine touch."""
    logs = (
        db.query(WorkLog)
        .filter(WorkLog.user_id == preteen_id)
        .order_by(WorkLog.timestamp.desc())
        .limit(100)
        .all()
    )
    if not logs:
        return 0
    logged_dates = {_ensure_utc(l.timestamp).date() for l in logs if l.timestamp is not None}
    today = datetime.now(timezone.utc).date()
    streak = 0
    cursor = today if today in logged_dates else today - timedelta(days=1)
    while cursor in logged_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def build_today_dashboard(
    db: Session,
    assignee_id: Optional[int] = None,
    context_filter: str = "all",
) -> dict:
    profiles = {p.id: p for p in db.query(Profile).all()}
    skills = {s.id: s for s in db.query(Skill).all()}
    user_skills_map = {
        (us.user_id, us.skill_id): us for us in db.query(UserSkill).all()
    }

    active_tasks_q = db.query(Task).filter(Task.status == "active")
    if assignee_id is not None:
        active_tasks_q = active_tasks_q.filter(Task.assignee_id == assignee_id)
    active_tasks = active_tasks_q.all()

    # Identify parent projects (tasks that have children)
    all_children = db.query(Task).filter(Task.parent_id.isnot(None), Task.status != "archived").all()
    children_by_parent = {}
    for c in all_children:
        children_by_parent.setdefault(c.parent_id, []).append(c)

    candidate_items = []
    seen_task_ids = set()

    for t in active_tasks:
        # Skip subtasks here; they are surfaced via their parent's "next single uncompleted subtask"
        if t.parent_id is not None:
            continue

        if t.id in children_by_parent:
            kids = sorted(children_by_parent[t.id], key=lambda x: x.id)
            uncompleted = [k for k in kids if k.status == "active" and k.progress_pct < 100]
            if uncompleted:
                next_sub = uncompleted[0]
                if next_sub.id not in seen_task_ids:
                    seen_task_ids.add(next_sub.id)
                    step_idx = kids.index(next_sub) + 1
                    candidate_items.append((next_sub, t.title, step_idx, len(kids)))
        else:
            if t.id not in seen_task_ids:
                seen_task_ids.add(t.id)
                candidate_items.append((t, None, None, None))

    momentum_list = []
    for task_obj, proj_title, step_idx, step_total in candidate_items:
        us = None
        if task_obj.assignee_id and task_obj.skill_id:
            us = user_skills_map.get((task_obj.assignee_id, task_obj.skill_id))
        eff_mins = effective_est_mins(task_obj)
        if not matches_context_filter(task_obj, eff_mins, context_filter, us):
            continue

        today_mins, today_delta = _today_log_stats(db, task_obj.id)
        daily_goal_met = False
        if task_obj.daily_goal_mins and today_mins >= task_obj.daily_goal_mins:
            daily_goal_met = True
        if task_obj.daily_goal_pct and today_delta >= task_obj.daily_goal_pct:
            daily_goal_met = True

        heat = compute_heat_score(task_obj, us)
        # Dimmed items sort lower so fresh items stay in spotlight
        sort_heat = heat - (50.0 if daily_goal_met else 0.0)

        momentum_list.append({
            "task": task_obj,
            "effective_est_mins": eff_mins,
            "heat_score": heat,
            "_sort_heat": sort_heat,
            "today_minutes_logged": today_mins,
            "today_progress_delta": today_delta,
            "daily_goal_met": daily_goal_met,
            "project_title": proj_title,
            "step_index": step_idx,
            "step_total": step_total,
            "assignee_name": profiles[task_obj.assignee_id].name if task_obj.assignee_id in profiles else None,
            "skill_name": skills[task_obj.skill_id].name if task_obj.skill_id in skills else None,
        })

    momentum_list.sort(key=lambda x: x["_sort_heat"], reverse=True)
    for item in momentum_list:
        item.pop("_sort_heat", None)

    # Preteen Routine Strip
    preteen_profiles = [p for p in profiles.values() if p.role == "preteen"]
    preteen_profile = preteen_profiles[0] if preteen_profiles else None
    preteen_routines = []
    completed_count = 0
    streak_days = 0
    if preteen_profile:
        p_tasks = (
            db.query(Task)
            .filter(
                Task.assignee_id == preteen_profile.id,
                Task.status.in_(["active", "done"]),
                Task.parent_id.is_(None),
            )
            .order_by(Task.id.asc())
            .all()
        )
        for pt in p_tasks:
            t_mins, t_delta = _today_log_stats(db, pt.id)
            done_today = pt.status == "done" or pt.progress_pct >= 100 or t_mins > 0 or t_delta > 0
            if done_today:
                completed_count += 1
            preteen_routines.append({
                "task": pt,
                "completed_today": done_today,
                "today_minutes_logged": t_mins,
            })
        streak_days = _compute_preteen_streak(db, preteen_profile.id)

    # Skill Pulse (2-3 suggested skills based on recency/cadence)
    pulse_candidates = []
    now = datetime.now(timezone.utc)
    for us in user_skills_map.values():
        if assignee_id is not None and us.user_id != assignee_id:
            continue
        last_p = _ensure_utc(us.last_practiced_at)
        days_since = (now - last_p).total_seconds() / 86400.0 if last_p else 30.0
        pulse_score = round(days_since * (us.target_per_week / 2.0) + (5.0 if us.ramp_stage == "seed" else 0.0), 2)
        skill_obj = skills.get(us.skill_id)
        user_obj = profiles.get(us.user_id)
        if skill_obj and user_obj:
            pulse_candidates.append({
                "user_skill": serialize_user_skill(us),
                "skill": skill_obj,
                "user_name": user_obj.name,
                "pulse_score": pulse_score,
            })
    pulse_candidates.sort(key=lambda x: x["pulse_score"], reverse=True)

    return {
        "active_momentum": momentum_list,
        "preteen_routine_strip": {
            "profile": preteen_profile,
            "routines": preteen_routines,
            "completed_count": completed_count,
            "total_count": len(preteen_routines),
            "streak_days": streak_days,
        },
        "skill_pulse": pulse_candidates[:3],
    }
