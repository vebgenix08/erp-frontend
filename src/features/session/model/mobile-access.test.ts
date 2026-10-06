import { describe, expect, it } from "vitest";
import {
  detectMobileDevice,
  isMobileRoleAllowed,
  requiresTeachingAssignmentVerification,
} from "./mobile-access";

describe("mobile access policy", () => {
  it.each(["TEACHER", "teacher", "CLASS_TEACHER", "STUDENT", "PARENT"])(
    "allows %s on mobile",
    (role) => expect(isMobileRoleAllowed(role)).toBe(true),
  );

  it.each([
    "SUPER_ADMIN",
    "TENANT_ADMIN",
    "ADMIN",
    "ACCOUNTANT",
    "PRINCIPAL",
    "VICE_PRINCIPAL",
    "DEAN",
    "HOD",
    "ACADEMIC_COORDINATOR",
    "ADMISSION_OFFICER",
    "LIBRARIAN",
    undefined,
  ])("blocks %s on mobile", (role) => expect(isMobileRoleAllowed(role)).toBe(false));

  it.each(["PRINCIPAL", "VICE_PRINCIPAL", "DEAN", "HOD", "ACADEMIC_COORDINATOR", "ADMIN"])(
    "verifies active teaching assignments for %s",
    (role) => expect(requiresTeachingAssignmentVerification(role)).toBe(true),
  );

  it.each(["SUPER_ADMIN", "TEACHER", "CLASS_TEACHER", "STUDENT", "PARENT", undefined])(
    "does not request assignment verification for %s",
    (role) => expect(requiresTeachingAssignmentVerification(role)).toBe(false),
  );

  it("recognizes phone and tablet browsers", () => {
    expect(
      detectMobileDevice({
        userAgent: "Mozilla/5.0 (Linux; Android 15)",
        maxTouchPoints: 5,
        compactCoarsePointer: false,
      }),
    ).toBe(true);
    expect(
      detectMobileDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
        maxTouchPoints: 5,
        compactCoarsePointer: false,
      }),
    ).toBe(true);
  });

  it("does not block a normal desktop browser", () => {
    expect(
      detectMobileDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        maxTouchPoints: 0,
        compactCoarsePointer: false,
      }),
    ).toBe(false);
  });

  it("uses browser client hints when available", () => {
    expect(
      detectMobileDevice({
        userAgent: "Desktop-like user agent",
        maxTouchPoints: 0,
        userAgentMobile: true,
        compactCoarsePointer: false,
      }),
    ).toBe(true);
    expect(
      detectMobileDevice({
        userAgent: "Android",
        maxTouchPoints: 5,
        userAgentMobile: false,
        compactCoarsePointer: true,
      }),
    ).toBe(false);
  });
});
