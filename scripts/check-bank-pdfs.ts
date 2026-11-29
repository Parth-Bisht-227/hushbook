/**
 * Runs the app's PDF importer on every synthetic bank PDF and compares with the ground truth.
 *   npx tsx scripts/check-bank-pdfs.ts            summary table + first wrong row per bank
 *   npx tsx scripts/check-bank-pdfs.ts sbi axis   only those banks
 * Exit code 1 if any bank fails.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pdfItemsToRows, type PdfItem } from '../src/ingest/pdfLayout'
import { tableToTxns } from '../src/ingest/table'

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'out')
const truth = JSON.parse(readFileSync(join(outDir, 'bank-truth.json'), 'utf8'))
const only = process.argv.slice(2)
const squash = (s: string) => s.replace(/\s+/g, '')

async function items(file: string, password?: string): Promise<PdfItem[][]> {
  const task = getDocument({ data: new Uint8Array(readFileSync(file)), password, verbosity: 0 })
  const doc = await task.promise
  const pages: PdfItem[][] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent()
    pages.push(c.items.flatMap((it) => ('str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [])))
  }
  await task.destroy()
  return pages
}

let failed = 0
const table: Record<string, string | number>[] = []
const details: string[] = []
for (const [id, bank] of Object.entries<any>(truth.banks)) {
  if (only.length && !only.includes(id)) continue
  const expected: any[] = bank.transactions
  const line: Record<string, string | number> = { bank: id, evidence: bank.evidence, expected: expected.length, read: 0, 'values ok': 0, 'narration ok': 0, result: 'FAIL' }
  table.push(line)
  try {
    const { txns } = tableToTxns(pdfItemsToRows(await items(join(outDir, bank.file), bank.password ?? undefined)))
    line.read = txns.length
    // match on date + amount + direction + balance, which is unique per row
    const key = (t: any) => `${t.date}|${t.amount.toFixed(2)}|${t.direction}|${t.balance?.toFixed(2)}`
    const got = new Map(txns.map((t) => [key(t), t]))
    let first = ''
    for (const [i, e] of expected.entries()) {
      const g = got.get(key(e))
      if (g) line['values ok'] = Number(line['values ok']) + 1
      const textOk = !!g && squash(g.narration) === squash(e.narration)
      if (textOk) line['narration ok'] = Number(line['narration ok']) + 1
      if (!textOk && !first) {
        const near = g ?? txns.find((t) => t.date === e.date && Math.abs(t.amount - e.amount) < 0.01) ?? txns[i]
        const show = (t: any) => (t ? `${t.date} ${t.direction} ${t.amount} bal ${t.balance} "${t.narration}"` : 'nothing')
        first = `${id}: first wrong row #${i}\n  want ${show(e)}\n  got  ${show(near)}`
      }
    }
    const pass = txns.length === expected.length && line['narration ok'] === expected.length
    line.result = pass ? 'pass' : 'FAIL'
    if (!pass) details.push(first || `${id}: ${txns.length - expected.length} extra row(s)`)
  } catch (e) {
    details.push(`${id}: ${(e as Error).message}`)
  }
  if (line.result !== 'pass') failed++
}
console.table(table)
console.log(details.join('\n'))
process.exit(failed ? 1 : 0)
