// AREA 3 · Application fee + page states + dashboard application step — owned by the fee agent.
import type { Scenario, Jump, State, StepInfo } from "../model";

export type FeeSlice = {
  amount: number;
  couponsAllowed: boolean;
  coupon: { code: string; status: "idle" | "applied" | "invalid" | "expired"; discount: number };
  status: "due" | "paying" | "failed" | "paid";
  paidAt: number | null;
  receipt: string | null;
};
export const initFee = (): FeeSlice => ({ amount: 1000, couponsAllowed: true, coupon: { code: "", status: "idle", discount: 0 }, status: "due", paidAt: null, receipt: null });

export function feeStep(s: State): StepInfo {
  if (s.fee.status === "paid") return { state: "done", sub: "Paid" };
  return { state: "on", sub: "₹1,000" };
}

export const FEE_SCENARIOS: Scenario[] = [];
export const FEE_JUMPS: Jump[] = [];
