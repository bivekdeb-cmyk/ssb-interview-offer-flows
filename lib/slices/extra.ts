// AREA 4 (v2) · Extracurriculars, video essay, review & submit — owned by the application-finish agent.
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
export const LIMITS = { title: 80, role: 60, desc: 300 } as const;

/** v2: a plain upload field — uploaded file chip + remove. No progress, hints or error states. */
export type Proof = { name: string; sizeKb: number };
export type Achievement = {
  id: string;
  title: string;
  role: string;
  level: string;
  category: string;
  year: string;
  desc: string;
  proof: Proof | null;
};
export type ExtraSlice = {
  status: SectionStatus;
  items: Achievement[];
  /** Achievements shown expanded (the rest collapse into summary rows). */
  open: string[];
  touched: Record<string, boolean>;
  /** Set after a failed Continue: every error shows + the error summary. */
  showErrors: boolean;
  savedAt: number | null;
  /** Achievement id awaiting remove confirmation. */
  confirmRemove: string | null;
};

export const blankAchievement = (id: string): Achievement => ({ id, title: "", role: "", level: "", category: "", year: "", desc: "", proof: null });
export const initExtra = (): ExtraSlice => ({ status: "not_started", items: [blankAchievement("a1")], open: ["a1"], touched: {}, showErrors: false, savedAt: null, confirmRemove: null });

export const achFilled = (a: Achievement) => !!(a.title.trim() || a.role.trim() || a.level || a.category || a.year || a.desc.trim() || a.proof);

/** Field errors keyed `${achievementId}.${field}`. Achievement 1 is required; later ones are all-or-nothing (67a). */
export function validateExtra(items: Achievement[]): Record<string, string> {
  const e: Record<string, string> = {};
  items.forEach((a, i) => {
    if (i > 0 && !achFilled(a)) return;
    const k = (f: string) => `${a.id}.${f}`;
    if (!a.title.trim()) e[k("title")] = "Add a title.";
    if (!a.role.trim()) e[k("role")] = "Add your role.";
    if (!a.level) e[k("level")] = "Choose a level.";
  });
  return e;
}
export const achHasError = (errs: Record<string, string>, id: string) => Object.keys(errs).some((k) => k.startsWith(id + "."));

export const DEMO_ACH: Achievement[] = [
  { id: "a1", title: "School debate team", role: "Captain", level: "State", category: "Leadership", year: "2025", desc: "Led a 12-member team to the state inter-school debate final and ran weekly practice for juniors.", proof: { name: "debate-state-final.pdf", sizeKb: 842 } },
  { id: "a2", title: "Model United Nations", role: "Delegate", level: "National", category: "Leadership", year: "2024", desc: "", proof: null },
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
// Video essay (70–72) — recorded inside an embedded VideoAsk widget (its UI isn't ours).
// Question + tips come from PROGRAM.video.
// ---------------------------------------------------------------------------
export const VIDEO_MAX_SEC = 120;
/** Simulated VideoAsk upload after "Submit" inside the widget. */
export const UPLOAD_MS = 4_000;

export type VideoPhase = "idle" | "recording" | "preview" | "uploading";
export type VideoSlice = {
  status: SectionStatus;
  phase: VideoPhase;
  recStart: number | null;
  takeSec: number | null;
  uploadAt: number | null;
  submittedAt: number | null;
  durationSec: number | null;
  playing: boolean;
};
export const initVideo = (): VideoSlice => ({ status: "not_started", phase: "idle", recStart: null, takeSec: null, uploadAt: null, submittedAt: null, durationSec: null, playing: false });

export function finishVideo(s: State) {
  s.video.status = "completed";
  s.video.phase = "idle";
  s.video.durationSec = 108;
  s.video.submittedAt = s.now - 30 * MIN;
}
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Review and submit (80–82) · read-only after submit (90–91)
// ---------------------------------------------------------------------------
export type ReviewSlice = {
  /** Section opened from Review via Edit (prefilled); Save returns to Review. */
  editing: SectionId | null;
  /** "Save changes to X?" confirmation while editing. */
  saveAsk: boolean;
  /** JSON snapshot of the section slice taken on Edit, restored on Cancel. */
  snap: string | null;
  /** Submit confirmation dialog (80a). */
  confirm: boolean;
  submitting: boolean;
  submitAt: number | null;
  /** @deprecated v2: the declaration was removed. Kept only so older callers still compile. */
  truth: boolean;
};
export const initReview = (): ReviewSlice => ({ editing: null, saveAsk: false, snap: null, confirm: false, submitting: false, submitAt: null, truth: false });

export type NavItem = { id: SectionId | "review"; title: string; state: "done" | "on" | "todo" | "locked"; sub: string };
/** Left-panel items on /application. A section unlocks once the one before it is completed. */
export function appSections(s: State): NavItem[] {
  let open = true;
  const items: NavItem[] = SECTIONS.map((x) => {
    const st = s[x.id].status;
    const locked = !open && !s.app.submitted;
    const state: NavItem["state"] = st === "completed" || s.app.submitted ? "done" : locked ? "locked" : s.ui.section === x.id ? "on" : "todo";
    if (st !== "completed") open = false;
    const sub = s.app.submitted ? "Submitted" : s.review.editing === x.id ? "Editing" : st === "completed" ? "Completed" : locked ? "Locked" : st === "in_progress" ? "In progress" : "Not started";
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

function base(s: State) {
  finishSsat(s);
  finishAcademic(s);
}
function upToVideo(s: State) {
  base(s);
  finishExtra(s);
  s.ui.section = "video";
}
function allDone(s: State) {
  upToVideo(s);
  finishVideo(s);
  s.ui.section = "review";
}
function submitted(s: State) {
  allDone(s);
  s.app.submitted = true;
  s.app.submittedAt = s.now - 2 * MIN;
}
function editing(s: State, id: SectionId) {
  allDone(s);
  s.review.editing = id;
  s.review.snap = JSON.stringify(s[id]);
  s.ui.section = id;
}

export const EXTRA_SCENARIOS: Scenario[] = [
  // ---- Extracurriculars ----
  { id: "66", group: G_EXTRA, title: "Extracurriculars: empty", rule: "v2: no max-5 messaging, no upload hints · Achievement 1 is required (title, role, level)", route: "/application",
    build: (s) => { base(s); s.ui.section = "extra"; } },
  { id: "67", group: G_EXTRA, title: "Two achievements filled", rule: "v2: plain upload field (file chip + remove) · single Continue, autosave implied", route: "/application",
    build: (s) => { base(s); fillExtra(s); s.ui.section = "extra"; } },
  { id: "67a", group: G_EXTRA, title: "Optional achievement half-filled", rule: "Achievements 2+ are all-or-nothing: finish it or remove it", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); s.extra.items[1] = { ...s.extra.items[1], role: "", level: "" }; s.extra.open = ["a2"]; s.extra.showErrors = true; s.ui.section = "extra"; } },
  { id: "67d", group: G_EXTRA, title: "Remove an achievement: confirm", rule: "Removing a filled achievement asks first", route: "/application", added: true,
    build: (s) => { base(s); fillExtra(s); s.extra.confirmRemove = "a2"; s.ui.section = "extra"; } },
  { id: "68", group: G_EXTRA, title: "Continue with blanks", rule: "v2: “Continue” (was Save & continue) · field errors + an error summary", route: "/application",
    build: (s) => { base(s); s.extra.showErrors = true; s.ui.section = "extra"; } },

  // ---- Video essay ----
  { id: "70", group: G_VIDEO, title: "Video essay: VideoAsk embed", rule: "v2: question + tips from program config · embedded VideoAsk block with “Record on VideoAsk”", route: "/application",
    build: upToVideo },
  { id: "71", group: G_VIDEO, title: "Recording on VideoAsk (simulated)", rule: "v2: recording happens inside VideoAsk's own UI, which we can't change", route: "/application",
    build: (s) => { upToVideo(s); s.video.status = "in_progress"; s.video.phase = "recording"; s.video.recStart = s.now - 47_000; } },
  { id: "71e", group: G_VIDEO, title: "Review take on VideoAsk", rule: "v2: Submit inside VideoAsk → uploads → moves on to Review automatically", route: "/application", added: true,
    build: (s) => { upToVideo(s); s.video.status = "in_progress"; s.video.phase = "preview"; s.video.takeSec = 108; } },
  { id: "71b", group: G_VIDEO, title: "Submitting video → auto to Review", rule: "v2: after the upload, the applicant lands on Review and submit", route: "/application", added: true,
    build: (s) => { upToVideo(s); s.video.status = "in_progress"; s.video.phase = "uploading"; s.video.takeSec = 108; s.video.uploadAt = s.now - 1500; } },
  { id: "72", group: G_VIDEO, title: "Video submitted (revisit)", rule: "v2: revisiting shows the submitted answer; edit from Review to record again", route: "/application",
    build: (s) => { upToVideo(s); finishVideo(s); s.video.submittedAt = s.now - 2 * MIN; } },

  // ---- Review and submit ----
  { id: "80", group: G_REVIEW, title: "Review: all done, Submit enabled", rule: "v2: every section has Edit · no declaration checkbox, no Application ID", route: "/application",
    build: allDone },
  { id: "80a", group: G_REVIEW, title: "Submit confirmation", rule: "v2: confirm → application submitted → dashboard shows “Application completed”", route: "/application", added: true,
    build: (s) => { allDone(s); s.review.confirm = true; } },
  { id: "80b", group: G_REVIEW, title: "Editing a section from Review", rule: "v2: Edit opens the section prefilled · Cancel / Save changes return to Review", route: "/application", added: true,
    build: (s) => editing(s, "extra") },
  { id: "80c", group: G_REVIEW, title: "Save changes: confirmation", rule: "v2: “Save changes to Extracurriculars?” → Changes saved → back to Review", route: "/application", added: true,
    build: (s) => { editing(s, "extra"); s.review.saveAsk = true; } },
  { id: "80d", group: G_REVIEW, title: "Edit video from Review", rule: "v2: re-record on VideoAsk; the new take replaces the old after Save", route: "/application", added: true,
    build: (s) => editing(s, "video") },
  { id: "82", group: G_REVIEW, title: "Sections not completed, Submit disabled", rule: "Banner + a link to each unfinished section · sidebar matches", route: "/application",
    build: (s) => { base(s); s.extra.status = "in_progress"; s.extra.items[0].title = "School football team"; s.extra.savedAt = s.now - DAY; s.ui.section = "review"; } },

  // ---- Submitted (read-only) ----
  { id: "90", group: G_SUB, title: "Submitted application (read-only)", rule: "v2: same review view with a “Submitted” tag, no Edit buttons, no success hero / App ID", route: "/application",
    build: submitted },
  { id: "91", group: G_SUB, title: "Academic details read-only", rule: "Answers shown as text; sidebar links still work", route: "/application",
    build: (s) => { submitted(s); s.ui.section = "academic"; } },
  { id: "91a", group: G_SUB, title: "Extracurriculars read-only", rule: "Definition list, “Not provided” for empty fields", route: "/application", added: true,
    build: (s) => { submitted(s); s.ui.section = "extra"; } },
  { id: "91b", group: G_SUB, title: "Video essay read-only", rule: "Play back, can't replace", route: "/application", added: true,
    build: (s) => { submitted(s); s.ui.section = "video"; } },

  // ---- Mobile ----
  { id: "m06", group: "Mobile", title: "Mobile: review and submit", rule: "v2: View with the Mobile toggle · sections stacked with Edit, Submit in the sticky bar", route: "/application",
    build: allDone },
  { id: "m06a", group: "Mobile", title: "Mobile: video essay (VideoAsk)", rule: "v2: View with the Mobile toggle · VideoAsk block full-width", route: "/application", added: true,
    build: upToVideo },
];
