export const UPDATE_RELOAD_FALLBACK_MS = 5_000;
export const PWA_UPDATE_CHECK_INTERVAL_MS = 60_000;

export function scheduleUpdateReloadFallback(
  onTimeout: () => void,
  delayMs = UPDATE_RELOAD_FALLBACK_MS,
) {
  const timer = window.setTimeout(onTimeout, delayMs);
  return () => window.clearTimeout(timer);
}

// A worker discovered by a manual registration.update() can take control
// without Workbox classifying it as this tab's update.
export function watchRequestedUpdate(
  workers: ServiceWorkerContainer | undefined,
  onReload: () => void,
  onTimeout: () => void,
) {
  let active = true;
  const clearTimer = scheduleUpdateReloadFallback(() => finish(onTimeout));
  const controllerChanged = () => finish(onReload);
  function cancel() {
    active = false;
    clearTimer();
    workers?.removeEventListener?.("controllerchange", controllerChanged);
  }
  function finish(callback: () => void) {
    if (!active) return;
    cancel();
    callback();
  }
  workers?.addEventListener?.("controllerchange", controllerChanged);
  return { cancel, controllerChanged };
}
