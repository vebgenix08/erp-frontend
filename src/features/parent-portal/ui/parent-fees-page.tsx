import { useState } from "react";
import { CheckCircle2, CreditCard, Download, ShieldCheck } from "lucide-react";
import { MOCK_FEES } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function ParentFeesPage() {
  const { selectedStudent } = usePortalContext();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("UPI");

  const pendingFees = MOCK_FEES.filter((f) => f.status === "PENDING");
  const pendingAmount = pendingFees.reduce((acc, f) => acc + f.amount, 0);

  const handlePayNow = () => {
    setPaymentSuccess(true);
    setTimeout(() => {
      setPaymentSuccess(false);
      setPayModalOpen(false);
    }, 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Fee Payments & Receipts
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Online tuition settlement, pending installments, and receipt repository for{" "}
            {selectedStudent.fullName}
          </p>
        </div>
        {pendingAmount > 0 && (
          <Button
            onClick={() => setPayModalOpen(true)}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs self-start sm:self-auto shadow-md shadow-emerald-950/20"
          >
            <CreditCard size={15} className="mr-1.5" />
            Pay Term 2 Online (₹{pendingAmount.toLocaleString("en-IN")})
          </Button>
        )}
      </div>

      {/* Due Banner */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Total Outstanding Balance
          </span>
          <p className="text-3xl font-black text-slate-900 mt-1">
            ₹{pendingAmount.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-slate-500 mt-1">Term 2 Due Date: October 31, 2026</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => setPayModalOpen(true)}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md"
          >
            Settle Outstanding Dues
          </Button>
        </div>
      </div>

      {/* Itemized Table */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            Term Schedule & Fee Heads
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Fee Head</th>
                  <th className="px-5 py-3.5">Term</th>
                  <th className="px-5 py-3.5">Due Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Receipt / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {MOCK_FEES.map((fee) => {
                  const isPaid = fee.status === "PAID";
                  return (
                    <tr key={fee.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-900">{fee.feeHead}</td>
                      <td className="px-5 py-4 text-slate-500">{fee.term}</td>
                      <td className="px-5 py-4 text-slate-600">{fee.dueDate}</td>
                      <td className="px-5 py-4 font-bold text-slate-900">
                        ₹{fee.amount.toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          variant="outline"
                          className={
                            isPaid
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-bold"
                              : "bg-amber-50 text-amber-700 border-amber-200 font-bold"
                          }
                        >
                          {fee.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isPaid && fee.receiptNumber ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs font-bold text-brand-600 hover:bg-slate-100"
                          >
                            <Download size={13} className="mr-1" />
                            {fee.receiptNumber}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setPayModalOpen(true)}
                            className="h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                          >
                            Pay
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Payment Gateway Dialog Simulator */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Razorpay Secure Checkout</h3>
              </div>
              <Badge variant="outline" className="text-[10px]">
                256-Bit SSL
              </Badge>
            </div>

            {paymentSuccess ? (
              <div className="my-8 flex flex-col items-center justify-center text-center">
                <CheckCircle2 size={44} className="text-emerald-500" />
                <h4 className="mt-3 text-base font-bold text-slate-900">Payment Successful!</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Receipt RCPT-2026-0941 generated and emailed.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium">Paying for:</span>
                  <p className="text-xs font-bold text-slate-800">
                    {selectedStudent.fullName} • Term 2 Tuition
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    ₹{pendingAmount.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 block">
                    Select Payment Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {["UPI", "CARD", "NETBANKING"].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPaymentMethod(mode)}
                        className={`rounded-xl border p-2.5 text-center text-xs font-bold transition-all cursor-pointer ${
                          paymentMethod === mode
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-600/20"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPayModalOpen(false)}
                    className="rounded-xl"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handlePayNow}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                  >
                    Confirm & Authorize
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
