//step welcome
await until(() => window.murmur?.app, 'start'); await see('Put Murmur on your Home Screen');
//shot 01-welcome
await tap('Use it in Safari instead'); await see('Add your first book');
//shot 02-empty
const t0 = performance.now(); await books('harbour-1.epub', 'harbour-2.epub', 'piata.epub'); await see('3 books'); return `added in ${Math.round(performance.now() - t0)} ms: ` + text()
//shot 03-library
await until(() => M.narrator.voice.state === 'ready', 'voice', 60000); return 'threads ' + await M.narrator.threads() + ' isolated ' + crossOriginIsolated
//step book
await tap(all('.fan').length ? all('.row .open')[0].textContent.trim() : M.app.books[0].title); await sleep(400);
//shot 04-series
