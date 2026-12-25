import { useLayoutEffect, useRef, useState } from "react";
import { FieldPicker } from "./field-picker";
import { Input } from "./input";
import { cn } from "./utils";

export function formatDateInputValue(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

export function parseDateInputValue(value: string) {
  const match = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  )
    return null;
  return `${year}-${month}-${day}`;
}

function maskDateInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function DateInput({
  value,
  onChange,
  className,
  id,
  required,
  disabled,
  min,
  max,
  title,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string | undefined;
  max?: string | undefined;
  title?: string;
  "aria-label"?: string;
}) {
  const isoValue = /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : "";
  const [displayValue, setDisplayValue] = useState(() => formatDateInputValue(value));
  const [invalid, setInvalid] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);

  // Synchronize external changes before the field becomes interactive. A deferred
  // mount effect can erase the first keystrokes on an asynchronously loaded form.
  useLayoutEffect(() => {
    fieldRef.current?.setCustomValidity("");
    setDisplayValue(formatDateInputValue(value));
    setInvalid(false);
  }, [value]);

  const handleBlur = (input: HTMLInputElement) => {
    if (!input.value.trim()) {
      setInvalid(false);
      onChange("");
      return;
    }
    const parsed = parseDateInputValue(input.value);
    if (!parsed || (min && parsed < min) || (max && parsed > max)) {
      setInvalid(true);
      input.setCustomValidity(
        !parsed
          ? "Enter a valid date as DD/MM/YYYY."
          : min && parsed < min
            ? `Date must be on or after ${formatDateInputValue(min)}.`
            : `Date must be on or before ${formatDateInputValue(max ?? "")}.`,
      );
      return;
    }
    input.setCustomValidity("");
    setInvalid(false);
    setDisplayValue(formatDateInputValue(parsed));
    onChange(parsed);
  };

  return (
    <div className="relative">
      <Input
        ref={fieldRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/YYYY"
        aria-label={ariaLabel}
        title={title}
        aria-invalid={invalid}
        required={required}
        disabled={disabled}
        value={displayValue}
        onChange={(event) => {
          event.currentTarget.setCustomValidity("");
          setInvalid(false);
          setDisplayValue(maskDateInput(event.target.value));
        }}
        onBlur={(event) => handleBlur(event.currentTarget)}
        className={cn("pr-10", invalid && "border-rose-500 focus-visible:ring-rose-500", className)}
      />
      <FieldPicker
        value={isoValue}
        min={min}
        max={max}
        type="date"
        label={ariaLabel}
        disabled={disabled}
        required={required}
        onPick={(next) => {
          fieldRef.current?.setCustomValidity("");
          setInvalid(false);
          setDisplayValue(formatDateInputValue(next));
          onChange(next);
        }}
      />
      {invalid && (
        <p className="mt-1 text-xs text-rose-600" role="alert">
          Enter a valid DD/MM/YYYY date within the allowed range.
        </p>
      )}
    </div>
  );
}
