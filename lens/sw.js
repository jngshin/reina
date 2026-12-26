// Keeps Reina on the glasses, so that opening her again downloads almost nothing. Every file but the page has the version in its
// address, so a kept copy is never out of date; the page is shown from the kept copy at once and looked up again behind it.
const BOX = 'reina-lens';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), v = u.searchParams.get('v'); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location.href).pathname)) return;
  const page = e.request.mode === 'navigate'; if (!page && !v) return; if (page && !/\/(index\.html)?$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), key = page ? new URL('./', location.href).href : e.request.url, kept = await box.match(key);
    const fresh = () => fetch(e.request, page ? { cache: 'no-cache' } : {}).then(async (r) => { if (r.ok) { if (!page) for (const k of await box.keys()) if (new URL(k.url).pathname === u.pathname) await box.delete(k); await box.put(key, r.clone()); } return r; });
    if (kept && !(page && v)) { if (page) e.waitUntil(fresh().catch(() => {})); return kept; }
    try { return await fresh(); } catch (x) { if (kept) return kept; throw x; }
  })());
});
