import { Bell, Search } from "lucide-react";
import { useState } from "react";
import { usePortalContext } from "../../portal/model/use-portal-context";
import { getPortalAcademicPath } from "../../portal/model/portal-academic-context";
import { PortalEmptyState, PortalHeading, PortalSearch } from "../../portal/ui/portal-components";
import { formatAppDate } from "../../../shared/lib/date-format";

export function ParentNoticesPage() {
  const { selectedStudent: student } = usePortalContext();
  const [query, setQuery] = useState("");
  if (!student) return null;
  const items = student.notices.filter((n) =>
    [n.title, n.message, n.subjectName]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="portal-page">
      <PortalHeading icon={Bell} title={student.fullName} detail={getPortalAcademicPath(student)} />
      {student.notices.length > 0 && (
        <PortalSearch label="Search updates" query={query} onChange={setQuery} />
      )}
      <section className="portal-paper divide-y divide-slate-100">
        {items.length ? (
          items.map((notice, i) => (
            <article key={i} className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="portal-kicker">{notice.subjectName}</span>
                <time className="text-xs text-slate-600" dateTime={notice.date}>
                  {formatAppDate(notice.date)}
                </time>
              </div>
              <h3 className="portal-heading mt-2">{notice.title}</h3>
              <p className="mt-2 max-w-prose whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {notice.message}
              </p>
            </article>
          ))
        ) : student.notices.length ? (
          <PortalEmptyState
            icon={Search}
            title="No matching updates"
            message="Try another word or subject."
            action={
              <button className="portal-action mt-4" onClick={() => setQuery("")}>
                Clear search
              </button>
            }
          />
        ) : (
          <PortalEmptyState
            icon={Bell}
            title="You're up to date"
            message="New messages from teachers will appear here."
          />
        )}
      </section>
    </div>
  );
}
