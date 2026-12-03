# Build brief — SSB UG (BBA) admissions prototype

Project root: this folder (`ssb-ug-admissions`, Next.js 15 App Router, React 19, TS, plain CSS, @phosphor-icons/react).
A dev server is ALREADY running at http://localhost:3200 (do not start another, do not run `next build`).

## What we are building
An interactive, clickable prototype of the undergraduate (BBA) applicant **dashboard** (`/dashboard`) and **application form** (`/application`) for Scaler School of Business, rebuilt from a rough wireframe PDF. Every PDF state must exist as a "scenario" (deep link `?screen=ID`, listed on `/` and in the top-bar ‹ › walkthrough). The PDF is ROUGH: improve it — add the missing information, states and edge cases a senior product designer would add, but keep the PDF's structure, labels and data (titles, fields, ₹1,000 fee, 70-min SSAT, etc.).

Wireframe pages (PNG, read them with the Read tool):
`/private/tmp/claude-501/-Users-bivekdeb-Library-Application-Support-Claude-scratch-workspaces-a1c11d5f-88da-45c6-a309-43c886cae9eb-1f89ab22-6edf-4a99-8ef9-6efa4028c6a1-scratch-2026-11-18-2cf386/263317a4-1df9-4314-9a50-8a44e997801c/scratchpad/pdf/pNN.png`

UX spec from a senior UX designer: `../ux-spec.md` (may still be being written — read it at the start if it exists, and check again before you finish; follow your area's section).

## Design system (must match the existing SSB lead dashboard exactly)
- Reference implementation of the same visual language: `../ssb-flows/app/lead/page.tsx` (see `Confirmed()` for the booked/confirmation banner + prep cards, `PickSlot()` for slot pickers, `OfferLive()`/`Checkout()` for payment). Reuse its patterns.
- Components: `components/ui.tsx` (Btn kinds primary/secondary/ghost/danger/light/outline-w, Tag tones, Notice, Card, KV, Intro, Field, IllusCard/Illus (clock, certificate, broken-link), Avatar, Modal) and `components/portal.tsx` (CtaBar, Countdown, talkToCounsellor, copyText).
- CSS classes in `app/globals.css`: card, hero (the dark-green gradient banner — the ONLY place a gradient is used), kv, field, upload, slots/slot, notice, tag t-*, btn, steps, video + yt-badge, grid2/grid3, row/between, eyebrow, hint, divider, empty, muted/small.
- Style rules: minimal light-gray theme, green highlights, NO shadows, no side-by-side dashboard cards on applicant screens (stack content vertically), Phosphor icons only, Plus Jakarta Sans. Unsplash images allowed for placeholders.
- Every applicant screen = `<Intro title sub status tone />` at top → vertically stacked cards → `<CtaBar title sub>{buttons}</CtaBar>` as the LAST child (it is sticky, edge-to-edge). The CtaBar carries the primary action.
- Mobile web: the top-bar "Mobile" toggle renders the same pages in a 390px iframe. Your screens must work at 390px — put mobile rules in a `@media (max-width: 640px)` block in your CSS file. Existing mobile rules for the shell live at the bottom of globals.css.

## State & scenarios
- `lib/model.ts` composes slices (do NOT edit). `State` has: now (simulated clock, ticks 1s/s), student, counsellor, page, info, ssat, academic, extra, video, review, app {submitted}, fee, done, ui {toast, modal, menu, dashView, section}.
- Update state with `const { s, update } = useStore(); update(d => { ... })` (draft is a structuredClone). Helpers: `toast(d, "text", "err"?)`, `modal(d, title, ...lines)` from `@/lib/model`.
- Your slice file (`lib/slices/<area>.ts`) owns: your types + `init*()`, step/sub-label logic, `finish*()` helper (used by later areas' scenarios to get past your step), `<AREA>_SCENARIOS` and `<AREA>_JUMPS` (simulated-time jumps shown in the top-bar clock menu, e.g. "10 min before the info session").
- A Scenario: `{ id, group, title, rule, route: "/dashboard" | "/application", build(s), added? }`. `build` mutates a fresh `initialState()`. Use PDF IDs (01, 02 … 91, m01 …). New states you invent: parent id + letter (e.g. 06a, 06b) and `added: true`. Group names: "Dashboard · Info session", "Dashboard · SSAT", "Dashboard · Application", "Dashboard · Application fee", "Dashboard · All done", "Page states", "Application · Academic details & uploads", "Application · Extracurriculars", "Application · Video essay", "Application · Review and submit", "Application · Submitted", "Mobile". Mobile scenarios (m01…) build the same state as their desktop twin; set `rule` to say "View with the Mobile toggle".
- Dashboard step order and gating: info → ssat → app → fee (a step is locked until the previous is done; see `steps()` in model.ts). Application sections: academic → extra → video → review (see `appSections()` in lib/slices/extra.ts).
- Make everything interactive: buttons change state, forms validate, errors show, toasts appear. It is a prototype — simulate servers (e.g. a coupon "SSB500" works, "OLD2025" is expired, anything else invalid).

## Ownership — IMPORTANT (5 agents edit this repo at once)
Only edit the files your area owns (listed in your task). Never edit `lib/model.ts`, `lib/scenarios.ts`, `components/portal.tsx`, `components/ui.tsx`, `app/globals.css`, pages, or another area's files. If you need a shared change, put it in your final report and I'll make it. You may read anything.

## Done means
- `npx tsc --noEmit -p .` passes (run it; fix your own errors; ignore errors that are clearly in another area's files that are mid-edit, but mention them).
- `curl -s -o /dev/null -w "%{http_code}" "http://localhost:3200/dashboard?screen=<id>"` returns 200 for your routes.
- Final report: scenario IDs you added (PDF + new), what you improved beyond the PDF, any shared changes you need from me. Keep it short.
