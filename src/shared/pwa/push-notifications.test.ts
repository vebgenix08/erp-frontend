import { afterEach, describe, expect, it, vi } from "vitest";
import { removePushSubscription } from "./push-notifications.api";
import { detachCurrentPushSubscription, urlBase64ToUint8Array } from "./push-notifications";

vi.mock("./push-notifications.api", () => ({
  registerPushSubscription: vi.fn(),
  removePushSubscription: vi.fn().mockResolvedValue({}),
  sendTestPushNotification: vi.fn(),
}));

afterEach(() => vi.unstubAllGlobals());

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
});
