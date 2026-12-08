/*
 * 離線快取(獨立版用;claude.ai 頁框裡不會註冊)。
 * 安裝時:抓一次首頁,把首頁和它引用的程式檔、圖示全部存起來 → 第一次打開之後,沒網路也能玩。
 * 網頁本身:先上網拿最新版,拿不到(離線)才用存起來的;其他檔案(檔名帶雜湊、不會變):先用存起來的。
 * 存檔不在這裡,在瀏覽器的 localStorage(只在這支手機)。
 */
const CACHE = 'poker-mtt-v2'; // v2:換了圖示與載入畫面,舊快取在 activate 時刪掉

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const res = await fetch('./', { cache: 'no-cache' });
    const html = await res.clone().text();
    await cache.put('./', res.clone());
    await cache.put('./index.html', res);
    const refs = Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g), (m) => m[1]);
    // 圖示檔名沒帶雜湊,換圖後要回網站拿,不能吃瀏覽器暫存的舊圖
    const urls = Array.from(new Set([...refs, './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png']));
    await cache.addAll(urls.map((u) => new Request(u, { cache: 'no-cache' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // no-cache:一定回網站確認(沒變只回 304)。不加的話會吃瀏覽器暫存,GitHub Pages 給 10 分鐘,更新後還看到舊版
        const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
        const cache = await caches.open(CACHE);
        cache.put('./index.html', res.clone());
        return res;
      } catch {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) { const cache = await caches.open(CACHE); cache.put(req, res.clone()); }
    return res;
  })());
});
