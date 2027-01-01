import { env } from "../config/env";
import {
  ApiError,
  friendlyApiMessage,
  isApiError,
  isTransientServiceFailure,
  isMaintenanceCode,
  retryDeadline,
} from "./api-error";

const pending = new Map<string, Promise<unknown>>();
const cache = new Map<string, { expiresAt: number; value: unknown }>();
let cacheGeneration = 0;
let sessionController = new AbortController();
// A Development request can occupy the resolver, identity and platform Lambdas.
// Leave headroom for other users on the shared ten-execution account.
const MAX_CONCURRENT_REQUESTS = env.deployEnvironment === "development" ? 2 : 6;
let activeRequestCount = 0;
const requestQueue: Array<() => void> = [];

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

async function runWithRequestSlot<T>(operation: () => Promise<T>): Promise<T> {
  if (activeRequestCount >= MAX_CONCURRENT_REQUESTS) {
    await new Promise<void>((resolve) => requestQueue.push(resolve));
  } else activeRequestCount += 1;
  try {
    return await operation();
  } finally {
    const next = requestQueue.shift();
    if (next) next();
    else activeRequestCount -= 1;
  }
}

export interface CoordinatedRequestOptions {
  key: string;
  cacheTimeMs?: number;
  bypassCache?: boolean;
  signal?: AbortSignal;
  readOnly?: boolean;
  retryBusyRead?: boolean;
}

export async function coordinatedRequest<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  options: CoordinatedRequestOptions,
): Promise<T> {
  const readOnly = options.readOnly ?? true;
  if (readOnly && options.bypassCache) {
    // A refresh must not join an older in-flight query or let its response replace fresh data.
    cache.delete(options.key);
    cacheGeneration += 1;
  }
  const generation = cacheGeneration;
  const sessionSignal = sessionController.signal;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const signal = controller.signal;
  if (sessionSignal.aborted || options.signal?.aborted) abort();
  sessionSignal.addEventListener("abort", abort, { once: true });
  options.signal?.addEventListener("abort", abort, { once: true });
  const cleanup = () => {
    sessionSignal.removeEventListener("abort", abort);
    options.signal?.removeEventListener("abort", abort);
  };
  if (signal.aborted) {
    cleanup();
    throw new DOMException("Aborted", "AbortError");
  }
  const cached = readOnly && !options.bypassCache ? cache.get(options.key) : undefined;
  if (cached && cached.expiresAt > Date.now()) {
    // Promote hot entries so the bounded cache evicts least-recently-used data first.
    cache.delete(options.key);
    cache.set(options.key, cached);
    cleanup();
    return cached.value as T;
  }
  if (cached) cache.delete(options.key);

  const trackInFlight = readOnly && !options.signal;
  const share = trackInFlight && !options.bypassCache;
  const existing = share ? pending.get(options.key) : undefined;
  if (existing) {
    cleanup();
    return existing as Promise<T>;
  }

  const promise = (async () => {
    let failureCount = 0;
    for (;;) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        const value = await runWithRequestSlot(() => {
          if (signal.aborted) throw new DOMException("Aborted", "AbortError");
          return operation(signal);
        });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (readOnly && generation === cacheGeneration && (options.cacheTimeMs ?? 0) > 0) {
          if (cache.size >= 250) cache.delete(cache.keys().next().value!);
          cache.set(options.key, {
            expiresAt: Date.now() + (options.cacheTimeMs ?? 0),
            value,
          });
        }
        return value;
      } catch (error) {
        if (
          !readOnly ||
          signal.aborted ||
          !isApiError(error) ||
          !error.retryable ||
          isMaintenanceCode(error.code) ||
          (error.retryAt ?? 0) > Date.now() ||
          failureCount >= (options.retryBusyRead && [429, 503].includes(error.status ?? 0) ? 2 : 1)
        )
          throw error;
        failureCount += 1;
        await wait((failureCount === 1 ? 250 : 900) + Math.floor(Math.random() * 150));
      }
    }
  })().finally(() => {
    cleanup();
    if (!readOnly) invalidateRequestCache();
    if (pending.get(options.key) === promise) pending.delete(options.key);
  });

  if (trackInFlight) pending.set(options.key, promise);
  return promise;
}

export function invalidateRequestCache(prefix?: string): void {
  cacheGeneration += 1;
  pending.clear();
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

export function resetRequestSession(): void {
  sessionController.abort();
  sessionController = new AbortController();
  invalidateRequestCache();
}

export function apiErrorFromPayload(payload: unknown, fallback: ApiError): ApiError {
  if (!payload || typeof payload !== "object") return fallback;
  const root = payload as { error?: unknown };
  const error = (root.error && typeof root.error === "object" ? root.error : payload) as Record<
    string,
    unknown
  >;
  const code = typeof error.code === "string" ? error.code : fallback.code;
  const rawMessage = typeof error.message === "string" ? error.message : fallback.message;
  const transientFailure = isTransientServiceFailure(code, rawMessage, fallback.status);
  return new ApiError({
    code,
    message: transientFailure ? "The service is temporarily busy." : friendlyApiMessage(rawMessage),
    retryable:
      transientFailure ||
      (typeof error.retryable === "boolean" ? error.retryable : fallback.retryable),
    retryAt:
      fallback.retryAt ??
      retryDeadline(
        null,
        typeof error.retryAfterSeconds === "number" ? error.retryAfterSeconds : undefined,
      ),
    ...(typeof error.traceId === "string" ? { traceId: error.traceId } : {}),
    ...(fallback.status !== undefined ? { status: fallback.status } : {}),
  });
}
