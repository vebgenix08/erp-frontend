import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { classClock, classPosition } from "../../../shared/lib/class-clock";
import { DailyLearning } from "./daily-learning";
afterEach(cleanup);
it("changes class at the exact end time and rolls over on the institution date", () => {
  expect(classClock(new Date("2027-01-02T18:30:00Z"))).toEqual({
    day: "2027-01-03",
    time: "00:00",
    weekday: 0,
  });
  const a = { startTime: "9:00", endTime: "10:00" },
    b = { startTime: "10:00", endTime: "11:00" };
  expect(classPosition([a, b], "09:59")).toEqual({ current: a, next: b });
  expect(classPosition([a, b], "10:00").current).toBe(b);
  expect(classPosition([a, b], "11:00").current).toBeUndefined();
});
it("changes the journal with the child and omits future updates", () => {
  const note = { date: "2027-01-02", title: "Fractions", message: "Page 3", subjectName: "Maths" };
  const view = render(
    <MemoryRouter>
      <DailyLearning
        day={note.date}
        notices={[note, { ...note, date: "2027-01-03", title: "Tomorrow" }]}
        parent
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Page 3")).toBeTruthy();
  expect(screen.queryByText(/Tomorrow/)).toBeNull();
  view.rerender(
    <MemoryRouter>
      <DailyLearning day={note.date} notices={[]} parent />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Page 3")).toBeNull();
  expect(screen.getByText(/No classroom/)).toBeTruthy();
});
