const PAYMENT_TIME_ZONE = "Asia/Kolkata";

export function todayForPaymentInput(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PAYMENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function paymentDateToIso(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Choose a valid payment date.");
  const date = new Date(`${value}T00:00:00+05:30`);
  if (!Number.isFinite(date.getTime()) || todayForPaymentInput(date) !== value)
    throw new Error("Choose a valid payment date.");
  return date.toISOString();
}
