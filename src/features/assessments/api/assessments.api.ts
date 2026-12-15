import { graphqlClient } from "../../../shared/api/graphql-client";
import type {
  AssessmentDefinition,
  AssessmentDefinitionStatus,
  AssessmentDeliveryMode,
  AssessmentKind,
  SaveAssessmentDefinitionInput,
} from "../model/assessment.types";

const fields =
  "id campusId academicYearId classId subjectOfferingId name assessmentKind assessmentDate attendanceWindowStart attendanceWindowEnd maximumMarks passMarks weightage decimalPlaces deliveryMode scoringMode commentsEnabled moderationRequired gradeScale{code label minimumPercentage maximumPercentage gradePoint} rubricCriteria{id name description maximumMarks} sequence status version createdBy createdAt updatedBy updatedAt";

export async function listAssessmentDefinitions(input: {
  academicYearId: string;
  campusId?: string;
  classId?: string;
}) {
  const result = await graphqlClient<
    { assessmentDefinitions: AssessmentDefinition[] },
    { input: typeof input }
  >(
    `query AssessmentDefinitions($input:AssessmentDefinitionFilterInput!){assessmentDefinitions(input:$input){${fields}}}`,
    { input },
    undefined,
    {
      cacheKey: `assessment-definitions:${JSON.stringify(input)}`,
      cacheTimeMs: 60_000,
    },
  );
  return result.assessmentDefinitions;
}

export interface AssessmentDefinitionPage {
  items: AssessmentDefinition[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export async function listAssessmentDefinitionPage(input: {
  academicYearId: string;
  campusId?: string;
  classId?: string;
  status?: AssessmentDefinitionStatus;
  assessmentKind?: AssessmentKind;
  deliveryMode?: AssessmentDeliveryMode;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const result = await graphqlClient<
    { assessmentDefinitionPage: AssessmentDefinitionPage },
    { input: typeof input }
  >(
    `query AssessmentDefinitionPage($input:AssessmentDefinitionPageInput!){assessmentDefinitionPage(input:$input){items{${fields}} page pageSize total totalPages}}`,
    { input },
    undefined,
    {
      cacheKey: `assessment-definition-page:${JSON.stringify(input)}`,
      cacheTimeMs: 60_000,
    },
  );
  return result.assessmentDefinitionPage;
}

export async function saveAssessmentDefinition(input: SaveAssessmentDefinitionInput) {
  const result = await graphqlClient<
    { saveAssessmentDefinition: AssessmentDefinition },
    { input: SaveAssessmentDefinitionInput }
  >(
    `mutation SaveAssessmentDefinition($input:SaveAssessmentDefinitionInput!){saveAssessmentDefinition(input:$input){${fields}}}`,
    { input },
  );
  return result.saveAssessmentDefinition;
}

export async function deleteAssessmentDefinition(input: { id: string; expectedVersion: number }) {
  const result = await graphqlClient<
    { deleteAssessmentDefinition: boolean },
    { input: typeof input }
  >(
    `mutation DeleteAssessmentDefinition($input:DeleteAssessmentDefinitionInput!){deleteAssessmentDefinition(input:$input)}`,
    { input },
  );
  return result.deleteAssessmentDefinition;
}

export async function setAssessmentDefinitionStatus(input: {
  id: string;
  status: AssessmentDefinitionStatus;
  expectedVersion: number;
}) {
  const result = await graphqlClient<
    { setAssessmentDefinitionStatus: AssessmentDefinition },
    { input: typeof input }
  >(
    `mutation SetAssessmentDefinitionStatus($input:SetAssessmentDefinitionStatusInput!){setAssessmentDefinitionStatus(input:$input){${fields}}}`,
    { input },
  );
  return result.setAssessmentDefinitionStatus;
}
