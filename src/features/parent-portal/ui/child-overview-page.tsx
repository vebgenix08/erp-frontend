import { Check, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { getPortalAcademicPath } from "../../../features/portal/model/portal-academic-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

export function ChildOverviewPage() {
  const { availableStudents, selectedStudent, selectStudent } = usePortalContext();

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="Your students"
        description={
          availableStudents.length > 1
            ? "Choose a child to view their classes, attendance and fees."
            : "Student linked to your account"
        }
      />
      {availableStudents.length ? (
        <div className="space-y-3">
          {availableStudents.map((student) => {
            const active = student.studentId === selectedStudent?.studentId;
            return (
              <article
                key={student.studentId}
                className={`grid gap-4 rounded-2xl border border-emerald-100 py-4 transition-colors sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:py-5 ${active ? "bg-emerald-50/60" : "hover:bg-white"}`}
              >
                <div className="flex min-w-0 items-start gap-3 px-3 sm:px-4">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${active ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}
                  >
                    {student.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-slate-950">{student.fullName}</h3>
                    <p className="mt-1 text-sm text-slate-600">{getPortalAcademicPath(student)}</p>
                    {student.campusName ? (
                      <p className="mt-0.5 text-xs text-slate-500">{student.campusName}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 px-3 sm:justify-end sm:px-4">
                  <div className="text-sm text-emerald-950">
                    {student.attendance.percentage === null
                      ? "No attendance yet"
                      : `${student.attendance.percentage}% attendance`}
                  </div>
                  {active ? (
                    <Link
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-white px-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200"
                      to="/parent/dashboard"
                    >
                      <Check size={15} />
                      Overview
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectStudent(student.studentId)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-default disabled:bg-white disabled:text-emerald-800 disabled:ring-1 disabled:ring-emerald-200"
                    >
                      <Users size={15} /> Select
                    </button>
                  )}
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
