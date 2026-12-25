import { beforeEach, describe, expect, it, vi } from "vitest";

const { refreshCognitoSession } = vi.hoisted(() => ({ refreshCognitoSession: vi.fn() }));
vi.mock("./cognito-client", () => ({ refreshCognitoSession }));

import {
  COGNITO_ID_TOKEN_STORAGE_KEY,
  clearCognitoIdToken,
  getCognitoIdToken,
  storeCognitoSessionTokens,
} from "./cognito-token";

function tokenExpiresAt(exp: number): string {
  const payload = btoa(JSON.stringify({ exp })).replaceAll("+", "-").replaceAll("/", "_");
  return `header.${payload}.signature`;
}

describe("Cognito token persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    refreshCognitoSession.mockReset();
  });

  it("persists the login token pair in storage shared by tabs", () => {
    storeCognitoSessionTokens({
      idToken: "id-token",
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });

    expect(localStorage.getItem(COGNITO_ID_TOKEN_STORAGE_KEY)).toBe("id-token");
    expect(localStorage.getItem("erp.cognito.accessToken")).toBe("access-token");
    expect(localStorage.getItem("erp.cognito.refreshToken")).toBe("refresh-token");
  });

  it("migrates an existing tab session into shared storage", async () => {
    const legacyIdToken = tokenExpiresAt(Math.floor((Date.now() + 10 * 60_000) / 1000));
    sessionStorage.setItem(COGNITO_ID_TOKEN_STORAGE_KEY, legacyIdToken);
    sessionStorage.setItem("erp.cognito.refreshToken", "legacy-refresh-token");

    await expect(getCognitoIdToken()).resolves.toBe(legacyIdToken);
    expect(localStorage.getItem(COGNITO_ID_TOKEN_STORAGE_KEY)).toBe(legacyIdToken);
    expect(localStorage.getItem("erp.cognito.refreshToken")).toBe("legacy-refresh-token");
    expect(sessionStorage.getItem(COGNITO_ID_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("uses the stored refresh token when the ID token is near expiry", async () => {
    const freshToken = "refreshed-id-token";
    storeCognitoSessionTokens({
      idToken: tokenExpiresAt(Math.floor((Date.now() + 30_000) / 1000)),
      refreshToken: "refresh-token",
    });
    refreshCognitoSession.mockResolvedValue({ idToken: freshToken, accessToken: "fresh-access" });

    await expect(getCognitoIdToken()).resolves.toBe(freshToken);
    expect(refreshCognitoSession).toHaveBeenCalledWith("refresh-token");
    expect(localStorage.getItem(COGNITO_ID_TOKEN_STORAGE_KEY)).toBe(freshToken);
    expect(localStorage.getItem("erp.cognito.accessToken")).toBe("fresh-access");
    expect(localStorage.getItem("erp.cognito.refreshToken")).toBe("refresh-token");
  });

  it("keeps the session recoverable across a temporary refresh failure without returning expired credentials", async () => {
    storeCognitoSessionTokens({ idToken: tokenExpiresAt(1), refreshToken: "refresh-token" });
    refreshCognitoSession
      .mockRejectedValueOnce(new TypeError("Fetch failed"))
      .mockResolvedValueOnce({ idToken: "fresh" });
    await expect(getCognitoIdToken()).rejects.toThrow("Fetch failed");
    await expect(getCognitoIdToken()).resolves.toBe("fresh");
    expect(refreshCognitoSession).toHaveBeenCalledTimes(2);
  });

  it("removes a rejected session instead of repeatedly refreshing it", async () => {
    storeCognitoSessionTokens({ idToken: tokenExpiresAt(1), refreshToken: "refresh-token" });
    refreshCognitoSession.mockRejectedValueOnce(
      Object.assign(new Error("Expired"), { code: "NotAuthorizedException" }),
    );
    await expect(getCognitoIdToken()).resolves.toBeNull();
    await expect(getCognitoIdToken()).resolves.toBeNull();
    expect(refreshCognitoSession).toHaveBeenCalledOnce();
  });

  it("clears both shared tokens on logout", () => {
    storeCognitoSessionTokens({
      idToken: "id-token",
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });
    clearCognitoIdToken();

    expect(localStorage.getItem(COGNITO_ID_TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem("erp.cognito.accessToken")).toBeNull();
    expect(localStorage.getItem("erp.cognito.refreshToken")).toBeNull();
  });

  it("refreshes an old session before returning an access token", async () => {
    storeCognitoSessionTokens({
      idToken: tokenExpiresAt(Math.floor((Date.now() + 30_000) / 1000)),
      accessToken: tokenExpiresAt(Math.floor((Date.now() + 30_000) / 1000)),
      refreshToken: "refresh-token",
    });
    refreshCognitoSession.mockResolvedValue({
      idToken: "fresh-id",
      accessToken: "fresh-access",
    });

    const { getCognitoAccessToken } = await import("./cognito-token");
    await expect(getCognitoAccessToken()).resolves.toBe("fresh-access");
    expect(refreshCognitoSession).toHaveBeenCalledWith("refresh-token");
  });
});
