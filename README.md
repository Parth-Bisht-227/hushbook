<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/design/hush/icon.svg">
    <img src="docs/design/hush/icon-mint.svg" width="96" alt="Hush, the Hushbook mascot">
  </picture>
</p>

<h1 align="center">Hushbook</h1>

<p align="center">
  <b>Your spending is your business. Not ours.</b><br>
  A private expense tracker that fills itself in from your bank statement.<br>
  On-device Gemini Nano reads it. Cloud Gemini answers questions using only totals.
</p>

<p align="center">
  <a href="https://hushbook.web.app"><b>Open the app</b></a> ·
  <a href="#try-it-judges-start-here">Try it in 2 minutes</a> ·
  <a href="#how-the-hybrid-ai-works">How the hybrid AI works</a> ·
  <a href="#privacy-by-construction">Privacy</a>
</p>

<p align="center"><i>Built for #BuildHybridAI 2026 with Firebase AI Logic hybrid inference.</i></p>

![Overview of a month in Hushbook, using the synthetic sample statement](docs/screenshots/overview-laptop.webp)

## Why Hushbook

In India almost everything is paid by UPI, so a month becomes 150 tiny payments, and nobody knows where the money went. Money apps fix this by reading your SMS, asking for your bank login, or uploading your statement to their servers.

Hushbook needs none of that. You download a statement from your bank's app (PDF, CSV or Excel) and open it in Hushbook. Everything is read, sorted and stored **in your browser**:

- **Rules and a shop list** sort most payments instantly.
- **Gemini Nano, on your device**, sorts the shops the rules don't know, and suggests answers for unclear payments to people.
- **People become questions.** A ₹500 payment to a friend could be rent, food or a gift, so Hushbook asks once and files the rest the same way.
- **Ask** answers questions like *"What do I pay every month?"* with cloud Gemini, which only ever sees totals worked out on your device, with people's names swapped for stand-ins.
- **A Privacy Receipt** lists everything any AI read and everything that left the device, byte for byte.

No account, no server of ours, works offline as an installable app. Made for Indian UPI users: students and young professionals who pay for everything with their phone.

## Try it (judges, start here)

**Any browser, about 2 minutes** (phone or laptop):

1. Open **https://hushbook.web.app**. Hush gives a short intro (or *Skip intro*).
2. Choose **Try sample data**. It's a synthetic statement with 307 payments over three months; nothing in it is real.
3. **Shops:** without on-device AI, Hushbook shows the exact shop names it would send to Gemini. Approve them, or choose categories yourself (tick several at once).
4. **People:** answer a question or two. The suggestion comes from the UPI notes, and your answer covers that person's past and future payments.
5. **Overview:** where the money went, what repeats every month, and a one-line summary of the month.
6. **Ask:** try *"What do I pay every month?"*. The first time, Hushbook explains what goes to Gemini and asks once. Under each answer, *See exactly* shows the bytes that were sent.
7. **Privacy:** the Privacy Receipt lists every AI run, on device and in the cloud.

**With Gemini Nano on your device** (desktop Chrome on Windows, macOS 13+ or Linux):

1. Open the app and, in the intro, choose **Start download**. The first download takes about **10–20 minutes** on a good connection. You can keep using the app meanwhile, and the header shows the progress.
2. Then **Try sample data** → **Categorize on this device**. The shops are sorted by Gemini Nano, and the Privacy Receipt says *on this device*.
3. On People, Gemini Nano suggests answers for people the rules had no clue for. The month summary on Overview is also written by Nano.

> If Hushbook says on-device AI isn't available: Chrome needs about 22 GB of free disk space, and a GPU with more than 4 GB of memory or 16 GB of RAM. On some Chrome versions you also need to enable `chrome://flags/#prompt-api-for-gemini-nano` and `chrome://flags/#optimization-guide-on-device-model`, then restart Chrome. Everything else in Hushbook works without it.

<p align="center">
  <img src="docs/screenshots/phones.webp" alt="Hushbook on a phone: the intro, Overview, a People question and Ask">
</p>

## How the hybrid AI works

All AI goes through one file, [`src/ai/models.ts`](src/ai/models.ts), which is the only place that picks an inference mode. The rule: **raw statement data may only reach a model that runs on the device.**

| Task | Runs | Mode (Firebase AI Logic) | What the model sees |
|---|---|---|---|
| Sort shops the rules don't know | Gemini Nano, or Gemini (cloud) after you approve the names | `PREFER_ON_DEVICE` | Cleaned-up shop names only: no amounts, dates, UPI IDs or people |
| Suggest answers for people | Gemini Nano only | `ONLY_ON_DEVICE` | Names, UPI notes and payment patterns. Never leaves the device; without Nano this step simply doesn't run |
| One-line month summary | Gemini Nano only | `ONLY_ON_DEVICE` | Totals; every number it writes is checked against the facts, else a template is shown |
| Ask (chat) | Gemini (cloud), with tools | `ONLY_IN_CLOUD` | Your question with names replaced by stand-ins, plus totals from 8 functions that run in your browser |

```mermaid
flowchart LR
  S["Bank statement<br/>PDF, CSV, Excel"] --> P["Read and parse<br/>in the browser"]
  P --> R["Rules and shop list"]
  R -- "unknown shops" --> N{"Gemini Nano<br/>on this device?"}
  N -- "yes" --> NN["Gemini Nano<br/>sorts by name"]
  N -- "no" --> PV["Privacy Preview<br/>you approve the names"]
  PV --> GC["Gemini in the cloud"]
  R -- "payments to people" --> Q["Questions for you<br/>with Nano suggestions"]
  R --> DB[("IndexedDB<br/>this browser only")]
  NN --> DB
  GC --> DB
  Q --> DB
  DB --> A["Ask: 8 tools run here<br/>and return only totals"]
  A -- "question with stand-ins and totals" --> G2["Gemini in the cloud"]
```

Why it's split this way:

- **Nano is perfect for the private, repetitive work.** Sorting shop names and reading UPI notes happens on every import and involves the most sensitive data, so it stays on the device, works offline and costs nothing.
- **Cloud Gemini is used where Nano can't help.** Ask needs several steps and function calling, which the on-device model doesn't support. So the cloud gets a question and a few totals, never entries.
- **Hybrid means it still works without Nano.** On phones and other browsers, rules do most of the work and the cloud fallback only runs on names you approved first.

## Privacy by construction

- **Your statement never leaves the device.** Parsing, rules, categories, people and charts all run in the browser; data lives in IndexedDB. There is no Hushbook server and no account.
- **The cloud only gets two things:** cleaned-up shop names (shown in a Privacy Preview before sending, where you can untick any), and for Ask, your question with people replaced by stand-ins like *Person A*, plus totals (after a one-time OK).
- **People are never sent to the cloud.** They become questions instead.
- **Privacy Receipt:** every AI run is logged with where it ran, when, and the exact text that was sent.
- **App Check** (reCAPTCHA Enterprise) makes sure only the real app can call Gemini through this Firebase project.
- **Backups are files you keep.** Export, restore and *Clear everything* are in Settings.
- The demo data is synthetic, and Hushbook gives spending insights, not financial advice.

## Features

- Import bank statements as **PDF, CSV or Excel**, plus UPI app statements (Paytm-style). Password-protected PDFs are supported, duplicates are skipped on re-import, and new layouts get a column check.
- **Overview** per month: money in, out, savings and left over; where it went; what repeats every month; small payments; month to month.
- **People** questions, one at a time or as a list, with suggestions from UPI notes and Gemini Nano. Answers become rules for future payments.
- **Choose categories yourself** for any shop, or for several at once. You can also edit any entry, and add your own categories.
- **Ask** with saved chats, and a short memory so long chats stay fast.
- **Installable PWA:** works offline, with an *Update* prompt when a new version is out.
- **Light and dark mode**, phone and laptop layouts, and a first-run intro with Hush, the mascot.

<details>
<summary>More screenshots</summary>

![People: one question at a time](docs/screenshots/people-laptop.webp)
![Ask, with exactly what was sent](docs/screenshots/ask-laptop.webp)
![Privacy: receipt and controls](docs/screenshots/privacy-laptop.webp)

</details>

## Built with

- **Firebase AI Logic** (`firebase/ai`): hybrid inference with `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE` and `ONLY_IN_CLOUD`, structured JSON output on both sides, and function calling for Ask. Cloud model: `gemini-3.5-flash-lite`.
- **Chrome's built-in AI** (Gemini Nano, Prompt API) through the Firebase SDK.
- **Firebase App Check** with reCAPTCHA Enterprise (enforced), **Remote Config** for the model names (changeable without a redeploy), and **Firebase Hosting**.
- Vite, React 19, TypeScript, Tailwind CSS, Radix UI, Dexie (IndexedDB), pdf.js, SheetJS, vite-plugin-pwa, Vitest.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser, categorizer, pipeline and Ask tests
npm run build
```

The app is wired to the `hushbook-hybrid` Firebase project, whose App Check only accepts the live site and registered debug tokens. To run Ask and the cloud fallback locally, point [`src/firebase/app.ts`](src/firebase/app.ts) at your own Firebase project with AI Logic (Gemini Developer API) and App Check enabled, and put an App Check debug token in `.env.local` (see [`.env.example`](.env.example)). Everything on-device works without that.

**Where things are:**

| Path | What |
|---|---|
| `src/ingest`, `src/parse` | Reading PDF / CSV / Excel statements and UPI narrations |
| `src/categorize`, `src/pipeline` | Rules, shop list, people questions, import pipeline |
| `src/ai` | Model setup (`models.ts`), Nano download, shops, suggestions, month summary, Privacy Receipt |
| `src/ask` | Ask chat, the 8 browser-side tools, name masking |
| `src/pages`, `src/components` | Screens, Hush (`components/hush`) and the intro |
| `scripts` | Generator for the synthetic sample statement |

## License

[Apache-2.0](LICENSE). Made by Parth for #BuildHybridAI 2026.
