import { BRAND } from "./brand";

const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

// Built from parts instead of Intl's own string, because Node and browsers can
// disagree on separators and that breaks hydration.
const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: BRAND.timeZone, weekday: "long", day: "2-digit", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
function parts(t: number) {
  const p: Record<string, string> = {};
  for (const { type, value } of fmt.formatToParts(t)) p[type] = value;
  p.month = p.month.slice(0, 3);
  return p;
}

export function shortDay(t: number) {
  const p = parts(t);
  return `${p.day} ${p.month}`;
}
export function fullDate(t: number) {
  const p = parts(t);
  return `${p.day} ${p.month} ${p.year}`;
}
export function weekday(t: number) {
  return parts(t).weekday;
}
export function clock(t: number) {
  const p = parts(t);
  const h = Number(p.hour);
  return `${String(h % 12 || 12).padStart(2, "0")}:${p.minute} ${h < 12 ? "AM" : "PM"}`;
}
export function dateTime(t: number) {
  return `${shortDay(t)}, ${clock(t)}`;
}

/** Midnight at the start of the given day in the team's time zone. */
export function startOfDay(t: number) {
  const p = parts(t);
  return Math.floor(t / 1000) * 1000 - Number(p.hour) * HOUR - Number(p.minute) * MIN - Number(p.second) * 1000;
}

const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
function span(ms: number) {
  if (ms < HOUR) return unit(Math.max(1, Math.round(ms / MIN)), "minute");
  if (ms < DAY) return unit(Math.round(ms / HOUR), "hour");
  return unit(Math.round(ms / DAY), "day");
}
export function ago(t: number, now: number) {
  return now - t < MIN ? "just now" : `${span(now - t)} ago`;
}
export function until(t: number, now: number) {
  return t <= now ? "due now" : `in ${span(t - now)}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
