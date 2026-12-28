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
  Menu,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  UserRoundCog,
  UsersRound,
  X,
  CreditCard,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  type NavLinkRenderProps,
} from "react-router-dom";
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
import { OperatingAcademicYearControl, OperatingCampusControl } from "./operating-context-controls";
import { cn } from "../../shared/ui/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../../shared/ui/avatar";
import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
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
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdSearch, setCmdSearch] = useState("");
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

  // Keyboard shortcut handler for Ctrl + K or Cmd + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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

  const filteredSearch = cmdSearch.trim()
    ? allSearchItems.filter((item) =>
        `${item.label} ${item.category}`.toLowerCase().includes(cmdSearch.trim().toLowerCase()),
      )
    : allSearchItems;

  const tenantLabel =
    institutionName ?? getSessionTenantLabel(session?.selectedTenant ?? session?.tenant ?? null);

  const userEmail = session?.user.email ?? "Admin";
  const userName = session?.user.fullName?.trim() || userEmail.split("@")[0] || "Tenant Admin";
  const userInitial = userName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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

        {/* Global Command Palette Modal (Ctrl + K) */}
        {cmdOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/50 backdrop-blur-xs">
            <div
              className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-4 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-slate-400 min-w-0 flex-1">
                  <Search className="h-4 w-4 shrink-0" />
                  <Input
                    autoFocus
                    value={cmdSearch}
                    onChange={(e) => setCmdSearch(e.target.value)}
                    placeholder="Search pages, modules, or actions... (Esc to close)"
                    className="border-none shadow-none h-8 text-xs focus-visible:ring-0 pl-0"
                  />
                </div>
                <button
                  onClick={() => setCmdOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1 py-1">
                {filteredSearch.map((item) => (
                  <button
                    key={item.to}
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdSearch("");
                      navigate(item.to);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-all text-left"
                  >
                    <span>{item.label}</span>
                    <span className="text-[10px] font-normal text-slate-400">{item.category}</span>
                  </button>
                ))}
                {!filteredSearch.length && (
                  <div className="py-8 text-center text-xs text-slate-400 font-medium">
                    No results found for "{cmdSearch}"
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Shared dark navy sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-xl transition-transform duration-200",
            "md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Brand header */}
          <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-800/80 bg-slate-950/40 px-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-800 p-0.5 text-brand-400 shadow-xs">
              {institutionLogo ? (
                <img
                  src={institutionLogo}
                  alt={`${tenantLabel} logo`}
                  className="h-full w-full object-contain rounded-lg"
                />
              ) : (
                <GraduationCap size={18} className="text-white" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white leading-tight">{tenantLabel}</p>
              <p className="truncate text-xs font-medium text-slate-400">Enterprise ERP</p>
            </div>
            <button
              className="rounded p-1 text-slate-200 hover:bg-slate-800 hover:text-white md:hidden"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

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
                  <SidebarGroup
                    categoryLabel="Examinations"
                    links={visibleExamCoordinatorLinks}
                    defaultOpen
                  />
                ) : null}
              </div>
            ) : (
              <div className="space-y-3.5">
                {admissionsEnabled && visibleAdmissionsLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Admissions"
                    links={visibleAdmissionsLinks}
                    defaultOpen={location.pathname.startsWith("/admin/admissions")}
                  />
                ) : null}

                {visiblePeopleLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Students & staff"
                    links={visiblePeopleLinks}
                    defaultOpen={
                      location.pathname.startsWith("/admin/staff") ||
                      location.pathname.startsWith("/admin/students")
                    }
                  />
                ) : null}

                {visibleAcademicOperationsLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Academic operations"
                    links={visibleAcademicOperationsLinks}
                    defaultOpen={location.pathname.startsWith("/admin/student-documents")}
                  />
                ) : null}

                {visibleExamLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Examinations & assessments"
                    links={visibleExamLinks}
                    defaultOpen={
                      location.pathname.startsWith("/admin/exams") ||
                      location.pathname.startsWith("/admin/examinations")
                    }
                  />
                ) : null}

                {financeEnabled && visibleFinanceLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Finance"
                    links={visibleFinanceLinks}
                    defaultOpen={location.pathname.startsWith("/admin/finance")}
                  />
                ) : null}

                <SidebarGroup
                  categoryLabel="Settings"
                  links={[
                    ...visibleSetupLinks,
                    ...visibleAcademicSetupLinks,
                    ...visibleAdministrationLinks,
                    ...visibleAccessLinks,
                  ]}
                  defaultOpen={
                    location.pathname.startsWith("/admin/setup/campuses") ||
                    location.pathname.startsWith("/admin/setup/academic") ||
                    location.pathname.startsWith("/admin/academics") ||
                    location.pathname.startsWith("/admin/setup/numbering") ||
                    location.pathname.startsWith("/admin/setup/templates") ||
                    location.pathname.startsWith("/admin/setup/notifications") ||
                    location.pathname.startsWith("/admin/access")
                  }
                />
                {visibleReportLinks.length ? (
                  <SidebarGroup
                    categoryLabel="Reports"
                    links={visibleReportLinks}
                    defaultOpen={location.pathname.startsWith("/admin/reports")}
                  />
                ) : null}
              </div>
            )}
          </nav>

          {/* User Account Info Footer */}
          <div className="border-t border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/60 p-2">
              <Avatar className="h-7 w-7 shrink-0 rounded-md">
                {memberPhoto ? (
                  <AvatarImage src={memberPhoto} alt={`${userEmail} profile`} />
                ) : null}
                <AvatarFallback className="bg-brand-600 text-white text-xs font-bold">
                  {userInitial}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white leading-none">{userName}</p>
                <p className="truncate text-xs text-slate-400 font-mono mt-0.5">{userEmail}</p>
              </div>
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
          {/* Topbar Header with Backdrop Blur */}
          <header className="z-20 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-2 border-b border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur-md sm:px-4 lg:h-16 lg:flex-nowrap lg:py-0">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={19} />
              </button>
              <OperatingCampusControl compact />
            </div>

            {/* Search, year, and profile stay grouped on the right. */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {/* Command Palette Quick Button */}
              <button
                onClick={() => setCmdOpen(true)}
                aria-label="Quick Search"
                className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-500 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50/80 lg:flex"
              >
                <Search className="h-4 w-4 text-slate-400" />
                <span className="hidden xl:inline">Quick Search...</span>
                <kbd className="hidden rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 xl:inline">
                  Ctrl K
                </kbd>
              </button>

              <OperatingAcademicYearControl compact />

              {/* User Profile Pill in Top Right */}
              <NavLink
                to="/admin/profile"
                className="flex h-10 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold shadow-2xs hover:bg-slate-50/80 hover:border-slate-300 transition-all shrink-0"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-600 text-white font-extrabold text-[11px] shadow-xs">
                  {memberPhoto ? (
                    <img
                      src={memberPhoto}
                      alt={`${userEmail} profile`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    userInitial
                  )}
                </span>
                <div className="hidden md:flex flex-col text-left min-w-0">
                  <span className="text-[11px] font-bold text-slate-800 leading-none truncate max-w-[130px]">
                    {userName}
                  </span>
                </div>
              </NavLink>
            </div>
          </header>

          {/* Content Area */}
          <div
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
  defaultOpen,
  links,
}: {
  categoryLabel: string;
  defaultOpen: boolean;
  links: readonly NavTuple[];
}) {
  const location = useLocation();
  const active = links.some(([to]) => location.pathname.startsWith(to));

  return (
    <SidebarSection label={categoryLabel} active={active} defaultOpen={defaultOpen}>
      {links.map(([to, text, Icon]) => (
        <NavLink
          key={to}
          to={to}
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
          <span className="truncate">{text}</span>
        </NavLink>
      ))}
    </SidebarSection>
  );
}
