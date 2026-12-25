import { RecoveryScreen } from "../../shared/ui/offline-screen";

export function TenantNotFoundPage() {
  return (
    <RecoveryScreen
      kind="unlinked"
      title="Institution access unavailable"
      message="Your account isn’t linked to an active institution. Ask your administrator to check your access."
      secondary={{ href: "/logout", label: "Sign out and return to login" }}
    />
  );
}
