import type { IdentityAccessSnapshot, IdentityRole } from "./access.types";

const PORTAL_ROLE_CODES = new Set(["STUDENT", "PARENT"]);
const ROLES_WITHOUT_WORKSPACES = new Set([
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "HOSTEL_WARDEN",
  "HR_MANAGER",
]);

export function isPortalManagedRole(role: IdentityRole) {
  return PORTAL_ROLE_CODES.has(role.code.trim().toUpperCase());
}

export function hasWorkspaceRoute(role: IdentityRole) {
  return !ROLES_WITHOUT_WORKSPACES.has(role.code.trim().toUpperCase());
}

export function hasConfiguredRoleAccess(role: IdentityRole, access: IdentityAccessSnapshot | null) {
  if (role.code.trim().toUpperCase() === "TENANT_ADMIN") return true;
  if (isPortalManagedRole(role)) return false;
  return access?.rolePermissions.some((binding) => binding.roleId === role.id) ?? false;
}
