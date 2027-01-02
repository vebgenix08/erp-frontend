import { TransferCredit } from "../../finance/ui/transfer-credit";
import { parsePaymentAmountMinor } from "../../finance/lib/payment-amount";
import { PortalRecovery } from "../../../shared/ui/portal-recovery";
import { portalReadFailure } from "../../../shared/lib/portal-recovery";
import { RollingAmount } from "../../../shared/ui/rolling-amount";
import { PullRefresh } from "../../../shared/ui/pull-refresh";
import { CheckoutContext, type CheckoutSession } from "../model/checkout-session";
import { useEffect, useState, useRef, useCallback, useContext } from "react";
import { Wallet, ReceiptText, Download, ArrowUpRight, RefreshCw } from "lucide-react";
import {
  createPortalRazorpayOrder,
  getPortalFeeLedger,
  getPortalPaymentAvailability,
  getPortalReceiptPdf,
  recordPortalRazorpayOutcome,
  verifyPortalRazorpayPayment,
} from "../model/portal-finance.api";
import type { PortalFeeLedger } from "../model/portal.types";
import { usePortalContext } from "../model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { Button } from "../../../shared/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { LoadingScreen, useOnline } from "../../../shared/ui/offline-screen";
import { friendlyApiMessage } from "../../../shared/api/api-error";
import { PortalEmptyState } from "./portal-components";
import { formatPortalYear, readableStatus } from "../model/portal-format";
import { openRazorpayCheckout, RazorpayCheckoutError } from "../../finance/lib/razorpay-checkout";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const amount = (value: number) => currency.format(value);

// An order can close with an unpaid portion that no longer contributes to the balance.
// Keep the recorded total on the order and explain only amounts that reconcile exactly.
function feeSummary(ledger: PortalFeeLedger | null) {
  if (!ledger) return { total: 0, paid: 0, excluded: 0 };
  const paid = Math.round(ledger.paidAmount * 100);
  const due = Math.round(ledger.balance * 100);
  let excluded = 0;
  let appliedCredit = 0;
  let closedPayments = 0;
  for (const order of ledger.orders) {
    if (!["CLOSED", "CANCELLED"].includes(order.status)) {
      appliedCredit += order.transferCreditMinor ?? 0;
    } else if (order.balance === 0) {
      const collected = Math.round(order.paidAmount * 100);
      excluded += Math.max(0, Math.round(order.totalAmount * 100) - collected);
      if (order.status === "CLOSED") closedPayments += collected;
    }
  }
  // The previous campus payment may already be in this year's payment total.
  const included = Math.min(closedPayments, appliedCredit);
  excluded += included;
  const settled = paid + appliedCredit - included;
  if (settled + due + excluded === Math.round(ledger.totalAmount * 100)) {
    return { total: (settled + due) / 100, paid: settled / 100, excluded: excluded / 100 };
  }
  return { total: ledger.totalAmount, paid: ledger.paidAmount, excluded: 0 };
}

function paymentDate(value: string) {
  return formatAppDate(value.slice(0, 10));
}

export function PortalFeeLedgerPage({ audience }: { audience: "student" | "parent" }) {
  const online = useOnline();
  const { selectedStudent } = usePortalContext();
  const selectedStudentId = selectedStudent?.studentId;
  const [period, setPeriod] = useState<{ student: string; year: string } | null>(null);
  const studyYears = selectedStudent?.studyYears ?? [];
  const selectedYear = studyYears.find(
    (y) =>
      y.id ===
      (period?.student === selectedStudentId
        ? period?.year
        : selectedStudent?.currentAcademicYearId),
  );
  const previousYear =
    selectedYear && selectedYear.id !== selectedStudent?.currentAcademicYearId
      ? selectedYear
      : undefined;
  const scope = [
    selectedStudentId,
    selectedYear?.id ?? selectedStudent?.currentAcademicYearId,
  ].join("/");
  const [snapshot, setSnapshot] = useState<{ scope: string; ledger: PortalFeeLedger } | null>(null);
  const ledger = snapshot?.scope === scope ? snapshot.ledger : null;
  const [fallback] = useState<CheckoutSession>(() => new Map());
  const pending = useContext(CheckoutContext) ?? fallback;
  const locked = useRef(false);
  const orderKey = (id: string) => scope + "/" + id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [paymentAvailability, setPaymentAvailability] = useState({
    enabled: false,
    minimumAnnualInstallmentMinor: 0,
  });
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, string>>({});
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [receiptBusy, setReceiptBusy] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!selectedStudentId) {
      setSnapshot(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getPortalFeeLedger(selectedStudentId, controller.signal, previousYear?.id)
      .then((data) => {
        if (!controller.signal.aborted) {
          for (const order of data.orders) {
            const key = scope + "/" + order.feeOrderId;
            const check = pending.get(key);
            if (
              check?.receipt &&
              data.payments.some(
                (payment) =>
                  payment.receiptNumber === check.receipt && payment.status === "SUCCESS",
              )
            )
              pending.delete(key);
          }
          setSnapshot({ scope, ledger: data });
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason : new Error("Unable to load the fee ledger."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [scope, pending, reloadVersion, selectedStudentId, previousYear?.id]);
  const refresh = useCallback(() => setReloadVersion((v) => v + 1), []);
  useEffect(() => {
    setPaymentAmounts({});
    setPaymentError(null);
    setPaymentNotice(null);
  }, [scope]);

  useEffect(() => {
    let active = true;
    setPaymentAvailability({ enabled: false, minimumAnnualInstallmentMinor: 0 });
    if (!selectedStudentId || !online) return;
    void getPortalPaymentAvailability()
      .then((availability) => {
        if (active) setPaymentAvailability(availability);
      })
      .catch(() => {
        if (active) setPaymentAvailability({ enabled: false, minimumAnnualInstallmentMinor: 0 });
      });
    return () => {
      active = false;
    };
  }, [selectedStudentId, online, reloadVersion]);

  async function confirmPayment(id: string) {
    const checkout = pending.get(orderKey(id));
    if (!checkout) return;
    try {
      if (!checkout.receipt) {
        const verified = await verifyPortalRazorpayPayment(checkout.proof);
        checkout.receipt = verified.receiptNumber;
      }
      setPaymentAmounts({});
      setPaymentNotice("Payment verified. Check payment history for your receipt.");
    } catch {
      setPaymentNotice(null);
    } finally {
      refresh();
    }
  }
  async function retryVerification(id: string) {
    if (locked.current || loading || !online) return;
    locked.current = true;
    setPaymentBusy(id);
    try {
      await confirmPayment(id);
    } finally {
      locked.current = false;
      setPaymentBusy(null);
    }
  }

  async function payFeeOrder(
    order: NonNullable<PortalFeeLedger>["orders"][number],
    amountMinor: number,
  ) {
    if (
      locked.current ||
      loading ||
      previousYear ||
      pending.has(orderKey(order.feeOrderId)) ||
      !online ||
      !selectedStudent ||
      paymentBusy ||
      !paymentAvailability.enabled ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      amountMinor > Math.round(order.balance * 100)
    )
      return;
    locked.current = true;
    setPaymentBusy(order.feeOrderId);
    setPaymentError(null);
    setPaymentNotice(null);
    let clientAttemptId = "";
    let checkoutOrder: Awaited<ReturnType<typeof createPortalRazorpayOrder>> | null = null;
    try {
      clientAttemptId = crypto.randomUUID();
      checkoutOrder = await createPortalRazorpayOrder({
        studentId: selectedStudent.studentId,
        allocations: [{ feeOrderId: order.feeOrderId, amountMinor }],
        idempotencyKey: clientAttemptId,
      });
      const result = await openRazorpayCheckout(
        checkoutOrder,
        `${order.title} · ${selectedStudent.fullName}`,
      );
      pending.set(orderKey(order.feeOrderId), {
        proof: {
          gatewayOrderId: result.razorpay_order_id,
          gatewayPaymentId: result.razorpay_payment_id,
          signature: result.razorpay_signature,
        },
      });
      await confirmPayment(order.feeOrderId);
    } catch (reason) {
      if (checkoutOrder && !pending.has(orderKey(order.feeOrderId))) {
        try {
          await recordPortalRazorpayOutcome({
            gatewayOrderId: checkoutOrder.gatewayOrderId,
            clientAttemptId,
            status: reason instanceof RazorpayCheckoutError ? reason.details.status : "FAILED",
            ...(reason instanceof RazorpayCheckoutError
              ? {
                  ...(reason.details.gatewayPaymentId
                    ? { gatewayPaymentId: reason.details.gatewayPaymentId }
                    : {}),
                  ...(reason.details.errorCode ? { errorCode: reason.details.errorCode } : {}),
                  ...(reason.details.errorSource
                    ? { errorSource: reason.details.errorSource }
                    : {}),
                  ...(reason.details.errorStep ? { errorStep: reason.details.errorStep } : {}),
                  ...(reason.details.errorReason
                    ? { errorReason: reason.details.errorReason }
                    : {}),
                  errorDescription: reason.message,
                }
              : { errorDescription: reason instanceof Error ? reason.message : "Checkout failed" }),
          });
        } catch {
          // The order remains visible in the finance gateway activity for reconciliation.
        }
      }
      if (!pending.has(orderKey(order.feeOrderId))) {
        setPaymentError(
          reason instanceof Error ? reason.message : "Online payment could not be completed.",
        );
      }
    } finally {
      locked.current = false;
      setPaymentBusy(null);
    }
  }

  async function downloadStudentReceipt(paymentId: string) {
    if (!online || receiptBusy) return;
    setReceiptBusy(paymentId);
    setPaymentError(null);
    try {
      const file = await getPortalReceiptPdf(paymentId);
      const binary = window.atob(file.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1)
        bytes[index] = binary.charCodeAt(index);
      const blob = new Blob([bytes], { type: file.contentType || "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.fileName;
      anchor.hidden = true;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (reason) {
      setPaymentError(
        reason instanceof Error ? reason.message : "Receipt PDF could not be downloaded.",
      );
    } finally {
      setReceiptBusy(null);
    }
  }

  const summary = feeSummary(ledger);

  return (
    <div className="portal-page relative">
      <PullRefresh
        disabled={!online || loading || !!paymentBusy || !!receiptBusy || !ledger}
        onRefresh={refresh}
      />
      {selectedStudentId && studyYears.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Fee history</span>
          <Select
            value={selectedYear?.id ?? ""}
            onValueChange={(year) => {
              setSnapshot(null);
              setPaymentError(null);
              setPaymentNotice(null);
              setPeriod({ student: selectedStudentId, year });
            }}
          >
            <SelectTrigger
              className="w-full sm:w-60"
              aria-label="Academic year"
              disabled={!!paymentBusy || !!receiptBusy}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {studyYears.map((y) => (
                <SelectItem key={y.id} value={y.id}>
                  {formatPortalYear(y.name)}
                  {y.studyYear > 0 ? " / Year " + y.studyYear : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {previousYear && (
        <p className="text-sm text-slate-600">
          Previous academic year. Contact the finance office to settle earlier dues.
        </p>
      )}
      {paymentNotice ? (
        <p
          role="status"
          className="break-words rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 [overflow-wrap:anywhere]"
        >
          {paymentNotice}
        </p>
      ) : null}
      {paymentError ? (
        <p
          role="alert"
          className="break-words rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 [overflow-wrap:anywhere]"
        >
          {friendlyApiMessage(paymentError)}
        </p>
      ) : null}
      {!selectedStudent ? (
        <PortalEmptyState
          icon={Wallet}
          title="Choose a student"
          message="Select a student to see their fees."
        />
      ) : loading && !ledger ? (
        <LoadingScreen contained label="Loading fees…" />
      ) : error ? (
        <PortalRecovery
          contained
          audience={audience}
          {...portalReadFailure(error)}
          onRetry={() => setReloadVersion((v) => v + 1)}
        />
      ) : ledger ? (
        <>
          <section className="portal-summary" aria-label="Fee summary">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-emerald-100">Outstanding balance</h2>
                <p className="mt-1 text-[clamp(1.125rem,5.9vw,2.05rem)] font-bold leading-tight tracking-tight tabular-nums">
                  <RollingAmount value={amount(ledger.balance)} />
                </p>
                <p className="mt-2 text-[13px] text-emerald-100">
                  {selectedStudent.fullName}
                  {selectedStudent.academicYear
                    ? " · " + formatPortalYear(previousYear?.name ?? selectedStudent.academicYear)
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20"
                aria-label="Go to receipts"
                onClick={() => {
                  const target = document.getElementById("fee-history");
                  target?.focus();
                  target?.scrollIntoView({ block: "start" });
                }}
              >
                <ReceiptText size={21} aria-hidden />
              </button>
            </div>
            {summary.total > 0 && (
              <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[var(--portal-track)]">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{
                    width: Math.min(100, Math.max(0, (100 * summary.paid) / summary.total)) + "%",
                  }}
                />
              </div>
            )}
            <dl className="mt-4 flex flex-wrap justify-between gap-3 text-sm tabular-nums">
              <div>
                <dt className="text-xs text-emerald-100">
                  {summary.excluded ? "Net fees" : "Total fees"}
                </dt>
                <dd className="mt-1 font-semibold">{amount(summary.total)}</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs text-emerald-100">Paid</dt>
                <dd className="mt-1 font-semibold">{amount(summary.paid)}</dd>
              </div>
            </dl>
            {summary.excluded > 0 && (
              <p className="mt-3 border-t border-white/15 pt-3 text-xs leading-5 text-emerald-100">
                {amount(summary.excluded)} from closed or cancelled orders is excluded.
              </p>
            )}
          </section>
          <div className="grid min-w-0 items-start gap-6 xl:grid-cols-2">
            <section className="min-w-0">
              <div className="mb-2 flex min-h-11 items-center justify-between">
                <h3 className="portal-heading">
                  {audience === "student" ? "My fees" : "Fee breakdown"}
                </h3>
                <span className="text-xs font-medium text-slate-500">
                  {ledger.orders.filter((o) => o.balance > 0).length} outstanding
                </span>
              </div>
              <div className="portal-paper divide-y divide-slate-100">
                {ledger.orders.length ? (
                  ledger.orders.map((order) => {
                    const check = pending.get(orderKey(order.feeOrderId));
                    const balanceMinor = Math.round(order.balance * 100);
                    const minimumMinor = Math.max(
                      100,
                      paymentAvailability.minimumAnnualInstallmentMinor,
                    );
                    const allowsInstallments =
                      order.sourceType === "ANNUAL" &&
                      order.collectionPolicy === "PARTIAL_ALLOWED" &&
                      balanceMinor > minimumMinor;
                    const enteredAmount =
                      paymentAmounts[order.feeOrderId] ?? order.balance.toFixed(2);
                    const parsedMinor = parsePaymentAmountMinor(enteredAmount);
                    const selectedAmountMinor =
                      parsedMinor !== null &&
                      parsedMinor > 0 &&
                      parsedMinor <= balanceMinor &&
                      (parsedMinor === balanceMinor ||
                        (allowsInstallments && parsedMinor >= minimumMinor))
                        ? parsedMinor
                        : null;

                    return (
                      <article className="@container space-y-4 p-4 sm:p-5" key={order.feeOrderId}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h4 className="min-w-0 grow basis-40 text-[15px] font-bold">
                            {order.title}
                          </h4>
                          <span
                            className={
                              "rounded-lg px-2 py-1 text-xs font-semibold " +
                              (order.balance > 0
                                ? "bg-amber-50 text-amber-900"
                                : "bg-emerald-50 text-emerald-800")
                            }
                          >
                            {readableStatus(order.status)}
                          </span>
                        </div>
                        {order.academicYear &&
                          formatPortalYear(order.academicYear) !==
                            formatPortalYear(
                              previousYear?.name ?? selectedStudent.academicYear,
                            ) && (
                            <p className="text-xs text-slate-500">
                              {formatPortalYear(order.academicYear)}
                            </p>
                          )}
                        <dl className="grid gap-2 text-[13px] tabular-nums @min-[19rem]:flex @min-[19rem]:flex-wrap @min-[19rem]:justify-between">
                          {(
                            [
                              ["Total", order.totalAmount],
                              [order.transferCreditMinor ? "Paid here" : "Paid", order.paidAmount],
                              ["Due", order.balance],
                            ] as const
                          ).map(([label, value]) => (
                            <div
                              key={label}
                              className="flex items-baseline justify-between gap-2 @min-[19rem]:block"
                            >
                              <dt className="text-xs text-slate-500 @min-[19rem]:mb-1">{label}</dt>
                              <dd className="font-semibold">{amount(value)}</dd>
                            </div>
                          ))}
                        </dl>
                        <TransferCredit minor={order.transferCreditMinor} />
                        {check && (
                          <div
                            role="status"
                            className="space-y-2 rounded-xl border border-amber-300 px-3 py-3 text-sm"
                          >
                            <p>
                              {check.receipt
                                ? "Payment verified. Waiting for the receipt to appear."
                                : "Payment verification is pending. Do not pay again."}
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={loading || !!paymentBusy || !online}
                              onClick={() => void retryVerification(order.feeOrderId)}
                            >
                              {paymentBusy === order.feeOrderId
                                ? "Checking…"
                                : "Check payment status"}
                            </Button>
                          </div>
                        )}
                        {!check &&
                          !previousYear &&
                          selectedStudent?.currentAcademicYearId !== null &&
                          paymentAvailability.enabled &&
                          order.balance > 0 && (
                            <div className="flex w-full flex-col gap-2">
                              {allowsInstallments ? (
                                <div className="space-y-1">
                                  <Label htmlFor={`portal-payment-amount-${order.feeOrderId}`}>
                                    Amount to pay (₹)
                                  </Label>
                                  <Input
                                    id={`portal-payment-amount-${order.feeOrderId}`}
                                    type="text"
                                    className="min-h-11 text-base"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    aria-invalid={selectedAmountMinor === null}
                                    disabled={!!paymentBusy}
                                    onFocus={(event) => event.currentTarget.select()}
                                    value={enteredAmount}
                                    onChange={(event) =>
                                      setPaymentAmounts((current) => ({
                                        ...current,
                                        [order.feeOrderId]: event.target.value,
                                      }))
                                    }
                                    aria-describedby={`portal-payment-help-${order.feeOrderId}`}
                                  />
                                  <p
                                    id={`portal-payment-help-${order.feeOrderId}`}
                                    className="text-xs text-slate-500"
                                  >
                                    Minimum {amount(minimumMinor / 100)} · Maximum{" "}
                                    {amount(order.balance)}
                                  </p>
                                </div>
                              ) : null}
                              <Button
                                type="button"
                                className="min-h-12 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
                                disabled={
                                  loading ||
                                  !online ||
                                  !!paymentBusy ||
                                  selectedAmountMinor === null
                                }
                                onClick={() =>
                                  selectedAmountMinor !== null &&
                                  void payFeeOrder(order, selectedAmountMinor)
                                }
                              >
                                {paymentBusy === order.feeOrderId ? (
                                  "Opening secure checkout…"
                                ) : selectedAmountMinor === null ? (
                                  "Pay"
                                ) : (
                                  <>
                                    Pay {amount(selectedAmountMinor / 100)}{" "}
                                    <ArrowUpRight size={16} />
                                  </>
                                )}
                              </Button>
                              {selectedAmountMinor === null ? (
                                <p role="alert" className="text-xs text-rose-700">
                                  {parsedMinor === null
                                    ? "Enter an amount using digits and up to two decimal places."
                                    : parsedMinor > balanceMinor
                                      ? "The amount cannot exceed the outstanding balance."
                                      : "Enter the full balance or an installment at or above the minimum."}
                                </p>
                              ) : null}
                            </div>
                          )}
                      </article>
                    );
                  })
                ) : (
                  <PortalEmptyState
                    icon={Wallet}
                    title="No fees assigned"
                    message="Fees will appear here when your institution assigns them."
                  />
                )}
              </div>
            </section>
            <section className="min-w-0">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h3 tabIndex={-1} id="fee-history" className="portal-heading">
                  Payment history
                </h3>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-emerald-800"
                  disabled={loading || !online || !!paymentBusy}
                  onClick={() => setReloadVersion((v) => v + 1)}
                >
                  <RefreshCw size={15} className={loading ? "animate-spin" : ""} />{" "}
                  {loading ? "Refreshing…" : "Refresh"}
                </button>
              </div>
              <div className="portal-paper divide-y divide-slate-100">
                {ledger.payments.length ? (
                  ledger.payments.map((payment) => (
                    <article key={payment.paymentId} className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-semibold">{payment.receiptNumber}</h4>
                          <p className="mt-1 text-xs text-slate-600">
                            {paymentDate(payment.paidAt)} · {payment.method.replaceAll("_", " ")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold tabular-nums">{amount(payment.amount)}</p>
                          <p
                            className={
                              payment.status === "SUCCESS"
                                ? "text-xs font-semibold text-emerald-700"
                                : "text-xs text-slate-600"
                            }
                          >
                            {readableStatus(payment.status)}
                          </p>
                        </div>
                      </div>
                      {payment.reference && (
                        <p className="mt-2 text-xs text-slate-600">
                          Reference · {payment.reference}
                        </p>
                      )}
                      {payment.status === "SUCCESS" && (
                        <button
                          type="button"
                          className="portal-action mt-3 w-full sm:w-auto"
                          disabled={!online || !!receiptBusy}
                          onClick={() => void downloadStudentReceipt(payment.paymentId)}
                        >
                          <Download size={16} />
                          {receiptBusy === payment.paymentId
                            ? "Preparing PDF…"
                            : "Student copy PDF"}
                        </button>
                      )}
                    </article>
                  ))
                ) : (
                  <PortalEmptyState
                    icon={ReceiptText}
                    title="No payments recorded"
                    message="Receipts will appear here after payment."
                  />
                )}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
