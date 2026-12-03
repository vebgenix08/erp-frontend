import {
  registerPushSubscription,
  removePushSubscription,
  sendTestPushNotification,
} from "./push-notifications.api";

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

async function readyServiceWorker(timeoutMs = 5000) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error("The notification service did not become ready.")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function currentPushSubscription() {
  if (!supportsWebPush()) return null;
  const registration = await readyServiceWorker();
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

export async function enablePushNotifications(publicKey: string) {
  if (!supportsWebPush()) throw new Error("Push notifications are not supported on this device.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked for this site. In your browser’s site settings, set Notifications to Allow, reload this page, then select Enable alerts."
        : "Notification permission was not granted.",
    );
  }
  const registration = await readyServiceWorker();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/push service error|registration failed/i.test(message)) {
        throw new Error(
          "This browser could not register with its notification service. Check your connection and site notification permission, then retry in the full browser rather than a private tab or embedded preview.",
        );
      }
      throw error;
    }
  }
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

export async function unregisterCurrentPushSubscription() {
  const subscription = await currentPushSubscription();
  if (!subscription) return;
  await removePushSubscription(subscription.endpoint);
  await subscription.unsubscribe();
}
