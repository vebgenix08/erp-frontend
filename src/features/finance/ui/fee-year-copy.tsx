import { useRef, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { friendlyApiMessage } from "../../../shared/api/api-error";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import {
  createFeeStructure,
  createFeeSchedule,
  createFeeMapping,
  getFeeConfiguration,
} from "../api/fee-configuration.api";
import { planYearCopy } from "../model/year-copy";
type Plan = ReturnType<typeof planYearCopy>;
type Props = {
  campusId: string;
  academicYearId: string;
  sourceId: string;
  from: string;
  to: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  done: () => void;
};
export function FeeYearCopy({
  campusId,
  academicYearId,
  sourceId,
  from,
  to,
  busy,
  setBusy,
  done,
}: Props) {
  const [plan, setPlan] = useState<Plan>();
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function reviewOrCopy() {
    if (lock.current || busy || !sourceId || sourceId === academicYearId) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const scope = { campusId, academicYearId };
    try {
      const [source, target, classes, sections] = await Promise.all([
        getFeeConfiguration({ campusId, academicYearId: sourceId }, true),
        getFeeConfiguration(scope, true),
        listClasses(campusId),
        listSections(campusId),
      ]);
      const next = planYearCopy(
        source,
        target,
        from,
        to,
        classes.filter((c) => c.status === "ACTIVE"),
        sections.filter((s) => s.status === "ACTIVE"),
      );
      if (
        !plan ||
        next.issues.length ||
        !next.hasNew ||
        JSON.stringify(next) !== JSON.stringify(plan)
      ) {
        if (plan) setError("Setup changed. Review the latest counts before continuing.");
        setPlan(next);
        return;
      }
      const structures = new Map<string, string>(),
        schedules = new Map<string, string>();
      for (const { reuse, source, name } of next.structures) {
        structures.set(
          source.id,
          reuse ??
            (
              await createFeeStructure({
                ...scope,
                name,
                components: source.components.map(
                  ({ feeHeadId, amountMinor, allocationPriority }) => ({
                    feeHeadId,
                    amountMinor,
                    allocationPriority,
                  }),
                ),
              })
            ).id,
        );
      }
      for (const { reuse, source, name } of next.schedules) {
        schedules.set(
          source.id,
          reuse ??
            (
              await createFeeSchedule({
                ...scope,
                name,
                pattern: source.pattern,
                collectionPolicy: source.collectionPolicy,
              })
            ).id,
        );
      }
      for (const m of next.mappings) {
        const { classId, programId, sectionId } = m.target;
        await createFeeMapping({
          ...scope,
          structureId: structures.get(m.structureId)!,
          scheduleId: schedules.get(m.scheduleId)!,
          target: {
            classId,
            ...(programId ? { programId } : {}),
            ...(sectionId ? { sectionId } : {}),
          },
        });
      }
      done();
    } catch (e) {
      setPlan(undefined);
      setError(
        friendlyApiMessage(e) +
          (plan ? " Review again to resume. Previously saved items are retained." : ""),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-800">
      <h3 className="font-semibold">
        Full year setup / {from} to {to}
      </h3>
      <p>
        Reuse active fee heads and copy active structures, schedules and class or section mappings.
        No student, payment or receipt is copied.
      </p>
      {plan && (
        <>
          <p className="font-semibold">
            {plan.counts[0]} new structures / {plan.counts[1]} new schedules / {plan.counts[2]} new
            mappings
          </p>
          <p>
            Matching items are skipped. New mappings can generate orders for students already
            enrolled in {to}.
          </p>
          {plan.issues.map((issue) => (
            <p key={issue} role="alert" className="text-red-800">
              {issue}
            </p>
          ))}
          {!plan.hasNew && !plan.issues.length && <p role="status">No changes needed.</p>}
        </>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {(!plan || (plan.hasNew && !plan.issues.length)) && (
          <Button disabled={busy} onClick={() => void reviewOrCopy()}>
            {busy ? "Working..." : plan ? "Confirm full year copy" : "Review full year copy"}
          </Button>
        )}
        {plan && (
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => {
              setPlan(undefined);
              setError("");
            }}
          >
            Back
          </Button>
        )}
      </div>
    </section>
  );
}
