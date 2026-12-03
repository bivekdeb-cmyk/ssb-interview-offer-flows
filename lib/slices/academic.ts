// AREA 4 · Academic details & uploads — owned by the academic agent.
import type { Scenario, SectionStatus, State } from "../model";
import { MIN, HOUR, DAY } from "../core";
import { finishSsat } from "./ssat";

// ---------- types ----------
export type ScoreType = "pct" | "cgpa";
export type Score = { type: ScoreType; outOf: "10" | "4" | "5"; value: string };
export type FileErr = "failed" | "protected";
export type RejectReason = "too_large" | "wrong_type" | "empty";
export type UploadFile = {
  id: string;
  name: string;
  bytes: number;
  mime: string;
  status: "uploading" | "done" | "error";
  progress: number;
  error?: FileErr;
  /** Upload attempts (simulated failures only happen on the first try). */
  tries: number;
  at: number | null;
  /** Image with a short side < 800px (62d hint). */
  small?: boolean;
};
export type Upload = {
  file: UploadFile | null;
  /** Client-side rejection before upload (too large / wrong type / empty). */
  rejected: { name: string; bytes: number; reason: RejectReason } | null;
  confirmRemove: boolean;
  removed: { file: UploadFile; at: number } | null;
};
export type ClassId = "c10" | "c11" | "c12";
export type ClassBlock = {
  score: Score;
  board: string;
  state: string;
  boardOther: string;
  upload: Upload;
  /** Class 12 only: are results out? */
  status: "" | "out" | "awaited";
  /** Class 12 awaited: expected board exam month + optional pre-board score. */
  examMonth: string;
  pre: Score;
};
export type EntranceId = "jee" | "sat" | "cuet" | "ipmat";
export type AcademicData = { cls: Record<ClassId, ClassBlock>; entrance: Record<EntranceId, string> };
export type SaveState = "idle" | "saving" | "saved" | "failed" | "offline";

export type AcademicSlice = AcademicData & {
  status: SectionStatus;
  showEntrance: boolean;
  /** Field key → message (e.g. "c10.score"). */
  errors: Record<string, string>;
  /** Which error summary to show at the top ("server" = 63). */
  summary: "none" | "client" | "server";
  save: { state: SaveState; at: number | null };
  completedAt: number | null;
  /** Last saved copy (completed mode) — Discard restores it. */
  saved: AcademicData | null;
  /** Completed section edited but not saved yet. */
  dirty: boolean;
  /** "Leave without saving?" dialog open (65a). */
  guard: boolean;
  /** Class whose file preview is open (62c). */
  preview: ClassId | null;
};

// ---------- constants ----------
export const MAX_BYTES = 5 * 1024 * 1024;
export const ACCEPT_EXT = ["pdf", "jpg", "jpeg", "png"];
export const ACCEPT_ATTR = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
export const CLASS_TITLE: Record<ClassId, string> = { c10: "Class 10", c11: "Class 11", c12: "Class 12" };
export const BOARDS = ["CBSE", "CISCE (ICSE / ISC)", "State board", "IB", "Cambridge (IGCSE / AS & A Level)", "NIOS", "Other"];
export const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan",
  "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];
export const EXAM_MONTHS = ["Feb–Mar 2027", "Apr–May 2027"];
export const ENTRANCE: { id: EntranceId; label: string; help: string; min: number; max: number; step?: number; maxDp: number; err: string }[] = [
  { id: "jee", label: "JEE Main percentile", help: "0–100, as on your scorecard", min: 0, max: 100, maxDp: 7, err: "Enter a percentile between 0 and 100." },
  { id: "sat", label: "SAT score", help: "400–1600", min: 400, max: 1600, step: 10, maxDp: 0, err: "SAT scores range from 400 to 1600." },
  { id: "cuet", label: "CUET score", help: "Enter your normalised score", min: 0, max: 1000, maxDp: 4, err: "Enter your CUET normalised score (0–1000)." },
  { id: "ipmat", label: "IPMAT score", help: "Indore or Rohtak, enter your total", min: 0, max: 480, maxDp: 2, err: "Enter an IPMAT total between 0 and 480." },
];

const emptyScore = (): Score => ({ type: "pct", outOf: "10", value: "" });
const emptyUpload = (): Upload => ({ file: null, rejected: null, confirmRemove: false, removed: null });
const emptyClass = (): ClassBlock => ({ score: emptyScore(), board: "", state: "", boardOther: "", upload: emptyUpload(), status: "", examMonth: "", pre: emptyScore() });

export const initAcademic = (): AcademicSlice => ({
  status: "not_started",
  cls: { c10: emptyClass(), c11: emptyClass(), c12: emptyClass() },
  entrance: { jee: "", sat: "", cuet: "", ipmat: "" },
  showEntrance: false,
  errors: {},
  summary: "none",
  save: { state: "idle", at: null },
  completedAt: null,
  saved: null,
  dirty: false,
  guard: false,
  preview: null,
});

// ---------- formatting ----------
export function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}
export const fmtScore = (s: Score) => (!s.value ? "" : s.type === "pct" ? `${s.value}%` : `${s.value} CGPA (out of ${s.outOf})`);
export const boardLabel = (c: ClassBlock) => (c.board === "State board" ? (c.state ? `State board · ${c.state}` : "State board") : c.board === "Other" ? c.boardOther || "Other" : c.board);
export const ext = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

// ---------- validation ----------
const NUM = /^\d+(\.\d+)?$/;
const dp = (v: string) => (v.includes(".") ? v.split(".")[1].length : 0);

/** Range/format check for a class score. Returns a friendly message or null. */
export function scoreError(s: Score, who: string): string | null {
  const v = s.value.trim();
  if (!v) return null;
  if (!NUM.test(v)) return `Enter ${who} score as a number, e.g. ${s.type === "pct" ? "92.4" : "9.2"}.`;
  const n = Number(v);
  if (s.type === "pct") {
    if (n > 100) {
      const g = n / 10;
      return `Enter a percentage between 0 and 100.${g <= 100 ? ` Did you mean ${g.toFixed(1)}?` : ""}`;
    }
    if (dp(v) > 2) return "Use up to 2 decimals, as printed on your marksheet.";
    return null;
  }
  const max = Number(s.outOf);
  if (n > max) return `CGPA must be between 0 and ${max}.`;
  if (dp(v) > 2) return "Use up to 2 decimals, as printed on your marksheet.";
  return null;
}
/** "Did you mean 94.0?" suggestion for out-of-range percentages. */
export function scoreSuggestion(s: Score): string | null {
  if (s.type !== "pct" || !NUM.test(s.value)) return null;
  const n = Number(s.value);
  return n > 100 && n / 10 <= 100 ? (n / 10).toFixed(1) : null;
}
export function entranceError(id: EntranceId, v: string): string | null {
  const e = ENTRANCE.find((x) => x.id === id)!;
  const t = v.trim();
  if (!t) return null;
  if (!NUM.test(t)) return e.err;
  const n = Number(t);
  if (n < e.min || n > e.max) return e.err;
  if (e.step && n % e.step !== 0) return "SAT scores go up in steps of 10, e.g. 1420.";
  if (dp(t) > e.maxDp) return e.maxDp === 0 ? e.err : `Use up to ${e.maxDp} decimals.`;
  return null;
}

/** Is the Class 11 marksheet required? (yes when Class 12 results are awaited — 60b) */
export const c11FileRequired = (a: AcademicData) => a.cls.c12.status === "awaited";
export const fileRequired = (a: AcademicData, id: ClassId) => id === "c10" || (id === "c11" && c11FileRequired(a)) || (id === "c12" && a.cls.c12.status === "out");

/** Full client-side check. Keys are field ids; order = on-screen order. */
export function validate(a: AcademicData): Record<string, string> {
  const e: Record<string, string> = {};
  (["c10", "c11", "c12"] as ClassId[]).forEach((id) => {
    const c = a.cls[id];
    const who = CLASS_TITLE[id];
    if (id === "c12") {
      if (!c.status) { e["c12.status"] = "Tell us whether your Class 12 results are out."; return; }
      if (c.status === "awaited") {
        if (!c.board) e["c12.board"] = "Choose your Class 12 board.";
        if (c.board === "State board" && !c.state) e["c12.state"] = "Choose your state.";
        if (c.board === "Other" && !c.boardOther.trim()) e["c12.boardOther"] = "Enter the name of your board.";
        if (!c.examMonth) e["c12.examMonth"] = "Choose when your board exams are.";
        const pe = scoreError(c.pre, "your pre-board");
        if (pe) e["c12.pre"] = pe;
        return;
      }
    }
    if (!c.score.value.trim()) e[`${id}.score`] = `Enter your ${who} score.`;
    else {
      const se = scoreError(c.score, `your ${who}`);
      if (se) e[`${id}.score`] = se;
    }
    if (!c.board) e[`${id}.board`] = `Choose your ${who} board.`;
    if (c.board === "State board" && !c.state) e[`${id}.state`] = "Choose your state.";
    if (c.board === "Other" && !c.boardOther.trim()) e[`${id}.boardOther`] = "Enter the name of your board.";
    const f = c.upload.file;
    if (f?.status === "uploading") e[`${id}.file`] = "Wait for this upload to finish.";
    else if (f?.status === "error") e[`${id}.file`] = f.error === "protected" ? "This PDF is password-protected. Replace it with an unlocked file." : "This upload failed. Retry or remove it.";
    else if (!f && fileRequired(a, id)) e[`${id}.file`] = `Upload your ${who} marksheet.`;
  });
  ENTRANCE.forEach((x) => {
    const m = entranceError(x.id, a.entrance[x.id]);
    if (m) e[`ent.${x.id}`] = m;
  });
  return e;
}

/** Short labels for the error summary links. */
export function errLabel(key: string): string {
  const [g, f] = key.split(".");
  if (g === "ent") return ENTRANCE.find((x) => x.id === f)?.label ?? "Entrance score";
  const who = CLASS_TITLE[g as ClassId];
  const map: Record<string, string> = { score: "score", board: "board", state: "board state", boardOther: "board name", file: "marksheet", status: "results status", examMonth: "exam month", pre: "pre-board score" };
  return `${who} ${map[f] ?? f}`;
}

export const anyUploading = (a: AcademicData) => (Object.values(a.cls) as ClassBlock[]).some((c) => c.upload.file?.status === "uploading");
export const dataOf = (a: AcademicSlice): AcademicData => JSON.parse(JSON.stringify({ cls: a.cls, entrance: a.entrance }));

// ---------- fixtures / helpers for other areas ----------
let fid = 0;
export const newFileId = () => `f${Date.now().toString(36)}${(fid++).toString(36)}`;
export function doneFile(name: string, bytes: number, at: number | null, extra: Partial<UploadFile> = {}): UploadFile {
  const e = ext(name);
  return { id: `fx-${name}`, name, bytes, mime: e === "pdf" ? "application/pdf" : e === "png" ? "image/png" : "image/jpeg", status: "done", progress: 100, tries: 1, at, ...extra };
}

/** Fills realistic, complete academic details (used by other areas' scenarios). */
export function fillAcademic(s: State) {
  const a = s.academic;
  const t = s.now - 2 * DAY;
  const cls = (v: string, file: UploadFile | null): ClassBlock => ({ ...emptyClass(), score: { type: "pct", outOf: "10", value: v }, board: "CBSE", upload: { ...emptyUpload(), file } });
  a.cls.c10 = cls("94.2", doneFile("class10_marksheet.pdf", 1_258_291, t));
  a.cls.c11 = cls("91.6", doneFile("class11_marksheet.pdf", 1_003_520, t));
  a.cls.c12 = { ...cls("92.8", doneFile("class12_marksheet.pdf", 1_468_006, t)), status: "out" };
  a.entrance = { jee: "", sat: "1420", cuet: "", ipmat: "" };
  a.showEntrance = true;
  a.errors = {};
  a.summary = "none";
  a.save = { state: "saved", at: t };
  if (a.status === "not_started") a.status = "in_progress";
}

export function finishAcademic(s: State) {
  fillAcademic(s);
  const a = s.academic;
  a.status = "completed";
  a.completedAt = s.now - 2 * DAY;
  a.save = { state: "saved", at: a.completedAt };
  a.saved = dataOf(a);
  a.dirty = false;
}

// ---------- scenarios ----------
const G = "Application · Academic details & uploads";
const base = (s: State) => { finishSsat(s); s.ui.section = "academic"; };
/** PDF 62 data: Class 10–11 uploaded, Class 12 results out but no marksheet yet, SAT 1420. */
function pdf62(s: State) {
  base(s);
  fillAcademic(s);
  const a = s.academic;
  a.cls.c10.upload.file = doneFile("class10_marksheet.pdf", 1_258_291, s.now - 6 * MIN);
  a.cls.c11.upload.file = doneFile("class11_marksheet.pdf", 1_003_520, s.now - 4 * MIN);
  a.cls.c12.upload.file = null;
  a.save = { state: "saved", at: s.now - 2 * MIN };
}

export const ACADEMIC_SCENARIOS: Scenario[] = [
  { id: "60", group: G, title: "Academic details: empty (first section)", rule: "Score type + score, board and marksheet per class; Class 10 marksheet required; entrance scores optional and collapsed", route: "/application", build: base },
  {
    id: "60a", group: G, added: true, title: "Autosave couldn't save", rule: "Answers autosave on change; a failed save shows 'Couldn't save – Retry' in the CTA bar", route: "/application",
    build: (s) => {
      base(s);
      const a = s.academic;
      a.status = "in_progress";
      a.cls.c10.score.value = "94.2";
      a.cls.c10.board = "CBSE";
      a.cls.c11.board = "CBSE";
      a.cls.c12.board = "CBSE";
      a.save = { state: "failed", at: s.now - 3 * MIN };
    },
  },
  {
    id: "60b", group: G, added: true, title: "Class 12 results awaited", rule: "Score + marksheet hidden; expected exam month required, pre-board score optional; Class 11 marksheet becomes required", route: "/application",
    build: (s) => {
      pdf62(s);
      const c = s.academic.cls.c12;
      c.status = "awaited";
      c.score.value = "";
      c.examMonth = "Feb–Mar 2027";
      c.pre = { type: "pct", outOf: "10", value: "90.4" };
    },
  },
  {
    id: "61", group: G, title: "Save & continue with blanks", rule: "Error summary at the top (linked to each field) + field-specific messages; draft kept, section stays In progress", route: "/application",
    build: (s) => {
      base(s);
      const a = s.academic;
      a.status = "in_progress";
      a.errors = validate(a);
      a.summary = "client";
      a.save = { state: "saved", at: s.now - MIN };
    },
  },
  { id: "62", group: G, title: "Filled, uploaded marksheets", rule: "File row shows name · size · upload time with View / Replace / Remove", route: "/application", build: pdf62 },
  {
    id: "62a", group: G, added: true, title: "Uploading a marksheet", rule: "Progress bar with % and Cancel; Save & continue is disabled until uploads finish", route: "/application",
    build: (s) => {
      pdf62(s);
      s.academic.cls.c12.upload.file = { ...doneFile("class12_marksheet.pdf", 1_468_006, null), id: "fx-up", status: "uploading", progress: 38, tries: 1 };
    },
  },
  { id: "62b", group: G, added: true, title: "Remove file confirm", rule: "Inline confirm in the file row; after removing, Undo stays available for a few seconds", route: "/application", build: (s) => { pdf62(s); s.academic.cls.c10.upload.confirmRemove = true; } },
  { id: "62c", group: G, added: true, title: "Preview a marksheet", rule: "View opens the file in a dialog with Replace and Close", route: "/application", build: (s) => { pdf62(s); s.academic.preview = "c10"; } },
  {
    id: "62d", group: G, added: true, title: "Image quality hint", rule: "Photos under 800px on the short side get an amber 'may be hard to read' hint; doesn't block saving", route: "/application",
    build: (s) => { pdf62(s); s.academic.cls.c11.upload.file = doneFile("IMG_2041.jpg", 186_000, s.now - 3 * MIN, { small: true }); },
  },
  {
    id: "63", group: G, title: "Server rejects an answer", rule: "Server error mapped to friendly copy on the field + summary at the top + banner by the CTA (fallback; client checks normally catch it)", route: "/application",
    build: (s) => {
      pdf62(s);
      const a = s.academic;
      a.cls.c10.score.value = "940";
      a.errors = { "c10.score": scoreError(a.cls.c10.score, "your Class 10")! };
      a.summary = "server";
    },
  },
  {
    id: "64", group: G, title: "Uploads: too large, wrong format, upload failed", rule: "Type and size (5 MB) checked before upload; failed uploads offer Retry / Remove. Tip: name a file '…fail…' to simulate a failure", route: "/application",
    build: (s) => {
      base(s);
      const a = s.academic;
      a.status = "in_progress";
      a.cls.c10.upload.rejected = { name: "too-large-marksheet.pdf", bytes: 6.2 * 1024 * 1024, reason: "too_large" };
      a.cls.c11.upload.rejected = { name: "marksheet.txt", bytes: 2_400, reason: "wrong_type" };
      a.cls.c12.status = "out";
      a.cls.c12.upload.file = { ...doneFile("marksheet.pdf", 1_310_720, null), id: "fx-fail", status: "error", error: "failed", progress: 60, tries: 1 };
      a.save = { state: "saved", at: s.now - MIN };
    },
  },
  {
    id: "64a", group: G, added: true, title: "Password-protected PDF", rule: "Unreadable / locked PDFs are flagged after upload with a Replace action. Tip: name a file '…password…' to simulate", route: "/application",
    build: (s) => { pdf62(s); s.academic.cls.c10.upload.file = { ...doneFile("class10_marksheet_locked.pdf", 842_000, null), status: "error", error: "protected" }; },
  },
  { id: "65", group: G, title: "Completed, editable (Save changes)", rule: "Save changes is disabled until something changes; 'Next: Extracurriculars' when nothing has changed", route: "/application", build: (s) => { base(s); finishAcademic(s); } },
  {
    id: "65a", group: G, added: true, title: "Unsaved changes guard", rule: "Leaving with unsaved edits asks: Save and leave / Leave without saving / Stay", route: "/application",
    build: (s) => { base(s); finishAcademic(s); s.academic.cls.c12.score.value = "93.4"; s.academic.dirty = true; s.academic.guard = true; },
  },
  {
    id: "65b", group: G, added: true, title: "Save success", rule: "Save changes validates, saves and confirms with a toast", route: "/application",
    build: (s) => { base(s); finishAcademic(s); s.academic.cls.c12.score.value = "93.4"; s.academic.saved = dataOf(s.academic); s.academic.save = { state: "saved", at: s.now }; s.ui.toast = { text: "Academic details saved." }; },
  },
  {
    id: "65c", group: G, added: true, title: "Edited, unsaved changes", rule: "Unsaved-changes notice; Save changes + Discard in the CTA bar", route: "/application",
    build: (s) => { base(s); finishAcademic(s); s.academic.cls.c12.score.value = "93.4"; s.academic.dirty = true; },
  },
  {
    id: "65d", group: G, added: true, title: "Read-only after submission", rule: "Once the application is submitted, answers show as text with view-only files", route: "/application",
    build: (s) => {
      base(s);
      finishAcademic(s);
      s.extra.status = "completed";
      s.video.status = "completed";
      s.app.submitted = true;
      s.app.submittedAt = s.now - 5 * HOUR;
    },
  },
  { id: "m05", group: "Mobile", title: "Mobile: application, academic details", rule: "View with the Mobile toggle · one column, 'Choose a file' + 'Take photo', sticky full-width CTA", route: "/application", build: base },
];
