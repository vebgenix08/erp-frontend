import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, retryDeadline } from "../api/api-error";
import { portalReadFailure, portalReturnPath } from "../lib/portal-recovery";
import { PortalRecovery } from "./portal-recovery";

describe("student and parent recovery", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it("waits for connectivity, gives feedback and retries the read exactly once", () => {
    vi.useFakeTimers();
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const retry = vi.fn();
    render(<PortalRecovery issue="busy" audience="student" onRetry={retry} />);
    expect(screen.getByRole("heading")).toHaveTextContent(/offline/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Still offline");
    expect(retry).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(retry).toHaveBeenCalledOnce();
  });
  it("blocks early retries and duplicate taps when a service sets a retry time", () => {
    vi.useFakeTimers();
    const retry = vi.fn();
    render(
      <PortalRecovery
        issue="busy"
        audience="parent"
        onRetry={retry}
        retryAt={retryDeadline("2")}
      />,
    );
    const button = screen.getByRole("button", { name: "Retry in 2s" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(button).toHaveTextContent("Try again");
    fireEvent.click(button);
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledOnce();
  });
  it("honours both forms of the Retry-After header", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T00:00:00Z"));
    expect(retryDeadline("Sat, 19 Dec 2026 00:00:20 GMT")).toBe(Date.now() + 20000);
    expect(retryDeadline(null, 20)).toBe(Date.now() + 20000);
    expect(retryDeadline("0")).toBeUndefined();
    expect(retryDeadline("bad")).toBeUndefined();
  });
  it.each([
    ["HTTP_ERROR", 503, "busy"],
    ["MAINTENANCE_MODE", 503, "maintenance"],
    ["UNDER_MAINTENANCE", 200, "maintenance"],
    ["HTTP_ERROR", 504, "timeout"],
    ["REQUEST_TIMEOUT", 200, "timeout"],
    ["HTTP_ERROR", 429, "busy"],
    ["HTTP_ERROR", 500, "load"],
    ["NOT_FOUND", 404, "load"],
  ])("maps %s at status %i to %s", (code, status, issue) => {
    const err = new ApiError({ code, status, message: "Internal detail", retryable: false });
    expect(portalReadFailure(err).issue).toBe(issue);
  });
  it("keeps a failed fee panel local and provides an icon when artwork is unavailable", () => {
    const { container } = render(
      <PortalRecovery issue="timeout" audience="parent" contained onRetry={vi.fn()} />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Page timed out");
    expect(container.querySelector("header")).toBeNull();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/parent/dashboard",
    );
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector(".recovery-art svg")).toBeTruthy();
  });
  it("only restores known routes for the new account, without payment parameters", () => {
    const home = "/student/dashboard";
    expect(portalReturnPath("/student/timetable", home)).toBe("/student/timetable");
    expect(portalReturnPath("/parent/notices", "/parent/dashboard")).toBe("/parent/notices");
    for (const target of [
      "/parent/fees",
      "/student/fees?pay=1",
      "/student/notices",
      "//external.",
      "/student/../admin",
      null,
    ]) {
      expect(portalReturnPath(target, home)).toBe(home);
    }
  });
});
