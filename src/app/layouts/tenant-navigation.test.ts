import { describe, expect, it } from "vitest";
import { isTenantSidebarLinkActive } from "./tenant-navigation";

describe("tenant sidebar route highlighting", () => {
  it("does not highlight examination management on the scheme page", () => {
    expect(
      isTenantSidebarLinkActive("/admin/examinations", "/admin/examinations/schemes", true),
    ).toBe(false);
  });

  it("does not highlight examination management on the reports page", () => {
    expect(
      isTenantSidebarLinkActive("/admin/examinations", "/admin/examinations/reports", true),
    ).toBe(false);
  });

  it("does not highlight examination management on the reports page", () => {
    expect(
      isTenantSidebarLinkActive("/admin/examinations", "/admin/examinations/reports", true),
    ).toBe(false);
  });

  it("keeps examination management active on its event workflows", () => {
    expect(
      isTenantSidebarLinkActive(
        "/admin/examinations",
        "/admin/examinations/event-1/papers/paper-1/logistics",
        true,
      ),
    ).toBe(true);
  });

  it("keeps examination management active on the shared event workspace routes", () => {
    expect(
      isTenantSidebarLinkActive(
        "/admin/examinations",
        "/examinations/events/event-1/papers/paper-1/marks",
        false,
      ),
    ).toBe(true);
  });
});
