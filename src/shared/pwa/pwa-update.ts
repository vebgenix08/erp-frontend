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

export async function runningLatestDocument() {
  const selector = 'script[type="module"][src]';
  const entry = document.querySelector<HTMLScriptElement>(selector)?.getAttribute("src");
  if (!entry) return false;
  try {
    const response = await fetch("/index.html?check-update", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    return template.content.querySelector(selector)?.getAttribute("src") === entry;
  } catch {
    // The worker is already active. Offer an explicit reload when the connection returns.
    return false;
  }
}
