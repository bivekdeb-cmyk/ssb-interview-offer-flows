"use client";
// Shared applicant-portal chrome: nav, left panel, mobile stepper + menu, sticky CTA bar.
// Same design system as the SSB lead dashboard. Screens render inside <PortalFrame>.
import React from "react";
import Link from "next/link";
import { ArrowLeft, CaretDown, Check, Headset, List, LockSimple, X, CalendarBlank, Exam, ClipboardText, Receipt, SignOut, PhoneCall, Phone, WhatsappLogo, EnvelopeSimple, GearSix } from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, steps, StepId, fmt } from "@/lib/model";
import { appSections } from "@/lib/slices/extra";
import { PROGRAM } from "@/lib/program";
import { Avatar, Logo } from "./ui";

const AVATAR = "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=70";
export const STEP_ICON: Record<StepId, React.ReactNode> = {
  info: <CalendarBlank size={18} />,
  ssat: <Exam size={18} />,
  app: <ClipboardText size={18} />,
  fee: <Receipt size={18} />,
};

/** Short labels for the 390px step strip so all four fit without clipping. */
const MS_SHORT: Record<string, string> = { info: "Info session", ssat: PROGRAM.test.name, app: "Application", fee: "Fee", academic: "Academic", video: "Video essay", review: "Review" };

/** Copy with the async Clipboard API, falling back to execCommand where clipboard access is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Live countdown against the simulated clock. */
export function Countdown({ to }: { to: number }) {
  const { s } = useStore();
  return <>{fmt.dur(to - s.now)}</>;
}

/** Sticky bottom action bar — the screen's main CTA stays visible while content scrolls (web + mobile). */
export function CtaBar({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="cta-bar" role="region" aria-label="Primary action">
      <div className="cta-txt">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
      {children && <div className="cta-act">{children}</div>}
    </div>
  );
}

/** Opens the counsellor contact sheet. */
export function talkToCounsellor(d: State) {
  d.ui.modal = {
    title: `Talk to ${d.counsellor.name.split(" ")[0]}, your admissions counsellor`,
    body: [
      `${d.counsellor.name} can help you and your parents with the programme, the SSAT, scholarships and fees.`,
      `Call: ${d.counsellor.phone} (Mon–Sat, 10 AM – 7 PM IST)`,
      `WhatsApp: wa.me/${d.counsellor.phone.replace(/\D/g, "")}`,
      "Prefer a callback? We've logged your request — expect a call within 1 working day.",
    ],
  };
}

/** "Request a callback": logs a CRM activity for the counsellor (BDA) and confirms with a toast. */
export function requestCallback(d: State) {
  d.ui.menu = false;
  d.ui.toast = { text: "Callback requested — your counsellor will call you shortly" };
}

const COUNSELLOR_EMAIL = "admissions@ssb.scaler.com";

/** Top-bar "Talk to us" dropdown: Request a callback, Call, WhatsApp, Email. */
function TalkToUs() {
  const { s } = useStore();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div className="nav-acct" ref={ref}>
      <button className="nav-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Headset size={16} /> Talk to us <CaretDown size={12} />
      </button>
      {open && (
        <div className="acct-pop talk-pop" role="menu" aria-label="Talk to us">
          <div className="acct-who"><b>Talk to us</b><span>{s.counsellor.name}, your counsellor · Mon–Sat, 10 AM – 7 PM IST</span></div>
          <TalkItems onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function TalkItems({ onPick, cls = "acct-item" }: { onPick?: () => void; cls?: string }) {
  const { s, update } = useStore();
  const tel = s.counsellor.phone.replace(/\s/g, "");
  const menu = cls === "acct-item"; // menuitem roles only inside the dropdown menu, not the mobile sheet
  return (
    <>
      <button role={menu ? "menuitem" : undefined} className={cls} onClick={() => { onPick?.(); update(requestCallback); }}><PhoneCall size={18} /> Request a callback</button>
      <a role={menu ? "menuitem" : undefined} className={cls} href={`tel:${tel}`} onClick={onPick}><Phone size={18} /> Call {s.counsellor.phone}</a>
      <a role={menu ? "menuitem" : undefined} className={cls} href={`https://wa.me/${tel.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" onClick={onPick}><WhatsappLogo size={18} /> WhatsApp</a>
      <a role={menu ? "menuitem" : undefined} className={cls} href={`mailto:${COUNSELLOR_EMAIL}`} onClick={onPick}><EnvelopeSimple size={18} /> Email {COUNSELLOR_EMAIL}</a>
    </>
  );
}

function ProgramCard() {
  const { s } = useStore();
  return (
    <div className="side-sec">
      <span className="lbl">PROGRAMME</span>
      <div className="prog-card">
        <b>{PROGRAM.name} · Intake {PROGRAM.intake}</b>
        <span>{s.student.school}</span>
      </div>
    </div>
  );
}

type Item = { id: string; title: string; sub: string; state: "done" | "on" | "todo" | "locked" | "blocked"; icon?: React.ReactNode; onClick?: () => void; warn?: boolean };

function ProgressList({ label, items }: { label: string; items: Item[] }) {
  // "Review and submit" isn't a section: the counter covers the 3 sections only (3/3 · then Review).
  const counted = items.filter((x) => x.id !== "review");
  const done = counted.filter((x) => x.state === "done").length;
  // Locked rows explain what unlocks them (hover/focus tooltip + screen-reader text).
  const gate = items.find((x) => x.state !== "done" && x.state !== "locked")?.title;
  const lockTip = gate ? `Unlocks after you finish “${gate}”` : "Unlocks after the earlier steps";
  return (
    <>
      <div className="side-head">
        <span className="lbl" style={{ margin: 0 }}>{label}</span>
        <span className="prog">{done}/{counted.length}</span>
      </div>
      <ol className="tl">
        {items.map((x, i) => {
          const cls = x.state === "blocked" ? "dq" : x.state === "locked" ? "todo" : x.state === "todo" ? "todo open" : x.state;
          const inner = (
            <>
              <span className="tl-ic">
                {x.state === "done" ? <Check size={16} weight="bold" /> : x.state === "blocked" ? <X size={16} weight="bold" /> : x.state === "locked" ? <LockSimple size={16} /> : x.icon ?? <span className="tl-n">{i + 1}</span>}
              </span>
              <span className="tl-txt">
                <b>{x.title}</b>
                {x.sub && <span>{x.sub}</span>}
              </span>
            </>
          );
          return (
            <li key={x.id} className={`tl-step ${cls}${x.warn ? " warn" : ""}`} aria-current={x.state === "on" ? "step" : undefined}>
              {x.onClick && x.state !== "locked" ? (
                <button className="tl-btn" onClick={x.onClick}>{inner}</button>
              ) : x.state === "locked" ? (
                <div className="tl-btn" tabIndex={0} title={lockTip} aria-label={`${x.title}: locked. ${lockTip}`}>{inner}</div>
              ) : (
                <div className="tl-btn">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function useItems(mode: "dashboard" | "application"): { label: string; items: Item[] } {
  const { s, update } = useStore();
  if (mode === "dashboard") {
    const st = steps(s);
    const cur = s.ui.dashView ?? st.find((x) => x.state !== "done")?.id ?? null;
    return {
      label: "YOUR PROGRESS",
      items: st.map((x) => ({
        id: x.id,
        title: x.title,
        sub: x.sub,
        icon: STEP_ICON[x.id],
        // a step that needs attention (e.g. "Payment failed") gets an amber subtitle, not the green "current" one
        warn: /failed|passed|missed|left early|due soon/i.test(x.sub),
        state: x.state === "done" ? "done" : x.state === "locked" ? "locked" : x.state === "blocked" ? "blocked" : x.id === cur ? "on" : "todo",
        onClick: () => update((d) => { d.ui.dashView = x.id; d.ui.menu = false; }),
      })),
    };
  }
  return {
    label: "APPLICATION SECTIONS",
    items: appSections(s).map((x) => ({ ...x, onClick: () => update((d) => { d.ui.section = x.id; d.ui.menu = false; }) })),
  };
}

export function PortalFrame({ mode, children }: { mode: "dashboard" | "application"; children: React.ReactNode }) {
  const { s, update } = useStore();
  const { label, items } = useItems(mode);
  const setMenu = (v: boolean) => update((d) => (d.ui.menu = v));
  const [acct, setAcct] = React.useState(false);
  const acctRef = React.useRef<HTMLDivElement>(null);
  const sheetClose = React.useRef<HTMLButtonElement>(null);
  // Esc closes the account menu and the mobile menu sheet; clicking outside closes the account menu.
  React.useEffect(() => {
    if (!acct && !s.ui.menu) return;
    if (s.ui.menu) sheetClose.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAcct(false);
      if (s.ui.menu) update((d) => (d.ui.menu = false));
    };
    const click = (e: MouseEvent) => { if (acctRef.current && !acctRef.current.contains(e.target as Node)) setAcct(false); };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); };
  }, [acct, s.ui.menu, update]);
  const settings = () => update((d) => { d.ui.menu = false; d.ui.toast = { text: "Settings aren't part of this prototype" }; });
  const logOut = () => update((d) => { d.ui.menu = false; d.ui.toast = { text: "Log out isn't part of this prototype — your progress is saved", tone: "ok" }; });
  return (
    <div className="frame">
      <div className="appnav">
        <Logo />
        <div className="menu">
          {mode === "application" && (
            <>
              <Link className="nav-back" href="/dashboard" aria-label="Back to dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
              <span className="nav-sep" />
            </>
          )}
          <TalkToUs />
          <span className="nav-sep" />
          <div className="nav-acct" ref={acctRef}>
            <button className="nav-profile" aria-haspopup="menu" aria-expanded={acct} onClick={() => setAcct(!acct)}>
              <Avatar src={AVATAR} /> {s.student.name} <CaretDown size={14} className="muted" />
            </button>
            {acct && (
              <div className="acct-pop" role="menu" aria-label="Account">
                <div className="acct-who"><b>{s.student.name}</b><span>{s.student.email}</span></div>
                <button role="menuitem" className="acct-item" onClick={() => { setAcct(false); settings(); }}><GearSix size={16} /> Settings</button>
                <button role="menuitem" className="acct-item" onClick={() => { setAcct(false); logOut(); }}><SignOut size={16} /> Log out</button>
              </div>
            )}
          </div>
          <button className="m-burger" aria-label="Open menu" aria-expanded={s.ui.menu} onClick={() => setMenu(true)}>
            <List size={22} />
          </button>
        </div>
      </div>
      {/* mobile: horizontal numbered step strip */}
      <nav className="mstepper" aria-label={label}>
        {items.map((x, i) => {
          const st = x.state === "blocked" ? "dq" : x.state === "locked" || x.state === "todo" ? "todo" : x.state;
          return (
            <button key={x.id} className={`ms-step ${st}`} aria-current={x.state === "on" ? "step" : undefined} disabled={x.state === "locked"} onClick={x.onClick}>
              <span className="ms-n">{x.state === "done" ? <Check size={12} weight="bold" /> : x.state === "blocked" ? <X size={12} weight="bold" /> : i + 1}</span>
              <span className="ms-t">{MS_SHORT[x.id] ?? x.title}</span>
            </button>
          );
        })}
      </nav>
      {s.ui.menu && (
        <div className="m-sheet-scrim" onClick={() => setMenu(false)}>
          <div className="m-sheet" role="dialog" aria-modal aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="row between">
              <span className="row" style={{ gap: 10, flexWrap: "nowrap", minWidth: 0 }}><Avatar src={AVATAR} size={40} /><span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}><b>{s.student.name}</b><span className="small muted">{s.student.email}</span></span></span>
              <button ref={sheetClose} className="m-close" aria-label="Close menu" onClick={() => setMenu(false)}><X size={20} /></button>
            </div>
            <ProgramCard />
            <div><ProgressList label={label} items={items} /></div>
            {mode === "application" && <Link className="m-item" href="/dashboard" onClick={() => setMenu(false)}><ArrowLeft size={18} /> Back to dashboard</Link>}
            <span className="lbl m-lbl">TALK TO US</span>
            <TalkItems cls="m-item" />
            <span className="lbl m-lbl">ACCOUNT</span>
            <button className="m-item" onClick={settings}><GearSix size={18} /> Settings</button>
            <button className="m-item" onClick={logOut}><SignOut size={18} /> Log out</button>
            <div className="m-foot">SSB Admissions Portal · Privacy policy</div>
          </div>
        </div>
      )}
      <div className="ws">
        <aside className="side lead-side">
          <ProgramCard />
          <ProgressList label={label} items={items} />
          <div className="side-foot">
            <span className="side-help">Questions? Call <a href={`tel:${s.counsellor.phone.replace(/\s/g, "")}`}>{s.counsellor.phone}</a></span>
            <span>SSB Admissions Portal</span>
            <span aria-hidden>·</span>
            <a href="#" onClick={(e) => e.preventDefault()}>Privacy policy</a>
          </div>
        </aside>
        <div className="content lead-content">{children}</div>
      </div>
    </div>
  );
}
