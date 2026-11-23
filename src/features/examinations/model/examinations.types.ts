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

export interface ExaminationPaper {
  id: string;
  subjectOfferingId: string;
  subjectName?: string | null;
  examinationSchemeId?: string | null;
  examDate: string;
  startTime: string;
  durationMinutes: number;
  maximumMarks: number;
  passingMarks: number;
}

export interface ExaminationEvent {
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
export type ExaminationPassRule = "OVERALL" | "EACH_COMPONENT";
export type ExaminationRoundingMode = "HALF_UP" | "HALF_EVEN" | "DOWN" | "UP";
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
  passRule: ExaminationPassRule;
  overallPassPercentage: number;
  decimalPlaces: number;
  roundingMode: ExaminationRoundingMode;
  components: ExaminationScheme["components"];
  gradeBands: ExaminationScheme["gradeBands"];
  approvalRoles: ExaminationApprovalRole[];
  moderationRequired: boolean;
  expectedVersion?: number;
}

export type ExaminationCandidateStatus = "ACTIVE" | "WITHDRAWN";
export type ExaminationCandidateStatusFilter = ExaminationCandidateStatus | "ALL";
export interface ExaminationCandidate {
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
  admissionNumber: string;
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
  admissionNumber: string;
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
