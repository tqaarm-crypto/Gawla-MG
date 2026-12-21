/* جولة — service worker بسيط: بيكاش الشاشة والأيقونات عشان البرنامج يفتح بسرعة
   ويفتح كمان من غير نت. مبيلمسش أي نداء للسكريبت: كل طلبات /exec على أصل تاني
   وكل الطلبات اللي مش GET بتعدي للشبكة زي ما هي. */
const CACHE = 'jawla-shell-v6';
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
  /* أي حاجة مش GET (يعني كل نداءات البيانات) بتعدي على طول */
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  /* السكريبت و أي حاجة على أصل تاني: ممنوع نتدخل */
  if (url.origin !== self.location.origin) return;
  /* ملف الـservice worker نفسه ما يتكاشش */
  if (url.pathname.endsWith('/sw.js')) return;

  if (req.mode === 'navigate') {
    /* الشاشة: الشبكة الأول (بمهلة قصيرة) عشان ما يبقاش فيه نسخة قديمة،
       ولو مفيش نت نفتح آخر نسخة محفوظة */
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

  /* الأيقونات والملفات الصغيرة: من الكاش فورًا، وبنحدّثها في الخلفية */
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
