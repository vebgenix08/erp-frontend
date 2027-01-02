import { ViewState } from "../../../shared/ui/view-state";
import { useWorkspaceScroll } from "../../../shared/ui/movement";
import { useNavigationDrawer } from "../../../shared/ui/use-navigation-drawer";
import { useWorkspaceBack } from "../../../shared/navigation/use-workspace-back";
import "./teacher-mobile.css";
import { InstitutionLetterhead } from "../../tenant-settings/model/institution-letterhead";
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Building2,
  GraduationCap,
  LogOut,
  RefreshCw,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { RouteContentBoundary } from "../../../shared/ui/route-content-boundary";
import { appDateInput } from "../../../shared/lib/date-format";
import { useSession } from "../../session/model/session-provider";
import {
  SelectedAcademicYearProvider,
  useSelectedAcademicYear,
} from "../../tenant-settings/model/selected-academic-year-provider";
import {
  SelectedCampusProvider,
  useSelectedCampus,
} from "../../tenant-settings/model/selected-campus-provider";
import { cn } from "../../../shared/ui/utils";
import { WorkspaceHeader } from "../../../app/layouts/workspace-header";
import { ContextRetry, ContextSelect } from "../../../app/layouts/operating-context-controls";
import {
  canAccessTeacherPage,
  findTeacherNavigationGroup,
  findTeacherPage,
  getVisibleTeacherNavigation,
  teacherPagePath,
} from "../model/teacher-workspace.config";
import { TeacherWorkspaceContextProvider } from "../model/teacher-workspace-context";
import type { TeacherInstitutionMode } from "../model/teacher-workspace.types";
import { getTeacherWorkloadWorkspace } from "../../teacher-workload/api/teacher-workload.api";
import type { TeacherWorkloadWorkspace } from "../../teacher-workload/model/teacher-workload.types";
import {
  getSessionDashboardPath,
  hasSessionPermission,
  isTenantCapabilityEnabled,
} from "../../session/api/session.api";
import { useMemberProfilePhoto } from "../../session/model/use-member-profile-photo";
import { useInstitutionBranding } from "../../tenant-settings/model/use-institution-branding";
import { SidebarSection } from "../../../shared/ui/sidebar-section";
import { SidebarAccount } from "../../session/ui/sidebar-account";
import { TeacherMobileNavigation } from "./teacher-mobile-navigation";

const teachingRoles = ["CLASS_TEACHER", "TEACHER"] as const;
export function TeacherWorkspaceLayout() {
  const { session } = useSession();
  const teaching = session?.user.role === "CLASS_TEACHER" || session?.user.role === "TEACHER";
  return (
    <SelectedCampusProvider {...(teaching ? { scopedRoleCodes: teachingRoles } : {})}>
      <SelectedAcademicYearProvider>
        <TeacherWorkspaceShell key={session?.user.id} />
      </SelectedAcademicYearProvider>
    </SelectedCampusProvider>
  );
}

function TeacherWorkspaceShell() {
  const { session } = useSession();
  const {
    campuses,
    selectedCampus,
    selectCampus,
    error: campusError,
    refreshCampuses,
    loading: campusLoading,
  } = useSelectedCampus();
  const {
    academicYears,
    selectedAcademicYear,
    selectedAcademicYearId,
    selectAcademicYear,
    loading: yearLoading,
    error: yearError,
    refreshAcademicYears,
  } = useSelectedAcademicYear();
  const { pageSlug } = useParams<{ pageSlug: string }>();
  const location = useLocation();
  const [views] = useState(() => new Map<string, string>());
  const navigate = useNavigate();
  const goBack = useWorkspaceBack("/workspace/dashboard");
  const content = useRef<HTMLDivElement>(null);
  useWorkspaceScroll(content, [selectedCampus?.id, selectedAcademicYearId].join("/"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigationDrawer = useNavigationDrawer(mobileOpen, setMobileOpen, 1024);
  const [collapsed, setCollapsed] = useState(false);

  const [workspace, setWorkspace] = useState<TeacherWorkloadWorkspace | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceRevision, setWorkspaceRevision] = useState(0);
  const lastFocusRefreshAt = useRef(0);
  const [workspaceCampusId, setWorkspaceCampusId] = useState("");
  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const {
    name: institutionName,
    logoUrl: institutionLogo,
    logoLoading,
    logoError,
  } = useInstitutionBranding(tenantId);
  const memberPhoto = useMemberProfilePhoto(
    workspace?.teacher.profilePhotoFileId ?? session?.user.profilePhotoFileId,
  );
  const resolvedPageSlug = location.pathname.startsWith("/examinations/")
    ? "formal-examinations"
    : (pageSlug ?? location.pathname.split("/")[2]);

  const roleCodes = useMemo(
    () =>
      new Set(
        [
          session?.user.role?.trim().toUpperCase(),
          ...(session?.user.roles ?? []).map((role) => role.code.trim().toUpperCase()),
        ].filter((value): value is string => Boolean(value)),
      ),
    [session?.user.role, session?.user.roles],
  );

  const responsibilityCampus = workspaceCampusId || selectedCampus?.id;
  const responsibilityTypes = useMemo(
    () =>
      new Set(
        workspace?.responsibilities
          .filter(
            (r) =>
              !responsibilityCampus ||
              r.responsibilityType !== "CLASS_TEACHER" ||
              r.campusId === responsibilityCampus,
          )
          .map((item) => item.responsibilityType) ?? [],
      ),
    [workspace?.responsibilities, responsibilityCampus],
  );

  const capabilities = useMemo(
    () => ({
      hasEmployee: Boolean(workspace?.teacher.id),
      hasTeachingAssignments: Boolean(workspace?.assignments.length),
      hasContentAccess: hasSessionPermission(session, "academics.teacher-content.read"),
      hasFormalExaminationAccess:
        hasSessionPermission(session, "academics.examination.evaluate") ||
        hasSessionPermission(session, "academics.marks.approve"),
      responsibilityTypes,
      roleCodes,
      ...(session?.capabilities ? { tenantCapabilities: session.capabilities } : {}),
    }),
    [responsibilityTypes, roleCodes, session, workspace?.assignments.length, workspace?.teacher.id],
  );

  const visibleNavigation = useMemo(
    () => getVisibleTeacherNavigation(capabilities),
    [capabilities],
  );

  const page = findTeacherPage(resolvedPageSlug);
  const activeNavigationGroup = findTeacherNavigationGroup(page);
  const routeState = location.state as { scopeId?: unknown } | null;
  const navigateToTeacherPage = (
    targetPage: (typeof visibleNavigation)[number]["pages"][number],
  ) => {
    const scopeId = typeof routeState?.scopeId === "string" ? routeState.scopeId : undefined;
    setMobileOpen(false);
    navigate(teacherPagePath(targetPage), scopeId ? { state: { scopeId } } : undefined);
  };

  const academicsEnabled = isTenantCapabilityEnabled(session, "ACADEMICS");

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    if (yearLoading) return;
    if (!academicsEnabled) {
      setWorkspace(null);
      setWorkspaceError(null);
      setWorkspaceLoading(false);
      return;
    }

    let active = true;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    void getTeacherWorkloadWorkspace(
      {
        ...(selectedAcademicYear?.id ? { academicYearId: selectedAcademicYear.id } : {}),
        viewMode: "PUBLISHED",
        weekStartDate: `${appDateInput()}T00:00:00.000Z`,
      },
      { refresh: workspaceRevision > 0 },
    )
      .then((value) => {
        if (active) setWorkspace(value);
      })
      .catch((value: unknown) => {
        if (!active) return;
        setWorkspace(null);
        setWorkspaceError(
          value instanceof Error ? value.message : "Unable to load academic workspace",
        );
      })
      .finally(() => {
        if (active) setWorkspaceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [academicsEnabled, selectedAcademicYear?.id, workspaceRevision, yearLoading]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastFocusRefreshAt.current < 15_000) return;
      lastFocusRefreshAt.current = now;
      setWorkspaceRevision((value) => value + 1);
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  // SelectedCampusProvider enforces the role assignment's campus scope. An HOD
  // assignment can be tenant-wide for identity purposes, while academic access
  // is narrower: limit this workspace selector to campuses where the employee
  // has an HOD responsibility or a teaching assignment.
  const hasInstitutionWideLeadershipRole = [
    "ADMIN",
    "SUPER_ADMIN",
    "TENANT_ADMIN",
    "PRINCIPAL",
    "VICE_PRINCIPAL",
    "DEAN",
  ].some((roleCode) => roleCodes.has(roleCode));
  const hasScopedHodWorkspace = roleCodes.has("HOD") && !hasInstitutionWideLeadershipRole;
  const hodWorkspaceCampusIds = new Set([
    ...(workspace?.responsibilities
      .filter((item) => item.responsibilityType === "HOD")
      .map((item) => item.campusId) ?? []),
    ...(workspace?.assignments.map((item) => item.campusId) ?? []),
  ]);
  const scopedCampuses = campuses
    .filter(
      (campus) =>
        !hasScopedHodWorkspace || (workspace !== null && hodWorkspaceCampusIds.has(campus.id)),
    )
    .map((campus) => ({ id: campus.id, name: campus.name }));

  // A section-only role has no campus IDs. Use only its matching academic assignments.
  if (!scopedCampuses.length && !campusLoading && session?.user.role === "CLASS_TEACHER") {
    const sections = new Set(
      session.user.scopes
        .filter((s) => s.roleCode === "CLASS_TEACHER" && s.scope.scopeType === "SECTION")
        .flatMap((s) => s.scope.sectionIds ?? []),
    );
    for (const row of workspace?.responsibilities ?? []) {
      if (
        row.responsibilityType === "CLASS_TEACHER" &&
        row.sectionId &&
        sections.has(row.sectionId) &&
        !scopedCampuses.some((c) => c.id === row.campusId)
      ) {
        scopedCampuses.push({ id: row.campusId, name: row.campusName });
      }
    }
  }
  const selectedWorkspaceCampus =
    scopedCampuses.find((campus) => campus.id === workspaceCampusId) ??
    scopedCampuses.find((campus) => campus.id === selectedCampus?.id) ??
    scopedCampuses[0] ??
    null;

  useEffect(() => {
    if (!selectedWorkspaceCampus) return;
    if (selectedWorkspaceCampus.id !== workspaceCampusId) {
      setWorkspaceCampusId(selectedWorkspaceCampus.id);
    }
    if (selectedCampus?.id !== selectedWorkspaceCampus.id) {
      selectCampus(selectedWorkspaceCampus.id);
    }
  }, [selectCampus, selectedCampus?.id, selectedWorkspaceCampus, workspaceCampusId]);

  if (!academicsEnabled && page.id !== "profile")
    return <Navigate to="/workspace-unavailable" replace />;
  if (!workspaceLoading && workspace && !canAccessTeacherPage(page, capabilities)) {
    const fallback = visibleNavigation.flatMap((group) => group.pages)[0];
    return (
      <Navigate to={fallback ? teacherPagePath(fallback) : "/workspace-unavailable"} replace />
    );
  }
  const defaultDashboard = getSessionDashboardPath(session);
  const missingTeacher = /active teacher|not linked to an active teaching employee/i.test(
    workspaceError ?? "",
  );
  if (
    !workspaceLoading &&
    !workspace &&
    missingTeacher &&
    page.id !== "profile" &&
    defaultDashboard !== location.pathname
  ) {
    return <Navigate to={defaultDashboard} replace />;
  }

  const institutionMode: TeacherInstitutionMode = inferInstitutionMode(
    selectedWorkspaceCampus?.name,
  );
  const userEmail = session?.user.email?.trim() ?? "";
  const localPart = userEmail.split("@")[0] ?? "";
  const userName =
    workspace?.teacher.fullName ??
    (workspaceLoading
      ? "Loading profile"
      : localPart
          .split(/[._-]/)
          .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ""))
          .join(" ") || "Faculty Member");

  const operatingContext = {
    campusId: selectedWorkspaceCampus?.id ?? null,
    campusName:
      selectedWorkspaceCampus?.name ??
      (campusLoading || workspaceLoading ? "Loading campus" : "Campus not selected"),
    academicYearId: selectedAcademicYearId ?? workspace?.academicYear.id ?? null,
    academicYearName:
      selectedAcademicYear?.name ??
      workspace?.academicYear.name ??
      (yearLoading || workspaceLoading ? "Loading year" : "Academic year not selected"),
    institutionMode,
    academicUnitId: null,
    academicUnitName: "All Units",
    academicPeriod:
      selectedAcademicYear?.name ?? workspace?.academicYear.name ?? "No academic period",
    classLabel: "Assigned Classes",
    subjectLabel: "Assigned Subjects",
    userName,
    userEmail,
  };

  const primaryAccessLabel =
    workspaceLoading && !workspace
      ? "Loading access"
      : roleCodes.has("PRINCIPAL")
        ? "Principal"
        : roleCodes.has("VICE_PRINCIPAL")
          ? "Vice Principal"
          : roleCodes.has("DEAN")
            ? "Dean"
            : responsibilityTypes.has("HOD") || roleCodes.has("HOD")
              ? "HOD"
              : responsibilityTypes.has("PROGRAM_COORDINATOR") ||
                  roleCodes.has("ACADEMIC_COORDINATOR")
                ? "Academic Coordinator"
                : responsibilityTypes.has("CLASS_TEACHER")
                  ? "Class Teacher"
                  : responsibilityTypes.has("MENTOR")
                    ? "Mentor"
                    : workspace?.assignments.length ||
                        roleCodes.has("TEACHER") ||
                        roleCodes.has("CLASS_TEACHER")
                      ? "Teacher"
                      : readableResponsibility(workspace?.teacher.staffType ?? "ACADEMIC_STAFF");
  const accessLabel = primaryAccessLabel;
  const refreshButton = (
    <button
      type="button"
      aria-label="Refresh teaching assignments"
      title="Refresh teaching assignments"
      disabled={workspaceLoading || yearLoading}
      onClick={() => setWorkspaceRevision((value) => value + 1)}
      className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 max-lg:size-11"
    >
      <RefreshCw size={16} className={workspaceLoading ? "animate-spin" : undefined} />
    </button>
  );
  const openNavigation = () => {
    setCollapsed(false);
    setMobileOpen(true);
  };

  const searchItems = visibleNavigation.flatMap((group) =>
    group.pages.map((item) => ({
      to: teacherPagePath(item),
      label: item.label,
      category: group.label,
      keywords: item.title,
      description: item.description,
      onSelect: () => navigateToTeacherPage(item),
    })),
  );
  return (
    <TeacherWorkspaceContextProvider
      value={{
        activeNavigationGroup,
        visibleNavigation,
        capabilities,
        accessLabel,
        operatingContext,
        workspace,
        workspaceLoading,
        workspaceError,
        retryWorkspace: () => {
          setWorkspaceRevision((value) => value + 1);
        },
      }}
    >
      <div
        data-teacher-shell
        className="flex h-dvh min-h-0 w-full overflow-hidden bg-slate-50 text-slate-900"
      >
        {mobileOpen ? (
          <button
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          />
        ) : null}

        <aside
          id="academic-navigation"
          ref={navigationDrawer}
          tabIndex={-1}
          role={mobileOpen ? "dialog" : undefined}
          aria-modal={mobileOpen || undefined}
          aria-label="Workspace navigation"
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-xl transition-all lg:visible lg:relative lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "invisible -translate-x-full",
            collapsed ? "w-[80px]" : "w-[280px]",
          )}
        >
          {/* Sidebar Header Brand */}
          <div
            className={cn(
              "flex h-16 shrink-0 items-center gap-3 border-b border-slate-800/80 px-4",
              collapsed && "justify-center",
            )}
          >
            {!collapsed && (
              <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand-600 text-white shadow-xs">
                {institutionLogo ? (
                  <img
                    src={institutionLogo}
                    alt={`${institutionName ?? "Institution"} logo`}
                    className="h-full w-full bg-white object-contain p-0.5"
                  />
                ) : (
                  <GraduationCap size={20} />
                )}
              </span>
            )}
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-sm font-bold text-white tracking-tight">
                  {institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
                </strong>
                <span className="block truncate text-xs font-medium text-slate-400">
                  {accessLabel}
                </span>
              </div>
            ) : null}
            <button
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              onClick={() => setCollapsed((value) => !value)}
              className="hidden h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-white lg:grid transition-colors"
            >
              {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-800 lg:hidden text-slate-400 hover:text-white"
            >
              <X size={17} />
            </button>
          </div>

          {/* Navigation Items (Clean Grouping with Dashboard under Overview) */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-2 lg:hidden">
            <span className="text-xs font-medium text-slate-300">Refresh assignments</span>
            {refreshButton}
          </div>
          <nav
            aria-label={`${accessLabel} workspace navigation`}
            className="sidebar-scroll-region min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-4 space-y-5"
          >
            {visibleNavigation.map((group) => (
              <SidebarSection
                key={group.id}
                label={group.label}
                active={group.id === activeNavigationGroup.id}
                collapsed={collapsed}
              >
                {group.pages.map((item) => {
                  const active = item.id === page.id;
                  const Icon = item.icon;
                  return (
                    <button
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      key={item.id}
                      onClick={() => navigateToTeacherPage(item)}
                      className={cn(
                        "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium leading-5 transition-colors",
                        active
                          ? "bg-brand-600 text-white shadow-sm font-semibold"
                          : "text-slate-300 hover:bg-slate-800/70 hover:text-white",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <Icon
                        size={16}
                        className={cn("shrink-0", active ? "text-white" : "text-slate-400")}
                      />
                      {!collapsed ? (
                        <span className="min-w-0 py-1.5 [overflow-wrap:anywhere]">
                          {item.label}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </SidebarSection>
            ))}
            {["HR_MANAGER", "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN"].some((code) =>
              roleCodes.has(code),
            ) ? (
              <SidebarSection
                label="Other workspaces"
                active={location.pathname.startsWith("/operations")}
              >
                <Link
                  to="/operations/dashboard"
                  className={cn(
                    "flex min-h-10 items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium leading-5 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white",
                    collapsed && "justify-center px-0",
                  )}
                  title={collapsed ? "Operations workspace" : undefined}
                >
                  <Building2 size={16} className="shrink-0 text-slate-400" />
                  {!collapsed ? <span className="truncate">Operations workspace</span> : null}
                </Link>
              </SidebarSection>
            ) : null}
          </nav>

          {/* Sidebar Footer User Info */}
          <div className="border-t border-slate-800 p-3 bg-slate-900">
            <div className={cn("flex items-center gap-2.5", collapsed && "justify-center")}>
              <SidebarAccount
                user={session?.user}
                staffName={workspace?.teacher.fullName}
                roleLabel={accessLabel}
                photo={memberPhoto}
                collapsed={collapsed}
              />
              <a
                href="/logout"
                aria-label="Sign out"
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors",
                  collapsed && "hidden",
                )}
                title="Sign out"
              >
                <LogOut size={14} />
              </a>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Topbar */}
          <WorkspaceHeader
            academic
            onOpenNavigation={openNavigation}
            mobileNavigation={
              page.kind === "dashboard" ? null : (
                <button
                  type="button"
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand-700 active:bg-blue-100 lg:hidden"
                  aria-label="Back"
                  onClick={goBack}
                >
                  <ArrowLeft size={20} aria-hidden />
                </button>
              )
            }
            photo={memberPhoto}
            staffName={workspace?.teacher.fullName}
            profilePath="/workspace/profile"
            searchItems={searchItems}
            campus={
              campusError && !scopedCampuses.length ? (
                <ContextRetry kind="campus" loading={campusLoading} onRetry={refreshCampuses} />
              ) : scopedCampuses.length ? (
                <ContextSelect
                  kind="campus"
                  compact
                  loading={workspaceLoading}
                  value={selectedWorkspaceCampus?.id ?? ""}
                  onChange={(id) => {
                    setWorkspaceCampusId(id);
                    selectCampus(id);
                  }}
                  options={scopedCampuses.map((campus) => ({ id: campus.id, label: campus.name }))}
                />
              ) : null
            }
            year={
              yearError && !academicYears.length ? (
                <ContextRetry
                  kind="academic year"
                  loading={yearLoading}
                  onRetry={refreshAcademicYears}
                />
              ) : academicYears.length || workspace ? (
                <ContextSelect
                  kind="academic year"
                  compact
                  loading={yearLoading}
                  value={selectedAcademicYear?.id ?? workspace?.academicYear.id ?? ""}
                  onChange={selectAcademicYear}
                  options={
                    academicYears.length
                      ? academicYears.map((year) => ({ id: year.id, label: year.code }))
                      : workspace
                        ? [
                            {
                              id: workspace.academicYear.id,
                              label: workspace.academicYear.name.replace(/^academic year\s*/i, ""),
                            },
                          ]
                        : []
                  }
                />
              ) : null
            }
            actions={<div className="hidden lg:block">{refreshButton}</div>}
          />
          {/* Page Content Body */}
          <div
            ref={content}
            aria-label="Page content"
            className={cn(
              "app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain",
              location.pathname.startsWith("/examinations/") && "p-5 md:p-6",
            )}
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
                <ViewState.Provider value={views}>
                  <Outlet />
                </ViewState.Provider>
              </InstitutionLetterhead.Provider>
            </RouteContentBoundary>
          </div>
          <TeacherMobileNavigation
            loading={workspaceLoading && !workspace}
            groups={visibleNavigation}
            hasSubjectClasses={Boolean(
              workspace?.assignments.some(
                (item) => !operatingContext.campusId || item.campusId === operatingContext.campusId,
              ),
            )}
            currentId={page.id}
            onSelect={navigateToTeacherPage}
            onMore={openNavigation}
            open={mobileOpen}
          />
        </main>
      </div>
    </TeacherWorkspaceContextProvider>
  );
}

function inferInstitutionMode(label: string | undefined): TeacherInstitutionMode {
  const value = label?.trim().toUpperCase() ?? "";
  if (value.includes("DEGREE")) return "DEGREE_COLLEGE";
  if (value.includes("COLLEGE") || value.includes("PU")) return "COLLEGE";
  return "SCHOOL";
}

function readableResponsibility(value: string) {
  if (value === "HOD") return "HOD";
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
