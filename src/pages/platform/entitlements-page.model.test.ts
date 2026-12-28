import { describe, expect, it } from "vitest";
import type {
  PlatformEntitlement,
  TenantCapability,
} from "../../features/platform-entitlements/model/platform-entitlement.types";
import {
  buildVisibleTenantCapabilities,
  getNextTenantCapabilityStatus,
} from "./entitlements-page.model";

const capabilities: TenantCapability[] = [
  {
    code: "ACADEMICS",
    name: "Academics",
    description: "Academic setup",
    owner: "academics-service",
    designSections: [],
    dependencies: [],
  },
  {
    code: "STUDENT_MANAGEMENT",
    name: "Student management",
    description: "Student records",
    owner: "academics-service",
    designSections: [],
    dependencies: ["ACADEMICS"],
  },
  {
    code: "COMMUNICATIONS",
    name: "Communications",
    description: "Notifications",
    owner: "comms-service",
    designSections: [],
    dependencies: [],
  },
];

function entitlement(
  tenantId: string,
  featureCode: string,
  status: PlatformEntitlement["status"],
): PlatformEntitlement {
  return {
    id: `${tenantId}:${featureCode}`,
    tenantId,
    featureCode,
    status,
    createdAt: "2026-12-13T00:00:00.000Z",
    updatedAt: "2026-12-13T00:00:00.000Z",
  };
}

describe("platform tenant entitlement defaults", () => {
  it("shows an unsaved capability as enabled and applies default dependencies", () => {
    const [academics, students] = buildVisibleTenantCapabilities(capabilities, [], "tenant-a");

    expect(academics?.statusLabel).toBe("ENABLED BY DEFAULT");
    expect(academics?.isEnabled).toBe(true);
    expect(students?.isEnabled).toBe(true);
    expect(academics?.blockedReason).toBe("Disable these modules first: STUDENT_MANAGEMENT");
    expect(students?.blockedReason).toBe("");
  });

  it("uses only the selected tenant's explicit disabled override", () => {
    const rows = buildVisibleTenantCapabilities(
      capabilities,
      [entitlement("tenant-b", "COMMUNICATIONS", "DISABLED")],
      "tenant-a",
    );

    expect(rows.find((row) => row.capability.code === "COMMUNICATIONS")?.isEnabled).toBe(true);
  });

  it("treats a disabled record as off and lets an explicit choice toggle it back on", () => {
    const rows = buildVisibleTenantCapabilities(
      capabilities,
      [entitlement("tenant-a", "COMMUNICATIONS", "DISABLED")],
      "tenant-a",
    );

    expect(rows.find((row) => row.capability.code === "COMMUNICATIONS")?.statusLabel).toBe(
      "DISABLED",
    );
    expect(getNextTenantCapabilityStatus(undefined)).toBe("DISABLED");
    expect(
      getNextTenantCapabilityStatus(entitlement("tenant-a", "COMMUNICATIONS", "DISABLED")),
    ).toBe("ENABLED");
    expect(
      getNextTenantCapabilityStatus(entitlement("tenant-a", "COMMUNICATIONS", "ENABLED")),
    ).toBe("DISABLED");
  });
});

it("keeps WhatsApp off until the selected tenant has a grant", () => {
  const catalog = [
    ...capabilities,
    {
      code: "WHATSAPP",
      name: "WhatsApp",
      description: "Messages",
      owner: "comms-service",
      designSections: [],
      dependencies: ["COMMUNICATIONS"],
    },
  ];
  const rows = [entitlement("other", "WHATSAPP", "ENABLED")];
  const find = () =>
    buildVisibleTenantCapabilities(catalog, rows, "north").find(
      (item) => item.capability.code === "WHATSAPP",
    );
  expect(find()).toMatchObject({
    isEnabled: false,
    statusLabel: "OFF BY DEFAULT",
    blockedReason: "",
  });
  expect(getNextTenantCapabilityStatus(undefined, "WHATSAPP")).toBe("ENABLED");
  rows.push(entitlement("north", "COMMUNICATIONS", "DISABLED"));
  expect(find()?.blockedReason).toContain("COMMUNICATIONS");
  rows.pop();
  rows.push(entitlement("north", "WHATSAPP", "ENABLED"));
  expect(find()?.isEnabled).toBe(true);
  expect(getNextTenantCapabilityStatus(find()?.entitlement, "WHATSAPP")).toBe("DISABLED");
});
