// Murmur's library, kept in the browser's own storage on this device.
const open = new Promise((yes, no) => {
  const r = indexedDB.open('murmur', 1)
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('books', { keyPath: 'id', autoIncrement: true }); for (const s of ['texts', 'covers', 'times']) d.createObjectStore(s); d.createObjectStore('audio'); d.createObjectStore('marks', { keyPath: 'id', autoIncrement: true }); d.createObjectStore('days', { keyPath: 'date' }); d.createObjectStore('lists', { keyPath: 'id', autoIncrement: true }) }
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); yes(r.result) }; r.onerror = () => no(r.error)
})
export const ask = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) })
async function on(stores, mode, f) { const t = (await open).transaction(stores, mode), done = new Promise((yes, no) => { t.oncomplete = yes; t.onerror = t.onabort = () => no(t.error) }), [r] = await Promise.all([f(...[].concat(stores).map(s => t.objectStore(s))), done]); return r }
export const get = (s, k) => on(s, 'readonly', o => ask(o.get(k))), all = (s, r) => on(s, 'readonly', o => ask(o.getAll(r))), keys = (s, r) => on(s, 'readonly', o => ask(o.getAllKeys(r)))
export const put = (s, v, k) => on(s, 'readwrite', o => ask(k === undefined ? o.put(v) : o.put(v, k))), del = (s, k) => on(s, 'readwrite', o => ask(o.delete(k)))
export const range = (b, a = 0, z = Infinity) => IDBKeyRange.bound([b, a], [b, z])
export { on }
