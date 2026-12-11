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

export interface StaffProfileTabAccess {
  canReadAcademicDetails?: boolean;
  canReadWorkload?: boolean;
}

export function profileTabsFor(
  category: StaffCategory,
  access: StaffProfileTabAccess = {},
): ProfileTab[] {
  if (category !== "TEACHING") return commonTabs;

  const tabs: ProfileTab[] = ["SUMMARY", ...teachingTabs, "DOCUMENTS", "ACCESS", "TIMELINE"];
  return tabs.filter((tab) => {
    if (tab === "ACADEMICS" || tab === "MENTORING") return access.canReadAcademicDetails !== false;
    if (tab === "WORKLOAD") return access.canReadWorkload !== false;
    return true;
  });
}

export function isTeachingProfileTab(tab: ProfileTab): boolean {
  return teachingTabs.includes(tab);
}
