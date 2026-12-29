import { describe, expect, it } from "vitest";
import { studentDetailPath, studentDirectoryPath } from "./student-routes";

describe("student workspace routes", () => {
  it("keeps accountant navigation inside the accountant workspace", () => {
    expect(studentDirectoryPath("/accountant/students")).toBe("/accountant/students");
    expect(studentDetailPath("/accountant/students", "student/1")).toBe(
      "/accountant/students/student%2F1",
    );
  });

  it("keeps a roster profile in the same workspace as Class Setup", () => {
    expect(studentDetailPath("/accountant/academics/classes", "student-1")).toBe(
      "/accountant/students/student-1",
    );
    expect(studentDirectoryPath("/admin/academics/class-setup")).toBe("/admin/students");
  });

  it("uses admin routes for the tenant admin workspace", () => {
    expect(studentDirectoryPath("/admin/students")).toBe("/admin/students");
    expect(studentDetailPath("/admin/students", "student-1")).toBe("/admin/students/student-1");
  });
});
