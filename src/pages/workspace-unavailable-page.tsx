import { useLocation } from "react-router-dom";
import { useSession } from "../features/session/model/session-provider";
import { RecoveryScreen } from "../shared/ui/offline-screen";

const capabilityLabels: Record<string, string> = {
  STAFF_MANAGEMENT: "Staff Management",
  ACADEMICS: "Academics",
  STUDENT_MANAGEMENT: "Student Management",
  ADMISSIONS: "Admissions",
  FINANCE: "Finance",
  ATTENDANCE: "Attendance",
  TIMETABLE: "Timetable",
  EXAMS_RESULTS: "Exams and Results",
  COMMUNICATIONS: "Communications",
  LEAVE: "Leave Management",
  REPORTING: "Reports",
  PARENT_STUDENT_PORTAL: "Parent and Student Portal",
};

export function WorkspaceUnavailablePage() {
  const { session } = useSession();
  const location = useLocation();
  const state = location.state as { reason?: string; capability?: string } | null;
  const disabledModule =
    state?.reason === "TENANT_CAPABILITY_DISABLED" && state.capability
      ? (capabilityLabels[state.capability] ?? state.capability)
      : null;
  const role = (session?.user.role ?? "Assigned role").replaceAll("_", " ").toLowerCase();
  return (
    <RecoveryScreen
      kind="unlinked"
      title={disabledModule ? `${disabledModule} is not enabled` : "Workspace unavailable"}
      message={
        disabledModule
          ? "Contact your institution administrator for access to this feature."
          : `Ask your institution administrator to check access for your ${role} account.`
      }
      secondary={{ href: "/logout", label: "Sign out" }}
    />
  );
}
