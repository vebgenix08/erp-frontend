import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EnquiryWorkspace } from "./enquiry-workspace";

const api = vi.hoisted(() => ({
  listEnquiryPage: vi.fn(),
  listClassesWithProgramContext: vi.fn(),
  listTenantTemplates: vi.fn(),
  createApplication: vi.fn(),
  submitApplication: vi.fn(),
  updateEnquiry: vi.fn(),
}));

vi.mock("../api/enquiries.api", () => ({
  closeEnquiry: vi.fn(),
  createEnquiry: vi.fn(),
  listEnquiryPage: api.listEnquiryPage,
  updateEnquiry: api.updateEnquiry,
}));
vi.mock("../api/applications.api", () => ({
  createApplication: api.createApplication,
  submitApplication: api.submitApplication,
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClassesWithProgramContext: api.listClassesWithProgramContext,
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

const enquiry = {
  id: "enquiry-1",
  enquiryNumber: "ENQ/2026-27/000001",
  campusId: "campus-1",
  academicYearId: "year-1",
  academicTargetId: "class-1",
  studentName: "Maya Rao",
  parentName: "Kiran Rao",
  phone: "9000000000",
  interestedClass: "Grade 1",
  customFields: JSON.stringify({
    "enquiry.enquiry.f2": "2019-05-15",
    "enquiry.enquiry.f3": "Female",
    "enquiry.enquiry.f16": "Walk-in",
  }),
  status: "CONTACTED" as const,
  templateId: "enquiry-template",
  templateVersion: 1,
  createdAt: "2026-12-10T08:00:00.000Z",
  updatedAt: "2026-12-10T08:00:00.000Z",
};

const draftApplication = {
  id: "application-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  academicTargetId: "class-1",
  status: "DRAFT" as const,
  studentName: "Maya Rao",
};

const submittedApplication = { ...draftApplication, status: "SUBMITTED" as const };

function renderWorkspace() {
  return render(
    <MemoryRouter initialEntries={["/admin/admissions/enquiries"]}>
      <Routes>
        <Route path="/admin/admissions/enquiries" element={<EnquiryWorkspace />} />
        <Route
          path="/admin/admissions/applications/:applicationId"
          element={<p>Application detail opened</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("EnquiryWorkspace conversion retry", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  beforeEach(() => {
    api.listEnquiryPage.mockResolvedValue({ items: [enquiry], total: 1, limit: 25, offset: 0 });
    api.listClassesWithProgramContext.mockResolvedValue([
      { id: "class-1", name: "Grade 1", status: "ACTIVE" },
    ]);
    api.listTenantTemplates.mockResolvedValue([
      {
        id: "enquiry-template",
        name: "Enquiry Form",
        status: "PUBLISHED",
        layout: "ENQUIRY_FORM",
        version: 1,
        publishedVersion: 1,
        fields: [
          {
            key: "enquiry.enquiry.f2",
            label: "Date of Birth",
            type: "date",
            order: 1,
            required: false,
            visible: true,
          },
          {
            key: "enquiry.enquiry.f3",
            label: "Gender",
            type: "select",
            order: 2,
            required: false,
            visible: true,
          },
          {
            key: "enquiry.enquiry.f16",
            label: "How did you hear about us?",
            type: "select",
            order: 3,
            required: false,
            visible: true,
          },
        ],
      },
      {
        id: "application-template",
        name: "Application Form",
        status: "PUBLISHED",
        layout: "APPLICATION_FORM",
        version: 1,
        publishedVersion: 1,
        fields: [
          {
            key: "application.dateOfBirth",
            label: "Date of Birth",
            type: "date",
            order: 1,
            required: false,
            visible: true,
          },
          {
            key: "application.gender",
            label: "Gender",
            type: "select",
            order: 2,
            required: false,
            visible: true,
          },
        ],
      },
    ]);
  });

  it("retries a saved draft after submission fails without creating another application", async () => {
    const user = userEvent.setup();
    api.createApplication.mockResolvedValue(draftApplication);
    api.submitApplication
      .mockRejectedValueOnce(new Error("Temporary network error"))
      .mockResolvedValueOnce(submittedApplication);
    api.updateEnquiry.mockResolvedValue({ ...enquiry, status: "CONVERTED" });
    renderWorkspace();

    expect(await screen.findByText("Walk-in")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Convert" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Temporary network error");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(await screen.findByText("Application detail opened")).toBeInTheDocument();
    expect(api.createApplication).toHaveBeenCalledTimes(2);
    expect(api.createApplication).toHaveBeenLastCalledWith(
      expect.objectContaining({
        dateOfBirth: "2019-05-15T00:00:00.000Z",
        gender: "FEMALE",
        customFields: expect.objectContaining({
          "application.dateOfBirth": "2019-05-15",
          "application.gender": "Female",
        }),
      }),
    );
    expect(api.submitApplication).toHaveBeenCalledTimes(2);
    expect(api.updateEnquiry).toHaveBeenCalledTimes(1);
    expect(api.updateEnquiry).toHaveBeenLastCalledWith("enquiry-1", {
      status: "CONVERTED",
      source: "Walk-in",
    });
  });

  it("finishes marking the enquiry converted when its application was already submitted", async () => {
    const user = userEvent.setup();
    api.createApplication
      .mockResolvedValueOnce(draftApplication)
      .mockResolvedValueOnce(submittedApplication);
    api.submitApplication.mockResolvedValue(submittedApplication);
    api.updateEnquiry
      .mockRejectedValueOnce(new Error("Temporary network error"))
      .mockResolvedValueOnce({ ...enquiry, status: "CONVERTED" });
    renderWorkspace();

    await user.click(await screen.findByRole("button", { name: "Convert" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Temporary network error");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(await screen.findByText("Application detail opened")).toBeInTheDocument();
    await waitFor(() => expect(api.createApplication).toHaveBeenCalledTimes(2));
    expect(api.submitApplication).toHaveBeenCalledTimes(1);
    expect(api.updateEnquiry).toHaveBeenCalledTimes(2);
    expect(api.updateEnquiry).toHaveBeenLastCalledWith("enquiry-1", {
      status: "CONVERTED",
      source: "Walk-in",
    });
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
    renderWorkspace();

    expect(await screen.findByText("Commerce (COM) · First PUC")).toBeInTheDocument();
  });
});
