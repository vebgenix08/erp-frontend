import { describe, expect, it } from "vitest";
import {
  admissionPhotoFileId,
  hasOpaqueAdmissionFileField,
  legacyAdmissionPhotoFileId,
} from "./admission-photo";

describe("admission photo lookup", () => {
  it("uses the template label when the uploaded filename has no photo hint", () => {
    expect(
      admissionPhotoFileId(
        [
          {
            fileId: "photo-file-1",
            documentType: "Student Photo",
            fileName: "Aarav Kishan Rao - Student Photo - 20261210.png",
          },
        ],
        {},
      ),
    ).toBe("photo-file-1");
  });

  it("does not treat an unrelated application attachment as the profile photo", () => {
    expect(
      admissionPhotoFileId(
        [{ fileId: "birth-file-1", documentType: "Birth Certificate", fileName: "scan.pdf" }],
        {},
      ),
    ).toBeUndefined();
  });

  it("recognizes image labels used by admission templates", () => {
    expect(
      admissionPhotoFileId(
        [{ fileId: "photo-file-2", documentType: "Student Image", fileName: "student.png" }],
        {},
      ),
    ).toBe("photo-file-2");
  });

  it("supports legacy photo fields stored in application custom fields", () => {
    expect(admissionPhotoFileId([], { "Student Photo": { fileId: "legacy-photo-file" } })).toBe(
      "legacy-photo-file",
    );
  });

  it("resolves legacy opaque attachment keys through the application's template", () => {
    expect(
      legacyAdmissionPhotoFileId(
        [{ fileId: "legacy-photo-file", documentType: "application.af8", fileName: "avatar.png" }],
        { "application.af8": { fileId: "legacy-photo-file", fileName: "avatar.png" } },
        [{ key: "application.af8", label: "Student Photo" }],
      ),
    ).toBe("legacy-photo-file");
  });

  it("only requests legacy template lookup when an opaque application upload exists", () => {
    expect(
      hasOpaqueAdmissionFileField(
        [{ fileId: "legacy-file", documentType: "application.af8", fileName: "avatar.png" }],
        {},
      ),
    ).toBe(true);
    expect(
      hasOpaqueAdmissionFileField(
        [{ fileId: "document-file", documentType: "Birth Certificate", fileName: "birth.pdf" }],
        {},
      ),
    ).toBe(false);
  });
});
