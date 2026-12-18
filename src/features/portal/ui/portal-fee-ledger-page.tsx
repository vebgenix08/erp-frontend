import { useEffect, useState } from "react";
import { AlertCircle, Download } from "lucide-react";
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
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { PortalEmptyState, PortalPageHeading } from "./portal-components";
import { openRazorpayCheckout, RazorpayCheckoutError } from "../../finance/lib/razorpay-checkout";

const amount = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

function paymentDate(value: string) {
  return formatAppDate(value.slice(0, 10));
}

export function PortalFeeLedgerPage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent } = usePortalContext();
  const selectedStudentId = selectedStudent?.studentId;
  const [ledger, setLedger] = useState<PortalFeeLedger | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [paymentAvailability, setPaymentAvailability] = useState({
    enabled: false,
    minimumAnnualInstallmentMinor: 0,
  });
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, string>>({});
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!selectedStudentId) {
      setLedger(null);
      return;
    }
    const controller = new AbortController();
    // Prevent one child's finance history flashing after the parent switches children.
    setLedger(null);
    setPaymentAmounts({});
    setLoading(true);
    setError(null);
    void getPortalFeeLedger(selectedStudentId, controller.signal)
      .then(setLedger)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Unable to load the fee ledger.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadVersion, selectedStudentId]);

  useEffect(() => {
    let active = true;
    setPaymentAvailability({ enabled: false, minimumAnnualInstallmentMinor: 0 });
    if (!selectedStudentId) return;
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
  }, [selectedStudentId]);

  function paymentAmountMinor(order: NonNullable<PortalFeeLedger>["orders"][number]) {
    const entered = paymentAmounts[order.feeOrderId] ?? order.balance.toFixed(2);
    if (!entered.trim()) return null;
    const parsed = Number(entered);
    const amountMinor = Math.round(parsed * 100);
    const balanceMinor = Math.round(order.balance * 100);
    if (
      !Number.isFinite(parsed) ||
      parsed <= 0 ||
      Math.abs(parsed * 100 - amountMinor) > 0.000001 ||
      amountMinor > balanceMinor
    )
      return null;
    if (amountMinor === balanceMinor) return amountMinor;
    if (
      order.sourceType !== "ANNUAL" ||
      order.collectionPolicy !== "PARTIAL_ALLOWED" ||
      paymentAvailability.minimumAnnualInstallmentMinor <= 0 ||
      amountMinor < paymentAvailability.minimumAnnualInstallmentMinor
    )
      return null;
    return amountMinor;
  }

  async function payFeeOrder(
    order: NonNullable<PortalFeeLedger>["orders"][number],
    amountMinor: number,
  ) {
    if (!selectedStudent || paymentBusy || !paymentAvailability.enabled) return;
    setPaymentBusy(true);
    setPaymentError(null);
    setPaymentNotice(null);
    const clientAttemptId = crypto.randomUUID();
    let checkoutOrder: Awaited<ReturnType<typeof createPortalRazorpayOrder>> | null = null;
    let checkoutCompleted = false;
    try {
      checkoutOrder = await createPortalRazorpayOrder({
        studentId: selectedStudent.studentId,
        allocations: [{ feeOrderId: order.feeOrderId, amountMinor }],
        idempotencyKey: clientAttemptId,
      });
      const result = await openRazorpayCheckout(
        checkoutOrder,
        `${order.title} · ${selectedStudent.fullName}`,
      );
      checkoutCompleted = true;
      await verifyPortalRazorpayPayment({
        gatewayOrderId: result.razorpay_order_id,
        gatewayPaymentId: result.razorpay_payment_id,
        signature: result.razorpay_signature,
      });
      setPaymentNotice("Payment verified. Your receipt is now available in payment history.");
      setReloadVersion((version) => version + 1);
    } catch (reason) {
      if (checkoutOrder && !checkoutCompleted) {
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
      if (checkoutCompleted) {
        setPaymentNotice(
          "Razorpay returned a payment response, but the ERP could not verify it yet. Check payment history shortly; do not pay again while it is pending.",
        );
        setReloadVersion((version) => version + 1);
      } else {
        setPaymentError(
          reason instanceof Error ? reason.message : "Online payment could not be completed.",
        );
      }
    } finally {
      setPaymentBusy(false);
    }
  }

  async function downloadStudentReceipt(paymentId: string) {
    if (receiptBusy) return;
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

  const title = audience === "parent" ? "Fee payments" : "Fees and receipts";
  return (
    <div className="space-y-5">
      <PortalPageHeading title={title} description={selectedStudent?.fullName ?? "Student"} />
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
          {paymentError}
        </p>
      ) : null}
      {!selectedStudent ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <PortalEmptyState
            title="Choose a linked student"
            message="Select a student first to see their fee details."
          />
        </section>
      ) : loading && !ledger ? (
        <section
          className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500"
          role="status"
        >
          Loading fee details…
        </section>
      ) : error ? (
        <section className="rounded-2xl border border-rose-200 bg-white p-5">
          <div className="flex items-start gap-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            <div className="flex-1">
              <p className="font-semibold">Fee details could not be loaded</p>
              <p className="mt-1 break-words text-rose-700">{error}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setReloadVersion((v) => v + 1)}>
              Retry
            </Button>
          </div>
        </section>
      ) : ledger ? (
        <>
          <section
            className="rounded-2xl bg-[#174841] px-5 py-5 text-white"
            aria-label="Fee summary"
          >
            <p className="text-sm font-medium text-emerald-100">Outstanding balance</p>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
              {amount(ledger.balance)}
            </p>
            <dl className="mt-4 flex flex-wrap justify-between gap-3 border-t border-white/20 pt-3 text-sm tabular-nums">
              <div>
                <dt className="text-xs text-emerald-100">Total fees</dt>
                <dd className="mt-1 font-semibold">{amount(ledger.totalAmount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-emerald-100">Paid</dt>
                <dd className="mt-1 font-semibold">{amount(ledger.paidAmount)}</dd>
              </div>
            </dl>
          </section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold text-slate-900">Fee orders</h3>
            </div>
            {ledger.orders.length ? (
              <div className="divide-y divide-slate-100">
                {ledger.orders.map((order) => (
                  <article
                    key={order.orderNumber}
                    className="grid min-w-0 gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-slate-900 [overflow-wrap:anywhere]">
                        {order.title}
                      </p>
                      <p className="mt-1 break-words text-xs text-slate-500 [overflow-wrap:anywhere]">
                        {order.academicYear || "Current academic year"} ·{" "}
                        {order.status.replaceAll("_", " ")}
                      </p>
                    </div>
                    <div className="flex flex-col gap-3 sm:items-end">
                      <dl className="grid gap-2 text-right text-xs tabular-nums [&>div]:flex [&>div]:items-center [&>div]:justify-between sm:min-w-72 sm:grid-cols-3 sm:[&>div]:block">
                        <div>
                          <dt className="text-slate-500">Total</dt>
                          <dd className="mt-1 font-semibold text-slate-900">
                            {amount(order.totalAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Paid</dt>
                          <dd className="mt-1 font-semibold text-slate-900">
                            {amount(order.paidAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Due</dt>
                          <dd className="mt-1 font-semibold text-slate-900">
                            {amount(order.balance)}
                          </dd>
                        </div>
                      </dl>
                      {paymentAvailability.enabled && order.balance > 0
                        ? (() => {
                            const balanceMinor = Math.round(order.balance * 100);
                            const minimumMinor = paymentAvailability.minimumAnnualInstallmentMinor;
                            const allowsInstallments =
                              order.sourceType === "ANNUAL" &&
                              order.collectionPolicy === "PARTIAL_ALLOWED" &&
                              minimumMinor > 0 &&
                              balanceMinor > minimumMinor;
                            const selectedAmountMinor = paymentAmountMinor(order);
                            const enteredAmount =
                              paymentAmounts[order.feeOrderId] ?? order.balance.toFixed(2);
                            return (
                              <div className="flex w-full flex-col gap-2 sm:w-64">
                                {allowsInstallments ? (
                                  <div className="space-y-1">
                                    <Label htmlFor={`portal-payment-amount-${order.feeOrderId}`}>
                                      Amount to pay (₹)
                                    </Label>
                                    <Input
                                      id={`portal-payment-amount-${order.feeOrderId}`}
                                      type="number"
                                      className="min-h-11 text-base"
                                      min={(minimumMinor / 100).toFixed(2)}
                                      max={order.balance.toFixed(2)}
                                      step="0.01"
                                      inputMode="decimal"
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
                                  className="min-h-11 w-full bg-emerald-700 hover:bg-emerald-800"
                                  disabled={paymentBusy || selectedAmountMinor === null}
                                  onClick={() =>
                                    selectedAmountMinor !== null &&
                                    void payFeeOrder(order, selectedAmountMinor)
                                  }
                                >
                                  {paymentBusy
                                    ? "Opening secure checkout…"
                                    : `Pay ${amount((selectedAmountMinor ?? balanceMinor) / 100)}`}
                                </Button>
                                {selectedAmountMinor === null ? (
                                  <p role="alert" className="text-xs text-rose-700">
                                    Enter the full balance or an installment at or above the
                                    minimum.
                                  </p>
                                ) : null}
                              </div>
                            );
                          })()
                        : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <PortalEmptyState
                title="No fee orders"
                message="The institution has not assigned a fee order for this student and academic year."
              />
            )}
          </section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold text-slate-900">Payment history</h3>
              <Button
                size="sm"
                variant="outline"
                className="min-h-11"
                disabled={loading}
                onClick={() => setReloadVersion((v) => v + 1)}
              >
                Refresh
              </Button>
            </div>
            {ledger.payments.length ? (
              <div className="divide-y divide-slate-100">
                {ledger.payments.map((payment) => (
                  <article
                    key={payment.receiptNumber}
                    className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{payment.receiptNumber}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {paymentDate(payment.paidAt)} · {payment.method.replaceAll("_", " ")}
                        {payment.reference ? ` · ${payment.reference}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap sm:justify-end">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === "SUCCESS" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}
                      >
                        {payment.status.replaceAll("_", " ")}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-950">
                        {amount(payment.amount)}
                      </span>
                      {payment.status === "SUCCESS" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-11 w-full border-emerald-200 text-emerald-800 sm:w-auto"
                          disabled={Boolean(receiptBusy)}
                          onClick={() => void downloadStudentReceipt(payment.paymentId)}
                        >
                          <Download size={14} />
                          {receiptBusy === payment.paymentId
                            ? "Preparing PDF…"
                            : "Student copy PDF"}
                        </Button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <PortalEmptyState
                title="No payments recorded"
                message="Completed payments will appear here after the institution records them."
              />
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
