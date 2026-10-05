import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  Clock,
  CreditCard,
  FileCheck,
  FileText,
  GraduationCap,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  MOCK_ASSESSMENTS,
  MOCK_NOTICES,
  MOCK_TIMETABLE,
} from "../../../features/portal/model/portal-demo-data";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function StudentDashboardPage() {
  const { selectedStudent } = usePortalContext();

  const mondayPeriods = MOCK_TIMETABLE[0]?.periods.slice(0, 4) ?? [];
  const upcomingAssessments = MOCK_ASSESSMENTS.filter((a) => a.status !== "EVALUATED").slice(0, 3);
  const recentNotices = MOCK_NOTICES.slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-emerald-800 via-teal-800 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-md">
            <Sparkles size={13} className="text-emerald-300" />
            <span>Academic Year {selectedStudent.academicYear}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {selectedStudent.fullName}!
          </h2>
          <p className="mt-2 text-sm text-emerald-100/90 leading-relaxed">
            You are enrolled in{" "}
            <strong className="text-white">
              {selectedStudent.className} ({selectedStudent.sectionName})
            </strong>{" "}
            at {selectedStudent.campusName}. Your overall attendance is standing strong at{" "}
            <strong className="text-emerald-300">{selectedStudent.attendancePercent}%</strong>.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              asChild
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-950/20"
            >
              <Link to="/student/results">
                <GraduationCap size={16} className="mr-1.5" />
                View Term Assessments
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-xl border-white/20 bg-white/10 hover:bg-white/20 text-white font-medium backdrop-blur-md"
            >
              <Link to="/student/timetable">
                <Calendar size={16} className="mr-1.5" />
                Today's Timetable
              </Link>
            </Button>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute right-0 top-0 -mt-10 -mr-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Attendance Card */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Attendance Rate
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Clock size={18} />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {selectedStudent.attendancePercent}%
              </span>
              <span className="text-xs font-semibold text-emerald-700">Excellent</span>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${selectedStudent.attendancePercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Target minimum required: 75%</p>
          </CardContent>
        </Card>

        {/* Current Grade Card */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Academic Grade
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Award size={18} />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {selectedStudent.gradeAverage}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
              <TrendingUp size={14} className="text-emerald-700" />
              <span>Ranked Top 5 in Section A</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Based on evaluated continuous assessments
            </p>
          </CardContent>
        </Card>

        {/* Upcoming Test Card */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Next Assessment
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <GraduationCap size={18} />
              </span>
            </div>
            <div className="mt-3">
              <p className="text-base font-bold text-slate-900 truncate">Physics Mechanics</p>
              <p className="text-xs text-sky-700 font-semibold mt-0.5">Oct 08, 11:00 AM</p>
            </div>
            <Badge
              variant="outline"
              className="mt-3 border-sky-200 bg-sky-50 text-sky-700 text-[11px]"
            >
              Online MCQ (45 mins)
            </Badge>
          </CardContent>
        </Card>

        {/* Fee Status Card */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Term 1 Fees
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <CreditCard size={18} />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {selectedStudent.pendingFeeAmount === 0
                  ? "₹0 Due"
                  : `₹${selectedStudent.pendingFeeAmount}`}
              </span>
              <Badge className="bg-emerald-100 text-emerald-800 text-[10px] font-bold border-0">
                PAID
              </Badge>
            </div>
            <p className="mt-3 text-xs text-slate-500">All term dues are settled.</p>
            <Link
              to="/student/fees"
              className="mt-1 inline-flex items-center text-xs font-semibold text-brand-600 hover:underline"
            >
              View receipt receipts <ArrowRight size={12} className="ml-1" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Two Column Layout: Today's Schedule + Upcoming Assessments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's Schedule (2 cols on lg) */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Today's Class Schedule
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">Monday • Room 204 & Laboratories</p>
              </div>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs font-bold text-brand-600"
              >
                <Link to="/student/timetable">Full Timetable</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {mondayPeriods.map((period) => (
                  <div
                    key={period.periodNumber}
                    className="flex items-center gap-4 p-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                      P{period.periodNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {period.subjectName}
                        </h4>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {period.type}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {period.facultyName} •{" "}
                        <span className="font-medium text-slate-700">{period.room}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-slate-800">{period.startTime}</p>
                      <p className="text-[11px] text-slate-400">{period.endTime}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Daily Learning & Homework Updates */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Learning Materials & Homework
                  </CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recently published syllabus chapters and worksheets
                  </p>
                </div>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="text-xs font-bold text-brand-600"
                >
                  <Link to="/student/learning">All Files</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <FileText size={18} />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Coordinate Geometry & Trigonometry Notes
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Mathematics • Uploaded Sep 28 • 3.4 MB
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-8 text-xs font-semibold">
                  Download
                </Button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <FileCheck size={18} />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Laws of Motion & Gravitation Cheatsheet
                    </p>
                    <p className="text-[11px] text-slate-500">Physics • Uploaded Sep 25 • 1.8 MB</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-8 text-xs font-semibold">
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Assessment Pipeline + Notice Board */}
        <div className="space-y-6">
          {/* Assessment Pipeline */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
                <span>Assessment Pipeline</span>
                <Badge className="bg-sky-100 text-sky-800 text-[10px] border-0">
                  {upcomingAssessments.length} Active
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {upcomingAssessments.map((asm) => (
                <div
                  key={asm.id}
                  className="rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {asm.subject}
                    </span>
                    <Badge
                      variant={asm.delivery === "ONLINE" ? "default" : "secondary"}
                      className="text-[10px] py-0"
                    >
                      {asm.delivery}
                    </Badge>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 mt-1">{asm.title}</h4>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{asm.scheduledDate}</span>
                    <span>{asm.totalMarks} Marks</span>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-600">
                      {asm.durationMinutes} Mins
                    </span>
                    <Button
                      asChild
                      size="sm"
                      className="h-7 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      <Link to="/student/results">View Details</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* School Notice Feed */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold text-slate-900">
                  Institutional Notices
                </CardTitle>
                <Bell size={16} className="text-slate-400" />
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {recentNotices.map((not) => (
                <div key={not.id} className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="text-[9px] font-bold bg-white">
                      {not.category}
                    </Badge>
                    <span className="text-[10px] text-slate-400">{not.publishedDate}</span>
                  </div>
                  <h5 className="text-xs font-bold text-slate-900 mt-1.5">{not.title}</h5>
                  <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                    {not.content}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
