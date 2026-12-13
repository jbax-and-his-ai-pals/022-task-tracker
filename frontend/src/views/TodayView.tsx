import { useState } from "react";
import { Award, CheckCircle2, ChevronDown, ChevronUp, Sparkles, Zap } from "lucide-react";
import type { ContextFilter, SessionSize, TodayDashboard } from "../types";
import { TaskCard } from "./TaskCard";

interface TodayViewProps {
  dashboard: TodayDashboard;
  contextFilter: ContextFilter;
  onChangeFilter: (f: ContextFilter) => void;
  onLogTask: (taskId: number, payload: { minutes_logged?: number; progress_delta?: number; mark_done?: boolean }) => void;
  onPickSkill: (userId: number, skillId: number, size: SessionSize) => void;
}

const FILTERS: { id: ContextFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "10m", label: "I have 10m" },
  { id: "low_energy", label: "Low Energy" },
  { id: "quick_finish", label: "Quick Finish" },
  { id: "try_new", label: "Try Something New" },
];

export function TodayView({
  dashboard,
  contextFilter,
  onChangeFilter,
  onLogTask,
  onPickSkill,
}: TodayViewProps) {
  const [showAll, setShowAll] = useState(false);

  const items = dashboard.active_momentum;
  const visibleItems = showAll ? items : items.slice(0, 6);
  const strip = dashboard.preteen_routine_strip;
  const stripPct = strip.total_count > 0 ? Math.round((strip.completed_count / strip.total_count) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Quick Context Filter Bar */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Context filters">
        {FILTERS.map((f) => {
          const active = contextFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFilter(f.id)}
              className={`min-h-[56px] min-w-[56px] rounded-2xl px-5 text-base font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* 3-Zone Landscape Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Main Column: Active Momentum */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Zap className="h-5 w-5 text-teal-600" />
              Active Momentum
            </h2>
            <span className="text-sm font-semibold text-slate-500">
              {items.length} active
            </span>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
              No tasks match this filter right now. Try switching filters or picking a Skill Pulse!
            </div>
          ) : (
            <div className="space-y-3">
              {visibleItems.map((item) => (
                <TaskCard key={item.task.id} item={item} onLog={onLogTask} />
              ))}
            </div>
          )}

          {items.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-100"
            >
              {showAll ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
              <span>{showAll ? "Show fewer" : `Show ${items.length - 6} more`}</span>
            </button>
          )}
        </section>

        {/* Right Column: Preteen Routine Strip + Skill Pulse */}
        <aside className="space-y-6 lg:col-span-5">
          {/* Preteen Routine Strip */}
          {strip.profile && (
            <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {strip.profile.name}&apos;s Daily Strip
                  </h2>
                  <p className="text-sm font-medium text-amber-900/80">
                    {strip.completed_count} of {strip.total_count} touched today
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl bg-amber-200/80 px-3.5 py-2 text-sm font-bold text-amber-950">
                  <Award className="h-4 w-4" />
                  <span>{strip.streak_days}d streak</span>
                </div>
              </div>

              <div className="mb-4 h-3 w-full overflow-hidden rounded-full bg-amber-200/70">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${stripPct}%` }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {strip.routines.map(({ task, completed_today }) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onLogTask(task.id, { minutes_logged: 10, mark_done: true })}
                    className={`flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left font-semibold transition active:scale-[0.98] ${
                      completed_today
                        ? "border-emerald-300 bg-emerald-100 text-emerald-950"
                        : "border-amber-200 bg-white text-slate-900 hover:bg-amber-100/50"
                    }`}
                  >
                    <span className="truncate">{task.title}</span>
                    <CheckCircle2
                      className={`h-6 w-6 shrink-0 ${
                        completed_today ? "text-emerald-600" : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Skill Pulse */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Sparkles className="h-5 w-5 text-teal-600" />
              Skill Pulse
            </h2>

            <div className="space-y-3">
              {dashboard.skill_pulse.map(({ user_skill, skill, user_name }) => (
                <div
                  key={user_skill.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
                        {skill.category} · {user_name}
                      </div>
                      <div className="text-base font-bold text-slate-900">
                        {skill.name}{" "}
                        <span className="text-sm font-semibold text-slate-500">
                          Lv {user_skill.level} ({user_skill.rank_name})
                        </span>
                      </div>
                    </div>
                  </div>
                  {user_skill.mvs_description && (
                    <p className="mb-3 text-sm text-slate-600">
                      MVS: {user_skill.mvs_description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onPickSkill(user_skill.user_id, skill.id, "mvs")}
                      className="min-h-[56px] flex-1 rounded-2xl bg-teal-600 px-3 text-sm font-bold text-white hover:bg-teal-500"
                    >
                      Quick MVS
                    </button>
                    <button
                      type="button"
                      onClick={() => onPickSkill(user_skill.user_id, skill.id, "standard")}
                      className="min-h-[56px] flex-1 rounded-2xl bg-slate-200 px-3 text-sm font-bold text-slate-800 hover:bg-slate-300"
                    >
                      Standard
                    </button>
                    <button
                      type="button"
                      onClick={() => onPickSkill(user_skill.user_id, skill.id, "prep")}
                      className="min-h-[56px] flex-1 rounded-2xl bg-amber-100 px-3 text-sm font-bold text-amber-900 hover:bg-amber-200"
                    >
                      Explore/Prep
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
