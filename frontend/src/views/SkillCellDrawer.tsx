import { useState } from "react";
import { ArrowUpCircle, BookOpen, Flame, Plus, Sparkles, X } from "lucide-react";
import type { Profile, RampStage, SessionSize, Skill, UserSkill } from "../types";

interface SkillCellDrawerProps {
  cell: UserSkill;
  profile: Profile;
  skill: Skill;
  onClose: () => void;
  onLogMvs: (userId: number, skillId: number) => Promise<void>;
  onPickForToday: (userId: number, skillId: number, size: SessionSize) => Promise<void>;
  onPatchCell: (payload: {
    user_id: number;
    skill_id: number;
    next_bar_note?: string;
    ramp_stage?: RampStage;
    mvs_description?: string;
    advance_level?: boolean;
  }) => Promise<void>;
  onAddResource: (skillId: number, title: string) => Promise<void>;
}

export function SkillCellDrawer({
  cell,
  profile,
  skill,
  onClose,
  onLogMvs,
  onPickForToday,
  onPatchCell,
  onAddResource,
}: SkillCellDrawerProps) {
  const [note, setNote] = useState(cell.next_bar_note || "");
  const [mvs, setMvs] = useState(cell.mvs_description || "");
  const [resTitle, setResTitle] = useState("");

  const handleSaveNotes = () =>
    onPatchCell({
      user_id: profile.id,
      skill_id: skill.id,
      next_bar_note: note,
      mvs_description: mvs,
    });

  const handleAddRes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) return;
    await onAddResource(skill.id, resTitle.trim());
    setResTitle("");
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {skill.category} · {profile.name}
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {cell.rank_name} — {skill.name}
            </h2>
            <p className="text-sm text-slate-600">
              Level {cell.level} / 16 · {cell.rank_default_bar}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-slate-100 text-slate-700"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Fluid Progress Bar */}
        <div className="mb-4 rounded-2xl bg-slate-50 p-4">
          <div className="mb-2 flex items-center justify-between text-sm font-bold text-slate-700">
            <span>Progress toward Level {Math.min(16, cell.level + 1)}</span>
            <span>{cell.bar_progress_pct}%</span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-300"
              style={{ width: `${cell.bar_progress_pct}%` }}
            />
          </div>
        </div>

        {/* Level-up check-in */}
        {cell.level < 16 && (
          <button
            type="button"
            onClick={() =>
              onPatchCell({ user_id: profile.id, skill_id: skill.id, advance_level: true })
            }
            className={`mb-4 flex min-h-[56px] items-center justify-center gap-2 rounded-2xl px-4 font-bold transition ${
              cell.ready_to_level_up
                ? "bg-amber-500 text-slate-950 shadow-md hover:bg-amber-400"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <ArrowUpCircle className="h-5 w-5" />
            <span>
              {cell.ready_to_level_up
                ? `Ready! Advance to Level ${cell.level + 1}`
                : `Advance to Level ${cell.level + 1} manually`}
            </span>
          </button>
        )}

        {/* Quick Actions */}
        <div className="mb-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onLogMvs(profile.id, skill.id)}
            className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-teal-600 px-4 font-bold text-white hover:bg-teal-500"
          >
            <Flame className="h-5 w-5" />
            <span>+5m MVS</span>
          </button>
          <button
            type="button"
            onClick={() => onPickForToday(profile.id, skill.id, "mvs")}
            className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 font-bold text-white hover:bg-slate-800"
          >
            <Sparkles className="h-5 w-5" />
            <span>Pick for Today</span>
          </button>
        </div>

        {/* Ramp Stage */}
        <div className="mb-4">
          <label className="mb-2 block text-sm font-bold text-slate-700">Ramp-Up Stage</label>
          <div className="flex gap-2">
            {(["seed", "sprout", "habit"] as RampStage[]).map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() =>
                  onPatchCell({ user_id: profile.id, skill_id: skill.id, ramp_stage: stage })
                }
                className={`min-h-[56px] flex-1 rounded-2xl text-sm font-bold capitalize ${
                  cell.ramp_stage === stage
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {stage}
              </button>
            ))}
          </div>
        </div>

        {/* Benchmark Note & MVS */}
        <div className="mb-5 space-y-3">
          <div>
            <label className="mb-1 block text-sm font-bold text-slate-700">Next Benchmark Note</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[56px] w-full rounded-2xl border border-slate-300 px-4 text-base"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-slate-700">
              Minimum Viable Session (MVS)
            </label>
            <input
              type="text"
              value={mvs}
              onChange={(e) => setMvs(e.target.value)}
              className="min-h-[56px] w-full rounded-2xl border border-slate-300 px-4 text-base"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveNotes}
            className="min-h-[56px] w-full rounded-2xl bg-slate-100 font-bold text-slate-800 hover:bg-slate-200"
          >
            Save Notes
          </button>
        </div>

        {/* Resource Queue */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            Queued Resources
          </h3>
          {skill.resources.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="font-semibold text-slate-900">{r.title}</div>
              {r.url_or_app && <div className="text-xs text-slate-500">{r.url_or_app}</div>}
            </div>
          ))}
          <form onSubmit={handleAddRes} className="flex gap-2">
            <input
              type="text"
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="Add resource title..."
              className="min-h-[56px] flex-1 rounded-2xl border border-slate-300 px-4 text-sm"
            />
            <button
              type="submit"
              aria-label="Add resource"
              className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-indigo-600 text-white"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
