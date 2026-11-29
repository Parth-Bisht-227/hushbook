// One-time Gemini Nano download, started from a click ("Turn on on-device AI").
// Shared state so Home's card and the header chip show the same progress.
import { useSyncExternalStore } from 'react'
import { deviceProbeModel } from './models'

export type DownloadState = { phase: 'idle' } | { phase: 'running'; percent: number } | { phase: 'failed'; message: string }

let state: DownloadState = { phase: 'idle' }
const listeners = new Set<() => void>()
const set = (s: DownloadState) => {
  state = s
  listeners.forEach((l) => l())
}

export const useDownload = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )

/** Must be called from a user gesture: Chrome only allows the download after one. */
export async function turnOnDeviceAi(): Promise<boolean> {
  if (state.phase === 'running') return false
  set({ phase: 'running', percent: 0 })
  try {
    await deviceProbeModel().initializeDeviceModel((p) => set({ phase: 'running', percent: Math.round(p * 100) }))
    set({ phase: 'idle' })
    return true
  } catch (e) {
    set({ phase: 'failed', message: e instanceof Error ? e.message : String(e) })
    return false
  }
}
