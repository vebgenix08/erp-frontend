import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

export function PullRefresh({ disabled, onRefresh }: { disabled: boolean; onRefresh: () => void }) {
  const anchor = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  useEffect(() => {
    const region = anchor.current?.closest<HTMLElement>(".app-scroll-region,main");
    if (!region || disabled) return;
    let origin: Touch | undefined,
      delta = 0;
    const reset = () => {
      delta = 0;
      origin = undefined;
      setDistance(0);
    };
    const start = (event: TouchEvent) => {
      reset();
      if (
        region.scrollTop > 0 ||
        event.touches.length !== 1 ||
        !(event.target instanceof Element) ||
        event.target.closest("button,a,input,textarea,select,[contenteditable],[role=dialog]")
      )
        return;
      for (let el: Element | null = event.target; el && el !== region; el = el.parentElement) {
        if (
          el.scrollHeight > el.clientHeight + 1 &&
          /scroll|auto/.test(getComputedStyle(el).overflowY)
        )
          return;
      }
      const touch = event.touches[0];
      if (touch && touch.clientX > 28 && touch.clientX < window.innerWidth - 28) origin = touch;
    };
    const move = (event: TouchEvent) => {
      if (!origin) return;
      const point = event.touches[0];
      if (!point || event.touches.length !== 1 || region.scrollTop > 0) return reset();
      const dy = point.clientY - origin.clientY,
        dx = Math.abs(point.clientX - origin.clientX);
      if (dy < 0 || dx > Math.max(12, dy * 0.6)) return reset();
      delta = Math.min(120, dy);
      setDistance(delta);
    };
    const end = () => {
      if (origin && delta >= 84 && region.scrollTop <= 0) onRefresh();
      reset();
    };
    region.addEventListener("touchstart", start, { passive: true });
    region.addEventListener("touchmove", move, { passive: true });
    region.addEventListener("touchend", end);
    region.addEventListener("touchcancel", reset);
    return () => {
      region.removeEventListener("touchstart", start);
      region.removeEventListener("touchmove", move);
      region.removeEventListener("touchend", end);
      region.removeEventListener("touchcancel", reset);
    };
  }, [disabled, onRefresh]);
  return (
    <div
      ref={anchor}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
    >
      {distance > 8 && !disabled && (
        <span
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm"
          style={{ marginTop: distance * 0.4 }}
        >
          <ArrowDown size={16} className={distance >= 84 ? "rotate-180" : ""} />
          {distance >= 84 ? "Release to refresh" : "Pull to refresh"}
        </span>
      )}
    </div>
  );
}
