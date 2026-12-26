import type { PermissionCatalogItem } from "./access.types";

export type PermissionLevel = "NONE" | "VIEW" | "MANAGE";

const ROUTINE_MANAGE_ACTIONS = new Set([
  "activate",
  "assign",
  "collect",
  "conduct",
  "create",
  "evaluate",
  "issue",
  "manage",
  "mark",
  "record",
  "retry",
  "send",
  "update",
  "validate",
]);

const ALWAYS_ADVANCED_CODES = new Set([
  "academics.attendance.correct",
  "academics.campus-transfer.approve",
  "academics.campus-transfer.cancel",
  "academics.daily-update.archive",
  "academics.daily-update.publish",
  "academics.marks.approve",
  "academics.student-document.issue",
  "academics.student-document.revoke",
  "academics.subject-plan.activate",
  "academics.timetable.publish",
  "admissions.admission.confirm",
  "admissions.application.approve",
  "admissions.enquiry.close",
  "comms.invites.send",
  "finance.fee-order-recovery.retry",
  "finance.general-charge.assign",
  "finance.payment-gateway.manage",
  "finance.payment.refund",
  "finance.payment.void",
  "finance.reconciliation.manage",
  "identity.employee.disableLogin",
  "identity.permissions.assign",
  "identity.role.assign",
  "identity.student-access.reset-password",
  "identity.student-access.manage-class",
  "identity.user.deactivate",
  "settings.academicYears.activate",
  "settings.academicYears.close",
  "settings.academicYears.reopen",
  "settings.campuses.activate",
  "settings.campuses.deactivate",
  "settings.numbering.manage",
  "settings.templates.delete",
  "settings.templates.publish",
  "storage.files.delete",
]);

export function isAdvancedPermission(permission: PermissionCatalogItem): boolean {
  if (permission.action.toLowerCase() === "read") return false;
  const [domain, resource] = permission.code.split(".");
  if (
    domain === "identity" &&
    [
      "cognito-sync",
      "invites",
      "permissions",
      "role",
      "roles",
      "session",
      "student-access",
      "user",
      "users",
    ].includes(resource ?? "")
  ) {
    return true;
  }
  if (ALWAYS_ADVANCED_CODES.has(permission.code)) return true;
  return !ROUTINE_MANAGE_ACTIONS.has(permission.action.toLowerCase());
}

export function permissionLevelForGroup(
  permissions: PermissionCatalogItem[],
  selectedCodes: ReadonlySet<string>,
): PermissionLevel {
  const routine = permissions.filter((permission) => !isAdvancedPermission(permission));
  const selectedRoutine = routine.filter((permission) => selectedCodes.has(permission.code));
  const selectedWrites = selectedRoutine.filter(
    (permission) => permission.action.toLowerCase() !== "read",
  );

  if (selectedWrites.length > 0) return "MANAGE";
  if (selectedRoutine.length > 0) return "VIEW";
  return "NONE";
}

export function permissionsForLevel(
  permissions: PermissionCatalogItem[],
  level: PermissionLevel,
  currentCodes: ReadonlySet<string>,
): string[] {
  if (level === "NONE") return [];

  return permissions
    .filter((permission) => {
      if (isAdvancedPermission(permission)) return currentCodes.has(permission.code);
      if (permission.action.toLowerCase() === "read") return true;
      return level === "MANAGE";
    })
    .map((permission) => permission.code);
}

export function summarizeRoleAccess(
  catalog: PermissionCatalogItem[],
  selectedCodes: ReadonlySet<string>,
): { manage: number; view: number; advanced: number } {
  const groups = new Map<string, PermissionCatalogItem[]>();
  for (const permission of catalog) {
    const key = `${permission.domain}\u0000${permission.resource}`;
    groups.set(key, [...(groups.get(key) ?? []), permission]);
  }

  let manage = 0;
  let view = 0;
  let advanced = 0;
  for (const permissions of groups.values()) {
    const level = permissionLevelForGroup(permissions, selectedCodes);
    if (level === "MANAGE") manage += 1;
    if (level === "VIEW") view += 1;
    advanced += permissions.filter(
      (permission) => isAdvancedPermission(permission) && selectedCodes.has(permission.code),
    ).length;
  }
  return { manage, view, advanced };
}

export function hasSamePermissions(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  return left.size === right.size && [...left].every((permission) => right.has(permission));
}
