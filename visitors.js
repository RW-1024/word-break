/* Animals that come to visit a finished scene (Draw a scene): three or four that really live there come in one
   after another, each in its own way (walking, hopping, swimming, flying), and its name is said as it arrives.
   Then they enjoy the scene together for a moment.
   Where they can go is in the scene itself (SCENES in pictures.js), in the scene's own units (240 x 150):
     visitors    the animals that live there; the first one always comes
     feetAt      [from, to]: how far down the picture animals on the ground stand
     waterAt     [from, to]: where the top of the water is for the ones that swim; no water if it's left out
     swimAcross  [from, to]: the part of the water they stop in, if something nearer stands in front of the rest
     underwater  everything swims, all over the picture (only the crab stays on the sea floor)
     ice         there's no ground, so the ones that don't swim ride on a piece of floating ice
   window.SceneVisitors.visit({ root, scene, place (the scene's { x, y, scale } in root, in px), greet() and
     say(text) -> Promise, alive() -> false once the game has been left }) -> Promise, when they've finished
   window.SceneVisitors.stop()
   window.SceneVisitors.LINES: everything it can say, for the list of lines to record */
(function () {
  const WIDE = 240;   // a scene's width, in its own units
  const MOVES = {     // how long each takes to come in (ms)
    walk: 1700, gallop: 1400, hop: 1700, waddle: 1900, scuttle: 1400, creep: 2600, swim: 1900, leap: 1700, flutter: 2000, buzz: 1700, glide: 1700, perch: 1600,
  };
  const FLIES = ['flutter', 'buzz', 'glide'];
  /* name: [height in scene units (a house is about 50), how it moves, what else is different about it]
       says    what's said, if it isn't "A <name>!"
       faces   which way its picture looks: 'left' unless it's given; 'front' never needs turning round
       water   how it moves when there's water; without it, it stays on the ground
       file    its picture, if it isn't img/animals/<name>.png */
  const ANIMALS = {
    badger: [16, 'walk'], bat: [20, 'flutter', { faces: 'front' }], bee: [14, 'buzz'], bird: [15, 'perch'],
    butterfly: [17, 'flutter', { faces: 'front' }], camel: [42, 'walk'], caterpillar: [15, 'creep'], cow: [33, 'walk'],
    crab: [15, 'scuttle', { faces: 'front' }], deer: [37, 'walk'], dog: [21, 'walk'], dolphin: [29, 'leap', { water: 'leap' }],
    dragon: [40, 'glide'], duck: [18, 'waddle', { water: 'swim' }], eagle: [22, 'glide', { says: 'An eagle!' }],
    elephant: [46, 'walk', { says: 'An elephant!' }], fish: [17, 'leap', { water: 'leap' }], flamingo: [32, 'walk'],
    fox: [24, 'walk'], frog: [17, 'hop', { faces: 'right', file: 'frog.svg' }], giraffe: [60, 'walk'], goat: [27, 'walk'],
    goose: [23, 'waddle'], gorilla: [36, 'walk'], hedgehog: [15, 'walk'], horse: [39, 'gallop'],
    jellyfish: [26, 'swim', { faces: 'front', water: 'swim' }], kangaroo: [36, 'hop'], ladybird: [15, 'scuttle', { faces: 'front' }],
    leopard: [26, 'walk'], lion: [36, 'walk'], lizard: [15, 'scuttle'], monkey: [25, 'hop'], mouse: [15, 'scuttle'],
    octopus: [27, 'swim', { says: 'An octopus!', faces: 'front', water: 'swim' }],
    orangutan: [30, 'waddle', { says: 'An orangutan!', faces: 'front' }], otter: [19, 'swim', { says: 'An otter!', water: 'swim' }],
    owl: [21, 'perch', { says: 'An owl!', faces: 'front' }], parrot: [20, 'perch'], peacock: [30, 'walk', { faces: 'front' }],
    penguin: [25, 'waddle', { faces: 'front' }], pig: [22, 'walk'], 'polar bear': [31, 'walk', { file: 'polarbear.png' }],
    rabbit: [20, 'hop'], ram: [28, 'walk'], rhino: [32, 'walk'], rooster: [20, 'walk'], seal: [20, 'waddle'],
    shark: [34, 'swim', { water: 'swim' }], sheep: [26, 'walk'], snail: [16, 'creep'], snake: [19, 'creep'], squirrel: [18, 'hop'],
    swan: [25, 'swim', { water: 'swim' }], tiger: [30, 'walk'], turtle: [15, 'creep'], unicorn: [44, 'gallop', { says: 'A unicorn!' }],
    whale: [38, 'swim', { water: 'swim' }], worm: [16, 'creep'], zebra: [39, 'walk'],
  };
  const lineOf = name => (ANIMALS[name][2] || {}).says || `A ${name}!`;
  const fileOf = name => 'img/animals/' + ((ANIMALS[name][2] || {}).file || name + '.png');
  const LINES = { greet: 'Look who came to play!', ...Object.fromEntries(Object.keys(ANIMALS).map(name => [name, lineOf(name)])) };

  const CSS = `
  .svBox { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 3; }
  .svAnimal { position: absolute; left: 0; top: 0; visibility: hidden; will-change: transform; }
  .svAnimal img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; max-width: none; }
  .svWater, .svGait, .svTurn { position: absolute; inset: 0; }
  .svGait { transform-origin: 50% 100%; }
  .svRight { transform: scaleX(-1); }
  .svShadow { position: absolute; left: 8%; right: 8%; bottom: -4%; height: 11%; border-radius: 50%; background: rgba(0, 0, 0, .2); }
  .svAnimal svg { position: absolute; left: -14%; width: 128%; overflow: visible; }
  .svwalk { animation: svWalk .32s ease-in-out infinite alternate; }
  .svgallop { animation: svGallop .36s ease-in-out infinite alternate; }
  .svhop { animation: svHop .48s ease-in-out infinite alternate; }
  .svwaddle { animation: svWaddle .28s ease-in-out infinite alternate; }
  .svscuttle { animation: svScuttle .1s linear infinite alternate; }
  .svcreep { animation: svCreep .5s ease-in-out infinite alternate; }
  .svswim { animation: svSwim .8s ease-in-out infinite alternate; transform-origin: 50% 60%; }
  .svleap { animation: svLeap 1.15s ease-in-out infinite; transform-origin: 50% 60%; }
  .svflutter { animation: svFlutter .17s ease-in-out infinite alternate; }
  .svbuzz { animation: svBuzz .12s linear infinite alternate; }
  .svglide, .svperch { animation: svGlide .5s ease-in-out infinite alternate; transform-origin: 50% 50%; }
  .svstill { animation: svStill .9s ease-in-out infinite alternate; }
  .svhappy { animation: svHappy .3s ease-out infinite alternate; }
  @keyframes svWalk { from { transform: rotate(-2deg); } to { transform: translateY(-3%) rotate(2deg); } }
  @keyframes svGallop { from { transform: rotate(-5deg); } to { transform: translateY(-9%) rotate(5deg); } }
  @keyframes svHop { from { transform: scaleY(.92); } 20% { transform: none; } to { transform: translateY(-38%) scaleY(1.04); } }
  @keyframes svWaddle { from { transform: rotate(-7deg); } to { transform: rotate(7deg); } }
  @keyframes svScuttle { from { transform: rotate(-2deg); } to { transform: translateY(-4%) rotate(2deg); } }
  @keyframes svCreep { from { transform: scaleX(.94); } to { transform: scaleX(1.06); } }
  @keyframes svSwim { from { transform: translateY(3%) rotate(-3deg); } to { transform: translateY(-5%) rotate(3deg); } }
  @keyframes svLeap { 0%, 100% { transform: translateY(18%); } 50% { transform: translateY(-50%); } }
  @keyframes svFlutter { from { transform: translateY(3%) scaleX(1); } to { transform: translateY(-4%) scaleX(.7); } }
  @keyframes svBuzz { from { transform: translateY(-5%) rotate(-3deg); } to { transform: translateY(5%) rotate(3deg); } }
  @keyframes svGlide { from { transform: translateY(5%) rotate(-3deg); } to { transform: translateY(-6%) rotate(4deg); } }
  @keyframes svStill { from { transform: none; } to { transform: scaleY(1.035); } }
  @keyframes svHappy { from { transform: scaleY(.95); } to { transform: translateY(-20%); } }`;
  function ensureCss() { if (!document.getElementById('svCss')) document.head.insertAdjacentHTML('beforeend', `<style id="svCss">${CSS}</style>`); }
  const ICE = '<svg viewBox="0 0 100 26" style="top:91%"><path d="M4 8 L16 1 L84 0 L97 7 L90 18 L62 25 L28 23 L9 17 Z" fill="#90caf9"/><path d="M4 8 L16 1 L84 0 L97 7 L80 13 L46 15 L16 13 Z" fill="#fafdff"/></svg>';
  const RIPPLE = '<svg viewBox="0 0 100 10" style="bottom:VV%"><path d="M4 5 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0 t12 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>';
  const SUNK = 0.2;   // how much of a swimming animal is under the water

  let visiting = null;   // the visit that's on: { box, over (ends it) }
  function stop() {
    if (!visiting) return;
    const { box, over, watch } = visiting; visiting = null;
    clearInterval(watch);
    box.getAnimations && box.getAnimations({ subtree: true }).forEach(a => a.cancel());
    box.remove(); over();
  }

  const between = ([from, to], part) => from + (to - from) * part;
  // who comes: the scene's first animal and two or three of the others, in any order
  function choose(scene) {
    const [first, ...others] = scene.visitors;
    return shuffle([first, ...shuffle(others).slice(0, Math.random() < 0.5 ? 2 : 3)]);
  }
  const loaded = img => new Promise(done => { if (img.complete) done(); else img.onload = img.onerror = done; });

  function visit({ root, scene, place, greet, say, alive, who = choose(scene) }) {
    stop(); ensureCss();
    const box = document.createElement('div'); box.className = 'svBox'; root.appendChild(box);
    return new Promise(over => {
      const me = visiting = { box, over, watch: setInterval(() => { if (visiting === me && !alive()) stop(); }, 100) };
      const here = () => { if (visiting === me && !alive()) stop(); return visiting === me; };
      show({ box, scene, place, greet, say, who, here }).catch(() => {}).then(() => { if (visiting === me) stop(); });
    });
  }

  async function show({ box, scene, place, greet, say, who, here }) {
    const pictures = who.map(name => { const img = new Image(); img.alt = ''; img.src = fileOf(name); return img; });
    const greeting = spoken(greet(), 1200, 2600);
    await Promise.race([Promise.all(pictures.map(loaded)), sleep(1500)]); if (!here()) return;
    who = who.map((name, i) => ({ name, img: pictures[i] })).filter(a => a.img.naturalWidth);   // one whose picture didn't arrive stays at home
    // each has its own part of the picture to stop in, and its own depth, so they don't hide each other
    const stops = shuffle(who.map((_, i) => i)), depths = shuffle(who.map((_, i) => (i + 0.5) / who.length));
    who.forEach((animal, i) => Object.assign(animal, { stop: stops[i], depth: depths[i] }, setOut(box, scene, place, animal, (stops[i] + 0.5) / who.length, depths[i])));
    for (const [i, animal] of who.entries()) {
      animal.comeIn();
      await Promise.all([sleep(500), i ? 0 : greeting]); if (!here()) return;
      await spoken(say(lineOf(animal.name)), 900, 2200); if (!here()) return;
    }
    await sleep(Math.max(0, ...who.map(animal => animal.arrivesAt - Date.now()))); if (!here()) return;
    who.forEach((animal, i) => setTimeout(animal.enjoy, i * 90));
    await sleep(1500);
  }

  // puts one animal just off the screen, ready to come in to its stop (across and depth: 0 to 1)
  function setOut(box, scene, place, { name, img }, across, depth) {
    const [tall, ownMove, { faces = 'left', water } = {}] = ANIMALS[name];
    const flies = FLIES.includes(ownMove), onFloor = name === 'crab';
    const swims = scene.underwater ? !onFloor : !!(water && scene.waterAt), surface = swims && !scene.underwater, onIce = scene.ice && !swims && !flies;
    const move = scene.underwater && swims ? 'swim' : swims ? water : ownMove;
    const h = tall * place.scale, w = h * img.naturalWidth / img.naturalHeight;
    const toX = place.x + between(surface && scene.swimAcross || [0, WIDE], across) * place.scale - w / 2;
    const level = flies ? between([34, 62], depth) + tall / 2 : scene.underwater && swims ? between([46, 104], depth) + tall / 2
      : surface ? between(scene.waterAt, depth) + tall * SUNK : between(scene.feetAt, depth);   // where its feet (or its lowest part) are
    const toY = place.y + level * place.scale - h, fromLeft = across < 0.5, fromX = fromLeft ? -w * 1.2 : box.clientWidth + w * 0.2;
    const fromY = move === 'perch' ? toY - 70 * place.scale : toY;

    const el = document.createElement('div'); el.className = 'svAnimal'; el.dataset.animal = name;
    el.style.cssText = `width:${w}px;height:${h}px;z-index:${flies ? 500 : Math.round(level)}`;
    // in the water, what's below the top of the water isn't seen
    el.innerHTML = `${onIce ? ICE : swims || flies ? '' : '<div class="svShadow"></div>'}<div class="svWater"><div class="svGait"><div class="svTurn"></div></div></div>${surface ? RIPPLE.replace('VV', SUNK * 100 - 5) : ''}`;
    if (surface) el.querySelector('.svWater').style.clipPath = `inset(-150% -50% ${SUNK * 100}% -50%)`;
    const gait = el.querySelector('.svGait'), turn = el.querySelector('.svTurn');
    turn.appendChild(img); if (faces !== 'front' && (faces === 'left') === fromLeft) turn.classList.add('svRight');
    el.style.transform = `translate(${fromX}px, ${fromY}px)`; box.appendChild(el);
    const shadow = el.querySelector('.svShadow');

    const time = MOVES[move], stays = swims || flies;
    return {
      arrivesAt: 0,
      comeIn() {
        this.arrivesAt = Date.now() + time;
        el.style.visibility = 'visible'; gait.classList.add('sv' + (onIce ? 'still' : move));
        const arrive = el.animate([{ transform: el.style.transform }, { transform: `translate(${toX}px, ${toY}px)` }], { duration: time, easing: 'cubic-bezier(.3, .5, .6, 1)', fill: 'forwards' });
        if (shadow && move === 'perch') shadow.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: time });
        arrive.onfinish = () => { if (!stays) gait.className = 'svGait svstill'; };
      },
      enjoy() { if (!stays) gait.className = 'svGait svhappy'; },   // the ones that swim or fly carry on
    };
  }

  window.SceneVisitors = { visit, stop, LINES, ANIMALS, fileOf };
})();
