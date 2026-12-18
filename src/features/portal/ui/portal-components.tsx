import type { ReactNode } from "react";
import { ArrowRight, CircleHelp } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "../../../shared/ui/card";

export function PortalPageHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-1">
      <h2 className="sr-only text-xl font-bold tracking-tight text-slate-950 md:not-sr-only md:text-2xl">
        {title}
      </h2>
      <p className="max-w-3xl text-sm text-slate-600">{description}</p>
    </div>
  );
}

export function PortalMetric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <div className="min-w-0 px-1 sm:px-3">
      <div className="flex items-center justify-center gap-1 text-xs font-medium text-slate-600">
        <span className="hidden sm:block">{icon}</span>
        {label}
      </div>
      <p className="mt-1 text-xl font-bold tabular-nums tracking-tight text-emerald-950 sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block">{detail}</p>
    </div>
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
  const stroke = "#6ee7b7";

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
          stroke="rgba(255,255,255,.14)"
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
      <span
        className="font-bold tabular-nums tracking-tight text-white"
        style={{ fontSize: size * 0.205 }}
      >
        {percentage === null ? "—" : `${Math.round(safePercentage)}%`}
      </span>
    </div>
  );
}

export function PortalSection({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {href ? (
          <Link
            to={href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            View all <ArrowRight size={14} />
          </Link>
        ) : null}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function PortalEmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex flex-col items-center px-3 py-5 text-center sm:py-9">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <CircleHelp size={20} />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-5 text-slate-500">{message}</p>
    </div>
  );
}

export function PortalFeaturePage({
  title,
  description,
  detail,
}: {
  title: string;
  description: string;
  detail: string;
}) {
  return (
    <div className="space-y-5">
      <PortalPageHeading title={title} description={description} />
      <Card className="rounded-2xl border-slate-200 shadow-sm">
        <CardContent className="p-0">
          <PortalEmptyState title="Not available yet" message={detail} />
        </CardContent>
      </Card>
    </div>
  );
}
