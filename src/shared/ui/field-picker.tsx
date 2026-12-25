import { useId, useState, useRef, type KeyboardEvent } from "react";
import { CalendarDays, Clock3, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogHeader,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogBody,
} from "./dialog";
import { ChoiceSelect } from "./choice-select";
import { Button } from "./button";

const pad = (value: number) => String(value).padStart(2, "0");
const localDay = (date: Date) =>
  String(date.getFullYear()).padStart(4, "0") +
  "-" +
  pad(date.getMonth() + 1) +
  "-" +
  pad(date.getDate());
const dateOf = (value: string) => new Date(value + "T12:00:00");
const option = (value: string) => ({ value, label: value });
type Props = {
  type: "date" | "time";
  label?: string | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  min?: string | undefined;
  max?: string | undefined;
  value: string;
  onPick: (value: string) => void;
  step?: string | number | undefined;
};
export function FieldPicker({
  type,
  value,
  onPick,
  disabled,
  min,
  max,
  required,
  step,
  label,
}: Props) {
  const title = type === "date" ? "Choose date" : "Choose time";
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={label ? title + " for " + label : title}
          disabled={disabled}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-40"
        >
          {type === "date" ? <CalendarDays size={17} /> : <Clock3 size={17} />}
        </button>
      </DialogTrigger>
      {open && (
        <DialogContent
          aria-describedby={undefined}
          className="field-popover sm:max-w-sm"
          onOpenAutoFocus={(event) => {
            const target = (event.target as HTMLElement).querySelector<HTMLElement>(
              "[data-active-day]",
            );
            if (target) {
              event.preventDefault();
              target.focus();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {type === "date" ? (
              <Calendar value={value} required={required} min={min} max={max} onPick={pick} />
            ) : (
              <Time
                value={value}
                required={required}
                min={min}
                max={max}
                step={step}
                onPick={pick}
              />
            )}
          </DialogBody>
        </DialogContent>
      )}
    </Dialog>
  );
  function pick(next: string) {
    onPick(next);
    setOpen(false);
  }
}

type Control = Omit<Props, "type">;
function Calendar({ value, min, max, onPick, required }: Control) {
  const today = localDay(new Date());
  const clamp = (day: string) => (min && day < min ? min : max && day > max ? max : day);
  const [cursor, setCursor] = useState(() => clamp(value || today));
  const date = dateOf(cursor),
    year = date.getFullYear(),
    month = date.getMonth();
  const grid = useRef<HTMLDivElement>(null);
  const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(
    date,
  );
  const prefix = cursor.slice(0, 8);
  const offset = (dateOf(prefix + "01").getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const moveMonth = (delta: number) => {
    const to = new Date(year, month + delta, 1, 12);
    to.setDate(Math.min(date.getDate(), new Date(year, month + delta + 1, 0).getDate()));
    return clamp(localDay(to));
  };
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const weekday = (date.getDay() + 6) % 7;
    const deltas: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    let next = cursor;
    if (event.key === "PageUp" || event.key === "PageDown") {
      next = moveMonth((event.shiftKey ? 12 : 1) * (event.key === "PageUp" ? -1 : 1));
    } else if (deltas[event.key] != null) {
      date.setDate(date.getDate() + deltas[event.key]!);
      next = clamp(localDay(date));
    } else return;
    event.preventDefault();
    event.stopPropagation();
    setCursor(next);
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLElement>("[data-active-day]")?.focus(),
    );
  }
  return (
    <>
      <div className="flex items-center justify-between">
        <Button
          aria-label="Previous month"
          variant="ghost"
          size="icon"
          type="button"
          disabled={moveMonth(-1).startsWith(prefix)}
          onClick={() => setCursor(moveMonth(-1))}
        >
          <ChevronLeft />
        </Button>
        <strong className="text-sm" aria-live="polite">
          {monthName}
        </strong>
        <Button
          aria-label="Next month"
          variant="ghost"
          size="icon"
          type="button"
          disabled={moveMonth(1).startsWith(prefix)}
          onClick={() => setCursor(moveMonth(1))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div
        ref={grid}
        role="group"
        aria-label={monthName}
        className="grid grid-cols-7 gap-1 text-center"
        onKeyDown={onKey}
      >
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => (
          <span key={day} aria-hidden className="py-2 text-xs font-medium text-slate-500">
            {day}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"space" + i} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const day = prefix + pad(i + 1);
          return (
            <button
              key={day}
              type="button"
              aria-label={i + 1 + " " + monthName}
              data-active-day={day === cursor ? "" : undefined}
              aria-pressed={day === value}
              aria-current={day === today ? "date" : undefined}
              tabIndex={day === cursor ? 0 : -1}
              disabled={day !== clamp(day)}
              onClick={() => onPick(day)}
              className="h-10 rounded-lg text-sm tabular-nums text-slate-800 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600 aria-[current=date]:font-bold aria-[current=date]:ring-1 aria-[current=date]:ring-brand-400 aria-pressed:bg-brand-600 aria-pressed:text-white disabled:opacity-30"
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between border-t border-slate-100 pt-3">
        {!required && (
          <Button variant="ghost" type="button" onClick={() => onPick("")}>
            Clear
          </Button>
        )}
        <Button
          type="button"
          className="ml-auto"
          disabled={clamp(today) !== today}
          onClick={() => onPick(today)}
        >
          Today
        </Button>
      </div>
    </>
  );
}
function Time({ value, min, max, onPick, required, step }: Control) {
  const id = useId();
  const [time, setTime] = useState(value || min || "09:00");
  const hour = Number(time.slice(0, 2)),
    minutes = time.slice(3, 5);
  const seconds = hour * 3600 + Number(minutes) * 60;
  const origin = min ? Number(min.slice(0, 2)) * 3600 + Number(min.slice(3, 5)) * 60 : 0;
  const stepOK = !Number(step) || (seconds - origin) % Number(step) === 0;
  const valid =
    stepOK &&
    (min && max && min > max
      ? time >= min || time <= max
      : (!min || time >= min) && (!max || time <= max));
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {[
          {
            title: "Hour",
            value: pad(hour % 12 || 12),
            options: Array.from({ length: 12 }, (_, i) => option(pad(i + 1))),
            update: (n: string) => pad((Number(n) % 12) + (hour >= 12 ? 12 : 0)) + ":" + minutes,
          },
          {
            title: "Minute",
            value: minutes,
            options: Array.from({ length: 60 }, (_, i) => option(pad(i))),
            update: (n: string) => pad(hour) + ":" + n,
          },
          {
            title: "Period",
            value: hour >= 12 ? "PM" : "AM",
            options: ["AM", "PM"].map(option),
            update: (n: string) => pad((hour % 12) + (n === "PM" ? 12 : 0)) + ":" + minutes,
          },
        ].map((c) => (
          <div className="min-w-0" key={c.title}>
            <label htmlFor={id + c.title} className="mb-1 block text-xs font-medium">
              {c.title}
            </label>
            <ChoiceSelect
              className="px-2"
              compact
              id={id + c.title}
              options={c.options}
              value={c.value}
              onValueChange={(value) => setTime(c.update(value))}
            />
          </div>
        ))}
      </div>
      {!valid && (
        <p role="alert" className="text-xs text-rose-700">
          {stepOK
            ? "Choose a time in the allowed range."
            : "Choose a time in " + Number(step) / 60 + " minute intervals."}
        </p>
      )}
      <div className="flex gap-2 border-t border-slate-100 pt-3">
        {!required && (
          <Button type="button" variant="ghost" onClick={() => onPick("")}>
            Clear
          </Button>
        )}
        <Button type="button" disabled={!valid} className="ml-auto" onClick={() => onPick(time)}>
          Set time
        </Button>
      </div>
    </>
  );
}
