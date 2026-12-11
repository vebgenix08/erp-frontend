import { afterEach, describe, expect, it, vi } from "vitest";
import { openRazorpayCheckout, RazorpayCheckoutError } from "./razorpay-checkout";

afterEach(() => {
  delete window.Razorpay;
  vi.restoreAllMocks();
});

describe("Razorpay Checkout", () => {
  it("passes only public order data to Checkout and returns its signed response", async () => {
    let options: Record<string, unknown> | undefined;
    class CheckoutMock {
      constructor(value: Record<string, unknown>) {
        options = value;
      }
      on() {}
      open() {
        const handler = options?.handler as ((value: Record<string, string>) => void) | undefined;
        handler?.({
          razorpay_order_id: "order_1",
          razorpay_payment_id: "payment_1",
          razorpay_signature: "signed_response",
        });
      }
    }
    window.Razorpay = CheckoutMock;

    const response = await openRazorpayCheckout(
      {
        id: "internal_1",
        gatewayOrderId: "order_1",
        keyId: "rzp_test_public",
        amountMinor: 50_000,
        currency: "INR",
        studentName: "Aarav Sharma",
        description: "Fee payment",
        status: "CREATED",
      },
      "Annual fee",
    );

    expect(options).toMatchObject({
      key: "rzp_test_public",
      amount: 50_000,
      currency: "INR",
      order_id: "order_1",
      description: "Annual fee",
    });
    expect(JSON.stringify(options)).not.toContain("secret");
    expect(response).toEqual({
      razorpay_order_id: "order_1",
      razorpay_payment_id: "payment_1",
      razorpay_signature: "signed_response",
    });
  });

  it("keeps checkout open after a failed attempt so the payer can retry", async () => {
    let failed: ((value: Record<string, unknown>) => void) | undefined;
    let options: Record<string, unknown> | undefined;
    class CheckoutMock {
      constructor(value: Record<string, unknown>) {
        options = value;
      }
      on(_event: string, handler: (value: Record<string, unknown>) => void) {
        failed = handler;
      }
      open() {
        failed?.({
          error: {
            code: "BAD_REQUEST_ERROR",
            description: "Declined",
            source: "bank",
            step: "payment_authorization",
            reason: "payment_failed",
            metadata: { payment_id: "pay_1" },
          },
        });
        const modal = options?.modal as { ondismiss?: () => void } | undefined;
        modal?.ondismiss?.();
      }
    }
    window.Razorpay = CheckoutMock;
    const promise = openRazorpayCheckout(
      {
        id: "internal_1",
        gatewayOrderId: "order_1",
        keyId: "rzp_test_public",
        amountMinor: 500,
        currency: "INR",
        studentName: "Aarav",
        description: "Fee",
        status: "CREATED",
      },
      "Fee",
    );
    await expect(promise).rejects.toMatchObject({
      name: "RazorpayCheckoutError",
      message: "Declined",
      details: {
        status: "FAILED",
        gatewayPaymentId: "pay_1",
        errorCode: "BAD_REQUEST_ERROR",
        errorSource: "bank",
      },
    } satisfies Partial<RazorpayCheckoutError>);
  });

  it("verifies a successful retry after an earlier bank decline", async () => {
    let options: Record<string, unknown> | undefined;
    let failed: ((value: Record<string, unknown>) => void) | undefined;
    class CheckoutMock {
      constructor(value: Record<string, unknown>) {
        options = value;
      }
      on(_event: string, handler: (value: Record<string, unknown>) => void) {
        failed = handler;
      }
      open() {
        failed?.({ error: { description: "Declined", metadata: { payment_id: "pay_failed" } } });
        const handler = options?.handler as ((value: Record<string, string>) => void) | undefined;
        handler?.({
          razorpay_order_id: "order_1",
          razorpay_payment_id: "pay_captured",
          razorpay_signature: "signed_response",
        });
      }
    }
    window.Razorpay = CheckoutMock;

    await expect(
      openRazorpayCheckout(
        {
          id: "internal_1",
          gatewayOrderId: "order_1",
          keyId: "rzp_test_public",
          amountMinor: 500,
          currency: "INR",
          studentName: "Aarav",
          description: "Fee",
          status: "CREATED",
        },
        "Fee",
      ),
    ).resolves.toEqual({
      razorpay_order_id: "order_1",
      razorpay_payment_id: "pay_captured",
      razorpay_signature: "signed_response",
    });
  });

  it("distinguishes a checkout cancellation from a gateway failure", async () => {
    let options: Record<string, unknown> | undefined;
    class CheckoutMock {
      constructor(value: Record<string, unknown>) {
        options = value;
      }
      on() {}
      open() {
        const modal = options?.modal as { ondismiss?: () => void } | undefined;
        modal?.ondismiss?.();
      }
    }
    window.Razorpay = CheckoutMock;
    await expect(
      openRazorpayCheckout(
        {
          id: "internal_1",
          gatewayOrderId: "order_1",
          keyId: "rzp_test_public",
          amountMinor: 500,
          currency: "INR",
          studentName: "Aarav",
          description: "Fee",
          status: "CREATED",
        },
        "Fee",
      ),
    ).rejects.toMatchObject({ name: "RazorpayCheckoutError", details: { status: "CANCELLED" } });
  });
});
