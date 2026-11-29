// Runs a statement through the whole local pipeline (read → parse → payee → category) and prints
// what each row became. Local only: for checking a real statement in private/ on your own machine.
//   npx tsx tools/try-statement.ts "private/statement.pdf" [password]
import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pdfItemsToRows, type PdfItem } from '../src/ingest/pdfLayout'
import { tableToTxns } from '../src/ingest/table'
import { parseNarration } from '../src/parse/narration'
import { classifyPayee } from '../src/categorize/payee'
import { categorize } from '../src/categorize/categorize'

const [path, password] = process.argv.slice(2)
const task = getDocument({ data: new Uint8Array(readFileSync(path)), password, verbosity: 0 })
const doc = await task.promise
const pages: PdfItem[][] = []
for (let n = 1; n <= doc.numPages; n++) {
  const c = await (await doc.getPage(n)).getTextContent()
  pages.push(c.items.flatMap((it) => ('str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [])))
}
const { txns, warnings } = tableToTxns(pdfItemsToRows(pages))
const counts: Record<string, number> = {}
for (const t of txns) {
  const p = parseNarration(t.narration, t.direction)
  const payee = classifyPayee(p)
  const r = categorize(p, payee, [])
  counts[r.status] = (counts[r.status] ?? 0) + 1
  const cat = r.status === 'done' ? `${r.categoryId} (${r.source})` : `${r.status}${r.hint ? ` hint=${r.hint}` : ''}`
  console.log(`${t.date} ${t.direction === 'debit' ? '-' : '+'}${t.amount}`.padEnd(22), `${p.channel}/${payee.kind ?? '-'}`.padEnd(16), `${payee.displayName ?? ''}`.padEnd(24), cat, `  | ${t.narration}`)
}
console.log(`\n${txns.length} rows ·`, counts, warnings)
await task.destroy()
