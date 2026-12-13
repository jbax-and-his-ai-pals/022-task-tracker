import { useState } from "react";
import { Award, CheckCircle2, Lock, PartyPopper, Trash2, Unlock } from "lucide-react";
import type { PreteenStrip } from "../types";
import { PinModal } from "../components/PinModal";

interface PreteenViewProps {
  strip: PreteenStrip;
  onLogTask: (taskId: number, payload: { minutes_logged?: number; mark_done?: boolean }) => Promise<void>;
  onDeleteTask: (taskId: number) => Promise<void>;
  onVerifyPin: (pin: string) => Promise<boolean>;
}

export function PreteenView({
  strip,
  onLogTask,
  onDeleteTask,
  onVerifyPin,
}: PreteenViewProps) {
  const [editUnlocked, setEditUnlocked] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [celebratingId, setCelebratingId] = useState<number | null>(null);

  const handleComplete = async (taskId: number) => {
    setCelebratingId(taskId);
    await onLogTask(taskId, { minutes_logged: 15, mark_done: true });
    window.setTimeout(() => setCelebratingId(null), 1600);
  };

  const pct =
    strip.total_count > 0 ? Math.round((strip.completed_count / strip.total_count) * 100) : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {strip.profile?.name ?? "Preteen"}&apos;s Momentum Board
          </h1>
          <p className="text-base font-medium text-amber-900">
            {strip.completed_count} of {strip.total_count} done today ·{" "}
            <span className="inline-flex items-center gap-1 font-bold">
              <Award className="h-4 w-4" /> {strip.streak_days} day streak
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => (editUnlocked ? setEditUnlocked(false) : setPinOpen(true))}
          className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl border border-amber-300 bg-white px-5 font-bold text-slate-800 hover:bg-amber-100"
        >
          {editUnlocked ? <Unlock className="h-5 w-5 text-teal-600" /> : <Lock className="h-5 w-5 text-amber-600" />}
          <span>{editUnlocked ? "Lock Editing" : "Parent Edit"}</span>
        </button>
      </div>

      <div className="h-4 w-full overflow-hidden rounded-full bg-amber-100">
        <div
          className="h-full rounded-full bg-amber-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {strip.routines.map(({ task, completed_today }) => {
          const celebrating = celebratingId === task.id;
          return (
            <div
              key={task.id}
              className={`flex flex-col justify-between rounded-3xl border-2 p-6 transition ${
                celebrating
                  ? "scale-[1.02] border-emerald-400 bg-emerald-100 shadow-lg"
                  : completed_today
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-slate-200 bg-white shadow-sm"
              }`}
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <h2 className="text-xl font-extrabold text-slate-900">{task.title}</h2>
                {celebrating ? (
                  <PartyPopper className="h-8 w-8 shrink-0 animate-bounce text-emerald-600" />
                ) : (
                  <CheckCircle2
                    className={`h-8 w-8 shrink-0 ${
                      completed_today ? "text-emerald-600" : "text-slate-300"
                    }`}
                  />
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleComplete(task.id)}
                  className={`min-h-[64px] flex-1 rounded-2xl text-lg font-extrabold transition active:scale-[0.98] ${
                    completed_today
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  }`}
                >
                  {completed_today ? "Done! (+Again)" : "Mark Done!"}
                </button>

                {editUnlocked && (
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label="Delete routine"
                    className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl bg-rose-100 text-rose-700 hover:bg-rose-200"
                  >
                    <Trash2 className="h-6 w-6" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <PinModal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onVerify={async (pin) => {
          const ok = await onVerifyPin(pin);
          if (ok) setEditUnlocked(true);
          return ok;
        }}
      />
    </div>
  );
}
