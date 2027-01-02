import { PullRefresh } from "../../../shared/ui/pull-refresh";
import { useClassClock, classPosition } from "../../../shared/lib/class-clock";
import {
  ArrowUpRight,
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  Layers3,
  Megaphone,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { Card } from "../../../shared/ui/card";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { formatClockTime } from "../../../shared/lib/time-format";
import { useTeacherWorkspace } from "../model/teacher-workspace-context";
import {
  WorkspaceButton,
  NoClassAssigned,
  WorkspaceSectionHeading,
  WorkspaceStatus,
  WorkspaceSurface,
} from "./teacher-workspace-primitives";

const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const readableDay = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

function groupLabel(item: { className?: string; sectionName?: string; subjectBatchName?: string }) {
  return (
    [item.className, item.sectionName ?? item.subjectBatchName].filter(Boolean).join(" - ") ||
    "Assigned group"
  );
}

function scopeLabel(item: { programName?: string; className?: string; sectionName?: string }) {
  return [item.programName, item.className, item.sectionName].filter(Boolean).join(" · ");
}

function responsibilityLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const classWorkspacePath = "/workspace/class-workspace";

export function TeacherDashboardPage() {
  const {
    visibleNavigation,
    operatingContext,
    workspace,
    workspaceLoading,
    workspaceError,
    retryWorkspace,
  } = useTeacherWorkspace();
  const navigate = useNavigate();
  const visiblePages = visibleNavigation.flatMap((group) => group.pages);
  const pagePath = (id: string) => {
    const page = visiblePages.find((item) => item.id === id);
    return page ? `/workspace/${page.slug}` : undefined;
  };
  const campusId = operatingContext.campusId;
  const { weekday: todayIndex, time } = useClassClock();
  const today = dayNames[todayIndex] ?? "MONDAY";
  const assignments = useMemo(
    () => workspace?.assignments.filter((item) => !campusId || item.campusId === campusId) ?? [],
    [campusId, workspace],
  );
  const timetableEntries = useMemo(
    () =>
      (workspace?.timetableEntries ?? []).filter(
        (item) => item.state !== "CANCELLED" && (!campusId || item.campusId === campusId),
      ),
    [campusId, workspace],
  );
  const uniqueGroups = useMemo(
    () =>
      new Set(
        assignments.map(
          (item) =>
            item.sectionId ?? item.subjectBatchId ?? `${item.classId}:${item.subjectOfferingId}`,
        ),
      ).size,
    [assignments],
  );
  const uniqueSubjects = useMemo(
    () => new Set(assignments.map((item) => item.subjectName)).size,
    [assignments],
  );
  const schedule = useMemo(() => {
    for (let offset = 0; offset < 7; offset += 1) {
      const day = dayNames[(todayIndex + offset) % 7]!;
      const entries = timetableEntries
        .filter((item) => item.dayOfWeek === day)
        .sort((left, right) => left.startTime.localeCompare(right.startTime));
      if (entries.length) return { day, offset, entries };
    }
    return { day: today, offset: 0, entries: [] };
  }, [timetableEntries, today, todayIndex]);

  if (workspaceLoading && !workspace) return <LoadingState label="Loading academic workspace" />;
  if (workspaceError)
    return (
      <ErrorState message={workspaceError} {...(retryWorkspace ? { retry: retryWorkspace } : {})} />
    );
  if (!workspace)
    return (
      <ErrorState message="We could not load your teaching profile. Please contact the administration." />
    );

  const required = assignments.reduce((sum, item) => sum + item.requiredPeriods, 0);
  const scheduled = assignments.reduce((sum, item) => sum + item.scheduledPeriods, 0);
  const incompleteAssignments = assignments.filter((item) => item.status === "INCOMPLETE");
  const visibleIssues = workspace.issues.filter(
    (item) => !item.campusId || !campusId || item.campusId === campusId,
  );
  const responsibilities = workspace.responsibilities.filter(
    (item) =>
      item.responsibilityType !== "SECTION_INCHARGE" && (!campusId || item.campusId === campusId),
  );
  const todayEntries = timetableEntries
    .filter((item) => item.dayOfWeek === today)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  const substitutionsToday = todayEntries.filter((item) => item.state === "SUBSTITUTION").length;
  const timetableAvailable = workspace?.timetableAvailable !== false;
  const openAttention = visibleIssues.length + incompleteAssignments.length;
  const responsibilityPath = (type: string) => {
    if (type === "CLASS_TEACHER") return pagePath("section_workspace");
    if (type === "MENTOR") return pagePath("mentoring");
    return undefined;
  };
  const schedulePath = timetableAvailable ? pagePath("schedule") : undefined;
  const { current, next } = classPosition(todayEntries, time);
  const period = current ?? next;
  const summary = [
    {
      label: "Periods today",
      requiresTimetable: true,
      value: todayEntries.length,
      detail: "Published timetable",
      icon: CalendarClock,
      badge: "Today",
      tone: "bg-blue-50 text-blue-700 border-blue-200",
      path: schedulePath,
    },
    {
      label: current ? "In progress" : next ? "Next period" : "Day summary",
      requiresTimetable: true,
      value: period ? formatClockTime(period.startTime) : todayEntries.length ? "Finished" : "—",
      detail: period
        ? period.subjectName + " · " + groupLabel(period)
        : todayEntries.length
          ? "No more periods"
          : "No periods today",
      icon: BookOpen,
      badge: "Today",
      tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
      path: schedulePath,
    },
    {
      label: "Substitutions",
      requiresTimetable: true,
      value: substitutionsToday,
      detail: "Temporary coverage",
      icon: CalendarCheck,
      badge: "Today",
      tone: "bg-violet-50 text-violet-700 border-violet-200",
      path: schedulePath,
    },
    {
      label: "Needs attention",
      value: openAttention,
      detail: "Allocation or setup issues",
      icon: AlertTriangle,
      badge: openAttention ? "Review" : "Clear",
      tone: openAttention
        ? "bg-rose-50 text-rose-700 border-rose-200"
        : "bg-emerald-50 text-emerald-700 border-emerald-200",
      path: openAttention ? "#teaching-issues" : undefined,
    },
    {
      label: "Teaching groups",
      value: uniqueGroups,
      detail: "Classes and sections",
      icon: GraduationCap,
      badge: "Assigned",
      tone: "bg-blue-50 text-blue-700 border-blue-200",
      path: pagePath("classes"),
    },
    {
      label: "Subjects handled",
      value: uniqueSubjects,
      detail: assignments.length + " active assignment" + (assignments.length === 1 ? "" : "s"),
      icon: BookOpen,
      badge: "Active",
      tone: "bg-teal-50 text-teal-700 border-teal-200",
      path: "#teaching-assignments",
    },
    {
      label: "Weekly periods",
      requiresTimetable: true,
      value: scheduled + " / " + required,
      detail: "Scheduled / required",
      icon: CalendarClock,
      badge: "Weekly",
      tone: "bg-amber-50 text-amber-800 border-amber-200",
      path: pagePath("workload") ?? schedulePath,
    },
    {
      label: "Responsibilities",
      value: responsibilities.length,
      detail: responsibilities.length ? "Assigned duties" : "Teaching only",
      icon: ShieldCheck,
      badge: "Roles",
      tone: "bg-indigo-50 text-indigo-700 border-indigo-200",
      path: responsibilities.length ? "#teaching-duties" : undefined,
    },
  ].filter((item) => !item.requiresTimetable || timetableAvailable);
  const quickActions = [
    {
      id: "attendance",
      label: "Mark attendance",
      description: "Open assigned teaching sessions.",
      icon: CalendarCheck,
    },
    {
      id: "marks_entry",
      label: "Enter marks",
      description: "Record marks for an open assessment.",
      icon: ClipboardCheck,
    },
    {
      id: "daily_updates",
      label: "Student update",
      description: "Publish an update to students and parents.",
      icon: Megaphone,
    },
    {
      id: "classes",
      label: "My classes",
      description: "Open assigned class and student records.",
      icon: UsersRound,
    },
  ]
    .map((item) => ({ ...item, path: pagePath(item.id) }))
    .filter((item) => item.path);

  const hasTeaching = assignments.length > 0 || timetableEntries.length > 0;
  const sectionPath = pagePath("section_workspace");
  const classSection = responsibilities.find(
    (item) => item.responsibilityType === "CLASS_TEACHER" && item.sectionId,
  );
  const otherResponsibilities = responsibilities.filter(
    (item) => hasTeaching || !sectionPath || item.id !== classSection?.id,
  );
  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
  if (!hasTeaching && !responsibilities.length) {
    return <NoClassAssigned title={workspace.teacher.fullName} />;
  }

  return (
    <div className="teacher-overview relative mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-5 lg:p-6">
      {retryWorkspace && <PullRefresh disabled={workspaceLoading} onRefresh={retryWorkspace} />}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold text-slate-500">{dateLabel}</p>
          <h1 className="text-base font-bold tracking-tight text-slate-950 sm:text-lg lg:text-xl">
            {workspace.teacher.fullName}
          </h1>
        </div>
        {pagePath("schedule") && hasTeaching && (
          <button
            type="button"
            onClick={() => navigate(pagePath("schedule")!)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 lg:min-h-11"
          >
            <CalendarClock size={16} aria-hidden />
            <span className="max-[360px]:sr-only">Timetable</span>
          </button>
        )}
      </header>
      {!hasTeaching && classSection && sectionPath && (
        <WorkspaceSurface className="overflow-hidden">
          <div className="bg-slate-900 px-4 py-4 text-white">
            <p className="text-xs font-medium text-blue-100">My section</p>
            <h2 className="mt-1 font-bold">{groupLabel(classSection)}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {[
              ["STUDENTS", "Students"],
              ["TIMETABLE", "Class timetable"],
              ["FOLLOW_UPS", "Follow-ups"],
              ["EXAMINATIONS", "Examination results"],
            ].map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-blue-50"
                onClick={() =>
                  navigate(sectionPath, {
                    state: { sectionTab: tab, sectionId: classSection.sectionId },
                  })
                }
              >
                {label}
                <ChevronRight size={16} aria-hidden className="text-slate-400" />
              </button>
            ))}
          </div>
        </WorkspaceSurface>
      )}
      {hasTeaching && (
        <>
          <section aria-label="Teaching overview" className="@container">
            <h2 className="sr-only">Daily teaching control</h2>
            <div className="grid grid-cols-2 gap-2 @min-[44rem]:gap-3 @min-[44rem]:grid-cols-4">
              {summary.map(({ label, value, detail, icon: Icon, badge, tone, path }) => {
                const card = (
                  <Card
                    className={
                      "flex h-full flex-col p-2.5 @min-[44rem]:p-3.5 " +
                      (path ? "transition-colors hover:border-blue-400" : "")
                    }
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={
                          "grid size-7 place-items-center rounded-lg border @min-[44rem]:size-9 " +
                          tone
                        }
                      >
                        <Icon size={17} aria-hidden />
                      </span>
                      <span
                        className={
                          "hidden rounded-full border px-2 py-0.5 text-[10px] font-bold @min-[44rem]:inline " +
                          tone
                        }
                      >
                        {badge}
                      </span>
                      {path && (
                        <ArrowUpRight
                          size={14}
                          aria-hidden
                          className="text-slate-500 @min-[44rem]:hidden"
                        />
                      )}
                    </div>
                    <p className="mt-2 flex-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      {label}
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold tabular-nums tracking-tight text-slate-900 @min-[44rem]:text-xl">
                      {value}
                    </p>
                    <div className="mt-2 flex min-h-9 items-start justify-between gap-1 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500 max-[640px]:sr-only">
                      <span className="[overflow-wrap:anywhere]">{detail}</span>
                      {path && <ArrowUpRight size={14} aria-hidden className="shrink-0" />}
                    </div>
                  </Card>
                );
                return path ? (
                  <button
                    type="button"
                    key={label}
                    className="min-w-0 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-blue-600"
                    onClick={() => {
                      if (path.startsWith("#")) {
                        const target = document.getElementById(path.slice(1));
                        target?.focus({ preventScroll: true });
                        target?.scrollIntoView({ block: "start" });
                      } else navigate(path);
                    }}
                  >
                    {card}
                  </button>
                ) : (
                  <div className="min-w-0" key={label}>
                    {card}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
            <WorkspaceSurface className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {schedule.offset === 0
                    ? "Today's schedule"
                    : `Next up · ${readableDay(schedule.day)}`}
                </h2>
                {timetableAvailable && schedule.entries.length > 0 && (
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                    {schedule.entries.length} {schedule.entries.length === 1 ? "period" : "periods"}
                  </span>
                )}
              </div>
              {!timetableAvailable ? (
                <p className="px-4 py-10 text-center text-sm font-semibold text-slate-600">
                  For timetable access, please contact the administration.
                </p>
              ) : schedule.entries.length ? (
                <div className="teaching-agenda">
                  {schedule.entries.map((item) => (
                    <button
                      key={item.id}
                      onClick={() =>
                        navigate(classWorkspacePath, {
                          state: { offeringId: item.subjectOfferingId },
                        })
                      }
                      className="teaching-period"
                    >
                      <span className="period-time">
                        <strong className="block text-xs font-semibold text-blue-800">
                          {formatClockTime(item.startTime)} - {formatClockTime(item.endTime)}
                        </strong>
                        <small className="hidden text-[11px] font-semibold text-slate-500 sm:inline">
                          {readableDay(item.dayOfWeek)}
                        </small>
                      </span>
                      <span className="min-w-0">
                        <strong className="block text-sm font-semibold text-slate-950">
                          {item.subjectName}
                        </strong>
                        <small className="text-xs font-medium text-slate-500">
                          {groupLabel(item)}
                        </small>
                      </span>
                      <WorkspaceStatus tone={item.state === "SUBSTITUTION" ? "warning" : "info"}>
                        {item.state === "SUBSTITUTION"
                          ? "Substitution"
                          : responsibilityLabel(item.componentType || "Theory")}
                      </WorkspaceStatus>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-10 text-center text-sm font-semibold text-slate-500">
                  No timetable published yet.
                </p>
              )}
            </WorkspaceSurface>

            <WorkspaceSurface className="teaching-actions">
              <WorkspaceSectionHeading title="Quick access" />
              <div className="teaching-actions-grid lg:divide-y lg:divide-slate-100">
                {quickActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.path!)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-blue-50/50 max-lg:rounded-xl max-lg:bg-blue-50 max-lg:gap-2 max-lg:px-2 max-lg:py-2"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-blue-50 text-blue-950">
                        <Icon size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-xs text-slate-900">{item.label}</strong>
                        <small className="mt-0.5 hidden text-xs font-medium text-slate-600 lg:block">
                          {item.description}
                        </small>
                      </span>
                      <ChevronRight size={15} className="text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </WorkspaceSurface>
          </div>
        </>
      )}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.85fr)]">
        {assignments.length > 0 && (
          <WorkspaceSurface id="teaching-assignments" tabIndex={-1} className="max-lg:order-last">
            <WorkspaceSectionHeading
              title="My teaching assignments"
              action={
                pagePath("classes") ? (
                  <WorkspaceButton onClick={() => navigate(pagePath("classes")!)}>
                    View all classes
                  </WorkspaceButton>
                ) : undefined
              }
            />
            <div className="divide-y divide-slate-100 lg:hidden">
              {assignments.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    navigate(classWorkspacePath, { state: { offeringId: item.subjectOfferingId } })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-blue-50"
                >
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm font-semibold text-slate-900">
                      {item.subjectName}
                    </strong>
                    <span className="mt-1 block text-xs text-slate-500">
                      {groupLabel(item)} · {responsibilityLabel(item.assignmentRole)}
                    </span>
                  </span>
                  <span className="text-xs font-medium tabular-nums text-slate-600">
                    {timetableAvailable ? `${item.scheduledPeriods}/${item.requiredPeriods}` : "—"}{" "}
                    periods
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-400" aria-hidden />
                </button>
              ))}
            </div>
            <div className="hidden overflow-x-auto lg:block">
              <table className="teacher-records w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left">
                    {["Class / Section", "Subject", "Role", "Periods", "Status"].map((label) => (
                      <th
                        key={label}
                        className="px-4 py-3 text-[10px] font-extrabold uppercase text-slate-500"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {assignments.slice(0, 8).map((item) => (
                    <tr
                      key={item.id}
                      onClick={() =>
                        navigate(classWorkspacePath, {
                          state: { offeringId: item.subjectOfferingId },
                        })
                      }
                      className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-blue-50/50"
                    >
                      <td
                        data-label="Class / Section"
                        className="px-4 py-3 text-xs font-bold text-slate-900"
                      >
                        <button
                          type="button"
                          className="text-left max-lg:text-brand-700"
                          aria-label={`Open ${groupLabel(item)} · ${item.subjectName}`}
                        >
                          {groupLabel(item)}
                        </button>
                      </td>
                      <td
                        data-label="Subject"
                        className="px-4 py-3 text-xs font-semibold text-slate-700"
                      >
                        {item.subjectName}
                      </td>
                      <td
                        data-label="Role"
                        className="px-4 py-3 text-xs font-semibold text-slate-600"
                      >
                        {responsibilityLabel(item.assignmentRole)}
                      </td>
                      <td
                        data-label="Periods"
                        className="px-4 py-3 text-xs font-bold text-slate-800"
                      >
                        {timetableAvailable
                          ? `${item.scheduledPeriods} / ${item.requiredPeriods}`
                          : "—"}
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <WorkspaceStatus
                          tone={
                            item.status === "COMPLETE"
                              ? "success"
                              : item.status === "UNAVAILABLE"
                                ? "info"
                                : "warning"
                          }
                        >
                          {item.status === "COMPLETE"
                            ? "Ready"
                            : item.status === "UNAVAILABLE"
                              ? "Timetable unavailable"
                              : "Incomplete"}
                        </WorkspaceStatus>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </WorkspaceSurface>
        )}

        <div className="space-y-5 empty:hidden">
          {hasTeaching && (incompleteAssignments.length || visibleIssues.length) ? (
            <WorkspaceSurface id="teaching-issues" tabIndex={-1}>
              <WorkspaceSectionHeading
                title="Action required"
                description="Allocation issues that need correction."
              />
              <div className="divide-y divide-slate-100">
                {visibleIssues.slice(0, 4).map((item, index) => {
                  const actionPath = item.actionPath ?? pagePath("workload");
                  return (
                    <button
                      key={`${item.code}-${index}`}
                      onClick={() => actionPath && navigate(actionPath)}
                      disabled={!actionPath}
                      className="flex w-full items-start gap-3 px-4 py-3.5 text-left enabled:hover:bg-slate-50"
                    >
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-xs text-slate-900">{item.reason}</strong>
                        <small className="mt-1 block text-[11px] font-medium text-slate-500">
                          {item.recommendedAction === "Open Class Setup"
                            ? "Please contact the administration."
                            : item.recommendedAction}
                        </small>
                      </span>
                    </button>
                  );
                })}
                {!visibleIssues.length &&
                  incompleteAssignments.slice(0, 4).map((item) => (
                    <div key={item.id} className="flex items-start gap-3 px-4 py-3.5">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>
                        <strong className="block text-xs text-slate-900">
                          {groupLabel(item)} · {item.subjectName}
                        </strong>
                        <small className="mt-1 block text-[11px] font-medium text-slate-500">
                          {item.unscheduledPeriods} required period
                          {item.unscheduledPeriods === 1 ? " is" : "s are"} not scheduled.
                        </small>
                      </span>
                    </div>
                  ))}
              </div>
            </WorkspaceSurface>
          ) : null}

          {otherResponsibilities.length > 0 && (
            <WorkspaceSurface id="teaching-duties" tabIndex={-1}>
              <WorkspaceSectionHeading title="My responsibilities" />
              <div className="divide-y divide-slate-100">
                {otherResponsibilities.map((item) => {
                  const path = responsibilityPath(item.responsibilityType);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      disabled={!path}
                      onClick={() =>
                        path && navigate(path, { state: { sectionId: item.sectionId } })
                      }
                      className="flex w-full items-start gap-3 px-4 py-3.5 text-left enabled:hover:bg-blue-50/50 disabled:cursor-default"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-blue-50 text-blue-950">
                        <Layers3 size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-xs text-slate-900">
                          {responsibilityLabel(item.responsibilityType)}
                        </strong>
                        <small className="mt-1 block text-[11px] font-medium leading-4 text-slate-500">
                          {scopeLabel(item)}
                        </small>
                      </span>
                      {path ? <ChevronRight className="mt-2 h-4 w-4 text-slate-400" /> : null}
                    </button>
                  );
                })}
              </div>
            </WorkspaceSurface>
          )}
        </div>
      </div>
    </div>
  );
}
