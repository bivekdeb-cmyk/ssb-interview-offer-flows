// AREA 5 · Dashboard application step, application fee, page states — owned by the fee agent.
import type { Scenario, Jump, State, StepInfo, SectionId } from "../model";
import { fmt, HOUR, MIN } from "../core";
import { PROGRAM } from "../program";
import { finishSsat } from "./ssat";
import { finishInfo } from "./info";
import { finishAcademic } from "./academic";
import { finishExtra, finishVideo } from "./extra";

export type CouponStatus = "idle" | "checking" | "applied" | "invalid";
export type FeeStatus =
  | "due"        // 30–32: not paid yet
  | "paying"     // 34: creating the Razorpay order ("Paying…")
  | "gateway"    // Razorpay checkout is open
  | "failed"     // 34c: bank / gateway declined
  | "paid";      // All set · Paid

export type FeeSlice = {
  amount: number;
  coupon: { code: string; status: CouponStatus; discount: number };
  status: FeeStatus;
  /** Demo: how many upcoming Pay clicks fail to start (35). */
  failStarts: number;
  attemptRef: string | null;
  attemptAt: number | null;
  paidAt: number | null;
  paidAmount: number | null;
};

export const initFee = (): FeeSlice => ({
  amount: PROGRAM.fee.amount,
  coupon: { code: "", status: "idle", discount: 0 },
  status: "due",
  failStarts: 0,
  attemptRef: null,
  attemptAt: null,
  paidAt: null,
  paidAmount: null,
});

/** Simulated coupon server: SSB500 is valid, anything else is invalid. */
const COUPONS: Record<string, number> = { SSB500: 500 };
export const checkCoupon = (code: string): { status: CouponStatus; discount: number } => {
  const d = COUPONS[code.trim().toUpperCase()];
  return d ? { status: "applied", discount: d } : { status: "invalid", discount: 0 };
};

export const payable = (s: State) => Math.max(0, s.fee.amount - (s.fee.coupon.status === "applied" ? s.fee.coupon.discount : 0));

export function feeStep(s: State): StepInfo {
  const f = s.fee;
  if (f.status === "paid") return { state: "done", sub: "Paid" };
  if (f.status === "failed") return { state: "on", sub: "Payment failed" };
  return { state: "on", sub: fmt.money(payable(s)) };
}

/** First incomplete application section (where "Start/Continue application" lands). */
export function nextSection(s: State): SectionId | "review" {
  if (s.academic.status !== "completed") return "academic";
  if (s.extra.status !== "completed") return "extra";
  if (s.video.status !== "completed") return "video";
  return "review";
}

/** Gets past the application step: info + test done, all sections completed and submitted. */
export function finishApp(s: State) {
  finishSsat(s);
  finishAcademic(s);
  finishExtra(s);
  finishVideo(s);
  s.app.submitted = true;
  s.app.submittedAt = s.now - 2 * HOUR;
  s.ui.section = "review";
}

export const newRef = (s: State) => `pay_N${(Math.floor(s.now / 1000) % 2_000_000_000).toString(36).toUpperCase()}`;

export function markPaid(s: State) {
  s.fee.paidAmount = payable(s);
  s.fee.status = "paid";
  s.fee.paidAt = s.now;
  s.fee.attemptRef = s.fee.attemptRef ?? newRef(s);
}

/** Gets past the fee step. */
export function finishFee(s: State) {
  finishApp(s);
  s.fee.attemptRef = newRef(s);
  markPaid(s);
  s.fee.paidAt = s.now - HOUR;
}

const G_APP = "Dashboard · Application";
const G_FEE = "Dashboard · Application fee";
const G_PAGE = "Page states";

function partial(s: State, done: number) {
  finishSsat(s);
  if (done >= 1) finishAcademic(s);
  if (done >= 2) finishExtra(s);
  if (done >= 3) finishVideo(s);
}

export const FEE_SCENARIOS: Scenario[] = [
  // ---- Dashboard · Application (20–22) ----
  { id: "20", group: G_APP, title: "Application not started", rule: "v2: no deadline; 'Keep these ready' comes from the program config · Start application opens Academic details", route: "/dashboard",
    build: (s) => { partial(s, 0); } },
  { id: "21", group: G_APP, title: "1 of 3 sections done", rule: "v2: no deadline banner · CTA names the next section: Continue: Extracurriculars", route: "/dashboard",
    build: (s) => { partial(s, 1); s.ui.section = "extra"; } },
  { id: "22", group: G_APP, title: "2 of 3 sections done", rule: "Only the video essay is left; completed rows can be edited", route: "/dashboard",
    build: (s) => { partial(s, 2); s.ui.section = "video"; } },
  { id: "22a", group: G_APP, title: "All sections done, not submitted", rule: "Ready to submit — the fee stays locked until the form is submitted", route: "/dashboard", added: true,
    build: (s) => { partial(s, 3); s.ui.section = "review"; } },
  { id: "22d", group: G_APP, title: "Application completed", rule: "v2: after submit — 'Application completed, our team will get back to you with next steps'; view the application read-only", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.app.submittedAt = s.now - 5 * MIN; s.ui.dashView = "app"; } },

  // ---- Dashboard · Application fee (30–35) ----
  { id: "30", group: G_FEE, title: "Fee due, with coupon field", rule: "v2: 'Application completed' banner on top · amount + coupon field (SSB500 works, anything else invalid) · Razorpay", route: "/dashboard",
    build: (s) => { finishApp(s); } },
  { id: "30a", group: G_FEE, title: "Applying a coupon", rule: "Apply shows a spinner, input read-only, Pay disabled while we check", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "checking", discount: 0 }; } },
  { id: "30b", group: G_FEE, title: "Coupon applied", rule: "Code becomes a chip with Remove; total ₹500 with ₹1,000 struck through", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "applied", discount: 500 }; } },
  { id: "32", group: G_FEE, title: "Invalid coupon", rule: "v2: one error for every bad code: 'Invalid coupon' · clears on edit; Pay stays enabled at the full amount", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSBBBA50", status: "invalid", discount: 0 }; } },
  { id: "34", group: G_FEE, title: "Razorpay checkout", rule: "v2: Razorpay as is (simulated) · closing it just returns to the fee screen, no 'cancelled' screen", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.status = "gateway"; s.fee.attemptAt = s.now; s.fee.attemptRef = newRef(s); } },
  { id: "34c", group: G_FEE, title: "Payment failed", rule: "Amber, not red; refund note; Try again · coupon stays applied", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "applied", discount: 500 }; s.fee.status = "failed"; s.fee.attemptAt = s.now - 4 * MIN; s.fee.attemptRef = newRef(s); } },
  { id: "35", group: G_FEE, title: "Payment could not start", rule: "Error toast; nothing charged. Demo: the next Pay fails again, the one after works", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.failStarts = 1; s.ui.toast = { text: "We couldn't start the payment. Please try again.", tone: "err" }; } },

  // ---- Page states (50–53) — unchanged in v2 ----
  { id: "50", group: G_PAGE, title: "Page loading", rule: "Skeleton of the full portal shell; slow-connection note after 8s", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "loading"; } },
  { id: "51", group: G_PAGE, title: "Server error, with Retry", rule: "Inside the shell; progress is safe; Try again shows the skeleton, then loads", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "error_server"; } },
  { id: "52", group: G_PAGE, title: "Step not available yet", rule: "Opened the form before the test (e.g. a bookmark); names the blocking step", route: "/application",
    build: (s) => { finishInfo(s); s.page = "error_unavailable"; } },
  { id: "53", group: G_PAGE, title: "Server message (no retry)", rule: "Admissions message, not a fake 'load error'; counsellor Call / WhatsApp", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "error_message"; } },

  // ---- Mobile ----
  { id: "m03", group: "Mobile", title: "Dashboard, fee due", rule: "v2: same as 30 — view with the Mobile toggle", route: "/dashboard",
    build: (s) => { finishApp(s); } },
];

export const FEE_JUMPS: Jump[] = [];
