import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchSession,
  getSessionDashboardPath,
  hasSessionPermission,
  logoutSession,
  selectSessionTenant,
} from "./session.api";
import type { SessionPayload } from "../model/session.types";

const token = createToken({ exp: Math.floor(Date.now() / 1000) + 3_600 });

function createToken(payload: Record<string, unknown>): string {
  return `header.${btoa(JSON.stringify(payload)).replaceAll("=", "")}.signature`;
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("session API authentication", () => {
  it("attaches the Cognito ID token to every authenticated session request", async () => {
    localStorage.setItem("erp.cognito.idToken", token);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    await fetchSession();
    await selectSessionTenant({ tenantId: "tenant_1" });
    await logoutSession();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).get("Authorization")).toBe(`Bearer ${token}`);
    }
  });

  it("uses the signed Cognito super-admin group when the session API omits the platform role", async () => {
    localStorage.setItem(
      "erp.cognito.idToken",
      createToken({
        exp: Math.floor(Date.now() / 1000) + 3_600,
        "cognito:groups": ["SUPER_ADMIN"],
        "custom:role": "SUPER_ADMIN",
      }),
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          user: { id: "platform-admin", roles: [], permissions: [], scopes: [] },
          tenant: null,
          selectedTenant: null,
          capabilities: {},
          authenticatedAt: new Date().toISOString(),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const session = await fetchSession();

    expect(session.user.role).toBe("SUPER_ADMIN");
    expect(session.user.roles).toEqual([{ code: "SUPER_ADMIN", name: "Super Admin" }]);
    expect(getSessionDashboardPath(session)).toBe("/platform/dashboard");
  });

  it("does not grant a platform role from the custom role claim without a Cognito group", async () => {
    localStorage.setItem(
      "erp.cognito.idToken",
      createToken({
        exp: Math.floor(Date.now() / 1000) + 3_600,
        "custom:role": "SUPER_ADMIN",
      }),
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          user: { id: "user-1", roles: [], permissions: [], scopes: [] },
          tenant: null,
          selectedTenant: null,
          capabilities: {},
          authenticatedAt: new Date().toISOString(),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const session = await fetchSession();

    expect(session.user.role).toBeUndefined();
    expect(session.user.roles).toEqual([]);
  });

  it.each([
    "PRINCIPAL",
    "DEAN",
    "VICE_PRINCIPAL",
    "HOD",
    "ACADEMIC_COORDINATOR",
    "TEACHER",
    "CLASS_TEACHER",
  ])("routes %s into the unified Teacher Workspace", (role) => {
    const session = {
      user: {
        id: "user-1",
        role,
        roles: [],
        scopes: [],
        permissions: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/workspace/dashboard");
  });

  it("routes Exam Coordinators to the examination workspace", () => {
    const session = {
      user: {
        id: "user-1",
        role: "EXAM_COORDINATOR",
        roles: [],
        scopes: [],
        permissions: ["academics.examination.read", "academics.examination.manage"],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/admin/examinations");
  });

  it("falls back to another assigned role when the primary role has no usable workspace permissions", () => {
    const session = {
      user: {
        id: "user-1",
        role: "ADMISSION_OFFICER",
        roles: [
          { code: "ADMISSION_OFFICER", name: "Admission Officer" },
          { code: "ACCOUNTANT", name: "Accountant" },
        ],
        scopes: [],
        permissions: ["finance.dashboard.read", "finance.fee-order.read"],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { FINANCE: true, ADMISSIONS: true },
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/accountant/dashboard");
  });

  it("opens Accountant first when an account has both Accountant and Admission Officer roles", () => {
    const session = {
      user: {
        id: "user-1",
        role: "ADMISSION_OFFICER",
        roles: [
          { code: "ADMISSION_OFFICER", name: "Admission Officer" },
          { code: "ACCOUNTANT", name: "Accountant" },
        ],
        scopes: [],
        permissions: [
          "finance.dashboard.read",
          "finance.fee-order.read",
          "admissions.enquiry.read",
        ],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { FINANCE: true, ADMISSIONS: true },
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/accountant/dashboard");
  });

  it.each([
    ["ACCOUNTANT", "FINANCE"],
    ["ADMISSION_OFFICER", "ADMISSIONS"],
  ] as const)("blocks %s when its tenant capability is disabled", (role, capability) => {
    const session = {
      user: {
        id: "user-1",
        role,
        roles: [],
        scopes: [],
        permissions: [],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { [capability]: false },
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/workspace-unavailable");
  });

  it.each([
    ["STUDENT", "PARENT_STUDENT_PORTAL"],
    ["STUDENT", "STUDENT_MANAGEMENT"],
    ["PARENT", "PARENT_STUDENT_PORTAL"],
    ["PARENT", "STUDENT_MANAGEMENT"],
  ] as const)("blocks %s portal login when %s is disabled", (role, capability) => {
    const session = {
      user: {
        id: "portal-user-1",
        role,
        roles: [],
        scopes: [],
        permissions: ["academics.student.read"],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { [capability]: false },
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/workspace-unavailable");
  });

  it("blocks dependent finance workspaces when a prerequisite capability is disabled", () => {
    const session = {
      user: {
        id: "user-1",
        role: "ACCOUNTANT",
        roles: [],
        scopes: [],
        permissions: ["finance.dashboard.read"],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      capabilities: { ACADEMICS: false, STUDENT_MANAGEMENT: true, FINANCE: true },
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(getSessionDashboardPath(session)).toBe("/workspace-unavailable");
  });

  it.each(["HR_MANAGER", "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN"])(
    "routes %s into the permission-scoped operations workspace",
    (role) => {
      const session = {
        user: {
          id: "service-user-1",
          role,
          roles: [],
          scopes: [],
          permissions: ["settings.dashboard.read"],
          source: "jwt-claims",
        },
        tenant: null,
        selectedTenant: null,
        capabilities: {},
        authenticatedAt: new Date().toISOString(),
      } as SessionPayload;

      expect(getSessionDashboardPath(session)).toBe("/operations/dashboard");
    },
  );

  it("matches only explicitly granted permissions or the global wildcard", () => {
    const session = {
      user: {
        id: "user-1",
        role: "ACCOUNTANT",
        roles: [],
        scopes: [],
        permissions: ["admissions.enquiry.read"],
        source: "jwt-claims",
      },
      tenant: null,
      selectedTenant: null,
      authenticatedAt: new Date().toISOString(),
    } as SessionPayload;

    expect(hasSessionPermission(session, "ADMISSIONS.ENQUIRY.READ")).toBe(true);
    expect(hasSessionPermission(session, "admissions.application.read")).toBe(false);
    expect(
      hasSessionPermission(
        { ...session, user: { ...session.user, permissions: ["*"] } },
        "admissions.application.read",
      ),
    ).toBe(true);
  });
});
