import { FinanceDashboard } from "../../features/finance/ui/finance-dashboard";

export function AccountantDashboardPage() {
  return <FinanceDashboard basePath="/accountant" showFeeSetup={false} />;
}
