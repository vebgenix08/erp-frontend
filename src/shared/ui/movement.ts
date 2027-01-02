import { useLayoutEffect, useRef, type RefObject } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Measure the real controls: labels, zoom, capabilities and dynamic tabs all affect widths.
export function useActiveIndicator<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const sync = () => {
      const current = bar.querySelector<HTMLElement>(
        ':scope > :is([aria-current="page"],[data-active="true"],[aria-pressed="true"],[aria-selected="true"])',
      );
      if (!current?.offsetWidth) {
        delete bar.dataset.tracking;
        return;
      }
      bar.style.setProperty("--item-width", current.offsetWidth + "px");
      bar.style.setProperty("--item-x", current.offsetLeft + "px");
      bar.dataset.tracking = "true";
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    for (const el of bar.children) observer.observe(el);
    return () => observer.disconnect();
  });
  return ref;
}

// Only retain offsets inside this mounted workspace, never across identity changes.
export function useWorkspaceScroll(ref: RefObject<HTMLElement | null>, scope = "") {
  const { pathname, search, key } = useLocation();
  const action = useNavigationType();
  const positions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const store = positions.current;
    const target = action === "POP" ? (store.get(scope + ":" + key) ?? 0) : 0;
    const restore = () => {
      el.scrollTop = target;
      if (el.scrollTop >= target - 1) stop();
    };
    let observer: MutationObserver | undefined;
    let timer: number | undefined;
    function stop() {
      observer?.disconnect();
      window.clearTimeout(timer);
    }
    if (target > 0) {
      observer = new MutationObserver(restore);
      observer.observe(el, { childList: true, subtree: true });
      timer = window.setTimeout(stop, 8000);
    }
    restore();
    const events = ["touchstart", "wheel", "keydown", "pointerdown"];
    events.forEach((type) => el.addEventListener(type, stop, { passive: true }));
    return () => {
      store.set(scope + ":" + key, el.scrollTop);
      if (store.size > 48) store.delete(store.keys().next().value!);
      stop();
      events.forEach((type) => el.removeEventListener(type, stop));
    };
  }, [ref, scope, pathname, search, key, action]);
}

// Horizontal intent must win early. Leave controls, carousels and OS edge swipes alone.
export function trackSwipe(
  panel: HTMLElement,
  onStep: (direction: 1 | -1) => void,
  drawer = false,
) {
  let start: Touch | undefined,
    dragging = false;
  const clear = () => {
    start = undefined;
    dragging = false;
    panel.style.removeProperty("--drag");
    delete panel.dataset.dragging;
  };
  function begin(e: TouchEvent) {
    clear();
    const touch = e.touches[0];
    if (
      !touch ||
      e.touches.length !== 1 ||
      touch.clientX < 28 ||
      touch.clientX > window.innerWidth - 28
    )
      return;
    if (
      !(e.target instanceof Element) ||
      e.target.closest(
        'input,textarea,select,button,a,[contenteditable],[role="slider"],[data-no-swipe]',
      )
    )
      return;
    for (let el: Element | null = e.target; el && el !== panel; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX))
        return;
    }
    start = touch;
  }
  function move(e: TouchEvent) {
    const point = e.touches[0];
    if (!start || !point || e.touches.length !== 1) return clear();
    const x = point.clientX - start.clientX,
      y = point.clientY - start.clientY;
    if (Math.max(Math.abs(x), Math.abs(y)) < 9) return;
    if (Math.abs(x) < 1.65 * Math.abs(y) || (drawer && x > 0)) return clear();
    dragging = true;
    panel.dataset.dragging = "true";
    panel.style.setProperty(
      "--drag",
      (drawer ? Math.max(-panel.clientWidth, x) : Math.max(-16, Math.min(16, x * 0.16))) + "px",
    );
  }
  function end(e: TouchEvent) {
    const last = e.changedTouches[0];
    if (start && last && dragging) {
      const dx = last.clientX - start.clientX;
      if (
        Math.abs(dx) >= Math.min(96, Math.max(56, panel.clientWidth * 0.2)) &&
        Math.abs(dx) > Math.abs(last.clientY - start.clientY) * 1.65 &&
        (!drawer || dx < 0)
      )
        onStep(dx < 0 ? 1 : -1);
    }
    clear();
  }
  const handlers = { touchstart: begin, touchmove: move, touchend: end, touchcancel: clear };
  const bind = (add: boolean) => {
    for (const [event, handler] of Object.entries(handlers)) {
      if (add) panel.addEventListener(event, handler as EventListener, { passive: true });
      else panel.removeEventListener(event, handler as EventListener);
    }
  };
  bind(true);
  return () => {
    clear();
    bind(false);
  };
}
