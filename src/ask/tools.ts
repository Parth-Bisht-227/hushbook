// Ask's tools: functions cloud Gemini may call. They run HERE, on the entries in this browser,
// and return only totals (people appear as their stand-ins, shops by their cleaned-up name).
// Gemini picks the tools and explains the numbers; every number is computed by this code.
import { Schema, type FunctionDeclaration } from 'firebase/ai'
import type { Category } from '@/categorize/categories'
import type { Payee, Txn } from '@/db/db'
import { addMonths, kindOf, monthLabel, monthOf, recurring } from '@/insights/month'
import { sanitizeShopName } from '@/ai/sanitize'
import { rupees } from '@/lib/format'
import type { PeopleMask } from './mask'

export type AskData = { txns: Txn[]; categories: Category[]; payees: Payee[]; today: string }
type Result = Record<string, unknown>

const money = (n: number) => (Math.round(n) < 0 ? `−${rupees(-Math.round(n))}` : rupees(Math.round(n)))
const MONTH = /^\d{4}-\d{2}$/
// costs that can't easily be cut this month: left out of "biggest flexible categories"
const FIXED = new Set(['rent', 'emi', 'insurance', 'utilities', 'education', 'family', 'taxes', 'fees', 'mobile', 'cash'])

// ---------- helpers ----------
function months(d: AskData): string[] {
  return [...new Set(d.txns.map((t) => monthOf(t.date)))].sort()
}
function latestMonth(d: AskData): string | null {
  const m = months(d)
  return m[m.length - 1] ?? null
}
function monthRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let m = from; m <= to && out.length < 36; m = addMonths(m, 1)) out.push(m)
  return out
}
/** Last `n` months with data, leaving out the current calendar month while it's still running. */
function recentFullMonths(d: AskData, n = 3): string[] {
  const current = d.today.slice(0, 7)
  return months(d).filter((m) => m < current).slice(-n).length
    ? months(d).filter((m) => m < current).slice(-n)
    : months(d).slice(-n)
}
/** A month's end in words, so a negative never reads as "−₹5,007 left over". */
function leftOrShort(v: number): string {
  return v >= 0 ? `${money(v)} left over per month` : `${money(-v)} more out than in per month (paid from the bank balance)`
}
function findCategory(d: AskData, q: unknown): Category | null {
  const s = String(q ?? '').toLowerCase().trim()
  if (!s) return null
  return (
    d.categories.find((c) => c.id === s || c.name.toLowerCase() === s) ??
    d.categories.find((c) => c.name.toLowerCase().includes(s) || s.includes(c.name.toLowerCase().split(' ')[0]!)) ??
    null
  )
}
const categoryList = (d: AskData) => d.categories.filter((c) => c.type === 'expense' || c.type === 'income').map((c) => c.name)

type Totals = { in: number; out: number; saved: number; left: number; byCat: Map<string | null, number>; inByCat: Map<string | null, number>; count: number }
function totalsFor(d: AskData, ms: string[]): Totals {
  const set = new Set(ms)
  const cats = new Map(d.categories.map((c) => [c.id, c]))
  const r: Totals = { in: 0, out: 0, saved: 0, left: 0, byCat: new Map(), inByCat: new Map(), count: 0 }
  for (const t of d.txns) {
    if (!set.has(monthOf(t.date))) continue
    r.count++
    const cat = t.categoryId ? cats.get(t.categoryId) : undefined
    const id = t.status === 'done' ? t.categoryId : null
    const kind = kindOf(t, cat)
    if (kind === 'in') {
      r.in += t.amount
      r.inByCat.set(id, (r.inByCat.get(id) ?? 0) + t.amount)
    } else if (kind === 'saved') r.saved += t.direction === 'debit' ? t.amount : -t.amount
    else if (kind === 'out') {
      const signed = t.direction === 'debit' ? t.amount : -t.amount
      r.out += signed
      r.byCat.set(id, (r.byCat.get(id) ?? 0) + signed)
    }
  }
  r.left = r.in - r.out - r.saved
  return r
}
const catName = (d: AskData, id: string | null) => (id ? (d.categories.find((c) => c.id === id)?.name ?? id) : 'No category yet')
function share(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%'
}
function checkMonth(m: unknown, fallback: string | null): string | Result {
  const v = m === undefined || m === null || m === '' ? fallback : String(m)
  if (!v) return { error: 'There are no entries yet.' }
  if (!MONTH.test(v)) return { error: `Months are written YYYY-MM, e.g. ${fallback ?? '2026-10'}.` }
  return v
}
const shopName = (p: Payee | undefined) => (p ? (sanitizeShopName(p.alias ?? p.displayName) ?? 'A shop') : 'A shop')

// ---------- the tools ----------
type Impl = (d: AskData, args: Record<string, unknown>, mask: PeopleMask) => Result

const IMPL: Record<string, Impl> = {
  get_overview(d, a) {
    const all = months(d)
    const m = checkMonth(a.month, latestMonth(d))
    if (typeof m !== 'string') return m
    const t = totalsFor(d, [m])
    const prev = totalsFor(d, [addMonths(m, -1)])
    const top = [...t.byCat].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 3)
    return {
      months_with_entries: { first: all[0], last: all[all.length - 1], count: all.length },
      month: monthLabel(m),
      entries: t.count,
      money_in: money(t.in),
      money_out: money(t.out),
      into_savings: money(t.saved),
      left_over: money(t.left),
      money_out_previous_month: prev.count ? money(prev.out) : 'no entries',
      biggest_categories: top.map(([id, v]) => ({ category: catName(d, id), amount: money(v), share: share(v, t.out) })),
    }
  },

  spending_by_category(d, a) {
    const last = latestMonth(d)
    const from = checkMonth(a.from_month, last)
    const to = checkMonth(a.to_month, typeof from === 'string' ? from : last)
    if (typeof from !== 'string') return from
    if (typeof to !== 'string') return to
    const ms = monthRange(from <= to ? from : to, from <= to ? to : from)
    const t = totalsFor(d, ms)
    const income = a.kind === 'income'
    const rows = [...(income ? t.inByCat : t.byCat)].filter(([, v]) => Math.abs(v) >= 1).sort((x, y) => y[1] - x[1])
    const total = income ? t.in : t.out
    return {
      period: ms.length === 1 ? monthLabel(ms[0]) : `${monthLabel(ms[0])} to ${monthLabel(ms[ms.length - 1])}`,
      kind: income ? 'money in' : 'spending',
      total: money(total),
      categories: rows.map(([id, v]) => ({ category: catName(d, id), amount: money(v), share: share(v, total) })),
    }
  },

  category_trend(d, a) {
    const cat = findCategory(d, a.category)
    if (!cat) return { error: 'Unknown category.', categories: categoryList(d) }
    const last = latestMonth(d)
    if (!last) return { error: 'There are no entries yet.' }
    const n = Math.min(12, Math.max(2, Number(a.months) || 6))
    const ms = monthRange(addMonths(last, -(n - 1)), last).filter((m) => m >= (months(d)[0] ?? m))
    return {
      category: cat.name,
      months: ms.map((m) => {
        const t = totalsFor(d, [m])
        const v = (cat.type === 'income' ? t.inByCat : t.byCat).get(cat.id) ?? 0
        return { month: monthLabel(m), amount: money(v) }
      }),
    }
  },

  top_shops(d, a) {
    const m = a.month ? checkMonth(a.month, null) : null
    if (m !== null && typeof m !== 'string') return m
    const limit = Math.min(10, Math.max(1, Number(a.limit) || 5))
    const payees = new Map(d.payees.map((p) => [p.key, p]))
    const sums = new Map<string, { amount: number; count: number; category: string | null }>()
    for (const t of d.txns) {
      if (t.direction !== 'debit' || t.payeeKind !== 'merchant' || !t.payeeKey) continue
      if (m && monthOf(t.date) !== m) continue
      const s = sums.get(t.payeeKey) ?? { amount: 0, count: 0, category: t.categoryId }
      s.amount += t.amount
      s.count++
      sums.set(t.payeeKey, s)
    }
    return {
      period: m ? monthLabel(m) : 'all entries',
      shops: [...sums]
        .sort((x, y) => y[1].amount - x[1].amount)
        .slice(0, limit)
        .map(([key, s]) => ({ shop: shopName(payees.get(key)), amount: money(s.amount), payments: s.count, category: catName(d, s.category) })),
    }
  },

  payee_total(d, a, mask) {
    const who = String(a.payee ?? '').trim()
    let keys = mask.payeesFor(who)
    let label = who
    if (!keys) {
      // a shop, by its cleaned-up name
      const want = who.toLowerCase()
      const shops = d.payees.filter((p) => p.kind === 'merchant' && shopName(p).toLowerCase().includes(want))
      if (!want || !shops.length) return { error: `No one called "${who}". People are written as Person A, Person B…` }
      keys = shops.map((p) => p.key)
      label = shopName(shops[0])
    }
    const from = a.from_month ? String(a.from_month) : null
    const to = a.to_month ? String(a.to_month) : null
    const set = new Set(keys)
    const list = d.txns.filter((t) => t.payeeKey && set.has(t.payeeKey) && (!from || monthOf(t.date) >= from) && (!to || monthOf(t.date) <= to))
    if (!list.length) return { payee: label, payments: 0 }
    const out = list.filter((t) => t.direction === 'debit')
    const inn = list.filter((t) => t.direction === 'credit')
    const ms = [...new Set(list.map((t) => monthOf(t.date)))].sort()
    const cats = [...new Set(list.map((t) => t.categoryId).filter(Boolean))].map((id) => catName(d, id!))
    return {
      payee: label,
      paid_to_them: money(out.reduce((n, t) => n + t.amount, 0)),
      payments_out: out.length,
      received_from_them: money(inn.reduce((n, t) => n + t.amount, 0)),
      payments_in: inn.length,
      months: ms.length === 1 ? monthLabel(ms[0]) : `${monthLabel(ms[0])} to ${monthLabel(ms[ms.length - 1])}`,
      categories: cats.length ? cats : ['No category yet'],
    }
  },

  recurring_payments(d, _a, mask) {
    const payees = new Map(d.payees.map((p) => [p.key, p]))
    return {
      every_month: recurring(d.txns, d.payees, d.categories).map((r) => {
        const p = payees.get(r.payeeKey)
        return {
          to: p?.kind === 'merchant' ? shopName(p) : (mask.labelForPayee(r.payeeKey) ?? 'Someone'),
          amount: money(r.amount),
          around_day: r.day,
          into_savings: r.savings,
          months_seen: r.count,
        }
      }),
    }
  },

  goal_plan(d, a) {
    const target = Number(a.target_amount)
    if (!(target > 0)) return { error: 'target_amount must be a positive number of rupees.' }
    const by = String(a.by_month ?? '')
    if (!MONTH.test(by)) return { error: 'by_month is written YYYY-MM.' }
    const current = d.today.slice(0, 7)
    const monthsLeft = monthRange(addMonths(current, 1), by).length
    if (monthsLeft < 1) return { error: `by_month must be after ${monthLabel(current)}.` }
    const base = recentFullMonths(d)
    if (!base.length) return { error: 'There are no entries yet.' }
    const t = totalsFor(d, base)
    const n = base.length
    const avgLeft = t.left / n
    const needed = target / monthsLeft
    const flexible = [...t.byCat]
      .filter(([id, v]) => id && !FIXED.has(id) && v > 0)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 3)
      .map(([id, v]) => ({ category: catName(d, id), average_per_month: money(v / n) }))
    return {
      goal: money(target),
      by: monthLabel(by),
      months_to_go: monthsLeft,
      needed_per_month: money(needed),
      based_on: `${monthLabel(base[0])} to ${monthLabel(base[n - 1])} (${n} months)`,
      average_money_in: money(t.in / n),
      average_spending: money(t.out / n),
      average_already_saved: money(t.saved / n),
      // spell out a negative month instead of handing the model "−₹6,832 left over"
      ...(avgLeft >= 0
        ? { average_left_over: money(avgLeft) }
        : {
            average_overspend: money(-avgLeft),
            overspend_note: 'Recently money out (spending + savings) has been more than money in by this much each month, paid from the bank balance.',
          }),
      change_needed_per_month: money(Math.max(0, needed - avgLeft)),
      change_note:
        avgLeft >= needed
          ? 'Already on track at the current pace.'
          : 'How much less spending (or more money in) per month the goal would take, compared with recent months.',
      on_track: avgLeft >= needed,
      biggest_flexible_categories: flexible,
    }
  },

  what_if_cut(d, a) {
    const cat = findCategory(d, a.category)
    if (!cat || cat.type !== 'expense') return { error: 'Pick a spending category.', categories: categoryList(d) }
    const pct = Math.min(100, Math.max(1, Number(a.percent) || 0))
    if (!Number(a.percent)) return { error: 'percent must be between 1 and 100.' }
    const months_ = Math.min(36, Math.max(1, Number(a.months) || 6))
    const base = recentFullMonths(d)
    if (!base.length) return { error: 'There are no entries yet.' }
    const t = totalsFor(d, base)
    const avg = (t.byCat.get(cat.id) ?? 0) / base.length
    const freed = (avg * pct) / 100
    return {
      category: cat.name,
      cut: `${pct}%`,
      based_on: `${monthLabel(base[0])} to ${monthLabel(base[base.length - 1])}`,
      average_spent_per_month: money(avg),
      freed_per_month: money(freed),
      over_months: months_,
      freed_in_total: money(freed * months_),
      month_end_now: leftOrShort(t.left / base.length),
      month_end_after: leftOrShort(t.left / base.length + freed),
    }
  },
}

// ---------- declarations Gemini sees ----------
const month = (what: string) => Schema.string({ description: `${what}, as YYYY-MM.` })

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_overview',
    description: 'Which months have entries, and one month\'s money in, money out, savings, left over and biggest categories.',
    parameters: Schema.object({ properties: { month: month('The month (default: the latest month with entries)') }, optionalProperties: ['month'] }),
  },
  {
    name: 'spending_by_category',
    description: 'Spending (or money in) per category over one month or a range of months, with each category\'s share.',
    parameters: Schema.object({
      properties: {
        from_month: month('First month (default: latest)'),
        to_month: month('Last month (default: same as from_month)'),
        kind: Schema.enumString({ enum: ['spending', 'income'], description: 'spending (default) or income' }),
      },
      optionalProperties: ['from_month', 'to_month', 'kind'],
    }),
  },
  {
    name: 'category_trend',
    description: 'Month-by-month totals for one category, ending at the latest month.',
    parameters: Schema.object({
      properties: {
        category: Schema.string({ description: 'Category name, e.g. "Food & Dining", "Groceries", "Shopping".' }),
        months: Schema.integer({ description: 'How many months (2–12, default 6).' }),
      },
      optionalProperties: ['months'],
    }),
  },
  {
    name: 'top_shops',
    description: 'The shops and businesses paid the most, by amount. People are never included.',
    parameters: Schema.object({
      properties: { month: month('Only this month (default: all entries)'), limit: Schema.integer({ description: 'How many (default 5, max 10).' }) },
      optionalProperties: ['month', 'limit'],
    }),
  },
  {
    name: 'payee_total',
    description: 'Totals paid to and received from one person or shop. People are written as Person A, Person B… exactly as in the question.',
    parameters: Schema.object({
      properties: {
        payee: Schema.string({ description: '"Person A" (etc.) or a shop name.' }),
        from_month: month('First month (optional)'),
        to_month: month('Last month (optional)'),
      },
      optionalProperties: ['from_month', 'to_month'],
    }),
  },
  {
    name: 'recurring_payments',
    description: 'Payments that repeat about every month (rent, subscriptions, SIPs…): to whom, how much and around which day.',
  },
  {
    name: 'goal_plan',
    description:
      'What saving a target amount by a month would take: months to go, amount needed per month, the recent monthly averages (money in, spending, savings, left over), the gap, and the biggest flexible categories.',
    parameters: Schema.object({
      properties: { target_amount: Schema.number({ description: 'Goal in rupees, e.g. 50000.' }), by_month: month('Deadline month') },
    }),
  },
  {
    name: 'what_if_cut',
    description: 'How much spending a percentage less in one category would free up, per month and over a number of months.',
    parameters: Schema.object({
      properties: {
        category: Schema.string({ description: 'A spending category name.' }),
        percent: Schema.number({ description: 'Cut, 1–100.' }),
        months: Schema.integer({ description: 'Over how many months (default 6).' }),
      },
      optionalProperties: ['months'],
    }),
  },
]

/** Plain words for the approval card: what Gemini asked for. */
export function describeCall(name: string, args: Record<string, unknown>): string {
  const m = (v: unknown) => (typeof v === 'string' && MONTH.test(v) ? monthLabel(v) : String(v))
  switch (name) {
    case 'get_overview':
      return `Totals for ${args.month ? m(args.month) : 'the latest month'}`
    case 'spending_by_category':
      return `${args.kind === 'income' ? 'Money in' : 'Spending'} by category${args.from_month ? `, ${m(args.from_month)}${args.to_month && args.to_month !== args.from_month ? ` to ${m(args.to_month)}` : ''}` : ''}`
    case 'category_trend':
      return `${String(args.category)} month by month`
    case 'top_shops':
      return `Top shops${args.month ? ` in ${m(args.month)}` : ''}`
    case 'payee_total':
      return `Totals for ${String(args.payee)}`
    case 'recurring_payments':
      return 'Payments that repeat every month'
    case 'goal_plan':
      return `What saving ${rupees(Number(args.target_amount) || 0)} by ${m(args.by_month)} would take`
    case 'what_if_cut':
      return `${String(args.percent)}% less on ${String(args.category)}`
    default:
      return name
  }
}

/** Run one tool call on this device. Unknown tools and bad arguments come back as { error }. */
export function runTool(d: AskData, name: string, args: Record<string, unknown>, mask: PeopleMask): Result {
  const impl = IMPL[name]
  if (!impl) return { error: `Unknown tool ${name}.` }
  try {
    return impl(d, args ?? {}, mask)
  } catch (e) {
    console.warn('Ask tool failed', name, e)
    return { error: 'That calculation failed.' }
  }
}
