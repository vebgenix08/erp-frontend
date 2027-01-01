import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StrictMode } from "react";
import { createMemoryRouter, Outlet, RouterProvider, useLocation } from "react-router-dom";
import { UnsavedChangesProvider, useUnsavedChanges } from "./unsaved-changes";
import { useWorkspaceBack } from "./use-workspace-back";

function Portal({ home }: { home: string }) {
  const back = useWorkspaceBack(home);
  const { pathname } = useLocation();
  return (
    <UnsavedChangesProvider>
      <button type="button" onClick={back}>
        Back
      </button>
      <output>{pathname}</output>
      <Outlet />
    </UnsavedChangesProvider>
  );
}

function Editor() {
  useUnsavedChanges("editing", true);
  return <p>Editing</p>;
}

function setup(role: string, start = "dashboard") {
  const home = `/${role}/dashboard`;
  const router = createMemoryRouter(
    [
      { path: "/login", element: <div>Login</div> },
      {
        path: "/" + role,
        element: <Portal home={home} />,
        children: [
          { path: "editor", element: <Editor /> },
          { path: "*", element: <div /> },
        ],
      },
    ],
    { initialEntries: ["/login", `/${role}/${start}`] },
  );
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  return router;
}

afterEach(cleanup);

const back = () => fireEvent.click(screen.getByRole("button", { name: "Back" }));

describe("portal back navigation", () => {
  it.each(["student", "parent", "workspace"])(
    "keeps a direct %s link inside that portal",
    async (role) => {
      setup(role, "fees");
      back();
      expect(await screen.findByText(`/${role}/dashboard`)).toBeInTheDocument();
    },
  );

  it("tracks native back and forward, and drops forward entries after a new page opens", async () => {
    const router = setup("student");
    await act(() => router.navigate("/student/attendance"));
    await act(() => router.navigate("/student/results"));
    await act(() => router.navigate(-1));
    await act(() => router.navigate(1));
    back();
    expect(await screen.findByText("/student/attendance")).toBeInTheDocument();
    await act(() => router.navigate("/student/profile"));
    back();
    expect(await screen.findByText("/student/attendance")).toBeInTheDocument();
    back();
    expect(await screen.findByText("/student/dashboard")).toBeInTheDocument();
  });

  it("skips repeated pages and respects redirects that replace a history entry", async () => {
    const router = setup("parent");
    await act(() => router.navigate("/parent/notices"));
    await act(() => router.navigate("/parent/children", { replace: true }));
    await act(() => router.navigate("/parent/fees"));
    await act(() => router.navigate("/parent/fees?year=2027"));
    back();
    expect(await screen.findByText("/parent/children")).toBeInTheDocument();
    back();
    expect(await screen.findByText("/parent/dashboard")).toBeInTheDocument();
  });

  it("allows a user to cancel leaving a form without consuming history", async () => {
    const router = setup("student");
    await act(() => router.navigate("/student/results"));
    await act(() => router.navigate("/student/editor"));
    back();
    fireEvent.click(await screen.findByRole("button", { name: "Stay here" }));
    expect(router.state.location.pathname).toBe("/student/editor");
    back();
    fireEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
    expect(await screen.findByText("/student/results")).toBeInTheDocument();
  });
});
