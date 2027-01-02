// What the phone shows while locked: the whole cover on a black square, kept from chapter to chapter and made anew for another book.
await until(() => window.murmur?.app, 'start')
//step a black square
await ready('harbour-1.epub', 'harbour-2.epub'); const A = await import('/js/app.js'); const Y = await import('/js/player.js'); window.A = A; window.Y = Y; await A.load(M.app.books[0].id); P.play(); await until(() => navigator.mediaSession.metadata?.artwork.length, 'artwork')
P.pause(); const a = navigator.mediaSession.metadata.artwork[0]; check(a.sizes === '1000x1000', 'size ' + a.sizes); const i = new Image(); i.src = a.src; await i.decode(); check(i.width === 1000 && i.height === 1000, 'square')
const c = document.createElement('canvas'); c.width = c.height = 1000; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const sum = (...p) => { const d = x.getImageData(...p, 1, 1).data; return d[0] + d[1] + d[2] }
check([[2, 2], [997, 2], [2, 997], [997, 997], [500, 20], [500, 980], [20, 500], [980, 500]].every(p => sum(...p) < 8), 'black edges'); check([[500, 70], [500, 930]].some(p => sum(...p) > 30), 'cover reaches 90%')
document.body.insertAdjacentHTML('beforeend', `<div id=lockshot style="position:fixed;inset:0;z-index:9999;background:#222"><img style="width:90%;margin:60px 5%;border-radius:24px" src="${a.src}"></div>`); await sleep(300)
//shot lock
document.getElementById('lockshot').remove(); const one = await Y.artwork.of(M.app.books[0]), again = await Y.artwork.of(M.app.books[0]), two = await Y.artwork.of(M.app.books[1]); check(one === again && one !== two, 'kept, and another for another book')
