import {
  Ban,
  Building2,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { listCampuses } from "../../tenant-settings/api/settings.api";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import {
  assignIdentityUserRole,
  createIdentityRole,
  getIdentityAccess,
  listIdentityAssignmentPage,
  listIdentityRolePage,
  listIdentityUserPage,
  revokeIdentityUserRole,
  saveIdentityRolePermissions,
  updateIdentityRole,
} from "../api/access.api";
import type {
  AccessScopeType,
  IdentityAccessSnapshot,
  PermissionCatalogItem,
  IdentityRole,
  IdentityUser,
  UserRoleAssignment,
} from "../model/access.types";
import {
  hasSamePermissions,
  isAdvancedPermission,
  permissionLevelForGroup,
  permissionsForLevel,
  summarizeRoleAccess,
  type PermissionLevel,
} from "../model/permission-editor";
import {
  hasConfiguredRoleAccess,
  hasWorkspaceRoute,
  isPortalManagedRole,
} from "../model/role-access-readiness";
import { cn } from "../../../shared/ui/utils";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Badge } from "../../../shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../shared/ui/card";
import { Separator } from "../../../shared/ui/separator";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";

export type AccessView = "users" | "roles" | "permissions";

export function AccessManagement({ view }: { view: AccessView }) {
  const { selectedCampus } = useSelectedCampus();
  const [users, setUsers] = useState<IdentityUser[]>([]);
  const [roles, setRoles] = useState<IdentityRole[]>([]);
  const [roleOptions, setRoleOptions] = useState<IdentityRole[]>([]);
  const [access, setAccess] = useState<IdentityAccessSnapshot | null>(null);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  const [activeUsers, setActiveUsers] = useState(0);
  const [totalRoles, setTotalRoles] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [profileUser, setProfileUser] = useState<IdentityUser | null>(null);
  const [profileAssignments, setProfileAssignments] = useState<UserRoleAssignment[]>([]);
  const [roleModal, setRoleModal] = useState(false);
  const [assignModal, setAssignModal] = useState(false);
  const [recommendedModal, setRecommendedModal] = useState(false);
  const [reviewPermissionsModal, setReviewPermissionsModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<IdentityUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<IdentityRole | null>(null);
  const [draftPermissionsByRole, setDraftPermissionsByRole] = useState<Record<string, string[]>>(
    {},
  );
  const [collapsedDomains, setCollapsedDomains] = useState<Set<string>>(new Set());
  const [roleForm, setRoleForm] = useState({ code: "", name: "", description: "" });
  const [assignment, setAssignment] = useState({
    roleId: "",
    scopeType: "CAMPUS" as AccessScopeType,
    campusIds: [] as string[],
  });
  const skipFirstPageLoad = useRef(true);
  const permissionDomainsInitialized = useRef(false);

  const loadBase = async () => {
    setLoading(true);
    setError(null);
    try {
      const [roleLookup, nextAccess, nextCampuses, userPage, activeUserCount] = await Promise.all([
        listIdentityRolePage({ page: 1, pageSize: 100 }),
        getIdentityAccess(),
        listCampuses(),
        listIdentityUserPage({ page: 1, pageSize: view === "users" ? pageSize : 1 }),
        listIdentityUserPage({ status: "ACTIVE", page: 1, pageSize: 1 }),
      ]);
      setRoles(view === "roles" ? roleLookup.items.slice(0, pageSize) : roleLookup.items);
      setRoleOptions(roleLookup.items);
      setCampuses(nextCampuses.filter((item) => item.status === "ACTIVE"));
      setTotalUsers(userPage.total);
      setActiveUsers(activeUserCount.total);
      setTotalRoles(roleLookup.total);
      if (view === "users") {
        const assignments = userPage.items.length
          ? await listIdentityAssignmentPage({
              userIds: userPage.items.map((item) => item.id),
              page: 1,
              pageSize: 100,
            })
          : { items: [] as UserRoleAssignment[] };
        setUsers(userPage.items);
        setTotal(userPage.total);
        setAccess({ ...nextAccess, assignments: assignments.items });
      } else if (view === "roles") {
        setTotal(roleLookup.total);
        setAccess(nextAccess);
      } else {
        setAccess(nextAccess);
      }
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load access control");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBase();
    // The route mounts a fresh view; later page/search changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading || view === "permissions") return;
    if (skipFirstPageLoad.current) {
      skipFirstPageLoad.current = false;
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        setError(null);
        try {
          if (view === "users") {
            const query = search.trim();
            const result = await listIdentityUserPage({
              ...(query ? { search: query } : {}),
              page,
              pageSize,
            });
            const assignments = result.items.length
              ? await listIdentityAssignmentPage({
                  userIds: result.items.map((item) => item.id),
                  page: 1,
                  pageSize: 100,
                })
              : { items: [] as UserRoleAssignment[] };
            if (cancelled) return;
            setUsers(result.items);
            setTotal(result.total);
            setAccess((current) =>
              current ? { ...current, assignments: assignments.items } : current,
            );
          } else {
            const query = search.trim();
            const result = await listIdentityRolePage({
              ...(query ? { search: query } : {}),
              page,
              pageSize,
            });
            if (cancelled) return;
            setRoles(result.items);
            setTotal(result.total);
          }
        } catch (value) {
          if (cancelled) return;
          setError(value instanceof Error ? value.message : "Unable to load access records");
        }
      })();
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loading, page, pageSize, search, view]);

  useEffect(() => setPage(1), [search, view]);

  useEffect(() => {
    if (!access?.permissions.length || permissionDomainsInitialized.current) return;
    permissionDomainsInitialized.current = true;
    setCollapsedDomains(new Set(access.permissions.map((permission) => permission.domain)));
  }, [access?.permissions]);

  const roleName = (id: string) =>
    roleOptions.find((item) => item.id === id)?.name ?? "Unavailable role";
  const roleForId = (id: string) => roleOptions.find((item) => item.id === id);
  const roleIsPortalManaged = (id: string) => {
    const role = roleForId(id);
    return role ? isPortalManagedRole(role) : false;
  };
  const roleAccessIsConfigured = (id: string) => {
    const role = roleForId(id);
    return role ? hasConfiguredRoleAccess(role, access) : false;
  };
  const roleWorkspaceIsUnavailable = (id: string) => {
    const role = roleForId(id);
    return role ? !hasWorkspaceRoute(role) : false;
  };
  const assignmentsFor = (userId: string) =>
    access?.assignments.filter((item) => item.userId === userId && item.isActive) ?? [];
  const availableRolesFor = (userId: string) => {
    const assignedRoleIds = new Set(assignmentsFor(userId).map((item) => item.roleId));
    return roleOptions.filter(
      (role) =>
        role.isActive &&
        !isPortalManagedRole(role) &&
        hasWorkspaceRoute(role) &&
        hasConfiguredRoleAccess(role, access) &&
        !assignedRoleIds.has(role.id),
    );
  };
  const hasUnconfiguredActiveRoles = () =>
    roleOptions.some(
      (role) =>
        role.isActive &&
        !isPortalManagedRole(role) &&
        hasWorkspaceRoute(role) &&
        !hasConfiguredRoleAccess(role, access),
    );
  const unsupportedActiveRoleNames = () =>
    roleOptions
      .filter((role) => role.isActive && !isPortalManagedRole(role) && !hasWorkspaceRoute(role))
      .map((role) => role.name);

  function openAssignmentModal(user: IdentityUser) {
    const availableRoles = availableRolesFor(user.id);
    setSelectedUser(user);
    setAssignment({
      roleId: availableRoles[0]?.id ?? "",
      scopeType: "CAMPUS",
      campusIds: selectedCampus ? [selectedCampus.id] : [],
    });
    setAssignModal(true);
  }

  async function openProfile(user: IdentityUser) {
    setProfileUser(user);
    setProfileAssignments([]);
    try {
      const history = await listIdentityAssignmentPage({
        userId: user.id,
        page: 1,
        pageSize: 100,
      });
      setProfileAssignments(history.items);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load role history");
    }
  }

  const scopeLabel = (scope: { scopeType: AccessScopeType; campusIds?: string[] }) =>
    scope.scopeType === "TENANT"
      ? "All campuses"
      : scope.scopeType === "CAMPUS"
        ? (scope.campusIds ?? [])
            .map((id) => campuses.find((item) => item.id === id)?.name)
            .filter(Boolean)
            .join(", ") || "Selected campuses"
        : scope.scopeType.replaceAll("_", " ").toLowerCase();

  async function submitRole(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = await createIdentityRole({
        ...roleForm,
        code: roleForm.code
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "_"),
      });
      setRoles((current) => [...current, saved].sort((a, b) => a.name.localeCompare(b.name)));
      setRoleOptions((current) => [...current, saved].sort((a, b) => a.name.localeCompare(b.name)));
      setTotal((current) => current + 1);
      setTotalRoles((current) => current + 1);
      setRoleModal(false);
      setRoleForm({ code: "", name: "", description: "" });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to create role");
    } finally {
      setBusy(false);
    }
  }

  async function submitAssignment(event: FormEvent) {
    event.preventDefault();
    if (!selectedUser) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await assignIdentityUserRole({
        userId: selectedUser.id,
        roleId: assignment.roleId,
        scope: {
          scopeType: assignment.scopeType,
          ...(assignment.scopeType === "CAMPUS" ? { campusIds: assignment.campusIds } : {}),
        },
      });
      setAccess((current) =>
        current ? { ...current, assignments: [...current.assignments, saved] } : current,
      );
      setAssignModal(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to assign role");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const saved = await revokeIdentityUserRole(id);
      setAccess((current) =>
        current
          ? {
              ...current,
              assignments: current.assignments.map((item) => (item.id === saved.id ? saved : item)),
            }
          : current,
      );
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to revoke assignment");
    } finally {
      setBusy(false);
    }
  }

  function rolePermissionSet(roleId: string) {
    return new Set(
      access?.rolePermissions
        .filter((item) => item.roleId === roleId)
        .map((item) => item.permission) ?? [],
    );
  }

  function selectPermissionRole(role: IdentityRole) {
    if (!hasWorkspaceRoute(role)) return;
    setSelectedRole(role);
    setDraftPermissionsByRole((current) =>
      role.id in current ? current : { ...current, [role.id]: [...rolePermissionSet(role.id)] },
    );
    setError(null);
  }

  async function persistPermissions(permissions: string[]) {
    if (!selectedRole || !access) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveIdentityRolePermissions({
        roleId: selectedRole.id,
        permissions,
      });
      setAccess((value) =>
        value
          ? {
              ...value,
              rolePermissions: [
                ...value.rolePermissions.filter((item) => item.roleId !== selectedRole.id),
                ...saved,
              ],
            }
          : value,
      );
      setDraftPermissionsByRole((current) => ({
        ...current,
        [selectedRole.id]: saved.map((item) => item.permission),
      }));
      setReviewPermissionsModal(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save permissions");
    } finally {
      setBusy(false);
    }
  }

  function selectedRolePermissionSet() {
    if (!selectedRole) return new Set<string>();
    return new Set(draftPermissionsByRole[selectedRole.id] ?? rolePermissionSet(selectedRole.id));
  }

  function selectedRoleSavedPermissionSet() {
    return selectedRole ? rolePermissionSet(selectedRole.id) : new Set<string>();
  }

  function selectedRoleDraftIsDirty() {
    return !hasSamePermissions(selectedRolePermissionSet(), selectedRoleSavedPermissionSet());
  }

  function selectedRecommendedPermissions() {
    return (
      access?.recommendedRolePermissions.find((profile) => profile.roleCode === selectedRole?.code)
        ?.permissions ?? []
    );
  }

  function recommendationMatchesCurrent() {
    const current = selectedRolePermissionSet();
    const recommended = selectedRecommendedPermissions();
    return current.size === recommended.length && recommended.every((code) => current.has(code));
  }

  function applyRecommendedPermissions() {
    if (!selectedRole) return;
    setDraftPermissionsByRole((current) => ({
      ...current,
      [selectedRole.id]: selectedRecommendedPermissions(),
    }));
    setRecommendedModal(false);
  }

  function changeResourceLevel(permissions: PermissionCatalogItem[], level: PermissionLevel) {
    const current = selectedRolePermissionSet();
    const next = new Set(current);
    for (const permission of permissions) next.delete(permission.code);
    for (const code of permissionsForLevel(permissions, level, current)) next.add(code);
    if (selectedRole) {
      setDraftPermissionsByRole((drafts) => ({ ...drafts, [selectedRole.id]: [...next] }));
    }
  }

  function changeDomainRoutineLevel(
    permissions: PermissionCatalogItem[],
    level: Exclude<PermissionLevel, "NONE">,
  ) {
    if (!selectedRole) return;
    const current = selectedRolePermissionSet();
    const next = new Set(current);
    const resources = new Map<string, PermissionCatalogItem[]>();

    for (const permission of permissions) {
      if (isAdvancedPermission(permission)) continue;
      resources.set(permission.resource, [
        ...(resources.get(permission.resource) ?? []),
        permission,
      ]);
    }

    for (const resourcePermissions of resources.values()) {
      const canView = resourcePermissions.some(
        (permission) => permission.action.toLowerCase() === "read",
      );
      const canManage = resourcePermissions.some(
        (permission) => permission.action.toLowerCase() !== "read",
      );
      const targetLevel: PermissionLevel =
        level === "MANAGE" && canManage ? "MANAGE" : canView ? "VIEW" : "NONE";

      for (const permission of resourcePermissions) next.delete(permission.code);
      for (const code of permissionsForLevel(resourcePermissions, targetLevel, current))
        next.add(code);
    }

    setDraftPermissionsByRole((drafts) => ({
      ...drafts,
      [selectedRole.id]: [...next],
    }));
  }

  function toggleAdvancedPermission(code: string) {
    if (!selectedRole) return;
    const next = selectedRolePermissionSet();
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setDraftPermissionsByRole((drafts) => ({ ...drafts, [selectedRole.id]: [...next] }));
  }

  function roleAccessLabel(roleId: string) {
    const role = roleOptions.find((item) => item.id === roleId);
    if (role && !hasWorkspaceRoute(role)) return "Coming soon · workspace not ready";
    if (role?.code === "TENANT_ADMIN") return "System-managed · Full access";
    if (role?.code.trim().toUpperCase() === "ADMIN") return "Not assignable · use Tenant Admin";
    if (role?.code === "STUDENT") return "Student portal access";
    if (role?.code === "PARENT") return "Parent portal access";
    const summary = summarizeRoleAccess(access?.permissions ?? [], rolePermissionSet(roleId));
    const parts = [];
    if (summary.manage) parts.push(`${summary.manage} manage`);
    if (summary.view) parts.push(`${summary.view} view`);
    if (summary.advanced) parts.push(`${summary.advanced} advanced`);
    return parts.length ? parts.join(" · ") : "No access configured";
  }

  function toggleDomainCollapsed(domain: string) {
    setCollapsedDomains((current) => {
      const next = new Set(current);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  }

  if (loading) return <LoadingState label="Loading users and access directory..." />;
  if (error && !access) return <ErrorState message={error} retry={() => void loadBase()} />;

  const selectedPermissions = selectedRolePermissionSet();
  const selectedRoleLocked = selectedRole?.code === "TENANT_ADMIN";
  const selectedRolePortalManaged =
    selectedRole?.code === "STUDENT" || selectedRole?.code === "PARENT";
  const selectedRoleManaged = selectedRoleLocked || selectedRolePortalManaged;

  return (
    <section className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {view === "users"
                ? "User Management & Identity"
                : view === "roles"
                  ? "Access Roles Catalog"
                  : "Role Access"}
            </h1>
            <Badge
              variant="secondary"
              className="text-[10px] font-bold text-brand-700 bg-brand-50 border-brand-200"
            >
              RBAC Governance
            </Badge>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            {view === "users"
              ? "Assign campus-scoped privileges, manage authenticated identity profiles, and revoke permissions."
              : view === "roles"
                ? "Manage system-defined and custom institutional access roles."
                : "Configure granular module permissions and action-level capabilities per role."}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {view === "roles" && (
            <Button
              size="sm"
              onClick={() => setRoleModal(true)}
              className="h-9 px-4 text-xs font-bold gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-xs"
            >
              <Plus size={14} /> Add Role
            </Button>
          )}
        </div>
      </header>

      {/* KPI Stats Overview Ribbon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500">
            <UsersRound size={15} className="text-brand-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Users
            </span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">{totalUsers}</p>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Onboarded identities</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500">
            <UserCheck size={15} className="text-emerald-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Status
            </span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-emerald-600">{activeUsers}</p>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Verified credentials</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500">
            <ShieldCheck size={15} className="text-indigo-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Configured Roles
            </span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">{totalRoles}</p>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Security role tiers</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500">
            <Building2 size={15} className="text-amber-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Campuses
            </span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">{campuses.length}</p>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Operating scopes</p>
        </div>
      </div>

      {/* Navigation View Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <Link
          to="/admin/access/users"
          className={cn(
            "flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
            view === "users"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <UserRound size={14} /> Users & Access
        </Link>
        <Link
          to="/admin/access/roles"
          className={cn(
            "flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
            view === "roles"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <Shield size={14} /> Roles Catalog
        </Link>
        <Link
          to="/admin/access/permissions"
          className={cn(
            "flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
            view === "permissions"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <Lock size={14} /> Permission Matrix
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Search Toolbar */}
      {view !== "permissions" && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <Input
              aria-label="Search access records"
              placeholder={
                view === "users" ? "Search user by name, email, or role..." : "Search role name..."
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 pl-10 rounded-xl text-xs font-semibold"
            />
          </div>
        </div>
      )}

      {/* USERS VIEW */}
      {view === "users" &&
        (users.length ? (
          <div className="space-y-3">
            {users.map((user) => {
              const initials =
                user.name
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase() || "US";

              const assignedRoles = assignmentsFor(user.id);

              return (
                <Card
                  key={user.id}
                  className="p-0 overflow-hidden border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all bg-white"
                >
                  <CardContent className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4">
                    {/* User Identity Column */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 border border-brand-200 text-brand-700 font-extrabold text-xs shadow-2xs">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-900 text-xs truncate">{user.name}</p>
                          <Badge
                            variant={user.status === "ACTIVE" ? "success" : "secondary"}
                            className="text-[9px] px-1.5 py-0 font-bold shrink-0"
                          >
                            {user.status}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {user.email}
                        </p>
                      </div>
                    </div>

                    {/* Assigned Roles & Scopes */}
                    <div className="flex flex-wrap items-center gap-1.5 flex-1 lg:justify-center">
                      {assignedRoles.map((item) => (
                        <div
                          key={item.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs shadow-2xs"
                        >
                          <ShieldCheck size={13} className="text-indigo-600 shrink-0" />
                          <span className="font-bold text-slate-800 text-[11px]">
                            {roleName(item.roleId)}
                          </span>
                          {roleIsPortalManaged(item.roleId) ? (
                            <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold text-sky-800">
                              Portal managed
                            </span>
                          ) : !roleAccessIsConfigured(item.roleId) ? (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              Access not configured
                            </span>
                          ) : null}
                          {roleWorkspaceIsUnavailable(item.roleId) && (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              Coming soon · not assignable
                            </span>
                          )}
                          <span className="text-slate-300">·</span>
                          <span className="text-[10px] text-slate-500 font-semibold">
                            {scopeLabel(item.scope)}
                          </span>
                          <button
                            type="button"
                            title="Revoke assignment"
                            aria-label={`Revoke ${roleName(item.roleId)} from ${user.name}`}
                            disabled={busy}
                            onClick={() => void revoke(item.id)}
                            className="h-4 w-4 rounded-md text-slate-400 hover:bg-rose-100 hover:text-rose-600 transition-colors flex items-center justify-center shrink-0 ml-0.5"
                          >
                            <Ban size={11} />
                          </button>
                        </div>
                      ))}
                      {!assignedRoles.length && (
                        <span className="text-[11px] text-slate-400 italic bg-slate-50 px-2.5 py-1 rounded-lg border border-dashed border-slate-200">
                          No role assigned
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void openProfile(user)}
                        className="h-8 px-2.5 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-lg"
                      >
                        <UserRound size={13} /> History
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openAssignmentModal(user)}
                        className="h-8 px-3 text-xs font-bold gap-1 rounded-lg border-slate-200 text-brand-600 hover:bg-brand-50 hover:border-brand-300 shadow-2xs"
                      >
                        <ShieldCheck size={13} />
                        {assignedRoles.length ? "Manage Roles" : "Assign Role"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            <ServerPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                setPageSize(value);
                setPage(1);
              }}
            />
          </div>
        ) : (
          <EmptyState
            title="No tenant users found"
            description="Authenticated staff will appear here after identity onboarding completes."
          />
        ))}

      {/* ROLES VIEW */}
      {view === "roles" &&
        (roles.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {roles.map((role) => {
              const accessConfigured = hasConfiguredRoleAccess(role, access);
              const portalManaged = isPortalManagedRole(role);
              const workspaceAvailable = hasWorkspaceRoute(role);
              const legacyAdminRole = role.code.trim().toUpperCase() === "ADMIN";
              const statusLabel = legacyAdminRole
                ? "NOT ASSIGNABLE"
                : !workspaceAvailable && role.isActive
                  ? "COMING SOON"
                  : role.isActive
                    ? "ACTIVE"
                    : "INACTIVE";
              const statusVariant = legacyAdminRole
                ? "secondary"
                : !workspaceAvailable && role.isActive
                  ? "warning"
                  : role.isActive
                    ? "success"
                    : "secondary";
              return (
                <Card
                  key={role.id}
                  className="flex flex-col justify-between border border-slate-200/90 shadow-2xs bg-white rounded-2xl"
                >
                  <CardHeader className="p-4 pb-3 border-b border-slate-100">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 shadow-2xs">
                          <UsersRound size={16} />
                        </span>
                        <div className="min-w-0">
                          <CardTitle className="text-xs font-bold text-slate-900 truncate">
                            {role.name}
                          </CardTitle>
                          <CardDescription className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            {legacyAdminRole
                              ? "Legacy System Role"
                              : role.isSystemRole
                                ? "Controlled System Role"
                                : "Tenant-Defined Role"}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge
                        variant={statusVariant}
                        className="text-[9px] px-1.5 py-0 font-bold shrink-0"
                      >
                        {statusLabel}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-3 flex-1 flex flex-col justify-between space-y-3">
                    <p className="text-xs text-slate-500 font-medium">
                      {legacyAdminRole
                        ? "Legacy compatibility role. Assign Tenant Admin for tenant-wide administration."
                        : role.description || "No description provided for this role definition."}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[10px] text-slate-400 font-mono font-semibold">
                          CODE: {role.code}
                        </span>
                        {portalManaged ? (
                          <span className="text-[10px] font-semibold text-sky-700">
                            Portal managed
                          </span>
                        ) : legacyAdminRole ? (
                          <span className="text-[10px] font-semibold text-slate-500">
                            Not assignable · use Tenant Admin
                          </span>
                        ) : !workspaceAvailable ? (
                          <span className="text-[10px] font-semibold text-amber-800">
                            Coming soon · cannot be assigned yet
                          </span>
                        ) : !accessConfigured ? (
                          <Link
                            to="/admin/access/permissions"
                            className="text-[10px] font-bold text-amber-700 hover:text-amber-900"
                          >
                            Access not configured · Set up permissions
                          </Link>
                        ) : null}
                      </div>
                      {!role.isSystemRole && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void updateIdentityRole(role.id, { isActive: !role.isActive }).then(
                              (saved) => {
                                setRoles((current) =>
                                  current.map((item) => (item.id === saved.id ? saved : item)),
                                );
                                setRoleOptions((current) =>
                                  current.map((item) => (item.id === saved.id ? saved : item)),
                                );
                              },
                            )
                          }
                          className="text-xs font-bold text-slate-600 hover:text-slate-900"
                        >
                          {role.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            <div className="sm:col-span-2">
              <ServerPagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(value) => {
                  setPageSize(value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        ) : (
          <EmptyState
            title="No roles found"
            description="Create a tenant-specific role or adjust search filters."
          />
        ))}

      {/* PERMISSIONS VIEW */}
      {view === "permissions" && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          {/* Roles list */}
          <Card className="h-fit overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 shadow-2xs md:col-span-1">
            <CardHeader className="border-b border-slate-100 p-4">
              <CardTitle className="text-sm font-bold text-slate-900">Choose a role</CardTitle>
              <CardDescription className="text-xs">
                Set the areas this role can access.
              </CardDescription>
            </CardHeader>
            <div className="p-2 space-y-1">
              {roleOptions
                .filter((role) => role.isActive)
                .map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    disabled={!hasWorkspaceRoute(role)}
                    onClick={() => selectPermissionRole(role)}
                    className={cn(
                      "w-full rounded-xl border px-3 py-2.5 text-left text-xs transition-colors",
                      !hasWorkspaceRoute(role)
                        ? "cursor-not-allowed border-transparent bg-slate-50 text-slate-400"
                        : selectedRole?.id === role.id
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <KeyRound
                        size={13}
                        className={
                          selectedRole?.id === role.id ? "text-indigo-600" : "text-slate-400"
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{role.name}</p>
                        <p className="mt-1 truncate text-[10px] font-medium text-slate-500">
                          {roleAccessLabel(role.id)}
                        </p>
                      </div>
                      {!hasWorkspaceRoute(role) ? (
                        <Badge variant="warning">Coming soon</Badge>
                      ) : null}
                    </div>
                  </button>
                ))}
            </div>
          </Card>

          {/* Permissions grid */}
          <div className="space-y-4 md:col-span-3">
            {selectedRole ? (
              <>
                {(() => {
                  const savedPermissions = selectedRoleSavedPermissionSet();
                  const summary = summarizeRoleAccess(
                    access?.permissions ?? [],
                    selectedPermissions,
                  );
                  const addedCount = [...selectedPermissions].filter(
                    (code) => !savedPermissions.has(code),
                  ).length;
                  const removedCount = [...savedPermissions].filter(
                    (code) => !selectedPermissions.has(code),
                  ).length;

                  return (
                    <Card className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                            Role access
                          </p>
                          <h2 className="mt-1 text-lg font-bold text-slate-900">
                            {selectedRole.name}
                          </h2>
                          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">
                            {selectedRolePortalManaged
                              ? "Portal access follows the linked learner accounts and their assigned campus, class and section."
                              : "Choose what people assigned this role can do. Campus and class limits are set separately when assigning the role to a person."}
                          </p>
                        </div>
                        {!selectedRolePortalManaged && (
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busy || selectedRoleManaged || !selectedRoleDraftIsDirty()}
                              onClick={() =>
                                setDraftPermissionsByRole((drafts) => ({
                                  ...drafts,
                                  [selectedRole.id]: [...savedPermissions],
                                }))
                              }
                              className="h-9 rounded-xl px-3 text-xs font-semibold"
                            >
                              Discard changes
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy || selectedRoleManaged || !selectedRoleDraftIsDirty()}
                              onClick={() => setReviewPermissionsModal(true)}
                              className="h-9 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              Review and save
                            </Button>
                          </div>
                        )}
                      </div>
                      {selectedRoleLocked && (
                        <p
                          role="note"
                          className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900"
                        >
                          Tenant Admin always keeps full access. The system restores these
                          permissions when this role signs in, so changes are disabled here.
                        </p>
                      )}
                      {selectedRolePortalManaged && (
                        <p
                          role="note"
                          className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900"
                        >
                          {selectedRole.code === "STUDENT"
                            ? "Student access is managed through the linked student portal account and its assigned class and section. Manage the account from the student details page."
                            : "Parent access is managed through the linked parent portal account and its linked learners. Manage the account from the student details page."}{" "}
                          This permission matrix does not control portal access.
                        </p>
                      )}
                      {!selectedRolePortalManaged && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Badge variant="secondary" className="bg-blue-50 text-blue-800">
                            {summary.manage} areas to manage
                          </Badge>
                          <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                            {summary.view} view only
                          </Badge>
                          {summary.advanced > 0 && (
                            <Badge variant="secondary" className="bg-amber-50 text-amber-800">
                              {summary.advanced} elevated actions enabled
                            </Badge>
                          )}
                          {selectedRoleDraftIsDirty() && (
                            <Badge variant="secondary" className="bg-orange-50 text-orange-800">
                              Unsaved changes · +{addedCount} / −{removedCount}
                            </Badge>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })()}

                {!selectedRoleManaged &&
                  selectedRole.isSystemRole &&
                  selectedRecommendedPermissions().length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-indigo-950">
                          Recommended access for {selectedRole.name}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-indigo-800">
                          Restore the ERP&apos;s recommended access profile. Review it before
                          saving.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy || recommendationMatchesCurrent()}
                        onClick={() => setRecommendedModal(true)}
                        className="h-9 gap-1.5 rounded-xl border-indigo-300 bg-white px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        <RotateCcw size={14} />
                        {recommendationMatchesCurrent()
                          ? "Recommended access selected"
                          : "Restore recommended access"}
                      </Button>
                    </div>
                  )}
                {!selectedRolePortalManaged && (
                  <>
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                      Elevated actions are kept separate. A role can include approvals, refunds,
                      deletion, publishing, or account changes only when you enable them explicitly.
                    </p>
                    {[...new Set(access?.permissions.map((item) => item.domain) ?? [])]
                      .sort((left, right) => left.localeCompare(right))
                      .map((domain) => {
                        const domainPermissions = (access?.permissions ?? []).filter(
                          (item) => item.domain === domain,
                        );
                        const resources = new Map<string, PermissionCatalogItem[]>();
                        for (const permission of domainPermissions) {
                          resources.set(permission.resource, [
                            ...(resources.get(permission.resource) ?? []),
                            permission,
                          ]);
                        }
                        const domainSummary = summarizeRoleAccess(
                          domainPermissions,
                          selectedPermissions,
                        );
                        const collapsed = collapsedDomains.has(domain);
                        const domainSlug = domain.toLowerCase().replace(/[^a-z0-9]+/g, "-");

                        return (
                          <Card
                            key={domain}
                            className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 shadow-2xs"
                          >
                            <CardHeader className="p-0">
                              <button
                                type="button"
                                onClick={() => toggleDomainCollapsed(domain)}
                                className="flex w-full items-center gap-3 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                                aria-expanded={!collapsed}
                                aria-controls={`permission-domain-${domainSlug}`}
                              >
                                {collapsed ? (
                                  <ChevronRight size={17} className="shrink-0 text-slate-400" />
                                ) : (
                                  <ChevronDown size={17} className="shrink-0 text-slate-400" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <CardTitle className="text-sm font-semibold text-slate-900">
                                    {domain}
                                  </CardTitle>
                                  <CardDescription className="mt-0.5">
                                    {domainSummary.manage} areas to manage · {domainSummary.view}{" "}
                                    view only
                                    {domainSummary.advanced > 0
                                      ? ` · ${domainSummary.advanced} elevated actions enabled`
                                      : ""}
                                  </CardDescription>
                                </div>
                                <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                                  {resources.size} {resources.size === 1 ? "area" : "areas"}
                                </span>
                              </button>
                            </CardHeader>
                            {!collapsed && (
                              <CardContent
                                id={`permission-domain-${domainSlug}`}
                                className="space-y-2 border-t border-slate-100 bg-slate-50/50 p-3"
                              >
                                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                                  <span className="mr-1 text-[11px] font-semibold text-slate-600">
                                    Set routine access for all:
                                  </span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={
                                      busy ||
                                      selectedRoleManaged ||
                                      !domainPermissions.some(
                                        (permission) =>
                                          !isAdvancedPermission(permission) &&
                                          permission.action.toLowerCase() === "read",
                                      )
                                    }
                                    aria-label={`View all available routine areas in ${domain}`}
                                    onClick={() =>
                                      changeDomainRoutineLevel(domainPermissions, "VIEW")
                                    }
                                    className="h-8 rounded-lg px-2.5 text-[11px] font-semibold"
                                  >
                                    View all
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={
                                      busy ||
                                      selectedRoleManaged ||
                                      !domainPermissions.some(
                                        (permission) =>
                                          !isAdvancedPermission(permission) &&
                                          permission.action.toLowerCase() !== "read",
                                      )
                                    }
                                    aria-label={`Manage all available routine areas in ${domain}`}
                                    onClick={() =>
                                      changeDomainRoutineLevel(domainPermissions, "MANAGE")
                                    }
                                    className="h-8 rounded-lg px-2.5 text-[11px] font-semibold"
                                  >
                                    Manage all
                                  </Button>
                                  <span className="text-[10px] text-slate-500">
                                    Elevated actions stay unchanged.
                                  </span>
                                </div>
                                {[...resources.entries()]
                                  .sort(([left], [right]) => left.localeCompare(right))
                                  .map(([resource, resourcePermissions]) => {
                                    const routinePermissions = resourcePermissions.filter(
                                      (permission) => !isAdvancedPermission(permission),
                                    );
                                    const advancedPermissions =
                                      resourcePermissions.filter(isAdvancedPermission);
                                    const selectedAdvancedCount = advancedPermissions.filter(
                                      (permission) => selectedPermissions.has(permission.code),
                                    ).length;
                                    const currentLevel = permissionLevelForGroup(
                                      resourcePermissions,
                                      selectedPermissions,
                                    );
                                    const canView = routinePermissions.some(
                                      (permission) => permission.action.toLowerCase() === "read",
                                    );
                                    const canManage = routinePermissions.some(
                                      (permission) => permission.action.toLowerCase() !== "read",
                                    );
                                    const levels: Array<{
                                      value: PermissionLevel;
                                      label: string;
                                      disabled?: boolean;
                                    }> = [
                                      { value: "NONE", label: "None" },
                                      { value: "VIEW", label: "View", disabled: !canView },
                                      { value: "MANAGE", label: "Manage", disabled: !canManage },
                                    ];

                                    return (
                                      <article
                                        key={resource}
                                        className="rounded-xl border border-slate-200 bg-white p-3 sm:flex sm:items-center sm:justify-between sm:gap-4"
                                      >
                                        <div className="min-w-0">
                                          <h3 className="text-sm font-semibold text-slate-800">
                                            {resource}
                                          </h3>
                                          <p className="mt-0.5 text-[11px] text-slate-500">
                                            {currentLevel === "MANAGE"
                                              ? "Can view and perform routine tasks"
                                              : currentLevel === "VIEW"
                                                ? "Can view information only"
                                                : "No routine access"}
                                            {selectedAdvancedCount > 0
                                              ? ` · ${selectedAdvancedCount} elevated actions enabled`
                                              : ""}
                                          </p>
                                        </div>
                                        <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:justify-end">
                                          <div
                                            role="group"
                                            aria-label={`${domain} ${resource} access level`}
                                            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
                                          >
                                            {levels.map((level) => (
                                              <button
                                                key={level.value}
                                                type="button"
                                                aria-pressed={currentLevel === level.value}
                                                disabled={
                                                  busy || selectedRoleManaged || level.disabled
                                                }
                                                onClick={() =>
                                                  changeResourceLevel(
                                                    resourcePermissions,
                                                    level.value,
                                                  )
                                                }
                                                className={cn(
                                                  "rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                                                  currentLevel === level.value
                                                    ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200"
                                                    : "text-slate-600 hover:text-slate-900",
                                                )}
                                              >
                                                {level.label}
                                              </button>
                                            ))}
                                          </div>
                                          {advancedPermissions.length > 0 && (
                                            <details className="group w-full sm:w-auto">
                                              <summary className="cursor-pointer list-none rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-center text-[11px] font-semibold text-amber-900 hover:bg-amber-100 sm:text-left">
                                                Elevated actions ({selectedAdvancedCount} enabled)
                                              </summary>
                                              <div className="mt-2 space-y-1 rounded-lg border border-amber-200 bg-amber-50/60 p-2 sm:min-w-64">
                                                {advancedPermissions.map((permission) => (
                                                  <label
                                                    key={permission.code}
                                                    className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-xs text-slate-700 hover:bg-white/80"
                                                  >
                                                    <input
                                                      type="checkbox"
                                                      checked={selectedPermissions.has(
                                                        permission.code,
                                                      )}
                                                      disabled={busy || selectedRoleManaged}
                                                      onChange={() =>
                                                        toggleAdvancedPermission(permission.code)
                                                      }
                                                      className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-700 focus:ring-amber-500"
                                                    />
                                                    <span>
                                                      <span className="block font-semibold">
                                                        {permission.action}
                                                      </span>
                                                      <span className="mt-0.5 block text-[10px] text-slate-500">
                                                        Elevated access for{" "}
                                                        {permission.resource.toLowerCase()}.
                                                      </span>
                                                    </span>
                                                  </label>
                                                ))}
                                              </div>
                                            </details>
                                          )}
                                        </div>
                                      </article>
                                    );
                                  })}
                              </CardContent>
                            )}
                          </Card>
                        );
                      })}
                  </>
                )}
              </>
            ) : (
              <EmptyState
                title="Choose a role to continue"
                description="Select a role on the left to review its access by area."
              />
            )}
          </div>
        </div>
      )}

      <Modal
        open={recommendedModal}
        title={`Use recommended access for ${selectedRole?.name ?? "role"}?`}
        description="This replaces the current choices in your draft. Nothing changes for users until you review and save."
        onClose={() => setRecommendedModal(false)}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            Recommended access follows the ERP&apos;s role profile. Any custom or elevated choices
            currently staged for this role will be replaced in the draft.
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRecommendedModal(false)}
              className="h-9 rounded-xl px-4 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void applyRecommendedPermissions()}
              className="h-9 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Use recommended access
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={reviewPermissionsModal}
        title={`Review access for ${selectedRole?.name ?? "role"}`}
        description="These choices apply to everyone assigned this role after you save. Individual campus and class scope stays unchanged."
        onClose={() => setReviewPermissionsModal(false)}
      >
        {selectedRole ? (
          <div className="space-y-4">
            {(() => {
              const draft = selectedRolePermissionSet();
              const saved = selectedRoleSavedPermissionSet();
              const summary = summarizeRoleAccess(access?.permissions ?? [], draft);
              const added = [...draft].filter((code) => !saved.has(code)).length;
              const removed = [...saved].filter((code) => !draft.has(code)).length;
              return (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-900">{selectedRole.name}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      {summary.manage} areas will allow routine changes; {summary.view} areas will
                      be view-only. {summary.advanced} elevated actions will remain enabled.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge variant="secondary" className="bg-emerald-50 text-emerald-800">
                        {added} access choices added
                      </Badge>
                      <Badge variant="secondary" className="bg-rose-50 text-rose-800">
                        {removed} access choices removed
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs leading-5 text-slate-600">
                    Saving updates access for every assigned user immediately. Anyone already signed
                    in should refresh to update their available pages. Campus and class restrictions
                    stay unchanged.
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => setReviewPermissionsModal(false)}
                      className="h-9 rounded-xl px-4 text-xs font-semibold"
                    >
                      Keep editing
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || !selectedRoleDraftIsDirty()}
                      onClick={() => void persistPermissions([...draft])}
                      className="h-9 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      {busy ? "Saving…" : "Save access changes"}
                    </Button>
                  </div>
                </>
              );
            })()}
          </div>
        ) : null}
      </Modal>

      {/* User Profile History Modal */}
      <Modal
        open={Boolean(profileUser)}
        title={profileUser?.name ?? "User Profile"}
        {...(profileUser?.email ? { description: profileUser.email } : {})}
        onClose={() => setProfileUser(null)}
      >
        {profileUser ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
              <div>
                <dt className="text-slate-400 font-bold uppercase text-[9px]">Status</dt>
                <dd className="font-extrabold text-slate-800 mt-0.5">{profileUser.status}</dd>
              </div>
              <div>
                <dt className="text-slate-400 font-bold uppercase text-[9px]">Active Roles</dt>
                <dd className="font-extrabold text-brand-600 mt-0.5">
                  {profileAssignments.filter((item) => item.isActive).length} active
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 font-bold uppercase text-[9px]">Created</dt>
                <dd className="font-semibold text-slate-700 mt-0.5">
                  {new Date(profileUser.createdAt).toLocaleDateString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 font-bold uppercase text-[9px]">Last Modified</dt>
                <dd className="font-semibold text-slate-700 mt-0.5">
                  {new Date(profileUser.updatedAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900">Role Assignment History</h4>
              {profileAssignments.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <strong className="text-slate-900">{roleName(item.roleId)}</strong>
                    <Badge
                      variant={item.isActive ? "success" : "secondary"}
                      className="text-[9px] px-1.5 py-0 font-bold"
                    >
                      {item.isActive ? "ACTIVE" : "REVOKED"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 font-medium">
                    {scopeLabel(item.scope)} · Assigned {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
              {!profileAssignments.length && (
                <p className="text-xs text-slate-400">No role assignment history found.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add Role Modal */}
      <Modal
        open={roleModal}
        title="Create Tenant Role"
        description="Custom roles allow scoping granular permissions for faculty and staff."
        onClose={() => setRoleModal(false)}
      >
        <form className="space-y-4" onSubmit={(e) => void submitRole(e)}>
          <div className="space-y-1.5">
            <Label htmlFor="new-role-name" className="text-xs font-bold text-slate-700">
              Role Name
            </Label>
            <Input
              id="new-role-name"
              required
              placeholder="e.g. Department Head, Fee Clerk"
              value={roleForm.name}
              onChange={(event) =>
                setRoleForm((v) => ({ ...v, name: event.target.value, code: event.target.value }))
              }
              className="h-10 rounded-xl text-xs font-semibold"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-role-desc" className="text-xs font-bold text-slate-700">
              Description
            </Label>
            <textarea
              id="new-role-desc"
              value={roleForm.description}
              onChange={(event) => setRoleForm((v) => ({ ...v, description: event.target.value }))}
              rows={3}
              placeholder="Describe access responsibilities..."
              className="flex w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none shadow-2xs"
            />
          </div>
          <Separator />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRoleModal(false)}
              className="h-9 px-4 text-xs font-bold rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={busy}
              className="h-9 px-4 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-xs"
            >
              Create Role
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Role Modal */}
      <Modal
        open={assignModal}
        title={`${selectedUser && assignmentsFor(selectedUser.id).length ? "Manage Roles for" : "Assign Role to"} ${selectedUser?.name ?? "User"}`}
        description={
          selectedUser && assignmentsFor(selectedUser.id).length
            ? "Review the current assignment or add a role for the campuses this person needs."
            : "Select a role and grant access only to the campuses this person needs."
        }
        onClose={() => setAssignModal(false)}
      >
        <form className="space-y-4" onSubmit={(e) => void submitAssignment(e)}>
          {selectedUser && assignmentsFor(selectedUser.id).length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">Current Roles</Label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {assignmentsFor(selectedUser.id).map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                  >
                    <ShieldCheck size={13} className="text-indigo-600" />
                    <span className="font-bold text-slate-800">{roleName(item.roleId)}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {scopeLabel(item.scope)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="assign-role-id" className="text-xs font-bold text-slate-700">
              {selectedUser && assignmentsFor(selectedUser.id).length
                ? "Add Another Role"
                : "Security Role"}
            </Label>
            {selectedUser && availableRolesFor(selectedUser.id).length ? (
              <select
                id="assign-role-id"
                required
                value={assignment.roleId}
                onChange={(event) => setAssignment((v) => ({ ...v, roleId: event.target.value }))}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-2xs"
              >
                {availableRolesFor(selectedUser.id).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            ) : hasUnconfiguredActiveRoles() ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">
                No configured roles are available. Set up the required access in the{" "}
                <Link to="/admin/access/permissions" className="font-bold underline">
                  Permission Matrix
                </Link>{" "}
                before assigning or inviting a user.
              </p>
            ) : unsupportedActiveRoleNames().length ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-900">
                No supported role is available for assignment. Workspace setup is still pending for:{" "}
                {unsupportedActiveRoleNames().join(", ")}.
              </p>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-500">
                All configured active roles are already assigned to this user.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assign-scope" className="text-xs font-bold text-slate-700">
              Access Scope
            </Label>
            <select
              id="assign-scope"
              value={assignment.scopeType}
              onChange={(event) =>
                setAssignment((v) => ({
                  ...v,
                  scopeType: event.target.value as AccessScopeType,
                  campusIds: [],
                }))
              }
              className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-2xs"
            >
              <option value="TENANT">All Campuses (Global Access)</option>
              <option value="CAMPUS">Selected Campus(es) Only</option>
              <option value="ASSIGNED_ONLY">Assigned Records Only</option>
            </select>
          </div>

          {assignment.scopeType === "CAMPUS" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Allowed Campuses</Label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 max-h-40 overflow-y-auto">
                {campuses.map((campus) => (
                  <label
                    key={campus.id}
                    className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={assignment.campusIds.includes(campus.id)}
                      onChange={(event) =>
                        setAssignment((v) => ({
                          ...v,
                          campusIds: event.target.checked
                            ? [...v.campusIds, campus.id]
                            : v.campusIds.filter((id) => id !== campus.id),
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span>{campus.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <Separator />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAssignModal(false)}
              className="h-9 px-4 text-xs font-bold rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={
                busy ||
                !assignment.roleId ||
                (assignment.scopeType === "CAMPUS" && !assignment.campusIds.length)
              }
              className="h-9 px-4 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-xs"
            >
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
