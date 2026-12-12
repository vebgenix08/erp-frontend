import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ClassSetupWorkspace,
  SubjectPlan,
} from "../../academic-planning/model/academic-planning.types";
import { SubjectTeacherMatrix } from "./subject-teacher-matrix";

const section: ClassSetupWorkspace["sections"][number] = {
  id: "section-b",
  name: "Section B",
  classId: "class-1",
  status: "ACTIVE",
};
const plan: SubjectPlan = {
  id: "plan-english",
  campusId: "campus-1",
  academicYearId: "year-1",
  academicUnitId: "unit-1",
  curriculumId: "curriculum-1",
  programId: "program-1",
  academicLevelId: "class-1",
  curriculumSubjectId: "subject-english",
  appliesToAllSections: true,
  componentPlans: [
    {
      subjectComponentId: "component-english",
      plannedPeriodsPerWeek: 6,
      preferredSessionLength: 1,
      isOverride: false,
    },
  ],
  status: "ACTIVE",
};

const workspace = (includeOffering: boolean): ClassSetupWorkspace => ({
  academicClass: { id: "class-1", name: "Class 1", programId: "program-1", status: "ACTIVE" },
  sections: [section],
  subjects: [
    {
      subjectPlanId: plan.id,
      curriculumSubjectId: plan.curriculumSubjectId,
      subjectName: "English",
      subjectCategory: "CORE",
      isMandatory: true,
      periodsPerWeek: 6,
      offeringCount: includeOffering ? 1 : 0,
      sectionCount: 1,
      primaryTeacherIds: [],
      components: [
        {
          subjectComponentId: "component-english",
          componentType: "THEORY",
          periodsPerWeek: 6,
          offeringCount: includeOffering ? 1 : 0,
          sectionCount: 1,
          primaryTeacherIds: [],
          status: "NEEDS_SETUP",
        },
      ],
      status: "NEEDS_SETUP",
    },
  ],
  periodSets: [],
  versions: [],
  entries: [],
  slots: [],
  offerings: includeOffering
    ? [
        {
          id: "offering-english-b",
          campusId: "campus-1",
          academicYearId: "year-1",
          subjectPlanId: plan.id,
          curriculumSubjectId: plan.curriculumSubjectId,
          subjectComponentId: "component-english",
          subjectName: "English",
          targetType: "SECTION",
          sectionId: section.id,
          requiredPeriodsPerWeek: 6,
          preferredSessionLength: 1,
          readinessStatus: "INCOMPLETE",
          status: "ACTIVE",
        },
      ]
    : [],
  assignments: [],
});

describe("section subject setup recovery", () => {
  afterEach(cleanup);

  it("offers to set up class subjects when the selected section has no offerings", async () => {
    const user = userEvent.setup();
    const onPrepareMissingSubjects = vi.fn().mockResolvedValue(undefined);

    render(
      <SubjectTeacherMatrix
        workspace={workspace(false)}
        plans={[plan]}
        components={[]}
        sectionId={section.id}
        employees={[]}
        employeeNames={new Map()}
        busy={false}
        needsQualification={() => false}
        onAssign={vi.fn()}
        onPrepareMissingSubjects={onPrepareMissingSubjects}
        onUpdateSubject={vi.fn()}
        onRemoveSubject={vi.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "1 class subject is not set up for this section.",
    );
    await user.click(screen.getByRole("button", { name: "Set up missing subjects (1)" }));
    expect(onPrepareMissingSubjects).toHaveBeenCalledWith(section.id);
  });

  it("hides the recovery action after the section offering exists", () => {
    render(
      <SubjectTeacherMatrix
        workspace={workspace(true)}
        plans={[plan]}
        components={[]}
        sectionId={section.id}
        employees={[]}
        employeeNames={new Map()}
        busy={false}
        needsQualification={() => false}
        onAssign={vi.fn()}
        onPrepareMissingSubjects={vi.fn()}
        onUpdateSubject={vi.fn()}
        onRemoveSubject={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /Set up missing subjects/ })).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("assigns a teacher to the selected theory or lab offering separately", async () => {
    const user = userEvent.setup();
    const onAssign = vi.fn().mockResolvedValue(undefined);
    const physicsPlan: SubjectPlan = {
      ...plan,
      id: "plan-physics",
      curriculumSubjectId: "subject-physics",
      componentPlans: [
        {
          subjectComponentId: "component-theory",
          plannedPeriodsPerWeek: 4,
          preferredSessionLength: 1,
          isOverride: false,
        },
        {
          subjectComponentId: "component-lab",
          plannedPeriodsPerWeek: 2,
          preferredSessionLength: 1,
          isOverride: false,
        },
      ],
    };
    const physicsWorkspace: ClassSetupWorkspace = {
      ...workspace(true),
      subjects: [
        {
          ...workspace(true).subjects[0]!,
          subjectPlanId: physicsPlan.id,
          curriculumSubjectId: physicsPlan.curriculumSubjectId,
          subjectName: "Physics",
          periodsPerWeek: 6,
          offeringCount: 1,
          components: [
            {
              subjectComponentId: "component-theory",
              componentType: "THEORY",
              periodsPerWeek: 4,
              offeringCount: 1,
              sectionCount: 1,
              primaryTeacherIds: ["teacher-theory"],
              status: "READY",
            },
            {
              subjectComponentId: "component-lab",
              componentType: "LAB",
              periodsPerWeek: 2,
              offeringCount: 1,
              sectionCount: 1,
              primaryTeacherIds: ["teacher-lab"],
              status: "READY",
            },
          ],
          status: "READY",
        },
      ],
      offerings: [
        {
          ...workspace(true).offerings[0]!,
          id: "offering-physics-theory",
          subjectPlanId: physicsPlan.id,
          curriculumSubjectId: physicsPlan.curriculumSubjectId,
          subjectComponentId: "component-theory",
          subjectName: "Physics",
          requiredPeriodsPerWeek: 4,
        },
        {
          ...workspace(true).offerings[0]!,
          id: "offering-physics-lab",
          subjectPlanId: physicsPlan.id,
          curriculumSubjectId: physicsPlan.curriculumSubjectId,
          subjectComponentId: "component-lab",
          subjectName: "Physics",
          requiredPeriodsPerWeek: 2,
        },
      ],
      assignments: [
        {
          id: "assignment-theory",
          subjectOfferingId: "offering-physics-theory",
          employeeId: "teacher-theory",
          assignmentRole: "PRIMARY",
          eligibilityStatus: "ELIGIBLE",
          status: "ACTIVE",
        },
        {
          id: "assignment-lab",
          subjectOfferingId: "offering-physics-lab",
          employeeId: "teacher-lab",
          assignmentRole: "PRIMARY",
          eligibilityStatus: "ELIGIBLE",
          status: "ACTIVE",
        },
      ],
    };

    render(
      <SubjectTeacherMatrix
        workspace={physicsWorkspace}
        plans={[physicsPlan]}
        components={[
          {
            id: "component-theory",
            curriculumSubjectId: physicsPlan.curriculumSubjectId,
            componentType: "THEORY",
            workloadMultiplier: 1,
            preferredSessionLength: 1,
            requiresConsecutivePeriods: false,
            status: "ACTIVE",
          },
          {
            id: "component-lab",
            curriculumSubjectId: physicsPlan.curriculumSubjectId,
            componentType: "LAB",
            workloadMultiplier: 1,
            preferredSessionLength: 1,
            requiresConsecutivePeriods: false,
            status: "ACTIVE",
          },
        ]}
        sectionId={section.id}
        employees={[
          { id: "teacher-theory", fullName: "Theory Teacher" },
          { id: "teacher-lab", fullName: "Lab Teacher" },
          { id: "teacher-new", fullName: "New Lab Teacher" },
        ].map((item) => ({
          employeeCode: item.id,
          email: "qa@example.com",
          phone: "9000000000",
          staffCategory: "TEACHING",
          staffType: "TEACHER",
          employmentType: "FULL_TIME",
          primaryCampusId: "campus-1",
          campusIds: ["campus-1"],
          joiningDate: "2026-06-01",
          status: "ACTIVE",
          loginStatus: "NONE",
          inviteAttempts: 0,
          createdAt: "2026-06-01",
          updatedAt: "2026-06-01",
          ...item,
        }))}
        employeeNames={new Map()}
        busy={false}
        needsQualification={() => false}
        onAssign={onAssign}
        onPrepareMissingSubjects={vi.fn()}
        onUpdateSubject={vi.fn()}
        onRemoveSubject={vi.fn()}
      />,
    );

    const labTeacher = screen.getByRole("combobox", {
      name: "Physics LAB teacher for Section B",
    });
    expect(labTeacher).toHaveValue("teacher-lab");
    await user.selectOptions(labTeacher, "teacher-new");
    await user.click(screen.getByRole("button", { name: "Confirm assignment" }));
    expect(onAssign).toHaveBeenCalledWith("offering-physics-lab", "teacher-new", undefined);
  });
});
