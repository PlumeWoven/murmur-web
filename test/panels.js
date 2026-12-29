// The panels that come up from the bottom: one stained grey, never see-through, moving in one piece; and the player's bar as wide as the one below it.
await until(() => window.murmur?.app?.books, 'start')
//step the bars are equally wide
await ready('harbour-1.epub', 'harbour-2.epub'); const A = window.A = await import('/js/app.js'); await A.play(M.app.books.find(b => b.title.includes('Lamp')).id); await until(() => P.playing && !P.preparing, 'sound', 30000); M.app.message = null; M.way.stage = null; M.draw(); await sleep(900); const a = document.querySelector('.mini').getBoundingClientRect(), b = document.querySelector('.tabs').getBoundingClientRect(); near(a.left, b.left, .6, 'left'); near(a.width, b.width, .6, 'width'); return Math.round(a.width) + ' wide'
//shot bars
A.raise(); M.draw(); await sleep(900); await tap('Speed, 1x'); await sleep(500)
//shot speed
await tap('1.25x'); check(P.speed === 1.25, 'speed'); P.setSpeed(1); await back(); await tap('Sleep'); await sleep(500)
//shot sleep
await back(); await tap('Chapters'); await sleep(500)
//shot chapters
const s = document.querySelector('.sheet'), c = getComputedStyle(s); check(c.backdropFilter === 'none' || !c.backdropFilter, 'no live blur'); check(s.style.getPropertyValue('--behind').includes('image'), 'the colours behind it'); check(document.querySelector('.app').scrollTop === 0 && document.querySelector('.veil').scrollTop === 0, 'nothing else scrolled'); await back(); await sleep(300); check(!document.querySelector('.sheet'), 'closed')
//step up and down in one go, playing
document.getElementById('calm').remove(); window.top_ = async (n, f) => { const t = [], t0 = performance.now(); f(); while (performance.now() - t0 < n) { await new Promise(requestAnimationFrame); const e = document.querySelector('.sheet'); t.push(e ? e.getBoundingClientRect().top : innerHeight) } return t.map(y => Math.min(y, innerHeight)) }
const up = await top_(600, () => find('Chapters').click()); check(up.every((y, i) => !i || y <= up[i - 1] + .5), 'only up'); check(new Set(up.map(Math.round)).size > 8, 'in steps small enough: ' + new Set(up.map(Math.round)).size)
const e = document.querySelector('.sheet'), ev = (t, y) => { const v = new Event(t, { bubbles: true, cancelable: true }), T = { clientX: 200, clientY: y }; v.touches = t === 'touchend' ? [] : [T]; v.changedTouches = [T]; e.dispatchEvent(v) }, y0 = e.getBoundingClientRect().top; ev('touchstart', 300); for (let y = 300; y <= 440; y += 10) { ev('touchmove', y); await new Promise(requestAnimationFrame) } near(e.getBoundingClientRect().top, y0 + 140, 1, 'follows the finger')
const down = await top_(330, () => ev('touchend', 440)); check(down.every((y, i) => !i || y >= down[i - 1] - .5), 'only down'); const seen = down.filter(y => y > y0 + 150 && y < innerHeight - 5); check(seen.length > 4, 'it slides away and does not vanish: ' + seen.length); check(!document.querySelector('.sheet'), 'gone'); return `${up.length} up, ${seen.length} seen on the way down`
//step a flick is enough, a small pull is not
const pull = async (to, step) => { find('Sleep').click(); await sleep(600); const e = document.querySelector('.sheet'), ev = (t, y) => { const v = new Event(t, { bubbles: true, cancelable: true }), T = { clientX: 200, clientY: y }; v.touches = t === 'touchend' ? [] : [T]; v.changedTouches = [T]; e.dispatchEvent(v) }, was = e.getBoundingClientRect().top; ev('touchstart', 300); for (let y = 300; y <= 300 + to; y += step) { ev('touchmove', y); await new Promise(requestAnimationFrame) } ev('touchend', 300 + to); await sleep(450); const n = document.querySelector('.sheet'); return n ? n.getBoundingClientRect().top - was : 'closed' }
near(await pull(40, 2), 0, .6, 'back in its place'); await back(); await sleep(350); check(await pull(80, 20) === 'closed', 'flicked away'); check(M.way.stage === 'player' && !M.way.sheet, 'the player stays'); P.pause()
//step over the reading page and the library
await tap('Read along'); await sleep(500); P.pause(); M.prefs.theme = 'Dark'; await sleep(200); await tap('Text settings'); await sleep(300)
//shot text
await back(); M.way.stage = null; M.way.page = false; M.draw(); await sleep(500); await tap('Recent'); await sleep(400)
//shot library
