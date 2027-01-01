import { Suspense, type ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { lazyComponent } from "../../../shared/lib/lazy-component";
import {
  canAccessTeacherPage,
  findTeacherPage,
  teacherPagePath,
} from "../model/teacher-workspace.config";
import { useTeacherWorkspace } from "../model/teacher-workspace-context";

const TeacherAttendancePage = lazyComponent(
  () => import("./teacher-attendance-page"),
  "TeacherAttendancePage",
);
const TeacherDashboardPage = lazyComponent(
  () => import("./teacher-dashboard-page"),
  "TeacherDashboardPage",
);
const TeacherDailyUpdatesPage = lazyComponent(
  () => import("./teacher-daily-updates-page"),
  "TeacherDailyUpdatesPage",
);
const TeacherMarksPage = lazyComponent(() => import("./teacher-marks-page"), "TeacherMarksPage");
const TeacherOperationalPage = lazyComponent(
  () => import("./teacher-operational-page"),
  "TeacherOperationalPage",
);
const TeacherProfilePage = lazyComponent(
  () => import("./teacher-profile-page"),
  "TeacherProfilePage",
);
const TeacherReportsPage = lazyComponent(
  () => import("./teacher-reports-page"),
  "TeacherReportsPage",
);
const TeacherSchedulePage = lazyComponent(
  () => import("./teacher-schedule-page"),
  "TeacherSchedulePage",
);
const TeacherDiaryPage = lazyComponent(
  () => import("../../teacher-content/ui/teacher-diary-page"),
  "TeacherDiaryPage",
);
const TeacherLessonPlansPage = lazyComponent(
  () => import("../../teacher-content/ui/teacher-lesson-plans-page"),
  "TeacherLessonPlansPage",
);
const TeacherResourcesPage = lazyComponent(
  () => import("../../teacher-content/ui/teacher-resources-page"),
  "TeacherResourcesPage",
);
const TeacherCourseworkPage = lazyComponent(
  () => import("../../teacher-engagement/ui/teacher-coursework-page"),
  "TeacherCourseworkPage",
);
const TeacherDoubtsPage = lazyComponent(
  () => import("../../teacher-engagement/ui/teacher-doubts-page"),
  "TeacherDoubtsPage",
);
const TeacherSubmissionsPage = lazyComponent(
  () => import("../../teacher-engagement/ui/teacher-submissions-page"),
  "TeacherSubmissionsPage",
);
const TeacherClassesPage = lazyComponent(
  () => import("../../teacher-classes/ui/teacher-classes-page"),
  "TeacherClassesPage",
);
const TeacherClassWorkspacePage = lazyComponent(
  () => import("../../teacher-classes/ui/teacher-class-workspace-page"),
  "TeacherClassWorkspacePage",
);
const TeacherSubstitutionsPage = lazyComponent(
  () => import("../../teacher-classes/ui/teacher-substitutions-page"),
  "TeacherSubstitutionsPage",
);
const TeacherSelfWorkloadPage = lazyComponent(
  () => import("../../teacher-classes/ui/teacher-self-workload-page"),
  "TeacherSelfWorkloadPage",
);
const TeacherHistoryPage = lazyComponent(
  () => import("../../teacher-history/ui/teacher-history-page"),
  "TeacherHistoryPage",
);
const TeacherMentoringPage = lazyComponent(
  () => import("../../teacher-mentoring/ui/teacher-mentoring-page"),
  "TeacherMentoringPage",
);
const TeacherSectionWorkspacePage = lazyComponent(
  () => import("../../teacher-section/ui/teacher-section-workspace-page"),
  "TeacherSectionWorkspacePage",
);
const TeacherDepartmentPage = lazyComponent(
  () => import("../../teacher-department/ui/teacher-department-page"),
  "TeacherDepartmentPage",
);
const GradebookModerationPage = lazyComponent(
  () => import("../../teacher-marks/ui/gradebook-moderation-page"),
  "GradebookModerationPage",
);
const ExaminationWorkQueuePage = lazyComponent(
  () => import("../../examinations/ui/examination-work-queue-page"),
  "ExaminationWorkQueuePage",
);

function TeacherPageBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingState label="Loading page" />}>{children}</Suspense>;
}

export function TeacherWorkspacePage() {
  const { capabilities, workspace, workspaceLoading, workspaceError, retryWorkspace } =
    useTeacherWorkspace();
  const { pageSlug } = useParams<{ pageSlug: string }>();
  const location = useLocation();
  const resolvedPageSlug = pageSlug;
  const page = findTeacherPage(resolvedPageSlug);

  if (location.pathname.startsWith("/teacher/")) {
    return (
      <Navigate
        to={{ pathname: teacherPagePath(page), search: location.search }}
        state={location.state}
        replace
      />
    );
  }

  if (!resolvedPageSlug || (page.slug !== resolvedPageSlug && page.id !== resolvedPageSlug)) {
    return <Navigate to={teacherPagePath(page)} replace />;
  }
  if (workspaceLoading && !workspace) {
    return <LoadingState label="Loading academic workspace" />;
  }
  const workspaceUnavailable = !workspaceLoading && (!workspace || Boolean(workspaceError));
  if (workspaceUnavailable && page.id !== "profile") {
    return (
      <ErrorState
        message={workspaceError ?? "The academic workspace is unavailable."}
        {...(retryWorkspace ? { retry: retryWorkspace } : {})}
      />
    );
  }
  if (!workspaceLoading && !workspaceUnavailable && !canAccessTeacherPage(page, capabilities)) {
    return <Navigate to="/workspace/dashboard" replace />;
  }
  if (page.id === "dashboard" && !workspaceUnavailable) {
    if (
      capabilities.roleCodes.has("PRINCIPAL") ||
      capabilities.roleCodes.has("VICE_PRINCIPAL") ||
      capabilities.roleCodes.has("DEAN")
    ) {
      return <Navigate to="/workspace/institution-overview" replace />;
    }
    if (capabilities.responsibilityTypes.has("HOD")) {
      return <Navigate to="/workspace/department-overview" replace />;
    }
    if (capabilities.responsibilityTypes.has("PROGRAM_COORDINATOR")) {
      return <Navigate to="/workspace/operations-overview" replace />;
    }
  }
  let content: ReactNode;
  if (page.id === "dept_gradebook") content = <GradebookModerationPage />;
  else if (page.id.startsWith("dept_"))
    content = <TeacherDepartmentPage key={page.id} page={page} />;
  else if (page.id.startsWith("coord_"))
    content = <TeacherDepartmentPage key={page.id} page={page} />;
  else if (
    [
      "leadership_dashboard",
      "academic_overview",
      "leadership_faculty",
      "attendance_timetable_mon",
      "leadership_reports",
    ].includes(page.id)
  )
    content = <TeacherDepartmentPage key={page.id} page={page} />;
  else if (page.kind === "dashboard") content = <TeacherDashboardPage />;
  else if (page.kind === "schedule") content = <TeacherSchedulePage />;
  else if (page.kind === "marks") content = <TeacherMarksPage />;
  else if (page.kind === "reports") content = <TeacherReportsPage />;
  else if (page.kind === "profile") content = <TeacherProfilePage />;
  else if (page.id === "attendance") content = <TeacherAttendancePage />;
  else if (page.id === "daily_updates") content = <TeacherDailyUpdatesPage />;
  else if (page.id === "lesson_plans") content = <TeacherLessonPlansPage />;
  else if (page.id === "teaching_diary") content = <TeacherDiaryPage />;
  else if (page.id === "teaching_resources") content = <TeacherResourcesPage />;
  else if (page.id === "coursework") content = <TeacherCourseworkPage />;
  else if (page.id === "submission_review") content = <TeacherSubmissionsPage />;
  else if (page.id === "academic_doubts") content = <TeacherDoubtsPage />;
  else if (page.id === "classes") content = <TeacherClassesPage />;
  else if (page.id === "class_workspace") content = <TeacherClassWorkspacePage />;
  else if (page.id === "substitutions") content = <TeacherSubstitutionsPage />;
  else if (page.id === "workload") content = <TeacherSelfWorkloadPage />;
  else if (page.id === "attendance_history") content = <TeacherHistoryPage mode="ATTENDANCE" />;
  else if (page.id === "marks_history") content = <TeacherHistoryPage mode="MARKS" />;
  else if (page.id === "formal_examinations") content = <ExaminationWorkQueuePage />;
  else if (page.id === "mentoring") content = <TeacherMentoringPage />;
  else if (page.id === "section_workspace") {
    const state = location.state as { sectionId?: unknown; sectionTab?: unknown } | null;
    content = (
      <TeacherSectionWorkspacePage
        key={location.key}
        initialSection={state?.sectionId}
        initialTab={state?.sectionTab}
      />
    );
  } else content = <TeacherOperationalPage page={page} />;

  return <TeacherPageBoundary>{content}</TeacherPageBoundary>;
}
