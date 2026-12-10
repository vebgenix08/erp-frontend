import { describe, expect, it } from "vitest";
import type { IdentityRole } from "./access.types";
import { hasWorkspaceRoute, isPortalManagedRole } from "./role-access-readiness";

const role = (code: string): IdentityRole => ({
  id: `role-${code.toLowerCase()}`,
  code,
  name: code,
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("role workspace readiness", () => {
  it("marks implemented staff roles assignable and known unimplemented workspaces unavailable", () => {
    expect(hasWorkspaceRoute(role("ACCOUNTANT"))).toBe(true);
    for (const code of ["LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN", "HR_MANAGER"]) {
      expect(hasWorkspaceRoute(role(code))).toBe(false);
    }
  });

  it("recognizes linked student and parent portal roles without case sensitivity", () => {
    expect(isPortalManagedRole(role("parent"))).toBe(true);
    expect(isPortalManagedRole(role("STUDENT"))).toBe(true);
    expect(isPortalManagedRole(role("TEACHER"))).toBe(false);
  });
});
