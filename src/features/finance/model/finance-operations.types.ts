export type FeeOrderStatus = "OPEN" | "PARTIALLY_PAID" | "PAID" | "CLOSED" | "CANCELLED";
export interface FeeOrderCharge {
  id: string;
  feeHeadId: string;
  feeHeadCode: string;
  label: string;
  refundable: boolean;
  sequence: number;
  amountMinor: number;
  paidMinor: number;
  balanceMinor: number;
  creditMinor?: number;
}
export interface FeeOrder {
  id: string;
  orderNumber: string;
  sourceType: "ANNUAL" | "GENERAL" | "TRANSFER_ADJUSTMENT";
  sourceId: string;
  note?: string;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  enrollmentId: string;
  campusId: string;
  academicYearId: string;
  programId: string;
  classId: string;
  sectionId?: string;
  structureCode: string;
  structureName: string;
  scheduleCode: string;
  scheduleName: string;
  collectionPolicy: "FULL_ONLY" | "PARTIAL_ALLOWED";
  currency: "INR";
  charges: FeeOrderCharge[];
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  transferId?: string;
  transferCreditMinor?: number;
  residualTransferCreditMinor?: number;
  closedBalanceMinor?: number;
  closureReason?: "CAMPUS_TRANSFER";
  closedAt?: string;
  status: FeeOrderStatus;
  createdAt: string;
  updatedAt: string;
}
export interface GeneralCharge {
  id: string;
  campusId: string;
  academicYearId: string;
  name: string;
  note?: string;
  feeHeadId: string;
  feeHeadCode: string;
  amountMinor: number;
  collectionPolicy: "FULL_ONLY" | "PARTIAL_ALLOWED";
  target: { type: "STUDENT" | "CLASS" | "SECTION"; ids: string[] };
  status: "ASSIGNING" | "ASSIGNED" | "FAILED";
  assignedCount: number;
  failureReason?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
export type PaymentMethod = "CASH" | "CARD" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "ONLINE";
export interface RazorpayGatewayConfig {
  enabled: boolean;
  mode: "TEST" | "LIVE";
  minimumAnnualInstallmentMinor: number;
  keyIdLast4?: string;
  credentialsConfigured: boolean;
  connectionVerified: boolean;
  webhookPath: string;
  updatedBy?: string;
  updatedAt?: string;
}
export interface RazorpayCheckoutOrder {
  id: string;
  gatewayOrderId: string;
  keyId: string;
  amountMinor: number;
  currency: "INR";
  studentName: string;
  description: string;
  status: "CREATED" | "PAID" | "FAILED" | "REVIEW_REQUIRED";
}
export interface RazorpayPaymentAttempt {
  id: string;
  internalOrderId: string;
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  studentId: string;
  studentName: string;
  campusId: string;
  academicYearId: string;
  amountMinor: number;
  currency: "INR";
  status: "ORDER_CREATED" | "FAILED" | "CANCELLED" | "CAPTURED" | "CAPTURED_REVIEW_REQUIRED";
  source: "ORDER" | "CHECKOUT" | "VERIFICATION" | "WEBHOOK" | "RECONCILIATION";
  paymentMethod?: string;
  errorCode?: string;
  errorDescription?: string;
  errorSource?: string;
  errorStep?: string;
  errorReason?: string;
  actorId: string;
  occurredAt: string;
}
export type FinancePaymentStatus = "SUCCESS" | "PARTIALLY_REFUNDED" | "VOIDED" | "REFUNDED";
export interface PaymentChargeAllocation {
  chargeId: string;
  feeHeadId: string;
  label: string;
  amountMinor: number;
}
export interface FinancePayment {
  id: string;
  campusId: string;
  academicYearId: string;
  studentId: string;
  studentName: string;
  receiptNumber: string;
  amountMinor: number;
  reversedMinor: number;
  currency: "INR";
  method: PaymentMethod;
  reference?: string;
  note?: string;
  status: FinancePaymentStatus;
  allocations: Array<{
    feeOrderId: string;
    label: string;
    amountMinor: number;
    chargeAllocations: PaymentChargeAllocation[];
  }>;
  paidAt: string;
  createdAt: string;
  classSection?: string;
  collectedByName?: string;
}
export interface FinanceReceipt {
  receiptNumber: string;
  paymentId: string;
  status: FinancePayment["status"];
  student: { id: string; name: string; admissionNumber?: string };
  campusId: string;
  academicYearId: string;
  currency: "INR";
  amountMinor: number;
  method: PaymentMethod;
  gatewayTransactionId?: string;
  reference?: string;
  note?: string;
  allocations: Array<{
    feeOrderId: string;
    label: string;
    amountMinor: number;
    chargeAllocations: PaymentChargeAllocation[];
  }>;
  paidAt: string;
  issuedAt: string;
  collectedBy: string;
  fileName: string;
  documentHtml: string;
  templateData: string | FinanceReceiptTemplateData;
  paperSize: FinanceReceiptTemplate["paperSize"];
}
export interface FinanceReceiptTemplateData {
  institution: {
    trust?: string;
    name: string;
    campusName: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    affiliation: string;
    logoUrl?: string;
  };
  receipt: {
    titleBanner?: string;
    number: string;
    date: string;
    mode: string;
    reference: string;
    gatewayTransactionId?: string;
    collectedBy: string;
  };
  student: {
    name: string;
    admissionNumber?: string;
    dateOfBirth?: string;
    registrationNumber: string;
    className: string;
    sectionName: string;
    academicYear: string;
    campusName: string;
  };
  payment?: {
    bankOrUpi?: string;
    receivedBy?: string;
    reference?: string;
    gatewayTransactionId?: string;
    referenceLabel?: string;
    note?: string;
  };
  feeItems: Array<{
    slNo: number;
    feeHead: string;
    feeOrderNo: string;
    totalAmount: number;
    previousPaid: number;
    paidNow: number;
    balance: number;
  }>;
  summary: {
    totalOrderAmount: number;
    totalPaidBefore: number;
    paidNow: number;
    balanceAmount: number;
    amountInWords: string;
  };
  footerNote?: string;
  signatureLabel?: string;
  accentColor?: string;
}
export interface FinanceReceiptTemplate {
  id: string;
  title: string;
  headerText?: string;
  footerText?: string;
  signatureLabel: string;
  paperSize: "A4" | "A5" | "THERMAL_80MM";
  accentColor: string;
  showInstitutionLogo: boolean;
  showInstitutionAddress: boolean;
  showPaymentMethod: boolean;
  showPaymentReference: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}
export interface FinanceDashboard {
  campusId: string;
  academicYearId: string;
  totalAssignedMinor: number;
  closedBalanceMinor?: number | null;
  transferCreditMinor?: number | null;
  grossCollectedMinor: number;
  reversedMinor: number;
  collectedMinor: number;
  outstandingMinor: number;
  collectedTodayMinor: number;
  openOrders: number;
  paidOrders: number;
  paymentCount: number;
  adjustmentCount: number;
  generatedAt: string;
}
export interface FinancePaymentAdjustment {
  id: string;
  adjustmentNumber: string;
  paymentId: string;
  receiptNumber: string;
  studentId: string;
  campusId: string;
  academicYearId: string;
  type: "VOID" | "REFUND";
  amountMinor: number;
  reason: string;
  allocations: Array<{
    feeOrderId: string;
    chargeId: string;
    feeHeadId: string;
    label: string;
    amountMinor: number;
  }>;
  createdBy: string;
  createdAt: string;
}
export interface FeeOrderRecovery {
  id: string;
  eventId: string;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  campusId: string;
  academicYearId: string;
  status: "PENDING" | "RESOLVED";
  attempts: number;
  lastError: string;
  lastAttemptAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  createdAt: string;
  updatedAt: string;
}
