"use client";
import { useMemo, useState } from "react";
import { ArrowRight, ArrowSquareOut, CaretDown, ClipboardText, MagnifyingGlass, Sparkle, UserCircle } from "@phosphor-icons/react";
import { SCENARIOS } from "@/lib/scenarios";
import type { Scenario } from "@/lib/model";
import { useGo } from "@/components/chrome";
import { useStore } from "@/lib/store";

const VIEW: Record<Scenario["route"], [string, React.ReactNode]> = {
  "/dashboard": ["Dashboard", <UserCircle key="l" size={14} />],
  "/application": ["Application", <ClipboardText key="a" size={14} />],
};

type F = "all" | "v2" | Scenario["route"];
const isV2 = (x: Scenario) => /^v2(\.1)?:/.test(x.rule);
const ruleText = (x: Scenario) => x.rule.replace(/^v2(\.1)?:\s*/, "");

/** Summary of the design-review decisions (Ajay × Suryam), by area. */
const CHANGES: [string, string[]][] = [
  ["Business decisions (round 2)", [
    "Info session stays a hard requirement (attend + minimum attendance) until at least end of December",
    "Left before the minimum attendance → book another slot, same as a missed session",
    "Test deadline: 7 days from the info session · after it, pay ₹200 once to extend by 7 days, then counsellor",
    "No test retake (same as SSB PGP)",
  ]],
  ["Everywhere", [
    "Multi-program: copy and per-program content come from one config, no program name hardcoded",
    "Top bar: “Talk to us” menu with Request a callback, Call, WhatsApp, Email · profile menu has Settings and Log out",
    "Sidebar: progress only (no brochure, no Application ID)",
    "No deadline on the application · the test has a 7-day deadline (business decision)",
  ]],
  ["Info session", [
    "Format line shown once (Online · Drona · 30 min · English) · sessions run on Drona, no Zoom IDs",
    "Next 2 slots, “Show more slots” up to 5 · time most prominent · no seats left / slot filled",
    "Brochure moves to the banner · no host info before booking",
    "Booked: countdown card, Join and Copy link disabled until 15 min before",
    "Reschedule without a cap, with a confirm step · missed session reopens slots · no recordings",
    "Attended / joined / confirming screens removed: the applicant moves on automatically",
  ]],
  ["Test", [
    "Duration, 7-day window and status · “Before you start” HireTest instructions",
    "Start test opens HireTest directly · practice test is a system-compatibility check",
    "Passed moves you to the application · failed shows Talk to counsellor (callback popup)",
  ]],
  ["Application", [
    "Separate page with Back to Dashboard · persistent “You've qualified the test” banner",
    "Plain uploads, plain Continue · no Application ID, max-5, upload hints or errors",
    "Video essay on VideoAsk · Review with Edit per section and a save confirmation",
    "Submit lands on the dashboard: “Application completed” · read-only afterwards",
  ]],
  ["Fee", [
    "Amount + coupon field, Razorpay as is · SSB500 works, anything else is “Invalid coupon”",
    "After paying: a simple “All set · Paid” screen (no coupon, no score)",
  ]],
  ["Removed", [
    "Add to calendar, Share with parent, Reminders",
    "Payment cancelled, 100% coupon, coupon not for this program, expired coupon, ask a parent to pay",
    "Test result pending, retakes · upload error and read-only states",
  ]],
];

export default function ScreensPage() {
  const go = useGo();
  const { scenario } = useStore();
  const [q, setQ] = useState("");
  const [view, setView] = useState<F>("all");
  const [open, setOpen] = useState(true);
  const groups = useMemo(() => {
    const m = new Map<string, Scenario[]>();
    SCENARIOS.filter((x) => (view === "all" || (view === "v2" ? isV2(x) : x.route === view)) && (!q || (x.id + x.title + x.rule).toLowerCase().includes(q.toLowerCase()))).forEach((x) =>
      m.set(x.group, [...(m.get(x.group) ?? []), x]),
    );
    return [...m];
  }, [q, view]);
  const count = (v: F) => (v === "all" ? SCENARIOS.length : v === "v2" ? SCENARIOS.filter(isV2).length : SCENARIOS.filter((x) => x.route === v).length);
  return (
    <div className="gallery">
      <div className="gallery-head">
        <div>
          <h1>UG admissions · v2 (post design review)</h1>
          <p className="muted">Applicant dashboard and application form, updated with the decisions from the design review. Click any card to open that exact state, then use ‹ › in the top bar to step through them. Cards tagged <b>Changed in v2</b> were added or changed in this round.</p>
          <a className="v1-callout" href="/ug-admissions" target="_blank" rel="noreferrer">
            <span><b>Compare with v1</b> · the prototype before the design review</span> <ArrowSquareOut size={16} />
          </a>
        </div>
        <div className="row">
          <div className="seg">
            {(["all", "/dashboard", "/application", "v2"] as const).map((v) => (
              <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>
                {v === "all" ? "All" : v === "v2" ? "Changed in v2" : VIEW[v][0]} · {count(v)}
              </button>
            ))}
          </div>
          <label className="searchbox">
            <MagnifyingGlass size={16} />
            <input placeholder="Search e.g. coupon, upload, booked" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
      </div>

      <section className={`v2-changes${open ? " open" : ""}`}>
        <button className="v2-changes-hd" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Sparkle size={16} weight="fill" /> <b>What changed in v2</b> <span className="muted small">Decisions from the design review, by area</span>
          <CaretDown size={14} className="v2-caret" />
        </button>
        {open && (
          <div className="v2-changes-grid">
            {CHANGES.map(([area, list]) => (
              <div key={area} className={area.startsWith("Business") ? "v2-dec" : undefined}>
                <h4>{area}</h4>
                <ul>{list.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {groups.map(([g, list]) => (
        <section key={g} className="gal-group">
          <div className="gal-title">
            <h2>{g}</h2>
            <span className="muted">{list.length} state{list.length === 1 ? "" : "s"}</span>
          </div>
          <div className="gal-grid">
            {list.map((x) => (
              <button key={x.id} className={`gal-card${scenario === x.id ? " on" : ""}`} onClick={() => go(x.id)}>
                <span className="row" style={{ gap: 6 }}>
                  <span className="gal-id">{x.id}</span>
                  {isV2(x) && <span className="new-pill"><Sparkle size={11} weight="fill" /> Changed in v2</span>}
                </span>
                <b>{x.title}</b>
                <span className="muted small">{ruleText(x)}</span>
                <span className="gal-foot">
                  <span className="gal-open">Open screen <ArrowRight size={14} weight="bold" /></span>
                  <span className="gal-view">{VIEW[x.route][1]} {VIEW[x.route][0]}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="muted">No screens match “{q}”.</p>}
    </div>
  );
}
