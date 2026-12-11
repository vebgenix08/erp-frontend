import type { IdentityAccessSnapshot, IdentityRole } from "./access.types";

const PORTAL_ROLE_CODES = new Set(["STUDENT", "PARENT"]);
const WORKSPACE_ROLE_CODES = new Set([
  "SUPER_ADMIN",
  "TENANT_ADMIN",
  "ADMIN",
  "PRINCIPAL",
  "DEAN",
  "VICE_PRINCIPAL",
  "HOD",
  "ACADEMIC_COORDINATOR",
  "ACCOUNTANT",
  "ADMISSION_OFFICER",
  "TEACHER",
  "CLASS_TEACHER",
  "STUDENT",
  "PARENT",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "HOSTEL_WARDEN",
  "EXAM_COORDINATOR",
  "HR_MANAGER",
]);

export function isPortalManagedRole(role: IdentityRole) {
  return PORTAL_ROLE_CODES.has(role.code.trim().toUpperCase());
}

export function hasWorkspaceRoute(role: IdentityRole) {
  return WORKSPACE_ROLE_CODES.has(role.code.trim().toUpperCase());
}

export function hasConfiguredRoleAccess(role: IdentityRole, access: IdentityAccessSnapshot | null) {
  if (role.code.trim().toUpperCase() === "TENANT_ADMIN") return true;
  if (isPortalManagedRole(role)) return false;
  return access?.rolePermissions.some((binding) => binding.roleId === role.id) ?? false;
}
