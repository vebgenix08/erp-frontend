import { Download, FileText } from "lucide-react";
import { MOCK_ASSESSMENTS } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function ParentResultsPage() {
  const { selectedStudent } = usePortalContext();

  const evaluated = MOCK_ASSESSMENTS.filter((a) => a.status === "EVALUATED");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Academic Results & Progress
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Official term scorecards and published assessment reports for {selectedStudent.fullName}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl border-slate-200 text-xs font-semibold self-start sm:self-auto"
        >
          <Download size={14} className="mr-1.5" />
          Download Official Marksheet
        </Button>
      </div>

      {/* Progress Card */}
      <Card className="rounded-3xl border-slate-200/80 bg-linear-to-r from-indigo-950 via-slate-900 to-slate-950 text-white p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
              Overall Grade Point Average
            </span>
            <h3 className="text-3xl font-black mt-1">{selectedStudent.gradeAverage}</h3>
            <p className="text-xs text-slate-300 mt-1">
              Class 10 Section A • Enrolled at {selectedStudent.campusName}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t sm:border-t-0 sm:border-l border-white/10 pt-4 sm:pt-0 sm:pl-8">
            <div>
              <p className="text-[11px] font-semibold text-slate-400">Class Standing</p>
              <p className="text-xl font-bold text-emerald-400 mt-0.5">Rank #4</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400">Term Conduct</p>
              <p className="text-xl font-bold text-white mt-0.5">Exemplary</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Evaluated Marks List */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            Published Subject Evaluations
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {evaluated.map((asm) => (
              <div
                key={asm.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">
                      {asm.subject}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {asm.type}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {asm.delivery}
                    </Badge>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">{asm.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Conducted on {asm.scheduledDate}</p>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-center">
                  <div className="text-right">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black text-slate-900">
                        {asm.obtainedMarks} / {asm.totalMarks}
                      </span>
                      <Badge className="bg-emerald-600 text-white text-[10px] font-bold">
                        {asm.grade}
                      </Badge>
                    </div>
                    <span className="text-[10px] text-slate-400">Marks Secured</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl text-xs font-semibold h-8"
                  >
                    <FileText size={13} className="mr-1" />
                    Review
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
