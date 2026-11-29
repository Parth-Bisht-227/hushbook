// The Privacy Receipt: every AI run is logged here, with where it ran and how many bytes it used.
// Cloud entries keep the exact payload that was sent; on-device entries only describe what was read.
import { db, type Receipt } from '@/db/db'

export const byteSize = (s: string) => new TextEncoder().encode(s).length

export async function logReceipt(r: Omit<Receipt, 'id' | 'time' | 'bytes'> & { bytes?: number }): Promise<void> {
  await db.receipts.add({ ...r, time: new Date().toISOString(), bytes: r.bytes ?? byteSize(r.payloadPreview) })
}
