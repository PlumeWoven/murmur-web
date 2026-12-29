// The book's text, with the voice in it. The page is laid out once; following the voice only draws over it.
import { h } from './ui.js'
import { app, prefs, draw, player as P, narrator, stuff, book } from './app.js'
import { paragraphs } from './core.js'
import { tr, language } from './words.js'
import { sheet } from './view.js'
import { glide } from './flight.js'

const still = matchMedia('(prefers-reduced-motion: reduce)')
const words = {}
/** Paragraphs on a page, and what can be done with a finger on them. */
class Sheet {
  constructor(el, b, paras, chunks) {
    this.el = el; this.book = b; this.paras = paras; this.chunks = chunks; this.of = []; paras.forEach((p, i) => p.bases.forEach(() => this.of.push(i))); this.first = paras[0]?.first ?? 0; this.parts = {}
    this.text = document.createElement('div'); this.text.className = 'text'; this.text.lang = b.language; this.p = []; this.lo = this.hi = 0; this.at0 = Infinity; this.notes = []; el.addEventListener('scroll', () => this.more(), { passive: true })
    this.bands = document.createElement('div'); this.bands.className = 'bands'; el.append(this.bands, this.text); this.listen()
  }
  /** The piece of text a paragraph's character is in, and where in it. */
  spot(i, at, end) { let n; for (const c of this.p[i].firstChild.childNodes) { n = c.firstChild ?? c; if (at < n.length || end && at === n.length) return [n, at]; at -= n.length } return [n, n?.length ?? 0] }
  range(i, a, z) { const r = new Range(); r.setStart(...this.spot(i, a)); r.setEnd(...this.spot(i, z, true)); return r }
  /** One paragraph, as it looks now. Only those around the reader's place are on the page: a long book has tens of thousands. */
  make(i) {
    const d = document.createElement('div'), p = document.createElement('p'); d.className = 'para' + (this.paras[i].heading ? ' opening' : ''); d.dataset.i = i; if (this.paras[i].heading) { p.role = 'heading'; p.ariaLevel = 2 } d.append(p); this.p[i] = d; this.colour(i); this.stand(i); for (const n of this.notes) if (n[0] === i) d.append(this.note(n)); return d
  }
  /** Makes sure paragraph [i] is on the page, starting afresh around it if it is far from what is there. */
  fill(i) { if (i >= this.lo && i < this.hi) return; this.p = []; this.lo = Math.max(0, i - 40); this.hi = Math.min(this.paras.length, i + 80); this.text.replaceChildren(...this.many(this.lo, this.hi)); this.moved() }
  many(a, z) { return Array.from({ length: z - a }, (_, k) => this.make(a + k)) }
  /** Adds text ahead of a scroll in either direction, and lets go of what is far behind. */
  more() {
    const e = this.el, page = e.clientHeight; if (!this.hi || !page) return
    if (this.hi < this.paras.length && e.scrollHeight - e.scrollTop - page < 3 * page) { const z = Math.min(this.paras.length, this.hi + 60); this.text.append(...this.many(this.hi, z)); this.hi = z; if (this.hi - this.lo > 420) this.keep(() => { for (let k = 0; k < 200; k++) { this.p[this.lo].remove(); delete this.p[this.lo++] } }) }
    else if (this.lo > 0 && e.scrollTop < 2 * page) { this.keep(() => { const a = Math.max(0, this.lo - 60); this.text.prepend(...this.many(a, this.lo)); this.lo = a }); while (this.hi - this.lo > 420) { this.p[--this.hi].remove(); delete this.p[this.hi] } }
  }
  /** Changes the text above without moving what is being read. */
  keep(change) { const e = this.el, was = e.scrollHeight, top = e.scrollTop; change(); e.scrollTop = top + e.scrollHeight - was; this.moved() }
  moved() { }
  stand(i) { const c = this.p[i]?.classList; c?.toggle('later', i > this.at0); c?.toggle('now', i === this.at0) }
  reach(i) { this.at0 = i; for (let k = this.lo; k < this.hi; k++) this.stand(k) }
  /** Colours parts of the text: [[paragraph, from, to], …] for one kind. Browsers have highlights of their own, but don't show them on text that can't be selected. */
  set(kind, parts) {
    const was = this.parts[kind] ?? [], key = JSON.stringify(parts); if (JSON.stringify(was) === key) return; this.parts[kind] = parts
    for (const i of new Set([...was, ...parts].map(p => p[0]))) if (this.p[i]) this.colour(i)
  }
  colour(i) {
    const t = this.shown?.[i] ?? this.paras[i].text, all = Object.entries(this.parts).flatMap(([k, ps]) => ps.filter(p => p[0] === i).map(([, a, z]) => [k, a, Math.min(z, t.length)])).filter(([, a, z]) => a < z)
    const cuts = [...new Set([0, t.length, ...all.flatMap(([, a, z]) => [a, z])])].sort((a, b) => a - b), out = cuts.slice(0, -1).map((a, k) => { const text = t.slice(a, cuts[k + 1]), on = all.filter(p => p[1] <= a && p[2] > a).map(p => p[0]); if (!on.length) return text; const s = document.createElement('span'); s.className = on.join(' '); s.textContent = text; return s })
    this.p[i].firstChild.replaceChildren(...out)
  }
  /** The place in a paragraph of a passage's character. */
  place(chunk, char = 0) { const i = this.of[chunk - this.first]; if (i === undefined) return null; const p = this.paras[i]; return [i, p.bases[chunk - p.first] + char] }
  /** And the way back: { chunk, char } */
  chunkAt(i, at) { const p = this.paras[i]; let k = p.bases.length - 1; while (k && p.bases[k] > at) k--; return { chunk: p.first + k, char: Math.min(this.chunks[p.first + k - this.first].t.length - 1, at - p.bases[k]) } }
  boxes(r, px, py) { const o = this.el.getBoundingClientRect(), out = [], s = this.el.scrollTop; for (const b of r.getClientRects()) { if (!b.width) continue; const l = out.at(-1), y = b.top - o.top + s; if (l && Math.abs(l.y - y) < 4) l.w = Math.max(l.w, b.right - o.left - l.x); else out.push({ x: b.left - o.left, y, w: b.width, h: b.height }) } return out.map(b => ({ x: b.x - px, y: b.y - py, w: b.w + 2 * px, h: b.h + 2 * py })) }
  /** Bands behind the text, each kind in its own colour. */
  band(kinds) { const all = kinds.flatMap(([cls, boxes]) => boxes.map(b => [cls, b])); while (this.bands.childElementCount > all.length) this.bands.lastChild.remove(); all.forEach(([cls, b], i) => { const d = this.bands.children[i] ?? this.bands.appendChild(document.createElement('i')); d.className = cls; d.style.cssText = `transform:translate(${b.x}px,${b.y}px);width:${b.w}px;height:${b.h}px` }) }
  at(x, y) {
    let n, o; if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(x, y); n = c?.offsetNode; o = c?.offset } else { const c = document.caretRangeFromPoint?.(x, y); n = c?.startContainer; o = c?.startOffset }
    const p = n?.parentElement?.closest?.('.para'); if (!p || !this.text.contains(p) || n.nodeType !== 3) return null
    // The gap between letters nearest to a finger may lie after the letter under it.
    if (o > 0) { const r = new Range(); r.setStart(n, o - 1); r.setEnd(n, o); const b = r.getBoundingClientRect(); if (x < b.right && y >= b.top && y <= b.bottom) o-- }
    const i = +p.dataset.i; for (const c of p.firstChild.childNodes) { const k = c.firstChild ?? c; if (k === n) break; o += k.length } return [i, Math.min(o, this.paras[i].text.length - 1)]
  }
  word(i, at) { const t = this.paras[i].text, l = this.book.language, s = words[l] ??= (() => { try { return new Intl.Segmenter(l, { granularity: 'word' }) } catch { return new Intl.Segmenter('en', { granularity: 'word' }) } })(), from = Math.max(0, t.lastIndexOf(' ', at) - 60), w = s.segment(t).containing(at); return w ? [w.index, w.index + w.segment.length] : [at, at + 1] }
  /** A tap plays from here; a hold selects a word and then extends as the finger moves. Scrolling goes on as usual. */
  listen() {
    let timer, held = null, moved = false, x0 = 0, y0 = 0, last = 0; const el = this.el, down = (x, y) => { x0 = x; y0 = y; moved = false; held = null; clearTimeout(timer); timer = setTimeout(() => { const a = this.at(x, y); if (!a) return; held = [a[0], ...this.word(...a)]; navigator.vibrate?.(8); this.choose(...held) }, 350) }
    const move = (x, y, e) => { if (held) { e.cancelable && e.preventDefault(); const a = this.at(x, y); if (a?.[0] === held[0]) { const w = this.word(...a); this.choose(held[0], Math.min(held[1], w[0]), Math.max(held[2], w[1])) } } else if (Math.hypot(x - x0, y - y0) > 9) { moved = true; clearTimeout(timer) } }
    const up = (x, y, t) => { clearTimeout(timer); if (!held && !moved && !t.closest('button')) { const a = this.at(x, y); if (a) this.tap(...a); else if (this.picked) this.choose(null) } if (held) last = Date.now(); held = null }
    el.addEventListener('touchstart', e => e.touches.length === 1 ? down(e.touches[0].clientX, e.touches[0].clientY) : (moved = true, clearTimeout(timer)), { passive: true }); el.addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false }); el.addEventListener('touchend', e => { const t = e.changedTouches[0]; up(t.clientX, t.clientY, e.target); last = Date.now() }); el.addEventListener('touchcancel', () => { clearTimeout(timer); held = null; moved = true })
    // A mouse does the same. After a touch the browser sends a mouse press too, which is passed over.
    const mouse = () => Date.now() - last > 700; el.addEventListener('mousedown', e => { if (e.button === 0 && mouse()) down(e.clientX, e.clientY); else moved = true }); el.addEventListener('mousemove', e => { if (e.buttons === 1 && mouse()) move(e.clientX, e.clientY, e) }); el.addEventListener('mouseup', e => { if (e.button === 0 && mouse()) up(e.clientX, e.clientY, e.target) }); el.addEventListener('contextmenu', e => e.preventDefault())
  }
  choose(i, a, z) { if (i === null || z <= a) { this.picked = null; this.set('picked', []) } else { this.picked = [i, a, z]; this.set('picked', [[i, a, z]]) } this.chosen(); draw() }
  /** The chosen words as the rest of the app knows them. */
  get pick() { if (!this.picked) return null; const [i, a, z] = this.picked, c = this.chunkAt(i, a); return { chunk: c.chunk, start: c.char, end: c.char + z - a, text: this.paras[i].text.slice(a, z) } }
  chosen() { } tap() { }
  note([i, at, m]) { const b = document.createElement('button'); b.className = 'margin'; b.type = 'button'; b.setAttribute('aria-label', tr('Note: {0}', m.note)); b.innerHTML = '<svg viewBox="0 0 24 24" width="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 4.500h14v10.500L14.500 19.500H5zM8.500 9h7M8.500 12.500h4"/></svg>'; b.style.top = `calc(${(at / this.paras[i].text.length * 100).toFixed(1)}% - 8px)`; b.onclick = () => sheet('note', { mark: m }); return b }
  /** Marks from this book, with their notes in the margin. */
  marks() {
    const all = app.marks.filter(m => m.book === this.book.id && m.kind !== 'place'), key = all.map(m => m.id + ':' + !!m.note).join(); if (key === this.key) return; this.key = key; for (const b of this.text.querySelectorAll('.margin')) b.remove(); const r = []; this.notes = []
    for (const m of all) { const at = this.place(m.chunk, m.start); if (!at) continue; r.push([at[0], at[1], at[1] + m.end - m.start]); if (m.note) { const n = [...at, m]; this.notes.push(n); this.p[at[0]]?.append(this.note(n)) } } this.set('marked', r)
  }
}

/** The page that follows the voice. */
let live = null
export function reader(b) { return h('div.scroll', { raw: true, key: 'reader' + b.id, mount: el => { live?.stop(); live = follow(el, b) }, paint: () => live?.look() }) }
Object.defineProperties(reader, { picked: { get: () => live?.page.pick ?? null }, following: { get: () => live?.following ?? true } }); reader.pick = () => live?.page.choose(null); reader.follow = () => live?.again()
function follow(el, b) {
  const page = new Sheet(el, b, paragraphs(P.chunks), P.chunks), me = { page, following: true }; let spot = '', going = true, line = -1, lastPara = -1, idle, style = ''
  page.moved = () => { spot = '' }; page.tap = (i, at) => { if (page.picked) return page.choose(null); me.following = true; const c = page.chunkAt(i, at); P.playFrom(c.chunk, c.char) }; page.chosen = () => { if (page.picked) me.following = false }
  const now = () => { const [c, ms] = P.live(), w = P.wordsOf(c), at = page.place(c); let k = -1; for (let j = 0; j < w.length && w[j + 2] <= ms; j += 4) k = j; if (k < 0 && w.length) k = 0; const a = k < 0 ? 0 : w[k], z = k < 0 ? 0 : w[k + 1], s = page.chunks[c].s.findLast(s => s[0] <= a) ?? page.chunks[c].s[0] ?? [0, 0]; return { i: at[0], a: a + at[1], z: z + at[1], s: s[0] + at[1], e: s[1] + at[1] } }
  /** Brings the spoken line a third of the way down the page. */
  const scroll = (s, smooth) => { const b = page.range(s.i, s.a, Math.max(s.a + 1, s.z)).getClientRects()[0], o = el.getBoundingClientRect(); const y = b ? b.top - o.top + b.height / 2 : page.p[s.i].getBoundingClientRect().top - o.top; const to = Math.max(0, el.scrollTop + y - el.clientHeight / 3); if (Math.abs(to - el.scrollTop) > 2) { if (smooth && !still.matches && !document.hidden && Math.abs(to - el.scrollTop) < el.clientHeight * 2) glide(el, to); else { el._glide = null; el.scrollTop = to } } return b }
  const step = force => {
    if (!P.isOpen(b.id) || !el.isConnected) return; const s = now(), key = [s.i, s.a, s.s, prefs.highlight].join(); if (key === spot && !force) return; spot = key
    if (me.following) page.fill(s.i); if (s.i !== lastPara) { page.reach(s.i) } page.set('soft', [[s.i, s.e, 1e9]]); page.set('spoken', prefs.highlight === 'Sentence' || s.z <= s.a ? [] : [[s.i, s.a, s.z]]); if (!page.p[s.i]) { lastPara = s.i; return page.band([]) }
    if (me.following && (force || s.i !== lastPara) && !page.p[s.i].contains(document.elementFromPoint(innerWidth / 2, innerHeight / 3))) scroll(s, true)
    const read = page.boxes(page.range(s.i, s.s, s.e), 3, 2), word = s.z > s.a ? page.boxes(page.range(s.i, s.a, s.z), 3, 1) : [], mode = prefs.highlight; page.band([['sentence', mode === 'Word' ? [] : read], ['word', mode === 'Sentence' ? [] : word]])
    lastPara = s.i
    const y = word[0]?.y ?? read[0]?.y ?? 0; if (me.following && (force || Math.abs(y - line) > 3)) scroll(s, !force); line = y
  }
  const loop = () => { if (!going) return; step(); P.playing && !document.hidden ? requestAnimationFrame(loop) : setTimeout(loop, 100) }
  const byHand = () => { el._glide = null; if (me.following) { me.following = false; draw() } }
  // Any scroll by hand hands control to the reader until they ask for it back. What they look at is narrated, so that tapping it starts at once.
  el.addEventListener('touchmove', () => { if (!page.picked) byHand() }, { passive: true }); el.addEventListener('wheel', byHand, { passive: true }); el.addEventListener('scroll', () => { clearTimeout(idle); if (!me.following) idle = setTimeout(() => { const o = el.getBoundingClientRect(), seen = []; page.p.forEach((p, i) => { const r = p.getBoundingClientRect(); if (r.bottom > o.top && r.top < o.bottom) page.paras[i].bases.forEach((_, k) => seen.push(page.paras[i].first + k)) }); P.lookAhead(seen) }, 300) }, { passive: true })
  me.again = () => { me.following = true; step(true); draw() }; me.stop = () => { going = false }; me.look = () => { page.marks(); const s = [prefs.textSize, prefs.typeface, prefs.spacing, prefs.highlight, el.clientWidth].join(); if (s !== style) { const first = !style; style = s; requestAnimationFrame(() => { step(true); if (first) setTimeout(() => step(true), 120) }) } if (!el.isConnected) me.stop() }
  document.fonts.ready.then(() => step(true)); loop(); return me
}

/** One passage in its chapter, chosen and ready to be highlighted. Reading here changes neither the book's place nor what is playing. */
let quiet = null
export function passagePage(b, d) { return h('div.scroll', { raw: true, key: `passage${d.book}/${d.chunk}/${d.start}`, mount: el => { quiet = { page: null }; show(el, b, d, quiet) }, paint: () => quiet?.page?.marks() }) }
Object.defineProperty(passagePage, 'picked', { get: () => quiet?.page?.pick ?? null }); passagePage.pick = () => quiet?.page?.choose(null)
async function show(el, b, d, me) {
  const s = await stuff(b.id), c = b.chapters.find(c => d.chunk <= c.last); if (!s || !c || !el.isConnected) return; const chunks = s.chunks.slice(c.first, c.last + 1), page = me.page = new Sheet(el, b, paragraphs(chunks, c.first), chunks), [i, at] = page.place(d.chunk, d.start), whole = [i, at, Math.min(page.paras[i].text.length, at + d.end - d.start)]
  page.tap = (k, o) => { if (page.picked) return page.choose(null); const m = app.marks.find(m => { if (m.book !== b.id || m.kind === 'place') return false; const p = page.place(m.chunk, m.start); return p?.[0] === k && o >= p[1] && o < p[1] + m.end - m.start }); if (m) { const p = page.place(m.chunk, m.start); page.choose(k, p[1], p[1] + m.end - m.start) } else if (k === i && o >= whole[1] && o < whole[2]) page.choose(...whole) }
  const go = () => { const r = page.range(...whole).getClientRects()[0], o = el.getBoundingClientRect(); if (r) el.scrollTop += r.top - o.top - el.clientHeight * .25 }; page.fill(i); page.p[i].scrollIntoView({ block: 'center' }); go(); page.choose(...whole); page.marks(); requestAnimationFrame(() => { const t = el.closest('.stage')?._me; if (t?.card) t.land(page, whole); else { go(); t?.land(page, whole) } })
}
