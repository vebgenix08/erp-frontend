import { formatAppDate } from "../../../shared/lib/date-format";
import { ArrowRight, CalendarCheck, CheckCircle2, ClipboardCheck } from "lucide-react";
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
  const dailyOperationsTitle = leadership
    ? "Institution academic operations"
    : coordination
      ? "Daily academic operations"
      : "Daily department operations";
  const reportsLabel = leadership
    ? "Open institution reports"
    : coordination
      ? "Open academic reports"
      : "Open department reports";
  const target = (path: string, filter: string, sectionId?: string) => {
    const query = new URLSearchParams({ filter });
    return {
      to: `/workspace/${path}?${query.toString()}`,
      state: {
        ...(data.scope.responsibilityId ? { scopeId: data.scope.responsibilityId } : {}),
        ...(sectionId ? { sectionId } : {}),
      },
    };
  };
  const reportTarget = (report: "ATTENDANCE_HISTORY" | "ASSESSMENT_RESULTS") => {
    const query = new URLSearchParams({ report });
    return {
      to: `/workspace/${completionPath}?${query.toString()}`,
      state: data.scope.responsibilityId ? { scopeId: data.scope.responsibilityId } : undefined,
    };
  };

  const attendanceSubmitted = data.completion.filter(
    (item) => item.attendanceStatus === "SUBMITTED",
  ).length;
  const marksSubmitted = data.completion.reduce((sum, item) => sum + item.marksSubmitted, 0);
  const marksPending = data.completion.reduce((sum, item) => sum + item.marksPending, 0);
  const marksTotal = marksSubmitted + marksPending;
  const workloadExceptions = data.faculty.filter(
    (item) => item.scheduledPeriods !== item.requiredPeriods,
  );
  const readinessCandidates: Array<[number, number]> = [
    [attendanceSubmitted, data.completion.length],
    [marksSubmitted, marksTotal],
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
  ];
  const recentAttendance = [...data.attendanceHistory]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-7);

  const sectionRisks = data.completion
    .map((section) => {
      const blockers = [
        section.attendanceStatus !== "SUBMITTED" ? "Attendance" : null,
        section.marksPending > 0 ? `${section.marksPending} marks` : null,
      ].filter(Boolean) as string[];
      const score =
        Number(section.attendanceStatus !== "SUBMITTED") * 4 + Number(section.marksPending > 0) * 3;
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
  ]
    .filter((action) => action.value > 0)
    .sort((left, right) => right.value - left.value);

  return (
    <div className="space-y-5" data-testid="department-operational-overview">
      <section
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        aria-labelledby="academic-control-title"
      >
        <div className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CalendarCheck size={15} className="shrink-0 text-blue-700" aria-hidden />
            {formatAppDate(data.date)}
            {data.scope.programName && data.availableScopes.length <= 1
              ? ` · ${data.scope.programName}`
              : ""}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <h2
              id="academic-control-title"
              className="text-sm font-semibold text-slate-900 lg:text-base"
            >
              {dailyOperationsTitle}
            </h2>
            <strong className="text-base font-bold tabular-nums text-blue-800">
              {readinessScore === null ? "—" : `${readinessScore}%`}
            </strong>
          </div>
          {readinessScore !== null && (
            <progress
              aria-label="Daily completion"
              className="mt-2 block h-1.5 w-full overflow-hidden rounded-full accent-blue-600 [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:bg-blue-600"
              value={readinessScore}
              max={100}
            />
          )}
        </div>
        <dl className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 lg:grid-cols-4">
          {[
            ["Faculty", data.summary.faculty],
            ["Class sections", data.summary.sections, `${data.summary.classes} classes`],
            [
              "Attendance submitted",
              attendanceSubmitted,
              `${data.summary.pendingAttendanceSections} sections pending`,
            ],
            ["Marks submitted", marksSubmitted, `${marksPending} registers pending`],
          ].map(([label, value, detail]) => (
            <div key={label} className="bg-white px-3 py-3 sm:px-4">
              <dt className="text-xs font-medium text-slate-600">{label}</dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <strong className="text-lg font-bold tabular-nums text-slate-950">{value}</strong>
                {detail && <span className="text-xs text-slate-500">{detail}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <WorkspaceSurface>
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-950">Daily completion</h2>
        </div>
        <div className="grid divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0">
          {readinessLanes.map((lane) => {
            const Icon = lane.icon;
            const score = percent(lane.complete, lane.total);
            const needsAttention = lane.total > 0 && lane.complete < lane.total;
            return (
              <Link
                key={lane.label}
                {...target(lane.path, lane.filter)}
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.28fr)]">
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
                  {...target(action.path, action.filter)}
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
              <p>No unresolved attendance or marks actions.</p>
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
              {...target(completionPath, "attention")}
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
              <table className="teacher-records w-full min-w-[620px] text-left text-sm">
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
                      <td data-label="Class / section" className="px-4 py-3">
                        <Link
                          {...target(completionPath, "attention", section.sectionId)}
                          className="font-semibold text-blue-800 hover:underline"
                        >
                          {section.className} · {section.sectionName}
                        </Link>
                      </td>
                      <td data-label="Unresolved work" className="px-4 py-3 text-slate-700">
                        {blockers.join(" · ")}
                      </td>
                      <td data-label="Priority" className="px-4 py-3">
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
              <p>Every section is complete for attendance and marks.</p>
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
              {...reportTarget("ATTENDANCE_HISTORY")}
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
              {...reportTarget("ASSESSMENT_RESULTS")}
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
            {...target(allocationPath, "workload-exceptions")}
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
