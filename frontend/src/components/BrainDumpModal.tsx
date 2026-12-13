import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Plus, X } from "lucide-react";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import type { Profile } from "../types";

interface BrainDumpModalProps {
  open: boolean;
  profiles: Profile[];
  defaultAssigneeId: number | null;
  onClose: () => void;
  onSubmit: (payload: { title: string; notes?: string; assignee_id?: number | null }) => Promise<void>;
}

export function BrainDumpModal({
  open,
  profiles,
  defaultAssigneeId,
  onClose,
  onSubmit,
}: BrainDumpModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [assigneeId, setAssigneeId] = useState<number | null>(defaultAssigneeId);
  const [saving, setSaving] = useState(false);

  const handleTranscript = useCallback((text: string) => {
    setTitle((prev) => (prev ? `${prev} ${text}` : text));
  }, []);

  const { supported, listening, toggle } = useSpeechCapture(handleTranscript);

  useEffect(() => {
    setAssigneeId(defaultAssigneeId);
  }, [defaultAssigneeId, open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onSubmit({
        title: trimmed,
        notes: notes.trim() || undefined,
        assignee_id: assigneeId,
      });
      setTitle("");
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Quick Brain Dump</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What's on your mind? (Title only required)"
            autoFocus
            className="min-h-[56px] flex-1 rounded-2xl border border-slate-300 px-4 text-lg text-slate-900 focus:border-teal-500 focus:outline-none"
          />
          {supported && (
            <button
              type="button"
              onClick={toggle}
              aria-label={listening ? "Stop voice capture" : "Start voice capture"}
              className={`flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl px-4 font-semibold transition ${
                listening
                  ? "animate-pulse bg-rose-500 text-white"
                  : "bg-amber-100 text-amber-900 hover:bg-amber-200"
              }`}
            >
              {listening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
            </button>
          )}
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional details..."
          rows={2}
          className="w-full rounded-2xl border border-slate-300 p-4 text-base text-slate-800 focus:border-teal-500 focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-600">Assign:</span>
          <button
            type="button"
            onClick={() => setAssigneeId(null)}
            className={`min-h-[56px] min-w-[56px] rounded-2xl px-4 text-sm font-semibold ${
              assigneeId === null ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Unassigned
          </button>
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setAssigneeId(p.id)}
              className={`min-h-[56px] min-w-[56px] rounded-2xl px-4 text-sm font-semibold ${
                assigneeId === p.id ? "text-white" : "bg-slate-100 text-slate-700"
              }`}
              style={assigneeId === p.id ? { backgroundColor: p.avatar_color } : undefined}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={!title.trim() || saving}
            className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl bg-teal-600 px-6 text-base font-bold text-white shadow-sm hover:bg-teal-500 disabled:opacity-50"
          >
            <Plus className="h-5 w-5" />
            <span>{saving ? "Saving..." : "Save to Brain Dump"}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
