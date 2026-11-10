import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FinanceReceipt } from "../model/finance-operations.types";
import { downloadReceiptPdf, printReceiptPdf } from "./receipt-document";

const { pdfHtml, pdfOutput } = vi.hoisted(() => ({ pdfHtml: vi.fn(), pdfOutput: vi.fn() }));
vi.mock("jspdf", () => ({
  jsPDF: class {
    html = pdfHtml;
    output = pdfOutput;
  },
}));

const receipt = {
  receiptNumber: "RCP-001",
  fileName: "RCP-001.pdf",
  templateData: {
    institution: {
      name: "Example Institute",
      campusName: "Main Campus",
      address: "Sample Road",
      phone: "0800000000",
      email: "accounts@example.edu",
      website: "",
      affiliation: "",
    },
    receipt: {
      titleBanner: "Collection Receipt",
      number: "RCP-001",
      date: "11 Oct 2026",
      mode: "UPI",
      reference: "UTR-1",
      collectedBy: "Finance Officer",
    },
    student: {
      name: "Aarav Sharma",
      admissionNumber: "ADM-001",
      registrationNumber: "REG-001",
      className: "Grade 5",
      sectionName: "A",
      academicYear: "2026-27",
      campusName: "Main Campus",
    },
    feeItems: [],
    summary: {
      totalOrderAmount: 1000,
      totalPaidBefore: 0,
      paidNow: 500,
      balanceAmount: 500,
      amountInWords: "Five Hundred Rupees Only",
    },
    accentColor: "#1e293b",
  },
} as unknown as FinanceReceipt;

describe("issued receipt print flow", () => {
  it("prints the saved receipt through the same HTML template as template setup", async () => {
    await printReceiptPdf(receipt);
    const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Receipt RCP-001"]');
    expect(frame).not.toBeNull();
    expect(frame?.srcdoc).toContain("--accent: #1e293b");
    expect(frame?.srcdoc).toContain("Collection Receipt");
    expect(frame?.srcdoc).toContain("Aarav Sharma");
    expect(frame?.srcdoc).not.toContain("__FEE_RECEIPT_DATA__");

    const print = vi.fn();
    Object.defineProperties(frame?.contentWindow, {
      print: { value: print },
      focus: { value: vi.fn() },
    });
    fireEvent.load(frame!);
    expect(print).toHaveBeenCalledOnce();
    frame?.contentWindow?.dispatchEvent(new Event("afterprint"));
    expect(frame?.isConnected).toBe(false);
  });

  it("waits for PDF rendering, downloads the saved receipt, and removes its frame", async () => {
    pdfHtml.mockResolvedValueOnce(undefined);
    pdfOutput.mockReturnValueOnce(new Blob(["%PDF-test"], { type: "application/pdf" }));
    const write = vi.fn();
    const close = vi.fn();
    const picker = vi.fn().mockResolvedValue({
      createWritable: vi.fn().mockResolvedValue({ write, close }),
    });
    Object.defineProperty(window, "showSaveFilePicker", {
      configurable: true,
      value: picker,
    });

    const task = downloadReceiptPdf(receipt);
    expect(picker).toHaveBeenCalledOnce();
    const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Receipt RCP-001"]');
    expect(frame).not.toBeNull();
    Object.defineProperty(frame, "contentDocument", {
      configurable: true,
      value: {
        fonts: { ready: Promise.resolve() },
        querySelector: () => document.createElement("div"),
      },
    });
    fireEvent.load(frame!);

    await task;

    expect(pdfHtml).toHaveBeenCalledOnce();
    expect(pdfOutput).toHaveBeenCalledWith("blob");
    expect(write).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(frame?.isConnected).toBe(false);
    Reflect.deleteProperty(window, "showSaveFilePicker");
  });
});
