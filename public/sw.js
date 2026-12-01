// NAADI's service worker: what the owner has opened stays on the device, so the shed works
// without signal. On mobile data it fetches nothing the page did not ask for:
//   install   the shell only (icon, manifest)
//   'warm'    the page that registered it, its scripts and styles, and its shed's models
//             (sent by the page after load; models are skipped under Save-Data)
//   on visit  every other page and asset as it is opened
//   'save-all' every page and model, only when the owner presses "Save NAADI for offline"
// Pages are network-first (fresh when online, cached when not); Next's hashed assets and the
// models are cache-first. The API is never cached.
const VERSION = 'naadi-v7';
const SHELL = ['/naadi.svg', '/manifest.webmanifest'];
const MACHINES = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08'];
const PAGES = ['/', '/floor', '/agents', '/lab', '/analyse', '/cluster', '/repair', '/simulate', '/story', '/rulebook', '/model', ...MACHINES.map((m) => '/machine/' + m)];
const MODELS = ['loom', 'motor', 'chakki', 'pump', 'worker_weaver', 'worker_mechanic'].map((m) => `/models/${m}.glb`);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(SHELL.map((a) => cache.add(a).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

/** A page and every script, style and font it references. */
async function keepPage(cache, page, assets) {
  try {
    const res = await fetch(page, { cache: 'no-cache' });
    if (!res.ok) return;
    const html = await res.clone().text();
    await cache.put(page, res);
    for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
  } catch { /* cached on the next visit instead */ }
}

async function keepAssets(cache, assets) {
  await Promise.all([...assets].map(async (a) => { if (!(await cache.match(a))) await cache.add(a).catch(() => {}); }));
}

const tell = async (msg) => { for (const c of await self.clients.matchAll()) c.postMessage(msg); };

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'warm') {
    event.waitUntil((async () => {
      const cache = await caches.open(VERSION);
      const assets = new Set();
      if (typeof d.route === 'string' && d.route.startsWith('/')) await keepPage(cache, d.route, assets);
      if (!d.saveData && Array.isArray(d.models)) for (const m of d.models) if (MODELS.includes(m)) assets.add(m);
      await keepAssets(cache, assets);
      await tell({ type: 'warmed' });
    })());
  } else if (d.type === 'save-all') {
    event.waitUntil((async () => {
      const cache = await caches.open(VERSION);
      const assets = new Set(MODELS);
      let done = 0;
      for (const page of PAGES) {
        await keepPage(cache, page, assets);
        done++;
        if (done % 4 === 0) await tell({ type: 'saving', done, total: PAGES.length });
      }
      await keepAssets(cache, assets);
      await tell({ type: 'saved' });
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/models/') || url.pathname.startsWith('/_next/image') || /\.(svg|png|jpg|webp|woff2)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }
  event.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await cache.match('/floor')) ?? (await cache.match('/')) ?? Response.error();
    return Response.error();
  }
}
