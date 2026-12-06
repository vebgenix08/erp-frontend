import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PwaStatus } from "./pwa-status";
import { registerPwaServiceWorker } from "./register-service-worker";

vi.mock("./register-service-worker", () => ({ registerPwaServiceWorker: vi.fn() }));

describe("PwaStatus", () => {
  let onNeedRefresh: (() => void) | undefined;
  const updateServiceWorker = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.stubEnv("PROD", true);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    vi.mocked(registerPwaServiceWorker).mockImplementation((options) => {
      onNeedRefresh = options?.onNeedRefresh;
      return updateServiceWorker;
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    onNeedRefresh = undefined;
  });

  it("activates the waiting service worker when the user chooses Update now", () => {
    render(<PwaStatus />);
    act(() => onNeedRefresh?.());

    expect(screen.getByText("Application update available")).toBeTruthy();
    const banner = screen.getByText("Application update available").closest("aside");
    expect(banner).toHaveClass("fixed", "md:right-4");
    expect(banner?.className).toContain("bottom-[max(0.75rem,env(safe-area-inset-bottom))]");
    expect(banner).not.toHaveClass("top-3");
    expect(banner).not.toHaveClass("md:hidden");
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: "Updating…" })).toHaveAttribute("aria-busy", "true");
  });
});
