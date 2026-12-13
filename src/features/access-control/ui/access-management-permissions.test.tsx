import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  assignIdentityUserRole,
  listIdentityAssignmentPage,
  getIdentityAccess,
  listIdentityRolePage,
  listIdentityUserPage,
  saveIdentityRolePermissions,
} from "../api/access.api";
import { listCampuses } from "../../tenant-settings/api/settings.api";
import type { IdentityAccessSnapshot, IdentityRole } from "../model/access.types";
import { AccessManagement } from "./access-management";

vi.mock("../api/access.api", () => ({
  assignIdentityUserRole: vi.fn(),
  createIdentityRole: vi.fn(),
  getIdentityAccess: vi.fn(),
  listIdentityAssignmentPage: vi.fn(),
  listIdentityRolePage: vi.fn(),
  listIdentityUserPage: vi.fn(),
  revokeIdentityUserRole: vi.fn(),
  saveIdentityRolePermissions: vi.fn(),
  updateIdentityRole: vi.fn(),
}));

vi.mock("../../tenant-settings/api/settings.api", () => ({
  listCampuses: vi.fn(),
}));

vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: {
      id: "campus-current",
      tenantId: "tenant-1",
      code: "AAR-N",
      name: "Aarohan North Learning Campus",
      status: "ACTIVE",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  }),
}));

const accountant: IdentityRole = {
  id: "role-accountant",
  code: "ACCOUNTANT",
  name: "Accountant",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const tenantAdmin: IdentityRole = {
  id: "role-tenant-admin",
  code: "TENANT_ADMIN",
  name: "Tenant Admin",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const administrator: IdentityRole = {
  id: "role-administrator",
  code: "ADMIN",
  name: "Administrator",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const studentRole: IdentityRole = {
  id: "role-student",
  code: "STUDENT",
  name: "Student",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const parentRole: IdentityRole = {
  id: "role-parent",
  code: "PARENT",
  name: "Parent",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const librarian: IdentityRole = {
  id: "role-librarian",
  code: "LIBRARIAN",
  name: "Librarian",
  isSystemRole: true,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const accessSnapshot: IdentityAccessSnapshot = {
  permissions: [
    {
      code: "finance.payment.read",
      domain: "Finance",
      resource: "Payments",
      action: "Read",
      label: "Payments read",
    },
    {
      code: "finance.payment.collect",
      domain: "Finance",
      resource: "Payments",
      action: "Collect",
      label: "Payments collect",
    },
    {
      code: "finance.payment.void",
      domain: "Finance",
      resource: "Payments",
      action: "Void",
      label: "Payments void",
    },
  ],
  assignments: [],
  rolePermissions: [{ id: "binding-1", roleId: accountant.id, permission: "finance.payment.read" }],
  recommendedRolePermissions: [],
};

function renderPermissionEditor() {
  return render(
    <MemoryRouter>
      <AccessManagement view="permissions" />
    </MemoryRouter>,
  );
}

function renderRoleList() {
  return render(
    <MemoryRouter>
      <AccessManagement view="roles" />
    </MemoryRouter>,
  );
}

describe("AccessManagement permission editor", () => {
  beforeEach(() => {
    vi.mocked(getIdentityAccess).mockResolvedValue(accessSnapshot);
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [accountant, tenantAdmin, studentRole, parentRole],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(listIdentityUserPage).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 1,
      total: 0,
      totalPages: 0,
    });
    vi.mocked(listIdentityAssignmentPage).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 100,
      total: 0,
      totalPages: 0,
    });
    vi.mocked(assignIdentityUserRole).mockResolvedValue({
      id: "assignment-1",
      userId: "staff-user",
      roleId: accountant.id,
      scope: { scopeType: "CAMPUS", campusIds: ["campus-current"] },
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(listCampuses).mockResolvedValue([]);
    vi.mocked(saveIdentityRolePermissions).mockImplementation(async ({ roleId, permissions }) =>
      permissions.map((permission, index) => ({
        id: `binding-${index}`,
        roleId,
        permission,
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("stages routine access, reviews the impact, and saves only routine permissions", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();

    await user.click(await screen.findByRole("button", { name: /Accountant/ }));
    await user.click(screen.getByRole("button", { name: /Finance/ }));
    const accessControls = screen.getByRole("group", { name: "Finance Payments access level" });
    await user.click(within(accessControls).getByRole("button", { name: "Manage" }));

    expect(saveIdentityRolePermissions).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Review and save" }));
    expect(screen.getByRole("heading", { name: "Review access for Accountant" })).toBeTruthy();
    expect(screen.getByText(/already signed in should refresh/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save access changes" }));

    await waitFor(() => expect(saveIdentityRolePermissions).toHaveBeenCalledOnce());
    expect(saveIdentityRolePermissions).toHaveBeenCalledWith({
      roleId: accountant.id,
      permissions: ["finance.payment.read", "finance.payment.collect"],
    });
  });

  it("requires an explicit elevated-action selection", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();

    await user.click(await screen.findByRole("button", { name: /Accountant/ }));
    await user.click(screen.getByRole("button", { name: /Finance/ }));
    await user.click(screen.getByText("Elevated actions (0 enabled)"));
    await user.click(screen.getByRole("checkbox", { name: /Void/ }));
    await user.click(screen.getByRole("button", { name: "Review and save" }));
    await user.click(screen.getByRole("button", { name: "Save access changes" }));

    await waitFor(() => expect(saveIdentityRolePermissions).toHaveBeenCalledOnce());
    const saved = vi.mocked(saveIdentityRolePermissions).mock.calls[0]?.[0];
    expect(saved?.permissions).toContain("finance.payment.void");
    expect(saved?.permissions).not.toContain("finance.payment.collect");
  });

  it("applies Manage all to routine permissions without granting elevated actions", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();

    await user.click(await screen.findByRole("button", { name: /Accountant/ }));
    await user.click(screen.getByRole("button", { name: /Finance/ }));
    await user.click(
      screen.getByRole("button", { name: "Manage all available routine areas in Finance" }),
    );

    expect(saveIdentityRolePermissions).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Review and save" }));
    await user.click(screen.getByRole("button", { name: "Save access changes" }));

    await waitFor(() => expect(saveIdentityRolePermissions).toHaveBeenCalledOnce());
    const saved = vi.mocked(saveIdentityRolePermissions).mock.calls[0]?.[0];
    expect(saved?.permissions).toContain("finance.payment.read");
    expect(saved?.permissions).toContain("finance.payment.collect");
    expect(saved?.permissions).not.toContain("finance.payment.void");
  });

  it("applies View all while preserving already enabled elevated actions", async () => {
    const user = userEvent.setup();
    vi.mocked(getIdentityAccess).mockResolvedValue({
      ...accessSnapshot,
      rolePermissions: [
        { id: "binding-read", roleId: accountant.id, permission: "finance.payment.read" },
        { id: "binding-collect", roleId: accountant.id, permission: "finance.payment.collect" },
        { id: "binding-void", roleId: accountant.id, permission: "finance.payment.void" },
      ],
    });
    renderPermissionEditor();

    await user.click(await screen.findByRole("button", { name: /Accountant/ }));
    await user.click(screen.getByRole("button", { name: /Finance/ }));
    await user.click(
      screen.getByRole("button", { name: "View all available routine areas in Finance" }),
    );
    await user.click(screen.getByRole("button", { name: "Review and save" }));
    await user.click(screen.getByRole("button", { name: "Save access changes" }));

    await waitFor(() => expect(saveIdentityRolePermissions).toHaveBeenCalledOnce());
    const saved = vi.mocked(saveIdentityRolePermissions).mock.calls[0]?.[0];
    expect(saved?.permissions).toContain("finance.payment.read");
    expect(saved?.permissions).not.toContain("finance.payment.collect");
    expect(saved?.permissions).toContain("finance.payment.void");
  });

  it("explains and locks the system-managed Tenant Admin permissions", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();

    await user.click(await screen.findByRole("button", { name: /Tenant Admin/ }));
    expect(screen.getByRole("note")).toHaveTextContent("Tenant Admin always keeps full access");
    await user.click(screen.getByRole("button", { name: /Finance/ }));

    const accessControls = screen.getByRole("group", { name: "Finance Payments access level" });
    expect(within(accessControls).getByRole("button", { name: "Manage" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Review and save" })).toBeDisabled();

    await user.click(screen.getByText(/^Elevated actions \(/));
    expect(screen.getByRole("checkbox", { name: /Void/ })).toBeDisabled();
    expect(saveIdentityRolePermissions).not.toHaveBeenCalled();
  });

  it("explains that Student and Parent access is managed by linked portal accounts", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();

    expect(await screen.findByText("Student portal access")).toBeInTheDocument();
    expect(screen.getByText("Parent portal access")).toBeInTheDocument();
    await user.click(screen.getByText("Student portal access"));

    expect(screen.getByRole("note")).toHaveTextContent(
      "Student access is managed through the linked student portal account",
    );
    expect(screen.getByRole("note")).toHaveTextContent(
      "This permission matrix does not control portal access.",
    );
    expect(screen.queryByText("Recommended access for Student")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review and save" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Academics" })).not.toBeInTheDocument();
    expect(screen.queryByText(/0\s+areas to manage/)).not.toBeInTheDocument();
    expect(saveIdentityRolePermissions).not.toHaveBeenCalled();
  });

  it("keeps Parent portal access out of the generic permission matrix", async () => {
    const user = userEvent.setup();
    renderPermissionEditor();
    await user.click(await screen.findByText("Parent portal access"));

    expect(screen.getByRole("note")).toHaveTextContent(
      "Parent access is managed through the linked parent portal account and its linked learners",
    );
    expect(screen.queryByRole("heading", { name: "Academics" })).not.toBeInTheDocument();
    expect(screen.queryByText(/0\s+areas to manage/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review and save" })).not.toBeInTheDocument();
    expect(saveIdentityRolePermissions).not.toHaveBeenCalled();
  });

  it("marks legacy Administrator as non-assignable and explains portal roles", async () => {
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [accountant, administrator, tenantAdmin, studentRole, parentRole],
      page: 1,
      pageSize: 100,
      total: 5,
      totalPages: 1,
    });
    render(
      <MemoryRouter>
        <AccessManagement view="roles" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Legacy System Role")).toBeInTheDocument();
    expect(screen.getByText("NOT ASSIGNABLE")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Legacy compatibility role. Assign Tenant Admin for tenant-wide administration.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Not assignable · use Tenant Admin")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Access not configured · Set up permissions/ }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Portal managed")).toHaveLength(2);
  });

  it("labels assigned student and parent access as portal managed, not unconfigured", async () => {
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [studentRole, parentRole],
      page: 1,
      pageSize: 100,
      total: 2,
      totalPages: 1,
    });
    vi.mocked(listIdentityUserPage).mockResolvedValue({
      items: [
        {
          id: "student-user",
          name: "Aarav Rao",
          email: "aarav@example.edu",
          status: "ACTIVE",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "parent-user",
          name: "Rao Parent",
          email: "parent@example.edu",
          status: "ACTIVE",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 2,
      totalPages: 1,
    });
    vi.mocked(listIdentityAssignmentPage).mockResolvedValue({
      items: [
        {
          id: "student-assignment",
          userId: "student-user",
          roleId: studentRole.id,
          scope: { scopeType: "CAMPUS", campusIds: ["campus-current"] },
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "parent-assignment",
          userId: "parent-user",
          roleId: parentRole.id,
          scope: { scopeType: "CAMPUS", campusIds: ["campus-current"] },
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 100,
      total: 2,
      totalPages: 1,
    });

    render(
      <MemoryRouter>
        <AccessManagement view="users" />
      </MemoryRouter>,
    );

    expect(await screen.findAllByText("Portal managed")).toHaveLength(2);
    expect(screen.queryByText("Access not configured")).not.toBeInTheDocument();
  });

  it("does not offer unconfigured or portal-managed roles for manual assignment", async () => {
    const user = userEvent.setup();
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [accountant, administrator, tenantAdmin, studentRole, parentRole],
      page: 1,
      pageSize: 100,
      total: 5,
      totalPages: 1,
    });
    vi.mocked(listIdentityUserPage).mockResolvedValue({
      items: [
        {
          id: "staff-user",
          name: "Ananya Rao",
          email: "ananya@example.com",
          status: "ACTIVE",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    });
    render(
      <MemoryRouter>
        <AccessManagement view="users" />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Assign Role" }));
    const roleSelect = await screen.findByLabelText("Security Role");
    expect(within(roleSelect).getByRole("option", { name: "Accountant" })).toBeInTheDocument();
    expect(within(roleSelect).getByRole("option", { name: "Tenant Admin" })).toBeInTheDocument();
    expect(within(roleSelect).queryByRole("option", { name: "Administrator" })).toBeNull();
    expect(within(roleSelect).queryByRole("option", { name: "Student" })).toBeNull();
    expect(within(roleSelect).queryByRole("option", { name: "Parent" })).toBeNull();
  });

  it("defaults new role assignments to the current campus instead of global access", async () => {
    const user = userEvent.setup();
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [accountant],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(listIdentityUserPage).mockResolvedValue({
      items: [
        {
          id: "staff-user",
          name: "Ananya Rao",
          email: "ananya@example.com",
          status: "ACTIVE",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(listCampuses).mockResolvedValue([
      {
        id: "campus-current",
        tenantId: "tenant-1",
        code: "AAR-N",
        name: "Aarohan North Learning Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    render(
      <MemoryRouter>
        <AccessManagement view="users" />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Assign Role" }));
    expect(screen.getByLabelText("Access Scope")).toHaveValue("CAMPUS");
    expect(screen.getByLabelText("Aarohan North Learning Campus")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Confirm Assignment" }));

    await waitFor(() => expect(assignIdentityUserRole).toHaveBeenCalledOnce());
    expect(assignIdentityUserRole).toHaveBeenCalledWith({
      userId: "staff-user",
      roleId: accountant.id,
      scope: { scopeType: "CAMPUS", campusIds: ["campus-current"] },
    });
  });

  it("shows a configured service role as active and assignable", async () => {
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [librarian],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(getIdentityAccess).mockResolvedValue({
      ...accessSnapshot,
      rolePermissions: [
        { id: "binding-librarian", roleId: librarian.id, permission: "settings.dashboard.read" },
      ],
    });
    renderRoleList();

    expect(await screen.findByText("ACTIVE")).toBeVisible();
    expect(screen.queryByText("Coming soon · cannot be assigned yet")).toBeNull();
  });

  it("allows service-role permission profiles to be configured", async () => {
    vi.mocked(listIdentityRolePage).mockResolvedValue({
      items: [accountant, librarian],
      page: 1,
      pageSize: 100,
      total: 2,
      totalPages: 1,
    });
    renderPermissionEditor();

    const roleName = await screen.findByText("Librarian");
    expect(roleName.closest("button")).toBeEnabled();
    expect(screen.queryByText("Coming soon · workspace not ready")).toBeNull();
  });
});
