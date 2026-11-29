// The local database: IndexedDB in this browser, via Dexie. Nothing here is ever uploaded.
import Dexie, { type EntityTable } from 'dexie'
import type { Channel, Direction, PayeeKind } from '@/core/types'
import type { CategorySource } from '@/categorize/categorize'
import { DEFAULT_CATEGORIES, type Category } from '@/categorize/categories'

export type Txn = {
  id?: number
  dedupeKey: string
  importId: number | null // null = added by hand
  date: string
  amount: number
  direction: Direction
  balance: number | null
  narration: string
  refColumn: string | null
  // parsed
  channel: Channel
  ref: string | null
  counterpartyName: string | null
  vpa: string | null
  note: string | null
  reversal: boolean
  parseConfidence: 'high' | 'low'
  // payee + category
  payeeKey: string | null
  payeeKind: PayeeKind | null
  categoryId: string | null
  status: 'done' | 'ai' | 'ask' // ask = waiting for the user's answer
  source: CategorySource | null
  hint: string | null
}

export type Payee = {
  key: string
  displayName: string
  kind: PayeeKind
  vpa: string | null
  alias: string | null // what the user calls them ("Landlord"); shown instead of the raw name
  skipped?: boolean // "Skip for now" on the question card
}

export type Rule = { id?: number; payeeKey: string; direction?: Direction; categoryId: string; createdAt: string }
export type ImportRecord = { id?: number; fileName: string; format: string; rowCount: number; added: number; importedAt: string }
export type Receipt = {
  id?: number
  time: string
  feature: 'categorize' | 'ask'
  inferenceSource: 'on_device' | 'in_cloud'
  payloadPreview: string // exactly what was sent (cloud) or processed (device)
  bytes: number
}

export class HushbookDB extends Dexie {
  transactions!: EntityTable<Txn, 'id'>
  payees!: EntityTable<Payee, 'key'>
  categories!: EntityTable<Category, 'id'>
  rules!: EntityTable<Rule, 'id'>
  imports!: EntityTable<ImportRecord, 'id'>
  receipts!: EntityTable<Receipt, 'id'>

  constructor(name = 'hushbook') {
    super(name)
    this.version(1).stores({
      transactions: '++id, &dedupeKey, importId, date, payeeKey, categoryId, status',
      payees: '&key, kind',
      categories: '&id, type',
      rules: '++id, payeeKey',
      imports: '++id, importedAt',
      receipts: '++id, time',
    })
    // v2: new default categories (Bonus, Gifts Received) for databases created before them
    this.version(2).upgrade(async (tx) => {
      const have = new Set(await tx.table('categories').toCollection().primaryKeys())
      await tx.table('categories').bulkAdd(DEFAULT_CATEGORIES.filter((c) => !have.has(c.id)))
    })
    // v3: renamed defaults ("Household Help" → "Help & Services") for databases created before
    this.version(3).upgrade(async (tx) => {
      for (const c of DEFAULT_CATEGORIES) await tx.table('categories').update(c.id, { name: c.name, emoji: c.emoji })
    })
    this.on('populate', (tx) => tx.table('categories').bulkAdd(DEFAULT_CATEGORIES))
  }
}

export const db = new HushbookDB()
