import { useContext, useState, type ReactNode } from "react";
import type { AcademicDocumentOrigin } from "../model/document-origin";
export type { AcademicDocumentOrigin } from "../model/document-origin";
import { Printer } from "lucide-react";
import { Button } from "../../../shared/ui/button";
import { InstitutionLetterhead } from "../../tenant-settings/model/institution-letterhead";
import "./result-statement.css";

export function AcademicLetterhead({
  institutionName,
  contactEmail,
  contactPhone,
  affiliationName,
  affiliationNumber,
  curriculum,
  campus,
  address,
  year,
  exam,
  title,
  state,
}: AcademicDocumentOrigin & {
  exam: string;
  title: string;
  state: ReactNode;
}) {
  const { name, logoUrl } = useContext(InstitutionLetterhead);
  const [failed, setFailed] = useState<string>();
  const knownBoards: Record<string, string> = {
    CBSE: "CBSE",
    ICSE: "ICSE",
    CISCE: "CISCE",
    IB: "International Baccalaureate",
    KARNATAKA_STATE_BOARD: "Karnataka State Board",
  };
  const board = affiliationName?.trim() || knownBoards[curriculum?.toUpperCase() ?? ""];
  const affiliation = [
    board && !/^(?:independent|unspecified|other|n[./]?a)$/i.test(board)
      ? "Affiliated to " + board
      : null,
    affiliationNumber?.trim() ? "Affiliation No. " + affiliationNumber.trim() : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const contact = [contactPhone?.trim(), contactEmail?.trim()].filter(Boolean).join(" · ");
  const institution = institutionName?.trim() || name?.trim() || campus?.trim();
  const distinctCampus =
    campus?.trim() && campus.trim().toLowerCase() !== institution?.toLowerCase();
  return (
    <header className="document-head">
      <div className="document-mast">
        {logoUrl && logoUrl !== failed && (
          <img alt="" src={logoUrl} width="76" height="76" onError={() => setFailed(logoUrl)} />
        )}
        <div>
          {institution && <p className="document-institution">{institution}</p>}
          {distinctCampus && <p className="document-campus">{campus}</p>}
          {affiliation && <p className="document-address">{affiliation}</p>}
          {address && <p className="document-address">{address}</p>}
          {contact && <p className="document-address">{contact}</p>}
        </div>
      </div>
      <div className="document-edition">
        <span>
          {year && (
            <>
              Academic year{" "}
              <b>
                {year
                  .replace(/^academic year\s*/i, "")
                  .replace(/^(\d{4})\s*[-–/]\s*(\d{4})$/, (whole, start, end) =>
                    Number(start) + 1 === Number(end) ? start + "–" + end.slice(-2) : whole,
                  )}
              </b>
            </>
          )}
        </span>
        {state}
      </div>
      <h2>{title}</h2>
      <p className="document-exam">{exam}</p>
    </header>
  );
}

export function CandidateIdentity({
  name,
  registration,
  group,
  roll,
  period,
  issued,
  photo,
  photoUrl,
}: {
  name: string;
  registration: string;
  group?: string | undefined;
  roll?: string | null | undefined;
  period?: string;
  issued?: string;
  photo?: boolean;
  photoUrl?: string | null | undefined;
}) {
  const [failedPortrait, setFailedPortrait] = useState<string>();
  const pairs = [
    ["Student name", name],
    ["Register no.", registration],
    ["Class / Programme", group],
    ["Roll no.", roll],
    ["Attendance period", period],
    ["Issued on", issued],
  ].filter(([, v]) => v);
  return (
    <div className="document-identity">
      <dl>
        {pairs.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {photo && (
        <div className="document-photo">
          {photoUrl && failedPortrait !== photoUrl ? (
            <img
              alt="Student photograph"
              src={photoUrl}
              referrerPolicy="no-referrer"
              onError={() => setFailedPortrait(photoUrl)}
            />
          ) : (
            <>
              Candidate
              <br />
              photograph
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function DocumentSignatures({
  labels,
  registration,
  exam,
}: {
  labels: string[];
  registration: string;
  exam: string;
}) {
  return (
    <footer className="document-foot">
      <div className="document-signatures">
        {labels.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
      <div className="document-end">
        <span>{exam}</span>
        <b>{registration}</b>
      </div>
    </footer>
  );
}

export function PrintDocuments({ disabled = false }: { disabled?: boolean }) {
  const { logoLoading, logoError } = useContext(InstitutionLetterhead);
  const [pending, setPending] = useState(false);
  async function print(button: HTMLButtonElement) {
    const dialog = button.closest(".statement-dialog");
    if (!dialog) return;
    setPending(true);
    try {
      const images = Array.from(
        dialog.querySelectorAll<HTMLImageElement>(".document-mast img,.document-photo img"),
      );
      await Promise.allSettled([document.fonts?.ready, ...images.map((img) => img.decode?.())]);
      if (dialog.isConnected) window.print();
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <style>{"@media print { @page {size:A4 portrait; margin:12mm;} }"}</style>
      {logoError && (
        <span role="status" className="mr-3 self-center text-xs text-amber-800">
          Logo unavailable. Refresh before printing to include it.
        </span>
      )}
      <Button
        type="button"
        disabled={pending || disabled || logoLoading}
        onClick={(event) => void print(event.currentTarget)}
      >
        <Printer aria-hidden />
        {logoLoading ? "Loading letterhead…" : pending ? "Preparing…" : "Print / Save PDF"}
      </Button>
    </>
  );
}
