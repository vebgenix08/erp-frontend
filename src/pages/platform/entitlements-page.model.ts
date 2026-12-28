import type {
  PlatformEntitlement,
  TenantCapability,
} from "../../features/platform-entitlements/model/platform-entitlement.types";

export interface VisibleTenantCapability {
  capability: TenantCapability;
  entitlement: PlatformEntitlement | undefined;
  isEnabled: boolean;
  statusLabel: string;
  blockedReason: string;
}

export function tenantCapabilityIsEnabled(
  entitlement: PlatformEntitlement | undefined,
  code = entitlement?.featureCode,
) {
  if (code === "WHATSAPP") return entitlement?.status === "ENABLED";
  return entitlement?.status !== "DISABLED";
}

export function getNextTenantCapabilityStatus(
  entitlement: PlatformEntitlement | undefined,
  code = entitlement?.featureCode,
): PlatformEntitlement["status"] {
  return tenantCapabilityIsEnabled(entitlement, code) ? "DISABLED" : "ENABLED";
}

export function buildVisibleTenantCapabilities(
  capabilities: TenantCapability[],
  entitlements: PlatformEntitlement[],
  tenantId: string,
): VisibleTenantCapability[] {
  const selectedEntitlements = new Map(
    entitlements
      .filter((entitlement) => entitlement.tenantId === tenantId)
      .map((entitlement) => [entitlement.featureCode, entitlement]),
  );
  const isEnabled = (code: string) =>
    tenantCapabilityIsEnabled(selectedEntitlements.get(code), code);

  return capabilities.map((capability) => {
    const entitlement = selectedEntitlements.get(capability.code);
    const enabled = isEnabled(capability.code);
    const missingDependencies = capability.dependencies.filter(
      (dependency) => !isEnabled(dependency),
    );
    const enabledDependents = capabilities
      .filter(
        (candidate) =>
          isEnabled(candidate.code) && candidate.dependencies.includes(capability.code),
      )
      .map((candidate) => candidate.code);
    const blockedReason = enabled
      ? enabledDependents.length
        ? `Disable these modules first: ${enabledDependents.join(", ")}`
        : ""
      : missingDependencies.length
        ? `Enable these modules first: ${missingDependencies.join(", ")}`
        : "";

    return {
      capability,
      entitlement,
      isEnabled: enabled,
      statusLabel: entitlement?.status ?? (enabled ? "ENABLED BY DEFAULT" : "OFF BY DEFAULT"),
      blockedReason,
    };
  });
}
