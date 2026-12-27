/** Two languages, side by side in the code: L('English', 'Deutsch'). The language is fixed while a page is open. */
export type Lang = 'en' | 'de'
export const LANG_KEY = 'kube-lang'
function detect(): Lang {
  // Workers (and tests) have no page: they are told the language through their name.
  if (typeof document === 'undefined') return (globalThis as { name?: string }).name === 'de' ? 'de' : 'en'
  try { const s = localStorage.getItem(LANG_KEY); if (s === 'de' || s === 'en') return s } catch { /* storage unavailable */ }
  return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'
}
export const lang: Lang = detect()
export const L = <T>(en: T, de: T): T => lang === 'de' ? de : en
