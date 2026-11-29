// Prints the LAYOUT of a statement PDF without its contents, so a parsing problem can be debugged
// without anyone seeing the real data. Every word that isn't a known column-header word is masked:
// letters → a/A, digits → 9 (punctuation and lengths are kept, so dates and amounts keep their shape).
//
//   npx tsx tools/pdf-shape.ts "private/statement.pdf" [password]
//
// Output stays in your terminal. Nothing is sent anywhere.
import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pdfItemsToRows, type PdfItem } from '../src/ingest/pdfLayout'
import { findHeader, matchField } from '../src/ingest/table'

const SAFE = new Set(
  (
    'date txn tran trans transaction value posting dt narration description particulars remarks details ref no number ' +
    'chq cheque instrument id withdrawal withdrawals deposit deposits debit credit dr cr amt amount inr rs balance ' +
    'closing opening running available type sl sr s serial page of statement account summary total brought forward ' +
    'carried b/f c/f mode branch code ifsc ' +
    // UPI-app history words (Paytm / PhonePe / GPay): generic, never personal
    'money sent to received from paid by on via upi ref tag tags note notes bank a/c ac linked self transfer ' +
    'debited credited time details payment successful failed pending order wallet passbook period ' +
    'automatic recurring setup set up for mandate autopay of and at cashback refund added your'
  ).split(' '),
)
const mask = (s: string) =>
  s
    .split(/(\s+)/)
    .map((w) => (SAFE.has(w.toLowerCase().replace(/[^a-z/]/g, '')) ? w : w.replace(/[A-Za-z]/g, (c) => (c === c.toUpperCase() ? 'A' : 'a')).replace(/\d/g, '9')))
    .join('')

const [path, password] = process.argv.slice(2)
const task = getDocument({ data: new Uint8Array(readFileSync(path)), password, verbosity: 0 })
const doc = await task.promise
const pages: PdfItem[][] = []
for (let n = 1; n <= doc.numPages; n++) {
  const content = await (await doc.getPage(n)).getTextContent()
  pages.push(content.items.flatMap((it) => ('str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [])))
}
console.log(`pages: ${pages.length}; text items per page: ${pages.map((p) => p.length).join(', ')}`)

// Page 1 as raw positioned lines (x of each item), first 45 lines
const lines = new Map<number, PdfItem[]>()
for (const it of pages[0]) {
  if (!it.str.trim()) continue
  const key = [...lines.keys()].find((y) => Math.abs(y - it.y) <= 2) ?? it.y
  lines.set(key, [...(lines.get(key) ?? []), it])
}
console.log('\n--- page 1 lines (y: [x] text …), masked ---')
;[...lines.entries()]
  .sort((a, b) => b[0] - a[0])
  .slice(0, 45)
  .forEach(([y, items]) =>
    console.log(`${y.toFixed(0).padStart(4)}: ${items.sort((a, b) => a.x - b.x).map((i) => `[${i.x.toFixed(0)}] ${mask(i.str)}`).join('  ')}`),
  )

const rows = pdfItemsToRows(pages)
const header = findHeader(rows)
console.log('\n--- rows after layout (first 25), masked ---')
rows.slice(0, 25).forEach((r, i) => console.log(`${String(i).padStart(3)}: ${r.map((c) => mask(c)).join(' | ')}`))
console.log('\nheader found:', header ? `row ${header.index} → ${JSON.stringify(header.columns)}` : 'NO')
if (!header) {
  console.log('header-word matches per early row:')
  rows.slice(0, 40).forEach((r, i) => {
    const hits = r.map((c) => matchField(c)).filter(Boolean)
    if (hits.length) console.log(`  row ${i}: ${hits.join(', ')}  ← cells: ${r.map((c) => JSON.stringify(mask(c))).join(', ')}`)
  })
}
await task.destroy()
