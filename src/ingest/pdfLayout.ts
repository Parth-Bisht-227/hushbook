// PDF text pieces (with x/y positions) → table rows. Pure function, so it is testable in Node.
// 1. group pieces into lines by y   2. find the header line per page
// 3. put each piece in the header column it overlaps most (amounts are right-aligned)
// 4. join wrapped narration lines: no space when the line was cut at the column edge.
import { findHeader, matchField, parseDate } from './table'

export type PdfItem = { str: string; x: number; y: number; w: number }
type Line = { y: number; items: PdfItem[] }
type Col = { x0: number; x1: number; field: string }

function toLines(items: PdfItem[]): Line[] {
  const lines: Line[] = []
  const sorted = items.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= 2)
    if (line) line.items.push(it)
    else lines.push({ y: it.y, items: [it] })
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x)
  return lines
}

/** Header pieces may be split ("Chq/Ref No" is one piece, "Value" + "Date" two): merge close pieces. */
function headerColumns(line: Line): Col[] | null {
  const merged: PdfItem[] = []
  for (const it of line.items) {
    const last = merged[merged.length - 1]
    if (last && it.x - (last.x + last.w) < 4 && !matchField(last.str)) {
      merged[merged.length - 1] = { ...last, str: `${last.str} ${it.str}`, w: it.x + it.w - last.x }
    } else merged.push({ ...it })
  }
  if (!findHeader([merged.map((m) => m.str)])) return null
  return merged.map((m) => ({ x0: m.x, x1: m.x + m.w, field: m.str }))
}

function columnOf(it: PdfItem, cols: Col[]): number {
  let best = 0
  let bestScore = -Infinity
  cols.forEach((c, i) => {
    const overlap = Math.min(c.x1, it.x + it.w) - Math.max(c.x0, it.x)
    const score = overlap > 0 ? overlap : -Math.min(Math.abs(c.x0 - (it.x + it.w)), Math.abs(it.x - c.x1))
    if (score > bestScore) [best, bestScore] = [i, score]
  })
  return best
}

type Placed = { y: number; cells: string[]; narrRight: number; header?: string[]; newPage: boolean; dated?: boolean }

export function pdfItemsToRows(pages: PdfItem[][]): string[][] {
  // pass 1: place every table line into columns
  const placed: Placed[] = []
  let cols: Col[] | null = null
  let narrationCol = -1
  let dateCol = -1
  for (const page of pages) {
    let pageHasHeader = false
    for (const line of toLines(page)) {
      const header = headerColumns(line)
      if (header) {
        cols = header
        narrationCol = cols.findIndex((c) => matchField(c.field) === 'narration')
        dateCol = cols.findIndex((c) => matchField(c.field) === 'date')
        pageHasHeader = true
        placed.push({ y: line.y, cells: [], narrRight: 0, header: header.map((c) => c.field), newPage: true })
        continue
      }
      if (!cols || !pageHasHeader) continue // page title, account details…
      const cells = cols.map(() => '')
      let narrRight = 0
      for (const it of line.items) {
        const i = columnOf(it, cols)
        cells[i] = cells[i] ? `${cells[i]} ${it.str.trim()}` : it.str.trim()
        if (i === narrationCol) narrRight = Math.max(narrRight, it.x + it.w)
      }
      placed.push({ y: line.y, cells, narrRight, newPage: false, dated: dateCol >= 0 && !!parseDate(cells[dateCol]) })
    }
  }
  // measured on transaction lines only (footers like "End of statement" can span several columns)
  const narrationMaxRight = Math.max(0, ...placed.filter((p) => p.dated).map((p) => p.narrRight))

  // pass 2: merge wrapped narration lines into their row
  const rows: string[][] = []
  let last: Placed | null = null
  let lastRight = 0
  let lastY = 0
  for (const p of placed) {
    if (p.header) {
      if (!rows.length) rows.push(p.header)
      last = null
      continue
    }
    const onlyNarration = p.cells.every((v, i) => !v || i === narrationCol)
    const closeBelow = lastY - p.y > 0 && lastY - p.y < 16
    if (onlyNarration && last && narrationCol >= 0 && closeBelow) {
      // the line above ran to the column edge → a word was cut: join without a space
      const cut = lastRight >= narrationMaxRight - 3
      last.cells[narrationCol] += (cut ? '' : ' ') + p.cells[narrationCol]
      lastRight = p.narrRight
      lastY = p.y
      continue
    }
    rows.push(p.cells)
    last = p
    lastRight = p.narrRight
    lastY = p.y
  }
  return rows
}
