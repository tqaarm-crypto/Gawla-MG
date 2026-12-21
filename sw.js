/* جولة — service worker v7 (21 ديسمبر 2026)
   - بيكاش الشاشة والأيقونات: البرنامج بيفتح بسرعة ويفتح من غير نت.
   - srv.json مبيتخزنش أبدًا (ده إعداد السيرفر، لازم يتقرا من الشبكة كل مرة).
   - أي طلب مش GET، وأي طلب على أصل تاني، بيعدي للشبكة زي ما هو.
   - الشاشة: الشبكة الأول بمهلة قصيرة، ولو مفيش نت بيفتح آخر نسخة محفوظة. */
const CACHE = 'jawla-shell-v7';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const NAV_TIMEOUT = 2500;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cachedShell() {
  return caches.match('./index.html').then(hit => hit || caches.match('./'));
}

function refreshShell(req) {
  return fetch(req).then(res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  /* إعداد السيرفر: شبكة بس — ممنوع يتخزن */
  if (/\/srv\.json$/i.test(url.pathname)) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (req.mode === 'navigate') {
    e.respondWith(new Promise(resolve => {
      let done = false;
      const finish = r => { if (!done) { done = true; resolve(r); } };
      const timer = setTimeout(() => { cachedShell().then(r => r && finish(r)); }, NAV_TIMEOUT);
      refreshShell(req)
        .then(r => { clearTimeout(timer); finish(r); })
        .catch(() => { clearTimeout(timer); cachedShell().then(r => finish(r || Response.error())); });
    }));
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
