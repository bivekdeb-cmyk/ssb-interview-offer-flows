// AREA 1 · Info session — owned by the info-session agent.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { at } from "../core";

/** Host details are only revealed AFTER booking (unknown while picking a slot). */
export type Host = { name: string; role: string; photo: string; bio: string };
export type InfoSlot = { id: string; title: string; start: number; durMin: number; seatsLeft: number | null; host: Host };
export type InfoSlice = {
  slots: InfoSlot[];
  sel: string | null;
  booked: { slotId: string; bookedAt: number; joinLink: string | null } | null;
  /** "Pick another slot" mode while already booked (Keep my slot). */
  picking: boolean;
  attended: boolean;
};

const HOSTS: Host[] = [
  { name: "Prof. Anil Verma", role: "Programme Director, BBA", photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2e?auto=format&fit=crop&w=200&q=70", bio: "15 years teaching strategy and entrepreneurship." },
  { name: "Ishita Rao", role: "Admissions Lead, SSB", photo: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=70", bio: "Guides 2,000+ applicants and parents every cycle." },
];

export const initInfo = (): InfoSlice => ({
  slots: [
    { id: "e1", title: "QA BBA Info Session E1", start: at(0, 18), durMin: 30, seatsLeft: null, host: HOSTS[0] },
    { id: "e2", title: "QA BBA Info Session E2", start: at(0, 20), durMin: 30, seatsLeft: null, host: HOSTS[1] },
  ],
  sel: null,
  booked: null,
  picking: false,
  attended: false,
});

export const infoSlot = (s: State, id: string | null | undefined) => s.info.slots.find((x) => x.id === id) ?? null;

export function infoStep(s: State): StepInfo {
  const I = s.info;
  if (I.attended) return { state: "done", sub: "Attended" };
  const b = I.booked && infoSlot(s, I.booked.slotId);
  if (b) return { state: "on", sub: `Booked: ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(b.start)}` };
  return { state: "on", sub: "Pick a slot" };
}

/** Used by later areas' scenarios to get past this step. */
export function finishInfo(s: State) {
  s.info.booked = { slotId: "e1", bookedAt: s.now, joinLink: "https://meet.google.com/ssb-bba-e1" };
  s.info.attended = true;
}

export const INFO_SCENARIOS: Scenario[] = [
  { id: "01", group: "Dashboard · Info session", title: "Not booked, slots open", rule: "Pick a slot; Book slot stays disabled until one is selected", route: "/dashboard", build: () => {} },
];
export const INFO_JUMPS: Jump[] = [];
