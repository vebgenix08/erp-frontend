const paymentAmountPattern = /^\d*(\.\d{0,2})?$/;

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
