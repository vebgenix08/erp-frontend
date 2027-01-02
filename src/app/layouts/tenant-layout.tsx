import { useWorkspaceScroll } from "../../shared/ui/movement";
import { useRef } from "react";
import { useNavigationDrawer } from "../../shared/ui/use-navigation-drawer";
import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import {
  BadgeIndianRupee,
  Bell,
  BookOpen,
  Building2,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  ChartNoAxesCombined,
  FileSearch,
  FileText,
  GraduationCap,
  Hash,
  KeyRound,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UserRoundCog,
  UsersRound,
  CreditCard,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, type NavLinkRenderProps } from "react-router-dom";
import {
  getSessionTenantLabel,
  isTenantCapabilityEnabled,
} from "../../features/session/api/session.api";
import { hasSessionPermission } from "../../features/session/api/session.api";
import { useSession } from "../../features/session/model/session-provider";
import { SelectedAcademicYearProvider } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { SelectedCampusProvider } from "../../features/tenant-settings/model/selected-campus-provider";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import {
  getDisabledTenantCapabilityForPath,
  isExamCoordinatorPathAllowed,
  isTenantPathEnabled,
  isTenantSidebarLinkActive,
} from "./tenant-navigation";
import { WorkspaceBrand, WorkspaceHeader } from "./workspace-header";
import { cn } from "../../shared/ui/utils";
import { SidebarAccount } from "../../features/session/ui/sidebar-account";
import { Button } from "../../shared/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { SidebarSection } from "../../shared/ui/sidebar-section";

export function TenantLayout() {
  return (
    <SelectedCampusProvider>
      <SelectedAcademicYearProvider>
        <TenantWorkspace />
      </SelectedAcademicYearProvider>
    </SelectedCampusProvider>
  );
}

function TenantWorkspace() {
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
  const financeEnabled = isTenantCapabilityEnabled(session, "FINANCE");
  const admissionsEnabled = isTenantCapabilityEnabled(session, "ADMISSIONS");
  const isExamCoordinator = session?.user.role?.trim().toUpperCase() === "EXAM_COORDINATOR";

  useEffect(() => setMobileOpen(false), [location.pathname]);

  if (isExamCoordinator && !isExamCoordinatorPathAllowed(location.pathname)) {
    return <Navigate to="/admin/examinations" replace />;
  }
  const disabledRouteCapability = getDisabledTenantCapabilityForPath(
    location.pathname,
    session?.capabilities,
  );
  if (disabledRouteCapability) {
    return (
      <Navigate
        to="/workspace-unavailable"
        replace
        state={{ reason: "TENANT_CAPABILITY_DISABLED", capability: disabledRouteCapability }}
      />
    );
  }

  const dashboardLink = ["/admin/dashboard", "Institution Health", LayoutDashboard] as const;

  const setupLinks = [
    ["/admin/setup/campuses", "Campuses", Building2],
    ["/admin/academics/class-setup", "Class Setup", CalendarRange],
  ] as const;

  const academicSetupLink = [
    ["/admin/setup/academic-structure", "Academic Setup", BookOpen],
  ] as const;

  const examLinks = [
    ["/admin/examinations", "Examination Management", ClipboardCheck],
    ["/admin/examinations/schemes", "Examination Schemes", ShieldCheck],
    ["/admin/examinations/reports", "Examination Reports", ClipboardList],
    ["/admin/exams/setup", "Class Tests & Assessments", BookOpen],
  ] as const;

  const examCoordinatorLinks = [
    ["/admin/examinations", "Examination Management", ClipboardCheck],
    ["/admin/examinations/schemes", "Examination Schemes", ShieldCheck],
    ["/admin/examinations/reports", "Examination Reports", ClipboardList],
    ["/examinations/results", "Results & approvals", FileSearch],
  ] as const;

  const administrationLinks = [
    ["/admin/setup/numbering", "Numbering", Hash],
    ["/admin/setup/templates", "Templates", FileText],
    ["/admin/setup/notifications", "Notifications", Bell],
  ] as const;

  const reportLinks = [["/admin/reports", "Reports", ChartNoAxesCombined]] as const;

  const financeLinks = [
    ["/admin/finance/dashboard", "Finance Overview", BadgeIndianRupee],
    ["/admin/finance/setup", "Finance Setup", Settings2],
    ["/admin/finance/online-payments", "Online Payments", CreditCard],
    ["/admin/finance/collections", "Fee Collections", BadgeIndianRupee],
    ["/admin/finance/general-charges", "Additional Fees", FileText],
    ["/admin/finance/outstanding", "Outstanding Fees", FileSearch],
    ["/admin/finance/receipts", "Receipts Register", FileText],
    ["/admin/finance/receipt-template", "Receipt Template", FileText],
    ["/admin/finance/reconciliation", "Bank Reconciliation", RefreshCw],
  ] as const;

  const peopleLinks = [
    ["/admin/students", "Students Directory", GraduationCap],
    ["/admin/staff", "Staff Directory", UsersRound],
  ] as const;

  const academicOperationsLinks = [
    ["/admin/student-documents", "Certificates & ID Cards", FileText],
    ["/admin/academic-promotions", "Academic Promotion", GraduationCap],
    ["/admin/campus-transfers", "Campus Transfers", RefreshCw],
  ] as const;

  const admissionsLinks = [
    ["/admin/admissions/enquiries", "Admission Enquiries", FileSearch],
    ["/admin/admissions/applications", "Student Applications", ClipboardCheck],
    ["/admin/admissions/admitted-students", "Admitted Students", GraduationCap],
  ] as const;

  const accessLinks = [
    ["/admin/access/users", "User Management", UserRoundCog],
    ["/admin/access/roles", "Role Management", ShieldCheck],
    ["/admin/access/permissions", "Permissions Matrix", KeyRound],
  ] as const;

  const visibleSetupLinks = setupLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleAcademicSetupLinks = academicSetupLink.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleExamLinks = examLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleExamCoordinatorLinks = examCoordinatorLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleAdministrationLinks = administrationLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleReportLinks = reportLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleFinanceLinks = financeLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visiblePeopleLinks = peopleLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleAcademicOperationsLinks = academicOperationsLinks.filter(
    ([to]) =>
      (to !== "/admin/academic-promotions" ||
        (hasSessionPermission(session, "academics.enrollment.create") &&
          hasSessionPermission(session, "academics.student.read"))) &&
      isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleAdmissionsLinks = admissionsLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );
  const visibleAccessLinks = accessLinks.filter(([to]) =>
    isTenantPathEnabled(to, session?.capabilities),
  );

  const allSearchItems = isExamCoordinator
    ? visibleExamCoordinatorLinks.map(([to, label]) => ({ category: "Examinations", label, to }))
    : [
        { category: "Overview", label: dashboardLink[1], to: dashboardLink[0] },
        ...visibleSetupLinks.map(([to, label]) => ({ category: "Settings", label, to })),
        ...visibleAcademicSetupLinks.map(([to, label]) => ({ category: "Settings", label, to })),
        ...visibleExamLinks.map(([to, label]) => ({ category: "Tests & Exams", label, to })),
        ...(financeEnabled
          ? visibleFinanceLinks.map(([to, label]) => ({ category: "Finance", label, to }))
          : []),
        ...visiblePeopleLinks.map(([to, label]) => ({ category: "Students & Staff", label, to })),
        ...visibleAcademicOperationsLinks.map(([to, label]) => ({
          category: "Academic Operations",
          label,
          to,
        })),
        ...(admissionsEnabled
          ? visibleAdmissionsLinks.map(([to, label]) => ({ category: "Admissions", label, to }))
          : []),
        ...visibleAccessLinks.map(([to, label]) => ({ category: "Settings", label, to })),
        ...visibleAdministrationLinks.map(([to, label]) => ({ category: "Settings", label, to })),
        ...visibleReportLinks.map(([to, label]) => ({ category: "Reports", label, to })),
      ];

  const tenantLabel =
    institutionName ?? getSessionTenantLabel(session?.selectedTenant ?? session?.tenant ?? null);

  return (
    <TooltipProvider>
      <div className="flex h-screen h-dvh min-h-0 w-full overflow-hidden bg-slate-50">
        {/* MobileScrim */}
        {mobileOpen && (
          <button
            className="fixed inset-0 z-30 bg-slate-900/60 backdrop-blur-xs md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Shared dark navy sidebar */}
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
            name={tenantLabel}
            logo={institutionLogo}
            onClose={() => setMobileOpen(false)}
          />
          {/* Navigation Items */}
          <nav className="sidebar-scroll-region min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2.5 py-3 space-y-3">
            {/* Dashboard Link */}
            {!isExamCoordinator ? (
              <div>
                <NavLink
                  to={dashboardLink[0]}
                  className={({ isActive }: NavLinkRenderProps) =>
                    cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 transition-colors",
                      isActive
                        ? "bg-brand-600 text-white font-semibold shadow-xs"
                        : "text-slate-100 hover:bg-slate-800 hover:text-white",
                    )
                  }
                >
                  <LayoutDashboard size={16} className="shrink-0" />
                  <span>Institution Health</span>
                </NavLink>
              </div>
            ) : null}

            {/* Categorized ERP Nav Groups */}
            {isExamCoordinator ? (
              <div className="space-y-3.5">
                {visibleExamCoordinatorLinks.length ? (
                  <SidebarGroup categoryLabel="Examinations" links={visibleExamCoordinatorLinks} />
                ) : null}
              </div>
            ) : (
              <div className="space-y-3.5">
                {admissionsEnabled && visibleAdmissionsLinks.length ? (
                  <SidebarGroup categoryLabel="Admissions" links={visibleAdmissionsLinks} />
                ) : null}

                {visiblePeopleLinks.length ? (
                  <SidebarGroup categoryLabel="Students & staff" links={visiblePeopleLinks} />
                ) : null}

                {visibleAcademicOperationsLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Academic operations"
                    links={visibleAcademicOperationsLinks}
                  />
                ) : null}

                {visibleExamLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Examinations & assessments"
                    links={visibleExamLinks}
                  />
                ) : null}

                {financeEnabled && visibleFinanceLinks.length ? (
                  <SidebarGroup categoryLabel="Finance" links={visibleFinanceLinks} />
                ) : null}

                <SidebarGroup
                  categoryLabel="Settings"
                  links={[
                    ...visibleSetupLinks,
                    ...visibleAcademicSetupLinks,
                    ...visibleAdministrationLinks,
                    ...visibleAccessLinks,
                  ]}
                />
                {visibleReportLinks.length ? (
                  <SidebarGroup categoryLabel="Reports" links={visibleReportLinks} />
                ) : null}
              </div>
            )}
          </nav>

          {/* User Account Info Footer */}
          <div className="border-t border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/60 p-2">
              <SidebarAccount
                user={session?.user}
                roleLabel={isExamCoordinator ? "Exam Coordinator" : "Admin"}
                photo={memberPhoto}
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    className="h-6 w-6 text-slate-200 hover:bg-slate-500 hover:text-white"
                  >
                    <a href="/logout" aria-label="Sign out">
                      <LogOut size={14} />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <WorkspaceHeader
            onOpenNavigation={() => setMobileOpen(true)}
            profilePath="/admin/profile"
            photo={memberPhoto}
            searchItems={allSearchItems}
          />
          {/* Content Area */}
          <div
            ref={scrollRegion}
            aria-label="Page content"
            className="app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-5 md:p-6"
            tabIndex={0}
          >
            <RouteContentBoundary resetKey={`${location.pathname}${location.search}`}>
              <InstitutionLetterhead.Provider
                value={{ logoLoading, logoError, name: tenantLabel, logoUrl: institutionLogo }}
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

type NavTuple = readonly [string, string, typeof Settings2];

function SidebarGroup({
  categoryLabel,
  links,
}: {
  categoryLabel: string;
  links: readonly NavTuple[];
}) {
  const location = useLocation();
  const active = links.some(([to]) => location.pathname.startsWith(to));

  return (
    <SidebarSection label={categoryLabel} active={active}>
      {links.map(([to, text, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/admin/examinations"}
          className={({ isActive }: NavLinkRenderProps) =>
            cn(
              "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 transition-colors",
              isTenantSidebarLinkActive(to, location.pathname, isActive)
                ? "bg-brand-600 text-white font-semibold shadow-xs"
                : "text-slate-100 hover:bg-slate-800 hover:text-white",
            )
          }
        >
          <Icon size={14} className="shrink-0" />
          <span className="min-w-0 py-1.5 [overflow-wrap:anywhere]">{text}</span>
        </NavLink>
      ))}
    </SidebarSection>
  );
}
