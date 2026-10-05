export type PortalRole = "STUDENT" | "PARENT";

export interface PortalStudentSummary {
  studentId: string;
  studentRef: string;
  fullName: string;
  admissionNumber: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  campusName: string;
  avatarUrl?: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  academicYear: string;
  dob: string;
  bloodGroup: string;
  emergencyContact: string;
  parentName: string;
  parentPhone: string;
  attendancePercent: number;
  gradeAverage: string;
  feeStatus: "PAID" | "PENDING" | "OVERDUE";
  pendingFeeAmount: number;
}

export interface PortalTimetablePeriod {
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectName: string;
  room: string;
  facultyName: string;
  type: "THEORY" | "LAB" | "ACTIVITY" | "BREAK";
}

export interface DayTimetable {
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday";
  periods: PortalTimetablePeriod[];
}

export interface AttendanceDayRecord {
  date: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "HOLIDAY" | "HALF_DAY";
  remarks?: string;
}

export interface SubjectAttendanceRecord {
  subjectCode: string;
  subjectName: string;
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
}

export interface PortalAssessmentItem {
  id: string;
  title: string;
  subject: string;
  type: "QUIZ" | "WEEKLY_TEST" | "INTERNAL" | "PRACTICAL" | "SEMESTER_EXAM";
  delivery: "ONLINE" | "OFFLINE" | "EXTERNAL";
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  totalMarks: number;
  obtainedMarks?: number;
  grade?: string;
  status: "UPCOMING" | "AVAILABLE_NOW" | "SUBMITTED" | "EVALUATED" | "MISSED";
  venueOrRoom?: string;
  instructions?: string[];
  hasOnlineAttempt: boolean;
}

export interface PortalFeeItem {
  id: string;
  term: string;
  feeHead: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: "PAID" | "PARTIAL" | "OVERDUE" | "PENDING";
  receiptNumber?: string;
  paidDate?: string;
  paymentMode?: string;
}

export interface PortalNoticeItem {
  id: string;
  title: string;
  category: "ACADEMIC" | "EXAM" | "CIRCULAR" | "SPORTS" | "HOLIDAY" | "PTM";
  publishedDate: string;
  publishedBy: string;
  priority: "HIGH" | "NORMAL";
  content: string;
  attachmentName?: string;
}

export interface PortalLearningResource {
  id: string;
  subject: string;
  title: string;
  chapter: string;
  type: "PDF_NOTES" | "SYLLABUS" | "ASSIGNMENT" | "SAMPLE_PAPER";
  uploadDate: string;
  size: string;
  downloadUrl?: string;
}

export interface LeaveApplication {
  id: string;
  studentId: string;
  studentName: string;
  leaveType: "SICK" | "CASUAL" | "EMERGENCY" | "EVENT";
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  appliedDate: string;
  status: "APPROVED" | "PENDING" | "REJECTED";
  reviewedBy?: string;
  reviewComment?: string;
}
