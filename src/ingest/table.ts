// Shared "table → transactions" step for CSV, Excel and PDF statements.
// Finds the header row by column-name synonyms (docs/research/bank-formats.md §2.2), parses Indian
// amounts and dates, and checks each row against the running balance to settle money in vs out.
import type { Direction, RawTxn } from '@/core/types'

export type Field = 'date' | 'valueDate' | 'narration' | 'ref' | 'debit' | 'credit' | 'amount' | 'type' | 'balance'

const SYNONYMS: Record<Field, string[]> = {
  date: ['date', 'txn date', 'tran date', 'transaction date', 'posting date', 'trans date', 'date and time', 'date time', 'post date', 'txn posted date', 'entry date'],
  valueDate: ['value date', 'value dt', 'val date'],
  narration: ['narration', 'description', 'particulars', 'remarks', 'transaction remarks', 'transaction details', 'details', 'transaction description', 'tran particulars', 'transaction particulars'],
  ref: ['ref no', 'ref no cheque no', 'chq ref no', 'chq no', 'cheque no', 'cheque number', 'instrument id', 'transaction id', 'trxn id', 'reference', 'chq ref number', 'ref no chq no', 'ref cheque no', 'cheque details', 'cheque no reference no', 'tran id', 'utr number', 'instr id'],
  debit: ['debit', 'debits', 'withdrawal', 'withdrawals', 'withdrawal amt', 'withdrawal dr', 'dr amount', 'debit rs', 'debit amount', 'withdrawal amount'],
  credit: ['credit', 'credits', 'deposit', 'deposits', 'deposit amt', 'deposit cr', 'cr amount', 'credit rs', 'credit amount', 'deposit amount'],
  // one signed column: "Withdrawal (DR) / Deposit (CR)"
  amount: ['amount', 'txn amount', 'amount inr', 'transaction amount', 'amount rs', 'withdrawal dr deposit cr', 'withdrawal deposit', 'debit credit', 'dr cr amount'],
  type: ['type', 'dr cr', 'cr dr', 'txn type', 'transaction type'],
  balance: ['balance', 'closing balance', 'running balance', 'current balance', 'balance inr', 'available balance', 'balance rs'],
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function matchField(header: string): Field | null {
  // "Date(Value Date)", "Debit (Rs)", "Date(Value": also try without the bracketed part
  for (const h of [norm(header), norm(header.replace(/\(.*$/, ''))]) {
    if (!h) continue
    for (const [field, list] of Object.entries(SYNONYMS) as [Field, string[]][]) {
      if (list.includes(h)) return field
    }
  }
  return null
}

export type ColumnMap = Partial<Record<Field, number>>

/** Header row = the first row (in the first 50) naming a date, a description and an amount column. */
export function findHeader(rows: string[][]): { index: number; columns: ColumnMap } | null {
  for (let i = 0; i < Math.min(rows.length, 50); i++) {
    const columns: ColumnMap = {}
    rows[i].forEach((cell, j) => {
      const f = matchField(String(cell ?? ''))
      if (f && columns[f] === undefined) columns[f] = j
    })
    const hasMoney = columns.debit !== undefined || columns.credit !== undefined || columns.amount !== undefined
    if (columns.date !== undefined && columns.narration !== undefined && hasMoney) return { index: i, columns }
  }
  return null
}

// ---------- values ----------
/** "1,00,636.50", "₹ 1,234.00 Dr", "(Cr) 500" → { value, dc } ; empty / "-" / 0 → null */
export function parseAmount(raw: unknown): { value: number; dc: Direction | null } | null {
  if (raw === null || raw === undefined) return null
  let s = String(raw).trim()
  if (!s || s === '-') return null
  let dc: Direction | null = null
  const m = /\(?\b(DR|CR)\b\)?\.?/i.exec(s)
  if (m) {
    dc = m[1].toUpperCase() === 'DR' ? 'debit' : 'credit'
    s = s.replace(m[0], '')
  }
  s = s.replace(/₹|INR|Rs\.?/gi, '').replace(/[,\s]/g, '')
  const negative = /^-/.test(s) || /^\(.*\)$/.test(s)
  s = s.replace(/[()+-]/g, '')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const value = Number(s)
  if (!value) return null
  return { value, dc: dc ?? (negative ? 'debit' : null) }
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 }
const pad = (n: number) => String(n).padStart(2, '0')
function ymd(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/** Indian statements are day-first: dd/mm/yy, dd-mm-yyyy, dd-MMM-yyyy, d MMM yyyy, dd.mm.yyyy, yyyy-mm-dd. */
export function parseDate(raw: unknown): string | null {
  const s = String(raw ?? '').trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (m) return ymd(+m[1], +m[2], +m[3])
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(s)
  if (m) return ymd(+m[3], +m[2], +m[1])
  m = /^(\d{1,2})[\s/-]([A-Za-z]{3,4})[A-Za-z]*[\s/,-]+(\d{2}|\d{4})\b/.exec(s)
  if (m && MONTHS[m[2].toLowerCase()]) return ymd(+m[3], MONTHS[m[2].toLowerCase()], +m[1])
  return null
}

// ---------- table → transactions ----------
export type TableResult = { txns: RawTxn[]; columns: ColumnMap; headerRow: string[]; warnings: string[] }

export function tableToTxns(rows: string[][]): TableResult {
  const header = findHeader(rows)
  if (!header) throw new Error('Could not find the transaction table (no Date / Description / Amount header row).')
  const c = header.columns
  const cell = (row: string[], f: Field) => (c[f] === undefined ? '' : String(row[c[f]!] ?? '').trim())
  const txns: RawTxn[] = []
  const warnings: string[] = []

  for (const row of rows.slice(header.index + 1)) {
    if (findHeader([row])) continue // header repeated on each page
    const date = parseDate(cell(row, 'date'))
    if (!date) {
      // a wrapped description line (only the narration cell filled) belongs to the previous row
      const extra = cell(row, 'narration')
      const others = row.filter((v, j) => j !== c.narration && String(v ?? '').trim()).length
      if (extra && !others && txns.length) txns[txns.length - 1].narration += extra
      continue
    }
    const debit = parseAmount(cell(row, 'debit'))
    const credit = parseAmount(cell(row, 'credit'))
    const amount = parseAmount(cell(row, 'amount'))
    let value: number | null = null
    let direction: Direction | null = null
    if (debit && !credit) [value, direction] = [debit.value, 'debit']
    else if (credit && !debit) [value, direction] = [credit.value, 'credit']
    else if (amount) {
      value = amount.value
      const t = cell(row, 'type').toUpperCase()
      direction = amount.dc ?? (/^D|DR|DEBIT|WITHDRAW/.test(t) ? 'debit' : /^C|CR|CREDIT|DEPOSIT/.test(t) ? 'credit' : null)
    }
    if (value === null) continue // opening-balance or summary line
    const bal = parseAmount(cell(row, 'balance'))
    txns.push({
      date,
      amount: value,
      direction: direction ?? 'debit',
      balance: bal ? (bal.dc === 'debit' ? -bal.value : bal.value) : null,
      narration: cell(row, 'narration'),
      refColumn: /^[-\s]*$/.test(cell(row, 'ref')) ? null : cell(row, 'ref'), // "-" = empty cell
    })
  }

  // newest-first statements → oldest-first
  if (txns.length > 1 && txns[0].date > txns[txns.length - 1].date) txns.reverse()

  // the running balance settles direction when the columns were ambiguous or mis-split
  let fixed = 0
  for (let i = 1; i < txns.length; i++) {
    const [prev, t] = [txns[i - 1], txns[i]]
    if (prev.balance === null || t.balance === null) continue
    const diff = Math.round((t.balance - prev.balance) * 100) / 100
    if (Math.abs(Math.abs(diff) - t.amount) < 0.01) {
      const dir: Direction = diff > 0 ? 'credit' : 'debit'
      if (dir !== t.direction) {
        t.direction = dir
        fixed++
      }
    }
  }
  if (fixed) warnings.push(`${fixed} row(s) had their direction corrected from the running balance.`)
  return { txns, columns: c, headerRow: rows[header.index], warnings }
}

/** Same file imported twice → same keys. Balance separates two identical ₹10 teas on one day. */
export function dedupeKey(t: RawTxn): string {
  const id = t.refColumn || t.narration.toUpperCase().replace(/\s+/g, '')
  return [t.date, t.amount.toFixed(2), t.direction, id, t.balance ?? ''].join('|')
}
