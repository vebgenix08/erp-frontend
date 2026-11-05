import { httpClient } from "../../../shared/api/http-client";
import type {
  SessionPayload,
  SessionTenantSnapshot,
  TenantCapabilityCode,
} from "../model/session.types";
import { getCognitoIdToken } from "../../../shared/auth/cognito-token";
import { graphqlClient } from "../../../shared/api/graphql-client";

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

export async function fetchSession(): Promise<SessionPayload> {
  const token = await getCognitoIdToken();
  if (!token) throw new Error("No active Cognito session");
  decodeClaims(token);
  return httpClient<SessionPayload>("/session/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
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
    librarian: "/workspace-unavailable",
    transport_manager: "/workspace-unavailable",
    hostel_warden: "/workspace-unavailable",
    exam_coordinator: "/workspace-unavailable",
    hr_manager: "/workspace-unavailable",
  };

  const requiredCapability: Partial<Record<string, TenantCapabilityCode>> = {
    accountant: "FINANCE",
    admission_officer: "ADMISSIONS",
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
    const capability = requiredCapability[role];
    if (capability && !isTenantCapabilityEnabled(session, capability)) continue;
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
  return session?.capabilities?.[capability] !== false;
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
