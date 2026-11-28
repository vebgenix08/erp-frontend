import { ArrowRight, ClipboardCheck, Filter, RefreshCw } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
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
import { listExaminationEvents } from "../api/examinations.api";
import type { ExaminationEventStatus } from "../model/examinations.types";
import { formatExamDateRange } from "../model/date-format";
import { ExaminationSelect } from "./examination-select";

type ResultEventFilter = "ALL" | "EVALUATION_PENDING" | "RESULTS_APPROVED" | "RESULTS_PUBLISHED";
const resultStatuses: ExaminationEventStatus[] = [
  "EVALUATION_PENDING",
  "RESULTS_APPROVED",
  "RESULTS_PUBLISHED",
];
const statusLabel = (status: string) =>
  status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function ExaminationResultsQueuePage() {
  const { session } = useSession();
  const { selectedCampus, loading: campusLoading } = useSelectedCampus();
  const { selectedAcademicYear, loading: yearLoading } = useSelectedAcademicYear();
  const [events, setEvents] = useState<Awaited<ReturnType<typeof listExaminationEvents>>["items"]>(
    [],
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ResultEventFilter>("EVALUATION_PENDING");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const canRead =
    hasSessionPermission(session, "academics.examination.read") ||
    hasSessionPermission(session, "academics.examination.manage") ||
    hasSessionPermission(session, "academics.marks.approve");

  const load = useCallback(async () => {
    if (!selectedCampus || !selectedAcademicYear || !canRead) {
      setEvents([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listExaminationEvents({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        ...(status === "ALL" ? {} : { status }),
        ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
        page,
        pageSize,
      });
      setEvents(
        status === "ALL"
          ? result.items
          : result.items.filter((event) => resultStatuses.includes(event.status)),
      );
      setTotal(result.total);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load examination results work");
    } finally {
      setLoading(false);
    }
  }, [canRead, deferredSearch, page, pageSize, selectedAcademicYear, selectedCampus, status]);

  useEffect(() => void load(), [load]);
  useEffect(
    () => setPage(1),
    [deferredSearch, status, selectedCampus?.id, selectedAcademicYear?.id],
  );

  if (!canRead)
    return (
      <EmptyState
        title="Results access is not assigned"
        description="Ask your institution administrator to enable examination result review for your role."
      />
    );
  if (campusLoading || yearLoading || (loading && events.length === 0))
    return <LoadingState label="Loading examination result work" />;
  if (error && events.length === 0) return <ErrorState message={error} retry={() => void load()} />;

  return (
    <main
      className="mx-auto w-full min-w-0 max-w-[1500px] space-y-5"
      aria-label="Examination results queue"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Formal examinations
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900">
            <ClipboardCheck size={23} /> Results and approvals
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {selectedCampus?.name ?? "Select a campus"} ·{" "}
            {selectedAcademicYear?.name ?? "Select an academic year"}
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </Button>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}
      {!selectedCampus || !selectedAcademicYear ? (
        <EmptyState
          title="Choose a campus and academic year"
          description="Use the workspace selectors to load the examination results assigned to this scope."
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 p-4">
            <Input
              aria-label="Search examination events"
              className="min-w-64 flex-1"
              placeholder="Search examination name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ExaminationSelect
              aria-label="Filter examination result stage"
              className="min-w-56"
              compact
              icon={<Filter size={15} />}
              menuLabel="Result workflow stage"
              value={status}
              onValueChange={(value) => setStatus(value as ResultEventFilter)}
              options={[
                { value: "EVALUATION_PENDING", label: "Calculation or approval" },
                { value: "RESULTS_APPROVED", label: "Approved for publication" },
                { value: "RESULTS_PUBLISHED", label: "Published results" },
                { value: "ALL", label: "All examination events" },
              ]}
            />
          </div>
          {events.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Examination</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Exam dates</TableHead>
                    <TableHead>Papers</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{event.name}</div>
                        <div className="mt-1 text-xs text-slate-500">
                          {statusLabel(event.eventType)}
                        </div>
                      </TableCell>
                      <TableCell>{statusLabel(event.mode)}</TableCell>
                      <TableCell>{formatExamDateRange(event.startDate, event.endDate)}</TableCell>
                      <TableCell>{event.paperCount}</TableCell>
                      <TableCell>
                        <Badge
                          variant={event.status === "RESULTS_PUBLISHED" ? "success" : "secondary"}
                        >
                          {statusLabel(event.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/examinations/events/${event.id}/results`}>
                            Open results <ArrowRight size={15} />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ServerPagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          ) : (
            <EmptyState
              title="No examination events at this stage"
              description="Try another stage or search. Events appear here after conduct is complete."
            />
          )}
        </section>
      )}
    </main>
  );
}
