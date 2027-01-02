import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, cleanup, render, screen } from "@testing-library/react";
import { trackSwipe } from "./movement";
import { PullRefresh } from "./pull-refresh";
import { RollingAmount } from "./rolling-amount";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function swipe(target: HTMLElement, dx: number, dy: number, x = 200) {
  const point = { clientX: x + dx, clientY: 100 + dy };
  fireEvent.touchStart(target, { touches: [{ clientX: x, clientY: 100 }] });
  fireEvent.touchMove(target, { touches: [point] });
  fireEvent.touchEnd(target, { changedTouches: [point] });
}

it("requires horizontal intent, ignoring fields, screen edges and vertical scrolling", () => {
  const move = vi.fn();
  render(
    <main>
      <input aria-label="Amount" />
    </main>,
  );
  const main = screen.getByRole("main");
  const detach = trackSwipe(main, move);
  swipe(main, -110, 120);
  swipe(main, 130, 10, 5);
  swipe(main, -10, 1);
  swipe(screen.getByRole("textbox"), -120, 0);
  expect(move).not.toHaveBeenCalled();
  swipe(main, -95, 8);
  swipe(main, 103, 3);
  expect(move.mock.calls).toEqual([[1], [-1]]);
  detach();
  swipe(main, -95, 8);
  expect(move).toHaveBeenCalledTimes(2);
});
it("pulls once only at the top and never when gestures begin on a control", () => {
  const refresh = vi.fn();
  render(
    <main>
      <PullRefresh disabled={false} onRefresh={refresh} />
      <button>Pay</button>
    </main>,
  );
  const main = screen.getByRole("main");
  swipe(main, 3, 43);
  swipe(screen.getByRole("button"), 3, 125);
  main.scrollTop = 42;
  swipe(main, 3, 105);
  expect(refresh).not.toHaveBeenCalled();
  main.scrollTop = 0;
  swipe(main, 4, 101);
  expect(refresh).toHaveBeenCalledTimes(1);
});
it("only rolls changed places and keeps the exact formatted amount accessible", () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  const { container, rerender } = render(<RollingAmount value="₹1,23,456.78" />);
  for (const element of container.querySelectorAll(".money-slot > span"))
    Object.defineProperty(element, "animate", { value: animate });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  try {
    rerender(<RollingAmount value="₹1,23,457.79" />);
    expect(animate).toHaveBeenCalledTimes(2);
    expect(screen.getByText("₹1,23,457.79")).toHaveClass("sr-only");
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    rerender(<RollingAmount value="₹1,23,459.70" />);
    expect(animate).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
