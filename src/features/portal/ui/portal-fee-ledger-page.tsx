import { useEffect, useState } from "react";
import { AlertCircle, ReceiptText, WalletCards } from "lucide-react";
import { getPortalFeeLedger } from "../model/portal-finance.api";
import type { PortalFeeLedger } from "../model/portal.types";
import { usePortalContext } from "../model/use-portal-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { Button } from "../../../shared/ui/button";
import { PortalEmptyState, PortalMetric, PortalPageHeading } from "./portal-components";

const amount = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

function paymentDate(value: string) {
  return formatAppDate(value.slice(0, 10));
}

export function PortalFeeLedgerPage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent } = usePortalContext();
  const [ledger, setLedger] = useState<PortalFeeLedger | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!selectedStudent) {
      setLedger(null);
      return;
    }
    const controller = new AbortController();
    // Prevent one child's finance history flashing after the parent switches children.
    setLedger(null);
    setLoading(true);
    setError(null);
    void getPortalFeeLedger(selectedStudent.studentId, controller.signal)
      .then(setLedger)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Unable to load the fee ledger.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadVersion, selectedStudent]);

  const title = audience === "parent" ? "Fee payments" : "Fees and receipts";
  return (
    <div className="space-y-5">
      <PortalPageHeading
        title={title}
        description={`${selectedStudent?.fullName ?? "Student"} · Fee orders and recorded payments from the institution ledger.`}
      />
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
          <div className="grid gap-3 sm:grid-cols-3">
            <PortalMetric
              label="Total fees"
              value={amount(ledger.totalAmount)}
              detail="Current fee orders"
              icon={<WalletCards size={19} />}
            />
            <PortalMetric
              label="Paid"
              value={amount(ledger.paidAmount)}
              detail="Recorded against fee orders"
              icon={<ReceiptText size={19} />}
            />
            <PortalMetric
              label="Balance"
              value={amount(ledger.balance)}
              detail="Outstanding amount"
              icon={<WalletCards size={19} />}
            />
          </div>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold text-slate-900">Fee orders</h3>
            </div>
            {ledger.orders.length ? (
              <div className="divide-y divide-slate-100">
                {ledger.orders.map((order) => (
                  <article
                    key={order.orderNumber}
                    className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{order.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {order.academicYear || "Current academic year"} ·{" "}
                        {order.status.replaceAll("_", " ")}
                      </p>
                    </div>
                    <dl className="grid grid-cols-3 gap-3 text-right text-xs sm:min-w-72">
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
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === "SUCCESS" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}
                      >
                        {payment.status.replaceAll("_", " ")}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-950">
                        {amount(payment.amount)}
                      </span>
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
