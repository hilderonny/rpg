// Offline support: network first; offline the copy that was cached as a whole when this version was installed.
// The origin is shared with other projects: touch only caches whose name starts with PREFIX.
const PREFIX = 'hilderonny-rpg';
const VERSION = 'c53f71ef0fc0'; // written by npm run precache
const CACHE = `${PREFIX}-${VERSION}`;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(fillCache());
});

async function fillCache() {
  const files = await (await fetch('precache.json', { cache: 'no-cache' })).json();
  const cache = await caches.open(CACHE);
  await cache.addAll(['./', ...files].map((file) => new Request(file, { cache: 'no-cache' })));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(cleanUp());
});

async function cleanUp() {
  const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(request));
});

async function answer(request) {
  try {
    return await fetch(request.url, { cache: 'no-cache' });
  } catch (error) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request.url, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}
