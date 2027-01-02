import type { SessionPayload } from "../../session/model/session.types";
import { getTeacherWorkloadWorkspace } from "../../teacher-workload/api/teacher-workload.api";
import { appDateInput } from "../../../shared/lib/date-format";

const requests = new WeakMap<
  SessionPayload,
  { started: number; request: ReturnType<typeof getTeacherWorkloadWorkspace> }
>();

export function startTeacherDashboard(session: SessionPayload) {
  const tenant = session.selectedTenant?.tenantId ?? session.tenant?.tenantId;
  if (!tenant || requests.has(session)) return;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem("erp:selected-academic-year:" + tenant);
  } catch {
    // Use the server-selected year when browser storage is unavailable.
  }
  const request = getTeacherWorkloadWorkspace({
    ...(saved ? { academicYearId: saved } : {}),
    viewMode: "PUBLISHED",
    weekStartDate: appDateInput() + "T00:00:00.000Z",
  });
  requests.set(session, { started: Date.now(), request });
  void request.catch(() => requests.delete(session));
}

export async function loadTeacherDashboard(
  session: SessionPayload | null,
  year: string | undefined,
  refresh: boolean,
) {
  const pending = session && requests.get(session);
  if (session && pending) requests.delete(session);
  if (!refresh && pending && Date.now() - pending.started < 15000) {
    const initial = await pending.request.catch(() => null);
    // The saved year may have been removed or the backend default may differ.
    if (initial && (!year || initial.academicYear.id === year)) return initial;
  }
  return getTeacherWorkloadWorkspace(
    {
      ...(year ? { academicYearId: year } : {}),
      viewMode: "PUBLISHED",
      weekStartDate: appDateInput() + "T00:00:00.000Z",
    },
    { refresh },
  );
}
