const dateOfBirthTokens = new Set(["dateofbirth", "birthdate", "dob"]);

function normalizeTemplateFieldName(value: string) {
  return value
    .toLowerCase()
    .replace(/\s*\(optional\)\s*/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function isDateOfBirthStaffField(field: { key: string; label: string }) {
  return (
    dateOfBirthTokens.has(normalizeTemplateFieldName(field.key)) ||
    dateOfBirthTokens.has(normalizeTemplateFieldName(field.label))
  );
}
