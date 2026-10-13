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
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("session API authentication", () => {
  it("attaches the Cognito ID token to every authenticated session request", async () => {
    sessionStorage.setItem("erp.cognito.idToken", token);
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

  it("selects Accountant when it is assigned alongside Admission Officer", () => {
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

  it.each(["STUDENT", "PARENT"])(
    "keeps %s on the unavailable workspace until portal release",
    (role) => {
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

      expect(getSessionDashboardPath(session)).toBe("/workspace-unavailable");
    },
  );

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
