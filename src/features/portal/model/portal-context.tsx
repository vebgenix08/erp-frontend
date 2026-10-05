import { useState, type ReactNode } from "react";
import { MOCK_STUDENTS } from "./portal-demo-data";
import { PortalContext } from "./portal-context-store";

export function PortalContextProvider({
  children,
  role,
}: {
  children: ReactNode;
  role: "STUDENT" | "PARENT";
}) {
  const allStudents = Object.values(MOCK_STUDENTS);
  // Default to Aarav Acharya or first student
  const [selectedStudentId, setSelectedStudentId] = useState<string>("aarav_acharya");

  const fallbackStudent = allStudents[0]!;
  const currentStudent = MOCK_STUDENTS[selectedStudentId] ?? fallbackStudent;

  const selectStudent = (keyOrRef: string) => {
    if (MOCK_STUDENTS[keyOrRef]) {
      setSelectedStudentId(keyOrRef);
      return;
    }
    const foundKey = Object.keys(MOCK_STUDENTS).find((k) => {
      const s = MOCK_STUDENTS[k];
      return (
        s?.studentId === keyOrRef ||
        s?.studentRef === keyOrRef ||
        s?.fullName.toLowerCase() === keyOrRef.toLowerCase()
      );
    });
    if (foundKey) {
      setSelectedStudentId(foundKey);
    }
  };

  return (
    <PortalContext.Provider
      value={{
        selectedStudent: currentStudent,
        availableStudents: allStudents,
        selectStudent,
        activeRole: role,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}
