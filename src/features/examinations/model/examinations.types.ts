export type ExaminationEventType = "INSTITUTION" | "BOARD" | "UNIVERSITY" | "OTHER";
export type ExaminationMode = "ON_CAMPUS" | "ONLINE" | "EXTERNAL";
export type ExaminationEventStatus =
  | "DRAFT"
  | "PLANNED"
  | "VALIDATED"
  | "PUBLISHED"
  | "IN_PROGRESS"
  | "EVALUATION_PENDING"
  | "RESULTS_APPROVED"
  | "RESULTS_PUBLISHED"
  | "CLOSED"
  | "ARCHIVED"
  | "CANCELLED";

export interface ExaminationOperationsReport {
  generatedAt: string;
  event: {
    id: string;
    campusId: string;
    academicYearId: string;
    name: string;
    eventType: ExaminationEventType;
    mode: ExaminationMode;
    status: ExaminationEventStatus;
    startDate: string;
    endDate: string;
  };
  roster: { status: string; version: number; candidateCount: number };
  summary: {
    paperCount: number;
    attendanceExpected: number;
    attendanceRecorded: number;
    attendanceMissing: number;
    marksExpected: number;
    marksRecorded: number;
    marksMissing: number;
    currentSeatingPlans: number;
    seatingPlansRequired: number;
    pendingApprovals: number;
    resultVersion: number;
    resultStatus: string;
    corrections: Array<{ status: string; count: number }>;
  };
  papers: Array<{
    paperId: string;
    subjectName: string;
    examDate: string;
    startTime: string;
    candidateCount: number;
    attendanceRecorded: number;
    attendanceMissing: number;
    attendanceCounts: Array<{ status: string; count: number }>;
    marksRecorded: number;
    marksMissing: number;
    markCounts: Array<{ status: string; count: number }>;
    markSheetStatus: string;
    assignedRooms: number;
    roomCapacity: number;
    seatingAssigned: number;
    seatingCurrent: boolean;
    invigilators: number;
    evaluators: number;
  }>;
}

export interface ExaminationLetterhead {
  institutionName?: string | null;
  campusName?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  year?: string | null;
  programs: Array<{
    programId: string;
    name: string;
    unitType?: string | null;
    curriculum?: string | null;
    affiliationName?: string | null;
    affiliationNumber?: string | null;
  }>;
}

export interface ExaminationPaper {
  courseCode?: string | null;
  componentName?: string | null;
  programId?: string | null;
  id: string;
  subjectOfferingId: string;
  classId?: string | null;
  sectionId?: string | null;
  schemeComponentId?: string | null;
  subjectName?: string | null;
  className?: string | null;
  sectionName?: string | null;
  examinationSchemeId?: string | null;
  examDate: string;
  startTime: string;
  durationMinutes: number;
  maximumMarks: number;
  passingMarks: number;
}

export interface ExaminationEvent {
  letterhead?: ExaminationLetterhead | null;
  attendanceFrom?: string | null;
  attendanceTo?: string | null;
  id: string;
  campusId: string;
  academicYearId: string;
  programIds: string[];
  classIds: string[];
  name: string;
  eventType: ExaminationEventType;
  mode: ExaminationMode;
  examinationSchemeId?: string | null;
  startDate: string;
  endDate: string;
  papers: ExaminationPaper[];
  paperCount: number;
  status: ExaminationEventStatus;
  version: number;
  history: Array<{
    version: number;
    action: string;
    fromStatus?: ExaminationEventStatus | null;
    toStatus?: ExaminationEventStatus | null;
    reason?: string | null;
    actorId: string;
    occurredAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ExaminationEventPage {
  items: ExaminationEvent[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface SaveExaminationEventInput {
  attendanceFrom?: string | null;
  attendanceTo?: string | null;
  id?: string;
  campusId: string;
  academicYearId: string;
  programIds: string[];
  classIds: string[];
  name: string;
  eventType: ExaminationEventType;
  mode: ExaminationMode;
  examinationSchemeId?: string;
  startDate: string;
  endDate: string;
  papers: Array<Omit<ExaminationPaper, "examinationSchemeId"> & { examinationSchemeId?: string }>;
  expectedVersion?: number;
}

export type ExaminationScoringModel = "MARKS" | "CREDITS" | "PASS_FAIL";
export type ExaminationResultAggregation = "EQUAL_SUBJECT" | "TOTAL_MARKS" | "CREDIT_WEIGHTED";
export type ExaminationPassRule = "OVERALL" | "EACH_COMPONENT";
export type ExaminationRoundingMode = "HALF_UP" | "HALF_EVEN" | "DOWN" | "UP";
export type ExaminationAbsentTreatment = "ZERO" | "WITHHOLD";
export type ExaminationExemptTreatment = "EXCLUDE" | "ZERO" | "WITHHOLD";
export type ExaminationSchemeStatus = "DRAFT" | "ACTIVE" | "INACTIVE";
export type ExaminationApprovalRole =
  | "PRINCIPAL"
  | "VICE_PRINCIPAL"
  | "DEAN"
  | "HOD"
  | "ACADEMIC_COORDINATOR"
  | "TENANT_ADMIN";

export interface ExaminationScheme {
  id: string;
  campusId: string;
  academicYearId: string;
  academicUnitId?: string | null;
  programId?: string | null;
  name: string;
  scoringModel: ExaminationScoringModel;
  resultAggregation: ExaminationResultAggregation;
  passRule: ExaminationPassRule;
  overallPassPercentage: number;
  decimalPlaces: number;
  roundingMode: ExaminationRoundingMode;
  components: Array<{
    id: string;
    code: string;
    name: string;
    maximumMarks: number;
    passingMarks: number;
    weightagePercentage: number;
    mandatory: boolean;
  }>;
  gradeBands: Array<{
    id: string;
    code: string;
    label: string;
    minimumPercentage: number;
    maximumPercentage: number;
    gradePoint?: number | null;
  }>;
  approvalRoles: ExaminationApprovalRole[];
  moderationRequired: boolean;
  absentTreatment: ExaminationAbsentTreatment;
  exemptTreatment: ExaminationExemptTreatment;
  status: ExaminationSchemeStatus;
  version: number;
  history: Array<{
    version: number;
    action: string;
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface SaveExaminationSchemeInput {
  id?: string;
  campusId: string;
  academicYearId: string;
  academicUnitId?: string;
  programId?: string;
  name: string;
  scoringModel: ExaminationScoringModel;
  resultAggregation: ExaminationResultAggregation;
  passRule: ExaminationPassRule;
  overallPassPercentage: number;
  decimalPlaces: number;
  roundingMode: ExaminationRoundingMode;
  components: ExaminationScheme["components"];
  gradeBands: ExaminationScheme["gradeBands"];
  approvalRoles: ExaminationApprovalRole[];
  moderationRequired: boolean;
  absentTreatment: ExaminationAbsentTreatment;
  exemptTreatment: ExaminationExemptTreatment;
  expectedVersion?: number;
}

export type ExaminationCandidateStatus = "ACTIVE" | "WITHDRAWN";
export type ExaminationCandidateStatusFilter = ExaminationCandidateStatus | "ALL";
export interface ExaminationCandidate {
  photoUrl?: string | null;
  paperIds?: string[] | null;
  id: string;
  eventId: string;
  enrollmentId: string;
  studentId: string;
  campusId: string;
  academicYearId: string;
  programId: string;
  classId: string;
  sectionId?: string | null;
  studentName: string;
  registrationNumber: string;
  rollNumber?: string | null;
  status: ExaminationCandidateStatus;
  version: number;
  history: Array<{
    version: number;
    action: string;
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}
export interface ExaminationRoster {
  id: string;
  eventId: string;
  campusId: string;
  academicYearId: string;
  status: "FROZEN" | "AMENDED";
  version: number;
  candidateCount: number;
  frozenBy: string;
  frozenAt: string;
  history: Array<{
    version: number;
    action: string;
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
  updatedAt: string;
}
export interface ExaminationCandidatePage {
  items: ExaminationCandidate[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface ExaminationRosterWorkspace {
  eventId: string;
  roster?: ExaminationRoster | null;
  candidates: ExaminationCandidatePage;
}

export interface ExaminationLogistics {
  id: string;
  eventId: string;
  paperId: string;
  campusId: string;
  roomIds: string[];
  invigilatorEmployeeIds: string[];
  evaluatorEmployeeIds: string[];
  version: number;
  candidateCount: number;
  rosterVersion?: number | null;
  seatingGeneration?: string | null;
  seatingRoomIds?: string[] | null;
  seatingGeneratedBy?: string | null;
  seatingGeneratedAt?: string | null;
  history: Array<{
    version: number;
    action: string;
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ExaminationLogisticsRoom {
  id: string;
  code: string;
  name: string;
  capacity: number;
  roomType: string;
}

export interface ExaminationStaffOption {
  id: string;
  fullName: string;
  employeeCode: string;
  staffCategory: "TEACHING" | "NON_TEACHING";
  staffType: string;
}

export interface ExaminationStaffPage {
  items: ExaminationStaffOption[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ExaminationSeat {
  id: string;
  eventId: string;
  paperId: string;
  candidateId: string;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  classId: string;
  sectionId?: string | null;
  rollNumber?: string | null;
  roomId: string;
  roomCode: string;
  roomName: string;
  seatLabel: string;
  createdAt: string;
}

export interface ExaminationSeatPage {
  items: ExaminationSeat[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ExaminationLogisticsWorkspace {
  eventId: string;
  paperId: string;
  plan?: ExaminationLogistics | null;
  rooms: ExaminationLogisticsRoom[];
  availableStaff: ExaminationStaffPage;
  availableEvaluators: ExaminationStaffPage;
  activeCandidateCount: number;
  seatingCurrent: boolean;
  seats: ExaminationSeatPage;
}

export type ExaminationAttendanceStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "EXEMPT"
  | "MALPRACTICE"
  | "INTERRUPTED";

export interface ExaminationAttendanceRecord {
  id: string;
  candidateId: string;
  status: ExaminationAttendanceStatus;
  lateMinutes?: number | null;
  note?: string | null;
  version: number;
  updatedAt: string;
}

export interface ExaminationAttendanceCandidate {
  id: string;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  classId: string;
  sectionId?: string | null;
  rollNumber?: string | null;
  roomCode?: string | null;
  seatLabel?: string | null;
  attendance?: ExaminationAttendanceRecord | null;
}

export interface ExaminationAttendanceWorkspace {
  eventId: string;
  paperId: string;
  eventStatus: ExaminationEventStatus;
  canMark: boolean;
  candidates: {
    items: ExaminationAttendanceCandidate[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  summary: {
    candidateCount: number;
    recordedCount: number;
    pendingCount: number;
    counts: Array<{ status: ExaminationAttendanceStatus; count: number }>;
  };
}

export interface SaveExaminationAttendanceInput {
  eventId: string;
  paperId: string;
  entries: Array<{
    candidateId: string;
    status: ExaminationAttendanceStatus;
    lateMinutes?: number;
    note?: string;
    correctionReason?: string;
    expectedVersion: number;
  }>;
}

export interface ExaminationAttendanceBatchResult {
  savedCount: number;
  rejectedCount: number;
  results: Array<{
    candidateId: string;
    saved: boolean;
    message?: string | null;
    attendance?: ExaminationAttendanceRecord | null;
  }>;
}

export type ExaminationMarkStatus = "RECORDED" | "ABSENT" | "EXEMPT" | "WITHHELD";
export type ExaminationMarkSheetStatus = "DRAFT" | "SUBMITTED" | "RETURNED" | "APPROVED";
export interface ExaminationMark {
  id: string;
  candidateId: string;
  status: ExaminationMarkStatus;
  score?: number | null;
  note?: string | null;
  version: number;
  history: Array<{
    version: number;
    action: string;
    previousStatus?: ExaminationMarkStatus | null;
    previousScore?: number | null;
    status: ExaminationMarkStatus;
    score?: number | null;
    source: "MANUAL" | "XLSX";
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
  updatedAt: string;
}
export interface ExaminationMarkSheet {
  id: string;
  eventId: string;
  paperId: string;
  evaluatorEmployeeIds: string[];
  status: ExaminationMarkSheetStatus;
  version: number;
  candidateCount: number;
  recordedCount: number;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewReason?: string | null;
  history: Array<{
    version: number;
    action: string;
    actorId: string;
    occurredAt: string;
    reason?: string | null;
  }>;
}
export interface ExaminationMarksWorkspace {
  eventId: string;
  paperId: string;
  eventStatus: ExaminationEventStatus;
  paperMaximumMarks: number;
  passingMarks: number;
  decimalPlaces: number;
  schemeComponentId: string;
  canEdit: boolean;
  canSubmit: boolean;
  canReview: boolean;
  candidates: {
    items: Array<{
      id: string;
      studentId: string;
      studentName: string;
      registrationNumber: string;
      rollNumber?: string | null;
      attendanceStatus: string;
      mark?: ExaminationMark | null;
    }>;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  summary: {
    candidateCount: number;
    enteredCount: number;
    missingCount: number;
    counts: Array<{ status: ExaminationMarkStatus; count: number }>;
  };
  sheet?: ExaminationMarkSheet | null;
}
export interface SaveExaminationMarksInput {
  eventId: string;
  paperId: string;
  source?: "MANUAL" | "XLSX";
  entries: Array<{
    candidateId: string;
    status: ExaminationMarkStatus;
    score?: number;
    note?: string;
    correctionReason?: string;
    expectedVersion: number;
  }>;
}
export interface ExaminationMarksBatchResult {
  savedCount: number;
  rejectedCount: number;
  results: Array<{
    candidateId: string;
    saved: boolean;
    message?: string | null;
    mark?: ExaminationMark | null;
  }>;
  sheet?: ExaminationMarkSheet | null;
}
export interface ExaminationMarkQueueItem {
  eventId: string;
  paperId: string;
  eventName: string;
  eventStatus: ExaminationEventStatus;
  subjectName: string;
  className?: string | null;
  sectionName?: string | null;
  examDate: string;
  startTime: string;
  paperMaximumMarks: number;
  candidateCount: number;
  enteredCount: number;
  missingCount: number;
  sheetStatus: ExaminationMarkSheetStatus | "NOT_STARTED";
  sheetVersion: number;
}
export interface ExaminationMarkQueuePage {
  items: ExaminationMarkQueueItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type ExaminationResultStatus = "PASS" | "FAIL" | "WITHHELD";
export type ExaminationResultRunStatus =
  | "CALCULATING"
  | "APPROVAL_PENDING"
  | "RETURNED"
  | "APPROVED"
  | "PUBLISHED"
  | "SUPERSEDED"
  | "FAILED";
export interface ExaminationResultComponent {
  componentId: string;
  componentCode: string;
  componentName: string;
  status: "SCORED" | "EXEMPT" | "WITHHELD";
  score?: number | null;
  maximumMarks: number;
  percentage?: number | null;
  passed?: boolean | null;
}
export interface ExaminationSubjectResult {
  courseCode?: string | null;
  classesHeld?: number | null;
  classesAttended?: number | null;
  subjectOfferingId: string;
  subjectName: string;
  credits?: number | null;
  components: ExaminationResultComponent[];
  percentage?: number | null;
  grade?: string | null;
  gradePoint?: number | null;
  status: ExaminationResultStatus;
}
export interface ExaminationResult {
  programId?: string | null;
  cumulativeGradePointAverage?: number | null;
  attendanceFrom?: string | null;
  attendanceTo?: string | null;
  id: string;
  eventId: string;
  runId: string;
  resultVersion: number;
  candidateId: string;
  studentId: string;
  studentName: string;
  registrationNumber: string;
  rollNumber?: string | null;
  subjects: ExaminationSubjectResult[];
  percentage?: number | null;
  grade?: string | null;
  gradePointAverage?: number | null;
  status: ExaminationResultStatus;
  calculatedAt: string;
}
export interface ExaminationApproval {
  id: string;
  eventId: string;
  runId: string;
  resultVersion: number;
  sequence: number;
  role: ExaminationApprovalRole;
  status: string;
  actorId?: string | null;
  actedAt?: string | null;
  reason?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface ExaminationResultRun {
  id: string;
  eventId: string;
  campusId: string;
  academicYearId: string;
  resultVersion: number;
  schemeId: string;
  schemeVersion: number;
  status: ExaminationResultRunStatus;
  candidateCount: number;
  passedCount: number;
  failedCount: number;
  withheldCount: number;
  resultHash: string;
  sourceMarkVersions: Array<{ paperId: string; sheetVersion: number; markCount: number }>;
  approvalRoles: ExaminationApprovalRole[];
  calculatedBy: string;
  calculatedAt: string;
  approvedAt?: string | null;
  publishedBy?: string | null;
  publishedAt?: string | null;
  correctionCaseId?: string | null;
  reason?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface ExaminationResultRunHistoryPage {
  items: ExaminationResultRun[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface ExaminationCorrectionCase {
  id: string;
  eventId: string;
  campusId: string;
  candidateId: string;
  studentId: string;
  studentName: string;
  paperId: string;
  markId: string;
  markSheetId: string;
  requestedBy: string;
  requestedAt: string;
  reason: string;
  status: "REQUESTED" | "APPROVED" | "APPLYING" | "REJECTED" | "APPLIED";
  appliedMarkStatus?: ExaminationMarkStatus | null;
  appliedScore?: number | null;
  applicationReason?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  decisionReason?: string | null;
  appliedBy?: string | null;
  appliedAt?: string | null;
  markVersionBefore?: number | null;
  markVersionAfter?: number | null;
  markSheetVersionBefore: number;
  markSheetVersionAfter?: number | null;
  history: Array<{ action: string; actorId: string; occurredAt: string; reason?: string | null }>;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface ExaminationResultsWorkspace {
  eventId: string;
  eventStatus: ExaminationEventStatus;
  run?: ExaminationResultRun | null;
  approvals: ExaminationApproval[];
  results: {
    items: ExaminationResult[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  corrections: ExaminationCorrectionCase[];
  canCalculate: boolean;
  canApprove: boolean;
  canPublish: boolean;
  canRequestCorrection: boolean;
}
