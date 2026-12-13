import { useState } from "react";
import { Grid3X3 } from "lucide-react";
import type { RampStage, SessionSize, SkillMatrixPayload, UserSkill } from "../types";
import { SkillCellDrawer } from "./SkillCellDrawer";

interface SkillMatrixViewProps {
  matrix: SkillMatrixPayload;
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

const CAT_COLORS: Record<string, string> = {
  Music: "bg-indigo-100 text-indigo-900",
  Languages: "bg-teal-100 text-teal-900",
  Kitchen: "bg-amber-100 text-amber-900",
  "School/Life": "bg-emerald-100 text-emerald-900",
};

function heatClass(level: number): string {
  if (level === 0) return "bg-slate-100 text-slate-400";
  if (level <= 2) return "bg-teal-50 text-teal-900";
  if (level <= 5) return "bg-teal-100 text-teal-950";
  if (level <= 8) return "bg-teal-300 text-teal-950";
  if (level <= 11) return "bg-teal-500 text-white";
  return "bg-teal-700 text-white";
}

function recencyDot(state: UserSkill["recency_state"]): string {
  if (state === "recent") return "bg-emerald-400";
  if (state === "warm") return "bg-amber-400";
  return "bg-slate-300";
}

export function SkillMatrixView({
  matrix,
  onLogMvs,
  onPickForToday,
  onPatchCell,
  onAddResource,
}: SkillMatrixViewProps) {
  const [selected, setSelected] = useState<{ userId: number; skillId: number } | null>(null);

  const cellMap = new Map<string, UserSkill>();
  matrix.cells.forEach((c) => cellMap.set(`${c.user_id}:${c.skill_id}`, c));

  const selectedCell = selected ? cellMap.get(`${selected.userId}:${selected.skillId}`) : null;
  const selectedProfile = selected ? matrix.profiles.find((p) => p.id === selected.userId) : null;
  const selectedSkill = selected ? matrix.skills.find((s) => s.id === selected.skillId) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Grid3X3 className="h-6 w-6 text-teal-600" />
          Dwarf Fortress Skill Matrix (0–16)
        </h1>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Practiced this week
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Warm
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Untouched recently
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="p-4 text-sm font-bold text-slate-700">Member</th>
              {matrix.skills.map((s) => (
                <th key={s.id} className="min-w-[120px] p-3 text-center">
                  <span
                    className={`mb-1 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase ${
                      CAT_COLORS[s.category] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {s.category}
                  </span>
                  <div className="text-sm font-bold text-slate-900">{s.name}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.profiles.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-b-0">
                <td className="p-4 font-bold text-slate-900">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: p.avatar_color }}
                    />
                    <span>{p.name}</span>
                  </div>
                </td>
                {matrix.skills.map((s) => {
                  const cell = cellMap.get(`${p.id}:${s.id}`);
                  const lvl = cell?.level ?? 0;
                  return (
                    <td key={s.id} className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => setSelected({ userId: p.id, skillId: s.id })}
                        className={`relative mx-auto flex min-h-[56px] min-w-[84px] flex-col items-center justify-center rounded-2xl px-3 py-2 transition hover:ring-2 hover:ring-teal-500 active:scale-[0.97] ${heatClass(
                          lvl
                        )}`}
                      >
                        <span
                          className={`absolute right-2 top-2 h-2.5 w-2.5 rounded-full ${recencyDot(
                            cell?.recency_state ?? "faded"
                          )}`}
                        />
                        <span className="text-lg font-extrabold leading-none">{lvl}</span>
                        <span className="mt-0.5 text-[11px] font-semibold opacity-80">
                          {cell?.rank_name ?? "Untouched"}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedCell && selectedProfile && selectedSkill && (
        <SkillCellDrawer
          cell={selectedCell}
          profile={selectedProfile}
          skill={selectedSkill}
          onClose={() => setSelected(null)}
          onLogMvs={onLogMvs}
          onPickForToday={onPickForToday}
          onPatchCell={onPatchCell}
          onAddResource={onAddResource}
        />
      )}
    </div>
  );
}
