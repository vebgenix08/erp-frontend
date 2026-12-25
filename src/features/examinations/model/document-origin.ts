import type { ExaminationLetterhead } from "./examinations.types";
export type AcademicDocumentOrigin = {
  institutionName?: string | null | undefined;
  programName?: string | null | undefined;
  contactPhone?: string | null | undefined;
  contactEmail?: string | null | undefined;
  curriculum?: string | null | undefined;
  affiliationName?: string | null | undefined;
  affiliationNumber?: string | null | undefined;
  campus?: string | null | undefined;
  address?: string | null | undefined;
  year?: string | null | undefined;
};

export function documentOrigin(
  header: ExaminationLetterhead | null | undefined,
  programId: string | null | undefined,
  fallback: AcademicDocumentOrigin = {},
): AcademicDocumentOrigin {
  if (!header) return fallback;
  const program =
    header.programs.find((p) => p.programId === programId) ??
    (!programId && header.programs.length === 1 ? header.programs[0] : undefined);
  return {
    institutionName: header.institutionName,
    campus: header.campusName || fallback.campus,
    address: header.address || fallback.address,
    contactEmail: header.contactEmail,
    contactPhone: header.contactPhone,
    year: header.year || fallback.year,
    programName: program?.name,
    curriculum: program?.curriculum,
    affiliationName: program?.affiliationName,
    affiliationNumber: program?.affiliationNumber,
  };
}
