// Reads an EPUB 2 or 3 straight from its zip.
import { speakable } from './core.js'
export class BookError extends Error { }
const no = m => { throw new BookError(m) }

export async function unzip(buffer) {
  const v = new DataView(buffer), files = new Map(); let e = buffer.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) no('This file isn’t a readable EPUB.'); let at = v.getUint32(e + 16, true)
  for (let i = v.getUint16(e + 10, true); i > 0 && at + 46 <= buffer.byteLength && v.getUint32(at, true) === 0x02014b50; i--) {
    const n = v.getUint16(at + 28, true); files.set(new TextDecoder().decode(new Uint8Array(buffer, at + 46, n)), { how: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), full: v.getUint32(at + 24, true), at: v.getUint32(at + 42, true) }); at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true)
  }
  const low = new Map([...files.keys()].map(k => [k.toLowerCase(), k]))
  const read = async p => {
    const f = files.get(p) ?? files.get(low.get(p.toLowerCase())); if (!f) return null; if (f.full > 64 << 20) no('This EPUB has a part that is too large to open.')
    const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = new Uint8Array(buffer, from, f.size)
    return f.how ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw
  }
  read.names = [...files.keys()]; return read
}
/** The books in a zip that holds several. Null for a book, or anything else. */
export async function booksIn(file) {
  if (!/\.zip$/i.test(file.name)) return null; const read = await unzip(await file.arrayBuffer()), names = read.names.filter(n => /\.epub$/i.test(n) && !/(^|\/)(\._|__MACOSX)/.test(n))
  return names.length ? names.map(n => ({ name: n, arrayBuffer: async () => { const b = await read(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) } })) : null
}
function decode(b) {
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b)
  const m = new TextDecoder().decode(b.subarray(0, 1024)).match(/(?:charset|encoding)\s*=\s*["']?([\w-]+)/i); try { return new TextDecoder(m && !/^utf-?16/i.test(m[1]) ? m[1] : 'utf-8').decode(b) } catch { return new TextDecoder().decode(b) }
}
const parser = new DOMParser()
function xml(b) { if (!b) return null; const t = decode(b).replace(/^\uFEFF?\s+/, ''), d = parser.parseFromString(t, 'text/xml'); return d.querySelector('parsererror') && !d.documentElement.childElementCount ? null : d }
function html(b) {
  if (!b) return null; const t = decode(b).replace(/^\uFEFF?\s+/, ''), d = parser.parseFromString(t, 'application/xhtml+xml')
  // What isn't clean XML is read the way browsers read any page, where a tag that closes itself would otherwise swallow what follows.
  return d.querySelector('parsererror') ? parser.parseFromString(t.replace(/<(title|a|span|div|p|i|b|em|strong|script|style|h[1-6]|td|li)(\s[^<>]*)?\/>/gi, '<$1$2></$1>'), 'text/html') : d
}
const all = (n, name) => n ? [...n.getElementsByTagName('*')].filter(e => e.localName.toLowerCase() === name) : [], text = n => (n?.textContent ?? '').replace(/\s+/g, ' ').trim(), attr = (n, k) => n?.getAttribute(k) ?? ''
const type = n => attr(n, 'epub:type') || n.getAttributeNS?.('http://www.idpf.org/2007/ops', 'type') || '', props = n => attr(n, 'properties').split(' ')
const folder = p => p.slice(0, Math.max(0, p.lastIndexOf('/'))), plain = s => { try { return decodeURIComponent(s) } catch { return s } }
function resolve(base, href) { const h = plain(href), out = []; for (const p of (h[0] === '/' ? h : base + '/' + h).split('/')) if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); return out.join('/') }

const blocks = new Set('p div section article h1 h2 h3 h4 h5 h6 li ul ol blockquote table tbody thead tr td th figure figcaption header footer main aside pre dl dt dd hr body center'.split(' ')), skipped = new Set('script style nav svg math head template rt rp'.split(' '))
function walk(root, marks, chapters) {
  const seen = new Set(); let run = ''
  const enter = n => { if (n.id && !seen.has(n.id)) { seen.add(n.id); if (marks[n.id]) chapters.push({ title: marks[n.id], blocks: [] }) } }
  const flush = h => { const t = run.replace(/[\s\u00A0]+/g, ' ').replaceAll('\u00AD', '').trim(); run = ''; if (!speakable(t)) return; if (!chapters.length) chapters.push({ title: '', blocks: [] }); chapters.at(-1).blocks.push({ t, h }) }
  const visit = (n, heading) => {
    if (n.nodeType === 3 || n.nodeType === 4) { run += n.data; return } if (n.nodeType !== 1) return
    const tag = n.localName.toLowerCase(), ty = type(n)
    // Project Gutenberg's own licence text, before and after the book, is marked, and nobody wants it read aloud.
    if (skipped.has(tag) || n.classList.contains('pg-boilerplate') || n.id === 'pg-header' || n.id === 'pg-footer' || n.hasAttribute('hidden') || ty === 'noteref' || ty === 'pagebreak') return enter(n)
    if (tag === 'br') { run += ' '; return }
    const h = heading || /^h[1-6]$/.test(tag), block = blocks.has(tag); if (block || (n.id && marks[n.id])) flush(heading); enter(n)
    for (const c of n.childNodes) visit(c, h); if (block) flush(h)
  }
  visit(root, false); flush(false)
}

/** { title, author, language, series, seriesIndex, cover: bytes, chapters: [{ title, blocks: [{ t, h }] }], subjects } */
export async function readEpub(buffer) {
  let file; try { file = await unzip(buffer) } catch (e) { if (e instanceof BookError) throw e; no('This file isn’t a readable EPUB.') }
  const path = attr(all(xml(await file('META-INF/container.xml')), 'rootfile')[0], 'full-path'); if (!path) no('This file isn’t a readable EPUB.')
  const opf = xml(await file(path)); if (!opf) no('This EPUB is missing its contents file.')
  const base = folder(path), list = all(opf, 'item'), items = new Map(list.map(i => [i.id, i])), metas = all(opf, 'meta'), at = i => resolve(base, attr(i, 'href')), kind = i => attr(i, 'media-type')
  const locked = new Set(all(xml(await file('META-INF/encryption.xml')), 'cipherreference').map(c => plain(attr(c, 'URI')).toLowerCase()))
  const spine = [...new Set(all(opf, 'itemref').map(r => items.get(attr(r, 'idref'))).filter(i => i && kind(i).includes('html') && !props(i).includes('nav')).map(at))]
  if (spine.some(p => locked.has(p.toLowerCase()))) no('This EPUB is copy-protected (DRM), so it can’t be opened here.')

  const toc = {}, put = (dir, href, title) => { if (!href.trim() || !title) return; const [p, a = ''] = href.split('#'), t = toc[resolve(dir, p).toLowerCase()] ??= {}; t[plain(a)] ??= title }
  const nav = list.find(i => props(i).includes('nav')); if (nav) { const navs = all(html(await file(at(nav))), 'nav'); for (const a of all(navs.find(n => type(n) === 'toc') ?? navs[0], 'a')) if (a.hasAttribute('href')) put(folder(at(nav)), attr(a, 'href'), text(a)) }
  const ncx = items.get(attr(all(opf, 'spine')[0], 'toc')) ?? list.find(i => kind(i) === 'application/x-dtbncx+xml')
  if (!Object.keys(toc).length && ncx) for (const p of all(xml(await file(at(ncx))), 'navpoint')) { const c = n => [...p.children].find(x => x.localName.toLowerCase() === n); put(folder(at(ncx)), attr(c('content'), 'src'), text(c('navlabel'))) }

  const chapters = [], none = !Object.keys(toc).length
  for (const p of spine) {
    const doc = html(await file(p)); if (!doc) continue; const marks = toc[p.toLowerCase()] ?? {}, before = chapters.length
    // A file the contents page doesn't mention continues the previous chapter.
    if (marks[''] || !chapters.length || none) chapters.push({ title: marks[''] ?? '', blocks: [] })
    walk(all(doc, 'body')[0] ?? doc.documentElement, marks, chapters)
    for (const c of chapters.slice(before)) if (!c.title.trim()) c.title = c.blocks.find(b => b.h)?.t.slice(0, 80) ?? ''
  }
  const filled = chapters.filter(c => c.blocks.length); if (!filled.length) no('No readable text was found in this EPUB. It may contain only images.')
  filled.forEach((c, i) => { if (!c.title.trim()) c.title = `Part ${i + 1}` })

  let series = null, seriesIndex = null; const num = s => s?.trim() && isFinite(+s) ? +s : null, cal = metas.find(m => attr(m, 'name') === 'calibre:series')
  if (attr(cal, 'content').trim()) { series = attr(cal, 'content'); seriesIndex = num(attr(metas.find(m => attr(m, 'name') === 'calibre:series_index'), 'content')) }
  else for (const c of metas.filter(m => attr(m, 'property') === 'belongs-to-collection')) { const refs = metas.filter(m => c.id && attr(m, 'refines') === '#' + c.id), t = refs.find(m => attr(m, 'property') === 'collection-type'); if (!t || text(t) === 'series') { series = text(c); seriesIndex = num(text(refs.find(m => attr(m, 'property') === 'group-position'))); break } }
  const pic = list.find(i => props(i).includes('cover-image')) ?? items.get(attr(metas.find(m => attr(m, 'name') === 'cover'), 'content')) ?? list.find(i => kind(i).startsWith('image/') && (i.id + attr(i, 'href')).toLowerCase().includes('cover')), lang = text(all(opf, 'language')[0])
  return { title: text(all(opf, 'title')[0]) || 'Untitled', author: [...new Set(all(opf, 'creator').map(text).filter(Boolean))].join(', ') || 'Unknown author', language: lang && lang !== 'und' ? lang.replaceAll('_', '-') : null, series, seriesIndex, cover: pic && kind(pic).startsWith('image/') ? await file(at(pic)) : null, chapters: filled, subjects: all(opf, 'subject').map(text).filter(Boolean) }
}
