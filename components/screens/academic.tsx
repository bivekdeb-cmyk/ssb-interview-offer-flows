"use client";
// AREA 3 · Academic details (60–65). v2: plain upload field, single Continue, Keep these ready from PROGRAM.
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, FileImage, FilePdf, Plus, UploadSimple, WarningCircle, X } from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { sectionsDone, State, fmt } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import {
  AcademicSlice, ACCEPT_ATTR, BOARDS, CLASS_TITLE, ClassId, dataOf, ENTRANCE, EntranceId,
  entranceError, errLabel, EXAM_MONTHS, ext, fileRequired, fmtBytes, newFileId, Score, scoreError, scoreSuggestion, STATES,
  validate, fillAcademic,
} from "@/lib/slices/academic";
import { Btn, Card, Intro, Notice } from "@/components/ui";
import { CtaBar } from "@/components/portal";
import { EditSaveBar } from "@/components/screens/extra";

const CLASSES: ClassId[] = ["c10", "c11", "c12"];

type Edit = (fn: (a: AcademicSlice, d: State) => void, clear?: string[]) => void;

function useEdit(): Edit {
  const { update } = useStore();
  return (fn, clear) =>
    update((d) => {
      const a = d.academic;
      fn(a, d);
      clear?.forEach((k) => delete a.errors[k]);
      if (!Object.keys(a.errors).length) a.summary = "none";
      if (a.status === "not_started") a.status = "in_progress";
      if (d.review.editing === "academic") return; // edit-from-Review: EditSaveBar owns save/cancel
      if (a.status === "completed") a.dirty = true;
      else a.save = { state: "saving", at: a.save.at };
    });
}

function goTo(key: string) {
  const el = document.getElementById(`f-${key}`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const focusable = el.querySelector<HTMLElement>("input:not([type=file]), select, button");
  setTimeout(() => focusable?.focus({ preventScroll: true }), 250);
}

// ---------- small field primitives ----------
function F({ id, label, req, opt, help, err, after, children }: { id: string; label: string; req?: boolean; opt?: boolean; help?: React.ReactNode; err?: string; after?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`field ac-f${err ? " err" : ""}`} id={`f-${id}`}>
      <label htmlFor={`i-${id}`}>
        {label}
        {req && <span className="ac-req"> *</span>}
        {opt && <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>}
      </label>
      {children}
      {err ? (
        <span className="help ac-errmsg" id={`e-${id}`}><WarningCircle size={14} weight="fill" /> {err}</span>
      ) : help ? (
        <span className="help" id={`h-${id}`}>{help}</span>
      ) : null}
      {after}
    </div>
  );
}
const aria = (id: string, err?: string) => ({ id: `i-${id}`, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `e-${id}` : `h-${id}` });

function ScoreInput({ id, label, score, err, req, opt, onChange, onBlur, help }: {
  id: string; label: string; score: Score; err?: string; req?: boolean; opt?: boolean; help?: string;
  onChange: (s: Score) => void; onBlur: () => void;
}) {
  const sug = err ? scoreSuggestion(score) : null;
  return (
    <F id={id} label={label} req={req} opt={opt} err={err} help={help ?? (score.type === "pct" ? "As printed on your marksheet" : `As printed, out of ${score.outOf}`)}
      after={sug ? <button type="button" className="linkbtn ac-sug" onClick={() => onChange({ ...score, value: sug })}>Use {sug}%</button> : null}>
      <div className="ac-score">
        <div className="seg ac-type" role="radiogroup" aria-label={`${label}: score type`}>
          {(["pct", "cgpa"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={score.type === t} className={score.type === t ? "on" : ""} onClick={() => onChange({ ...score, type: t })}>
              {t === "pct" ? "Percentage" : "CGPA"}
            </button>
          ))}
        </div>
        <div className="ac-num">
          <input
            {...aria(id, err)}
            inputMode="decimal"
            autoComplete="off"
            placeholder={score.type === "pct" ? "e.g. 92.4" : "e.g. 9.2"}
            value={score.value}
            onChange={(e) => onChange({ ...score, value: e.target.value.replace(/[^\d.]/g, "") })}
            onBlur={onBlur}
          />
          {score.type === "pct" && <span className="ac-suffix">%</span>}
        </div>
        {score.type === "cgpa" && (
          <label className="ac-outof">
            <span>out of</span>
            <select aria-label="CGPA out of" value={score.outOf} onChange={(e) => onChange({ ...score, outOf: e.target.value as Score["outOf"] })}>
              <option value="10">10</option>
              <option value="5">5</option>
              <option value="4">4</option>
            </select>
          </label>
        )}
      </div>
    </F>
  );
}


// ---------- upload (v2: plain field → file chip + remove) ----------
const FileIc = ({ mime }: { mime: string }) => (mime === "application/pdf" ? <FilePdf size={20} /> : <FileImage size={20} />);

function UploadField({ cid }: { cid: ClassId }) {
  const { s } = useStore();
  const edit = useEdit();
  const a = s.academic;
  const f = a.cls[cid].upload.file;
  const key = `${cid}.file`;
  const err = a.errors[key];
  const req = fileRequired(a, cid);
  const who = CLASS_TITLE[cid];
  const input = useRef<HTMLInputElement>(null);
  const label = cid === "c12" && a.cls.c12.status === "awaited" ? "Pre-board marksheet" : "Marksheet";

  const pick = (file: File | undefined) => {
    if (!file) return;
    const e = ext(file.name);
    const mime = e === "pdf" ? "application/pdf" : e === "png" ? "image/png" : "image/jpeg";
    edit((x, d) => { x.cls[cid].upload.file = { id: newFileId(), name: file.name, bytes: file.size, mime, status: "done", at: d.now }; }, [key]);
  };

  return (
    <div className={`field ac-f${err ? " err" : ""}`} id={`f-${key}`}>
      <label htmlFor={`file-${cid}`}>
        {label}
        {req ? <span className="ac-req"> *</span> : <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>}
      </label>
      <input ref={input} id={`file-${cid}`} type="file" accept={ACCEPT_ATTR} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      {f ? (
        <div className="ac-chip">
          <span className="ac-chip-ic"><FileIc mime={f.mime} /></span>
          <span className="ac-chip-txt"><b title={f.name}>{f.name}</b><span>{fmtBytes(f.bytes)}</span></span>
          <button type="button" className="ac-chip-x" aria-label={`Remove ${f.name}`} onClick={() => edit((x) => { x.cls[cid].upload.file = null; })}>
            <X size={16} />
          </button>
        </div>
      ) : (
        <button type="button" className={`ac-upbtn${err ? " err" : ""}`} onClick={() => input.current?.click()} aria-describedby={err ? `e-${key}` : undefined}>
          <UploadSimple size={18} /> Upload {who} {label.toLowerCase()}
        </button>
      )}
      {err ? (
        <span className="help ac-errmsg" id={`e-${key}`}><WarningCircle size={14} weight="fill" /> {err}</span>
      ) : cid === "c11" && req ? (
        <span className="help">Required while your Class 12 results are awaited.</span>
      ) : null}
    </div>
  );
}

// ---------- class card ----------
function BoardFields({ cid }: { cid: ClassId }) {
  const { s } = useStore();
  const edit = useEdit();
  const a = s.academic;
  const c = a.cls[cid];
  const e = a.errors;
  const same = cid !== "c10" && c.board && c.board === a.cls.c10.board && c.state === a.cls.c10.state;
  return (
    <div className="ac-stack">
      <F id={`${cid}.board`} label="Board" req err={e[`${cid}.board`]} help={same ? "Same as Class 10. Change it if different." : undefined}>
        <select
          {...aria(`${cid}.board`, e[`${cid}.board`])}
          value={c.board}
          onChange={(ev) =>
            edit((x) => {
              const v = ev.target.value;
              x.cls[cid].board = v;
              // Class 11/12 default to the Class 10 board (saves typing)
              if (cid === "c10") (["c11", "c12"] as ClassId[]).forEach((o) => { if (!x.cls[o].board) { x.cls[o].board = v; delete x.errors[`${o}.board`]; } });
            }, [`${cid}.board`])
          }
        >
          <option value="">Select an option</option>
          {BOARDS.map((b) => <option key={b}>{b}</option>)}
        </select>
      </F>
      {c.board === "State board" && (
        <F id={`${cid}.state`} label="State" req err={e[`${cid}.state`]}>
          <select {...aria(`${cid}.state`, e[`${cid}.state`])} value={c.state} onChange={(ev) => edit((x) => {
            x.cls[cid].state = ev.target.value;
            if (cid === "c10") (["c11", "c12"] as ClassId[]).forEach((o) => { if (x.cls[o].board === "State board" && !x.cls[o].state) x.cls[o].state = ev.target.value; });
          }, [`${cid}.state`])}>
            <option value="">Select a state or UT</option>
            {STATES.map((b) => <option key={b}>{b}</option>)}
          </select>
        </F>
      )}
      {c.board === "Other" && (
        <F id={`${cid}.boardOther`} label="Board name" req err={e[`${cid}.boardOther`]}>
          <input {...aria(`${cid}.boardOther`, e[`${cid}.boardOther`])} value={c.boardOther} placeholder="e.g. Board of Secondary Education, Nepal" onChange={(ev) => edit((x) => { x.cls[cid].boardOther = ev.target.value; }, ev.target.value.trim() ? [`${cid}.boardOther`] : [])} />
        </F>
      )}
    </div>
  );
}

function ClassCard({ cid }: { cid: ClassId }) {
  const { s, update } = useStore();
  const edit = useEdit();
  const a = s.academic;
  const c = a.cls[cid];
  const e = a.errors;
  const who = CLASS_TITLE[cid];
  const scoreKey = `${cid}.score`;

  const blurScore = (k: string, sc: Score, label: string) =>
    update((d) => {
      const m = scoreError(sc, label);
      if (m) d.academic.errors[k] = m;
      else if (d.academic.errors[k] && sc.value.trim()) delete d.academic.errors[k];
    });
  const changeScore = (k: string, sc: Score, set: (x: AcademicSlice) => void, label: string) =>
    edit((x) => {
      set(x);
      // clear as soon as the value becomes valid (don't flash new errors mid-typing)
      if (x.errors[k] && sc.value.trim() && !scoreError(sc, label)) delete x.errors[k];
    });

  if (cid === "c12") {
    return (
      <Card title={who}>
        <fieldset className={`field ac-f ac-radios${e["c12.status"] ? " err" : ""}`} id="f-c12.status" aria-describedby={e["c12.status"] ? "e-c12.status" : undefined}>
          <legend>Your Class 12 results <span className="ac-req">*</span></legend>
          {([["out", "I have my Class 12 results"], ["awaited", "I'm in Class 12, results awaited"]] as const).map(([v, t]) => (
            <label key={v} className={`ac-radio${c.status === v ? " on" : ""}`}>
              <input type="radio" name="c12status" checked={c.status === v} onChange={() => edit((x) => {
                x.cls.c12.status = v;
                ["c12.status", "c12.score", "c12.file", "c12.examMonth", "c12.pre", "c11.file"].forEach((k) => delete x.errors[k]);
              })} />
              {t}
            </label>
          ))}
          {e["c12.status"] && <span className="help ac-errmsg" id="e-c12.status"><WarningCircle size={14} weight="fill" /> {e["c12.status"]}</span>}
        </fieldset>
        {c.status === "out" && (
          <>
            <div className="ac-grid2">
              <ScoreInput id={scoreKey} label="Score" req score={c.score} err={e[scoreKey]} onBlur={() => blurScore(scoreKey, c.score, `your ${who}`)}
                onChange={(sc) => changeScore(scoreKey, sc, (x) => { x.cls.c12.score = sc; }, `your ${who}`)} />
              <BoardFields cid={cid} />
            </div>
            <UploadField cid={cid} />
          </>
        )}
        {c.status === "awaited" && (
          <>
            <Notice tone="blue" title="That's fine. You can apply now.">
              Share your Class 12 marksheet once results are out — we&apos;ll remind you by email and WhatsApp. Any offer will depend on your final Class 12 score.
            </Notice>
            <div className="ac-grid2">
              <F id="c12.examMonth" label="Expected board exam month" req err={e["c12.examMonth"]}>
                <select {...aria("c12.examMonth", e["c12.examMonth"])} value={c.examMonth} onChange={(ev) => edit((x) => { x.cls.c12.examMonth = ev.target.value; }, ["c12.examMonth"])}>
                  <option value="">Select an option</option>
                  {EXAM_MONTHS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </F>
              <BoardFields cid={cid} />
            </div>
            <div className="ac-grid2"><ScoreInput id="c12.pre" label="Pre-board / predicted score" opt score={c.pre} err={e["c12.pre"]} help="From your school's pre-board exam or predicted grades"
              onBlur={() => blurScore("c12.pre", c.pre, "your pre-board")} onChange={(sc) => changeScore("c12.pre", sc, (x) => { x.cls.c12.pre = sc; }, "your pre-board")} /></div>
            <UploadField cid={cid} />
          </>
        )}
      </Card>
    );
  }
  return (
    <Card title={who}>
      <div className="ac-grid2">
        <ScoreInput id={scoreKey} label="Score" req score={c.score} err={e[scoreKey]} onBlur={() => blurScore(scoreKey, c.score, `your ${who}`)}
          onChange={(sc) => changeScore(scoreKey, sc, (x) => { x.cls[cid].score = sc; }, `your ${who}`)} />
        <BoardFields cid={cid} />
      </div>
      <UploadField cid={cid} />
    </Card>
  );
}

function EntranceCard() {
  const { s, update } = useStore();
  const edit = useEdit();
  const a = s.academic;
  const open = a.showEntrance || ENTRANCE.some((x) => a.entrance[x.id]);
  if (!open) {
    return (
      <Card title="Entrance scores (optional)" sub="Have a JEE Main, SAT, CUET or IPMAT score? Add it — it's not required.">
        <Btn kind="secondary" style={{ alignSelf: "flex-start" }} onClick={() => update((d) => { d.academic.showEntrance = true; })}><Plus size={16} /> Add entrance scores</Btn>
      </Card>
    );
  }
  return (
    <Card title="Entrance scores (optional)" sub="Only add the ones you've taken.">
      <div className="ac-grid2">
        {ENTRANCE.map((x) => {
          const k = `ent.${x.id}`;
          const err = a.errors[k];
          return (
            <F key={x.id} id={k} label={x.label} help={x.help} err={err}>
              <input
                {...aria(k, err)}
                inputMode={x.id === "sat" || x.id === "ipmat" ? "numeric" : "decimal"}
                autoComplete="off"
                value={a.entrance[x.id]}
                onChange={(ev) => {
                  const v = ev.target.value.replace(/[^\d.]/g, "");
                  edit((y) => { y.entrance[x.id as EntranceId] = v; if (y.errors[k] && !entranceError(x.id, v)) delete y.errors[k]; });
                }}
                onBlur={() => update((d) => { const m = entranceError(x.id, d.academic.entrance[x.id]); if (m) d.academic.errors[k] = m; else delete d.academic.errors[k]; })}
              />
            </F>
          );
        })}
      </div>
    </Card>
  );
}

// ---------- error summary (61 / 63) ----------
function ErrorSummary() {
  const { s } = useStore();
  const a = s.academic;
  const keys = Object.keys(a.errors);
  if (a.summary === "none" || !keys.length) return null;
  const server = a.summary === "server";
  const n = keys.length;
  return (
    <div className="notice t-red ac-summary" role="alert" tabIndex={-1} id="ac-summary">
      <i className="dot" />
      <div>
        <b>{server ? `We couldn't save ${n === 1 ? "1 answer" : `${n} answers`}` : `${n === 1 ? "1 thing needs" : `${n} things need`} your attention`}</b>
        <p>{server ? "Fix the highlighted answer and save again. Everything else is saved." : "Fix these to continue. Your draft is saved."}</p>
        <ul className="ac-sumlist">
          {keys.map((k) => (
            <li key={k}>
              <button type="button" className="linkbtn" onClick={() => goTo(k)}>{errLabel(k)}</button>
              <span className="muted"> — {a.errors[k]}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------- keep these ready (from PROGRAM) ----------
function KeepReady() {
  return (
    <Card title="Keep these ready" sub="Having them at hand makes this a one-sitting job.">
      <ul className="ac-ready">
        {PROGRAM.application.keepReady.map((x) => <li key={x}><CheckCircle size={18} weight="fill" /> {x}</li>)}
      </ul>
    </Card>
  );
}

// ---------- main screen ----------
export function AcademicScreen() {
  const { s, update } = useStore();
  const router = useRouter();
  const a = s.academic;
  const completed = a.status === "completed";
  const [focusReq, setFocusReq] = useState(0);
  const pendingEl = useRef<HTMLElement | null>(null);
  const bypass = useRef(false);

  // Autosave (simulated round trip).
  useEffect(() => {
    if (a.save.state !== "saving") return;
    const t = setTimeout(() => update((d) => { if (d.academic.save.state === "saving") d.academic.save = { state: "saved", at: d.now }; }), 700);
    return () => clearTimeout(t);
  }, [a.save.state, update]);

  // Move focus to the error summary after a failed Continue.
  useEffect(() => {
    if (!focusReq) return;
    const el = document.getElementById("ac-summary");
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }, [focusReq]);

  // 65a: unsaved-changes guard for in-app navigation + browser close/refresh.
  useEffect(() => {
    if (!a.dirty || s.app.submitted) return;
    const onClick = (e: MouseEvent) => {
      if (bypass.current) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>(".nav-back, .ap-back, button.tl-btn, button.ms-step, a.m-item");
      if (!el || el.textContent?.includes("Academic details")) return;
      e.preventDefault();
      e.stopPropagation();
      pendingEl.current = el;
      update((d) => { d.academic.guard = true; d.ui.menu = false; });
    };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("beforeunload", onUnload); };
  }, [a.dirty, s.app.submitted, update]);

  // Escape closes the guard / save-confirm dialogs (same as Stay / Cancel).
  useEffect(() => {
    if (!a.guard && !a.confirmSave) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") update((d) => { d.academic.guard = false; d.academic.confirmSave = false; }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [a.guard, a.confirmSave, update]);

  const top = () => document.querySelector(".content")?.scrollTo({ top: 0 });
  const isEdit = s.review.editing === "academic";
  /** Edit-from-Review: block the save on errors; otherwise record the answers as saved (Cancel restores the snapshot). */
  const checkEdit = (): boolean => {
    const e = validate(a);
    if (Object.keys(e).length) {
      update((d) => { d.academic.errors = e; d.academic.summary = "client"; });
      setFocusReq((n) => n + 1);
      return false;
    }
    update((d) => { const x = d.academic; x.errors = {}; x.summary = "none"; x.dirty = false; x.saved = dataOf(x); x.save = { state: "saved", at: d.now }; });
    return true;
  };

  const cont = () => {
    const e = validate(a);
    if (Object.keys(e).length) {
      update((d) => { d.academic.errors = e; d.academic.summary = "client"; if (d.academic.status === "not_started") d.academic.status = "in_progress"; });
      setFocusReq((n) => n + 1);
      return;
    }
    update((d) => {
      const x = d.academic;
      x.errors = {}; x.summary = "none"; x.status = "completed"; x.completedAt = d.now; x.dirty = false;
      x.save = { state: "saved", at: d.now };
      x.saved = dataOf(x);
      d.ui.section = "extra";
      d.ui.toast = { text: `Academic details done. ${sectionsDone(d)} of 3.` };
    });
    top();
  };

  /** Validate, then save. Returns false if there are errors. */
  const commit = (after?: (d: State) => void): boolean => {
    const e = validate(a);
    if (Object.keys(e).length) {
      update((d) => { d.academic.errors = e; d.academic.summary = "client"; d.academic.guard = false; d.academic.confirmSave = false; });
      setFocusReq((n) => n + 1);
      return false;
    }
    update((d) => {
      const x = d.academic;
      x.errors = {}; x.summary = "none"; x.dirty = false; x.guard = false; x.confirmSave = false;
      x.save = { state: "saved", at: d.now };
      x.saved = dataOf(x);
      d.ui.toast = { text: "Changes saved" };
      after?.(d);
    });
    return true;
  };
  const askSave = () => {
    const e = validate(a);
    if (Object.keys(e).length) { commit(); return; }
    update((d) => { d.academic.confirmSave = true; });
  };
  // After saving an edit: back to the review if every section is done (edit-from-review flow).
  const saveConfirmed = () => { if (commit((d) => { if (sectionsDone(d) === 3) d.ui.section = "review"; })) top(); };

  const discard = (quiet?: boolean) =>
    update((d) => {
      const x = d.academic;
      if (x.saved) { const c = JSON.parse(JSON.stringify(x.saved)); x.cls = c.cls; x.entrance = c.entrance; }
      x.errors = {}; x.summary = "none"; x.dirty = false; x.guard = false;
      if (!quiet) d.ui.toast = { text: "Changes discarded." };
    });

  const proceed = () => {
    const el = pendingEl.current;
    pendingEl.current = null;
    if (el && document.contains(el)) {
      bypass.current = true;
      el.click();
      bypass.current = false;
    } else router.push("/dashboard");
  };

  const statusTag: [string, "green" | "blue" | "gray" | "amber"] = completed ? (a.dirty ? ["Unsaved changes", "amber"] : ["Completed", "green"]) : a.status === "in_progress" ? ["In progress", "blue"] : ["Not started", "gray"];

  const nErr = Object.keys(a.errors).length;
  const saveLine =
    a.summary === "server" && nErr ? <span className="ac-savefail">{nErr === 1 ? "1 answer isn't saved" : `${nErr} answers aren't saved`} – fix it above</span>
    : a.save.state === "saving" ? <span>Saving…</span>
    : a.save.state === "failed" ? (
      <span className="ac-savefail">
        Couldn&apos;t save –{" "}
        <button type="button" className="linkbtn ac-retry" onClick={() => update((d) => { d.academic.save = { state: "saving", at: d.academic.save.at }; })}>Retry</button>
      </span>
    )
    : a.save.at ? <span><CheckCircle size={12} weight="fill" className="ac-okic" /> All changes saved · {fmt.time(a.save.at)} IST</span>
    : <span>Your answers save automatically as you go</span>;

  return (
    <>
      <Intro title="Academic details" sub={completed ? "Edit any answer below, then save to update your application." : "Enter your marks as they appear on your marksheet. Takes about 10 minutes."} status={statusTag[0]} tone={statusTag[1]} />
      <ErrorSummary />
      {completed && a.dirty && !isEdit && (
        <Notice tone="amber" title="You have unsaved changes">
          Save changes to update your application, or discard them to keep what you last saved.
        </Notice>
      )}
      {!completed && <KeepReady />}
      {!completed && (
        <div className="proto-fill" role="group" aria-label="Prototype control">
          <span>Prototype only</span>
          <Btn kind="secondary" sm onClick={() => update((d) => { fillAcademic(d); d.academic.save = { state: "saved", at: d.now }; })}>Fill with sample answers</Btn>
        </div>
      )}
      {CLASSES.map((cid) => <ClassCard key={cid} cid={cid} />)}
      <EntranceCard />
      {a.summary === "server" && nErr > 0 && (
        <div className="notice t-red ac-bottom-err" role="status">
          <i className="dot" />
          <div><b>Some answers need fixing.</b><p>Check the highlighted field above, then continue again.</p></div>
        </div>
      )}
      {a.guard && (
        <div className="scrim" onClick={() => update((d) => { d.academic.guard = false; })}>
          <div className="modal ac-guard" role="dialog" aria-modal aria-labelledby="ac-guard-t" onClick={(e) => e.stopPropagation()}>
            <h3 id="ac-guard-t" style={{ fontSize: 18 }}>Leave without saving?</h3>
            <p className="muted" style={{ fontSize: 14 }}>Your changes to Academic details haven&apos;t been saved.</p>
            <div className="row ac-guard-act">
              <Btn kind="ghost" onClick={() => update((d) => { d.academic.guard = false; })}>Stay</Btn>
              <Btn kind="secondary" onClick={() => { discard(true); proceed(); }}>Leave without saving</Btn>
              <Btn autoFocus onClick={() => { if (commit()) proceed(); }}>Save and leave</Btn>
            </div>
          </div>
        </div>
      )}
      {a.confirmSave && !isEdit && (
        <div className="scrim" onClick={() => update((d) => { d.academic.confirmSave = false; })}>
          <div className="modal ac-guard" role="dialog" aria-modal aria-labelledby="ac-save-t" onClick={(e) => e.stopPropagation()}>
            <h3 id="ac-save-t" style={{ fontSize: 18 }}>Save changes to Academic details?</h3>
            <p className="muted" style={{ fontSize: 14 }}>Your application will be updated with these answers.</p>
            <div className="row ac-guard-act">
              <Btn kind="secondary" onClick={() => update((d) => { d.academic.confirmSave = false; })}>Cancel</Btn>
              <Btn autoFocus onClick={saveConfirmed}>Save changes</Btn>
            </div>
          </div>
        </div>
      )}
      {isEdit ? (
        <EditSaveBar section="academic" validate={checkEdit} />
      ) : completed ? (
        a.dirty ? (
          <CtaBar title="You have unsaved changes" sub="Save to update your application">
            <Btn kind="secondary" onClick={() => discard()}>Discard</Btn>
            <Btn onClick={askSave}>Save changes</Btn>
          </CtaBar>
        ) : (
          <CtaBar title="Academic details completed" sub={saveLine}>
            <Btn onClick={() => { update((d) => { d.ui.section = sectionsDone(d) === 3 ? "review" : "extra"; }); top(); }}>
              {sectionsDone(s) === 3 ? "Back to review" : "Next: Extracurriculars"} <ArrowRight size={14} />
            </Btn>
          </CtaBar>
        )
      ) : (
        <CtaBar title="Section 1 of 3 · Academic details" sub={saveLine}>
          <Btn onClick={cont}>Continue <ArrowRight size={14} /></Btn>
        </CtaBar>
      )}
    </>
  );
}
