import receiptTemplate from "../ui/fee-receipt-landscape.html?raw";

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
    gatewayTransactionId?: string;
    collectedBy: string;
  };
  student: {
    name: string;
    admissionNumber?: string;
    dateOfBirth?: string;
    registrationNumber: string;
    className: string;
    sectionName: string;
    academicYear: string;
    campusName: string;
  };
  payment?: {
    bankOrUpi?: string;
    receivedBy?: string;
    reference?: string;
    gatewayTransactionId?: string;
    referenceLabel?: string;
    note?: string;
  };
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
  accentColor?: string;
}
export type CopyMode = "STUDENT" | "OFFICE" | "BOTH";
export function normalizeAcademicYearValue(value: string) {
  return value.trim().replace(/^academic\s+year\b\s*:?\s*/i, "");
}

function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
function escapeTemplateValues<T>(value: T): T {
  if (typeof value === "string") return escapeText(value) as T;
  if (Array.isArray(value)) return value.map(escapeTemplateValues) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, escapeTemplateValues(item)]),
    ) as T;
  return value;
}
export function buildReceiptDocument(data: FeeReceiptData, mode: CopyMode) {
  const payload = escapeTemplateValues({
    ...data,
    student: {
      ...data.student,
      academicYear: normalizeAcademicYearValue(data.student.academicYear),
    },
    payment: {
      bankOrUpi: data.payment?.bankOrUpi || "-",
      paidAmount: data.summary.paidNow,
      receivedBy: data.payment?.receivedBy || data.receipt.collectedBy,
      reference: data.payment?.reference || data.receipt.reference || "-",
      gatewayTransactionId:
        data.payment?.gatewayTransactionId || data.receipt.gatewayTransactionId || "-",
      referenceLabel:
        data.payment?.referenceLabel ||
        (data.payment?.gatewayTransactionId || data.receipt.gatewayTransactionId
          ? "Payment Gateway Transaction ID"
          : "Reference / UTR"),
      note: data.payment?.note || "-",
    },
    footerNote:
      data.footerNote || "This is a computer-generated receipt and does not require a signature.",
    signatureLabel: data.signatureLabel || "Authorized Signatory",
  });
  return receiptTemplate
    .replace("__FEE_RECEIPT_DATA__", JSON.stringify(payload).replace(/</g, "\\u003c"))
    .replace("__FEE_COPY_MODE__", mode);
}
