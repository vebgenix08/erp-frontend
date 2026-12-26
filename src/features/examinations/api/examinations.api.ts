import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  ExaminationEvent,
  ExaminationEventPage,
  ExaminationEventStatus,
  ExaminationEventType,
  ExaminationMode,
  ExaminationLogistics,
  ExaminationLogisticsWorkspace,
  ExaminationRosterWorkspace,
  ExaminationCandidate,
  ExaminationCandidateStatusFilter,
  ExaminationAttendanceWorkspace,
  ExaminationAttendanceBatchResult,
  SaveExaminationAttendanceInput,
  ExaminationMarksWorkspace,
  ExaminationMarksBatchResult,
  ExaminationMarkSheet,
  SaveExaminationMarksInput,
  ExaminationMarkQueuePage,
  ExaminationScheme,
  ExaminationSchemeStatus,
  SaveExaminationSchemeInput,
  SaveExaminationEventInput,
  ExaminationResultRun,
  ExaminationResultRunHistoryPage,
  ExaminationResultsWorkspace,
  ExaminationCorrectionCase,
  ExaminationOperationsReport,
} from "../model/examinations.types";

export async function generateExaminationOperationsReport(eventId: string) {
  const result = await graphqlClient<
    { generateExaminationOperationsReport: ExaminationOperationsReport },
    { eventId: string }
  >(
    `query GenerateExaminationOperationsReport($eventId:ID!){generateExaminationOperationsReport(eventId:$eventId){generatedAt event{id campusId academicYearId name eventType mode status startDate endDate} roster{status version candidateCount} summary{paperCount attendanceExpected attendanceRecorded attendanceMissing marksExpected marksRecorded marksMissing currentSeatingPlans seatingPlansRequired pendingApprovals resultVersion resultStatus corrections{status count}} papers{paperId subjectName examDate startTime candidateCount attendanceRecorded attendanceMissing attendanceCounts{status count} marksRecorded marksMissing markCounts{status count} markSheetStatus assignedRooms roomCapacity seatingAssigned seatingCurrent invigilators evaluators}}}`,
    { eventId },
  );
  return result.generateExaminationOperationsReport;
}

const eventFields =
  "id campusId academicYearId examinationSchemeId programIds classIds name eventType mode startDate endDate attendanceFrom attendanceTo papers{id subjectOfferingId courseCode programId classId sectionId subjectName className sectionName schemeComponentId componentName examinationSchemeId examDate startTime durationMinutes maximumMarks passingMarks} paperCount status version history{version action fromStatus toStatus reason actorId occurredAt} createdAt updatedAt";

export async function listExaminationEvents(input: {
  campusId: string;
  academicYearId: string;
  status?: ExaminationEventStatus;
  eventType?: ExaminationEventType;
  mode?: ExaminationMode;
  classId?: string;
  sectionId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { examinationEventPage: ExaminationEventPage },
    { input: typeof input }
  >(
    `query ExaminationEventPage($input:ExaminationEventPageInput!){examinationEventPage(input:$input){items{id campusId academicYearId examinationSchemeId programIds classIds name eventType mode startDate endDate paperCount status version createdAt updatedAt} page pageSize total totalPages}}`,
    { input },
    undefined,
    { cacheKey: `examination-events:${JSON.stringify(input)}`, cacheTimeMs: 15_000 },
  );
  return result.examinationEventPage;
}

export async function getExaminationEvent(
  id: string,
  bypassCache = false,
  includeLetterhead = false,
) {
  const result = await graphqlClient<
    {
      examinationEventWorkspace: {
        event: ExaminationEvent;
        issues: Array<{ code: string; message: string; paperId?: string | null }>;
        canManage: boolean;
      };
    },
    { id: string; includeLetterhead: boolean }
  >(
    `query ExaminationEventWorkspace($id:ID!,$includeLetterhead:Boolean!){examinationEventWorkspace(id:$id,includeLetterhead:$includeLetterhead){event{${eventFields} letterhead @include(if:$includeLetterhead){institutionName campusName address contactPhone contactEmail year programs{programId name unitType curriculum affiliationName affiliationNumber}}} issues{code message paperId} canManage}}`,
    { id, includeLetterhead },
    undefined,
    { bypassCache },
  );
  return result.examinationEventWorkspace;
}

export async function saveExaminationEvent(input: SaveExaminationEventInput) {
  const result = await graphqlClient<
    { saveExaminationEvent: ExaminationEvent },
    { input: SaveExaminationEventInput }
  >(
    `mutation SaveExaminationEvent($input:SaveExaminationEventInput!){saveExaminationEvent(input:$input){${eventFields}}}`,
    { input },
  );
  return result.saveExaminationEvent;
}

export async function transitionExaminationEvent(input: {
  id: string;
  action: "PLAN" | "VALIDATE" | "PUBLISH" | "START" | "COMPLETE_CONDUCT" | "CANCEL";
  reason?: string;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { transitionExaminationEvent: ExaminationEvent },
    { input: typeof input }
  >(
    `mutation TransitionExaminationEvent($input:ExaminationEventActionInput!){transitionExaminationEvent(input:$input){${eventFields}}}`,
    { input },
  );
  return result.transitionExaminationEvent;
}

const attendanceRecordFields = "id candidateId status lateMinutes note version updatedAt";

export async function getExaminationAttendance(input: {
  eventId: string;
  paperId: string;
  classId?: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { examinationAttendanceWorkspace: ExaminationAttendanceWorkspace },
    { input: typeof input }
  >(
    `query ExaminationAttendanceWorkspace($input:ExaminationAttendanceWorkspaceInput!){examinationAttendanceWorkspace(input:$input){eventId paperId eventStatus canMark candidates{items{id studentId studentName registrationNumber classId sectionId rollNumber roomCode seatLabel attendance{${attendanceRecordFields}}} page pageSize total totalPages} summary{candidateCount recordedCount pendingCount counts{status count}}}}`,
    { input },
  );
  return result.examinationAttendanceWorkspace;
}

export async function saveExaminationAttendance(input: SaveExaminationAttendanceInput) {
  const result = await graphqlClient<
    { saveExaminationAttendance: ExaminationAttendanceBatchResult },
    { input: SaveExaminationAttendanceInput }
  >(
    `mutation SaveExaminationAttendance($input:SaveExaminationAttendanceInput!){saveExaminationAttendance(input:$input){savedCount rejectedCount results{candidateId saved message attendance{${attendanceRecordFields}}}}}`,
    { input },
  );
  return result.saveExaminationAttendance;
}

const examinationMarkFields =
  "id candidateId status score note version history{version action previousStatus previousScore status score source actorId occurredAt reason} updatedAt";
const examinationMarkSheetFields =
  "id eventId paperId evaluatorEmployeeIds status version candidateCount recordedCount submittedBy submittedAt reviewedBy reviewedAt reviewReason history{version action actorId occurredAt reason}";

export async function getExaminationMarks(input: {
  eventId: string;
  paperId: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { examinationMarksWorkspace: ExaminationMarksWorkspace },
    { input: typeof input }
  >(
    `query ExaminationMarksWorkspace($input:ExaminationMarksWorkspaceInput!){examinationMarksWorkspace(input:$input){eventId paperId eventStatus paperMaximumMarks passingMarks decimalPlaces schemeComponentId canEdit canSubmit canReview candidates{items{id studentId studentName registrationNumber rollNumber attendanceStatus mark{${examinationMarkFields}}} page pageSize total totalPages} summary{candidateCount enteredCount missingCount counts{status count}} sheet{${examinationMarkSheetFields}}}}`,
    { input },
  );
  return result.examinationMarksWorkspace;
}

export async function saveExaminationMarks(input: SaveExaminationMarksInput) {
  const result = await graphqlClient<
    { saveExaminationMarks: ExaminationMarksBatchResult },
    { input: SaveExaminationMarksInput }
  >(
    `mutation SaveExaminationMarks($input:SaveExaminationMarksInput!){saveExaminationMarks(input:$input){savedCount rejectedCount results{candidateId saved message mark{${examinationMarkFields}}} sheet{${examinationMarkSheetFields}}}}`,
    { input },
  );
  return result.saveExaminationMarks;
}

export async function submitExaminationMarkSheet(input: {
  eventId: string;
  paperId: string;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { submitExaminationMarkSheet: ExaminationMarkSheet },
    { input: typeof input }
  >(
    `mutation SubmitExaminationMarkSheet($input:SubmitExaminationMarkSheetInput!){submitExaminationMarkSheet(input:$input){${examinationMarkSheetFields}}}`,
    { input },
  );
  return result.submitExaminationMarkSheet;
}

export async function reviewExaminationMarkSheet(input: {
  eventId: string;
  paperId: string;
  action: "APPROVE" | "RETURN";
  reason?: string;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { reviewExaminationMarkSheet: ExaminationMarkSheet },
    { input: typeof input }
  >(
    `mutation ReviewExaminationMarkSheet($input:ReviewExaminationMarkSheetInput!){reviewExaminationMarkSheet(input:$input){${examinationMarkSheetFields}}}`,
    { input },
  );
  return result.reviewExaminationMarkSheet;
}

export async function getExaminationEvaluatorQueue(input: { page: number; pageSize: number }) {
  const result = await graphqlClient<
    { examinationEvaluatorQueue: ExaminationMarkQueuePage },
    { input: typeof input }
  >(
    "query ExaminationEvaluatorQueue($input:ExaminationMarkQueuePageInput!){examinationEvaluatorQueue(input:$input){items{eventId paperId eventName eventStatus subjectName className sectionName examDate startTime paperMaximumMarks candidateCount enteredCount missingCount sheetStatus sheetVersion} page pageSize total totalPages}}",
    { input },
  );
  return result.examinationEvaluatorQueue;
}

export async function getExaminationMarkReviewQueue(input: { page: number; pageSize: number }) {
  const result = await graphqlClient<
    { examinationMarkReviewQueue: ExaminationMarkQueuePage },
    { input: typeof input }
  >(
    "query ExaminationMarkReviewQueue($input:ExaminationMarkQueuePageInput!){examinationMarkReviewQueue(input:$input){items{eventId paperId eventName eventStatus subjectName examDate startTime paperMaximumMarks candidateCount enteredCount missingCount sheetStatus sheetVersion} page pageSize total totalPages}}",
    { input },
  );
  return result.examinationMarkReviewQueue;
}

export async function deleteExaminationEvent(input: { id: string; expectedVersion: number }) {
  const result = await graphqlClient<{ deleteExaminationEvent: boolean }, { input: typeof input }>(
    `mutation DeleteExaminationEvent($input:DeleteExaminationEventInput!){deleteExaminationEvent(input:$input)}`,
    { input },
  );
  return result.deleteExaminationEvent;
}

const schemeFields =
  "id campusId academicYearId academicUnitId programId name scoringModel resultAggregation passRule overallPassPercentage decimalPlaces roundingMode components{id code name maximumMarks passingMarks weightagePercentage mandatory} gradeBands{id code label minimumPercentage maximumPercentage gradePoint} approvalRoles moderationRequired absentTreatment exemptTreatment status version history{version action actorId occurredAt reason} createdBy createdAt updatedBy updatedAt";

export async function listExaminationSchemes(input: {
  campusId: string;
  academicYearId: string;
  programId?: string;
  status?: ExaminationSchemeStatus;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    {
      examinationSchemePage: {
        items: ExaminationScheme[];
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
      };
    },
    { input: typeof input }
  >(
    `query ExaminationSchemePage($input:ExaminationSchemePageInput!){examinationSchemePage(input:$input){items{${schemeFields}} page pageSize total totalPages}}`,
    { input },
  );
  return result.examinationSchemePage;
}

export async function saveExaminationScheme(input: SaveExaminationSchemeInput) {
  const result = await graphqlClient<
    { saveExaminationScheme: ExaminationScheme },
    { input: SaveExaminationSchemeInput }
  >(
    `mutation SaveExaminationScheme($input:SaveExaminationSchemeInput!){saveExaminationScheme(input:$input){${schemeFields}}}`,
    { input },
  );
  return result.saveExaminationScheme;
}

export async function transitionExaminationScheme(input: {
  id: string;
  action: "ACTIVATE" | "DEACTIVATE";
  expectedVersion: number;
  reason?: string;
}) {
  const result = await graphqlClient<
    { transitionExaminationScheme: ExaminationScheme },
    { input: typeof input }
  >(
    `mutation TransitionExaminationScheme($input:ExaminationSchemeActionInput!){transitionExaminationScheme(input:$input){${schemeFields}}}`,
    { input },
  );
  return result.transitionExaminationScheme;
}

const resultRunFields =
  "id eventId campusId academicYearId resultVersion schemeId schemeVersion status candidateCount passedCount failedCount withheldCount resultHash sourceMarkVersions{paperId sheetVersion markCount} approvalRoles calculatedBy calculatedAt approvedAt publishedBy publishedAt correctionCaseId reason version createdAt updatedAt";
const correctionFields =
  "id eventId campusId candidateId studentId studentName paperId markId markSheetId requestedBy requestedAt reason status appliedMarkStatus appliedScore applicationReason decidedBy decidedAt decisionReason appliedBy appliedAt markVersionBefore markVersionAfter markSheetVersionBefore markSheetVersionAfter history{action actorId occurredAt reason} version createdAt updatedAt";

export async function getExaminationResults(
  input: {
    eventId: string;
    page: number;
    pageSize: number;
    search?: string;
    status?: "PASS" | "FAIL" | "WITHHELD";
  },
  bypassCache = false,
) {
  const result = await graphqlClient<
    { examinationResultsWorkspace: ExaminationResultsWorkspace },
    { input: typeof input }
  >(
    `query ExaminationResultsWorkspace($input:ExaminationResultsWorkspaceInput!){examinationResultsWorkspace(input:$input){eventId eventStatus run{${resultRunFields}} approvals{id eventId runId resultVersion sequence role status actorId actedAt reason version createdAt updatedAt} results{items{id eventId runId resultVersion candidateId studentId studentName registrationNumber rollNumber attendanceFrom attendanceTo programId cumulativeGradePointAverage subjects{subjectOfferingId subjectName courseCode classesHeld classesAttended credits percentage grade gradePoint status components{componentId componentCode componentName status score maximumMarks percentage passed}} percentage grade gradePointAverage status calculatedAt} page pageSize total totalPages} corrections{${correctionFields}} canCalculate canApprove canPublish canRequestCorrection}}`,
    { input },
    undefined,
    { bypassCache },
  );
  return result.examinationResultsWorkspace;
}

export async function listExaminationResultRunHistory(input: {
  eventId: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { examinationResultRunHistory: ExaminationResultRunHistoryPage },
    { input: typeof input }
  >(
    `query ExaminationResultRunHistory($input:ExaminationResultRunHistoryInput!){examinationResultRunHistory(input:$input){items{${resultRunFields}} page pageSize total totalPages}}`,
    { input },
  );
  return result.examinationResultRunHistory;
}

export async function calculateExaminationResults(input: {
  eventId: string;
  correctionCaseId?: string;
}) {
  const result = await graphqlClient<
    { calculateExaminationResults: ExaminationResultRun },
    { input: typeof input }
  >(
    `mutation CalculateExaminationResults($input:CalculateExaminationResultsInput!){calculateExaminationResults(input:$input){${resultRunFields}}}`,
    { input },
  );
  return result.calculateExaminationResults;
}

export async function approveExaminationResults(input: {
  eventId: string;
  resultVersion: number;
  expectedVersion: number;
  decision: "APPROVE" | "RETURN";
  reason?: string;
}) {
  const result = await graphqlClient<
    { approveExaminationResults: ExaminationResultRun },
    { input: typeof input }
  >(
    `mutation ApproveExaminationResults($input:ApproveExaminationResultsInput!){approveExaminationResults(input:$input){${resultRunFields}}}`,
    { input },
  );
  return result.approveExaminationResults;
}

export async function publishExaminationResults(input: {
  eventId: string;
  resultVersion: number;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { publishExaminationResults: ExaminationResultRun },
    { input: typeof input }
  >(
    `mutation PublishExaminationResults($input:ExaminationResultsActionInput!){publishExaminationResults(input:$input){${resultRunFields}}}`,
    { input },
  );
  return result.publishExaminationResults;
}

export async function openExaminationCorrection(input: {
  eventId: string;
  candidateId: string;
  paperId: string;
  reason: string;
}) {
  const result = await graphqlClient<
    { openExaminationCorrection: ExaminationCorrectionCase },
    { input: typeof input }
  >(
    `mutation OpenExaminationCorrection($input:OpenExaminationCorrectionInput!){openExaminationCorrection(input:$input){${correctionFields}}}`,
    { input },
  );
  return result.openExaminationCorrection;
}

export async function decideExaminationCorrection(input: {
  caseId: string;
  expectedVersion: number;
  decision: "APPROVE" | "REJECT";
  reason?: string;
}) {
  const result = await graphqlClient<
    { decideExaminationCorrection: ExaminationCorrectionCase },
    { input: typeof input }
  >(
    `mutation DecideExaminationCorrection($input:DecideExaminationCorrectionInput!){decideExaminationCorrection(input:$input){${correctionFields}}}`,
    { input },
  );
  return result.decideExaminationCorrection;
}

export async function applyExaminationCorrection(input: {
  caseId: string;
  expectedVersion: number;
  markVersion: number;
  status: "RECORDED" | "ABSENT" | "EXEMPT" | "WITHHELD";
  score?: number;
  reason: string;
}) {
  const result = await graphqlClient<
    { applyExaminationCorrection: ExaminationCorrectionCase },
    { input: typeof input }
  >(
    `mutation ApplyExaminationCorrection($input:ApplyExaminationCorrectionInput!){applyExaminationCorrection(input:$input){${correctionFields}}}`,
    { input },
  );
  return result.applyExaminationCorrection;
}

const rosterFields =
  "id eventId campusId academicYearId status version candidateCount frozenBy frozenAt history{version action actorId occurredAt reason} updatedAt";
const candidateFields =
  "id eventId enrollmentId studentId campusId academicYearId programId classId sectionId studentName registrationNumber rollNumber status version history{version action actorId occurredAt reason} createdAt updatedAt";

export async function getExaminationRoster(input: {
  eventId: string;
  classId?: string;
  search?: string;
  status?: ExaminationCandidateStatusFilter;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { examinationRosterWorkspace: ExaminationRosterWorkspace },
    { input: typeof input }
  >(
    `query ExaminationRosterWorkspace($input:ExaminationRosterWorkspaceInput!){examinationRosterWorkspace(input:$input){eventId roster{${rosterFields}} candidates{items{${candidateFields}} page pageSize total totalPages}}}`,
    { input },
  );
  return result.examinationRosterWorkspace;
}

export async function freezeExaminationRoster(input: {
  eventId: string;
  expectedEventVersion: number;
}) {
  const result = await graphqlClient<
    { freezeExaminationRoster: ExaminationRosterWorkspace["roster"] },
    { input: typeof input }
  >(
    `mutation FreezeExaminationRoster($input:FreezeExaminationRosterInput!){freezeExaminationRoster(input:$input){${rosterFields}}}`,
    { input },
  );
  return result.freezeExaminationRoster;
}

export async function amendExaminationRoster(input: {
  eventId: string;
  action: "ADD" | "WITHDRAW";
  candidateId?: string;
  studentId?: string;
  expectedVersion: number;
  reason: string;
}) {
  const result = await graphqlClient<
    { amendExaminationRoster: ExaminationRosterWorkspace["roster"] },
    { input: typeof input }
  >(
    `mutation AmendExaminationRoster($input:AmendExaminationRosterInput!){amendExaminationRoster(input:$input){${rosterFields}}}`,
    { input },
  );
  return result.amendExaminationRoster;
}

const logisticsFields =
  "id eventId paperId campusId roomIds invigilatorEmployeeIds evaluatorEmployeeIds version candidateCount rosterVersion seatingGeneration seatingRoomIds seatingGeneratedBy seatingGeneratedAt history{version action actorId occurredAt reason} createdBy createdAt updatedBy updatedAt";
const seatFields =
  "id eventId paperId candidateId studentId studentName registrationNumber classId sectionId rollNumber roomId roomCode roomName seatLabel createdAt";

export async function getExaminationLogistics(
  input: {
    eventId: string;
    paperId: string;
    search?: string;
    page: number;
    pageSize: number;
    includeStaff?: boolean;
    staffSearch?: string;
    staffPage?: number;
    staffPageSize?: number;
    evaluatorPage?: number;
    evaluatorPageSize?: number;
  },
  bypassCache = false,
) {
  const result = await graphqlClient<
    { examinationLogisticsWorkspace: ExaminationLogisticsWorkspace },
    { input: typeof input }
  >(
    `query ExaminationLogisticsWorkspace($input:ExaminationLogisticsWorkspaceInput!){examinationLogisticsWorkspace(input:$input){eventId paperId plan{${logisticsFields}} rooms{id code name capacity roomType} availableStaff{items{id fullName employeeCode staffCategory staffType} page pageSize total totalPages} availableEvaluators{items{id fullName employeeCode staffCategory staffType} page pageSize total totalPages} activeCandidateCount seatingCurrent seats{items{${seatFields}} page pageSize total totalPages}}}`,
    { input },
    undefined,
    { bypassCache },
  );
  return result.examinationLogisticsWorkspace;
}

export async function saveExaminationLogistics(input: {
  eventId: string;
  paperId: string;
  roomIds: string[];
  invigilatorEmployeeIds?: string[];
  evaluatorEmployeeIds?: string[];
  expectedVersion?: number;
}) {
  const result = await graphqlClient<
    { saveExaminationLogistics: ExaminationLogistics },
    { input: typeof input }
  >(
    `mutation SaveExaminationLogistics($input:SaveExaminationLogisticsInput!){saveExaminationLogistics(input:$input){${logisticsFields}}}`,
    { input },
  );
  return result.saveExaminationLogistics;
}

export type TicketCandidate = Pick<
  ExaminationCandidate,
  | "id"
  | "eventId"
  | "studentId"
  | "studentName"
  | "registrationNumber"
  | "rollNumber"
  | "classId"
  | "sectionId"
  | "programId"
  | "status"
  | "photoUrl"
  | "paperIds"
>;

export async function getAllHallTicketCandidates(eventId: string) {
  const candidates: TicketCandidate[] = [];
  let version: number | undefined;
  let count: number | undefined;
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const input = { eventId, includeHallTickets: true, status: "ACTIVE", page, pageSize: 100 };
    const { examinationRosterWorkspace: workspace } = await graphqlClient<
      {
        examinationRosterWorkspace: {
          eventId: string;
          roster?: { version: number; candidateCount: number } | null;
          candidates: { items: TicketCandidate[]; page: number; total: number; totalPages: number };
        };
      },
      { input: typeof input }
    >(
      "query HallTicketCandidates($input:ExaminationRosterWorkspaceInput!){examinationRosterWorkspace(input:$input){eventId roster{version candidateCount} candidates{items{id eventId studentId studentName registrationNumber classId sectionId rollNumber programId status photoUrl paperIds} page total totalPages}}}",
      { input },
      undefined,
      { bypassCache: true, cacheTimeMs: 0 },
    );
    const { roster, candidates: batch } = workspace;
    if (!roster) throw new Error("Freeze the candidate list before printing hall tickets.");
    if (!roster.candidateCount)
      throw new Error("There are no active candidates for this examination.");
    if (roster.candidateCount > 5000)
      throw new Error("This examination exceeds the 5,000 ticket print limit.");
    if (page === 1) {
      version = roster.version;
      count = roster.candidateCount;
      pages = batch.totalPages;
    }
    if (
      workspace.eventId !== eventId ||
      roster.version !== version ||
      roster.candidateCount !== count ||
      batch.total !== count ||
      batch.page !== page ||
      batch.totalPages !== pages ||
      pages > batch.total ||
      !batch.items.length
    )
      throw new Error("The candidate list changed. Refresh and try again.");
    candidates.push(...batch.items);
  }
  if (candidates.length !== count)
    throw new Error("Some candidates are missing. Refresh and try again.");
  return candidates;
}

export async function generateExaminationSeating(input: {
  eventId: string;
  paperId: string;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { generateExaminationSeating: ExaminationLogistics },
    { input: typeof input }
  >(
    `mutation GenerateExaminationSeating($input:GenerateExaminationSeatingInput!){generateExaminationSeating(input:$input){${logisticsFields}}}`,
    { input },
  );
  return result.generateExaminationSeating;
}
