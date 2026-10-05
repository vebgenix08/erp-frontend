import { useState } from "react";
import { Download, FileText, PlayCircle } from "lucide-react";
import { MOCK_ASSESSMENTS } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function StudentResultsPage() {
  const { selectedStudent } = usePortalContext();
  const [activeTab, setActiveTab] = useState<"ALL" | "UPCOMING" | "EVALUATED">("ALL");

  const filteredAssessments = MOCK_ASSESSMENTS.filter((item) => {
    if (activeTab === "UPCOMING")
      return item.status === "UPCOMING" || item.status === "AVAILABLE_NOW";
    if (activeTab === "EVALUATED") return item.status === "EVALUATED";
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Assessments & Results
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Published examinations, online test runs, and academic gradebook outcomes
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl border-slate-200 text-xs font-semibold self-start sm:self-auto"
        >
          <Download size={14} className="mr-1.5" />
          Download Cumulative Marksheet
        </Button>
      </div>

      {/* Summary Score Card */}
      <Card className="rounded-2xl border-slate-200/80 bg-linear-to-r from-slate-900 to-indigo-950 text-white shadow-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">
              Cumulative Performance
            </span>
            <h3 className="text-3xl font-black mt-1">{selectedStudent.gradeAverage}</h3>
            <p className="text-xs text-slate-300 mt-1">
              {selectedStudent.fullName} • Class 10 Section A • Roll No:{" "}
              {selectedStudent.rollNumber}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t sm:border-t-0 sm:border-l border-white/10 pt-4 sm:pt-0 sm:pl-8">
            <div>
              <p className="text-[11px] font-semibold text-slate-400">Total Tests Evaluated</p>
              <p className="text-xl font-bold text-white mt-0.5">14 Exams</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400">Current Standing</p>
              <p className="text-xl font-bold text-emerald-400 mt-0.5">Top 5%</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        {(["ALL", "UPCOMING", "EVALUATED"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab === "ALL"
              ? "All Assessments"
              : tab === "UPCOMING"
                ? "Upcoming & Live"
                : "Evaluated Results"}
          </button>
        ))}
      </div>

      {/* Assessment List */}
      <div className="space-y-4">
        {filteredAssessments.map((asm) => {
          const isEvaluated = asm.status === "EVALUATED";
          const isAvailableNow = asm.status === "AVAILABLE_NOW";
          return (
            <Card
              key={asm.id}
              className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all"
            >
              <CardContent className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                        {asm.subject}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {asm.type}
                      </Badge>
                      <Badge
                        variant={asm.delivery === "ONLINE" ? "default" : "secondary"}
                        className="text-[10px] py-0"
                      >
                        {asm.delivery}
                      </Badge>
                      {isAvailableNow && (
                        <Badge className="bg-emerald-500 text-white text-[10px] font-bold animate-pulse">
                          AVAILABLE NOW
                        </Badge>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{asm.title}</h4>
                    <p className="text-xs text-slate-500">
                      Date: <strong className="text-slate-700">{asm.scheduledDate}</strong> at{" "}
                      {asm.startTime} • Duration: {asm.durationMinutes} mins • Total:{" "}
                      {asm.totalMarks} Marks
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 self-start lg:self-center shrink-0">
                    {isEvaluated && (
                      <div className="rounded-xl bg-slate-100 px-4 py-2 text-right">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          Score Awarded
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-black text-slate-900">
                            {asm.obtainedMarks} / {asm.totalMarks}
                          </span>
                          <Badge className="bg-emerald-600 text-white text-[10px] font-bold">
                            {asm.grade}
                          </Badge>
                        </div>
                      </div>
                    )}

                    {isAvailableNow && asm.hasOnlineAttempt ? (
                      <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-950/20">
                        <PlayCircle size={15} className="mr-1.5" />
                        Start Online Test
                      </Button>
                    ) : isEvaluated ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-slate-200 text-xs font-bold"
                      >
                        <FileText size={14} className="mr-1.5" />
                        View Feedback
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-slate-200 text-xs font-semibold"
                      >
                        View Syllabus
                      </Button>
                    )}
                  </div>
                </div>

                {asm.instructions && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Instructions</p>
                    <ul className="mt-1 list-disc pl-4 text-xs text-slate-600 space-y-0.5">
                      {asm.instructions.map((ins, i) => (
                        <li key={i}>{ins}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
