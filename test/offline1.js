await until(() => window.murmur?.app, 'start')
//wait 6
//step service worker
await until(() => window.murmur?.app?.books, 'start');
check('serviceWorker' in navigator, 'service workers exist here'); await ready('harbour-2.epub'); await until(() => navigator.serviceWorker.controller, 'worker in charge', 30000); return 'isolated ' + crossOriginIsolated + ', threads ' + await M.narrator.threads() + ', caches ' + await caches.keys()
//step whole book
const A = await import('/js/app.js'), b = M.app.books[0], t = performance.now(); (A.download ?? A.downloads?.start)(b.id); await until(() => b.done === b.count, 'whole book', 45000); return `${b.count} passages, ${Math.round(b.duration / 1000)} s of sound in ${Math.round(performance.now() - t)} ms`
//wait 3
