import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  FeeOrder,
  FeeOrderRecovery,
  GeneralCharge,
  FinanceDashboard,
  FinancePayment,
  FinancePaymentAdjustment,
  FinanceReceipt,
  FinanceReceiptTemplate,
  PaymentMethod,
  RazorpayCheckoutOrder,
  RazorpayGatewayConfig,
  RazorpayPaymentAttempt,
} from "../model/finance-operations.types";

const orderFields =
  "id orderNumber sourceType sourceId note studentId studentName registrationNumber enrollmentId campusId academicYearId programId classId sectionId structureCode structureName scheduleCode scheduleName collectionPolicy currency totalMinor paidMinor balanceMinor transferCreditMinor residualTransferCreditMinor status createdAt updatedAt charges { id feeHeadId feeHeadCode label refundable sequence amountMinor paidMinor balanceMinor creditMinor }";
const paymentFields =
  "id campusId academicYearId studentId studentName receiptNumber amountMinor reversedMinor currency method reference note status paidAt createdAt classSection collectedByName allocations { feeOrderId label amountMinor chargeAllocations { chargeId feeHeadId label amountMinor } }";
const adjustmentFields =
  "id adjustmentNumber paymentId receiptNumber studentId campusId academicYearId type amountMinor reason createdBy createdAt allocations { feeOrderId chargeId feeHeadId label amountMinor }";
const recoveryFields =
  "id eventId studentId studentName registrationNumber campusId academicYearId status attempts lastError lastAttemptAt resolvedAt resolvedBy createdAt updatedAt";
export async function listFeeOrders(filter: {
  campusId?: string;
  academicYearId?: string;
  studentId?: string;
  classId?: string;
  sectionId?: string;
  status?: FeeOrder["status"];
  sourceType?: FeeOrder["sourceType"];
  sourceId?: string;
  payableOnly?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  return (
    await graphqlClient<{ feeOrders: FeeOrder[] }, { filter: typeof filter }>(
      `query FeeOrders($filter: FeeOrderFilter) { feeOrders(filter:$filter) { ${orderFields} } }`,
      { filter },
    )
  ).feeOrders;
}
export async function listFeeOrderPage(filter: Parameters<typeof listFeeOrders>[0]) {
  return (
    await graphqlClient<
      { feeOrderPage: { items: FeeOrder[]; total: number; limit: number; offset: number } },
      { filter: typeof filter }
    >(
      `query FeeOrderPage($filter: FeeOrderFilter) { feeOrderPage(filter:$filter) { items { ${orderFields} } total limit offset } }`,
      { filter },
    )
  ).feeOrderPage;
}
export async function listFinancePayments(filter: {
  includeTransferReceipts?: boolean;
  campusId?: string;
  academicYearId?: string;
  studentId?: string;
  classId?: string;
  classIds?: string[];
  feeOrderStatuses?: Array<FeeOrder["status"]>;
  status?: FinancePayment["status"];
  statuses?: Array<FinancePayment["status"]>;
  method?: FinancePayment["method"];
  methods?: Array<FinancePayment["method"]>;
  paidFrom?: string;
  paidTo?: string;
  search?: string;
  hasReference?: boolean;
  includeReportDetails?: boolean;
  limit?: number;
  offset?: number;
}) {
  return (
    await graphqlClient<{ financePayments: FinancePayment[] }, { filter: typeof filter }>(
      `query FinancePayments($filter: PaymentFilter) { financePayments(filter:$filter) { ${paymentFields} } }`,
      { filter },
    )
  ).financePayments;
}
export async function listFinancePaymentPage(
  filter: Parameters<typeof listFinancePayments>[0],
  options: { cacheTimeMs?: number } = {},
) {
  return (
    await graphqlClient<
      {
        financePaymentPage: {
          items: FinancePayment[];
          total: number;
          limit: number;
          offset: number;
        };
      },
      { filter: typeof filter }
    >(
      `query FinancePaymentPage($filter: PaymentFilter) { financePaymentPage(filter:$filter) { items { ${paymentFields} } total limit offset } }`,
      { filter },
      undefined,
      {
        cacheKey: `finance-payment-page:${options.cacheTimeMs === 0 ? "fresh" : "cached"}:${JSON.stringify(filter)}`,
        cacheTimeMs: options.cacheTimeMs ?? 30_000,
      },
    )
  ).financePaymentPage;
}
export async function collectFinancePayment(input: {
  studentId: string;
  method: PaymentMethod;
  paidAt?: string;
  reference?: string;
  note?: string;
  allocations: Array<{
    feeOrderId: string;
    amountMinor: number;
    chargeAllocations?: Array<{ chargeId: string; amountMinor: number }>;
  }>;
  idempotencyKey: string;
}) {
  return (
    await graphqlClient<{ collectFinancePayment: FinancePayment }, { input: typeof input }>(
      `mutation CollectFinancePayment($input: CollectPaymentInput!) { collectFinancePayment(input:$input) { ${paymentFields} } }`,
      { input },
    )
  ).collectFinancePayment;
}
export async function getFeeOrderPaymentAvailability(feeOrderId: string) {
  const result = await graphqlClient<
    { feeOrderPaymentAvailability: { enabled: boolean; minimumAnnualInstallmentMinor: number } },
    { feeOrderId: string }
  >(
    `query FeeOrderPaymentAvailability($feeOrderId: ID!) {
      feeOrderPaymentAvailability(feeOrderId: $feeOrderId) { enabled minimumAnnualInstallmentMinor }
    }`,
    { feeOrderId },
    undefined,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.feeOrderPaymentAvailability;
}

export async function getRazorpayGatewayConfig() {
  return (
    await graphqlClient<{ razorpayGatewayConfig: RazorpayGatewayConfig }>(
      `query RazorpayGatewayConfig { razorpayGatewayConfig { enabled mode minimumAnnualInstallmentMinor keyIdLast4 credentialsConfigured connectionVerified webhookPath updatedBy updatedAt } }`,
    )
  ).razorpayGatewayConfig;
}
export async function saveRazorpayGatewayConfig(input: {
  enabled: boolean;
  mode: RazorpayGatewayConfig["mode"];
  minimumAnnualInstallmentMinor: number;
  keyId?: string;
  keySecret?: string;
  webhookSecret?: string;
}) {
  return (
    await graphqlClient<
      { saveRazorpayGatewayConfig: RazorpayGatewayConfig },
      { input: typeof input }
    >(
      `mutation SaveRazorpayGatewayConfig($input: SaveRazorpayGatewayConfigInput!) { saveRazorpayGatewayConfig(input:$input) { enabled mode minimumAnnualInstallmentMinor keyIdLast4 credentialsConfigured connectionVerified webhookPath updatedBy updatedAt } }`,
      { input },
    )
  ).saveRazorpayGatewayConfig;
}
export async function testRazorpayGatewayConnection() {
  return (
    await graphqlClient<{ testRazorpayGatewayConnection: { ok: boolean; checkedAt: string } }>(
      `mutation TestRazorpayGatewayConnection { testRazorpayGatewayConnection { ok checkedAt } }`,
    )
  ).testRazorpayGatewayConnection;
}
export async function createRazorpayOrder(input: {
  studentId: string;
  allocations: Array<{
    feeOrderId: string;
    amountMinor: number;
    chargeAllocations?: Array<{ chargeId: string; amountMinor: number }>;
  }>;
  note?: string;
  idempotencyKey: string;
}) {
  return (
    await graphqlClient<{ createRazorpayOrder: RazorpayCheckoutOrder }, { input: typeof input }>(
      `mutation CreateRazorpayOrder($input: CreateRazorpayOrderInput!) { createRazorpayOrder(input:$input) { id gatewayOrderId keyId amountMinor currency studentName description status } }`,
      { input },
    )
  ).createRazorpayOrder;
}
export async function verifyRazorpayPayment(input: {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  signature: string;
}) {
  return (
    await graphqlClient<{ verifyRazorpayPayment: FinancePayment }, { input: typeof input }>(
      `mutation VerifyRazorpayPayment($input: VerifyRazorpayPaymentInput!) { verifyRazorpayPayment(input:$input) { ${paymentFields} } }`,
      { input },
    )
  ).verifyRazorpayPayment;
}
const razorpayAttemptFields =
  "id internalOrderId gatewayOrderId gatewayPaymentId studentId studentName campusId academicYearId amountMinor currency status source paymentMethod errorCode errorDescription errorSource errorStep errorReason actorId occurredAt";
export async function listRazorpayPaymentAttempts(limit = 50) {
  return (
    await graphqlClient<{ razorpayPaymentAttempts: RazorpayPaymentAttempt[] }, { limit: number }>(
      `query RazorpayPaymentAttempts($limit:Int) { razorpayPaymentAttempts(limit:$limit) { ${razorpayAttemptFields} } }`,
      { limit },
    )
  ).razorpayPaymentAttempts;
}
export async function listRazorpayPaymentAttemptPage(limit = 25, offset = 0) {
  return (
    await graphqlClient<
      {
        razorpayPaymentAttemptPage: {
          items: RazorpayPaymentAttempt[];
          total: number;
          limit: number;
          offset: number;
        };
      },
      { limit: number; offset: number }
    >(
      `query RazorpayPaymentAttemptPage($limit:Int,$offset:Int) { razorpayPaymentAttemptPage(limit:$limit,offset:$offset) { items { ${razorpayAttemptFields} } total limit offset } }`,
      { limit, offset },
    )
  ).razorpayPaymentAttemptPage;
}
export async function recordRazorpayCheckoutOutcome(input: {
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
  return (
    await graphqlClient<
      { recordRazorpayCheckoutOutcome: RazorpayPaymentAttempt },
      { input: typeof input }
    >(
      `mutation RecordRazorpayCheckoutOutcome($input:RecordRazorpayCheckoutOutcomeInput!) { recordRazorpayCheckoutOutcome(input:$input) { ${razorpayAttemptFields} } }`,
      { input },
    )
  ).recordRazorpayCheckoutOutcome;
}
export async function getFinanceReceipt(paymentId: string) {
  return (
    await graphqlClient<{ financeReceipt: FinanceReceipt }, { paymentId: string }>(
      `query FinanceReceipt($paymentId: ID!) { financeReceipt(paymentId:$paymentId) { receiptNumber paymentId status student { id name admissionNumber } campusId academicYearId currency amountMinor method gatewayTransactionId reference note allocations { feeOrderId label amountMinor chargeAllocations { chargeId feeHeadId label amountMinor } } paidAt issuedAt collectedBy fileName documentHtml templateData paperSize } }`,
      { paymentId },
    )
  ).financeReceipt;
}
const receiptTemplateFields =
  "id title headerText footerText signatureLabel paperSize accentColor showInstitutionLogo showInstitutionAddress showPaymentMethod showPaymentReference updatedBy createdAt updatedAt";
export async function getFinanceReceiptTemplate() {
  return (
    await graphqlClient<{ financeReceiptTemplate: FinanceReceiptTemplate }>(
      `query FinanceReceiptTemplate { financeReceiptTemplate { ${receiptTemplateFields} } }`,
    )
  ).financeReceiptTemplate;
}
export async function saveFinanceReceiptTemplate(
  input: Omit<FinanceReceiptTemplate, "id" | "updatedBy" | "createdAt" | "updatedAt">,
) {
  return (
    await graphqlClient<
      { saveFinanceReceiptTemplate: FinanceReceiptTemplate },
      { input: typeof input }
    >(
      `mutation SaveFinanceReceiptTemplate($input: SaveFinanceReceiptTemplateInput!) { saveFinanceReceiptTemplate(input:$input) { ${receiptTemplateFields} } }`,
      { input },
    )
  ).saveFinanceReceiptTemplate;
}
export async function getFinanceDashboard(campusId: string, academicYearId: string) {
  return (
    await graphqlClient<
      { financeDashboard: FinanceDashboard },
      { scope: { campusId: string; academicYearId: string } }
    >(
      `query FinanceDashboard($scope: FeeConfigurationScopeInput!) { financeDashboard(scope:$scope) { campusId academicYearId totalAssignedMinor closedBalanceMinor transferCreditMinor grossCollectedMinor reversedMinor collectedMinor outstandingMinor collectedTodayMinor openOrders paidOrders paymentCount adjustmentCount generatedAt } }`,
      { scope: { campusId, academicYearId } },
      undefined,
      { cacheTimeMs: 0 },
    )
  ).financeDashboard;
}
export async function listFinancePaymentAdjustments(filter: {
  paymentId?: string;
  campusId?: string;
  academicYearId?: string;
  type?: FinancePaymentAdjustment["type"];
}) {
  return (
    await graphqlClient<
      { financePaymentAdjustments: FinancePaymentAdjustment[] },
      { filter: typeof filter }
    >(
      `query FinancePaymentAdjustments($filter: PaymentAdjustmentFilter) { financePaymentAdjustments(filter:$filter) { ${adjustmentFields} } }`,
      { filter },
    )
  ).financePaymentAdjustments;
}
export async function createFinancePaymentAdjustment(input: {
  paymentId: string;
  type: FinancePaymentAdjustment["type"];
  amountMinor?: number;
  reason: string;
  idempotencyKey: string;
}) {
  return (
    await graphqlClient<
      { createFinancePaymentAdjustment: FinancePaymentAdjustment },
      { input: typeof input }
    >(
      `mutation CreateFinancePaymentAdjustment($input: CreatePaymentAdjustmentInput!) { createFinancePaymentAdjustment(input:$input) { ${adjustmentFields} } }`,
      { input },
    )
  ).createFinancePaymentAdjustment;
}
export async function listFeeOrderRecoveries(filter: {
  campusId?: string;
  academicYearId?: string;
  status?: FeeOrderRecovery["status"];
  search?: string;
}) {
  return (
    await graphqlClient<{ feeOrderRecoveries: FeeOrderRecovery[] }, { filter: typeof filter }>(
      `query FeeOrderRecoveries($filter: FeeOrderRecoveryFilter) { feeOrderRecoveries(filter:$filter) { ${recoveryFields} } }`,
      { filter },
    )
  ).feeOrderRecoveries;
}
export async function retryFeeOrderRecovery(id: string) {
  return (
    await graphqlClient<{ retryFeeOrderRecovery: FeeOrderRecovery }, { id: string }>(
      `mutation RetryFeeOrderRecovery($id: ID!) { retryFeeOrderRecovery(id:$id) { ${recoveryFields} } }`,
      { id },
    )
  ).retryFeeOrderRecovery;
}
const generalChargeFields =
  "id campusId academicYearId name note feeHeadId feeHeadCode amountMinor collectionPolicy target { type ids } status assignedCount failureReason createdBy createdAt updatedAt";
export async function listGeneralCharges(filter: {
  campusId?: string;
  academicYearId?: string;
  status?: GeneralCharge["status"];
}) {
  return (
    await graphqlClient<{ generalCharges: GeneralCharge[] }, { filter: typeof filter }>(
      `query GeneralCharges($filter: GeneralChargeFilter) { generalCharges(filter:$filter) { ${generalChargeFields} } }`,
      { filter },
    )
  ).generalCharges;
}
export async function createGeneralCharge(input: {
  campusId: string;
  academicYearId: string;
  name: string;
  note?: string;
  feeHeadId: string;
  amountMinor: number;
  collectionPolicy: GeneralCharge["collectionPolicy"];
  target: GeneralCharge["target"];
  idempotencyKey: string;
}) {
  return (
    await graphqlClient<{ createGeneralCharge: GeneralCharge }, { input: typeof input }>(
      `mutation CreateGeneralCharge($input: CreateGeneralChargeInput!) { createGeneralCharge(input:$input) { ${generalChargeFields} } }`,
      { input },
    )
  ).createGeneralCharge;
}
export async function retryGeneralCharge(id: string) {
  return (
    await graphqlClient<{ retryGeneralCharge: GeneralCharge }, { id: string }>(
      `mutation RetryGeneralCharge($id: ID!) { retryGeneralCharge(id:$id) { ${generalChargeFields} } }`,
      { id },
    )
  ).retryGeneralCharge;
}
