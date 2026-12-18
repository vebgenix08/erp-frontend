import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ApplicationDetail } from "./application-detail";
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: { user: { role: "TENANT_ADMIN", permissions: [] } } }),
}));

const api = vi.hoisted(() => ({
  approveApplication: vi.fn(),
  checkApplicationDuplicates: vi.fn(),
  confirmApplication: vi.fn(),
  getApplication: vi.fn(),
  rejectApplication: vi.fn(),
  updateApplication: vi.fn(),
  listClasses: vi.fn(),
  listSections: vi.fn(),
  getStudentByAdmissionApplicationId: vi.fn(),
  listTenantTemplates: vi.fn(),
  getFileDownloadUrl: vi.fn(),
}));

vi.mock("../api/applications.api", () => ({
  approveApplication: api.approveApplication,
  checkApplicationDuplicates: api.checkApplicationDuplicates,
  confirmApplication: api.confirmApplication,
  getApplication: api.getApplication,
  rejectApplication: api.rejectApplication,
  updateApplication: api.updateApplication,
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClassesWithProgramContext: api.listClasses,
  listSections: api.listSections,
}));
vi.mock("../../students/api/students.api", () => ({
  getStudentByAdmissionApplicationId: api.getStudentByAdmissionApplicationId,
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  listTenantTemplates: api.listTenantTemplates,
}));
vi.mock("../../storage/api/files.api", () => ({
  getFileDownloadUrl: api.getFileDownloadUrl,
}));

describe("ApplicationDetail status", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  beforeEach(() => {
    api.getApplication.mockResolvedValue({
      id: "application-1",
      applicationNumber: "APP/2026-27/000001",
      campusId: "campus-1",
      academicYearId: "year-1",
      academicTargetId: "class-1",
      status: "SUBMITTED",
      studentName: "Maya Rao",
      phone: "9000000000",
      parentName: "Kiran Rao",
      templateId: "template-1",
      templateVersion: 1,
      documents: [],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-12-10T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    });
    api.listClasses.mockResolvedValue([]);
    api.listSections.mockResolvedValue([]);
    api.listTenantTemplates.mockResolvedValue([]);
    api.checkApplicationDuplicates.mockResolvedValue({
      applicationId: "application-1",
      hasPotentialDuplicates: false,
      matches: [],
      checkedAt: "2026-12-10T08:00:00.000Z",
    });
  });

  it("uses the light status badge style for submitted applications", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    const submitted = await screen.findByText("Submitted");
    expect(submitted).toHaveClass("bg-blue-50", "text-blue-700", "border-blue-200");
    expect(submitted).not.toHaveClass("bg-blue-600");
  });

  it("requires explicit review before confirming when possible duplicate records exist", async () => {
    const user = userEvent.setup();
    api.getApplication.mockResolvedValue({
      id: "application-1",
      applicationNumber: "APP/2026-27/000001",
      campusId: "campus-1",
      academicYearId: "year-1",
      academicTargetId: "class-1",
      sectionId: "section-1",
      status: "APPROVED",
      studentName: "Maya Rao",
      phone: "9000000000",
      parentName: "Kiran Rao",
      templateId: "template-1",
      templateVersion: 1,
      documents: [],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-12-10T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    });
    api.checkApplicationDuplicates.mockResolvedValue({
      applicationId: "application-1",
      hasPotentialDuplicates: true,
      matches: [
        {
          applicationId: "application-2",
          applicationNumber: "APP/2026-27/000002",
          studentName: "Maya Rao",
          status: "SUBMITTED",
          reasons: ["PHONE"],
        },
      ],
      checkedAt: "2026-12-10T08:00:00.000Z",
    });

    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Confirm Admission" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Maya Rao")).toBeInTheDocument();
    expect(within(dialog).getByText("Same phone number")).toBeInTheDocument();
    const confirmButton = within(dialog).getByRole("button", { name: "Confirm Admission" });
    expect(confirmButton).toBeDisabled();
    await user.click(confirmButton);
    expect(api.confirmApplication).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("checkbox", { name: "Acknowledge duplicate review" }),
    );
    await user.click(confirmButton);

    await waitFor(() => expect(api.confirmApplication).toHaveBeenCalledWith("application-1", true));
  });

  it("confirms with an explicit false acknowledgment when no possible matches exist", async () => {
    const user = userEvent.setup();
    api.getApplication.mockResolvedValue({
      id: "application-1",
      applicationNumber: "APP/2026-27/000001",
      campusId: "campus-1",
      academicYearId: "year-1",
      academicTargetId: "class-1",
      sectionId: "section-1",
      status: "APPROVED",
      studentName: "Maya Rao",
      phone: "9000000000",
      parentName: "Kiran Rao",
      templateId: "template-1",
      templateVersion: 1,
      documents: [],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-12-10T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    });

    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Confirm Admission" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("No Potential Matches Found")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Confirm Admission" }));

    await waitFor(() =>
      expect(api.confirmApplication).toHaveBeenCalledWith("application-1", false),
    );
  });

  it.each(["9000000000", "9000000002"])(
    "edits draft contact while preserving a distinct guardian phone %s",
    async (parentPhone) => {
      const user = userEvent.setup();
      const original = { ...(await api.getApplication()), status: "DRAFT", parentPhone };
      api.getApplication.mockResolvedValue(original);
      api.updateApplication.mockResolvedValue({ ...original, phone: "9000000001" });
      render(
        <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
          <Routes>
            <Route
              path="/admin/admissions/applications/:applicationId"
              element={<ApplicationDetail />}
            />
          </Routes>
        </MemoryRouter>,
      );
      await user.click(await screen.findByRole("button", { name: "Edit applicant details" }));
      const field = screen.getByLabelText("Contact number");
      await user.clear(field);
      await user.type(field, "9000000001");
      await user.click(screen.getByRole("button", { name: "Save changes" }));
      expect(api.updateApplication).toHaveBeenCalledWith("application-1", {
        studentName: "Maya Rao",
        phone: "9000000001",
        ...(parentPhone === original.phone ? { parentPhone: "9000000001" } : {}),
      });
    },
  );

  it("allows confirmation with an assigned class and no section", async () => {
    api.getApplication.mockResolvedValue({
      id: "application-1",
      applicationNumber: "APP/2026-27/000001",
      campusId: "campus-1",
      academicYearId: "year-1",
      academicTargetId: "class-1",
      status: "APPROVED",
      studentName: "Maya Rao",
      phone: "9000000000",
      templateId: "template-1",
      templateVersion: 1,
      documents: [],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-12-10T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    });

    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    const confirmButton = await screen.findByRole("button", { name: "Confirm Admission" });
    expect(confirmButton).toBeEnabled();
  });

  it("opens an attached application document using its secure download URL", async () => {
    const user = userEvent.setup();
    api.getApplication.mockResolvedValue({
      id: "application-1",
      applicationNumber: "APP/2026-27/000001",
      campusId: "campus-1",
      academicYearId: "year-1",
      academicTargetId: "class-1",
      status: "SUBMITTED",
      studentName: "Maya Rao",
      phone: "9000000000",
      parentName: "Kiran Rao",
      templateId: "template-1",
      templateVersion: 1,
      documents: [
        {
          fileId: "file-1",
          fileName: "Maya R - Photograph - 20261213.jpg",
          documentType: "Photograph",
        },
      ],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-12-10T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    });
    api.getFileDownloadUrl.mockResolvedValue("https://files.example.invalid/signed-file");
    const open = vi.spyOn(window, "open").mockImplementation(() => null);

    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Open Maya Rao - Photograph - 20261213.jpg" }),
    );

    await waitFor(() => expect(api.getFileDownloadUrl).toHaveBeenCalledWith("file-1"));
    expect(open).toHaveBeenCalledWith(
      "https://files.example.invalid/signed-file",
      "_blank",
      "noopener,noreferrer",
    );
    open.mockRestore();
  });

  it("requires and records a reason before rejecting an application", async () => {
    const user = userEvent.setup();
    api.rejectApplication.mockResolvedValue({});

    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications/application-1"]}>
        <Routes>
          <Route
            path="/admin/admissions/applications/:applicationId"
            element={<ApplicationDetail />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = await screen.findByRole("dialog");
    const rejectButton = within(dialog).getByRole("button", { name: "Reject application" });
    expect(rejectButton).toBeDisabled();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Reason for rejection" }),
      "Required documents are missing",
    );
    await user.click(rejectButton);

    await waitFor(() =>
      expect(api.rejectApplication).toHaveBeenCalledWith(
        "application-1",
        "Required documents are missing",
      ),
    );
  });
});
