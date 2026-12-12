import { describe, expect, it } from "vitest";
import { isDateOfBirthStaffField } from "./staff-form-fields";

describe("isDateOfBirthStaffField", () => {
  it.each([
    { key: "dateOfBirth", label: "Date of Birth" },
    { key: "date_of_birth", label: "Birth date" },
    { key: "dob", label: "Date of birth (optional)" },
  ])("recognizes template field aliases: $key / $label", (field) => {
    expect(isDateOfBirthStaffField(field)).toBe(true);
  });

  it.each([
    { key: "birthCertificate", label: "Birth certificate" },
    { key: "dateOfBirthCertificate", label: "Date of birth certificate" },
    { key: "joiningDate", label: "Joining date" },
  ])("does not match unrelated dates: $key / $label", (field) => {
    expect(isDateOfBirthStaffField(field)).toBe(false);
  });
});
