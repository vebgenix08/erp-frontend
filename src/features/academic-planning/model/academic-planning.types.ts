export type Status = "ACTIVE" | "INACTIVE";
export interface SubjectCatalogueItem {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  description?: string;
  departmentId?: string;
  subjectDomain?: string;
  status: Status;
  version: number;
}
export interface CurriculumSubject {
  localSubjectCode?: string | null;
  id: string;
  academicUnitId: string;
  curriculumId: string;
  programId: string;
  academicLevelId: string;
  subjectCatalogueId: string;
  subjectCategory: "CORE" | "LANGUAGE" | "ELECTIVE" | "OPTIONAL" | "ACTIVITY";
  credits?: number;
  isMandatory: boolean;
  status: Status;
  version: number;
}
export interface SubjectComponent {
  id: string;
  curriculumSubjectId: string;
  componentType: string;
  baselinePeriodsPerWeek?: number;
  workloadMultiplier: number;
  preferredSessionLength: number;
  requiresConsecutivePeriods: boolean;
  status: Status;
}
export interface SubjectPlan {
  id: string;
  campusId: string;
  academicYearId: string;
  academicUnitId: string;
  curriculumId: string;
  programId: string;
  academicLevelId: string;
  curriculumSubjectId: string;
  appliesToAllSections: boolean;
  componentPlans: Array<{
    subjectComponentId: string;
    plannedPeriodsPerWeek: number;
    preferredSessionLength: number;
    isOverride: boolean;
    overrideReason?: string;
  }>;
  status: "DRAFT" | "ACTIVE" | "CLOSED";
}
export interface SectionSubjectException {
  id: string;
  academicYearId: string;
  subjectPlanId: string;
  sectionId: string;
  action: string;
  reason: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: Status;
}
export interface TeachingGroup {
  id: string;
  campusId: string;
  academicYearId: string;
  type: string;
  name: string;
  code: string;
  homeSectionId?: string;
  sourceSectionIds?: string[];
  capacity?: number;
  status: Status;
}
export interface TeachingGroupMembership {
  id: string;
  teachingGroupId: string;
  studentId: string;
  enrollmentId: string;
  membershipSource: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: string;
  reason?: string;
}
export interface SubjectBatch {
  id: string;
  campusId: string;
  academicYearId: string;
  academicUnitId: string;
  curriculumId: string;
  programId: string;
  academicLevelId: string;
  curriculumSubjectId: string;
  subjectComponentId?: string;
  name: string;
  code: string;
  batchType: "LANGUAGE" | "ELECTIVE" | "PRACTICAL" | "TUTORIAL" | "COMBINED_SECTION" | "PROJECT";
  sourceSectionIds: string[];
  capacity?: number;
  maximumStrength?: number;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: Status;
}
export interface SubjectBatchMembership {
  id: string;
  subjectBatchId: string;
  studentId: string;
  enrollmentId: string;
  membershipSource: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: string;
  reason?: string;
}
export interface SubjectChoiceGroup {
  id: string;
  campusId: string;
  academicYearId: string;
  academicUnitId: string;
  programId: string;
  academicLevelId: string;
  name: string;
  code: string;
  minimumSelections: number;
  maximumSelections: number;
  optionCurriculumSubjectIds: string[];
  status: Status;
}
export interface SubjectOffering {
  id: string;
  campusId: string;
  academicYearId: string;
  subjectPlanId: string;
  curriculumSubjectId: string;
  subjectComponentId: string;
  subjectName: string;
  targetType?: "SECTION" | "SUBJECT_BATCH";
  sectionId?: string;
  subjectBatchId?: string;
  teachingGroupId?: string;
  requiredPeriodsPerWeek: number;
  requiredConsecutiveSlots?: number;
  preferredSessionLength: number;
  readinessStatus: "INCOMPLETE" | "READY" | "BLOCKED";
  status: Status;
}
export interface ClassSetupSubjectRow {
  subjectPlanId: string;
  curriculumSubjectId: string;
  subjectName: string;
  subjectCategory: CurriculumSubject["subjectCategory"];
  isMandatory: boolean;
  periodsPerWeek: number;
  offeringCount: number;
  sectionCount: number;
  primaryTeacherIds: string[];
  components: Array<{
    subjectComponentId: string;
    componentType: string;
    periodsPerWeek: number;
    offeringCount: number;
    sectionCount: number;
    primaryTeacherIds: string[];
    status: "READY" | "NEEDS_SETUP";
  }>;
  status: "READY" | "NEEDS_SETUP";
}
export interface ClassSetupWorkspace {
  academicClass: { id: string; code?: string; name: string; programId: string; status: Status };
  sections: Array<{ id: string; code?: string; name: string; classId: string; status: Status }>;
  subjects: ClassSetupSubjectRow[];
  periodSets: PeriodSet[];
  versions: TimetableVersion[];
  currentVersion?: TimetableVersion;
  entries: TimetableEntry[];
  slots: PeriodSlot[];
  offerings: SubjectOffering[];
  assignments: TeacherAssignment[];
}
export interface AcademicResponsibility {
  id: string;
  employeeId: string;
  campusId: string;
  academicYearId: string;
  responsibilityType:
    | "CLASS_TEACHER"
    | "SECTION_INCHARGE"
    | "MENTOR"
    | "HOD"
    | "PROGRAM_COORDINATOR"
    | "TIMETABLE_COORDINATOR";
  academicUnitId?: string;
  programId?: string;
  academicLevelId?: string;
  sectionId?: string;
  effectiveFrom?: string;
  effectiveUntil?: string;
  status: string;
}
export interface ClassTimetableGenerationResult extends ClassSetupWorkspace {
  generation: {
    success: boolean;
    requiredLessons: number;
    placedLessons: number;
    remainingLessons: number;
    issues: string[];
  };
  validation?: {
    run: { id: string; status: string; hardConflictCount: number; warningCount: number };
    conflicts: Array<{ message: string; severity: string }>;
  };
}
export interface TeacherAssignment {
  id: string;
  subjectOfferingId: string;
  employeeId: string;
  assignmentRole: string;
  workloadSharePercentage?: number;
  eligibilityStatus: string;
  status: string;
}
export interface EmployeeCampusAssignment {
  id: string;
  employeeId: string;
  campusId: string;
  assignmentType: string;
  availableForTeaching: boolean;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: Status;
}
export interface TeacherEligibility {
  id: string;
  employeeId: string;
  subjectCatalogueId: string;
  qualificationReference?: string;
  proficiencyLevel?: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  status: Status;
}
export interface FacultyWorkload {
  employeeId: string;
  contactPeriods: number;
  weightedUnits: number;
  campusBreakdown: Array<{ campusId: string; contactPeriods: number; weightedUnits: number }>;
  exceedsContactLimit: boolean;
  exceedsWeightedLimit: boolean;
}
export interface Readiness {
  campusId: string;
  academicYearId: string;
  totalOfferings: number;
  readyOfferings: number;
  ready: boolean;
  issues: Array<{ subjectOfferingId: string; message: string }>;
}
export interface PeriodSet {
  id: string;
  campusId: string;
  academicYearId: string;
  name: string;
  description?: string;
  instructionType?: string;
  preferences?: Record<string, unknown>;
  applicableDays: string[];
  status: string;
}
export interface PeriodSlot {
  id: string;
  periodSetId: string;
  sequence: number;
  label: string;
  startTime: string;
  endTime: string;
  slotType: string;
  applicableDays?: string[];
}
export interface TimetableVersion {
  id: string;
  campusId: string;
  academicYearId: string;
  academicUnitId: string;
  name: string;
  versionNumber: number;
  status: string;
  scopeType: string;
  programId?: string;
  academicLevelId?: string;
  sectionId?: string;
  periodSetId: string;
}
export interface TimetableEntry {
  id: string;
  timetableVersionId: string;
  dayOfWeek: string;
  periodSlotIds: string[];
  subjectOfferingId: string;
  sectionId?: string;
  subjectBatchId?: string;
  teachingGroupId?: string;
  teachingAssignmentIds: string[];
  roomId?: string;
}
export interface TimetableGenerationResult {
  success: boolean;
  requiredLessons: number;
  placedLessons: number;
  unscheduledLessons: Array<{
    subjectOfferingId: string;
    remainingPeriods: number;
    reason: string;
  }>;
}
export interface AcademicRoom {
  id: string;
  campusId: string;
  code: string;
  name: string;
  roomType: string;
  capacity: number;
  status: Status;
}
export interface TimetableConflict {
  id: string;
  conflictType: string;
  severity: "HARD" | "SOFT";
  message: string;
  resolutionStatus: string;
}
export interface TimetableConstraint {
  id: string;
  academicYearId: string;
  timetableVersionId?: string;
  scopeType: string;
  scopeId: string;
  constraintType: string;
  severity: string;
  parameters: Record<string, unknown> | string;
  status: Status;
  version: number;
}
