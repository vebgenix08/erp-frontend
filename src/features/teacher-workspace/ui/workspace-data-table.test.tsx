import userEvent from "@testing-library/user-event";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WorkspaceDataTable } from "./teacher-workspace-primitives";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
const columns = [
  { key: "name" as const, label: "Name" },
  { key: "periods" as const, label: "Periods" },
];
const rows = [
  { id: "1", name: "Teacher 10", periods: 10 },
  { id: "2", name: "Teacher 2", periods: 2 },
];
const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1]?.textContent);

describe("WorkspaceDataTable", () => {
  it("shares sorting and page selection between mobile controls and the desktop table", async () => {
    const user = userEvent.setup();
    render(<WorkspaceDataTable rows={rows} columns={columns} downloadName="faculty" />);
    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(screen.getByRole("option", { name: "Periods" }));
    expect(names()).toEqual(["Teacher 2", "Teacher 10"]);
    await user.click(screen.getByRole("button", { name: "Sort descending" }));
    expect(names()).toEqual(["Teacher 10", "Teacher 2"]);
    await user.click(screen.getByRole("checkbox", { name: "Select page records" }));
    expect(screen.getByRole("checkbox", { name: "Select current page" })).toBeChecked();
  });
  it("sorts numbers and natural text in both directions without changing source rows", () => {
    render(<WorkspaceDataTable rows={rows} columns={columns} downloadName="faculty" />);
    fireEvent.click(screen.getByRole("button", { name: "Periods" }));
    expect(names()).toEqual(["Teacher 2", "Teacher 10"]);
    expect(screen.getByRole("columnheader", { name: "Periods" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    fireEvent.click(screen.getByRole("button", { name: "Periods" }));
    expect(names()).toEqual(["Teacher 10", "Teacher 2"]);
    fireEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(names()).toEqual(["Teacher 2", "Teacher 10"]);
    expect(rows[0]?.periods).toBe(10);
  });

  it("preserves the page when parents recreate equivalent column definitions", () => {
    const manyRows = Array.from({ length: 15 }, (_, i) => ({
      id: String(i),
      name: `Teacher ${i}`,
      periods: i,
    }));
    const { rerender } = render(
      <WorkspaceDataTable rows={manyRows} columns={[...columns]} downloadName="faculty" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    rerender(<WorkspaceDataTable rows={manyRows} columns={[...columns]} downloadName="faculty" />);
    expect(screen.getByText("Teacher 10")).toBeInTheDocument();
    expect(screen.queryByText("Teacher 0")).not.toBeInTheDocument();
  });

  it("distinguishes empty data from a search with no matches", () => {
    render(<WorkspaceDataTable rows={[]} columns={columns} downloadName="faculty" />);
    expect(screen.getByText("No records available")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Search records" }), {
      target: { value: "missing" },
    });
    expect(screen.getByText("No matching records")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("No records available")).toBeInTheDocument();
  });

  it("restores saved column visibility after remounting", () => {
    localStorage.setItem("workspace-table:saved-faculty:visible-columns", JSON.stringify(["name"]));
    render(<WorkspaceDataTable rows={rows} columns={columns} downloadName="saved-faculty" />);
    expect(screen.queryByRole("columnheader", { name: "Periods" })).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
  });

  it("filters rows using configured facets and resets them", async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceDataTable
        rows={rows}
        columns={columns}
        downloadName="filtered-faculty"
        filters={[{ key: "periods", label: "Periods" }]}
      />,
    );
    await user.click(screen.getByRole("combobox", { name: "Filter by Periods" }));
    await user.click(screen.getByRole("option", { name: "2" }));
    expect(screen.getByText("Teacher 2")).toBeInTheDocument();
    expect(screen.queryByText("Teacher 10")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("Teacher 10")).toBeInTheDocument();
  });

  it("loads section options for the chosen class and clears the section when class changes", async () => {
    const user = userEvent.setup();
    const scopedRows = [
      { id: "a", name: "Grade 2 A", className: "Grade 2", sectionName: "A" },
      { id: "b", name: "Grade 2 B", className: "Grade 2", sectionName: "B" },
      { id: "c", name: "Grade 3 C", className: "Grade 3", sectionName: "C" },
    ];
    render(
      <WorkspaceDataTable
        rows={scopedRows}
        columns={[{ key: "name", label: "Name" }]}
        downloadName="dependent-academic-filters"
        filters={[
          { key: "className", label: "Class" },
          { key: "sectionName", label: "Section", dependsOn: "className" },
        ]}
      />,
    );

    const classFilter = screen.getByRole("combobox", { name: "Filter by Class" });
    const sectionFilter = screen.getByRole("combobox", { name: "Filter by Section" });
    expect(sectionFilter).toBeDisabled();

    await user.click(classFilter);
    await user.click(screen.getByRole("option", { name: "Grade 2" }));
    expect(sectionFilter).toBeEnabled();
    await user.click(sectionFilter);
    expect(screen.getByRole("option", { name: "A" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "C" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "B" }));
    expect(screen.getByText("Grade 2 B")).toBeInTheDocument();
    expect(screen.queryByText("Grade 2 A")).not.toBeInTheDocument();

    await user.click(classFilter);
    await user.click(screen.getByRole("option", { name: "Grade 3" }));
    expect(sectionFilter).toHaveTextContent("All sections");
    expect(screen.getByText("Grade 3 C")).toBeInTheDocument();
  });
});
