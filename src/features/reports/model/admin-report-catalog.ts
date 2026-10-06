export type AdminReportSource =
  | "STUDENT"
  | "ADMISSION"
  | "STAFF"
  | "ACADEMIC_STRUCTURE"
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
  permission: string;
  available: boolean;
  unavailableReason?: string;
}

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
      description: `Generate the ${label.toLowerCase()} for the selected ERP operating context.`,
      source,
      permission,
      available: unavailableReason === undefined,
      ...(unavailableReason ? { unavailableReason } : {}),
    };
  });

export const adminReportCatalog: AdminReportDefinition[] = [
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
    ["Teacher Assignment Report", "This report requires the academic assignment reporting view."],
    ["Employee Qualification Report", "Structured employee qualifications are not available yet."],
  ]),
  ...definitions("Academic structure", "ACADEMIC_STRUCTURE", "academics.structure.read", [
    "Campus Structure Report",
    "Academic-Year Report",
    ["Academic Unit Report", "Academic unit reporting is not available yet."],
    ["Curriculum / Board Report", "Curriculum and board reporting is not available yet."],
    "Program / Class Report",
    "Section / Batch Report",
    "Subject Report",
    ["Subject Offering Report", "This report requires the academic offering reporting view."],
    ["Teaching Assignment Report", "This report requires the academic assignment reporting view."],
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
  ...definitions("Examinations", "EXAMINATION", "academics.assessment.read", [
    "Examination Schedule",
    ["Subject / Paper Schedule", "Exam papers and sessions are not configured yet."],
    ["Room Allocation", "Exam room allocation is not configured yet."],
    ["Seating Arrangement", "Exam seating is not configured yet."],
    ["Invigilation Allocation", "Invigilation duties are not configured yet."],
    ["Student Exam Attendance", "Exam attendance is not recorded yet."],
    ["Marks Entry Status", "Institution-wide marks completion reporting is not available yet."],
    ["Missing Marks", "Institution-wide marks completion reporting is not available yet."],
    ["Result Processing Status", "Result processing workflow is not configured yet."],
    ["Result Publication Status", "Result publication workflow is not configured yet."],
    [
      "Hall Ticket Generation Status",
      "Hall-ticket eligibility and generation are not configured yet.",
    ],
  ]),
  ...definitions("Access and system", "ACCESS", "access.users.read", [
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
  ...definitions("Communication", "COMMUNICATION", "settings.notifications.read", [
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

export const adminReportCategories = [...new Set(adminReportCatalog.map((item) => item.category))];
