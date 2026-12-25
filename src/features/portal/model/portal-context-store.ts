import { createContext } from "react";
import type { PortalRole, PortalStudentSummary } from "./portal.types";

interface PortalContextValue {
  selectedStudent: PortalStudentSummary | null;
  availableStudents: PortalStudentSummary[];
  selectStudent: (studentId: string) => void;
  activeRole: PortalRole;
  displayName: string;
  loginId: string;
  contactEmail: string | null;
  profilePhotoFileId: string | null | undefined;
  setProfilePhotoFileId: (fileId: string | null) => void;
  loading: boolean;
  error: string | null;
  failure: Error | null;
  retry: () => void;
}

export const PortalContext = createContext<PortalContextValue | null>(null);
