import { BookOpen, ExternalLink, FileText } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../../../features/portal/model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

export function StudentLearningPage() {
  const { selectedStudent } = usePortalContext();
  const resources = selectedStudent?.learningResources ?? [];
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title={academic?.resourcesLabel ?? "Learning resources"}
        description={`Materials published for ${selectedStudent ? getPortalAcademicPath(selectedStudent) : "your current academic group"}.`}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {resources.length ? (
          <div className="divide-y divide-slate-100">
            {resources.map((resource, index) => (
              <article
                key={`${resource.title}-${resource.fileId ?? resource.externalUrl ?? index}`}
                className="flex items-start gap-3 px-4 py-4 sm:px-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  {resource.resourceType === "LINK" ? (
                    <ExternalLink size={18} />
                  ) : (
                    <FileText size={18} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-slate-900">{resource.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {resource.subjectName} · Updated{" "}
                    {formatAppDate(resource.updatedAt.slice(0, 10))}
                  </p>
                  {resource.description ? (
                    <p className="mt-2 text-sm leading-6 text-slate-600">{resource.description}</p>
                  ) : null}
                  {resource.externalUrl ? (
                    <a
                      href={resource.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Open resource <ExternalLink size={15} />
                    </a>
                  ) : resource.fileName ? (
                    <p className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                      <BookOpen size={14} /> {resource.fileName} · Contact your institution for
                      access to this file.
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No resources published yet"
            message={`Materials will appear here when teachers publish them for this ${academic?.unitType === "DEGREE" || academic?.unitType === "DIPLOMA" ? "programme or course" : academic?.unitType === "PU" ? "stream and PU year" : "class and subjects"}.`}
          />
        )}
      </section>
    </div>
  );
}
