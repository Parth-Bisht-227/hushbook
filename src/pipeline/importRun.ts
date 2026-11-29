// The current statement import, shared by Home, Add statement and the sidebar button.
// A tiny store (useSyncExternalStore) so an import keeps running while the user moves between screens.
import { useSyncExternalStore } from 'react'
import { db } from '@/db/db'
import { PasswordNeededError, readStatement, ScannedPdfError } from '@/ingest/read'
import { processRows, type ImportSummary } from './pipeline'
import sampleUrl from '../../scripts/out/sample-iob-style.pdf?url'

export type ImportState =
  | { phase: 'idle' }
  | { phase: 'reading'; fileName: string }
  | { phase: 'categorizing'; fileName: string; rows: number; pages: number | null }
  | { phase: 'done'; summary: ImportSummary; pages: number | null }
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

export async function startImport(file: File, password?: string): Promise<void> {
  set({ phase: 'reading', fileName: file.name })
  try {
    const read = await readStatement(file, password)
    set({ phase: 'categorizing', fileName: file.name, rows: read.txns.length, pages: read.pages })
    const summary = await processRows(db, read.txns, { fileName: file.name, format: read.format, warnings: read.warnings })
    set({ phase: 'done', summary, pages: read.pages })
  } catch (e) {
    if (e instanceof PasswordNeededError) return set({ phase: 'password', file, wrong: e.wrongPassword })
    if (e instanceof ScannedPdfError) return set({ phase: 'error', fileName: file.name, kind: 'scanned', message: e.message })
    const message = e instanceof Error ? e.message : String(e)
    const kind = /transaction table/i.test(message) ? 'no-table' : 'other'
    console.error('Import failed', e)
    set({ phase: 'error', fileName: file.name, kind, message })
  }
}

/** The synthetic sample statement (IOB-style PDF), bundled with the app. */
export async function startSampleImport(): Promise<void> {
  set({ phase: 'reading', fileName: 'sample-statement.pdf' })
  const blob = await (await fetch(sampleUrl)).blob()
  await startImport(new File([blob], 'sample-statement.pdf', { type: 'application/pdf' }))
}

export const STATEMENT_ACCEPT = '.pdf,.csv,.xls,.xlsx,.ods,application/pdf,text/csv'
