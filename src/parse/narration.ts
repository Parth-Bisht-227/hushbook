// Rule-based narration parser (no AI). Bank-agnostic: strip bank wrappers, detect the channel,
// split on the line's delimiter and label each piece by its shape (ref, UPI ID, bank code…).
// Based on docs/research/bank-formats.md §4. Low-confidence results go to the on-device AI.
import type { Channel, Direction, ParsedNarration } from '@/core/types'

// ---------- pre-processing ----------
const PREFIX =
  /^(?:(?:TO|BY)\s+(?:TRANSFER|CLEARING)\s*-\s*|(?:MB|IB|INB|MOB)\s*[:/ -]\s*(?=UPI|IMPS|NEFT|RTGS)|INB\s+|Recd:\s*|Sent\s+(?=IMPS)|DEBIT-\s+)/i
const TRAILER = /\s*-*\s*TRANSFER\s+(?:TO|FROM)\s+\d{6,}.*$/i
const PSP_TAIL = /\s+\d{2}-\d{2}-\d{4}(?:\s+\d{2}:\d{2}(?::\d{2})?)?\s*\/\/\S*$|\s*\/\/\S*$/ // Canara: "<date time> //<psp id>"
const CHQ_TAIL = /\s+Chq:\s*\d+$/i

export function cleanNarration(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim()
  for (let i = 0; i < 3; i++) {
    const next = s.replace(PREFIX, '')
    if (next === s) break
    s = next
  }
  s = s.replace(TRAILER, '').replace(PSP_TAIL, '').replace(CHQ_TAIL, '')
  s = s.replace(/[-\s*]+$/, '').replace(/(\S)\/+$/, '$1').trim()
  s = s.replace(/^(IMPS)(\d{12})/i, '$1/$2') // SBI glues the ref to IMPS
  return s
}

// ---------- channel detection (first match wins; order matters) ----------
const REVERSAL = /\b(REV|REVERSAL|RVSL|REFUND|RFND|RETURN|RTN)\b|^REV-/i
const STRUCTURED = /^(?:REV-)?(UPI(?:AR|AB)?|NEFT|IMPS|RTGS|MMT\/IMPS)(?:\s+(?:CR|DR))?\s*[-/*]/i
const RULES: [Channel, RegExp][] = [
  ['INTEREST', /Int\.?\s?Pd|INT(EREST)?[\s.]*(PAID|CREDIT|CR\b)|CREDIT INTEREST|DEBIT INTEREST|\bSBINT\b/i],
  ['CASH_DEPOSIT', /\b(CASH|CSH)\s?DEP|\bBY\s+CASH\b|\bCDM\b|^CAM\//i],
  ['ATM', /\bATM\b|\b(ATW|ATL|NWD|EAW)\b|\bNFS\b|CASH\s?(WDL|WITHDRAWAL)|\bCWDR\b/i],
  ['NACH', /^(ACH|NACH|ECS)\b|\bACH\s?(D|DR|C|CR)\b|ACH\//i],
  ['UPI', /\bUPI(AR|AB)?\b/i],
  ['IMPS', /\bIMPS(?![A-Z])|\bMMT\//i],
  ['NEFT', /\bNEFT\b/i],
  ['RTGS', /\bRTGS\b/i],
  ['POS', /\b(POS|PCD|VPS|IPS|VIN|ECOM|PUR)\b|debit card/i],
  ['CHEQUE', /\b(CLG|CHQ|CTS|MICR|CHEQUE)\b/i],
  ['TRANSFER', /\b(SELF|OWN\s?A\/?C|SWEEP|TRF|TRANSFER|INF|FT)\b/i],
]
const CHARGES = /\b(CHGS?|CHRGS?|CHARGES?|FEE|PENALTY|PENAL|AMB|MIN\s?BAL)\b|\+\s?GST|\bGST\b/i

export function detectChannel(s: string, direction: Direction): Channel {
  const structured = STRUCTURED.exec(s)
  if (structured) {
    const head = structured[1].toUpperCase()
    if (head.startsWith('UPI')) return 'UPI'
    if (head.includes('IMPS')) return 'IMPS'
    return head as Channel
  }
  if (CHARGES.test(s) && (direction === 'debit' || REVERSAL.test(s))) return 'CHARGES'
  for (const [channel, re] of RULES) if (re.test(s)) return channel
  return 'OTHER'
}

// ---------- segment labelling ----------
type Label =
  | 'filler' | 'dir' | 'rev' | 'p2x' | 'rrn' | 'vpa' | 'ifsc' | 'utr' | 'bank4' | 'time' | 'date'
  | 'masked' | 'phone' | 'num' | 'psp' | 'bankName' | 'text'

const BANK4 =
  /^(SBIN|HDFC|ICIC|UTIB|KKBK|PUNB|BARB|CNRB|UBIN|IOBA|IDIB|BKID|CBIN|MAHB|UCBA|PSIB|YESB|IDFB|INDB|FDRL|KVBL|CIUB|TMBL|SIBL|KARB|DBSS|SCBL|HSBC|CITI|RATN|AUBL|ESFB|UJVN|PYTM|AIRP|IPOS|FINO|JIOP)$/i
const VPA_SEG = /^[a-z0-9._-]{1,}@[a-z][a-z0-9]*$/i
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/
const UTR = /^[A-Z]{4}[A-Z0-9]?\d{9,18}$/

function label(seg: string): Label {
  const t = seg.trim()
  if (/^(UPI|NA|N\/A|-|NO REMARKS?|NETBANK\b.*)?$/i.test(t)) return 'filler'
  if (/^(DR|CR)$/i.test(t)) return 'dir'
  if (/^(REV|REVERSAL|RVSL)$/i.test(t)) return 'rev'
  if (/^P2[AMPV]$/i.test(t)) return 'p2x'
  if (/^\d{12}$/.test(t)) return 'rrn'
  if (t.includes('@') && VPA_SEG.test(t)) return 'vpa'
  if (IFSC.test(t)) return 'ifsc'
  if (UTR.test(t)) return 'utr'
  if (BANK4.test(t)) return 'bank4'
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(t)) return 'time'
  if (/^\d{2}[-/]\d{2}[-/]\d{2,4}$/.test(t)) return 'date'
  if (/^[X*]+\d{2,6}$/i.test(t) || /^\d{4,6}[X*]{4,}\d{2,6}$/i.test(t)) return 'masked'
  if (/^[6-9]\d{9}$/.test(t)) return 'phone'
  if (/^\d+$/.test(t)) return 'num'
  if (/^[A-Z0-9]{17,}$/i.test(t) && /\d/.test(t) && /[A-Z]/i.test(t)) return 'psp'
  if (/\bBANK\b|BANK$|^State Bank/i.test(t)) return 'bankName'
  return /[A-Z]/i.test(t) ? 'text' : 'num'
}

type Labelled = { segs: string[]; labels: Label[] }
function labelAll(segs: string[]): Labelled {
  const clean = segs.map((s) => s.trim())
  return { segs: clean, labels: clean.map(label) }
}
const first = (l: Labelled, ...want: Label[]) => {
  const i = l.labels.findIndex((x) => want.includes(x))
  return i >= 0 ? l.segs[i] : null
}
const textIdx = (l: Labelled) => l.labels.flatMap((x, i) => (x === 'text' ? [i] : []))
function bankCodeOf(l: Labelled): string | null {
  const ifsc = first(l, 'ifsc')
  return ifsc ? ifsc.slice(0, 4).toUpperCase() : first(l, 'bank4')?.toUpperCase() ?? null
}

function pickDelimiter(body: string): string | null {
  const counts = ['/', '*', '-'].map((d) => [d, body.split(d).length - 1] as const)
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : null
}

type Fields = Pick<ParsedNarration, 'ref' | 'counterpartyName' | 'vpa' | 'bankCode' | 'note' | 'p2x'> & {
  structuralReversal?: boolean
  leftovers?: number
}
const EMPTY: Fields = { ref: null, counterpartyName: null, vpa: null, bankCode: null, note: null, p2x: null }

// ---------- UPI ----------
function parseUpi(s: string): Fields {
  const body = s.replace(/^REV-/i, '')
  const m = /^UPI(?:AR|AB)?([-/])/i.exec(body)
  if (!m) return genericFields(body)
  const rest = body.slice(m[0].length)
  return m[1] === '-' ? upiHyphen(rest) : upiSlash(rest)
}

function upiSlash(rest: string): Fields {
  const l = labelAll(rest.split('/'))
  // "UPI/REV/<ref>" marks a reversal; "…/SWIGGY/…/REVERSAL" is just a note on a refund
  const revIdx = l.labels.indexOf('rev')
  const firstText = l.labels.indexOf('text')
  const structuralRev = revIdx >= 0 && (firstText < 0 || revIdx < firstText)
  if (revIdx >= 0 && !structuralRev) l.labels[revIdx] = 'text'
  const texts = textIdx(l)
  const vpaIdx = l.labels.indexOf('vpa')
  const p2x = first(l, 'p2x')?.toUpperCase() ?? null
  const base: Fields = { ...EMPTY, ref: first(l, 'rrn'), vpa: first(l, 'vpa'), bankCode: bankCodeOf(l), p2x }
  const lastText = texts.length ? l.segs[texts[texts.length - 1]] : null

  if (structuralRev) return { ...base, note: lastText, structuralReversal: true }
  // IOB / SBI: UPI/<ref>/DR/<NAME>/<BANK>/<filler>: a 3–4 letter capitals code right after the name
  // with only filler after it is the payer's bank, not a note
  if (texts.length === 2 && texts[1] === texts[0] + 1 && /^[A-Z]{3,4}$/.test(l.segs[texts[1]]) && l.labels.slice(texts[1] + 1).every((x) => x === 'filler')) {
    return { ...base, counterpartyName: l.segs[texts[0]], bankCode: base.bankCode ?? l.segs[texts[1]], note: null }
  }
  // PNB: UPI/<ref>/P2M/<vpa>/<NAME>
  if (p2x && vpaIdx >= 0 && texts.some((i) => i > vpaIdx)) {
    return { ...base, counterpartyName: l.segs[texts.find((i) => i > vpaIdx)!] }
  }
  // Bank of Baroda: UPI/<ref>/<time>/UPI/<vpa>/<note> → no name
  if (l.labels.includes('time')) return { ...base, note: lastText }
  // ICICI (new): UPI/<ref>/<note>/<vpa>/<bank name>/<psp id>
  if (l.labels.includes('psp') && l.labels[0] === 'rrn' && texts.length === 1 && texts[0] < vpaIdx) {
    return { ...base, note: lastText }
  }
  return {
    ...base,
    counterpartyName: texts.length ? l.segs[texts[0]] : null,
    note: texts.length > 1 ? lastText : null,
    leftovers: Math.max(0, texts.length - 2),
  }
}

function upiHyphen(rest: string): Fields {
  const segs = rest.split('-').map((x) => x.trim())
  let vpaIdx = segs.findIndex((x) => x.includes('@'))
  if (vpaIdx < 0) return genericFields(rest)
  // VPAs may contain hyphens ("gpay-11000000001@okbizaxis", "9000067890-2@ybl")
  let start = vpaIdx
  const local = segs[vpaIdx].split('@')[0]
  if (/^\d+$/.test(local) && start > 0 && /^(?:[a-z0-9._]+|\d+)$/.test(segs[start - 1])) start--
  const vpa = segs.slice(start, vpaIdx + 1).join('-')
  const before = labelAll(segs.slice(0, start))
  const after = labelAll(segs.slice(vpaIdx + 1))
  const all: Labelled = { segs: [...before.segs, ...after.segs], labels: [...before.labels, ...after.labels] }
  const nameParts = textIdx(before).map((i) => before.segs[i])
  const afterTexts = textIdx(after)
  vpaIdx = start
  return {
    ...EMPTY,
    ref: first(all, 'rrn'),
    vpa,
    bankCode: bankCodeOf(all),
    counterpartyName: nameParts.length ? nameParts.join('-') : null,
    note: afterTexts.length ? after.segs[afterTexts[afterTexts.length - 1]] : null,
  }
}

// ---------- NEFT / IMPS / RTGS / generic ----------
function genericFields(body: string, opts: { reversal?: boolean } = {}): Fields {
  const delim = pickDelimiter(body)
  let segs: string[]
  if (delim) segs = body.split(delim)
  else {
    const m = /^(\S+)\s+(.+)$/.exec(body) // "NEFT <UTR> <NAME>"
    segs = m && ['rrn', 'utr'].includes(label(m[1])) ? [m[1], m[2]] : [body]
  }
  const l = labelAll(segs)
  const texts = textIdx(l)
  const ref = first(l, 'rrn', 'utr')
  const lastText = texts.length ? l.segs[texts[texts.length - 1]] : null
  const base: Fields = { ...EMPTY, ref, bankCode: bankCodeOf(l), p2x: first(l, 'p2x')?.toUpperCase() ?? null }
  if (opts.reversal) return { ...base, note: lastText, structuralReversal: true }
  return {
    ...base,
    counterpartyName: texts.length ? l.segs[texts[0]] : null,
    note: texts.length > 1 ? lastText : null,
    leftovers: Math.max(0, texts.length - 2),
  }
}

function parseBankTransfer(s: string, channel: 'NEFT' | 'IMPS' | 'RTGS'): Fields {
  // ICICI: MMT/IMPS/<ref>/<remark>/<NAME>/<bank>
  if (/^MMT\/IMPS\//i.test(s)) {
    const l = labelAll(s.split('/').slice(2))
    const texts = textIdx(l)
    return {
      ...EMPTY,
      ref: first(l, 'rrn'),
      bankCode: bankCodeOf(l),
      note: texts.length > 1 ? l.segs[texts[0]] : null,
      counterpartyName: texts.length ? l.segs[texts[texts.length - 1]] : null,
    }
  }
  const head = new RegExp(`^${channel}(?:\\s+(CR|DR|RETURN))?\\s*[-/*]?\\s*`, 'i')
  const m = head.exec(s)
  const body = m ? s.slice(m[0].length) : s
  return genericFields(body, { reversal: m?.[1]?.toUpperCase() === 'RETURN' })
}

// ---------- cash, card, mandates, cheques, transfers ----------
const CITIES =
  /\s+(CHENNAI|MUMBAI|BENGALURU|BANGALORE|PUNE|DELHI|NEW DELHI|GURGAON|GURUGRAM|NOIDA|HYDERABAD|KOLKATA|CHANDIGARH|AHMEDABAD|JAIPUR|KOCHI|COIMBATORE|MADURAI|LUCKNOW|INDORE|BHOPAL|NAGPUR|SURAT|VADODARA|MYSURU|MYSORE|TRICHY|VIZAG|VISAKHAPATNAM|THANE)$/i

function parseAtm(s: string): Fields {
  const rrn = /(?<!\d)\d{12}(?!\d)/.exec(s)?.[0] ?? null
  const segs = s.split(/[/-]/).map((x) => x.trim()).filter(Boolean)
  const ref = rrn ?? (segs.length > 1 && /^\d{6,}$/.test(segs[1]) ? segs[1] : null) // Kotak: ATL/<ref>/…
  let note: string | null = null
  for (let i = segs.length - 1; i > 0 || (i === 0 && segs.length === 1); i--) {
    const seg = segs[i]
    if (!/[A-Z]/i.test(seg)) continue
    if (/\d/.test(seg) && !seg.includes(' ')) continue // ids like DEMOATM2, S1ACDE00
    const words = seg.split(' ')
    const lastId = words.map((w) => w.length >= 4 && /\d/.test(w)).lastIndexOf(true)
    note = words.slice(lastId + 1).join(' ').replace(/\s+BR$/i, '').trim() || null
    break
  }
  return { ...EMPTY, ref, note }
}

function parseCashDeposit(s: string): Fields {
  const segs = s.split('-').map((x) => x.trim()).filter(Boolean)
  const last = segs[segs.length - 1]
  const note = segs.length > 1 && /[A-Z]{3}/i.test(last) && !/\b(CASH|CSH|SELF|CDM|DEP|DEPOSIT)\b/i.test(last) ? last : null
  return { ...EMPTY, note }
}

function splitCity(rest: string): { name: string; note: string | null } {
  const comma = rest.split(',')
  if (comma.length > 1) return { name: comma[0].trim(), note: comma.slice(1).join(',').trim() || null }
  const city = CITIES.exec(rest)
  return city ? { name: rest.slice(0, city.index).trim(), note: city[1] } : { name: rest.trim(), note: null }
}

function parsePos(s: string): Fields {
  const body = s.replace(/^by debit card-?\s*/i, '')
  const slash = /^(?:VPS|IPS|VIN|POS|PUR|ECOM PUR|PCD)\//i.exec(body)
  if (slash) {
    const l = labelAll(body.slice(slash[0].length).split('/'))
    const texts = textIdx(l)
    const name = texts.length ? l.segs[texts[0]] : null
    const note = texts.length > 1 ? l.segs[texts[1]].replace(/\d+$/, '').trim() || null : null
    return { ...EMPTY, ref: first(l, 'rrn'), counterpartyName: name, note }
  }
  const glued = /^[A-Z]*\s*(\d{12})\s*(.+)$/i.exec(body) // SBI: OTHPOS<ref><MERCHANT> <CITY>
  if (glued) {
    const { name, note } = splitCity(glued[2])
    return { ...EMPTY, ref: glued[1], counterpartyName: name || null, note }
  }
  const words = body.replace(/^(?:POS|PCD|PUR)\s+/i, '').split(' ')
  while (words.length && /\d/.test(words[0])) words.shift() // card / terminal numbers
  const { name, note } = splitCity(words.join(' '))
  return { ...EMPTY, counterpartyName: name || null, note }
}

function parseNach(s: string): Fields {
  const body = s.replace(/^(?:N?ACH|ECS)(?:[\s-]*(?:D|DR|C|CR)\b)?[\s/-]*/i, '')
  const refM = /[-/\s]([A-Z]*\d{6,})$/.exec(body)
  const ref = refM?.[1] ?? null
  const rest = (refM ? body.slice(0, refM.index) : body).replace(/[-/\s]+$/, '').trim()
  if (/^(RETURN|REVERSAL|RTN)\b/i.test(rest)) return { ...EMPTY, ref, structuralReversal: true }
  return { ...EMPTY, ref, counterpartyName: rest || null }
}

function parseCheque(s: string): Fields {
  const ref = /(?<!\d)\d{6}(?!\d)/.exec(s)?.[0] ?? null
  if (/^CLG\//i.test(s)) {
    const segs = s.split('/')
    return { ...EMPTY, ref, counterpartyName: segs[1]?.trim() || null }
  }
  if (/CHQ PAID/i.test(s)) {
    const segs = s.split('-').map((x) => x.trim())
    const name = [...segs].reverse().find((x) => /^[A-Z][A-Z .]+$/i.test(x) && !/^(MICR|CTS|NO|CHQ PAID)\b/i.test(x))
    return { ...EMPTY, ref, counterpartyName: name ?? null }
  }
  const note = ref ? s.slice(s.indexOf(ref) + ref.length).trim() || null : null
  return { ...EMPTY, ref, note }
}

function parseTransfer(s: string): Fields {
  const ref = /(?<!\d)\d{12}(?!\d)/.exec(s)?.[0] ?? null
  if (/^INF\//i.test(s)) {
    const l = labelAll(s.split('/').slice(1))
    const texts = textIdx(l).filter((i) => !/^INFT$/i.test(l.segs[i]))
    return {
      ...EMPTY,
      ref,
      counterpartyName: texts.length ? l.segs[texts[texts.length - 1]] : null,
      note: texts.length > 1 ? l.segs[texts[0]] : null,
    }
  }
  if (/^FT\b/i.test(s)) {
    const segs = s.split('-').map((x) => x.trim())
    const name = [...segs].reverse().find((x) => /^[A-Z][A-Z .]+$/i.test(x) && !/^(FT|DR|CR)$/i.test(x))
    return { ...EMPTY, ref, counterpartyName: name ?? null }
  }
  return { ...EMPTY, ref, note: s.replace(/\s*A\/C.*$|\s+\d{6,}$/i, '').trim() || null }
}

function parseCharges(s: string): Fields {
  const ref = /(?:^|\s)(\d{6,})(?=\s|$)/.exec(s)?.[1] ?? null
  let note = s.replace(/^Chrg:\s*/i, '').split('/')[0]
  if (ref) note = note.replace(ref, '').replace(/\s+GST$/i, '')
  note = note.replace(/^REVERSAL OF\s+/i, '').replace(/\s+/g, ' ').trim()
  return { ...EMPTY, ref, note: note || null }
}

function parseOther(s: string): Fields {
  const bil = /^BIL\/(?:ONL\/|INFT\/)?/i.exec(s)
  if (bil) {
    const f = genericFields(s.slice(bil[0].length))
    // one text piece = a remark ("Credit Card payment"), two = biller + remark
    return f.note ? f : { ...f, note: f.counterpartyName, counterpartyName: null }
  }
  const bp = /^BP\//i.exec(s)
  return genericFields(bp ? s.slice(bp[0].length) : s)
}

// ---------- UPI apps (Paytm, PhonePe, Google Pay history) ----------
// "Money sent to Asha Demo UPI ID: ******1234@ybl on UPI Ref No: 123456789012 Tag: # Money Transfer"
// "Automatic payment of ₹199 setup for Demo Cafe UPI ID: democafe@okaxis UPI Ref No: … Note: …"
// "Paid to Demo Cafe … UTR No: 123456789012", "Received from Asha Demo … UPI transaction ID: …"
const APP_LEAD =
  /^(Money sent to|Sent to|Paid to|Payment to|Money received from|Received from|Automatic payment of\s*(?:₹|Rs\.?)?\s*[\d,.]+\s*(?:setup|set up)?\s*(?:for|to)|Auto ?pay(?:ment)?\s+(?:for|to))\s+/i
const APP_MARK = /\b(?:UPI ID|UPI Ref(?:erence)?\.? No|UPI transaction ID|UTR No|Transaction ID|Note|Tag)\b\.?:?/i

export function isUpiAppLine(s: string): boolean {
  return APP_LEAD.test(s) && /\b(?:UPI|UTR)\b/i.test(s)
}

function parseUpiApp(s: string): Fields {
  const lead = APP_LEAD.exec(s)!
  const rest = s.slice(lead[0].length)
  const cut = APP_MARK.exec(rest)
  const name = (cut ? rest.slice(0, cut.index) : rest).replace(/[\s,;-]+$/, '').trim()
  const vpa = /UPI ID:?\s*([\w.*-]+@[A-Za-z][A-Za-z0-9.]*)/i.exec(s)?.[1] ?? null
  const ref = /(?:UPI Ref(?:erence)?\.? No|UPI transaction ID|UTR No|Transaction ID)\.?:?\s*(\d{12})(?!\d)/i.exec(s)?.[1] ?? null
  const note = /\bNote:\s*(.*?)(?=\s+Tag:|$)/i.exec(s)?.[1] ?? null
  const mandate = /^Auto/i.test(lead[1])
  return {
    ...EMPTY,
    counterpartyName: name || null,
    // apps mask the payee's UPI ID ("******1234@ybl"): useless for telling people apart, so not kept
    vpa: vpa && !vpa.includes('*') ? vpa : null,
    ref,
    note,
    p2x: mandate ? 'P2M' : null,
  }
}

// ---------- entry point ----------
// Short bank codes some banks print where the note would be ("…/Asha Demo/UBI/NA"); not a note.
const BANK_SHORT = new Set(
  ('SBI SBIN UBI UBIN ICI ICIC YES YESB UTI AXI AXIS UTIB HDF HDFC KKB KKBK IOB IOBA PNB PUNB BOB BARB CAN CNRB ' +
    'IDF IDFB FDR FDRL AUB AUBL INDB IDB IBK IDIB UCO UCBA CBI CBIN BOI BKID PSB PSIB KVB KVBL CUB CIUB SIB SIBL ' +
    'RBL RATN DBS DBSS SCB SCBL HSBC CITI PYTM PAYTM AIRP FINO JIO JIOP NSDL ESF ESFB').split(' '),
)
const isBankShortCode = (note: string | null | undefined) => !!note && BANK_SHORT.has(note.trim().toUpperCase())
// What payment apps write when the payer typed nothing: "Sent using Paytm", "Payment from PhonePe", "NA"…
const BOILERPLATE =
  /^(N\.?A\.?|NULL|NONE|NO ?REMARKS?|REMARKS?|UPI|PAY(MENT)?( (T|TO|F|FR|FRO|FROM)\b.*)?|SENT( (U|US|USI|USIN|USING|F|FR|FRO|FROM|VIA)\b.*)?|PAID( (V|VI|VIA|USING|FROM)\b.*)?|STATIC ?QR|DYNAMIC ?QR|QR|MANDATE\w*|COLLECT( REQUEST)?|REQUEST( \w.*)?|TRANSFER|P2[AMP])$/i
function realNote(note: string | null | undefined): string | null {
  // NEFT remarks often arrive as "//WORDS": the slashes are the bank's separator, not the note
  const n = note?.trim().replace(/^[/\\]+\s*/, '')
  if (!n || isBankShortCode(n) || BOILERPLATE.test(n)) return null
  // reference codes ("12ABCDEF G"): digits, capitals, at most two pieces: not something a person wrote
  if (!/[a-z]/.test(n) && n.split(/\s+/).length <= 2 && /\b(?=[A-Z]*\d)(?=\d*[A-Z])[A-Z\d]{5,}\b/.test(n)) return null
  return n
}

/** A code where a name should be ("AB123456": a few letters then a date or number), e.g. a bank's
 *  verification credit. Not a person or a shop, so it shouldn't become one. */
function codeName(name: string | null | undefined): boolean {
  return !!name && /^[A-Z]{1,4}\d{5,}$/i.test(name.trim())
}

export function parseNarration(raw: string, direction: Direction): ParsedNarration {
  const s = cleanNarration(raw)
  const app = isUpiAppLine(s)
  const channel = app ? 'UPI' : detectChannel(s, direction)
  let f: Fields
  if (app) f = parseUpiApp(s)
  else switch (channel) {
    case 'UPI': f = parseUpi(s); break
    case 'NEFT': case 'IMPS': case 'RTGS': f = parseBankTransfer(s, channel); break
    case 'ATM': f = parseAtm(s); break
    case 'CASH_DEPOSIT': f = parseCashDeposit(s); break
    case 'POS': f = parsePos(s); break
    case 'NACH': f = parseNach(s); break
    case 'CHEQUE': f = parseCheque(s); break
    case 'TRANSFER': f = parseTransfer(s); break
    case 'CHARGES': f = parseCharges(s); break
    case 'INTEREST': f = { ...EMPTY }; break
    default: f = parseOther(s)
  }
  const payeeChannel = ['UPI', 'NEFT', 'IMPS', 'RTGS', 'POS', 'NACH'].includes(channel)
  const low =
    channel === 'OTHER' ||
    (payeeChannel && !f.counterpartyName && !f.vpa && !f.structuralReversal) ||
    (f.leftovers ?? 0) >= 2
  return {
    channel,
    direction,
    ref: f.ref,
    counterpartyName: codeName(f.counterpartyName) ? null : f.counterpartyName?.trim() || null,
    vpa: f.vpa,
    bankCode: f.bankCode ?? (isBankShortCode(f.note) ? f.note!.trim().toUpperCase() : null),
    note: realNote(f.note),
    p2x: f.p2x,
    reversal: !!f.structuralReversal || REVERSAL.test(s),
    confidence: low ? 'low' : 'high',
  }
}
