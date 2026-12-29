import { graphqlClient } from "../../../shared/api/graphql-client";
import type { PortalFeeLedger, PortalReceiptFile, PortalRazorpayOrder } from "./portal.types";

const PORTAL_FEE_LEDGER_QUERY = `
  query MyPortalFeeLedger($studentId: ID!, $academicYearId: ID) {
    myPortalFeeLedger(studentId: $studentId,academicYearId:$academicYearId) {
      studentName totalAmount paidAmount balance
      orders { feeOrderId orderNumber title academicYear totalAmount paidAmount transferCreditMinor balance status sourceType collectionPolicy }
      payments { paymentId receiptNumber amount method status paidAt reference }
    }
  }
`;

export async function getPortalFeeLedger(
  studentId: string,
  signal?: AbortSignal,
  academicYearId?: string,
) {
  const result = await graphqlClient<
    { myPortalFeeLedger: PortalFeeLedger },
    { studentId: string; academicYearId?: string }
  >(PORTAL_FEE_LEDGER_QUERY, { studentId, ...(academicYearId ? { academicYearId } : {}) }, signal, {
    bypassCache: true,
    cacheTimeMs: 0,
  });
  return result.myPortalFeeLedger;
}

export async function getPortalPaymentAvailability() {
  const result = await graphqlClient<{
    myPortalPaymentAvailability: { enabled: boolean; minimumAnnualInstallmentMinor: number };
  }>(
    `query MyPortalPaymentAvailability { myPortalPaymentAvailability { enabled minimumAnnualInstallmentMinor } }`,
    undefined,
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.myPortalPaymentAvailability;
}

export async function createPortalRazorpayOrder(input: {
  studentId: string;
  allocations: Array<{ feeOrderId: string; amountMinor: number }>;
  idempotencyKey: string;
}) {
  const result = await graphqlClient<
    { createMyPortalRazorpayOrder: PortalRazorpayOrder },
    { input: typeof input }
  >(
    `mutation CreateMyPortalRazorpayOrder($input:CreateRazorpayOrderInput!) { createMyPortalRazorpayOrder(input:$input) { id gatewayOrderId keyId amountMinor currency studentName description status } }`,
    { input },
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.createMyPortalRazorpayOrder;
}

export async function verifyPortalRazorpayPayment(input: {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  signature: string;
}) {
  const result = await graphqlClient<
    { verifyMyPortalRazorpayPayment: { receiptNumber: string } },
    { input: typeof input }
  >(
    `mutation VerifyMyPortalRazorpayPayment($input:VerifyRazorpayPaymentInput!) { verifyMyPortalRazorpayPayment(input:$input) { receiptNumber } }`,
    { input },
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.verifyMyPortalRazorpayPayment;
}

export async function recordPortalRazorpayOutcome(input: {
  gatewayOrderId: string;
  clientAttemptId: string;
  status: "FAILED" | "CANCELLED";
  gatewayPaymentId?: string;
  paymentMethod?: string;
  errorCode?: string;
  errorDescription?: string;
  errorSource?: string;
  errorStep?: string;
  errorReason?: string;
}) {
  const result = await graphqlClient<
    { recordMyPortalRazorpayCheckoutOutcome: { id: string } },
    { input: typeof input }
  >(
    `mutation RecordMyPortalRazorpayCheckoutOutcome($input:RecordRazorpayCheckoutOutcomeInput!) { recordMyPortalRazorpayCheckoutOutcome(input:$input) { id } }`,
    { input },
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.recordMyPortalRazorpayCheckoutOutcome;
}

export async function getPortalReceiptPdf(paymentId: string) {
  const result = await graphqlClient<
    { myPortalReceiptPdf: PortalReceiptFile },
    { paymentId: string }
  >(
    `query MyPortalReceiptPdf($paymentId:ID!) { myPortalReceiptPdf(paymentId:$paymentId) { fileName contentType base64 } }`,
    { paymentId },
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.myPortalReceiptPdf;
}
