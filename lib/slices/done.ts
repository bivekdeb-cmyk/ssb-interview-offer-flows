// AREA 2 · All done (40–41) — owned by the SSAT/all-done agent.
import type { Scenario } from "../model";

export type DoneSlice = {
  /** Show later steps (R1 / R2 / Decision) if they are added back to the journey (41). */
  later: boolean;
};
export const initDone = (): DoneSlice => ({ later: false });
export const DONE_SCENARIOS: Scenario[] = [];
