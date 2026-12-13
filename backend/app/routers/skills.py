from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..constants import LEVEL_RANKS
from ..database import get_db
from ..models import Profile, Skill, SkillResource, Task, UserSkill, WorkLog
from ..schemas import (
    PickForTodayRequest,
    SkillCreate,
    SkillLogMvsRequest,
    SkillMatrixOut,
    SkillOut,
    SkillResourceCreate,
    SkillResourceOut,
    SkillResourceUpdate,
    SkillUpdate,
    TaskOut,
    UserSkillOut,
    UserSkillPatch,
)
from ..services.skill_engine import increment_skill_bar, serialize_user_skill

router = APIRouter(tags=["skills"])


@router.get("/api/skills", response_model=List[SkillOut])
def list_skills(db: Session = Depends(get_db)):
    return db.query(Skill).order_by(Skill.category.asc(), Skill.name.asc()).all()


@router.post("/api/skills", response_model=SkillOut, status_code=201)
def create_skill(payload: SkillCreate, db: Session = Depends(get_db)):
    skill = Skill(**payload.model_dump())
    db.add(skill)
    db.flush()
    # Create default level-0 UserSkill cells for existing profiles
    for p in db.query(Profile).all():
        db.add(UserSkill(user_id=p.id, skill_id=skill.id, level=0, bar_progress_pct=0))
    db.commit()
    db.refresh(skill)
    return skill


@router.patch("/api/skills/{skill_id}", response_model=SkillOut)
def update_skill(skill_id: int, payload: SkillUpdate, db: Session = Depends(get_db)):
    skill = db.query(Skill).filter(Skill.id == skill_id).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(skill, k, v)
    db.commit()
    db.refresh(skill)
    return skill


@router.get("/api/skills/matrix", response_model=SkillMatrixOut)
def get_skill_matrix(db: Session = Depends(get_db)):
    profiles = db.query(Profile).order_by(Profile.id.asc()).all()
    skills = db.query(Skill).order_by(Skill.category.asc(), Skill.name.asc()).all()
    cells = [serialize_user_skill(us) for us in db.query(UserSkill).all()]
    return {
        "profiles": profiles,
        "skills": skills,
        "cells": cells,
        "level_ranks": {str(k): {"rank": v[0], "default_bar": v[1]} for k, v in LEVEL_RANKS.items()},
    }


@router.patch("/api/skills/matrix", response_model=UserSkillOut)
def patch_skill_matrix_cell(payload: UserSkillPatch, db: Session = Depends(get_db)):
    us = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == payload.user_id, UserSkill.skill_id == payload.skill_id)
        .first()
    )
    if not us:
        us = UserSkill(user_id=payload.user_id, skill_id=payload.skill_id)
        db.add(us)
        db.flush()

    data = payload.model_dump(exclude_unset=True, exclude={"user_id", "skill_id", "advance_level"})
    for k, v in data.items():
        setattr(us, k, v)

    if payload.advance_level and us.level < 16:
        us.level += 1
        us.bar_progress_pct = 0
        if us.level >= 2 and us.ramp_stage == "seed":
            us.ramp_stage = "sprout"
        elif us.level >= 5 and us.ramp_stage == "sprout":
            us.ramp_stage = "habit"

    db.commit()
    db.refresh(us)
    return serialize_user_skill(us)


@router.post("/api/skills/log-mvs", response_model=UserSkillOut)
def log_mvs_session(payload: SkillLogMvsRequest, db: Session = Depends(get_db)):
    us = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == payload.user_id, UserSkill.skill_id == payload.skill_id)
        .first()
    )
    if not us:
        us = UserSkill(user_id=payload.user_id, skill_id=payload.skill_id)
        db.add(us)
        db.flush()

    db.add(
        WorkLog(
            user_id=payload.user_id,
            skill_id=payload.skill_id,
            minutes_logged=payload.minutes_logged,
            progress_delta=0,
            timestamp=datetime.now(timezone.utc),
        )
    )
    increment_skill_bar(us, payload.minutes_logged)
    db.commit()
    db.refresh(us)
    return serialize_user_skill(us)


@router.post("/api/skills/pick-for-today", response_model=TaskOut, status_code=201)
def pick_skill_for_today(payload: PickForTodayRequest, db: Session = Depends(get_db)):
    skill = db.query(Skill).filter(Skill.id == payload.skill_id).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    us = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == payload.user_id, UserSkill.skill_id == payload.skill_id)
        .first()
    )
    est = 5 if payload.session_size == "mvs" else (10 if payload.session_size == "prep" else 20)
    label = "Quick MVS" if payload.session_size == "mvs" else ("Explore/Prep" if payload.session_size == "prep" else "Standard")
    notes = us.mvs_description if (us and us.mvs_description) else f"{label} session for {skill.name}"

    task = Task(
        title=f"{skill.name} — {label}",
        notes=notes,
        status="active",
        assignee_id=payload.user_id,
        skill_id=payload.skill_id,
        session_size=payload.session_size,
        manual_est_mins=est,
        daily_goal_mins=est,
        energy_level="low" if payload.session_size in ("mvs", "prep") else "med",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.post("/api/skills/{skill_id}/resources", response_model=SkillResourceOut, status_code=201)
def add_skill_resource(skill_id: int, payload: SkillResourceCreate, db: Session = Depends(get_db)):
    skill = db.query(Skill).filter(Skill.id == skill_id).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    res = SkillResource(skill_id=skill_id, **payload.model_dump())
    db.add(res)
    db.commit()
    db.refresh(res)
    return res


@router.patch("/api/skills/{skill_id}/resources/{resource_id}", response_model=SkillResourceOut)
def update_skill_resource(
    skill_id: int, resource_id: int, payload: SkillResourceUpdate, db: Session = Depends(get_db)
):
    res = (
        db.query(SkillResource)
        .filter(SkillResource.id == resource_id, SkillResource.skill_id == skill_id)
        .first()
    )
    if not res:
        raise HTTPException(status_code=404, detail="Resource not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(res, k, v)
    db.commit()
    db.refresh(res)
    return res


@router.delete("/api/skills/{skill_id}/resources/{resource_id}", status_code=204)
def delete_skill_resource(skill_id: int, resource_id: int, db: Session = Depends(get_db)):
    res = (
        db.query(SkillResource)
        .filter(SkillResource.id == resource_id, SkillResource.skill_id == skill_id)
        .first()
    )
    if not res:
        raise HTTPException(status_code=404, detail="Resource not found")
    db.delete(res)
    db.commit()
    return None
