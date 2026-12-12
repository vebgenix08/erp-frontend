import { describe, expect, it } from "vitest";
import { legacyStaffFieldLabel } from "./custom-field-label";

describe("legacy staff custom field labels", () => {
  it("replaces opaque imported SF labels with neutral readable labels", () => {
    expect(legacyStaffFieldLabel("SF5 NAT")).toBe("Additional detail 5");
    expect(legacyStaffFieldLabel("SF12")).toBe("Additional detail 12");
  });

  it("leaves normal labels and unrelated keys alone", () => {
    expect(legacyStaffFieldLabel("Date of Birth")).toBeNull();
    expect(legacyStaffFieldLabel("staff_onboarding.emergency_contact")).toBeNull();
  });
});
