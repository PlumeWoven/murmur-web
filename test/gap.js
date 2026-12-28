await until(() => window.murmur?.app, 'start')
//step go
await ready('harbour-1.epub'); const b = M.app.books[0]; (await import('/js/app.js')).play(b.id); await until(() => P.times?.done[7], 'some narration', 30000); const el = document.querySelector('audio'), g = []; let e = 0; for (const k of ['ended', 'playing', 'loadedmetadata', 'canplay']) el.addEventListener(k, () => { if (k === 'ended') { e = performance.now(); g.push('|') } else g.push(k[0] + Math.round(performance.now() - e)) }); 
P.pause(); P.seek(0, 0); P.play(); for (let i = 0; i < 4; i++) { await until(() => !P.preparing && el.duration > 3 && !el.loop, 'file'); await sleep(300); P.skip((el.duration - el.currentTime) * 1000 - 4600); await sleep(5600) } P.pause(); return g.join(' ')
