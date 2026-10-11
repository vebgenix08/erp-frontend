import { useMemo, useState } from "react";
import receiptTemplate from "./fee-receipt-landscape.html?raw";

export interface FeeReceiptData {
  institution: {
    trust?: string;
    name: string;
    campusName: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    affiliation: string;
    logoUrl?: string;
  };
  receipt: {
    titleBanner?: string;
    number: string;
    date: string;
    mode: string;
    reference: string;
    collectedBy: string;
  };
  student: {
    name: string;
    dateOfBirth?: string;
    admissionNumber: string;
    registrationNumber: string;
    className: string;
    sectionName: string;
    academicYear: string;
    campusName: string;
  };
  payment?: { bankOrUpi?: string; receivedBy?: string; note?: string };
  feeItems: Array<{
    slNo: number;
    feeHead: string;
    feeOrderNo: string;
    totalAmount: number;
    previousPaid: number;
    paidNow: number;
    balance: number;
  }>;
  summary: {
    totalOrderAmount: number;
    totalPaidBefore: number;
    paidNow: number;
    balanceAmount: number;
    amountInWords: string;
  };
  footerNote?: string;
  signatureLabel?: string;
}

type CopyMode = "STUDENT" | "OFFICE" | "BOTH";

function buildReceiptDocument(data: FeeReceiptData, mode: CopyMode) {
  const payload = {
    ...data,
    payment: {
      bankOrUpi: data.payment?.bankOrUpi || "-",
      paidAmount: data.summary.paidNow,
      receivedBy: data.payment?.receivedBy || data.receipt.collectedBy,
      note: data.payment?.note || "-",
    },
    footerNote:
      data.footerNote || "This is a computer-generated receipt and does not require a signature.",
    signatureLabel: data.signatureLabel || "Authorized Signatory",
  };

  // Keep the supplied HTML as the single source of truth for layout and colors.
  // The sandboxed frame prevents institution-provided text from reaching the app.
  return receiptTemplate
    .replace("__FEE_RECEIPT_DATA__", JSON.stringify(payload).replace(/</g, "\\u003c"))
    .replace("__FEE_COPY_MODE__", mode);
}

export function DualFeeReceiptView({ data }: { data: FeeReceiptData }) {
  const [activeTab, setActiveTab] = useState<CopyMode>("STUDENT");
  const srcDoc = useMemo(() => buildReceiptDocument(data, activeTab), [data, activeTab]);

  return (
    <section className="space-y-3" aria-label="Fee receipt preview">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["STUDENT", "Student Copy"],
            ["OFFICE", "Office Copy"],
            ["BOTH", "Both Copies · A4 Landscape"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setActiveTab(mode)}
            aria-pressed={activeTab === mode}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              activeTab === mode
                ? "border-slate-700 bg-slate-800 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="w-full overflow-x-auto rounded-md bg-slate-100 p-2">
        <iframe
          key={activeTab}
          title={`${activeTab === "BOTH" ? "Two-copy" : activeTab.toLowerCase()} fee receipt template preview`}
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          className="block h-[850px] min-w-[900px] w-full border-0 bg-white"
        />
      </div>
    </section>
  );
}
