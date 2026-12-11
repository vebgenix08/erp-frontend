import type { RazorpayCheckoutOrder } from "../model/finance-operations.types";

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailure {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: { payment_id?: string; order_id?: string };
  };
}

export class RazorpayCheckoutError extends Error {
  constructor(
    message: string,
    readonly details: {
      status: "FAILED" | "CANCELLED";
      gatewayPaymentId?: string;
      errorCode?: string;
      errorSource?: string;
      errorStep?: string;
      errorReason?: string;
    },
  ) {
    super(message);
    this.name = "RazorpayCheckoutError";
  }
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
    let lastFailure: RazorpayCheckoutError | null = null;
    const failureFrom = (failure: RazorpayFailure) => {
      const error = failure.error;
      return new RazorpayCheckoutError(error?.description ?? "Online payment failed", {
        status: "FAILED",
        ...(error?.metadata?.payment_id ? { gatewayPaymentId: error.metadata.payment_id } : {}),
        ...(error?.code ? { errorCode: error.code } : {}),
        ...(error?.source ? { errorSource: error.source } : {}),
        ...(error?.step ? { errorStep: error.step } : {}),
        ...(error?.reason ? { errorReason: error.reason } : {}),
      });
    };
    const checkout = new Constructor({
      key: order.keyId,
      amount: order.amountMinor,
      currency: order.currency,
      order_id: order.gatewayOrderId,
      name: "Vebgenix Educational ERP",
      description,
      prefill: { name: order.studentName },
      theme: { color: "#4f46e5" },
      modal: {
        ondismiss: () =>
          reject(
            lastFailure ??
              new RazorpayCheckoutError("Online payment was cancelled", { status: "CANCELLED" }),
          ),
      },
      handler: (response: RazorpaySuccess) => resolve(response),
    });
    checkout.on("payment.failed", (failure) => {
      // A failed attempt does not end the checkout: Razorpay keeps it open so the
      // payer can retry with another bank or payment method. Defer rejection until
      // the payer closes checkout; a later successful handler must still be verified.
      lastFailure = failureFrom(failure);
    });
    checkout.open();
  });
}
