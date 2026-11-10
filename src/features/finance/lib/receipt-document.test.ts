import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FinanceReceipt } from "../model/finance-operations.types";
import {
  downloadReceiptPdf,
  prepareReceiptSharePdf,
  printReceiptPdf,
  sharePreparedReceiptPdf,
} from "./receipt-document";

const { getToken } = vi.hoisted(() => ({ getToken: vi.fn() }));
vi.mock("../../../shared/auth/cognito-token", () => ({ getCognitoIdToken: getToken }));

const receipt = {
  receiptNumber: "RCP-001",
  paymentId: "payment-001",
  fileName: "RCP-001.pdf",
} as FinanceReceipt;

function pdfResponse(bytes = "%PDF-test") {
  const blob = new Blob([bytes], { type: "application/pdf" });
  return {
    ok: true,
    headers: new Headers({
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="RCP-001.pdf"',
    }),
    blob: vi.fn().mockResolvedValue(blob),
  };
}

describe("receipt PDF actions", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    getToken.mockResolvedValue("session-token");
    fetchMock.mockResolvedValue(pdfResponse());
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn().mockReturnValue("blob:receipt-pdf"),
      revokeObjectURL: vi.fn(),
    });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("requests the server-rendered PDF and reports progress before starting the download", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const stages: string[] = [];

    await downloadReceiptPdf(receipt, "both", (stage) => stages.push(stage));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/v1/payments/payment-001/receipt.pdf?copies=both"),
      { headers: { authorization: "Bearer session-token" } },
    );
    expect(stages).toEqual(["generating", "downloading"]);
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('a[download="RCP-001.pdf"]')).toBeNull();
  });

  it("prints the same server-rendered receipt PDF", async () => {
    await printReceiptPdf(receipt);
    const frame = document.querySelector<HTMLIFrameElement>(
      'iframe[title="Print receipt RCP-001"]',
    );
    expect(frame).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();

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

  it("prepares the full-page student PDF before the user opens the device share sheet", async () => {
    const stages: string[] = [];

    const file = await prepareReceiptSharePdf(receipt, (stage) => stages.push(stage));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/receipt.pdf?copies=student&layout=full-page"),
      { headers: { authorization: "Bearer session-token" } },
    );
    expect(file.type).toBe("application/pdf");
    expect(file.name).toBe("RCP-001.pdf");
    expect(stages).toEqual(["generating", "downloading"]);
  });

  it("calls the native share API synchronously from the share-button action", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Linux; Android 14)",
      canShare: vi.fn().mockReturnValue(true),
      share,
    });
    const stages: string[] = [];
    const file = new File(["%PDF-test"], "RCP-001.pdf", { type: "application/pdf" });

    const result = sharePreparedReceiptPdf(receipt, file, (stage) => stages.push(stage));
    expect(share).toHaveBeenCalledOnce();
    await expect(result).resolves.toBe("shared");
    const shareData = share.mock.calls[0]?.[0] as ShareData;
    expect(shareData.files?.[0]?.type).toBe("application/pdf");
    expect(stages).toEqual(["sharing"]);
  });

  it("downloads the full-page student copy when file sharing is unavailable", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("navigator", {});
    const file = new File(["%PDF-test"], "RCP-001.pdf", { type: "application/pdf" });
    const stages: string[] = [];

    await expect(
      sharePreparedReceiptPdf(receipt, file, (stage) => stages.push(stage)),
    ).resolves.toBe("downloaded");

    expect(click).toHaveBeenCalledOnce();
    expect(stages).toEqual(["downloading"]);
  });

  it("downloads the receipt if the browser rejects the native share request", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const share = vi.fn().mockRejectedValue(new DOMException("Not allowed", "NotAllowedError"));
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      canShare: vi.fn().mockReturnValue(true),
      share,
    });
    const file = new File(["%PDF-test"], "RCP-001.pdf", { type: "application/pdf" });
    const stages: string[] = [];

    await expect(
      sharePreparedReceiptPdf(receipt, file, (stage) => stages.push(stage)),
    ).resolves.toBe("downloaded");

    expect(share).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(stages).toEqual(["sharing", "downloading"]);
  });

  it("downloads on desktop browsers even when they claim file sharing support", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      canShare: vi.fn().mockReturnValue(true),
      share,
    });
    const file = new File(["%PDF-test"], "RCP-001.pdf", { type: "application/pdf" });
    const stages: string[] = [];

    await expect(
      sharePreparedReceiptPdf(receipt, file, (stage) => stages.push(stage)),
    ).resolves.toBe("downloaded");

    expect(share).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledOnce();
    expect(stages).toEqual(["downloading"]);
  });

  it("shows a useful error instead of saving a non-PDF response", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ "content-type": "text/html" }),
      blob: vi.fn().mockResolvedValue(new Blob(["not a PDF"], { type: "text/html" })),
    });

    await expect(downloadReceiptPdf(receipt)).rejects.toThrow("invalid PDF");
  });
});
