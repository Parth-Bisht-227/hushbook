// Merchant vs person (code only, no AI). docs/research/bank-formats.md §4.4.
// When unsure → 'unknown', which is treated exactly like a person: it becomes a question and is
// NEVER sent to the cloud. Only 'merchant' payees may ever reach the cloud fallback.
import type { Channel, ParsedNarration, PayeeKind } from '@/core/types'
import { lookupMerchant, normalizeName, type Merchant } from './merchants'

const MERCHANT_VPA = [
  /^paytmqr/i, /^paytm-\d+/i, /^q\d{6,}@ybl$/i, /^bharatpe/i, /@(?:yesbankltd|fbpe)$/i,
  /razorpay|rzp\b|@rz/i, /^gpay-\d+@ok/i, /^vyapar\./i, /@okbiz\w*$/i,
  /^(?:ppe|pinelabs|payu|cashfree|ccavenue|billdesk|eazypay|msmepay|mswipe|ezetap)/i,
  /\.(?:rzp|payu|cf)@/i, /@(?:hdfcbankbd|icicibd|axisbd)$/i,
]

const BUSINESS_TOKENS = (
  'LTD LIMITED PVT PRIVATE LLP INC CORP STORE STORES MART SUPERMARKET TRADER TRADERS TRADING ENTERPRISE ' +
  'ENTERPRISES AGENCY AGENCIES DISTRIBUTOR DISTRIBUTORS INDUSTRIES SERVICE SERVICES SOLUTIONS TECHNOLOGIES ' +
  'HOTEL RESTAURANT CAFE DHABA BAKERY SWEETS FOOD FOODS KITCHEN CATERERS TEA COFFEE MEDICAL MEDICALS PHARMA ' +
  'PHARMACY CHEMIST CHEMISTS HOSPITAL CLINIC DIAGNOSTICS LAB LABS PETROL FUEL FUELS AUTOMOBILES MOTORS ' +
  'GARAGE TEXTILE TEXTILES SILK SILKS JEWELLER JEWELLERS JEWELER FASHION FASHIONS FOOTWEAR ELECTRICAL ' +
  'ELECTRICALS ELECTRONICS HARDWARE MOBILE MOBILES COMMUNICATION COMMUNICATIONS PROVISION PROVISIONS KIRANA ' +
  'DAIRY MILK FRUIT FRUITS VEGETABLE VEGETABLES SALON PARLOR PARLOUR TAILOR TAILORS LAUNDRY XEROX STATIONERY ' +
  'BOOK BOOKS TRAVELS TOURS LODGE SCHOOL COLLEGE UNIVERSITY ACADEMY INSTITUTE TRUST CORPORATION FINANCE ' +
  'INSURANCE BANK GYM FITNESS CINEMA CINEMAS BUILDERS DEVELOPERS CONSTRUCTIONS ESTATES PROPERTIES REALTY ' +
  'STALL SHOP CENTRE CENTER EMPORIUM STATION SYSTEMS RETAIL INTERNET ONLINE PAYMENTS CAFETERIA CANTEEN ' +
  'LOGISTICS TECH CHAAT BHANDAR BHAVAN'
).split(' ')
const BUSINESS_SET = new Set(BUSINESS_TOKENS)
const HONORIFIC = /^(MR|MRS|MS|SHRI|SRI|SMT|KUMARI|DR)\b|\b(S\/O|D\/O|W\/O)\b/i
const PERSONAL_VPA = /@(ok\w*|ybl|ibl|axl|paytm|upi|apl|oksbi|okaxis|okicici|okhdfcbank)$/i

/** Business word, or a truncated one ("MEDICA" → MEDICAL, "TECH" → TECHNOLOGIES) as the last word. */
function hasBusinessToken(name: string): boolean {
  const words = normalizeName(name).split(' ')
  if (words.some((w) => BUSINESS_SET.has(w))) return true
  const last = words[words.length - 1]
  return last.length >= 4 && BUSINESS_TOKENS.some((t) => t.length > last.length && t.startsWith(last))
}

export type PayeeInfo = {
  kind: PayeeKind | null // null = no payee on this line (ATM, interest, charges…)
  merchant: Merchant | null // known merchant from the seed dictionary
  key: string | null // groups transactions of the same payee
  displayName: string | null
}

const NO_PAYEE: Channel[] = ['ATM', 'CASH_DEPOSIT', 'INTEREST', 'CHARGES']

export function classifyPayee(p: ParsedNarration): PayeeInfo {
  const { counterpartyName: name, vpa } = p
  if (NO_PAYEE.includes(p.channel) || (!name && !vpa)) return { kind: null, merchant: null, key: null, displayName: null }

  const merchant = lookupMerchant(name, vpa)
  const display = merchant?.name ?? name ?? vpa
  const key = merchant ? `m:${merchant.name}` : vpa ? `v:${vpa.toLowerCase()}` : `n:${normalizeName(name!).replace(/ /g, '')}`
  const out = (kind: PayeeKind): PayeeInfo => ({ kind, merchant, key, displayName: display })

  if (p.p2x === 'P2M') return out('merchant')
  if (vpa && MERCHANT_VPA.some((re) => re.test(vpa))) return out('merchant')
  if (merchant) return out('merchant')
  if (p.channel === 'POS' || p.channel === 'NACH') return out('merchant') // cards and mandates pay businesses
  // a code with digits and no spaces ("AB123456") is a system or business id, never a person's name
  if (name && !vpa && /^[A-Z0-9]*\d[A-Z0-9]*$/i.test(name.trim()) && /[A-Z]/i.test(name)) return out('merchant')
  // "SRI MURUGAN STORES" is a shop, "MR RAVI STORES" is probably a person: only Sri/Shri may precede a business
  if (name && hasBusinessToken(name) && !(HONORIFIC.test(name) && !/^(SRI|SHRI)\b/i.test(name))) return out('merchant')
  if (name && HONORIFIC.test(name)) return out('person')
  if (vpa && /^[6-9]\d{9}(-\d+)?@/.test(vpa)) return out('person')
  if (name) {
    const words = normalizeName(name).split(' ')
    const looksLikeName = words.length >= 2 && words.length <= 4 && words.every((w) => /^[A-Z]+$/.test(w))
    const personalSignal = (vpa && PERSONAL_VPA.test(vpa)) || ['P2A', 'P2P', 'P2V'].includes(p.p2x ?? '')
    if (looksLikeName && personalSignal) return out('person')
  }
  return out('unknown')
}
