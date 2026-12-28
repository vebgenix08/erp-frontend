const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function TransferCredit({
  minor,
  residual,
}: {
  minor?: number | null | undefined;
  residual?: number | null | undefined;
}) {
  if (!minor && !residual) return null;
  return (
    <span className="block text-xs font-medium text-blue-700">
      {minor ? <span className="block">Transfer credit {inr.format(minor / 100)}</span> : null}
      {residual ? (
        <span className="block text-amber-800">Unapplied credit {inr.format(residual / 100)}</span>
      ) : null}
    </span>
  );
}
