import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformTenantDetailPage } from "./tenant-detail-page";

const tenantApi = vi.hoisted(() => ({
  activateTenant: vi.fn(),
  confirmTenantDeletion: vi.fn(),
  deactivateTenant: vi.fn(),
  getTenant: vi.fn(),
  requestTenantDeletion: vi.fn(),
  suspendTenant: vi.fn(),
  updateTenant: vi.fn(),
}));

vi.mock("../../features/platform-tenants/api/tenants.api", () => tenantApi);
vi.mock("../../features/platform-tenants/ui/tenant-form", () => ({
  TenantForm: () => <div>Institution form</div>,
}));
vi.mock("../../features/platform-tenants/ui/tenant-campus-panel", () => ({
  TenantCampusPanel: () => <div>Tenant campuses</div>,
}));

const pendingTenant = {
  id: "tenant-e2e",
  name: "Vebgenix E2E College 02",
  organizationName: "Vebgenix E2E College 02",
  slug: "vebgenix-e2e-college-02",
  type: "COLLEGE" as const,
  status: "INACTIVE" as const,
  deletionRequestedAt: "2026-12-05T06:00:00.000Z",
  createdAt: "2026-07-18T05:26:26.396Z",
  updatedAt: "2026-12-05T06:00:00.000Z",
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/platform/tenants/${pendingTenant.id}`]}>
      <Routes>
        <Route path="/platform/tenants/:tenantId" element={<PlatformTenantDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PlatformTenantDetailPage deletion lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantApi.getTenant.mockResolvedValue(pendingTenant);
  });

  it("requires the second confirmation and reports retained data after deletion", async () => {
    const user = userEvent.setup();
    tenantApi.confirmTenantDeletion.mockResolvedValue({
      ...pendingTenant,
      deletedAt: "2026-12-05T06:10:00.000Z",
      purgeEligibleAt: "2027-01-04T06:10:00.000Z",
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderPage();

    await user.click(await screen.findByRole("button", { name: "Confirm deletion" }));
    await waitFor(() => expect(tenantApi.confirmTenantDeletion).toHaveBeenCalledWith("tenant-e2e"));
    expect(await screen.findByText("Deletion confirmed")).toBeInTheDocument();
    expect(screen.getByText(/no automatic purge is configured/i)).toBeInTheDocument();
    expect(screen.getByText("DELETED")).toBeInTheDocument();
  });

  it("does not confirm deletion when the browser confirmation is declined", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(false);

    renderPage();

    await user.click(await screen.findByRole("button", { name: "Confirm deletion" }));
    expect(tenantApi.confirmTenantDeletion).not.toHaveBeenCalled();
  });
});
