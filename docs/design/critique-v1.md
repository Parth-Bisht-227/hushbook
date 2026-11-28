# Hushbook v1 critique (Impeccable `critique`, 2026-11-28)

Target: `docs/design/screens.html` (8 screens, light + dark, desktop 1280 + mobile 390).
Method: dual-agent (A: design review · B: detector + browser overlay). Read-only; no design files changed.

## Score: 25/40 (Acceptable)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Import steps and byte counter are clear; question counts disagree (12 / 10 left / 9 / "3 of 12"); Ask shows "On-device AI ready" while answering from the cloud. |
| 2 | Match with the real world | 3 | Lakh grouping, UPI, Indian English right; jargon leaks: "KB", "bytes", "IndexedDB", "NACH", function-call payloads. |
| 3 | User control and freedom | 3 | Undo, skip, don't send, typed CLEAR exist; no undo for bulk apply, no cancel while categorizing. |
| 4 | Consistency and standards | 2 | Transactions vs Activity; Food / Food & dining / Food delivery; haldi and dashed-border rules broken; period picker on screens it doesn't affect. |
| 5 | Error prevention | 3 | Good defaults; "Apply to all 18 payments" is on by default and silently writes a rule. |
| 6 | Recognition over recall | 3 | Review list view drops the evidence (notes, hints). |
| 7 | Flexibility and efficiency | 3 | Review shortcuts and bulk; nothing for Transactions; no CSV export. |
| 8 | Aesthetic and minimalist design | 2 | Card-in-card, a chip on every row, ~30 uppercase eyebrows, icon tiles, repeated disclaimers. |
| 9 | Error recovery | 1 | No error states designed (password PDF, scanned PDF, unknown layout, AI download fails, Gemini offline). |
| 10 | Help and documentation | 2 | Good inline reassurance; no "how to get your statement" help. |

## Priority issues

1. **[P1] Palette reads AI-generic, dark theme most of all.** Green-tinted neutrals everywhere, teal + pastel rainbow, green-black dark theme; haldi and dashed borders used outside their reserved meanings (Food chart color, drop zone, logo). Fix: neutral paper/ink base, peacock only for the primary action and the device zone, charcoal dark theme, ranked single-hue charts, haldi only for "sent". → colorize, quieter.
2. **[P1] Privacy Preview isn't truthful about order in Ask.** With cloud function calling, the question reaches Gemini before it asks for totals. The preview must be two steps: approve the question, then approve the totals Gemini asked for (or pick tools locally). → clarify, shape.
3. **[P1] Mobile artboards broken (mockup bug) and phone story missing.** `.app` is its own container, so the container query can't switch its grid; every app-shell phone frame is squeezed (causes the detector's text-overflow hits). Home copy says "laptop" and stacks two primaries on a phone. → adapt.
4. **[P1] No error or edge states.** Password-protected PDFs (most Indian e-statements), scanned PDFs, unknown layouts, no Nano (all Android), Gemini errors, empty receipt, "all sorted" end state. → harden, onboard.
5. **[P2] Dashboard is the stock fintech template; data contradicts itself.** 4 equal tiles + donut + bars + card grid, no lead; unsorted money missing from the donut; naming drift. Fix: a written lead line, ranked bars, one canonical dataset and taxonomy. → distill, layout, clarify.

## Detector evidence
- File scan: 26 × cramped-padding, 24 of them the review canvas's artboard frames (false positives); 2 the full-bleed import table card (borderline).
- Browser overlay: stragglers (orphan last words) on Home ×7, Review, Privacy; icon-tile-stack ×2 on Home; nested cards on every app screen; skipped heading levels (h1 → h3) everywhere; text overflow on mobile stat tiles, review and receipt rows (mostly the mobile grid bug, inflated by a local encoding issue).
- No contrast findings in either theme.

## Keep
Privacy Preview + Receipt structure (stays / will be sent, exact payload, "Always allow" off by default) · the QuestionCard with evidence, hint and "applies to all N" · the voice and the numbers ("0 bytes uploaded", "₹3,412 in 31 payments, about ₹110 a day").

## Logo
Weak fit: teal rounded-square tile (most common AI app-mark shape), reads as a file or phone glyph at 28px, uses haldi (the "sent" color). Directions: wordmark-first with one authored detail, or a mark drawn from the bahi-khata (the red cloth-bound, string-tied Indian account book). Monochrome-capable, legible at 20px, no haldi.
