import { ArrowRight, CalendarDays, Clock3, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import {
  PortalEmptyState,
  PortalMetric,
  PortalSection,
} from "../../../features/portal/ui/portal-components";

export function StudentDashboardPage() {
  const { selectedStudent, displayName } = usePortalContext();
  if (!selectedStudent) return null;

  const attendance = selectedStudent.attendance;
  const rate = attendance.percentage === null ? "—" : `${attendance.percentage}%`;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-slate-950 px-5 py-6 text-white shadow-sm sm:px-7 sm:py-8">
        <p className="text-sm font-medium text-slate-300">
          {selectedStudent.academicYear
            ? `Academic year ${selectedStudent.academicYear}`
            : "Student portal"}
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Welcome, {displayName || selectedStudent.fullName}
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          {[selectedStudent.className, selectedStudent.sectionName].filter(Boolean).join(" · ") ||
            "Class placement is being updated"}
          {selectedStudent.campusName ? ` · ${selectedStudent.campusName}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalMetric
          label="Attendance"
          value={rate}
          detail={
            attendance.held
              ? `${attendance.attended} present of ${attendance.held} submitted classes`
              : "No submitted attendance yet"
          }
          icon={<Clock3 size={19} />}
        />
        <PortalMetric
          label="Classes recorded"
          value={String(attendance.held)}
          detail="Submitted attendance sessions"
          icon={<CalendarDays size={19} />}
        />
        <PortalMetric
          label="Current class"
          value={selectedStudent.className ?? "—"}
          detail={selectedStudent.sectionName ?? "Section not assigned"}
          icon={<GraduationCap size={19} />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        <PortalSection title="Recent attendance" href="/student/attendance">
          {attendance.recentSessions.length ? (
            <div className="divide-y divide-slate-100">
              {attendance.recentSessions.slice(0, 5).map((item, index) => (
                <div
                  key={`${item.date}-${item.subjectName}-${index}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.subjectName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatAppDate(item.date)}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === "PRESENT" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                  >
                    {item.status === "PRESENT" ? "Present" : "Absent"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <PortalEmptyState
              title="No attendance recorded"
              message="Submitted class attendance will appear here when it is entered by the institution."
            />
          )}
        </PortalSection>

        <PortalSection title="Go to a section">
          <div className="grid gap-2">
            {(
              [
                ["Attendance", "/student/attendance"],
                ["Timetable", "/student/timetable"],
                ["Exams and results", "/student/results"],
                ["My profile", "/student/profile"],
              ] as const
            ).map(([label, href]) => (
              <Link
                key={href}
                to={href}
                className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {label}
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </PortalSection>
      </div>
    </div>
  );
}
