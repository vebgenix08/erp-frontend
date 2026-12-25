import { BookOpen, ExternalLink, FileText, Search } from "lucide-react";
import { useState } from "react";
import { usePortalContext } from "../../portal/model/use-portal-context";
import { getPortalAcademicPath } from "../../portal/model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalHeading, PortalSearch } from "../../portal/ui/portal-components";

export function StudentLearningPage() {
  const { selectedStudent: student } = usePortalContext();
  const [query, setQuery] = useState("");
  if (!student) return null;
  const list = student.learningResources;
  const filtered = list.filter((r) =>
    [r.title, r.subjectName, r.fileName, r.description]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="portal-page">
      <PortalHeading
        icon={BookOpen}
        title="Study materials"
        detail={getPortalAcademicPath(student)}
      />
      {!!list.length && (
        <PortalSearch label="Search by title or subject" query={query} onChange={setQuery} />
      )}
      <section className="portal-paper divide-y divide-slate-100">
        {filtered.length ? (
          filtered.map((r, i) => (
            <article key={i} className="flex flex-wrap items-start gap-3 p-4 sm:p-5">
              <div className="min-w-0 grow basis-56">
                <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="portal-kicker">{r.subjectName}</span>
                  <span className="text-xs text-slate-500">
                    {formatAppDate(r.updatedAt.slice(0, 10))}
                  </span>
                </div>
                <h3 className="portal-heading">{r.title}</h3>
                {r.description && (
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                    {r.description}
                  </p>
                )}
                {r.fileName && (
                  <p className="mt-3 flex items-start gap-2 text-xs text-slate-600">
                    <FileText className="shrink-0" size={16} />
                    <span>
                      {r.fileName}
                      {!r.externalUrl && " · Ask your teacher for file access."}
                    </span>
                  </p>
                )}
              </div>
              {r.externalUrl && /^https?:\/\//i.test(r.externalUrl) && (
                <a href={r.externalUrl} rel="noreferrer" target="_blank" className="portal-action">
                  Open resource <ExternalLink size={16} />
                </a>
              )}
            </article>
          ))
        ) : list.length ? (
          <PortalEmptyState
            icon={Search}
            title="No matching resources"
            message="Try another subject or title."
            action={
              <button className="portal-action mt-4" onClick={() => setQuery("")}>
                Clear search
              </button>
            }
          />
        ) : (
          <PortalEmptyState
            icon={BookOpen}
            title="No resources yet"
            message="Files and links shared by your teachers will appear here."
          />
        )}
      </section>
    </div>
  );
}
