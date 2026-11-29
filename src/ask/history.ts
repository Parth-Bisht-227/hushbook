import type { Content } from 'firebase/ai'

// Gemini sees only the last few questions (with their totals and answers): every message resends
// the history, so this keeps long chats small and fast. The screen keeps the whole chat.
export const KEEP_QUESTIONS = 8

/** The history from the start of the last `keep` questions (a question = a user turn with text). */
export function trimHistory(history: Content[], keep = KEEP_QUESTIONS): Content[] {
  const starts = history.flatMap((c, i) => (c.role === 'user' && c.parts.some((p) => 'text' in p && p.text) ? [i] : []))
  return starts.length > keep ? history.slice(starts[starts.length - keep]) : history
}
