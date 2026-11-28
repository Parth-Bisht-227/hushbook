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

Notes for the parser:
- PDF wrapped lines of one narration must be joined **without** adding a space.
- The "IOB-style" layout is an approximation (public IOB evidence is weak, see
  `docs/research/bank-formats.md`). The bank name in the PDF is deliberately fictional.
- For `NACH`, `ATM` and `POS` rows the CSV ref column may hold a number that the narration does not.
- `payeeKind` in the truth file is the ideal answer; `unknown` instead of `person` is acceptable.
- Refund and reversal rows share the `ref` of the original debit, so a dedupe key must include direction.
- To bundle as "Try a sample statement", copy the files into the app's `public/` folder.

> `.gitignore` has an `out` rule, which also ignores `scripts/out/`. Add `!scripts/out/` to commit the outputs.
