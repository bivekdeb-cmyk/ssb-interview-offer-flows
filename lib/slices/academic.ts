// AREA 4 · Academic details & uploads — owned by the academic agent.
import type { Scenario, SectionStatus, State } from "../model";

export type UploadFile = { name: string; sizeKb: number; status: "uploading" | "done" | "error"; error?: string; progress?: number };
export type AcademicSlice = {
  status: SectionStatus;
  data: Record<string, string | number | UploadFile | null>;
  errors: Record<string, string>;
};
export const initAcademic = (): AcademicSlice => ({ status: "not_started", data: {}, errors: {} });

export function finishAcademic(s: State) {
  s.academic.status = "completed";
}

export const ACADEMIC_SCENARIOS: Scenario[] = [];
