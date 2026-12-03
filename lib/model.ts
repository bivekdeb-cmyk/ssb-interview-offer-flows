// Central state for the UG (BBA) admissions prototype.
// Each area owns a slice file in lib/slices/* (types, initial values, helpers, scenarios, time jumps).
// This file only composes them — add fields to YOUR slice file, not here.
import { T0 } from "./core";
import { PROGRAM } from "./program";
import { InfoSlice, initInfo, infoStep } from "./slices/info";
import { SsatSlice, initSsat, ssatStep } from "./slices/ssat";
import { AcademicSlice, initAcademic } from "./slices/academic";
import { ExtraSlice, initExtra, VideoSlice, initVideo, ReviewSlice, initReview } from "./slices/extra";
import { FeeSlice, initFee, feeStep } from "./slices/fee";
import { DoneSlice, initDone } from "./slices/done";

export * from "./core";

export type SectionStatus = "not_started" | "in_progress" | "completed";
export type StepState = "done" | "on" | "locked" | "blocked";
export type StepInfo = { state: StepState; sub: string };

/** Whole-page states (50–53): shown instead of the dashboard/application. */
export type PageState = "ok" | "loading" | "error_server" | "error_unavailable" | "error_message";

export type UI = {
  toast: { text: string; tone?: "ok" | "err" } | null;
  modal: { title: string; body: string[] } | null;
  menu: boolean;
  /** Dashboard: step being viewed (null = current step). */
  dashView: StepId | null;
  /** Application: section being viewed. */
  section: SectionId | "review";
};

export type State = {
  v: 1;
  now: number;
  student: { name: string; first: string; email: string; phone: string; appId: string; program: string; school: string; parent: { name: string; phone: string } };
  counsellor: { name: string; phone: string; photo: string };
  page: PageState;
  info: InfoSlice;
  ssat: SsatSlice;
  academic: AcademicSlice;
  extra: ExtraSlice;
  video: VideoSlice;
  review: ReviewSlice;
  /** Application form submitted (locks all sections read-only). */
  app: { submitted: boolean; submittedAt: number | null };
  fee: FeeSlice;
  done: DoneSlice;
  ui: UI;
};

export function initialState(): State {
  return {
    v: 1,
    now: T0,
    student: {
      name: "Aarav Mehta",
      first: "Aarav",
      email: "aarav.mehta@example.com",
      phone: "+91 98200 41123",
      appId: "SSB-BBA-26-10482",
      program: PROGRAM.name,
      school: "Scaler School of Business",
      parent: { name: "Neha Mehta", phone: "+91 98200 55210" },
    },
    counsellor: { name: "Ritika Sharma", phone: "+91 80471 93010", photo: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=70" },
    page: "ok",
    info: initInfo(),
    ssat: initSsat(),
    academic: initAcademic(),
    extra: initExtra(),
    video: initVideo(),
    review: initReview(),
    app: { submitted: false, submittedAt: null },
    fee: initFee(),
    done: initDone(),
    ui: { toast: null, modal: null, menu: false, dashView: null, section: "academic" },
  };
}

// ---------- Application sections ----------
export type SectionId = "academic" | "extra" | "video";
export const SECTIONS: { id: SectionId; title: string }[] = [
  { id: "academic", title: "Academic details" },
  { id: "extra", title: "Extracurriculars" },
  { id: "video", title: "Video essay" },
];
export const sectionStatus = (s: State, id: SectionId): SectionStatus => s[id].status;
export const sectionsDone = (s: State) => SECTIONS.filter((x) => s[x.id].status === "completed").length;

// ---------- Dashboard steps ----------
export type StepId = "info" | "ssat" | "app" | "fee";
export const STEP_TITLES: Record<StepId, string> = {
  info: "Attend an info session",
  ssat: `${PROGRAM.test.full} (${PROGRAM.test.name})`,
  app: "Application form",
  fee: "Application fee",
};

function appStep(s: State): StepInfo {
  if (s.app.submitted) return { state: "done", sub: "Submitted" };
  const n = sectionsDone(s);
  return { state: "on", sub: n === 0 ? "3 sections" : `${n} of 3 sections done` };
}

/** Step states in order; a step is locked until every step before it is done. */
export function steps(s: State): { id: StepId; title: string; state: StepState; sub: string }[] {
  const raw: [StepId, StepInfo][] = [
    ["info", infoStep(s)],
    ["ssat", ssatStep(s)],
    ["app", appStep(s)],
    ["fee", feeStep(s)],
  ];
  let open = true;
  return raw.map(([id, st]) => {
    const state: StepState = !open ? "locked" : st.state;
    if (state !== "done") open = false;
    return { id, title: STEP_TITLES[id], state, sub: state === "locked" ? "Locked" : st.sub };
  });
}
/** The step the dashboard shows by default (first not-done step), or null when all done. */
export const currentStep = (s: State): StepId | null => steps(s).find((x) => x.state !== "done")?.id ?? null;
export const stepsDone = (s: State) => steps(s).filter((x) => x.state === "done").length;

// ---------- Scenarios & time jumps (contributed by slices) ----------
export type Scenario = {
  id: string;           // PDF id ("01", "60", "m03") or a new one ("06a")
  group: string;        // e.g. "Dashboard · Info session"
  title: string;
  rule: string;         // one-line description of the rule / edge case
  route: "/dashboard" | "/application";
  /** Mutates a fresh initialState() into this exact state. */
  build: (s: State) => void;
  /** Marks states that are new (not in the PDF wireframe). */
  added?: boolean;
};
export type Jump = { id: string; label: string; when: (s: State) => boolean; apply: (s: State) => void };

export const toast = (s: State, text: string, tone: "ok" | "err" = "ok") => { s.ui.toast = { text, tone }; };
export const modal = (s: State, title: string, ...body: string[]) => { s.ui.modal = { title, body }; };
