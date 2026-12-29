// Draws the screens: plain descriptions in, the smallest change to the page out.
const flat = k => k.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false && x !== true && x !== '')
export const h = (t, p, ...k) => { const [n, ...c] = t.split('.'); p ??= {}; if (c.length) p.class = c.join(' ') + (p.class ? ' ' + p.class : ''); return { t: n || 'div', p, k: flat(k) } }
const special = new Set(['key', 'mount', 'paint', 'out', 'raw'])
function set(el, p, old) {
  for (const k in old) if (!(k in p) && !special.has(k)) { if (k.startsWith('on')) el[k] = null; else if (k === 'html') el.innerHTML = ''; else el.removeAttribute(k) }
  for (const k in p) {
    const v = p[k]; if (special.has(k)) continue
    if (k.startsWith('on')) el[k] = v; else if (k === 'value') { if (el.value !== String(v)) el.value = v } else if (v === old[k]) continue; else if (k === 'html') el.innerHTML = v
    else if (v === false || v === null || v === undefined) el.removeAttribute(k); else el.setAttribute(k, v === true ? '' : v)
  }
}
function make(v) { if (typeof v !== 'object') return document.createTextNode(v); const el = document.createElement(v.t); el._v = { p: {}, k: [] }; patch(el, v); if (v.p.mount) queue.push(() => v.p.mount(el)); return el }
const queue = []
export function patch(el, v) {
  const old = el._v; if (old === v) return; el._v = v; set(el, v.p, old.p)
  if (!v.p.raw && !('html' in v.p)) {
    const had = [...el.childNodes].filter(n => !n._leaving), keyed = new Map(had.filter(n => n._v?.p.key !== undefined).map(n => [n._v.p.key, n])), loose = had.filter(n => n._v?.p.key === undefined), kept = new Set(); let at = 0, spot = el.firstChild
    for (const k of v.k) {
      let n; if (typeof k === 'object' && k.p.key !== undefined) { n = keyed.get(k.p.key); if (n && n._v.t !== k.t) n = null } else { const c = loose[at]; if (c && (typeof k !== 'object' ? c.nodeType === 3 : c._v?.t === k.t)) { n = c; at++ } }
      if (!n) n = make(k); else if (typeof k === 'object') patch(n, k); else if (n.data !== String(k)) n.data = k
      kept.add(n); while (spot?._leaving) spot = spot.nextSibling; if (spot === n) spot = n.nextSibling; else el.insertBefore(n, spot)
    }
    for (const n of had) if (!kept.has(n)) leave(n)
  }
  if (v.p.paint) queue.push(() => v.p.paint(el))
}
const still = matchMedia('(prefers-reduced-motion: reduce)')
/** What goes away may do so in its own time: out names the class that sees it off. */
function leave(n) { const o = n._v?.p?.out; if (typeof o === 'function') { n._leaving = true; n.inert = true; return o(n, () => n.remove()) } if (!o || still.matches || document.hidden) return n.remove(); n._leaving = true; n.inert = true; n.classList.add(o); setTimeout(() => n.remove(), 260) }
export function render(root, v) { root._v ??= { p: {}, k: [] }; patch(root, v); while (queue.length) queue.shift()() }

// ---- Icons, drawn for Murmur on a 24 by 24 grid.
const line = d => `<path d="${d}"/>`, solid = d => `<path d="${d}" fill="currentColor" stroke="none"/>`, dot = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`
const mark = 'M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z', bolt = 'M13 3 5.5 13.5H11L10 21l8-11h-5.6z', ring = '<circle cx="12" cy="12" r="8.6"/>', turn = 'M5.2 7.3A8.6 8.6 0 1 1 3.4 12', arrow = 'M4.6 3.4v4.4H9'
const I = {
  books: line('M4 5h4v15H4zM8 8h4v12H8zM13 7.2l3.7-1 3.6 13.2-3.7 1z'), compass: ring + line('m15.4 8.6-1.9 4.9-4.9 1.9 1.9-4.9z'), gear: '<circle cx="12" cy="12" r="3"/>' + line('M10.2 5.3L10.5 3.0L13.5 3.0L13.8 5.3L15.4 6.0L17.3 4.6L19.4 6.7L18.0 8.6L18.7 10.2L21.0 10.5L21.0 13.5L18.7 13.8L18.0 15.4L19.4 17.3L17.3 19.4L15.4 18.0L13.8 18.7L13.5 21.0L10.5 21.0L10.2 18.7L8.6 18.0L6.7 19.4L4.6 17.3L6.0 15.4L5.3 13.8L3.0 13.5L3.0 10.5L5.3 10.2L6.0 8.6L4.6 6.7L6.7 4.6L8.6 6.0z'),
  bookmark: line(mark), bookmarkOn: solid(mark), bolt: line(bolt), boltOn: solid(bolt), search: '<circle cx="10.8" cy="10.8" r="6.3"/>' + line('m15.6 15.6 4.6 4.6'), x: line('M6 6l12 12M18 6 6 18'), clear: solid('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.9 11.5-1.4 1.4-2.5-2.5-2.5 2.5-1.4-1.4 2.5-2.5-2.5-2.5 1.4-1.4 2.5 2.5 2.5-2.5 1.4 1.4-2.5 2.5z'),
  dots: dot(5.5, 12) + dot(12, 12) + dot(18.5, 12), right: line('m9.5 5.5 6.5 6.5-6.5 6.5'), left: line('M14.5 5.5 8 12l6.5 6.5'), down: line('m5.5 9 6.5 6.5L18.5 9'), sort: line('m8 9.5 4-4 4 4M8 14.5l4 4 4-4'),
  play: solid('M7 4.6c0-.9 1-1.4 1.7-.9l10.6 7.4c.6.4.6 1.4 0 1.8L8.700 20.300c-.7.5-1.700 0-1.700-.9z'), pause: solid('M7 4.500h3.200v15H7zM13.800 4.500H17v15h-3.200z'), previous: solid('M5 5h2.300v14H5zM19 5.800v12.400c0 .7-.8 1.100-1.400.7L9 12.700a.9.9 0 0 1 0-1.400l8.600-6.200c.6-.4 1.400 0 1.400.7z'), next: solid('M16.700 5H19v14h-2.300zM5 5.800v12.400c0 .7.8 1.100 1.400.7l8.600-6.200a.9.9 0 0 0 0-1.400L6.400 5.100C5.800 4.700 5 5.100 5 5.800z'),
  moon: solid('M19.500 14.800A8.300 8.300 0 0 1 9.200 4.500 8.300 8.300 0 1 0 19.500 14.800z'), list: line('M9 6h11M9 12h11M9 18h11') + dot(4.800, 6, 1.300) + dot(4.800, 12, 1.300) + dot(4.800, 18, 1.300), book: line('M12 6.500C10 5 7 4.500 3.500 4.800v13.400c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700V4.800C17 4.500 14 5 12 6.500zM12 6.500v13.400'), speed: line('M4.700 17.500a8.600 8.600 0 1 1 14.600 0M12 13.500l3.800-4.700') + dot(12, 13.500, 1.500),
  wave: line('M4 10.500v3M8 7v10M12 4.500v15M16 8v8M20 10.500v3'), check: line('m5 12.800 4.700 4.700L19.500 7'), get: ring + line('M12 7.500v8.500M8.500 12.700l3.500 3.500 3.500-3.500'), got: solid('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm.9 12.900a1.200 1.200 0 0 1-1.800 0l-3.200-3.200 1.300-1.300 1.900 1.900V7.500h1.800v5.800l1.900-1.900 1.300 1.300z'), undo: line('M4.500 9.500H14a5 5 0 0 1 0 10H9M8.500 5.500l-4 4 4 4'),
  trash: line('M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.9 12.500h9.200L17.500 7M10.300 10.500v5.500M13.700 10.500v5.500'), photo: line('M4 5.500h16v13H4zM4 15.500l4.500-4.200 4 3.700 2.500-2.200 5 4.200') + dot(15.800, 9.200, 1.300), info: ring + line('M12 11v5.200') + dot(12, 7.800, 1.100), pencil: line('M12 5H5v14h14v-7M9.500 14.500l.6-2.800L18 3.800l2.200 2.200-7.900 7.900z'), note: line('M5 4.500h14v10.500L14.500 19.500H5zM8.500 9h7M8.500 12.500h4'), web: ring + line('M3.400 12h17.200M12 3.400c3.200 3.400 3.200 13.800 0 17.200-3.200-3.400-3.200-13.800 0-17.200'),
  share: line('M12 14.500V3.500M8.300 7 12 3.300 15.700 7M8 10.500H5.500v10h13v-10H16'), text: line('M2.800 18.500 7.800 6l5 12.500M4.500 14.500h6.600M14.800 18.500l3.200-8 3.200 8M15.900 16h4.200'), here: solid('M20.500 3.500 3.800 10.300c-.8.3-.7 1.400.1 1.600l6.600 1.600 1.600 6.600c.2.8 1.300.9 1.600.1z'), marker: line('m9.500 14.500-2-2 9-9 4 4-9 9zM7.500 12.500l-2 4.500 2 2 4-2.500M4 21h9'), rubber: line('M9 19.500 3.800 14.300 13.500 4.500l6.700 6.700-8.300 8.300zM8.500 9.500l6.700 6.700M9 19.500h11'), lexicon: line('M6 3.500h12.500v14H7.300a1.800 1.800 0 0 0 0 3.500h11.200v-3.500M5.500 19V5a1.500 1.500 0 0 1 .5-1.500M9.300 13l2.700-6 2.700 6M10.300 11h3.400'),
  copy: line('M8.500 8.500h11v11h-11zM15.500 8.500v-4h-11v11h4'), quote: solid('M4 7h6.500v6.500c0 2.500-1.500 4-4.500 4.500v-2c1.500-.4 2-1.200 2-2.500H4zM13.500 7H20v6.500c0 2.500-1.500 4-4.500 4.500v-2c1.500-.4 2-1.200 2-2.500h-4z'), help: ring + line('M9.500 9.700c.1-3.200 5-3 5 .1 0 2-2.500 2-2.500 4') + dot(12, 16.700, 1.100), ears: line('M4 17v-4.500a8 8 0 0 1 16 0V17M4 14h3.500v6H5.500A1.500 1.500 0 0 1 4 18.500zM20 14h-3.500v6h2a1.500 1.500 0 0 0 1.500-1.500z'), stop: solid('M6 6h12v12H6z'), person: '<circle cx="9.500" cy="8" r="3.700"/>' + line('M3 20c.3-4 3-6 6.500-6s6.200 2 6.500 6M16.500 6.500c1 1 1 3 0 4M19 4.500c2.300 2 2.300 6 0 8'),
  circle: ring, checked: solid('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1.200 13.200-4-4 1.500-1.500 2.500 2.500 5-5 1.500 1.500z'), add: line('M4.500 4.500h15v15h-15zM12 8.500v7M8.500 12h7'), back: line(turn + arrow), forward: `<g transform="matrix(-1 0 0 1 24 0)">${line(turn + arrow)}</g>`
}
export const icon = (n, size = 20, extra = '') => h('span.i', { 'aria-hidden': 'true', style: `width:${size}px;height:${size}px`, html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n] ?? ''}${extra}</svg>` })
export const skipIcon = (forward, s, size) => icon(forward ? 'forward' : 'back', size, `<text x="12" y="15.200" text-anchor="middle" font-size="8.500" font-weight="700" fill="currentColor" stroke="none" font-family="Onest">${s}</text>`)
