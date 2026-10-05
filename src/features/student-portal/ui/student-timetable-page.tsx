import { useState } from "react";
import { Calendar, MapPin, User, Download } from "lucide-react";
import { MOCK_TIMETABLE } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { cn } from "../../../shared/ui/utils";

export function StudentTimetablePage() {
  const { selectedStudent } = usePortalContext();
  const [activeDay, setActiveDay] = useState<string>("Monday");

  const currentDaySchedule = MOCK_TIMETABLE.find((d) => d.day === activeDay) ?? MOCK_TIMETABLE[0]!;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Class Timetable
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {selectedStudent.className} ({selectedStudent.sectionName}) • Academic Year{" "}
            {selectedStudent.academicYear}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl border-slate-200 text-xs font-semibold self-start sm:self-auto"
        >
          <Download size={14} className="mr-1.5" />
          Export Timetable PDF
        </Button>
      </div>

      {/* Day Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {MOCK_TIMETABLE.map((item) => {
          const isActive = item.day === activeDay;
          return (
            <button
              key={item.day}
              onClick={() => setActiveDay(item.day)}
              className={cn(
                "rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 cursor-pointer",
                isActive
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/10"
                  : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              {item.day}
            </button>
          );
        })}
      </div>

      {/* Active Day Schedule List */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar size={18} className="text-emerald-600" />
              <span>{activeDay} Schedule</span>
            </CardTitle>
            <Badge variant="outline" className="text-xs font-semibold">
              {currentDaySchedule.periods.length} Periods Scheduled
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {currentDaySchedule.periods.map((period) => (
              <div
                key={period.periodNumber}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800 text-sm font-black border border-emerald-100">
                    P{period.periodNumber}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">{period.subjectName}</h4>
                      <span className="text-xs font-mono text-slate-400">
                        ({period.subjectCode})
                      </span>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10px] font-bold py-0.5",
                          period.type === "LAB"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : period.type === "ACTIVITY"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-100 text-slate-700",
                        )}
                      >
                        {period.type}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <User size={13} className="text-slate-400" />
                        {period.facultyName}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={13} className="text-slate-400" />
                        {period.room}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <div className="rounded-xl bg-slate-100 px-3 py-1.5 text-right">
                    <p className="text-xs font-bold text-slate-900">
                      {period.startTime} - {period.endTime}
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium">45 Minutes Duration</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
