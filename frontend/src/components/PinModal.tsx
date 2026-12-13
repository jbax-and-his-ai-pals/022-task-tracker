import { useEffect, useRef, useState } from "react";
import { Delete, Lock, X } from "lucide-react";

interface PinModalProps {
  open: boolean;
  onClose: () => void;
  onVerify: (pin: string) => Promise<boolean>;
}

export function PinModal({ open, onClose, onVerify }: PinModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setPin("");
      setError(false);
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleDigit = async (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      const ok = await onVerify(next);
      if (ok) {
        onClose();
      } else {
        setError(true);
        setPin("");
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-900">
          <Lock className="h-5 w-5 text-amber-600" />
          <h2 className="text-lg font-bold">Parent PIN (Default: 1234)</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-slate-100 text-slate-700"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <div className="mb-4 flex justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-2xl font-bold ${
              error
                ? "border-rose-400 bg-rose-50 text-rose-700"
                : pin[i]
                ? "border-teal-600 bg-teal-50 text-teal-900"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            {pin[i] ? "•" : ""}
          </div>
        ))}
      </div>

      {error && (
        <p className="mb-3 text-center text-sm font-semibold text-rose-600">
          Incorrect PIN. Try again.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"].map((d, idx) =>
          d === "" ? (
            <div key={idx} />
          ) : (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="min-h-[56px] min-w-[56px] rounded-2xl bg-slate-100 text-xl font-bold text-slate-900 hover:bg-slate-200 active:bg-slate-300"
            >
              {d}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => setPin((p) => p.slice(0, -1))}
          aria-label="Backspace"
          className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </dialog>
  );
}
