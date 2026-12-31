/* X 发帖排期工作台 Service Worker (V28) — Stale-While-Revalidate for instant repeat opens */
const CACHE_NAME = 'x-post-studio-v28';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isHtmlReq(req, url) {
  return req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
}

function responseChanged(prev, next) {
  if (!prev || !next) return false;
  const pe = prev.headers.get('etag');
  const ne = next.headers.get('etag');
  if (pe && ne) return pe !== ne;
  const pm = prev.headers.get('last-modified');
  const nm = next.headers.get('last-modified');
  if (pm && nm) return pm !== nm;
  const pl = prev.headers.get('content-length');
  const nl = next.headers.get('content-length');
  if (pl && nl) return pl !== nl;
  return false;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  // Never intercept external API calls (Gemini, GitHub Gist, FxTwitter, Webhook, Translation, Inbox)
  if (url.origin !== self.location.origin) return;

  const html = isHtmlReq(req, url);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);

    const netPromise = fetch(req, { cache: 'no-cache' }).then(async (res) => {
      if (res && res.ok && res.type === 'basic') {
        const changed = html && cached && responseChanged(cached, res);
        await cache.put(req, res.clone()).catch(() => {});
        if (changed) {
          const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          clients.forEach((c) => c.postMessage({ type: 'SW_UPDATED' }));
        }
      }
      return res;
    }).catch(() => null);

    if (cached) {
      event.waitUntil(netPromise);
      return cached;
    }
    const fresh = await netPromise;
    if (fresh) return fresh;
    return (await cache.match('./index.html')) || Response.error();
  })());
});
