export interface StudentEnrollment {
  id: string;
  campusId: string;
  academicYearId: string;
  programId: string;
  classId: string;
  sectionId?: string;
  rollNumber?: string;
  isClassRepresentative?: boolean;
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
  enrolledAt: string;
}
export interface Student {
  id: string;
  admissionApplicationId: string;
  admissionNumber: string;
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
