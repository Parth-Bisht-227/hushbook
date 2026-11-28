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
- [ ] Brand: name lockup/logo, colors, typography, voice & tone
- [ ] Design system: tokens + core components (AI status chip, question card, privacy preview/receipt row, charts, tables)
- [ ] Screens: Home/onboarding, Import, Review (questions), Dashboard, Transactions, Ask, Categories, Privacy
- [ ] Handoff notes for implementation (`docs/design/HANDOFF.md`)

### Research & data (research session)
- [x] Bank statement format research for major Indian banks (`docs/research/bank-formats.md`) — IOB layout still unverified
- [x] Narration test fixtures (`tests/fixtures/narrations.json`, 174 synthetic cases)
- [x] Synthetic sample statement generator (`scripts/`) → IOB-style PDF + HDFC-style CSV + ground truth (276 txns)
- [x] (main) `!scripts/out/` added to `.gitignore`; `tsx` added as a devDependency

### Core build (main chat)
- [ ] Ingest: CSV/XLSX/PDF → rows, column mapping, dedupe
- [ ] Narration parser (rules + Nano fallback) with tests
- [ ] Payee classification (merchant / person / unknown)
- [ ] Categorization: rules → dictionary → Nano → cloud fallback (sanitized)
- [ ] Clarifying questions (cards with context, priority, list view)
- [ ] Dashboard + insights (recurring, small leaks)
- [ ] Ask: cloud chat with local function tools (incl. savings goal / what-if projection)
- [ ] Privacy Preview + Receipt
- [ ] Manual add/edit, custom categories, backup export + data-loss warning
- [ ] Remote Config, Firestore merchant dictionary, PWA
- [ ] Deploy to Firebase Hosting with reCAPTCHA Enterprise App Check

### Ship
- [ ] Test on real IOB PDF locally (user, file stays in `private/`)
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
- 2026-11-28 · main · AI Lab passed all 4 checks in Chrome (on-device, hybrid, cloud, App Check).
- 2026-11-28 · main · Scaffold + Firebase project `hushbook-hybrid` + AI wiring (`src/firebase/app.ts`, `src/ai/models.ts`) + AI Lab page.
- 2026-11-28 · research · Format research, 174 narration fixtures and sample statement generator done (uncommitted); see `scripts/README.md`.
- 2026-11-28 · main · Repo linked, CLAUDE.md + STATUS.md created.
