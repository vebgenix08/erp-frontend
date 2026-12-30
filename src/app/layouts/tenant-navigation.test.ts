import { describe, expect, it } from "vitest";
import {
  getDisabledTenantCapabilityForPath,
  getTenantCapabilityForPath,
  isExamCoordinatorPathAllowed,
  isTenantPathEnabled,
  isTenantSidebarLinkActive,
} from "./tenant-navigation";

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

describe("Exam Coordinator route boundary", () => {
  it("allows personal profile access", () => {
    expect(isExamCoordinatorPathAllowed("/admin/profile")).toBe(true);
  });
  it.each([
    "/admin/examinations",
    "/admin/examinations/schemes",
    "/admin/examinations/reports",
    "/admin/examinations/event-1/papers/paper-1/logistics",
    "/examinations/results",
    "/examinations/events/event-1/results",
  ])("allows examination route %s", (pathname) => {
    expect(isExamCoordinatorPathAllowed(pathname)).toBe(true);
  });

  it.each([
    "/admin/dashboard",
    "/admin/staff",
    "/admin/finance/collections",
    "/admin/exams/setup",
    "/workspace/dashboard",
  ])("blocks non-examination route %s", (pathname) => {
    expect(isExamCoordinatorPathAllowed(pathname)).toBe(false);
  });
});

describe("tenant module route capabilities", () => {
  it.each([
    ["/admin/finance/collections", "FINANCE"],
    ["/admin/admissions/applications", "ADMISSIONS"],
    ["/admin/academics/class-setup", "ACADEMICS"],
    ["/admin/academics/assessments", "EXAMS_RESULTS"],
    ["/admin/exams/setup", "EXAMS_RESULTS"],
    ["/admin/setup/academic-structure", "ACADEMICS"],
    ["/admin/students/student-1", "STUDENT_MANAGEMENT"],
    ["/admin/staff/new", "STAFF_MANAGEMENT"],
    ["/admin/access/users", "STAFF_MANAGEMENT"],
    ["/admin/examinations/schemes", "EXAMS_RESULTS"],
    ["/examinations/events/event-1/results", "EXAMS_RESULTS"],
    ["/admin/reports", "REPORTING"],
    ["/admin/setup/notifications", "COMMUNICATIONS"],
  ] as const)("maps %s to %s", (pathname, capability) => {
    expect(getTenantCapabilityForPath(pathname)).toBe(capability);
  });

  it("matches route segments and does not hide unrelated settings", () => {
    expect(getTenantCapabilityForPath("/admin/studentship/import")).toBeUndefined();
    expect(getTenantCapabilityForPath("/admin/setup/campuses")).toBeUndefined();
  });

  it("allows unknown capabilities for legacy sessions and blocks explicitly disabled routes", () => {
    expect(isTenantPathEnabled("/admin/students", undefined)).toBe(true);
    expect(isTenantPathEnabled("/admin/students", { STUDENT_MANAGEMENT: false })).toBe(false);
    expect(isTenantPathEnabled("/admin/staff", { STAFF_MANAGEMENT: true })).toBe(true);
  });

  it("honors module prerequisites for navigation and direct route checks", () => {
    const capabilities = {
      ACADEMICS: false,
      STUDENT_MANAGEMENT: true,
      FINANCE: true,
      ADMISSIONS: true,
    };

    expect(isTenantPathEnabled("/admin/finance/collections", capabilities)).toBe(false);
    expect(isTenantPathEnabled("/admin/admissions/applications", capabilities)).toBe(false);
    expect(getDisabledTenantCapabilityForPath("/admin/finance/collections", capabilities)).toBe(
      "ACADEMICS",
    );
  });

  it("requires student management for finance even when finance itself is enabled", () => {
    expect(
      isTenantPathEnabled("/admin/finance/collections", {
        ACADEMICS: true,
        STUDENT_MANAGEMENT: false,
        FINANCE: true,
      }),
    ).toBe(false);
    expect(
      isTenantPathEnabled("/admin/finance/collections", {
        ACADEMICS: true,
        STUDENT_MANAGEMENT: true,
        FINANCE: true,
      }),
    ).toBe(true);
  });
});
