import { AlertTriangle, ArrowLeft, CalendarClock, List, Table2 } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { DepartmentTimetableGrid } from "./department-timetable-grid";
import { DepartmentOverview } from "./department-overview";
import { ScopedAcademicReports } from "./scoped-academic-reports";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { appDateInput } from "../../../shared/lib/date-format";
import { formatClockTime } from "../../../shared/lib/time-format";
import type { TeacherPageDefinition } from "../../teacher-workspace/model/teacher-workspace.types";
import { useTeacherWorkspace } from "../../teacher-workspace/model/teacher-workspace-context";
import { ModernSelect } from "../../../shared/ui/select";
import {
  WorkspaceDataTable,
  WorkspaceDetails,
  WorkspacePageHeader,
  WorkspaceStatus,
  WorkspaceSurface,
  type WorkspaceTableColumn,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";
import {
  getTeacherCoordinationWorkspace,
  getTeacherDepartmentWorkspace,
  getTeacherLeadershipWorkspace,
} from "../api/teacher-department.api";
import type {
  DepartmentFaculty,
  TeacherDepartmentWorkspace,
} from "../model/teacher-department.types";
import { getTeacherWorkloadWorkspace } from "../../teacher-workload/api/teacher-workload.api";
import type { TeacherWorkloadWorkspace } from "../../teacher-workload/model/teacher-workload.types";

interface DepartmentRow {
  id: string;
  facultyId?: string;
  facultyName?: string;
  department?: string;
  designation?: string;
  teachingSummary?: string;
  periodSummary?: string;
  allocationStatus?: string;
  subjects?: string;
  classes?: string;
  required?: number;
  scheduled?: number;
  record?: string;
  scope?: string;
  owner?: string;
  allocation?: string;
  status?: string;
  action?: string;
  className?: string;
  sectionName?: string;
  subjectCoverage?: string;
  timetableStatus?: string;
  attendanceStatus?: string;
  attendanceSessions?: number;
  marksStatus?: string;
  marksPending?: number;
  timetableEntries?: number;
  conflicts?: number;
  deficit?: number;
}

type FacultyDetailTab = "PROFILE" | "WORKLOAD";
type FacultyScheduleView = "TABLE" | "LIST";

const teachingDays = [
  ["MONDAY", "Monday"],
  ["TUESDAY", "Tuesday"],
  ["WEDNESDAY", "Wednesday"],
  ["THURSDAY", "Thursday"],
  ["FRIDAY", "Friday"],
  ["SATURDAY", "Saturday"],
] as const;

const facultyPageIds = new Set(["dept_faculty", "coord_allocation", "leadership_faculty"]);
const academicOverviewPageIds = new Set(["academic_overview"]);
const completionPageIds = new Set(["coord_attendance", "coord_marks", "attendance_timetable_mon"]);
const reportPageIds = new Set(["dept_reports", "coord_reports", "leadership_reports"]);

const today = () => appDateInput();
const daysBefore = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
};

export function TeacherDepartmentPage({ page }: { page: TeacherPageDefinition }) {
  const { workspace, workspaceLoading, workspaceError, operatingContext } = useTeacherWorkspace();
  const [data, setData] = useState<TeacherDepartmentWorkspace | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as {
    scopeId?: string;
    sectionId?: string;
    facultyId?: string;
    facultyTab?: FacultyDetailTab;
  } | null;
  const legacyScopeId = searchParams.get("scope") ?? "";
  const legacySectionId = searchParams.get("section") ?? "";
  const responsibilityId = routeState?.scopeId ?? legacyScopeId;
  const reportDate = searchParams.get("date") ?? today();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const loadedContextKey = useRef<string | null>(null);

  // Selected Section for Timetable View
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");
  const selectedFacultyId = routeState?.facultyId ?? searchParams.get("faculty");
  const requestedTab = routeState?.facultyTab ?? searchParams.get("tab");
  const facultyDetailTab: FacultyDetailTab = requestedTab === "WORKLOAD" ? requestedTab : "PROFILE";
  const updateFacultyLocation = (
    facultyId: string | null,
    tab: FacultyDetailTab = "PROFILE",
    replace = false,
  ) => {
    navigate(
      { pathname: location.pathname, search: location.search },
      {
        replace,
        state: {
          ...routeState,
          facultyId: facultyId ?? undefined,
          facultyTab: facultyId ? tab : undefined,
        },
      },
    );
  };
  useEffect(() => {
    if (!legacyScopeId && !legacySectionId && !searchParams.get("faculty")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("scope");
    next.delete("section");
    next.delete("faculty");
    next.delete("tab");
    navigate(
      { pathname: location.pathname, search: next.toString() },
      {
        replace: true,
        state: {
          ...routeState,
          ...(legacyScopeId ? { scopeId: legacyScopeId } : {}),
          ...(legacySectionId ? { sectionId: legacySectionId } : {}),
          ...(searchParams.get("faculty") ? { facultyId: searchParams.get("faculty")! } : {}),
          ...(searchParams.get("tab") ? { facultyTab: searchParams.get("tab") } : {}),
        },
      },
    );
  }, [legacyScopeId, legacySectionId, location.pathname, navigate, routeState, searchParams]);
  useEffect(() => {
    if (
      selectedFacultyId &&
      requestedTab &&
      requestedTab !== "PROFILE" &&
      requestedTab !== "WORKLOAD"
    ) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set("faculty", selectedFacultyId);
          next.set("tab", "PROFILE");
          return next;
        },
        { replace: true },
      );
    }
  }, [requestedTab, selectedFacultyId, setSearchParams]);
  const isFacultyPage = facultyPageIds.has(page.id);
  const isOverviewPage = ["dept_overview", "coord_overview", "leadership_dashboard"].includes(
    page.id,
  );
  const isReportPage = reportPageIds.has(page.id);
  const academicYearId = operatingContext.academicYearId ?? workspace?.academicYear.id;
  const requestContextKey = [
    page.id,
    reportDate,
    academicYearId ?? "",
    responsibilityId || operatingContext.campusId || "",
  ].join(":");
  const displayData = loadedContextKey.current === requestContextKey ? data : null;

  const load = useCallback(async () => {
    if (!academicYearId) return;
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError(null);
    if (loadedContextKey.current !== requestContextKey) {
      setData(null);
      setSelectedSectionId("");
    }
    try {
      const leadership = [
        "leadership_dashboard",
        "academic_overview",
        "leadership_faculty",
        "attendance_timetable_mon",
        "leadership_reports",
      ].includes(page.id);
      const loader = leadership
        ? getTeacherLeadershipWorkspace
        : page.id.startsWith("coord_")
          ? getTeacherCoordinationWorkspace
          : getTeacherDepartmentWorkspace;
      const result = await loader({
        academicYearId,
        ...(responsibilityId
          ? leadership
            ? { campusId: responsibilityId.replace(/^leadership:/, "") }
            : { responsibilityId }
          : operatingContext.campusId
            ? { campusId: operatingContext.campusId }
            : {}),
        date: reportDate,
        ...(isOverviewPage ? { dateFrom: daysBefore(reportDate, 6), dateTo: reportDate } : {}),
      });
      if (requestId !== requestSequence.current) return;
      loadedContextKey.current = requestContextKey;
      setData(result);
      setSelectedSectionId((current) =>
        result.timetables.some((item) => item.sectionId === current)
          ? current
          : (result.timetables[0]?.sectionId ?? ""),
      );
    } catch (value) {
      if (requestId === requestSequence.current) {
        setError(value instanceof Error ? value.message : "Unable to load department workspace");
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [
    academicYearId,
    isOverviewPage,
    page.id,
    reportDate,
    responsibilityId,
    requestContextKey,
    operatingContext.campusId,
  ]);

  useEffect(() => {
    void load();
    return () => {
      requestSequence.current += 1;
    };
  }, [load]);

  // Active section for timetable grid
  const requestedSectionId = searchParams.get("section") ?? selectedSectionId;
  const activeSectionTimetable = useMemo(() => {
    if (!displayData?.timetables.length) return null;
    const candidates =
      searchParams.get("filter") === "unpublished"
        ? displayData.timetables.filter((item) => item.status !== "PUBLISHED")
        : displayData.timetables;
    return candidates.find((t) => t.sectionId === requestedSectionId) ?? candidates[0] ?? null;
  }, [displayData?.timetables, requestedSectionId, searchParams]);

  const allRows = useMemo<DepartmentRow[]>(() => {
    if (!displayData) return [];
    if (isFacultyPage) {
      return displayData.faculty.map((item) => ({
        id: item.employeeId,
        facultyId: item.employeeCode,
        facultyName: item.fullName,
        department: item.department ?? "Not assigned",
        designation: item.designation ?? "Not assigned",
        teachingSummary:
          [...new Set(item.allocations.map((allocation) => allocation.subjectName))].join(", ") ||
          "No subject allocation",
        periodSummary: `${item.scheduledPeriods} / ${item.requiredPeriods}`,
        allocationStatus:
          item.scheduledPeriods > item.requiredPeriods
            ? "Over scheduled"
            : item.scheduledPeriods < item.requiredPeriods
              ? "Incomplete"
              : "Ready",
      }));
    }
    if (page.id === "dept_coverage" || page.id === "coord_coverage") {
      return displayData.coverage.map((item) => ({
        id: item.subjectOfferingId,
        record: item.subjectName,
        scope: [item.className, item.sectionName].filter(Boolean).join(" · "),
        owner: item.teacherNames.join(", ") || "Unassigned",
        allocation: `${item.scheduledPeriods} / ${item.requiredPeriods} periods`,
        status:
          item.status === "READY"
            ? "Ready"
            : item.status === "UNASSIGNED"
              ? "Unassigned"
              : "Incomplete",
        action: item.status === "READY" ? "Allocation Ready" : "Assign Faculty",
        deficit: Math.max(0, item.requiredPeriods - item.scheduledPeriods),
      }));
    }
    if (page.id === "dept_workload") {
      return displayData.faculty.map((item) => ({
        id: item.employeeId,
        facultyId: item.employeeCode,
        facultyName: item.fullName,
        subjects:
          [...new Set(item.allocations.map((allocation) => allocation.subjectName))].join(", ") ||
          "Not assigned",
        classes:
          [
            ...new Set(
              item.allocations.map((allocation) =>
                [allocation.className, allocation.sectionName].filter(Boolean).join(" - "),
              ),
            ),
          ].join(", ") || "Not assigned",
        required: item.requiredPeriods,
        scheduled: item.scheduledPeriods,
        status:
          item.scheduledPeriods > item.requiredPeriods
            ? "Overload"
            : item.scheduledPeriods === item.requiredPeriods
              ? "Balanced"
              : "Capacity Available",
        action:
          item.scheduledPeriods < item.requiredPeriods
            ? `${item.requiredPeriods - item.scheduledPeriods} periods free`
            : "Normal load",
      }));
    }
    if (academicOverviewPageIds.has(page.id) || completionPageIds.has(page.id)) {
      return displayData.completion.map((item) => {
        const sectionCoverage = displayData.coverage.filter(
          (coverage) =>
            coverage.className === item.className && coverage.sectionName === item.sectionName,
        );
        const readyOfferings = sectionCoverage.filter(
          (coverage) => coverage.status === "READY",
        ).length;
        const timetable = displayData.timetables.find(
          (candidate) => candidate.sectionId === item.sectionId,
        );
        return {
          id: item.sectionId,
          className: item.className,
          sectionName: item.sectionName,
          subjectCoverage: `${readyOfferings} / ${sectionCoverage.length} assignments recorded`,
          timetableStatus: timetable?.status.replaceAll("_", " ") ?? "NOT CREATED",
          attendanceStatus: item.attendanceStatus,
          attendanceSessions: item.submittedAttendanceSessions,
          marksStatus: `${item.marksSubmitted} submitted · ${item.marksPending} pending`,
          marksPending: item.marksPending,
          timetableEntries: timetable?.entryCount ?? 0,
          conflicts: timetable?.conflictCount ?? 0,
        };
      });
    }
    return displayData.issues.map((item, index) => ({
      id: `${item.code}-${index}`,
      record: item.title,
      scope: item.scope,
      owner: item.code.replaceAll("_", " "),
      allocation: item.action,
      status: item.severity === "ERROR" ? "Action needed" : "Review",
      action: item.action,
    }));
  }, [displayData, isFacultyPage, page.id]);

  const operationalFilter = searchParams.get("filter") ?? "";
  const rows = useMemo(() => {
    let filteredRows = allRows;
    if (operationalFilter === "attention")
      filteredRows = allRows.filter(
        (row) => !["Ready", "Complete", "Balanced"].includes(row.status ?? ""),
      );
    if (operationalFilter === "shortfall")
      filteredRows = allRows.filter((row) => (row.deficit ?? 0) > 0);
    if (operationalFilter === "pending")
      filteredRows = allRows.filter(
        (row) => row.attendanceStatus !== "SUBMITTED" || (row.marksPending ?? 0) > 0,
      );
    if (operationalFilter === "unpublished")
      filteredRows = allRows.filter(
        (row) => row.timetableStatus !== "PUBLISHED" || (row.conflicts ?? 0) > 0,
      );
    const requestedSection = searchParams.get("section");
    return requestedSection && completionPageIds.has(page.id)
      ? filteredRows.filter((row) => row.id === requestedSection)
      : filteredRows;
  }, [allRows, operationalFilter, page.id, searchParams]);

  const columns = useMemo<WorkspaceTableColumn<DepartmentRow>[]>(() => {
    if (isFacultyPage) {
      return [
        {
          key: "facultyName",
          label: "Faculty",
          render: (row) => (
            <div>
              <strong className="block text-xs text-slate-950">{row.facultyName}</strong>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                {[row.facultyId, row.designation].filter(Boolean).join(" · ")}
              </span>
            </div>
          ),
        },
        { key: "teachingSummary", label: "Subjects" },
        { key: "periodSummary", label: "Scheduled / Required" },
        {
          key: "allocationStatus",
          label: "Allocation",
          render: (row) => (
            <WorkspaceStatus
              tone={
                row.allocationStatus === "Ready"
                  ? "success"
                  : row.allocationStatus === "Over scheduled"
                    ? "danger"
                    : "warning"
              }
            >
              {row.allocationStatus ?? "Unknown"}
            </WorkspaceStatus>
          ),
        },
        { key: "department", label: "Department" },
      ];
    }
    if (page.id === "dept_workload") {
      return [
        { key: "facultyId", label: "Faculty ID" },
        { key: "facultyName", label: "Faculty Name" },
        { key: "subjects", label: "Subjects" },
        { key: "classes", label: "Classes & Sections" },
        { key: "required", label: "Required Periods" },
        { key: "scheduled", label: "Scheduled Periods" },
        { key: "status", label: "Allocation Status" },
      ];
    }
    if (academicOverviewPageIds.has(page.id)) {
      return [
        { key: "className", label: "Class / Program" },
        { key: "sectionName", label: "Section / Batch" },
        { key: "subjectCoverage", label: "Subject Coverage" },
        {
          key: "timetableStatus",
          label: "Timetable",
          render: (row) => (
            <WorkspaceStatus tone={row.timetableStatus === "PUBLISHED" ? "success" : "warning"}>
              {row.timetableStatus ?? "NOT CREATED"}
            </WorkspaceStatus>
          ),
        },
        {
          key: "attendanceStatus",
          label: "Attendance Today",
          render: (row) => (
            <WorkspaceStatus tone={row.attendanceStatus === "SUBMITTED" ? "success" : "warning"}>
              {row.attendanceStatus ?? "PENDING"}
            </WorkspaceStatus>
          ),
        },
        { key: "marksStatus", label: "Marks Completion" },
      ];
    }
    if (completionPageIds.has(page.id)) {
      return [
        { key: "className", label: "Class / Program" },
        { key: "sectionName", label: "Section / Batch" },
        {
          key: "attendanceStatus",
          label: "Attendance Today",
          render: (row) => (
            <WorkspaceStatus tone={row.attendanceStatus === "SUBMITTED" ? "success" : "warning"}>
              {row.attendanceStatus ?? "PENDING"}
            </WorkspaceStatus>
          ),
        },
        { key: "attendanceSessions", label: "Submitted Sessions" },
        { key: "marksStatus", label: "Marks Completion" },
        { key: "timetableStatus", label: "Timetable" },
        { key: "timetableEntries", label: "Periods" },
        { key: "conflicts", label: "Conflicts" },
      ];
    }
    return [
      { key: "record", label: "Record / Subject" },
      { key: "scope", label: "Academic Group" },
      { key: "owner", label: "Assigned Faculty" },
      { key: "allocation", label: "Period Allocation" },
      {
        key: "status",
        label: "Status",
        render: (row) => (
          <WorkspaceStatus
            tone={
              ["Complete", "Ready", "PUBLISHED", "Balanced"].includes(row.status ?? "")
                ? "success"
                : ["Unassigned", "Action needed", "Overload"].includes(row.status ?? "")
                  ? "danger"
                  : "warning"
            }
          >
            {row.status ?? "Unknown"}
          </WorkspaceStatus>
        ),
      },
      { key: "action", label: "Next Action" },
    ];
  }, [isFacultyPage, page.id]);

  const selectedFaculty = useMemo(
    () => displayData?.faculty.find((faculty) => faculty.employeeId === selectedFacultyId) ?? null,
    [displayData?.faculty, selectedFacultyId],
  );

  if (workspaceLoading && !workspace) return <LoadingState label="Loading department access" />;
  if (workspaceError) return <ErrorState message={workspaceError} />;
  if (error && !displayData) return <ErrorState message={error} />;
  if (!workspace)
    return (
      <ErrorState message="The authenticated user is not linked to an active teaching employee." />
    );

  const scopeOptions = (displayData?.availableScopes ?? []).map((item) => ({
    label:
      item.campusId === operatingContext.campusId
        ? item.programName || "All programmes"
        : [item.programName, item.campusName].filter(Boolean).join(" · "),
    value: item.responsibilityId,
  }));

  const sectionOptions = (displayData?.timetables ?? []).map((item) => ({
    label: `${item.className} - ${item.sectionName} (${item.entryCount} periods)`,
    value: item.sectionId,
  }));
  const visibleSectionOptions =
    operationalFilter === "unpublished"
      ? sectionOptions.filter((option) =>
          displayData?.timetables.some(
            (item) => item.sectionId === option.value && item.status !== "PUBLISHED",
          ),
        )
      : sectionOptions;

  return (
    <>
      {selectedFaculty ? (
        <FacultyDetailsWorkspace
          key={selectedFaculty.employeeId}
          faculty={selectedFaculty}
          academicYearId={displayData?.academicYear.id ?? workspace.academicYear.id}
          academicYearName={displayData?.academicYear.name ?? workspace.academicYear.name}
          tab={facultyDetailTab}
          onTabChange={(tab) => updateFacultyLocation(selectedFacultyId, tab, true)}
          onClose={() => updateFacultyLocation(null)}
        />
      ) : null}
      <div
        hidden={Boolean(selectedFaculty)}
        className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-5 lg:p-6"
      >
        {selectedFacultyId && !selectedFaculty && !loading && displayData ? (
          <div
            role="status"
            className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            This faculty record is unavailable in the selected scope.
            <button
              type="button"
              className="ml-2 min-h-11 underline"
              onClick={() => updateFacultyLocation(null)}
            >
              Return to records
            </button>
          </div>
        ) : null}
        {/* Header */}
        <WorkspacePageHeader
          title={page.title}
          {...(!["leadership_dashboard", "dept_overview", "coord_overview"].includes(page.id) && {
            description: page.description,
          })}
          actions={
            scopeOptions.length > 1 ? (
              <div className="flex w-full min-w-0 items-center gap-2 sm:w-80">
                <span className="text-xs font-bold text-slate-600 hidden sm:inline">Scope:</span>
                <ModernSelect
                  value={responsibilityId || displayData?.scope.responsibilityId || ""}
                  onValueChange={(val) =>
                    setSearchParams((current) => {
                      const next = new URLSearchParams(current);
                      next.set("scope", val);
                      next.delete("faculty");
                      next.delete("tab");
                      return next;
                    })
                  }
                  aria-label="Academic scope"
                  className="min-w-0 flex-1"
                  options={scopeOptions}
                />
              </div>
            ) : undefined
          }
        />

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700"
          >
            {error}
          </div>
        ) : null}

        {loading && !displayData ? (
          <LoadingState label="Loading department records" />
        ) : displayData ? (
          isOverviewPage ? (
            <DepartmentOverview data={displayData} pageId={page.id} />
          ) : isReportPage ? (
            <ScopedAcademicReports data={displayData} page={page} />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 border-y border-slate-200 py-3 lg:grid-cols-4">
                {(isFacultyPage
                  ? [
                      ["Allocated faculty", String(displayData.summary.faculty)],
                      [
                        "Class sections",
                        `${displayData.summary.sections} across ${displayData.summary.classes} classes`,
                      ],
                      [
                        "Scheduled periods",
                        String(
                          displayData.faculty.reduce((sum, item) => sum + item.scheduledPeriods, 0),
                        ),
                      ],
                      [
                        "Allocation attention",
                        String(
                          displayData.faculty.filter(
                            (item) => item.scheduledPeriods !== item.requiredPeriods,
                          ).length,
                        ),
                      ],
                    ]
                  : [
                      ["Faculty", String(displayData.summary.faculty)],
                      [
                        "Class sections",
                        `${displayData.summary.sections} across ${displayData.summary.classes} classes`,
                      ],
                      [
                        "Teaching coverage",
                        `${displayData.coverage.filter((item) => item.status === "READY").length} / ${displayData.summary.subjectOfferings} assignments recorded`,
                      ],
                      [
                        "Published timetables",
                        `${displayData.summary.publishedTimetables} sections`,
                      ],
                    ]
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-slate-500">{label}</dt>
                    <dd className="mt-1 text-base font-semibold text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>

              {operationalFilter ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900">
                  <span>Filtered view: {operationalFilter.replaceAll("_", " ")}</span>
                  <button
                    type="button"
                    className="min-h-10 underline"
                    onClick={() =>
                      setSearchParams((current) => {
                        const next = new URLSearchParams(current);
                        next.delete("filter");
                        next.delete("section");
                        return next;
                      })
                    }
                  >
                    Clear filter
                  </button>
                </div>
              ) : null}

              {/* ======================================================= */}
              {/* SPECIAL VIEW: DEPARTMENT TIMETABLES (PAGE.ID === dept_timetable) */}
              {/* ======================================================= */}
              {page.id === "dept_timetable" || page.id === "coord_timetable" ? (
                <div className="space-y-4">
                  {/* Section Selector Toolbar */}
                  <WorkspaceSurface>
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3 flex-1 max-w-lg max-sm:flex-col max-sm:items-stretch max-sm:gap-2">
                        <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
                          View Class Timetable:
                        </span>
                        <ModernSelect
                          aria-label="View class timetable"
                          value={requestedSectionId || visibleSectionOptions[0]?.value || ""}
                          disabled={!visibleSectionOptions.length}
                          onValueChange={(val) => {
                            setSelectedSectionId(val);
                            setSearchParams(
                              (current) => {
                                const next = new URLSearchParams(current);
                                next.set("section", val);
                                return next;
                              },
                              { replace: true },
                            );
                          }}
                          className="w-full min-w-0 max-sm:h-auto max-sm:[&>span]:whitespace-normal"
                          options={visibleSectionOptions}
                        />
                      </div>

                      {activeSectionTimetable && (
                        <div className="flex items-center gap-2">
                          <WorkspaceStatus
                            tone={
                              activeSectionTimetable.status === "PUBLISHED" ? "success" : "warning"
                            }
                          >
                            {activeSectionTimetable.status.replaceAll("_", " ")}
                          </WorkspaceStatus>
                          {activeSectionTimetable.conflictCount > 0 && (
                            <span className="inline-block rounded-lg bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">
                              {activeSectionTimetable.conflictCount} Conflicts
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </WorkspaceSurface>

                  <DepartmentTimetableGrid timetable={activeSectionTimetable ?? null} />
                </div>
              ) : (
                /* Standard Table View for Overview, Faculty, Coverage, Workload */
                <WorkspaceSurface>
                  <WorkspaceDataTable
                    rows={rows}
                    columns={columns}
                    downloadName={page.slug}
                    {...(isFacultyPage
                      ? {
                          filters: [
                            { key: "department" as const, label: "Department" },
                            { key: "allocationStatus" as const, label: "Allocation" },
                          ],
                        }
                      : {})}
                    {...(isFacultyPage || page.id === "dept_workload"
                      ? {
                          onOpen: (row: DepartmentRow) => {
                            updateFacultyLocation(
                              row.id,
                              page.id === "dept_workload" ? "WORKLOAD" : "PROFILE",
                            );
                          },
                        }
                      : {})}
                  />
                </WorkspaceSurface>
              )}
            </>
          )
        ) : null}
      </div>
    </>
  );
}

function FacultyDetailsWorkspace({
  faculty,
  academicYearId,
  academicYearName,
  tab,
  onTabChange,
  onClose,
}: {
  faculty: DepartmentFaculty;
  academicYearId: string;
  academicYearName: string;
  tab: FacultyDetailTab;
  onTabChange: (tab: FacultyDetailTab) => void;
  onClose: () => void;
}) {
  const [scheduleView, setScheduleView] = useState<FacultyScheduleView>("TABLE");
  const [workload, setWorkload] = useState<TeacherWorkloadWorkspace | null>(null);
  const [workloadLoading, setWorkloadLoading] = useState(false);
  const [workloadError, setWorkloadError] = useState<string | null>(null);
  const workloadBalance = faculty.requiredPeriods - faculty.scheduledPeriods;
  const workloadState =
    workloadBalance < 0
      ? `${Math.abs(workloadBalance)} periods over allocation`
      : workloadBalance > 0
        ? `${workloadBalance} periods available`
        : "Allocation balanced";
  const teacherSchedule = faculty.schedule;
  useEffect(() => {
    if (tab !== "WORKLOAD" || workload?.teacher.id === faculty.employeeId) return;
    let active = true;
    setWorkloadLoading(true);
    setWorkloadError(null);
    void getTeacherWorkloadWorkspace({
      teacherId: faculty.employeeId,
      academicYearId,
      viewMode: "PUBLISHED",
      weekStartDate: `${appDateInput()}T00:00:00.000Z`,
    })
      .then((result) => {
        if (active) setWorkload(result);
      })
      .catch((value) => {
        if (active)
          setWorkloadError(value instanceof Error ? value.message : "Unable to load workload");
      })
      .finally(() => {
        if (active) setWorkloadLoading(false);
      });
    return () => {
      active = false;
    };
  }, [academicYearId, faculty.employeeId, tab, workload?.teacher.id]);
  const scheduleSlots = useMemo(() => {
    const unique = new Map<string, { startTime: string; endTime: string }>();
    for (const lesson of teacherSchedule) {
      unique.set(`${lesson.startTime}|${lesson.endTime}`, {
        startTime: lesson.startTime,
        endTime: lesson.endTime,
      });
    }
    return [...unique.values()].sort((left, right) =>
      left.startTime.localeCompare(right.startTime),
    );
  }, [teacherSchedule]);

  return (
    <main
      data-testid="faculty-details-workspace"
      className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-5 lg:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      >
        <ArrowLeft size={15} aria-hidden="true" /> Back to faculty list
      </button>

      <WorkspaceSurface className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Faculty workspace · {academicYearName}
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-950">{faculty.fullName}</h1>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {faculty.employeeCode} ·{" "}
              {[faculty.designation, faculty.department].filter(Boolean).join(" · ") ||
                "Faculty details"}
            </p>
          </div>
          <WorkspaceStatus tone={faculty.status === "ACTIVE" ? "success" : "warning"}>
            {faculty.status.replaceAll("_", " ")}
          </WorkspaceStatus>
        </div>

        <dl className="grid border-b border-slate-200 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Teaching groups", faculty.assignmentCount],
            ["Required periods", faculty.requiredPeriods],
            ["Scheduled periods", faculty.scheduledPeriods],
            ["Allocation", workloadState],
          ].map(([label, value]) => (
            <div key={label} className="border-b border-slate-100 p-4 sm:border-r lg:border-b-0">
              <dt className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                {label}
              </dt>
              <dd className="mt-1 text-xl font-extrabold text-slate-950">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="p-4 sm:p-5">
          <div
            role="tablist"
            aria-label="Faculty details"
            className="flex gap-1 border-b border-slate-200"
          >
            {(["PROFILE", "WORKLOAD"] as const).map((item) => (
              <button
                type="button"
                key={item}
                role="tab"
                id={`faculty-tab-${item}`}
                aria-controls="faculty-tab-panel"
                tabIndex={tab === item ? 0 : -1}
                aria-selected={tab === item}
                onKeyDown={(event) => {
                  const tabs: FacultyDetailTab[] = ["PROFILE", "WORKLOAD"];
                  const index = tabs.indexOf(item);
                  const nextIndex =
                    event.key === "ArrowRight"
                      ? (index + 1) % tabs.length
                      : event.key === "ArrowLeft"
                        ? (index + tabs.length - 1) % tabs.length
                        : event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? tabs.length - 1
                            : -1;
                  if (nextIndex < 0) return;
                  event.preventDefault();
                  onTabChange(tabs[nextIndex]!);
                  document.getElementById(`faculty-tab-${tabs[nextIndex]}`)?.focus();
                }}
                onClick={() => onTabChange(item)}
                className={`border-b-2 px-4 py-3 text-xs font-extrabold transition-colors ${
                  tab === item
                    ? "border-brand-700 text-brand-800"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {item[0] + item.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div
            id="faculty-tab-panel"
            role="tabpanel"
            aria-labelledby={`faculty-tab-${tab}`}
            tabIndex={0}
            className="pt-5"
          >
            {tab === "PROFILE" ? (
              <WorkspaceDetails
                rows={[
                  ["Email", faculty.email ?? "Not recorded"],
                  ["Phone Number", faculty.phone ?? "Not recorded"],
                  [
                    "Employment Type",
                    faculty.employmentType?.replaceAll("_", " ") ?? "Not recorded",
                  ],
                  [
                    "Portal Access",
                    faculty.loginStatus === "NONE"
                      ? "No account"
                      : faculty.loginStatus.replaceAll("_", " "),
                  ],
                  [
                    "Joining Date",
                    faculty.joiningDate
                      ? new Date(faculty.joiningDate).toLocaleDateString("en-IN")
                      : "Not recorded",
                  ],
                ]}
              />
            ) : null}

            {tab === "WORKLOAD" ? (
              <div className="space-y-4">
                {workloadLoading ? <LoadingState label="Loading current workload" /> : null}
                {workloadError ? (
                  <div
                    role="alert"
                    className="rounded-md bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
                  >
                    Capacity information is unavailable. Department allocation remains visible
                    below.
                  </div>
                ) : null}
                {workload ? (
                  <>
                    <dl className="grid border-y border-slate-200 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        ["Weekly limit", workload.summary.maximumWeeklyPeriods],
                        ["Actual this week (all campuses)", workload.summary.actualWeeklyPeriods],
                        ["Remaining capacity (all campuses)", workload.summary.remainingCapacity],
                        ["Substitutions", workload.summary.substitutionPeriods],
                      ].map(([label, value]) => (
                        <div key={label} className="py-3 sm:pr-5">
                          <dt className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                            {label}
                          </dt>
                          <dd className="mt-1 text-lg font-extrabold text-slate-950">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    {workload.summary.overloadPeriods > 0 || workload.issues.length > 0 ? (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                        <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>
                          {workload.summary.overloadPeriods > 0
                            ? `Across all assigned campuses: ${workload.summary.actualWeeklyPeriods} of ${workload.summary.maximumWeeklyPeriods} weekly periods (${workload.summary.overloadPeriods} over the limit).`
                            : workload.issues[0]?.reason}
                        </span>
                      </div>
                    ) : null}
                    {workload.availabilityExceptions.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 pb-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <CalendarClock size={14} aria-hidden="true" /> Availability
                        </span>
                        {workload.availabilityExceptions.map((item) => (
                          <span key={item.id}>
                            {item.dayOfWeek[0] + item.dayOfWeek.slice(1).toLowerCase()} ·{" "}
                            {formatClockTime(item.startTime)}–{formatClockTime(item.endTime)}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : null}
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="teacher-records w-full min-w-[620px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        {[
                          "Subject",
                          "Class",
                          "Section",
                          "Required Periods",
                          "Scheduled Periods",
                          "Difference",
                        ].map((label) => (
                          <th
                            key={label}
                            className="px-3 py-3 text-[10px] font-extrabold uppercase text-slate-500"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {faculty.allocations.length ? (
                        faculty.allocations.map((allocation) => (
                          <tr
                            key={allocation.teachingAssignmentId}
                            className="border-b border-slate-100 last:border-0"
                          >
                            <td
                              data-label="Subject"
                              className="px-3 py-3 text-xs font-bold text-slate-900"
                            >
                              {allocation.subjectName}
                            </td>
                            <td
                              data-label="Class"
                              className="px-3 py-3 text-xs font-semibold text-slate-700"
                            >
                              {allocation.className}
                            </td>
                            <td
                              data-label="Section"
                              className="px-3 py-3 text-xs font-semibold text-slate-700"
                            >
                              {allocation.sectionName ?? "Not assigned"}
                            </td>
                            <td
                              data-label="Required periods"
                              className="px-3 py-3 text-xs font-semibold text-slate-700"
                            >
                              {allocation.requiredPeriods}
                            </td>
                            <td
                              data-label="Scheduled periods"
                              className="px-3 py-3 text-xs font-semibold text-slate-700"
                            >
                              {allocation.scheduledPeriods}
                            </td>
                            <td
                              data-label="Difference"
                              className="px-3 py-3 text-xs font-semibold text-slate-700"
                            >
                              {allocation.scheduledPeriods === allocation.requiredPeriods
                                ? "Balanced"
                                : allocation.scheduledPeriods < allocation.requiredPeriods
                                  ? `${allocation.requiredPeriods - allocation.scheduledPeriods} short`
                                  : `${allocation.scheduledPeriods - allocation.requiredPeriods} over`}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-8 text-center text-xs font-semibold text-slate-500"
                          >
                            No active teaching allocation in this academic scope.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Teacher Timetable</h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {teacherSchedule.length} published teaching periods
                      </p>
                    </div>
                    <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                      {(
                        [
                          ["TABLE", "Table", Table2],
                          ["LIST", "List", List],
                        ] as const
                      ).map(([value, label, Icon]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={scheduleView === value}
                          onClick={() => setScheduleView(value)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded px-3 text-xs font-bold ${
                            scheduleView === value
                              ? "bg-white text-brand-800 shadow-xs"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          <Icon size={14} aria-hidden="true" /> {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {scheduleView === "TABLE" ? (
                    <div className="max-h-[520px] overflow-auto rounded-md border border-slate-200">
                      <table className="w-full min-w-[1050px] table-fixed border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-20">
                          <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-extrabold uppercase text-slate-600">
                            <th className="sticky left-0 z-30 w-28 border-r border-slate-200 bg-slate-50 px-3 py-3 text-center">
                              Time
                            </th>
                            {teachingDays.map(([day, label]) => (
                              <th
                                key={day}
                                className="border-r border-slate-200 px-3 py-3 text-center last:border-r-0"
                              >
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {scheduleSlots.map((slot) => (
                            <tr key={`${slot.startTime}-${slot.endTime}`}>
                              <th className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-2 py-3 text-center font-normal">
                                <strong className="block text-xs text-slate-950">
                                  {formatClockTime(slot.startTime)}
                                </strong>
                                <span className="text-[10px] text-slate-500">
                                  to {formatClockTime(slot.endTime)}
                                </span>
                              </th>
                              {teachingDays.map(([day]) => {
                                const lessons = teacherSchedule.filter(
                                  (lesson) =>
                                    lesson.dayOfWeek === day &&
                                    lesson.startTime === slot.startTime &&
                                    lesson.endTime === slot.endTime,
                                );
                                return (
                                  <td
                                    key={day}
                                    className="border-r border-slate-200 p-1.5 align-top last:border-r-0"
                                  >
                                    {lessons.map((lesson) => (
                                      <div
                                        key={lesson.id}
                                        className="min-h-20 rounded-md border border-brand-200 bg-brand-50/70 p-2"
                                      >
                                        <strong className="block leading-snug text-slate-950">
                                          {lesson.subjectName}
                                        </strong>
                                        <span className="mt-1 block text-[11px] font-semibold text-brand-800">
                                          {lesson.className} - {lesson.sectionName}
                                        </span>
                                        <span className="mt-1 block text-[10px] text-slate-500">
                                          {lesson.periodLabel}
                                        </span>
                                      </div>
                                    ))}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!scheduleSlots.length ? (
                        <p className="px-4 py-10 text-center text-xs font-semibold text-slate-500">
                          No published lessons are assigned to this teacher.
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="max-h-[520px] overflow-auto rounded-md border border-slate-200">
                      <table className="teacher-records w-full min-w-[680px] border-collapse text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 text-slate-600">
                          <tr>
                            {["Day", "Time", "Period", "Subject", "Class & Section"].map(
                              (label) => (
                                <th key={label} className="px-3 py-2 font-bold">
                                  {label}
                                </th>
                              ),
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {teacherSchedule.length ? (
                            teacherSchedule.map((lesson) => (
                              <tr key={lesson.id} className="border-t border-slate-100">
                                <td data-label="Day" className="px-3 py-2 font-semibold">
                                  {lesson.dayOfWeek[0] + lesson.dayOfWeek.slice(1).toLowerCase()}
                                </td>
                                <td data-label="Time" className="px-3 py-2">
                                  {formatClockTime(lesson.startTime)} -{" "}
                                  {formatClockTime(lesson.endTime)}
                                </td>
                                <td data-label="Period" className="px-3 py-2">
                                  {lesson.periodLabel}
                                </td>
                                <td
                                  data-label="Subject"
                                  className="px-3 py-2 font-semibold text-slate-900"
                                >
                                  {lesson.subjectName}
                                </td>
                                <td data-label="Class & section" className="px-3 py-2">
                                  {lesson.className} - {lesson.sectionName}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                No published lessons are assigned to this teacher.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </WorkspaceSurface>
    </main>
  );
}
