import { env } from "../config/env";
import { ApiError, retryDeadline } from "./api-error";
import { apiErrorFromPayload, coordinatedRequest } from "./request-coordinator";
import { createRequestSignal } from "./request-signal";
import { expireClientSession, isSessionExpiredError } from "../auth/session-expiry";
import { recordRequestPerformance } from "./request-performance";

export type HttpRequestOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  cacheTimeMs?: number;
};

const REQUEST_TIMEOUT_MS = 35000;
const DEFAULT_GET_CACHE_MS = 30_000;

function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  const baseUrl = env.apiBaseUrl.trim();
  if (baseUrl) {
    return new URL(url, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`).toString();
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost";
  return new URL(url, origin).toString();
}

export async function httpClient<T = unknown>(
  url: string,
  options: HttpRequestOptions = {},
): Promise<T> {
  const resolvedUrl = resolveUrl(url);
  const method = (options.method ?? "GET").toUpperCase();
  // This POST signs an existing file for reading. Upload and other write operations
  // must never be replayed or joined, even when their payloads match.
  const signingDownload =
    method === "POST" && /^\/files\/[^/]+\/download-url$/.test(new URL(resolvedUrl).pathname);
  const readOnly = method === "GET" || method === "HEAD" || signingDownload;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const identity = JSON.stringify(Array.from(new Headers(options.headers).entries()).sort());
  return coordinatedRequest(
    async (signal) => {
      const startedAt = performance.now();
      let outcome: "success" | "error" | "cancelled" = "error";
      const requestSignal = createRequestSignal(timeoutMs, signal);
      const requestInit: RequestInit = {
        method,
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
        signal: requestSignal.signal,
      };

      if (options.body !== undefined) {
        requestInit.body = JSON.stringify(options.body);
      }

      try {
        const response = await fetch(resolvedUrl, requestInit);
        const traceId =
          response.headers.get("x-request-id") ??
          response.headers.get("x-amzn-trace-id") ??
          undefined;
        const contentType = response.headers.get("content-type") ?? "";
        const payload = contentType.includes("application/json")
          ? await response.json().catch(() => null)
          : await response.text();

        if (!response.ok) {
          const error = apiErrorFromPayload(
            payload,
            new ApiError({
              code: response.status === 429 ? "SERVICE_BUSY" : "HTTP_ERROR",
              message:
                response.status === 429 || response.status === 503
                  ? "The service is temporarily busy."
                  : `Request failed with status ${response.status}`,
              retryable: response.status === 429 || response.status === 503,
              status: response.status,
              retryAt: retryDeadline(response.headers.get("Retry-After")),
              ...(traceId ? { traceId } : {}),
            }),
          );
          if (isSessionExpiredError(error)) expireClientSession();
          throw error;
        }

        outcome = "success";
        return payload as T;
      } catch (error) {
        if (requestSignal.signal.aborted && !requestSignal.didTimeout()) outcome = "cancelled";
        if (requestSignal.didTimeout()) {
          throw new ApiError({
            code: "REQUEST_TIMEOUT",
            message: readOnly
              ? `The request timed out after ${timeoutMs / 1000} seconds.`
              : "The response was not received. Check whether the change was saved before trying again.",
            retryable: readOnly,
          });
        }
        if (error instanceof TypeError) {
          throw new ApiError({
            code: "NETWORK_ERROR",
            message: readOnly
              ? "The service could not be reached. Check the connection and try again."
              : "The response was lost. Check whether the change was saved before trying again.",
            retryable: readOnly,
          });
        }
        throw error;
      } finally {
        recordRequestPerformance({
          kind: "http",
          operation: `${method} ${new URL(resolvedUrl).pathname}`,
          durationMs: Math.round(performance.now() - startedAt),
          outcome,
        });
        requestSignal.cleanup();
      }
    },
    {
      key: `http:${method}:${resolvedUrl}:${identity}:${JSON.stringify(options.body ?? null)}`,
      readOnly,
      retryBusyRead:
        signingDownload ||
        (method === "GET" && ["/files", "/session/me"].includes(new URL(resolvedUrl).pathname)),
      cacheTimeMs: method === "GET" ? (options.cacheTimeMs ?? DEFAULT_GET_CACHE_MS) : 0,
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
}
