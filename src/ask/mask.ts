// People never reach the cloud (privacy rule 4), not even inside a question.
// Before anything is sent, people's names become stand-ins ("Person A"); the tools understand the
// stand-ins, and the answer is turned back into names in this browser only.
import type { Payee } from '@/db/db'
import { titleCase } from '@/lib/format'

const HONORIFIC = /^(mr|mrs|ms|dr|shri|sri|smt|kumari)\.?\s+/i
const norm = (s: string) => s.toLowerCase().replace(HONORIFIC, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// first names that are also everyday words would mask normal questions ("Can I save…")
const COMMON = new Set(['save', 'food', 'rent', 'home', 'cash', 'bank', 'shop', 'gift', 'help', 'month', 'family', 'friend', 'friends', 'self'])

/** One person as the user knows them; several payees (bank UPI ID, Paytm name) may share it. */
type Person = { id: string; name: string; payeeKeys: string[]; words: string[] }

export class PeopleMask {
  private people: Person[] = []
  private labelOf = new Map<string, string>() // person id → "Person A"
  private byLabel = new Map<string, Person>()

  constructor(payees: Payee[]) {
    const groups = new Map<string, Person>()
    for (const p of payees) {
      if (p.kind === 'merchant') continue
      const shown = p.alias ?? titleCase(p.displayName)
      const id = norm(p.displayName) || p.key
      const person = groups.get(id) ?? { id, name: shown, payeeKeys: [], words: [] }
      person.payeeKeys.push(p.key)
      for (const w of [p.alias, p.displayName]) if (w && norm(w).length >= 3) person.words.push(norm(w))
      groups.set(id, person)
    }
    this.people = [...groups.values()]
    // a first name alone counts only when exactly one person has it
    const firsts = new Map<string, Person[]>()
    for (const p of this.people) {
      const first = norm(p.name).split(' ')[0]
      if (first && first.length >= 3 && !COMMON.has(first)) firsts.set(first, [...(firsts.get(first) ?? []), p])
    }
    for (const [first, list] of firsts) if (list.length === 1) list[0].words.push(first)
    for (const p of this.people) p.words = [...new Set(p.words)].sort((a, b) => b.length - a.length)
  }

  /** "Person A", "Person B"… in the order people come up in this chat. */
  label(person: Person): string {
    let l = this.labelOf.get(person.id)
    if (!l) {
      const name = (n: number) => `Person ${n < 26 ? String.fromCharCode(65 + n) : n + 1}`
      let n = this.labelOf.size
      while (this.byLabel.has(name(n).toLowerCase())) n++ // skip stand-ins a restored chat already used
      l = name(n)
      this.labelOf.set(person.id, l)
      this.byLabel.set(l.toLowerCase(), person)
    }
    return l
  }

  /** The stand-ins handed out so far (person id → label), to save with a chat. */
  snapshot(): [string, string][] {
    return [...this.labelOf]
  }

  /** Give people the stand-ins a saved chat used, so a continued chat stays consistent. */
  restore(labels: [string, string][]): void {
    for (const [id, label] of labels) {
      const person = this.people.find((p) => p.id === id)
      if (!person || this.labelOf.has(id)) continue
      this.labelOf.set(id, label)
      this.byLabel.set(label.toLowerCase(), person)
    }
  }

  labelForPayee(payeeKey: string): string | null {
    const p = this.people.find((x) => x.payeeKeys.includes(payeeKey))
    return p ? this.label(p) : null
  }

  /** The payees behind a stand-in the model used ("Person A", "person a"). */
  payeesFor(label: string): string[] | null {
    return this.byLabel.get(label.trim().toLowerCase())?.payeeKeys ?? null
  }

  /** Replace every person's name in text with their stand-in. */
  mask(text: string): string {
    // every match of every name (any spacing / capitals, whole words); the longest wins where they overlap
    const hits: { start: number; end: number; p: Person }[] = []
    for (const p of this.people)
      for (const w of p.words) {
        const re = new RegExp(`(?<![A-Za-z])${w.split(' ').map(escape).join('\\s+')}(?![A-Za-z])`, 'gi')
        for (const m of text.matchAll(re)) hits.push({ start: m.index, end: m.index + m[0].length, p })
      }
    hits.sort((a, b) => a.start - b.start || b.end - a.end)
    const kept: typeof hits = []
    for (const h of hits) if (!kept.length || h.start >= kept[kept.length - 1].end) kept.push(h)
    // stand-ins are lettered in the order people come up
    let out = ''
    let at = 0
    for (const h of kept) {
      out += text.slice(at, h.start) + this.label(h.p)
      at = h.end
    }
    return out + text.slice(at)
  }

  /** Back to names, for the screen only. */
  unmask(text: string): string {
    return text.replace(/\bPerson ([A-Z]|\d+)\b/g, (m) => this.byLabel.get(m.toLowerCase())?.name ?? m)
  }

  /** Last check before sending: does any person's name still appear? */
  leaks(text: string): boolean {
    return this.mask(text) !== text
  }
}
