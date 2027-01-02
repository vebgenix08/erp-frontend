import { formatAppDate } from "../../../shared/lib/date-format";
import type { PortalAttendanceDay } from "./portal.types";

export function attendanceStamp(item: PortalAttendanceDay) {
  const time = item.startTime
    ? portalTime(item.startTime) + (item.endTime ? " – " + portalTime(item.endTime) : "")
    : "";
  return [formatAppDate(item.date), time, item.corrected ? "Corrected" : ""]
    .filter(Boolean)
    .join(" · ");
}

export function formatPortalYear(year?: string | null) {
  return year?.replace(/^academic year\s*/i, "").replace(/(\d{4})\s*[-–]\s*\d{2}(\d{2})/, "$1–$2");
}
export function portalTime(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}
export function readableStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}

export function portalInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
