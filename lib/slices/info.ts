// AREA 1 · Info session — owned by the info-session agent.
// Only TYPES come from ../model (it imports this file); runtime helpers come from ../core.
// v2 (design review): Drona not Zoom, next 2–3 slots only, no seats/fill states, no reschedule cap,
// join + copy link disabled until 15 min before, no recordings, no confirming/attended screens.
// v2.1: attending is a hard requirement (join + stay PROGRAM.info.minAttendMin); "left early" reopens slots like missed.
// Picker shows the next 2 slots, "Show more slots" reveals up to 5.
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
  /** Minutes the applicant stayed (from Drona attendance), known once the session ends. Null = not reported yet / full stay. */
  stayedMin: number | null;
  attended: boolean;
  /** When the applicant attended (set on join; the test deadline counts from this). Null until they join. */
  attendedAt: number | null;
  /** Slots booked but not attended, or left before the minimum attendance. */
  missed: string[];
  /** Picker expanded via "Show more slots". */
  showMore: boolean;
};

// ---------- rules ----------
/** Slots starting within this window are hidden from the picker. */
export const BOOK_CLOSE_MIN = 15;
/** Join + Copy link enable this long before the start. */
export const LINK_MIN = 15;
/** The picker shows the next 2 upcoming slots; "Show more slots" reveals up to 5. */
export const SHOW_SLOTS = 2;
export const MAX_SLOTS = 5;
/** Minimum minutes in the session for it to count. */
export const MIN_ATTEND = PROGRAM.info.minAttendMin;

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
  // Thu evening ×2, Sat morning, Sun evening, Tue evening, next Thu evening.
  slots: [slot("e1", 0, 18, 0), slot("e2", 0, 20, 1), slot("e3", 2, 11, 2), slot("e4", 3, 17, 0), slot("e5", 5, 19, 1), slot("e6", 7, 18, 2)],
  sel: null,
  booked: null,
  picking: false,
  confirm: false,
  busy: false,
  failNext: false,
  joined: false,
  stayedMin: null,
  attended: false,
  attendedAt: null,
  missed: [],
  showMore: false,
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

/** Next 5 bookable slots (the picker shows the first 2 until "Show more slots"):
 *  past slots and slots starting within 15 min are hidden; the current booking is excluded. */
export const visibleSlots = (s: State) =>
  s.info.slots
    .filter((x) => x.start - BOOK_CLOSE_MIN * MIN > s.now && x.id !== s.info.booked?.slotId)
    .sort((a, b) => a.start - b.start)
    .slice(0, MAX_SLOTS);

/** Joined and stayed at least the minimum (unknown stay counts as full until Drona reports otherwise). */
const stayedEnough = (s: State) => s.info.joined && (s.info.stayedMin ?? Infinity) >= MIN_ATTEND;

/** pick · booked (> 15 min to go, join disabled) · open (join window) · live · missed · short (left before the minimum) · done */
export type InfoPhase = "pick" | "booked" | "open" | "live" | "missed" | "short" | "done";
export function infoPhase(s: State): InfoPhase {
  const I = s.info;
  if (I.attended) return "done";
  const b = bookedSlot(s);
  if (!b) return "pick";
  const t = s.now;
  if (t < b.start - LINK_MIN * MIN) return "booked";
  if (t < b.start) return "open";
  if (t < slotEnd(b)) return "live";
  return stayedEnough(s) ? "done" : I.joined ? "short" : "missed";
}
/** Attendance date for later steps (the test deadline counts from it); null until the step is done. */
export const infoAttendedAt = (s: State) =>
  infoPhase(s) === "done" ? s.info.attendedAt ?? bookedSlot(s)?.start ?? s.now : null;
export const canReschedule = (s: State) => ["booked", "open"].includes(infoPhase(s));

export function infoStep(s: State): StepInfo {
  const p = infoPhase(s);
  const b = bookedSlot(s);
  if (p === "done") return { state: "done", sub: b ? `Attended · ${fmt.date(b.start).split(", ")[1]}` : "Attended" };
  if (p === "pick") return { state: "on", sub: visibleSlots(s).length ? "Pick a slot" : "No slots open" };
  if (p === "live") return { state: "on", sub: "Live now" };
  if (p === "missed") return { state: "on", sub: "Missed, book another slot" };
  if (p === "short") return { state: "on", sub: "Left early, book another slot" };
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
  const over = phase === "missed" || phase === "short";
  const moving = !!prev && !over;
  if (prev && over) I.missed.push(prev);
  I.booked = { slotId: x.id, bookedAt: s.now, joinLink: link(x.id) };
  I.picking = false;
  I.sel = null;
  I.showMore = false;
  I.joined = false;
  I.stayedMin = null;
  I.attendedAt = null;
  say(s, moving
    ? `Rescheduled to ${infoShort(x.start)}. Your admissions team has been notified.`
    : `You're booked for ${infoShort(x.start)}. We've sent the details to your email and WhatsApp.`);
}

/** Joined at `when`: records the join (attendance date) without deciding whether it counts yet. */
export function markInfoJoined(s: State, when = s.now) {
  const b = bookedSlot(s);
  s.info.joined = true;
  s.info.attendedAt = s.info.attendedAt ?? (b ? Math.max(when, b.start) : when);
}

/** Session over and stayed long enough: the applicant moves ahead on their own. */
export function markInfoAttended(s: State) {
  const b = bookedSlot(s);
  if (b && s.now < slotEnd(b)) s.now = slotEnd(b) + 10 * MIN;
  s.info.attendedAt = s.info.joined && s.info.attendedAt ? s.info.attendedAt : b ? b.start + 2 * MIN : s.now;
  s.info.attended = true;
  s.info.joined = true;
  s.info.stayedMin = b ? Math.max(MIN_ATTEND, Math.round((slotEnd(b) - s.info.attendedAt) / MIN)) : null;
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
  s.info.stayedMin = 28;
  s.info.attendedAt = at(-1, 18, 2);
}

/** Session over; joined but stayed only `min` minutes (below the minimum). */
function leftEarly(s: State, min = 12) {
  const b = bookedSlot(s);
  if (!b) return;
  s.info.joined = true;
  s.info.attendedAt = b.start + 3 * MIN;
  s.info.stayedMin = min;
  if (s.now < slotEnd(b)) s.now = slotEnd(b) + 5 * MIN;
}

// ---------- scenarios ----------
const G = "Dashboard · Info session";
const bookE = (s: State, id: string, bookedAgo = 2 * DAY) => {
  s.info.booked = { slotId: id, bookedAt: s.now - bookedAgo, joinLink: link(id) };
};

export const INFO_SCENARIOS: Scenario[] = [
  { id: "01", group: G, title: "Pick a slot", rule: "v2.1: next 2 slots with 'Show more slots' (up to 5); one calm line says attending is required to unlock the test (min 20 of 30 min). v2: format line once at the top, brochure on the banner, time most prominent, no seats, no host", route: "/dashboard", build: () => {} },
  { id: "01a", group: G, title: "Pick a slot, more slots shown", rule: "v2.1: 'Show more slots' reveals up to the next 5 (evenings + weekend over the next week)", route: "/dashboard", added: true, build: (s) => { s.info.showMore = true; } },
  { id: "02", group: G, title: "Slot selected, Book slot enabled", rule: "v2: selected card turns green with a check; Book slot in the action bar", route: "/dashboard", build: (s) => { s.info.sel = "e1"; } },
  { id: "05a", group: G, title: "Booking error", rule: "v2: error toast, selection kept so they can retry", route: "/dashboard", added: true, build: (s) => { s.info.sel = "e1"; s.ui.toast = { text: "We couldn't book that slot. Check your connection and try again.", tone: "err" }; } },
  { id: "06", group: G, title: "Booked (more than 15 min away)", rule: "v2.1: ticket-style card (date, host, actions · countdown stub); 'Booked for <date, time IST>', card with session, host and countdown; Join and Copy link disabled until 15 min before", route: "/dashboard", build: (s) => { bookE(s, "e1"); } },
  { id: "06b", group: G, title: "Booked, host to be confirmed", rule: "v2: no instructor on the event yet, so 'Host to be confirmed'", route: "/dashboard", added: true, build: (s) => { bookE(s, "e4"); s.info.slots[3].host = null; } },
  { id: "07", group: G, title: "Join window open", rule: "v2: 15 min before: Join and Copy link enabled, countdown still shown", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.now = at(0, 17, 48); } },
  { id: "07a", group: G, title: "Session live", rule: "v2: countdown hidden, Join and Copy link stay active", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 6); } },
  { id: "08a", group: G, title: "Reschedule confirm", rule: "v2: no reschedule cap; confirm warns it may delay admission, then back to slot selection; toast says the team was notified", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.info.confirm = true; } },
  { id: "08", group: G, title: "Rescheduling: pick a new slot", rule: "v2: after confirming, slot selection with the current booking noted; Keep my slot cancels", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.info.picking = true; } },
  { id: "07f", group: G, title: "Joined, below minimum attendance", rule: "v2.1: joined but stayed under the minimum (20 min) → banner 'You left before the minimum attendance (20 min). Book another slot to continue.' and slots reopen, same pattern as missed", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); leftEarly(s); } },
  { id: "07d", group: G, title: "Missed session", rule: "v2: banner 'You missed your info session. Please book another slot.' and slots reopen; no recordings", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); } },
  { id: "04", group: G, title: "No slots available", rule: "v2: empty state with Talk to your counsellor (no notify-me)", route: "/dashboard", build: (s) => { s.info.slots = []; } },
  { id: "07c", group: G, title: "Session over, step done", rule: "v2: no confirming/attended screens; the applicant moves ahead and the dashboard shows the test step", route: "/dashboard", added: true, build: (s) => { finishInfo(s); } },
  { id: "m01", group: "Mobile", title: "Mobile: pick a slot", rule: "v2: View with the Mobile toggle · same state as 01", route: "/dashboard", build: () => {} },
  { id: "m01a", group: "Mobile", title: "Mobile: info session booked", rule: "v2: View with the Mobile toggle · same state as 06", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); } },
  { id: "m01b", group: "Mobile", title: "Mobile: missed session", rule: "v2: View with the Mobile toggle · same state as 07d", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); } },
  { id: "m01c", group: "Mobile", title: "Mobile: below minimum attendance", rule: "v2.1: View with the Mobile toggle · same state as 07f", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); leftEarly(s); } },
  { id: "m01d", group: "Mobile", title: "Mobile: more slots shown", rule: "v2.1: View with the Mobile toggle · same state as 01a", route: "/dashboard", added: true, build: (s) => { s.info.showMore = true; } },
];

// ---------- simulated-time jumps ----------
const bk = (s: State) => (s.info.booked && !s.info.attended ? bookedSlot(s) : null);
const before = (s: State, min: number) => { const b = bk(s); return !!b && s.now < b.start - min * MIN; };
export const INFO_JUMPS: Jump[] = [
  { id: "info-15", label: "Info session: 15 min before (join opens)", when: (s) => before(s, LINK_MIN), apply: (s) => { s.now = bk(s)!.start - LINK_MIN * MIN; } },
  { id: "info-live", label: "Info session: live now", when: (s) => before(s, 0), apply: (s) => { s.now = bk(s)!.start + 2 * MIN; } },
  { id: "info-after-joined", label: "Info session: over (joined)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { markInfoAttended(s); s.ui.toast = { text: "Info session done. The test is unlocked." }; } },
  { id: "info-after-short", label: `Info session: over (left before ${MIN_ATTEND} min)`, when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { leftEarly(s); } },
  { id: "info-after-missed", label: "Info session: over (didn't join)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { s.info.joined = false; s.info.attendedAt = null; s.info.stayedMin = null; s.now = slotEnd(bk(s)!) + 5 * MIN; } },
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
