import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileChartColumn,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getTeacherMarksWorkspace } from "../../teacher-marks/api/teacher-marks.api";
import type {
  TeacherMarksStudent,
  TeacherMarksWorkspace,
} from "../../teacher-marks/model/teacher-marks.types";
import {
  listTeacherAttendanceHistory,
  listTeacherMarksHistory,
} from "../../teacher-history/api/teacher-history.api";
import type {
  HistoryPage,
  TeacherAttendanceHistoryItem,
  TeacherHistoryFilter,
  TeacherMarksHistoryItem,
} from "../../teacher-history/model/teacher-history.types";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { formatClockTime } from "../../../shared/lib/time-format";
import { formatAppDate, formatAppDateTime, formatAppMonth } from "../../../shared/lib/date-format";
import { useTeacherWorkspace } from "../model/teacher-workspace-context";
import { offeringClassKey, teacherReportClassOptions } from "../model/teacher-report-filters";
import {
  WorkspaceDataTable,
  WorkspaceButton,
  WorkspaceKpi,
  WorkspacePageHeader,
  WorkspaceStatus,
  WorkspaceSurface,
  type WorkspaceTableColumn,
} from "./teacher-workspace-primitives";

type ReportType =
  | "DAILY_ATTENDANCE"
  | "MONTHLY_ATTENDANCE"
  | "TEST_REGISTER"
  | "TEST_ANALYSIS"
  | "SUBMISSION_STATUS";

interface DailyRow {
  id: string;
  filterClass: string;
  filterSection: string;
  date: string;
  classSection: string;
  subject: string;
  time: string;
  students: number;
  present: number;
  absent: number;
  attendanceRate: string;
  status: string;
}

interface MonthlyRow {
  id: string;
  filterClass: string;
  filterSection: string;
  month: string;
  classSection: string;
  subject: string;
  sessions: number;
  attendanceOpportunities: number;
  present: number;
  absent: number;
  attendanceRate: string;
}

interface TestRow {
  id: string;
  filterClass: string;
  filterSection: string;
  rollNumber: string;
  registrationNumber: string;
  student: string;
  status: string;
  marks: string;
  score: string;
  grade: string;
  result: string;
  attendance: string;
  comment: string;
}

interface SubmissionRow {
  id: string;
  filterClass: string;
  filterSection: string;
  assessment: string;
  classSection: string;
  subject: string;
  maximumMarks: number;
  students: number;
  recorded: number;
  absent: number;
  pending: number;
  status: string;
  lastUpdated: string;
}

const reports: Array<{ id: ReportType; label: string; description: string }> = [
  {
    id: "DAILY_ATTENDANCE",
    label: "Daily Attendance Register",
    description: "Session-by-session attendance with class, subject, time and submission status.",
  },
  {
    id: "MONTHLY_ATTENDANCE",
    label: "Monthly Attendance Summary",
    description: "Monthly attendance totals grouped by assigned class and subject.",
  },
  {
    id: "TEST_REGISTER",
    label: "Test Marks Register",
    description: "Student marks, score, grade, result and comments for one assessment.",
  },
  {
    id: "TEST_ANALYSIS",
    label: "Test Performance Analysis",
    description: "Student performance with marks, grade, result and attendance context.",
  },
  {
    id: "SUBMISSION_STATUS",
    label: "Assessment Submission Status",
    description: "Draft and submitted registers with recorded, absent and pending counts.",
  },
];

const classSection = (row: { className?: string; sectionName?: string }) =>
  [row.className, row.sectionName].filter(Boolean).join(" · ") || "Assigned group";
const offeringSectionKey = (offering: TeacherMarksWorkspace["offerings"][number]) =>
  offering.sectionId ??
  (offering.sectionName
    ? `section:${offering.sectionName}`
    : offering.subjectBatchId
      ? `batch:${offering.subjectBatchId}`
      : "common");

const displayDate = (value: string) => formatAppDate(value);
const displayDateTime = (value: string) => formatAppDateTime(value);

const percentage = (part: number, total: number) =>
  total ? `${Math.round((part * 1000) / total) / 10}%` : "Not available";

async function loadAll<Item>(
  loader: (input: TeacherHistoryFilter) => Promise<HistoryPage<Item>>,
  input: Omit<TeacherHistoryFilter, "page" | "pageSize">,
) {
  const first = await loader({ ...input, page: 1, pageSize: 100 });
  if (first.totalPages <= 1) return first.items;
  const remaining = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, index) =>
      loader({ ...input, page: index + 2, pageSize: 100 }),
    ),
  );
  return [first, ...remaining].flatMap((page) => page.items);
}

function toTestRow(
  student: TeacherMarksStudent,
  maximumMarks?: number,
): Omit<TestRow, "filterClass" | "filterSection"> {
  const hasMarks = student.status === "RECORDED" && student.marks != null;
  return {
    id: student.studentId,
    rollNumber: student.rollNumber ?? "Not assigned",
    registrationNumber: student.registrationNumber || "Not assigned",
    student: student.studentName,
    status: student.status.replaceAll("_", " "),
    marks: hasMarks
      ? `${student.marks} / ${maximumMarks ?? "—"}`
      : student.status.replaceAll("_", " "),
    score: hasMarks && maximumMarks ? percentage(student.marks!, maximumMarks) : "Not available",
    grade: student.gradeCode ?? student.gradeLabel ?? "Not graded",
    result: student.passed == null ? "Not declared" : student.passed ? "Pass" : "Needs support",
    attendance:
      student.attendancePercentage == null
        ? "No submitted classes"
        : `${student.attendancePercentage}%`,
    comment: student.comment?.trim() || "No comment",
  };
}

export function TeacherReportsPage() {
  const { operatingContext, accessLabel } = useTeacherWorkspace();
  const [workspace, setWorkspace] = useState<TeacherMarksWorkspace | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<TeacherAttendanceHistoryItem[]>([]);
  const [marksHistory, setMarksHistory] = useState<TeacherMarksHistoryItem[]>([]);
  const [reportType, setReportType] = useState<ReportType>("DAILY_ATTENDANCE");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [offeringId, setOfferingId] = useState("");
  const [assessmentId, setAssessmentId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);

  const load = useCallback(
    async (selection?: { offeringId?: string; assessmentId?: string }, metadataOnly = false) => {
      setLoading(true);
      setError(null);
      try {
        const context = {
          ...(operatingContext.academicYearId
            ? { academicYearId: operatingContext.academicYearId }
            : {}),
          ...(selection?.offeringId ? { subjectOfferingId: selection.offeringId } : {}),
          ...(selection?.assessmentId ? { assessmentId: selection.assessmentId } : {}),
          ...(metadataOnly ? { metadataOnly: true } : {}),
        };
        const marksWorkspace = await getTeacherMarksWorkspace(context);
        setWorkspace(marksWorkspace);
        setOfferingId(selection?.offeringId ?? offeringId);
        setAssessmentId(marksWorkspace.selectedAssessment?.id ?? "");
        return true;
      } catch (value) {
        setError(value instanceof Error ? value.message : "Unable to load academic reports");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [offeringId, operatingContext.academicYearId],
  );

  useEffect(() => {
    setMarksHistory([]);
    setGeneratedAt(null);
    void load(undefined, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operatingContext.academicYearId]);

  const classOptions = useMemo(
    () => teacherReportClassOptions(workspace?.offerings ?? []),
    [workspace?.offerings],
  );
  const selectedClassName =
    classOptions.find((option) => option.value === classFilter)?.label ?? "";
  const sectionOptions = useMemo(() => {
    const options = new Map<string, string>();
    if (classFilter) {
      for (const offering of workspace?.offerings ?? []) {
        if (offeringClassKey(offering) !== classFilter) continue;
        options.set(
          offeringSectionKey(offering),
          offering.sectionName ?? offering.subjectBatchName ?? "Common / no section",
        );
      }
    }
    return [...options].map(([value, label]) => ({ value, label }));
  }, [classFilter, workspace?.offerings]);
  const selectedSectionName =
    sectionOptions.find((option) => option.value === sectionFilter)?.label ?? "";
  const subjectOptions = useMemo(
    () =>
      (workspace?.offerings ?? []).filter(
        (offering) =>
          classFilter &&
          sectionFilter &&
          offeringClassKey(offering) === classFilter &&
          offeringSectionKey(offering) === sectionFilter,
      ),
    [classFilter, sectionFilter, workspace?.offerings],
  );

  const generateReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    const historyInput = operatingContext.academicYearId
      ? { academicYearId: operatingContext.academicYearId }
      : {};
    try {
      if (reportType === "DAILY_ATTENDANCE" || reportType === "MONTHLY_ATTENDANCE") {
        setAttendanceHistory(await loadAll(listTeacherAttendanceHistory, historyInput));
      } else if (reportType === "SUBMISSION_STATUS") {
        setMarksHistory(await loadAll(listTeacherMarksHistory, historyInput));
      } else {
        const generated = await load({ offeringId, assessmentId });
        if (!generated) return;
      }
      setGeneratedAt(new Date());
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to generate the report");
      setGeneratedAt(null);
    } finally {
      setLoading(false);
    }
  }, [assessmentId, load, offeringId, operatingContext.academicYearId, reportType]);

  const filteredAttendance = useMemo(
    () =>
      attendanceHistory.filter(
        (row) =>
          (!offeringId || row.subjectOfferingId === offeringId) &&
          (!selectedClassName || row.className === selectedClassName) &&
          (!selectedSectionName ||
            (row.sectionName ?? "Common / no section") === selectedSectionName) &&
          (!dateFrom || row.date >= dateFrom) &&
          (!dateTo || row.date <= dateTo),
      ),
    [attendanceHistory, dateFrom, dateTo, offeringId, selectedClassName, selectedSectionName],
  );

  const dailyRows = useMemo<DailyRow[]>(
    () =>
      filteredAttendance.map((row) => ({
        id: row.id,
        filterClass: row.className ?? "",
        filterSection: row.sectionName ?? "",
        date: displayDate(row.date),
        classSection: classSection(row),
        subject: row.subjectName,
        time: `${formatClockTime(row.startTime)} – ${formatClockTime(row.endTime)}`,
        students: row.studentCount,
        present: row.presentCount,
        absent: row.absentCount,
        attendanceRate: percentage(row.presentCount, row.studentCount),
        status: row.status === "SUBMITTED" ? "Submitted" : "Draft",
      })),
    [filteredAttendance],
  );

  const monthlyRows = useMemo<MonthlyRow[]>(() => {
    const groups = new Map<string, MonthlyRow>();
    for (const row of filteredAttendance) {
      const month = formatAppMonth(row.date.slice(0, 7));
      const key = `${row.date.slice(0, 7)}:${row.subjectOfferingId}`;
      const current = groups.get(key) ?? {
        id: key,
        filterClass: row.className ?? "",
        filterSection: row.sectionName ?? "",
        month,
        classSection: classSection(row),
        subject: row.subjectName,
        sessions: 0,
        attendanceOpportunities: 0,
        present: 0,
        absent: 0,
        attendanceRate: "Not available",
      };
      current.sessions += 1;
      current.attendanceOpportunities += row.studentCount;
      current.present += row.presentCount;
      current.absent += row.absentCount;
      current.attendanceRate = percentage(current.present, current.attendanceOpportunities);
      groups.set(key, current);
    }
    return [...groups.values()];
  }, [filteredAttendance]);

  const testRows = useMemo(
    () =>
      (workspace?.students ?? []).map((student) => ({
        ...toTestRow(student, workspace?.selectedAssessment?.maximumMarks),
        filterClass: workspace?.selectedOffering?.className ?? "",
        filterSection: workspace?.selectedOffering?.sectionName ?? "",
      })),
    [workspace],
  );

  const submissionRows = useMemo<SubmissionRow[]>(
    () =>
      marksHistory
        .filter(
          (row) =>
            (!offeringId || row.subjectOfferingId === offeringId) &&
            (!selectedClassName || row.className === selectedClassName) &&
            (!selectedSectionName ||
              (row.sectionName ?? "Common / no section") === selectedSectionName),
        )
        .map((row) => ({
          id: row.id,
          filterClass: row.className ?? "",
          filterSection: row.sectionName ?? "",
          assessment: row.assessmentName,
          classSection: classSection(row),
          subject: row.subjectName,
          maximumMarks: row.maximumMarks,
          students: row.studentCount,
          recorded: row.recordedCount,
          absent: row.absentCount,
          pending: row.pendingCount,
          status: row.status === "SUBMITTED" ? "Submitted" : "Draft",
          lastUpdated: displayDateTime(row.updatedAt),
        })),
    [marksHistory, offeringId, selectedClassName, selectedSectionName],
  );

  const attendanceColumns: WorkspaceTableColumn<DailyRow>[] = [
    { key: "date", label: "Date" },
    { key: "classSection", label: "Class / section" },
    { key: "subject", label: "Subject" },
    { key: "time", label: "Time" },
    { key: "students", label: "Students" },
    { key: "present", label: "Present" },
    { key: "absent", label: "Absent" },
    { key: "attendanceRate", label: "Attendance" },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <WorkspaceStatus tone={row.status === "Submitted" ? "success" : "warning"}>
          {row.status}
        </WorkspaceStatus>
      ),
    },
  ];
  const monthlyColumns: WorkspaceTableColumn<MonthlyRow>[] = [
    { key: "month", label: "Month" },
    { key: "classSection", label: "Class / section" },
    { key: "subject", label: "Subject" },
    { key: "sessions", label: "Sessions" },
    { key: "attendanceOpportunities", label: "Student sessions" },
    { key: "present", label: "Present" },
    { key: "absent", label: "Absent" },
    { key: "attendanceRate", label: "Attendance" },
  ];
  const testColumns: WorkspaceTableColumn<TestRow>[] = [
    { key: "rollNumber", label: "Roll no." },
    { key: "registrationNumber", label: "Registration no." },
    { key: "student", label: "Student" },
    { key: "status", label: "Entry status" },
    { key: "marks", label: "Marks" },
    { key: "score", label: "Score" },
    { key: "grade", label: "Grade" },
    { key: "result", label: "Result" },
    ...(reportType === "TEST_ANALYSIS"
      ? ([
          { key: "attendance", label: "Attendance" },
          { key: "comment", label: "Teacher comment" },
        ] as WorkspaceTableColumn<TestRow>[])
      : []),
  ];
  const submissionColumns: WorkspaceTableColumn<SubmissionRow>[] = [
    { key: "assessment", label: "Assessment" },
    { key: "classSection", label: "Class / section" },
    { key: "subject", label: "Subject" },
    { key: "maximumMarks", label: "Maximum marks" },
    { key: "students", label: "Students" },
    { key: "recorded", label: "Recorded" },
    { key: "absent", label: "Absent" },
    { key: "pending", label: "Pending" },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <WorkspaceStatus tone={row.status === "Submitted" ? "success" : "warning"}>
          {row.status}
        </WorkspaceStatus>
      ),
    },
    { key: "lastUpdated", label: "Last updated" },
  ];

  if (loading && !workspace) return <LoadingState label="Loading report options" />;
  if (error && !workspace)
    return <ErrorState message={error} retry={() => void load(undefined, true)} />;

  const selectedReport = reports.find((report) => report.id === reportType)!;
  const isAttendance = reportType === "DAILY_ATTENDANCE" || reportType === "MONTHLY_ATTENDANCE";
  const isTest = reportType === "TEST_REGISTER" || reportType === "TEST_ANALYSIS";
  const summary = workspace?.summary ?? {
    students: 0,
    recorded: 0,
    absent: 0,
    pending: 0,
  };
  const attendanceStudents = filteredAttendance.reduce((total, row) => total + row.studentCount, 0);
  const attendancePresent = filteredAttendance.reduce((total, row) => total + row.presentCount, 0);
  const rowCount = isAttendance
    ? reportType === "DAILY_ATTENDANCE"
      ? dailyRows.length
      : monthlyRows.length
    : isTest
      ? testRows.length
      : submissionRows.length;

  return (
    <div className="mx-auto w-full max-w-[1700px] space-y-5 p-4 sm:p-5 lg:p-6">
      <WorkspacePageHeader
        title="Academic Reports"
        description={`${operatingContext.academicYearName} · ${operatingContext.campusName} · ${accessLabel}`}
      />

      <WorkspaceSurface>
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
          <label>
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Report type
            </span>
            <select
              aria-label="Report type"
              value={reportType}
              onChange={(event) => {
                const next = event.target.value as ReportType;
                setReportType(next);
                setGeneratedAt(null);
                if (
                  (next === "TEST_REGISTER" || next === "TEST_ANALYSIS") &&
                  !offeringId &&
                  !classFilter &&
                  !sectionFilter &&
                  workspace?.selectedOffering
                ) {
                  setClassFilter(offeringClassKey(workspace.selectedOffering));
                  setSectionFilter(offeringSectionKey(workspace.selectedOffering));
                  setOfferingId(workspace.selectedOffering.id);
                }
              }}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold"
            >
              {reports.map((report) => (
                <option key={report.id} value={report.id}>
                  {report.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Class
            </span>
            <select
              aria-label="Report class"
              value={classFilter}
              onChange={(event) => {
                setClassFilter(event.target.value);
                setSectionFilter("");
                setOfferingId("");
                setGeneratedAt(null);
              }}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold"
            >
              <option value="">All assigned classes</option>
              {classOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Section
            </span>
            <select
              aria-label="Report section"
              value={sectionFilter}
              disabled={!classFilter}
              onChange={(event) => {
                setSectionFilter(event.target.value);
                setOfferingId("");
                setGeneratedAt(null);
              }}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold disabled:cursor-not-allowed disabled:bg-slate-50"
            >
              <option value="">{classFilter ? "All sections" : "Select a class first"}</option>
              {sectionOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
              Subject
            </span>
            <select
              aria-label="Report subject"
              value={offeringId}
              disabled={!classFilter || !sectionFilter}
              onChange={(event) => {
                const value = event.target.value;
                setOfferingId(value);
                setGeneratedAt(null);
                if (isTest && value) void load({ offeringId: value }, true);
              }}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold disabled:cursor-not-allowed disabled:bg-slate-50"
            >
              <option value="">
                {classFilter && sectionFilter ? "All subjects" : "Select class and section first"}
              </option>
              {subjectOptions.map((offering) => (
                <option key={offering.id} value={offering.id}>
                  {offering.subjectName}
                </option>
              ))}
            </select>
          </label>
          {isAttendance ? (
            <>
              <label>
                <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
                  From date
                </span>
                <input
                  aria-label="From date"
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(event) => {
                    setDateFrom(event.target.value);
                    setGeneratedAt(null);
                  }}
                  className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold"
                />
              </label>
              <label>
                <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
                  To date
                </span>
                <input
                  aria-label="To date"
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(event) => {
                    setDateTo(event.target.value);
                    setGeneratedAt(null);
                  }}
                  className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold"
                />
              </label>
            </>
          ) : isTest ? (
            <label className="xl:col-span-2">
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase text-slate-500">
                Assessment
              </span>
              <select
                aria-label="Assessment"
                value={assessmentId}
                disabled={!workspace?.assessments.length}
                onChange={(event) => {
                  const value = event.target.value;
                  setAssessmentId(value);
                  setGeneratedAt(null);
                }}
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold"
              >
                {!workspace?.assessments.length ? (
                  <option value="">No assessment configured</option>
                ) : null}
                {workspace?.assessments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.maximumMarks} marks
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="flex items-end justify-end md:col-span-2 xl:col-span-4">
            <WorkspaceButton
              variant="primary"
              icon={FileChartColumn}
              disabled={loading || (isTest && (!offeringId || !assessmentId))}
              onClick={() => void generateReport()}
            >
              {loading ? "Generating report..." : "Generate report"}
            </WorkspaceButton>
          </div>
        </div>
      </WorkspaceSurface>

      {generatedAt ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {isAttendance ? (
            <>
              <WorkspaceKpi
                label="Sessions"
                value={filteredAttendance.length}
                detail="Matching date range"
                icon={CalendarDays}
              />
              <WorkspaceKpi
                label="Student sessions"
                value={attendanceStudents}
                detail="Total attendance opportunities"
                icon={Users}
                tone="blue"
              />
              <WorkspaceKpi
                label="Present"
                value={attendancePresent}
                detail="Recorded as present"
                icon={CheckCircle2}
                tone="green"
              />
              <WorkspaceKpi
                label="Attendance"
                value={percentage(attendancePresent, attendanceStudents)}
                detail="Across matching sessions"
                icon={BarChart3}
                tone="amber"
              />
            </>
          ) : isTest ? (
            <>
              <WorkspaceKpi
                label="Students"
                value={summary.students}
                detail="Assessment roster"
                icon={Users}
              />
              <WorkspaceKpi
                label="Recorded"
                value={summary.recorded}
                detail="Marks recorded"
                icon={ClipboardCheck}
                tone="blue"
              />
              <WorkspaceKpi
                label="Absent / pending"
                value={`${summary.absent} / ${summary.pending}`}
                detail="Requires review"
                icon={FileChartColumn}
                tone="amber"
              />
              <WorkspaceKpi
                label="Average marks"
                value={summary.averageMarks ?? "Not available"}
                detail={
                  workspace?.selectedAssessment
                    ? `Out of ${workspace.selectedAssessment.maximumMarks}`
                    : "No assessment selected"
                }
                icon={BarChart3}
                tone="rose"
              />
            </>
          ) : (
            <>
              <WorkspaceKpi
                label="Registers"
                value={submissionRows.length}
                detail="Assessment submissions"
                icon={FileChartColumn}
              />
              <WorkspaceKpi
                label="Submitted"
                value={submissionRows.filter((row) => row.status === "Submitted").length}
                detail="Completed registers"
                icon={CheckCircle2}
                tone="green"
              />
              <WorkspaceKpi
                label="Draft"
                value={submissionRows.filter((row) => row.status === "Draft").length}
                detail="Still editable"
                icon={ClipboardCheck}
                tone="amber"
              />
              <WorkspaceKpi
                label="Pending entries"
                value={submissionRows.reduce((total, row) => total + row.pending, 0)}
                detail="Student marks pending"
                icon={Users}
                tone="rose"
              />
            </>
          )}
        </div>
      ) : null}

      <WorkspaceSurface>
        <div className="border-b border-slate-100 px-4 py-4">
          <h2 className="text-sm font-extrabold text-slate-950">{selectedReport.label}</h2>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {generatedAt
              ? `${selectedReport.description} Generated ${displayDateTime(generatedAt.toISOString())} for ${operatingContext.academicYearName}. ${rowCount} record${rowCount === 1 ? "" : "s"}.`
              : "Choose the report inputs, then select Generate report to create the preview."}
          </p>
        </div>
        {error ? (
          <ErrorState message={error} retry={() => void generateReport()} />
        ) : loading ? (
          <LoadingState label="Generating report" />
        ) : !generatedAt ? (
          <EmptyState
            title="Report not generated"
            description="Select the required report type and filters, then generate the report."
          />
        ) : isTest && !workspace?.selectedOffering ? (
          <EmptyState
            title="No teaching assignment"
            description="No active subject offering is assigned in the selected academic year."
          />
        ) : isTest && !offeringId ? (
          <EmptyState
            title="Select a subject"
            description="Choose a class, then one of its sections and subjects before opening a marks report."
          />
        ) : isTest && loading ? (
          <LoadingState label="Loading the selected class, section and subject" />
        ) : isTest && !workspace?.selectedAssessment ? (
          <EmptyState
            title="No configured assessment"
            description="Configure an assessment before generating a test report."
          />
        ) : reportType === "DAILY_ATTENDANCE" ? (
          <WorkspaceDataTable
            reportContext={{
              title: selectedReport.label,
              scope: [operatingContext.campusName, operatingContext.academicYearName]
                .filter(Boolean)
                .join(" · "),
              generatedAt: generatedAt ?? new Date(),
            }}
            rows={dailyRows}
            columns={attendanceColumns}
            downloadName="daily-attendance-register"
            filters={[
              { key: "filterClass", label: "Class" },
              { key: "filterSection", label: "Section", dependsOn: "filterClass" },
              { key: "subject", label: "Subject" },
              { key: "status", label: "Status" },
            ]}
          />
        ) : reportType === "MONTHLY_ATTENDANCE" ? (
          <WorkspaceDataTable
            reportContext={{
              title: selectedReport.label,
              scope: [operatingContext.campusName, operatingContext.academicYearName]
                .filter(Boolean)
                .join(" · "),
              generatedAt: generatedAt ?? new Date(),
            }}
            rows={monthlyRows}
            columns={monthlyColumns}
            downloadName="monthly-attendance-summary"
            filters={[
              { key: "month", label: "Month" },
              { key: "filterClass", label: "Class" },
              { key: "filterSection", label: "Section", dependsOn: "filterClass" },
              { key: "subject", label: "Subject" },
            ]}
          />
        ) : reportType === "SUBMISSION_STATUS" ? (
          <WorkspaceDataTable
            reportContext={{
              title: selectedReport.label,
              scope: [operatingContext.campusName, operatingContext.academicYearName]
                .filter(Boolean)
                .join(" · "),
              generatedAt: generatedAt ?? new Date(),
            }}
            rows={submissionRows}
            columns={submissionColumns}
            downloadName="assessment-submission-status"
            filters={[
              { key: "assessment", label: "Assessment" },
              { key: "filterClass", label: "Class" },
              { key: "filterSection", label: "Section", dependsOn: "filterClass" },
              { key: "subject", label: "Subject" },
              { key: "status", label: "Status" },
            ]}
          />
        ) : (
          <WorkspaceDataTable
            reportContext={{
              title: selectedReport.label,
              scope: [operatingContext.campusName, operatingContext.academicYearName]
                .filter(Boolean)
                .join(" · "),
              generatedAt: generatedAt ?? new Date(),
            }}
            rows={testRows}
            columns={testColumns}
            downloadName={
              reportType === "TEST_ANALYSIS" ? "test-performance-analysis" : "test-marks-register"
            }
            filters={[
              { key: "status", label: "Entry status" },
              { key: "grade", label: "Grade" },
              { key: "result", label: "Result" },
            ]}
          />
        )}
      </WorkspaceSurface>
    </div>
  );
}
