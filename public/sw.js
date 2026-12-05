const CACHE_VERSION = 'hcl-v2';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const MEDIAPIPE_CACHE = `${CACHE_VERSION}-mediapipe`;

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

const MEDIAPIPE_PRECACHE = [
  '/mediapipe/hand_landmarker.task',
  '/mediapipe/wasm/vision_wasm_internal.js',
  '/mediapipe/wasm/vision_wasm_internal.wasm',
  '/mediapipe/wasm/vision_wasm_module_internal.js',
  '/mediapipe/wasm/vision_wasm_module_internal.wasm',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      await shell.addAll(SHELL_URLS);

      // Attempt best-effort precaching of self-hosted MediaPipe runtime & model
      const mp = await caches.open(MEDIAPIPE_CACHE);
      await Promise.allSettled(
        MEDIAPIPE_PRECACHE.map(async (url) => {
          const res = await fetch(url);
          const ct = res.headers.get('content-type') || '';
          if (res.ok && !ct.includes('text/html')) {
            await mp.put(url, res);
          }
        })
      );
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.startsWith(CACHE_VERSION))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isMediaPipeAsset(url) {
  return (
    url.pathname.startsWith('/mediapipe/') ||
    url.hostname === 'cdn.jsdelivr.net' ||
    url.hostname === 'storage.googleapis.com'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache API, WebSocket, or Cloudflare internal endpoints
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/') || url.pathname.startsWith('/cdn-cgi/')) {
    return;
  }

  // MediaPipe model & WASM runtime: Cache-First so camera works offline
  if (isMediaPipeAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(MEDIAPIPE_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;

        const res = await fetch(request);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) {
          cache.put(request, res.clone()).catch(() => {});
        }
        return res;
      })()
    );
    return;
  }

  // Navigation requests: Network-First with offline app-shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            const cache = await caches.open(SHELL_CACHE);
            cache.put('/index.html', fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
        }
      })()
    );
    return;
  }

  // Same-origin static assets (/assets/*, icons, manifest): Stale-While-Revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res.ok) {
              cache.put(request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || (await networkPromise);
      })()
    );
  }
});
