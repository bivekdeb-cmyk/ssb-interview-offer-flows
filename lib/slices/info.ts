// AREA 1 · Info session — owned by the info-session agent.
// Only TYPES come from ../model (it imports this file); runtime helpers come from ../core.
// v2 (design review): Drona not Zoom, next 2–3 slots only, no seats/fill states, no reschedule cap,
// join + copy link disabled until 15 min before, no recordings, no confirming/attended screens.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { at, fmt, MIN, DAY } from "../core";
import { PROGRAM } from "../program";

/** From the events admin "Instructor" section. Null = not assigned yet ("Host to be confirmed"). */
export type Host = { name: string; position: string; org: string; linkedin: string; photo: string; details: string };
export type InfoSlot = { id: string; title: string; start: number; durMin: number; host: Host | null };
export type InfoSlice = {
  /** Upcoming slots from the cohort's event group. */
  slots: InfoSlot[];
  sel: string | null;
  booked: { slotId: string; bookedAt: number; joinLink: string } | null;
  /** Back on slot selection after confirming "Reschedule". */
  picking: boolean;
  /** "Reschedule?" confirm modal open. */
  confirm: boolean;
  /** Booking request in flight. */
  busy: boolean;
  /** Prototype: next booking attempt fails (booking error). */
  failNext: boolean;
  /** Clicked Join during the session (drives done vs missed after it ends). */
  joined: boolean;
  attended: boolean;
  attendedAt: number | null;
  /** Slots booked but not attended. */
  missed: string[];
};

// ---------- rules ----------
/** Slots starting within this window are hidden from the picker. */
export const BOOK_CLOSE_MIN = 15;
/** Join + Copy link enable this long before the start. */
export const LINK_MIN = 15;
/** The picker shows only the next few upcoming slots. */
export const SHOW_SLOTS = 3;

const ph = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=240&q=70`;
const ORG = "Scaler School of Business";
export const HOSTS: Host[] = [
  { name: "Priya Menon", position: "Senior Admissions Counsellor", org: ORG, linkedin: "https://www.linkedin.com/in/priya-menon-ssb", photo: ph("photo-1580489944761-15a19d654956"), details: "Has guided 1,200+ students and parents through admissions. Ask her anything about fees, scholarships and the test." },
  { name: "Prof. Anil Verma", position: "Programme Director", org: ORG, linkedin: "https://www.linkedin.com/in/anil-verma-ssb", photo: ph("photo-1507003211169-0a1dd7228f2e"), details: "Designed the work-integrated curriculum. He'll walk you through the four years, live projects and how you're assessed." },
  { name: "Karan Malhotra", position: "Head of Student Experience", org: ORG, linkedin: "https://www.linkedin.com/in/karan-malhotra-ssb", photo: ph("photo-1500648767791-00dcc994a43e"), details: "Runs campus life, clubs and the global immersions. Ask him what a normal week looks like." },
];

const slot = (id: string, day: number, h: number, host: number | null): InfoSlot => ({
  id, title: PROGRAM.info.sessionName, start: at(day, h), durMin: 30, host: host === null ? null : HOSTS[host],
});
const link = (id: string) => `https://drona.scaler.com/join/ssb-info-${id}`;

export const initInfo = (): InfoSlice => ({
  slots: [slot("e1", 0, 18, 0), slot("e2", 0, 20, 1), slot("e3", 2, 11, 2), slot("e4", 3, 17, 0)],
  sel: null,
  booked: null,
  picking: false,
  confirm: false,
  busy: false,
  failNext: false,
  joined: false,
  attended: false,
  attendedAt: null,
  missed: [],
});

// ---------- formatting ----------
const wd = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(ms);
/** "Thu, 3 Dec 2026 · 6:00 PM IST" */
export const infoDt = (ms: number) => `${wd(ms)}, ${fmt.day(ms)} · ${fmt.time(ms)} IST`;
/** "Thu, 3 Dec, 6:00 PM IST" */
export const infoShort = (ms: number) => `${fmt.date(ms)}, ${fmt.time(ms)} IST`;

// ---------- derived ----------
export const infoSlot = (s: State, id: string | null | undefined) => s.info.slots.find((x) => x.id === id) ?? null;
export const slotEnd = (x: InfoSlot) => x.start + x.durMin * MIN;
export const bookedSlot = (s: State) => infoSlot(s, s.info.booked?.slotId);

/** Next 2–3 upcoming slots: past slots and slots starting within 15 min are hidden; the current booking is excluded. */
export const visibleSlots = (s: State) =>
  s.info.slots
    .filter((x) => x.start - BOOK_CLOSE_MIN * MIN > s.now && x.id !== s.info.booked?.slotId)
    .sort((a, b) => a.start - b.start)
    .slice(0, SHOW_SLOTS);

/** pick · booked (> 15 min to go, join disabled) · open (join window) · live · missed · done */
export type InfoPhase = "pick" | "booked" | "open" | "live" | "missed" | "done";
export function infoPhase(s: State): InfoPhase {
  const I = s.info;
  if (I.attended) return "done";
  const b = bookedSlot(s);
  if (!b) return "pick";
  const t = s.now;
  if (t < b.start - LINK_MIN * MIN) return "booked";
  if (t < b.start) return "open";
  if (t < slotEnd(b)) return "live";
  return I.joined ? "done" : "missed";
}
export const canReschedule = (s: State) => ["booked", "open"].includes(infoPhase(s));

export function infoStep(s: State): StepInfo {
  const p = infoPhase(s);
  const b = bookedSlot(s);
  if (p === "done") return { state: "done", sub: b ? `Attended · ${fmt.date(b.start).split(", ")[1]}` : "Attended" };
  if (p === "pick") return { state: "on", sub: visibleSlots(s).length ? "Pick a slot" : "No slots open" };
  if (p === "live") return { state: "on", sub: "Live now" };
  if (p === "missed") return { state: "on", sub: "Missed, book another slot" };
  return { state: "on", sub: `Booked: ${fmt.date(b!.start)} · ${fmt.time(b!.start)} IST` };
}

// ---------- actions (mutate a draft) ----------
const say = (s: State, text: string, tone: "ok" | "err" = "ok") => { s.ui.toast = { text, tone }; };

/** Books I.sel: a new booking, a reschedule, or a rebook after a missed session. */
export function bookInfo(s: State) {
  const I = s.info;
  const x = infoSlot(s, I.sel);
  I.busy = false;
  if (!x) return;
  const phase = infoPhase(s);
  const prev = I.booked?.slotId;
  if (I.failNext) {
    I.failNext = false;
    say(s, "We couldn't book that slot. Check your connection and try again.", "err");
    return;
  }
  const moving = !!prev && phase !== "missed";
  if (prev && phase === "missed") I.missed.push(prev);
  I.booked = { slotId: x.id, bookedAt: s.now, joinLink: link(x.id) };
  I.picking = false;
  I.sel = null;
  I.joined = false;
  say(s, moving
    ? `Rescheduled to ${infoShort(x.start)}. Your admissions team has been notified.`
    : `You're booked for ${infoShort(x.start)}. We've sent the details to your email and WhatsApp.`);
}

/** Session over and joined: the applicant moves ahead on their own. */
export function markInfoAttended(s: State) {
  const b = bookedSlot(s);
  if (b && s.now < slotEnd(b)) s.now = slotEnd(b) + 10 * MIN;
  s.info.attended = true;
  s.info.joined = true;
  s.info.attendedAt = b ? b.start + 2 * MIN : s.now;
  s.info.picking = false;
  s.info.confirm = false;
  s.ui.dashView = null;
}

/** Used by later areas' scenarios to get past this step (attended a session the day before "now"). */
export function finishInfo(s: State) {
  if (!infoSlot(s, "e0")) s.info.slots.unshift(slot("e0", -1, 18, 0));
  s.info.booked = { slotId: "e0", bookedAt: s.now - 3 * DAY, joinLink: link("e0") };
  s.info.attended = true;
  s.info.joined = true;
  s.info.attendedAt = at(-1, 18, 2);
}

// ---------- scenarios ----------
const G = "Dashboard · Info session";
const bookE = (s: State, id: string, bookedAgo = 2 * DAY) => {
  s.info.booked = { slotId: id, bookedAt: s.now - bookedAgo, joinLink: link(id) };
};

export const INFO_SCENARIOS: Scenario[] = [
  { id: "01", group: G, title: "Pick a slot", rule: "v2: format line once at the top, brochure on the banner, next 3 slots with the time most prominent, no seats left, no host", route: "/dashboard", build: () => {} },
  { id: "02", group: G, title: "Slot selected, Book slot enabled", rule: "v2: selected card turns green with a check; Book slot in the action bar", route: "/dashboard", build: (s) => { s.info.sel = "e1"; } },
  { id: "05a", group: G, title: "Booking error", rule: "v2: error toast, selection kept so they can retry", route: "/dashboard", added: true, build: (s) => { s.info.sel = "e1"; s.ui.toast = { text: "We couldn't book that slot. Check your connection and try again.", tone: "err" }; } },
  { id: "06", group: G, title: "Booked (more than 15 min away)", rule: "v2: 'Booked for <date, time IST>', card with session, host and countdown; Join and Copy link disabled until 15 min before", route: "/dashboard", build: (s) => { bookE(s, "e1"); } },
  { id: "06b", group: G, title: "Booked, host to be confirmed", rule: "v2: no instructor on the event yet, so 'Host to be confirmed'", route: "/dashboard", added: true, build: (s) => { bookE(s, "e4"); s.info.slots[3].host = null; } },
  { id: "07", group: G, title: "Join window open", rule: "v2: 15 min before: Join and Copy link enabled, countdown still shown", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.now = at(0, 17, 48); } },
  { id: "07a", group: G, title: "Session live", rule: "v2: countdown hidden, Join and Copy link stay active", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 6); } },
  { id: "08a", group: G, title: "Reschedule confirm", rule: "v2: no reschedule cap; confirm warns it may delay admission, then back to slot selection; toast says the team was notified", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.info.confirm = true; } },
  { id: "08", group: G, title: "Rescheduling: pick a new slot", rule: "v2: after confirming, slot selection with the current booking noted; Keep my slot cancels", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.info.picking = true; } },
  { id: "07d", group: G, title: "Missed session", rule: "v2: banner 'You missed your info session. Please book another slot.' and slots reopen; no recordings", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); } },
  { id: "04", group: G, title: "No slots available", rule: "v2: empty state with Talk to your counsellor (no notify-me)", route: "/dashboard", build: (s) => { s.info.slots = []; } },
  { id: "07c", group: G, title: "Session over, step done", rule: "v2: no confirming/attended screens; the applicant moves ahead and the dashboard shows the test step", route: "/dashboard", added: true, build: (s) => { finishInfo(s); } },
  { id: "m01", group: "Mobile", title: "Mobile: pick a slot", rule: "v2: View with the Mobile toggle · same state as 01", route: "/dashboard", build: () => {} },
  { id: "m01a", group: "Mobile", title: "Mobile: info session booked", rule: "v2: View with the Mobile toggle · same state as 06", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); } },
  { id: "m01b", group: "Mobile", title: "Mobile: missed session", rule: "v2: View with the Mobile toggle · same state as 07d", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); } },
];

// ---------- simulated-time jumps ----------
const bk = (s: State) => (s.info.booked && !s.info.attended ? bookedSlot(s) : null);
const before = (s: State, min: number) => { const b = bk(s); return !!b && s.now < b.start - min * MIN; };
export const INFO_JUMPS: Jump[] = [
  { id: "info-15", label: "Info session: 15 min before (join opens)", when: (s) => before(s, LINK_MIN), apply: (s) => { s.now = bk(s)!.start - LINK_MIN * MIN; } },
  { id: "info-live", label: "Info session: live now", when: (s) => before(s, 0), apply: (s) => { s.now = bk(s)!.start + 2 * MIN; } },
  { id: "info-after-joined", label: "Info session: over (joined)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { markInfoAttended(s); s.ui.toast = { text: "Info session done. The test is unlocked." }; } },
  { id: "info-after-missed", label: "Info session: over (didn't join)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { s.info.joined = false; s.now = slotEnd(bk(s)!) + 5 * MIN; } },
  {
    id: "info-new-slots", label: "Info session: new slots added", when: (s) => !s.info.attended && visibleSlots(s).length === 0,
    apply: (s) => {
      const d = Math.ceil((s.now - at(0, 0)) / DAY) + 1;
      const n = s.info.slots.length;
      s.info.slots.push(slot(`e${n + 5}`, d, 18, 1), slot(`e${n + 6}`, d + 1, 11, 2));
      s.ui.toast = { text: "New info session slots are open." };
    },
  },
];
