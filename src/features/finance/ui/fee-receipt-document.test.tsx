import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DualFeeReceiptView, type FeeReceiptData } from "./fee-receipt-document";

const receipt: FeeReceiptData = {
  institution: {
    trust: "Vebgenix Education Trust",
    name: "Vebgenix Academy",
    campusName: "Central Campus",
    address: "Bengaluru",
    phone: "0800000000",
    email: "office@example.edu",
    website: "",
    affiliation: "",
    logoUrl: "https://files.example.edu/logo.png",
  },
  receipt: {
    titleBanner: "Fee Receipt",
    number: "RCP-000001",
    date: "11 Oct 2026",
    mode: "UPI",
    reference: "UTR-0001",
    collectedBy: "Finance Officer",
  },
  student: {
    name: "Aarav Sharma",
    dateOfBirth: "10 Jan 2015",
    admissionNumber: "ADM-0001",
    registrationNumber: "REG-0001",
    className: "Grade 5",
    sectionName: "A",
    academicYear: "2026-27",
    campusName: "Central Campus",
  },
  feeItems: [
    {
      slNo: 1,
      feeHead: "Tuition Fee",
      feeOrderNo: "FEE-0001",
      totalAmount: 1000,
      previousPaid: 0,
      paidNow: 500,
      balance: 500,
    },
  ],
  summary: {
    totalOrderAmount: 1000,
    totalPaidBefore: 0,
    paidNow: 500,
    balanceAmount: 500,
    amountInWords: "Five Hundred Rupees Only",
  },
  accentColor: "#176b55",
};

describe("fee receipt preview", () => {
  it("uses the supplied HTML layout and keeps a single copy half-sheet sized", () => {
    render(<DualFeeReceiptView data={receipt} />);

    const preview = screen.getByTitle("student fee receipt template preview");
    const studentDocument = preview.getAttribute("srcdoc") ?? "";
    expect(studentDocument).toContain(".sheet.is-single > .copy");
    expect(studentDocument).toContain("--accent: #1e293b");
    expect(studentDocument).not.toContain("--accent: #176b55");
    expect(studentDocument).toContain("background: #334155");
    expect(studentDocument).toContain(receipt.institution.logoUrl);
    expect(studentDocument).toContain("Date of Birth");
    expect(studentDocument).not.toContain("Fee Order No.");

    fireEvent.click(screen.getByRole("button", { name: "Both Copies · A4 Landscape" }));
    const bothDocument =
      screen.getByTitle("Two-copy fee receipt template preview").getAttribute("srcdoc") ?? "";
    expect(bothDocument).toContain('renderCopy("Student Copy", "student")');
    expect(bothDocument).toContain('renderCopy("Office Copy", "office")');
    expect(bothDocument).toContain('<div class="cut" aria-hidden="true"></div>');
  });

  it("fits the receipt action preview into a compact landscape viewport", () => {
    render(<DualFeeReceiptView data={receipt} compact showModeControls={false} />);

    const preview = screen.getByTitle("student fee receipt template preview");
    expect(preview.getAttribute("srcdoc")).toContain(".toolbar{display:none!important}");
    expect(preview.getAttribute("style")).toContain("scale(0.74)");
    expect(preview.className).toContain("w-[1122px]");
  });
});
