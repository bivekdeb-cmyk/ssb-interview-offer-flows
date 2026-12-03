"use client";
import { useMemo, useState } from "react";
import { ArrowRight, ClipboardText, MagnifyingGlass, Sparkle, UserCircle } from "@phosphor-icons/react";
import { SCENARIOS } from "@/lib/scenarios";
import type { Scenario } from "@/lib/model";
import { useGo } from "@/components/chrome";
import { useStore } from "@/lib/store";

const VIEW: Record<Scenario["route"], [string, React.ReactNode]> = {
  "/dashboard": ["Dashboard", <UserCircle key="l" size={14} />],
  "/application": ["Application", <ClipboardText key="a" size={14} />],
};

type F = "all" | "new" | Scenario["route"];

export default function ScreensPage() {
  const go = useGo();
  const { scenario } = useStore();
  const [q, setQ] = useState("");
  const [view, setView] = useState<F>("all");
  const groups = useMemo(() => {
    const m = new Map<string, Scenario[]>();
    SCENARIOS.filter((x) => (view === "all" || (view === "new" ? x.added : x.route === view)) && (!q || (x.id + x.title + x.rule).toLowerCase().includes(q.toLowerCase()))).forEach((x) =>
      m.set(x.group, [...(m.get(x.group) ?? []), x]),
    );
    return [...m];
  }, [q, view]);
  const count = (v: F) => (v === "all" ? SCENARIOS.length : v === "new" ? SCENARIOS.filter((x) => x.added).length : SCENARIOS.filter((x) => x.route === v).length);
  return (
    <div className="gallery">
      <div className="gallery-head">
        <div>
          <h1>BBA admissions · every screen</h1>
          <p className="muted">Applicant dashboard and application form for the UG (BBA) programme, rebuilt from the wireframe on the SSB design system. Click any card to open that exact state, then use ‹ › in the top bar to step through them. Cards marked <b>New</b> are states added beyond the wireframe.</p>
        </div>
        <div className="row">
          <div className="seg">
            {(["all", "/dashboard", "/application", "new"] as const).map((v) => (
              <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>
                {v === "all" ? "All" : v === "new" ? "New states" : VIEW[v][0]} · {count(v)}
              </button>
            ))}
          </div>
          <label className="searchbox">
            <MagnifyingGlass size={16} />
            <input placeholder="Search e.g. coupon, upload, booked" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
      </div>
      {groups.map(([g, list]) => (
        <section key={g} className="gal-group">
          <div className="gal-title">
            <h2>{g}</h2>
            <span className="muted">{list.length} state{list.length === 1 ? "" : "s"}</span>
          </div>
          <div className="gal-grid">
            {list.map((x) => (
              <button key={x.id} className={`gal-card${scenario === x.id ? " on" : ""}`} onClick={() => go(x.id)}>
                <div className="row between">
                  <span className="row" style={{ gap: 6 }}>
                    <span className="gal-id">{x.id}</span>
                    {x.added && <span className="new-pill"><Sparkle size={11} weight="fill" /> New</span>}
                  </span>
                  <span className="gal-view">{VIEW[x.route][1]} {VIEW[x.route][0]}</span>
                </div>
                <b>{x.title}</b>
                <span className="muted small">{x.rule}</span>
                <span className="gal-open">Open screen <ArrowRight size={14} weight="bold" /></span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="muted">No screens match “{q}”.</p>}
    </div>
  );
}
