// Backup → restore round trip on a fake in-memory IndexedDB (synthetic sample only).
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { db } from './db'
import { readBackup, restoreBackup } from './backup'
import { importStatement } from '@/pipeline/pipeline'

describe('backup', () => {
  it('restores exactly what was exported, and rejects other files', async () => {
    await importStatement(db, new File([readFileSync('scripts/out/sample-hdfc-style.csv')], 'sample.csv', { type: 'text/csv' }))
    const before = await db.transactions.count()
    const tables = Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)))
    const file = new File([JSON.stringify({ app: 'hushbook', version: 1, exportedAt: '2026-11-30T00:00:00Z', tables })], 'b.json')

    await db.transactions.clear()
    const info = await readBackup(file)
    expect(info.entries).toBe(before)
    await restoreBackup(info)
    expect(await db.transactions.count()).toBe(before)

    await expect(readBackup(new File(['{"app":"other"}'], 'x.json'))).rejects.toThrow(/isn't a Hushbook backup/)
    await expect(readBackup(new File(['not json'], 'x.json'))).rejects.toThrow()
  })
})
