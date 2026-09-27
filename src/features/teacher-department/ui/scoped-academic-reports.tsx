import {
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { TeacherPageDefinition } from "../../teacher-workspace/model/teacher-workspace.types";
import {
  WorkspaceDataTable,
  WorkspaceKpi,
  WorkspaceStatus,
  WorkspaceSurface,
  type WorkspaceTableColumn,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";
import type { TeacherDepartmentWorkspace } from "../model/teacher-department.types";

type ScopedReportType =
  | "SECTION_READINESS"
  | "TEACHING_COVERAGE"
  | "FACULTY_WORKLOAD"
  | "TIMETABLE_READINESS"
  | "DAILY_ATTENDANCE"
  | "MARKS_COMPLETION";

interface ReportRow {
  id: string;
  classSection?: string;
  subject?: string;
  faculty?: string;
  designation?: string;
  teachingGroups?: number;
  requiredPeriods?: number;
  scheduledPeriods?: number;
  periodBalance?: string;
  coverage?: string;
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
}

const reports: Array<{
  id: ScopedReportType;
  label: string;
  description: string;
}> = [
  {
    id: "SECTION_READINESS",
    label: "Academic Readiness by Section",
    description:
      "Coverage, timetable, attendance and marks readiness for every class section in scope.",
  },
  {
    id: "TEACHING_COVERAGE",
    label: "Teaching Coverage Report",
    description:
      "Subject allocation and scheduled-period completion, including unassigned offerings.",
  },
  {
    id: "FACULTY_WORKLOAD",
    label: "Faculty Workload Report",
    description: "Required and scheduled teaching periods with available capacity and overloads.",
  },
  {
    id: "TIMETABLE_READINESS",
    label: "Timetable Readiness Report",
    description: "Publication, period population and conflict status for every section.",
  },
  {
    id: "DAILY_ATTENDANCE",
    label: "Daily Attendance Completion",
    description: "Attendance submission status for the selected operational date.",
  },
  {
    id: "MARKS_COMPLETION",
    label: "Marks Submission Completion",
    description: "Submitted and pending marks registers for each class section.",
  },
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

function statusTone(status?: string): "success" | "warning" | "danger" | "neutral" {
  if (["Ready", "Published", "Submitted", "Complete", "Balanced"].includes(status ?? "")) {
    return "success";
  }
  if (["Unassigned", "Overload", "Conflict"].includes(status ?? "")) return "danger";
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
  const [reportType, setReportType] = useState<ScopedReportType>("SECTION_READINESS");
  const selectedReport = reports.find((report) => report.id === reportType)!;
  const scopeLabel =
    [data.scope.programName, data.scope.campusName].filter(Boolean).join(" · ") ||
    data.scope.campusName;
  const readyCoverage = data.coverage.filter((item) => item.status === "READY").length;
  const pendingMarks = data.completion.reduce((total, item) => total + item.marksPending, 0);

  const rows = useMemo<ReportRow[]>(() => {
    if (reportType === "TEACHING_COVERAGE") {
      return data.coverage.map((item) => {
        const deficit = Math.max(0, item.requiredPeriods - item.scheduledPeriods);
        return {
          id: item.subjectOfferingId,
          subject: item.subjectName,
          classSection: classSection(item.className, item.sectionName),
          faculty: item.teacherNames.join(", ") || "Unassigned",
          requiredPeriods: item.requiredPeriods,
          scheduledPeriods: item.scheduledPeriods,
          periodBalance: deficit
            ? `${deficit} short`
            : item.scheduledPeriods > item.requiredPeriods
              ? `${item.scheduledPeriods - item.requiredPeriods} over`
              : "Balanced",
          status:
            item.status === "READY"
              ? "Ready"
              : item.status === "UNASSIGNED"
                ? "Unassigned"
                : "Incomplete",
          action: item.status === "READY" ? "No action" : "Complete teacher allocation",
        };
      });
    }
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
        reportDate: new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(new Date(data.date)),
        classSection: classSection(item.className, item.sectionName),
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
          marksSubmitted: item.marksSubmitted,
          marksPending: item.marksPending,
          completionRate: percentage(item.marksSubmitted, total),
          status: item.marksPending === 0 ? "Complete" : "Pending",
          action: item.marksPending === 0 ? "No action" : "Review pending marks registers",
        };
      });
    }
    return data.completion.map((item) => {
      const sectionCoverage = data.coverage.filter(
        (coverage) =>
          coverage.className === item.className && coverage.sectionName === item.sectionName,
      );
      const ready = sectionCoverage.filter((coverage) => coverage.status === "READY").length;
      const timetable = data.timetables.find((candidate) => candidate.sectionId === item.sectionId);
      const attention =
        ready < sectionCoverage.length ||
        timetable?.status !== "PUBLISHED" ||
        item.attendanceStatus !== "SUBMITTED" ||
        item.marksPending > 0;
      return {
        id: item.sectionId,
        classSection: classSection(item.className, item.sectionName),
        coverage: `${ready} / ${sectionCoverage.length} ready`,
        timetable: timetable ? titleCase(timetable.status) : "Not created",
        attendance: titleCase(item.attendanceStatus),
        marks: `${item.marksSubmitted} submitted · ${item.marksPending} pending`,
        status: attention ? "Attention required" : "Ready",
        action: attention ? "Review incomplete academic operations" : "No action",
      };
    });
  }, [data, reportType]);

  const columns = useMemo<WorkspaceTableColumn<ReportRow>[]>(() => {
    const statusColumn: WorkspaceTableColumn<ReportRow> = {
      key: "status",
      label: "Status",
      render: (row) => (
        <WorkspaceStatus tone={statusTone(row.status)}>{row.status ?? "Unknown"}</WorkspaceStatus>
      ),
    };
    if (reportType === "TEACHING_COVERAGE") {
      return [
        { key: "subject", label: "Subject" },
        { key: "classSection", label: "Class / section" },
        { key: "faculty", label: "Assigned faculty" },
        { key: "requiredPeriods", label: "Required periods" },
        { key: "scheduledPeriods", label: "Scheduled periods" },
        { key: "periodBalance", label: "Difference" },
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
      { key: "coverage", label: "Teaching coverage" },
      { key: "timetable", label: "Timetable" },
      { key: "attendance", label: "Attendance today" },
      { key: "marks", label: "Marks completion" },
      statusColumn,
      { key: "action", label: "Required action" },
    ];
  }, [reportType]);

  return (
    <div className="space-y-5">
      <WorkspaceSurface>
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)] lg:items-end">
          <label>
            <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
              Report format
            </span>
            <select
              aria-label="Report format"
              value={reportType}
              onChange={(event) => setReportType(event.target.value as ScopedReportType)}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
            >
              {reports.map((report) => (
                <option key={report.id} value={report.id}>
                  {report.label}
                </option>
              ))}
            </select>
          </label>
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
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
          </dl>
        </div>
      </WorkspaceSurface>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <WorkspaceKpi
          label="Faculty"
          value={data.summary.faculty}
          detail="In selected academic scope"
          icon={Users}
        />
        <WorkspaceKpi
          label="Class sections"
          value={data.summary.sections}
          detail={`${data.summary.classes} classes or programs`}
          icon={CalendarDays}
          tone="blue"
        />
        <WorkspaceKpi
          label="Teaching coverage"
          value={`${readyCoverage} / ${data.summary.subjectOfferings}`}
          detail={`${data.summary.unassignedOfferings} unassigned offerings`}
          icon={BookOpenCheck}
          tone={data.summary.unassignedOfferings ? "amber" : "green"}
        />
        <WorkspaceKpi
          label="Pending marks"
          value={pendingMarks}
          detail={`${data.summary.pendingAttendanceSections} sections pending attendance`}
          icon={ClipboardCheck}
          tone={pendingMarks ? "rose" : "green"}
        />
      </div>

      <WorkspaceSurface>
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-950">{selectedReport.label}</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">{selectedReport.description}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            {reportType === "DAILY_ATTENDANCE" ? (
              <CalendarCheck size={14} aria-hidden="true" />
            ) : (
              <BarChart3 size={14} aria-hidden="true" />
            )}
            {rows.length} record{rows.length === 1 ? "" : "s"}
          </span>
        </div>
        <WorkspaceDataTable
          rows={rows}
          columns={columns}
          downloadName={`${page.slug}-${reportType.toLowerCase().replaceAll("_", "-")}`}
          filters={[
            ...(rows.some((row) => row.classSection)
              ? ([{ key: "classSection", label: "Class / section" }] as const)
              : []),
            ...(rows.some((row) => row.status)
              ? ([{ key: "status", label: "Status" }] as const)
              : []),
          ]}
        />
      </WorkspaceSurface>
    </div>
  );
}
