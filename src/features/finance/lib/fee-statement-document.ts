import type { FeeOrder } from "../model/finance-operations.types";

export interface FeeStatementPdfInput {
  order: FeeOrder;
  campusName: string;
  className: string;
}

function formatMoney(minor: number): string {
  return (
    new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 2,
    }).format(minor / 100) + " INR"
  );
}

function safeFileName(value: string): string {
  return (
    value
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "fee-order"
  );
}

export async function createFeeStatementPdf({
  order,
  campusName,
  className,
}: FeeStatementPdfInput) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 18;

  pdf.setFillColor(25, 45, 82);
  pdf.rect(0, 0, pageWidth, 43, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.text(campusName, margin, 15, { maxWidth: pageWidth - margin * 2 });
  pdf.setFontSize(20);
  pdf.text("Fee balance statement", margin, 28);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.text("Payment reminder", margin, 36);

  pdf.setTextColor(36, 45, 62);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("STUDENT", margin, 58);
  pdf.text("CLASS / SECTION", pageWidth / 2 + 3, 58);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12);
  pdf.text(order.studentName, margin, 66, { maxWidth: pageWidth / 2 - margin - 6 });
  pdf.text(className || "Not assigned", pageWidth / 2 + 3, 66, {
    maxWidth: pageWidth / 2 - margin - 3,
  });
  pdf.setFontSize(9);
  pdf.setTextColor(104, 115, 133);
  pdf.text(`Registration no. ${order.registrationNumber}`, margin, 73);

  pdf.setDrawColor(220, 226, 235);
  pdf.line(margin, 83, pageWidth - margin, 83);
  pdf.setTextColor(36, 45, 62);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text("Fee details", margin, 96);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.text("Fee", margin, 108);
  pdf.text(order.structureName, margin + 36, 108, { maxWidth: pageWidth - margin * 2 - 40 });
  pdf.text("Fee order", margin, 118);
  pdf.text(order.orderNumber, margin + 36, 118);

  const tableTop = 133;
  const tableRight = pageWidth - margin;
  const rows = [
    ["Total fee", formatMoney(order.totalMinor)],
    ["Paid to date", formatMoney(order.paidMinor)],
    ["Balance due", formatMoney(order.balanceMinor)],
  ] as const;
  pdf.setFillColor(243, 246, 250);
  pdf.roundedRect(margin, tableTop, pageWidth - margin * 2, 13, 2, 2, "F");
  pdf.setTextColor(72, 84, 103);
  pdf.setFont("helvetica", "bold");
  pdf.text("AMOUNT SUMMARY", margin + 5, tableTop + 8.5);
  let rowY = tableTop + 23;
  for (const [label, value] of rows) {
    const isBalance = label === "Balance due";
    pdf.setTextColor(isBalance ? 25 : 72, isBalance ? 45 : 84, isBalance ? 82 : 103);
    pdf.setFont("helvetica", isBalance ? "bold" : "normal");
    pdf.setFontSize(isBalance ? 12 : 10);
    pdf.text(label, margin + 5, rowY);
    pdf.text(value, tableRight - 5, rowY, { align: "right" });
    if (!isBalance) {
      pdf.setDrawColor(232, 236, 242);
      pdf.line(margin + 5, rowY + 4, tableRight - 5, rowY + 4);
    }
    rowY += 15;
  }

  pdf.setFillColor(255, 248, 230);
  pdf.roundedRect(margin, 194, pageWidth - margin * 2, 23, 2, 2, "F");
  pdf.setTextColor(120, 78, 14);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text(`Balance due: ${formatMoney(order.balanceMinor)}`, margin + 5, 203);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("Please contact the institution for payment options or questions.", margin + 5, 211);

  pdf.setTextColor(112, 122, 139);
  pdf.setFontSize(8);
  pdf.text(
    "This statement is a fee reminder, not a payment receipt. An official receipt is issued after payment is recorded.",
    margin,
    270,
    { maxWidth: pageWidth - margin * 2 },
  );

  return {
    blob: pdf.output("blob"),
    fileName: `fee-statement-${safeFileName(order.orderNumber)}.pdf`,
  };
}
