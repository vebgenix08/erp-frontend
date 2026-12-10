import { describe, expect, it } from "vitest";
import { studentDocumentDisplayName, studentDocumentUploadName } from "./student-document-name";

describe("student document names", () => {
  it("creates a readable upload name and removes unsafe characters", () => {
    expect(
      studentDocumentUploadName(
        "Anu / Test",
        "Identity proof",
        new Date(2026, 10, 21),
        "aadhar scan.PDF",
      ),
    ).toBe("Anu Test - Identity proof - 20261121.pdf");
  });

  it("strips control characters from names", () => {
    expect(
      studentDocumentUploadName(
        "Anu\u0001 Test",
        "Identity proof",
        new Date(2026, 10, 21),
        "scan.pdf",
      ),
    ).toBe("Anu Test - Identity proof - 20261121.pdf");
  });

  it("displays a stable name from document metadata instead of the original upload name", () => {
    expect(
      studentDocumentDisplayName(
        {
          id: "file-1",
          fileName: "IMG_20261121_whatsapp.jpg",
          contentType: "image/jpeg",
          metadata: { documentLabel: "Student photograph" },
          status: "AVAILABLE",
          scopeType: "STUDENT",
          createdAt: "2026-11-21T04:00:00.000Z",
        },
        "Ananya Rao",
      ),
    ).toBe("Ananya Rao - Student photograph - 20261121.jpg");
  });
});
