"use client";
// AREA 5 · Extracurriculars (66–68), video essay (70–72), review (80–83), submitted (90–91).
import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowCounterClockwise, ArrowRight, CaretDown, CheckCircle, CircleNotch, Copy, Eye, FileText, GraduationCap, Info, Lightbulb, LinkSimple,
  LockSimple, Microphone, PencilSimple, Play, Plus, Pause, Record, Receipt, SealCheck, Stop, Sun, Timer, Trash, Trophy, UploadSimple,
  VideoCamera, WarningCircle, X, SpeakerHigh, Smiley, Notebook,
} from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { State, SECTIONS, SectionId, fmt, toast, modal } from "@/lib/model";
import * as Acad from "@/lib/slices/academic";
import {
  Achievement, Proof, LEVELS, CATEGORIES, YEARS, MAX_ACH, MAX_FILE_KB, LIMITS, DEMO_ACH, blankAchievement, achFilled, achHasError, validateExtra, extraItems,
  VIDEO_PROMPT, VIDEO_MAX_SEC, VIDEO_MIN_SEC, UPLOAD_MS, PROCESS_MS, mmss, fillExtra,
} from "@/lib/slices/extra";
import { Btn, Card, Intro, Notice, Tag } from "../ui";
import { CtaBar, copyText } from "../portal";

const CAM = "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=900&q=70";
const SUBMITTED_MSG = "You can view your answers, but you can no longer change them.";

const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} MB` : `${n} KB`);
const scrollTop = () => document.querySelector(".content")?.scrollTo({ top: 0 });
const focusId = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus({ preventScroll: true });
};

/** Confirm dialog (desktop modal · mobile bottom sheet). Esc closes unless busy. */
function Dialog({ title, children, actions, onClose, busy }: { title: string; children: React.ReactNode; actions: React.ReactNode; onClose: () => void; busy?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  return (
    <div className="scrim x-scrim" onClick={busy ? undefined : onClose}>
      <div className="modal x-dialog" role="dialog" aria-modal aria-labelledby="x-dlg-t" onClick={(e) => e.stopPropagation()}>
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
// Extracurriculars (66–68)
// ===========================================================================
type TextKey = "title" | "role" | "level" | "category" | "year" | "desc" | "link";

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

  // Another area marked the section completed without answers → show the demo answers.
  useEffect(() => {
    if (x.status === "completed" && !x.items.some(achFilled)) update((d) => { d.extra.items = structuredClone(DEMO_ACH); d.extra.open = []; });
  }, [x.status, x.items, update]);
  // Autosave (G7).
  useEffect(() => {
    if (!x.saving) return;
    const t = setTimeout(() => update((d) => { d.extra.saving = false; d.extra.savedAt = d.now; }), 900);
    return () => clearTimeout(t);
  }, [x.saving, update]);
  // Simulated proof uploads finish ~2 s after they start (sim clock).
  const dueUpload = items.some((a) => a.proof?.status === "uploading" && s.now >= (a.proof.at ?? 0) + 2000);
  useEffect(() => {
    if (!dueUpload) return;
    update((d) => {
      d.extra.items.forEach((a) => { if (a.proof?.status === "uploading" && d.now >= (a.proof.at ?? 0) + 2000) a.proof.status = "done"; });
      d.extra.savedAt = d.now;
    });
  }, [dueUpload, update]);

  const edit = (fn: (d: State) => void) =>
    update((d) => { fn(d); d.extra.saving = true; if (d.extra.status === "not_started") d.extra.status = "in_progress"; });
  const setF = (id: string, f: TextKey, v: string) => edit((d) => { const a = d.extra.items.find((y) => y.id === id); if (a) a[f] = v; });
  const touch = (k: string) => { if (!x.touched[k]) update((d) => { d.extra.touched[k] = true; }); };
  const setProof = (id: string, p: Proof | null) => edit((d) => { const a = d.extra.items.find((y) => y.id === id); if (a) a.proof = p ? { ...p, at: p.status === "uploading" ? d.now : undefined } : null; });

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

  const next: SectionId | "review" = s.video.status === "completed" ? "review" : "video";
  const saveContinue = () => {
    if (nErr) {
      update((d) => {
        d.extra.showErrors = true;
        d.extra.open = Array.from(new Set([...d.extra.open, ...d.extra.items.filter((a) => achHasError(errs, a.id)).map((a) => a.id)]));
        toast(d, `Fix ${nErr} ${nErr === 1 ? "answer" : "answers"} to continue`, "err");
      });
      setTimeout(() => focusId("x-errsum"), 60);
      return;
    }
    update((d) => {
      d.extra.status = "completed";
      d.extra.showErrors = false;
      d.extra.open = [];
      d.extra.saving = false;
      d.extra.savedAt = d.now;
      d.ui.section = next;
      toast(d, next === "review" ? "Extracurriculars saved" : "Extracurriculars saved. Next: your video essay");
    });
    scrollTop();
  };

  const a1Empty = !achFilled(items[0]) && nErr > 0;
  const confirmA = items.find((a) => a.id === x.confirmRemove);
  const status = x.status === "completed" ? "Completed" : x.status === "in_progress" ? "In progress" : "Not started";

  return (
    <>
      <Intro
        title="Extracurriculars"
        sub="Tell us about things you've done outside class. Anything counts: school clubs, sports, arts, a side project, volunteering, a family business. Add up to 5; at least 1 is needed."
        status={status}
        tone={x.status === "completed" ? "green" : x.status === "in_progress" ? "blue" : "gray"}
      />

      {x.showErrors && nErr > 0 && (
        <div id="x-errsum" className="x-errsum" role="alert" tabIndex={-1}>
          <WarningCircle size={20} weight="fill" />
          <div>
            <b>{a1Empty ? "Add at least one achievement to continue" : `Fix ${nErr} ${nErr === 1 ? "answer" : "answers"} to continue`}</b>
            <ul>
              {Object.entries(errs).map(([k, m]) => {
                const [id] = k.split(".");
                const n = items.findIndex((a) => a.id === id) + 1;
                return (
                  <li key={k}>
                    <button className="x-link" onClick={() => focusId(`x-${k.replace(".", "-")}`)}>Achievement {n}: {m}</button>
                  </li>
                );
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

      {items.length < MAX_ACH ? (
        <button className="x-add" onClick={add}>
          <span className="x-add-ic"><Plus size={18} weight="bold" /></span>
          <span><b>Add another achievement</b><span>{MAX_ACH - items.length} of {MAX_ACH} left · optional</span></span>
        </button>
      ) : (
        <p className="x-max"><Info size={16} /> You&apos;ve added the maximum of 5. Pick your strongest ones.</p>
      )}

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
            “{confirmA.title || "Untitled achievement"}”{confirmA.proof ? " and its proof file" : ""} will be removed from your application. You can add it again later.
          </p>
        </Dialog>
      )}

      <CtaBar
        title="Section 2 of 3 · Extracurriculars"
        sub={`${items.some((a) => a.proof?.status === "uploading") ? "Uploading proof…" : x.saving ? "Saving…" : x.savedAt ? `All changes saved · ${fmt.time(x.savedAt)} IST` : "Your answers save automatically as you go"} · ${filled} of ${MAX_ACH} achievements added`}
      >
        <Btn onClick={saveContinue}>Save &amp; continue <ArrowRight size={16} /></Btn>
      </CtaBar>
    </>
  );
}

function XField({ id, label, req, opt, err, max, value, children }: { id: string; label: string; req?: boolean; opt?: boolean; err?: string; max?: number; value?: string; children: React.ReactNode }) {
  const n = value?.length ?? 0;
  return (
    <div className={`field${err ? " err" : ""}`}>
      <div className="x-lab">
        <label htmlFor={id}>
          {label}
          {req && <span className="x-req" aria-hidden> *</span>}
          {opt && <span className="x-opt"> (optional)</span>}
        </label>
        {max != null && <span className={`x-count${n >= max * 0.9 ? " warn" : ""}`} aria-live="polite">{n}/{max}</span>}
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
  // Achievements 2–5 are all-or-nothing: once started, Title/Role/Level are required (67a).
  const must = req || achFilled(a);
  const id = (f: string) => `x-${a.id}-${f}`;
  const e = (f: string) => p.err(`${a.id}.${f}`);
  const aria = (f: string) => ({ id: id(f), "aria-invalid": !!e(f) || undefined, "aria-describedby": e(f) ? `${id(f)}-err` : undefined, onBlur: () => p.touch(`${a.id}.${f}`) });
  return (
    <section className="card x-ach" aria-labelledby={`${id("h")}`}>
      <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div>
          <h3 id={id("h")}>Achievement {n}{!req && <span className="x-opt"> · optional</span>}</h3>
          {req && <p className="sub">Required — your strongest achievement goes here.</p>}
        </div>
        {p.canRemove && <Btn kind="ghost" sm onClick={p.onRemove} aria-label={`Remove achievement ${n}`}><Trash size={15} /> Remove</Btn>}
      </div>

      {p.partial && (
        <div className="x-partial" role="alert">
          <WarningCircle size={18} weight="fill" />
          <span>Finish this achievement or remove it.</span>
          <button className="x-link" onClick={p.onRemove}>Remove</button>
        </div>
      )}

      <div className="grid3 x-grid3">
        <XField id={id("title")} label="Title" req={must} err={e("title")} max={LIMITS.title} value={a.title}>
          <input {...aria("title")} value={a.title} maxLength={LIMITS.title} placeholder="e.g. Captain, school debate team" onChange={(ev) => p.setF(a.id, "title", ev.target.value)} />
        </XField>
        <XField id={id("role")} label="Role" req={must} err={e("role")} max={LIMITS.role} value={a.role}>
          <input {...aria("role")} value={a.role} maxLength={LIMITS.role} placeholder="e.g. Captain, Founder, Member" onChange={(ev) => p.setF(a.id, "role", ev.target.value)} />
        </XField>
        <XField id={id("level")} label="Level" req={must} err={e("level")}>
          <select {...aria("level")} value={a.level} onChange={(ev) => p.setF(a.id, "level", ev.target.value)}>
            <option value="">Select an option</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </XField>
      </div>
      <div className="grid2 x-grid2">
        <XField id={id("category")} label="Category" opt>
          <select id={id("category")} value={a.category} onChange={(ev) => p.setF(a.id, "category", ev.target.value)}>
            <option value="">Select an option</option>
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
      <XField id={id("desc")} label="What did you do?" opt max={LIMITS.desc} value={a.desc}>
        <textarea id={id("desc")} rows={3} value={a.desc} maxLength={LIMITS.desc} placeholder="What was your part, and what changed because of it? A sentence or two is enough." onChange={(ev) => p.setF(a.id, "desc", ev.target.value)} />
      </XField>

      <ProofField a={a} err={e("proof")} setProof={(pr) => p.setProof(a.id, pr)} />
      <XField id={id("link")} label="Or paste a link" opt err={e("link")}>
        <div className="x-inp-ic">
          <LinkSimple size={16} />
          <input {...aria("link")} value={a.link} inputMode="url" placeholder="https://" onChange={(ev) => p.setF(a.id, "link", ev.target.value)} />
        </div>
      </XField>

      {p.canCollapse && (
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Btn kind="secondary" sm onClick={p.onDone}><CheckCircle size={15} /> Done with this achievement</Btn>
        </div>
      )}
    </section>
  );
}

function ProofField({ a, err, setProof }: { a: Achievement; err?: string; setProof: (p: Proof | null) => void }) {
  const { s, update } = useStore();
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = React.useState(false);
  const id = `x-${a.id}-proof`;
  const pick = (f: File | undefined) => {
    if (!f) return;
    const size = Math.max(1, Math.round(f.size / 1024));
    const okType = /\.(pdf|jpe?g|png)$/i.test(f.name);
    if (!okType) setProof({ name: f.name, sizeKb: size, status: "error", error: "Upload a PDF, JPG or PNG file." });
    else if (size > MAX_FILE_KB) setProof({ name: f.name, sizeKb: size, status: "error", error: `This file is ${kb(size)}. Upload a file up to 5 MB.` });
    else setProof({ name: f.name, sizeKb: size, status: "uploading" });
  };
  const input = <input ref={ref} type="file" hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />;
  const pr = a.proof;
  const pct = pr?.status === "uploading" ? Math.max(5, Math.min(95, Math.round(((s.now - (pr.at ?? s.now)) / 2000) * 100))) : 0;
  return (
    <div className={`field${err ? " err" : ""}`}>
      <div className="x-lab"><label htmlFor={id}>Proof<span className="x-opt"> (optional)</span></label></div>
      <span className="x-hint">Certificate, photo or link. Optional, but it helps.</span>
      {input}
      {!pr ? (
        <button
          id={id} type="button" className={`x-drop${drag ? " over" : ""}`} aria-label={`Upload proof for ${a.title || "this achievement"}`}
          onClick={() => ref.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        >
          <span className="x-drop-ic"><UploadSimple size={24} /></span>
          <b>Drop your file here</b>
          <span className="muted small">or attach it from your device</span>
          <span className="btn secondary sm x-browse">Browse files</span>
          <span className="muted small">PDF, JPG or PNG · up to 5 MB</span>
        </button>
      ) : (
        <div id={id} tabIndex={-1} className={`x-file ${pr.status}`}>
          <span className="x-file-ic">{pr.status === "error" ? <WarningCircle size={20} weight="fill" /> : pr.status === "done" ? <CheckCircle size={20} weight="fill" /> : <CircleNotch size={20} className="x-spin" />}</span>
          <div className="x-file-txt">
            <b>{pr.name}</b>
            {pr.status === "uploading" && (
              <>
                <div className="meter x-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress"><i style={{ width: `${pct}%` }} /></div>
                <span>Uploading… {pct}% · {kb(pr.sizeKb)}</span>
              </>
            )}
            {pr.status === "done" && <span>{kb(pr.sizeKb)} · Uploaded</span>}
            {pr.status === "error" && <span className="x-file-err">{pr.error}</span>}
          </div>
          <div className="x-file-act">
            {pr.status === "done" && (
              <>
                <Btn kind="ghost" sm onClick={() => update((d) => modal(d, pr.name, `${kb(pr.sizeKb)} · uploaded proof`, "In the live portal this opens a preview of the file in a new tab."))}><Eye size={15} /> View</Btn>
                <Btn kind="ghost" sm onClick={() => ref.current?.click()}><ArrowCounterClockwise size={15} /> Replace</Btn>
              </>
            )}
            {pr.status === "error" && <Btn kind="secondary" sm onClick={() => ref.current?.click()}>Choose another file</Btn>}
            <button className="x-icon-btn" aria-label={pr.status === "uploading" ? "Cancel upload" : `Remove ${pr.name}`} title={pr.status === "uploading" ? "Cancel upload" : "Remove file"} onClick={() => setProof(null)}>
              {pr.status === "uploading" ? <X size={16} /> : <Trash size={16} />}
            </button>
          </div>
        </div>
      )}
      {err && <span className="help x-err"><WarningCircle size={14} weight="fill" /> {err}</span>}
    </div>
  );
}

const achMeta = (a: Achievement) =>
  [a.role, a.level, a.year, a.proof?.status === "done" ? "1 file" : null, a.link ? "1 link" : null].filter(Boolean).join(" · ");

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
        <Btn kind="secondary" sm onClick={onEdit}><PencilSimple size={15} /> Edit</Btn>
        {canRemove && <button className="x-icon-btn" aria-label={`Remove achievement ${n}`} title="Remove" onClick={onRemove}><Trash size={16} /></button>}
      </div>
    </section>
  );
}

/** Shared read-only banner (same copy and placement as Academic details' read-only view). */
function SubmittedBanner() {
  const { s } = useStore();
  const at = s.app.submittedAt;
  return (
    <Notice tone="blue" title={at ? `Submitted on ${fmt.dt(at)} IST · view only` : "Submitted · view only"}>
      {SUBMITTED_MSG} Need to correct something? Talk to your admissions counsellor.
    </Notice>
  );
}

function BackToSummary() {
  const { s, update } = useStore();
  return (
    <CtaBar title="View only" sub={s.app.submittedAt ? `Submitted ${fmt.dt(s.app.submittedAt)} IST` : "Submitted"}>
      <Btn kind="secondary" onClick={() => { update((d) => { d.ui.section = "review"; }); scrollTop(); }}>Back to summary</Btn>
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
            <dt>Proof</dt>
            <dd>
              {a.proof?.status === "done" ? (
                <span className="x-dl-file"><FileText size={16} /> {a.proof.name} <span className="muted">· {kb(a.proof.sizeKb)}</span>
                  <button className="x-link" onClick={() => update((d) => modal(d, a.proof!.name, "In the live portal this opens a preview of the file in a new tab."))}>View</button>
                </span>
              ) : <span className="x-np">Not uploaded</span>}
            </dd>
            <dt>Link</dt><dd>{a.link ? <a href={a.link} target="_blank" rel="noreferrer">{a.link}</a> : np}</dd>
          </dl>
        </Card>
      ))}
      <BackToSummary />
    </>
  );
}

// ===========================================================================
// Video essay (70–72)
// ===========================================================================
export function VideoScreen() {
  const { s } = useStore();
  if (s.app.submitted || s.video.status === "completed") return <VideoDone readOnly={s.app.submitted} />;
  return <VideoStart />;
}

const TIPS: [React.ReactNode, string][] = [
  [<Smiley key="a" size={18} />, "Be yourself; we're not judging your accent or camera quality."],
  [<Lightbulb key="b" size={18} />, "Talk about a moment that sparked your interest in business."],
  [<GraduationCap key="c" size={18} />, "Mention what you hope to do at SSB."],
  [<Sun key="d" size={18} />, "Find a quiet, well-lit spot; face a window."],
  [<Notebook key="e" size={18} />, "Jot 3 points on paper, but don't read a script."],
];

function VideoStart() {
  const { s, update } = useStore();
  const v = s.video;
  const openRecorder = () =>
    update((d) => {
      d.video.recorder = true;
      d.video.phase = d.video.check === "blocked" ? "blocked" : "intro";
      d.video.closeAsk = false;
      if (d.video.status === "not_started") d.video.status = "in_progress";
    });
  return (
    <>
      <Intro
        title="Video essay"
        sub="Answer one question on camera. It helps us get to know you beyond your marks."
        status={v.lost ? "Action needed" : v.status === "in_progress" ? "In progress" : "Not started"}
        tone={v.lost ? "amber" : v.status === "in_progress" ? "blue" : "gray"}
      />
      {v.lost && (
        <Notice tone="amber" title="We couldn't find your video">
          Your earlier upload didn&apos;t reach us, so the video essay isn&apos;t finished yet. Please record your answer again — it only takes a couple of minutes.
        </Notice>
      )}
      {/* Blocked camera/mic is the thing to fix first, so it goes to the top (70a). */}
      {v.check === "blocked" && <CamCheck />}

      <section className="card x-prompt">
        <span className="eyebrow">Your question</span>
        <h2 className="x-q">{VIDEO_PROMPT}</h2>
        <ul className="x-facts">
          <li><Timer size={18} /> Up to 2 minutes</li>
          <li><VideoCamera size={18} /> Camera + mic needed</li>
          <li><ArrowCounterClockwise size={18} /> <span><b>You can re-record until you submit.</b> Once you submit, it&apos;s final.</span></li>
        </ul>
        <p className="x-privacy"><LockSimple size={15} /> Only the SSB admissions team will see your video.</p>
      </section>

      <section className="card">
        <details className="x-tips" open>
          <summary><h3>Tips for a great answer <CaretDown size={16} className="x-caret" aria-hidden /></h3><span className="muted small">1–2 minutes is perfect</span></summary>
          <ul>
            {TIPS.map(([ic, t]) => <li key={t}><span className="x-tip-ic">{ic}</span>{t}</li>)}
          </ul>
        </details>
      </section>

      {v.check !== "blocked" && <CamCheck />}

      <CtaBar title="Section 3 of 3 · Video essay" sub={v.check === "blocked" ? "Allow camera and microphone access, then record" : "Up to 2 minutes · re-record until you submit"}>
        <Btn onClick={openRecorder}><VideoCamera size={16} /> Record your answer</Btn>
      </CtaBar>
      {v.recorder && <Recorder />}
    </>
  );
}

function CamCheck() {
  const { s, update } = useStore();
  const c = s.video.check;
  if (c === "blocked")
    return (
      <section className="card x-blocked" role="alert">
        <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <span className="x-blk-ic"><WarningCircle size={22} weight="fill" /></span>
          <div>
            <h3>We can&apos;t access your camera or microphone</h3>
            <p className="sub">Your browser blocked them for this site. To allow access:</p>
          </div>
        </div>
        <ol className="steps x-steps">
          <li><b>1.</b> Click the camera icon (or the lock) in your browser&apos;s address bar.</li>
          <li><b>2.</b> Set Camera and Microphone to <b>Allow</b>.</li>
          <li><b>3.</b> Come back here and click <b>Try again</b>.</li>
        </ol>
        <div className="row">
          <Btn onClick={() => update((d) => { d.video.check = "ok"; toast(d, "Camera and microphone connected"); })}><ArrowCounterClockwise size={16} /> Try again</Btn>
          <Btn kind="secondary" onClick={() => update((d) => modal(d, "Continue on your phone", `We've sent a link to ${d.student.phone} on WhatsApp.`, "Open it on your phone to record your video essay there. Your other answers are already saved."))}>Continue on your phone</Btn>
        </div>
      </section>
    );
  return (
    <Card title="Check your camera & mic" sub="Optional — a quick check before you start." right={c === "ok" ? <Tag tone="green">Working</Tag> : undefined}>
      {c === "ok" ? (
        <div className="x-cam-ok">
          <div className="x-cam-prev" style={{ backgroundImage: `url(${CAM})` }} role="img" aria-label="Camera preview" />
          <div>
            <p className="x-ok"><CheckCircle size={18} weight="fill" /> Camera and microphone are working.</p>
            <div className="x-level" aria-label="Microphone level"><i /><i /><i /><i /><i /><i /><i /></div>
            <p className="muted small">Make sure your face is well lit and centred.</p>
          </div>
        </div>
      ) : (
        <div className="row">
          <Btn kind="secondary" onClick={() => update((d) => { d.video.check = "ok"; })}><Microphone size={16} /> Test camera &amp; mic</Btn>
        </div>
      )}
    </Card>
  );
}

const VA_STEPS: [string, string][] = [
  ["Listen", "to the instructions video clearly"],
  ["Tap “Get started”", "when you're ready to see the question"],
  ["Read the question", "and get ready to respond"],
  ["Press “Record”", "to begin responding"],
  ["Wait for the red dot", "then begin speaking"],
  ["Review your video", "select Yes to submit or No to record again. Once you submit, you can't re-record."],
  ["Submit your video", "clicking Yes uploads and saves it automatically"],
];

function Recorder() {
  const { s, update } = useStore();
  const v = s.video;
  const elapsed = v.recStart ? Math.max(0, Math.floor((s.now - v.recStart) / 1000)) : 0;
  const upMs = v.uploadAt ? Math.max(0, s.now - v.uploadAt) : 0;
  const uploading = v.phase === "uploading";

  // Auto-stop at the time limit.
  useEffect(() => {
    if (v.phase === "recording" && elapsed >= VIDEO_MAX_SEC)
      update((d) => { d.video.phase = "preview"; d.video.takeSec = VIDEO_MAX_SEC; d.video.takes += 1; d.video.recStart = null; toast(d, "Recording stopped at the 2-minute limit"); });
  }, [v.phase, elapsed, update]);
  // Upload → processing → submitted (or failed).
  useEffect(() => {
    if (v.phase !== "uploading") return;
    if (v.failNext && upMs >= 3000) {
      update((d) => { d.video.phase = "failed"; d.video.failNext = false; d.video.uploadAt = null; });
    } else if (upMs >= UPLOAD_MS + PROCESS_MS) {
      update((d) => {
        d.video.status = "completed";
        d.video.recorder = false;
        d.video.phase = "intro";
        d.video.submittedAt = d.now;
        d.video.durationSec = d.video.takeSec;
        d.video.takeSec = null;
        d.video.uploadAt = null;
        d.video.lost = false;
        d.video.processing = false;
        if (d.review.serverError?.section === "video") d.review.serverError = null;
        const all = SECTIONS.every((x) => d[x.id].status === "completed");
        toast(d, all ? "Video submitted. All 3 sections done!" : "Video submitted");
      });
    }
  }, [v.phase, v.failNext, upMs, update]);

  const shut = () => update((d) => { d.video.recorder = false; d.video.phase = "intro"; d.video.recStart = null; d.video.takeSec = null; d.video.closeAsk = false; });
  const close = () => {
    if (uploading) return;
    if (v.phase === "recording" || v.phase === "preview" || v.phase === "failed") update((d) => { d.video.closeAsk = true; });
    else shut();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !v.closeAsk) close(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const record = () => update((d) => { d.video.phase = "recording"; d.video.recStart = d.now; d.video.takeSec = null; });
  const stop = () => update((d) => { d.video.phase = "preview"; d.video.takeSec = elapsed; d.video.takes += 1; d.video.recStart = null; });
  const send = () => update((d) => { d.video.phase = "uploading"; d.video.uploadAt = d.now; });
  const again = () => update((d) => { d.video.phase = "question"; d.video.takeSec = null; d.video.recStart = null; });

  const pct = Math.min(100, Math.round((upMs / UPLOAD_MS) * 100));
  const take = v.takeSec ?? 0;

  let media: React.ReactNode;
  if (v.phase === "intro")
    media = (
      <div className="x-va-steps">
        <h4>Step-by-step recording instructions</h4>
        <ol>
          {VA_STEPS.map(([b, t], i) => <li key={b}><span>{i + 1}</span><p><b>{b}</b> – {t}</p></li>)}
        </ol>
      </div>
    );
  else if (v.phase === "blocked")
    media = <div className="x-va-center"><VideoCamera size={44} /><p>Camera unavailable</p></div>;
  else if (v.phase === "question")
    media = <div className="x-va-center x-va-q"><span>Your question</span><p>{VIDEO_PROMPT}</p><small>Take a moment to think. Recording starts only when you press Record.</small></div>;
  else
    media = (
      <div className="x-va-cam" style={{ backgroundImage: `url(${CAM})` }}>
        {v.phase === "recording" ? (
          <>
            <span className="x-rec"><i /> REC {mmss(elapsed)}</span>
            <div className="x-va-track"><i style={{ width: `${(elapsed / VIDEO_MAX_SEC) * 100}%` }} /></div>
          </>
        ) : (
          <>
            {v.phase !== "uploading" && <span className="x-va-play" aria-hidden><Play size={26} weight="fill" /></span>}
            <span className="x-va-dur">{mmss(take)}</span>
          </>
        )}
      </div>
    );

  let side: React.ReactNode;
  switch (v.phase) {
    case "intro":
      side = (
        <>
          <h3>Ready when you are</h3>
          <p>Find a quiet, well-lit spot. You&apos;ll see the question next — recording starts only when you press Record.</p>
          <Btn className="x-va-cta" onClick={() => update((d) => { d.video.phase = d.video.check === "blocked" ? "blocked" : "question"; })}>Get started!</Btn>
        </>
      );
      break;
    case "blocked":
      side = (
        <>
          <span className="x-va-bad"><WarningCircle size={28} weight="fill" /></span>
          <h3>We can&apos;t access your camera or microphone</h3>
          <ol className="x-va-ol">
            <li>Click the camera icon in your address bar.</li>
            <li>Set Camera and Microphone to Allow.</li>
            <li>Click Try again.</li>
          </ol>
          <Btn className="x-va-cta" onClick={() => update((d) => { d.video.check = "ok"; d.video.phase = "question"; })}>Try again</Btn>
        </>
      );
      break;
    case "question":
      side = (
        <>
          <span className="eyebrow">Question 1 of 1</span>
          <h3>{VIDEO_PROMPT}</h3>
          <p>Up to 2:00. You can record again before you submit.</p>
          <Btn className="x-va-cta x-va-rec" onClick={record}><Record size={18} weight="fill" /> Record</Btn>
        </>
      );
      break;
    case "recording":
      side = (
        <>
          <span className="x-va-timer" aria-live="off">{mmss(elapsed)} <small>/ {mmss(VIDEO_MAX_SEC)}</small></span>
          <p>{elapsed >= VIDEO_MAX_SEC - 15 ? `Wrap up — recording stops in ${VIDEO_MAX_SEC - elapsed}s.` : "Speak naturally and look at the camera."}</p>
          <Btn kind="danger" className="x-va-cta" disabled={elapsed < VIDEO_MIN_SEC} onClick={stop}><Stop size={18} weight="fill" /> Stop recording</Btn>
          {elapsed < VIDEO_MIN_SEC && <span className="x-va-note">You can stop after {mmss(VIDEO_MIN_SEC)}</span>}
          <button className="x-link" onClick={record}>Start over</button>
        </>
      );
      break;
    case "preview":
      side = (
        <>
          <h3>Happy with your answer?</h3>
          <p>Take {v.takes} · {mmss(take)}. <b>Once you submit, you can&apos;t re-record.</b></p>
          <Btn className="x-va-cta" onClick={send}><CheckCircle size={18} /> Yes, submit video</Btn>
          <Btn kind="secondary" className="x-va-cta" onClick={again}><ArrowCounterClockwise size={18} /> No, record again</Btn>
        </>
      );
      break;
    case "uploading":
      side = upMs < UPLOAD_MS ? (
        <>
          <CircleNotch size={32} className="x-spin x-va-spin" />
          <h3>Uploading your video… {pct}%</h3>
          <div className="meter x-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress"><i style={{ width: `${pct}%` }} /></div>
          <p>Keep this window open.</p>
        </>
      ) : (
        <>
          <CircleNotch size={32} className="x-spin x-va-spin" />
          <h3>Processing…</h3>
          <p>Usually under a minute. Keep this window open.</p>
        </>
      );
      break;
    case "failed":
      side = (
        <>
          <span className="x-va-bad"><WarningCircle size={28} weight="fill" /></span>
          <h3>Your video didn&apos;t upload</h3>
          <p>Your connection may have dropped. Your answer wasn&apos;t submitted, so you can try again or record again.</p>
          <Btn className="x-va-cta" onClick={send}><ArrowCounterClockwise size={18} /> Try again</Btn>
          <Btn kind="secondary" className="x-va-cta" onClick={again}>Record again</Btn>
        </>
      );
      break;
  }

  return (
    <div className="x-va-scrim">
      <div className="x-va" role="dialog" aria-modal aria-labelledby="x-va-t">
        <header className="x-va-head">
          <div>
            <b id="x-va-t">Video essay · {({ intro: "Get ready", blocked: "Camera needed", question: "Your question", recording: "Recording", preview: "Review your take", uploading: "Uploading", failed: "Upload failed" } as const)[v.phase]}</b>
            <span>{VIDEO_PROMPT}</span>
          </div>
          <button className="x-va-close" aria-label="Close recorder" disabled={uploading} title={uploading ? "Wait for the upload to finish" : "Close"} onClick={close}><X size={20} /></button>
        </header>
        <div className="x-va-body">
          <div className="x-va-media">
            <div className="x-va-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ssb-mark.svg" width={22} height={30} alt="" />
              <div><b>SCALER</b><span>School of Business</span></div>
            </div>
            {media}
          </div>
          <div className="x-va-side" aria-live="polite">{side}</div>
        </div>
        <div className="x-va-foot"><SpeakerHigh size={14} /> Powered by VideoAsk · Scaler School of Business</div>
      </div>
      {v.closeAsk && (
        <Dialog
          title="Leave the recorder?"
          onClose={() => update((d) => { d.video.closeAsk = false; })}
          actions={<>
            <Btn kind="secondary" onClick={() => update((d) => { d.video.closeAsk = false; })}>Keep recording</Btn>
            <Btn kind="danger" onClick={shut}>Leave</Btn>
          </>}
        >
          <p className="muted" style={{ fontSize: 14 }}>Your recording hasn&apos;t been submitted and will be lost.</p>
        </Dialog>
      )}
    </div>
  );
}

function VideoPlayer({ sec, processing }: { sec: number; processing?: boolean }) {
  const { s, update } = useStore();
  if (processing)
    return <div className="x-player proc"><CircleNotch size={28} className="x-spin" /><span>Processing your video…</span></div>;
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
  const allDone = SECTIONS.every((x) => s[x.id].status === "completed");
  return (
    <>
      <Intro title="Video essay" sub={readOnly ? "Your recorded answer, submitted with your application." : "Your answer is in. It's saved with your application."} status={readOnly ? "Submitted" : "Completed"} tone="green" />
      {readOnly && <SubmittedBanner />}
      <section className="card x-prompt">
        <div className="row between" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
          <span className="eyebrow">Your question</span>
          {v.processing ? <Tag tone="blue">Processing</Tag> : <Tag tone="green">Submitted</Tag>}
        </div>
        <h2 className="x-q">{VIDEO_PROMPT}</h2>
        <VideoPlayer sec={dur} processing={v.processing} />
        <p className="muted small">{mmss(dur)} · Submitted {fmt.date(at)} · {fmt.time(at)} IST</p>
        {v.processing && !readOnly && (
          <p className="muted small">We&apos;re still processing your video. Usually a few minutes. You don&apos;t need to wait: this section already counts as done.</p>
        )}
        <div className="hint"><LockSimple size={16} /> Video essays can&apos;t be re-recorded after submission.</div>
      </section>
      {readOnly ? (
        <BackToSummary />
      ) : (
        <CtaBar title={allDone ? "All 3 sections done" : "Video essay submitted"} sub={allDone ? "Review your answers, then submit your application" : "Finish the remaining sections, then review"}>
          <Btn onClick={() => { update((d) => { d.ui.section = "review"; d.video.playing = false; }); scrollTop(); }}>Continue to review <ArrowRight size={16} /></Btn>
        </CtaBar>
      )}
    </>
  );
}

// ===========================================================================
// Review and submit (80–83) · Submitted (90–91)
// ===========================================================================
export function ReviewScreen() {
  const { s } = useStore();
  return s.app.submitted ? <Submitted /> : <Review />;
}

/** Key academic answers, read from the academic area's slice. */
function academicRows(s: State): [string, string][] {
  const a = s.academic;
  if (!a.cls?.c10?.score?.value) {
    // Section marked completed by another area's scenario without data.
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

function secPill(s: State, id: SectionId): [string, "green" | "blue" | "gray" | "amber"] {
  if (s.app.submitted) return ["Submitted", "green"];
  if (s.review.serverError?.section === id) return ["Action needed", "amber"];
  const st = s[id].status;
  return st === "completed" ? ["Completed", "green"] : st === "in_progress" ? ["In progress", "blue"] : ["Not started", "gray"];
}

const ACTION: Record<SectionId, string> = { academic: "Finish Academic details", extra: "Finish Extracurriculars", video: "Record video essay" };

function SectionSummaries({ busy }: { busy?: boolean }) {
  const { s, update } = useStore();
  const go = (id: SectionId) => { update((d) => { d.ui.section = id; }); scrollTop(); };
  let open = true;
  return (
    <div className="x-secs">
      {SECTIONS.map((x) => {
        const st = s[x.id].status;
        const locked = !open && !s.app.submitted;
        if (st !== "completed") open = false;
        const done = st === "completed" || s.app.submitted;
        // Same wording as the sidebar (P17): a locked section reads "Locked" in both places.
        const [pill, tone] = locked && !done ? ["Locked", "gray" as const] : secPill(s, x.id);
        const prev = SECTIONS[SECTIONS.findIndex((y) => y.id === x.id) - 1];
        let action: React.ReactNode = null;
        if (s.app.submitted) action = <Btn kind="ghost" sm onClick={() => go(x.id)}><Eye size={15} /> View</Btn>;
        else if (done && x.id !== "video") action = <Btn kind="ghost" sm disabled={busy} onClick={() => go(x.id)}><PencilSimple size={15} /> Edit</Btn>;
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
                  <span className="muted small"><LockSimple size={14} /> Unlocks after {prev?.title}</span>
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
        {items.map((a) => (
          <li key={a.id}><Trophy size={16} /><span><b>{a.title}</b> <span className="muted">· {achMeta(a)}</span></span></li>
        ))}
      </ul>
    </>
  );
}

function VideoSummary() {
  const { s } = useStore();
  const v = s.video;
  const dur = v.durationSec ?? 108;
  const at = v.submittedAt ?? s.app.submittedAt ?? s.now;
  return (
    <div className="x-vsum">
      <div className="x-vthumb" style={{ backgroundImage: `url(${CAM})` }}><Play size={16} weight="fill" /></div>
      <div>
        <b className="small">“{VIDEO_PROMPT}”</b>
        <span className="muted small">{mmss(dur)} · Recorded {fmt.date(at)} · <span className="x-nowrap">{fmt.time(at)} IST</span></span>
        {!s.app.submitted && <span className="muted small"><LockSimple size={13} /> Final, can&apos;t be changed</span>}
      </div>
    </div>
  );
}

function Review() {
  const { s, update } = useStore();
  const r = s.review;
  const done = SECTIONS.filter((x) => s[x.id].status === "completed").length;
  const allDone = done === SECTIONS.length;
  const left = SECTIONS.filter((x) => s[x.id].status !== "completed");
  const wait = r.slow ? 14_000 : 3_000;
  const elapsed = r.submitAt ? s.now - r.submitAt : 0;

  // Simulated server response.
  useEffect(() => {
    if (!r.submitting || elapsed < wait) return;
    update((d) => {
      d.review.submitting = false;
      d.review.confirm = false;
      d.review.slow = false;
      d.review.submitAt = null;
      if (d.review.failNext) {
        d.review.failNext = false;
        d.review.submitError = true;
        toast(d, "We couldn't submit your application. Your answers are saved; try again.", "err");
        return;
      }
      d.app.submitted = true;
      d.app.submittedAt = d.now;
      d.ui.section = "review";
      d.ui.toast = null;
    });
    scrollTop();
  }, [r.submitting, elapsed, wait, update]);

  const submit = () => {
    if (!r.truth || !r.parent) {
      update((d) => { d.review.declErr = true; toast(d, "Tick both declarations to submit", "err"); });
      setTimeout(() => focusId(!r.truth ? "x-decl-truth" : "x-decl-parent"), 40);
      return;
    }
    update((d) => { d.review.confirm = true; });
  };
  const confirmSubmit = () => update((d) => { d.review.submitting = true; d.review.submitAt = d.now; d.review.submitError = false; });
  const go = (id: SectionId) => { update((d) => { d.ui.section = id; }); scrollTop(); };
  const setDecl = (k: "truth" | "parent", v: boolean) =>
    update((d) => {
      d.review[k] = v;
      if (d.review.truth && d.review.parent) { d.review.declErr = false; if (d.ui.toast?.tone === "err") d.ui.toast = null; }
    });

  return (
    <>
      <Intro title="Review and submit" sub="Check each section before you submit. You can't change your answers afterwards." status={allDone ? "Ready to submit" : "In progress"} tone={allDone ? "green" : "blue"} />

      {r.serverError ? (
        <div className="x-errsum" role="alert">
          <WarningCircle size={20} weight="fill" />
          <div>
            <b>Some sections aren&apos;t finished</b>
            <p>{r.serverError.message}</p>
            <button className="x-link" onClick={() => go(r.serverError!.section)}>Check {SECTIONS.find((x) => x.id === r.serverError!.section)?.title.toLowerCase()} <ArrowRight size={14} /></button>
          </div>
        </div>
      ) : r.submitError ? (
        <div className="x-errsum" role="alert">
          <WarningCircle size={20} weight="fill" />
          <div>
            <b>We couldn&apos;t submit your application</b>
            <p>Your answers are saved. Check your connection and try again.</p>
            <Btn kind="secondary" sm onClick={confirmSubmit} disabled={r.submitting}>{r.submitting ? <><CircleNotch size={14} className="x-spin" /> Submitting…</> : "Try again"}</Btn>
          </div>
        </div>
      ) : !allDone ? (
        <Notice tone="amber" title={`Finish ${left.length} ${left.length === 1 ? "section" : "sections"} to submit.`}>
          {left.map((x) => x.title).join(" and ")} {left.length === 1 ? "isn't" : "aren't"} complete yet. Your answers so far are saved.
        </Notice>
      ) : null}

      <section className="card">
        <div>
          <h3>Your application</h3>
          <p className="sub">{done} of {SECTIONS.length} sections completed</p>
        </div>
        <SectionSummaries busy={r.submitting} />
      </section>

      <section className="card" aria-labelledby="x-decl-h">
        <h3 id="x-decl-h">Declaration</h3>
        <label className="check x-check">
          <input id="x-decl-truth" type="checkbox" checked={r.truth} disabled={r.submitting} aria-invalid={r.declErr && !r.truth} onChange={(e) => setDecl("truth", e.target.checked)} />
          <span>I confirm the information and documents I&apos;ve shared are true and my own. I understand that false information can lead to my application or admission being cancelled.</span>
        </label>
        <label className="check x-check">
          <input id="x-decl-parent" type="checkbox" checked={r.parent} disabled={r.submitting} aria-invalid={r.declErr && !r.parent} onChange={(e) => setDecl("parent", e.target.checked)} />
          <span>My parent/guardian ({s.student.parent.name}) is aware of this application and the fees involved.</span>
        </label>
        {r.declErr && (!r.truth || !r.parent) && <span className="x-err" role="alert"><WarningCircle size={14} weight="fill" /> Tick both boxes to submit your application.</span>}
        <div className="hint"><Receipt size={16} /> After you submit, you&apos;ll pay the {fmt.money(s.fee.amount)} application fee to finish.</div>
      </section>

      <CtaBar
        title={!allDone ? `Finish ${left.length} more ${left.length === 1 ? "section" : "sections"} to submit` : r.submitError ? "Your application isn't submitted yet" : "Ready to submit"}
        sub={!allDone ? `${done} of ${SECTIONS.length} sections done` : r.submitError ? "Your answers are saved · try again" : "You can't change your answers after submitting"}
      >
        <Btn disabled={!allDone || r.submitting} onClick={submit}>
          {r.submitting ? <><CircleNotch size={16} className="x-spin" /> Submitting…</> : r.submitError ? <><ArrowCounterClockwise size={16} /> Try submitting again</> : "Submit application"}
        </Btn>
      </CtaBar>

      {r.confirm && (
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
          <p style={{ fontSize: 14 }}>You won&apos;t be able to change your answers after this. Next, you&apos;ll pay the {fmt.money(s.fee.amount)} application fee.</p>
          {r.submitting && elapsed >= 10_000 && <p className="x-still" role="status"><Info size={15} /> Still submitting, don&apos;t close this page.</p>}
        </Dialog>
      )}
    </>
  );
}

function Submitted() {
  const { s, update } = useStore();
  const at = s.app.submittedAt ?? s.now;
  const paid = s.fee.status === "paid";
  const fee = fmt.money(s.fee.amount);
  const toDash = () => update((d) => { d.ui.dashView = null; });
  return (
    <>
      <Intro title="Your application" sub="Submitted · view only. You can no longer change your answers." status="Submitted" tone="green" />
      {paid ? (
        <Notice tone="blue" title={`Submitted on ${fmt.day(at)}. View only.`} />
      ) : (
        <section className="hero x-hero" aria-live="polite">
          <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
            <span className="hero-ic"><SealCheck size={28} /></span>
            <div>
              <div className="when">Application submitted 🎉</div>
              <div style={{ opacity: 0.9 }}>{fmt.longDate(at)} · {fmt.time(at)} IST</div>
            </div>
          </div>
          <div className="grid2" style={{ gap: 12 }}>
            <div>
              <div className="lbl">Application ID</div>
              <span className="x-hero-id">
                {s.student.appId}
                <button className="x-hero-copy" aria-label="Copy application ID" onClick={() => copyText(s.student.appId).then((ok) => update((d) => toast(d, ok ? "Application ID copied" : `Application ID: ${d.student.appId}`)))}><Copy size={15} /></button>
              </span>
            </div>
            <div><div className="lbl">Programme</div>{s.student.program} · {s.student.school}</div>
          </div>
          <div className="row">
            <Link className="btn light" href="/dashboard" onClick={toDash}>Pay application fee · {fee}</Link>
            <button className="btn outline-w" onClick={() => update((d) => toast(d, "Downloading your application (PDF)…"))}><FileText size={16} /> Download PDF copy</button>
          </div>
          <div className="note"><b>One last step.</b> Pay the {fee} fee to complete your application. We&apos;ve emailed a copy of your answers to {s.student.email}.</div>
        </section>
      )}

      <section className="card">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <h3>Your answers</h3>
            <p className="sub">Submitted {fmt.dt(at)} IST</p>
          </div>
          {paid && <Btn kind="secondary" sm onClick={() => update((d) => toast(d, "Downloading your application (PDF)…"))}><FileText size={15} /> Download PDF copy</Btn>}
        </div>
        <SectionSummaries />
      </section>

      {paid ? (
        <CtaBar title="Application complete" sub={`Application fee paid${s.fee.paidAt ? ` on ${fmt.day(s.fee.paidAt)}` : ""} · next steps are on your dashboard`}>
          <Link className="btn primary" href="/dashboard" onClick={toDash}>Go to dashboard <ArrowRight size={16} /></Link>
        </CtaBar>
      ) : (
        <CtaBar title="Next: pay the application fee" sub={`${fee} · completes your application`}>
          <Link className="btn primary" href="/dashboard" onClick={toDash}><Receipt size={16} /> Pay application fee · {fee}</Link>
        </CtaBar>
      )}
    </>
  );
}
