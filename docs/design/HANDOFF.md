# Hushbook design handoff (Leaf)

For the main build session. This file says what to build from, in what order, and what is still open. The rules and values live in `DESIGN.md` (repo root); the pictures live in `screens-v2.html`.

## What to build from

| File | What it is | Use it for |
|---|---|---|
| `docs/design/screens-v2.html` | All eight screens and their states: desktop and phone, light and dark. Static mocks with synthetic data. | The source of truth for layout, copy and states. Open it in a browser and use the jump links. Artifact: https://claude.ai/artifact/2PP8ochnzvpnwv8MiJf1s8 |
| `docs/design/hushbook-tokens.css` | Leaf tokens for Tailwind v4 + shadcn/ui: `:root` (light), `.dark`, `@theme`, `@theme inline`, base layer. | Replaces the token block in `src/index.css` (see step 1). |
| `docs/design/components.css` | The screens' own stylesheet, extracted. Every colour is a token. | Exact sizes, spacing and radii when building each React component. Reference only; don't import it into the app. |
| `DESIGN.md` (repo root) | The design system as rules: tokens, type scale, components, layout, states, do and don't. | Day-to-day reference while building. |
| `docs/design/assets/` | `hushbook-mark.svg`, `hushbook-mark-dark.svg`, `hushbook-app-icon.svg`, `hushbook-app-icon-maskable.svg` | Favicon, PWA manifest icons, README and Devpost images. |
| `docs/design/copy-review.md` | Every wording decision and why. | When writing any UI text. |
| Design System artifact | Brand book, tokens and 21 component previews in light and dark. | A quick visual reference: https://claude.ai/artifact/JQa4SEwGSLByq4MseV4FPt |

Superseded (kept for history; don't build from them): `screens.html`, `critique-v1.md`, `themes.html`, `direction-paper-notebook.html`, `logo-options.html`. The `logo-*.html` side experiments are not part of the design.

## Build order

### 1. Swap the theme (about 15 minutes)
- In `src/index.css`, replace everything from `:root {` to the end of `@theme inline { … }` with the same blocks from `docs/design/hushbook-tokens.css`. Also copy its `@layer base` block.
- Keep the app's self-hosted fonts (offline PWA), but switch families: remove the `@fontsource/ibm-plex-*` imports and add `@fontsource/mukta` (400, 500, 600, 700) and `@fontsource/jetbrains-mono` (400, 500). Keep `@fontsource/anek-latin` (500, 600, 700). Don't copy the tokens file's Google Fonts `@import url(...)` line.
- shadcn's `--radius` becomes `0.875rem`. Check `button.tsx`, `card.tsx` and `dialog.tsx` still look right.
- Dark mode is the `.dark` class on `<html>`. The theme switch stores `system | light | dark` in localStorage. "System" follows `prefers-color-scheme`.

### 2. Shell
- **Desktop:** a 240px sidebar with the logo tile and two-tone wordmark, six nav items, the System/Light/Dark switch and an "Add statement" button.
- **Phone (under 700px):** a bottom tab bar with Overview, People, Entries, Ask and More. More holds Categories, Privacy, Appearance and the brand line.
- Every page header has the title on the left and the AI status chip on the right.
- The wordmark is `<span class="text-primary">hush</span>book` in `font-display` 600, 23px. Two-tone in the sidebar and Home header only.

### 3. Screens, in demo order
1. **Home**, the first visit. States: on-device AI not turned on, downloading, and not available (phones and other browsers).
2. **Add statement.** Steps: check columns (only for an unknown bank layout), categorizing, done, error.
3. **People.** One card at a time, plus a list view, the Answered list with Undo, and the "People never leave this device" note. Data is ready: `questionCards()` and `answerPayee()`.
4. **Overview.** Month sentence, totals strip, the people to-do row, "Where it went" bars beside "Every month" and "Sent to Gemini this month", Latest entries. Plus an empty month.
5. **Ask.** Empty, step 1 (send question), step 2 (send totals), answer, offline error.
6. **Privacy.** Receipt, "What may go to Gemini" settings, Your data (backup, restore, clear), the Clear dialog.
7. **Entries.** Table with filters and the edit side panel; on phones, a list and an edit sheet.
8. **Categories.** List and the new-category panel.

## Rules that carry the privacy story (do not drift)

- **Green vs sunflower.**
  - Green (`primary`, `device-*`) means action and on-device work.
  - Sunflower (`cloud-*`) means "goes to Gemini". Use it on the Gemini chip, the Step badge, the confirm button of an approval step (`bg-cloud text-on-cloud`), payload blocks (1px `cloud-border` inset ring), and the marker. Nowhere else.
- **The marker.** Wrap the exact strings that are about to be, or were, sent in `<mark>`, styled as italic, no background, 2px `cloud-underline` underline with a 4px offset. That means the question, each total, each shop name, and the quoted questions in the receipt. Never put it on labels, counts or headings.
- **Ask approval** runs before every send, in two steps.
  - Step 1 shows the question.
  - Step 2 shows the totals Gemini asked for: each one has a checkbox, plus "See exactly what will be sent (N bytes)".
  - Each step has a "Don't send" option. The "Always send …" checkbox is opt-in.
  - Everything sent is logged to the receipt with its byte count and exact payload.
- **People are never sent.** No names, UPI IDs or single payments in any cloud payload. The People screen says so.
- Spending is ink, never red. Red (`destructive`) is only for deleting data and failures.
- Footer copy: "Spending insights, not financial advice".

## Synthetic data

The mocks use one consistent synthetic data set, so the demo sample statement can match the screens.
- **Statement:** 214 rows, 12 people (3 answered, 9 left).
- **November:** spent ₹41,236. Rent 12,000, Food 8,960, Shopping 6,240, Transport 4,180, Bills 3,460, Cash 2,000, Fees 96, no category 4,300. Money in ₹78,400, savings ₹10,000, left over ₹27,164.
- **Sent to Gemini:** 312 + 640 + 290 + 188 bytes = 1.4 KB.
- **Ask example:** cab and auto, Oct ₹2,910 vs Nov ₹3,640.

## Wording the review questioned (owner decided: keep as is)

The final design review flagged these wording issues. On 2026-11-29 the owner chose to keep the current wording, so build the screens as drawn. The proposals stay here only for reference:

| Where | Today | Problem | Proposal |
|---|---|---|---|
| Privacy receipt, 20 Nov row | "21:07 · on your phone, where on-device AI isn't available · you approved" | Implies sync between devices; Hushbook has no sync. | "21:07 · on-device AI was off · you approved" |
| Phone Overview chip | "On-device" | Phones don't have on-device AI. | "Rules only" (and desktop without Nano: "On-device AI off") |
| Privacy hero | "Your 214 entries, 23 people and account details never left this device." | People shows 12 people. | "…your 214 entries, the 12 people you paid and your account details…" |
| Receipt row and Entries panel | "Sorted 21 shops with Gemini Nano", "Sorted by the shop list" | We said "category", not "sort". | "Categorized 21 shops with Gemini Nano", "Set by the shop list" |

## Not designed (build with the same parts)

- On-device AI download failed: an `ai-card` with a destructive-soft note and "Try again".
- Restore backup: a file picker, then a confirm dialog shaped like Clear ("Replace the data in this browser with this backup?").
- Toasts (sonner): short, past tense, no emoji ("Saved", "Backup exported").
- Loading: skeletons on `muted`; no spinners except the current import step.

## Product ideas from design (for the main chat to decide)

- Let Gemini Nano write the Overview month sentence and the People hints. It makes on-device AI visible in the demo.
- Use Nano as a redaction check on Ask payloads before sending, and record it in the receipt.
- Add a short privacy notice page: Gemini Developer API terms, App Check (reCAPTCHA), Hosting logs.
