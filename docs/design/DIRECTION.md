# Direction contract: Leaf (v2)

Scope: the Hushbook app, all eight screens (Home, Add statement, People, Overview, Entries, Ask, Categories, Privacy), desktop and phone (PWA), light and dark. Mode: Operate. First review batch: Overview and Ask.

Logo: Leaf book (chosen 2026-11-29): two leaves opening like a book's pages, with a stem for the spine. Assets in docs/design/assets/ (hushbook-mark.svg, hushbook-mark-dark.svg, hushbook-app-icon.svg, hushbook-app-icon-maskable.svg).

## Direction contract

THESIS: Hushbook writes the month down in one plain sentence and asks only about people; it refuses the fintech default of KPI tiles, a donut and a card grid.

OWN-WORLD: Leaf. Untinted neutral greys, one fresh green (#11803f light, #4ccf7f dark) for actions, on-device work and money in; sunflower (#f7b500 / #ffc83d) reserved for anything that leaves the device; six bright chart hues. Anek Latin for sentences, headings and numbers, Mukta for UI, JetBrains Mono only for payloads. Standard web controls, 10–14px radii, hairline borders, no shadows on panels.

STORY: The visitor reads one sentence and knows the month, sees four totals on one line, is told which people need an answer, and approves every word that leaves the device before it goes.

FIRST VIEWPORT: White sidebar (Leaf book tile, two-tone wordmark, six nav items, System/Light/Dark switch, Add statement button) on the left. Main: month switcher and AI state chip on top, the lead sentence at 27px, the totals strip (In, Out, Into savings, Left over), the people row with "Choose categories", then "Where it went" ranked bars beside "Every month" and "Sent to Gemini".

FORM: seed: none (pinned). Owner's words: "i like leaf" (themes page) and "Sentence + ranked bars" (dashboard layout round, 2026-11-28, answered by the owner in the Design session).

SIGNATURE MOVE: the sunflower marker (italic text with a sunflower underline, no fill). Only the exact strings that are about to be, or were, sent to Gemini carry it; labels and counts never do: Ask's two approval steps, the Privacy Preview and the Privacy Receipt (quoted questions; payload blocks get a sunflower hairline).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

The same contract lives in `.impeccable/surfaces/docs-design-screens-v2-html.md`, which Impeccable reads.

History: v1 (teal, "too AI generated") and Paper notebook (rejected 2026-11-28, "brownish sidebar and mismatched colours") were replaced by Leaf, which the owner picked from `themes.html` on 2026-11-28. Logo starting idea from the owner: money shaped like a leaf.
