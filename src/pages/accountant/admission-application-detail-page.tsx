import { ApplicationDetail } from "../../features/admissions/ui/application-detail";

export function AccountantAdmissionApplicationDetailPage() {
  return (
    <ApplicationDetail
      backPath="/accountant/admissions/applications"
      studentBasePath="/accountant/students"
    />
  );
}
