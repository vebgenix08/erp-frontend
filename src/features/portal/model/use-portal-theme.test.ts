import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPortalTheme, usePortalTheme } from "./use-portal-theme";

describe("usePortalTheme", () => {
  const storageKey = "vebgenix.portal.theme";
  const media = Object.assign(new EventTarget(), { matches: true });

  function changeSystem(dark: boolean) {
    act(() => {
      media.matches = dark;
      media.dispatchEvent(new Event("change"));
    });
  }

  beforeEach(() => {
    media.matches = true;
    vi.stubGlobal("matchMedia", () => media);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.removeItem(storageKey);
  });

  it("follows the system until a user chooses and remembers the choice on remount", () => {
    localStorage.setItem(storageKey, "invalid");
    const { result, unmount } = renderHook(usePortalTheme);
    expect(result.current.theme).toBe("dark");
    changeSystem(false);
    expect(document.body.dataset.portalTheme).toBe("light");
    act(() => result.current.toggleTheme());
    expect(localStorage.getItem(storageKey)).toBe("dark");
    changeSystem(true);
    changeSystem(false);
    expect(result.current.theme).toBe("dark");
    unmount();
    expect(renderHook(usePortalTheme).result.current.theme).toBe("dark");
  });

  it("keeps matte black for the next dark session, including the launch screen", () => {
    const { result, unmount } = renderHook(usePortalTheme);
    act(() => result.current.chooseTheme("matte"));
    expect(document.body.dataset.portalTheme).toBe("matte");
    expect(getPortalTheme()).toBe("matte");
    act(() => result.current.toggleTheme());
    expect(getPortalTheme()).toBe("light");
    unmount();
    const again = renderHook(usePortalTheme);
    act(() => again.result.current.toggleTheme());
    expect(again.result.current.theme).toBe("matte");
    act(() => again.result.current.chooseTheme("dark"));
    expect(getPortalTheme()).toBe("dark");
  });

  it("synchronizes tabs and reverts to the device setting after clearing the choice", () => {
    const { result } = renderHook(usePortalTheme);
    act(() => {
      localStorage.setItem(storageKey, "light");
      window.dispatchEvent(new StorageEvent("storage", { key: storageKey }));
    });
    expect(result.current.theme).toBe("light");
    act(() => {
      localStorage.removeItem(storageKey);
      window.dispatchEvent(new StorageEvent("storage", { key: storageKey }));
    });
    expect(result.current.theme).toBe("dark");
  });

  it("works without storage and restores the global UI after leaving the portal", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = "#0f172a";
    document.head.append(meta);
    try {
      const denied = () => {
        throw new Error("Storage unavailable");
      };
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
      const { result, unmount } = renderHook(usePortalTheme);
      expect(document.body.dataset.portalTheme).toBe("dark");
      act(() => result.current.toggleTheme());
      expect(document.body.dataset.portalTheme).toBe("light");
      unmount();
      expect(document.body.dataset.portalTheme).toBeUndefined();
      expect(meta.content).toBe("#0f172a");
    } finally {
      meta.remove();
    }
  });
});
