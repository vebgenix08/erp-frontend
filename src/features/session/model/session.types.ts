export type Permission = string;

export type TenantCapabilityCode =
  | "STAFF_MANAGEMENT"
  | "ACADEMICS"
  | "STUDENT_MANAGEMENT"
  | "ADMISSIONS"
  | "FINANCE"
  | "ATTENDANCE"
  | "TIMETABLE"
  | "EXAMS_RESULTS"
  | "COMMUNICATIONS"
  | "LEAVE"
  | "REPORTING"
  | "PARENT_STUDENT_PORTAL";

export interface SessionUserSnapshot {
  id: string;
  email?: string;
  fullName?: string;
  profilePhotoFileId?: string;
  role?: string;
  roles: Array<{ id?: string; code: string; name: string }>;
  permissions: Permission[];
  scopes: Array<{
    assignmentId: string;
    roleId: string;
    roleCode: string;
    scope: {
      scopeType: string;
      campusIds?: string[];
      programIds?: string[];
      classIds?: string[];
      sectionIds?: string[];
    };
  }>;
  source: "jwt-claims" | "headers" | "request" | "unknown";
}

export interface SessionTenantSnapshot {
  tenantId: string;
  tenantCode?: string;
  displayName?: string;
  source: "jwt-claims" | "headers" | "request" | "subdomain" | "unknown";
}

export interface SessionPayload {
  user: SessionUserSnapshot;
  tenant: SessionTenantSnapshot | null;
  selectedTenant: SessionTenantSnapshot | null;
  capabilities?: Partial<Record<TenantCapabilityCode, boolean>>;
  authenticatedAt: string;
}

export type SessionStatus = "loading" | "authenticated" | "anonymous" | "error";

export const OFFLINE_SESSION_MESSAGE = "Reconnect to check your session.";
