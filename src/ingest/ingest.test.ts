// Imports both synthetic sample files and checks every row against the answer key:
// same dates, amounts, directions, balances and narrations from the PDF and the CSV layouts.
import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import truth from '../../scripts/out/sample-truth.json'
import { pdfItemsToRows, type PdfItem } from './pdfLayout'
import { dedupeKey, parseAmount, parseDate, tableToTxns } from './table'

type T = { date: string; amount: number; direction: string; balance: number; pdf: { narration: string }; csv: { narration: string } }
const expected = (truth as unknown as { transactions: T[] }).transactions

async function pdfItems(path: string): Promise<PdfItem[][]> {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise
  const pages: PdfItem[][] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent()
    pages.push(c.items.flatMap((it) => ('str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [])))
  }
  return pages
}

function compare(txns: ReturnType<typeof tableToTxns>['txns'], layout: 'pdf' | 'csv') {
  expect(txns.length).toBe(expected.length)
  const bad = txns.flatMap((t, i) => {
    const e = expected[i]
    const ok = t.date === e.date && t.amount === e.amount && t.direction === e.direction && t.balance === e.balance && t.narration === e[layout].narration
    return ok ? [] : [`#${i}: got ${JSON.stringify(t)} want ${JSON.stringify({ ...e, pdf: undefined, csv: undefined, narration: e[layout].narration })}`]
  })
  expect(bad.slice(0, 5)).toEqual([])
}

describe('statement import', () => {
  it('reads the HDFC-style CSV', () => {
    const rows = Papa.parse<string[]>(readFileSync('scripts/out/sample-hdfc-style.csv', 'utf8'), { skipEmptyLines: 'greedy' }).data
    compare(tableToTxns(rows).txns, 'csv')
  })

  it('reads the IOB-style PDF (wrapped narrations, repeated headers)', async () => {
    const rows = pdfItemsToRows(await pdfItems('scripts/out/sample-iob-style.pdf'))
    compare(tableToTxns(rows).txns, 'pdf')
  }, 30000)

  it('gives every row a unique dedupe key', () => {
    const rows = Papa.parse<string[]>(readFileSync('scripts/out/sample-hdfc-style.csv', 'utf8'), { skipEmptyLines: 'greedy' }).data
    const keys = tableToTxns(rows).txns.map(dedupeKey)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('parses Indian amounts and dates', () => {
    expect(parseAmount('1,00,636.50')).toEqual({ value: 100636.5, dc: null })
    expect(parseAmount('₹ 1,234.00 Dr')).toEqual({ value: 1234, dc: 'debit' })
    expect(parseAmount('500.00(Cr)')).toEqual({ value: 500, dc: 'credit' })
    expect(parseAmount('-')).toBeNull()
    expect(parseDate('01-Aug-2026')).toBe('2026-08-01')
    expect(parseDate('01/08/26')).toBe('2026-08-01')
    expect(parseDate('5 Sep 2026')).toBe('2026-09-05')
    expect(parseDate('2026-10-31')).toBe('2026-10-31')
  })
})
