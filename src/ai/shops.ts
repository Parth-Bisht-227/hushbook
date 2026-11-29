// AI step 1: categorize shops the rules didn't know, by their sanitized NAME only.
// Model: sanitizedModel (PREFER_ON_DEVICE). It is called only when Gemini Nano is ready on this
// device, or after the user approved these exact names in the Privacy Preview, so the SDK's
// automatic cloud fallback never sends anything the user hasn't seen.
import { Schema } from 'firebase/ai'
import type { Category } from '@/categorize/categories'
import { sanitizeShopName } from './sanitize'
import { db } from '@/db/db'
import { applyShopCategories, type PendingShop } from '@/pipeline/pipeline'
import { sanitizedModel } from './models'
import { logReceipt } from './receipt'
import { queued } from './queue'

export { sanitizeShopName }

// Each request repeats the category list, and on-device the prompt is the slow part: one request
// for a typical statement's shops (well inside Gemini Nano's input limit).
const BATCH = 25
const NOT_FOR_AI = new Set(['cash', 'other-expense', 'other-income', 'fees', 'taxes', 'emi', 'card-bill'])

export type ShopToSend = PendingShop & { name: string }

/** Split pending shops into the ones whose name can be used and the ones with no usable name. */
export function prepareShops(pending: PendingShop[]): { send: ShopToSend[]; unusable: PendingShop[] } {
  const send: ShopToSend[] = []
  const unusable: PendingShop[] = []
  for (const p of pending) {
    const name = sanitizeShopName(p.displayName)
    if (name) send.push({ ...p, name })
    else unusable.push(p)
  }
  return { send, unusable }
}

const SYSTEM =
  'You categorize Indian shop and business names from a bank statement. For each numbered name, pick the ' +
  'category id that fits best. Use "unsure" when the name does not say what the business sells. Reply only with JSON.'

function choices(cats: Category[], income: boolean) {
  return cats.filter((c) => (income ? c.type === 'income' : c.type === 'expense') && !NOT_FOR_AI.has(c.id))
}

// What each default category covers, so the model doesn't put every unclear shop in "Shopping".
// Generic words only; categories the user made keep just their name.
const COVERS: Record<string, string> = {
  food: 'restaurants, cafes, sweets, bakeries, food delivery',
  groceries: 'kirana, supermarkets, milk, vegetables, fruit',
  shopping: 'clothes, shoes, gadgets, home goods, gifts, online stores',
  transport: 'cabs, autos, metro, bus, parking, tolls, vehicle and cycle repairs',
  fuel: 'petrol pumps, CNG, EV charging',
  travel: 'flights, trains, hotels, travel agents',
  utilities: 'electricity, water, gas cylinders',
  mobile: 'recharges, broadband, DTH',
  entertainment: 'movies, events, streaming, games',
  software: 'apps, subscriptions, cloud tools, co-working',
  health: 'pharmacies, clinics, hospitals, labs, dentists, opticians',
  education: 'schools, coaching, courses, books, stationery',
  personal: 'salons, spas, gyms, cosmetics',
  'household-help': 'laundry, dry cleaning, tailors, repairs, plumbers, electricians, pest control, courier',
  gifts: 'donations, temples, charities',
  insurance: 'insurance premiums',
  rent: 'rent, PG, hostel',
  family: 'money for family',
  salary: 'pay from an employer',
  interest: 'bank interest',
  bonus: 'bonus or incentive pay',
  dividends: 'dividends from shares',
}

/** The exact text of one request. */
function shopPrompt(names: string[], cats: Category[], income: boolean): string {
  const list = choices(cats, income).map((c) => `${c.id} = ${c.name}${COVERS[c.id] ? `: ${COVERS[c.id]}` : ''}`)
  return `Categories:\n${list.join('\n')}\n\nNames:\n${names.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
}

function batchesOf(shops: ShopToSend[]) {
  const out: { income: boolean; shops: ShopToSend[]; names: string[] }[] = []
  for (const income of [false, true]) {
    const group = shops.filter((s) => s.income === income)
    for (let i = 0; i < group.length; i += BATCH) {
      const part = group.slice(i, i + BATCH)
      // one name may cover several payees (the same shop under two UPI IDs): send it once
      out.push({ income, shops: part, names: [...new Set(part.map((s) => s.name))] })
    }
  }
  return out
}

/** Everything that would be sent for these shops, exactly, for the Privacy Preview. */
export function shopPayload(shops: ShopToSend[], cats: Category[]): string {
  return batchesOf(shops)
    .map((b) => `${SYSTEM}\n\n${shopPrompt(b.names, cats, b.income)}`)
    .join('\n\n---\n\n')
}

function modelFor(cats: Category[], income: boolean) {
  const ids = [...choices(cats, income).map((c) => c.id), 'unsure']
  const jsonSchema = {
    type: 'object',
    properties: {
      results: {
        type: 'array',
        items: {
          type: 'object',
          properties: { n: { type: 'integer' }, category: { type: 'string', enum: ids } },
          required: ['n', 'category'],
        },
      },
    },
    required: ['results'],
  }
  const schema = Schema.object({
    properties: {
      results: Schema.array({
        items: Schema.object({ properties: { n: Schema.integer(), category: Schema.enumString({ enum: ids }) } }),
      }),
    },
  })
  return sanitizedModel({ schema, jsonSchema, system: SYSTEM })
}

export type ShopRun = {
  source: 'on_device' | 'in_cloud' | null
  categorized: number // shops that got a category
  unsure: number
  failed: number // shops in batches that errored (they stay waiting)
  payments: number // payments that got a category
  // what the AI chose for each name sent (payeeKeys: the shops with that name, so the user can pick for unsure ones)
  answers: { name: string; categoryId: string | null; payeeKeys: string[]; income: boolean }[]
}

export async function categorizeShops(
  shops: ShopToSend[],
  cats: Category[],
  onProgress?: (done: number, total: number) => void,
): Promise<ShopRun> {
  const run: ShopRun = { source: null, categorized: 0, unsure: 0, failed: 0, payments: 0, answers: [] }
  const sentNames: string[] = []
  const payloads: string[] = []
  let done = 0
  onProgress?.(0, shops.length)
  for (const batch of batchesOf(shops)) {
    const text = shopPrompt(batch.names, cats, batch.income)
    try {
      const result = await queued(() => modelFor(cats, batch.income).generateContent(text), 90_000)
      const source = result.response.inferenceSource === 'in_cloud' ? 'in_cloud' : 'on_device'
      run.source ??= source
      sentNames.push(...batch.names)
      payloads.push(`${SYSTEM}\n\n${text}`)
      const parsed = JSON.parse(result.response.text()) as { results?: { n: number; category: string }[] }
      const valid = new Set(choices(cats, batch.income).map((c) => c.id))
      const byName = new Map<string, string>()
      for (const r of parsed.results ?? []) {
        const name = batch.names[r.n - 1]
        if (name && valid.has(r.category)) byName.set(name, r.category)
      }
      run.answers.push(
        ...batch.names.map((name) => ({
          name,
          categoryId: byName.get(name) ?? null,
          payeeKeys: batch.shops.filter((s) => s.name === name).map((s) => s.payeeKey),
          income: batch.income,
        })),
      )
      const answers = batch.shops.map((s) => ({ payeeKey: s.payeeKey, categoryId: byName.get(s.name) ?? null }))
      run.payments += await applyShopCategories(db, answers, source)
      run.categorized += answers.filter((a) => a.categoryId).length
      run.unsure += answers.filter((a) => !a.categoryId).length
    } catch (e) {
      console.warn('Shop categorization failed for a batch', e)
      run.failed += batch.shops.length
    }
    done += batch.shops.length
    onProgress?.(done, shops.length)
  }
  if (run.source) {
    await logReceipt({
      feature: 'categorize',
      inferenceSource: run.source,
      // the exact text; for on-device runs it never left this browser
      payloadPreview: payloads.join('\n\n---\n\n'),
      items: sentNames,
    })
  }
  return run
}
