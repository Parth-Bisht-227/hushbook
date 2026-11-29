// Shared "table → transactions" step for CSV, Excel and PDF statements.
// Finds the header row by column-name synonyms (docs/research/bank-formats.md §2.2), parses Indian
// amounts and dates, and checks each row against the running balance to settle money in vs out.
import type { Direction, RawTxn } from '@/core/types'

export type Field = 'date' | 'valueDate' | 'narration' | 'notes' | 'ref' | 'debit' | 'credit' | 'amount' | 'type' | 'balance'

const SYNONYMS: Record<Field, string[]> = {
  date: ['date', 'txn date', 'tran date', 'transaction date', 'posting date', 'trans date', 'date and time', 'date time', 'post date', 'txn posted date', 'entry date'],
  valueDate: ['value date', 'value dt', 'val date'],
  narration: ['narration', 'description', 'particulars', 'remarks', 'transaction remarks', 'transaction details', 'details', 'transaction description', 'tran particulars', 'transaction particulars'],
  // UPI apps (Paytm "Notes & Tags"): the payer's note, added to the description
  notes: ['notes', 'notes tags', 'note', 'tags'],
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
  const positive = /^\+/.test(s) // UPI apps: "+ Rs.2,000" in, "- Rs.1,500" out
  s = s.replace(/[()+-]/g, '')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const value = Number(s)
  if (!value) return null
  return { value, dc: dc ?? (negative ? 'debit' : positive ? 'credit' : null) }
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 }
const pad = (n: number) => String(n).padStart(2, '0')
function ymd(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Indian statements are day-first: dd/mm/yy, dd-mm-yyyy, dd-MMM-yyyy, d MMM yyyy, dd MMM'yy, yyyy-mm-dd.
 * UPI apps print "27 Nov 10:30 PM" with no year: `periodEnd` (the statement's last date, ISO) supplies it,
 * a year earlier for months after it (a Dec–Jan statement). A time ("10:30") is never read as a year.
 */
export function parseDate(raw: unknown, periodEnd?: string): string | null {
  const s = String(raw ?? '').trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (m) return ymd(+m[1], +m[2], +m[3])
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?![\d:])/.exec(s)
  if (m) return ymd(+m[3], +m[2], +m[1])
  m = /^(\d{1,2})[\s/-]([A-Za-z]{3,4})[A-Za-z]*(?:[\s/,'’-]+(\d{4}|\d{2})(?![\d:]))?/.exec(s)
  const month = m ? MONTHS[m[2].toLowerCase()] : undefined
  if (!m || !month) return null
  if (m[3]) return ymd(+m[3], month, +m[1])
  if (!periodEnd) return null
  const [endYear, endMonth] = [+periodEnd.slice(0, 4), +periodEnd.slice(5, 7)]
  return ymd(month > endMonth ? endYear - 1 : endYear, month, +m[1])
}

/** The latest full date printed above the table ("27 NOV'26 - 28 NOV'26"), else today: the year for year-less rows. */
function periodEndOf(rows: string[][]): string {
  let end = ''
  for (const cell of rows.flat()) {
    for (const hit of String(cell ?? '').match(/\b\d{1,2}[\s/.-]?(?:[A-Za-z]{3,9}|\d{1,2})[\s/.,'’-]*(?:\d{4}|\d{2})(?![\d:])/g) ?? []) {
      const d = parseDate(hit.replace(/^(\d{1,2})(?=[A-Za-z])/, '$1 '))
      if (d && d > end) end = d
    }
  }
  return end || new Date().toISOString().slice(0, 10)
}

// ---------- table → transactions ----------
export type TableResult = {
  txns: RawTxn[]
  columns: ColumnMap
  headerIndex: number // -1 = no header row (data starts at the first row)
  headerRow: string[]
  warnings: string[]
  /** consecutive rows whose balance moved by exactly the amount: low agreement = columns are probably wrong */
  balance: { checked: number; matched: number }
}

/** A layout the user confirmed in "Check the columns" (or a guess shown there). */
export type ManualLayout = { headerIndex: number; columns: ColumnMap }

/** Identifies a bank's layout by its header row, so a confirmed mapping can be found again. */
export function headerSignature(row: string[] | undefined): string | null {
  if (!row) return null
  const cells = row.map((c) => norm(String(c ?? '')))
  return cells.filter(Boolean).length >= 2 ? cells.join('|') : null
}

export function tableToTxns(rows: string[][], layout?: ManualLayout): TableResult {
  const header = layout ? { index: layout.headerIndex, columns: layout.columns } : findHeader(rows)
  if (!header) throw new Error('Could not find the transaction table (no Date / Description / Amount header row).')
  const c = header.columns
  const signature = headerSignature(rows[header.index])
  const cell = (row: string[], f: Field) => (c[f] === undefined ? '' : String(row[c[f]!] ?? '').trim())
  const txns: RawTxn[] = []
  const warnings: string[] = []
  const periodEnd = periodEndOf(rows.slice(0, Math.max(0, header.index)))

  for (const row of rows.slice(header.index + 1)) {
    if (findHeader([row]) || (signature && headerSignature(row) === signature)) continue // header repeated on each page
    const date = parseDate(cell(row, 'date'), periodEnd)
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
      narration: [cell(row, 'narration'), cell(row, 'notes')].filter(Boolean).join(' '),
      refColumn: /^[-\s]*$/.test(cell(row, 'ref')) ? null : cell(row, 'ref'), // "-" = empty cell
    })
  }

  // newest-first statements → oldest-first
  if (txns.length > 1 && txns[0].date > txns[txns.length - 1].date) txns.reverse()

  // the running balance settles direction when the columns were ambiguous or mis-split
  let fixed = 0
  const balance = { checked: 0, matched: 0 }
  for (let i = 1; i < txns.length; i++) {
    const [prev, t] = [txns[i - 1], txns[i]]
    if (prev.balance === null || t.balance === null) continue
    balance.checked++
    const diff = Math.round((t.balance - prev.balance) * 100) / 100
    if (Math.abs(Math.abs(diff) - t.amount) < 0.01) {
      balance.matched++
      const dir: Direction = diff > 0 ? 'credit' : 'debit'
      if (dir !== t.direction) {
        t.direction = dir
        fixed++
      }
    }
  }
  if (fixed) warnings.push(`${fixed} row(s) had their direction corrected from the running balance.`)
  return { txns, columns: c, headerIndex: header.index, headerRow: rows[header.index] ?? [], warnings, balance }
}

/** Should the user check the columns? Nothing read, or the running balance disagrees with most rows. */
export function looksWrong(r: TableResult): boolean {
  if (!r.txns.length) return true
  return r.balance.checked >= 5 && r.balance.matched / r.balance.checked < 0.6
}

// amounts in statements carry paise ("1,250.00"); bare digits are usually cheque / reference numbers
const MONEY = /^\(?[-+]?(₹|rs\.?|inr)?\s*(\d{1,3}(,\d{2,3})*|\d+)\.\d{2}\)?(\s*(cr|dr)\.?)?$/i

/**
 * A first guess at the columns when no header row matched, for "Check the columns":
 * dates → Date, the longest text → Description, the rightmost always-filled money column → Balance,
 * other money columns → Money out / Money in (or one signed Amount).
 */
export function guessLayout(rows: string[][]): ManualLayout & { width: number } {
  const isData = (r: string[]) => r.some((v) => parseDate(v))
  const first = rows.findIndex(isData)
  const data = rows.filter(isData).slice(0, 40)
  const widths = new Map<number, number>()
  for (const r of data) widths.set(r.length, (widths.get(r.length) ?? 0) + 1)
  const width = [...widths].sort((a, b) => b[1] - a[1])[0]?.[0] ?? Math.max(0, ...rows.map((r) => r.length))
  const stats = Array.from({ length: width }, (_, j) => {
    const vals = data.map((r) => String(r[j] ?? '').trim())
    const filled = vals.filter(Boolean)
    const share = (re: (v: string) => boolean) => (filled.length ? filled.filter(re).length / filled.length : 0)
    return {
      fill: data.length ? filled.length / data.length : 0,
      date: share((v) => !!parseDate(v)),
      money: share((v) => v === '-' || MONEY.test(v)),
      text: filled.reduce((n, v) => n + v.length, 0) / Math.max(1, filled.length),
      ref: share((v) => /^[A-Z0-9/-]*\d{5,}[A-Z0-9/-]*$/i.test(v) && !MONEY.test(v)),
      dc: share((v) => /^(dr|cr|d|c|debit|credit)\.?$/i.test(v)),
    }
  })
  const columns: ColumnMap = {}
  const dates = stats.flatMap((s, j) => (s.date > 0.6 ? [j] : []))
  if (dates[0] !== undefined) columns.date = dates[0]
  if (dates[1] !== undefined) columns.valueDate = dates[1]
  const money = stats.flatMap((s, j) => (s.money > 0.8 && s.date < 0.2 ? [j] : []))
  const bal = [...money].reverse().find((j) => stats[j].fill > 0.9)
  if (bal !== undefined && money.length > 1) columns.balance = bal
  const flows = money.filter((j) => j !== columns.balance)
  if (flows.length >= 2) [columns.debit, columns.credit] = flows
  else if (flows.length === 1) columns.amount = flows[0]
  if (columns.amount !== undefined) {
    const dc = stats.findIndex((s) => s.dc > 0.8)
    if (dc >= 0) columns.type = dc
  }
  const used = new Set(Object.values(columns))
  const ref = stats.findIndex((s, j) => !used.has(j) && s.ref > 0.7)
  if (ref >= 0) columns.ref = ref
  const textCols = stats.flatMap((_, j) => (!dates.includes(j) && !money.includes(j) && j !== ref && !used.has(j) ? [j] : []))
  const narration = textCols.sort((a, b) => stats[b].text - stats[a].text)[0]
  if (narration !== undefined) columns.narration = narration
  // the row just above the first payment is treated as the header (-1 when the table starts at row 0)
  return { headerIndex: first < 0 ? -1 : first - 1, columns, width }
}

/** Same file imported twice → same keys. Balance separates two identical ₹10 teas on one day. */
export function dedupeKey(t: RawTxn): string {
  const id = t.refColumn || t.narration.toUpperCase().replace(/\s+/g, '')
  return [t.date, t.amount.toFixed(2), t.direction, id, t.balance ?? ''].join('|')
}
