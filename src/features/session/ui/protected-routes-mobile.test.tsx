import { cleanup, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { SessionPayload } from "../model/session.types";

const sessionState = vi.hoisted(() => ({ role: "ADMIN" }));
const { getMobileTeachingAccess } = vi.hoisted(() => ({
  getMobileTeachingAccess: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("../api/mobile-teaching-access.api", () => ({ getMobileTeachingAccess }));

vi.mock("../model/session-provider", () => ({
  useSession: () => ({
    status: "authenticated",
    session: {
      user: {
        id: "mobile-access-user",
        role: sessionState.role,
        roles: [{ code: sessionState.role, name: sessionState.role }],
        permissions: [],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload,
    error: null,
    refreshSession: vi.fn(),
    establishSession: vi.fn(),
    clearSession: vi.fn(),
  }),
}));

import { ProtectedRoutes } from "./protected-routes";

const originalUserAgent = Object.getOwnPropertyDescriptor(navigator, "userAgent");

function setUserAgent(value: string) {
  Object.defineProperty(navigator, "userAgent", { configurable: true, value });
}

function renderProtectedWorkspace() {
  render(
    <MemoryRouter initialEntries={["/workspace"]}>
      <Routes>
        <Route element={<ProtectedRoutes enforceMobileAccess />}>
          <Route path="/workspace" element={<h1>Workspace content</h1>} />
        </Route>
        <Route path="/logout" element={<h1>Signing out</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("protected mobile role access", () => {
  beforeEach(() => {
    sessionState.role = "ADMIN";
    getMobileTeachingAccess.mockReset();
    getMobileTeachingAccess.mockResolvedValue(false);
    setUserAgent("Mozilla/5.0 (Linux; Android 15; Mobile)");
  });

  afterEach(cleanup);

  afterAll(() => {
    if (originalUserAgent) Object.defineProperty(navigator, "userAgent", originalUserAgent);
  });

  it("blocks an administrator without a teaching assignment on mobile", async () => {
    renderProtectedWorkspace();

    expect(
      await screen.findByRole("heading", { name: "Open this workspace on a computer" }),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Workspace content" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign out" })).toHaveAttribute("href", "/logout");
    expect(getMobileTeachingAccess).toHaveBeenCalledTimes(1);
  });

  it.each(["TEACHER", "CLASS_TEACHER", "STUDENT", "PARENT"])("allows %s on mobile", (role) => {
    sessionState.role = role;
    renderProtectedWorkspace();

    expect(screen.getByRole("heading", { name: "Workspace content" })).toBeVisible();
    expect(getMobileTeachingAccess).not.toHaveBeenCalled();
  });

  it.each(["PRINCIPAL", "VICE_PRINCIPAL", "HOD", "DEAN"])(
    "allows %s on mobile when an active teaching assignment exists",
    async (role) => {
      sessionState.role = role;
      getMobileTeachingAccess.mockResolvedValue(true);
      renderProtectedWorkspace();

      expect(await screen.findByRole("heading", { name: "Workspace content" })).toBeVisible();
      expect(getMobileTeachingAccess).toHaveBeenCalledTimes(1);
    },
  );

  it("shows a retryable error when assignment verification fails", async () => {
    sessionState.role = "PRINCIPAL";
    getMobileTeachingAccess.mockRejectedValue(new Error("Network unavailable"));
    renderProtectedWorkspace();

    expect(await screen.findByText(/could not be verified/i)).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("allows an administrator on desktop", () => {
    setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)");
    renderProtectedWorkspace();

    expect(screen.getByRole("heading", { name: "Workspace content" })).toBeVisible();
    expect(getMobileTeachingAccess).not.toHaveBeenCalled();
  });
});
