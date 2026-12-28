// The dictionary that comes with the app: blocks compressed one by one, after an index of the word each starts with.
let data
const ready = () => data ??= (async () => {
  const f = 'dictionary.bin', r = await fetch(new URL('../' + f, import.meta.url)); if (!r.ok) throw Error(r.status); const b = await r.arrayBuffer(), v = new DataView(b), first = [], start = []; let at = 4; for (let n = v.getUint32(0); n; n--) { const l = v.getUint16(at); first.push(new TextDecoder().decode(new Uint8Array(b, at + 2, l))); start.push(v.getUint32(at + 2 + l)); at += 6 + l }
  let sum = at; return { b, first, start: [...start.map(s => { const x = sum; sum += s; return x }), sum] }
})().catch(e => { data = null; throw e })
async function line(word) {
  const d = await ready(); let lo = 0, hi = d.first.length; while (lo < hi) { const m = lo + hi >> 1; if (word < d.first[m]) hi = m; else lo = m + 1 } if (!lo) return null
  const t = await new Response(new Blob([new Uint8Array(d.b, d.start[lo - 1], d.start[lo] - d.start[lo - 1])]).stream().pipeThrough(new DecompressionStream('deflate'))).text(); return t.split('\n').find(l => l.startsWith(word + '\t')) ?? null
}
const entry = l => { const [word, ...m] = l.split('\t'); return { word, meanings: m.map(x => { const i = x.indexOf('|'); return { kind: x.slice(0, Math.max(0, i)), text: x.slice(i + 1) } }) } }
function forms(w) {
  const out = new Set([w]); if (w.includes('-')) { out.add(w.replaceAll('-', '')); out.add(w.replaceAll('-', ' ')) } const cut = (e, ...to) => { if (w.endsWith(e) && w.length > e.length + 1) for (const t of to) out.add(w.slice(0, -e.length) + t) }
  cut('ies', 'y'); cut('ves', 'f', 'fe'); cut('es', '', 'e'); cut('s', ''); cut('ied', 'y'); cut('ed', '', 'e'); cut('ing', '', 'e'); cut('ier', 'y'); cut('iest', 'y'); cut('er', '', 'e'); cut('est', '', 'e')
  for (const e of ['ed', 'ing', 'er', 'est']) if (w.endsWith(e) && w.length > e.length + 3 && w.at(-e.length - 1) === w.at(-e.length - 2)) out.add(w.slice(0, -e.length - 1))
  cut('ly', ''); cut('ily', 'y'); cut('our', 'or'); cut('ours', 'or'); cut('ise', 'ize'); cut('ised', 'ize'); cut('ising', 'ize'); cut('eth', '', 'e'); return [...out]
}
/** The word itself, or the plain form of it: “walked” is under “walk”. */
export async function lookUp(text) {
  let w = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replaceAll('’', "'").toLowerCase().split(/\s+/).join(' '); if (w.endsWith("'s")) w = w.slice(0, -2); if (!w || w.length > 60) return null
  for (const f of forms(w)) {
    const l = await line(f); if (!l) continue; const part = l.split('\t')[1]; if (part[0] === '=') { const to = await line(part.slice(1)); if (to && !to.includes('\t=')) return entry(to); continue } const e = entry(l)
    // “Running” is a word of its own, but most often a form of “run”.
    if (f === w && /(ing|ed)$/.test(w)) for (const b of forms(w).slice(1).filter(b => b.length > 2)) { const v = await line(b); if (!v || v.includes('\t=')) continue; const verb = entry(v).meanings.filter(m => m.kind === 'verb').slice(0, 2); if (verb.length) return { word: e.word, meanings: [...e.meanings.slice(0, 2), ...verb.map(m => ({ kind: m.kind, text: `${b}: ${m.text}` }))] } }
    return e
  } return null
}
