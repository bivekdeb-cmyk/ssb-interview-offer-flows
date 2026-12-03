// AREA 2 · SSAT — owned by the SSAT/all-done agent.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { DAY } from "../core";
import { finishInfo } from "./info";

export type SsatSlice = {
  status: "not_started" | "in_progress" | "submitted" | "below_cutoff";
  /** How results are surfaced after submission. */
  result: "none" | "pending" | "shown";
  score: number | null;
  cutoff: number;
  practice: boolean;
  /** Deadline to take the test (7 days after the step unlocks). */
  windowEnd: number | null;
  submittedAt: number | null;
};

export const initSsat = (): SsatSlice => ({ status: "not_started", result: "none", score: null, cutoff: 60, practice: false, windowEnd: null, submittedAt: null });

export function ssatStep(s: State): StepInfo {
  const t = s.ssat;
  if (t.status === "submitted") return { state: "done", sub: "Submitted" };
  if (t.status === "below_cutoff") return { state: "blocked", sub: "Below cutoff" };
  if (t.status === "in_progress") return { state: "on", sub: "In progress" };
  return { state: "on", sub: "70 minutes" };
}

export function finishSsat(s: State) {
  finishInfo(s);
  s.ssat.status = "submitted";
  s.ssat.submittedAt = s.now - DAY;
}

export const SSAT_SCENARIOS: Scenario[] = [
  { id: "10", group: "Dashboard · SSAT", title: "Not started (info session attended)", rule: "70 minutes, one sitting, within 7 days", route: "/dashboard", build: (s) => { finishInfo(s); s.ssat.windowEnd = s.now + 7 * DAY; } },
];
export const SSAT_JUMPS: Jump[] = [];
