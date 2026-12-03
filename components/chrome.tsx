"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { SCENARIOS } from "@/lib/scenarios";
import { fmt } from "@/lib/model";
import { JUMPS } from "@/lib/scenarios";
import { Modal } from "./ui";
import { ArrowCounterClockwise, Desktop, DeviceMobile, CaretDown, CaretLeft, CaretRight, Clock, SquaresFour, UserCircle, X, ClipboardText } from "@phosphor-icons/react";

export function useGo() {
  const { load } = useStore();
  const router = useRouter();
  return (id: string) => {
    const sc = SCENARIOS.find((x) => x.id === id);
    if (!sc) return;
    load(id);
    router.push(sc.route);
  };
}

/** Compact clock label for the top bar: "3 Dec, 10:00 AM IST" (year lives in the menu header). */
const clockLabel = (ms: number) =>
  `${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(ms)}, ${fmt.time(ms)} IST`;

export function TopNav() {
  const path = usePathname();
  const { s, reset, jump, scenario, panel, setPanel, device, setDevice } = useStore();
  const go = useGo();
  const [clock, setClock] = useState(false);
  const links: [string, string, React.ReactNode][] = [
    ["/", "All screens", <SquaresFour key="s" size={16} />],
    ["/dashboard", "Dashboard", <UserCircle key="l" size={16} />],
    ["/application", "Application", <ClipboardText key="a" size={16} />],
  ];
  const idx = SCENARIOS.findIndex((x) => x.id === scenario);
  const cur = SCENARIOS[idx];
  const step = (d: number) => {
    const n = idx < 0 ? 0 : (idx + d + SCENARIOS.length) % SCENARIOS.length;
    go(SCENARIOS[n].id);
  };
  const tj = (m: Parameters<typeof jump>[0]) => { jump(m); setClock(false); };
  // Clock menu closes on outside click and Esc (not only on mouse-leave).
  const clockRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!clock) return;
    const click = (e: MouseEvent) => { if (clockRef.current && !clockRef.current.contains(e.target as Node)) setClock(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setClock(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [clock]);
  return (
    <header className="topnav">
      <div className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ssb-mark.svg" width={22} height={30} alt="" />
        <div>
          <b>SSB · UG Admissions · v2 design</b>
          <small>Dashboard &amp; application · interactive prototype</small>
        </div>
      </div>
      <nav className="pillnav">
        {links.map(([h, l, ic]) => (
          <Link key={h} href={h} className={path === h ? "on" : ""}>
            {ic}
            <span className="lbl">{l}</span>
          </Link>
        ))}
      </nav>
      <span className="spacer" />
      <div className="walk" title="Step through every screen in order">
        <button className="arr" onClick={() => step(-1)} aria-label="Previous screen"><CaretLeft size={14} weight="bold" /></button>
        <div className="cur">
          <b>{cur ? `${cur.id} · ${cur.title}` : "Walk through every screen"}</b>
          <span>{cur ? `${idx + 1} of ${SCENARIOS.length} · ${cur.group}` : `${SCENARIOS.length} screens · press → to start`}</span>
        </div>
        <button className="arr" onClick={() => step(1)} aria-label="Next screen"><CaretRight size={14} weight="bold" /></button>
      </div>
      <div className="devseg" role="group" aria-label="Preview device">
        <button className={device === "web" ? "on" : ""} onClick={() => setDevice("web")} aria-pressed={device === "web"} title="Desktop web">
          <Desktop size={16} /> <span className="lbl">Web</span>
        </button>
        <button className={device === "mweb" ? "on" : ""} onClick={() => setDevice("mweb")} aria-pressed={device === "mweb"} title="Mobile web">
          <DeviceMobile size={16} /> <span className="lbl">Mobile</span>
        </button>
      </div>
      <div style={{ position: "relative" }} ref={clockRef}>
        <button className={`tool clock${clock ? " on" : ""}`} onClick={() => setClock(!clock)} aria-expanded={clock} aria-label={`Prototype clock: ${fmt.dt(s.now)} IST. Jump in time`} title={`Simulated time: ${fmt.dt(s.now)} IST`}>
          <Clock size={16} /> <span className="lbl">{clockLabel(s.now)}</span> <CaretDown size={12} />
        </button>
        {clock && (
          <div className="pop clock-pop" onMouseLeave={() => setClock(false)}>
            <div className="hd">Simulated time · {fmt.dt(s.now)} IST</div>
            {JUMPS.filter((j) => j.when(s)).map((j) => (
              <button key={j.id} onClick={() => tj(j.id)}>{j.label}</button>
            ))}
          </div>
        )}
      </div>
      <button className={`tool toggle${panel ? " on" : ""}`} onClick={() => setPanel(!panel)} aria-pressed={panel} aria-label="All states panel" title="All states panel">
        <span className="sw" /> <span className="lbl">All states</span>
      </button>
      <button className="tool" onClick={reset} title="Reset demo"><ArrowCounterClockwise size={16} /></button>
    </header>
  );
}

export function Overlays() {
  const { s, update } = useStore();
  return (
    <>
      {s.ui.modal && <Modal title={s.ui.modal.title} body={s.ui.modal.body} onClose={() => update((d) => (d.ui.modal = null))} />}
      {s.ui.toast && (
        <div className={`toast${s.ui.toast.tone === "err" ? " err" : ""}`} role={s.ui.toast.tone === "err" ? "alert" : "status"}>
          <span>{s.ui.toast.text}</span>
          {s.ui.toast.tone === "err" && (
            <button className="toast-x" aria-label="Dismiss" onClick={() => update((d) => (d.ui.toast = null))}><X size={14} weight="bold" /></button>
          )}
        </div>
      )}
    </>
  );
}

// ---------------- Edge cases & stats panel ----------------
export function Panel() {
  const { scenario, setPanel } = useStore();
  const go = useGo();
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const m = new Map<string, typeof SCENARIOS>();
    SCENARIOS.filter((x) => !q || (x.id + x.title + x.rule).toLowerCase().includes(q.toLowerCase())).forEach((x) => {
      m.set(x.group, [...(m.get(x.group) ?? []), x]);
    });
    return [...m];
  }, [q]);
  return (
    <aside className="panel" aria-label="All states">
      <header>
        <div className="row between">
          <h3>All states ({SCENARIOS.length})</h3>
          <button className="btn ghost sm" onClick={() => setPanel(false)} aria-label="Close panel">
            <X size={16} />
          </button>
        </div>
      </header>
      <div className="pbody">
        <>
            <input className="search" placeholder="Search cases, rules…" value={q} onChange={(e) => setQ(e.target.value)} />
            <p className="small muted">Click a case to load that exact state and open the right screen. Everything stays interactive from there.</p>
            {groups.map(([g, list]) => (
              <div className="ec-group" key={g}>
                <h4>{g}</h4>
                {list.map((x) => (
                  <button
                    key={x.id}
                    className={`ec${scenario === x.id ? " on" : ""}`}
                    onClick={() => go(x.id)}
                  >
                    <span className="id">{x.id}</span>
                    <div>
                      <b>{x.title}{/^v2(\.1)?:/.test(x.rule) && <span className="new-pill">Changed in v2</span>}</b>
                      <span>{x.rule.replace(/^v2:\s*/, "")}</span>
                    </div>
                  </button>
                ))}
              </div>
            ))}
        </>
      </div>
    </aside>
  );
}

