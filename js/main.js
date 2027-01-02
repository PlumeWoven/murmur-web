// Starts Murmur, keeps the back gesture and the page in step, and makes it work without the internet.
import { h, render, icon } from './ui.js'
import { app, way, toast, draw, draws, begin, prefs, isDark, player, narrator, say, lower } from './app.js'
import { whole, behind, sample } from './view.js'
import { shape, wav, rate, silence } from './sound.js'
import { pauseAfter } from './core.js'
import { tr } from './words.js'
import { startSync } from './sync.js'

const root = document.getElementById('murmur'), paint = document.querySelector('meta[name=theme-color]')
const phone = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
/** In Safari itself, the first thing to do is to put Murmur on the Home Screen, as books added in Safari would stay behind there. */
const welcome = () => h('div.app', {}, h('main.page.welcome', {}, h('img', { src: 'icons/icon-192.png', alt: '', width: 96, height: 96 }), h('h1', {}, tr('Put Murmur on your Home Screen')), h('p.by', {}, tr('It then opens like any other app, works without the internet, and keeps your books.')),
  h('ol', {}, [['share', tr('Tap the Share button in Safari. It may be behind the ⋯ button.')], ['add', tr('Choose Add to Home Screen, then Add.')], ['books', tr('Open Murmur from its new icon and add your books there.')]].map(([i, t]) => h('li', {}, icon(i, 24), h('span', {}, t)))), h('button.plain', { type: 'button', onclick: () => prefs.here = true }, tr('Use it in Safari instead')), h('p.note', {}, tr('Books added in Safari stay in Safari.')), h('div.segments', {}, ['ENGLISH', 'ROMANIAN'].map(l => h('button', { type: 'button', class: prefs.language === l ? 'on' : 'off', onclick: () => prefs.language = l }, l === 'ENGLISH' ? 'English' : 'Română')))))

// Each thing that lies over another is a step back in the browser's history, so the back swipe closes the top one.
const depth = () => way.shelf.length * (way.tab === 0) + !!(way.stage || way.passage) + (way.stage === 'player' && way.page) + !!way.sheet + !!(way.menu || way.ask); let steps = 0, own = 0
function follow() { const d = depth(); while (steps < d) history.pushState({ steps: ++steps }, ''); if (steps > d && !own) { own = 1; history.go(d - steps); steps = d } }
addEventListener('popstate', () => { if (own) { own = 0; follow(); return } steps = Math.max(0, steps - 1); if (way.menu || way.ask) way.menu = way.ask = null; else if (way.sheet) way.sheet = null; else if (way.passage) way.passage = null; else if (way.stage) lower(); else if (way.shelf.length) way.shelf.pop(); draw() })
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && steps) { e.preventDefault(); return history.back() } if (e.target.closest('input, textarea, button, a, canvas') || !player.book || e.metaKey || e.ctrlKey || way.sheet) return
  const f = { ' ': () => player.toggle(), ArrowLeft: () => player.skip(-1000 * prefs.skipBack), ArrowRight: () => player.skip(1000 * prefs.skipForward) }[e.key]; if (f) { e.preventDefault(); f() }
})

draws(() => { document.documentElement.dataset.dark = isDark() ? '1' : ''; const v = phone && !installed && !prefs.here ? welcome() : whole(); render(root, v); follow(); const c = behind(); if (paint.content !== c) paint.content = c })

// ---- A few spoken lines for trying out the voice. They change with the sliders while they play.
const lines = ['It was late when the old captain came down the stairs.', 'He had a letter in his hand, and he would not say who had sent it.', '“Read it,” he whispered.'], el = new Audio(); let raw = null, turn = 0, url
el.onended = () => { if (app.sample === 'playing') sample.stop() }
const put = at => { const n = raw.map((p, i) => [p, new Float32Array(rate * pauseAfter(prefs.pauses, lines[i], false, false) / 1000)]).flat(), all = new Float32Array(n.reduce((s, p) => s + p.length, 0)); let o = 0; el.loop = false; for (const p of n) { all.set(p, o); o += p.length } URL.revokeObjectURL(url); url = el.src = URL.createObjectURL(wav([Int16Array.from(shape(all, prefs.depth, prefs.warmth), v => Math.max(-1, Math.min(1, v)) * 32767)])); if (at) el.currentTime = at; return el.play() }
let soon; sample.tune = () => { if (app.sample === 'playing') { clearTimeout(soon); soon = setTimeout(() => app.sample === 'playing' && put(el.currentTime).catch(() => { }), 120) } }
sample.stop = () => { if (app.sample === 'off') return; turn++; el.pause(); app.sample = 'off'; draw() }
sample.toggle = async () => {
  if (app.sample !== 'off') return sample.stop(); player.pause(); const my = ++turn; app.sample = 'preparing'; draw(); el.loop = true; el.src = silence; el.play().catch(() => { })
  try { if (!raw) { const r = []; for (const l of lines) r.push(await narrator.speak(l)); raw = r } if (my !== turn) return; app.sample = 'playing'; draw(); await put(0) } catch (e) { if (my === turn && e?.name !== 'AbortError') { app.sample = 'off'; say(e instanceof narrator.Trouble ? e.message : tr('The sample couldn’t be played.')) } }
}

await begin(); draw(); startSync()
self.murmur = { app, way, player, narrator, prefs, draw }

// ---- Without the internet, and with all of the phone's speed
if ('serviceWorker' in navigator && !location.search.includes('plain')) {
  let used = false; addEventListener('pointerdown', () => used = true, { once: true })
  // A new version steps in by itself, but never under someone's hands: only while Murmur has just been opened and nothing has been touched yet.
  let touched = false, left = 0, asked = false, looked = Date.now(); addEventListener('pointerdown', () => touched = true)
  const step = (reg, first) => { asked = true; navigator.serviceWorker.addEventListener('controllerchange', () => { first?.(); player.save(); location.reload() }, { once: true }); reg.waiting.postMessage('now') }
  const renew = reg => { if (reg.waiting && navigator.serviceWorker.controller && app.update && !['checking', 'getting'].includes(app.update.state)) tell('ready'); if (asked || touched || !reg.waiting || !navigator.serviceWorker.controller || document.hidden || player.playing || app.importing || app.downloads.length || way.sheet || narrator.voice.state === 'getting') return; step(reg) }
  // The button in the settings: looks for a new version, fetches it and steps into it, whatever has been touched.
  const tell = state => { app.update.state = state; draw() }, within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('too slow')), ms))])
  const fetched = w => new Promise((yes, no) => { const see = () => w.state === 'installing' || (w.state === 'redundant' ? no(Error('not fetched')) : yes()); w.addEventListener('statechange', see); see() })
  const update = async reg => {
    if (['checking', 'getting'].includes(app.update.state)) return; const had = !!reg.waiting; tell('checking')
    try {
      try { await within(reg.update(), 20_000) } catch (e) { if (!had) throw e }
      if (reg.installing) { tell('getting'); await within(fetched(reg.installing), 90_000) }
      if (!reg.waiting) return tell('latest'); tell('getting'); player.pause(); step(reg, () => sessionStorage.renewed = 1)
      setTimeout(() => tell('failed'), 15_000)
    } catch (e) { console.info(e); tell('failed') }
  }
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    app.update = { state: 'idle', go: () => update(reg) }; draw(); if (sessionStorage.renewed) { delete sessionStorage.renewed; toast(tr('Murmur is updated')) }
    renew(reg); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') renew(reg) }) })
    document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); return } if (Date.now() - left > 300_000) { touched = false; renew(reg) } if (Date.now() - looked > 1_800_000) { looked = Date.now(); reg.update().catch(() => { }) } })
  }, e => console.warn(e))
  // The first visit has no helper yet; with it, the voice may use several parts of the processor at once.
  navigator.serviceWorker.ready.then(async () => { if (!navigator.serviceWorker.controller) await new Promise(y => navigator.serviceWorker.addEventListener('controllerchange', y, { once: true })); if (!crossOriginIsolated && !sessionStorage.again && !used && !player.playing && narrator.voice.state !== 'getting') { sessionStorage.again = 1; location.reload() } })
}
