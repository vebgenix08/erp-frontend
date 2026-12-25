import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./select";
import { cn } from "./utils";

const EMPTY_OPTION_VALUE = "__EXAMINATION_SELECT_EMPTY__";

export interface ChoiceSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface ChoiceSelectProps {
  id?: string;
  value: string;
  options: ChoiceSelectOption[];
  onValueChange: (value: string) => void;
  "aria-label"?: string;
  placeholder?: string;
  menuLabel?: string;
  icon?: ReactNode;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  compact?: boolean;
}

/** Consistent, accessible select styling for filters and forms. */
export function ChoiceSelect({
  id,
  value,
  options,
  onValueChange,
  "aria-label": ariaLabel,
  placeholder = "Choose an option",
  menuLabel,
  icon,
  className,
  disabled = false,
  required = false,
  compact = false,
}: ChoiceSelectProps) {
  const normalizedValue = value || EMPTY_OPTION_VALUE;

  return (
    <Select
      value={required && !value ? "" : normalizedValue}
      required={required}
      disabled={disabled}
      onValueChange={(nextValue) =>
        onValueChange(nextValue === EMPTY_OPTION_VALUE ? "" : nextValue)
      }
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        className={cn(
          "h-11 w-full min-w-0 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 shadow-sm",
          "hover:border-brand-300 hover:bg-brand-50/30",
          "focus:border-brand-500 focus:ring-2 focus:ring-brand-100",
          compact && "h-10 px-3 text-xs",
          className,
        )}
      >
        {icon ? (
          <span aria-hidden="true" className="mr-2 flex shrink-0 items-center text-brand-600">
            {icon}
          </span>
        ) : null}
        <SelectValue className="min-w-0 flex-1 text-left" placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        align="start"
        className="max-h-[min(20rem,var(--radix-select-content-available-height))] rounded-2xl border-slate-200 bg-white p-1.5 shadow-xl"
      >
        <SelectGroup>
          {menuLabel ? (
            <SelectLabel className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              {menuLabel}
            </SelectLabel>
          ) : null}
          {options.map((option) => {
            const optionValue = option.value || EMPTY_OPTION_VALUE;
            return (
              <SelectItem
                key={optionValue}
                value={optionValue}
                {...(option.disabled ? { disabled: true } : {})}
                className="min-h-10 rounded-xl pl-3 pr-9 py-2.5 text-sm font-medium"
              >
                {option.label}
              </SelectItem>
            );
          })}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
