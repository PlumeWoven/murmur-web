// What the player lies on: black unless chosen otherwise, at rest, on the way and behind the phone's clock; the settings change it at once.
await until(() => window.murmur?.app, 'start')
//step black from the start
await ready('harbour-1.epub', 'harbour-2.epub'); const A = await import('/js/app.js'); await A.load(M.app.books[0].id); M.app.message = null; M.draw(); await sleep(300); window.look = () => ['.wash', '.tint'].map(s => { const c = getComputedStyle(document.querySelector('.flight ' + s)); return [c.backgroundColor, c.backgroundImage !== 'none'] }).concat([document.querySelector('meta[name=theme-color]').content]); window.hex = c => '#' + c.match(/\d+/g).slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('')
//shot bar
await tap('Open player'); await sleep(900); const l = look(); check(l[0][0] === 'rgb(0, 0, 0)' && !l[0][1] && l[1][0] === 'rgb(0, 0, 0)' && !l[1][1] && l[2] === '#000000', 'black everywhere: ' + JSON.stringify(l))
//shot black
window.finger = (el, t, x, y) => { const e = new Event('touch' + t, { bubbles: true, cancelable: true }), T = { clientX: x, clientY: y }; e.touches = t === 'end' ? [] : [T]; e.changedTouches = [T]; el.dispatchEvent(e) }; const h = document.querySelector('.what h1'); finger(h, 'start', 200, 100); finger(h, 'move', 200, 110); finger(h, 'move', 200, 380); await sleep(150)
//shot black-half
const h = document.querySelector('.what h1'); finger(h, 'move', 200, 700); await sleep(150)
//shot black-low
finger(document.querySelector('.what h1'), 'end', 200, 100); await sleep(900); if (M.way.stage !== 'player') { await tap('Open player'); await sleep(900) } await tap('Speed, 1x'); await sleep(500)
//shot black-sheet
await back(); await sleep(300)
//step the cover's light
M.prefs.playerBack = 'Cover'; await sleep(200); const l = look(), b = M.app.books.find(b => P.isOpen(b.id)); check(l[0][1] && l[1][1] && l[2] === b.top, 'the cover again: ' + JSON.stringify(l))
//shot cover
//step the cover's colour
M.prefs.playerBack = 'Accent'; await sleep(200); const l = look(), b = M.app.books.find(b => P.isOpen(b.id)), want = '#' + b.color.toString(16).padStart(6, '0'); check(!l[0][1] && hex(l[0][0]) === want && !l[1][1] && hex(l[2].startsWith('#') ? 'rgb(' + [1, 3, 5].map(i => parseInt(l[2].slice(i, i + 2), 16)).join() + ')' : l[2]) === want, `${want}: ` + JSON.stringify(l))
//shot accent
await back(); await sleep(700); await tap('Settings'); await sleep(300); check(JSON.parse(localStorage.prefs).playerBack === 'Accent', 'kept')
//step chosen in the settings
await tap('Black'); await sleep(600); check(M.prefs.playerBack === 'Black', 'chosen')
//shot settings
M.prefs.language = 'ROMANIAN'; await sleep(600); check(text().includes('Fundalul playerului') && text().includes('Copertă'), 'in Romanian')
//shot settings-ro
M.prefs.language = 'ENGLISH'; await tap('Library'); await sleep(200)
