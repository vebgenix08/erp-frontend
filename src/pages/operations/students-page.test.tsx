import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listStudentLookupPage,
  type StudentLookupPage,
} from "../../features/students/api/students.api";
import { RoleWorkspaceStudentsPage } from "./students-page";

vi.mock("../../features/students/api/students.api", () => ({
  listStudentLookupPage: vi.fn(),
}));
vi.mock("../../features/tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "North Campus" } }),
}));
vi.mock("../../features/tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year-1", name: "2026-27" } }),
}));

describe("RoleWorkspaceStudentsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listStudentLookupPage).mockResolvedValue({
      items: [
        {
          id: "student-1",
          name: "Ananya Rao",
          className: "Grade 1",
          sectionName: "A",
          status: "ACTIVE",
        },
      ],
      overall: { total: 1, active: 1, inactive: 0, missingSection: 0 },
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    });
  });

  it("shows only the limited student lookup fields and no profile action", async () => {
    render(
      <MemoryRouter>
        <RoleWorkspaceStudentsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Ananya Rao")).toBeInTheDocument();
    expect(screen.getByText("Grade 1")).toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ananya Rao/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Student",
      "Class",
      "Section",
      "Status",
    ]);
    expect(listStudentLookupPage).toHaveBeenCalledWith({
      campusId: "campus-1",
      academicYearId: "year-1",
      page: 1,
      pageSize: 20,
    });
  });

  it("does not render private fields even if the response accidentally contains them", async () => {
    const responseWithUnexpectedData = {
      items: [
        {
          id: "student-2",
          name: "Rohan Rao",
          className: "Grade 2",
          sectionName: "B",
          status: "ACTIVE",
          phone: "9876543210",
          guardian: { name: "Private Guardian", phone: "9000000000" },
          admissionNumber: "ADM/26-27/000001",
        },
      ],
      overall: { total: 1, active: 1, inactive: 0, missingSection: 0 },
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    } as unknown as StudentLookupPage;
    vi.mocked(listStudentLookupPage).mockResolvedValue(responseWithUnexpectedData);

    render(
      <MemoryRouter>
        <RoleWorkspaceStudentsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Rohan Rao")).toBeInTheDocument();
    expect(screen.queryByText("9876543210")).not.toBeInTheDocument();
    expect(screen.queryByText("Private Guardian")).not.toBeInTheDocument();
    expect(screen.queryByText("ADM/26-27/000001")).not.toBeInTheDocument();
  });
});
