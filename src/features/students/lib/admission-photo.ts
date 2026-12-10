import type { ApplicationDocumentReference } from "../../admissions/model/application.types";
import type { TenantTemplateField } from "../../tenant-settings/model/settings.types";

export function admissionPhotoFileId(
  documents: ApplicationDocumentReference[] | undefined,
  customFields: Record<string, unknown> | undefined,
) {
  const document = documents?.find((item) =>
    /photo|photograph|picture|image|portrait/i.test(`${item.documentType} ${item.fileName}`),
  );
  if (document?.fileId) return document.fileId;

  const customPhoto = Object.entries(customFields ?? {}).find(
    ([key, value]) =>
      /photo|photograph|image|portrait/i.test(key) &&
      value &&
      typeof value === "object" &&
      "fileId" in value,
  )?.[1] as { fileId?: string } | undefined;
  return customPhoto?.fileId;
}

export function legacyAdmissionPhotoFileId(
  documents: ApplicationDocumentReference[] | undefined,
  customFields: Record<string, unknown> | undefined,
  templateFields: Pick<TenantTemplateField, "key" | "label">[] | undefined,
) {
  const photoField = templateFields?.find((field) =>
    /photo|picture|image|portrait/i.test(`${field.key} ${field.label}`),
  );
  if (!photoField) return undefined;

  const value = customFields?.[photoField.key];
  if (value && typeof value === "object" && "fileId" in value) {
    const fileId = (value as { fileId?: unknown }).fileId;
    if (typeof fileId === "string" && fileId) return fileId;
  }

  return documents?.find((item) => item.documentType === photoField.key)?.fileId;
}

export function hasOpaqueAdmissionFileField(
  documents: ApplicationDocumentReference[] | undefined,
  customFields: Record<string, unknown> | undefined,
) {
  return Boolean(
    documents?.some((item) => /^application\.[a-z0-9_-]+$/i.test(item.documentType)) ||
      Object.entries(customFields ?? {}).some(
        ([key, value]) =>
          /^application\.[a-z0-9_-]+$/i.test(key) &&
          value !== null &&
          typeof value === "object" &&
          "fileId" in value,
      ),
  );
}
