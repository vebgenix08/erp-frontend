import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  AcademicClass,
  ClassInput,
  ClassUpdateInput,
  Program,
  ProgramInput,
  ProgramUpdateInput,
  Section,
  SectionInput,
  SectionUpdateInput,
  Subject,
  SubjectInput,
} from "../model/academic-structure.types";
import { hasRepeatedActiveClassNames, withProgramContext } from "../model/class-options";
const programFields = "id campusId academicUnitId code name description status";
const classFields = "id campusId programId code name description status";
const sectionFields = "id campusId programId classId code name description status";
const subjectFields = "id campusId programId classId code name subjectType credits status";
const filterQuery = (campusId: string) => ({ filter: { campusId } });
export async function listPrograms(campusId: string, academicUnitId?: string) {
  const filter = { campusId, ...(academicUnitId ? { academicUnitId } : {}) };
  return (
    await graphqlClient<{ academicPrograms: Program[] }, { filter: typeof filter }>(
      `query AcademicPrograms($filter: AcademicProgramFilter) { academicPrograms(filter: $filter) { ${programFields} } }`,
      { filter },
    )
  ).academicPrograms;
}
export async function listClasses(campusId: string) {
  return (
    await graphqlClient<{ academicClasses: AcademicClass[] }, { filter: { campusId: string } }>(
      `query AcademicClasses($filter: AcademicClassFilter) { academicClasses(filter: $filter) { ${classFields} } }`,
      filterQuery(campusId),
      undefined,
      { cacheKey: `academic-classes:${campusId}`, cacheTimeMs: 60_000 },
    )
  ).academicClasses;
}
export async function listClassesWithProgramContext(campusId: string) {
  const classes = await listClasses(campusId);
  if (!hasRepeatedActiveClassNames(classes)) return classes;
  return withProgramContext(classes, await listPrograms(campusId));
}
export async function listSections(campusId: string) {
  return (
    await graphqlClient<{ academicSections: Section[] }, { filter: { campusId: string } }>(
      `query AcademicSections($filter: AcademicSectionFilter) { academicSections(filter: $filter) { ${sectionFields} } }`,
      filterQuery(campusId),
    )
  ).academicSections;
}
export async function listSubjects(campusId: string) {
  return (
    await graphqlClient<{ academicSubjects: Subject[] }, { filter: { campusId: string } }>(
      `query AcademicSubjects($filter: AcademicSubjectFilter) { academicSubjects(filter: $filter) { ${subjectFields} } }`,
      filterQuery(campusId),
    )
  ).academicSubjects;
}
export async function createProgram(input: ProgramInput) {
  return (
    await graphqlClient<{ createAcademicProgram: Program }, { input: ProgramInput }>(
      `mutation CreateAcademicProgram($input: CreateAcademicProgramInput!) { createAcademicProgram(input: $input) { ${programFields} } }`,
      { input },
    )
  ).createAcademicProgram;
}
export async function updateProgram(id: string, input: ProgramUpdateInput) {
  return (
    await graphqlClient<
      { updateAcademicProgram: Program },
      { id: string; input: ProgramUpdateInput }
    >(
      `mutation UpdateAcademicProgram($id: ID!, $input: UpdateAcademicProgramInput!) { updateAcademicProgram(id: $id, input: $input) { ${programFields} } }`,
      { id, input },
    )
  ).updateAcademicProgram;
}
export async function createClass(input: ClassInput) {
  return (
    await graphqlClient<{ createAcademicClass: AcademicClass }, { input: ClassInput }>(
      `mutation CreateAcademicClass($input: CreateAcademicClassInput!) { createAcademicClass(input: $input) { ${classFields} } }`,
      { input },
    )
  ).createAcademicClass;
}
export async function updateClass(id: string, input: ClassUpdateInput) {
  return (
    await graphqlClient<
      { updateAcademicClass: AcademicClass },
      { id: string; input: ClassUpdateInput }
    >(
      `mutation UpdateAcademicClass($id: ID!, $input: UpdateAcademicClassInput!) { updateAcademicClass(id: $id, input: $input) { ${classFields} } }`,
      { id, input },
    )
  ).updateAcademicClass;
}
export async function createSection(input: SectionInput) {
  return (
    await graphqlClient<{ createAcademicSection: Section }, { input: SectionInput }>(
      `mutation CreateAcademicSection($input: CreateAcademicSectionInput!) { createAcademicSection(input: $input) { ${sectionFields} } }`,
      { input },
    )
  ).createAcademicSection;
}
export async function updateSection(id: string, input: SectionUpdateInput) {
  return (
    await graphqlClient<
      { updateAcademicSection: Section },
      { id: string; input: SectionUpdateInput }
    >(
      `mutation UpdateAcademicSection($id: ID!, $input: UpdateAcademicSectionInput!) { updateAcademicSection(id: $id, input: $input) { ${sectionFields} } }`,
      { id, input },
    )
  ).updateAcademicSection;
}
export async function createSubject(input: SubjectInput) {
  return (
    await graphqlClient<{ createAcademicSubject: Subject }, { input: SubjectInput }>(
      `mutation CreateAcademicSubject($input: CreateAcademicSubjectInput!) { createAcademicSubject(input: $input) { ${subjectFields} } }`,
      { input },
    )
  ).createAcademicSubject;
}
