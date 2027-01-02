import {
  Banknote,
  FileText,
  Layers,
  Receipt,
  RotateCcw,
  Wallet,
  CreditCard,
  CheckCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getFinanceDashboard, listFinancePaymentPage } from "../api/finance-operations.api";
import type { FinanceDashboard as Summary } from "../model/finance-operations.types";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useDashboardRefresh } from "../../../shared/lib/use-dashboard-refresh";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { Button } from "../../../shared/ui/button";
import { Badge } from "../../../shared/ui/badge";
import { formatAppDate, formatAppDateTime } from "../../../shared/lib/date-format";
import { formatMinor as money } from "../../../shared/lib/money";
import { todayForPaymentInput } from "../lib/payment-date";
import { Metrics, ToolLinks, HubPanel } from "../../../shared/ui/workspace-hub";
import { PullRefresh } from "../../../shared/ui/pull-refresh";

type Page = Awaited<ReturnType<typeof listFinancePaymentPage>>;
type ReceiptState = { items: Page; error?: never } | { error: string; items?: never } | null;

function Receipts({
  state,
  retry,
  today = false,
}: {
  state: ReceiptState;
  retry: () => void;
  today?: boolean;
}) {
  if (!state) return <LoadingState label="Loading payments" />;
  if (!state.items) return <ErrorState message={state.error} retry={retry} />;
  if (!state.items.items.length)
    return (
      <p className="py-6 text-sm text-slate-600">
        {today ? "No receipts have been recorded today." : "No fee collections recorded yet."}
      </p>
    );
  return (
    <ul>
      {state.items.items.map((payment) => (
        <li className="hub-row gap-2" key={payment.id}>
          <div className="min-w-0 basis-40 grow">
            <strong>{payment.studentName}</strong>
            <small>
              {payment.receiptNumber} · {formatAppDate(payment.paidAt)}
            </small>
            {payment.reference && <small>Reference · {payment.reference}</small>}
          </div>
          <div>
            <b>{money(payment.amountMinor)}</b>
            <small>{payment.method.replaceAll("_", " ")}</small>
          </div>
          <Badge variant={payment.status === "SUCCESS" ? "success" : "secondary"}>
            {payment.status.replaceAll("_", " ")}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

export function FinanceDashboard({
  basePath = "/admin/finance",
  showFeeSetup = true,
  access = { orders: true, read: true, collect: true, receipts: true, reconcile: true },
}: {
  basePath?: string;
  showFeeSetup?: boolean;
  access?: {
    orders: boolean;
    read: boolean;
    collect: boolean;
    receipts: boolean;
    reconcile: boolean;
  };
}) {
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const campusId = selectedCampus?.id,
    academicYearId = selectedAcademicYear?.id;
  const [data, setData] = useState<Summary | null>(null);
  const [recent, setRecent] = useState<ReceiptState>(null);
  const [today, setToday] = useState<ReceiptState>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryKey, refresh] = useDashboardRefresh();
  useEffect(() => {
    if (!campusId || !academicYearId) return;
    let active = true;
    setLoading(true);
    setError(null);
    void getFinanceDashboard(campusId, academicYearId)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Unable to load finance dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [campusId, academicYearId, retryKey]);

  useEffect(() => {
    setToday(null);
    setRecent(null);
    if (!campusId || !academicYearId || !access.read) return;
    let active = true;
    const day = todayForPaymentInput();
    for (const current of [false, true]) {
      const update = current ? setToday : setRecent;
      void listFinancePaymentPage(
        {
          campusId,
          academicYearId,
          statuses: ["SUCCESS", "PARTIALLY_REFUNDED"],
          ...(current ? { paidFrom: day, paidTo: day } : {}),
          limit: current ? 8 : 6,
          offset: 0,
        },
        { cacheTimeMs: 0 },
      )
        .then((items) => {
          if (active) update({ items });
        })
        .catch(() => {
          if (active) update({ error: "Unable to load this payment list." });
        });
    }
    return () => {
      active = false;
    };
  }, [campusId, academicYearId, retryKey, access.read]);
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select campus and academic year"
        description="Use the selectors above to see fee balances."
      />
    );
  if (error) return <ErrorState message={error} retry={refresh} />;
  if (!data || data.campusId !== campusId || data.academicYearId !== academicYearId)
    return <LoadingState label="Loading finance dashboard" />;
  const totalFeeOrdersVal = data.totalAssignedMinor,
    totalCollectionsVal = data.collectedMinor,
    totalOutstandingVal = data.outstandingMinor;
  const closedBalance = data.closedBalanceMinor ?? 0,
    incomingCredits = data.transferCreditMinor ?? 0;
  const reconciliationMinor =
    totalFeeOrdersVal - totalCollectionsVal - closedBalance - incomingCredits - totalOutstandingVal;
  const collectionPercent =
    totalFeeOrdersVal > 0
      ? Math.max(0, Math.min(100, Math.round((100 * totalCollectionsVal) / totalFeeOrdersVal)))
      : 0;
  const collections = basePath + "/collections",
    outstanding = basePath + "/outstanding";
  const tools = [
    ...(access.orders
      ? [
          {
            label: access.collect ? "Collect fees" : "View fee orders",
            icon: CreditCard,
            to: collections,
          },
          { label: "Outstanding fees", icon: Wallet, to: outstanding },
        ]
      : []),
    ...(access.receipts ? [{ label: "Receipts", icon: Receipt, to: basePath + "/receipts" }] : []),
    ...(showFeeSetup
      ? [{ label: "Fee schedules", icon: FileText, to: basePath + "/fee-schedules" }]
      : []),
    ...(access.reconcile
      ? [{ label: "Reconciliation", icon: Layers, to: basePath + "/reconciliation" }]
      : []),
  ];
  const ordersLink = access.orders ? { to: collections } : {};
  return (
    <div className="workspace-hub">
      <PullRefresh disabled={loading} onRefresh={refresh} />
      <header className="hub-heading">
        <div>
          <h1>Finance Dashboard</h1>
          <p>Updated {formatAppDateTime(data.generatedAt)}</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={refresh}
          disabled={loading}
          aria-label="Refresh collections"
        >
          <RotateCcw size={15} aria-hidden className={loading ? "animate-spin" : ""} />
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </header>
      {tools.length > 0 && <ToolLinks items={tools} />}
      <Metrics
        items={[
          {
            label: "Collected today",
            value: money(data.collectedTodayMinor),
            note: today?.items
              ? today.items.total + " receipts today"
              : formatAppDate(todayForPaymentInput()),
            icon: Banknote,
            ...ordersLink,
          },
          {
            label: "Total assigned",
            value: money(totalFeeOrdersVal),
            note: data.openOrders + data.paidOrders + " orders",
            icon: Layers,
            ...ordersLink,
          },
          {
            label: "Collected",
            value: money(totalCollectionsVal),
            note: data.paymentCount + " payments",
            icon: Receipt,
            ...(access.receipts ? { to: basePath + "/receipts" } : {}),
          },
          {
            label: "Outstanding",
            value: money(totalOutstandingVal),
            note: data.openOrders + " open orders",
            icon: Wallet,
            ...(access.orders ? { to: outstanding } : {}),
          },
          {
            label: "Paid orders",
            value: data.paidOrders,
            note: "Fully settled",
            icon: CheckCircle,
            ...ordersLink,
          },
        ]}
      />
      <HubPanel title="Collection progress" aside={<strong>{collectionPercent}% collected</strong>}>
        <progress
          value={collectionPercent}
          max={100}
          aria-label="Collected share of assigned fees"
          className="w-full h-3 accent-emerald-700"
        />
        {(closedBalance > 0 || incomingCredits > 0) && (
          <div className="mt-3 rounded-lg border border-slate-200 px-4 py-3 text-xs text-slate-700">
            <h3 className="font-semibold">Other reductions to outstanding fees</h3>
            <dl className="mt-2 space-y-1.5">
              {closedBalance > 0 && (
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Unpaid balances on closed orders</dt>
                  <dd className="font-semibold tabular-nums">{money(closedBalance)}</dd>
                </div>
              )}
              {incomingCredits > 0 && (
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Credits from previous campuses</dt>
                  <dd className="font-semibold tabular-nums">{money(incomingCredits)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-2 text-slate-600">
              These amounts reduce outstanding fees and are excluded from this campus’s collections.
            </p>
          </div>
        )}
        {reconciliationMinor !== 0 && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Unreconciled difference <strong>{money(reconciliationMinor)}</strong> · Review fee
            orders and payment adjustments.
          </p>
        )}
      </HubPanel>
      {access.read && (
        <div className="hub-split">
          <HubPanel
            title="Today’s Collection"
            {...ordersLink}
            aside={<small>{formatAppDate(todayForPaymentInput())} · IST</small>}
          >
            <Receipts state={today} retry={refresh} today />
          </HubPanel>
          <HubPanel
            title="Recent collections"
            {...ordersLink}
            aside={<small>Latest six payments</small>}
          >
            <Receipts state={recent} retry={refresh} />
          </HubPanel>
        </div>
      )}
    </div>
  );
}
