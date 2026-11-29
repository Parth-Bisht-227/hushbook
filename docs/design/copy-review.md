# Hushbook copy review (v2 screens)

Proposed wording for the Leaf screens. Nothing here is applied yet. Reply with "go with the recommendations", or name the lines you want changed.

## Round 2: final recommendations (owner feedback, 2026-11-28)

These override the tables below where they differ.

- **Home headline (final, 2026-11-29):** **Your spending is your business. / Not ours.** Two lines. It replaced "Know where your money went. No one else needs to."
- **Brand line (final):** **Money talk, kept hush.** It sits under the Home headline and on the phone More tab, and is short enough for the app title, install prompt, Devpost tagline and README. "The expense tracker that never sells you out." is retired from the app and kept as a line for Devpost or the demo voiceover.

Status: round 2 is applied to `screens-v2.html` (2026-11-28). One more change: the answers on People are now a short label plus a smaller hint, so they fit on phones. They are Friends (splitting, lending) · Family · Rent · A service (maid, tutor, repairs) · Self transfer (to my other account) · Something else (choose a category).
- **Line under the Home buttons:** removed. The subline already says the statement stays on the device. The "Stays on this device" chip stays on the Add statement page, where the file is actually being read.
- **Done text on Add statement:** "189 got a category on their own. 25 payments to 12 people need one from you." The "first 4 cover 80%" part is dropped.
- **"Sort" becomes "category" everywhere.** "Sort" sounds like ordering a list, and what we actually do is give each payment a category:

| Where | Round 1 | Round 2 |
|---|---|---|
| Nav item | To sort | **People** (badge 9) |
| Page title | (none) | Payments to people |
| Overview row | Payments to 9 people need sorting… · Sort them | Payments to 9 people need a category. ₹4,300 of November has none yet. · Choose categories |
| Overview bar | Not sorted yet | No category yet |
| Overview and Entries link | Sort this | Add category |
| Entries filter | Needs sorting · 3 | Needs a category · 3 |
| Done button | Sort payments to people | Go to payments to people |
| Home step 2 | Sort payments to people · …sorts the rest the same way | Categorize payments to people · Pick what payments to someone were for, and Hushbook files the rest the same way. |
| Question footer | Your choice sorts all 5 payments… | Your choice applies to all 5 payments to Rohan, and future ones too. |
| Progress steps | Sorted 168 with rules… | Categorized 168 using rules and the shop list |

- **Theme switch (new):**
  - Sidebar footer: System, Light, Dark.
  - Phone: inside More.
  - Home: an icon button in the top bar.
  - It follows the system setting until the user picks one.

## Rules the rewrite follows

1. **"Open", never "upload" or "import".** The statement file is opened in the browser, much like opening a photo. It is never sent to a server.
2. **"Sent" only ever means sent to Gemini**, and every send is approved first. Never claim that "nothing" is sent.
3. **Ask what payments were for, not who a person is.** The goal is the right category, not the relationship.
4. **One idea per sentence.** Cut words that don't change the meaning.

## 1. Taglines (pick one of each)

**Home headline**, the first thing a new visitor reads:

| | Option |
|---|---|
| A (recommended) | **See where every rupee went. Your statement stays on your device.** |
| B | Your bank statement, sorted, without it leaving your phone or laptop. |
| C | Know where your money went, without giving your data away. |
| Current | Find out where your money went. Your statement never leaves this device. |

**Brand line**, the short line beside the name in the app title, install prompt, Devpost and README:

| | Option |
|---|---|
| 1 (recommended) | **Your spending, sorted. Your data stays with you.** |
| 2 | Private by construction. |
| 3 | The expense tracker that keeps your statement to itself. |

## 2. Home

| Where | Current | Proposed |
|---|---|---|
| Under the headline | Hushbook reads your bank statement in this browser, sorts every payment, and only asks you about the people you paid. No account, no bank login, no upload. | Hushbook opens your bank statement right here in your browser, sorts every payment, and only asks about payments to people. No account and no bank login. Your statement is never sent to a server, and nothing goes to the cloud unless you approve it. |
| Top-right link | Already used Hushbook? Restore a backup | Have a backup file? Restore it |
| Drop zone heading | Add your bank statement | Open your bank statement |
| Drop zone text | A PDF, CSV or Excel file from your bank's app or net banking. Drop it here, or choose it. | Download it from your bank's app or net banking (PDF, CSV or Excel), then drop it here. |
| Buttons | Choose a file · Try a sample statement | Open statement · Try sample data |
| Line under the buttons | 0 bytes leave this device while it's read | Opened on this device. Nothing is sent. |
| AI card text | Chrome can run Gemini Nano on this laptop, so even unclear payments are read without leaving it. It's a one-time download and works offline after. | Chrome can run Google's Gemini Nano on this laptop, so Hushbook understands unclear payments without sending them anywhere. It's a one-time download, then works offline. |
| Step 1 | Import · Your statement becomes a sorted list of payments, on this device. | Open your statement · Hushbook turns it into a sorted list of payments, on this device. |
| Step 2 | Answer a few questions · "Who is Rohan Mehta to you?" One answer sorts every payment to that person. | Sort payments to people · Say what payments to someone were for, and Hushbook sorts the rest the same way. |
| Step 3 | Ask · "Did I spend more on cabs this month?" You approve what Gemini sees before it's sent. | Ask about your money · You see and approve exactly what Gemini gets, before it's sent. |

## 3. Adding a statement (now called "Import")

| Where | Current | Proposed |
|---|---|---|
| Sidebar button, page title | Import statement | Add statement |
| Chip on the page | 0 bytes uploaded | Stays on this device |
| Column check | …Fix any column that's wrong; Hushbook remembers it for this bank. | …If a column is wrong, change it. Hushbook remembers this layout for your bank. |
| Button | Import 214 rows | Add 214 payments |
| Progress title | Sorting 214 entries on this device | Sorting 214 payments on this device |
| Last progress step | Turning 25 payments to people into questions | Grouping 25 payments to people |
| Done title | 214 entries imported | 214 payments added |
| Done text | 168 were sorted by rules and the shop list, and 21 by on-device AI. 25 payments to 12 people need you: answering the first 4 sorts 80% of that money. | 189 sorted on their own. 25 payments to 12 people need you; the first 4 people cover 80% of that money. |
| Done button | Answer 12 questions | Sort payments to people |

## 4. Payments to people (now called "Questions")

| Where | Current | Proposed |
|---|---|---|
| Nav item, page title | Questions | **To sort** (recommended), or keep Questions |
| Facts | You paid Rohan 5 times, ₹9,800 in all, between 4 Sep and 25 Nov. | You paid Rohan Mehta 5 times, ₹9,800 in all, from 4 Sep to 25 Nov. |
| Notes column | “dinner split” (no label) | Labelled **UPI note**, and shown only when the payment has one (see the reply on notes) |
| Hint | Notes like “dinner split” and “cab”, every few weeks. Maybe a friend? | The UPI notes say “dinner split” and “cab”. Looks like money with friends. |
| Question | Who is Rohan Mehta to you? | **What were these payments for?** |
| Answers | Friend · Family · Rent · Shop or service · My account · Something else | Friends (splitting, lending) · Family · Rent · A service (maid, tutor, repairs) · Moving my own money · Choose a category… |
| Footer | Your answer sorts all 5 payments, and future ones. | Your choice sorts all 5 payments to Rohan, and future ones too. |
| Overview row | 9 quick questions about people you paid. ₹4,300 of November is still unsorted. · Answer questions | Payments to 9 people need sorting. ₹4,300 of November isn't sorted yet. · Sort them |
| Overview and Entries link | Who is this? | Sort this |
| Entries filter | Needs an answer · 3 | Needs sorting · 3 |

## 5. Ask

| Where | Current | Proposed |
|---|---|---|
| Line under the box | You see your question, and any totals Gemini wants, before they're sent. | Nothing is sent until you approve it. |
| Empty chat | Answers come from Gemini in the cloud. Before anything leaves this device you'll see it and approve it: first your question, then any totals Gemini asks for. | Answers come from Gemini in the cloud. You approve what it sees: first your question, then any totals it asks for. |

## 6. Privacy

No changes proposed. The opening sentence, the receipt and the choices already say exactly what was sent.
