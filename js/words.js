// Murmur's own text, in English or Romanian. Books and their voices have their own language.
import { romanian } from './romanian.js'
export const language = { now: 'ENGLISH', get locale() { return this.now === 'ROMANIAN' ? 'ro' : 'en-GB' } }
/** {0} is the first of [args]; {0~} puts in the “de” that Romanian wants between some numbers and what is counted. What follows a # tells two meanings of one English word apart and is never shown. */
export function tr(text, ...args) {
  const t = language.now === 'ROMANIAN' && romanian[text] || text.replace(/#[^#]*$/, '')
  return t.replace(/\{(\d)(~?)\}/g, (all, i, de) => { if (!(i in args)) return all; if (!de) return args[i]; const n = +args[i]; return !Number.isInteger(n) || !n || (n % 100 >= 1 && n % 100 <= 19) ? '' : 'de ' })
}
export const capital = s => s.charAt(0).toUpperCase() + s.slice(1)
export const written = (d, how) => new Intl.DateTimeFormat(language.locale, how).format(d)
export const languageName = code => { try { return capital(new Intl.DisplayNames([language.locale], { type: 'language' }).of(code.split('-')[0])) } catch { return code } }
