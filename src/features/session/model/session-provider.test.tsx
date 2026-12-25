import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { SessionPayload } from "./session.types";
import { SESSION_EXPIRED_EVENT } from "../../../shared/auth/session-expiry";
import { ACADEMIC_WORKSPACE_ROLE_CODES } from "./role-groups";
import { ProtectedRoutes } from "../ui/protected-routes";

const { fetchSession, getSessionDashboardPath } = vi.hoisted(() => ({
  fetchSession: vi.fn<() => Promise<SessionPayload>>(),
  getSessionDashboardPath: vi.fn(),
}));
vi.mock("../api/session.api", () => ({ fetchSession, getSessionDashboardPath }));

import { SessionProvider, useSession } from "./session-provider";

const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

describe("session provider recovery", () => {
  beforeEach(() => {
    fetchSession.mockReset();
    getSessionDashboardPath.mockReset();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("shows a recoverable state instead of logging out after a transient failure", async () => {
    fetchSession.mockRejectedValueOnce(new Error("The service could not be reached"));
    const { result } = renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toContain("could not be reached");
  });

  it("recovers the existing token when retry succeeds", async () => {
    const session = {
      user: { id: "user-1", roles: [], permissions: [], scopes: [], source: "jwt-claims" },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession
      .mockRejectedValueOnce(new Error("Temporary network failure"))
      .mockResolvedValueOnce(session);
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("error"));

    await act(async () => result.current.refreshSession());

    expect(result.current.status).toBe("authenticated");
    expect(result.current.session?.user.id).toBe("user-1");
  });

  it("becomes anonymous immediately when an API reports session expiry", async () => {
    const session = {
      user: { id: "user-1", roles: [], permissions: [], scopes: [], source: "jwt-claims" },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)));

    expect(result.current.status).toBe("anonymous");
    expect(result.current.session).toBeNull();
  });

  it.each([
    ["Cognito session has expired", true],
    ["No active Cognito session", false],
  ] as const)("handles %s on a protected portal route", async (message, expired) => {
    fetchSession.mockRejectedValueOnce(new Error(message));
    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/student/attendance"]}>
          <Routes>
            <Route element={<ProtectedRoutes />}>
              <Route path="/student/attendance" element={<h1>My attendance</h1>} />
            </Route>
            <Route path="/login" element={<h1>Portal sign-in</h1>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );
    if (expired) {
      const button = await screen.findByRole("button", { name: "Sign in again" });
      expect(screen.queryByText("My attendance")).not.toBeInTheDocument();
      fireEvent.click(button);
    }
    expect(await screen.findByRole("heading", { name: "Portal sign-in" })).toBeInTheDocument();
  });

  it("refreshes session state when another tab signs in", async () => {
    const session = {
      user: {
        id: "user-from-other-tab",
        roles: [],
        permissions: [],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValue(session);
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    fetchSession.mockClear();
    fetchSession.mockResolvedValue(session);

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "erp.cognito.idToken",
          newValue: "token-from-other-tab",
          oldValue: null,
          storageArea: localStorage,
        }),
      );
    });

    await waitFor(() => expect(fetchSession).toHaveBeenCalled());
    expect(result.current.session?.user.id).toBe("user-from-other-tab");
  });

  it("clears this tab's session when another tab signs out", async () => {
    const session = {
      user: { id: "user-1", roles: [], permissions: [], scopes: [], source: "jwt-claims" },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "erp.cognito.idToken",
          newValue: null,
          oldValue: "id-token",
          storageArea: localStorage,
        }),
      );
    });

    expect(result.current.status).toBe("anonymous");
    expect(result.current.session).toBeNull();
  });

  it("redirects a protected view to login when the active session expires", async () => {
    const session = {
      user: { id: "user-1", roles: [], permissions: [], scopes: [], source: "jwt-claims" },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/teacher"]}>
          <Routes>
            <Route element={<ProtectedRoutes />}>
              <Route path="/teacher" element={<h1>Teacher workspace</h1>} />
            </Route>
            <Route path="/login" element={<h1>Login</h1>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Teacher workspace" })).toBeInTheDocument();

    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)));

    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
  });

  it("returns an authenticated teacher to the teacher workspace after a role mismatch", async () => {
    const session = {
      user: {
        id: "teacher-1",
        role: "TEACHER",
        roles: [{ code: "TEACHER", name: "Teacher" }],
        permissions: [],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    getSessionDashboardPath.mockReturnValue("/workspace/dashboard");

    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/student/dashboard"]}>
          <Routes>
            <Route element={<ProtectedRoutes allowedRoles={["STUDENT"]} />}>
              <Route path="/student/dashboard" element={<h1>Student dashboard</h1>} />
            </Route>
            <Route path="/workspace/dashboard" element={<h1>Teacher workspace</h1>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Teacher workspace" })).toBeInTheDocument();
    expect(getSessionDashboardPath).toHaveBeenCalledWith(session);
  });

  it("keeps an Accountant out of academic workspace routes and returns them to Finance", async () => {
    const session = {
      user: {
        id: "accountant-1",
        role: "ACCOUNTANT",
        roles: [{ code: "ACCOUNTANT", name: "Accountant" }],
        permissions: ["finance.dashboard.read"],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    getSessionDashboardPath.mockReturnValue("/accountant/dashboard");

    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/workspace/leadership-dashboard"]}>
          <Routes>
            <Route element={<ProtectedRoutes allowedRoles={ACADEMIC_WORKSPACE_ROLE_CODES} />}>
              <Route path="/workspace/:pageSlug" element={<h1>Academic workspace</h1>} />
            </Route>
            <Route path="/accountant/dashboard" element={<h1>Finance dashboard</h1>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Finance dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Academic workspace" })).not.toBeInTheDocument();
  });

  it("allows scoped academic roles into the shared workspace route", async () => {
    const session = {
      user: {
        id: "hod-1",
        role: "HOD",
        roles: [{ code: "HOD", name: "HOD" }],
        permissions: ["academics.teacher-workload.read"],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);

    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/workspace/leadership-dashboard"]}>
          <Routes>
            <Route element={<ProtectedRoutes allowedRoles={ACADEMIC_WORKSPACE_ROLE_CODES} />}>
              <Route path="/workspace/:pageSlug" element={<h1>Academic workspace</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Academic workspace" })).toBeInTheDocument();
  });

  it("allows a protected workspace granted through a secondary assigned role", async () => {
    const session = {
      user: {
        id: "teacher-1",
        role: "TEACHER",
        roles: [
          { code: "TEACHER", name: "Teacher" },
          { code: "HR_MANAGER", name: "HR Manager" },
        ],
        permissions: ["identity.employee.read"],
        scopes: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } satisfies SessionPayload;
    fetchSession.mockResolvedValueOnce(session);
    getSessionDashboardPath.mockReturnValue("/workspace/dashboard");

    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/operations/staff"]}>
          <Routes>
            <Route element={<ProtectedRoutes allowedRoles={["HR_MANAGER"]} />}>
              <Route path="/operations/staff" element={<h1>Staff directory</h1>} />
            </Route>
            <Route path="/workspace/dashboard" element={<h1>Teaching workspace</h1>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Staff directory" })).toBeInTheDocument();
  });
});
