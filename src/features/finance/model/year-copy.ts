import { suggestFeeStructureCopyName } from "./fee-structure-copy-name";
import type {
  FeeConfiguration,
  FeeStructure,
  FeeMapping,
  FeeSchedule,
} from "./fee-configuration.types";
const active = (item: { status: string }) => item.status === "ACTIVE";
const key = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
const charges = (s: FeeStructure) =>
  JSON.stringify(
    s.components.map((c) => [c.feeHeadId, c.amountMinor, c.allocationPriority]).sort(),
  );
const placement = (m: FeeMapping) =>
  [m.target.programId || "", m.target.classId, m.target.sectionId || ""].join("/");
type CopyItem<T> = { source: T; name: string; reuse?: string };
export function scheduleName(s: FeeSchedule, from: string, to: string) {
  return s.pattern === "ANNUAL"
    ? "Annual Fee Schedule " + to
    : suggestFeeStructureCopyName(s.name, from, to);
}
export function planYearCopy(
  source: FeeConfiguration,
  target: FeeConfiguration,
  from: string,
  to: string,
  classes: { id: string; programId: string; name: string }[],
  sections: { id: string; classId: string; name: string }[],
) {
  const issues = new Set<string>();
  const structures: CopyItem<FeeStructure>[] = [];
  const schedules: CopyItem<FeeSchedule>[] = [];
  const mappings: FeeMapping[] = [];
  const heads = new Set(target.feeHeads.filter(active).map((h) => h.id));
  if (from === to) issues.add("Choose a different academic year.");
  for (const s of source.structures.filter(active)) {
    if (!s.components.length || s.components.some((c) => !heads.has(c.feeHeadId)))
      issues.add(s.name + " needs active fee heads.");
    const name = suggestFeeStructureCopyName(s.name, from, to);
    const matches = target.structures.filter((t) => key(t.name) === key(name));
    const existing = matches[0];
    if (
      matches.length > 1 ||
      (existing && (!active(existing) || charges(existing) !== charges(s))) ||
      structures.some((t) => key(t.name) === key(name))
    )
      issues.add("Conflicting fee structure \u2014 " + name);
    structures.push({ source: s, name, ...(existing ? { reuse: existing.id } : {}) });
  }
  const sourceSchedules = source.schedules.filter(active);
  for (const s of sourceSchedules) {
    const individual =
      s.pattern === "ANNUAL" && sourceSchedules.filter((x) => x.pattern === "ANNUAL").length > 1;
    const name = individual
      ? suggestFeeStructureCopyName(s.name, from, to)
      : scheduleName(s, from, to);
    const matches = target.schedules.filter((t) => key(t.name) === key(name));
    const existing = matches[0];
    if (
      matches.length > 1 ||
      (existing &&
        (!active(existing) ||
          existing.pattern !== s.pattern ||
          existing.collectionPolicy !== s.collectionPolicy)) ||
      schedules.some((t) => key(t.name) === key(name))
    )
      issues.add("Conflicting schedule \u2014 " + name);
    schedules.push({ source: s, name, ...(existing ? { reuse: existing.id } : {}) });
  }
  const seen = new Set<string>();
  for (const m of source.mappings.filter(active)) {
    const c = classes.find((c) => c.id === m.target.classId);
    const section = sections.find((s) => s.id === m.target.sectionId && s.classId === c?.id);
    const st = structures.find((t) => t.source.id === m.structureId);
    const sc = schedules.find((t) => t.source.id === m.scheduleId);
    if (
      !c ||
      (m.target.programId && m.target.programId !== c.programId) ||
      (m.target.sectionId && !section) ||
      !st ||
      !sc
    ) {
      issues.add(
        "Check the active class, section, structure and schedule for " +
          (c?.name || st?.source.name || "a source mapping") +
          ".",
      );
      continue;
    }
    const existing = target.mappings.filter((t) => active(t) && placement(m) === placement(t));
    if (
      seen.has(placement(m)) ||
      existing.length > 1 ||
      existing.some((t) => t.structureId !== st.reuse || t.scheduleId !== sc.reuse)
    )
      issues.add("Conflicting mapping for " + c.name + " " + (section?.name || ""));
    seen.add(placement(m));
    if (!existing.length) mappings.push(m);
  }
  const counts = [
    structures.filter((s) => !s.reuse).length,
    schedules.filter((s) => !s.reuse).length,
    mappings.length,
  ];
  return {
    structures,
    schedules,
    mappings,
    issues: [...issues],
    counts,
    hasNew: counts.some(Boolean),
  };
}
