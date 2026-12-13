from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


# --- Profiles & Settings ---
class ProfileBase(BaseModel):
    name: str
    role: Literal["adult", "preteen"]
    avatar_color: str = "#0d9488"
    view_prefs_json: str = "{}"


class ProfileCreate(ProfileBase):
    pass


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[Literal["adult", "preteen"]] = None
    avatar_color: Optional[str] = None
    view_prefs_json: Optional[str] = None


class ProfileOut(ProfileBase):
    id: int
    model_config = ConfigDict(from_attributes=True)


class PinVerifyRequest(BaseModel):
    pin: str


class PinUpdateRequest(BaseModel):
    current_pin: str
    new_pin: str = Field(min_length=4, max_length=8)


# --- Recurrence ---
class RecurrenceRuleIn(BaseModel):
    mode: Literal["fixed", "rolling"]
    interval_days: Optional[int] = None
    days_of_week: Optional[List[str]] = None


class RecurrenceRuleOut(BaseModel):
    id: int
    task_id: int
    mode: Literal["fixed", "rolling"]
    interval_days: Optional[int] = None
    days_of_week: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# --- Tasks ---
class TaskBase(BaseModel):
    title: str
    notes: Optional[str] = None
    status: Literal["inbox", "active", "done", "archived"] = "active"
    parent_id: Optional[int] = None
    assignee_id: Optional[int] = None
    skill_id: Optional[int] = None
    session_size: Optional[Literal["mvs", "standard", "prep"]] = None
    progress_pct: int = Field(default=0, ge=0, le=100)
    daily_goal_pct: Optional[int] = Field(default=None, ge=1, le=100)
    daily_goal_mins: Optional[int] = Field(default=None, ge=1)
    manual_est_mins: Optional[int] = Field(default=None, ge=1)
    energy_level: Literal["low", "med", "high"] = "med"
    due_date: Optional[datetime] = None


class TaskCreate(TaskBase):
    recurrence: Optional[RecurrenceRuleIn] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[Literal["inbox", "active", "done", "archived"]] = None
    parent_id: Optional[int] = None
    assignee_id: Optional[int] = None
    skill_id: Optional[int] = None
    session_size: Optional[Literal["mvs", "standard", "prep"]] = None
    progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
    daily_goal_pct: Optional[int] = Field(default=None, ge=1, le=100)
    daily_goal_mins: Optional[int] = Field(default=None, ge=1)
    manual_est_mins: Optional[int] = Field(default=None, ge=1)
    energy_level: Optional[Literal["low", "med", "high"]] = None
    due_date: Optional[datetime] = None
    recurrence: Optional[RecurrenceRuleIn] = None


class TaskOut(TaskBase):
    id: int
    calc_est_mins: Optional[int] = None
    last_touched_at: Optional[datetime] = None
    created_at: datetime
    recurrence_rule: Optional[RecurrenceRuleOut] = None
    children: List["TaskOut"] = []
    model_config = ConfigDict(from_attributes=True)


TaskOut.model_rebuild()


class TaskLogRequest(BaseModel):
    minutes_logged: int = Field(default=0, ge=0)
    progress_delta: int = Field(default=0, ge=0, le=100)
    mark_done: bool = False
    user_id: Optional[int] = None


class TaskLogResponse(BaseModel):
    task: TaskOut
    completed_cycle: bool = False
    skill_updated: Optional["UserSkillOut"] = None


# --- Skills & Matrix ---
class SkillBase(BaseModel):
    name: str
    category: str
    default_bars_json: str = "{}"


class SkillCreate(SkillBase):
    pass


class SkillUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    default_bars_json: Optional[str] = None


class SkillResourceBase(BaseModel):
    title: str
    url_or_app: Optional[str] = None
    status: Literal["queued", "active", "done"] = "queued"
    notes: Optional[str] = None


class SkillResourceCreate(SkillResourceBase):
    pass


class SkillResourceUpdate(BaseModel):
    title: Optional[str] = None
    url_or_app: Optional[str] = None
    status: Optional[Literal["queued", "active", "done"]] = None
    notes: Optional[str] = None


class SkillResourceOut(SkillResourceBase):
    id: int
    skill_id: int
    model_config = ConfigDict(from_attributes=True)


class SkillOut(SkillBase):
    id: int
    resources: List[SkillResourceOut] = []
    model_config = ConfigDict(from_attributes=True)


class UserSkillOut(BaseModel):
    id: int
    user_id: int
    skill_id: int
    level: int
    rank_name: str
    rank_default_bar: str
    bar_progress_pct: int
    ready_to_level_up: bool
    next_bar_note: Optional[str] = None
    ramp_stage: Literal["seed", "sprout", "habit"]
    mvs_description: Optional[str] = None
    target_per_week: int
    last_practiced_at: Optional[datetime] = None
    recency_state: Literal["recent", "warm", "faded"]
    model_config = ConfigDict(from_attributes=True)


class UserSkillPatch(BaseModel):
    user_id: int
    skill_id: int
    level: Optional[int] = Field(default=None, ge=0, le=16)
    bar_progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
    next_bar_note: Optional[str] = None
    ramp_stage: Optional[Literal["seed", "sprout", "habit"]] = None
    mvs_description: Optional[str] = None
    target_per_week: Optional[int] = Field(default=None, ge=1, le=14)
    advance_level: bool = False


class SkillMatrixOut(BaseModel):
    profiles: List[ProfileOut]
    skills: List[SkillOut]
    cells: List[UserSkillOut]
    level_ranks: dict


class SkillLogMvsRequest(BaseModel):
    user_id: int
    skill_id: int
    minutes_logged: int = Field(default=5, ge=1, le=240)


class PickForTodayRequest(BaseModel):
    user_id: int
    skill_id: int
    session_size: Literal["mvs", "standard", "prep"] = "mvs"


# --- Dashboard ---
class DashboardTaskItem(BaseModel):
    task: TaskOut
    effective_est_mins: int
    heat_score: float
    today_minutes_logged: int
    today_progress_delta: int
    daily_goal_met: bool
    project_title: Optional[str] = None
    step_index: Optional[int] = None
    step_total: Optional[int] = None
    assignee_name: Optional[str] = None
    skill_name: Optional[str] = None


class PreteenRoutineItem(BaseModel):
    task: TaskOut
    completed_today: bool
    today_minutes_logged: int


class PreteenStripOut(BaseModel):
    profile: Optional[ProfileOut] = None
    routines: List[PreteenRoutineItem] = []
    completed_count: int = 0
    total_count: int = 0
    streak_days: int = 0


class SkillPulseItem(BaseModel):
    user_skill: UserSkillOut
    skill: SkillOut
    user_name: str
    pulse_score: float


class TodayDashboardOut(BaseModel):
    active_momentum: List[DashboardTaskItem]
    preteen_routine_strip: PreteenStripOut
    skill_pulse: List[SkillPulseItem]


# --- Assistant ---
class AssistantSuggestRequest(BaseModel):
    mode: Literal["breakdown", "skill_drill"]
    title: str
    notes: Optional[str] = None
    skill_name: Optional[str] = None
    level: Optional[int] = None


class AssistantSuggestResponse(BaseModel):
    suggestions: List[str]
    source: Literal["llm", "deterministic"]
