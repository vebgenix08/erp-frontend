const PAYMENT_TIME_ZONE = "Asia/Kolkata";
export type PaymentDatePreset = "ALL" | "TODAY" | "CUSTOM" | "THIS_MONTH" | "LAST_MONTH";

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

export function paymentDateRangeForPreset(
  preset: PaymentDatePreset,
  now = new Date(),
): { from: string; to: string } {
  if (preset === "ALL" || preset === "CUSTOM") return { from: "", to: "" };
  if (preset === "TODAY") {
    const today = todayForPaymentInput(now);
    return { from: today, to: today };
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PAYMENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const year = Number(values.year);
  const month = Number(values.month);
  const offset = preset === "LAST_MONTH" ? -1 : 0;
  const firstDay = new Date(Date.UTC(year, month - 1 + offset, 1));
  const lastDay = new Date(Date.UTC(year, month + offset, 0));
  return {
    from: firstDay.toISOString().slice(0, 10),
    to: lastDay.toISOString().slice(0, 10),
  };
}

export function currentPaymentTimeInput(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: PAYMENT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = Number(values.hour);
  return `${String(hour % 12 || 12).padStart(2, "0")}:${values.minute} ${hour >= 12 ? "PM" : "AM"}`;
}

export function paymentDateToIso(value: string, time = currentPaymentTimeInput()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Choose a valid payment date.");
  const timeMatch = /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i.exec(time.trim());
  if (!timeMatch) throw new Error("Enter payment time as HH:MM AM/PM.");
  const hour = (Number(timeMatch[1]) % 12) + (timeMatch[3]!.toUpperCase() === "PM" ? 12 : 0);
  const date = new Date(`${value}T${String(hour).padStart(2, "0")}:${timeMatch[2]}:00+05:30`);
  if (!Number.isFinite(date.getTime()) || todayForPaymentInput(date) !== value)
    throw new Error("Choose a valid payment date.");
  return date.toISOString();
}
