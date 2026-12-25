import { RecoveryScreen } from "../../../shared/ui/offline-screen";

export function MobileAccessBlocked() {
  return (
    <RecoveryScreen
      kind="desktop"
      title="Open this workspace on a computer"
      message="Use a laptop or desktop to continue. If you teach a class, ask your institution to check your teaching assignment."
      secondary={{ href: "/logout", label: "Sign out" }}
    />
  );
}
