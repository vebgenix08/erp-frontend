import { useLocation } from "react-router-dom";
import { PortalRecovery } from "../../../shared/ui/portal-recovery";
import { portalAudience } from "../../../shared/lib/portal-recovery";
import { getSessionDashboardPath } from "../../../features/session/api/session.api";
import { useSession } from "../../../features/session/model/session-provider";

export function NotFoundPage() {
  const { session } = useSession();
  const path = useLocation().pathname;
  const home = session ? getSessionDashboardPath(session) : "/login";
  const audience = portalAudience(session ? home : path);
  return (
    <PortalRecovery
      issue="missing"
      audience={audience}
      dashboard={session ? home : audience ? "/" + audience + "/dashboard" : "/login"}
    />
  );
}
