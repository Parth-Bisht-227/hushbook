// Default categories. Two levels: type (expense / income / savings / transfer) → category.
// Names match the synthetic sample's answer key so accuracy can be scored. Users can add their own.
import type { TxnType } from '@/core/types'

export type Category = {
  id: string
  name: string
  type: TxnType
  emoji: string
  custom?: boolean
}

export const DEFAULT_CATEGORIES: Category[] = [
  // expense
  { id: 'food', name: 'Food & Dining', type: 'expense', emoji: '🍽️' },
  { id: 'groceries', name: 'Groceries', type: 'expense', emoji: '🛒' },
  { id: 'shopping', name: 'Shopping', type: 'expense', emoji: '🛍️' },
  { id: 'transport', name: 'Transport', type: 'expense', emoji: '🛺' },
  { id: 'fuel', name: 'Fuel', type: 'expense', emoji: '⛽' },
  { id: 'travel', name: 'Travel', type: 'expense', emoji: '✈️' },
  { id: 'rent', name: 'Rent', type: 'expense', emoji: '🏠' },
  { id: 'utilities', name: 'Utilities', type: 'expense', emoji: '💡' },
  { id: 'mobile', name: 'Mobile & Internet', type: 'expense', emoji: '📶' },
  { id: 'entertainment', name: 'Entertainment', type: 'expense', emoji: '🎬' },
  { id: 'software', name: 'Software & Work', type: 'expense', emoji: '💻' },
  { id: 'health', name: 'Health', type: 'expense', emoji: '💊' },
  { id: 'education', name: 'Education', type: 'expense', emoji: '📚' },
  { id: 'personal', name: 'Personal Care', type: 'expense', emoji: '💇' },
  { id: 'household-help', name: 'Help & Services', type: 'expense', emoji: '🛠️' },
  { id: 'family', name: 'Family', type: 'expense', emoji: '👪' },
  { id: 'gifts', name: 'Gifts & Donations', type: 'expense', emoji: '🎁' },
  { id: 'insurance', name: 'Insurance', type: 'expense', emoji: '🛡️' },
  { id: 'emi', name: 'Loan EMI', type: 'expense', emoji: '🏦' },
  { id: 'taxes', name: 'Taxes & Govt', type: 'expense', emoji: '🏛️' },
  { id: 'fees', name: 'Fees & Charges', type: 'expense', emoji: '🧾' },
  { id: 'cash', name: 'Cash', type: 'expense', emoji: '💵' },
  { id: 'other-expense', name: 'Other Expense', type: 'expense', emoji: '📦' },
  // income
  { id: 'salary', name: 'Salary', type: 'income', emoji: '💼' },
  { id: 'interest', name: 'Interest', type: 'income', emoji: '📈' },
  { id: 'from-family', name: 'From Family', type: 'income', emoji: '👪' },
  { id: 'bonus', name: 'Bonus', type: 'income', emoji: '🎉' },
  { id: 'gifts-received', name: 'Gifts Received', type: 'income', emoji: '🎁' },
  { id: 'dividends', name: 'Dividends', type: 'income', emoji: '💹' },
  { id: 'other-income', name: 'Other Income', type: 'income', emoji: '💰' },
  // savings
  { id: 'investments', name: 'Investments', type: 'savings', emoji: '📊' },
  { id: 'deposits', name: 'Fixed Deposits', type: 'savings', emoji: '🔒' },
  // transfer (neutral: not spending, not income)
  { id: 'self', name: 'Self Transfer', type: 'transfer', emoji: '🔁' },
  { id: 'friends', name: 'Friends', type: 'transfer', emoji: '🤝' },
  { id: 'cash-deposit', name: 'Cash Deposit', type: 'transfer', emoji: '🏧' },
  { id: 'card-bill', name: 'Credit Card Bill', type: 'transfer', emoji: '💳' },
  { id: 'refunds', name: 'Refunds & Reversals', type: 'transfer', emoji: '↩️' },
]

export const CATEGORY_BY_ID = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]))
