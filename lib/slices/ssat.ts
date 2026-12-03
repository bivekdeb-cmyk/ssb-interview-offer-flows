// AREA 2 · SSAT — owned by the SSAT/all-done agent.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { DAY, HOUR, MIN, at } from "../core";
import { finishInfo } from "./info";

export const SSAT_MIN = 70;

export type SsatSlice = {
  status: "not_started" | "in_progress" | "submitted" | "below_cutoff";
  /** How results are surfaced after submission: none = test has no cutoff (12), pending (13), shown (13a / 14). */
  result: "none" | "pending" | "shown";
  score: number | null;
  cutoff: number;
  /** Practice-test link offered (11). */
  practice: boolean;
  /** Deadline to take the test (7 days after the step unlocks, 11:59 PM IST). */
  windowEnd: number | null;
  submittedAt: number | null;
  // ---- additions (optional so older saved states keep working) ----
  /** Retake window can't open before this (7-day gap between attempts). */
  windowStart?: number | null;
  practiceScore?: number | null;
  practiceAt?: number | null;
  startedAt?: number | null;
  /** Questions answered so far (in progress). */
  answered?: number;
  /** Expected result time (pending). */
  resultAt?: number | null;
  /** Window expired → "Request a new window" form sent. */
  request?: { reason: string; note: string; at: number } | null;
  /** Window was reopened once by the admissions team. */
  reopened?: boolean;
  /** Below cutoff: retake policy (undefined = counsellor decides). */
  retake?: "available" | "used";
  /** Below cutoff: 15-min counsellor call booked. */
  callAt?: number | null;
  /** Inline system check ran. */
  sysCheck?: boolean;
  /** Dashboard dialogs. */
  dialog?: null | "confirm" | "open" | "practice" | "request";
  /** Start-test checklist ticks. */
  checks?: boolean[];
};

export const initSsat = (): SsatSlice => ({ status: "not_started", result: "none", score: null, cutoff: 60, practice: false, windowEnd: null, submittedAt: null });

export const SSAT_QUESTIONS = 60;
export const SSAT_SECTIONS = [
  { name: "Quantitative aptitude", q: 20, min: 25, about: "Arithmetic, percentages, ratios, data interpretation" },
  { name: "Logical reasoning", q: 15, min: 20, about: "Patterns, puzzles, arrangements, critical reasoning" },
  { name: "English", q: 15, min: 15, about: "Reading comprehension, grammar, vocabulary in context" },
  { name: "Business awareness", q: 10, min: 10, about: "Everyday business sense and current affairs" },
];
/** SSAT score (out of 100) → scholarship band. Final amount is confirmed with the admission decision. */
export const SSAT_BANDS = [
  { min: 95, label: "Up to 100% tuition scholarship" },
  { min: 85, label: "Up to 50% tuition scholarship" },
  { min: 75, label: "Up to 25% tuition scholarship" },
  { min: 60, label: "Qualified · no scholarship" },
];
export const ssatBand = (score: number | null | undefined) => (score == null ? null : SSAT_BANDS.find((b) => score >= b.min) ?? null);

/** 11:59 PM IST on the day of `ms`. */
export const endOfDayIST = (ms: number) => {
  const off = 5.5 * HOUR;
  return Math.floor((ms + off) / DAY) * DAY - off + 23 * HOUR + 59 * MIN;
};

export const ssatExpired = (s: State) => s.ssat.status === "not_started" && s.ssat.windowEnd != null && s.now > s.ssat.windowEnd;
/** In progress but the 70 minutes have run out — the platform auto-submits, so we treat it as result pending. */
export const ssatTimeUp = (s: State) => s.ssat.status === "in_progress" && s.ssat.startedAt != null && s.now >= s.ssat.startedAt + SSAT_MIN * MIN;

const short = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(ms);

export function ssatStep(s: State): StepInfo {
  const t = s.ssat;
  if (t.status === "below_cutoff") return { state: "blocked", sub: "Not qualified" };
  if (t.status === "submitted") {
    if (t.result === "pending") return { state: "on", sub: "Result pending" };
    if (t.result === "shown") return { state: "done", sub: "Qualified" };
    return { state: "done", sub: "Submitted" };
  }
  if (ssatTimeUp(s)) return { state: "on", sub: "Result pending" };
  if (t.status === "in_progress") return { state: "on", sub: "In progress" };
  if (ssatExpired(s)) return { state: "on", sub: "Window expired" };
  if (t.windowStart != null && s.now < t.windowStart) return { state: "on", sub: `Retake opens ${short(t.windowStart)}` };
  return { state: "on", sub: t.windowEnd != null ? `Take by ${short(t.windowEnd)}` : "70 minutes" };
}

/** Used by later areas' scenarios to get past this step. */
export function finishSsat(s: State) {
  finishInfo(s);
  s.ssat.status = "submitted";
  s.ssat.windowEnd = s.ssat.windowEnd ?? at(6, 23, 59);
  s.ssat.startedAt = s.now - 12 * HOUR - SSAT_MIN * MIN;
  s.ssat.submittedAt = s.now - 12 * HOUR;
}

/** Submit the test (simulated from the "test opened" dialog). */
export function submitSsat(d: State, outcome: "none" | "pending" | "pass" | "fail" = "none") {
  const t = d.ssat;
  t.status = "submitted";
  t.submittedAt = d.now;
  t.startedAt = t.startedAt ?? d.now - 62 * MIN;
  t.dialog = null;
  if (outcome === "pending") { t.result = "pending"; t.resultAt = d.now + 48 * HOUR; }
  else if (outcome === "pass") publishResult(d, 82);
  else if (outcome === "fail") publishResult(d, 48);
  else t.result = "none";
}

export function publishResult(d: State, score: number) {
  const t = d.ssat;
  if (t.status === "in_progress") { t.status = "submitted"; t.submittedAt = (t.startedAt ?? d.now) + SSAT_MIN * MIN; }
  // After a retake, the best score counts.
  t.score = t.retake === "used" && t.score != null ? Math.max(t.score, score) : score;
  t.result = "shown";
  t.resultAt = d.now;
  if (t.score < t.cutoff) t.status = "below_cutoff";
}

/** Below cutoff (14a): book the one retake — new 7-day window, opening 7 days after the last attempt. */
/** Retake window opens at 12:00 AM IST after 7 full days since the last attempt (or now, if that's already passed). */
export const retakeOpens = (s: State) => Math.max(s.now, endOfDayIST((s.ssat.submittedAt ?? s.now) + 7 * DAY) + MIN);

export function bookRetake(d: State) {
  const t = d.ssat;
  const opens = retakeOpens(d);
  t.status = "not_started";
  t.result = "none";
  t.retake = "used";
  t.windowStart = opens > d.now ? opens : null;
  t.windowEnd = endOfDayIST(opens + 7 * DAY);
  t.startedAt = null;
  t.answered = 0;
  t.sysCheck = false;
  d.ui.dashView = null;
}

const notStarted = (s: State) => { finishInfo(s); s.ssat.windowEnd = at(7, 23, 59); };
const below = (s: State) => { finishSsat(s); s.ssat.status = "below_cutoff"; s.ssat.score = 48; s.ssat.result = "shown"; s.ssat.resultAt = s.now - 2 * HOUR; };
const G = "Dashboard · SSAT";

export const SSAT_SCENARIOS: Scenario[] = [
  { id: "10", group: G, title: "Not started (info session attended)", rule: "Absolute deadline + countdown, test format, scholarship bands, rules, inline system check", route: "/dashboard", build: notStarted },
  { id: "10a", group: G, title: "Start test confirmation", rule: "All checklist items must be ticked before “Start now” enables", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.ssat.dialog = "confirm"; s.ssat.checks = [false, false, false]; } },
  { id: "10b", group: G, title: "Test in progress", rule: "Back on the dashboard mid-test: time left + “Return to test”; auto-submits when time runs out", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.ssat.status = "in_progress"; s.ssat.startedAt = s.now - 32 * MIN; s.ssat.answered = 27; } },
  { id: "10c", group: G, title: "Deadline soon (< 48 h)", rule: "Amber banner with the exact deadline; WhatsApp reminder goes out", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.now = s.ssat.windowEnd! - 40 * HOUR; } },
  { id: "10d", group: G, title: "Window expired / missed", rule: "Action needed: request a new window (reason + note) or talk to the counsellor", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.now = s.ssat.windowEnd! + 3 * HOUR; } },
  { id: "10e", group: G, title: "New window requested", rule: "Request sent; reply on WhatsApp and email within 24 hours (clock menu: “Admissions reopens…”)", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.now = s.ssat.windowEnd! + 3 * HOUR; s.ssat.request = { reason: "Exams at school", note: "", at: s.now - HOUR }; } },
  { id: "10f", group: G, title: "Window reopened (one-time)", rule: "48-hour extension; it can't be extended again", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.now = s.ssat.windowEnd! + DAY; s.ssat.reopened = true; s.ssat.windowEnd = endOfDayIST(s.now + 2 * DAY); } },
  { id: "10g", group: G, title: "Test opening in a new tab", rule: "Simulated launch with a copyable link; prototype controls pick the outcome", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.ssat.status = "in_progress"; s.ssat.startedAt = s.now; s.ssat.answered = 0; s.ssat.dialog = "open"; } },
  { id: "10h", group: G, title: "Time ran out → auto-submitted", rule: "Timer ended while away: answers submitted automatically, shown as result pending", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.ssat.status = "in_progress"; s.ssat.startedAt = s.now - 75 * MIN; s.ssat.answered = 54; } },
  { id: "11", group: G, title: "Not started, practice test link", rule: "Practice card in the content; the CTA bar keeps only “Start test”", route: "/dashboard", build: (s) => { notStarted(s); s.ssat.practice = true; } },
  { id: "11a", group: G, title: "Practice test done", rule: "Practice score + date; unlimited retakes; never counts", route: "/dashboard", added: true, build: (s) => { notStarted(s); s.ssat.practice = true; s.ssat.practiceScore = 34; s.ssat.practiceAt = s.now - 3 * HOUR; } },
  { id: "12", group: G, title: "Submitted (no cutoff result shown)", rule: "No-cutoff test: submitting completes step 2 and unlocks the application (fixes the PDF dead end)", route: "/dashboard", build: (s) => { finishSsat(s); s.ui.dashView = "ssat"; } },
  { id: "13", group: G, title: "Submitted, result pending", rule: "Expected result time, while-you-wait checklist; no primary CTA", route: "/dashboard", build: (s) => { finishSsat(s); s.ssat.result = "pending"; s.ssat.resultAt = s.ssat.submittedAt! + 48 * HOUR; } },
  { id: "13b", group: G, title: "Result taking longer than usual", rule: "Past the expected time: reassure + update by tomorrow", route: "/dashboard", added: true, build: (s) => { finishSsat(s); s.ssat.result = "pending"; s.ssat.resultAt = s.ssat.submittedAt! + 48 * HOUR; s.now = s.ssat.resultAt + 4 * HOUR; } },
  { id: "13a", group: G, title: "Qualified", rule: "Score + scholarship band (final amount at decision); application unlocked", route: "/dashboard", added: true, build: (s) => { finishSsat(s); s.ssat.score = 82; s.ssat.result = "shown"; s.ssat.resultAt = s.now - 2 * HOUR; s.ui.dashView = "ssat"; } },
  { id: "14", group: G, title: "Below cutoff (not qualified)", rule: "Neutral result card (not an error), counsellor card, next intake; steps 3–4 blocked", route: "/dashboard", build: below },
  { id: "14a", group: G, title: "Retake available", rule: "One retake, best score counts, 7-day gap between attempts", route: "/dashboard", added: true, build: (s) => { below(s); s.ssat.retake = "available"; } },
  { id: "14b", group: G, title: "Retake used / no retakes", rule: "Only the counsellor card and next-intake option remain", route: "/dashboard", added: true, build: (s) => { below(s); s.ssat.retake = "used"; } },
  { id: "14c", group: G, title: "Below cutoff, counsellor call booked", rule: "“Book a 15-min call” turns into the booked time", route: "/dashboard", added: true, build: (s) => { below(s); s.ssat.callAt = at(1, 11); } },
];

const open = (s: State) => s.ssat.status === "not_started" || s.ssat.status === "in_progress";
const pending = (s: State) => (s.ssat.status === "submitted" && s.ssat.result === "pending") || ssatTimeUp(s);
export const SSAT_JUMPS: Jump[] = [
  { id: "ssat-48h", label: "48 hours before the SSAT window closes", when: (s) => open(s) && s.ssat.windowEnd != null && s.now < s.ssat.windowEnd - 48 * HOUR, apply: (s) => { s.now = s.ssat.windowEnd! - 48 * HOUR; } },
  { id: "ssat-1d", label: "1 day before the SSAT window closes", when: (s) => open(s) && s.ssat.windowEnd != null && s.now < s.ssat.windowEnd - DAY, apply: (s) => { s.now = s.ssat.windowEnd! - DAY; } },
  { id: "ssat-exp", label: "SSAT window expired", when: (s) => s.ssat.status === "not_started" && s.ssat.windowEnd != null && s.now <= s.ssat.windowEnd, apply: (s) => { s.now = s.ssat.windowEnd! + MIN; } },
  { id: "ssat-reopen", label: "Admissions reopens the SSAT window (48 h)", when: (s) => ssatExpired(s) && !s.ssat.reopened, apply: (s) => { s.ssat.reopened = true; s.ssat.request = null; s.ssat.windowEnd = endOfDayIST(s.now + 2 * DAY); } },
  { id: "ssat-retake", label: "SSAT retake window opens", when: (s) => s.ssat.windowStart != null && s.now < s.ssat.windowStart, apply: (s) => { s.now = s.ssat.windowStart!; } },
  { id: "ssat-timeup", label: "SSAT time runs out (70 min after start)", when: (s) => s.ssat.status === "in_progress" && !ssatTimeUp(s), apply: (s) => { s.now = (s.ssat.startedAt ?? s.now) + SSAT_MIN * MIN + MIN; s.ssat.dialog = null; } },
  { id: "ssat-pass", label: "SSAT result published (qualified, 82)", when: pending, apply: (s) => { s.now = Math.max(s.now, s.ssat.resultAt ?? s.now); publishResult(s, 82); s.ui.dashView = "ssat"; s.ui.toast = { text: "SSAT cleared. Your application is now unlocked.", tone: "ok" }; } },
  { id: "ssat-fail", label: "SSAT result published (below cutoff, 48)", when: pending, apply: (s) => { s.now = Math.max(s.now, s.ssat.resultAt ?? s.now); publishResult(s, 48); } },
];
