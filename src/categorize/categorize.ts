// Categorisation, cheapest and most private first (plan §4.2 step 4):
// 1 user rules → 2 channel rules → 3 merchant dictionary → 4 business keywords → 5 AI (merchants only)
// People and unknown payees are never auto-categorised: they become clarifying questions, with a
// suggested answer ("hint") read from the payment note ("rent", "auto", "cook salary"…).
import type { Direction, ParsedNarration } from '@/core/types'
import type { PayeeInfo } from './payee'

export type CategorySource = 'rule' | 'channel' | 'dict' | 'keyword' | 'ai' | 'user'

export type CategoryResult =
  | { status: 'done'; categoryId: string; source: CategorySource }
  | { status: 'ai'; hint: string | null } // a merchant we don't know: ask the AI (on-device first)
  | { status: 'ask'; hint: string | null } // a person / unknown / ambiguous: ask the user

export type UserRule = { payeeKey: string; direction?: Direction; categoryId: string }

const has = (re: RegExp, ...parts: (string | null)[]) => parts.some((p) => p && re.test(p))

// Shop-type words in a merchant's name → category (code, no AI)
const KEYWORDS: [RegExp, string][] = [
  [/\b(BAKERY|BAKERS|CAFE|CAFETERI\w*|TEA|COFFEE|HOTEL|RESTAURANT|DHABA|SWEETS?|FOODS?|KITCHEN|CATERERS|JUICE|BIRYANI|MESS|TIFFIN|CANTEEN|PIZZA|CHAAT)\b/i, 'food'],
  [/\b(MEDICALS?|PHARMA(CY)?|CHEMISTS?|HOSPITALS?|CLINIC|DIAGNOSTICS|LABS?|DENTAL)\b/i, 'health'],
  [/\b(STORES?|MART|SUPER\s?MARKET|PROVISIONS?|KIRANA|FRUITS?|VEGETABLES?|DAIRY|MILK|GROCER(Y|IES))\b/i, 'groceries'],
  [/\b(PETROL|FUELS?|FILLING STATION|OIL STATION)\b/i, 'fuel'],
  [/\b(SALON|PARLOU?R|SPA|TAILORS?|LAUNDRY)\b/i, 'personal'],
  [/\b(TEXTILES?|SILKS?|FASHIONS?|FOOTWEAR|JEWELL?ERS?|ELECTRONICS|MOBILES|HARDWARE|ELECTRICALS?)\b/i, 'shopping'],
  [/\b(XEROX|STATIONERY|BOOKS?|SCHOOL|COLLEGE|ACADEMY|INSTITUTE|TUITION)\b/i, 'education'],
  [/\b(TRAVELS|TOURS|LODGE)\b/i, 'travel'],
  [/\b(GYM|FITNESS)\b/i, 'health'],
  [/\b(CINEMAS?|THEATRE)\b/i, 'entertainment'],
]

// Words in a person-to-person note → suggested answer on the question card (never auto-applied)
const NOTE_HINTS: [RegExp, string][] = [
  [/\b(RENT|PG|HOSTEL|MAINTENANCE)\b/i, 'rent'],
  [/\b(AUTO|CAB|TAXI|RIDE|BUS|TRAIN|METRO)\b/i, 'transport'],
  [/\b(COOK|MAID|DRIVER|HELP|SERVANT|WATCHMAN|CLEANING)\b/i, 'household-help'],
  [/\b(MILK|VEG|VEGETABLES?|GROCER(Y|IES)|FRUITS?|PROVISIONS?)\b/i, 'groceries'],
  [/\b(DINNER|LUNCH|BREAKFAST|FOOD|TEA|COFFEE|SNACKS?|PARTY|MEAL)\b/i, 'food'],
  [/\b(SPLIT|SHARE|TRIP|LOAN|BORROW(ED)?|RETURN(ED)?)\b/i, 'friends'],
  [/\b(HOME|MOM|MUM|DAD|AMMA|APPA|MAA|PAPA|FAMILY|POCKET MONEY)\b/i, 'family'],
  [/\b(GIFT|BIRTHDAY|WEDDING|SHAGUN)\b/i, 'gifts'],
  [/\b(FEES?|TUITION|BOOKS?|COURSE)\b/i, 'education'],
  [/\b(MEDICINE|DOCTOR|HOSPITAL|CLINIC)\b/i, 'health'],
  [/\b(RECHARGE|WIFI|BROADBAND)\b/i, 'mobile'],
  [/\b(EB|ELECTRICITY|WATER|GAS)\b/i, 'utilities'],
]

function noteHint(p: ParsedNarration): string | null {
  for (const [re, id] of NOTE_HINTS) if (has(re, p.note)) {
    // money coming in from family is income, not spending
    if (id === 'family' && p.direction === 'credit') return 'from-family'
    return id
  }
  if (p.direction === 'credit' && has(/\bSAL(ARY)?\b/i, p.note)) return 'salary'
  return null
}

function channelRule(p: ParsedNarration, payee: PayeeInfo): string | null {
  const credit = p.direction === 'credit'
  switch (p.channel) {
    case 'ATM': return 'cash'
    case 'CASH_DEPOSIT': return 'cash-deposit'
    case 'INTEREST': return credit ? 'interest' : 'fees'
    case 'CHARGES': return 'fees'
  }
  const text = [p.note, p.counterpartyName]
  if (has(/\b(FD|FIXED DEPOSIT|RD|RECURRING DEPOSIT|MOD)\b/i, ...text) || has(/\bTRF TO FD\b/i, p.note)) return 'deposits'
  if (!credit && has(/\bCASH\b.*\bSELF\b|\bSELF\b.*\bCASH\b|\bCASH (WDL|WITHDRAWAL)\b/i, p.note)) return 'cash' // "TO CASH SELF" at the counter
  if (has(/\bSWEEP\b/i, p.note) || has(/^SELF$/i, p.counterpartyName) || has(/\bOWN\s+(TRANSFER|ACCOUNT|A\/?C)\b/i, ...text)) return 'self'
  if (credit && has(/\b(SAL|SALARY|PAYROLL)\b/i, p.note) && payee.kind !== 'person') return 'salary'
  if (credit && p.channel === 'NACH' && has(/\bDIV(IDEND)?\b/i, p.counterpartyName)) return 'dividends'
  if (!credit && has(/\b(CC BILL|CREDIT CARD)\b/i, ...text)) return 'card-bill'
  return null
}

export function categorize(p: ParsedNarration, payee: PayeeInfo, rules: UserRule[] = []): CategoryResult {
  // 1. the user's own answers always win
  if (payee.key) {
    const rule =
      rules.find((r) => r.payeeKey === payee.key && r.direction === p.direction) ??
      rules.find((r) => r.payeeKey === payee.key && !r.direction)
    if (rule) return { status: 'done', categoryId: rule.categoryId, source: 'rule' }
  }
  // 2. channel / pattern rules
  const byChannel = channelRule(p, payee)
  if (byChannel) return { status: 'done', categoryId: byChannel, source: 'channel' }

  const hint = noteHint(p)
  if (payee.kind !== 'merchant') return { status: 'ask', hint }

  // 3. known merchant (a refund comes back under the merchant's category and nets it off)
  if (payee.merchant) {
    if (payee.merchant.categoryId) return { status: 'done', categoryId: payee.merchant.categoryId, source: 'dict' }
    return { status: 'ask', hint } // bill apps / pay-later / gateways: depends on what was bought
  }
  // 4. shop-type words in the name
  for (const [re, id] of KEYWORDS) {
    if (has(re, p.counterpartyName)) return { status: 'done', categoryId: id, source: 'keyword' }
  }
  // 5. an unknown business: the AI may categorise its *name* (sanitised, merchant only)
  return { status: 'ai', hint }
}
