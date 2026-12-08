// 오프라인에서도 열리도록 앱 파일을 캐시한다. 온라인일 때는 항상 최신 파일을 받아 캐시를 갱신한다.
const CACHE = 'saegim-v19';
const ASSETS = ['./', 'index.html', 'style.css', 'books.js', 'app.js', 'words.json', 'manifest.webmanifest', 'bg.webp', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // 브라우저가 붙잡고 있는 예전 파일 대신 서버에 새 파일이 있는지 매번 확인한다.
    fetch(e.request.url, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./')))
  );
});
