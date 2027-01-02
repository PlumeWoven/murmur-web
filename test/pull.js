// A book's page pulled down goes back into the cover it came from, comes back if let go early, and scrolls as ever.
await until(() => window.murmur?.app, 'start')
//step follows the finger
await ready('harbour-1.epub', 'harbour-2.epub', 'piata.epub'); M.app.message = null; M.draw(); window.finger = (el, t, x, y) => { const e = new Event('touch' + t, { bubbles: true, cancelable: true }), T = { clientX: x, clientY: y }; e.touches = t === 'end' ? [] : [T]; e.changedTouches = [T]; el.dispatchEvent(e); return e }
window.pushed = () => [...document.querySelectorAll('.pushed')].find(e => !e._leaving); window.open1 = async s => { document.querySelector(s).click(); await until(() => pushed()?.querySelector('.top > .cover img')?.naturalWidth, 'page'); await sleep(400) }
window.sel = ['.lead .open', '.row[data-book] .open'].find(s => document.querySelector(s)); window.home = document.querySelector(sel + ' .cover img').getBoundingClientRect(); await open1(sel); const n = history.length, h = pushed().querySelector('h1')
finger(h, 'start', 200, 300); check(finger(h, 'move', 200, 303).defaultPrevented, 'taken from the scrolling'); finger(h, 'move', 200, 312); finger(h, 'move', 210, 512); const r = pushed().getBoundingClientRect(); check(r.y > 150 && r.width < innerWidth * .96, 'down and smaller ' + r.y + ' ' + r.width)
//shot held
const h = pushed().querySelector('h1'); await sleep(100); finger(h, 'move', 205, 350); await sleep(100); finger(h, 'end', 205, 350); await sleep(900); check(pushed() && !pushed().style.transform && !pushed().style.clipPath && M.way.shelf.length === 1, 'back in place, nothing left behind')
//step into its cover
const h = pushed().querySelector('h1'), e = pushed(); finger(h, 'start', 200, 300); finger(h, 'move', 200, 310); finger(h, 'move', 200, 560); await sleep(100); let last = null; finger(h, 'end', 200, 560); const t = performance.now(); let mid = false; while (e.isConnected && performance.now() - t < 2000) { const c = e.querySelector('.top > .cover img').getBoundingClientRect(); if (c.width) last = c; await new Promise(requestAnimationFrame) }
near(last.x, home.x, 3, 'x'); near(last.y, home.y, 3, 'y'); near(last.width, home.width, 3, 'width'); check(!M.way.shelf.length && !pushed(), 'closed'); await sleep(300); check(!document.querySelector('main.page:not([hidden])').inert, 'the library answers'); return Math.round(performance.now() - t - 300) + ' ms'
//shot home
//step half way in
await open1(sel); const h = pushed().querySelector('h1'); finger(h, 'start', 200, 300); finger(h, 'move', 200, 310); finger(h, 'move', 200, 560); await sleep(100); finger(h, 'end', 200, 560); await sleep(90); window.e1 = pushed(); window.keep = [e1.style.transform, e1.style.clipPath]
await until(() => !pushed(), 'closed', 2000); await open1(sel); pushed().classList.add('pulling'); [pushed().style.transform, pushed().style.clipPath] = keep
//shot half
pushed().classList.remove('pulling'); pushed().style.cssText = ''; await back(); await until(() => !document.querySelector('.pushed'), 'closed')
//step a list long scrolled, a flick, sideways and up
await open1(sel); const e = pushed(), h = e.querySelector('h1'); e.scrollTop = 120; await sleep(50); finger(h, 'start', 200, 300); check(!finger(h, 'move', 200, 320).defaultPrevented, 'scrolls when not at the top'); finger(h, 'end', 200, 320); e.scrollTop = 0; await sleep(50); finger(h, 'start', 200, 300); check(!finger(h, 'move', 200, 290).defaultPrevented, 'scrolls up'); finger(h, 'end', 200, 290); finger(h, 'start', 200, 300); check(!finger(h, 'move', 230, 305).defaultPrevented, 'sideways is not it'); finger(h, 'end', 230, 305); check(!e.style.transform, 'still')
finger(h, 'start', 200, 300); for (const y of [310, 330, 360]) { finger(h, 'move', 200, y); await sleep(16) } finger(h, 'end', 200, 360); await until(() => !pushed(), 'a flick closes it', 2000)
//step cover out of sight
await open1(sel); const id = M.way.shelf[0].book; for (const x of document.querySelectorAll(`[data-book="${id}"]`)) x.setAttribute('data-book', 'x' + id); const h = pushed().querySelector('h1'); finger(h, 'start', 200, 300); finger(h, 'move', 200, 310); finger(h, 'move', 200, 560); await sleep(100); finger(h, 'end', 200, 560); await until(() => !pushed(), 'slides away', 2000); for (const x of document.querySelectorAll(`[data-book="x${id}"]`)) x.setAttribute('data-book', id); await sleep(200)
//step back still works, and the phone's own step back counts right
await open1(sel); await tap('Back'); await until(() => !document.querySelector('.pushed'), 'gone sideways', 2000); await open1(sel); await back(); await until(() => !document.querySelector('.pushed'), 'gone by the step back', 2000); check(!M.way.shelf.length, 'library')
