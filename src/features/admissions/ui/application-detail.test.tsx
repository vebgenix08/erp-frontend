import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ApplicationDetail } from "./application-detail";

const api = vi.hoisted(() => ({
  approveApplication: vi.fn(),
  confirmApplication: vi.fn(),
  getApplication: vi.fn(),
  rejectApplication: vi.fn(),
  updateApplication: vi.fn(),
  listClasses: vi.fn(),
  listSections: vi.fn(),
  getStudentByAdmissionApplicationId: vi.fn(),
  listTenantTemplates: vi.fn(),
}));

vi.mock("../api/applications.api", () => ({
  approveApplication: api.approveApplication,
  confirmApplication: api.confirmApplication,
  getApplication: api.getApplication,
  rejectApplication: api.rejectApplication,
  updateApplication: api.updateApplication,
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: api.listClasses,
  listSections: api.listSections,
}));
vi.mock("../../students/api/students.api", () => ({
  getStudentByAdmissionApplicationId: api.getStudentByAdmissionApplicationId,
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  listTenantTemplates: api.listTenantTemplates,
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
});
