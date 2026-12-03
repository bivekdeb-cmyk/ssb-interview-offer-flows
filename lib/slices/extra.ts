// AREA 5 · Extracurriculars, video essay, review & submit — owned by the application-finish agent.
import type { Scenario, SectionStatus, State, SectionId } from "../model";
import { SECTIONS } from "../model";
import { MIN, DAY } from "../core";
import { finishSsat } from "./ssat";
import { finishAcademic } from "./academic";

// ---------------------------------------------------------------------------
// Extracurriculars (66–68)
// ---------------------------------------------------------------------------
export const LEVELS = ["School", "Inter-school / District", "State", "National", "International"] as const;
export const CATEGORIES = ["Leadership", "Sports", "Arts & culture", "Academic / Olympiad", "Community service", "Entrepreneurship", "Other"] as const;
export const YEARS = ["2026", "2025", "2024", "2023", "2022", "Before 2022"] as const;
export const MAX_ACH = 5;
/** One limit everywhere (spec P3): 5 MB. */
export const MAX_FILE_KB = 5 * 1024;
export const LIMITS = { title: 80, role: 60, desc: 300 } as const;

export type Proof = { name: string; sizeKb: number; status: "uploading" | "done" | "error"; error?: string; /** sim-time upload start */ at?: number };
export type Achievement = {
  id: string;
  title: string;
  role: string;
  level: string;
  category: string;
  year: string;
  desc: string;
  proof: Proof | null;
  link: string;
};
export type ExtraSlice = {
  status: SectionStatus;
  items: Achievement[];
  /** Achievements shown expanded (the rest collapse into summary rows). */
  open: string[];
  /** Fields the applicant has left (inline validation shows after blur). */
  touched: Record<string, boolean>;
  /** Set after a failed Save & continue: every error shows + the error summary. */
  showErrors: boolean;
  /** Autosave indicator (G7). */
  saving: boolean;
  savedAt: number | null;
  /** Achievement id awaiting remove confirmation. */
  confirmRemove: string | null;
};

export const blankAchievement = (id: string): Achievement => ({ id, title: "", role: "", level: "", category: "", year: "", desc: "", proof: null, link: "" });
export const initExtra = (): ExtraSlice => ({ status: "not_started", items: [blankAchievement("a1")], open: ["a1"], touched: {}, showErrors: false, saving: false, savedAt: null, confirmRemove: null });

export const achFilled = (a: Achievement) => !!(a.title.trim() || a.role.trim() || a.level || a.category || a.year || a.desc.trim() || a.proof || a.link.trim());
const LINK_RE = /^https?:\/\/[^\s.]+\.[^\s]+$/i;

/** Field errors keyed `${achievementId}.${field}`. Achievement 1 is required; later ones are all-or-nothing (67a). */
export function validateExtra(items: Achievement[]): Record<string, string> {
  const e: Record<string, string> = {};
  items.forEach((a, i) => {
    if (i > 0 && !achFilled(a)) return;
    const k = (f: string) => `${a.id}.${f}`;
    if (!a.title.trim()) e[k("title")] = "Add a title.";
    else if (a.title.trim().length < 3) e[k("title")] = "Use at least 3 characters for the title.";
    if (!a.role.trim()) e[k("role")] = "Add your role.";
    if (!a.level) e[k("level")] = "Choose a level.";
    if (a.proof?.status === "uploading") e[k("proof")] = "Wait for the upload to finish.";
    if (a.proof?.status === "error") e[k("proof")] = "Remove the file that didn't upload, or choose another.";
    if (a.link.trim() && !LINK_RE.test(a.link.trim())) e[k("link")] = "Enter a full link starting with https://";
  });
  return e;
}
/** One achievement has a problem in any field. */
export const achHasError = (errs: Record<string, string>, id: string) => Object.keys(errs).some((k) => k.startsWith(id + "."));

/** Demo answers from the PDF (also used when another area marks the section completed without data). */
export const DEMO_ACH: Achievement[] = [
  { id: "a1", title: "Captain, school debate team", role: "Captain", level: "State", category: "Leadership", year: "2025", desc: "Led a 12-member team to the state inter-school debate final and ran weekly practice for juniors.", proof: { name: "debate-state-final.pdf", sizeKb: 842, status: "done" }, link: "" },
  { id: "a2", title: "Model United Nations", role: "Delegate", level: "National", category: "Leadership", year: "2024", desc: "", proof: null, link: "" },
];

export function fillExtra(s: State) {
  s.extra.items = structuredClone(DEMO_ACH);
  s.extra.open = [];
  s.extra.status = "in_progress";
  s.extra.savedAt = s.now - 2 * MIN;
}
export function finishExtra(s: State) {
  fillExtra(s);
  s.extra.status = "completed";
}
/** Items to show: demo answers when the section was completed by another area's scenario without data. */
export const extraItems = (s: State): Achievement[] => (s.extra.status === "completed" && !s.extra.items.some(achFilled) ? DEMO_ACH : s.extra.items);

// ---------------------------------------------------------------------------
// Video essay (70–72)
// ---------------------------------------------------------------------------
export const VIDEO_PROMPT = "Why do you want to pursue this programme at Scaler School of Business?";
export const VIDEO_MAX_SEC = 120;
export const VIDEO_MIN_SEC = 20;
/** Simulated upload: 0–8 s uploading, 8–12 s processing (sim clock). */
export const UPLOAD_MS = 8_000;
export const PROCESS_MS = 4_000;

/** Recorder flow inside the (simulated, SSB-branded) VideoAsk overlay. */
export type VideoPhase = "intro" | "blocked" | "question" | "recording" | "preview" | "uploading" | "failed";
export type VideoSlice = {
  status: SectionStatus;
  /** Recorder overlay open. */
  recorder: boolean;
  phase: VideoPhase;
  /** "Leave the recorder?" confirm (71a). */
  closeAsk: boolean;
  /** Camera/mic pre-check on 70 (70a = blocked). */
  check: "idle" | "ok" | "blocked";
  recStart: number | null;
  /** Length of the current, unsent take (seconds). */
  takeSec: number | null;
  takes: number;
  uploadAt: number | null;
  /** Make the next upload fail (scenario helper). */
  failNext: boolean;
  submittedAt: number | null;
  durationSec: number | null;
  /** Server still processing on revisit (72a). */
  processing: boolean;
  /** Server lost the video (83): record again. */
  lost: boolean;
  /** Inline playback of the submitted video. */
  playing: boolean;
};
export const initVideo = (): VideoSlice => ({
  status: "not_started", recorder: false, phase: "intro", closeAsk: false, check: "idle", recStart: null, takeSec: null, takes: 0,
  uploadAt: null, failNext: false, submittedAt: null, durationSec: null, processing: false, lost: false, playing: false,
});

export function finishVideo(s: State) {
  s.video.status = "completed";
  s.video.recorder = false;
  s.video.takes = 2;
  s.video.durationSec = 108;
  s.video.submittedAt = s.now - 30 * MIN;
}
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Review and submit (80–83) · Submitted (90–91)
// ---------------------------------------------------------------------------
export type ReviewSlice = {
  /** Declarations: information is true; parent/guardian is aware. */
  truth: boolean;
  parent: boolean;
  declErr: boolean;
  /** Submit confirmation dialog (80a). */
  confirm: boolean;
  submitting: boolean;
  submitAt: number | null;
  /** Slow server (81 snapshot): responds after ~14 s so "Still submitting" shows. */
  slow: boolean;
  /** Network/server failure on submit (81a). */
  submitError: boolean;
  failNext: boolean;
  /** Server rejected the submission because a section is incomplete (83). */
  serverError: { section: SectionId; message: string } | null;
};
export const initReview = (): ReviewSlice => ({ truth: false, parent: false, declErr: false, confirm: false, submitting: false, submitAt: null, slow: false, submitError: false, failNext: false, serverError: null });

export type NavItem = { id: SectionId | "review"; title: string; state: "done" | "on" | "todo" | "locked"; sub: string };
/** Left-panel items on /application. A section unlocks once the one before it is completed.
 *  "Review and submit" is always reachable so applicants can see what's left (82). */
export function appSections(s: State): NavItem[] {
  let open = true;
  const items: NavItem[] = SECTIONS.map((x) => {
    const st = s[x.id].status;
    const locked = !open && !s.app.submitted;
    const state: NavItem["state"] = st === "completed" || s.app.submitted ? "done" : locked ? "locked" : s.ui.section === x.id ? "on" : "todo";
    if (st !== "completed") open = false;
    // Same wording as the review rows (P17: sidebar and review list always match).
    const flagged = s.review.serverError?.section === x.id || (x.id === "video" && s.video.lost);
    const sub = s.app.submitted ? "Submitted" : st === "completed" ? "Completed" : locked ? "Locked" : flagged ? "Action needed" : st === "in_progress" ? "In progress" : "Not started";
    return { id: x.id, title: x.title, state, sub };
  });
  const done = SECTIONS.filter((x) => s[x.id].status === "completed").length;
  items.push({
    id: "review",
    title: "Review and submit",
    state: s.app.submitted ? "done" : s.ui.section === "review" ? "on" : "todo",
    sub: s.app.submitted ? "Submitted" : done === SECTIONS.length ? "Ready to submit" : `${done} of ${SECTIONS.length} sections done`,
  });
  return items;
}

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------
const G_EXTRA = "Application · Extracurriculars";
const G_VIDEO = "Application · Video essay";
const G_REVIEW = "Application · Review and submit";
const G_SUB = "Application · Submitted";

/** Info + SSAT done, academic details completed. */
function base(s: State) {
  finishSsat(s);
  finishAcademic(s); // fills realistic academic answers + marks completed
}
function upToVideo(s: State) {
  base(s);
  finishExtra(s);
  s.ui.section = "video";
}
function recorderAt(s: State, phase: VideoPhase) {
  upToVideo(s);
  s.video.status = "in_progress";
  s.video.recorder = true;
  s.video.phase = phase;
  s.video.check = "ok";
  if (phase !== "intro" && phase !== "question" && phase !== "recording") { s.video.takeSec = 108; s.video.takes = 1; }
}
function allDone(s: State) {
  upToVideo(s);
  finishVideo(s);
  s.ui.section = "review";
}
function submitted(s: State) {
  allDone(s);
  s.review.truth = true;
  s.review.parent = true;
  s.app.submitted = true;
  s.app.submittedAt = s.now - 2 * MIN;
}
const proofAt = (s: State, i: number, p: Proof) => { s.extra.items[i].proof = p; };

export const EXTRA_SCENARIOS: Scenario[] = [
  // ---- Extracurriculars ----
  { id: "66", group: G_EXTRA, title: "Extracurriculars: empty", rule: "Achievement 1 is required (title, role, level) · add up to 5", route: "/application",
    build: (s) => { base(s); s.ui.section = "extra"; } },
  { id: "67", group: G_EXTRA, title: "Two achievements filled", rule: "Finished achievements collapse into summary rows with Edit · autosaves", route: "/application",
    build: (s) => { base(s); fillExtra(s); s.ui.section = "extra"; } },
  { id: "67a", group: G_EXTRA, title: "Optional achievement half-filled", rule: "Achievements 2–5 are all-or-nothing: finish it or remove it", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); s.extra.items[1] = { ...s.extra.items[1], role: "", level: "" }; s.extra.open = ["a2"]; s.extra.showErrors = true; s.ui.section = "extra"; } },
  { id: "67b", group: G_EXTRA, title: "Proof uploading", rule: "Save & continue waits until the upload finishes", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); proofAt(s, 1, { name: "mun-best-delegate.jpg", sizeKb: 2310, status: "uploading", at: s.now + 6000 }); s.extra.open = ["a2"]; s.ui.section = "extra"; } },
  { id: "67c", group: G_EXTRA, title: "Proof rejected (too large / wrong format)", rule: "One limit everywhere: PDF, JPG or PNG up to 5 MB", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); proofAt(s, 1, { name: "mun-photos.heic", sizeKb: 7420, status: "error", error: "This file is 7.2 MB and in HEIC format. Upload a PDF, JPG or PNG up to 5 MB." }); s.extra.open = ["a2"]; s.ui.section = "extra"; } },
  { id: "67d", group: G_EXTRA, title: "Remove an achievement: confirm", rule: "Removing a filled achievement asks first", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); s.extra.confirmRemove = "a2"; s.ui.section = "extra"; } },
  { id: "68", group: G_EXTRA, title: "Save & continue with blanks", rule: "Field-specific errors + an error summary linked to each field", route: "/application",
    build: (s) => { base(s); s.extra.showErrors = true; s.ui.section = "extra"; } },
  { id: "68a", group: G_EXTRA, title: "Maximum of 5 reached", rule: "Add button replaced by a note", route: "/application", added: true,
    build: (s) => {
      base(s); fillExtra(s);
      s.extra.items.push(
        { id: "a3", title: "Inter-school football tournament", role: "Goalkeeper", level: "Inter-school / District", category: "Sports", year: "2025", desc: "", proof: null, link: "" },
        { id: "a4", title: "Weekend tuition for Class 5 students", role: "Volunteer teacher", level: "School", category: "Community service", year: "2024", desc: "", proof: null, link: "" },
        { id: "a5", title: "Handmade candle business on Instagram", role: "Founder", level: "School", category: "Entrepreneurship", year: "2025", desc: "Sold 300+ candles in 8 months; reinvested profits into packaging.", proof: null, link: "https://instagram.com/glowbyaarav" },
      );
      s.ui.section = "extra";
    } },

  // ---- Video essay ----
  { id: "70", group: G_VIDEO, title: "Video essay: ready to record", rule: "Up to 2 minutes · re-record until you submit; once submitted it's final", route: "/application",
    build: upToVideo },
  { id: "70a", group: G_VIDEO, title: "Camera / mic blocked", rule: "How to allow access + continue on phone", route: "/application", added: true,
    build: (s) => { upToVideo(s); s.video.check = "blocked"; } },
  { id: "71", group: G_VIDEO, title: "VideoAsk recorder open", rule: "Branded Scaler School of Business (the PDF said School of Technology)", route: "/application",
    build: (s) => recorderAt(s, "intro") },
  { id: "71a", group: G_VIDEO, title: "Close recorder: confirm", rule: "Closing while recording or reviewing loses the take", route: "/application", added: true,
    build: (s) => { recorderAt(s, "preview"); s.video.closeAsk = true; } },
  { id: "71b", group: G_VIDEO, title: "Uploading / processing", rule: "✕ disabled until the upload finishes", route: "/application", added: true,
    build: (s) => { recorderAt(s, "uploading"); s.video.uploadAt = s.now - 4500; } },
  { id: "71c", group: G_VIDEO, title: "Upload failed", rule: "Not submitted, so they can retry or record again", route: "/application", added: true,
    build: (s) => recorderAt(s, "failed") },
  { id: "71d", group: G_VIDEO, title: "Recording in progress", rule: "Auto-stops at 2:00", route: "/application", added: true,
    build: (s) => { recorderAt(s, "recording"); s.video.recStart = s.now - 47_000; } },
  { id: "71e", group: G_VIDEO, title: "Review your take", rule: "Yes submits (final) · No records again", route: "/application", added: true,
    build: (s) => recorderAt(s, "preview") },
  { id: "72", group: G_VIDEO, title: "Video submitted", rule: "Video essays can't be re-recorded after submission", route: "/application",
    build: (s) => { upToVideo(s); finishVideo(s); s.video.submittedAt = s.now - 2 * MIN; } },
  { id: "72a", group: G_VIDEO, title: "Processing on revisit", rule: "Counts as completed while the server processes it", route: "/application", added: true,
    build: (s) => { upToVideo(s); finishVideo(s); s.video.processing = true; s.video.submittedAt = s.now - MIN; } },

  // ---- Review and submit ----
  { id: "80", group: G_REVIEW, title: "All done, Submit enabled", rule: "Summary cards with Edit · tick the declarations, then confirm", route: "/application",
    build: allDone },
  { id: "80a", group: G_REVIEW, title: "Submit confirmation dialog", rule: "Irreversible: answers lock after submitting", route: "/application", added: true,
    build: (s) => { allDone(s); s.review.truth = true; s.review.parent = true; s.review.confirm = true; } },
  { id: "81", group: G_REVIEW, title: "Submitting", rule: "Dialog stays open, Esc/✕ disabled · “Still submitting” after 10 s", route: "/application",
    build: (s) => { allDone(s); s.review.truth = true; s.review.parent = true; s.review.confirm = true; s.review.submitting = true; s.review.submitAt = s.now; s.review.slow = true; } },
  { id: "81a", group: G_REVIEW, title: "Submit failed (network/server)", rule: "Answers are kept · Try again", route: "/application", added: true,
    build: (s) => { allDone(s); s.review.truth = true; s.review.parent = true; s.review.submitError = true; } },
  { id: "82", group: G_REVIEW, title: "Sections not completed, Submit disabled", rule: "Banner + a link to each unfinished section · sidebar matches", route: "/application",
    build: (s) => { base(s); s.extra.status = "in_progress"; s.extra.items[0].title = "School football team"; s.extra.savedAt = s.now - DAY; s.ui.section = "review"; } },
  { id: "83", group: G_REVIEW, title: "Server says a section is incomplete", rule: "Server is the source of truth: sidebar + rows update, Submit disabled", route: "/application",
    build: (s) => {
      allDone(s); s.review.truth = true; s.review.parent = true;
      s.video.status = "in_progress"; s.video.lost = true; s.video.submittedAt = null; s.video.durationSec = null;
      s.review.serverError = { section: "video", message: "Your video essay isn't finished yet. It may still be processing, or the upload didn't complete." };
    } },

  // ---- Submitted ----
  { id: "90", group: G_SUB, title: "Submitted application (review view)", rule: "One success panel → Pay application fee · ₹1,000", route: "/application",
    build: submitted },
  { id: "90a", group: G_SUB, title: "Submitted, revisit after paying", rule: "Slim “view only” banner, no CTA", route: "/application", added: true,
    build: (s) => { submitted(s); s.app.submittedAt = s.now - 2 * DAY; s.video.submittedAt = s.now - 2 * DAY - 40 * MIN; s.fee.status = "paid"; s.fee.paidAt = s.now - DAY; } },
  { id: "91", group: G_SUB, title: "Section is read-only", rule: "Answers shown as text; sidebar links still work", route: "/application",
    build: (s) => { submitted(s); s.ui.section = "academic"; } },
  { id: "91a", group: G_SUB, title: "Extracurriculars read-only", rule: "Definition list, “Not provided” for empty fields", route: "/application", added: true,
    build: (s) => { submitted(s); s.ui.section = "extra"; } },
  { id: "91b", group: G_SUB, title: "Video essay read-only", rule: "Play back, can't replace", route: "/application", added: true,
    build: (s) => { submitted(s); s.ui.section = "video"; } },

  // ---- Mobile ----
  { id: "m06", group: "Mobile", title: "Mobile: application, review", rule: "View with the Mobile toggle · summary cards stacked, Submit in the sticky bar", route: "/application",
    build: allDone },
];
