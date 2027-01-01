import { FieldPicker } from "./field-picker";
import "./controls.css";
import { forwardRef, useRef } from "react";
import { cn } from "./utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  const control = useRef<HTMLInputElement | null>(null);
  const picker =
    (type === "date" || type === "time") &&
    typeof props.value === "string" &&
    !!props.onChange &&
    !props.readOnly &&
    !props.hidden &&
    !props["aria-hidden"] &&
    (props.step == null ||
      props.step === "any" ||
      (type === "time" ? Number(props.step) % 60 === 0 : Number(props.step) === 1)) &&
    (type !== "time" || props.value.length <= 5);
  const input = (
    <input
      type={type}
      className={cn(
        "flex min-w-0 h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-900 transition-colors",
        "placeholder:text-slate-500 enabled:hover:border-slate-300 aria-invalid:border-rose-500 aria-invalid:focus:ring-rose-100 aria-invalid:focus:border-rose-500",
        "focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "file:border-0 file:bg-transparent file:text-xs file:font-semibold",
        className,
        picker && "field-input pr-10",
      )}
      ref={
        picker
          ? (node) => {
              control.current = node;
              if (typeof ref === "function") {
                return ref(node);
              } else if (ref) ref.current = node;
            }
          : ref
      }
      {...props}
    />
  );
  if (!picker) return input;
  return (
    <span className="relative block min-w-0 w-full">
      {input}
      <FieldPicker
        type={type === "time" ? "time" : "date"}
        value={String(props.value)}
        min={props.min == null ? undefined : String(props.min)}
        max={props.max == null ? undefined : String(props.max)}
        step={props.step}
        disabled={props.disabled}
        required={props.required}
        label={props["aria-label"]}
        onPick={(value) => {
          const node = control.current;
          if (!node || node.disabled || node.readOnly) return;
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
          setter?.call(node, value);
          node.dispatchEvent(new Event("input", { bubbles: true }));
          node.dispatchEvent(new Event("change", { bubbles: true }));
        }}
      />
    </span>
  );
});
Input.displayName = "Input";

// Keep the mobile decimal keypad without browser wheel or arrow-key stepping.
// Each form validates the amount against its own limits.
export function DecimalInput(
  props: Omit<InputProps, "type" | "inputMode" | "step" | "min" | "max">,
) {
  return <Input autoComplete="off" {...props} type="text" inputMode="decimal" />;
}

export { Input };
