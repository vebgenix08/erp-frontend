import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "./utils";

export interface MultiSelectFilterOption {
  value: string;
  label: string;
}

export function MultiSelectFilter({
  label,
  ariaLabel,
  allLabel,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  ariaLabel: string;
  allLabel: string;
  options: MultiSelectFilterOption[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const draftSelected = new Set(draft);
  const allSelected = options.length > 0 && value.length === options.length;
  const summary =
    value.length === 0 || allSelected
      ? allLabel
      : value.length === 1
        ? (options.find((option) => option.value === value[0])?.label ?? "1 selected")
        : `${value.length} selected`;

  function changeOpen(nextOpen: boolean) {
    if (nextOpen) setDraft(value);
    setOpen(nextOpen);
  }

  function toggleDraft(optionValue: string, checked: boolean) {
    setDraft((current) => {
      const next = new Set(current);
      if (checked) next.add(optionValue);
      else next.delete(optionValue);
      return options.filter((option) => next.has(option.value)).map((option) => option.value);
    });
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <span className="block text-[11px] font-semibold text-slate-600">{label}</span>
      <DropdownMenu.Root open={open} onOpenChange={changeOpen}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label={ariaLabel}
            aria-expanded={open}
            disabled={disabled || options.length === 0}
            className={cn(
              "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm font-medium text-slate-800 shadow-sm transition",
              "hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
              "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400",
            )}
          >
            <span className="min-w-0 truncate">{summary}</span>
            <span className="flex shrink-0 items-center gap-2">
              {value.length === 1 && !allSelected ? (
                <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                  {value.length}
                </span>
              ) : null}
              <ChevronDown
                aria-hidden="true"
                className={cn("h-4 w-4 text-slate-400 transition-transform", open && "rotate-180")}
              />
            </span>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={6}
            className="z-[80] w-[var(--radix-dropdown-menu-trigger-width)] min-w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 px-2 py-1.5">
              <DropdownMenu.Label className="text-xs font-bold text-slate-800">
                {label}
              </DropdownMenu.Label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={draft.length === options.length}
                  onClick={() => setDraft(options.map((option) => option.value))}
                  className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 disabled:cursor-default disabled:text-slate-400"
                >
                  Select all
                </button>
                <button
                  type="button"
                  disabled={draft.length === 0}
                  onClick={() => setDraft([])}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 disabled:cursor-default disabled:text-slate-300"
                >
                  Clear
                </button>
              </div>
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
            <div className="max-h-56 overflow-y-auto py-0.5">
              {options.map((option) => (
                <DropdownMenu.CheckboxItem
                  key={option.value}
                  checked={draftSelected.has(option.value)}
                  onCheckedChange={(checked) => toggleDraft(option.value, checked === true)}
                  onSelect={(event) => event.preventDefault()}
                  className="relative flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium outline-none transition-colors hover:bg-slate-50 focus:bg-blue-50 data-[state=checked]:text-slate-900"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid h-4 w-4 shrink-0 place-items-center rounded border border-slate-300 bg-white",
                      draftSelected.has(option.value) && "border-blue-600 bg-blue-600 text-white",
                    )}
                  >
                    <DropdownMenu.ItemIndicator>
                      <Check className="h-3 w-3" />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                </DropdownMenu.CheckboxItem>
              ))}
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
            <div className="flex justify-end gap-2 px-1 py-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 rounded-md px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(draft);
                  setOpen(false);
                }}
                className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Apply filters
              </button>
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
