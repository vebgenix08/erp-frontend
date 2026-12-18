import { CalendarDays, MoveRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getPortalAcademicPresentation } from "../../portal/model/portal-academic-context";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalOverview } from "../../portal/ui/portal-overview";
import { PortalEmptyState } from "../../portal/ui/portal-components";

const dayKeys = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

function clock(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function StudentDashboardPage() {
  const { selectedStudent } = usePortalContext();
  if (!selectedStudent) return null;

  const academic = getPortalAcademicPresentation(selectedStudent);
  const attendance = selectedStudent.attendance;
  const today = dayKeys[new Date().getDay()];
  const todayEntries = selectedStudent.timetable
    .filter((entry) => entry.dayOfWeek.toUpperCase() === today)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  const recent = attendance.recentSessions.slice(0, 4);
  return (
    <div className="space-y-6 sm:space-y-8">
      <PortalOverview student={selectedStudent} audience="student" />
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
                    <p className="text-sm font-semibold text-slate-950 [overflow-wrap:anywhere]">
                      {entry.subjectName}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      Until {clock(entry.endTime)}
                      {entry.roomName ? ` · ${entry.roomName}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="py-2">
              <PortalEmptyState
                title="No classes scheduled today"
                message={
                  selectedStudent.timetable.length
                    ? "Open the timetable to see your other classes this week."
                    : `Your ${academic.timetableLabel.toLowerCase()} will appear here once published.`
                }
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
    </div>
  );
}
