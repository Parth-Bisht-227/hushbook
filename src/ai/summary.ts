// AI step 3: Gemini Nano writes the Overview's month sentence from totals the code computed.
// ONLY_ON_DEVICE (rawTextModel): no consent step needed, and nothing leaves the browser. Nano may only
// reword: every number in its sentence must be one of the facts, or the code's template is shown.
import { useEffect, useState } from 'react'
import { templateSentence, type SentenceFacts } from '@/insights/month'
import { getDeviceStatus } from './device'
import { rawTextModel } from './models'
import { logReceipt, byteSize } from './receipt'
import { queued } from './queue'

const SYSTEM =
  'You write one or two short, friendly sentences that sum up a month of spending for the person whose ' +
  'money it is. Use only the facts given and copy every number exactly as written. Describe; never give ' +
  'advice or tell them what to do. Reply only with JSON.'

function factsText(f: SentenceFacts): string {
  const lines = [
    `Month: ${f.month}${f.ongoing ? ' (still in progress, say "so far")' : ''}`,
    `Spent: ${f.spent}`,
    f.change !== null ? `Compared with ${f.prevMonth}: ${Math.abs(f.change)}% ${f.change >= 0 ? 'more' : 'less'}` : null,
    f.top ? `Biggest category: ${f.top.name}, ${f.top.amount}` : null,
    f.small ? `Small payments under ₹200: ${f.small.count} of them, ${f.small.total} in all` : null,
  ]
  return `Facts:\n${lines.filter(Boolean).join('\n')}\n\nExample of the style: "${templateSentence(f)}"`
}

/** Every ₹ amount, % and count in the sentence must come from the facts. */
function honest(sentence: string, f: SentenceFacts): boolean {
  if (!sentence || sentence.length > 260 || /\b(should|must|advice|invest|recommend|try to)\b/i.test(sentence)) return false
  const allowed = new Set(
    [f.spent, f.top?.amount, f.small?.total, f.small ? String(f.small.count) : null, f.change !== null ? `${Math.abs(f.change)}%` : null]
      .filter(Boolean)
      .map((s) => s!.replace(/[₹,\s]/g, '')),
  )
  const numbers = sentence.match(/₹\s?[\d,]+(\.\d+)?|\d+%|\b\d[\d,]*\b/g) ?? []
  return numbers.every((n) => allowed.has(n.replace(/[₹,\s]/g, '')))
}

const cacheKey = (f: SentenceFacts) => `hushbook-sentence:${JSON.stringify(f)}`

async function nanoSentence(f: SentenceFacts): Promise<string | null> {
  try {
    const cached = localStorage.getItem(cacheKey(f))
    if (cached !== null) return cached || null // '' = Nano's last try didn't check out: keep the template
  } catch {
    /* no storage: just ask again */
  }
  if ((await getDeviceStatus()) !== 'available') return null
  const text = factsText(f)
  try {
    const model = rawTextModel({
      system: SYSTEM,
      jsonSchema: { type: 'object', properties: { sentence: { type: 'string' } }, required: ['sentence'] },
    })
    const result = await queued(() => model.generateContent(text), 60_000)
    const sentence = String((JSON.parse(result.response.text()) as { sentence?: string }).sentence ?? '').trim()
    await logReceipt({
      feature: 'summary',
      inferenceSource: 'on_device',
      payloadPreview: `Wrote the ${f.month} sentence from the month's totals. Read on this device only.`,
      bytes: byteSize(text),
    })
    const ok = honest(sentence, f)
    try {
      localStorage.setItem(cacheKey(f), ok ? sentence : '')
    } catch {
      /* fine */
    }
    return ok ? sentence : null
  } catch (e) {
    console.warn('Gemini Nano month sentence failed', e)
    return null
  }
}

/** The template right away; Gemini Nano's wording replaces it when it's ready (and checks out). */
export function useMonthSentence(facts: SentenceFacts | null): { text: string; byNano: boolean } | null {
  const key = facts ? JSON.stringify(facts) : ''
  const [nano, setNano] = useState<{ key: string; text: string } | null>(null)
  useEffect(() => {
    if (!facts) return
    let live = true
    void nanoSentence(facts).then((text) => live && text && setNano({ key, text }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the facts
  }, [key])
  if (!facts) return null
  return nano?.key === key ? { text: nano.text, byNano: true } : { text: templateSentence(facts), byNano: false }
}
