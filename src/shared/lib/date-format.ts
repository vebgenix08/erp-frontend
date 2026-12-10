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
