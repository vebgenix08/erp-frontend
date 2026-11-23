import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  ExaminationEvent,
  ExaminationEventPage,
  ExaminationEventStatus,
  ExaminationLogistics,
  ExaminationLogisticsWorkspace,
  ExaminationRosterWorkspace,
  ExaminationCandidateStatusFilter,
  ExaminationScheme,
  ExaminationSchemeStatus,
  SaveExaminationSchemeInput,
  SaveExaminationEventInput,
} from "../model/examinations.types";

const eventFields =
  "id campusId academicYearId examinationSchemeId programIds classIds name eventType mode startDate endDate papers{id subjectOfferingId subjectName examinationSchemeId examDate startTime durationMinutes maximumMarks passingMarks} paperCount status version history{version action fromStatus toStatus reason actorId occurredAt} createdAt updatedAt";

export async function listExaminationEvents(input: {
  campusId: string;
  academicYearId: string;
  status?: ExaminationEventStatus;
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

export async function getExaminationEvent(id: string) {
  const result = await graphqlClient<
    {
      examinationEventWorkspace: {
        event: ExaminationEvent;
        issues: Array<{ code: string; message: string }>;
        canManage: boolean;
      };
    },
    { id: string }
  >(
    `query ExaminationEventWorkspace($id:ID!){examinationEventWorkspace(id:$id){event{${eventFields}} issues{code message paperId} canManage}}`,
    { id },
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
  action: "PLAN" | "VALIDATE" | "PUBLISH" | "START" | "CANCEL";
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

export async function deleteExaminationEvent(input: { id: string; expectedVersion: number }) {
  const result = await graphqlClient<{ deleteExaminationEvent: boolean }, { input: typeof input }>(
    `mutation DeleteExaminationEvent($input:DeleteExaminationEventInput!){deleteExaminationEvent(input:$input)}`,
    { input },
  );
  return result.deleteExaminationEvent;
}

const schemeFields =
  "id campusId academicYearId academicUnitId programId name scoringModel passRule overallPassPercentage decimalPlaces roundingMode components{id code name maximumMarks passingMarks weightagePercentage mandatory} gradeBands{id code label minimumPercentage maximumPercentage gradePoint} approvalRoles moderationRequired status version history{version action actorId occurredAt reason} createdBy createdAt updatedBy updatedAt";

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

const rosterFields =
  "id eventId campusId academicYearId status version candidateCount frozenBy frozenAt history{version action actorId occurredAt reason} updatedAt";
const candidateFields =
  "id eventId enrollmentId studentId campusId academicYearId programId classId sectionId studentName admissionNumber registrationNumber rollNumber status version history{version action actorId occurredAt reason} createdAt updatedAt";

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
  "id eventId paperId candidateId studentId studentName admissionNumber registrationNumber classId sectionId rollNumber roomId roomCode roomName seatLabel createdAt";

export async function getExaminationLogistics(input: {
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
}) {
  const result = await graphqlClient<
    { examinationLogisticsWorkspace: ExaminationLogisticsWorkspace },
    { input: typeof input }
  >(
    `query ExaminationLogisticsWorkspace($input:ExaminationLogisticsWorkspaceInput!){examinationLogisticsWorkspace(input:$input){eventId paperId plan{${logisticsFields}} rooms{id code name capacity roomType} availableStaff{items{id fullName employeeCode staffCategory staffType} page pageSize total totalPages} availableEvaluators{items{id fullName employeeCode staffCategory staffType} page pageSize total totalPages} activeCandidateCount seatingCurrent seats{items{${seatFields}} page pageSize total totalPages}}}`,
    { input },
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

export async function getAllCurrentExaminationSeats(eventId: string, paperId: string) {
  const first = await getExaminationLogistics({
    eventId,
    paperId,
    page: 1,
    pageSize: 100,
    includeStaff: false,
  });
  if (!first.seatingCurrent || !first.plan?.seatingGeneration)
    throw new Error("Generate a current seating plan before printing hall tickets.");
  if (first.seats.total > 5000)
    throw new Error(
      "Print hall tickets in smaller event groups when there are more than 5,000 candidates.",
    );
  const generation = first.plan.seatingGeneration;
  const seats = [...first.seats.items];
  for (let page = 2; page <= first.seats.totalPages; page += 1) {
    const next = await getExaminationLogistics({
      eventId,
      paperId,
      page,
      pageSize: 100,
      includeStaff: false,
    });
    if (
      !next.seatingCurrent ||
      next.plan?.seatingGeneration !== generation ||
      next.seats.total !== first.seats.total
    )
      throw new Error("Seating changed while hall tickets were loading. Refresh and try again.");
    seats.push(...next.seats.items);
  }
  if (seats.length !== first.seats.total)
    throw new Error("Not all hall tickets could be loaded. Refresh and try again.");
  return seats;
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
