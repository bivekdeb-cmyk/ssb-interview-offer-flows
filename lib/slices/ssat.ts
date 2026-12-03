// AREA 2 · Test (SSAT) — owned by the SSAT agent.
// v2: the test runs on HireTest. No result-pending. Pass → the applicant moves ahead automatically.
// v2.1: 7-day deadline from the info-session attended date; one paid extension (₹200, +7 days); one attempt, no retake.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { DAY, HOUR, MIN, fmt } from "../core";
import { PROGRAM } from "../program";
import { finishInfo } from "./info";

export const SSAT_MIN = PROGRAM.test.durationMin;
const T = PROGRAM.test;
const EXT = T.extension;

export type SsatExtension = { paidAt: number; ref: string; amount: number; until: number };

export type SsatSlice = {
  status: "not_started" | "in_progress" | "passed" | "failed";
  /** Opened on HireTest. */
  startedAt: number | null;
  /** Result came back from HireTest. */
  resultAt: number | null;
  /** System compatibility checks (HireTest mock) run so far — unlimited, no score. */
  practiceRuns: number;
  practiceAt: number | null;
  /** v2.1: the one paid deadline extension (null = not extended). */
  ext?: SsatExtension | null;
  /** v2.1: extension checkout: opening Razorpay → Razorpay open → (paid | failed). */
  extPay?: "idle" | "opening" | "gateway" | "failed";
  /** v2.1: Txn ID of the last extension attempt. */
  extRef?: string | null;
  // ---- legacy (v1) fields: unused by v2 UI, kept optional so other slices still compile ----
  windowEnd?: number | null;
  score?: number | null;
  result?: string;
};

export const initSsat = (): SsatSlice => ({ status: "not_started", startedAt: null, resultAt: null, practiceRuns: 0, practiceAt: null, ext: null, extPay: "idle", extRef: null });

/** Selector for the application page's persistent "You've qualified the test" banner. */
export const ssatPassed = (s: State) => s.ssat.status === "passed";

// ---------- deadline ----------
const IST = 5.5 * HOUR;
/** Midnight IST of the day `ms` falls on. */
export const istDay = (ms: number) => ms - ((ms + IST) % DAY);
/** 11:59 PM IST, `days` calendar days after the day of `ms`. */
export const endOfDayPlus = (ms: number, days: number) => istDay(ms) + (days + 1) * DAY - MIN;

/** Original deadline: 11:59 PM IST, 7 days after the info session was attended (null until attended). */
export const baseDeadline = (s: State) => (s.info.attendedAt ? endOfDayPlus(s.info.attendedAt, T.deadlineDays) : null);
/** Deadline in force: the extended one once paid. */
export const ssatDeadline = (s: State) => s.ssat.ext?.until ?? baseDeadline(s);
/** If the applicant pays for the extension now, the new deadline is 11:59 PM IST, 7 days from today. */
export const extensionUntil = (now: number) => endOfDayPlus(now, EXT.days);
export const URGENT_MS = DAY;

/**
 * open · urgent (< 24 h left) · expired (can pay to extend) · closed (extended deadline passed, counsellor decides)
 * — only meaningful while the test isn't started; once started, the attempt runs to the end.
 */
export type SsatWindow = "open" | "urgent" | "expired" | "closed";
export function ssatWindow(s: State): SsatWindow {
  const dl = ssatDeadline(s);
  if (dl === null) return "open";
  const left = dl - s.now;
  if (left > URGENT_MS) return "open";
  if (left > 0) return "urgent";
  return s.ssat.ext ? "closed" : "expired";
}

/** "6 days 13 hours left" · "13 h 59 min left" · "42 min left" */
export function timeLeft(ms: number) {
  if (ms <= 0) return "Deadline passed";
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR), m = Math.floor((ms % HOUR) / MIN);
  if (d > 0) return `${d} day${d > 1 ? "s" : ""}${h ? ` ${h} hour${h > 1 ? "s" : ""}` : ""} left`;
  if (h > 0) return `${h} h ${m} min left`;
  return `${Math.max(m, 1)} min left`;
}

export function ssatStep(s: State): StepInfo {
  const t = s.ssat;
  if (t.status === "passed") return { state: "done", sub: "Qualified" };
  if (t.status === "failed") return { state: "blocked", sub: "Not qualified" };
  if (t.status === "in_progress") return { state: "on", sub: "Test in progress" };
  const w = ssatWindow(s);
  const dl = ssatDeadline(s);
  if (w === "expired") return { state: "on", sub: "Deadline passed" };
  if (w === "closed") return { state: "on", sub: "Extended deadline passed" };
  if (w === "urgent" && dl) return { state: "on", sub: `Due ${fmt.time(dl)} IST · ${timeLeft(dl - s.now)}` };
  return { state: "on", sub: dl ? `Due by ${fmt.date(dl)}, ${fmt.time(dl)} IST` : `${SSAT_MIN} min test` };
}

/** Used by later areas' scenarios to get past this step. */
export function finishSsat(s: State) {
  finishInfo(s);
  s.ssat.status = "passed";
  s.ssat.startedAt = s.now - 12 * HOUR - SSAT_MIN * MIN;
  s.ssat.resultAt = s.now - 12 * HOUR;
}

/** Start test → opens HireTest directly (simulated). Locked once the deadline in force has passed. */
export function startSsat(d: State) {
  const w = ssatWindow(d);
  if (w === "expired" || w === "closed") return;
  d.ssat.status = "in_progress";
  d.ssat.startedAt = d.now;
  d.ui.toast = { text: "Opening your test in a new tab…", tone: "ok" };
}

/** Practice = system compatibility check on a HireTest mock. Unlimited, no score. */
export function runPractice(d: State) {
  d.ssat.practiceRuns += 1;
  d.ssat.practiceAt = d.now;
  d.ui.toast = { text: "Opening the practice test in a new tab…", tone: "ok" };
}

/** Result back from HireTest. Pass → step done, dashboard moves to Application on its own. */
export function ssatResult(d: State, pass: boolean) {
  d.ssat.status = pass ? "passed" : "failed";
  d.ssat.resultAt = d.now;
  d.ui.dashView = null;
  d.ui.toast = pass ? { text: "You've qualified the test. Your application is open.", tone: "ok" } : null;
}

// ---------- extension (simulated Razorpay) ----------
const extRef = (s: State) => `pay_${(Math.floor(s.now / 1000) % 1e8).toString(36).toUpperCase()}EXT`;

/** Pay → "Opening Razorpay…" (the screen moves it to "gateway" after a beat). */
export function startExtension(d: State) {
  if (d.ssat.ext) return;
  d.ssat.extRef = extRef(d);
  d.ssat.extPay = "opening";
}
export function closeExtension(d: State) { if (d.ssat.extPay !== "failed") d.ssat.extPay = "idle"; }
export function failExtension(d: State) { d.ssat.extPay = "failed"; }
export function markExtended(d: State) {
  d.ssat.ext = { paidAt: d.now, ref: d.ssat.extRef ?? extRef(d), amount: EXT.fee, until: extensionUntil(d.now) };
  d.ssat.extPay = "idle";
  d.ui.toast = { text: `Payment received. Your new deadline is ${fmt.date(d.ssat.ext.until)}, ${fmt.time(d.ssat.ext.until)} IST.`, tone: "ok" };
}

// ---------- scenarios ----------
const notStarted = (s: State) => { finishInfo(s); };
const inProgress = (s: State) => { notStarted(s); s.ssat.status = "in_progress"; s.ssat.startedAt = s.now - 20 * MIN; };
const failed = (s: State) => { notStarted(s); s.ssat.status = "failed"; s.ssat.startedAt = s.now - 3 * HOUR; s.ssat.resultAt = s.now - 2 * HOUR; };
/** Move the clock to `ms` relative to the deadline in force. */
const toDeadline = (s: State, offset: number) => { const dl = ssatDeadline(s); if (dl) s.now = dl + offset; };
const urgent = (s: State) => { notStarted(s); toDeadline(s, -(13 * HOUR + 59 * MIN)); };
const expired = (s: State) => { notStarted(s); toDeadline(s, 10 * HOUR + MIN); };
const checkout = (s: State) => { expired(s); s.ssat.extRef = extRef(s); s.ssat.extPay = "gateway"; };
const payFailed = (s: State) => { expired(s); s.ssat.extRef = extRef(s); s.ssat.extPay = "failed"; };
const extended = (s: State) => { expired(s); s.now -= 20 * MIN; s.ssat.extRef = extRef(s); markExtended(s); s.ui.toast = null; s.now += 20 * MIN; };
const extExpired = (s: State) => { extended(s); toDeadline(s, 10 * HOUR + MIN); };
const G = "Dashboard · SSAT";
const DL = "deadline = 11:59 PM IST, 7 days after the info-session attended date (PROGRAM.test.deadlineDays)";

export const SSAT_SCENARIOS: Scenario[] = [
  { id: "10", group: G, title: "Not started, deadline shown", rule: `v2.1: ${DL}; hero + Details show the deadline date/time IST and days/hours left · Before you start = HireTest instructions · practice banner = compatibility check`, route: "/dashboard", build: notStarted },
  { id: "10a", group: G, title: "Test in progress", rule: "v2.1: Start test opens HireTest directly; an attempt started before the deadline runs to the end even if the deadline passes meanwhile", route: "/dashboard", build: inProgress },
  { id: "10b", group: G, title: "Deadline in < 24 h (amber)", rule: "v2.1: under 24 h left → amber notice + amber countdown; tells the applicant the latest time to start and still get the full duration", route: "/dashboard", added: true, build: urgent },
  { id: "10c", group: G, title: "Deadline passed → extend", rule: `v2.1: test locked once the deadline passes; one paid extension: ${fmt.money(PROGRAM.test.extension.fee)} for ${PROGRAM.test.extension.days} more days (new deadline = 11:59 PM IST, ${PROGRAM.test.extension.days} days from the payment date), payer details + receipt note as on the fee step`, route: "/dashboard", added: true, build: expired },
  { id: "10d", group: G, title: "Extension checkout (Razorpay)", rule: "v2.1: simulated Razorpay like the fee step: amount, prefilled payer contact, method, Pay → success; Escape/close returns to the extend screen", route: "/dashboard", added: true, build: checkout },
  { id: "10e", group: G, title: "Extension payment failed", rule: "v2.1: Razorpay failure → amber notice with refund line + Txn ID, Try again; the test stays locked", route: "/dashboard", added: true, build: payFailed },
  { id: "10f", group: G, title: "Extended, new deadline", rule: "v2.1: after paying: test unlocked, new deadline shown everywhere, receipt card (amount, paid on, Txn ID, emailed + WhatsApp) and “only one extension” noted", route: "/dashboard", added: true, build: extended },
  { id: "10g", group: G, title: "Extended deadline passed → counsellor", rule: "v2.1: no second extension in the UI; test stays locked and the single CTA is “Talk to your counsellor” (counsellor decides)", route: "/dashboard", added: true, build: extExpired },
  { id: "11", group: G, title: "Compatibility check done", rule: "v2.1: practice is a system compatibility check on a HireTest mock: unlimited runs, no score, no answers view; deadline shown as in 10", route: "/dashboard", build: (s) => { notStarted(s); s.ssat.practiceRuns = 1; s.ssat.practiceAt = s.now - HOUR; } },
  { id: "12", group: G, title: "Passed → moved ahead to Application", rule: "v2: passing moves the applicant ahead automatically; dashboard opens on the Application step (application page shows “You've qualified the test”)", route: "/dashboard", build: (s) => { finishSsat(s); } },
  { id: "12a", group: G, title: "Passed, test step reopened", rule: "v2.1: test step from the sidebar: qualified, no score shown, no deadline shown, Continue to application", route: "/dashboard", build: (s) => { finishSsat(s); s.ui.dashView = "ssat"; } },
  { id: "14", group: G, title: "Not qualified (no retake)", rule: "v2.1: retakes aren't allowed: the screen says so plainly and kindly (one attempt) · single “Talk to counsellor” CTA · no retake offered anywhere", route: "/dashboard", build: failed },
  { id: "14a", group: G, title: "Not qualified, counsellor popup", rule: "v2.1: “Talk to counsellor” shows “Your counsellor will connect with you shortly”; no retake", route: "/dashboard", build: (s) => { failed(s); s.ui.modal = { title: "Your counsellor will connect with you shortly", body: ["We've let your admissions counsellor know. Expect a call or WhatsApp message soon."] }; } },
  { id: "m10", group: "Mobile", title: "Mobile: test not started", rule: "v2.1: View with the Mobile toggle · same state as 10 (laptop-only notice + deadline)", route: "/dashboard", build: notStarted },
  { id: "m10a", group: "Mobile", title: "Mobile: test in progress", rule: "v2.1: View with the Mobile toggle · same state as 10a", route: "/dashboard", build: inProgress },
  { id: "m10b", group: "Mobile", title: "Mobile: deadline in < 24 h", rule: "v2.1: View with the Mobile toggle · same state as 10b", route: "/dashboard", added: true, build: urgent },
  { id: "m10c", group: "Mobile", title: "Mobile: deadline passed → extend", rule: "v2.1: View with the Mobile toggle · same state as 10c", route: "/dashboard", added: true, build: expired },
  { id: "m10d", group: "Mobile", title: "Mobile: extension checkout", rule: "v2.1: View with the Mobile toggle · same state as 10d (Razorpay as a bottom sheet)", route: "/dashboard", added: true, build: checkout },
  { id: "m10f", group: "Mobile", title: "Mobile: extended", rule: "v2.1: View with the Mobile toggle · same state as 10f", route: "/dashboard", added: true, build: extended },
  { id: "m10g", group: "Mobile", title: "Mobile: extended deadline passed", rule: "v2.1: View with the Mobile toggle · same state as 10g", route: "/dashboard", added: true, build: extExpired },
  { id: "m14", group: "Mobile", title: "Mobile: not qualified", rule: "v2.1: View with the Mobile toggle · same state as 14 (no retake)", route: "/dashboard", build: failed },
];

// ---------- simulated-time jumps ----------
const prog = (s: State) => s.ssat.status === "in_progress";
const waiting = (s: State) => s.ssat.status === "not_started" && s.info.attended && !!ssatDeadline(s);
const leftMs = (s: State) => (ssatDeadline(s) ?? 0) - s.now;
export const SSAT_JUMPS: Jump[] = [
  { id: "ssat-pass", label: "Test result: qualified (moves to Application)", when: prog, apply: (s) => { s.now += 75 * MIN; ssatResult(s, true); } },
  { id: "ssat-fail", label: "Test result: not qualified", when: prog, apply: (s) => { s.now += 75 * MIN; ssatResult(s, false); } },
  { id: "ssat-1d", label: "Test deadline: < 24 h left", when: (s) => waiting(s) && leftMs(s) > URGENT_MS, apply: (s) => { toDeadline(s, -(13 * HOUR + 59 * MIN)); } },
  { id: "ssat-due", label: "Test deadline passed", when: (s) => waiting(s) && !s.ssat.ext && leftMs(s) > 0, apply: (s) => { toDeadline(s, 10 * HOUR + MIN); } },
  { id: "ssat-ext-due", label: "Extended test deadline passed", when: (s) => waiting(s) && !!s.ssat.ext && leftMs(s) > 0, apply: (s) => { toDeadline(s, 10 * HOUR + MIN); } },
];
