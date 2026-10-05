import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  Clock,
  CreditCard,
  MessageSquare,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { MOCK_ASSESSMENTS, MOCK_NOTICES } from "../../../features/portal/model/portal-demo-data";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function ParentDashboardPage() {
  const { selectedStudent, availableStudents, selectStudent } = usePortalContext();

  const upcomingTests = MOCK_ASSESSMENTS.filter((a) => a.status !== "EVALUATED").slice(0, 3);
  const notices = MOCK_NOTICES.slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Top Ward Switcher Pill Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Users size={18} />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-900">
              Guardian Workspace
            </p>
            <p className="text-xs text-indigo-700">
              Currently reviewing progress for {selectedStudent.fullName}
            </p>
          </div>
        </div>

        {/* Quick Child Switcher Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {availableStudents.map((stu) => {
            const isSelected = stu.studentRef === selectedStudent.studentRef;
            return (
              <button
                key={stu.studentRef}
                onClick={() => selectStudent(stu.studentRef)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white border border-indigo-200 text-indigo-900 hover:bg-indigo-100/60"
                }`}
              >
                {stu.fullName} ({stu.className})
              </button>
            );
          })}
        </div>
      </div>

      {/* Ward Status Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Attendance */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Attendance Status
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Clock size={18} />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {selectedStudent.attendancePercent}%
              </span>
              <span className="text-xs font-bold text-emerald-700">Regular</span>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${selectedStudent.attendancePercent}%` }}
              />
            </div>
            <Link
              to="/parent/attendance"
              className="mt-3 inline-flex items-center text-xs font-semibold text-brand-600 hover:underline"
            >
              Apply for ward leave <ArrowRight size={12} className="ml-1" />
            </Link>
          </CardContent>
        </Card>

        {/* Academic Standing */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Term Standing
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
            <p className="mt-2 text-xs text-slate-500">Continuous Assessment: Section Top 5%</p>
            <Link
              to="/parent/results"
              className="mt-3 inline-flex items-center text-xs font-semibold text-brand-600 hover:underline"
            >
              View report card <ArrowRight size={12} className="ml-1" />
            </Link>
          </CardContent>
        </Card>

        {/* Fee Settlement */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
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
            <p className="mt-2 text-xs text-slate-500">Term 1 settled. Term 2 due Oct 31.</p>
            <Link
              to="/parent/fees"
              className="mt-3 inline-flex items-center text-xs font-semibold text-brand-600 hover:underline"
            >
              Fee receipts & ledger <ArrowRight size={12} className="ml-1" />
            </Link>
          </CardContent>
        </Card>

        {/* PTM Alert */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Upcoming PTM
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <Calendar size={18} />
              </span>
            </div>
            <div className="mt-3">
              <p className="text-base font-bold text-slate-900">Sat, Oct 17, 2026</p>
              <p className="text-xs text-sky-700 font-semibold mt-0.5">09:00 AM - 01:30 PM</p>
            </div>
            <Link
              to="/parent/notices"
              className="mt-3 inline-flex items-center text-xs font-semibold text-brand-600 hover:underline"
            >
              View PTM schedule <ArrowRight size={12} className="ml-1" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Two Column Layout: Assessments + Teacher Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Scheduled Assessments */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Scheduled Tests & Examinations
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upcoming evaluations for {selectedStudent.fullName}
                </p>
              </div>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs font-bold text-brand-600"
              >
                <Link to="/parent/results">All Results</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {upcomingTests.map((test) => (
                <div
                  key={test.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                        {test.subject}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {test.type}
                      </Badge>
                      <Badge
                        variant={test.delivery === "ONLINE" ? "default" : "secondary"}
                        className="text-[10px] py-0"
                      >
                        {test.delivery}
                      </Badge>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{test.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Scheduled: <strong>{test.scheduledDate}</strong> at {test.startTime} •
                      Duration: {test.durationMinutes} mins
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-slate-900">
                      {test.totalMarks} Marks
                    </span>
                    <p className="text-[10px] text-slate-500">{test.venueOrRoom ?? "Classroom"}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Teacher Observation & School Notices */}
        <div className="space-y-6">
          {/* Teacher Feedback Card */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare size={16} className="text-indigo-600" />
                <span>Class Teacher Feedback</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/60">
                <p className="text-xs text-slate-700 italic leading-relaxed">
                  "{selectedStudent.fullName} shows commendable dedication in Mathematics and
                  Science problem-solving. Active classroom participation."
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/60 pt-2">
                  <span className="font-semibold text-slate-800">Dr. K. Raman</span>
                  <span>Class Teacher (10-A)</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notices */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold text-slate-900">
                  Guardian Circulars
                </CardTitle>
                <Bell size={16} className="text-slate-400" />
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {notices.map((not) => (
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
