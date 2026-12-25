import { CalendarDays, MapPin } from "lucide-react";
import { useState } from "react";
import { usePortalContext } from "../../portal/model/use-portal-context";
import { getPortalAcademicPath } from "../../portal/model/portal-academic-context";
import { PortalEmptyState, PortalHeading, PortalSwitch } from "../../portal/ui/portal-components";
import { portalTime } from "../../portal/model/portal-format";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function StudentTimetablePage() {
  const { selectedStudent } = usePortalContext();
  const today = (new Date().getDay() + 6) % 7;
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState("Week");
  if (!selectedStudent) return null;
  const entries = [...selectedStudent.timetable].sort((a, b) =>
    a.startTime.padStart(5, "0").localeCompare(b.startTime.padStart(5, "0")),
  );
  const week = weekdays.map((day) =>
    entries.filter((entry) => entry.dayOfWeek.toUpperCase() === day.toUpperCase()),
  );
  return (
    <div className="portal-page">
      <PortalHeading
        icon={CalendarDays}
        title="Weekly schedule"
        detail={getPortalAcademicPath(selectedStudent)}
      />
      {entries.length ? (
        <>
          <PortalSwitch
            label="Timetable view"
            options={["Week", "Day"]}
            value={view}
            onChange={setView}
          />
          {view === "Day" && (
            <div
              className="grid grid-cols-7 min-[360px]:gap-0.5 sm:gap-2"
              role="group"
              aria-label="Day of week"
            >
              {weekdays.map((day, i) => (
                <button
                  type="button"
                  key={day}
                  aria-label={day}
                  aria-pressed={i === selected}
                  onClick={() => setSelected(i)}
                  className="flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-xl text-slate-600 aria-pressed:bg-emerald-800 aria-pressed:text-white"
                >
                  <span className="text-xs font-semibold">{day.slice(0, 3)}</span>
                  <span
                    className={week[i]?.length ? "size-1.5 rounded-full bg-current" : "size-1.5"}
                  />
                </button>
              ))}
            </div>
          )}
          <div className={view === "Week" ? "grid items-start gap-5 xl:grid-cols-2" : "grid gap-5"}>
            {weekdays.map((day, i) => {
              const rows = week[i] ?? [];
              if (view === "Day" ? selected !== i : !rows.length) return null;
              return (
                <section key={day} className="portal-paper">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
                    <h3 className="portal-heading">
                      {day}
                      {i === today && (
                        <span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                          Today
                        </span>
                      )}
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      {rows.length} {rows.length === 1 ? "class" : "classes"}
                    </span>
                  </div>
                  {rows.length ? (
                    <ol className="divide-y divide-slate-100 px-4 sm:px-5">
                      {rows.map((row, j) => (
                        <li
                          className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2 py-4"
                          key={j}
                        >
                          <div className="text-xs leading-5 tabular-nums">
                            <p className="font-semibold">{portalTime(row.startTime)}</p>
                            <p className="text-slate-500">{portalTime(row.endTime)}</p>
                          </div>
                          <div className="border-l-2 border-emerald-400 pl-3">
                            <p className="text-[15px] font-semibold">{row.subjectName}</p>
                            {row.roomName && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                                <MapPin size={13} />
                                {row.roomName}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <PortalEmptyState
                      icon={CalendarDays}
                      title="No classes scheduled"
                      message="Select another day or view the full week."
                    />
                  )}
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <div className="portal-paper">
          <PortalEmptyState
            icon={CalendarDays}
            title="No timetable yet"
            message="Your weekly classes will appear once the timetable is published."
          />
        </div>
      )}
    </div>
  );
}
