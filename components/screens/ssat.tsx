"use client";
// AREA 2 · Test / SSAT (v2: HireTest; v2.1: 7-day deadline, one paid extension, one attempt).
import React, { useEffect, useState } from "react";
import {
  ArrowClockwise, ArrowRight, ArrowSquareOut, Bank, CalendarX, Check, CheckCircle, CircleNotch, Compass, CreditCard, DownloadSimple, EnvelopeSimple,
  Exam, Headset, Hourglass, Laptop, LockSimple, Monitor, Phone, QrCode, Receipt, ShieldCheck, SpeakerSlash, Webcam, WifiHigh, X,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, fmt, toast } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import {
  SSAT_MIN, baseDeadline, closeExtension, extensionUntil, failExtension, istDay, markExtended, runPractice, ssatDeadline, ssatResult, ssatWindow, startExtension, startSsat, timeLeft,
} from "@/lib/slices/ssat";
import { Btn, Card, Intro, Notice } from "@/components/ui";
import { CtaBar } from "@/components/portal";
import { Ticket, TicketTimer } from "@/components/ticket";

const T = PROGRAM.test;
const EXT = T.extension;
const TITLE = `${T.full} (${T.name})`;
/** "Wed, 10 Dec · 11:59 PM IST" */
const when = (ms: number) => `${fmt.date(ms)} · ${fmt.time(ms)} IST`;
const goApp = (d: State) => { d.ui.dashView = null; };

/** Pick an icon for a "Before you start" line from its wording (content comes from PROGRAM). */
function iconFor(line: string) {
  const l = line.toLowerCase();
  if (l.includes("camera")) return <Webcam size={18} />;
  if (l.includes("screen")) return <Monitor size={18} />;
  if (l.includes("laptop") || l.includes("desktop")) return <Laptop size={18} />;
  if (l.includes("chrome") || l.includes("internet")) return <WifiHigh size={18} />;
  if (l.includes("quiet") || l.includes("room")) return <SpeakerSlash size={18} />;
  return <Check size={18} />;
}

const counsellorPopup = (d: State) => {
  d.ui.modal = { title: "Your counsellor will connect with you shortly", body: ["We've let your admissions counsellor know. Expect a call or WhatsApp message soon."] };
};

// ================================================================ Test step

export function SsatScreen() {
  const { s } = useStore();
  const st = s.ssat.status;
  const w = ssatWindow(s);
  const dl = ssatDeadline(s);
  const extended = !!s.ssat.ext;

  if (st === "not_started" && w === "expired") return <Expired />;
  if (st === "not_started" && w === "closed") return <Closed />;

  const head: Record<typeof st, [string, string, "green" | "blue" | "gray" | "amber"]> = {
    not_started: [
      dl
        ? `A ${SSAT_MIN}-minute online test. Take it by ${fmt.date(dl)}, ${fmt.time(dl)} IST${extended ? " (extended deadline)" : ""}.`
        : `A ${SSAT_MIN}-minute online test.`,
      w === "urgent" ? "Due soon" : "Not started",
      w === "urgent" ? "amber" : "gray",
    ],
    in_progress: ["Your test is open in another tab.", "In progress", "blue"],
    passed: ["You've qualified the test and moved ahead to your application.", "Qualified", "green"],
    failed: ["Your result is in.", "Not qualified", "gray"],
  };
  const [sub, label, tone] = head[st];
  return (
    <>
      <Intro title={TITLE} sub={sub} status={label} tone={tone} />
      {st === "not_started" && <Ready />}
      {st === "in_progress" && <InProgress />}
      {st === "passed" && <Passed />}
      {st === "failed" && <Failed />}
    </>
  );
}

/** Deadline value for the details card: date/time IST + time left + where it comes from. */
function DeadlineValue() {
  const { s } = useStore();
  const dl = ssatDeadline(s);
  if (!dl) return <>{T.window}</>;
  const w = ssatWindow(s);
  const ext = s.ssat.ext;
  const from = s.info.attendedAt;
  return (
    <>
      {when(dl)}
      <span className={`ss-kv-sub${w === "urgent" ? " amb" : ""}`}>{timeLeft(dl - s.now)}</span>
      <span className="ss-kv-note">
        {ext
          ? `Extended once on ${fmt.date(ext.paidAt)}. No further extensions.`
          : from ? `${T.deadlineDays} days from your info session on ${fmt.date(from)}` : T.window}
      </span>
    </>
  );
}

/** Duration · Deadline · Attempts · Status. */
function Details({ status, deadline, attempts }: { status: string; deadline?: boolean; attempts?: string }) {
  return (
    <section className="card">
      <dl className="ss-kv">
        <dt>Duration</dt><dd>{SSAT_MIN} minutes, one sitting</dd>
        {deadline && <><dt>Deadline</dt><dd><DeadlineValue /></dd></>}
        {attempts && <><dt>Attempts</dt><dd>{attempts}</dd></>}
        <dt>Status</dt><dd>{status}</dd>
      </dl>
    </section>
  );
}

const ONE_ATTEMPT = T.attempts === 1 ? "One attempt. Retakes aren't allowed." : `${T.attempts} attempts`;

function PracticeBanner() {
  const { s, update } = useStore();
  const t = s.ssat;
  const ran = t.practiceRuns > 0;
  return (
    <section className="ss-practice-banner">
      <span className="ico"><ShieldCheck size={22} /></span>
      <div>
        <b>{ran ? "Compatibility check done" : "Check your system first"}</b>
        <p>
          {ran
            ? `Last run ${t.practiceAt ? when(t.practiceAt) : "today"}. Run it again any time, as often as you like.`
            : "A short practice test that checks your camera, screen share and browser. Unlimited attempts; no score."}
        </p>
      </div>
      <Btn kind="secondary" onClick={() => update(runPractice)}><ArrowSquareOut size={16} /> {ran ? "Run again" : "Run practice test"}</Btn>
    </section>
  );
}

function BeforeYouStart() {
  return (
    <Card title="Before you start" sub="The test is proctored online. Set up before you begin.">
      <ul className="ss-before">
        {T.beforeYouStart.map((x) => (
          <li key={x}><span className="ico">{iconFor(x)}</span><span>{x}</span></li>
        ))}
      </ul>
    </Card>
  );
}

function Ready() {
  const { s, update } = useStore();
  const start = () => update(startSsat);
  const dl = ssatDeadline(s);
  const urgent = ssatWindow(s) === "urgent";
  const startBy = dl ? dl - SSAT_MIN * 60_000 : null;
  const tonight = dl ? istDay(dl) === istDay(s.now) : false;
  return (
    <>
      <div className="ss-mobile-only">
        <Notice tone="blue" title="Take the test on a laptop or desktop">The test needs a camera and screen sharing, which phones don&apos;t support.</Notice>
      </div>
      {urgent && dl && startBy && (
        <Notice tone="amber" title={`Less than 24 hours left · ${timeLeft(dl - s.now)}`}>
          Your test closes at {fmt.time(dl)} IST {tonight ? "tonight" : `on ${fmt.date(dl)}`}. Start by {fmt.time(startBy)} IST to get the full {SSAT_MIN} minutes.
        </Notice>
      )}
      <Ticket
        label="Your test"
        eyebrow={`${T.name} · online test`}
        status={dl ? (urgent ? "Due soon" : s.ssat.ext ? "Deadline extended" : "Not started") : "Not started"}
        title={dl ? <>{s.ssat.ext ? "Extended deadline: " : "Take it by "}{fmt.date(dl)}</> : `${SSAT_MIN}-minute online test`}
        sub={dl ? `${fmt.time(dl)} IST · ${SSAT_MIN} minutes, one sitting` : `${SSAT_MIN} minutes, one sitting`}
        actions={<Btn kind="light" onClick={start}><ArrowSquareOut size={16} /> Start test</Btn>}
        panel={dl ? { label: "Time left", body: <TicketTimer to={dl} now={s.now} label="Time left" />, caption: urgent && startBy ? <>Start by <b>{fmt.time(startBy)} IST</b> for the full {SSAT_MIN} min</> : <>Closes {fmt.date(dl)}, {fmt.time(dl)} IST</>, urgent } : undefined}
        foot={{ title: "One attempt, no retakes.", text: "The test opens in a new tab and the timer can't be paused once it starts." }}
      >
        <div className="tk-meta">{T.sections.map((x) => <span key={x}>{x}</span>)}</div>
      </Ticket>
      <PracticeBanner />
      <Details status="Not started" deadline attempts={ONE_ATTEMPT} />
      {s.ssat.ext && <ExtensionReceipt />}
      <BeforeYouStart />
      <CtaBar title={TITLE} sub={dl ? `${SSAT_MIN} min · due ${fmt.date(dl)}, ${fmt.time(dl)} IST` : `${SSAT_MIN} min`}>
        <Btn onClick={start}><ArrowSquareOut size={16} /> Start test</Btn>
      </CtaBar>
    </>
  );
}

function InProgress() {
  const { s, update } = useStore();
  const t = s.ssat;
  const reopen = () => update((d) => toast(d, "Opening your test in a new tab…"));
  return (
    <>
      <section className="hero ss-hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><Hourglass size={24} /></span>
          <div>
            <div className="when">Test in progress</div>
            <div style={{ opacity: 0.9 }}>Started {t.startedAt ? when(t.startedAt) : "just now"}. Finish and submit the test; this page updates on its own.</div>
          </div>
        </div>
        <div className="row"><Btn kind="light" onClick={reopen}><ArrowSquareOut size={16} /> Return to test</Btn></div>
      </section>
      <Details status="In progress" />
      <div className="ss-proto">
        <span className="ss-proto-lbl">Prototype · simulate the test result</span>
        <div className="row">
          <Btn sm onClick={() => update((d) => ssatResult(d, true))}>Qualified → moves to Application</Btn>
          <Btn sm kind="secondary" onClick={() => update((d) => ssatResult(d, false))}>Not qualified</Btn>
        </div>
      </div>
      <CtaBar title={TITLE} sub="Test in progress">
        <Btn onClick={reopen}><ArrowSquareOut size={16} /> Return to test</Btn>
      </CtaBar>
    </>
  );
}

function Passed() {
  const { s, update } = useStore();
  const t = s.ssat;
  return (
    <>
      <section className="card tint">
        <div className="ss-done">
          <span className="ss-done-ic"><CheckCircle size={28} weight="fill" /></span>
          <div>
            <h3>You&apos;ve qualified the test</h3>
            <p className="sub">{t.resultAt ? `Result received ${when(t.resultAt)}. ` : ""}Your application is now open.</p>
          </div>
        </div>
        <div className="row ss-done-act"><Btn onClick={() => update(goApp)}>Continue to application <ArrowRight size={16} /></Btn></div>
      </section>
      <Details status="Qualified" />
      <CtaBar title={TITLE} sub="Qualified · application open">
        <Btn onClick={() => update(goApp)}>Continue to application <ArrowRight size={16} /></Btn>
      </CtaBar>
    </>
  );
}

function Failed() {
  const { update } = useStore();
  const talk = () => update(counsellorPopup);
  return (
    <>
      <section className="card">
        <div className="ss-done">
          <span className="ss-done-ic neutral"><Compass size={26} /></span>
          <div>
            <h3>You didn&apos;t qualify this time</h3>
            <p className="sub">We know this is disappointing. The {T.name} can be taken only once, so a retake isn&apos;t possible. Your counsellor can walk you through what you can do next.</p>
          </div>
        </div>
        <div className="row ss-done-act"><Btn onClick={talk}><Headset size={16} /> Talk to counsellor</Btn></div>
      </section>
      <Details status="Not qualified" attempts="1 of 1 used · retakes aren't allowed" />
      <CtaBar title={TITLE} sub="Not qualified">
        <Btn onClick={talk}><Headset size={16} /> Talk to counsellor</Btn>
      </CtaBar>
    </>
  );
}

// ================================================================ Deadline passed → extend (v2.1)

/** Who the payment and receipt are for (same pattern as the fee step's "Payment details"). */
function PayerCard() {
  const { s } = useStore();
  const tel = s.counsellor.phone.replace(/\s/g, "");
  return (
    <Card title="Payment details" sub="The receipt is issued in this name.">
      <div className="kv fee-kv">
        <div><span>Name</span><b>{s.student.name}</b></div>
        <div><span>Email</span><b className="fee-break">{s.student.email}</b></div>
        <div><span>Phone</span><b>{s.student.phone}</b></div>
      </div>
      <div className="hint fee-receipt-note">
        <Receipt size={16} />
        <span>Your receipt will be emailed to <b>{s.student.email}</b> and sent on WhatsApp to <b>{s.student.phone}</b> right after payment. You can also download it from this step anytime.</span>
      </div>
      <span className="small muted">Details not right? Call us on <a href={`tel:${tel}`}>{s.counsellor.phone}</a> before you pay.</span>
    </Card>
  );
}

/** Shown on the test step once the extension is paid. */
function ExtensionReceipt() {
  const { s, update } = useStore();
  const e = s.ssat.ext!;
  return (
    <Card
      title="Deadline extension receipt"
      sub={`Emailed to ${s.student.email} and sent on WhatsApp to ${s.student.phone}.`}
      right={<Btn kind="secondary" sm onClick={() => update((d) => toast(d, "Receipt downloaded"))}><DownloadSimple size={16} /> Download receipt</Btn>}
    >
      <div className="kv fee-kv">
        <div><span>Amount paid</span><b>{fmt.money(e.amount)}</b></div>
        <div><span>Paid on</span><b>{fmt.dt(e.paidAt)} IST</b></div>
        <div><span>Transaction ID</span><b className="fee-mono">{e.ref}</b></div>
        <div><span>New deadline</span><b>{when(e.until)}</b></div>
      </div>
    </Card>
  );
}

const METHODS = [
  { id: "upi", icon: <QrCode size={18} />, title: "UPI", sub: "Google Pay, PhonePe, Paytm or any UPI app" },
  { id: "card", icon: <CreditCard size={18} />, title: "Debit or credit card", sub: "Visa, Mastercard, RuPay" },
  { id: "netbanking", icon: <Bank size={18} />, title: "Net banking", sub: "All major Indian banks" },
] as const;

function Opening() {
  return (
    <div className="fee-gw-scrim">
      <div className="fee-gw fee-opening" role="alertdialog" aria-live="assertive" aria-label="Opening secure payment">
        <CircleNotch size={32} className="fee-spin fee-ok-ic" />
        <b>Opening Razorpay…</b>
        <span>Don&apos;t close or refresh this page.</span>
      </div>
    </div>
  );
}

/** Simulated Razorpay checkout for the extension (same look as the fee step). */
function Gateway() {
  const { s, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<string>("upi");
  const finish = (fn: (d: State) => void) => {
    setBusy(true);
    setTimeout(() => { setBusy(false); update(fn); }, 1200);
  };
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") update((d) => { if (d.ssat.extPay === "gateway") closeExtension(d); }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, update]);
  return (
    <div className="fee-gw-scrim">
      <div className="fee-gw" role="dialog" aria-modal aria-label="Razorpay checkout">
        <div className="row between">
          <span className="row" style={{ gap: 8 }}><ShieldCheck size={18} className="fee-ok-ic" /><b>Razorpay · Secure checkout</b></span>
          <button className="m-close" aria-label="Close checkout" disabled={busy} onClick={() => update(closeExtension)}><X size={18} /></button>
        </div>
        <div className="fee-gw-amt">
          <span>{s.student.school} · {T.name} deadline extension ({EXT.days} days)</span>
          <b>{fmt.money(EXT.fee)}</b>
        </div>
        <div className="fee-gw-contact" aria-label="Contact details (prefilled)">
          <span><Phone size={14} /> {s.student.phone}</span>
          <span><EnvelopeSimple size={14} /> {s.student.email}</span>
        </div>
        <div className="fee-gw-opts" role="radiogroup" aria-label="Payment method">
          {METHODS.map((m) => (
            <label key={m.id} className={`fee-gw-opt${method === m.id ? " on" : ""}`}>
              <input type="radio" name="ss-gw-method" checked={method === m.id} disabled={busy} onChange={() => setMethod(m.id)} />
              <span className="fee-gw-ic">{m.icon}</span>
              <span><b>{m.title}</b><small>{m.sub}</small></span>
            </label>
          ))}
        </div>
        <Btn autoFocus disabled={busy} onClick={() => finish(markExtended)}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Processing…</> : <><LockSimple size={16} /> Pay {fmt.money(EXT.fee)}</>}
        </Btn>
        <div className="fee-gw-demo">
          <span>Prototype · simulate another outcome</span>
          <div className="row">
            <Btn kind="ghost" sm disabled={busy} onClick={() => finish(failExtension)}>Bank declines</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

function Expired() {
  const { s, update } = useStore();
  const t = s.ssat;
  const dl = ssatDeadline(s)!;
  const newDl = extensionUntil(s.now);
  const failed = t.extPay === "failed";
  const busy = t.extPay === "opening" || t.extPay === "gateway";

  // "Opening Razorpay…" → Razorpay checkout.
  useEffect(() => {
    if (t.extPay !== "opening") return;
    const id = setTimeout(() => update((d) => { if (d.ssat.extPay === "opening") d.ssat.extPay = "gateway"; }), 1400);
    return () => clearTimeout(id);
  }, [t.extPay, update]);

  const pay = () => update(startExtension);
  const talk = () => update(counsellorPopup);
  return (
    <>
      <Intro title={TITLE} sub={`Your test deadline has passed. You can extend it once, by ${EXT.days} days.`} status={failed ? "Payment failed" : "Deadline passed"} tone="amber" />

      {failed && (
        <Notice tone="amber" title="Payment didn't go through">
          If money was deducted, it&apos;ll be refunded to your account in 5–7 working days.{t.extRef ? ` Txn ID ${t.extRef}.` : ""} Your test is still locked.
        </Notice>
      )}

      <section className="card">
        <div className="ss-done">
          <span className="ss-done-ic amb"><CalendarX size={24} /></span>
          <div>
            <h3>Your test window has closed</h3>
            <p className="sub">
              The deadline was {when(dl)}, {T.deadlineDays} days after your info session. Extend it by {EXT.days} days for {fmt.money(EXT.fee)} and take the test any time before the new deadline.
            </p>
          </div>
        </div>
      </section>

      <Card title="Extend your deadline">
        <div className="kv fee-kv">
          <div><span>{EXT.label} · {EXT.days} days</span><b>{fmt.money(EXT.fee)}</b></div>
          <div><span>New deadline</span><b>{when(newDl)}</b></div>
          <div className="tot"><span>Total</span><b>{fmt.money(EXT.fee)}</b></div>
        </div>
        <span className="small muted">Inclusive of all taxes. Non-refundable. A deadline can be extended only once.</span>
        <div className="hint"><LockSimple size={16} /> UPI, cards, net banking and wallets · Secured by Razorpay</div>
      </Card>

      <PayerCard />

      <p className="small muted ss-aside">
        Not sure you can take it in the next {EXT.days} days? <button className="linkbtn ss-inline" onClick={talk}>Talk to your counsellor</button> before you pay.
      </p>

      <CtaBar title={`Extend by ${EXT.days} days`} sub={`${fmt.money(EXT.fee)} · new deadline ${fmt.date(newDl)}, ${fmt.time(newDl)} IST`}>
        <Btn onClick={pay} disabled={busy} aria-busy={busy}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Paying…</> : failed ? <><ArrowClockwise size={16} /> Try again · {fmt.money(EXT.fee)}</> : <>Pay {fmt.money(EXT.fee)} to extend</>}
        </Btn>
      </CtaBar>

      {t.extPay === "opening" && <Opening />}
      {t.extPay === "gateway" && <Gateway />}
    </>
  );
}

function Closed() {
  const { s, update } = useStore();
  const e = s.ssat.ext!;
  const base = baseDeadline(s);
  const talk = () => update(counsellorPopup);
  return (
    <>
      <Intro title={TITLE} sub="Your extended deadline has passed." status="Deadline passed" tone="gray" />
      <section className="card">
        <div className="ss-done">
          <span className="ss-done-ic neutral"><CalendarX size={24} /></span>
          <div>
            <h3>Your extended deadline has passed</h3>
            <p className="sub">
              It was {when(e.until)}. A deadline can be extended only once, so the test is now locked. Talk to your counsellor; they&apos;ll look at your case and tell you what&apos;s possible.
            </p>
          </div>
        </div>
        <div className="row ss-done-act"><Btn onClick={talk}><Headset size={16} /> Talk to your counsellor</Btn></div>
      </section>
      <section className="card">
        <dl className="ss-kv">
          <dt>Original deadline</dt><dd>{base ? when(base) : "—"}</dd>
          <dt>Extension</dt><dd>{fmt.money(e.amount)} paid {fmt.dt(e.paidAt)} IST<span className="ss-kv-note">Txn ID {e.ref}</span></dd>
          <dt>Extended deadline</dt><dd>{when(e.until)}</dd>
          <dt>Status</dt><dd>Locked · deadline passed</dd>
        </dl>
      </section>
      <CtaBar title={TITLE} sub="Extended deadline passed">
        <Btn onClick={talk}><Headset size={16} /> Talk to your counsellor</Btn>
      </CtaBar>
    </>
  );
}
