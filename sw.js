// Caches the app itself so it opens without internet. Videos live in IndexedDB, not here.
const V = 90;   // change on every release, here and in the ?v= on index.html's scripts
const CACHE = 'wordbreak-v' + V;
const PHOTOS = 'wordbreak-photos';   // pictures from other websites, kept between updates
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'listen-engine.js', 'listen.html', 'audio.js', 'bugs.js', 'glyphs.js', 'draw.js', 'pictures.js', 'dots.js', 'spell.js', 'first.js', 'img/games/pick3.jpg', 'img/games/picktrain.jpg', 'freescene.js', 'playground.js', 'memory.js', 'puzzle.js', 'wood.js', 'piano.js', 'spot.js', 'pipes.js', 'img/games/pipes.jpg', 'img/games/pipesl1.jpg', 'img/games/pipesl2.jpg', 'img/games/pipesl3.jpg', 'img/games/spot.jpg', 'img/games/spotl1.jpg', 'img/games/spotl2.jpg', 'img/games/spotl3.jpg', 'img/games/wood.jpg', 'img/games/woodl1.jpg', 'img/games/woodl2.jpg', 'img/games/woodl3.jpg', 'img/games/piano.jpg', 'img/games/pianol1.jpg', 'img/games/pianol2.jpg', 'img/games/pianol3.jpg', 'world.js', 'img/games/memory.jpg', 'img/games/puzzle.jpg', 'img/games/puzl1.jpg', 'img/games/puzl2.jpg', 'img/games/puzl3.jpg', 'img/games/playslide.jpg', 'img/games/scenethings.jpg', 'img/games/first.jpg', 'img/games/firstl1.jpg', 'img/games/firstl2.jpg', 'img/games/spell.jpg', 'img/games/spelll1.jpg', 'img/games/spelll2.jpg', 'img/games/spelll3.jpg', 'img/games/pick.jpg', 'img/games/say.jpg', 'img/games/words.jpg', 'img/games/numbers.jpg', 'img/games/hundred.jpg', 'img/games/letters.jpg', 'img/games/drawnum.jpg', 'img/games/drawlet.jpg', 'img/games/drawl1.jpg', 'img/games/drawl2.jpg', 'img/games/drawl3.jpg', 'img/games/abcl1.jpg', 'img/games/abcl2.jpg', 'img/games/abcl3.jpg', 'img/games/shapes.jpg', 'img/games/objects.jpg', 'img/games/scenes.jpg', 'img/games/shapel1.jpg', 'img/games/shapel2.jpg', 'img/games/shapel3.jpg', 'img/games/scenel1.jpg', 'img/games/scenel2.jpg', 'img/games/scenel3.jpg', 'img/games/objl1.jpg', 'img/games/objl2.jpg', 'img/games/objl3.jpg',
  'img/angry.png', 'img/apple.png', 'img/banana.png', 'img/bird.png', 'img/black.png', 'img/blue.png', 'img/bread.png', 'img/broccoli.png', 'img/brown.png', 'img/carrot.png', 'img/cat.png', 'img/cheese.png', 'img/chicken.svg', 'img/cow.png', 'img/crying.png', 'img/dog.png', 'img/duck.png', 'img/egg.png', 'img/fish.png', 'img/frog.svg', 'img/grapes.png', 'img/green.png', 'img/happy.png', 'img/horse.png', 'img/milk.png', 'img/orange.png', 'img/pig.png', 'img/pink.png', 'img/pizza.png', 'img/purple.png', 'img/rabbit.png', 'img/red.png', 'img/sad.png', 'img/scared.png', 'img/sheep.png', 'img/silly.png', 'img/sleepy.png', 'img/strawberry.png', 'img/surprised.png', 'img/watermelon.png', 'img/white.png', 'img/worried.png', 'img/yellow.png',
  'img/fb/ball.png', 'img/fb/bath.png', 'img/fb/beans.png', 'img/fb/bed.png', 'img/fb/bike.png', 'img/fb/boat.png', 'img/fb/book.png', 'img/fb/bowl.png', 'img/fb/bridge.png', 'img/fb/brother.png', 'img/fb/brushing_teeth.png', 'img/fb/bus.png', 'img/fb/cafe.png', 'img/fb/car.png', 'img/fb/chair.png', 'img/fb/church.png', 'img/fb/clean.png', 'img/fb/closed.png', 'img/fb/cold.png', 'img/fb/cup.png', 'img/fb/daddy.png', 'img/fb/door.png', 'img/fb/drinking.png', 'img/fb/ears.png', 'img/fb/eating.png', 'img/fb/eyes.png', 'img/fb/feet.png', 'img/fb/ferry.png', 'img/fb/fire_engine.png', 'img/fb/hair.png', 'img/fb/hands.png', 'img/fb/hat.png', 'img/fb/home.png', 'img/fb/hot.png', 'img/fb/jacket.png', 'img/fb/ladder.png', 'img/fb/market.png', 'img/fb/mouth.png', 'img/fb/mummy.png', 'img/fb/nose.png', 'img/fb/pants.png', 'img/fb/peanuts.png', 'img/fb/peas.png', 'img/fb/plane.png', 'img/fb/plate.png', 'img/fb/playground.png', 'img/fb/pool.png', 'img/fb/reading.png', 'img/fb/rice_cracker.png', 'img/fb/roundabout.png', 'img/fb/running.png', 'img/fb/sandwich.png', 'img/fb/shoes.png', 'img/fb/sister.png', 'img/fb/sitting.png', 'img/fb/sleeping.png', 'img/fb/slide.png', 'img/fb/socks.png', 'img/fb/spoon.png', 'img/fb/toothbrush.png', 'img/fb/tractor.png', 'img/fb/train.png', 'img/fb/truck.png', 'img/fb/walk.png', 'img/fb/washing.png', 'img/fb/wet.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(/\.js$/.test(u) ? u + '?v=' + V : u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first (so updates arrive on the next open), cache as the fallback when offline.
self.addEventListener('fetch', e => {
  // pictures from other websites: use the saved copy if there is one, otherwise download and save it
  if (e.request.method === 'GET' && e.request.destination === 'image' && new URL(e.request.url).origin !== location.origin) {
    // Saved copies of other sites' pictures: Chrome counts each one as several MB of the storage allowance
    // (the tablet's free space), which is fine for a few hundred pictures.
    const url = e.request.url;
    e.respondWith(caches.open(PHOTOS).then(c => c.match(url).then(hit => hit ||
      fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' })
        .catch(() => fetch(e.request))
        .then(res => { if (res.ok || res.type === 'opaque') c.put(url, res.clone()); return res; }))));
    return;
  }
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // opening the app: ask GitHub for the page with a one-off address, so no copy kept by GitHub's servers
  // (up to 10 minutes old) or the browser is used. Other files: check for a newer copy every time.
  const fresh = e.request.mode === 'navigate'
    ? fetch(e.request.url.split('#')[0] + (e.request.url.includes('?') ? '&' : '?') + 'fresh=' + Date.now(), { cache: 'no-store' })
    : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(
    fresh.then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
