import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PwaStatus } from "./pwa-status";
import {
  currentReleaseMatches,
  PWA_UPDATE_CHECK_INTERVAL_MS,
  runningLatestDocument,
  scheduleUpdateReloadFallback,
  UPDATE_RELOAD_FALLBACK_MS,
  watchRequestedUpdate,
} from "./pwa-update";
import { registerPwaServiceWorker } from "./register-service-worker";

vi.mock("./register-service-worker", () => ({ registerPwaServiceWorker: vi.fn() }));

describe("PwaStatus", () => {
  let onNeedRefresh: (() => void) | undefined;
  let onRegisteredSW:
    | ((serviceWorkerUrl: string, registration: ServiceWorkerRegistration | undefined) => void)
    | undefined;
  let originalServiceWorkerDescriptor: PropertyDescriptor | undefined;
  const updateServiceWorker = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.stubEnv("PROD", true);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    vi.mocked(registerPwaServiceWorker).mockImplementation((options) => {
      onNeedRefresh = options?.onNeedRefresh;
      onRegisteredSW = options?.onRegisteredSW;
      return updateServiceWorker;
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    if (originalServiceWorkerDescriptor)
      Object.defineProperty(navigator, "serviceWorker", originalServiceWorkerDescriptor);
    else Reflect.deleteProperty(navigator, "serviceWorker");
    originalServiceWorkerDescriptor = undefined;
    vi.clearAllMocks();
    onNeedRefresh = undefined;
    onRegisteredSW = undefined;
  });

  it("activates the waiting service worker when the user chooses Update now", () => {
    render(<PwaStatus />);
    act(() => onNeedRefresh?.());

    expect(screen.getByText("Application update available")).toBeTruthy();
    const banner = screen.getByRole("complementary", { name: "Application update" });
    expect(banner).toHaveAttribute("data-app-update");
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(banner).toHaveAttribute("aria-atomic", "true");
    expect(banner).toHaveClass("fixed", "md:right-4");
    expect(screen.getByRole("button", { name: "Update now" })).toBeEnabled();
    expect(banner?.className).toContain("bottom-[max(0.75rem,env(safe-area-inset-bottom))]");
    expect(banner).not.toHaveClass("top-3");
    expect(banner).not.toHaveClass("md:hidden");
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: "Updating…" })).toHaveAttribute("aria-busy", "true");
  });

  it("keeps a single update and dismiss action across compact and desktop layouts", () => {
    render(<PwaStatus />);
    act(() => onNeedRefresh?.());
    const compactTitle = screen.getByText("Update available");
    expect(compactTitle).toHaveClass("md:hidden");
    expect(screen.getByText("Save your work first.")).toHaveClass("md:hidden");
    expect(screen.getByText("Application update available")).toHaveClass("hidden", "md:block");
    expect(screen.getByRole("button", { name: "Dismiss application status" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    expect(screen.getByText("Updating app")).toHaveClass("md:hidden");
    expect(screen.getByRole("button", { name: "Updating…" })).toBeDisabled();
    expect(updateServiceWorker).toHaveBeenCalledOnce();
  });

  it("shows the update prompt when registration already has a waiting worker", () => {
    originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { controller: {} },
    });
    const registration = {
      waiting: { state: "installed" },
      update: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorkerRegistration;
    const onUpdateAvailabilityChange = vi.fn();
    render(<PwaStatus onUpdateAvailabilityChange={onUpdateAvailabilityChange} />);
    act(() => onRegisteredSW?.("/sw.js", registration));

    expect(screen.getByText("Application update available")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update now" })).toBeInTheDocument();
    expect(onUpdateAvailabilityChange).toHaveBeenCalledWith(true);
    expect(registration.update).not.toHaveBeenCalled();
  });

  it("coalesces focus and pageshow and skips hidden or offline checks", async () => {
    vi.useFakeTimers();
    originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { controller: {} },
    });
    const registration = {
      waiting: null,
      update: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorkerRegistration;
    render(<PwaStatus />);

    await act(async () => {
      onRegisteredSW?.("/sw.js", registration);
      await Promise.resolve();
    });
    expect(registration.update).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("pageshow"));
      await Promise.resolve();
    });
    expect(registration.update).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(PWA_UPDATE_CHECK_INTERVAL_MS);
      await Promise.resolve();
    });
    expect(registration.update).toHaveBeenCalledTimes(2);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await vi.advanceTimersByTimeAsync(PWA_UPDATE_CHECK_INTERVAL_MS);
    visibility.mockRestore();
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    await vi.advanceTimersByTimeAsync(PWA_UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).toHaveBeenCalledTimes(2);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    expect(registration.update).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it("keeps a dismissed update hidden during later checks for the same waiting worker", async () => {
    originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { controller: {} },
    });
    const registration = {
      waiting: { state: "installed" },
      update: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorkerRegistration;
    render(<PwaStatus />);
    await act(async () => {
      onRegisteredSW?.("/sw.js", registration);
      await Promise.resolve();
    });

    expect(screen.getByText("Application update available")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss application status" }));
    expect(screen.queryByText("Application update available")).not.toBeInTheDocument();

    await act(async () => {
      onRegisteredSW?.("/sw.js", registration);
      await Promise.resolve();
    });
    expect(screen.queryByText("Application update available")).not.toBeInTheDocument();
  });

  it("exposes a retry action when service-worker activation fails", async () => {
    updateServiceWorker.mockRejectedValueOnce(new Error("worker activation failed"));
    render(<PwaStatus />);
    act(() => onNeedRefresh?.());

    fireEvent.click(screen.getByRole("button", { name: "Update now" }));

    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByText("Update failed")).toHaveClass("md:hidden");
    expect(screen.getByText("Check your connection.")).toHaveClass("md:hidden");
    expect(
      screen.getByText("The update could not start. Check your connection and try again."),
    ).toBeInTheDocument();
  });

  it("reloads once when controllerchange and Workbox both report an accepted update", () => {
    vi.useFakeTimers();
    try {
      const workers = new EventTarget() as ServiceWorkerContainer;
      const reload = vi.fn();
      const fallback = vi.fn();
      const update = watchRequestedUpdate(workers, reload, fallback);
      workers.dispatchEvent(new Event("controllerchange"));
      expect(reload).toHaveBeenCalledOnce();
      update.controllerChanged();
      vi.advanceTimersByTime(UPDATE_RELOAD_FALLBACK_MS);
      expect(reload).toHaveBeenCalledOnce();
      expect(fallback).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignores controller changes after aborting an update", () => {
    vi.useFakeTimers();
    try {
      const workers = new EventTarget() as ServiceWorkerContainer;
      const reload = vi.fn();
      const update = watchRequestedUpdate(workers, reload, reload);
      update.cancel();
      workers.dispatchEvent(new Event("controllerchange"));
      vi.advanceTimersByTime(UPDATE_RELOAD_FALLBACK_MS);
      expect(reload).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("runs the reload fallback if service-worker activation never reloads the page", () => {
    vi.useFakeTimers();
    const fallback = vi.fn();
    scheduleUpdateReloadFallback(fallback);

    act(() => vi.advanceTimersByTime(UPDATE_RELOAD_FALLBACK_MS - 1));
    expect(fallback).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(fallback).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

describe("Live app updates", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    document.querySelectorAll("[data-entry-test]").forEach((node) => node.remove());
  });
  function entry() {
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/assets/index-old.js";
    script.dataset.entryTest = "yes";
    document.head.append(script);
  }
  it("compares a lightweight version marker and falls back safely for unavailable markers", async () => {
    const meta = document.createElement("meta");
    meta.name = "app-version";
    meta.content = "abc12345678901234567";
    meta.dataset.entryTest = "yes";
    document.head.append(meta);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ version: meta.content }))
      .mockResolvedValueOnce(Response.json({ version: "def12345678901234567" }))
      .mockResolvedValueOnce(new Response("<html>offline</html>"))
      .mockRejectedValueOnce(new Error("Unavailable"));
    vi.stubGlobal("fetch", fetch);
    expect(await currentReleaseMatches()).toBe(true);
    expect(await currentReleaseMatches()).toBe(false);
    expect(await currentReleaseMatches()).toBeUndefined();
    expect(await currentReleaseMatches()).toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/version.json",
      expect.objectContaining({
        credentials: "omit",
        cache: "no-store",
      }),
    );
  });
  it("compares only the entry script without reloading a tab that already has the latest build", async () => {
    entry();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('<script type="module" src="/assets/index-old.js"></script>'),
      )
      .mockResolvedValueOnce(
        new Response('<script type="module" src="/assets/index-new.js"></script>'),
      )
      .mockRejectedValueOnce(new Error("Offline"));
    vi.stubGlobal("fetch", fetch);
    expect(await runningLatestDocument()).toBe(true);
    expect(await runningLatestDocument()).toBe(false);
    expect(await runningLatestDocument()).toBe(false);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
  });
  it("recognizes a stylesheet-only release even when the entry script stays the same", async () => {
    entry();
    const meta = document.createElement("meta");
    meta.name = "app-version";
    meta.dataset.entryTest = "yes";
    meta.content = "old";
    document.head.append(meta);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            '<meta name="app-version" content="new"><script type="module" src="/assets/index-old.js"></script>',
          ),
        ),
    );
    expect(await runningLatestDocument()).toBe(false);
  });
  it("offers a reload on background activation without interrupting work or prompting on first install", async () => {
    vi.stubEnv("PROD", true);
    const workers = Object.assign(new EventTarget(), { controller: null as object | null });
    const original = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: workers });
    try {
      const registration = Object.assign(new EventTarget(), {
        waiting: null,
        update: vi.fn().mockResolvedValue(null),
      });
      vi.mocked(registerPwaServiceWorker).mockImplementation((options) => {
        options?.onRegisteredSW?.("/sw.js", registration as unknown as ServiceWorkerRegistration);
        return vi.fn();
      });
      render(<PwaStatus />);
      const activate = async () => {
        await act(async () => {
          workers.controller = {};
          workers.dispatchEvent(new Event("controllerchange"));
        });
      };
      await activate();
      expect(screen.queryByText("Application update available")).not.toBeInTheDocument();
      await activate();
      expect(screen.getByRole("button", { name: "Update now" })).toBeEnabled();
    } finally {
      cleanup();
      if (original) Object.defineProperty(navigator, "serviceWorker", original);
      else Reflect.deleteProperty(navigator, "serviceWorker");
    }
  });
});
