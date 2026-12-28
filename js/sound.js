// Turns the voice's samples into sound files: depth and warmth, AAC, and one long file out of many passages.
export const rate = 24000
/** Samples an AAC encoder puts before the sound. */
const lead = 2112, frame = 1024

/** Depth and warmth from -5 to 5: deeper and warmer are positive. The length stays the same, so words keep their times. */
export function shape(pcm, depth, warmth) { let x = pcm; if (depth) x = pitch(x, 2 ** (-depth * 60 / 1200)); if (warmth) x = shelves(x, warmth); return x }
/** Lengthens or shortens the sound without changing its pitch, then plays it faster or slower, which changes only the pitch. */
function pitch(x, p) {
  const win = 720, hop = 360, seek = 180, m = Math.ceil(x.length * p) + win * 2, y = new Float32Array(m), w = Float32Array.from({ length: win }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / win)); let last = 0
  for (let o = 0, k = 0; o + win < m; o += hop, k++) {
    const ideal = Math.round(o / p); let at = ideal
    if (k) { // The place that goes on most like what was heard last.
      const want = last + hop; let best = -Infinity, near = 0
      const fit = (d, s) => { let c = 0, e = 1e-6; for (let i = 0; i < win; i += s) { const a = x[want + i] || 0, b = x[ideal + d + i] || 0; c += a * b; e += b * b } return c / Math.sqrt(e) }
      for (let d = -seek; d <= seek; d += 6) { const c = fit(d, 6); if (c > best) { best = c; near = d } } best = -Infinity
      for (let d = near - 5; d <= near + 5; d++) { const c = fit(d, 3); if (c > best) { best = c; at = ideal + d } }
    }
    for (let i = 0; i < win; i++) y[o + i] += (x[at + i] || 0) * (k || i >= hop ? w[i] : 1); last = at
  }
  const out = new Float32Array(x.length); for (let i = 0; i < out.length; i++) { const t = i * p, j = Math.floor(t), f = t - j, a = y[j - 1] || 0, b = y[j] || 0, c = y[j + 1] || 0, d = y[j + 2] || 0; out[i] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))) }
  return out
}
function shelves(x, w) {
  const loud = 10 ** (-(w > 0 ? .9 : .5) * w / 20); let y = Float32Array.from(x, v => v * loud)
  for (const [hz, gain, low] of [[260, w * 1.6, 1], [3200, w * -1.4, -1]]) {
    const A = 10 ** (gain / 40), o = 2 * Math.PI * hz / rate, c = Math.cos(o) * low, s = Math.sin(o) / 2 * Math.SQRT2 * 2 * Math.sqrt(A), a0 = A + 1 + (A - 1) * c + s
    const b = [A * (A + 1 - (A - 1) * c + s), low * 2 * A * (A - 1 - (A + 1) * Math.cos(o) * low), A * (A + 1 - (A - 1) * c - s)].map(v => v / a0), a = [low * -2 * (A - 1 + (A + 1) * Math.cos(o) * low), A + 1 + (A - 1) * c - s].map(v => v / a0)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; y = y.map(v => { const r = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = r; return r })
  }
  return y
}

const how = { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 1, bitrate: 48000 }
let able; export const canEncode = () => able ??= (async () => { try { return typeof AudioEncoder !== 'undefined' && (await AudioEncoder.isConfigSupported(how)).supported && (await aac(new Float32Array(rate / 5))).sizes.length > 2 } catch { return false } })()
async function aac(pcm) {
  const parts = [], sizes = []; let bad; const e = new AudioEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); parts.push(b); sizes.push(b.length) }, error: x => bad = x }); e.configure(how)
  for (let i = 0; i < pcm.length; i += rate) { const d = pcm.slice(i, i + rate), a = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: d.length, numberOfChannels: 1, timestamp: Math.round(i * 1e6 / rate), data: d }); e.encode(a); a.close() }
  await e.flush(); e.close(); if (bad) throw bad; return { data: new Uint8Array(await new Blob(parts).arrayBuffer()), sizes: Uint16Array.from(sizes) }
}
/** One passage, ready to be kept: { data, sizes?, ms }. Its last 88 ms are silence, whose place the encoder's own lead-in takes. */
export async function pack(pcm) {
  if (await canEncode()) { const a = await aac(pcm.subarray(0, Math.max(frame, pcm.length - lead))); return { ...a, ms: a.sizes.length * frame * 1000 / rate } }
  return { data: Int16Array.from(pcm, v => Math.max(-1, Math.min(1, v)) * 32767), ms: pcm.length * 1000 / rate }
}

/** Many passages as one file, so that the phone can play on for minutes without asking for more. */
export function join(all) { return all[0].sizes ? m4a(all) : wav(all.map(a => a.data)) }
export function wav(parts) {
  const n = parts.reduce((s, p) => s + p.byteLength, 0), v = new DataView(new ArrayBuffer(44)), t = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n, true)
  return new Blob([v, ...parts], { type: 'audio/wav' })
}
const u32 = (...n) => { const b = new Uint8Array(n.length * 4), v = new DataView(b.buffer); n.forEach((x, i) => v.setUint32(i * 4, x)); return b }, u16 = (...n) => Uint8Array.from(n.flatMap(x => [x >> 8 & 255, x & 255])), str = s => Uint8Array.from(s, c => c.charCodeAt(0))
function box(name, ...parts) { const n = parts.reduce((s, p) => s + p.length, 8), out = new Uint8Array(n); out.set(u32(n)); out.set(str(name), 4); let at = 8; for (const p of parts) { out.set(p, at); at += p.length } return out }
const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
function m4a(all) {
  const count = all.reduce((s, a) => s + a.sizes.length, 0), long = count * frame, heard = long - lead, sizes = new Uint8Array(count * 4), sv = new DataView(sizes.buffer); let at = 0; for (const a of all) for (const s of a.sizes) { sv.setUint32(at, s); at += 4 }
  const setup = Uint8Array.of(0x13, 0x08), desc = (tag, ...p) => { const n = p.reduce((s, x) => s + x.length, 0); return Uint8Array.from([tag, 0x80, 0x80, 0x80, n, ...p.flatMap(x => [...x])]) }
  const esds = box('esds', u32(0), desc(3, u16(0), [0], desc(4, [0x40, 0x15, 0, 0, 0], u32(48000, 48000), desc(5, setup)), desc(6, [2]))), type = str('M4A \0\0\0\0M4A mp42isom'), head = box('ftyp', type)
  const make = offset => box('moov', box('mvhd', u32(0, 0, 0, rate, heard, 0x10000), u16(0x100, 0), u32(0, 0), matrix, u32(0, 0, 0, 0, 0, 0, 2)), box('trak', box('tkhd', u32(7, 0, 0, 1, 0, heard, 0, 0), u16(0, 0, 0x100, 0), matrix, u32(0, 0)),
    // The player starts after the lead-in, so a passage begins exactly where the ones before it end.
    box('edts', box('elst', u32(0, 1, heard, lead, 0x10000))),
    box('mdia', box('mdhd', u32(0, 0, 0, rate, long), u16(0x55c4, 0)), box('hdlr', u32(0, 0), str('soun'), u32(0, 0, 0), [0]), box('minf', box('smhd', u32(0, 0)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
      box('stbl', box('stsd', u32(0, 1), box('mp4a', u32(0), u16(0, 1), u32(0, 0), u16(1, 16, 0, 0), u32(rate * 65536), esds)), box('stts', u32(0, 1, count, frame)), box('stsc', u32(0, 1, 1, count, 1)), box('stsz', u32(0, 0, count), sizes), box('stco', u32(0, 1, offset)))))))
  const moov = make(head.length + make(0).length + 8); return new Blob([head, moov, u32(all.reduce((s, a) => s + a.data.length, 8)), str('mdat'), ...all.map(a => a.data)], { type: 'audio/mp4' })
}
/** A second of nothing. It keeps the sound going while the next passage is being narrated. */
export const silence = URL.createObjectURL(wav([new Int16Array(rate)]))
