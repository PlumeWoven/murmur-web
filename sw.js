/* e2ec1bc31175 */
// Keeps Murmur on the device, so it opens without the internet, and gives its pages the headers that let the voice use several threads.
importScripts('files.js')
const root = new URL('.', location).href, { all, small, big } = self.FILES, key = f => `${root}${f}?${all[f][0]}`
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open('murmur'); await Promise.all(small.map(async f => { if (await c.match(key(f))) return; const r = await fetch(key(f), { cache: 'no-store' }); if (!r.ok) throw Error(`${f}: ${r.status}`); await c.put(key(f), r) })); if (!self.registration.active) await self.skipWaiting() })()))
self.addEventListener('activate', e => e.waitUntil((async () => { const wanted = new Set(Object.keys(all).map(key)); for (const n of ['murmur', 'murmur-big']) { const c = await caches.open(n); for (const r of await c.keys()) if (!wanted.has(r.url)) await c.delete(r) } await self.clients.claim() })()))
const isolated = r => { if (!r || r.type === 'opaque' || r.status === 0) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }) }
// A page that isn't in use asks for the new version at once.
self.addEventListener('message', e => { if (e.data === 'now') self.skipWaiting() })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(root)) return; let f = decodeURIComponent(u.pathname.slice(new URL(root).pathname.length)); if (!f || f.endsWith('/')) f += 'index.html'
  if (!all[f]) return; e.respondWith((async () => isolated(await caches.match(key(f)) ?? await fetch(e.request)))())
})
