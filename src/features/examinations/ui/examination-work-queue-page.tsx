import { ArrowRight, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import {
  getExaminationEvaluatorQueue,
  getExaminationMarkReviewQueue,
} from "../api/examinations.api";
import type { ExaminationMarkQueuePage } from "../model/examinations.types";
import { formatExamDate } from "../model/date-format";
import { formatClockTime } from "../../../shared/lib/time-format";

const defaultPage: ExaminationMarkQueuePage = {
  items: [],
  page: 1,
  pageSize: 25,
  total: 0,
  totalPages: 1,
};
const readonlyRoleCodes = new Set(["TENANT_ADMIN", "ADMIN", "PRINCIPAL", "VICE_PRINCIPAL"]);
const formatStatus = (status: string) =>
  status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function ExaminationWorkQueuePage() {
  const { session } = useSession();
  const roles = [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
    .filter((role): role is string => Boolean(role))
    .map((role) => role.toUpperCase());
  const canEvaluate = Boolean(
    hasSessionPermission(session, "academics.examination.evaluate") &&
      !roles.some((role) => readonlyRoleCodes.has(role)),
  );
  const canReview = hasSessionPermission(session, "academics.marks.approve");
  const [evaluationPage, setEvaluationPage] = useState(1);
  const [evaluationPageSize, setEvaluationPageSize] = useState(25);
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewPageSize, setReviewPageSize] = useState(25);
  const [evaluation, setEvaluation] = useState<ExaminationMarkQueuePage>(defaultPage);
  const [review, setReview] = useState<ExaminationMarkQueuePage>(defaultPage);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [evaluatorQueue, reviewerQueue] = await Promise.all([
        canEvaluate
          ? getExaminationEvaluatorQueue({ page: evaluationPage, pageSize: evaluationPageSize })
          : Promise.resolve(defaultPage),
        canReview
          ? getExaminationMarkReviewQueue({ page: reviewPage, pageSize: reviewPageSize })
          : Promise.resolve(defaultPage),
      ]);
      setEvaluation(evaluatorQueue);
      setReview(reviewerQueue);
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Could not load formal examination work queues.",
      );
    } finally {
      setLoading(false);
    }
  }, [canEvaluate, canReview, evaluationPage, evaluationPageSize, reviewPage, reviewPageSize]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  if (loading && evaluation.total === 0 && review.total === 0)
    return <LoadingState label="Loading examination work queues…" />;
  if (error && evaluation.total === 0 && review.total === 0)
    return <ErrorState message={error} retry={() => setRefreshKey((value) => value + 1)} />;

  return (
    <main
      className="mx-auto max-w-[1500px] space-y-4 p-4 lg:space-y-6 lg:p-6"
      aria-label="Formal examination work queues"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 max-lg:!px-0">
        <h1 className="text-2xl font-bold text-slate-900">Exam work queue</h1>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>a]:grow max-sm:[&>a]:min-h-11">
          {hasSessionPermission(session, "academics.examination.read") || canReview ? (
            <Button asChild variant="outline">
              <Link to="/examinations/results">Results and approvals</Link>
            </Button>
          ) : null}
          <Button
            variant="outline"
            className="min-w-11 max-sm:px-3"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden />
            <span className="max-sm:sr-only">Refresh</span>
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
      {!canEvaluate && !canReview ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Your role has no formal examination evaluation or marks review assignment.
        </div>
      ) : null}
      {canEvaluate ? (
        <QueueSection
          title="Papers assigned to me"
          queue={evaluation}
          page={evaluationPage}
          onPage={setEvaluationPage}
          onPageSize={(size) => {
            setEvaluationPageSize(size);
            setEvaluationPage(1);
          }}
          action="Open marks register"
        />
      ) : null}
      {canReview ? (
        <QueueSection
          title="Marks submitted for review"
          description="Reviewers cannot change the evaluator’s marks. Approve the sheet or return it with a correction reason."
          queue={review}
          page={reviewPage}
          onPage={setReviewPage}
          onPageSize={(size) => {
            setReviewPageSize(size);
            setReviewPage(1);
          }}
          action="Review marks"
          review
        />
      ) : null}
    </main>
  );
}

function QueueSection({
  title,
  description,
  queue,
  page,
  onPage,
  onPageSize,
  action,
  review = false,
}: {
  title: string;
  description?: string;
  queue: ExaminationMarkQueuePage;
  page: number;
  onPage: (page: number) => void;
  onPageSize: (pageSize: number) => void;
  action: string;
  review?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {queue.items.length ? (
        <div className="overflow-x-auto">
          <Table className="teacher-records">
            <TableHeader>
              <TableRow>
                <TableHead>Examination / paper</TableHead>
                <TableHead>Exam date</TableHead>
                <TableHead>Marks progress</TableHead>
                <TableHead>Sheet state</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.items.map((item) => (
                <TableRow key={`${item.eventId}-${item.paperId}`}>
                  <TableCell data-label="Paper">
                    <div className="font-medium text-slate-900">{item.eventName}</div>
                    <div className="text-xs text-slate-600">
                      {[item.className, item.sectionName].filter(Boolean).join(" · ") ||
                        "Class and section not set"}
                    </div>
                    <div className="text-xs text-slate-600">
                      {item.subjectName} · maximum {item.paperMaximumMarks}
                    </div>
                  </TableCell>
                  <TableCell data-label="Date">
                    <div>{formatExamDate(item.examDate)}</div>
                    <div className="text-xs text-slate-500">{formatClockTime(item.startTime)}</div>
                  </TableCell>
                  <TableCell data-label="Progress">
                    <div>
                      {item.enteredCount} of {item.candidateCount} statuses entered
                    </div>
                    <div className="text-xs text-slate-500">{item.missingCount} remaining</div>
                  </TableCell>
                  <TableCell data-label="Status">
                    <Badge
                      variant={
                        item.sheetStatus === "APPROVED"
                          ? "success"
                          : item.sheetStatus === "RETURNED"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {formatStatus(item.sheetStatus)}
                    </Badge>
                    <div className="mt-1 text-xs text-slate-500">
                      {formatStatus(item.eventStatus)}
                    </div>
                  </TableCell>
                  <TableCell
                    data-label="Action"
                    className="text-right max-sm:[&>a]:min-h-11 max-sm:[&>a]:h-auto max-sm:[&>a]:whitespace-normal max-sm:[&>a]:text-left"
                  >
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to={`/examinations/events/${item.eventId}/papers/${item.paperId}/marks`}
                      >
                        {action} <ArrowRight size={14} />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="p-8 text-center">
          <Search className="mx-auto text-slate-400" size={20} />
          <p className="mt-2 text-sm font-medium text-slate-700">
            {review ? "No marks sheets are waiting for review." : "No papers are assigned to you."}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {review
              ? "Submitted sheets will appear here for authorized reviewers."
              : "New assignments will appear here."}
          </p>
        </div>
      )}
      {queue.total > 0 && (
        <ServerPagination
          page={queue.page || page}
          pageSize={queue.pageSize || 25}
          total={queue.total}
          onPageChange={onPage}
          onPageSizeChange={onPageSize}
        />
      )}
    </section>
  );
}
