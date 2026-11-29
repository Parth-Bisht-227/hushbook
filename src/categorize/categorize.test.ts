// Scores parsing + categorisation on the synthetic 3-month statement (scripts/out/sample-truth.json),
// using each row's narration exactly as printed in the PDF and the CSV layouts.
import { describe, expect, it } from 'vitest'
import truth from '../../scripts/out/sample-truth.json'
import { parseNarration } from '@/parse/narration'
import { classifyPayee } from './payee'
import { categorize } from './categorize'
import { DEFAULT_CATEGORIES } from './categories'
import type { Direction } from '@/core/types'

type Row = {
  i: number
  amount: number
  direction: Direction
  suggestedCategory: string
  pdf: { narration: string; expected: Record<string, unknown> }
  csv: { narration: string; expected: Record<string, unknown> }
}
const rows = (truth as unknown as { transactions: Row[] }).transactions
const idByName = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c.id]))
const sq = (s: unknown) => String(s ?? '').toUpperCase().replace(/\s+/g, '')

function score(layout: 'pdf' | 'csv') {
  let parseOk = 0
  let auto = 0
  let autoRight = 0
  let ai = 0
  let ask = 0
  let hintRight = 0
  const askPayees = new Set<string>()
  const wrong: string[] = []
  for (const r of rows) {
    const { narration, expected: e } = r[layout]
    const p = parseNarration(narration, r.direction)
    if (p.channel === e.channel && p.ref === e.ref && p.vpa === e.vpa && sq(p.counterpartyName) === sq(e.counterpartyName)) parseOk++
    const payee = classifyPayee(p)
    const res = categorize(p, payee)
    const want = idByName.get(r.suggestedCategory) ?? (r.suggestedCategory === 'Household Help' ? 'household-help' : undefined) // fixture uses the old name
    if (!want) throw new Error(`unknown category ${r.suggestedCategory}`)
    if (res.status === 'done') {
      auto++
      if (res.categoryId === want) autoRight++
      else wrong.push(`${narration} → ${res.categoryId} (want ${want}, via ${res.source})`)
    } else if (res.status === 'ai') ai++
    else {
      ask++
      askPayees.add(payee.key ?? narration)
      if (res.hint === want) hintRight++
    }
  }
  return { parseOk, auto, autoRight, ai, ask, hintRight, askPayees: askPayees.size, wrong }
}

describe('sample statement', () => {
  for (const layout of ['pdf', 'csv'] as const) {
    it(`${layout}: parses and auto-categorises accurately`, () => {
      const s = score(layout)
      console.log(
        `[${layout}] ${rows.length} rows · parse ok ${s.parseOk} · auto ${s.auto} (${s.autoRight} right) · ` +
          `AI ${s.ai} · questions ${s.ask} rows from ${s.askPayees} payees (hint right ${s.hintRight})\n` +
          s.wrong.map((w) => '   ✗ ' + w).join('\n'),
      )
      expect(s.parseOk).toBeGreaterThanOrEqual(rows.length * 0.97)
      expect(s.autoRight).toBeGreaterThanOrEqual(s.auto * 0.97) // what we auto-file must be right
    })
  }
})
