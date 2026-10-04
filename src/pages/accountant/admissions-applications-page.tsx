import { ApplicationWorkspace } from "../../features/admissions/ui/application-workspace";

export function AccountantAdmissionsApplicationsPage() {
  return (
    <ApplicationWorkspace
      applicationBasePath="/accountant/admissions/applications"
      studentBasePath={null}
    />
  );
}
