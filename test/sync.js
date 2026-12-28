// Runs against a stand-in for GitHub on the same address, with Mac Murmur's CloudTest.theWebAppUnderstands at the other end.
await until(() => window.murmur?.app, 'start')
//step join
await ready('harbour-1.epub'); const A = await import('/js/app.js'), Y = await import('/js/sync.js'), b = M.app.books[0], s = await A.stuff(b.id); const d = M.app.days, D = { date: 20000, ms: 60000, books: { [b.id]: 60000 } }; d.push(D); await A.mark({ kind: 'mark', book: b.id, chunk: 3, start: 2, end: 18, text: s.chunks[3].t.slice(2, 18), note: 'From the web' }); M.app.marks[0].noteAt = Date.now();
check(await Y.join('murmur1:abc') !== null, 'half a code'); const k = btoa(String.fromCharCode(...Array(32).fill(9))).replace(/=/g, ''), code = t => 'murmur1:' + btoa(JSON.stringify({ r: 'x/y', t, k, u: location.origin })); check((await Y.join(code('bad'))).includes('no longer works'), 'a bad key'); check(!M.app.sync.on, 'not joined');
await tap('Settings'); await type('.group input[type=password]', code('good')); await sleep(300); await tap('Connect'); await until(() => M.app.sync.on && !M.app.sync.problem, 'joining'); await see('In step');
//step hears the Mac
const Y = await import('/js/sync.js'); await until(() => { Y.sync(true); return M.app.marks.length === 3 }, 'the marks of the Mac', 45000); const q = M.app.marks.find(m => m.kind === 'quote'), p = M.app.marks.find(m => m.kind === 'place'); check(q.note === 'From the Mac:\n“ăâ” \\n', 'its note: ' + JSON.stringify(q.note)); check(p.text === 'A place', 'the bookmark'); const D = M.app.days.find(d => d.date === 20000); check(D.ms === 660000, 'the day: ' + D.ms); const b = M.app.books[0]; check(D.books[b.id] === 660000, 'its book'); await until(() => b.progress?.started, 'the place'); check(b.progress.speed === 1.5, 'speed'); return `“${q.text}”, bookmark in ${p.chunk}, place ${b.progress.chunk} + ${b.progress.offset} ms, ${M.app.sync.devices.map(d => d.name)}`
//step sends its own
await see('Mac'); const A = await import('/js/app.js'), b = M.app.books[0]; A.setNote(M.app.marks.find(m => m.kind === 'quote'), 'Changed on the web'); A.unmark(M.app.marks.find(m => m.kind === 'place')); await A.load(b.id); P.jump(2, 300); await until(() => !M.app.marks.some(m => m.note === 'From the web'), 'the Mac taking it away', 45000); check(P.chunk === 2, 'stays put'); check(M.app.marks.length === 1, 'one left')
//shot sync
//step leaves
await tap('Disconnect'); check(!localStorage.sync.includes('good'), 'the key is gone'); await see('Keep them in step'); return 'left'
