import {
  ArrowLeft,
  BookOpen,
  Download,
  FileCheck2,
  Filter,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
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
import { formatExamDate, formatExamDateRange } from "../model/date-format";
import { ExaminationSelect } from "./examination-select";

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
const quoteCsv = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

interface CorrectionForm {
  candidateId: string;
  candidateName: string;
  paperId: string;
  eligiblePaperIds: string[];
}

export function ExaminationResultsPage() {
  const { eventId = "" } = useParams();
  const { session } = useSession();
  const isAdmin = ["TENANT_ADMIN", "ADMIN"].includes(session?.user.role ?? "");
  const canReview = isAdmin || hasSessionPermission(session, "academics.marks.approve");
  const canApplyCorrection =
    isAdmin || hasSessionPermission(session, "academics.examination.evaluate");
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [workspace, setWorkspace] = useState<ExaminationResultsWorkspace | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState("");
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

  const load = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError(null);
    try {
      const [eventWorkspace, resultWorkspace] = await Promise.all([
        getExaminationEvent(eventId),
        getExaminationResults({
          eventId,
          page,
          pageSize,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
        }),
      ]);
      setEvent(eventWorkspace.event);
      setWorkspace(resultWorkspace);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load examination results");
    } finally {
      setLoading(false);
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

  const exportCsv = async () => {
    if (!workspace || workspace.results.total === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (workspace.results.total > 10000)
        throw new Error(
          "This result set exceeds the 10,000-row browser export limit. Narrow the search or download smaller filtered groups.",
        );
      const all = [...workspace.results.items];
      for (let nextPage = 2; nextPage <= workspace.results.totalPages; nextPage += 1) {
        const next = await getExaminationResults({
          eventId,
          page: nextPage,
          pageSize: 100,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
        });
        if (next.run?.resultVersion !== workspace.run?.resultVersion)
          throw new Error("The result version changed during export. Refresh and export again.");
        all.push(...next.results.items);
      }
      if (all.length !== workspace.results.total)
        throw new Error("The complete result list could not be loaded. Retry the export.");
      const rows = all.flatMap((result) =>
        result.subjects.map((subject) => [
          result.studentName,
          result.registrationNumber,
          subject.subjectName,
          subject.percentage ?? "",
          subject.grade ?? "",
          subject.gradePoint ?? "",
          subject.status,
          result.percentage ?? "",
          result.grade ?? "",
          result.gradePointAverage ?? "",
          result.status,
        ]),
      );
      const csv = [
        [
          "Student",
          "Registration number",
          "Subject",
          "Subject %",
          "Grade",
          "Grade point",
          "Subject result",
          "Overall %",
          "Overall grade",
          "GPA",
          "Overall result",
        ],
        ...rows,
      ]
        .map((row) => row.map(quoteCsv).join(","))
        .join("\r\n");
      const url = URL.createObjectURL(
        new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${event?.name ?? "examination"}-results-v${workspace.run?.resultVersion ?? 0}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      setSuccess(`Downloaded ${all.length} candidate results as CSV.`);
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

  return (
    <section className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={isAdmin ? "/admin/examinations" : "/examinations/results"}
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={15} /> Examinations
          </Link>
          <h1 className="mt-2 text-xl font-bold text-slate-900">Results · {event.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Versioned results from moderated paper marks ·{" "}
            {formatExamDateRange(event.startDate, event.endDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading || busy}>
            <RefreshCw /> Refresh
          </Button>
          {workspace.results.total ? (
            <Button variant="outline" onClick={() => void exportCsv()} disabled={busy}>
              <Download /> Download CSV
            </Button>
          ) : null}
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={statusVariant(workspace.run.status)}>
                {statusLabel(workspace.run.status)}
              </Badge>
              <span className="text-sm font-semibold text-slate-900">
                Result version {workspace.run.resultVersion}
              </span>
              <span className="text-xs text-slate-500">
                Scheme version {workspace.run.schemeVersion} · Calculated{" "}
                {new Date(workspace.run.calculatedAt).toLocaleString()}
              </span>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <span>
                <strong>{workspace.run.candidateCount}</strong> candidates
              </span>
              <span className="text-emerald-700">
                <strong>{workspace.run.passedCount}</strong> passed
              </span>
              <span className="text-rose-700">
                <strong>{workspace.run.failedCount}</strong> failed
              </span>
              <span className="text-amber-700">
                <strong>{workspace.run.withheldCount}</strong> withheld
              </span>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldCheck size={17} /> Result approval chain
            </h2>
            <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {workspace.approvals.map((approval) => (
                <li
                  key={approval.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"
                >
                  <span>
                    {approval.sequence}. {statusLabel(approval.role)}
                  </span>
                  <Badge variant={statusVariant(approval.status)}>
                    {statusLabel(approval.status)}
                  </Badge>
                </li>
              ))}
            </ol>
            {workspace.run.status === "APPROVAL_PENDING" && workspace.canApprove ? (
              <div className="mt-3 flex flex-wrap gap-2">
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
                className="mt-3"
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
          </section>
        </>
      ) : (
        <EmptyState
          title="Results are not calculated"
          description="Complete exam attendance, enter and moderate every paper mark, then calculate this event's results."
        />
      )}

      <section className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="font-semibold text-slate-900">Candidate result report</h2>
          <p className="mt-1 text-xs text-slate-500">
            Only the latest calculation is shown here. Student and parent views remain hidden until
            this version is published.
          </p>
        </div>
        <div className="grid min-w-0 gap-2 border-y border-slate-100 py-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
            Search student
            <Input
              aria-label="Search result candidates"
              placeholder="Student name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 min-w-0"
            />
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
          <div className="min-w-0 space-y-3">
            <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 xl:hidden">
              {workspace.results.items.map((result) => (
                <article key={result.id} className="space-y-3 p-3">
                  <header className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-slate-900">
                        {result.studentName}
                      </h3>
                      <p className="mt-1 break-words text-xs text-slate-500">
                        Register number: {result.registrationNumber}
                      </p>
                    </div>
                    <Badge className="shrink-0" variant={statusVariant(result.status)}>
                      {statusLabel(result.status)}
                    </Badge>
                  </header>
                  <dl className="grid grid-cols-3 gap-2 border-y border-slate-100 py-2">
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-500">Overall</dt>
                      <dd className="break-words text-sm font-semibold text-slate-900">
                        {moneyPercent(result.percentage)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-500">Grade</dt>
                      <dd className="break-words text-sm font-semibold text-slate-900">
                        {result.grade ?? "—"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-500">GPA</dt>
                      <dd className="break-words text-sm font-semibold text-slate-900">
                        {result.gradePointAverage ?? "—"}
                      </dd>
                    </div>
                  </dl>
                  <details className="min-w-0">
                    <summary className="cursor-pointer text-sm font-medium text-brand-700">
                      View subject details ({result.subjects.length})
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {result.subjects.map((subject) => (
                        <li
                          key={subject.subjectOfferingId}
                          className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600"
                        >
                          <span className="min-w-0 flex-1 break-words">
                            {subject.subjectName} · {statusLabel(subject.status)}
                          </span>
                          <span className="shrink-0">
                            {moneyPercent(subject.percentage)}
                            {subject.grade ? ` · ${subject.grade}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                  {workspace.canRequestCorrection ? (
                    <Button
                      className="w-full"
                      size="sm"
                      variant="outline"
                      onClick={() => openCorrection(result)}
                      disabled={busy || !event.papers.length}
                    >
                      Request correction
                    </Button>
                  ) : null}
                </article>
              ))}
            </div>
            <div className="hidden overflow-hidden rounded-lg border border-slate-200 xl:block">
              <div className="overflow-x-auto">
                <Table className="min-w-[960px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Subjects</TableHead>
                      <TableHead>Overall</TableHead>
                      <TableHead>Grade / GPA</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workspace.results.items.map((result) => (
                      <TableRow key={result.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900">{result.studentName}</div>
                          <div className="mt-1 text-xs text-slate-500">
                            Register no. {result.registrationNumber}
                          </div>
                        </TableCell>
                        <TableCell>
                          <details className="max-w-md">
                            <summary className="cursor-pointer text-sm font-medium text-brand-700">
                              View subjects ({result.subjects.length})
                            </summary>
                            <ul className="mt-2 space-y-1 text-xs text-slate-600">
                              {result.subjects.map((subject) => (
                                <li
                                  key={subject.subjectOfferingId}
                                  className="flex min-w-0 flex-wrap justify-between gap-3"
                                >
                                  <span className="min-w-0 flex-1 break-words">
                                    {subject.subjectName} · {statusLabel(subject.status)}
                                  </span>
                                  <span>
                                    {moneyPercent(subject.percentage)}{" "}
                                    {subject.grade ? `· ${subject.grade}` : ""}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        </TableCell>
                        <TableCell>{moneyPercent(result.percentage)}</TableCell>
                        <TableCell>
                          {result.grade ?? "—"}
                          {result.gradePointAverage == null
                            ? ""
                            : ` · GPA ${result.gradePointAverage}`}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusVariant(result.status)}>
                            {statusLabel(result.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {workspace.canRequestCorrection ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openCorrection(result)}
                              disabled={busy || !event.papers.length}
                            >
                              Request correction
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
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
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold text-slate-900">Post-publication correction cases</h2>
          <div className="divide-y divide-slate-100">
            {workspace.corrections.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium text-slate-900">{item.studentName}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {event.papers.find((paper) => paper.id === item.paperId)?.subjectName ??
                      "Examination paper"}{" "}
                    · {item.reason}
                  </div>
                  {item.decisionReason ? (
                    <div className="mt-1 text-xs text-slate-500">Review: {item.decisionReason}</div>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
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
