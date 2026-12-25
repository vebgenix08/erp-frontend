import { useContext, useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button } from "../../../shared/ui/button";
import { InstitutionLetterhead } from "../../tenant-settings/model/institution-letterhead";
import "./result-statement.css";

export type AcademicDocumentOrigin = {
  campus?: string | null | undefined;
  address?: string | null | undefined;
  year?: string | null | undefined;
};

export function AcademicLetterhead({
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
  const institution = name?.trim() || campus?.trim();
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
          {address && <p className="document-address">{address}</p>}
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
}: {
  name: string;
  registration: string;
  group?: string | undefined;
  roll?: string | null | undefined;
  period?: string;
  issued?: string;
  photo?: boolean;
}) {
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
          Candidate
          <br />
          photograph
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
  const [pending, setPending] = useState(false);
  async function print() {
    setPending(true);
    try {
      const images = Array.from(
        document.querySelectorAll<HTMLImageElement>(".statement-dialog .document-mast img"),
      );
      await Promise.allSettled([document.fonts?.ready, ...images.map((img) => img.decode?.())]);
      if (document.querySelector(".statement-dialog")) window.print();
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <style>{"@media print { @page {size:A4 portrait; margin:12mm;} }"}</style>
      <Button type="button" disabled={pending || disabled} onClick={() => void print()}>
        <Printer aria-hidden />
        {pending ? "Preparing…" : "Print / Save PDF"}
      </Button>
    </>
  );
}
