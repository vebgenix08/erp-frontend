import { describe, expect, it } from "vitest";
import { studentDetailPath, studentDirectoryPath } from "./student-routes";

describe("student workspace routes", () => {
  it("keeps accountant navigation inside the accountant workspace", () => {
    expect(studentDirectoryPath("/accountant/students")).toBe("/accountant/students");
    expect(studentDetailPath("/accountant/students", "student/1")).toBe(
      "/accountant/students/student%2F1",
    );
  });

  it("uses admin routes for the tenant admin workspace", () => {
    expect(studentDirectoryPath("/admin/students")).toBe("/admin/students");
    expect(studentDetailPath("/admin/students", "student-1")).toBe("/admin/students/student-1");
  });
});
