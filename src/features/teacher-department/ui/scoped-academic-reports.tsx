import { ChoiceSelect } from "../../../shared/ui/choice-select";
import { Input } from "../../../shared/ui/input";
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  FileWarning,
  TrendingUp,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { TeacherPageDefinition } from "../../teacher-workspace/model/teacher-workspace.types";
import {
  WorkspaceDataTable,
  WorkspaceButton,
  WorkspaceKpi,
  WorkspaceStatus,
  WorkspaceSurface,
  type WorkspaceTableColumn,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";
import type { TeacherDepartmentWorkspace } from "../model/teacher-department.types";
import {
  getTeacherCoordinationWorkspace,
  getTeacherDepartmentWorkspace,
  getTeacherLeadershipWorkspace,
} from "../api/teacher-department.api";
import { formatAppDate, formatAppDateTime } from "../../../shared/lib/date-format";

type ScopedReportType =
  | "SECTION_READINESS"
  | "FACULTY_WORKLOAD"
  | "TIMETABLE_READINESS"
  | "DAILY_ATTENDANCE"
  | "MARKS_COMPLETION"
  | "EXCEPTION_REGISTER"
  | "ATTENDANCE_HISTORY"
  | "ASSESSMENT_RESULTS"
  | "PERIOD_COMPARISON";

interface ReportRow {
  id: string;
  classSection?: string;
  filterClass?: string;
  filterSection?: string;
  subject?: string;
  faculty?: string;
  designation?: string;
  teachingGroups?: number;
  requiredPeriods?: number;
  scheduledPeriods?: number;
  periodBalance?: string;
  timetable?: string;
  attendance?: string;
  marks?: string;
  reportDate?: string;
  submittedSessions?: number;
  marksSubmitted?: number;
  marksPending?: number;
  completionRate?: string;
  version?: string;
  timetablePeriods?: number;
  conflicts?: number;
  workingDays?: number;
  status?: string;
  action?: string;
  category?: string;
  scope?: string;
  severity?: string;
  assessment?: string;
  assessmentDate?: string;
  maximumMarks?: number;
  recorded?: number;
  absent?: number;
  present?: number;
  passed?: number;
  failed?: number;
  average?: string;
  submittedSections?: number;
  period?: string;
}

const reports: Array<{
  id: ScopedReportType;
  label: string;
  description: string;
}> = [
  {
    id: "SECTION_READINESS",
    label: "Institution Academic Summary",
    description:
      "Attendance, marks completion, timetable status and pending actions for every class section.",
  },
  {
    id: "FACULTY_WORKLOAD",
    label: "Faculty Workload Report",
    description: "Required and scheduled teaching periods with available capacity and overloads.",
  },
  {
    id: "TIMETABLE_READINESS",
    label: "Timetable Status Report",
    description: "Publication, period population and conflict status for every section.",
  },
  {
    id: "DAILY_ATTENDANCE",
    label: "Attendance Completion Report",
    description: "Attendance submission status for the selected operational date.",
  },
  {
    id: "MARKS_COMPLETION",
    label: "Marks Completion Report",
    description: "Submitted and pending marks registers for each class section.",
  },
  {
    id: "ATTENDANCE_HISTORY",
    label: "Attendance Trend Report",
    description: "Submitted sessions and student attendance totals across the selected period.",
  },
  {
    id: "ASSESSMENT_RESULTS",
    label: "Assessment Performance Report",
    description: "Test-wise submission, recording, pass/fail and average results by subject.",
  },
  {
    id: "PERIOD_COMPARISON",
    label: "Attendance Comparison Report",
    description: "Compare the selected attendance period with the immediately preceding period.",
  },
];

const departmentReports: typeof reports = [
  {
    id: "SECTION_READINESS",
    label: "Department Academic Summary",
    description: "Attendance, marks completion, timetable status and pending actions by section.",
  },
  {
    id: "EXCEPTION_REGISTER",
    label: "Pending Academic Actions",
    description:
      "Unique attendance, marks, timetable, allocation and workload issues for HOD action.",
  },
  {
    id: "ATTENDANCE_HISTORY",
    label: "Attendance Trend Report",
    description: "Submitted sessions and student attendance totals across the selected period.",
  },
  {
    id: "ASSESSMENT_RESULTS",
    label: "Assessment Performance Report",
    description: "Test-wise submission, recording, pass/fail and average results by subject.",
  },
  {
    id: "PERIOD_COMPARISON",
    label: "Attendance Comparison Report",
    description: "Compare the selected attendance period with the immediately preceding period.",
  },
  ...reports.filter((report) =>
    ["FACULTY_WORKLOAD", "TIMETABLE_READINESS", "DAILY_ATTENDANCE", "MARKS_COMPLETION"].includes(
      report.id,
    ),
  ),
];

const titleCase = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const classSection = (className: string, sectionName?: string) =>
  [className, sectionName].filter(Boolean).join(" · ");

const percentage = (part: number, total: number) =>
  total ? `${Math.round((part * 1000) / total) / 10}%` : "Not available";

const issueCategory = (code: string) => {
  const normalized = code.toUpperCase();
  if (normalized.includes("ATTENDANCE")) return "Attendance";
  if (normalized.includes("MARK")) return "Marks";
  if (normalized.includes("TIMETABLE")) return "Timetable";
  if (normalized.includes("ALLOCAT") || normalized.includes("COVERAGE")) {
    return "Subject allocation";
  }
  if (normalized.includes("WORKLOAD")) return "Faculty workload";
  return titleCase(code);
};

const isoDate = (value: Date) => value.toISOString().slice(0, 10);
const validReportDate = (value: string) => {
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && isoDate(date) === value;
};
const shiftDate = (value: string, days: number) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
};
const daysBetween = (from: string, to: string) =>
  Math.max(
    1,
    Math.round(
      (new Date(`${to}T00:00:00.000Z`).getTime() - new Date(`${from}T00:00:00.000Z`).getTime()) /
        86_400_000,
    ) + 1,
  );

const historyTotals = (items: TeacherDepartmentWorkspace["attendanceHistory"]) => {
  const present = items.reduce((sum, item) => sum + item.presentStudents, 0);
  const absent = items.reduce((sum, item) => sum + item.absentStudents, 0);
  return {
    sessions: items.reduce((sum, item) => sum + item.submittedSessions, 0),
    sections: items.reduce((sum, item) => sum + item.submittedSections, 0),
    present,
    absent,
    rate: percentage(present, present + absent),
  };
};

function statusTone(status?: string): "success" | "warning" | "danger" | "neutral" {
  if (["Ready", "Published", "Submitted", "Complete", "Balanced"].includes(status ?? "")) {
    return "success";
  }
  if (["Unassigned", "Overload", "Conflict", "Action required"].includes(status ?? ""))
    return "danger";
  if (status) return "warning";
  return "neutral";
}

export function ScopedAcademicReports({
  data,
  page,
}: {
  data: TeacherDepartmentWorkspace;
  page: TeacherPageDefinition;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const requestedSectionId =
    (location.state as { sectionId?: string } | null)?.sectionId ?? searchParams.get("section");
  const [reportType, setReportType] = useState<ScopedReportType>(() => {
    const requested = searchParams.get("report") as ScopedReportType | null;
    if (requested) return requested;
    const filter = searchParams.get("filter");
    if (filter === "attendance-pending") return "DAILY_ATTENDANCE";
    if (filter === "marks-pending") return "MARKS_COMPLETION";
    return "SECTION_READINESS";
  });
  const availableReports = page.id === "dept_reports" ? departmentReports : reports;
  const selectedReport =
    availableReports.find((report) => report.id === reportType) ?? availableReports[0]!;
  const scopeLabel =
    [data.scope.programName, data.scope.campusName].filter(Boolean).join(" · ") ||
    data.scope.campusName;
  const pendingMarks = data.completion.reduce((total, item) => total + item.marksPending, 0);
  const periodFrom = searchParams.get("from") ?? data.date;
  const periodTo = searchParams.get("to") ?? data.date;
  const reportScopeKey = [
    data.scope.responsibilityId,
    data.scope.campusId,
    data.scope.academicUnitId ?? "",
    data.scope.programId ?? "",
    data.academicYear.id,
    data.date,
  ].join("|");
  const reportContextKey = [reportScopeKey, reportType, periodFrom, periodTo].join("|");
  const usesDateRange = reportType === "ATTENDANCE_HISTORY" || reportType === "PERIOD_COMPARISON";
  const invalidRange =
    usesDateRange &&
    (!validReportDate(periodFrom) ||
      !validReportDate(periodTo) ||
      periodFrom > periodTo ||
      periodTo > data.date);
  const [history, setHistory] = useState<{
    current: TeacherDepartmentWorkspace["attendanceHistory"];
    previous: TeacherDepartmentWorkspace["attendanceHistory"];
  } | null>(null);
  const reportRequest = useRef(0);
  const [visibleCount, setVisibleCount] = useState<number | null>(null);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [generatedContextKey, setGeneratedContextKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const previousReportScopeKey = useRef(reportScopeKey);
  const currentGeneratedAt = generatedContextKey === reportContextKey ? generatedAt : null;

  useEffect(() => {
    const requested = searchParams.get("report") as ScopedReportType | null;
    if (requested && availableReports.some((report) => report.id === requested)) {
      setReportType(requested);
      return;
    }
    const filter = searchParams.get("filter");
    if (filter === "attendance-pending") setReportType("DAILY_ATTENDANCE");
    else if (filter === "marks-pending") setReportType("MARKS_COMPLETION");
  }, [availableReports, searchParams]);

  useEffect(() => {
    setGeneratedAt(null);
    setGeneratedContextKey(null);
    setGenerationError(null);
    setGenerating(false);
    setHistory(null);
    return () => {
      reportRequest.current += 1;
    };
  }, [reportContextKey]);

  useEffect(() => {
    if (previousReportScopeKey.current === reportScopeKey) return;
    previousReportScopeKey.current = reportScopeKey;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("section");
        for (const key of [...next.keys()]) {
          if (key.startsWith("table_")) next.delete(key);
        }
        return next;
      },
      { replace: true, state: location.state },
    );
  }, [location.state, reportScopeKey, setSearchParams]);

  const generateReport = async () => {
    if (invalidRange || generating) return;
    const request = ++reportRequest.current;
    setGenerationError(null);
    if (!usesDateRange) {
      setGeneratedAt(new Date());
      setGeneratedContextKey(reportContextKey);
      return;
    }
    setGenerating(true);
    setGeneratedAt(null);
    setGeneratedContextKey(null);
    setHistory(null);
    const loader =
      page.id === "dept_reports"
        ? getTeacherDepartmentWorkspace
        : page.id === "coord_reports"
          ? getTeacherCoordinationWorkspace
          : getTeacherLeadershipWorkspace;
    const loadPeriod = (dateFrom: string, dateTo: string) =>
      loader(
        {
          academicYearId: data.academicYear.id,
          ...(page.id === "leadership_reports"
            ? { campusId: data.scope.campusId }
            : { responsibilityId: data.scope.responsibilityId }),
          date: dateTo,
          dateFrom,
          dateTo,
        },
        { refresh: true },
      );
    try {
      const [current, previous] = await Promise.all([
        loadPeriod(periodFrom, periodTo),
        reportType === "PERIOD_COMPARISON"
          ? loadPeriod(
              shiftDate(periodFrom, -daysBetween(periodFrom, periodTo)),
              shiftDate(periodFrom, -1),
            )
          : null,
      ]);
      if (request !== reportRequest.current) return;
      setHistory({
        current: current.attendanceHistory,
        previous: previous?.attendanceHistory ?? [],
      });
      setGeneratedAt(new Date());
      setGeneratedContextKey(reportContextKey);
    } catch (value) {
      if (request !== reportRequest.current) return;
      setGenerationError(
        value instanceof Error ? value.message : "Unable to generate the attendance report.",
      );
    } finally {
      if (request === reportRequest.current) setGenerating(false);
    }
  };
  const exceptionRows = useMemo<ReportRow[]>(() => {
    const backendIssues: ReportRow[] = data.issues.map((item, index) => ({
      id: `${item.code}-${index}`,
      category: issueCategory(item.code),
      scope: item.scope,
      severity: titleCase(item.severity),
      status: item.severity === "ERROR" ? "Action required" : "Review",
      action: item.action,
      subject: item.title,
    }));
    const attendanceIssues: ReportRow[] = data.completion
      .filter((item) => item.attendanceStatus !== "SUBMITTED")
      .map((item) => ({
        id: `attendance-${item.sectionId}`,
        category: "Attendance",
        scope: classSection(item.className, item.sectionName),
        severity: "Warning",
        status: "Action required",
        action: "Follow up with assigned faculty",
        subject: "Attendance has not been submitted for the operational date",
      }));
    const marksIssues: ReportRow[] = data.completion
      .filter((item) => item.marksPending > 0)
      .map((item) => ({
        id: `marks-${item.sectionId}`,
        category: "Marks",
        scope: classSection(item.className, item.sectionName),
        severity: "Warning",
        status: "Action required",
        action: `Review ${item.marksPending} pending marks registers`,
        subject: "Marks submission is incomplete",
      }));
    const allocationIssues: ReportRow[] = data.coverage
      .filter((item) => item.status !== "READY")
      .map((item) => ({
        id: `allocation-${item.subjectOfferingId}`,
        category: "Subject allocation",
        scope: `${classSection(item.className, item.sectionName)} · ${item.subjectName}`,
        severity: item.status === "UNASSIGNED" ? "Error" : "Warning",
        status: "Action required",
        action: item.status === "UNASSIGNED" ? "Assign faculty" : "Complete scheduled periods",
        subject:
          item.status === "UNASSIGNED"
            ? "Subject has no assigned faculty"
            : "Required periods are incomplete",
      }));
    const timetableIssues: ReportRow[] = data.timetables
      .filter((item) => item.status !== "PUBLISHED" || item.conflictCount > 0)
      .map((item) => ({
        id: `timetable-${item.sectionId}`,
        category: "Timetable",
        scope: classSection(item.className, item.sectionName),
        severity: item.conflictCount > 0 ? "Error" : "Warning",
        status: "Action required",
        action: item.conflictCount > 0 ? "Resolve timetable conflicts" : "Publish timetable",
        subject:
          item.conflictCount > 0
            ? `${item.conflictCount} timetable conflicts detected`
            : "Timetable is not published",
      }));
    const workloadIssues: ReportRow[] = data.faculty
      .filter((item) => item.scheduledPeriods !== item.requiredPeriods)
      .map((item) => ({
        id: `workload-${item.employeeId}`,
        category: "Faculty workload",
        scope: item.fullName,
        severity: item.scheduledPeriods > item.requiredPeriods ? "Error" : "Warning",
        status: "Action required",
        action: "Review weekly teaching allocation",
        subject:
          item.scheduledPeriods > item.requiredPeriods
            ? `${item.scheduledPeriods - item.requiredPeriods} periods over required load`
            : `${item.requiredPeriods - item.scheduledPeriods} periods below required load`,
      }));
    const candidates = [
      ...backendIssues,
      ...attendanceIssues,
      ...marksIssues,
      ...allocationIssues,
      ...timetableIssues,
      ...workloadIssues,
    ];
    const unique = new Map<string, ReportRow>();
    candidates.forEach((row) => {
      const [filterClass = "", filterSection = ""] = String(row.scope ?? "").split(" · ");
      const scopedRow =
        filterClass && !row.filterClass ? { ...row, filterClass, filterSection } : row;
      const key = `${row.category}|${row.scope}`.toLowerCase();
      const current = unique.get(key);
      if (!current || row.severity === "Error") unique.set(key, scopedRow);
    });
    return [...unique.values()];
  }, [data]);
  const operationalExceptionCount = exceptionRows.length;

  const rows = useMemo<ReportRow[]>(() => {
    if (reportType === "ATTENDANCE_HISTORY") {
      return (history?.current ?? []).map((item) => {
        const total = item.presentStudents + item.absentStudents;
        return {
          id: item.date,
          reportDate: formatAppDate(item.date),
          submittedSections: item.submittedSections,
          submittedSessions: item.submittedSessions,
          present: item.presentStudents,
          absent: item.absentStudents,
          completionRate: percentage(item.presentStudents, total),
          status: item.submittedSessions > 0 ? "Submitted" : "No submissions",
        };
      });
    }
    if (reportType === "ASSESSMENT_RESULTS") {
      return data.assessments.map((item) => ({
        id: item.id,
        assessment: item.assessmentName,
        assessmentDate: formatAppDate(item.assessmentDate),
        classSection: classSection(item.className, item.sectionName),
        filterClass: item.className,
        filterSection: item.sectionName ?? "",
        subject: item.subjectName,
        faculty: item.facultyNames.join(", ") || "Unassigned",
        maximumMarks: item.maximumMarks,
        recorded: item.recorded,
        absent: item.absent,
        marksPending: item.pending,
        passed: item.passed,
        failed: item.failed,
        average: item.averagePercentage == null ? "Not available" : `${item.averagePercentage}%`,
        status: titleCase(item.status),
        action:
          item.status === "LOCKED" || item.status === "APPROVED"
            ? "No action"
            : item.status === "NOT_STARTED"
              ? "Start marks entry"
              : "Complete assessment workflow",
      }));
    }
    if (reportType === "PERIOD_COMPARISON") {
      if (!history || invalidRange) return [];
      const current = historyTotals(history.current);
      const previous = historyTotals(history.previous);
      const span = daysBetween(periodFrom, periodTo);
      const previousTo = shiftDate(periodFrom, -1);
      const previousFrom = shiftDate(previousTo, -(span - 1));
      return [
        {
          id: "current-period",
          period: `${formatAppDate(periodFrom)} to ${formatAppDate(periodTo)}`,
          submittedSessions: current.sessions,
          submittedSections: current.sections,
          present: current.present,
          absent: current.absent,
          completionRate: current.rate,
          status: "Current period",
        },
        {
          id: "previous-period",
          period: `${formatAppDate(previousFrom)} to ${formatAppDate(previousTo)}`,
          submittedSessions: previous.sessions,
          submittedSections: previous.sections,
          present: previous.present,
          absent: previous.absent,
          completionRate: previous.rate,
          status: "Previous period",
        },
      ];
    }
    if (reportType === "EXCEPTION_REGISTER") return exceptionRows;
    if (reportType === "FACULTY_WORKLOAD") {
      return data.faculty.map((item) => {
        const difference = item.requiredPeriods - item.scheduledPeriods;
        return {
          id: item.employeeId,
          faculty: item.fullName,
          designation: item.designation ?? "Not recorded",
          teachingGroups: item.assignmentCount,
          requiredPeriods: item.requiredPeriods,
          scheduledPeriods: item.scheduledPeriods,
          periodBalance:
            difference > 0
              ? `${difference} available`
              : difference < 0
                ? `${Math.abs(difference)} over`
                : "Balanced",
          status: difference < 0 ? "Overload" : difference > 0 ? "Capacity available" : "Balanced",
        };
      });
    }
    if (reportType === "TIMETABLE_READINESS") {
      return data.timetables.map((item) => ({
        id: item.sectionId,
        classSection: classSection(item.className, item.sectionName),
        filterClass: item.className,
        filterSection: item.sectionName,
        version: item.versionName ?? "Not created",
        timetable: titleCase(item.status),
        timetablePeriods: item.entryCount,
        conflicts: item.conflictCount,
        workingDays: item.workingDays.length,
        status:
          item.conflictCount > 0
            ? "Conflict"
            : item.status === "PUBLISHED"
              ? "Published"
              : "Pending publication",
        action:
          item.conflictCount > 0
            ? "Resolve timetable conflicts"
            : item.status === "PUBLISHED"
              ? "No action"
              : "Publish timetable",
      }));
    }
    if (reportType === "DAILY_ATTENDANCE") {
      return data.completion.map((item) => ({
        id: item.sectionId,
        reportDate: formatAppDate(data.date),
        classSection: classSection(item.className, item.sectionName),
        filterClass: item.className,
        filterSection: item.sectionName,
        attendance: titleCase(item.attendanceStatus),
        submittedSessions: item.submittedAttendanceSessions,
        status: item.attendanceStatus === "SUBMITTED" ? "Submitted" : "Pending",
        action:
          item.attendanceStatus === "SUBMITTED" ? "No action" : "Follow up with assigned faculty",
      }));
    }
    if (reportType === "MARKS_COMPLETION") {
      return data.completion.map((item) => {
        const total = item.marksSubmitted + item.marksPending;
        return {
          id: item.sectionId,
          classSection: classSection(item.className, item.sectionName),
          filterClass: item.className,
          filterSection: item.sectionName,
          marksSubmitted: item.marksSubmitted,
          marksPending: item.marksPending,
          completionRate: percentage(item.marksSubmitted, total),
          status: item.marksPending === 0 ? "Complete" : "Pending",
          action: item.marksPending === 0 ? "No action" : "Review pending marks registers",
        };
      });
    }
    return data.completion.map((item) => {
      const timetable = data.timetables.find((candidate) => candidate.sectionId === item.sectionId);
      const attention =
        timetable?.status !== "PUBLISHED" ||
        item.attendanceStatus !== "SUBMITTED" ||
        item.marksPending > 0;
      return {
        id: item.sectionId,
        classSection: classSection(item.className, item.sectionName),
        filterClass: item.className,
        filterSection: item.sectionName,
        timetable: timetable ? titleCase(timetable.status) : "Not created",
        attendance: titleCase(item.attendanceStatus),
        marks: `${item.marksSubmitted} submitted · ${item.marksPending} pending`,
        status: attention ? "Attention required" : "Ready",
        action: attention ? "Review incomplete academic operations" : "No action",
      };
    });
  }, [history, invalidRange, data, exceptionRows, periodFrom, periodTo, reportType]);

  const columns = useMemo<WorkspaceTableColumn<ReportRow>[]>(() => {
    const statusColumn: WorkspaceTableColumn<ReportRow> = {
      key: "status",
      label: "Status",
      render: (row) => (
        <WorkspaceStatus tone={statusTone(row.status)}>{row.status ?? "Unknown"}</WorkspaceStatus>
      ),
    };
    if (reportType === "ATTENDANCE_HISTORY") {
      return [
        { key: "reportDate", label: "Date" },
        { key: "submittedSections", label: "Sections submitted" },
        { key: "submittedSessions", label: "Sessions submitted" },
        { key: "present", label: "Present" },
        { key: "absent", label: "Absent" },
        { key: "completionRate", label: "Attendance rate" },
        statusColumn,
      ];
    }
    if (reportType === "ASSESSMENT_RESULTS") {
      return [
        { key: "assessment", label: "Assessment / test" },
        { key: "assessmentDate", label: "Test date" },
        { key: "classSection", label: "Class / section" },
        { key: "subject", label: "Subject" },
        { key: "faculty", label: "Faculty" },
        { key: "maximumMarks", label: "Maximum marks" },
        { key: "recorded", label: "Recorded" },
        { key: "absent", label: "Absent" },
        { key: "marksPending", label: "Pending" },
        { key: "passed", label: "Passed" },
        { key: "failed", label: "Failed" },
        { key: "average", label: "Average" },
        statusColumn,
        { key: "action", label: "Required action" },
      ];
    }
    if (reportType === "PERIOD_COMPARISON") {
      return [
        { key: "period", label: "Period" },
        { key: "submittedSections", label: "Sections submitted" },
        { key: "submittedSessions", label: "Sessions submitted" },
        { key: "present", label: "Present" },
        { key: "absent", label: "Absent" },
        { key: "completionRate", label: "Attendance rate" },
        statusColumn,
      ];
    }
    if (reportType === "EXCEPTION_REGISTER") {
      return [
        { key: "subject", label: "Issue" },
        { key: "category", label: "Category" },
        { key: "scope", label: "Affected scope" },
        { key: "severity", label: "Severity" },
        statusColumn,
        { key: "action", label: "Required action" },
      ];
    }
    if (reportType === "FACULTY_WORKLOAD") {
      return [
        { key: "faculty", label: "Faculty" },
        { key: "designation", label: "Designation" },
        { key: "teachingGroups", label: "Teaching groups" },
        { key: "requiredPeriods", label: "Required periods" },
        { key: "scheduledPeriods", label: "Scheduled periods" },
        { key: "periodBalance", label: "Capacity balance" },
        statusColumn,
      ];
    }
    if (reportType === "TIMETABLE_READINESS") {
      return [
        { key: "classSection", label: "Class / section" },
        { key: "version", label: "Timetable version" },
        { key: "timetable", label: "Publication" },
        { key: "timetablePeriods", label: "Periods" },
        { key: "workingDays", label: "Working days" },
        { key: "conflicts", label: "Conflicts" },
        statusColumn,
        { key: "action", label: "Required action" },
      ];
    }
    if (reportType === "DAILY_ATTENDANCE") {
      return [
        { key: "reportDate", label: "Date" },
        { key: "classSection", label: "Class / section" },
        { key: "attendance", label: "Attendance state" },
        { key: "submittedSessions", label: "Submitted sessions" },
        statusColumn,
        { key: "action", label: "Required action" },
      ];
    }
    if (reportType === "MARKS_COMPLETION") {
      return [
        { key: "classSection", label: "Class / section" },
        { key: "marksSubmitted", label: "Submitted registers" },
        { key: "marksPending", label: "Pending registers" },
        { key: "completionRate", label: "Completion" },
        statusColumn,
        { key: "action", label: "Required action" },
      ];
    }
    return [
      { key: "classSection", label: "Class / section" },
      { key: "timetable", label: "Timetable" },
      { key: "attendance", label: "Attendance today" },
      { key: "marks", label: "Marks completion" },
      statusColumn,
      { key: "action", label: "Required action" },
    ];
  }, [reportType]);

  const updateReportType = (nextType: ScopedReportType) => {
    setGeneratedAt(null);
    setReportType(nextType);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("report", nextType);
        next.delete("filter");
        next.delete("section");
        for (const key of [...next.keys()]) {
          if (key.startsWith("table_")) next.delete(key);
        }
        if (["ATTENDANCE_HISTORY", "PERIOD_COMPARISON"].includes(nextType) && !next.get("from")) {
          next.set("period", "MONTH");
          next.set("from", `${data.date.slice(0, 7)}-01`);
          next.set("to", data.date);
        }
        return next;
      },
      { state: location.state },
    );
  };
  const updatePeriod = (preset: string) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("period", preset);
        if (preset === "TODAY") {
          next.set("from", data.date);
          next.set("to", data.date);
        } else if (preset === "WEEK") {
          next.set("from", shiftDate(data.date, -6));
          next.set("to", data.date);
        } else if (preset === "MONTH") {
          next.set("from", `${data.date.slice(0, 7)}-01`);
          next.set("to", data.date);
        } else {
          if (!next.get("from")) next.set("from", data.date);
          if (!next.get("to")) next.set("to", data.date);
        }
        return next;
      },
      { state: location.state },
    );
  };
  const initialTableFilters = useMemo(() => {
    const initial: Record<string, string> = {};
    const section = data.completion.find((item) => item.sectionId === requestedSectionId);
    if (section) {
      initial.filterClass = section.className;
      initial.filterSection = section.sectionName;
    }
    const legacyClassSection = searchParams.get("table_classSection");
    if (legacyClassSection) {
      const [className = "", sectionName = ""] = legacyClassSection.split(" · ");
      initial.filterClass ||= className;
      initial.filterSection ||= sectionName;
    }
    const filter = searchParams.get("filter");
    if (filter === "attendance-pending" || filter === "marks-pending") initial.status = "Pending";
    if (filter === "attention") initial.status = "Attention required";
    for (const key of [
      "filterClass",
      "filterSection",
      "subject",
      "faculty",
      "assessment",
      "category",
      "severity",
      "status",
    ]) {
      const value = searchParams.get(`table_${key}`);
      if (value) initial[key] = value;
    }
    return initial;
  }, [data.completion, requestedSectionId, searchParams]);
  const persistTableFilters = (filters: Record<string, string>) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const key of [
          "filterClass",
          "filterSection",
          "subject",
          "faculty",
          "assessment",
          "category",
          "severity",
          "status",
        ]) {
          const value = filters[key];
          if (value) next.set(`table_${key}`, value);
          else next.delete(`table_${key}`);
        }
        return next;
      },
      { replace: true, state: location.state },
    );
  };

  return (
    <div className="space-y-5">
      <WorkspaceSurface>
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)] lg:items-end">
          <div className="min-w-0">
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
              Report type
            </span>
            <ChoiceSelect
              aria-label="Report type"
              value={reportType}
              onValueChange={(choice) => updateReportType(choice as ScopedReportType)}
              options={availableReports.map(({ id, label }) => ({ value: id, label }))}
            />
          </div>
          <div className="flex items-end justify-start lg:justify-end">
            <WorkspaceButton
              variant="primary"
              icon={BarChart3}
              disabled={generating || invalidRange}
              onClick={() => void generateReport()}
            >
              {generating ? "Generating report..." : "Generate report"}
            </WorkspaceButton>
          </div>
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:col-span-2 xl:grid-cols-4">
            <div>
              <dt className="font-bold uppercase tracking-wide text-slate-400">Scope</dt>
              <dd className="mt-1 font-semibold text-slate-800">{scopeLabel}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wide text-slate-400">Academic year</dt>
              <dd className="mt-1 font-semibold text-slate-800">{data.academicYear.name}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wide text-slate-400">Access</dt>
              <dd className="mt-1 font-semibold text-slate-800">{page.title}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wide text-slate-400">As of</dt>
              <dd className="mt-1 font-semibold text-slate-800">{formatAppDate(data.date)}</dd>
            </div>
          </dl>
        </div>
      </WorkspaceSurface>

      {usesDateRange ? (
        <WorkspaceSurface>
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="min-w-0">
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                Period
              </span>
              <ChoiceSelect
                aria-label="Report period"
                value={searchParams.get("period") ?? "CUSTOM"}
                onValueChange={(choice) => updatePeriod(choice)}
                options={[
                  { value: "TODAY", label: "Today" },
                  { value: "WEEK", label: "Last 7 days" },
                  { value: "MONTH", label: "This month" },
                  { value: "CUSTOM", label: "Custom range" },
                ]}
              />
            </div>
            <div className="min-w-0">
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                From
              </span>
              <Input
                aria-label="Report date from"
                type="date"
                value={periodFrom}
                max={periodTo}
                onChange={(event) =>
                  setSearchParams(
                    (current) => {
                      const next = new URLSearchParams(current);
                      next.set("period", "CUSTOM");
                      next.set("from", event.target.value);
                      return next;
                    },
                    { state: location.state },
                  )
                }
                className="h-11 bg-white text-sm font-semibold"
              />
            </div>
            <div className="min-w-0">
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                To
              </span>
              <Input
                aria-label="Report date to"
                type="date"
                value={periodTo}
                min={periodFrom}
                max={data.date}
                onChange={(event) =>
                  setSearchParams(
                    (current) => {
                      const next = new URLSearchParams(current);
                      next.set("period", "CUSTOM");
                      next.set("to", event.target.value);
                      return next;
                    },
                    { state: location.state },
                  )
                }
                className="h-11 bg-white text-sm font-semibold"
              />
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-slate-500">
              {invalidRange ? (
                <span role="alert" className="text-rose-700">
                  Choose a start and end date in order, up to {formatAppDate(data.date)}.
                </span>
              ) : (
                <>
                  <CalendarRange size={16} aria-hidden="true" />
                  {daysBetween(periodFrom, periodTo)} calendar day
                  {daysBetween(periodFrom, periodTo) === 1 ? "" : "s"}
                </>
              )}
            </span>
          </div>
        </WorkspaceSurface>
      ) : null}

      {currentGeneratedAt ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <WorkspaceKpi
            label="Faculty"
            value={data.summary.faculty}
            detail="In selected academic scope"
            icon={Users}
          />
          <WorkspaceKpi
            label={page.id === "dept_reports" ? "Sections" : "Class sections"}
            value={data.summary.sections}
            detail={`${data.summary.classes} classes or programs`}
            icon={CalendarDays}
            tone="blue"
          />
          <WorkspaceKpi
            label="Attendance pending"
            value={data.summary.pendingAttendanceSections}
            detail="Sections awaiting attendance submission"
            icon={CalendarCheck}
            tone={data.summary.pendingAttendanceSections ? "amber" : "green"}
          />
          <WorkspaceKpi
            label={page.id === "dept_reports" ? "Open exceptions" : "Pending marks"}
            value={page.id === "dept_reports" ? operationalExceptionCount : pendingMarks}
            detail={
              page.id === "dept_reports"
                ? "Items requiring department follow-up"
                : "Subject registers awaiting marks"
            }
            icon={page.id === "dept_reports" ? FileWarning : ClipboardCheck}
            tone={
              (page.id === "dept_reports" ? operationalExceptionCount : pendingMarks)
                ? "rose"
                : "green"
            }
          />
        </div>
      ) : null}

      <WorkspaceSurface>
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-950">{selectedReport.label}</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {currentGeneratedAt
                ? `${selectedReport.description} Generated ${formatAppDateTime(currentGeneratedAt)}.`
                : "Choose the report type and filters, then select Generate report to create the preview."}
            </p>
          </div>
          {currentGeneratedAt ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              {reportType === "DAILY_ATTENDANCE" || reportType === "ATTENDANCE_HISTORY" ? (
                <CalendarCheck size={14} aria-hidden="true" />
              ) : reportType === "PERIOD_COMPARISON" ? (
                <TrendingUp size={14} aria-hidden="true" />
              ) : (
                <BarChart3 size={14} aria-hidden="true" />
              )}
              {visibleCount !== null && visibleCount !== rows.length ? visibleCount + " of " : ""}
              {rows.length} record{rows.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        {generationError ? (
          <div className="p-4 text-sm font-semibold text-rose-700" role="alert">
            {generationError}
          </div>
        ) : generating ? (
          <div className="p-8 text-center text-sm font-semibold text-slate-500" role="status">
            Generating report...
          </div>
        ) : !currentGeneratedAt ? (
          <div className="p-8 text-center">
            <strong className="block text-sm text-slate-900">Report not generated</strong>
            <p className="mt-1 text-xs font-medium text-slate-500">
              The ERP will show report data only after you select Generate report.
            </p>
          </div>
        ) : (
          <WorkspaceDataTable
            onVisibleCountChange={setVisibleCount}
            reportContext={{
              title: selectedReport.label,
              scope: [
                scopeLabel,
                data.academicYear.name,
                ...(usesDateRange
                  ? [[formatAppDate(periodFrom), formatAppDate(periodTo)].join(" to ")]
                  : []),
              ].join(" · "),
              generatedAt: currentGeneratedAt,
            }}
            rows={rows}
            columns={columns}
            downloadName={`${page.slug}-${reportType.toLowerCase().replaceAll("_", "-")}`}
            initialFilters={initialTableFilters}
            onFiltersChange={persistTableFilters}
            filters={[
              ...(rows.some((row) => row.filterClass)
                ? ([
                    { key: "filterClass", label: "Class" },
                    {
                      key: "filterSection",
                      label: "Section",
                      dependsOn: "filterClass",
                    },
                  ] as const)
                : rows.some((row) => row.classSection)
                  ? ([{ key: "classSection", label: "Class / section" }] as const)
                  : []),
              ...(rows.some((row) => row.subject)
                ? ([
                    {
                      key: "subject",
                      label: reportType === "EXCEPTION_REGISTER" ? "Issue" : "Subject",
                    },
                  ] as const)
                : []),
              ...(rows.some((row) => row.faculty)
                ? ([{ key: "faculty", label: "Faculty" }] as const)
                : []),
              ...(rows.some((row) => row.assessment)
                ? ([{ key: "assessment", label: "Assessment / test" }] as const)
                : []),
              ...(rows.some((row) => row.category)
                ? ([{ key: "category", label: "Category" }] as const)
                : []),
              ...(rows.some((row) => row.severity)
                ? ([{ key: "severity", label: "Severity" }] as const)
                : []),
              ...(rows.some((row) => row.status)
                ? ([{ key: "status", label: "Status" }] as const)
                : []),
            ]}
          />
        )}
      </WorkspaceSurface>
    </div>
  );
}
