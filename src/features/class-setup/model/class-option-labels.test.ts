import { describe, expect, it } from "vitest";
import { buildClassOptionLabels } from "./class-option-labels";

describe("class setup option labels", () => {
  it("adds program context only when a class name is ambiguous", () => {
    const labels = buildClassOptionLabels(
      [
        { id: "degree-s1", name: "Semester 1", programId: "bcom" },
        { id: "diploma-s1", name: "Semester 1", programId: "diploma" },
        { id: "grade-1", name: "Class 1", programId: "primary" },
      ],
      [
        { id: "bcom", name: "Bachelor of Commerce (B.Com.)", academicUnitId: "degree-unit" },
        { id: "diploma", name: "Diploma in Computer Science", academicUnitId: "diploma-unit" },
        { id: "primary", name: "Primary School", academicUnitId: "school-unit" },
      ],
      [
        { id: "degree-unit", name: "Degree College" },
        { id: "diploma-unit", name: "Polytechnic" },
        { id: "school-unit", name: "School" },
      ],
    );

    expect(labels.get("degree-s1")).toBe("Bachelor of Commerce (B.Com.) · Semester 1");
    expect(labels.get("diploma-s1")).toBe("Diploma in Computer Science · Semester 1");
    expect(labels.get("grade-1")).toBe("Class 1");
  });

  it("uses academic-unit context when the program name is also duplicated", () => {
    const labels = buildClassOptionLabels(
      [
        { id: "science-pu", name: "Semester 1", programId: "science-pu" },
        { id: "science-degree", name: "Semester 1", programId: "science-degree" },
      ],
      [
        { id: "science-pu", name: "Science", academicUnitId: "pu-unit" },
        { id: "science-degree", name: "Science", academicUnitId: "degree-unit" },
      ],
      [
        { id: "pu-unit", name: "PU College" },
        { id: "degree-unit", name: "Degree College" },
      ],
    );

    expect(labels.get("science-pu")).toBe("PU College · Science · Semester 1");
    expect(labels.get("science-degree")).toBe("Degree College · Science · Semester 1");
  });
});
