import type { TenantTemplateField } from "../../tenant-settings/model/settings.types";

type TemplateFieldReference = Pick<TenantTemplateField, "key" | "label">;

function normalizeLabel(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function readApplicationTemplateValue(
  fields: TemplateFieldReference[],
  values: Record<string, unknown>,
  keys: string[],
  labelPattern: RegExp,
) {
  for (const key of keys) {
    const value = values[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }

  const field = fields.find((item) => labelPattern.test(normalizeLabel(item.label)));
  return field ? values[field.key] : undefined;
}
