import { useState } from "react";
import { CheckCircle2, Plus, Send } from "lucide-react";
import { MOCK_LEAVE_APPLICATIONS } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";

export function ParentAttendancePage() {
  const { selectedStudent } = usePortalContext();
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [leaveSubmitted, setLeaveSubmitted] = useState(false);

  // Form state
  const [startDate, setStartDate] = useState("2026-10-15");
  const [endDate, setEndDate] = useState("2026-10-16");
  const [leaveType, setLeaveType] = useState("SICK");
  const [reason, setReason] = useState("");

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveSubmitted(true);
    setTimeout(() => {
      setLeaveSubmitted(false);
      setShowApplyModal(false);
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Ward Attendance & Leave
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Attendance monitoring and guardian leave application for {selectedStudent.fullName}
          </p>
        </div>
        <Button
          onClick={() => setShowApplyModal(true)}
          className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs self-start sm:self-auto shadow-md shadow-indigo-950/20"
        >
          <Plus size={15} className="mr-1.5" />
          Apply For Ward Leave
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Present Ratio
            </span>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {selectedStudent.attendancePercent}%
            </p>
            <p className="mt-1 text-xs text-emerald-600 font-semibold">
              142 Present Days of 150 Scheduled
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Leave Applications
            </span>
            <p className="mt-2 text-3xl font-black text-indigo-600">
              {MOCK_LEAVE_APPLICATIONS.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              All submitted requests officially reviewed
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Class Teacher
            </span>
            <p className="mt-2 text-base font-bold text-slate-900">Dr. K. Raman</p>
            <p className="mt-0.5 text-xs text-slate-500">Authorized approver for Section A</p>
          </CardContent>
        </Card>
      </div>

      {/* Leave Application History */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">Past Leave Requests</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {MOCK_LEAVE_APPLICATIONS.map((lv) => (
              <div key={lv.id} className="p-5 hover:bg-slate-50/60 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-bold text-[10px]">
                        {lv.leaveType} LEAVE
                      </Badge>
                      <span className="text-xs text-slate-400">Applied on {lv.appliedDate}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">
                      {lv.startDate} to {lv.endDate} ({lv.totalDays} Day)
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">{lv.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge className="bg-emerald-100 text-emerald-800 text-xs font-bold border-0">
                      {lv.status}
                    </Badge>
                    {lv.reviewedBy && (
                      <p className="text-[11px] text-slate-500 mt-1">By {lv.reviewedBy}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Apply Leave Modal Form */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Apply for Ward Leave</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Submit an official leave request to the class teacher for {selectedStudent.fullName}
            </p>

            {leaveSubmitted ? (
              <div className="my-8 flex flex-col items-center justify-center text-center">
                <CheckCircle2 size={40} className="text-emerald-500" />
                <h4 className="mt-3 text-sm font-bold text-slate-900">
                  Leave Application Submitted!
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Your class teacher will review the notification.
                </p>
              </div>
            ) : (
              <form onSubmit={handleApply} className="mt-5 space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Leave Category</label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="SICK">Medical / Sick Leave</option>
                    <option value="CASUAL">Family Function / Event</option>
                    <option value="EMERGENCY">Emergency / Compassionate</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Start Date</label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="rounded-xl text-xs h-9"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">End Date</label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="rounded-xl text-xs h-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Reason for Absence</label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide specific reason for absence..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowApplyModal(false)}
                    className="rounded-xl"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                  >
                    <Send size={13} className="mr-1.5" />
                    Submit Application
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
