export interface ApiErrorShape {
  code: string;
  message: string;
  retryable: boolean;
  traceId?: string | undefined;
  status?: number | undefined;
  retryAt?: number | undefined;
}

export class ApiError extends Error implements ApiErrorShape {
  readonly code: string;
  readonly retryable: boolean;
  readonly traceId: string | undefined;
  readonly status: number | undefined;
  readonly retryAt: number | undefined;

  constructor(shape: ApiErrorShape) {
    super(shape.traceId ? `${shape.message} Reference: ${shape.traceId}` : shape.message);
    this.name = "ApiError";
    this.code = shape.code;
    this.retryable = shape.retryable;
    this.traceId = shape.traceId;
    this.status = shape.status;
    this.retryAt = shape.retryAt;
  }
}

export const isApiError = (value: unknown): value is ApiError => value instanceof ApiError;

const INTERNAL_SERVICE_DETAIL =
  /software\.amazon\.awssdk|com\.amazonaws|TooManyRequestsException|Rate Exceeded|SDK Attempt Count|Request ID:/i;
const TRANSIENT_SERVICE_DETAIL =
  /too\s*many\s*requests|TooManyRequestsException|Rate Exceeded|throttl|status code:\s*429|\b429\b/i;

export function isTransientServiceFailure(
  code: string | undefined,
  message: string | undefined,
  status?: number,
): boolean {
  return (
    status === 429 ||
    status === 503 ||
    code === "SERVICE_BUSY" ||
    TRANSIENT_SERVICE_DETAIL.test(`${code ?? ""} ${message ?? ""}`)
  );
}

export const friendlyApiMessage = (error: unknown): string => {
  if (isApiError(error) && error.code === "SERVICE_BUSY") {
    return "This view is temporarily busy. Your data is safe. Please wait a moment and try again.";
  }
  const errorName =
    error instanceof Error
      ? error.name
      : error && typeof error === "object" && "name" in error && typeof error.name === "string"
        ? error.name
        : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error &&
            typeof error === "object" &&
            "message" in error &&
            typeof error.message === "string"
          ? error.message
          : "";
  if (errorName === "AbortError" || /signal is aborted without reason/i.test(message)) {
    return "This view was interrupted while loading. Please try again.";
  }
  if (/Task timed out after [\d.]+ seconds|Lambda:ExecutionTimeout/i.test(message)) {
    return "The service took too long to respond. Please try again.";
  }
  if (INTERNAL_SERVICE_DETAIL.test(message)) {
    return "The system is temporarily busy. Please try again in a moment.";
  }
  return message || "The request could not be completed.";
};

/** Retry-After can specify either a number of seconds or an HTTP date. */
export function retryDeadline(value: string | null, seconds?: number): number | undefined {
  const raw = value?.trim();
  const when =
    raw && !/^\d+$/.test(raw) ? Date.parse(raw) : Date.now() + 1000 * Number(raw || seconds);
  return Number.isSafeInteger(when) && when > Date.now() ? when : undefined;
}

export function isMaintenanceCode(code: string | undefined) {
  return /^(?:MAINTENANCE|MAINTENANCE_MODE|SCHEDULED_MAINTENANCE|SERVICE_MAINTENANCE|UNDER_MAINTENANCE)$/i.test(
    code ?? "",
  );
}
