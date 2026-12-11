import { describe, expect, it } from "vitest";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { campusAccessForScope, campusNameForScope } from "./campus-labels";

const northCampus = { id: "campus-north", name: "Aarohan North" } as Campus;
const southCampus = { id: "campus-south", name: "Aarohan South" } as Campus;

describe("staff campus labels", () => {
  it("shows a clear label when a campus is outside the user's current scope", () => {
    expect(campusNameForScope("campus-south", [northCampus])).toBe(
      "Outside your assigned campus access",
    );
  });

  it("summarizes visible and out-of-scope campus assignments without exposing hidden names", () => {
    expect(campusAccessForScope([northCampus.id, southCampus.id], [northCampus])).toBe(
      "Aarohan North, Additional campus assignments outside your access",
    );
  });
});
