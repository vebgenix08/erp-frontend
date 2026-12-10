import { graphqlClient } from "../../../shared/api/graphql-client";
import type { Campus, CampusInput } from "../../tenant-settings/model/settings.types";
import type {
  ProvisionTenantInput,
  ProvisionTenantResult,
  TenantRecord,
  TenantUpdateInput,
} from "../model/tenant.types";

const tenantFields = `id name organizationName slug type status contactEmail contactPhone address academicYearStartMonth createdAt updatedAt deactivatedAt deletionRequestedAt deletionReason deletedAt purgeEligibleAt`;
const campusFields = `id tenantId code name status address contactEmail contactPhone createdAt updatedAt deactivatedAt`;

export async function listTenantCampuses(
  tenantId: string,
  status?: Campus["status"],
): Promise<Campus[]> {
  const result = await graphqlClient<
    { platformTenantCampuses: Campus[] },
    { tenantId: string; status?: Campus["status"] }
  >(
    `query PlatformTenantCampuses($tenantId:ID!,$status:CampusStatus){platformTenantCampuses(tenantId:$tenantId,status:$status){${campusFields}}}`,
    { tenantId, ...(status ? { status } : {}) },
  );
  return result.platformTenantCampuses;
}

export async function createTenantCampus(tenantId: string, input: CampusInput): Promise<Campus> {
  const result = await graphqlClient<
    { platformCreateTenantCampus: Campus },
    { tenantId: string; input: CampusInput }
  >(
    `mutation PlatformCreateTenantCampus($tenantId:ID!,$input:CreateCampusInput!){platformCreateTenantCampus(tenantId:$tenantId,input:$input){${campusFields}}}`,
    { tenantId, input },
  );
  return result.platformCreateTenantCampus;
}

export async function updateTenantCampus(
  tenantId: string,
  id: string,
  input: Partial<CampusInput>,
): Promise<Campus> {
  const result = await graphqlClient<
    { platformUpdateTenantCampus: Campus },
    { tenantId: string; id: string; input: Partial<CampusInput> }
  >(
    `mutation PlatformUpdateTenantCampus($tenantId:ID!,$id:ID!,$input:UpdateCampusInput!){platformUpdateTenantCampus(tenantId:$tenantId,id:$id,input:$input){${campusFields}}}`,
    { tenantId, id, input },
  );
  return result.platformUpdateTenantCampus;
}

async function updateTenantCampusStatus(
  field: "platformDeactivateTenantCampus" | "platformReactivateTenantCampus",
  tenantId: string,
  id: string,
): Promise<Campus> {
  const result = await graphqlClient<
    Record<typeof field, Campus>,
    { tenantId: string; id: string }
  >(
    `mutation PlatformTenantCampusStatus($tenantId:ID!,$id:ID!){${field}(tenantId:$tenantId,id:$id){${campusFields}}}`,
    { tenantId, id },
  );
  return result[field];
}

export const deactivateTenantCampus = (tenantId: string, id: string) =>
  updateTenantCampusStatus("platformDeactivateTenantCampus", tenantId, id);
export const reactivateTenantCampus = (tenantId: string, id: string) =>
  updateTenantCampusStatus("platformReactivateTenantCampus", tenantId, id);

export async function getTenantCampusCounts(tenantIds: string[]): Promise<Record<string, number>> {
  if (!tenantIds.length) return {};
  const result = await graphqlClient<
    { platformTenantCampusCounts: Array<{ tenantId: string; activeCampusCount: number }> },
    { tenantIds: string[] }
  >(
    `
    query PlatformTenantCampusCounts($tenantIds: [ID!]!) {
      platformTenantCampusCounts(tenantIds: $tenantIds) { tenantId activeCampusCount }
    }
  `,
    { tenantIds },
  );
  return Object.fromEntries(
    result.platformTenantCampusCounts.map(({ tenantId, activeCampusCount }) => [
      tenantId,
      activeCampusCount,
    ]),
  );
}

export async function listTenants(): Promise<TenantRecord[]> {
  const result = await graphqlClient<
    { tenants: { edges: Array<{ node: TenantRecord }> } },
    { first: number; after: string | null }
  >(
    `
    query PlatformTenants($first: Int!, $after: String) {
      tenants(first: $first, after: $after) {
        edges { node { ${tenantFields} } }
        pageInfo { endCursor hasNextPage }
      }
    }
  `,
    { first: 100, after: null },
  );
  return result.tenants.edges.map((edge) => edge.node);
}

export async function getTenant(id: string): Promise<TenantRecord> {
  const result = await graphqlClient<{ tenant: TenantRecord }, { tenantId: string }>(
    `
    query PlatformTenant($tenantId: ID!) {
      tenant(tenantId: $tenantId) { ${tenantFields} }
    }
  `,
    { tenantId: id },
  );
  return result.tenant;
}

export async function provisionTenant(input: ProvisionTenantInput): Promise<ProvisionTenantResult> {
  const result = await graphqlClient<
    { provisionTenant: ProvisionTenantResult },
    { input: ProvisionTenantInput & { clientRequestId: string } }
  >(
    `
    mutation ProvisionTenant($input: ProvisionTenantInput!) {
      provisionTenant(input: $input) { tenantId organizationName slug onboardingStatus primaryAdminInviteStatus warnings { code message } }
    }
  `,
    { input: { ...input, clientRequestId: crypto.randomUUID() } },
  );
  return result.provisionTenant;
}

export async function updateTenant(id: string, input: TenantUpdateInput): Promise<TenantRecord> {
  const result = await graphqlClient<
    { updateTenant: TenantRecord },
    { input: TenantUpdateInput & { tenantId: string; clientRequestId: string } }
  >(
    `
    mutation UpdateTenant($input: UpdateTenantInput!) {
      updateTenant(input: $input) { ${tenantFields} }
    }
  `,
    { input: { ...input, tenantId: id, clientRequestId: crypto.randomUUID() } },
  );
  return result.updateTenant;
}

export async function deactivateTenant(id: string): Promise<TenantRecord> {
  const result = await graphqlClient<
    { deactivateTenant: TenantRecord },
    { tenantId: string; clientRequestId: string }
  >(
    `
    mutation DeactivateTenant($tenantId: ID!, $clientRequestId: ID!) {
      deactivateTenant(tenantId: $tenantId, clientRequestId: $clientRequestId) { ${tenantFields} }
    }
  `,
    { tenantId: id, clientRequestId: crypto.randomUUID() },
  );
  return result.deactivateTenant;
}

async function runTenantLifecycleMutation(
  field: "activateTenant" | "suspendTenant" | "confirmTenantDeletion",
  tenantId: string,
): Promise<TenantRecord> {
  const result = await graphqlClient<
    Record<typeof field, TenantRecord>,
    { tenantId: string; clientRequestId: string }
  >(
    `
    mutation TenantLifecycle($tenantId: ID!, $clientRequestId: ID!) {
      ${field}(tenantId: $tenantId, clientRequestId: $clientRequestId) { ${tenantFields} }
    }
  `,
    { tenantId, clientRequestId: crypto.randomUUID() },
  );
  return result[field];
}

export const activateTenant = (tenantId: string) =>
  runTenantLifecycleMutation("activateTenant", tenantId);
export const suspendTenant = (tenantId: string) =>
  runTenantLifecycleMutation("suspendTenant", tenantId);
export const confirmTenantDeletion = (tenantId: string) =>
  runTenantLifecycleMutation("confirmTenantDeletion", tenantId);

export async function requestTenantDeletion(
  tenantId: string,
  reason: string,
): Promise<TenantRecord> {
  const result = await graphqlClient<
    { requestTenantDeletion: TenantRecord },
    { tenantId: string; reason: string; clientRequestId: string }
  >(
    `
    mutation RequestTenantDeletion($tenantId: ID!, $reason: String!, $clientRequestId: ID!) {
      requestTenantDeletion(tenantId: $tenantId, reason: $reason, clientRequestId: $clientRequestId) { ${tenantFields} }
    }
  `,
    { tenantId, reason, clientRequestId: crypto.randomUUID() },
  );
  return result.requestTenantDeletion;
}
