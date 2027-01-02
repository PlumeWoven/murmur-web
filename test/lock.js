// What the phone shows while locked: the cover alone, the cover in greys on black, or none; kept from chapter to chapter and made anew for another book.
await until(() => window.murmur?.app, 'start')
//step the cover alone
await ready('harbour-1.epub', 'harbour-2.epub'); const A = await import('/js/app.js'); const Y = await import('/js/player.js'); window.Y = Y; await A.load(M.app.books[0].id); P.play(); await until(() => navigator.mediaSession.metadata?.artwork.length, 'artwork'); P.pause()
window.seenArt = async () => { const a = navigator.mediaSession.metadata.artwork[0], i = new Image(); i.src = a.src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [i, (...p) => [...x.getImageData(...p, 1, 1).data]] }
window.edges = [[2, 2], [997, 2], [2, 997], [997, 997], [500, 20], [500, 980], [20, 500], [980, 500]]
const [a, at] = await seenArt(); near(a.width / a.height, M.app.books[0].ratio, .01, 'its own shape'); check(a.height === 1000, 'large'); const d = at(a.width / 2, 20); check(Math.max(...d.slice(0, 3)) - Math.min(...d.slice(0, 3)) > 40, 'cover to the edge, in colour ' + d)
const one = await Y.artwork.of(M.app.books[0]), again = await Y.artwork.of(M.app.books[0]), two = await Y.artwork.of(M.app.books[1]); check(one === again && one !== two, 'kept, and another for another book')
window.colour = one
//step greys on black
M.app.message = null; M.draw(); await tap('Settings'); await tap('Grey'); await until(() => navigator.mediaSession.metadata.artwork[0].src !== window.colour, 'grey'); const [a, at] = await seenArt(); check(a.width === 1000 && a.height === 1000, 'square'); check(edges.every(p => at(...p).slice(0, 3).every(v => v < 4)), 'black edges'); for (const p of [[500, 100], [500, 500], [500, 900]]) { const d = at(...p).slice(0, 3); check(Math.max(...d) - Math.min(...d) < 6, 'no colour ' + d) } check(at(500, 100)[0] > 60, 'cover')
find('Grey').scrollIntoView({ block: 'center' }); document.body.insertAdjacentHTML('beforeend', `<img id=lockshot style="position:fixed;right:0;top:0;width:45%;z-index:9999" src="${navigator.mediaSession.metadata.artwork[0].src}">`)
//shot lock
document.getElementById('lockshot').remove(); find('None').click(); await until(() => !navigator.mediaSession.metadata.artwork.length, 'none'); check(navigator.mediaSession.metadata.title, 'title stays'); await tap('Colour'); await until(() => navigator.mediaSession.metadata.artwork[0]?.src === window.colour, 'colour again')
