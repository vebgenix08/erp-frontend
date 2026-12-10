export type AdminReportSource =
  | "STUDENT"
  | "ADMISSION"
  | "STAFF"
  | "ACADEMIC_STRUCTURE"
  | "ACADEMIC_MONITORING"
  | "EXAMINATION"
  | "TIMETABLE"
  | "COMMUNICATION"
  | "ACCESS";

export interface AdminReportDefinition {
  id: string;
  category: string;
  label: string;
  description: string;
  source: AdminReportSource;
  permissions: string[];
  available: boolean;
  unavailableReason?: string;
}

const reportDescriptions: Record<string, string> = {
  "Campus-wise Admission Report":
    "Compare application volume, submissions, confirmed admissions, and conversion across campuses for the selected academic year.",
  "Campus-wise Staff Report":
    "Compare active teaching and non-teaching staff, total active staff, and all staff records by campus.",
  "Academic Unit Report":
    "View each campus school, PU, degree, diploma or other academic unit, its affiliation, and current status.",
  "Published Class Timetable":
    "View each published class or section timetable by day, period, subject, assigned teachers, and room.",
  "Teacher Timetable":
    "View each teacher’s published teaching periods with subject, class or section, day, and room.",
  "Room Timetable":
    "View published room bookings by day and period, including the class, subject, and assigned teachers.",
  "Department Timetable":
    "View published teaching periods grouped by the assigned teachers’ department.",
  "Teaching Assignment Report":
    "Review subject assignments by class or learning group, including teacher, role, workload share, and readiness.",
};

const reportPermissionsByLabel: Record<string, string[]> = {
  "Student Master Report": ["academics.student.read", "academics.structure.read"],
  "Student Strength Report": ["academics.student.read", "academics.structure.read"],
  "Academic-Year Enrollment Report": ["academics.student.read", "academics.structure.read"],
  "New Admission Report": ["academics.student.read", "academics.structure.read"],
  "Transfer Report": ["academics.student.read", "academics.structure.read"],
  "Program/Class/Section Strength Report": ["academics.student.read", "academics.structure.read"],
  "Student Status Report": ["academics.student.read", "academics.structure.read"],
  "Parent/Guardian Report": ["academics.student.read", "academics.structure.read"],
  "Student Profile Completeness Report": ["academics.student.read", "academics.structure.read"],
  "Student Document Status Report": ["academics.student-document.read"],
  "Student Certificate Issuance Report": ["academics.student-document.read"],
  "Campus-wise Admission Report": [
    "admissions.application.read",
    "academics.structure.read",
    "settings.campuses.read",
  ],
  "Application Report": ["admissions.application.read", "academics.structure.read"],
  "Admission Conversion Report": ["admissions.application.read", "academics.structure.read"],
  "Admitted Students Report": ["admissions.application.read", "academics.structure.read"],
  "Rejected Applications Report": ["admissions.application.read", "academics.structure.read"],
  "Pending Applications Report": ["admissions.application.read", "academics.structure.read"],
  "Withdrawn Applications Report": ["admissions.application.read", "academics.structure.read"],
  "Program-wise Admission Report": ["admissions.application.read", "academics.structure.read"],
  "Campus-wise Staff Report": ["identity.employee.read", "settings.campuses.read"],
  "User Account Report": ["identity.user.read"],
  "Active / Inactive User Report": ["identity.user.read"],
  "Role Assignment Report": ["identity.user.read", "identity.role.read"],
  "Permission Assignment Report": ["identity.role.read"],
  "Published Class Timetable": [
    "academics.timetable.read",
    "academics.subject-offering.read",
    "academics.structure.read",
  ],
  "Teacher Timetable": [
    "academics.timetable.read",
    "academics.subject-offering.read",
    "academics.faculty-planning.read",
    "academics.structure.read",
    "identity.employee.read",
  ],
  "Room Timetable": [
    "academics.timetable.read",
    "academics.subject-offering.read",
    "academics.structure.read",
  ],
  "Department Timetable": [
    "academics.timetable.read",
    "academics.subject-offering.read",
    "academics.faculty-planning.read",
    "academics.structure.read",
    "identity.employee.read",
  ],
  "Teaching Assignment Report": [
    "academics.subject-offering.read",
    "academics.faculty-planning.read",
    "academics.structure.read",
    "identity.employee.read",
    "academics.teaching-group.read",
    "academics.subject-batch.read",
  ],
  "Timetable Conflict Report": ["academics.timetable.read"],
  "Room Utilization Report": ["academics.timetable.read"],
};

const definitions = (
  category: string,
  source: AdminReportSource,
  permission: string,
  labels: Array<string | readonly [string, string]>,
): AdminReportDefinition[] =>
  labels.map((entry) => {
    const [label, unavailableReason] = typeof entry === "string" ? [entry, undefined] : entry;
    return {
      id: `${source.toLowerCase()}_${label
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, "_")
        .replaceAll(/^_|_$/g, "")}`,
      category,
      label,
      description:
        reportDescriptions[label] ??
        `Build the ${label.toLowerCase()} for the selected campus and academic year.`,
      source,
      permissions: reportPermissionsByLabel[label] ?? [permission],
      available: unavailableReason === undefined,
      ...(unavailableReason ? { unavailableReason } : {}),
    };
  });

const reportCatalog: AdminReportDefinition[] = [
  ...definitions("Students", "STUDENT", "academics.student.read", [
    "Student Master Report",
    "Student Strength Report",
    "Academic-Year Enrollment Report",
    "New Admission Report",
    ["Student Promotion Report", "Promotion history is not recorded yet."],
    ["Student Withdrawal Report", "Withdrawal events are not recorded yet."],
    "Transfer Report",
    "Program/Class/Section Strength Report",
    "Student Status Report",
    "Student Document Status Report",
    "Parent/Guardian Report",
    "Student Profile Completeness Report",
    "Student Certificate Issuance Report",
  ]),
  ...definitions("Admissions", "ADMISSION", "admissions.application.read", [
    "Application Report",
    "Admission Conversion Report",
    "Admitted Students Report",
    "Rejected Applications Report",
    "Pending Applications Report",
    "Withdrawn Applications Report",
    "Program-wise Admission Report",
    "Campus-wise Admission Report",
    ["Seat Availability Report", "Seat capacity configuration is not available yet."],
    ["Year-on-Year Admission Report", "Historical admission comparison is not available yet."],
  ]),
  ...definitions("Staff", "STAFF", "identity.employee.read", [
    "Staff Master Report",
    "Teaching Staff Report",
    "Non-Teaching Staff Report",
    "Department-wise Staff Report",
    "Campus-wise Staff Report",
    "Staff Joining Report",
    "Staff Exit Report",
    ["Role Assignment Report", "Use Access and system → Role Assignment Report."],
    ["Responsibility Assignment Report", "Responsibility history is not recorded yet."],
    [
      "Campus Access Assignment Report",
      "Campus access reporting requires the scoped access reporting view.",
    ],
    ["Employee Qualification Report", "Structured employee qualifications are not available yet."],
  ]),
  ...definitions("Academic Setup", "ACADEMIC_STRUCTURE", "academics.structure.read", [
    "Campus Structure Report",
    "Academic-Year Report",
    "Academic Unit Report",
    ["Curriculum / Board Report", "Curriculum and board reporting is not available yet."],
    "Program / Class Report",
    "Section / Batch Report",
    "Subject Report",
    ["Subject Offering Report", "This report requires the academic offering reporting view."],
    "Teaching Assignment Report",
  ]),
  ...definitions("Academic Reports", "ACADEMIC_MONITORING", "academics.faculty-planning.read", [
    "Institution Academic Summary",
    "Faculty Workload Report",
    "Timetable Status Report",
    "Attendance Completion Report",
    "Marks Completion Report",
    "Attendance Trend Report",
    "Assessment Performance Report",
    "Pending Academic Actions",
  ]),
  ...definitions("Timetable", "TIMETABLE", "academics.timetable.read", [
    "Published Class Timetable",
    "Teacher Timetable",
    "Room Timetable",
    "Department Timetable",
    "Timetable Conflict Report",
    "Room Utilization Report",
    ["Teacher Utilization Report", "Teacher utilization requires the assignment reporting view."],
    ["Substitute Allocation Report", "Substitute allocation history is not recorded yet."],
  ]),
  ...definitions("Class Tests & Assessments", "EXAMINATION", "academics.assessment.read", [
    "Class Test & Assessment Schedule",
  ]),
  ...definitions("Users & Access", "ACCESS", "identity.user.read", [
    "User Account Report",
    "Active / Inactive User Report",
    ["Locked Account Report", "Account lock events are not available to tenant reporting yet."],
    "Role Assignment Report",
    "Permission Assignment Report",
    ["Login Activity Report", "Login activity is not available to tenant reporting yet."],
    ["Security Event Report", "Security events are not available to tenant reporting yet."],
    ["Access Change Report", "Access audit events are not exposed to tenant reporting yet."],
    ["Audit Trail Report", "A unified tenant audit trail is not available yet."],
  ]),
  ...definitions("Communication Settings", "COMMUNICATION", "settings.notifications.read", [
    ["Notification Delivery Report", "Notification delivery events are not exposed yet."],
    ["Push Notification Report", "Push delivery events are not exposed yet."],
    ["Email Delivery Report", "Email delivery events are not exposed yet."],
    ["SMS Delivery Report", "SMS delivery is not integrated yet."],
    ["WhatsApp Delivery Report", "WhatsApp delivery is not integrated yet."],
    ["Failed Notification Report", "Notification delivery events are not exposed yet."],
    "Communication Preference Report",
    ["Parent Communication History", "Parent communication history is not recorded yet."],
  ]),
];

// Do not put unfinished reports in a working report selector. A disabled report
// is a dead end, and it makes the report centre look larger than it really is.
export const adminReportCatalog = reportCatalog.filter((item) => item.available);
