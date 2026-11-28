# Hushbook — Implementation Plan

> **Hushbook** — a private, self-filling expense tracker built from your bank statement.
> Hackathon: #BuildHybridAI · Deadline **Mon Nov 30, 2:00 PM PT = Tue Dec 1, 3:30 AM IST**
> Target submission: **Mon Nov 30, ~10 PM IST** (leaves a buffer).

## 1. What we're building (one paragraph)

A local-first web app (installable PWA) that turns a bank passbook/statement export into an
automatically categorized income & expense ledger. Parsing and categorization run **on-device
with Gemini Nano** (via Firebase AI Logic hybrid inference); the app asks a few **clarifying
questions** for person-to-person or unclear payments and learns rules from the answers; a
**cloud Gemini chat** answers questions about your money by calling **functions that run in the
browser** and return only totals. A **Privacy Receipt** shows exactly what (if anything) left the
device. No account needed. On devices without Nano, the same app works via a privacy-minimized
cloud fallback.

## 2. Core features (MVP) — agreed

1. Import statement: PDF / CSV / XLSX, parsed in-browser. Re-import dedupes.
2. Auto-understand each transaction: date, amount, in/out, channel (UPI/NEFT/IMPS/ATM/card/NACH/…),
   counterparty, type + category.
3. Clarifying questions, grouped by payee, ranked by money covered → answers become rules.
   Each card shows context so people recognise the payee: name + UPI ID as in the statement,
   count, total, date range, latest 3 entries (date · amount · UPI note), pattern hints from code
   ("₹12,000 around the 1st every month — rent?"). Shown one card at a time with progress
   ("3 of 12 · covers 78% of unclear money"), with a list view for bulk answers and "Skip for now".
4. Dashboard: In · Out · Saved · Net, category breakdown, top payees, recurring charges, small leaks.
5. Ask: cloud chat over on-device aggregates (function calling).
6. Privacy Preview + Receipt: **before** anything goes to the cloud, the user sees exactly what
   will be sent and can untick/edit items ("Always allow this kind" option); after sending, it's
   logged in the Receipt.
7. Manual add / edit, custom categories.
8. Works everywhere: on-device on Chrome desktop; minimized cloud fallback elsewhere (with consent).
9. Synthetic sample statements for judges and the demo.

Stretch (in order): payment-screenshot import → on-device offline monthly summary → encrypted
opt-in sync → budgets/alerts → "report unrecognized format" (shares only the masked shape of a
narration, e.g. `UPI/XX/000000000000/AAAA/AAAA/...`, never real values).

**Where data goes:** Hosting only serves the app's code. A picked file is read by the browser in
memory — there is no upload. Statement data lives in the browser's IndexedDB on the user's device.
The cloud only ever receives (a) business names for fallback categorization (no Nano), and
(b) the user's chat question plus totals returned by local tools — both previewed first.
Out of scope: SMS/email reading, bank linking (Account Aggregator), investment advice, bill splitting.

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| App | Vite + React + TypeScript | Vite builds static files (no server needed → Firebase Hosting); TS catches data-shape bugs in parsing |
| UI | Tailwind CSS + shadcn/ui, lucide icons | shadcn components are copied into our repo, so we can restyle them to our design system |
| Charts | Recharts | Charts written as React components (`<PieChart>`), SVG-based |
| Local DB | Dexie (wrapper over IndexedDB) | IndexedDB = the browser's built-in database (large, structured, queryable, persists on the user's disk). Dexie makes it easy + `useLiveQuery` re-renders React when data changes |
| PDF | pdfjs-dist | Mozilla's PDF engine (Firefox's). Gives text pieces + x/y positions to rebuild table rows; handles password PDFs; runs locally |
| CSV / Excel | PapaParse, SheetJS (`xlsx` from cdn.sheetjs.com tarball, not the stale npm one) | Robust CSV parsing (quotes, commas in fields); SheetJS reads .xls/.xlsx binary formats in the browser |
| PWA | vite-plugin-pwa | Generates the manifest + service worker → installable, app shell works offline |
| AI | Firebase JS SDK (`firebase/ai`, latest v13.x) | Hybrid inference, function calling |
| Tests | Vitest | Vite-native test runner; parser rule fixtures |

### Firebase products

| Product | Use |
|---|---|
| **AI Logic** (Gemini Developer API) | Hybrid on-device/cloud categorization, on-device narration parsing, cloud chat with function calling |
| **App Check** (reCAPTCHA Enterprise; debug token locally) | Required by AI Logic; also enforced on Firestore |
| **Remote Config** | Cloud model names, feature flags (cloud fallback on/off, small-leak threshold), prompt version |
| **Firestore** | Read-only curated merchant dictionary (~200 common Indian merchants → category). No user data. |
| **Hosting** | Public demo URL |

No Auth in MVP (no user data in the cloud). Auth + encrypted sync is a stretch goal.

## 4. Architecture

```
            ┌──────────────────────── Browser (all user data lives here) ───────────────────────┐
 Statement  │  1 Ingest        2 Parse              3 Payees           4 Categorize      5 Ask   │
 PDF/CSV ──►│  pdf/sheet ─► rows ─► narration rules ─► merchant/person ─► rules → dict →  ─► chat │
            │  column map         └─► Nano fallback     classification     Nano → cloud*     tools │
            │                        (ONLY_ON_DEVICE)                     └► Questions      (local)│
            │                                                                                      │
            │  Dexie: transactions · payees · categories · rules · questions · receipts           │
            └──────────────────────────────────────────────────────────────────────────────────────┘
                     │ business names only (consent)             │ chat text + tool results (totals only)
                     ▼                                           ▼
              Gemini (cloud) fallback                     Gemini (cloud) chat
```

### 4.1 Where each AI task runs (the "hybrid" story)

| Task | Inference mode | Input | Why this mode |
|---|---|---|---|
| Parse unrecognized narrations | `ONLY_ON_DEVICE` | Raw narration (sensitive) | Raw text must never leave. No Nano → payee left unknown → becomes a question. |
| Categorize payees | `PREFER_ON_DEVICE` | **Sanitized business names only** (no amounts, dates, refs, people) | Input is safe by construction, so the SDK's automatic cloud fallback is safe. Consent prompt shown before first cloud use. |
| Ask (chat) | `ONLY_IN_CLOUD` + function calling | Question + tool results (aggregates) | Multi-turn + tools are cloud-only. Data stays local; only totals go out. |
| Offline quick summary (stretch) | `PREFER_ON_DEVICE` | Precomputed aggregates | Works with Wi-Fi off. |

How the mode is chosen: we set it **per task in code** when creating each model instance
(`src/ai/models.ts`). At runtime the SDK checks whether Chrome's on-device model is available and
follows that mode's rule (use it / fall back / throw). We also pre-check availability ourselves to
show the AI status chip and to show the Privacy Preview before any cloud fallback.

Every response's `inferenceSource` (`ON_DEVICE` / `IN_CLOUD`) is shown in the UI and logged in
the Privacy Receipt.

Key insight for the pitch: **privacy is enforced by what we send, not by hoping the device has a
model.** Sensitive steps are device-only; anything that may fall back is sanitized first.

### 4.2 Pipeline details

**1. Ingest**
- CSV/XLSX → rows. PDF → pdf.js text items → cluster by y (rows) and x (columns) → header detection.
- Column mapping via header synonyms (`Date/Txn Date/Value Date`, `Narration/Particulars/Description/Remarks`,
  `Debit/Withdrawal/Dr`, `Credit/Deposit/Cr`, `Amount + Dr/Cr`, `Balance`, `Ref/Chq No`).
  Shown to the user for one-click confirmation; remembered per bank layout.
- Multi-line narrations merged; date formats `dd/mm/yyyy`, `dd-MMM-yyyy`, `dd-mm-yy`.
- Dedupe key: `date + amount + direction + (ref || normalized narration)`.

**2. Parse narration (rules first)**
- Channels: UPI (`UPI/DR/…`, `UPI/CR/…`, `UPI-NAME-VPA-…`, `UPI/P2M/…`), NEFT, IMPS, RTGS, ATM/cash,
  POS/card, NACH/ACH/ECS (auto-debits), interest, bank charges, cheque/clearing, cash deposit.
- Output: `{channel, direction, ref, counterpartyName, vpa, bankCode, note, confidence}`.
- Low confidence → Nano (`ONLY_ON_DEVICE`, JSON schema).
- Formats differ per bank (no single standard; NPCI suggests `UPI/DR/<12-digit ref>/<payee>/<bank>/…`),
  so the rules are bank-agnostic patterns, with Nano as the catch-all.

**3. Payee classification (code, no AI)**
- Normalize names (case, truncation, punctuation) → payee key; group transactions by payee.
- `merchant` if: in the seed dictionary, business tokens (LTD, PVT, STORE, MART, TRADERS, ENTERPRISES…),
  merchant VPA patterns (`paytmqr…`, `q…@ybl`, `bharatpe…`, `razorpay…`, …).
- `person` if: VPA local part is a 10-digit number, or looks like a personal name.
- Otherwise `unknown` → treated like a person (never sent to the cloud).

**4. Categorize (cheapest and most private first)**
1. User rules (from answers/edits)
2. Channel rules (ATM → Cash, interest → Income › Interest, charges → Fees, self-transfer heuristics)
3. Seed merchant dictionary (Firestore, cached locally)
4. Nano / cloud fallback for remaining **merchants**: batches of ~10 names → `{payeeKey, categoryId, confidence}`;
   category enum built from the user's current list (custom categories included)
5. People, unknowns and low-confidence results → Questions

**5. Questions**
- One question per payee group, ranked by total amount ("5 answers cover 80% of unclear spending").
- Person: Family · Friend · Shop · Rent · My own account · Other (pick category). Direction-aware
  (money in from Family → Income › From family).
- Answer → rule → applied to all past and future matching transactions.

**6. Insights (deterministic code)**
- Totals by type/category/month; top payees.
- Recurring: same payee, ≥3 occurrences, ~monthly interval (25–35 days), amount within ±10%.
- Small leaks: payments under ₹200 (Remote Config), grouped by payee/category, with count and sum.

**7. Ask (cloud chat + local tools)**
- Tools (run locally on Dexie, return aggregates only):
  `get_overview(period)`, `get_spending_by_category(from,to,type)`, `get_top_payees(from,to,category,limit)`,
  `get_recurring()`, `get_small_payments(threshold,from,to)`, `compare_periods(a,b)`.
- People are returned by their label ("Family member", or a user alias), never their raw name or VPA.
- Each tool call + payload is logged in the Privacy Receipt.
- System prompt: spending insights only, no investment/financial advice.

### 4.3 Data model (Dexie)

- `transactions`: id, importId, date, amount, direction, channel, ref, narration, payeeKey, typeId,
  categoryId, source (`rule|dict|nano|cloud|user`), confidence
- `payees`: key, displayName, kind (`merchant|person|unknown`), vpa, alias, categoryId
- `categories`: id, name, emoji, color, type (`expense|income|savings|transfer`), parentId, custom, hidden
- `rules`: id, match (payeeKey / pattern), categoryId, createdFrom
- `imports`: id, fileName, bankLayout, rowCount, importedAt
- `questions`: id, payeeKey, totalAmount, status
- `receipts`: id, time, feature, inferenceSource, payloadPreview, bytes

## 5. Screens

1. **Home / Onboarding**: "Drop your statement — it stays on this device", Try sample, AI status chip
   (On-device ready / Downloading x% / Cloud mode), "Enable on-device AI" button (user gesture
   required for `initializeDeviceModel()`).
2. **Import**: progress ("Categorizing 214 transactions on your device · 0 bytes uploaded"),
   column-mapping confirmation.
3. **Review**: question cards.
4. **Dashboard**: summary, charts, recurring, small leaks.
5. **Transactions**: table, filters, inline edit, manual add.
6. **Ask**: chat with "sent to cloud" expanders.
7. **Categories**: manage defaults + custom.
8. **Privacy**: receipt log, cloud fallback consent, clear all data, export/import backup.
   Data-loss warning: data lives only in this browser, so show a gentle "Export a backup" reminder
   (after first import, periodically, and before "Clear all data"), and note that clearing browser
   site data deletes it.

## 6. Sample data

- `scripts/generate-sample.ts` (local script, no AI): 3 months, ~250 transactions, fake people/merchants/VPAs,
  realistic mix (salary, rent, UPI food, recharge, SIP, ATM, NACH, charges, refunds, self-transfers).
- Output in 2 layouts (IOB-style PDF + another bank-style CSV) to show multi-bank support.
- Bundled in the app as "Try a sample statement".
- Parser tuning on real IOB PDF: the user runs the app locally on their own statement (it never leaves
  their laptop) and reports what fails — no real data is ever shared.

## 7. Build schedule

| When (IST) | Phase | Done when |
|---|---|---|
| **Fri night** | **0. Foundation**: repo (Parth-Bisht-227, Apache-2.0), Vite scaffold, Firebase project + web app, AI Logic, App Check debug, **hybrid spike** (on-device call + `inferenceSource` + JSON schema), sample generator | A button returns an on-device structured answer through Firebase |
| **Sat** | **1. Core pipeline**: ingest (CSV/XLSX/PDF), narration rules + tests, payees, Dexie, categorization (rules → dict → Nano), questions | Sample statement → categorized ledger + questions |
| **Sun** | **2. Product**: dashboard + insights, Ask with tools, Privacy Receipt, cloud fallback + consent, categories, manual add, Remote Config, Firestore dict, PWA, deploy to Hosting with reCAPTCHA | Full journey works on the hosted URL, desktop + phone |
| **Mon** | **3. Ship**: polish, real-IOB test, README + testing instructions, demo video (≤3 min), Devpost text, submit | Submitted by ~10 PM IST |

Stretch work only after Phase 2 is done.

## 8. Risks

| Risk | Mitigation |
|---|---|
| PDF table extraction is messy | CSV/XLSX first-class; column-mapping confirmation; sample PDFs generated in a known layout |
| Nano slow on many rows | Dedupe to unique payees (~50–80), batch, progress UI, cache results |
| Nano mislabels | Rules + dictionary first; confidence → questions; one-tap fix creates a rule |
| Judges' browsers lack Nano | Cloud fallback + sample data; video shows on-device path and Privacy Receipt |
| App Check on hosted site | reCAPTCHA Enterprise set up on Sunday, tested on the Hosting URL early |
| Free-tier Gemini API data use | Only sanitized names / aggregates ever reach the cloud |
| Misread as financial advice | "Spending insights, not financial advice" in UI, prompts and README |

## 9. Submission checklist

- [ ] Public GitHub repo, Apache-2.0 license visible in About
- [ ] Firebase AI Logic imported and called at runtime
- [ ] App Check enabled
- [ ] Hosted URL + testing instructions (Chrome flags for on-device; works without them via cloud)
- [ ] YouTube demo ≤ 3 min, English
- [ ] Devpost description: Firebase AI Logic usage, features, value proposition
- [ ] No secrets/PII in repo (`.env.local` gitignored, `.env.example` provided)
