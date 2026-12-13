from datetime import datetime, timezone
from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False)
    avatar_color = Column(String(30), default="#0d9488")
    view_prefs_json = Column(Text, default="{}")

    __table_args__ = (
        CheckConstraint("role IN ('adult', 'preteen')", name="ck_profile_role"),
    )

    tasks = relationship("Task", back_populates="assignee")
    user_skills = relationship("UserSkill", back_populates="user", cascade="all, delete-orphan")


class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    default_bars_json = Column(Text, default="{}")

    user_skills = relationship("UserSkill", back_populates="skill", cascade="all, delete-orphan")
    resources = relationship("SkillResource", back_populates="skill", cascade="all, delete-orphan")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    notes = Column(Text, nullable=True)
    status = Column(String(20), default="active", nullable=False)
    parent_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True)
    assignee_id = Column(Integer, ForeignKey("profiles.id"), nullable=True)
    skill_id = Column(Integer, ForeignKey("skills.id"), nullable=True)
    session_size = Column(String(20), nullable=True)
    progress_pct = Column(Integer, default=0, nullable=False)
    daily_goal_pct = Column(Integer, nullable=True)
    daily_goal_mins = Column(Integer, nullable=True)
    manual_est_mins = Column(Integer, nullable=True)
    calc_est_mins = Column(Integer, nullable=True)
    energy_level = Column(String(10), default="med", nullable=False)
    due_date = Column(DateTime(timezone=True), nullable=True)
    last_touched_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("status IN ('inbox', 'active', 'done', 'archived')", name="ck_task_status"),
        CheckConstraint(
            "session_size IS NULL OR session_size IN ('mvs', 'standard', 'prep')",
            name="ck_task_session_size",
        ),
        CheckConstraint("energy_level IN ('low', 'med', 'high')", name="ck_task_energy"),
    )

    assignee = relationship("Profile", back_populates="tasks")
    skill = relationship("Skill")
    parent = relationship("Task", remote_side=[id], back_populates="children")
    children = relationship("Task", back_populates="parent", cascade="all, delete-orphan")
    recurrence_rule = relationship(
        "RecurrenceRule", back_populates="task", uselist=False, cascade="all, delete-orphan"
    )
    work_logs = relationship("WorkLog", back_populates="task", cascade="all, delete-orphan")


class RecurrenceRule(Base):
    __tablename__ = "recurrence_rules"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, unique=True)
    mode = Column(String(20), nullable=False)
    interval_days = Column(Integer, nullable=True)
    days_of_week = Column(Text, nullable=True)  # JSON array e.g. ["mon","wed","fri"]

    __table_args__ = (
        CheckConstraint("mode IN ('fixed', 'rolling')", name="ck_recurrence_mode"),
    )

    task = relationship("Task", back_populates="recurrence_rule")


class WorkLog(Base):
    __tablename__ = "work_logs"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True)
    user_id = Column(Integer, ForeignKey("profiles.id"), nullable=True)
    skill_id = Column(Integer, ForeignKey("skills.id"), nullable=True)
    minutes_logged = Column(Integer, default=0, nullable=False)
    progress_delta = Column(Integer, default=0, nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    task = relationship("Task", back_populates="work_logs")


class UserSkill(Base):
    __tablename__ = "user_skills"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    level = Column(Integer, default=0, nullable=False)
    bar_progress_pct = Column(Integer, default=0, nullable=False)
    next_bar_note = Column(Text, nullable=True)
    ramp_stage = Column(String(20), default="seed", nullable=False)
    mvs_description = Column(Text, nullable=True)
    target_per_week = Column(Integer, default=2, nullable=False)
    last_practiced_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint("level BETWEEN 0 AND 16", name="ck_user_skill_level"),
        CheckConstraint("ramp_stage IN ('seed', 'sprout', 'habit')", name="ck_user_skill_ramp"),
        UniqueConstraint("user_id", "skill_id", name="uq_user_skill"),
    )

    user = relationship("Profile", back_populates="user_skills")
    skill = relationship("Skill", back_populates="user_skills")


class SkillResource(Base):
    __tablename__ = "skill_resources"

    id = Column(Integer, primary_key=True, index=True)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    url_or_app = Column(String(500), nullable=True)
    status = Column(String(20), default="queued", nullable=False)
    notes = Column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint("status IN ('queued', 'active', 'done')", name="ck_resource_status"),
    )

    skill = relationship("Skill", back_populates="resources")


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(100), primary_key=True)
    value = Column(Text, nullable=False)
