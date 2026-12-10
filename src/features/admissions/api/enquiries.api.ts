import { graphqlClient } from "../../../shared/api/graphql-client";
import type { CreateEnquiryInput, Enquiry, EnquiryStatus } from "../model/enquiry.types";

const fields =
  "id enquiryNumber campusId academicYearId academicTargetId studentName dateOfBirth gender parentName phone email interestedClass source status notes templateId templateVersion customFields createdAt updatedAt closedAt";

function mapEnquiry(value: Enquiry & { customFields?: string | Record<string, unknown> }): Enquiry {
  let customFields: Record<string, unknown> | undefined;
  if (typeof value.customFields === "string") {
    try {
      const parsed: unknown = JSON.parse(value.customFields);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        customFields = parsed as Record<string, unknown>;
      }
    } catch {
      customFields = undefined;
    }
  } else customFields = value.customFields;
  return { ...value, ...(customFields ? { customFields } : {}) };
}

export interface EnquiryFilter {
  campusId?: string;
  academicYearId?: string;
  academicTargetId?: string;
  status?: EnquiryStatus;
  source?: string;
  createdFrom?: string;
  createdTo?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface EnquiryPage {
  items: Enquiry[];
  total: number;
  limit: number;
  offset: number;
}

export async function listEnquiries(filter?: EnquiryFilter) {
  return (
    await graphqlClient<{ enquiries: Enquiry[] }, { filter?: EnquiryFilter }>(
      `query Enquiries($filter: EnquiryFilter){ enquiries(filter:$filter){ ${fields} } }`,
      filter ? { filter } : {},
    )
  ).enquiries.map(mapEnquiry);
}

export async function listEnquiryPage(filter?: EnquiryFilter) {
  const result = (
    await graphqlClient<{ enquiryPage: EnquiryPage }, { filter?: EnquiryFilter }>(
      `query EnquiryPage($filter: EnquiryFilter){ enquiryPage(filter:$filter){ items { ${fields} } total limit offset } }`,
      filter ? { filter } : {},
    )
  ).enquiryPage;
  return { ...result, items: result.items.map(mapEnquiry) };
}
export async function createEnquiry(input: CreateEnquiryInput) {
  const wire = {
    ...input,
    ...(input.customFields ? { customFields: JSON.stringify(input.customFields) } : {}),
  };
  return (
    await graphqlClient<{ createEnquiry: Enquiry }, { input: typeof wire }>(
      `mutation CreateEnquiry($input:CreateEnquiryInput!){ createEnquiry(input:$input){ ${fields} } }`,
      { input: wire },
    )
  ).createEnquiry;
}
export async function updateEnquiry(
  id: string,
  input: Partial<CreateEnquiryInput> & { status?: Exclude<EnquiryStatus, "CLOSED"> },
) {
  return (
    await graphqlClient<{ updateEnquiry: Enquiry }, { id: string; input: typeof input }>(
      `mutation UpdateEnquiry($id:ID!,$input:UpdateEnquiryInput!){ updateEnquiry(id:$id,input:$input){ ${fields} } }`,
      { id, input },
    )
  ).updateEnquiry;
}
export async function closeEnquiry(id: string) {
  return (
    await graphqlClient<{ closeEnquiry: Enquiry }, { id: string }>(
      `mutation CloseEnquiry($id:ID!){ closeEnquiry(id:$id){ ${fields} } }`,
      { id },
    )
  ).closeEnquiry;
}
