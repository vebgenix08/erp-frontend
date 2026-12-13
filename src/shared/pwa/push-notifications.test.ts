import { afterEach, describe, expect, it, vi } from "vitest";
import { registerPushSubscription, removePushSubscription } from "./push-notifications.api";
import {
  detachCurrentPushSubscription,
  enablePushNotifications,
  urlBase64ToUint8Array,
} from "./push-notifications";

vi.mock("./push-notifications.api", () => ({
  registerPushSubscription: vi.fn(),
  removePushSubscription: vi.fn().mockResolvedValue({}),
  sendTestPushNotification: vi.fn(),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("push notification helpers", () => {
  it("converts an unpadded VAPID base64url key into bytes", () => {
    expect([...urlBase64ToUint8Array("AQID-v8")]).toEqual([1, 2, 3, 250, 255]);
  });

  it("detaches the signed-out user without deleting the browser subscription", async () => {
    const unsubscribe = vi.fn();
    const endpoint = "https://push.example.test/subscriptions/device-1";
    vi.stubGlobal("navigator", {
      serviceWorker: {
        ready: Promise.resolve({
          pushManager: { getSubscription: async () => ({ endpoint, unsubscribe }) },
        }),
      },
    });
    vi.stubGlobal("window", {
      PushManager: class PushManager {},
      Notification: class Notification {},
    });

    await detachCurrentPushSubscription();

    expect(removePushSubscription).toHaveBeenCalledWith(endpoint);
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it("fails clearly when the browser push service never completes subscription", async () => {
    vi.useFakeTimers();
    class BrowserNotification {
      static permission = "default";
      static requestPermission = vi.fn().mockResolvedValue("granted");
    }
    vi.stubGlobal("Notification", BrowserNotification);
    vi.stubGlobal("window", {
      PushManager: class PushManager {},
      Notification: BrowserNotification,
      atob: globalThis.atob,
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        ready: Promise.resolve({
          pushManager: {
            getSubscription: vi.fn().mockResolvedValue(null),
            subscribe: vi.fn(() => new Promise<never>(() => {})),
          },
        }),
      },
    });

    const onStage = vi.fn();
    const setup = enablePushNotifications("AQID", onStage);
    const outcome = setup.then(
      () => null,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(20_000);

    expect(await outcome).toMatchObject({
      message: expect.stringMatching(/browser notification service did not respond/i),
    });
    expect(onStage).toHaveBeenNthCalledWith(1, "permission");
    expect(onStage).toHaveBeenNthCalledWith(2, "browser");
    expect(registerPushSubscription).not.toHaveBeenCalled();
  });
});
