// Ask's local tools and people masking, on the synthetic sample statement.
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HushbookDB, type Payee } from '@/db/db'
import { importStatement } from '@/pipeline/pipeline'
import { PeopleMask } from './mask'
import { runTool, TOOL_DECLARATIONS, type AskData } from './tools'

const payee = (key: string, displayName: string, kind: Payee['kind'], alias: string | null = null): Payee => ({
  key,
  displayName,
  kind,
  vpa: null,
  alias,
})

describe('PeopleMask', () => {
  const people = [
    payee('v:asha@ybl', 'ASHA DEMO', 'person'),
    payee('n:ashademo', 'Asha Demo', 'unknown'), // same person from a UPI app: one stand-in
    payee('v:ravi@ok', 'RAVI SAMPLE', 'person', 'Landlord'),
    payee('v:rohan@ok', 'ROHAN DEMO', 'person'),
    payee('v:rohit@ok', 'ROHAN TEST', 'person'), // two Rohans: the first name alone is ambiguous
    payee('m:cafe', 'Asha Cafe Stores', 'merchant'),
  ]

  it('replaces names, aliases and unique first names with stand-ins, and restores them', () => {
    const m = new PeopleMask(people)
    const q = m.mask('How much did I send asha last month? And to my landlord, and Rohan Demo?')
    expect(q).toBe('How much did I send Person A last month? And to my Person B, and Person C?')
    expect(m.payeesFor('Person A')).toEqual(['v:asha@ybl', 'n:ashademo'])
    expect(m.unmask('Person A got ₹1,500.')).toBe('Asha Demo got ₹1,500.')
    expect(m.leaks(q)).toBe(false)
  })

  it('leaves ambiguous first names and everyday words alone', () => {
    const m = new PeopleMask(people)
    expect(m.mask('Did rohan pay me back? Can I save more?')).toBe('Did rohan pay me back? Can I save more?')
  })
})

describe('Ask tools on the sample statement', async () => {
  const db = new HushbookDB(`ask-${Math.random()}`)
  await importStatement(db, new File([readFileSync('scripts/out/sample-hdfc-style.csv')], 'sample.csv', { type: 'text/csv' }))
  const data: AskData = {
    txns: await db.transactions.toArray(),
    categories: await db.categories.toArray(),
    payees: await db.payees.toArray(),
    today: '2026-11-30',
  }
  const mask = new PeopleMask(data.payees)
  const personNames = data.payees.filter((p) => p.kind !== 'merchant').map((p) => p.displayName.toLowerCase())

  it('declares every tool it implements', () => {
    for (const t of TOOL_DECLARATIONS) expect(runTool(data, t.name, {}, mask)).toBeTypeOf('object')
  })

  it('answers with totals that add up', () => {
    const o = runTool(data, 'get_overview', {}, mask) as Record<string, string>
    expect(o.money_out).toMatch(/^₹[\d,]+$/)
    const cats = runTool(data, 'spending_by_category', {}, mask) as { total: string; categories: unknown[] }
    expect(cats.total).toBe(o.money_out)
    expect(cats.categories.length).toBeGreaterThan(3)
  })

  it('plans a goal and a cut from recent full months', () => {
    const g = runTool(data, 'goal_plan', { target_amount: 50000, by_month: '2027-06' }, mask) as Record<string, unknown>
    expect(g.months_to_go).toBe(7)
    expect(g.needed_per_month).toBe('₹7,143')
    const w = runTool(data, 'what_if_cut', { category: 'food', percent: 30, months: 6 }, mask) as Record<string, unknown>
    expect(w.category).toBe('Food & Dining')
    expect(runTool(data, 'what_if_cut', { category: 'nonsense', percent: 10 }, mask)).toHaveProperty('error')
  })

  it('never puts a person\'s name in a result', () => {
    const results = TOOL_DECLARATIONS.map((t) => JSON.stringify(runTool(data, t.name, { payee: 'Person A' }, mask)).toLowerCase())
    for (const r of results) for (const name of personNames) expect(r.includes(name)).toBe(false)
    const rec = runTool(data, 'recurring_payments', {}, mask) as { every_month: { to: string }[] }
    expect(rec.every_month.some((r) => /^Person [A-Z]$/.test(r.to))).toBe(true)
  })
})

describe('long chats', () => {
  it('keeps only the last questions, each with its tool turns and answer', async () => {
    const { trimHistory } = await import('./history')
    const turn = (n: number) => [
      { role: 'user', parts: [{ text: `question ${n}` }] },
      { role: 'model', parts: [{ functionCall: { name: 'get_overview', args: {} } }] },
      { role: 'user', parts: [{ functionResponse: { name: 'get_overview', response: {} } }] },
      { role: 'model', parts: [{ text: `answer ${n}` }] },
    ]
    const history = [1, 2, 3, 4, 5].flatMap(turn) as never[]
    const kept = trimHistory(history, 2) as { parts: { text?: string }[] }[]
    expect(kept).toHaveLength(8)
    expect(kept[0].parts[0].text).toBe('question 4')
    expect(trimHistory(history.slice(0, 4), 2)).toHaveLength(4)
  })
})
