export function isInstalledMobileApp() {
  const installed =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(installed && window.matchMedia?.("(width < 64rem)")?.matches);
}
