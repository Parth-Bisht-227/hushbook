// UPI-app histories (Paytm-style): year-less dates, "Money sent to …" wording, and the same payment
// arriving from the bank statement too. All values are synthetic.
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { HushbookDB } from '@/db/db'
import { parseDate, tableToTxns } from './table'
import { parseNarration } from '@/parse/narration'
import { classifyPayee } from '@/categorize/payee'
import { processRows } from '@/pipeline/pipeline'
import type { RawTxn } from '@/core/types'

const REF_A = '600011112222'
const REF_B = '600033334444'

const paytmRows = [
  ['UPI Statement', '01 NOV\'26 - 28 NOV\'26'],
  ['Date & Time', 'Transaction Details', 'Notes & Tags', 'Your Account', 'Amount'],
  ['27 Nov 10:30 PM', `Money sent to Asha Demo UPI ID: ******1234@ybl on UPI Ref No: ${REF_A}`, 'Tag: # Money Transfer', 'Demo Bank - 12', '- Rs.1,500'],
  ['26 Nov 9:05 AM', `Automatic payment of ₹199 setup for Demo Cafe UPI ID: democafe@okaxis UPI Ref No: ${REF_B}`, 'Note: Monthly plan Tag: # Food', 'Demo Bank - 12', '- Rs.199'],
  ['25 Nov 7:15 PM', 'Received from Ravi Sample UPI ID: ******5678@okhdfcbank UPI Ref No: 600055556666', 'Tag: # Money Transfer', 'Demo Bank - 12', '+ Rs.2,000'],
]

describe('UPI-app statements', () => {
  it('reads dates without a year, and never takes a time for the year', () => {
    expect(parseDate('27 Nov 10:30 PM')).toBeNull()
    expect(parseDate('27 Nov 10:30 PM', '2026-11-28')).toBe('2026-11-27')
    expect(parseDate('30 Dec 8:00 AM', '2027-01-05')).toBe('2026-12-30')
    expect(parseDate("27 NOV'26")).toBe('2026-11-27')
    expect(parseDate('05 Jan 2026')).toBe('2026-01-05')
  })

  it('reads a Paytm-style table: signs, notes and names', () => {
    const { txns } = tableToTxns(paytmRows)
    expect(txns.map((t) => [t.date, t.amount, t.direction])).toEqual([
      ['2026-11-25', 2000, 'credit'],
      ['2026-11-26', 199, 'debit'],
      ['2026-11-27', 1500, 'debit'],
    ])
    const sent = parseNarration(txns[2].narration, 'debit')
    expect(sent).toMatchObject({ channel: 'UPI', counterpartyName: 'Asha Demo', vpa: null, ref: REF_A, note: null })
    expect(classifyPayee(sent).kind).not.toBe('merchant') // a person: never sent to the cloud
    const autopay = parseNarration(txns[1].narration, 'debit')
    expect(autopay).toMatchObject({ counterpartyName: 'Demo Cafe', vpa: 'democafe@okaxis', ref: REF_B, note: 'Monthly plan' })
    expect(parseNarration(txns[0].narration, 'credit').counterpartyName).toBe('Ravi Sample')
  })

  it('skips a payment already read from the bank statement (same UPI ref)', async () => {
    const db = new HushbookDB(`test-${Math.random()}`)
    const bank: RawTxn[] = [
      { date: '2026-11-27', amount: 1500, direction: 'debit', balance: 8500, narration: `UPI/DR/${REF_A}/ASHA DEMO/YESB/asha.demo@ybl/Payment`, refColumn: null },
      { date: '2026-11-20', amount: 300, direction: 'debit', balance: 10000, narration: 'UPI/DR/600077778888/DEMO STORE/YESB/demostore@ybl/NA', refColumn: null },
    ]
    expect((await processRows(db, bank, { fileName: 'bank.csv', format: 'csv' })).added).toBe(2)
    const app = await processRows(db, tableToTxns(paytmRows).txns, { fileName: 'paytm.pdf', format: 'pdf' })
    expect(app.added).toBe(2) // the ₹199 autopay and the ₹2,000 received
    expect(app.duplicates).toBe(1)
    expect(await db.transactions.count()).toBe(4)
  })
})
