import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";
import { useReportColumns, asReportDate } from "./report-columns";
function View({ empty = false }: { empty?: boolean }) {
  const { picker, exportColumns } = useReportColumns(
    "daily",
    [
      { key: "subject", label: "Subject" },
      { key: "start", label: "Exam date" },
      { key: "score", label: "Score" },
      { key: "__class", label: "Internal" },
      { key: "note", label: "Note" },
    ],
    [
      {
        subject: "Mathematics",
        start: empty ? "" : "3 Dec 2026",
        score: empty ? "" : 0,
        __class: "class",
        note: "—",
      },
    ],
  );
  return (
    <>
      {picker}
      <output>{exportColumns.map((c) => c.header).join(",")}</output>
    </>
  );
}
afterEach(cleanup);
it("exports only chosen, populated fields and preserves zero", () => {
  const { rerender } = render(<View />);
  expect(screen.getByText("Subject,Exam date,Score")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Columns/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Subject" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByText("Exam date,Score")).toBeTruthy();
  rerender(<View empty />);
  expect(screen.getByRole("status").textContent).toBe("");
});
it("parses only valid academic dates and keeps scores intact", () => {
  expect(asReportDate("29 Feb 2028")?.toISOString()).toBe("2028-02-29T00:00:00.000Z");
  expect(asReportDate("29 Feb 2027")).toBeUndefined();
  expect(asReportDate(0)).toBeUndefined();
});
