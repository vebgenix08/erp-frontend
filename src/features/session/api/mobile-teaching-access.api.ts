import { graphqlClient } from "../../../shared/api/graphql-client";
import { appDateInput } from "../../../shared/lib/date-format";

interface MobileTeachingAccessWorkspace {
  assignments: Array<{ id: string }>;
}

export async function getMobileTeachingAccess(): Promise<boolean> {
  const weekStartDate = `${appDateInput()}T00:00:00.000Z`;
  const input = { viewMode: "PUBLISHED" as const, weekStartDate };

  try {
    const result = await graphqlClient<
      { teacherWorkloadWorkspace: MobileTeachingAccessWorkspace },
      { input: typeof input }
    >(
      `query MobileTeachingAccess($input:TeacherWorkloadWorkspaceInput!){teacherWorkloadWorkspace(input:$input){assignments{id}}}`,
      { input },
      undefined,
      {
        cacheKey: `mobile-teaching-access:${weekStartDate}`,
        cacheTimeMs: 5 * 60_000,
        timeoutMs: 10_000,
      },
    );
    return result.teacherWorkloadWorkspace.assignments.length > 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/active teacher|not linked to an active teaching employee/i.test(message)) return false;
    throw error;
  }
}
