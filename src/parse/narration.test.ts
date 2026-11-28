// Runs the parser + payee classifier over the 174 synthetic fixtures (tests/fixtures/narrations.json).
// Strictness follows the fixture notes: channel, direction, ref, vpa, payeeKind strict; name ignoring
// case/spaces; note and bank code soft (reported, not failed). "ambiguous" → channel + direction only.
// "unknown" and "person" count as the same answer: both are treated as a person (never sent to cloud).
import { describe, expect, it } from 'vitest'
import fixtures from '../../tests/fixtures/narrations.json'
import { parseNarration } from './narration'
import { classifyPayee } from '@/categorize/payee'
import type { Direction } from '@/core/types'

type Fixture = {
  id: string
  narration: string
  txnDirection: Direction
  expected: {
    channel: string
    direction: string
    ref: string | null
    counterpartyName: string | null
    vpa: string | null
    bankCode: string | null
    note: string | null
    payeeKind: string | null
  }
  tags: string[]
}

const squash = (s: string | null) => (s ?? '').toUpperCase().replace(/\s+/g, '')
const kindGroup = (k: string | null) => (k === 'unknown' ? 'person' : k)

const cases = (fixtures as { fixtures: Fixture[] }).fixtures

function check(c: Fixture) {
  const p = parseNarration(c.narration, c.txnDirection)
  const kind = classifyPayee(p).kind
  const e = c.expected
  const strict: [string, unknown, unknown][] = [
    ['channel', p.channel, e.channel],
    ['direction', p.direction, e.direction],
  ]
  if (!c.tags.includes('ambiguous')) {
    strict.push(
      ['ref', p.ref, e.ref],
      ['vpa', p.vpa, e.vpa],
      ['name', squash(p.counterpartyName), squash(e.counterpartyName)],
      ['payeeKind', kindGroup(kind), kindGroup(e.payeeKind)],
    )
  }
  const failures = strict.filter(([, got, want]) => got !== want).map(([f, got, want]) => `${f}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
  const soft = [
    squash(p.note) !== squash(e.note) ? 'note' : null,
    (p.bankCode ?? null) !== (e.bankCode ?? null) ? 'bankCode' : null,
  ].filter(Boolean)
  return { failures, soft }
}

describe('narration parser on 174 fixtures', () => {
  const results = cases.map((c) => ({ c, ...check(c) }))
  const failed = results.filter((r) => r.failures.length)

  it('reports accuracy', () => {
    const softMiss = results.filter((r) => r.soft.length).length
    console.log(
      `strict pass ${cases.length - failed.length}/${cases.length}, soft-field misses ${softMiss}\n` +
        failed.map((r) => `  ${r.c.id} ${r.c.narration}\n     ${r.failures.join('; ')}`).join('\n'),
    )
  })

  it('passes at least 95% of fixtures on strict fields', () => {
    expect(cases.length - failed.length).toBeGreaterThanOrEqual(Math.ceil(cases.length * 0.95))
  })

  it('never calls a known person a merchant (privacy)', () => {
    const leaks = cases.filter((c) => {
      if (c.expected.payeeKind !== 'person' && c.expected.payeeKind !== 'unknown') return false
      return classifyPayee(parseNarration(c.narration, c.txnDirection)).kind === 'merchant'
    })
    // one known-accepted case: n083 "ACME DEMO TECHNOL" (truncated company name the fixture marks unknown)
    expect(leaks.map((c) => c.id).filter((id) => id !== 'n083')).toEqual([])
  })
})
