// The only owner of playback. Every screen and the lock screen read it, so they cannot disagree.
import * as db from './db.js'
import * as narrator from './narrator.js'
import { Trouble, english } from './narrator.js'
import { join, silence } from './sound.js'
import { rewind, today, words as wordsIn } from './core.js'
import { tr } from './words.js'

const el = document.createElement('audio'); el.preload = 'auto'; el.preservesPitch = true; el.setAttribute('playsinline', '')
document.addEventListener('DOMContentLoaded', () => document.body.append(el))
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), failed = () => new Trouble(tr('This part couldn’t be played. Try again.'))
/** The sound that is on: passages first to last of a book in one file. */
let piece = null, spare = null, quiet = false, switching = false, turn = 0, clock, pausedAt = 0, touchedAt = 0, heard = 0, sinceJump = 0, lastTick = 0, saved = 0, speech = null

export const player = {
  book: null, chunks: [], times: null, starts: [0], chunk: 0, offset: 0, playing: false, preparing: false, speed: 1, finished: false, sleep: null, error: null, left: null, words: new Map(),
  /** Told when something a screen shows has changed, and when time for the streak has been listened. */
  changed: () => { }, listened: () => { }, saving: () => { }, prefs: null,

  get duration() { return this.starts.at(-1) }, get position() { return this.chunks.length ? this.starts[this.chunk] + Math.min(this.offset, this.length(this.chunk)) : 0 },
  length(i) { return this.starts[i + 1] - this.starts[i] },
  get chapter() { return this.book?.chapters.find(c => this.chunk <= c.last) }, start(c) { return this.starts[c.first] }, long(c) { return this.starts[c.last + 1] - this.starts[c.first] },
  isOpen(id) { return this.book?.id === id }, locate(ms) { ms = clamp(ms, 0, Math.max(0, this.duration - 1)); let lo = 0, hi = this.chunks.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (this.starts[m] <= ms) lo = m; else hi = m - 1 } return [lo, ms - this.starts[lo]] },
  get own() { return !!this.book && english(this.book.language) },
  /** Exact place for the highlight, read straight from the sound. */
  live() { return this.playing && place() || [this.chunk, this.offset] },
  /** [from, to, startMs, endMs, …] of a passage; worked out from its letters where there is no narration to go by. */
  wordsOf(i) { const w = this.words.get(i); if (w) return w; const c = this.chunks[i], d = this.length(i) / c.t.length, e = wordsIn(c.t).flatMap(([a, b]) => [a, b, Math.floor(a * d), Math.floor(b * d)]); return this.times.done[i] ? (this.learn(i), e) : e },
  learn(i) { const id = this.book.id; db.get('audio', [id, i]).then(a => { if (a && this.isOpen(id)) { keep(i, a.words); this.changed() } }) },

  timeline() { const s = new Array(this.chunks.length + 1); s[0] = 0; for (let i = 0; i < this.chunks.length; i++) s[i + 1] = s[i] + this.times.ms[i]; this.starts = s },
  rendered(book, i, w) { if (this.isOpen(book)) { keep(i, w); this.timeline() } },
  /** Narrates what comes next, after [first]: text the reader can see and might tap. */
  lookAhead(first = []) {
    if (!this.own) return; const want = first.filter(i => !this.times.done[i]); let ms = 0; for (let i = this.chunk; i < this.chunks.length && ms < 480_000 * this.speed; i++) { if (!this.times.done[i] && !want.includes(i)) want.push(i); ms += this.length(i) }
    narrator.lookAhead(this.book.id, want)
  },

  /** Brings a book in. [stuff] is what narrator.host gives for it. */
  open(book, stuff, play) {
    if (this.isOpen(book.id)) { if (play) this.play(); return } this.pause(); this.save(); this.left = null; turn++
    const p = book.progress ?? {}, restart = p.finished && play; pausedAt = p.started && !restart ? p.at : 0; touchedAt = Date.now()
    Object.assign(this, { book, chunks: stuff.chunks, times: stuff.times, words: new Map(), speed: p.speed ?? 1, finished: !!p.finished && !play, error: null, sleep: this.prefs.sleepAtChapterEnd ? 'chapter' : null }); this.timeline()
    this.chunk = restart ? 0 : clamp(p.chunk ?? 0, 0, this.chunks.length - 1); this.offset = restart ? 0 : p.offset ?? 0; drop(); if (this.times.done[this.chunk]) this.learn(this.chunk)
    if (play) this.play(); else { if (!p.finished) this.lookAhead(); this.changed() }
  },
  play() {
    if (!this.book || this.playing) return
    if (this.finished) { this.finished = false; this.chunk = this.offset = pausedAt = 0 }
    if (pausedAt) [this.chunk, this.offset] = this.locate(Math.max(this.position - rewind(Date.now() - pausedAt), this.start(this.chapter)))
    pausedAt = 0; this.playing = true; this.error = null; lastTick = Date.now(); begin(); clearInterval(clock); clock = setInterval(tick, 250); this.changed()
  },
  pause() { if (!this.playing) return; publish(); this.playing = this.preparing = false; turn++; clearInterval(clock); hush(); pausedAt = Date.now(); this.save(); count(); this.changed() },
  toggle() { this.playing ? this.pause() : this.play() },
  seek(to, ms) {
    if (!this.chunks[to]) return; turn++; pausedAt = 0; touchedAt = Date.now(); this.chunk = to; this.offset = ms; this.finished = false
    if (this.playing) begin(); else { this.preparing = false; if (this.times.done[to] && !this.words.has(to)) this.learn(to); this.lookAhead(); this.save(); this.changed() }
  },
  jumped(to) { sinceJump = 0; if (this.left) return; this.left = this.finished || this.position < 10_000 || Math.abs(to - this.position) < 5000 ? null : { chunk: this.chunk, offset: this.offset, position: this.position } },
  /** Goes to a place the listener chose, and remembers the way back. */
  jump(to, ms = 0) { this.jumped(this.starts[to] + ms); this.seek(to, ms) }, jumpTo(ms) { this.jump(...this.locate(ms)) },
  goBack() { const l = this.left; this.left = null; if (l) this.seek(l.chunk, l.offset) },
  skip(ms) { if (this.book) { publish(); this.seek(...this.locate(this.position + ms)) } },
  nextChapter() { const c = this.chapter, n = this.book?.chapters[c.idx + 1]; if (n) this.jump(n.first) },
  previousChapter() { const c = this.chapter; if (c) this.jump(this.book.chapters[this.position - this.start(c) > 3000 || !c.idx ? c.idx : c.idx - 1].first) },
  /** Plays from the first word of the sentence at [char]. The passage is narrated first if it hasn't been yet. */
  async playFrom(to, char) {
    const c = this.chunks[to]; if (!c) return; this.jumped(this.starts[to] + this.length(to) * char / c.t.length); const from = c.s.findLast(s => s[0] <= char)?.[0] ?? 0
    const go = () => { const w = this.wordsOf(to); let ms = 0; for (let k = 0; k < w.length; k += 4) if (w[k + 1] > from) { ms = w[k + 2]; break } this.seek(to, from ? ms : 0); this.play() }
    if (!from || !this.own || this.words.has(to)) return go()
    // The sound has to start with the tap, even while the passage is still being narrated.
    this.pause(); const id = this.book.id, my = ++turn; this.chunk = to; this.offset = 0; this.preparing = true; this.playing = true; lull(); this.changed()
    try { await narrator.now(id, to); if (!this.words.has(to)) keep(to, (await db.get('audio', [id, to])).words); if (my === turn) { this.playing = false; go() } } catch (e) { if (my === turn) fail(e) }
  },
  setSpeed(v) { if (aim && this.playing && place()) aim = { ...aim, at: el.currentTime, since: Date.now() }; this.speed = clamp(Math.round(v * 100) / 100, .5, 3); if (!quiet) el.playbackRate = this.speed; if (speech) begin(); this.save(); tellPhone(); this.changed() },
  setSleep(s) { el.volume = 1; this.sleep = s; this.prefs.sleepAtChapterEnd = s === 'chapter'; this.changed() },
  save() { if (this.book) { saved = Date.now(); this.saving(this.book, { chunk: this.chunk, offset: Math.round(this.offset), position: Math.round(this.position), speed: this.speed, finished: this.finished, started: true, at: this.playing ? Date.now() : pausedAt || touchedAt }) } },
  /** Keeps the open book in step after its narration was cleared. */
  reload(book, stuff) { const was = this.playing; this.pause(); this.book = null; this.open(book, stuff, was) },
  /** Puts the book away. */
  close(saving = true) { const b = this.book; if (!b) return; this.pause(); if (saving) this.save(); turn++; drop(); Object.assign(this, { book: null, chunks: [], times: null, starts: [0], chunk: 0, offset: 0, finished: false, preparing: false, sleep: null, left: null, error: null, words: new Map() }); tellPhone(); this.changed(); return b.id }
}
const P = player
function keep(i, w) { P.words.set(i, w); if (P.words.size > 400) P.words.delete(P.words.keys().next().value) }
function drop() { for (const p of [piece, spare]) if (p) URL.revokeObjectURL(p.url); piece = spare = null }

// ---- The sound itself
let starting = 0, aim = null
const over = () => el.ended && !el.seeking && el.currentTime > el.duration - .3
function start(url, at, loop) { switching = true; quiet = loop; el.loop = loop; const same = el.src === url; if (!same) el.src = url; el.preservesPitch = true; el.defaultPlaybackRate = el.playbackRate = loop ? 1 : P.speed; const go = () => { if (at || same) try { el.currentTime = at } catch { } }, mine = ++starting; aim = loop ? null : { at, url, since: Date.now(), again: 0 }; go(); return el.play().then(() => { if (mine !== starting) return; if ((at || same) && Math.abs(el.currentTime - at) > 1.5) go(); switching = false; if (over()) ended() }, e => { if (mine === starting) switching = false; throw e }) }
/** Nothing, but playing: the phone would otherwise stop Murmur when the screen is off, or ask for another tap. */
const lull = () => { if (!quiet || el.paused) start(silence, 0, true).catch(() => { }) }
function hush() { starting++; if (speech) { speech = null; speechSynthesis.cancel() } switching = true; el.pause(); switching = false }
function place() {
  if (speech) return [P.chunk, P.offset]; if (!piece || quiet || switching || el.seeking || piece.book !== P.book?.id) return null
  const t = el.currentTime * 1000; let lo = 0, hi = piece.at.length - 2; while (lo < hi) { const m = lo + hi + 1 >> 1; if (piece.at[m] <= t) lo = m; else hi = m - 1 } return [piece.first + lo, clamp(t - piece.at[lo], 0, piece.at[lo + 1] - piece.at[lo])]
}
function publish() { const p = P.playing && !P.preparing && place(); if (!p) return; const was = P.chunk;[P.chunk, P.offset] = p; if (was !== P.chunk) P.lookAhead() }
/** As much as is narrated from [i] on, up to ten minutes. */
async function gather(i) {
  const id = P.book.id; let j = i, ms = 0; while (P.times.done[j] && (j === i || ms < 600_000)) ms += P.length(j++); if (j === i) return null
  const all = await db.all('audio', db.range(id, i, j - 1)), kind = !!all[0]?.sizes, n = all.findIndex(a => !!a.sizes !== kind), use = n < 0 ? all : all.slice(0, n); if (!use.length) throw failed(); if (P.isOpen(id)) use.forEach((a, k) => keep(i + k, a.words))
  const at = [0]; for (const a of use) at.push(at.at(-1) + a.ms); return { book: id, first: i, last: i + use.length - 1, at, url: URL.createObjectURL(join(use)) }
}
async function begin() {
  const my = ++turn; if (!P.own) return speakOn(my); const { chunk, offset, book } = P
  if (piece?.book === book.id && chunk >= piece.first && chunk <= piece.last) { P.preparing = false; go(my, (piece.at[chunk - piece.first] + offset) / 1000); P.lookAhead(); return P.changed() }
  P.preparing = true; lull(); P.lookAhead(); P.changed()
  try { await narrator.now(book.id, chunk); if (my !== turn) return; const p = await gather(chunk); if (my !== turn) return p && URL.revokeObjectURL(p.url); if (!p) throw failed(); take(p); await go(my, offset / 1000) } catch (e) { if (my === turn) fail(e) }
}
function take(p) { const old = piece; piece = p; spare = null; if (old) setTimeout(() => URL.revokeObjectURL(old.url), 2000) }
const go = (my, at) => start(piece.url, at, false).then(() => { if (my === turn) { P.preparing = false; tellPhone(); P.changed() } }, e => { if (my === turn && e?.name !== 'AbortError') fail(e) })
function fail(e) { if (!(e instanceof Trouble)) console.warn(e); P.pause(); P.preparing = false; P.error = e instanceof Trouble ? e.message : failed().message; P.changed() }
/** The next stretch, made ready shortly before it is needed, when as much as possible has been narrated. */
let making = 0
async function ready() { const i = piece.last + 1, my = turn; if (spare?.first === i || making === i || !P.times.done[i]) return; making = i; try { const p = await gather(i); if (p) { if (my === turn && piece?.last === i - 1) spare = p; else URL.revokeObjectURL(p.url) } } finally { making = 0 } }
el.addEventListener('ended', ended)
function ended() {
  // A jump made in the last moment counts, not the end it jumped away from.
  if (!P.playing || quiet || switching || !piece || !over()) return
  // A file cannot be over before there was time to play it: the browser lost the jump into it, so jump again.
  if (aim && aim.url === piece.url && (el.duration - aim.at) / P.speed > (Date.now() - aim.since) / 1000 + 1.5 && aim.again++ < 3) { el.currentTime = aim.at; el.play().catch(() => { }); return }
  const i = piece.last + 1; if (i >= P.chunks.length) return end()
  if (atChapterEnd(i)) return; P.chunk = i; P.offset = 0; if (spare?.first === i) { take(spare); go(turn, 0); P.lookAhead() } else begin()
}
el.addEventListener('timeupdate', () => { if (P.playing) tick() })
// Headphones pulled out, a phone call, or the pause on another device's screen.
el.addEventListener('pause', () => setTimeout(() => { if (P.playing && !switching && !speech && el.paused && !el.ended) P.pause() }, 60))
el.addEventListener('error', () => { if (P.playing && !quiet && el.error && !switching) fail(el.error) })
function end() { P.playing = P.preparing = false; turn++; clearInterval(clock); hush(); P.finished = true; P.chunk = P.chunks.length - 1; P.offset = P.length(P.chunk); if (P.sleep === 'chapter') P.setSleep(null); touchedAt = pausedAt = Date.now(); P.save(); count(); P.changed(); tellPhone() }
function atChapterEnd(next) { const c = P.book.chapters.find(c => c.first === next); if (P.sleep !== 'chapter' || !c) return false; P.pause(); P.setSleep(null); P.chunk = next; P.offset = 0; pausedAt = 0; P.save(); P.changed(); return true }

function tick() {
  if (!P.playing) return; const now = Date.now(), gone = Math.min(5000, now - lastTick); if (gone < 200) return; lastTick = now; const was = P.chapter; publish()
  if (!P.preparing) { heard += gone; if (P.left && (sinceJump += gone) >= 30_000) P.left = null } if (P.chapter?.idx > was?.idx && P.sleep === 'chapter' && atChapterEnd(P.chapter.first)) return
  if (piece && !quiet && !switching && (piece.at.at(-1) / 1000 - el.currentTime) / P.speed < 4) ready()
  if (P.sleep) { const left = P.sleep === 'chapter' ? (P.start(P.chapter) + P.long(P.chapter) - P.position) / 1000 / P.speed : (P.sleep - now) / 1000; el.volume = clamp(left / 10, 0, 1); if (left <= 0 && P.sleep !== 'chapter') { P.pause(); P.setSleep(null); return } }
  if (now - saved > 5000) { P.save(); count(); tellPhone() } P.changed(true)
}
function count() { if (P.book && heard > 0) P.listened(today(), heard, P.book.id); heard = 0 }

// ---- Books in other languages: the phone's own voices speak straight away and leave nothing behind.
export const voicesFor = l => (self.speechSynthesis?.getVoices() ?? []).filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(l.slice(0, 2).toLowerCase()))
function speakOn(my) {
  hush(); const { chunks, book } = P, i = P.chunk, c = chunks[i], v = voicesFor(book.language).sort((a, b) => (b.lang === book.language) - (a.lang === book.language) || b.localService - a.localService)[0]
  if (!v) return fail(new Trouble(tr('This device has no voice for this book’s language.')))
  const w = P.wordsOf(i); let from = 0; for (let k = 0; k < w.length; k += 4) if (w[k + 2] <= P.offset) from = w[k]; const u = speech = new SpeechSynthesisUtterance(c.t.slice(from)); u.voice = v; u.lang = v.lang; u.rate = P.speed; P.preparing = false
  const d = P.length(i) / c.t.length; u.onboundary = e => { if (speech === u) P.offset = (from + e.charIndex) * d + 1 }
  u.onend = () => { if (speech !== u || my !== turn) return; speech = null; if (i + 1 >= chunks.length) return end(); if (atChapterEnd(i + 1)) return; P.chunk = i + 1; P.offset = 0; speakOn(my) }
  u.onerror = e => { if (speech === u && e.error !== 'interrupted' && e.error !== 'canceled') { speech = null; fail(failed()) } }; speechSynthesis.speak(u); P.changed()
}

// ---- The lock screen
const session = navigator.mediaSession; let shown = ''
export const artwork = { of: async () => null }
export async function tellPhone() {
  try { if (navigator.audioSession) navigator.audioSession.type = P.playing ? 'playback' : 'auto' } catch { } if (!session) return
  session.playbackState = !P.book ? 'none' : P.playing ? 'playing' : 'paused'; if (!P.book) { session.metadata = null; shown = ''; return }
  const c = P.chapter, key = P.book.id + '/' + c?.idx + '/' + P.book.look + '/' + P.prefs.lockCover; if (key !== shown) { shown = key; const b = P.book, art = await artwork.of(b); if (P.book === b && shown === key) session.metadata = new MediaMetadata({ title: c?.title ?? b.title, artist: b.author, album: b.title, artwork: art ? [{ src: art, sizes: '1000x1000', type: art.slice(5, art.indexOf(';')) }] : [] }) }
  if (c) try { const d = P.long(c) / 1000; session.setPositionState({ duration: d, playbackRate: P.speed, position: clamp((P.position - P.start(c)) / 1000, 0, d) }) } catch { }
}
if (session) for (const [k, f] of Object.entries({ play: () => P.play(), pause: () => P.pause(), stop: () => P.pause(), seekbackward: d => P.skip(-1000 * (d.seekOffset || P.prefs.skipBack)), seekforward: d => P.skip(1000 * (d.seekOffset || P.prefs.skipForward)), seekto: d => { const c = P.chapter; if (c) P.seek(...P.locate(P.start(c) + d.seekTime * 1000)) } })) try { session.setActionHandler(k, f) } catch { }
export const audio = el
