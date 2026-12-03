"use client";
// AREA 1 · Info session screens (01–09 + new).
// Before booking: NO host anywhere (we don't know who they're booking with).
// After booking: hero banner (date, time, countdown, session, duration) + host card + join, reminders, agenda, parents, prep.
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight, ArrowsClockwise, ArrowSquareOut, Bell, CalendarCheck, CalendarPlus, CaretDown, Check, CheckCircle, Copy,
  CurrencyInr, DownloadSimple, EnvelopeSimple, GlobeHemisphereWest, Headset, Lightbulb, PlayCircle, ShareNetwork, Student,
  ChatsCircle, LinkedinLogo, UserCircle, UsersThree, VideoCamera, WhatsappLogo, CircleNotch,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, fmt, MIN, DAY, at } from "@/lib/model";
import { IMG } from "@/lib/images";
import { Avatar, Btn, Card, Intro, KV, Notice, Tag, IllusCard, Illus } from "@/components/ui";
import { CtaBar, Countdown, copyText, talkToCounsellor } from "@/components/portal";
import {
  InfoSlot, infoPhase, infoSlot, bookedSlot, slotEnd, visibleSlots, openSlots, rescheduleBlock, canReschedule, bookInfo, infoDt,
  LINK_MIN, LATE_MIN, RESCHEDULE_CUTOFF_MIN, MAX_RESCHEDULES, ZOOM,
} from "@/lib/slices/info";

const INTRO_SUB = "A 30–minute live session covering the programme, curriculum, global immersions, fees and scholarships, with live Q&A.";
const FORMAT = "Online · Zoom · 30 min · English";
const GET: [React.ReactNode, string, string][] = [
  [<Student key="a" size={20} />, "How the 4-year BBA works", "Curriculum, work-integrated learning and live projects"],
  [<GlobeHemisphereWest key="b" size={20} />, "Global immersions and internships", "Where students go, and when"],
  [<CurrencyInr key="c" size={20} />, "Fees, scholarships and the SSAT", "What it costs and how merit scholarships work"],
  [<ChatsCircle key="d" size={20} />, "Live Q&A with the admissions team", "Ask anything. Parents can ask too"],
];
const AGENDA: [number, string, string][] = [
  [0, "Welcome & why SSB", "How the BBA is different and what campus life looks like"],
  [5, "The four-year BBA", "Curriculum, live projects and global immersions"],
  [12, "How admissions work", "The SSAT, the application form and timelines"],
  [16, "Fees & scholarships", "Fee structure, SSAT merit scholarships, aid and loans"],
  [20, "Live Q&A", "10 minutes: ask the host anything"],
];
const PREP: [string, string][] = [
  ["net", "Use a laptop or phone with a stable connection"],
  ["qs", "Keep your questions ready, there's a 10-minute Q&A"],
  ["quiet", "Find a quiet spot and keep 30 minutes free"],
  ["parent", "Parents are welcome. Ask one to join you"],
  ["brochure", "Skim the BBA brochure"],
];
const SHOW = 6;

const wdShort = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(ms);
/** "6:00 – 6:30 PM IST" */
function range(x: InfoSlot) {
  const a = fmt.time(x.start), z = fmt.time(slotEnd(x));
  return `${a.slice(-2) === z.slice(-2) ? a.slice(0, -3) : a} – ${z} IST`;
}
const dayIdx = (ms: number) => Math.floor((ms - at(0, 0)) / DAY);
function dayHead(s: State, ms: number) {
  const d = dayIdx(ms) - dayIdx(s.now);
  const dm = fmt.date(ms).split(", ")[1];
  return d === 0 ? `Today, ${wdShort(ms)} ${dm}` : d === 1 ? `Tomorrow, ${wdShort(ms)} ${dm}` : `${wdShort(ms)}, ${dm}`;
}
const agoMin = (s: State, ms: number) => Math.max(1, Math.floor((s.now - ms) / MIN));

export function InfoScreen() {
  const { s } = useStore();
  const p = infoPhase(s);
  if (p === "attended") return <Attended />;
  if (p === "pick") return <Pick mode="new" />;
  if (p === "missed") return <Pick mode="missed" />;
  if (s.info.picking && canReschedule(s)) return <Pick mode="switch" />;
  if (p === "confirming") return <Confirming />;
  return <Booked />;
}

// ======================================================================
// Shared bits
// ======================================================================
type MenuItem = [React.ReactNode, string, (d: State) => void];
function Menu({ label, icon, items }: { label: string; icon: React.ReactNode; items: MenuItem[] }) {
  const { update } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="is-dd" ref={ref}>
      <Btn kind="outline-w" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{icon} {label} <CaretDown size={14} /></Btn>
      {open && (
        <div className="is-dd-pop" role="menu">
          {items.map(([ic, t, fn]) => (
            <button key={t} role="menuitem" onClick={() => { setOpen(false); update(fn); }}>{ic} {t}</button>
          ))}
        </div>
      )}
    </div>
  );
}

const calItems = (x: InfoSlot): MenuItem[] => [
  [<CalendarPlus key="g" size={16} />, "Google Calendar", (d) => { d.ui.toast = { text: `Added to Google Calendar: ${infoDt(x.start)}` }; }],
  [<DownloadSimple key="a" size={16} />, "Apple / Outlook (.ics)", (d) => { d.ui.toast = { text: "Downloading ssb-info-session.ics…" }; }],
  [<CalendarPlus key="o" size={16} />, "Outlook.com", (d) => { d.ui.toast = { text: `Added to Outlook.com: ${infoDt(x.start)}` }; }],
];

function SlotCard({ x }: { x: InfoSlot }) {
  const { s, update } = useStore();
  const full = x.seatsLeft === 0;
  const sel = s.info.sel === x.id;
  const n = x.seatsLeft;
  return (
    <button
      type="button" role="radio" aria-checked={sel} disabled={full || s.info.busy}
      className={`is-slot${sel ? " sel" : ""}${full ? " full" : ""}`}
      onClick={() => update((d) => { d.info.sel = x.id; })}
    >
      <span className="is-radio" aria-hidden />
      <span className="is-slot-body">
        <b className="is-slot-time"><span className="is-sr">{wdShort(x.start)}, {fmt.date(x.start).split(", ")[1]}, </span>{range(x)}</b>
        <span className="is-slot-t">{x.title}</span>
        <span className="is-slot-m">{x.durMin} min · Zoom · English</span>
        {full ? <Tag tone="gray">Full</Tag> : n !== null && n <= 3 ? <span className="is-seats low">Only {n} seat{n === 1 ? "" : "s"} left</span> : n !== null && n <= 10 ? <span className="is-seats">{n} seats left</span> : null}
      </span>
    </button>
  );
}

function SlotGroups() {
  const { s } = useStore();
  const [all, setAll] = useState(false);
  const every = visibleSlots(s);
  const list = all ? every : every.slice(0, SHOW);
  const days: number[] = [];
  list.forEach((x) => { const d = dayIdx(x.start); if (!days.includes(d)) days.push(d); });
  return (
    <div className="is-days" role="radiogroup" aria-label="Info session slots">
      {days.map((d) => {
        const ds = list.filter((x) => dayIdx(x.start) === d);
        return (
          <div className="is-day" key={d}>
            <div className="is-day-h"><b>{dayHead(s, ds[0].start)}</b></div>
            <div className="is-slots">{ds.map((x) => <SlotCard key={x.id} x={x} />)}</div>
            {ds.every((x) => x.seatsLeft === 0) && <span className="small muted">All slots on this day are full.</span>}
          </div>
        );
      })}
      {!all && every.length > SHOW && <button className="linkbtn" onClick={() => setAll(true)}>Show more dates ({every.length - SHOW})</button>}
      <LocalTime />
    </div>
  );
}

/** Spec 01: if the browser isn't on IST, show the selected (or first) slot in local time. Client-only to avoid hydration mismatch. */
function LocalTime() {
  const { s } = useStore();
  const [tz, setTz] = useState<string | null>(null);
  useEffect(() => { setTz(Intl.DateTimeFormat().resolvedOptions().timeZone); }, []);
  const x = infoSlot(s, s.info.sel) ?? visibleSlots(s)[0];
  if (!tz || !x || tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return null;
  const f = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(x.start);
  return (
    <div className="small muted">
      {fmt.time(x.start)} IST on {fmt.date(x.start).split(", ")[1]} is {f} in your time zone.
    </div>
  );
}

function WhatYouGet() {
  return (
    <Card eyebrow="What you'll get" title="30 minutes that answer most of your questions" sub={FORMAT}>
      <div className="is-get">
        {GET.map(([ic, t, d]) => (
          <div key={t} className="is-get-i">
            <span className="ico">{ic}</span>
            <span><b>{t}</b><span>{d}</span></span>
          </div>
        ))}
      </div>
      <div className="hint"><UsersThree size={18} /> Parents are welcome to join with you. No separate booking needed.</div>
      <span className="small muted">Attending unlocks the Scholarship &amp; Aptitude Test.</span>
    </Card>
  );
}

function RecordingCard({ title, sub, note }: { title: string; sub: string; note?: string }) {
  const { update } = useStore();
  const open = () => update((d) => { d.ui.modal = { title: "BBA info session · recording (25 min)", body: ["The recording opens in a new tab.", note ?? "Slides and the Q&A summary are linked under the video."] }; });
  return (
    <Card eyebrow="Recording" title={title} sub={sub}>
      <div className="prep-row">
        <button className="video" style={{ backgroundImage: `url(${IMG.classroom})` }} onClick={open} aria-label="Play info session recording">
          <span className="video-title">BBA info session · recording</span>
          <span className="is-play"><PlayCircle size={56} weight="fill" /></span>
        </button>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <b>What&apos;s inside</b>
          <span className="small muted">Programme overview, admissions timeline, fees and scholarships, plus the full Q&amp;A.</span>
          {note && <span className="small" style={{ color: "var(--amb)" }}>{note}</span>}
          <button className="linkbtn" onClick={open}><PlayCircle size={16} /> Watch recording</button>
          <button className="linkbtn" onClick={() => update((d) => { d.ui.toast = { text: "Downloading SSB-BBA-info-session-slides.pdf…" }; })}><DownloadSimple size={16} /> Download session slides</button>
        </div>
      </div>
    </Card>
  );
}

function MoveDialog() {
  const { s, update } = useStore();
  const cur = bookedSlot(s);
  const to = infoSlot(s, s.info.move);
  if (!cur || !to) return null;
  const close = () => update((d) => { d.info.move = null; });
  return (
    <div className="scrim" onClick={close}>
      <div className="modal is-modal" role="dialog" aria-modal aria-labelledby="is-move-t" onClick={(e) => e.stopPropagation()}>
        <h3 id="is-move-t" style={{ fontSize: 18 }}>Move your booking?</h3>
        <p style={{ fontSize: 14 }}>
          From <b>{fmt.date(cur.start)} · {fmt.time(cur.start)} IST</b> to <b>{fmt.date(to.start)} · {fmt.time(to.start)} IST</b>. Your current slot will be released.
        </p>
        <p className="muted" style={{ fontSize: 13 }}>This uses {s.info.reschedules + 1} of your {MAX_RESCHEDULES} reschedules. Your host may change.</p>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Btn kind="secondary" onClick={close}>Cancel</Btn>
          <Btn onClick={() => update(bookInfo)}><ArrowsClockwise size={16} /> Move booking</Btn>
        </div>
      </div>
    </div>
  );
}

// ======================================================================
// Before booking: pick a slot (also "Reschedule" and "missed → rebook")
// ======================================================================
function Pick({ mode }: { mode: "new" | "switch" | "missed" }) {
  const { s, update } = useStore();
  const I = s.info;
  const cur = bookedSlot(s);
  const open = openSlots(s);
  const shown = visibleSlots(s);
  const sel = infoSlot(s, I.sel);
  const selOk = !!sel && sel.seatsLeft !== 0 && shown.includes(sel);
  const filled = I.notice?.kind === "filled" ? infoSlot(s, I.notice.slotId) : null;
  const none = open.length === 0;
  const limit = mode === "missed" && I.reschedules >= MAX_RESCHEDULES;
  const left = MAX_RESCHEDULES - I.reschedules;

  // 02a: simulate the booking request.
  useEffect(() => {
    if (!I.busy) return;
    const t = setTimeout(() => update(bookInfo), 1300);
    return () => clearTimeout(t);
  }, [I.busy, update]);

  const book = () => update((d) => { if (mode === "switch") d.info.move = d.info.sel; else d.info.busy = true; });
  const keep = () => update((d) => { d.info.picking = false; d.info.sel = null; d.info.move = null; d.info.notice = null; });
  const notify = () => update((d) => { d.info.notify = true; d.ui.toast = { text: "Done. We'll let you know when new slots open." }; });

  return (
    <>
      <Intro
        title={mode === "missed" ? "You missed your info session" : "Attend an info session"}
        sub={INTRO_SUB}
        status={mode === "switch" ? "Booked" : mode === "missed" ? "Action needed" : "Book a slot"}
        tone={mode === "switch" ? "green" : "amber"}
      />

      {mode === "missed" && cur && (
        <Notice tone="amber" title={`Your session on ${fmt.date(cur.start)} at ${fmt.time(cur.start)} IST ended without you joining`}>
          No problem, it happens. {limit ? "You've used both reschedules, so your counsellor will help you book." : `Pick a new slot below. Attending unlocks your SSAT. Rebooking uses 1 of your ${left} remaining reschedule${left === 1 ? "" : "s"}.`}{" "}
          <button className="is-inline" onClick={() => update((d) => { d.info.joined = true; d.ui.toast = { text: "Thanks. We're checking the attendance log." }; })}>I did join</button>
        </Notice>
      )}
      {filled && (
        <Notice tone="amber" title={`The ${fmt.date(filled.start)} · ${fmt.time(filled.start)} IST slot just filled up`}>
          {mode === "switch" ? "Your original booking is still on. Pick another time or keep your slot." : "Someone took the last seat moments before you. The list is up to date. Pick another time."}
        </Notice>
      )}
      {mode === "switch" && cur && (
        <section className="card tint is-current">
          <div className="row between">
            <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
              <span className="ico"><CalendarCheck size={20} /></span>
              <div>
                <span className="small muted">Current booking</span>
                <b style={{ display: "block", fontSize: 15 }}>{fmt.date(cur.start)} · {fmt.time(cur.start)} IST</b>
              </div>
            </div>
            <Tag tone="green">Current</Tag>
          </div>
          <span className="small muted">
            You can reschedule up to {MAX_RESCHEDULES} times, and until 1 hour before your session ({left} left). Your current slot stays booked until you confirm a new one.
          </span>
        </section>
      )}

      {limit ? (
        <IllusCard name="broken-link" title="Let's find you a time together" sub={`You've used both reschedules. ${s.counsellor.name} can book you into a session. Call ${s.counsellor.phone} (Mon–Sat, 10 AM – 7 PM IST).`}>
          <div className="row"><Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn></div>
        </IllusCard>
      ) : none && shown.length === 0 ? (
        <section className="card is-empty">
          <Illus name="clock" size={140} />
          <h3>{mode === "switch" ? "No other slots right now" : "No slots open right now"}</h3>
          <p className="muted">
            {mode === "switch"
              ? "There are no other slots right now. Your current booking is still on."
              : "New sessions are added every week. We'll message you on WhatsApp and email as soon as one opens."}
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            {I.notify ? (
              <Btn kind="secondary" onClick={() => update((d) => { d.info.notify = false; d.ui.toast = { text: "Slot alerts turned off" }; })}><Check size={16} weight="bold" /> We&apos;ll notify you</Btn>
            ) : (
              <Btn kind="secondary" onClick={notify}><Bell size={16} /> Notify me when slots open</Btn>
            )}
            <Btn kind="ghost" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
          </div>
        </section>
      ) : (
        <Card
          title={mode === "switch" ? "Pick a new slot" : mode === "missed" ? "Book a new slot" : "Choose a slot"}
          sub={`${FORMAT} · all times in IST`}
          right={<Tag tone="gray">{open.length} open</Tag>}
        >
          <SlotGroups />
        </Card>
      )}

      {mode === "new" && none && <RecordingCard title="Can't wait? Watch a recorded session" sub="25 min · the same content as the live session" note="Watching the recording doesn't complete this step. Attend a live session to unlock the SSAT." />}
      {mode === "missed" && <RecordingCard title="Catch up while you wait" sub="Watch a recorded session (25 min)" note="Watching doesn't count as attending. Book a live slot to unlock the SSAT." />}
      {mode !== "switch" && <WhatYouGet />}

      <CtaBar
        title={mode === "switch" && selOk ? "Move to a new slot" : "Attend an info session"}
        sub={selOk ? `${fmt.date(sel!.start)} · ${fmt.time(sel!.start)} IST` : mode === "switch" && cur ? `Booked: ${fmt.date(cur.start)} · ${fmt.time(cur.start)} IST` : limit ? "Rebooking needs your counsellor" : none ? (I.notify ? "No slots open · we'll notify you" : "No slots open") : "Pick a slot"}
      >
        {mode === "switch" ? (
          none ? (
            <>
              <Btn onClick={keep}>Keep my slot</Btn>
            </>
          ) : (
            <>
              <Btn kind="ghost" onClick={keep}>Keep my slot</Btn>
              <Btn disabled={!selOk} title={selOk ? undefined : "Pick a slot to continue."} onClick={book}><ArrowsClockwise size={16} /> Move my booking</Btn>
            </>
          )
        ) : limit ? (
          <Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
        ) : none ? (
          I.notify ? (
            <>
              <Btn kind="secondary" disabled><Check size={16} weight="bold" /> We&apos;ll notify you</Btn>
              <Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
            </>
          ) : <Btn onClick={notify}><Bell size={16} /> Notify me when slots open</Btn>
        ) : (
          <Btn disabled={!selOk || I.busy} title={selOk ? undefined : "Pick a slot to continue."} onClick={book} aria-busy={I.busy}>
            {I.busy ? <><CircleNotch size={16} className="is-spin" /> Booking…</> : "Book slot"}
          </Btn>
        )}
      </CtaBar>
      {I.move && <MoveDialog />}
    </>
  );
}

// ======================================================================
// After booking: hero + host (revealed now) + reminders, agenda, parents, prep, reschedule
// ======================================================================
function joinAction(d: State) {
  const b = bookedSlot(d);
  if (!b || !d.info.booked?.joinLink) return;
  d.info.joined = true;
  d.ui.modal = { title: "Opening Zoom in a new tab…", body: [d.info.booked.joinLink, `Meeting ID ${ZOOM.id} · Passcode ${ZOOM.pass}. Join as ${d.student.name}; your attendance is recorded automatically.`] };
}

function HostCard({ b }: { b: InfoSlot }) {
  const { update } = useStore();
  if (!b.hostConfirmed)
    return (
      <section className="card is-host">
        <span className="eyebrow">Your host</span>
        <div className="is-host-row">
          <span className="is-host-ph"><UserCircle size={44} /></span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <h3>Host to be confirmed</h3>
            <span className="muted" style={{ fontSize: 14 }}>Your host will be confirmed 24 hours before the session ({fmt.date(b.start - DAY)} · {fmt.time(b.start - DAY)} IST). We&apos;ll email you their name.</span>
          </div>
        </div>
      </section>
    );
  return (
    <section className="card is-host">
      <span className="eyebrow">Your host</span>
      <div className="is-host-row">
        <Avatar src={b.host.photo} size={72} />
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <h3>{b.host.name}</h3>
          <span className="muted" style={{ fontSize: 14 }}>{b.host.role}</span>
          <div className="row" style={{ gap: 6, marginTop: 4 }}>{b.host.facts.map((f) => <Tag key={f} tone="gray">{f}</Tag>)}</div>
        </div>
      </div>
      <p style={{ fontSize: 14, color: "#3b423e" }}>{b.host.bio}</p>
      <button className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => update((d) => { d.ui.toast = { text: `Opening ${b.host.name}'s LinkedIn profile in a new tab…` }; })}>
        <LinkedinLogo size={16} /> View profile on LinkedIn
      </button>
      <div className="hint"><ChatsCircle size={18} /> The SSB admissions team co-hosts and answers questions in the chat.</div>
    </section>
  );
}

function Booked() {
  const { s, update } = useStore();
  const I = s.info;
  const b = bookedSlot(s)!;
  const p = infoPhase(s);
  const link = I.booked?.joinLink ?? null;
  const joinable = (p === "link" || p === "live") && !!link;
  const live = p === "live";
  const late = live && s.now >= b.start + LATE_MIN * MIN;
  const block = rescheduleBlock(s);
  const prev = I.notice?.prev ? infoSlot(s, I.notice.prev) : null;
  const pf = s.student.parent.name.split(" ")[0];
  const opensAt = `${fmt.time(b.start - LINK_MIN * MIN)} IST`;
  const today = dayIdx(b.start) === dayIdx(s.now);
  const resched = () => update((d) => { d.info.picking = true; d.info.sel = null; d.info.notice = null; });
  const copy = () => { if (link) copyText(link).then((ok) => update((d) => { d.ui.toast = { text: ok ? "Join link copied" : link }; })); };
  const share: MenuItem[] = [
    [<WhatsappLogo key="w" size={16} />, `WhatsApp ${pf}`, (d) => { d.ui.toast = { text: `Shared with ${pf} on WhatsApp (${d.student.parent.phone})` }; }],
    [<Copy key="c" size={16} />, "Copy invite text", (d) => { void copyText(`SSB BBA info session · ${infoDt(b.start)} · Online (Zoom)`); d.ui.toast = { text: "Invite copied" }; }],
  ];
  // 02b: after booking/moving, move focus to the banner heading (it also gets a brief highlight via .is-flash).
  const fresh = I.notice?.kind === "booked" || I.notice?.kind === "switched";
  useEffect(() => { if (fresh) document.getElementById("is-when")?.focus({ preventScroll: true }); }, [fresh, I.booked?.slotId]);

  return (
    <>
      <Intro title={live ? "Your info session is live" : "Attend an info session"} sub={INTRO_SUB} status={live ? "● Live now" : "Booked"} tone="green" />
      {I.notice?.kind === "booked" && (
        <Notice tone="green" title={`You're booked for ${fmt.date(b.start)} at ${fmt.time(b.start)} IST`}>
          We&apos;ve sent the details to {s.student.email} and on WhatsApp. Meet your host below.
        </Notice>
      )}
      {I.notice?.kind === "switched" && prev && (
        <Notice tone="green" title={`Moved. You're now booked for ${fmt.date(b.start)} at ${fmt.time(b.start)} IST`}>
          Your {fmt.date(prev.start)} slot was released. Update your calendar:{" "}
          <button className="is-inline ok" onClick={() => update((d) => { d.ui.toast = { text: `Added to Google Calendar: ${infoDt(b.start)}` }; })}>Add new time</button>
        </Notice>
      )}

      {/* Booking banner */}
      <section className={`hero is-hero${fresh ? " is-flash" : ""}`} aria-labelledby="is-when">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic">{live ? <VideoCamera size={24} /> : <CalendarCheck size={24} />}</span>
          <div style={{ minWidth: 0 }}>
            <div className="lbl">{live ? "Live now" : today ? "You're booked · Today" : "You're booked"}</div>
            <div className="when" id="is-when" tabIndex={-1}>{wdShort(b.start)}, {fmt.day(b.start)}</div>
            <div style={{ opacity: 0.9 }}>{range(b)}</div>
          </div>
        </div>
        <div className="grid2 is-hero-kv">
          <div><div className="lbl">Session</div><b>{b.title}</b></div>
          <div><div className="lbl">Duration</div><b>{b.durMin} minutes</b></div>
          <div><div className="lbl">Host</div><b>{b.hostConfirmed ? b.host.name : `To be confirmed by ${fmt.date(b.start - DAY).split(", ")[1] ?? fmt.date(b.start - DAY)}`}</b></div>
          <div><div className="lbl">Format</div><b>Online · Zoom · English</b></div>
        </div>
        <div>
          <div className="lbl">{live ? "Ends in" : "Starts in"}</div>
          <div className="big">{live ? <Countdown to={slotEnd(b)} /> : <Countdown to={b.start} />}</div>
        </div>
        <div className="row">
          {(p === "soon" || p === "link" || live) && (
            <Btn kind="light" disabled={!joinable} onClick={() => update(joinAction)} aria-label={joinable ? "Join session (opens Zoom in a new tab)" : undefined}>
              <VideoCamera size={16} /> {joinable ? <>Join session <ArrowSquareOut size={14} /></> : p === "soon" ? `Join opens at ${opensAt}` : "Setting up your link…"}
            </Btn>
          )}
          {!live && <Menu label="Add to calendar" icon={<CalendarPlus size={16} />} items={calItems(b)} />}
          {!live && <Menu label="Share with a parent" icon={<ShareNetwork size={16} />} items={share} />}
          {joinable && <button className="btn ghost-w" onClick={copy}><Copy size={16} /> Copy link</button>}
        </div>
        <div className="note">
          {p === "booked" && <>Your join link will appear here 15 minutes before the session starts ({opensAt}). We&apos;ll also send it on WhatsApp.</>}
          {p === "soon" && <>Join opens at {opensAt}, 15 minutes before the start. We&apos;ll WhatsApp you the link too.</>}
          {(p === "link" || live) && !link && <>We&apos;re setting up your link. Refresh in a minute or call us on {s.counsellor.phone}.</>}
          {live && link && !late && <>Your session started {agoMin(s, b.start)} min ago. You can still join. </>}
          {late && link && <>You&apos;ve missed most of this session. Join for the Q&amp;A, or reschedule to another slot. </>}
          {(p === "link" || live) && link && <>Link not working? Open Zoom and enter Meeting ID <b>{ZOOM.id}</b> · Passcode <b>{ZOOM.pass}</b>. Join as <b>{s.student.name}</b> so your attendance is recorded.</>}
        </div>
      </section>

      {/* Host: revealed only after booking */}
      <HostCard b={b} />

      {!live && (
        <Card title="Reminders" sub="We'll remind you 24 hours and 1 hour before, on WhatsApp and email.">
          <div className="is-rems">
            {([
              ["email", <EnvelopeSimple key="e" size={18} />, "Email", s.student.email],
              ["whatsapp", <WhatsappLogo key="w" size={18} />, "WhatsApp", s.student.phone],
              ["parent", <UsersThree key="p" size={18} />, `Also remind ${pf} (parent)`, `WhatsApp · ${s.student.parent.phone}`],
            ] as const).map(([k, ic, t, d]) => {
              const on = I.reminders[k];
              return (
                <div className="is-rem" key={k}>
                  <span className="ico">{ic}</span>
                  <span className="is-rem-t"><b>{t}</b><span>{d}</span></span>
                  <button
                    type="button" role="switch" aria-checked={on} aria-label={`${t} reminders`} className={`is-switch${on ? " on" : ""}`}
                    onClick={() => update((dr) => { dr.info.reminders[k] = !on; dr.ui.toast = { text: `${t} reminders ${on ? "off" : "on"}` }; })}
                  ><i /></button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card eyebrow="What to expect" title="Your 30 minutes" sub={`${FORMAT} · all times in IST`}>
        <ol className="is-agenda">
          {AGENDA.map(([a, t, d]) => (
            <li key={t}>
              <span className="is-when">{fmt.time(b.start + a * MIN)}</span>
              <span><b>{t}</b><span>{d}</span></span>
            </li>
          ))}
        </ol>
      </Card>

      <section className="card">
        <div className="row" style={{ gap: 14, flexWrap: "nowrap", alignItems: "flex-start" }}>
          <span className="ico"><UsersThree size={20} /></span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <h3>Who can attend</h3>
            <p className="muted" style={{ fontSize: 14 }}>You, plus parents or guardians. They join from the same link and can ask questions in the Q&amp;A. No separate booking needed.</p>
          </div>
        </div>
      </section>

      {!live && (
        <Card title="Before you join" right={<Tag tone={I.prep.length === PREP.length ? "green" : "gray"}>{I.prep.length}/{PREP.length} done</Tag>}>
          <div className="is-checks">
            {PREP.map(([id, t]) => {
              const on = I.prep.includes(id);
              return (
                <label className={`is-check${on ? " on" : ""}`} key={id}>
                  <input type="checkbox" checked={on} onChange={() => update((d) => { d.info.prep = on ? d.info.prep.filter((x) => x !== id) : [...d.info.prep, id]; })} />
                  <span>{t}</span>
                  {id === "brochure" && (
                    <button type="button" className="linkbtn is-check-link" onClick={(e) => { e.preventDefault(); update((d) => { d.ui.toast = { text: "Downloading SSB-BBA-brochure.pdf…" }; }); }}>
                      <DownloadSimple size={14} /> Brochure
                    </button>
                  )}
                </label>
              );
            })}
          </div>
          <span className="small muted"><Lightbulb size={14} style={{ verticalAlign: "-2px" }} /> After the session, the Scholarship &amp; Aptitude Test (SSAT) unlocks.</span>
        </Card>
      )}

      {(p === "booked" || p === "soon" || late) && (
        <Card title="Can't attend?" sub={block === null ? "Reschedule to another slot. It's free." : "Rescheduling isn't available for this booking any more."}>
          {block === null ? (
            <>
              <ul className="steps">
                <li>You can reschedule up to {MAX_RESCHEDULES} times ({MAX_RESCHEDULES - I.reschedules} left), until 1 hour before your session{late ? "" : ` (${fmt.time(b.start - RESCHEDULE_CUTOFF_MIN * MIN)} IST)`}.</li>
                <li>Your current slot stays booked until you confirm a new one.</li>
              </ul>
              <div className="row"><Btn kind="secondary" onClick={resched}><ArrowsClockwise size={16} /> Reschedule</Btn></div>
            </>
          ) : (
            <span className="small muted">
              {block === "limit" ? `You've used both reschedules.` : "Rescheduling closes 1 hour before the session."} If something has come up, {s.counsellor.name} can help: call {s.counsellor.phone} (Mon–Sat, 10 AM – 7 PM IST).
            </span>
          )}
        </Card>
      )}

      <CtaBar title={live ? "Your info session is live" : "Attend an info session"} sub={live ? `Ends at ${fmt.time(slotEnd(b))} IST` : `Booked: ${fmt.date(b.start)} · ${fmt.time(b.start)} IST`}>
        {(late || p === "booked") && block === null && <Btn kind="secondary" onClick={resched}>Reschedule</Btn>}
        {((p === "booked" && block !== null) || ((p === "link" || live) && !link)) && <Btn kind="secondary" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>}
        {(p === "soon" || p === "link" || live) && (
          <Btn disabled={!joinable} onClick={() => update(joinAction)} aria-label={joinable ? "Join session (opens Zoom in a new tab)" : undefined}>
            <VideoCamera size={16} /> {joinable ? <>Join session <ArrowSquareOut size={14} /></> : p === "soon" ? `Join opens at ${opensAt}` : "Setting up link…"}
          </Btn>
        )}
      </CtaBar>
    </>
  );
}

// ======================================================================
// After the session
// ======================================================================
function Confirming() {
  const { s, update } = useStore();
  const b = bookedSlot(s)!;
  return (
    <>
      <Intro title="Thanks for joining!" sub="We're confirming your attendance. This usually takes under an hour." status="In progress" tone="blue" />
      <IllusCard name="clock" title="We're confirming your attendance" sub="This usually takes under an hour (at most 2). The SSAT unlocks once attendance is confirmed. We'll email and WhatsApp you.">
        <KV rows={[["Session", b.title], ["Date & time", infoDt(b.start)], ["Host", `${b.host.name} · ${b.host.role}`], ["Your attendance", "Joined · being confirmed"]]} />
        <span className="small muted">Not confirmed by {fmt.time(slotEnd(b) + 120 * MIN)} IST? Call {s.counsellor.name} on {s.counsellor.phone} and we&apos;ll check the attendance log.</span>
        {canReschedule(s) && <button className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => update((d) => { d.info.picking = true; d.info.sel = null; })}><ArrowsClockwise size={16} /> Didn&apos;t get to join? Reschedule</button>}
      </IllusCard>
      <Notice tone="gray" title="Scholarship & Aptitude Test (SSAT) is still locked">It unlocks once attendance is confirmed. It&apos;s 70 minutes in one sitting, so plan a quiet slot.</Notice>
      <RecordingCard title="Rewatch the session" sub="The recording and slides are ready." />
      <CtaBar title="Confirming your attendance" sub="Usually under an hour · the SSAT unlocks next">
        <Btn kind="secondary" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
      </CtaBar>
    </>
  );
}

function Attended() {
  const { s, update } = useStore();
  const b = bookedSlot(s);
  const go = () => update((d) => { d.ui.dashView = "ssat"; });
  const due = s.ssat.windowEnd;
  return (
    <>
      <Intro title="Info session attended" sub="Step 1 of 4 done. Here's a recap of your session." status="Completed" tone="green" />
      <section className="card tint">
        <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
          <span className="is-done-ic"><CheckCircle size={28} weight="fill" /></span>
          <div>
            <h3>{b ? `Attended ${fmt.date(b.start)} with ${b.host.name}` : "Info session attended"}</h3>
            <p className="sub">Attendance confirmed. Your SSAT is unlocked.</p>
          </div>
        </div>
        {b && <KV rows={[["Session", b.title], ["Date & time", infoDt(b.start)], ["Host", `${b.host.name} · ${b.host.role}`], ["Attendance", s.info.attendedAt ? `Confirmed · joined at ${fmt.time(s.info.attendedAt)} IST` : "Confirmed"]]} />}
      </section>
      <RecordingCard title="Rewatch your session" sub="Share it with family who couldn't join." />
      <Card title="Key takeaways" sub="The short version, for when you fill in the application.">
        <ul className="steps">
          <li><b>Next up:</b> the SSAT, 70 minutes in one sitting. Your score also decides merit scholarships.</li>
          <li><b>Application form:</b> academic details, extracurriculars and a short video essay.</li>
          <li><b>Application fee:</b> ₹1,000, paid after you submit the form.</li>
        </ul>
      </Card>
      <section className="card is-next">
        <span className="eyebrow">Next step</span>
        <div className="row between">
          <div>
            <h3>Scholarship &amp; Aptitude Test (SSAT)</h3>
            <p className="sub">70 minutes · one sitting{due ? ` · take it by ${infoDt(due)}` : ""}</p>
          </div>
          <Btn onClick={go}>Go to SSAT <ArrowRight size={16} /></Btn>
        </div>
      </section>
      <CtaBar title="Next: Scholarship & Aptitude Test (SSAT)" sub={b ? `Info session attended on ${fmt.day(b.start)}` : "Info session attended"}>
        <Btn onClick={go}>Go to SSAT <ArrowRight size={16} /></Btn>
      </CtaBar>
    </>
  );
}
