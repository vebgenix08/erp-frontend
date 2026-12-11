import type { Campus } from "../../tenant-settings/model/settings.types";

const outsideScopeLabel = "Outside your assigned campus access";

export function campusNameForScope(campusId: string | undefined, campuses: readonly Campus[]) {
  if (!campusId) return "Not assigned";
  return campuses.find((campus) => campus.id === campusId)?.name ?? outsideScopeLabel;
}

export function campusAccessForScope(campusIds: readonly string[], campuses: readonly Campus[]) {
  const uniqueIds = [...new Set(campusIds.filter(Boolean))];
  const visibleNames = uniqueIds
    .map((campusId) => campuses.find((campus) => campus.id === campusId)?.name)
    .filter((name): name is string => Boolean(name));
  const hasHiddenAssignments = visibleNames.length < uniqueIds.length;
  return (
    [
      ...new Set(visibleNames),
      ...(hasHiddenAssignments ? ["Additional campus assignments outside your access"] : []),
    ].join(", ") || "No campus access assigned"
  );
}
