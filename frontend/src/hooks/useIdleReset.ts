import { useEffect } from "react";

export function useIdleReset(onIdle: () => void, timeoutMs = 5 * 60 * 1000) {
  useEffect(() => {
    let timer = window.setTimeout(onIdle, timeoutMs);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onIdle, timeoutMs);
    };

    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));

    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [onIdle, timeoutMs]);
}
