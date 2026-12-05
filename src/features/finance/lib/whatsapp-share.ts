export interface FeeReminderMessageInput {
  recipientName: string;
  studentName: string;
  campusName: string;
  feeName: string;
  className: string;
  orderNumber: string;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
}

export interface PaymentReceiptMessageInput {
  recipientName: string;
  studentName: string;
  campusName: string;
  receiptNumber: string;
  amountMinor: number;
  paidDate: string;
  method: string;
}

export function normalizeWhatsAppPhone(value: string | undefined): string | null {
  if (!value) return null;
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function money(minor: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function buildFeeReminderMessage(input: FeeReminderMessageInput): string {
  return [
    `Respected ${input.recipientName},`,
    "",
    `This is a fee balance reminder for ${input.studentName}.`,
    `Fee: ${input.feeName}`,
    `Class: ${input.className}`,
    `Fee order: ${input.orderNumber}`,
    `Total: ${money(input.totalMinor)}`,
    `Paid: ${money(input.paidMinor)}`,
    `Balance due: ${money(input.balanceMinor)}`,
    "",
    `Please contact ${input.campusName} for any clarification or payment assistance.`,
    `Regards, ${input.campusName}`,
  ].join("\n");
}

export function buildPaymentReceiptMessage(input: PaymentReceiptMessageInput): string {
  return [
    `Respected ${input.recipientName},`,
    "",
    `Payment received for ${input.studentName} at ${input.campusName}.`,
    `Receipt: ${input.receiptNumber}`,
    `Amount: ${money(input.amountMinor)}`,
    `Paid on: ${input.paidDate}`,
    `Method: ${input.method}`,
    "",
    "Please keep this message for your records.",
    `Regards, ${input.campusName}`,
  ].join("\n");
}
