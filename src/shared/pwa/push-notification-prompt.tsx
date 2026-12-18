import { BellRing, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "../../features/session/model/session-provider";
import { Button } from "../ui/button";
import { getPushNotificationStatus } from "./push-notifications.api";
import {
  currentPushSubscription,
  enablePushNotifications,
  reconcilePushSubscription,
  supportsWebPush,
  testPushNotifications,
} from "./push-notifications";

const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
const BLOCKED_PERMISSION_MESSAGE =
  "Notifications are blocked for this site. In your browser’s site settings, set Notifications to Allow, reload this page, then select Enable alerts.";
const UNSUPPORTED_BROWSER_MESSAGE =
  "This browser cannot receive background notifications. Open this app in an installed version of Chrome, Edge, or Brave and try again.";

function notificationErrorMessage(error: unknown, action: "check" | "enable") {
  const rawMessage = error instanceof Error ? error.message : "";
  if (/temporarily busy|too\s*many\s*requests|rate exceeded|\b429\b|throttl/i.test(rawMessage)) {
    return "The notification service is busy right now. Wait a minute, then try again.";
  }
  if (rawMessage === BLOCKED_PERMISSION_MESSAGE) return BLOCKED_PERMISSION_MESSAGE;
  if (
    /push notifications are not supported|notification permission was not granted|notification permission request|notification service did not become ready|browser notification service did not respond|browser did not provide valid push encryption keys|browser could not register with its notification service/i.test(
      rawMessage,
    )
  ) {
    return rawMessage;
  }
  return action === "check"
    ? "Notification availability could not be checked. Please try again shortly."
    : "Notifications could not be enabled. Check your connection and try again.";
}

export function PushNotificationPrompt({ suppressed = false }: { suppressed?: boolean }) {
  const { session, status } = useSession();
  const isPlatformAdmin =
    session?.user.role?.trim().toUpperCase() === "SUPER_ADMIN" ||
    session?.user.roles?.some((role) => role.code.trim().toUpperCase() === "SUPER_ADMIN");
  const hasSession = Boolean(session);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [working, setWorking] = useState(false);
  const [workingStage, setWorkingStage] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusRetry, setStatusRetry] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const setup = useRef<AbortController | null>(null);

  const dismissKey = session?.user.id ? `push-prompt-dismissed:${session.user.id}` : null;

  useEffect(() => {
    setWorking(false);
    setWorkingStage(null);
    return () => setup.current?.abort();
  }, [dismissKey, status]);

  useEffect(() => {
    let active = true;
    if (status !== "authenticated" || !hasSession || isPlatformAdmin || !import.meta.env.PROD) {
      setVisible(false);
      return;
    }
    if (statusRetry === 0) setVisible(false);
    setMessage(statusRetry === 0 ? null : "Checking notification availability…");
    setCheckingStatus(statusRetry > 0);
    setPublicKey(null);
    const browserSupported = supportsWebPush();
    void Promise.all([
      getPushNotificationStatus(),
      browserSupported ? currentPushSubscription() : Promise.resolve(null),
    ])
      .then(async ([server, browser]) => {
        if (!active) return;
        if (!server.configured || !server.publicKey) {
          setPublicKey(null);
          setVisible(false);
          return;
        }
        setPublicKey(server.publicKey);
        if (!browserSupported) {
          setMessage(UNSUPPORTED_BROWSER_MESSAGE);
          setVisible(true);
          return;
        }
        if (Notification.permission === "denied") {
          setMessage(BLOCKED_PERMISSION_MESSAGE);
          setVisible(true);
          return;
        }
        if (browser && Notification.permission === "granted") {
          if (!server.subscribed) await reconcilePushSubscription();
          if (active) {
            setMessage(null);
            setVisible(false);
          }
          return;
        }
        setMessage(null);
        const dismissedAt = dismissKey ? Number(localStorage.getItem(dismissKey) ?? 0) : 0;
        if (Date.now() - dismissedAt > DISMISS_MS) setVisible(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setPublicKey(null);
        setMessage(notificationErrorMessage(error, "check"));
        setVisible(true);
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [dismissKey, hasSession, isPlatformAdmin, status, statusRetry]);

  function dismiss() {
    setup.current?.abort();
    setWorking(false);
    if (dismissKey) localStorage.setItem(dismissKey, String(Date.now()));
    setVisible(false);
  }

  function retryStatusCheck() {
    setStatusRetry((current) => current + 1);
  }

  async function enable() {
    if (!publicKey) return;
    setup.current?.abort();
    const controller = new AbortController();
    setup.current = controller;
    const { signal } = controller;
    setWorking(true);
    setWorkingStage("Waiting for browser permission…");
    setMessage(null);
    try {
      const stages = {
        permission: "Waiting for browser permission…",
        browser: "Connecting to the browser notification service…",
        waiting: "Still connecting. This can take up to a minute on a new device.",
        saving: "Saving this device…",
      };
      const subscription = await enablePushNotifications(
        publicKey,
        (stage) => {
          if (!signal.aborted) setWorkingStage(stages[stage]);
        },
        signal,
      );
      if (signal.aborted) return;
      setWorkingStage("Sending a test alert…");
      const result = await testPushNotifications(subscription);
      if (signal.aborted) return;
      if (result.delivered !== 1) {
        throw new Error(
          "The browser subscription was saved, but the test alert was not delivered.",
        );
      }
      setMessage("Notifications enabled. A test alert was sent to this device.");
      window.setTimeout(() => {
        if (!signal.aborted) setVisible(false);
      }, 4_000);
    } catch (error) {
      if (!signal.aborted) setMessage(notificationErrorMessage(error, "enable"));
    } finally {
      if (!signal.aborted) {
        setWorking(false);
        setWorkingStage(null);
      }
    }
  }

  if (!visible || suppressed) return null;

  return (
    <aside
      aria-live="polite"
      className="portal-floating-prompt fixed bottom-4 left-1/2 z-[101] w-[min(25rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-slate-700 bg-slate-950 p-4 text-white shadow-2xl sm:left-auto sm:right-4 sm:translate-x-0"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
          <BellRing aria-hidden="true" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block text-sm font-semibold">
            Enable notifications on this device
          </strong>
          <p className="mt-1 text-xs leading-5 text-slate-300">
            Receive attendance, timetable, assessment and institutional updates even when the app is
            closed.
          </p>
          {(workingStage || message) && (
            <p className="mt-2 text-xs font-medium text-blue-200" role="status">
              {workingStage || message}
            </p>
          )}
          <div className="mt-3 flex items-center gap-2">
            {publicKey ? (
              <Button size="sm" disabled={working || checkingStatus} onClick={() => void enable()}>
                {working ? <Loader2 className="animate-spin" /> : <BellRing />}
                {working ? "Setting up…" : "Enable alerts"}
              </Button>
            ) : (
              <Button size="sm" disabled={checkingStatus} onClick={retryStatusCheck}>
                {checkingStatus ? <Loader2 className="animate-spin" /> : null}
                {checkingStatus ? "Checking..." : "Try again"}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-slate-300 hover:bg-white/10 hover:text-white"
              onClick={dismiss}
            >
              Not now
            </Button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification setup"
          className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          onClick={dismiss}
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
    </aside>
  );
}
