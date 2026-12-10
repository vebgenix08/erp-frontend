import type { TeacherMarksOffering } from "../../teacher-marks/model/teacher-marks.types";

type ClassOffering = Pick<
  TeacherMarksOffering,
  "campusName" | "classId" | "className" | "programName" | "sectionName" | "subjectBatchName"
>;

export interface TeacherReportClassOption {
  value: string;
  label: string;
}

export const offeringClassKey = (offering: ClassOffering) =>
  offering.classId ?? `class:${offering.className ?? ""}`;

const distinct = (values: Array<string | undefined>) => [
  ...new Set(
    values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)),
  ),
];

export function teacherReportClassOptions(offerings: ClassOffering[]): TeacherReportClassOption[] {
  const groups = new Map<string, ClassOffering[]>();
  for (const offering of offerings) {
    if (!offering.className) continue;
    const key = offeringClassKey(offering);
    groups.set(key, [...(groups.get(key) ?? []), offering]);
  }

  const options = [...groups].map(([value, items]) => ({
    value,
    className: items[0]!.className!,
    items,
    programNames: distinct(items.map((item) => item.programName)),
    campusNames: distinct(items.map((item) => item.campusName)),
    sectionNames: distinct(items.map((item) => item.sectionName ?? item.subjectBatchName)),
  }));
  const duplicateNames = new Map<string, typeof options>();
  for (const option of options) {
    duplicateNames.set(option.className, [...(duplicateNames.get(option.className) ?? []), option]);
  }

  const labels = new Map<string, string>();
  for (const [className, sameNameOptions] of duplicateNames) {
    if (sameNameOptions.length === 1) {
      labels.set(sameNameOptions[0]!.value, className);
      continue;
    }

    const uniqueQualifier = (
      getValues: (option: (typeof options)[number]) => string[],
    ): string[] | undefined => {
      const values = sameNameOptions.map(getValues);
      if (values.some((items) => items.length !== 1)) return undefined;
      const singleValues = values.map((items) => items[0]!);
      return new Set(singleValues).size === singleValues.length ? singleValues : undefined;
    };

    const programQualifiers = uniqueQualifier((option) => option.programNames);
    const campusQualifiers = uniqueQualifier((option) => option.campusNames);
    const sectionQualifiers = uniqueQualifier((option) => option.sectionNames);
    const qualifiers = programQualifiers ?? campusQualifiers ?? sectionQualifiers;

    sameNameOptions.forEach((option, index) => {
      labels.set(
        option.value,
        `${className} · ${qualifiers?.[index] ?? `Class group ${index + 1}`}`,
      );
    });
  }

  return options.map((option) => ({ value: option.value, label: labels.get(option.value)! }));
}
