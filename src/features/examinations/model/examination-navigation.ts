import type { SessionPayload } from "../../session/model/session.types";

export function getExaminationWorkspaceHomePath(session?: SessionPayload | null): string {
  const roleCodes = [session?.user?.role, ...(session?.user?.roles ?? []).map((role) => role.code)]
    .filter((role): role is string => Boolean(role))
    .map((role) => role.trim().toUpperCase());

  return roleCodes.some((role) => ["TENANT_ADMIN", "ADMIN", "EXAM_COORDINATOR"].includes(role))
    ? "/admin/examinations"
    : "/workspace/formal-examinations";
}
