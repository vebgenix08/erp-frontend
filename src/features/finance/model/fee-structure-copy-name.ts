export function suggestFeeStructureCopyName(
  sourceName: string,
  sourceAcademicYear: string | undefined,
  destinationAcademicYear: string,
  existingNames: string[] = [],
) {
  const baseName = sourceName
    .replace(/^copy of\s+/i, "")
    .replace(/^(previous|prior) year\s+/i, "")
    .trim();
  const isDifferentYear =
    Boolean(sourceAcademicYear) && sourceAcademicYear !== destinationAcademicYear;
  let suggestedName = baseName;

  if (isDifferentYear && sourceAcademicYear && baseName.includes(sourceAcademicYear)) {
    suggestedName = baseName.replaceAll(sourceAcademicYear, destinationAcademicYear);
  } else if (!baseName.includes(destinationAcademicYear)) {
    suggestedName = `${baseName} ${destinationAcademicYear}`.trim();
  }

  if (!isDifferentYear && suggestedName === baseName) {
    suggestedName = `${baseName} - Additional`;
  }

  const existing = new Set(existingNames.map((name) => name.trim().toLocaleLowerCase()));
  let uniqueName = suggestedName;
  let suffix = 2;
  while (existing.has(uniqueName.toLocaleLowerCase())) {
    uniqueName = `${suggestedName} (${suffix})`;
    suffix += 1;
  }

  return uniqueName;
}
