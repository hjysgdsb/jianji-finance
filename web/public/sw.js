/**
 * 简记 PWA Service Worker
 *   - 页面外壳（index.html、图标、manifest）：预缓存，离线也能打开
 *   - 带 hash 的静态资源（/assets/**）：缓存优先，命中直接返回
 *   - 页面导航：网络优先，断网时回退到缓存的 index.html（SPA 路由不 404）
 *   - /api 接口：一律不缓存、直接走网络（账单属于隐私数据，不落到 Cache Storage）
 */
const CACHE_NAME = 'jianji-shell-v1';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/favicon-64.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // 接口请求不走缓存：实时数据 + 隐私数据
  if (url.pathname.startsWith('/api')) return;

  // 1) 页面导航：网络优先，断网回退缓存的 index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // 2) 带 hash 的构建产物：缓存优先
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // 3) 其他同源静态文件（图标、manifest 等）：缓存优先，没有就请求并缓存
  if (!url.pathname.startsWith('/sw.js')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((res) => {
              if (res.ok && res.type === 'basic') {
                const copy = res.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
              }
              return res;
            })
            .catch(() => cached),
      ),
    );
  }
});