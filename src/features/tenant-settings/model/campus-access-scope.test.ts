import { describe, expect, it } from "vitest";
import type { SessionUserSnapshot } from "../../session/model/session.types";
import type { Campus } from "./settings.types";
import { campusesVisibleToUser } from "./campus-access-scope";

const campuses = [
  { id: "campus-a", name: "Campus A" },
  { id: "campus-b", name: "Campus B" },
  { id: "campus-c", name: "Campus C" },
] as Campus[];

function user(
  role: string,
  scopes: SessionUserSnapshot["scopes"],
  roles: SessionUserSnapshot["roles"] = [],
) {
  return { role, scopes, roles } as SessionUserSnapshot;
}

describe("campusesVisibleToUser", () => {
  it("limits a campus-scoped role to its assigned campuses", () => {
    expect(
      campusesVisibleToUser(
        campuses,
        user("EXAM_COORDINATOR", [
          {
            assignmentId: "assignment-1",
            roleId: "role-exam-coordinator",
            roleCode: "EXAM_COORDINATOR",
            scope: { scopeType: "CAMPUS", campusIds: ["campus-b"] },
          },
        ]),
      ),
    ).toEqual([campuses[1]]);
  });

  it("shows all campuses for tenant-wide role or tenant scope", () => {
    const campusAdmin = user("TENANT_ADMIN", [], [{ code: "TENANT_ADMIN", name: "Tenant Admin" }]);
    const tenantScope = user("PRINCIPAL", [
      {
        assignmentId: "assignment-2",
        roleId: "role-principal",
        roleCode: "PRINCIPAL",
        scope: { scopeType: "TENANT" },
      },
    ]);

    expect(campusesVisibleToUser(campuses, campusAdmin)).toEqual(campuses);
    expect(campusesVisibleToUser(campuses, tenantScope)).toEqual(campuses);
  });

  it("does not inherit broader scopes from a different assigned role", () => {
    const multiRoleUser = user(
      "EXAM_COORDINATOR",
      [
        {
          assignmentId: "assignment-exam",
          roleId: "role-exam-coordinator",
          roleCode: "EXAM_COORDINATOR",
          scope: { scopeType: "CAMPUS", campusIds: ["campus-b"] },
        },
        {
          assignmentId: "assignment-admin",
          roleId: "role-tenant-admin",
          roleCode: "TENANT_ADMIN",
          scope: { scopeType: "TENANT" },
        },
      ],
      [{ code: "TENANT_ADMIN", name: "Tenant Admin" }],
    );

    expect(campusesVisibleToUser(campuses, multiRoleUser)).toEqual([campuses[1]]);
  });

  it("uses the workspace role scope when a user has several assigned roles", () => {
    const multiRoleUser = user("TEACHER", [
      {
        assignmentId: "assignment-teacher",
        roleId: "role-teacher",
        roleCode: "TEACHER",
        scope: { scopeType: "CAMPUS", campusIds: ["campus-a", "campus-c"] },
      },
      {
        assignmentId: "assignment-librarian",
        roleId: "role-librarian",
        roleCode: "LIBRARIAN",
        scope: { scopeType: "CAMPUS", campusIds: ["campus-b"] },
      },
    ]);

    expect(campusesVisibleToUser(campuses, multiRoleUser, ["LIBRARIAN"])).toEqual([campuses[1]]);
  });

  it("shows no campuses when a non-admin has no campus scope", () => {
    expect(campusesVisibleToUser(campuses, user("EXAM_COORDINATOR", []))).toEqual([]);
    expect(campusesVisibleToUser(campuses, null)).toEqual([]);
  });
});

it("includes both teaching assignments while excluding unrelated campus grants", () => {
  const userWithTwoRoles = user("CLASS_TEACHER", [
    {
      assignmentId: "class",
      roleId: "ct",
      roleCode: "CLASS_TEACHER",
      scope: { scopeType: "SECTION", sectionIds: ["sec"] },
    },
    {
      assignmentId: "teach",
      roleId: "t",
      roleCode: "TEACHER",
      scope: { scopeType: "CAMPUS", campusIds: ["campus-a", "campus-c"] },
    },
    {
      assignmentId: "other",
      roleId: "a",
      roleCode: "ACCOUNTANT",
      scope: { scopeType: "CAMPUS", campusIds: ["campus-b"] },
    },
  ]);
  expect(campusesVisibleToUser(campuses, userWithTwoRoles, ["CLASS_TEACHER", "TEACHER"])).toEqual([
    campuses[0],
    campuses[2],
  ]);
});
