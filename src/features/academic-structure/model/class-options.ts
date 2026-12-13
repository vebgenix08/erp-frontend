import type { AcademicClass, Program } from "./academic-structure.types";

export interface AcademicClassOption extends AcademicClass {
  programName?: string;
  programCode?: string;
}

export function hasRepeatedActiveClassNames(classes: AcademicClass[]): boolean {
  const names = new Set<string>();
  for (const item of classes) {
    if (item.status !== "ACTIVE") continue;
    const key = item.name.trim().toLocaleLowerCase();
    if (names.has(key)) return true;
    names.add(key);
  }
  return false;
}

export function withProgramContext(
  classes: AcademicClass[],
  programs: Program[],
): AcademicClassOption[] {
  const activeNameCounts = new Map<string, number>();
  for (const item of classes) {
    if (item.status !== "ACTIVE") continue;
    const key = item.name.trim().toLocaleLowerCase();
    activeNameCounts.set(key, (activeNameCounts.get(key) ?? 0) + 1);
  }
  if (![...activeNameCounts.values()].some((count) => count > 1)) return classes;

  const programsById = new Map(programs.map((program) => [program.id, program]));
  const programsUsedByActiveClasses = new Map(
    classes
      .filter((item) => item.status === "ACTIVE")
      .map((item) => programsById.get(item.programId))
      .filter((program): program is Program => program !== undefined)
      .map((program) => [program.id, program]),
  );
  const programNameCounts = new Map<string, number>();
  for (const program of programsUsedByActiveClasses.values()) {
    const key = program.name.trim().toLocaleLowerCase();
    programNameCounts.set(key, (programNameCounts.get(key) ?? 0) + 1);
  }

  return classes.map((item) => {
    if (item.status !== "ACTIVE") return item;
    const program = programsById.get(item.programId);
    const programNameKey = program?.name.trim().toLocaleLowerCase();
    const needsProgramCode = programNameKey
      ? (programNameCounts.get(programNameKey) ?? 0) > 1
      : true;
    return {
      ...item,
      ...(program?.name ? { programName: program.name } : {}),
      ...(program?.code && needsProgramCode ? { programCode: program.code } : {}),
    };
  });
}

export function academicClassOptionLabel(item: AcademicClassOption): string {
  if (item.programName) {
    const program = item.programCode
      ? `${item.programName} (${item.programCode})`
      : item.programName;
    return `${program} · ${item.name}`;
  }
  return item.programCode ? `${item.programCode} · ${item.name}` : item.name;
}

export function academicClassLabelForId(
  classes: AcademicClassOption[],
  classId: string | undefined,
  fallback: string,
): string {
  const academicClass = classes.find((item) => item.id === classId);
  return academicClass ? academicClassOptionLabel(academicClass) : fallback;
}
