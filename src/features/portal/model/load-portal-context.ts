import { graphqlClient } from "../../../shared/api/graphql-client";
import type { MyPortalContext } from "./portal.types";
const MY_PORTAL_CONTEXT_QUERY = `
  query MyPortalContext {
    myPortalContext {
      accountType loginId email displayName profilePhotoFileId
      students {
        studentId registrationNumber fullName dateOfBirth gender phone email address
        guardianName guardianPhone guardianRelation className sectionName programName
        academicUnitType academicUnitName institutionName campusAddress campusContactEmail campusContactPhone curriculum affiliationName affiliationNumber
        studySemesters { semesterId semesterNumber studyYear startDate endDate }
        currentAcademicYearId studyYears { id name studyYear }
        degree { batchName semesterNumber studyYear startDate endDate }
        rollNumber campusName academicYear
        attendance {
          held attended absent percentage
          bySubject { subjectName held attended percentage }
          recentSessions { date subjectName status startTime endTime corrected }
        }
        timetable { dayOfWeek startTime endTime subjectName roomName }
        examinations {
          name mode status startDate endDate
          papers { subjectName componentName date startTime durationMinutes maximumMarks }
        }
        practice { id version title instructions subjectName assignedDate submissionDate submission { status submittedAt version feedback responseText } }
        results {
          academicYear semesterNumber className sectionName rollNumber examinationName publishedAt percentage grade status resultVersion gradePointAverage cumulativeGradePointAverage attendanceFrom attendanceTo
          subjects {
            subjectName courseCode percentage grade status credits gradePoint classesHeld classesAttended
            components { name score maximumMarks status }
          }
        }
        learningResources {
          title description subjectName resourceType fileId fileName externalUrl updatedAt
        }
        notices { date title message subjectName }
      }
    }
  }
`;

// Share the login hand-off in token-scoped memory. Refresh always bypasses it.
export function loadPortalContext(refreshSignal?: AbortSignal) {
  return graphqlClient<{ myPortalContext: MyPortalContext }>(
    MY_PORTAL_CONTEXT_QUERY,
    undefined,
    refreshSignal,
    refreshSignal ? { bypassCache: true, cacheTimeMs: 0 } : { cacheTimeMs: 2000 },
  );
}
