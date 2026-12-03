// AREA 2 · Test (SSAT) — owned by the SSAT agent.
// v2: the test runs on HireTest. No deadlines, no result-pending, no retakes. Pass → the applicant moves ahead automatically.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { HOUR, MIN } from "../core";
import { PROGRAM } from "../program";
import { finishInfo } from "./info";

export const SSAT_MIN = PROGRAM.test.durationMin;

export type SsatSlice = {
  status: "not_started" | "in_progress" | "passed" | "failed";
  /** Opened on HireTest. */
  startedAt: number | null;
  /** Result came back from HireTest. */
  resultAt: number | null;
  /** System compatibility checks (HireTest mock) run so far — unlimited, no score. */
  practiceRuns: number;
  practiceAt: number | null;
  // ---- legacy (v1) fields: unused by v2 UI, kept optional so other slices still compile ----
  windowEnd?: number | null;
  score?: number | null;
  result?: string;
};

export const initSsat = (): SsatSlice => ({ status: "not_started", startedAt: null, resultAt: null, practiceRuns: 0, practiceAt: null });

/** Selector for the application page's persistent "You've qualified the test" banner. */
export const ssatPassed = (s: State) => s.ssat.status === "passed";

export function ssatStep(s: State): StepInfo {
  const t = s.ssat;
  if (t.status === "passed") return { state: "done", sub: "Qualified" };
  if (t.status === "failed") return { state: "blocked", sub: "Not qualified" };
  if (t.status === "in_progress") return { state: "on", sub: "Test in progress" };
  return { state: "on", sub: `${SSAT_MIN} min · take it anytime` };
}

/** Used by later areas' scenarios to get past this step. */
export function finishSsat(s: State) {
  finishInfo(s);
  s.ssat.status = "passed";
  s.ssat.startedAt = s.now - 12 * HOUR - SSAT_MIN * MIN;
  s.ssat.resultAt = s.now - 12 * HOUR;
}

/** Start test → opens HireTest directly (simulated). */
export function startSsat(d: State) {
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

const notStarted = (s: State) => { finishInfo(s); };
const inProgress = (s: State) => { notStarted(s); s.ssat.status = "in_progress"; s.ssat.startedAt = s.now - 20 * MIN; };
const failed = (s: State) => { notStarted(s); s.ssat.status = "failed"; s.ssat.startedAt = s.now - 3 * HOUR; s.ssat.resultAt = s.now - 2 * HOUR; };
const G = "Dashboard · SSAT";

export const SSAT_SCENARIOS: Scenario[] = [
  { id: "10", group: G, title: "Not started", rule: "v2: duration, “take it anytime” window and status only (no deadline/countdown); Before you start = HireTest instructions from PROGRAM; practice banner = system compatibility check", route: "/dashboard", build: notStarted },
  { id: "10a", group: G, title: "Test in progress", rule: "v2: Start test opens HireTest directly (no interstitial); dashboard shows “Test in progress” + Return to test", route: "/dashboard", build: inProgress },
  { id: "11", group: G, title: "Compatibility check done", rule: "v2: practice is a system compatibility check on a HireTest mock: unlimited runs, no score, no answers view", route: "/dashboard", build: (s) => { notStarted(s); s.ssat.practiceRuns = 1; s.ssat.practiceAt = s.now - HOUR; } },
  { id: "12", group: G, title: "Passed → moved ahead to Application", rule: "v2: passing moves the applicant ahead automatically; dashboard opens on the Application step (application page shows “You've qualified the test”)", route: "/dashboard", build: (s) => { finishSsat(s); } },
  { id: "12a", group: G, title: "Passed, test step reopened", rule: "v2: test step from the sidebar: qualified, no score shown, Continue to application", route: "/dashboard", build: (s) => { finishSsat(s); s.ui.dashView = "ssat"; } },
  { id: "14", group: G, title: "Not qualified", rule: "v2: simplified screen, single “Talk to counsellor” CTA (no counsellor name, no call-slot picker, no retake)", route: "/dashboard", build: failed },
  { id: "14a", group: G, title: "Not qualified, counsellor popup", rule: "v2: “Talk to counsellor” shows “Your counsellor will connect with you shortly”", route: "/dashboard", build: (s) => { failed(s); s.ui.modal = { title: "Your counsellor will connect with you shortly", body: ["We've let your admissions counsellor know. Expect a call or WhatsApp message soon."] }; } },
  { id: "m10", group: "Mobile", title: "Mobile: test not started", rule: "v2: View with the Mobile toggle · same state as 10 (laptop-only notice)", route: "/dashboard", build: notStarted },
  { id: "m10a", group: "Mobile", title: "Mobile: test in progress", rule: "v2: View with the Mobile toggle · same state as 10a", route: "/dashboard", build: inProgress },
  { id: "m14", group: "Mobile", title: "Mobile: not qualified", rule: "v2: View with the Mobile toggle · same state as 14", route: "/dashboard", build: failed },
];

const prog = (s: State) => s.ssat.status === "in_progress";
export const SSAT_JUMPS: Jump[] = [
  { id: "ssat-pass", label: "Test result: qualified (moves to Application)", when: prog, apply: (s) => { s.now += 75 * MIN; ssatResult(s, true); } },
  { id: "ssat-fail", label: "Test result: not qualified", when: prog, apply: (s) => { s.now += 75 * MIN; ssatResult(s, false); } },
];
