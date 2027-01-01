// Caches the app itself so it opens without internet. Videos live in IndexedDB, not here.
const V = 115;   // change on every release, here and in the ?v= on index.html's scripts
const CACHE = 'wordbreak-v' + V;
const PHOTOS = 'wordbreak-photos';   // pictures from other websites, kept between updates
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'listen-engine.js', 'helpers.js', 'app/storage.js', 'app/words-data.js', 'app/pictures-for-words.js', 'app/voice-lines.js', 'app/loading.js', 'app/home-screen.js', 'app/player.js', 'app/fun-games.js', 'app/sound.js', 'app/game-flow.js', 'app/game-folders.js', 'app/score-page.js', 'app/pick-the-picture.js', 'app/say-the-word.js', 'app/game-starters.js', 'app/game-list.js', 'app/games-tab.js', 'app/parent-screen.js', 'app/rewards-tab.js', 'app/words-tab.js', 'app/settings-tab.js', 'app/progress-tab.js', 'app/word-packs.js', 'app/speed-check.js', 'listen.html', 'audio.js', 'bugs.js', 'glyphs.js', 'draw.js', 'pictures.js', 'dots.js', 'spell.js', 'first.js', 'freescene.js', 'playground-things.js', 'playground-high.js', 'playground-ground.js', 'playground.js', 'memory.js', 'puzzle.js', 'wood.js', 'piano.js', 'spot.js', 'img/games/rows.jpg', 'img/games/rowsl1.jpg', 'img/games/rowsl2.jpg', 'img/games/rowsl3.jpg', 'rows.js', 'bunny.js', 'robot.js', 'img/games/bunny.jpg', 'img/games/robot.jpg', 'stack-tower.js', 'toy-factory.js', 'block-crew.js', 'slime-drop.js', 'img/games/stack.jpg', 'img/games/stackl1.jpg', 'img/games/stackl2.jpg', 'img/games/stackl3.jpg', 'img/games/factory.jpg', 'img/games/factoryl1.jpg', 'img/games/factoryl2.jpg', 'img/games/factoryl3.jpg', 'img/games/crew.jpg', 'img/games/crewl1.jpg', 'img/games/crewl2.jpg', 'img/games/crewl3.jpg', 'img/games/slime.jpg', 'img/games/slimel1.jpg', 'img/games/slimel2.jpg', 'img/games/slimel3.jpg', 'img/games/bunnyl1.jpg', 'img/games/bunnyl2.jpg', 'img/games/bunnyl3.jpg', 'img/games/mouse.jpg', 'img/games/mousel0.jpg', 'img/games/mousel1.jpg', 'img/games/mousel2.jpg', 'img/games/mousel3.jpg', 'mouse-maze.js', 'contraptions.js', 'img/games/contraptionl1.jpg', 'img/games/contraptionl2.jpg', 'img/games/contraptionl3.jpg', 'img/games/contraptions.jpg', 'digger.js', 'blast-cave.js', 'img/games/blast.jpg', 'img/games/blastl1.jpg', 'img/games/blastl2.jpg', 'img/games/blastl3.jpg', 'img/games/digger.jpg', 'img/games/diggerl1.jpg', 'img/games/diggerl2.jpg', 'img/games/diggerl3.jpg', 'img/games/marblel1.jpg', 'img/games/marblel2.jpg', 'img/games/marblel3.jpg', 'img/games/marbles.jpg', 'marbles.js', 'swimmer.js', 'pipes.js', 'dressup.js', 'img/games/pipes.jpg', 'img/games/pipesl1.jpg', 'img/games/pipesl2.jpg', 'img/games/pipesl3.jpg', 'img/games/spot.jpg', 'img/games/spotl1.jpg', 'img/games/spotl2.jpg', 'img/games/spotl3.jpg', 'img/games/swimmer.jpg', 'img/games/swimmerl1.jpg', 'img/games/swimmerl2.jpg', 'img/games/swimmerl3.jpg', 'img/games/wood.jpg', 'img/games/woodc1.jpg', 'img/games/woodc2.jpg', 'img/games/woodc3.jpg', 'img/games/dressup.jpg', 'img/games/dressupl1.jpg', 'img/games/dressupl2.jpg', 'img/games/dressupl3.jpg', 'img/games/woodl1.jpg', 'img/games/woodl2.jpg', 'img/games/woodl3.jpg', 'img/games/piano.jpg', 'img/games/pianol1.jpg', 'img/games/pianol2.jpg', 'img/games/pianol3.jpg', 'world.js', 'img/games/memory.jpg', 'img/games/puzzle.jpg', 'img/games/puzl1.jpg', 'img/games/puzl2.jpg', 'img/games/puzl3.jpg', 'img/games/playslide.jpg', 'img/games/scenethings.jpg', 'img/games/first.jpg', 'img/games/firstl1.jpg', 'img/games/firstl2.jpg', 'img/games/spell.jpg', 'img/games/spelll1.jpg', 'img/games/spelll2.jpg', 'img/games/spelll3.jpg', 'img/games/pick.jpg', 'img/games/say.jpg', 'img/games/words.jpg', 'img/games/numbers.jpg', 'img/games/hundred.jpg', 'img/games/letters.jpg', 'img/games/writing.jpg', 'img/games/drawl1.jpg', 'img/games/drawl2.jpg', 'img/games/drawl3.jpg', 'img/games/abcl1.jpg', 'img/games/abcl2.jpg', 'img/games/abcl3.jpg', 'img/games/shapes.jpg', 'img/games/objects.jpg', 'img/games/scenes.jpg', 'img/games/shapel1.jpg', 'img/games/shapel2.jpg', 'img/games/shapel3.jpg', 'img/games/scenel1.jpg', 'img/games/scenel2.jpg', 'img/games/scenel3.jpg', 'img/games/objl1.jpg', 'img/games/objl2.jpg', 'img/games/objl3.jpg',
  'img/angry.png', 'img/apple.png', 'img/banana.png', 'img/bird.png', 'img/black.png', 'img/blue.png', 'img/bread.png', 'img/broccoli.png', 'img/brown.png', 'img/carrot.png', 'img/cat.png', 'img/cheese.png', 'img/chicken.svg', 'img/cow.png', 'img/crying.png', 'img/dog.png', 'img/duck.png', 'img/egg.png', 'img/fish.png', 'img/frog.svg', 'img/grapes.png', 'img/green.png', 'img/happy.png', 'img/horse.png', 'img/milk.png', 'img/orange.png', 'img/pig.png', 'img/pink.png', 'img/pizza.png', 'img/purple.png', 'img/rabbit.png', 'img/red.png', 'img/sad.png', 'img/scared.png', 'img/sheep.png', 'img/silly.png', 'img/sleepy.png', 'img/strawberry.png', 'img/surprised.png', 'img/watermelon.png', 'img/white.png', 'img/worried.png', 'img/yellow.png',
  'img/fb/ball.png', 'img/fb/bath.png', 'img/fb/beans.png', 'img/fb/bed.png', 'img/fb/bike.png', 'img/fb/boat.png', 'img/fb/book.png', 'img/fb/bowl.png', 'img/fb/bridge.png', 'img/fb/brother.png', 'img/fb/brushing_teeth.png', 'img/fb/bus.png', 'img/fb/cafe.png', 'img/fb/car.png', 'img/fb/chair.png', 'img/fb/church.png', 'img/fb/clean.png', 'img/fb/closed.png', 'img/fb/cold.png', 'img/fb/cup.png', 'img/fb/daddy.png', 'img/fb/door.png', 'img/fb/drinking.png', 'img/fb/ears.png', 'img/fb/eating.png', 'img/fb/eyes.png', 'img/fb/feet.png', 'img/fb/ferry.png', 'img/fb/fire_engine.png', 'img/fb/hair.png', 'img/fb/hands.png', 'img/fb/hat.png', 'img/fb/home.png', 'img/fb/hot.png', 'img/fb/jacket.png', 'img/fb/ladder.png', 'img/fb/market.png', 'img/fb/mouth.png', 'img/fb/mummy.png', 'img/fb/nose.png', 'img/fb/pants.png', 'img/fb/peanuts.png', 'img/fb/peas.png', 'img/fb/plane.png', 'img/fb/plate.png', 'img/fb/playground.png', 'img/fb/pool.png', 'img/fb/reading.png', 'img/fb/rice_cracker.png', 'img/fb/roundabout.png', 'img/fb/running.png', 'img/fb/sandwich.png', 'img/fb/shoes.png', 'img/fb/sister.png', 'img/fb/sitting.png', 'img/fb/sleeping.png', 'img/fb/slide.png', 'img/fb/socks.png', 'img/fb/spoon.png', 'img/fb/toothbrush.png', 'img/fb/tractor.png', 'img/fb/train.png', 'img/fb/truck.png', 'img/fb/walk.png', 'img/fb/washing.png', 'img/fb/wet.png',
  'visitors.js', 'img/animals/badger.png', 'img/animals/bat.png', 'img/animals/bee.png', 'img/animals/bird.png', 'img/animals/butterfly.png', 'img/animals/camel.png', 'img/animals/caterpillar.png', 'img/animals/cow.png', 'img/animals/crab.png', 'img/animals/deer.png', 'img/animals/dog.png', 'img/animals/dolphin.png', 'img/animals/dragon.png', 'img/animals/duck.png', 'img/animals/eagle.png', 'img/animals/elephant.png', 'img/animals/fish.png', 'img/animals/flamingo.png', 'img/animals/fox.png', 'img/animals/frog.svg', 'img/animals/giraffe.png', 'img/animals/goat.png', 'img/animals/goose.png', 'img/animals/gorilla.png', 'img/animals/hedgehog.png', 'img/animals/horse.png', 'img/animals/jellyfish.png', 'img/animals/kangaroo.png', 'img/animals/ladybird.png', 'img/animals/leopard.png', 'img/animals/lion.png', 'img/animals/lizard.png', 'img/animals/monkey.png', 'img/animals/mouse.png', 'img/animals/octopus.png', 'img/animals/orangutan.png', 'img/animals/otter.png', 'img/animals/owl.png', 'img/animals/parrot.png', 'img/animals/peacock.png', 'img/animals/penguin.png', 'img/animals/pig.png', 'img/animals/rabbit.png', 'img/animals/ram.png', 'img/animals/rhino.png', 'img/animals/rooster.png', 'img/animals/seal.png', 'img/animals/shark.png', 'img/animals/sheep.png', 'img/animals/snail.png', 'img/animals/snake.png', 'img/animals/squirrel.png', 'img/animals/swan.png', 'img/animals/tiger.png', 'img/animals/turtle.png', 'img/animals/unicorn.png', 'img/animals/whale.png', 'img/animals/worm.png', 'img/animals/zebra.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(/\.js$/.test(u) ? u + '?v=' + V : u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// The page comes from the internet first, so updates arrive on the next open.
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
  const url = new URL(e.request.url), saved = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  // opening the app: ask GitHub for the page with a one-off address, so no copy kept by GitHub's servers (up to 10 minutes
  // old) or the browser is used. With no internet, or asked for (?saved, when the newest didn't all arrive): the saved one,
  // whose files were all saved with it. The fresh page isn't kept: a new release is saved whole or not at all (install, above)
  if (e.request.mode === 'navigate') {
    const keep = () => saved().then(r => r || caches.match('index.html'));
    e.respondWith(url.searchParams.has('saved') ? keep()
      : fetch(url.href.split('#')[0] + (url.search ? '&' : '?') + 'fresh=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r : keep()).catch(keep));
    return;
  }
  // a script of a numbered release never changes: the saved copy, or the internet, but never another release's
  if (url.searchParams.has('v')) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request, { cache: 'no-cache' })));
    return;
  }
  // everything else (pictures, the preview pages): check for a newer copy every time
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      if (res.ok) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => saved().then(r => r || caches.match('index.html')))
  );
});
