export const UPDATE_RELOAD_FALLBACK_MS = 5_000;
export const PWA_UPDATE_CHECK_INTERVAL_MS = 20_000;

// Only the tiny release marker is polled. A failed check is inconclusive.
// Let the browser's native worker update check handle older deployments.
export async function currentReleaseMatches(): Promise<boolean | undefined> {
  const version = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content;
  if (!version) return undefined;
  try {
    const response = await fetch("/version.json", {
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return undefined;
    const marker: unknown = await response.json();
    if (
      marker &&
      typeof marker === "object" &&
      "version" in marker &&
      typeof marker.version === "string" &&
      /^[a-f0-9]{20}$/.test(marker.version)
    ) {
      return marker.version === version;
    }
  } catch {
    // A connection can disappear between the online event and the response.
  }
  return undefined;
}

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
    const marker = 'meta[name="app-version"]';
    if (
      document.querySelector(marker)?.getAttribute("content") !==
      template.content.querySelector(marker)?.getAttribute("content")
    )
      return false;
    return template.content.querySelector(selector)?.getAttribute("src") === entry;
  } catch {
    // The worker is already active. Offer an explicit reload when the connection returns.
    return false;
  }
}
