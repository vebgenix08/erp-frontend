import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Input } from "./input";
import { DateInput } from "./date-input";
afterEach(cleanup);
function Dates() {
  const [date, setDate] = useState("2028-02-28");
  return (
    <Input
      type="date"
      aria-label="Session"
      value={date}
      min="2028-02-28"
      max="2028-03-01"
      onChange={(e) => setDate(e.target.value)}
    />
  );
}
it("keeps date values and validation while navigating a leap day", async () => {
  render(<Dates />);
  fireEvent.click(screen.getByRole("button", { name: "Choose date for Session" }));
  expect(screen.getByRole("button", { name: "27 February 2028" })).toBeDisabled();
  const day = screen.getByRole("button", { name: "28 February 2028" });
  fireEvent.keyDown(day, { key: "ArrowRight" });
  const leap = screen.getByRole("button", { name: "29 February 2028" });
  expect(leap.tabIndex).toBe(0);
  fireEvent.click(leap);
  expect(screen.getByLabelText("Session")).toHaveValue("2028-02-29");
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("supports manual entry and recovers from an invalid typed date", () => {
  render(<DateInput value="2028-02-28" onChange={() => {}} aria-label="First day" />);
  const input = screen.getByLabelText("First day");
  fireEvent.change(input, { target: { value: "31022028" } });
  fireEvent.blur(input);
  expect(input).toBeInvalid();
  fireEvent.click(screen.getByRole("button", { name: "Choose date for First day" }));
  fireEvent.click(screen.getByRole("button", { name: "29 February 2028" }));
  expect(input).toHaveValue("29/02/2028");
  expect(input).toBeValid();
});
it("preserves required and disabled controls", () => {
  render(
    <>
      <Input aria-label="First" disabled type="date" value="" onChange={() => {}} />
      <Input type="time" value="13:01" min="14:00" required onChange={() => {}} />
    </>,
  );
  expect(screen.getByRole("button", { name: "Choose date for First" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Choose time" }));
  expect(screen.getByRole("button", { name: "Set time" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});
