import type { TenantTemplateField } from "../../tenant-settings/model/settings.types";

export const ENQUIRY_SOURCES = [
  "Walk-in",
  "Newspaper Ad",
  "Social Media",
  "Friend / Relative",
  "Google Search",
  "School Banner",
  "Website",
  "Referral",
] as const;

const knownEnquirySources = new Set<string>(ENQUIRY_SOURCES);

function sourceTemplateField(fields: readonly TenantTemplateField[]) {
  return fields.find(
    (field) =>
      field.key === "admission_source" || /source|hear about|referr/i.test(field.label),
  );
}

export function enquiryTemplateFieldValue(
  rawValues: unknown,
  fields: readonly TenantTemplateField[],
  labelPattern: RegExp,
  fallbackKeys: readonly string[] = [],
) {
  const values = parseEnquiryCustomFields(rawValues);
  if (!values) return undefined;

  const matchingField = fields.find(
    (field) => labelPattern.test(field.label) || labelPattern.test(field.key),
  );
  const candidates = [
    ...(matchingField ? [values[matchingField.key]] : []),
    ...fallbackKeys.map((key) => values[key]),
  ];
  return candidates.find(
    (value) =>
      (typeof value === "string" && value.trim().length > 0) ||
      typeof value === "number" ||
      typeof value === "boolean",
  );
}

export function transferEnquiryTemplateFields(
  rawValues: unknown,
  enquiryFields: readonly TenantTemplateField[],
  applicationFields: readonly TenantTemplateField[],
) {
  const values = parseEnquiryCustomFields(rawValues) ?? {};
  const transferred = { ...values };
  const applicationFieldsByLabel = new Map(
    applicationFields.map((field) => [normalizeFieldLabel(field.label), field]),
  );

  for (const field of enquiryFields) {
    const value = values[field.key];
    if (
      value === undefined ||
      value === null ||
      (typeof value === "string" && !value.trim())
    ) {
      continue;
    }

    const targetField = applicationFieldsByLabel.get(normalizeFieldLabel(field.label));
    if (targetField && targetField.key !== field.key) {
      transferred[targetField.key] = value;
    }
  }

  return transferred;
}

export function enquirySourceFromFields(
  rawValues: unknown,
  fields: readonly TenantTemplateField[] = [],
) {
  const values = parseEnquiryCustomFields(rawValues);
  if (!values) return undefined;
  const mappedField = sourceTemplateField(fields);
  const mappedValue = mappedField ? values[mappedField.key] : values.admission_source;
  if (typeof mappedValue === "string" && mappedValue.trim()) return mappedValue.trim();

  return Object.values(values).find(
    (value): value is string =>
      typeof value === "string" && knownEnquirySources.has(value.trim()),
  );
}

function parseEnquiryCustomFields(rawValues: unknown): Record<string, unknown> | undefined {
  if (typeof rawValues === "string") {
    try {
      const parsed: unknown = JSON.parse(rawValues);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : undefined;
    } catch {
      return undefined;
    }
  }

  return rawValues && typeof rawValues === "object" && !Array.isArray(rawValues)
    ? (rawValues as Record<string, unknown>)
    : undefined;
}

function normalizeFieldLabel(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}
