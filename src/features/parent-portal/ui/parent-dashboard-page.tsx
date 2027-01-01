import { portalInitials } from "../../portal/model/portal-format";
import { ArrowUpRight, Bell, CalendarDays, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  getPortalAcademicPath,
  getPortalAcademicPresentation,
} from "../../../features/portal/model/portal-academic-context";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalOverview } from "../../portal/ui/portal-overview";
import { PortalEmptyState } from "../../portal/ui/portal-components";

export function ParentDashboardPage() {
  const { selectedStudent, availableStudents, selectStudent } = usePortalContext();
  if (!selectedStudent) return null;

  const academic = getPortalAcademicPresentation(selectedStudent);
  const attendance = selectedStudent.attendance;
  const latestUpdate = selectedStudent.notices[0];

  return (
    <div className="portal-page">
      <PortalOverview student={selectedStudent} audience="parent" />

      {availableStudents.length > 1 ? (
        <section aria-labelledby="children-heading">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Family
              </p>
              <h3
                id="children-heading"
                className="mt-1 text-xl font-semibold tracking-tight text-slate-950"
              >
                Choose a student
              </h3>
            </div>
            <Link
              to="/parent/children"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
            >
              All profiles <ChevronRight size={15} />
            </Link>
          </div>
          <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">
            {availableStudents.map((student) => {
              const active = student.studentId === selectedStudent.studentId;
              return (
                <button
                  key={student.studentId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectStudent(student.studentId)}
                  className={`flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all duration-200 ${active ? "border-emerald-300 bg-emerald-50 ring-1 ring-emerald-100" : "border-slate-200 bg-white hover:border-emerald-200 hover:bg-emerald-50/50"}`}
                >
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${active ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}
                  >
                    {portalInitials(student.fullName)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-950">
                      {student.fullName}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">
                      {getPortalAcademicPath(student) || "Placement pending"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section aria-label="Recent activity">
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="portal-paper px-4 pb-1 pt-3 sm:px-5 sm:pt-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-950">
                  Recent attendance
                </h3>
              </div>
              <Link
                to="/parent/attendance"
                aria-label={`View ${selectedStudent.fullName}'s attendance`}
                className="grid h-11 w-11 place-items-center rounded-full text-emerald-800 transition-colors hover:bg-emerald-50"
              >
                <ArrowUpRight size={18} />
              </Link>
            </div>
            {attendance.recentSessions.length ? (
              <ol className="divide-y divide-slate-200">
                {attendance.recentSessions.slice(0, 4).map((item, index) => (
                  <li
                    key={`${item.date}-${item.subjectName}-${index}`}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                        <CalendarDays size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-950">{item.subjectName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{formatAppDate(item.date)}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.status === "PRESENT" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}
                    >
                      {item.status === "PRESENT" ? "Present" : "Absent"}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="py-1">
                <PortalEmptyState
                  title="No attendance submitted yet"
                  message="Recent attendance will show here after the class register is submitted."
                />
              </div>
            )}
          </div>

          <div className="portal-paper px-4 pb-1 pt-3 sm:px-5 sm:pt-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-950">Latest update</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Updates shared with this{" "}
                  {academic.unitType === "DEGREE" || academic.unitType === "DIPLOMA"
                    ? "programme"
                    : "class"}
                </p>
              </div>
              <Bell size={17} className="text-emerald-700" />
            </div>
            {latestUpdate ? (
              <article className="py-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                  {formatAppDate(latestUpdate.date)} · {latestUpdate.subjectName}
                </p>
                <h4 className="mt-2 text-lg font-semibold leading-snug text-slate-950">
                  {latestUpdate.title}
                </h4>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {latestUpdate.message}
                </p>
                <Link
                  to="/parent/notices"
                  className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
                >
                  All updates <ArrowUpRight size={15} />
                </Link>
              </article>
            ) : (
              <div className="py-1">
                <PortalEmptyState
                  title="No updates published"
                  message="Institution updates for this student will appear here."
                />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
