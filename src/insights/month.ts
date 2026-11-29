// Overview numbers for one month (plan §4.2 step 6), deterministic code only.
// Transfers (own accounts, friends, card bills, cash deposits) are left out of the totals.
import type { Category } from '@/categorize/categories'
import type { Payee, Txn } from '@/db/db'
import { categoryColor } from '@/categorize/colors'
import { titleCase } from '@/lib/format'

export const SMALL_PAYMENT = 200 // ₹; "small leaks"

export type Slice = { id: string | null; name: string; amount: number; color: string }
export type MonthStats = {
  month: string // YYYY-MM
  count: number
  totals: { in: number; out: number; saved: number; left: number }
  prevOut: number | null // money out in the month before, if there is data for it
  where: Slice[] // spending by category, biggest first, "No category yet" included (id null)
  uncategorized: { amount: number; people: number; shops: number }
  small: { count: number; total: number }
  topCategory: Slice | null
  latest: Txn[]
}

export const monthOf = (iso: string) => iso.slice(0, 7)
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export type Kind = 'in' | 'out' | 'saved' | 'skip'
export function kindOf(t: Txn, cat: Category | undefined): Kind {
  if (cat?.type === 'transfer') return 'skip'
  if (t.direction === 'credit') return cat?.type === 'expense' ? 'out' : 'in' // a shop refund nets off its category
  return cat?.type === 'savings' ? 'saved' : 'out'
}

function spentBy(txns: Txn[], cats: Map<string, Category>) {
  const by = new Map<string | null, number>()
  let out = 0
  for (const t of txns) {
    const cat = t.categoryId ? cats.get(t.categoryId) : undefined
    if (kindOf(t, cat) !== 'out') continue
    const signed = t.direction === 'debit' ? t.amount : -t.amount
    out += signed
    const id = t.status === 'done' ? t.categoryId : null
    by.set(id, (by.get(id) ?? 0) + signed)
  }
  return { out, by }
}

const round = (n: number) => Math.round(n * 100) / 100

export function monthStats(all: Txn[], categories: Category[], month: string): MonthStats {
  const cats = new Map(categories.map((c) => [c.id, c]))
  const txns = all.filter((t) => monthOf(t.date) === month)
  const totals = { in: 0, out: 0, saved: 0, left: 0 }
  for (const t of txns) {
    const kind = kindOf(t, t.categoryId ? cats.get(t.categoryId) : undefined)
    if (kind === 'in') totals.in += t.amount
    if (kind === 'saved') totals.saved += t.direction === 'debit' ? t.amount : -t.amount
  }
  const { out, by } = spentBy(txns, cats)
  totals.out = out
  totals.left = totals.in - totals.out - totals.saved
  for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] = round(totals[k])

  const slices: Slice[] = [...by]
    .filter(([, amount]) => amount > 0.5)
    .map(([id, amount]) => ({
      id,
      name: id ? (cats.get(id)?.name ?? id) : 'No category yet',
      amount: round(amount),
      color: id ? categoryColor(id, cats.get(id)?.type) : 'var(--chart-other)',
    }))
    .sort((a, b) => b.amount - a.amount)
  // six bars at most: the rest become "Everything else"
  const named = slices.filter((s) => s.id === null || slices.filter((x) => x.id !== null).indexOf(s) < 6)
  const rest = slices.filter((s) => !named.includes(s))
  const where = rest.length
    ? [...named, { id: '__rest', name: 'Everything else', amount: round(rest.reduce((n, s) => n + s.amount, 0)), color: 'var(--chart-6)' }]
    : named

  const prevTxns = all.filter((t) => monthOf(t.date) === addMonths(month, -1))
  const waiting = txns.filter((t) => t.status !== 'done')
  const small = txns.filter((t) => t.direction === 'debit' && t.amount < SMALL_PAYMENT && kindOf(t, t.categoryId ? cats.get(t.categoryId) : undefined) === 'out')
  return {
    month,
    count: txns.length,
    totals,
    prevOut: prevTxns.length ? round(spentBy(prevTxns, cats).out) : null,
    where: where.sort((a, b) => (a.id === '__rest' ? 1 : b.id === '__rest' ? -1 : b.amount - a.amount)),
    uncategorized: {
      amount: round(waiting.filter((t) => t.direction === 'debit').reduce((n, t) => n + t.amount, 0)),
      people: new Set(waiting.filter((t) => t.status === 'ask').map((t) => t.payeeKey ?? t.dedupeKey)).size,
      shops: new Set(waiting.filter((t) => t.status === 'ai').map((t) => t.payeeKey)).size,
    },
    small: { count: small.length, total: round(small.reduce((n, t) => n + t.amount, 0)) },
    topCategory: slices.find((s) => s.id !== null) ?? null,
    latest: [...txns].sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0)).slice(0, 5),
  }
}

// ---------- "Every month": recurring payments ----------
export type Recurring = { payeeKey: string; name: string; day: number; amount: number; savings: boolean; count: number }

const dayDiff = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000

/** Same payee, paid in 2+ months about a month apart (25–35 days), amounts within ±10%, still active. */
export function recurring(all: Txn[], payees: Payee[], categories: Category[]): Recurring[] {
  if (!all.length) return []
  const cats = new Map(categories.map((c) => [c.id, c]))
  const names = new Map(payees.map((p) => [p.key, p.alias ?? titleCase(p.displayName)]))
  const last = all.reduce((m, t) => (t.date > m ? t.date : m), all[0].date)
  const groups = new Map<string, Txn[]>()
  for (const t of all) {
    if (t.direction !== 'debit' || !t.payeeKey) continue
    const cat = t.categoryId ? cats.get(t.categoryId) : undefined
    if (cat?.type === 'transfer' || t.categoryId === 'cash') continue
    groups.set(t.payeeKey, [...(groups.get(t.payeeKey) ?? []), t])
  }
  const out: Recurring[] = []
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
    // the latest run of roughly monthly payments of a similar amount
    const run = [sorted[sorted.length - 1]]
    for (let i = sorted.length - 2; i >= 0; i--) {
      const gap = dayDiff(sorted[i].date, run[0].date)
      if (gap < 25) continue // several payments in one month: look further back
      if (gap > 35) break
      if (Math.abs(sorted[i].amount - run[0].amount) > run[0].amount * 0.1) break
      run.unshift(sorted[i])
    }
    if (run.length < 2 || dayDiff(run[run.length - 1].date, last) > 40) continue
    const days = run.map((t) => Number(t.date.slice(8, 10))).sort((a, b) => a - b)
    const lastTxn = run[run.length - 1]
    out.push({
      payeeKey: key,
      name: names.get(key) ?? key,
      day: days[Math.floor(days.length / 2)],
      amount: lastTxn.amount,
      savings: cats.get(lastTxn.categoryId ?? '')?.type === 'savings',
      count: run.length,
    })
  }
  return out.sort((a, b) => b.amount - a.amount)
}

// ---------- the month sentence (template; Gemini Nano may rewrite it) ----------
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthLabel = (month: string) => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`
export const monthWord = (month: string) => MONTH_NAMES[Number(month.slice(5, 7)) - 1]

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

/** Facts the sentence may use, as display strings. The AI may only repeat these numbers. */
export function sentenceFacts(s: MonthStats, ongoing: boolean, inr: (n: number) => string) {
  const change = s.prevOut && s.prevOut > 0 ? Math.round(((s.totals.out - s.prevOut) / s.prevOut) * 100) : null
  return {
    month: monthWord(s.month),
    prevMonth: monthWord(addMonths(s.month, -1)),
    ongoing,
    spent: inr(s.totals.out),
    change, // % vs the month before; null = no data for it
    top: s.topCategory ? { name: s.topCategory.name, amount: inr(s.topCategory.amount) } : null,
    small: s.small.count >= 5 ? { count: s.small.count, total: inr(s.small.total) } : null,
  }
}
export type SentenceFacts = ReturnType<typeof sentenceFacts>

/** "You've spent ₹41,236 so far in November, 10% more than October. Rent took ₹12,000, and …" */
export function templateSentence(f: SentenceFacts): string {
  let s = f.ongoing ? `You've spent ${f.spent} so far in ${f.month}` : `You spent ${f.spent} in ${f.month}`
  if (f.change !== null && f.change !== 0) s += `, ${Math.abs(f.change)}% ${f.change > 0 ? 'more' : 'less'} than ${f.prevMonth}`
  else if (f.change === 0) s += `, about the same as ${f.prevMonth}`
  s += '.'
  const parts: string[] = []
  if (f.top) parts.push(`${f.top.name} took ${f.top.amount}`)
  if (f.small) parts.push(`${f.small.count} small payments added up to ${f.small.total}`)
  if (parts.length) s += ` ${parts.join(', and ')}.`
  return s
}
