// AREA 3 · Application fee + page states + dashboard application step — owned by the fee agent.
import type { Scenario, Jump, State, StepInfo, SectionId } from "../model";
import { at, fmt, DAY, HOUR, MIN } from "../core";
import { finishSsat } from "./ssat";
import { finishInfo } from "./info";
import { finishAcademic } from "./academic";
import { finishExtra, finishVideo } from "./extra";

export type CouponStatus = "idle" | "checking" | "applied" | "invalid" | "expired" | "wrong_program" | "used";
export type FeeStatus =
  | "due"        // 30–33: not paid yet
  | "paying"     // 34: creating the payment order ("Paying…")
  | "gateway"    // secure checkout sheet is open
  | "pending"    // 34a: gateway hasn't confirmed yet
  | "failed"     // 34c: bank / gateway declined
  | "cancelled"  // 34c: student closed the checkout
  | "paid";      // 34b: done, receipt available

export type FeeSlice = {
  amount: number;
  couponsAllowed: boolean;
  coupon: { code: string; status: CouponStatus; discount: number };
  status: FeeStatus;
  /** Consecutive "couldn't start the payment" failures (35; banner after 2). */
  startFails: number;
  /** Demo: how many upcoming Pay clicks fail to start. */
  failStarts: number;
  attemptRef: string | null;
  attemptAt: number | null;
  method: "upi" | "card" | "netbanking";
  /** "Ask a parent to pay" link shared at. */
  parentLinkAt: number | null;
  paidBy: "student" | "parent" | null;
  paidAt: number | null;
  paidAmount: number | null;
  receipt: string | null;
};

export const initFee = (): FeeSlice => ({
  amount: 1000,
  couponsAllowed: true,
  coupon: { code: "", status: "idle", discount: 0 },
  status: "due",
  startFails: 0,
  failStarts: 0,
  attemptRef: null,
  attemptAt: null,
  method: "upi",
  parentLinkAt: null,
  paidBy: null,
  paidAt: null,
  paidAmount: null,
  receipt: null,
});

/** Round 1 application deadline: 21 Dec 2026, 11:59 PM IST. */
export const APP_DEADLINE = at(18, 23, 59);
export const COUPON_EXPIRED_ON = at(-3, 23, 59); // 30 Nov 2026

/** Simulated coupon server. */
const COUPONS: Record<string, { status: CouponStatus; discount: number }> = {
  SSB500: { status: "applied", discount: 500 },
  FULLWAIVER: { status: "applied", discount: 1000 },
  OLD2025: { status: "expired", discount: 0 },
  EARLYBIRD: { status: "expired", discount: 0 },
  MBA500: { status: "wrong_program", discount: 0 },
  SSBFRIEND: { status: "used", discount: 0 },
};
export const checkCoupon = (code: string) => COUPONS[code.trim().toUpperCase()] ?? { status: "invalid" as CouponStatus, discount: 0 };

export const payable = (s: State) => Math.max(0, s.fee.amount - (s.fee.coupon.status === "applied" ? s.fee.coupon.discount : 0));

export function feeStep(s: State): StepInfo {
  const f = s.fee;
  if (f.status === "paid") return { state: "done", sub: f.paidAmount === 0 ? "Waived" : "Paid" };
  if (f.status === "failed" || f.status === "cancelled") return { state: "on", sub: "Action needed" };
  if (f.status === "pending") return { state: "on", sub: "Processing" };
  return { state: "on", sub: fmt.money(payable(s)) };
}

/** First incomplete application section (where "Start/Continue application" lands). */
export function nextSection(s: State): SectionId | "review" {
  if (s.academic.status !== "completed") return "academic";
  if (s.extra.status !== "completed") return "extra";
  if (s.video.status !== "completed") return "video";
  return "review";
}

/** Gets past the application step: info + SSAT done, all sections completed and submitted. */
export function finishApp(s: State) {
  finishSsat(s);
  finishAcademic(s);
  finishExtra(s);
  finishVideo(s);
  s.review.truth = true;
  s.review.parent = true;
  s.app.submitted = true;
  s.app.submittedAt = s.now - 2 * HOUR;
  s.ui.section = "review";
}

export const newRef = (s: State) => `pay_N${(Math.floor(s.now / 1000) % 2_000_000_000).toString(36).toUpperCase()}`;

export function markPaid(s: State, by: "student" | "parent" = "student") {
  s.fee.paidAmount = payable(s);
  s.fee.status = "paid";
  s.fee.paidBy = by;
  s.fee.paidAt = s.now;
  s.fee.startFails = 0;
  s.fee.attemptRef = s.fee.attemptRef ?? newRef(s);
  s.fee.receipt = `SSB-RCPT-26-${String(4800 + (Math.floor(s.now / 1000) % 199)).padStart(6, "0")}`;
}

/** Gets past the fee step (used by the all-done area). */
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
  { id: "20", group: G_APP, title: "Application not started", rule: "3 sections, ~25 min, autosave · Start application opens Academic details", route: "/dashboard",
    build: (s) => { partial(s, 0); } },
  { id: "21", group: G_APP, title: "1 of 3 sections done", rule: "CTA names the next section: Continue: Extracurriculars", route: "/dashboard",
    build: (s) => { partial(s, 1); s.ui.section = "extra"; } },
  { id: "22", group: G_APP, title: "2 of 3 sections done", rule: "Only the video essay is left; completed rows can be edited", route: "/dashboard",
    build: (s) => { partial(s, 2); s.ui.section = "video"; } },
  { id: "22a", group: G_APP, title: "All sections done, not submitted", rule: "Ready to submit — the fee stays locked until the form is submitted", route: "/dashboard", added: true,
    build: (s) => { partial(s, 3); s.ui.section = "review"; } },
  { id: "22b", group: G_APP, title: "Deadline in less than 72 hours", rule: "Amber banner with days left and the exact deadline", route: "/dashboard", added: true,
    build: (s) => { partial(s, 1); s.now = APP_DEADLINE - 2 * DAY - 5 * HOUR; } },
  { id: "22c", group: G_APP, title: "Deadline passed (applications closed)", rule: "Closed pill; no form access; counsellor helps with the next intake", route: "/dashboard", added: true,
    build: (s) => { partial(s, 1); s.now = APP_DEADLINE + 6 * HOUR; } },

  // ---- Dashboard · Application fee (30–35) ----
  { id: "30", group: G_FEE, title: "Fee due, with coupon field", rule: "₹1,000 incl. taxes · coupons: SSB500, FULLWAIVER, OLD2025, MBA500, SSBFRIEND or anything else", route: "/dashboard",
    build: (s) => { finishApp(s); } },
  { id: "30a", group: G_FEE, title: "Applying a coupon", rule: "Apply shows a spinner, input read-only, Pay disabled while we check", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "checking", discount: 0 }; } },
  { id: "30b", group: G_FEE, title: "Coupon applied", rule: "Code becomes a chip with Remove; total ₹500 with ₹1,000 struck through", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "applied", discount: 500 }; } },
  { id: "30c", group: G_FEE, title: "100% coupon, nothing to pay", rule: "₹0 total → Confirm, no payment needed (no gateway); receipt shows the waiver", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "FULLWAIVER", status: "applied", discount: 1000 }; } },
  { id: "30d", group: G_FEE, title: "Payment link shared with a parent", rule: "Ask a parent to pay → shareable link; page updates when they pay (time jump)", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.parentLinkAt = s.now - 20 * MIN; } },
  { id: "31", group: G_FEE, title: "Fee due, coupons not allowed", rule: "No coupon UI at all; a quiet line offers help with the fee", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.couponsAllowed = false; } },
  { id: "32", group: G_FEE, title: "Invalid coupon", rule: "Inline error clears on edit; Pay stays enabled at the full amount", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSBBBA50", status: "invalid", discount: 0 }; } },
  { id: "32a", group: G_FEE, title: "Coupon not for BBA / already used", rule: "MBA500 → not valid for BBA; SSBFRIEND → already used", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "MBA500", status: "wrong_program", discount: 0 }; } },
  { id: "33", group: G_FEE, title: "Expired coupon", rule: "Expired code → error names the expiry date", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.coupon = { code: "EARLYBIRD", status: "expired", discount: 0 }; } },
  { id: "34", group: G_FEE, title: "Payment starting (Paying…)", rule: "Opening secure payment overlay; coupon locked; checkout opens next", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.status = "paying"; s.fee.attemptAt = s.now; s.fee.attemptRef = newRef(s); } },
  { id: "34a", group: G_FEE, title: "Payment processing (pending)", rule: "Gateway hasn't confirmed — don't pay again; Check status / time jumps", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.status = "pending"; s.fee.attemptAt = s.now - 3 * MIN; s.fee.attemptRef = newRef(s); } },
  { id: "34b", group: G_FEE, title: "Payment successful, receipt", rule: "Amount, paid on, Txn ID, receipt download; Continue goes to All done", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.attemptRef = newRef(s); markPaid(s); s.ui.dashView = "fee"; } },
  { id: "34c", group: G_FEE, title: "Payment failed or cancelled", rule: "Amber, not red; nothing lost; Try again / Pay another way; coupon stays applied", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.coupon = { code: "SSB500", status: "applied", discount: 500 }; s.fee.status = "failed"; s.fee.method = "card"; s.fee.attemptAt = s.now - 4 * MIN; s.fee.attemptRef = newRef(s); } },
  { id: "34d", group: G_FEE, title: "Already paid (by a parent)", rule: "Guard against double charges: the parent's link payment shows as paid", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.parentLinkAt = s.now - 3 * HOUR; s.fee.attemptRef = newRef(s); markPaid(s, "parent"); s.fee.paidAt = s.now - 40 * MIN; s.ui.dashView = "fee"; } },
  { id: "35", group: G_FEE, title: "Payment could not start", rule: "Error toast; nothing charged. Demo: the next Pay fails again (→ 35a), the one after works", route: "/dashboard",
    build: (s) => { finishApp(s); s.fee.startFails = 1; s.fee.failStarts = 1; s.ui.toast = { text: "We couldn't start the payment. Please try again.", tone: "err" }; } },
  { id: "35a", group: G_FEE, title: "Payment failed to start twice", rule: "After 2 consecutive failures: banner + Ask a parent to pay", route: "/dashboard", added: true,
    build: (s) => { finishApp(s); s.fee.startFails = 2; } },

  // ---- Page states (50–53) ----
  { id: "50", group: G_PAGE, title: "Page loading", rule: "Skeleton of the full portal shell; slow-connection note after 8s", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "loading"; } },
  { id: "51", group: G_PAGE, title: "Server error, with Retry", rule: "Inside the shell; progress is safe; Try again shows the skeleton, then loads", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "error_server"; } },
  { id: "52", group: G_PAGE, title: "Step not available yet", rule: "Opened the form before the SSAT (e.g. a bookmark); names the blocking step", route: "/application",
    build: (s) => { finishInfo(s); s.ssat.windowEnd = s.now + 7 * DAY; s.page = "error_unavailable"; } },
  { id: "53", group: G_PAGE, title: "Server message (no retry)", rule: "Admissions message, not a fake 'load error'; counsellor Call / WhatsApp", route: "/dashboard",
    build: (s) => { partial(s, 1); s.page = "error_message"; } },

  // ---- Mobile ----
  { id: "m03", group: "Mobile", title: "Dashboard, fee due", rule: "Same as 30 — view with the Mobile toggle", route: "/dashboard",
    build: (s) => { finishApp(s); } },
];

export const FEE_JUMPS: Jump[] = [
  { id: "fee-still", label: "+30 min · payment still processing", when: (s) => s.fee.status === "pending", apply: (s) => { s.now += 30 * MIN; } },
  { id: "fee-confirm", label: "Bank confirms the payment", when: (s) => s.fee.status === "pending", apply: (s) => { s.now += 2 * MIN; markPaid(s); s.ui.dashView = "fee"; s.ui.toast = { text: "Payment received — your receipt is ready" }; } },
  { id: "fee-parent", label: "Parent pays via the shared link", when: (s) => !!s.fee.parentLinkAt && s.fee.status !== "paid", apply: (s) => { s.now += 10 * MIN; s.fee.attemptRef = newRef(s); markPaid(s, "parent"); s.ui.dashView = "fee"; s.ui.toast = { text: `${s.student.parent.name} paid the application fee` }; } },
  { id: "app-3d", label: "2 days before applications close", when: (s) => !s.app.submitted && s.now < APP_DEADLINE - 2 * DAY, apply: (s) => { s.now = APP_DEADLINE - 2 * DAY - 5 * HOUR; } },
  { id: "app-closed", label: "Application deadline passes", when: (s) => !s.app.submitted && s.now < APP_DEADLINE, apply: (s) => { s.now = APP_DEADLINE + HOUR; } },
];
