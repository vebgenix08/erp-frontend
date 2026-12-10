function academicYearKey(value: string) {
  const match = value.match(/(20\d{2})\D+(\d{2,4})/);
  return match ? `${match[1]}-${match[2]!.slice(-2)}` : value.trim().toLocaleLowerCase();
}

function academicYearLabel(value: string) {
  const match = value.match(/(20\d{2})\D+(\d{2,4})/);
  return match ? `${match[1]}-${match[2]!.slice(-2)}` : value.trim();
}

function yearVariants(value: string) {
  const match = value.match(/(20\d{2})\D+(\d{2,4})/);
  if (!match) return [value.trim()];

  const start = match[1]!;
  const end = match[2]!;
  return [...new Set([`${start}-${end}`, `${start}-${end.slice(-2)}`])].sort(
    (left, right) => right.length - left.length,
  );
}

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
  const destinationLabel = academicYearLabel(destinationAcademicYear);
  const embeddedYear = yearVariants(baseName).find((year) => baseName.includes(year));
  const sourceYear = sourceAcademicYear ?? embeddedYear;
  const isDifferentYear = Boolean(
    sourceYear && academicYearKey(sourceYear) !== academicYearKey(destinationAcademicYear),
  );
  let suggestedName = baseName;
  const sourceYearInName = sourceYear
    ? yearVariants(sourceYear).find((year) => baseName.includes(year))
    : undefined;

  if (isDifferentYear && sourceYearInName) {
    suggestedName = baseName.replaceAll(sourceYearInName, destinationLabel);
  } else if (!baseName.includes(destinationLabel)) {
    suggestedName = `${baseName} ${destinationLabel}`.trim();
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
