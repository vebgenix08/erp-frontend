import { useNavigationDrawer } from "../../shared/ui/use-navigation-drawer";
import { InstitutionLetterhead } from "../../features/tenant-settings/model/institution-letterhead";
import { PortalRecovery } from "../../shared/ui/portal-recovery";
import { portalReadFailure } from "../../shared/lib/portal-recovery";
import "../../features/portal/ui/portal.css";
import {
  ConnectionNotice,
  LoadingScreen,
  RecoveryScreen,
  useOnline,
} from "../../shared/ui/offline-screen";
import { formatPortalYear, portalInitials } from "../../features/portal/model/portal-format";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
  Users,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
      <PortalWorkspace />
    </PortalContextProvider>
  );
}

function PortalWorkspace() {
  const online = useOnline();
  const { session } = useSession();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigationDrawer = useNavigationDrawer(mobileOpen, setMobileOpen, 1024);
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
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;
  const portalTheme = {
    roleLabel: isStudent ? "Student Portal" : "Parent Portal",
    activeNav: "bg-emerald-700 text-white shadow-sm",
    inactiveNav: "text-slate-300 hover:bg-slate-800 hover:text-white",
    roleColor: "text-emerald-400",
  };
  const mainRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen && !childDropdownOpen) return;
    if (mobileOpen) closeButton.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (mobileOpen) menuButton.current?.focus();
      setMobileOpen(false);
      setChildDropdownOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileOpen, childDropdownOpen]);

  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [location.pathname, selectedStudent?.studentId]);
  const initials = portalInitials(
    displayName ||
      session?.user.fullName ||
      (isStudent ? selectedStudent?.fullName : "") ||
      (isStudent ? "Student" : "Parent"),
  );

  const studentLinks = [
    { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/student/timetable", label: academic?.timetableLabel ?? "Timetable", icon: Calendar },
    { to: "/student/attendance", label: "Attendance", icon: Clock },
    {
      to: "/student/results",
      label: academic?.resultsLabel ?? "Assessments & results",
      icon: GraduationCap,
    },
    {
      to: "/student/learning",
      label: academic?.resourcesLabel ?? "Learning resources",
      icon: BookOpen,
    },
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
    {
      to: "/parent/notices",
      label:
        academic?.unitType === "DEGREE" || academic?.unitType === "DIPLOMA"
          ? "Course updates"
          : "Class updates",
      icon: Bell,
    },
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
  const labels: Record<string, string> = {
    dashboard: "Home",
    timetable: "Schedule",
    attendance: "Attendance",
    results: "Results",
    fees: "Fees",
    children: "Children",
  };
  const mobileLinks = navLinks.filter(
    (link) =>
      !link.to.endsWith("/profile") &&
      !link.to.endsWith("/learning") &&
      !link.to.endsWith("/notices"),
  );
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

  if (loading) return <LoadingScreen label="Opening your portal…" />;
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
      {/* Mobile scrim */}
      {mobileOpen && (
        <button
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Institutional Dark Sidebar */}
      <aside
        ref={navigationDrawer}
        tabIndex={-1}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen || undefined}
        aria-label="Workspace navigation"
        id="portal-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-80 max-w-[88vw] lg:w-64 shrink-0 flex-col bg-slate-900 text-slate-100 shadow-xl transition-transform duration-300 lg:relative lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible",
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-800 p-1 ring-1 ring-white/10 shadow-inner">
            {institutionLogo ? (
              <img
                src={institutionLogo}
                alt={`${institutionName ?? "Institution"} logo`}
                className="h-full w-full object-contain"
              />
            ) : (
              <GraduationCap size={20} className={portalTheme.roleColor} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold tracking-tight text-white [overflow-wrap:anywhere]">
              {institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={cn("inline-block h-1.5 w-1.5 rounded-full", "bg-emerald-400")} />
              <span className="text-[11px] font-medium tracking-wide uppercase text-slate-400">
                {portalTheme.roleLabel}
              </span>
            </div>
          </div>
          <button
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            ref={closeButton}
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        {!isStudent && (
          <div className="flex items-center gap-2.5 border-b border-slate-800 px-4 py-3">
            <SidebarAccount
              user={session?.user}
              staffName={displayName}
              photo={memberPhoto}
              roleLabel="Parent"
            />
          </div>
        )}

        {/* Selected Context Card in Sidebar */}
        <div className="px-4 py-3 border-b border-slate-800/60 bg-slate-950/40">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {isStudent ? "Student" : "Linked child"}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <Avatar className="h-8 w-8 ring-1 ring-slate-700">
              <AvatarFallback className="bg-slate-800 text-xs font-semibold text-slate-200">
                {portalInitials(selectedStudent.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white [overflow-wrap:anywhere]">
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
          aria-label={`${portalTheme.roleLabel} navigation`}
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
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }: NavLinkRenderProps) =>
                      cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                        isActive ? portalTheme.activeNav : portalTheme.inactiveNav,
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

        <div className="border-t border-slate-800 bg-slate-950/60 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:pb-[var(--portal-bottom-inset)]">
          <a
            href="/logout"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <LogOut size={16} /> Sign out
          </a>
        </div>
      </aside>

      {/* Main Surface */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            <button
              className="inline-flex shrink-0 min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
              ref={menuButton}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              aria-controls="portal-sidebar"
              onClick={() => {
                setChildDropdownOpen(false);
                setMobileOpen(true);
              }}
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="min-w-0 text-base font-bold text-slate-900 tracking-tight leading-tight max-sm:line-clamp-2 sm:truncate sm:text-lg">
                  {currentLink?.label ?? "Portal Overview"}
                </h1>
                {selectedStudent.academicYear ? (
                  <span className="hidden shrink-0 items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 lg:inline-flex">
                    {formatPortalYear(selectedStudent.academicYear)}
                  </span>
                ) : null}
              </div>
              {!isStudent && availableStudents.length > 1 && (
                <p className="truncate text-xs font-medium text-emerald-800 sm:hidden">
                  {selectedStudent.fullName}
                </p>
              )}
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

          {/* Right Header Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {/* Parent child selector */}
            {!isStudent && availableStudents.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setChildDropdownOpen((v) => !v)}
                  aria-expanded={childDropdownOpen}
                  aria-label={"Switch student, " + selectedStudent.fullName}
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 text-xs font-semibold text-emerald-900 shadow-2xs transition-colors hover:bg-emerald-100/70"
                >
                  <Users size={14} className="text-emerald-600" />
                  <span className="sr-only sm:not-sr-only sm:max-w-[130px] sm:truncate">
                    {selectedStudent.fullName}
                  </span>
                  <ChevronDown size={14} className="text-emerald-500" />
                </button>

                {childDropdownOpen && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 h-dvh w-full cursor-default"
                      aria-label="Close student list"
                      onClick={() => setChildDropdownOpen(false)}
                    />
                    <div className="fixed inset-x-3 top-14 mt-2 max-h-[60dvh] overflow-y-auto sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50">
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
                                <p className="text-[13px] [overflow-wrap:anywhere]">
                                  {stu.fullName}
                                </p>
                                <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
                                  {getPortalAcademicPath(stu) || "Placement pending"}
                                </p>
                              </div>
                              {isCurrent && (
                                <CheckCircle2
                                  size={15}
                                  className="text-emerald-600 shrink-0 ml-2"
                                />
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
                <Outlet key={selectedStudent.studentId} />
              </InstitutionLetterhead.Provider>
            </RouteContentBoundary>
          </div>
        </main>
        <nav
          aria-label="Quick navigation"
          className="relative z-30 grid shrink-0 grid-cols-5 border-t border-slate-200 bg-white px-2 pb-[var(--portal-bottom-inset)] pt-1 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden"
        >
          {mobileLinks.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors max-[359px]:text-[10px]",
                    isActive
                      ? "text-emerald-800 before:absolute before:inset-x-3 before:-top-1 before:h-[3px] before:rounded-full before:bg-emerald-600"
                      : "text-slate-500",
                  )
                }
              >
                <Icon size={20} aria-hidden />
                <span>{labels[link.to.split("/").at(-1) ?? ""] ?? link.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
