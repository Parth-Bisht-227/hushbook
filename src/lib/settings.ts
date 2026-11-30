// Per-browser choices (localStorage). "What may go to Gemini" on the Privacy screen edits these.
const KEY = {
  allowShopNames: 'hushbook-allow-shop-names',
  allowAskTotals: 'hushbook-allow-ask-totals',
  askIntroSeen: 'hushbook-ask-intro-seen', // the one-time "Before you ask" box was answered
  onboarded: 'hushbook-onboarded', // the first-run intro was finished or skipped
} as const
type Setting = keyof typeof KEY

export function getSetting(name: Setting): boolean {
  try {
    return localStorage.getItem(KEY[name]) === 'yes'
  } catch {
    return false
  }
}

export function setSetting(name: Setting, on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY[name], 'yes')
    else localStorage.removeItem(KEY[name])
  } catch {
    /* private mode: the choice just isn't remembered */
  }
}
