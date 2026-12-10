import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SidebarSection } from "./sidebar-section";

afterEach(cleanup);

describe("SidebarSection", () => {
  it("renders open by default and exposes its expanded state accessibly", () => {
    render(
      <SidebarSection label="Teaching">
        <a href="/classes">My Classes</a>
      </SidebarSection>,
    );

    expect(screen.getByRole("button", { name: "Teaching" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("link", { name: "My Classes" })).toBeVisible();
  });

  it("can collapse and expand a section", () => {
    render(
      <SidebarSection label="Finance" defaultOpen={false}>
        <a href="/collections">Collections</a>
      </SidebarSection>,
    );

    const toggle = screen.getByRole("button", { name: "Finance" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Collections", hidden: true })).not.toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Collections" })).toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Collections", hidden: true })).not.toBeVisible();
  });

  it("opens automatically when its route becomes active", () => {
    const view = render(
      <SidebarSection label="Examinations" active={false} defaultOpen={false}>
        <a href="/examinations">Examination reports</a>
      </SidebarSection>,
    );

    view.rerender(
      <SidebarSection label="Examinations" active defaultOpen={false}>
        <a href="/examinations">Examination reports</a>
      </SidebarSection>,
    );

    expect(screen.getByRole("button", { name: "Examinations" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("link", { name: "Examination reports" })).toBeVisible();
  });

  it("keeps icon navigation visible when the sidebar rail is collapsed", () => {
    render(
      <SidebarSection label="Teaching" collapsed>
        <a href="/classes">My Classes</a>
      </SidebarSection>,
    );

    expect(screen.queryByRole("button", { name: "Teaching" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Classes" })).toBeVisible();
  });
});
