// Service worker — app shell cached for offline; network-first so new deploys show up immediately
const VERSION = 'dp-v113';   // ขึ้นเวอร์ชันทุกครั้งที่แก้ไฟล์ใน public/ เพื่อล้างแคชเก่าของทุกเครื่อง
const SHELL = ['/', '/index.html', '/css/app.css', '/js/app.js', '/js/calc.js', '/js/score.js', '/js/parser.js', '/js/icons.js', '/js/branches.js', '/vendor/chart.umd.min.js', '/vendor/xlsx.full.min.js', '/img/slc-logo.png', '/manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;                       // never cache API
  const cacheFirst = url.pathname.startsWith('/vendor/');             // big libs rarely change
  e.respondWith(caches.open(VERSION).then(async cache => {
    const cached = await cache.match(e.request);
    if (cacheFirst && cached) return cached;
    // ไฟล์โค้ด (js/css/html) ต้อง revalidate กับ server เสมอ — เคยเจอเคสจริง (8 ก.ย. 2569) ที่เบราว์เซอร์
    // เสิร์ฟ app.js เก่าจาก HTTP cache ทั้งที่ไฟล์บนเครื่องใหม่แล้ว ทำให้ผู้ใช้เห็นข้อความ error ของโค้ดเวอร์ชันเก่า
    try { const res = await fetch(e.request, cacheFirst ? undefined : { cache: 'no-cache' }); if (res.ok) cache.put(e.request, res.clone()); return res; }
    catch { return cached || Response.error(); }
  }));
});
