"use client";
// AREA 4 · Academic details & uploads (60–65 + new). Also renders read-only when the application is submitted (91).
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowClockwise, ArrowRight, ArrowsClockwise, Camera, CheckCircle, Eye, FileImage, FilePdf, Info, Plus, Trash, UploadSimple, WarningCircle, X,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { fmt, sectionsDone, State } from "@/lib/model";
import {
  AcademicSlice, ACCEPT_ATTR, ACCEPT_EXT, anyUploading, BOARDS, boardLabel, CLASS_TITLE, ClassBlock, ClassId, dataOf, ENTRANCE, EntranceId,
  entranceError, errLabel, EXAM_MONTHS, ext, fileRequired, fmtBytes, fmtScore, MAX_BYTES, newFileId, Score, scoreError, scoreSuggestion, STATES,
  UploadFile, validate, fillAcademic,
} from "@/lib/slices/academic";
import { Btn, Card, Intro, KV, Notice, Tag } from "@/components/ui";
import { CtaBar } from "@/components/portal";

/** Object URLs for files picked in this session (fixtures have none → mock preview). */
const URLS = new Map<string, string>();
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
    <F id={id} label={label} req={req} opt={opt} err={err} help={help ?? (score.type === "pct" ? "As printed, e.g. 92.4" : `e.g. 9.2 out of ${score.outOf}`)}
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

// ---------- uploads ----------
const FileIc = ({ f }: { f: { mime: string } }) => (f.mime === "application/pdf" ? <FilePdf size={22} /> : <FileImage size={22} />);

function UploadField({ cid, readOnly }: { cid: ClassId; readOnly?: boolean }) {
  const { s, update } = useStore();
  const edit = useEdit();
  const a = s.academic;
  const up = a.cls[cid].upload;
  const f = up.file;
  const key = `${cid}.file`;
  const err = a.errors[key];
  const req = fileRequired(a, cid);
  const who = CLASS_TITLE[cid];
  const input = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const e = ext(file.name);
    const reason = !ACCEPT_EXT.includes(e) ? "wrong_type" : file.size === 0 ? "empty" : file.size > MAX_BYTES ? "too_large" : null;
    if (reason) {
      edit((x) => { x.cls[cid].upload.rejected = { name: file.name, bytes: file.size, reason }; x.cls[cid].upload.file = null; });
      return;
    }
    const id = newFileId();
    const url = URL.createObjectURL(file);
    URLS.set(id, url);
    const mime = e === "pdf" ? "application/pdf" : e === "png" ? "image/png" : "image/jpeg";
    edit((x) => {
      x.cls[cid].upload = { file: { id, name: file.name, bytes: file.size, mime, status: "uploading", progress: 0, tries: 0, at: null }, rejected: null, confirmRemove: false, removed: null };
    }, [key]);
    if (mime !== "application/pdf") {
      const img = new Image();
      img.onload = () => {
        if (Math.min(img.naturalWidth, img.naturalHeight) < 800)
          update((d) => { const g = d.academic.cls[cid].upload.file; if (g?.id === id) g.small = true; });
      };
      img.src = url;
    }
  };
  const browse = () => input.current?.click();

  const hidden = (
    <>
      <input ref={input} id={`file-${cid}`} type="file" accept={ACCEPT_ATTR} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </>
  );

  if (readOnly) {
    return f && f.status === "done" ? (
      <button type="button" className="ac-rofile" onClick={() => update((d) => { d.academic.preview = cid; })}>
        <FileIc f={f} /> {f.name} <span className="muted">· {fmtBytes(f.bytes)}</span> <Eye size={16} /> View
      </button>
    ) : (
      <span className="muted">Not uploaded</span>
    );
  }

  const label = cid === "c12" && a.cls.c12.status === "awaited" ? "Pre-board marksheet" : "Marksheet";
  const recentlyRemoved = !f && up.removed && s.now - up.removed.at < 8000;

  return (
    <div className={`field ac-f${err || up.rejected ? " err" : ""}`} id={`f-${key}`}>
      <label>
        {label}
        {req ? <span className="ac-req"> *</span> : <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>}
      </label>
      {hidden}
      {f ? (
        <div className={`ac-file${f.status === "error" ? " bad" : ""}`}>
          <span className={`ac-file-ic${f.status === "done" ? " ok" : f.status === "error" ? " bad" : ""}`}>
            {f.status === "done" ? <CheckCircle size={22} weight="fill" /> : f.status === "error" ? <WarningCircle size={22} weight="fill" /> : <FileIc f={f} />}
          </span>
          <div className="ac-file-txt">
            <b title={f.name}>{f.name}</b>
            {f.status === "uploading" ? (
              <>
                <span>{fmtBytes(f.bytes)} · Uploading… {Math.round(f.progress)}%</span>
                <div className="meter ac-meter" role="progressbar" aria-label={`Uploading ${f.name}`} aria-valuenow={Math.round(f.progress)} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: `${f.progress}%` }} />
                </div>
              </>
            ) : (
              <span>{fmtBytes(f.bytes)}{f.status === "done" && f.at ? ` · Uploaded ${fmt.time(f.at)} IST` : ""}</span>
            )}
          </div>
          {up.confirmRemove ? (
            <div className="ac-file-act ac-confirm">
              <span>Remove this file?</span>
              <Btn kind="danger" sm onClick={() => edit((x) => { const u = x.cls[cid].upload; if (u.file) u.removed = { file: u.file, at: s.now }; u.file = null; u.confirmRemove = false; })}>Remove</Btn>
              <Btn kind="secondary" sm onClick={() => update((d) => { d.academic.cls[cid].upload.confirmRemove = false; })}>Keep</Btn>
            </div>
          ) : (
            <div className="ac-file-act">
              {f.status === "uploading" && (
                <Btn kind="secondary" sm onClick={() => edit((x) => { x.cls[cid].upload.file = null; })}><X size={14} /> Cancel</Btn>
              )}
              {f.status === "error" && f.error === "failed" && (
                <>
                  <Tag tone="red">Failed</Tag>
                  <Btn kind="secondary" sm onClick={() => edit((x) => { const g = x.cls[cid].upload.file; if (g) { g.status = "uploading"; g.progress = 0; g.error = undefined; g.tries = Math.max(1, g.tries); } }, [key])}>
                    <ArrowClockwise size={14} /> Retry
                  </Btn>
                </>
              )}
              {f.status === "error" && f.error === "protected" && (
                <>
                  <Tag tone="red">Can&apos;t open</Tag>
                  <Btn kind="secondary" sm onClick={browse}><ArrowsClockwise size={14} /> Replace</Btn>
                </>
              )}
              {f.status === "done" && (
                <>
                  <Btn kind="ghost" sm aria-label={`View ${f.name}`} onClick={() => update((d) => { d.academic.preview = cid; })}><Eye size={16} /> <span className="ac-lbl">View</span></Btn>
                  <Btn kind="ghost" sm aria-label={`Replace ${f.name}`} onClick={browse}><ArrowsClockwise size={16} /> <span className="ac-lbl">Replace</span></Btn>
                </>
              )}
              {f.status !== "uploading" && (
                <Btn kind="ghost" sm className="ac-del" aria-label={`Remove ${f.name}`} onClick={() => update((d) => { d.academic.cls[cid].upload.confirmRemove = true; })}>
                  <Trash size={16} /> <span className="ac-lbl">Remove</span>
                </Btn>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {recentlyRemoved && (
            <div className="hint ac-undo">
              <Info size={16} /> <span>{up.removed!.file.name} removed.</span>
              <button type="button" className="linkbtn" onClick={() => edit((x) => { const u = x.cls[cid].upload; if (u.removed) { u.file = u.removed.file; u.removed = null; } }, [key])}>Undo</button>
            </div>
          )}
          <div
            className={`ac-drop${err || up.rejected ? " err" : ""}${drag ? " drag" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          >
            <span className={`ac-drop-ic${up.rejected ? " bad" : ""}`}>{up.rejected ? <WarningCircle size={26} weight="fill" /> : <UploadSimple size={26} />}</span>
            {up.rejected ? (
              <>
                <b>
                  {up.rejected.reason === "too_large"
                    ? `${up.rejected.name} is ${fmtBytes(up.rejected.bytes)}. The limit is 5 MB.`
                    : up.rejected.reason === "wrong_type"
                      ? `'.${ext(up.rejected.name) || "?"}' files can't be uploaded.`
                      : `${up.rejected.name} looks empty or damaged.`}
                </b>
                <span className="muted small">Accepted: PDF, JPG or PNG · up to 5 MB</span>
                <Btn kind="secondary" sm onClick={browse} aria-label={`Choose another file for ${who} marksheet`}>Choose another file</Btn>
              </>
            ) : (
              <>
                <b><span className="ac-desk">Drop your file here</span><span className="ac-mob">Choose a file</span></b>
                <span className="muted small"><span className="ac-desk">or attach it from your device</span><span className="ac-mob">from your files, photos or camera</span></span>
                <div className="row" style={{ justifyContent: "center" }}>
                  <Btn kind="secondary" sm onClick={browse} aria-label={`Upload ${who} ${label.toLowerCase()}`} aria-describedby={err ? `e-${key}` : undefined}>Browse files</Btn>
                  <Btn kind="secondary" sm className="ac-mob-btn" onClick={() => cam.current?.click()}><Camera size={14} /> Take photo</Btn>
                </div>
                <span className="muted small">PDF, JPG or PNG · up to 5 MB</span>
              </>
            )}
          </div>
        </>
      )}
      {up.rejected && !f ? (
        <span className="help ac-errmsg" id={`e-${key}`}>
          <WarningCircle size={14} weight="fill" />{" "}
          {up.rejected.reason === "too_large" ? "Try a PDF compressor, or take a clear photo instead." : up.rejected.reason === "wrong_type" ? "Upload a PDF, JPG or PNG." : "Choose another file."}
        </span>
      ) : f?.status === "error" ? (
        <span className="help ac-errmsg" id={`e-${key}`}>
          <WarningCircle size={14} weight="fill" />{" "}
          {f.error === "protected" ? "This PDF is password-protected. Remove the password, or upload a screenshot or photo instead." : "Upload failed. Check your connection and try again."}
        </span>
      ) : err ? (
        <span className="help ac-errmsg" id={`e-${key}`}><WarningCircle size={14} weight="fill" /> {err}</span>
      ) : f?.small ? (
        <span className="help ac-warn"><WarningCircle size={14} weight="fill" /> This photo looks small. Make sure the marks are readable.</span>
      ) : cid === "c11" && req ? (
        <span className="help">Required while your Class 12 results are awaited.</span>
      ) : null}
    </div>
  );
}

// ---------- preview dialog (62c) ----------
function PreviewModal() {
  const { s, update } = useStore();
  const cid = s.academic.preview;
  const f = cid ? s.academic.cls[cid].upload.file : null;
  const close = () => update((d) => { d.academic.preview = null; });
  useEffect(() => {
    if (!cid) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  if (!cid || !f) return null;
  const url = URLS.get(f.id);
  const c = s.academic.cls[cid];
  return (
    <div className="scrim" onClick={close}>
      <div className="modal ac-preview" role="dialog" aria-modal aria-label={`Preview ${f.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h3 style={{ fontSize: 16, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</h3>
          <button className="m-close ac-x" aria-label="Close preview" onClick={close}><X size={18} /></button>
        </div>
        <div className="ac-pv-body">
          {url && f.mime === "application/pdf" ? (
            <iframe src={url} title={f.name} />
          ) : url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={`${CLASS_TITLE[cid]} marksheet`} />
          ) : (
            <div className="ac-mock" aria-label="Marksheet preview">
              <b>{c.board === "CBSE" ? "Central Board of Secondary Education" : boardLabel(c) || "Board of Education"}</b>
              <span>{cid === "c10" ? "Secondary School Examination" : cid === "c11" ? "Class XI Annual Examination" : "Senior School Certificate Examination"} · Statement of marks</span>
              <span>Candidate: {s.student.name.toUpperCase()}</span>
              <div className="ac-mock-rows">
                {["English", "Mathematics", "Economics", "Accountancy", "Business Studies"].map((x, i) => (
                  <div key={x}><span>{x}</span><span>{[95, 97, 92, 94, 93][i]}</span></div>
                ))}
              </div>
              <span>Result: PASS · {fmtScore(c.score) || "—"}</span>
            </div>
          )}
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          {!s.app.submitted && (
            <Btn kind="secondary" onClick={() => { close(); setTimeout(() => document.getElementById(`file-${cid}`)?.click(), 0); }}><ArrowsClockwise size={16} /> Replace</Btn>
          )}
          <Btn onClick={close}>Close</Btn>
        </div>
      </div>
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

// ---------- read-only (submitted) ----------
function ReadOnly() {
  const { s, update } = useStore();
  const a = s.academic;
  const ent = ENTRANCE.filter((x) => a.entrance[x.id]);
  return (
    <>
      <Intro title="Academic details" sub="Your Class 10, 11 and 12 scores and marksheets." status="Submitted" tone="green" />
      <Notice tone="blue" title={s.app.submittedAt ? `Submitted on ${fmt.dt(s.app.submittedAt)} IST · view only` : "Submitted · view only"}>
        You can view your answers, but you can no longer change them. Need to correct something? Talk to your admissions counsellor.
      </Notice>
      {CLASSES.map((cid) => {
        const c = a.cls[cid];
        const rows: [React.ReactNode, React.ReactNode][] = [];
        if (cid === "c12" && c.status === "awaited") {
          rows.push(["Results", `Awaited · exams ${c.examMonth || "—"}`]);
          rows.push(["Pre-board score", fmtScore(c.pre) || "Not provided"]);
        } else rows.push(["Score", fmtScore(c.score) || "Not provided"]);
        rows.push(["Board", boardLabel(c) || "Not provided"]);
        rows.push([cid === "c12" && c.status === "awaited" ? "Pre-board marksheet" : "Marksheet", <UploadField key="f" cid={cid} readOnly />]);
        return (
          <Card key={cid} title={CLASS_TITLE[cid]}>
            <KV rows={rows} />
          </Card>
        );
      })}
      <Card title="Entrance scores">
        {ent.length ? <KV rows={ent.map((x) => [x.label, a.entrance[x.id]])} /> : <p className="muted">None added</p>}
      </Card>
      <PreviewModal />
      <CtaBar title="View only" sub={s.app.submittedAt ? `Submitted ${fmt.dt(s.app.submittedAt)} IST` : "Submitted"}>
        <Btn kind="secondary" onClick={() => { update((d) => { d.ui.section = "review"; }); document.querySelector(".content")?.scrollTo({ top: 0 }); }}>Back to summary</Btn>
      </CtaBar>
    </>
  );
}

// ---------- main screen ----------
export function AcademicScreen() {
  const { s, update } = useStore();
  const router = useRouter();
  const a = s.academic;
  const completed = a.status === "completed";
  const uploading = anyUploading(a);
  const [focusReq, setFocusReq] = useState(0);
  const pendingEl = useRef<HTMLElement | null>(null);
  const bypass = useRef(false);

  // Simulated upload progress (names containing "fail" fail once at ~60%; "password"/"locked" PDFs are unreadable).
  useEffect(() => {
    if (!uploading || s.app.submitted) return;
    const t = setInterval(() => {
      update((d) => {
        const x = d.academic;
        CLASSES.forEach((cid) => {
          const f = x.cls[cid].upload.file;
          if (!f || f.status !== "uploading") return;
          f.progress = Math.min(100, f.progress + 7);
          const n = f.name.toLowerCase();
          if (f.tries === 0 && n.includes("fail") && f.progress >= 60) {
            f.status = "error"; f.error = "failed"; f.tries = 1;
            d.ui.toast = { text: `Upload failed: ${f.name}. Try again.`, tone: "err" };
          } else if (f.progress >= 100) {
            f.tries += 1;
            if (f.mime === "application/pdf" && /password|protected|locked/.test(n)) { f.status = "error"; f.error = "protected"; }
            else { f.status = "done"; f.at = d.now; delete x.errors[`${cid}.file`]; }
            if (x.status === "completed") x.dirty = true;
            else x.save = { state: "saving", at: x.save.at };
          }
        });
      });
    }, 280);
    return () => clearInterval(t);
  }, [uploading, s.app.submitted, update]);

  // Autosave (simulated round trip).
  useEffect(() => {
    if (a.save.state !== "saving") return;
    const t = setTimeout(() => update((d) => { if (d.academic.save.state === "saving") d.academic.save = { state: "saved", at: d.now }; }), 700);
    return () => clearTimeout(t);
  }, [a.save.state, update]);

  // Move focus to the error summary after a failed save.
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
      const el = (e.target as HTMLElement).closest<HTMLElement>(".nav-back, button.tl-btn, button.ms-step, a.m-item");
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

  if (s.app.submitted) return <ReadOnly />;

  const fail = () => {
    setFocusReq((n) => n + 1);
  };

  const saveAndContinue = () => {
    if (uploading) return;
    const e = validate(a);
    if (Object.keys(e).length) {
      update((d) => { d.academic.errors = e; d.academic.summary = "client"; });
      fail();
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
    document.querySelector(".content")?.scrollTo({ top: 0 });
  };

  const saveChanges = (): boolean => {
    if (uploading) return false;
    const e = validate(a);
    if (Object.keys(e).length) {
      update((d) => { d.academic.errors = e; d.academic.summary = "client"; d.academic.guard = false; });
      fail();
      return false;
    }
    update((d) => {
      const x = d.academic;
      x.errors = {}; x.summary = "none"; x.dirty = false; x.guard = false;
      x.save = { state: "saved", at: d.now };
      x.saved = dataOf(x);
      d.ui.toast = { text: "Academic details saved." };
    });
    return true;
  };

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
    uploading ? <span>Wait for your marksheet to finish uploading</span>
    : a.summary === "server" && nErr ? <span className="ac-savefail">{nErr === 1 ? "1 answer isn't saved" : `${nErr} answers aren't saved`} – fix it above</span>
    : a.save.state === "saving" ? <span>Saving…</span>
    : a.save.state === "failed" ? (
      <span className="ac-savefail">
        Couldn&apos;t save –{" "}
        <button type="button" className="linkbtn ac-retry" onClick={() => update((d) => { d.academic.save = { state: "saving", at: d.academic.save.at }; })}>Retry</button>
      </span>
    )
    : a.save.state === "offline" ? <span className="ac-offline">Offline – changes will save when you&apos;re back online</span>
    : a.save.at ? <span><CheckCircle size={12} weight="fill" className="ac-okic" /> All changes saved · {fmt.time(a.save.at)} IST</span>
    : <span>Your answers save automatically as you go</span>;

  return (
    <>
      <Intro title="Academic details" sub="Enter your marks as they appear on your marksheet. Takes about 10 minutes." status={statusTag[0]} tone={statusTag[1]} />
      <ErrorSummary />
      {completed && a.dirty && (
        <Notice tone="amber" title="You have unsaved changes">
          Save changes to update your application, or discard them to keep what you last saved{a.save.at ? ` (${fmt.dt(a.save.at)} IST)` : ""}.
        </Notice>
      )}
      <div className="hint"><Info size={18} /> Use photos or PDFs under 5 MB. Clear phone photos are fine.</div>
      {!completed && (
        <div className="proto-fill" role="group" aria-label="Prototype control">
          <span>Prototype only</span>
          <Btn kind="secondary" sm onClick={() => update((d) => { fillAcademic(d); d.academic.save = { state: "saved", at: d.now }; })}>Fill with sample answers</Btn>
        </div>
      )}
      {CLASSES.map((cid) => <ClassCard key={cid} cid={cid} />)}
      <EntranceCard />
      {a.summary === "server" && Object.keys(a.errors).length > 0 && (
        <div className="notice t-red ac-bottom-err" role="status">
          <i className="dot" />
          <div><b>Some answers need fixing.</b><p>Check the highlighted field above, then save again.</p></div>
        </div>
      )}
      <PreviewModal />
      {a.guard && (
        <div className="scrim" onClick={() => update((d) => { d.academic.guard = false; })}>
          <div className="modal ac-guard" role="dialog" aria-modal aria-labelledby="ac-guard-t" onClick={(e) => e.stopPropagation()}>
            <h3 id="ac-guard-t" style={{ fontSize: 18 }}>Leave without saving?</h3>
            <p className="muted" style={{ fontSize: 14 }}>Your changes to Academic details haven&apos;t been saved.</p>
            <div className="row ac-guard-act">
              <Btn kind="ghost" onClick={() => update((d) => { d.academic.guard = false; })}>Stay</Btn>
              <Btn kind="secondary" onClick={() => { discard(true); proceed(); }}>Leave without saving</Btn>
              <Btn onClick={() => { if (saveChanges()) proceed(); }}>Save and leave</Btn>
            </div>
          </div>
        </div>
      )}
      {completed ? (
        a.dirty ? (
          <CtaBar title="You have unsaved changes" sub="Save to update your application">
            <Btn kind="secondary" onClick={() => discard()}>Discard</Btn>
            <Btn onClick={saveChanges} disabled={uploading} title={uploading ? "Wait for uploads to finish" : undefined}>{uploading ? "Uploading…" : "Save changes"}</Btn>
          </CtaBar>
        ) : (
          <CtaBar title="Academic details completed" sub={saveLine}>
            <Btn kind="secondary" disabled title="Nothing to save yet">Save changes</Btn>
            <Btn onClick={() => { update((d) => { d.ui.section = "extra"; }); document.querySelector(".content")?.scrollTo({ top: 0 }); }}>Next: Extracurriculars <ArrowRight size={14} /></Btn>
          </CtaBar>
        )
      ) : (
        <CtaBar title="Section 1 of 3 · Academic details" sub={saveLine}>
          <Btn onClick={saveAndContinue} disabled={uploading} title={uploading ? "Wait for uploads to finish" : undefined}>{uploading ? "Uploading…" : "Save & continue"}</Btn>
        </CtaBar>
      )}
    </>
  );
}
