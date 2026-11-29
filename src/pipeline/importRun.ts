// The current statement import, shared by Home, Add statement and the sidebar button.
// A tiny store (useSyncExternalStore) so an import keeps running while the user moves between screens.
// Steps: read the file → (check the columns, only when the read looks wrong) → rules and the shop list
// → Gemini Nano for unknown shops (on this device) → done; People hints then run in the background.
import { useSyncExternalStore } from 'react'
import { db } from '@/db/db'
import { PasswordNeededError, readTable, ScannedPdfError, type RawTable } from '@/ingest/read'
import { guessLayout, headerSignature, looksWrong, tableToTxns, type ManualLayout, type TableResult } from '@/ingest/table'
import { getDeviceStatus } from '@/ai/device'
import { categorizeShops, prepareShops, type ShopRun } from '@/ai/shops'
import { suggestPeopleHints } from '@/ai/hints'
import { getSetting } from '@/lib/settings'
import { applyShopCategories, pendingShops, processRows, type ImportSummary } from './pipeline'
import sampleUrl from '../../scripts/out/sample-iob-style.pdf?url'

/** What happened to shops the rules didn't know. */
export type ShopsOutcome =
  | { mode: 'none' }
  | { mode: 'ran'; run: ShopRun }
  | { mode: 'waiting'; count: number } // no on-device AI: waiting for the user to approve names for Gemini

export type ImportState =
  | { phase: 'idle' }
  | { phase: 'reading'; fileName: string }
  | { phase: 'columns'; file: File; table: RawTable; layout: ManualLayout; reason: 'no-header' | 'doubtful' }
  | {
      phase: 'categorizing'
      fileName: string
      rows: number
      pages: number | null
      step: 'rules' | 'shops'
      summary?: ImportSummary
      shops?: { done: number; total: number; where: 'device' | 'cloud' }
    }
  | { phase: 'done'; summary: ImportSummary; pages: number | null; shops: ShopsOutcome }
  | { phase: 'password'; file: File; wrong: boolean }
  | { phase: 'error'; fileName: string; kind: 'scanned' | 'no-table' | 'other'; message: string }

let state: ImportState = { phase: 'idle' }
const listeners = new Set<() => void>()
const set = (s: ImportState) => {
  state = s
  listeners.forEach((l) => l())
}

export function useImport(): ImportState {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

export const resetImport = () => set({ phase: 'idle' })
/** Clear a finished import (done / error) so Add statement opens fresh. */
export const resetIfFinished = () => {
  if (state.phase === 'done' || state.phase === 'error') resetImport()
}

function fail(fileName: string, e: unknown) {
  const message = e instanceof Error ? e.message : String(e)
  const kind = /transaction table/i.test(message) ? 'no-table' : 'other'
  console.error('Import failed', e)
  set({ phase: 'error', fileName, kind, message })
}

/** A layout the user confirmed before for this bank, found by its header row. */
async function savedLayout(rows: string[][]): Promise<ManualLayout | null> {
  const sigs = rows.slice(0, 80).map(headerSignature)
  const found = await db.layouts.bulkGet(sigs.map((s) => s ?? '\u0000'))
  const i = found.findIndex(Boolean)
  return i < 0 ? null : { headerIndex: i, columns: found[i]!.columns }
}

export async function startImport(file: File, password?: string): Promise<void> {
  set({ phase: 'reading', fileName: file.name })
  let table: RawTable
  try {
    table = await readTable(file, password)
  } catch (e) {
    if (e instanceof PasswordNeededError) return set({ phase: 'password', file, wrong: e.wrongPassword })
    if (e instanceof ScannedPdfError) return set({ phase: 'error', fileName: file.name, kind: 'scanned', message: e.message })
    return fail(file.name, e)
  }
  try {
    const saved = await savedLayout(table.rows)
    let result: TableResult | null = null
    try {
      result = tableToTxns(table.rows, saved ?? undefined)
    } catch {
      result = null // no header row we know: the user picks the columns
    }
    if (!result || looksWrong(result)) {
      const layout = result ? { headerIndex: result.headerIndex, columns: result.columns } : guessLayout(table.rows)
      return set({ phase: 'columns', file, table, layout, reason: result ? 'doubtful' : 'no-header' })
    }
    await finish(file.name, table, result)
  } catch (e) {
    fail(file.name, e)
  }
}

/** "Check the columns" → Add N payments. Remembers the layout for this bank when it has a header row. */
export async function confirmColumns(layout: ManualLayout): Promise<void> {
  if (state.phase !== 'columns') return
  const { file, table } = state
  try {
    const result = tableToTxns(table.rows, layout)
    const signature = headerSignature(table.rows[layout.headerIndex])
    if (signature) await db.layouts.put({ signature, columns: layout.columns, savedAt: new Date().toISOString() })
    await finish(file.name, table, result)
  } catch (e) {
    fail(file.name, e)
  }
}

async function finish(fileName: string, table: RawTable, result: TableResult) {
  const base = { phase: 'categorizing', fileName, rows: result.txns.length, pages: table.pages } as const
  set({ ...base, step: 'rules' })
  const summary = await processRows(db, result.txns, { fileName, format: table.format, warnings: result.warnings })
  let shops: ShopsOutcome = { mode: 'none' }
  if (summary.needsAi > 0) {
    const { send, unusable } = prepareShops(await pendingShops(db))
    // names that are only codes ("AB123456") can't be categorized by anyone: leave them for the user
    await applyShopCategories(db, unusable.map((p) => ({ payeeKey: p.payeeKey, categoryId: null })), 'on_device')
    if (send.length) {
      const onDevice = (await getDeviceStatus()) === 'available'
      if (onDevice || getSetting('allowShopNames')) {
        const where = onDevice ? 'device' : 'cloud'
        const cats = await db.categories.toArray()
        const run = await categorizeShops(send, cats, (done, total) =>
          set({ ...base, step: 'shops', summary, shops: { done, total, where } }),
        )
        shops = { mode: 'ran', run }
      } else shops = { mode: 'waiting', count: send.length }
    }
  }
  set({ phase: 'done', summary, pages: table.pages, shops })
  void suggestPeopleHints() // Gemini Nano, on this device only; People updates when it's done
}

/** The synthetic sample statement (IOB-style PDF), bundled with the app. */
export async function startSampleImport(): Promise<void> {
  set({ phase: 'reading', fileName: 'sample-statement.pdf' })
  const blob = await (await fetch(sampleUrl)).blob()
  await startImport(new File([blob], 'sample-statement.pdf', { type: 'application/pdf' }))
}

export const STATEMENT_ACCEPT = '.pdf,.csv,.xls,.xlsx,.ods,application/pdf,text/csv'
