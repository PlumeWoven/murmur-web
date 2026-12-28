await until(() => window.murmur?.app?.books, 'start')
//step a pretend voice, so nothing is ever spoken aloud
window.said = []; const V = window.V = [{ lang: 'ro-RO', name: 'Pretend', localService: true, voiceURI: 'x', default: true }], fake = { t: [], getVoices: () => V, speaking: false, paused: false, cancel() { this.t.forEach(clearTimeout); this.t = [] }, pause() { }, resume() { }, addEventListener() { }, speak(u) { said.push(u.text); this.t = [setTimeout(() => u.onstart?.({ charIndex: 0 }), 10), ...[...u.text.matchAll(/\S+/g)].map((m, i) => setTimeout(() => u.onboundary?.({ name: 'word', charIndex: m.index, charLength: m[0].length }), 30 + i * 25)), setTimeout(() => u.onend?.({}), 60 + u.text.split(/\s+/).length * 25)] } };
Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t } }; await ready('piata.epub'); check(speechSynthesis === fake, 'pretend voice in place'); const b = window.b = M.app.books[0]; (await import('/js/app.js')).read(b.id); await until(() => said.length > 2, 'next passages', 15000); check(P.playing, 'goes on'); P.pause(); const n = said.length; await sleep(400); check(said.length === n, 'pause is a pause'); return `${said.length} said, at ${P.chunk}, ${b.language}`
//shot other
//step no voice for the language
V.length = 0; P.play(); await sleep(300); check(!P.playing && P.error, 'says so'); return P.error
//step deeper voice on a book partly narrated
await ready('harbour-1.epub'); const A = await import('/js/app.js'), b = window.c = M.app.books.find(b => b.language.startsWith('en')); await A.play(b.id); await until(() => b.done > 4, 'some narration', 25000); P.pause(); M.prefs.depth = 3; await until(() => b.done < 4, 'started over', 8000); await until(() => b.done > 1, 'narrated again', 20000); return 'done ' + b.done
//step a change of pace, brightness and pauses while playing
P.play(); await until(() => P.playing && !P.preparing, 'sound'); M.prefs.pauses = 'LONG'; M.prefs.warmth = -4; await sleep(1700); await until(() => P.playing && !P.preparing, 'goes on after the change', 15000); P.pause()
//step a broken file and a file that is not a book
const A = await import('/js/app.js'); await A.addFiles([new File(['nonsense'], 'x.epub')]); await sleep(100); const m = M.app.message?.text; check(m && M.app.books.length === 2, 'refused kindly'); return m
//step dark reading page
M.prefs.theme = 'Dark'; await A2(); async function A2() { (await import('/js/app.js')).read(window.c.id) } await until(() => P.playing && !P.preparing && P.position > 1000, 'sound'); 
//shot darkread
