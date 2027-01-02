await until(() => window.murmur?.app, 'start')
//step go
await ready('harbour-1.epub', 'harbour-2.epub'); const b = window.b = M.app.books[0]; (await import('/js/app.js')).read(b.id); await until(() => P.playing && !P.preparing && P.position > 2500, 'sound', 25000);
//shot reading
const r = (await import('/js/page.js')).reader, w = document.querySelector('.bands .word'); check(w, 'a word is marked'); const box = w.getBoundingClientRect(), [c, ms] = P.live(), ws = P.wordsOf(c); let k = 0; for (let j = 0; j < ws.length; j += 4) if (ws[j + 2] <= ms) k = j; const now = P.chunks[c].t.slice(ws[k], ws[k + 1]); check(box.width > 8 && box.height > 14, 'its box'); return `“${now}” in “${P.chunks[c].t.slice(0, 60)}”, ${all('.spoken').map(e => e.textContent + ' ' + getComputedStyle(e).color)}, soft ${all('.soft').length}`
//step a tap plays from there
const paras = [...document.querySelectorAll('.para p')], p = paras[4], q = p.getBoundingClientRect(); const ev = (t, x, y, target) => { const e = new Event(t, { bubbles: true, cancelable: true }), T = { clientX: x, clientY: y }; e.touches = t === 'touchend' ? [] : [T]; e.changedTouches = [T]; target.dispatchEvent(e) }; window.ev = ev; ev('touchstart', q.left + 60, q.top + 12, p); ev('touchend', q.left + 60, q.top + 12, p); await until(() => P.playing && !P.preparing, 'sound'); await sleep(500); const i = P.chunk, at = (await import('/js/page.js')).reader.following; const trace = `${Math.round(P.offset)}ms of ${P.length(i)}, following ${at}`; return `${trace}; now at ${i}: ${P.chunks[i].t.slice(0, 50)} — tapped: ${p.textContent.slice(0, 50)}`
//step a hold chooses words
P.pause(); await sleep(300); const p = document.querySelector('.para.now p'), n = new Range(); put(n, p, 5, 6); const a = n.getBoundingClientRect(); put(n, p, 25, 26); const z = n.getBoundingClientRect(); ev('touchstart', a.left + 2, a.top + 8, p); await sleep(420); ev('touchmove', z.left + 2, z.top + 8, p); ev('touchend', z.left + 2, z.top + 8, p); await see('Look up'); const k = (await import('/js/page.js')).reader.picked; return JSON.stringify(k)
//shot picked
await tap('Highlight'); await sleep(200); check(M.app.marks.length === 1, 'kept'); await see('Highlighted'); check(document.querySelector('.marked')?.textContent === 'set the light on the wall' || all('.marked').map(e => e.textContent).join('') === 'set the light on the wall', 'coloured'); check(document.querySelector('.para.now p').textContent.startsWith('She set the light on the wall and sat'), 'text whole');
//step a note
const p = document.querySelector('.para.now p'), n = new Range(); put(n, p, 5, 6); const a = n.getBoundingClientRect(); ev('touchstart', a.left + 2, a.top + 8, p); await sleep(420); ev('touchend', a.left + 2, a.top + 8, p); await tap('Note'); await sleep(400); await type('textarea', 'A thought'); await tap('Done'); await until(() => M.app.marks.some(m => m.note === 'A thought'), 'the note to be kept', 3000); await sleep(200); check(document.querySelector('.margin'), 'note in the margin')
//shot noted
//step looking up
const p = document.querySelector('.para.now p'), t = p.textContent, w = t.match(/\b(light|wall|cups|bread|morning)\b/), n = new Range(); put(n, p, w.index, w.index + 2); const a = n.getBoundingClientRect(); ev('touchstart', a.left + 4, a.top + 8, p); await sleep(420); ev('touchend', a.left + 4, a.top + 8, p); await tap('Look up'); await until(() => document.querySelector('.means'), 'meaning'); await until(() => /so far/.test(text()), 'met before'); return w[0] + ': ' + document.querySelector('.means li').textContent
//shot lookup
await back(); await tap('Picture'); await until(() => document.querySelector('.frame img'), 'picture');
//shot picture
await back(); await tap('Text settings'); await tap('Sepia'); await sleep(200);
//shot textsheet
await back(); await sleep(150);
//shot sepia
await tap('Search this book'); await type('.sheet input', 'the harbour'); await until(() => document.querySelector('.hit'), 'lines');
//shot find
