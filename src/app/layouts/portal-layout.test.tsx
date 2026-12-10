import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { SessionPayload } from "../../features/session/model/session.types";
import { PortalLayout } from "./portal-layout";

let currentSession: SessionPayload;

vi.mock("../../features/session/model/session-provider", () => ({
  useSession: () => ({ session: currentSession }),
}));

function renderPortal(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<PortalLayout />}>
          <Route path="/student/dashboard" element={<div>Student portal content</div>} />
          <Route path="/parent/dashboard" element={<div>Parent portal content</div>} />
        </Route>
        <Route path="/workspace-unavailable" element={<div>Portal unavailable</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("student and parent portal capability boundary", () => {
  afterEach(cleanup);

  it.each([
    ["STUDENT", "/student/dashboard", "PARENT_STUDENT_PORTAL"],
    ["PARENT", "/parent/dashboard", "PARENT_STUDENT_PORTAL"],
    ["STUDENT", "/student/dashboard", "STUDENT_MANAGEMENT"],
    ["PARENT", "/parent/dashboard", "STUDENT_MANAGEMENT"],
  ] as const)("blocks %s direct navigation when %s is disabled", (role, path, capability) => {
    currentSession = {
      user: {
        id: "portal-user-1",
        role,
        roles: [],
        permissions: [],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { [capability]: false },
      authenticatedAt: new Date().toISOString(),
    };

    renderPortal(path);

    expect(screen.getByText("Portal unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/portal content/)).not.toBeInTheDocument();
  });
});
