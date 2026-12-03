import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock3,
  GraduationCap,
  MoveRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  formatPortalSectionLabel,
  getPortalAcademicPresentation,
} from "../../../features/portal/model/portal-academic-context";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import {
  PortalAttendanceRing,
  PortalEmptyState,
  PortalMetric,
} from "../../../features/portal/ui/portal-components";

const dayKeys = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function clock(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function StudentDashboardPage() {
  const { selectedStudent, displayName } = usePortalContext();
  if (!selectedStudent) return null;

  const academic = getPortalAcademicPresentation(selectedStudent);
  const attendance = selectedStudent.attendance;
  const today = dayKeys[new Date().getDay()];
  const todayEntries = selectedStudent.timetable
    .filter((entry) => entry.dayOfWeek.toUpperCase() === today)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  const recent = attendance.recentSessions.slice(0, 4);
  const firstName = (displayName || selectedStudent.fullName).trim().split(/\s+/)[0];

  const story =
    academic.unitType === "SCHOOL"
      ? "Your school day"
      : academic.unitType === "PU"
        ? "Your college year"
        : academic.unitType === "DIPLOMA"
          ? "Your diploma journey"
          : academic.unitType === "DEGREE"
            ? "Your degree programme"
            : "Your academic journey";

  return (
    <div className="space-y-7 sm:space-y-9">
      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#102b28] px-5 py-6 text-white shadow-[0_18px_50px_-34px_rgba(16,43,40,.8)] sm:px-8 sm:py-8 lg:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full border border-white/[0.07]"
        />
        <div className="relative grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200/80">
              <span>{selectedStudent.academicYear || "Student portal"}</span>
              {selectedStudent.academicUnitName ? <span aria-hidden="true">/</span> : null}
              {selectedStudent.academicUnitName ? (
                <span>{selectedStudent.academicUnitName}</span>
              ) : null}
            </div>
            <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-4xl lg:text-[3.25rem]">
              {greeting()}, {firstName}.
              <span className="mt-1 block text-emerald-200">Keep your momentum.</span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
              {story} ·{" "}
              {[
                selectedStudent.programName,
                academic.levelLabel,
                formatPortalSectionLabel(academic.sectionLabel, selectedStudent.sectionName),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <Link
              to="/student/timetable"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-300 px-4 text-sm font-semibold text-emerald-950 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-200"
            >
              {academic.timetableLabel} <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3 pr-5 backdrop-blur-sm sm:flex-col sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0">
            <PortalAttendanceRing percentage={attendance.percentage} size={104} />
            <p className="text-xs leading-5 text-white/65 sm:text-center">
              {attendance.held
                ? `${attendance.attended} of ${attendance.held} submitted classes attended`
                : "Attendance appears after the institution submits a class register."}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Academic snapshot"
        className="grid gap-x-8 sm:grid-cols-3 sm:divide-x sm:divide-slate-200"
      >
        <PortalMetric
          label="Classes recorded"
          value={String(attendance.held)}
          detail="Submitted attendance sessions"
          icon={<Clock3 size={17} />}
        />
        <PortalMetric
          label={
            academic.unitType === "DEGREE" || academic.unitType === "DIPLOMA"
              ? "Course subjects"
              : "Subjects"
          }
          value={String(attendance.bySubject.length)}
          detail="With attendance recorded"
          icon={<BookOpen size={17} />}
        />
        <PortalMetric
          label={academic.unitType === "SCHOOL" ? "Exams scheduled" : "Assessments scheduled"}
          value={String(selectedStudent.examinations.length)}
          detail="Published for your current level"
          icon={<GraduationCap size={17} />}
        />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-12">
        <section aria-labelledby="today-heading" className="min-w-0">
          <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Your schedule
              </p>
              <h3
                id="today-heading"
                className="mt-1 text-xl font-semibold tracking-tight text-slate-950"
              >
                Today in class
              </h3>
            </div>
            <Link
              to="/student/timetable"
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
            >
              Full timetable <MoveRight size={15} />
            </Link>
          </div>
          {todayEntries.length ? (
            <ol className="divide-y divide-slate-200">
              {todayEntries.map((entry, index) => (
                <li
                  key={`${entry.startTime}-${entry.subjectName}-${index}`}
                  className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 py-4 sm:grid-cols-[5rem_1fr_auto] sm:gap-5"
                >
                  <span className="text-xs font-semibold tabular-nums text-slate-500">
                    {clock(entry.startTime)}
                  </span>
                  <div className="min-w-0 border-l-2 border-emerald-300 pl-3 sm:pl-4">
                    <p className="truncate text-sm font-semibold text-slate-950">
                      {entry.subjectName}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {clock(entry.startTime)} – {clock(entry.endTime)}
                    </p>
                  </div>
                  <span className="hidden max-w-32 truncate text-right text-xs text-slate-500 sm:block">
                    {entry.roomName || "Room not set"}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="py-2">
              <PortalEmptyState
                title="No schedule published for today"
                message={`A published ${academic.timetableLabel.toLowerCase()} will appear here when it is available.`}
              />
            </div>
          )}
        </section>

        <section aria-labelledby="recent-heading" className="min-w-0">
          <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Latest records
              </p>
              <h3
                id="recent-heading"
                className="mt-1 text-xl font-semibold tracking-tight text-slate-950"
              >
                Recent attendance
              </h3>
            </div>
            <Link
              to="/student/attendance"
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
            >
              View all <MoveRight size={15} />
            </Link>
          </div>
          {recent.length ? (
            <ol className="divide-y divide-slate-200">
              {recent.map((item, index) => (
                <li
                  key={`${item.date}-${item.subjectName}-${index}`}
                  className="flex items-center justify-between gap-3 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-800">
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
            <div className="py-2">
              <PortalEmptyState
                title="No attendance submitted yet"
                message="When your institution submits class attendance, the latest records will appear here."
              />
            </div>
          )}
        </section>
      </div>

      <nav
        aria-label="Student shortcuts"
        className="grid border-y border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-slate-200"
      >
        {[
          { to: "/student/results", label: academic.resultsLabel, icon: GraduationCap },
          { to: "/student/learning", label: academic.resourcesLabel, icon: BookOpen },
          { to: "/student/profile", label: "My profile", icon: CalendarDays },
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
