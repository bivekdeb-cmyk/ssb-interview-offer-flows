// AREA 5 · Extracurriculars, video essay, review & submit — owned by the application-finish agent.
import type { Scenario, SectionStatus, State, SectionId } from "../model";
import { SECTIONS } from "../model";

export type ExtraSlice = { status: SectionStatus; data: Record<string, unknown>; errors: Record<string, string> };
export type VideoSlice = { status: SectionStatus; recorder: boolean };
export type ReviewSlice = { submitting: boolean; serverError: string | null };

export const initExtra = (): ExtraSlice => ({ status: "not_started", data: {}, errors: {} });
export const initVideo = (): VideoSlice => ({ status: "not_started", recorder: false });
export const initReview = (): ReviewSlice => ({ submitting: false, serverError: null });

export function finishExtra(s: State) { s.extra.status = "completed"; }
export function finishVideo(s: State) { s.video.status = "completed"; }

export const EXTRA_SCENARIOS: Scenario[] = [];

export type NavItem = { id: SectionId | "review"; title: string; state: "done" | "on" | "todo" | "locked"; sub: string };
/** Left-panel items on /application. A section unlocks once the one before it is completed. */
export function appSections(s: State): NavItem[] {
  let open = true;
  const items: NavItem[] = SECTIONS.map((x) => {
    const st = s[x.id].status;
    const state: NavItem["state"] = st === "completed" ? "done" : !open ? "locked" : s.ui.section === x.id ? "on" : "todo";
    if (st !== "completed") open = false;
    return { id: x.id, title: x.title, state, sub: st === "completed" ? "Completed" : st === "in_progress" ? "In progress" : "" };
  });
  items.push({ id: "review", title: "Review and submit", state: s.app.submitted ? "done" : !open ? "locked" : s.ui.section === "review" ? "on" : "todo", sub: s.app.submitted ? "Submitted" : "" });
  return items;
}
