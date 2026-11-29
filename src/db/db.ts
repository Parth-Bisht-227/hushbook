// The local database: IndexedDB in this browser, via Dexie. Nothing here is ever uploaded.
import Dexie, { type EntityTable } from 'dexie'
import type { Channel, Direction, PayeeKind } from '@/core/types'
import type { CategorySource } from '@/categorize/categorize'
import type { AskMessage } from '@/ask/session'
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
  // a shop's category from AI, by its sanitized name (applied to its future payments too)
  categoryId?: string
  categoryBy?: 'on_device' | 'in_cloud' | 'user'
  aiTried?: boolean // the AI was asked and wasn't sure: don't ask again
  // Gemini Nano's suggested answer for a question card, per direction ('unsure' = no clue)
  aiHints?: Partial<Record<Direction, string>>
}

export type Rule = { id?: number; payeeKey: string; direction?: Direction; categoryId: string; createdAt: string }
export type ImportRecord = { id?: number; fileName: string; format: string; rowCount: number; added: number; importedAt: string }
export type Receipt = {
  id?: number
  time: string
  feature: 'categorize' | 'hints' | 'summary' | 'ask'
  inferenceSource: 'on_device' | 'in_cloud'
  payloadPreview: string // exactly what was sent (cloud) or processed (device)
  items?: string[] // the strings that matter in the payload (shop names, the question, each total)
  bytes: number
}

/** A statement layout the user confirmed in "Check the columns", found again by its header row. */
/** An Ask conversation, kept on this device. `history` is what Gemini saw (people as stand-ins);
 *  `labels` keeps the same stand-ins when the chat is continued after a reload. */
export type ChatRecord = {
  id?: number
  title: string
  createdAt: string
  updatedAt: string
  messages: AskMessage[]
  history: unknown[] // firebase/ai Content[] (kept loose: Dexie's update types can't map it)
  labels: [string, string][]
}
export type Layout = { signature: string; columns: Partial<Record<string, number>>; savedAt: string }

export class HushbookDB extends Dexie {
  transactions!: EntityTable<Txn, 'id'>
  payees!: EntityTable<Payee, 'key'>
  categories!: EntityTable<Category, 'id'>
  rules!: EntityTable<Rule, 'id'>
  imports!: EntityTable<ImportRecord, 'id'>
  receipts!: EntityTable<Receipt, 'id'>
  layouts!: EntityTable<Layout, 'signature'>
  chats!: EntityTable<ChatRecord, 'id'>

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
    // v4: remembered column layouts ("Check the columns")
    this.version(4).stores({ layouts: '&signature' })
    // v5: index UPI references, so a payment already read from another source (bank / Paytm) is skipped
    this.version(5).stores({ transactions: '++id, &dedupeKey, importId, date, payeeKey, categoryId, status, ref' })
    // v6: "Refunds & Reversals" (bank verification credits, refunds) for databases created before
    this.version(6).upgrade(async (tx) => {
      const have = new Set(await tx.table('categories').toCollection().primaryKeys())
      await tx.table('categories').bulkAdd(DEFAULT_CATEGORIES.filter((c) => !have.has(c.id)))
    })
    // v7: Ask chats survive a reload
    this.version(7).stores({ chats: '++id, updatedAt' })
    this.on('populate', (tx) => tx.table('categories').bulkAdd(DEFAULT_CATEGORIES))
  }
}

export const db = new HushbookDB()
