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
