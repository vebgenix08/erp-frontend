import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceLaunch } from "./portal-launch";

function renderLaunch(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <WorkspaceLaunch label="Checking your session…" />
    </MemoryRouter>,
  );
}

describe("mobile portal launch", () => {
  afterEach(() => {
    cleanup();
    localStorage.removeItem("vebgenix.portal.theme");
    vi.unstubAllGlobals();
  });

  it.each([
    ["/parent/fees", "Parent portal"],
    ["/student/dashboard", "Student portal"],
  ])("shows the correct identity and saved palette on %s", (path, title) => {
    localStorage.setItem("vebgenix.portal.theme", "matte");
    renderLaunch(path);
    expect(screen.getByText(title).closest("[role=status]")).toHaveAttribute(
      "data-portal-theme",
      "matte",
    );
  });

  it.each(["/admin/dashboard", "/login", "/teacher/classes"])(
    "keeps the regular browser loader for %s",
    (path) => {
      renderLaunch(path);
      expect(screen.queryByText("Vebgenix")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Checking your session…");
    },
  );

  it("brands the installed mobile app before a user role has been resolved", () => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      matches: media === "(display-mode: standalone)" || media === "(width < 64rem)",
    }));
    renderLaunch("/login");
    expect(screen.getByText("Educational ERP")).toBeInTheDocument();
    expect(screen.queryByText(/Student portal|Parent portal/)).not.toBeInTheDocument();
  });
});
