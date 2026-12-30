import type { TenantCapabilityCode } from "../../features/session/model/session.types";
import {
  areTenantCapabilitiesEnabled,
  getDisabledTenantCapability,
} from "../../features/session/model/tenant-capability";

const capabilityRoutePrefixes: readonly (readonly [string, TenantCapabilityCode])[] = [
  ["/admin/finance", "FINANCE"],
  ["/admin/admissions", "ADMISSIONS"],
  ["/admin/academics/assessments", "EXAMS_RESULTS"],
  ["/admin/academics", "ACADEMICS"],
  ["/admin/setup/academic-structure", "ACADEMICS"],
  ["/admin/students", "STUDENT_MANAGEMENT"],
  ["/admin/student-documents", "STUDENT_MANAGEMENT"],
  ["/admin/academic-promotions", "STUDENT_MANAGEMENT"],
  ["/admin/campus-transfers", "STUDENT_MANAGEMENT"],
  ["/admin/staff", "STAFF_MANAGEMENT"],
  ["/admin/access/users", "STAFF_MANAGEMENT"],
  ["/admin/exams", "EXAMS_RESULTS"],
  ["/admin/examinations", "EXAMS_RESULTS"],
  ["/examinations", "EXAMS_RESULTS"],
  ["/admin/reports", "REPORTING"],
  ["/admin/setup/notifications", "COMMUNICATIONS"],
];

export function getTenantCapabilityForPath(pathname: string): TenantCapabilityCode | undefined {
  const normalizedPath = pathname.split("?", 1)[0]?.replace(/\/$/, "") || "/";
  return capabilityRoutePrefixes.find(
    ([prefix]) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`),
  )?.[1];
}

export function isTenantPathEnabled(
  pathname: string,
  capabilities: Partial<Record<TenantCapabilityCode, boolean>> | undefined,
) {
  const requiredCapability = getTenantCapabilityForPath(pathname);
  return (
    requiredCapability === undefined ||
    areTenantCapabilitiesEnabled(capabilities, [requiredCapability])
  );
}

export function getDisabledTenantCapabilityForPath(
  pathname: string,
  capabilities: Partial<Record<TenantCapabilityCode, boolean>> | undefined,
) {
  const requiredCapability = getTenantCapabilityForPath(pathname);
  return requiredCapability
    ? getDisabledTenantCapability(capabilities, [requiredCapability])
    : undefined;
}

export function isTenantSidebarLinkActive(to: string, pathname: string, routerIsActive: boolean) {
  if (to !== "/admin/examinations") return routerIsActive;

  if (pathname.startsWith("/examinations/")) return true;

  const isExaminationSchemeRoute =
    pathname === "/admin/examinations/schemes" ||
    pathname.startsWith("/admin/examinations/schemes/");
  const isExaminationReportRoute =
    pathname === "/admin/examinations/reports" ||
    pathname.startsWith("/admin/examinations/reports/");
  if (isExaminationSchemeRoute || isExaminationReportRoute) return false;

  return routerIsActive;
}

export function isExamCoordinatorPathAllowed(pathname: string) {
  return (
    pathname === "/admin/profile" ||
    pathname === "/admin/examinations" ||
    pathname.startsWith("/admin/examinations/") ||
    pathname === "/examinations/results" ||
    pathname.startsWith("/examinations/events/")
  );
}
