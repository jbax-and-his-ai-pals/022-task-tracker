import type {
  ContextFilter,
  Profile,
  SessionSize,
  SkillMatrixPayload,
  SkillResource,
  Task,
  TodayDashboard,
  UserSkill,
} from "./types";

const BASE = "/api";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  getProfiles: () => req<Profile[]>("/profiles"),
  verifyPin: (pin: string) =>
    req<{ valid: boolean }>("/settings/verify-pin", {
      method: "POST",
      body: JSON.stringify({ pin }),
    }),

  getTodayDashboard: (assigneeId: number | null, contextFilter: ContextFilter) => {
    const params = new URLSearchParams();
    if (assigneeId !== null) params.set("assignee_id", String(assigneeId));
    if (contextFilter) params.set("context_filter", contextFilter);
    return req<TodayDashboard>(`/dashboard/today?${params.toString()}`);
  },

  getTasks: (params?: { status?: string; assignee_id?: number | null; top_level_only?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.assignee_id !== undefined && params.assignee_id !== null) {
      sp.set("assignee_id", String(params.assignee_id));
    }
    if (params?.top_level_only) sp.set("top_level_only", "true");
    return req<Task[]>(`/tasks?${sp.toString()}`);
  },

  createTask: (payload: Partial<Task> & { title: string }) =>
    req<Task>("/tasks", { method: "POST", body: JSON.stringify(payload) }),

  updateTask: (id: number, payload: Partial<Task>) =>
    req<Task>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  deleteTask: (id: number) => req<void>(`/tasks/${id}`, { method: "DELETE" }),

  logTask: (
    id: number,
    payload: { minutes_logged?: number; progress_delta?: number; mark_done?: boolean; user_id?: number | null }
  ) =>
    req<{ task: Task; completed_cycle: boolean; skill_updated: UserSkill | null }>(
      `/tasks/${id}/log`,
      { method: "POST", body: JSON.stringify(payload) }
    ),

  getSkillMatrix: () => req<SkillMatrixPayload>("/skills/matrix"),

  patchSkillCell: (payload: {
    user_id: number;
    skill_id: number;
    level?: number;
    bar_progress_pct?: number;
    next_bar_note?: string;
    ramp_stage?: string;
    mvs_description?: string;
    target_per_week?: number;
    advance_level?: boolean;
  }) => req<UserSkill>("/skills/matrix", { method: "PATCH", body: JSON.stringify(payload) }),

  logSkillMvs: (user_id: number, skill_id: number, minutes_logged = 5) =>
    req<UserSkill>("/skills/log-mvs", {
      method: "POST",
      body: JSON.stringify({ user_id, skill_id, minutes_logged }),
    }),

  pickSkillForToday: (user_id: number, skill_id: number, session_size: SessionSize) =>
    req<Task>("/skills/pick-for-today", {
      method: "POST",
      body: JSON.stringify({ user_id, skill_id, session_size }),
    }),

  addSkillResource: (skill_id: number, payload: { title: string; url_or_app?: string; status?: string }) =>
    req<SkillResource>(`/skills/${skill_id}/resources`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateSkillResource: (skill_id: number, resource_id: number, payload: Partial<SkillResource>) =>
    req<SkillResource>(`/skills/${skill_id}/resources/${resource_id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  suggestAssistant: (payload: {
    mode: "breakdown" | "skill_drill";
    title: string;
    notes?: string | null;
    skill_name?: string | null;
    level?: number | null;
  }) =>
    req<{ suggestions: string[]; source: string }>("/assistant/suggest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
