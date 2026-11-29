import { formatAppDateTime } from "../../../shared/lib/date-format";

const examDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

export const formatExamDateTime = (value: string | Date) => formatAppDateTime(value);

export function formatExamDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;

  const [, yearPart, monthPart, dayPart] = match;
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return value;
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return value;
  }
  const parts = Object.fromEntries(
    examDateFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}`;
}

export function formatExamDateRange(startDate: string, endDate: string) {
  const start = formatExamDate(startDate);
  const end = formatExamDate(endDate);
  return startDate === endDate || start === end ? start : `${start} – ${end}`;
}
