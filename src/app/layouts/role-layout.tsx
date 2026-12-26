import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import {
  BadgeIndianRupee,
  BookOpenCheck,
  ClipboardCheck,
  FileSearch,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  School,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  type NavLinkRenderProps,
} from "react-router-dom";
import { useSession } from "../../features/session/model/session-provider";
import {
  getSessionDashboardPath,
  hasSessionPermission,
  isTenantCapabilityEnabled,
} from "../../features/session/api/session.api";
import { SelectedAcademicYearProvider } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { SelectedCampusProvider } from "../../features/tenant-settings/model/selected-campus-provider";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { OperatingAcademicYearControl, OperatingCampusControl } from "./operating-context-controls";
import { cn } from "../../shared/ui/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../../shared/ui/avatar";
import { Button } from "../../shared/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { SidebarSection } from "../../shared/ui/sidebar-section";

type PortalLink = readonly [to: string, label: string, icon: LucideIcon];
type PortalDefinition = {
  label: string;
  color: string;
  accentOpen: string;
  accentFallback: string;
  links: readonly PortalLink[];
};

const portalLinkPermissions: Readonly<Record<string, readonly string[]>> = {
  "/accountant/dashboard": ["finance.dashboard.read"],
  // Fee-order visibility is independent from payment-collection access.
  // The workspace renders a read-only notice when collection is not granted.
  "/accountant/collections": ["finance.fee-order.read"],
  "/accountant/outstanding": ["finance.fee-order.read"],
  "/accountant/receipts": ["finance.payment.read", "finance.receipt.read"],
  "/accountant/reconciliation": ["finance.reconciliation.manage"],
  "/accountant/students": ["academics.student.read"],
  "/admissions/enquiries": ["admissions.enquiry.read"],
  "/admissions/applications": ["admissions.application.read"],
};

const portalDefinitions: Record<"accountant" | "admissions", PortalDefinition> = {
  accountant: {
    label: "Accountant",
    color: "bg-violet-600",
    accentOpen: "bg-violet-50 text-violet-700",
    accentFallback: "bg-violet-100 text-violet-700",
    links: [
      ["/accountant/dashboard", "Finance Overview", LayoutDashboard],
      ["/accountant/collections", "Fee Collections", BadgeIndianRupee],
      ["/accountant/outstanding", "Outstanding Fees", FileSearch],
      ["/accountant/receipts", "Receipts", FileText],
      ["/accountant/reconciliation", "Reconciliation", RefreshCw],
      ["/accountant/students", "Student Directory", UsersRound],
    ],
  },
  admissions: {
    label: "Admission Officer",
    color: "bg-sky-600",
    accentOpen: "bg-sky-50 text-sky-700",
    accentFallback: "bg-sky-100 text-sky-700",
    links: [
      ["/admissions/enquiries", "Enquiries", FileSearch],
      ["/admissions/applications", "Applications", ClipboardCheck],
    ],
  },
};

const accountantAdmissionsLinks = [
  ["/accountant/admissions/enquiries", "Admission Enquiries", FileSearch],
  ["/accountant/admissions/applications", "Student Applications", ClipboardCheck],
  ["/accountant/admissions/admitted-students", "Admitted Students", GraduationCap],
] as const;

const accountantAcademicLinks = [
  {
    to: "/accountant/academics/setup",
    label: "Academic Structure",
    icon: School,
    capability: "ACADEMICS" as const,
    permissions: ["academics.structure.manage"],
  },
  {
    to: "/accountant/academics/classes",
    label: "Classes & Sections",
    icon: GraduationCap,
    capability: "ACADEMICS" as const,
    permissions: ["academics.classes.create", "academics.classes.update"],
  },
  {
    to: "/accountant/exams/setup",
    label: "Class Tests & Assessments",
    icon: BookOpenCheck,
    capability: "EXAMS_RESULTS" as const,
    permissions: ["academics.assessment.manage"],
  },
] as const;

export function RoleLayout() {
  return (
    <SelectedCampusProvider>
      <SelectedAcademicYearProvider>
        <RoleWorkspace />
      </SelectedAcademicYearProvider>
    </SelectedCampusProvider>
  );
}

function RoleWorkspace() {
  const { session } = useSession();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const {
    name: institutionName,
    logoUrl: institutionLogo,
    logoLoading,
    logoError,
  } = useInstitutionBranding(tenantId);
  const memberPhoto = useMemberProfilePhoto(session?.user.profilePhotoFileId);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const prefix = location.pathname.split("/")[1] as keyof typeof portalDefinitions;
  const portal = portalDefinitions[prefix] ?? portalDefinitions.accountant;
  const profilePath = prefix === "admissions" ? "/admissions/profile" : "/accountant/profile";
  const userName =
    session?.user.fullName?.trim() || session?.user.email?.split("@")[0] || portal.label;
  const userInitial = userName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const requiredRole: Partial<Record<keyof typeof portalDefinitions, string>> = {
    accountant: "ACCOUNTANT",
    admissions: "ADMISSION_OFFICER",
  };
  const expectedRole = requiredRole[prefix];
  const hasPortalRole =
    session?.user.role?.trim().toUpperCase() === expectedRole ||
    Boolean(
      expectedRole &&
        session?.user.roles.some((role) => role.code.trim().toUpperCase() === expectedRole),
    );
  if (!hasPortalRole) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }
  const requiredCapability = prefix === "accountant" ? "FINANCE" : "ADMISSIONS";
  if (!isTenantCapabilityEnabled(session, requiredCapability)) {
    return <Navigate to="/workspace-unavailable" replace />;
  }
  const admissionsEnabled = isTenantCapabilityEnabled(session, "ADMISSIONS");
  const portalLinks = portal.links.filter(([to]) =>
    (portalLinkPermissions[to] ?? []).every((permission) =>
      hasSessionPermission(session, permission),
    ),
  );
  const admissionsLinks = accountantAdmissionsLinks.filter(([to]) =>
    hasSessionPermission(
      session,
      to.endsWith("/enquiries") ? "admissions.enquiry.read" : "admissions.application.read",
    ),
  );
  const academicLinks = accountantAcademicLinks
    .filter(
      (link) =>
        isTenantCapabilityEnabled(session, link.capability) &&
        link.permissions.some((permission) => hasSessionPermission(session, permission)),
    )
    .map(({ to, label, icon }) => [to, label, icon] as const);
  const isAccountantAdmissionsRoute =
    prefix === "accountant" && location.pathname.startsWith("/accountant/admissions/");
  if (isAccountantAdmissionsRoute) {
    const permission = location.pathname.includes("/enquiries")
      ? "admissions.enquiry.read"
      : "admissions.application.read";
    if (!admissionsEnabled || !hasSessionPermission(session, permission)) {
      return <Navigate to="/accountant/dashboard" replace />;
    }
  }
  const accountantAcademicRoute =
    prefix === "accountant" &&
    accountantAcademicLinks.find((link) => location.pathname.startsWith(link.to));
  if (
    accountantAcademicRoute &&
    (!isTenantCapabilityEnabled(session, accountantAcademicRoute.capability) ||
      !accountantAcademicRoute.permissions.some((permission) =>
        hasSessionPermission(session, permission),
      ))
  ) {
    return <Navigate to="/accountant/dashboard" replace />;
  }
  if (
    prefix === "accountant" &&
    location.pathname.startsWith("/accountant/students") &&
    (!isTenantCapabilityEnabled(session, "STUDENT_MANAGEMENT") ||
      !hasSessionPermission(session, "academics.student.read"))
  ) {
    return <Navigate to="/accountant/dashboard" replace />;
  }
  const navigationGroups: Array<{ label: string; links: readonly PortalLink[] }> = [
    {
      label: prefix === "accountant" ? "Finance operations" : "Admissions",
      links: portalLinks,
    },
    ...(prefix === "accountant" && admissionsEnabled && admissionsLinks.length
      ? [{ label: "Admissions", links: admissionsLinks }]
      : []),
    ...(prefix === "accountant" && academicLinks.length
      ? [{ label: "Academic administration", links: academicLinks }]
      : []),
  ];
  const requestedPortalLink = portal.links.find(([to]) => location.pathname.startsWith(to));
  if (requestedPortalLink && !portalLinks.some(([to]) => to === requestedPortalLink[0])) {
    const firstAllowedPath = navigationGroups.flatMap((group) => group.links)[0]?.[0];
    return <Navigate to={firstAllowedPath ?? "/workspace-unavailable"} replace />;
  }
  if (prefix === "admissions" && !navigationGroups.some((group) => group.links.length)) {
    return <Navigate to="/workspace-unavailable" replace />;
  }
  const active = navigationGroups
    .flatMap((group) => group.links)
    .find(([to]) => location.pathname.startsWith(to));

  return (
    <TooltipProvider>
      <div className="flex h-screen h-dvh min-h-0 w-full overflow-hidden bg-slate-50">
        {/* Mobile scrim */}
        {mobileOpen && (
          <button
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-xl transition-transform duration-200",
            "md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Brand */}
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-800/80 bg-slate-950/40 px-4">
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded text-white shadow-sm",
                portal.color,
              )}
            >
              {institutionLogo ? (
                <img
                  src={institutionLogo}
                  alt={`${institutionName ?? "Institution"} logo`}
                  className="h-full w-full bg-white object-contain p-0.5"
                />
              ) : (
                <GraduationCap size={18} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold leading-tight text-white">
                {institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
              </p>
              <p className="truncate text-xs font-medium text-slate-400">
                {portal.label} workspace
              </p>
            </div>
            <button
              className={cn(
                "rounded-md p-1 text-slate-200 hover:bg-slate-800 hover:text-white md:hidden",
              )}
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation */}
          <nav className="sidebar-scroll-region min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-y-contain px-3 py-4">
            {navigationGroups.map((group) => {
              const activeGroup = group.links.some(([to]) => location.pathname.startsWith(to));
              return (
                <SidebarSection key={group.label} label={group.label} active={activeGroup}>
                  {group.links.map(([to, label, Icon]) => (
                    <NavLink
                      key={to}
                      to={to}
                      className={({ isActive }: NavLinkRenderProps) =>
                        cn(
                          "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 transition-colors",
                          isActive
                            ? "bg-brand-600 font-semibold text-white shadow-sm"
                            : "text-slate-100 hover:bg-slate-800 hover:text-white",
                        )
                      }
                    >
                      <Icon size={17} className="shrink-0" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </SidebarSection>
              );
            })}
          </nav>

          {/* User section */}
          <div className="border-t border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-2 py-2">
              <Avatar className="h-8 w-8 shrink-0">
                {memberPhoto ? (
                  <AvatarImage
                    src={memberPhoto}
                    alt={`${session?.user.email ?? portal.label} profile`}
                  />
                ) : null}
                <AvatarFallback className={cn("text-xs", portal.accentFallback)}>
                  {userInitial || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{userName}</p>
                <p className="truncate text-xs text-slate-400">{session?.user.email}</p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    className={cn("text-slate-200 hover:bg-slate-500 hover:text-white")}
                  >
                    <a href="/logout" aria-label="Sign out">
                      <LogOut size={15} />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Topbar */}
          <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-3 py-2 shadow-sm sm:px-4 lg:h-16 lg:flex-nowrap lg:py-0">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={20} />
              </button>
              <h1 className="max-w-[35vw] min-w-0 truncate text-base font-semibold leading-tight text-slate-900 lg:max-w-[240px]">
                {location.pathname.endsWith("/profile")
                  ? "My profile"
                  : (active?.[1] ?? "Workspace")}
              </h1>
              <div className="hidden min-w-0 lg:block">
                <OperatingCampusControl compact />
              </div>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <OperatingAcademicYearControl compact />
              <Link
                to={profilePath}
                aria-label="Open profile"
                title="Open profile"
                className="grid h-10 w-10 place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <Avatar className="h-8 w-8 shrink-0">
                  {memberPhoto ? (
                    <AvatarImage
                      src={memberPhoto}
                      alt={`${session?.user.fullName ?? session?.user.email ?? "Member"} profile`}
                    />
                  ) : null}
                  <AvatarFallback className="bg-slate-100 text-slate-700">
                    {session?.user.fullName?.slice(0, 1).toUpperCase() ??
                      session?.user.email?.slice(0, 1).toUpperCase() ??
                      "U"}
                  </AvatarFallback>
                </Avatar>
              </Link>
            </div>
            <div className="order-3 w-full lg:hidden">
              <OperatingCampusControl compact />
            </div>
          </header>

          {/* Content */}
          <div
            aria-label="Page content"
            className="app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-5"
            tabIndex={0}
          >
            <RouteContentBoundary resetKey={`${location.pathname}${location.search}`}>
              <InstitutionLetterhead.Provider
                value={{
                  logoLoading,
                  logoError,
                  name: institutionName ?? session?.tenant?.displayName,
                  logoUrl: institutionLogo,
                }}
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
