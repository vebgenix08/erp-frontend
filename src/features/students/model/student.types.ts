export type DegreeOption = {
  batchId: string;
  batchName: string;
  semesterNumber: number;
  studyYear: number;
  classId: string;
};
export interface StudentEnrollment {
  degree?: Omit<DegreeOption, "classId"> | null;
  id: string;
  campusId: string;
  academicYearId: string;
  programId: string;
  classId: string;
  sectionId?: string;
  rollNumber?: string;
  isClassRepresentative?: boolean;
  status:
    | "ACTIVE"
    | "COMPLETED"
    | "CANCELLED"
    | "ON_BREAK"
    | "INTERRUPTED"
    | "FINISHED"
    | "WITHDRAWN";
  enrolledAt: string;
}
export interface Student {
  id: string;
  admissionApplicationId: string;
  registrationNumber: string;
  name: string;
  dateOfBirth?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  phone: string;
  email?: string;
  address?: string;
  guardian: { name?: string; phone?: string; relation?: string };
  status: "ACTIVE" | "INACTIVE" | "GRADUATED" | "TRANSFERRED";
  createdAt: string;
  updatedAt: string;
  enrollment: StudentEnrollment;
}
