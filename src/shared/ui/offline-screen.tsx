import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Laptop,
  WifiOff,
  RefreshCw,
  CloudOff,
  LoaderCircle,
  FileQuestion,
  Unplug,
  UserRound,
  ArrowRight,
} from "lucide-react";

function listen(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    listen,
    () => navigator.onLine !== false,
    () => true,
  );
}

export function LoadingScreen({
  label,
  contained = false,
}: {
  label: string;
  contained?: boolean;
}) {
  return (
    <div
      className={
        contained
          ? "grid min-h-56 place-items-center"
          : "grid min-h-dvh place-items-center bg-slate-50"
      }
      role="status"
      aria-busy="true"
    >
      <div className="flex items-center gap-3 text-sm font-semibold text-slate-700">
        <LoaderCircle className="text-emerald-700 motion-safe:animate-spin" size={21} aria-hidden />
        {label}
      </div>
    </div>
  );
}

export function ConnectionNotice() {
  return (
    <div
      data-connection-notice
      role="status"
      className="flex items-center gap-2 bg-amber-50 px-4 py-2.5 text-xs font-medium leading-5 text-amber-950"
    >
      <WifiOff size={17} className="shrink-0" aria-hidden />
      Offline · Reconnect to refresh or save changes.
    </div>
  );
}

type RecoveryKind = "offline" | "load" | "update" | "missing" | "unlinked" | "desktop";
const symbols = {
  offline: WifiOff,
  load: Unplug,
  update: CloudOff,
  missing: FileQuestion,
  unlinked: UserRound,
  desktop: Laptop,
};
export function RecoveryScreen({
  kind = "load",
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  secondary,
  contained = false,
  autoRetry = false,
}: {
  kind?: RecoveryKind;
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondary?: { label: string; href: string };
  contained?: boolean;
  autoRetry?: boolean;
}) {
  const online = useOnline();
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const wasOffline = useRef(!online);
  const timer = useRef<number | undefined>(undefined);
  const offline = !online && kind !== "missing" && kind !== "unlinked" && kind !== "desktop";
  const Icon = symbols[offline ? "offline" : kind];
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    const restored = online && wasOffline.current;
    wasOffline.current = !online;
    if (restored && autoRetry) onRetry?.();
  }, [online, onRetry, autoRetry]);
  function retry() {
    if (navigator.onLine !== false) {
      onRetry?.();
      return;
    }
    setChecking(true);
    timer.current = window.setTimeout(() => {
      setChecking(false);
      setChecked(true);
    }, 450);
  }
  return (
    <section
      data-recovery-screen
      className={
        contained
          ? "grid min-h-72 place-items-center py-8"
          : "grid min-h-dvh place-items-center bg-[#f5f8f8] px-5 py-12"
      }
    >
      <div className="mx-auto flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative mb-8 grid size-20 place-items-center rounded-[1.7rem] bg-[#d7efe6] text-emerald-900 ring-8 ring-emerald-50">
          <Icon size={36} strokeWidth={1.65} aria-hidden />
          <span className="absolute -right-6 top-2 size-2 rounded-full bg-emerald-300" />
          <span className="absolute -left-6 bottom-1 size-1.5 rounded-full bg-emerald-400" />
        </div>
        <div role="status">
          <h1 className="text-[1.45rem] font-bold leading-tight tracking-tight text-slate-950">
            {offline ? "No internet connection" : title}
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
            {offline
              ? checked
                ? "Still offline. Check Wi-Fi or mobile data, then try again."
                : autoRetry
                  ? "Check Wi-Fi or mobile data. We’ll try again when you’re connected."
                  : "Check Wi-Fi or mobile data, then reload this page."
              : message}
          </p>
        </div>
        <div className="mt-6 grid w-full max-w-60 gap-2">
          {onRetry && (
            <button
              type="button"
              disabled={checking}
              onClick={retry}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:opacity-75"
            >
              <RefreshCw size={16} className={checking ? "animate-spin" : ""} aria-hidden />
              {checking ? "Checking connection…" : offline ? "Try again" : retryLabel}
            </button>
          )}
          {secondary && (!offline || !onRetry) && (
            <a
              className={
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold " +
                (onRetry
                  ? "text-slate-600 hover:bg-slate-100"
                  : "bg-emerald-800 text-white hover:bg-emerald-900")
              }
              href={secondary.href}
            >
              {secondary.label}
              {!onRetry && <ArrowRight size={16} />}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
