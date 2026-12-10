import {
  listClasses,
  listPrograms,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import { listFeeOrders } from "../../finance/api/finance-operations.api";
import { getStudentPortalAccess, type StudentPortalAccess } from "../api/students.api";
import type { Student } from "../model/student.types";
import type {
  AcademicClass,
  Program,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import type { FeeOrder } from "../../finance/model/finance-operations.types";
import { getApplication } from "../../admissions/api/applications.api";
import { listFiles, type StoredFile } from "../../storage/api/files.api";
import { listCampuses } from "../../tenant-settings/api/settings.api";
import type { Campus } from "../../tenant-settings/model/settings.types";

type ProfileDataKey =
  | "academic programs"
  | "classes"
  | "sections"
  | "fee orders"
  | "campus list"
  | "portal access"
  | "admission application"
  | "student documents";

function valueOrFallback<T>(
  result: PromiseSettledResult<T>,
  key: ProfileDataKey,
  issues: ProfileDataKey[],
  fallback: T,
): T {
  if (result.status === "fulfilled") return result.value;
  issues.push(key);
  return fallback;
}

export interface StudentProfileData {
  programs: Program[];
  classes: AcademicClass[];
  sections: Section[];
  feeOrders: FeeOrder[];
  campuses: Campus[];
  portalAccess: StudentPortalAccess | null;
  application: Awaited<ReturnType<typeof getApplication>> | null;
  files: StoredFile[];
  issues: ProfileDataKey[];
}

export async function loadStudentProfileData(
  student: Student,
  canReadStudentFiles: boolean,
): Promise<StudentProfileData> {
  const settled = await Promise.allSettled([
    listPrograms(student.enrollment.campusId),
    listClasses(student.enrollment.campusId),
    listSections(student.enrollment.campusId),
    listFeeOrders({
      studentId: student.id,
      campusId: student.enrollment.campusId,
      academicYearId: student.enrollment.academicYearId,
    }),
    listCampuses(),
    getStudentPortalAccess(student.id),
    getApplication(student.admissionApplicationId),
    canReadStudentFiles
      ? listFiles({ scopeType: "STUDENT", scopeId: student.id, status: "AVAILABLE" })
      : Promise.resolve([] as StoredFile[]),
  ]);
  const issues: ProfileDataKey[] = [];

  return {
    programs: valueOrFallback(settled[0], "academic programs", issues, []),
    classes: valueOrFallback(settled[1], "classes", issues, []),
    sections: valueOrFallback(settled[2], "sections", issues, []),
    feeOrders: valueOrFallback(settled[3], "fee orders", issues, []),
    campuses: valueOrFallback(settled[4], "campus list", issues, []),
    portalAccess: valueOrFallback(settled[5], "portal access", issues, null),
    application: valueOrFallback(settled[6], "admission application", issues, null),
    files: valueOrFallback(settled[7], "student documents", issues, []),
    issues,
  };
}
