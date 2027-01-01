const paymentAmountPattern = /^\d*(\.\d{0,2})?$/;

// A decimal text field must not interpret a paste like "5e3" or "0x10" as money.
export function parsePaymentAmountMinor(value: string): number | null {
  const text = value.trim();
  if (!text || !paymentAmountPattern.test(text)) return null;
  const minor = Math.round(Number(text) * 100);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function constrainPaymentAmountInput(value: string, balanceMinor: number) {
  if (!paymentAmountPattern.test(value)) return null;
  if (!value) return { value, capped: false };
  const amountMinor = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(amountMinor)) return null;
  if (amountMinor > balanceMinor) return { value: (balanceMinor / 100).toFixed(2), capped: true };
  return { value, capped: false };
}

export function isPaymentAmountAllowed(
  value: string,
  balanceMinor: number,
  fullBalanceRequired: boolean,
) {
  if (!paymentAmountPattern.test(value) || !value) return false;
  const amountMinor = Math.round(Number(value) * 100);
  return (
    Number.isSafeInteger(amountMinor) &&
    amountMinor > 0 &&
    amountMinor <= balanceMinor &&
    (!fullBalanceRequired || amountMinor === balanceMinor)
  );
}
