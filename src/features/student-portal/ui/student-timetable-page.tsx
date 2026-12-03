import { CalendarDays, MapPin } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../../../features/portal/model/portal-academic-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";

const dayName: Record<string, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

function clock(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value || "—";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return value;
  const period = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function StudentTimetablePage() {
  const { selectedStudent } = usePortalContext();
  const entries = selectedStudent?.timetable ?? [];
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title={academic?.timetableLabel ?? "Timetable"}
        description={`${selectedStudent ? getPortalAcademicPath(selectedStudent) : "Current academic group"} · Published schedule`}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {entries.length ? (
          <>
            <div className="hidden grid-cols-[1fr_1.2fr_2fr_1fr] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
              <span>Day</span>
              <span>Time</span>
              <span>Subject</span>
              <span>Room</span>
            </div>
            <div className="divide-y divide-slate-100">
              {entries.map((entry, index) => (
                <article
                  key={`${entry.dayOfWeek}-${entry.startTime}-${entry.subjectName}-${index}`}
                  className="grid gap-2 px-4 py-4 sm:grid-cols-[1fr_1.2fr_2fr_1fr] sm:items-center sm:gap-4 sm:px-5"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CalendarDays className="text-slate-400 sm:hidden" size={16} />
                    {dayName[entry.dayOfWeek] ?? entry.dayOfWeek}
                  </div>
                  <p className="text-xs font-medium tabular-nums text-slate-600 sm:text-sm">
                    {clock(entry.startTime)} – {clock(entry.endTime)}
                  </p>
                  <p className="font-semibold text-slate-900">{entry.subjectName}</p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm">
                    {entry.roomName ? (
                      <>
                        <MapPin size={14} />
                        {entry.roomName}
                      </>
                    ) : (
                      "Room not set"
                    )}
                  </p>
                </article>
              ))}
            </div>
          </>
        ) : (
          <PortalEmptyState
            title="No published timetable"
            message={`The institution has not published a timetable for this ${academic?.unitType === "DEGREE" || academic?.unitType === "DIPLOMA" ? "programme and term" : academic?.unitType === "PU" ? "PU year and class group" : "class and academic year"} yet. Draft schedules are not shown here.`}
          />
        )}
      </section>
    </div>
  );
}
