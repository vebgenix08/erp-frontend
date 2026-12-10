import {
  ArrowLeft,
  CheckCircle2,
  Download,
  RefreshCw,
  Save,
  Search,
  Send,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { useUnsavedChanges } from "../../../shared/navigation/unsaved-changes";
import { useSession } from "../../session/model/session-provider";
import { formatClockTime } from "../../../shared/lib/time-format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  getExaminationEvent,
  getExaminationMarks,
  reviewExaminationMarkSheet,
  saveExaminationMarks,
  submitExaminationMarkSheet,
} from "../api/examinations.api";
import type {
  ExaminationEvent,
  ExaminationMarkStatus,
  ExaminationMarksWorkspace,
  SaveExaminationMarksInput,
} from "../model/examinations.types";
import { formatExamDate } from "../model/date-format";
import { getExaminationWorkspaceHomePath } from "../model/examination-navigation";
import { ExaminationSelect } from "./examination-select";

type MarkDraft = {
  status: ExaminationMarkStatus | "";
  score: string;
  note: string;
  reason: string;
};
type MarkCandidate = ExaminationMarksWorkspace["candidates"]["items"][number];
type ImportRow = {
  rowNumber: number;
  candidateId: string;
  candidateName: string;
  status: ExaminationMarkStatus;
  score?: number;
  note?: string;
  correctionReason?: string;
  expectedVersion: number;
  error?: string;
};

const statusOptions: Array<{ value: ExaminationMarkStatus; label: string }> = [
  { value: "RECORDED", label: "Recorded" },
  { value: "ABSENT", label: "Absent" },
  { value: "EXEMPT", label: "Exempt" },
  { value: "WITHHELD", label: "Withheld" },
];
const statusLabel = (status?: ExaminationMarkStatus | null) =>
  statusOptions.find((option) => option.value === status)?.label ?? "Not recorded";
const readableStatus = (status: string) =>
  status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const attendanceCompatible = (attendance: string, status: ExaminationMarkStatus) => {
  if (attendance === "ABSENT") return status === "ABSENT";
  if (attendance === "EXEMPT") return status === "EXEMPT";
  if (["MALPRACTICE", "INTERRUPTED"].includes(attendance)) return status === "WITHHELD";
  return ["PRESENT", "LATE"].includes(attendance) && status !== "ABSENT";
};
const asText = (value: unknown) => (value == null ? "" : String(value).trim());
const rowDraft = (candidate: MarkCandidate): MarkDraft => ({
  status: candidate.mark?.status ?? "",
  score: candidate.mark?.score == null ? "" : String(candidate.mark.score),
  note: candidate.mark?.note ?? "",
  reason: "",
});

export function ExaminationMarksPage() {
  const { eventId = "", paperId = "" } = useParams();
  const { session } = useSession();
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [workspace, setWorkspace] = useState<ExaminationMarksWorkspace | null>(null);
  const [drafts, setDrafts] = useState<Record<string, MarkDraft>>({});
  const dirtyCandidateIds = useRef(new Set<string>());
  const [dirtyCandidateCount, setDirtyCandidateCount] = useState(0);
  useUnsavedChanges(`examination-marks-${eventId}-${paperId}`, dirtyCandidateCount > 0);
  const [allCandidates, setAllCandidates] = useState<MarkCandidate[] | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importRecoveryWarning, setImportRecoveryWarning] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [previewRows, setPreviewRows] = useState<ImportRow[] | null>(null);
  const [reviewReason, setReviewReason] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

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
      return false;
    }
    setLoading(true);
    setError(null);
    try {
      const [eventWorkspace, marksWorkspace] = await Promise.all([
        getExaminationEvent(eventId),
        getExaminationMarks({ eventId, paperId, search, page, pageSize }),
      ]);
      setEvent(eventWorkspace.event);
      setWorkspace(marksWorkspace);
      setDrafts((previous) => {
        const next = { ...previous };
        for (const candidate of marksWorkspace.candidates.items) {
          if (!dirtyCandidateIds.current.has(candidate.id))
            next[candidate.id] = rowDraft(candidate);
        }
        return next;
      });
      setRowErrors({});
      return true;
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load examination marks.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [eventId, page, pageSize, paperId, search]);

  useEffect(() => {
    void load();
  }, [load, revision]);

  const paper = useMemo(
    () => event?.papers.find((candidate) => candidate.id === paperId) ?? null,
    [event, paperId],
  );
  const backPath = getExaminationWorkspaceHomePath(session);
  const updateDraft = (candidate: MarkCandidate, patch: Partial<MarkDraft>) => {
    const baseline = rowDraft(candidate);
    const nextDraft = { ...baseline, ...drafts[candidate.id], ...patch };
    const changed =
      nextDraft.status !== baseline.status ||
      nextDraft.score !== baseline.score ||
      nextDraft.note !== baseline.note;
    if (changed) dirtyCandidateIds.current.add(candidate.id);
    else dirtyCandidateIds.current.delete(candidate.id);
    setDirtyCandidateCount(dirtyCandidateIds.current.size);
    setDrafts((current) => ({ ...current, [candidate.id]: nextDraft }));
    setRowErrors((current) => ({ ...current, [candidate.id]: "" }));
  };

  const refreshFromServer = () => {
    const discardedDrafts = dirtyCandidateIds.current.size > 0;
    dirtyCandidateIds.current.clear();
    setDirtyCandidateCount(0);
    setDrafts({});
    setAllCandidates(null);
    setRowErrors({});
    setNotice(discardedDrafts ? "Reloaded saved marks; unsaved changes were discarded." : null);
    setRevision((current) => current + 1);
  };

  const loadAllCandidates = async () => {
    if (allCandidates) return allCandidates;
    const first = await getExaminationMarks({ eventId, paperId, page: 1, pageSize: 100 });
    if (first.summary.candidateCount > 10_000)
      throw new Error(
        "This paper has over 10,000 candidates. Use the paged marks register; bulk workbooks are capped to protect the browser.",
      );
    const rows = [...first.candidates.items];
    for (let nextPage = 2; nextPage <= first.candidates.totalPages; nextPage += 1) {
      const next = await getExaminationMarks({ eventId, paperId, page: nextPage, pageSize: 100 });
      if (next.summary.candidateCount !== first.summary.candidateCount)
        throw new Error(
          "The frozen candidate roster changed while the workbook was loading. Refresh and try again.",
        );
      rows.push(...next.candidates.items);
    }
    if (rows.length !== first.summary.candidateCount)
      throw new Error("The full frozen roster did not load. Refresh and try again.");
    setAllCandidates(rows);
    return rows;
  };

  const downloadTemplate = async () => {
    setBusy(true);
    setError(null);
    try {
      const rows = await loadAllCandidates();
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Vebgenix Educational ERP";
      workbook.subject = "Examination marks entry";
      const sheet = workbook.addWorksheet("Marks");
      sheet.columns = [
        { header: "Candidate ID", key: "candidateId", width: 42 },
        { header: "Student name", key: "studentName", width: 28 },
        { header: "Register number", key: "registrationNumber", width: 24 },
        { header: "Attendance status", key: "attendanceStatus", width: 22 },
        { header: "Marks status", key: "status", width: 18 },
        { header: "Marks", key: "score", width: 14 },
        { header: "Note", key: "note", width: 32 },
        { header: "Correction reason", key: "correctionReason", width: 34 },
      ];
      sheet.addRows(
        rows.map((candidate) => ({
          candidateId: candidate.id,
          studentName: candidate.studentName,
          registrationNumber: candidate.registrationNumber,
          attendanceStatus: candidate.attendanceStatus,
          status: candidate.mark?.status ?? "",
          score: candidate.mark?.score ?? "",
          note: candidate.mark?.note ?? "",
          correctionReason: "",
        })),
      );
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
      sheet.autoFilter = "A1:H1";
      const guide = workbook.addWorksheet("Instructions");
      guide.addRows([
        ["Examination marks workbook"],
        ["Keep Candidate ID unchanged. It links the row to the frozen examination roster."],
        ["Enter Marks status as RECORDED, ABSENT, EXEMPT, or WITHHELD."],
        ["A blank mark is not zero. Enter 0 explicitly for a recorded zero."],
        ["ABSENT, EXEMPT and WITHHELD must match exam attendance. EXEMPT/WITHHELD need a note."],
        ["Use Correction reason when changing a mark that is already saved."],
        ["Only valid rows are sent after you review the import preview."],
      ]);
      guide.getColumn(1).width = 105;
      const buffer = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${(event?.name ?? "examination").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${(paper?.subjectName ?? "paper").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-marks.xlsx`;
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice(
        `Downloaded the marks workbook with ${rows.length.toLocaleString("en-IN")} roster rows.`,
      );
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not create the marks workbook.");
    } finally {
      setBusy(false);
    }
  };

  const previewWorkbook = async (file: File) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const candidates = await loadAllCandidates();
      const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.getWorksheet("Marks") ?? workbook.worksheets[0];
      if (!sheet) throw new Error("The workbook has no worksheet.");
      const columns = new Map<string, number>();
      sheet
        .getRow(1)
        .eachCell((cell, column) => columns.set(cell.text.trim().toLowerCase(), column));
      const candidateColumn = columns.get("candidate id");
      const statusColumn = columns.get("marks status");
      const scoreColumn = columns.get("marks");
      const noteColumn = columns.get("note");
      const reasonColumn = columns.get("correction reason");
      if (!candidateColumn || !statusColumn || !scoreColumn)
        throw new Error(
          "Required columns are Candidate ID, Marks status, and Marks. Download a fresh template if the workbook was rearranged.",
        );
      const seen = new Set<string>();
      const parsed: ImportRow[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const candidateId = asText(row.getCell(candidateColumn).value);
        const rawStatus = asText(row.getCell(statusColumn).value).toUpperCase();
        const rawScore = row.getCell(scoreColumn).value;
        const note = noteColumn ? asText(row.getCell(noteColumn).value) : "";
        const correctionReason = reasonColumn ? asText(row.getCell(reasonColumn).value) : "";
        if (!candidateId && !rawStatus && asText(rawScore) === "" && !note && !correctionReason)
          return;
        const candidate = byId.get(candidateId);
        let errorMessage = "";
        if (!candidate) errorMessage = "Candidate ID is not in this frozen roster.";
        else if (seen.has(candidateId))
          errorMessage = "Candidate ID appears more than once in the workbook.";
        else if (!statusOptions.some((option) => option.value === rawStatus))
          errorMessage = "Choose RECORDED, ABSENT, EXEMPT, or WITHHELD.";
        let score: number | undefined;
        if (!errorMessage && rawStatus === "RECORDED") {
          score = Number(rawScore);
          if (
            rawScore === null ||
            rawScore === undefined ||
            asText(rawScore) === "" ||
            !Number.isFinite(score)
          )
            errorMessage = "Recorded marks need a numeric score; enter 0 when zero is intended.";
          else if (score < 0 || score > (workspace?.paperMaximumMarks ?? 0))
            errorMessage = `Marks must be from 0 to ${workspace?.paperMaximumMarks ?? 0}.`;
          else if (Number(score.toFixed(workspace?.decimalPlaces ?? 0)) !== score)
            errorMessage = `Marks allow at most ${workspace?.decimalPlaces ?? 0} decimal places.`;
        } else if (!errorMessage && asText(rawScore) !== "") {
          errorMessage = "Only RECORDED rows may contain numeric marks.";
        }
        if (
          !errorMessage &&
          candidate &&
          !attendanceCompatible(candidate.attendanceStatus, rawStatus as ExaminationMarkStatus)
        )
          errorMessage = `Marks status conflicts with attendance (${candidate.attendanceStatus.toLowerCase()}).`;
        if (!errorMessage && ["EXEMPT", "WITHHELD"].includes(rawStatus) && !note)
          errorMessage = "Add a note for EXEMPT or WITHHELD.";
        const existing = candidate?.mark;
        const changed =
          existing &&
          (existing.status !== rawStatus ||
            existing.score !== score ||
            (existing.note ?? "") !== note);
        if (!errorMessage && changed && !correctionReason)
          errorMessage = "Add a correction reason before changing a saved mark.";
        if (candidateId) seen.add(candidateId);
        if (candidate)
          parsed.push({
            rowNumber,
            candidateId,
            candidateName: candidate.studentName,
            status: rawStatus as ExaminationMarkStatus,
            ...(score === undefined ? {} : { score }),
            ...(note ? { note } : {}),
            ...(correctionReason ? { correctionReason } : {}),
            expectedVersion: candidate.mark?.version ?? 0,
            ...(errorMessage ? { error: errorMessage } : {}),
          });
        else
          parsed.push({
            rowNumber,
            candidateId,
            candidateName: "Unknown candidate",
            status: rawStatus as ExaminationMarkStatus,
            expectedVersion: 0,
            error: errorMessage,
          });
      });
      if (!parsed.length) throw new Error("No mark rows were found in the workbook.");
      setPreviewRows(parsed);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not read the marks workbook.");
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = "";
    }
  };

  const confirmImport = async () => {
    if (!previewRows?.length || previewRows.some((row) => row.error) || !workspace?.canEdit) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      let saved = 0;
      let rejected = 0;
      const errors: Record<string, string> = {};
      for (let index = 0; index < previewRows.length; index += 100) {
        const chunk = previewRows.slice(index, index + 100);
        const input: SaveExaminationMarksInput = {
          eventId,
          paperId,
          source: "XLSX",
          entries: chunk.map((row) => ({
            candidateId: row.candidateId,
            status: row.status,
            ...(row.score === undefined ? {} : { score: row.score }),
            ...(row.note ? { note: row.note } : {}),
            ...(row.correctionReason ? { correctionReason: row.correctionReason } : {}),
            expectedVersion: row.expectedVersion,
          })),
        };
        let result: Awaited<ReturnType<typeof saveExaminationMarks>>;
        try {
          result = await saveExaminationMarks(input);
        } catch (value) {
          setPreviewRows(null);
          setAllCandidates(null);
          setRowErrors({});
          const refreshed = await load();
          const failure = value instanceof Error ? ` ${value.message}` : "";
          setImportRecoveryWarning(
            `Excel import stopped after ${saved} rows were confirmed saved. The last batch may also have reached the server. ${refreshed ? "The marks register has been refreshed; review its progress before re-uploading." : "Refresh the marks register before retrying."} Version checks prevent overwriting newer marks.${failure}`,
          );
          return;
        }
        saved += result.savedCount;
        rejected += result.rejectedCount;
        for (const outcome of result.results) {
          if (outcome.saved) dirtyCandidateIds.current.delete(outcome.candidateId);
          if (!outcome.saved && outcome.message) errors[outcome.candidateId] = outcome.message;
        }
      }
      setDirtyCandidateCount(dirtyCandidateIds.current.size);
      setRowErrors(errors);
      setNotice(
        `Excel import saved ${saved} row${saved === 1 ? "" : "s"}${rejected ? `; ${rejected} need correction` : ""}.`,
      );
      setImportRecoveryWarning(null);
      setPreviewRows(null);
      setAllCandidates(null);
      setRevision((current) => current + 1);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not import marks.");
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!workspace?.canEdit) return;
    const changedRows = workspace.candidates.items.filter((candidate) => {
      const draft = drafts[candidate.id] ?? rowDraft(candidate);
      return (
        draft.status &&
        (draft.status !== (candidate.mark?.status ?? "") ||
          draft.score !== (candidate.mark?.score == null ? "" : String(candidate.mark.score)) ||
          draft.note !== (candidate.mark?.note ?? ""))
      );
    });
    if (!changedRows.length) {
      for (const candidate of workspace.candidates.items)
        dirtyCandidateIds.current.delete(candidate.id);
      setDirtyCandidateCount(dirtyCandidateIds.current.size);
      setNotice("There are no changed marks on this page to save.");
      return;
    }
    const validationErrors = Object.fromEntries(
      changedRows.flatMap((candidate) => {
        const draft = drafts[candidate.id] ?? rowDraft(candidate);
        const messages: string[] = [];
        if (draft.status && !attendanceCompatible(candidate.attendanceStatus, draft.status))
          messages.push(
            `Mark status must match examination attendance (${readableStatus(candidate.attendanceStatus)}).`,
          );
        if (draft.status === "RECORDED") {
          const score = Number(draft.score);
          if (draft.score.trim() === "" || !Number.isFinite(score))
            messages.push("Enter a numeric mark; enter 0 when zero is intended.");
          else if (score < 0 || score > workspace.paperMaximumMarks)
            messages.push(`Marks must be from 0 to ${workspace.paperMaximumMarks}.`);
          else if (Number(score.toFixed(workspace.decimalPlaces)) !== score)
            messages.push(`Marks allow at most ${workspace.decimalPlaces} decimal places.`);
        }
        if (["EXEMPT", "WITHHELD"].includes(draft.status) && !draft.note.trim())
          messages.push("Add a note for exempt or withheld marks.");
        const changed =
          draft.status !== (candidate.mark?.status ?? "") ||
          draft.score !== (candidate.mark?.score == null ? "" : String(candidate.mark.score)) ||
          draft.note !== (candidate.mark?.note ?? "");
        if (candidate.mark && changed && !draft.reason.trim())
          messages.push("Add a correction reason before changing saved marks.");
        return messages.length ? [[candidate.id, messages.join(" ")]] : [];
      }),
    );
    if (Object.keys(validationErrors).length) {
      setRowErrors(validationErrors);
      setError("Correct the highlighted mark entries before saving.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await saveExaminationMarks({
        eventId,
        paperId,
        entries: changedRows.map((candidate) => {
          const draft = drafts[candidate.id]!;
          return {
            candidateId: candidate.id,
            status: draft.status as ExaminationMarkStatus,
            ...(draft.status === "RECORDED" && draft.score !== ""
              ? { score: Number(draft.score) }
              : {}),
            ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
            ...(draft.reason.trim() ? { correctionReason: draft.reason.trim() } : {}),
            expectedVersion: candidate.mark?.version ?? 0,
          };
        }),
      });
      const errors: Record<string, string> = {};
      for (const outcome of result.results)
        if (outcome.saved) dirtyCandidateIds.current.delete(outcome.candidateId);
        else if (outcome.message) errors[outcome.candidateId] = outcome.message;
      setDirtyCandidateCount(dirtyCandidateIds.current.size);
      setRowErrors(errors);
      setNotice(
        `${result.savedCount} mark${result.savedCount === 1 ? "" : "s"} saved${result.rejectedCount ? `; ${result.rejectedCount} need correction` : ""}.`,
      );
      setAllCandidates(null);
      setRevision((current) => current + 1);
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Could not save marks. Review the highlighted rows and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitSheet = async () => {
    if (!workspace?.canSubmit || !workspace.sheet) return;
    setBusy(true);
    setError(null);
    try {
      await submitExaminationMarkSheet({
        eventId,
        paperId,
        expectedVersion: workspace.sheet.version,
      });
      setNotice(
        "Marks sheet submitted for moderation. The evaluator can no longer edit it until it is returned.",
      );
      setRevision((current) => current + 1);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not submit marks.");
    } finally {
      setBusy(false);
    }
  };

  const reviewSheet = async (action: "APPROVE" | "RETURN") => {
    if (!workspace?.canReview || !workspace.sheet) return;
    if (action === "RETURN" && !reviewReason.trim()) {
      setError("Add a reason before returning the marks sheet.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await reviewExaminationMarkSheet({
        eventId,
        paperId,
        action,
        ...(reviewReason.trim() ? { reason: reviewReason.trim() } : {}),
        expectedVersion: workspace.sheet.version,
      });
      setNotice(
        action === "APPROVE"
          ? "Marks sheet approved."
          : "Marks sheet returned to the evaluator with your reason.",
      );
      setReviewReason("");
      setRevision((current) => current + 1);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not review marks.");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !workspace) return <LoadingState label="Loading examination marks…" />;
  if (error && !workspace) return <ErrorState message={error} retry={() => void load()} />;
  if (!workspace || !event || !paper)
    return <ErrorState message={error ?? "This paper is unavailable."} />;
  const statusLabelForSheet = workspace.sheet?.status
    ? readableStatus(workspace.sheet.status)
    : "No marks sheet";

  return (
    <main
      className="mx-auto w-full max-w-[1480px] min-w-0 space-y-5"
      aria-label="Examination marks"
    >
      <Link
        to={backPath}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Examination workspace
      </Link>
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="max-w-3xl break-words text-sm font-medium text-slate-700">{event.name}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Examination marks
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            {paper.className || paper.sectionName ? (
              <span className="font-medium text-slate-700">
                {[paper.className, paper.sectionName].filter(Boolean).join(" · ")}
              </span>
            ) : null}
            {paper.className || paper.sectionName ? <span aria-hidden="true">·</span> : null}
            <span className="font-medium text-slate-700">
              {paper.subjectName ?? "Examination paper"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {formatExamDate(paper.examDate)} · {formatClockTime(paper.startTime)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Maximum {workspace.paperMaximumMarks}; pass mark {workspace.passingMarks}
            </span>
          </div>
        </div>
        <Button
          className="shrink-0"
          variant="outline"
          onClick={refreshFromServer}
          disabled={loading || busy}
        >
          <RefreshCw size={16} /> Refresh
        </Button>
      </header>
      <input
        ref={importRef}
        className="hidden"
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        aria-label="Import examination marks workbook"
        onChange={(change) => {
          const file = change.target.files?.[0];
          if (file) void previewWorkbook(file);
        }}
      />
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
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      ) : null}
      {importRecoveryWarning ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <span>{importRecoveryWarning}</span>
          <button
            type="button"
            className="shrink-0 font-semibold underline underline-offset-2"
            onClick={() => setImportRecoveryWarning(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}
      {dirtyCandidateCount > 0 ? (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          {dirtyCandidateCount} unsaved mark change{dirtyCandidateCount === 1 ? "" : "s"}. Save them
          before submitting for review.
        </div>
      ) : null}
      <section
        className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5"
        aria-label="Marks progress"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Marks progress</h2>
              <span className="text-sm tabular-nums text-slate-600">
                {workspace.summary.enteredCount} of {workspace.summary.candidateCount} entered
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Marks entered"
              aria-valuemin={0}
              aria-valuemax={Math.max(1, workspace.summary.candidateCount)}
              aria-valuenow={workspace.summary.enteredCount}
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width]"
                style={{
                  width: `${workspace.summary.candidateCount ? Math.min(100, (workspace.summary.enteredCount / workspace.summary.candidateCount) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 md:border-l md:border-t-0 md:pl-5 md:pt-0">
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Roster
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-900">
                {workspace.summary.candidateCount.toLocaleString("en-IN")}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Missing
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-900">
                {workspace.summary.missingCount.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Sheet
              </span>
              <Badge variant={workspace.sheet?.status === "APPROVED" ? "success" : "secondary"}>
                {statusLabelForSheet}
              </Badge>
            </div>
          </div>
        </div>
      </section>
      {workspace.canEdit || workspace.canReview ? (
        <section
          className="rounded-xl border border-slate-200 bg-white p-4 sm:px-5"
          aria-label="Marks workflow actions"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Mark sheet workflow</h2>
              <p className="mt-1 text-xs text-slate-500">
                {workspace.canEdit
                  ? "Save entries before sending the sheet for review."
                  : "Review the submitted sheet and approve it or return it with a reason."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {workspace.canEdit ? (
                <>
                  <Button variant="outline" onClick={() => void downloadTemplate()} disabled={busy}>
                    <Download size={16} /> Excel template
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => importRef.current?.click()}
                    disabled={busy}
                  >
                    <Upload size={16} /> Import Excel
                  </Button>
                  <Button variant="outline" onClick={() => void saveDraft()} disabled={busy}>
                    <Save size={16} /> Save marks
                  </Button>
                  <Button
                    onClick={() => void submitSheet()}
                    disabled={busy || !workspace.canSubmit || dirtyCandidateCount > 0}
                    title={
                      dirtyCandidateCount > 0
                        ? "Save or refresh your unsaved marks before submitting."
                        : undefined
                    }
                  >
                    <Send size={16} /> Submit for review
                  </Button>
                </>
              ) : null}
              {workspace.canReview ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => void reviewSheet("RETURN")}
                    disabled={busy || !reviewReason.trim()}
                  >
                    Return for correction
                  </Button>
                  <Button onClick={() => void reviewSheet("APPROVE")} disabled={busy}>
                    <CheckCircle2 size={16} /> Approve marks
                  </Button>
                </>
              ) : null}
            </div>
          </div>
          {workspace.canReview ? (
            <div className="mt-4 max-w-2xl border-t border-slate-100 pt-4">
              <Label htmlFor="review-reason">Review note</Label>
              <p className="mt-1 text-xs text-slate-500">Required only when returning the sheet.</p>
              <Input
                id="review-reason"
                className="mt-2"
                value={reviewReason}
                maxLength={500}
                onChange={(change) => setReviewReason(change.target.value)}
                placeholder="Explain what the evaluator must correct"
              />
            </div>
          ) : null}
        </section>
      ) : null}
      {!workspace.canEdit && !workspace.canReview ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
          <Badge variant="secondary">Read-only</Badge>
          <span>
            Marks are read-only for this role. An assigned evaluator can edit; an authorized
            reviewer moderates the sheet.
          </span>
        </div>
      ) : null}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Candidate marks</h2>
            <p className="mt-1 text-xs text-slate-500">
              {workspace.candidates.total.toLocaleString("en-IN")} candidates ·{" "}
              {paper.subjectName ?? "Examination paper"}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:w-[min(100%,26rem)]">
            <label htmlFor="candidate-search" className="text-xs font-medium text-slate-600">
              Find a candidate
            </label>
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                id="candidate-search"
                aria-label="Search examination candidates"
                className="pl-9"
                placeholder="Name or roll number"
                value={searchInput}
                onChange={(change) => setSearchInput(change.target.value)}
              />
            </div>
          </div>
        </div>
        {workspace.candidates.items.length ? (
          <div className="overflow-x-auto">
            <Table className="min-w-[820px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-48">Candidate</TableHead>
                  <TableHead className="w-36">Attendance</TableHead>
                  <TableHead className="w-44">Mark status</TableHead>
                  <TableHead className="w-36">Score / {workspace.paperMaximumMarks}</TableHead>
                  <TableHead className="min-w-64">Notes and corrections</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workspace.candidates.items.map((candidate) => {
                  const draft = drafts[candidate.id] ?? rowDraft(candidate);
                  const editing = workspace.canEdit;
                  return (
                    <TableRow key={candidate.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{candidate.studentName}</div>
                        <div className="text-xs text-slate-500">
                          {candidate.rollNumber ? `Roll no. ${candidate.rollNumber}` : ""}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            candidate.attendanceStatus === "PRESENT" ||
                            candidate.attendanceStatus === "LATE"
                              ? "success"
                              : candidate.attendanceStatus === "ABSENT"
                                ? "warning"
                                : "secondary"
                          }
                        >
                          {readableStatus(candidate.attendanceStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {editing ? (
                          <ExaminationSelect
                            aria-label={`Marks status for ${candidate.studentName}`}
                            className="min-w-36"
                            compact
                            menuLabel="Marks status"
                            placeholder="Not recorded"
                            value={draft.status}
                            onValueChange={(value) =>
                              updateDraft(candidate, {
                                status: value as MarkDraft["status"],
                              })
                            }
                            options={[{ value: "", label: "Not recorded" }, ...statusOptions]}
                          />
                        ) : (
                          <span>{statusLabel(candidate.mark?.status)}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editing && draft.status === "RECORDED" ? (
                          <div className="flex items-center gap-2">
                            <Input
                              aria-label={`Marks for ${candidate.studentName}`}
                              type="number"
                              min={0}
                              max={workspace.paperMaximumMarks}
                              step={
                                workspace.decimalPlaces
                                  ? `0.${"0".repeat(workspace.decimalPlaces - 1)}1`
                                  : 1
                              }
                              className="w-24 tabular-nums"
                              value={draft.score}
                              onChange={(change) =>
                                updateDraft(candidate, { score: change.target.value })
                              }
                              placeholder="Marks"
                            />
                            <span className="text-xs text-slate-500">
                              / {workspace.paperMaximumMarks}
                            </span>
                          </div>
                        ) : candidate.mark?.score == null ? (
                          "—"
                        ) : (
                          candidate.mark.score
                        )}
                      </TableCell>
                      <TableCell className="min-w-64 space-y-2">
                        {editing && ["EXEMPT", "WITHHELD"].includes(draft.status) ? (
                          <div>
                            <label className="sr-only" htmlFor={`mark-note-${candidate.id}`}>
                              Marks note for {candidate.studentName}
                            </label>
                            <Input
                              id={`mark-note-${candidate.id}`}
                              aria-label={`Marks note for ${candidate.studentName}`}
                              value={draft.note}
                              maxLength={1000}
                              placeholder="Note required for this status"
                              onChange={(change) =>
                                updateDraft(candidate, { note: change.target.value })
                              }
                            />
                          </div>
                        ) : (
                          <span className="text-sm text-slate-600">
                            {candidate.mark?.note || "—"}
                          </span>
                        )}
                        {editing && candidate.mark ? (
                          <div>
                            <label
                              className="sr-only"
                              htmlFor={`correction-reason-${candidate.id}`}
                            >
                              Correction reason for {candidate.studentName}
                            </label>
                            <Input
                              id={`correction-reason-${candidate.id}`}
                              aria-label={`Correction reason for ${candidate.studentName}`}
                              value={draft.reason}
                              maxLength={500}
                              placeholder="Reason needed to change saved marks"
                              onChange={(change) =>
                                updateDraft(candidate, { reason: change.target.value })
                              }
                            />
                          </div>
                        ) : null}
                        {rowErrors[candidate.id] ? (
                          <p className="text-xs text-rose-700">{rowErrors[candidate.id]}</p>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">No candidates found</p>
            <p className="mt-1 text-sm text-slate-500">Try a different name or roll number.</p>
          </div>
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
      <Modal
        open={Boolean(previewRows)}
        title="Review marks import"
        description="The workbook has not been saved. Correct invalid rows, then confirm the valid preview."
        onClose={() => setPreviewRows(null)}
      >
        {previewRows ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {previewRows.length} workbook rows · {previewRows.filter((row) => !row.error).length}{" "}
              valid · {previewRows.filter((row) => row.error).length} errors. Any error blocks this
              import so you can correct the workbook first.
            </p>
            <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Excel row</TableHead>
                    <TableHead>Candidate</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Validation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((row) => (
                    <TableRow key={`${row.rowNumber}-${row.candidateId}`}>
                      <TableCell>{row.rowNumber}</TableCell>
                      <TableCell>{row.candidateName}</TableCell>
                      <TableCell>{row.status || "—"}</TableCell>
                      <TableCell>{row.score ?? "—"}</TableCell>
                      <TableCell className={row.error ? "text-rose-700" : "text-emerald-700"}>
                        {row.error ?? "Ready"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPreviewRows(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => void confirmImport()}
                disabled={busy || previewRows.some((row) => row.error)}
              >
                {busy ? "Importing…" : "Confirm import"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </main>
  );
}
