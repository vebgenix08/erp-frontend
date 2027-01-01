import { graphqlClient } from "../../../shared/api/graphql-client";
import type { DegreeOption, Student } from "../model/student.types";

const fields =
  "id admissionApplicationId registrationNumber name dateOfBirth gender phone email address status createdAt updatedAt guardian { name phone relation } enrollment { id campusId academicYearId programId classId sectionId rollNumber isClassRepresentative status enrolledAt degree {batchId batchName semesterNumber studyYear} }";
export async function listStudents(filter: {
  campusId?: string;
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
  batchId?: string;
  semesterNumber?: number;
  status?: Student["status"];
  search?: string;
  limit?: number;
  offset?: number;
}) {
  return (
    await graphqlClient<{ students: Student[] }, { filter: typeof filter }>(
      `query Students($filter: StudentFilter) { students(filter:$filter) { ${fields} } }`,
      { filter },
    )
  ).students;
}
export interface StudentPage {
  degreeOptions?: DegreeOption[] | null;
  items: Student[];
  overall: {
    total: number;
    active: number;
    inactive: number;
    missingSection: number;
  };
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  sortBy: "name" | "registrationNumber" | "createdAt";
  sortDirection: "ASC" | "DESC";
}
export interface StudentPageFilter {
  campusId?: string;
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
  batchId?: string;
  semesterNumber?: number;
  status?: Student["status"];
  search?: string;
  page: number;
  pageSize: number;
  sortBy: StudentPage["sortBy"];
  sortDirection: StudentPage["sortDirection"];
}
export interface StudentLookupEntry {
  id: string;
  name: string;
  className: string;
  sectionName?: string | null;
  status: Student["status"];
}
export interface StudentLookupPage {
  items: StudentLookupEntry[];
  overall: StudentPage["overall"];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export async function listStudentLookupPage(filter: {
  campusId: string;
  academicYearId: string;
  status?: Student["status"];
  search?: string;
  page: number;
  pageSize: number;
}) {
  return (
    await graphqlClient<{ studentLookupPage: StudentLookupPage }, { filter: typeof filter }>(
      `query StudentLookupPage($filter: StudentFilter) { studentLookupPage(filter:$filter) { items { id name className sectionName status } overall { total active inactive missingSection } page pageSize total totalPages } }`,
      { filter },
      undefined,
      { cacheTimeMs: 0 },
    )
  ).studentLookupPage;
}
export async function listStudentPage(
  filter: StudentPageFilter,
  options: { bypassCache?: boolean } = {},
) {
  return (
    await graphqlClient<{ studentPage: StudentPage }, { filter: StudentPageFilter }>(
      `query StudentPage($filter: StudentFilter) { studentPage(filter:$filter) { degreeOptions {batchId batchName semesterNumber studyYear classId} items { ${fields} } overall { total active inactive missingSection } page pageSize total totalPages sortBy sortDirection } }`,
      { filter },
      undefined,
      options.bypassCache ? { cacheTimeMs: 0, bypassCache: true } : undefined,
    )
  ).studentPage;
}
export async function getStudent(id: string) {
  return (
    await graphqlClient<{ student: Student }, { id: string }>(
      `query Student($id: ID!) { student(id:$id) { ${fields} } }`,
      { id },
    )
  ).student;
}

export interface StudentAcademicProgress {
  studentId: string;
  academicYearId: string;
  attendance: {
    held: number;
    attended: number;
    absent: number;
    percentage: number | null;
    bySubject: Array<{ subjectName: string; held: number; attended: number; percentage: number }>;
    sessions: Array<{
      date: string;
      subjectName: string;
      className?: string;
      sectionName?: string;
      status: "PRESENT" | "ABSENT";
      submittedAt?: string;
    }>;
  };
  grades: Array<{
    marksSheetId: string;
    assessmentId: string;
    assessmentName: string;
    assessmentDate: string;
    subjectName: string;
    maximumMarks: number;
    status: "NOT_RECORDED" | "RECORDED" | "ABSENT";
    marks?: number;
    percentage?: number;
    gradeCode?: string;
    gradeLabel?: string;
    gradePoint?: number;
    comment?: string;
    sheetStatus: "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "LOCKED";
  }>;
}

export async function getStudentAcademicProgress(studentId: string, academicYearId?: string) {
  const result = await graphqlClient<
    { studentAcademicProgress: StudentAcademicProgress },
    { input: { studentId: string; academicYearId?: string } }
  >(
    `query StudentAcademicProgress($input:StudentAcademicProgressInput!){studentAcademicProgress(input:$input){studentId academicYearId attendance{held attended absent percentage bySubject{subjectName held attended percentage} sessions{date subjectName className sectionName status submittedAt}} grades{marksSheetId assessmentId assessmentName assessmentDate subjectName maximumMarks status marks percentage gradeCode gradeLabel gradePoint comment sheetStatus}}}`,
    { input: { studentId, ...(academicYearId ? { academicYearId } : {}) } },
  );
  return result.studentAcademicProgress;
}
export interface PortalAccount {
  id: string;
  userId: string;
  accountType: "STUDENT" | "PARENT";
  loginId: string;
  email?: string;
  displayName: string;
  studentIds: string[];
  status: "INVITED" | "ACTIVE" | "DISABLED";
  createdAt: string;
  updatedAt: string;
  passwordResetAt?: string;
}
export interface StudentPortalAccess {
  studentAccount?: PortalAccount | null;
  parentAccount?: PortalAccount | null;
}
const portalAccountFields =
  "id userId accountType loginId email displayName studentIds status createdAt updatedAt passwordResetAt";
export async function getStudentPortalAccess(id: string) {
  return (
    await graphqlClient<{ studentPortalAccess: StudentPortalAccess }, { id: string }>(
      `query StudentPortalAccess($id:ID!){studentPortalAccess(id:$id){studentAccount{${portalAccountFields}} parentAccount{${portalAccountFields}}}}`,
      { id },
    )
  ).studentPortalAccess;
}
export async function provisionPortalAccount(input: {
  studentId: string;
  accountType: "STUDENT" | "PARENT";
  email?: string;
  displayName?: string;
}) {
  return (
    await graphqlClient<
      {
        provisionPortalAccount: {
          account: PortalAccount;
          temporaryPassword?: string | null;
          created: boolean;
        };
      },
      { input: typeof input }
    >(
      `mutation ProvisionPortalAccount($input:ProvisionPortalAccountInput!){provisionPortalAccount(input:$input){account{${portalAccountFields}} temporaryPassword created}}`,
      { input },
    )
  ).provisionPortalAccount;
}
export async function resetPortalPassword(id: string) {
  return (
    await graphqlClient<
      { resetPortalPassword: { account: PortalAccount; temporaryPassword: string } },
      { id: string }
    >(
      `mutation ResetPortalPassword($id:ID!){resetPortalPassword(id:$id){account{${portalAccountFields}} temporaryPassword}}`,
      { id },
    )
  ).resetPortalPassword;
}
export interface UpdateStudentInput {
  name: string;
  dateOfBirth: string | null;
  gender: Student["gender"] | null;
  phone: string;
  email: string | null;
  address: string | null;
  guardianName: string;
  guardianPhone: string | null;
  guardianRelation: string | null;
}
export async function updateStudent(id: string, input: UpdateStudentInput) {
  const normalizedInput = {
    ...input,
    dateOfBirth: input.dateOfBirth
      ? new Date(`${input.dateOfBirth.slice(0, 10)}T00:00:00.000Z`).toISOString()
      : null,
  };
  return (
    await graphqlClient<{ updateStudent: Student }, { id: string; input: UpdateStudentInput }>(
      `mutation UpdateStudent($id: ID!, $input: UpdateStudentInput!) { updateStudent(id:$id,input:$input) { ${fields} } }`,
      { id, input: normalizedInput },
    )
  ).updateStudent;
}
export async function setClassRepresentative(input: {
  campusId: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  studentId: string;
}) {
  return (
    await graphqlClient<{ setClassRepresentative: Student }, { input: typeof input }>(
      `mutation SetClassRepresentative($input: SetClassRepresentativeInput!) { setClassRepresentative(input:$input) { ${fields} } }`,
      { input },
    )
  ).setClassRepresentative;
}
export async function getStudentByAdmissionApplicationId(id: string) {
  return (
    await graphqlClient<{ studentByAdmissionApplicationId: Student }, { id: string }>(
      `query StudentByAdmissionApplicationId($id: ID!) { studentByAdmissionApplicationId(id:$id) { ${fields} } }`,
      { id },
      undefined,
      { cacheTimeMs: 0 },
    )
  ).studentByAdmissionApplicationId;
}
export async function changeStudentEnrollment(
  id: string,
  input: {
    expectedEnrollmentId?: string;
    promotionOutcome?: "PROMOTE" | "REPEAT" | "CUSTOM";
    academicApprovalConfirmed?: boolean;
    withdraw?: boolean;
    campusId: string;
    academicYearId: string;
    classId: string;
    sectionId?: string;
    reason: string;
  },
) {
  return (
    await graphqlClient<{ changeStudentEnrollment: Student }, { id: string; input: typeof input }>(
      `mutation ChangeStudentEnrollment($id: ID!, $input: ChangeStudentEnrollmentInput!) { changeStudentEnrollment(id:$id,input:$input) { ${fields} } }`,
      { id, input },
    )
  ).changeStudentEnrollment;
}
export interface CampusTransfer {
  id: string;
  studentId: string;
  studentName: string;
  clientRequestId: string;
  registrationNumber: string;
  targetRegistrationNumber: string;
  source: {
    campusId: string;
    academicYearId: string;
    programId: string;
    classId: string;
    sectionId?: string;
    enrollmentId: string;
    rollNumber?: string;
  };
  target: {
    campusId: string;
    academicYearId: string;
    programId: string;
    classId: string;
    sectionId?: string;
    enrollmentId: string;
    rollNumber?: string;
  };
  effectiveAt: string;
  reason: string;
  note?: string;
  status: "DRAFT" | "UNDER_REVIEW" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
  registrationAction: "KEEP" | "REGENERATE";
  financeAssessment?: Record<string, unknown>;
  warning?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  history: Array<{ status: CampusTransfer["status"]; at: string; actorId: string; note?: string }>;
}
const campusTransferFields =
  "id studentId studentName clientRequestId registrationNumber targetRegistrationNumber source{campusId academicYearId programId classId sectionId enrollmentId rollNumber} target{campusId academicYearId programId classId sectionId enrollmentId rollNumber} effectiveAt reason note status registrationAction financeAssessment warning failureReason createdAt updatedAt completedAt history{status at actorId note}";
export async function listCampusTransfers(studentId: string) {
  return (
    await graphqlClient<{ campusTransfers: CampusTransfer[] }, { studentId: string }>(
      `query CampusTransfers($studentId:ID!){campusTransfers(studentId:$studentId){${campusTransferFields}}}`,
      { studentId },
    )
  ).campusTransfers;
}
export async function createCampusTransfer(input: {
  studentId: string;
  targetCampusId: string;
  academicYearId: string;
  targetClassId: string;
  targetSectionId?: string;
  effectiveAt: string;
  reason: string;
  note?: string;
  clientRequestId: string;
}) {
  return (
    await graphqlClient<{ createCampusTransfer: CampusTransfer }, { input: typeof input }>(
      `mutation CreateCampusTransfer($input:CreateCampusTransferInput!){createCampusTransfer(input:$input){${campusTransferFields}}}`,
      { input },
    )
  ).createCampusTransfer;
}
export async function listCampusTransferPage(filter: {
  search?: string;
  status?: CampusTransfer["status"];
  page: number;
  pageSize: number;
}) {
  return (
    await graphqlClient<
      {
        campusTransferPage: {
          items: CampusTransfer[];
          page: number;
          pageSize: number;
          total: number;
          totalPages: number;
        };
      },
      { filter: typeof filter }
    >(
      `query CampusTransferPage($filter:CampusTransferPageFilter){campusTransferPage(filter:$filter){items{${campusTransferFields}} page pageSize total totalPages}}`,
      { filter },
      undefined,
      { bypassCache: true },
    )
  ).campusTransferPage;
}
export async function approveCampusTransfer(id: string) {
  return (
    await graphqlClient<{ approveCampusTransfer: CampusTransfer }, { id: string }>(
      `mutation ApproveCampusTransfer($id:ID!){approveCampusTransfer(id:$id){${campusTransferFields}}}`,
      { id },
    )
  ).approveCampusTransfer;
}
export async function retryCampusTransfer(id: string) {
  return (
    await graphqlClient<{ retryCampusTransfer: CampusTransfer }, { id: string }>(
      `mutation RetryCampusTransfer($id:ID!){retryCampusTransfer(id:$id){${campusTransferFields}}}`,
      { id },
    )
  ).retryCampusTransfer;
}
export async function cancelCampusTransfer(id: string, reason: string) {
  return (
    await graphqlClient<{ cancelCampusTransfer: CampusTransfer }, { id: string; reason: string }>(
      `mutation CancelCampusTransfer($id:ID!,$reason:String!){cancelCampusTransfer(id:$id,reason:$reason){${campusTransferFields}}}`,
      { id, reason },
    )
  ).cancelCampusTransfer;
}
export interface StudentNumberingBatchResult {
  updated: number;
  skipped: number;
  students: Student[];
}
export async function generateClassRegistrationNumbers(input: {
  campusId: string;
  academicYearId: string;
  classId: string;
  clientRequestId: string;
}) {
  return (
    await graphqlClient<
      { generateClassRegistrationNumbers: StudentNumberingBatchResult },
      { input: typeof input }
    >(
      `mutation GenerateClassRegistrationNumbers($input:ClassRegistrationNumberingInput!){generateClassRegistrationNumbers(input:$input){updated skipped students{${fields}}}}`,
      { input },
    )
  ).generateClassRegistrationNumbers;
}
export async function generateSectionRollNumbers(input: {
  campusId: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  regenerate: boolean;
  clientRequestId: string;
}) {
  return (
    await graphqlClient<
      { generateSectionRollNumbers: StudentNumberingBatchResult },
      { input: typeof input }
    >(
      `mutation GenerateSectionRollNumbers($input:SectionRollNumberingInput!){generateSectionRollNumbers(input:$input){updated skipped students{${fields}}}}`,
      { input },
    )
  ).generateSectionRollNumbers;
}
export interface StudentNote {
  id: string;
  studentId: string;
  body: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
const noteFields = "id studentId body createdBy createdAt updatedAt";
export async function listStudentNotes(id: string) {
  return (
    await graphqlClient<{ studentNotes: StudentNote[] }, { id: string }>(
      `query StudentNotes($id:ID!){studentNotes(id:$id){${noteFields}}}`,
      { id },
    )
  ).studentNotes;
}
export async function createStudentNote(id: string, body: string) {
  return (
    await graphqlClient<
      { createStudentNote: StudentNote },
      { id: string; input: { body: string } }
    >(
      `mutation CreateStudentNote($id:ID!,$input:StudentNoteInput!){createStudentNote(id:$id,input:$input){${noteFields}}}`,
      { id, input: { body } },
    )
  ).createStudentNote;
}
export async function updateStudentNote(id: string, body: string) {
  return (
    await graphqlClient<
      { updateStudentNote: StudentNote },
      { id: string; input: { body: string } }
    >(
      `mutation UpdateStudentNote($id:ID!,$input:StudentNoteInput!){updateStudentNote(id:$id,input:$input){${noteFields}}}`,
      { id, input: { body } },
    )
  ).updateStudentNote;
}

export type PlacementHistory = Pick<
  Student["enrollment"],
  | "id"
  | "campusId"
  | "academicYearId"
  | "programId"
  | "degree"
  | "classId"
  | "sectionId"
  | "rollNumber"
  | "status"
  | "enrolledAt"
> & { promotionOutcome?: "PROMOTE" | "REPEAT" | "CUSTOM" | null };
export async function getEnrollmentHistory(id: string) {
  return (
    await graphqlClient<{ enrollmentHistory: PlacementHistory[] }, { id: string }>(
      "query EnrollmentHistory($id:ID!){enrollmentHistory(id:$id){id campusId academicYearId programId degree {batchId batchName semesterNumber studyYear} classId sectionId rollNumber status enrolledAt promotionOutcome}}",
      { id },
      undefined,
      { bypassCache: true },
    )
  ).enrollmentHistory;
}
export async function getCampusTransfer(id: string) {
  return (
    await graphqlClient<{ campusTransfer: CampusTransfer }, { id: string }>(
      "query CampusTransfer($id:ID!){campusTransfer(id:$id){" + campusTransferFields + "}}",
      { id },
      undefined,
      { bypassCache: true },
    )
  ).campusTransfer;
}
