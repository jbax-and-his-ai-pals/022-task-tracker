export type Role = "adult" | "preteen";
export type TaskStatus = "inbox" | "active" | "done" | "archived";
export type SessionSize = "mvs" | "standard" | "prep";
export type EnergyLevel = "low" | "med" | "high";
export type RampStage = "seed" | "sprout" | "habit";
export type ContextFilter = "all" | "10m" | "low_energy" | "quick_finish" | "try_new";
export type ViewTab = "today" | "brain_dump" | "projects" | "skill_matrix";

export interface Profile {
  id: number;
  name: string;
  role: Role;
  avatar_color: string;
  view_prefs_json: string;
}

export interface RecurrenceRule {
  id: number;
  task_id: number;
  mode: "fixed" | "rolling";
  interval_days: number | null;
  days_of_week: string | null;
}

export interface Task {
  id: number;
  title: string;
  notes: string | null;
  status: TaskStatus;
  parent_id: number | null;
  assignee_id: number | null;
  skill_id: number | null;
  session_size: SessionSize | null;
  progress_pct: number;
  daily_goal_pct: number | null;
  daily_goal_mins: number | null;
  manual_est_mins: number | null;
  calc_est_mins: number | null;
  energy_level: EnergyLevel;
  due_date: string | null;
  last_touched_at: string | null;
  created_at: string;
  recurrence_rule: RecurrenceRule | null;
  children: Task[];
}

export interface DashboardTaskItem {
  task: Task;
  effective_est_mins: number;
  heat_score: number;
  today_minutes_logged: number;
  today_progress_delta: number;
  daily_goal_met: boolean;
  project_title: string | null;
  step_index: number | null;
  step_total: number | null;
  assignee_name: string | null;
  skill_name: string | null;
}

export interface PreteenRoutineItem {
  task: Task;
  completed_today: boolean;
  today_minutes_logged: number;
}

export interface PreteenStrip {
  profile: Profile | null;
  routines: PreteenRoutineItem[];
  completed_count: number;
  total_count: number;
  streak_days: number;
}

export interface SkillResource {
  id: number;
  skill_id: number;
  title: string;
  url_or_app: string | null;
  status: "queued" | "active" | "done";
  notes: string | null;
}

export interface Skill {
  id: number;
  name: string;
  category: string;
  default_bars_json: string;
  resources: SkillResource[];
}

export interface UserSkill {
  id: number;
  user_id: number;
  skill_id: number;
  level: number;
  rank_name: string;
  rank_default_bar: string;
  bar_progress_pct: number;
  ready_to_level_up: boolean;
  next_bar_note: string | null;
  ramp_stage: RampStage;
  mvs_description: string | null;
  target_per_week: number;
  last_practiced_at: string | null;
  recency_state: "recent" | "warm" | "faded";
}

export interface SkillPulseItem {
  user_skill: UserSkill;
  skill: Skill;
  user_name: string;
  pulse_score: number;
}

export interface TodayDashboard {
  active_momentum: DashboardTaskItem[];
  preteen_routine_strip: PreteenStrip;
  skill_pulse: SkillPulseItem[];
}

export interface SkillMatrixPayload {
  profiles: Profile[];
  skills: Skill[];
  cells: UserSkill[];
  level_ranks: Record<string, { rank: string; default_bar: string }>;
}
