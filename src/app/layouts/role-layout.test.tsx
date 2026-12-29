import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionPayload } from "../../features/session/model/session.types";
import { RoleLayout } from "./role-layout";
import { ServiceRoleLayout } from "./service-role-layout";
import { TenantLayout } from "./tenant-layout";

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
  OperatingAcademicYearControl: () => null,
  OperatingCampusControl: () => null,
  OperatingContextControls: () => null,
}));

function accountantSession(
  permissions: string[] = [
    "finance.dashboard.read",
    "finance.fee-order.read",
    "finance.payment.collect",
    "finance.payment.read",
    "finance.receipt.read",
    "finance.reconciliation.manage",
  ],
): SessionPayload {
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
          <Route path="/accountant/collections" element={<div>Collections workspace</div>} />
          <Route path="/accountant/students" element={<div>Student directory workspace</div>} />
          <Route path="/accountant/admissions/enquiries" element={<div>Enquiry workspace</div>} />
          <Route
            path="/accountant/admissions/admitted-students"
            element={<div>Admitted students workspace</div>}
          />
          <Route path="/accountant/academics/setup" element={<div>Academic setup</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

function admissionOfficerSession(permissions: string[]): SessionPayload {
  return {
    user: {
      id: "admission-officer-1",
      email: "admissions@example.com",
      role: "ADMISSION_OFFICER",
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

function renderAdmissionOfficer(path = "/admissions/enquiries") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RoleLayout />}>
          <Route path="/admissions/enquiries" element={<div>Admission enquiries</div>} />
          <Route path="/admissions/applications" element={<div>Admission applications</div>} />
        </Route>
        <Route path="/workspace-unavailable" element={<div>Workspace unavailable</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("admin sidebar", () => {
  afterEach(cleanup);

  function renderAdmin() {
    currentSession = accountantSession(["*"]);
    currentSession.user.role = "TENANT_ADMIN";
    currentSession.user.email = "office.manager@example.com";
    currentSession.user.fullName = "office.manager";
    return render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <TenantLayout />
      </MemoryRouter>,
    );
  }

  it("opens every permitted group on entry and keeps sections independently collapsible", () => {
    const view = renderAdmin();
    const nav = within(screen.getByRole("navigation"));
    const groups = [
      "Admissions",
      "Students & staff",
      "Academic operations",
      "Examinations & assessments",
      "Finance",
      "Settings",
      "Reports",
    ];
    for (const name of groups) {
      expect(nav.getByRole("button", { name })).toHaveAttribute("aria-expanded", "true");
    }
    fireEvent.click(nav.getByRole("button", { name: "Admissions" }));
    expect(nav.queryByRole("link", { name: "Student Applications" })).toBeNull();
    expect(nav.getByRole("link", { name: "Fee Collections" })).toBeVisible();
    view.unmount();
    renderAdmin();
    expect(screen.getByRole("link", { name: "Student Applications" })).toBeVisible();
  });

  it("shows Admin only once when the saved name is the email username", () => {
    renderAdmin();
    const sidebar = screen.getByRole("complementary");
    expect(within(sidebar).getByText("Admin")).toBeVisible();
    expect(within(sidebar).getByText("Office Manager")).toBeVisible();
    expect(sidebar).not.toHaveTextContent("@example.com");
    expect(within(sidebar).getByRole("link", { name: "Sign out" })).toBeVisible();
  });
});

describe("operations navigation", () => {
  afterEach(cleanup);
  it.each([
    ["HR_MANAGER", "HR Manager"],
    ["LIBRARIAN", "Librarian"],
    ["TRANSPORT_MANAGER", "Transport Manager"],
    ["HOSTEL_WARDEN", "Hostel Warden"],
  ] as const)("limits %s search to visible pages", async (role, label) => {
    currentSession = accountantSession([
      "academics.student.directory.read",
      "identity.employee.read",
    ]);
    currentSession.user.role = role;
    render(
      <MemoryRouter initialEntries={["/operations/dashboard"]}>
        <Routes>
          <Route element={<ServiceRoleLayout />}>
            <Route path="/operations/dashboard" element={<div>Overview content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    const sidebar = screen.getByRole("complementary");
    expect(within(sidebar).getByText(label)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Quick Search" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(role === "HR_MANAGER" ? "Staff Directory" : "Student Lookup");
    expect(dialog).not.toHaveTextContent(
      role === "HR_MANAGER" ? "Student Lookup" : "Staff Directory",
    );
  });
});

describe("accountant role layout", () => {
  afterEach(cleanup);

  beforeEach(() => {
    currentSession = accountantSession();
  });

  it("opens only permitted pages from keyboard search", async () => {
    currentSession = accountantSession(["finance.dashboard.read", "finance.fee-order.read"]);
    renderAccountant();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: "Quick Search" });
    const input = within(dialog).getByRole("searchbox");
    expect(dialog).not.toHaveTextContent("Receipts");
    fireEvent.change(input, { target: { value: "Receipt" } });
    expect(within(dialog).getByRole("status")).toHaveTextContent("No matching pages");
    fireEvent.change(input, { target: { value: "Fee Collections" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText("Collections workspace")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows a readable login and role when the profile has no name", () => {
    currentSession.user.email = "finance.desk@example.com";
    currentSession.user.fullName = "finance.desk@example.com";
    renderAccountant();
    const sidebar = screen.getByRole("complementary");
    expect(within(sidebar).getByText("Accountant")).toBeVisible();
    expect(within(sidebar).getByText("Finance Desk")).toBeVisible();
    expect(sidebar).not.toHaveTextContent("@example.com");
  });

  it("uses the shared dark navy application sidebar", () => {
    renderAccountant();

    expect(screen.getByRole("complementary")).toHaveClass("bg-slate-900");
    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
  });

  it("links the top-right profile shortcut to the accountant profile", () => {
    renderAccountant();

    expect(screen.getByRole("link", { name: "Open profile" })).toHaveAttribute(
      "href",
      "/accountant/profile",
    );
  });

  it("lets accountant navigation groups collapse while keeping the active section clear", () => {
    renderAccountant();

    const section = screen.getByRole("button", { name: "Finance operations" });
    expect(section).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Fee Collections" })).toBeVisible();

    fireEvent.click(section);
    expect(section).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Fee Collections", hidden: true })).not.toBeVisible();

    fireEvent.click(section);
    expect(section).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Fee Collections" })).toBeVisible();
  });

  it("shows the student directory when student read access is enabled", () => {
    currentSession = accountantSession(["finance.dashboard.read", "academics.student.read"]);
    renderAccountant("/accountant/students");

    expect(screen.getByRole("link", { name: "Student Directory" })).toBeInTheDocument();
    expect(screen.getByText("Student directory workspace")).toBeInTheDocument();
  });

  it("opens the Accountant workspace when Accountant is an assigned secondary role", () => {
    currentSession = {
      ...accountantSession(),
      user: {
        ...accountantSession().user,
        role: "ADMISSION_OFFICER",
        roles: [{ code: "ACCOUNTANT", name: "Accountant" }],
      },
    };
    renderAccountant();

    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
  });

  it("shows only admissions areas granted through the admin permission matrix", () => {
    currentSession = accountantSession(["finance.dashboard.read", "admissions.enquiry.read"]);
    renderAccountant();

    expect(screen.getByRole("link", { name: "Admission Enquiries" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Student Applications" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admitted Students" })).not.toBeInTheDocument();
  });

  it("shows Admitted Students to an accountant with application read access", () => {
    currentSession = accountantSession(["finance.dashboard.read", "admissions.application.read"]);
    renderAccountant("/accountant/admissions/admitted-students");

    expect(screen.getByRole("link", { name: "Admitted Students" })).toBeInTheDocument();
    expect(screen.getByText("Admitted students workspace")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create Application" })).not.toBeInTheDocument();
  });

  it("keeps fee collections visible when the accountant has fee-order read access only", () => {
    currentSession = accountantSession(["finance.dashboard.read", "finance.fee-order.read"]);
    renderAccountant("/accountant/collections");

    expect(screen.getByRole("link", { name: "Fee Collections" })).toBeInTheDocument();
    expect(screen.getByText("Collections workspace")).toBeInTheDocument();
  });

  it("blocks a direct admissions URL when its permission is absent", () => {
    renderAccountant("/accountant/admissions/enquiries");

    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Enquiry workspace")).not.toBeInTheDocument();
  });

  it("shows academic administration only when the role has a management permission", () => {
    currentSession = accountantSession(["finance.dashboard.read", "academics.structure.manage"]);
    renderAccountant();

    expect(screen.getByRole("link", { name: "Academic Structure" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Classes & Sections" })).not.toBeInTheDocument();
  });

  it("blocks direct academic administration routes without management permission", () => {
    currentSession = accountantSession(["finance.dashboard.read", "academics.structure.read"]);
    renderAccountant("/accountant/academics/setup");

    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Academic setup")).not.toBeInTheDocument();
  });

  it("hides accountant finance areas removed by the permission matrix", () => {
    currentSession = accountantSession(["finance.dashboard.read"]);
    renderAccountant("/accountant/dashboard");

    expect(screen.getByRole("link", { name: "Finance Overview" })).toBeVisible();
    expect(screen.queryByText("Fee Collections")).not.toBeInTheDocument();
    expect(screen.queryByText("Outstanding Fees")).not.toBeInTheDocument();
    expect(screen.queryByText("Receipts")).not.toBeInTheDocument();
    expect(screen.queryByText("Reconciliation")).not.toBeInTheDocument();
  });

  it("blocks a direct accountant finance URL when its permission is absent", () => {
    currentSession = accountantSession(["finance.dashboard.read"]);
    renderAccountant("/accountant/collections");

    expect(screen.getByRole("link", { name: "Finance Overview" })).toBeVisible();
    expect(screen.getByText("Finance dashboard")).toBeInTheDocument();
  });
});

describe("admission officer role layout", () => {
  afterEach(cleanup);

  it("keeps a real name alongside the assigned role", () => {
    currentSession = admissionOfficerSession(["admissions.enquiry.read"]);
    currentSession.user.fullName = "Ananya Rao";
    renderAdmissionOfficer();
    const sidebar = within(screen.getByRole("complementary"));
    expect(sidebar.getByText("Ananya Rao")).toBeVisible();
    expect(sidebar.getByText("Admission Officer")).toBeVisible();
  });

  it("shows only the admission areas granted by the permission matrix", () => {
    currentSession = admissionOfficerSession(["admissions.enquiry.read"]);
    renderAdmissionOfficer();

    expect(screen.getByRole("link", { name: "Enquiries" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Applications" })).not.toBeInTheDocument();
    expect(screen.getByText("Admission enquiries")).toBeInTheDocument();
  });

  it("blocks a direct admission URL when its permission is absent", () => {
    currentSession = admissionOfficerSession(["admissions.enquiry.read"]);
    renderAdmissionOfficer("/admissions/applications");

    expect(screen.getByText("Admission enquiries")).toBeInTheDocument();
    expect(screen.queryByText("Admission applications")).not.toBeInTheDocument();
  });

  it("shows the unavailable page when no admission area is granted", () => {
    currentSession = admissionOfficerSession([]);
    renderAdmissionOfficer();

    expect(screen.getByText("Workspace unavailable")).toBeInTheDocument();
  });
});
