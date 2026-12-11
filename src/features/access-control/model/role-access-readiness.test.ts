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
  it("marks staff roles with a scoped operations workspace as assignable", () => {
    expect(hasWorkspaceRoute(role("ACCOUNTANT"))).toBe(true);
    for (const code of ["LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN", "HR_MANAGER"]) {
      expect(hasWorkspaceRoute(role(code))).toBe(true);
    }
    expect(hasWorkspaceRoute(role("STUDENT"))).toBe(true);
    expect(hasWorkspaceRoute(role("PARENT"))).toBe(true);
    expect(hasWorkspaceRoute(role("CUSTOM_OPERATIONS"))).toBe(false);
  });

  it("recognizes linked student and parent portal roles without case sensitivity", () => {
    expect(isPortalManagedRole(role("parent"))).toBe(true);
    expect(isPortalManagedRole(role("STUDENT"))).toBe(true);
    expect(isPortalManagedRole(role("TEACHER"))).toBe(false);
  });
});
