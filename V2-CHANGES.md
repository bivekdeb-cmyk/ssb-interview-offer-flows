# v2 — apply the design-review MOM (Ajay × Suryam) to the prototype

This folder is a COPY of the v1 prototype (`../ssb-ug-admissions`, untouched). Dev server for v2: **http://localhost:3300** (already running — do not start servers, do not run `next build`, do not commit).
Read `BRIEF.md` for the design system, state model and conventions. They still apply (Intro → stacked cards → CtaBar last, no shadows, Phosphor icons, IST on every time, `?screen=ID` scenarios, mobile at 390px with `&frame=1`).

Goal: the stakeholder will compare v1 and v2 side by side, so v2 must faithfully reflect every decision below. Where the MOM says REMOVE, delete the UI AND delete its scenarios from your slice's `*_SCENARIOS` (and any `*_JUMPS` that only served them) so the gallery doesn't list dead states. Where it says ADD/CHANGE, build it properly and make it interactive. Mark every new or changed scenario with `added: true` is NOT needed — instead set `rule` text to start with "v2: " followed by what changed, so the gallery can show it.

## Global rules (everyone)
- **Multi-program, nothing hardcoded.** The dashboard is generic across programs (BBA, B.Com …). Never write the program name in copy ("Skim the brochure", not "Skim the BBA brochure"; "Info session", not "BBA info session"). Per-program content (session format line, "What you'll get", "Before you start" test instructions, "Keep these ready", video question + tips) must come from ONE per-program config object, not inline strings. `lib/program.ts` exists and exports `PROGRAM` — import from it; if you need a field it lacks, add it with a small Edit. Shape: `export const PROGRAM = { name: "BBA", short: "BBA", intake: "2027", ...areaFields }`.
- Sessions run on **Drona**, never Zoom. Remove Zoom IDs/passcodes.
- No deadlines/countdowns for the test or the application. No "X days left".
- Removed everywhere: Add to Calendar (calendar invites are automatic), Share with parent, Reminders sections.

## 1. Info session (agent 1: `components/screens/info.tsx`, `lib/slices/info.ts`, `app/css/info.css`)
- Format line "Online · Drona · 30 min · English" shown ONCE at the top (from PROGRAM), remove all repeats.
- Slots: each slot card shows session name + time, **time most prominent**; make the cards less bland (date chip / day label, time large, name smaller, nice selected state). Show only the next **2–3 upcoming slots** (slots come from an event-group slug per cohort — you can mention nothing of this in UI). No seats-left, no slot-filled states.
- "What you'll get": title, subtitle, and pointers each with icon + title + subtitle (content from PROGRAM).
- "Before you join": simple bullets, no tick marks/checkboxes.
- Remove "Who can attend".
- Brochure: goes on the banner (hero / Intro area of the info step), NOT the progress sidebar (agent 5 removes it from the sidebar).
- Before booking: NO host info at all.
- Booked state: heading "Booked for <date, time IST>", a card with session name, host and a **countdown timer**. Join and Copy link buttons are **disabled** until the join window opens (15 min before). No timer on the button. Once the session has started, hide the countdown and keep both buttons active.
- Host: name, position, org, LinkedIn link, photo, details (from events admin instructor section). If missing → show "Host to be confirmed" (keep a scenario for this).
- Reschedule: allowed, **no cap** (remove MAX_RESCHEDULES / limit states). Click Reschedule → confirm modal ("Rescheduling may delay your admission process" style copy) → returns to slot selection → pick new slot → booked. Toast mentions the team has been notified (CRM activity for the BDA).
- Missed session: banner "You missed your info session. Please book another slot." and slots reopen. No recordings.
- No slots available: empty state with "Talk to your counsellor" CTA.
- "What to expect": plain rich-text content as if pulled from the event's About/description field, rendered as-is — simple, no fancy UI (a card with a heading + paragraphs/bullets).
- After the session the applicant moves ahead on their own in 10–15 min: REMOVE joined/attended/confirming screens, session-started screen, join-link-delayed, reschedule-limit, slot-filled, seats-left. Keep a simple scenario where the session is over and the step is done (dashboard then shows the test step).
- Target scenario set (rename/renumber sensibly, keep PDF ids where they still exist): pick slot · booking error (keep if exists) · booked (> 15 min away, buttons disabled + countdown) · booked host TBC · join window open (buttons enabled, countdown) · session live (no countdown, buttons active) · reschedule confirm · missed (banner + slots) · no slots (talk to counsellor) + mobile twins that still apply.

## 2. Test / SSAT (agent 2: `components/screens/ssat.tsx`, `lib/slices/ssat.ts`, `app/css/ssat.css`)
- Show: duration, window (e.g. "Take it anytime, any day" or the test window from config) and status. REMOVE "Take test by Thursday / 7 days left" and any deadline logic/countdowns.
- "Before you start": HireTest instructions (camera, laptop, screen share …) from PROGRAM.
- Start test: opens HireTest directly (simulate: toast "Opening HireTest in a new tab" + state goes to "in progress on HireTest"); no interstitial screen.
- Practice test: a banner on the test step framed as a **system compatibility check** — unlimited attempts, no score shown. Clicking it opens HireTest mock (simulate). No answers view.
- Passed: user moves ahead automatically (dashboard current step becomes Application). The application page shows a persistent "You've qualified the test" banner (agent 3 renders it on the application page; you expose a selector like `ssatPassed(s)` from the slice).
- Failed: simplified screen with a "Talk to counsellor" CTA; clicking shows a popup "Your counsellor will connect with you shortly". REMOVE counsellor name and the 15-min call slot picker.
- REMOVE: result pending, expired, window reopen/new window, time ran out, "while you wait", answered-count progress, retake.
- Scenarios: not started · in progress on HireTest (if useful) · passed (→ moved ahead) · failed · mobile twins.

## 3. Application form — academic + shell (agent 3: `components/screens/academic.tsx`, `lib/slices/academic.ts`, `app/css/academic.css`, and `app/application/page.tsx`)
- Separate page, progress on the left and form on the right, with a **Back to Dashboard** button (check it exists and is obvious on web + mobile).
- Keep "Keep these ready" (from PROGRAM). No application deadline anywhere.
- Persistent "You've qualified the test" banner at the top of the application page (all sections) when SSAT is passed.
- Remove: Application ID display on the form, upload hints and upload error states, "Save and continue" (use plain "Continue"/"Next" with autosave implied — or a single primary), max-5 limit messaging, read-only and proof-rejected states. Remove their scenarios.
- Simplify uploads to a plain upload field (uploaded file chip + remove).

## 4. Application — extracurriculars, video essay, review & submit (agent 4: `components/screens/extra.tsx`, `lib/slices/extra.ts`, `app/css/extra.css`)
- Extracurriculars: remove max-5 limit messaging, upload hints/errors, save-and-continue.
- Video essay: question and tips from PROGRAM. The recording UI is VideoAsk's (we can't change it) — show an embedded VideoAsk-style placeholder block clearly labelled as VideoAsk, with a "Record on VideoAsk" action (simulated). After submitting the video the user moves ahead automatically to Review.
- Review & submit: same UI, each section has an **Edit** button → opens that section prefilled → Save shows a **confirmation modal** ("Changes saved" / "Save changes to X?") and returns to review. Remove the declaration checkbox, the Application ID, the submitted / could-not-submit screens. Submit → user goes to the **dashboard**, which shows "Application completed — our team will get back to you with next steps" (agent 5 builds that dashboard state; you just route there: set the submitted flag and `router.push("/dashboard")`).
- After submitting, the application is viewable **read-only** (open /application after submit → read-only review with no Edit buttons and a "Submitted" tag).

## 5. Fee + dashboard shell + shared (agent 5: `components/screens/fee.tsx`, `lib/slices/fee.ts`, `lib/slices/done.ts`, `app/css/fee.css`, `components/portal.tsx`, `components/chrome.tsx`, `components/ui.tsx`, `lib/model.ts`, `lib/scenarios.ts`, `lib/program.ts`, `app/dashboard/page.tsx`, `app/page.tsx`, `app/globals.css`, `app/css/portal.css`)
- `lib/program.ts` ALREADY EXISTS (created by the lead) — refine it if needed with small Edits; it holds PROGRAM config holding: name, intake, info {format: "Online · Drona · 30 min · English", whatYoullGet {title, sub, points:[{icon (phosphor name string), title, sub}]}, beforeYouJoin: string[], whatToExpect: string (plain text/markdown-ish)}, test {durationMin: 70, window, beforeYouStart: string[]}, application {keepReady: string[]}, video {question, tips: string[]}, fee {amount: 1000}. Fill with realistic BBA content.
- Top bar "Talk to us" dropdown in the portal app-nav: options "Request a callback" (toast: "Callback requested — your counsellor will call you shortly"; CRM activity), plus call/WhatsApp/email if they exist. Profile menu has Settings and Log out.
- Sidebar: remove brochure; remove Application ID if shown there; keep progress. No program name hardcoded in copy — use PROGRAM.
- Dashboard after application submit: "Application completed — our team will get back to you with next steps" state (what happens next, no deadline). Fee step then: Payment screen shows amount + coupon text field (like SST/SSB today), Razorpay as is (simulate Razorpay checkout). Coupon: SSB500 valid, anything else "Invalid coupon". REMOVE 100% coupon, "not for BBA", expired coupon states, payment cancelled screen and their scenarios.
- After payment: "All set · Paid" screen with no coupon and no score shown.
- Loading/server-error page states: leave as they are (Suryam handles).
- Gallery (`app/page.tsx`): title "UG admissions · v2 (post design review)", a short callout linking back to v1 at `/ug-admissions` ("Compare with v1"), and a collapsible "What changed in v2" list summarising the MOM decisions by area (Info session / Test / Application / Fee / Removed). Scenarios whose `rule` starts with "v2:" get a small "Changed in v2" tag; replace the "New states" filter with "Changed in v2".
- `lib/scenarios.ts` / `model.ts`: keep composition working after the other agents delete scenarios; fix any cross-slice references (e.g. `finishInfo`) that break.

## Editing rules (5 agents edit at once!)
- Only edit files you own. Use Edit with targeted replacements; you MAY rewrite your own screen file wholesale with Write if that's faster, since nobody else owns it.
- If you need something in a file you don't own, say so in your report.
- Run `npx tsc --noEmit -p .` before finishing. Ignore errors clearly in another agent's files that are mid-edit, but mention them.
- Check your screens in the built-in browser: open YOUR OWN tab with `tabs_create` and pass its tabId on every call (others share the browser). Web: 1440x900 `http://localhost:3300/dashboard?screen=ID`; Mobile: 390x844 with `&frame=1`. Reset viewport with preset "desktop" when done.
- Report (short): scenario ids now in your slice (with one line each), what you removed, anything you need from others.
