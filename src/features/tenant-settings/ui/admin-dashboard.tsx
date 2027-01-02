import { useSession } from "../../session/model/session-provider";
import { OperationalAdminDashboard } from "./operational-admin-dashboard";

export function AdminDashboard() {
  const { session } = useSession();
  return <OperationalAdminDashboard capabilities={session?.capabilities} />;
}
