const institutionTimeZone = "Asia/Kolkata";

/** Render dates in the institution's timezone and omit clock time. */
export function formatAppDate(value?: string | Date | null) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: institutionTimeZone,
  }).format(date);
}

/** Render a month from a YYYY-MM key without shifting it across timezones. */
export function formatAppMonth(value?: string | null) {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return "—";
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return "—";
  const date = new Date(Date.UTC(year, month - 1, 1));
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Render timestamps in the institution's timezone using a consistent 12-hour clock. */
export function formatAppDateTime(value?: string | Date | null) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: institutionTimeZone,
  })
    .format(date)
    .replace(/\b(am|pm)\b/i, (period) => period.toUpperCase());
}
