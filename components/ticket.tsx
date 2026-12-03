"use client";
// Shared "ticket" hero used by the booked info session and the test step.
// Layout: header (eyebrow + status) → body (details left, timer panel right) → perforated footer band for the key rule.
import React from "react";
import { Info } from "@phosphor-icons/react";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** Segmented timer. Numbers and labels sit in a 2-row grid so separators line up with the digits only. */
export function TicketTimer({ to, now, label }: { to: number; now: number; label: string }) {
  const ms = Math.max(0, to - now);
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR), m = Math.floor((ms % HOUR) / MIN), s = Math.floor((ms % MIN) / 1000);
  const parts: [number, string][] = d > 0 ? [[d, d === 1 ? "day" : "days"], [h, "hrs"], [m, "min"]] : [[h, "hrs"], [m, "min"], [s, "sec"]];
  return (
    <div className="tk-timer" role="timer" aria-label={`${label}: ${parts.map(([v, l]) => `${v} ${l}`).join(", ")}`}>
      {parts.map(([v, l], i) => (
        <React.Fragment key={l}>
          {i > 0 && <span className="tk-sep" aria-hidden>:</span>}
          <span className="tk-num" aria-hidden>{String(v).padStart(2, "0")}</span>
        </React.Fragment>
      ))}
      {parts.map(([, l], i) => (
        <React.Fragment key={`l-${l}`}>
          {i > 0 && <span aria-hidden />}
          <span className="tk-unit" aria-hidden>{l}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

export function Ticket({
  eyebrow, status, title, sub, children, actions, panel, foot, tone, label,
}: {
  eyebrow: string;
  status?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** Extra detail rows under the title (host, meta…). */
  children?: React.ReactNode;
  actions?: React.ReactNode;
  /** Right-hand timer panel. */
  panel?: { label: string; body: React.ReactNode; caption?: React.ReactNode; urgent?: boolean };
  /** Key rule shown in the perforated footer band. */
  foot?: { title: React.ReactNode; text?: React.ReactNode };
  tone?: "live";
  label: string;
}) {
  return (
    <section className={`tk${tone ? ` is-${tone}` : ""}`} aria-label={label}>
      <div className="tk-body">
        <div className="tk-main">
          <div className="tk-head">
            <span className="tk-eyebrow">{eyebrow}</span>
            {status && <span className="tk-status">{status}</span>}
          </div>
          <div className="tk-title">
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          {children}
          {actions && <div className="tk-acts">{actions}</div>}
        </div>
        {panel && (
          <div className={`tk-panel${panel.urgent ? " urgent" : ""}`}>
            <span className="tk-panel-lbl">{panel.label}</span>
            {panel.body}
            {panel.caption && <p className="tk-panel-cap">{panel.caption}</p>}
          </div>
        )}
      </div>
      {foot && (
        <div className="tk-foot">
          <span className="tk-foot-ic"><Info size={18} weight="bold" /></span>
          <p><b>{foot.title}</b>{foot.text && <> {foot.text}</>}</p>
        </div>
      )}
    </section>
  );
}
