import { useLocation } from "react-router-dom";
import { useSession } from "../features/session/model/session-provider";
import { Button } from "../shared/ui/button";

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
  const { session, clearSession } = useSession();
  const location = useLocation();
  const state = location.state as { reason?: string; capability?: string } | null;
  const disabledModule =
    state?.reason === "TENANT_CAPABILITY_DISABLED" && state.capability
      ? (capabilityLabels[state.capability] ?? state.capability)
      : null;
  const role = (session?.user.role ?? "Assigned role").replaceAll("_", " ").toLowerCase();
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <section className="max-w-lg space-y-4 rounded-xl border bg-white p-8">
        <h1 className="text-xl font-semibold">
          {disabledModule ? `${disabledModule} is not enabled` : "Workspace not available yet"}
        </h1>
        <p>
          {disabledModule
            ? `Your institution has not enabled ${disabledModule}. Contact the platform administrator to enable this module for your tenant.`
            : `Your ${role} account is signed in, but this role’s workspace is not available. Contact your institution administrator for access to a supported workspace.`}
        </p>
        <Button onClick={clearSession}>Sign out</Button>
      </section>
    </main>
  );
}
