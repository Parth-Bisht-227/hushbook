// Shared data shapes for the whole pipeline.

export type Direction = 'debit' | 'credit'

export type Channel =
  | 'UPI'
  | 'NEFT'
  | 'IMPS'
  | 'RTGS'
  | 'ATM'
  | 'CASH_DEPOSIT'
  | 'POS'
  | 'NACH'
  | 'INTEREST'
  | 'CHARGES'
  | 'CHEQUE'
  | 'TRANSFER'
  | 'OTHER'

export type PayeeKind = 'merchant' | 'person' | 'unknown'

/** What we can read out of one narration line (bank description text). */
export type ParsedNarration = {
  channel: Channel
  direction: Direction
  ref: string | null
  counterpartyName: string | null
  vpa: string | null
  bankCode: string | null
  note: string | null
  /** P2M / P2A / P2V / P2P marker, when the bank prints one */
  p2x: string | null
  reversal: boolean
  /** low → candidate for the on-device AI fallback */
  confidence: 'high' | 'low'
}

export type TxnType = 'expense' | 'income' | 'savings' | 'transfer'

/** One statement row after import (before categorisation). */
export type RawTxn = {
  date: string // ISO yyyy-mm-dd
  amount: number // always positive
  direction: Direction
  balance: number | null
  narration: string
  refColumn: string | null
}
