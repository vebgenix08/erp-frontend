import { useState } from "react";
import { CheckCircle2, Download, FileText, Receipt } from "lucide-react";
import { MOCK_FEES } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function StudentFeesPage() {
  const { selectedStudent } = usePortalContext();
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);

  const totalAllocated = MOCK_FEES.reduce((acc, f) => acc + f.amount, 0);
  const totalPaid = MOCK_FEES.reduce((acc, f) => acc + f.paidAmount, 0);
  const totalPending = totalAllocated - totalPaid;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Fee Ledger & Receipts
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Student financial accounts, scheduled fee heads, and downloadable official payment
            receipts
          </p>
        </div>
      </div>

      {/* Financial Health Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Allocated Fees
            </span>
            <p className="mt-2 text-3xl font-black text-slate-900">
              ₹{totalAllocated.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Academic Year {selectedStudent.academicYear}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Paid
            </span>
            <p className="mt-2 text-3xl font-black text-emerald-600">
              ₹{totalPaid.toLocaleString("en-IN")}
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
              <CheckCircle2 size={14} />
              <span>Term 1 Cleared</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Upcoming / Due
            </span>
            <p className="mt-2 text-3xl font-black text-slate-900">
              ₹{totalPending.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-xs text-slate-500">Term 2 due date: Oct 31, 2026</p>
          </CardContent>
        </Card>
      </div>

      {/* Fee Items Table */}
      <Card className="rounded-2xl border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900">Scheduled Fee Heads</CardTitle>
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
                            onClick={() => setSelectedReceipt(fee.receiptNumber!)}
                            className="h-8 text-xs font-bold text-brand-600 hover:text-brand-700 hover:bg-slate-100"
                          >
                            <FileText size={14} className="mr-1" />
                            {fee.receiptNumber}
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Payable online</span>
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

      {/* Simulated Receipt Preview Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <Receipt className="text-emerald-600" size={20} />
                <h3 className="text-base font-bold text-slate-900">Official Payment Receipt</h3>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                {selectedReceipt}
              </Badge>
            </div>

            <div className="mt-5 space-y-3 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Student Name:</span>
                <span className="font-bold text-slate-900">{selectedStudent.fullName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Admission No:</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedStudent.admissionNumber}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Class & Section:</span>
                <span className="font-bold text-slate-900">
                  {selectedStudent.className} ({selectedStudent.sectionName})
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Payment Gateway:</span>
                <span className="font-bold text-slate-900">Razorpay (UPI / NetBanking)</span>
              </div>
              <div className="flex justify-between py-2 text-sm font-black text-slate-900 bg-slate-50 px-3 rounded-xl mt-3">
                <span>Total Amount Paid:</span>
                <span className="text-emerald-700">₹22,000.00</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedReceipt(null)}
                className="rounded-xl"
              >
                Close
              </Button>
              <Button
                size="sm"
                className="rounded-xl bg-slate-900 text-white font-bold"
                onClick={() => setSelectedReceipt(null)}
              >
                <Download size={14} className="mr-1.5" />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
