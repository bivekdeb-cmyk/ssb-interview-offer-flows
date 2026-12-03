"use client";
// AREA 5 · Application step on dashboard (20–22d), fee (30–35), All set (40), page states (50–53).
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowClockwise, ArrowRight, Check, CheckCircle, CircleNotch, CreditCard, DownloadSimple, Bank, QrCode,
  FileText, Headset, LockSimple, Phone, ShieldCheck, WhatsappLogo, X, CloudCheck, Eye, Sparkle, Receipt, EnvelopeSimple,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { fmt, DAY, HOUR, MIN, SECTIONS, sectionsDone, currentStep, STEP_TITLES, toast, State, SectionId } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import { checkCoupon, markPaid, newRef, nextSection, payable } from "@/lib/slices/fee";
import { LATER_STEPS } from "@/lib/slices/done";
import { Avatar, Btn, Card, Illus, Intro, Logo, Notice, Tag } from "@/components/ui";
import { CtaBar, PortalFrame } from "@/components/portal";

const ago = (ms: number) => {
  if (ms < MIN) return "just now";
  if (ms < HOUR) return `${Math.floor(ms / MIN)} min ago`;
  if (ms < DAY) { const h = Math.floor(ms / HOUR); return `${h} hour${h > 1 ? "s" : ""} ago`; }
  const d = Math.floor(ms / DAY); return `${d} day${d > 1 ? "s" : ""} ago`;
};

// =====================================================================
// Dashboard · Application step (20–22a) + Application completed (22d)
// =====================================================================
const SECTION_INFO: Record<SectionId, { mins: number; desc: string }> = {
  academic: { mins: 10, desc: "Class 10–12 marks and marksheets" },
  extra: { mins: 10, desc: "Your achievements outside class" },
  video: { mins: 5, desc: "One short video answer" },
};

function lastSaved(s: State): number | null {
  const a = s.academic as unknown as { save?: { at?: number } };
  const e = s.extra as unknown as { savedAt?: number };
  const v = s.video as unknown as { submittedAt?: number };
  const t = [a.save?.at, e.savedAt, v.submittedAt].filter((x): x is number => typeof x === "number");
  return t.length ? Math.max(...t) : null;
}

/** "Application completed" block, shared by the application step (22d) and the fee screen (30). */
function Completed({ compact }: { compact?: boolean }) {
  const { s } = useStore();
  return (
    <section className="hero">
      <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
        <span className="hero-ic"><CheckCircle size={26} /></span>
        <div>
          <div className="when">Application completed</div>
          <div style={{ opacity: 0.9 }}>Our team will get back to you with next steps.</div>
        </div>
      </div>
      {!compact && s.app.submittedAt && <div className="note">Submitted on {fmt.dt(s.app.submittedAt)} IST · a copy is in your email ({s.student.email}).</div>}
    </section>
  );
}

function NextSteps({ feeDone }: { feeDone: boolean }) {
  const items = [
    ...(!feeDone ? [{ id: "fee", title: PROGRAM.fee.label, about: `${fmt.money(PROGRAM.fee.amount)}, one time. We start reviewing once it's paid.`, when: "Now" }] : []),
    ...LATER_STEPS.map((x) => (!feeDone && x.id === "review" ? { ...x, when: "Once the fee is paid" } : x)),
  ];
  return (
    <Card title="What happens next" sub="We'll email you and update this dashboard at every step.">
      <ol className="fee-next">
        {items.map((x, i) => (
          <li key={x.id} className={i === 0 ? "on" : ""}>
            <span className="fee-next-n">{i + 1}</span>
            <div><b>{x.title}</b><small>{x.about}</small></div>
            <span className="fee-next-when">{x.when}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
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
  const saved = lastSaved(s);
  const open = (id: SectionId | "review") => {
    update((d) => { d.ui.section = id; });
    router.push("/application");
  };

  // 22d · submitted
  if (s.app.submitted) {
    const paid = s.fee.status === "paid";
    return (
      <>
        <Intro title="Application form" sub="Your application is with the admissions team." status="Submitted" tone="green" />
        <Completed />
        <NextSteps feeDone={paid} />
        <CtaBar title="Application completed" sub="You can view your answers anytime">
          <Btn kind={paid ? "primary" : "secondary"} onClick={() => open("review")}><Eye size={16} /> View application</Btn>
          {!paid && <Btn onClick={() => update((d) => { d.ui.dashView = "fee"; })}>Pay application fee <ArrowRight size={16} /></Btn>}
        </CtaBar>
      </>
    );
  }

  const status = allDone ? "Ready to submit" : started ? "In progress" : "Not started";
  const tone = allDone ? "green" : started ? "blue" : "gray";

  return (
    <>
      <Intro
        title="Application form"
        sub={allDone ? "All sections are done. Review your answers and submit." : started ? "Pick up where you left off. Your progress saves automatically." : "Three short sections. Takes about 25 minutes, and your progress saves automatically."}
        status={status}
        tone={tone}
      />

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
            {PROGRAM.application.keepReady.map((t) => (
              <li key={t}><span><FileText size={18} /></span><div><b>{t}</b></div></li>
            ))}
          </ul>
        </Card>
      )}

      <CtaBar title="Application form" sub={allDone ? "All 3 sections done · check and submit" : `${n} of 3 sections done`}>
        <Btn onClick={() => open(next)}>
          {allDone ? "Review and submit" : started ? `Continue: ${nextTitle}` : "Start application"} <ArrowRight size={16} />
        </Btn>
      </CtaBar>
    </>
  );
}

// =====================================================================
// Dashboard · Application fee (30–35)
// =====================================================================
const METHODS = [
  { id: "upi", icon: <QrCode size={18} />, title: "UPI", sub: "Google Pay, PhonePe, Paytm or any UPI app" },
  { id: "card", icon: <CreditCard size={18} />, title: "Debit or credit card", sub: "Visa, Mastercard, RuPay" },
  { id: "netbanking", icon: <Bank size={18} />, title: "Net banking", sub: "All major Indian banks" },
] as const;

function FeeSummary({ locked }: { locked: boolean }) {
  const { s, update } = useStore();
  const f = s.fee;
  const total = payable(s);
  const applied = f.coupon.status === "applied";
  const checking = f.coupon.status === "checking";
  const err = f.coupon.status === "invalid" ? "Invalid coupon" : false;
  const ro = locked || checking;

  // 30a: the coupon server answers quickly.
  useEffect(() => {
    if (!checking) return;
    const t = setTimeout(() => update((d) => {
      if (d.fee.coupon.status !== "checking") return;
      const r = checkCoupon(d.fee.coupon.code);
      d.fee.coupon = { code: d.fee.coupon.code, status: r.status, discount: r.discount };
      if (r.status === "applied") toast(d, `Coupon applied. You saved ${fmt.money(r.discount)}.`);
    }), 1100);
    return () => clearTimeout(t);
  }, [checking, update]);

  const apply = () => update((d) => {
    const code = d.fee.coupon.code.replace(/\s+/g, "").toUpperCase();
    if (!code) { d.fee.coupon.status = "invalid"; return; }
    d.fee.coupon = { code, status: "checking", discount: 0 };
  });

  return (
    <Card title="Payment">
      <div className="kv fee-kv">
        <div><span>{PROGRAM.fee.label}</span><b>{fmt.money(f.amount)}</b></div>
        {applied && <div><span>Coupon <span className="fee-code">{f.coupon.code}</span></span><b className="fee-disc">–{fmt.money(Math.min(f.coupon.discount, f.amount))}</b></div>}
        <div className="tot"><span>Total</span><b>{applied && <s className="fee-strike">{fmt.money(f.amount)}</s>}{fmt.money(total)}</b></div>
      </div>
      <span className="small muted">Inclusive of all taxes. One-time and non-refundable.</span>

      <div className="divider" />
      {applied ? (
        <div className="fee-coupon-ok">
          <span className="fee-coupon-ic"><Check size={16} weight="bold" /></span>
          <div>
            <b>{f.coupon.code} applied</b>
            <span>You saved {fmt.money(f.coupon.discount)}.</span>
          </div>
          <button className="linkbtn" disabled={locked} onClick={() => update((d) => { d.fee.coupon = { code: "", status: "idle", discount: 0 }; toast(d, "Coupon removed"); })}>
            Remove
          </button>
        </div>
      ) : (
        <div className={`field fee-coupon${err ? " err" : ""}`}>
          <label htmlFor="coupon">Coupon code (optional)</label>
          <div className="fee-coupon-row">
            <input
              id="coupon"
              value={f.coupon.code}
              placeholder="Enter coupon code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              readOnly={ro}
              aria-invalid={!!err}
              aria-describedby={err ? "coupon-help" : undefined}
              onChange={(e) => { const v = e.target.value.toUpperCase().replace(/\s+/g, ""); update((d) => { d.fee.coupon = { code: v, status: "idle", discount: 0 }; }); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!ro && f.coupon.code) apply(); } }}
            />
            <Btn kind="secondary" onClick={apply} disabled={ro || !f.coupon.code} aria-busy={checking}>
              {checking ? <><CircleNotch size={16} className="fee-spin" /> Checking</> : "Apply"}
            </Btn>
          </div>
          {err && <span className="help" id="coupon-help" role="alert">{err}</span>}
        </div>
      )}

      <div className="hint"><LockSimple size={16} /> UPI, cards, net banking and wallets · Secured by Razorpay</div>
    </Card>
  );
}

/** 34: "Opening secure payment…" while the Razorpay order is created. */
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

/** Simulated Razorpay checkout (Razorpay's own UI — shown as is). */
function Gateway() {
  const { s, update } = useStore();
  const total = payable(s);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<string>("upi");
  const finish = (fn: (d: State) => void) => {
    setBusy(true);
    setTimeout(() => { setBusy(false); update(fn); }, 1200);
  };
  // Closing Razorpay just returns to the fee screen (no "cancelled" screen in v2).
  const close = () => update((d) => { d.fee.status = "due"; });
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") update((d) => { if (d.fee.status === "gateway") d.fee.status = "due"; }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, update]);
  return (
    <div className="fee-gw-scrim">
      <div className="fee-gw" role="dialog" aria-modal aria-label="Razorpay checkout">
        <div className="row between">
          <span className="row" style={{ gap: 8 }}><ShieldCheck size={18} className="fee-ok-ic" /><b>Razorpay · Secure checkout</b></span>
          <button className="m-close" aria-label="Close checkout" disabled={busy} onClick={close}><X size={18} /></button>
        </div>
        <div className="fee-gw-amt">
          <span>{s.student.school} · {PROGRAM.fee.label}</span>
          <b>{fmt.money(total)}</b>
        </div>
        <div className="fee-gw-contact" aria-label="Contact details (prefilled)">
          <span><Phone size={14} /> {s.student.phone}</span>
          <span><EnvelopeSimple size={14} /> {s.student.email}</span>
        </div>
        <div className="fee-gw-opts" role="radiogroup" aria-label="Payment method">
          {METHODS.map((m) => (
            <label key={m.id} className={`fee-gw-opt${method === m.id ? " on" : ""}`}>
              <input type="radio" name="gw-method" checked={method === m.id} disabled={busy} onChange={() => setMethod(m.id)} />
              <span className="fee-gw-ic">{m.icon}</span>
              <span><b>{m.title}</b><small>{m.sub}</small></span>
            </label>
          ))}
        </div>
        <Btn autoFocus disabled={busy} onClick={() => finish((d) => { markPaid(d); d.ui.dashView = null; toast(d, "Payment received. You're all set."); })}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Processing…</> : <><LockSimple size={16} /> Pay {fmt.money(total)}</>}
        </Btn>
        <div className="fee-gw-demo">
          <span>Prototype · simulate another outcome</span>
          <div className="row">
            <Btn kind="ghost" sm disabled={busy} onClick={() => finish((d) => { d.fee.status = "failed"; })}>Bank declines</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Who the payment and receipt are for — shared by the fee screen (30–32) and All set (40). */
function ContactRows() {
  const { s } = useStore();
  return (
    <>
      <div><span>Name</span><b>{s.student.name}</b></div>
      <div><span>Email</span><b className="fee-break">{s.student.email}</b></div>
      <div><span>Phone</span><b>{s.student.phone}</b></div>
    </>
  );
}

function BillingCard() {
  const { s } = useStore();
  const tel = s.counsellor.phone.replace(/\s/g, "");
  return (
    <Card title="Payment details" sub="The receipt is issued in this name.">
      <div className="kv fee-kv"><ContactRows /></div>
      <div className="hint fee-receipt-note">
        <Receipt size={16} />
        <span>Your receipt will be emailed to <b>{s.student.email}</b> and sent on WhatsApp to <b>{s.student.phone}</b> right after payment. You can also download it from your dashboard anytime.</span>
      </div>
      <span className="small muted">Details not right? Call us on <a href={`tel:${tel}`}>{s.counsellor.phone}</a> before you pay.</span>
    </Card>
  );
}

export function FeeScreen() {
  const { s, update } = useStore();
  const f = s.fee;
  const total = payable(s);

  // 34 → Razorpay (or 35: the order couldn't be created).
  useEffect(() => {
    if (f.status !== "paying") return;
    const t = setTimeout(() => update((d) => {
      if (d.fee.status !== "paying") return;
      if (d.fee.failStarts > 0) {
        d.fee.failStarts -= 1;
        d.fee.status = "due";
        toast(d, "We couldn't start the payment. Please try again.", "err");
      } else {
        d.fee.status = "gateway";
      }
    }), 1400);
    return () => clearTimeout(t);
  }, [f.status, update]);

  const pay = () =>
    update((d) => {
      d.fee.attemptAt = d.now;
      d.fee.attemptRef = newRef(d);
      d.fee.status = "paying";
    });

  if (f.status === "paid") return <AllSetScreen />;

  const failed = f.status === "failed";
  const busy = f.status === "paying" || f.status === "gateway";
  const coupon = f.coupon.status === "checking";

  return (
    <>
      <Intro title={PROGRAM.fee.label} sub="Last step. Pay the one-time fee so we can start reviewing your application." status={failed ? "Payment failed" : "Payment due"} tone="amber" />

      {failed ? (
        <Notice tone="amber" title="Payment didn't go through">
          If money was deducted, it&apos;ll be refunded to your account in 5–7 working days.{f.attemptRef ? ` Txn ID ${f.attemptRef}.` : ""}
          {f.coupon.status === "applied" && ` Your coupon ${f.coupon.code} is still applied.`}
        </Notice>
      ) : (
        <Completed compact />
      )}

      <FeeSummary locked={busy} />
      <BillingCard />

      <CtaBar title={PROGRAM.fee.label} sub={f.coupon.status === "applied" ? `Total ${fmt.money(total)} · coupon applied` : `Total ${fmt.money(total)}`}>
        <Btn onClick={pay} disabled={busy || coupon} aria-busy={busy}>
          {busy ? <><CircleNotch size={16} className="fee-spin" /> Paying…</> : failed ? <><ArrowClockwise size={16} /> Try again · {fmt.money(total)}</> : <>Pay {fmt.money(total)}</>}
        </Btn>
      </CtaBar>

      {f.status === "paying" && <Opening />}
      {f.status === "gateway" && <Gateway />}
    </>
  );
}

// =====================================================================
// All set · Paid (40) — no coupon, no score
// =====================================================================
export function AllSetScreen() {
  const { s, update } = useStore();
  const router = useRouter();
  const f = s.fee;
  const when = f.paidAt ? `${fmt.dt(f.paidAt)} IST` : "";
  return (
    <>
      <Intro title={`You're all set, ${s.student.first}`} sub="Your application is complete and with the admissions team." status="Paid" tone="green" />
      <section className="hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><Sparkle size={26} /></span>
          <div>
            <div className="when">All set · Paid</div>
            <div style={{ opacity: 0.9 }}>Application fee paid. Our team will get back to you with next steps.</div>
          </div>
        </div>
      </section>

      <Card
        title="Payment receipt"
        sub={`Emailed to ${s.student.email} and sent on WhatsApp to ${s.student.phone}.`}
        right={<Btn kind="secondary" sm onClick={() => update((d) => toast(d, "Receipt downloaded"))}><DownloadSimple size={16} /> Download receipt</Btn>}
      >
        <div className="kv fee-kv">
          <div><span>Amount paid</span><b>{fmt.money(f.paidAmount ?? f.amount)}</b></div>
          {when && <div><span>Paid on</span><b>{when}</b></div>}
          {f.attemptRef && <div><span>Transaction ID</span><b className="fee-mono">{f.attemptRef}</b></div>}
          <ContactRows />
        </div>
      </Card>

      <NextSteps feeDone />

      <CtaBar title="All set" sub="We'll email you about the next step">
        <Btn kind="secondary" onClick={() => { update((d) => { d.ui.section = "review"; }); router.push("/application"); }}><Eye size={16} /> View application</Btn>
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
      </StateCard>
    </PortalFrame>
  );
}
