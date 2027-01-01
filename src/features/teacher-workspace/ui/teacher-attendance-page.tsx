import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Pencil,
  Plus,
  Save,
  Send,
  X,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  correctTeacherAttendance,
  createTeacherAttendanceSession,
  getTeacherAttendanceWorkspace,
  saveTeacherAttendance,
} from "../../teacher-attendance/api/teacher-attendance.api";
import type {
  StudentAttendanceValue,
  TeacherAttendanceWorkspace,
} from "../../teacher-attendance/model/teacher-attendance.types";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { formatClockTime } from "../../../shared/lib/time-format";
import { useTeacherWorkspace } from "../model/teacher-workspace-context";
import { ModernSelect } from "../../../shared/ui/select";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import {
  WorkspaceAlert,
  WorkspaceButton,
  WorkspaceKpi,
  WorkspacePageHeader,
  WorkspaceStatus,
  WorkspaceSurface,
} from "./teacher-workspace-primitives";

function localDateValue(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const groupLabel = (value?: { className?: string; sectionName?: string }) =>
  [value?.className, value?.sectionName].filter(Boolean).join(" - ") || "Assigned Group";

export function TeacherAttendancePage() {
  const { operatingContext, workspace: teacherWorkspace } = useTeacherWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedOfferingId =
    (location.state as { offeringId?: string } | null)?.offeringId ??
    new URLSearchParams(location.search).get("offering") ??
    "";
  const [date, setDate] = useState(localDateValue);
  const [selectedClassOfferingId, setSelectedClassOfferingId] = useState(requestedOfferingId);
  const [lessonId, setLessonId] = useState("");
  const [workspace, setWorkspace] = useState<TeacherAttendanceWorkspace | null>(null);
  const [attendance, setAttendance] = useState<Record<string, StudentAttendanceValue>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [extraSessionOpen, setExtraSessionOpen] = useState(false);
  const [extraStartTime, setExtraStartTime] = useState("");
  const [extraEndTime, setExtraEndTime] = useState("");
  const [extraReason, setExtraReason] = useState("");
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");

  const assignments = useMemo(
    () =>
      (teacherWorkspace?.assignments ?? []).filter(
        (item) => !operatingContext.campusId || item.campusId === operatingContext.campusId,
      ),
    [operatingContext.campusId, teacherWorkspace?.assignments],
  );

  // Options for all assigned classes
  const classOptions = useMemo(() => {
    return assignments.map((item) => ({
      label: `${[item.className, item.sectionName ?? item.subjectBatchName].filter(Boolean).join(" - ")} · ${item.subjectName}`,
      value: item.subjectOfferingId || item.id,
    }));
  }, [assignments]);

  const load = useCallback(
    async (selection?: { lessonId?: string; offeringId?: string }) => {
      setLoading(true);
      setError(null);
      try {
        let result = await getTeacherAttendanceWorkspace({
          date,
          ...(operatingContext.academicYearId
            ? { academicYearId: operatingContext.academicYearId }
            : {}),
          ...(operatingContext.campusId ? { campusId: operatingContext.campusId } : {}),
          ...(selection?.lessonId ? { lessonId: selection.lessonId } : {}),
        });
        if (selection?.offeringId && !selection.lessonId) {
          const matchingSession = result.sessions.find(
            (session) => session.subjectOfferingId === selection.offeringId,
          );
          if (matchingSession && result.selectedSession?.id !== matchingSession.id) {
            result = await getTeacherAttendanceWorkspace({
              date,
              ...(operatingContext.academicYearId
                ? { academicYearId: operatingContext.academicYearId }
                : {}),
              ...(operatingContext.campusId ? { campusId: operatingContext.campusId } : {}),
              lessonId: matchingSession.id,
            });
          } else if (!matchingSession) {
            result = {
              date: result.date,
              teacherId: result.teacherId,
              teacherName: result.teacherName,
              academicYear: result.academicYear,
              sessions: result.sessions,
              students: [],
              canEdit: false,
              canCorrect: false,
            };
          }
        }
        setWorkspace(result);
        setLessonId(result.selectedSession?.id ?? "");
        if (result.selectedSession?.subjectOfferingId) {
          setSelectedClassOfferingId(result.selectedSession.subjectOfferingId);
        } else if (selection?.offeringId) {
          setSelectedClassOfferingId(selection.offeringId);
        }
        setAttendance(
          Object.fromEntries(result.students.map((student) => [student.studentId, student.status])),
        );
      } catch (value) {
        setWorkspace(null);
        setError(value instanceof Error ? value.message : "Unable to load attendance");
      } finally {
        setLoading(false);
      }
    },
    [date, operatingContext.academicYearId, operatingContext.campusId],
  );

  useEffect(() => {
    void load(requestedOfferingId ? { offeringId: requestedOfferingId } : undefined);
  }, [load, requestedOfferingId]);

  const absent = useMemo(
    () => Object.values(attendance).filter((status) => status === "ABSENT").length,
    [attendance],
  );
  const present = useMemo(
    () => Object.values(attendance).filter((status) => status === "PRESENT").length,
    [attendance],
  );
  const unmarked = (workspace?.students.length ?? 0) - present - absent;
  const hasMarkedStudents = present + absent > 0;
  const isFutureAttendanceDate = date > localDateValue();

  async function persist(submit: boolean) {
    if (!workspace?.selectedSession || !workspace.canEdit) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await saveTeacherAttendance({
        date,
        academicYearId: workspace.academicYear.id,
        ...(operatingContext.campusId ? { campusId: operatingContext.campusId } : {}),
        lessonId: workspace.selectedSession.id,
        ...(workspace.attendance ? { expectedVersion: workspace.attendance.version } : {}),
        submit,
        students: workspace.students.map((student) => ({
          studentId: student.studentId,
          status: attendance[student.studentId] ?? "UNMARKED",
        })),
      });
      setNotice(submit ? "Attendance submitted and locked." : "Attendance draft saved.");
      await load({
        lessonId: workspace.selectedSession.id,
        offeringId: workspace.selectedSession.subjectOfferingId,
      });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save attendance");
    } finally {
      setBusy(false);
    }
  }

  async function submitCorrection() {
    if (
      !workspace?.selectedSession ||
      !workspace.attendance ||
      !workspace.canCorrect ||
      !correctionReason.trim()
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await correctTeacherAttendance({
        date,
        academicYearId: workspace.academicYear.id,
        ...(operatingContext.campusId ? { campusId: operatingContext.campusId } : {}),
        lessonId: workspace.selectedSession.id,
        expectedVersion: workspace.attendance.version,
        reason: correctionReason.trim(),
        students: workspace.students.map((student) => ({
          studentId: student.studentId,
          status: attendance[student.studentId] === "ABSENT" ? "ABSENT" : "PRESENT",
        })),
      });
      setNotice("Attendance correction saved and added to the audit history.");
      setIsCorrecting(false);
      setCorrectionReason("");
      await load({
        lessonId: workspace.selectedSession.id,
        offeringId: workspace.selectedSession.subjectOfferingId,
      });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to correct attendance");
    } finally {
      setBusy(false);
    }
  }

  async function createExtraSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const offeringId = selectedClassOfferingId || classOptions[0]?.value;
    const assignment = assignments.find(
      (item) => (item.subjectOfferingId || item.id) === offeringId,
    );
    if (!offeringId || !assignment || !operatingContext.academicYearId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createTeacherAttendanceSession({
        date,
        academicYearId: operatingContext.academicYearId,
        campusId: assignment.campusId,
        subjectOfferingId: offeringId,
        startTime: extraStartTime,
        endTime: extraEndTime,
        reason: extraReason.trim(),
      });
      setExtraSessionOpen(false);
      setExtraStartTime("");
      setExtraEndTime("");
      setExtraReason("");
      setNotice("Extra class added. Mark and submit its attendance when ready.");
      await load({ lessonId: created.id, offeringId });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to add the extra class");
    } finally {
      setBusy(false);
    }
  }

  const markAll = (status: StudentAttendanceValue) => {
    if (!workspace?.students.length) return;
    const next: Record<string, StudentAttendanceValue> = {};
    for (const student of workspace.students) {
      next[student.studentId] = status;
    }
    setAttendance(next);
  };

  const onClassSelect = (offeringId: string) => {
    setSelectedClassOfferingId(offeringId);
    navigate("/workspace/attendance", { replace: true, state: { offeringId } });
    setLessonId("");
  };

  if (loading && !workspace) return <LoadingState label="Loading assigned attendance sessions" />;
  if (error && !workspace)
    return (
      <ErrorState
        message={error}
        retry={() =>
          void load({
            ...(lessonId ? { lessonId } : {}),
            ...(selectedClassOfferingId ? { offeringId: selectedClassOfferingId } : {}),
          })
        }
      />
    );

  const selected = workspace?.selectedSession;
  const students = workspace?.students ?? [];
  const locked = workspace?.attendance?.status === "SUBMITTED";
  const correctionHistory = workspace?.attendance?.correctionHistory ?? [];
  const correctionMode = locked && isCorrecting && workspace?.canCorrect === true;
  const canEditStatuses = !locked || correctionMode;
  const hasCorrectionChanges = students.some(
    (student) =>
      (attendance[student.studentId] ?? "UNMARKED") !== student.status &&
      (attendance[student.studentId] ?? "UNMARKED") !== "UNMARKED",
  );

  const activeOfferingId = selectedClassOfferingId || classOptions[0]?.value || "";
  const sessionOptions = (workspace?.sessions ?? [])
    .filter((session) => session.subjectOfferingId === activeOfferingId)
    .map((session) => ({
      label: `${session.state === "EXTRA" ? "Extra class · " : ""}${formatClockTime(session.startTime)} - ${formatClockTime(session.endTime)} · ${session.subjectName} (${groupLabel(session)})`,
      value: session.id,
    }));

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-5 p-4 sm:p-5 lg:p-6">
      <WorkspacePageHeader
        title="Student Roll Call & Attendance"
        description="Record student attendance against assigned teaching classes and sessions. Select class and date to mark Present or Absent."
        actions={
          <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>button]:px-2">
            {locked && workspace?.canCorrect && !isCorrecting ? (
              <WorkspaceButton
                icon={Pencil}
                disabled={busy}
                onClick={() => {
                  setCorrectionReason("");
                  setIsCorrecting(true);
                }}
              >
                Correct attendance
              </WorkspaceButton>
            ) : null}
            {correctionMode ? (
              <WorkspaceButton
                icon={X}
                disabled={busy}
                onClick={() => {
                  setAttendance(
                    Object.fromEntries(
                      students.map((student) => [student.studentId, student.status]),
                    ),
                  );
                  setCorrectionReason("");
                  setIsCorrecting(false);
                }}
              >
                Cancel correction
              </WorkspaceButton>
            ) : null}
            {!locked ? (
              <WorkspaceButton
                icon={Save}
                disabled={
                  busy ||
                  !selected ||
                  !students.length ||
                  isFutureAttendanceDate ||
                  !hasMarkedStudents
                }
                onClick={() => void persist(false)}
              >
                Save Draft
              </WorkspaceButton>
            ) : null}
            <WorkspaceButton
              variant="primary"
              icon={correctionMode ? Save : Send}
              disabled={
                busy ||
                !selected ||
                !students.length ||
                isFutureAttendanceDate ||
                unmarked > 0 ||
                (locked && !correctionMode) ||
                (correctionMode && (!hasCorrectionChanges || correctionReason.trim().length < 3))
              }
              onClick={() => (correctionMode ? void submitCorrection() : void persist(true))}
            >
              {correctionMode ? "Submit correction" : "Submit & Lock"}
            </WorkspaceButton>
          </div>
        }
      />

      <div className="teacher-roll-summary grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <WorkspaceKpi
          label="Enrolled Students"
          value={students.length}
          detail={groupLabel(selected)}
          icon={UserCheck}
        />
        <WorkspaceKpi
          label="Present"
          value={present}
          detail="Marked present"
          icon={CheckCircle2}
          tone="green"
        />
        <WorkspaceKpi
          label="Absent"
          value={absent}
          detail="Marked absent"
          icon={UserX}
          tone="rose"
        />
        <WorkspaceKpi
          label="Unmarked"
          value={unmarked}
          detail="Still needs a mark"
          icon={AlertCircle}
          tone="amber"
        />
        <WorkspaceKpi
          label="Period Timing"
          value={selected ? formatClockTime(selected.startTime) : "Not selected"}
          detail={
            selected
              ? `${formatClockTime(selected.startTime)} - ${formatClockTime(selected.endTime)}`
              : "No assigned period"
          }
          icon={Clock3}
          tone="amber"
        />
      </div>

      <WorkspaceAlert>
        {locked
          ? workspace?.canCorrect
            ? "Submitted attendance is locked. Corrections require a reason and are recorded in the audit history."
            : "Submitted attendance is locked. Contact an authorized academic administrator if a correction is needed."
          : "Submitted attendance is locked after submission. Authorized staff can correct it with an audit reason."}
      </WorkspaceAlert>
      {correctionMode ? (
        <WorkspaceSurface>
          <div className="space-y-2 p-4">
            <Label htmlFor="attendance-correction-reason">Reason for correction</Label>
            <Input
              id="attendance-correction-reason"
              aria-label="Reason for correction"
              minLength={3}
              maxLength={500}
              placeholder="Explain why the submitted attendance needs correction"
              value={correctionReason}
              onChange={(event) => setCorrectionReason(event.target.value)}
            />
            <p className="text-xs text-slate-500">
              The original attendance and each changed student status remain in the audit history.
            </p>
          </div>
        </WorkspaceSurface>
      ) : null}
      {selected?.state === "EXTRA" ? (
        <WorkspaceAlert tone="info">
          Extra class · {selected.extraClassReason ?? "Added by the teacher"}
        </WorkspaceAlert>
      ) : null}
      {notice ? <WorkspaceAlert tone="success">{notice}</WorkspaceAlert> : null}
      {error ? <WorkspaceAlert tone="danger">{error}</WorkspaceAlert> : null}
      {isFutureAttendanceDate ? (
        <WorkspaceAlert tone="danger">
          Attendance cannot be recorded for a future date. Choose today or an earlier date.
        </WorkspaceAlert>
      ) : null}
      {selected && unmarked > 0 && !isFutureAttendanceDate ? (
        <WorkspaceAlert tone="info">
          {unmarked} {unmarked === 1 ? "student is" : "students are"} still unmarked. Save a draft
          to keep partial work; mark every student Present or Absent before submitting.
        </WorkspaceAlert>
      ) : null}

      <WorkspaceSurface>
        {/* Class and Session Selection Controls */}
        <div className="grid items-start gap-3.5 border-b border-slate-100 p-4 sm:grid-cols-2 2xl:grid-cols-12">
          {/* Class Selector */}
          <div className="min-w-0 2xl:col-span-3">
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Select Class & Subject
            </span>
            <ModernSelect
              value={selectedClassOfferingId || classOptions[0]?.value || ""}
              disabled={!classOptions.length}
              onValueChange={onClassSelect}
              aria-label="Select class and subject"
              placeholder="Choose assigned class..."
              options={classOptions}
              className="h-auto min-h-10 w-full min-w-0 whitespace-normal py-2 [&>span]:line-clamp-2 [&>span]:whitespace-normal [&>span]:text-left"
            />
          </div>

          {/* Date Picker */}
          <label className="min-w-0 2xl:col-span-2">
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Attendance Date
            </span>
            <input
              type="date"
              value={date}
              max={localDateValue()}
              onChange={(event) => {
                setDate(event.target.value);
                setLessonId("");
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold shadow-2xs outline-none focus:border-brand-500"
            />
          </label>

          {/* Session / Period Selector */}
          <div className="min-w-0 2xl:col-span-4">
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Class session
            </span>
            <ModernSelect
              value={lessonId}
              disabled={!sessionOptions.length}
              aria-label="Class session"
              onValueChange={(val) => {
                setLessonId(val);
                void load({ lessonId: val, offeringId: selectedClassOfferingId });
              }}
              placeholder={
                sessionOptions.length ? "Select a class session" : "No session scheduled"
              }
              options={sessionOptions}
              className="h-auto min-h-10 w-full min-w-0 whitespace-normal py-2 [&>span]:line-clamp-2 [&>span]:whitespace-normal [&>span]:text-left"
            />
            <Button
              type="button"
              variant="outline"
              disabled={!classOptions.length || busy || isFutureAttendanceDate}
              onClick={() => {
                if (!selectedClassOfferingId && classOptions[0])
                  setSelectedClassOfferingId(classOptions[0].value);
                setExtraSessionOpen(true);
              }}
              className="mt-1 h-10 rounded-xl text-xs font-bold max-sm:mt-2 max-sm:min-h-11 max-sm:w-full"
            >
              <Plus className="mr-1.5 h-4 w-4" /> Add extra class
            </Button>
          </div>

          {/* Record State */}
          <div className="min-w-0 2xl:col-span-3">
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Record State
            </span>
            <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 shadow-2xs">
              <WorkspaceStatus
                tone={locked ? "success" : workspace?.attendance ? "warning" : "neutral"}
              >
                {workspace?.attendance?.status ?? "Not started"}
              </WorkspaceStatus>
            </div>
          </div>
        </div>

        {!selected ? (
          <EmptyState
            title={
              classOptions.length ? "No class session for this date" : "No teaching assignment"
            }
            description={
              !classOptions.length
                ? "Choose another campus or contact your administrator for a class assignment."
                : isFutureAttendanceDate
                  ? "Choose today or an earlier date."
                  : "Choose a date with a timetable class or add an extra class for one of your assigned subjects."
            }
          />
        ) : !students.length ? (
          <EmptyState
            title="No active students in roster"
            description="The selected section or teaching group has no active student enrollments."
          />
        ) : (
          <div>
            {/* Quick Bulk Actions Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Users size={15} className="text-slate-500" />
                <span className="text-xs font-bold text-slate-700">Quick Roll-Call Actions:</span>
              </div>
              <div className="flex items-center gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>button]:h-auto max-sm:[&>button]:min-h-11 max-sm:[&>button]:whitespace-normal max-sm:[&>button]:px-1 max-sm:[&_svg]:hidden">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!canEditStatuses || isFutureAttendanceDate}
                  onClick={() => markAll("PRESENT")}
                  className="rounded-xl border-emerald-200 bg-white text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                >
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Mark All Present
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!canEditStatuses || isFutureAttendanceDate}
                  onClick={() => markAll("ABSENT")}
                  className="rounded-xl text-xs font-bold bg-white text-rose-700 hover:bg-rose-50 border-rose-200"
                >
                  <UserX className="mr-1.5 h-3.5 w-3.5 text-rose-600" /> Mark All Absent
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs max-sm:[&_thead]:sr-only max-sm:[&_tr]:block max-sm:[&_td]:block max-sm:[&_td:first-child]:hidden max-sm:[&_td:last-child]:pt-0 max-sm:[&_td:last-child]:text-left max-sm:[&_button]:min-h-11">
                <thead>
                  <tr className="bg-slate-50/80 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                    <th className="px-4 py-3.5 w-24">Roll No.</th>
                    <th className="px-4 py-3.5">Student</th>
                    <th className="px-4 py-3.5 text-right pr-6">Attendance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const status = attendance[student.studentId] ?? "UNMARKED";
                    const isPresent = status === "PRESENT";
                    const isAbsent = status === "ABSENT";
                    return (
                      <tr
                        key={student.studentId}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {student.rollNumber ?? "Not assigned"}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-700 text-[10px] font-extrabold border border-brand-100">
                              {student.studentName.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <strong className="block text-xs font-bold text-slate-950">
                                {student.studentName}
                              </strong>
                              <span className="text-[10px] font-medium text-slate-400">
                                Roll: {student.rollNumber ?? "Not assigned"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right pr-6">
                          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 shadow-2xs max-sm:w-full max-sm:[&>button]:flex-1">
                            <button
                              type="button"
                              disabled={!canEditStatuses || isFutureAttendanceDate}
                              aria-description={student.studentName}
                              aria-pressed={isPresent}
                              onClick={() =>
                                setAttendance((current) => ({
                                  ...current,
                                  [student.studentId]: "PRESENT",
                                }))
                              }
                              className={`min-h-8 min-w-20 rounded-lg px-3 text-xs font-bold transition-all ${
                                isPresent
                                  ? "bg-emerald-600 text-white shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              disabled={!canEditStatuses || isFutureAttendanceDate}
                              aria-description={student.studentName}
                              aria-pressed={isAbsent}
                              onClick={() =>
                                setAttendance((current) => ({
                                  ...current,
                                  [student.studentId]: "ABSENT",
                                }))
                              }
                              className={`min-h-8 min-w-20 rounded-lg px-3 text-xs font-bold transition-all ${
                                isAbsent
                                  ? "bg-rose-600 text-white shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Absent
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </WorkspaceSurface>
      {correctionHistory.length ? (
        <WorkspaceSurface>
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">Correction history</h2>
            <p className="mt-1 text-xs text-slate-500">
              Changes to submitted attendance, with the reason and person who made each correction.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {correctionHistory.map((entry) => (
              <article key={`${entry.versionFrom}-${entry.versionTo}`} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-slate-900">{entry.reason}</strong>
                  <span className="text-xs text-slate-500">
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(entry.correctedAt))}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Updated by {entry.correctedByEmail || "authorized staff member"}
                </p>
                <ul className="space-y-1 text-xs text-slate-700">
                  {entry.changes.map((change, index) => (
                    <li key={`${entry.versionTo}-${change.studentName}-${index}`}>
                      {change.studentName}: {change.fromStatus === "PRESENT" ? "Present" : "Absent"}
                      {" → "}
                      {change.toStatus === "PRESENT" ? "Present" : "Absent"}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </WorkspaceSurface>
      ) : null}
      <Modal
        open={extraSessionOpen}
        className="max-sm:[&_button]:min-h-11 max-sm:[&_input]:h-11 max-sm:[&_input]:text-base max-sm:[&_button]:min-w-11"
        title="Add an extra class"
        description="Add a one-time session for an assigned class when it is not on the timetable. Overlapping sessions are blocked."
        onClose={() => {
          if (!busy) setExtraSessionOpen(false);
        }}
      >
        <form onSubmit={(event) => void createExtraSession(event)} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
            {classOptions.find((option) => option.value === selectedClassOfferingId)?.label ??
              classOptions[0]?.label ??
              "No assigned class selected"}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="extra-class-date">Class date</Label>
              <Input
                id="extra-class-date"
                type="date"
                required
                max={localDateValue()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extra-class-start">Starts at</Label>
              <Input
                id="extra-class-start"
                type="time"
                required
                value={extraStartTime}
                onChange={(event) => setExtraStartTime(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extra-class-end">Ends at</Label>
              <Input
                id="extra-class-end"
                type="time"
                required
                value={extraEndTime}
                onChange={(event) => setExtraEndTime(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="extra-class-reason">Reason for extra class</Label>
            <Input
              id="extra-class-reason"
              required
              minLength={3}
              maxLength={240}
              placeholder="e.g. Revision session"
              value={extraReason}
              onChange={(event) => setExtraReason(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setExtraSessionOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !selectedClassOfferingId}>
              {busy ? "Adding…" : "Add class session"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
