import type { StaffCategory } from "./staff.types";

export type ProfileTab =
  | "SUMMARY"
  | "ACADEMICS"
  | "WORKLOAD"
  | "MENTORING"
  | "DOCUMENTS"
  | "ACCESS"
  | "TIMELINE";

const commonTabs: ProfileTab[] = ["SUMMARY", "DOCUMENTS", "ACCESS", "TIMELINE"];
const teachingTabs: ProfileTab[] = ["ACADEMICS", "WORKLOAD", "MENTORING"];

export function profileTabsFor(category: StaffCategory): ProfileTab[] {
  return category === "TEACHING"
    ? ["SUMMARY", ...teachingTabs, "DOCUMENTS", "ACCESS", "TIMELINE"]
    : commonTabs;
}

export function isTeachingProfileTab(tab: ProfileTab): boolean {
  return teachingTabs.includes(tab);
}
