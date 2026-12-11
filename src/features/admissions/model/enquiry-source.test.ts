import { describe, expect, it } from "vitest";
import type { TenantTemplateField } from "../../tenant-settings/model/settings.types";
import {
  enquirySourceFromFields,
  enquiryTemplateFieldValue,
  transferEnquiryTemplateFields,
} from "./enquiry-source";

const sourceField: TenantTemplateField = {
  key: "enquiry.enquiry.f16",
  label: "How did you hear about us?",
  type: "select",
  order: 1,
  required: false,
  visible: true,
  options: ["Walk-in", "Website"],
};

describe("enquirySourceFromFields", () => {
  it("maps the tenant's source field even when the template uses a generated key", () => {
    expect(
      enquirySourceFromFields({ [sourceField.key]: "Walk-in" }, [sourceField]),
    ).toBe("Walk-in");
  });

  it("reads legacy dynamic source values when template metadata is unavailable", () => {
    expect(enquirySourceFromFields({ "enquiry.enquiry.f16": "Referral" })).toBe("Referral");
  });

  it("reads the JSON-string customFields shape returned by AppSync", () => {
    expect(
      enquirySourceFromFields(JSON.stringify({ "enquiry.enquiry.f16": "Walk-in" })),
    ).toBe("Walk-in");
  });

  it("returns no source for unrelated field values", () => {
    expect(enquirySourceFromFields({ "enquiry.enquiry.f3": "Female" }, [sourceField])).toBe(
      undefined,
    );
  });
});

describe("enquiry template field transfer", () => {
  const enquiryFields: TenantTemplateField[] = [
    { ...sourceField, key: "enquiry.enquiry.f2", label: "Date of Birth", type: "date" },
    { ...sourceField, key: "enquiry.enquiry.f3", label: "Gender", type: "select" },
    sourceField,
  ];
  const applicationFields: TenantTemplateField[] = [
    { ...sourceField, key: "application.dateOfBirth", label: "Date of Birth", type: "date" },
    { ...sourceField, key: "application.gender", label: "Gender", type: "select" },
  ];

  it("finds canonical values by template labels when keys are generated", () => {
    const values = JSON.stringify({
      "enquiry.enquiry.f2": "2019-05-15",
      "enquiry.enquiry.f3": "Female",
    });

    expect(enquiryTemplateFieldValue(values, enquiryFields, /date\s*of\s*birth/i)).toBe(
      "2019-05-15",
    );
    expect(enquiryTemplateFieldValue(values, enquiryFields, /gender/i)).toBe("Female");
  });

  it("remaps matching enquiry values to the application template keys", () => {
    expect(
      transferEnquiryTemplateFields(
        {
          "enquiry.enquiry.f2": "2019-05-15",
          "enquiry.enquiry.f3": "Female",
          "enquiry.enquiry.f16": "Walk-in",
        },
        enquiryFields,
        applicationFields,
      ),
    ).toMatchObject({
      "application.dateOfBirth": "2019-05-15",
      "application.gender": "Female",
      "enquiry.enquiry.f16": "Walk-in",
    });
  });
});
