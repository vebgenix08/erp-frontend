export function isTenantSidebarLinkActive(to: string, pathname: string, routerIsActive: boolean) {
  if (to !== "/admin/examinations") return routerIsActive;

  const isExaminationSchemeRoute =
    pathname === "/admin/examinations/schemes" ||
    pathname.startsWith("/admin/examinations/schemes/");
  if (isExaminationSchemeRoute) return false;

  return routerIsActive;
}
