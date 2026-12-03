// AREA 2 · All done (40–41) — owned by the SSAT/all-done agent.
import type { Scenario, State } from "../model";
import { DAY, HOUR, at } from "../core";
import { finishSsat } from "./ssat";

export type DoneSlice = {
  /** Show later steps (R1 / R2 / Decision) if they are added back to the journey (41). */
  later: boolean;
};
export const initDone = (): DoneSlice => ({ later: false });

/** Later journey steps (41). Dates are indicative windows, announced by email. */
export const LATER_STEPS = [
  { id: "r1", title: "Round 1 interview", about: "30-min conversation with the admissions panel", when: `Invites go out from ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(at(12, 10))}` },
  { id: "r2", title: "Round 2 interview", about: "Case discussion with SSB faculty", when: "For students who clear Round 1" },
  { id: "decision", title: "Decision", about: "Admission decision and final scholarship amount", when: "By email and on this dashboard" },
];

/** Every applicant step done: info attended, SSAT submitted, application submitted, fee paid. */
export function finishAll(s: State) {
  finishSsat(s);
  s.academic.status = "completed";
  s.extra.status = "completed";
  s.video.status = "completed";
  s.app.submitted = true;
  s.app.submittedAt = s.now - 2 * HOUR;
  s.fee.status = "paid";
  s.fee.paidAt = s.now - HOUR;
  s.fee.paidAmount = s.fee.amount;
  s.fee.receipt = "SSB-RCPT-26-48213";
  s.ui.section = "review";
}

const G = "Dashboard · All done";
export const DONE_SCENARIOS: Scenario[] = [
  { id: "40", group: G, title: "All steps done: You're all set", rule: "Timeline of everything done + what’s next, receipt, view/download application, share with a parent", route: "/dashboard", build: finishAll },
  { id: "40a", group: G, title: "All set, with SSAT score + scholarship", rule: "When results are published, the score and scholarship band appear in the summary", route: "/dashboard", added: true, build: (s) => { finishAll(s); s.ssat.score = 82; s.ssat.result = "shown"; s.ssat.resultAt = s.now - 4 * HOUR; } },
  { id: "40b", group: G, title: "All set, paid with a coupon", rule: "Timeline and receipt show ₹500 paid with the SSB500 discount line", route: "/dashboard", added: true, build: (s) => { finishAll(s); s.fee.coupon = { code: "SSB500", status: "applied", discount: 500 }; s.fee.paidAmount = 500; } },
  { id: "41", group: G, title: "All set, with later steps (R1/R2/Decision)", rule: "Progress counts only the applicant’s 4 steps; R1/R2/Decision listed under “Coming later”; pill reads “Under review”", route: "/dashboard", build: (s) => { finishAll(s); s.done.later = true; } },
  { id: "m04", group: "Mobile", title: "Mobile: all set", rule: "View with the Mobile toggle · same state as 40 (vertical timeline, receipt, share with parent)", route: "/dashboard", build: finishAll },
];
