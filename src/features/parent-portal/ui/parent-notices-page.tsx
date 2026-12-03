import { Bell, CalendarDays } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

export function ParentNoticesPage() {
  const { selectedStudent } = usePortalContext();
  const notices = selectedStudent?.notices ?? [];

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="Class updates"
        description={`Teacher updates published for ${selectedStudent?.fullName ?? "the selected student"}.`}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {notices.length ? (
          <div className="divide-y divide-slate-100">
            {notices.map((notice, index) => (
              <article
                key={`${notice.date}-${notice.title}-${index}`}
                className="flex items-start gap-3 px-4 py-4 sm:px-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Bell size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="font-semibold text-slate-900">{notice.title}</h3>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <CalendarDays size={13} />
                      {formatAppDate(notice.date)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500">{notice.subjectName}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {notice.message}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No class updates yet"
            message="Teacher updates published for this student will appear here."
          />
        )}
      </section>
    </div>
  );
}
