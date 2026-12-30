import { CreditCard, Download, LoaderCircle, Printer } from "lucide-react";
import type { FinancePayment } from "../../finance/model/finance-operations.types";
import type { ReceiptDownloadStage } from "../../finance/lib/receipt-document";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { ErrorState } from "../../../shared/ui/page-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";

interface StudentPaymentHistoryPanelProps {
  currentCampusId?: string;
  payments: FinancePayment[];
  loading: boolean;
  error: string | null;
  downloadingReceiptId: string | null;
  receiptDownloadStage: ReceiptDownloadStage | null;
  formatDate: (value?: string) => string;
  formatMoney: (minor: number) => string;
  onReceiptAction: (paymentId: string, action: "print" | "download") => void;
  onRetry: () => void;
}

export function StudentPaymentHistoryPanel({
  currentCampusId,
  payments,
  loading,
  error,
  downloadingReceiptId,
  receiptDownloadStage,
  formatDate,
  formatMoney,
  onReceiptAction,
  onRetry,
}: StudentPaymentHistoryPanelProps) {
  const showCount = !loading && !error;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <h3 className="text-xs font-extrabold text-slate-900">
          Payment History &amp; Receipts{showCount ? ` (${payments.length})` : ""}
        </h3>
        {downloadingReceiptId && (
          <p
            className="inline-flex items-center gap-1.5 text-xs text-slate-500"
            role="status"
            aria-live="polite"
          >
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            {receiptDownloadStage === "downloading"
              ? "Starting receipt download…"
              : "Generating receipt PDF…"}
          </p>
        )}
      </div>

      {loading ? (
        <div
          className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"
          role="status"
          aria-live="polite"
        >
          <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
          Loading payment history and receipts…
        </div>
      ) : error ? (
        <div role="alert">
          <ErrorState message={error} retry={onRetry} />
        </div>
      ) : payments.length === 0 ? (
        <div className="space-y-1 p-8 text-center">
          <CreditCard size={28} className="mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-xs font-bold text-slate-700">No payment receipts recorded yet.</p>
          <p className="text-[11px] text-slate-400">
            Payments collected will appear here with instant receipt download.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 text-xs font-bold text-slate-600">
              <TableHead>Receipt No.</TableHead>
              <TableHead>Payment Date</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Reference No.</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="text-xs">
            {payments.map((payment) => (
              <TableRow key={payment.id} className="hover:bg-slate-50/60">
                <TableCell className="font-mono font-bold text-brand-700">
                  {payment.receiptNumber}
                  {currentCampusId && payment.campusId !== currentCampusId && (
                    <span className="block font-sans text-xs font-medium text-blue-700">
                      Previous campus
                    </span>
                  )}
                </TableCell>
                <TableCell className="font-medium text-slate-600">
                  {formatDate(payment.paidAt)}
                </TableCell>
                <TableCell className="font-bold text-slate-800">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10.5px]">
                    {payment.method.replaceAll("_", " ")}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-[11px] text-slate-600">
                  {payment.reference || "—"}
                </TableCell>
                <TableCell className="font-extrabold text-slate-900">
                  {formatMoney(payment.amountMinor)}
                </TableCell>
                <TableCell>
                  <Badge variant={payment.status === "SUCCESS" ? "success" : "secondary"}>
                    {payment.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Print Receipt"
                      aria-label={`Print receipt ${payment.receiptNumber}`}
                      onClick={() => onReceiptAction(payment.id, "print")}
                      className="h-7 w-7 text-slate-600 hover:text-brand-600"
                    >
                      <Printer size={14} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title={
                        downloadingReceiptId === payment.id
                          ? receiptDownloadStage === "downloading"
                            ? "Starting receipt download"
                            : "Generating receipt PDF"
                          : "Download Receipt PDF"
                      }
                      aria-label={
                        downloadingReceiptId === payment.id
                          ? receiptDownloadStage === "downloading"
                            ? "Starting receipt download"
                            : "Generating receipt PDF"
                          : `Download receipt ${payment.receiptNumber} PDF`
                      }
                      disabled={Boolean(downloadingReceiptId)}
                      onClick={() => onReceiptAction(payment.id, "download")}
                      className="h-7 w-7 text-slate-600 hover:text-brand-600"
                    >
                      {downloadingReceiptId === payment.id ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
