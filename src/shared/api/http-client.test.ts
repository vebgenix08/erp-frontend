import { afterEach, describe, expect, it, vi } from "vitest";
import { httpClient } from "./http-client";
import { SESSION_EXPIRED_EVENT } from "../auth/session-expiry";
import { resetRequestSession } from "./request-coordinator";

describe("httpClient", () => {
  afterEach(() => {
    resetRequestSession();
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it("recovers a session read after two brief busy responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(httpClient("/session/me")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("never replays a session write when the service is busy", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(httpClient("/session/select-tenant", { method: "POST" })).rejects.toMatchObject({
      status: 503,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("isolates session responses by authentication headers", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(
        async (_url, init) =>
          new Response(
            JSON.stringify({ identity: new Headers(init.headers).get("authorization") }),
            { headers: { "content-type": "application/json" } },
          ),
      );
    vi.stubGlobal("fetch", fetchMock);
    expect(await httpClient("/session/me", { headers: { Authorization: "Bearer first" } })).toEqual(
      { identity: "Bearer first" },
    );
    expect(
      await httpClient("/session/me", { headers: { authorization: "Bearer second" } }),
    ).toEqual({ identity: "Bearer second" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses bearer-token CORS without enabling cookie credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await httpClient<{ ok: boolean }>("/session/me", {
      headers: { Authorization: "Bearer cognito-id-token" },
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      headers: {
        Authorization: "Bearer cognito-id-token",
        "Content-Type": "application/json",
      },
    });
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty("credentials");
  });

  it("hides raw throttling diagnostics from HTTP errors and marks them retryable", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: "TooManyRequestsException",
              message:
                "software.amazon.awssdk.services.lambda.model.TooManyRequestsException: Rate Exceeded. (Service: Lambda, Status Code: 429, Request ID: abc-123)",
              retryable: false,
            },
          }),
          { status: 429, headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(httpClient("/limited")).rejects.toMatchObject({
      code: "TooManyRequestsException",
      message: "The service is temporarily busy.",
      retryable: true,
      status: 429,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("expires the local session after an unauthorized API response", async () => {
    localStorage.setItem("erp.cognito.idToken", "expired-token");
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Token has expired." } }),
            { status: 401, headers: { "content-type": "application/json" } },
          ),
        ),
    );

    await expect(httpClient("/protected")).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem("erp.cognito.idToken")).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  });

  it("preserves the session when the API denies a permitted authenticated action", async () => {
    localStorage.setItem("erp.cognito.idToken", "valid-token");
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { code: "FORBIDDEN", message: "Permission is required." } }),
            { status: 403, headers: { "content-type": "application/json" } },
          ),
        ),
    );

    await expect(httpClient("/protected-action")).rejects.toMatchObject({ status: 403 });
    expect(localStorage.getItem("erp.cognito.idToken")).toBe("valid-token");
    expect(expired).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  });
});
