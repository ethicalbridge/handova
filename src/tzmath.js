// Time zone arithmetic with no dependencies (used by tz.js, meetings and the unit tests).
export const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };

// Minutes ahead of UTC in a time zone at a moment (summer time included). null for an unknown name.
export function offsetMinutes(tz, at = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at);
    const g = (k) => Number(parts.find((p) => p.type === k)?.value);
    const local = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"));
    return Math.round((local - Math.floor(at.getTime() / 6e4) * 6e4) / 6e4);
  } catch { return null; }
}
// "UTC+8", "UTC−5", "UTC+5:30" or "UTC", written like the labels profiles and needs already use.
export function utcLabel(min) {
  if (min == null) return "";
  if (!min) return "UTC";
  const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
  return `UTC${min > 0 ? "+" : "−"}${h}${m ? ":" + String(m).padStart(2, "0") : ""}`;
}
// The offset in a label such as "UTC+3" or "Nairobi · UTC+3"; null when there is none.
export function labelMinutes(label) {
  const s = String(label || "");
  const m = s.match(/UTC\s*([+−-])\s*(\d{1,2})(?::(\d{2}))?/);
  if (m) return (m[1] === "+" ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3] || 0));
  return /\bUTC\b/.test(s) ? 0 : null;
}
export const cityName = (tz) => (tz === "UTC" ? "UTC" : String(tz || "").split("/").pop().replace(/_/g, " "));
export const zoneLabel = (tz) => `${cityName(tz)} (${utcLabel(offsetMinutes(tz))})`;
// The label for a profile or need saved with this city, e.g. "UTC+8".
export const labelFor = (tz) => utcLabel(offsetMinutes(tz));


// The moment a wall-clock time happens in a time zone: "2027-03-28", "10:00" in Europe/Madrid → a Date.
// Times skipped by a summer-time change move forward by the gap, as calendars do.
export function zonedToUtc(day, time, tz) {
  const [y, mo, d] = String(day).split("-").map(Number), [h, mi] = String(time).split(":").map(Number);
  if (![y, mo, d, h, mi].every(Number.isFinite)) return null;
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const o1 = offsetMinutes(tz, new Date(guess));
  if (o1 == null) return null;
  let at = guess - o1 * 6e4;
  const o2 = offsetMinutes(tz, new Date(at));
  if (o2 !== o1) at = guess - o2 * 6e4;
  return new Date(at);
}
// "2026-12-17" and "16:00" for a moment in a time zone (the values of date and time inputs).
export function wallClock(at, tz) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at));
  const g = (k) => parts.find((p) => p.type === k)?.value || "";
  return { day: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}` };
}
