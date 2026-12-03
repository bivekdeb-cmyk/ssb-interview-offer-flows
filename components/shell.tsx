"use client";
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { SCENARIOS } from "@/lib/scenarios";
import { Overlays, Panel, TopNav } from "./chrome";

/** Full-window app frame: the page never scrolls, only inner panes do. */
function Stage({ children }: { children: React.ReactNode }) {
  return <div className="stage">{children}</div>;
}

/** Keeps the navbar's right edge aligned with the content column (offset by the content scrollbar width). */
function useScrollbarSync() {
  useEffect(() => {
    const sync = () => {
      const c = document.querySelector<HTMLElement>(".content");
      document.documentElement.style.setProperty("--sbw", `${c ? c.offsetWidth - c.clientWidth : 0}px`);
    };
    sync();
    const ro = new ResizeObserver(sync);
    const c = document.querySelector(".content");
    if (c) ro.observe(c);
    window.addEventListener("resize", sync);
    return () => { ro.disconnect(); window.removeEventListener("resize", sync); };
  });
}

const PHONE_W = 426;
const PHONE_H = 898;

/** 390×844 phone frame that runs the same app at a real mobile viewport. */
function Phone() {
  const path = usePathname();
  const router = useRouter();
  const { pending, consumePending } = useStore();
  const [src, setSrc] = useState<string | null>(null);

  // Walkthrough / edge-case clicks in the toolbar load that screen inside the phone.
  useEffect(() => {
    const sc = pending ? SCENARIOS.find((x) => x.id === pending.id) : null;
    if (pending && sc) {
      if (sc.route === path) {
        setSrc(`${path}?frame=1&screen=${sc.id}&k=${pending.n}`);
        consumePending();
      }
      return;
    }
    // Plain navigation (top-bar views): keep the phone's state, just change its page.
    const fw = document.querySelector<HTMLIFrameElement>("iframe.mframe")?.contentWindow;
    let framePath: string | null = null;
    try { framePath = fw?.location.pathname ?? null; } catch {}
    setSrc((cur) => (cur && framePath === path ? cur : `${path}?frame=1`));
  }, [path, pending, consumePending]);

  // Follow navigation that happens inside the phone (e.g. tapping a flow-map box).
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ug-path") return;
      if (e.data.path && e.data.path !== window.location.pathname) router.replace(e.data.path);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [router]);

  const { s } = useStore();
  const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: false }).format(s.now);
  const host = "admissions.scaler.com";
  const url = `${host}/ug${path === "/" ? "" : path}`;
  // Render the phone at its true size (402pt-wide viewport) and scale the whole device down to fit,
  // so the page inside always lays out at a real phone width instead of a squeezed one.
  const wrap = React.useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = wrap.current?.parentElement;
    if (!el) return;
    const fit = () => {
      const cs = getComputedStyle(el);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 32; // caption
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setK(Math.max(0.5, Math.min(1, h / PHONE_H, w / PHONE_W)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="phone-wrap" ref={wrap}>
      <div className="iphone-fit" style={{ width: PHONE_W * k, height: PHONE_H * k }}>
      <div className="iphone" aria-label="iPhone 17 Pro preview" style={{ transform: `scale(${k})` }}>
        <span className="ib ib-action" /><span className="ib ib-volup" /><span className="ib ib-voldn" /><span className="ib ib-power" /><span className="ib ib-cam" />
        <div className="iscreen">
          <div className="istatus" aria-hidden>
            <span className="is-time">{time}</span>
            <span className="island" />
            <span className="is-icons">
              <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
              <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.2 10.2 0 0 0 8 .4 10.2 10.2 0 0 0 .8 3.3L2 4.6a8.4 8.4 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.7 6.7 0 0 0 8 4a6.7 6.7 0 0 0-4.6 1.8l1.2 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.5c-.4 0-.8.2-1.1.4L8 11l1.1-1.3c-.3-.2-.7-.4-1.1-.4Z"/></svg>
              <span className="batt"><i /></span>
            </span>
          </div>
          <div className="iview">{src && <iframe className="mframe" src={src} title="Mobile web preview" />}</div>
          <div className="isafari" aria-hidden>
            <div className="ibar">
              <span className="ib-aa">ᴀA</span>
              <span className="ib-url">
                <svg width="10" height="12" viewBox="0 0 10 12"><path d="M2 5V3.5a3 3 0 0 1 6 0V5h.5c.8 0 1.5.7 1.5 1.5v4c0 .8-.7 1.5-1.5 1.5h-7C.7 12 0 11.3 0 10.5v-4C0 5.7.7 5 1.5 5H2Zm1.3 0h3.4V3.5a1.7 1.7 0 0 0-3.4 0V5Z"/></svg>
                {url}
              </span>
              <svg className="ib-reload" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M12.5 1.5v3h-3"/></svg>
            </div>
            <div className="itools">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7"/></svg>
              <svg className="dim" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7"/></svg>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5Z"/><path d="M12 6v13.5"/></svg>
              <span className="itabs"><b>3</b></span>
            </div>
            <span className="ihome" />
          </div>
        </div>
      </div>
      </div>
      <div className="phone-cap">iPhone 17 Pro · Safari · 402 × 874</div>
    </div>
  );
}

/** Inside the phone: report page changes to the parent toolbar. */
function FramePathReporter() {
  const path = usePathname();
  useEffect(() => {
    try { window.parent.postMessage({ type: "ug-path", path }, window.location.origin); } catch {}
  }, [path]);
  return null;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { panel, device, inFrame } = useStore();
  const path = usePathname();
  useScrollbarSync();

  if (inFrame) {
    return (
      <Stage>
        <FramePathReporter />
        <div className="page">
          <main className="main" key={path}>{children}</main>
        </div>
        <Overlays />
      </Stage>
    );
  }

  const mobile = device === "mweb";
  return (
    <Stage>
      <TopNav />
      <div className="page">
        {mobile ? (
          <main className="main phone-stage"><Phone /></main>
        ) : (
          <main className="main" key={path}>{children}</main>
        )}
        {panel && <Panel />}
      </div>
      {!mobile && <Overlays />}
    </Stage>
  );
}
