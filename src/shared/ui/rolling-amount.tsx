import { memo, useLayoutEffect, useRef } from "react";

const Digit = memo(function Digit({ digit }: { digit: string }) {
  const reel = useRef<HTMLSpanElement>(null);
  const previous = useRef(digit);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = digit;
    const el = reel.current;
    if (
      !el?.animate ||
      before === digit ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    el.dataset.previous = before;
    const animation = el.animate(
      [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
      { duration: 300, easing: "cubic-bezier(.21,.74,.25,1)" },
    );
    return () => animation.cancel();
  }, [digit]);
  return (
    <span className="money-slot">
      <span ref={reel}>{digit}</span>
    </span>
  );
});

// Keep the complete formatted value for selection and screen readers. Align places from the right.
export function RollingAmount({ value }: { value: string }) {
  return (
    <span className="rolling-amount">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {Array.from(value, (ch, index) =>
          /\d/.test(ch) ? <Digit key={value.length - index} digit={ch} /> : ch,
        )}
      </span>
    </span>
  );
}
