import { Navigate } from "react-router-dom";
import { lazyComponent } from "../../shared/lib/lazy-component";
import { getSessionDashboardPath } from "../../features/session/api/session.api";
import { useSession } from "../../features/session/model/session-provider";

const TenantLayout = lazyComponent(() => import("./tenant-layout"), "TenantLayout");
const TeacherWorkspaceLayout = lazyComponent(
  () => import("../../features/teacher-workspace/ui/teacher-workspace-layout"),
  "TeacherWorkspaceLayout",
);

export function ExaminationWorkspaceLayout() {
  const { session } = useSession();
  const dashboardPath = getSessionDashboardPath(session);

  if (dashboardPath === "/admin/dashboard" || dashboardPath === "/admin/examinations")
    return <TenantLayout />;
  if (dashboardPath === "/workspace/dashboard") return <TeacherWorkspaceLayout />;
  if (!session) return <Navigate to="/login" replace />;

  return <Navigate to={dashboardPath} replace />;
}
