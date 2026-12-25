// 離線快取。VERSION 由 `npm run build` 依檔案內容產生,不要手改;
// 內容一變 VERSION 就變,iPad 才會抓到新版。
const VERSION = 'c6c72da4de29';
const PREFIX = 'block-buddies-'; // 沿用舊名,才清得掉舊版的快取
const FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'js/main.js',
  'js/game.js',
  'js/write.js',
  'js/art.js',
  'js/sound.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PREFIX + VERSION);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 同一個 github.io 網域可能還有別的專案,只刪自己的舊快取。
    const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== PREFIX + VERSION);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(PREFIX + VERSION);
    return (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request);
  })());
});
