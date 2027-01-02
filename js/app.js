// Everything the screens share: the library, what is open, and what can be done with it.
import * as db from './db.js'
import * as narrator from './narrator.js'
import { player, artwork, tellPhone, audio } from './player.js'
import { silence } from './sound.js'
import { split, estimate, genres, accent, ambient, fallback, css, dice, pick, shuffle, findLine, goodLine, today, streaks, hash } from './core.js'
import { readEpub, BookError, booksIn } from './epub.js'
import { tr, language, written, capital } from './words.js'

const standard = { sort: 'Recent', filters: [], lists: [], genres: [], appTheme: 'Auto', theme: 'Light', textSize: 2, highlight: 'Both', typeface: 'Literata', spacing: 'Normal#lines', skipBack: 15, skipForward: 30, progressInBook: false, playerBack: 'Black', lockCover: 'Colour', sleepAtChapterEnd: false, lastBook: 0, depth: 0, warmth: 0, pauses: 'NORMAL', recapped: 0, language: 'ENGLISH', daily: null, recent: [], here: false }
let own = {}; try { own = JSON.parse(localStorage.prefs ?? '{}') } catch { }
const kept = { ...standard, ...own }
/** The settings, kept as they change. */
export const prefs = new Proxy(kept, { set(o, k, v) { const was = o[k]; o[k] = v; localStorage.prefs = JSON.stringify(o); settle(k, was, v); draw(); return true } })
const systemDark = matchMedia('(prefers-color-scheme: dark)')
export const isDark = () => prefs.appTheme === 'On' || prefs.appTheme === 'Auto' && systemDark.matches

export const app = { books: null, marks: [], days: [], lists: [], passages: [], over: false, day: today(), downloads: [], importing: false, message: null, toast: null, /** Set where Murmur can renew itself: how far that is, and the act. */ update: null, recap: null, sample: 'off', way: { tab: 0, shelf: [], stage: null, /** The player lies over the reading page. */ page: false, passage: null, sheet: null, menu: null, ask: null } }
export const way = app.way
/** While something moves, the clock's own redraws wait, so that nothing gets in its way. */
let calm = 0; export const moving = ms => calm = performance.now() + ms
let drawing = false, drawer = () => { }; export const draws = f => drawer = f
export function draw() { if (drawing) return; drawing = true; const go = () => { drawing = false; drawer() }; document.hidden ? setTimeout(go, 200) : requestAnimationFrame(go) }
export const book = id => app.books?.find(b => b.id === id), progress = b => b.progress ?? {}
export const say = (text, action, act, long = 5000) => { const m = app.message = { text, action, act }; draw(); setTimeout(() => { if (app.message === m) { app.message = null; draw() } }, action ? long : 3500) }
/** Called whenever something changes that other devices should know: a mark, a place, a day or a book. */
export const touched = { now() { } }
export const toast = t => { app.toast = t; draw(); setTimeout(() => { if (app.toast === t) { app.toast = null; draw() } }, 1800) }
const trouble = e => { console.warn(e); return e instanceof BookError || e instanceof narrator.Trouble ? tr(e.message) : e?.name === 'QuotaExceededError' ? tr('There isn’t enough space left on this device.') : null }

// ---- Books and their parts
const near = new Map()
/** How much of a book is narrated. Counted again whenever it is opened, since Murmur may have been closed before the last count was saved. */
function tally(b, times) { const n = times.done.reduce((a, x) => a + x, 0), ms = times.ms.reduce((a, x) => a + x, 0); if (!b || b.done === n && b.duration === ms) return; b.done = n; b.duration = ms; store(b); draw() }
/** A book's text and what is known of its narration. The few used last stay at hand. */
export async function stuff(id) {
  let s = near.get(id); if (!s) { s = (async () => { const [chunks, times] = await db.on(['texts', 'times'], 'readonly', (a, b) => Promise.all([db.ask(a.get(id)), db.ask(b.get(id))])); if (!chunks || !times) return null; tally(book(id), times); return { chunks, times } })(); if (near.size > 4) for (const k of near.keys()) if (k !== player.book?.id && k !== app.downloads[0]) { near.delete(k); break } }
  near.delete(id); near.set(id, s); return s
}
narrator.host.get = async id => book(id) ? { ...await stuff(id) } : null
const later = new Map()
export const store = (b, soon) => { clearTimeout(later.get(b.id)); const go = () => { later.delete(b.id); if (book(b.id) === b || b.removed) return db.put('books', b) }; return soon ? go() : void later.set(b.id, setTimeout(go, 1500)) }
narrator.host.rendered = (id, i, words) => {
  player.rendered(id, i, words); stuff(id).then(s => { if (s) tally(book(id), s.times) })
}

const pictures = new Map()
/** The address of a book's picture: small, big or light. Empty until it has been read. */
export function picture(b, kind) {
  const k = `${b.id}/${b.look}/${kind}`; if (pictures.has(k)) return pictures.get(k); pictures.set(k, '')
  db.get('covers', b.id).then(c => { if (!c) return; for (const x of ['small', 'big', 'light']) { const y = `${b.id}/${b.look}/${x}`; if (!pictures.get(y) && (x === kind || x !== 'big')) pictures.set(y, URL.createObjectURL(new Blob([c[x]], { type: 'image/jpeg' }))) } draw() }); return ''
}
/** The picture for the phone's lock screen. The phone blurs it to fill everything behind, which no app can change, and sets what is clear in it on white; so it is the cover alone, or the cover in greys on black, which leaves the phone no colour to spread, or nothing, and the wallpaper shows. The last is kept, as chapters change with the screen off. */
let framed = {}
artwork.of = async b => {
  const how = prefs.lockCover, k = `${b.id}/${b.look}/${how}`; if (how === 'None') return null; if (framed.k === k) return framed.art
  const bytes = await db.get('covers', b.id); if (!bytes) return null; const url = URL.createObjectURL(new Blob([bytes.big], { type: 'image/jpeg' }))
  try {
    const img = new Image(); await new Promise((yes, no) => { img.onload = yes; img.onerror = no; img.src = url }); const grey = how === 'Grey', n = 1000, f = n * (grey ? .9 : 1) / Math.max(img.width, img.height), w = Math.round(img.width * f), t = Math.round(img.height * f), [c, x] = grey ? canvas(n, n) : canvas(w, t); x.imageSmoothingQuality = 'high'
    if (grey) { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.beginPath(); x.roundRect((n - w) / 2, (n - t) / 2, w, t, 20); x.clip() } x.drawImage(img, (c.width - w) / 2, (c.height - t) / 2, w, t); if (grey) { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, n, n) }
    framed = { k, art: c.toDataURL('image/jpeg', .92) }; return framed.art
  } catch { return null } finally { URL.revokeObjectURL(url) }
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] }, jpeg = (c, q = .88) => new Promise(yes => c.toBlob(yes, 'image/jpeg', q))
/** Shrinks in halves, so that small sizes stay clean. */
function shrink(img, w, h) { let from = img, fw = img.width, fh = img.height; while (fw > w * 2 && fh > h * 2) { const [c, x] = canvas(Math.ceil(fw / 2), Math.ceil(fh / 2)); x.drawImage(from, 0, 0, c.width, c.height); from = c; fw = c.width; fh = c.height } const [c, x] = canvas(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h); return c }
const pixels = (img, n) => { const d = shrink(img, n, n).getContext('2d').getImageData(0, 0, n, n).data; return Array.from({ length: n * n }, (_, i) => d[i * 4] << 16 | d[i * 4 + 1] << 8 | d[i * 4 + 2]) }
/** A cover in the sizes the app needs, its colour, and that colour as light. */
async function dress(b, bytes) {
  let img = null; if (bytes) { const url = URL.createObjectURL(new Blob([bytes])); try { img = new Image(); img.src = url; await img.decode(); if (!img.width) img = null } catch { img = null } URL.revokeObjectURL(url) }
  if (bytes && !img && b.look) return null
  b.color = img ? accent(pixels(img, 64), b.title) : fallback(b.title); b.printed = !img; const big = img ?? printed(b, 1000), small = img ?? printed(b, 300); b.ratio = Math.min(1.6, Math.max(.5, big.width / big.height))
  const size = (i, m) => { const k = Math.min(1, m / Math.max(i.width, i.height)); return shrink(i, Math.max(1, Math.round(i.width * k)), Math.max(1, Math.round(i.height * k))) }
  const n = 56, c = b.color, px = img ? pixels(img, n) : Array.from({ length: n * n }, (_, i) => { const a = .22 * (1 - (i % n) / n) * (1 - Math.floor(i / n) / n), m = s => Math.round((c >> s & 255) * (1 - a) + 255 * a); return m(16) << 16 | m(8) << 8 | m(0) }), l = ambient(px, n, c), [lc, lx] = canvas(l.size, l.size); lx.putImageData(new ImageData(l.data, l.size, l.size), 0, 0)
  let r = 0, g = 0, u = 0; for (let i = 0; i < l.size; i++) { r += l.data[i * 4]; g += l.data[i * 4 + 1]; u += l.data[i * 4 + 2] } b.top = css(Math.round(r / l.size) << 16 | Math.round(g / l.size) << 8 | Math.round(u / l.size)); b.look = (b.look ?? 0) + 1
  // Kept as plain bytes: not every browser stores files in its database.
  const bytesOf = async (c, q) => (await jpeg(c, q)).arrayBuffer(); return { big: await bytesOf(size(big, 1000)), small: await bytesOf(size(small, 330)), light: await bytesOf(lc, .95) }
}
/** Books without a cover get one that looks printed. */
function printed(b, tall) {
  const w = Math.round(tall * 2 / 3), [c, x] = canvas(w, tall), g = x.createLinearGradient(0, 0, w, tall); x.fillStyle = css(b.color); x.fillRect(0, 0, w, tall); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(.5, 'transparent'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fillRect(0, 0, w, tall); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, w * .045, tall); x.fillStyle = '#fff'; x.textBaseline = 'top'
  if (tall < 500) { x.font = `600 ${tall * .36}px Literata`; x.fillText(initial(b.title), w * .16, tall * .1); return c }
  const lay = (t, font, y, lh, most) => { x.font = font; let l = '', n = 0; const ls = []; for (const word of t.split(' ')) { if (l && x.measureText(l + ' ' + word).width > w * .82) { ls.push(l); l = word } else l = l ? l + ' ' + word : word } ls.push(l); const use = ls.slice(0, most); if (ls.length > most) use[most - 1] += '…'; if (y < 0) y = tall + y - use.length * lh; for (const s of use) x.fillText(s, w * .11, y + n++ * lh) }
  lay(b.title, `600 ${tall * .095}px Literata`, tall * .07, tall * .115, 5); x.globalAlpha = .85; lay(b.author, `400 ${tall * .045}px Onest`, -tall * .06, tall * .06, 2); return c
}
export const sortTitle = t => t.replace(/^(the|a|an|le|la|les|el|los|las|il|der|die|das)\s+(?=\S)/i, ''), initial = t => sortTitle(t).match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? ''

async function add(file) {
  const e = await readEpub(await file.arrayBuffer()), lang = e.language?.length >= 2 ? e.language : navigator.language || 'en', chunks = [], chapters = []
  for (const c of e.chapters) { const first = chunks.length; for (const b of c.blocks) for (const p of split(b.t, lang)) chunks.push({ ...p, h: b.h }); if (chunks.length > first) chapters.push({ idx: chapters.length, title: c.title, first, last: chunks.length - 1 }) }
  if (!chunks.length) throw new BookError('No readable text was found in this EPUB. It may contain only images.')
  const had = app.books.find(b => b.title === e.title && b.author === e.author && b.count === chunks.length)
  if (had) { const same = e.cover && hash(String(e.cover.length) + e.cover.slice(0, 4000)); if (!e.cover || had.sum === same) return [e.title, 'known']; had.sum = same; await wear(had, e.cover); return [e.title, 'cover'] }
  const b = { title: e.title, author: e.author, language: lang, series: e.series, seriesIndex: e.seriesIndex, chapters, count: chunks.length, genres: genres(e.subjects, e.title), added: Date.now(), duration: 0, done: 0, sum: e.cover && hash(String(e.cover.length) + e.cover.slice(0, 4000)) }, covers = await dress(b, e.cover), ms = Int32Array.from(chunks, c => estimate(c.t)); b.duration = ms.reduce((a, x) => a + x, 0)
  await db.on(['books', 'texts', 'times', 'covers'], 'readwrite', async (o, t, m, c) => { b.id = await db.ask(o.add(b)); t.put(chunks, b.id); m.put({ v: Math.random(), ms, done: new Uint8Array(chunks.length) }, b.id); return db.ask(c.put(covers, b.id)) })
  app.books.push(b); fresh(); return [b.title, 'new']
}
async function wear(b, bytes) { const c = await dress(b, bytes); if (!c) return false; await db.put('covers', c, b.id); store(b, true); if (player.isOpen(b.id)) tellPhone(); draw(); return true }
const fresh = () => { app.passages = []; app.over = false; touched.now('book') }
export async function addFiles(files) {
  if (!files.length || app.importing) return; app.importing = true; draw(); let added = 0, had = 0, covers = 0, last = ''; const problems = []
  await Promise.all([document.fonts.load('600 40px Literata'), document.fonts.load('400 20px Onest')]).catch(() => { })
  const each = []; for (const f of files) try { each.push(...await booksIn(f) ?? [f]) } catch { each.push(f) }
  for (const f of each) try { const [t, what] = await add(f); if (what === 'known') had++; else { last = t; what === 'new' ? added++ : covers++ } draw() } catch (e) { const m = trouble(e) ?? tr('One file couldn’t be opened.'); if (!problems.includes(m)) problems.push(m) }
  app.importing = false; const already = had === 1 ? tr('1 was already in your library') : tr('{0} were already in your library', had), said = []
  if (added) said.push((added === 1 ? tr('Added “{0}”', last) : tr('Added {0} books', added)) + (had ? `. ${already}.` : '')); else if (covers) said.push(covers === 1 ? tr('New cover for “{0}”', last) : tr('{0} new covers', covers)); else if (had) said.push(each.length === 1 ? tr('That book is already in your library') : tr('No new books. {0}.', already))
  say([...said, ...problems].join(' ')); if (added) { navigator.storage?.persist?.().catch(() => { }); narrator.getVoice().then(narrator.warm, e => say(e.message)) }
}
const chooser = (accept, many, f) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = many; i.style.display = 'none'; i.onchange = () => { f([...i.files]); i.remove() }; i.oncancel = () => i.remove(); document.body.append(i); i.click() }
export const choose = () => chooser('.epub,application/epub+zip,.zip,application/zip', true, addFiles)
export const changeCover = b => chooser('image/*', false, async ([f]) => { if (!f || !await wear(b, new Uint8Array(await f.arrayBuffer()))) say(tr('That picture couldn’t be opened.')) })

export function setFinished(b, on) {
  const open = player.isOpen(b.id); if (open) player.close(false); b.progress = { ...progress(b), finished: on, started: true, at: Date.now(), ...(on ? {} : { chunk: 0, offset: 0, position: 0 }) }; store(b, true); if (open && !on) load(b.id); draw(); touched.now('mark')
}
export async function clearAudio(id) {
  narrator.stop(id); const b = book(id), s = await stuff(id); if (!b || !s) return; const times = { v: Math.random(), ms: Int32Array.from(s.chunks, c => estimate(c.t)), done: new Uint8Array(s.chunks.length) }
  await db.on(['audio', 'times'], 'readwrite', (a, t) => { a.delete(db.range(id)); return db.ask(t.put(times, id)) }); s.times = times; b.done = 0; b.duration = times.ms.reduce((a, x) => a + x, 0); store(b); if (player.isOpen(id)) player.reload(b, s); draw()
}
export const setLanguage = (b, l) => { cancelDownload(b.id); b.language = l; store(b, true); clearAudio(b.id) }
export function remove(b) {
  if (player.isOpen(b.id)) player.close(); cancelDownload(b.id); narrator.stop(b.id); const at = app.books.indexOf(b); b.removed = true; app.books.splice(at, 1); store(b, true); way.shelf = way.shelf.filter(p => p.book !== b.id); fresh(); draw(); let gone = setTimeout(() => purge(b.id), 6000)
  say(tr('Removed “{0}”', b.title), tr('Undo'), () => { clearTimeout(gone); delete b.removed; app.books.push(b); store(b, true); fresh() })
}
const purge = id => { near.delete(id); return db.on(['books', 'texts', 'times', 'covers', 'audio', 'marks'], 'readwrite', async (b, t, m, c, a, k) => { for (const s of [b, t, m, c]) s.delete(id); a.delete(db.range(id)); for (const x of await db.ask(k.getAll())) if (x.book === id) k.delete(x.id); app.marks = app.marks.filter(x => x.book !== id) }) }

// ---- Whole books ahead of time
let downloading = false
export async function download(id) {
  if (app.downloads.includes(id)) return; app.downloads.push(id); say(tr('Preparing the narration. Keep Murmur open for it to go on.')); if (downloading) return; downloading = true; let lock; try { lock = await navigator.wakeLock?.request('screen') } catch { }
  while (app.downloads.length) { const id = app.downloads[0], s = await stuff(id); try { for (let i = 0; s && i < s.chunks.length && app.downloads.includes(id); i++) if (!s.times.done[i]) await narrator.download(id, i) } catch (e) { if (app.downloads.includes(id)) say(trouble(e) ?? tr('The voice could not read this passage.')) } cancelDownload(id) }
  downloading = false; lock?.release()
}
export function cancelDownload(id) { app.downloads = app.downloads.filter(x => x !== id); draw() }

// ---- Marks: { id, book, chunk, kind: mark, quote or place, start, end, text, note, at, offset }
export const mark = async m => { m = { note: '', at: Date.now(), ...m }; const { id, ...rest } = m; m.id = await db.put('marks', id ? m : rest); app.marks.push(m); draw(); touched.now('mark'); return m }
export const setNote = (m, note) => { if (m.note === note) return; m.note = note; m.noteAt = Math.max(Date.now(), (m.noteAt ?? 0) + 1); db.put('marks', m); draw(); touched.now('mark') }
export function unmark(m) { app.marks = app.marks.filter(x => x !== m); db.del('marks', m.id); touched.now('mark'); say(tr(m.kind === 'place' ? 'Bookmark removed' : m.kind === 'quote' ? 'Quote removed' : 'Highlight removed'), tr('Undo'), () => mark(m)) }
export function bookmark() { const [i, ms] = player.live(), c = player.chunks[i], w = player.wordsOf(i); let at = 0; for (let k = 0; k < w.length; k += 4) if (w[k + 2] <= ms) at = w[k]; const s = c.s.findLast(s => s[0] <= at) ?? c.s[0]; mark({ kind: 'place', book: player.book.id, chunk: i, offset: ms, text: c.t.slice(...s).slice(0, 140) }); toast(tr('Bookmark saved')) }

export const toggleList = (l, id) => { l.books = l.books.includes(id) ? l.books.filter(x => x !== id) : [...l.books, id]; db.put('lists', l); draw() }
export async function addList(name, id) { const had = app.lists.find(l => l.name.toLowerCase() === name.toLowerCase()); if (had) { if (!had.books.includes(id)) toggleList(had, id); return } const l = { name, books: [id] }; l.id = await db.put('lists', l); app.lists.push(l); draw() }

// ---- Going somewhere
const clear = () => { way.sheet = way.menu = way.ask = null }
/** Opens the player over what is there, and puts it down again to show that. */
export const raise = () => { way.page = way.stage === 'reading'; way.stage = 'player' }, lower = () => { way.stage = way.stage === 'player' && way.page ? 'reading' : null; way.page = false }
export async function load(id, play = false) { const b = book(id), s = await stuff(id); if (!b || !s) return false; if (!player.isOpen(id)) kept.lastBook = id, localStorage.prefs = JSON.stringify(kept); player.open(b, s, play); return true }
/** The sound has to start inside the tap itself, so a book that isn't at hand yet still opens the player at once. */
async function show(id, stage, f) { clear(); app.recap = null; if (player.isOpen(id)) { f(); way.passage = null; way.page = false; way.stage = stage; return draw() } unlock(); if (await load(id)) { f(); way.passage = null; way.page = false; way.stage = stage; draw() } }
const unlock = () => { if (audio.paused) { audio.src = silence; audio.play().catch(() => { }) } }
export const play = id => show(id, 'player', () => player.play()), read = id => show(id, 'reading', () => player.play())
/** Reads on from any line of any book, with its text in view. */
export const listen = (id, chunk, char) => show(id, 'reading', () => player.playFrom(chunk, char))
export const jump = (id, chunk, ms = 0, stage = 'player') => show(id, stage, () => { player.jump(chunk, ms); player.play() })
export const replay = id => show(id, 'player', () => { player.skip(-60_000); player.play() })
export function details(id) { clear(); way.stage = way.passage = null; way.page = false; way.tab = 0; if (way.shelf.at(-1)?.book !== id) way.shelf.push({ book: id }); draw() }
export function stop() { const was = player.playing, id = player.close(); way.stage = null; way.page = false; if (id) say(tr('Playback stopped'), tr('Undo'), () => load(id, was)) }

// ---- Discover: one author after another for as long as the reader scrolls, new every day
let feed = null, finding = false
const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, key = p => `${p.book}/${p.chunk}/${p.start}/${p.end}`
function returning(r) { const now = Date.now(), ripe = app.marks.filter(m => m.kind !== 'place' && book(m.book) && now - m.at > 14 * 86_400_000 && m.text.length >= 25 && m.text.length <= 260 && m.text.split(' ').length > 3); if (!ripe.length || r() > .16) return null; const m = pick(ripe, r); return { book: m.book, chunk: m.chunk, start: m.start, end: m.end, text: m.text, saved: m.at } }
async function daily(day) {
  if (prefs.daily?.day === day && book(prefs.daily.book)) return prefs.daily; const r = dice(day), by = Object.groupBy ? Object.groupBy(app.books, b => b.author) : app.books.reduce((o, b) => ((o[b.author] ??= []).push(b), o), {}); let got = returning(r), best = null
  if (!got) for (const a of shuffle(Object.keys(by).sort(), r).sort((a, b) => (prefs.recent.indexOf(b) + 1 || 99) - (prefs.recent.indexOf(a) + 1 || 99)).slice(0, 12)) { const b = pick(by[a], r), s = await stuff(b.id), f = s && findLine(b, s.chunks, r, 600); if (!f) continue; if (f.score > (best?.score ?? -Infinity)) best = { ...f, book: b.id }; if (f.score >= goodLine(b.language)) break }
  got ??= best; if (!got) return null; got.day = day; prefs.recent = [book(got.book).author, ...prefs.recent.filter(a => a !== book(got.book).author)].slice(0, 30); prefs.daily = got; return got
}
export async function morePassages() {
  const day = stamp(); if (feed?.day !== day) app.passages = [], app.over = false; if (finding || app.over || !app.books?.length) return; finding = true
  try {
    if (!app.passages.length) { feed = { day, r: dice(day + 'feed'), turn: [] }; const d = await daily(day); if (d) app.passages = [d]; draw() }
    const { r } = feed, authors = [...new Set(app.books.map(b => b.author))].sort(); let got = 0, misses = 0
    while (got < 6 && misses < authors.length * 3) {
      if (!feed.turn.length) feed.turn = shuffle(authors, r); const a = feed.turn.shift(), of = app.books.filter(b => b.author === a), add = p => { app.passages.push(p); got++; misses = 0 }, back = returning(r); if (back && !app.passages.some(p => key(p) === key(back))) add(back)
      const b = of.length && pick(of, r), s = b && await stuff(b.id), f = s && findLine(b, s.chunks, r, 300); if (f && f.score >= goodLine(b.language) && !app.passages.some(p => p.book === b.id && Math.abs(p.chunk - f.chunk) < 2)) add({ ...f, book: b.id }); else misses++
      await new Promise(y => setTimeout(y))
    } if (got < 6) app.over = true
  } finally { finding = false; draw() }
}

// ---- Listening
export const myStreaks = () => streaks(app.days, app.day, (new Intl.Locale(navigator.language).getWeekInfo?.() ?? new Intl.Locale(navigator.language).weekInfo)?.firstDay ?? 1)
function dayOf(date) { let d = app.days.find(d => d.date === date); if (!d) app.days.push(d = { date, ms: 0, books: {} }); return d }
player.listened = (date, ms, id) => { const d = dayOf(date); d.ms += ms; d.books[id] = (d.books[id] ?? 0) + ms; db.put('days', d) }
player.saving = (b, p) => { b.progress = p; store(b, p.at !== player._at); player._at = p.at; touched.now('place') }
player.prefs = prefs; player.changed = tick => { if (player.playing) app.recap = null; if (!tick || performance.now() > calm) draw() }
function appeared() {
  app.day = today(); db.put('days', dayOf(app.day)); narrator.warm(); if (app.recap || player.playing) return draw()
  const b = app.books.filter(b => b.progress?.started).sort((a, b) => b.progress.at - a.progress.at)[0], p = b?.progress; if (!p || p.finished || p.position < 60_000 || p.at === prefs.recapped || Date.now() - p.at < 6 * 3_600_000) return draw()
  stuff(b.id).then(s => { const t = s && recapped(s.chunks, p.chunk, p.offset, s.times.ms[p.chunk]); if (t) app.recap = { book: b.id, at: p.at, text: t }; draw() })
}
/** The last sentences up to the one being spoken, a few lines' worth. */
export function recapped(chunks, i, ms, long) {
  const here = chunks[i]; if (!here) return ''; const at = here.t.length * ms / Math.max(1, long), all = [...chunks.slice(Math.max(0, i - 3), i).filter(c => !c.h).flatMap(c => c.s.map(s => c.t.slice(...s))), ...here.s.filter(s => s[0] <= at).map(s => here.t.slice(...s))], out = []; let n = 0
  for (const s of all.reverse()) { if (n > 180 || out.length && n + s.length > 460) break; out.unshift(s.trim()); n += s.length } const t = out.join(' '); return t.length > 480 ? '…' + t.slice(-460).replace(/^\S*\s/, '') : t
}
export const ago = at => { const d = new Date(at), days = today() - today(d), t = written(d, { hour: '2-digit', minute: '2-digit', hour12: false }); return days <= 0 ? tr('Today, {0}', t) : days === 1 ? tr('Yesterday, {0}', t) : days < 7 ? capital(written(d, { weekday: 'long' })) + ', ' + t : written(d, { day: 'numeric', month: 'long', ...(days < 300 ? {} : { year: 'numeric' }) }) }

// ---- Settings that change more than how things look
let repace
function settle(k, was, v) {
  if (k === 'language') { language.now = v; document.documentElement.lang = v === 'ROMANIAN' ? 'ro' : 'en' }
  if (k === 'pauses' || k === 'depth' || k === 'warmth') {
    narrator.settings[k] = v; clearTimeout(repace)
    // These are part of the sound, so passages prepared ahead are made again. Whole downloads are left as they are.
    if (was !== v) repace = setTimeout(async () => { for (const b of app.books ?? []) if (b.done && b.done < b.count && !app.downloads.includes(b.id)) await clearAudio(b.id) }, 1200)
  }
}
for (const k of ['language', 'pauses', 'depth', 'warmth']) settle(k, kept[k], kept[k])

export async function begin() {
  const [books, marks, days, lists] = await Promise.all(['books', 'marks', 'days', 'lists'].map(s => db.all(s))); Object.assign(app, { marks, days, lists, books: books.filter(b => !b.removed) }); for (const b of books) if (b.removed) purge(b.id)
  narrator.voice.tell = draw; await narrator.checkVoice(); if (prefs.lastBook && book(prefs.lastBook)) { await load(prefs.lastBook); app.restored = prefs.lastBook } appeared(); if (narrator.voice.state === 'none' && app.books.length) narrator.getVoice().catch(() => { })
  systemDark.addEventListener('change', draw); speechSynthesis?.addEventListener?.('voiceschanged', draw)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { player.save(); for (const [id, t] of later) { clearTimeout(t); const b = book(id); if (b) db.put('books', b) } later.clear() } else appeared() }); addEventListener('pagehide', () => player.save())
}
export { player, narrator }
