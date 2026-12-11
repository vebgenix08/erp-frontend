import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentProfileData } from "./student-profile-data";
import type { Student } from "../model/student.types";

const api = vi.hoisted(() => ({
  listPrograms: vi.fn(),
  listClasses: vi.fn(),
  listSections: vi.fn(),
  listFeeOrders: vi.fn(),
  listCampuses: vi.fn(),
  getStudentPortalAccess: vi.fn(),
  getApplication: vi.fn(),
  listFiles: vi.fn(),
}));

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listPrograms: api.listPrograms,
  listClasses: api.listClasses,
  listSections: api.listSections,
}));
vi.mock("../../finance/api/finance-operations.api", () => ({
  listFeeOrders: api.listFeeOrders,
}));
vi.mock("../api/students.api", () => ({
  getStudentPortalAccess: api.getStudentPortalAccess,
}));
vi.mock("../../admissions/api/applications.api", () => ({
  getApplication: api.getApplication,
}));
vi.mock("../../storage/api/files.api", () => ({
  listFiles: api.listFiles,
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  listCampuses: api.listCampuses,
}));

const student = {
  id: "student-1",
  admissionApplicationId: "application-1",
  registrationNumber: "REG/2026-27/000001",
  name: "Ira Navya Shenoy",
  phone: "",
  guardian: {},
  status: "ACTIVE",
  createdAt: "2026-12-11T00:00:00.000Z",
  updatedAt: "2026-12-11T00:00:00.000Z",
  enrollment: {
    id: "enrollment-1",
    campusId: "campus-1",
    academicYearId: "year-1",
    programId: "program-1",
    classId: "class-1",
    sectionId: "section-1",
    status: "ACTIVE",
    enrolledAt: "2026-12-11T00:00:00.000Z",
  },
} as Student;

describe("loadStudentProfileData", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listPrograms.mockResolvedValue([{ id: "program-1", name: "Primary School" }]);
    api.listClasses.mockResolvedValue([{ id: "class-1", name: "Class 1" }]);
    api.listSections.mockResolvedValue([{ id: "section-1", name: "A" }]);
    api.listFeeOrders.mockResolvedValue([{ id: "fee-order-1", balanceMinor: 1000 }]);
    api.listCampuses.mockResolvedValue([{ id: "campus-1", name: "Aarohan North" }]);
    api.getStudentPortalAccess.mockResolvedValue({ studentAccount: null, parentAccount: null });
    api.getApplication.mockResolvedValue({ id: "application-1" });
    api.listFiles.mockResolvedValue([]);
  });

  it("keeps successful profile context and identifies related requests that fail", async () => {
    api.listClasses.mockRejectedValue(new Error("permission denied"));
    api.listFeeOrders.mockRejectedValue(new Error("service temporarily busy"));
    api.getStudentPortalAccess.mockRejectedValue(new Error("service temporarily busy"));

    const result = await loadStudentProfileData(student, {
      readPrograms: true,
      readClasses: true,
      readSections: true,
      readFeeOrders: true,
      readCampuses: true,
      readStudentAccess: true,
      readAdmissionApplication: true,
      readStudentFiles: true,
    });

    expect(result.programs).toEqual([{ id: "program-1", name: "Primary School" }]);
    expect(result.classes).toEqual([]);
    expect(result.feeOrders).toEqual([]);
    expect(result.portalAccess).toBeNull();
    expect(result.campuses).toEqual([{ id: "campus-1", name: "Aarohan North" }]);
    expect(result.issues).toEqual(["classes", "fee orders", "portal access"]);
  });

  it("does not request student documents when the role cannot read them", async () => {
    const result = await loadStudentProfileData(student, {
      readPrograms: false,
      readClasses: false,
      readSections: false,
      readFeeOrders: false,
      readCampuses: false,
      readStudentAccess: false,
      readAdmissionApplication: false,
      readStudentFiles: false,
    });

    expect(api.listFiles).not.toHaveBeenCalled();
    expect(api.listPrograms).not.toHaveBeenCalled();
    expect(api.listClasses).not.toHaveBeenCalled();
    expect(api.listSections).not.toHaveBeenCalled();
    expect(api.listFeeOrders).not.toHaveBeenCalled();
    expect(api.listCampuses).not.toHaveBeenCalled();
    expect(api.getStudentPortalAccess).not.toHaveBeenCalled();
    expect(api.getApplication).not.toHaveBeenCalled();
    expect(result.files).toEqual([]);
    expect(result.issues).toEqual([]);
  });
});
