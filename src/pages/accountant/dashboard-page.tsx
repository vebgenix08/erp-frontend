import { useSession } from "../../features/session/model/session-provider";
import { hasSessionPermission } from "../../features/session/api/session.api";
import { FinanceDashboard } from "../../features/finance/ui/finance-dashboard";

export function AccountantDashboardPage() {
  const { session } = useSession();
  const can = (permission: string) => hasSessionPermission(session, permission);
  return (
    <FinanceDashboard
      access={{
        orders: can("finance.fee-order.read"),
        read: can("finance.payment.read"),
        receipts: can("finance.payment.read") && can("finance.receipt.read"),
        collect: can("finance.payment.collect"),
        reconcile: can("finance.reconciliation.manage"),
      }}
      basePath="/accountant"
      showFeeSetup={false}
    />
  );
}
