import { Check, GraduationCap, Users } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

export function ChildOverviewPage() {
  const { availableStudents, selectedStudent, selectStudent } = usePortalContext();

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="Linked students"
        description="Only student profiles linked to this parent account are shown here."
      />
      {availableStudents.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {availableStudents.map((student) => {
            const active = student.studentId === selectedStudent?.studentId;
            return (
              <article
                key={student.studentId}
                className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${active ? "border-indigo-300 ring-1 ring-indigo-100" : "border-slate-200"}`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <GraduationCap size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-slate-950">
                      {student.fullName}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {[student.className, student.sectionName].filter(Boolean).join(" · ") ||
                        "Class placement unavailable"}
                    </p>
                    {student.campusName ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{student.campusName}</p>
                    ) : null}
                  </div>
                  {active ? (
                    <Check
                      size={17}
                      className="shrink-0 text-indigo-700"
                      aria-label="Selected student"
                    />
                  ) : null}
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">Attendance</p>
                    <p className="mt-0.5 text-lg font-bold text-slate-900">
                      {student.attendance.percentage === null
                        ? "—"
                        : `${student.attendance.percentage}%`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => selectStudent(student.studentId)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-700 px-3 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-default disabled:bg-slate-100 disabled:text-slate-600"
                  >
                    {active ? (
                      <>
                        <Check size={15} /> Selected
                      </>
                    ) : (
                      <>
                        <Users size={15} /> View student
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
