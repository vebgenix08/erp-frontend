import { Download, LoaderCircle, RefreshCw, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { registerPwaServiceWorker, type UpdateServiceWorker } from "./register-service-worker";
import { PWA_UPDATE_CHECK_INTERVAL_MS, watchRequestedUpdate } from "./pwa-update";

interface PwaStatusProps {
  onUpdateAvailabilityChange?: (available: boolean) => void;
}

export function PwaStatus({ onUpdateAvailabilityChange }: PwaStatusProps) {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineReady, setOfflineReady] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const updateServiceWorker = useRef<UpdateServiceWorker | null>(null);
  const stopUpdateChecks = useRef<(() => void) | null>(null);
  const requestedUpdate = useRef<ReturnType<typeof watchRequestedUpdate> | null>(null);
  const activatedInAnotherTab = useRef(false);
  const dismissedUpdate = useRef(false);

  useEffect(() => {
    const markOnline = () => setOnline(true);
    const markOffline = () => setOnline(false);
    window.addEventListener("online", markOnline);
    window.addEventListener("offline", markOffline);

    if (import.meta.env.PROD) {
      updateServiceWorker.current = registerPwaServiceWorker({
        immediate: true,
        onNeedReload: () => requestedUpdate.current?.controllerChanged(),
        onOfflineReady: () => setOfflineReady(true),
        onNeedRefresh: () => {
          if (!dismissedUpdate.current) setNeedsRefresh(true);
        },
        onRegisteredSW: (_serviceWorkerUrl, registration) => {
          if (!registration) return;

          const showWaitingUpdate = () => {
            if (
              registration.waiting &&
              navigator.serviceWorker.controller &&
              !dismissedUpdate.current
            )
              setNeedsRefresh(true);
          };
          const onUpdateFound = () => {
            const worker = registration.installing;
            if (!worker) return;
            dismissedUpdate.current = false;
            activatedInAnotherTab.current = false;
            worker.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller)
                setNeedsRefresh(true);
            });
          };
          const checkForUpdate = async () => {
            if (!navigator.onLine || document.visibilityState !== "visible") return;
            try {
              await registration.update();
              showWaitingUpdate();
            } catch {
              // Keep the current app available if a background version check fails.
            }
          };
          showWaitingUpdate();
          const rememberActivation = () => {
            if (!requestedUpdate.current && !registration.waiting)
              activatedInAnotherTab.current = true;
          };
          navigator.serviceWorker.addEventListener?.("controllerchange", rememberActivation);
          registration.addEventListener("updatefound", onUpdateFound);
          const interval = window.setInterval(checkForUpdate, PWA_UPDATE_CHECK_INTERVAL_MS);
          window.addEventListener("online", checkForUpdate);
          window.addEventListener("focus", checkForUpdate);
          window.addEventListener("pageshow", checkForUpdate);
          document.addEventListener("visibilitychange", checkForUpdate);
          stopUpdateChecks.current = () => {
            window.clearInterval(interval);
            navigator.serviceWorker.removeEventListener?.("controllerchange", rememberActivation);
            window.removeEventListener("online", checkForUpdate);
            window.removeEventListener("focus", checkForUpdate);
            window.removeEventListener("pageshow", checkForUpdate);
            document.removeEventListener("visibilitychange", checkForUpdate);
            registration.removeEventListener("updatefound", onUpdateFound);
          };
          void checkForUpdate();
        },
      });
    }

    return () => {
      requestedUpdate.current?.cancel();
      requestedUpdate.current = null;
      stopUpdateChecks.current?.();
      stopUpdateChecks.current = null;
      window.removeEventListener("online", markOnline);
      window.removeEventListener("offline", markOffline);
    };
  }, []);

  useEffect(() => {
    onUpdateAvailabilityChange?.(needsRefresh);
  }, [needsRefresh, onUpdateAvailabilityChange]);

  if (online && !offlineReady && !needsRefresh) return null;

  const dismiss = () => {
    if (needsRefresh) dismissedUpdate.current = true;
    setOfflineReady(false);
    setNeedsRefresh(false);
  };

  const updateApplication = () => {
    const activateUpdate = updateServiceWorker.current;
    if (!activateUpdate || isUpdating) return;
    if (activatedInAnotherTab.current) {
      window.location.reload();
      return;
    }

    setIsUpdating(true);
    setUpdateFailed(false);
    requestedUpdate.current?.cancel();
    const request = watchRequestedUpdate(
      navigator.serviceWorker,
      () => window.location.reload(),
      () => {
        requestedUpdate.current = null;
        if (navigator.onLine) {
          window.location.reload();
          return;
        }
        setIsUpdating(false);
        setUpdateFailed(true);
      },
    );
    requestedUpdate.current = request;
    void Promise.resolve(activateUpdate(true)).catch(() => {
      if (requestedUpdate.current !== request) return;
      request.cancel();
      requestedUpdate.current = null;
      setIsUpdating(false);
      setUpdateFailed(true);
    });
  };

  const updateBannerClass =
    "portal-floating-prompt fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[100] mx-auto w-[calc(100%-1.5rem)] rounded-xl border border-slate-800 bg-slate-900 p-3 text-sm text-white shadow-2xl sm:inset-x-4 sm:w-[calc(100%-2rem)] md:inset-x-auto md:right-4 md:mx-0 md:w-[min(24rem,calc(100vw-2rem))] md:p-4";
  const statusBannerClass =
    "sticky top-0 z-[100] border-b border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-md sm:px-5";

  return (
    <aside aria-live="polite" className={needsRefresh ? updateBannerClass : statusBannerClass}>
      <div
        className={`mx-auto flex w-full gap-3 ${needsRefresh ? "items-center md:mx-0 md:items-start" : "max-w-screen-2xl items-center"}`}
      >
        <div
          className={`shrink-0 rounded-lg ${needsRefresh ? "bg-white/10 text-white" : "bg-blue-50 text-blue-700"} p-2 ${
            needsRefresh ? "hidden md:mt-0.5 md:block" : "hidden sm:block"
          }`}
        >
          {!online ? (
            <WifiOff aria-hidden="true" size={18} />
          ) : needsRefresh ? (
            isUpdating ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
            ) : (
              <RefreshCw aria-hidden="true" size={18} />
            )
          ) : (
            <Download aria-hidden="true" size={18} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <strong className="block truncate font-semibold">
            {!online
              ? "You are offline"
              : needsRefresh
                ? "Application update available"
                : "Application ready for offline launch"}
          </strong>
          <p
            className={`mt-0.5 text-xs leading-5 ${needsRefresh ? "text-blue-100" : "text-slate-600"} ${isUpdating ? "block" : "hidden sm:block"}`}
          >
            {!online
              ? "Saved screens can open, but live ERP data and changes require an internet connection."
              : needsRefresh
                ? isUpdating
                  ? "Installing the latest version. This page will reload automatically."
                  : updateFailed
                    ? "The update could not start. Check your connection and try again."
                    : "Finish any unsaved work, then update to load the latest version."
                : "The application shell is stored on this device. Live records still require a connection."}
          </p>
          {needsRefresh && online && (
            <button
              type="button"
              className="mt-2 inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-wait disabled:opacity-75 sm:ml-2 sm:mt-0 sm:h-9 md:ml-0 md:mt-3"
              onClick={updateApplication}
              disabled={isUpdating}
              aria-busy={isUpdating}
            >
              {isUpdating && <LoaderCircle aria-hidden="true" className="animate-spin" size={14} />}
              {isUpdating ? "Updating…" : updateFailed ? "Try again" : "Update now"}
            </button>
          )}
        </div>
        {online && (
          <button
            type="button"
            aria-label="Dismiss application status"
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-md sm:h-9 sm:w-9 ${needsRefresh ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}
            onClick={dismiss}
          >
            <X aria-hidden="true" size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
