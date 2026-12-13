import { describe, expect, it } from "vitest";
import {
  academicClassOptionLabel,
  hasRepeatedActiveClassNames,
  withProgramContext,
} from "./class-options";
import type { AcademicClass, Program } from "./academic-structure.types";

const classes: AcademicClass[] = [
  {
    id: "class-puc-commerce",
    campusId: "campus-1",
    programId: "program-commerce",
    code: "1PUC-COM",
    name: "First PUC",
    status: "ACTIVE",
  },
  {
    id: "class-puc-science",
    campusId: "campus-1",
    programId: "program-science",
    code: "1PUC-SCI",
    name: "First PUC",
    status: "ACTIVE",
  },
  {
    id: "class-old",
    campusId: "campus-1",
    programId: "program-old",
    code: "OLD-GRADE-1",
    name: "Grade 1",
    status: "INACTIVE",
  },
];

const programs: Program[] = [
  {
    id: "program-commerce",
    campusId: "campus-1",
    code: "COM",
    name: "Commerce",
    status: "ACTIVE",
  },
  {
    id: "program-science",
    campusId: "campus-1",
    code: "SCI",
    name: "Science",
    status: "ACTIVE",
  },
];

describe("academic class option labels", () => {
  it("adds program context to duplicate active class names", () => {
    expect(hasRepeatedActiveClassNames(classes)).toBe(true);
    const options = withProgramContext(classes, programs);

    expect(academicClassOptionLabel(options[0]!)).toBe("Commerce (COM) · First PUC");
    expect(academicClassOptionLabel(options[1]!)).toBe("Science (SCI) · First PUC");
    expect(options[2]).toEqual(classes[2]);
  });

  it("does not add context or require programs when active class names are unique", () => {
    const uniqueClasses = [classes[0]!, { ...classes[1]!, name: "Second PUC" }];

    expect(hasRepeatedActiveClassNames(uniqueClasses)).toBe(false);
    expect(withProgramContext(uniqueClasses, programs)).toEqual(uniqueClasses);
  });
});
