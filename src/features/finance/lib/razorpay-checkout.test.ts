import { afterEach, describe, expect, it, vi } from "vitest";
import { openRazorpayCheckout } from "./razorpay-checkout";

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
});
