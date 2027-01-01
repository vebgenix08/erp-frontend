import { PortalRecovery } from "../../../shared/ui/portal-recovery";
import { portalAudience, portalReadFailure } from "../../../shared/lib/portal-recovery";
import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { getSessionDashboardPath } from "../api/session.api";
import { useSession } from "../model/session-provider";
import { WorkspaceLaunch } from "../../portal/ui/portal-launch";
import { RecoveryScreen } from "../../../shared/ui/offline-screen";
import { useIsMobileDevice, useMobileRoleAccess } from "../model/mobile-access";
import { MobileAccessBlocked } from "./mobile-access-blocked";

export function ProtectedRoutes({
  children,
  allowedRoles,
  enforceMobileAccess = false,
}: {
  children?: ReactNode;
  allowedRoles?: readonly string[];
  enforceMobileAccess?: boolean;
}) {
  const { status, session, refreshSession, expired, failure } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const audience = portalAudience(location.pathname);
  const isMobileDevice = useIsMobileDevice();
  const assignedRoleCodes = new Set(
    [session?.user.role, ...(session?.user.roles ?? []).map((assignment) => assignment.code)]
      .filter((value): value is string => Boolean(value))
      .map((value) => value.trim().toUpperCase()),
  );
  const role = session?.user.role?.trim().toUpperCase();
  const mobileAccess = useMobileRoleAccess({
    enabled: enforceMobileAccess && isMobileDevice && status === "authenticated",
    ...(role ? { role } : {}),
    ...(session?.user.id ? { userId: session.user.id } : {}),
  });

  if (status === "loading") return <WorkspaceLaunch label="Checking your session…" />;
  if (audience && status === "anonymous" && expired)
    return (
      <PortalRecovery
        issue="expired"
        audience={audience}
        onLogin={() =>
          navigate("/login", { replace: true, state: { resumePortal: location.pathname } })
        }
      />
    );
  if (audience && status === "error")
    return (
      <PortalRecovery
        audience={audience}
        {...portalReadFailure(failure)}
        onRetry={() => void refreshSession()}
      />
    );
  if (status === "error")
    return (
      <RecoveryScreen
        title="We couldn’t check your session"
        message="Try reconnecting to your workspace. If this keeps happening, sign in again."
        autoRetry
        onRetry={() => void refreshSession()}
        secondary={{ label: "Sign out", href: "/logout" }}
      />
    );
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (
    allowedRoles?.length &&
    !allowedRoles.some((code) => assignedRoleCodes.has(code.trim().toUpperCase()))
  ) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }

  if (mobileAccess.status === "checking")
    return <WorkspaceLaunch label="Checking mobile access…" />;
  if (mobileAccess.status === "error")
    return (
      <RecoveryScreen
        title="Mobile access could not be verified"
        message="Check your connection and try again."
        autoRetry
        onRetry={mobileAccess.retry}
      />
    );
  if (mobileAccess.status === "blocked") {
    return <MobileAccessBlocked />;
  }

  if (children) return <>{children}</>;
  return <Outlet />;
}
