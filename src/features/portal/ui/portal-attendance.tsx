import { CalendarDays, Clock3 } from "lucide-react";
import { usePortalContext } from "../model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { Card, CardContent } from "../../../shared/ui/card";
import {
  PortalEmptyState,
  PortalMetric,
  PortalPageHeading,
  PortalSection,
} from "./portal-components";

export function PortalAttendancePage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent } = usePortalContext();
  if (!selectedStudent) return null;
  const attendance = selectedStudent.attendance;
  const percentage = attendance.percentage === null ? "—" : `${attendance.percentage}%`;
  const academic = getPortalAcademicPresentation(selectedStudent);

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title={audience === "parent" ? `${selectedStudent.fullName} · attendance` : "My attendance"}
        description={`${getPortalAcademicPath(selectedStudent)} · Attendance submitted for this ${academic.unitType === "DEGREE" || academic.unitType === "DIPLOMA" ? "course group" : academic.unitType === "PU" ? "PU class" : "class"}. Draft registers are not included.`}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <PortalMetric
          label="Attendance rate"
          value={percentage}
          detail="Based on submitted sessions"
          icon={<Clock3 size={19} />}
        />
        <PortalMetric
          label="Present"
          value={String(attendance.attended)}
          detail="Submitted class sessions"
          icon={<CalendarDays size={19} />}
        />
        <PortalMetric
          label="Absent"
          value={String(attendance.absent)}
          detail="Submitted class sessions"
          icon={<CalendarDays size={19} />}
        />
      </div>

      <PortalSection
        title={
          academic.unitType === "DEGREE" || academic.unitType === "DIPLOMA"
            ? "Course attendance"
            : "Subject attendance"
        }
      >
        {attendance.bySubject.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {attendance.bySubject.map((subject) => (
              <Card key={subject.subjectName} className="rounded-xl border-slate-200 shadow-none">
                <CardContent className="p-4">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {subject.subjectName}
                  </p>
                  <p className="mt-2 text-xl font-bold text-slate-950">{subject.percentage}%</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {subject.attended} present of {subject.held} recorded classes
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No subject attendance yet"
            message="Subject summaries will appear after attendance has been submitted for this student."
          />
        )}
      </PortalSection>

      <PortalSection title="Recent sessions">
        {attendance.recentSessions.length ? (
          <div className="space-y-2">
            {attendance.recentSessions.map((session, index) => (
              <div
                key={`${session.date}-${session.subjectName}-${index}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-3 sm:px-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <CalendarDays size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {session.subjectName}
                    </p>
                    <p className="text-xs text-slate-500">{formatAppDate(session.date)}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${session.status === "PRESENT" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                >
                  {session.status === "PRESENT" ? "Present" : "Absent"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No submitted sessions"
            message="Attendance records will appear here after the institution submits them."
          />
        )}
      </PortalSection>
    </div>
  );
}
