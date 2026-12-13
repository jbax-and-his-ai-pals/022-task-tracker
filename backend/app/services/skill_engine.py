from datetime import datetime, timezone
from typing import Literal
from ..constants import LEVEL_RANKS
from ..models import UserSkill


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def recency_state(last_practiced_at: datetime | None) -> Literal["recent", "warm", "faded"]:
    dt = _ensure_utc(last_practiced_at)
    if dt is None:
        return "faded"
    days = (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0
    if days <= 7:
        return "recent"
    if days <= 21:
        return "warm"
    return "faded"


def increment_skill_bar(user_skill: UserSkill, minutes_logged: int) -> UserSkill:
    """Advance bar_progress_pct using a faster curve at levels 0-4 and slower at 5+.
    Never decays levels; caps bar_progress_pct at 100 and lets UI offer 1-tap level-up.
    """
    mins = max(1, minutes_logged)
    if user_skill.level <= 4:
        delta = max(12, mins * 3)
    else:
        delta = max(5, int(round(mins * 1.2)))

    user_skill.bar_progress_pct = min(100, user_skill.bar_progress_pct + delta)
    user_skill.last_practiced_at = datetime.now(timezone.utc)
    return user_skill


def serialize_user_skill(us: UserSkill) -> dict:
    rank_name, rank_default_bar = LEVEL_RANKS.get(us.level, ("Unknown", ""))
    return {
        "id": us.id,
        "user_id": us.user_id,
        "skill_id": us.skill_id,
        "level": us.level,
        "rank_name": rank_name,
        "rank_default_bar": rank_default_bar,
        "bar_progress_pct": us.bar_progress_pct,
        "ready_to_level_up": us.bar_progress_pct >= 100 and us.level < 16,
        "next_bar_note": us.next_bar_note,
        "ramp_stage": us.ramp_stage,
        "mvs_description": us.mvs_description,
        "target_per_week": us.target_per_week,
        "last_practiced_at": us.last_practiced_at,
        "recency_state": recency_state(us.last_practiced_at),
    }
