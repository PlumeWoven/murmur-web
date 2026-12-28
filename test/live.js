//wait 8
await until(() => window.murmur?.app?.books, 'start')
//step the published copy, at its own address
const base = location.pathname; await until(() => crossOriginIsolated, 'isolation', 20000); M.prefs.here = true; const A = await import(base + 'js/app.js'); await A.addFiles([new File([await (await fetch(base + 'test/harbour-1.epub')).blob()], 'h.epub')]); await until(() => M.narrator.voice.state === 'ready', 'voice', 45000); A.read(M.app.books[0].id); await until(() => P.playing && !P.preparing && P.position > 1500, 'sound', 20000); const s = document.querySelector('.spoken')?.textContent; P.pause(); return `threads ${await M.narrator.threads()}, “${s}”, icon ${(await fetch(base + 'icons/icon-180.png')).status}, manifest ${(await (await fetch(base + 'manifest.webmanifest')).json()).start_url}`
//shot live
