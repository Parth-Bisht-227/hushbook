// Ask: a multi-turn chat with cloud Gemini (chatModel, ONLY_IN_CLOUD), because answering needs
// several steps and tools, which Gemini Nano can't do. The chat sees only:
//   1. the question, with people's names already replaced by stand-ins (Send = consent; the
//      screen shows exactly what Gemini will see while you type), and
//   2. tool results: totals computed in this browser, shown for approval before they're sent
//      (unless "Always send totals" is on).
// Every send goes into the Privacy Receipt. Chats are saved in this browser (db.chats) after each
// answer, so a reload picks up where you left off; nothing about them is stored anywhere else.
import { useSyncExternalStore } from 'react'
import type { ChatSession, Content, FunctionCall, Part } from 'firebase/ai'
import { db } from '@/db/db'
import { chatModel } from '@/ai/models'
import { byteSize, logReceipt } from '@/ai/receipt'
import { addMonths, monthLabel } from '@/insights/month'
import { getSetting, setSetting } from '@/lib/settings'
import { PeopleMask } from './mask'
import { KEEP_QUESTIONS, trimHistory } from './history'
import { describeCall, runTool, TOOL_DECLARATIONS, type AskData } from './tools'

const MAX_ROUNDS = 6

export type SentPart = { label: string; payload: string }
export type AskMessage =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; text: string; sent: SentPart[]; bytes: number }
  | { id: number; role: 'error'; text: string }
export type PendingCall = { name: string; description: string; result: Record<string, unknown> }
export type AskState = {
  chatId: number | null // the saved chat this is (db.chats)
  messages: AskMessage[]
  busy: null | 'thinking' | 'tools' | 'waiting'
  pending: PendingCall[] | null
}

// ---------- a small store, so the chat survives switching screens ----------
let state: AskState = { chatId: null, messages: [], busy: null, pending: null }
const listeners = new Set<() => void>()
const set = (patch: Partial<AskState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
export const useAsk = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )

let chat: ChatSession | null = null
let mask: PeopleMask | null = null
let nextId = 1
let decide: ((approved: boolean) => void) | null = null
let generation = 0 // bumped by New chat: late answers from the old chat are dropped
let resume: { history: Content[]; labels: [string, string][] } | null = null // a saved chat being continued
let restored = false

async function loadData(): Promise<AskData> {
  const [txns, categories, payees] = await Promise.all([db.transactions.toArray(), db.categories.toArray(), db.payees.toArray()])
  return { txns, categories, payees, today: new Date().toLocaleDateString('en-CA') } // local YYYY-MM-DD
}

/** A mask for the screen's "Gemini will see…" line, before a chat exists. */
export async function previewMask(): Promise<PeopleMask> {
  if (mask) return mask
  mask = new PeopleMask(await db.payees.toArray())
  return mask
}

function systemPrompt(d: AskData): string {
  const months = [...new Set(d.txns.map((t) => t.date.slice(0, 7)))].sort()
  const thisMonth = d.today.slice(0, 7)
  return [
    "You are Hushbook's spending assistant for one person in India.",
    "Their bank entries stay on their device and you can't see them. To know anything about their money, call the tools: they run on the person's device and return totals.",
    'Never guess or invent a number. Use only numbers the tools returned, copied exactly as written (Indian format, e.g. ₹1,23,456).',
    'People appear as stand-ins like "Person A". Use the stand-in exactly as written; never ask for or guess real names.',
    `Today is ${d.today}. Entries cover ${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}. "This month" is ${monthLabel(thisMonth)}; "last month" is ${monthLabel(addMonths(thisMonth, -1))}. Months are passed to tools as YYYY-MM.`,
    'Describe what the numbers show, and for goals what it would take. Do not give financial or investment advice and do not tell them what they should do.',
    "If the tools can't answer the question, say so plainly.",
    'Keep answers short: two to five sentences, or a short list. Use **bold** for the key amounts.',
  ].join('\n')
}

export function newChat(): void {
  generation++
  decide?.(false)
  chat = null
  mask = null
  decide = null
  resume = null
  set({ chatId: null, messages: [], busy: null, pending: null })
}

/** Open a saved chat; asking again continues it with the same history and stand-ins. */
export async function openChat(id: number): Promise<void> {
  const rec = await db.chats.get(id)
  if (!rec) return
  newChat()
  resume = { history: rec.history as Content[], labels: rec.labels }
  nextId = Math.max(0, ...rec.messages.map((m) => m.id)) + 1
  set({ chatId: id, messages: rec.messages })
}

/** On first visit after a reload: bring back the latest chat. */
export async function restoreLatest(): Promise<void> {
  if (restored) return
  restored = true
  if (state.messages.length) return
  const last = await db.chats.orderBy('updatedAt').last()
  if (last?.id && !state.messages.length) await openChat(last.id)
}

export async function deleteChat(id: number): Promise<void> {
  await db.chats.delete(id)
  if (state.chatId === id) newChat()
}

async function saveChat(gen: number): Promise<void> {
  if (gen !== generation || !chat || !mask) return
  const now = new Date().toISOString()
  const firstQ = state.messages.find((m) => m.role === 'user')?.text ?? 'Chat'
  const rec = {
    title: firstQ.length > 70 ? `${firstQ.slice(0, 70)}…` : firstQ,
    updatedAt: now,
    messages: state.messages,
    history: await chat.getHistory(),
    labels: mask.snapshot(),
  }
  if (gen !== generation) return
  if (state.chatId) await db.chats.update(state.chatId, rec)
  else set({ chatId: (await db.chats.add({ ...rec, createdAt: now })) as number })
}

/** The approval card's buttons. */
export function answerApproval(approved: boolean, always = false): void {
  if (approved && always) setSetting('allowAskTotals', true)
  const d = decide
  decide = null
  set({ pending: null })
  d?.(approved)
}

/** A whole Gemini round trip (App Check token + request) gets at most this long, so Ask never spins forever. */
const ROUND_TRIP_MS = 75_000
function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ROUND_TRIP_MS))])
}

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (msg === 'timeout') return "Gemini didn't answer in time. Check your internet connection and try again."
  if (!navigator.onLine || /network|fetch/i.test(msg)) return "Couldn't reach Gemini. Check your internet connection and try again."
  if (/429|quota|resource.?exhausted/i.test(msg)) return 'Gemini is busy right now (too many requests). Try again in a minute.'
  if (/app.?check|attestation|403/i.test(msg)) return "This copy of Hushbook couldn't prove it's the real app (App Check), so Gemini didn't answer."
  return 'Gemini couldn\'t answer that. Try again, or ask it differently.'
}

export async function ask(question: string): Promise<void> {
  const q = question.trim()
  if (!q || state.busy) return
  if (!navigator.onLine) {
    set({
      messages: [
        ...state.messages,
        { id: nextId++, role: 'user', text: q },
        { id: nextId++, role: 'error', text: "You're offline. Ask needs the internet to reach Gemini; everything else in Hushbook works offline." },
      ],
    })
    return
  }
  const data = await loadData()
  if (!data.txns.length) {
    set({ messages: [...state.messages, { id: nextId++, role: 'error', text: 'Add a statement first: there is nothing to ask about yet.' }] })
    return
  }
  if (!mask) {
    mask = new PeopleMask(data.payees)
    if (resume) mask.restore(resume.labels)
  }
  const m = mask
  const sentQuestion = m.mask(q)
  set({ messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: 'thinking' })

  const sent: SentPart[] = [{ label: 'Your question', payload: sentQuestion }]
  const gen = generation
  try {
    const model = () => chatModel([{ functionDeclarations: TOOL_DECLARATIONS }], systemPrompt(data))
    if (!chat) chat = model().startChat({ history: trimHistory(resume?.history ?? [], KEEP_QUESTIONS - 1) })
    else {
      const history = await chat.getHistory()
      const trimmed = trimHistory(history, KEEP_QUESTIONS - 1) // room for this question
      if (trimmed.length < history.length) chat = model().startChat({ history: trimmed })
    }
    await logReceipt({ feature: 'ask', inferenceSource: 'in_cloud', payloadPreview: sentQuestion, items: [sentQuestion] })
    let res = await withTimeout(chat.sendMessage(sentQuestion))
    if (gen !== generation) return

    let declined = false
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const calls: FunctionCall[] = res.response.functionCalls() ?? []
      if (!calls.length) break
      set({ busy: 'tools' })
      const fresh = await loadData() // answers given meanwhile count
      const results = calls.map((c) => {
        const args = (c.args ?? {}) as Record<string, unknown>
        // last guard: a person's name can't slip out inside a result
        const result = JSON.parse(m.mask(JSON.stringify(runTool(fresh, c.name, args, m)))) as Record<string, unknown>
        return { call: c, description: describeCall(c.name, args), result }
      })

      // one "Don't send" covers the rest of this answer: no second card for the same question
      let approved: boolean = !declined && getSetting('allowAskTotals')
      if (!approved && !declined) {
        set({ busy: 'waiting', pending: results.map((r) => ({ name: r.call.name, description: r.description, result: r.result })) })
        approved = await new Promise<boolean>((resolve) => (decide = resolve))
        declined = !approved
      }
      if (gen !== generation || !chat) return // "New chat" while the card was open

      const parts: Part[] = results.map((r) => ({
        type: 'functionResponse',
        functionResponse: {
          id: r.call.id,
          name: r.call.name,
          response: approved
            ? r.result
            : { error: 'Not shared: the user chose not to send these totals. Do not request other data. Tell them in one short, friendly sentence (say "you") that you cannot answer this without their totals.' },
        },
      }))
      const payload = JSON.stringify(
        results.map((r) => ({ tool: r.call.name, result: approved ? r.result : 'not shared' })),
        null,
        1,
      )
      for (const r of results) sent.push({ label: approved ? r.description : `${r.description} (not shared)`, payload: approved ? JSON.stringify(r.result, null, 1) : 'Not shared' })
      await logReceipt({ feature: 'ask', inferenceSource: 'in_cloud', payloadPreview: payload, items: results.map((r) => r.description) })
      set({ busy: 'thinking' })
      res = await withTimeout(chat.sendMessage(parts))
      if (gen !== generation) return
    }

    const text = res.response.text().trim() || "Gemini didn't write an answer. Try asking again."
    set({
      messages: [
        ...state.messages,
        { id: nextId++, role: 'assistant', text: m.unmask(text), sent, bytes: sent.reduce((n, p) => n + byteSize(p.payload), 0) },
      ],
      busy: null,
      pending: null,
    })
    await saveChat(gen)
  } catch (e) {
    if (gen !== generation) return
    console.warn('Ask failed', e)
    set({ messages: [...state.messages, { id: nextId++, role: 'error', text: friendlyError(e) }], busy: null, pending: null })
  }
}
