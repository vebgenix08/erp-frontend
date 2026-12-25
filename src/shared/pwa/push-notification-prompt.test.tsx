import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PushNotificationPrompt } from "./push-notification-prompt";
import { getPushNotificationStatus } from "./push-notifications.api";
import {
  currentPushSubscription,
  enablePushNotifications,
  reconcilePushSubscription,
  supportsWebPush,
} from "./push-notifications";
import { useSession } from "../../features/session/model/session-provider";

const useSessionMock = vi.hoisted(() => vi.fn());

vi.mock("../../features/session/model/session-provider", () => ({
  useSession: useSessionMock,
}));
vi.mock("./push-notifications.api", () => ({
  getPushNotificationStatus: vi.fn(),
}));
vi.mock("./push-notifications", () => ({
  currentPushSubscription: vi.fn(),
  enablePushNotifications: vi.fn(),
  reconcilePushSubscription: vi.fn(),
  supportsWebPush: vi.fn(),
  testPushNotifications: vi.fn(),
}));

describe("PushNotificationPrompt", () => {
  let accountId = "parent-account";

  beforeEach(() => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("Notification", { permission: "granted" });
    localStorage.clear();
    vi.mocked(supportsWebPush).mockReturnValue(true);
    vi.mocked(useSession).mockImplementation(
      () =>
        ({
          status: "authenticated",
          session: { user: { id: accountId } },
        }) as never,
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it.each(["unsupported", "blocked"])("skips notification setup on %s devices", (state) => {
    if (state === "unsupported") {
      vi.mocked(supportsWebPush).mockReturnValue(false);
      vi.stubGlobal("Notification", undefined);
    } else {
      vi.stubGlobal("Notification", { permission: "denied" });
    }
    render(<PushNotificationPrompt />);
    expect(getPushNotificationStatus).not.toHaveBeenCalled();
    expect(currentPushSubscription).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Enable alerts" })).toBeNull();
  });

  it("hides the prompt when switching to an account already subscribed on this device", async () => {
    vi.mocked(getPushNotificationStatus)
      .mockResolvedValueOnce({
        configured: true,
        subscribed: false,
        deviceCount: 0,
        publicKey: "test-key",
      })
      .mockResolvedValueOnce({
        configured: true,
        subscribed: true,
        deviceCount: 1,
        publicKey: "test-key",
      });
    vi.mocked(currentPushSubscription)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({} as PushSubscription);
    vi.mocked(reconcilePushSubscription).mockResolvedValue({} as PushSubscription);

    const view = render(<PushNotificationPrompt />);
    expect(await screen.findByText("Enable notifications on this device")).toBeTruthy();

    accountId = "student-account";
    view.rerender(<PushNotificationPrompt />);

    await waitFor(() =>
      expect(screen.queryByText("Enable notifications on this device")).toBeNull(),
    );
    expect(reconcilePushSubscription).not.toHaveBeenCalled();
  });

  it("does not request tenant notifications for the platform Super Admin", async () => {
    vi.mocked(useSession).mockReturnValue({
      status: "authenticated",
      session: {
        user: { id: "platform-admin", role: "SUPER_ADMIN", roles: [] },
      },
    } as never);

    render(<PushNotificationPrompt />);

    await waitFor(() => expect(getPushNotificationStatus).not.toHaveBeenCalled());
    expect(screen.queryByText("Enable notifications on this device")).toBeNull();
  });

  it("hides the notification prompt while an application update is waiting", async () => {
    vi.mocked(getPushNotificationStatus).mockResolvedValue({
      configured: true,
      subscribed: false,
      deviceCount: 0,
      publicKey: "test-key",
    });
    vi.mocked(currentPushSubscription).mockResolvedValue(null);

    const view = render(<PushNotificationPrompt />);
    expect(await screen.findByText("Enable notifications on this device")).toBeTruthy();

    view.rerender(<PushNotificationPrompt suppressed />);
    expect(screen.queryByText("Enable notifications on this device")).toBeNull();

    view.rerender(<PushNotificationPrompt />);
    expect(await screen.findByText("Enable notifications on this device")).toBeTruthy();
  });

  it("reserves the actual notification height and releases the space on dismissal", async () => {
    const user = userEvent.setup();
    let measure: (() => void) | undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          measure = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    vi.mocked(getPushNotificationStatus).mockResolvedValue({
      configured: true,
      subscribed: false,
      deviceCount: 0,
      publicKey: "test-key",
    });
    vi.mocked(currentPushSubscription).mockResolvedValue(null);
    const { container } = render(<PushNotificationPrompt />);
    const prompt = await screen.findByRole("complementary");
    const height = () => container.style.getPropertyValue("--portal-alert-height");
    Object.defineProperty(prompt, "offsetHeight", { value: 182 });
    measure?.();
    expect(height()).toBe("182px");
    await user.click(screen.getByRole("button", { name: "Not now" }));
    expect(height()).toBe("");
    expect(disconnect).toHaveBeenCalled();
  });

  it("hides raw throttling details and lets the user retry a failed status check", async () => {
    vi.mocked(getPushNotificationStatus)
      .mockRejectedValueOnce(
        new Error(
          "software.amazon.awssdk.services.lambda.model.TooManyRequestsException: Rate Exceeded (429)",
        ),
      )
      .mockResolvedValue({
        configured: true,
        subscribed: false,
        deviceCount: 0,
        publicKey: "test-key",
      });
    vi.mocked(currentPushSubscription).mockResolvedValue(null);

    const user = userEvent.setup();
    render(<PushNotificationPrompt />);

    expect(
      await screen.findByText(
        "The notification service is busy right now. Wait a minute, then try again.",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(/software\.amazon\.awssdk|TooManyRequestsException|Rate Exceeded/),
    ).toBeNull();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Enable alerts" })).toBeTruthy();
  });

  it("shows a friendly message when enabling alerts returns a throttling error", async () => {
    vi.mocked(getPushNotificationStatus).mockResolvedValue({
      configured: true,
      subscribed: false,
      deviceCount: 0,
      publicKey: "test-key",
    });
    vi.mocked(currentPushSubscription).mockResolvedValue(null);
    vi.mocked(enablePushNotifications).mockRejectedValue(
      new Error("software.amazon.awssdk.services.lambda.model.TooManyRequestsException: 429"),
    );

    const user = userEvent.setup();
    render(<PushNotificationPrompt />);

    await user.click(await screen.findByRole("button", { name: "Enable alerts" }));
    expect(
      await screen.findByText(
        "The notification service is busy right now. Wait a minute, then try again.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/software\.amazon\.awssdk|TooManyRequestsException/)).toBeNull();
  });
});
