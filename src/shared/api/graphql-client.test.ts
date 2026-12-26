import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlClient } from "./graphql-client";
import { invalidateRequestCache } from "./request-coordinator";
import { SESSION_EXPIRED_EVENT } from "../auth/session-expiry";

const token = "header.payload.signature";

describe("graphql client reliability", () => {
  it("retries a query against a stale schema once and never replays a mutation", async () => {
    const missing = () =>
      new Response(
        JSON.stringify({
          errors: [
            {
              message:
                "Validation error of type FieldUndefined: Field 'studySemesters' is undefined",
            },
          ],
        }),
      );
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(missing)
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { ready: true } })))
      .mockImplementation(missing);
    vi.stubGlobal("fetch", fetchMock);
    await expect(graphqlClient("query SemesterHistory { ready }")).resolves.toEqual({
      ready: true,
    });
    await expect(graphqlClient("mutation SaveSemester { ready }")).rejects.toMatchObject({
      retryable: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("allows a response after 12 seconds and stops an uncertain write at 35 seconds without retry", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => {
        await new Promise((resolve) => window.setTimeout(resolve, 15_000));
        return new Response(JSON.stringify({ data: { ready: true } }));
      })
      .mockImplementationOnce(
        async (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("Aborted", "AbortError")),
              { once: true },
            );
          }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const read = graphqlClient("query Slow { ready }");
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(read).resolves.toEqual({ ready: true });
    const write = graphqlClient("mutation SlowWrite { ready }");
    const failed = expect(write).rejects.toMatchObject({
      code: "REQUEST_TIMEOUT",
      retryable: false,
    });
    await vi.advanceTimersByTimeAsync(35_000);
    await failed;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("erp.cognito.idToken", token);
    invalidateRequestCache();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each([
    [429, "SERVICE_BUSY"],
    [504, "GRAPHQL_ERROR"],
  ] as const)("keeps status %i even when the gateway returns HTML", async (status, code) => {
    const fetchMock = vi.fn(
      async () =>
        new Response("<html>Unavailable</html>", { status, headers: { "Retry-After": "10" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(graphqlClient("query PortalUnavailable { ready }")).rejects.toMatchObject({
      status,
      code,
      retryAt: expect.any(Number),
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("does not immediately retry scheduled maintenance, even with a retryable flag", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            errors: [
              {
                message: "Updating",
                extensions: { code: "MAINTENANCE_MODE", retryable: true, retryAfterSeconds: 5 },
              },
            ],
          }),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(graphqlClient("query PortalMaintenance { ready }")).rejects.toMatchObject({
      code: "MAINTENANCE_MODE",
      retryAt: expect.any(Number),
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("does not cache or retry writes and invalidates read results after a write", async () => {
    let value = 0;
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      const { query } = JSON.parse(String(init?.body));
      if (query.startsWith("mutation")) value++;
      return new Response(JSON.stringify({ data: { value } }), {
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await graphqlClient("query Value { value }")).toEqual({ value: 0 });
    await graphqlClient("mutation Save { value }");
    await graphqlClient("mutation Save { value }");
    expect(await graphqlClient("query Value { value }")).toEqual({ value: 2 });
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(graphqlClient("mutation Save { value }")).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("creates a fresh deadline for a retryable second attempt", async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async (_url, init) => {
        signals.push(init?.signal as AbortSignal);
        return new Response(
          JSON.stringify({ errors: [{ message: "busy", extensions: { retryable: true } }] }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      })
      .mockImplementationOnce(async (_url, init) => {
        signals.push(init?.signal as AbortSignal);
        return new Response(JSON.stringify({ data: { ready: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = graphqlClient<{ ready: boolean }>("query Reliability { ready }");
    await vi.advanceTimersByTimeAsync(500);

    await expect(result).resolves.toEqual({ ready: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(signals[0]).not.toBe(signals[1]);
    expect(signals[1]?.aborted).toBe(false);
  });

  it("retries a transient browser network failure", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { ready: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = graphqlClient<{ ready: boolean }>("query NetworkRecovery { ready }");
    await vi.advanceTimersByTimeAsync(500);

    await expect(result).resolves.toEqual({ ready: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("hides raw AWS throttling diagnostics and exposes a retryable service message", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          errors: [
            {
              message:
                "software.amazon.awssdk.services.lambda.model.TooManyRequestsException: Rate Exceeded. (Service: Lambda, Status Code: 429, Request ID: abc-123)",
              errorType: "TooManyRequestsException",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(graphqlClient("query Throttled { ready }")).rejects.toMatchObject({
      code: "TooManyRequestsException",
      message: "The service is temporarily busy.",
      retryable: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps expensive read models warm for their configured cache window", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(JSON.stringify({ data: { ready: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const options = { cacheKey: "teacher-workspace", cacheTimeMs: 60_000 };
    await graphqlClient<{ ready: boolean }>(
      "query Workspace { ready }",
      undefined,
      undefined,
      options,
    );
    await vi.advanceTimersByTimeAsync(2_000);
    await graphqlClient<{ ready: boolean }>(
      "query Workspace { ready }",
      undefined,
      undefined,
      options,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("bypasses a warm query cache when a workspace is explicitly refreshed", async () => {
    let value = 0;
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
      value += 1;
      return new Response(JSON.stringify({ data: { value } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const options = { cacheKey: "teacher-workspace-refresh", cacheTimeMs: 60_000 };
    await expect(
      graphqlClient<{ value: number }>(
        "query TeacherWorkspace { value }",
        undefined,
        undefined,
        options,
      ),
    ).resolves.toEqual({ value: 1 });
    await expect(
      graphqlClient<{ value: number }>(
        "query TeacherWorkspace { value }",
        undefined,
        undefined,
        options,
      ),
    ).resolves.toEqual({ value: 1 });
    await expect(
      graphqlClient<{ value: number }>("query TeacherWorkspace { value }", undefined, undefined, {
        ...options,
        bypassCache: true,
      }),
    ).resolves.toEqual({ value: 2 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not join or overwrite an older request during an explicit refresh", async () => {
    let resolveInitial!: (response: Response) => void;
    let resolveRefresh!: (response: Response) => void;
    const response = (value: string) =>
      new Response(JSON.stringify({ data: { value } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const options = { cacheKey: "teacher-workspace-in-flight-refresh", cacheTimeMs: 60_000 };
    const initial = graphqlClient<{ value: string }>(
      "query TeacherWorkspace { value }",
      undefined,
      undefined,
      options,
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const refresh = graphqlClient<{ value: string }>(
      "query TeacherWorkspace { value }",
      undefined,
      undefined,
      { ...options, bypassCache: true },
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const concurrentRead = graphqlClient<{ value: string }>(
      "query TeacherWorkspace { value }",
      undefined,
      undefined,
      options,
    );
    resolveRefresh(response("fresh"));
    await expect(refresh).resolves.toEqual({ value: "fresh" });
    await expect(concurrentRead).resolves.toEqual({ value: "fresh" });
    resolveInitial(response("stale"));
    await expect(initial).resolves.toEqual({ value: "stale" });
    await expect(
      graphqlClient<{ value: string }>(
        "query TeacherWorkspace { value }",
        undefined,
        undefined,
        options,
      ),
    ).resolves.toEqual({ value: "fresh" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reuses ordinary query results for 30 seconds and refetches after expiry", async () => {
    let now = 1_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(JSON.stringify({ data: { ready: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await graphqlClient<{ ready: boolean }>("query CachedPage { ready }");
    now += 20_000;
    await graphqlClient<{ ready: boolean }>("query CachedPage { ready }");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    now += 11_000;
    await graphqlClient<{ ready: boolean }>("query CachedPage { ready }");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never reuses a cached response after the signed-in account changes", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { viewer: "first" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { viewer: "second" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const options = { cacheKey: "viewer", cacheTimeMs: 60_000 };
    await graphqlClient<{ viewer: string }>(
      "query Viewer { viewer }",
      undefined,
      undefined,
      options,
    );
    localStorage.setItem("erp.cognito.idToken", "different.header.signature");
    await graphqlClient<{ viewer: string }>(
      "query Viewer { viewer }",
      undefined,
      undefined,
      options,
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("expires the local session when AppSync reports an expired token", async () => {
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            errors: [{ message: "Token has expired.", errorType: "UnauthorizedException" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    await expect(graphqlClient("query ExpiredSession { viewer { id } }")).rejects.toMatchObject({
      code: "SESSION_EXPIRED",
      status: 401,
    });
    expect(localStorage.getItem("erp.cognito.idToken")).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  });
});
