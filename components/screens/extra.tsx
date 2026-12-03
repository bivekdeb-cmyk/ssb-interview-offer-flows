"use client";
// AREA 4 (v2) · Extracurriculars (66–68), video essay on VideoAsk (70–72), review & submit (80–82), read-only after submit (90–91).
import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise, ArrowRight, CheckCircle, CircleNotch, Eye, FileText, GraduationCap, Lightbulb,
  PencilSimple, Play, Plus, Pause, Record, Stop, Trash, Trophy, UploadSimple, VideoCamera, WarningCircle, X,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, SECTIONS, SectionId, fmt, toast, modal } from "@/lib/model";
import { PROGRAM } from "@/lib/program";
import * as Acad from "@/lib/slices/academic";
import {
  Achievement, Proof, LEVELS, CATEGORIES, YEARS, LIMITS, DEMO_ACH, blankAchievement, achFilled, achHasError, validateExtra, extraItems,
  VIDEO_MAX_SEC, UPLOAD_MS, mmss, fillExtra,
} from "@/lib/slices/extra";
import { Btn, Card, Intro, Notice, Tag } from "../ui";
import { CtaBar } from "../portal";

const CAM = "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=900&q=70";

const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} MB` : `${n} KB`);
const scrollTop = () => document.querySelector(".content")?.scrollTo({ top: 0 });
const focusId = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus({ preventScroll: true });
};
const secTitle = (id: SectionId) => SECTIONS.find((x) => x.id === id)?.title ?? "";

/** Confirm dialog (desktop modal · mobile bottom sheet). Esc closes unless busy. */
function Dialog({ title, children, actions, onClose, busy }: { title: string; children: React.ReactNode; actions: React.ReactNode; onClose: () => void; busy?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  // Move focus into the dialog on open; hand it back to the trigger on close.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => { if (prev && document.contains(prev)) prev.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className="scrim x-scrim" onClick={busy ? undefined : onClose}>
      <div ref={box} tabIndex={-1} className="modal x-dialog" role="dialog" aria-modal aria-labelledby="x-dlg-t" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <h3 id="x-dlg-t" style={{ fontSize: 18 }}>{title}</h3>
          <button className="x-icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><X size={18} /></button>
        </div>
        {children}
        <div className="x-dlg-act">{actions}</div>
      </div>
    </div>
  );
}

// ===========================================================================
// Edit from Review (shared): Cancel / Save changes → "Save changes to X?" → back to Review.
// Exported so Academic details can use the same bar when `s.review.editing === "academic"`.
// ===========================================================================
export function backToReview(d: State, saved: boolean) {
  const id = d.review.editing;
  if (!saved && id && d.review.snap) (d as unknown as Record<string, unknown>)[id] = JSON.parse(d.review.snap);
  d.review.editing = null;
  d.review.saveAsk = false;
  d.review.snap = null;
  d.ui.section = "review";
  if (saved) toast(d, `Changes saved · ${id ? secTitle(id) : "section"} updated`);
}

/** Sticky bar + confirmation used while a section is opened from Review. `validate` returns false to block the save. */
export function EditSaveBar({ section, validate }: { section: SectionId; validate?: () => boolean }) {
  const { s, update } = useStore();
  const title = secTitle(section);
  const ask = () => { if (validate && !validate()) return; update((d) => { d.review.saveAsk = true; }); };
  return (
    <>
      <CtaBar title={`Editing · ${title}`} sub="Your changes apply only after you save">
        <Btn kind="secondary" onClick={() => { update((d) => backToReview(d, false)); scrollTop(); }}>Cancel</Btn>
        <Btn onClick={ask}><CheckCircle size={16} /> Save changes</Btn>
      </CtaBar>
      {s.review.saveAsk && (
        <Dialog
          title={`Save changes to ${title}?`}
          onClose={() => update((d) => { d.review.saveAsk = false; })}
          actions={<>
            <Btn kind="secondary" onClick={() => update((d) => { d.review.saveAsk = false; })}>Keep editing</Btn>
            <Btn onClick={() => { update((d) => backToReview(d, true)); scrollTop(); }}>Save changes</Btn>
          </>}
        >
          <p className="muted" style={{ fontSize: 14 }}>Your updated {title.toLowerCase()} will replace what you had before. You&apos;ll go back to Review and submit.</p>
        </Dialog>
      )}
    </>
  );
}

function EditingNotice({ section }: { section: SectionId }) {
  return <Notice tone="blue" title={`Editing ${secTitle(section).toLowerCase()}`}>Make your changes, then save to go back to Review and submit.</Notice>;
}

// ===========================================================================
// Extracurriculars (66–68)
// ===========================================================================
type TextKey = "title" | "role" | "level" | "category" | "year" | "desc";

export function ExtraScreen() {
  const { s } = useStore();
  return s.app.submitted ? <ExtraReadOnly /> : <ExtraForm />;
}

function ExtraForm() {
  const { s, update } = useStore();
  const x = s.extra;
  const items = x.items;
  const errs = validateExtra(items);
  const nErr = Object.keys(errs).length;
  const shown = (k: string) => (x.showErrors || x.touched[k] ? errs[k] : undefined);
  const filled = items.filter(achFilled).length;
  const isEdit = s.review.editing === "extra";

  // Another area marked the section completed without answers → show the demo answers.
  useEffect(() => {
    if (x.status === "completed" && !x.items.some(achFilled)) update((d) => { d.extra.items = structuredClone(DEMO_ACH); d.extra.open = []; });
  }, [x.status, x.items, update]);

  const edit = (fn: (d: State) => void) =>
    update((d) => { fn(d); d.extra.savedAt = d.now; if (d.extra.status === "not_started") d.extra.status = "in_progress"; });
  const setF = (id: string, f: TextKey, v: string) => edit((d) => { const a = d.extra.items.find((y) => y.id === id); if (a) a[f] = v; });
  const touch = (k: string) => { if (!x.touched[k]) update((d) => { d.extra.touched[k] = true; }); };
  const setProof = (id: string, p: Proof | null) => edit((d) => { const a = d.extra.items.find((y) => y.id === id); if (a) a.proof = p; });

  const add = () => {
    const id = "a" + (Math.max(0, ...items.map((a) => Number(a.id.slice(1)) || 0)) + 1);
    edit((d) => { d.extra.items.push(blankAchievement(id)); d.extra.open.push(id); });
    setTimeout(() => focusId(`x-${id}-title`), 60);
  };
  const remove = (id: string) =>
    edit((d) => {
      d.extra.items = d.extra.items.filter((a) => a.id !== id);
      d.extra.open = d.extra.open.filter((o) => o !== id);
      d.extra.confirmRemove = null;
      if (!d.extra.items.length) { d.extra.items.push(blankAchievement("a1")); d.extra.open = ["a1"]; }
      toast(d, "Achievement removed");
    });
  const askRemove = (a: Achievement) => (achFilled(a) ? update((d) => { d.extra.confirmRemove = a.id; }) : remove(a.id));
  const collapse = (a: Achievement) => {
    if (achHasError(errs, a.id)) {
      update((d) => { for (const k of Object.keys(errs)) if (k.startsWith(a.id + ".")) d.extra.touched[k] = true; });
      const first = Object.keys(errs).find((k) => k.startsWith(a.id + "."));
      if (first) setTimeout(() => focusId(`x-${first.replace(".", "-")}`), 40);
      return;
    }
    update((d) => { d.extra.open = d.extra.open.filter((o) => o !== a.id); });
  };

  /** Shows every error + the summary; returns true when the section is valid. */
  const check = () => {
    if (!nErr) return true;
    update((d) => {
      d.extra.showErrors = true;
      d.extra.open = Array.from(new Set([...d.extra.open, ...d.extra.items.filter((a) => achHasError(errs, a.id)).map((a) => a.id)]));
      toast(d, `Fix ${nErr} ${nErr === 1 ? "answer" : "answers"} to continue`, "err");
    });
    setTimeout(() => focusId("x-errsum"), 60);
    return false;
  };
  const next: SectionId | "review" = s.video.status === "completed" ? "review" : "video";
  const cont = () => {
    if (!check()) return;
    update((d) => {
      d.extra.status = "completed";
      d.extra.showErrors = false;
      d.extra.open = [];
      d.extra.savedAt = d.now;
      d.ui.section = next;
    });
    scrollTop();
  };

  const a1Empty = !achFilled(items[0]) && nErr > 0;
  const confirmA = items.find((a) => a.id === x.confirmRemove);
  const status = isEdit ? "Editing" : x.status === "completed" ? "Completed" : x.status === "in_progress" ? "In progress" : "Not started";

  return (
    <>
      <Intro
        title="Extracurriculars"
        sub="Tell us about things you've done outside class. Anything counts: school clubs, sports, arts, a side project, volunteering, a family business. At least 1 is needed."
        status={status}
        tone={isEdit ? "blue" : x.status === "completed" ? "green" : x.status === "in_progress" ? "blue" : "gray"}
      />
      {isEdit && <EditingNotice section="extra" />}

      {x.showErrors && nErr > 0 && (
        <div id="x-errsum" className="x-errsum" role="alert" tabIndex={-1}>
          <WarningCircle size={20} weight="fill" />
          <div>
            <b>{a1Empty ? "Add at least one achievement to continue" : `Fix ${nErr} ${nErr === 1 ? "answer" : "answers"} to continue`}</b>
            <ul>
              {Object.entries(errs).map(([k, m]) => {
                const [id] = k.split(".");
                const n = items.findIndex((a) => a.id === id) + 1;
                return <li key={k}><button className="x-link" onClick={() => focusId(`x-${k.replace(".", "-")}`)}>Achievement {n}: {m}</button></li>;
              })}
            </ul>
          </div>
        </div>
      )}

      {x.status !== "completed" && filled === 0 && (
        <div className="proto-fill" role="group" aria-label="Prototype control">
          <span>Prototype only</span>
          <Btn kind="secondary" sm onClick={() => update((d) => { fillExtra(d); d.extra.savedAt = d.now; d.extra.showErrors = false; })}>Fill with sample answers</Btn>
        </div>
      )}

      {items.map((a, i) => {
        const open = x.open.includes(a.id) || !achFilled(a) || (x.showErrors && achHasError(errs, a.id));
        return open ? (
          <AchievementForm key={a.id} a={a} n={i + 1} req={i === 0} canRemove={items.length > 1} canCollapse={achFilled(a)}
            err={shown} touch={touch} setF={setF} setProof={setProof} onRemove={() => askRemove(a)} onDone={() => collapse(a)}
            partial={i > 0 && achFilled(a) && achHasError(errs, a.id) && x.showErrors} />
        ) : (
          <AchievementRow key={a.id} a={a} n={i + 1} canRemove={items.length > 1}
            onEdit={() => { update((d) => { d.extra.open.push(a.id); }); setTimeout(() => focusId(`x-${a.id}-title`), 40); }}
            onRemove={() => askRemove(a)} />
        );
      })}

      <button className="x-add" onClick={add}>
        <span className="x-add-ic"><Plus size={18} weight="bold" /></span>
        <span><b>Add another achievement</b><span>Optional</span></span>
      </button>

      {confirmA && (
        <Dialog
          title={`Remove achievement ${items.indexOf(confirmA) + 1}?`}
          onClose={() => update((d) => { d.extra.confirmRemove = null; })}
          actions={<>
            <Btn kind="secondary" onClick={() => update((d) => { d.extra.confirmRemove = null; })}>Keep it</Btn>
            <Btn kind="danger" onClick={() => remove(confirmA.id)}><Trash size={16} /> Remove</Btn>
          </>}
        >
          <p className="muted" style={{ fontSize: 14 }}>
            “{confirmA.title || "Untitled achievement"}”{confirmA.proof ? " and its file" : ""} will be removed from your application.
          </p>
        </Dialog>
      )}

      {isEdit ? (
        <EditSaveBar section="extra" validate={check} />
      ) : (
        <CtaBar title="Section 2 of 3 · Extracurriculars" sub={`${filled} ${filled === 1 ? "achievement" : "achievements"} added · your answers save automatically`}>
          <Btn onClick={cont}>Continue <ArrowRight size={16} /></Btn>
        </CtaBar>
      )}
    </>
  );
}

function XField({ id, label, req, opt, err, children }: { id: string; label: string; req?: boolean; opt?: boolean; err?: string; children: React.ReactNode }) {
  return (
    <div className={`field${err ? " err" : ""}`}>
      <div className="x-lab">
        <label htmlFor={id}>
          {label}
          {req && <span className="x-req" aria-hidden> *</span>}
          {opt && <span className="x-opt"> (optional)</span>}
        </label>
      </div>
      {children}
      {err && <span className="help x-err" id={`${id}-err`}><WarningCircle size={14} weight="fill" /> {err}</span>}
    </div>
  );
}

function AchievementForm(p: {
  a: Achievement; n: number; req: boolean; canRemove: boolean; canCollapse: boolean; partial: boolean;
  err: (k: string) => string | undefined; touch: (k: string) => void; setF: (id: string, f: TextKey, v: string) => void;
  setProof: (id: string, pr: Proof | null) => void; onRemove: () => void; onDone: () => void;
}) {
  const { a, n, req } = p;
  const must = req || achFilled(a);
  const id = (f: string) => `x-${a.id}-${f}`;
  const e = (f: string) => p.err(`${a.id}.${f}`);
  const aria = (f: string) => ({ id: id(f), "aria-invalid": !!e(f) || undefined, "aria-describedby": e(f) ? `${id(f)}-err` : undefined, onBlur: () => p.touch(`${a.id}.${f}`) });
  return (
    <section className="card x-ach" aria-labelledby={id("h")}>
      <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div>
          <h3 id={id("h")}>Achievement {n}{!req && <span className="x-opt"> · optional</span>}</h3>
          {req && <p className="sub">Required. Your strongest achievement goes here.</p>}
        </div>
        {p.canRemove && <Btn kind="ghost" sm onClick={p.onRemove} aria-label={`Remove achievement ${n}`}><Trash size={15} /> Remove</Btn>}
      </div>

      {p.partial && (
        <div className="x-partial" role="alert">
          <WarningCircle size={18} weight="fill" />
          <span>Finish this achievement or remove it.</span>
        </div>
      )}

      <div className="grid3 x-grid3">
        <XField id={id("title")} label="Title" req={must} err={e("title")}>
          <input {...aria("title")} value={a.title} maxLength={LIMITS.title} placeholder="e.g. School debate team" onChange={(ev) => p.setF(a.id, "title", ev.target.value)} />
        </XField>
        <XField id={id("role")} label="Role" req={must} err={e("role")}>
          <input {...aria("role")} value={a.role} maxLength={LIMITS.role} placeholder="e.g. Captain, Founder, Member" onChange={(ev) => p.setF(a.id, "role", ev.target.value)} />
        </XField>
        <XField id={id("level")} label="Level" req={must} err={e("level")}>
          <select {...aria("level")} value={a.level} onChange={(ev) => p.setF(a.id, "level", ev.target.value)}>
            <option value="">Select a level</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </XField>
      </div>
      <div className="grid2 x-grid2">
        <XField id={id("category")} label="Category" opt>
          <select id={id("category")} value={a.category} onChange={(ev) => p.setF(a.id, "category", ev.target.value)}>
            <option value="">Select a category</option>
            {CATEGORIES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </XField>
        <XField id={id("year")} label="Year" opt>
          <select id={id("year")} value={a.year} onChange={(ev) => p.setF(a.id, "year", ev.target.value)}>
            <option value="">Select a year</option>
            {YEARS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </XField>
      </div>
      <XField id={id("desc")} label="What did you do?" opt>
        <textarea id={id("desc")} rows={3} value={a.desc} maxLength={LIMITS.desc} placeholder="What was your part, and what changed because of it? A sentence or two is enough." onChange={(ev) => p.setF(a.id, "desc", ev.target.value)} />
      </XField>

      <ProofField a={a} setProof={(pr) => p.setProof(a.id, pr)} />

      {p.canCollapse && (
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Btn kind="secondary" sm onClick={p.onDone}><CheckCircle size={15} /> Done with this achievement</Btn>
        </div>
      )}
    </section>
  );
}

/** v2: plain upload field — a button, then the uploaded file as a chip with remove. */
function ProofField({ a, setProof }: { a: Achievement; setProof: (p: Proof | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const id = `x-${a.id}-proof`;
  const pr = a.proof;
  return (
    <div className="field">
      <div className="x-lab"><label htmlFor={id}>Certificate or proof<span className="x-opt"> (optional)</span></label></div>
      <input ref={ref} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setProof({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)) }); e.target.value = ""; }} />
      {!pr ? (
        <div><Btn id={id} kind="secondary" sm type="button" onClick={() => ref.current?.click()}><UploadSimple size={15} /> Upload file</Btn></div>
      ) : (
        <span className="x-chip" id={id}>
          <FileText size={16} />
          <b>{pr.name}</b>
          <span className="muted">{kb(pr.sizeKb)}</span>
          <button aria-label={`Remove ${pr.name}`} title="Remove file" onClick={() => setProof(null)}><X size={14} /></button>
        </span>
      )}
    </div>
  );
}

const achMeta = (a: Achievement) => [a.role, a.level, a.year, a.proof ? "1 file" : null].filter(Boolean).join(" · ");

function AchievementRow({ a, n, canRemove, onEdit, onRemove }: { a: Achievement; n: number; canRemove: boolean; onEdit: () => void; onRemove: () => void }) {
  return (
    <section className="card x-row" aria-label={`Achievement ${n}`}>
      <span className="x-row-ic"><Trophy size={20} /></span>
      <div className="x-row-txt">
        <span className="x-row-n">Achievement {n}{a.category ? ` · ${a.category}` : ""}</span>
        <b>{a.title}</b>
        <span>{achMeta(a)}</span>
      </div>
      <div className="x-row-act">
        <Btn kind="secondary" sm onClick={onEdit} aria-label={`Edit achievement ${n}`}><PencilSimple size={15} /> Edit</Btn>
        {canRemove && <button className="x-icon-btn" aria-label={`Remove achievement ${n}`} title="Remove" onClick={onRemove}><Trash size={16} /></button>}
      </div>
    </section>
  );
}

function SubmittedBanner() {
  const { s } = useStore();
  const at = s.app.submittedAt;
  return <Notice tone="blue" title={at ? `Submitted on ${fmt.dt(at)} IST` : "Submitted"}>This is view only. Need to correct something? Talk to your admissions counsellor.</Notice>;
}

function BackToSummary() {
  const { s, update } = useStore();
  return (
    <CtaBar title="View only" sub={s.app.submittedAt ? `Submitted ${fmt.dt(s.app.submittedAt)} IST` : "Submitted"}>
      <Btn kind="secondary" onClick={() => { update((d) => { d.ui.section = "review"; }); scrollTop(); }}>Back to your application</Btn>
    </CtaBar>
  );
}

function ExtraReadOnly() {
  const { s, update } = useStore();
  const items = extraItems(s).filter(achFilled);
  const np = <span className="x-np">Not provided</span>;
  return (
    <>
      <Intro title="Extracurriculars" sub={`${items.length} ${items.length === 1 ? "achievement" : "achievements"} submitted with your application.`} status="Submitted" tone="green" />
      <SubmittedBanner />
      {items.map((a, i) => (
        <Card key={a.id} title={`Achievement ${i + 1}`}>
          <dl className="x-dl">
            <dt>Title</dt><dd>{a.title}</dd>
            <dt>Role</dt><dd>{a.role}</dd>
            <dt>Level</dt><dd>{a.level}</dd>
            <dt>Category</dt><dd>{a.category || np}</dd>
            <dt>Year</dt><dd>{a.year || np}</dd>
            <dt>What did you do?</dt><dd>{a.desc || np}</dd>
            <dt>Certificate or proof</dt>
            <dd>
              {a.proof ? (
                <span className="x-dl-file"><FileText size={16} /> {a.proof.name} <span className="muted">· {kb(a.proof.sizeKb)}</span>
                  <button className="x-link" onClick={() => update((d) => modal(d, a.proof!.name, "In the live portal this opens a preview of the file in a new tab."))}>View</button>
                </span>
              ) : <span className="x-np">Not uploaded</span>}
            </dd>
          </dl>
        </Card>
      ))}
      <BackToSummary />
    </>
  );
}

// ===========================================================================
// Video essay (70–72) — question + tips from PROGRAM, recording inside VideoAsk.
// ===========================================================================
export function VideoScreen() {
  const { s } = useStore();
  if (s.app.submitted) return <VideoDone readOnly />;
  if (s.video.status === "completed" && s.review.editing !== "video" && s.video.phase === "idle") return <VideoDone readOnly={false} />;
  return <VideoRecord />;
}

function QuestionCard() {
  return (
    <section className="card x-prompt">
      <span className="eyebrow">Your question</span>
      <h2 className="x-q">{PROGRAM.video.question}</h2>
      <ul className="x-tiplist">
        {PROGRAM.video.tips.map((t) => <li key={t}><Lightbulb size={16} /> {t}</li>)}
      </ul>
    </section>
  );
}

function VideoRecord() {
  const { s, update } = useStore();
  const v = s.video;
  const isEdit = s.review.editing === "video";
  const elapsed = v.recStart ? Math.max(0, Math.floor((s.now - v.recStart) / 1000)) : 0;
  const upMs = v.uploadAt ? Math.max(0, s.now - v.uploadAt) : 0;

  // VideoAsk auto-stops at its time limit.
  useEffect(() => {
    if (v.phase === "recording" && elapsed >= VIDEO_MAX_SEC) update((d) => { d.video.phase = "preview"; d.video.takeSec = VIDEO_MAX_SEC; d.video.recStart = null; });
  }, [v.phase, elapsed, update]);
  // VideoAsk finished uploading → section done → move on to Review automatically.
  useEffect(() => {
    if (v.phase !== "uploading" || upMs < UPLOAD_MS) return;
    update((d) => {
      const wasEdit = d.review.editing === "video";
      d.video.status = "completed";
      d.video.phase = "idle";
      d.video.submittedAt = d.now;
      d.video.durationSec = d.video.takeSec;
      d.video.takeSec = null;
      d.video.uploadAt = null;
      if (wasEdit) backToReview(d, true);
      else { d.ui.section = "review"; toast(d, "Video submitted. Review your application, then submit."); }
    });
    scrollTop();
  }, [v.phase, upMs, update]);

  const record = () => update((d) => { d.video.phase = "recording"; d.video.recStart = d.now; d.video.takeSec = null; if (d.video.status === "not_started") d.video.status = "in_progress"; });
  const stop = () => update((d) => { d.video.phase = "preview"; d.video.takeSec = Math.max(1, elapsed); d.video.recStart = null; });
  const send = () => update((d) => { d.video.phase = "uploading"; d.video.uploadAt = d.now; });
  const again = () => update((d) => { d.video.phase = "idle"; d.video.takeSec = null; d.video.recStart = null; });
  const busy = v.phase === "uploading";

  return (
    <>
      <Intro
        title="Video essay"
        sub="Answer one question on video. It helps us get to know you beyond your marks."
        status={isEdit ? "Editing" : v.status === "in_progress" ? "In progress" : "Not started"}
        tone={isEdit || v.status === "in_progress" ? "blue" : "gray"}
      />
      {isEdit && <Notice tone="blue" title="Record your answer again">Your new video replaces the one you submitted earlier. Cancel to keep the old one.</Notice>}
      <QuestionCard />

      <section className="card x-vask" aria-label="VideoAsk recorder">
        <div className="x-vask-head">
          <span className="x-vask-logo"><VideoCamera size={16} weight="fill" /> VideoAsk</span>
          <span className="muted small">Embedded recorder · provided by VideoAsk</span>
        </div>
        <div className="x-vask-frame">
          {v.phase === "idle" && (
            <div className="x-vask-center">
              <span className="x-vask-ic"><VideoCamera size={30} /></span>
              <p>{PROGRAM.video.question}</p>
              <Btn onClick={record}><Record size={16} weight="fill" /> Record on VideoAsk</Btn>
              <small>VideoAsk will ask for camera and microphone access</small>
            </div>
          )}
          {v.phase === "recording" && (
            <div className="x-vask-cam" style={{ backgroundImage: `url(${CAM})` }}>
              <span className="x-rec"><i /> REC {mmss(elapsed)} / {mmss(VIDEO_MAX_SEC)}</span>
              <Btn kind="danger" className="x-vask-btn" onClick={stop}><Stop size={16} weight="fill" /> Stop</Btn>
            </div>
          )}
          {v.phase === "preview" && (
            <div className="x-vask-cam" style={{ backgroundImage: `url(${CAM})` }}>
              <span className="x-va-play" aria-hidden><Play size={24} weight="fill" /></span>
              <span className="x-va-dur">{mmss(v.takeSec ?? 0)}</span>
              <div className="x-vask-acts">
                <Btn kind="light" onClick={again}><ArrowCounterClockwise size={16} /> Record again</Btn>
                <Btn onClick={send}><CheckCircle size={16} /> Submit</Btn>
              </div>
            </div>
          )}
          {v.phase === "uploading" && (
            <div className="x-vask-center">
              <CircleNotch size={30} className="x-spin" />
              <p>Sending your video…</p>
              <small>You&apos;ll move on to Review and submit automatically</small>
            </div>
          )}
        </div>
        <p className="muted small">Prototype: the recorder above stands in for VideoAsk&apos;s own interface, which we can&apos;t restyle.</p>
      </section>

      {isEdit ? (
        <CtaBar title="Editing · Video essay" sub="Submit a new take on VideoAsk to save it">
          <Btn kind="secondary" disabled={busy} onClick={() => { update((d) => { d.video.phase = "idle"; d.video.recStart = null; d.video.takeSec = null; backToReview(d, false); }); scrollTop(); }}>Cancel</Btn>
        </CtaBar>
      ) : (
        <CtaBar title="Section 3 of 3 · Video essay" sub={busy ? "Sending to VideoAsk…" : "Submit your take on VideoAsk to move on to Review"} />
      )}
    </>
  );
}

function VideoPlayer({ sec }: { sec: number }) {
  const { s, update } = useStore();
  const playing = s.video.playing;
  return (
    <button className="x-player" style={{ backgroundImage: `url(${CAM})` }} aria-label={playing ? "Pause video" : "Play your video essay"} onClick={() => update((d) => { d.video.playing = !d.video.playing; })}>
      <span className="x-va-play">{playing ? <Pause size={24} weight="fill" /> : <Play size={24} weight="fill" />}</span>
      <span className="x-va-dur">{mmss(sec)}</span>
      {playing && <span className="x-play-bar"><i style={{ animationDuration: `${sec}s` }} /></span>}
    </button>
  );
}

function VideoDone({ readOnly }: { readOnly: boolean }) {
  const { s, update } = useStore();
  const v = s.video;
  const dur = v.durationSec ?? 108;
  const at = v.submittedAt ?? s.app.submittedAt ?? s.now;
  return (
    <>
      <Intro title="Video essay" sub={readOnly ? "Your recorded answer, submitted with your application." : "Your answer is in. It's saved with your application."} status={readOnly ? "Submitted" : "Completed"} tone="green" />
      {readOnly && <SubmittedBanner />}
      <section className="card x-prompt">
        <span className="eyebrow">Your question</span>
        <h2 className="x-q">{PROGRAM.video.question}</h2>
        <VideoPlayer sec={dur} />
        <p className="muted small">
          Submitted {fmt.date(at)} · {fmt.time(at)} IST
          {!readOnly && <><br />Want to record again? Use Edit on Review and submit.</>}
        </p>
      </section>
      {readOnly ? (
        <BackToSummary />
      ) : (
        <CtaBar title="Video essay submitted" sub="Review your answers, then submit your application">
          <Btn onClick={() => { update((d) => { d.ui.section = "review"; d.video.playing = false; }); scrollTop(); }}>Continue to review <ArrowRight size={16} /></Btn>
        </CtaBar>
      )}
    </>
  );
}

// ===========================================================================
// Review and submit (80–82) · read-only after submit (90)
// ===========================================================================
export function ReviewScreen() {
  const { s } = useStore();
  // After submit the page always mounts ReviewScreen; "View" / sidebar links open each section read-only (91–91b).
  if (s.app.submitted) {
    if (s.ui.section === "academic") return <AcademicReadOnly />;
    if (s.ui.section === "extra") return <ExtraReadOnly />;
    if (s.ui.section === "video") return <VideoDone readOnly />;
  }
  return <Review />;
}

function AcademicReadOnly() {
  const { s } = useStore();
  return (
    <>
      <Intro title="Academic details" sub="Your marks and entrance scores, submitted with your application." status="Submitted" tone="green" />
      <SubmittedBanner />
      <Card title="Marks and scores">
        <dl className="x-dl">
          {academicRows(s).map(([k, val]) => <React.Fragment key={k}><dt>{k}</dt><dd>{val}</dd></React.Fragment>)}
        </dl>
      </Card>
      <BackToSummary />
    </>
  );
}

/** Key academic answers, read from the academic area's slice. */
function academicRows(s: State): [string, string][] {
  const a = s.academic;
  if (!a.cls?.c10?.score?.value) {
    return [["Class 10", "94.2% · CBSE · class10_marksheet.pdf"], ["Class 11", "91.6% · CBSE · class11_marksheet.pdf"], ["Class 12", "92.8% · CBSE · class12_marksheet.pdf"], ["Entrance scores", "SAT 1420"]];
  }
  const rows: [string, string][] = (["c10", "c11", "c12"] as const).map((id) => {
    const c = a.cls[id];
    if (id === "c12" && c.status === "awaited") return [Acad.CLASS_TITLE[id], `Results awaited (${c.examMonth || "Feb–Mar 2027"})`];
    const parts = [Acad.fmtScore(c.score), Acad.boardLabel(c), c.upload.file?.status === "done" ? c.upload.file.name : "Marksheet not uploaded"].filter(Boolean);
    return [Acad.CLASS_TITLE[id], parts.join(" · ") || "Not provided"];
  });
  const ent = Acad.ENTRANCE.filter((e) => a.entrance[e.id]).map((e) => `${e.label.replace(" score", "")} ${a.entrance[e.id]}`);
  if (ent.length) rows.push(["Entrance scores", ent.join(" · ")]);
  return rows;
}

const SEC_IC: Record<SectionId, React.ReactNode> = {
  academic: <GraduationCap size={20} />,
  extra: <Trophy size={20} />,
  video: <VideoCamera size={20} />,
};
const ACTION: Record<SectionId, string> = { academic: "Finish Academic details", extra: "Finish Extracurriculars", video: "Record video essay" };

function SectionSummaries({ busy }: { busy?: boolean }) {
  const { s, update } = useStore();
  const go = (id: SectionId) => { update((d) => { d.ui.section = id; }); scrollTop(); };
  const editSec = (id: SectionId) => {
    update((d) => { d.review.editing = id; d.review.saveAsk = false; d.review.snap = JSON.stringify(d[id]); d.ui.section = id; d.video.phase = "idle"; });
    scrollTop();
  };
  let open = true;
  return (
    <div className="x-secs">
      {SECTIONS.map((x) => {
        const st = s[x.id].status;
        const locked = !open && !s.app.submitted;
        if (st !== "completed") open = false;
        const done = st === "completed" || s.app.submitted;
        const [pill, tone]: [string, "green" | "blue" | "gray"] = s.app.submitted ? ["Submitted", "green"] : locked ? ["Locked", "gray"] : st === "completed" ? ["Completed", "green"] : st === "in_progress" ? ["In progress", "blue"] : ["Not started", "gray"];
        const prev = SECTIONS[SECTIONS.findIndex((y) => y.id === x.id) - 1];
        const action = s.app.submitted
          ? <Btn kind="ghost" sm onClick={() => go(x.id)}><Eye size={15} /> View</Btn>
          : done ? <Btn kind="secondary" sm disabled={busy} onClick={() => editSec(x.id)}><PencilSimple size={15} /> Edit</Btn> : null;
        return (
          <div key={x.id} className={`x-sec${done ? "" : " todo"}`}>
            <div className="x-sec-head">
              <span className="x-sec-ic">{SEC_IC[x.id]}</span>
              <span className="x-sec-t"><b>{x.title}</b><Tag tone={tone}>{pill}</Tag></span>
              <span className="x-sec-act">{action}</span>
            </div>
            <div className="x-sec-body">
              {!done ? (
                locked ? (
                  <span className="muted small">Unlocks after {prev?.title}</span>
                ) : (
                  <button className="x-link" disabled={busy} onClick={() => go(x.id)}>{ACTION[x.id]} <ArrowRight size={14} /></button>
                )
              ) : x.id === "academic" ? (
                <dl className="x-dl compact">
                  {academicRows(s).map(([k, val]) => <React.Fragment key={k}><dt>{k}</dt><dd>{val}</dd></React.Fragment>)}
                </dl>
              ) : x.id === "extra" ? (
                <ExtraSummary />
              ) : (
                <VideoSummary />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ExtraSummary() {
  const { s } = useStore();
  const items = extraItems(s).filter(achFilled);
  return (
    <>
      <span className="muted small">{items.length} {items.length === 1 ? "achievement" : "achievements"}</span>
      <ul className="x-achlist">
        {items.map((a) => <li key={a.id}><Trophy size={16} /><span><b>{a.title}</b> <span className="muted">· {achMeta(a)}</span></span></li>)}
      </ul>
    </>
  );
}

function VideoSummary() {
  const { s, update } = useStore();
  const v = s.video;
  const dur = v.durationSec ?? 108;
  const at = v.submittedAt ?? s.app.submittedAt ?? s.now;
  return (
    <div className="x-vsum">
      <button className="x-vthumb" style={{ backgroundImage: `url(${CAM})` }} aria-label="Watch your video essay" onClick={() => { update((d) => { d.ui.section = "video"; d.video.playing = true; }); scrollTop(); }}><Play size={16} weight="fill" /></button>
      <div>
        <b className="small">“{PROGRAM.video.question}”</b>
        <span className="muted small">{mmss(dur)} · Recorded {fmt.date(at)} · <span className="x-nowrap">{fmt.time(at)} IST</span></span>
      </div>
    </div>
  );
}

function Review() {
  const { s, update } = useStore();
  const router = useRouter();
  const r = s.review;
  const sub = s.app.submitted;
  const done = SECTIONS.filter((x) => s[x.id].status === "completed").length;
  const allDone = done === SECTIONS.length;
  const left = SECTIONS.filter((x) => s[x.id].status !== "completed");
  const elapsed = r.submitAt ? s.now - r.submitAt : 0;

  // Simulated server: submitted → dashboard ("Application completed").
  useEffect(() => {
    if (!r.submitting || elapsed < 1500) return;
    update((d) => {
      d.review.submitting = false;
      d.review.confirm = false;
      d.review.submitAt = null;
      d.app.submitted = true;
      d.app.submittedAt = d.now;
      d.ui.dashView = null;
      d.ui.section = "review";
      toast(d, "Application submitted");
    });
    router.push("/dashboard");
  }, [r.submitting, elapsed, update, router]);

  // Back on Review (e.g. Academic details saved its own edit): clear any leftover edit state.
  useEffect(() => {
    if (r.editing || r.snap || r.saveAsk) update((d) => { d.review.editing = null; d.review.snap = null; d.review.saveAsk = false; });
  }, [r.editing, r.snap, r.saveAsk, update]);

  const confirmSubmit = () => update((d) => { d.review.submitting = true; d.review.submitAt = d.now; });

  return (
    <>
      <Intro
        title={sub ? "Your application" : "Review and submit"}
        sub={sub ? "Submitted · view only. You can no longer change your answers." : "Check each section. Use Edit to change anything before you submit."}
        status={sub ? "Submitted" : allDone ? "Ready to submit" : "In progress"}
        tone={sub || allDone ? "green" : "blue"}
      />

      {!sub && !allDone && (
        <Notice tone="amber" title={`Finish ${left.length} ${left.length === 1 ? "section" : "sections"} to submit.`}>
          {left.map((x) => x.title).join(" and ")} {left.length === 1 ? "isn't" : "aren't"} complete yet. Your answers so far are saved.
        </Notice>
      )}

      <section className="card">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <h3>{sub ? "Your answers" : "Your application"}</h3>
            <p className="sub">{sub && s.app.submittedAt ? `Submitted ${fmt.dt(s.app.submittedAt)} IST` : `${done} of ${SECTIONS.length} sections completed`}</p>
          </div>
        </div>
        <SectionSummaries busy={r.submitting} />
      </section>

      {sub ? (
        <CtaBar title="Application submitted" sub="Our team will get back to you with next steps">
          <Link className="btn primary x-btnlink" href="/dashboard" onClick={() => update((d) => { d.ui.dashView = null; })}>Go to dashboard <ArrowRight size={16} /></Link>
        </CtaBar>
      ) : (
        <CtaBar
          title={allDone ? "Ready to submit" : `Finish ${left.length} more ${left.length === 1 ? "section" : "sections"} to submit`}
          sub={allDone ? "You can't change your answers after submitting" : `${done} of ${SECTIONS.length} sections done`}
        >
          <Btn disabled={!allDone || r.submitting} onClick={() => update((d) => { d.review.confirm = true; })}>Submit application</Btn>
        </CtaBar>
      )}

      {r.confirm && !sub && (
        <Dialog
          title="Submit your application?"
          busy={r.submitting}
          onClose={() => update((d) => { d.review.confirm = false; })}
          actions={<>
            <Btn kind="secondary" disabled={r.submitting} onClick={() => update((d) => { d.review.confirm = false; })}>Go back and check</Btn>
            <Btn onClick={confirmSubmit} disabled={r.submitting} className="x-fixed">
              {r.submitting ? <><CircleNotch size={16} className="x-spin" /> Submitting…</> : "Submit application"}
            </Btn>
          </>}
        >
          <p className="muted" style={{ fontSize: 14 }}>You won&apos;t be able to change your answers after this. You can still view your application any time.</p>
        </Dialog>
      )}
    </>
  );
}
