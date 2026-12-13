import { Check, Clock, Flame, Sparkles } from "lucide-react";
import type { DashboardTaskItem } from "../types";

interface TaskCardProps {
  item: DashboardTaskItem;
  onLog: (taskId: number, payload: { minutes_logged?: number; progress_delta?: number; mark_done?: boolean }) => void;
}

export function TaskCard({ item, onLog }: TaskCardProps) {
  const { task, effective_est_mins, daily_goal_met, project_title, step_index, step_total, assignee_name, skill_name } = item;

  return (
    <div
      className={`rounded-3xl border p-4 transition ${
        daily_goal_met
          ? "border-slate-200 bg-slate-100/70 opacity-70"
          : "border-slate-200 bg-white shadow-sm"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {project_title && (
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                {project_title} · Step {step_index} of {step_total}
              </span>
            )}
            {skill_name && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                <Sparkles className="h-3.5 w-3.5" />
                {skill_name}
              </span>
            )}
            {assignee_name && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {assignee_name}
              </span>
            )}
            {daily_goal_met && (
              <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                Daily goal met
              </span>
            )}
          </div>
          <h3 className="text-lg font-bold text-slate-900">{task.title}</h3>
        </div>

        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5">
            <Clock className="h-4 w-4" />
            ~{effective_est_mins}m
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-amber-800">
            <Flame className="h-4 w-4" />
            {task.progress_pct}%
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-teal-500 transition-all duration-300"
          style={{ width: `${Math.min(100, task.progress_pct)}%` }}
        />
      </div>

      {/* 1-Tap Touch Increments (56px+ height) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onLog(task.id, { minutes_logged: 10, progress_delta: 20 })}
          className="min-h-[56px] min-w-[56px] flex-1 rounded-2xl bg-slate-100 px-4 text-sm font-bold text-slate-800 hover:bg-slate-200 active:scale-[0.98]"
        >
          +10m
        </button>
        <button
          type="button"
          onClick={() => onLog(task.id, { minutes_logged: 5, progress_delta: 25 })}
          className="min-h-[56px] min-w-[56px] flex-1 rounded-2xl bg-slate-100 px-4 text-sm font-bold text-slate-800 hover:bg-slate-200 active:scale-[0.98]"
        >
          +25%
        </button>
        <button
          type="button"
          onClick={() => onLog(task.id, { minutes_logged: 5, progress_delta: 10 })}
          className="min-h-[56px] min-w-[56px] flex-1 rounded-2xl bg-teal-50 px-4 text-sm font-bold text-teal-800 hover:bg-teal-100 active:scale-[0.98]"
        >
          Did a bit
        </button>
        <button
          type="button"
          onClick={() => onLog(task.id, { minutes_logged: effective_est_mins, mark_done: true })}
          className="flex min-h-[56px] min-w-[56px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-teal-600 px-4 text-sm font-bold text-white hover:bg-teal-500 active:scale-[0.98]"
        >
          <Check className="h-5 w-5" />
          <span>Done</span>
        </button>
      </div>
    </div>
  );
}
