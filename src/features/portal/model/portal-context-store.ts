import { createContext } from "react";
import type { PortalStudentSummary } from "./portal.types";

interface PortalContextValue {
  selectedStudent: PortalStudentSummary;
  availableStudents: PortalStudentSummary[];
  selectStudent: (studentRefOrId: string) => void;
  activeRole: "STUDENT" | "PARENT";
}

export const PortalContext = createContext<PortalContextValue | null>(null);
