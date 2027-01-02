// The update button, against renew.py: nothing new, no connection, then a new version while a book plays and after a touch.
//wait 5
//step nothing new
await until(() => window.murmur?.app?.update, 'start'); await ready('harbour-1.epub'); await until(() => navigator.serviceWorker.controller, 'worker', 30000); window.first = self.FILES.version
dispatchEvent(new Event('pointerdown')); await tap('Settings'); await tap('Check for updates'); await see('You have the newest version'); find('Check for updates').scrollIntoView({ block: 'center' })
//shot latest
await fetch('/test/to-down'); await tap('Check for updates'); await see('couldn’t update'); find('Check for updates').scrollIntoView({ block: 'center' })
//shot failed
//step a new version
await fetch('/test/to-new'); const A = await import('/js/app.js'); await A.load(M.app.books[0].id); P.play(); await until(() => P.playing && !P.preparing, 'narration'); await sleep(1500); localStorage.was = JSON.stringify([self.FILES.version, P.position]); find('Check for updates').click()
//wait 6
await until(() => window.murmur?.app?.books, 'again'); const [v, at] = JSON.parse(localStorage.was); check(self.FILES.version !== v, 'another version'); check(M.app.books.length === 1, 'book kept'); const A = await import('/js/app.js'); await A.load(M.app.books[0].id); near(P.position, at, 4000, 'place kept')
await tap('Settings'); await tap('Check for updates'); await see('You have the newest version')
//step a version that waits
await fetch('/test/to-old'); dispatchEvent(new Event('pointerdown')); (await navigator.serviceWorker.getRegistration()).update(); await see('A new version is ready'); find('Update now').scrollIntoView({ block: 'center' })
//shot ready
window.stay = 1; find('Update now').click()
//wait 5
await until(() => window.murmur?.app?.books, 'again'); check(!window.stay && self.FILES.version === JSON.parse(localStorage.was)[0], 'stepped in')
