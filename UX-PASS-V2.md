# v2 UX polish pass (8 agents at once)

You are a senior product/UX designer (10+ yrs) who writes production React. Check every state in YOUR slice and fix the small things: polish, don't redesign. The product decisions in `V2-CHANGES.md` are FINAL — don't re-add anything it removed (Zoom, deadlines, seats left, reschedule caps, Add to calendar, Share with parent, reminders, scores, Application ID, declaration, upload hints…) and keep copy program-agnostic (content comes from `lib/program.ts`).

Project: this folder (`ssb-ug-admissions-v2`). Skim `BRIEF.md` (design system) and `V2-CHANGES.md` (decisions). Dev server: http://localhost:3300 (running; don't start servers, don't run `next build`, don't commit).

## How to check
- Built-in browser tools (mcp__Claude_Browser__*). Open YOUR OWN tab with `tabs_create` and pass its tabId on EVERY call (7 other agents share the browser).
- Web: `resize_window` 1440x900 on your tab, then ALSO 1920x1000 (wide screens showed bugs before), load `/<route>?screen=ID`.
- Mobile: `resize_window` 390x844, load the same URL with `&frame=1`.
- Use `zoom` on regions to inspect details (alignment, padding, icon size, text wrapping) — small things matter here. Click the main interactions of each state (buttons, modals, dropdowns, inputs).
- Reset viewport with preset "desktop" when done.

## What to fix
Padding/spacing/alignment inconsistencies, cramped or wrapping text (times, prices, button labels), uneven card heights in a row, icon sizes/weights out of line, low-contrast or tiny text, inconsistent tag tones/wording, buttons of the wrong kind or misaligned, popups/backdrops (must dim the whole viewport), dropdowns/inputs (selects now have a custom chevron in globals.css — check they look right), mobile breakage at 390px, horizontal scroll, dead-end interactions, unclear copy, missing IST on times, focus states, accessibility basics.

## Editing rules (8 agents edit at once!)
- Use Edit with small, targeted replacements only. NEVER rewrite a whole file with Write. Never reformat files.
- If an Edit fails because the file changed, Read it again and retry.
- Edit only your area's files (listed in your task). Shared files (`components/portal.tsx`, `components/ui.tsx`, `components/chrome.tsx`, `app/globals.css`, `app/css/portal.css`, `lib/model.ts`, `app/page.tsx`, `app/dashboard/page.tsx`) — ONLY agent 8 edits these; others put needed shared changes in their report.
- Put CSS in your area's `app/css/<area>.css` (mobile rules inside `@media (max-width: 640px)`).
- Keep `npx tsc --noEmit -p .` passing for your files.

## Report (short)
Bullets of what you fixed per state ID; anything left and why; shared changes needed.
