import { ArrowRight, Clock3, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalMetric, PortalSection } from "../../../features/portal/ui/portal-components";

export function ParentDashboardPage() {
  const { selectedStudent, availableStudents, displayName } = usePortalContext();
  const attendance = selectedStudent?.attendance;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-slate-950 px-5 py-6 text-white shadow-sm sm:px-7 sm:py-8">
        <p className="text-sm font-medium text-slate-300">Parent portal</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Welcome, {displayName}
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          View updates for children linked to this account.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <PortalMetric
          label="Linked students"
          value={String(availableStudents.length)}
          detail="Profiles connected to this parent login"
          icon={<Users size={19} />}
        />
        <PortalMetric
          label="Attendance"
          value={attendance?.percentage === null || !attendance ? "—" : `${attendance.percentage}%`}
          detail={
            selectedStudent
              ? `${selectedStudent.fullName} · ${attendance?.held ?? 0} submitted classes`
              : "Select a linked student"
          }
          icon={<Clock3 size={19} />}
        />
      </div>

      {selectedStudent ? (
        <PortalSection title={`${selectedStudent.fullName} · attendance`} href="/parent/attendance">
          {attendance?.recentSessions.length ? (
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
            <p className="py-4 text-sm text-slate-500">
              No submitted attendance is available for {selectedStudent.fullName} yet.
            </p>
          )}
        </PortalSection>
      ) : null}

      <PortalSection title="Linked students" href="/parent/children">
        <div className="divide-y divide-slate-100">
          {availableStudents.map((student) => (
            <Link
              key={student.studentId}
              to="/parent/children"
              className="flex min-h-14 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{student.fullName}</p>
                <p className="truncate text-xs text-slate-500">
                  {[student.className, student.sectionName, student.campusName]
                    .filter(Boolean)
                    .join(" · ") || "Enrollment details unavailable"}
                </p>
              </div>
              <ArrowRight size={16} className="shrink-0 text-slate-400" />
            </Link>
          ))}
        </div>
      </PortalSection>
    </div>
  );
}
