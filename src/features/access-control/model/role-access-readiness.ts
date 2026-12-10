import type { IdentityAccessSnapshot, IdentityRole } from "./access.types";

const PORTAL_ROLE_CODES = new Set(["STUDENT", "PARENT"]);

export function isPortalManagedRole(role: IdentityRole) {
  return PORTAL_ROLE_CODES.has(role.code);
}

export function hasConfiguredRoleAccess(role: IdentityRole, access: IdentityAccessSnapshot | null) {
  if (role.code === "TENANT_ADMIN") return true;
  if (isPortalManagedRole(role)) return false;
  return access?.rolePermissions.some((binding) => binding.roleId === role.id) ?? false;
}
