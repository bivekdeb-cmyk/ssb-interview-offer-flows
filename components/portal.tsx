"use client";
// Shared applicant-portal chrome: nav, left panel, mobile stepper + menu, sticky CTA bar.
// Same design system as the SSB lead dashboard. Screens render inside <PortalFrame>.
import React from "react";
import Link from "next/link";
import { ArrowLeft, CaretDown, Check, Copy, Headset, List, LockSimple, X, CalendarBlank, Exam, ClipboardText, Receipt} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, steps, StepId, fmt } from "@/lib/model";
import { appSections } from "@/lib/slices/extra";
import { LATER_STEPS } from "@/lib/slices/done";
import { Avatar, Logo } from "./ui";

const AVATAR = "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=70";
export const STEP_ICON: Record<StepId, React.ReactNode> = {
  info: <CalendarBlank size={18} />,
  ssat: <Exam size={18} />,
  app: <ClipboardText size={18} />,
  fee: <Receipt size={18} />,
};

/** Short labels for the 390px step strip so all four fit without clipping. */
const MS_SHORT: Record<string, string> = { info: "Info session", ssat: "SSAT", app: "Application", fee: "Fee", academic: "Academic", video: "Video essay", review: "Review" };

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

function AppId() {
  const { s, update } = useStore();
  const id = s.student.appId;
  return (
    <div className="side-sec" style={{ margin: 0 }}>
      <span className="lbl">APPLICATION ID</span>
      <div className="side-appid">
        <b>{id}</b>
        <button
          className="copy-btn"
          aria-label="Copy application ID"
          title="Copy"
          onClick={() => copyText(id).then((ok) => update((d) => (d.ui.toast = { text: ok ? "Application ID copied" : `Application ID: ${id}` })))}
        >
          <Copy size={16} />
        </button>
      </div>
    </div>
  );
}

function ProgramCard() {
  const { s } = useStore();
  return (
    <div className="side-sec" style={{ margin: 0 }}>
      <span className="lbl">PROGRAMME</span>
      <div className="prog-card">
        <b>{s.student.program}</b>
        <span>{s.student.school} · Batch of 2030</span>
      </div>
    </div>
  );
}

type Item = { id: string; title: string; sub: string; state: "done" | "on" | "todo" | "locked" | "blocked"; icon?: React.ReactNode; onClick?: () => void };

function ProgressList({ label, items, later }: { label: string; items: Item[]; later?: boolean }) {
  // "Review and submit" isn't a section: the counter covers the 3 sections only (3/3 · then Review).
  const counted = items.filter((x) => x.id !== "review");
  const done = counted.filter((x) => x.state === "done").length;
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
            <li key={x.id} className={`tl-step ${cls}`} aria-current={x.state === "on" ? "step" : undefined}>
              {x.onClick && x.state !== "locked" ? (
                <button className="tl-btn" onClick={x.onClick}>{inner}</button>
              ) : (
                <div className="tl-btn">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
      {later && (
        <>
          <div className="side-later">Coming later</div>
          <ol className="tl">
            {LATER_STEPS.map((x) => (
              <li key={x.id} className="tl-step todo">
                <div className="tl-btn">
                  <span className="tl-ic"><LockSimple size={16} /></span>
                  <span className="tl-txt"><b>{x.title}</b><span>{x.when}</span></span>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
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
  const first = s.counsellor.name.split(" ")[0];
  const setMenu = (v: boolean) => update((d) => (d.ui.menu = v));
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
          <button className="nav-btn" onClick={() => update(talkToCounsellor)}>
            <Headset size={16} />
            Talk to {first}, your counsellor
          </button>
          <span className="nav-sep" />
          <span className="nav-profile"><Avatar src={AVATAR} /> {s.student.name} <CaretDown size={14} className="muted" /></span>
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
              <button className="m-close" aria-label="Close menu" onClick={() => setMenu(false)}><X size={20} /></button>
            </div>
            <AppId />
            <ProgramCard />
            <div><ProgressList label={label} items={items} later={mode === "dashboard" && s.done.later} /></div>
            {mode === "application" && <Link className="m-item" href="/dashboard" onClick={() => setMenu(false)}><ArrowLeft size={18} /> Back to dashboard</Link>}
            <button className="m-item" onClick={() => update((d) => { d.ui.menu = false; talkToCounsellor(d); })}><Headset size={18} /> Talk to {first}, your counsellor</button>
            <div className="m-foot">SSB Admissions Portal · Privacy policy</div>
          </div>
        </div>
      )}
      <div className="ws">
        <aside className="side lead-side">
          <AppId />
          <ProgramCard />
          <ProgressList label={label} items={items} later={mode === "dashboard" && s.done.later} />
          <div className="side-foot">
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
