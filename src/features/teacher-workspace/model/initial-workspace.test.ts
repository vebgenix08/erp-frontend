import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionPayload } from "../../session/model/session.types";
import { startTeacherDashboard, loadTeacherDashboard } from "./initial-workspace";
const fetchWorkload = vi.hoisted(() => vi.fn());
vi.mock("../../teacher-workload/api/teacher-workload.api", () => ({
  getTeacherWorkloadWorkspace: fetchWorkload,
}));
const session = () => ({ tenant: { tenantId: "campus-group" } }) as SessionPayload;
const year = (id: string) => ({ academicYear: { id } });

describe("Teacher login hand-off", () => {
  beforeEach(() => {
    fetchWorkload.mockReset();
    localStorage.removeItem("erp:selected-academic-year:campus-group");
  });
  it("shares the first request only with the same session and year", async () => {
    const user = session();
    fetchWorkload.mockResolvedValueOnce(year("current")).mockResolvedValueOnce(year("other"));
    startTeacherDashboard(user);
    startTeacherDashboard(user);
    expect(await loadTeacherDashboard(session(), "other", false)).toEqual(year("other"));
    expect(await loadTeacherDashboard(user, "current", false)).toEqual(year("current"));
    expect(fetchWorkload).toHaveBeenCalledTimes(2);
  });
  it("refetches when the stored year is stale", async () => {
    const user = session();
    localStorage.setItem("erp:selected-academic-year:campus-group", "previous");
    fetchWorkload.mockResolvedValueOnce(year("previous")).mockResolvedValueOnce(year("current"));
    startTeacherDashboard(user);
    expect(await loadTeacherDashboard(user, "current", false)).toEqual(year("current"));
    expect(fetchWorkload).toHaveBeenCalledTimes(2);
  });
  it("never reuses a failed or manually refreshed request", async () => {
    const user = session();
    fetchWorkload
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(year("current"));
    startTeacherDashboard(user);
    expect(await loadTeacherDashboard(user, "current", true)).toEqual(year("current"));
    expect(fetchWorkload).toHaveBeenLastCalledWith(
      expect.objectContaining({ academicYearId: "current" }),
      { refresh: true },
    );
  });
});
