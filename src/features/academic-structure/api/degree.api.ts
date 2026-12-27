import { graphqlClient } from "../../../shared/api/graphql-client";

export type TermInput = {
  academicYearId: string;
  classId: string;
  startDate: string;
  endDate: string;
};
export type Term = TermInput & { id: string; semesterNumber: number; studyYear: number };
export type Batch = {
  id: string;
  admissionYear: number;
  graduationYear: number;
  durationYears: number;
  semesters: Term[];
  version: number;
};
export type Enrollment = {
  id: string;
  academicYearId: string;
  classId: string;
  sectionId?: string;
  rollNumber?: string;
  degree?: {
    batchId: string;
    batchName: string;
    semesterNumber: number;
    studyYear: number;
    entry?: string | null;
  };
  status: string;
};
export type Learner = {
  id: string;
  name: string;
  registrationNumber: string;
  enrollment: Enrollment;
};
const enrollmentFields =
  "id academicYearId classId sectionId rollNumber status degree {batchId batchName semesterNumber studyYear entry}";
export async function degreeBatches(id: string) {
  return (
    await graphqlClient<{ degreeBatches: Batch[] }, { id: string }>(
      "query DegreeBatches($id:ID!){degreeBatches(id:$id){id admissionYear graduationYear durationYears version semesters{id semesterNumber studyYear academicYearId classId startDate endDate}}}",
      { id },
      undefined,
      { bypassCache: true },
    )
  ).degreeBatches;
}
export async function saveYear(input: {
  programId: string;
  admissionYear: number;
  durationYears: number;
  version: number;
  semesters: TermInput[];
}) {
  return (
    await graphqlClient<{ saveDegreeBatch: { id: string } }, { input: typeof input }>(
      "mutation SaveDegreeBatch($input:DegreeBatchInput!){saveDegreeBatch(input:$input){id version}}",
      { input },
    )
  ).saveDegreeBatch;
}
export async function roster(
  campusId: string,
  term: Term,
  page: number,
  search: string,
  paused = false,
) {
  const filter = {
    campusId,
    academicYearId: term.academicYearId,
    classId: term.classId,
    status: paused ? "INACTIVE" : "ACTIVE",
    page,
    pageSize: 25,
    search,
  };
  return (
    await graphqlClient<
      { studentPage: { items: Learner[]; totalPages: number; total: number } },
      { filter: typeof filter }
    >(
      "query SemesterRoster($filter:StudentFilter){studentPage(filter:$filter){items{id name registrationNumber enrollment{" +
        enrollmentFields +
        "}} totalPages total}}",
      { filter },
      undefined,
      { bypassCache: true },
    )
  ).studentPage;
}
export async function history(id: string) {
  return (
    await graphqlClient<{ degreeHistory: Enrollment[] }, { id: string }>(
      "query DegreeHistory($id:ID!){degreeHistory(id:$id){" + enrollmentFields + "}}",
      { id },
      undefined,
      { bypassCache: true },
    )
  ).degreeHistory;
}
export async function place(
  student: Learner,
  campusId: string,
  batch: Batch,
  term: Term,
  sectionId: string,
  degreeAction?: string,
  reason?: string,
) {
  const input = {
    campusId,
    batchId: student.enrollment.degree?.batchId ?? batch.id,
    ...(degreeAction ? { degreeAction } : {}),
    semesterNumber: term.semesterNumber,
    expectedEnrollmentId: student.enrollment.id,
    academicYearId: term.academicYearId,
    classId: term.classId,
    ...(sectionId ? { sectionId } : {}),
    reason:
      reason?.trim() ||
      (student.enrollment.degree ? "Semester progression" : "Confirm admission batch"),
  };
  await graphqlClient<
    { changeStudentEnrollment: { id: string } },
    { id: string; input: typeof input }
  >(
    "mutation PlaceInSemester($id:ID!,$input:ChangeStudentEnrollmentInput!){changeStudentEnrollment(id:$id,input:$input){id enrollment{id degree{batchId semesterNumber}}}}",
    { input, id: student.id },
  );
}
