// What of a shop's name may be used by the AI (and, with consent, sent to Gemini): words only.
import { titleCase } from '@/lib/format'

/** Keep only the words of a business name: no UPI IDs, codes, numbers or symbols. null = nothing left. */
export function sanitizeShopName(raw: string): string | null {
  const s = raw
    .replace(/\S+@\S+/g, ' ') // UPI IDs, emails
    .replace(/\b[A-Z]*\d[A-Z0-9]*\b/gi, ' ') // numbers and codes (refs, terminal ids)
    .replace(/[^A-Za-z&' .-]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .&'-]+|[ .&'-]+$/g, '')
  return /[A-Za-z]{3}/.test(s) ? titleCase(s) : null
}
