// PDF text pieces (with x/y positions) → table rows. Pure function, so it is testable in Node.
//
// Bank PDFs differ a lot, so this works in steps that don't assume one layout:
// 1. Group pieces into lines by y.
// 2. Find the header, which may span several lines ("Date(Value / Date)", "Ref No. / Cheque No"):
//    pieces that overlap horizontally become one column. With no usable header at all (only
//    "Balance" in the text layer), infer the columns from where dates and amounts sit.
// 3. Put each piece in a column by what it looks like AND where it is: dates (and date fragments
//    such as "10 Aug" / "2026" / "18:22") only go to date columns, money (1,234.50) only to amount
//    columns, text to the nearest other column. A piece that starts where this document's
//    narration lines start belongs to the narration, whatever it looks like.
// 4. Build rows as blocks around each dated line. The document's own spacing decides which
//    undated lines belong to which row: between two dated lines, the biggest gap is the row
//    boundary (wrapped text can sit above the date, centred on it, or below it). Lines at the top
//    or bottom of a page join a row only if they fit the spacing measured inside the table.
import { findHeader, matchField, parseDate } from './table'

export type PdfItem = { str: string; x: number; y: number; w: number }
type Line = { y: number; items: PdfItem[] }
type Col = { x0: number; x1: number; field: string }

/** Lines this close (pt) count as one line. */
const SAME_LINE = 2
/** A header may span lines within this height. */
const HEADER_SPAN = 14
/** With no evidence from the document: lines up to this far below a row's last line belong to it. */
const ROW_GAP = 16
/** With no evidence from the document: lines up to this far above a dated line belong to it. */
const ABOVE = 6
/** Slack (pt) on spacing measured from the document. */
const SLACK = 2

function toLines(items: PdfItem[]): Line[] {
  const lines: Line[] = []
  const sorted = items.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= SAME_LINE)
    if (line) line.items.push(it)
    else lines.push({ y: it.y, items: [it] })
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x)
  return lines
}

const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i
const stripBrackets = (s: string) => s.trim().replace(/^\(|\)$/g, '')
const isDateLike = (s: string) => !!parseDate(stripBrackets(s))
/** "10 Aug" (year on the next line), "2026", "18:22": pieces of a date cell that wraps. */
const isPartialDate = (s: string) => {
  const m = /^(\d{1,2})[\s/-]([A-Za-z]{3,9})\.?$/.exec(stripBrackets(s))
  return !!m && MONTH.test(m[2]) && +m[1] >= 1 && +m[1] <= 31
}
const isDatePart = (s: string) => {
  const t = s.trim()
  return isPartialDate(t) || /^(19|20)\d{2}$/.test(t) || /^\d{1,2}:\d{2}(:\d{2})?(\s*[AP]M)?$/i.test(t)
}
const isMoneyLike = (s: string) => s.trim() === '-' || /^\(?[-+]?(\d{1,3}(,\d{2,3})*|\d+)\.\d{2}\)?(\s*\(?(cr|dr)\)?\.?)?$/i.test(s.trim())
const isNumber = (s: string) => s.trim() !== '-' && isMoneyLike(s)

/** Pieces that overlap horizontally (or touch on the same line) form one column; text reads top→bottom. */
function clusterColumns(items: PdfItem[]): Col[] {
  type Group = { x0: number; x1: number; parts: PdfItem[] }
  const groups: Group[] = []
  for (const it of [...items].sort((a, b) => a.x - b.x || b.y - a.y)) {
    const g = groups.find(
      (g) =>
        Math.min(g.x1, it.x + it.w) - Math.max(g.x0, it.x) > 0 ||
        (g.parts.some((p) => Math.abs(p.y - it.y) <= SAME_LINE) && it.x - g.x1 < 4 && !matchField(groupText(g))),
    )
    if (g) {
      g.parts.push(it)
      g.x0 = Math.min(g.x0, it.x)
      g.x1 = Math.max(g.x1, it.x + it.w)
    } else groups.push({ x0: it.x, x1: it.x + it.w, parts: [it] })
  }
  return groups.sort((a, b) => a.x0 - b.x0).map((g) => ({ x0: g.x0, x1: g.x1, field: groupText(g) }))
}
function groupText(g: { parts: PdfItem[] }): string {
  return [...g.parts]
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((p) => p.str.trim())
    .join(' ')
    .replace(/\s+/g, ' ')
}

/** Header starting at line i: try the most lines first (within HEADER_SPAN), stop before a data line. */
function headerAt(lines: Line[], i: number): { cols: Col[]; used: number } | null {
  const span: Line[] = []
  for (let j = i; j < lines.length && lines[i].y - lines[j].y <= HEADER_SPAN; j++) {
    if (lines[j].items.some((it) => isDateLike(it.str) || isMoneyLike(it.str))) break
    span.push(lines[j])
  }
  for (let n = span.length; n >= 1; n--) {
    const cols = clusterColumns(span.slice(0, n).flatMap((l) => l.items))
    if (findHeader([cols.map((c) => c.field)])) return { cols, used: n }
  }
  return null
}

/** 1-D groups of pieces whose x ranges overlap. */
function spans(items: PdfItem[]): { x0: number; x1: number; parts: PdfItem[] }[] {
  const out: { x0: number; x1: number; parts: PdfItem[] }[] = []
  for (const it of [...items].sort((a, b) => a.x - b.x)) {
    const last = out[out.length - 1]
    if (last && it.x < last.x1) {
      last.parts.push(it)
      last.x1 = Math.max(last.x1, it.x + it.w)
    } else out.push({ x0: it.x, x1: it.x + it.w, parts: [it] })
  }
  return out
}

/**
 * No header in the text layer (some exports draw the header as an image): use the data lines,
 * which start with a date and carry amounts. Columns: dates → date / value date, numbers → the
 * rightmost is the balance and the two before it debit and credit (the running balance fixes the
 * direction later), the widest text column → narration, other text → reference.
 */
function inferColumns(pages: PdfItem[][]): Col[] | null {
  const lines = pages.flatMap(toLines).filter((l) => isDateLike(l.items[0].str) && l.items.some((it) => isNumber(it.str)))
  if (lines.length < 3) return null
  const items = lines.flatMap((l) => l.items)
  const big = (min: number) => (g: { parts: PdfItem[] }) => g.parts.length >= min
  const dates = spans(items.filter((it) => isDateLike(it.str))).filter(big(lines.length * 0.3))
  const money = spans(items.filter((it) => isNumber(it.str))).filter(big(Math.max(2, lines.length * 0.03)))
  const inSome = (it: PdfItem, gs: { x0: number; x1: number }[]) => gs.some((g) => Math.min(g.x1, it.x + it.w) - Math.max(g.x0, it.x) > 0)
  const loose = items.filter((it) => !isDateLike(it.str) && !isNumber(it.str) && !inSome(it, money) && !inSome(it, dates))
  // "-" marks an empty cell: its own column, even where long narration text reaches it
  const blank = (it: PdfItem) => it.str.trim() === '-'
  const text = [...spans(loose.filter((it) => !blank(it))), ...spans(loose.filter(blank))]
  if (!dates.length || !money.length || !text.length) return null
  const chars = (g: { parts: PdfItem[] }) => g.parts.reduce((n, p) => n + p.str.length, 0)
  const narration = text.reduce((a, b) => (chars(b) > chars(a) ? b : a))
  const moneyNames = money.length === 1 ? ['Balance'] : money.length === 2 ? ['Amount', 'Balance'] : ['Debit', 'Credit', 'Balance']
  let refNamed = false
  const cols: Col[] = [
    ...dates.slice(0, 2).map((g, i) => ({ x0: g.x0, x1: g.x1, field: i ? 'Value Date' : 'Date' })),
    ...money.map((g, i) => ({ x0: g.x0, x1: g.x1, field: moneyNames[i - (money.length - moneyNames.length)] ?? '' })),
    ...text.map((g) => {
      const field = g === narration ? 'Narration' : refNamed ? '' : 'Ref No'
      if (g !== narration) refNamed = true
      return { x0: g.x0, x1: g.x1, field }
    }),
  ]
  return cols.sort((a, b) => a.x0 - b.x0)
}

type Ctx = { cols: Col[]; narrationCol: number; dateCol: number; dateCols: number[]; moneyCols: number[] }
function makeCtx(header: Col[]): Ctx {
  const cols = header.map((c) => ({ ...c })) // date columns get widened by their data below
  const fields = cols.map((c) => matchField(c.field))
  return {
    cols,
    narrationCol: fields.indexOf('narration'),
    dateCol: fields.indexOf('date'),
    dateCols: fields.flatMap((f, j) => (f === 'date' || f === 'valueDate' ? [j] : [])),
    moneyCols: fields.flatMap((f, j) => (f === 'debit' || f === 'credit' || f === 'amount' || f === 'balance' ? [j] : [])),
  }
}

function nearest(it: PdfItem, cols: Col[], candidates: number[]): { col: number; score: number } {
  let col = candidates[0]
  let score = -Infinity
  for (const i of candidates) {
    const c = cols[i]
    const overlap = Math.min(c.x1, it.x + it.w) - Math.max(c.x0, it.x)
    const s = overlap > 0 ? overlap : -Math.min(Math.abs(c.x0 - (it.x + it.w)), Math.abs(it.x - c.x1))
    if (s > score) [col, score] = [i, s]
  }
  return { col, score }
}

/** narrX: where this document's narration lines start (null while it is being measured). */
function columnOf(it: PdfItem, ctx: Ctx, narrX: number | null): number {
  const { cols, dateCols, moneyCols, narrationCol } = ctx
  const all = cols.map((_, i) => i)
  const others = all.filter((i) => !dateCols.includes(i))
  const s = it.str.trim()
  const atNarration = narrX !== null && narrationCol >= 0 && Math.abs(it.x - narrX) <= 1
  const full = isDateLike(s)
  if ((full || isDatePart(s)) && dateCols.length) {
    const inDate = nearest(it, cols, dateCols)
    // a wrapped narration line that starts with a date ("30-09-2026") starts where narrations do
    if (atNarration && inDate.score <= 0) return narrationCol
    // a date inside a wrapped narration ("…TO 30-09-2026") sits over the narration column
    const inOther = nearest(it, cols, others)
    if (inOther.score > 0) return inOther.col
    if (inDate.score > 0) {
      // widen the column to its data, so the year printed under "10 Aug" lands here too
      const c = cols[inDate.col]
      c.x0 = Math.min(c.x0, it.x)
      c.x1 = Math.max(c.x1, it.x + it.w)
      return inDate.col
    }
    if (full) return inDate.col
  }
  if (isMoneyLike(s) && moneyCols.length) {
    const m = nearest(it, cols, moneyCols)
    if (s !== '-' || m.score > 0) return m.col // a lone "-" outside the amount columns is an empty cell elsewhere
  }
  if (atNarration && !isMoneyLike(s)) return narrationCol
  return nearest(it, cols, dateCols.length ? others : all).col
}

type Placed = {
  page: number
  y: number
  cells: string[]
  narr: { text: string; right: number; x: number }[] // narration pieces on this line
  header?: string[]
  dated: boolean
  ctx: Ctx | null
}

/** Pass 1: find headers (or use `preset` columns) and place every line's pieces into columns. */
function place(pages: PdfItem[][], narrX: number | null, preset: Col[] | null): Placed[] {
  const placed: Placed[] = []
  let ctx: Ctx | null = preset ? makeCtx(preset) : null
  if (ctx) placed.push({ page: 0, y: Infinity, cells: [], narr: [], header: ctx.cols.map((c) => c.field), dated: false, ctx })
  pages.forEach((page, pageNo) => {
    const lines = toLines(page)
    for (let i = 0; i < lines.length; i++) {
      const header = preset ? null : headerAt(lines, i)
      if (header) {
        ctx = makeCtx(header.cols)
        placed.push({ page: pageNo, y: lines[i].y, cells: [], narr: [], header: ctx.cols.map((c) => c.field), dated: false, ctx })
        i += header.used - 1
        continue
      }
      if (!ctx) continue // page title, account details… before the first header
      const cells = ctx.cols.map(() => '')
      const narr: Placed['narr'] = []
      for (const it of lines[i].items) {
        const j = columnOf(it, ctx, narrX)
        const s = it.str.trim()
        cells[j] = cells[j] ? `${cells[j]} ${s}` : s
        if (j === ctx.narrationCol) narr.push({ text: s, right: it.x + it.w, x: it.x })
      }
      const d = ctx.dateCol >= 0 ? cells[ctx.dateCol] : ''
      const dated = !!d && !d.startsWith('(') && (!!parseDate(d) || isPartialDate(d))
      placed.push({ page: pageNo, y: lines[i].y, cells, narr, dated, ctx })
    }
  })
  return placed
}

/** The x where most narration pieces start, if a clear one exists. */
function narrationStart(placed: Placed[]): number | null {
  const count = new Map<number, number>()
  let total = 0
  for (const p of placed)
    for (const n of p.narr) {
      const x = Math.round(n.x * 2) / 2
      count.set(x, (count.get(x) ?? 0) + 1)
      total++
    }
  let best: number | null = null
  let n = 0
  for (const [x, c] of count) if (c > n) [best, n] = [x, c]
  return n >= 3 && n >= total * 0.2 ? best : null
}

export function pdfItemsToRows(pages: PdfItem[][]): string[][] {
  let preset: Col[] | null = null
  let first = place(pages, null, null)
  if (!first.some((p) => p.header)) {
    preset = inferColumns(pages)
    if (!preset) return []
    first = place(pages, null, preset)
  }
  const placed = place(pages, narrationStart(first), preset)

  // pass 2: rows as blocks around each dated line. Segments = runs of lines on one page between headers.
  const segments: Placed[][] = []
  const headers: string[][] = []
  let seg: Placed[] = []
  for (const p of placed) {
    if (p.header) headers.push(p.header)
    if (p.header || (seg.length && seg[0].page !== p.page)) {
      if (seg.length) segments.push(seg)
      seg = []
    }
    if (!p.header) seg.push(p)
  }
  if (seg.length) segments.push(seg)

  // between two dated lines, split the undated lines at the biggest gap (ties: keep with the upper row)
  const owner = new Map<Placed, Placed>()
  const ev = { belowStep: 0, aboveStep: 0, above: 0, seen: false, seenAbove: false }
  for (const s of segments) {
    const anchors = s.flatMap((p, i) => (p.dated ? [i] : []))
    for (let k = 0; k + 1 < anchors.length; k++) {
      const [a, b] = [anchors[k], anchors[k + 1]]
      if (b === a + 1) continue
      const ys = s.slice(a, b + 1).map((p) => p.y)
      const gaps = ys.slice(1).map((y, i) => ys[i] - y)
      const max = Math.max(...gaps)
      let split = 0
      gaps.forEach((g, i) => g >= max - 1 && (split = i))
      ev.seen = true
      for (let i = 1; i < ys.length - 1; i++) owner.set(s[a + i], i <= split ? s[a] : s[b])
      for (let i = 0; i < split; i++) ev.belowStep = Math.max(ev.belowStep, gaps[i])
      if (split < gaps.length - 1) {
        ev.seenAbove = true
        for (let i = split + 1; i < gaps.length; i++) ev.aboveStep = Math.max(ev.aboveStep, gaps[i])
        ev.above = Math.max(ev.above, ys[split + 1] - ys[ys.length - 1])
      }
    }
  }
  const belowStep = ev.seen ? ev.belowStep + SLACK : ROW_GAP
  const aboveStep = ev.seenAbove ? ev.aboveStep + SLACK : ev.seen ? 0 : ABOVE
  const aboveMax = ev.seenAbove ? ev.above + SLACK : ev.seen ? 0 : ABOVE
  // lines at the top / bottom of a segment: only if they fit the spacing seen inside the table
  for (const s of segments) {
    const anchors = s.flatMap((p, i) => (p.dated ? [i] : []))
    if (!anchors.length) continue
    const [top, bottom] = [anchors[0], anchors[anchors.length - 1]]
    for (let i = top - 1; i >= 0 && s[i].y - s[i + 1].y <= aboveStep && s[i].y - s[top].y <= aboveMax; i--) owner.set(s[i], s[top])
    for (let i = bottom + 1; i < s.length && s[i - 1].y - s[i].y <= belowStep; i++) owner.set(s[i], s[bottom])
  }

  // build each row: the dated line's cells first, then the other lines' cells top to bottom
  type Row = { cells: string[]; narr: Placed['narr'][]; narrationCol: number }
  const rows: Row[] = []
  for (const s of segments)
    for (const d of s.filter((p) => p.dated)) {
      const ctx = d.ctx!
      const lines = s.filter((p) => p === d || owner.get(p) === d)
      const cells = d.cells.map((v, j) => (j === ctx.narrationCol ? '' : v))
      for (const p of lines) {
        if (p === d) continue
        p.cells.forEach((v, j) => {
          if (!v || j === ctx.narrationCol) return
          if (!cells[j]) cells[j] = v
          else if (!ctx.moneyCols.includes(j)) cells[j] += ` ${v}` // money cells never merge (a total line below)
        })
      }
      rows.push({ cells, narr: lines.filter((p) => p.narr.length).map((p) => p.narr), narrationCol: ctx.narrationCol })
    }

  // narration: join the pieces; no space where a word was cut at the column edge or at "/" and "-"
  const maxRight = Math.max(0, ...rows.flatMap((r) => r.narr.flat().map((n) => n.right)))
  const body = rows.map((r) => {
    let text = ''
    let lastRight = 0
    for (const line of r.narr) {
      for (const [idx, piece] of line.entries()) {
        if (!text) text = piece.text
        else {
          const lineStart = idx === 0
          // "…setup for" + "Demo Cafe": a lowercase end and a capital start is a new word, not a cut one
          const newWord = /[a-z]$/.test(text) && /^[A-Z]/.test(piece.text)
          const glue = lineStart && ((lastRight >= maxRight - 3 && !newWord) || /[/-]$/.test(text) || /^[/-]/.test(piece.text))
          text += (glue ? '' : ' ') + piece.text
        }
        lastRight = piece.right
      }
    }
    if (r.narrationCol >= 0) r.cells[r.narrationCol] = text
    return r.cells
  })
  return headers.length ? [headers[0], ...body] : body
}
