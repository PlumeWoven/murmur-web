await until(() => window.murmur?.app, 'start')
//step go
await ready('harbour-1.epub'); (await import('/js/app.js')).play(M.app.books[0].id); await until(() => P.times?.done[14], 'narration', 40000); const el = document.querySelector('audio'); let wrong = [], r = 26; 
for (let i = 0; i < 28; i++) { r = (r * 31 + 11) % 97; const c = r % 14, end = i % 3 !== 1; if (end && el.duration > 1 && !el.loop) { P.skip((el.duration - el.currentTime) * 1000 - 5 - 45 * (i % 2)); await sleep(20 + r) } P.jump(c); await until(() => !P.preparing, 'sound', 5000); await sleep(350); const [at] = P.live(); if (at !== c) wrong.push(`${i}: asked ${c}, at ${at}`) } P.pause(); check(!wrong.length, wrong.join('; ')); return '28 jumps right'
