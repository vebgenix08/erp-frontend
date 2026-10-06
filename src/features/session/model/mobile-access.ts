import { useEffect, useState } from "react";

const MOBILE_USER_AGENT = /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobile/i;
const MOBILE_ACCESS_ROLES = new Set(["TEACHER", "CLASS_TEACHER", "STUDENT", "PARENT"]);
const MOBILE_MEDIA_QUERY = "(max-width: 767px) and (pointer: coarse)";

export interface MobileDeviceSignals {
  userAgent: string;
  maxTouchPoints: number;
  userAgentMobile?: boolean | undefined;
  compactCoarsePointer: boolean;
}

export function detectMobileDevice(signals: MobileDeviceSignals): boolean {
  if (typeof signals.userAgentMobile === "boolean") return signals.userAgentMobile;
  if (MOBILE_USER_AGENT.test(signals.userAgent)) return true;

  const isTouchIpad = /Macintosh/i.test(signals.userAgent) && signals.maxTouchPoints > 1;
  return isTouchIpad || signals.compactCoarsePointer;
}

export function isMobileRoleAllowed(role?: string): boolean {
  return MOBILE_ACCESS_ROLES.has(role?.trim().toUpperCase() ?? "");
}

function readMobileDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;

  const userAgentData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData;
  return detectMobileDevice({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    userAgentMobile: userAgentData?.mobile,
    compactCoarsePointer: window.matchMedia?.(MOBILE_MEDIA_QUERY).matches ?? false,
  });
}

export function useIsMobileDevice(): boolean {
  const [mobile, setMobile] = useState(readMobileDevice);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(MOBILE_MEDIA_QUERY);
    const update = () => setMobile(readMobileDevice());
    mediaQuery?.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      mediaQuery?.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return mobile;
}
