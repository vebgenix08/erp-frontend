export type SectionFollowUpType = "ACADEMIC" | "ATTENDANCE" | "GENERAL";
export type SectionFollowUpVisibility = "CLASS_TEACHER_ONLY" | "ACADEMIC_TEAM";
export interface SectionFollowUp {
  id: string;
  studentId: string;
  followUpType: SectionFollowUpType;
  summary: string;
  nextAction?: string;
  followUpDate?: string;
  visibility: SectionFollowUpVisibility;
  status: "OPEN" | "RESOLVED";
  version: number;
  updatedAt: string;
}
export interface SectionStudent {
  mentorAssignmentId?: string | null;
  mentorEmployeeId?: string | null;
  mentorName?: string | null;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  rollNumber?: string;
  guardianName: string;
  guardianPhone?: string;
  attendanceStatusToday?: "PRESENT" | "ABSENT";
  openFollowUps: number;
}
export interface SectionTimetableEntry {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string;
}
export interface TeacherSectionWorkspaceResult {
  canAssignMentor?: boolean;
  canManageStudentLogin?: boolean;
  mentorOptions?: Array<{ employeeId: string; name: string }>;
  section: { id: string; name: string; classId: string; className: string; campusId: string };
  availableSections: Array<{ id: string; name: string; className: string; campusId: string }>;
  summary: {
    totalStudents: number;
    presentToday: number;
    absentToday: number;
    attendanceSessionsToday: number;
    openFollowUps: number;
    marksSheetsSubmitted: number;
    marksSheetsPending: number;
  };
  students: SectionStudent[];
  timetable: SectionTimetableEntry[];
  followUps: SectionFollowUp[];
}

export interface TeacherSectionExaminationWorkspaceResult {
  section: { id: string; name: string; classId: string; className: string; campusId: string };
  events: Array<{
    id: string;
    name: string;
    status: string;
    startDate: string;
    endDate: string;
    paperCount: number;
  }>;
  eventId?: string;
  papers: Array<{
    id: string;
    subjectName: string;
    examDate: string;
    maximumMarks: number;
    sheetStatus: string;
  }>;
  candidates: {
    items: Array<{
      candidateId: string;
      studentId: string;
      studentName: string;
      registrationNumber: string;
      rollNumber?: string;
      papers: Array<{
        paperId: string;
        attendanceStatus?: string;
        evaluationStatus: string;
        score?: number;
        maximumMarks: number;
      }>;
      publishedResult?: {
        percentage?: number;
        grade?: string;
        gradePointAverage?: number;
        status: string;
      };
    }>;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
