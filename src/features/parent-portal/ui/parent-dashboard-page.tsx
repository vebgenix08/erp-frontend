import {
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ChevronRight,
  CreditCard,
  GraduationCap,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  getPortalAcademicPath,
  getPortalAcademicPresentation,
} from "../../../features/portal/model/portal-academic-context";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import {
  PortalAttendanceRing,
  PortalEmptyState,
} from "../../../features/portal/ui/portal-components";

export function ParentDashboardPage() {
  const { selectedStudent, availableStudents, displayName, selectStudent } = usePortalContext();
  if (!selectedStudent) return null;

  const academic = getPortalAcademicPresentation(selectedStudent);
  const attendance = selectedStudent.attendance;
  const latestUpdate = selectedStudent.notices[0];

  return (
    <div className="space-y-7 sm:space-y-9">
      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#1e4742] px-5 py-6 text-white shadow-[0_18px_50px_-34px_rgba(30,71,66,.45)] sm:px-8 sm:py-8 lg:px-8 lg:py-5 md:bg-[#3d566e] md:shadow-[0_18px_50px_-34px_rgba(61,86,110,.45)]">
        <div className="relative grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-10 lg:gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200/90">
              Family learning overview
            </p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-4xl lg:mt-2 lg:text-[2.5rem]">
              Welcome, {displayName.split(/\s+/)[0] || "Parent"}.
              <span className="mt-1 block text-emerald-200">
                Here’s how {selectedStudent.fullName.split(/\s+/)[0]} is progressing.
              </span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/85 sm:text-base lg:mt-2">
              {[
                selectedStudent.academicYear,
                selectedStudent.campusName,
                getPortalAcademicPath(selectedStudent),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 lg:mt-4">
              <Link
                to="/parent/attendance"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-300 px-4 text-sm font-semibold text-emerald-950 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-200"
              >
                Attendance <ArrowUpRight size={16} />
              </Link>
              <Link
                to="/parent/results"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                {academic.resultsLabel} <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3 pr-5 backdrop-blur-sm sm:flex-col sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0">
            <PortalAttendanceRing percentage={attendance.percentage} size={92} />
            <p className="min-w-0 text-xs leading-5 text-white/80 sm:max-w-[10rem] sm:text-center">
              {attendance.held
                ? `${attendance.attended} of ${attendance.held} submitted classes attended`
                : "Attendance appears after the institution submits a class register."}
            </p>
          </div>
        </div>
      </section>

      {availableStudents.length > 1 ? (
        <section aria-labelledby="children-heading">
          <div className="flex items-end justify-between gap-3 border-b border-slate-200 pb-3">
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
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
            >
              All profiles <ChevronRight size={15} />
            </Link>
          </div>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-3 [scrollbar-width:thin]">
            {availableStudents.map((student) => {
              const active = student.studentId === selectedStudent.studentId;
              return (
                <button
                  key={student.studentId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectStudent(student.studentId)}
                  className={`flex min-w-52 shrink-0 items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all duration-200 ${active ? "border-emerald-300 bg-emerald-50 ring-1 ring-emerald-100" : "border-slate-200 bg-white hover:border-emerald-200 hover:bg-emerald-50/50"}`}
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold ${active ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}
                  >
                    {student.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-950">
                      {student.fullName}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {getPortalAcademicPath(student) || "Placement pending"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="child-overview-heading">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
              Selected student
            </p>
            <h3
              id="child-overview-heading"
              className="mt-1 text-xl font-semibold tracking-tight text-slate-950"
            >
              {selectedStudent.fullName}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {academic.unitLabel} · {academic.programLabel}:{" "}
              {selectedStudent.programName || "Not recorded"} · {academic.levelLabel}
            </p>
          </div>
          <span className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex">
            <Users size={14} /> {availableStudents.length} linked{" "}
            {availableStudents.length === 1 ? "student" : "students"}
          </span>
        </div>
        <div className="grid gap-8 pt-5 lg:grid-cols-[1fr_1fr] lg:gap-12">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-950">Attendance record</p>
                <p className="mt-1 text-xs text-slate-500">
                  {attendance.held
                    ? `${attendance.held} submitted class sessions`
                    : "No submitted sessions yet"}
                </p>
              </div>
              <Link
                to="/parent/attendance"
                aria-label={`View ${selectedStudent.fullName}'s attendance`}
                className="grid h-10 w-10 place-items-center rounded-full text-emerald-800 transition-colors hover:bg-emerald-50"
              >
                <ArrowUpRight size={18} />
              </Link>
            </div>
            {attendance.recentSessions.length ? (
              <ol className="mt-2 divide-y divide-slate-200">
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
                        <p className="truncate text-sm font-semibold text-slate-950">
                          {item.subjectName}
                        </p>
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

          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="text-sm font-semibold text-slate-950">Latest institution update</p>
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
                  className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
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

      <nav
        aria-label="Parent shortcuts"
        className="grid border-y border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-slate-200"
      >
        {[
          { to: "/parent/results", label: academic.resultsLabel, icon: GraduationCap },
          { to: "/parent/fees", label: "Fee payments", icon: CreditCard },
          {
            to: "/parent/notices",
            label:
              academic.unitType === "DEGREE" || academic.unitType === "DIPLOMA"
                ? "Course updates"
                : "Class updates",
            icon: BookOpenCheck,
          },
        ].map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 px-1 py-3 text-sm font-semibold text-slate-700 transition-colors hover:text-emerald-800 sm:border-b-0 sm:px-4"
          >
            <span className="flex min-w-0 items-center gap-3">
              <Icon size={17} className="shrink-0 text-emerald-700" />
              <span className="truncate">{label}</span>
            </span>
            <ArrowUpRight
              size={16}
              className="shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>
        ))}
      </nav>
    </div>
  );
}
