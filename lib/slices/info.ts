// AREA 1 · Info session — owned by the info-session agent.
// Only TYPES come from ../model (it imports this file); runtime helpers come from ../core.
import type { Scenario, Jump, State, StepInfo } from "../model";
import { at, fmt, MIN, DAY } from "../core";

/** Host details are only revealed AFTER booking (unknown while picking a slot). */
export type Host = { name: string; role: string; photo: string; bio: string; facts: string[] };
export type InfoSlot = {
  id: string; title: string; start: number; durMin: number;
  /** Real seat count from the backend, or null when it isn't returned. */
  seatsLeft: number | null;
  host: Host;
  /** False until the host is assigned (confirmed 24 h before). */
  hostConfirmed: boolean;
};
export type InfoSlice = {
  slots: InfoSlot[];
  sel: string | null;
  booked: { slotId: string; bookedAt: number; joinLink: string | null } | null;
  /** "Reschedule" mode while already booked (Keep my slot). */
  picking: boolean;
  /** Slot id awaiting the "Move your booking?" confirm dialog (08a). */
  move: string | null;
  /** Booking request in flight (02a). */
  busy: boolean;
  /** Prototype: next booking attempt fails with a network error (05a). */
  failNext: boolean;
  attended: boolean;
  attendedAt: number | null;
  /** Applicant clicked Join while the session was open (drives confirming vs missed). */
  joined: boolean;
  /** Slots the applicant booked but didn't attend. */
  missed: string[];
  /** Reschedules + rebooks used (max MAX_RESCHEDULES). */
  reschedules: number;
  /** Prototype: this slot fills the moment the applicant tries to book it (state 05). */
  race: string | null;
  /** One-off banner after an action. */
  notice: { kind: "booked" | "switched" | "filled"; slotId: string; prev?: string } | null;
  /** "Notify me when slots open". */
  notify: boolean;
  reminders: { email: boolean; whatsapp: boolean; parent: boolean };
  /** Checked "Before you join" items. */
  prep: string[];
};

// ---------- rules ----------
/** Slots starting within this window are hidden from the picker. */
export const BOOK_CLOSE_MIN = 15;
/** Rescheduling closes this long before the booked session. */
export const RESCHEDULE_CUTOFF_MIN = 60;
export const MAX_RESCHEDULES = 2;
/** Join link appears this long before the start. */
export const LINK_MIN = 15;
/** After this many minutes into a live session, offer a reschedule too. */
export const LATE_MIN = 20;
export const ZOOM = { id: "812 3344 1190", pass: "SSB27" };

const ph = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=240&q=70`;
export const HOSTS: Host[] = [
  { name: "Priya Menon", role: "Admissions Counsellor, SSB", photo: ph("photo-1580489944761-15a19d654956"), bio: "Has guided 1,200+ students into SSB's BBA. Ask her anything about fees and scholarships.", facts: ["1,200+ students guided", "Scholarships & aid"] },
  { name: "Prof. Anil Verma", role: "Programme Director, BBA · SSB", photo: ph("photo-1507003211169-0a1dd7228f2e"), bio: "Designed SSB's work-integrated BBA curriculum. He'll walk you through the four years, the global immersions and how students are assessed.", facts: ["15 yrs teaching", "Hosts 40+ sessions a year"] },
  { name: "Karan Malhotra", role: "Head of Student Experience, SSB", photo: ph("photo-1500648767791-00dcc994a43e"), bio: "Runs campus life, clubs and the global immersion trips. Ask him what a normal week at SSB looks like.", facts: ["Runs global immersions", "SSB alumnus"] },
  { name: "Dr. Meera Iyer", role: "Dean of Academics, SSB", photo: ph("photo-1573497019940-1c28c88b4f3e"), bio: "Leads the academic council and the industry partnerships behind SSB's live projects and internships.", facts: ["PhD, Finance", "Industry partnerships"] },
];

const slot = (id: string, day: number, h: number, host: number, seatsLeft: number | null = null): InfoSlot => ({
  id, title: "BBA info session", start: at(day, h), durMin: 30, seatsLeft, host: HOSTS[host], hostConfirmed: true,
});

export const initInfo = (): InfoSlice => ({
  // PDF: E1 and E2 on 3 Dec. E3/E4 are weekend slots (easier for parents) to show day grouping.
  slots: [slot("e1", 0, 18, 0), slot("e2", 0, 20, 1), slot("e3", 2, 11, 2), slot("e4", 3, 17, 3)],
  sel: null,
  booked: null,
  picking: false,
  move: null,
  busy: false,
  failNext: false,
  attended: false,
  attendedAt: null,
  joined: false,
  missed: [],
  reschedules: 0,
  race: null,
  notice: null,
  notify: false,
  reminders: { email: true, whatsapp: true, parent: false },
  prep: [],
});

// ---------- formatting ----------
const wd = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(ms);
/** "Thu, 3 Dec 2026 · 6:00 PM IST" */
export const infoDt = (ms: number) => `${wd(ms)}, ${fmt.day(ms)} · ${fmt.time(ms)} IST`;
/** "Thu, 3 Dec at 6:00 PM IST" */
export const infoShort = (ms: number) => `${fmt.date(ms)} at ${fmt.time(ms)} IST`;

// ---------- derived ----------
export const infoSlot = (s: State, id: string | null | undefined) => s.info.slots.find((x) => x.id === id) ?? null;
export const slotEnd = (x: InfoSlot) => x.start + x.durMin * MIN;
export const bookedSlot = (s: State) => infoSlot(s, s.info.booked?.slotId);

export type SlotState = "open" | "full" | "mine";
export function slotState(s: State, x: InfoSlot): SlotState {
  if (s.info.booked?.slotId === x.id) return "mine";
  return x.seatsLeft === 0 ? "full" : "open";
}
/** Slots shown in the picker: past slots and slots starting within 15 min are hidden; the current booking is excluded. */
export const visibleSlots = (s: State) =>
  s.info.slots.filter((x) => x.start - BOOK_CLOSE_MIN * MIN > s.now && x.id !== s.info.booked?.slotId).sort((a, b) => a.start - b.start);
export const openSlots = (s: State) => visibleSlots(s).filter((x) => x.seatsLeft !== 0);

/**
 * booked: > 60 min to go · soon (06a): 60–15 min, join disabled · link (07): last 15 min, Join live ·
 * live (07a) · confirming (07b) · missed (07d) · attended (07c)
 */
export type InfoPhase = "pick" | "booked" | "soon" | "link" | "live" | "confirming" | "missed" | "attended";
export function infoPhase(s: State): InfoPhase {
  const I = s.info;
  if (I.attended) return "attended";
  const b = bookedSlot(s);
  if (!b) return "pick";
  const t = s.now;
  if (t < b.start - RESCHEDULE_CUTOFF_MIN * MIN) return "booked";
  if (t < b.start - LINK_MIN * MIN) return "soon";
  if (t < b.start) return "link";
  if (t < slotEnd(b)) return "live";
  return I.joined ? "confirming" : "missed";
}
/** Why rescheduling isn't possible right now (null = allowed). */
export function rescheduleBlock(s: State): "limit" | "cutoff" | null {
  if (s.info.reschedules >= MAX_RESCHEDULES) return "limit";
  const p = infoPhase(s);
  const b = bookedSlot(s);
  if (p === "booked" || p === "confirming" || p === "missed") return null;
  if (p === "live" && b && s.now >= b.start + LATE_MIN * MIN) return null;
  return "cutoff";
}
export const canReschedule = (s: State) => rescheduleBlock(s) === null;

export function infoStep(s: State): StepInfo {
  const p = infoPhase(s);
  const b = bookedSlot(s);
  if (p === "attended") return { state: "done", sub: b ? `Attended · ${fmt.date(b.start).split(", ")[1]}` : "Attended" };
  if (p === "pick") return { state: "on", sub: openSlots(s).length ? "Pick a slot" : "No slots open" };
  if (p === "live") return { state: "on", sub: "Live now" };
  if (p === "confirming") return { state: "on", sub: "Confirming attendance" };
  if (p === "missed") return { state: "on", sub: "Missed · rebook" };
  return { state: "on", sub: `Booked: ${fmt.date(b!.start)} · ${fmt.time(b!.start)} IST` };
}

/** SSAT window: 7 days after attending, closing at 11:59 PM IST (same rule as the SSAT slice). */
const ssatDeadline = (ms: number) => at(Math.floor((ms - at(0, 0)) / DAY) + 7, 23, 59);

// ---------- actions (mutate a draft) ----------
const say = (s: State, text: string, tone: "ok" | "err" = "ok") => { s.ui.toast = { text, tone }; };

/** Books I.move (confirmed reschedule) or I.sel (new booking / rebook after a miss). */
export function bookInfo(s: State) {
  const I = s.info;
  const x = infoSlot(s, I.move ?? I.sel);
  I.busy = false;
  if (!x) return;
  const phase = infoPhase(s);
  const prev = I.booked?.slotId;
  const moving = !!prev && phase !== "missed";
  if (I.failNext) {
    I.failNext = false;
    I.move = null;
    say(s, "We couldn't book that slot. Check your connection and try again.", "err");
    return;
  }
  if (I.race === x.id || x.seatsLeft === 0) {
    x.seatsLeft = 0;
    I.race = null;
    I.sel = null;
    I.move = null;
    I.notice = { kind: "filled", slotId: x.id };
    say(s, moving ? "That slot just filled. Your original booking is still on." : "That slot is no longer available. We've refreshed the list for you.", "err");
    return;
  }
  if (prev && phase === "missed") I.missed.push(prev);
  if (moving) {
    const p = infoSlot(s, prev);
    if (p && p.seatsLeft !== null) p.seatsLeft += 1; // release the old seat
  }
  if (prev) I.reschedules += 1;
  if (x.seatsLeft !== null) x.seatsLeft -= 1;
  I.booked = { slotId: x.id, bookedAt: s.now, joinLink: `https://zoom.us/j/${ZOOM.id.replace(/ /g, "")}?ssb=${x.id}` };
  I.picking = false;
  I.sel = null;
  I.move = null;
  I.joined = false;
  I.notice = { kind: moving ? "switched" : "booked", slotId: x.id, prev };
  say(s, moving ? `Moved. You're now booked for ${infoShort(x.start)}.` : `You're booked for ${infoShort(x.start)}. We've sent the details to your email and WhatsApp.`);
}

export function markInfoAttended(s: State) {
  const b = bookedSlot(s);
  if (b && s.now < slotEnd(b)) s.now = slotEnd(b) + 40 * MIN;
  s.info.attended = true;
  s.info.joined = true;
  s.info.attendedAt = b ? b.start + 2 * MIN : s.now;
  s.info.picking = false;
  s.info.move = null;
  s.info.notice = null;
  if (s.ssat.windowEnd == null) s.ssat.windowEnd = ssatDeadline(s.now);
  s.ui.dashView = null;
}

/** Used by later areas' scenarios to get past this step (attended a session the day before "now"). */
export function finishInfo(s: State) {
  if (!infoSlot(s, "e0")) s.info.slots.unshift(slot("e0", -1, 18, 0));
  s.info.booked = { slotId: "e0", bookedAt: s.now - 3 * DAY, joinLink: `https://zoom.us/j/${ZOOM.id.replace(/ /g, "")}?ssb=e0` };
  s.info.attended = true;
  s.info.joined = true;
  s.info.attendedAt = at(-1, 18, 2);
}

// ---------- scenarios ----------
const G = "Dashboard · Info session";
const bookE = (s: State, id: string, bookedAgo = 2 * DAY) => {
  s.info.booked = { slotId: id, bookedAt: s.now - bookedAgo, joinLink: `https://zoom.us/j/${ZOOM.id.replace(/ /g, "")}?ssb=${id}` };
};
const seats = (s: State, n: (number | null)[]) => s.info.slots.forEach((x, i) => (x.seatsLeft = n[i] ?? null));

export const INFO_SCENARIOS: Scenario[] = [
  { id: "01", group: G, title: "Not booked, slots open", rule: "Slots grouped by day, no host shown; Book slot disabled until one is selected", route: "/dashboard", build: () => {} },
  { id: "02", group: G, title: "Slot selected, Book slot enabled", rule: "Selecting a slot enables Book slot (full primary) and shows it in the action bar", route: "/dashboard", build: (s) => { s.info.sel = "e1"; } },
  { id: "02a", group: G, title: "Booking in progress", rule: "Booking… with spinner, cards disabled, no double submit (completes after a moment)", route: "/dashboard", added: true, build: (s) => { s.info.sel = "e1"; s.info.busy = true; } },
  { id: "02b", group: G, title: "Booking confirmed moment", rule: "Success toast + banner; host is revealed now", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1", 0); s.info.notice = { kind: "booked", slotId: "e1" }; s.ui.toast = { text: `You're booked for ${infoShort(at(0, 18))}. We've sent the details to your email and WhatsApp.` }; } },
  { id: "03", group: G, title: "Slots showing seats left", rule: ">10 seats: hidden · 4–10: muted · 1–3: amber. Booking E2 reproduces 05 (it fills first)", route: "/dashboard", build: (s) => { seats(s, [14, 1, 22, 6]); s.info.race = "e2"; } },
  { id: "03a", group: G, title: "Slot full", rule: "Full slots stay in the list, greyed and disabled; a fully booked day says so", route: "/dashboard", added: true, build: (s) => { seats(s, [0, 0, 22, 6]); } },
  { id: "04", group: G, title: "No slots open", rule: "Empty state; Notify me when slots open + counsellor; recording doesn't complete the step", route: "/dashboard", build: (s) => { s.info.slots = []; } },
  { id: "04a", group: G, title: "Notify-me set", rule: "Button becomes 'We'll notify you'; clock menu → new slots added", route: "/dashboard", added: true, build: (s) => { s.info.slots = []; s.info.notify = true; } },
  { id: "05", group: G, title: "Booking a slot that just filled (error toast)", rule: "Slot filled between selecting and booking: error toast, list refreshed, that slot shows Full, selection cleared", route: "/dashboard", build: (s) => { seats(s, [14, 0, 22, 6]); s.info.notice = { kind: "filled", slotId: "e2" }; s.ui.toast = { text: "That slot is no longer available. We've refreshed the list for you.", tone: "err" }; } },
  { id: "05a", group: G, title: "Booking failed (network)", rule: "Error toast; selection kept so they can retry", route: "/dashboard", added: true, build: (s) => { s.info.sel = "e1"; s.ui.toast = { text: "We couldn't book that slot. Check your connection and try again.", tone: "err" }; } },
  { id: "06", group: G, title: "Booked, no join link yet", rule: "Banner with countdown + host card (revealed after booking); link appears 15 min before", route: "/dashboard", build: (s) => { bookE(s, "e1"); } },
  { id: "06a", group: G, title: "Starting soon (T-60 to T-15)", rule: "Join visible but disabled until 15 min before; rescheduling closed", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 17, 18); } },
  { id: "06b", group: G, title: "Booked, host not confirmed yet", rule: "Hosts are assigned 24 h before; placeholder until then", route: "/dashboard", added: true, build: (s) => { bookE(s, "e4"); s.info.slots[3].hostConfirmed = false; } },
  { id: "07", group: G, title: "Booked, join link available", rule: "Last 15 min: Join session is the primary action; Zoom ID + passcode fallback", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.now = at(0, 17, 48); } },
  { id: "07a", group: G, title: "Session live now", rule: "Started X min ago, you can still join; after 20 min also offer a reschedule", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 6); } },
  { id: "07b", group: G, title: "Session ended, confirming attendance", rule: "Joined: attendance syncs within 2 h, SSAT stays locked (clock menu: Mark as attended)", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 40); s.info.joined = true; } },
  { id: "07c", group: G, title: "Attended, step complete", rule: "Sidebar 'Attended · 3 Dec'; recap, recording and slides; nudge to the SSAT", route: "/dashboard", added: true, build: (s) => { finishInfo(s); s.ssat.windowEnd = ssatDeadline(s.now); s.ui.dashView = "info"; } },
  { id: "07d", group: G, title: "Missed / no-show", rule: "Didn't join: Action needed, rebook a later slot (counts toward the 2 reschedules)", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.now = at(0, 18, 45); seats(s, [null, 6, 22, null]); } },
  { id: "07e", group: G, title: "Join link delayed", rule: "Link missing at T-15: 'We're setting up your link' + counsellor phone", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.info.booked!.joinLink = null; s.now = at(0, 17, 47); } },
  { id: "08", group: G, title: "Picking another slot (Keep my slot)", rule: "Current booking pinned; Move my booking disabled until a new slot is picked; Keep my slot cancels", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.info.picking = true; } },
  { id: "08a", group: G, title: "Confirm reschedule dialog", rule: "Move your booking? The current slot is released only after confirming", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); s.info.picking = true; s.info.sel = "e3"; s.info.move = "e3"; } },
  { id: "08b", group: G, title: "Reschedule not allowed", rule: "Both reschedules used (or < 1 h to go): Reschedule hidden, counsellor offered", route: "/dashboard", added: true, build: (s) => { bookE(s, "e3"); s.info.reschedules = 2; } },
  { id: "09", group: G, title: "Picking another slot, none open", rule: "No other slots: current booking stays, Notify me, Keep my slot", route: "/dashboard", build: (s) => { bookE(s, "e1"); s.info.picking = true; s.info.slots = s.info.slots.filter((x) => x.id === "e1"); } },
  { id: "m01", group: "Mobile", title: "Mobile: dashboard, info session", rule: "View with the Mobile toggle · same state as 01", route: "/dashboard", build: () => {} },
  { id: "m01a", group: "Mobile", title: "Mobile: info session booked", rule: "View with the Mobile toggle · same state as 06", route: "/dashboard", added: true, build: (s) => { bookE(s, "e1"); } },
];

// ---------- simulated-time jumps ----------
const bk = (s: State) => (s.info.booked && !s.info.attended ? bookedSlot(s) : null);
const before = (s: State, min: number) => { const b = bk(s); return !!b && s.now < b.start - min * MIN; };
export const INFO_JUMPS: Jump[] = [
  { id: "info-60", label: "Info session: 1 hour before", when: (s) => before(s, 60), apply: (s) => { s.now = bk(s)!.start - 60 * MIN; } },
  { id: "info-15", label: "Info session: 15 min before (join opens)", when: (s) => before(s, LINK_MIN), apply: (s) => { s.now = bk(s)!.start - LINK_MIN * MIN; } },
  { id: "info-live", label: "Info session: live now", when: (s) => before(s, 0), apply: (s) => { s.now = bk(s)!.start + 2 * MIN; } },
  { id: "info-late", label: "Info session: 20 min in", when: (s) => before(s, -LATE_MIN), apply: (s) => { s.now = bk(s)!.start + LATE_MIN * MIN; } },
  { id: "info-after-joined", label: "Info session: after (joined)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { s.info.joined = true; s.now = slotEnd(bk(s)!) + 5 * MIN; } },
  { id: "info-after-missed", label: "Info session: after (didn't join)", when: (s) => { const b = bk(s); return !!b && s.now < slotEnd(b); }, apply: (s) => { s.info.joined = false; s.now = slotEnd(bk(s)!) + 5 * MIN; } },
  { id: "info-attended", label: "Info session: mark as attended", when: (s) => !!bk(s), apply: (s) => { markInfoAttended(s); s.ui.toast = { text: "Info session done. Your SSAT is now unlocked." }; } },
  {
    id: "info-new-slots", label: "Info session: new slots added", when: (s) => !s.info.attended && openSlots(s).length === 0,
    apply: (s) => {
      const d = Math.ceil((s.now - at(0, 0)) / DAY) + 1;
      const n = s.info.slots.filter((x) => x.id !== "e0").length;
      s.info.slots.push(slot(`e${n + 5}`, d, 18, 1, 25), slot(`e${n + 6}`, d + 1, 11, 2, 25));
      s.ui.toast = { text: s.info.notify ? "New slots are open. We've sent you an email and a WhatsApp." : "New info session slots are open." };
    },
  },
];
