# Hushbook — Status

Living checklist. Each session ticks its own items and appends to the log (newest first).
Deadline: **Tue Dec 1, 3:30 AM IST** · Target submit: **Mon Nov 30, ~10 PM IST**.

## Current focus (Sat Nov 28)
- Main chat: project setup → Firebase project → hybrid AI spike → core pipeline.
- Design session: brand + design system + screen mockups.
- Research & data session: bank statement formats, parser fixtures, synthetic sample statements.

## Checklist

### Foundation (main chat)
- [x] Hackathon research, idea selection, implementation plan
- [x] GitHub repo created and linked (Parth-Bisht-227/hushbook, Apache-2.0)
- [x] Shared context files (CLAUDE.md, docs/STATUS.md)
- [x] Vite + React + TS + Tailwind + shadcn scaffold (design tokens wired into `src/index.css`, self-hosted fonts)
- [x] Firebase CLI on personal account (user)
- [x] Firebase project `hushbook-hybrid` (`hushbook-app` was taken) + web app registered
- [x] AI Logic (Gemini Developer API) enabled + App Check debug token registered (user, console)
- [x] Hybrid AI spike verified in Chrome (`/lab`): on-device parse 20 s (first call), on-device categorize 9 s, cloud 4.5 s, App Check OK
- [x] Gemma 4 on-device model downloaded on the dev laptop (`gemma4_component` 2026.11.3 Ready)

### Design (design session)
- [x] Brand: Leaf book logo + two-tone wordmark, Leaf colours (green + sunflower), Anek Latin / Mukta / JetBrains Mono, voice ("Money talk, kept hush.")
- [x] Design system: `docs/design/hushbook-tokens.css`, `components.css`, `DESIGN.md` (root), Design System artifact (21 components)
- [x] Screens: Home, Add statement, People, Overview, Entries, Ask, Categories, Privacy: desktop + phone, light + dark (`docs/design/screens-v2.html`); Impeccable finish review done
- [x] Handoff notes for implementation (`docs/design/HANDOFF.md`)

### Research & data (research session)
- [x] Bank statement format research for major Indian banks (`docs/research/bank-formats.md`) — IOB layout confirmed 29 Nov
- [x] Narration test fixtures (`tests/fixtures/narrations.json`, 174 synthetic cases)
- [x] Synthetic sample statement generator (`scripts/`) → IOB-style PDF + HDFC-style CSV + ground truth (276 txns)
- [x] Per-bank PDF layouts (§7), 14 synthetic bank PDFs + `scripts/check-bank-pdfs.ts` — all 14 pass after the parser fixes
- [x] (main) `!scripts/out/` added to `.gitignore`; `tsx` added as a devDependency

### Core build (main chat)
- [x] Ingest: CSV/XLSX/PDF → rows, column mapping, dedupe (`src/ingest/`; both samples import exactly, 276/276; PDF < 1 s in Chrome)
- [x] Narration parser, rules (`src/parse/narration.ts`): 173/174 fixtures strict
- [ ] Nano fallback for low-confidence narrations (ONLY_ON_DEVICE)
- [x] Payee classification (merchant / person / unknown) (`src/categorize/payee.ts`)
- [x] Categorization: user rules → channel rules → ~330-merchant dictionary → shop keywords (sample: 242/276 auto, 100% right; 34 rows → 9 payees ask)
- [x] Phase C AI step: unknown shops → `sanitizedModel` (PREFER_ON_DEVICE, names only; runs on Nano, or after the Privacy Preview when there's no Nano) + Gemini Nano hints for people (ONLY_ON_DEVICE) + Nano month sentence (numbers checked against the facts) (`src/ai/shops.ts`, `hints.ts`, `summary.ts`)
- [x] App shell (Phase A): Leaf theme + fonts, sidebar / phone tab bar, AI state chip, System/Light/Dark switch, routes for all screens
- [x] Phase B: Home (AI states + Nano download), Add statement (reading / done / password / scanned / error), People (one at a time, list, answered + change/undo, skip, keyboard 1–7, one-off payments, new category on the spot)
- [x] Phase C: Overview (month sentence, totals, people to-do, where it went, every month, sent to Gemini, latest entries, empty month) (`src/pages/Overview.tsx`, `src/insights/month.ts`)
- [x] Phase C: "Check the columns" when no header matches or the balance doesn't add up; guessed columns, remembered per bank layout (Dexie `layouts`)
- [x] Ask: cloud chat with local function tools (incl. savings goal / what-if projection), people masked as stand-ins, one approval step (`src/ask/`, `src/pages/Ask.tsx`)
- [x] Privacy screen: receipt, what may go to Gemini, statements with Remove, backup / restore / clear, about the AI (`src/pages/Privacy.tsx`)
- [x] Entries (search, filters, edit, add by hand), Categories page, searchable category picker (`src/components/category-picker.tsx`)
- [x] PWA (manifest, icons, offline app shell) · Remote Config for model names (template v1 published) · Firestore cut
- [x] Deploy to Firebase Hosting (hushbook.web.app) with reCAPTCHA Enterprise App Check (enforced), API key restricted
  - [ ] Try a custom Hosting site name (`hushbook` → hushbook.web.app, else an alternative)
  - [ ] **Reminder (user):** restrict the "Browser key (auto created by Firebase)" to Websites: `http://localhost:5173/*` + the final Hosting domains (`*.web.app`, `*.firebaseapp.com`). Then re-run `/lab`.
  - [x] App Check enforced for Firebase AI Logic (user, 2026-11-28); GitHub key alert closed as "won't fix"

### Ship
- [x] Test on real IOB PDF locally (user, file stays in `private/`): first try failed (header split over 4 lines, block rows). Fixed in `pdfLayout.ts`; real file now reads 13/13 rows. Tools: `tools/pdf-shape.ts` (masked layout), `tools/try-statement.ts` (full local pipeline)
- [ ] README with setup + judge testing instructions
- [ ] Demo video (≤ 3 min) on YouTube
- [ ] Devpost submission
- [ ] Improvements with remaining time

## Decisions log
- 2026-11-28 · Name: **Hushbook**. Web app (PWA), no accounts in MVP, local-only storage (IndexedDB).
- 2026-11-28 · Privacy Preview shown *before* any cloud send; people never sent to cloud.
- 2026-11-28 · Track income + expenses with a type (expense / income / savings / transfer) and two-level categories, plus custom categories.

- 2026-11-28 · Ask includes a savings-goal / what-if tool: maths runs locally, answer is descriptive (no investment advice, no return assumptions).
- 2026-11-28 · On-device calls are slow (~9–20 s each), so rules + dictionary must cover most rows; AI only for leftovers, batched.

## Open questions
- Gemma 4 and Nano v3 are both Ready; which one the Prompt API serves is still to confirm (AI Lab + `chrome://on-device-internals` event log).

## Log
- 2026-11-30 · main · Remote Config: model_cloud_fast / model_cloud_chat (Gemini 3.x only, built-in defaults, hourly fetch); clearer goal / what-if results when spending is above income; checks: repo privacy scan clean, real statements 53 / 3 / 13 rows with no warnings, fresh-browser judge run on hushbook.firebaseapp.com (sample → Gemini shops 5 s → People → Overview → Ask → Privacy receipt) all OK.
- 2026-11-30 · main · New logo + mascot Hush (from `docs/design/hush/`): app icons, favicon, manifest and startup colour #07120b (browser bar follows light/dark), icon in the sidebar brand; Hush on Home (talk), reading a statement (think), shop-names preview, Ask approval (zips once) and Privacy (zip), People all done (happy), finished months with money left over (happy + ₹ rain), empty states (idle).
- 2026-11-30 · main · Feedback round: Ask asks once ("Before you ask": allow totals, or ask without them for general answers; no per-question card); choose several shops at once; Nano first-download note (10–20 min) and % in the header chip (tap to reconnect after a reload); People done wording; smiling Hush on Home; manifest `id`, SVG removed from app icons.
- 2026-11-30 · main · Onboarding: first-run intro with Hush (hello → get Gemini Nano, download starts on the click and continues in the background with a progress strip → statement stays here → people → Ask and privacy → try sample / open statement); skipped steps where Nano can't run; Settings → See the intro again (/welcome, ?step=N for demo recording).
- 2026-11-30 · main · Restore a backup straight from Home; "Choose myself" for waiting shops (no AI, nothing sent) and "Don't send, I'll choose" in the Gemini preview; backup files named with date + time; Clear everything empties tables (no blocked delete).
- 2026-11-30 · main · Installed-app fixes: update prompt (checks on open / return / hourly), reload offer when another window upgrades the data, Ask fails fast offline + 75 s cap, sample PDF cached offline (checked with the built app and its server stopped); Settings › Keep my data safe, About & help (version, Check for updates, report a bug, star).
- 2026-11-30 · main · Phone feedback: sheets sit above the keyboard, Choose for shops the AI wasn't sure about, People done view (paid / received, Change), Settings page (backup, theme, Install app), saved Ask chats, data-aware Ask starters, Categories in columns, NEFT note slashes, ₹1 bank checks → Refunds & Reversals; 37 tests green.
- 2026-11-30 · main · Category picker (search + suggestions + chips), multi-select and same-note answers in People, UPI note clean-up, Privacy, Entries (+ add by hand), Categories, PWA, "From your balance"; 35 tests green.
- 2026-11-30 · main · Ask live (gemini-3.5-flash-lite; 3.8-flash hung); deployed to hushbook.web.app with App Check enforced.
- 2026-11-29 · main · Committed Phase C + UPI-app (Paytm-style) histories: year-less dates, "Money sent to…" wording, notes column, +/− amounts; same UPI ref + amount = already added (db v5 `ref` index); totals sized by container, new-category Cancel, phone Add statement button; 26 tests green.
- 2026-11-29 · main · Phase C: AI step (Nano shops / cloud preview, people hints, month sentence), Check the columns, Overview; 23 tests green.
- 2026-11-29 · research · Added 14 local shops (31 rows) to the sample so 31 rows are status `ai`; sample now 307 rows, bank PDFs regenerated, checker 14/14 (committed with Phase C).
- 2026-11-29 · main · Committed parser fixes (14/14 bank PDFs) + research PDFs; "A service" answers now save to "Help & Services" (db v3 renames it).
- 2026-11-29 · pdf-parser · `src/ingest` reads all 14 synthetic bank PDFs (checker 14/14): per-document row spacing, split dates, narration x-alignment, headerless column inference, §7.5 synonyms; +6 layout tests (17 green, uncommitted).
- 2026-11-29 · research · Per-bank PDF layouts + 14 synthetic PDFs; parser fails on SBI split dates, HDFC/Axis narration wrap and others (uncommitted).
- 2026-11-29 · main · PDF layout rewrite for real IOB e-statements (multi-line header, block rows, type-aware columns) + synthetic layout test; People feedback fixes (one-off payments, new category, Change).
- 2026-11-29 · main · Phase B done: Home, Add statement, People wired to the real pipeline; sample PDF import from Home in < 1 s.
- 2026-11-29 · main · Phase A done: Leaf theme in `src/index.css`, app shell (`src/components/layout/`), AI chip, theme switch, placeholder routes.
- 2026-11-29 · design · Leaf design done: screens v2 (8 screens, all states), Leaf book logo, tokens, DESIGN.md, HANDOFF.md; finish review fixes applied. `src/index.css` still has v1 tokens; swap per HANDOFF step 1 (uncommitted).
- 2026-11-28 · main · Core pipeline: import (CSV/XLSX/PDF) → parse → payee → categorize → Dexie, with tests (10 passing).
- 2026-11-28 · main · AI Lab passed all 4 checks in Chrome (on-device, hybrid, cloud, App Check).
- 2026-11-28 · main · Scaffold + Firebase project `hushbook-hybrid` + AI wiring (`src/firebase/app.ts`, `src/ai/models.ts`) + AI Lab page.
- 2026-11-28 · research · Format research, 174 narration fixtures and sample statement generator done (uncommitted); see `scripts/README.md`.
- 2026-11-28 · main · Repo linked, CLAUDE.md + STATUS.md created.
