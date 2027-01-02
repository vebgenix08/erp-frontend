import { useEffect, useState } from "react";
import { appDateInput, institutionTimeZone } from "./date-format";
const formatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: institutionTimeZone,
});
export function classClock(date: Date) {
  const day = appDateInput(date);
  const time = formatter.format(date);
  return { day, time, weekday: new Date(day + "T00:00:00Z").getUTCDay() };
}
export function useClassClock() {
  const [clock, setClock] = useState(() => classClock(new Date()));
  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setClock(classClock(now));
      timer = window.setTimeout(tick, 60000 - (now.getTime() % 60000));
    };
    document.addEventListener("visibilitychange", tick);
    tick();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return clock;
}
export function classPosition<T extends { startTime: string; endTime: string }>(
  entries: T[],
  time: string,
) {
  const normalize = (value: string) => value.split(":").slice(0, 2).join(":").padStart(5, "0");
  const current = entries.find(
    (e) => normalize(e.startTime) <= time && time < normalize(e.endTime),
  );
  const next = entries.find((e) => normalize(e.startTime) > time);
  return { current, next };
}
