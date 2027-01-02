// How things travel. The player grows out of the bar and shrinks back into it; a passage goes word by word from its card to its page. The motion is that of Murmur for Android, number for number.
import { way, draw, player as P, raise, lower, stop } from './app.js'
export const still = matchMedia('(prefers-reduced-motion: reduce)')
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** How far [p] has come between two points, leaving and arriving gently. */
const ramp = (p, from, to) => { const t = clamp((p - from) / (to - from)); return t * t * (3 - 2 * t) }
const px = n => n.toFixed(2) + 'px', move = (el, x, y, k = 1) => { el.style.transform = `translate3d(${px(x)},${px(y)},0)` + (k === 1 ? '' : ` scale(${k.toFixed(4)})`) }

/** One slightly soft spring for everything, so a tap and a flick feel the same. It carries on from any place at any speed, and stops at either end. */
function spring(each, landed) {
  const w = Math.sqrt(350), z = .935, d = w * Math.sqrt(1 - z * z), s = { p: 0, v: 0, to: 0, on: false }; let frame = 0, last = 0
  const end = () => { cancelAnimationFrame(frame); frame = 0; s.on = false; s.p = s.to; s.v = 0; each(); landed() }
  const step = now => {
    const t = clamp((now - last) / 1000, .001, .034); last = now; const x = s.p - s.to, b = (s.v + z * w * x) / d, e = Math.exp(-z * w * t), c = Math.cos(d * t), n = Math.sin(d * t)
    s.p = s.to + e * (x * c + b * n); s.v = e * ((b * d - z * w * x) * c - (x * d + z * w * b) * n); if (s.p <= 0 && s.to === 0 || s.p >= 1 && s.to === 1 || Math.abs(s.p - s.to) < .0005 && Math.abs(s.v) < .02) return end(); s.p = clamp(s.p); each(); frame = requestAnimationFrame(step)
  }
  s.go = (to, v = s.v) => { s.to = to; s.v = v; if (document.hidden || still.matches) return end(); if (!s.on) { s.on = true; last = performance.now(); frame = requestAnimationFrame(n => { last = n - 16; step(n) }) } }
  s.hold = () => { cancelAnimationFrame(frame); s.on = false; s.v = 0 }; document.addEventListener('visibilitychange', () => { if (document.hidden && s.on) end() }); return s
}

/** Where a word is. At the start of a line WebKit also tells of an empty place at the end of the one before. */
const spot = r => { const all = [...r.getClientRects()]; return all.find(b => b.width > .5) ?? all[0] }
/** The words in [el], as far as they can be seen: { text, x, y } from the top left of their letters. */
function wordsIn(el) {
  const out = [], walk = document.createTreeWalker(el, 4), r = new Range(); let n; while ((n = walk.nextNode())) for (const m of n.data.matchAll(/[^\s—–-]+[—–-]*|[—–-]+/g)) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = spot(r); out.push({ text: m[0], w: b?.width ?? 0, x: b?.x ?? 0, y: b?.y ?? 0, right: b?.right ?? 0, h: b?.height ?? 0 }) } return out
}
/** Loose words over the page, set like [el], each to be put anywhere. Their letters begin at the corner they are given. */
function loose(layer, el, words) {
  const s = getComputedStyle(el); layer.style.font = `${s.fontWeight} ${s.fontSize}/1 ${s.fontFamily}`; layer.style.letterSpacing = s.letterSpacing; const all = words.map(w => { const e = document.createElement('span'); e.textContent = w.text; layer.append(e); return e }); if (!all.length) return all
  const r = new Range(); r.selectNodeContents(all[0]); all.up = r.getBoundingClientRect().y - all[0].getBoundingClientRect().y; return all
}

// ---- The player
let up = false, held = false, el = null, at = null, from = null
const f = spring(() => { if (up) paint() }, () => { if (f.to === 0) down(); else rest() })
const bar = () => ['.reading .low', '.foot .mini'].flatMap(s => [...document.querySelectorAll(s)]).find(b => !b._leaving && !b.closest('.fade')) ?? null
function down() { up = false; if (el) el._down = true; at = null; delete document.documentElement.dataset.up; draw() }
function rest() { at = null; if (el?.isConnected) { clear(); el.classList.remove('flying') } }
/** Called with every drawing: whether the player should be open. Answers whether it is to be drawn, which it is until it has come all the way down. */
export function player(open) {
  if (!P.book) { if (up) { up = held = false; f.hold(); f.p = 0; f.to = 0; at = null; delete document.documentElement.dataset.up } return false }
  if (open) up = true; if (!up || held || f.to === +open && (f.on || f.p === +open)) return up
  if (!el?.isConnected || el._leaving || !el._ready) { f.to = +open; return up } // It begins once it is there.
  requestAnimationFrame(() => start(+open)); return up
}
/** Landed in the bar, it is simply gone. Put away from anywhere else, it fades. */
export const left = (e, done) => { if (e._down || still.matches) return done(); e.classList.add('fade'); setTimeout(done, 260) }
function start(to) {
  if (!up || held || !el?.isConnected) return; if (still.matches) { el.animate([{ opacity: +!to }, { opacity: to }], { duration: 180 }).onfinish = () => { if (f.to === to && !held) f.go(to) }; f.to = to; return }
  if (!at || bar() !== at.bar) measure(); paint(); f.go(to)
}
/** The player has been put on the page, out of sight. The cover's picture is waited for, but not long. */
export async function mounted(e) {
  el = e; at = null; e.addEventListener('click', c => { if (f.to === 0 && !held) { c.stopPropagation(); c.preventDefault() } }, true); pulled(e, false); const page = e.querySelector('.player'); page.style.opacity = 0
  const i = e.querySelector('.art img'); if (i?.src && !(i.complete && i.naturalWidth)) await Promise.race([i.decode().catch(() => { }), new Promise(y => setTimeout(y, 150))]); if (el !== e || !up) return
  e._ready = true; page.style.opacity = ''; if (held) { measure(); paint() } else start(+(way.stage === 'player'))
}
const parts = [['.player > .bar', .65, 0, -20], ['.what .by', .65, 1, 0], ['.above', .7, .8, 0], ['.ruler', .7, .6, 0], ['.times', .72, .3, 0], ['.keys > :not(.play)', .65, 0, 32], ['.tools', .62, 0, 48]]
function clear() { for (const e of el.querySelectorAll('.ghost, .plate, .wash, .tint, .player, .art img, .play.large, .shade, ' + parts.map(p => p[0]).join())) for (const k of ['transform', 'opacity', 'clipPath', 'borderRadius']) e.style[k] = ''; el.querySelector('.ghost').replaceChildren() }
/** Where everything is in the bar and in the full player. */
function measure() {
  clear(); el.classList.add('flying'); const q = s => el.querySelector(s), box = e => e?.getBoundingClientRect(), all = box(el), b = bar(), ghost = q('.ghost'), B = b ? box(b) : new DOMRect(20, all.height - 173, all.width - 40, 84), img = q('.art img'), h1 = q('.what h1'), side = matchMedia('(orientation: landscape)').matches
  document.documentElement.dataset.up = '1'; const o = at = { bar: b, W: all.width, H: all.height, B, wash: q('.wash'), tint: q('.tint'), plate: q('.plate'), page: q('.player'), ghost, img, shade: q('.shade'), I: img?.naturalWidth ? box(img) : null, big: q('.play.large'), words: [], parts: parts.flatMap(([s, ...k]) => [...el.querySelectorAll(s)].map(e => [e, ...k])) }; o.G = box(o.big); o.toGo = 0
  if (o.I) Object.assign(o.shade.style, { left: px(img.offsetLeft), top: px(img.offsetTop), width: px(o.I.width), height: px(o.I.height) })
  if (!b) return
  const s = getComputedStyle(b); for (const v of ['--c', '--ink', '--glass', '--edge', '--edge2', '--shade', '--quiet']) { ghost.style.setProperty(v, s.getPropertyValue(v)); o.plate.style.setProperty(v, s.getPropertyValue(v)) } o.ink = s.color; o.R = Math.min(B.height / 2, parseFloat(s.borderTopLeftRadius) || 0)
  // What only the bar has leaves as a likeness of it; its button goes on by itself.
  const like = b.cloneNode(true); like.removeAttribute('style'); like.classList.add('like'); like.style.cssText = `left:${px(B.x)};top:${px(B.y)};width:${px(B.width)};height:${px(B.height)}`; ghost.append(like); o.like = like; o.small = like.querySelector('.col > .small')
  const p = b.querySelector('.play'), c = p.cloneNode(true); o.A = box(p); c.style.cssText = `position:absolute;left:${px(o.A.x)};top:${px(o.A.y)}`; ghost.append(c); o.play = c; o.grows = (o.big.querySelector('.i')?.offsetWidth ?? 38) / (p.querySelector('.i')?.offsetWidth ?? 22)
  o.C = box(b.querySelector('.cover img'))
  const name = b.querySelector('.name'), N = box(name), T = box(h1), bad = h1.classList.contains('bad'); if (side || bad || !N.width) { el.classList.add('plain'); o.parts.push([h1, .6, 0, 0]); return } el.classList.remove('plain')
  const near = wordsIn(name), far = wordsIn(h1), cut = name.scrollWidth > name.clientWidth + 1 ? N.right - 14 : Infinity, first = far[0]; if (!first) return; o.T = T; o.N = N; o.toGo = N.y - T.y; o.k0 = parseFloat(getComputedStyle(name).fontSize) / parseFloat(getComputedStyle(h1).fontSize); o.line = first.y - T.y; o.base = near[0].y - N.y; o.right = Math.min(near.at(-1).right, N.right) - N.x
  const seen = far.map((w, i) => ({ ...w, i })).filter(w => w.y < T.bottom - 4); const layer = document.createElement('div'); layer.className = 'words'; ghost.append(layer); const els = loose(layer, h1, seen); o.up = els.up; o.layer = layer; o.words = seen.map((w, k) => ({ el: els[k], x: w.x - T.x, y: w.y - T.y, bar: near[w.i] && near[w.i].right <= cut && near[w.i].w > w.w * o.k0 * .9 ? near[w.i].x - N.x : null, lower: w.y > first.y + 4 }))
}
/** Everything at its place for how far the player has come. Only moved, faded and cut, never laid out anew. */
function paint() {
  if (!at || !el?.isConnected) return; const o = at, p = f.p, { B, W, H } = o, top = B.y * (1 - p), left = B.x * (1 - p), w = lerp(B.width, W, p), h = lerp(B.height, H, p), v = ramp(p, 0, .7), q = p ** 1.5, tone = ramp(p, 0, .2), ink = (ramp(p, .02, .13) * 100).toFixed(1)
  const cut = `inset(${px(top)} ${px(Math.max(0, W - left - w))} ${px(Math.max(0, H - top - h))} ${px(left)} round ${px((o.R ?? 28) * (1 - ramp(p, .6, 1)))})`; o.page.style.clipPath = o.plate.style.clipPath = cut; o.plate.style.display = tone < 1 ? 'block' : 'none'; o.wash.style.opacity = tone; o.wash.style.transform = `translate3d(0,${px(top * (1 - v))},0) scaleY(${lerp(h / H, 1, v).toFixed(4)})`; o.tint.style.opacity = v
  const go = o.toGo * (1 - q); for (const [e, s, follow, dy] of o.parts) { e.style.opacity = ramp(p, s, s + .28); move(e, 0, go * follow + (1 - p) * dy) }
  // Early on, the cover grows sideways faster than the title gets out from beside it, so it pushes the title along.
  const push = Math.max(0, p * 280 - 4) * (1 - ramp(p, .1, .3)), gone = 1 - ramp(p, 0, .16)
  if (o.I && o.C) {
    // In the bar the cover fills its little window; on the way it is uncovered to its own proportions.
    const { I, C } = o, k0 = Math.max(C.width / I.width, C.height / I.height), k = lerp(k0, 1, p), cx = (1 - C.width / (I.width * k0)) / 2 * I.width * (1 - p), cy = (1 - C.height / (I.height * k0)) / 2 * I.height * (1 - p), x = lerp(C.x + C.width / 2, I.x + I.width / 2, p) - I.x - I.width / 2, y = lerp(C.y + C.height / 2, I.y + I.height / 2, p) - I.y - I.height / 2
    move(o.img, x, y, k); o.img.style.clipPath = `inset(${px(cy)} ${px(cx)} round ${px(lerp(4 / k0, 10, p))})`; move(o.shade, x, y, k); o.shade.style.opacity = p
  } else if (o.img) o.img.style.opacity = p
  const G = o.G; if (o.A) { const A = o.A, x = lerp(A.x + A.width / 2, G.x + G.width / 2, p), y = lerp(A.y + A.height / 2, G.y + G.height / 2, p); move(o.play, x - A.x - A.width / 2, y - A.y - A.height / 2, lerp(1, o.grows, p)); o.play.style.opacity = 1 - ramp(p, .4, .6); move(o.big, x - G.x - G.width / 2, y - G.y - G.height / 2, lerp(1 / o.grows, 1, p)); o.big.style.opacity = ramp(p, .12, .5)
    move(o.like, 0, top - B.y); o.like.style.opacity = gone; if (o.small) move(o.small, push, o.T ? lerp(o.N.y, o.T.y, q) - o.N.y - (top - B.y) : 0); o.play.style.color = `color-mix(in srgb, #fff ${ink}%, ${o.ink})` } else o.big.style.opacity = ramp(p, .12, .5)
  if (o.words.length) {
    const k = lerp(o.k0, 1, q), middle = lerp(o.right / 2, o.T.width / 2, q), X = lerp(o.N.x + push, o.T.x, q), Y = lerp(o.N.y, o.T.y, q) + lerp(o.base, o.line, q); o.layer.style.color = `color-mix(in srgb, #fff ${ink}%, ${o.ink})`
    // A word the bar had no room for appears where it belongs, or out of the end of the line. One bound for a lower line drops clear of the ones it used to follow, then tucks in underneath them.
    for (const w of o.words) { const none = w.bar === null, x = lerp(none ? o.N.width : w.bar, w.x, q), under = middle + (w.x - o.T.width / 2) * k; move(w.el, X + (w.lower ? lerp(x, under, none ? 1 : ramp(p, .08, .45)) : x), Y + (w.lower ? (w.y - o.line) * k * (none ? 1 : ramp(p, 0, .22)) : 0) - o.up * k, k); w.el.style.opacity = none ? ramp(p, .1, .45) : 1 }
  }
}
addEventListener('resize', () => { if (up && el?.isConnected && (f.on || held)) { measure(); paint() } })

/** The player follows a finger, from the bar up and from the page down, and its speed carries on into the spring. Pulled down, the bar puts the book away. */
export function pulled(e, small) {
  let y0 = null, x0 = 0, last = 0, mine = false, away = 0, trail = []; const len = () => at?.B.y ?? Math.max(200, innerHeight - 140)
  e.addEventListener('touchstart', t => { mine = false; if (t.touches.length > 1 || t.target.closest('input, canvas')) { y0 = null; return } y0 = t.touches[0].clientY; x0 = t.touches[0].clientX; away = 0; trail = [] }, { passive: true })
  e.addEventListener('touchmove', t => {
    if (y0 === null) return; const y = t.touches[0].clientY, d = y - y0, x = Math.abs(t.touches[0].clientX - x0)
    if (!mine) { if (Math.max(Math.abs(d), x) < 8) return; if (x > Math.abs(d) || !small && d < 0 && f.p === 1) { y0 = null; return } mine = true; last = y; if (!small) { held = true; f.hold(); if (!el.classList.contains('flying') || !at) measure() } }
    t.cancelable && t.preventDefault(); trail.push([t.timeStamp, y]); if (trail.length > 6) trail.shift(); const by = y - last; last = y; if (!by) return
    if (small && !up && (away > 0 || by > 0)) { away = Math.max(0, away + by); e.style.transform = `translateY(${away}px)`; e.style.opacity = clamp(1 - away / e.offsetHeight * .6); return }
    if (!up) { up = held = true; f.p = 0; draw() } else if (!held) { held = true; f.hold() }
    f.p = clamp(f.p - by / len()); paint()
  }, { passive: false })
  const end = t => {
    if (y0 === null || !mine) { y0 = null; return } y0 = null; mine = false; const a = trail[0], b = trail.at(-1), v = b && t.timeStamp - b[0] < 80 && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0
    if (small && !held) { if (away > e.offsetHeight / 2 || away > 0 && v > 1200) return stop(); const was = e.style.transform, o = e.style.opacity; e.style.transform = e.style.opacity = ''; if (away) e.animate([{ transform: was, opacity: o }, {}], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' }); return }
    held = false; const open = v < -900 || v <= 900 && f.p > .5; f.v = -v / len(); if (open !== (way.stage === 'player')) { if (open) raise(); else lower(); f.to = +open; draw() } if (at) f.go(+open, f.v); else f.to = +open
  }; e.addEventListener('touchend', end); e.addEventListener('touchcancel', end)
}

// ---- A book's page, pulled down
let tapped = null
/** The row or card a book was opened from. */
export const opened = e => { tapped = e }
/** A page that was pulled away is simply gone; otherwise it leaves sideways. */
export const slid = (e, done) => { if (e._down || still.matches || document.hidden) return done(); e.style.cssText = ''; e.classList.add('gone'); setTimeout(done, 260) }
/** From its top, a page follows a finger down, a little smaller the further it goes. Let go, it shrinks into the cover it came from, or slides away if that is out of sight, or comes back. */
export function shut(e, id) {
  let y0 = null, x0 = 0, mine = false, trail = [], now = { x: 0, y: 0, k: 1, c: 0 }, a = now, z = now, I = null, away = false
  const put = () => { const { x, y, k, c } = now, W = e.offsetWidth, H = e.offsetHeight, r = lerp(Math.min(1, y / 60) * 40, 8, c); e.style.transform = `translate3d(${px(x)},${px(y)},0) scale(${k.toFixed(4)})`; e.style.clipPath = I ? `inset(${px(I.y * c)} ${px((W - I.x - I.width) * c)} ${px((H - I.y - I.height) * c)} ${px(I.x * c)} round ${px(r)})` : `inset(0 round ${px(r)})` }
  const clear = () => { e.style.transform = e.style.clipPath = e.style.pointerEvents = ''; e.classList.remove('pulling'); now = { x: 0, y: 0, k: 1, c: 0 } }
  const s = spring(() => { now = { x: lerp(a.x, z.x, s.p), y: lerp(a.y, z.y, s.p), k: lerp(a.k, z.k, s.p), c: lerp(a.c, z.c, s.p) }; put() }, () => { if (!away) return clear(); if (!e.isConnected || e._leaving) return; e._down = true; way.shelf.pop(); draw() })
  /** The same cover on the page beneath, if it can be seen. */
  const home = () => {
    if (id === undefined) return null; const all = [...e.parentNode.querySelectorAll(`:scope > .page:not([hidden]) [data-book="${id}"]`)].filter(x => !e.contains(x)), from = all.includes(tapped) ? [tapped] : all.reverse()
    for (const x of from) { const r = x.querySelector('.cover img')?.getBoundingClientRect(); if (r?.width && r.bottom > 60 && r.top < innerHeight - 120) return r } return null
  }
  const free = () => way.tab === 0 && !way.stage && !way.passage && !way.sheet && !way.menu && !way.ask && !e.inert && !e._leaving && !s.on
  e.addEventListener('touchstart', t => { mine = false; y0 = null; if (t.touches.length > 1 || e.scrollTop > 0 || !free() || t.target.closest('input, textarea')) return; y0 = t.touches[0].clientY; x0 = t.touches[0].clientX; trail = [] }, { passive: true })
  e.addEventListener('touchmove', t => {
    if (y0 === null) return; const y = t.touches[0].clientY, dx = t.touches[0].clientX - x0; let d = y - y0
    // The page would begin to scroll with the first move, so that one is already taken.
    if (!mine) { if (d <= 0 || Math.abs(dx) > d) { y0 = null; return } t.cancelable && t.preventDefault(); if (d < 8) return; mine = true; y0 = y; d = 0; const c = e.querySelector('.top > .cover img'); I = null; if (c?.naturalWidth) { const r = c.getBoundingClientRect(), o = e.getBoundingClientRect(); I = { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height } } e.classList.add('pulling') }
    t.cancelable && t.preventDefault(); trail.push([t.timeStamp, y]); if (trail.length > 6) trail.shift(); d = Math.max(0, d); const k = 1 - .3 * clamp(d / innerHeight); now = { x: (x0 + dx * .5) - x0 * k, y: d * .9, k, c: 0 }; if (!d) now.x = 0; put()
  }, { passive: false })
  const end = t => {
    if (y0 === null || !mine) { y0 = null; return } y0 = null; mine = false; const b = trail[0], l = trail.at(-1), v = l && t.timeStamp - l[0] < 80 && l[0] > b[0] ? (l[1] - b[1]) / (l[0] - b[0]) * 1000 : 0
    away = t.type !== 'touchcancel' && v > -300 && (now.y > innerHeight * .18 || v > 700 && now.y > 20); a = now; z = { x: 0, y: 0, k: 1, c: 0 }
    if (away) { e.style.pointerEvents = 'none'; const C = I && home(); if (C) { const k = C.width / I.width, o = e.parentNode.getBoundingClientRect(); z = { x: C.x - o.x - I.x * k, y: C.y - o.y - I.y * k, k, c: 1 } } else z = { x: now.x, y: innerHeight + 20, k: now.k, c: 0 } }
    s.p = 0; s.v = 0; s.go(1, clamp(Math.abs(v) / innerHeight, 0, 5))
  }; e.addEventListener('touchend', end); e.addEventListener('touchcancel', end)
}

// ---- A passage between its card and its page
/** The card that was tapped, until its page has come. */
export const leaving = (card, key) => { from = still.matches ? null : { card, key, text: card.querySelector('.text') } }
export function passing(stage) {
  const me = { card: from, land: null }, q = s => stage.querySelector(s), page = q('.reading'); from = null; stage._me = me; let ways = null, layer = null, done = null, sheet = null
  const s = spring(() => {
    const p = s.p; q('.leaf').style.opacity = ramp(p, 0, .45); const more = ramp(p, .35, .98); for (const e of page.querySelectorAll(':scope > .glow, :scope > .bar, :scope > .scroll')) e.style.opacity = more
    const t = q('.float'); if (t) { t.style.opacity = ramp(p, .6, 1); t.style.transform = `translateY(${px((1 - ramp(p, .5, 1)) * 24)})` }
    // The paragraphs around the passage close in on it from a little way off.
    if (sheet) for (const [e, y] of sheet.around) e.style.transform = p < 1 ? `translateY(${px((1 - p) * y)})` : ''
    if (ways) { const k = lerp(ways.k, 1, p); layer.style.color = `color-mix(in srgb, ${ways.ink} ${(ramp(p, .1, .6) * 100).toFixed(1)}%, ${ways.was})`; for (const w of ways.all) move(w.el, lerp(w.ax, w.bx, p), lerp(w.ay, w.by, p) - ways.up * k, k) }
  }, () => { home(); if (s.to === 0) done?.() })
  const home = () => { layer?.remove(); layer = ways = null; if (me.card) me.card.text.style.opacity = ''; sheet?.page.set('aloft', []); stage.classList.remove('passing') }
  /** Lifts the words off the card, or off the page, and says whether they could be. */
  const carry = () => {
    const t = me.card?.text; if (!t?.isConnected || !sheet) return false; const r = t.getBoundingClientRect(); if (!r.height || r.bottom < 60 || r.top > innerHeight - 60) return false; const a = wordsIn(t), g = sheet.page.range(...sheet.whole), text = sheet.page.paras[sheet.whole[0]].text.slice(sheet.whole[1], sheet.whole[2]); if (text !== t.textContent) return false
    const p = sheet.page.p[sheet.whole[0]].querySelector('.as') ?? sheet.page.p[sheet.whole[0]].firstChild, b = []; for (const m of text.matchAll(/[^\s—–-]+[—–-]*|[—–-]+/g)) b.push(spot(sheet.page.range(sheet.whole[0], sheet.whole[1] + m.index, sheet.whole[1] + m.index + m[0].length))); if (a.length !== b.length || !b[0] || b.at(-1).bottom < 40 || b[0].top > innerHeight || a.length > 260) return false
    layer = document.createElement('div'); layer.className = 'words'; q(':scope > .ghost').append(layer); const els = loose(layer, p, a), A = getComputedStyle(t), Z = getComputedStyle(p); ways = { up: els.up, k: parseFloat(A.fontSize) / parseFloat(Z.fontSize), was: A.color, ink: Z.color, all: a.map((w, i) => ({ el: els[i], ax: w.x, ay: w.y, bx: b[i].x, by: b[i].y })) }; t.style.opacity = 0; sheet.page.set('aloft', [sheet.whole]); return true
  }
  me.land = (sh, whole) => {
    if (sheet) return; sheet = { page: sh, whole, around: [] }; const el = sh.el, [n, z0, z1] = whole, t = me.card?.text
    // The passage is set on its page as it was on its card, line for line, so that it hardly has to move. Every character keeps its number.
    if (t?.isConnected && sh.paras[n].text.slice(z0, z1) === t.textContent) { const w = wordsIn(t), cut = i => { if (/\s/.test(sh.paras[n].text[i] ?? '')) lines[i] = '\n' }, lines = sh.paras[n].text.split(''); let k = 0; for (const m of t.textContent.matchAll(/[^\s—–-]+[—–-]*|[—–-]+/g)) { if (k && w[k].y > w[k - 1].y + 4) cut(z0 + m.index - 1); k++ } cut(z0 - 1); cut(z1); sh.shown = { [n]: lines.join('') }; sh.text.style.setProperty('--as', getComputedStyle(t).fontSize); sh.set('as', [whole]) }
    if (me.card?.text.isConnected && !still.matches) { // Its first line stays level with where it was, unless part of it would be out of sight there.
      const w = wordsIn(me.card.text)[0], b = sh.range(...whole).getBoundingClientRect(), o = el.getBoundingClientRect(); if (w) { const want = Math.max(o.top + 16, Math.min(w.y, innerHeight - 120 - b.height)), was = el.scrollTop, by = b.y - want; el.scrollTop += by; const short = by - (el.scrollTop - was); if (short < -1) { sh.text.style.paddingTop = 12 - short + 'px' } } }
    sh.p.forEach((e, i) => { if (Math.abs(i - whole[0]) < 12 && i !== whole[0]) sheet.around.push([e, i < whole[0] ? -28 : 28]) }); carry(); s.go(1)
  }
  /** Back into its card, when both are in sight; otherwise the page only fades. */
  me.back = end => { done = end; if (still.matches || way.stage || document.hidden) { stage.classList.add('fade'); return setTimeout(end, 260) } stage.classList.add('passing'); if (!ways) carry(); s.go(0) }
  if (still.matches) { stage.animate([{ opacity: 0 }, { opacity: 1 }], 180); return } s.p = 0; stage.classList.add('passing'); q('.leaf').style.opacity = 0; for (const e of page.querySelectorAll(':scope > .glow, :scope > .bar, :scope > .scroll, :scope > .float')) e.style.opacity = 0; setTimeout(() => { if (!sheet && s.to === 0 && !done) s.go(1) }, 400)
}

// ---- The page that follows the voice
const ease = (() => { const b = (t, a, c) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * c + t ** 3; return x => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 18; i++) { if (b(t, .4, .2) < x) lo = t; else hi = t; t = (lo + hi) / 2 } return b(t, 0, 1) } })()
/** Scrolls [el] to a place in 450 ms, setting out from wherever it is. A finger on the page stops it. */
export function glide(el, to) {
  const from = el.scrollTop, t0 = performance.now(), my = el._glide = {}; const step = now => { if (el._glide !== my || !el.isConnected) return; const t = clamp((now - t0) / 450); el.scrollTop = Math.round(lerp(from, to, ease(t))); if (t < 1) requestAnimationFrame(step); else el._glide = null }; requestAnimationFrame(step)
}
