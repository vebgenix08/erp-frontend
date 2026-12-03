import type { ReactNode } from "react";
import { ArrowRight, CircleHelp } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "../../../shared/ui/card";

export function PortalPageHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{title}</h2>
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
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          {icon}
        </span>
      </CardContent>
    </Card>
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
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
    <div className="flex flex-col items-center px-4 py-10 text-center sm:py-14">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <CircleHelp size={20} />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{message}</p>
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
