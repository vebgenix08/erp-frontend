import { afterEach, describe, expect, it, vi } from "vitest";
import { registerPushSubscription, removePushSubscription } from "./push-notifications.api";
import {
  currentPushSubscription,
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
  vi.clearAllMocks();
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
        getRegistration: async () => ({
          active: {},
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

  it("does not report an error during first installation", async () => {
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => undefined } });
    vi.stubGlobal("window", { PushManager: class {}, Notification: class {} });
    expect(await currentPushSubscription()).toBeNull();
  });

  function mockPush(subscribe: () => Promise<unknown>) {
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
            subscribe,
          },
        }),
      },
    });
  }

  it.each([false, true])("handles a slow subscription once, cancelled=%s", async (cancelled) => {
    const subscription = {
      endpoint: "https://push.example.test/delayed",
      toJSON: () => ({ keys: { p256dh: "key", auth: "auth" } }),
    };
    const subscribe = vi.fn(
      () => new Promise((resolve) => setTimeout(() => resolve(subscription), 25_000)),
    );
    mockPush(subscribe);
    const controller = new AbortController();
    const onStage = vi.fn();
    const setup = enablePushNotifications("AQID", onStage, controller.signal);
    const outcome = cancelled
      ? expect(setup).rejects.toMatchObject({ name: "AbortError" })
      : expect(setup).resolves.toBe(subscription);
    await vi.advanceTimersByTimeAsync(21_000);
    expect(onStage).toHaveBeenLastCalledWith("waiting");
    if (cancelled) controller.abort();
    await vi.advanceTimersByTimeAsync(4_000);
    await outcome;
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(registerPushSubscription).toHaveBeenCalledTimes(cancelled ? 0 : 1);
  });

  it("fails clearly when the browser push service never completes subscription", async () => {
    mockPush(() => new Promise<never>(() => {}));
    const onStage = vi.fn();
    const setup = enablePushNotifications("AQID", onStage);
    const outcome = setup.then(
      () => null,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(60_000);

    expect(await outcome).toMatchObject({
      message: expect.stringMatching(/browser notification service did not respond/i),
    });
    expect(onStage).toHaveBeenNthCalledWith(1, "permission");
    expect(onStage).toHaveBeenNthCalledWith(2, "browser");
    expect(registerPushSubscription).not.toHaveBeenCalled();
  });
});
