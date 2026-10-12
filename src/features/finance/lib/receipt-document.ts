import { buildReceiptDocument, type FeeReceiptData } from "./fee-receipt-template";
import type { FinanceReceipt, FinanceReceiptTemplateData } from "../model/finance-operations.types";

export type ReceiptCopyMode = "student" | "both";

function getReceiptTemplateData(receipt: FinanceReceipt): FeeReceiptData {
  const value = receipt.templateData;
  const data = (typeof value === "string" ? JSON.parse(value) : value) as
    | FinanceReceiptTemplateData
    | undefined;
  if (!data?.institution || !data.receipt || !data.student || !data.summary) {
    throw new Error("This receipt does not include its saved print template data.");
  }
  return data as FeeReceiptData;
}

function prepareReceiptFrame(receipt: FinanceReceipt, copies: ReceiptCopyMode) {
  const frame = document.createElement("iframe");
  frame.title = `Receipt ${receipt.receiptNumber}`;
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.width = "1200px";
  frame.style.height = "900px";
  frame.style.left = "-2000px";
  frame.style.top = "0";
  frame.style.border = "0";
  frame.srcdoc = buildReceiptDocument(
    getReceiptTemplateData(receipt),
    copies === "both" ? "BOTH" : "STUDENT",
  );
  return frame;
}

export async function downloadReceiptPdf(
  receipt: FinanceReceipt,
  copies: ReceiptCopyMode = "student",
) {
  const frame = prepareReceiptFrame(receipt, copies);
  const ready = new Promise<HTMLIFrameElement>((resolve, reject) => {
    frame.addEventListener("load", () => resolve(frame), { once: true });
    frame.addEventListener("error", () => reject(new Error("Receipt preview could not load.")), {
      once: true,
    });
  });
  document.body.append(frame);

  try {
    const loadedFrame = await ready;
    await loadedFrame.contentDocument?.fonts.ready;
    const receiptSheet = loadedFrame.contentDocument?.querySelector<HTMLElement>("#sheet");
    if (!receiptSheet) throw new Error("Receipt template did not render.");

    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    await new Promise<void>((resolve, reject) => {
      try {
        void pdf.html(receiptSheet, {
          x: 0,
          y: 0,
          width: 297,
          windowWidth: 1122,
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
          callback: () => resolve(),
        });
      } catch (error) {
        reject(error);
      }
    });
    pdf.save(receipt.fileName);
  } finally {
    frame.remove();
  }
}

export async function printReceiptPdf(
  receipt: FinanceReceipt,
  copies: ReceiptCopyMode = "student",
) {
  const frame = prepareReceiptFrame(receipt, copies);
  const cleanup = () => frame.remove();
  frame.addEventListener(
    "load",
    () => {
      const target = frame.contentWindow;
      if (!target) {
        cleanup();
        return;
      }
      target.addEventListener("afterprint", cleanup, { once: true });
      target.focus();
      target.print();
      window.setTimeout(cleanup, 60_000);
    },
    { once: true },
  );
  frame.addEventListener("error", cleanup, { once: true });
  document.body.append(frame);
}
