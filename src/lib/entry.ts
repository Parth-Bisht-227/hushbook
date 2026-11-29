// How one payment is named in lists (Overview's latest entries, Entries).
import type { Payee, Txn } from '@/db/db'
import { titleCase } from './format'

const CHANNEL_NAME: Partial<Record<Txn['channel'], string>> = {
  ATM: 'ATM withdrawal',
  INTEREST: 'Interest',
  CHARGES: 'Bank charges',
  CASH_DEPOSIT: 'Cash deposit',
}

export function entryName(t: Txn, payee: Payee | undefined): string {
  if (payee?.alias) return payee.alias
  if (payee) return titleCase(payee.displayName)
  if (CHANNEL_NAME[t.channel]) return CHANNEL_NAME[t.channel]!
  if (t.counterpartyName) return titleCase(t.counterpartyName)
  if (isBankCheck(t)) return 'Bank verification'
  return t.narration.length > 40 ? `${t.narration.slice(0, 40)}…` : t.narration
}

/** Short channel label: UPI, NEFT, Card… */
export function channelLabel(t: Txn): string {
  const map: Partial<Record<Txn['channel'], string>> = { POS: 'Card', CASH_DEPOSIT: 'Cash', INTEREST: 'Bank', CHARGES: 'Bank', OTHER: '' }
  return map[t.channel] ?? t.channel
}

/** ₹1–2 in with no name: a bank or app checking your account (UPI mandate, penny drop). Not income. */
export function isBankCheck(t: Pick<Txn, 'direction' | 'amount' | 'counterpartyName' | 'vpa'>): boolean {
  return t.direction === 'credit' && t.amount <= 2 && !t.counterpartyName && !t.vpa
}
