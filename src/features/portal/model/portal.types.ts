export type PortalRole = "STUDENT" | "PARENT";

export interface PortalSubjectAttendance {
  subjectName: string;
  held: number;
  attended: number;
  percentage: number;
}

export interface PortalAttendanceDay {
  startTime?: string | null;
  endTime?: string | null;
  corrected?: boolean | null;
  date: string;
  subjectName: string;
  status: "PRESENT" | "ABSENT";
}

export interface PortalAttendanceSummary {
  held: number;
  attended: number;
  absent: number;
  percentage: number | null;
  bySubject: PortalSubjectAttendance[];
  recentSessions: PortalAttendanceDay[];
}

export interface PortalTimetableEntry {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  subjectName: string;
  roomName?: string | null;
}

export interface PortalExamPaper {
  subjectName: string;
  componentName?: string | null;
  date: string;
  startTime: string;
  durationMinutes: number;
  maximumMarks: number;
}

export interface PortalExamination {
  name: string;
  mode: string;
  status: string;
  startDate: string;
  endDate: string;
  papers: PortalExamPaper[];
}

export interface PortalResultComponent {
  name: string;
  score?: number | null;
  maximumMarks: number;
  status: string;
}

export interface PortalSubjectResult {
  courseCode?: string | null;
  classesHeld?: number | null;
  classesAttended?: number | null;
  credits?: number | null;
  gradePoint?: number | null;
  subjectName: string;
  percentage?: number | null;
  grade?: string | null;
  status: string;
  components: PortalResultComponent[];
}

export interface PortalPublishedResult {
  academicYear?: string | null;
  semesterNumber?: number | null;
  className?: string | null;
  sectionName?: string | null;
  rollNumber?: string | null;
  cumulativeGradePointAverage?: number | null;
  attendanceFrom?: string | null;
  attendanceTo?: string | null;
  resultVersion?: number | null;
  gradePointAverage?: number | null;
  examinationName: string;
  publishedAt: string;
  percentage?: number | null;
  grade?: string | null;
  status: string;
  subjects: PortalSubjectResult[];
}

export interface PortalLearningResource {
  title: string;
  description?: string | null;
  subjectName: string;
  resourceType: string;
  fileId?: string | null;
  fileName?: string | null;
  externalUrl?: string | null;
  updatedAt: string;
}

export interface PortalNotice {
  date: string;
  title: string;
  message: string;
  subjectName: string;
}

export interface PortalStudentSummary {
  studySemesters?: Array<{
    semesterId: string;
    semesterNumber: number;
    studyYear: number;
    startDate: string;
    endDate: string;
  }> | null;
  currentAcademicYearId?: string | null;
  studyYears?: Array<{ id: string; name: string; studyYear: number }> | null;
  degree?: {
    batchName: string;
    semesterNumber: number;
    studyYear: number;
    startDate: string;
    endDate: string;
  } | null;
  institutionName?: string | null;
  campusAddress?: string | null;
  campusContactEmail?: string | null;
  campusContactPhone?: string | null;
  curriculum?: string | null;
  affiliationName?: string | null;
  affiliationNumber?: string | null;
  /** Used only as an opaque key for the linked portal record; never shown in the UI. */
  studentId: string;
  registrationNumber: string;
  fullName: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  guardianRelation?: string | null;
  className?: string | null;
  sectionName?: string | null;
  programName?: string | null;
  academicUnitType?: "SCHOOL" | "PU" | "DEGREE" | "DIPLOMA" | "OTHER" | null;
  academicUnitName?: string | null;
  rollNumber?: string | null;
  campusName?: string | null;
  academicYear?: string | null;
  attendance: PortalAttendanceSummary;
  timetable: PortalTimetableEntry[];
  examinations: PortalExamination[];
  results: PortalPublishedResult[];
  practice?: Array<{
    id: string;
    version: number;
    submission?: {
      status: "SUBMITTED" | "REVIEWED" | "RETURNED";
      version: number;
      submittedAt: string;
      feedback?: string | null;
      responseText?: string | null;
    } | null;
    title: string;
    instructions: string;
    subjectName: string;
    assignedDate: string;
    submissionDate?: string | null;
  }> | null;
  learningResources: PortalLearningResource[];
  notices: PortalNotice[];
}

export interface MyPortalContext {
  accountType: PortalRole;
  displayName: string;
  loginId: string;
  email?: string | null;
  profilePhotoFileId?: string | null;
  students: PortalStudentSummary[];
}

export interface PortalFeeLedger {
  studentName: string;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  orders: Array<{
    feeOrderId: string;
    orderNumber: string;
    title: string;
    academicYear?: string | null;
    totalAmount: number;
    paidAmount: number;
    transferCreditMinor?: number | null;
    balance: number;
    status: string;
    sourceType: "ANNUAL" | "GENERAL" | "TRANSFER_ADJUSTMENT";
    collectionPolicy: "FULL_ONLY" | "PARTIAL_ALLOWED";
  }>;
  payments: Array<{
    paymentId: string;
    receiptNumber: string;
    amount: number;
    method: string;
    status: string;
    paidAt: string;
    reference?: string | null;
  }>;
}

export interface PortalRazorpayOrder {
  id: string;
  gatewayOrderId: string;
  keyId: string;
  amountMinor: number;
  currency: "INR";
  studentName: string;
  description: string;
  status: "CREATED" | "PAID" | "FAILED";
}

export interface PortalReceiptFile {
  fileName: string;
  contentType: string;
  base64: string;
}
