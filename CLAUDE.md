# Hushbook — shared context for every Claude session

Read this first, then `docs/STATUS.md` (live progress) and `docs/IMPLEMENTATION_PLAN.md` (full plan).

## What we're building
**Hushbook**: a private expense tracker that fills itself in from your bank statement.
A local-first web app (installable PWA). The user imports a bank passbook/statement (PDF/CSV/XLSX);
on-device Gemini Nano (via Firebase AI Logic hybrid inference) reads and categorizes transactions;
the app asks clarifying questions for unclear person-to-person payments; cloud Gemini answers
questions ("Ask") by calling functions that run in the browser and return only totals.
No account, no upload. Audience: Indian UPI users (students, young professionals).

## Hackathon
- #BuildHybridAI 2026 — https://firebasehybridaihackathon.devpost.com (rules: `/rules`, resources: `/resources`)
- **Deadline: Mon Nov 30, 2026, 2:00 PM PT = Tue Dec 1, 3:30 AM IST.** Target submit: Mon ~10 PM IST.
  Commits after the deadline are not evaluated.
- Judging (equal weight, 1–5): Technological Implementation · Design (complete product, not a PoC) ·
  Potential Impact · Quality of the Idea (creative, non-obvious use of hybrid inference).
- Must-haves: public repo with Apache-2.0 (done), Firebase AI Logic imported **and called** at runtime,
  App Check, hosted URL, YouTube demo ≤ 3 min in English, Devpost text description, no secrets/PII in repo.
- Solo entrant (Parth) + Claude.

## Non-negotiable privacy rules (apply to all code, docs, demos)
1. Raw statement data (narrations, amounts, dates, refs, account numbers, UPI IDs, people's names)
   **never leaves the device**.
2. AI tasks on raw text use `InferenceMode.ONLY_ON_DEVICE`. Only pre-sanitized input may use
   `PREFER_ON_DEVICE` (whose fallback goes to the cloud).
3. The cloud only ever receives: (a) business/merchant names for fallback categorization, and
   (b) the user's chat question + aggregate tool results. Both are shown in a **Privacy Preview
   before sending** and logged in the Privacy Receipt.
4. People (person-to-person payees) are never sent to the cloud — they become clarifying questions.
5. Demo, test and sample data are **synthetic**. Public statement samples found online may be used to
   learn *formats* only — never copy real values into the repo. Real statements go only in
   `private/` (gitignored) and are never committed or shared.
6. Copy says "spending insights", never financial/investment advice.

## Tech stack
Vite + React + TypeScript · Tailwind CSS + shadcn/ui + lucide · Recharts · Dexie (IndexedDB) ·
pdfjs-dist · PapaParse · SheetJS (from cdn.sheetjs.com tarball) · vite-plugin-pwa · Vitest ·
Firebase JS SDK (`firebase/ai`, App Check w/ reCAPTCHA Enterprise, Remote Config, Firestore, Hosting).
- Cloud models: Gemini 3.x only (default `gemini-3.5-flash-lite`; `gemini-3.8-flash` for chat).
  **Never use Gemini 1.x/2.x.** Model names come from Remote Config with in-app defaults.
- On-device: Chrome desktop Prompt API via the Firebase SDK. Single-turn only, no tools,
  text + PNG/JPEG input, JSON/enum structured output. `initializeDeviceModel()` needs a user click.
- Firebase agent skills + MCP server are installed for this project (`.claude/settings.json`).

## Repo layout & session ownership
Several Claude sessions may work in this folder at once. **Only write to the paths you own.**

| Path | Owner session |
|---|---|
| `src/`, root config files (`package.json`, `vite.config.*`, `firebase.json`, …) | Core build (main chat) |
| `docs/design/` | Design session |
| `docs/research/`, `tests/fixtures/`, `scripts/` | Research & data session |
| `CLAUDE.md`, `docs/IMPLEMENTATION_PLAN.md` | Main chat (others propose changes in STATUS.md) |
| `docs/STATUS.md` | Everyone — append to your own section/log only |

- Only the main chat commits and pushes. Other sessions leave their files uncommitted and
  report what they changed.
- Never switch branches or run destructive git commands in this shared folder.

## Firebase
- Project ID **`hushbook-hybrid`** (display name Hushbook; `hushbook-app` was taken). Web app "Hushbook Web".
- All AI model creation goes through `src/ai/models.ts` (the only place that picks an inference mode).
- App Check debug token lives in gitignored `.env.local` (`VITE_APPCHECK_DEBUG_TOKEN`). Dev server: `npm run dev` → http://localhost:5173 (AI Lab at `/lab`).

## Git / GitHub
- Repo: https://github.com/Parth-Bisht-227/hushbook (branch `main`).
- Always use the **Parth-Bisht-227** GitHub account (bishtparth227@gmail.com). The gh CLI also has a
  work account (`parth-mycorta`) that is often active — check `gh auth status` before any push.
- Commit/push only when the user agrees.

## Dev environment
Windows 11 · Node 24 · Chrome 158 (Early Adopters) with `chrome://flags` "Gemma 4 for Built-in AI"
enabled (launch flag `AIApiFoundationalModel:model_version/v4`). Installed on-device model so far:
`nano_v3_gpu_component` (Gemini Nano v3); Gemma 4 components download on first use. Laptop
performance class: High (8 GB VRAM). Firebase CLI must be logged into the user's **personal**
Google account (not the work one) before project setup.

## Working style
- The user wants to learn: briefly explain the *why* behind tools and decisions.
- Keep answers concise and structured. Prefer simple, complete features over many half-done ones.
- When you finish a task, tick it in `docs/STATUS.md` and add a one-line log entry.
