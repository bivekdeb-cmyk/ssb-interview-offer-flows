// AREA 5 · All set (40) — owned by the fee agent.
import type { Scenario, State } from "../model";
import { at } from "../core";
import { finishFee } from "./fee";

export type DoneSlice = {
  /** Kept for compatibility; v2 no longer lists later steps in the sidebar. */
  later: boolean;
};
export const initDone = (): DoneSlice => ({ later: false });

/** What happens after the fee (shown on the All set screen). No deadlines: dates are announced by email. */
export const LATER_STEPS = [
  { id: "review", title: "Application review", about: "The admissions team reviews your application and test result", when: "Starts now" },
  { id: "r1", title: "Interview", about: "A conversation with the admissions panel", when: `Invites go out from ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(at(12, 10))}` },
  { id: "decision", title: "Decision", about: "Admission decision and scholarship", when: "By email and on this dashboard" },
];

/** Every applicant step done: info attended, test passed, application submitted, fee paid. */
export function finishAll(s: State) {
  finishFee(s);
}

export const DONE_SCENARIOS: Scenario[] = [
  { id: "40", group: "Dashboard · All done", title: "All set · Paid", rule: "v2: simple 'All set · Paid' — no coupon, no score, no share-with-parent; what happens next", route: "/dashboard", build: finishAll },
  { id: "m04", group: "Mobile", title: "Mobile: all set", rule: "v2: view with the Mobile toggle · same state as 40", route: "/dashboard", build: finishAll },
];
