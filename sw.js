const CACHE_NAME = 'acoustic-lounge-v1';
const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './pose1.jpg',
    './pose2.jpg',
    './pose3.jpg',
    './icon-512.jpg'
];

// 1. Install: Simpan semua aset inti & 3 gambar pose agar transisi instan tanpa kedip
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
    );
    self.skipWaiting();
});

// 2. Activate: Bersihkan cache versi lama secara otomatis
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

// 3. Fetch: Pisahkan lintas domain (MP3 & API GitHub), HTML, dan aset lokal
self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);

    if (req.method !== 'GET') return;

    // Bypass semua request lintas domain (termasuk api.github.com & MP3 dari akun fatchurohman)
    if (url.origin !== self.location.origin) return;

    // Bypass file audio & Range Request jika suatu saat ada file audio lokal di repo ini
    if (
        req.headers.has('range') ||
        req.destination === 'audio' ||
        /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(url.pathname)
    ) {
        return;
    }

    // index.html & link share WA (?lagu=...): Network-First agar update kode langsung masuk
    if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
                    }
                    return res;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Gambar pose, ikon, dan manifest: Stale-While-Revalidate (instan dari cache)
    event.respondWith(
        caches.match(req).then((cached) => {
            const networkFetch = fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                    }
                    return res;
                })
                .catch(() => cached || new Response('', { status: 504 }));

            return cached || networkFetch;
        })
    );
});
