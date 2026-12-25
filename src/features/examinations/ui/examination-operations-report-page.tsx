import {
  exportRowsToCsv,
  exportRowsToPdf,
  exportRowsToExcel,
} from "../../../shared/lib/tabular-export";
import { useReportColumns } from "../../../shared/ui/report-columns";
import { ArrowLeft, Download, FileBarChart2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { generateExaminationOperationsReport } from "../api/examinations.api";
import type { ExaminationOperationsReport } from "../model/examinations.types";
import { formatExamDate, formatExamDateRange, formatExamDateTime } from "../model/date-format";
import { getExaminationWorkspaceHomePath } from "../model/examination-navigation";
import { formatClockTime } from "../../../shared/lib/time-format";

const statusLabel = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function ExaminationOperationsReportPage() {
  const { eventId = "" } = useParams();
  const { session } = useSession();
  const canRead = hasSessionPermission(session, "academics.examination.read");
  const backPath = getExaminationWorkspaceHomePath(session);
  const [report, setReport] = useState<ExaminationOperationsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await generateExaminationOperationsReport(eventId));
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Could not generate the examination report",
      );
    } finally {
      setLoading(false);
    }
  };

  const [exporting, setExporting] = useState("");
  const rows =
    report?.papers.map((paper) => ({
      subject: paper.subjectName,
      date: formatExamDate(paper.examDate),
      time: formatClockTime(paper.startTime),
      candidates: paper.candidateCount,
      attendance: paper.attendanceRecorded,
      missingAttendance: paper.attendanceMissing,
      marks: paper.marksRecorded,
      missingMarks: paper.marksMissing,
      markSheet: statusLabel(paper.markSheetStatus),
      rooms: paper.assignedRooms,
      capacity: paper.roomCapacity,
      seated: paper.seatingAssigned,
      current: paper.seatingCurrent ? "Yes" : "No",
      invigilators: paper.invigilators,
      evaluators: paper.evaluators,
    })) ?? [];
  const labels = {
    subject: "Subject",
    date: "Exam date",
    time: "Start time",
    candidates: "Candidates",
    attendance: "Attendance recorded",
    missingAttendance: "Attendance missing",
    marks: "Marks recorded",
    missingMarks: "Marks missing",
    markSheet: "Mark sheet",
    rooms: "Rooms",
    capacity: "Room capacity",
    seated: "Seats assigned",
    current: "Seating current",
    invigilators: "Invigilators",
    evaluators: "Evaluators",
  };
  const fields = Object.entries(labels)
    .filter(
      ([key]) =>
        report?.event.mode === "ON_CAMPUS" ||
        !["rooms", "capacity", "seated", "current"].includes(key),
    )
    .map(([key, label]) => ({ key, label }));
  const { exportColumns, picker } = useReportColumns(eventId, fields, rows, true);
  const download = async (format: "CSV" | "Excel" | "PDF") => {
    if (!report || exporting) return;
    setExporting(format);
    setError(null);
    try {
      const name = report.event.name.replace(/[\\/:?*"<>|]/g, "-") + "-operations";
      const context = {
        title: report.event.name + " · Examination operations",
        generatedAt: new Date(report.generatedAt),
        scope: [
          statusLabel(report.event.status),
          statusLabel(report.event.mode),
          formatExamDateRange(report.event.startDate, report.event.endDate),
          "Candidates " + report.roster.candidateCount,
          "Attendance " +
            report.summary.attendanceRecorded +
            "/" +
            report.summary.attendanceExpected,
          "Marks " + report.summary.marksRecorded + "/" + report.summary.marksExpected,
          "Results " +
            statusLabel(report.summary.resultStatus) +
            " · version " +
            report.summary.resultVersion,
        ].join(" · "),
      };
      if (format === "PDF")
        await exportRowsToPdf(name, context.title, exportColumns, rows, context);
      else if (format === "Excel")
        await exportRowsToExcel(name, "Examination operations", exportColumns, rows, context);
      else
        exportRowsToCsv(
          name,
          [
            { header: "Examination", value: () => report.event.name },
            { header: "Summary", value: () => context.scope },
            { header: "Generated", value: () => formatExamDateTime(report.generatedAt) },
            ...exportColumns,
          ],
          rows,
        );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export this report.");
    } finally {
      setExporting("");
    }
  };
  if (!canRead)
    return (
      <EmptyState
        title="Examination reports are not assigned"
        description="Ask your administrator to grant examination read access."
      />
    );
  if (!eventId)
    return <ErrorState message="An examination event is required to generate this report." />;

  return (
    <main
      className="mx-auto w-full min-w-0 max-w-[1450px] space-y-5"
      aria-label="Examination operations report"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={backPath}
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={15} /> Examinations
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold text-slate-900">
            <FileBarChart2 size={21} /> Examination operations report
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate an event snapshot of roster, attendance, marking, seating, staffing and result
            workflow.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <>
              {picker}
              {(["Excel", "PDF", "CSV"] as const).map((format) => (
                <Button
                  variant="outline"
                  size="sm"
                  key={format}
                  disabled={!!exporting || loading || !rows.length || !exportColumns.length}
                  onClick={() => void download(format)}
                >
                  <Download />
                  {exporting === format ? "Preparing…" : "Download " + format}
                </Button>
              ))}
            </>
          )}
          <Button onClick={() => void generate()} disabled={loading}>
            {loading ? <RefreshCw className="animate-spin" /> : <FileBarChart2 />}
            {report ? "Regenerate report" : "Generate report"}
          </Button>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}
      {loading && !report ? (
        <LoadingState label="Generating examination operations report" />
      ) : null}
      {!report && !loading ? (
        <EmptyState
          title="Report not generated"
          description="Choose Generate report to read the latest event data. No report data is loaded automatically."
        />
      ) : null}
      {report ? (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{report.event.name}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {statusLabel(report.event.eventType)} · {statusLabel(report.event.mode)} ·{" "}
                  {formatExamDateRange(report.event.startDate, report.event.endDate)}
                </p>
              </div>
              <Badge
                variant={
                  report.event.status === "RESULTS_PUBLISHED" || report.event.status === "CLOSED"
                    ? "success"
                    : "secondary"
                }
              >
                {statusLabel(report.event.status)}
              </Badge>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Generated {formatExamDateTime(report.generatedAt)} · Roster{" "}
              {statusLabel(report.roster.status)} · {report.roster.candidateCount} candidates ·{" "}
              {report.roster.version ? `version ${report.roster.version}` : "not versioned"}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric
                label="Attendance recorded"
                value={`${report.summary.attendanceRecorded} / ${report.summary.attendanceExpected}`}
                detail={`${report.summary.attendanceMissing} missing`}
              />
              <Metric
                label="Marks recorded"
                value={`${report.summary.marksRecorded} / ${report.summary.marksExpected}`}
                detail={`${report.summary.marksMissing} missing`}
              />
              <Metric
                label="Current seating plans"
                value={`${report.summary.currentSeatingPlans} / ${report.summary.seatingPlansRequired}`}
                detail={
                  report.event.mode === "ON_CAMPUS"
                    ? "Required for on-campus papers"
                    : "Room seating not required"
                }
              />
              <Metric
                label="Result workflow"
                value={statusLabel(report.summary.resultStatus)}
                detail={
                  report.summary.pendingApprovals
                    ? `${report.summary.pendingApprovals} approvals pending`
                    : `Version ${report.summary.resultVersion}`
                }
              />
            </div>
            {report.summary.corrections.length ? (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Correction case counts">
                {report.summary.corrections.map((item) => (
                  <Badge key={item.status} variant="secondary">
                    {statusLabel(item.status)}: {item.count}
                  </Badge>
                ))}
              </div>
            ) : null}
          </section>

          <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-4">
              <h2 className="font-semibold text-slate-900">Paper readiness and operations</h2>
              <p className="mt-1 text-xs text-slate-500">
                Counts are scoped to candidates eligible for each paper.
              </p>
            </div>
            {report.papers.length ? (
              <>
                <div className="divide-y divide-slate-100 xl:hidden">
                  {report.papers.map((paper) => (
                    <article key={paper.paperId} className="space-y-3 p-4">
                      <header className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words font-semibold text-slate-900">
                            {paper.subjectName}
                          </h3>
                          <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                            {formatExamDate(paper.examDate)} · {formatClockTime(paper.startTime)} ·{" "}
                            {paper.candidateCount} candidates
                          </p>
                        </div>
                        <Badge
                          className="shrink-0"
                          variant={paper.markSheetStatus === "APPROVED" ? "success" : "secondary"}
                        >
                          {statusLabel(paper.markSheetStatus)}
                        </Badge>
                      </header>
                      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-sm">
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">Attendance</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {paper.attendanceRecorded} / {paper.candidateCount}
                          </dd>
                          <dd className="break-words text-xs text-slate-500">
                            {paper.attendanceCounts
                              .map((item) => `${statusLabel(item.status)} ${item.count}`)
                              .join(" · ") || "Not submitted"}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">Marks recorded</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {paper.marksRecorded} / {paper.candidateCount}
                          </dd>
                          <dd className="break-words text-xs text-slate-500">
                            {paper.markCounts
                              .map((item) => `${statusLabel(item.status)} ${item.count}`)
                              .join(" · ") || "Not entered"}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">Rooms / capacity</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {paper.assignedRooms} / {paper.roomCapacity}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">Seats assigned</dt>
                          <dd className="mt-0.5 break-words font-semibold text-slate-900">
                            {paper.seatingAssigned}
                            {report.event.mode === "ON_CAMPUS"
                              ? paper.seatingCurrent
                                ? " · Current"
                                : " · Needs refresh"
                              : ""}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">Invigilators</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {paper.invigilators}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">Evaluators</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {paper.evaluators}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto xl:block">
                  <table className="w-full min-w-[1150px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-3">Paper</th>
                        <th className="p-3">Attendance</th>
                        <th className="p-3">Marks</th>
                        <th className="p-3">Mark sheet</th>
                        <th className="p-3">Rooms / capacity</th>
                        <th className="p-3">Seats</th>
                        <th className="p-3">Invigilators</th>
                        <th className="p-3">Evaluators</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.papers.map((paper) => (
                        <tr key={paper.paperId}>
                          <td className="min-w-[180px] p-3">
                            <strong className="block">{paper.subjectName}</strong>
                            <small className="text-slate-500">
                              {formatExamDate(paper.examDate)} · {formatClockTime(paper.startTime)}{" "}
                              · {paper.candidateCount} candidates
                            </small>
                          </td>
                          <td className="min-w-[130px] p-3">
                            {paper.attendanceRecorded} / {paper.candidateCount}
                            <small className="block text-slate-500">
                              {paper.attendanceCounts
                                .map((item) => `${statusLabel(item.status)} ${item.count}`)
                                .join(" · ") || "Not submitted"}
                            </small>
                          </td>
                          <td className="min-w-[130px] p-3">
                            {paper.marksRecorded} / {paper.candidateCount}
                            <small className="block text-slate-500">
                              {paper.markCounts
                                .map((item) => `${statusLabel(item.status)} ${item.count}`)
                                .join(" · ") || "Not entered"}
                            </small>
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                paper.markSheetStatus === "APPROVED" ? "success" : "secondary"
                              }
                            >
                              {statusLabel(paper.markSheetStatus)}
                            </Badge>
                          </td>
                          <td className="p-3">
                            {paper.assignedRooms} / {paper.roomCapacity}
                          </td>
                          <td className="p-3">
                            {paper.seatingAssigned}
                            {report.event.mode === "ON_CAMPUS"
                              ? paper.seatingCurrent
                                ? " · Current"
                                : " · Needs refresh"
                              : ""}
                          </td>
                          <td className="p-3">{paper.invigilators}</td>
                          <td className="p-3">{paper.evaluators}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="p-10 text-center text-sm text-slate-500">
                This examination has no papers configured.
              </p>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 p-4">
      <span className="text-xs font-semibold uppercase text-slate-500">{label}</span>
      <strong className="mt-2 block break-words text-xl text-slate-900">{value}</strong>
      <small className="mt-1 block break-words text-xs text-slate-500">{detail}</small>
    </div>
  );
}
