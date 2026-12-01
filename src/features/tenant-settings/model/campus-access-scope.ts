import type { SessionUserSnapshot } from "../../session/model/session.types";
import type { Campus } from "./settings.types";

const tenantWideRoleCodes = new Set(["ADMIN", "SUPER_ADMIN", "TENANT_ADMIN"]);

export function campusesVisibleToUser(campuses: Campus[], user: SessionUserSnapshot | null) {
  if (!user) return [];

  const roleCodes = [user.role, ...user.roles.map((role) => role.code)]
    .filter((role): role is string => Boolean(role))
    .map((role) => role.trim().toUpperCase());
  if (roleCodes.some((role) => tenantWideRoleCodes.has(role))) return campuses;

  const scopes = user.scopes.map((assignment) => assignment.scope);
  if (scopes.some((scope) => scope.scopeType.trim().toUpperCase() === "TENANT")) return campuses;

  const campusIds = new Set(scopes.flatMap((scope) => scope.campusIds ?? []));
  return campuses.filter((campus) => campusIds.has(campus.id));
}
