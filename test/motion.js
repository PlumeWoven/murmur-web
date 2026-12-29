// The player grows out of the bar and goes back into it, under a finger too; the reading page comes and goes beneath it; a passage travels from its card and home again.
await until(() => window.murmur?.app, 'start')
//step the bar becomes the player
await ready('harbour-1.epub', 'harbour-2.epub'); const A = await import('/js/app.js'); await A.load(M.app.books[0].id); await until(() => document.querySelector('.mini .cover img')?.naturalWidth, 'bar'); M.app.message = null; M.draw(); await sleep(200)
window.box = s => document.querySelector(s)?.getBoundingClientRect(); window.finger = (el, t, x, y) => { const e = new Event('touch' + t, { bubbles: true, cancelable: true }), T = { clientX: x, clientY: y }; e.touches = t === 'end' ? [] : [T]; e.changedTouches = [T]; el.dispatchEvent(e); return e }
window.up = () => document.documentElement.dataset.up; const m = window.mini = box('.mini'), c = window.small = box('.mini .cover img')
const seen = []; document.querySelector('.mini .open').click(); const t0 = performance.now(); while (performance.now() - t0 < 900) { await new Promise(requestAnimationFrame); const p = document.querySelector('.flight .player'); if (p?.style.clipPath) seen.push([performance.now() - t0, parseFloat(p.style.clipPath.slice(6))]) }
check(M.way.stage === 'player', 'open'); check(seen.length > 8, 'it moves: ' + seen.length); check(seen[0][1] > m.y * .7, 'from the bar: ' + seen[0][1]); check(seen.every((s, i) => !i || s[1] <= seen[i - 1][1] + .5), 'one way'); const f = document.querySelector('.flight'); check(!f.classList.contains('flying'), 'at rest'); check(!f.querySelector('.ghost').childNodes.length && !f.querySelector('.player').style.clipPath && !f.querySelector('h1').style.opacity, 'nothing left behind'); return `${seen.length} frames, ${Math.round(seen.at(-1)[0] - seen[0][0])} ms`
//shot open
//step a long title keeps to the bar
const b = M.app.books[0], was = b.title; M.way.stage = null; b.title = 'The Lamp at the Harbour and Other Stories of the Sea'; M.draw(); await sleep(700); check(box('.mini').right <= innerWidth - 19 && box('.tabs').right <= innerWidth - 19, 'within the page: ' + box('.mini').right); b.title = was; document.querySelector('.mini .open').click(); await sleep(900)
//step under a finger, stop by stop
const h = document.querySelector('.player .what h1'); finger(h, 'start', 200, 100); finger(h, 'move', 200, 110); finger(h, 'move', 200, 111); window.h1 = h; window.to = p => finger(h1, 'move', 200, 110 + (1 - p) * mini.y)
to(.75)
//shot p75
to(.5)
//shot p50
to(.3)
//shot p30
to(.12)
//shot p12
to(.04)
//shot p04
to(0); await sleep(50); const c = box('.flight .art img'), w = document.querySelector('.words span').getBoundingClientRect(); const k = document.querySelector('.flight .art img').style.clipPath.split('round')[0].match(/[\d.]+/g).map(Number).concat(0), s = c.width / document.querySelector('.flight .art img').offsetWidth; near(c.width - 2 * (k.length > 2 ? k[1] : k[0]) * s, small.width, 1.5, 'cover as wide as in the bar'); near(c.x + c.width / 2, small.x + small.width / 2, 1, 'and where it was'); const n = document.querySelector('.mini .name'), r = new Range(); r.setStart(n.firstChild, 0); r.setEnd(n.firstChild, 3); const q = r.getBoundingClientRect(), z = new Range(); z.selectNodeContents(document.querySelector('.words span')); const y = z.getBoundingClientRect(); near(y.x, q.x, .6, 'title x'); near(y.y, q.y, .8, 'title y'); near(y.width / q.width, 1, .05, 'title size')
//shot p00
//step let go, it goes to the nearer end
to(.8); await sleep(150); finger(h1, 'end', 200, 300); await sleep(900); check(M.way.stage === 'player', 'stays open'); check(!document.querySelector('.flying'), 'at rest'); const h = document.querySelector('.player .what h1'); finger(h, 'start', 200, 100); finger(h, 'move', 200, 110); finger(h, 'move', 200, 130 + mini.y * .7); await sleep(150); finger(h, 'end', 200, 600); await until(() => !up(), 'home', 1500); await sleep(50); check(!M.way.stage, 'closed'); check(!document.querySelector('.flight'), 'gone at once'); check(getComputedStyle(document.querySelector('.mini')).visibility === 'visible', 'the bar is back'); await sleep(300)
//step pulled up from the bar
const b = document.querySelector('.mini .name'); finger(b, 'start', 200, 700); finger(b, 'move', 200, 688); finger(b, 'move', 200, 684); await until(() => document.querySelector('.flight.flying'), 'the player comes along'); finger(b, 'move', 200, 688 - mini.y * .6); await sleep(150); check(!M.way.stage, 'not yet open'); finger(b, 'end', 200, 300); await until(() => M.way.stage === 'player' && !document.querySelector('.flying'), 'open', 1500); await sleep(400)
//step turned round half way
await tap('Close player'); await sleep(90); const a = box('.flight .player'); M.way.stage = 'player'; M.draw(); await sleep(900); check(M.way.stage === 'player' && !document.querySelector('.flying'), 'open again'); await sleep(300)
//step to the text, and back to it
await tap('Read along'); await sleep(120); check(document.querySelector('.reading') && document.querySelector('.flying'), 'the page comes while the player goes'); near(parseFloat(document.querySelector('.ghost .like').style.top), box('.low').y, 1, 'to its own bar');
//shot reading-comes
await until(() => !up(), 'player down'); await sleep(200); check(M.way.stage === 'reading', 'reading'); check(getComputedStyle(document.querySelector('.low')).visibility === 'visible', 'its bar');
//shot reading
document.querySelector('.low .open').click(); await sleep(900); check(M.way.stage === 'player' && M.way.page && document.querySelector('.reading'), 'the player over the text'); await back(); await sleep(700); check(M.way.stage === 'reading' && !up(), 'back is the text'); await back(); await sleep(400); check(!M.way.stage && !document.querySelector('.reading'), 'and then the library'); P.pause()
//step the bar pulled down puts the book away
const b = document.querySelector('.mini .name'); finger(b, 'start', 200, 700); finger(b, 'move', 200, 712); finger(b, 'move', 200, 720); await sleep(100); finger(b, 'end', 200, 720); await sleep(400); check(P.book, 'a little is nothing'); finger(b, 'start', 200, 700); finger(b, 'move', 200, 712); finger(b, 'move', 200, 760); finger(b, 'end', 200, 760); await sleep(400); check(!P.book && !document.querySelector('.mini'), 'put away'); await tap('Undo'); await until(() => document.querySelector('.mini'), 'back again')
//step a passage goes from its card to its page
await tap('Discover'); await until(() => document.querySelectorAll('.card').length > 0, 'passages'); await sleep(300); window.card = document.querySelector('.card'); window.y0 = card.querySelector('.text').getBoundingClientRect().y; card.click(); let most = 0, bare = 0; const t0 = performance.now(); while (performance.now() - t0 < 700) { await new Promise(requestAnimationFrame); most = Math.max(most, document.querySelectorAll('.of .words span').length); if (document.querySelector('.aloft') && !document.querySelector('.of .words')) bare++; if (performance.now() - t0 > 100) M.draw() } check(!bare, 'the words are never missing: ' + bare); check(most > 3, 'word by word'); const T = card.querySelector('.text'), lines = (n, root) => { const y = [], r = new Range(), w = document.createTreeWalker(root, 4); let k; while ((k = w.nextNode())) for (const m of k.data.matchAll(/\S+/g)) { r.setStart(k, m.index); r.setEnd(k, m.index + m[0].length); y.push(Math.round([...r.getClientRects()].find(b => b.width > .5).y)) } return y.map((v, i) => i && v > y[i - 1] + 4 ? 1 : 0).join('') }; check(lines(0, T) === lines(0, document.querySelector('.as')), 'the same lines as on the card: ' + lines(0, T) + ' ' + lines(0, document.querySelector('.as'))); check(!document.querySelector('.of .words'), 'and then as text'); check(!document.querySelector('.aloft'), 'whole'); check(!card.querySelector('.text').style.opacity, 'the card has it back'); return most + ' words'
//shot passage
M.way.passage = null; M.draw(); await sleep(90); const n = document.querySelectorAll('.of .words span').length;
//shot passage-goes
check(!document.querySelector('.of'), 'gone'); check(!card.querySelector('.text').style.opacity, 'the card has it')
