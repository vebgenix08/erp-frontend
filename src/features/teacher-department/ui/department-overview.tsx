import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { TeacherDepartmentWorkspace } from "../model/teacher-department.types";
import {
  WorkspaceStatus,
  WorkspaceSurface,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";

const percent = (complete: number, total: number) =>
  total > 0 ? Math.round((complete / total) * 100) : 0;

const attendanceRate = (present: number, absent: number) => {
  const total = present + absent;
  return total > 0 ? Math.round((present / total) * 1000) / 10 : null;
};

const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(
    new Date(`${value}T00:00:00`),
  );

export function DepartmentOverview({
  data,
  pageId,
}: {
  data: TeacherDepartmentWorkspace;
  pageId: string;
}) {
  const coordination = pageId === "coord_overview";
  const leadership = pageId === "leadership_dashboard";
  const coveragePath = leadership
    ? "academic-overview"
    : coordination
      ? "academic-coverage"
      : "teaching-coverage";
  const timetablePath = leadership
    ? "attendance-timetable"
    : coordination
      ? "timetable-readiness"
      : "department-timetable";
  const completionPath = leadership
    ? "institution-reports"
    : coordination
      ? "academic-operations-reports"
      : "department-reports";
  const allocationPath = leadership
    ? "institution-faculty"
    : coordination
      ? "teaching-allocation"
      : "department-workload";
  const scopeName = leadership
    ? "Institution"
    : coordination
      ? "Academic operations"
      : "Department";
  const dashboardTitle = leadership
    ? "Institution academic control"
    : coordination
      ? "Academic operations control"
      : "Department academic control";
  const healthyMessage = leadership
    ? "Institution academics are on track"
    : coordination
      ? "Academic operations are on track"
      : "Department operations are on track";
  const reportsLabel = leadership
    ? "Open institution reports"
    : coordination
      ? "Open academic reports"
      : "Open department reports";
  const target = (path: string, filter: string, sectionId?: string) => {
    const query = new URLSearchParams({ filter });
    if (data.scope.responsibilityId) query.set("scope", data.scope.responsibilityId);
    if (sectionId) query.set("section", sectionId);
    return `/teacher/${path}?${query.toString()}`;
  };
  const reportTarget = (report: "ATTENDANCE_HISTORY" | "ASSESSMENT_RESULTS") => {
    const query = new URLSearchParams({ report });
    if (data.scope.responsibilityId) query.set("scope", data.scope.responsibilityId);
    return `/teacher/${completionPath}?${query.toString()}`;
  };

  const readyCoverage = data.coverage.filter((item) => item.status === "READY").length;
  const coverageGaps = data.coverage.filter((item) => item.status !== "READY");
  const attendanceSubmitted = data.completion.filter(
    (item) => item.attendanceStatus === "SUBMITTED",
  ).length;
  const marksSubmitted = data.completion.reduce((sum, item) => sum + item.marksSubmitted, 0);
  const marksPending = data.completion.reduce((sum, item) => sum + item.marksPending, 0);
  const marksTotal = marksSubmitted + marksPending;
  const publishedTimetables = data.timetables.filter(
    (item) => item.status === "PUBLISHED" && item.conflictCount === 0,
  ).length;
  const timetableExceptions = data.timetables.filter(
    (item) => item.status !== "PUBLISHED" || item.conflictCount > 0,
  );
  const totalRequiredPeriods = data.faculty.reduce((sum, item) => sum + item.requiredPeriods, 0);
  const totalScheduledPeriods = data.faculty.reduce((sum, item) => sum + item.scheduledPeriods, 0);
  const workloadExceptions = data.faculty.filter(
    (item) => item.scheduledPeriods !== item.requiredPeriods,
  );
  const readinessCandidates: Array<[number, number]> = [
    [attendanceSubmitted, data.completion.length],
    [marksSubmitted, marksTotal],
    [publishedTimetables, data.timetables.length],
    [readyCoverage, data.coverage.length],
  ];
  const readinessInputs = readinessCandidates.filter(([, total]) => total > 0);
  const readinessScore = readinessInputs.length
    ? Math.round(
        readinessInputs.reduce((sum, [complete, total]) => sum + percent(complete, total), 0) /
          readinessInputs.length,
      )
    : null;
  const completedAssessmentSheets = data.assessments.filter((item) =>
    ["SUBMITTED", "APPROVED", "LOCKED", "PUBLISHED"].includes(item.status),
  ).length;
  const assessmentTests = new Set(data.assessments.map((item) => item.assessmentId)).size;
  const readinessLanes = [
    {
      label: "Attendance today",
      complete: attendanceSubmitted,
      total: data.completion.length,
      detail: `${data.summary.pendingAttendanceSections} sections pending`,
      path: completionPath,
      filter: "attendance-pending",
      icon: CalendarCheck,
    },
    {
      label: "Marks submission",
      complete: marksSubmitted,
      total: marksTotal,
      detail: `${marksPending} registers pending`,
      path: completionPath,
      filter: "marks-pending",
      icon: ClipboardCheck,
    },
    {
      label: "Timetable publication",
      complete: publishedTimetables,
      total: data.timetables.length,
      detail: `${timetableExceptions.length} sections need review`,
      path: timetablePath,
      filter: "unpublished",
      icon: CalendarDays,
    },
    {
      label: "Subject allocation",
      complete: readyCoverage,
      total: data.coverage.length,
      detail: `${coverageGaps.length} offerings need attention`,
      path: coveragePath,
      filter: "attention",
      icon: BookOpenCheck,
    },
  ];
  const recentAttendance = [...data.attendanceHistory]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-7);

  const sectionRisks = data.completion
    .map((section) => {
      const timetable = data.timetables.find((item) => item.sectionId === section.sectionId);
      const gaps = data.coverage.filter(
        (item) =>
          item.className === section.className &&
          item.sectionName === section.sectionName &&
          item.status !== "READY",
      ).length;
      const blockers = [
        section.attendanceStatus !== "SUBMITTED" ? "Attendance" : null,
        section.marksPending > 0 ? `${section.marksPending} marks` : null,
        !timetable || timetable.status !== "PUBLISHED" ? "Timetable" : null,
        (timetable?.conflictCount ?? 0) > 0 ? `${timetable?.conflictCount} conflicts` : null,
        gaps > 0 ? `${gaps} allocation gaps` : null,
      ].filter(Boolean) as string[];
      const score =
        Number(section.attendanceStatus !== "SUBMITTED") * 4 +
        Number(section.marksPending > 0) * 3 +
        Number(!timetable || timetable.status !== "PUBLISHED") * 2 +
        Number((timetable?.conflictCount ?? 0) > 0) * 2 +
        Number(gaps > 0);
      return { section, blockers, score };
    })
    .filter((item) => item.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.section.className.localeCompare(right.section.className, undefined, { numeric: true }),
    );

  const actions = [
    {
      label: "Submit today's attendance",
      detail: `${data.summary.pendingAttendanceSections} sections pending`,
      value: data.summary.pendingAttendanceSections,
      path: completionPath,
      filter: "attendance-pending",
    },
    {
      label: "Complete marks registers",
      detail: `${marksPending} registers pending`,
      value: marksPending,
      path: completionPath,
      filter: "marks-pending",
    },
    {
      label: "Resolve timetable exceptions",
      detail: "Draft, missing, or conflicting timetables",
      value: timetableExceptions.length,
      path: timetablePath,
      filter: "unpublished",
    },
    {
      label: "Complete subject allocation",
      detail: "Unassigned or under-scheduled offerings",
      value: coverageGaps.length,
      path: coveragePath,
      filter: "attention",
    },
  ]
    .filter((action) => action.value > 0)
    .sort((left, right) => right.value - left.value);

  return (
    <div className="space-y-5" data-testid="department-operational-overview">
      <section className="border-y border-slate-200 py-5" aria-labelledby="academic-control-title">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
              {sectionRisks.length ? (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {scopeName} status · {data.date}
            </div>
            <p className="text-sm font-semibold text-blue-800">{dashboardTitle}</p>
            <h2 id="academic-control-title" className="mt-1 text-2xl font-semibold text-slate-950">
              {sectionRisks.length
                ? `${sectionRisks.length} ${sectionRisks.length === 1 ? "section needs" : "sections need"} action`
                : healthyMessage}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {[data.scope.programName, data.scope.campusName, data.academicYear.name]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex items-baseline gap-2 lg:text-right">
            <strong className="text-4xl font-semibold tabular-nums text-slate-950">
              {readinessScore === null ? "—" : `${readinessScore}%`}
            </strong>
            <span className="text-sm text-slate-500">ready</span>
          </div>
        </div>
      </section>

      <dl className="grid border-y border-slate-200 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Faculty", data.summary.faculty, "active in this scope"],
          ["Class sections", data.summary.sections, `${data.summary.classes} classes`],
          ["Subject offerings", data.summary.subjectOfferings, `${readyCoverage} fully allocated`],
          ["Weekly periods", totalScheduledPeriods, `${totalRequiredPeriods} required`],
        ].map(([label, value, detail], index) => (
          <div
            key={label}
            className={`px-4 py-4 ${index ? "border-t border-slate-200 sm:border-l sm:border-t-0" : ""} ${index === 2 ? "sm:border-l-0 xl:border-l" : ""}`}
          >
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {label}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">{value}</dd>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </div>
        ))}
      </dl>

      <WorkspaceSurface>
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-950">Academic readiness</h2>
          <p className="mt-1 text-sm text-slate-500">
            Completion across the four controls that determine daily academic readiness.
          </p>
        </div>
        <div className="grid divide-y divide-slate-100 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {readinessLanes.map((lane) => {
            const Icon = lane.icon;
            const score = percent(lane.complete, lane.total);
            const needsAttention = lane.total > 0 && lane.complete < lane.total;
            return (
              <Link
                key={lane.label}
                to={target(lane.path, lane.filter)}
                className="group p-4 transition-colors hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-blue-50 group-hover:text-blue-800">
                    <Icon className="h-4 w-4" />
                  </span>
                  <strong
                    className={`text-2xl tabular-nums ${needsAttention ? "text-amber-700" : "text-emerald-700"}`}
                  >
                    {lane.total ? `${score}%` : "—"}
                  </strong>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">{lane.label}</p>
                <p className="mt-1 text-xs text-slate-500">{lane.detail}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${needsAttention ? "bg-amber-500" : "bg-emerald-500"}`}
                    style={{ width: `${lane.total ? score : 0}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </WorkspaceSurface>

      <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.28fr)]">
        <WorkspaceSurface>
          <div className="border-b border-slate-200 p-4">
            <h2 className="font-semibold text-slate-950">Priority actions</h2>
            <p className="mt-1 text-sm text-slate-500">Highest-volume work appears first.</p>
          </div>
          {actions.length ? (
            <div className="divide-y divide-slate-100">
              {actions.map((action) => (
                <Link
                  key={action.label}
                  to={target(action.path, action.filter)}
                  className="group flex min-h-20 items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{action.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{action.detail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <strong className="text-xl tabular-nums text-amber-700">{action.value}</strong>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex items-start gap-3 p-5 text-sm text-slate-600">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <p>No unresolved attendance, marks, timetable, or allocation actions.</p>
            </div>
          )}
        </WorkspaceSurface>

        <WorkspaceSurface>
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="font-semibold text-slate-950">Sections needing intervention</h2>
              <p className="mt-1 text-sm text-slate-500">Top sections ranked by unresolved work.</p>
            </div>
            <Link
              to={target(completionPath, "attention")}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue-700"
            >
              {reportsLabel} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {sectionRisks.length ? (
            <div
              className="overflow-x-auto"
              role="region"
              aria-label="Section exceptions"
              tabIndex={0}
            >
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Class / section</th>
                    <th className="px-4 py-3">Unresolved work</th>
                    <th className="px-4 py-3">Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sectionRisks.slice(0, 6).map(({ section, blockers, score }) => (
                    <tr key={section.sectionId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={target(completionPath, "attention", section.sectionId)}
                          className="font-semibold text-blue-800 hover:underline"
                        >
                          {section.className} · {section.sectionName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{blockers.join(" · ")}</td>
                      <td className="px-4 py-3">
                        <WorkspaceStatus tone={score >= 7 ? "danger" : "warning"}>
                          {score >= 7 ? "High" : "Review"}
                        </WorkspaceStatus>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-5 text-sm text-slate-600">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <p>Every section is complete for attendance, marks, timetable, and allocation.</p>
            </div>
          )}
        </WorkspaceSurface>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <WorkspaceSurface>
          <div className="flex items-end justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="font-semibold text-slate-950">Attendance pulse</h2>
              <p className="mt-1 text-sm text-slate-500">Most recent submitted attendance dates.</p>
            </div>
            <Link
              to={reportTarget("ATTENDANCE_HISTORY")}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue-700"
            >
              View history <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {recentAttendance.length ? (
            <div className="divide-y divide-slate-100">
              {recentAttendance.map((item) => {
                const rate = attendanceRate(item.presentStudents, item.absentStudents);
                return (
                  <div
                    key={item.date}
                    className="grid grid-cols-[76px_minmax(0,1fr)_58px] items-center gap-3 px-4 py-3"
                  >
                    <span className="text-xs font-semibold text-slate-600">
                      {shortDate(item.date)}
                    </span>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${rate !== null && rate < 90 ? "bg-amber-500" : "bg-blue-700"}`}
                        style={{ width: `${rate ?? 0}%` }}
                      />
                    </div>
                    <strong className="text-right text-sm tabular-nums text-slate-900">
                      {rate === null ? "—" : `${rate}%`}
                    </strong>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="p-5 text-sm text-slate-500">
              No attendance has been submitted in the selected period.
            </p>
          )}
        </WorkspaceSurface>

        <WorkspaceSurface>
          <div className="flex items-end justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="font-semibold text-slate-950">Assessment control</h2>
              <p className="mt-1 text-sm text-slate-500">
                Test setup and subject-register completion.
              </p>
            </div>
            <Link
              to={reportTarget("ASSESSMENT_RESULTS")}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue-700"
            >
              Open results <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-slate-100 p-4 text-center">
            <div className="px-2">
              <dt className="text-xs text-slate-500">Tests configured</dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
                {assessmentTests}
              </dd>
            </div>
            <div className="px-2">
              <dt className="text-xs text-slate-500">Subject registers</dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
                {data.assessments.length}
              </dd>
            </div>
            <div className="px-2">
              <dt className="text-xs text-slate-500">Completed</dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">
                {completedAssessmentSheets}
              </dd>
            </div>
          </dl>
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            {data.assessments.length
              ? `${data.assessments.length - completedAssessmentSheets} subject registers remain open or have not started.`
              : "No assessments are configured for this scope."}
          </div>
        </WorkspaceSurface>
      </div>

      <WorkspaceSurface>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">Faculty workload exceptions</h2>
            <p className="mt-1 text-sm text-slate-500">
              {workloadExceptions.length
                ? `${workloadExceptions.length} faculty records differ from their required weekly periods.`
                : "All faculty workloads match their required weekly periods."}
            </p>
          </div>
          <Link
            to={target(allocationPath, "workload-exceptions")}
            className="inline-flex min-h-10 shrink-0 items-center gap-1 text-sm font-semibold text-blue-700"
          >
            Review workload <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </WorkspaceSurface>

      {!data.coverage.length ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          No subject offerings are configured in this scope. Configure academic coverage before
          treating the department as ready.
        </p>
      ) : null}
    </div>
  );
}
