// PDF text pieces (with x/y positions) → table rows. Pure function, so it is testable in Node.
//
// Bank PDFs differ a lot, so this works in four steps that don't assume one layout:
// 1. Group pieces into lines by y.
// 2. Find the header, which may span several lines ("Date(Value / Date)", "Ref No. / Cheque No"):
//    pieces that overlap horizontally become one column.
// 3. Put each piece in a column by what it looks like AND where it is: dates only go to date columns,
//    money (1,234.50) only to amount columns, text to the nearest other column. This copes with
//    narrations that start left of their header word.
// 4. Build rows as blocks: a row starts at a line with a date; the lines just below it (wrapped
//    narration, amounts printed a few points lower, the value date in brackets) belong to it.
import { findHeader, matchField, parseDate } from './table'

export type PdfItem = { str: string; x: number; y: number; w: number }
type Line = { y: number; items: PdfItem[] }
type Col = { x0: number; x1: number; field: string }

/** Lines this close (pt) count as one line. */
const SAME_LINE = 2
/** A header may span lines within this height. */
const HEADER_SPAN = 14
/** Lines up to this far below a row's last line still belong to it. */
const ROW_GAP = 16
/** Lines up to this far above a dated line belong to that row (vertically centred cells). */
const ABOVE = 6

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

const stripBrackets = (s: string) => s.trim().replace(/^\(|\)$/g, '')
const isDateLike = (s: string) => !!parseDate(stripBrackets(s))
const isMoneyLike = (s: string) => s.trim() === '-' || /^\(?[-+]?(\d{1,3}(,\d{2,3})*|\d+)\.\d{2}\)?(\s*(cr|dr)\.?)?$/i.test(s.trim())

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

function columnOf(it: PdfItem, cols: Col[], dateCols: number[], moneyCols: number[]): number {
  const all = cols.map((_, i) => i)
  const others = all.filter((i) => !dateCols.includes(i))
  if (isDateLike(it.str) && dateCols.length) {
    // a date inside a wrapped narration ("…TO 30-09-2026") sits over the narration column
    const inOther = nearest(it, cols, others)
    return inOther.score > 0 ? inOther.col : nearest(it, cols, dateCols).col
  }
  if (isMoneyLike(it.str) && moneyCols.length) return nearest(it, cols, moneyCols).col
  return nearest(it, cols, dateCols.length ? others : all).col
}

type Placed = {
  page: number
  y: number
  cells: string[]
  narr: { text: string; right: number }[] // narration pieces on this line
  header?: string[]
  dated: boolean
}

export function pdfItemsToRows(pages: PdfItem[][]): string[][] {
  // pass 1: find headers, place every line's pieces into columns
  const placed: Placed[] = []
  let cols: Col[] | null = null
  let narrationCol = -1
  let dateCol = -1
  let dateCols: number[] = []
  let moneyCols: number[] = []
  pages.forEach((page, pageNo) => {
    const lines = toLines(page)
    for (let i = 0; i < lines.length; i++) {
      const header = headerAt(lines, i)
      if (header) {
        cols = header.cols
        const fields = cols.map((c) => matchField(c.field))
        narrationCol = fields.indexOf('narration')
        dateCol = fields.indexOf('date')
        dateCols = fields.flatMap((f, j) => (f === 'date' || f === 'valueDate' ? [j] : []))
        moneyCols = fields.flatMap((f, j) => (f === 'debit' || f === 'credit' || f === 'amount' || f === 'balance' ? [j] : []))
        placed.push({ page: pageNo, y: lines[i].y, cells: [], narr: [], header: cols.map((c) => c.field), dated: false })
        i += header.used - 1
        continue
      }
      if (!cols) continue // page title, account details… before the first header
      const cells = cols.map(() => '')
      const narr: Placed['narr'] = []
      for (const it of lines[i].items) {
        const j = columnOf(it, cols, dateCols, moneyCols)
        const s = it.str.trim()
        cells[j] = cells[j] ? `${cells[j]} ${s}` : s
        if (j === narrationCol) narr.push({ text: s, right: it.x + it.w })
      }
      const d = dateCol >= 0 ? cells[dateCol] : ''
      placed.push({ page: pageNo, y: lines[i].y, cells, narr, dated: !!d && !d.startsWith('(') && !!parseDate(d) })
    }
  })

  // pass 2: rows as blocks (a dated line + the lines that belong to it)
  type Row = { cells: string[]; narr: Placed['narr'][]; page: number; lastY: number }
  const out: (Row | string[])[] = []
  let cur: Row | null = null
  const absorb = (row: Row, p: Placed) => {
    p.cells.forEach((v, j) => {
      if (!v || j === narrationCol) return
      if (!row.cells[j]) row.cells[j] = v
      else if (!moneyCols.includes(j)) row.cells[j] += ` ${v}` // money cells never merge (a total line below)
    })
    if (p.narr.length) row.narr.push(p.narr)
  }
  for (let k = 0; k < placed.length; k++) {
    const p = placed[k]
    if (p.header) {
      if (!out.length) out.push(p.header)
      cur = null
      continue
    }
    if (p.dated) {
      cur = { cells: p.cells.map((v, j) => (j === narrationCol ? '' : v)), narr: p.narr.length ? [p.narr] : [], page: p.page, lastY: p.y }
      out.push(cur)
      continue
    }
    // just above the next dated line (same page)? then it belongs to that row: hand it over
    const next = placed.slice(k + 1).find((q) => q.dated || q.header)
    if (next?.dated && next.page === p.page && p.y - next.y <= ABOVE) {
      next.cells = next.cells.map((v, j) => (j === narrationCol || !p.cells[j] || v ? v : p.cells[j]))
      if (p.narr.length) next.narr = [...p.narr, ...next.narr] // read before the dated line's own text
      continue
    }
    if (cur && cur.page === p.page && cur.lastY - p.y > 0 && cur.lastY - p.y < ROW_GAP) {
      absorb(cur, p)
      cur.lastY = p.y
    }
    // anything else (footers, totals far below, page furniture) is dropped
  }

  // narration: join the pieces; no space where a word was cut at the column edge or at "/" and "-"
  const rows = out.filter((r): r is Row => !Array.isArray(r))
  const maxRight = Math.max(0, ...rows.flatMap((r) => r.narr.flat().map((n) => n.right)))
  return out.map((r) => {
    if (Array.isArray(r)) return r
    let text = ''
    let lastRight = 0
    for (const line of r.narr) {
      for (const [idx, piece] of line.entries()) {
        if (!text) text = piece.text
        else {
          const lineStart = idx === 0
          const glue = lineStart && (lastRight >= maxRight - 3 || /[/-]$/.test(text) || /^[/-]/.test(piece.text))
          text += (glue ? '' : ' ') + piece.text
        }
        lastRight = piece.right
      }
    }
    if (narrationCol >= 0) r.cells[narrationCol] = text
    return r.cells
  })
}
