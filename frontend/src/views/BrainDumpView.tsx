import { Archive, ArrowRight, GitBranch, Inbox } from "lucide-react";
import type { Profile, Task } from "../types";

interface BrainDumpViewProps {
  items: Task[];
  profiles: Profile[];
  onMoveToToday: (taskId: number) => Promise<void>;
  onBreakIntoSubtasks: (task: Task) => Promise<void>;
  onAssignProfile: (taskId: number, profileId: number) => Promise<void>;
  onArchive: (taskId: number) => Promise<void>;
}

export function BrainDumpView({
  items,
  profiles,
  onMoveToToday,
  onBreakIntoSubtasks,
  onAssignProfile,
  onArchive,
}: BrainDumpViewProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Inbox className="h-6 w-6 text-amber-500" />
          Brain Dump Inbox
        </h1>
        <span className="text-sm font-semibold text-slate-500">{items.length} items</span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          Inbox is clear! Tap <strong>Quick Capture</strong> anytime to dump a thought.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3">
                <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
                {item.notes && <p className="mt-1 text-sm text-slate-600">{item.notes}</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onMoveToToday(item.id)}
                  className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl bg-teal-600 px-4 text-sm font-bold text-white hover:bg-teal-500"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>Move to Today</span>
                </button>

                <button
                  type="button"
                  onClick={() => onBreakIntoSubtasks(item)}
                  className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl bg-indigo-50 px-4 text-sm font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  <GitBranch className="h-4 w-4" />
                  <span>Break into Subtasks</span>
                </button>

                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onAssignProfile(item.id, p.id)}
                    className={`min-h-[56px] min-w-[56px] rounded-2xl px-4 text-sm font-semibold ${
                      item.assignee_id === p.id
                        ? "text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                    style={item.assignee_id === p.id ? { backgroundColor: p.avatar_color } : undefined}
                  >
                    {p.name}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => onArchive(item.id)}
                  className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl bg-slate-100 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-200"
                >
                  <Archive className="h-4 w-4" />
                  <span>Archive</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
