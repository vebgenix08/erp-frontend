import { ArrowLeft, LoaderCircle, Save, Send } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { listIdentityRoles } from "../../access-control/api/access.api";
import type { IdentityRole } from "../../access-control/model/access.types";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import type { TenantTemplate } from "../../tenant-settings/model/settings.types";
import { TemplateFields } from "../../tenant-settings/ui/template-fields";
import { createEmployee } from "../api/staff.api";
import { deleteFile, uploadFile } from "../../storage/api/files.api";
import { isDateOfBirthStaffField } from "../model/staff-form-fields";
import type { EmploymentType, StaffCategory, StaffType } from "../model/staff.types";
import { staffDetailPath, staffDirectoryPath } from "../model/staff-routes";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { DateInput } from "../../../shared/ui/date-input";
import { useUnsavedChanges } from "../../../shared/navigation/unsaved-changes";
import { Card, CardContent } from "../../../shared/ui/card";
import { Separator } from "../../../shared/ui/separator";

const teaching: Array<[StaffType, string]> = [
  ["PRINCIPAL", "Principal"],
  ["VICE_PRINCIPAL", "Vice principal"],
  ["DEAN", "Dean"],
  ["HOD", "Head of department"],
  ["ACADEMIC_COORDINATOR", "Academic coordinator"],
  ["TEACHER", "Teacher"],
  ["LECTURER", "Lecturer"],
  ["LAB_FACULTY", "Lab faculty"],
  ["OTHER", "Other"],
];

const nonTeaching: Array<[StaffType, string]> = [
  ["ADMIN_STAFF", "Administrative staff"],
  ["SUPPORT_STAFF", "Support staff"],
  ["OTHER", "Other"],
];

const teachingDesignations = [
  "Principal",
  "Vice Principal",
  "Dean",
  "Senior Teacher",
  "Assistant Teacher",
  "PRT Teacher",
  "Lecturer",
  "Professor",
  "Head of Department",
  "Academic Coordinator",
  "Exam Coordinator",
  "Lab Faculty",
  "Lab Assistant",
  "Other",
];

const nonTeachingDesignations = [
  "Accountant",
  "Admission Officer",
  "Administrator",
  "HR Manager",
  "Librarian",
  "Office Assistant",
  "Receptionist",
  "Support Staff",
  "Transport Manager",
  "Hostel Warden",
  "Other",
];

export function CreateEmployeeForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useSession();
  const canInviteEmployee =
    hasSessionPermission(session, "identity.employee.invite") &&
    hasSessionPermission(session, "identity.role.assign");
  const { campuses, selectedCampus } = useSelectedCampus();
  const [roles, setRoles] = useState<IdentityRole[]>([]);
  const [template, setTemplate] = useState<TenantTemplate | null>(null);
  const [configurationLoading, setConfigurationLoading] = useState(true);
  const [configurationErrors, setConfigurationErrors] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    staffCategory: "TEACHING" as StaffCategory,
    staffType: "TEACHER" as StaffType,
    employmentType: "FULL_TIME" as EmploymentType,
    designation: "",
    department: "",
    primaryCampusId: selectedCampus?.id ?? "",
    campusIds: selectedCampus ? [selectedCampus.id] : ([] as string[]),
    joiningDate: new Date().toISOString().slice(0, 10),
    dateOfBirth: "",
    loginEnabled: false,
    roleIds: [] as string[],
    scopeType: "CAMPUS" as "TENANT" | "CAMPUS",
  });
  const hasDraft = Boolean(
    form.fullName.trim() ||
      form.email.trim() ||
      form.phone.trim() ||
      form.dateOfBirth ||
      form.designation.trim() ||
      form.department.trim() ||
      form.staffType !== "TEACHER" ||
      form.employmentType !== "FULL_TIME" ||
      form.loginEnabled ||
      form.roleIds.length > 0 ||
      Object.keys(customFields).length > 0,
  );
  const dateOfBirthTemplateField = template?.fields.find(isDateOfBirthStaffField);
  const { runWithoutPrompt } = useUnsavedChanges("create-employee", hasDraft);

  useEffect(() => {
    let cancelled = false;
    const loadConfiguration = async () => {
      const [roleResult, templateResult] = await Promise.allSettled([
        listIdentityRoles(),
        listTenantTemplates(),
      ]);
      if (cancelled) return;

      const failures: string[] = [];
      if (roleResult.status === "fulfilled") {
        setRoles(roleResult.value.filter((item) => item.isActive));
      } else {
        failures.push("Unable to load available roles. Refresh the page before sending an invite.");
      }

      if (templateResult.status === "fulfilled") {
        setTemplate(
          templateResult.value
            .filter((item) => item.layout === "STAFF_ONBOARDING" && item.status === "PUBLISHED")
            .sort(
              (left, right) =>
                (right.publishedVersion ?? right.version) - (left.publishedVersion ?? left.version),
            )[0] ?? null,
        );
      } else {
        failures.push("Unable to load the staff onboarding form. Refresh the page and try again.");
      }

      setConfigurationErrors(failures);
      setConfigurationLoading(false);
    };

    void loadConfiguration();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedCampus) return;
    setForm((value) =>
      value.primaryCampusId
        ? value
        : {
            ...value,
            primaryCampusId: selectedCampus.id,
            campusIds: [selectedCampus.id],
          },
    );
  }, [selectedCampus]);

  const staffTypes = useMemo(
    () => (form.staffCategory === "TEACHING" ? teaching : nonTeaching),
    [form.staffCategory],
  );
  const formTemplate = useMemo<TenantTemplate | null>(() => {
    if (!template) return null;
    const designationOptions =
      form.staffCategory === "TEACHING" ? teachingDesignations : nonTeachingDesignations;
    return {
      ...template,
      fields: template.fields.map((field) => {
        if (field.key === "staffType") {
          return {
            ...field,
            label: "Staff profile",
            options: staffTypes.map(([, label]) => label),
          };
        }
        if (field.key === "designation") return { ...field, options: designationOptions };
        return field;
      }),
    };
  }, [form.staffCategory, staffTypes, template]);
  const inviteTemplateField = template?.fields.find((field) =>
    field.label.toLowerCase().includes("portal activation invite"),
  );
  const profilePhotoField = template?.fields.find(
    (field) => field.label.trim().toLowerCase() === "profile photo",
  );

  const submit = async (event: FormEvent, invite: boolean) => {
    event.preventDefault();
    if (!template) {
      setError("Publish a staff onboarding template before creating employees.");
      return;
    }
    setBusy(true);
    setError(null);
    const uploadedFileIds: string[] = [];
    let saveAttempted = false;
    try {
      const email = form.email.trim(),
        phone = form.phone.trim(),
        designation = form.designation.trim(),
        department = form.department.trim();
      const uploadedCustomFields = { ...customFields };
      let profilePhotoFileId: string | undefined;
      for (const [fieldKey, value] of Object.entries(customFields)) {
        if (!(value instanceof File)) continue;
        const stored = await uploadFile({
          file: value,
          scopeType: "TENANT",
          metadata: {
            category: fieldKey === profilePhotoField?.key ? "staff_profile" : "staff_onboarding",
            fieldKey,
            ...(email ? { employeeEmail: email } : {}),
          },
        });
        uploadedFileIds.push(stored.id);
        if (fieldKey === profilePhotoField?.key) {
          profilePhotoFileId = stored.id;
          delete uploadedCustomFields[fieldKey];
        } else {
          uploadedCustomFields[fieldKey] = {
            fileId: stored.id,
            fileName: stored.fileName,
            contentType: stored.contentType,
          };
        }
      }
      saveAttempted = true;
      const saved = await createEmployee({
        fullName: form.fullName,
        staffCategory: form.staffCategory,
        staffType: form.staffType,
        employmentType: form.employmentType,
        primaryCampusId: form.primaryCampusId,
        campusIds: form.campusIds,
        joiningDate: new Date(`${form.joiningDate}T00:00:00.000Z`).toISOString(),
        ...(form.dateOfBirth ? { dateOfBirth: form.dateOfBirth } : {}),
        loginEnabled: invite,
        roleIds: invite ? form.roleIds : [],
        scopeType: form.scopeType,
        templateId: template.id,
        templateVersion: template.publishedVersion ?? template.version,
        customFields: uploadedCustomFields,
        ...(profilePhotoFileId ? { profilePhotoFileId } : {}),
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
        ...(designation ? { designation } : {}),
        ...(department ? { department } : {}),
      });
      runWithoutPrompt(() =>
        navigate(staffDetailPath(location.pathname, saved.id), { replace: true }),
      );
    } catch (value) {
      // Preserve files after a save attempt: the server may have saved them even if its response was lost.
      if (!saveAttempted)
        await Promise.allSettled(uploadedFileIds.map((fileId) => deleteFile(fileId)));
      setError(value instanceof Error ? value.message : "Unable to create employee");
    } finally {
      setBusy(false);
    }
  };

  const fieldLabel = (key: string, fallback: string) =>
    template?.fields.find((field) => field.key === key)?.label ?? fallback;

  return (
    <section className="space-y-6 max-w-4xl mx-auto">
      {/* Back Link */}
      <Link
        to={staffDirectoryPath(location.pathname)}
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft size={14} /> Back to Staff directory
      </Link>

      {/* Header */}
      <header>
        <h2 className="text-xl font-bold text-slate-900">Add employee</h2>
        <p className="mt-1 text-sm text-slate-500">
          {configurationLoading
            ? "Loading employee setup…"
            : template
              ? `${template.name} · version ${template.publishedVersion ?? template.version}`
              : "Staff onboarding form configuration"}
        </p>
      </header>

      {configurationLoading && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-600"
        >
          <LoaderCircle size={18} className="animate-spin text-blue-600" aria-hidden="true" />
          Loading the staff form and available roles…
        </div>
      )}

      {configurationErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {configurationErrors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!configurationLoading && !template && configurationErrors.length === 0 && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700"
        >
          <p>A published staff onboarding form is required before adding an employee.</p>
          <Link
            to="/admin/setup/templates"
            className="mt-2 inline-flex font-semibold underline underline-offset-2"
          >
            Open staff onboarding templates
          </Link>
        </div>
      )}

      {!configurationLoading && template && (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={(e) => void submit(e, form.loginEnabled)} className="space-y-6">
              <fieldset disabled className="hidden" aria-hidden="true">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">{fieldLabel("fullName", "Full name")}</Label>
                  <Input
                    id="fullName"
                    required
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <Label htmlFor="phone">{fieldLabel("phone", "Phone")}</Label>
                  <Input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>

                {/* Staff Category */}
                <div className="space-y-1.5">
                  <Label htmlFor="staffCategory">
                    {fieldLabel("staffCategory", "Staff category")}
                  </Label>
                  <select
                    id="staffCategory"
                    value={form.staffCategory}
                    onChange={(e) => {
                      const staffCategory = e.target.value as StaffCategory;
                      setForm({
                        ...form,
                        staffCategory,
                        staffType: staffCategory === "TEACHING" ? "TEACHER" : "ADMIN_STAFF",
                        designation: "",
                      });
                    }}
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                  >
                    <option value="TEACHING">Teaching</option>
                    <option value="NON_TEACHING">Non-teaching</option>
                  </select>
                </div>

                {/* Staff Type */}
                <div className="space-y-1.5">
                  <Label htmlFor="staffType">{fieldLabel("staffType", "Staff type")}</Label>
                  <select
                    id="staffType"
                    value={form.staffType}
                    onChange={(e) => setForm({ ...form, staffType: e.target.value as StaffType })}
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                  >
                    {staffTypes.map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Employment Type */}
                <div className="space-y-1.5">
                  <Label htmlFor="employmentType">
                    {fieldLabel("employmentType", "Employment type")}
                  </Label>
                  <select
                    id="employmentType"
                    value={form.employmentType}
                    onChange={(e) =>
                      setForm({ ...form, employmentType: e.target.value as EmploymentType })
                    }
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                  >
                    <option value="FULL_TIME">Full time</option>
                    <option value="PART_TIME">Part time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="VISITING">Visiting</option>
                  </select>
                </div>

                {/* Joining Date */}
                <div className="space-y-1.5">
                  <Label htmlFor="joiningDate">{fieldLabel("joiningDate", "Joining date")}</Label>
                  <DateInput
                    id="joiningDate"
                    required
                    value={form.joiningDate}
                    onChange={(value) => setForm({ ...form, joiningDate: value })}
                  />
                </div>

                {/* Designation */}
                <div className="space-y-1.5">
                  <Label htmlFor="designation">Designation</Label>
                  <Input
                    id="designation"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  />
                </div>

                {/* Department */}
                <div className="space-y-1.5">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>

                {/* Primary Campus */}
                <div className="space-y-1.5">
                  <Label htmlFor="primaryCampusId">
                    {fieldLabel("primaryCampusId", "Primary campus")}
                  </Label>
                  <select
                    id="primaryCampusId"
                    required
                    value={form.primaryCampusId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setForm({ ...form, primaryCampusId: id, campusIds: [id] });
                    }}
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                  >
                    <option value="">Select campus</option>
                    {campuses.map((campus) => (
                      <option key={campus.id} value={campus.id}>
                        {campus.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Additional Campus Access */}
                <div className="space-y-1.5">
                  <Label>Additional campus access</Label>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2 max-h-32 overflow-y-auto">
                    {campuses.map((campus) => (
                      <label key={campus.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.campusIds.includes(campus.id)}
                          disabled={campus.id === form.primaryCampusId}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              campusIds: e.target.checked
                                ? [...form.campusIds, campus.id]
                                : form.campusIds.filter((id) => id !== campus.id),
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-accent-650 focus:ring-accent-600"
                        />
                        <span className="text-sm text-slate-705">{campus.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>

              {/* Template custom fields */}
              <TemplateFields
                template={formTemplate ?? template}
                values={{
                  ...customFields,
                  fullName: form.fullName,
                  email: form.email,
                  phone: form.phone,
                  staffCategory: form.staffCategory,
                  staffType: form.staffType,
                  employmentType: form.employmentType,
                  designation: form.designation,
                  department: form.department,
                  joiningDate: form.joiningDate,
                  dateOfBirth: form.dateOfBirth,
                  ...(dateOfBirthTemplateField
                    ? { [dateOfBirthTemplateField.key]: form.dateOfBirth }
                    : {}),
                  primaryCampusId: form.primaryCampusId,
                  roleIds: form.roleIds,
                  ...(inviteTemplateField ? { [inviteTemplateField.key]: form.loginEnabled } : {}),
                }}
                systemKeys={[
                  "fullName",
                  "email",
                  "phone",
                  "staffCategory",
                  "staffType",
                  "employmentType",
                  "designation",
                  "department",
                  "joiningDate",
                  "dateOfBirth",
                  "primaryCampusId",
                  "roleIds",
                ]}
                onChange={(key, value) => {
                  if (key === inviteTemplateField?.key) {
                    setForm((current) => ({ ...current, loginEnabled: value === true }));
                    return;
                  }
                  if (isDateOfBirthStaffField({ key, label: key })) {
                    setForm((current) => ({ ...current, dateOfBirth: String(value ?? "") }));
                    return;
                  }
                  if (
                    [
                      "fullName",
                      "email",
                      "phone",
                      "designation",
                      "department",
                      "joiningDate",
                      "dateOfBirth",
                    ].includes(key)
                  ) {
                    setForm((current) => ({ ...current, [key]: String(value ?? "") }));
                    return;
                  }
                  setCustomFields((current) => ({ ...current, [key]: value }));
                }}
                renderField={(field) => {
                  if (field.key === inviteTemplateField?.key && !canInviteEmployee) {
                    return (
                      <p className="text-xs leading-5 text-slate-600">
                        Login invitations and role assignment are restricted to authorized
                        administrators.
                      </p>
                    );
                  }
                  if (field.key === "staffCategory") {
                    return (
                      <select
                        aria-label={field.label}
                        required={field.required}
                        value={form.staffCategory}
                        onChange={(event) => {
                          const staffCategory = event.target.value as StaffCategory;
                          setForm((current) => ({
                            ...current,
                            staffCategory,
                            staffType: staffCategory === "TEACHING" ? "TEACHER" : "ADMIN_STAFF",
                            designation: "",
                          }));
                        }}
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        <option value="TEACHING">Teaching</option>
                        <option value="NON_TEACHING">Non-teaching</option>
                      </select>
                    );
                  }
                  if (field.key === "staffType") {
                    return (
                      <select
                        aria-label={field.label}
                        required={field.required}
                        value={form.staffType}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            staffType: event.target.value as StaffType,
                          }))
                        }
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        {staffTypes.map(([value, text]) => (
                          <option key={value} value={value}>
                            {text}
                          </option>
                        ))}
                      </select>
                    );
                  }
                  if (field.key === "employmentType") {
                    return (
                      <select
                        required={field.required}
                        value={form.employmentType}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            employmentType: event.target.value as EmploymentType,
                          }))
                        }
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        <option value="FULL_TIME">Full time</option>
                        <option value="PART_TIME">Part time</option>
                        <option value="CONTRACT">Contract</option>
                        <option value="VISITING">Visiting</option>
                      </select>
                    );
                  }
                  if (isDateOfBirthStaffField(field)) {
                    return (
                      <DateInput
                        value={form.dateOfBirth}
                        onChange={(dateOfBirth) =>
                          setForm((current) => ({ ...current, dateOfBirth }))
                        }
                        required={field.required}
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        aria-label={field.label}
                      />
                    );
                  }
                  if (field.key === "primaryCampusId") {
                    return (
                      <select
                        required={field.required}
                        value={form.primaryCampusId}
                        onChange={(event) => {
                          const primaryCampusId = event.target.value;
                          setForm((current) => ({
                            ...current,
                            primaryCampusId,
                            campusIds: primaryCampusId ? [primaryCampusId] : [],
                          }));
                        }}
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        <option value="">Select campus</option>
                        {campuses.map((campus) => (
                          <option key={campus.id} value={campus.id}>
                            {campus.name}
                          </option>
                        ))}
                      </select>
                    );
                  }
                  if (field.key === "roleIds") {
                    if (!canInviteEmployee) {
                      return (
                        <p className="text-xs leading-5 text-slate-600">
                          Staff records can be created here. An authorized administrator must assign
                          a login role and send an invitation.
                        </p>
                      );
                    }
                    return (
                      <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                        {roles.map((role) => (
                          <label key={role.id} className="flex items-start gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={form.roleIds.includes(role.id)}
                              onChange={(event) =>
                                setForm((current) => ({
                                  ...current,
                                  roleIds: event.target.checked
                                    ? [...new Set([...current.roleIds, role.id])]
                                    : current.roleIds.filter((id) => id !== role.id),
                                }))
                              }
                            />
                            <span>
                              <strong className="block text-slate-800">{role.name}</strong>
                              <small className="text-slate-500">{role.description}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    );
                  }
                  return null;
                }}
              />

              {!template.fields.some(isDateOfBirthStaffField) && (
                <div className="max-w-sm space-y-1.5">
                  <Label htmlFor="staff-date-of-birth">Date of birth (optional)</Label>
                  <DateInput
                    id="staff-date-of-birth"
                    value={form.dateOfBirth}
                    onChange={(dateOfBirth) => setForm((current) => ({ ...current, dateOfBirth }))}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label>Additional campus access</Label>
                <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  {campuses.map((campus) => (
                    <label key={campus.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.campusIds.includes(campus.id)}
                        disabled={campus.id === form.primaryCampusId}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            campusIds: event.target.checked
                              ? [...new Set([...current.campusIds, campus.id])]
                              : current.campusIds.filter((id) => id !== campus.id),
                          }))
                        }
                      />
                      {campus.name}
                    </label>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Provisioning invite */}
              <div className="space-y-4">
                {form.loginEnabled && (
                  <div className="rounded-lg border border-slate-250 bg-slate-50/50 p-4 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="login-email">Login email</Label>
                        <Input
                          id="login-email"
                          required
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="login-scope">Access scope</Label>
                        <select
                          id="login-scope"
                          value={form.scopeType}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              scopeType: e.target.value as "TENANT" | "CAMPUS",
                            })
                          }
                          className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                        >
                          <option value="CAMPUS">Assigned campuses</option>
                          <option value="TENANT">All campuses</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              {/* Form buttons */}
              <div className="flex items-center justify-end gap-3">
                <Button variant="outline" asChild>
                  <Link to={staffDirectoryPath(location.pathname)}>Cancel</Link>
                </Button>
                <Button
                  type="submit"
                  disabled={
                    busy ||
                    !template ||
                    !form.primaryCampusId ||
                    (form.loginEnabled && (!form.email || !form.roleIds.length))
                  }
                >
                  {form.loginEnabled ? (
                    <>
                      <Send size={15} /> Create and send invite
                    </>
                  ) : (
                    <>
                      <Save size={15} /> Create employee
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
