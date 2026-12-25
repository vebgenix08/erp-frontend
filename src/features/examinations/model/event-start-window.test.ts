import { describe, expect, it } from "vitest";
import { getExaminationStartAvailability } from "./event-start-window";

describe("getExaminationStartAvailability", () => {
  it("keeps a future examination from being started", () => {
    expect(
      getExaminationStartAvailability(
        "2026-12-02",
        "2026-12-03",
        new Date("2026-12-01T18:29:00.000Z"),
      ),
    ).toEqual({ available: false, message: "Starts on 2 Dec 2026." });
  });

  it("uses the institution date when UTC has already crossed midnight", () => {
    expect(
      getExaminationStartAvailability(
        "2026-12-02",
        "2026-12-03",
        new Date("2026-12-01T18:30:00.000Z"),
      ),
    ).toEqual({ available: true, message: "" });
  });

  it("blocks an examination after its scheduled date range", () => {
    expect(
      getExaminationStartAvailability(
        "2026-12-02",
        "2026-12-03",
        new Date("2026-12-03T18:30:00.000Z"),
      ),
    ).toEqual({ available: false, message: "This examination ended on 3 Dec 2026." });
  });
});
