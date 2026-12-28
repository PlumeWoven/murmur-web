await until(() => window.murmur?.app, 'start')
//step go
await ready('harbour-1.epub'); const b = M.app.books[0]; window.b = b;
//step plays, and time goes on
const t0 = performance.now(); (await import('/js/app.js')).play(b.id); await until(() => P.playing && !P.preparing, 'sound', 25000); const t1 = performance.now(); await until(() => P.position > 1500, 'time'); check(M.way.stage === 'player', 'player open'); return `first sound after ${Math.round(t1 - t0)} ms, ${P.position} ms in, ${b.count} passages`
//shot player
//step stretches follow one another
const seen = new Set(), t2 = performance.now(), p0 = P.position; let stall = 0, last = P.position; P.setSpeed(3); while (P.playing && performance.now() - t2 < 14000) { await sleep(50); seen.add(document.querySelector('audio').src); if (P.preparing) stall += 50; check(P.position >= last - 60, `never backwards: ${last} to ${P.position} at ${P.chunk}`); last = P.position } return `${((P.position - p0) / (performance.now() - t2)).toFixed(2)}x, ${seen.size} files, ${stall} ms waiting, chunk ${P.chunk}, done ${b.done}`
//step seeking, skipping, going back
P.setSpeed(1); P.jump(b.chapters[1].first); await until(() => !P.preparing, 'jump'); await sleep(700); check(P.chapter.idx === 1, 'chapter 2'); check(P.left, 'a way back'); await tap('Return to'); await sleep(400); check(!P.left, 'went back'); const at = P.position; P.skip(-15000); await sleep(500); near(P.position, Math.max(0, at - 14500), 900, 'skip'); await tap('Pause'); await sleep(150); check(!P.playing, 'paused'); const q = P.position; await sleep(400); near(P.position, q, 0, 'still')
await tap('Play'); await until(() => !P.preparing, 'play'); near(P.position, q - 2000, 700, 'smart rewind')
//step to the end
P.seek(b.count - 1, 0); await until(() => P.finished, 'the end', 25000); check(!P.playing, 'stopped'); P.play(); await until(() => P.playing && !P.preparing && P.position > 200, 'again'); check(P.chunk === 0, 'from the start'); P.pause()
//step sleep at the end of a chapter
P.setSleep('chapter'); P.jump(b.chapters[0].last); P.setSpeed(3); P.play(); await until(() => !P.playing, 'sleep', 20000); check(P.chunk === b.chapters[1].first && P.sleep === null, 'at the next chapter'); P.setSpeed(1); return JSON.stringify(b.progress) + ' heard ' + M.app.days[0].ms
//step the sheets
await tap('Sleep'); await see('Sleep timer');
//shot sleep
await back(); check(!M.way.sheet, 'back closes the sheet'); check(M.way.stage === 'player', 'only the sheet'); await tap('Speed'); await see('Saved for this book');
//shot speed
await back(); await tap('Chapters'); await sleep(100);
//shot chapters
await back(); await tap('In book');
//shot inbook
await back(); check(!M.way.stage, 'back closes the player'); await sleep(200);
//shot library
