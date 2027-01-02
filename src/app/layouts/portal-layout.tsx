import { ViewState } from "../../shared/ui/view-state";
import { useWorkspaceScroll, useActiveIndicator } from "../../shared/ui/movement";
import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import { PortalLaunch } from "../../features/portal/ui/portal-launch";
import { PortalRecovery } from "../../shared/ui/portal-recovery";
import { portalReadFailure } from "../../shared/lib/portal-recovery";
import "../../features/portal/ui/portal.css";
import { ConnectionNotice, RecoveryScreen, useOnline } from "../../shared/ui/offline-screen";
import { formatPortalYear, portalInitials } from "../../features/portal/model/portal-format";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardCheck,
  House,
  Wallet,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  User,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
  isTenantCapabilityEnabled,
} from "../../features/session/api/session.api";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { PortalContextProvider } from "../../features/portal/model/portal-context";
import { SidebarAccount } from "../../features/session/ui/sidebar-account";
import { useWorkspaceBack } from "../../shared/navigation/use-workspace-back";
import { usePortalTheme } from "../../features/portal/model/use-portal-theme";
import { usePortalContext } from "../../features/portal/model/use-portal-context";
import {
  getPortalAcademicPath,
  getPortalAcademicPresentation,
} from "../../features/portal/model/portal-academic-context";
import { cn } from "../../shared/ui/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../../shared/ui/avatar";

import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { SidebarSection } from "../../shared/ui/sidebar-section";

export function PortalLayout() {
  const { session } = useSession();
  const role = session?.user.role?.trim().toUpperCase();
  const portalRole: "STUDENT" | "PARENT" = role === "PARENT" ? "PARENT" : "STUDENT";

  if (
    !isTenantCapabilityEnabled(session, "PARENT_STUDENT_PORTAL") ||
    !isTenantCapabilityEnabled(session, "STUDENT_MANAGEMENT")
  ) {
    return (
      <Navigate
        to="/workspace-unavailable"
        replace
        state={{
          reason: "TENANT_CAPABILITY_DISABLED",
          capability: !isTenantCapabilityEnabled(session, "PARENT_STUDENT_PORTAL")
            ? "PARENT_STUDENT_PORTAL"
            : "STUDENT_MANAGEMENT",
        }}
      />
    );
  }

  return (
    <PortalContextProvider role={portalRole}>
      <PortalWorkspace key={`${portalRole}:${session?.user.id ?? ""}`} />
    </PortalContextProvider>
  );
}

function PortalWorkspace() {
  const { theme, chooseTheme, toggleTheme } = usePortalTheme();
  const themeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";
  const online = useOnline();
  const { session } = useSession();
  const location = useLocation();
  const [views] = useState(() => new Map<string, string>());
  const [childDropdownOpen, setChildDropdownOpen] = useState(false);
  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const {
    name: institutionName,
    logoUrl: institutionLogo,
    logoLoading,
    logoError,
  } = useInstitutionBranding(tenantId);
  const {
    selectedStudent,
    availableStudents,
    selectStudent,
    activeRole,
    displayName,
    profilePhotoFileId,
    loading,
    failure,
    retry,
  } = usePortalContext();
  const memberPhoto = useMemberProfilePhoto(
    profilePhotoFileId === undefined
      ? session?.user.profilePhotoFileId
      : (profilePhotoFileId ?? undefined),
  );

  const isStudent = activeRole === "STUDENT";
  const home = isStudent ? "/student/dashboard" : "/parent/dashboard";
  const goBack = useWorkspaceBack(home);
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;
  const portalNavigation = {
    roleLabel: isStudent ? "Student Portal" : "Parent Portal",
    activeNav: "bg-emerald-700 text-white shadow-sm",
    inactiveNav: "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800",
    roleColor: "text-emerald-700",
  };
  const mainRef = useRef<HTMLElement>(null);
  const childButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!childDropdownOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      childButton.current?.focus();
      setChildDropdownOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [childDropdownOpen]);
  useEffect(() => setChildDropdownOpen(false), [location.pathname]);

  useWorkspaceScroll(mainRef, selectedStudent?.studentId);
  const indicator = useActiveIndicator();
  const initials = portalInitials(
    displayName ||
      session?.user.fullName ||
      (isStudent ? selectedStudent?.fullName : "") ||
      (isStudent ? "Student" : "Parent"),
  );

  const resources = {
    to: "/student/learning",
    label: academic?.resourcesLabel ?? "Learning resources",
    icon: BookOpen,
  };
  const notices = {
    to: "/parent/notices",
    label:
      academic?.unitType === "DEGREE" || academic?.unitType === "DIPLOMA"
        ? "Course updates"
        : "Class updates",
    icon: Bell,
  };
  const studentLinks = [
    { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/student/timetable", label: academic?.timetableLabel ?? "Timetable", icon: Calendar },
    { to: "/student/attendance", label: "Attendance", icon: Clock },
    {
      to: "/student/results",
      label: academic?.resultsLabel ?? "Assessments & results",
      icon: GraduationCap,
    },
    resources,
    { to: "/student/fees", label: "Fees and receipts", icon: CreditCard },
    { to: "/student/profile", label: "My profile", icon: User },
  ];

  const parentLinks = [
    { to: "/parent/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/parent/children", label: "My Children", icon: Users },
    { to: "/parent/attendance", label: "Attendance", icon: Clock },
    {
      to: "/parent/results",
      label: academic?.resultsLabel ?? "Academic progress",
      icon: GraduationCap,
    },
    { to: "/parent/fees", label: "Fees and receipts", icon: CreditCard },
    notices,
    { to: "/parent/profile", label: "Parent profile", icon: User },
  ];

  const navigationGroups = isStudent
    ? [
        { label: "Overview", links: studentLinks.slice(0, 1) },
        { label: "Learning", links: studentLinks.slice(1, 5) },
        { label: "Finance", links: studentLinks.slice(5, 6) },
        { label: "Account", links: studentLinks.slice(6) },
      ]
    : [
        { label: "Overview", links: parentLinks.slice(0, 1) },
        { label: "Family & Learning", links: parentLinks.slice(1, 4) },
        { label: "Finance", links: parentLinks.slice(4, 5) },
        { label: "Notices", links: parentLinks.slice(5, 6) },
        { label: "Account", links: parentLinks.slice(6) },
      ];
  const navLinks = navigationGroups.flatMap((group) => group.links);
  const currentLink = navLinks.find((l) => location.pathname.startsWith(l.to));
  const shortcut = isStudent ? resources : notices;
  const mobileLinks = [
    { to: "dashboard", label: "Home", icon: House },
    isStudent
      ? { to: "timetable", label: "Schedule", icon: CalendarDays }
      : { to: "children", label: "Children", icon: Users },
    { to: "attendance", label: "Attendance", icon: ClipboardCheck },
    { to: "results", label: "Results", icon: ChartNoAxesColumn },
    { to: "fees", label: "Fees", icon: Wallet },
  ];
  // Role validation: if logged in role doesn't match active portal path
  const userRole = session?.user.role?.trim().toUpperCase();
  if (
    userRole &&
    userRole !== activeRole &&
    userRole !== "SUPER_ADMIN" &&
    userRole !== "ADMIN" &&
    userRole !== "TENANT_ADMIN"
  ) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }

  if (loading)
    return (
      <PortalLaunch label="Opening your portal…" audience={isStudent ? "student" : "parent"} />
    );
  if (failure)
    return (
      <PortalRecovery
        audience={isStudent ? "student" : "parent"}
        {...portalReadFailure(failure)}
        onRetry={retry}
      />
    );
  if (!selectedStudent)
    return (
      <RecoveryScreen
        kind="unlinked"
        title="No student linked"
        message="Ask your institution to check the account and class assignment."
        secondary={{ href: "/logout", label: "Sign out" }}
      />
    );
  return (
    <div
      data-portal-shell
      className="flex h-dvh w-full overflow-hidden bg-slate-50 font-sans antialiased"
    >
      <aside
        aria-label="Workspace navigation"
        id="portal-sidebar"
        className="relative z-50 hidden w-64 shrink-0 flex-col bg-white text-slate-900 shadow-xl lg:flex"
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 ring-1 ring-white/10 shadow-inner">
            {institutionLogo ? (
              <img
                src={institutionLogo}
                alt={`${institutionName ?? "Institution"} logo`}
                className="h-full w-full object-contain"
              />
            ) : (
              <GraduationCap size={20} className={portalNavigation.roleColor} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 [overflow-wrap:anywhere]">
              {institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={cn("inline-block h-1.5 w-1.5 rounded-full", "bg-emerald-400")} />
              <span className="text-[11px] font-medium tracking-wide uppercase text-slate-400">
                {portalNavigation.roleLabel}
              </span>
            </div>
          </div>
        </div>

        {!isStudent && (
          <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
            <SidebarAccount
              user={session?.user}
              staffName={displayName}
              photo={memberPhoto}
              roleLabel="Parent"
            />
          </div>
        )}

        {/* Selected Context Card in Sidebar */}
        <div className="px-4 py-3 border-b border-slate-200/60 bg-emerald-50">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {isStudent ? "Student" : "Linked child"}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <Avatar className="h-8 w-8 ring-1 ring-emerald-200">
              <AvatarFallback className="bg-white text-xs font-semibold text-slate-800">
                {portalInitials(selectedStudent.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 [overflow-wrap:anywhere]">
                {selectedStudent.fullName}
              </p>
              <p className="text-[11px] text-slate-400 [overflow-wrap:anywhere]">
                {academic ? getPortalAcademicPath(selectedStudent) : "Academic placement pending"}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav
          aria-label={`${portalNavigation.roleLabel} navigation`}
          className="sidebar-scroll-region flex-1 overflow-y-auto overscroll-y-contain px-3.5 py-4 space-y-2"
        >
          {navigationGroups.map((group) => {
            const activeGroup = group.links.some((link) => location.pathname.startsWith(link.to));
            return (
              <SidebarSection key={group.label} label={group.label} active={activeGroup}>
                {group.links.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }: NavLinkRenderProps) =>
                      cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                        isActive ? portalNavigation.activeNav : portalNavigation.inactiveNav,
                      )
                    }
                  >
                    <Icon size={18} className="shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </SidebarSection>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 bg-slate-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:pb-[var(--portal-bottom-inset,env(safe-area-inset-bottom,0px))]">
          <a
            href="/logout"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
          >
            <LogOut size={16} /> Sign out
          </a>
        </div>
      </aside>

      {/* Main Surface */}
      <div className="portal-content flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-1 border-b border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md sm:gap-x-3 sm:px-6 md:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
            {currentLink?.to === home && (
              <span className="grid size-11 shrink-0 place-items-center lg:hidden">
                {institutionLogo ? (
                  <img
                    src={institutionLogo}
                    alt={institutionName ?? "Institution"}
                    className="size-9 rounded-xl bg-white object-contain p-0.5"
                  />
                ) : (
                  <GraduationCap size={23} className="text-emerald-700" aria-hidden />
                )}
              </span>
            )}
            {currentLink && currentLink.to !== home && (
              <button
                type="button"
                aria-label="Back"
                title="Back"
                onClick={goBack}
                className="portal-back"
              >
                <ArrowLeft size={20} strokeWidth={2} aria-hidden />
                <span className="hidden lg:inline">Back</span>
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="min-w-0 text-base font-bold text-slate-900 tracking-tight leading-tight max-sm:line-clamp-2 max-[375px]:text-sm sm:truncate sm:text-lg">
                  {currentLink?.label ?? "Portal Overview"}
                </h1>
                {selectedStudent.academicYear ? (
                  <span className="hidden shrink-0 items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 lg:inline-flex">
                    {formatPortalYear(selectedStudent.academicYear)}
                  </span>
                ) : null}
              </div>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {[
                  selectedStudent.campusName,
                  academic ? getPortalAcademicPath(selectedStudent) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          {!isStudent && availableStudents.length > 1 && (
            <div className="relative min-w-0 shrink-0 max-md:order-last max-md:basis-full max-md:px-2 max-md:pb-1">
              <button
                type="button"
                ref={childButton}
                onClick={() => setChildDropdownOpen((v) => !v)}
                aria-expanded={childDropdownOpen}
                aria-label={"Switch student, " + selectedStudent.fullName}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 text-[13px] font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 md:text-xs"
              >
                <Users size={16} className="shrink-0 text-emerald-600" />
                <span className="min-w-0 flex-1 truncate text-left md:max-w-[130px]">
                  {selectedStudent.fullName}
                </span>
                <ChevronDown size={16} className="shrink-0 text-emerald-500" />
              </button>

              {childDropdownOpen && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 h-dvh w-full cursor-default"
                    aria-label="Close student list"
                    onClick={() => setChildDropdownOpen(false)}
                  />
                  <div className="absolute inset-x-2 top-full z-50 mt-1 max-h-[min(60dvh,calc(100dvh-8rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl md:inset-x-auto md:right-0 md:w-64">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Switch student
                    </p>
                    <div className="mt-1 space-y-1">
                      {availableStudents.map((stu) => {
                        const isCurrent = stu.studentId === selectedStudent.studentId;
                        return (
                          <button
                            key={stu.studentId}
                            aria-pressed={isCurrent}
                            onClick={() => {
                              selectStudent(stu.studentId);
                              setChildDropdownOpen(false);
                            }}
                            className={cn(
                              "flex min-h-12 w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors",
                              isCurrent
                                ? "bg-emerald-50 text-emerald-900 font-semibold"
                                : "text-slate-700 hover:bg-slate-50",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] [overflow-wrap:anywhere]">{stu.fullName}</p>
                              <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
                                {getPortalAcademicPath(stu) || "Placement pending"}
                              </p>
                            </div>
                            {isCurrent && (
                              <CheckCircle2 size={15} className="text-emerald-600 shrink-0 ml-2" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-3">
            <NavLink
              to={shortcut.to}
              aria-label={shortcut.label}
              title={shortcut.label}
              className="grid size-11 place-items-center rounded-full text-emerald-700 hover:bg-emerald-50 aria-[current=page]:bg-emerald-100 lg:hidden"
            >
              <shortcut.icon size={21} aria-hidden />
            </NavLink>
            <button
              type="button"
              className="portal-theme-toggle"
              onClick={toggleTheme}
              title={themeLabel}
              aria-label={themeLabel}
            >
              {theme === "light" ? <Moon size={19} aria-hidden /> : <Sun size={20} aria-hidden />}
            </button>
            {/* Profile Avatar Top Right */}
            <div className="flex items-center gap-2.5 sm:pl-2 sm:border-l border-slate-200">
              <Link
                to={isStudent ? "/student/profile" : "/parent/profile"}
                aria-label="Open profile"
                title="Open profile"
                className="flex h-11 w-11 items-center justify-center rounded-full transition-shadow hover:ring-2 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <Avatar className="h-9 w-9 ring-2 ring-slate-100 shadow-xs">
                  {memberPhoto ? <AvatarImage src={memberPhoto} /> : null}
                  <AvatarFallback className="bg-emerald-50 text-xs font-bold text-emerald-900">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </div>
        </header>

        {!online && <ConnectionNotice />}
        <main
          ref={mainRef}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere] sm:p-6 lg:p-8"
        >
          <div className="mx-auto max-w-7xl">
            <RouteContentBoundary
              resetKey={`${location.pathname}${location.search}:${selectedStudent.studentId}`}
            >
              <InstitutionLetterhead.Provider
                value={{
                  logoLoading,
                  logoError,
                  name: institutionName ?? session?.tenant?.displayName,
                  logoUrl: institutionLogo,
                }}
              >
                <ViewState.Provider value={views}>
                  <Outlet key={selectedStudent.studentId} context={{ theme, chooseTheme }} />
                </ViewState.Provider>
              </InstitutionLetterhead.Provider>
            </RouteContentBoundary>
          </div>
        </main>
        <nav ref={indicator} aria-label="Quick navigation" className="portal-dock lg:hidden">
          {mobileLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={`/${isStudent ? "student" : "parent"}/${to}`}>
              <Icon size={20} strokeWidth={1.8} aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
