// Entries added by hand (cash, a payment not worth a statement upload) and edits to any entry.
import { db, type Txn } from '@/db/db'
import type { Direction } from '@/core/types'
import { answerPayee } from '@/pipeline/pipeline'

export type ManualInput = { date: string; amount: number; direction: Direction; description: string; categoryId: string | null; note: string }

// hand-made entries always have a category (never a People question): "Other" when none was picked
const categoryOf = (m: ManualInput) => m.categoryId ?? (m.direction === 'credit' ? 'other-income' : 'other-expense')

export async function addManualEntry(m: ManualInput): Promise<number> {
  const t: Txn = {
    dedupeKey: `manual:${crypto.randomUUID()}`,
    importId: null, // null = added by hand
    date: m.date,
    amount: Math.abs(m.amount),
    direction: m.direction,
    balance: null,
    narration: m.description.trim(),
    refColumn: null,
    channel: 'OTHER',
    ref: null,
    counterpartyName: m.description.trim(),
    vpa: null,
    note: m.note.trim() || null,
    reversal: false,
    parseConfidence: 'high',
    payeeKey: null,
    payeeKind: null,
    categoryId: categoryOf(m),
    status: 'done',
    source: 'user',
    hint: null,
  }
  return (await db.transactions.add(t)) as number
}

export async function updateManualEntry(id: number, m: ManualInput): Promise<void> {
  await db.transactions.update(id, {
    date: m.date,
    amount: Math.abs(m.amount),
    direction: m.direction,
    narration: m.description.trim(),
    counterpartyName: m.description.trim(),
    note: m.note.trim() || null,
    categoryId: categoryOf(m),
    status: 'done',
    source: 'user',
  })
}

/** A new category for one entry, or (allPayee) for every payment to/from that payee, as a rule. */
export async function recategorize(t: Txn, categoryId: string, allPayee: boolean): Promise<number> {
  if (allPayee && t.payeeKey) return answerPayee(db, t.payeeKey, categoryId, { direction: t.direction })
  await db.transactions.update(t.id!, { categoryId, status: 'done', source: 'user' })
  return 1
}

export async function deleteEntry(id: number): Promise<void> {
  await db.transactions.delete(id)
}
