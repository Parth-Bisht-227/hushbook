// End to end on a fake in-memory IndexedDB: import the sample CSV, check dedupe on re-import,
// answer a question and check the rule is applied to that payee's transactions.
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HushbookDB } from '@/db/db'
import { answerPayee, importStatement, questionCards } from './pipeline'

const truth = JSON.parse(readFileSync('scripts/out/sample-truth.json', 'utf8')) as { transactions: unknown[] }
const csv = () => new File([readFileSync('scripts/out/sample-hdfc-style.csv')], 'sample-hdfc-style.csv', { type: 'text/csv' })

describe('import pipeline', () => {
  it('imports, dedupes on re-import, and turns answers into rules', async () => {
    const db = new HushbookDB(`test-${Math.random()}`)
    const first = await importStatement(db, csv())
    const rows = truth.transactions.length
    expect(first.added).toBe(rows)
    expect(first.auto + first.needsAi + first.questions).toBe(rows)
    expect(first.auto / rows).toBeGreaterThan(0.75) // rules and the shop list do most of the work
    expect(first.needsAi).toBeGreaterThan(0) // unknown local shops, for the on-device AI step

    const again = await importStatement(db, csv())
    expect(again.added).toBe(0)
    expect(again.duplicates).toBe(rows)

    const cards = await questionCards(db)
    console.log(cards.map((c) => `${c.payee?.displayName} ${c.direction} ×${c.count} ₹${c.total} hint=${c.hint}`).join('\n'))
    expect(cards.length).toBeGreaterThan(0)
    const top = cards[0]
    const changed = await answerPayee(db, top.payeeKey, top.hint ?? 'rent', { direction: top.direction })
    expect(changed).toBe(top.count)
    expect((await questionCards(db)).length).toBe(cards.length - 1)
    expect(await db.categories.count()).toBeGreaterThan(20)
  })
})
