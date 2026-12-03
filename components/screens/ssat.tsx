"use client";
// AREA 2 · SSAT (10–14 + new) and All done (40–41 + new).
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowSquareOut, Calculator, CalendarCheck, Check, CheckCircle, ClipboardText, Compass, Confetti, Copy, DownloadSimple, Exam, Eye,
  Headset, Hourglass, Laptop, LockSimple, Phone, Receipt, ShareNetwork, Timer, Trophy, Warning, Webcam, WhatsappLogo, WifiHigh,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, DAY, HOUR, MIN, fmt, toast } from "@/lib/model";
import { SSAT_BANDS, SSAT_MIN, SSAT_QUESTIONS, SSAT_SECTIONS, bookRetake, endOfDayIST, retakeOpens, ssatBand, ssatExpired, ssatTimeUp, submitSsat } from "@/lib/slices/ssat";
import { LATER_STEPS } from "@/lib/slices/done";
import { infoSlot } from "@/lib/slices/info";
import { Avatar, Btn, Card, Field, IllusCard, Intro, Notice, Tag } from "@/components/ui";
import { Countdown, CtaBar, copyText, talkToCounsellor } from "@/components/portal";

const TITLE = "Scholarship & Aptitude Test (SSAT)";
const CHECKS = [
  "I have 70 uninterrupted minutes",
  "I'm on a laptop/desktop with a working webcam",
  "I'll take the test myself, without help",
];
const REASONS = ["Exams at school", "Health", "Technical issue", "Other"];

/** "Wed, 10 Dec 2026 · 11:59 PM IST" */
const deadline = (ms: number) => `${fmt.date(ms)} ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" }).format(ms)} · ${fmt.time(ms)} IST`;
/** "Wed, 10 Dec · 11:59 PM IST" */
const when = (ms: number) => `${fmt.date(ms)} · ${fmt.time(ms)} IST`;
/** "10 Dec" */
const dShort = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(ms);
const daysLeft = (ms: number) => { const d = Math.floor(ms / DAY); return d < 1 ? "less than a day left" : d === 1 ? "1 day left" : `${d} days left`; };
const goApp = (d: State) => { d.ui.dashView = "app"; };
const firstName = (s: State) => s.counsellor.name.split(" ")[0];
/** Next day, 11:00 AM IST (first counsellor call slot). */
const tomorrow11 = (now: number) => endOfDayIST(now) + MIN + 11 * HOUR;
const bookCall = (d: State) => { d.ssat.callAt = tomorrow11(d.now); toast(d, `Call booked for ${when(d.ssat.callAt)}`); };

type Phase = "ready" | "expired" | "progress" | "submitted" | "pending" | "pass" | "fail";
function phaseOf(s: State): Phase {
  const t = s.ssat;
  if (t.status === "below_cutoff") return "fail";
  if (t.status === "submitted") return t.result === "pending" ? "pending" : t.result === "shown" ? "pass" : "submitted";
  if (t.status === "in_progress") return ssatTimeUp(s) ? "pending" : "progress";
  return ssatExpired(s) ? "expired" : "ready";
}
const STATUS: Record<Phase, [string, "green" | "amber" | "red" | "gray" | "blue" | "dark"]> = {
  ready: ["Not started", "gray"],
  expired: ["Action needed", "amber"],
  progress: ["In progress", "blue"],
  submitted: ["Submitted", "green"],
  pending: ["Result pending", "blue"],
  pass: ["Qualified", "green"],
  fail: ["Not qualified", "gray"],
};

// ================================================================ SSAT

export function SsatScreen() {
  const { s, update } = useStore();
  const t = s.ssat;
  const phase = phaseOf(s);

  // The 7-day window starts when the step unlocks (fallback if nothing set it yet).
  useEffect(() => {
    if (t.windowEnd == null && t.status === "not_started") update((d) => { d.ssat.windowEnd = d.ssat.windowEnd ?? endOfDayIST(d.now + 7 * DAY); });
  }, [t.windowEnd, t.status, update]);

  const sub: Record<Phase, string> = {
    ready: "A 70-minute online test. Your score decides whether you move ahead, and how much scholarship you can get.",
    expired: "You didn't take the test before your window closed.",
    progress: "Your test is open in another tab. The timer keeps running even if you close it.",
    submitted: "Your test is in, and your application form is now open.",
    pending: "Thanks for taking the test. We're evaluating it now.",
    pass: "Your result is in.",
    fail: "Your result is in.",
  };
  const [label, tone] = STATUS[phase];
  return (
    <>
      <Intro title={TITLE} sub={sub[phase]} status={label} tone={tone} />
      {phase === "ready" && <Ready />}
      {phase === "expired" && <Expired />}
      {phase === "progress" && <InProgress />}
      {phase === "submitted" && <Submitted />}
      {phase === "pending" && <Pending />}
      {phase === "pass" && <Passed />}
      {phase === "fail" && <Failed />}
      <SsatDialog />
    </>
  );
}

/** The PDF's details card (Test · Duration · Window · Status) with an absolute deadline instead of “within 7 days of applying”. */
function Details({ status, children }: { status: string; children?: React.ReactNode }) {
  const { s } = useStore();
  const t = s.ssat;
  const timeUp = ssatTimeUp(s);
  const open = (t.status === "not_started" || t.status === "in_progress") && !timeUp;
  const submittedAt = t.submittedAt ?? (timeUp && t.startedAt != null ? t.startedAt + SSAT_MIN * MIN : null);
  return (
    <section className="card">
      <dl className="ss-kv">
        <dt>Test</dt><dd>{TITLE}</dd>
        <dt>Duration</dt><dd>70 minutes, one sitting · {SSAT_QUESTIONS} questions</dd>
        {open && t.windowEnd != null && (
          <>
            <dt>Window</dt>
            <dd>
              {t.windowStart != null && s.now < t.windowStart ? `Opens ${deadline(t.windowStart)} · ` : ""}
              {s.now > t.windowEnd ? "Closed " : "Take it by "}{deadline(t.windowEnd)}
              {t.reopened && <span className="ss-kv-sub">Reopened once by the admissions team</span>}
            </dd>
          </>
        )}
        {!open && submittedAt != null && (<><dt>Submitted</dt><dd>{when(submittedAt)}{timeUp && <span className="ss-kv-sub">Submitted automatically when time ran out</span>}</dd></>)}
        <dt>Status</dt><dd>{status}</dd>
      </dl>
      {children}
    </section>
  );
}

function Ready() {
  const { s, update } = useStore();
  const t = s.ssat;
  const end = t.windowEnd ?? endOfDayIST(s.now + 7 * DAY);
  const left = end - s.now;
  const notYet = t.windowStart != null && s.now < t.windowStart;
  const start = () => update((d) => { d.ssat.dialog = "confirm"; d.ssat.checks = CHECKS.map(() => false); });
  const ctaSub = notYet ? `Retake opens ${dShort(t.windowStart!)}` : `70 min · Take by ${dShort(end)}`;
  return (
    <>
      {t.reopened && !notYet && <Notice tone="green" title="Your SSAT window was reopened">This is a one-time extension. Take the test by {deadline(end)} — it can&apos;t be extended again.</Notice>}
      {t.retake === "used" && <Notice tone="blue" title="This is your retake">Your best score counts. {notYet ? `Your new window opens ${deadline(t.windowStart!)}.` : ""}</Notice>}
      {!notYet && !t.reopened && left < 48 * HOUR && (
        <Notice tone="amber" title={left < DAY ? "Less than a day left to take your SSAT" : "Less than 2 days left to take your SSAT"}>Take it by {deadline(end)}. We&apos;ve also sent you a reminder on WhatsApp.</Notice>
      )}
      <div className="ss-mobile-only" hidden={!notYet && !t.reopened && left < 48 * HOUR}>
        <Notice tone="blue" title="Take the SSAT on a laptop or desktop">It needs a webcam and a full-size screen. Read everything here, then start the test from a computer.</Notice>
      </div>

      <section className="hero ss-hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><Exam size={24} /></span>
          <div>
            <div className="when">{notYet ? `Retake opens ${fmt.longDate(t.windowStart!)}` : `Take it by ${fmt.longDate(end)}`}</div>
            <div style={{ opacity: 0.9 }}>{notYet ? `Then take it by ${deadline(end)}` : `11:59 PM IST · ${daysLeft(left)} · 70 minutes, one sitting`}</div>
          </div>
        </div>
        <div>
          <div className="lbl">{notYet ? "Opens in" : "Time left to take the test"}</div>
          <div className="big"><Countdown to={notYet ? t.windowStart! : end} /></div>
        </div>
        <div className="row">
          <Btn kind="light" disabled={notYet} onClick={start}><Exam size={16} /> Start test</Btn>
          <Btn kind="outline-w" onClick={() => update((d) => { d.ssat.sysCheck = true; })}><Webcam size={16} /> Check your system</Btn>
        </div>
        <div className="note"><b>Note:</b> The timer starts as soon as the test opens and can&apos;t be paused. {t.retake === "used" ? "This retake is your last attempt" : "You get one attempt"} — if something goes wrong technically, contact us within 24 hours.</div>
      </section>

      {t.sysCheck && <SystemCheck />}
      {t.practice && <Practice />}
      <Details status={notYet ? "Retake booked" : "Not started"} />
      <Format />
      <Rules />

      <CtaBar title={TITLE} sub={ctaSub}>
        <Btn disabled={notYet} onClick={start}>Start test</Btn>
      </CtaBar>
    </>
  );
}

function SystemCheck() {
  const rows: [React.ReactNode, string, string, boolean][] = [
    [<Webcam key="c" size={18} />, "Camera", "HD webcam detected", true],
    [<Headset key="m" size={18} />, "Microphone", "Working", true],
    [<Laptop key="b" size={18} />, "Browser", "Chrome 131 · supported", true],
    [<WifiHigh key="w" size={18} />, "Connection", "3.2 Mbps · fine. Home Wi-Fi or wired is steadier than mobile data.", false],
  ];
  return (
    <Card eyebrow="System check" title="Your system is ready for the SSAT" sub={`Checked just now on this device.`}>
      <div className="ss-next">
        {rows.map(([ic, k, v, ok]) => (
          <div key={k} className="ss-next-row">
            <span className="ico">{ic}</span>
            <div><b>{k}</b><span>{v}</span></div>
            {ok ? <Tag tone="green"><Check size={12} weight="bold" /> OK</Tag> : <Tag tone="amber">Tip</Tag>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Practice() {
  const { s, update } = useStore();
  const p = s.ssat.practiceScore;
  const at = s.ssat.practiceAt;
  const openP = () => update((d) => { d.ssat.dialog = "practice"; });
  return (
    <Card eyebrow="Practice" title="Try a 20-minute practice test" sub="Same format as the SSAT. It doesn't count, and you can take it as often as you like.">
      {p != null && (
        <div className="ss-practice">
          <span className="ico"><Trophy size={20} /></span>
          <div>
            <b>Practice score {p}/50</b>
            <div className="small muted">Taken {at ? when(at) : "today"} · a guide only, it never counts</div>
          </div>
        </div>
      )}
      <div className="row">
        <Btn kind="secondary" onClick={openP}><ArrowSquareOut size={16} /> {p != null ? "Retake practice" : "Take practice test"}</Btn>
        {p != null && <Btn kind="ghost" onClick={() => update((d) => toast(d, "Opening your practice answers in a new tab…"))}><Eye size={16} /> Review answers</Btn>}
      </div>
    </Card>
  );
}

function Format() {
  return (
    <Card eyebrow="What's in it" title={`${SSAT_QUESTIONS} questions · 4 sections · 70 minutes`} sub="Multiple-choice questions on screen. Move freely between sections; the clock is shared.">
      <div className="ss-table" role="table" aria-label="SSAT sections">
        <div className="ss-tr ss-th" role="row"><span role="columnheader">Section</span><span role="columnheader">Questions</span><span role="columnheader">Suggested time</span></div>
        {SSAT_SECTIONS.map((x) => (
          <div key={x.name} className="ss-tr" role="row">
            <span role="cell"><b>{x.name}</b><small>{x.about}</small></span>
            <span role="cell" data-l="Questions">{x.q}</span>
            <span role="cell" data-l="Time">{x.min} min</span>
          </div>
        ))}
      </div>
      <div className="divider" />
      <div>
        <h4 className="ss-h4">Higher scores unlock up to 100% tuition scholarship</h4>
        <p className="small muted" style={{ marginTop: 2 }}>Scored out of 100. The final amount is confirmed with your admission decision.</p>
      </div>
      <div className="ss-bands">
        {SSAT_BANDS.map((b, i) => (
          <div key={b.min} className="ss-band">
            <b>{i === 0 ? `${b.min}+` : `${b.min}–${SSAT_BANDS[i - 1].min - 1}`}</b>
            <span>{b.label}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Rules() {
  const rows: [React.ReactNode, string, string][] = [
    [<Timer key="t" size={20} />, "One sitting, no pause", "70 minutes in one go. Closing the tab doesn't stop the timer — reopen it to carry on."],
    [<Webcam key="w" size={20} />, "Webcam on; the test is proctored", "Camera and microphone stay on, and switching tabs is flagged."],
    [<Laptop key="l" size={20} />, "Laptop or desktop", "Chrome recommended, with a stable connection. Phones and tablets aren't supported."],
    [<Calculator key="c" size={20} />, "On-screen calculator only", "Keep a pen and paper for rough work. No phones, notes or physical calculators."],
    [<CalendarCheck key="r" size={20} />, "Results within 48 hours", "We'll tell you on WhatsApp and email the moment your result is out."],
  ];
  return (
    <Card eyebrow="Before you start" title="Rules">
      <div className="ss-rules">
        {rows.map(([ic, b, p]) => (
          <div key={b} className="ss-rule"><span className="ico">{ic}</span><div><b>{b}</b><p>{p}</p></div></div>
        ))}
      </div>
    </Card>
  );
}

function Expired() {
  const { s, update } = useStore();
  const t = s.ssat;
  const first = firstName(s);
  const again = !!t.reopened;
  const req = () => update((d) => { d.ssat.dialog = "request"; });
  return (
    <>
      <IllusCard
        name="broken-link"
        title={again ? "Your extended SSAT window has also closed" : "Your SSAT window has closed"}
        sub={again
          ? `The one-time extension ended on ${deadline(t.windowEnd!)}. ${first}, your counsellor, can talk you through the next intake.`
          : `You didn't take the test by ${dShort(t.windowEnd!)}. You can ask for a new window. Most requests are approved within a day.`}
      >
        {t.request && <Notice tone="green" title="Request sent">We&apos;ll reply on WhatsApp and email within 24 hours. Reason: {t.request.reason.toLowerCase()}.</Notice>}
        <div className="row">
          {!again && !t.request && <Btn onClick={req}>Request a new window</Btn>}
          <Btn kind={again || t.request ? "primary" : "secondary"} onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>
        </div>
      </IllusCard>
      <Details status="Not taken · window closed" />
      <CtaBar title={TITLE} sub={t.request ? `New window requested · ${when(t.request.at)}` : `Window closed ${dShort(t.windowEnd!)}`}>
        {!again && !t.request ? <Btn onClick={req}>Request a new window</Btn> : <Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to your counsellor</Btn>}
      </CtaBar>
    </>
  );
}

function InProgress() {
  const { s, update } = useStore();
  const t = s.ssat;
  const started = t.startedAt ?? s.now;
  const ends = started + SSAT_MIN * MIN;
  const answered = t.answered ?? 0;
  const resume = () => update((d) => { d.ssat.dialog = "open"; });
  return (
    <>
      <Notice tone="blue" title={`Your test is in progress · ${Math.max(0, Math.ceil((ends - s.now) / MIN))} min left`}>Answers save after every question. If the timer runs out, the test is submitted automatically.</Notice>
      <section className="hero ss-hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><Hourglass size={24} /></span>
          <div>
            <div className="when">Pick up where you left off</div>
            <div style={{ opacity: 0.9 }}>Started {fmt.time(started)} IST · ends automatically at {fmt.time(ends)} IST</div>
          </div>
        </div>
        <div className="grid2" style={{ gap: 12 }}>
          <div><div className="lbl">Time left</div><div className="big"><Countdown to={ends} /></div></div>
          <div><div className="lbl">Answered</div><div className="big">{answered}<span className="ss-of">/{SSAT_QUESTIONS}</span></div></div>
        </div>
        <div className="row"><Btn kind="light" onClick={resume}><ArrowSquareOut size={16} /> Return to test</Btn></div>
      </section>
      <Details status="In progress" />
      <CtaBar title={TITLE} sub={<>In progress · <Countdown to={ends} /> left</>}>
        <Btn onClick={resume}>Return to test</Btn>
      </CtaBar>
    </>
  );
}

function NextSteps({ blocked, open }: { blocked?: boolean; open?: boolean }) {
  const rows = [
    { t: "Application form", d: "Class 10/11/12 marks + marksheets, up to 5 achievements, one 2-minute video", i: <ClipboardText size={18} /> },
    { t: "Application fee", d: "₹1,000, paid online after you submit the form", i: <Receipt size={18} /> },
  ];
  const title = blocked ? "Remaining steps" : open ? "What's next" : "While you wait";
  const sub = blocked ? "These steps need a qualifying SSAT score, so they aren't available."
    : open ? "Keep your marksheets ready as PDF or photos (under 5 MB). Your progress saves as you go."
    : "Here's what the application asks for. Keep your marksheets ready as PDF or photos (under 5 MB).";
  return (
    <Card title={title} sub={sub}>
      <div className="ss-next">
        {rows.map((r, i) => (
          <div key={r.t} className={`ss-next-row${blocked ? " blocked" : ""}`}>
            <span className="ico">{r.i}</span>
            <div><b>{r.t}</b><span>{r.d}</span></div>
            {open && i === 0 ? <Tag tone="green">Open now</Tag>
              : open ? <Tag tone="gray">After the form</Tag>
              : <Tag tone="gray"><LockSimple size={12} /> {blocked ? "Not available" : "Locked"}</Tag>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Submitted() {
  const { s, update } = useStore();
  const t = s.ssat;
  return (
    <>
      <section className="card tint">
        <div className="ss-done">
          <span className="ss-done-ic"><CheckCircle size={28} weight="fill" /></span>
          <div>
            <h3>Test submitted. Thanks!</h3>
            <p className="sub">Submitted {t.submittedAt ? when(t.submittedAt) : ""}. A confirmation went to {s.student.email}. Your scholarship band will be shared with your application decision.</p>
          </div>
        </div>
        <div className="row"><Btn onClick={() => update(goApp)}>Start application <ArrowRight size={16} /></Btn></div>
      </section>
      <Details status="Submitted" />
      <NextSteps open />
      <CtaBar title={TITLE} sub="Submitted · application unlocked">
        <Btn onClick={() => update(goApp)}>Start application</Btn>
      </CtaBar>
    </>
  );
}

function Pending() {
  const { s } = useStore();
  const t = s.ssat;
  const timeUp = t.status === "in_progress";
  const sub = timeUp ? (t.startedAt ?? s.now) + SSAT_MIN * MIN : t.submittedAt ?? s.now;
  const by = t.resultAt ?? sub + 48 * HOUR;
  const late = s.now > by;
  return (
    <>
      {timeUp && <Notice tone="blue" title="Time ran out, so your answers were submitted automatically">All {t.answered ?? 0} answers you gave were saved. Nothing else to do.</Notice>}
      {late
        ? <Notice tone="amber" title="Taking longer than usual">We&apos;ll update you by tomorrow. Questions? Call us on {s.counsellor.phone}.</Notice>
        : null}
      <IllusCard name="clock" title="We're evaluating your test" sub={`Your next step opens as soon as your result is in. Results usually come within 48 hours (by ${when(by)}). We'll notify you on WhatsApp and email.`}>
        <div className="small muted">Submitted {when(sub)}</div>
      </IllusCard>
      <Details status="Result pending" />
      <NextSteps />
      <CtaBar title={TITLE} sub={late ? "Result pending · taking longer than usual" : `Result by ${fmt.date(by)}`} />
    </>
  );
}

function ScoreBar({ score, cutoff }: { score: number; cutoff: number }) {
  return (
    <div className="ss-score" role="img" aria-label={`Score ${score} out of 100; qualifying score ${cutoff}`}>
      <div className="ss-track"><i style={{ width: `${score}%` }} /><em style={{ left: `${cutoff}%` }} /></div>
      <div className="ss-scale"><span>0</span><span style={{ left: `${cutoff}%` }}>Qualifying {cutoff}</span><span>100</span></div>
    </div>
  );
}

function Passed() {
  const { s, update } = useStore();
  const t = s.ssat;
  const band = ssatBand(t.score);
  return (
    <>
      <section className="hero ss-hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic ad-pop"><Trophy size={24} /></span>
          <div>
            <div className="when">You&apos;ve qualified!</div>
            <div style={{ opacity: 0.9 }}>Your application is now unlocked.</div>
          </div>
        </div>
        <div className="grid2" style={{ gap: 12 }}>
          <div><div className="lbl">Your score</div><div className="big">{t.score}<span className="ss-of">/100</span></div><div style={{ opacity: 0.85 }}>Top 15% of applicants</div></div>
          <div><div className="lbl">Scholarship band</div><div className="ss-band-hero">{band?.label}</div><div style={{ opacity: 0.85 }}>Final amount confirmed at decision</div></div>
        </div>
        <div className="row"><Btn kind="light" onClick={() => update(goApp)}>Start application <ArrowRight size={16} /></Btn></div>
      </section>
      <Details status={`Qualified · ${t.score}/100`}>
        <ScoreBar score={t.score ?? 0} cutoff={t.cutoff} />
      </Details>
      <NextSteps open />
      <CtaBar title={TITLE} sub={`Qualified · ${band?.label ?? ""}`}>
        <Btn onClick={() => update(goApp)}>Start application</Btn>
      </CtaBar>
    </>
  );
}

function CounsellorCard({ title, secondary }: { title?: string; secondary?: boolean }) {
  const { s, update } = useStore();
  const t = s.ssat;
  const c = s.counsellor;
  const book = () => update(bookCall);
  return (
    <section className="card">
      <div className="ad-coun">
        <Avatar src={c.photo} size={48} />
        <div className="ad-txt">
          <b>{title ?? `Talk it through with ${c.name}`}</b>
          <span>Your admissions counsellor · Mon–Sat, 10 AM – 7 PM IST. Parents are welcome to join.</span>
        </div>
      </div>
      {t.callAt && <Notice tone="green" title={`15-min call booked · ${when(t.callAt)}`}>{firstName(s)} will call you on {s.student.phone}. Need another time? Reply to the WhatsApp confirmation.</Notice>}
      <div className="row">
        {!t.callAt && <Btn kind={secondary ? "secondary" : "primary"} onClick={book}><CalendarCheck size={16} /> Book a 15-min call</Btn>}
        <a className="btn secondary ss-a" href={`tel:${c.phone.replace(/\s/g, "")}`} onClick={(e) => { e.preventDefault(); update(talkToCounsellor); }}><Phone size={16} /> Call</a>
        <Btn kind="secondary" onClick={() => update((d) => toast(d, `Opening WhatsApp chat with ${firstName(d)}…`))}><WhatsappLogo size={16} /> WhatsApp</Btn>
      </div>
    </section>
  );
}

function Failed() {
  const { s, update } = useStore();
  const t = s.ssat;
  const nextOpen = retakeOpens(s);
  const retake = () => update((d) => { bookRetake(d); toast(d, `Retake booked · your window opens ${when(nextOpen)}`); });
  return (
    <>
      <section className="card">
        <div className="ss-done">
          <span className="ss-done-ic neutral"><Compass size={26} /></span>
          <div>
            <h3>You didn&apos;t reach the qualifying score this time</h3>
            <p className="sub">
              {t.retake === "used"
                ? "You've used your retake. Your counsellor can tell you about the next intake or other programmes."
                : t.retake === "available"
                ? "We know this is disappointing. Your score doesn't define you, and you have options: you can retake the test once, and your counsellor can help you prepare."
                : "We know this is disappointing. Your score doesn't define you, and you have options. Your counsellor can walk you through them, including whether you can retake the test."}
            </p>
          </div>
        </div>
      </section>
      {t.retake === "available" && (
        <section className="card tint">
          <div>
            <h3>You can retake the SSAT once</h3>
            <p className="sub">Your best score counts. Wait at least 7 days between attempts — your retake window opens {when(nextOpen)}, and you then have 7 days to take it.</p>
          </div>
          <div className="row"><Btn onClick={retake}>Book a retake</Btn></div>
        </section>
      )}
      <CounsellorCard secondary={t.retake === "available"} />
      {t.retake !== "used" && (
        <Card title="Other ways forward" sub="Applications for the next BBA intake open in April 2027. You can take the SSAT again then.">
          <div className="row"><Btn kind="secondary" onClick={() => update((d) => toast(d, "We'll email you when applications for the next intake open"))}>Notify me when it opens</Btn></div>
        </Card>
      )}
      <NextSteps blocked />
      <CtaBar title={TITLE} sub={t.retake === "available" ? "Not qualified · one retake available" : t.callAt ? `Call booked · ${when(t.callAt)}` : "Not qualified"}>
        {t.retake === "available" ? <Btn onClick={retake}>Book a retake</Btn>
          : !t.callAt ? <Btn onClick={() => update(bookCall)}>Book a 15-min call</Btn>
          : <Btn onClick={() => update((d) => toast(d, "Calendar invite downloaded"))}><CalendarCheck size={16} /> Add to calendar</Btn>}
      </CtaBar>
    </>
  );
}

// ================================================================ dialogs (bottom sheets on mobile)

function Sheet({ title, children, onClose, spin }: { title: string; children: React.ReactNode; onClose: () => void; spin?: boolean }) {
  return (
    <div className="scrim ss-scrim" onClick={onClose}>
      <div className="modal ss-modal" role="dialog" aria-modal aria-labelledby="ss-dlg-t" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
          {spin && <span className="ss-spin" aria-hidden />}
          <h3 id="ss-dlg-t" style={{ fontSize: 18 }}>{title}</h3>
        </div>
        {children}
      </div>
    </div>
  );
}

function RequestForm({ onClose }: { onClose: () => void }) {
  const { update } = useStore();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | false>(false);
  const [noteErr, setNoteErr] = useState(false);
  const send = () => {
    if (!reason) { setErr("Choose a reason"); return; }
    if (reason === "Other" && note.trim().length < 5) { setNoteErr(true); return; }
    update((d) => { d.ssat.request = { reason, note: note.trim(), at: d.now }; d.ssat.dialog = null; toast(d, "Request sent. We'll reply on WhatsApp and email within 24 hours."); });
  };
  return (
    <Sheet title="Request a new SSAT window" onClose={onClose}>
      <p className="muted" style={{ fontSize: 14 }}>Tell us what happened. Most requests are approved within a day, and a new window is usually 48 hours.</p>
      <Field label="Reason" req err={err}>
        <select value={reason} autoFocus onChange={(e) => { setReason(e.target.value); setErr(false); }} aria-invalid={!!err}>
          <option value="">Choose a reason</option>
          {REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </Field>
      <Field label={reason === "Other" ? "Note" : "Note (optional)"} req={reason === "Other"} err={noteErr && "Tell us a little more (at least 5 characters)"} help="e.g. dates you're available">
        <textarea rows={3} value={note} maxLength={300} onChange={(e) => { setNote(e.target.value); setNoteErr(false); }} />
      </Field>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
        <Btn onClick={send}>Send request</Btn>
      </div>
    </Sheet>
  );
}

function SsatDialog() {
  const { s, update } = useStore();
  const t = s.ssat;
  const close = () => update((d) => { d.ssat.dialog = null; });
  useEffect(() => {
    if (!t.dialog) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") update((d) => { d.ssat.dialog = null; }); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [t.dialog, update]);
  if (!t.dialog) return null;

  if (t.dialog === "request") return <RequestForm onClose={close} />;

  if (t.dialog === "confirm") {
    const checks = t.checks ?? CHECKS.map(() => false);
    const all = CHECKS.every((_, i) => checks[i]);
    return (
      <Sheet title="Ready to start?" onClose={close}>
        <div className="ss-checks">
          {CHECKS.map((c, i) => (
            <label key={c} className="check">
              <input type="checkbox" checked={!!checks[i]} autoFocus={i === 0} onChange={(e) => update((d) => { const a = d.ssat.checks ?? CHECKS.map(() => false); a[i] = e.target.checked; d.ssat.checks = a; })} />
              <span>{c}</span>
            </label>
          ))}
        </div>
        <p className="small muted">The timer starts as soon as the test opens and can&apos;t be paused.</p>
        <div className="ss-mobile-only"><Notice tone="amber" title="You're on a phone">Phones aren&apos;t supported for the SSAT. Please start from a laptop or desktop.</Notice></div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Btn kind="ghost" onClick={close}>Not yet</Btn>
          <Btn disabled={!all} onClick={() => update((d) => { d.ssat.status = "in_progress"; d.ssat.startedAt = d.now; d.ssat.answered = 0; d.ssat.dialog = "open"; })}>
            <Exam size={16} /> Start now
          </Btn>
        </div>
      </Sheet>
    );
  }

  const practice = t.dialog === "practice";
  const link = `https://assess.scaler.com/ssat/${s.student.appId}${practice ? "/practice" : ""}`;
  return (
    <Sheet title={practice ? "Opening the practice test in a new tab…" : "Opening the SSAT in a new tab…"} onClose={close} spin>
      <p className="muted" style={{ fontSize: 14 }}>
        {practice ? "20 minutes · doesn't count. Close the tab any time to come back here." : "Allow camera and microphone when asked. Keep this dashboard open — it updates as soon as you submit."}
      </p>
      <div className="ss-link">
        <span>{link}</span>
        <button className="copy-btn" aria-label="Copy test link" onClick={() => copyText(link).then((ok) => update((d) => toast(d, ok ? "Link copied" : "Couldn't copy. Select the link instead.", ok ? "ok" : "err")))}><Copy size={16} /></button>
      </div>
      <p className="small muted">Nothing opened? Allow pop-ups for this site, or paste the link into a new tab.</p>
      <div className="ss-proto">
        <span className="ss-proto-lbl">Prototype · simulate the outcome</span>
        {practice ? (
          <div className="row">
            <Btn sm onClick={() => update((d) => { d.ssat.practiceScore = 34; d.ssat.practiceAt = d.now; d.ssat.dialog = null; toast(d, "Practice test done · 34/50"); })}>Finish practice (34/50)</Btn>
          </div>
        ) : (
          <div className="row">
            <Btn sm onClick={() => update((d) => { submitSsat(d, "none"); d.ui.dashView = "ssat"; toast(d, "SSAT submitted. Your application is now unlocked."); })}>Submit · no cutoff</Btn>
            <Btn sm kind="secondary" onClick={() => update((d) => { submitSsat(d, "pending"); toast(d, "SSAT submitted. Result within 48 hours."); })}>Submit · result pending</Btn>
            <Btn sm kind="secondary" onClick={() => update((d) => { submitSsat(d, "pass"); d.ui.dashView = "ssat"; toast(d, "SSAT cleared. Your application is now unlocked."); })}>Submit · qualified (82)</Btn>
            <Btn sm kind="danger" onClick={() => update((d) => { submitSsat(d, "fail"); toast(d, "SSAT submitted"); })}>Submit · below cutoff</Btn>
          </div>
        )}
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <Btn kind="ghost" onClick={() => update((d) => { d.ssat.dialog = null; if (!practice && d.ssat.status === "in_progress") d.ssat.answered = Math.max(d.ssat.answered ?? 0, 12); })}>
          {practice ? "Close" : "Back to dashboard"}
        </Btn>
      </div>
    </Sheet>
  );
}

// ================================================================ All done (40, 41, m04)

export function AllDoneScreen() {
  const { s, update } = useStore();
  const later = s.done.later;
  const disc = s.fee.coupon?.status === "applied" ? s.fee.coupon.discount : 0;
  const paid = s.fee.paidAmount ?? Math.max(0, s.fee.amount - disc);
  const receipt = s.fee.receipt ?? "SSB-RCPT-26-48213";
  const slot = infoSlot(s, s.info.booked?.slotId);
  const attendedAt = s.info.attendedAt ?? slot?.start ?? null;
  const t = s.ssat;
  const band = t.result === "shown" ? ssatBand(t.score) : null;
  const subAt = s.app.submittedAt ?? s.now;
  const paidAt = s.fee.paidAt ?? subAt;
  const first = firstName(s);
  const dl = (what: string) => update((d) => toast(d, `Downloading ${what}…`));
  const toReview = () => update((d) => { d.ui.section = "review"; });
  const share = () => {
    const text = `I've completed my SSB BBA application. Application ID ${s.student.appId}.`;
    copyText(text).then((ok) => update((d) => toast(d, ok ? "Message copied — paste it into WhatsApp" : text)));
  };

  type Row = { t: string; d: React.ReactNode; state: "done" | "on" | "later" };
  const rows: Row[] = [
    { t: "Info session", d: `Attended ${attendedAt ? dShort(attendedAt) : ""}${slot ? ` · with ${slot.host.name}` : ""}`, state: "done" },
    { t: "SSAT", d: band && t.score != null ? <>Qualified {t.resultAt ? dShort(t.resultAt) : ""} · {t.score}/100 · <span className="ss-g">{band.label}</span></> : `Submitted ${t.submittedAt ? dShort(t.submittedAt) : ""}`, state: "done" },
    { t: "Application", d: `Submitted ${dShort(subAt)} · academic details, extracurriculars, video essay`, state: "done" },
    { t: "Fee", d: `Paid ${fmt.money(paid)} on ${dShort(paidAt)}${disc ? ` · coupon ${s.fee.coupon.code} applied` : ""}`, state: "done" },
    { t: "Application review", d: `Usually 7–10 days · expect an update by ${dShort(subAt + 10 * DAY)}`, state: "on" },
    ...(later ? [] : [{ t: "Decision", d: "Admission decision and scholarship, by email and on this dashboard", state: "later" as const }]),
  ];

  return (
    <>
      <Intro title="You're all set" sub="You've finished every step that needs you for now. We'll be in touch about what comes next." status={later ? "Under review" : "Completed"} tone={later ? "blue" : "green"} />

      <section className="hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic ad-pop"><Confetti size={26} /></span>
          <div>
            <div className="when">Application complete, {s.student.first}</div>
            <div style={{ opacity: 0.9 }}>All 4 steps done · submitted {when(subAt)}</div>
          </div>
        </div>
        <div className="grid2" style={{ gap: 12 }}>
          <div><div className="lbl">Application ID</div>{s.student.appId}</div>
          <div><div className="lbl">Programme</div>{s.student.program} · {s.student.school}</div>
        </div>
        <div className="row">
          <Link className="btn light ss-a" href="/application" onClick={toReview}><Eye size={16} /> View submitted application</Link>
          <Btn kind="outline-w" onClick={share}><ShareNetwork size={16} /> Share with a parent</Btn>
        </div>
        <div className="note">A confirmation and your receipt were sent to {s.student.email}.</div>
      </section>

      <Card title="Where things stand" sub="Our admissions team will review your application and reach out about the next steps.">
        <ol className="ad-tl">
          {rows.map((x) => (
            <li key={x.t} className={x.state}>
              <span className="ad-n">{x.state === "done" ? <Check size={16} weight="bold" /> : x.state === "on" ? <Hourglass size={16} /> : <LockSimple size={14} />}</span>
              <div>
                <b>{x.t}{x.state === "on" && <Tag tone="blue">Now</Tag>}</b>
                <p>{x.d}</p>
              </div>
            </li>
          ))}
        </ol>
        {later && (
          <>
            <div className="ad-div"><span>Coming later</span></div>
            <ol className="ad-tl">
              {LATER_STEPS.map((x) => (
                <li key={x.id} className="later">
                  <span className="ad-n"><LockSimple size={14} /></span>
                  <div><b>{x.title}</b><p>{x.about} · {x.when}{x.id === "decision" ? "" : ". We'll invite you"}.</p></div>
                </li>
              ))}
            </ol>
          </>
        )}
      </Card>

      <Card title="Your documents">
        <div className="ss-next">
          <div className="ss-next-row">
            <span className="ico"><Receipt size={18} /></span>
            <div>
              <b>Payment receipt · {fmt.money(paid)}</b>
              <span>Receipt {receipt} · {when(paidAt)}{disc ? ` · ${fmt.money(s.fee.amount)} − ${fmt.money(disc)} coupon (${s.fee.coupon.code})` : ""}</span>
            </div>
            <Btn kind="secondary" sm onClick={() => dl(`receipt ${receipt}.pdf`)}><DownloadSimple size={16} /> Download receipt (PDF)</Btn>
          </div>
          <div className="ss-next-row">
            <span className="ico"><ClipboardText size={18} /></span>
            <div><b>Your application</b><span>Submitted {when(subAt)} · view only</span></div>
            <div className="row" style={{ gap: 4 }}>
              <Link className="btn ghost sm ss-a" href="/application" onClick={toReview}><Eye size={16} /> View</Link>
              <Btn kind="ghost" sm onClick={() => dl("a copy of your application (PDF)")}><DownloadSimple size={16} /> Download a copy</Btn>
            </div>
          </div>
          <div className="ss-next-row">
            <span className="ico"><WhatsappLogo size={18} /></span>
            <div><b>Share with a parent</b><span>“I&apos;ve completed my SSB BBA application. Application ID {s.student.appId}.”</span></div>
            <Btn kind="ghost" sm onClick={share}><ShareNetwork size={16} /> Share</Btn>
          </div>
        </div>
      </Card>

      <section className="card">
        <div className="ad-coun">
          <Avatar src={s.counsellor.photo} size={48} />
          <div className="ad-txt"><b>Questions while you wait?</b><span>{s.counsellor.name}, your admissions counsellor · Mon–Sat, 10 AM – 7 PM IST</span></div>
          <Btn kind="secondary" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to {first}</Btn>
        </div>
      </section>

      <CtaBar title="You're all set" sub="We'll be in touch about what comes next" />
    </>
  );
}

