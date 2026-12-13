import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ApplicationWorkspace } from "./application-workspace";

const api = vi.hoisted(() => ({
  listApplicationPage: vi.fn(),
  checkApplicationDuplicates: vi.fn(),
  confirmApplication: vi.fn(),
  listClassesWithProgramContext: vi.fn(),
  listSections: vi.fn(),
  listEnquiryPage: vi.fn(),
  listTenantTemplates: vi.fn(),
  getStudentByAdmissionApplicationId: vi.fn(),
  deleteFile: vi.fn(),
  uploadFile: vi.fn(),
}));

vi.mock("../api/applications.api", () => ({
  approveApplication: vi.fn(),
  cancelApplication: vi.fn(),
  checkApplicationDuplicates: api.checkApplicationDuplicates,
  confirmApplication: api.confirmApplication,
  createApplication: vi.fn(),
  listApplicationPage: api.listApplicationPage,
  rejectApplication: vi.fn(),
  submitApplication: vi.fn(),
}));
vi.mock("../api/enquiries.api", () => ({ listEnquiryPage: api.listEnquiryPage }));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClassesWithProgramContext: api.listClassesWithProgramContext,
  listSections: api.listSections,
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  listTenantTemplates: api.listTenantTemplates,
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: { id: "campus-1", name: "Aarohan North" },
    loading: false,
  }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    selectedAcademicYear: { id: "year-1", name: "2026–27" },
    loading: false,
  }),
}));
vi.mock("../../students/api/students.api", () => ({
  getStudentByAdmissionApplicationId: api.getStudentByAdmissionApplicationId,
}));
vi.mock("../../storage/api/files.api", () => ({
  deleteFile: api.deleteFile,
  uploadFile: api.uploadFile,
}));

const approvedApplication = {
  id: "application-1",
  applicationNumber: "APP/2026-27/000001",
  campusId: "campus-1",
  academicYearId: "year-1",
  academicTargetId: "class-1",
  status: "APPROVED" as const,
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
};

describe("ApplicationWorkspace duplicate review", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  beforeEach(() => {
    api.listApplicationPage.mockResolvedValue({
      items: [approvedApplication],
      total: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
    });
    api.listClassesWithProgramContext.mockResolvedValue([
      { id: "class-1", name: "Grade 1", status: "ACTIVE" },
    ]);
    api.listSections.mockResolvedValue([]);
    api.listEnquiryPage.mockResolvedValue({ items: [], total: 0, limit: 20, offset: 0 });
    api.confirmApplication.mockResolvedValue({
      ...approvedApplication,
      status: "CONFIRMED",
      admissionNumber: "ADM/2026-27/000001",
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
  });

  it("shows matches and blocks admission confirmation until the reviewer acknowledges them", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications"]}>
        <ApplicationWorkspace />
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

  it("shows program context beside a duplicated class name", async () => {
    api.listClassesWithProgramContext.mockResolvedValue([
      {
        id: "class-1",
        name: "First PUC",
        programName: "Commerce",
        programCode: "COM",
        status: "ACTIVE",
      },
    ]);
    render(
      <MemoryRouter initialEntries={["/admin/admissions/applications"]}>
        <ApplicationWorkspace />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Commerce (COM) · First PUC")).toBeInTheDocument();
  });

  it("renders a read-only admitted-student list with the accountant student route", async () => {
    api.listApplicationPage.mockResolvedValue({
      items: [
        {
          ...approvedApplication,
          id: "confirmed-application-1",
          status: "CONFIRMED",
          admissionNumber: "ADM/2026-27/000001",
          sectionId: "section-a",
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
    });
    api.listSections.mockResolvedValue([{ id: "section-a", name: "A", classId: "class-1" }]);
    render(
      <MemoryRouter initialEntries={["/accountant/admissions/admitted-students"]}>
        <ApplicationWorkspace
          confirmedOnly
          applicationBasePath="/accountant/admissions/applications"
          studentBasePath="/accountant/students"
        />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Admitted Students" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "View Student" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New Application" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm Admission" })).not.toBeInTheDocument();
    expect(api.listApplicationPage).toHaveBeenCalledWith(
      expect.objectContaining({ status: "CONFIRMED" }),
    );
  });
});
