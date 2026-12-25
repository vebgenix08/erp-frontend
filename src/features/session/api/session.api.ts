import { httpClient } from "../../../shared/api/http-client";
import type {
  SessionPayload,
  SessionTenantSnapshot,
  TenantCapabilityCode,
} from "../model/session.types";
import { getCognitoIdToken, hasStoredCognitoSession } from "../../../shared/auth/cognito-token";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { areTenantCapabilitiesEnabled } from "../model/tenant-capability";

function decodeClaims(token: string): Record<string, unknown> {
  const payload = token.split(".")[1];
  if (!payload) throw new Error("Invalid Cognito ID token");
  const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
  const claims = JSON.parse(
    atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")),
  ) as Record<string, unknown>;
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) {
    throw new Error("Cognito session has expired");
  }
  return claims;
}

function trustedCognitoGroups(value: unknown): string[] {
  if (Array.isArray(value))
    return value.filter((group): group is string => typeof group === "string");
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed))
      return parsed.filter((group): group is string => typeof group === "string");
  } catch {
    // API Gateway and Cognito can serialize the same group claim differently.
  }
  return value
    .split(",")
    .map((group) => group.trim())
    .filter(Boolean);
}

function applyTrustedPlatformRole(
  session: SessionPayload,
  claims: Record<string, unknown>,
): SessionPayload {
  if (!trustedCognitoGroups(claims["cognito:groups"]).includes("SUPER_ADMIN")) return session;
  return {
    ...session,
    user: {
      ...session.user,
      role: "SUPER_ADMIN",
      roles: [{ code: "SUPER_ADMIN", name: "Super Admin" }],
    },
  };
}

export async function fetchSession(): Promise<SessionPayload> {
  const hadSession = hasStoredCognitoSession();
  const token = await getCognitoIdToken();
  if (!token)
    throw new Error(hadSession ? "Cognito session has expired" : "No active Cognito session");
  const claims = decodeClaims(token);
  const session = await httpClient<SessionPayload>("/session/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return applyTrustedPlatformRole(session, claims);
}

export interface CurrentTenantSummary {
  name: string;
  code: string;
  slug?: string;
  status: "ONBOARDING" | "ACTIVE" | "INACTIVE" | "SUSPENDED" | "DELETION_PENDING";
}

export async function fetchCurrentTenantSummary(): Promise<CurrentTenantSummary> {
  return (
    await graphqlClient<{ currentTenantSummary: CurrentTenantSummary }>(
      "query CurrentTenantSummary { currentTenantSummary { name code slug status } }",
    )
  ).currentTenantSummary;
}

export async function selectSessionTenant(input: { tenantId?: string }): Promise<SessionPayload> {
  const token = await getCognitoIdToken();
  if (!token) throw new Error("No active Cognito session");
  return httpClient<SessionPayload>("/session/select-tenant", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: input,
  });
}

export async function logoutSession(): Promise<{ success: boolean }> {
  const token = await getCognitoIdToken();
  if (!token) return { success: true };
  return httpClient<{ success: boolean }>("/session/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getSessionDashboardPath(session: SessionPayload | null): string {
  const primaryRole = session?.user.role?.trim().toLowerCase();
  if (!primaryRole) return "/login";

  const map: Record<string, string> = {
    super_admin: "/platform/dashboard",
    tenant_admin: "/admin/dashboard",
    admin: "/admin/dashboard",
    principal: "/workspace/dashboard",
    dean: "/workspace/dashboard",
    vice_principal: "/workspace/dashboard",
    hod: "/workspace/dashboard",
    academic_coordinator: "/workspace/dashboard",
    accountant: "/accountant/dashboard",
    admission_officer: "/admissions/enquiries",
    teacher: "/workspace/dashboard",
    class_teacher: "/workspace/dashboard",
    student: "/student/dashboard",
    parent: "/parent/dashboard",
    librarian: "/operations/dashboard",
    transport_manager: "/operations/dashboard",
    hostel_warden: "/operations/dashboard",
    exam_coordinator: "/admin/examinations",
    hr_manager: "/operations/dashboard",
  };

  const requiredCapabilities: Partial<Record<string, readonly TenantCapabilityCode[]>> = {
    accountant: ["FINANCE"],
    admission_officer: ["ADMISSIONS"],
    parent: ["PARENT_STUDENT_PORTAL", "STUDENT_MANAGEMENT"],
    student: ["PARENT_STUDENT_PORTAL", "STUDENT_MANAGEMENT"],
  };

  // A user can hold multiple tenant roles. The API's `role` is the first
  // assignment, which may have no usable workspace while another assigned
  // role does. Try the primary role first, then the remaining assignments.
  const assignedRoles = (session?.user.roles ?? []).map((role) => role.code.trim().toLowerCase());
  const roleCandidates = [
    ...(assignedRoles.includes("accountant") ? ["accountant"] : []),
    primaryRole,
    ...assignedRoles,
  ].filter((role, index, all) => role && all.indexOf(role) === index);
  for (const role of roleCandidates) {
    const path = map[role];
    if (!path || path === "/workspace-unavailable") continue;
    const capabilities = requiredCapabilities[role];
    if (capabilities?.some((capability) => !isTenantCapabilityEnabled(session, capability)))
      continue;
    if (
      role === "admission_officer" &&
      !hasSessionPermission(session, "admissions.enquiry.read") &&
      !hasSessionPermission(session, "admissions.application.read")
    )
      continue;
    if (
      role === "accountant" &&
      !hasSessionPermission(session, "finance.dashboard.read") &&
      !hasSessionPermission(session, "finance.fee-order.read")
    )
      continue;
    return path;
  }
  return "/workspace-unavailable";
}

export function isTenantCapabilityEnabled(
  session: SessionPayload | null,
  capability: TenantCapabilityCode,
) {
  return areTenantCapabilitiesEnabled(session?.capabilities, [capability]);
}

export function hasSessionPermission(session: SessionPayload | null, permission: string) {
  const normalized = permission.trim().toLowerCase();
  return (session?.user.permissions ?? []).some((value) => {
    const candidate = value.trim().toLowerCase();
    return candidate === "*" || candidate === normalized;
  });
}

export function getSessionTenantLabel(tenant: SessionTenantSnapshot | null): string {
  if (!tenant) {
    return "No tenant selected";
  }
  return tenant.displayName ?? tenant.tenantCode ?? "Tenant workspace";
}
