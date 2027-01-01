import { WorkspaceLaunch } from "../features/portal/ui/portal-launch";
import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ACADEMIC_WORKSPACE_ROLE_CODES } from "../features/session/model/role-groups";
import { lazyComponent } from "../shared/lib/lazy-component";

const ProtectedRoutes = lazyComponent(
  () => import("../features/session/ui/protected-routes"),
  "ProtectedRoutes",
);
const AuthLayout = lazyComponent(() => import("./layouts/auth-layout"), "AuthLayout");
const PlatformLayout = lazyComponent(() => import("./layouts/platform-layout"), "PlatformLayout");
const RoleLayout = lazyComponent(() => import("./layouts/role-layout"), "RoleLayout");
const RoleProfilePage = lazyComponent(
  () => import("../features/session/ui/role-profile"),
  "RoleProfilePage",
);
const PortalLayout = lazyComponent(() => import("./layouts/portal-layout"), "PortalLayout");
const TenantLayout = lazyComponent(() => import("./layouts/tenant-layout"), "TenantLayout");
const ServiceRoleLayout = lazyComponent(
  () => import("./layouts/service-role-layout"),
  "ServiceRoleLayout",
);
const ExaminationWorkspaceLayout = lazyComponent(
  () => import("./layouts/examination-workspace-layout"),
  "ExaminationWorkspaceLayout",
);
const LoginPage = lazyComponent(() => import("../pages/auth/login-page"), "LoginPage");
const PrivacyPolicyPage = lazyComponent(
  () => import("../pages/legal/privacy-policy-page"),
  "PrivacyPolicyPage",
);
const TeacherWorkspaceLayout = lazyComponent(
  () => import("../features/teacher-workspace/ui/teacher-workspace-layout"),
  "TeacherWorkspaceLayout",
);
const WorkspaceUnavailablePage = lazyComponent(
  () => import("../pages/workspace-unavailable-page"),
  "WorkspaceUnavailablePage",
);
const SelectTenantPage = lazyComponent(
  () => import("../pages/auth/select-tenant-page"),
  "SelectTenantPage",
);
const TenantNotFoundPage = lazyComponent(
  () => import("../pages/auth/tenant-not-found-page"),
  "TenantNotFoundPage",
);
const ForgotPasswordPage = lazyComponent(
  () => import("../pages/auth/forgot-password-page"),
  "ForgotPasswordPage",
);
const ResetPasswordPage = lazyComponent(
  () => import("../pages/auth/reset-password-page"),
  "ResetPasswordPage",
);
const LogoutPage = lazyComponent(() => import("../pages/auth/logout-page"), "LogoutPage");
const PlatformDashboardPage = lazyComponent(
  () => import("../pages/platform/dashboard-page"),
  "PlatformDashboardPage",
);
const PlatformTenantsPage = lazyComponent(
  () => import("../pages/platform/tenants-page"),
  "PlatformTenantsPage",
);
const PlatformTenantNewPage = lazyComponent(
  () => import("../pages/platform/tenant-new-page"),
  "PlatformTenantNewPage",
);
const PlatformTenantDetailPage = lazyComponent(
  () => import("../pages/platform/tenant-detail-page"),
  "PlatformTenantDetailPage",
);
const PlatformTenantOnboardingPage = lazyComponent(
  () => import("../pages/platform/tenant-onboarding-page"),
  "PlatformTenantOnboardingPage",
);
const PlatformAuditLogsPage = lazyComponent(
  () => import("../pages/platform/audit-logs-page"),
  "PlatformAuditLogsPage",
);
const PlatformFeaturesPage = lazyComponent(
  () => import("../pages/platform/features-page"),
  "PlatformFeaturesPage",
);
const PlatformEntitlementsPage = lazyComponent(
  () => import("../pages/platform/entitlements-page"),
  "PlatformEntitlementsPage",
);
const PlatformOperationsPage = lazyComponent(
  () => import("../pages/platform/operations-page"),
  "PlatformOperationsPage",
);
const AdminDashboardPage = lazyComponent(
  () => import("../pages/admin/dashboard-page"),
  "AdminDashboardPage",
);
const AdminProfilePage = lazyComponent(
  () => import("../pages/admin/profile-page"),
  "AdminProfilePage",
);
const AdminCampusesPage = lazyComponent(
  () => import("../pages/admin/campuses-page"),
  "AdminCampusesPage",
);
const AdminAcademicStructurePage = lazyComponent(
  () => import("../pages/admin/academic-structure-page"),
  "AdminAcademicStructurePage",
);
const AdminClassSetupPage = lazyComponent(
  () => import("../pages/admin/class-setup-page"),
  "AdminClassSetupPage",
);
const AdminAssessmentSetupPage = lazyComponent(
  () => import("../pages/admin/assessment-setup-page"),
  "AdminAssessmentSetupPage",
);
const AdminExaminationsPage = lazyComponent(
  () => import("../pages/admin/examinations-page"),
  "AdminExaminationsPage",
);
const AdminExaminationSchemesPage = lazyComponent(
  () => import("../pages/admin/examination-schemes-page"),
  "AdminExaminationSchemesPage",
);
const AdminExaminationLogisticsPage = lazyComponent(
  () => import("../pages/admin/examination-logistics-page"),
  "AdminExaminationLogisticsPage",
);
const ExaminationAttendancePage = lazyComponent(
  () => import("../features/examinations/ui/examination-attendance-page"),
  "ExaminationAttendancePage",
);
const ExaminationMarksPage = lazyComponent(
  () => import("../features/examinations/ui/examination-marks-page"),
  "ExaminationMarksPage",
);
const ExaminationResultsPage = lazyComponent(
  () => import("../features/examinations/ui/examination-results-page"),
  "ExaminationResultsPage",
);
const ExaminationResultsQueuePage = lazyComponent(
  () => import("../features/examinations/ui/examination-results-queue-page"),
  "ExaminationResultsQueuePage",
);
const ExaminationOperationsReportPage = lazyComponent(
  () => import("../features/examinations/ui/examination-operations-report-page"),
  "ExaminationOperationsReportPage",
);
const ExaminationReportCenterPage = lazyComponent(
  () => import("../features/examinations/ui/examination-report-center-page"),
  "ExaminationReportCenterPage",
);
const AdminReportsPage = lazyComponent(
  () => import("../pages/admin/reports-page"),
  "AdminReportsPage",
);
const AdminTemplatesPage = lazyComponent(
  () => import("../pages/admin/templates-page"),
  "AdminTemplatesPage",
);
const AdminNumberingPage = lazyComponent(
  () => import("../pages/admin/numbering-page"),
  "AdminNumberingPage",
);
const AdminNotificationsPage = lazyComponent(
  () => import("../pages/admin/notifications-page"),
  "AdminNotificationsPage",
);
const AdminUsersPage = lazyComponent(() => import("../pages/admin/users-page"), "AdminUsersPage");
const AdminRolesPage = lazyComponent(() => import("../pages/admin/roles-page"), "AdminRolesPage");
const AdminPermissionsPage = lazyComponent(
  () => import("../pages/admin/permissions-page"),
  "AdminPermissionsPage",
);
const AdminStaffPage = lazyComponent(() => import("../pages/admin/staff-page"), "AdminStaffPage");
const AdminStaffNewPage = lazyComponent(
  () => import("../pages/admin/staff-new-page"),
  "AdminStaffNewPage",
);
const AdminStaffDetailPage = lazyComponent(
  () => import("../pages/admin/staff-detail-page"),
  "AdminStaffDetailPage",
);
const AdminFinanceSetupPage = lazyComponent(
  () => import("../pages/admin/finance-setup-page"),
  "AdminFinanceSetupPage",
);
const AdminFinanceDashboardPage = lazyComponent(
  () => import("../pages/admin/finance-dashboard-page"),
  "AdminFinanceDashboardPage",
);
const AdminOnlinePaymentSettingsPage = lazyComponent(
  () => import("../pages/admin/online-payment-settings-page"),
  "AdminOnlinePaymentSettingsPage",
);
const AdminFeeHeadsPage = lazyComponent(
  () => import("../pages/admin/fee-heads-page"),
  "AdminFeeHeadsPage",
);
const AdminFeeSchedulesPage = lazyComponent(
  () => import("../pages/admin/fee-schedules-page"),
  "AdminFeeSchedulesPage",
);
const AdminFeeStructuresPage = lazyComponent(
  () => import("../pages/admin/fee-structures-page"),
  "AdminFeeStructuresPage",
);
const AdminFeeMappingsPage = lazyComponent(
  () => import("../pages/admin/fee-mappings-page"),
  "AdminFeeMappingsPage",
);
const AdminFinanceCollectionsPage = lazyComponent(
  () => import("../pages/admin/finance-collections-page"),
  "AdminFinanceCollectionsPage",
);
const AdminFinanceOutstandingPage = lazyComponent(
  () => import("../pages/admin/finance-outstanding-page"),
  "AdminFinanceOutstandingPage",
);
const AdminFinanceReceiptsPage = lazyComponent(
  () => import("../pages/admin/finance-receipts-page"),
  "AdminFinanceReceiptsPage",
);
const AdminFinanceReconciliationPage = lazyComponent(
  () => import("../pages/admin/finance-reconciliation-page"),
  "AdminFinanceReconciliationPage",
);
const AdminReceiptTemplatePage = lazyComponent(
  () => import("../pages/admin/receipt-template-page"),
  "AdminReceiptTemplatePage",
);
const AdminGeneralChargesPage = lazyComponent(
  () => import("../pages/admin/general-charges-page"),
  "AdminGeneralChargesPage",
);
const AdminStudentsPage = lazyComponent(
  () => import("../pages/admin/students-page"),
  "AdminStudentsPage",
);
const AdminStudentDetailPage = lazyComponent(
  () => import("../pages/admin/student-detail-page"),
  "AdminStudentDetailPage",
);
const RoleWorkspaceDashboardPage = lazyComponent(
  () => import("../features/role-workspace/ui/role-workspace-dashboard-page"),
  "RoleWorkspaceDashboardPage",
);
const RoleWorkspaceStudentsPage = lazyComponent(
  () => import("../pages/operations/students-page"),
  "RoleWorkspaceStudentsPage",
);
const RoleWorkspaceStudentDetailPage = lazyComponent(
  () => import("../pages/operations/student-detail-page"),
  "RoleWorkspaceStudentDetailPage",
);
const AdminStudentDocumentsPage = lazyComponent(
  () => import("../pages/admin/student-documents-page"),
  "AdminStudentDocumentsPage",
);
const AcademicPromotions = lazyComponent(
  () => import("../features/academic-promotions/academic-promotions"),
  "AcademicPromotions",
);
const AdminCampusTransfersPage = lazyComponent(
  () => import("../pages/admin/campus-transfers-page"),
  "AdminCampusTransfersPage",
);
const AdminAdmissionsEnquiriesPage = lazyComponent(
  () => import("../pages/admin/admissions-enquiries-page"),
  "AdminAdmissionsEnquiriesPage",
);
const AdminAdmissionsApplicationsPage = lazyComponent(
  () => import("../pages/admin/admissions-applications-page"),
  "AdminAdmissionsApplicationsPage",
);
const AdminAdmissionApplicationDetailPage = lazyComponent(
  () => import("../pages/admin/admission-application-detail-page"),
  "AdminAdmissionApplicationDetailPage",
);
const AdminAdmittedStudentsPage = lazyComponent(
  () => import("../pages/admin/admitted-students-page"),
  "AdminAdmittedStudentsPage",
);
const AccountantDashboardPage = lazyComponent(
  () => import("../pages/accountant/dashboard-page"),
  "AccountantDashboardPage",
);
const AccountantCollectionsPage = lazyComponent(
  () => import("../pages/accountant/collections-page"),
  "AccountantCollectionsPage",
);
const AccountantOutstandingPage = lazyComponent(
  () => import("../pages/accountant/outstanding-page"),
  "AccountantOutstandingPage",
);
const AccountantReceiptsPage = lazyComponent(
  () => import("../pages/accountant/receipts-page"),
  "AccountantReceiptsPage",
);
const AccountantReconciliationPage = lazyComponent(
  () => import("../pages/accountant/reconciliation-page"),
  "AccountantReconciliationPage",
);
const AccountantAdmissionsEnquiriesPage = lazyComponent(
  () => import("../pages/accountant/admissions-enquiries-page"),
  "AccountantAdmissionsEnquiriesPage",
);
const AccountantAdmissionsApplicationsPage = lazyComponent(
  () => import("../pages/accountant/admissions-applications-page"),
  "AccountantAdmissionsApplicationsPage",
);
const AccountantAdmittedStudentsPage = lazyComponent(
  () => import("../pages/accountant/admitted-students-page"),
  "AccountantAdmittedStudentsPage",
);
const AccountantAdmissionApplicationDetailPage = lazyComponent(
  () => import("../pages/accountant/admission-application-detail-page"),
  "AccountantAdmissionApplicationDetailPage",
);
const AdmissionsEnquiriesPage = lazyComponent(
  () => import("../pages/admissions/enquiries-page"),
  "AdmissionsEnquiriesPage",
);
const AdmissionsApplicationsPage = lazyComponent(
  () => import("../pages/admissions/applications-page"),
  "AdmissionsApplicationsPage",
);
const AdmissionsApplicationDetailPage = lazyComponent(
  () => import("../pages/admissions/application-detail-page"),
  "AdmissionsApplicationDetailPage",
);
const TeacherWorkspaceRoutePage = lazyComponent(
  () => import("../pages/teacher/workspace-page"),
  "TeacherWorkspaceRoutePage",
);
const NotFoundPage = lazyComponent(
  () => import("../pages/not-found/ui/not-found-page"),
  "NotFoundPage",
);

// Student Portal Pages
const StudentDashboardPage = lazyComponent(
  () => import("../pages/student/dashboard-page"),
  "StudentDashboardPage",
);
const StudentTimetablePage = lazyComponent(
  () => import("../pages/student/timetable-page"),
  "StudentTimetablePage",
);
const StudentAttendancePage = lazyComponent(
  () => import("../pages/student/attendance-page"),
  "StudentAttendancePage",
);
const StudentResultsPage = lazyComponent(
  () => import("../pages/student/results-page"),
  "StudentResultsPage",
);
const StudentFeesPage = lazyComponent(
  () => import("../pages/student/fees-page"),
  "StudentFeesPage",
);
const StudentLearningPage = lazyComponent(
  () => import("../pages/student/learning-page"),
  "StudentLearningPage",
);
const StudentProfilePage = lazyComponent(
  () => import("../pages/student/profile-page"),
  "StudentProfilePage",
);

// Parent Portal Pages
const ParentDashboardPage = lazyComponent(
  () => import("../pages/parent/dashboard-page"),
  "ParentDashboardPage",
);
const ParentChildrenPage = lazyComponent(
  () => import("../pages/parent/children-page"),
  "ParentChildrenPage",
);
const ParentAttendancePage = lazyComponent(
  () => import("../pages/parent/attendance-page"),
  "ParentAttendancePage",
);
const ParentResultsPage = lazyComponent(
  () => import("../pages/parent/results-page"),
  "ParentResultsPage",
);
const ParentFeesPage = lazyComponent(() => import("../pages/parent/fees-page"), "ParentFeesPage");
const ParentNoticesPage = lazyComponent(
  () => import("../pages/parent/notices-page"),
  "ParentNoticesPage",
);
const ParentProfilePage = lazyComponent(
  () => import("../pages/parent/profile-page"),
  "ParentProfilePage",
);

export function AppRoutes() {
  return (
    <Suspense fallback={<WorkspaceLaunch label="Opening your workspace…" />}>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/select-tenant" element={<SelectTenantPage />} />
          <Route path="/tenant-not-found" element={<TenantNotFoundPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/logout" element={<LogoutPage />} />
        </Route>
        <Route element={<ProtectedRoutes enforceMobileAccess />}>
          <Route path="/workspace-unavailable" element={<WorkspaceUnavailablePage />} />
          <Route element={<ExaminationWorkspaceLayout />}>
            <Route
              path="/examinations/events/:eventId/papers/:paperId/attendance"
              element={<ExaminationAttendancePage />}
            />
            <Route
              path="/examinations/events/:eventId/papers/:paperId/marks"
              element={<ExaminationMarksPage />}
            />
            <Route
              path="/examinations/events/:eventId/results"
              element={<ExaminationResultsPage />}
            />
            <Route path="/examinations/results" element={<ExaminationResultsQueuePage />} />
            <Route
              path="/examinations/events/:eventId/report"
              element={<ExaminationOperationsReportPage />}
            />
          </Route>
          <Route
            element={
              <ProtectedRoutes
                allowedRoles={["HR_MANAGER", "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN"]}
              />
            }
          >
            <Route element={<ServiceRoleLayout />}>
              <Route path="/operations" element={<Navigate to="/operations/dashboard" replace />} />
              <Route path="/operations/profile" element={<RoleProfilePage />} />
              <Route path="/operations/dashboard" element={<RoleWorkspaceDashboardPage />} />
              <Route path="/operations/students" element={<RoleWorkspaceStudentsPage />} />
              <Route
                path="/operations/students/:studentId"
                element={<RoleWorkspaceStudentDetailPage />}
              />
              <Route path="/operations/staff" element={<AdminStaffPage />} />
              <Route path="/operations/staff/new" element={<AdminStaffNewPage />} />
              <Route path="/operations/staff/:employeeId" element={<AdminStaffDetailPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoutes allowedRoles={["SUPER_ADMIN"]} />}>
            <Route element={<PlatformLayout />}>
              <Route path="/platform/profile" element={<RoleProfilePage />} />
              <Route path="/platform/dashboard" element={<PlatformDashboardPage />} />
              <Route path="/platform/tenants" element={<PlatformTenantsPage />} />
              <Route path="/platform/tenants/new" element={<PlatformTenantNewPage />} />
              <Route path="/platform/tenants/:tenantId" element={<PlatformTenantDetailPage />} />
              <Route
                path="/platform/tenants/:tenantId/onboarding"
                element={<PlatformTenantOnboardingPage />}
              />
              <Route path="/platform/audit-logs" element={<PlatformAuditLogsPage />} />
              <Route path="/platform/features" element={<PlatformFeaturesPage />} />
              <Route path="/platform/entitlements" element={<PlatformEntitlementsPage />} />
              <Route path="/platform/operations" element={<PlatformOperationsPage />} />
            </Route>
          </Route>
          <Route
            element={
              <ProtectedRoutes allowedRoles={["TENANT_ADMIN", "ADMIN", "EXAM_COORDINATOR"]} />
            }
          >
            <Route element={<TenantLayout />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/profile" element={<AdminProfilePage />} />
              <Route
                path="/admin/setup/institution"
                element={<Navigate to="/admin/profile?tab=institution" replace />}
              />
              <Route path="/admin/setup/campuses" element={<AdminCampusesPage />} />
              <Route
                path="/admin/setup/academic-structure"
                element={<AdminAcademicStructurePage />}
              />
              <Route path="/admin/academics/class-setup" element={<AdminClassSetupPage />} />
              <Route path="/admin/examinations" element={<AdminExaminationsPage />} />
              <Route path="/admin/examinations/schemes" element={<AdminExaminationSchemesPage />} />
              <Route path="/admin/examinations/reports" element={<ExaminationReportCenterPage />} />
              <Route path="/admin/examinations/:eventId" element={<AdminExaminationsPage />} />
              <Route
                path="/admin/examinations/:eventId/papers/:paperId/logistics"
                element={<AdminExaminationLogisticsPage />}
              />
              <Route path="/admin/exams/setup" element={<AdminAssessmentSetupPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
              <Route
                path="/admin/academics/assessments"
                element={<Navigate to="/admin/exams/setup" replace />}
              />
              <Route path="/admin/setup/templates" element={<AdminTemplatesPage />} />
              <Route path="/admin/setup/numbering" element={<AdminNumberingPage />} />
              <Route path="/admin/setup/notifications" element={<AdminNotificationsPage />} />
              <Route path="/admin/access/users" element={<AdminUsersPage />} />
              <Route path="/admin/access/roles" element={<AdminRolesPage />} />
              <Route path="/admin/access/permissions" element={<AdminPermissionsPage />} />
              <Route path="/admin/access" element={<Navigate to="/admin/access/users" replace />} />
              <Route path="/admin/finance/setup" element={<AdminFinanceSetupPage />} />
              <Route path="/admin/finance/dashboard" element={<AdminFinanceDashboardPage />} />
              <Route
                path="/admin/finance/online-payments"
                element={<AdminOnlinePaymentSettingsPage />}
              />
              <Route
                path="/admin/finance"
                element={<Navigate to="/admin/finance/dashboard" replace />}
              />
              <Route path="/admin/finance/fee-heads" element={<AdminFeeHeadsPage />} />
              <Route path="/admin/finance/fee-schedules" element={<AdminFeeSchedulesPage />} />
              <Route path="/admin/finance/fee-structures" element={<AdminFeeStructuresPage />} />
              <Route path="/admin/finance/assignments" element={<AdminFeeMappingsPage />} />
              <Route path="/admin/finance/collections" element={<AdminFinanceCollectionsPage />} />
              <Route path="/admin/finance/outstanding" element={<AdminFinanceOutstandingPage />} />
              <Route path="/admin/finance/receipts" element={<AdminFinanceReceiptsPage />} />
              <Route
                path="/admin/finance/receipt-template"
                element={<AdminReceiptTemplatePage />}
              />
              <Route path="/admin/finance/general-charges" element={<AdminGeneralChargesPage />} />
              <Route
                path="/admin/finance/reconciliation"
                element={<AdminFinanceReconciliationPage />}
              />
              <Route path="/admin/students" element={<AdminStudentsPage />} />
              <Route path="/admin/students/:studentId" element={<AdminStudentDetailPage />} />
              <Route path="/admin/student-documents" element={<AdminStudentDocumentsPage />} />
              <Route path="/admin/academic-promotions" element={<AcademicPromotions />} />
              <Route path="/admin/campus-transfers" element={<AdminCampusTransfersPage />} />
              <Route path="/admin/staff" element={<AdminStaffPage />} />
              <Route path="/admin/staff/new" element={<AdminStaffNewPage />} />
              <Route path="/admin/staff/:employeeId" element={<AdminStaffDetailPage />} />
              <Route
                path="/admin/admissions/enquiries"
                element={<AdminAdmissionsEnquiriesPage />}
              />
              <Route
                path="/admin/admissions/applications"
                element={<AdminAdmissionsApplicationsPage />}
              />
              <Route
                path="/admin/admissions/applications/:applicationId"
                element={<AdminAdmissionApplicationDetailPage />}
              />
              <Route
                path="/admin/admissions/admitted-students"
                element={<AdminAdmittedStudentsPage />}
              />
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoutes allowedRoles={ACADEMIC_WORKSPACE_ROLE_CODES} />}>
            <Route element={<TeacherWorkspaceLayout />}>
              <Route path="/workspace" element={<Navigate to="/workspace/dashboard" replace />} />
              <Route path="/workspace/:pageSlug" element={<TeacherWorkspaceRoutePage />} />
              <Route path="/teacher" element={<Navigate to="/workspace/dashboard" replace />} />
              <Route path="/teacher/:pageSlug" element={<TeacherWorkspaceRoutePage />} />
            </Route>
          </Route>
          <Route element={<RoleLayout />}>
            <Route path="/accountant/dashboard" element={<AccountantDashboardPage />} />
            <Route path="/accountant/profile" element={<RoleProfilePage />} />
            <Route path="/accountant/collections" element={<AccountantCollectionsPage />} />
            <Route path="/accountant/outstanding" element={<AccountantOutstandingPage />} />
            <Route path="/accountant/receipts" element={<AccountantReceiptsPage />} />
            <Route path="/accountant/reconciliation" element={<AccountantReconciliationPage />} />
            <Route path="/accountant/students" element={<AdminStudentsPage />} />
            <Route path="/accountant/students/:studentId" element={<AdminStudentDetailPage />} />
            <Route
              path="/accountant/admissions/enquiries"
              element={<AccountantAdmissionsEnquiriesPage />}
            />
            <Route
              path="/accountant/admissions/applications"
              element={<AccountantAdmissionsApplicationsPage />}
            />
            <Route
              path="/accountant/admissions/applications/:applicationId"
              element={<AccountantAdmissionApplicationDetailPage />}
            />
            <Route
              path="/accountant/admissions/admitted-students"
              element={<AccountantAdmittedStudentsPage />}
            />
            <Route path="/accountant/academics/setup" element={<AdminAcademicStructurePage />} />
            <Route path="/accountant/academics/classes" element={<AdminClassSetupPage />} />
            <Route path="/accountant/exams/setup" element={<AdminAssessmentSetupPage />} />
            <Route
              path="/admissions/dashboard"
              element={<Navigate to="/admissions/enquiries" replace />}
            />
            <Route path="/admissions/profile" element={<RoleProfilePage />} />
            <Route path="/admissions/enquiries" element={<AdmissionsEnquiriesPage />} />
            <Route path="/admissions/applications" element={<AdmissionsApplicationsPage />} />
            <Route
              path="/admissions/applications/:applicationId"
              element={<AdmissionsApplicationDetailPage />}
            />
          </Route>
          {/* Student Portal Routes */}
          <Route element={<ProtectedRoutes allowedRoles={["STUDENT"]} />}>
            <Route element={<PortalLayout />}>
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
              <Route path="/student/timetable" element={<StudentTimetablePage />} />
              <Route path="/student/attendance" element={<StudentAttendancePage />} />
              <Route path="/student/results" element={<StudentResultsPage />} />
              <Route path="/student/fees" element={<StudentFeesPage />} />
              <Route path="/student/learning" element={<StudentLearningPage />} />
              <Route path="/student/profile" element={<StudentProfilePage />} />
              <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
            </Route>
          </Route>
          {/* Parent Portal Routes */}
          <Route element={<ProtectedRoutes allowedRoles={["PARENT"]} />}>
            <Route element={<PortalLayout />}>
              <Route path="/parent/dashboard" element={<ParentDashboardPage />} />
              <Route path="/parent/children" element={<ParentChildrenPage />} />
              <Route path="/parent/attendance" element={<ParentAttendancePage />} />
              <Route path="/parent/results" element={<ParentResultsPage />} />
              <Route path="/parent/fees" element={<ParentFeesPage />} />
              <Route path="/parent/notices" element={<ParentNoticesPage />} />
              <Route path="/parent/profile" element={<ParentProfilePage />} />
              <Route path="/parent" element={<Navigate to="/parent/dashboard" replace />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
