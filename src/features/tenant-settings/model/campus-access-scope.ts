import type { SessionUserSnapshot } from "../../session/model/session.types";
import type { Campus } from "./settings.types";

const tenantWideRoleCodes = new Set(["ADMIN", "SUPER_ADMIN", "TENANT_ADMIN"]);

export function campusesVisibleToUser(campuses: Campus[], user: SessionUserSnapshot | null) {
  if (!user) return [];

  const activeRole = user.role?.trim().toUpperCase();
  if (!activeRole) return [];
  if (tenantWideRoleCodes.has(activeRole)) return campuses;

  const scopes = user.scopes
    .filter((assignment) => assignment.roleCode.trim().toUpperCase() === activeRole)
    .map((assignment) => assignment.scope);
  if (scopes.some((scope) => scope.scopeType.trim().toUpperCase() === "TENANT")) return campuses;

  const campusIds = new Set(scopes.flatMap((scope) => scope.campusIds ?? []));
  return campuses.filter((campus) => campusIds.has(campus.id));
}
