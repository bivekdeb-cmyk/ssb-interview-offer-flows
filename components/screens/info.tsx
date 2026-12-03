"use client";
// AREA 1 · Info session screens (v2, post design review).
// Before booking: format line once at the top, brochure on the banner, next 2 slots (+ "Show more slots" up to 5), what you'll get. No host.
// v2.1: attending is required to unlock the test (min attendance from PROGRAM.info); "left early" reopens slots like missed.
// After booking: "Booked for <date, time IST>", session card (name, host, countdown, Join + Copy link), host, what to expect, before you join.
import React, { useEffect } from "react";
import {
  ArrowRight, ArrowsClockwise, CaretDown, Info, ArrowSquareOut, BookOpen, Briefcase, CalendarCheck, ChatsCircle, CheckCircle, CircleNotch, Clock, Copy,
  CurrencyInr, DownloadSimple, Headset, LinkedinLogo, Sparkle, UserCircle, VideoCamera, Icon,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, fmt, MIN, at, DAY } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import { Avatar, Btn, Card, Intro, Notice, Tag, Illus } from "@/components/ui";
import { CtaBar, Countdown, copyText, talkToCounsellor } from "@/components/portal";
import { InfoSlot, infoPhase, infoSlot, bookedSlot, slotEnd, visibleSlots, canReschedule, bookInfo, markInfoJoined, infoShort, LINK_MIN, SHOW_SLOTS, MIN_ATTEND } from "@/lib/slices/info";

const INFO = PROGRAM.info;
const FORMAT = INFO.format.join(" · ");
const ICONS: Record<string, Icon> = { BookOpen, Briefcase, CurrencyInr, ChatsCircle };

const wdShort = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(ms);
const wdLong = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long" }).format(ms);
const dayNum = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" }).format(ms);
const mon = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" }).format(ms);
/** "6:00 – 6:30 PM IST" */
function range(x: InfoSlot) {
  const a = fmt.time(x.start), z = fmt.time(slotEnd(x));
  return `${a.slice(-2) === z.slice(-2) ? a.slice(0, -3) : a} – ${z} IST`;
}
/** Keeps "6:00 PM IST" on one line when a heading wraps (mobile). */
const keepTime = (t: string) => t.replace(/ (AM|PM) IST/g, "\u00a0$1\u00a0IST");
const dayIdx = (ms: number) => Math.floor((ms - at(0, 0)) / DAY);
function dayLabel(s: State, ms: number) {
  const d = dayIdx(ms) - dayIdx(s.now);
  return d === 0 ? "Today" : d === 1 ? "Tomorrow" : wdLong(ms);
}

export function InfoScreen() {
  const { s } = useStore();
  const p = infoPhase(s);
  if (p === "done") return <Attended />;
  if (p === "pick") return <Pick mode="new" />;
  if (p === "missed") return <Pick mode="missed" />;
  if (p === "short") return <Pick mode="short" />;
  if (s.info.picking && canReschedule(s)) return <Pick mode="switch" />;
  return <Booked />;
}

// ======================================================================
// Shared bits
// ======================================================================
const brochure = (d: State) => { d.ui.toast = { text: `Downloading ${PROGRAM.brochure}…` }; };

function BrochureBanner() {
  const { update } = useStore();
  return (
    <section className="card tint is-brochure">
      <span className="ico"><BookOpen size={20} /></span>
      <div className="is-brochure-t">
        <b>Programme brochure</b>
        <span>Curriculum, fees and scholarships in one PDF</span>
      </div>
      <Btn kind="secondary" onClick={() => update(brochure)}><DownloadSimple size={16} /> Download brochure</Btn>
    </section>
  );
}

/** One calm line: attending (and staying long enough) is what unlocks the test. */
function requirement(durMin = 30) {
  return `Attending is required to unlock the ${PROGRAM.test.name}. Stay for at least ${MIN_ATTEND} of the ${durMin} minutes.`;
}
function Requirement({ durMin }: { durMin?: number }) {
  return <p className="is-req"><Info size={16} aria-hidden /> <span>{requirement(durMin)}</span></p>;
}

function SlotCard({ x }: { x: InfoSlot }) {
  const { s, update } = useStore();
  const sel = s.info.sel === x.id;
  return (
    <button
      type="button" role="radio" aria-checked={sel} disabled={s.info.busy}
      className={`is-slot${sel ? " sel" : ""}`}
      onClick={() => update((d) => { d.info.sel = x.id; })}
    >
      <span className="is-slot-top">
        <span className="is-slot-day">{(() => { const l = dayLabel(s, x.start), d = `${dayNum(x.start)} ${mon(x.start)}`; return l === "Today" || l === "Tomorrow" ? <><b>{l}</b> · {wdShort(x.start)}, {d}</> : <><b>{wdShort(x.start)}</b>, {d}</>; })()}</span>
        <span className={`is-radio${sel ? " on" : ""}`} aria-hidden>{sel && <CheckCircle size={22} weight="fill" />}</span>
      </span>
      <b className="is-slot-time">{fmt.time(x.start)} <small>IST</small></b>
      <span className="is-slot-t"><Clock size={14} /> {x.title} · {x.durMin} min</span>
    </button>
  );
}

function WhatYouGet() {
  const g = INFO.whatYoullGet;
  return (
    <Card title={g.title} sub={g.sub}>
      <div className="is-get">
        {g.points.map((pt) => {
          const I = ICONS[pt.icon] ?? Sparkle;
          return (
            <div key={pt.title} className="is-get-i">
              <span className="ico"><I size={20} /></span>
              <span><b>{pt.title}</b><span>{pt.sub}</span></span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function BeforeYouJoin() {
  return (
    <Card title="Before you join">
      <ul className="is-bullets">{INFO.beforeYouJoin.map((t) => <li key={t}>{t}</li>)}</ul>
    </Card>
  );
}

/** Rendered as-is from the event's About / description field: paragraphs, "- " lines become bullets. */
function WhatToExpect() {
  const blocks = INFO.whatToExpect.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <Card title="What to expect">
      <div className="is-rich">
        {blocks.map((b, i) => {
          const lines = b.split("\n");
          return lines.every((l) => /^[-*•] /.test(l))
            ? <ul key={i}>{lines.map((l) => <li key={l}>{l.replace(/^[-*•] /, "")}</li>)}</ul>
            : <p key={i}>{b}</p>;
        })}
      </div>
    </Card>
  );
}

function RescheduleDialog() {
  const { update } = useStore();
  const close = () => update((d) => { d.info.confirm = false; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="scrim" onClick={close}>
      <div className="modal is-modal" role="dialog" aria-modal aria-labelledby="is-rs-t" aria-describedby="is-rs-d" onClick={(e) => e.stopPropagation()}>
        <h3 id="is-rs-t" style={{ fontSize: 18 }}>Reschedule your info session?</h3>
        <p id="is-rs-d" style={{ fontSize: 14 }}>Rescheduling may delay your admission process. The next steps unlock only after you attend a session.</p>
        <p className="muted" style={{ fontSize: 13 }}>Your current slot stays booked until you pick a new one.</p>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Btn kind="secondary" onClick={close} autoFocus>Keep my slot</Btn>
          <Btn onClick={() => update((d) => { d.info.confirm = false; d.info.picking = true; d.info.sel = null; })}><ArrowsClockwise size={16} /> Yes, reschedule</Btn>
        </div>
      </div>
    </div>
  );
}

// ======================================================================
// Before booking: pick a slot (also rescheduling and "missed → book again")
// ======================================================================
function Pick({ mode }: { mode: "new" | "switch" | "missed" | "short" }) {
  const { s, update } = useStore();
  const I = s.info;
  const cur = bookedSlot(s);
  const avail = visibleSlots(s);
  const sel = infoSlot(s, I.sel);
  const selOk = !!sel && avail.includes(sel);
  // Keep a selected slot visible even if the list is collapsed.
  const open = !!I.showMore || avail.findIndex((x) => x.id === I.sel) >= SHOW_SLOTS;
  const shown = open ? avail : avail.slice(0, SHOW_SLOTS);
  const more = avail.length - shown.length;
  const none = avail.length === 0;
  const again = mode === "missed" || mode === "short";

  // Simulate the booking request.
  useEffect(() => {
    if (!I.busy) return;
    const t = setTimeout(() => update(bookInfo), 1100);
    return () => clearTimeout(t);
  }, [I.busy, update]);

  const book = () => update((d) => { d.info.busy = true; });
  const keep = () => update((d) => { d.info.picking = false; d.info.sel = null; });

  return (
    <>
      <Intro
        title={mode === "switch" ? "Reschedule your info session" : "Attend an info session"}
        sub={FORMAT}
        status={mode === "switch" ? "Rescheduling" : again ? "Action needed" : "Book a slot"}
        tone={mode === "switch" ? "gray" : "amber"}
      />
      {mode === "missed" && <Notice tone="amber" title="You missed your info session. Please book another slot." />}
      {mode === "short" && (
        <Notice tone="amber" title={`You left before the minimum attendance (${MIN_ATTEND}\u00a0min). Book another slot to continue.`}>
          {cur && I.stayedMin != null ? `You stayed ${I.stayedMin} of ${cur.durMin} minutes on ${fmt.date(cur.start)}. ` : ""}The {PROGRAM.test.name} unlocks once you attend a session.
        </Notice>
      )}
      {mode === "switch" && cur && (
        <Notice tone="gray" title={`Currently booked for ${infoShort(cur.start)}`}>Pick a new slot below. Your current slot stays booked until you do.</Notice>
      )}
      <BrochureBanner />

      {none ? (
        <section className="card is-empty">
          <Illus name="clock" size={140} />
          <h3>No slots available right now</h3>
          <p className="muted">New sessions are added regularly. Your counsellor can tell you when the next one is and help you book it.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Btn kind="secondary" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
          </div>
        </section>
      ) : (
        <Card title={mode === "switch" ? "Pick a new slot" : "Choose a slot"} sub="All times in IST">
          <div className={`is-slots${shown.length > SHOW_SLOTS ? " is-slots-more" : ""}`} id="is-slots" role="radiogroup" aria-label="Info session slots">
            {shown.map((x) => <SlotCard key={x.id} x={x} />)}
          </div>
          {more > 0 && (
            <button type="button" className="is-more" aria-expanded={false} aria-controls="is-slots" onClick={() => update((d) => { d.info.showMore = true; })}>
              Show more slots <span className="is-more-n">{more} more</span> <CaretDown size={14} />
            </button>
          )}
          <Requirement durMin={avail[0]?.durMin} />
        </Card>
      )}

      {mode !== "switch" && <WhatYouGet />}

      <CtaBar
        title={mode === "switch" ? "Reschedule your info session" : "Attend an info session"}
        sub={selOk ? infoShort(sel!.start) : none ? "No slots available" : again ? "Book another slot to continue" : "Pick a slot"}
      >
        {mode === "switch" && <Btn kind="ghost" onClick={keep}>Keep my slot</Btn>}
        {none ? (
          mode !== "switch" && <Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
        ) : (
          <Btn disabled={!selOk || I.busy} title={selOk ? undefined : "Pick a slot to continue."} onClick={book} aria-busy={I.busy}>
            {I.busy ? <><CircleNotch size={16} className="is-spin" /> Booking…</> : mode === "switch" ? "Book new slot" : "Book slot"}
          </Btn>
        )}
      </CtaBar>
    </>
  );
}

// ======================================================================
// After booking
// ======================================================================
function joinAction(d: State) {
  if (!d.info.booked) return;
  markInfoJoined(d);
  d.ui.modal = { title: "Opening Drona in a new tab…", body: [d.info.booked.joinLink, `Join as ${d.student.name}; your attendance is recorded automatically.`] };
}

function HostCard({ b }: { b: InfoSlot }) {
  const { update } = useStore();
  const h = b.host;
  if (!h)
    return (
      <section className="card is-host">
        <span className="eyebrow">Your host</span>
        <div className="is-host-row">
          <span className="is-host-ph"><UserCircle size={44} /></span>
          <div className="is-host-t">
            <h3>Host to be confirmed</h3>
            <span className="muted">We&apos;ll show your host here once they&apos;re assigned.</span>
          </div>
        </div>
      </section>
    );
  return (
    <section className="card is-host">
      <span className="eyebrow">Your host</span>
      <div className="is-host-row">
        <Avatar src={h.photo} size={72} />
        <div className="is-host-t">
          <h3>{h.name}</h3>
          <span className="muted">{h.position} · {h.org}</span>
          <button className="linkbtn" aria-label={`${h.name} on LinkedIn (opens in a new tab)`} onClick={() => update((d) => { d.ui.toast = { text: `Opening ${h.name}'s LinkedIn profile in a new tab…` }; })}>
            <LinkedinLogo size={16} /> LinkedIn
          </button>
        </div>
      </div>
      <p className="is-host-d">{h.details}</p>
    </section>
  );
}

function TicketCountdown({ to, now }: { to: number; now: number }) {
  const ms = Math.max(0, to - now);
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / (60 * MIN)), m = Math.floor((ms % (60 * MIN)) / MIN), sec = Math.floor((ms % MIN) / 1000);
  const parts: [number, string][] = d > 0 ? [[d, "days"], [h, "hrs"], [m, "min"]] : [[h, "hrs"], [m, "min"], [sec, "sec"]];
  return (
    <div className="is-tk-cd" role="timer" aria-label={`Starts in ${parts.map(([v, l]) => `${v} ${l}`).join(" ")}`}>
      {parts.map(([v, l], i) => (
        <React.Fragment key={l}>
          {i > 0 && <span className="sep" aria-hidden>:</span>}
          <span className="seg"><b>{String(v).padStart(2, "0")}</b><small>{l}</small></span>
        </React.Fragment>
      ))}
    </div>
  );
}

function Booked() {
  const { s, update } = useStore();
  const I = s.info;
  const b = bookedSlot(s)!;
  const p = infoPhase(s);
  const live = p === "live";
  const joinable = p === "open" || live;
  const opensAt = `${fmt.time(b.start - LINK_MIN * MIN)} IST`;
  const resched = () => update((d) => { d.info.confirm = true; });
  const copy = () => { copyText(I.booked!.joinLink).then((ok) => update((d) => { d.ui.toast = { text: ok ? "Join link copied" : d.info.booked!.joinLink }; })); };
  const ago = Math.max(1, Math.floor((s.now - b.start) / MIN));
  const left = Math.floor((slotEnd(b) - s.now) / MIN);
  const stayUntil = `${fmt.time(Math.max(s.now, b.start) + MIN_ATTEND * MIN)} IST`;

  return (
    <>
      <Intro
        title={live ? "Your info session is live" : keepTime(`Booked for ${infoShort(b.start)}`)}
        sub={FORMAT}
        status={live ? "● Live now" : joinable ? "Join open" : "Booked"}
        tone="green"
      />

      <section className={`is-ticket${live ? " live" : ""}`} aria-label="Your info session">
        <div className="is-tk-main">
          <div className="is-tk-top">
            <span className="is-tk-eyebrow">{b.title}</span>
            <span className="is-tk-status">{live ? <><i className="is-dot" /> Live now</> : joinable ? "Join open" : <><CheckCircle size={14} weight="fill" /> Confirmed</>}</span>
          </div>
          <div className="is-tk-date">
            <span className="is-tk-day">{wdLong(b.start)}, {dayNum(b.start)} {mon(b.start)}</span>
            <span className="is-tk-time">{range(b)}</span>
          </div>
          <div className="is-tk-host">
            {b.host ? <Avatar src={b.host.photo} size={44} /> : <span className="is-hero-ph"><UserCircle size={26} /></span>}
            <div className="is-tk-host-t">
              <span>Hosted by</span>
              <b>{b.host ? b.host.name : "Host to be confirmed"}</b>
              {b.host ? <small>{b.host.position}</small> : <small>We&apos;ll add the host before the session.</small>}
            </div>
          </div>
          <div className="is-tk-acts">
            <Btn kind="light" disabled={!joinable} onClick={() => update(joinAction)} aria-label={joinable ? "Join session (opens Drona in a new tab)" : undefined}>
              <VideoCamera size={16} /> Join session {joinable && <ArrowSquareOut size={14} />}
            </Btn>
            <Btn kind="outline-w" disabled={!joinable} onClick={copy}><Copy size={16} /> Copy link</Btn>
            <button className="btn ghost-w" onClick={() => update(brochure)}><DownloadSimple size={16} /> Brochure</button>
          </div>
        </div>
        <div className="is-tk-stub">
          {live ? (
            <>
              <span className="is-tk-lbl">Happening now</span>
              <div className="is-tk-live"><i className="is-dot lg" /> Live</div>
              <p>Started {ago} min ago · ends {fmt.time(slotEnd(b))} IST</p>
            </>
          ) : (
            <>
              <span className="is-tk-lbl">Starts in</span>
              <TicketCountdown to={b.start} now={s.now} />
              <p>{joinable ? "You can join now" : <>Join opens at <b>{opensAt}</b></>}</p>
            </>
          )}
          <div className="is-tk-req">
            <Info size={15} aria-hidden />
            <span>
              {live
                ? left >= MIN_ATTEND
                  ? <>Stay until at least {stayUntil} for it to count.</>
                  : <>Too little time left to meet the {MIN_ATTEND}-min minimum. Book another slot after.</>
                : <>Stay at least {MIN_ATTEND} of {b.durMin} min to unlock the test.</>}
            </span>
          </div>
        </div>
      </section>

      <HostCard b={b} />
      <WhatToExpect />
      {!live && <BeforeYouJoin />}

      {canReschedule(s) && (
        <Card title="Can't make it?" sub="Reschedule to another slot.">
          <div className="row"><Btn kind="secondary" onClick={resched}><ArrowsClockwise size={16} /> Reschedule</Btn></div>
        </Card>
      )}

      <CtaBar title={live ? "Your info session is live" : "Attend an info session"} sub={live ? `Ends at ${fmt.time(slotEnd(b))} IST` : keepTime(`Booked: ${infoShort(b.start)}`)}>
        {canReschedule(s) && <Btn kind="secondary" onClick={resched}>Reschedule</Btn>}
        <Btn disabled={!joinable} title={joinable ? undefined : `Opens at ${opensAt}`} onClick={() => update(joinAction)}>
          <VideoCamera size={16} /> Join session {joinable && <ArrowSquareOut size={14} />}
        </Btn>
      </CtaBar>
      {I.confirm && <RescheduleDialog />}
    </>
  );
}

// ======================================================================
// Done (reached via the sidebar after the session; the dashboard itself moves to the test)
// ======================================================================
function Attended() {
  const { s, update } = useStore();
  const b = bookedSlot(s);
  const go = () => update((d) => { d.ui.dashView = "ssat"; });
  return (
    <>
      <Intro title="Info session attended" sub={FORMAT} status="Completed" tone="green" />
      <section className="card tint">
        <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
          <span className="is-done-ic"><CheckCircle size={28} weight="fill" /></span>
          <div>
            <h3>{b ? keepTime(`Attended on ${infoShort(b.start)}`) : "Info session attended"}</h3>
            <p className="sub">This step is done. Next up: the {PROGRAM.test.name}.</p>
          </div>
        </div>
      </section>
      <CtaBar title={`Next: ${PROGRAM.test.full} (${PROGRAM.test.name})`} sub={`${PROGRAM.test.durationMin} minutes · one sitting`}>
        <Btn onClick={go}>Go to {PROGRAM.test.name} <ArrowRight size={16} /></Btn>
      </CtaBar>
    </>
  );
}
