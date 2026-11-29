# scripts

## generate-sample.ts

Builds a synthetic 3-month statement (Aug–Oct 2026) for an invented account holder.
No dependencies, no network, no AI. Same output on every run (seeded).

```powershell
npx tsx scripts/generate-sample.ts
```

On Node 24 this also works without downloading anything: `node scripts/generate-sample.ts`.

| Output (`scripts/out/`) | Contents |
|---|---|
| `sample-iob-style.pdf` | Text PDF: `Date, Particulars, Chq/Ref No, Debit, Credit, Balance`; dates `dd-Mon-yyyy`; Indian digit grouping; narrations wrap **mid-token** at 35 characters; header and table header repeat |
| `sample-hdfc-style.csv` | `Date, Narration, Chq./Ref.No., Value Dt, Withdrawal Amt., Deposit Amt., Closing Balance`; dates `dd/mm/yy`; hyphen narrations |
| `sample-truth.json` | Per transaction: date, amount, direction, balance, suggested category and type, tags, and the expected parse for **both** files |

Both files hold the **same ledger** in two layouts, so an importer should produce identical
dates, amounts, directions and balances from either.

The ledger has 307 rows. 31 of them go to 14 invented **local shops** (tag `local_shop`, list
`LOCAL_SHOPS`) that the app's merchant list and shop keywords don't cover, so they come out with status
`ai` and give the on-device AI step something to categorize.

Notes for the parser:
- PDF wrapped lines of one narration must be joined **without** adding a space.
- `sample-iob-style.pdf` predates the real IOB layout; `bank-iob.pdf` (below) follows it. The bank
  name in the sample is deliberately fictional.
- For `NACH`, `ATM` and `POS` rows the CSV ref column may hold a number that the narration does not.
- `payeeKind` in the truth file is the ideal answer; `unknown` instead of `person` is acceptable.
- Refund and reversal rows share the `ref` of the original debit, so a dedupe key must include direction.
- To bundle as "Try a sample statement", copy the files into the app's `public/` folder.

## generate-bank-pdfs.ts and check-bank-pdfs.ts

```powershell
npx tsx scripts/generate-bank-pdfs.ts
```

```powershell
npx tsx scripts/check-bank-pdfs.ts
```

The first writes `out/bank-<layout>.pdf` for 14 layouts plus `out/bank-truth.json`, from the same
307-row ledger (run `generate-sample.ts` first if the ledger changes). `bank-hdfc-locked.pdf` has the
password `demo1234`. The second runs the app's importer on each one and prints rows read, values and
narrations matched, and the first wrong row per bank; pass bank ids to limit it. It exits 1 while any
layout fails.

Each layout is labelled `measured`, `reported` or `guess` (see `docs/research/bank-formats.md` §7);
a pass on a `reported` or `guess` layout says little about the real bank. The PDFs use a fixed-width
font, carry no bank branding, and do not reproduce page rotation, cover pages or proportional fonts.
