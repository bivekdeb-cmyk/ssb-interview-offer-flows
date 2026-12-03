"use client";
// AREA 2 · Test / SSAT (v2: HireTest, no deadlines).
import React from "react";
import {
  ArrowRight, ArrowSquareOut, Check, CheckCircle, Compass, Exam, Headset, Hourglass, Laptop, Monitor, ShieldCheck, SpeakerSlash, Webcam, WifiHigh,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, fmt, toast } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import { SSAT_MIN, runPractice, ssatResult, startSsat } from "@/lib/slices/ssat";
import { Btn, Card, Intro, Notice } from "@/components/ui";
import { CtaBar } from "@/components/portal";

const T = PROGRAM.test;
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
  const head: Record<typeof st, [string, string, "green" | "blue" | "gray"]> = {
    not_started: [`A ${SSAT_MIN}-minute online test. Take it whenever you're ready.`, "Not started", "gray"],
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

/** Duration · Window · Status — nothing else (no deadline, no countdown). */
function Details({ status, done }: { status: string; done?: boolean }) {
  return (
    <section className="card">
      <dl className="ss-kv">
        <dt>Duration</dt><dd>{SSAT_MIN} minutes, one sitting</dd>
        {!done && <><dt>Window</dt><dd>{T.window}</dd></>}
        <dt>Status</dt><dd>{status}</dd>
      </dl>
    </section>
  );
}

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
  const { update } = useStore();
  const start = () => update(startSsat);
  return (
    <>
      <div className="ss-mobile-only">
        <Notice tone="blue" title="Take the test on a laptop or desktop">The test needs a camera and screen sharing, which phones don&apos;t support.</Notice>
      </div>
      <section className="hero ss-hero">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <span className="hero-ic"><Exam size={24} /></span>
          <div>
            <div className="when">Take it anytime, any day</div>
            <div style={{ opacity: 0.9 }}>{SSAT_MIN} minutes, one sitting · {T.sections.join(" · ")}</div>
          </div>
        </div>
        <div className="row">
          <Btn kind="light" onClick={start}><ArrowSquareOut size={16} /> Start test</Btn>
        </div>
        <div className="note">The test opens in a new tab. The timer starts as soon as it opens and can&apos;t be paused.</div>
      </section>
      <PracticeBanner />
      <Details status="Not started" />
      <BeforeYouStart />
      <CtaBar title={TITLE} sub={`${SSAT_MIN} min · take it anytime`}>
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
      <Details status="Qualified" done />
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
            <p className="sub">We know this is disappointing. Your counsellor can walk you through what you can do next.</p>
          </div>
        </div>
        <div className="row ss-done-act"><Btn onClick={talk}><Headset size={16} /> Talk to counsellor</Btn></div>
      </section>
      <Details status="Not qualified" done />
      <CtaBar title={TITLE} sub="Not qualified">
        <Btn onClick={talk}><Headset size={16} /> Talk to counsellor</Btn>
      </CtaBar>
    </>
  );
}
