import { describe, expect, it } from "vitest";
import { teacherReportClassOptions } from "./teacher-report-filters";

describe("teacherReportClassOptions", () => {
  it("adds program names only when class names collide", () => {
    expect(
      teacherReportClassOptions([
        {
          classId: "grade-1-school",
          className: "Class 1",
          programName: "School Education",
          campusName: "Main Campus",
          sectionName: "A",
        },
        {
          classId: "grade-1-pu",
          className: "Class 1",
          programName: "Pre-University",
          campusName: "Main Campus",
          sectionName: "A",
        },
        {
          classId: "grade-2-school",
          className: "Class 2",
          programName: "School Education",
          campusName: "Main Campus",
          sectionName: "B",
        },
      ]),
    ).toEqual([
      { value: "grade-1-school", label: "Class 1 · School Education" },
      { value: "grade-1-pu", label: "Class 1 · Pre-University" },
      { value: "grade-2-school", label: "Class 2" },
    ]);
  });

  it("uses section names when duplicate class names share a program", () => {
    expect(
      teacherReportClassOptions([
        {
          classId: "grade-1-a",
          className: "Class 1",
          programName: "School Education",
          campusName: "Main Campus",
          sectionName: "A",
        },
        {
          classId: "grade-1-b",
          className: "Class 1",
          programName: "School Education",
          campusName: "Main Campus",
          sectionName: "B",
        },
      ]),
    ).toEqual([
      { value: "grade-1-a", label: "Class 1 · A" },
      { value: "grade-1-b", label: "Class 1 · B" },
    ]);
  });
});
