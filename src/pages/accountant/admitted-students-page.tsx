import { ApplicationWorkspace } from "../../features/admissions/ui/application-workspace";

export function AccountantAdmittedStudentsPage() {
  return (
    <ApplicationWorkspace
      confirmedOnly
      applicationBasePath="/accountant/admissions/applications"
      studentBasePath="/accountant/students"
    />
  );
}
