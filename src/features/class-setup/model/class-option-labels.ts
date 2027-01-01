import type {
  AcademicClass,
  Program,
} from "../../academic-structure/model/academic-structure.types";
import type { CampusAcademicUnit } from "../../tenant-settings/model/settings.types";

import { levelName } from "../../academic-promotions/study-level";

type ClassOptionClass = Pick<AcademicClass, "id" | "name" | "programId">;
type ClassOptionProgram = Pick<Program, "id" | "name" | "academicUnitId">;
type ClassOptionUnit = Pick<CampusAcademicUnit, "id" | "name"> &
  Partial<Pick<CampusAcademicUnit, "type">>;

const normalize = (value: string) => value.trim().toLocaleLowerCase();

function compactProgramName(name: string) {
  const parentheticalShortName = name.match(/\(([^)]+)\)\s*$/)?.[1]?.trim();
  if (parentheticalShortName) return parentheticalShortName;

  const diplomaSpecialty = name.match(/^Diploma\s+in\s+(.+)$/i)?.[1];
  if (diplomaSpecialty) {
    const initials = diplomaSpecialty
      .split(/\s+/)
      .filter((word) => !["and", "of", "in", "the", "for"].includes(word.toLocaleLowerCase()))
      .map((word) => word[0])
      .join("")
      .toLocaleUpperCase();
    return initials ? `Diploma ${initials}` : name;
  }

  return name;
}

export function buildClassOptionLabels(
  classes: ClassOptionClass[],
  programs: ClassOptionProgram[],
  units: ClassOptionUnit[],
) {
  const classNameCounts = new Map<string, number>();
  const programNameCounts = new Map<string, number>();
  const programsById = new Map(programs.map((program) => [program.id, program]));
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));

  const displayClassName = (item: ClassOptionClass) => {
    const program = programsById.get(item.programId);
    return program?.academicUnitId && unitsById.get(program.academicUnitId)?.type === "PU"
      ? (levelName("PU", item.name) ?? item.name)
      : item.name;
  };
  for (const academicClass of classes) {
    const key = normalize(displayClassName(academicClass));
    classNameCounts.set(key, (classNameCounts.get(key) ?? 0) + 1);
  }
  for (const program of programs) {
    const key = normalize(program.name);
    programNameCounts.set(key, (programNameCounts.get(key) ?? 0) + 1);
  }

  return new Map(
    classes.map((academicClass) => {
      const program = programsById.get(academicClass.programId);
      const hasDuplicateClassName =
        (classNameCounts.get(normalize(displayClassName(academicClass))) ?? 0) > 1;
      if (!hasDuplicateClassName || !program)
        return [academicClass.id, displayClassName(academicClass)];

      const hasDuplicateProgramName = (programNameCounts.get(normalize(program.name)) ?? 0) > 1;
      const unitName = program.academicUnitId
        ? unitsById.get(program.academicUnitId)?.name
        : undefined;
      const context = hasDuplicateProgramName && unitName ? `${unitName} · ` : "";
      return [
        academicClass.id,
        `${displayClassName(academicClass)} · ${context}${compactProgramName(program.name)}`,
      ];
    }),
  );
}
