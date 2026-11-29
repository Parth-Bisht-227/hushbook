// Indian number and date formatting used across screens.
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** ₹12,000 (whole rupees unless paise matter). */
export const rupees = (n: number) => `₹${Number.isInteger(n) ? inr.format(n) : inr2.format(n)}`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const parts = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number]

/** "25 Nov" */
export const shortDate = (iso: string) => {
  const [, m, d] = parts(iso)
  return `${d} ${MONTHS[m - 1]}`
}
/** "25 Nov 2026" */
export const longDate = (iso: string) => `${shortDate(iso)} ${parts(iso)[0]}`
/** "Nov" */
export const monthName = (iso: string) => MONTHS[parts(iso)[1] - 1]

/** "RM" from "Rohan Mehta" */
export const initials = (name: string) =>
  name
    .replace(/^(mr|mrs|ms|dr|shri|sri|smt)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "Rohan Mehta" from "ROHAN MEHTA" (statement names are often all caps). */
export const titleCase = (s: string) =>
  /[a-z]/.test(s) ? s : s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
