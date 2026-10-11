import { Fragment, useState } from "react";
import { Scissors } from "lucide-react";

export interface FeeReceiptData {
  institution: {
    trust?: string;
    name: string;
    campusName: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    affiliation: string;
    logoUrl?: string;
  };
  receipt: {
    titleBanner?: string;
    number: string;
    date: string;
    mode: string;
    reference: string;
    collectedBy: string;
  };
  student: {
    name: string;
    dateOfBirth?: string;
    admissionNumber: string;
    registrationNumber: string;
    className: string;
    sectionName: string;
    academicYear: string;
    campusName: string;
  };
  payment?: {
    bankOrUpi?: string;
    receivedBy?: string;
    note?: string;
  };
  feeItems: Array<{
    slNo: number;
    feeHead: string;
    feeOrderNo: string;
    totalAmount: number;
    previousPaid: number;
    paidNow: number;
    balance: number;
  }>;
  summary: {
    totalOrderAmount: number;
    totalPaidBefore: number;
    paidNow: number;
    balanceAmount: number;
    amountInWords: string;
  };
  footerNote?: string;
  signatureLabel?: string;
}

const fmt = (num: number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

export function SingleReceiptCopy({
  data,
  copyType,
}: {
  data: FeeReceiptData;
  copyType: "STUDENT COPY" | "OFFICE COPY";
}) {
  const isOffice = copyType === "OFFICE COPY";
  const headerBg = isOffice ? "bg-emerald-900" : "bg-slate-900";
  const badgeBg = isOffice ? "bg-emerald-800" : "bg-brand-900";

  return (
    <div className="relative min-w-0 border border-slate-300 bg-white p-3 shadow-2xs text-[10px] leading-tight space-y-2.5 font-sans w-full print:break-inside-avoid">
      {/* Top Floating Copy Badge */}
      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
        <span
          className={`px-3 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wider text-white shadow-2xs ${badgeBg}`}
        >
          {copyType}
        </span>
      </div>

      {/* Institution Brand Header */}
      <header className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2 border-b border-slate-200 pb-2 text-center">
        <div className="flex h-11 w-11 items-center justify-center overflow-hidden">
          {data.institution.logoUrl ? (
            <img
              src={data.institution.logoUrl}
              alt={`${data.institution.name} logo`}
              className="max-h-11 max-w-11 object-contain"
            />
          ) : null}
        </div>

        {/* Institution Info */}
        <div className="flex-1 space-y-0.5">
          {data.institution.trust ? (
            <p className="text-[8px] font-semibold text-slate-600">{data.institution.trust}</p>
          ) : null}
          <h1 className="text-xs font-black tracking-tight text-slate-900 uppercase">
            {data.institution.name}
          </h1>
          <p className="text-[11px] font-bold text-slate-800">{data.institution.campusName}</p>
          <p className="text-[9.5px] text-slate-500 font-medium">{data.institution.address}</p>
          <p className="text-[9px] text-slate-600 font-medium">
            📞 {data.institution.phone} &nbsp; ✉ {data.institution.email} &nbsp; 🌐{" "}
            {data.institution.website}
          </p>
          <p className="text-[8.5px] font-bold text-slate-700 pt-0.5">
            {data.institution.affiliation}
          </p>
        </div>
        <div aria-hidden="true" />
      </header>

      {/* RECEIPT Banner */}
      <div className="text-center">
        <span
          className={`inline-block px-8 py-0.5 text-[11px] font-black tracking-widest text-white rounded-md uppercase ${headerBg}`}
        >
          {data.receipt.titleBanner || "RECEIPT"}
        </span>
      </div>

      {/* Student and receipt metadata: same four-row table as the HTML print design. */}
      <table className="w-full table-fixed border-collapse border border-slate-300 text-[8px]">
        <tbody>
          {[
            [
              ["Student Name", data.student.name],
              ["Receipt No.", data.receipt.number],
            ],
            [
              ["Date of Birth", data.student.dateOfBirth || "-"],
              ["Payment Date", data.receipt.date],
            ],
            [
              ["Admission No.", data.student.admissionNumber],
              ["Collected By", data.receipt.collectedBy],
            ],
            [
              ["Class / Section", `${data.student.className} – ${data.student.sectionName}`],
              ["Academic Year", data.student.academicYear],
            ],
          ].map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map(([label, value], cellIndex) => (
                <Fragment key={label}>
                  <td className="w-[18%] border border-slate-300 bg-slate-50 px-2 py-1 font-semibold text-slate-600">
                    {label}
                  </td>
                  <td
                    className={`w-[32%] border border-slate-300 px-2 py-1 font-bold text-slate-900 ${label === "Receipt No." ? "text-rose-700" : ""}`}
                  >
                    {value || "-"}
                  </td>
                </Fragment>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* FEE DETAILS Table */}
      <div className="space-y-1">
        <div
          className={`px-2.5 py-0.5 rounded text-white font-extrabold text-[9px] uppercase tracking-wider ${headerBg}`}
        >
          FEE PARTICULARS
        </div>
        <table className="w-full border-collapse border border-slate-200 text-[9.5px]">
          <thead>
            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[8.5px]">
              <th className="border-r border-slate-200 py-1 px-1 text-center w-7">Sl.No.</th>
              <th className="border-r border-slate-200 py-1 px-1.5 text-left">Fee Head</th>
              <th className="border-r border-slate-200 py-1 px-1.5 text-right">Total Amount (₹)</th>
              <th className="border-r border-slate-200 py-1 px-1.5 text-right">
                Previous Paid (₹)
              </th>
              <th className="border-r border-slate-200 py-1 px-1.5 text-right">Paid Now (₹)</th>
              <th className="py-1 px-1.5 text-right">Balance (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-800">
            {data.feeItems.map((item) => (
              <tr key={item.slNo} className="hover:bg-slate-50">
                <td className="border-r border-slate-200 py-1 px-1 text-center font-bold">
                  {item.slNo}
                </td>
                <td className="border-r border-slate-200 py-1 px-1.5 font-bold">{item.feeHead}</td>
                <td className="border-r border-slate-200 py-1 px-1.5 text-right font-medium">
                  {fmt(item.totalAmount)}
                </td>
                <td className="border-r border-slate-200 py-1 px-1.5 text-right font-medium">
                  {fmt(item.previousPaid)}
                </td>
                <td className="border-r border-slate-200 py-1 px-1.5 text-right font-extrabold text-slate-900">
                  {fmt(item.paidNow)}
                </td>
                <td className="py-1 px-1.5 text-right font-bold text-slate-700">
                  {fmt(item.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-extrabold text-slate-800">
              <td className="border border-slate-300 px-1 py-1" />
              <td className="border border-slate-300 px-1.5 py-1">Total</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right">
                {fmt(data.feeItems.reduce((sum, item) => sum + item.totalAmount, 0))}
              </td>
              <td className="border border-slate-300 px-1.5 py-1 text-right">
                {fmt(data.feeItems.reduce((sum, item) => sum + item.previousPaid, 0))}
              </td>
              <td className="border border-slate-300 px-1.5 py-1 text-right">
                {fmt(data.feeItems.reduce((sum, item) => sum + item.paidNow, 0))}
              </td>
              <td className="border border-slate-300 px-1.5 py-1 text-right">
                {fmt(data.feeItems.reduce((sum, item) => sum + item.balance, 0))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Four-cell totals strip from the supplied HTML design. */}
      <dl className="grid grid-cols-4 overflow-hidden rounded border border-slate-300 text-center">
        {[
          ["Total Fee", data.summary.totalOrderAmount],
          ["Total Paid (Before)", data.summary.totalPaidBefore],
          ["Paid (Now)", data.summary.paidNow],
          ["Balance", data.summary.balanceAmount],
        ].map(([label, amount], index) => (
          <div
            key={label}
            className={`border-l first:border-l-0 border-slate-300 ${index === 2 ? "bg-slate-50" : ""}`}
          >
            <dt className="border-b border-slate-300 bg-slate-100 px-1 py-1 text-[6px] font-extrabold uppercase tracking-wide text-slate-700">
              {label}
            </dt>
            <dd
              className={`whitespace-nowrap px-1 py-2 text-[9px] font-extrabold ${index === 3 ? "text-red-700" : "text-slate-900"}`}
            >
              ₹ {fmt(Number(amount))}
            </dd>
          </div>
        ))}
      </dl>

      <p className="border border-l-2 border-slate-300 border-l-slate-700 bg-slate-50 px-2 py-1 text-[7px] italic">
        <strong className="mr-1 not-italic uppercase tracking-wide text-slate-600">
          Amount in words
        </strong>
        {data.summary.amountInWords}
      </p>

      <div className="space-y-1">
        <div
          className={`rounded px-2.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-white ${headerBg}`}
        >
          Payment Details
        </div>
        <div className="grid grid-cols-3 gap-0 text-[8px]">
          {[
            ["Mode", data.receipt.mode],
            ["Bank / UPI", data.payment?.bankOrUpi || "-"],
            ["Date", data.receipt.date],
            ["Received By", data.payment?.receivedBy || data.receipt.collectedBy],
            ["Paid Amount", `₹ ${fmt(data.summary.paidNow)}`],
            ["Reference / UTR", data.receipt.reference || "-"],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 border border-slate-300 px-2 py-1.5">
              <span className="block text-[6px] font-bold uppercase tracking-wider text-slate-500">
                {label}
              </span>
              <span className="block truncate font-semibold text-slate-800">{value || "-"}</span>
            </div>
          ))}
        </div>
        {data.payment?.note ? (
          <p className="border border-slate-300 px-2 py-1 text-[7px]">Note: {data.payment.note}</p>
        ) : null}
      </div>

      {/* Footer */}
      <footer className="pt-2 flex items-end justify-between border-t border-slate-200 text-[8.5px] text-slate-500">
        <p className="font-semibold text-slate-600 max-w-[240px] leading-tight">
          {data.footerNote ||
            "Note: This is a computer generated receipt and does not require any signature."}
        </p>
        <div className="text-center font-bold text-slate-800 border-t border-slate-400 pt-0.5 w-28">
          {data.signatureLabel || "Authorized Signatory"}
        </div>
      </footer>
    </div>
  );
}

export function DualFeeReceiptView({ data }: { data: FeeReceiptData }) {
  const [activeTab, setActiveTab] = useState<"STUDENT" | "OFFICE" | "DUAL">("STUDENT");

  return (
    <div className="space-y-4">
      {/* View Switcher Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 pb-3">
        <div className="flex gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("STUDENT")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === "STUDENT"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Student Copy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("OFFICE")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === "OFFICE"
                ? "bg-emerald-800 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Office Copy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("DUAL")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === "DUAL" ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Both Copies · A4 Landscape
          </button>
        </div>
      </div>

      {/* Rendered Views */}
      {activeTab === "STUDENT" && <SingleReceiptCopy data={data} copyType="STUDENT COPY" />}
      {activeTab === "OFFICE" && <SingleReceiptCopy data={data} copyType="OFFICE COPY" />}
      {activeTab === "DUAL" && (
        <div className="w-full min-w-[720px] grid grid-cols-2 gap-3 relative print:min-w-0 print:gap-2">
          <SingleReceiptCopy data={data} copyType="STUDENT COPY" />
          <div className="hidden lg:flex absolute left-1/2 top-0 bottom-0 -translate-x-1/2 flex-col items-center justify-between pointer-events-none py-4">
            <div className="w-px h-full border-r-2 border-dashed border-slate-300" />
            <div className="my-2 p-1 rounded-full bg-slate-100 border border-slate-300 text-slate-600">
              <Scissors size={14} />
            </div>
            <div className="w-px h-full border-r-2 border-dashed border-slate-300" />
          </div>
          <SingleReceiptCopy data={data} copyType="OFFICE COPY" />
        </div>
      )}
    </div>
  );
}
