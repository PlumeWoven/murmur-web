await until(() => window.murmur?.app, 'start')
//step go
await ready('harbour-1.epub', 'harbour-2.epub', 'piata.epub'); const A = window.A = await import('/js/app.js'); M.way.shelf.push({ book: M.app.books[0].id }); M.draw(); await sleep(500);
//shot book
await tap('Actions for'); await sleep(200);
//shot menu
await tap('Add to list'); await until(() => document.querySelector('.field'), 'field'); await type('.field', 'Sea'); await tap('Done'); await sleep(200); check(M.app.lists[0]?.books.length === 1, 'list'); await back(); check(!M.way.shelf.length, 'back to the library'); await see('Sea');
//step searching everything
await type('.search input', 'lamp'); await see('Inside your books'); await until(() => document.querySelector('.hit'), 'lines');
//shot search
await tap('Clear search'); await tap('Discover'); await until(() => document.querySelector('.card') && (M.app.over || document.querySelectorAll('.card').length > 1), 'passages'); await sleep(300);
//shot discover
document.querySelector('.card').click(); await see('Look up'); await sleep(300);
//shot passage
await back(); await tap('Settings'); await sleep(100);
//shot settings
document.querySelectorAll('.page')[2].scrollTo(0, 640);
//shot settings2
await tap('Hear a sample'); await until(() => M.app.sample === 'playing', 'sample', 25000); M.prefs.depth = 3; (await import('/js/view.js')).sample.tune(); await sleep(400); check(M.app.sample === 'playing', 'goes on'); await tap('Stop');
//step Romanian, dark
M.prefs.language = 'ROMANIAN'; await tap('Bibliotecă'); document.querySelector('.streak').click(); await sleep(200);
//shot streaks
history.back(); await sleep(400); M.prefs.appTheme = 'On'; M.prefs.theme = 'Dark'; await sleep(200);
//shot dark
const b = M.app.books.find(b => b.language.startsWith('ro')); M.way.shelf.push({ book: b.id }); M.draw(); await sleep(300);
//shot ro-book
const v = (await import('/js/player.js')).voicesFor('ro'); return v.length + ' Romanian voices'
//step removing and undoing
A.remove(M.app.books[0]); await sleep(200); check(M.app.books.length === 2, 'gone'); await tap('Anulează'); check(M.app.books.length === 3, 'back again')
//step after a restart
//reload
await until(() => window.murmur?.app?.books, 'start')
//step kept
await until(() => M?.app.books?.length === 3, 'books kept'); check(M.prefs.language === 'ROMANIAN' && M.app.lists.length === 1, 'settings and lists kept'); return 'isolated ' + crossOriginIsolated
