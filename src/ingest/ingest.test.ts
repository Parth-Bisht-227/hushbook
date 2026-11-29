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

// Synthetic copy of a real IOB e-statement layout (positions only; all values made up):
// a header split over 4 lines, rows as blocks (date, then amounts a few pt lower, then the value
// date in brackets) and narrations that start left of the "Particulars" header word.
describe('IOB e-statement layout (multi-line header, block rows)', () => {
  const at = (str: string, x: number, y: number, w = str.length * 5): PdfItem => ({ str, x, y, w })
  const page: PdfItem[] = [
    at('Customer Details', 46, 708),
    at('Ref No.', 283, 554.6, 32),
    at('Date(Value', 49.6, 552.3, 46),
    at('Transaction', 333, 552.3, 47),
    at('Particulars', 167.6, 549, 43),
    at('Debit(Rs)', 398, 549, 40),
    at('Credit(Rs)', 455.5, 549, 42),
    at('Balance(Rs)', 507, 549, 50),
    at('Date)', 62.7, 543.6, 22),
    at('/Cheque No', 274.5, 543.5, 48),
    at('Type', 346, 543.6, 21),
    // row 1: one-line narration printed between the date and the value date
    at('01-Nov-26', 45, 525, 38),
    at('UPI/600000000001/DR/ Demo Cafe/SBI/SB', 112, 521, 150),
    at('S10000001', 278, 521, 40),
    at('Transfer', 344, 521, 30),
    at('1,250.00', 408, 521, 29),
    at('-', 496, 521, 3),
    at('48,750.00', 522, 521, 35),
    at('(01-Nov-26)', 45, 516, 44),
    // row 2: narration wraps; the second piece starts with "/" and sits left of the header word
    at('02-Nov-26', 45, 503, 38),
    at('UPI/600000000002/CR/ Asha Demo/sbi', 112, 503, 150),
    at('S10000002', 278, 499, 40),
    at('Transfer', 344, 499, 30),
    at('-', 437, 499, 3),
    at('2,000.00', 463, 499, 29),
    at('50,750.00', 522, 499, 35),
    at('(02-Nov-26)', 45, 494, 44),
    at('/AshaDemo', 112, 494, 40),
    at('Page 1 of 1', 277, 15, 40),
  ]

  it('finds the header and builds one row per transaction', () => {
    const { txns } = tableToTxns(pdfItemsToRows([page]))
    expect(txns).toEqual([
      { date: '2026-11-01', amount: 1250, direction: 'debit', balance: 48750, narration: 'UPI/600000000001/DR/ Demo Cafe/SBI/SB', refColumn: 'S10000001' },
      { date: '2026-11-02', amount: 2000, direction: 'credit', balance: 50750, narration: 'UPI/600000000002/CR/ Asha Demo/sbi/AshaDemo', refColumn: 'S10000002' },
    ])
  })
})
