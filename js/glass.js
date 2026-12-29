// The piece of glass that marks what is chosen in a row of buttons. It can be pressed, pulled along and let go, and it gives a little as it moves.
// The way it follows and stretches comes from Vue Web Liquid Glass by mkj0kjay (MIT, see licenses/). Safari can't bend what is behind an element,
// so the glass carries its own copy of the row and magnifies that instead.
import { h } from './ui.js'
const still = matchMedia('(prefers-reduced-motion: reduce)')
export const row = (cls, props, buttons) => h('div.' + cls, { ...props, mount: attach, paint: el => el._glass?.settle() }, h('i.lens', { raw: true, 'aria-hidden': 'true' }), buttons)

function attach(el) {
  const lens = el.querySelector('.lens'), copy = document.createElement('span'); copy.className = 'copy'; lens.append(copy)
  const all = () => [...el.querySelectorAll(':scope > button')], chosen = () => all().find(b => b.classList.contains('on')); let x = null, w = 0, h = 0, y = 0, aim = null, sx = 1, sy = 1, wide = 0, tall = 0, frame = 0, held = false, down = null, said = '', size = 0
  const show = () => { lens.style.width = w + 'px'; lens.style.height = h + 'px'; lens.style.top = y + 'px'; lens.style.transform = `translateX(${x}px) scale(${sx * (1 + wide)},${sy * (1 + tall)})`; copy.style.transform = `translate(${-x}px,${-y}px)`; copy.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`; copy.style.scale = held ? 1.08 : 1 }
  const step = () => {
    frame = 0; const was = x; x += (aim - x) * (held ? .5 : .24); const speed = Math.abs(x - was), long = Math.min(speed * .02, .35); sx += (1 + long - sx) * .2; sy += (1 / (1 + long) - sy) * .2; wide += ((held ? .1 : 0) - wide) * .2; tall += ((held ? .16 : 0) - tall) * .2
    if (!held && Math.abs(aim - x) < .2 && Math.abs(sx - 1) < .004 && wide < .004) { x = aim; sx = sy = 1; wide = tall = 0; lens.classList.remove('up') } else go(); show()
  }, go = () => { frame ||= requestAnimationFrame(step) }
  const settle = () => {
    const on = chosen(); lens.hidden = !on; if (!on || !el.offsetWidth) return; const text = all().map(b => b.innerHTML).join('|'); if (text !== said || size !== el.offsetWidth) { said = text; size = el.offsetWidth; copy.replaceChildren(...all().map(b => { const c = document.createElement('span'); c.className = b.className; c.innerHTML = b.innerHTML; c.style.cssText = `position:absolute;left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px`; return c })); x = null }
    w = on.offsetWidth; h = on.offsetHeight; y = on.offsetTop; if (!held) aim = on.offsetLeft; if (x === null || still.matches) { x = aim; show() } else if (Math.abs(aim - x) > .2) { lens.classList.add('up'); go() }
  }
  el._glass = { settle }; new ResizeObserver(settle).observe(el)
  const at = e => { const r = el.getBoundingClientRect(), b = all(), least = b[0].offsetLeft, most = b.at(-1).offsetLeft, to = e.clientX - r.left - w / 2; return to < least ? least + (to - least) / 3 : to > most ? most + (to - most) / 3 : to }
  const nearest = () => all().reduce((a, b) => Math.abs(b.offsetLeft - x) < Math.abs(a.offsetLeft - x) ? b : a)
  el.addEventListener('pointerdown', e => { if (e.button || !chosen()) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false } })
  el.addEventListener('pointermove', e => { if (!down || e.pointerId !== down.id) return; if (!down.moved) { if (Math.abs(e.clientX - down.x) < 7) return; if (Math.abs(e.clientY - down.y) > Math.abs(e.clientX - down.x)) { down = null; return } down.moved = held = true; el.setPointerCapture(e.pointerId); lens.classList.add('up') } aim = at(e); go() })
  const up = e => { if (!down || e.pointerId !== down.id) return; const moved = down.moved; down = null; if (!moved) return; held = false; const b = nearest(); aim = b.offsetLeft; go(); if (e.type === 'pointerup' && b !== chosen()) { b.click() } swallow = true; setTimeout(() => swallow = false, 60); if (e.type !== 'pointerup') settle() }
  let swallow = false; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  // Letting go after a pull isn't also a tap on what happens to be underneath.
  el.addEventListener('click', e => { if (swallow && e.isTrusted) { e.stopPropagation(); e.preventDefault() } }, true)
}

/** Frosted glass for a panel: a tiny, blurred picture of the colours behind it, made once as it opens. A live blur would be worked out anew for every step the panel moves, and stutter on a phone. */
export function frost(panel) {
  const small = 10, w = Math.ceil(innerWidth / small), h = Math.ceil(innerHeight / small), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h
  const player = document.querySelector('.flight .player'), from = player ?? document.querySelector('.stage .reading') ?? [...document.querySelectorAll('.under .page:not([hidden])')].at(-1); if (!from) return
  const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight ? [r.x / small, r.y / small, r.width / small, r.height / small] : null }, solid = s => s && !/, 0\)$|transparent/.test(s)
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--paper'); g.fillRect(0, 0, w, h)
  // The page's own colour only tints the glass; pictures and buttons shine through as patches of light.
  const patch = (e, a) => { const r = seen(e), k = r && getComputedStyle(e).backgroundColor; if (!r || !solid(k)) return; g.globalAlpha = a; g.fillStyle = k; g.beginPath(); g.roundRect(...r, Math.min(r[2], r[3]) / 2 * (r[3] < 9)); g.fill() }
  if (player) { // The player is all one colour. Two pools of it keep the glass grey between them.
    patch(player.querySelector('.wash'), .14); g.globalAlpha = .75; g.fillStyle = getComputedStyle(player.querySelector('.wash')).backgroundColor; for (const [x, y, r] of [[.1, .74, .2], [.94, .9, .24]]) { g.beginPath(); g.ellipse(x * w, y * h, r * w, r * w, 0, 0, 7); g.fill() }
  }
   for (const e of from.querySelectorAll('.lead, .top, .card.today')) patch(e, .6); for (const e of from.querySelectorAll('.play.large, .round, .solid.white, .tools')) patch(e, .8); g.globalAlpha = 1
  for (const i of from.querySelectorAll('.cover img, .art img')) { const r = i.complete && i.naturalWidth && seen(i); if (r) try { g.drawImage(i, ...r) } catch { } }
  const d = g.getImageData(0, 0, w, h), n = w * h; let a = Float32Array.from(d.data), b = new Float32Array(a.length)
  const blur = (step, long, lines, next, r) => { for (let l = 0; l < lines; l++) for (let k = 0; k < 3; k++) { const at = i => (l * next + Math.min(long - 1, Math.max(0, i)) * step) * 4 + k; let s = 0; for (let i = -r; i <= r; i++) s += a[at(i)]; for (let i = 0; i < long; i++) { b[at(i)] = s / (2 * r + 1); s += a[at(i + r + 1)] - a[at(i - r)] } } [a, b] = [b, a] }
  for (let t = 0; t < 3; t++) { blur(1, w, h, w, 3); blur(w, h, w, 1, 3) }
  for (let i = 0; i < n; i++) { const m = (a[i * 4] + a[i * 4 + 1] + a[i * 4 + 2]) / 3; for (let k = 0; k < 3; k++) d.data[i * 4 + k] = m + (a[i * 4 + k] - m) * 1.35; d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); const s = getComputedStyle(panel); panel.style.setProperty('--behind', `url(${c.toDataURL()}) left ${-panel.offsetLeft}px bottom ${-parseFloat(s.marginBottom)}px / ${w * small}px ${h * small}px no-repeat padding-box`)
}
