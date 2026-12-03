// Aggregates every area's scenarios and time jumps. Areas register theirs in lib/slices/*.
import { initialState, Scenario, Jump, State } from "./model";
import { INFO_SCENARIOS, INFO_JUMPS } from "./slices/info";
import { SSAT_SCENARIOS, SSAT_JUMPS } from "./slices/ssat";
import { DONE_SCENARIOS } from "./slices/done";
import { FEE_SCENARIOS, FEE_JUMPS } from "./slices/fee";
import { ACADEMIC_SCENARIOS } from "./slices/academic";
import { EXTRA_SCENARIOS } from "./slices/extra";
import { HOUR, DAY } from "./core";

const key = (id: string) => {
  // Order: numeric PDF ids (with letter suffixes after their parent), then mobile m01…
  const m = /^(m?)(\d+)([a-z]?)$/.exec(id);
  if (!m) return 9999;
  return (m[1] ? 1000 : 0) + Number(m[2]) * 10 + (m[3] ? m[3].charCodeAt(0) - 96 : 0);
};

export const SCENARIOS: Scenario[] = [
  ...INFO_SCENARIOS, ...SSAT_SCENARIOS, ...FEE_SCENARIOS, ...DONE_SCENARIOS, ...ACADEMIC_SCENARIOS, ...EXTRA_SCENARIOS,
].sort((a, b) => key(a.id) - key(b.id));

export const JUMPS: Jump[] = [
  { id: "+1h", label: "+1 hour", when: () => true, apply: (s) => { s.now += HOUR; } },
  { id: "+1d", label: "+1 day", when: () => true, apply: (s) => { s.now += DAY; } },
  ...INFO_JUMPS, ...SSAT_JUMPS, ...FEE_JUMPS,
];

export function buildScenario(id: string): State {
  const s = initialState();
  SCENARIOS.find((x) => x.id === id)?.build(s);
  return s;
}
