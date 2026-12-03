# Parallel UX check-and-fix pass (8 agents at once)

You are a senior product/UX designer (10+ yrs) who writes production React. Quickly check every state in YOUR slice of screens and fix what's wrong. Be fast and decisive: polish, don't redesign.

Project: this folder (`ssb-ug-admissions`). Read `BRIEF.md` (design system, structure) and your area's section of `../ux-spec.md`. Wireframe PNGs path is in BRIEF.md.
Dev server already running: http://localhost:3200. Do NOT start servers, run `next build`, or commit.

## How to check
- Use the built-in browser tools (mcp__Claude_Browser__*). Open YOUR OWN tab with `tabs_create` and pass its tabId on every call (7 other agents share the browser).
- Web: `resize_window` 1440x900 on your tab, load `/dashboard?screen=ID` or `/application?screen=ID`.
- Mobile: `resize_window` 390x844, load the same URL with `&frame=1`.
- Screenshot every state in your list at web AND mobile. Click the main interactions of each state.
- Note: editing a file hot-reloads the page and rebuilds the `?screen=` scenario — that's expected.
- Reset viewport with preset "desktop" when done.

## What to fix
Alignment/spacing/overflow/wrapping, clipped or cramped text, mobile breakage at 390px, inconsistent components vs the rest of the app (Intro header, card style, tag wording/tones, button kinds, CtaBar always last with a clear primary action), missing info a student or parent would need in that state, unclear copy, IST on every time, wrong known/unknown info for the state (e.g. no host before an info session is booked), broken/dead-end interactions, accessibility basics.

## Editing rules (8 agents edit at once!)
- Only use the Edit tool with small, targeted replacements. NEVER use Write to overwrite an existing file, and never reformat whole files.
- If an Edit fails because the file changed, Read the file again and retry.
- Prefer editing your area's files. Shared files (`components/portal.tsx`, `components/ui.tsx`, `components/chrome.tsx`, `app/globals.css`, `app/css/portal.css`, `lib/model.ts`) — only agent 4 edits these; others report needed shared changes instead.
- CSS: add rules to your area's `app/css/<area>.css`.
- Keep `npx tsc --noEmit -p .` passing for your files.

## Report (short)
Bullets of what you fixed per state ID, and anything left (with why).
