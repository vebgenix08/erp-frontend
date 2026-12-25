import { cleanup, act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecoveryScreen } from "./offline-screen";

describe("connection recovery", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it("keeps offline attempts local, then retries a failed read once after reconnection", () => {
    vi.useFakeTimers();
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const retry = vi.fn();
    render(
      <RecoveryScreen title="Unable to load fees" message="Try again" autoRetry onRetry={retry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("button", { name: /Checking connection/ })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByText(/Still offline/)).toBeInTheDocument();
    expect(retry).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading")).toHaveTextContent("Unable to load fees");
  });
  it("leaves manual actions to the user after the connection returns", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const retry = vi.fn();
    render(
      <RecoveryScreen
        title="Reload this page"
        message="Check the connection"
        onRetry={retry}
        retryLabel="Reload page"
      />,
    );
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(retry).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload page" }));
    expect(retry).toHaveBeenCalledOnce();
  });
  it("keeps a missing link distinct from a network error", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(
      <RecoveryScreen
        title="Page not found"
        message="Check the link"
        kind="missing"
        secondary={{ label: "Back to home", href: "/" }}
      />,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Page not found");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  });
});
