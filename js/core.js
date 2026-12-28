// The rules Murmur shares with its other apps: how text is cut, timed, coloured and searched. Nothing here touches the page.
export const letters = /[\p{L}\p{Nd}]/u, speakable = s => letters.test(s)
export const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0; return h }
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (a, b) => ((a % b) + b) % b
/** Chance that comes out the same for the same start, so that a day has one passage. */
export function dice(seed) { let s = hash(seed); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const pick = (a, r) => a[Math.floor(r() * a.length)]
export function shuffle(a, r) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

// ---- Cutting text into passages, always at the end of a sentence when possible.
const abbreviated = /(?:^|[\s(\["“„«])(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|etc|No|Dl|Dna|dl|dna|nr|str|г|ул|им|\p{Lu})\.\s*$/u
const segmenters = {}
const segmenter = l => segmenters[l] ??= (() => { try { return new Intl.Segmenter(l, { granularity: 'sentence' }) } catch { return new Intl.Segmenter('en', { granularity: 'sentence' }) } })()
function add(t, a, b, out) {
  while (a < b && /\s/.test(t[a])) a++; while (b > a && /\s/.test(t[b - 1])) b--
  if (b <= a) return
  // A sentence without anything to say (such as "***") joins the one before it.
  if (!speakable(t.slice(a, b)) && out.length) out.at(-1)[1] = b; else out.push([a, b])
}
export function sentences(t, lang) {
  const out = []; let start = 0
  for (const s of segmenter(lang).segment(t)) { const end = s.index + s.segment.length; if (end >= t.length || !abbreviated.test(t.slice(Math.max(start, end - 14), end))) { add(t, start, end, out); start = end } }
  if (start < t.length) add(t, start, t.length, out); return out
}
function breakLong(t, [s, e], limit) {
  const out = []
  while (e - s > limit) {
    const w = t.slice(s, s + limit), mark = Math.max(...[...',;:—'].map(c => w.lastIndexOf(c))); let cut = mark > limit / 3 ? mark + 1 : w.lastIndexOf(' ')
    if (cut <= 0) cut = limit; add(t, s, s + cut, out); s += cut
  }
  add(t, s, e, out); return out
}
/** Pieces of a paragraph: { t: text, s: sentences as [from, to], p: it ends the paragraph }. */
export function split(text, lang, max = 160) {
  const groups = []; for (const r of sentences(text, lang).flatMap(s => breakLong(text, s, 350))) { const g = groups.at(-1); if (g && r[1] - 1 - g[0][0] < max) g.push(r); else groups.push([r]) }
  return groups.map((g, i) => { const a = g[0][0]; return { t: text.slice(a, g.at(-1)[1]), s: g.map(r => [r[0] - a, r[1] - a]), p: i === groups.length - 1 } })
}
/** About 15 characters a second, until the real narration has been measured. */
export const estimate = t => Math.floor(t.length * 1000 / 15) + 300

/** Whole paragraphs, as they stand on the page. [first] is the number of the first chunk given. */
export function paragraphs(chunks, first = 0) {
  const out = []; let bases = [], text = '', from = first
  chunks.forEach((c, i) => {
    if (bases.length) text += ' '; bases.push(text.length); text += c.t
    if (c.p || i === chunks.length - 1) { out.push({ first: from, bases, text, heading: c.h }); bases = []; text = ''; from = first + i + 1 }
  }); return out
}

// ---- When each word is said, worked out from the sound itself.
const token = /\S+?(?:[—–]+|-{2,})(?=[\p{L}\p{N}“‘"'(])|\S+/gu
export const words = t => [...t.matchAll(token)].filter(m => speakable(m[0])).map(m => [m.index, m.index + m[0].length])
function weight(w) {
  const l = w.toLowerCase().replace(/[^a-z]/g, ''), g = (l.match(/[aeiouy]+/g) || []).length, syl = g > 1 && l.endsWith('e') && !l.endsWith('le') ? g - 1 : g
  let s = .3 + 1.4 * syl; for (const c of w) s += /\p{Nd}/u.test(c) ? 4 : /\p{L}/u.test(c) ? .8 : 0; return s
}
/** Stretches of sound in ms, with silences shorter than 60 ms ignored. */
export function runs(pcm, rate) {
  const step = rate / 100, level = []; for (let f = 0; f < Math.floor(pcm.length / step); f++) { let s = 0; for (let k = f * step; k < (f + 1) * step; k++) s += Math.abs(pcm[k]); level.push(s / step * 32767) }
  const floor = Math.max(40, level.reduce((a, b) => Math.max(a, b), 0) / 40), out = []; let s = -1
  const put = (a, b) => { const l = out.at(-1); if (l && a - l[1] < 60) l[1] = b; else out.push([a, b]) }
  level.forEach((v, f) => { if (v > floor) { if (s < 0) s = f } else if (s >= 0) { put(s * 10, f * 10); s = -1 } }); if (s >= 0) put(s * 10, level.length * 10); return out
}
/** [from, to, startMs, endMs] for each word of [text]. */
export function timeWords(text, pcm, rate) {
  const w = words(text); if (!w.length) return []
  const sound = runs(pcm, rate); if (!sound.length) { const end = Math.floor(pcm.length * 1000 / rate); return w.map((r, i) => [...r, 0, i < w.length - 1 ? 0 : end]) }
  const start = sound[0][0], end = sound.at(-1)[1], breaks = new Set(w.slice(0, -1).flatMap((r, i) => /[,;:.!?…—–)]/.test(text.slice(r[1] - 1, w[i + 1][0])) ? [i] : []))
  const gaps = sound.slice(1).map((s, i) => [sound[i][1], s[0]]).filter(g => g[1] - g[0] >= 90), weights = w.map(r => weight(text.slice(...r))), out = []; let i = 0, t = start
  for (const [b, gap] of [...place(gaps, breaks, weights, start, end), [w.length - 1, [end, end]]]) {
    const span = gap[0] - t; let sum = 0, acc = 0; for (let k = i; k <= b; k++) sum += weights[k]
    for (let k = i; k <= b; k++) { const s = t + Math.floor(span * acc / sum); acc += weights[k]; out.push([...w[k], s, t + Math.floor(span * acc / sum)]) }
    i = b + 1; t = gap[1]
  }
  return out
}
/** Decides which word each pause follows: words between two pauses should take about as long as they usually do, and pauses belong after punctuation. */
function place(gaps, breaks, weights, start, end) {
  const g = gaps.length, n = weights.length - 1; if (!g || n < g) return []
  const upTo = [0]; for (const w of weights) upTo.push(upTo.at(-1) + w)
  let quiet = 0; const at = gaps.map(r => { const v = r[0] - start - quiet; quiet += r[1] - r[0]; return v }), spoken = end - start - quiet, rate = spoken / upTo.at(-1)
  const misfit = (got, w) => { const d = (got - w * rate) / (120 + .25 * w * rate); return d * d }, before = [0]; for (let i = 0; i < n; i++) before.push(before[i] + (breaks.has(i) ? .6 : 0))
  const skipped = (a, b) => a < b ? before[b] - before[a] : 0, cost = Array.from({ length: g + 1 }, () => new Float64Array(n + 1).fill(Infinity)), from = Array.from({ length: g + 1 }, () => new Int32Array(n + 1)); cost[0][0] = 0
  for (let j = 1; j <= g; j++) for (let i = j; i <= n; i++) {
    const own = breaks.has(i - 1) ? 0 : 1.2 + (gaps[j - 1][1] - gaps[j - 1][0]) / 250
    for (let k = j === 1 ? 0 : j - 1; k < (j === 1 ? 1 : i); k++) { if (cost[j - 1][k] === Infinity) continue; const c = cost[j - 1][k] + own + skipped(k, i - 1) + misfit(at[j - 1] - (j > 1 ? at[j - 2] : 0), upTo[i] - upTo[k]); if (c < cost[j][i]) { cost[j][i] = c; from[j][i] = k } }
  }
  let i = g, best = Infinity; for (let k = g; k <= n; k++) { const c = cost[g][k] + skipped(k, n) + misfit(spoken - at.at(-1), upTo.at(-1) - upTo[k]); if (c < best) { best = c; i = k } }
  const out = []; for (let j = g; j > 0; j--) { out.unshift([i - 1, gaps[j - 1]]); i = from[j][i] } return out
}
/** False when a reading is much too short or too long for its words, which means some were skipped or repeated. */
export function plausible(text, pcm, rate) {
  const said = runs(pcm, rate).reduce((s, r) => s + r[1] - r[0], 0), size = words(text).reduce((s, r) => s + weight(text.slice(...r)), 0)
  return said > size * 20 && said < 600 + size * 90 + 900 * (text.match(/\p{Nd}/gu) || []).length
}
const waits = { SHORT: [0, 200, 500], NORMAL: [140, 440, 840], LONG: [440, 900, 1400] }
/** The silence to add after a sentence, in ms. */
export function pauseAfter(kind, text, ends, heading) {
  const [s, p, h] = waits[kind], last = text.replace(/[”’"')\]» ]+$/, '').at(-1); return heading ? h : ends ? p : !last || '.!?…'.includes(last) ? s : Math.min(s, waits.NORMAL[0])
}

// ---- Listening
export const rewind = ms => ms <= 0 ? 0 : ms < 60_000 ? 2000 : ms < 3_600_000 ? 5000 : 10_000
export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000)
export const dateOf = day => new Date(day * 86_400_000 + new Date(day * 86_400_000).getTimezoneOffset() * 60_000)
const enough = 60_000
export function streaks(days, now, firstDay = 1) {
  const used = days.filter(d => d.date <= now), opened = new Set(used.map(d => d.date)), listened = new Set(used.filter(d => d.ms >= enough).map(d => d.date)), min = new Map(used.map(d => [d.date, d.ms]))
  const row = (set, at, step) => { const back = f => { let n = 0; while (set.has(f - n * step)) n++; return n }; return { now: set.has(at) ? back(at) : back(at - step), best: Math.max(0, ...[...set].filter(d => !set.has(d + step)).map(back)) } }
  // 1 January 1970 was a Thursday.
  const start = now - mod(now + 3 - (firstDay - 1), 7), week = [...Array(7)].map((_, i) => start + i), year = d => new Date(d * 86_400_000).getUTCFullYear()
  return { app: row(opened, now, 1), listening: row(listened, now, 1), today: listened.has(now), weeks: row(new Set([...opened].map(d => d - mod(d - start, 7))), start, 7).now, year: [...opened].filter(d => year(d) === year(now)).length, week, total: week.reduce((s, d) => s + (min.get(d) || 0), 0), opened, ms: d => min.get(d) || 0 }
}

// ---- Lines worth showing by themselves
const R = (s, f = 'giu') => new RegExp(s, f)
const weighty = R(String.raw`\b(life|live[sd]?|living|love[sd]?|death|die[sd]?|heart|soul|mind|truth|true|beaut(?:y|iful)|happ(?:y|iness)|sorrow|grief|joy|hope|fear|courage|free(?:dom)?|liberty|wis(?:e|dom)|virtue|fortune|fate|nature|world|human(?:ity)?|men|man|woman|women|friend(?:s|ship)?|god|gods|heaven|dream(?:s|ed)?|memory|time|eternal|forever|never|always|nothing|everything|sea|stars?|night|silence|alone|power|honou?r|glory|justice|evil|good|pain|suffer(?:ing)?|pleasure|passion|solitude|youth|age)\b`)
const general = R(String.raw`\b(is|are|we|us|our|every|all|no one|nobody|whoever|those who|he who|one's|must|cannot|than)\b`), person = R(String.raw`\b(he|she|him|her|his|hers)\b`), telling = R(String.raw`\b(was|were|had|did|went|came|took|looked|seemed)\b`), address = R(String.raw`\b(you|your|thee|thou|thy|ye|sir|madam|my (?:dear|lord|lady|friend))\b`)
const leaning = R(String.raw`^[“"‘']?(he|she|it|they|his|her|hers|their|its|him|them|this|that|these|those(?! who)|but|and|or|nor|so|then|thus|hence|therefore|however|yet|for|such|here|there|which|who|whom|whose|also|moreover|besides|accordingly|afterwards?|meanwhile|again|still|likewise|the (?:latter|former|same|other)|on the other|in (?:this|that)|at (?:this|that|last|length)|after (?:this|that)|yes|no|oh|ah|well|chapter|book|canto|part|volume|act|scene|section|note|footnote|figure|table|page|see|cf|translat\w*|edit\w*|copyright)\b`, 'iu')
const dull = R(String.raw`[\[\]{}<>|_*=#@†‡§]|https?:|www\.|\d|--|\b(footnote|gutenberg|edition|publish\w*|translat\w*|preface|appendix|manuscripts?|chapter|editors?|ibid|vol|op|cit)\b|\b(said|says|replied|asked|cried|exclaimed|answered|returned|muttered|shouted|whispered|observed|remarked|continued)\b`, 'iu')
const shouting = /(?<![\p{L}])\p{Lu}{3,}(?![\p{L}])/u, short = /\b(Mr|Mrs|Dr|St|etc|viz|i\.e|e\.g|\p{Lu})\./u, word = /[\p{L}’'-]+/gu
const back = R(String.raw`\b(contents|preface|introduct\w*|foreword|notes?|footnotes?|index|glossary|appendix|bibliograph\w*|editor\w*|translator\w*|dedication|transcriber\w*|biograph\w*|chronolog\w*|list of|illustrations|title|copyright|acknowledg\w*|advertisement|license|errata|colophon|persons|persone?ae)\b`, 'iu')
const count = (t, p, most = 3) => Math.min(most, (t.match(p) || []).length)
export const goodLine = lang => lang.startsWith('en') ? 4 : -2
export function score(t) {
  if (t.length < 55 || t.length > 190) return null
  const first = t.slice(0, 2).match(letters)?.[0]; if (!first || first !== first.toUpperCase()) return null
  if (!'.!?…'.includes(t.replace(/[”"’'»]+$/, '').at(-1)) || leaning.test(t) || shouting.test(t) || short.test(t) || dull.test(t)) return null
  // Speech is fine when all of it is there; half a conversation isn't.
  const q = (t.match(/[“”"«»„]/g) || []).length; if (q && !(q === 2 && '“"«„'.includes(t[0]) && '”"»“'.includes(t.at(-1)))) return null
  if (t.split('(').length !== t.split(')').length || '‘\''.includes(t[0])) return null
  const w = [...t.matchAll(word)]; if (w.length < 10) return null
  // Names in the middle of a line belong to a plot, not to a thought.
  const names = w.filter(m => m.index > 2 && m[0][0] !== m[0][0].toLowerCase() && !/^(I|God|Nature|Heaven|I[’'].*)$/.test(m[0]) && !'.!?“"—:'.includes(t.slice(0, m.index).trim().at(-1) ?? '.')).length; if (names > 1) return null
  const themes = Math.min(4, new Set((t.match(weighty) || []).map(x => x.toLowerCase())).size)
  return themes + count(t, general) * .7 - names * 1.2 - count(t, person) * .7 - count(t, address) * .6 - count(t, telling) * .5 - (t.endsWith('?') ? .4 : 0) - count(t, /[!—]/g, 99) * .5 - (/[;:]/.test(t) ? 0 : .2) - Math.abs(t.length - 115) / 120
}
/** The best of [sample] places in a book: { chunk, start, end, text, score }. */
export function findLine(book, chunks, r, sample) {
  const n = chunks.length, at = book.chapters.filter(c => !back.test(c.title)).flatMap(c => { const a = Math.max(c.first, Math.floor(n / 50)), b = Math.min(c.last, Math.floor(n * .9)); return a <= b ? [[a, b]] : [] }), total = at.reduce((s, [a, b]) => s + b - a + 1, 0); let best = null; if (!total) return null
  const seen = new Set(); for (let k = 0; k < Math.min(sample, total * 2); k++) {
    let x = Math.floor(r() * total), i = 0; for (const [a, b] of at) { if (x <= b - a) { i = a + x; break } x -= b - a + 1 } if (seen.has(i)) continue; seen.add(i)
    const c = chunks[i]; if (c.h) continue; const more = c.p ? null : chunks[i + 1], text = more ? c.t + ' ' + more.t : c.t, by = c.t.length + 1, all = [...c.s, ...(more?.s.map(([a, b]) => [a + by, b + by]) ?? [])]
    c.s.forEach((s, j) => {
      // A piece of an overlong sentence isn't a sentence.
      if (j && !/[.!?…][”"’')]*$/.test(text.slice(...all[j - 1]))) return
      for (let e = j; e < Math.min(j + 3, all.length); e++) { const t = text.slice(s[0], all[e][1]), v = score(t); if (v !== null && v > (best?.score ?? -Infinity)) best = { chunk: i, start: s[0], end: all[e][1], text: t, score: v } }
    })
  }
  return best
}

// ---- Genres
const rules = [['ADVENTURE', 'Adventure', /adventure|sea stories|pirates|picaresque/], ['BIOGRAPHY', 'Biography', /biograph(y|ies)\b|memoirs?\b/], ['BUSINESS', 'Business', /\bbusiness\b|economics|self-help/, 1], ['CHILDREN', 'Children’s', /juvenile|children's (stories|literature|books|poetry)/], ['COMING_OF_AGE', 'Coming of age', /bildungsroman|coming of age/], ['CRIME', 'Crime & mystery', /detective|\bmyster(y|ies)\b|\bcrime\b|thriller|suspense/], ['DRAMA', 'Plays', /\bdrama\b|tragedies|\bplays\b/], ['EPIC', 'Epics & myths', /\bepics?\b|\bsagas?\b(?! fiction)|mytholog|\blegends\b|folklore|fairy tales|^tales\b|\bfables\b/], ['ESSAYS', 'Essays', /\bessays\b/], ['FAMILY', 'Family life', /domestic fiction|family life|family saga/], ['FANTASY', 'Fantasy', /fantasy/], ['HISTORICAL', 'Historical', /historical|war stories|history.*revolution.*fiction/], ['HISTORY', 'History', /\bhistory\b/, 1], ['HORROR', 'Horror & gothic', /horror|ghost stories|gothic/], ['HUMOUR', 'Humour & satire', /humou?r|\bsatire|\bcomed(y|ies)\b/], ['POETRY', 'Poetry', /poetry|\bpoems\b/], ['POLITICS', 'Politics & society', /political|social problem|social classes|working class/], ['PSYCHOLOGICAL', 'Psychological', /psychological fiction|stream of consciousness/], ['RELIGION', 'Religion & philosophy', /philosoph|religio|\bbible\b|sufi|theolog|spiritual/], ['ROMANCE', 'Romance', /love stories|\bromance\b|courtship/], ['SCIENCE', 'Science & nature', /\bsciences?\b|\bnature\b/, 1], ['SCI_FI', 'Science fiction', /science fiction/], ['SHORT_STORIES', 'Short stories', /short stories/], ['FICTION', 'General fiction', /\bfiction\b/]]
export const genreName = Object.fromEntries(rules.map(r => [r[0], r[1]]))
export function genres(subjects, title) {
  const all = subjects.map(s => s.toLowerCase().replaceAll('’', "'")), made = /fiction|poetry|drama|juvenile|literature|stories|tales/, out = rules.filter(([k, , p, real]) => k !== 'FICTION' && all.some(s => p.test(s) && !(real && made.test(s)))).map(r => r[0])
  if (/\b(other|short|collected|selected) stories\b/.test(title.toLowerCase()) && !out.includes('SHORT_STORIES')) out.push('SHORT_STORIES')
  // Only for novels nothing more telling is known about.
  if (!out.length && all.some(s => /\bfiction\b/.test(s))) out.push('FICTION'); return out
}

// ---- Searching
/** Text as it is compared: lower case, without accents, apostrophes or punctuation. [at] leads back to the original. */
export function plain(t) {
  let s = '', gap = false; const at = []; let i = 0
  for (const c of t) {
    if (letters.test(c)) { if (gap && s) { at.push(i); s += ' ' } gap = false; for (const d of c.normalize('NFD').toLowerCase()) if (letters.test(d)) for (let k = 0; k < d.length; k++) { at.push(i); s += d[k] } } else if (!/['’‘\p{M}]/u.test(c)) gap = true
    i += c.length
  } return { s, at, length: i }
}
export const queryWords = q => plain(q).s.split(' ').filter(Boolean)
const span = (p, i, n) => [p.at[i], i + n < p.at.length ? p.at[i + n - 1] + 1 : p.at.at(-1) + 1]
const startOf = (p, w) => { let i = -1; while ((i = p.s.indexOf(w, i + 1)) >= 0) if (!i || p.s[i - 1] === ' ') return i; return -1 }
function hit(chunk, t, marks, whole) {
  let a = 0, b = t.length; const f = marks[0][0]; if (f > 90) a = t.indexOf(' ', f - 60) + 1; if (b - a > 260) { const e = t.lastIndexOf(' ', a + 250); if (e > marks[0][1]) b = e }
  return { chunk, from: a, text: t.slice(a, b), marks: marks.filter(m => m[0] >= a && m[1] <= b).map(m => [m[0] - a, m[1] - a]), whole, char: f }
}
/** Lines of one book: those with the whole phrase first, then those with all of its words. */
export function searchBook(chunks, query, limit = 60) {
  const w = queryWords(query), phrase = w.join(' '); if (phrase.length < 3) return []
  // A quick look first, in which any letter that may carry an accent stands for itself or anything beyond plain letters.
  const loose = x => [...x].map(c => 'aeiouyncst'.includes(c) ? `(?:${c}|[^\\x00-\\x7f])\\p{M}*` : c).join("['’‘]?"), test = new Set(w).size > 1 ? [...new Set(w)].map(x => R(loose(x), 'iu')) : [R(loose(w[0]), 'iu')], whole = [], parts = []
  for (let i = 0; i < chunks.length && whole.length < limit; i++) {
    const t = chunks[i].t; if (!test.every(x => x.test(t))) continue; const p = plain(t), at = startOf(p, phrase)
    if (at >= 0) whole.push(hit(i, t, [span(p, at, phrase.length)], true)); else if (w.length > 1 && parts.length < limit) { const m = [...new Set(w)].map(x => [startOf(p, x), x.length]); if (m.every(x => x[0] >= 0)) parts.push(hit(i, t, m.map(x => span(p, ...x)).sort((a, b) => a[0] - b[0]), false)) }
  } return [...whole, ...parts].slice(0, limit)
}
/** Where [term] stands before character [char] of passage [chunk]. Nothing after that is ever looked at. */
export function metBefore(chunks, term, chunk, char) {
  const t = term.trim(); if (!speakable(t)) return []; const r = R(`(?<![\\p{L}\\p{N}])${t.split(/\s+/).map(x => x.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&')).join('\\s+')}(?![\\p{L}\\p{N}])`), out = []
  for (let i = 0; i <= Math.min(chunk, chunks.length - 1); i++) { const s = i === chunk ? chunks[i].t.slice(0, char) : chunks[i].t; for (const m of s.matchAll(r)) out.push(hit(i, s, [[m.index, m.index + m[0].length]], true)) } return out
}

// ---- Colour, the same as in the other apps, so that a book has one colour everywhere. Colours are 0xRRGGBB.
const red = c => c >> 16 & 255, green = c => c >> 8 & 255, blue = c => c & 255, pack = (r, g, b) => Math.trunc(r) << 16 | Math.trunc(g) << 8 | Math.trunc(b)
export const css = c => '#' + (c & 0xFFFFFF).toString(16).padStart(6, '0')
const linear = Float64Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }), light = v => { const x = v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }
const lum = (r, g, b) => .2126 * light(r) + .7152 * light(g) + .0722 * light(b), secondary = .82
export const ratio = (a, b) => { const x = lum(red(a), green(a), blue(a)), y = lum(red(b), green(b), blue(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
const readable = (r, g, b) => { const t = v => 255 * secondary + v * (1 - secondary); return (lum(t(r), t(g), t(b)) + .05) / (lum(r, g, b) + .05) >= 4.75 }
function oklch(R, G, B) {
  const r = linear[R], g = linear[G], b = linear[B], l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b), x = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, y = .0259040371 * l + .7827717662 * m - .808675766 * s
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(x, y), Math.atan2(y, x)]
}
const lch = c => oklch(red(c), green(c), blue(c))
/** The nearest colour a screen can show, giving up strength before hue. */
function color(l, c, h) {
  for (; ; c *= .97) {
    const x = c * Math.cos(h), y = c * Math.sin(h), a = (l + .3963377774 * x + .2158037573 * y) ** 3, m = (l - .1055613458 * x - .0638541728 * y) ** 3, s = (l - .0894841775 * x - 1.291485548 * y) ** 3, v = [4.0767416621 * a - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * a + 2.6097574011 * m - .3413193965 * s, -.0041960863 * a - .7034186147 * m + 1.707614701 * s]
    if (c < .002 || v.every(t => t >= -.0005 && t <= 1.0005)) return pack(...v.map(t => { t = clamp(t, 0, 1); return Math.round((t <= .0031308 ? 12.92 * t : 1.055 * t ** (1 / 2.4) - .055) * 255) }))
  }
}
function readableAt(c, h, top) { const ok = l => { const k = color(l, c, h); return readable(red(k), green(k), blue(k)) }; if (ok(top)) return color(top, c, h); let lo = .2, hi = top; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m } return color(lo, c, h) }
const step = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
function liveliest(px, weigh) {
  const w = px.map(weigh), bins = Array(36).fill(0); px.forEach((p, i) => { for (let d = -2; d <= 2; d++) bins[(Math.floor(p[2] / 10) + d + 36) % 36] += w[i] * (3 - Math.abs(d)) })
  const c = bins.indexOf(Math.max(...bins)) * 10 + 5, off = p => mod(p[2] - c + 180, 360) - 180; let sum = 0, hue = 0, strong = 0
  px.forEach((p, i) => { if (w[i] > 0 && Math.abs(off(p)) <= 22) { sum += w[i]; hue += off(p) * w[i]; strong += p[1] * w[i] } }); return sum ? [mod(c + hue / sum, 360), strong / sum, sum / px.length] : [0, 0, 0]
}
/** A book's colour: the most interesting one on its cover, dark enough for white text. Never grey, and never brown. */
export function accent(cover, title) {
  const px = cover.map(p => { const k = lch(p); return [k[0], k[1], mod(k[2] * 180 / Math.PI, 360)] }), within = (h, a, b) => h >= a && h <= b
  let [h, c, much] = liveliest(px, p => Math.max(0, p[1] - .035) ** 1.6 * (within(p[2], 28, 112) ? .06 + .94 * step(p[1], .09, .17) : 1) * step(p[0], .12, .3))
  if (much < .0006) {
    [h, c, much] = liveliest(px, p => Math.max(0, p[1] - .014) ** 1.3 * (within(p[2], 28, 108) ? .05 : within(p[2], 108, 125) ? .45 : 1) * step(p[0], .12, .3))
    if (much < .0004) { h = [255, 165, 25, 300, 350, 200][mod(hash(title.split(',')[0]), 6)]; c = .13 }
  }
  const warm = within(h, 34, 100), hue = warm ? 34 : within(h, 100, 140) ? 140 + (h - 100) * .1 : h
  return readableAt(warm ? clamp(c, .17, .19) : clamp(c * 1.1, .13, .18), hue * Math.PI / 180, .6)
}
const covers = [0x0F5C4A, 0xA3341F, 0x24458F, 0x6A3B8C, 0x8A3358, 0x14606E]
export const fallback = title => covers[mod(hash(title), covers.length)]
/** The book's colour as a highlight: as it is on light paper, just as strong but brighter on dark paper. */
export function readingAccent(c, dark) { if (!dark) return c; const [, k, h] = lch(c); let l = .6; while (l < .98 && ratio(color(l, k, h), 0) < 7.5) l += .01; return color(l, k, h) }
/** Turns n×n cover pixels into a soft field of the cover's own colours, dark enough everywhere for white text. Four times as wide as its input; the noise hides the steps between shades. */
export function ambient(px, n, acc) {
  let c = [red, green, blue].map(f => Float64Array.from(px, f)); const r = Math.floor(n / 7)
  const blur = (a, rows) => a.map((_, i) => { const x = i % n, y = Math.floor(i / n); let s = 0; for (let d = -r; d <= r; d++) s += rows ? a[y * n + clamp(x + d, 0, n - 1)] : a[clamp(y + d, 0, n - 1) * n + x]; return s / (2 * r + 1) })
  for (let k = 0; k < 3; k++) c = c.map(a => blur(blur(a, true), false))
  const own = lch(acc), ax = own[1] * Math.cos(own[2]), ay = own[1] * Math.sin(own[2])
  for (let i = 0; i < n * n; i++) {
    const p = oklch(Math.floor(c[0][i]), Math.floor(c[1][i]), Math.floor(c[2][i])), d = mod(p[2] * 180 / Math.PI, 360), keep = .75 * step(p[1], .07, .15) * (d >= 34 && d <= 112 ? .15 : 1), x = ax + (p[1] * Math.cos(p[2]) - ax) * keep, y = ay + (p[1] * Math.sin(p[2]) - ay) * keep, k = readableAt(Math.hypot(x, y), Math.atan2(y, x), .4 + .2 * p[0]), fall = 1 - .45 * Math.floor(i / n) / n
    c[0][i] = red(k) * fall; c[1][i] = green(k) * fall; c[2][i] = blue(k) * fall
  }
  const m = n * 4, out = new Uint8ClampedArray(m * m * 4), noise = dice('noise')
  for (let i = 0; i < m * m; i++) {
    const x = i % m * (n - 1) / (m - 1), y = Math.floor(i / m) * (n - 1) / (m - 1), x0 = Math.min(n - 2, Math.floor(x)), y0 = Math.min(n - 2, Math.floor(y)), fx = x - x0, fy = y - y0, k = y0 * n + x0
    for (let j = 0; j < 3; j++) { const a = c[j]; out[i * 4 + j] = Math.floor((a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + n] * (1 - fx) + a[k + n + 1] * fx) * fy + noise()) } out[i * 4 + 3] = 255
  } return { data: out, size: m }
}
