import { Check, Users } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  formatPortalSectionLabel,
  getPortalAcademicPresentation,
} from "../../../features/portal/model/portal-academic-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

export function ChildOverviewPage() {
  const { availableStudents, selectedStudent, selectStudent } = usePortalContext();

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="Your students"
        description="Choose a profile to view the academic and attendance details linked to your account."
      />
      {availableStudents.length ? (
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {availableStudents.map((student) => {
            const active = student.studentId === selectedStudent?.studentId;
            const academic = getPortalAcademicPresentation(student);
            return (
              <article
                key={student.studentId}
                className={`grid gap-4 py-4 transition-colors sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:py-5 ${active ? "bg-emerald-50/60" : "hover:bg-white"}`}
              >
                <div className="flex min-w-0 items-start gap-3 px-3 sm:px-4">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${active ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}
                  >
                    {student.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-slate-950">
                      {student.fullName}
                    </h3>
                    <p className="mt-1 truncate text-sm text-slate-600">
                      {[
                        academic.unitLabel,
                        student.programName,
                        academic.levelLabel,
                        formatPortalSectionLabel(academic.sectionLabel, student.sectionName),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {student.campusName ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{student.campusName}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 px-3 sm:justify-end sm:px-4">
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 sm:w-24">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-[width] duration-500"
                        style={{ width: `${student.attendance.percentage ?? 0}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      {student.attendance.percentage === null
                        ? "—"
                        : `${student.attendance.percentage}%`}
                    </span>
                    <span className="hidden text-xs text-slate-500 sm:inline">attendance</span>
                  </div>
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => selectStudent(student.studentId)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-default disabled:bg-white disabled:text-emerald-800 disabled:ring-1 disabled:ring-emerald-200"
                  >
                    {active ? (
                      <>
                        <Check size={15} /> Viewing
                      </>
                    ) : (
                      <>
                        <Users size={15} /> View profile
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <PortalEmptyState
            title="No linked students"
            message="Contact the institution administrator to link a student profile to this parent login."
          />
        </div>
      )}
    </div>
  );
}
