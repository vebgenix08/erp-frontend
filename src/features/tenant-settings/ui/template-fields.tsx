import type { TenantTemplate, TenantTemplateField } from "../model/settings.types";
import { Label } from "../../../shared/ui/label";
import { DateInput } from "../../../shared/ui/date-input";
import { useEffect, useState, type ReactNode } from "react";

interface TemplateFieldsProps {
  template: TenantTemplate;
  values: Record<string, unknown>;
  systemKeys: string[];
  scope?: "ENQUIRY" | "APPLICATION" | "BOTH";
  onChange: (key: string, value: unknown) => void;
  renderField?: (field: TenantTemplateField) => ReactNode;
  enforceDeclarations?: boolean;
}

function fieldValue(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function declarationField(field: TenantTemplateField) {
  return /declar|accurate|truth|agree|confirm/i.test(`${field.label} ${field.description ?? ""}`);
}

function PhotoCaptureInput({
  field,
  value,
  required,
  onChange,
}: {
  field: TenantTemplateField;
  value: unknown;
  required: boolean;
  onChange: (value: unknown) => void;
}) {
  const file = value instanceof File ? value : null;
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const isPhoto = /photo|picture|image|portrait/i.test(`${field.key} ${field.label}`);
  return (
    <div className="space-y-2">
      {preview && (
        <img
          src={preview}
          alt={`${field.label} preview`}
          className="h-24 w-24 rounded-lg border object-cover"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          accept={isPhoto ? "image/*" : undefined}
          aria-label={field.label}
          required={required && !file}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
          className="max-w-full flex-1 text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-slate-700"
        />
        {isPhoto && (
          <label className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            Take photo
            <input
              type="file"
              accept="image/*"
              capture="user"
              aria-label={`Take ${field.label}`}
              onChange={(event) => onChange(event.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
        )}
      </div>
      {file && <p className="text-[11px] text-slate-500">Selected: {file.name}</p>}
    </div>
  );
}

function TemplateInput({
  field,
  value,
  onChange,
  required = field.required,
}: {
  field: TenantTemplateField;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
}) {
  const inputClass =
    "flex h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-50";

  if (field.type === "textarea") {
    return (
      <textarea
        aria-label={field.label}
        required={field.required}
        value={fieldValue(value)}
        placeholder={field.placeholder}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        className="flex w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-600 resize-none"
      />
    );
  }

  if (field.type === "select") {
    return (
      <select
        aria-label={field.label}
        required={field.required}
        value={fieldValue(value)}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      >
        <option value="">Select {field.label.toLowerCase()}</option>
        {(field.options ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "radio") {
    return (
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 py-1">
        {(field.options ?? []).map((option) => (
          <label key={option} className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="radio"
              name={field.key}
              checked={value === option}
              onChange={() => onChange(option)}
              className="h-3.5 w-3.5 border-slate-300 text-brand-600 focus:ring-brand-600"
            />
            {option}
          </label>
        ))}
      </div>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 py-1">
        <input
          type="checkbox"
          aria-label={field.label}
          required={required}
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
        />
        <span>{field.description || field.label}</span>
      </label>
    );
  }

  if (field.type === "document") {
    return (
      <PhotoCaptureInput
        field={field}
        value={value}
        required={field.required}
        onChange={onChange}
      />
    );
  }

  if (field.type === "date") {
    return (
      <DateInput
        value={fieldValue(value)}
        required={required}
        onChange={onChange}
        className={inputClass}
        aria-label={field.label}
      />
    );
  }

  const type = field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text";

  return (
    <input
      type={type}
      aria-label={field.label}
      inputMode={field.type === "number" ? "decimal" : undefined}
      required={field.required}
      value={fieldValue(value)}
      placeholder={field.placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={inputClass}
    />
  );
}

export function TemplateFields({
  template,
  values,
  systemKeys,
  scope = "BOTH",
  onChange,
  renderField,
  enforceDeclarations = false,
}: TemplateFieldsProps) {
  const normalizedFields = template.fields.map((field) => {
    if (scope === "APPLICATION" && field.key === "sectionId") {
      return { ...field, required: false };
    }
    if (
      field.key === "parentName" &&
      /^father(?:\s*\/\s*guardian)?\s+name$/i.test(field.label.trim())
    ) {
      return { ...field, label: "Parent / Guardian Name", required: false };
    }
    return field;
  });
  const fields = normalizedFields.filter(
    (field) =>
      field.visible &&
      (!systemKeys.includes(field.key) ||
        Object.prototype.hasOwnProperty.call(values, field.key) ||
        Boolean(renderField)) &&
      (scope === "BOTH" || field.scope === "BOTH" || field.scope === scope),
  );

  const sections: TenantTemplate["sections"] = template.sections.length
    ? template.sections
    : [...new Set(fields.map((field) => field.section || "additional"))].map((key, index) => ({
        key,
        label: key.replaceAll("_", " "),
        order: index + 1,
      }));

  return (
    <div className="space-y-4">
      {sections
        .sort((left, right) => left.order - right.order)
        .map((section) => {
          const sectionFields = fields.filter(
            (field) => (field.section || "additional") === section.key,
          );
          if (!sectionFields.length) return null;

          return (
            <div key={section.key} className="space-y-2.5 pt-1">
              <div className="border-b border-slate-100 pb-1">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {section.label}
                </h4>
                {section.description && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{section.description}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sectionFields
                  .sort((left, right) => left.order - right.order)
                  .map((field) => {
                    const resolvedControl = renderField?.(field);
                    const isWide = field.type === "textarea" || field.type === "document";
                    return (
                      <div
                        key={field.key}
                        className={isWide ? "sm:col-span-2 space-y-1" : "space-y-1"}
                      >
                        <Label className="text-xs font-semibold text-slate-700">
                          {field.label}
                          {field.required && (enforceDeclarations || !declarationField(field)) && (
                            <span className="text-red-500 ml-0.5">*</span>
                          )}
                        </Label>
                        {resolvedControl ?? (
                          <TemplateInput
                            field={field}
                            value={values[field.key]}
                            onChange={(val) => onChange(field.key, val)}
                            required={
                              field.required && (enforceDeclarations || !declarationField(field))
                            }
                          />
                        )}
                        {field.description && field.type !== "checkbox" && (
                          <p className="text-[10px] text-slate-400">{field.description}</p>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          );
        })}
    </div>
  );
}
