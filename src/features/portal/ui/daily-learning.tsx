import { Link } from "react-router-dom";
import type { PortalNotice } from "../model/portal.types";
import { formatAppDate } from "../../../shared/lib/date-format";

export function DailyLearning({
  notices,
  day,
  parent = false,
}: {
  notices: PortalNotice[];
  day: string;
  parent?: boolean;
}) {
  const today = notices.filter((n) => n.date === day);
  const previous = notices.filter((n) => n.date < day);
  const entries = today.length ? today : previous.slice(0, 1);
  const heading = today.length
    ? parent
      ? "What your child learned today"
      : "Today’s learning"
    : entries.length
      ? "Latest class update"
      : "Daily learning journal";
  return (
    <section aria-label={heading} className="portal-paper min-w-0 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-950">{heading}</h3>
        {parent && (
          <Link
            className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800"
            to="/parent/notices"
          >
            All updates
          </Link>
        )}
      </div>
      {!entries.length && (
        <p className="mt-2 text-sm text-slate-600">No classroom updates published yet.</p>
      )}
      {entries.map((item, i) => (
        <details
          key={[day, item.date, item.title, i].join("/")}
          open={i === 0}
          className="mt-2 border-t border-slate-200 [overflow-wrap:anywhere]"
        >
          <summary className="cursor-pointer py-3 text-sm font-semibold text-slate-900">
            {item.subjectName} · {item.title}
            <span className="ml-2 text-xs font-normal text-slate-600">
              {formatAppDate(item.date)}
            </span>
          </summary>
          <p className="whitespace-pre-wrap pb-2 text-sm leading-6 text-slate-600">
            {item.message}
          </p>
        </details>
      ))}
      {!parent && previous.length > (today.length ? 0 : 1) && (
        <details className="mt-2 border-t border-slate-200">
          <summary className="cursor-pointer py-3 text-sm font-semibold">Earlier updates</summary>
          {previous.slice(today.length ? 0 : 1).map((n, i) => (
            <article key={i} className="mb-4 text-sm [overflow-wrap:anywhere]">
              <strong>
                {formatAppDate(n.date)} · {n.subjectName} · {n.title}
              </strong>
              <p className="mt-1 whitespace-pre-wrap">{n.message}</p>
            </article>
          ))}
        </details>
      )}
    </section>
  );
}
