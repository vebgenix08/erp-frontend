import { useRememberedView } from "../../../shared/ui/view-state";
import { trackSwipe } from "../../../shared/ui/movement";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Clock,
  Download,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  Search,
  Sparkles,
  TrendingUp,
  Upload,
  UserCheck,
  UsersRound,
} from "lucide-react";
import { useRef, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../../shared/ui/button";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { useTeacherWorkspace } from "../../teacher-workspace/model/teacher-workspace-context";
import { ModernSelect } from "../../../shared/ui/select";
import {
  WorkspacePageHeader,
  WorkspaceStatus,
  WorkspaceSurface,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";
import { getTeacherClassWorkspace } from "../api/teacher-classes.api";
import type { TeacherClassWorkspace } from "../model/teacher-classes.types";
import {
  listTeacherAttendanceHistory,
  listTeacherMarksHistory,
} from "../../teacher-history/api/teacher-history.api";
import type {
  TeacherAttendanceHistoryItem,
  TeacherMarksHistoryItem,
} from "../../teacher-history/model/teacher-history.types";
import {
  listTeacherLessonPlans,
  listTeacherResources,
} from "../../teacher-content/api/teacher-content.api";
import type {
  LessonPlan,
  TeachingResource,
} from "../../teacher-content/model/teacher-content.types";
import { formatClockTime } from "../../../shared/lib/time-format";
import { formatAppDate } from "../../../shared/lib/date-format";

const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

const readable = (value?: string) =>
  (value ?? "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

type WorkspaceTab =
  | "OVERVIEW"
  | "STUDENTS"
  | "ATTENDANCE"
  | "GRADING"
  | "COURSE_PLAN"
  | "RESOURCES"
  | "TIMETABLE";

export function TeacherClassWorkspacePage() {
  const { workspace, workspaceLoading, workspaceError, operatingContext, visibleNavigation } =
    useTeacherWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as { offeringId?: string } | null;
  const legacyOfferingId = new URLSearchParams(location.search).get("offering");

  const activeOfferingId = routeState?.offeringId || legacyOfferingId || "";

  const [data, setData] = useState<TeacherClassWorkspace | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pages = new Set(visibleNavigation.flatMap((group) => group.pages.map((page) => page.id)));
  const available: WorkspaceTab[] = ["OVERVIEW", "STUDENTS"];
  if (pages.has("attendance")) available.push("ATTENDANCE");
  if (pages.has("marks_entry")) available.push("GRADING");
  if (pages.has("lesson_plans")) available.push("COURSE_PLAN");
  if (pages.has("teaching_resources")) available.push("RESOURCES");
  if (pages.has("schedule")) available.push("TIMETABLE");
  const [tab, setTab] = useRememberedView<WorkspaceTab>(
    [operatingContext.campusId, workspace?.academicYear?.id, activeOfferingId, "class"].join("/"),
    "OVERVIEW",
    available,
  );
  const classTabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = classTabs.current,
      panel = bar?.parentElement;
    if (!bar || !panel) return;
    const selected = bar.querySelector("button[aria-pressed=true]");
    if (selected) {
      const bounds = bar.getBoundingClientRect(),
        item = selected.getBoundingClientRect();
      if (item.right > bounds.right) bar.scrollLeft += item.right - bounds.right + 8;
      else if (item.left < bounds.left) bar.scrollLeft += item.left - bounds.left - 8;
    }
    return trackSwipe(panel, (dir) => {
      const current = bar.querySelector("button[aria-pressed=true]");
      const next = dir === 1 ? current?.nextElementSibling : current?.previousElementSibling;
      if (next instanceof HTMLButtonElement) next.click();
    });
  });
  const [search, setSearch] = useState("");
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState<string | null>(null);
  const [attendanceRows, setAttendanceRows] = useState<TeacherAttendanceHistoryItem[]>([]);
  const [marksRows, setMarksRows] = useState<TeacherMarksHistoryItem[]>([]);
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
  const [resourceRows, setResourceRows] = useState<TeachingResource[]>([]);

  useEffect(() => {
    if (!legacyOfferingId) return;
    navigate("/workspace/class-workspace", {
      replace: true,
      state: { offeringId: legacyOfferingId },
    });
  }, [legacyOfferingId, navigate]);

  // Keep the class workspace inside the currently selected campus scope.
  const campusAssignments = useMemo(
    () =>
      (workspace?.assignments ?? []).filter(
        (assignment) => assignment.campusId === operatingContext.campusId,
      ),
    [operatingContext.campusId, workspace?.assignments],
  );

  // If route state points to an assignment from another campus, use the first
  // assignment in the selected campus. An unassigned campus resolves to empty.
  const currentAssignment = useMemo(() => {
    if (!campusAssignments.length) return null;
    return (
      campusAssignments.find(
        (a) => a.subjectOfferingId === activeOfferingId || a.id === activeOfferingId,
      ) ?? campusAssignments[0]
    );
  }, [activeOfferingId, campusAssignments]);

  useEffect(() => {
    if (!workspace || !currentAssignment) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError(null);
    getTeacherClassWorkspace({
      academicYearId: workspace.academicYear.id,
      subjectOfferingId: currentAssignment.subjectOfferingId || currentAssignment.id,
    })
      .then((result) => {
        if (active && result) setData(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setData(null);
        setLoadError(error instanceof Error ? error.message : "Unable to load the class roster");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentAssignment, reloadKey, workspace]);

  useEffect(() => {
    if (!workspace || !currentAssignment) return;
    const offeringId = currentAssignment.subjectOfferingId || currentAssignment.id;
    const input = {
      academicYearId: workspace.academicYear.id,
      subjectOfferingId: offeringId,
      page: 1,
      pageSize: 100,
    };
    let active = true;
    let request: Promise<void> | undefined;
    setTabError(null);
    if (tab === "ATTENDANCE") {
      setAttendanceRows([]);
      request = listTeacherAttendanceHistory(input).then((page) => {
        if (active) setAttendanceRows(page.items);
      });
    } else if (tab === "GRADING") {
      setMarksRows([]);
      request = listTeacherMarksHistory(input).then((page) => {
        if (active) setMarksRows(page.items);
      });
    } else if (tab === "COURSE_PLAN") {
      setLessonPlans([]);
      request = listTeacherLessonPlans(input).then((page) => {
        if (active) setLessonPlans(page.items);
      });
    } else if (tab === "RESOURCES") {
      setResourceRows([]);
      request = listTeacherResources(input).then((page) => {
        if (active) setResourceRows(page.items);
      });
    }
    if (!request) {
      setTabLoading(false);
      return;
    }
    setTabLoading(true);
    request
      .catch((value: unknown) => {
        if (active)
          setTabError(value instanceof Error ? value.message : "Unable to load class records");
      })
      .finally(() => {
        if (active) setTabLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentAssignment, reloadKey, tab, workspace]);

  const currentOfferingId = currentAssignment?.subjectOfferingId || currentAssignment?.id;
  const visibleData =
    data &&
    currentAssignment &&
    data.assignment.campusId === currentAssignment.campusId &&
    (data.assignment.subjectOfferingId || data.assignment.id) === currentOfferingId
      ? data
      : null;

  // Timetable entries for this class
  const classTimetableEntries = useMemo(() => {
    if (!workspace || !currentAssignment) return [];
    if (visibleData?.timetableEntries?.length) return visibleData.timetableEntries;
    return (workspace.timetableEntries ?? []).filter(
      (entry) =>
        entry.subjectOfferingId === currentAssignment.subjectOfferingId ||
        (entry.className === currentAssignment.className &&
          (entry.sectionName === currentAssignment.sectionName ||
            entry.subjectBatchName === currentAssignment.subjectBatchName)),
    );
  }, [currentAssignment, visibleData?.timetableEntries, workspace]);

  // Students list from backend or empty
  const rawStudents = useMemo(() => {
    return visibleData?.students ?? [];
  }, [visibleData?.students]);

  const filteredStudents = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rawStudents.filter(
      (student) =>
        !needle ||
        [student.studentName, student.registrationNumber, student.rollNumber]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(needle)),
    );
  }, [rawStudents, search]);

  if (workspaceLoading && !workspace) return <LoadingState label="Loading class workspace" />;
  if (workspaceError) return <ErrorState message={workspaceError} />;
  if (!workspace)
    return <ErrorState message="The authenticated user is not linked to an active employee." />;

  if (!operatingContext.campusId) {
    return (
      <EmptyState
        title="Select a campus"
        description="Choose an operating campus to view its assigned classes."
      />
    );
  }

  if (!workspace.assignments.length || !currentAssignment) {
    return (
      <EmptyState
        title="No assigned class found"
        description="Please contact the administration."
      />
    );
  }

  if (loading && !visibleData) return <LoadingState label="Loading class details" />;

  if (loadError && !visibleData) {
    return (
      <div className="mx-auto w-full max-w-[1600px] p-4 sm:p-5 lg:p-6">
        <ErrorState message={loadError} retry={() => setReloadKey((current) => current + 1)} />
      </div>
    );
  }

  const group =
    [
      currentAssignment.className ?? currentAssignment.programName,
      currentAssignment.sectionName ?? currentAssignment.subjectBatchName,
    ]
      .filter(Boolean)
      .join(" - ") || "Assigned Group";
  const offeringId = currentAssignment.subjectOfferingId || currentAssignment.id;
  const openContextualPage = (path: string) => navigate(path, { state: { offeringId } });

  const totalStudents = rawStudents.length;
  const activeStudents = rawStudents.filter((s) => s.status === "ACTIVE").length;

  const exportStudents = () => {
    const rows = [
      ["Roll Number", "Student Name", "Registration Number", "Status"],
      ...filteredStudents.map((student) => [
        student.rollNumber ?? "",
        student.studentName,
        student.registrationNumber,
        student.status,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    anchor.download = `${group.replaceAll(" ", "-")}-${currentAssignment.subjectName}-students.csv`;
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  };

  const offeringOptions = workspace.assignments.map((item) => ({
    label: [
      item.className ?? item.programName,
      item.sectionName ?? item.subjectBatchName,
      item.subjectName,
    ]
      .filter(Boolean)
      .join(" · "),
    value: item.subjectOfferingId || item.id,
  }));

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-5 lg:p-6">
      {/* Header */}
      <WorkspacePageHeader
        title="Class Workspace"
        actions={
          <div className="grid w-full min-w-0 grid-cols-2 items-stretch gap-2 [&>button]:h-auto [&>button]:min-h-10 [&>button]:whitespace-normal [&>button]:px-2 [&_svg]:mr-0 sm:flex sm:w-auto sm:flex-wrap sm:[&>button]:px-4">
            {available.includes("ATTENDANCE") && (
              <Button
                variant="outline"
                onClick={() => openContextualPage("/workspace/attendance")}
                className="rounded-xl shadow-2xs text-xs font-bold"
              >
                <CalendarCheck className="mr-1.5 h-4 w-4 text-blue-950" /> Mark Attendance
              </Button>
            )}
            {available.includes("GRADING") && (
              <Button
                variant="default"
                onClick={() => openContextualPage("/workspace/marks-register")}
                className="rounded-xl shadow-2xs text-xs font-bold bg-brand-600 hover:bg-brand-700"
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4" /> Enter Marks
              </Button>
            )}
          </div>
        }
      />

      {/* Class Switcher Toolbar */}
      <WorkspaceSurface>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-xl sm:flex-row sm:items-center sm:gap-3">
            <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
              Class and subject
            </span>
            <ModernSelect
              aria-label="Assigned class"
              value={currentAssignment.subjectOfferingId || currentAssignment.id}
              onValueChange={(val) =>
                navigate("/workspace/class-workspace", {
                  replace: true,
                  state: { offeringId: val },
                })
              }
              className="w-full min-w-0"
              options={offeringOptions}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600">
              {readable(currentAssignment.componentType || "Theory")}
            </span>
            <WorkspaceStatus tone={currentAssignment.status === "COMPLETE" ? "success" : "warning"}>
              {currentAssignment.status === "COMPLETE"
                ? "Timetable Complete"
                : "Timetable Incomplete"}
            </WorkspaceStatus>
          </div>
        </div>
      </WorkspaceSurface>

      {/* Class Analytics Ribbon */}
      <div className="teacher-group-stats grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Enrolled Students KPI */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Enrolled Students
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <UsersRound size={16} />
            </span>
          </div>
          <strong className="mt-2 block text-xl font-bold text-slate-900">{totalStudents}</strong>
          <span className="mt-1 block text-xs font-medium text-slate-500">
            {activeStudents} active
          </span>
        </div>

        {/* Attendance is summarized on the server across submitted sessions for this subject. */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Attendance Rate
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-950">
              <UserCheck size={16} />
            </span>
          </div>
          <strong className="mt-2 block text-xl font-bold text-slate-900">
            {visibleData?.attendanceSummary.attendanceRate == null
              ? "Not available"
              : `${visibleData.attendanceSummary.attendanceRate.toFixed(1)}%`}
          </strong>
          <span className="mt-1 block text-xs font-medium text-slate-500">
            {visibleData?.attendanceSummary.sessionCount
              ? `${visibleData.attendanceSummary.sessionCount} submitted session${
                  visibleData.attendanceSummary.sessionCount === 1 ? "" : "s"
                } · ${visibleData.attendanceSummary.presentCount}/${visibleData.attendanceSummary.recordedCount} present`
              : "No attendance submitted"}
          </span>
        </div>

        {/* Assessment metrics require published marks for this assignment. */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Recent Exam Avg
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <Award size={16} />
            </span>
          </div>
          <strong className="mt-2 block text-xl font-bold text-slate-900">—</strong>
          <span className="mt-1 block text-xs font-medium text-slate-500">
            No published summary
          </span>
        </div>

        {/* Weekly Scheduled Periods KPI */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Weekly Periods
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <Clock size={16} />
            </span>
          </div>
          <strong className="mt-2 block text-xl font-bold text-slate-900">
            {currentAssignment.scheduledPeriods} / {currentAssignment.requiredPeriods}
          </strong>
          <span className="mt-1 block text-xs font-medium text-slate-500">
            {currentAssignment.unscheduledPeriods
              ? `${currentAssignment.unscheduledPeriods} periods remaining`
              : "100% allocation completed"}
          </span>
        </div>
      </div>

      {/* Main Tabbed Interface */}
      <WorkspaceSurface className="@container/class-tabs">
        {/* Navigation Tabs */}
        <div
          ref={classTabs}
          role="group"
          aria-label="Class workspace views"
          className="class-view-tabs flex gap-1 overflow-x-auto overscroll-x-contain border-b border-slate-200 p-2"
        >
          {(
            [
              { key: "OVERVIEW", label: "Overview", icon: BarChart3 },
              {
                key: "STUDENTS",
                label: `Students ${totalStudents > 0 ? `(${totalStudents})` : ""}`,
                icon: UsersRound,
              },
              { key: "ATTENDANCE", label: "Attendance", icon: CalendarCheck },
              { key: "GRADING", label: "Grading & Results", icon: Award },
              { key: "COURSE_PLAN", label: "Course Plan", icon: BookOpen },
              { key: "RESOURCES", label: "Study Resources", icon: FolderOpen },
              { key: "TIMETABLE", label: "Weekly Schedule", icon: CalendarDays },
            ] as const
          )
            .filter((item) => available.includes(item.key))
            .map((item) => {
              const active = tab === item.key;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTab(item.key)}
                  className={`flex min-h-11 shrink-0 grow items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500 ${
                    active
                      ? "bg-brand-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                  }`}
                >
                  <Icon size={15} className="shrink-0 max-[370px]:hidden" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </div>

        {/* Tab 1: Class Analytics & Overview */}
        {tab === "OVERVIEW" && (
          <div className="space-y-4 p-3 sm:space-y-6 sm:p-5">
            {/* Top Cards: Subject Allocation and Delivery Health */}
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs [overflow-wrap:anywhere] sm:p-5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <GraduationCap size={18} className="text-brand-600" />
                  <span>Class details</span>
                </h3>
                <dl className="mt-4 grid min-w-0 gap-x-3 gap-y-1 text-xs [overflow-wrap:anywhere] max-sm:[&>dt:not(:first-child)]:mt-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-y-3">
                  <dt className="font-semibold text-slate-500">Class & Section</dt>
                  <dd className="font-bold text-slate-900">{group}</dd>
                  <dt className="font-semibold text-slate-500">Subject Name</dt>
                  <dd className="font-bold text-slate-900">{currentAssignment.subjectName}</dd>
                  <dt className="font-semibold text-slate-500">Component</dt>
                  <dd className="font-bold text-slate-900">
                    {readable(currentAssignment.componentType || "Theory")}
                  </dd>
                </dl>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs [overflow-wrap:anywhere] sm:p-5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp size={18} className="text-blue-950" />
                  <span>Assessment Performance</span>
                </h3>
                <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <p className="text-sm font-bold text-slate-700">
                    No published assessment summary
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Performance bands will appear after marks are reviewed and published for this
                    class.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="@container/shortcuts space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <Sparkles size={17} className="text-brand-600" />
                <span className="text-xs font-bold text-slate-900">Class shortcuts</span>
              </div>
              <div className="grid gap-2 @min-[340px]/shortcuts:grid-cols-2 @min-[660px]/shortcuts:grid-cols-4 [&>button]:min-h-10 [&>button]:justify-start [&>button]:px-3 @min-[660px]/shortcuts:[&>button]:justify-center">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTab("STUDENTS")}
                  className="rounded-xl text-xs font-bold bg-white"
                >
                  <UsersRound className="mr-1.5 h-3.5 w-3.5 text-brand-600" /> Student Roster
                </Button>
                {available.includes("ATTENDANCE") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTab("ATTENDANCE")}
                    className="rounded-xl text-xs font-bold bg-white"
                  >
                    <CalendarCheck className="mr-1.5 h-3.5 w-3.5 text-blue-950" /> Roll Call Records
                  </Button>
                )}
                {available.includes("GRADING") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTab("GRADING")}
                    className="rounded-xl text-xs font-bold bg-white"
                  >
                    <Award className="mr-1.5 h-3.5 w-3.5 text-blue-600" /> Results Register
                  </Button>
                )}
                {available.includes("RESOURCES") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTab("RESOURCES")}
                    className="rounded-xl text-xs font-bold bg-white"
                  >
                    <FolderOpen className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> Study Materials
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Students Directory */}
        {tab === "STUDENTS" && (
          <div>
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative max-w-md flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search by student name, roll or registration number"
                  placeholder="Search students"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 text-xs font-semibold outline-none focus:border-brand-500 focus:bg-white transition-all"
                />
              </div>
              <Button
                variant="outline"
                onClick={exportStudents}
                disabled={!filteredStudents.length}
                className="rounded-xl text-xs font-bold shadow-2xs"
              >
                <Download className="mr-2 h-4 w-4" />
                Export Student Roster ({filteredStudents.length})
              </Button>
            </div>

            {filteredStudents.length ? (
              <div className="overflow-x-auto">
                <table className="teacher-records min-w-[800px] w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="px-4 py-3.5">Roll No.</th>
                      <th className="px-4 py-3.5">Student Name</th>
                      <th className="px-4 py-3.5">Registration No.</th>
                      <th className="px-4 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((student) => (
                      <tr
                        key={student.studentId}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td data-label="Roll no." className="px-4 py-3.5 font-bold text-slate-900">
                          {student.rollNumber ?? "Not assigned"}
                        </td>
                        <td data-label="Student" className="px-4 py-3.5 font-bold text-slate-950">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-700 text-[10px] font-extrabold border border-brand-100">
                              {student.studentName.slice(0, 2).toUpperCase()}
                            </span>
                            <span>{student.studentName}</span>
                          </div>
                        </td>
                        <td
                          data-label="Registration"
                          className="px-4 py-3.5 font-mono text-slate-500"
                        >
                          {student.registrationNumber || "-"}
                        </td>
                        <td data-label="Status" className="px-4 py-3.5">
                          <WorkspaceStatus
                            tone={student.status === "ACTIVE" ? "success" : "warning"}
                          >
                            {readable(student.status)}
                          </WorkspaceStatus>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 px-4 text-center">
                <UsersRound size={36} className="mx-auto text-slate-300 mb-2" />
                <h3 className="text-sm font-bold text-slate-800">
                  No student enrollment records yet
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                  Students enrolled in {group} will appear here once the section roster is
                  populated.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Attendance History & Records */}
        {tab === "ATTENDANCE" && (
          <div className="space-y-5 p-3 sm:p-5">
            <div className="flex flex-col gap-3 [overflow-wrap:anywhere] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Class Attendance Summary</h3>
                <p className="text-xs text-slate-500 font-medium">
                  Recent roll call sessions recorded for {group} in {currentAssignment.subjectName}.
                </p>
              </div>
              <Button
                onClick={() => openContextualPage("/workspace/attendance")}
                className="rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 shadow-2xs"
              >
                <CalendarCheck className="mr-1.5 h-4 w-4" /> Open Roll-Call Register
              </Button>
            </div>

            {tabLoading ? (
              <LoadingState label="Loading attendance history" />
            ) : tabError ? (
              <ErrorState message={tabError} retry={() => setReloadKey((current) => current + 1)} />
            ) : attendanceRows.length ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="teacher-records min-w-[720px] w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Present</th>
                      <th className="px-4 py-3">Absent</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceRows.map((row) => (
                      <tr key={row.id}>
                        <td data-label="Date" className="px-4 py-3 font-semibold text-slate-800">
                          {formatAppDate(row.date)}
                        </td>
                        <td data-label="Time" className="px-4 py-3 text-slate-600">
                          {formatClockTime(row.startTime)} – {formatClockTime(row.endTime)}
                        </td>
                        <td data-label="Present" className="px-4 py-3 text-emerald-700">
                          {row.presentCount}
                        </td>
                        <td data-label="Absent" className="px-4 py-3 text-rose-700">
                          {row.absentCount}
                        </td>
                        <td data-label="Status" className="px-4 py-3">
                          <WorkspaceStatus
                            tone={row.status === "SUBMITTED" ? "success" : "warning"}
                          >
                            {readable(row.status)}
                          </WorkspaceStatus>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No attendance recorded for this class"
                description="Timetable and extra-class attendance sessions for this subject will appear here after a draft is saved."
              />
            )}
          </div>
        )}

        {/* Tab 4: Grading & Results */}
        {tab === "GRADING" && (
          <div className="space-y-5 p-3 sm:p-5">
            <div className="flex flex-col gap-3 [overflow-wrap:anywhere] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Exam & Assessment Results</h3>
                <p className="text-xs text-slate-500 font-medium">
                  Configured assessments and recorded marks for {currentAssignment.subjectName}.
                </p>
              </div>
              <Button
                onClick={() => openContextualPage("/workspace/marks-register")}
                className="rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 shadow-2xs"
              >
                <Award className="mr-1.5 h-4 w-4" /> Enter / Update Exam Marks
              </Button>
            </div>

            {tabLoading ? (
              <LoadingState label="Loading assessment registers" />
            ) : tabError ? (
              <ErrorState message={tabError} retry={() => setReloadKey((current) => current + 1)} />
            ) : marksRows.length ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="teacher-records min-w-[850px] w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Assessment</th>
                      <th className="px-4 py-3">Maximum</th>
                      <th className="px-4 py-3">Students</th>
                      <th className="px-4 py-3">Scored</th>
                      <th className="px-4 py-3">Absent</th>
                      <th className="px-4 py-3">Pending</th>
                      <th className="px-4 py-3">Marks register</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {marksRows.map((row) => (
                      <tr key={row.id}>
                        <td
                          data-label="Assessment"
                          className="px-4 py-3 font-semibold text-slate-800"
                        >
                          {row.assessmentName}
                        </td>
                        <td data-label="Maximum" className="px-4 py-3">
                          {row.maximumMarks}
                        </td>
                        <td data-label="Students" className="px-4 py-3">
                          {row.studentCount}
                        </td>
                        <td data-label="Scored" className="px-4 py-3">
                          {row.recordedCount}
                        </td>
                        <td data-label="Absent" className="px-4 py-3">
                          {row.absentCount}
                        </td>
                        <td data-label="Pending" className="px-4 py-3">
                          {row.pendingCount}
                        </td>
                        <td data-label="Register" className="px-4 py-3">
                          <WorkspaceStatus
                            tone={row.status === "SUBMITTED" ? "success" : "warning"}
                          >
                            {readable(row.status)}
                          </WorkspaceStatus>
                        </td>
                        <td data-label="Action" className="px-4 py-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate("/workspace/marks-register", {
                                state: { offeringId, assessmentId: row.assessmentId },
                              })
                            }
                          >
                            Open marks
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No assessment register started"
                description="Marks entry is available for assessments configured for this class. Open the marks register to choose an assessment."
              />
            )}
          </div>
        )}

        {tab === "COURSE_PLAN" && (
          <div className="space-y-5 p-3 sm:p-5">
            <div className="flex flex-col gap-3 [overflow-wrap:anywhere] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Course plan</h3>
                <p className="text-xs text-slate-500">
                  Planned topics and teaching progress for {group}.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => openContextualPage("/workspace/lesson-plans")}
              >
                Open course plans
              </Button>
            </div>
            {tabLoading ? (
              <LoadingState label="Loading course plan" />
            ) : tabError ? (
              <ErrorState message={tabError} retry={() => setReloadKey((current) => current + 1)} />
            ) : lessonPlans.length ? (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {lessonPlans.map((plan) => (
                  <article
                    key={plan.id}
                    className="flex flex-wrap items-start justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900">{plan.title}</h4>
                      <p className="mt-1 text-xs text-slate-600">{plan.topics}</p>
                      {plan.learningObjectives ? (
                        <p className="mt-1 text-xs text-slate-500">{plan.learningObjectives}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">{formatAppDate(plan.planDate)}</span>
                      <WorkspaceStatus tone={plan.status === "COMPLETED" ? "success" : "neutral"}>
                        {readable(plan.status)}
                      </WorkspaceStatus>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No course plan created for this subject"
                description="Create lesson plans from Course Plans. They will be listed here for this assigned subject."
              />
            )}
          </div>
        )}

        {/* Tab 5: Study Resources & Digital Materials */}
        {tab === "RESOURCES" && (
          <div className="space-y-5 p-3 sm:p-5">
            <div className="flex flex-col gap-3 [overflow-wrap:anywhere] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Study Materials & Notes</h3>
                <p className="text-xs text-slate-500 font-medium">
                  Digital notes, homework assignments, and reference files shared with {group}.
                </p>
              </div>
              <Button
                onClick={() => openContextualPage("/workspace/teaching-resources")}
                className="rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 shadow-2xs"
              >
                <Upload className="mr-1.5 h-4 w-4" /> Upload Study Material
              </Button>
            </div>

            {tabLoading ? (
              <LoadingState label="Loading class resources" />
            ) : tabError ? (
              <ErrorState message={tabError} retry={() => setReloadKey((current) => current + 1)} />
            ) : resourceRows.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {resourceRows.map((resource) => (
                  <article
                    key={resource.id}
                    className="min-w-0 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-2 max-sm:flex-col">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 [overflow-wrap:anywhere]">
                          {resource.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500">
                          {resource.fileName ??
                            (resource.resourceType === "LINK" ? "Web link" : "Uploaded file")}
                        </p>
                      </div>
                      <WorkspaceStatus tone={resource.status === "ACTIVE" ? "success" : "neutral"}>
                        {readable(resource.status)}
                      </WorkspaceStatus>
                    </div>
                    {resource.description ? (
                      <p className="mt-3 line-clamp-3 text-xs text-slate-600">
                        {resource.description}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No teaching resources linked"
                description="Upload and assign resources from Teaching Resources. Linked files for this class will appear here."
              />
            )}
          </div>
        )}

        {/* Tab 6: Timetable */}
        {tab === "TIMETABLE" && (
          <div className="divide-y divide-slate-100 p-2">
            {days.map((day) => {
              const entries = classTimetableEntries.filter((entry) => entry.dayOfWeek === day);
              return (
                <div
                  key={day}
                  className="grid gap-3 p-4 sm:grid-cols-[140px_1fr] items-start hover:bg-slate-50/50 rounded-xl transition-colors"
                >
                  <strong className="text-xs font-bold text-slate-900">{readable(day)}</strong>
                  <div className="space-y-2">
                    {entries.length ? (
                      entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs"
                        >
                          <div className="flex items-center gap-3">
                            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700 text-xs font-extrabold">
                              <Clock size={15} />
                            </span>
                            <div>
                              <strong className="block text-xs font-bold text-slate-900">
                                {formatClockTime(entry.startTime)} -{" "}
                                {formatClockTime(entry.endTime)}
                              </strong>
                              <span className="text-[11px] font-semibold text-brand-600">
                                {entry.subjectName} · {readable(entry.componentType || "Theory")}
                              </span>
                            </div>
                          </div>
                          <WorkspaceStatus
                            tone={entry.state === "SUBSTITUTION" ? "warning" : "success"}
                          >
                            {readable(entry.state)}
                          </WorkspaceStatus>
                        </div>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        No assigned period on this day
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </WorkspaceSurface>
    </div>
  );
}
