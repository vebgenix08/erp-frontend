import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { exportRowsToCsv, exportRowsToExcel } from "../../../shared/lib/tabular-export";
import { documentOrigin } from "../model/document-origin";
import { MarksheetBatch, ResultStatement } from "./result-statement";
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileCheck2,
  Filter,
  PencilLine,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useRef, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import {
  approveExaminationResults,
  applyExaminationCorrection,
  calculateExaminationResults,
  decideExaminationCorrection,
  getExaminationEvent,
  getExaminationResults,
  openExaminationCorrection,
  publishExaminationResults,
} from "../api/examinations.api";
import type {
  ExaminationCorrectionCase,
  ExaminationEvent,
  ExaminationResult,
  ExaminationResultsWorkspace,
} from "../model/examinations.types";
import { formatExamDate, formatExamDateRange, formatExamDateTime } from "../model/date-format";
import { getExaminationWorkspaceHomePath } from "../model/examination-navigation";
import { ExaminationSelect } from "./examination-select";
import { formatAppDate } from "../../../shared/lib/date-format";

const statusLabel = (status: string) =>
  status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const statusVariant = (status: string) =>
  status === "PASS" || status === "PUBLISHED" || status === "APPROVED"
    ? "success"
    : status === "FAIL" || status === "REJECTED"
      ? "destructive"
      : status === "WITHHELD" || status === "RETURNED"
        ? "warning"
        : "secondary";
const moneyPercent = (value?: number | null) =>
  value === undefined || value === null ? "—" : `${Number(value).toFixed(2)}%`;
const formatDateTime = (value: string) => formatExamDateTime(value);
const formatApprovalDate = (value: string) => formatAppDate(value);

interface CorrectionForm {
  candidateId: string;
  candidateName: string;
  paperId: string;
  eligiblePaperIds: string[];
}

export function ExaminationResultsPage() {
  const { eventId = "" } = useParams();
  const { session } = useSession();
  const { campuses } = useSelectedCampus();
  const { academicYears } = useSelectedAcademicYear();
  const roleCodes = [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
    .filter((role): role is string => Boolean(role))
    .map((role) => role.trim().toUpperCase());
  const isAdmin = roleCodes.some((role) => ["TENANT_ADMIN", "ADMIN"].includes(role));
  const backPath = getExaminationWorkspaceHomePath(session);
  const canReview = isAdmin || hasSessionPermission(session, "academics.marks.approve");
  const canApplyCorrection =
    isAdmin || hasSessionPermission(session, "academics.examination.evaluate");
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [batch, setBatch] = useState<ExaminationResult[]>([]);
  const request = useRef(0);
  const [workspace, setWorkspace] = useState<ExaminationResultsWorkspace | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PASS" | "FAIL" | "WITHHELD">("ALL");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<CorrectionForm | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<
    ExaminationCorrectionCase | "RESULT_RUN" | null
  >(null);
  const [decision, setDecision] = useState<"APPROVE" | "REJECT" | "RETURN">("APPROVE");
  const [decisionReason, setDecisionReason] = useState("");
  const [applyTarget, setApplyTarget] = useState<ExaminationCorrectionCase | null>(null);
  const [applyStatus, setApplyStatus] = useState<"RECORDED" | "ABSENT" | "EXEMPT" | "WITHHELD">(
    "RECORDED",
  );
  const [applyScore, setApplyScore] = useState("");
  const [applyReason, setApplyReason] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    if (!eventId) return;
    const ticket = ++request.current;
    setBatch([]);
    setLoading(true);
    setError(null);
    try {
      const [eventWorkspace, resultWorkspace] = await Promise.all([
        getExaminationEvent(eventId, false, true),
        getExaminationResults({
          eventId,
          page,
          pageSize,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
        }),
      ]);
      if (ticket !== request.current) return;
      setEvent(eventWorkspace.event);
      setWorkspace(resultWorkspace);
    } catch (value) {
      if (ticket !== request.current) return;
      setError(value instanceof Error ? value.message : "Could not load examination results");
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }, [eventId, page, pageSize, search, statusFilter]);
  useEffect(() => void load(), [load]);
  useEffect(() => setPage(1), [search, statusFilter]);

  const appliedCorrection = useMemo(() => {
    const publishedAt = workspace?.run?.publishedAt;
    if (!publishedAt) return undefined;
    return workspace?.corrections.find(
      (item) => item.status === "APPLIED" && (item.appliedAt ?? "") > publishedAt,
    );
  }, [workspace]);

  const perform = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await action();
      setSuccess(message);
      await load();
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "The examination action could not be completed",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitCorrectionRequest = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!correctionTarget || !correctionReason.trim()) return;
    if (!correctionTarget.paperId) {
      setCorrectionError("Choose the examination paper that needs correction.");
      return;
    }
    await perform(async () => {
      await openExaminationCorrection({
        eventId,
        candidateId: correctionTarget.candidateId,
        paperId: correctionTarget.paperId,
        reason: correctionReason.trim(),
      });
      setCorrectionTarget(null);
      setCorrectionReason("");
      setCorrectionError(null);
    }, "Correction case submitted for independent review.");
  };

  const submitDecision = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!decisionTarget) return;
    const isResultReturn = decision === "RETURN" && decisionTarget === "RESULT_RUN";
    if (decision === "RETURN" && !isResultReturn) return;
    if (decision !== "RETURN" && (decisionTarget === "RESULT_RUN" || !decisionTarget)) return;
    await perform(
      async () => {
        if (isResultReturn) {
          await approveExaminationResults({
            eventId,
            resultVersion: workspace?.run?.resultVersion ?? 0,
            expectedVersion: workspace?.run?.version ?? 0,
            decision: "RETURN",
            reason: decisionReason.trim(),
          });
        } else {
          const correctionDecision: "APPROVE" | "REJECT" =
            decision === "APPROVE" ? "APPROVE" : "REJECT";
          await decideExaminationCorrection({
            caseId: (decisionTarget as ExaminationCorrectionCase).id,
            expectedVersion: (decisionTarget as ExaminationCorrectionCase).version,
            decision: correctionDecision,
            ...(decisionReason.trim() ? { reason: decisionReason.trim() } : {}),
          });
        }
        setDecisionTarget(null);
        setDecisionReason("");
      },
      isResultReturn
        ? "Results were returned to evaluation for correction."
        : `Correction case ${decision.toLowerCase()}d.`,
    );
  };

  const submitCorrection = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!applyTarget || !applyReason.trim()) return;
    await perform(async () => {
      await applyExaminationCorrection({
        caseId: applyTarget.id,
        expectedVersion: applyTarget.version,
        markVersion: applyTarget.markVersionBefore ?? 0,
        status: applyStatus,
        ...(applyStatus === "RECORDED" ? { score: Number(applyScore) } : {}),
        reason: applyReason.trim(),
      });
      setApplyTarget(null);
      setApplyReason("");
      setApplyScore("");
      setApplyStatus("RECORDED");
    }, "Approved correction was applied. Calculate a new result version for review.");
  };

  const downloadResults = async (format: "CSV" | "Excel" | "marksheets") => {
    const ticket = request.current;
    if (!event || busy || !workspace?.run) return;
    if (!workspace || workspace.results.total === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (workspace.results.total > 10000)
        throw new Error(
          "This result set exceeds the 10,000-row browser export limit. Narrow the search or download smaller filtered groups.",
        );
      if (
        format === "marksheets" &&
        (workspace.run.status !== "PUBLISHED" || !workspace.run.publishedAt)
      )
        throw new Error("Publish results before printing marksheets.");
      if (format === "marksheets" && workspace.results.total > 250)
        throw new Error("Choose a smaller group of up to 250 marksheets for printing.");
      const all: ExaminationResult[] = [];
      const expected = workspace.results.total;
      for (let nextPage = 1; nextPage <= Math.ceil(expected / 100); nextPage++) {
        const next = await getExaminationResults(
          {
            eventId,
            page: nextPage,
            pageSize: 100,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
          },
          true,
        );
        if (ticket !== request.current) return;
        if (
          next.run?.id !== workspace.run.id ||
          next.run?.resultVersion !== workspace.run.resultVersion ||
          next.run.status !== workspace.run.status ||
          next.run.version !== workspace.run.version ||
          next.results.total !== expected ||
          next.results.items.some(
            (row) =>
              row.runId !== workspace.run?.id || row.resultVersion !== workspace.run?.resultVersion,
          )
        )
          throw new Error("The result version changed during export. Refresh and export again.");
        all.push(...next.results.items);
      }
      if (all.length !== expected || new Set(all.map((r) => r.candidateId)).size !== expected)
        throw new Error("The complete result list could not be loaded. Retry the export.");
      if (format === "marksheets") {
        setBatch(all);
        return;
      }
      const columns = [
        "Student",
        "Registration number",
        "Course code",
        "Subject",
        "Subject %",
        "Grade",
        "Grade point",
        "Subject result",
        "Overall %",
        "Overall grade",
        "GPA",
        "CGPA",
        "Overall result",
      ];
      const rows = all.flatMap((result) =>
        result.subjects.map((subject) => [
          result.studentName,
          result.registrationNumber,
          subject.courseCode ?? "",
          subject.subjectName,
          subject.percentage ?? "",
          subject.grade ?? "",
          subject.gradePoint ?? "",
          subject.status,
          result.percentage ?? "",
          result.grade ?? "",
          result.gradePointAverage ?? "",
          result.cumulativeGradePointAverage ?? "",
          result.status,
        ]),
      );
      const fields = columns
        .map((header, i) => ({ header, value: (row: (string | number)[]) => row[i] ?? "" }))
        .filter((col) => rows.some((row) => col.value(row) !== ""));
      const file = event.name + "-results-v" + workspace.run.resultVersion;
      if (format === "Excel")
        await exportRowsToExcel(file, "Results", fields, rows, {
          title: event.name,
          scope: [
            campuses.find((c) => c.id === event.campusId)?.name,
            academicYears.find((y) => y.id === event.academicYearId)?.name,
            "Version " + workspace.run.resultVersion,
            statusLabel(workspace.run.status),
          ]
            .filter(Boolean)
            .join(" · "),
          generatedAt: new Date(),
        });
      else exportRowsToCsv(file, fields, rows);
      setSuccess("Downloaded " + all.length + " candidate results as " + format + ".");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not export the filtered results");
    } finally {
      setBusy(false);
    }
  };

  const openCorrection = (result: ExaminationResult) => {
    setCorrectionError(null);
    const eligiblePapers = (event?.papers ?? []).filter((paper) =>
      result.subjects.some((subject) => subject.subjectOfferingId === paper.subjectOfferingId),
    );
    setCorrectionTarget({
      candidateId: result.candidateId,
      candidateName: result.studentName,
      paperId: eligiblePapers[0]?.id ?? "",
      eligiblePaperIds: eligiblePapers.map((paper) => paper.id),
    });
    setCorrectionReason("");
  };

  if (loading && !workspace) return <LoadingState label="Loading formal examination results" />;
  if (error && !workspace) return <ErrorState message={error} retry={() => void load()} />;
  if (!workspace || !event)
    return (
      <EmptyState
        title="Examination was not found"
        description="Return to the examination list and open a valid event."
      />
    );

  const statementProps = (result: ExaminationResult) => ({
    result,
    name: result.studentName,
    registration: result.registrationNumber,
    roll: result.rollNumber,
    exam: event.name,
    ...documentOrigin(
      event.letterhead,
      result.programId ??
        event.papers.find((p) =>
          result.subjects.some((s) => s.subjectOfferingId === p.subjectOfferingId),
        )?.programId,
      {
        campus: campuses.find((c) => c.id === event.campusId)?.name,
        address: campuses.find((c) => c.id === event.campusId)?.address,
        year: academicYears
          .find((y) => y.id === event.academicYearId)
          ?.name.replace(/^academic year\s*/i, ""),
      },
    ),
    group: Array.from(
      new Set(
        event.papers
          .filter((p) => result.subjects.some((s) => s.subjectOfferingId === p.subjectOfferingId))
          .map((p) => [p.className, p.sectionName].filter(Boolean).join(" · "))
          .filter(Boolean),
      ),
    ).join(", "),
    issued: workspace.run?.status === "PUBLISHED" ? workspace.run.publishedAt : null,
  });
  const showGpa = workspace.results.items.some((result) => result.gradePointAverage != null);
  const candidateCountLabel = `${workspace.results.total.toLocaleString("en-IN")} candidate${workspace.results.total === 1 ? "" : "s"}`;
  const resultGridColumns = showGpa
    ? workspace.canRequestCorrection
      ? "lg:grid-cols-[minmax(0,1.8fr)_repeat(4,minmax(90px,0.65fr))_auto]"
      : "lg:grid-cols-[minmax(0,1.8fr)_repeat(4,minmax(90px,0.65fr))]"
    : workspace.canRequestCorrection
      ? "lg:grid-cols-[minmax(0,1.8fr)_repeat(3,minmax(90px,0.65fr))_auto]"
      : "lg:grid-cols-[minmax(0,1.8fr)_repeat(3,minmax(90px,0.65fr))]";

  return (
    <section className="mx-auto w-full max-w-[1480px] min-w-0 space-y-5">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={15} /> Examinations
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
            Examination results
          </h1>
          <p className="mt-1 max-w-3xl break-words text-sm font-medium text-slate-700">
            {event.name}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {formatExamDateRange(event.startDate, event.endDate)}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading || busy}>
            <RefreshCw /> Refresh
          </Button>
          {workspace.canCalculate ? (
            <Button
              onClick={() =>
                void perform(
                  () =>
                    calculateExaminationResults({
                      eventId,
                      ...(appliedCorrection ? { correctionCaseId: appliedCorrection.id } : {}),
                    }),
                  "A new result version was calculated and sent for approval.",
                )
              }
              disabled={busy}
            >
              <FileCheck2 /> Calculate results
            </Button>
          ) : null}
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}
      {success ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      ) : null}

      {workspace.run ? (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Current result version
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-semibold text-slate-950">
                    Version {workspace.run.resultVersion}
                  </h2>
                  <Badge variant={statusVariant(workspace.run.status)}>
                    {statusLabel(workspace.run.status)}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Scheme version {workspace.run.schemeVersion} · Calculated{" "}
                  {formatDateTime(workspace.run.calculatedAt)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4 sm:gap-x-6">
                <div>
                  <p className="text-xl font-semibold tabular-nums text-slate-950">
                    {workspace.run.candidateCount}
                  </p>
                  <p className="text-xs text-slate-500">Candidates</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-emerald-700">
                    {workspace.run.passedCount}
                  </p>
                  <p className="text-xs text-slate-500">Passed</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-rose-700">
                    {workspace.run.failedCount}
                  </p>
                  <p className="text-xs text-slate-500">Failed</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-amber-700">
                    {workspace.run.withheldCount}
                  </p>
                  <p className="text-xs text-slate-500">Withheld</p>
                </div>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <ShieldCheck size={17} className="shrink-0 text-slate-500" />
                    {workspace.run.status === "PUBLISHED"
                      ? "Approval history"
                      : "Review and publication"}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {workspace.run.status === "PUBLISHED"
                      ? "This version completed review and is available as the published result."
                      : workspace.run.status === "APPROVAL_PENDING"
                        ? "Required reviewers must approve this version before it can be published."
                        : workspace.run.status === "APPROVED"
                          ? "This version is approved and ready to publish."
                          : "Review the recorded decisions before publishing this result version."}
                  </p>
                </div>
                <ol className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:max-w-3xl xl:grid-cols-3 xl:pl-6">
                  {workspace.approvals.map((approval) => (
                    <li
                      key={approval.id}
                      className="flex min-w-0 items-center gap-3 border-l-2 border-slate-200 pl-3"
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          approval.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : approval.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {approval.sequence}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-medium text-slate-800">
                          {statusLabel(approval.role)}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {statusLabel(approval.status)}
                          {approval.actedAt ? ` · ${formatApprovalDate(approval.actedAt)}` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
                  {workspace.run.status === "APPROVAL_PENDING" && workspace.canApprove ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void perform(
                            () =>
                              approveExaminationResults({
                                eventId,
                                resultVersion: workspace.run!.resultVersion,
                                expectedVersion: workspace.run!.version,
                                decision: "APPROVE",
                              }),
                            "Approval step recorded.",
                          )
                        }
                      >
                        Approve this step
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          setDecision("RETURN");
                          setDecisionTarget("RESULT_RUN");
                        }}
                      >
                        Return for correction
                      </Button>
                    </div>
                  ) : null}
                  {workspace.run.status === "APPROVED" && workspace.canPublish ? (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void perform(
                          () =>
                            publishExaminationResults({
                              eventId,
                              resultVersion: workspace.run!.resultVersion,
                              expectedVersion: workspace.run!.version,
                            }),
                          `Result version ${workspace.run!.resultVersion} published.`,
                        )
                      }
                    >
                      Publish approved results
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <EmptyState
          title="Results are not calculated"
          description="Complete exam attendance, enter and moderate every paper mark, then calculate this event's results."
        />
      )}

      <section className="min-w-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-950">Candidate results</h2>
            <p className="mt-1 text-sm text-slate-500">
              {workspace.run?.status === "PUBLISHED" ? "Published result" : "Latest calculation"}
              {" · "}
              {candidateCountLabel}
              {workspace.run?.status !== "PUBLISHED" ? " · Not visible to students or parents" : ""}
            </p>
          </div>
          {workspace.results.total ? (
            <div className="flex flex-wrap gap-2">
              {(["CSV", "Excel", "marksheets"] as const)
                .filter(
                  (format) =>
                    format !== "marksheets" ||
                    (workspace.run?.status === "PUBLISHED" && workspace.run.publishedAt),
                )
                .map((format) => (
                  <Button
                    key={format}
                    size="sm"
                    variant="outline"
                    disabled={busy || loading || searchInput.trim() !== search}
                    onClick={() => void downloadResults(format)}
                  >
                    <Download />
                    {format === "marksheets" ? "Print marksheets" : "Download " + format}
                  </Button>
                ))}
              {batch.length > 0 && (
                <MarksheetBatch
                  statements={batch.map(statementProps)}
                  onClose={() => setBatch([])}
                />
              )}
            </div>
          ) : null}
        </div>
        <div className="grid min-w-0 gap-3 border-b border-slate-200 py-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-end">
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
            Search student
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                aria-label="Search result candidates"
                placeholder="Student name"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="h-10 min-w-0 pl-9"
              />
            </div>
          </label>
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
            Result status
            <ExaminationSelect
              aria-label="Filter by result status"
              className="w-full min-w-0"
              compact
              icon={<Filter size={15} />}
              menuLabel="Candidate result"
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}
              options={[
                { value: "ALL", label: "All results" },
                { value: "PASS", label: "Pass" },
                { value: "FAIL", label: "Fail" },
                { value: "WITHHELD", label: "Withheld" },
              ]}
            />
          </label>
        </div>
        {workspace.results.items.length ? (
          <div className="min-w-0">
            <div
              className={`hidden ${resultGridColumns} gap-4 border-b border-slate-200 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 lg:grid`}
            >
              <span>Student</span>
              <span>Overall</span>
              <span>Grade</span>
              {showGpa ? <span>GPA</span> : null}
              <span>Result</span>
              {workspace.canRequestCorrection ? <span className="text-right">Action</span> : null}
            </div>
            <div className="divide-y divide-slate-200">
              {workspace.results.items.map((result) => (
                <article key={result.id} className="min-w-0 py-4">
                  <div
                    className={`grid min-w-0 gap-3 ${resultGridColumns} lg:items-center lg:gap-4`}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-3 lg:block">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-slate-900">
                          {result.studentName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {result.subjects.length}{" "}
                          {result.subjects.length === 1 ? "subject" : "subjects"}
                        </p>
                        {(canReview || workspace.run?.status === "PUBLISHED") && (
                          <ResultStatement {...statementProps(result)} />
                        )}
                      </div>
                      <Badge className="shrink-0 lg:hidden" variant={statusVariant(result.status)}>
                        {statusLabel(result.status)}
                      </Badge>
                    </div>
                    <div
                      className={`grid ${showGpa ? "grid-cols-3" : "grid-cols-2"} gap-3 border-y border-slate-100 py-2 lg:contents lg:border-0 lg:py-0`}
                    >
                      <div>
                        <p className="text-[11px] text-slate-500 lg:hidden">Overall</p>
                        <p className="text-sm font-semibold tabular-nums text-slate-900">
                          {moneyPercent(result.percentage)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 lg:hidden">Grade</p>
                        <p className="text-sm font-semibold text-slate-900">
                          {result.grade ?? "—"}
                        </p>
                      </div>
                      {showGpa ? (
                        <div>
                          <p className="text-[11px] text-slate-500 lg:hidden">GPA</p>
                          <p className="text-sm font-semibold tabular-nums text-slate-900">
                            {result.gradePointAverage ?? "—"}
                            {result.cumulativeGradePointAverage != null && (
                              <small className="block">
                                CGPA {result.cumulativeGradePointAverage}
                              </small>
                            )}
                          </p>
                        </div>
                      ) : null}
                    </div>
                    <div className="hidden lg:block">
                      <Badge variant={statusVariant(result.status)}>
                        {statusLabel(result.status)}
                      </Badge>
                    </div>
                    {workspace.canRequestCorrection ? (
                      <div className="hidden text-right lg:block">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-slate-600"
                          onClick={() => openCorrection(result)}
                          disabled={busy || !event.papers.length}
                          aria-label={`Request correction for ${result.studentName}`}
                          title={`Request correction for ${result.studentName}`}
                        >
                          <PencilLine size={14} /> Request correction
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <details className="mt-3 min-w-0">
                    <summary className="w-fit cursor-pointer text-sm font-medium text-brand-700 hover:text-brand-800">
                      View subject details ({result.subjects.length})
                    </summary>
                    <div className="mt-3 overflow-hidden rounded-xl bg-slate-50">
                      <div className="hidden grid-cols-[minmax(0,1fr)_100px_100px_100px] gap-3 border-b border-slate-200 bg-slate-100 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500 sm:grid">
                        <span>Subject</span>
                        <span className="text-right">Status</span>
                        <span className="text-right">Score</span>
                        <span className="text-right">Grade</span>
                      </div>
                      {result.subjects.map((subject) => (
                        <div
                          key={subject.subjectOfferingId}
                          className="grid min-w-0 gap-1 border-b border-slate-200 px-3 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_100px_100px_100px] sm:items-center sm:gap-3"
                        >
                          <span className="break-words text-sm font-medium text-slate-700">
                            {subject.subjectName}
                            {subject.courseCode && " · " + subject.courseCode}
                          </span>
                          <span className="text-xs text-slate-500 sm:text-right">
                            <span className="mr-1 text-slate-500 sm:hidden">Status:</span>
                            {statusLabel(subject.status)}
                          </span>
                          <span className="text-xs text-slate-700 sm:text-right">
                            <span className="mr-1 text-slate-500 sm:hidden">Score:</span>
                            {moneyPercent(subject.percentage)}
                          </span>
                          <span className="text-xs font-medium text-slate-700 sm:text-right">
                            <span className="mr-1 font-normal text-slate-500 sm:hidden">
                              Grade:
                            </span>
                            {subject.grade ?? "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                  {workspace.canRequestCorrection ? (
                    <Button
                      className="mt-3 h-8 px-2 text-slate-600 lg:hidden"
                      size="sm"
                      variant="ghost"
                      onClick={() => openCorrection(result)}
                      disabled={busy || !event.papers.length}
                      aria-label={`Request correction for ${result.studentName}`}
                    >
                      <PencilLine size={14} /> Request correction
                    </Button>
                  ) : null}
                </article>
              ))}
            </div>
            <ServerPagination
              page={page}
              pageSize={pageSize}
              total={workspace.results.total}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                setPageSize(value);
                setPage(1);
              }}
            />
          </div>
        ) : workspace.run ? (
          <EmptyState
            title="No candidates match these filters"
            description="Change the search or result-status filter."
          />
        ) : null}
      </section>

      {workspace.corrections.length ? (
        <section className="min-w-0 border-t border-slate-200 pt-5">
          <h2 className="text-lg font-semibold text-slate-950">Post-publication corrections</h2>
          <p className="mt-1 text-sm text-slate-500">
            Requests to amend marks after results have been published.
          </p>
          <div className="mt-3 divide-y divide-slate-200">
            {workspace.corrections.map((item) => (
              <div
                key={item.id}
                className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="break-words font-medium text-slate-900">{item.studentName}</div>
                  <div className="mt-1 break-words text-sm text-slate-600">
                    {event.papers.find((paper) => paper.id === item.paperId)?.subjectName ??
                      "Examination paper"}{" "}
                    · {item.reason}
                  </div>
                  {item.decisionReason ? (
                    <div className="mt-1 break-words text-xs text-slate-500">
                      Review: {item.decisionReason}
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(item.status)}>{statusLabel(item.status)}</Badge>
                  {canReview &&
                  item.status === "REQUESTED" &&
                  item.requestedBy !== session?.user.id ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          void perform(
                            () =>
                              decideExaminationCorrection({
                                caseId: item.id,
                                expectedVersion: item.version,
                                decision: "APPROVE",
                              }),
                            "Correction case approved.",
                          )
                        }
                        disabled={busy}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDecision("REJECT");
                          setDecisionTarget(item);
                        }}
                        disabled={busy}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}
                  {canApplyCorrection && ["APPROVED", "APPLYING"].includes(item.status) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setApplyTarget(item);
                        setApplyStatus(item.appliedMarkStatus ?? "RECORDED");
                        setApplyScore(item.appliedScore == null ? "" : String(item.appliedScore));
                        setApplyReason(item.applicationReason ?? item.reason);
                      }}
                      disabled={busy}
                    >
                      {item.status === "APPLYING" ? "Resume correction" : "Apply approved change"}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Modal
        open={Boolean(correctionTarget)}
        onClose={() => {
          if (busy) return;
          setCorrectionTarget(null);
          setCorrectionError(null);
        }}
        title="Request a result correction"
        description="A second authorized reviewer must approve this case before a mark can be changed. The published result remains intact."
      >
        <form
          onSubmit={(formEvent) => void submitCorrectionRequest(formEvent)}
          className="space-y-4"
        >
          {correctionTarget ? (
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="font-semibold">{correctionTarget.candidateName}</div>
            </div>
          ) : null}
          <div>
            <Label htmlFor="correction-paper">Paper</Label>
            <ExaminationSelect
              id="correction-paper"
              required
              className="mt-1 w-full"
              icon={<BookOpen size={16} />}
              menuLabel="Eligible examination papers"
              placeholder="Choose a paper"
              value={correctionTarget?.paperId ?? ""}
              onValueChange={(value) => {
                setCorrectionError(null);
                setCorrectionTarget((current) =>
                  current ? { ...current, paperId: value } : current,
                );
              }}
              options={[
                { value: "", label: "Choose a paper" },
                ...event.papers
                  .filter((paper) => correctionTarget?.eligiblePaperIds.includes(paper.id))
                  .map((paper) => ({
                    value: paper.id,
                    label: `${paper.subjectName ?? "Subject paper"} · ${formatExamDate(paper.examDate)}`,
                  })),
              ]}
            />
          </div>
          {correctionError ? (
            <p role="alert" className="text-sm text-rose-700">
              {correctionError}
            </p>
          ) : null}
          <div>
            <Label htmlFor="correction-reason">Reason and supporting detail</Label>
            <textarea
              id="correction-reason"
              required
              maxLength={500}
              rows={4}
              value={correctionReason}
              onChange={(formEvent) => setCorrectionReason(formEvent.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCorrectionTarget(null);
                setCorrectionError(null);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !correctionReason.trim()}>
              Submit for review
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => !busy && setDecisionTarget(null)}
        title={decision === "RETURN" ? "Return results to evaluation" : "Reject correction case"}
        description={
          decision === "RETURN"
            ? "The reason will be visible to the evaluation team."
            : "Record why this correction request is rejected."
        }
      >
        <form onSubmit={(formEvent) => void submitDecision(formEvent)} className="space-y-4">
          <div>
            <Label htmlFor="decision-reason">Reason</Label>
            <textarea
              id="decision-reason"
              required
              maxLength={500}
              rows={4}
              value={decisionReason}
              onChange={(formEvent) => setDecisionReason(formEvent.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDecisionTarget(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={busy || !decisionReason.trim()}>
              {decision === "RETURN" ? "Return results" : "Reject case"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(applyTarget)}
        onClose={() => !busy && setApplyTarget(null)}
        title="Apply approved mark correction"
        description="This creates a new mark history entry. You must recalculate, approve and publish a new result version afterward."
      >
        <form onSubmit={(formEvent) => void submitCorrection(formEvent)} className="space-y-4">
          {applyTarget ? (
            <div className="rounded-lg bg-slate-50 p-3 text-sm font-semibold">
              {applyTarget.studentName}
            </div>
          ) : null}
          <div>
            <Label htmlFor="corrected-mark-status">Corrected status</Label>
            <ExaminationSelect
              id="corrected-mark-status"
              className="mt-1 w-full"
              icon={<FileCheck2 size={16} />}
              menuLabel="Correction outcome"
              value={applyStatus}
              disabled={applyTarget?.status === "APPLYING"}
              onValueChange={(value) => setApplyStatus(value as typeof applyStatus)}
              options={[
                { value: "RECORDED", label: "Recorded mark" },
                { value: "ABSENT", label: "Absent" },
                { value: "EXEMPT", label: "Exempt" },
                { value: "WITHHELD", label: "Withheld" },
              ]}
            />
          </div>
          {applyStatus === "RECORDED" ? (
            <div>
              <Label htmlFor="corrected-mark-score">Corrected score</Label>
              <Input
                id="corrected-mark-score"
                type="number"
                min="0"
                step="0.01"
                required
                disabled={applyTarget?.status === "APPLYING"}
                value={applyScore}
                onChange={(formEvent) => setApplyScore(formEvent.target.value)}
              />
            </div>
          ) : null}
          <div>
            <Label htmlFor="apply-correction-reason">Reason for applied change</Label>
            <textarea
              id="apply-correction-reason"
              required
              maxLength={500}
              rows={3}
              disabled={applyTarget?.status === "APPLYING"}
              value={applyReason}
              onChange={(formEvent) => setApplyReason(formEvent.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setApplyTarget(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                busy || !applyReason.trim() || (applyStatus === "RECORDED" && !applyScore.trim())
              }
            >
              {applyTarget?.status === "APPLYING" ? "Resume correction" : "Apply correction"}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
