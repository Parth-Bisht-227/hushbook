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
- [ ] Vite + React + TS + Tailwind + shadcn scaffold
- [ ] Firebase CLI on personal account (user)
- [ ] Firebase project + web app + AI Logic (Gemini Developer API) + App Check debug token
- [ ] Hybrid AI spike: on-device call through Firebase, `inferenceSource`, JSON schema output
- [ ] Gemma 4 on-device model downloaded on the dev laptop (user)

### Design (design session)
- [ ] Brand: name lockup/logo, colors, typography, voice & tone
- [ ] Design system: tokens + core components (AI status chip, question card, privacy preview/receipt row, charts, tables)
- [ ] Screens: Home/onboarding, Import, Review (questions), Dashboard, Transactions, Ask, Categories, Privacy
- [ ] Handoff notes for implementation (`docs/design/HANDOFF.md`)

### Research & data (research session)
- [ ] Bank statement format research for major Indian banks (`docs/research/bank-formats.md`)
- [ ] Narration test fixtures (`tests/fixtures/narrations.json`)
- [ ] Synthetic sample statement generator (`scripts/`) → IOB-style PDF + another bank-style CSV

### Core build (main chat)
- [ ] Ingest: CSV/XLSX/PDF → rows, column mapping, dedupe
- [ ] Narration parser (rules + Nano fallback) with tests
- [ ] Payee classification (merchant / person / unknown)
- [ ] Categorization: rules → dictionary → Nano → cloud fallback (sanitized)
- [ ] Clarifying questions (cards with context, priority, list view)
- [ ] Dashboard + insights (recurring, small leaks)
- [ ] Ask: cloud chat with local function tools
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

## Open questions
- Does Chrome serve Gemma 4 or Nano v3 to the Prompt API after the download? (check `chrome://on-device-internals`)

## Log
- 2026-11-28 · main · Repo linked, CLAUDE.md + STATUS.md created.
