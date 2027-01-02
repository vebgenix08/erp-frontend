import { trackSwipe } from "./movement";
import { useEffect, useRef } from "react";
export function useNavigationDrawer(
  open: boolean,
  setOpen: (open: boolean) => void,
  desktopWidth = 768,
) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const detach = trackSwipe(panel, () => setOpen(false), true);
    const previous = document.activeElement;
    const controls = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input:not(:disabled),[tabindex="0"]',
        ),
      ).filter(
        (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible",
      );
    const media = window.matchMedia?.("(min-width: " + desktopWidth + "px)");
    const onResize = () => {
      if (media?.matches) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const targets = controls();
      const first = targets[0] ?? panel,
        last = targets.at(-1) ?? panel;
      if (
        !panel.contains(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    const frame = requestAnimationFrame(() =>
      (controls()[0] ?? panel).focus({ preventScroll: true }),
    );
    media?.addEventListener?.("change", onResize);
    document.addEventListener("keydown", onKey);
    return () => {
      detach();
      cancelAnimationFrame(frame);
      media?.removeEventListener?.("change", onResize);
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [open, setOpen, desktopWidth]);
  return ref;
}
