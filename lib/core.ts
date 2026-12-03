// Shared constants and formatting (no imports — safe to use from any slice).
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** Demo "today": 3 Dec 2026, 10:00 IST (the PDF's info sessions are on 3 Dec). */
export const T0 = Date.parse("2026-12-03T10:00:00+05:30");
/** Midnight IST of a given day offset from T0's day, plus h:m. */
export const at = (dayOffset: number, h: number, m = 0) =>
  Date.parse("2026-12-03T00:00:00+05:30") + dayOffset * DAY + h * HOUR + m * MIN;

const tz = { timeZone: "Asia/Kolkata" } as const;
export const fmt = {
  /** "Thu, 3 Dec" */
  date: (ms: number) => new Intl.DateTimeFormat("en-IN", { ...tz, weekday: "short", day: "numeric", month: "short" }).format(ms),
  /** "3 Dec 2026" */
  day: (ms: number) => new Intl.DateTimeFormat("en-IN", { ...tz, day: "numeric", month: "short", year: "numeric" }).format(ms),
  /** "Thursday, 3 December 2026" */
  longDate: (ms: number) => new Intl.DateTimeFormat("en-IN", { ...tz, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(ms),
  /** "6:00 PM" */
  time: (ms: number) => new Intl.DateTimeFormat("en-IN", { ...tz, hour: "numeric", minute: "2-digit", hour12: true }).format(ms).toUpperCase(),
  /** "3 Dec 2026, 6:00 PM" (the PDF's format) */
  dt: (ms: number) => `${fmt.day(ms)}, ${fmt.time(ms)}`,
  money: (n: number) => "₹" + Math.round(n).toLocaleString("en-IN"),
  /** Countdown: "2d 4h 10m" / "1h 05m 09s" / "4m 09s" */
  dur: (ms: number) => {
    if (ms <= 0) return "0m";
    const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR), m = Math.floor((ms % HOUR) / MIN), s = Math.floor((ms % MIN) / 1000);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
    return `${m}m ${String(s).padStart(2, "0")}s`;
  },
};
