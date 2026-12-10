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
  componentPlans: [],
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
});
