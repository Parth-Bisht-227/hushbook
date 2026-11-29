import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '@/categorize/categories'
import type { Payee, Txn } from '@/db/db'
import { monthStats, recurring, sentenceFacts, templateSentence } from './month'
import { sanitizeShopName } from '@/ai/sanitize'
import { guessLayout, looksWrong, tableToTxns } from '@/ingest/table'

let id = 0
const txn = (date: string, amount: number, direction: 'debit' | 'credit', categoryId: string | null, payeeKey: string | null = null): Txn => ({
  id: ++id,
  dedupeKey: `k${id}`,
  importId: 1,
  date,
  amount,
  direction,
  balance: null,
  narration: 'synthetic',
  refColumn: null,
  channel: 'UPI',
  ref: null,
  counterpartyName: null,
  vpa: null,
  note: null,
  reversal: false,
  parseConfidence: 'high',
  payeeKey,
  payeeKind: payeeKey ? 'person' : null,
  categoryId,
  status: categoryId ? 'done' : 'ask',
  source: categoryId ? 'rule' : null,
  hint: null,
})

const data: Txn[] = [
  txn('2026-09-01', 60000, 'credit', 'salary'),
  txn('2026-09-02', 12000, 'debit', 'rent', 'n:ashademo'),
  txn('2026-09-10', 5000, 'debit', 'investments', 'm:fund'),
  txn('2026-09-12', 150, 'debit', 'food'),
  txn('2026-09-15', 3000, 'debit', 'self'), // transfer: not counted
  txn('2026-10-01', 60000, 'credit', 'salary'),
  txn('2026-10-02', 12000, 'debit', 'rent', 'n:ashademo'),
  txn('2026-10-10', 5000, 'debit', 'investments', 'm:fund'),
  txn('2026-10-11', 900, 'debit', 'food'),
  txn('2026-10-12', 100, 'credit', 'food'), // a refund nets off Food
  txn('2026-10-20', 2500, 'debit', null, 'n:kavyademo'),
  ...Array.from({ length: 5 }, (_, i) => txn(`2026-10-2${i}`, 50, 'debit', 'food')),
]

describe('month insights', () => {
  it('totals money in, out, savings and left over, leaving out transfers', () => {
    const s = monthStats(data, DEFAULT_CATEGORIES, '2026-10')
    expect(s.totals).toEqual({ in: 60000, out: 12000 + 900 - 100 + 2500 + 250, saved: 5000, left: 60000 - 15550 - 5000 })
    expect(s.prevOut).toBe(12150)
    expect(s.where[0]).toMatchObject({ id: 'rent', amount: 12000 })
    expect(s.where.find((x) => x.id === null)).toMatchObject({ name: 'No category yet', amount: 2500 })
    expect(s.uncategorized).toEqual({ amount: 2500, people: 1, shops: 0 })
    expect(s.small).toEqual({ count: 5, total: 250 })
  })

  it('finds monthly payments (rent, an investment) but not one-offs', () => {
    const payees: Payee[] = [{ key: 'n:ashademo', displayName: 'ASHA DEMO', kind: 'person', vpa: null, alias: 'Landlord' }]
    const r = recurring(data, payees, DEFAULT_CATEGORIES)
    expect(r.map((x) => [x.name, x.day, x.savings])).toEqual([
      ['Landlord', 2, false],
      ['m:fund', 10, true],
    ])
  })

  it('writes the month sentence from the numbers', () => {
    const s = monthStats(data, DEFAULT_CATEGORIES, '2026-10')
    const f = sentenceFacts(s, false, (n) => `₹${Math.round(n).toLocaleString('en-IN')}`)
    expect(templateSentence(f)).toBe(
      'You spent ₹15,550 in October, 28% more than September. Rent took ₹12,000, and 5 small payments added up to ₹250.',
    )
  })
})

describe('AI inputs', () => {
  it('keeps only the words of a shop name', () => {
    expect(sanitizeShopName('SAI AUTO SPARES 9876543210@ybl')).toBe('Sai Auto Spares')
    expect(sanitizeShopName('GREEN LEAF ORGANICS REF123456')).toBe('Green Leaf Organics')
    expect(sanitizeShopName('AB123456')).toBeNull()
  })
})

describe('check the columns', () => {
  const rows = [
    ['Demo Bank statement'],
    ['When', 'What happened', 'Cheque', 'Out', 'In', 'Left'],
    ['01/09/2026', 'UPI/DR/600000000001/ASHA DEMO/SBIN/rent', '', '12000.00', '', '50000.00'],
    ['02/09/2026', 'UPI/DR/600000000002/DEMO CAFE/YESB/tea', '', '120.00', '', '49880.00'],
    ['03/09/2026', 'NEFT CR DEMO LABS PVT LTD', '', '', '60000.00', '109880.00'],
  ]
  it('guesses columns when no header matches, and reads with them', () => {
    expect(() => tableToTxns(rows)).toThrow(/transaction table/)
    const layout = guessLayout(rows)
    expect(layout).toMatchObject({ headerIndex: 1, columns: { date: 0, narration: 1, debit: 3, credit: 4, balance: 5 } })
    const r = tableToTxns(rows, layout)
    expect(r.txns.map((t) => [t.amount, t.direction])).toEqual([
      [12000, 'debit'],
      [120, 'debit'],
      [60000, 'credit'],
    ])
    expect(looksWrong(r)).toBe(false)
  })
  it('flags a read whose balance never adds up', () => {
    const swapped = tableToTxns(rows, { headerIndex: 1, columns: { date: 0, narration: 1, debit: 5, credit: 4, balance: 3 } })
    expect(swapped.txns.length).toBeGreaterThan(0)
    expect(looksWrong({ ...swapped, balance: { checked: 6, matched: 1 } })).toBe(true)
  })
})
