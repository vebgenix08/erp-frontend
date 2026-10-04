import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionPayload } from "../../features/session/model/session.types";
import { RoleLayout } from "./role-layout";

let currentSession: SessionPayload;

vi.mock("../../features/session/model/session-provider", () => ({
  useSession: () => ({ session: currentSession }),
}));
vi.mock("../../features/tenant-settings/model/selected-campus-provider", () => ({
  SelectedCampusProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../../features/tenant-settings/model/selected-academic-year-provider", () => ({
  SelectedAcademicYearProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../../features/tenant-settings/model/use-institution-branding", () => ({
  useInstitutionBranding: () => ({ name: "Test Institution", logoUrl: null }),
}));
vi.mock("../../features/session/model/use-member-profile-photo", () => ({
  useMemberProfilePhoto: () => null,
}));
vi.mock("./operating-context-controls", () => ({
  OperatingContextControls: () => null,
}));

function accountantSession(permissions: string[] = []): SessionPayload {
  return {
    user: {
      id: "accountant-1",
      email: "accountant@example.com",
      role: "ACCOUNTANT",
      roles: [],
      permissions,
      scopes: [],
      source: "jwt-claims",
    },
    tenant: { tenantId: "tenant-1", displayName: "Test Institution", source: "request" },
    selectedTenant: null,
    capabilities: { FINANCE: true, ADMISSIONS: true, ACADEMICS: true, EXAMS_RESULTS: true },
    authenticatedAt: new Date().toISOString(),
  };
}

function renderAccountant(path = "/accountant/dashboard") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RoleLayout />}>
          <Route path="/accountant/dashboard" element={<div>Finance dashboard</div>} />
          <Route path="/accountant/admissions/enquiries" element={<div>Enquiry workspace</div>} />
          <Route path="/accountant/academics/setup" element={<div>Academic setup</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("accountant role layout", () => {
  afterEach(cleanup);

  beforeEach(() => {
    currentSession = accountantSession();
  });

  it("uses the shared dark-blue application sidebar", () => {
    renderAccountant();

    expect(screen.getByRole("complementary")).toHaveClass("bg-[#0f172a]");
    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
  });

  it("shows only admissions areas granted through the admin permission matrix", () => {
    currentSession = accountantSession(["admissions.enquiry.read"]);
    renderAccountant();

    expect(screen.getByRole("link", { name: "Admission Enquiries" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Student Applications" })).not.toBeInTheDocument();
  });

  it("blocks a direct admissions URL when its permission is absent", () => {
    renderAccountant("/accountant/admissions/enquiries");

    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Enquiry workspace")).not.toBeInTheDocument();
  });

  it("shows academic administration only when the role has a management permission", () => {
    currentSession = accountantSession(["academics.structure.manage"]);
    renderAccountant();

    expect(screen.getByRole("link", { name: "Academic Structure" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Classes & Sections" })).not.toBeInTheDocument();
  });

  it("blocks direct academic administration routes without management permission", () => {
    currentSession = accountantSession(["academics.structure.read"]);
    renderAccountant("/accountant/academics/setup");

    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Academic setup")).not.toBeInTheDocument();
  });
});
