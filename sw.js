// Caches the app itself so it opens without internet. Videos live in IndexedDB, not here.
const CACHE = 'wordbreak-v3';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'img/angry.png', 'img/apple.png', 'img/banana.png', 'img/bird.png', 'img/black.png', 'img/blue.png', 'img/bread.png', 'img/broccoli.png', 'img/brown.png', 'img/carrot.png', 'img/cat.png', 'img/cheese.png', 'img/chicken.svg', 'img/cow.png', 'img/crying.png', 'img/dog.png', 'img/duck.png', 'img/egg.png', 'img/fish.png', 'img/frog.svg', 'img/grapes.png', 'img/green.png', 'img/happy.png', 'img/horse.png', 'img/milk.png', 'img/orange.png', 'img/pig.png', 'img/pink.png', 'img/pizza.png', 'img/purple.png', 'img/rabbit.png', 'img/red.png', 'img/sad.png', 'img/scared.png', 'img/sheep.png', 'img/silly.png', 'img/sleepy.png', 'img/strawberry.png', 'img/surprised.png', 'img/watermelon.png', 'img/white.png', 'img/worried.png', 'img/yellow.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first (so updates arrive on the next open), cache as the fallback when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: always check GitHub for a newer copy instead of reusing one for 10 minutes
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
