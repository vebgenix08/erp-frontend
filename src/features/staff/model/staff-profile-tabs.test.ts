import { describe, expect, it } from "vitest";
import { isTeachingProfileTab, profileTabsFor } from "./staff-profile-tabs";

describe("employee profile tabs", () => {
  it("shows teaching responsibilities only for teaching staff", () => {
    expect(profileTabsFor("TEACHING")).toEqual([
      "SUMMARY",
      "ACADEMICS",
      "WORKLOAD",
      "MENTORING",
      "DOCUMENTS",
      "ACCESS",
      "TIMELINE",
    ]);
  });

  it("removes all academic responsibilities from non-teaching profiles", () => {
    expect(profileTabsFor("NON_TEACHING")).toEqual(["SUMMARY", "DOCUMENTS", "ACCESS", "TIMELINE"]);
    expect(profileTabsFor("NON_TEACHING").some(isTeachingProfileTab)).toBe(false);
  });
});
