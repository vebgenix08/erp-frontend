import { getCognitoIdToken } from "../../../shared/auth/cognito-token";
import { env } from "../../../shared/config/env";
import type { FinanceReceipt } from "../model/finance-operations.types";

export type ReceiptCopyMode = "student" | "both";
export type ReceiptDownloadStage = "generating" | "downloading" | "sharing";
type ReceiptFile = Pick<FinanceReceipt, "paymentId" | "fileName">;

async function receiptBlob(
  paymentId: string,
  copies: ReceiptCopyMode,
  onStage?: (stage: ReceiptDownloadStage) => void,
  options: { fullPage?: boolean } = {},
): Promise<{ blob: Blob; fileName: string }> {
  onStage?.("generating");
  const token = await getCognitoIdToken();
  if (!token) throw new Error("Your session has expired. Sign in again.");

  const response = await fetch(
    `${env.apiBaseUrl.replace(/\/$/, "")}/v1/payments/${encodeURIComponent(paymentId)}/receipt.pdf?copies=${copies}${options.fullPage ? "&layout=full-page" : ""}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      message?: string;
      error?: { message?: string };
    } | null;
    throw new Error(
      error?.message ?? error?.error?.message ?? "Receipt PDF could not be generated",
    );
  }

  onStage?.("downloading");
  const blob = await response.blob();
  if (!blob.type.toLowerCase().includes("application/pdf") || blob.size < 5) {
    throw new Error(
      "The receipt service returned an invalid PDF. Please retry or contact support.",
    );
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const fileName = disposition.match(/filename="?([^";]+)"?/i)?.[1]?.trim();
  return { blob, fileName: fileName || `${paymentId}.pdf` };
}

export async function downloadReceiptPdf(
  receipt: ReceiptFile | string,
  copies: ReceiptCopyMode = "student",
  onStage?: (stage: ReceiptDownloadStage) => void,
) {
  const paymentId = typeof receipt === "string" ? receipt : receipt.paymentId;
  const fallbackName = typeof receipt === "string" ? `${paymentId}.pdf` : receipt.fileName;
  const { blob, fileName } = await receiptBlob(paymentId, copies, onStage);
  downloadBlob(blob, fileName || fallbackName);
}

export async function prepareReceiptSharePdf(
  receipt: FinanceReceipt,
  onStage?: (stage: ReceiptDownloadStage) => void,
): Promise<File> {
  const { blob, fileName } = await receiptBlob(receipt.paymentId, "student", onStage, {
    fullPage: true,
  });
  return new File([blob], fileName || receipt.fileName, { type: "application/pdf" });
}

export async function sharePreparedReceiptPdf(
  receipt: FinanceReceipt,
  file: File,
  onStage?: (stage: ReceiptDownloadStage) => void,
): Promise<"shared" | "downloaded"> {
  const shareData: ShareData = {
    files: [file],
    title: `Fee receipt ${receipt.receiptNumber}`,
    text: `Student copy · ${receipt.receiptNumber}`,
  };

  if (hasMobileFileShare(file)) {
    onStage?.("sharing");
    try {
      await navigator.share(shareData);
      return "shared";
    } catch (cause) {
      if (!(cause instanceof DOMException) || cause.name !== "NotAllowedError") throw cause;
      onStage?.("downloading");
      downloadBlob(file, file.name);
      return "downloaded";
    }
  }

  onStage?.("downloading");
  downloadBlob(file, file.name);
  return "downloaded";
}

function hasMobileFileShare(file: File): boolean {
  type OptionalShareNavigator = Omit<Navigator, "share" | "canShare"> &
    Partial<Pick<Navigator, "share" | "canShare">>;
  const shareNavigator = navigator as OptionalShareNavigator;
  const mobileDevice =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return Boolean(
    mobileDevice && shareNavigator.share && shareNavigator.canShare?.({ files: [file] }),
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function printReceiptPdf(
  receipt: FinanceReceipt,
  copies: ReceiptCopyMode = "student",
) {
  const url = URL.createObjectURL(
    await receiptBlob(receipt.paymentId, copies).then(({ blob }) => blob),
  );
  const frame = document.createElement("iframe");
  frame.title = `Print receipt ${receipt.receiptNumber}`;
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.width = "1px";
  frame.style.height = "1px";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.border = "0";
  frame.style.opacity = "0";

  const cleanup = () => {
    frame.remove();
    URL.revokeObjectURL(url);
  };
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
  frame.src = url;
  document.body.append(frame);
}
