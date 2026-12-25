import { isApiError, isMaintenanceCode, isTransientServiceFailure } from "../api/api-error";

export type PortalAudience = "student" | "parent";
export type PortalIssue =
  | "offline"
  | "busy"
  | "timeout"
  | "maintenance"
  | "missing"
  | "expired"
  | "load"
  | "update";

export function portalAudience(path: string): PortalAudience | undefined {
  const first = path.split("/")[1]?.toLowerCase();
  return first === "parent" || first === "student" ? first : undefined;
}

// Only resume a known read-only portal route after the new account is authorized.
export function portalReturnPath(from: unknown, home: string) {
  const audience = portalAudience(home);
  if (!audience || typeof from !== "string") return home;
  const pages = [
    "dashboard",
    "profile",
    "fees",
    "attendance",
    "results",
    ...(audience === "student" ? ["learning", "timetable"] : ["children", "notices"]),
  ];
  return pages.some((page) => from === "/" + audience + "/" + page) ? from : home;
}

export function portalReadFailure(error: unknown) {
  const api = isApiError(error) ? error : undefined;
  const code = api?.code?.toUpperCase();
  const message = error instanceof Error ? error.message : "";
  const status = api?.status;
  let issue: PortalIssue = "load";
  if (isMaintenanceCode(code)) issue = "maintenance";
  else if (
    status === 408 ||
    status === 504 ||
    code === "REQUEST_TIMEOUT" ||
    code === "GATEWAY_TIMEOUT" ||
    code === "TIMEOUT" ||
    /request timed out/i.test(message)
  )
    issue = "timeout";
  else if (
    isTransientServiceFailure(code, message, status) ||
    /service is temporarily busy/i.test(message)
  )
    issue = "busy";
  return { issue, retryAt: api?.retryAt };
}
