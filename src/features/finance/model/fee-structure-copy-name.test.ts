import { describe, expect, it } from "vitest";
import { suggestFeeStructureCopyName } from "./fee-structure-copy-name";

describe("suggestFeeStructureCopyName", () => {
  it("replaces the source year with the destination year and removes copy wording", () => {
    expect(
      suggestFeeStructureCopyName("Copy of Class 1 Annual Fee 2026-27", "2026-27", "2027-28"),
    ).toBe("Class 1 Annual Fee 2027-28");
  });

  it("matches a short year in the structure name to a long source-year label", () => {
    expect(
      suggestFeeStructureCopyName(
        "Aarohan North Class 1 Annual Fee 2026-27",
        "Academic Year 2026-2027",
        "2027-28",
      ),
    ).toBe("Aarohan North Class 1 Annual Fee 2027-28");
  });

  it("treats long and short labels for the same year as the same year", () => {
    expect(
      suggestFeeStructureCopyName(
        "Class 1 Annual Fee 2026-27",
        "Academic Year 2026-2027",
        "2026-27",
      ),
    ).toBe("Class 1 Annual Fee 2026-27 - Additional");
  });

  it("adds the destination year to a source name without a year", () => {
    expect(suggestFeeStructureCopyName("Previous Year Tuition Plan", "2025-26", "2026-27")).toBe(
      "Tuition Plan 2026-27",
    );
  });

  it("suggests a distinct name when duplicating within the same year", () => {
    expect(suggestFeeStructureCopyName("Grade 5 Annual Fees", "2026-27", "2026-27")).toBe(
      "Grade 5 Annual Fees 2026-27",
    );
  });

  it("adds a numeric suffix if the suggested destination name already exists", () => {
    expect(
      suggestFeeStructureCopyName("Class 1 Annual Fee 2026-27", "2026-27", "2027-28", [
        "Class 1 Annual Fee 2027-28",
      ]),
    ).toBe("Class 1 Annual Fee 2027-28 (2)");
  });

  it("does not append the destination year twice when the source already contains it", () => {
    expect(suggestFeeStructureCopyName("Class 1 Annual Fee 2027-28", "2026-27", "2027-28")).toBe(
      "Class 1 Annual Fee 2027-28",
    );
  });
});
