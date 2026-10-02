import type { RazorpayCheckoutOrder } from "../model/finance-operations.types";

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailure {
  error?: { description?: string };
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", handler: (failure: RazorpayFailure) => void): void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let checkoutScript: Promise<void> | undefined;

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded"));
    document.head.appendChild(script);
  });
  return checkoutScript;
}

export async function openRazorpayCheckout(
  order: RazorpayCheckoutOrder,
  description: string,
): Promise<RazorpaySuccess> {
  await loadCheckoutScript();
  const Constructor = window.Razorpay;
  if (!Constructor) throw new Error("Razorpay Checkout is unavailable");
  return new Promise<RazorpaySuccess>((resolve, reject) => {
    const checkout = new Constructor({
      key: order.keyId,
      amount: order.amountMinor,
      currency: order.currency,
      order_id: order.gatewayOrderId,
      name: "Vebgenix Educational ERP",
      description,
      prefill: { name: order.studentName },
      theme: { color: "#4f46e5" },
      modal: { ondismiss: () => reject(new Error("Online payment was cancelled")) },
      handler: (response: RazorpaySuccess) => resolve(response),
    });
    checkout.on("payment.failed", (failure) =>
      reject(new Error(failure.error?.description ?? "Online payment failed")),
    );
    checkout.open();
  });
}
