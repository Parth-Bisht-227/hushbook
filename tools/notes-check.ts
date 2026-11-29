// Local check: how each narration of a statement splits into name / bank / note (prints parse fields).
//   npx tsx tools/notes-check.ts "private/statement.pdf"
import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pdfItemsToRows, type PdfItem } from '../src/ingest/pdfLayout'
import { tableToTxns } from '../src/ingest/table'
import { parseNarration } from '../src/parse/narration'

const task = getDocument({ data: new Uint8Array(readFileSync(process.argv[2])), verbosity: 0 })
const doc = await task.promise
const pages: PdfItem[][] = []
for (let n = 1; n <= doc.numPages; n++) {
  const c = await (await doc.getPage(n)).getTextContent()
  pages.push(c.items.flatMap((it) => ('str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [])))
}
for (const t of tableToTxns(pdfItemsToRows(pages)).txns) {
  const p = parseNarration(t.narration, t.direction)
  console.log(JSON.stringify({ name: p.counterpartyName, bank: p.bankCode, note: p.note }), ' <- ', t.narration.replace(/\d{6,}/g, '#'))
}
await task.destroy()
