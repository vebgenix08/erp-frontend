import { ArrowLeft, ClipboardCheck, RefreshCw, Save, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { useSession } from "../../session/model/session-provider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  getExaminationAttendance,
  getExaminationEvent,
  saveExaminationAttendance,
} from "../api/examinations.api";
import type {
  ExaminationAttendanceStatus,
  ExaminationAttendanceWorkspace,
  ExaminationEvent,
} from "../model/examinations.types";
import { formatExamDate } from "../model/date-format";

type AttendanceDraft = {
  status: ExaminationAttendanceStatus | "";
  lateMinutes: string;
  note: string;
  correctionReason: string;
};

const attendanceOptions: Array<{ value: ExaminationAttendanceStatus; label: string }> = [
  { value: "PRESENT", label: "Present" },
  { value: "ABSENT", label: "Absent" },
  { value: "LATE", label: "Late" },
  { value: "EXEMPT", label: "Exempt" },
  { value: "MALPRACTICE", label: "Malpractice reported" },
  { value: "INTERRUPTED", label: "Exam interrupted" },
];

const statusLabel = (status?: ExaminationAttendanceStatus | null) =>
  attendanceOptions.find((option) => option.value === status)?.label ?? "Not marked";

export function ExaminationAttendancePage() {
  const { eventId = "", paperId = "" } = useParams();
  const { session } = useSession();
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [workspace, setWorkspace] = useState<ExaminationAttendanceWorkspace | null>(null);
  const [drafts, setDrafts] = useState<Record<string, AttendanceDraft>>({});
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    if (!eventId || !paperId) {
      setError("The examination and paper in this link are incomplete.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [eventWorkspace, attendanceWorkspace] = await Promise.all([
        getExaminationEvent(eventId),
        getExaminationAttendance({ eventId, paperId, search, page, pageSize }),
      ]);
      setEvent(eventWorkspace.event);
      setWorkspace(attendanceWorkspace);
      setDrafts((previous) => {
        const next = { ...previous };
        for (const candidate of attendanceWorkspace.candidates.items) {
          const saved = candidate.attendance;
          const current = previous[candidate.id];
          if (!current || !current.status) {
            next[candidate.id] = {
              status: saved?.status ?? "",
              lateMinutes: saved?.lateMinutes == null ? "" : String(saved.lateMinutes),
              note: saved?.note ?? "",
              correctionReason: "",
            };
          }
        }
        return next;
      });
      setRowErrors({});
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load examination attendance.");
    } finally {
      setLoading(false);
    }
  }, [eventId, paperId, page, pageSize, search]);

  useEffect(() => {
    void load();
  }, [load, revision]);

  const paper = useMemo(
    () => event?.papers.find((candidate) => candidate.id === paperId) ?? null,
    [event, paperId],
  );

  const updateDraft = (candidateId: string, patch: Partial<AttendanceDraft>) => {
    setDrafts((current) => ({
      ...current,
      [candidateId]: {
        status: "",
        lateMinutes: "",
        note: "",
        correctionReason: "",
        ...current[candidateId],
        ...patch,
      },
    }));
    setRowErrors((current) => ({ ...current, [candidateId]: "" }));
  };

  const saveRows = async () => {
    if (!workspace?.canMark || !workspace.candidates.items.length) return;
    const candidates = workspace.candidates.items.filter(
      (candidate) => drafts[candidate.id]?.status,
    );
    if (!candidates.length) {
      setNotice("Select an attendance status for at least one candidate.");
      return;
    }
    const validationErrors: Record<string, string> = {};
    for (const candidate of candidates) {
      const draft = drafts[candidate.id]!;
      const lateMinutes = draft.lateMinutes.trim() ? Number(draft.lateMinutes) : undefined;
      if (
        draft.status === "LATE" &&
        (!Number.isInteger(lateMinutes) ||
          lateMinutes! < 1 ||
          lateMinutes! > (paper?.durationMinutes ?? 0))
      ) {
        validationErrors[candidate.id] =
          `Enter late minutes from 1 to ${paper?.durationMinutes ?? 0}.`;
        continue;
      }
      if (["EXEMPT", "MALPRACTICE", "INTERRUPTED"].includes(draft.status) && !draft.note.trim()) {
        validationErrors[candidate.id] = "Add a note for this attendance status.";
        continue;
      }
      const saved = candidate.attendance;
      const changed =
        saved &&
        (draft.status !== saved.status ||
          (lateMinutes ?? null) !== (saved.lateMinutes ?? null) ||
          draft.note.trim() !== (saved.note ?? ""));
      if (changed && !draft.correctionReason.trim()) {
        validationErrors[candidate.id] = "Enter a reason to correct this saved attendance record.";
      }
    }
    if (Object.keys(validationErrors).length) {
      setRowErrors(validationErrors);
      setNotice("Fix the highlighted attendance details before saving.");
      setError(null);
      return;
    }
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const result = await saveExaminationAttendance({
        eventId,
        paperId,
        entries: candidates.map((candidate) => {
          const draft = drafts[candidate.id]!;
          return {
            candidateId: candidate.id,
            status: draft.status as ExaminationAttendanceStatus,
            ...(draft.status === "LATE" && draft.lateMinutes
              ? { lateMinutes: Number(draft.lateMinutes) }
              : {}),
            ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
            ...(draft.correctionReason.trim()
              ? { correctionReason: draft.correctionReason.trim() }
              : {}),
            expectedVersion: candidate.attendance?.version ?? 0,
          };
        }),
      });
      const messages: Record<string, string> = {};
      for (const outcome of result.results) {
        if (!outcome.saved && outcome.message) messages[outcome.candidateId] = outcome.message;
      }
      setRowErrors(messages);
      setNotice(
        `${result.savedCount} row${result.savedCount === 1 ? "" : "s"} saved${result.rejectedCount ? `; ${result.rejectedCount} need${result.rejectedCount === 1 ? "s" : ""} attention` : ""}.`,
      );
      setDrafts((current) => {
        const next = { ...current };
        for (const outcome of result.results) {
          if (outcome.saved && outcome.attendance) {
            next[outcome.candidateId] = {
              status: outcome.attendance.status,
              lateMinutes:
                outcome.attendance.lateMinutes == null
                  ? ""
                  : String(outcome.attendance.lateMinutes),
              note: outcome.attendance.note ?? "",
              correctionReason: "",
            };
          }
        }
        return next;
      });
      setRevision((current) => current + 1);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not save examination attendance.");
    } finally {
      setSaving(false);
    }
  };

  const roleCodes = [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
    .filter(Boolean)
    .map((role) => role!.trim().toUpperCase());
  const attendanceLink = roleCodes.some((role) => ["TENANT_ADMIN", "ADMIN"].includes(role))
    ? "/admin/examinations"
    : "/workspace/formal-examinations";

  if (loading && !workspace) return <LoadingState label="Loading examination attendance…" />;
  if (error && !workspace) return <ErrorState message={error} retry={() => void load()} />;
  if (!workspace || !event || !paper) {
    return <ErrorState message={error ?? "This paper is not part of the selected examination."} />;
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6" aria-label="Examination attendance">
      <Link
        to={attendanceLink}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Examination workspace
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {event.name} · {formatExamDate(paper.examDate)} · {paper.startTime}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900">
            <ClipboardCheck className="text-brand-600" /> Exam attendance
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {paper.subjectName ?? "Examination paper"} · {paper.durationMinutes} minutes · Room and
            seat are shown when assigned.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading || saving}>
            <RefreshCw size={16} /> Refresh
          </Button>
          {workspace.canMark ? (
            <Button onClick={() => void saveRows()} disabled={saving || loading}>
              <Save size={16} /> {saving ? "Saving…" : "Save marked rows"}
            </Button>
          ) : null}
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
      {notice ? (
        <div
          role="status"
          className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800"
        >
          {notice}
        </div>
      ) : null}
      {!workspace.canMark ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Attendance is read-only. It can be recorded only while the exam is in progress by an
          assigned invigilator or examination manager.
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-4" aria-label="Attendance summary">
        <Summary label="Roster" value={workspace.summary.candidateCount} />
        <Summary label="Recorded" value={workspace.summary.recordedCount} />
        <Summary label="Not recorded" value={workspace.summary.pendingCount} />
        <Summary
          label="Present / late"
          value={workspace.summary.counts
            .filter((item) => item.status === "PRESENT" || item.status === "LATE")
            .reduce((sum, item) => sum + item.count, 0)}
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3">
          <div className="relative min-w-56 flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Search exam candidates"
              className="pl-9"
              placeholder="Search name, admission or register no."
              value={searchInput}
              onChange={(value) => setSearchInput(value.target.value)}
            />
          </div>
          <Badge variant={workspace.eventStatus === "IN_PROGRESS" ? "success" : "secondary"}>
            {workspace.eventStatus.replaceAll("_", " ")}
          </Badge>
        </div>
        {workspace.candidates.items.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Register no.</TableHead>
                  <TableHead>Room / seat</TableHead>
                  <TableHead>Attendance</TableHead>
                  <TableHead>Details</TableHead>
                  {workspace.canMark ? <TableHead>Correction reason</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {workspace.candidates.items.map((candidate) => {
                  const draft = drafts[candidate.id] ?? {
                    status: "" as const,
                    lateMinutes: "",
                    note: "",
                    correctionReason: "",
                  };
                  return (
                    <TableRow key={candidate.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{candidate.studentName}</div>
                        <div className="text-xs text-slate-500">
                          {candidate.rollNumber ? `Roll ${candidate.rollNumber} · ` : ""}
                          {candidate.admissionNumber}
                        </div>
                      </TableCell>
                      <TableCell>{candidate.registrationNumber}</TableCell>
                      <TableCell>
                        {candidate.roomCode && candidate.seatLabel
                          ? `${candidate.roomCode} · ${candidate.seatLabel}`
                          : "Not assigned"}
                      </TableCell>
                      <TableCell>
                        {workspace.canMark ? (
                          <select
                            aria-label={`Attendance for ${candidate.studentName}`}
                            className="h-9 min-w-40 rounded-md border border-slate-300 bg-white px-2 text-sm"
                            value={draft.status}
                            onChange={(change) =>
                              updateDraft(candidate.id, {
                                status: change.target.value as AttendanceDraft["status"],
                              })
                            }
                          >
                            <option value="">Not marked</option>
                            {attendanceOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span>{statusLabel(candidate.attendance?.status)}</span>
                        )}
                      </TableCell>
                      <TableCell className="min-w-56">
                        {workspace.canMark && draft.status === "LATE" ? (
                          <Input
                            aria-label={`Late minutes for ${candidate.studentName}`}
                            type="number"
                            min={1}
                            max={paper.durationMinutes}
                            placeholder="Minutes late"
                            value={draft.lateMinutes}
                            onChange={(change) =>
                              updateDraft(candidate.id, { lateMinutes: change.target.value })
                            }
                          />
                        ) : null}
                        {workspace.canMark &&
                        ["EXEMPT", "MALPRACTICE", "INTERRUPTED"].includes(draft.status) ? (
                          <Input
                            aria-label={`Attendance note for ${candidate.studentName}`}
                            placeholder="Required note"
                            value={draft.note}
                            maxLength={1000}
                            onChange={(change) =>
                              updateDraft(candidate.id, { note: change.target.value })
                            }
                          />
                        ) : null}
                        {!workspace.canMark ? (
                          <span>{candidate.attendance?.note ?? "—"}</span>
                        ) : null}
                        {rowErrors[candidate.id] ? (
                          <p className="mt-1 text-xs text-rose-700">{rowErrors[candidate.id]}</p>
                        ) : null}
                      </TableCell>
                      {workspace.canMark ? (
                        <TableCell className="min-w-52">
                          {candidate.attendance ? (
                            <Input
                              aria-label={`Correction reason for ${candidate.studentName}`}
                              placeholder="Required only when correcting"
                              value={draft.correctionReason}
                              maxLength={500}
                              onChange={(change) =>
                                updateDraft(candidate.id, { correctionReason: change.target.value })
                              }
                            />
                          ) : (
                            <span className="text-xs text-slate-400">New entry</span>
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="p-6 text-sm text-slate-600">No active candidates match this search.</p>
        )}
        <ServerPagination
          page={workspace.candidates.page}
          pageSize={workspace.candidates.pageSize}
          total={workspace.candidates.total}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </section>
    </main>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value.toLocaleString("en-IN")}</div>
    </div>
  );
}
