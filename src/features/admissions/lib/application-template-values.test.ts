import { describe, expect, it } from "vitest";
import { readApplicationTemplateValue } from "./application-template-values";

describe("application template system values", () => {
  const fields = [
    { key: "application.af2", label: "Date of Birth" },
    { key: "application.af3", label: "Gender" },
    { key: "application.af12", label: "Primary Contact Number" },
    { key: "application.af_address", label: "Residential Address" },
  ];

  it("reads standard application fields saved under template-generated keys", () => {
    const values = {
      "application.af2": "2015-05-14",
      "application.af3": "Female",
      "application.af12": "9000000101",
      "application.af_address": "Development verification address",
    };

    expect(
      readApplicationTemplateValue(fields, values, ["date_of_birth"], /\bdate of birth\b/),
    ).toBe("2015-05-14");
    expect(readApplicationTemplateValue(fields, values, ["gender"], /\bgender\b/)).toBe("Female");
    expect(
      readApplicationTemplateValue(fields, values, ["parent_phone"], /\bprimary contact\b/),
    ).toBe("9000000101");
    expect(readApplicationTemplateValue(fields, values, ["address"], /\baddress\b/)).toBe(
      "Development verification address",
    );
  });

  it("prefers explicit canonical aliases when both are available", () => {
    expect(
      readApplicationTemplateValue(
        fields,
        { gender: "OTHER", "application.af3": "Female" },
        ["gender"],
        /\bgender\b/,
      ),
    ).toBe("OTHER");
  });
});
