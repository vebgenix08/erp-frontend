import { useWorkspaceScroll } from "../../shared/ui/movement";
import { useRef } from "react";
import { useNavigationDrawer } from "../../shared/ui/use-navigation-drawer";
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
  RefreshCw,
  School,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, type NavLinkRenderProps } from "react-router-dom";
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
import { WorkspaceBrand, WorkspaceHeader } from "./workspace-header";
import { cn } from "../../shared/ui/utils";
import { Button } from "../../shared/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { SidebarSection } from "../../shared/ui/sidebar-section";
import { SidebarAccount } from "../../features/session/ui/sidebar-account";

type PortalLink = readonly [to: string, label: string, icon: LucideIcon];
type PortalDefinition = {
  label: string;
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
  const scrollRegion = useRef<HTMLDivElement>(null);
  useWorkspaceScroll(scrollRegion);
  const navigationDrawer = useNavigationDrawer(mobileOpen, setMobileOpen, 768);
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
  const portalLinks = portal.links.filter(
    ([to]) =>
      (to !== "/accountant/students" || isTenantCapabilityEnabled(session, "STUDENT_MANAGEMENT")) &&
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
  const searchItems = navigationGroups.flatMap((group) =>
    group.links.map(([to, label]) => ({ to, label, category: group.label })),
  );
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
          <WorkspaceBrand
            name={institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
            logo={institutionLogo}
            onClose={() => setMobileOpen(false)}
          />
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
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/60 p-2">
              <SidebarAccount user={session?.user} roleLabel={portal.label} photo={memberPhoto} />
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
          <WorkspaceHeader
            onOpenNavigation={() => setMobileOpen(true)}
            profilePath={profilePath}
            photo={memberPhoto}
            searchItems={searchItems}
          />
          {/* Content */}
          <div
            ref={scrollRegion}
            aria-label="Page content"
            className="app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-5 md:p-6"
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
