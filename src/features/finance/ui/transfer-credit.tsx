const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function TransferCredit({
  minor,
  residual,
  compact = false,
  included = false,
}: {
  compact?: boolean;
  included?: boolean;
  minor?: number | null | undefined;
  residual?: number | null | undefined;
}) {
  if (!minor && !residual) return null;
  return (
    <span className="block text-xs font-medium text-blue-700">
      {minor && minor > 0 ? (
        <>
          <span className="block whitespace-normal">
            {included ? "Includes transfer credit" : "Transfer credit"} {inr.format(minor / 100)}
          </span>
          {!compact && (
            <span className="mt-0.5 block max-w-52 whitespace-normal font-normal leading-4 text-slate-600">
              Paid at the previous campus and applied to this fee.
            </span>
          )}
        </>
      ) : null}
      {residual ? (
        <span className="block text-amber-800">Unapplied credit {inr.format(residual / 100)}</span>
      ) : null}
    </span>
  );
}
