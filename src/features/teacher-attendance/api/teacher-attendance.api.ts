import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  AttendanceSession,
  StudentAttendanceValue,
  TeacherAttendanceWorkspace,
} from "../model/teacher-attendance.types";

const studentFields = "studentId enrollmentId studentName rollNumber status";
const sessionFields =
  "id timetableEntryId timetableVersionId campusId campusName academicYearId subjectOfferingId sectionId subjectBatchId teachingGroupId subjectName className sectionName startTime endTime state extraClassReason";
const attendanceFields = `id status version updatedAt submittedAt students{${studentFields}}`;
const correctionHistoryFields =
  "versionFrom versionTo reason correctedByEmail correctedAt changes{studentName fromStatus toStatus}";
const attendanceResponseFields = `${attendanceFields} correctionHistory{${correctionHistoryFields}}`;

export async function getTeacherAttendanceWorkspace(input: {
  date: string;
  academicYearId?: string;
  campusId?: string;
  lessonId?: string;
}) {
  const result = await graphqlClient<
    { teacherAttendanceWorkspace: TeacherAttendanceWorkspace },
    { input: typeof input }
  >(
    `query TeacherAttendanceWorkspace($input:TeacherAttendanceWorkspaceInput!){teacherAttendanceWorkspace(input:$input){date teacherId teacherName academicYear{id name} sessions{${sessionFields}} selectedSession{${sessionFields}} attendance{${attendanceResponseFields}} students{${studentFields}} canEdit canCorrect}}`,
    { input },
  );
  return result.teacherAttendanceWorkspace;
}

export async function saveTeacherAttendance(input: {
  date: string;
  academicYearId?: string;
  campusId?: string;
  lessonId: string;
  expectedVersion?: number;
  submit: boolean;
  students: Array<{ studentId: string; status: StudentAttendanceValue }>;
}) {
  const result = await graphqlClient<
    { saveTeacherAttendance: AttendanceSession },
    { input: typeof input }
  >(
    `mutation SaveTeacherAttendance($input:SaveTeacherAttendanceInput!){saveTeacherAttendance(input:$input){${attendanceFields}}}`,
    { input },
  );
  return result.saveTeacherAttendance;
}

export async function correctTeacherAttendance(input: {
  date: string;
  academicYearId?: string;
  campusId?: string;
  lessonId: string;
  expectedVersion: number;
  reason: string;
  students: Array<{
    studentId: string;
    status: Exclude<StudentAttendanceValue, "UNMARKED">;
  }>;
}) {
  const result = await graphqlClient<
    { correctTeacherAttendance: AttendanceSession },
    { input: typeof input }
  >(
    `mutation CorrectTeacherAttendance($input:CorrectTeacherAttendanceInput!){correctTeacherAttendance(input:$input){${attendanceResponseFields}}}`,
    { input },
  );
  return result.correctTeacherAttendance;
}

export async function createTeacherAttendanceSession(input: {
  date: string;
  academicYearId: string;
  campusId: string;
  subjectOfferingId: string;
  startTime: string;
  endTime: string;
  reason: string;
}) {
  const result = await graphqlClient<
    { createTeacherAttendanceSession: TeacherAttendanceWorkspace["sessions"][number] },
    { input: typeof input }
  >(
    `mutation CreateTeacherAttendanceSession($input:CreateTeacherAttendanceSessionInput!){createTeacherAttendanceSession(input:$input){${sessionFields}}}`,
    { input },
  );
  return result.createTeacherAttendanceSession;
}
