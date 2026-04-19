const CACHE_NAME = "investment-tracker-v1";
const SHELL_ASSETS = ["/", "/index.html"];

const API_HOSTS = [
  "finnhub.io",
  "query1.finance.yahoo.com",
  "query2.finance.yahoo.com",
  "api.alternative.me",
  "supabase.co",
];

function isApiRequest(url) {
  return API_HOSTS.some((h) => url.hostname.includes(h));
}

function isStaticAsset(url) {
  return /\.(js|css|png|jpg|jpeg|svg|webp|woff2?|ico)(\?|$)/.test(
    url.pathname
  );
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  if (e.request.method !== "GET") return;

  if (isApiRequest(url)) {
    e.respondWith(networkFirst(e.request));
    return;
  }

  if (isStaticAsset(url)) {
    e.respondWith(cacheFirst(e.request));
    return;
  }

  e.respondWith(networkFirst(e.request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response("Offline", { status: 503 });
  }
}
