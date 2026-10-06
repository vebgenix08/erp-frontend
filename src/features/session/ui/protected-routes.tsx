import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getSessionDashboardPath } from "../api/session.api";
import { useSession } from "../model/session-provider";
import { ErrorState } from "../../../shared/ui/page-state";
import { isMobileRoleAllowed, useIsMobileDevice } from "../model/mobile-access";
import { MobileAccessBlocked } from "./mobile-access-blocked";

export function ProtectedRoutes({
  children,
  allowedRoles,
}: {
  children?: ReactNode;
  allowedRoles?: readonly string[];
}) {
  const { status, session, error, refreshSession } = useSession();
  const location = useLocation();
  const isMobileDevice = useIsMobileDevice();

  if (status === "loading") {
    return (
      <main
        aria-busy="true"
        className="grid min-h-screen place-items-center bg-slate-50 text-sm font-medium text-slate-600"
      >
        Loading secure session...
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
        <ErrorState
          message={error ?? "The secure session could not be loaded."}
          retry={() => void refreshSession()}
        />
      </main>
    );
  }

  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const role = session?.user.role?.trim().toUpperCase();
  if (isMobileDevice && !isMobileRoleAllowed(role)) {
    return <MobileAccessBlocked />;
  }

  if (allowedRoles?.length && (!role || !allowedRoles.includes(role))) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }

  if (children) return <>{children}</>;
  return <Outlet />;
}
