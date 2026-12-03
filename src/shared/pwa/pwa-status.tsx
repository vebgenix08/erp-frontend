import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { registerPwaServiceWorker, type UpdateServiceWorker } from "./register-service-worker";

export function PwaStatus() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineReady, setOfflineReady] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const updateServiceWorker = useRef<UpdateServiceWorker | null>(null);
  const stopUpdateChecks = useRef<(() => void) | null>(null);

  useEffect(() => {
    const markOnline = () => setOnline(true);
    const markOffline = () => setOnline(false);
    window.addEventListener("online", markOnline);
    window.addEventListener("offline", markOffline);

    if (import.meta.env.PROD) {
      updateServiceWorker.current = registerPwaServiceWorker({
        immediate: true,
        onOfflineReady: () => setOfflineReady(true),
        onNeedRefresh: () => setNeedsRefresh(true),
        onRegisteredSW: (_serviceWorkerUrl, registration) => {
          if (!registration) return;

          const checkForUpdate = () => {
            if (!navigator.onLine || document.visibilityState !== "visible") return;
            void registration.update().catch(() => undefined);
          };
          const interval = window.setInterval(checkForUpdate, 5 * 60 * 1000);
          window.addEventListener("online", checkForUpdate);
          document.addEventListener("visibilitychange", checkForUpdate);
          stopUpdateChecks.current = () => {
            window.clearInterval(interval);
            window.removeEventListener("online", checkForUpdate);
            document.removeEventListener("visibilitychange", checkForUpdate);
          };
          checkForUpdate();
        },
      });
    }

    return () => {
      stopUpdateChecks.current?.();
      stopUpdateChecks.current = null;
      window.removeEventListener("online", markOnline);
      window.removeEventListener("offline", markOffline);
    };
  }, []);

  if (online && !offlineReady && !needsRefresh) return null;

  const dismiss = () => {
    setOfflineReady(false);
    setNeedsRefresh(false);
  };

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[100] w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm text-white shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-blue-500/15 p-2 text-blue-300">
          {!online ? (
            <WifiOff aria-hidden="true" size={18} />
          ) : needsRefresh ? (
            <RefreshCw aria-hidden="true" size={18} />
          ) : (
            <Download aria-hidden="true" size={18} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <strong className="block font-semibold">
            {!online
              ? "You are offline"
              : needsRefresh
                ? "Application update available"
                : "Application ready for offline launch"}
          </strong>
          <p className="mt-1 text-xs leading-5 text-slate-300">
            {!online
              ? "Saved screens can open, but live ERP data and changes require an internet connection."
              : needsRefresh
                ? "Finish any unsaved work, then update to load the latest version."
                : "The application shell is stored on this device. Live records still require a connection."}
          </p>
          {needsRefresh && online && (
            <button
              type="button"
              className="mt-3 inline-flex h-8 items-center rounded-md bg-blue-500 px-3 text-xs font-semibold text-white hover:bg-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
              onClick={() => void updateServiceWorker.current?.(true)}
            >
              Update now
            </button>
          )}
        </div>
        {online && !needsRefresh && (
          <button
            type="button"
            aria-label="Dismiss application status"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            onClick={dismiss}
          >
            <X aria-hidden="true" size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
