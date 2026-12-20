// Fooder offline support. Every file of the game is kept in a cache named after the build, the first
// time it is downloaded; after that the game loads (and plays) without a connection.
// The page itself is fetched fresh when online, so a new build is picked up on the next visit; the
// game's big files carry the build in their names, so old and new never mix.
'use strict';
const BUILD = '202612202252';
const CACHE = 'fooder-' + BUILD;
const CORE = ['./', 'index.html', 'index.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
	'apple-touch-icon.png', 'index.audio.worklet.js', 'index.audio.position.worklet.js'];

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('fooder-') && k !== CACHE).map((k) => caches.delete(k))))
		.then(() => self.clients.claim()));
});

function isPage(req) {
	return req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
}

self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) {
		return;
	}
	if (isPage(req)) {
		// the page: network first (to see new builds), the saved copy when offline
		e.respondWith(fetch(req).then((res) => {
			if (res.ok) {
				const copy = res.clone();
				caches.open(CACHE).then((c) => c.put('index.html', copy));
			}
			return res;
		}).catch(() => caches.match('index.html', { cacheName: CACHE }).then((r) => r || caches.match('./'))));
		return;
	}
	// everything else: the saved copy, or download it and save it
	e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => {
		if (hit) {
			return hit;
		}
		return fetch(req).then((res) => {
			if (res.ok && res.status === 200) {
				c.put(req, res.clone()).catch(() => {});
			}
			return res;
		});
	})));
});
