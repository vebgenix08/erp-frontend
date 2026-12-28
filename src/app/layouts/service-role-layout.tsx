import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  getSessionTenantLabel,
  hasSessionPermission,
} from "../../features/session/api/session.api";
import { useSession } from "../../features/session/model/session-provider";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { ACADEMIC_WORKSPACE_ROLE_CODES } from "../../features/session/model/role-groups";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { SelectedAcademicYearProvider } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { SelectedCampusProvider } from "../../features/tenant-settings/model/selected-campus-provider";
import { OperatingAcademicYearControl, OperatingCampusControl } from "./operating-context-controls";
import { Avatar, AvatarFallback, AvatarImage } from "../../shared/ui/avatar";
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
  const serviceRoleCodes = getServiceRoles(session);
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
  const userName = session?.user.fullName?.trim() || session?.user.email?.split("@")[0] || "Member";
  const userInitial = userName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-xl transition-transform duration-200",
            "md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-800 px-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-800 text-white">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${tenantLabel} logo`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <BookOpen size={18} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{tenantLabel}</p>
              <p className="truncate text-xs text-slate-400">Institution workspace</p>
            </div>
            <button
              className="rounded p-1 text-slate-300 hover:bg-slate-800 md:hidden"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
          <div className="border-b border-slate-800 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Assigned role
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-white">
              {serviceRoleCodes.map((role) => roleLabels[role]).join(" · ")}
            </p>
          </div>
          <nav
            className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 py-3"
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
              <Avatar className="h-8 w-8 shrink-0 rounded-md">
                {memberPhoto ? <AvatarImage src={memberPhoto} alt={`${userName} profile`} /> : null}
                <AvatarFallback className="rounded-md bg-brand-600 text-xs font-bold text-white">
                  {userInitial}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{userName}</p>
                <p className="truncate text-xs text-slate-400">
                  {serviceRoleCodes.map((role) => roleLabels[role]).join(" · ")}
                </p>
              </div>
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
          <header className="z-20 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4 lg:flex-nowrap lg:py-0">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={19} />
              </button>
              <OperatingCampusControl compact />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <OperatingAcademicYearControl compact />
              <div className="hidden max-w-36 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 sm:flex">
                <Avatar className="h-7 w-7 rounded-md">
                  {memberPhoto ? (
                    <AvatarImage src={memberPhoto} alt={`${userName} profile`} />
                  ) : null}
                  <AvatarFallback className="rounded-md bg-brand-600 text-[10px] font-bold text-white">
                    {userInitial}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate text-xs font-semibold text-slate-800">{userName}</span>
              </div>
            </div>
          </header>
          <div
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
