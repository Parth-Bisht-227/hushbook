// Category dot colours. Chart hues stay inside chart marks (dots, bars) — never buttons or text (DESIGN.md).
const BY_ID: Record<string, string> = {
  rent: 'var(--chart-1)',
  food: 'var(--chart-2)',
  groceries: 'var(--chart-2)',
  shopping: 'var(--chart-3)',
  transport: 'var(--chart-4)',
  fuel: 'var(--chart-4)',
  travel: 'var(--chart-4)',
  friends: 'var(--chart-5)',
  family: 'var(--chart-5)',
  utilities: 'var(--chart-6)',
  mobile: 'var(--chart-6)',
  'household-help': 'var(--chart-6)',
}
const BY_TYPE: Record<string, string> = { income: 'var(--money-in)', savings: 'var(--money-saved)' }

export function categoryColor(id: string | null | undefined, type?: string): string {
  if (!id) return 'var(--chart-other)'
  return BY_ID[id] ?? (type && BY_TYPE[type]) ?? 'var(--chart-other)'
}
