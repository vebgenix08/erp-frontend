import {
  registerPushSubscription,
  removePushSubscription,
  sendTestPushNotification,
} from "./push-notifications.api";

const BROWSER_PUSH_TIMEOUT_MS = 20_000;

export type PushSetupStage = "permission" | "browser" | "waiting" | "saving";

function withTimeout<T>(promise: Promise<T>, message: string, timeoutMs = BROWSER_PUSH_TIMEOUT_MS) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

export function supportsWebPush() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replaceAll("-", "+").replaceAll("_", "/");
  const decoded = window.atob(base64);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return bytes;
}

export async function currentPushSubscription() {
  if (!supportsWebPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) return null;
  return registration.pushManager.getSubscription();
}

function subscriptionPayload(subscription: PushSubscription) {
  const value = subscription.toJSON();
  const p256dh = value.keys?.p256dh;
  const auth = value.keys?.auth;
  if (!p256dh || !auth) throw new Error("The browser did not provide valid push encryption keys.");
  return {
    endpoint: subscription.endpoint,
    ...(subscription.expirationTime
      ? { expirationTime: new Date(subscription.expirationTime).toISOString() }
      : {}),
    keys: { p256dh, auth },
  };
}

export async function enablePushNotifications(
  publicKey: string,
  onStage?: (stage: PushSetupStage) => void,
  signal?: AbortSignal,
) {
  if (!supportsWebPush()) throw new Error("Push notifications are not supported on this device.");
  onStage?.("permission");
  const permission = await withTimeout(
    Notification.requestPermission(),
    "The browser did not finish the notification permission request. Check the browser prompt and try again.",
  );
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked for this site. In your browser’s site settings, set Notifications to Allow, reload this page, then select Enable alerts."
        : "Notification permission was not granted.",
    );
  }
  onStage?.("browser");
  const registration = await withTimeout(
    navigator.serviceWorker.ready,
    "The notification service did not become ready.",
  );
  signal?.throwIfAborted();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    // Chrome can take longer on a new device. Keep the original request in flight.
    const progress = setTimeout(() => {
      if (!signal?.aborted) onStage?.("waiting");
    }, 10_000);
    try {
      subscription = await withTimeout(
        registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }),
        "The browser notification service did not respond. Check your connection and site notification settings, then retry.",
        60_000,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/push service error|registration failed/i.test(message)) {
        throw new Error(
          "This browser could not register with its notification service. Check your connection and site notification permission, then retry in the full browser rather than a private tab or embedded preview.",
        );
      }
      throw error;
    } finally {
      clearTimeout(progress);
    }
  }
  signal?.throwIfAborted();
  onStage?.("saving");
  await registerPushSubscription(subscriptionPayload(subscription));
  return subscription;
}

export async function reconcilePushSubscription() {
  const subscription = await currentPushSubscription();
  if (subscription) await registerPushSubscription(subscriptionPayload(subscription));
  return subscription;
}

export async function testPushNotifications(subscription: PushSubscription) {
  return sendTestPushNotification(subscription.endpoint);
}

export async function detachCurrentPushSubscription() {
  const subscription = await currentPushSubscription();
  if (!subscription) return;
  await removePushSubscription(subscription.endpoint);
}
