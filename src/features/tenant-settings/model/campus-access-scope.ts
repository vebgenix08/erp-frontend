import type { SessionUserSnapshot } from "../../session/model/session.types";
import type { Campus } from "./settings.types";

const tenantWideRoleCodes = new Set(["ADMIN", "SUPER_ADMIN", "TENANT_ADMIN"]);

export function campusesVisibleToUser(
  campuses: Campus[],
  user: SessionUserSnapshot | null,
  scopedRoleCodes?: readonly string[],
) {
  if (!user) return [];

  const activeRole = user.role?.trim().toUpperCase();
  const permittedRoleCodes = new Set(
    (scopedRoleCodes?.length ? scopedRoleCodes : activeRole ? [activeRole] : []).map((code) =>
      code.trim().toUpperCase(),
    ),
  );
  if (permittedRoleCodes.size === 0) return [];
  if ([...permittedRoleCodes].some((code) => tenantWideRoleCodes.has(code))) return campuses;

  const scopes = user.scopes
    .filter((assignment) => permittedRoleCodes.has(assignment.roleCode.trim().toUpperCase()))
    .map((assignment) => assignment.scope);
  if (scopes.some((scope) => scope.scopeType.trim().toUpperCase() === "TENANT")) return campuses;

  const campusIds = new Set(scopes.flatMap((scope) => scope.campusIds ?? []));
  return campuses.filter((campus) => campusIds.has(campus.id));
}
