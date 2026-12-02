import { describe, expect, it } from "vitest";
import type { PermissionCatalogItem } from "./access.types";
import {
  hasSamePermissions,
  isAdvancedPermission,
  permissionLevelForGroup,
  permissionsForLevel,
  summarizeRoleAccess,
} from "./permission-editor";

function permission(code: string): PermissionCatalogItem {
  const [domain = "", resource = "", action = ""] = code.split(".");
  return { code, domain, resource, action, label: `${resource} ${action}` };
}

describe("permission editor", () => {
  const payments = [
    permission("finance.payment.read"),
    permission("finance.payment.collect"),
    permission("finance.payment.void"),
    permission("finance.payment.refund"),
  ];

  it("keeps View read-only and Manage limited to routine actions", () => {
    expect(permissionsForLevel(payments, "VIEW", new Set())).toEqual(["finance.payment.read"]);
    expect(permissionsForLevel(payments, "MANAGE", new Set())).toEqual([
      "finance.payment.read",
      "finance.payment.collect",
    ]);
  });

  it("preserves enabled advanced actions when a group changes to View or Manage", () => {
    const existing = new Set(["finance.payment.refund"]);
    expect(permissionsForLevel(payments, "VIEW", existing)).toEqual([
      "finance.payment.read",
      "finance.payment.refund",
    ]);
  });

  it("removes all group permissions when access is set to None", () => {
    expect(
      permissionsForLevel(payments, "NONE", new Set(payments.map((item) => item.code))),
    ).toEqual([]);
  });

  it("treats unknown actions and identity changes as advanced", () => {
    expect(isAdvancedPermission(permission("academics.results.publish"))).toBe(true);
    expect(isAdvancedPermission(permission("identity.users.delete"))).toBe(true);
    expect(isAdvancedPermission(permission("academics.attendance.mark"))).toBe(false);
  });

  it("allows routine employee-record management without granting login controls", () => {
    const employees = [
      permission("identity.employee.read"),
      permission("identity.employee.create"),
      permission("identity.employee.update"),
      permission("identity.employee.invite"),
      permission("identity.employee.disableLogin"),
    ];
    expect(permissionsForLevel(employees, "MANAGE", new Set())).toEqual([
      "identity.employee.read",
      "identity.employee.create",
      "identity.employee.update",
    ]);
    expect(isAdvancedPermission(employees[3]!)).toBe(true);
    expect(isAdvancedPermission(employees[4]!)).toBe(true);
  });

  it("derives an understandable role summary from grouped access", () => {
    const selected = new Set([
      "finance.payment.read",
      "finance.payment.collect",
      "finance.payment.refund",
    ]);
    expect(summarizeRoleAccess(payments, selected)).toEqual({ manage: 1, view: 0, advanced: 1 });
    expect(
      permissionLevelForGroup(
        payments,
        new Set(["finance.payment.read", "finance.payment.collect"]),
      ),
    ).toBe("MANAGE");
  });

  it("compares permission drafts without depending on order", () => {
    expect(hasSamePermissions(new Set(["a", "b"]), new Set(["b", "a"]))).toBe(true);
    expect(hasSamePermissions(new Set(["a"]), new Set(["a", "b"]))).toBe(false);
  });
});
