import { formatExamDate } from "./date-format";
const institutionTimeZone = "Asia/Kolkata";

function institutionDate(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: institutionTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function getExaminationStartAvailability(
  startDate: string,
  endDate: string,
  now = new Date(),
) {
  const today = institutionDate(now);
  if (today < startDate) {
    return { available: false, message: `Starts on ${formatExamDate(startDate)}.` };
  }
  if (today > endDate) {
    return { available: false, message: `This examination ended on ${formatExamDate(endDate)}.` };
  }
  return { available: true, message: "" };
}
