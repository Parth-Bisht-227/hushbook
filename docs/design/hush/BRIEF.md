# Hush logo + mascot: handoff for the main session

Approved by the user (Nov 30). Preview of everything: https://claude.ai/artifact/LSd511o6EveujS4NgUCS5u
All files are in `docs/design/hush/` (uncommitted). The main session copies them into place, builds, commits, deploys.

## 1. Icons (≈10 min)
Copy into `public/` (overwrite):

| File here | → `public/` | Notes |
|---|---|---|
| `icon-192.png` | `icon-192.png` | happy Hush, dark glow tile |
| `icon-512.png` | `icon-512.png` | same |
| `icon-maskable-512.png` | `icon-maskable-512.png` | full bleed, face inside the 80 % safe zone |
| `apple-touch-icon.png` | `apple-touch-icon.png` | 180 px, square (iOS rounds it) |
| `icon.svg` | `icon.svg` | vector of the app icon |
| `favicon.svg` | `favicon.svg` | **bold head** (no teeth/sprout): stays readable at 16 px |

`icon-mint.svg` / `icon-mint-512.png` are the light version for README / Devpost (not for `public/`).

`vite.config.ts` manifest: set `background_color` and `theme_color` to **`#07120b`** so the Android startup screen
matches the icon (today: #111 background + green bar). Also `<meta name="theme-color" content="#07120b">` in `index.html`.
The service worker precaches png/svg, so users get the new icons with the next Update.

## 2. Brand in the UI (≈5 min)
Sidebar / phone header brand: use `icon.svg` (26–28 px) next to the existing "hush**book**" wordmark. No other restyling.

## 3. Hush component (≈20–30 min)
Copy `Hush.tsx` + `hush.css` to `src/components/hush/`. Usage: `<Hush pose="zip" size={84} />`.
Decorative by default (`aria-hidden`); pass `label` only when no text next to it says the same.

| Pose | Where |
|---|---|
| `talk` | Home / first-run hero, next to the intro line |
| `think` | Add statement while reading ("Reading your statement… nothing leaves this phone") |
| `zip` | Privacy Preview dialogs (shop names, Ask approval card) + Privacy page header |
| `happy` | People "All N people have a category" |
| `happy` + `rain` | Overview when the month has money left over (wins only, never on losses) |
| `idle` | Empty states (no statements yet) |

Reduced motion is handled in `hush.css` (still poses).

## Privacy gate
All new files are drawings and synthetic copy; no statement data.
