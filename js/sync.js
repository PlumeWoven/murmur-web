// Keeps the place in every book, highlights, notes, bookmarks and the streak the same on all of the reader's devices.
// They meet in a private GitHub repository. Each device keeps one file there, locked with a key that only the devices have,
// and reads the others'. Mac Murmur's Cloud.kt speaks the same lines and follows the same rules.
import * as db from './db.js'
import { app, prefs, book, player, store, say, draw, stuff, load, touched, way } from './app.js'
import { tr } from './words.js'

// ---- What is said: lines of fields with tabs between
const space = /[\t-\r\x1c-\x20\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/, spaces = new RegExp(space.source, 'g'), control = /[\0-\x1f\x7f-\x9f]/g
export const plainName = s => s.replace(control, ' ').trim().slice(0, 400), code = s => { let h = 0; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h }
const letters = t => t.replace(spaces, '').length, whole = (s, a = 0, z = Number.MAX_SAFE_INTEGER) => { const n = Number(s); return s !== '' && Number.isSafeInteger(n) && n >= a && n <= z ? n : null }
const pack = s => s.slice(0, 4000).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(control, ' '), unpack = s => s.replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c).slice(0, 4000)
const nameOf = b => `${plainName(b.title)}|${plainName(b.author)}`, markId = (kind, at, b) => `${kind}${at}.${code(nameOf(b))}`
function readPlace(f) { const p = { name: `${f[1]}|${f[2]}`, length: whole(f[3], 1), at: whole(f[4]), speed: Number(f[5]), finished: f[6] === '1', updated: whole(f[7], 1) }; return p.length && p.at !== null && p.at <= p.length && p.speed > 0 && p.updated && p.updated < Date.now() + 86_400_000 ? p : null }
function readMark(f) { const m = { kind: f[1], created: whole(f[2], 1), name: `${f[3]}|${f[4]}`, length: whole(f[5], 1), at: whole(f[6]), letters: whole(f[7]), hash: Number(f[8]), label: (f[9] ?? '').slice(0, 400), noteAt: whole(f[10] ?? '') ?? 0, note: unpack(f[11] ?? '') }; return 'BHQ'.includes(m.kind) && m.kind.length === 1 && m.created && m.length && m.at !== null && m.letters !== null && m.at + m.letters <= m.length ? m : null }
export function parse(text) {
  const d = { name: '', at: 0, seen: [], places: [], marks: new Map(), days: [], times: [] }
  for (const l of text.split('\n')) {
    const f = l.split('\t')
    if (f[0] === 'N') { d.name = (f[1] ?? '').slice(0, 60); d.at = whole(f[2] ?? '') ?? 0 } else if (f[0] === 'S') d.seen.push(f[1])
    else if (f[0] === 'P') { const p = readPlace(f); if (p) d.places.push(p) }
    else if (f[0] === 'K') { const t = whole(f[1], 1), line = f.slice(3).join('\t'), m = line ? readMark(f.slice(3)) : null; if (t && f[2] && (m || !line)) d.marks.set(f[2], { t, line, n: m?.noteAt ?? 0 }) }
    else if (f[0] === 'D') { const day = whole(f[1], 0, 100_000), ms = whole(f[2], 0, 86_400_000); if (day !== null && ms !== null) d.days.push([day, ms]) }
    else if (f[0] === 'T') { const day = whole(f[1], 0, 100_000), ms = whole(f[2], 0, 86_400_000); if (day !== null && ms !== null && f.length > 4) d.times.push([day, ms, `${f[3]}|${f[4]}`]) }
  } return d
}

// ---- Places as letters: devices cut the same text differently, so a place is how many letters come before it, spaces aside
const begins = new Map()
async function starts(b) { let s = begins.get(b.id); if (s) return s; const t = await stuff(b.id); if (!t) return null; s = new Int32Array(t.chunks.length + 1); t.chunks.forEach((c, i) => s[i + 1] = s[i] + letters(c.t)); s.chunks = t.chunks; s.times = t.times; begins.set(b.id, s); if (begins.size > 12) begins.delete(begins.keys().next().value); return s }
const wordsAt = async (b, i) => player.isOpen(b.id) && player.words.get(i) || (await db.get('audio', [b.id, i]))?.words || null
const locate = (s, at) => { let a = 0, z = s.length - 2; while (a < z) { const m = a + z + 1 >> 1; s[m] <= at ? a = m : z = m - 1 } return a }
async function lettersTo(b, i, ms) { const s = await starts(b), c = s?.chunks[i]; if (!c) return null; const w = await wordsAt(b, i); let n; if (w?.length) { let at = 0; for (let k = 0; k < w.length; k += 4) if (w[k + 2] <= ms) at = w[k]; n = letters(c.t.slice(0, at)) } else n = Math.floor(letters(c.t) * ms / Math.max(1, s.times.ms[i])); return [s.at(-1), Math.min(s[i + 1], Math.max(s[i], s[i] + n))] }
async function find(b, length, at) {
  const s = await starts(b); if (!s) return null; const total = s.at(-1); if (total !== length) at = Math.floor(at * total / length); const i = locate(s, at), c = s.chunks[i], into = at - s[i], w = await wordsAt(b, i); let ms
  if (w?.length) { let seen = 0, char = 0; while (char < c.t.length && (space.test(c.t[char]) || seen++ !== into)) char++; ms = w[w.length - 2]; for (let k = 0; k < w.length; k += 4) if (w[k + 1] > char) { ms = w[k + 2]; break } } else ms = Math.floor(s.times.ms[i] * into / Math.max(1, letters(c.t)))
  let position = ms; for (let k = 0; k < i; k++) position += s.times.ms[k]; return { chunk: i, offset: ms, position }
}
/** The words a mark names. Null when they aren't there, as in another edition. */
async function words(b, m) {
  const s = await starts(b); if (!s || m.letters <= 0) return null
  const from = at => { if (at < 0 || at + m.letters > s.at(-1)) return null; const i = locate(s, at); let text = '', seen = s[i], start = -1; for (let k = i; k < s.chunks.length; k++) { if (text) text += ' '; for (let j = text.length, t = text += s.chunks[k].t; j < t.length; j++) if (!space.test(t[j])) { if (seen === at) start = j; if (++seen === at + m.letters) { const said = t.slice(start, j + 1); return code(said.replace(spaces, '')) === m.hash ? { chunk: i, start, end: j + 1, text: said } : null } } if (s.chunks[k].p) return null } return null }
  if (s.at(-1) === m.length) return from(m.at)
  // The two copies of the book differ a little: the same words are looked for around where they should be.
  const all = s.chunks.map(c => c.t.replace(spaces, '')).join(''), near = Math.round(m.at * s.at(-1) / m.length), n = m.letters, reach = 3000, a = Math.max(0, near - reach), z = Math.min(all.length - n, near + reach); if (z < a) return null
  let top = 1; for (let k = 1; k < n; k++) top = Math.imul(top, 31); let h = code(all.slice(a, a + n)), best = -1; for (let k = a; ; k++) { if (h === m.hash && (best < 0 || Math.abs(k - near) < Math.abs(best - near))) best = k; if (k >= z) break; h = Math.imul(h - Math.imul(all.charCodeAt(k), top) | 0, 31) + all.charCodeAt(k + n) | 0 } return best < 0 ? null : from(best)
}

// ---- What this device remembers of the others
let S = {}; try { S = JSON.parse(localStorage.sync ?? '{}') } catch { }
S.me ??= [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); S.marks ??= {}; S.have ??= {}; S.met ??= []
const keep = () => { localStorage.sync = JSON.stringify(S) }
const others = new Map(), base = new Map(), odd = new Set(), shaOf = new Map(); let tag = null, sent = null, sentAt = 0, marksMoved = false, asked = 0
/** For the settings page. */
export const state = app.sync = { on: !!S.token, busy: false, problem: null, last: S.last ?? 0, devices: [] }

const kinds = { mark: 'H', quote: 'Q', place: 'B' }
const local = () => { const out = new Map(); for (const m of app.marks) { const b = book(m.book); if (b) out.set(markId(kinds[m.kind], m.at, b), m) } return out }
async function lineOf(m) {
  const b = book(m.book), s = await starts(b), c = s?.chunks[m.chunk]; if (!c) return null; const place = m.kind === 'place', t = m.text.replace(spaces, ''), at = place ? (await lettersTo(b, m.chunk, m.offset ?? 0))[1] : s[m.chunk] + letters(c.t.slice(0, m.start))
  return ['M', kinds[m.kind], m.at, plainName(b.title), plainName(b.author), s.at(-1), at, place ? 0 : t.length, place ? 0 : code(t), place ? plainName(m.text) : '', m.noteAt ?? (m.note ? m.at : 0), pack(m.note ?? '')].join('\t')
}
const noteAt = m => m.noteAt ?? (m.note ? m.at : 0), bookNamed = (name, length) => { const all = app.books.filter(b => nameOf(b) === name); return all.length < 2 ? all[0] : all.sort((a, b) => Math.abs((begins.get(a.id)?.at(-1) ?? 0) - length) - Math.abs((begins.get(b.id)?.at(-1) ?? 0) - length))[0] }

/** Notices what was marked, changed or taken away here since the last time. */
async function look() {
  const now = Date.now(), here = local()
  // Removing a whole book takes its marks along. That isn't a wish to lose them elsewhere.
  for (const [id, b] of Object.entries(S.have)) if (!here.has(id)) { delete S.have[id]; if (book(b)) S.marks[id] = { t: Math.max(now, (S.marks[id]?.t ?? 0) + 1), line: '', n: 0 } }
  for (const [id, m] of here) { const r = S.marks[id]; if (id in S.have && r?.line && r.n >= noteAt(m)) continue; const line = await lineOf(m); if (!line) continue; S.marks[id] = { t: !r ? m.at : r.line ? r.t : id in S.have ? r.t : Math.max(now, r.t + 1), line: r?.line && r.n > noteAt(m) ? r.line : line, n: Math.max(r?.line ? r.n : 0, noteAt(m)) }; S.have[id] = m.book }
}
async function takeMarks() {
  for (const d of others.values()) for (const [id, k] of d.marks) { const r = S.marks[id]; if (!r) S.marks[id] = { ...k }; else { const note = k.line && r.line && (k.n > r.n ? k : r); if (k.t > r.t) Object.assign(r, k); if (note && r.line) { r.line = note.line; r.n = note.n } } }
  const here = local(); let moved = false
  for (const [id, r] of Object.entries(S.marks)) {
    const m = here.get(id)
    if (!r.line) { if (m && id in S.have) { delete S.have[id]; app.marks = app.marks.filter(x => x !== m); db.del('marks', m.id); moved = true } continue }
    const k = readMark(r.line.split('\t')); if (!k) continue
    if (m) { if (k.noteAt > noteAt(m)) { m.note = k.note; m.noteAt = k.noteAt; db.put('marks', m); moved = true } continue }
    const b = bookNamed(k.name, k.length); if (!b || odd.has(id + b.id)) continue; let n
    if (k.kind === 'B') { const p = await find(b, k.length, k.at); if (p) n = { chunk: p.chunk, offset: p.offset, text: k.label } } else n = await words(b, k)
    if (!n) { odd.add(id + b.id); continue } if (!book(b.id)) continue
    const kind = k.kind === 'B' ? 'place' : k.kind === 'Q' ? 'quote' : 'mark', twin = kind !== 'place' && [...local()].find(([, x]) => x.book === b.id && x.kind === kind && x.chunk === n.chunk && x.start === n.start && x.end === n.end)
    // The same words marked on two devices become one mark, and the same one everywhere.
    if (twin) { const [other, x] = twin, now = Date.now(), first = other < id ? other : id, last = first === id ? other : id; const notes = [S.marks[other], r].filter(y => y?.line).sort((a, z) => z.n - a.n)[0]; S.marks[last] = { t: Math.max(now, S.marks[last].t + 1), line: '', n: 0 }; delete S.have[last]
      const best = readMark((notes ?? r).line.split('\t')); x.at = first === id ? k.created : x.at; x.note = best.note; x.noteAt = best.noteAt; db.put('marks', x); const line = await lineOf(x); if (line) S.marks[first] = { t: S.marks[first].t, line, n: x.noteAt }; S.have[first] = b.id; moved = true; continue }
    const add = { ...n, kind, book: b.id, note: k.note, noteAt: k.noteAt, at: k.created }; add.id = await db.put('marks', add); app.marks.push(add); S.have[id] = b.id; moved = true
  }
  if (moved) draw()
}
async function takePlaces() {
  let newest = null, hold = false
  const best = new Map(); for (const [dev, d] of others) for (const p of d.places) { const b = bookNamed(p.name, p.length); if (b && !(best.get(b)?.p.updated >= p.updated)) best.set(b, { p, dev, met: S.met.includes(dev) || d.seen.includes(S.me), from: d.name }) }
  for (const [b, { p, met, from }] of best) {
    const mine = b.progress?.started ? b.progress : null, playing = player.isOpen(b.id) && player.playing; if (mine?.at === p.updated) continue
    const to = async at => { const f = await find(b, p.length, p.at); if (!f || !book(b.id) || player.isOpen(b.id) && player.playing || (b.progress?.started ? b.progress.at : 0) !== (mine?.at ?? 0)) return; b.progress = { ...f, speed: Math.min(3, Math.max(.5, p.speed)), finished: p.finished, started: true, at }; await store(b, true); if (player.isOpen(b.id)) player.reload(b, await stuff(b.id)); if (!newest || at > newest.progress.at) newest = b; draw() }
    if (mine && !met) {
      if (playing) { hold = true; continue } const l = await lettersTo(b, mine.chunk, mine.offset), now = Math.max(mine.at, p.updated) + 1, theirs = !l || (p.finished !== !!mine.finished ? p.finished : p.at / p.length >= l[1] / l[0])
      if (theirs) await to(now); else { b.progress = { ...mine, at: now }; await store(b, true); if (player.isOpen(b.id)) player.reload(b, await stuff(b.id)) }
    } else if (!mine) await to(p.updated)
    else if (playing) {
      // Read on elsewhere, and started here before that was known.
      if (p.updated > (base.get(b.id) ?? 0) && asked !== p.updated) { const f = await find(b, p.length, p.at); if (f && Math.abs(f.position - player.position) > 20_000 && player.playing) { asked = p.updated; say(tr('You last read this on {0}.', from), tr('Go there'), () => { if (player.isOpen(b.id)) { player.jump(f.chunk, f.offset); player.play() } }, 14_000) } }
    } else if (p.updated > mine.at) await to(p.updated)
  }
  if (newest && !player.playing && !newest.progress.finished && !way.stage && player.book?.id !== newest.id && (!player.book || player.book.id === app.restored) && !app.books.some(b => b !== newest && (b.progress?.at ?? 0) > newest.progress.at)) { if (await load(newest.id)) app.restored = newest.id }
  if (!hold) S.met = [...new Set([...S.met, ...others.keys()])]
  for (const b of app.books) base.set(b.id, b.progress?.at ?? 0)
}
const sum = o => Object.values(o ?? {}).reduce((a, x) => a + x, 0)
/** Each device says only what was heard on it. What came from the others is kept apart, so nothing counts twice. */
function takeDays() {
  const touch = new Set(), day = date => { let d = app.days.find(d => d.date === date); if (!d) { app.days.push(d = { date, ms: 0, books: {} }); touch.add(d) } return d }
  for (const [dev, o] of others) {
    for (const [date, ms] of o.days) { const d = day(date), from = d.from ??= {}, more = ms - (from[dev] ?? 0); if (more > 0) { from[dev] = ms; d.ms += more; touch.add(d) } }
    for (const [date, ms, name] of o.times) { const b = bookNamed(name, 0); if (!b) continue; const d = day(date), from = (d.fromBooks ??= {})[dev] ??= {}, more = ms - (from[b.id] ?? 0); if (more > 0) { from[b.id] = ms; d.books[b.id] = (d.books[b.id] ?? 0) + more; touch.add(d) } }
  }
  for (const d of touch) db.put('days', d); if (touch.size) draw()
}

/** Everything this device has to say. What another already says as well is left to it. */
async function speak() {
  const out = [...S.met].sort().map(x => 'S\t' + x), marks = [], covers = (dev, theirs, mine) => theirs > mine || theirs === mine && dev < S.me
  for (const b of app.books) {
    const p = b.progress; if (!p?.started) continue; const name = nameOf(b); if ([...others].some(([dev, d]) => d.places.some(x => x.name === name && covers(dev, x.updated, p.at)))) continue
    const l = await lettersTo(b, p.chunk, p.offset); if (l) out.push(['P', plainName(b.title), plainName(b.author), l[0], l[1], p.speed, p.finished ? 1 : 0, p.at].join('\t'))
  }
  for (const [id, r] of Object.entries(S.marks)) { if ([...others].some(([dev, d]) => { const k = d.marks.get(id); return k && k.t >= r.t && k.n >= r.n && (k.t > r.t || k.n > r.n || dev < S.me) })) continue; marks.push(['K', r.t, id, ...r.line ? [r.line] : []].join('\t')) }
  for (const d of [...app.days].sort((a, b) => a.date - b.date)) {
    out.push(`D\t${d.date}\t${Math.max(0, Math.min(86_400_000, Math.round(d.ms - sum(d.from))))}`)
    for (const [k, ms] of Object.entries(d.books ?? {})) { const b = book(+k), own = Math.round(ms - Object.values(d.fromBooks ?? {}).reduce((a, x) => a + (x[k] ?? 0), 0)); if (b && own > 0) out.push(['T', d.date, Math.min(86_400_000, own), plainName(b.title), plainName(b.author)].join('\t')) }
  }
  return { text: [...out, ...marks].join('\n'), marks: marks.join('\n') }
}

// ---- Locked with AES-256
const utf = new TextEncoder(), through = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer())
const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), to64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
let lock = null; const theKey = () => lock ??= crypto.subtle.importKey('raw', from64(S.key), 'AES-GCM', false, ['encrypt', 'decrypt']), about = dev => utf.encode('murmur 1 ' + dev)
async function shut(text) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: about(S.me) }, await theKey(), await through(utf.encode(text), new CompressionStream('gzip')))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out }
async function unlock(dev, b) { return new TextDecoder().decode(await through(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: about(dev) }, await theKey(), b.subarray(12)), new DecompressionStream('gzip'))) }

// ---- The meeting place
class Trouble extends Error { constructor(kind) { super(kind); this.kind = kind } }
async function api(path, o = {}, T = S) {
  const r = await fetch(`${T.base || 'https://api.github.com'}/repos/${T.repo}${path}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', ...o, headers: { Authorization: 'Bearer ' + T.token, Accept: 'application/vnd.github+json', ...o.headers } })
  if (r.status === 401) throw new Trouble('key'); if (r.status === 429 || r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after'))) throw new Trouble('later'); if (r.status === 403) throw new Trouble('write'); return r
}
async function fetchAll() {
  const r = await api('/contents/devices', { headers: tag ? { 'If-None-Match': tag } : {} }); if (r.status === 304) return false
  if (r.status === 404) { if (!(await api('')).ok) throw new Trouble('gone'); return false } if (!r.ok) throw new Trouble('later'); const list = await r.json(); let news = false
  await Promise.all(list.map(async f => {
    const dev = /^([0-9a-f]{32})\.bin$/.exec(f.name)?.[1]; if (!dev || shaOf.get(dev) === f.sha) return; if (dev === S.me) { shaOf.set(dev, f.sha); return }
    const b = await api('/git/blobs/' + f.sha, { headers: { Accept: 'application/vnd.github.raw+json' } }); if (!b.ok) throw new Trouble('later'); const bytes = new Uint8Array(await b.arrayBuffer()); shaOf.set(dev, f.sha)
    // A file locked with another key is from before these devices knew each other.
    try { others.set(dev, parse(await unlock(dev, bytes))); news = true } catch { others.delete(dev) }
  }))
  tag = r.headers.get('etag'); return news
}
async function send(text, marks) {
  const body = to64(await shut(`N\t${S.name ?? ''}\t${Date.now()}\n${text}`))
  for (let n = 0; ; n++) {
    const sha = shaOf.get(S.me), r = await api(`/contents/devices/${S.me}.bin`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Murmur', content: body, ...(sha && { sha }) }) })
    if (r.ok) { shaOf.set(S.me, (await r.json()).content.sha); sent = text; sentMarks = marks; sentAt = Date.now(); return } if (r.status === 404) throw new Trouble('gone'); if (n > 3 || r.status !== 409 && r.status !== 422) throw new Trouble('later')
    // Another device was writing at the same moment.
    await new Promise(y => setTimeout(y, 300 + Math.random() * 1200)); const l = await api('/contents/devices'); if (l.ok) { shaOf.delete(S.me); for (const f of await l.json()) if (f.name === S.me + '.bin') shaOf.set(S.me, f.sha) }
  }
}

let going = null, again = false, timer, sentMarks = '', failed = 0, waitUntil = 0
/** One round: hears the others, settles everything, and says what is new here. */
export function sync(now = false) {
  if (!S.token || !app.books) return Promise.resolve(); if (going) { again ||= now; return going } if (Date.now() < waitUntil && !now) return Promise.resolve()
  return going = (async () => {
    state.busy = true
    try {
      await fetchAll(); await look(); await takeMarks(); await takePlaces(); takeDays(); keep(); await tell(now)
      failed = 0; state.problem = null; state.last = S.last = Date.now(); state.devices = [...others].filter(([, d]) => d.name).map(([id, d]) => ({ id, name: d.name, at: d.at })).sort((a, b) => b.at - a.at); keep()
    } catch (e) { if (!S.token) return; state.problem = e instanceof Trouble ? e.kind : e instanceof TypeError ? 'offline' : 'later'; if (state.problem === 'later') console.warn(e); waitUntil = Date.now() + Math.min(300_000, 5000 * 2 ** failed++) }
    finally { state.busy = false; going = null; draw(); if (again) { again = false; soon(200) } }
  })()
}
async function tell(now) { const { text, marks } = await speak(); if (text === sent && shaOf.has(S.me)) return; if (!now && player.playing && marks === sentMarks && Date.now() - sentAt < 300_000) return; await send(text, marks) }
const soon = ms => { clearTimeout(timer); timer = setTimeout(() => { timer = null; sync() }, ms) }

// ---- Joining and leaving
const wrapped = 'murmur1:'
/** Joins with the code that another device gives. Says what is wrong with it, if anything. */
export async function join(text) {
  let c; try { c = JSON.parse(new TextDecoder().decode(from64(text.trim().replace(/^murmur1:/, '')))) } catch { } if (!c || !text.trim().startsWith(wrapped) || !/^[\w.-]+\/[\w.-]+$/.test(c.r ?? '') || !/^\w+$/.test(c.t ?? '') || (() => { try { return from64(c.k).length !== 32 } catch { return true } })()) return tr('That isn’t a whole Murmur code. Copy it again on your Mac and paste all of it here.')
  const T = { repo: c.r, token: c.t, key: c.k, ...(c.u && { base: c.u }) }
  try { if (!(await api('', {}, T)).ok) throw new Trouble('gone') } catch (e) { return e instanceof Trouble ? problem(e.kind) : tr('Murmur can’t reach GitHub. Check the connection and try again.') }
  if (S.key !== T.key || S.repo !== T.repo) S.met = []; Object.assign(S, { base: undefined }, T, { name: /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 ? 'iPad' : 'Browser' }); forget(); state.on = true; keep(); draw(); await sync(true); return state.problem && state.problem !== 'offline' ? problem(state.problem) : null
}
const forget = () => { lock = tag = sent = null; sentMarks = ''; others.clear(); shaOf.clear(); odd.clear(); waitUntil = failed = 0 }
/** What is here stays here. What the others said is remembered, so that joining again counts nothing twice. */
export function leave() { delete S.token; delete S.last; keep(); forget(); Object.assign(state, { on: false, problem: null, devices: [], last: 0 }); draw() }
export const theCode = () => wrapped + to64(utf.encode(JSON.stringify({ r: S.repo, t: S.token, k: S.key, ...(S.base && { u: S.base }) }))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const problem = k => k === 'key' ? tr('The GitHub key no longer works. Make a new one in Murmur on your Mac, then paste the new code here.') : k === 'gone' ? tr('The GitHub key can’t open the shared place. Check that it was made for that repository.') : k === 'write' ? tr('The GitHub key may only read. It also needs permission to write contents.') : k === 'offline' ? tr('No connection now. Murmur catches up by itself.') : tr('GitHub isn’t answering properly. Murmur tries again by itself.')

export function startSync() {
  for (const b of app.books) base.set(b.id, b.progress?.at ?? 0)
  touched.now = kind => { if (!S.token) return; if (kind === 'book') { odd.clear(); begins.clear() } if (kind === 'place' && player.playing) return; if (!timer || kind !== 'place') soon(kind === 'place' ? 2500 : 1200) }
  document.addEventListener('visibilitychange', () => { if (!S.token) return; if (document.hidden) { if (going) again = true; else if (!state.problem) (async () => { try { await look(); await tell(true); keep() } catch { } })() } else { waitUntil = 0; sync() } })
  addEventListener('online', () => { waitUntil = 0; sync() }); setInterval(() => { if (!document.hidden || player.playing && Date.now() - state.last > 55_000) sync() }, 12_000); sync()
}
