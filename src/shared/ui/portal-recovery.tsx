import { useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  CircleHelp,
  Clock,
  FileSearch,
  GraduationCap,
  Headphones,
  Home,
  Lightbulb,
  LockKeyhole,
  RefreshCw,
  Server,
  Users,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import type { PortalAudience, PortalIssue } from "../lib/portal-recovery";
import { useOnline } from "./offline-screen";
import "./portal-recovery.css";

const artIcons = {
  offline: WifiOff,
  busy: Server,
  timeout: Clock,
  maintenance: Wrench,
  missing: FileSearch,
  expired: LockKeyhole,
};

function copyFor(audience: PortalAudience | undefined) {
  const portal = audience ? audience + " portal" : "portal";
  return {
    offline: [
      "You’re offline",
      `Check your Wi-Fi or mobile data, then try connecting to the ${portal} again.`,
    ],
    busy: [
      "The portal is busy",
      "Many people are using the portal right now. Give it a moment, then try again.",
    ],
    timeout: [
      "Page timed out",
      `We couldn’t load this page in the ${portal}. Please try again in a moment.`,
    ],
    maintenance: [
      "Portal maintenance",
      `We’re updating the ${portal}. Please check back in a little while.`,
    ],
    missing: [
      "Page not found",
      audience === "parent"
        ? "This link may be out of date. Check your dashboard for your child’s latest updates."
        : audience === "student"
          ? "This link may be out of date. Check your dashboard for classes and updates."
          : "This link may be out of date. Return home to find the page you need.",
    ],
    expired: ["Your session expired", `Sign in again to return to the ${portal}.`],
    load: [
      "We couldn’t load this page",
      "Check your connection and try again. If the problem continues, contact your institution.",
    ],
    update: ["This page needs a refresh", "Reload to get the latest version of this page."],
  } as const;
}

type Panel = "tips" | "help";
function RecoveryHelp({
  panel,
  issue,
  audience,
  close,
  retry,
}: {
  panel: Panel;
  issue: PortalIssue;
  audience: PortalAudience | undefined;
  close: () => void;
  retry: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const tips = panel === "tips";
  const questions = [
    [
      "offline",
      "How can I reconnect?",
      "Turn off airplane mode and switch between Wi-Fi and mobile data. If the network has a sign-in page, open it first.",
    ],
    [
      "busy",
      "What if the portal stays busy?",
      "Wait a few minutes and try again. If a payment was interrupted, check payment history or ask the accounts office before paying again.",
    ],
    [
      "timeout",
      "What if a page takes too long?",
      "Try loading the page again. Check whether a payment or submission was recorded before repeating it.",
    ],
    [
      "missing",
      "What if a link won’t open?",
      audience === "parent"
        ? "Open your dashboard and choose your child. If the link still doesn’t work, ask your institution for a new one."
        : "Open the page from your dashboard. If it’s missing, ask your institution for an updated link.",
    ],
    [
      "expired",
      "Why was I signed out?",
      "Your session may have expired. Sign in through the official portal. Never share your password or a sign-in code.",
    ],
    [
      "maintenance",
      "When will the portal reopen?",
      "Check again later. For an urgent deadline, contact your institution.",
    ],
    [
      "load",
      "How do I report a problem?",
      "Tell your institution which page you were using, what happened and when. Leave out passwords, codes and personal details.",
    ],
  ];
  useLayoutEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="recovery-dialog"
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const r = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="recovery-dialog-head">
        {tips ? <Lightbulb aria-hidden /> : <Headphones aria-hidden />}
        <button type="button" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <h2 id={title}>{tips ? "Connection tips" : "Help Center"}</h2>
      {tips ? (
        <>
          <p>Try these steps to get back online.</p>
          <ol>
            <li>Check that airplane mode is off.</li>
            <li>Switch between Wi-Fi and mobile data, or move closer to your router.</li>
            <li>On a campus or public network, open its sign-in page first.</li>
          </ol>
          <p>
            {audience === "student"
              ? "Keep a copy of unfinished work until you reconnect."
              : "If a payment was interrupted, check payment history before paying again."}
          </p>
          <button
            type="button"
            className="recovery-button primary"
            onClick={() => {
              close();
              retry();
            }}
          >
            <RefreshCw size={18} aria-hidden />
            Try again
          </button>
        </>
      ) : (
        <>
          <p>Quick answers for the {audience ? audience + " " : ""}portal</p>
          {questions.map(([key, question, answer]) => (
            <details key={key} open={key === issue}>
              <summary>
                {question}
                <ChevronDown size={18} aria-hidden />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
          <button type="button" className="recovery-button primary" onClick={close}>
            Got it
          </button>
        </>
      )}
    </dialog>
  );
}

type PortalRecoveryProps = {
  audience?: PortalAudience | undefined;
  issue: PortalIssue;
  retryAt?: number | undefined;
  onRetry?: () => void;
  dashboard?: string;
  onLogin?: () => void;
  contained?: boolean;
};

export function PortalRecovery({
  audience,
  issue,
  retryAt,
  onRetry,
  dashboard,
  onLogin,
  contained = false,
}: PortalRecoveryProps) {
  const online = useOnline();
  const offline = !online && !!onRetry;
  const state = offline ? "offline" : issue;
  const [title, message] = copyFor(audience)[state];
  const [panel, setPanel] = useState<Panel | null>(null);
  const [artFailed, setArtFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const waitingForConnection = useRef(!online);
  const seconds = retryAt ? Math.max(0, Math.ceil((retryAt - now) / 1000)) : 0;
  const coolingDown = seconds > 0;
  const blocked = checking || coolingDown;
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastAction = useRef(-Infinity);
  const Heading = contained ? "h2" : "h1";
  const art = state === "load" || state === "update" ? "timeout" : state;
  const Icon = artIcons[art];
  const role =
    audience === "parent"
      ? "Parent Portal"
      : audience === "student"
        ? "Student Portal"
        : "Education Portal";
  const AudienceIcon =
    audience === "parent" ? Users : audience === "student" ? GraduationCap : BookOpen;
  const home = dashboard ?? (audience ? "/" + audience + "/dashboard" : "/");
  const showDashboard =
    (state === "timeout" || state === "update") && !!audience && window.location.pathname !== home;
  useEffect(() => {
    const previous = document.title;
    if (contained) return;
    document.title = title + " · " + role + " · Vebgenix";
    heading.current?.focus({ preventScroll: true });
    return () => {
      document.title = previous;
    };
  }, [title, role, contained]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!coolingDown) return;
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(clock);
  }, [coolingDown]);
  useEffect(() => {
    if (!online) {
      waitingForConnection.current = true;
      return;
    }
    if (waitingForConnection.current && !seconds && onRetry && issue !== "update") {
      waitingForConnection.current = false;
      onRetry();
    }
  }, [online, seconds, issue, onRetry]);
  function retry() {
    if (!onRetry || blocked || Date.now() - lastAction.current < 400) return;
    lastAction.current = Date.now();
    if (navigator.onLine !== false) {
      onRetry();
      return;
    }
    setChecking(true);
    setFeedback("");
    timer.current = window.setTimeout(() => {
      setChecking(false);
      if (!navigator.onLine) setFeedback("Still offline. Check your Wi-Fi or mobile data.");
    }, 450);
  }
  const retryLabel =
    state === "maintenance" ? "Check status" : state === "update" ? "Reload page" : "Try again";
  return (
    <section
      className={"portal-recovery" + (contained ? " is-contained" : "")}
      data-recovery-screen={state}
      aria-label={title}
    >
      {!contained && (
        <header>
          <div className="recovery-brand">
            <img
              src="/favicon.svg"
              alt=""
              width={42}
              height={42}
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
            />
            <div>
              Vebgenix
              <span className="recovery-audience">
                <AudienceIcon size={16} aria-hidden />
                {role}
              </span>
            </div>
          </div>
          <button type="button" className="recovery-help" onClick={() => setPanel("help")}>
            <CircleHelp size={20} aria-hidden />
            Help Center
          </button>
        </header>
      )}
      <div className="recovery-body">
        <div className="recovery-art" data-state={art} aria-hidden>
          {artFailed ? (
            <Icon size={120} strokeWidth={1.5} />
          ) : (
            <div>
              <img
                width={1254}
                height={1254}
                alt=""
                src="/portal-recovery/illustrations.webp"
                onError={() => setArtFailed(true)}
              />
            </div>
          )}
        </div>
        <div className="recovery-message">
          <Heading tabIndex={-1} ref={heading} className="outline-none">
            {title}
          </Heading>
          <p className="recovery-copy">{message}</p>
          <div className="recovery-actions">
            {state === "missing" ? (
              <a className="recovery-button primary" href={home}>
                <Home size={20} aria-hidden />
                {audience ? "Go to dashboard" : "Back to home"}
              </a>
            ) : state === "expired" ? (
              <button type="button" className="recovery-button primary" onClick={onLogin}>
                <LockKeyhole size={20} aria-hidden />
                Sign in again
              </button>
            ) : (
              <button
                type="button"
                className="recovery-button primary"
                onClick={retry}
                disabled={blocked}
                aria-busy={checking}
              >
                <RefreshCw
                  size={20}
                  aria-hidden
                  className={checking ? "motion-safe:animate-spin" : ""}
                />
                {checking ? "Checking…" : seconds ? `Retry in ${seconds}s` : retryLabel}
              </button>
            )}
            {state === "offline" ? (
              <button type="button" className="recovery-button" onClick={() => setPanel("tips")}>
                <Lightbulb size={20} aria-hidden />
                Connection tips
              </button>
            ) : showDashboard ? (
              <a href={home} className="recovery-button">
                <Home size={20} aria-hidden />
                Dashboard
              </a>
            ) : contained ? (
              <button type="button" className="recovery-button" onClick={() => setPanel("help")}>
                <CircleHelp size={20} aria-hidden />
                Get help
              </button>
            ) : null}
            <span role="status" className="recovery-feedback">
              {offline && feedback}
            </span>
          </div>
        </div>
      </div>
      {panel && (
        <RecoveryHelp
          panel={panel}
          issue={state}
          audience={audience}
          close={() => setPanel(null)}
          retry={retry}
        />
      )}
    </section>
  );
}
