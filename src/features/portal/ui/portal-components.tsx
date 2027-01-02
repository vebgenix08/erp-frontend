import { StudyOwl } from "../../../shared/ui/study-owl";
import { trackSwipe, useActiveIndicator } from "../../../shared/ui/movement";
import { useEffect } from "react";
import { type ReactNode } from "react";
import { type LucideIcon, Inbox, Search } from "lucide-react";

export function PortalHeading({
  icon: Icon,
  title,
  detail,
  action,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="portal-icon">
        <Icon size={21} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold leading-tight tracking-tight text-slate-950 sm:text-xl">
          {title}
        </h2>
        {detail && <p className="mt-1 text-[13px] leading-5 text-slate-600">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

export function PortalSwitch({
  options,
  value,
  onChange,
  label,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const indicator = useActiveIndicator<HTMLDivElement>();
  useEffect(() => {
    const bar = indicator.current;
    const panel = bar?.closest<HTMLElement>(".portal-page");
    if (!panel || !bar) return;
    return trackSwipe(panel, (direction) => {
      const next = options[options.indexOf(value) + direction];
      if (next) {
        onChange(next);
        if (bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: "center" });
      }
    });
  }, [indicator, onChange, options, value]);
  return (
    <div
      ref={indicator}
      role="group"
      aria-label={label}
      className="flex rounded-2xl bg-slate-200/70 p-1 sm:w-fit"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className="portal-switch"
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function PortalSearch({
  label,
  query,
  onChange,
}: {
  label: string;
  query: string;
  onChange: (query: string) => void;
}) {
  return (
    <label className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-slate-500 focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-100">
      <Search size={18} aria-hidden />
      <input
        type="search"
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function PortalAttendanceRing({
  percentage,
  size = 112,
}: {
  percentage: number | null;
  size?: number;
}) {
  const radius = 42;
  const circumference = Math.PI * 2 * radius;
  const safePercentage = percentage === null ? 0 : Math.max(0, Math.min(100, percentage));
  const offset = circumference - (safePercentage / 100) * circumference;
  const stroke = "var(--portal-green)";

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={percentage === null ? "No attendance recorded" : `Attendance ${percentage}%`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--portal-track)"
          strokeWidth="7"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="font-bold tabular-nums tracking-tight" style={{ fontSize: size * 0.205 }}>
        {percentage === null ? "—" : `${Math.round(safePercentage)}%`}
      </span>
    </div>
  );
}

export function PortalEmptyState({
  title,
  message,
  icon: Icon = Inbox,
  action,
}: {
  title: string;
  message: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-3 py-7 text-center sm:py-10">
      <StudyOwl badge={Icon} resting />
      <h3 className="mt-5 text-base font-semibold leading-snug tracking-tight text-slate-900">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-slate-600">{message}</p>
      {action}
    </div>
  );
}
