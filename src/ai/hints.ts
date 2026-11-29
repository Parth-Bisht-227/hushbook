// AI step 2: Gemini Nano suggests an answer for question cards that the code found no clue for.
// It reads people's names, UPI notes and the payment pattern: raw statement data, so the model is
// rawTextModel (ONLY_ON_DEVICE). With no on-device model this step simply doesn't run: nothing is
// ever sent to the cloud about people. The suggestion is only shown; the user still answers.
import { useSyncExternalStore } from 'react'
import { db } from '@/db/db'
import type { Direction } from '@/core/types'
import { rupees } from '@/lib/format'
import { questionCards, type QuestionCard } from '@/pipeline/pipeline'
import { getDeviceStatus } from './device'
import { rawTextModel } from './models'
import { logReceipt, byteSize } from './receipt'
import { queued } from './queue'

const BATCH = 5
const MAX_CARDS = 15

const CHOICES: Record<Direction, Record<string, string>> = {
  debit: {
    rent: 'rent, PG or hostel paid to a landlord',
    'household-help': 'a maid, cook, driver, tutor or repairs',
    family: 'money sent to family',
    friends: 'friends: splitting a bill, lending or paying back',
    self: "a transfer to the person's own other account",
    food: 'food, tea or snacks bought from a small vendor',
    groceries: 'milk, vegetables or groceries from a small vendor',
    transport: 'an auto, cab or other ride',
    education: 'fees, tuition or coaching',
    gifts: 'a gift or donation',
  },
  credit: {
    'from-family': 'money from family',
    friends: 'a friend paying back or splitting',
    salary: 'salary, freelance or other pay for work',
    self: "a transfer from the person's own other account",
    'gifts-received': 'a gift',
  },
}

const SYSTEM =
  'You help someone sort payments in their own bank statement. For each numbered payee, guess what the ' +
  'payments were most likely for, from the name, the UPI notes and the pattern of amounts and dates. ' +
  'Pick one id from the choices, or "unsure" when there is no real clue. Reply only with JSON.'

function pattern(c: QuestionCard): string {
  const amounts = c.all.map((t) => t.amount)
  const min = Math.min(...amounts)
  const max = Math.max(...amounts)
  const verb = c.direction === 'debit' ? 'paid' : 'received money'
  const times = c.count === 1 ? 'once' : `${c.count} times`
  const size = c.count === 1 || max <= min * 1.1 ? `${rupees(Math.round(max))}${c.count > 1 ? ' each' : ''}` : `${rupees(min)} to ${rupees(max)}`
  const days = c.all.map((t) => Number(t.date.slice(8, 10)))
  const monthly = c.count >= 2 && Math.max(...days) - Math.min(...days) <= 4 ? `, around day ${days[0]} of the month` : ''
  const notes = c.notes.length ? ` · notes: ${c.notes.slice(0, 3).map((n) => `"${n}"`).join(', ')}` : ''
  return `${verb} ${times}, ${size}${monthly}${notes}`
}

function prompt(cards: QuestionCard[], direction: Direction): string {
  const choices = Object.entries(CHOICES[direction]).map(([id, text]) => `${id} = ${text}`)
  const lines = cards.map((c, i) => `${i + 1}. ${c.payee?.displayName ?? 'Someone'} · ${pattern(c)}`)
  return `Choices:\n${choices.join('\n')}\n\nPayees:\n${lines.join('\n')}`
}

function modelFor(direction: Direction) {
  const ids = [...Object.keys(CHOICES[direction]), 'unsure']
  return rawTextModel({
    system: SYSTEM,
    jsonSchema: {
      type: 'object',
      properties: {
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: { n: { type: 'integer' }, answer: { type: 'string', enum: ids } },
            required: ['n', 'answer'],
          },
        },
      },
      required: ['results'],
    },
  })
}

// ---- a tiny store, so the Add statement and People screens can show that Nano is working ----
export type HintsState = { phase: 'idle' } | { phase: 'running'; cards: number } | { phase: 'done'; added: number }
let state: HintsState = { phase: 'idle' }
const listeners = new Set<() => void>()
const set = (s: HintsState) => {
  state = s
  listeners.forEach((l) => l())
}
export const useHints = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )

/** Suggest answers for cards with no clue yet. Runs only when Gemini Nano is ready on this device. */
export async function suggestPeopleHints(): Promise<void> {
  if (state.phase === 'running' || (await getDeviceStatus()) !== 'available') return
  const cards = (await questionCards(db))
    .filter((c) => !c.hintBy && c.payee && c.payee.aiHints?.[c.direction] === undefined)
    .slice(0, MAX_CARDS)
  if (!cards.length) return
  set({ phase: 'running', cards: cards.length })
  let added = 0
  let bytes = 0
  for (const direction of ['debit', 'credit'] as Direction[]) {
    const group = cards.filter((c) => c.direction === direction)
    for (let i = 0; i < group.length; i += BATCH) {
      const part = group.slice(i, i + BATCH)
      const text = prompt(part, direction)
      bytes += byteSize(text)
      try {
        const result = await queued(() => modelFor(direction).generateContent(text), 90_000)
        const parsed = JSON.parse(result.response.text()) as { results?: { n: number; answer: string }[] }
        const answers = new Map((parsed.results ?? []).map((r) => [r.n, r.answer]))
        for (const [j, c] of part.entries()) {
          const answer = answers.get(j + 1)
          const valid = answer && (answer === 'unsure' || answer in CHOICES[direction])
          const key = c.payeeKey
          const prev = (await db.payees.get(key))?.aiHints ?? {}
          await db.payees.update(key, { aiHints: { ...prev, [direction]: valid ? answer : 'unsure' } })
          if (valid && answer !== 'unsure') added++
        }
      } catch (e) {
        console.warn('Gemini Nano hint batch failed', e)
      }
    }
  }
  // on-device: the receipt notes what was read, without copying people's names into it
  await logReceipt({
    feature: 'hints',
    inferenceSource: 'on_device',
    payloadPreview: `Suggested answers for ${cards.length} payees from their names, UPI notes and payment pattern. Read on this device only.`,
    bytes,
  })
  set({ phase: 'done', added })
}
