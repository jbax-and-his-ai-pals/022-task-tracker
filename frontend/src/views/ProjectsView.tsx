import { useState } from "react";
import { Check, ChevronDown, ChevronRight, FolderKanban, Plus } from "lucide-react";
import type { Task } from "../types";

interface ProjectsViewProps {
  projects: Task[];
  onAddSubtask: (parentId: number, title: string) => Promise<void>;
  onLogTask: (taskId: number, payload: { minutes_logged?: number; mark_done?: boolean }) => Promise<void>;
}

function ProjectNode({
  task,
  depth = 0,
  onAddSubtask,
  onLogTask,
}: {
  task: Task;
  depth?: number;
  onAddSubtask: (parentId: number, title: string) => Promise<void>;
  onLogTask: (taskId: number, payload: { minutes_logged?: number; mark_done?: boolean }) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(true);
  const [newSub, setNewSub] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSub.trim()) return;
    await onAddSubtask(task.id, newSub.trim());
    setNewSub("");
    setAdding(false);
    setExpanded(true);
  };

  return (
    <div className={depth > 0 ? "ml-6 border-l-2 border-slate-200 pl-4" : ""}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          {task.children.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label={expanded ? "Collapse" : "Expand"}
              className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-xl bg-slate-100 text-slate-700"
            >
              {expanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
            </button>
          )}
          <div>
            <h3
              className={`text-base font-bold ${
                task.status === "done" ? "text-slate-400 line-through" : "text-slate-900"
              }`}
            >
              {task.title}
            </h3>
            <div className="text-xs font-semibold text-slate-500">
              {task.progress_pct}% · ~{task.calc_est_mins ?? task.manual_est_mins ?? 15}m
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdding((a) => !a)}
            className="flex min-h-[56px] min-w-[56px] items-center gap-1 rounded-2xl bg-slate-100 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" />
            <span>Subtask</span>
          </button>
          {task.status !== "done" && (
            <button
              type="button"
              onClick={() => onLogTask(task.id, { minutes_logged: 10, mark_done: true })}
              className="flex min-h-[56px] min-w-[56px] items-center gap-1 rounded-2xl bg-teal-600 px-4 text-sm font-bold text-white hover:bg-teal-500"
            >
              <Check className="h-4 w-4" />
              <span>Done</span>
            </button>
          )}
        </div>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="mb-3 ml-6 flex gap-2">
          <input
            type="text"
            value={newSub}
            onChange={(e) => setNewSub(e.target.value)}
            placeholder="New subtask title..."
            className="min-h-[56px] flex-1 rounded-2xl border border-slate-300 px-4 text-base"
          />
          <button
            type="submit"
            className="min-h-[56px] min-w-[56px] rounded-2xl bg-teal-600 px-5 font-bold text-white"
          >
            Add
          </button>
        </form>
      )}

      {expanded &&
        task.children.map((child) => (
          <ProjectNode
            key={child.id}
            task={child}
            depth={depth + 1}
            onAddSubtask={onAddSubtask}
            onLogTask={onLogTask}
          />
        ))}
    </div>
  );
}

export function ProjectsView({ projects, onAddSubtask, onLogTask }: ProjectsViewProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
        <FolderKanban className="h-6 w-6 text-indigo-600" />
        Projects & Multi-Step Tasks
      </h1>

      {projects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          No active projects yet. Break down an item in Brain Dump to start one!
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((p) => (
            <ProjectNode
              key={p.id}
              task={p}
              onAddSubtask={onAddSubtask}
              onLogTask={onLogTask}
            />
          ))}
        </div>
      )}
    </div>
  );
}
