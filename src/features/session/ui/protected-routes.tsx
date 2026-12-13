import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getSessionDashboardPath } from "../api/session.api";
import { useSession } from "../model/session-provider";
import { ErrorState } from "../../../shared/ui/page-state";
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
  const { status, session, error, refreshSession } = useSession();
  const location = useLocation();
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

  if (
    allowedRoles?.length &&
    !allowedRoles.some((code) => assignedRoleCodes.has(code.trim().toUpperCase()))
  ) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }

  if (mobileAccess.status === "checking") {
    return (
      <main
        aria-busy="true"
        className="grid min-h-screen place-items-center bg-slate-950 text-sm font-medium text-slate-300"
      >
        Checking mobile teaching access...
      </main>
    );
  }

  if (mobileAccess.status === "error") {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-5">
        <ErrorState
          message="Mobile teaching access could not be verified. Check the connection and try again."
          retry={mobileAccess.retry}
        />
      </main>
    );
  }

  if (mobileAccess.status === "blocked") {
    return <MobileAccessBlocked />;
  }

  if (children) return <>{children}</>;
  return <Outlet />;
}
