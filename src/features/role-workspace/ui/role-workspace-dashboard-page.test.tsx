import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { RoleWorkspaceDashboardPage } from "./role-workspace-dashboard-page";

const { sessionState } = vi.hoisted(() => ({ sessionState: { current: null as unknown } }));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: sessionState.current }),
}));
vi.mock("../../session/api/session.api", () => ({
  hasSessionPermission: (
    session: { user?: { permissions?: string[] } } | null,
    permission: string,
  ) => session?.user?.permissions?.includes(permission) ?? false,
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "North Campus" } }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year-1", name: "2026-27" } }),
}));

function renderWorkspace(role: string, permissions: string[]) {
  sessionState.current = { user: { role, permissions, roles: [] } };
  return render(
    <MemoryRouter>
      <RoleWorkspaceDashboardPage />
    </MemoryRouter>,
  );
}

describe("RoleWorkspaceDashboardPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("explains HR boundaries and labels update-only staff access as management", () => {
    renderWorkspace("HR_MANAGER", ["identity.employee.read", "identity.employee.update"]);

    expect(screen.getByText("Your current role scope")).toBeInTheDocument();
    expect(
      screen.getByText(/User invitations and role changes require separate permissions/),
    ).toBeInTheDocument();
    expect(screen.getByText("Manage records")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Student Lookup/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
  });

  it.each([
    ["LIBRARIAN", /Book circulation tools are not part of this workspace/],
    ["TRANSPORT_MANAGER", /Route and vehicle tools are not part of this workspace/],
    ["HOSTEL_WARDEN", /Room allocation tools are not part of this workspace/],
  ])("shows %s only its safe lookup workspace and states its current boundary", (role, scope) => {
    renderWorkspace(role, ["academics.student.directory.read"]);

    expect(screen.getByRole("link", { name: /Student Lookup/ })).toHaveAttribute(
      "href",
      "/operations/students",
    );
    expect(screen.getByText(scope)).toBeInTheDocument();
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Staff Directory/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
  });
});
