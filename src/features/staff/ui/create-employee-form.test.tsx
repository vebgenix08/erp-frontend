import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listIdentityRoles } from "../../access-control/api/access.api";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import type {
  TenantTemplate,
  TenantTemplateField,
} from "../../tenant-settings/model/settings.types";
import { CreateEmployeeForm } from "./create-employee-form";

vi.mock("../../access-control/api/access.api", () => ({ listIdentityRoles: vi.fn() }));
vi.mock("../../tenant-settings/api/settings.api", () => ({ listTenantTemplates: vi.fn() }));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: null }),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    campuses: [{ id: "campus-1", name: "Kaveri Learning Campus" }],
    selectedCampus: { id: "campus-1", name: "Kaveri Learning Campus" },
  }),
}));
vi.mock("../../tenant-settings/ui/template-fields", () => ({
  TemplateFields: ({
    template,
    renderField,
  }: {
    template: TenantTemplate;
    renderField?: (field: TenantTemplateField) => ReactNode;
  }) => (
    <div>
      {template.fields.map((field) => (
        <div key={field.key} data-testid={`template-field-${field.key}`}>
          <span>{field.label}</span>
          {renderField?.(field)}
          <output data-testid={`template-options-${field.key}`}>
            {(field.options ?? []).join("|")}
          </output>
        </div>
      ))}
    </div>
  ),
}));
vi.mock("../api/staff.api", () => ({ createEmployee: vi.fn() }));
vi.mock("../../storage/api/files.api", () => ({ deleteFile: vi.fn(), uploadFile: vi.fn() }));
vi.mock("../../../shared/navigation/unsaved-changes", () => ({
  useUnsavedChanges: () => ({ runWithoutPrompt: (action: () => void) => action() }),
}));

const staffTemplate: TenantTemplate = {
  id: "staff-template-1",
  tenantId: "tenant-1",
  name: "Staff Onboarding Form",
  templateType: "FORM",
  status: "PUBLISHED",
  version: 1,
  publishedVersion: 1,
  layout: "STAFF_ONBOARDING",
  sections: [],
  fields: [],
  requiredSystemKeys: [],
  createdAt: "2026-12-09T00:00:00.000Z",
  updatedAt: "2026-12-09T00:00:00.000Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function renderForm() {
  return render(
    <MemoryRouter>
      <CreateEmployeeForm />
    </MemoryRouter>,
  );
}

describe("CreateEmployeeForm configuration loading", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it("shows a loading state until role and template requests finish", async () => {
    const roles = deferred<Awaited<ReturnType<typeof listIdentityRoles>>>();
    const templates = deferred<Awaited<ReturnType<typeof listTenantTemplates>>>();
    vi.mocked(listIdentityRoles).mockReturnValue(roles.promise);
    vi.mocked(listTenantTemplates).mockReturnValue(templates.promise);

    renderForm();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading the staff form and available roles",
    );
    expect(
      screen.queryByText(/published staff onboarding form is required/i),
    ).not.toBeInTheDocument();

    await act(async () => {
      roles.resolve([]);
      templates.resolve([staffTemplate]);
    });

    expect(await screen.findByText("Staff Onboarding Form · version 1")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps the published form available when loading roles fails", async () => {
    vi.mocked(listIdentityRoles).mockRejectedValue(new Error("Role service unavailable"));
    vi.mocked(listTenantTemplates).mockResolvedValue([staffTemplate]);

    renderForm();

    expect(await screen.findByText("Staff Onboarding Form · version 1")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load available roles. Refresh the page before sending an invite.",
    );
  });

  it("shows setup guidance only after the template request confirms no published form exists", async () => {
    vi.mocked(listIdentityRoles).mockResolvedValue([]);
    vi.mocked(listTenantTemplates).mockResolvedValue([]);

    renderForm();

    expect(
      await screen.findByText(
        "A published staff onboarding form is required before adding an employee.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open staff onboarding templates" })).toHaveAttribute(
      "href",
      "/admin/setup/templates",
    );
  });

  it("uses one controlled date-of-birth input when the template uses an alias key", async () => {
    vi.mocked(listIdentityRoles).mockResolvedValue([]);
    vi.mocked(listTenantTemplates).mockResolvedValue([
      {
        ...staffTemplate,
        fields: [
          {
            key: "date_of_birth",
            label: "Date of Birth",
            type: "date",
            order: 1,
            required: false,
            visible: true,
            scope: "BOTH",
          },
        ],
      },
    ]);

    renderForm();
    const input = await screen.findByLabelText("Date of Birth");

    expect(screen.queryByLabelText("Date of birth (optional)")).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Date of Birth")).toHaveLength(1);

    fireEvent.input(input, { target: { value: "02/01/2000" } });
    expect(input).toHaveValue("02/01/2000");
    fireEvent.blur(input);
    expect(input).toHaveValue("02/01/2000");
  });

  it("uses a neutral staff-profile label and category-specific designation choices", async () => {
    vi.mocked(listIdentityRoles).mockResolvedValue([]);
    vi.mocked(listTenantTemplates).mockResolvedValue([
      {
        ...staffTemplate,
        fields: [
          {
            key: "staffCategory",
            label: "Staff Category",
            type: "select",
            order: 1,
            required: true,
            visible: true,
            scope: "BOTH",
          },
          {
            key: "staffType",
            label: "Teaching Profile",
            type: "select",
            order: 2,
            required: true,
            visible: true,
            scope: "BOTH",
          },
          {
            key: "designation",
            label: "Designation",
            type: "select",
            order: 3,
            required: true,
            visible: true,
            scope: "BOTH",
          },
        ],
      },
    ]);

    renderForm();

    expect(await screen.findByText("Staff Onboarding Form · version 1")).toBeInTheDocument();
    expect(screen.getByTestId("template-field-staffType")).toHaveTextContent("Staff profile");
    expect(screen.getByTestId("template-field-staffType")).not.toHaveTextContent(
      "Teaching Profile",
    );
    expect(screen.getByTestId("template-options-designation")).toHaveTextContent("Principal");

    const categoryInputs = screen.getAllByLabelText("Staff Category");
    fireEvent.change(categoryInputs[categoryInputs.length - 1]!, {
      target: { value: "NON_TEACHING" },
    });

    expect(screen.getByTestId("template-options-staffType")).toHaveTextContent(
      "Administrative staff|Support staff|Other",
    );
    const nonTeachingDesignations = screen.getByTestId("template-options-designation");
    expect(nonTeachingDesignations).toHaveTextContent("Librarian");
    expect(nonTeachingDesignations).toHaveTextContent("HR Manager");
    expect(nonTeachingDesignations).toHaveTextContent("Transport Manager");
    expect(nonTeachingDesignations).toHaveTextContent("Hostel Warden");
    expect(nonTeachingDesignations).not.toHaveTextContent("Principal");
  });
});
