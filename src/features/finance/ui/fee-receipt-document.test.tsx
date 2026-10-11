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
};

describe("fee receipt preview", () => {
  it("uses the institution logo and the updated two-copy receipt fields", () => {
    render(<DualFeeReceiptView data={receipt} />);

    expect(screen.getByRole("img", { name: "Vebgenix Academy logo" })).toHaveAttribute(
      "src",
      receipt.institution.logoUrl,
    );
    expect(screen.getByText("Date of Birth")).toBeInTheDocument();
    expect(screen.queryByText("Fee Order No.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Both Copies · A4 Landscape" }));
    expect(screen.getByText("STUDENT COPY")).toBeInTheDocument();
    expect(screen.getByText("OFFICE COPY")).toBeInTheDocument();
    expect(screen.getAllByText("Payment Details")).toHaveLength(2);
  });
});
