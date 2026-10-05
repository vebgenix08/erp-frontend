import { CheckCircle2, XCircle, Clock, Calendar } from "lucide-react";
import {
  MOCK_ATTENDANCE_DAYS,
  MOCK_SUBJECT_ATTENDANCE,
} from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";

export function StudentAttendancePage() {
  const { selectedStudent } = usePortalContext();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Attendance Record
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Cumulative attendance tracking for {selectedStudent.fullName} • Academic Year{" "}
          {selectedStudent.academicYear}
        </p>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Overall Ratio
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">
                {selectedStudent.attendancePercent}%
              </span>
              <span className="text-xs font-bold text-emerald-600">Compliant</span>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${selectedStudent.attendancePercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Board mandatory requirement: 75%</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Working Days
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">150</span>
              <span className="text-xs font-medium text-slate-500">Days Held</span>
            </div>
            <p className="mt-5 text-[11px] text-slate-500">From June 01, 2026 to present date</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Present Days
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-600">142</span>
              <span className="text-xs font-medium text-slate-500">Days Attended</span>
            </div>
            <p className="mt-5 text-[11px] text-slate-500">Full day verified presence</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Leaves / Absences
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black text-amber-600">8</span>
              <span className="text-xs font-medium text-slate-500">Days Total</span>
            </div>
            <p className="mt-5 text-[11px] text-slate-500">6 Sanctioned Leaves, 2 Late Entries</p>
          </CardContent>
        </Card>
      </div>

      {/* Subject-Wise Attendance Breakdown */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            Subject-Wise Attendance Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {MOCK_SUBJECT_ATTENDANCE.map((sub) => (
              <div
                key={sub.subjectCode}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-slate-50/70 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{sub.subjectName}</h4>
                    <span className="text-xs font-mono text-slate-400">({sub.subjectCode})</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Attended <strong className="text-slate-800">{sub.attendedClasses}</strong> out
                    of {sub.totalClasses} scheduled lectures
                  </p>
                </div>

                <div className="flex items-center gap-4 sm:w-64">
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${sub.percentage}%` }}
                    />
                  </div>
                  <span className="text-sm font-black text-slate-900 shrink-0 w-12 text-right">
                    {sub.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Attendance Log */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            Recent Attendance Audit Log
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {MOCK_ATTENDANCE_DAYS.map((rec) => {
              const isPresent = rec.status === "PRESENT";
              const isLate = rec.status === "LATE";
              const isHoliday = rec.status === "HOLIDAY";
              return (
                <div
                  key={rec.date}
                  className="flex items-center justify-between p-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {isPresent && <CheckCircle2 size={18} className="text-emerald-500" />}
                    {isLate && <Clock size={18} className="text-amber-500" />}
                    {isHoliday && <Calendar size={18} className="text-sky-500" />}
                    {rec.status === "ABSENT" && <XCircle size={18} className="text-rose-500" />}
                    <div>
                      <p className="text-xs font-bold text-slate-900">{rec.date}</p>
                      {rec.remarks && <p className="text-[11px] text-slate-500">{rec.remarks}</p>}
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      isPresent
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : isLate
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : isHoliday
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                    }
                  >
                    {rec.status}
                  </Badge>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
