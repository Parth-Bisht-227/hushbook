// Import pipeline: file → rows → parse → payee → category → saved locally.
// Re-importing the same statement adds nothing (dedupe keys). Answers become rules that are
// applied to every past and future transaction of that payee.
import type { Direction, RawTxn } from '@/core/types'
import { parseNarration } from '@/parse/narration'
import { classifyPayee } from '@/categorize/payee'
import { categorize } from '@/categorize/categorize'
import { dedupeKey } from '@/ingest/table'
import { readStatement } from '@/ingest/read'
import type { HushbookDB, Payee, Rule, Txn } from '@/db/db'
import type { Category } from '@/categorize/categories'

export type ImportSummary = {
  fileName: string
  format: string
  rows: number
  added: number
  duplicates: number
  auto: number // categorised by rules / dictionary / keywords
  needsAi: number // unknown businesses: the AI may categorise their names
  questions: number // transactions waiting for the user's answer
  questionPayees: number // …grouped into this many question cards
  warnings: string[]
}

export async function processRows(
  db: HushbookDB,
  raw: RawTxn[],
  meta: { fileName: string; format: string; warnings?: string[] },
): Promise<ImportSummary> {
  const rules = await db.rules.toArray()
  const existing = new Set(
    (await db.transactions.where('dedupeKey').anyOf(raw.map(dedupeKey)).toArray()).map((t) => t.dedupeKey),
  )
  const fresh = raw.filter((r) => !existing.has(dedupeKey(r)))

  return db.transaction('rw', [db.transactions, db.payees, db.imports], async () => {
    const importId = await db.imports.add({
      fileName: meta.fileName,
      format: meta.format,
      rowCount: raw.length,
      added: fresh.length,
      importedAt: new Date().toISOString(),
    })
    const payees = new Map<string, Payee>()
    const txns: Txn[] = fresh.map((r) => {
      const p = parseNarration(r.narration, r.direction)
      if (!p.ref && r.refColumn && /^\d{12}$/.test(r.refColumn)) p.ref = r.refColumn
      const payee = classifyPayee(p)
      const result = categorize(p, payee, rules)
      if (payee.key && payee.kind && !payees.has(payee.key)) {
        payees.set(payee.key, { key: payee.key, displayName: payee.displayName ?? payee.key, kind: payee.kind, vpa: p.vpa, alias: null })
      }
      return {
        dedupeKey: dedupeKey(r),
        importId: importId as number,
        date: r.date,
        amount: r.amount,
        direction: r.direction,
        balance: r.balance,
        narration: r.narration,
        refColumn: r.refColumn,
        channel: p.channel,
        ref: p.ref,
        counterpartyName: p.counterpartyName,
        vpa: p.vpa,
        note: p.note,
        reversal: p.reversal,
        parseConfidence: p.confidence,
        payeeKey: payee.key,
        payeeKind: payee.kind,
        categoryId: result.status === 'done' ? result.categoryId : null,
        status: result.status,
        source: result.status === 'done' ? result.source : null,
        hint: result.status === 'done' ? null : result.hint,
      }
    })
    await db.transactions.bulkAdd(txns)
    // keep user aliases / skip flags on payees we already know
    const known = new Set((await db.payees.bulkGet([...payees.keys()])).filter(Boolean).map((p) => p!.key))
    await db.payees.bulkAdd([...payees.values()].filter((p) => !known.has(p.key)))

    const asks = txns.filter((t) => t.status === 'ask')
    return {
      fileName: meta.fileName,
      format: meta.format,
      rows: raw.length,
      added: txns.length,
      duplicates: raw.length - fresh.length,
      auto: txns.filter((t) => t.status === 'done').length,
      needsAi: txns.filter((t) => t.status === 'ai').length,
      questions: asks.length,
      questionPayees: new Set(asks.map((t) => t.payeeKey ?? t.dedupeKey)).size,
      warnings: meta.warnings ?? [],
    }
  })
}

export async function importStatement(db: HushbookDB, file: File, password?: string): Promise<ImportSummary> {
  const read = await readStatement(file, password)
  return processRows(db, read.txns, { fileName: file.name, format: read.format, warnings: read.warnings })
}

/** The user's answer for a payee → a rule, applied to all its transactions (past and future). */
export async function answerPayee(
  db: HushbookDB,
  payeeKey: string,
  categoryId: string,
  opts: { direction?: Direction; alias?: string } = {},
): Promise<number> {
  return db.transaction('rw', [db.rules, db.transactions, db.payees], async () => {
    await db.rules.add({ payeeKey, categoryId, direction: opts.direction, createdAt: new Date().toISOString() })
    await db.payees.update(payeeKey, { skipped: false, ...(opts.alias ? { alias: opts.alias } : {}) })
    // the hint is kept so Undo can bring the question card back as it was
    return db.transactions
      .where('payeeKey')
      .equals(payeeKey)
      // payments the user answered one by one (a gift, a bonus) keep their own category
      .filter((t) => t.source !== 'user' && (!opts.direction || t.direction === opts.direction))
      .modify({ categoryId, status: 'done', source: 'rule' })
  })
}

/** Undo an answer: remove the rule and put that payee's payments back into the question list. */
export async function undoRule(db: HushbookDB, ruleId: number): Promise<void> {
  await db.transaction('rw', [db.rules, db.transactions], async () => {
    const rule = await db.rules.get(ruleId)
    if (!rule) return
    await db.rules.delete(ruleId)
    await db.transactions
      .where('payeeKey')
      .equals(rule.payeeKey)
      .filter((t) => t.source === 'rule' && (!rule.direction || t.direction === rule.direction))
      .modify({ categoryId: null, status: 'ask', source: null })
  })
}

/** One payment answered on its own (a gift, a bonus): it leaves the question card; no rule is made. */
export async function answerTxn(db: HushbookDB, txnId: number, categoryId: string): Promise<void> {
  await db.transactions.update(txnId, { categoryId, status: 'done', source: 'user' })
}

/** A custom category made while answering. Returns its id. */
export async function addCategory(db: HushbookDB, name: string, type: Category['type']): Promise<string> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category'
  let id = `c-${slug}`
  for (let n = 2; await db.categories.get(id); n++) id = `c-${slug}-${n}`
  await db.categories.add({ id, name: name.trim(), type, emoji: '🏷️', custom: true })
  return id
}

/** "Skip for now": the card moves to the end of the queue. */
export async function skipPayee(db: HushbookDB, payeeKey: string): Promise<void> {
  await db.payees.update(payeeKey, { skipped: true })
}

/** Answered people, newest answer first (the People screen's "Answered" panel). */
export type AnsweredRow = { rule: Rule; payee: Payee | undefined; count: number; total: number }

export async function answeredPeople(db: HushbookDB): Promise<AnsweredRow[]> {
  const rules = (await db.rules.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return Promise.all(
    rules.map(async (rule) => {
      const txns = await db.transactions
        .where('payeeKey')
        .equals(rule.payeeKey)
        .filter((t) => !rule.direction || t.direction === rule.direction)
        .toArray()
      return { rule, payee: await db.payees.get(rule.payeeKey), count: txns.length, total: txns.reduce((s, t) => s + t.amount, 0) }
    }),
  )
}

/** One question card per payee, biggest money first ("5 answers cover 80% of unclear money"). */
export type QuestionCard = {
  payeeKey: string
  payee: Payee | undefined
  direction: Direction
  count: number
  total: number
  firstDate: string
  lastDate: string
  latest: Pick<Txn, 'id' | 'date' | 'amount' | 'note'>[]
  all: Pick<Txn, 'id' | 'date' | 'amount' | 'note'>[]
  notes: string[] // distinct UPI notes, most recent first
  hint: string | null
  skipped: boolean
}

export async function questionCards(db: HushbookDB): Promise<QuestionCard[]> {
  const asks = await db.transactions.where('status').equals('ask').toArray()
  const groups = new Map<string, Txn[]>()
  for (const t of asks) {
    const key = `${t.payeeKey ?? t.dedupeKey}|${t.direction}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  const payees = new Map((await db.payees.toArray()).map((p) => [p.key, p]))
  const cards = [...groups.values()].map((list): QuestionCard => {
    const sorted = list.sort((a, b) => b.date.localeCompare(a.date))
    const hints = sorted.map((t) => t.hint).filter(Boolean) as string[]
    const topHint = hints.sort((a, b) => hints.filter((h) => h === b).length - hints.filter((h) => h === a).length)[0] ?? null
    const key = sorted[0].payeeKey ?? sorted[0].dedupeKey
    return {
      payeeKey: key,
      payee: payees.get(key),
      direction: sorted[0].direction,
      count: list.length,
      total: list.reduce((s, t) => s + t.amount, 0),
      firstDate: sorted[sorted.length - 1].date,
      lastDate: sorted[0].date,
      latest: sorted.slice(0, 3).map(({ id, date, amount, note }) => ({ id, date, amount, note })),
      all: sorted.map(({ id, date, amount, note }) => ({ id, date, amount, note })),
      notes: [...new Set(sorted.map((t) => t.note?.trim()).filter((n): n is string => !!n))],
      hint: topHint,
      skipped: !!payees.get(key)?.skipped,
    }
  })
  // skipped cards go last; otherwise biggest money first
  return cards.sort((a, b) => Number(a.skipped) - Number(b.skipped) || b.total - a.total)
}
