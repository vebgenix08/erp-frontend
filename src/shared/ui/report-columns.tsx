import { useState } from "react";
import { Columns3 } from "lucide-react";
import { Button } from "./button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";
import type { ExportColumn } from "../lib/tabular-export";

type Column = { key: string; label: string };
type Row = Record<string, string | number>;
export function asReportDate(value: string | number) {
  if (typeof value !== "string") return;
  const match = /^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec) (\d{4})$/.exec(
    value,
  );
  if (!match && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const day = match
    ? new Date(
        Date.UTC(
          Number(match[3]),
          "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
            .split(" ")
            .indexOf(match[2]!.slice(0, 3)),
          Number(match[1]),
        ),
      )
    : new Date(value + "T00:00:00Z");
  if (
    !Number.isFinite(day.getTime()) ||
    (match ? day.getUTCDate() !== Number(match[1]) : day.toISOString().slice(0, 10) !== value)
  )
    return;
  return day;
}

export function useReportColumns<T extends Row>(
  scope: string,
  columns: Column[],
  rows: T[],
  downloadsOnly = false,
) {
  const [selection, setSelection] = useState<{ scope: string; hidden: string[] }>({
    scope: "",
    hidden: [],
  });
  const [open, setOpen] = useState(false);
  const available = columns.filter(
    (c) =>
      !c.key.startsWith("__") &&
      rows.some((row) => {
        const value = row[c.key];
        return (
          typeof value === "number" ||
          (!!value?.trim() && !["—", "-", "Not available"].includes(value.trim()))
        );
      }),
  );
  const hidden = selection.scope === scope ? selection.hidden : [];
  const retained = available.filter((c) => !hidden.includes(c.key));
  const selected = retained;
  const exportColumns: ExportColumn<T>[] = selected.map(({ key, label }) => ({
    header: label,
    value: (row) => {
      const value = row[key] ?? "";
      if (
        /date|start|end|joined|issued|due|birth|deadline|payment|scheduled|period|submitted|published|created|updated/i.test(
          key + " " + label,
        )
      )
        return asReportDate(value) ?? value;
      return value;
    },
  }));
  const select = (next: string[]) => setSelection({ scope, hidden: next });
  const picker =
    available.length > 1 || (available.length > 0 && !selected.length) ? (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">
            <Columns3 size={16} />
            Columns ({selected.length})
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Report columns</DialogTitle>
            <DialogDescription>
              {downloadsOnly
                ? "Choose fields for your downloads."
                : "Choose fields for the table and downloads."}{" "}
              Fields with no data are omitted.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-2 sm:grid-cols-2">
            {available.map((column) => {
              const checked = selected.includes(column);
              return (
                <label
                  key={column.key}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={checked && selected.length === 1}
                    className="size-4 shrink-0 accent-brand-700"
                    onChange={() =>
                      select(
                        checked
                          ? [...hidden, column.key]
                          : hidden.filter((key) => key !== column.key),
                      )
                    }
                  />
                  <span className="min-w-0 break-words">{column.label}</span>
                </label>
              );
            })}
          </DialogBody>
          <div className="flex items-center justify-between gap-2 border-t p-4">
            <Button variant="outline" size="sm" onClick={() => select([])}>
              Select all
            </Button>
            <Button size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    ) : null;
  return { selected, exportColumns, picker };
}
