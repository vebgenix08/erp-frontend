export const UPDATE_RELOAD_FALLBACK_MS = 12_000;
export const PWA_UPDATE_CHECK_INTERVAL_MS = 60_000;

export function scheduleUpdateReloadFallback(
  onTimeout: () => void,
  delayMs = UPDATE_RELOAD_FALLBACK_MS,
) {
  const timer = window.setTimeout(onTimeout, delayMs);
  return () => window.clearTimeout(timer);
}
