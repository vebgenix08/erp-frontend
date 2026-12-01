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
    pathname === "/admin/examinations" ||
    pathname.startsWith("/admin/examinations/") ||
    pathname === "/examinations/results" ||
    pathname.startsWith("/examinations/events/")
  );
}
