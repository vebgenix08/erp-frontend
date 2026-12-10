import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ExaminationSelect } from "./examination-select";

function SelectHarness({ disabled = false }: { disabled?: boolean }) {
  const [value, setValue] = useState("");
  return (
    <ExaminationSelect
      aria-label="Result scheme"
      disabled={disabled}
      menuLabel="Available schemes"
      options={[
        { value: "", label: "Choose a scheme" },
        { value: "annual", label: "Annual assessment" },
      ]}
      placeholder="Choose a scheme"
      value={value}
      onValueChange={setValue}
    />
  );
}

describe("ExaminationSelect", () => {
  afterEach(() => cleanup());

  it("announces options and reflects the selected value", async () => {
    const user = userEvent.setup();
    render(<SelectHarness />);

    const trigger = screen.getByRole("combobox", { name: "Result scheme" });
    expect(trigger).toHaveTextContent("Choose a scheme");
    await user.click(trigger);
    expect(screen.getByText("Available schemes")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Annual assessment" }));

    expect(trigger).toHaveTextContent("Annual assessment");
  });

  it("does not open when disabled", () => {
    render(<SelectHarness disabled />);

    const trigger = screen.getByRole("combobox", { name: "Result scheme" });
    expect(trigger).toBeDisabled();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
});
