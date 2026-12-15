import type { TeacherMarksHistoryItem } from "./teacher-history.types";

export type TeacherMarksHistoryStatus = TeacherMarksHistoryItem["status"];

export function marksHistoryStatusLabel(status: TeacherMarksHistoryStatus) {
  switch (status) {
    case "CHANGES_REQUESTED":
      return "Changes requested";
    case "APPROVED":
      return "Approved";
    case "LOCKED":
      return "Locked";
    case "SUBMITTED":
      return "Submitted";
    default:
      return "Draft";
  }
}

export function marksHistoryStatusTone(status: TeacherMarksHistoryStatus) {
  switch (status) {
    case "CHANGES_REQUESTED":
      return "danger" as const;
    case "APPROVED":
    case "LOCKED":
      return "success" as const;
    case "SUBMITTED":
      return "warning" as const;
    default:
      return "neutral" as const;
  }
}
