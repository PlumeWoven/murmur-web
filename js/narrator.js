// Spencer, and the work of turning passages into sound, the most urgent first.
import * as db from './db.js'
import { runs, plausible, timeWords, pauseAfter, speakable } from './core.js'
import { shape, pack, rate } from './sound.js'
import { tr } from './words.js'

export class Trouble extends Error { }
/** none, getting (share says how much), ready or failed */
export const voice = { state: 'none', share: 0, tell: () => { } }
const root = new URL('..', import.meta.url).href, files = () => self.FILES.big, name = f => `${root}${f}?${self.FILES.all[f][0]}`
export const english = l => l.startsWith('en')

export async function checkVoice() { const c = await caches.open('murmur-big'), had = await Promise.all(files().map(f => c.match(name(f)))); if (had.every(Boolean)) voice.state = 'ready'; voice.tell() }
let getting
/** Brings the voice onto this device, once. What is already here stays. */
export const getVoice = () => getting ??= (async () => {
  try {
    const c = await caches.open('murmur-big'), sizes = files().map(f => self.FILES.all[f][1]), all = sizes.reduce((a, b) => a + b, 0); let done = 0
    if (voice.state !== 'ready') { voice.state = 'getting'; voice.tell() }
    for (const [i, f] of files().entries()) {
      if (!await c.match(name(f))) {
        const r = await fetch(name(f), { cache: 'no-store' }); if (!r.ok) throw Error(r.status); const parts = []; let n = 0
        for (const s = r.body.getReader(); ;) { const { done: end, value } = await s.read(); if (end) break; parts.push(value); n += value.length; const v = Math.floor((done + n) * 100 / all) / 100; if (v !== voice.share) { voice.share = Math.min(.99, v); voice.tell() } }
        if (n !== sizes[i]) throw Error(f + ' came incomplete'); await c.put(name(f), new Response(new Blob(parts), { headers: { 'Content-Type': f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Content-Length': n } }))
      }
      done += sizes[i]
    }
    voice.state = 'ready'; voice.share = 1; voice.tell()
  } catch (e) { getting = null; voice.state = 'failed'; voice.tell(); throw new Trouble(tr(navigator.onLine === false ? 'The voice has to be downloaded once. Connect to the internet and try again.' : 'The voice couldn’t be downloaded. Try again.')) }
})()

let engine
const load = () => engine ??= (async () => {
  await getVoice(); const { PhononTTS } = await import('../engine/index.js'), at = f => root + 'voice/' + f, make = threads => PhononTTS.load({ lang: 'en', device: 'cpu', cache: false, threads, model: { weights: { q8: at('model.q8.gguf') }, tokenizer: at('tokenizer.json'), config: at('config.json'), voices: { Spencer: at('Spencer.safetensors') }, defaultVoice: 'Spencer' } })
  return self.crossOriginIsolated ? make(Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1))) : make(1)
})().catch(e => { engine = null; throw e instanceof Trouble ? e : (console.warn(e), new Trouble(tr('The voice could not read this passage.'))) })
export const warm = () => { if (voice.state === 'ready') load().catch(() => { }) }
export const threads = async () => (await load()).threads

/** Speech with a little silence left at both ends. */
function trim(pcm) { const r = runs(pcm, rate); return r.length ? pcm.subarray(Math.max(0, (r[0][0] - 60) * rate / 1000), Math.min(pcm.length, (r.at(-1)[1] + 100) * rate / 1000)) : pcm }
export async function speak(text) {
  const s = await load(), said = text.replace(/\s+/g, ' ').trim(); let best
  // The voice sometimes skips or repeats words. Another start usually puts that right.
  for (let seed = 1; seed <= 3; seed++) { const p = trim(await s.synth(said, { seed })); best ??= p; if (plausible(said, p, rate)) return p }
  return best
}

// ---- Jobs
const jobs = []; let working = false
export const settings = { pauses: 'NORMAL', depth: 0, warmth: 0 }
/** What the narrator needs to know about books: get(book) → { chunks, times, language } or nothing; rendered(book, idx, words) is told of each passage. */
export const host = { get: async () => null, rendered: () => { } }
const stopped = () => new Trouble(tr('Stopped.'))
function submit(book, idx, p) {
  let j = jobs.find(j => j.book === book && j.idx === idx); if (j) { if (p < j.p) { j.p = p; jobs.splice(jobs.indexOf(j), 1); jobs.push(j) } } else jobs.push(j = { book, idx, p, waiting: [] })
  if (!working) work(); return j
}
const wait = (book, idx, p) => new Promise((yes, no) => submit(book, idx, p).waiting.push([yes, no]))
export const now = (b, i) => wait(b, i, 0), next = (b, i) => wait(b, i, 1), download = (b, i) => wait(b, i, 2)
/** Exactly these passages come next; others that were only looked ahead to are dropped. */
export function lookAhead(book, wanted) {
  for (let i = jobs.length; i--;) if (jobs[i].p === 1) { if (jobs[i].waiting.length) jobs[i].p = 2; else jobs.splice(i, 1) }
  for (const i of wanted) submit(book, i, 1)
}
const finish = (j, ok, v) => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); for (const [yes, no] of j.waiting) ok ? yes(v) : no(v); j.waiting = [] }
async function work() {
  working = true; while (jobs.length) {
    const j = jobs.reduce((a, b) => b.p < a.p ? b : a)
    try { if (await render(j)) finish(j, true) } catch (e) { if (!(e instanceof Trouble)) console.warn(e); finish(j, false, e instanceof Trouble ? e : e?.name === 'QuotaExceededError' ? new Trouble(tr('There isn’t enough space left on this device.')) : new Trouble(tr('The voice could not read this passage.'))) }
  } working = false
}
/** False when something more urgent came up; the passage is picked up again afterwards. */
async function render(j) {
  const b = await host.get(j.book), c = b?.chunks[j.idx]; if (!c) throw new Trouble(tr('This book is no longer in your library.')); if (b.times.done[j.idx]) return true
  const parts = [], words = [], how = { ...settings }; let n = 0, spoken = false; const put = p => { parts.push(p); n += p.length }
  for (const [k, [a, z]] of c.s.entries()) {
    if (j.p && jobs.some(x => !x.p)) return false; const text = c.t.slice(a, z); if (!speakable(text)) continue
    const p = await speak(text); spoken = true; if (!jobs.includes(j)) return true
    const base = n * 1000 / rate, last = k === c.s.length - 1; for (const w of timeWords(text, p, rate)) words.push(w[0] + a, w[1] + a, Math.round(w[2] + base), Math.round(w[3] + base))
    put(p); put(new Float32Array(rate * pauseAfter(how.pauses, text, last && c.p, last && c.h) / 1000))
  }
  // A passage with nothing to say still needs some sound for the player to pass through.
  if (!spoken) put(new Float32Array(rate * .4)); const pcm = new Float32Array(n); let at = 0; for (const p of parts) { pcm.set(p, at); at += p.length }
  const sound = { ...await pack(shape(pcm, how.depth, how.warmth)), words: Int32Array.from(words) }; if (!jobs.includes(j)) return true
  // The book may have been removed, or its audio cleared, while this was being narrated.
  const times = (await host.get(j.book))?.times; if (times?.v !== b.times.v) throw stopped()
  const was = times.ms[j.idx]; times.ms[j.idx] = Math.round(sound.ms); times.done[j.idx] = 1
  try { await db.on(['audio', 'times'], 'readwrite', (o, t) => { o.put(sound, [j.book, j.idx]); return db.ask(t.put(times, j.book)) }) } catch (e) { times.ms[j.idx] = was; times.done[j.idx] = 0; throw e }
  host.rendered(j.book, j.idx, sound.words); return true
}
export function stop(book) { for (const j of jobs.filter(j => j.book === book)) finish(j, false, stopped()) }
export const waitingFor = () => jobs.length
