// Backup file: every table as JSON, saved by the browser as a download. Nothing is uploaded.
// Restore reads such a file back (replacing what's here); Clear deletes everything in this browser.
import { db } from './db'
import { DEFAULT_CATEGORIES } from '@/categorize/categories'

const SETTINGS_PREFIX = 'hushbook-'

export async function exportBackup(): Promise<void> {
  const tables = Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)))
  const data = { app: 'hushbook', version: 1, exportedAt: new Date().toISOString(), tables }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  // local date and time, so each backup has its own name: hushbook-backup-2026-11-30-1415.json
  const now = new Date()
  const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
  a.download = `hushbook-backup-${now.toLocaleDateString('en-CA')}-${hhmm}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export type BackupInfo = { exportedAt: string; entries: number; tables: Record<string, unknown[]> }

/** Read and check a backup file (nothing is changed yet). */
export async function readBackup(file: File): Promise<BackupInfo> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error("This file isn't a Hushbook backup (it isn't JSON).")
  }
  const d = data as { app?: string; exportedAt?: string; tables?: Record<string, unknown[]> }
  if (d?.app !== 'hushbook' || !d.tables || typeof d.tables !== 'object') throw new Error("This file isn't a Hushbook backup.")
  const known = new Set(db.tables.map((t) => t.name))
  const tables = Object.fromEntries(Object.entries(d.tables).filter(([name, rows]) => known.has(name) && Array.isArray(rows)))
  return { exportedAt: d.exportedAt ?? '', entries: (tables.transactions ?? []).length, tables }
}

/** Replace everything in this browser with the backup's contents. */
export async function restoreBackup(info: BackupInfo): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear()
      const rows = info.tables[t.name]
      if (rows?.length) await t.bulkPut(rows as never[])
    }
  })
}

/** Delete every entry, answer, receipt and setting in this browser.
 *  Empties the tables instead of deleting the database: deleting has to wait until every other
 *  Hushbook tab or installed window lets go of it (a frozen background tab never does), and every
 *  page waits behind it, so the app looked stuck. Clearing works right away. */
export async function clearEverything(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
    await db.categories.bulkAdd(DEFAULT_CATEGORIES)
  })
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(SETTINGS_PREFIX)) localStorage.removeItem(k)
  } catch {
    /* fine */
  }
}
