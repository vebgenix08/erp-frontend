import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listClasses, listPrograms } from "../../academic-structure/api/academic-structure.api";
import type {
  AcademicClass,
  Program,
} from "../../academic-structure/model/academic-structure.types";
import {
  activateSubjectPlan,
  addAcademicResponsibility,
  addTimetableEntry,
  assignEmployeeCampus,
  assignOfferingTeacher,
  createSubjectPlan,
  createTimetableRevision,
  deactivateTimetableEntry,
  getClassSetupWorkspace,
  listAcademicResponsibilities,
  listCurriculumSubjects,
  listEmployeeCampusAssignments,
  listSubjectCatalogue,
  listSubjectComponents,
  listSubjectPlans,
  generateClassTimetable,
  publishTimetable,
  removeClassSetupSubject,
  saveClassSetupTiming,
  updateClassSetupSubject,
  updateTimetableEntry,
  validateTimetable,
} from "../../academic-planning/api/academic-planning.api";
import type {
  AcademicResponsibility,
  ClassSetupWorkspace,
  CurriculumSubject,
  EmployeeCampusAssignment,
  SubjectCatalogueItem,
  SubjectComponent,
  SubjectPlan,
} from "../../academic-planning/model/academic-planning.types";
import { listActiveTeachingNames, listEmployees } from "../../staff/api/staff.api";
import type { Employee } from "../../staff/model/staff.types";
import {
  generateClassRegistrationNumbers,
  generateSectionRollNumbers,
  listStudents,
  setClassRepresentative,
} from "../../students/api/students.api";
import type { Student } from "../../students/model/student.types";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import type { CampusAcademicUnit } from "../../tenant-settings/model/settings.types";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { academicRouteKey, findByAcademicRouteKey } from "../model/class-setup-route";

const academicYearStart = (value: string) =>
  new Date(`${value.slice(0, 10)}T00:00:00.000Z`).toISOString();

const withRequestLabel = async <T>(label: string, request: Promise<T>): Promise<T> => {
  try {
    return await request;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected response.";
    throw new Error(`${label}: ${message}`);
  }
};

export interface AddClassSubjectInput {
  curriculumSubjectId: string;
  periodsByComponent: Record<string, number>;
}

export interface TimetableLessonInput {
  id?: string;
  dayOfWeek: string;
  periodSlotId: string;
  subjectOfferingId: string;
}

export interface ClassSetupTimingInput {
  name: string;
  applicableDays: string[];
  effectiveFrom: string;
  effectiveUntil?: string;
  slots: Array<{
    label: string;
    startTime: string;
    endTime: string;
    slotType: string;
    applicableDays?: string[];
  }>;
}

export function useClassSetup(canResolveVisitingTeachers = false) {
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const [params, setParams] = useSearchParams();
  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;
  const routeContext = useRef({
    classKey: params.get("class") ?? params.get("classId") ?? "",
    sectionKey: params.get("section") ?? params.get("sectionId") ?? "",
  });
  const [units, setUnits] = useState<CampusAcademicUnit[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [workspace, setWorkspace] = useState<ClassSetupWorkspace | null>(null);
  const [visitingNames, setVisitingNames] = useState<Map<string, string>>(new Map());
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [responsibilities, setResponsibilities] = useState<AcademicResponsibility[]>([]);
  const [curriculumSubjects, setCurriculumSubjects] = useState<CurriculumSubject[]>([]);
  const [catalogue, setCatalogue] = useState<SubjectCatalogueItem[]>([]);
  const [components, setComponents] = useState<SubjectComponent[]>([]);
  const [plans, setPlans] = useState<SubjectPlan[]>([]);
  const [campusAssignments, setCampusAssignments] = useState<EmployeeCampusAssignment[]>([]);
  const [classId, setClassIdState] = useState("");
  const [sectionId, setSectionIdState] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generationIssues, setGenerationIssues] = useState<string[]>([]);
  const classesRef = useRef<AcademicClass[]>([]);
  const workspaceRef = useRef<ClassSetupWorkspace | null>(null);
  const workspaceRequest = useRef(0);
  const [hierarchyRevision, reloadHierarchy] = useState(0);
  const hasWorkspace = !!workspace;
  const [subjectsRequested, setSubjectsRequested] = useState(false);
  const [subjectState, setSubjectState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [subjectAttempt, retrySubjects] = useState(0);
  const requestSubjects = useCallback(() => {
    setSubjectsRequested(true);
    retrySubjects((v) => v + 1);
  }, []);
  useEffect(() => {
    if (
      !subjectsRequested ||
      !classId ||
      !selectedCampus ||
      !selectedAcademicYear ||
      loading ||
      !hasWorkspace
    )
      return;
    let active = true;
    setSubjectState("loading");
    void Promise.all([
      listCurriculumSubjects(),
      listSubjectCatalogue({ status: "ACTIVE" }),
      listSubjectComponents(),
      listSubjectPlans({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        academicLevelId: classId,
      }),
    ])
      .then(([curricula, subjects, components, plans]) => {
        if (!active) return;
        setCurriculumSubjects(curricula);
        setCatalogue(subjects);
        setComponents(components);
        setPlans(plans);
        setSubjectState("ready");
      })
      .catch(() => {
        if (active) setSubjectState("failed");
      });
    return () => {
      active = false;
    };
  }, [
    classId,
    selectedCampus,
    selectedAcademicYear,
    loading,
    subjectsRequested,
    subjectAttempt,
    hasWorkspace,
  ]);

  const selectedClass = classes.find((item) => item.id === classId);
  const selectedProgram = programs.find((item) => item.id === selectedClass?.programId);
  const selectedUnit = units.find((item) => item.id === selectedProgram?.academicUnitId);
  const teachingEmployees = useMemo(
    () => employees.filter((item) => item.status === "ACTIVE" && item.staffCategory === "TEACHING"),
    [employees],
  );
  const employeeNames = useMemo(
    () =>
      new Map([...visitingNames, ...employees.map((item) => [item.id, item.fullName] as const)]),
    [employees, visitingNames],
  );

  const updateUrl = useCallback((nextClassId: string, nextSectionId?: string) => {
    const academicClass = classesRef.current.find((item) => item.id === nextClassId);
    const section = workspaceRef.current?.sections.find((item) => item.id === nextSectionId);
    routeContext.current = {
      classKey: nextClassId,
      sectionKey: section?.id ?? "",
    };
    setParamsRef.current(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("class", academicClass ? academicRouteKey(academicClass) : nextClassId);
        if (section) next.set("section", academicRouteKey(section));
        else next.delete("section");
        next.delete("classId");
        next.delete("sectionId");
        return next;
      },
      { replace: true },
    );
  }, []);

  const loadWorkspace = useCallback(
    async (nextClassId: string, requestedSectionId?: string) => {
      if (!selectedCampus || !selectedAcademicYear || !nextClassId) return;
      const requestId = ++workspaceRequest.current;
      setClassIdState(nextClassId);
      setSubjectState("idle");
      setCurriculumSubjects([]);
      setCatalogue([]);
      setComponents([]);
      setPlans([]);
      setWorkspace(null);
      workspaceRef.current = null;
      setLoading(true);
      setError(null);
      try {
        const [
          nextWorkspace,
          nextEmployees,
          nextStudents,
          nextResponsibilities,
          nextCampusAssignments,
        ] = await Promise.all([
          withRequestLabel(
            "Class and timetable data",
            getClassSetupWorkspace({
              campusId: selectedCampus.id,
              academicYearId: selectedAcademicYear.id,
              classId: nextClassId,
            }),
          ),
          withRequestLabel(
            "Staff directory",
            listEmployees({ campusId: selectedCampus.id, status: "ACTIVE" }),
          ),
          withRequestLabel(
            "Class student list",
            listStudents({
              campusId: selectedCampus.id,
              academicYearId: selectedAcademicYear.id,
              classId: nextClassId,
              status: "ACTIVE",
            }),
          ),
          withRequestLabel(
            "Class leadership assignments",
            listAcademicResponsibilities({
              campusId: selectedCampus.id,
              academicYearId: selectedAcademicYear.id,
              academicLevelId: nextClassId,
              status: "ACTIVE",
            }),
          ),
          withRequestLabel(
            "Staff campus assignments",
            listEmployeeCampusAssignments({ campusId: selectedCampus.id, status: "ACTIVE" }),
          ),
        ]);
        if (requestId !== workspaceRequest.current) return;
        // An existing assignment can be shared by another HR campus. Resolve
        // display names separately so this never expands the assignable roster.
        const localIds = new Set(nextEmployees.map((employee) => employee.id));
        const teachingIds = new Set(
          nextCampusAssignments
            .filter(
              (assignment) =>
                assignment.campusId === selectedCampus.id &&
                assignment.status === "ACTIVE" &&
                assignment.availableForTeaching,
            )
            .map((assignment) => assignment.employeeId),
        );
        const visitingIds = new Set(
          [...nextWorkspace.assignments, ...nextResponsibilities]
            .filter((assignment) => assignment.status === "ACTIVE")
            .map((assignment) => assignment.employeeId)
            .filter((id) => teachingIds.has(id) && !localIds.has(id)),
        );
        const names =
          canResolveVisitingTeachers && visitingIds.size
            ? await listActiveTeachingNames().catch(() => [])
            : [];
        if (requestId !== workspaceRequest.current) return;
        setVisitingNames(
          new Map(
            names
              .filter((teacher) => visitingIds.has(teacher.id))
              .map((teacher) => [teacher.id, teacher.fullName]),
          ),
        );
        workspaceRef.current = nextWorkspace;
        setWorkspace(nextWorkspace);
        setEmployees(nextEmployees);
        setStudents(nextStudents);
        setResponsibilities(nextResponsibilities);
        setCampusAssignments(nextCampusAssignments);
        const validSection =
          findByAcademicRouteKey(nextWorkspace.sections, requestedSectionId)?.id ??
          nextWorkspace.sections[0]?.id ??
          "";
        setSectionIdState(validSection);
        updateUrl(nextClassId, validSection);
      } catch (value) {
        if (requestId === workspaceRequest.current)
          setError(value instanceof Error ? value.message : "Unable to load Class Setup");
      } finally {
        if (requestId === workspaceRequest.current) setLoading(false);
      }
    },
    [selectedAcademicYear, selectedCampus, updateUrl, canResolveVisitingTeachers],
  );

  useEffect(() => {
    if (!selectedCampus || !selectedAcademicYear) return;
    let active = true;
    setWorkspace(null);
    workspaceRef.current = null;
    setClassIdState("");
    setError(null);
    setClasses([]);
    setSubjectState("idle");
    setLoading(true);
    Promise.all([
      listCampusAcademicUnits(selectedCampus.id),
      listPrograms(selectedCampus.id),
      listClasses(selectedCampus.id),
    ])
      .then(async ([nextUnits, nextPrograms, nextClasses]) => {
        if (!active) return;
        setUnits(nextUnits.filter((item) => item.status === "ACTIVE"));
        setPrograms(nextPrograms.filter((item) => item.status === "ACTIVE"));
        const activeClasses = nextClasses.filter((item) => item.status === "ACTIVE");
        classesRef.current = activeClasses;
        setClasses(activeClasses);
        const requested = routeContext.current.classKey;
        const initialClass = findByAcademicRouteKey(activeClasses, requested) ?? activeClasses[0];
        if (initialClass)
          await loadWorkspace(initialClass.id, routeContext.current.sectionKey || undefined);
        else setLoading(false);
      })
      .catch((value) => {
        if (active) {
          setError(value instanceof Error ? value.message : "Unable to load academic hierarchy");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      // A late workspace response must never replace the URL after navigation.
      workspaceRequest.current += 1;
    };
  }, [loadWorkspace, selectedAcademicYear, selectedCampus, hierarchyRevision]);

  const refresh = useCallback(async () => {
    if (classId) await loadWorkspace(classId, sectionId);
    else reloadHierarchy((v) => v + 1);
  }, [classId, loadWorkspace, sectionId]);

  const execute = useCallback(async (work: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      setNotice(message);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save Class Setup changes");
      throw value;
    } finally {
      setBusy(false);
    }
  }, []);

  const selectClass = useCallback(
    async (nextClassId: string) => {
      setGenerationIssues([]);
      updateUrl(nextClassId);
      await loadWorkspace(nextClassId);
    },
    [loadWorkspace, updateUrl],
  );

  const selectSection = useCallback(
    (nextSectionId: string) => {
      setSectionIdState(nextSectionId);
      if (classId) updateUrl(classId, nextSectionId);
    },
    [classId, updateUrl],
  );

  const assignSectionResponsibility = useCallback(
    async (targetSectionId: string, employeeId: string, responsibilityType: "CLASS_TEACHER") => {
      if (!selectedCampus || !selectedAcademicYear || !selectedClass || !employeeId) return;
      await execute(async () => {
        await addAcademicResponsibility({
          employeeId,
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          responsibilityType,
          ...(selectedUnit ? { academicUnitId: selectedUnit.id } : {}),
          programId: selectedClass.programId,
          academicLevelId: selectedClass.id,
          sectionId: targetSectionId,
          effectiveFrom: academicYearStart(selectedAcademicYear.startDate),
          replaceExisting: true,
        });
        await refresh();
      }, "Class teacher assignment saved.");
    },
    [execute, refresh, selectedAcademicYear, selectedCampus, selectedClass, selectedUnit],
  );

  const assignClassRepresentative = useCallback(
    async (targetSectionId: string, studentId: string) => {
      if (!selectedCampus || !selectedAcademicYear || !classId || !studentId) return;
      await execute(async () => {
        await setClassRepresentative({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          classId,
          sectionId: targetSectionId,
          studentId,
        });
        await refresh();
      }, "Class representative saved.");
    },
    [classId, execute, refresh, selectedAcademicYear, selectedCampus],
  );

  const assignSectionSubjectTeacher = useCallback(
    async (offeringId: string, employeeId: string) => {
      if (!selectedCampus || !selectedAcademicYear || !employeeId) return;
      const offering = workspace?.offerings.find((item) => item.id === offeringId);
      if (!offering) throw new Error("The selected section subject is not available.");
      await execute(async () => {
        const hasCampusAccess = campusAssignments.some(
          (item) =>
            item.employeeId === employeeId &&
            item.campusId === selectedCampus.id &&
            item.availableForTeaching &&
            item.status === "ACTIVE",
        );
        if (!hasCampusAccess) {
          await assignEmployeeCampus({
            employeeId,
            campusId: selectedCampus.id,
            assignmentType: "TEACHING",
            availableForTeaching: true,
            effectiveFrom: academicYearStart(selectedAcademicYear.startDate),
          });
        }
        await assignOfferingTeacher({
          subjectOfferingId: offeringId,
          employeeId,
          assignmentRole: "PRIMARY",
          workloadSharePercentage: 100,
          effectiveFrom: academicYearStart(selectedAcademicYear.startDate),
          replaceExistingPrimary: true,
        });
        await refresh();
      }, "Section subject teacher assignment saved.");
    },
    [campusAssignments, execute, refresh, selectedAcademicYear, selectedCampus, workspace],
  );

  const availableCurriculumSubjects = useMemo(() => {
    const planned = new Set(
      plans.filter((item) => item.status !== "CLOSED").map((item) => item.curriculumSubjectId),
    );
    return curriculumSubjects.filter(
      (item) =>
        item.academicLevelId === classId && item.status === "ACTIVE" && !planned.has(item.id),
    );
  }, [classId, curriculumSubjects, plans]);

  const addClassSubject = useCallback(
    async (input: AddClassSubjectInput) => {
      if (!selectedCampus || !selectedAcademicYear) return;
      const curriculum = curriculumSubjects.find((item) => item.id === input.curriculumSubjectId);
      if (!curriculum || curriculum.academicLevelId !== classId)
        throw new Error("Select a curriculum subject for this class.");
      const selectedComponents = components.filter(
        (item) => item.curriculumSubjectId === curriculum.id && item.status === "ACTIVE",
      );
      if (!selectedComponents.length)
        throw new Error("This subject has no active teaching component.");
      await execute(async () => {
        const plan = await createSubjectPlan({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          academicUnitId: curriculum.academicUnitId,
          curriculumId: curriculum.curriculumId,
          programId: curriculum.programId,
          academicLevelId: curriculum.academicLevelId,
          curriculumSubjectId: curriculum.id,
          appliesToAllSections: true,
          componentPlans: selectedComponents.map((item) => ({
            subjectComponentId: item.id,
            plannedPeriodsPerWeek:
              input.periodsByComponent[item.id] ?? item.baselinePeriodsPerWeek ?? 1,
            preferredSessionLength: item.preferredSessionLength || 1,
            isOverride: false,
          })),
        });
        await activateSubjectPlan(plan.id);
        await refresh();
      }, "Class subject added for every active section.");
    },
    [
      classId,
      components,
      curriculumSubjects,
      execute,
      refresh,
      selectedAcademicYear,
      selectedCampus,
    ],
  );

  const prepareMissingSectionSubjects = useCallback(
    async (targetSectionId: string) => {
      if (!workspace || !targetSectionId) return;
      const missingPlanIds = plans
        .filter(
          (plan) =>
            plan.status === "ACTIVE" &&
            plan.appliesToAllSections &&
            !workspace.offerings.some(
              (offering) =>
                offering.subjectPlanId === plan.id &&
                offering.sectionId === targetSectionId &&
                offering.status === "ACTIVE",
            ),
        )
        .map((plan) => plan.id);
      if (!missingPlanIds.length) return;

      await execute(async () => {
        for (const planId of missingPlanIds) await activateSubjectPlan(planId);
        await refresh();
      }, "The selected section is now set up with its class subjects.");
    },
    [execute, plans, refresh, workspace],
  );

  const updateClassSubject = useCallback(
    async (subjectPlanId: string, periodsByComponent: Record<string, number>) => {
      if (!selectedCampus || !selectedAcademicYear || !classId) return;
      const plan = plans.find((item) => item.id === subjectPlanId);
      if (!plan) throw new Error("The class subject plan is unavailable.");
      await execute(async () => {
        const next = await updateClassSetupSubject({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          classId,
          subjectPlanId,
          componentPlans: plan.componentPlans.map((item) => ({
            subjectComponentId: item.subjectComponentId,
            plannedPeriodsPerWeek:
              periodsByComponent[item.subjectComponentId] ?? item.plannedPeriodsPerWeek,
          })),
        });
        setWorkspace(next);
        const refreshedPlans = await listSubjectPlans({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          academicLevelId: classId,
        });
        setPlans(refreshedPlans);
      }, "Class subject allocation updated. Validate the timetable before publishing.");
    },
    [classId, execute, plans, selectedAcademicYear, selectedCampus],
  );

  const removeClassSubject = useCallback(
    async (subjectPlanId: string, reason: string) => {
      if (!selectedCampus || !selectedAcademicYear || !classId) return;
      await execute(async () => {
        const next = await removeClassSetupSubject({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          classId,
          subjectPlanId,
          reason,
        });
        setWorkspace(next);
        setPlans((items) =>
          items.map((item) => (item.id === subjectPlanId ? { ...item, status: "CLOSED" } : item)),
        );
      }, "Class subject removed from the current academic-year plan.");
    },
    [classId, execute, selectedAcademicYear, selectedCampus],
  );

  const saveTiming = useCallback(
    async (input: ClassSetupTimingInput) => {
      if (!selectedCampus || !selectedAcademicYear || !classId) return;
      await execute(async () => {
        const next = await saveClassSetupTiming({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          classId,
          ...input,
        });
        setWorkspace(next);
        setGenerationIssues([]);
      }, "Working-day timings saved. Generate and validate the new timetable draft.");
    },
    [classId, execute, selectedAcademicYear, selectedCampus],
  );

  const generateDraft = useCallback(async () => {
    if (!selectedCampus || !selectedAcademicYear || !classId) return;
    await execute(async () => {
      const result = await generateClassTimetable({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        classId,
      });
      setWorkspace(result);
      setGenerationIssues(result.generation.issues);
      if (!result.generation.success)
        throw new Error(result.generation.issues.join(" ") || "Timetable draft is incomplete.");
    }, "Class timetable draft generated across all sections.");
  }, [classId, execute, selectedAcademicYear, selectedCampus]);

  const saveLesson = useCallback(
    async (input: TimetableLessonInput) => {
      const version = workspace?.currentVersion;
      const offering = workspace?.offerings.find((item) => item.id === input.subjectOfferingId);
      const assignment = workspace?.assignments.find(
        (item) =>
          item.subjectOfferingId === input.subjectOfferingId &&
          item.assignmentRole === "PRIMARY" &&
          item.status === "ACTIVE",
      );
      if (!version || version.status !== "DRAFT")
        throw new Error("Create a draft timetable before editing lessons.");
      if (!offering || !assignment)
        throw new Error("Assign a primary teacher before placing this subject.");
      await execute(
        async () => {
          const payload = {
            timetableVersionId: version.id,
            dayOfWeek: input.dayOfWeek,
            periodSlotIds: [input.periodSlotId],
            subjectOfferingId: input.subjectOfferingId,
            teachingAssignmentIds: [assignment.id],
            entryType: "REGULAR",
          };
          if (input.id) await updateTimetableEntry(input.id, payload);
          else await addTimetableEntry(payload);
          await refresh();
        },
        input.id ? "Timetable lesson updated." : "Timetable lesson added.",
      );
    },
    [execute, refresh, workspace],
  );

  const removeLesson = useCallback(
    async (id: string) => {
      await execute(async () => {
        await deactivateTimetableEntry(id);
        await refresh();
      }, "Timetable lesson removed.");
    },
    [execute, refresh],
  );

  const publish = useCallback(async () => {
    const version = workspace?.currentVersion;
    if (!version || version.status !== "DRAFT") return;
    await execute(async () => {
      const validation = await validateTimetable(version.id);
      if (validation.run.status !== "PASSED" || validation.run.hardConflictCount > 0) {
        throw new Error(
          validation.conflicts.map((item) => item.message).join(" ") ||
            "Resolve timetable conflicts before publishing.",
        );
      }
      await publishTimetable(version.id, validation.run.id);
      await refresh();
    }, "Timetable published successfully.");
  }, [execute, refresh, workspace]);

  const revise = useCallback(async () => {
    const version = workspace?.currentVersion;
    if (!version || version.status !== "PUBLISHED") return;
    await execute(async () => {
      await createTimetableRevision(version.id);
      await refresh();
    }, "Editable timetable revision created.");
  }, [execute, refresh, workspace]);

  const generateRegistrationNumbers = useCallback(async () => {
    if (!selectedCampus || !selectedAcademicYear || !classId) return;
    await execute(async () => {
      const result = await generateClassRegistrationNumbers({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        classId,
        clientRequestId: crypto.randomUUID(),
      });
      setStudents(result.students);
    }, "Class registration numbers are up to date.");
  }, [classId, execute, selectedAcademicYear, selectedCampus]);

  const generateRollNumbers = useCallback(
    async (regenerate: boolean) => {
      if (!selectedCampus || !selectedAcademicYear || !classId || !sectionId) return;
      await execute(
        async () => {
          const result = await generateSectionRollNumbers({
            campusId: selectedCampus.id,
            academicYearId: selectedAcademicYear.id,
            classId,
            sectionId,
            regenerate,
            clientRequestId: crypto.randomUUID(),
          });
          setStudents((current) => [
            ...current.filter((item) => item.enrollment.sectionId !== sectionId),
            ...result.students,
          ]);
        },
        regenerate
          ? "Section roll numbers regenerated."
          : "Missing section roll numbers generated.",
      );
    },
    [classId, execute, sectionId, selectedAcademicYear, selectedCampus],
  );

  return {
    selectedCampus,
    selectedAcademicYear,
    units,
    programs,
    classes,
    workspace,
    employees,
    teachingEmployees,
    employeeNames,
    students,
    responsibilities,
    curriculumSubjects,
    catalogue,
    components,
    plans,
    availableCurriculumSubjects,
    subjectState,
    requestSubjects,
    selectedClass,
    selectedProgram,
    selectedUnit,
    classId,
    sectionId,
    loading,
    busy,
    error,
    notice,
    generationIssues,
    selectClass,
    selectSection,
    assignSectionResponsibility,
    assignClassRepresentative,
    assignSectionSubjectTeacher,
    addClassSubject,
    prepareMissingSectionSubjects,
    updateClassSubject,
    removeClassSubject,
    saveTiming,
    generateDraft,
    saveLesson,
    removeLesson,
    publish,
    revise,
    generateRegistrationNumbers,
    generateRollNumbers,
    refresh,
  };
}
