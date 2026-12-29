import { useCallback, useEffect, useRef, useState } from "react";

// Payment dates use the Indian business day, including on devices in other zones.
const dayMs = 86_400_000;
const indiaOffsetMs = 330 * 60_000;
const businessDay = (now: number) => Math.floor((now + indiaOffsetMs) / dayMs);

export function useDashboardRefresh() {
  const [revision, setRevision] = useState(0);
  const lastRead = useRef(Date.now());
  const refresh = useCallback(() => {
    lastRead.current = Date.now();
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const resume = () => {
      const now = Date.now();
      if (document.visibilityState === "hidden") return;
      if (businessDay(lastRead.current) !== businessDay(now) || now - lastRead.current >= 15_000) {
        refresh();
      }
    };
    const schedule = () => {
      const now = Date.now();
      timer = setTimeout(
        () => {
          resume();
          schedule();
        },
        dayMs - ((now + indiaOffsetMs) % dayMs) + 100,
      );
    };
    schedule();
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [refresh]);
  return [revision, refresh] as const;
}
