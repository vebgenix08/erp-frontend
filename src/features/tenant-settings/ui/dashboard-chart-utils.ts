const PAYMENT_METHOD_COLORS: Record<string, string> = {
  CASH: "#10b981",
  UPI: "#6366f1",
  ONLINE: "#3b82f6",
  NET_BANKING: "#0ea5e9",
  CHEQUE: "#f59e0b",
  DEMAND_DRAFT: "#8b5cf6",
  CARD: "#ec4899",
  BANK_TRANSFER: "#14b8a6",
};

export function paymentMethodColor(method: string, fallback = "#64748b") {
  return PAYMENT_METHOD_COLORS[method.trim().replaceAll(" ", "_").toUpperCase()] ?? fallback;
}
