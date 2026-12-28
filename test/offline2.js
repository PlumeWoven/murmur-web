await until(() => window.murmur?.app?.books, 'start')
//step opened without the server
let off = false; try { await fetch('/nothing', { cache: 'no-store' }) } catch { off = true } check(off, 'really offline'); const b = M.app.books[0]; await (await import('/js/app.js')).stuff(b.id); check(b?.done === b?.count, 'whole book kept'); check((await document.fonts.load('16px Literata')).length, 'fonts'); await until(() => M.narrator.voice.state === 'ready', 'voice from the device', 15000); (await import('/js/app.js')).read(b.id); await until(() => P.playing && !P.preparing && P.position > 1200, 'sound'); P.pause(); return `isolated ${crossOriginIsolated}, ${P.position} ms in, ${(await (await import('/js/lexicon.js')).lookUp('lamp')).meanings[0].text}`
//shot offline
