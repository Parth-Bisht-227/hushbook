---
name: Hushbook
description: A private expense tracker that fills itself in from your bank statement. Money talk, kept hush.
colors:
  # Light theme (:root). Exact values from docs/design/hushbook-tokens.css, the paste source for src/index.css.
  background: "#f6f6f6"
  foreground: "#181818"
  card: "#ffffff"
  popover: "#ffffff"
  primary: "#11803f"
  primary-foreground: "#ffffff"
  secondary: "#eeeeee"
  muted: "#eeeeee"
  muted-foreground: "#5e5e5e"
  accent: "#f0f0f0"
  border: "#e4e4e4"
  input: "#8a8a8a"
  ring: "#11803f"
  device: "#11803f"
  device-soft: "#e1f5e8"
  device-foreground: "#0b5e2e"
  cloud: "#f7b500"
  on-cloud: "#2b1f00"
  cloud-soft: "#fff4d1"
  cloud-foreground: "#7a5600"
  cloud-border: "#e0a400"
  cloud-underline: "#d99a00"
  money-in: "#11803f"
  money-out: "#181818"
  money-saved: "#2563eb"
  destructive: "#c8281c"
  destructive-foreground: "#ffffff"
  destructive-soft: "#fdecea"
  destructive-text: "#9f1f15"
  chart-1: "#11803f"
  chart-2: "#e0a000"
  chart-3: "#ff6b4a"
  chart-4: "#2a7de1"
  chart-5: "#9b59d0"
  chart-6: "#18a5a7"
  chart-other: "#8a8a8a"
  chart-track: "#eeeeee"
  sidebar: "#ffffff"
  sidebar-muted: "#5e5e5e"
  sidebar-accent: "#e1f5e8"
  sidebar-accent-foreground: "#0b5e2e"
  # Dark theme (.dark). Same roles, own values.
  dark-background: "#111111"
  dark-foreground: "#ededed"
  dark-card: "#1a1a1a"
  dark-popover: "#1f1f1f"
  dark-primary: "#4ccf7f"
  dark-primary-foreground: "#04210f"
  dark-secondary: "#262626"
  dark-muted-foreground: "#a3a3a3"
  dark-accent: "#232323"
  dark-border: "#2b2b2b"
  dark-input: "#6e6e6e"
  dark-device-soft: "#12321f"
  dark-device-foreground: "#9ce8b8"
  dark-cloud: "#ffc83d"
  dark-cloud-soft: "#1f1f1f"
  dark-cloud-foreground: "#ffd56b"
  dark-cloud-border: "#b8921f"
  dark-cloud-underline: "#ffc83d"
  dark-money-saved: "#8fb4ff"
  dark-destructive: "#ff7a6e"
  dark-destructive-soft: "#3a1715"
  dark-destructive-text: "#ffb4ab"
  dark-chart-2: "#ffc83d"
  dark-chart-3: "#ff8a6e"
  dark-chart-4: "#6aa8ff"
  dark-chart-5: "#c08cf0"
  dark-chart-6: "#3cc9c9"
  dark-chart-other: "#7c7c7c"
  dark-sidebar: "#161616"
typography:
  display:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "44px"
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  lead:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 500
    lineHeight: 1.35
  headline:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.2
  figure:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: "tnum"
  title-lg:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
  title:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.3
  wordmark:
    fontFamily: "Anek Latin, Mukta, system-ui, sans-serif"
    fontSize: "23px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Mukta, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Mukta, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Mukta, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1
  caption:
    fontFamily: "Mukta, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  xl: "18px"
  full: "999px"
spacing:
  hair: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  panel: "20px"
  section: "22px"
  page-x: "40px"
  page-x-phone: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "42px"
  button-primary-sm:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-cloud:
    backgroundColor: "{colors.cloud}"
    textColor: "{colors.on-cloud}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "42px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "42px"
  button-danger:
    backgroundColor: "{colors.card}"
    textColor: "{colors.destructive-text}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "42px"
  button-danger-solid:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "42px"
  icon-button:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    size: "36px"
  chip-device:
    backgroundColor: "{colors.device-soft}"
    textColor: "{colors.device-foreground}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "32px"
  chip-cloud:
    backgroundColor: "{colors.cloud-soft}"
    textColor: "{colors.cloud-foreground}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "32px"
  count-badge:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.full}"
    padding: "4px 7px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.sidebar-muted}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  nav-item-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.foreground}"
  nav-item-active:
    backgroundColor: "{colors.sidebar-accent}"
    textColor: "{colors.sidebar-accent-foreground}"
  panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  input-field:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  composer:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "12px"
    padding: "6px 6px 6px 14px"
  suggestion-chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    padding: "6px 14px"
    height: "36px"
  answer-option:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "12px"
    padding: "8px 12px"
    height: "48px"
  answer-option-suggested:
    backgroundColor: "{colors.device-soft}"
    textColor: "{colors.device-foreground}"
    rounded: "12px"
  approval-card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "16px 20px"
  approval-step-pill:
    backgroundColor: "{colors.cloud-soft}"
    textColor: "{colors.cloud-foreground}"
    rounded: "{rounded.full}"
    padding: "7px 10px"
  payload-block:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    typography: "{typography.mono}"
    rounded: "8px"
    padding: "10px 12px"
  error-callout:
    backgroundColor: "{colors.destructive-soft}"
    textColor: "{colors.destructive-text}"
    rounded: "{rounded.lg}"
    padding: "14px 16px"
  dialog:
    backgroundColor: "{colors.popover}"
    rounded: "16px"
    padding: "22px 24px"
    width: "480px"
  bottom-sheet:
    backgroundColor: "{colors.popover}"
    rounded: "{rounded.xl}"
    padding: "20px 16px 24px"
  tab-bar-item:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.caption}"
  tab-bar-item-active:
    textColor: "{colors.primary}"
---

# Design System: Hushbook

## Overview

**Creative North Star: "The Quiet Ledger"**

Hushbook writes the month down in one plain sentence, shows four totals on one line, asks only about people, and makes you approve every word that leaves the device. The system is a standard web app on purpose: white cards on a light grey ground, hairline borders, a 240px sidebar, ordinary controls. What makes it Hushbook is not ornament but discipline about colour: one fresh green means "you, here, on this device", one sunflower means "this goes to Gemini", and nothing else gets to borrow either meaning.

Density is moderate and calm. Sentences carry the information first (the lead sentence at 27px), numbers second (a totals strip), charts third (ranked horizontal bars, never a donut). Neutrals are pure greys with R=G=B, so the green and the sunflower are the only temperature on screen. Light is the lead theme; dark is a full peer with its own values, not an inversion.

The world rejects the fintech default: no KPI tile grid, no donut, no gradient hero, no red for spending. It also rejects "AI magic": no sparkles, no glow, no emoji.

**Key Characteristics:**
- Untinted grey neutrals; green for actions, on-device work and money in; sunflower only for what is sent to Gemini.
- Sentence-led screens in Anek Latin; UI in Mukta; JetBrains Mono only for exact payloads and raw statement lines.
- Flat panels with 1px hairline borders and 14px corners; shadows only on menus, popovers and dialogs.
- Ranked horizontal bars with six bright chart hues and a striped "No category yet" bar.
- 240px sidebar on desktop; bottom tab bar and bottom sheets below 700px.

## Colors

A neutral grey world with exactly two meaning-bearing hues, plus six chart hues that live only inside charts.

### Primary
- **Leaf Green** (`primary` / `device` / `money-in`, dark `dark-primary`): every primary action, the active nav item (as a soft tint), focus rings, links, progress fills, checkboxes, money coming in, and anything that happens on this device (chips, receipt rows, the "Left over" cell). One hue, three roles, because they mean the same thing to the user: "this is yours and it stays here".
- **Leaf Mist** (`device-soft`) with **Deep Leaf** (`device-foreground`): the soft pairing for on-device chips, the selected table row, the suggested answer, the "Left over" totals cell, empty-state and step-number discs, and banners.

### Secondary
- **Sunflower** (`cloud`, on `on-cloud` text): solid fill on exactly one control, the confirm button of an approval step ("Send question", then the step 2 confirm for totals). Nowhere else.
- **Sunflower Wash** (`cloud-soft`) with **Sunflower Ink** (`cloud-foreground`) and **Sunflower Edge** (`cloud-border`): the Gemini chip, the approval step pill, the Gemini avatar in Ask, cloud icons in receipts and headings, the 1.5px border of the approval card, and the 1px inset hairline on payload blocks. In dark mode `dark-cloud-soft` is a neutral grey (#1f1f1f), so the edge and ink carry the meaning.
- **Sunflower Underline** (`cloud-underline`): the 2px underline of the sent-string marker. Used for nothing else.

### Tertiary
- **Saved Blue** (`money-saved`): amounts moved into savings ("Into savings"). Not used for UI chrome.
- **Chart hues** (`chart-1` to `chart-6`, `chart-other`, `chart-track`): category dots, bar fills and category icons only. `chart-1` is Leaf Green; `chart-2` is a gold close to Sunflower, which is acceptable only because it never appears outside a chart mark. `chart-other` (grey) is the "Other" series and the stripe of the "No category yet" bar.

### Neutral
- **Paper Grey** (`background`): the page ground; also the footer band of the approval card and table header rows.
- **Card White** (`card`, `popover`, `sidebar`): panels, the totals strip, inputs, outline buttons, the sidebar and the phone tab bar.
- **Ink** (`foreground`, also `money-out`): text and money going out. Spending is ink.
- **Pencil Grey** (`muted-foreground`, `sidebar-muted`): secondary text, labels, inactive nav and tabs, placeholder text.
- **Shelf Grey** (`secondary`, `muted`, `accent`): the user's chat bubble, payload and raw-line blocks, hint boxes, the segmented control well, row hover.
- **Hairline** (`border`): every panel border, row divider and the totals strip's cell dividers.
- **Field Edge** (`input`): borders of text inputs, selects, the composer and the dashed drop zone. Darker than `border` so fields read as fields (3:1).

### Destructive
- **Delete Red** (`destructive`, `destructive-soft`, `destructive-text`): only for deleting data and for error callouts (a failed send, a wrong PDF password). The outline danger button uses `destructive-text` on card with a `destructive` border; the solid one is reserved for the final "Delete everything" confirm.

### Named Rules
**The Sunflower Rule.** Sunflower means "goes to Gemini" and nothing else. Its solid fill appears on one control only: the confirm button of an approval step. Labels, counts, decoration, highlights and warnings never use it.

**The Ink Rule.** Money out is ink (`money-out`), never red. Red is for deleting data and for errors.

**The Pure Grey Rule.** Every neutral has R=G=B. No warm or cool tinting, in either theme.

**The Chart Fence Rule.** Chart hues stay inside chart marks (dots, bars, category icons). They never become button, chip or text colours.

## Typography

**Display Font:** Anek Latin (with Mukta, system-ui)
**Body Font:** Mukta (with system-ui, -apple-system, Segoe UI)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, Cascadia Mono)

**Character:** Anek Latin is narrow-ish, friendly and confident with numbers, so it carries every sentence that tells you something and every figure. Mukta is plain and highly legible at small sizes for controls and body copy, and both cover Indian English naturally. Mono is a signal, not a style: it marks the literal text being sent or the literal bank line.

Loaded weights: Anek Latin 500/600/700, Mukta 400/500/600/700, JetBrains Mono 400/500.

### Hierarchy
- **Display** (Anek 600, 44px, 1.12, -0.015em; 31px on phone): the Home headline only. Max 22ch, balanced wrap.
- **Lead** (Anek 500, 27px, 1.35; 21px on phone): the one-sentence summary at the top of Overview and the Privacy hero. Max 34ch (44ch on Privacy). Figures inside it are `<b>` at 700 with tabular numbers.
- **Headline** (Anek 600, 28px, 1.2; 21px on phone): page titles in the top bar (month name, "Payments to people", "Ask"), the Ask empty title.
- **Figure** (Anek 600, 26px, 1.2, tabular; 21px on phone): totals-strip values. The entry detail amount is 30px.
- **Title Large** (Anek 600, 22px, 1.25): section headings on Add statement and Home cards, dialog titles; 24px for empty states, the People question and the Home pitch heading.
- **Title** (Anek 600, 19px, 1.3): panel headings ("Where it went", "Every month", "Sent to Gemini"), the payee name.
- **Body** (Mukta 400, 16px, 1.5): default. Bot answers in Ask are 16–17px at 1.55. Explanatory paragraphs cap at 46–62ch.
- **Body Small** (Mukta, 14–15px): rows, lists, bar labels, table cells (15px), secondary meta (14px).
- **Label** (Mukta 600, 15px, 1): buttons (14px on small buttons), chips (14px; 13px on phone), segmented buttons (14px).
- **Caption** (Mukta, 13px): hints, table headers, day separators, tab-bar labels (12px, the floor; badges 11px).
- **Mono** (JetBrains Mono 400, 13px, 1.55; raw statement lines 12.5px): payload blocks and raw lines only.
- **Wordmark** (Anek 600, 23px, -0.01em): "hush" in `primary`, "book" in `foreground`, same weight.

### Named Rules
**The Sentence First Rule.** Every data screen opens with words in Anek Latin before it shows a chart. Numbers in sentences are bold and tabular.

**The Mono Means Literal Rule.** JetBrains Mono appears only for an exact string that is about to be or was sent to Gemini, or a raw statement line as the bank wrote it. Never for decoration, codes or labels.

**The Tabular Rule.** Every amount uses tabular numbers, no wrapping, Indian digit grouping (₹1,24,580).

No uppercase labels and no tracked-out small caps anywhere; letter-spacing is used only on the display headline and the wordmark.

## Layout

- **Desktop shell:** a two-column grid, 240px sidebar plus fluid main. Sidebar (white, 1px right hairline, padding 22px 14px): brand tile and wordmark, six nav items, then at the foot the System/Light/Dark segmented switch and the Add statement button.
- **Main page:** padding 26px 40px 40px; vertical gap 22px between blocks. Top bar: page title with month switcher on the left, the AI state chip and actions on the right.
- **Overview composition:** lead sentence, totals strip (four equal cells: In, Out, Into savings, Left over), the people row ("Choose categories"), then two columns at 1.2fr / 1fr: ranked bars on the left, a stack of panels ("Every month", "Sent to Gemini") on the right.
- **Two-column work screens:** main column plus a fixed side panel (People 300px, Entries 320px, Categories 340px), gap 22px. Ask's thread and composer cap at 760–800px and centre.
- **Home:** max width 1280px, padding 28px 56px 32px, gap 32px; a 1.35fr / 1fr grid for the drop zone and AI card; three-step "how it works" row.
- **Rhythm:** 22px between blocks, 12–16px inside groups, 8px between controls, 2–4px between a label and its value. Rows are separated by hairlines, not gaps.
- **Phone (below 700px, the app root is a container `app`; in src use container queries on the root layout or the `md:` breakpoint):** sidebar hidden; a sticky bottom tab bar with five tabs (Overview, People, Entries, Ask, More), 22px icons, 12px labels, count badge on People. Page padding 16px 16px 20px, gaps 16px. Totals become a 2 by 2 grid. All multi-column grids collapse to one column; bar rows stack the bar under the label. Tables become two-line lists. Primary and footer buttons go full width. Dialogs become bottom sheets (18px top corners, flush to the bottom). The theme switch lives in More.

## Elevation & Depth

Flat by construction. Panels, cards, the totals strip and the approval card sit on the grey ground with a 1px hairline and no shadow; hierarchy comes from the white-on-grey step and from tinted fills (Leaf Mist, Sunflower Wash). Shadow is reserved for things that float above the page.

### Shadow Vocabulary
- **Pop** (`--shadow-pop`, light `0 8px 24px rgba(16,16,20,.12), 0 2px 6px rgba(16,16,20,.08)`; dark `0 8px 24px rgba(0,0,0,.5), 0 2px 6px rgba(0,0,0,.4)`): menus, popovers and dialogs only.
- **Seated** (`0 1px 2px rgba(0,0,0,.08)`): the selected button inside a segmented control, so it reads as raised from its well.
- **Inset hairline** (`inset 0 0 0 1px`): used as a border, not depth: the Sunflower Edge on cloud chips, the step pill, the Gemini avatar and payload blocks.
- **Scrim** (`rgba(10,10,12,.5)`): behind dialogs and sheets.

### Named Rules
**The Flat Panel Rule.** Nothing that sits in the page flow gets a shadow. If it does not float, it gets a hairline.

## Shapes

Gently rounded, standard-web geometry. Controls (buttons, inputs, selects, icon buttons, nav items) use 10px; panels, the totals strip, callouts and the approval card use 14px; the drop zone, dialogs, the Home pitch block and chat bubbles use 16px; phone sheets use 18px top corners. Chips, suggestion chips, toggles, count badges and the approval step pill are full pills. Small inner pieces use 6–8px (bar tracks 6px, payload blocks and list rows 8px). Avatars, status dots, step numbers and empty-state icons are circles. The composer and answer options use 12px.

Borders are always 1px hairlines, except the approval card (1.5px Sunflower Edge) and the drop zone (2px dashed Field Edge). Chat bubbles cut one corner to 4px on the speaker's side (bottom-right for you, top-left for Gemini).

The logo is the Leaf book: two leaves opening like a book's pages with a stem for the spine, drawn as SVG paths. On the app tile it is white on a Leaf Green rounded square (32px tile at 9px radius in the sidebar; app icon at 14/64 radius, plus a maskable variant). Standalone marks exist for light (green) and dark (`hushbook-mark-dark.svg`). Assets: `docs/design/assets/`.

## Components

Build with shadcn/ui and Tailwind v4 utilities against the tokens; class names in `docs/design/components.css` are reference only. Icons are lucide, 18px at stroke 2 (16px inside chips and small headings, 22px in the tab bar).

### Buttons
- **Shape:** 10px corners, 42px tall (36px small), Mukta 600 15px, icon gap 8px.
- **Primary:** Leaf Green fill, white text. The default action on every screen; one per view region.
- **Cloud (approval confirm):** Sunflower fill, `on-cloud` text. Only the confirm button of an approval step.
- **Outline:** card fill, ink text, 1px hairline. Secondary actions ("Try sample data", "Cancel").
- **Danger:** card fill, `destructive-text`, 1px `destructive` border; **Danger solid** (`destructive` fill) only for the final delete confirm.
- **Icon button:** 36px square (34px on phone), 10px corners, hairline, card fill. Theme toggle on Home is 40px.
- **States:** hover changes background or border colour over 150ms ease-out (only when reduced motion is not requested); focus-visible is a 2px `ring` outline at 2px offset; disabled is 45% opacity.

### Chips
- **AI state chip (device):** 32px pill, Leaf Mist fill, Deep Leaf text, 16px icon ("On-device AI ready", "On this device", "Stays on this device").
- **Gemini chip (cloud):** Sunflower Wash fill, Sunflower Ink text, 1px inset Sunflower Edge ("Gemini, cloud").
- **Suggestion chip (Ask):** 36px pill, card fill, hairline; hover turns the border Leaf Green. Scrolls horizontally on phone.
- **Toggle chip (Entries filters):** 36px pill, hairline, green icon.
- **Count badge:** green pill, 12px 600 white text, on the People nav item and tab.

### Cards / Containers
- **Panel:** card fill, 1px hairline, 14px corners, padding 18px 20px (16px on phone), heading in Title (19px Anek). No shadow.
- **Totals strip:** one bordered 14px container split into four cells by vertical hairlines; label 14px Pencil Grey above a 26px Anek figure. The last cell, "Left over", is filled Leaf Mist with Deep Leaf text. Phone: 2 by 2.
- **People row (to-do):** a bordered 14px row with a 38px Leaf Mist icon disc, one sentence, and a primary button at the end ("Choose categories"); the button goes full width on phone.
- **Banner:** Leaf Mist fill, 14px corners, no border, icon in Deep Leaf.
- **Empty state:** bordered 14px panel, centred, 52px Leaf Mist icon disc, 24px Anek title, muted text at 46ch, centred buttons (stacked full width on phone).
- **Error callout:** `destructive-soft` fill, `destructive-text`, 14px corners, icon left, action below.

### Inputs / Fields
- **Text field:** 40px, 10px corners, 1px Field Edge, card fill, Mukta 15px; label above in Mukta 600 14px.
- **Select:** 36px, Field Edge border, chevron in Pencil Grey; an unset select has a dashed border and muted text.
- **Search:** 38px with a leading 16px icon, 220–360px wide (full width on phone).
- **Composer (Ask):** card fill, Field Edge border, 12px corners, borderless 16px input with a primary send button inside; disabled state is a muted fill with a hairline.
- **Segmented control:** muted well, 3px padding, 11px outer / 8px inner corners; the selected segment is card fill, ink text, Seated shadow. Used for the theme switch and short option sets.
- **Checkbox:** native, 18px, `accent-color` Leaf Green.
- **Drop zone:** 2px dashed Field Edge, 16px corners, card fill, 28px padding.
- **Focus:** 2px `ring` outline, 1–2px offset, on every interactive element.

### Navigation
- **Sidebar item:** 10px corners, padding 10px 12px, Mukta 500 15px, 18px icon, Pencil Grey. Hover: `accent` fill, ink text. Active: Leaf Mist fill, Deep Leaf text, weight 600. Six items: Overview, People, Entries, Ask, Categories, Privacy. People carries the count badge.
- **Brand:** 32px Leaf Green tile with the white Leaf book, then the two-tone wordmark.
- **Phone tab bar:** card fill, top hairline, sticky at the bottom; inactive Pencil Grey, active Leaf Green at 600. More holds Categories, Privacy, theme and the brand line.

### Ranked Bars (category chart)
Each row is a grid of label (172px: colour dot plus name), a 12px rounded track on `chart-track`, and a right-aligned 600 amount (78px). Bars are sorted by amount, longest first. The unassigned row is labelled "No category yet" in Pencil Grey with a diagonal grey stripe fill and a hollow dot, and links to "Add category". On phone the bar drops under the label at 10px.

### Approval Card (signature)
The two-step consent surface in Ask, and the pattern for every Privacy Preview. A card with a 1.5px Sunflower Edge border and 14px corners. Header: Title Large heading plus a step pill ("Step 1 of 2") in Sunflower Wash with an inset edge. Body: two columns, "Will be sent" (Sunflower Ink heading, checkable items, each exact string carrying the sent-string marker, with a "See exactly what will be sent" disclosure (with its byte count) that opens a payload block) and "Stays on this device" (a muted 10px box with green check icons). Footer: a `background` band above a hairline holding a one-line note of what comes next and the buttons: outline "Don't send" and the Sunflower confirm. Phone: one column, full-width buttons.

### Sent-String Marker (signature)
`<mark>` with no background, ink text, italic, weight 600 (500 inside the Privacy lead), and a 2px `cloud-underline` underline at 4px offset with skip-ink off. It wraps only the exact strings that are about to be, or were, sent to Gemini: the quoted question and each aggregate line ("Cab & auto, November 2026: ₹3,640"). Never labels, counts, headings or emphasis.

### Payload Block
`<pre>` in JetBrains Mono 13px/1.55 on `muted`, 8px corners, padding 10px 12px, wrapping anywhere, with a 1px inset Sunflower Edge hairline. It shows the literal JSON or text sent. A raw statement line uses the same block at 12.5px without the sunflower hairline, because it never leaves the device.

### Chat (Ask)
Your messages: right-aligned `secondary` bubble, 16px corners with the bottom-right at 4px, max 72% (86% on phone). Gemini's: card bubble with hairline, top-left corner 4px, beside a 30px Sunflower Wash avatar; the answer's figures are bold and tabular. A "Sent to Gemini" disclosure line sits under each sent question. Day separators are 13px Pencil Grey text between hairlines.

### Question Card (People)
A panel (padding 22px 24px, max 680px) with a 44px initial avatar, the payee in 19px Anek, a facts sentence at 17px, the payments as hairline rows, a muted hint box, the question in 24px Anek, and answer options in a 3-column grid (2 on phone): 48px tall, 12px corners, hairline, a short label plus a smaller hint, and a keyboard shortcut in a mono `kbd`. The suggested answer is outlined Leaf Green on Leaf Mist. A progress bar (8px) sits above the card.

### Privacy Receipt row
A three-column row (22px icon, body, amount or count) separated by hairlines and grouped under day headings. Cloud events take a Sunflower Ink icon and a collapsible payload block; on-device events take a Deep Leaf icon.

### Dialogs and Sheets
Popover fill, 16px corners, padding 22px 24px, max 480px, centred over the scrim with the Pop shadow. Below 700px it becomes a bottom sheet: full width, 18px top corners, padding 20px 16px 24px, buttons sharing the row equally. Destructive confirmations carry a `destructive-soft` warning strip inside.

## Do's and Don'ts

### Do:
- **Do** paste `docs/design/hushbook-tokens.css` into `src/index.css` and use the token utilities (`bg-card`, `text-money-in`, `bg-cloud-soft`, `border-cloud-border`); never hard-code a hex in a component.
- **Do** open every data screen with a sentence in Anek Latin, with figures bold and tabular.
- **Do** keep Sunflower for what goes to Gemini: solid only on the approval confirm button, wash and edge on Gemini chips, pills, avatars and payload hairlines.
- **Do** put the sent-string marker (italic, 2px `cloud-underline` underline) on every exact string sent to Gemini, and only there.
- **Do** show money out in ink, money in in Leaf Green, savings in Saved Blue.
- **Do** use 1px hairlines and 14px corners for panels, 10px for controls, pills for chips.
- **Do** say where data is in the copy next to the control: "On this device", "Sent to Gemini", "Stays on this device".
- **Do** switch to the bottom tab bar, single columns, full-width buttons and bottom sheets below 700px.
- **Do** keep visible 2px focus rings, a 12px text floor, and transitions only under `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** use red for spending; red is only for deleting data and errors.
- **Don't** fill anything else with Sunflower, or use it for warnings, highlights, badges or labels.
- **Don't** let chart hues leave the chart (no gold or coral buttons, chips or text).
- **Don't** tint the neutrals; every grey is R=G=B.
- **Don't** add shadows to panels, cards or the totals strip; shadow is for menus, popovers and dialogs.
- **Don't** build a KPI tile grid or a donut for the month; use the totals strip and ranked bars.
- **Don't** use JetBrains Mono for anything but exact payloads and raw statement lines.
- **Don't** add uppercase eyebrows, kickers, sparkles, glows, gradients or emoji.
- **Don't** write "sort" for categorizing, "upload" or "import" for opening a file, or anything that reads as financial advice; it is "spending insights".
