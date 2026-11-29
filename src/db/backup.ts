// Backup file: every table as JSON, saved by the browser as a download. Nothing is uploaded.
import { db } from './db'

export async function exportBackup(): Promise<void> {
  const tables = Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)))
  const data = { app: 'hushbook', version: 1, exportedAt: new Date().toISOString(), tables }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `hushbook-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
