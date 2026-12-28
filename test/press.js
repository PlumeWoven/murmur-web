// A press answers on what is pressed and nowhere else, and Murmur is still when nothing happens.
await until(() => window.murmur?.app, 'start')
//wait 5
//step pressed on the page
await ready('harbour-1.epub'); const A = await import('/js/app.js'); await A.load(M.app.books[0].id); await sleep(800); check(document.querySelector('.app.open'), 'a book is at hand')
document.getElementById('calm')?.remove()
//press 200 600
const lit = all('.app, .under, .page, .foot').filter(shown).filter(e => getComputedStyle(e).opacity !== '1' || getComputedStyle(e).scale !== 'none').map(e => e.className); window.seen = [document.querySelector('.app').matches(':active'), lit]
//release 200 600
check(seen[0], 'really pressed'); check(!seen[1].length, 'the whole page answers: ' + seen[1])
//step pressed on a book
//press 200 270
window.row = [document.querySelector('.row .open').matches(':active'), getComputedStyle(document.querySelector('.row .open')).opacity, getComputedStyle(document.querySelector('.app')).opacity]
//release 200 270
check(row[0], 'the row is pressed'); check(+row[1] < 1, 'it answers'); check(row[2] === '1', 'only it'); await until(() => M.way.shelf.length, 'and opens')
//step still when idle
await sleep(1500); let n = 0; const f = window.requestAnimationFrame; window.requestAnimationFrame = g => { n++; return f(g) }; let m = 0; const o = new MutationObserver(l => m += l.length); o.observe(document.getElementById('murmur'), { subtree: true, childList: true, attributes: true, characterData: true }); await sleep(3000); window.requestAnimationFrame = f; o.disconnect(); check(n < 8, 'frames asked for: ' + n); check(m < 8, 'changes: ' + m); return `${n} frames, ${m} changes in 3 s`
