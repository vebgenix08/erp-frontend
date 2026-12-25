import { CalendarCheck, BookOpen, History } from "lucide-react";
import { useState } from "react";
import { usePortalContext } from "../model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalAttendanceRing, PortalSwitch } from "./portal-components";

export function PortalAttendancePage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent: student } = usePortalContext();
  const [view, setView] = useState("Summary");
  if (!student) return null;
  const { attendance: a } = student;
  const college = ["DEGREE", "DIPLOMA"].includes(getPortalAcademicPresentation(student).unitType);
  return (
    <div className="portal-page">
      <section className="portal-summary">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-medium text-emerald-100">
              {audience === "parent" ? student.fullName : getPortalAcademicPath(student)}
            </p>
            <h2 className="text-xl font-bold tracking-tight">Overall attendance</h2>
            {audience === "parent" && (
              <p className="mt-1 text-xs text-emerald-100">{getPortalAcademicPath(student)}</p>
            )}
          </div>
          <PortalAttendanceRing percentage={a.percentage} size={82} />
        </div>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-white/20 border-t border-white/20 pt-4 text-center">
          {[
            ["Classes", a.held],
            ["Present", a.attended],
            ["Absent", a.absent],
          ].map(([label, count]) => (
            <div key={label}>
              <dt className="text-xs text-emerald-100">{label}</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      </section>
      <PortalSwitch
        label="View attendance"
        options={["Summary", "Recent classes"]}
        value={view}
        onChange={setView}
      />
      {view === "Summary" ? (
        <section className="space-y-3">
          <h3 className="portal-heading">{college ? "By course" : "By subject"}</h3>
          <div className="portal-paper divide-y divide-slate-100">
            {a.bySubject.length ? (
              a.bySubject.map((subject, i) => (
                <div key={subject.subjectName + i} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold">{subject.subjectName}</h4>
                      <p className="mt-1 text-xs text-slate-600">
                        {subject.attended} of {subject.held} attended
                      </p>
                    </div>
                    <strong className="shrink-0 whitespace-nowrap text-base tabular-nums text-emerald-800">
                      {subject.held ? Number(subject.percentage.toFixed(2)) + "%" : "—"}
                    </strong>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: Math.min(100, Math.max(0, subject.percentage)) + "%" }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <PortalEmptyState
                icon={BookOpen}
                title="No attendance recorded"
                message={`Your ${college ? "course" : "subject"} summary will appear after a teacher submits attendance.`}
              />
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <h3 className="portal-heading">Recent classes</h3>
          <div className="portal-paper divide-y divide-slate-100">
            {a.recentSessions.length ? (
              a.recentSessions.map((item, index) => (
                <div key={index} className="flex items-center gap-3 p-4">
                  <CalendarCheck size={18} aria-hidden className="shrink-0 text-slate-500" />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-semibold">{item.subjectName}</h4>
                    <p className="mt-1 text-xs text-slate-600">{formatAppDate(item.date)}</p>
                  </div>
                  <span
                    className={
                      item.status === "PRESENT"
                        ? "font-semibold text-emerald-700"
                        : "font-semibold text-rose-700"
                    }
                  >
                    {item.status === "PRESENT" ? "Present" : "Absent"}
                  </span>
                </div>
              ))
            ) : (
              <PortalEmptyState
                icon={History}
                title="No recent classes"
                message="Dates and attendance will appear here once recorded."
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
