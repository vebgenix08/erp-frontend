import { describe, expect, it } from "vitest";
import { academicRouteKey, findByAcademicRouteKey } from "./class-setup-route";

const gradeEight = {
  id: "01J8KJQW4S7MV2N6W0T9YB3HAF",
  code: "GRADE-08",
  name: "Grade 8",
};
const preUniversity = {
  id: "01J8KJQW4S7MV2N6W0T9YB3HBG",
  code: "",
  name: "Pre University I",
};
const classes = [gradeEight, preUniversity];

describe("class setup route keys", () => {
  it("uses a short normalized academic code instead of a database id", () => {
    expect(academicRouteKey(gradeEight)).toBe("grade-08");
    expect(academicRouteKey(preUniversity)).toBe("pre-university-i");
  });

  it("resolves clean keys and keeps legacy id links working", () => {
    expect(findByAcademicRouteKey(classes, "grade-08")?.id).toBe(gradeEight.id);
    expect(findByAcademicRouteKey(classes, gradeEight.id)?.code).toBe("GRADE-08");
  });
});
