import { describe, expect, it } from "vitest";
import type { SessionPayload } from "../../session/model/session.types";
import { getExaminationWorkspaceHomePath } from "./examination-navigation";

const sessionFor = (role: string) =>
  ({
    user: { id: "user-1", role, roles: [], scopes: [], permissions: [], source: "jwt-claims" },
    tenant: null,
    selectedTenant: null,
    authenticatedAt: new Date(0).toISOString(),
  }) as SessionPayload;

describe("examination workspace navigation", () => {
  it.each(["TENANT_ADMIN", "ADMIN", "EXAM_COORDINATOR"])(
    "returns the examination office route for %s",
    (role) => {
      expect(getExaminationWorkspaceHomePath(sessionFor(role))).toBe("/admin/examinations");
    },
  );

  it.each(["TEACHER", "HOD", "PRINCIPAL"])("returns the staff route for %s", (role) => {
    expect(getExaminationWorkspaceHomePath(sessionFor(role))).toBe(
      "/workspace/formal-examinations",
    );
  });
});
