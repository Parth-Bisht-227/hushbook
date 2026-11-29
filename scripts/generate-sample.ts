/**
 * Synthetic 3-month bank statement generator for Hushbook.
 * No dependencies. Deterministic. Every person, account, VPA and reference is invented.
 * Run from the repo root:  npx tsx scripts/generate-sample.ts
 * See scripts/README.md.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Direction = 'debit' | 'credit';
type Channel =
  | 'UPI' | 'NEFT' | 'IMPS' | 'ATM' | 'CASH_DEPOSIT' | 'POS' | 'NACH' | 'INTEREST' | 'CHARGES';
type PayeeKind = 'merchant' | 'person' | 'unknown' | null;
type TxnType = 'expense' | 'income' | 'savings' | 'transfer';

interface Payee {
  name: string;
  vpa?: string;
  bank: string;
  kind: PayeeKind;
  category: string;
  type?: TxnType;
}

interface Txn {
  date: Date;
  order: number; // ordering within a day
  direction: Direction;
  amount: number; // paise
  channel: Channel;
  payee: Payee | null;
  ref: string;
  note: string | null;
  category: string;
  type: TxnType;
  tags: string[];
}

interface Row extends Txn {
  balance: number; // paise
}

// ---------------------------------------------------------------- randomness (seeded)

let seed = 20261128;
function rand(): number {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(items: T[]): T => items[int(0, items.length - 1)];
const rupees = (lo: number, hi: number, step = 1) => int(Math.ceil(lo / step), Math.floor(hi / step)) * step * 100;

// ---------------------------------------------------------------- fake world

const HOLDER = 'ARJUN DEMO KUMAR';
const ACCOUNT_MASKED = 'XXXXXXXXXXX0042';
const IFSC = 'DEMO0000042';

const m = (name: string, vpa: string, bank: string, category: string, type: TxnType = 'expense'): Payee =>
  ({ name, vpa, bank, kind: 'merchant', category, type });
const p = (name: string, vpa: string, bank: string, category: string): Payee =>
  ({ name, vpa, bank, kind: 'person', category });

const FOOD = [
  m('SWIGGY', 'swiggy.demo@yesbank', 'YESB', 'Food & Dining'),
  m('ZOMATO', 'zomato.demo@hdfcbank', 'HDFC', 'Food & Dining'),
  m('CHAI POINT', 'chaipoint.demo@icici', 'ICIC', 'Food & Dining'),
  m('SARAVANA BHAVAN', 'q900000101@ybl', 'YESB', 'Food & Dining'),
  m('NEW ANAND BAKERY', 'paytmqr0000demo11@paytm', 'PYTM', 'Food & Dining'),
];
const TEA = m('KUMAR TEA STALL', 'paytmqr0000demo12@paytm', 'PYTM', 'Food & Dining');
const JUICE = m('SRI SAI JUICE CORNER', 'q900000102@ybl', 'YESB', 'Food & Dining');
const GROCERY = [
  m('BLINKIT', 'blinkit.demo@hdfcbank', 'HDFC', 'Groceries'),
  m('ZEPTO', 'zepto.demo@icici', 'ICIC', 'Groceries'),
  m('SWIGGY INSTAMART', 'instamart.demo@axisbank', 'UTIB', 'Groceries'),
  m('SRI MURUGAN STORES', 'q900000103@ybl', 'IOBA', 'Groceries'),
];
const TRANSPORT = [
  m('RAPIDO', 'rapido.demo@axisbank', 'UTIB', 'Transport'),
  m('UBER INDIA', 'uber.demo@axisbank', 'UTIB', 'Transport'),
  m('CHENNAI METRO RAIL', 'cmrl.demo@icici', 'ICIC', 'Transport'),
];
const SHOPPING = [
  m('AMAZON', 'amazon.demo@apl', 'UTIB', 'Shopping'),
  m('FLIPKART', 'flipkart.demo@ybl', 'YESB', 'Shopping'),
  m('MYNTRA', 'myntra.demo@icici', 'ICIC', 'Shopping'),
];
const PHARMACY = m('LAKSHMI MEDICALS', 'q900000104@ybl', 'CNRB', 'Health');
const FUEL = m('INDIAN OIL STATION', 'paytmqr0000demo13@paytm', 'PYTM', 'Fuel');
const MOBILE = m('JIO PREPAID', 'jio.demo@sbi', 'SBIN', 'Mobile & Internet');
const FIBRE = m('ACT FIBERNET', 'actfibernet.demo@hdfcbank', 'HDFC', 'Mobile & Internet');
const POWER = m('TANGEDCO', 'tangedco.demo@axisbank', 'UTIB', 'Utilities');
const GAS = m('INDANE GAS AGENCY', 'q900000105@ybl', 'IOBA', 'Utilities');
const NETFLIX = m('NETFLIX', 'netflix.demo@hdfcbank', 'HDFC', 'Entertainment');
const SPOTIFY = m('SPOTIFY', 'spotify.demo@icici', 'ICIC', 'Entertainment');
const MOVIES = m('BOOKMYSHOW', 'bookmyshow.demo@icici', 'ICIC', 'Entertainment');

const LANDLORD = p('SUNDARAM DEMO', '9000011111@ybl', 'SBIN', 'Rent');
const MOTHER = p('MEENA DEMO KUMAR', '9000022222@oksbi', 'SBIN', 'Family');
const FRIENDS = [
  p('PRIYA DEMO', 'priya.demo@okicici', 'ICIC', 'Friends'),
  p('ROHAN DEMO', '9000033333@ybl', 'HDFC', 'Friends'),
  p('KARTHIK DEMO', 'karthik.demo@okaxis', 'UTIB', 'Friends'),
  p('SNEHA DEMO', '9000044444@ibl', 'IOBA', 'Friends'),
];
const COOK = p('LALITHA DEMO', '9000055555@paytm', 'PYTM', 'Household Help');
const AUTO = p('MR SELVAM DEMO', '9000066666@ybl', 'IOBA', 'Transport');
const SELF: Payee = {
  name: HOLDER, vpa: 'arjun.demo@okhdfcbank', bank: 'HDFC', kind: 'person', category: 'Self Transfer', type: 'transfer',
};

const biz = (name: string, bank: string, category: string, type: TxnType = 'expense'): Payee =>
  ({ name, bank, kind: 'merchant', category, type });
const EMPLOYER = biz('ACME DEMO TECHNOLOGIES PVT LTD', 'ICIC', 'Salary', 'income');
const SIP = biz('INDIAN CLEARING CORP', 'HDFC', 'Investments', 'savings');
const EMI = biz('BAJAJ FINANCE LTD', 'UTIB', 'Loan EMI');
const INSURER = biz('LIC OF INDIA', 'IOBA', 'Insurance');

// ---------------------------------------------------------------- ledger

const txns: Txn[] = [];
let refCounter = 0;
const nextRef = () => '62' + String(1000000000 + (refCounter += int(11, 997)));

interface Extra {
  channel?: Channel;
  direction?: Direction;
  note?: string | null;
  category?: string;
  type?: TxnType;
  tags?: string[];
  ref?: string;
  order?: number;
}

function add(month: number, day: number, payee: Payee | null, amount: number, extra: Extra = {}): Txn {
  const direction = extra.direction ?? 'debit';
  const t: Txn = {
    date: new Date(Date.UTC(2026, month, day)),
    order: extra.order ?? int(10, 90),
    direction,
    amount,
    channel: extra.channel ?? 'UPI',
    payee,
    ref: extra.ref ?? nextRef(),
    note: extra.note ?? null,
    category: extra.category ?? payee?.category ?? 'Other',
    type: extra.type ?? payee?.type ?? (direction === 'credit' ? 'income' : 'expense'),
    tags: extra.tags ?? [],
  };
  txns.push(t);
  return t;
}

const MONTHS = [7, 8, 9]; // Aug, Sep, Oct 2026
const MONTH_TAG = ['AUG', 'SEP', 'OCT'];

MONTHS.forEach((mo, i) => {
  const days = new Date(Date.UTC(2026, mo + 1, 0)).getUTCDate();
  const day = () => int(1, days);

  // income and fixed monthly items
  add(mo, 1, EMPLOYER, 5845000, { channel: 'NEFT', direction: 'credit', note: `SALARY ${i === 0 ? 'JUL' : MONTH_TAG[i - 1]}`, order: 1 });
  add(mo, 2, LANDLORD, 1400000, { note: `rent ${MONTH_TAG[i].toLowerCase()}`, tags: ['recurring'], order: 5 });
  add(mo, 3, MOTHER, 600000, { channel: 'IMPS', note: 'home', tags: ['recurring'] });
  add(mo, 5, SIP, 500000, { channel: 'NACH', tags: ['sip', 'recurring'], order: 2 });
  add(mo, 7, EMI, 324500, { channel: 'NACH', tags: ['emi', 'recurring'], order: 2 });
  add(mo, 4, COOK, 250000, { note: 'cook salary', tags: ['recurring'] });
  add(mo, 8, NETFLIX, 19900, { note: 'MANDATE', tags: ['autopay', 'recurring'] });
  add(mo, 11, SPOTIFY, 11900, { note: 'MANDATE', tags: ['autopay', 'recurring'] });
  add(mo, 12, FIBRE, 70700, { note: 'broadband', tags: ['recurring'] });
  add(mo, 6, MOBILE, 34900, { note: 'recharge', tags: ['recurring'] });
  add(mo, 15, POWER, rupees(620, 1180), { note: 'EB bill', tags: ['recurring'] });
  add(mo, 18, GAS, 91850, { note: 'cylinder' });
  add(mo, 9, SELF, 500000, { note: 'own transfer', tags: ['self_transfer'] });

  // everyday UPI
  for (let k = 0; k < 17; k++) add(mo, day(), TEA, rupees(15, 60, 5), { tags: ['small'] });
  for (let k = 0; k < 6; k++) add(mo, day(), JUICE, rupees(40, 120, 10), { tags: ['small'] });
  for (let k = 0; k < 13; k++) add(mo, day(), pick(FOOD), rupees(90, 520), { note: pick(['food', null, 'order']) });
  for (let k = 0; k < 11; k++) add(mo, day(), pick(GROCERY), rupees(85, 940));
  for (let k = 0; k < 9; k++) add(mo, day(), pick(TRANSPORT), rupees(35, 240));
  for (let k = 0; k < 3; k++) add(mo, day(), AUTO, rupees(60, 180, 10), { note: 'auto', tags: ['small'] });
  for (let k = 0; k < 3; k++) add(mo, day(), pick(SHOPPING), rupees(299, 2499));
  for (let k = 0; k < 2; k++) add(mo, day(), PHARMACY, rupees(80, 640));
  for (let k = 0; k < 2; k++) add(mo, day(), FUEL, rupees(300, 800, 50));
  add(mo, int(13, 26), MOVIES, rupees(320, 760, 10), { note: 'movie' });

  // friends
  for (let k = 0; k < 3; k++) add(mo, day(), pick(FRIENDS), rupees(150, 1800, 10), { note: pick(['split', 'dinner', 'trip', null]), type: 'transfer' });
  for (let k = 0; k < 2; k++) add(mo, day(), pick(FRIENDS), rupees(120, 1500, 10), { direction: 'credit', note: pick(['split', 'dinner', null]), type: 'transfer' });

  // cash and card
  add(mo, int(3, 10), null, rupees(2000, 4000, 500), { channel: 'ATM', category: 'Cash' });
  add(mo, int(17, 27), null, rupees(1000, 3000, 500), { channel: 'ATM', category: 'Cash' });
  add(mo, int(10, 24), biz('DECATHLON SPORTS', 'HDFC', 'Shopping'), rupees(799, 2299), { channel: 'POS' });
});

// one-offs
const refunded = add(7, 14, SHOPPING[2], 149900, { note: 'order', order: 20 });
add(7, 21, SHOPPING[2], 149900, { direction: 'credit', note: 'Refund', ref: refunded.ref, type: 'expense', tags: ['refund'] });
const failed = add(8, 16, FOOD[0], 38700, { order: 30 });
add(8, 16, FOOD[0], 38700, { direction: 'credit', note: 'REVERSAL', ref: failed.ref, type: 'expense', tags: ['reversal'], order: 31 });
add(8, 20, INSURER, 456000, { channel: 'NACH' });
add(9, 12, MOTHER, 500000, { direction: 'credit', note: 'festival', category: 'From Family' });
add(9, 19, SELF, 800000, { direction: 'credit', note: 'own transfer', category: 'Self Transfer', tags: ['self_transfer'] });
add(8, 6, null, 200000, { channel: 'CASH_DEPOSIT', direction: 'credit', category: 'Cash Deposit', type: 'transfer' });
add(8, 30, null, 21800, { channel: 'INTEREST', direction: 'credit', category: 'Interest', order: 95, note: 'QE SEP26' });
add(7, 28, null, 1770, { channel: 'CHARGES', category: 'Fees & Charges', note: 'ATM CHARGES+GST' });
add(8, 29, null, 1770, { channel: 'CHARGES', category: 'Fees & Charges', note: 'SMS CHARGES FOR QE SEP26' });
add(9, 10, null, 23600, { channel: 'CHARGES', category: 'Fees & Charges', note: 'DEBIT CARD ANNUAL FEE+GST' });

// Local shops the app's rules can't categorize: no dictionary entry and no shop keyword in the
// name, but a merchant UPI ID. They reach the on-device AI step (status 'ai').
// Keep names within 20 characters (the PDF cuts longer ones), with no space as the 15th or 16th
// character (the PDF wraps there and the space is lost). When adding one, check it against
// src/categorize/merchants.ts and KEYWORDS in src/categorize/categorize.ts.
// Added after everything above so the earlier rows keep their amounts, dates and references.
const q = (n: number) => `q900000${n}@ybl`;
const qr = (n: number) => `paytmqr0000demo${n}@paytm`;
const LOCAL_SHOPS: { payee: Payee; amount: [number, number]; days: [month: number, day: number][] }[] = [
  { payee: m('SUNRISE IDLI HOUSE', q(201), 'IOBA', 'Food & Dining'), amount: [60, 180], days: [[7, 7], [8, 4], [8, 25], [9, 15]] },
  { payee: m('AMRITSARI PARATHA', qr(21), 'PYTM', 'Food & Dining'), amount: [110, 320], days: [[7, 22], [9, 6]] },
  { payee: m('GREEN LEAF ORGANICS', q(202), 'YESB', 'Groceries'), amount: [220, 640], days: [[7, 9], [8, 11], [9, 9]] },
  { payee: m('ANNAI RICE TRADERS', qr(22), 'PYTM', 'Groceries'), amount: [450, 900], days: [[7, 4], [9, 3]] },
  { payee: m('AQUA WATER SUPPLY', q(203), 'IOBA', 'Utilities'), amount: [80, 160], days: [[7, 10], [8, 10], [9, 11]] },
  { payee: m('SAI AUTO SPARES', q(204), 'CNRB', 'Transport'), amount: [180, 760], days: [[7, 17], [9, 21]] },
  { payee: m('ANAND CYCLE REPAIRS', qr(23), 'PYTM', 'Transport'), amount: [60, 240], days: [[8, 13]] },
  { payee: m('MOONLIGHT OPTICS', q(205), 'YESB', 'Health'), amount: [650, 1400], days: [[8, 19]] },
  { payee: m('SMILE ORTHOCARE', qr(24), 'PYTM', 'Health'), amount: [400, 900], days: [[7, 24], [8, 23]] },
  { payee: m('PRIYA BEAUTY STUDIO', q(206), 'HDFC', 'Personal Care'), amount: [250, 700], days: [[7, 15], [9, 18]] },
  { payee: m('ROYAL DRY CLEANERS', qr(25), 'PYTM', 'Personal Care'), amount: [120, 360], days: [[7, 19], [8, 8], [9, 24]] },
  { payee: m('RAINBOW TOY HOUSE', q(207), 'UTIB', 'Shopping'), amount: [200, 650], days: [[8, 27]] },
  { payee: m('VIDYA COACHING', q(208), 'SBIN', 'Education'), amount: [800, 800], days: [[7, 6], [8, 7], [9, 7]] },
  { payee: m('SPEEDY COURIER', qr(26), 'PYTM', 'Help & Services'), amount: [70, 220], days: [[7, 27], [9, 28]] },
];
for (const shop of LOCAL_SHOPS) {
  const { name } = shop.payee;
  if (name.length > 20 || name[14] === ' ' || name[15] === ' ') throw new Error('shop name will not survive the PDF layout: ' + name);
  for (const [mo, d] of shop.days) {
    add(mo, d, shop.payee, rupees(shop.amount[0], shop.amount[1], 10), { tags: ['local_shop'] });
  }
}

const OPENING = 4218650; // paise
txns.sort((a, b) => a.date.getTime() - b.date.getTime() || a.order - b.order);
let balance = OPENING;
const rows: Row[] = txns.map((t) => {
  balance += t.direction === 'credit' ? t.amount : -t.amount;
  if (balance < 0) throw new Error(`balance went negative on ${t.date.toISOString()}`);
  return { ...t, balance };
});

// ---------------------------------------------------------------- formatting

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dd = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dMonY = (d: Date) => `${dd(d.getUTCDate())}-${MON[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
const dmy2 = (d: Date) => `${dd(d.getUTCDate())}/${dd(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear()).slice(2)}`;
const plain = (paise: number) => (paise / 100).toFixed(2);
const indian = (paise: number) =>
  (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const atmPlace = (t: Row) => ['TAMBARAM', 'VELACHERY', 'ADYAR'][Number(t.ref) % 3];

interface Parsed {
  narration: string;
  ref: string | null;
  counterpartyName: string | null;
  vpa: string | null;
  bankCode: string | null;
  note: string | null;
}
const parsed = (
  narration: string, ref: string | null, counterpartyName: string | null = null,
  vpa: string | null = null, bankCode: string | null = null, note: string | null = null,
): Parsed => ({ narration, ref, counterpartyName, vpa, bankCode, note });

const utr = (t: Row) => `${t.payee!.bank}N6${t.ref.slice(-10)}`;
const mandateRef = (t: Row) => t.ref.slice(-10);

/** IOB-like layout (an approximation: slash separated, truncated names, 4-letter bank code). */
function iobStyle(t: Row): Parsed {
  const dir = t.direction === 'debit' ? 'DR' : 'CR';
  const name = t.payee?.name.slice(0, 20).trim() ?? '';
  switch (t.channel) {
    case 'UPI': {
      const { bank, vpa } = t.payee!;
      const note = t.note;
      return parsed(`UPI/${t.ref}/${dir}/${name}/${bank}/${vpa}/${note ?? 'UPI'}`, t.ref, name, vpa!, bank, note);
    }
    case 'NEFT': return parsed(`NEFT-${utr(t)}-${t.payee!.name}-${t.note}`, utr(t), t.payee!.name, null, null, t.note);
    case 'IMPS': return parsed(`IMPS/${t.ref}/${dir}/${name}/${t.payee!.bank}/${t.note}`, t.ref, name, null, t.payee!.bank, t.note);
    case 'NACH': return parsed(`ACH-${dir}/${t.payee!.name}/${t.ref}`, t.ref, t.payee!.name);
    case 'ATM': return parsed(`ATM WDL/${t.ref}/${atmPlace(t)}`, t.ref, null, null, null, atmPlace(t));
    case 'POS': return parsed(`POS/${t.ref}/${t.payee!.name}/CHENNAI`, t.ref, t.payee!.name, null, null, 'CHENNAI');
    case 'CASH_DEPOSIT': return parsed('BY CASH DEPOSIT-TAMBARAM', null, null, null, null, 'TAMBARAM');
    case 'INTEREST': return parsed('SBINT FOR THE PERIOD 01-07-2026 TO 30-09-2026', null);
    case 'CHARGES': return parsed(t.note!, null, null, null, null, t.note);
  }
}

/** HDFC-like layout (hyphen separated). */
function hyphenStyle(t: Row): Parsed {
  const dir = t.direction === 'debit' ? 'DR' : 'CR';
  switch (t.channel) {
    case 'UPI': {
      const { name, bank, vpa } = t.payee!;
      const note = t.note;
      return parsed(`UPI-${name}-${vpa}-${bank}0000000-${t.ref}-${note ?? 'UPI'}`, t.ref, name, vpa!, bank, note);
    }
    case 'NEFT': return parsed(`NEFT ${dir}-${t.payee!.bank}0000000-${t.payee!.name}-${t.note}-${utr(t)}`, utr(t), t.payee!.name, null, t.payee!.bank, t.note);
    case 'IMPS': return parsed(`IMPS-${t.ref}-${t.payee!.name}-${t.payee!.bank}-XXXXXXX2222-${t.note}`, t.ref, t.payee!.name, null, t.payee!.bank, t.note);
    case 'NACH': return parsed(`ACH ${dir === 'DR' ? 'D' : 'C'}- ${t.payee!.name}-${mandateRef(t)}`, mandateRef(t), t.payee!.name);
    case 'ATM': return parsed(`ATW-416000XXXXXX0000-DEMO0001-${atmPlace(t)}`, null, null, null, null, atmPlace(t));
    case 'POS': return parsed(`POS 416000XXXXXX0000 ${t.payee!.name}`, null, t.payee!.name);
    case 'CASH_DEPOSIT': return parsed('CASH DEPOSIT BY - SELF - TAMBARAM', null, null, null, null, 'TAMBARAM');
    case 'INTEREST': return parsed('INTEREST PAID TILL 30-SEP-2026', null);
    case 'CHARGES': return parsed(t.note!, null, null, null, null, t.note);
  }
}

// ---------------------------------------------------------------- CSV

function toCsv(): string {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [['Date', 'Narration', 'Chq./Ref.No.', 'Value Dt', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance']];
  for (const t of rows) {
    const h = hyphenStyle(t);
    lines.push([
      dmy2(t.date), h.narration, h.ref ?? t.ref.padStart(16, '0'), dmy2(t.date),
      t.direction === 'debit' ? plain(t.amount) : '',
      t.direction === 'credit' ? plain(t.amount) : '',
      plain(t.balance),
    ]);
  }
  return lines.map((l) => l.map(q).join(',')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- PDF (hand written, base-14 fonts)

type Font = 'F1' | 'F2'; // Courier, Courier-Bold: fixed width, so right alignment is exact
const PAGE_W = 595;
const PAGE_H = 842;
const SIZE = 7.5;
const CHAR_W = SIZE * 0.6;
const LINE = 10;

const esc = (s: string) => s.replace(/[\\()]/g, '\\$&');
const text = (x: number, y: number, s: string, font: Font = 'F1', size = SIZE) =>
  `BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${esc(s)}) Tj ET`;
const right = (xRight: number, y: number, s: string, font: Font = 'F1') => text(xRight - s.length * CHAR_W, y, s, font);
const rule = (y: number) => `0.5 w 30 ${y} m 565 ${y} l S`;

// column positions
const X = { date: 30, narr: 86, ref: 252, debitR: 402, creditR: 478, balR: 565 };
const NARR_CHARS = 35; // narrations wrap mid-token, like real statements

const wrap = (s: string, n: number) => s.match(new RegExp(`.{1,${n}}`, 'g')) ?? [''];

function tableHeader(y: number): string[] {
  return [
    rule(y + 10),
    text(X.date, y, 'Date', 'F2'), text(X.narr, y, 'Particulars', 'F2'), text(X.ref, y, 'Chq/Ref No', 'F2'),
    right(X.debitR, y, 'Debit', 'F2'), right(X.creditR, y, 'Credit', 'F2'), right(X.balR, y, 'Balance', 'F2'),
    rule(y - 4),
  ];
}

function pdfPages(): string[] {
  const pages: string[][] = [];
  let ops: string[] = [];
  let y = 0;
  const newPage = () => {
    ops = [];
    pages.push(ops);
    y = PAGE_H - 40;
    ops.push(text(30, y, 'DEMO OVERSEAS BANK', 'F2', 13));
    ops.push(text(330, y, 'SAMPLE - SYNTHETIC DATA - NOT A REAL BANK', 'F2', 8));
    y -= 18;
    if (pages.length === 1) {
      const info = [
        `Account Holder : ${HOLDER}`,
        `Account Number : ${ACCOUNT_MASKED}`,
        `IFSC           : ${IFSC}`,
        'Branch         : DEMO NAGAR, CHENNAI',
        'Statement Period : 01-Aug-2026 to 31-Oct-2026',
        `Opening Balance  : ${indian(OPENING)}`,
      ];
      for (const line of info) { ops.push(text(30, y, line, 'F1', 8.5)); y -= 12; }
      y -= 8;
    }
    ops.push(...tableHeader(y));
    y -= 16;
  };

  newPage();
  for (const t of rows) {
    const n = iobStyle(t);
    const parts = wrap(n.narration, NARR_CHARS);
    if (y - parts.length * LINE < 50) newPage();
    ops.push(text(X.date, y, dMonY(t.date)));
    if (n.ref) ops.push(text(X.ref, y, n.ref));
    if (t.direction === 'debit') ops.push(right(X.debitR, y, indian(t.amount)));
    else ops.push(right(X.creditR, y, indian(t.amount)));
    ops.push(right(X.balR, y, indian(t.balance)));
    for (const part of parts) { ops.push(text(X.narr, y, part)); y -= LINE; }
    y -= 2;
  }
  if (y < 90) newPage();
  const debit = rows.filter((r) => r.direction === 'debit').reduce((s, r) => s + r.amount, 0);
  const credit = rows.filter((r) => r.direction === 'credit').reduce((s, r) => s + r.amount, 0);
  ops.push(rule(y + 6));
  y -= 8;
  ops.push(text(30, y, `Total Debits: ${indian(debit)}    Total Credits: ${indian(credit)}`, 'F2'));
  y -= 14;
  ops.push(text(30, y, `Closing Balance: ${indian(rows[rows.length - 1].balance)}`, 'F2'));
  y -= 14;
  ops.push(text(30, y, '*** End of statement - generated for software testing ***'));

  return pages.map((pg, i) => [...pg, text(500, 28, `Page ${i + 1} of ${pages.length}`)].join('\n'));
}

function buildPdf(): Buffer {
  const streams = pdfPages();
  // 1 catalog, 2 page tree, 3 Courier, 4 Courier-Bold, then (page, content) pairs
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${streams.length} /Kids [${streams.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
  ];
  streams.forEach((s, i) => {
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(s, 'latin1')} >>\nstream\n${s}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = Buffer.byteLength(pdf, 'latin1');
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

// ---------------------------------------------------------------- ground truth

function truth() {
  const view = (t: Row, style: (r: Row) => Parsed) => {
    const x = style(t);
    return {
      narration: x.narration,
      expected: {
        channel: t.channel, direction: t.direction, ref: x.ref, counterpartyName: x.counterpartyName,
        vpa: x.vpa, bankCode: x.bankCode, note: x.note, payeeKind: t.payee?.kind ?? null,
      },
    };
  };
  return {
    _meta: {
      description: 'Ground truth for the synthetic statements. All data invented.',
      holder: HOLDER, period: ['2026-08-01', '2026-10-31'], currency: 'INR',
      openingBalance: OPENING / 100, closingBalance: rows[rows.length - 1].balance / 100, count: rows.length,
    },
    transactions: rows.map((t, i) => ({
      i, date: iso(t.date), amount: t.amount / 100, direction: t.direction, balance: t.balance / 100,
      suggestedCategory: t.category, suggestedType: t.type, tags: t.tags,
      pdf: view(t, iobStyle), csv: view(t, hyphenStyle),
    })),
  };
}

// ---------------------------------------------------------------- write

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'sample-iob-style.pdf'), buildPdf());
writeFileSync(join(outDir, 'sample-hdfc-style.csv'), toCsv());
writeFileSync(join(outDir, 'sample-truth.json'), JSON.stringify(truth(), null, 1) + '\n');
console.log(`${rows.length} transactions, closing balance ${indian(rows[rows.length - 1].balance)} -> ${outDir}`);
