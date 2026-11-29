/**
 * One synthetic statement PDF per bank layout, all from the ledger in out/sample-truth.json.
 * No dependencies. Deterministic. Every person, account, VPA and reference is invented, and no
 * bank branding is used: each page is marked as synthetic.
 * Run from the repo root:  npx tsx scripts/generate-bank-pdfs.ts
 * Layout evidence per bank: docs/research/bank-formats.md §7.
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'out')
const truth = JSON.parse(readFileSync(join(outDir, 'sample-truth.json'), 'utf8'))

type Direction = 'debit' | 'credit'
interface Txn {
  i: number
  date: string
  amount: number
  direction: Direction
  balance: number
  channel: string
  ref: string // 12-digit transaction number (always present)
  name: string
  vpa: string
  bank: string
  note: string
}

const ledger: Txn[] = truth.transactions.map((t: any): Txn => {
  const c = t.csv.expected
  const p = t.pdf.expected
  return {
    i: t.i,
    date: t.date,
    amount: t.amount,
    direction: t.direction,
    balance: t.balance,
    channel: c.channel,
    ref: (p.ref ?? c.ref ?? String(620000000000 + t.i)).replace(/\D/g, '').slice(-12).padStart(12, '6'),
    name: c.counterpartyName ?? '',
    vpa: c.vpa ?? '',
    bank: c.bankCode ?? p.bankCode ?? 'DEMO',
    note: c.note ?? '',
  }
})
const OPENING: number = truth._meta.openingBalance

// ---------------------------------------------------------------- formatting

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const parts = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return { y, m, d, mon: MON[+m - 1], yy: y.slice(2) }
}
const fmt = {
  slashShort: (s: string) => ((p) => `${p.d}/${p.m}/${p.yy}`)(parts(s)),
  slash: (s: string) => ((p) => `${p.d}/${p.m}/${p.y}`)(parts(s)),
  dash: (s: string) => ((p) => `${p.d}-${p.m}-${p.y}`)(parts(s)),
  dashShort: (s: string) => ((p) => `${p.d}-${p.m}-${p.yy}`)(parts(s)),
  monShort: (s: string) => ((p) => `${p.d}-${p.mon}-${p.yy}`)(parts(s)),
  monDash: (s: string) => ((p) => `${p.d}-${p.mon}-${p.y}`)(parts(s)),
  monSpace: (s: string) => ((p) => `${p.d} ${p.mon} ${p.y}`)(parts(s)),
  monSpaceShort: (s: string) => ((p) => `${p.d} ${p.mon} ${p.yy}`)(parts(s)),
}
const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sum = (list: Txn[], d: Direction) => list.filter((t) => t.direction === d).reduce((s, t) => s + Math.round(t.amount * 100), 0) / 100

const dir = (t: Txn) => (t.direction === 'debit' ? 'DR' : 'CR')
const INTEREST = 'Int.Pd:01-07-2026 to 30-09-2026'

/** Narration text per channel, in the bank's style. */
function narrate(style: Record<string, (t: Txn) => string>): (t: Txn) => string {
  const common: Record<string, (t: Txn) => string> = {
    UPI: (t) => `UPI/${dir(t)}/${t.ref}/${t.name}/${t.bank}/${t.vpa}/${t.note || 'UPI'}`,
    NEFT: (t) => `NEFT-${t.bank}N6${t.ref.slice(-10)}-${t.name}-${t.note}`,
    IMPS: (t) => `IMPS/${t.ref}/${t.name}/${t.bank}/${t.note}`,
    NACH: (t) => `ACH-${dir(t)}-${t.name}-${t.ref}`,
    ATM: (t) => `ATM WDL/${t.ref}/DEMO NAGAR`,
    POS: (t) => `POS/${t.name}/${t.ref}/CHENNAI`,
    CASH_DEPOSIT: () => 'BY CASH DEPOSIT-DEMO NAGAR',
    INTEREST: () => INTEREST,
    CHARGES: (t) => `${t.note} 01-07-2026 TO 30-09-2026`,
  }
  return (t) => (style[t.channel] ?? common[t.channel])(t)
}

// ---------------------------------------------------------------- PDF writer (base-14 Courier)
// A Courier space is exactly as wide as pdf.js's "new text item" threshold, so the slight negative
// word spacing (Tw) below keeps phrases such as "Tran Date" in one item, as in real statements.

type Op = { x: number; y: number; s: string; size: number; bold?: boolean }
const SIZE = 7
const CW = SIZE * 0.6
const at = (x: number, y: number, s: string, size = SIZE, bold = false): Op => ({ x, y, s, size, bold })
const rightAt = (xr: number, y: number, s: string, size = SIZE, bold = false): Op => at(xr - s.length * size * 0.6, y, s, size, bold)
/** Cut text into fixed-width pieces, mid-token, as bank PDFs do. */
const wrap = (s: string, chars: number) => (s.match(new RegExp(`.{1,${chars}}`, 'g')) ?? ['']).map((x) => x.trim()).filter(Boolean)

const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex')
const md5 = (...b: Buffer[]) => createHash('md5').update(Buffer.concat(b)).digest()
function rc4(key: Buffer, data: Buffer): Buffer {
  const s = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const out = Buffer.alloc(data.length)
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255
    j = (j + s[i]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
    out[k] = data[k] ^ s[(s[i] + s[j]) & 255]
  }
  return out
}

/** `password` adds the PDF standard security handler (40-bit RC4, revision 2). */
function buildPdf(pages: Op[][], w: number, h: number, password?: string): Buffer {
  const esc = (s: string) => s.replace(/[\\()]/g, '\\$&')
  const streams = pages.map((ops) =>
    ops.map((o) => `BT /${o.bold ? 'F2' : 'F1'} ${o.size} Tf ${(-0.06 * o.size).toFixed(2)} Tw 1 0 0 1 ${o.x.toFixed(2)} ${o.y.toFixed(2)} Tm (${esc(o.s)}) Tj ET`).join('\n'),
  )
  let fileKey: Buffer | null = null
  let trailerExtra = ''
  let encryptDict = ''
  if (password) {
    const pad = (s: string) => Buffer.concat([Buffer.from(s, 'latin1'), PAD]).subarray(0, 32)
    const id = md5(Buffer.from('hushbook-synthetic'))
    const O = rc4(md5(pad(password)).subarray(0, 5), pad(password))
    const P = Buffer.alloc(4)
    P.writeInt32LE(-4)
    fileKey = md5(pad(password), O, P, id).subarray(0, 5)
    const U = rc4(fileKey, PAD)
    encryptDict = `<< /Filter /Standard /V 1 /R 2 /O <${O.toString('hex')}> /U <${U.toString('hex')}> /P -4 >>`
    trailerExtra = ` /ID [<${id.toString('hex')}> <${id.toString('hex')}>]`
  }
  const bodies: Buffer[] = []
  const text = (s: string) => bodies.push(Buffer.from(s, 'latin1'))
  text('<< /Type /Catalog /Pages 2 0 R >>')
  text(`<< /Type /Pages /Count ${streams.length} /Kids [${streams.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`)
  text('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
  text('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>')
  streams.forEach((s, i) => {
    text(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`)
    const n = 6 + i * 2
    let data: Buffer = Buffer.from(s, 'latin1')
    if (fileKey) {
      const objKey = md5(fileKey, Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0])).subarray(0, 10)
      data = rc4(objKey, data)
    }
    bodies.push(Buffer.concat([Buffer.from(`<< /Length ${data.length} >>\nstream\n`), data, Buffer.from('\nendstream')]))
  })
  if (encryptDict) {
    text(encryptDict)
    trailerExtra += ` /Encrypt ${bodies.length} 0 R`
  }
  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n')]
  let length = chunks[0].length
  const offsets = bodies.map((b, i) => {
    const obj = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), b, Buffer.from('\nendobj\n')])
    chunks.push(obj)
    length += obj.length
    return length - obj.length
  })
  let tail = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`
  tail += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  tail += `trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R${trailerExtra} >>\nstartxref\n${length}\n%%EOF\n`
  chunks.push(Buffer.from(tail))
  return Buffer.concat(chunks)
}

// ---------------------------------------------------------------- layout engine

type Header = { x: number; dy: number; s: string; right?: boolean }
interface Layout {
  id: string
  evidence: 'measured' | 'reported' | 'guess'
  note: string
  size: [number, number]
  newestFirst?: boolean
  headerEveryPage: boolean
  /** header pieces; dy is relative to the header baseline */
  header: Header[]
  narration: (t: Txn) => string
  /** draws one transaction with its first-line baseline near y; returns the height used */
  row: (t: Txn, y: number, narration: string, sno: number) => { ops: Op[]; height: number }
  /** account block above the first table */
  intro?: string[]
  /** repeated at the top of every page (not the table header) */
  pageTop?: (page: number, h: number) => Op[]
  /** between the header and the first row of the first table */
  opening?: (y: number) => { ops: Op[]; height: number }
  /** after the last row */
  summary?: (y: number, list: Txn[]) => Op[]
  footer?: (page: number, pages: number) => Op[]
  password?: string
}

function render(l: Layout): Buffer {
  const [w, h] = l.size
  const list = l.newestFirst ? [...ledger].reverse() : ledger
  const pages: Op[][] = []
  let ops: Op[] = []
  let y = 0
  const newPage = () => {
    ops = []
    pages.push(ops)
    const n = pages.length
    ops.push(at(30, h - 18, `SAMPLE - SYNTHETIC DATA - ${l.id.toUpperCase()}-STYLE LAYOUT - NOT A BANK DOCUMENT`, 6.5, true))
    if (l.pageTop) ops.push(...l.pageTop(n, h))
    y = h - 44
    if (n === 1) {
      for (const line of l.intro ?? ['Account Holder : ARJUN DEMO KUMAR', 'Account Number : XXXXXXXXXXX0042', 'IFSC Code : DEMO0000042']) {
        ops.push(at(34, y, line, 8))
        y -= 13
      }
      y -= 14
    } else if (l.pageTop) y -= 130
    if (n === 1 || l.headerEveryPage) {
      for (const c of l.header) ops.push(c.right ? rightAt(c.x, y + c.dy, c.s, SIZE, true) : at(c.x, y + c.dy, c.s, SIZE, true))
      y += Math.min(0, ...l.header.map((c) => c.dy)) - 24
    }
    if (n === 1 && l.opening) {
      const o = l.opening(y)
      ops.push(...o.ops)
      y -= o.height
    }
  }
  newPage()
  list.forEach((t, k) => {
    let r = l.row(t, y, l.narration(t), k + 1)
    if (y - r.height < 60) {
      newPage()
      r = l.row(t, y, l.narration(t), k + 1)
    }
    ops.push(...r.ops)
    y -= r.height
  })
  if (l.summary) {
    if (y < 130) newPage()
    ops.push(...l.summary(y - 12, list))
  }
  if (l.footer) pages.forEach((p, i) => p.push(...l.footer!(i + 1, pages.length)))
  return buildPdf(pages, w, h, l.password)
}

/** Debit / credit placed in their own right-aligned columns; `empty` is printed in the other one. */
function drCr(t: Txn, y: number, debitRight: number, creditRight: number, empty = ''): Op[] {
  const [dr, cr] = t.direction === 'debit' ? [money(t.amount), empty] : [empty, money(t.amount)]
  return [dr && rightAt(debitRight, y, dr), cr && rightAt(creditRight, y, cr)].filter(Boolean) as Op[]
}
const stack = (x: number, y: number, lines: string[], pitch: number) => lines.map((s, i) => at(x, y - i * pitch, s))
const h1 = (...cells: [number, string, number?, boolean?][]): Header[] => cells.map(([x, s, dy, right]) => ({ x, s, dy: dy ?? 0, right }))

// ---------------------------------------------------------------- bank layouts

const sbiNarration = narrate({
  UPI: (t) => `${t.direction === 'debit' ? 'TO' : 'BY'} TRANSFER-UPI/${dir(t)}/${t.ref}/${t.name}/${t.bank}/${t.vpa}/${t.note || 'UPI'}--`,
  NEFT: (t) => `BY TRANSFER-NEFT*${t.bank}0000000*${t.bank}N6${t.ref.slice(-10)}*${t.name}--`,
  ATM: (t) => `ATM WDL-ATM CASH ${t.ref.slice(-4)} DEMO NAGAR--`,
  POS: (t) => `by debit card-OTHPOS${t.ref}${t.name} CHENNAI--`,
  CHARGES: (t) => `DEBIT-${t.note} 01-07-2026 TO 30-09-2026--`,
  INTEREST: () => 'CREDIT INTEREST--',
})

const hdfcNarration = narrate({
  UPI: (t) => `UPI-${t.name}-${t.vpa}-${t.bank}0000000-${t.ref}-${t.note || 'UPI'}`,
  NEFT: (t) => `NEFT CR-${t.bank}0000000-${t.name}-ARJUN DEMO KUMAR-${t.bank}N6${t.ref.slice(-10)}`,
  IMPS: (t) => `IMPS-${t.ref}-${t.name}-${t.bank}-XXXXXXX2222-${t.note}`,
  NACH: (t) => `ACH D- ${t.name}-${t.ref.slice(-10)}`,
  ATM: (t) => `ATW-416000XXXXXX0000-DEMO${t.ref.slice(-4)}-CHENNAI`,
  POS: (t) => `POS 416000XXXXXX0000 ${t.name}`,
  INTEREST: () => 'INTEREST PAID TILL 30-SEP-2026',
})

const layouts: Layout[] = [
  {
    id: 'iob',
    evidence: 'measured',
    note: 'Header over 4 lines; block rows; dd-Mon-yy; "-" empty; value date in brackets; narration left of its header word',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([283, 'Ref No.', 5.6], [49.6, 'Date(Value', 3.3], [333, 'Transaction', 3.3], [167.6, 'Particulars'], [398, 'Debit(Rs)'], [455.5, 'Credit(Rs)'], [507, 'Balance(Rs)'], [62.7, 'Date)', -5.4], [274.5, '/Cheque No', -5.5], [346, 'Type', -5.4]),
    narration: narrate({ UPI: (t) => `UPI/${t.ref}/${dir(t)}/ ${t.name.slice(0, 18).trim()}/${t.bank}/${t.vpa}/${t.note || 'UPI'}` }),
    row: (t, y, n) => {
      const lines = wrap(n, 38)
      const ops = [at(45, y, fmt.monShort(t.date)), at(278, y - 4, `S${t.ref.slice(-8)}`), at(333, y - 4, 'Transfer'), at(45, y - 9, `(${fmt.monShort(t.date)})`)]
      if (t.direction === 'debit') ops.push(rightAt(437, y - 4, money(t.amount)), at(496, y - 4, '-'))
      else ops.push(at(437, y - 4, '-'), rightAt(496, y - 4, money(t.amount)))
      ops.push(rightAt(562, y - 4, money(t.balance)))
      if (lines.length === 1) ops.push(at(112, y - 4, lines[0]))
      else lines.forEach((s, i) => ops.push(at(112, y - i * 9, s)))
      return { ops, height: Math.max(22, lines.length * 9 + 8) }
    },
    footer: (p, n) => [at(277, 15, `Page ${p} of ${n}`)],
  },
  {
    id: 'sbi',
    evidence: 'measured',
    note: 'Two-line header; "d Mon yyyy" that wraps onto two lines when the day has two digits; narration 9pt pitch; blank empty cells',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([38, 'Txn Date'], [91, 'Value'], [144, 'Description'], [276, 'Ref No./Cheque'], [389, 'Debit'], [449, 'Credit'], [519, 'Balance'], [91, 'Date', -10], [276, 'No.', -10]),
    intro: ['Account Name : Mr. ARJUN DEMO KUMAR', 'Account Number : 00000000000000042', 'IFS Code : DEMO0000042', `Balance as on 1 Aug 2026 : ${money(OPENING)}`, 'Account Statement from 1 Aug 2026 to 31 Oct 2026'],
    narration: sbiNarration,
    row: (t, y, n) => {
      const lines = wrap(n, 28)
      const p = parts(t.date)
      const day = +p.d
      const ops: Op[] = []
      for (const x of [41, 94]) {
        if (day < 10) ops.push(at(x, y, `${day} ${p.mon} ${p.y}`, 6.5))
        else ops.push(at(x + 17, y, `${day} ${p.mon}`, 6.5), at(x + 26, y - 9, p.y, 6.5))
      }
      ops.push(...stack(144, y, lines, 9), ...drCr(t, y, 414, 478), rightAt(557, y, money(t.balance)))
      if (t.channel === 'UPI') ops.push(at(276, y - 9, 'TRANSFER TO'), at(276, y - 18, t.ref.padStart(13, '4')))
      return { ops, height: Math.max(31, lines.length * 9 + 4) }
    },
    footer: () => [at(44, 30, '**This is a computer generated statement and does not require a signature.')],
  },
  {
    id: 'sbi-yono',
    evidence: 'reported',
    note: 'Only the "Balance" header word is in the text layer; dd/mm/yyyy for both dates; "-" empty; Brought Forward summary',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([519, 'Balance']),
    intro: ['Statement From : 01-08-2026 to 31-10-2026', 'Account Number : 00000000000000042'],
    narration: narrate({ UPI: (t) => `${t.direction === 'debit' ? 'WDL' : 'DEP'} TFR UPI/${dir(t)}/${t.ref}/${t.name}/${t.bank}/${t.vpa}/${t.note || 'UPI'}` }),
    row: (t, y, n) => {
      const lines = wrap(n, 30)
      const ops = [at(34, y, fmt.slash(t.date)), at(88, y, fmt.slash(t.date)), ...stack(142, y, lines, 9), at(285, y, '-'), ...drCr(t, y, 420, 485, '-'), rightAt(560, y, money(t.balance))]
      return { ops, height: Math.max(20, lines.length * 9 + 6) }
    },
    summary: (y, list) => [
      at(34, y, 'Statement Summary', 8, true),
      at(34, y - 14, 'Brought Forward'), at(160, y - 14, 'Total Debits'), at(290, y - 14, 'Total Credits'), at(430, y - 14, 'Closing Balance'),
      at(34, y - 26, money(OPENING)), at(160, y - 26, money(sum(list, 'debit'))), at(290, y - 26, money(sum(list, 'credit'))), at(430, y - 26, money(list[list.length - 1].balance)),
    ],
  },
  {
    id: 'hdfc',
    evidence: 'measured',
    note: 'Header on page 1 only; account block repeats on every page; wrapped narration 17pt below the dated line; dd/mm/yy; summary block',
    size: [638, 842],
    headerEveryPage: false,
    header: h1([40, 'Date'], [153, 'Narration'], [292, 'Chq./Ref.No.'], [362, 'Value Dt'], [405, 'Withdrawal Amt.'], [491, 'Deposit Amt.'], [564, 'Closing Balance']),
    pageTop: (p, h) => [
      at(292, h - 25, `Page No .: ${p}`), at(514, h - 25, 'Statement of account'), at(340, h - 60, 'Account Branch : DEMO NAGAR'), at(340, h - 72, 'City : CHENNAI 600000'),
      at(34, h - 97, 'MR. ARJUN DEMO KUMAR'), at(340, h - 96, 'Account No : 00000000000042'), at(34, h - 110, 'DEMO NAGAR, CHENNAI'), at(340, h - 108, 'RTGS/NEFT IFSC : DEMO0000042'),
      at(34, h - 130, 'Statement From : 01/08/2026  To : 31/10/2026'),
    ],
    intro: [' ', ' ', ' ', ' ', ' ', ' ', ' '],
    narration: hdfcNarration,
    row: (t, y, n) => {
      const lines = wrap(n, 40)
      const ops = [
        at(34, y, fmt.slashShort(t.date), 6.5), ...stack(68, y, lines, 17.4).map((o) => ({ ...o, size: 6.8 })), at(289, y, t.ref.padStart(16, '0'), 6.2),
        at(362, y, fmt.slashShort(t.date), 6.5), ...drCr(t, y, 470, 548), rightAt(627, y, money(t.balance)),
      ]
      return { ops, height: lines.length * 17.4 }
    },
    summary: (y, list) => [
      at(68, y, 'STATEMENT SUMMARY :-', 8, true),
      at(141, y - 11, 'Opening Balance'), at(298, y - 11, 'Dr Count'), at(361, y - 11, 'Cr Count'), at(425, y - 11, 'Debits'), at(501, y - 11, 'Credits'), at(572, y - 11, 'Closing Bal'),
      rightAt(186, y - 22, money(OPENING)), at(311, y - 22, String(list.filter((t) => t.direction === 'debit').length)), at(373, y - 22, String(list.filter((t) => t.direction === 'credit').length)),
      rightAt(452, y - 22, money(sum(list, 'debit'))), rightAt(530, y - 22, money(sum(list, 'credit'))), rightAt(608, y - 22, money(list[list.length - 1].balance)),
    ],
    footer: () => [at(28, 40, 'DEMO BANK LIMITED'), at(28, 30, '*Closing balance includes funds earmarked for hold and uncleared funds'), at(28, 20, 'Contents of this statement will be considered correct if no error is reported within 30 days.')],
  },
  {
    id: 'icici',
    evidence: 'measured',
    note: 'Deposits column BEFORE withdrawals; MODE column; narration centred on the dated line (+5/-4pt); B/F row; summary table above the header; legend and TOTAL after',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([27, 'DATE'], [76, 'MODE**'], [158, 'PARTICULARS'], [387, 'DEPOSITS'], [444, 'WITHDRAWALS'], [546, 'BALANCE']),
    intro: ['ACCOUNT DETAILS - INR', 'ACCOUNT TYPE          A/c BALANCE(I)      TOTAL BALANCE(I+II)', `Savings A/c XXXXXXXX0042    ${money(OPENING)}`, 'Statement of Transactions in Savings Account Number: XXXXXXXX0042 for the period August 01, 2026 - October 31, 2026'.slice(0, 100)],
    narration: narrate({
      UPI: (t) => `UPI/${t.name}/${t.vpa}/${t.note || 'UPI'}/${t.bank} BANK/${t.ref}`,
      IMPS: (t) => `MMT/IMPS/${t.ref}/${t.note}/${t.name}/${t.bank}`,
      NACH: (t) => `ACH/${t.name}/${t.ref}`,
      POS: (t) => `VPS/${t.name}/${t.ref}/CHENNAI`,
      INTEREST: () => `000000000042:${INTEREST}`,
    }),
    opening: (y) => ({ ops: [at(27, y, fmt.dash('2026-08-01')), at(158, y, 'B/F'), rightAt(576, y, money(OPENING))], height: 16 }),
    row: (t, y, n) => {
      const lines = wrap(n, 50)
      const base = y - (lines.length > 1 ? 5 : 0)
      const ops: Op[] = [at(27, base, fmt.dash(t.date))]
      if (t.channel === 'UPI') ops.push(at(76, base, 'MOBILE BANKING', 6))
      if (lines.length === 1) ops.push(at(158, base, lines[0], 6.5))
      else if (lines.length === 2) ops.push(at(158, base + 5, lines[0], 6.5), at(158, base - 4, lines[1], 6.5))
      else ops.push(at(158, base + 9, lines[0], 6.5), at(158, base, lines[1], 6.5), at(158, base - 9, lines.slice(2).join(''), 6.5))
      ops.push(...(t.direction === 'credit' ? [rightAt(419, base, money(t.amount))] : [rightAt(503, base, money(t.amount))]), rightAt(576, base, money(t.balance)))
      return { ops, height: lines.length === 1 ? 12 : lines.length === 2 ? 19 : 28 }
    },
    summary: (y, list) => [at(158, y, 'TOTAL:'), rightAt(419, y, money(sum(list, 'credit'))), rightAt(503, y, money(sum(list, 'debit'))), at(27, y - 24, 'Legends for transactions in your account statement'), at(27, y - 36, 'VPS/IPS - Debit card transaction   MMT - IMPS   BIL - Bill payment')],
    footer: (p, n) => [at(524, 20, `Page ${p} of ${n}`)],
  },
  {
    id: 'axis',
    evidence: 'measured',
    note: 'Header on page 1 only ("Init. / Br" split); first narration line 9pt ABOVE the dated line; OPENING BALANCE row; TRANSACTION TOTAL and CLOSING BALANCE after',
    size: [595, 842],
    headerEveryPage: false,
    header: h1([40, 'Tran Date'], [92, 'Chq No'], [203, 'Particulars'], [339, 'Debit'], [400, 'Credit'], [473, 'Balance'], [538, 'Init.'], [541, 'Br', -9]),
    narration: narrate({
      UPI: (t) => `UPI/P2${t.vpa.startsWith('9000') ? 'A' : 'M'}/${t.ref}/${t.name}/${t.note || 'UPI'}/${t.bank} BANK`,
      NEFT: (t) => `NEFT/${t.bank}N6${t.ref.slice(-10)}/${t.name}/${t.note}`,
      NACH: (t) => `ACH-${dir(t)}-${t.name}-${t.ref}`,
      INTEREST: () => `000000000000042:${INTEREST}`,
    }),
    opening: (y) => ({ ops: [at(132, y, 'OPENING BALANCE'), rightAt(525, y, OPENING.toFixed(2))], height: 22 }),
    row: (t, y, n) => {
      const lines = wrap(n, 40)
      const base = y - (lines.length > 1 ? 9 : 0)
      const ops: Op[] = [at(39, base, fmt.dash(t.date), 6.5), at(539, base, '1042', 6.5)]
      lines.forEach((s, i) => ops.push(at(132, lines.length === 1 ? base : base + 9 - i * 9, s, 6.5)))
      ops.push(t.direction === 'debit' ? rightAt(376, base, t.amount.toFixed(2)) : rightAt(436, base, t.amount.toFixed(2)), rightAt(525, base, t.balance.toFixed(2)))
      return { ops, height: lines.length === 1 ? 13 : 13 + 9 * (lines.length - 1) }
    },
    summary: (y, list) => [at(132, y, 'TRANSACTION TOTAL'), rightAt(376, y, sum(list, 'debit').toFixed(2)), rightAt(436, y, sum(list, 'credit').toFixed(2)), at(132, y - 20, 'CLOSING BALANCE'), rightAt(525, y - 20, list[list.length - 1].balance.toFixed(2)), at(38, y - 60, '++++ End of Statement ++++')],
  },
  {
    id: 'kotak',
    evidence: 'reported',
    note: '"#" serial column; "02 Mar 2026"; Opening Balance row with "-" cells; Account Summary table after',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([30, '#'], [52, 'Date'], [118, 'Description'], [270, 'Chq/Ref. No.'], [352, 'Withdrawal (Dr.)'], [432, 'Deposit (Cr.)'], [525, 'Balance']),
    narration: narrate({ UPI: (t) => `UPI/${t.name}/${t.ref}/${t.note || 'UPI'}`, INTEREST: () => `Int.Pd:01-07-2026 to 30-09-2026` }),
    opening: (y) => ({ ops: [at(30, y, '-'), at(52, y, '-'), at(118, y, 'Opening Balance'), at(270, y, '-'), at(400, y, '-'), at(470, y, '-'), rightAt(560, y, money(OPENING))], height: 18 }),
    row: (t, y, n, sno) => {
      const lines = wrap(n, 34)
      const ops = [at(30, y, String(sno)), at(52, y, fmt.monSpace(t.date)), ...stack(118, y, lines, 9), at(270, y, `${t.channel === 'UPI' ? 'UPI-' : ''}${t.ref}`), ...drCr(t, y, 420, 490), rightAt(560, y, money(t.balance))]
      return { ops, height: lines.length * 9 + 7 }
    },
    summary: (y, list) => [at(30, y, 'Account Summary', 8, true), at(150, y - 14, 'Opening Balance'), at(260, y - 14, 'Withdrawals'), at(360, y - 14, 'Deposits'), at(460, y - 14, 'Closing Balance'), at(30, y - 26, 'Savings Account (SA):'), at(150, y - 26, money(OPENING)), at(260, y - 26, money(sum(list, 'debit'))), at(360, y - 26, money(sum(list, 'credit'))), at(460, y - 26, money(list[list.length - 1].balance))],
  },
  {
    id: 'pnb',
    evidence: 'measured',
    note: 'Newest first; header on page 1 only; narration column LAST, centred, long lines starting left of "Remarks"; single Amount + DR/CR column',
    size: [612, 792],
    newestFirst: true,
    headerEveryPage: false,
    header: h1([54, 'Date'], [94, 'Instrument ID'], [163, 'Amount'], [209, 'Type'], [260, 'Balance'], [403, 'Remarks']),
    narration: narrate({
      UPI: (t) => `UPI/${t.ref}/P2${t.vpa.startsWith('9000') ? 'V' : 'M'}/${t.vpa}/${t.name}`,
      INTEREST: () => `0000000000000042:${INTEREST}`,
    }),
    row: (t, y, n) => {
      const lines = wrap(n, 52)
      // narration cells are centred under "Remarks", as in the sampled statement
      const centred = lines.map((s, i) => at(422 - (s.length * 3.9) / 2, y - i * 9, s, 6.5))
      const ops = [at(42, y, fmt.slash(t.date)), rightAt(190, y, t.amount.toFixed(2)), at(213, y, dir(t)), rightAt(300, y, money(t.balance)), ...centred]
      return { ops, height: lines.length * 9 + 8 }
    },
    footer: () => [at(34, 25, 'This is a computer generated statement.')],
  },
  {
    id: 'union',
    evidence: 'measured',
    note: 'Landscape; newest first; "(Dr)/(Cr)" suffix on amount and balance; second narration line 9pt below, starting left of "Remarks" under "Transaction Id"',
    size: [842, 595],
    newestFirst: true,
    headerEveryPage: true,
    header: h1([62, 'S.No'], [105, 'Date'], [143, 'Transaction Id'], [285, 'Remarks'], [414, 'Amount(Rs.)'], [486, 'Balance(Rs.)']),
    narration: narrate({ UPI: (t) => `UPI${t.direction === 'debit' ? 'AR' : 'AB'}/${t.ref}/${dir(t)}/${t.name}/${t.bank}/${t.vpa}` }),
    row: (t, y, n, sno) => {
      const lines = wrap(n, 38)
      const suffix = t.direction === 'debit' ? '(Dr)' : '(Cr)'
      const ops = [at(69, y, String(sno), 6.5), at(93, y, fmt.slash(t.date), 6.5), at(148, y, `S${t.ref.slice(-8)}`, 6.5), ...stack(202, y, lines, 9).map((o) => ({ ...o, size: 6 })), rightAt(469, y, `${t.amount.toFixed(2)} ${suffix}`, 6.2), rightAt(543, y, `${t.balance.toFixed(2)} (Cr)`, 6.2)]
      return { ops, height: lines.length * 9 + 6 }
    },
    summary: (y) => [at(153, y, 'Closing Balance'), rightAt(543, y, `${ledger[ledger.length - 1].balance.toFixed(2)} Cr`), at(317, y - 30, 'This is system generated statement and does not require signature')],
  },
  {
    id: 'bob',
    evidence: 'measured',
    note: 'Core-banking print layout: dashed rules, dd-mm-yy, B/F row, second narration line 23pt below, Page Total / Grand Total',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([54, '-'.repeat(114), 12], [54, 'DATE'], [108, 'PARTICULARS'], [198, 'CHQ.NO.'], [276, 'WITHDRAWALS'], [390, 'DEPOSITS'], [492, 'BALANCE'], [54, '-'.repeat(114), -11]),
    narration: narrate({ UPI: (t) => `UPI/${t.ref}/${t.name}/${t.vpa}` }),
    opening: (y) => ({ ops: [at(54, y, fmt.dashShort('2026-08-01')), at(108, y, 'B/F'), rightAt(552, y, money(OPENING))], height: 23 }),
    row: (t, y, n) => {
      const lines = wrap(n, 38)
      const ops: Op[] = [at(54, y, fmt.dashShort(t.date)), ...stack(108, y, lines, 23), ...drCr(t, y, 438, 438).map((o) => ({ ...o, x: t.direction === 'debit' ? o.x - 96 : o.x })), rightAt(552, y, money(t.balance))]
      return { ops, height: lines.length * 23 }
    },
    summary: (y, list) => [at(108, y, 'Grand Total'), rightAt(342, y, money(sum(list, 'debit'))), rightAt(438, y, money(sum(list, 'credit'))), at(54, y - 20, '*** END OF STATEMENT ***')],
    footer: (p) => [at(54, 30, `Page No: ${p}`)],
  },
  {
    id: 'canara',
    evidence: 'guess',
    note: 'Narration block around the dated line, with a timestamp line (a date inside the narration) and a "Chq:" line below',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([40, 'Date'], [150, 'Particulars'], [352, 'Deposits'], [428, 'Withdrawals'], [515, 'Balance']),
    narration: (t) =>
      `${narrate({ UPI: (u) => `UPI/${dir(u)}/${u.ref}/${u.name}/${u.bank}/${u.vpa}/${u.note || 'UPI'} ${fmt.dash(u.date)} 18:22:10 //DEM${u.ref}` })(t)} Chq: ${t.ref}`,
    opening: (y) => ({ ops: [at(150, y, 'Opening Balance'), rightAt(558, y, money(OPENING))], height: 24 }),
    row: (t, y, n) => {
      const body = n.slice(0, n.lastIndexOf(' Chq: '))
      const stamp = body.match(/^(.*?) (\d{2}-\d{2}-\d{4} \d{2}:.*)$/)
      const lines = stamp ? [...wrap(stamp[1], 44), stamp[2]] : wrap(body, 44)
      const mid = Math.floor((lines.length - 1) / 2)
      const base = y - mid * 9
      const ops: Op[] = [at(40, base, fmt.dash(t.date)), ...stack(95, y, lines, 9), t.direction === 'credit' ? rightAt(395, base, money(t.amount)) : rightAt(485, base, money(t.amount)), rightAt(558, base, money(t.balance)), at(95, y - lines.length * 9, `Chq: ${t.ref}`)]
      return { ops, height: (lines.length + 1) * 9 + 10 }
    },
    summary: (y, list) => [at(150, y, 'Closing Balance'), rightAt(558, y, money(list[list.length - 1].balance))],
    footer: (p, n) => [at(270, 20, `page ${p} of ${n}`)],
  },
  {
    id: 'idfc',
    evidence: 'reported',
    note: 'Two-line header ("Withdrawals / (INR)"); date and time stacked; balance with " CR" suffix; blank empty cells; summary row before the table',
    size: [595, 842],
    headerEveryPage: true,
    header: h1([30, 'Date and'], [30, 'Time', -9], [84, 'Value Date'], [140, 'Transaction Details'], [288, 'Ref/Cheque'], [288, 'No.', -9], [362, 'Withdrawals'], [370, '(INR)', -9], [434, 'Deposits'], [442, '(INR)', -9], [510, 'Balance'], [510, '(INR)', -9]),
    intro: ['SAVINGS ACCOUNT DETAILS FOR A/C : 00000000042', 'STATEMENT PERIOD : 01-AUG-2026 to 31-OCT-2026', 'Opening Balance   Debits   Credits   Closing Balance', `${money(OPENING)} CR   ${money(sum(ledger, 'debit'))}   ${money(sum(ledger, 'credit'))}   ${money(ledger[ledger.length - 1].balance)} CR`],
    narration: narrate({ UPI: (t) => `UPI/MOB/${t.ref}/${t.name}/${t.note || 'UPI'}` }),
    row: (t, y, n) => {
      const lines = wrap(n, 32)
      const ops = [at(30, y, fmt.monSpaceShort(t.date)), at(30, y - 9, '18:22'), at(84, y, fmt.monSpaceShort(t.date)), ...stack(140, y, lines, 9), at(288, y, t.ref), ...drCr(t, y, 424, 494), rightAt(568, y, `${money(t.balance)} CR`)]
      return { ops, height: Math.max(2, lines.length) * 9 + 8 }
    },
  },
  {
    id: 'federal',
    evidence: 'guess',
    note: 'Landscape; "0.00" printed for the empty side; separate DR/CR column for the balance; totals block after',
    size: [842, 595],
    headerEveryPage: true,
    header: h1([34, 'Date'], [92, 'Value Date'], [160, 'Particulars'], [420, 'Tran Type'], [480, 'Cheque Details'], [570, 'Withdrawals'], [650, 'Deposits'], [725, 'Balance'], [790, 'DR/CR']),
    narration: narrate({ UPI: (t) => `UPI ${t.direction === 'debit' ? 'OUT' : 'IN'}/${t.ref}/${t.vpa}/${t.note || 'UPI'}/0000` }),
    row: (t, y, n) => {
      const lines = wrap(n, 58)
      const ops = [at(34, y, fmt.monDash(t.date).toUpperCase()), at(92, y, fmt.monDash(t.date).toUpperCase()), ...stack(160, y, lines, 9), at(420, y, 'TFR'), at(480, y, `S${t.ref.slice(-8)}`), ...drCr(t, y, 624, 692, '0.00'), rightAt(775, y, money(t.balance)), at(795, y, 'CR')]
      return { ops, height: lines.length * 9 + 7 }
    },
    summary: (y, list) => [at(160, y, 'GRAND TOTAL'), rightAt(624, y, money(sum(list, 'debit'))), rightAt(692, y, money(sum(list, 'credit')))],
    footer: (p, n) => [at(400, 20, `Page ${p} of ${n}`)],
  },
]
layouts.push({ ...layouts.find((l) => l.id === 'hdfc')!, id: 'hdfc-locked', password: 'demo1234', note: 'Same as hdfc, password-protected (password: demo1234)' })

// ---------------------------------------------------------------- write

const index: Record<string, unknown> = {}
for (const l of layouts) {
  const file = `bank-${l.id}.pdf`
  writeFileSync(join(outDir, file), render(l))
  index[l.id] = {
    file,
    evidence: l.evidence,
    layout: l.note,
    password: l.password ?? null,
    newestFirst: !!l.newestFirst,
    // always oldest-first, which is what the importer should return
    transactions: ledger.map((t) => ({ date: t.date, amount: t.amount, direction: t.direction, balance: t.balance, narration: l.narration(t) })),
  }
}
const meta = {
  description: 'Ground truth for the synthetic per-bank PDFs. All data invented. Compare narrations ignoring whitespace.',
  openingBalance: OPENING,
  evidence: { measured: 'positions copied from a real statement shape', reported: 'columns described by a parser project', guess: 'not verified' },
}
writeFileSync(join(outDir, 'bank-truth.json'), JSON.stringify({ _meta: meta, banks: index }) + '\n')
console.log(`${layouts.length} PDFs, ${ledger.length} transactions each -> ${outDir}`)
