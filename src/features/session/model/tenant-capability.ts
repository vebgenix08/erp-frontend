import type { TenantCapabilityCode } from "./session.types";

export const TENANT_CAPABILITY_DEPENDENCIES: Record<
  TenantCapabilityCode,
  readonly TenantCapabilityCode[]
> = {
  STAFF_MANAGEMENT: [],
  ACADEMICS: [],
  STUDENT_MANAGEMENT: ["ACADEMICS"],
  ADMISSIONS: ["ACADEMICS", "STUDENT_MANAGEMENT"],
  FINANCE: ["ACADEMICS", "STUDENT_MANAGEMENT"],
  ATTENDANCE: ["ACADEMICS", "STUDENT_MANAGEMENT"],
  TIMETABLE: ["ACADEMICS", "STAFF_MANAGEMENT"],
  EXAMS_RESULTS: ["ACADEMICS", "STUDENT_MANAGEMENT"],
  COMMUNICATIONS: [],
  LEAVE: ["STAFF_MANAGEMENT"],
  REPORTING: [],
  PARENT_STUDENT_PORTAL: ["STUDENT_MANAGEMENT"],
};

export function getRequiredTenantCapabilities(
  capabilities: readonly TenantCapabilityCode[],
): TenantCapabilityCode[] {
  const required = new Set<TenantCapabilityCode>();
  const visit = (capability: TenantCapabilityCode) => {
    if (required.has(capability)) return;
    for (const dependency of TENANT_CAPABILITY_DEPENDENCIES[capability]) visit(dependency);
    required.add(capability);
  };
  for (const capability of capabilities) visit(capability);
  return [...required];
}

export function areTenantCapabilitiesEnabled(
  enabled: Partial<Record<TenantCapabilityCode, boolean>> | undefined,
  required: readonly TenantCapabilityCode[],
) {
  if (!enabled) return true;
  return getRequiredTenantCapabilities(required).every(
    (capability) => enabled[capability] !== false,
  );
}

export function getDisabledTenantCapability(
  enabled: Partial<Record<TenantCapabilityCode, boolean>> | undefined,
  required: readonly TenantCapabilityCode[],
) {
  if (!enabled) return undefined;
  return getRequiredTenantCapabilities(required).find(
    (capability) => enabled[capability] === false,
  );
}
