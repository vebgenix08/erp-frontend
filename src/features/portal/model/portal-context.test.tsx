import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { usePortalContext } from "./use-portal-context";
import { PortalContextProvider } from "./portal-context";
import type { MyPortalContext } from "./portal.types";

vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));

const portalContext: MyPortalContext = {
  accountType: "PARENT",
  displayName: "Meera Rao",
  loginId: "TBL-P12345",
  email: "meera@example.test",
  students: [
    {
      studentId: "student-a",
      registrationNumber: "REG-A",
      fullName: "Aarav Rao",
      timetable: [],
      examinations: [],
      results: [],
      learningResources: [],
      notices: [],
      className: "Grade 4",
      sectionName: "B",
      campusName: "North Campus",
      academicYear: "2026–27",
      attendance: {
        held: 1,
        attended: 1,
        absent: 0,
        percentage: 100,
        bySubject: [],
        recentSessions: [],
      },
    },
    {
      studentId: "student-b",
      registrationNumber: "REG-B",
      fullName: "Anika Rao",
      timetable: [],
      examinations: [],
      results: [],
      learningResources: [],
      notices: [],
      className: "Grade 2",
      sectionName: "A",
      campusName: "North Campus",
      academicYear: "2026–27",
      attendance: {
        held: 0,
        attended: 0,
        absent: 0,
        percentage: null,
        bySubject: [],
        recentSessions: [],
      },
    },
  ],
};

function PortalContextProbe() {
  const { selectedStudent, availableStudents, displayName, loading, error, selectStudent } =
    usePortalContext();
  return (
    <div>
      <span>{loading ? "Loading" : selectedStudent?.fullName}</span>
      <span>{displayName}</span>
      <span>{availableStudents.length}</span>
      <span>{error}</span>
      <button onClick={() => selectStudent("student-b")}>Select second student</button>
      <button onClick={() => selectStudent("unlinked-student")}>Select unlinked student</button>
    </div>
  );
}

describe("PortalContextProvider", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads only the server-linked parent students and switches within that list", async () => {
    vi.mocked(graphqlClient).mockResolvedValue({ myPortalContext: portalContext });
    render(
      <PortalContextProvider role="PARENT">
        <PortalContextProbe />
      </PortalContextProvider>,
    );

    expect(screen.getByText("Loading")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Aarav Rao")).toBeTruthy());
    expect(screen.getByText("Meera Rao")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Select second student" }));
    expect(screen.getByText("Anika Rao")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Select unlinked student" }));
    expect(screen.getByText("Anika Rao")).toBeTruthy();
  });

  it("rejects a portal role mismatch instead of rendering another role's data", async () => {
    vi.mocked(graphqlClient).mockResolvedValue({ myPortalContext: portalContext });
    render(
      <PortalContextProvider role="STUDENT">
        <PortalContextProbe />
      </PortalContextProvider>,
    );
    await waitFor(() =>
      expect(
        screen.getByText("This account is not linked to the selected portal role."),
      ).toBeTruthy(),
    );
  });
});
