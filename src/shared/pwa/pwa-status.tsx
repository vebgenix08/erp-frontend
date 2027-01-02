import { LoaderCircle, RefreshCw, X } from "lucide-react";
import { ConnectionNotice, useOnline } from "../ui/offline-screen";
import { useEffect, useRef, useState } from "react";
import { registerPwaServiceWorker, type UpdateServiceWorker } from "./register-service-worker";
import {
  currentReleaseMatches,
  PWA_UPDATE_CHECK_INTERVAL_MS,
  watchRequestedUpdate,
  runningLatestDocument,
} from "./pwa-update";
import "./pwa-status.css";

interface PwaStatusProps {
  onUpdateAvailabilityChange?: (available: boolean) => void;
}

export function PwaStatus({ onUpdateAvailabilityChange }: PwaStatusProps) {
  const online = useOnline();
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const updateServiceWorker = useRef<UpdateServiceWorker | null>(null);
  const stopUpdateChecks = useRef<(() => void) | null>(null);
  const requestedUpdate = useRef<ReturnType<typeof watchRequestedUpdate> | null>(null);
  const activatedUpdate = useRef(false);
  const serviceWorkerRegistration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const dismissedUpdate = useRef(false);
  const banner = useRef<HTMLElement>(null);

  useEffect(() => {
    const prompt = banner.current;
    const root = prompt?.parentElement;
    if (!prompt || !root || typeof ResizeObserver === "undefined") return;
    const measure = () => root.style.setProperty("--app-update-height", `${prompt.offsetHeight}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(prompt);
    measure();
    return () => {
      observer.disconnect();
      root.style.removeProperty("--app-update-height");
    };
  }, [online, needsRefresh]);

  useEffect(() => {
    let disposed = false;
    if (import.meta.env.PROD) {
      updateServiceWorker.current = registerPwaServiceWorker({
        immediate: true,
        onNeedReload: () => requestedUpdate.current?.controllerChanged(),
        onNeedRefresh: () => {
          if (!disposed && !dismissedUpdate.current) setNeedsRefresh(true);
        },
        onRegisteredSW: (_serviceWorkerUrl, registration) => {
          if (!registration || disposed) return;
          stopUpdateChecks.current?.();
          serviceWorkerRegistration.current = registration;
          let previousController = navigator.serviceWorker.controller;
          let installing: ServiceWorker | null = null;

          const showWaitingUpdate = () => {
            if (
              !disposed &&
              registration.waiting &&
              navigator.serviceWorker.controller &&
              !dismissedUpdate.current
            )
              setNeedsRefresh(true);
          };
          const checkInstall = () => {
            if (installing?.state === "installed") showWaitingUpdate();
          };
          const onUpdateFound = () => {
            const worker = registration.installing;
            if (!worker || worker === installing) return;
            installing?.removeEventListener("statechange", checkInstall);
            installing = worker;
            dismissedUpdate.current = false;
            activatedUpdate.current = false;
            worker.addEventListener("statechange", checkInstall);
            checkInstall();
          };
          // Focus, pageshow and visibilitychange often arrive together on phones.
          let checking = false;
          let lastCheck = 0;
          const checkForUpdate = async () => {
            if (
              disposed ||
              checking ||
              registration.installing ||
              registration.waiting ||
              requestedUpdate.current ||
              !navigator.onLine ||
              document.visibilityState !== "visible" ||
              Date.now() - lastCheck < 4_000
            )
              return;
            checking = true;
            lastCheck = Date.now();
            try {
              const matches = await currentReleaseMatches();
              if (
                disposed ||
                matches ||
                !navigator.onLine ||
                registration.installing ||
                registration.waiting ||
                requestedUpdate.current
              )
                return;
              await registration.update();
              showWaitingUpdate();
            } catch {
              // Keep the current app available if a background version check fails.
            } finally {
              checking = false;
            }
          };
          showWaitingUpdate();
          const rememberActivation = () => {
            const controller = navigator.serviceWorker.controller;
            const hadController = !!previousController;
            previousController = controller;
            if (!controller || !hadController || requestedUpdate.current) return;
            activatedUpdate.current = true;
            // A tab opened during rollout may already be running the new entry script.
            void runningLatestDocument().then((latest) => {
              if (
                disposed ||
                controller !== navigator.serviceWorker.controller ||
                requestedUpdate.current
              )
                return;
              if (!registration.waiting) {
                setNeedsRefresh(!latest && !dismissedUpdate.current);
                if (!latest) setUpdateFailed(false);
              }
            });
          };
          onUpdateFound();
          navigator.serviceWorker.addEventListener?.("controllerchange", rememberActivation);
          registration.addEventListener("updatefound", onUpdateFound);
          // registerSW already performs a browser update check on startup.
          const interval = window.setInterval(checkForUpdate, PWA_UPDATE_CHECK_INTERVAL_MS);
          window.addEventListener("online", checkForUpdate);
          window.addEventListener("focus", checkForUpdate);
          window.addEventListener("pageshow", checkForUpdate);
          document.addEventListener("visibilitychange", checkForUpdate);
          stopUpdateChecks.current = () => {
            installing?.removeEventListener("statechange", checkInstall);
            window.clearInterval(interval);
            navigator.serviceWorker.removeEventListener?.("controllerchange", rememberActivation);
            window.removeEventListener("online", checkForUpdate);
            window.removeEventListener("focus", checkForUpdate);
            window.removeEventListener("pageshow", checkForUpdate);
            document.removeEventListener("visibilitychange", checkForUpdate);
            registration.removeEventListener("updatefound", onUpdateFound);
          };
        },
      });
    }

    return () => {
      disposed = true;
      serviceWorkerRegistration.current = undefined;
      requestedUpdate.current?.cancel();
      requestedUpdate.current = null;
      stopUpdateChecks.current?.();
      stopUpdateChecks.current = null;
    };
  }, []);

  useEffect(() => {
    onUpdateAvailabilityChange?.(needsRefresh);
  }, [needsRefresh, onUpdateAvailabilityChange]);

  if (!online)
    return (
      <aside
        data-offline-notice
        className="fixed bottom-4 left-1/2 z-[100] w-[min(92vw,27rem)] -translate-x-1/2 overflow-hidden rounded-xl border border-amber-200 shadow-md"
      >
        <ConnectionNotice />
      </aside>
    );
  if (!needsRefresh) return null;

  const dismiss = () => {
    if (needsRefresh) dismissedUpdate.current = true;
    setNeedsRefresh(false);
  };

  const updateApplication = () => {
    const activateUpdate = updateServiceWorker.current;
    if (!activateUpdate || isUpdating) return;
    if (activatedUpdate.current && !serviceWorkerRegistration.current?.waiting) {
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
    const activate = async () => {
      const waiting = serviceWorkerRegistration.current?.waiting;
      if (waiting?.postMessage) waiting.postMessage({ type: "SKIP_WAITING" });
      else await activateUpdate(true);
    };
    void activate().catch(() => {
      if (requestedUpdate.current !== request) return;
      request.cancel();
      requestedUpdate.current = null;
      setIsUpdating(false);
      setUpdateFailed(true);
    });
  };

  const updateBannerClass =
    "portal-floating-prompt fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[35] mx-auto max-w-[26rem] rounded-2xl border py-2.5 pr-1 pl-3.5 text-sm min-[375px]:inset-x-4 md:inset-x-auto md:right-4 md:z-[100] md:mx-0 md:w-[min(24rem,calc(100vw-2rem))] md:p-4";
  return (
    <aside
      ref={banner}
      data-app-update
      aria-label="Application update"
      aria-live="polite"
      aria-atomic="true"
      className={updateBannerClass}
    >
      <div className="flex items-center gap-1 md:items-start md:gap-3">
        <div className="update-icon hidden rounded-xl p-2 md:block">
          <RefreshCw size={18} aria-hidden />
        </div>
        <div className="min-w-0 flex-1 max-md:flex max-md:items-center max-md:gap-2">
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <strong className="hidden font-semibold md:block">Application update available</strong>
            <strong className="block text-[13px] leading-[18px] font-semibold md:hidden">
              {isUpdating ? "Updating app" : updateFailed ? "Update failed" : "Update available"}
            </strong>
            <p className="mt-1 hidden text-xs leading-5 md:block">
              {isUpdating
                ? "Updating the app. This page will reload automatically."
                : updateFailed
                  ? "The update could not start. Check your connection and try again."
                  : "Save your work before updating."}
            </p>
            <p className="mt-0.5 text-xs leading-4 md:hidden">
              {isUpdating
                ? "This page will reload."
                : updateFailed
                  ? "Check your connection."
                  : "Save your work first."}
            </p>
          </div>
          <button
            type="button"
            className="update-action inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold disabled:opacity-75 md:mt-3 md:gap-2 md:px-4"
            onClick={updateApplication}
            disabled={isUpdating}
            aria-busy={isUpdating}
          >
            {isUpdating && (
              <LoaderCircle aria-hidden className="motion-safe:animate-spin" size={14} />
            )}
            {isUpdating ? "Updating…" : updateFailed ? "Try again" : "Update now"}
          </button>
        </div>
        <button
          type="button"
          aria-label="Dismiss application status"
          className="update-dismiss grid size-11 shrink-0 place-items-center rounded-xl"
          onClick={dismiss}
        >
          <X aria-hidden size={16} />
        </button>
      </div>
    </aside>
  );
}
