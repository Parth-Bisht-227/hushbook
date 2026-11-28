// End to end on a fake in-memory IndexedDB: import the sample CSV, check dedupe on re-import,
// answer a question and check the rule is applied to that payee's transactions.
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HushbookDB } from '@/db/db'
import { answerPayee, importStatement, questionCards } from './pipeline'

const csv = () => new File([readFileSync('scripts/out/sample-hdfc-style.csv')], 'sample-hdfc-style.csv', { type: 'text/csv' })

describe('import pipeline', () => {
  it('imports, dedupes on re-import, and turns answers into rules', async () => {
    const db = new HushbookDB(`test-${Math.random()}`)
    const first = await importStatement(db, csv())
    console.log('first import', first)
    expect(first.added).toBe(276)
    expect(first.auto).toBe(242)

    const again = await importStatement(db, csv())
    expect(again.added).toBe(0)
    expect(again.duplicates).toBe(276)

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
