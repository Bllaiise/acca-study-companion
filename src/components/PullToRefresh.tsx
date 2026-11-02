import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

export const PULL_THRESHOLD = 70;

/** True when a pull of `dy` pixels (finger moved down from the top) should refresh. */
export const shouldRefresh = (dy: number) => dy > PULL_THRESHOLD;

/**
 * Pull down from the top of the page to refresh, in the Home Screen app on touch phones only.
 * Off while a dialog or sheet is open. No animation when the phone asks for reduced motion.
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;
  const busyRef = useRef(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
    if (!standalone || !("ontouchstart" in window)) return;
    setStill(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    let startY: number | null = null;
    let dy = 0;
    const blocked = () => Boolean(document.querySelector('[role="dialog"],[role="alertdialog"],[data-vaul-drawer]'));
    const start = (e: TouchEvent) => {
      startY = window.scrollY <= 0 && !busyRef.current && e.touches.length === 1 && !blocked() ? e.touches[0]!.clientY : null;
      dy = 0;
    };
    const move = (e: TouchEvent) => {
      if (startY == null) return;
      dy = e.touches[0]!.clientY - startY;
      setPull(dy > 0 && window.scrollY <= 0 ? Math.min(dy, 120) : 0);
    };
    const end = () => {
      if (startY == null) return;
      startY = null;
      setPull(0);
      if (!shouldRefresh(dy)) return;
      busyRef.current = true;
      setBusy(true);
      void Promise.resolve(refresh.current()).catch(() => {}).finally(() => { busyRef.current = false; setBusy(false); });
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, []);

  if (!pull && !busy) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-50 flex justify-center" style={{ top: "calc(env(safe-area-inset-top) + 8px)" }} role="status">
      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background">
        <Loader2
          aria-hidden
          className={`h-5 w-5 text-primary ${busy && !still ? "animate-spin" : ""}`}
          style={{ opacity: busy ? 1 : Math.min(1, pull / PULL_THRESHOLD), transform: busy || still ? undefined : `rotate(${pull * 3}deg)` }}
        />
      </div>
      <span className="sr-only">{busy ? "Refreshing" : "Pull to refresh"}</span>
    </div>
  );
}
