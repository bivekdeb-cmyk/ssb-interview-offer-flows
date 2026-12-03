"use client";
// AREA 3 · Application step on dashboard (20–22), fee (30–35 + new), page states (50–53).
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowClockwise, ArrowRight, Bank, CalendarBlank, Check, CheckCircle, CircleNotch, CreditCard, DownloadSimple, EnvelopeSimple,
  FileText, Headset, LockSimple, Phone, QrCode, SealPercent, ShareNetwork, ShieldCheck, Trophy, VideoCamera, WhatsappLogo, X, CloudCheck,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { fmt, DAY, HOUR, MIN, SECTIONS, sectionsDone, currentStep, STEP_TITLES, toast, modal, State, SectionId } from "@/lib/model";
import { APP_DEADLINE, COUPON_EXPIRED_ON, checkCoupon, markPaid, newRef, nextSection, payable } from "@/lib/slices/fee";
import { Avatar, Btn, Card, Illus, IllusCard, Intro, KV, Logo, Notice, Tag } from "@/components/ui";
import { CtaBar, Countdown, PortalFrame, copyText, talkToCounsellor } from "@/components/portal";

const ago = (ms: number) => {
  if (ms < MIN) return "just now";
  if (ms < HOUR) return `${Math.floor(ms / MIN)} min ago`;
  if (ms < DAY) { const h = Math.floor(ms / HOUR); return `${h} hour${h > 1 ? "s" : ""} ago`; }
  const d = Math.floor(ms / DAY); return `${d} day${d > 1 ? "s" : ""} ago`;
};

// =====================================================================
// Dashboard · Application step (20–22 + 22a/22b/22c)
// =====================================================================
const SECTION_INFO: Record<SectionId, { mins: number; desc: string }> = {
  academic: { mins: 10, desc: "Class 10–12 marks and marksheets" },
  extra: { mins: 10, desc: "Up to 5 achievements" },
  video: { mins: 5, desc: "One 2-minute answer" },
};

function lastSaved(s: State): number | null {
  const t = [s.academic.save?.at, s.extra.savedAt, s.video.submittedAt].filter((x): x is number => typeof x === "number");
  return t.length ? Math.max(...t) : null;
}

export function AppStepScreen() {
  const { s, update } = useStore();
  const router = useRouter();
  const n = sectionsDone(s);
  const allDone = n === 3;
  const started = SECTIONS.some((x) => s[x.id].status !== "not_started");
  const next = nextSection(s);
  const nextTitle = SECTIONS.find((x) => x.id === next)?.title;
  const minsLeft = SECTIONS.filter((x) => s[x.id].status !== "completed").reduce((a, x) => a + SECTION_INFO[x.id].mins, 0);
  const closed = s.now > APP_DEADLINE;
  const left = APP_DEADLINE - s.now;
  const near = !closed && left < 3 * DAY;
  const saved = lastSaved(s);
  const first = s.counsellor.name.split(" ")[0];
  const open = (id: SectionId | "review") => {
    update((d) => { d.ui.section = id; });
    router.push("/application");
  };
  const status = closed ? "Closed" : allDone ? "Ready to submit" : started ? "In progress" : "Not started";
  const tone = closed ? "gray" : allDone ? "green" : started ? "blue" : "gray";
  const deadline = `${fmt.date(APP_DEADLINE)} ${fmt.day(APP_DEADLINE).split(" ").pop()} · ${fmt.time(APP_DEADLINE)} IST`;

  return (
    <>
      <Intro
        title="Application form"
        sub={closed ? `Applications for this intake closed on ${fmt.day(APP_DEADLINE)}.` : allDone ? "All sections are done. Review your answers and submit." : started ? `Pick up where you left off. About ${minsLeft} minutes to go, and your progress saves automatically.` : "Three short sections. Takes about 25 minutes, and your progress saves automatically."}
        status={status}
        tone={tone}
      />

      {near && (
        <Notice tone="amber" title={left < DAY ? "Less than a day left to submit your application" : `${Math.floor(left / DAY)} day${left >= 2 * DAY ? "s" : ""} left to submit your application`}>
          Submit by {deadline} — <Countdown to={APP_DEADLINE} /> to go. Your answers so far are saved.
        </Notice>
      )}

      {closed ? (
        <>
          <IllusCard name="clock" size={170} title="This intake has closed" sub={`Talk to ${first}, your counsellor, about the next intake. Your answers so far are saved and stay read-only.`}>
            <div className="fee-cns">
              <Avatar src={s.counsellor.photo} size={44} />
              <div><b>{s.counsellor.name}</b><span>Admissions counsellor · {s.counsellor.phone}</span></div>
            </div>
          </IllusCard>
          <CtaBar title="Applications closed" sub={`Deadline was ${fmt.dt(APP_DEADLINE)} IST`}>
            <Btn onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to {first}</Btn>
          </CtaBar>
        </>
      ) : (
        <>
          <Card title="Your progress" right={saved ? <span className="small muted fee-saved"><CloudCheck size={14} /> Last saved {ago(s.now - saved)}</span> : undefined}>
            <div className="fee-bar" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={n} aria-label="Sections done">
              <i style={{ width: `${(n / 3) * 100}%` }} />
            </div>
            <span className="small muted">{n} of 3 sections done{!allDone && ` · about ${minsLeft} minutes left`}</span>

            <ol className="fee-secs">
              {SECTIONS.map((x, i) => {
                const st = s[x.id].status;
                const isNext = x.id === next;
                return (
                  <li key={x.id} className={`fee-sec ${st === "completed" ? "done" : isNext ? "on" : "todo"}`}>
                    <span className="fee-sec-n">{st === "completed" ? <Check size={14} weight="bold" /> : !isNext ? <LockSimple size={14} /> : i + 1}</span>
                    <div className="fee-sec-txt">
                      <b>{x.title}</b>
                      <span>~{SECTION_INFO[x.id].mins} min · {SECTION_INFO[x.id].desc}</span>
                    </div>
                    <div className="fee-sec-act">
                      {st === "completed" ? <Tag tone="green">Completed</Tag> : st === "in_progress" ? <Tag tone="blue">In progress</Tag> : <Tag tone="gray">Not started</Tag>}
                      {st === "completed" && <Btn kind="ghost" sm onClick={() => open(x.id)}>Edit</Btn>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {!started && (
            <Card title="Keep these ready" sub="Having them at hand makes this a one-sitting job.">
              <ul className="fee-ready">
                <li><span><FileText size={18} /></span><div><b>Class 10 marksheet</b><small>PDF, JPG or PNG, under 5 MB. A clear phone photo is fine.</small></div></li>
                <li><span><FileText size={18} /></span><div><b>Class 11 and 12 marksheets, if you have them</b><small>Results awaited? That&apos;s fine — you can add them later.</small></div></li>
                <li><span><Trophy size={18} /></span><div><b>Certificates for achievements</b><small>Optional — competitions, sports, leadership roles, projects.</small></div></li>
                <li><span><VideoCamera size={18} /></span><div><b>A quiet spot for your video</b><small>About 5 minutes, good light and a working camera and microphone.</small></div></li>
              </ul>
            </Card>
          )}

          <div className="hint">
            <CalendarBlank size={18} />
            <span>Submit by <b>{deadline}</b>. Then pay the {fmt.money(s.fee.amount)} application fee to finish.</span>
          </div>

          <CtaBar title="Application form" sub={allDone ? "All 3 sections done · check and submit" : `${n} of 3 sections done`}>
            <Btn onClick={() => open(next)}>
              {allDone ? "Review and submit" : started ? `Continue: ${nextTitle}` : "Start application"} <ArrowRight size={16} />
            </Btn>
          </CtaBar>
        </>
      )}
    </>
  );
}

// =====================================================================
// Dashboard · Application fee (30–35 + new)
// =====================================================================
const METHODS = [
  { id: "upi", icon: <QrCode size={18} />, title: "UPI", sub: "Google Pay, PhonePe, Paytm or any UPI app" },
  { id: "card", icon: <CreditCard size={18} />, title: "Debit or credit card", sub: "Visa, Mastercard, RuPay" },
  { id: "netbanking", icon: <Bank size={18} />, title: "Net banking", sub: "All major Indian banks" },
] as const;
const methodName = (m: State["fee"]["method"]) => METHODS.find((x) => x.id === m)?.title ?? m;

function couponError(s: State): string | false {
  const c = s.fee.coupon;
  if (c.status === "invalid") return "This code isn't valid. Check for typos, or pay the full amount.";
  if (c.status === "expired") return `This code expired on ${fmt.day(COUPON_EXPIRED_ON)}.`;
  if (c.status === "wrong_program") return `This code isn't valid for the ${s.student.program} programme.`;
  if (c.status === "used") return "You've already used this code.";
  return false;
}

function parentShare(d: State) {
  const link = `https://pay.ssb.scaler.com/l/${d.student.appId.slice(-5)}`;
  const msg = `Pay ${fmt.money(payable(d))} for ${d.student.first}'s SSB ${d.student.program} application: ${link}`;
  d.fee.parentLinkAt = d.now;
  modal(d, "Ask a parent to pay", msg, "Share this on WhatsApp or SMS. The link is valid for 48 hours, and this page updates as soon as they pay.");
  return msg;
}

function useParentShare() {
  const { s, update } = useStore();
  return async () => {
    const link = `https://pay.ssb.scaler.com/l/${s.student.appId.slice(-5)}`;
    const text = `Pay ${fmt.money(payable(s))} for ${s.student.first}'s SSB ${s.student.program} application: ${link}`;
    // m03: phones get the native share sheet (WhatsApp, SMS…); desktop copies the link.
    const touch = typeof window !== "undefined" && window.matchMedia?.("(max-width: 640px)").matches;
    if (touch && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "SSB application fee", text });
        update((d) => { d.fee.parentLinkAt = d.now; toast(d, "Payment link shared. This page updates when they pay."); });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    const ok = await copyText(text);
    update((d) => { parentShare(d); if (ok) toast(d, "Payment link copied — paste it into WhatsApp or SMS"); });
  };
}

function FeeSummary({ locked }: { locked: boolean }) {
  const { s, update } = useStore();
  const f = s.fee;
  const total = payable(s);
  const applied = f.coupon.status === "applied";
  const checking = f.coupon.status === "checking";
  const err = couponError(s);
  const [open, setOpen] = useState(false);
  const showInput = open || f.coupon.code !== "" || f.coupon.status !== "idle";
  const ro = locked || checking;

  // 30a: the coupon server answers in under 2 seconds.
  useEffect(() => {
    if (!checking) return;
    const t = setTimeout(() => update((d) => {
      if (d.fee.coupon.status !== "checking") return;
      const r = checkCoupon(d.fee.coupon.code);
      d.fee.coupon = { code: d.fee.coupon.code, status: r.status, discount: r.discount };
      if (r.status === "applied") toast(d, r.discount >= d.fee.amount ? "Coupon applied. Nothing to pay." : `Coupon applied. You saved ${fmt.money(r.discount)}.`);
    }), 1100);
    return () => clearTimeout(t);
  }, [checking, update]);

  const apply = () => update((d) => {
    const code = d.fee.coupon.code.replace(/\s+/g, "").toUpperCase();
    if (!code) { d.fee.coupon.status = "invalid"; return; }
    d.fee.coupon = { code, status: "checking", discount: 0 };
  });

  return (
    <Card title="Order summary">
      <div className="kv">
        <div><span>Application fee</span><b>{fmt.money(f.amount)}</b></div>
        {applied && <div><span>Coupon <span className="fee-code">{f.coupon.code}</span></span><b className="fee-disc">–{fmt.money(Math.min(f.coupon.discount, f.amount))}</b></div>}
        <div className="tot"><span>Total</span><b>{applied && <s className="fee-strike">{fmt.money(f.amount)}</s>}{fmt.money(total)}</b></div>
      </div>
      <span className="small muted">Inclusive of all taxes.</span>

      {f.couponsAllowed && (
        <>
          <div className="divider" />
          {applied ? (
            <div className="fee-coupon-ok">
              <span className="fee-coupon-ic"><Check size={16} weight="bold" /></span>
              <div>
                <b>{f.coupon.code} applied</b>
                <span>{f.coupon.discount >= f.amount ? "Your application fee is fully covered." : `You saved ${fmt.money(f.coupon.discount)}.`}</span>
              </div>
              <button className="linkbtn" disabled={locked} onClick={() => update((d) => { d.fee.coupon = { code: "", status: "idle", discount: 0 }; toast(d, "Coupon removed"); })}>
                Remove
              </button>
            </div>
          ) : !showInput ? (
            <button className="linkbtn" disabled={locked} aria-expanded={false} aria-controls="coupon" onClick={() => setOpen(true)}><SealPercent size={16} /> Have a coupon code?</button>
          ) : (
            <div className={`field fee-coupon${err ? " err" : ""}`}>
              <label htmlFor="coupon">Coupon code</label>
              <div className="fee-coupon-row">
                <input
                  id="coupon"
                  value={f.coupon.code}
                  placeholder="Enter code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  readOnly={ro}
                  autoFocus={open && !f.coupon.code}
                  aria-invalid={!!err}
                  aria-describedby="coupon-help"
                  onChange={(e) => { const v = e.target.value.toUpperCase().replace(/\s+/g, ""); update((d) => { d.fee.coupon = { code: v, status: "idle", discount: 0 }; }); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!ro) apply(); } }}
                />
                <Btn kind="secondary" onClick={apply} disabled={ro} aria-busy={checking}>
                  {checking ? <><CircleNotch size={16} className="fee-spin" /> Checking</> : "Apply"}
                </Btn>
              </div>
              <span className="help" id="coupon-help" role={err ? "alert" : undefined}>
                {err || "Codes come from your counsellor or SSB events. Not case-sensitive."}
              </span>
            </div>
          )}
        </>
      )}
      {!f.couponsAllowed && (
        <>
          <div className="divider" />
          <button className="linkbtn fee-help" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Need financial help with the fee? Talk to your counsellor.</button>
        </>
      )}

      {total > 0 && (
        <div className="hint"><LockSimple size={16} /> UPI, cards, net banking and wallets · Secured by Razorpay</div>
      )}
    </Card>
  );
}

/** 34: "Opening secure payment…" overlay while the gateway order is created. */
function Opening() {
  return (
    <div className="fee-gw-scrim">
      <div className="fee-gw fee-opening" role="alertdialog" aria-live="assertive" aria-label="Opening secure payment">
        <CircleNotch size={32} className="fee-spin fee-ok-ic" />
        <b>Opening secure payment…</b>
        <span>Don&apos;t close or refresh this page.</span>
      </div>
    </div>
  );
}

/** Simulated Razorpay checkout sheet. */
function Gateway() {
  const { s, update } = useStore();
  const total = payable(s);
  const [busy, setBusy] = useState(false);
  const finish = (fn: (d: State) => void) => {
    setBusy(true);
    setTimeout(() => { setBusy(false); update(fn); }, 1200);
  };
  const cancel = () => update((d) => { d.fee.status = "cancelled"; });
  // Esc closes the checkout (never while a payment is processing).
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") update((d) => { if (d.fee.status === "gateway") d.fee.status = "cancelled"; }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, update]);
  return (
    <div className="fee-gw-scrim">
      <div className="fee-gw" role="dialog" aria-modal aria-label="Secure checkout">
        <div className="row between">
          <span className="row" style={{ gap: 8 }}><ShieldCheck size={18} className="fee-ok-ic" /><b>Razorpay · Secure checkout</b></span>
          <button className="m-close" aria-label="Cancel payment" disabled={busy} onClick={cancel}><X size={18} /></button>
        </div>
        <div className="fee-gw-amt">
          <span>{s.student.school} · Application fee · {s.student.appId}</span>
          <b>{fmt.money(total)}</b>
        </div>
        <div className="fee-gw-opts" role="radiogroup" aria-label="Payment method">
          {METHODS.map((m) => (
            <label key={m.id} className={`fee-gw-opt${s.fee.method === m.id ? " on" : ""}`}>
              <input type="radio" name="gw-method" checked={s.fee.method === m.id} disabled={busy} onChange={() => update((d) => { d.fee.method = m.id; })} />
              <span className="fee-gw-ic">{m.icon}</span>
              <span><b>{m.title}</b><small>{m.sub}</small></span>
            </label>
          ))}
        </div>
        <Btn disabled={busy} onClick={() => finish((d) => { markPaid(d); d.ui.dashView = "fee"; toast(d, "Payment received — your receipt is ready"); })}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Processing…</> : <><LockSimple size={16} /> Pay {fmt.money(total)}</>}
        </Btn>
        <div className="fee-gw-demo">
          <span>Prototype · simulate another outcome</span>
          <div className="row">
            <Btn kind="ghost" sm disabled={busy} onClick={() => finish((d) => { d.fee.status = "failed"; })}>Bank declines</Btn>
            <Btn kind="ghost" sm disabled={busy} onClick={() => finish((d) => { d.fee.status = "pending"; d.fee.attemptAt = d.now; })}>Bank is slow to confirm</Btn>
            <Btn kind="ghost" sm disabled={busy} onClick={cancel}>Close checkout</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeeScreen() {
  const { s, update } = useStore();
  const f = s.fee;
  const total = payable(s);
  const first = s.counsellor.name.split(" ")[0];
  const askParent = useParentShare();
  const [checking, setChecking] = useState(false);

  // 34 → checkout (or 35: the order couldn't be created).
  useEffect(() => {
    if (f.status !== "paying") return;
    const t = setTimeout(() => update((d) => {
      if (d.fee.status !== "paying") return;
      if (d.fee.failStarts > 0) {
        d.fee.failStarts -= 1;
        d.fee.startFails += 1;
        d.fee.status = "due";
        toast(d, "We couldn't start the payment. Please try again.", "err");
      } else {
        d.fee.startFails = 0;
        d.fee.status = "gateway";
      }
    }), 1800);
    return () => clearTimeout(t);
  }, [f.status, update]);

  const pay = (direct = false) =>
    update((d) => {
      if (payable(d) === 0) {
        d.fee.attemptRef = null;
        markPaid(d);
        d.ui.dashView = "fee";
        toast(d, "Done — no payment was needed");
        return;
      }
      d.fee.attemptAt = d.now;
      d.fee.attemptRef = newRef(d);
      d.fee.status = direct ? "gateway" : "paying";
    });

  const checkStatus = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      update((d) => {
        if (d.fee.attemptAt && d.now - d.fee.attemptAt < 2 * MIN) {
          toast(d, "Still waiting for your bank. We'll keep checking.");
          return;
        }
        markPaid(d);
        d.ui.dashView = "fee";
        toast(d, "Payment received — your receipt is ready");
      });
    }, 1000);
  };

  if (f.status === "paid") return <FeePaid />;

  // ---------- 34a · processing ----------
  if (f.status === "pending") {
    const long = !!f.attemptAt && s.now - f.attemptAt > 30 * MIN;
    return (
      <>
        <Intro title="Application fee" sub="We're confirming your payment with the bank." status="Processing" tone="blue" />
        <IllusCard
          name="clock"
          size={170}
          title={long ? "Still processing" : "We're confirming your payment"}
          sub={long
            ? `If money was taken from your account, it's safe: it'll either be confirmed or refunded within 5–7 working days. Call ${first} on ${s.counsellor.phone} with your Txn ID ${f.attemptRef}.`
            : "This can take up to 15 minutes. Don't pay again — we'll update this page automatically."}
        >
          <KV rows={[["Amount", fmt.money(total)], ["Method", methodName(f.method)], ["Txn ID", f.attemptRef ?? "—"], ["Started", f.attemptAt ? `${fmt.dt(f.attemptAt)} IST` : "—"]]} />
        </IllusCard>
        <div className="hint"><EnvelopeSimple size={16} /> We&apos;ll also email {s.student.email} the moment it&apos;s confirmed.</div>
        <CtaBar title="Payment processing" sub={`${fmt.money(total)} · Don't pay again`}>
          {long && <Btn kind="secondary" onClick={() => update(talkToCounsellor)}><Headset size={16} /> Talk to {first}</Btn>}
          <Btn kind={long ? "primary" : "secondary"} onClick={checkStatus} disabled={checking}>
            {checking ? <><CircleNotch size={16} className="fee-spin" /> Checking…</> : <><ArrowClockwise size={16} /> Check status</>}
          </Btn>
        </CtaBar>
      </>
    );
  }

  const failed = f.status === "failed" || f.status === "cancelled";
  const busy = f.status === "paying" || f.status === "gateway";
  const coupon = f.coupon.status === "checking";

  return (
    <>
      <Intro
        title="Application fee"
        sub="One-time, non-refundable fee to process your application."
        status={failed ? "Action needed" : "Payment due"}
        tone="amber"
      />

      {/* one context banner at most */}
      {failed ? (
        <Notice tone="amber" title={f.status === "cancelled" ? "Payment cancelled" : "Payment didn't go through"}>
          {f.status === "cancelled"
            ? "You haven't been charged. Try again when you're ready."
            : `If money was deducted, it'll be refunded to your account in 5–7 working days.${f.attemptRef ? ` Txn ID ${f.attemptRef}.` : ""}`}
          {f.coupon.status === "applied" && ` Your coupon ${f.coupon.code} is still applied.`}
        </Notice>
      ) : f.startFails >= 2 ? (
        <Notice tone="amber" title="Payments seem to be having trouble">
          Try again in a few minutes, or ask a parent to pay with a link. You haven&apos;t been charged.
        </Notice>
      ) : f.parentLinkAt ? (
        <Notice tone="blue" title="Payment link shared with a parent">
          Shared {ago(s.now - f.parentLinkAt)} · the link works for 48 hours. This page updates as soon as they pay, or you can pay yourself.
        </Notice>
      ) : s.app.submittedAt ? (
        <Notice tone="green" title="Application submitted">
          Submitted on {fmt.dt(s.app.submittedAt)} IST. We start reviewing it as soon as the fee is paid.
        </Notice>
      ) : null}

      <FeeSummary locked={busy} />

      {total > 0 && (f.startFails >= 2 || failed) && (
        <Card title="Ask a parent to pay" sub="Send them a secure link on WhatsApp or SMS. This page updates when they pay.">
          <div className="row"><Btn kind="secondary" onClick={askParent}><ShareNetwork size={16} /> {f.parentLinkAt ? "Share the link again" : "Ask a parent to pay"}</Btn></div>
        </Card>
      )}

      <CtaBar title="Application fee" sub={total === f.amount ? `Total ${fmt.money(total)}` : total === 0 ? "₹0 (coupon covers the full fee)" : `${fmt.money(total)} (coupon applied)`}>
        {total > 0 && !failed && f.startFails < 2 && (
          <Btn kind="secondary" onClick={askParent} disabled={busy}><ShareNetwork size={16} /> {f.parentLinkAt ? "Share link again" : "Ask a parent to pay"}</Btn>
        )}
        {total > 0 && failed && <Btn kind="secondary" onClick={() => pay(true)} disabled={busy}>Pay another way</Btn>}
        <Btn onClick={() => pay()} disabled={busy || coupon} aria-busy={busy}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Paying…</> : total === 0 ? <>Confirm, no payment needed <ArrowRight size={16} /></> : failed ? <><ArrowClockwise size={16} /> Try again · {fmt.money(total)}</> : <>Pay {fmt.money(total)}</>}
        </Btn>
      </CtaBar>

      {f.status === "paying" && <Opening />}
      {f.status === "gateway" && <Gateway />}
    </>
  );
}

// ---------- 34b / 34d · paid ----------
function FeePaid() {
  const { s, update } = useStore();
  const f = s.fee;
  const amt = f.paidAmount ?? f.amount;
  const waived = amt === 0;
  const disc = f.amount - amt;
  const receipt = f.receipt ?? `SSB-RCPT-26-${s.student.appId.slice(-5)}`;
  const parent = f.paidBy === "parent";
  const when = f.paidAt ? `${fmt.date(f.paidAt)} ${fmt.day(f.paidAt).split(" ").pop()} · ${fmt.time(f.paidAt)} IST` : "";
  return (
    <>
      <Intro title="Application fee" sub={parent ? `This fee is already paid — no need to pay again.` : `Thank you, ${s.student.first}. Your application is complete.`} status="Paid" tone="green" />
      <section className="hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><CheckCircle size={26} /></span>
          <div>
            <div className="when">{waived ? "No payment needed" : parent ? "Already paid" : "Payment received"}</div>
            <div style={{ opacity: 0.9 }}>
              {waived ? `Fee covered by coupon ${f.coupon.code}` : `${fmt.money(amt)} paid${parent ? ` by ${s.student.parent.name}` : ""}`}{when && ` on ${when}`}
            </div>
          </div>
        </div>
        <div className="grid2" style={{ gap: 12 }}>
          <div><div className="lbl">Receipt number</div>{receipt}</div>
          <div><div className="lbl">{waived ? "Coupon" : "Txn ID"}</div>{waived ? f.coupon.code : f.attemptRef ?? "—"}</div>
        </div>
        <div className="row">
          <Btn kind="light" onClick={() => update((d) => toast(d, `Downloaded ${receipt}.pdf`))}><DownloadSimple size={16} /> Download receipt</Btn>
          <Btn kind="outline-w" onClick={() => update((d) => toast(d, `Receipt sent to ${d.student.email}`))}><EnvelopeSimple size={16} /> Email me a copy</Btn>
        </div>
        <div className="note">A copy of the receipt was emailed to {s.student.email}{parent ? ` and ${s.student.parent.name}` : ""}.</div>
      </section>

      <Card title="Receipt" sub={`${s.student.school} · ${s.student.program} application`}>
        <KV
          rows={[
            ["Application fee", fmt.money(f.amount)],
            ...(disc > 0 ? [[`Coupon (${f.coupon.code})`, `–${fmt.money(disc)}`] as [string, string]] : []),
            ["Amount paid", fmt.money(amt), "tot"],
            ["Paid on", when || "—"],
            ...(!waived ? [["Paid with", parent ? `Payment link · ${s.student.parent.name}` : methodName(f.method)] as [string, string]] : []),
            ["Application ID", s.student.appId],
          ]}
        />
        <span className="small muted">Inclusive of all taxes. The application fee is non-refundable.</span>
      </Card>

      <CtaBar title="All 4 steps done" sub="Your application is with the admissions team">
        <Btn onClick={() => update((d) => { d.ui.dashView = null; })}>Continue <ArrowRight size={16} /></Btn>
      </CtaBar>
    </>
  );
}

// =====================================================================
// Page states (50–53): replace the whole portal when s.page !== "ok"
// =====================================================================
const Sk = ({ w, h = 12, r }: { w: string | number; h?: number; r?: number }) => <i className="fee-sk" style={{ width: w, height: h, borderRadius: r }} />;

/** Main-area skeleton (title, description, one card with 3 rows, CTA bar). */
function MainSkeleton({ slow }: { slow?: boolean }) {
  return (
    <>
      <div className="fee-sk-intro" aria-hidden><div><Sk w="40%" h={28} r={6} /><Sk w="70%" h={13} /><Sk w="55%" h={13} /></div><Sk w={90} h={24} r={4} /></div>
      <div className="card fee-sk-card" aria-hidden>
        <Sk w={180} h={18} />
        {[0, 1, 2].map((i) => <div key={i} className="fee-sk-row"><Sk w={28} h={28} r={14} /><div><Sk w="45%" /><Sk w="70%" h={10} /></div><Sk w={80} h={22} r={4} /></div>)}
      </div>
      {slow && <p className="small muted fee-sk-note" role="status">Still loading… slow connection?</p>}
      <div className="cta-bar" aria-hidden>
        <div className="cta-txt fee-sk-cta"><Sk w={140} h={14} /><Sk w={100} h={11} /></div>
        <div className="cta-act"><Sk w={150} h={40} r={6} /></div>
      </div>
    </>
  );
}

function LoadingView() {
  const { s } = useStore();
  const [t0] = useState(s.now);
  const slow = s.now - t0 >= 8000;
  return (
    <div className="frame" aria-busy="true">
      <span className="fee-sr" role="status">Loading your dashboard</span>
      <div className="appnav">
        <Logo />
        <div className="menu fee-sk-nav"><Sk w={190} h={28} r={6} /><Sk w={34} h={34} r={17} /></div>
      </div>
      <div className="mstepper fee-sk-strip">{[0, 1, 2, 3].map((i) => <Sk key={i} w={72} h={34} r={6} />)}</div>
      <div className="ws">
        <aside className="side lead-side fee-sk-side" aria-hidden>
          <Sk w={70} h={10} />
          <Sk w="100%" h={52} r={8} />
          <Sk w={110} h={10} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="fee-sk-step"><Sk w={32} h={32} r={8} /><div><Sk w="80%" /><Sk w="50%" h={10} /></div></div>
          ))}
        </aside>
        <div className="content lead-content"><MainSkeleton slow={slow} /></div>
      </div>
    </div>
  );
}

function StateCard({ children, tone }: { children: React.ReactNode; tone?: "info" }) {
  return <section className={`card fee-state${tone ? ` ${tone}` : ""}`} aria-live="polite">{children}</section>;
}

export function PageStateView() {
  const { s, update } = useStore();
  const router = useRouter();
  const path = usePathname();
  const [retrying, setRetrying] = useState(false);
  const first = s.counsellor.name.split(" ")[0];
  if (s.page === "loading" || s.page === "ok") return <LoadingView />;

  const onApp = path === "/application";
  const toDashboard = () => {
    update((d) => { d.page = "ok"; d.ui.dashView = null; });
    if (onApp) router.push("/dashboard");
  };
  const retry = () => {
    setRetrying(true);
    setTimeout(() => { setRetrying(false); update((d) => { d.page = "ok"; }); }, 1400);
  };

  // 51 — retry keeps the shell and skeletons only the main area.
  if (s.page === "error_server") {
    return (
      <PortalFrame mode={onApp ? "application" : "dashboard"}>
        {retrying ? <MainSkeleton /> : (
          <StateCard>
            <div className="fee-state-ic err"><ArrowClockwise size={26} /></div>
            <h1>We couldn&apos;t load this page</h1>
            <p>Something went wrong on our side. Your progress is safe.</p>
            <div className="row fee-state-act">
              <Btn onClick={retry}><ArrowClockwise size={16} /> Try again</Btn>
              {onApp && <Btn kind="secondary" onClick={toDashboard}>Go to dashboard</Btn>}
            </div>
            <span className="small muted">Error ref: 7F3A-21 · Still stuck? Call <a href={`tel:${s.counsellor.phone.replace(/\s/g, "")}`}>{s.counsellor.phone}</a></span>
          </StateCard>
        )}
      </PortalFrame>
    );
  }

  // 52 — info card, names the blocking step.
  if (s.page === "error_unavailable") {
    const cur = currentStep(s);
    const blocking = cur ? STEP_TITLES[cur] : "the earlier steps";
    return (
      <PortalFrame mode="dashboard">
        <StateCard tone="info">
          <Illus name="clock" size={150} />
          <h1>This step isn&apos;t open yet</h1>
          <p>Finish &lsquo;{blocking}&rsquo; first, and this unlocks automatically.</p>
          <div className="row fee-state-act">
            <Btn onClick={toDashboard}>Go to current step <ArrowRight size={16} /></Btn>
          </div>
        </StateCard>
      </PortalFrame>
    );
  }

  // 53 — server message, no retry; route to the counsellor.
  const wa = `https://wa.me/${s.counsellor.phone.replace(/\D/g, "")}`;
  return (
    <PortalFrame mode={onApp ? "application" : "dashboard"}>
      <StateCard>
        <h1>We need to talk to you about your application</h1>
        <div className="fee-state-msg" role="alert">
          <span>Message from SSB Admissions</span>
          <b>Your application can&apos;t continue for this intake.</b>
        </div>
        <p>{first} can explain what this means and what your options are, including the next intake.</p>
        <div className="fee-cns fee-cns-card">
          <Avatar src={s.counsellor.photo} size={48} />
          <div><b>{s.counsellor.name}</b><span>Your admissions counsellor · Mon–Sat, 10 AM – 7 PM IST</span></div>
        </div>
        <div className="row fee-state-act">
          <a className="btn primary" href={`tel:${s.counsellor.phone.replace(/\s/g, "")}`}><Phone size={16} /> Call {first}</a>
          <a className="btn secondary" href={wa} target="_blank" rel="noreferrer"><WhatsappLogo size={16} /> WhatsApp</a>
        </div>
        <span className="small muted">Application ID {s.student.appId}</span>
      </StateCard>
    </PortalFrame>
  );
}
