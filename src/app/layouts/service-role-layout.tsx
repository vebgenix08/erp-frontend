import { useWorkspaceScroll } from "../../shared/ui/movement";
import { useRef } from "react";
import { useNavigationDrawer } from "../../shared/ui/use-navigation-drawer";
import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import { BookOpen, GraduationCap, LayoutDashboard, LogOut, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  getSessionTenantLabel,
  hasSessionPermission,
} from "../../features/session/api/session.api";
import { useSession } from "../../features/session/model/session-provider";
import { SidebarAccount } from "../../features/session/ui/sidebar-account";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { ACADEMIC_WORKSPACE_ROLE_CODES } from "../../features/session/model/role-groups";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { SelectedAcademicYearProvider } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { SelectedCampusProvider } from "../../features/tenant-settings/model/selected-campus-provider";
import { WorkspaceBrand, WorkspaceHeader } from "./workspace-header";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { cn } from "../../shared/ui/utils";

const serviceRoles = ["HR_MANAGER", "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN"] as const;
const academicWorkspaceRoles = new Set(ACADEMIC_WORKSPACE_ROLE_CODES);
type ServiceRole = (typeof serviceRoles)[number];

const roleLabels: Record<ServiceRole, string> = {
  HR_MANAGER: "HR Manager",
  LIBRARIAN: "Librarian",
  TRANSPORT_MANAGER: "Transport Manager",
  HOSTEL_WARDEN: "Hostel Warden",
};

function getServiceRoles(session: ReturnType<typeof useSession>["session"]): ServiceRole[] {
  const assignedCodes = new Set(
    [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
      .filter((code): code is string => Boolean(code))
      .map((code) => code.trim().toUpperCase()),
  );
  return serviceRoles.filter((code) => assignedCodes.has(code));
}

export function ServiceRoleLayout() {
  return (
    <SelectedCampusProvider scopedRoleCodes={serviceRoles}>
      <SelectedAcademicYearProvider>
        <ServiceRoleWorkspace />
      </SelectedAcademicYearProvider>
    </SelectedCampusProvider>
  );
}

function ServiceRoleWorkspace() {
  const { session } = useSession();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const scrollRegion = useRef<HTMLDivElement>(null);
  useWorkspaceScroll(scrollRegion);
  const navigationDrawer = useNavigationDrawer(mobileOpen, setMobileOpen, 768);
  const serviceRoleCodes = getServiceRoles(session);
  const roleLabel = serviceRoleCodes.map((role) => roleLabels[role]).join(" · ");
  const assignedRoleCodes = new Set(
    [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
      .filter((code): code is string => Boolean(code))
      .map((code) => code.trim().toUpperCase()),
  );
  const canOpenAcademicWorkspace = [...academicWorkspaceRoles].some((code) =>
    assignedRoleCodes.has(code),
  );
  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const {
    name: institutionName,
    logoUrl,
    logoLoading,
    logoError,
  } = useInstitutionBranding(tenantId);
  const memberPhoto = useMemberProfilePhoto(session?.user.profilePhotoFileId);

  const canReadStudents =
    serviceRoleCodes.some((role) => role !== "HR_MANAGER") &&
    hasSessionPermission(session, "academics.student.directory.read");
  const canReadStaff =
    serviceRoleCodes.includes("HR_MANAGER") &&
    hasSessionPermission(session, "identity.employee.read");
  const navigation = useMemo(
    () => [
      { to: "/operations/dashboard", label: "Overview", icon: LayoutDashboard },
      ...(canReadStudents
        ? [{ to: "/operations/students", label: "Student Lookup", icon: GraduationCap }]
        : []),
      ...(canReadStaff
        ? [{ to: "/operations/staff", label: "Staff Directory", icon: UsersRound }]
        : []),
      ...(canOpenAcademicWorkspace
        ? [{ to: "/workspace/dashboard", label: "Academic workspace", icon: BookOpen }]
        : []),
    ],
    [canOpenAcademicWorkspace, canReadStaff, canReadStudents],
  );

  useEffect(() => setMobileOpen(false), [location.pathname]);

  if (!serviceRoleCodes.length) return <Navigate to="/workspace-unavailable" replace />;

  if (location.pathname.startsWith("/operations/students") && !canReadStudents) {
    return <Navigate to="/operations/dashboard" replace />;
  }
  if (location.pathname.startsWith("/operations/staff") && !canReadStaff) {
    return <Navigate to="/operations/dashboard" replace />;
  }
  if (
    location.pathname === "/operations/staff/new" &&
    !hasSessionPermission(session, "identity.employee.create")
  ) {
    return <Navigate to="/operations/dashboard" replace />;
  }

  const tenantLabel =
    institutionName ?? getSessionTenantLabel(session?.selectedTenant ?? session?.tenant ?? null);

  return (
    <TooltipProvider>
      <div className="flex h-screen h-dvh min-h-0 w-full overflow-hidden bg-slate-50">
        {mobileOpen ? (
          <button
            className="fixed inset-0 z-30 bg-slate-900/50 md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        ) : null}
        <aside
          ref={navigationDrawer}
          tabIndex={-1}
          role={mobileOpen ? "dialog" : undefined}
          aria-modal={mobileOpen || undefined}
          aria-label="Workspace navigation"
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-xl transition-transform duration-200",
            "md:visible md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "invisible -translate-x-full",
          )}
        >
          <WorkspaceBrand name={tenantLabel} logo={logoUrl} onClose={() => setMobileOpen(false)} />
          <nav
            className="sidebar-scroll-region min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-y-contain px-3 py-4"
            aria-label="Operations navigation"
          >
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/operations/dashboard"}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-brand-600 text-white"
                      : "text-slate-200 hover:bg-slate-800 hover:text-white",
                  )
                }
              >
                <Icon size={16} className="shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-slate-800 p-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/60 p-2">
              <SidebarAccount user={session?.user} roleLabel={roleLabel} photo={memberPhoto} />
              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    href="/logout"
                    aria-label="Sign out"
                    className="rounded p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                  >
                    <LogOut size={15} />
                  </a>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <WorkspaceHeader
            profilePath="/operations/profile"
            onOpenNavigation={() => setMobileOpen(true)}
            photo={memberPhoto}
            searchItems={navigation.map(({ to, label }) => ({ to, label, category: "Operations" }))}
          />
          <div
            ref={scrollRegion}
            aria-label="Page content"
            className="app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-4 sm:p-5 md:p-6"
            tabIndex={0}
          >
            <RouteContentBoundary resetKey={`${location.pathname}${location.search}`}>
              <InstitutionLetterhead.Provider
                value={{ logoLoading, logoError, name: tenantLabel, logoUrl: logoUrl }}
              >
                <Outlet />
              </InstitutionLetterhead.Provider>
            </RouteContentBoundary>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
