/* Little World: a reward game (just for fun, not a learning game). A small top-down world with a little man.
   - Hold a finger down and he walks towards it. Tap a thing once and he walks over and works it until it's done
     (a tree chopped down, a rock broken up, a stone out of the mountain):
     tree: axe, it falls into a log (log and a sapling seed go into the bag), a stump is left that rots away
     rock: pickaxe, it breaks into three stones, pop pop pop
     grass tuft: scythe, fibre (tufts grow, dry out and die away by themselves over about 20 minutes)
     flower: picked
     mountains (the edge of the world): pickaxe, sparks, a stone now and then; they never break
   - The bag along the bottom has one slot per thing; empty slots are greyed. Drag a sapling onto the ground to
     plant it (it grows into a tree), flowers to throw a splash of flowers, anything else to put it down: he walks
     over and does it there. Dragging doesn't move him; tapping somewhere else instead cancels it.
   - The screen only moves when he leaves the middle third of the screen.
   - Wolves come out now and then; he swings his sword at one that's close by himself. Tapping a wolf is a big
     attack that stuns it with stars. A wolf hit enough times goes poof and leaves a pelt. A stunned wolf he walks
     away from runs off and leaves.
   - The build button (a little house and a hammer) shows what can be built; choosing one opens the building table, and
     the world waits. The table shows the building's blueprint with an empty place for every log, stone and so on, and
     along the bottom bundles of one to four of each from the bag. Bundles are dragged onto the blueprint until every
     place is full; one with too many for the places left bounces back. Nothing leaves the bag until the last piece is
     in, so closing the table (or the app) part way gives everything back.
   - A finished building goes into the "just built" place at the start of the bag (up to three kinds side by side, the
     newest first), and its see-through blueprint comes up near him: green where it fits, red where it doesn't. Drag it
     about (at the edge of the screen the view moves along), then the tick: he walks over and hammers it up. If he can't
     get there it goes up anyway. The other button, or dropping it on the bag, puts it back for later. A building stands
     on a rectangle of squares: exactly the squares something's in the way of are red, and that thing wobbles and is named.
     (A building from an older save, when they were all one square, grows to its size if there's room, or stays small.)
   - The smash button (a sledgehammer) lets him take one down: tap it (the buildings wobble), then tap a building; he
     walks over and smashes it, and it bursts into the things it was built from, which fly back into the bag. So he
     can always get out if he builds himself in.
   - The sawmill makes logs and the quarry makes stones, by themselves, one about every 6 seconds of play. What they make
     comes out on the building's own bit of belt. At the end of a belt is an arrow: drag it, and belt appears along the way
     the finger goes, square by square (free, as many as he likes). Dragging back along the belt makes it shorter. Straight
     over another belt makes a crossing, ending on one joins it. The smash button takes pieces up. Belts can be walked on.
   - What reaches a storehouse by belt goes into the bag. At the end of a belt that goes nowhere things wait, and the belt
     backs up to the mill, which stops. A tap takes something off a belt, and dropping something from the bag puts it on.
   - Farms grow wheat, a combiner ties bundles together, a splitter halves them, a taker takes one off, and the bakery turns
     a bundle of exactly three wheat into a loaf. Later an orchard, and a kitchen: two apples and a loaf make a pie.
   - A family moves into each house and would like some loaves: a place for each shows over the roof, and fills as they come by
     belt or are dragged from the bag. When it's full they come out and eat, the house gets something nice, another family
     comes along looking for a house, and something new comes into the build menu. They never go hungry or get sad.
   - A small picture at the side shows something worth doing next. A tap on it opens the menu there.
   - Walking is on a finer grid than the tiles (3 x 3 steps a tile): a tree or stump only blocks its trunk, so he
     (and the wolves) can slip between trees and walk behind them. Rocks, buildings and mountains block their tile.
   - Stay by the mountains too long (a random 6 to 12 s; each hit on a mountain takes 2 s off) and a troll comes
     down, walks up and roars; he runs away from the mountains by himself until they're out of view.
   - No health, no way to lose. The world (what's chopped, planted, picked and in the bag) is saved on the tablet.
   Time in the world (growing, rotting, spawning) only passes while it's played, not while it's paused or closed.
   LittleWorld.start({ root, say(text), sounds, narrate, wolves, troll })  .pause()  .resume()  .stop()
   LittleWorld.reset()  LittleWorld.thumb(w, h) -> data URL  LittleWorld.LINES */
(() => {
  const LINES = {
    tree: 'Tree!', chop: 'Chop!', timber: 'Timber!', rock: 'Rock!', smash: 'Smash!', grass: 'Grass!', swish: 'Swish!',
    flower: 'Flower!', flowers: 'Flowers!', plant: 'Plant!', wolf: 'Wolf!', bonk: 'Bonk!', poof: 'Poof!',
    troll: 'Troll!', run: 'Run!', mountain: 'Mountain!', clink: 'Clink!',
    build: 'Build!', boom: 'Boom!', fire: 'Fire!', bench: 'Bench!', fence: 'Fence!', scarecrow: 'Scarecrow!', flowerbox: 'Flower box!', well: 'Well!', tent: 'Tent!', house: 'House!',
    sawmill: 'Sawmill!', quarry: 'Quarry!', storehouse: 'Storehouse!', farm: 'Farm!', bakery: 'Bakery!', combiner: 'Combiner!', splitter: 'Splitter!', taker: 'Taker!', please1: 'One, please!', please2: 'Two, please!', please3: 'Three, please!',
    orchard: 'Orchard!', pies: 'Pies!', hello: 'Hello!', yum: 'Yum yum!', fresh: 'Something new!', guest: 'A house, please!', wish1: 'One loaf, please!', wish2: 'Two loaves, please!', wish3: 'Three loaves, please!', wish4: 'Four loaves, please!', wishPie: 'And a pie, please!', belt: 'Belt!',
    wayTree: 'A tree is in the way!', waySapling: 'A little tree is in the way!', wayStump: 'A stump is in the way!', wayRock: 'A rock is in the way!', wayMount: 'The mountain is in the way!', wayBelt: 'A belt is in the way!', wayBuild: 'A building is in the way!', tooMany: 'Too many!', made: 'Ta-da!',
  };
  /* things to build. A saved world keeps each building as its place in this list, so new ones only go at the end.
     cost: what it takes from the bag
     foot: the squares it stands on, across and down (one square if it isn't there)
     size: how wide and tall the picture is, in tiles
     spots: where each piece goes on the blueprint, as parts of its width and height from the top left
     makes: for one that works by itself: inputs (the bundle it needs of each thing, or none: 3 means one bundle of exactly
       three), output (what it makes), amount (how many in a bundle, 1 if it isn't there) and seconds (how long it takes). To add
       one that turns things into other things, this line and a picture in ART are all it needs
     works: for a machine that changes the amounts in bundles: 'combine', 'split' or 'take'
     stores: what comes to it by belt goes into the bag. home: a family lives there */
  const BUILDS = [
    { id: 'firepit', name: 'Fire pit', line: 'fire', cost: { stone: 3, log: 1 }, size: [0.95, 0.62], spots: { stone: [[0.2, 0.82], [0.5, 0.9], [0.8, 0.82]], log: [[0.5, 0.5]] } },
    { id: 'bench', name: 'Bench', line: 'bench', cost: { log: 2 }, size: [0.98, 0.72], spots: { log: [[0.5, 0.25], [0.5, 0.62]] } },
    { id: 'fence', name: 'Fence', line: 'fence', cost: { log: 1 }, size: [1.05, 0.75], spots: { log: [[0.5, 0.5]] } },
    { id: 'scarecrow', name: 'Scarecrow', line: 'scarecrow', cost: { log: 1, fiber: 3 }, size: [1, 1.38], spots: { fiber: [[0.2, 0.42], [0.5, 0.2], [0.8, 0.42]], log: [[0.5, 0.8]] } },
    { id: 'flowerbox', name: 'Flower box', line: 'flowerbox', cost: { log: 2, flower: 3 }, size: [1, 0.66], spots: { flower: [[0.2, 0.25], [0.5, 0.25], [0.8, 0.25]], log: [[0.28, 0.8], [0.72, 0.8]] } },
    { id: 'well', name: 'Well', line: 'well', cost: { stone: 4, log: 1 }, size: [1.05, 1.35], spots: { log: [[0.5, 0.18]], stone: [[0.32, 0.74], [0.68, 0.74], [0.32, 0.92], [0.68, 0.92]] } },
    { id: 'tent', name: 'Tent', line: 'tent', cost: { pelt: 2, log: 2 }, size: [1.16, 1.1], spots: { pelt: [[0.38, 0.45], [0.62, 0.45]], log: [[0.24, 0.88], [0.76, 0.88]] } },
    { id: 'house', name: 'Little house', line: 'house', cost: { log: 6, stone: 4, fiber: 2 }, home: true, foot: [2, 2], size: [2.1, 2.28], spots: { fiber: [[0.38, 0.32], [0.64, 0.32]], log: [[0.2, 0.6], [0.5, 0.6], [0.8, 0.6], [0.2, 0.74], [0.5, 0.74], [0.8, 0.74]], stone: [[0.17, 0.92], [0.39, 0.92], [0.61, 0.92], [0.83, 0.92]] } },
    { id: 'sawmill', name: 'Sawmill', line: 'sawmill', cost: { log: 3, stone: 2 }, foot: [2, 2], size: [2.05, 1.86], spots: { log: [[0.5, 0.3], [0.2, 0.55], [0.8, 0.55]], stone: [[0.32, 0.86], [0.68, 0.86]] }, makes: { output: 'log', seconds: 6 } },
    { id: 'quarry', name: 'Quarry', line: 'quarry', cost: { log: 2, stone: 3 }, foot: [2, 2], size: [2.05, 1.98], spots: { log: [[0.26, 0.5], [0.74, 0.5]], stone: [[0.2, 0.84], [0.5, 0.84], [0.8, 0.84]] }, makes: { output: 'stone', seconds: 6 } },
    { id: 'storehouse', name: 'Storehouse', line: 'storehouse', cost: { log: 4, fiber: 2 }, foot: [2, 2], size: [2.06, 1.9], spots: { fiber: [[0.34, 0.24], [0.66, 0.24]], log: [[0.24, 0.62], [0.76, 0.62], [0.24, 0.84], [0.76, 0.84]] }, stores: true },
    { id: 'farm', name: 'Farm', line: 'farm', cost: { log: 2, fiber: 3 }, foot: [3, 2], size: [3, 2.44], spots: { log: [[0.2, 0.2], [0.8, 0.2]], fiber: [[0.2, 0.75], [0.5, 0.75], [0.8, 0.75]] }, makes: { output: 'wheat', seconds: 6 } },
    { id: 'bakery', name: 'Bakery', line: 'bakery', cost: { log: 2, stone: 4 }, foot: [2, 2], size: [2.05, 2.12], spots: { log: [[0.3, 0.44], [0.7, 0.44]], stone: [[0.2, 0.72], [0.6, 0.72], [0.2, 0.9], [0.6, 0.9]] }, makes: { inputs: { wheat: 3 }, output: 'loaf', seconds: 3 } },
    { id: 'combiner', name: 'Combiner', line: 'combiner', cost: { log: 1, stone: 2 }, foot: [2, 2], size: [2.05, 1.88], spots: { log: [[0.5, 0.2]], stone: [[0.26, 0.75], [0.74, 0.75]] }, works: 'combine' },
    { id: 'splitter', name: 'Splitter', line: 'splitter', cost: { log: 2, stone: 2 }, foot: [2, 2], size: [2.05, 2.16], spots: { stone: [[0.38, 0.2], [0.62, 0.2]], log: [[0.26, 0.72], [0.74, 0.72]] }, works: 'split' },
    { id: 'taker', name: 'Taker', line: 'taker', cost: { log: 1, stone: 2 }, foot: [2, 2], size: [1.96, 2.34], spots: { log: [[0.62, 0.24]], stone: [[0.28, 0.76], [0.72, 0.76]] }, works: 'take' },
    { id: 'orchard', name: 'Orchard', line: 'orchard', cost: { sapling: 2, log: 1 }, foot: [2, 2], size: [2.1, 2.05], spots: { sapling: [[0.28, 0.4], [0.72, 0.4]], log: [[0.5, 0.86]] }, makes: { output: 'apple', seconds: 6 } },
    { id: 'pies', name: 'Pie kitchen', line: 'pies', cost: { log: 3, stone: 2 }, foot: [2, 2], size: [2.05, 1.95], spots: { log: [[0.22, 0.25], [0.5, 0.2], [0.78, 0.25]], stone: [[0.25, 0.75], [0.75, 0.75]] }, makes: { inputs: { apple: 2, loaf: 1 }, output: 'pie', seconds: 3 } },
  ];
  const footOf = b => BUILDS[b].foot || [1, 1];
  // the build menu, a picture to press for each group
  const GROUPS = [{ id: 'homes', name: 'Homes', icon: 'house', has: ['house', 'tent', 'firepit', 'bench', 'fence', 'scarecrow', 'flowerbox', 'well'] }, { id: 'makers', name: 'Makers', icon: 'sawmill', has: ['sawmill', 'quarry', 'farm', 'bakery', 'orchard', 'pies', 'storehouse'] }, { id: 'belts', name: 'Belt machines', icon: 'combiner', has: ['combiner', 'splitter', 'taker'] }].map(g => ({ ...g, has: g.has.map(id => BUILDS.findIndex(b => b.id === id)) })).filter(g => g.has.length);
  // what the voice says as the pieces go in: "Three!", then "Three and two... five!"
  const BUNDLE = 4;                     // the biggest bundle on the building table
  const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], capital = word => word[0].toUpperCase() + word.slice(1);
  const HOUSE = BUILDS.findIndex(b => b.id === 'house');
  const sumKey = (had, more) => `sum${had}and${more}`;
  for (let most = Math.max(...BUILDS.flatMap(b => Object.values(b.cost))), all = 1; all <= most; all++) for (let more = Math.min(BUNDLE, all); more >= 1; more--) {
    const had = all - more; LINES[sumKey(had, more)] = had ? `${capital(NUMBERS[had])} and ${NUMBERS[more]}... ${NUMBERS[all]}!` : capital(NUMBERS[all]) + '!';
  }
  // the machines: amounts put together ("Two and one... three!"), halved and with one taken off
  const partsKey = parts => 'tie' + parts.join('and'), some = (n, most) => n ? Array.from({ length: Math.min(n, most) }, (_, i) => some(n - i - 1, i + 1).map(rest => [i + 1, ...rest])).flat() : [[]];   // every way to make n out of parts, the biggest first
  for (let all = 2; all <= 6; all++) for (const parts of some(all, all)) { if (parts.length === 1) continue; LINES[partsKey(parts)] = parts.length < 4 ? `${capital(NUMBERS[parts[0]])} and ${parts.slice(1).map(n => NUMBERS[n]).join(' and ')}... ${NUMBERS[all]}!` : capital(NUMBERS[all]) + '!'; }
  for (let n = 2; n <= 6; n++) { LINES['split' + n] = `${capital(NUMBERS[n])}... ${NUMBERS[Math.ceil(n / 2)]} and ${NUMBERS[Math.floor(n / 2)]}!`; LINES['take' + n] = `${capital(NUMBERS[n])}, take one... ${NUMBERS[n - 1]}!`; }
  const ITEMS = [
    ['log', 'Log'], ['stone', 'Stone'], ['fiber', 'Fibre'], ['flower', 'Flower'], ['sapling', 'Sapling'], ['pelt', 'Wolf pelt'], ['wheat', 'Wheat'], ['loaf', 'Loaf'], ['apple', 'Apple'], ['pie', 'Pie'],
  ];
  const SHOWN_LATER = { wheat: 1, loaf: 1, apple: 1, pie: 1 };   // these only get a place in the bag once he's had one
  const SAVE_KEY = 'littleWorld1';
  const W = 64, H = 48;                 // world size in tiles
  const SPEED = 3.4, WOLF_SPEED = 2.5, TROLL_SPEED = 1.7;   // tiles a second
  const STUMP_ROT = 1200;               // seconds of play before a stump rots away
  const SAPLING_GROW = 180;             // seconds of play for a sapling to become a tree
  const CSS = `
  .lw { position: absolute; inset: 0; overflow: hidden; background: #6fb64f; touch-action: none; user-select: none; -webkit-user-select: none; }
  .lw canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .lw .bag { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; gap: 6px; padding: 6px;
    background: rgba(60,40,22,.78); border: 3px solid #a87a45; border-radius: 14px; z-index: 2; }
  .lw .slot { position: relative; width: 66px; height: 66px; border-radius: 10px; background: rgba(255,240,210,.18); border: 2px solid rgba(255,230,190,.35);
    display: grid; place-items: center; touch-action: none; }
  .lw .slot img { width: 52px; height: 52px; pointer-events: none; transition: transform .15s; }
  .lw .slot b { position: absolute; right: 4px; bottom: 1px; color: #fff; font: 800 18px/1 system-ui, sans-serif; text-shadow: 0 1px 2px #000, 0 0 3px #000; pointer-events: none; }
  .lw .slot.zero img { filter: grayscale(1); opacity: .35; }
  .lw .slot.zero b { display: none; }
  .lw .slot.bump img { transform: scale(1.3); }
  .lw .fly, .lw .ghost { position: absolute; left: 0; top: 0; width: 46px; height: 46px; pointer-events: none; z-index: 3; }
  .lw .ghost { width: 64px; height: 64px; margin: -32px 0 0 -32px; opacity: .9; }
  .lw .bld, .lw .smash { background: rgba(255,214,140,.3); cursor: pointer; }
  .lw .smash { margin-right: 6px; }
  .lw .bld.on { background: rgba(255,214,140,.7); }
  .lw .smash.on { background: rgba(255,110,80,.75); border-color: #ffd0c0; }
  .lw .smash.on img { animation: lwSmash .5s ease-in-out infinite alternate; }
  @keyframes lwSmash { from { transform: rotate(-12deg); } to { transform: rotate(14deg); } }
  .lw .bmenu { position: absolute; left: 50%; bottom: 96px; transform: translateX(-50%); display: none; flex-wrap: wrap; justify-content: center; width: 704px; gap: 10px; padding: 10px;
    background: rgba(60,40,22,.94); border: 3px solid #a87a45; border-radius: 16px; z-index: 4; }
  .lw .bmenu.on { display: flex; }
  .lw .groupTabs { width: 100%; display: flex; justify-content: center; gap: 12px; }
  .lw .groupTab { width: 150px; height: 84px; border-radius: 14px; border: 3px solid rgba(255,230,190,.35); background: rgba(255,240,210,.12); display: grid; place-items: center; cursor: pointer; touch-action: none; }
  .lw .groupTab img { width: 78px; height: 78px; pointer-events: none; }
  .lw .groupTab.on { background: #ffe27a; border-color: #fff; }
  .lw .bcard.off, .lw .shut { display: none; }
  .lw .fresh { animation: lwFresh 1s ease-in-out infinite alternate; }
  @keyframes lwFresh { from { box-shadow: 0 0 0 0 rgba(255,226,122,.9); } to { box-shadow: 0 0 0 9px rgba(255,226,122,.45); } }
  .lw .goalPic { position: absolute; left: 14px; top: 96px; width: 84px; height: 84px; border-radius: 50%; background: rgba(255,250,232,.82); border: 4px solid #a87a45; display: none; place-items: center; z-index: 2; cursor: pointer; touch-action: none; }
  .lw .goalPic.on { display: grid; }
  .lw .goalPic canvas { position: static; width: 72px; height: 72px; pointer-events: none; }
  .lw .newGift { position: absolute; left: 50%; top: 30%; display: flex; gap: 20px; padding: 18px 26px; border-radius: 26px; background: #fff6dc; border: 6px solid #f0b83a; z-index: 3; pointer-events: none; }
  .lw .newGift img { width: 150px; height: 150px; }
  .lw .bcard { width: 160px; box-sizing: border-box; background: rgba(255,240,210,.16); border: 2px solid rgba(255,230,190,.3); border-radius: 12px; padding: 5px 4px 7px; text-align: center; color: #fff;
    font: 700 13px/1.2 system-ui, sans-serif; touch-action: none; cursor: pointer; }
  .lw .bcard.can { border-color: #ffe27a; background: rgba(255,226,122,.3); }
  .lw .bcard.down { transform: scale(.95); }
  .lw .bcard * { pointer-events: none; }
  .lw .bcard img.pic { width: 104px; height: 104px; display: block; margin: 0 auto; }
  .lw .bcard .cost { display: flex; justify-content: center; height: 22px; margin-top: 2px; }
  .lw .bcard .cost img { width: 24px; height: 24px; margin: 0 -1px; }
  .lw .bcard .cost img.short { filter: grayscale(1) brightness(1.5); opacity: .38; }
  .lw .madeSlot { border-style: dashed; border-color: #ffe27a; background: rgba(255,226,122,.16); cursor: pointer; }
  .lw .madeSlot.full { border-style: solid; background: rgba(255,226,122,.42); }
  .lw .madeSlot img { width: 58px; height: 58px; }
  .lw .madeSlot:not(.full) img { opacity: .22; filter: grayscale(1) brightness(1.8); }
  .lw .slot.gone { display: none; }
  .lw .bag .gap { width: 2px; margin: 6px 2px; border-radius: 2px; background: rgba(255,230,190,.4); }
  .lw .planBtn { position: absolute; left: 0; top: 0; display: none; place-items: center; border-radius: 50%; border: 4px solid #fff; z-index: 3; touch-action: none; cursor: pointer; }
  .lw .planBtn.on { display: grid; }
  .lw .planBtn canvas { position: static; width: 62%; height: 62%; pointer-events: none; }
  .lw .planYes { width: 78px; height: 78px; background: #3fae49; }
  .lw .planYes.no { background: #a9a49a; }
  .lw .planBack { width: 60px; height: 60px; background: #a87a45; }
  .lw canvas.buildTable { z-index: 4; }
  @media (max-height: 520px) { .lw .slot { width: 52px; height: 52px; } .lw .slot img { width: 40px; height: 40px; } .lw .madeSlot img { width: 46px; height: 46px; } .lw .bmenu { bottom: 76px; } .lw .bcard img.pic { width: 46px; height: 46px; } .lw .groupTab { height: 50px; } .lw .groupTab img { width: 46px; height: 46px; } .lw .bcard .cost { height: 15px; } .lw .bcard .cost img { width: 17px; height: 17px; } }
  @media (max-width: 760px) { .lw .bmenu { width: 532px; } .lw .bcard { width: 120px; } }
  @media (max-width: 1000px) { .lw .bag { gap: 4px; } .lw .slot { width: 56px; height: 56px; } .lw .slot img { width: 44px; height: 44px; } }
  `;

  /* ---------- small helpers ---------- */
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function noise(seed, scale) {   // smooth value noise, 0 to 1
    const r = rng(seed), gw = Math.ceil(W / scale) + 2, gh = Math.ceil(H / scale) + 2, g = Array.from({ length: gw * gh }, r);
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => { const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; };
  }

  /* ---------- sound (made on the spot, nothing to download) ---------- */
  let ac = null, soundsOn = true;
  function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; }
  function noiseBuf(a, secs) { const b = a.createBuffer(1, Math.ceil(a.sampleRate * secs), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function blip(freq, dur, type = 'sine', vol = 0.2, slide = 1, at = 0) {
    const a = soundsOn && audio(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(dur, vol, f1, f2, type = 'bandpass', at = 0) {
    const a = soundsOn && audio(); if (!a) return;
    const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf(a, dur); f.type = type; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + dur);
  }
  const SFX = {
    chop() { hiss(0.09, 0.5, 1800, 600); blip(140, 0.12, 'triangle', 0.35, 0.6); },
    clink() { blip(1900, 0.18, 'triangle', 0.18, 0.97); blip(2600, 0.1, 'sine', 0.1, 1); hiss(0.05, 0.25, 5000, 3000, 'highpass'); },
    crack() { hiss(0.25, 0.5, 900, 200); blip(90, 0.25, 'triangle', 0.35, 0.5); },
    swish() { hiss(0.22, 0.35, 900, 4000); },
    pick() { blip(700, 0.08, 'sine', 0.18, 1.6); },
    pop(i = 0) { blip(500 + i * 160, 0.07, 'sine', 0.22, 1.8); },
    boing() { blip(190, 0.34, 'triangle', 0.3, 2.4); blip(330, 0.22, 'sine', 0.16, 0.5, 0.16); },
    tada() { [523, 659, 784, 1047].forEach((f, i) => blip(f, i === 3 ? 0.5 : 0.14, 'triangle', 0.22, 1, i * 0.11)); },
    plant() { blip(300, 0.12, 'sine', 0.2, 1.5); hiss(0.12, 0.15, 600, 300, 'lowpass'); },
    timber() { hiss(0.6, 0.35, 400, 120, 'lowpass'); blip(70, 0.4, 'triangle', 0.4, 0.6, 0.45); },
    whack() { hiss(0.07, 0.45, 2500, 900); blip(220, 0.08, 'square', 0.12, 0.6); },
    bonk() { blip(180, 0.3, 'square', 0.18, 0.4); hiss(0.15, 0.5, 2000, 400); blip(900, 0.25, 'sine', 0.15, 1.5, 0.12); },
    yelp() { blip(900, 0.14, 'sawtooth', 0.08, 1.4); },
    growl() { blip(110, 0.3, 'sawtooth', 0.07, 0.8); },
    poof() { hiss(0.35, 0.35, 3000, 500); blip(400, 0.25, 'sine', 0.12, 2); },
    stomp() { blip(60, 0.18, 'sine', 0.5, 0.5); hiss(0.1, 0.2, 300, 100, 'lowpass'); },
    roar() {   // a big bear-ish roar
      const a = soundsOn && audio(); if (!a) return;
      const t = a.currentTime, dur = 1.7, out = a.createGain(), lp = a.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(1800, t + 0.4); lp.frequency.linearRampToValueAtTime(500, t + dur);
      out.gain.setValueAtTime(0.001, t); out.gain.exponentialRampToValueAtTime(0.9, t + 0.15); out.gain.setValueAtTime(0.9, t + dur - 0.5); out.gain.exponentialRampToValueAtTime(0.001, t + dur);
      lp.connect(out).connect(a.destination);
      for (const [f, ty, v] of [[75, 'sawtooth', 0.5], [112, 'sawtooth', 0.35], [151, 'square', 0.15]]) {
        const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        o.type = ty; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.15, t + 0.5); o.frequency.linearRampToValueAtTime(f * 0.7, t + dur);
        lfo.frequency.value = 23; lg.gain.value = f * 0.12; lfo.connect(lg).connect(o.frequency);
        g.gain.value = v; o.connect(g).connect(lp); o.start(t); o.stop(t + dur); lfo.start(t); lfo.stop(t + dur);
      }
      const s = a.createBufferSource(), ng = a.createGain(); s.buffer = noiseBuf(a, dur); ng.gain.value = 0.35; s.connect(ng).connect(lp); s.start(t); s.stop(t + dur);
    },
  };

  /* ---------- drawing (each takes a canvas context, the tile's top-left in px, and the tile size) ---------- */
  function ellipse(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
  function circle(c, x, y, r, col) { ellipse(c, x, y, r, r, col); }
  const shadow = (c, x, y, rx, ry) => ellipse(c, x, y, rx, ry, 'rgba(20,40,10,.25)');
  function grassTile(c, s, v) {
    const r = rng(v * 97 + 5);
    c.fillStyle = ['#77bc54', '#76bb53', '#78bd55', '#76bc54'][v]; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 7; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r() < 0.5 ? '#5fa13f' : '#8fd068'; c.lineWidth = Math.max(1, s / 40);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * s * 0.08, y - s * 0.1); c.stroke(); }
    if (v === 3) for (let i = 0; i < 3; i++) circle(c, r() * s, r() * s, s * 0.025, '#e8f5c8');
  }
  function rockTile(c, s, v) {
    const r = rng(v * 31 + 11);
    c.fillStyle = ['#8a8378', '#857e73', '#8f887c', '#81796e'][v]; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.1)';
      c.beginPath(); c.ellipse(r() * s, r() * s, s * (0.08 + r() * 0.12), s * (0.05 + r() * 0.08), r() * 3, 0, Math.PI * 2); c.fill(); }
  }
  // a mountain peak standing on its tile, about 1.7 tiles tall, with snow on the tall ones
  function drawPeak(c, x, y, s, h) {
    const tall = 1.3 + (h % 5) * 0.12, w = 0.75 + (h % 3) * 0.12, cx = x + s * 0.5, base = y + s * 0.95, top = base - s * tall;
    c.fillStyle = '#6f675d'; c.beginPath(); c.moveTo(cx - s * w, base); c.lineTo(cx - s * 0.05, top); c.lineTo(cx + s * w, base); c.closePath(); c.fill();
    c.fillStyle = '#958d80'; c.beginPath(); c.moveTo(cx - s * w, base); c.lineTo(cx - s * 0.05, top); c.lineTo(cx + s * 0.05, base); c.closePath(); c.fill();
    if (tall > 1.5) { c.fillStyle = '#f4f6f8'; c.beginPath(); c.moveTo(cx - s * 0.05, top); c.lineTo(cx - s * 0.24, top + s * 0.32); c.lineTo(cx - s * 0.08, top + s * 0.24);
      c.lineTo(cx + s * 0.04, top + s * 0.36); c.lineTo(cx + s * 0.18, top + s * 0.28); c.closePath(); c.fill(); }
  }
  function drawBoulders(c, x, y, s, h) {
    const k = h % 3;
    ellipse(c, x + s * 0.5, y + s * 0.78, s * 0.48, s * 0.2, 'rgba(0,0,0,.18)');
    ellipse(c, x + s * (0.35 + k * 0.1), y + s * 0.55, s * 0.36, s * 0.3, '#7d7569');
    ellipse(c, x + s * 0.3, y + s * 0.46, s * 0.2, s * 0.14, '#9d958a');
    ellipse(c, x + s * 0.72, y + s * 0.66, s * 0.24, s * 0.2, '#746c61');
  }
  function drawTree(c, x, y, s, o, now) {
    const shake = o.shake > 0 ? Math.sin(now * 70) * o.shake * s * 0.25 : 0, bx = x + s * 0.5, by = y + s * 0.88;
    c.save();
    if (o.fall != null) { c.translate(bx, by); c.rotate(o.fallDir * Math.min(1, o.fall) ** 2 * Math.PI / 2); c.translate(-bx, -by); }
    else shadow(c, bx, by, s * 0.42, s * 0.14);
    c.fillStyle = '#7a4f2a'; c.fillRect(bx - s * 0.1 + shake * 0.3, by - s * 0.7, s * 0.2, s * 0.72);
    c.fillStyle = '#5e3c1f'; c.fillRect(bx + s * 0.03 + shake * 0.3, by - s * 0.7, s * 0.07, s * 0.72);
    const cx = bx + shake, cy = by - s * 1.05;
    if (o.v === 1) {   // pine
      for (let i = 0; i < 3; i++) { const w = s * (0.62 - i * 0.14), ty = cy - s * 0.15 - i * s * 0.34;
        c.fillStyle = i % 2 ? '#2f7a45' : '#286b3c'; c.beginPath(); c.moveTo(cx - w, ty + s * 0.5); c.lineTo(cx, ty - s * 0.3); c.lineTo(cx + w, ty + s * 0.5); c.closePath(); c.fill(); }
    } else {
      circle(c, cx - s * 0.28, cy + s * 0.08, s * 0.36, '#3c8a3a'); circle(c, cx + s * 0.28, cy + s * 0.08, s * 0.36, '#3c8a3a');
      circle(c, cx, cy - s * 0.2, s * 0.42, '#46a044'); circle(c, cx - s * 0.12, cy - s * 0.3, s * 0.2, '#5cb954');
      if (o.v === 2) for (const [ax, ay] of [[-0.25, 0], [0.2, -0.25], [0.15, 0.15]]) circle(c, cx + s * ax, cy + s * ay, s * 0.06, '#e2412f');
    }
    c.restore();
  }
  function drawStump(c, x, y, s, o, t) {
    const fade = clamp((STUMP_ROT - (t - o.born)) / 30, 0, 1); c.globalAlpha = fade;
    shadow(c, x + s * 0.5, y + s * 0.84, s * 0.3, s * 0.1);
    c.fillStyle = '#7a4f2a'; c.fillRect(x + s * 0.3, y + s * 0.58, s * 0.4, s * 0.26);
    ellipse(c, x + s * 0.5, y + s * 0.58, s * 0.2, s * 0.08, '#c9a06a'); ellipse(c, x + s * 0.5, y + s * 0.58, s * 0.1, s * 0.04, '#a87d4c');
    c.globalAlpha = 1;
  }
  function drawSapling(c, x, y, s, o, t) {
    const g = clamp((t - o.born) / SAPLING_GROW, 0, 1), k = 0.35 + g * 0.65, bx = x + s * 0.5, by = y + s * 0.85;
    shadow(c, bx, by, s * 0.18 * k, s * 0.06);
    c.strokeStyle = '#6b4a25'; c.lineWidth = s * 0.06 * k; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - s * 0.5 * k); c.stroke();
    if (g < 0.34) { ellipse(c, bx - s * 0.1, by - s * 0.45 * k, s * 0.1, s * 0.05, '#5cb954'); ellipse(c, bx + s * 0.1, by - s * 0.5 * k, s * 0.1, s * 0.05, '#5cb954'); }
    else { circle(c, bx, by - s * 0.6 * k, s * 0.26 * k, '#46a044'); circle(c, bx - s * 0.06, by - s * 0.66 * k, s * 0.12 * k, '#5cb954'); }
  }
  function drawRock(c, x, y, s, o) {
    const cx = x + s * 0.5, cy = y + s * 0.62, shake = o.shake > 0 ? Math.sin(performance.now() / 15) * o.shake * s * 0.12 : 0;
    shadow(c, cx, y + s * 0.84, s * 0.4, s * 0.12);
    c.fillStyle = '#8d8a86'; c.beginPath();
    c.moveTo(cx - s * 0.38 + shake, cy + s * 0.2); c.lineTo(cx - s * 0.34 + shake, cy - s * 0.1); c.lineTo(cx - s * 0.12 + shake, cy - s * 0.3);
    c.lineTo(cx + s * 0.2 + shake, cy - s * 0.26); c.lineTo(cx + s * 0.38 + shake, cy); c.lineTo(cx + s * 0.32 + shake, cy + s * 0.22); c.closePath(); c.fill();
    c.fillStyle = '#b3b0ab'; c.beginPath(); c.moveTo(cx - s * 0.3 + shake, cy - s * 0.08); c.lineTo(cx - s * 0.1 + shake, cy - s * 0.26); c.lineTo(cx + s * 0.12 + shake, cy - s * 0.22); c.lineTo(cx - s * 0.05 + shake, cy - s * 0.05); c.closePath(); c.fill();
    if (o.hp < 3) { c.strokeStyle = '#3e3b38'; c.lineWidth = Math.max(1.5, s * 0.03); c.beginPath(); c.moveTo(cx + shake, cy - s * 0.25); c.lineTo(cx - s * 0.06 + shake, cy - s * 0.05); c.lineTo(cx + s * 0.06 + shake, cy + s * 0.1);
      if (o.hp < 2) { c.moveTo(cx - s * 0.06 + shake, cy - s * 0.05); c.lineTo(cx - s * 0.25 + shake, cy + s * 0.05); c.moveTo(cx + s * 0.06 + shake, cy + s * 0.1); c.lineTo(cx + s * 0.25 + shake, cy + s * 0.15); }
      c.stroke(); }
  }
  function drawGrass(c, x, y, s, o, t) {
    const age = t - o.born, grow = clamp(age / 20, 0.2, 1), wither = clamp((age - (o.life - 200)) / 180, 0, 1), gone = clamp((age - (o.life - 20)) / 20, 0, 1), k = grow * (1 - gone * 0.8);
    const col = wither > 0 ? `rgb(${Math.round(70 + wither * 120)},${Math.round(150 - wither * 10)},${Math.round(50 - wither * 20)})` : '#3f9a35';
    const bx = x + s * 0.5, by = y + s * 0.82, sway = Math.sin(performance.now() / 500 + o.x) * s * 0.03;
    c.strokeStyle = col; c.lineWidth = Math.max(2, s * 0.05); c.lineCap = 'round';
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(bx + i * s * 0.06, by); c.quadraticCurveTo(bx + i * s * 0.1, by - s * 0.3 * k, bx + i * s * 0.16 + sway, by - s * (0.5 - Math.abs(i) * 0.06) * k); c.stroke(); }
  }
  const FLOWER_COLS = ['#e8433a', '#f6c61d', '#ef7fb3', '#9a6ae0', '#ffffff', '#f08a24'];
  function drawFlower(c, x, y, s, o, t) {
    const g = clamp((t - (o.born || -9)) / 0.6, 0.2, 1), bx = x + s * (0.35 + (o.v % 3) * 0.15), by = y + s * 0.8, hy = by - s * 0.32 * g;
    c.strokeStyle = '#3f8a30'; c.lineWidth = Math.max(1.5, s * 0.035); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, hy); c.stroke();
    ellipse(c, bx + s * 0.06, by - s * 0.12 * g, s * 0.06, s * 0.03, '#4fa53c');
    const pr = s * 0.09 * g, col = FLOWER_COLS[o.v % FLOWER_COLS.length];
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; circle(c, bx + Math.cos(a) * pr * 1.2, hy + Math.sin(a) * pr * 1.2, pr, col); }
    circle(c, bx, hy, pr * 0.8, o.v % FLOWER_COLS.length === 1 ? '#c26a12' : '#f7d33a');
  }
  // the little one-tile things
  function drawSmallBuild(c, x, y, s, b, now) {
    const cx = x + s * 0.5, by = y + s * 0.88;
    const rect = (col, x0, y0, w, h) => { c.fillStyle = col; c.fillRect(x0, y0, w, h); };
    const tri = (col, pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
    if (b.id === 'firepit') {
      ellipse(c, cx, by - s * 0.1, s * 0.5, s * 0.22, 'rgba(255,170,60,.18)');
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ellipse(c, cx + Math.cos(a) * s * 0.3, by - s * 0.1 + Math.sin(a) * s * 0.13, s * 0.09, s * 0.06, i % 2 ? '#8d8a86' : '#a7a39d'); }
      c.save(); c.translate(cx, by - s * 0.12); c.rotate(0.5); rect('#7a4f2a', -s * 0.22, -s * 0.04, s * 0.44, s * 0.08); c.rotate(-1); rect('#6b4424', -s * 0.22, -s * 0.04, s * 0.44, s * 0.08); c.restore();
      for (const [dx, h, col, ph] of [[-0.08, 0.34, '#f08a24', 0], [0.08, 0.3, '#f08a24', 2], [0, 0.42, '#e8433a', 1], [0, 0.24, '#ffd54a', 3]]) {
        const fl = 1 + Math.sin(now * 9 + ph) * 0.12, fx = cx + s * dx + Math.sin(now * 5 + ph) * s * 0.02, fy = by - s * 0.14;
        c.fillStyle = col; c.beginPath(); c.moveTo(fx - s * 0.09, fy); c.quadraticCurveTo(fx - s * 0.1, fy - s * h * fl * 0.6, fx, fy - s * h * fl); c.quadraticCurveTo(fx + s * 0.1, fy - s * h * fl * 0.6, fx + s * 0.09, fy); c.closePath(); c.fill();
      }
    } else if (b.id === 'bench') {
      shadow(c, cx, by, s * 0.45, s * 0.1);
      rect('#5e3c1f', cx - s * 0.36, by - s * 0.28, s * 0.07, s * 0.28); rect('#5e3c1f', cx + s * 0.29, by - s * 0.28, s * 0.07, s * 0.28);
      rect('#8a5a2e', cx - s * 0.44, by - s * 0.34, s * 0.88, s * 0.1);
      rect('#5e3c1f', cx - s * 0.36, by - s * 0.66, s * 0.06, s * 0.34); rect('#5e3c1f', cx + s * 0.3, by - s * 0.66, s * 0.06, s * 0.34);
      rect('#9a6a3a', cx - s * 0.44, by - s * 0.62, s * 0.88, s * 0.09); rect('#9a6a3a', cx - s * 0.44, by - s * 0.48, s * 0.88, s * 0.07);
    } else if (b.id === 'fence') {
      rect('#8a5a2e', x, by - s * 0.5, s, s * 0.08); rect('#8a5a2e', x, by - s * 0.28, s, s * 0.08);
      for (const fx of [x + s * 0.1, x + s * 0.82]) { rect('#6b4424', fx, by - s * 0.62, s * 0.09, s * 0.62); tri('#6b4424', [fx, by - s * 0.62, fx + s * 0.045, by - s * 0.7, fx + s * 0.09, by - s * 0.62]); }
    } else if (b.id === 'scarecrow') {
      shadow(c, cx, by, s * 0.25, s * 0.08);
      rect('#7a4f2a', cx - s * 0.04, by - s * 1.05, s * 0.08, s * 1.05); rect('#7a4f2a', cx - s * 0.4, by - s * 0.82, s * 0.8, s * 0.07);
      tri('#c0392b', [cx - s * 0.24, by - s * 0.82, cx + s * 0.24, by - s * 0.82, cx + s * 0.18, by - s * 0.42, cx - s * 0.18, by - s * 0.42]);
      for (const sx of [-0.44, 0.38]) { c.strokeStyle = '#e8c36a'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(cx + s * sx, by - s * 0.8); c.lineTo(cx + s * (sx + 0.06), by - s * 0.7); c.stroke(); }
      circle(c, cx, by - s * 1.02, s * 0.15, '#e8c36a'); circle(c, cx - s * 0.05, by - s * 1.04, s * 0.02, '#3e2a1a'); circle(c, cx + s * 0.05, by - s * 1.04, s * 0.02, '#3e2a1a');
      ellipse(c, cx, by - s * 1.12, s * 0.24, s * 0.05, '#6b4424'); rect('#6b4424', cx - s * 0.12, by - s * 1.32, s * 0.24, s * 0.2);
    } else if (b.id === 'flowerbox') {
      shadow(c, cx, by, s * 0.45, s * 0.1);
      for (let i = 0; i < 6; i++) { const fx = cx - s * 0.33 + i * s * 0.13, fy = by - s * 0.42 - (i % 2) * s * 0.08;
        c.strokeStyle = '#3f8a30'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(fx, by - s * 0.28); c.lineTo(fx, fy); c.stroke();
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; circle(c, fx + Math.cos(a) * s * 0.05, fy + Math.sin(a) * s * 0.05, s * 0.045, FLOWER_COLS[i % FLOWER_COLS.length]); }
        circle(c, fx, fy, s * 0.03, '#f7d33a'); }
      rect('#8a5a2e', cx - s * 0.44, by - s * 0.3, s * 0.88, s * 0.3); rect('#6b4424', cx - s * 0.44, by - s * 0.3, s * 0.88, s * 0.06);
    } else if (b.id === 'well') {
      shadow(c, cx, by, s * 0.45, s * 0.12);
      rect('#8d8a86', cx - s * 0.36, by - s * 0.42, s * 0.72, s * 0.42); ellipse(c, cx, by, s * 0.36, s * 0.08, '#7d7a76');
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rect(r % 2 ? '#a7a39d' : '#9a968f', cx - s * 0.34 + k * s * 0.18 + (r % 2) * s * 0.06, by - s * 0.4 + r * s * 0.13, s * 0.15, s * 0.1);
      ellipse(c, cx, by - s * 0.42, s * 0.36, s * 0.1, '#6f6b66'); ellipse(c, cx, by - s * 0.42, s * 0.28, s * 0.07, '#2f5d8a');
      rect('#6b4424', cx - s * 0.36, by - s * 1.02, s * 0.06, s * 0.6); rect('#6b4424', cx + s * 0.3, by - s * 1.02, s * 0.06, s * 0.6);
      tri('#a0522d', [cx - s * 0.5, by - s * 0.98, cx, by - s * 1.3, cx + s * 0.5, by - s * 0.98]);
      c.strokeStyle = '#4e342e'; c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(cx, by - s * 0.96); c.lineTo(cx, by - s * 0.62); c.stroke(); rect('#8a5a2e', cx - s * 0.06, by - s * 0.66, s * 0.12, s * 0.1);
    } else if (b.id === 'tent') {
      shadow(c, cx, by, s * 0.55, s * 0.13);
      tri('#9aa0a8', [cx - s * 0.55, by, cx, by - s * 0.95, cx + s * 0.55, by]); tri('#80868e', [cx, by - s * 0.95, cx + s * 0.55, by, cx + s * 0.18, by]);
      tri('#4a4038', [cx - s * 0.16, by, cx, by - s * 0.5, cx + s * 0.16, by]);
      rect('#6b4424', cx - s * 0.02, by - s * 1.08, s * 0.04, s * 0.16);
    }
  }
  /* ---------- the big buildings ----------
     Each is drawn in tiles: (0, 0) is the middle of its front edge on the ground, up is minus. o.busy: it's working just now. */
  const OUTLINE = '#4a2f1b', shapes = new Map();
  // a shape written as an SVG path, filled and outlined
  function shape(c, path, fill, edge = OUTLINE, wide = 0.045) { let p = shapes.get(path); if (!p) shapes.set(path, p = new Path2D(path)); if (fill) { c.fillStyle = fill; c.fill(p); } if (edge) { c.strokeStyle = edge; c.lineWidth = wide; c.lineJoin = c.lineCap = 'round'; c.stroke(p); } }
  const stroke = (c, colour, wide, ...pts) => { c.strokeStyle = colour; c.lineWidth = wide; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const turnedAt = (c, x, y, angle, draw) => { c.save(); c.translate(x, y); c.rotate(angle); draw(); c.restore(); };
  // two big eyes that blink now and then and look about
  function eyes(c, x, y, r, now, apart = 1.1) {
    const shut = (now * 0.37 + x) % 1 > 0.965, look = Math.sin(now * 0.6 + x * 3) * r * 0.35;
    for (const side of [-1, 1]) { const ex = x + side * r * apart; if (shut) stroke(c, OUTLINE, r * 0.3, [ex - r * 0.7, y], [ex + r * 0.7, y]); else { circle(c, ex, y, r * 1.14, OUTLINE); circle(c, ex, y, r, '#fff'); circle(c, ex + look, y + r * 0.12, r * 0.52, '#2a1c10'); circle(c, ex + look - r * 0.18, y - r * 0.1, r * 0.18, '#fff'); } }
  }
  const smile = (c, x, y, r) => { c.strokeStyle = OUTLINE; c.lineWidth = r * 0.3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, 0.25, Math.PI - 0.25); c.stroke(); };
  function puffs(c, x, y, now, big = 1, colour = '#f2f2f2') { for (let i = 0; i < 4; i++) { const k = (now * 0.28 * (big > 1 ? 1.7 : 1) + i / 4) % 1; c.globalAlpha = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k) * 0.85; circle(c, x + Math.sin(k * 5 + i) * 0.07 + k * 0.12, y - k * 0.7 * big, (0.06 + k * 0.13) * big, colour); } c.globalAlpha = 1; }
  function stalk(c, x, y, tall, lean) {   // one ear of wheat
    const tx = x + lean, ty = y - tall; c.strokeStyle = '#b98a24'; c.lineWidth = 0.035; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - tall * 0.6, tx, ty); c.stroke();
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) ellipse(c, tx + side * 0.04 - lean * i * 0.12, ty + i * 0.075, 0.035, 0.055, i % 2 ? '#e8b02e' : '#f6cb4a'); ellipse(c, tx + lean * 0.1, ty - 0.06, 0.035, 0.06, '#f6cb4a');
  }
  const ART = {
    house(c, o, now) {   // a storybook house with a droopy thatched hat, and what the family has made of it
      const h = o.home, nice = h ? h.nice : 0, lived = !h || !/none|walk/.test(h.phase), seed = o.w ? hash(o.x, o.y) % 4 : 0, door = nice > 1 ? ['#e8503f', '#9a7be0', '#f0832e', '#3f78d0'][seed] : '#3f9a8a';
      shadow(c, 0, -0.03, 1.02, 0.16); if (lived) puffs(c, 0.63, -2.2, now);
      if (nice > 2) { stroke(c, OUTLINE, 0.06, [-0.5, -1.5], [-0.5, -2.42]); const f = Math.sin(now * 4) * 0.05; shape(c, `M-.5 -2.4 C-.3 ${-2.5 + f} -.16 ${-2.3 - f} .06 ${-2.38 + f} V${-2.06 + f} C-.16 ${-1.98 - f} -.3 ${-2.18 + f} -.5 -2.08 Z`, ['#ffd84a', '#ef7fb3', '#35b3a6', '#e8503f'][seed], OUTLINE, 0.035); }
      shape(c, 'M.44 -1.5 L.48 -2.14 L.78 -2.1 L.76 -1.3 Z', '#c9654a'); shape(c, 'M.42 -2.1 L.43 -2.22 L.84 -2.17 L.83 -2.05 Z', '#e9dcc4');
      shape(c, 'M-.78 -.05 C-.92 -.45 -.9 -.85 -.76 -1.2 L.76 -1.2 C.9 -.85 .92 -.45 .78 -.05 Z', '#fbe9c6');
      for (const [x, y, r] of [[-0.7, -0.1, 0.12], [-0.48, -0.08, 0.1], [0.5, -0.08, 0.11], [0.71, -0.11, 0.12]]) { ellipse(c, x, y, r, r * 0.75, '#8b857c'); ellipse(c, x - 0.02, y - 0.02, r * 0.7, r * 0.45, '#b6b0a6'); }
      shape(c, 'M-.27 -.05 V-.5 C-.27 -.86 .27 -.86 .27 -.5 V-.05 Z', door); stroke(c, 'rgba(0,0,0,.22)', 0.025, [0, -0.06], [0, -0.74]); circle(c, 0.17, -0.38, 0.04, '#ffd84a'); if (nice > 1) { c.save(); c.translate(0, -0.56); c.scale(0.08, 0.08); shape(c, 'M0 .9 C-1.3 0 -.9 -.9 -.4 -.8 C-.15 -.78 0 -.5 0 -.35 C0 -.5 .15 -.78 .4 -.8 C.9 -.9 1.3 0 0 .9 Z', '#fff', null); c.restore(); }
      for (const x of [-0.55, 0.55]) { circle(c, x, -0.66, 0.2, OUTLINE); circle(c, x, -0.66, 0.16, lived ? `rgba(255,220,120,${0.9 + Math.sin(now * 2 + x) * 0.1})` : '#7f93a6'); stroke(c, OUTLINE, 0.03, [x - 0.16, -0.66], [x + 0.16, -0.66]); stroke(c, OUTLINE, 0.03, [x, -0.82], [x, -0.5]); }
      shape(c, 'M-1.04 -.98 C-.72 -1.1 -.5 -1.6 -.16 -2.06 C-.08 -2.2 .1 -2.22 .18 -2.08 C.5 -1.6 .72 -1.1 1.04 -.98 C1.02 -.84 .82 -.82 .72 -.94 C.62 -.78 .42 -.78 .34 -.92 C.24 -.76 .04 -.76 -.02 -.92 C-.1 -.76 -.3 -.76 -.38 -.92 C-.46 -.78 -.66 -.78 -.74 -.94 C-.84 -.82 -1.02 -.84 -1.04 -.98 Z', '#e0ad3c');
      for (const [x, y, w] of [[-0.42, -1.3, 0.3], [0.12, -1.3, 0.36], [-0.2, -1.62, 0.34], [-0.06, -1.9, 0.14], [0.48, -1.16, 0.2], [-0.72, -1.1, 0.16]]) stroke(c, '#b9832a', 0.03, [x, y], [x + w, y + 0.02]);
      circle(c, 0.02, -1.42, 0.15, OUTLINE); circle(c, 0.02, -1.42, 0.11, lived ? '#ffe08a' : '#7f93a6');
      if (nice > 0) for (const side of [-1, 1]) { shape(c, `M${side * 0.55 - 0.26} -.4 H${side * 0.55 + 0.26} L${side * 0.55 + 0.21} -.25 H${side * 0.55 - 0.21} Z`, '#a86e3a', OUTLINE, 0.03); for (let i = 0; i < 3; i++) { const fx = side * 0.55 + (i - 1) * 0.16; for (let k = 0; k < 5; k++) circle(c, fx + Math.cos(k * 1.257) * 0.055, -0.46 + Math.sin(k * 1.257) * 0.055, 0.045, FLOWER_COLS[(i + seed + (side > 0 ? 3 : 0)) % 6]); circle(c, fx, -0.46, 0.035, '#f7d33a'); } }   // flowers at the windows
      if (nice > 3) { c.save(); c.translate(0.6, -0.02); const wag = Math.sin(now * 7) * 0.25, coat = ['#d99a3a', '#8b8f96', '#f2f2f2', '#6b4424'][seed]; stroke(c, OUTLINE, 0.1, [0.14, -0.14], [0.28, -0.26 - wag * 0.2]); stroke(c, coat, 0.055, [0.14, -0.14], [0.28, -0.26 - wag * 0.2]); shape(c, 'M-.14 0 C-.18 -.24 .16 -.26 .18 0 Z', coat, OUTLINE, 0.03); circle(c, -0.07, -0.29, 0.15, OUTLINE); circle(c, -0.07, -0.29, 0.125, coat); shape(c, 'M-.19 -.36 L-.19 -.5 L-.09 -.41 Z', coat, OUTLINE, 0.025); shape(c, 'M.05 -.36 L.05 -.5 L-.05 -.41 Z', coat, OUTLINE, 0.025); circle(c, -0.12, -0.3, 0.02, OUTLINE); circle(c, -0.02, -0.3, 0.02, OUTLINE); circle(c, -0.07, -0.25, 0.018, '#e8503f'); c.restore(); }   // a pet on the step
    },
    sawmill(c, o, now) {   // a huge toothy saw coming up out of a stack of logs
      const turn = now * (o.busy ? 7 : 0.35), along = o.busy ? (o.done || 0) / 6 : 0.1, shake = o.busy ? Math.sin(now * 40) * 0.012 : 0;
      shadow(c, 0, -0.03, 1, 0.16);
      for (const x of [-0.82, 0.82]) shape(c, `M${x - 0.08} -.1 V-1.02 H${x + 0.08} V-.1 Z`, '#8a5a2e');
      turnedAt(c, 0.02, -0.98 + shake, turn, () => {
        c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = a + Math.PI / 14; c.lineTo(Math.cos(a) * 0.84, Math.sin(a) * 0.84); c.lineTo(Math.cos(b) * 0.64, Math.sin(b) * 0.64); } c.closePath(); c.fillStyle = '#dbe4ee'; c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = 0.045; c.lineJoin = 'round'; c.stroke();
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; stroke(c, '#b3c0ce', 0.05, [Math.cos(a) * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.57, Math.sin(a) * 0.57]); }
      });
      circle(c, 0.02, -0.98 + shake, 0.46, '#f0f5fa'); eyes(c, 0.02, -1.14 + shake, 0.13, now); smile(c, 0.02, -0.98 + shake, 0.13);
      c.save(); c.translate(-0.62 + along * 0.5, -0.78); shape(c, 'M-.36 -.11 H.34 V.11 H-.36 Z', '#a06a38'); ellipse(c, -0.36, 0, 0.07, 0.115, OUTLINE); ellipse(c, -0.36, 0, 0.05, 0.09, '#e6bd82'); ellipse(c, -0.36, 0, 0.025, 0.045, '#b98a52'); c.restore();
      shape(c, 'M-.98 -.68 H.98 V-.54 H-.98 Z', '#c58b4e');
      for (let row = 0; row < 2; row++) { const y = -0.4 + row * 0.24; shape(c, `M-.86 ${y - 0.12} H.86 V${y + 0.12} H-.86 Z`, row ? '#96602f' : '#a86e3a'); for (const x of [-0.86, 0.86]) { circle(c, x, y, 0.15, OUTLINE); circle(c, x, y, 0.115, '#e6bd82'); circle(c, x, y, 0.05, '#b98a52'); } }
      if (o.busy) for (let i = 0; i < 8; i++) { const k = (now * 1.5 + i / 8) % 1; circle(c, 0.25 + k * 0.6, -0.75 - Math.sin(k * 3.1) * (0.25 + i % 3 * 0.12), 0.035, '#f6dc9c'); }
      ellipse(c, 0.5, -0.06, 0.24, 0.08, '#f0d08c');
    },
    quarry(c, o, now) {   // a stone hill with somebody in the cave, and a giant pickaxe
      const beat = (now * 0.8) % 1, hit = o.busy ? (beat < 0.55 ? beat / 0.55 * 0.25 : beat < 0.66 ? 0.25 - (beat - 0.55) / 0.11 * 1.35 : -1.1 + (beat - 0.66) / 0.34 * 1.1) : Math.sin(now * 1.2) * 0.05, thud = o.busy && beat > 0.66 && beat < 0.78 ? 0.02 : 0;
      shadow(c, 0, -0.03, 1.02, 0.17);
      shape(c, `M-.98 -.05 C-1.04 -.4 -.9 -.62 -.74 -.7 C-.72 -1.1 -.44 -1.3 -.16 ${-1.28 + thud} C.06 -1.5 .44 -1.36 .5 -1.04 C.8 -.98 .96 -.66 .9 -.44 C1.02 -.3 1 -.12 .94 -.05 Z`, '#948d84');
      shape(c, 'M-.7 -.74 C-.66 -1.04 -.42 -1.2 -.18 -1.18 C-.3 -1 -.5 -.96 -.52 -.72 Z', '#b9b2a8', null); shape(c, 'M.02 -1.24 C.2 -1.36 .4 -1.2 .42 -1.02 C.28 -1.1 .14 -1.06 .02 -1.24 Z', '#b9b2a8', null);
      for (const [a, b, d] of [[0.62, -0.84, 0.16], [0.7, -0.5, 0.12], [-0.84, -0.44, 0.1]]) stroke(c, '#746c62', 0.035, [a - d, b], [a, b + d * 0.5], [a + d * 0.5, b]);
      shape(c, 'M-.5 -.05 V-.44 C-.5 -.9 .34 -.9 .34 -.44 V-.05 Z', '#2e2722'); eyes(c, -0.08, -0.44, 0.1, now, 1.2);
      stroke(c, '#8a5a2e', 0.1, [-0.5, -0.06], [-0.48, -0.66]); stroke(c, '#8a5a2e', 0.1, [0.34, -0.06], [0.32, -0.66]); stroke(c, '#a86e3a', 0.12, [-0.58, -0.7], [0.42, -0.7]);
      turnedAt(c, 0.8, -0.52, hit, () => {
        stroke(c, OUTLINE, 0.15, [0, 0.1], [-0.02, -1.24]); stroke(c, '#b97a3e', 0.09, [0, 0.1], [-0.02, -1.24]);
        shape(c, 'M-.62 -.98 C-.4 -1.34 -.2 -1.42 -.02 -1.42 C.16 -1.42 .32 -1.32 .46 -1.06 C.28 -1.18 .14 -1.22 -.02 -1.22 C-.22 -1.22 -.4 -1.18 -.62 -.98 Z', '#dfe7ef');
      });
      if (o.busy && beat > 0.64 && beat < 0.9) for (let i = 0; i < 6; i++) { const k = (beat - 0.64) / 0.26, a = -2.9 + i * 0.5; star(c, -0.34 + Math.cos(a) * k * 0.6, -1.26 + Math.sin(a) * k * 0.45, 0.08 * (1 - k * 0.6), '#ffe27a'); }
      for (const [x, y, r, col] of [[0.62, -0.1, 0.15, '#aaa39a'], [-0.74, -0.08, 0.12, '#a19a90']]) { ellipse(c, x, y, r + 0.02, r * 0.8 + 0.02, OUTLINE); ellipse(c, x, y, r, r * 0.8, col); }
    },
    storehouse(c, o, now) {   // a barn that's also a treasure chest: the roof is the lid
      const open = o.shake > 0 ? Math.sin(Math.min(1, o.shake) * Math.PI) * 0.3 : 0.03 + Math.sin(now * 1.3) * 0.015;
      shadow(c, 0, -0.03, 1.02, 0.16);
      if (open > 0.05) { shape(c, `M-.8 -1.06 V${-1.06 - open} H.8 V-1.06 Z`, '#3a2416', null); ellipse(c, -0.3, -1.08, 0.26, 0.14, '#ffd84a'); ellipse(c, 0.28, -1.08, 0.3, 0.15, '#f4bd35'); }
      shape(c, 'M-.84 -.05 C-.9 -.4 -.9 -.74 -.84 -1.06 H.84 C.9 -.74 .9 -.4 .84 -.05 Z', '#d6493a'); for (const x of [-0.62, 0.62]) stroke(c, '#b2362a', 0.035, [x, -0.1], [x, -1]);
      shape(c, 'M-.44 -.05 V-.74 H.44 V-.05 Z', '#fff3dc'); shape(c, 'M-.36 -.05 V-.66 H.36 V-.05 Z', '#a86e3a', null); stroke(c, '#fff3dc', 0.06, [-0.34, -0.63], [0.34, -0.08]); stroke(c, '#fff3dc', 0.06, [0.34, -0.63], [-0.34, -0.08]);
      turnedAt(c, 0, -1.04, 0, () => { c.translate(0, -open);
        shape(c, 'M-1 0 C-1.02 -.26 -.86 -.44 -.78 -.52 C-.5 -.84 .5 -.84 .78 -.52 C.86 -.44 1.02 -.26 1 0 Z', '#8a5a36'); shape(c, 'M-.56 -.02 C-.6 -.3 -.5 -.54 -.44 -.66 L-.28 -.7 C-.36 -.5 -.4 -.3 -.38 -.02 Z', '#f0b83a', null); shape(c, 'M.56 -.02 C.6 -.3 .5 -.54 .44 -.66 L.28 -.7 C.36 -.5 .4 -.3 .38 -.02 Z', '#f0b83a', null);
        shape(c, 'M-1.02 -.06 H1.02 V.08 H-1.02 Z', '#f0b83a'); shape(c, 'M-.15 -.12 H.15 V.18 C.15 .26 -.15 .26 -.15 .18 Z', '#ffd84a'); circle(c, 0, 0.02, 0.045, OUTLINE); stroke(c, OUTLINE, 0.04, [0, 0.03], [0, 0.13]); eyes(c, 0, -0.38, 0.11, now); });
    },
    farm(c, o, now) {   // three tiles wide: rows of wheat growing up as the next lot gets ready, and a scarecrow
      const tall = 0.34 + 0.34 * clamp((o.done || 0) / 6, 0, 1), sway = x => Math.sin(now * 1.7 + x * 2.2) * 0.07;
      shape(c, 'M-1.42 -.06 C-1.5 -.6 -1.48 -1.3 -1.4 -1.84 C-.6 -1.94 .6 -1.94 1.4 -1.84 C1.48 -1.3 1.5 -.6 1.42 -.06 C.6 .02 -.6 .02 -1.42 -.06 Z', '#8a5a34', '#6b4224'); for (let i = 0; i < 4; i++) { c.strokeStyle = '#6f4626'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-1.32, -0.2 - i * 0.46); c.quadraticCurveTo(0, -0.1 - i * 0.46, 1.32, -0.2 - i * 0.46); c.stroke(); }
      const row = (y, skip) => { for (let i = 0; i < 9; i++) { const x = -1.22 + i * 0.305; if (!skip || Math.abs(x) > 0.5) stalk(c, x, y, tall + (i % 3) * 0.05, sway(x + y)); } };
      for (const x of [-1.3, 1.3]) { shape(c, `M${x - 0.05} -1.5 V-2.08 L${x} -2.16 L${x + 0.05} -2.08 V-1.5 Z`, '#b97a3e'); } stroke(c, '#b97a3e', 0.06, [-1.3, -1.92], [1.3, -1.92]); stroke(c, '#b97a3e', 0.06, [-1.3, -1.74], [1.3, -1.74]);
      row(-1.28, true);
      turnedAt(c, 0, -0.7, Math.sin(now * 1.1) * 0.05, () => {   // the scarecrow waves its arms
        stroke(c, '#7a4f2a', 0.09, [0, 0.1], [0, -1.1]); const up = Math.sin(now * (o.busy ? 4 : 1.1)) * 0.12; stroke(c, '#7a4f2a', 0.07, [-0.62, -0.86 + up], [0, -0.8], [0.62, -0.86 - up]);
        shape(c, `M-.5 ${-0.96 + up * 0.8} L0 -.98 L.5 ${-0.96 - up * 0.8} L.46 ${-0.7 - up * 0.8} L.24 -.68 L.28 -.2 L-.28 -.2 L-.24 -.68 L-.46 ${-0.7 + up * 0.8} Z`, '#4f8fd0'); shape(c, 'M-.16 -.5 H.02 V-.32 H-.16 Z', '#f0b83a', '#fff', 0.02);
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) stroke(c, '#f2cf62', 0.03, [side * 0.55, -0.85 - side * up], [side * (0.68 + i * 0.03), -0.95 + i * 0.08 - side * up]);
        circle(c, 0, -1.2, 0.25, OUTLINE); circle(c, 0, -1.2, 0.21, '#f6d98a'); circle(c, -0.08, -1.22, 0.035, OUTLINE); circle(c, 0.08, -1.22, 0.035, OUTLINE); smile(c, 0, -1.17, 0.09); shape(c, 'M0 -1.19 L.07 -1.14 L0 -1.13 Z', '#ef8a2c', null);
        shape(c, 'M-.36 -1.34 C-.2 -1.42 -.18 -1.42 -.16 -1.44 C-.12 -1.66 .04 -1.78 .14 -1.72 C.16 -1.6 .18 -1.5 .2 -1.42 C.24 -1.42 .3 -1.38 .36 -1.32 C.16 -1.26 -.16 -1.26 -.36 -1.34 Z', '#c8793a'); });
      row(-0.78, false); row(-0.28, false);
    },
    orchard(c, o, now) {   // two apple trees and a basket
      shadow(c, 0, -0.03, 1.02, 0.16); const ripe = 0.45 + 0.55 * clamp((o.done || 0) / 5, 0, 1);
      for (const [x, y, r, k] of [[-0.46, -0.28, 0.56, 0], [0.46, -0.12, 0.6, 1]]) { const sway = Math.sin(now * 1.3 + k * 2) * 0.03 + (o.busy ? Math.sin(now * 9 + k) * 0.012 : 0);
        shape(c, `M${x - 0.1} ${y} L${x - 0.07} ${y - 0.7} H${x + 0.07} L${x + 0.1} ${y} Z`, '#a86e3a'); turnedAt(c, x, y - 0.5, sway, () => { for (const [a, b, q] of [[-0.3, -0.38, 0.72], [0.3, -0.38, 0.72], [0, -0.68, 0.84], [0, -0.3, 0.8]]) circle(c, a * r / 0.56, b, r * q * 0.62 + 0.04, OUTLINE); for (const [a, b, q] of [[-0.3, -0.38, 0.72], [0.3, -0.38, 0.72], [0, -0.68, 0.84], [0, -0.3, 0.8]]) circle(c, a * r / 0.56, b, r * q * 0.62, k ? '#58b04a' : '#49a24a');
          for (const [a, b] of [[-0.34, -0.5], [0.34, -0.42], [0.02, -0.86], [-0.16, -0.16], [0.2, -0.14]]) { circle(c, a, b, 0.1 * ripe + 0.02, OUTLINE); circle(c, a, b, 0.1 * ripe, '#e8402f'); circle(c, a - 0.03, b - 0.03, 0.028 * ripe, '#ffb0a0'); } if (k) { eyes(c, 0, -0.5, 0.11, now); smile(c, 0, -0.36, 0.09); } }); }
      shape(c, 'M-.3 -.3 H.22 L.14 -.02 H-.22 Z', '#d8a85a'); stroke(c, '#a87a34', 0.03, [-0.27, -0.2], [0.19, -0.2]); stroke(c, '#a87a34', 0.03, [-0.24, -0.11], [0.16, -0.11]); for (const x of [-0.18, -0.04, 0.1]) { circle(c, x, -0.32, 0.085, OUTLINE); circle(c, x, -0.32, 0.065, '#e8402f'); }
      if (o.busy) { const k = (now * 0.7) % 1; c.globalAlpha = k < 0.9 ? 1 : 0; circle(c, 0.28 - k * 0.3, -0.95 + k * k * 0.62, 0.075, '#e8402f'); c.globalAlpha = 1; }
    },
    pies(c, o, now) {   // a round kitchen with a steaming pie for a roof
      const bob = o.busy ? Math.abs(Math.sin(now * 4)) * 0.06 : 0; shadow(c, 0, -0.03, 1.02, 0.16);
      shape(c, 'M-.8 -.05 C-.94 -.5 -.92 -.9 -.8 -1.16 H.8 C.92 -.9 .94 -.5 .8 -.05 Z', '#bfe3f2'); for (const x of [-0.58, 0.02, 0.6]) stroke(c, '#9dcfe4', 0.05, [x, -0.12], [x, -1.08]);
      shape(c, 'M-.28 -.05 V-.5 C-.28 -.78 .28 -.78 .28 -.5 V-.05 Z', '#e8503f'); circle(c, 0.17, -0.32, 0.04, '#ffd84a'); for (const x of [-0.56, 0.56]) { circle(c, x, -0.62, 0.18, OUTLINE); circle(c, x, -0.62, 0.145, o.busy ? '#ffb84a' : '#ffe08a'); }
      c.save(); c.translate(0, -1.14 - bob); shape(c, 'M-.98 -.1 C-.98 .16 .98 .16 .98 -.1 L.78 .2 C.5 .34 -.5 .34 -.78 .2 Z', '#dfe5ec'); shape(c, 'M-.96 -.1 C-.9 -.72 .9 -.72 .96 -.1 C.7 .06 -.7 .06 -.96 -.1 Z', '#e39a40'); for (const x of [-0.45, 0, 0.45]) stroke(c, '#b9441f', 0.09, [x - 0.06, -0.46], [x + 0.06, -0.28]);
      for (let i = 0; i < 9; i++) { const a = i / 8, x = -0.9 + a * 1.8; circle(c, x, -0.06 + Math.sin(a * Math.PI) * 0.08, 0.13, OUTLINE); circle(c, x, -0.06 + Math.sin(a * Math.PI) * 0.08, 0.1, '#f2b65a'); } eyes(c, 0, -0.16, 0.1, now, 1.4); c.restore(); puffs(c, -0.2, -1.72, now, o.busy ? 1.5 : 0.9, '#fff6e6'); puffs(c, 0.3, -1.7, now + 1.3, o.busy ? 1.5 : 0.9, '#fff6e6');
    },
    combiner(c, o, now) {   // hugs bundles together and ties them with its bow
      const hug = o.busy ? Math.max(0, Math.sin(Math.min(1, (o.done || 0) / 0.8) * Math.PI)) : 0.1 + Math.sin(now * 1.5) * 0.06, flat = 1 - hug * 0.07;
      shadow(c, 0, -0.03, 1, 0.16); c.save(); c.scale(2 - flat, flat);
      shape(c, 'M-.82 -.05 C-1.02 -.6 -.84 -1.34 0 -1.38 C.84 -1.34 1.02 -.6 .82 -.05 Z', '#9a7be0'); shape(c, 'M-.66 -.72 C-.62 -1.06 -.4 -1.22 -.14 -1.26 C-.4 -1.1 -.5 -.94 -.52 -.72 Z', '#bda7f0', null);
      shape(c, 'M-.44 -.05 V-.36 C-.44 -.66 .44 -.66 .44 -.36 V-.05 Z', '#5c43a0'); eyes(c, 0, -0.96, 0.15, now); smile(c, 0, -0.78, 0.13);
      for (const side of [-1, 1]) { c.save(); c.translate(side * 0.84, -0.62); c.scale(side, 1); c.rotate(0.5 + hug * 1.1); shape(c, 'M-.08 -.1 C.02 -.02 .04 .3 -.02 .46 C-.1 .6 -.3 .56 -.28 .42 C-.24 .3 -.24 .1 -.26 -.04 Z', '#8567d0'); c.restore(); }
      c.restore();
      turnedAt(c, 0, -1.42 * flat, Math.sin(now * (o.busy ? 18 : 1.6)) * (o.busy ? 0.1 : 0.03), () => { shape(c, 'M0 0 C-.2 -.36 -.62 -.42 -.66 -.14 C-.68 .16 -.24 .2 0 0 Z', '#e8503f'); shape(c, 'M0 0 C.2 -.36 .62 -.42 .66 -.14 C.68 .16 .24 .2 0 0 Z', '#e8503f'); shape(c, 'M-.14 -.1 C-.14 -.2 .14 -.2 .14 -.1 V.08 C.14 .18 -.14 .18 -.14 .08 Z', '#ff7a66'); });
    },
    splitter(c, o, now) {   // a crab-ish thing with a great pair of scissors
      const snip = o.busy ? Math.abs(Math.sin((o.done || 0) * 7)) * 0.5 : 0.28 + Math.sin(now * 1.3) * 0.06;
      shadow(c, 0, -0.03, 1, 0.16);
      for (const side of [-1, 1]) turnedAt(c, 0, -1.2, side * (0.12 + snip * 0.5), () => { shape(c, `M${side * -0.03} .12 L${side * 0.13} .05 L${side * 0.12} -.86 C${side * 0.1} -.98 ${side * 0.02} -.98 ${side * -0.02} -.86 Z`, '#dfe7ef'); });
      circle(c, 0, -1.2, 0.09, OUTLINE); circle(c, 0, -1.2, 0.055, '#ffd84a');
      shape(c, 'M-.88 -.05 C-1.02 -.5 -.92 -1.08 -.4 -1.14 C-.2 -1.16 -.1 -1 0 -.98 C.1 -1 .2 -1.16 .4 -1.14 C.92 -1.08 1.02 -.5 .88 -.05 Z', '#35b3a6'); shape(c, 'M-.74 -.6 C-.74 -.88 -.6 -1 -.4 -1.02 C-.54 -.92 -.6 -.78 -.6 -.6 Z', '#7ad8cd', null);
      stroke(c, OUTLINE, 0.03, [0, -0.96], [0, -0.06]); for (let i = 0; i < 4; i++) stroke(c, '#fff', 0.045, [-0.07, -0.16 - i * 0.2], [0.07, -0.16 - i * 0.2]);
      eyes(c, 0, -0.74, 0.14, now, 2); for (const side of [-1, 1]) smile(c, side * 0.3, -0.5, 0.09);
    },
    taker(c, o, now) {   // a big glove that picks one off
      const grab = o.busy ? Math.sin(clamp((o.done || 0) / 1.1, 0, 1) * Math.PI) : 0, wave = Math.sin(now * 1.7) * 0.08;
      shadow(c, 0, -0.03, 1, 0.16);
      turnedAt(c, 0.3, -1.05, wave * 0.6 + grab * 0.9, () => {
        stroke(c, OUTLINE, 0.27, [0, 0.1], [0, -0.34]); stroke(c, '#ffb52e', 0.19, [0, 0.1], [0, -0.34]); shape(c, 'M-.2 -.36 H.2 V-.24 H-.2 Z', '#e8503f');
        shape(c, 'M-.2 -.36 C-.32 -.56 -.3 -.72 -.2 -.76 L-.14 -.72 V-1.14 C-.14 -1.28 .06 -1.28 .06 -1.14 V-.78 C.2 -.84 .32 -.76 .3 -.6 C.3 -.5 .26 -.42 .2 -.36 Z', '#fff'); stroke(c, OUTLINE, 0.03, [0.06, -0.78], [0.06, -0.62]); stroke(c, OUTLINE, 0.03, [0.18, -0.8], [0.17, -0.64]); });   // one finger up
      shape(c, 'M-.84 -.05 C-.96 -.4 -.94 -.92 -.72 -1.08 C-.4 -1.22 .4 -1.22 .72 -1.08 C.94 -.92 .96 -.4 .84 -.05 Z', '#ff9a3c'); shape(c, 'M-.74 -.6 C-.76 -.84 -.66 -1 -.5 -1.04 C-.6 -.92 -.62 -.78 -.62 -.6 Z', '#ffc27e', null);
      eyes(c, -0.12, -0.8, 0.16, now); smile(c, -0.08, -0.56, 0.14); shape(c, 'M-.4 -.05 V-.24 C-.4 -.44 .26 -.44 .26 -.24 V-.05 Z', '#b4561a');
    },
    bakery(c, o, now) {   // a plump bakery with a giant loaf on top
      const warm = 0.8 + Math.sin(now * (o.busy ? 11 : 3)) * 0.12, rise = 1 + (o.busy ? Math.abs(Math.sin(now * 3.5)) * 0.07 : Math.sin(now * 1.4) * 0.012);
      shadow(c, 0, -0.03, 1.02, 0.16); puffs(c, 0.7, -2.02, now, o.busy ? 1.6 : 1, '#fff6e6');
      shape(c, 'M.52 -1.3 L.55 -1.96 H.84 L.86 -1.2 Z', '#c9654a'); shape(c, 'M.49 -1.92 V-2.06 H.9 V-1.92 Z', '#e9dcc4');
      shape(c, 'M-.84 -.05 C-.98 -.5 -.96 -.95 -.84 -1.36 H.84 C.96 -.95 .98 -.5 .84 -.05 Z', '#f8cfa0');
      shape(c, 'M-.76 -.05 V-.5 C-.76 -.98 -.02 -.98 -.02 -.5 V-.05 Z', '#b5573c'); for (let i = 0; i < 5; i++) { const a = Math.PI + (i + 0.5) / 5 * Math.PI; stroke(c, '#8a3c28', 0.025, [-0.39 + Math.cos(a) * 0.27, -0.5 + Math.sin(a) * 0.26], [-0.39 + Math.cos(a) * 0.36, -0.5 + Math.sin(a) * 0.35]); }
      shape(c, 'M-.64 -.18 V-.48 C-.64 -.82 -.14 -.82 -.14 -.48 V-.18 Z', '#3a1c10', null); c.globalAlpha = warm; ellipse(c, -0.39, -0.3, 0.24, 0.22, '#ff9a2c'); ellipse(c, -0.39, -0.25, 0.15, 0.14, '#ffe27a'); c.globalAlpha = 1;
      const no = o.no && st && st.w.t - o.no.at < 2.4 ? Math.sin((st.w.t - o.no.at) * 14) : null;
      shape(c, 'M.1 -.05 V-.8 C.1 -.92 .78 -.92 .78 -.8 V-.05 Z', no == null ? '#7fb9a8' : '#3a2416');
      if (no != null) turnedAt(c, 0.44, -0.3, no * 0.16, () => { circle(c, 0, -0.16, 0.22, OUTLINE); circle(c, 0, -0.16, 0.185, '#f6cfa0'); circle(c, -0.07 + no * 0.04, -0.19, 0.03, OUTLINE); circle(c, 0.07 + no * 0.04, -0.19, 0.03, OUTLINE); ellipse(c, no * 0.04, -0.09, 0.09, 0.028, '#6b4424'); shape(c, 'M-.19 -.3 C-.34 -.46 -.16 -.62 -.06 -.52 C0 -.66 .16 -.6 .14 -.5 C.34 -.54 .3 -.36 .19 -.3 Z', '#fff'); });   // the baker leans out and shakes his head
      else IN_BUNDLE[3].forEach(([dx, dy]) => { const x = 0.44 + dx * 0.3, y = -0.44 + dy * 0.38, full = o.got && o.got.wheat || o.busy; circle(c, x, y, 0.15, full ? '#fff6dc' : 'rgba(255,255,255,.35)'); if (full) drawItem(c, 'wheat', x, y, 0.27); else { c.globalAlpha = 0.5; drawItem(c, 'wheat', x, y, 0.25); c.globalAlpha = 1; c.setLineDash([0.05, 0.04]); c.strokeStyle = '#fff'; c.lineWidth = 0.025; c.beginPath(); c.arc(x, y, 0.15, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); } });   // three wheat, please
      for (let i = 0; i < 6; i++) shape(c, `M${-0.96 + i * 0.32} -1.2 H${-0.64 + i * 0.32} V-.98 C${-0.66 + i * 0.32} -.84 ${-0.94 + i * 0.32} -.84 ${-0.96 + i * 0.32} -.98 Z`, i % 2 ? '#fff6e6' : '#e0503f', OUTLINE, 0.03);
      shape(c, 'M-.98 -1.34 H.98 V-1.18 H-.98 Z', '#a86e3a');
      c.save(); c.translate(-0.16, -1.33); c.scale(2 - rise, rise); shape(c, 'M-.7 0 C-.86 -.3 -.66 -.66 -.3 -.66 C-.1 -.76 .12 -.76 .3 -.66 C.68 -.66 .86 -.3 .7 0 Z', '#dd9136'); shape(c, 'M-.58 -.3 C-.52 -.5 -.3 -.58 0 -.6 C.3 -.58 .5 -.5 .56 -.34 C.3 -.44 -.3 -.44 -.58 -.3 Z', '#f0b45a', null);
      for (const x of [-0.34, 0, 0.34]) stroke(c, '#fbe0a8', 0.07, [x - 0.07, -0.5], [x + 0.06, -0.24]); eyes(c, 0, -0.16, 0.075, now, 1.5); c.restore();
    },
  };
  // a building, with the middle of its front edge at (cx, by) and its tiles size s
  function drawBuild(c, cx, by, s, o, now) {
    const b = BUILDS[o.v] || BUILDS[0]; c.save(); c.translate(cx, by); c.scale(s, s); if (ART[b.id]) ART[b.id](c, o, now); else drawSmallBuild(c, -0.5, -0.88, 1, b, now); c.restore();
  }
  // a thing from the bag, drawn at (cx, cy) about size s across
  function drawItem(c, item, cx, cy, s) {
    if (item === 'log') {
      c.fillStyle = '#7a4f2a'; c.fillRect(cx - s * 0.4, cy - s * 0.16, s * 0.75, s * 0.32);
      c.fillStyle = '#5e3c1f'; c.fillRect(cx - s * 0.4, cy + s * 0.06, s * 0.75, s * 0.1);
      ellipse(c, cx + s * 0.35, cy, s * 0.1, s * 0.16, '#d2a970'); ellipse(c, cx + s * 0.35, cy, s * 0.05, s * 0.08, '#a87d4c');
    } else if (item === 'stone') {
      ellipse(c, cx, cy + s * 0.04, s * 0.34, s * 0.26, '#8d8a86'); ellipse(c, cx - s * 0.08, cy - s * 0.06, s * 0.16, s * 0.1, '#b9b6b1');
    } else if (item === 'fiber') {
      c.strokeStyle = '#4fa53c'; c.lineWidth = s * 0.07; c.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(cx + i * s * 0.07, cy + s * 0.32); c.quadraticCurveTo(cx + i * s * 0.12, cy, cx + i * s * 0.2, cy - s * 0.34); c.stroke(); }
      c.fillStyle = '#c9a06a'; c.fillRect(cx - s * 0.2, cy + s * 0.08, s * 0.4, s * 0.1);
    } else if (item === 'flower') {
      c.strokeStyle = '#3f8a30'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(cx, cy + s * 0.4); c.lineTo(cx, cy); c.stroke();
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; circle(c, cx + Math.cos(a) * s * 0.15, cy - s * 0.08 + Math.sin(a) * s * 0.15, s * 0.12, '#ef7fb3'); }
      circle(c, cx, cy - s * 0.08, s * 0.1, '#f7d33a');
    } else if (item === 'sapling') {
      ellipse(c, cx, cy + s * 0.28, s * 0.26, s * 0.1, '#8a5a2e');
      c.strokeStyle = '#6b4a25'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(cx, cy + s * 0.26); c.lineTo(cx, cy - s * 0.1); c.stroke();
      ellipse(c, cx - s * 0.14, cy - s * 0.12, s * 0.16, s * 0.08, '#5cb954'); ellipse(c, cx + s * 0.14, cy - s * 0.2, s * 0.16, s * 0.08, '#46a044');
    } else if (item === 'wheat') {
      c.strokeStyle = '#a87a1c'; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx, cy + s * 0.46); c.lineTo(cx, cy - s * 0.1); c.stroke();
      for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { c.fillStyle = i % 2 ? '#eeb52c' : '#f8d050'; c.beginPath(); c.ellipse(cx + side * s * 0.12, cy + s * 0.08 - i * s * 0.17, s * 0.085, s * 0.14, side * 0.5, 0, Math.PI * 2); c.fill(); } ellipse(c, cx, cy - s * 0.38, s * 0.08, s * 0.13, '#f8d050');
    } else if (item === 'loaf') {
      ellipse(c, cx, cy + s * 0.05, s * 0.45, s * 0.29, '#8a4f1c'); ellipse(c, cx, cy + s * 0.02, s * 0.41, s * 0.26, '#dd9136'); ellipse(c, cx, cy - s * 0.05, s * 0.3, s * 0.13, '#f0b45a');
      c.strokeStyle = '#fbe3b4'; c.lineWidth = s * 0.06; c.lineCap = 'round'; for (const dx of [-0.2, 0, 0.2]) { c.beginPath(); c.moveTo(cx + (dx - 0.05) * s, cy - s * 0.13); c.lineTo(cx + (dx + 0.05) * s, cy + s * 0.07); c.stroke(); }
    } else if (item === 'apple') {
      circle(c, cx - s * 0.13, cy + s * 0.06, s * 0.25, '#e03a2c'); circle(c, cx + s * 0.13, cy + s * 0.06, s * 0.25, '#e03a2c'); circle(c, cx - s * 0.16, cy - s * 0.04, s * 0.08, '#ff9a8c');
      c.strokeStyle = '#6b4424'; c.lineWidth = s * 0.06; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx, cy - s * 0.12); c.lineTo(cx + s * 0.04, cy - s * 0.34); c.stroke(); ellipse(c, cx + s * 0.16, cy - s * 0.28, s * 0.13, s * 0.065, '#58b04a');
    } else if (item === 'pie') {
      ellipse(c, cx, cy + s * 0.14, s * 0.46, s * 0.2, '#aeb8c4'); ellipse(c, cx, cy + s * 0.02, s * 0.44, s * 0.25, '#b9701f'); ellipse(c, cx, cy - s * 0.02, s * 0.39, s * 0.21, '#eeb052');
      c.strokeStyle = '#b9441f'; c.lineWidth = s * 0.065; c.lineCap = 'round'; for (const dx of [-0.17, 0, 0.17]) { c.beginPath(); c.moveTo(cx + (dx - 0.03) * s, cy - s * 0.1); c.lineTo(cx + (dx + 0.03) * s, cy + s * 0.05); c.stroke(); }
    } else if (item === 'pelt') {
      c.fillStyle = '#8b8f96'; c.beginPath(); c.moveTo(cx - s * 0.36, cy - s * 0.2); c.lineTo(cx - s * 0.18, cy - s * 0.34); c.lineTo(cx + s * 0.18, cy - s * 0.34);
      c.lineTo(cx + s * 0.36, cy - s * 0.2); c.lineTo(cx + s * 0.26, cy + s * 0.3); c.lineTo(cx, cy + s * 0.4); c.lineTo(cx - s * 0.26, cy + s * 0.3); c.closePath(); c.fill();
      ellipse(c, cx, cy, s * 0.14, s * 0.22, '#b7bbc2');
    }
  }
  const TOOLS = {
    axe(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.5, s * 0.06, s * 0.5); c.fillStyle = '#c7ccd4'; c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 0.2, -s * 0.56); c.lineTo(s * 0.2, -s * 0.34); c.lineTo(0, -s * 0.4); c.closePath(); c.fill(); },
    pick(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.5, s * 0.06, s * 0.5); c.strokeStyle = '#9aa1ab'; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * 0.22, -s * 0.38); c.quadraticCurveTo(0, -s * 0.6, s * 0.22, -s * 0.38); c.stroke(); },
    scythe(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.55, s * 0.06, s * 0.55); c.fillStyle = '#d3d8de'; c.beginPath(); c.moveTo(0, -s * 0.55); c.quadraticCurveTo(s * 0.32, -s * 0.6, s * 0.38, -s * 0.3); c.quadraticCurveTo(s * 0.26, -s * 0.48, 0, -s * 0.47); c.closePath(); c.fill(); },
    sword(c, s) { c.fillStyle = '#e4e8ee'; c.beginPath(); c.moveTo(-s * 0.04, -s * 0.12); c.lineTo(0, -s * 0.62); c.lineTo(s * 0.04, -s * 0.12); c.closePath(); c.fill(); c.fillStyle = '#c99a2e'; c.fillRect(-s * 0.12, -s * 0.13, s * 0.24, s * 0.05); c.fillStyle = '#6b4a25'; c.fillRect(-s * 0.03, -s * 0.08, s * 0.06, s * 0.12); },
    hammer(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.48, s * 0.06, s * 0.48); c.fillStyle = '#7d848e'; c.fillRect(-s * 0.13, -s * 0.56, s * 0.26, s * 0.12); },
    sledge(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.035, -s * 0.66, s * 0.07, s * 0.72); c.fillStyle = '#5f6670'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.44, s * 0.22);
      c.fillStyle = '#8a929c'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.44, s * 0.06); c.fillStyle = '#4a5058'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.05, s * 0.22); c.fillRect(s * 0.17, -s * 0.84, s * 0.05, s * 0.22); },
    hand() {},
  };
  function drawMan(c, px, py, s, p, now) {
    const walk = p.moving ? Math.sin(p.walkT * 14) : 0, flip = p.face === 'left' ? -1 : 1, back = p.face === 'up', side = p.face === 'left' || p.face === 'right';
    const fl = p.flinch > 0 ? Math.sin(now * 60) * s * 0.03 : 0;
    shadow(c, px, py, s * 0.26, s * 0.09);
    c.save(); c.translate(px + fl, py);
    // legs
    c.fillStyle = '#3d4a6b'; c.fillRect(-s * 0.13, -s * 0.28 + Math.max(0, walk) * s * 0.06, s * 0.1, s * 0.26 - Math.max(0, walk) * s * 0.06);
    c.fillRect(s * 0.03, -s * 0.28 + Math.max(0, -walk) * s * 0.06, s * 0.1, s * 0.26 - Math.max(0, -walk) * s * 0.06);
    c.fillStyle = '#4b2e17'; c.fillRect(-s * 0.14, -s * 0.05, s * 0.12, s * 0.06); c.fillRect(s * 0.02, -s * 0.05, s * 0.12, s * 0.06);
    // the tool, behind him when facing up
    const drawTool = () => {
      if (!p.tool || p.tool === 'hand') return;
      let a;
      if (p.spin > 0) a = (1 - p.spin) * Math.PI * 2;                       // big spin attack
      else if (p.swing > 0) a = (-1.7 + (1 - p.swing) * 2.6) * flip;         // a swing, back then down
      else a = 0.5 * flip;
      c.save(); c.translate(s * 0.2 * flip, -s * 0.48); c.rotate(a); c.scale(flip, 1); TOOLS[p.tool](c, s); c.restore();
    };
    if (back) drawTool();
    // body
    c.fillStyle = '#3c7fd1'; c.beginPath(); c.roundRect ? c.roundRect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38, s * 0.08) : c.rect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38); c.fill();
    c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.18, -s * 0.32, s * 0.36, s * 0.05);
    // arms
    c.fillStyle = '#3c7fd1'; c.fillRect(-s * 0.25, -s * 0.58 - walk * s * 0.03, s * 0.08, s * 0.24); c.fillRect(s * 0.17, -s * 0.58 + walk * s * 0.03, s * 0.08, s * 0.24);
    // head
    circle(c, 0, -s * 0.78, s * 0.19, '#f2c79b');
    // hair and hat
    c.fillStyle = '#6b3d1c'; if (back) { c.beginPath(); c.arc(0, -s * 0.78, s * 0.19, 0, Math.PI * 2); c.fill(); }
    ellipse(c, 0, -s * 0.9, s * 0.3, s * 0.08, '#d9b45a'); ellipse(c, 0, -s * 0.97, s * 0.16, s * 0.1, '#e8c66a');
    c.fillStyle = '#b8902f'; c.fillRect(-s * 0.16, -s * 0.94, s * 0.32, s * 0.03);
    if (!back) {   // face
      const ex = side ? s * 0.07 * flip : 0;
      circle(c, ex - s * 0.07, -s * 0.78, s * 0.025, '#2a1c10'); circle(c, ex + s * 0.07, -s * 0.78, s * 0.025, '#2a1c10');
      if (p.scared > 0) ellipse(c, ex, -s * 0.68, s * 0.04, s * 0.05, '#7a2a1a');
      else { c.strokeStyle = '#7a2a1a'; c.lineWidth = Math.max(1, s * 0.02); c.beginPath(); c.arc(ex, -s * 0.71, s * 0.05, 0.2, Math.PI - 0.2); c.stroke(); }
    }
    if (!back) drawTool();
    if (p.scared > 0) {   // "!" and a drop of sweat
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(-s * 0.12, -s * 1.55, s * 0.24, s * 0.4, s * 0.06) : c.rect(-s * 0.12, -s * 1.55, s * 0.24, s * 0.4); c.fill();
      c.fillStyle = '#d6332a'; c.font = `900 ${Math.round(s * 0.36)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('!', 0, -s * 1.22);
      ellipse(c, s * 0.22, -s * 0.86 + Math.sin(now * 8) * s * 0.03, s * 0.04, s * 0.07, '#7fc4ff');
    }
    if (p.spin > 0) { c.strokeStyle = `rgba(255,255,255,${p.spin * 0.8})`; c.lineWidth = s * 0.08; c.beginPath(); c.arc(0, -s * 0.45, s * 0.75, 0, Math.PI * 2 * (1 - p.spin)); c.stroke(); }
    c.restore();
  }
  function drawWolf(c, px, py, s, w, now) {
    const flip = w.face < 0 ? -1 : 1, step = w.moving ? Math.sin(now * 16 + w.id) : 0;
    c.save(); c.translate(px, py);
    if (w.dying != null) { c.globalAlpha = 1 - w.dying; c.rotate(w.dying * 5); c.scale(1 - w.dying * 0.7, 1 - w.dying * 0.7); }
    else if (w.fade != null) c.globalAlpha = clamp(w.fade, 0, 1);
    shadow(c, 0, 0, s * 0.42, s * 0.12);
    c.scale(flip, 1);
    const lunge = w.lunge > 0 ? Math.sin((1 - w.lunge) * Math.PI) * s * 0.25 : 0; c.translate(lunge, 0);
    c.fillStyle = '#5d6068';   // legs
    c.fillRect(-s * 0.3, -s * 0.2 + step * s * 0.04, s * 0.08, s * 0.2); c.fillRect(-s * 0.14, -s * 0.2 - step * s * 0.04, s * 0.08, s * 0.2);
    c.fillRect(s * 0.12, -s * 0.2 - step * s * 0.04, s * 0.08, s * 0.2); c.fillRect(s * 0.26, -s * 0.2 + step * s * 0.04, s * 0.08, s * 0.2);
    c.strokeStyle = '#6f737c'; c.lineWidth = s * 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * 0.36, -s * 0.36); c.quadraticCurveTo(-s * 0.56, -s * 0.5 + step * s * 0.05, -s * 0.6, -s * 0.36); c.stroke();
    ellipse(c, 0, -s * 0.36, s * 0.4, s * 0.2, '#7a7e87');   // body
    ellipse(c, s * 0.02, -s * 0.3, s * 0.28, s * 0.1, '#a5a9b0');
    circle(c, s * 0.38, -s * 0.52, s * 0.17, '#7a7e87');      // head
    c.fillStyle = '#7a7e87'; c.beginPath(); c.moveTo(s * 0.28, -s * 0.62); c.lineTo(s * 0.3, -s * 0.8); c.lineTo(s * 0.4, -s * 0.66); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(s * 0.4, -s * 0.66); c.lineTo(s * 0.46, -s * 0.82); c.lineTo(s * 0.5, -s * 0.62); c.closePath(); c.fill();
    ellipse(c, s * 0.55, -s * 0.47, s * 0.11, s * 0.07, '#a5a9b0'); circle(c, s * 0.64, -s * 0.49, s * 0.03, '#1d1d1f');
    if (w.stun > 0) { c.strokeStyle = '#1d1d1f'; c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(s * 0.37, -s * 0.6); c.lineTo(s * 0.45, -s * 0.54); c.moveTo(s * 0.45, -s * 0.6); c.lineTo(s * 0.37, -s * 0.54); c.stroke(); }
    else circle(c, s * 0.42, -s * 0.57, s * 0.03, '#ffd23a');
    if (w.flash > 0) { c.globalAlpha = w.flash; ellipse(c, 0, -s * 0.36, s * 0.42, s * 0.22, '#fff'); circle(c, s * 0.38, -s * 0.52, s * 0.18, '#fff'); c.globalAlpha = 1; }
    c.restore();
    if (w.stun > 0 && w.dying == null) for (let i = 0; i < 3; i++) {   // stars going round its head
      const a = now * 4 + i * Math.PI * 2 / 3; star(c, px + flip * s * 0.38 + Math.cos(a) * s * 0.28, py - s * 0.85 + Math.sin(a) * s * 0.08, s * 0.09, '#ffd23a');
    }
  }
  function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
  function drawTroll(c, px, py, s, tr, now) {
    const flip = tr.face < 0 ? -1 : 1, step = tr.moving ? Math.sin(now * 7) : 0, roar = tr.state === 'roar', k = s * 1.9;
    c.save(); c.translate(px, py); c.globalAlpha = tr.alpha;
    shadow(c, 0, 0, k * 0.42, k * 0.12); c.scale(flip, 1);
    c.fillStyle = '#4d6b3a'; c.fillRect(-k * 0.24, -k * 0.34 + step * k * 0.04, k * 0.16, k * 0.34); c.fillRect(k * 0.08, -k * 0.34 - step * k * 0.04, k * 0.16, k * 0.34);
    ellipse(c, 0, -k * 0.6, k * 0.36, k * 0.34, '#6b8f4e');                 // body
    ellipse(c, 0, -k * 0.52, k * 0.22, k * 0.2, '#8aa86a');
    c.fillStyle = '#7a5530'; c.fillRect(-k * 0.3, -k * 0.38, k * 0.6, k * 0.1);
    const arm = roar ? -0.9 : 0.2 + step * 0.2;   // arms up when it roars
    for (const sx of [-1, 1]) { c.save(); c.translate(sx * k * 0.34, -k * 0.78); c.rotate(sx * arm); ellipse(c, 0, k * 0.2, k * 0.09, k * 0.24, '#5f8245'); circle(c, 0, k * 0.42, k * 0.1, '#6b8f4e'); c.restore(); }
    circle(c, k * 0.04, -k * 1.02, k * 0.2, '#6b8f4e');                     // head
    c.fillStyle = '#e9e0c8'; c.beginPath(); c.moveTo(k * -0.06, -k * 0.94); c.lineTo(-k * 0.04, -k * 1.04); c.lineTo(-k * 0.01, -k * 0.94); c.fill();
    c.beginPath(); c.moveTo(k * 0.1, -k * 0.94); c.lineTo(k * 0.12, -k * 1.04); c.lineTo(k * 0.15, -k * 0.94); c.fill();
    circle(c, -k * 0.03, -k * 1.08, k * 0.03, '#f4e04a'); circle(c, k * 0.11, -k * 1.08, k * 0.03, '#f4e04a');
    c.strokeStyle = '#2f3d22'; c.lineWidth = k * 0.025; c.beginPath(); c.moveTo(-k * 0.08, -k * 1.14); c.lineTo(k * 0.02, -k * 1.11); c.moveTo(k * 0.16, -k * 1.14); c.lineTo(k * 0.07, -k * 1.11); c.stroke();
    if (roar) ellipse(c, k * 0.04, -k * 0.92, k * 0.09, k * 0.07 + Math.abs(Math.sin(now * 30)) * k * 0.02, '#3a1410');
    c.restore();
  }

  /* ---------- the game ---------- */
  let st = null;   // the running game

  function genWorld(seed) {
    const r = rng(seed), edge = noise(seed + 1, 5), forest = noise(seed + 2, 7), meadow = noise(seed + 3, 6);
    const mount = new Uint8Array(W * H), cells = new Array(W * H).fill(null);
    const midX = W / 2, midY = H / 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d < 2.2 + edge(x, y) * 3.2) mount[y * W + x] = 1;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (mount[i]) continue;
      if (dist(x, y, midX, midY) < 4.5) continue;   // a clear space to start in
      const f = forest(x, y), m = meadow(x, y), q = r();
      if (f > 0.6 && q < 0.4) cells[i] = { k: 'tree', x, y, hp: 4, v: r() < 0.3 ? 1 : r() < 0.15 ? 2 : 0 };
      else if (q < 0.035) cells[i] = { k: 'tree', x, y, hp: 4, v: r() < 0.3 ? 1 : 0 };
      else if (q < 0.055) cells[i] = { k: 'rock', x, y, hp: 3 };
      else if (q < 0.1) cells[i] = { k: 'grass', x, y, born: -rnd(0, 1000), life: rnd(1050, 1350) };
      else if (m > 0.6 && q < 0.25) cells[i] = { k: 'flower', x, y, v: Math.floor(r() * 6), born: -9 };
    }
    return { seed, t: 0, mount, cells, inv: { log: 0, stone: 0, fiber: 0, flower: 0, sapling: 0, pelt: 0, wheat: 0, loaf: 0, apple: 0, pie: 0 }, waiting: [], tableSeen: false, saidSums: {}, met: {}, open: [...START], fresh: [], fed: 0, guest: null, player: { x: midX + 0.5, y: midY + 0.5 } };
  }
  function save() {
    if (!st) return;
    const w = st.w, objs = [];
    const tenth = v => Math.round(v * 10) / 10, kept = q => [q.item, Math.round(q.at * 100) / 100, q.d, q.n];
    for (const o of w.cells) if (o && o.fall == null && o.k !== 'belt' && o.k !== 'part') objs.push([o.k, o.x, o.y, o.hp ?? 0, o.v ?? 0, tenth(o.born ?? 0), Math.round(o.life ?? 0), ...(o.k === 'build' ? [{ w: o.w, h: o.h, ...(o.stubs ? { outs: o.stubs.map(s => [s.x, s.y, s.v, s.on.map(kept)]), got: o.got, held: o.held, load: o.load, give: o.give, turn: o.turn || 0, done: tenth(o.done), busy: o.busy } : {}), ...(o.home ? { home: { ...o.home, news: undefined, since: tenth(o.home.since - w.t) } } : {}) }] : [])]);
    const belts = w.belts.filter(o => !o.owner).map(o => [o.x, o.y, o.v, o.cross, o.on.map(kept)]);
    // what's on its way to the bag counts as there already (pieces of a smashed building or a rock, a tree coming down)
    const inv = { ...w.inv };
    for (const f of st.fx) for (const it of f.gives || []) inv[it]++;
    for (const o of w.cells) if (o && o.fall != null) { inv.log++; inv.sapling++; objs.push(['stump', o.x, o.y, 0, 0, Math.round(w.t), 0]); }
    const drops = st.drops.map(d => [d.item, Math.round(d.x * 100) / 100, Math.round(d.y * 100) / 100]);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, seed: w.seed, t: Math.round(w.t), objs, drops, belts, inv, waiting: w.waiting, tableSeen: w.tableSeen, beltDrawn: !!w.beltDrawn, saidSums: w.saidSums, met: w.met, open: w.open, fresh: w.fresh, fed: w.fed, guest: w.guest, player: [st.p.x, st.p.y] })); } catch (e) {}
  }
  const unkept = ([item, at, way, n = 1]) => ({ item, n, at, d: way, step: -1 });   // (before bundles there was no amount)
  // squares a building stands on. Its first (top left) holds it, the others hold a part that points to it
  const squares = r => Array.from({ length: r.w * r.h }, (_, i) => [r.x + i % r.w, r.y + Math.floor(i / r.w)]);
  function standOn(w, o) { for (const [x, y] of squares(o)) w.cells[y * W + x] = x === o.x && y === o.y ? o : { k: 'part', x, y, of: o }; }
  // the buildings in a saved world get their squares. One from when they all had a single square grows if there's room round
  // it: over grass and flowers, but nothing else, and not onto him or onto something lying about. All its belts still meet it
  function settle(w, him, drops) {
    const old = []; for (const o of w.cells.filter(o => o && o.k === 'build')) { if (!BUILDS[o.v]) o.v = 0; if (o.w) standOn(w, o); else { o.w = o.h = 1; old.push(o); } }
    for (const o of old) {
      const [fw, fh] = footOf(o.v), was = { x: o.x, y: o.y }; if (fw * fh === 1) continue; let best = null, least = 1e9;
      for (let dy = 0; dy < fh; dy++) for (let dx = 0; dx < fw; dx++) {
        const r = { x: was.x - dx, y: was.y - dy, w: fw, h: fh }, all = squares(r), on = ([x, y], px, py) => Math.floor(px) === x && Math.floor(py) === y;
        if (!all.every(([x, y]) => (x === was.x && y === was.y) || (inWorld(x, y) && !w.mount[y * W + x] && soft(w.cells[y * W + x]) && !(him && on([x, y], ...him)) && !drops.some(d => on([x, y], d[1], d[2]))))) continue;
        const grown = all.filter(([x, y]) => w.cells[y * W + x]).length; if (grown < least) { least = grown; best = r; }
      }
      if (best) { w.cells[was.y * W + was.x] = null; Object.assign(o, best); standOn(w, o); }
      if (o.out !== undefined) { o.port = [was.x, was.y, o.side || 0]; o.on = o.out ? [[o.out, BELT_REST, o.side || 0]] : []; delete o.out; delete o.side; }   // a mill from then: what was waiting outside is on its belt now
    }
  }
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
    if (!d || d.v !== 1) { const w = genWorld((Math.random() * 1e9) | 0); return { w, drops: [] }; }
    const w = genWorld(d.seed); w.t = d.t || 0; w.cells.fill(null);
    for (const [k, x, y, hp, v, born, life, more] of d.objs) w.cells[y * W + x] = { k, x, y, hp, v, born, life, ...more };
    for (const [x, y, v, cross, on] of d.belts || []) if (!w.cells[y * W + x]) w.cells[y * W + x] = { k: 'belt', x, y, v, cross, on: on.map(unkept) };
    for (const o of w.cells) if (o && o.home) o.home.since += w.t;
    settle(w, d.player, d.drops || []);
    w.inv = Object.assign(w.inv, d.inv || {});
    w.waiting = (d.waiting || []).filter(b => BUILDS[b]); w.tableSeen = !!d.tableSeen; w.beltDrawn = !!d.beltDrawn; w.saidSums = d.saidSums || {}; w.met = d.met || {}; w.fed = d.fed || 0; w.guest = d.guest || null; w.fresh = d.fresh || [];
    // a world from before the menu grew bit by bit keeps all it had then, and whatever's in it
    w.open = d.open || BUILDS.slice(0, d.all ? 16 : 12).map(b => b.id); for (const v of [...w.waiting, ...w.cells.filter(o => o && o.k === 'build').map(o => o.v)]) if (!w.open.includes(BUILDS[v].id)) w.open.push(BUILDS[v].id);   // built, not put down yet
    if (d.player) w.player = { x: d.player[0], y: d.player[1] };
    return { w, drops: (d.drops || []).map(([item, x, y]) => ({ item, x, y, born: -9 })) };
  }

  const inWorld = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isMount = (x, y) => !inWorld(x, y) || st.w.mount[y * W + x] === 1;
  const BLOCKS = { tree: 1, rock: 1, stump: 1, build: 1, part: 1 };
  function blocked(x, y) { if (isMount(x, y)) return true; const o = st.w.cells[y * W + x]; return !!(o && BLOCKS[o.k]); }   // the whole tile has something solid
  /* the walking grid: 3 x 3 steps a tile. A tree or stump only blocks the step its trunk stands on (the middle of
     the bottom row), so there's room to walk between trees and behind them; everything else solid blocks its tile */
  const F = 3, FW = W * F, FH = H * F;
  function fblocked(fx, fy) {
    if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) return true;
    const i = ((fy / F) | 0) * W + ((fx / F) | 0);
    if (st.w.mount[i]) return true;
    const o = st.w.cells[i]; if (!o) return false;
    if (o.k === 'tree' || o.k === 'stump') return fx % F === 1 && fy % F === 2;
    return !!BLOCKS[o.k];
  }
  const blockedAt = (x, y) => fblocked(Math.floor(x * F), Math.floor(y * F));

  /* ---------- belts and the buildings that make things ----------
     Each building that puts things out has a bit of belt of its own inside it for each way out, its stubs: belts like any
     other, with owner: the building, and their end at the edge. A belt is a square, { k: 'belt', v: the way it goes, cross: a
     second way across it (or null), on: what's on it }. On belts are bundles: { item, n: how many, at: how far along the
     square (0 to 1), d: the way it was going when it came in }, furthest along first. Ways are 0 right, 1 down, 2 left, 3 up.
     Nothing in this part draws: the checks play it without a screen. Amounts are never lost or made up: a building has
       got: bundles that came in for its recipe    held: a combiner's, by the belt they came from: [item, n]
       load: what it's working on                  give: what's finished and waiting for room on a stub: { to, item, n }
       ins: the belts that run into it             no: a bundle that won't do: { why, item, n, at } */
  const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]], turned = way => (way + 2) % 4;
  const BELT_SPEED = 1.1, BELT_GAP = 0.66, BELT_REST = 0.7;   // tiles a second; how far apart things keep; where the first one waits when it can't go on
  const MOST_ON_BELTS = 400;            // with this many out, the mills wait, so the game stays quick
  // what's on a square. Any square of a building gives the building
  const cellAt = (w, x, y) => { const o = inWorld(x, y) ? w.cells[y * W + x] : null; return o && o.k === 'part' ? o.of : o; };
  const nextTo = (w, o, way) => cellAt(w, o.x + WAYS[way][0], o.y + WAYS[way][1]);
  const kindOfBuild = o => o && o.k === 'build' ? BUILDS[o.v] || BUILDS[0] : {};
  const leadsIn = (o, way) => o.cross != null ? way === o.v || way === o.cross : way !== turned(o.v);   // can things come onto this belt going this way? Not head on
  const wayOut = (o, q) => o.cross != null ? q.d : o.v;
  const sameLane = (o, way) => q => o.cross == null || q.d % 2 === way % 2;
  const MOST_IN_BUNDLE = 6;
  // how many belts a building puts things out on, and how much is waiting in a machine that ties bundles together
  const outsOf = o => { const b = kindOfBuild(o); return b.makes || b.works === 'combine' ? 1 : b.works ? 2 : 0; }, heldIn = o => Object.values(o.held).reduce((all, [, n]) => all + n, 0);
  const sideKey = (x, y, way) => [x, y, way].join();
  /* is there somewhere for a bundle to go: a belt with room, a storehouse, or a machine that can use it. q: { item, n }, going
     this way from square x, y */
  function canTake(o, q, way, x, y) {
    if (!o) return false; if (o.k === 'belt') return leadsIn(o, way) && hasRoom(o, way);
    const { stores, makes, works, home } = kindOfBuild(o); if (stores) return true; if (home) return o.home.phase === 'want' && q.n <= leftToEat(o, q.item);
    if (makes) return !!makes.inputs && makes.inputs[q.item] === q.n && !o.got[q.item];
    if (works === 'combine') return !o.held[sideKey(x, y, way)] && !whyNot(o, q);
    return !!works && !o.load;
  }
  // a bundle that will never do here, however long it waits: 'amount' (not what the recipe says), 'item', or 'much' (more than six). Otherwise null
  function whyNot(o, q) {
    const { makes, works, home } = kindOfBuild(o); if (home) { const left = leftToEat(o, q.item); return o.home.phase !== 'want' ? null : !o.home.want[q.item] ? 'item' : left > 0 && q.n > left ? 'much' : null; }   // (a full house just has it wait)
    if (makes && makes.inputs) return !makes.inputs[q.item] ? 'item' : makes.inputs[q.item] !== q.n ? 'amount' : null;
    if (works !== 'combine') return null; const held = Object.values(o.held); return held.some(([it]) => it !== q.item) ? 'item' : heldIn(o) + q.n > MOST_IN_BUNDLE ? 'much' : null;
  }
  function handOn(o, q, way, at, store, x, y) {
    if (o.k === 'belt') { o.on.push({ item: q.item, n: q.n, at, d: way, step: -1 }); return; }
    const { stores, works, home } = kindOfBuild(o); if (stores) store(q, o); else if (home) { o.home.have[q.item] = (o.home.have[q.item] || 0) + q.n; o.home.got = q.n; } else if (works === 'combine') o.held[sideKey(x, y, way)] = [q.item, q.n]; else if (works) o.load = { item: q.item, parts: [q.n] }; else o.got[q.item] = q.n;
  }
  // could belts run into this, going this way? (whether or not there's room just now)
  const runsInto = (o, way) => !!o && (o.k === 'belt' ? leadsIn(o, way) : isStop(o)), isStop = o => { const { stores, makes, works } = kindOfBuild(o); return !!(stores || works || kindOfBuild(o).home || (makes && makes.inputs)); };
  // every way out of a building: [x, y, way], the ones at the front right first
  function waysOut(o) {
    const list = [], right = o.x + o.w - 1, front = o.y + o.h - 1;
    for (let y = front; y >= o.y; y--) list.push([right, y, 0]); for (let x = right; x >= o.x; x--) list.push([x, front, 1]); for (let y = front; y >= o.y; y--) list.push([o.x, y, 2]); for (let x = right; x >= o.x; x--) list.push([x, o.y, 3]); return list;
  }
  const beyond = ([x, y, way]) => [x + WAYS[way][0], y + WAYS[way][1]];
  const openGround = (w, x, y) => inWorld(x, y) && !w.mount[y * W + x] && soft(w.cells[y * W + x]);
  const putStub = (stub, [x, y, way]) => { Object.assign(stub, { x, y, v: way, bend: way }); for (const q of stub.on) q.d = way; };
  // after a belt or building comes or goes: the lists of them, where the stubs come out, which way round each belt is drawn, and where belts end
  function lookOver(w) {
    w.builds = w.cells.filter(o => o && o.k === 'build'); w.makers = w.builds.filter(o => outsOf(o));
    w.homes = w.builds.filter(o => kindOfBuild(o).home); for (const o of w.homes) { o.home ??= { phase: 'none', since: w.t, want: null, have: {}, fed: 0, nice: 0 }; if (!o.home.have) o.home.have = {}; }
    for (const o of w.makers) {
      o.got ??= {}; o.held ??= {}; o.load ??= null; o.give ??= []; o.done ??= 0; o.busy ??= false; o.stubs ??= [];
      if (o.port) { o.outs = [[...o.port, o.on || []]]; delete o.port; delete o.on; }   // saved when a building only had one
      const all = waysOut(o), taken = but => all.filter(out => !o.stubs.some(s => s !== but && s.x === out[0] && s.y === out[1] && s.v === out[2])), free = out => openGround(w, ...beyond(out));
      for (let slot = o.stubs.length; slot < outsOf(o); slot++) {   // the second one comes out of another side if it can
        const stub = { k: 'belt', owner: o, slot, cross: null, on: [], joins: [] }, kept = o.outs && o.outs[slot], left = taken(null), other = o.stubs[0] ? left.filter(out => out[2] !== o.stubs[0].v) : left; if (kept) stub.on = kept[3].map(unkept);
        putStub(stub, kept || other.find(out => free(out) && (out[0] !== o.stubs[0]?.x || out[1] !== o.stubs[0]?.y)) || other.find(free) || left.find(free) || left[0]); o.stubs.push(stub);   // and from another square
      }
      delete o.outs;
      for (const stub of o.stubs) {
        if (runsInto(nextTo(w, stub, stub.v), stub.v)) continue; const left = taken(stub);
        const to = left.find(out => { const q = cellAt(w, ...beyond(out)); return q && q.k === 'belt' && q.cross == null && q.v === out[2]; }) || (!free([stub.x, stub.y, stub.v]) && left.find(free)); if (to) putStub(stub, to);   // a belt starts at another side, or this side is shut in
      }
    }
    w.belts = [...w.cells.filter(o => o && o.k === 'belt'), ...w.makers.flatMap(o => o.stubs)];
    for (const o of w.belts) {
      if (o.owner) continue;
      const sides = [0, 1, 2, 3].filter(way => way !== turned(o.v) && way !== o.v && feeder(w, o, way)); o.bend = o.cross == null && !feeder(w, o, o.v) && sides.length === 1 ? sides[0] : o.v;   // the way in
      o.joins = o.cross == null && o.bend === o.v ? sides : [];   // and others that run into its side
      if (o.cross != null) for (const q of o.on) if (q.d !== o.v && q.d !== o.cross) q.d = o.v;
      o.on.sort((a, b) => b.at - a.at);
    }
    // an end: nothing after it ('open'), or it runs into a building or into another belt's side ('met')
    for (const o of w.belts) { const q = nextTo(w, o, o.v); o.end = o.cross != null ? null : !runsInto(q, o.v) ? 'open' : q.k !== 'belt' || (q.cross == null && q.bend !== o.v) ? 'met' : null; }
    for (const o of w.makers) o.ins = w.belts.flatMap(b => (b.cross != null ? [b.v, b.cross] : [b.v]).filter(way => nextTo(w, b, way) === o).map(way => sideKey(b.x, b.y, way)));   // the belts that run into it
  }
  // the belt that comes onto this one going this way
  function feeder(w, o, way) { const q = nextTo(w, o, turned(way)); if (!q) return null; if (q.k === 'belt') return q.v === way || q.cross === way ? q : null; return (q.stubs || []).find(s => s.v === way && s.x === o.x - WAYS[way][0] && s.y === o.y - WAYS[way][1]) || null; }
  const hasRoom = (o, way) => { const q = lastOn(o, way); return !q || q.at >= BELT_GAP; };
  const lastOn = (o, way) => { const lane = sameLane(o, way); for (let i = o.on.length - 1; i >= 0; i--) if (lane(o.on[i])) return o.on[i]; return null; };
  // everything that moves, once a frame. store(bundle, storehouse) is told of each thing that arrives in one
  function runBelts(w, dt, store) {
    const step = w.beltStep = (w.beltStep || 0) + 1; let out = 0;
    for (const o of w.belts) for (let i = 0; i < o.on.length; i++) {
      const q = o.on[i]; out++; if (q.step === step) continue; q.step = step;
      const way = wayOut(o, q), want = q.at + BELT_SPEED * dt, lane = sameLane(o, q.d); let ahead = null; for (let k = i - 1; k >= 0 && !ahead; k--) if (lane(o.on[k])) ahead = o.on[k];
      if (ahead) { q.at = Math.max(q.at, Math.min(want, ahead.at - BELT_GAP, 0.99)); continue; }
      const next = nextTo(w, o, way), free = canTake(next, q, way, o.x, o.y);
      if (!free) {
        const last = next && next.k === 'belt' && leadsIn(next, way) ? lastOn(next, way) : null; q.at = Math.max(q.at, Math.min(want, last ? Math.min(0.99, 1 + last.at - BELT_GAP) : BELT_REST));   // it keeps its distance from the one on the next square
        if (q.at >= BELT_REST - 0.02 && next && next.k === 'build' && !(next.noUntil > w.t) && isStop(next) && !next.held?.[sideKey(o.x, o.y, way)]) { const why = whyNot(next, q); if (why) { next.no = { why, item: q.item, n: q.n, at: w.t, first: !q.told }; next.noUntil = w.t + 6; q.told = true; } }   // it will never do: the machine shows why, every few seconds
      } else if (want < 1) q.at = want;
      else { o.on.splice(i--, 1); handOn(next, q, way, want - 1, store, o.x, o.y); if (next.k === 'belt') next.on[next.on.length - 1].step = step; }
    }
    for (const o of w.makers) {
      const { makes, works, seconds = 1.3 } = kindOfBuild(o), give = (to, item, n) => o.give.push({ to, item, n });
      o.give = o.give.filter(g => { const stub = o.stubs[g.to]; if (out >= MOST_ON_BELTS || !hasRoom(stub, stub.v)) return true; handOn(stub, g, stub.v, 0); out++; o.made = true; return false; });
      o.full = o.give.length > 0; if (o.full) continue;                       // its belt is backed up: it stops
      if (!o.busy) {
        if (makes) { const needs = Object.keys(makes.inputs || {}); if (needs.every(it => o.got[it])) { o.busy = true; if (needs.length) { o.load = needs.map(it => [it, o.got[it]]); o.got = {}; } } }
        else if (works === 'combine') { const held = Object.keys(o.held); if (held.length && o.ins.every(key => o.held[key])) { o.busy = true; o.load = { item: o.held[held[0]][0], parts: held.map(key => o.held[key][1]) }; o.held = {}; } }
        else if (o.load) o.busy = true;
        if (o.busy && works) o.began = true;
      }
      if (!o.busy || (o.done += dt) < (makes ? makes.seconds : seconds)) continue;
      o.done = 0; o.busy = false;
      if (makes) give(0, makes.output, makes.amount || 1);
      else {
        const { item, parts } = o.load, n = parts.reduce((a, b) => a + b, 0);
        if (works === 'combine') give(0, item, n);
        else if (works === 'take') { if (n > 1) give(0, item, n - 1); give(1, item, 1); }
        else if (n === 1) { o.turn = o.turn ? 0 : 1; give(1 - o.turn, item, 1); } else { give(0, item, Math.ceil(n / 2)); give(1, item, Math.floor(n / 2)); }   // half each way; the bigger half first; a single one to each side in turn
      }
      o.load = null;
    }
  }
  // what's inside a building that makes things, if it's taken down
  const inside = o => { if (o.home) return o.home.phase === 'want' ? Object.entries(o.home.have).flatMap(([it, n]) => Array(n).fill(it)) : []; if (!o.stubs) return []; const list = (it, n) => Array(n).fill(it); return [...o.stubs.flatMap(s => s.on.flatMap(q => list(q.item, q.n))), ...Object.entries(o.got).flatMap(([it, n]) => list(it, n)), ...Object.values(o.held).flatMap(([it, n]) => list(it, n)), ...o.give.flatMap(g => list(g.item, g.n)),
    ...(!o.load ? [] : Array.isArray(o.load) ? o.load.flatMap(([it, n]) => list(it, n)) : o.load.parts.flatMap(n => list(o.load.item, n)))]; };

  /* ---------- the people ----------
     A house has home: { phase, since: when that began, want: how many of each thing they'd like, have: what has come, fed: how
     often they've eaten, nice: how many nice things the house has got }. Phases: 'none' (just built), 'walk' (a family
     arrives with its suitcases), 'want', 'eat', 'happy' (content for a while, then they'd like something again). Wanting is
     only an invitation: nothing happens if it waits. Unlike the bakery, a house adds up what comes.
     w.open: what's in the build menu, by id. w.fed: how many meals there have been. w.guest: a family waiting for a house. */
  const START = ['house', 'sawmill', 'quarry', 'farm'], MEALS = [1, 2, 3, 2, 3, 4], EAT = 5.5, WALK = 3.6, CONTENT = 14, NICE = 4, MOST_HOMES = 8;
  const standing = (w, id) => w.builds.filter(o => BUILDS[o.v].id === id).length, settled = w => w.homes.filter(o => !/none|walk/.test(o.home.phase)).length;
  // what comes into the menu next, a little at a time, and when
  const STEPS = [[['bakery', 'combiner'], w => standing(w, 'farm') && settled(w)], [['splitter', 'taker'], w => w.fed >= 1], [['storehouse', 'bench'], w => w.fed >= 2], [['orchard', 'pies'], w => w.fed >= 3], [['flowerbox', 'fence'], w => w.fed >= 4], [['firepit', 'well'], w => w.fed >= 5], [['scarecrow', 'tent'], w => w.fed >= 6]];
  const leftToEat = (o, item) => (o.home.want?.[item] || 0) - (o.home.have[item] || 0);
  function liveOn(w, dt) {
    for (const o of w.homes) {
      const h = o.home, since = w.t - h.since, go = phase => { h.phase = phase; h.since = w.t; h.news = true; };
      if (h.phase === 'none' && since > 1.2) { h.from = w.guest ? [w.guest.x, w.guest.y] : null; w.guest = null; go('walk'); }
      else if ((h.phase === 'walk' && since > WALK) || (h.phase === 'happy' && since > CONTENT)) { h.want = { loaf: MEALS[h.fed % MEALS.length] }; if (standing(w, 'pies') && h.fed >= 2 && h.fed % 2) h.want.pie = 1; h.have = {}; go('want'); }
      else if (h.phase === 'want' && Object.keys(h.want).every(it => leftToEat(o, it) <= 0)) go('eat');
      else if (h.phase === 'eat' && since > EAT) {
        h.fed++; h.nice = Math.min(NICE, h.nice + 1); h.want = null; h.have = {}; w.fed++; go('happy');
        if (!w.guest && w.homes.length < MOST_HOMES && w.homes.length <= w.fed) w.guest = { x: o.x + o.w + 1, y: o.y + o.h + 0.6, since: w.t, news: true };   // word gets round: another family would like a house
      }
    }
    for (const [ids, when] of STEPS) { const fresh = ids.filter(id => !w.open.includes(id)); if (fresh.length) { if (when(w)) { w.open.push(...fresh); w.fresh = [...new Set([...(w.fresh || []), ...fresh])]; w.opened = fresh; } break; } }   // one step at a time
  }
  // the next thing worth doing, for the little picture: { build: id } or { feed: a house }, or nothing
  function nextGoal(w) {
    const has = id => standing(w, id) + w.waiting.filter(b => BUILDS[b].id === id).length, want = (id, n = 1) => w.open.includes(id) && has(id) < n ? { build: id } : null;
    return (!w.homes.length && want('sawmill')) || want('house') || want('farm') || (w.open.includes('bakery') && (want('farm', 3) || want('combiner') || want('bakery'))) || (w.guest ? { build: 'house' } : null) || (w.fed >= 3 && (want('orchard', 2) || want('pies')))
      || (o => o ? { feed: o } : null)(w.homes.find(o => o.home.phase === 'want'));
  }

  // distance (in tiles) from every tile to the nearest mountain, for the troll and for running away
  function mountDist() {
    const d = new Float32Array(W * H).fill(1e9), q = [];
    for (let i = 0; i < W * H; i++) if (st.w.mount[i]) { d[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inWorld(nx, ny)) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } }
    return d;
  }

  /* A* on the walking grid (8 ways, no cutting corners). Places are in tiles (x, y, not whole numbers): goal(x, y)
     says when it's arrived and h(x, y) guesses the distance left, both asked about the middle of a step. Returns the
     places to walk through, smoothed into straight runs where nothing's in the way (null if it can't get there). */
  function findPath(sx, sy, goal, h, maxIter = 9000) {
    const fx0 = clamp(Math.floor(sx * F), 0, FW - 1), fy0 = clamp(Math.floor(sy * F), 0, FH - 1), start = fy0 * FW + fx0;
    const at = n => [((n % FW) + 0.5) / F, (((n / FW) | 0) + 0.5) / F];
    const g = new Map([[start, 0]]), from = new Map(), open = [[h(...at(start)), start]], closed = new Set();
    const push = n => { open.push(n); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    let it = 0;
    while (open.length && it++ < maxIter) {
      const [, cur] = pop(); if (closed.has(cur)) continue; closed.add(cur);
      const cx = cur % FW, cy = (cur / FW) | 0, [wx, wy] = at(cur);
      if (goal(wx, wy)) {
        if (cur === start) return [[wx, wy]];   // there already: just step to the middle of where he is
        const cells = []; let n = cur; while (n !== start) { cells.push(at(n)); n = from.get(n); }
        return smooth(sx, sy, cells.reverse());
      }
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy;
        if (fblocked(nx, ny)) continue;
        if (dx && dy && (fblocked(cx + dx, cy) || fblocked(cx, cy + dy))) continue;
        const ni = ny * FW + nx, ng = g.get(cur) + (dx && dy ? 1.414 : 1) / F;
        if (ng < (g.get(ni) ?? 1e9)) { g.set(ni, ng); from.set(ni, cur); push([ng + h(...at(ni)), ni]); }
      }
    }
    return null;
  }
  // nothing solid on the straight line from a to b
  function clearLine(ax, ay, bx, by) {
    const n = Math.ceil(dist(ax, ay, bx, by) * F * 2);
    for (let i = 1; i < n; i++) { const t = i / n; if (blockedAt(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
    return true;
  }
  // skip the zigzag: walk straight to the furthest place along the path that can be seen
  function smooth(sx, sy, pts) {
    const out = []; let ax = sx, ay = sy, i = 0;
    while (i < pts.length) {
      let j = Math.min(pts.length - 1, i + 40);
      while (j > i && !clearLine(ax, ay, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); [ax, ay] = pts[j]; i = j + 1;
    }
    return out;
  }
  const octile = (ax, ay, bx, by) => { const dx = Math.abs(ax - bx), dy = Math.abs(ay - by); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  // a path from (sx, sy) to the step that (x, y) is in
  const pathTo = (sx, sy, x, y) => { const tfx = Math.floor(x * F), tfy = Math.floor(y * F); return findPath(sx, sy, (a, b) => Math.floor(a * F) === tfx && Math.floor(b * F) === tfy, (a, b) => octile(a, b, x, y)); };
  // a path to stand next to tile (tx, ty), close enough to work on it, but not on the tile itself
  const pathNextTo = (sx, sy, tx, ty) => findPath(sx, sy, (a, b) => dist(a, b, tx + 0.5, ty + 0.5) <= 1.3 && !(Math.floor(a) === tx && Math.floor(b) === ty), (a, b) => Math.max(0, octile(a, b, tx + 0.5, ty + 0.5) - 1.3));
  // the same for a building's rectangle
  const inRect = (x, y, r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  const gapTo = (x, y, r) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
  const pathBeside = (sx, sy, r) => findPath(sx, sy, (a, b) => gapTo(a, b, r) <= 0.6 && !inRect(a, b, r), (a, b) => Math.max(0, gapTo(a, b, r) - 0.6));
  const beside = (p, r) => !inRect(p.x, p.y, r) && gapTo(p.x, p.y, r) < 0.8;
  // a path to within reach of a place
  const pathNear = (sx, sy, x, y, reach, maxIter) => findPath(sx, sy, (a, b) => dist(a, b, x, y) <= reach, (a, b) => Math.max(0, octile(a, b, x, y) - reach), maxIter);

  function say(key, now_ = false) {   // now_: say it even if something was said a moment ago
    if (!st || !st.o.narrate || !st.o.say) return;
    const now = performance.now(); if (!now_ && now - st.lastSay < 1800) return;
    st.lastSay = now; try { st.o.say(LINES[key]); } catch (e) {}
  }

  /* ---------- setting up ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('lw-css')) { const s = document.createElement('style'); s.id = 'lw-css'; s.textContent = CSS; document.head.appendChild(s); }
    soundsOn = o.sounds !== false;
    const { w, drops } = load(); lookOver(w);
    const root = o.root; root.innerHTML = '';
    const box = document.createElement('div'); box.className = 'lw'; root.appendChild(box);
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const bag = document.createElement('div'); bag.className = 'bag'; box.appendChild(bag);
    st = { o, w, drops, root, box, cv, c: cv.getContext('2d'), bag, slots: {}, icons: {}, paused: false, raf: 0, last: 0,
      p: { x: w.player.x, y: w.player.y, face: 'down', walkT: 0, moving: false, swing: 0, spin: 0, tool: 'hand', flinch: 0, scared: 0, path: null, task: null, workT: 0, atkT: 0, hits: 0 },
      cam: { x: 0, y: 0 }, shake: 0, parts: [], fx: [], wolves: [], troll: null, wolfNext: w.t + rnd(25, 45), trollReady: w.t + 20, edgeT: 0, trollDue: rnd(6, 12),
      timers: { grass: 0, flower: 0, rock: 0, tree: 0 }, held: null, lastSay: 0, saveT: 0, nextId: 1, md: null, view: null, smashing: false,
      fingers: new Set(), line: null, menuGroup: 0, plan: null, table: null, tints: {}, camBack: false };
    if (blockedAt(st.p.x, st.p.y)) { st.p.x = W / 2 + 0.5; st.p.y = H / 2 + 0.5; }
    st.md = mountDist();
    // just built, waiting to be put down: always one place, up to three when there are more kinds
    st.made = [0, 1, 2].map(() => { const sl = document.createElement('div'); sl.className = 'slot madeSlot'; sl.title = 'Just built'; sl.innerHTML = '<img alt="Just built"><b></b>'; bag.appendChild(sl); return sl; });
    bag.insertAdjacentHTML('beforeend', '<div class="gap"></div>');
    const bb = document.createElement('div'); bb.className = 'slot bld'; bb.title = 'Build'; bb.innerHTML = `<img alt="Build" src="${toolIcon('build')}">`; bag.appendChild(bb); st.bldBtn = bb;
    const sb = document.createElement('div'); sb.className = 'slot smash'; sb.title = 'Smash a building'; sb.innerHTML = `<img alt="Smash" src="${toolIcon('smash')}">`; bag.appendChild(sb); st.smashBtn = sb;
    const menu = document.createElement('div'); menu.className = 'bmenu'; box.appendChild(menu); st.menu = menu;
    menu.innerHTML = `<div class="groupTabs">${GROUPS.map((g, i) => `<div class="groupTab" data-g="${i}" title="${g.name}"><img src="${buildIcon(BUILDS.findIndex(b => b.id === g.icon))}" alt="${g.name}"></div>`).join('')}</div>` + GROUPS.flatMap((g, at) => g.has.map(i => `<div class="bcard" data-b="${i}" data-in="${at}"><img class="pic" src="${buildIcon(i)}" alt=""><div>${BUILDS[i].name}</div>${
      Object.entries(BUILDS[i].cost).map(([it, n]) => `<div class="cost" data-it="${it}">${`<img src="${icon(it)}" alt="">`.repeat(n)}</div>`).join('')}</div>`)).join(''); showGroup(0);
    const goal = document.createElement('div'); goal.className = 'goalPic'; goal.innerHTML = '<canvas width="168" height="168"></canvas>'; box.appendChild(goal); st.goalEl = goal; goal.addEventListener('pointerdown', onGoalDown);
    st.yes = planButton('planYes', drawTick, planBuild); st.back = planButton('planBack', drawIntoBag, planBack);
    menu.addEventListener('pointerdown', onMenuDown);
    for (const [item, name] of ITEMS) {
      const sl = document.createElement('div'); sl.className = 'slot'; sl.dataset.item = item; sl.title = name;
      const img = document.createElement('img'); img.alt = name; img.src = icon(item); sl.appendChild(img);
      const b = document.createElement('b'); sl.appendChild(b); bag.appendChild(sl); st.slots[item] = sl;
    }
    showInv();
    showMade(); resize(); st.cam.x = st.p.x * st.ts - st.vw / 2; st.cam.y = st.p.y * st.ts - st.vh / 2; clampCam();
    st.onResize = () => { resize(); clampCam(); if (st.table) layTable(); render(); }; addEventListener('resize', st.onResize);
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    bag.addEventListener('pointerdown', onBagDown);
    st.last = performance.now(); st.raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!st) return;
    save(); cancelAnimationFrame(st.raf); removeEventListener('resize', st.onResize);
    letGo();
    st.root.innerHTML = ''; st = null;
  }
  function pause() { if (!st || st.paused) return; st.paused = true; st.held = null; letGo(); cancelAnimationFrame(st.raf); save(); render(); if (st.table) paintTable(); }
  function resume() { if (!st || !st.paused) return; st.paused = false; st.last = performance.now(); st.raf = requestAnimationFrame(loop); }
  function reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  function resize() {
    const r = st.box.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1);
    st.vw = Math.max(200, r.width); st.vh = Math.max(200, r.height); st.dpr = dpr;
    st.cv.width = Math.round(st.vw * dpr); st.cv.height = Math.round(st.vh * dpr);
    const ts = Math.round(clamp(Math.min(st.vh / 11.5, st.vw / 17), 34, 76));
    if (ts !== st.ts) { st.ts = ts; st.tints = {}; makeTiles(); }
  }
  function makeTiles() {
    const s = st.ts, mk = (fn, v) => { const t = document.createElement('canvas'); t.width = t.height = Math.ceil(s * st.dpr); const c = t.getContext('2d'); c.scale(st.dpr, st.dpr); fn(c, s, v); return t; };
    st.grassT = [0, 1, 2, 3].map(v => mk(grassTile, v)); st.rockT = [0, 1, 2, 3].map(v => mk(rockTile, v));
  }
  function icon(item) {
    if (st && st.icons[item]) return st.icons[item];
    const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d'); drawItem(c, item, 48, 48, 80);
    const u = t.toDataURL(); if (st) st.icons[item] = u; return u;
  }
  const have = item => st.w.inv[item] - (st.pending && st.pending[item] || 0);
  const enough = b => Object.entries(b.cost).every(([it, n]) => have(it) >= n);
  function showInv(bumpItem) {
    for (const [item] of ITEMS) {
      const n = have(item), sl = st.slots[item];
      if (n > 0) st.w.met[item] = 1; sl.classList.toggle('gone', !!SHOWN_LATER[item] && !st.w.met[item]); sl.classList.toggle('zero', n <= 0); sl.querySelector('b').textContent = n > 0 ? n : '';
    }
    if (st.menu) st.menu.querySelectorAll('.bcard').forEach(cd => { const id = BUILDS[+cd.dataset.b].id; cd.classList.toggle('shut', !st.w.open.includes(id)); cd.classList.toggle('fresh', st.w.fresh.includes(id));   // one little picture for each piece: in colour if it's in the bag
      cd.classList.toggle('can', enough(BUILDS[+cd.dataset.b]));
      cd.querySelectorAll('.cost').forEach(row => [...row.children].forEach((img, n) => img.classList.toggle('short', have(row.dataset.it) <= n)));
    });
    if (st.table) st.table.dirty = true;
    if (bumpItem) { const sl = st.slots[bumpItem]; sl.classList.add('bump'); setTimeout(() => sl.classList.remove('bump'), 160); }
  }
  function clampCam() {
    const mw = W * st.ts - st.vw, mh = H * st.ts - st.vh;
    st.cam.x = mw < 0 ? mw / 2 : clamp(st.cam.x, 0, mw); st.cam.y = mh < 0 ? mh / 2 : clamp(st.cam.y, 0, mh);
  }
  // the screen only moves when he walks out of the middle third. Not while something's being put down; after that it eases back to him
  function follow() {
    if (st.plan || st.line) { st.camBack = true; return; }
    const px = st.p.x * st.ts - st.cam.x, py = st.p.y * st.ts - st.cam.y, x1 = st.vw / 3, x2 = st.vw * 2 / 3, y1 = st.vh / 3, y2 = st.vh * 2 / 3;
    let dx = px < x1 ? px - x1 : px > x2 ? px - x2 : 0, dy = py < y1 ? py - y1 : py > y2 ? py - y2 : 0;
    if (st.camBack) { const far = Math.hypot(dx, dy); if (far < 4) st.camBack = false; else { const k = Math.min(1, Math.max(0.1, 5 / far)); dx *= k; dy *= k; } }
    st.cam.x += dx; st.cam.y += dy; clampCam();
  }
  const inView = (x, y) => { const px = x * st.ts - st.cam.x, py = y * st.ts - st.cam.y; return px > 0 && py > 0 && px < st.vw && py < st.vh; };

  // follow one finger until it lifts: move(event), then up(event). up(null) means it was taken away (a pause, or the game stopped)
  function track(id, move, up) {
    const end = ev => { removeEventListener('pointermove', onMv); removeEventListener('pointerup', onEnd); removeEventListener('pointercancel', onEnd); if (st) st.fingers.delete(let_go); up(ev); };
    const onMv = ev => { if (ev.pointerId === id && st) move(ev); }, onEnd = ev => { if (ev.pointerId === id) end(st && ev.type === 'pointerup' ? ev : null); }, let_go = () => end(null);
    addEventListener('pointermove', onMv); addEventListener('pointerup', onEnd); addEventListener('pointercancel', onEnd); st.fingers.add(let_go);
  }
  const letGo = () => { for (const end of [...st.fingers]) end(); if (st.plan) st.plan.drag = null; if (st.table) st.table.drag = null; if (st.line) endLine(); };
  const overBag = (x, y) => { const r = st.bag.getBoundingClientRect(); return y > r.top - 6 && x > r.left && x < r.right; };

  /* ---------- the bag: items fly in, and can be dragged out ---------- */
  function fly(item, wx, wy, delay = 0) {
    if (!st.w.met[item]) { st.w.met[item] = 1; st.slots[item].classList.remove('gone'); }
    st.pending = st.pending || {}; st.w.inv[item]++; st.pending[item] = (st.pending[item] || 0) + 1;
    const el = document.createElement('img'); el.className = 'fly'; el.src = icon(item); st.box.appendChild(el);
    const br = st.box.getBoundingClientRect(), sr = st.slots[item].getBoundingClientRect();
    const x0 = wx * st.ts - st.cam.x - 23, y0 = wy * st.ts - st.cam.y - 23, x1 = sr.left - br.left + sr.width / 2 - 23, y1 = sr.top - br.top + sr.height / 2 - 23;
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 120;
    const mine = st, done = () => { el.remove(); if (st !== mine) return; st.pending[item]--; showInv(item); SFX.pop(2); };
    el.style.transform = `translate(${x0}px,${y0}px)`;
    let a; try { a = el.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)` }, { transform: `translate(${x0}px,${y0 - 40}px) scale(1.3)`, offset: 0.25 },
      { transform: `translate(${mx}px,${my}px) scale(1.1)`, offset: 0.6 }, { transform: `translate(${x1}px,${y1}px) scale(.8)` }], { duration: 750, delay, easing: 'ease-in-out', fill: 'both' }); } catch (e) {}
    if (a) a.onfinish = done; else setTimeout(done, 750 + delay);
  }
  // into the bag: flying there if it can be seen, otherwise quietly
  function gain(item, x, y, delay) { if (inView(x, y)) fly(item, x, y, delay); else { st.w.inv[item]++; showInv(); } }
  // the build button (a little house with a hammer) and the smash button (a sledgehammer, with a crack of stars)
  function toolIcon(kind) {
    const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d');
    if (kind === 'build') {
      drawBuild(c, 40, 88, 36, { v: BUILDS.findIndex(b => b.id === 'house') }, 0.6);
      c.save(); c.translate(80, 94); c.rotate(0.45); TOOLS.hammer(c, 72); c.restore();
    } else {
      for (const [x, y, r] of [[12, 22, 8], [30, 10, 6], [10, 42, 5]]) star(c, x, y, r, '#ffd23a');
      c.save(); c.translate(66, 88); c.rotate(-0.75); TOOLS.sledge(c, 84); c.restore();
    }
    return t.toDataURL();
  }
  const buildIcons = {};
  function buildIcon(i) {
    if (buildIcons[i]) return buildIcons[i];
    const t = document.createElement('canvas'), [w, h] = BUILDS[i].size; t.width = t.height = 208; const c = t.getContext('2d'), s = Math.min(196 / w, 186 / h, 150);
    drawBuild(c, 104, 104 + h * s / 2, s, { v: i }, 0.3); return (buildIcons[i] = t.toDataURL());
  }
  const menuOpen = on => { st.menu.classList.toggle('on', on); st.bldBtn.classList.toggle('on', on); if (on) { showInv(); showGroups(); smashMode(false); st.bldBtn.classList.remove('fresh'); } };
  // a group with nothing in it yet isn't shown
  const showGroups = () => st.menu.querySelectorAll('.groupTab').forEach((el, i) => { const ids = GROUPS[i].has.map(b => BUILDS[b].id); el.classList.toggle('shut', !ids.some(id => st.w.open.includes(id))); el.classList.toggle('fresh', ids.some(id => st.w.fresh.includes(id))); });
  function showGroup(at) { st.menuGroup = at; st.menu.querySelectorAll('.groupTab').forEach((el, i) => el.classList.toggle('on', i === at)); st.menu.querySelectorAll('.bcard').forEach(el => el.classList.toggle('off', +el.dataset.in !== at)); }
  // smash mode: the buildings wobble, and tapping one takes it down; tapping anything else goes back to normal
  const smashMode = on => { st.smashing = on; st.smashBtn.classList.toggle('on', on); if (on) { st.menu.classList.remove('on'); st.bldBtn.classList.remove('on'); } };
  // choosing a building opens the table, even when there isn't enough for it yet: then it shows what's still missing
  function onMenuDown(e) {
    if (!st || st.paused) return;
    const tab = e.target.closest('.groupTab'); if (tab) { e.preventDefault(); showGroup(+tab.dataset.g); SFX.pick(); return; }
    const cd = e.target.closest('.bcard'); if (!cd) return;
    e.preventDefault(); e.stopPropagation(); cd.classList.add('down');
    track(e.pointerId, () => {}, ev => { cd.classList.remove('down'); const r = cd.getBoundingClientRect(); if (ev && !st.paused && ev.clientX > r.left - 20 && ev.clientX < r.right + 20 && ev.clientY > r.top - 20 && ev.clientY < r.bottom + 20) { const id = BUILDS[+cd.dataset.b].id; st.w.fresh = st.w.fresh.filter(x => x !== id); menuOpen(false); openTable(+cd.dataset.b); } });
  }

  /* ---------- just built, and putting it down ---------- */
  // the waiting buildings, by kind, newest first. The one he's putting down or hammering up isn't in the bag meanwhile
  function waitingKinds() {
    const out = st.plan ? st.plan.b : st.p.task && st.p.task.kind === 'build' ? st.p.task.b : null, left = [...st.w.waiting], at = left.lastIndexOf(out); if (at >= 0) left.splice(at, 1);
    return [...new Set(left.reverse())].map(b => ({ b, n: left.filter(x => x === b).length }));
  }
  function showMade() {
    const kinds = waitingKinds(), sig = JSON.stringify(kinds); if (sig === st.madeSig || st.fingers.size) return; st.madeSig = sig;   // not while a finger's down: it may be on one of these
    st.made.forEach((sl, i) => {
      const k = kinds[i]; sl.classList.toggle('full', !!k); sl.classList.toggle('gone', !k && i > 0);
      sl.querySelector('img').src = buildIcon(k ? k.b : BUILDS.findIndex(b => b.id === 'house')); sl.querySelector('b').textContent = k && k.n > 1 ? k.n : '';
    });
  }
  // a tap brings its blueprint out near him, a drag brings it out under the finger
  function onMadeDown(e, i) {
    const kind = waitingKinds()[i];
    if (!kind) { if (st.plan) planBack(); SFX.pick(); return; }   // its blueprint is out: back in
    const x0 = e.clientX, y0 = e.clientY; let out = false; SFX.pick();
    track(e.pointerId, ev => {
      if (!out && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 14) { out = true; openPlan(kind.b); st.plan.drag = { dx: 0, dy: 0.3 }; }
      if (out && st.plan && st.plan.drag) planTo(ev);
    }, ev => { if (!out) { if (ev && !st.paused) openPlan(kind.b); } else if (ev) planDrop(ev); });
  }
  // ground a building or a belt can go on. Grass and flowers don't mind: they go into the bag
  const soft = o => !o || o.k === 'grass' || o.k === 'flower';
  // the squares of a rectangle that something's in the way of: { x, y, line: what the voice says, o: the thing }
  const WAY_LINES = { tree: 'wayTree', sapling: 'waySapling', stump: 'wayStump', rock: 'wayRock', belt: 'wayBelt', build: 'wayBuild' };
  const inTheWay = r => squares(r).filter(([x, y]) => isMount(x, y) || !soft(cellAt(st.w, x, y))).map(([x, y]) => { const o = isMount(x, y) ? null : cellAt(st.w, x, y); return { x, y, o, line: o ? WAY_LINES[o.k] : 'wayMount' }; });
  function sayWay() { const q = st.plan, all = q && inTheWay(q); if (all && all.length) say(all.find(a => a.o)?.line || all[0].line, true); }
  // the blueprint comes out on free ground near him, with room for its belt if it makes something
  function openPlan(b, at) {
    menuOpen(false); smashMode(false); st.held = null; const p = st.p, [w, h] = footOf(b), px = Math.floor(p.x), py = Math.floor(p.y);
    if (!at) {
      const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.face] || [0, 1], cx = p.x + f[0] * (1.5 + w / 2), cy = p.y + f[1] * (1.5 + h / 2); let least = 1e9;
      for (let y = py - 9; y <= py + 9; y++) for (let x = px - 9; x <= px + 9; x++) {
        const r = { x, y, w, h }; if (gapTo(p.x, p.y, r) < 0.6 || inTheWay(r).length) continue; const far = dist(x + w / 2, y + h / 2, cx, cy) + (BUILDS[b].makes && !openGround(st.w, x + w, y + h - 1) ? 2 : 0); if (far < least) { least = far; at = r; }
      }
      at = at || { x: clamp(px + 1, 0, W - w), y: clamp(py, 0, H - h) };
    }
    st.plan = { b, x: at.x, y: at.y, w, h, drag: null, no: 0 };
  }
  function planBack() { if (!st.plan) return; st.plan = null; SFX.pick(); }
  function planDown(e) {
    const q = st.plan, [wx, wy] = toWorld(e), on = wx > q.x - 0.5 && wx < q.x + q.w + 0.5 && wy > q.y - 0.8 && wy < q.y + q.h + 0.4, mx = q.x + q.w / 2, my = q.y + q.h / 2;
    if (q.drag && !on) return;   // a second finger resting on the screen
    q.drag = on ? { dx: mx - wx, dy: my - wy } : { dx: 0, dy: 0 }; const mine = q.drag; planTo(e);   // touched somewhere else: it comes to the finger
    track(e.pointerId, ev => { if (st.plan === q && q.drag === mine) planTo(ev); }, ev => { if (ev && st.plan === q && q.drag === mine) planDrop(ev); });
  }
  function planTo(ev) { const q = st.plan, [, , sx, sy] = toWorld(ev); Object.assign(q.drag, { sx, sy, over: overBag(ev.clientX, ev.clientY) }); planSnap(); }
  function planSnap() {
    const q = st.plan, x = clamp(Math.round((q.drag.sx + st.cam.x) / st.ts + q.drag.dx - q.w / 2), 0, W - q.w), y = clamp(Math.round((q.drag.sy + st.cam.y) / st.ts + q.drag.dy - q.h / 2), 0, H - q.h);
    if (x !== q.x || y !== q.y) { q.x = x; q.y = y; if (!q.drag.over) blip(inTheWay(q).length ? 300 : 620, 0.04, 'sine', 0.08); }
  }
  function planDrop(ev) { const q = st.plan; if (!q || !q.drag) return; planTo(ev); const over = q.drag.over; q.drag = null; if (over) planBack(); else sayWay(); }
  function planBuild() {
    const q = st.plan, p = st.p; if (!q) return;
    if (inTheWay(q).length) { q.no = 0.5; SFX.boing(); sayWay(); return; }
    p.task = { kind: 'build', b: q.b, rect: { x: q.x, y: q.y, w: q.w, h: q.h }, x: q.x + q.w / 2, y: q.y + q.h - 0.5, hits: 0 }; p.path = null; p.repath = 0; st.plan = null; say('build');
  }
  // the building goes up: out of the waiting ones and into the world, in one go
  function putUp(b, r) {
    const w = st.w, at = w.waiting.lastIndexOf(b); if (at < 0) return; if (inTheWay(r).length) { openPlan(b, r); return; } w.waiting.splice(at, 1);
    const was = squares(r).map(([x, y]) => w.cells[y * W + x]).filter(Boolean); standOn(w, { k: 'build', ...r, v: b, born: w.t }); lookOver(w);
    for (const o of was) gain(o.k === 'grass' ? 'fiber' : 'flower', o.x + 0.5, o.y + 0.4);
    for (let k = st.drops.length - 1; k >= 0; k--) { const d = st.drops[k]; if (inRect(d.x, d.y, r)) { st.drops.splice(k, 1); gain(d.item, d.x, d.y); } }   // nothing's left underneath
    if (inRect(st.p.x, st.p.y, r)) { const out = stepOut(r); if (out) { st.p.x = out[0]; st.p.y = out[1]; } }
    SFX.pop(1); SFX.pop(3); st.shake = 0.1; say(BUILDS[b].line); burst(r.x + r.w / 2, r.y + r.h / 2, 24, ['#fff6c8', '#ffe27a', '#c9a06a'], 3.5, 'spark'); save();
  }
  // the nearest free place beside a rectangle, for somebody standing in it
  function stepOut(r) { let best = null, least = 1e9; for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) if (!inRect(x, y, r) && !blockedAt(x + 0.5, y + 0.5)) { const d = dist(x + 0.5, y + 0.5, st.p.x, st.p.y); if (d < least) { least = d; best = [x + 0.5, y + 0.5]; } } return best; }
  // a finger dragging something near the edge of the screen moves the view along
  function edgeScroll(dt) {
    const f = st.line ? st.line.moved && st.line : st.plan && st.plan.drag; if (!f || f.sx == null || f.over) return;
    const zone = 70, bagTop = st.vh - 92, push = v => clamp(v / zone, 0, 1) * 10 * st.ts * dt;
    const dx = push(f.sx - st.vw + zone) - push(zone - f.sx), dy = push(f.sy - bagTop + zone) - push(zone - f.sy); if (!dx && !dy) return;
    st.cam.x += dx; st.cam.y += dy; clampCam(); if (st.line) lineHere(); else planSnap();
  }
  // a building all in one colour, like a drawing of it. Made once for each size and colour
  function tinted(b, s, colour, strength) {
    const key = [b, s, colour].join(); if (st.tints[key]) return st.tints[key];
    const [pw, ph] = BUILDS[b].size, w = s * (pw + 0.5), h = s * (ph + 0.9), t = document.createElement('canvas'); t.width = Math.ceil(w * st.dpr); t.height = Math.ceil(h * st.dpr); const c = t.getContext('2d'); c.scale(st.dpr, st.dpr);
    drawBuild(c, w / 2, h - s * 0.3, s, { v: b }, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = strength; c.fillStyle = colour; c.fillRect(0, 0, w, h);
    return (st.tints[key] = { t, w, h, draw(to, cx, by) { to.drawImage(t, cx - w / 2, by - h + s * 0.3, w, h); } });   // cx, by: the middle of its front edge
  }
  function drawPlan(c, s, now) {
    const q = st.plan; if (q.drag && q.drag.over) return;
    const bad = new Set(inTheWay(q).map(a => a.y * W + a.x)), cx = (q.x + q.w / 2) * s, by = (q.y + q.h - 0.1) * s;
    gridLines(c, s, q, 5);
    if (q.no > 0) q.no = Math.max(0, q.no - 1 / 60);
    c.save(); c.translate(Math.sin(q.no * 40) * s * 0.12, q.drag ? -s * 0.12 : Math.sin(now * 3) * s * 0.03); c.globalAlpha = 0.88; tinted(q.b, s, bad.size ? '#ffc9bf' : '#e6ffe9', 0.3).draw(c, cx, by); c.restore();
    for (const [x, y] of squares(q)) {   // over the picture, so a red square can't be missed
      const red = bad.has(y * W + x); c.globalAlpha = 1; c.fillStyle = red ? 'rgba(235,50,35,.55)' : 'rgba(70,235,90,.2)'; c.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); c.strokeStyle = red ? '#ffdcd6' : '#eaffea'; c.lineWidth = Math.max(2, s * 0.045); c.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
    }
  }
  // faint lines between the tiles around one, fading out with distance
  function gridLines(c, s, r, far) {
    c.lineWidth = 1.5;
    for (let y = r.y - far; y < r.y + r.h + far; y++) for (let x = r.x - far; x < r.x + r.w + far; x++) { const d = gapTo(x + 0.5, y + 0.5, r); if (d > far) continue; c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - d / (far + 0.5))})`; c.strokeRect(x * s, y * s, s, s); }
  }
  function planButton(name, draw, press) {
    const el = document.createElement('div'); el.className = 'planBtn ' + name; const t = document.createElement('canvas'); t.width = t.height = 96; draw(t.getContext('2d')); el.appendChild(t); st.box.appendChild(el);
    el.addEventListener('pointerdown', e => { if (!st || st.paused) return; e.preventDefault(); el.style.scale = 0.9;
      track(e.pointerId, () => {}, ev => { el.style.scale = ''; const r = el.getBoundingClientRect(); if (ev && !st.paused && dist(ev.clientX, ev.clientY, r.left + r.width / 2, r.top + r.height / 2) < r.width) press(); }); });
    return el;
  }
  function drawTick(c) { c.strokeStyle = '#fff'; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(14, 52); c.lineTo(38, 76); c.lineTo(83, 20); c.stroke(); }
  function drawIntoBag(c) {   // an arrow down into a box
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(12, 56); c.lineTo(12, 86); c.lineTo(84, 86); c.lineTo(84, 56); c.stroke();
    c.beginPath(); c.moveTo(48, 10); c.lineTo(48, 62); c.moveTo(28, 44); c.lineTo(48, 64); c.lineTo(68, 44); c.stroke();
  }
  // under the blueprint, or above it when there's no room; out of the way while it's being dragged
  function placePlanButtons() {
    const q = st.plan, on = !!q && !q.drag; st.yes.classList.toggle('on', on); st.back.classList.toggle('on', on); if (!on) return;
    const s = st.ts, cx = clamp((q.x + q.w / 2) * s - st.cam.x, 70, st.vw - 120), low = (q.y + q.h) * s - st.cam.y + 14, y = clamp(low + 78 > st.vh - 96 ? (q.y - 0.5) * s - st.cam.y - 86 : low, 8, st.vh - 180);
    st.yes.classList.toggle('no', !!inTheWay(q).length); st.yes.style.transform = `translate(${Math.round(cx - 39)}px,${Math.round(y)}px)`; st.back.style.transform = `translate(${Math.round(cx + 52)}px,${Math.round(y + 9)}px)`;
  }

  /* ---------- the building table ----------
     st.table: b the building, in: how many of each are in, cells: the bundles on the shelf, places: the places on the
     blueprint (full once a piece has landed in it), moving: pieces on their way, done: every place is filled and paid for.
     The bag isn't touched until the last piece is in. */
  function openTable(b) {
    planBack(); smashMode(false); st.held = null;
    const cv = document.createElement('canvas'); cv.className = 'buildTable'; st.box.appendChild(cv);
    st.table = { b, cv, c: cv.getContext('2d'), in: Object.fromEntries(Object.keys(BUILDS[b].cost).map(it => [it, 0])), cells: [], places: [], moving: [], drag: null, t: 0, quiet: 0, dirty: true, done: 0, hop: null, sayLine: 0 };
    cv.addEventListener('pointerdown', onTableDown); layTable(); say(BUILDS[b].line, true); paintTable();
  }
  function closeTable() { if (!st.table) return; const done = st.table.done; if (st.table.drag) st.table.drag = null; st.table.cv.remove(); const b = st.table.b; st.table = null; st.last = performance.now(); showInv(); if (done) openPlan(b); showMade(); render(); }
  const tableLeft = item => have(item) - st.table.in[item];                     // still in the bag
  const tableEmpty = item => BUILDS[st.table.b].cost[item] - st.table.in[item];  // places still empty

  // where everything goes, for this screen
  function layTable() {
    const T = st.table, b = BUILDS[T.b], w = st.vw, h = st.vh, full = new Set(T.places.filter(p => p.full).map(p => p.item + p.i));
    T.cv.width = Math.round(w * st.dpr); T.cv.height = Math.round(h * st.dpr); T.w = w; T.h = h; T.sprites = {};
    const top = h < 560 ? 14 : 96, shelf = T.shelf = h - clamp(h * 0.235, 116, 186);   // top: clear of the home and pause buttons
    const s = T.s = Math.min((shelf - top - 30) / b.size[1], (w - 280) / b.size[0], 620), bw = b.size[0] * s, bh = b.size[1] * s; T.ground = shelf - 26; T.box = { x: w / 2 - bw / 2, y: T.ground - bh, w: bw, h: bh };
    const items = Object.keys(b.cost), widest = Math.max(...items.map(it => new Set(b.spots[it].map(p => p[0])).size)); T.piece = clamp(bw / widest * 0.92, 44, 130);
    T.places = items.flatMap(item => b.spots[item].map(([x, y], i) => ({ item, i, x: T.box.x + x * bw, y: T.box.y + y * bh, full: full.has(item + i) || (!T.moving.some(m => m.place === item + i) && i < T.in[item]), glow: 1 })));
    T.places.forEach(p => { p.cell = nearestTo(p, T.places, [T.box.x - s * 0.5, T.box.y - s * 0.6, T.box.x + bw + s * 0.5, T.ground + s * 0.3]); });
    T.groups = items.map(item => { const ps = T.places.filter(p => p.item === item), a = T.piece * 0.5, v = T.piece * (item === 'log' ? 0.3 : 0.45);
      const x = Math.min(...ps.map(p => p.x)) - a, y = Math.min(...ps.map(p => p.y)) - v; return { item, x, y, w: Math.max(...ps.map(p => p.x)) + a - x, h: Math.max(...ps.map(p => p.y)) + v - y }; });
    // the shelf: bundles of one to four of each thing it needs
    const gap = 26, cw = Math.min(118, (w - 40 - gap * (items.length - 1)) / (items.length * BUNDLE)), all = items.length * BUNDLE * cw + gap * (items.length - 1); let x = (w - all) / 2; T.cells = [];
    T.panels = items.map(item => { const panel = { item, x: x - 8, y: shelf + 10, w: cw * BUNDLE + 16, h: h - shelf - 20 }; for (let n = 1; n <= BUNDLE; n++) { T.cells.push({ item, n, x: x + cw / 2, y: shelf + 10 + (h - shelf - 20) / 2, w: cw, h: h - shelf - 20, back: null }); x += cw; } x += gap; return panel; });
    T.close = { x: w - 76, y: top + 46, r: 36 };
    // the building in colour, and the same as a pale blue drawing
    const pic = pale => { const t = document.createElement('canvas'); t.width = T.cv.width; t.height = T.cv.height; const c = t.getContext('2d'); c.scale(st.dpr, st.dpr); c.beginPath(); c.rect(14, 12, w - 28, shelf - 22); c.clip(); drawBuild(c, w / 2, T.ground, s, { v: T.b }, 0.4);
      if (pale) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.8; c.fillStyle = '#a9cdea'; c.fillRect(0, 0, w, h); } return t; };
    T.colour = pic(false); T.pale = pic(true); T.back = tableBack(T); T.dirty = true;
  }
  // the part of a box that's nearer to one place than to any other: that part of the building appears with its piece
  function nearestTo(p, all, [x0, y0, x1, y1]) {
    let shape = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const q of all) {
      if (q === p) continue; const nx = q.x - p.x, ny = q.y - p.y, mid = (q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y) / 2, side = ([x, y]) => x * nx + y * ny - mid, next = [];
      shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length], sa = side(a), sb = side(b); if (sa <= 0) next.push(a); if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) { const k = sa / (sa - sb); next.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }); shape = next;
    }
    return shape;
  }
  const rounded = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  // what doesn't change: the blueprint paper and the wooden shelf
  function tableBack(T) {
    const t = document.createElement('canvas'), { w, h, shelf } = T, r = rng(5); t.width = T.cv.width; t.height = T.cv.height; const c = t.getContext('2d'); c.scale(st.dpr, st.dpr);
    c.fillStyle = '#9a6a3a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 46) { c.fillStyle = y / 46 % 2 ? '#a07040' : '#94643a'; c.fillRect(0, y, w, 44); c.strokeStyle = 'rgba(70,40,15,.25)'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const x = r() * w, l = 40 + r() * 160; c.beginPath(); c.moveTo(x, y + 8 + r() * 28); c.lineTo(x + l, y + 8 + r() * 28); c.stroke(); } }
    c.fillStyle = 'rgba(50,25,8,.3)'; rounded(c, 18, 20, w - 32, shelf - 24, 14); c.fill();
    c.fillStyle = '#e6f2fb'; rounded(c, 14, 12, w - 28, shelf - 22, 12); c.fill(); c.save(); c.clip();
    c.strokeStyle = '#cfe3f3'; c.lineWidth = 1; for (let x = 14; x < w; x += 28) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, shelf); c.stroke(); } for (let y = 12; y < shelf; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#8fb8d8'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, T.ground + 2); c.lineTo(w - 40, T.ground + 2); c.stroke(); c.restore();
    for (const [x, y] of [[30, 28], [w - 30, 28], [30, shelf - 26], [w - 30, shelf - 26]]) { circle(c, x, y, 7, '#d2483a'); circle(c, x - 2, y - 2, 2.5, '#ffb0a0'); }
    c.fillStyle = '#6b4424'; c.fillRect(0, shelf, w, h - shelf); c.fillStyle = '#85572f'; c.fillRect(0, shelf, w, 6);
    for (const p of T.panels) { c.fillStyle = '#f3e1bf'; rounded(c, p.x, p.y, p.w, p.h, 14); c.fill(); }
    for (const q of T.cells) if (q.n > 1) { c.strokeStyle = 'rgba(120,80,40,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x - q.w / 2, q.y - q.h * 0.36); c.lineTo(q.x - q.w / 2, q.y + q.h * 0.36); c.stroke(); }
    return t;
  }
  // a picture kept for next time
  function tableSprite(key, w, h, draw) {
    const T = st.table; if (T.sprites[key]) return T.sprites[key];
    const t = document.createElement('canvas'); t.width = Math.ceil(w * st.dpr * 1.4); t.height = Math.ceil(h * st.dpr * 1.4); const c = t.getContext('2d'); c.scale(st.dpr * 1.4, st.dpr * 1.4); draw(c, w, h); return (T.sprites[key] = { t, w, h });
  }
  const allOne = (c, w, h, colour, strength) => { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = strength; c.fillStyle = colour; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
  // where each thing in a bundle lies, in sizes of the thing: logs on top of each other like steps, the rest like the dots on a die
  const bundleSpots = (item, n) => item === 'log' ? Array.from({ length: n }, (_, i) => [0, ((n - 1) / 2 - i) * 0.37]) : { 1: [[0, 0]], 2: [[-0.4, 0], [0.4, 0]], 3: [[-0.4, 0.36], [0.4, 0.36], [0, -0.36]], 4: [[-0.4, 0.36], [0.4, 0.36], [-0.4, -0.36], [0.4, -0.36]] }[n];
  function bundleSprite(item, n, grey) {
    const q = st.table.cells[0], size = item === 'log' ? Math.min(q.w * 0.96, (q.h - 34) / 1.5) : Math.min(q.w * 0.52, (q.h - 24) * 0.56);
    return tableSprite(`bundle ${item} ${n} ${grey}`, size * 2.1, size * 2.1, (c, w, h) => {
      for (const [x, y] of bundleSpots(item, n)) drawItem(c, item, w / 2 + x * size, h / 2 + y * size, size);
      if (n > 1 && item === 'log') { const tall = (n * 0.37 + 0.04) * size; c.fillStyle = '#e8c36a'; c.fillRect(w / 2 - size * 0.24, h / 2 - tall / 2, size * 0.07, tall); c.fillRect(w / 2 + size * 0.1, h / 2 - tall / 2, size * 0.07, tall); }   // tied up with straw
      if (grey) allOne(c, w, h, '#cbbda2', 0.88);
    });
  }
  // an empty place: the shape of the thing, in white with a blue edge
  function placeSprite(item, colour) {
    const size = st.table.piece; return tableSprite(`place ${item} ${colour}`, size * 1.3, size * 1.3, (c, w, h) => {
      const inner = document.createElement('canvas'); inner.width = Math.ceil(w * 3); inner.height = Math.ceil(h * 3); const ic = inner.getContext('2d'); ic.scale(3, 3); drawItem(ic, item, w / 2, h / 2, size * 0.92); allOne(ic, w, h, '#ffffff', 1);
      const edge = document.createElement('canvas'); edge.width = inner.width; edge.height = inner.height; const ec = edge.getContext('2d'); ec.drawImage(inner, 0, 0); ec.globalCompositeOperation = 'source-atop'; ec.fillStyle = colour; ec.fillRect(0, 0, edge.width, edge.height);
      const e = 3; for (let a = 0; a < 12; a++) c.drawImage(edge, Math.cos(a * Math.PI / 6) * e, Math.sin(a * Math.PI / 6) * e, w, h); c.drawImage(inner, 0, 0, w, h);
    });
  }
  const stamp = (c, sp, x, y, k = 1) => c.drawImage(sp.t, x - sp.w * k / 2, y - sp.h * k / 2, sp.w * k, sp.h * k);

  function onTableDown(e) {
    const T = st && st.table; if (!T || st.paused) return; e.preventDefault(); audio();
    const r = T.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (dist(x, y, T.close.x, T.close.y) < T.close.r + 14) { track(e.pointerId, () => {}, ev => { if (ev && st.table === T && !st.paused && dist(ev.clientX - r.left, ev.clientY - r.top, T.close.x, T.close.y) < T.close.r + 30) { SFX.pick(); closeTable(); } }); return; }
    if (T.drag || T.done) return;
    const near = T.cells.filter(q => Math.abs(x - q.x) < q.w / 2 + 14 && y > T.shelf - 30).sort((a, b) => Math.abs(x - a.x) - Math.abs(x - b.x))[0]; if (!near || near.back) return;
    T.quiet = 0; T.dirty = true;
    if (near.n > tableLeft(near.item)) { near.no = 0.4; SFX.pick(); return; }   // not that many in the bag
    const d = T.drag = { cell: near, x, y }; SFX.pick();
    const at = ev => { d.x = ev.clientX - r.left; d.y = ev.clientY - r.top; T.dirty = true; T.quiet = 0; };
    track(e.pointerId, ev => { if (T.drag === d) at(ev); }, ev => {
      if (st?.table !== T || T.drag !== d) return; T.drag = null; T.dirty = true; if (!ev) return; at(ev);
      if (d.y < T.shelf + 4) putBundle(near, d.x, d.y - 34); else near.back = { x: d.x, y: d.y - 34, t: 0, dur: 0.18 };
    });
  }
  // a bundle let go over the blueprint: its pieces go into the empty places one after the other, or it bounces back
  function putBundle(cell, x, y) {
    const T = st.table, { item, n } = cell, g = T.groups.find(q => q.item === item), had = T.in[item];
    if (n > tableEmpty(item)) { cell.back = { x, y, via: [g.x + g.w / 2, g.y + g.h / 2], t: 0, dur: 0.75 }; g.no = 0.6; setSaid(0.28, () => { SFX.boing(); say('tooMany', true); }); return false; }
    T.in[item] += n; const size = bundleSpots(item, n);
    T.places.filter(p => p.item === item).slice(had, had + n).forEach((p, k) => T.moving.push({ place: p.item + p.i, item, x: x + size[k][0] * 50, y: y + size[k][1] * 50, t: -k * 0.13, dur: 0.24, k: had + k }));
    setSaid(0.1, () => say(sumKey(had, n), true));
    if (Object.keys(T.in).every(it => !tableEmpty(it))) {   // the last piece is in: paid for and waiting to be put down, whatever happens next
      for (const [it, count] of Object.entries(BUILDS[T.b].cost)) st.w.inv[it] -= count;
      st.w.waiting.push(T.b); st.w.tableSeen = true; T.done = 0.001; save();
    }
    return true;
  }
  function setSaid(wait, run) { st.table.later = { wait, run }; }   // in a moment, in the table's own time (so a pause holds it too)

  const EASE = k => 1 - (1 - k) ** 3;
  function tableFrame(dt) {
    const T = st.table; T.t += dt; T.quiet += dt;
    if (T.later && (T.later.wait -= dt) <= 0) { const { run } = T.later; T.later = null; run(); }
    for (const q of T.cells) { if (q.no > 0) { q.no = Math.max(0, q.no - dt); T.dirty = true; } if (q.back) { T.dirty = true; if ((q.back.t += dt) >= q.back.dur) q.back = null; } }
    for (const g of T.groups) if (g.no > 0) { g.no = Math.max(0, g.no - dt); T.dirty = true; }
    for (const p of T.places) if (p.full && p.glow < 1) { p.glow = Math.min(1, p.glow + dt * 3); T.dirty = true; }
    for (const m of [...T.moving]) { T.dirty = true; m.t += dt; if (m.t >= m.dur) { T.moving.splice(T.moving.indexOf(m), 1); const p = T.places.find(q => q.item + q.i === m.place); p.full = true; p.glow = 0; SFX.pop(m.k); SFX.chop(); } }
    if (T.done && !T.moving.length) {
      const was = T.done; T.done += dt; T.dirty = true; const at = t => was < t && T.done >= t;
      if (at(1.5)) { SFX.tada(); say('made', true); T.bits = Array.from({ length: 46 }, (_, i) => ({ x: T.w / 2, y: T.ground - T.box.h * 0.5, vx: rnd(-1, 1) * 520, vy: rnd(-760, -120), r: rnd(0, 6), col: FLOWER_COLS[i % 6] })); }
      if (T.bits) for (const q of T.bits) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 1000 * dt; q.r += dt * 7; }
      if (T.done > 3.3) { closeTable(); return; }
    }
    const hint = tableHint(); if (hint || T.hinting) T.dirty = true; T.hinting = !!hint;
    if (!T.done && !Object.keys(T.in).some(it => tableEmpty(it) && tableLeft(it) > 0)) T.dirty = true;   // nothing more to put in: the way out beats
    if (T.dirty) { T.dirty = false; paintTable(hint); }
  }
  // a hand shows one good bundle to drag: straight away the first time ever, and after 20 s of nothing happening
  function tableHint() {
    const T = st.table, first = !st.w.tableSeen && !Object.values(T.in).some(n => n); if (T.drag || T.done || T.moving.length || T.quiet < (first ? 1.2 : 20)) return null;
    const item = Object.keys(T.in).find(it => tableEmpty(it) && tableLeft(it) > 0); if (!item) return null;
    const n = Math.min(BUNDLE, tableEmpty(item), tableLeft(item)), cell = T.cells.find(q => q.item === item && q.n === n), g = T.groups.find(q => q.item === item), k = ((T.quiet - (first ? 1.2 : 20)) % 2.6) / 2.6;
    return { cell, k, x: cell.x + (g.x + g.w / 2 - cell.x) * EASE(clamp((k - 0.15) / 0.55, 0, 1)), y: cell.y + (g.y + g.h / 2 - cell.y) * EASE(clamp((k - 0.15) / 0.55, 0, 1)) };
  }
  function paintTable(hint) {
    const T = st.table, c = T.c, { w, h } = T; c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0); c.globalAlpha = 1; c.drawImage(T.back, 0, 0, w, h);
    const party = T.done > 1.5 ? T.done - 1.5 : 0;
    if (party) {   // finished: it hops about in full colour, then goes off to the bag
      const leave = EASE(clamp((party - 1.3) / 0.5, 0, 1)), sl = st.made[0].getBoundingClientRect(), br = st.box.getBoundingClientRect(), tx = sl.left - br.left + 33, ty = sl.top - br.top + 60;
      const hop = Math.abs(Math.sin(party * 7)) * Math.max(0, 1 - party / 1.2), flat = 1 + Math.cos(party * 14) * 0.06 * Math.max(0, 1 - party / 1.2), k = 1 - leave * 0.86;
      c.save(); c.translate(w / 2, T.ground - T.box.h / 2); c.rotate(party * 0.4); c.globalAlpha = 0.5 * (1 - leave); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-50, -w); c.lineTo(50, -w); c.closePath(); c.fill(); } c.restore();
      c.save(); c.translate(w / 2 + (tx - w / 2) * leave, T.ground - hop * 60 + (ty - T.ground) * leave); c.scale(k * flat, k / flat); c.drawImage(T.colour, -w / 2, -T.ground, w, h); c.restore();
      for (const q of T.bits || []) { c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.fillStyle = q.col; c.fillRect(-7, -4, 14, 8); c.restore(); }
    } else {
      c.globalAlpha = 0.62; c.drawImage(T.pale, 0, 0, w, h); c.globalAlpha = 1;
      for (const p of T.places) if (p.full) { c.save(); c.globalAlpha = p.glow; c.beginPath(); p.cell.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.clip(); c.drawImage(T.colour, 0, 0, w, h); c.restore(); }
      const held = T.drag && T.drag.cell;
      for (const g of T.groups) {
        const over = held && held.item === g.item, sx = g.no > 0 ? Math.sin(g.no * 45) * 9 : 0, left = tableEmpty(g.item);
        c.save(); c.translate(sx, 0); c.setLineDash([9, 7]); c.lineWidth = over ? 5 : 3; c.strokeStyle = g.no > 0 ? '#d2483a' : over ? '#f0a020' : left ? '#5f97c4' : '#58b368'; rounded(c, g.x, g.y, g.w, g.h, 18);
        c.fillStyle = over ? 'rgba(255,236,170,.6)' : 'rgba(255,255,255,.34)'; if (left) c.fill(); c.stroke(); c.restore();
      }
      const would = held && T.drag.y < T.shelf + 4 ? held.n : 0;
      for (const p of T.places) {   // pop: a full place jumps a little as its piece lands
        const waiting = p.i - T.in[p.item];   // 0 is the next empty one
        if (p.full) { const k = 1 + Math.sin(Math.min(1, p.glow) * Math.PI) * 0.35; drawItem(c, p.item, p.x, p.y, T.piece * 0.92 * k); }
        else stamp(c, placeSprite(p.item, would && held.item === p.item && waiting >= 0 && waiting < would ? '#f0a020' : '#4a87b8'), p.x + (T.groups.find(g => g.item === p.item).no > 0 ? Math.sin(T.groups.find(g => g.item === p.item).no * 45) * 9 : 0), p.y);
      }
      for (const g of T.groups) if (T.in[g.item]) numeral(c, T.in[g.item], g.x + g.w + 4, g.y + 2, 17);
    }
    for (const q of T.cells) {   // the shelf
      const held = T.drag && T.drag.cell === q, short = q.n > tableLeft(q.item) || !!T.done; if (held || q.back) { c.globalAlpha = 0.25; stamp(c, bundleSprite(q.item, q.n, true), q.x, q.y); c.globalAlpha = 1; continue; }
      stamp(c, bundleSprite(q.item, q.n, short), q.x + (q.no > 0 ? Math.sin(q.no * 50) * 6 : 0), q.y); if (!short) numeral(c, q.n, q.x + q.w * 0.5 - 15, q.y + q.h * 0.5 - 15, 11);
    }
    for (const m of T.moving) { const p = T.places.find(q => q.item + q.i === m.place), k = EASE(clamp(m.t / m.dur, 0, 1)); drawItem(c, m.item, m.x + (p.x - m.x) * k, m.y + (p.y - m.y) * k - Math.sin(k * Math.PI) * 26, T.piece * 0.92); }
    if (!T.done) {   // the way out. It beats when there's nothing more to put in: time to go gathering
      const go = !Object.keys(T.in).some(it => tableEmpty(it) && tableLeft(it) > 0), q = T.close, r = q.r * (go ? 1 + Math.sin(T.t * 5) * 0.09 : 1); circle(c, q.x, q.y, r + 4, '#fff'); circle(c, q.x, q.y, r, '#d2483a');
      c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x - r * 0.36, q.y - r * 0.36); c.lineTo(q.x + r * 0.36, q.y + r * 0.36); c.moveTo(q.x + r * 0.36, q.y - r * 0.36); c.lineTo(q.x - r * 0.36, q.y + r * 0.36); c.stroke();
    }
    for (const q of T.cells) if (q.back) {   // on its way back to the shelf, off the blueprint if it had too many
      const k = q.back.t / q.back.dur; let x, y; if (q.back.via) { const hit = 0.35; if (k < hit) { const e = k / hit; x = q.back.x + (q.back.via[0] - q.back.x) * e; y = q.back.y + (q.back.via[1] - q.back.y) * e; } else { const e = (k - hit) / (1 - hit); x = q.back.via[0] + (q.x - q.back.via[0]) * e; y = q.back.via[1] + (q.y - q.back.via[1]) * e - Math.sin(e * Math.PI) * 130; } } else { const e = EASE(k); x = q.back.x + (q.x - q.back.x) * e; y = q.back.y + (q.y - q.back.y) * e; }
      c.save(); c.translate(x, y); if (q.back.via && k > 0.35) c.rotate((k - 0.35) * 9.66); stamp(c, bundleSprite(q.item, q.n, false), 0, 0, 1.3 - k * 0.3); c.restore();
    }
    if (T.drag) { stamp(c, bundleSprite(T.drag.cell.item, T.drag.cell.n, false), T.drag.x, T.drag.y - 34, 1.3); }
    if (hint) { const fade = Math.min(1, hint.k * 8, (1 - hint.k) * 6); c.globalAlpha = fade * 0.9; stamp(c, bundleSprite(hint.cell.item, hint.cell.n, false), hint.x, hint.y, 1.2); drawHand(c, hint.x + 14, hint.y + 18, 62); c.globalAlpha = 1; }
  }
  const numeral = (c, n, x, y, r) => { circle(c, x, y, r + 2, '#fff'); circle(c, x, y, r, '#6b4424'); c.fillStyle = '#fff'; c.font = `800 ${Math.round(r * 1.35)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + 1); c.textBaseline = 'alphabetic'; };
  // a pointing hand, its fingertip at (x, y)
  function drawHand(c, x, y, s) {
    c.save(); c.translate(x, y); c.rotate(-0.35); c.scale(s / 60, s / 60); c.fillStyle = '#fff'; c.strokeStyle = '#5b4636'; c.lineWidth = 3.5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-7, 6); c.quadraticCurveTo(-7, -2, 0, -2); c.quadraticCurveTo(7, -2, 7, 6); c.lineTo(7, 28); c.quadraticCurveTo(16, 24, 19, 30); c.quadraticCurveTo(29, 27, 31, 35); c.quadraticCurveTo(39, 34, 39, 43); c.lineTo(37, 60); c.quadraticCurveTo(34, 74, 16, 74); c.quadraticCurveTo(0, 74, -7, 62); c.lineTo(-19, 46); c.quadraticCurveTo(-20, 37, -7, 42); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  function onBagDown(e) {
    if (!st || st.paused) return;
    if (e.target.closest('.bld')) { e.preventDefault(); planBack(); menuOpen(!st.menu.classList.contains('on')); SFX.pick(); return; }
    if (e.target.closest('.smash')) { e.preventDefault(); planBack(); smashMode(!st.smashing); SFX.pick(); return; }
    const sl = e.target.closest('.slot'); if (!sl) return;
    if (st.made.includes(sl)) { e.preventDefault(); onMadeDown(e, st.made.indexOf(sl)); return; }
    const item = sl.dataset.item, n = st.w.inv[item] - (st.pending && st.pending[item] || 0); if (n <= 0) return;
    e.preventDefault();
    const ghost = document.createElement('img'); ghost.className = 'ghost'; ghost.src = icon(item); st.box.appendChild(ghost);
    const br = st.box.getBoundingClientRect(), moveTo = ev => { ghost.style.transform = `translate(${ev.clientX - br.left}px,${ev.clientY - br.top}px)`; };
    moveTo(e);
    track(e.pointerId, moveTo, ev => {
      ghost.remove(); if (!ev || overBag(ev.clientX, ev.clientY)) return;   // let go over the bag: nothing
      const wx = (ev.clientX - br.left + st.cam.x) / st.ts, wy = (ev.clientY - br.top + st.cam.y) / st.ts; if (!feed(item, wx, wy)) placeAt(item, wx, wy);
    });
  }
  // let go over a house: into its dinner, if it would like one of those just now
  function feed(item, wx, wy) {
    const o = st.w.homes.find(o => wx > o.x - 0.3 && wx < o.x + o.w + 0.3 && wy > o.y - 1.1 && wy < o.y + o.h + 0.3); if (!o || have(item) <= 0) return false;
    if (!canTake(o, { item, n: 1 })) { SFX.boing(); o.wiggle = 0.5; return true; }
    st.w.inv[item]--; handOn(o, { item, n: 1 }); showInv(); save(); return true;
  }
  // where a sapling can go near (tx, ty)
  const saplingSpot = (tx, ty, notHim = true) => freeNear(tx, ty, 2, (x, y) => !isMount(x, y) && (!st.w.cells[y * W + x] || /grass|flower/.test(st.w.cells[y * W + x].k)) && !(notHim && Math.floor(st.p.x) === x && Math.floor(st.p.y) === y));
  function placeAt(item, wx, wy) {
    if (st.p.scared > 0) return;
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (item === 'sapling') { const sp = saplingSpot(tx, ty, false); if (!sp) return; wx = sp[0] + 0.5; wy = sp[1] + 0.5; }
    else if (isMount(tx, ty)) return;
    st.p.task = { kind: 'place', item, x: wx, y: wy, tx: Math.floor(wx), ty: Math.floor(wy) }; st.p.path = null; st.p.repath = 0;
  }
  function freeNear(tx, ty, r, ok) {
    let best = null, bd = 1e9;
    for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) { if (!inWorld(x, y) || !ok(x, y)) continue; const d = dist(x, y, tx, ty); if (d < bd) { bd = d; best = [x, y]; } }
    return best;
  }
  const emptyGround = (x, y) => !isMount(x, y) && !st.w.cells[y * W + x] && !(Math.floor(st.p.x) === x && Math.floor(st.p.y) === y);
  function dropItem(item, wx, wy) {
    const tx = Math.floor(wx), ty = Math.floor(wy), w = st.w;
    if (w.inv[item] - (st.pending && st.pending[item] || 0) <= 0) return;
    if (item === 'sapling') {
      const spot = saplingSpot(tx, ty);
      if (!spot) return;
      w.cells[spot[1] * W + spot[0]] = { k: 'sapling', x: spot[0], y: spot[1], born: w.t };
      w.inv.sapling--; showInv(); SFX.plant(); say('plant'); burst(spot[0] + 0.5, spot[1] + 0.7, 10, ['#8a5a2e', '#6b4a25', '#5cb954'], 2);
    } else if (item === 'flower') {
      w.inv.flower--; showInv(); SFX.swish(); SFX.pop(4); say('flowers');
      burst(wx, wy, 40, FLOWER_COLS, 4.5, 'petal');
      let n = 0;
      for (let y = ty - 2; y <= ty + 2 && n < 7; y++) for (let x = tx - 2; x <= tx + 2 && n < 7; x++)
        if (inWorld(x, y) && dist(x, y, tx, ty) <= 2 && emptyGround(x, y) && Math.random() < 0.7) { w.cells[y * W + x] = { k: 'flower', x, y, v: Math.floor(Math.random() * 6), born: w.t + Math.random() * 0.4 }; n++; }
    } else {
      if (isMount(tx, ty)) return;
      const belt = cellAt(w, tx, ty); if (belt && belt.k === 'belt' && canTake(belt, { item, n: 1 }, belt.v)) { w.inv[item]--; showInv(); SFX.pop(0); handOn(belt, { item, n: 1 }, belt.v, 0); save(); return; }   // onto a belt
      if (belt && belt.k === 'build') { if (kindOfBuild(belt).stores) { belt.shake = 1; SFX.pop(2); return; } const free = freeNear(tx, ty, 4, (x, y) => !blocked(x, y)); if (!free) return; wx = free[0] + 0.5; wy = free[1] + 0.5; }   // not under a building
      w.inv[item]--; showInv(); SFX.pop(0);
      st.drops.push({ item, x: wx, y: wy, born: w.t });
    }
    save();
  }

  /* ---------- touch ---------- */
  function toWorld(e) { const r = st.cv.getBoundingClientRect(); return [(e.clientX - r.left + st.cam.x) / st.ts, (e.clientY - r.top + st.cam.y) / st.ts, e.clientX - r.left, e.clientY - r.top]; }
  // what's under the finger: a wolf, a thing on the ground, a mountain, or nothing
  function pick(wx, wy) {
    const build = st.w.builds.filter(o => wx > o.x - 0.1 && wx < o.x + o.w + 0.1 && wy > o.y - (o.w > 1 ? 0.3 : 0.6) && wy < o.y + o.h).sort((a, b) => b.y + b.h - a.y - a.h)[0];   // its picture stands up a bit above its squares
    if (st.smashing) {
      const o = cellAt(st.w, Math.floor(wx), Math.floor(wy)); if (o && o.k === 'belt') return { belt: o };
      if (build) return { build };
    }
    for (const w of st.wolves) if (w.dying == null && w.fade == null && dist(wx, wy, w.x + 0.1, w.y - 0.35) < 0.75) return { wolf: w };
    for (const d of st.drops) if (dist(wx, wy, d.x, d.y - 0.15) < 0.55) return { drop: d };
    let best = null;
    for (let ty = Math.floor(wy) - 1; ty <= Math.floor(wy) + 2; ty++) for (let tx = Math.floor(wx) - 1; tx <= Math.floor(wx) + 1; tx++) {
      if (!inWorld(tx, ty)) continue; const o = st.w.cells[ty * W + tx]; if (!o || o.fall != null) continue;
      let hit = false;
      if (o.k === 'tree') hit = wx >= tx - 0.1 && wx <= tx + 1.1 && wy >= ty - 1.4 && wy <= ty + 1;
      else if (o.k === 'rock' || o.k === 'grass' || o.k === 'flower') hit = wx >= tx - 0.05 && wx <= tx + 1.05 && wy >= ty && wy <= ty + 1;
      if (hit && (!best || o.y > best.y)) best = o;
    }
    if (best && !(build && best.y < build.y + build.h - 1)) return { obj: best };
    if (build) return { build };
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (isMount(tx, ty) && inWorld(tx, ty)) return { mount: [tx, ty] };
    return null;
  }
  function aim(wx, wy, fresh) {
    const p = st.p; if (p.scared > 0) return;
    if (!fresh && p.task && p.task.kind === 'smash') return;   // a finger left on the building it's smashing
    if (!fresh && st.held && st.held.took) return;                         // the finger that took something off a belt
    const h = pick(wx, wy);
    if (st.smashing && h && h.belt) { pullUp(h.belt.x, h.belt.y); if (st.held) st.held.sweep = true; save(); return; }   // belts come up at once, and a whole row with one sweep
    if (!fresh && st.held && st.held.sweep) return;
    if (fresh && !st.smashing && !(h && h.wolf) && takeOffBelt(wx, wy)) { if (st.held) st.held.took = true; return; }
    if (st.smashing && fresh) {
      if (h && h.build) { p.task = { kind: 'smash', obj: h.build, hits: 0 }; p.path = null; p.repath = 0; say('smash'); return; }
      smashMode(false);   // tapped something else: back to normal
    }
    const g = st.w.guest; if (fresh && g && Math.abs(wx - g.x) < 1 && wy > g.y - 1.9 && wy < g.y + 0.2) { say('guest', true); goToMenu('house'); return; }
    if (h && h.build) {   // a wiggle and its name, no more
      if (fresh) { h.build.wiggle = 0.7; SFX.pop(2); say(kindOfBuild(h.build).line, true); if (st.held) st.held.on = h.build; p.task = p.task && p.task.kind === 'build' ? p.task : null; return; }
      if (st.held && st.held.on === h.build) return;
    }
    if (h && h.wolf) { if (fresh) { p.task = { kind: 'big', wolf: h.wolf }; p.path = null; say('wolf'); } return; }
    if (h && (h.obj || h.drop || h.mount)) {
      const tgt = h.obj || h.drop || { k: 'mount', x: h.mount[0], y: h.mount[1] };
      if (p.task && p.task.kind === 'work' && (p.task.obj === tgt || (tgt.k === 'mount' && p.task.obj.k === 'mount' && p.task.obj.x === tgt.x && p.task.obj.y === tgt.y))) return;
      p.task = { kind: 'work', obj: tgt, drop: !!h.drop }; p.path = null; p.repath = 0;
      if (h.obj && fresh) say(h.obj.k === 'tree' ? 'tree' : h.obj.k === 'rock' ? 'rock' : h.obj.k === 'grass' ? 'grass' : 'flower');
      if (h.mount && fresh) say('mountain');
      return;
    }
    const gx = Math.floor(wx), gy = Math.floor(wy);
    if (!p.task || p.task.kind !== 'go' || p.task.gx !== gx || p.task.gy !== gy) { p.task = { kind: 'go', x: wx, y: wy, gx, gy }; p.path = null; p.repath = 0; }
    else { p.task.x = wx; p.task.y = wy; }
  }
  function onDown(e) {
    if (!st || st.paused) return;
    audio();
    try { st.cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (st.menu.classList.contains('on')) { menuOpen(false); return; }
    if (st.plan) { planDown(e); return; }
    if (!st.smashing && lineDown(e)) return;
    const [wx, wy, sx, sy] = toWorld(e); st.held = { id: e.pointerId, sx, sy }; aim(wx, wy, true);
  }
  function onMove(e) {
    if (!st || !st.held || st.held.id !== e.pointerId || st.paused) return;
    const [wx, wy, sx, sy] = toWorld(e); st.held.sx = sx; st.held.sy = sy; aim(wx, wy, false);
  }
  function onUp(e) { if (st && st.held && st.held.id === e.pointerId) st.held = null; }

  /* ---------- particles ---------- */
  function burst(x, y, n, cols, sp = 3, kind = 'bit') {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = rnd(0.4, 1) * sp;
      st.parts.push({ x, y, z: rnd(0, 0.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: rnd(2, 5), life: rnd(0.5, 1.1), max: 1.1, col: cols[i % cols.length], kind, r: rnd(0, 6) }); }
  }

  /* ---------- drawing a belt with a finger ----------
     A belt is taken by its end (its arrow) and the whole of it, from the building it starts at, becomes the line: path, its
     squares in order (first the building's own, and last the building it runs into, if it does). Every move of the finger
     makes the path longer or cuts it back, and lays it again. mine: the pieces that are the belt's own; was: what was on
     each square otherwise (grass, or another belt that it crosses or joins). */
  const tileKey = (x, y) => y * W + x, canBelt = (x, y) => { if (!inWorld(x, y) || isMount(x, y)) return false; const o = cellAt(st.w, x, y); return soft(o) || o.k === 'belt'; };
  const wayFrom = (a, b) => WAYS.findIndex(([dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);
  const handleAt = o => { const far = o.end === 'open' ? 0.86 : 0.45; return [o.x + 0.5 + WAYS[o.v][0] * far, o.y + 0.5 + WAYS[o.v][1] * far]; };
  // the end of a belt near the finger. An open one, with its arrow, is easy to get hold of
  function endNear(wx, wy) {
    let best = null, least = 1e9; for (const o of st.w.belts) {
      if (!o.end) continue; const [hx, hy] = handleAt(o), d = Math.min(dist(wx, wy, hx, hy), o.owner || o.end === 'met' ? 1e9 : dist(wx, wy, o.x + 0.5, o.y + 0.5) + 0.2); if (d < (o.end === 'open' ? 0.85 : 0.42) && d < least) { least = d; best = o; }
    }
    return best;
  }
  function lineDown(e) {
    if (st.line && st.line.moved) return true;                             // a second finger. One that was only resting gives way
    const [wx, wy, sx, sy] = toWorld(e), end = endNear(wx, wy); if (!end || st.p.scared > 0) return false; const [hx, hy] = handleAt(end);
    const L = st.line = { ...wholeBelt(end), moved: false, sx, sy, x0: sx, y0: sy, ox: hx - wx, oy: hy - wy, tile: tileKey(end.x, end.y) }; st.held = null;
    track(e.pointerId, ev => { if (st.line !== L) return; const [, , nx, ny] = toWorld(ev); if (!L.moved && Math.hypot(nx - sx, ny - sy) < 12) return; L.moved = true; L.sx = nx; L.sy = ny; lineHere(); },
      ev => { if (st?.line !== L) return; endLine(); if (ev && !L.moved && !takeOffBelt(wx, wy)) aim(wx, wy, true); });   // only a tap: as anywhere else
    return true;
  }
  // everything the belt with this end is made of
  function wholeBelt(end) {
    const w = st.w, path = [[end.x, end.y]], was = new Map(), mine = new Map(), seen = new Set(); let o = end, way = end.bend, from = end.owner || null, stub = end.owner ? end : null;
    while (o && !o.owner && !seen.has(o)) {
      seen.add(o); const key = tileKey(o.x, o.y), over = o.cross != null; if (over) was.set(key, { o, v: way === o.v ? o.cross : o.v, cross: null }); else mine.set(key, o);
      const q = feeder(w, o, way); if (!q || seen.has(q)) break; path.unshift([q.x, q.y]); if (q.owner) { from = q.owner; stub = q; } else if (q.cross == null) way = q.bend; o = q;
    }
    if (end.end === 'met') { const [x, y] = [end.x + WAYS[end.v][0], end.y + WAYS[end.v][1]], q = cellAt(w, x, y); path.push([x, y]); if (q.k === 'belt') was.set(tileKey(x, y), { o: q, v: q.v, cross: q.cross }); }
    return { path, was, mine, from, stub, laid: 0 };
  }
  // where the finger is, in squares. It may have taken hold a bit to the side of the arrow: that's made up for, less and less as it moves off
  function lineHere() {
    const L = st.line, k = clamp(1 - Math.hypot(L.sx - L.x0, L.sy - L.y0) / (st.ts * 1.6), 0, 1), x = clamp(Math.floor((L.sx + st.cam.x) / st.ts + L.ox * k), 0, W - 1), y = clamp(Math.floor((L.sy + st.cam.y) / st.ts + L.oy * k), 0, H - 1);
    if (tileKey(x, y) !== L.tile) { L.tile = tileKey(x, y); lineTo(x, y); }
  }
  // the finger's on this square now: the belt goes there by the shortest way round whatever's in between
  const ownTile = (L, [x, y]) => L.mine.has(tileKey(x, y));
  function lineTo(x, y) {
    const L = st.line, onto = cellAt(st.w, x, y), home = L.from && onto === L.from, back = home ? 0 : L.path.findIndex(p => p[0] === x && p[1] === y);
    if (back >= 0) { if (L.path.length > back + 1) { L.path.length = back + 1; layLine(); } return; }   // gone back along it: the rest of it goes
    while (L.path.length > 1 && !ownTile(L, L.path[L.path.length - 1])) L.path.pop();      // on past a building or a belt that it could have ended at
    const route = beltRoute(L, x, y); if (!route) { layLine(); return; }
    if (L.from && L.path.length === 1) L.path[0] = route.shift();   // the side of the building it comes out of
    L.path.push(...route); L.laid++; layLine();
  }
  // squares from the end of the path to (x, y). Another belt can be crossed straight over, or be where it ends, but never followed
  function beltRoute(L, x, y) {
    const w = st.w, goal = cellAt(w, x, y), stop = goal && goal.k === 'build' ? goal : null; if (stop && !isStop(stop)) return null;
    const last = L.path[L.path.length - 1], outside = L.from && L.path.length === 1, seen = new Set(L.path.slice(outside ? 1 : 0).map(p => tileKey(...p))), came = new Map();
    const starts = outside ? waysOut(L.from).filter(out => !L.from.stubs.some(s => s !== L.stub && s.x === out[0] && s.y === out[1] && s.v === out[2])) : [0, 1, 2, 3].map(way => [...last, way]); starts.sort((a, b) => dist(...beyond(a), x, y) - dist(...beyond(b), x, y));
    const far = Math.abs(x - last[0]) + Math.abs(y - last[1]) + 12; let edge = starts.map(([sx, sy, way]) => ({ x: sx, y: sy, way, prev: null }));
    for (let n = 0; n < far && edge.length; n++) {
      const next = [];
      for (const at of edge) {
        const nx = at.x + WAYS[at.way][0], ny = at.y + WAYS[at.way][1]; if (!inWorld(nx, ny)) continue; const key = tileKey(nx, ny), q = cellAt(w, nx, ny), here = { x: nx, y: ny, way: at.way, prev: at };
        const done = () => { const route = []; for (let p = here; p; p = p.prev) route.unshift([p.x, p.y]); return outside ? route : route.slice(1); };
        if (stop && q === stop) return done(); if (!canBelt(nx, ny)) continue;
        const other = q && q.k === 'belt' && !L.mine.has(key) ? q : null;
        if (nx === x && ny === y && !seen.has(key)) { if (other && !leadsIn(other, at.way)) continue; return done(); }
        const mark = other ? key + W * H * (1 + at.way % 2) : key; if (seen.has(key) || came.has(mark)) continue;
        if (other) { if (other.cross != null || other.v % 2 === at.way % 2) continue; came.set(mark, 1); next.push(here); continue; }   // straight over
        came.set(mark, 1); const ways = [0, 1, 2, 3].filter(way => way !== turned(at.way)); const wide = Math.abs(x - nx) >= Math.abs(y - ny) ? 0 : 1; ways.sort((a, b) => (a % 2 === wide ? 0 : 1) - (b % 2 === wide ? 0 : 1));
        for (const way of ways) next.push({ ...here, way });
      }
      edge = next;
    }
    return null;
  }
  // the pieces along the path, each going the way the finger went
  function layLine() {
    const L = st.line, w = st.w, on = new Set(L.path.map(p => tileKey(...p)));
    for (const [key, was] of L.was) { w.cells[key] = was.o; if (was.o && was.o.k === 'belt') { was.o.v = was.v; was.o.cross = was.cross; } if (!on.has(key)) L.was.delete(key); }
    for (const [key, piece] of L.mine) if (!on.has(key)) { if (w.cells[key] === piece) w.cells[key] = null; emptyBelt(piece); L.mine.delete(key); }
    L.path.forEach(([x, y], i) => {
      const key = tileKey(x, y), a = i ? wayFrom(L.path[i - 1], [x, y]) : null, b = i < L.path.length - 1 ? wayFrom([x, y], L.path[i + 1]) : null;
      if (!i && L.from) { if (b != null) putStub(L.stub, [x, y, b]); return; }
      if (i === L.path.length - 1 && !canBelt(x, y)) return;                                   // the building it runs into
      if (!L.mine.has(key)) {
        if (!L.was.has(key)) { const o = w.cells[key] || null; L.was.set(key, { o, v: o?.v, cross: o?.cross }); }
        const o = L.was.get(key).o; if (o && o.k === 'belt') { if (b != null && a !== o.v) o.cross = a; return; }   // over another belt, or ending on it
        L.mine.set(key, { k: 'belt', x, y, v: 0, cross: null, on: [] }); SFX.pop(i % 6);
      }
      const piece = L.mine.get(key); if (b != null || a != null) piece.v = b ?? a; w.cells[key] = piece;
    });
    lookOver(w);
  }
  function endLine() {
    const L = st.line; if (!L) return; st.line = null;
    for (const [key, was] of L.was) if (was.o && was.o.k !== 'belt' && L.mine.has(key)) gain(was.o.k === 'grass' ? 'fiber' : 'flower', key % W + 0.5, Math.floor(key / W) + 0.4);   // it was laid over grass or a flower
    lookOver(st.w); if (L.laid) { say('belt', true); st.w.beltDrawn = true; } if (L.moved) save();
  }
  const gainAll = (q, x, y, delay = 0) => { for (let i = 0; i < q.n; i++) gain(q.item, x, y, delay + i * 90); };   // a bundle into the bag, one by one
  const emptyBelt = o => { o.on.forEach(q => gainAll(q, o.x + 0.5, o.y + 0.5)); o.on = []; };
  // a piece of belt taken up: what's on it goes into the bag
  function pullUp(x, y) {
    const o = cellAt(st.w, x, y); if (!o || o.k !== 'belt') return false;
    st.w.cells[tileKey(x, y)] = null; emptyBelt(o); lookOver(st.w); SFX.pop(0); burst(x + 0.5, y + 0.6, 5, ['#5b6470', '#ffd25a'], 1.8); return true;
  }
  // where a thing on a belt is, in tiles: along the middle, round the corner if it came in from the side
  function onBelt(o, q) {
    const out = wayOut(o, q), [ix, iy] = WAYS[q.d === turned(out) ? out : q.d], [ox, oy] = WAYS[out], k = q.at, a = (1 - k) * (1 - k) * 0.5, b = k * k * 0.5; return [o.x + 0.5 - ix * a + ox * b, o.y + 0.5 - iy * a + oy * b];
  }
  // a tap on something on a belt: into the bag
  function takeOffBelt(wx, wy) {
    let best = null, near = 0.48; const w = st.w;
    for (const o of w.belts) if (Math.abs(o.x + 0.5 - wx) < 1.6 && Math.abs(o.y + 0.5 - wy) < 1.6) for (const q of o.on) { const [x, y] = onBelt(o, q), d = dist(x, y - 0.1, wx, wy); if (d < near) { near = d; best = { q, x, y, take: () => o.on.splice(o.on.indexOf(q), 1) }; } }
    if (!best) return false; best.take(); SFX.pick(); gainAll(best.q, best.x, best.y - 0.1); return true;
  }

  /* ---------- the world going on by itself ---------- */
  function tick(dt) {
    const w = st.w, t = (w.t += dt), p = st.p;
    // things growing, rotting, coming and going
    for (let i = 0; i < w.cells.length; i++) {
      const o = w.cells[i]; if (!o) continue;
      if (o.shake > 0) o.shake = Math.max(0, o.shake - dt * 2.5);
      if (o.wiggle > 0) o.wiggle = Math.max(0, o.wiggle - dt);
      if (o.k === 'sapling' && t - o.born >= SAPLING_GROW) {
        if (Math.floor(p.x) === o.x && Math.floor(p.y) === o.y) continue;   // not while he's standing on it
        w.cells[i] = { k: 'tree', x: o.x, y: o.y, hp: 4, v: Math.random() < 0.3 ? 1 : 0 }; burst(o.x + 0.5, o.y + 0.2, 12, ['#46a044', '#5cb954'], 2);
      } else if (o.k === 'stump' && t - o.born >= STUMP_ROT) w.cells[i] = null;
      else if (o.k === 'grass' && t - o.born > o.life) w.cells[i] = null;
      else if (o.fall != null) {
        o.fall += dt * 1.6;
        if (o.fall >= 1 && !o.landed) {
          o.landed = true; SFX.crack(); st.shake = 0.25; say('timber');
          const lx = o.x + 0.5 + o.fallDir * 1.1, ly = o.y + 0.75;
          burst(lx, ly, 16, ['#46a044', '#5cb954', '#7a4f2a'], 3, 'leaf');
          st.fx.push({ kind: 'log', x: lx, y: ly, life: 0.5, gives: ['log', 'sapling'], done: () => { fly('log', lx, ly - 0.2); fly('sapling', lx, ly - 0.2, 180); } });
          w.cells[i] = { k: 'stump', x: o.x, y: o.y, born: t };
        }
      }
    }
    const count = k => { let n = 0; for (const o of w.cells) if (o && o.k === k) n++; return n; };
    const building = p.task && p.task.kind === 'build' ? p.task : null, randomSpot = ok => { for (let k = 0; k < 30; k++) { const x = 3 + Math.floor(Math.random() * (W - 6)), y = 3 + Math.floor(Math.random() * (H - 6)); if (ok(x, y) && !(building && inRect(x, y, building.rect))) return [x, y]; } return null; };
    const tm = st.timers;
    if ((tm.grass -= dt) <= 0) { tm.grass = 3; if (count('grass') < 70) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'grass', x: s[0], y: s[1], born: t, life: rnd(1050, 1350) }; } }
    if ((tm.flower -= dt) <= 0) { tm.flower = 9; if (count('flower') < 45) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'flower', x: s[0], y: s[1], v: Math.floor(Math.random() * 6), born: t }; } }
    if ((tm.rock -= dt) <= 0) { tm.rock = 40; if (count('rock') < 28) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'rock', x: s[0], y: s[1], hp: 3 }; } }
    if ((tm.tree -= dt) <= 0) { tm.tree = 30; if (count('tree') + count('sapling') < 80) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'sapling', x: s[0], y: s[1], born: t }; } }
    // picking up things put down, by walking over them
    for (let i = st.drops.length - 1; i >= 0; i--) { const d = st.drops[i]; if (t - d.born > 1.5 && dist(d.x, d.y, p.x, p.y) < 0.5) { st.drops.splice(i, 1); fly(d.item, d.x, d.y - 0.2); SFX.pick(); } }
    runBelts(w, dt, (q, o) => { o.shake = 1; gainAll(q, o.x + o.w / 2, o.y + 0.4); });
    liveOn(w, dt); peopleNews();
    for (const o of w.makers) {
      const seen = inView(o.x + o.w / 2, o.y + o.h / 2);
      if (o.made) { o.made = false; if (seen) { SFX.pop(0); burst(o.stubs[0].x + 0.5, o.stubs[0].y + 0.4, 5, ['#fff6c8', '#c9a06a'], 1.6); } }
      if (o.began) { o.began = false; if (seen) { const { works } = kindOfBuild(o), parts = [...o.load.parts].sort((a, b) => b - a), key = works === 'combine' ? partsKey(parts) : works + parts[0]; SFX.pick(); if (LINES[key] && (w.saidSums[key] || 0) < 3) { w.saidSums[key] = (w.saidSums[key] || 0) + 1; say(key, true); } } }   // the amounts, out loud the first few times
      if (o.no && o.no.at === w.t) { if (seen) { SFX.boing(); if (o.no.first) { const makes = kindOfBuild(o).makes; if (o.no.why === 'much') say('tooMany', true); else if (makes && makes.inputs[o.no.item]) say('please' + makes.inputs[o.no.item], true); } } }
    }
    updateMan(dt);
    if (st.o.wolves !== false) updateWolves(dt); else st.wolves = [];
    if (st.o.troll !== false) updateTroll(dt);
    // particles and effects
    for (let i = st.parts.length - 1; i >= 0; i--) { const q = st.parts[i]; q.life -= dt; if (q.life <= 0) { st.parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 14 * dt; if (q.z < 0) { q.z = 0; q.vz *= -0.3; q.vx *= 0.6; q.vy *= 0.6; } q.r += dt * 6; }
    for (let i = st.fx.length - 1; i >= 0; i--) { const f = st.fx[i]; f.life -= dt; if (f.life <= 0) { st.fx.splice(i, 1); f.done && f.done(); } }
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt);
    if ((st.saveT += dt) > 10) { st.saveT = 0; save(); }
  }

  // what has just happened to the people, seen and heard
  function peopleNews() {
    const w = st.w; for (const o of w.homes) {
      const h = o.home, x = o.x + o.w / 2, y = o.y + o.h, seen = inView(x, y - 1);
      if (h.got) { if (seen) { SFX.pop(2); SFX.pop(4); burst(x, o.y + 0.4, 6 * h.got, ['#ffe27a', '#dd9136'], 2); } o.wiggle = 0.35; h.got = 0; }
      if (o.no && o.no.at === w.t && seen) { SFX.boing(); o.wiggle = 0.5; if (o.no.first && o.no.why === 'much') say('tooMany', true); }   // a bundle with more than they'd like
      if (!h.news) continue; h.news = false; if (!seen) continue;
      if (h.phase === 'walk') say('hello', true); else if (h.phase === 'want') { if (h.want.pie) say('wishPie', true); else say('wish' + h.want.loaf, true); SFX.pop(3); }
      else if (h.phase === 'eat') { say('yum', true); SFX.tada(); burst(x, y - 0.6, 26, FLOWER_COLS, 4, 'petal'); } else if (h.phase === 'happy') { SFX.pop(5); burst(x, y - 1, 18, ['#ffe27a', '#fff6c8', '#ffb347'], 3, 'spark'); save(); }
    }
    const g = w.guest; if (g) { const spot = blocked(Math.floor(g.x), Math.floor(g.y)) ? freeNear(Math.floor(g.x), Math.floor(g.y), 9, (x, y) => !blocked(x, y) && !blocked(x - 1, y) && !blocked(x + 1, y)) : null; if (spot) { g.x = spot[0] + 0.5; g.y = spot[1] + 0.6; } if (g.news) { g.news = false; if (inView(g.x, g.y)) say('guest'); } }
    if (w.opened) { giveNew(w.opened); w.opened = null; }
  }
  // something new for the build menu: its picture pops up, then goes down into the build button, which beats until it's looked at
  function giveNew(ids) {
    const mine = st, el = document.createElement('div'), sl = st.bldBtn.getBoundingClientRect(), br = st.box.getBoundingClientRect(); el.className = 'newGift'; el.innerHTML = ids.map(id => `<img alt="" src="${buildIcon(BUILDS.findIndex(b => b.id === id))}">`).join(''); st.box.appendChild(el); SFX.tada(); say('fresh', true); showInv(); save();
    const done = () => { el.remove(); if (st === mine) { st.bldBtn.classList.add('fresh'); SFX.pop(3); } }, to = `translate(${sl.left - br.left + sl.width / 2 - br.width / 2}px,${sl.top - br.top - br.height * 0.3}px) translate(-50%,-30%) scale(.12)`;
    try { el.animate([{ transform: 'translate(-50%,0) scale(0)' }, { transform: 'translate(-50%,0) scale(1.15)', offset: 0.1 }, { transform: 'translate(-50%,0) scale(1)', offset: 0.16 }, { transform: 'translate(-50%,0) scale(1)', offset: 0.78 }, { transform: to }], { duration: 3000, easing: 'ease-in-out', fill: 'both' }).onfinish = done; } catch (e) { setTimeout(done, 2500); }
  }
  // the small picture of something worth doing next
  function showGoal() {
    if (st.goalAt > st.w.t && st.goalAt - st.w.t < 1) return; st.goalAt = st.w.t + 0.7; const goal = nextGoal(st.w), key = !goal ? '' : goal.build || 'feed' + goal.feed.x + ',' + goal.feed.y; st.goal = goal; st.goalEl.classList.toggle('on', !!goal); if (!goal || key === st.goalKey) return; st.goalKey = key;
    const c = st.goalEl.firstChild.getContext('2d'); c.clearRect(0, 0, 168, 168); if (goal.build) { const v = BUILDS.findIndex(b => b.id === goal.build), [w, h] = BUILDS[v].size, k = Math.min(140 / w, 140 / h); drawBuild(c, 84, 84 + h * k / 2, k, { v }, 0.3); } else { drawBuild(c, 62, 150, 48, { v: HOUSE }, 0.3); drawItem(c, 'loaf', 122, 62, 84); }
  }
  function onGoalDown(e) {
    if (!st || st.paused || !st.goal) return; e.preventDefault(); const el = st.goalEl; el.style.scale = 0.9;
    track(e.pointerId, () => {}, ev => { el.style.scale = ''; if (!ev || st.paused || !st.goal) return; if (st.goal.build) goToMenu(st.goal.build); else { const h = st.goal.feed.home; st.goal.feed.wiggle = 0.7; SFX.pop(3); if (h.want) say(h.want.loaf > (h.have.loaf || 0) ? 'wish' + h.want.loaf : 'wishPie', true); } });
  }
  // the build menu, open at one of its cards
  function goToMenu(id) { planBack(); const b = BUILDS.findIndex(x => x.id === id), at = GROUPS.findIndex(g => g.has.includes(b)); SFX.pick(); menuOpen(true); showGroup(at); const cd = st.menu.querySelector(`.bcard[data-b="${b}"]`); cd.classList.add('fresh'); }

  function walkPath(dt, speed) {
    const p = st.p; if (!p.path || !p.path.length) return false;
    const [tx, ty] = p.path[0], d = dist(p.x, p.y, tx, ty), step = speed * dt;
    if (d <= step) { p.x = tx; p.y = ty; p.path.shift(); }
    else { const dx = (tx - p.x) / d, dy = (ty - p.y) / d; p.x += dx * step; p.y += dy * step; faceTo(p, dx, dy); }
    p.moving = true; return true;
  }
  function faceTo(p, dx, dy) { p.face = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
  const TOOL_FOR = { tree: 'axe', rock: 'pick', mount: 'pick', grass: 'scythe', flower: 'hand' };

  function updateMan(dt) {
    const p = st.p, w = st.w;
    p.moving = false;
    p.flinch = Math.max(0, p.flinch - dt); p.atkT -= dt;
    if (p.swing > 0) { const before = p.swing; p.swing = Math.max(0, p.swing - dt / 0.38); if (before > 0.45 && p.swing <= 0.45 && p.onHit) { const f = p.onHit; p.onHit = null; f(); } }
    if (p.spin > 0) { const before = p.spin; p.spin = Math.max(0, p.spin - dt / 0.7); if (before > 0.5 && p.spin <= 0.5 && p.onHit) { const f = p.onHit; p.onHit = null; f(); } }
    // scared by the troll: run away from the mountains until they're out of view
    if (p.scared > 0) {
      p.scared -= dt; p.tool = 'hand';
      if (!p.path || !p.path.length) {   // the nearest place well away from the mountains, round trees and rocks
        const md = (x, y) => st.md[Math.floor(y) * W + Math.floor(x)], want = Math.max(9, md(p.x, p.y) + 4);
        const path = findPath(p.x, p.y, (x, y) => md(x, y) >= want, (x, y) => Math.max(0, want - md(x, y)), 12000);
        p.path = path && path.length ? path : null;
      }
      walkPath(dt, SPEED * 1.45); p.walkT += dt * 1.4;
      if ((st.viewT = (st.viewT || 0) - dt) <= 0) { st.viewT = 0.2; if (!mountainsInView() || p.scared < 2) { p.scared = 0; p.path = null; } }
      if (p.scared <= 0) { p.scared = 0; p.path = null; }
      follow(); return;
    }
    // a wolf close by: swing the sword at it (unless already doing the big attack)
    const near = st.wolves.filter(x => x.dying == null && x.fade == null).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
    const task = p.task;
    if (near && dist(near.x, near.y, p.x, p.y) < 1.5 && !(task && task.kind === 'big') && p.swing <= 0 && p.spin <= 0 && p.atkT <= 0) {
      p.tool = 'sword'; faceTo(p, near.x - p.x, near.y - p.y); p.swing = 1; p.atkT = 0.55;
      p.onHit = () => { if (near.dying == null && dist(near.x, near.y, p.x, p.y) < 1.8) hitWolf(near, 1, 0.55, 0); };
    }
    if (!task) { if (p.swing <= 0 && p.spin <= 0 && !near) p.tool = 'hand'; follow(); return; }
    // the finger is held on the ground: the place under it moves with the screen
    if (task.kind === 'go' && st.held && !st.held.sweep && !st.held.took) { const wx = (st.held.sx + st.cam.x) / st.ts, wy = (st.held.sy + st.cam.y) / st.ts, gx = Math.floor(wx), gy = Math.floor(wy);
      task.x = wx; task.y = wy; if (gx !== task.gx || gy !== task.gy) { task.gx = gx; task.gy = gy; p.path = null; } }
    p.repath = (p.repath || 0) - dt;
    if (task.kind === 'go') {
      if (!p.path && p.repath <= 0) {
        p.repath = 0.25;
        const tx = clamp(task.x, 0.1, W - 0.1), ty = clamp(task.y, 0.1, H - 0.1);
        if (blockedAt(tx, ty)) p.path = pathNear(p.x, p.y, tx, ty, 1.0) || pathNear(p.x, p.y, tx, ty, 2.2) || [];   // something solid there: as close as he can get
        else { p.path = pathTo(p.x, p.y, tx, ty) || []; if (p.path.length) p.path[p.path.length - 1] = [tx, ty]; }
      }
      if (!walkPath(dt, SPEED) && p.path && !p.path.length) { if (!st.held) p.task = null; p.path = null; }
      p.walkT += dt; follow(); return;
    }
    if (task.kind === 'place') {   // walk over to where it was dragged, then put it there
      const onIt = Math.floor(p.x) === task.tx && Math.floor(p.y) === task.ty;
      const close = Math.max(Math.abs(Math.floor(p.x) - task.tx), Math.abs(Math.floor(p.y) - task.ty)) <= 1 && dist(p.x, p.y, task.x, task.y) < 1.6 && !(onIt && task.item === 'sapling');
      if (close) {
        p.path = null; faceTo(p, task.x - p.x, task.y - p.y); p.tool = 'hand';
        if (p.swing <= 0) { p.swing = 1; p.onHit = () => { dropItem(task.item, task.x, task.y); if (p.task === task) p.task = null; }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3;
          const path = task.item === 'sapling' || blocked(task.tx, task.ty) ? pathNextTo(p.x, p.y, task.tx, task.ty) : pathNear(p.x, p.y, task.x, task.y, 0.9);
          p.path = path || [];
          if (!path) p.task = null;
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'build') {
      if (!st.w.waiting.includes(task.b)) { p.task = null; follow(); return; }
      if (inTheWay(task.rect).length) { p.task = null; openPlan(task.b, task.rect); follow(); return; }   // something's there now: choose again
      if (beside(p, task.rect)) {
        p.path = null; faceTo(p, task.x - p.x, task.y - p.y); p.tool = 'hammer';
        if (p.swing <= 0 && (p.workT -= dt) <= 0) {
          p.workT = 0.15; p.swing = 1;
          p.onHit = () => {
            if (p.task !== task) return;
            task.hits++; SFX.chop(); burst(task.x, task.y + 0.2, 6, ['#c9a06a', '#8a5a2e', '#b3b0ab'], 2);
            if (task.hits >= 3) { p.task = null; putUp(task.b, task.rect); }
          };
        }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3;
          const path = pathBeside(p.x, p.y, task.rect);
          p.path = path || [];
          if (!path) { p.task = null; SFX.chop(); putUp(task.b, task.rect); }   // he can't get there: it goes up anyway
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'smash') {   // walk up to a building and smash it with the sledgehammer
      const o = task.obj;
      if (w.cells[o.y * W + o.x] !== o) { p.task = null; follow(); return; }
      if (beside(p, o)) {
        p.path = null; faceTo(p, o.x + o.w / 2 - p.x, o.y + o.h / 2 - p.y); p.tool = 'sledge';
        if (p.swing <= 0 && (p.workT -= dt) <= 0) { p.workT = 0.3; p.swing = 1; p.onHit = () => { if (p.task === task) smashHit(o, task); }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3; const path = pathBeside(p.x, p.y, o);
          p.path = path || []; if (!path) { p.task = null; takeDown(o); }   // can't be reached: it comes down all the same
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'big') {
      const wf = task.wolf;
      if (wf.dying != null || wf.fade != null || !st.wolves.includes(wf)) { p.task = null; follow(); return; }
      if (dist(wf.x, wf.y, p.x, p.y) <= 1.35) {
        p.path = null; faceTo(p, wf.x - p.x, wf.y - p.y);
        if (p.spin <= 0 && p.swing <= 0) { p.tool = 'sword'; p.spin = 1; p.onHit = () => { for (const x of st.wolves) if (x.dying == null && x.fade == null && dist(x.x, x.y, p.x, p.y) < 1.9) hitWolf(x, 2, 1.1, 3); SFX.bonk(); say('bonk'); st.shake = 0.15; p.task = null; }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) { p.repath = 0.3; p.path = pathNear(p.x, p.y, wf.x, wf.y, 1.1, 5000) || []; }
        walkPath(dt, SPEED * 1.1); p.walkT += dt;
      }
      follow(); return;
    }
    // work: walk up to it, then use the right tool on it
    const o = task.obj;
    const gone = task.drop ? !st.drops.includes(o) : o.k === 'mount' ? false : w.cells[o.y * W + o.x] !== o || o.fall != null;
    if (gone) { p.task = null; p.path = null; follow(); return; }
    const ox = task.drop ? o.x : o.x + 0.5, oy = task.drop ? o.y : o.y + 0.5;
    if (task.drop) {   // something put down: walk onto it and pick it up
      if (dist(ox, oy, p.x, p.y) < 0.45) { st.drops.splice(st.drops.indexOf(o), 1); fly(o.item, o.x, o.y - 0.2); SFX.pick(); p.task = null; follow(); return; }
      if ((!p.path || !p.path.length) && p.repath <= 0) { p.repath = 0.3;
        p.path = pathTo(p.x, p.y, o.x, o.y) || []; if (!blockedAt(o.x, o.y)) p.path.push([o.x, o.y]); }
      walkPath(dt, SPEED); p.walkT += dt; follow(); return;
    }
    const solid = o.k === 'tree' || o.k === 'rock' || o.k === 'mount';
    const close = solid ? Math.max(Math.abs(Math.floor(p.x) - o.x), Math.abs(Math.floor(p.y) - o.y)) <= 1 && dist(ox, oy, p.x, p.y) < 1.6 : dist(ox, oy, p.x, p.y) < 0.95;
    if (!close) {
      if ((!p.path || !p.path.length) && p.repath <= 0) {
        p.repath = 0.3;
        const path = solid ? pathNextTo(p.x, p.y, o.x, o.y) : pathTo(p.x, p.y, o.x + 0.5, o.y + 0.75);
        p.path = path || [];
        if (!solid && p.path.length) p.path[p.path.length - 1] = [o.x + 0.5, o.y + 0.75];
        if (!path) { p.task = null; }
      }
      walkPath(dt, SPEED); p.walkT += dt; follow(); return;
    }
    p.path = null; faceTo(p, ox - p.x, oy - p.y); p.tool = TOOL_FOR[o.k] || 'hand';
    if (p.swing <= 0 && p.spin <= 0 && (p.workT -= dt) <= 0) {
      p.workT = o.k === 'flower' ? 0.1 : 0.12; p.swing = 1; task.hits = (task.hits || 0) + 1;
      p.onHit = () => hitThing(o);
    }
    follow();
  }

  function hitThing(o) {
    const w = st.w, p = st.p;
    if (o.k === 'mount') {
      SFX.clink(); burst(o.x + 0.5, o.y + 0.7, 8, ['#ffe27a', '#fff6c8', '#ffb347'], 3, 'spark');
      p.hits = (p.hits || 0) + 1;
      if (p.hits % 3 === 0) { say('clink'); fly('stone', o.x + 0.5, o.y + 0.5); if (!st.held && p.task && p.task.obj && p.task.obj.k === 'mount') p.task = null; }   // a tap: until a stone comes out
      if (!st.troll) st.edgeT += 2;   // mining the mountain brings the troll sooner
      return;
    }
    if (w.cells[o.y * W + o.x] !== o) return;
    if (o.k === 'tree') {
      o.hp--; o.shake = 0.6; SFX.chop(); burst(o.x + 0.5, o.y + 0.5, 5, ['#c9a06a', '#8a5a2e'], 2.2); burst(o.x + 0.5, o.y - 0.7, 4, ['#46a044', '#5cb954'], 1.5, 'leaf');
      if (o.hp === 3) say('chop');
      if (o.hp <= 0) { o.fall = 0; o.fallDir = p.x <= o.x + 0.5 ? 1 : -1; SFX.timber(); p.task = null; }
    } else if (o.k === 'rock') {
      o.hp--; o.shake = 0.5; SFX.clink(); burst(o.x + 0.5, o.y + 0.6, 6, ['#8d8a86', '#b3b0ab'], 2.5);
      if (o.hp <= 0) {
        w.cells[o.y * W + o.x] = null; SFX.crack(); say('smash'); p.task = null;
        for (let i = 0; i < 3; i++) {   // three pieces pop out, then go into the bag one after the other
          const a = -Math.PI / 2 + (i - 1) * 0.9, x = o.x + 0.5 + Math.cos(a) * 0.5, y = o.y + 0.6 + Math.sin(a) * 0.2;
          st.fx.push({ kind: 'piece', x, y, x0: o.x + 0.5, y0: o.y + 0.6, life: 0.35 + i * 0.18, max: 0.35 + i * 0.18, gives: ['stone'], done: () => { SFX.pop(i); fly('stone', x, y - 0.2); } });
        }
      }
    } else if (o.k === 'grass') {
      SFX.swish(); say('swish'); w.cells[o.y * W + o.x] = null; burst(o.x + 0.5, o.y + 0.6, 14, ['#3f9a35', '#5cb954', '#8fd068'], 3, 'leaf');
      fly('fiber', o.x + 0.5, o.y + 0.5); p.task = null;
    } else if (o.k === 'flower') {
      SFX.pick(); w.cells[o.y * W + o.x] = null; burst(o.x + 0.5, o.y + 0.4, 6, [FLOWER_COLS[o.v % FLOWER_COLS.length]], 1.5, 'petal');
      fly('flower', o.x + 0.5, o.y + 0.4); p.task = null;
    }
  }

  // a hit with the sledgehammer; the third one bursts the building into what it was made of, which flies back into the bag
  function smashHit(o, task) {
    const cx = o.x + o.w / 2, cy = o.y + o.h - 0.4;
    task.hits++; o.shake = 0.8; SFX.whack(); SFX.stomp(); st.shake = 0.15;
    burst(cx, cy, 8, ['#c9a06a', '#8a5a2e', '#b3b0ab'], 2.5);
    if (task.hits >= 3) { st.p.task = null; takeDown(o); }
  }
  function takeDown(o) {
    const w = st.w, b = BUILDS[o.v] || BUILDS[0], cx = o.x + o.w / 2, cy = o.y + o.h - 0.4;
    for (const [x, y] of squares(o)) w.cells[y * W + x] = null; smashMode(false);
    SFX.crack(); SFX.poof(); say('boom', true); st.shake = 0.5;
    burst(cx, cy - 0.3, 26, ['#c9a06a', '#8a5a2e', '#b3b0ab', '#e6e6e6'], 4.5); burst(cx, cy - 0.3, 14, ['#ffe27a', '#fff6c8', '#ffb347'], 4, 'spark');
    // every piece it was built from pops out in a ring, then they go into the bag one after the other
    lookOver(w); const pieces = inside(o); for (const [it, n] of Object.entries(b.cost)) for (let k = 0; k < n; k++) pieces.push(it);
    pieces.forEach((it, k) => {
      const a = (k / pieces.length) * Math.PI * 2 + Math.random() * 0.4, r = rnd(0.7, 1.3), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6, life = 0.6 + k * 0.14;
      st.fx.push({ kind: 'piece', item: it, x, y, x0: cx, y0: cy - 0.2, life, max: life, gives: [it], done: () => { SFX.pop(k % 6); fly(it, x, y - 0.2); } });
    });
    save();
  }

  /* ---------- wolves ---------- */
  function updateWolves(dt) {
    const w = st.w, p = st.p;
    if (w.t >= st.wolfNext) {
      st.wolfNext = w.t + rnd(40, 75);
      if (st.wolves.filter(x => x.dying == null && x.fade == null).length < 2) {
        for (let k = 0; k < 40; k++) {
          const a = Math.random() * Math.PI * 2, r = rnd(10, 15), x = Math.floor(p.x + Math.cos(a) * r), y = Math.floor(p.y + Math.sin(a) * r);
          if (!inWorld(x, y) || blockedAt(x + 0.5, y + 0.5) || !pathNear(x + 0.5, y + 0.5, p.x, p.y, 1.2, 5000)) continue;
          st.wolves.push({ id: st.nextId++, x: x + 0.5, y: y + 0.5, hp: 5, face: 1, path: null, repath: 0, lunge: 0, lungeT: 1, stun: 0, flash: 0, moving: false, kb: [0, 0], dying: null });
          SFX.growl(); break;
        }
      }
    }
    for (let i = st.wolves.length - 1; i >= 0; i--) {
      const f = st.wolves[i];
      f.flash = Math.max(0, f.flash - dt * 4); f.lunge = Math.max(0, f.lunge - dt * 3); f.moving = false;
      if (f.dying != null) { f.dying += dt * 1.6; if (f.dying >= 1) { st.wolves.splice(i, 1); burst(f.x, f.y - 0.3, 18, ['#e8e8ea', '#cfd2d6', '#ffffff'], 2.5); SFX.poof(); say('poof'); fly('pelt', f.x, f.y - 0.3); } continue; }
      // knocked back
      if (f.kb[0] || f.kb[1]) { const nx = f.x + f.kb[0] * dt * 6, ny = f.y + f.kb[1] * dt * 6; if (!blockedAt(nx, ny)) { f.x = nx; f.y = ny; } f.kb[0] *= 0.82; f.kb[1] *= 0.82; if (Math.hypot(...f.kb) < 0.02) f.kb = [0, 0]; }
      if (f.stun > 0) { f.stun -= dt; continue; }
      const d = dist(f.x, f.y, p.x, p.y);
      // a stunned wolf he's walked away from: it runs off the other way, fades out and is gone (no pelt)
      if (f.wary && f.fade == null && d > 2.6) { f.fade = 1; f.path = null; SFX.yelp(); }
      if (f.fade != null) {
        if (!f.path) { const want = Math.max(13, d + 8), cx = Math.floor(p.x), cy = Math.floor(p.y);
          f.path = findPath(f.x, f.y, (x, y) => dist(x, y, cx, cy) >= want, (x, y) => Math.max(0, want - dist(x, y, cx, cy)), 4000) || []; }
        if (f.path.length) { const [tx, ty] = f.path[0], dd = dist(f.x, f.y, tx, ty), step = WOLF_SPEED * 1.5 * dt; f.face = tx < f.x ? -1 : 1;
          if (dd <= step) { f.x = tx; f.y = ty; f.path.shift(); } else { f.x += (tx - f.x) / dd * step; f.y += (ty - f.y) / dd * step; } f.moving = true; }
        f.runT = (f.runT || 0) + dt;
        if (f.runT > 2.5 || !f.path.length) f.fade -= dt * 1.2;
        if (f.fade <= 0) st.wolves.splice(i, 1);
        continue;
      }
      f.face = p.x < f.x ? -1 : 1;
      if (d > 1.0) {
        f.repath -= dt;
        if ((!f.path || !f.path.length || f.repath <= 0)) { f.repath = 0.6; f.path = pathNear(f.x, f.y, p.x, p.y, 0.9, 5000) || []; if (!f.path.length) f.path.push([p.x, p.y]); }
        const [tx, ty] = f.path[0], dd = dist(f.x, f.y, tx, ty), step = WOLF_SPEED * dt;
        if (dd <= step) { f.x = tx; f.y = ty; f.path.shift(); } else { f.x += (tx - f.x) / dd * step; f.y += (ty - f.y) / dd * step; }
        f.moving = true;
      } else if ((f.lungeT -= dt) <= 0) {   // a snap at him: he flinches and gets nudged
        f.lungeT = 1.4; f.lunge = 1; SFX.growl();
        setTimeout(() => { if (!st || p.scared > 0) return; p.flinch = 0.3; const a = Math.atan2(p.y - f.y, p.x - f.x), nx = p.x + Math.cos(a) * 0.3, ny = p.y + Math.sin(a) * 0.3; if (!blockedAt(nx, ny)) { p.x = nx; p.y = ny; } }, 150);
      }
    }
  }
  function hitWolf(f, dmg, kb, stun) {
    const p = st.p, a = Math.atan2(f.y - p.y, f.x - p.x);
    f.hp -= dmg; f.flash = 1; f.kb = [Math.cos(a) * kb, Math.sin(a) * kb]; f.path = null; f.lungeT = 1.2;
    if (stun) { f.stun = stun; f.wary = true; }   // stunned: if he walks away from it now, it runs off
    SFX.whack(); SFX.yelp(); burst(f.x, f.y - 0.4, 6, ['#ffffff', '#cfd2d6'], 2);
    if (f.hp <= 0) f.dying = 0;
  }

  /* ---------- the troll ---------- */
  function mountainsInView() {
    const x0 = Math.floor(st.cam.x / st.ts), y0 = Math.floor(st.cam.y / st.ts), x1 = Math.ceil((st.cam.x + st.vw) / st.ts), y1 = Math.ceil((st.cam.y + st.vh) / st.ts);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (isMount(x, y)) return true;
    return false;
  }
  function updateTroll(dt) {
    const p = st.p, w = st.w, tr = st.troll;
    if (!tr) {
      const near = st.md[Math.floor(p.y) * W + Math.floor(p.x)] <= 3;
      st.edgeT = near && p.scared <= 0 ? st.edgeT + dt : Math.max(0, st.edgeT - dt * 2);
      if (st.edgeT <= 0) st.trollDue = rnd(6, 12);   // a new random wait each time he comes back to the mountains
      if (st.edgeT >= st.trollDue && w.t >= st.trollReady) {
        // come down from the mountain tile in view furthest from him (but not too far)
        let best = null, bd = -1;
        const x0 = Math.floor(st.cam.x / st.ts), y0 = Math.floor(st.cam.y / st.ts), x1 = Math.ceil((st.cam.x + st.vw) / st.ts), y1 = Math.ceil((st.cam.y + st.vh) / st.ts);
        for (let y = y0 + 1; y < y1 - 1; y++) for (let x = x0 + 1; x < x1 - 1; x++) if (isMount(x, y) && inWorld(x, y)) { const d = dist(x, y, p.x, p.y); if (d < 9 && d > bd) { bd = d; best = [x + 0.5, y + 0.5]; } }
        if (best) { st.troll = { x: best[0], y: best[1], hx: best[0], hy: best[1], state: 'come', face: 1, moving: false, alpha: 0, t: 0, stepT: 0 }; say('troll'); }
        st.edgeT = 0;
      }
      return;
    }
    tr.t += dt; tr.moving = false;
    if (tr.state === 'come') {
      tr.alpha = Math.min(1, tr.alpha + dt * 2);
      const d = dist(tr.x, tr.y, p.x, p.y); tr.face = p.x < tr.x ? -1 : 1;
      if (d > 2.1 && tr.t < 9) { tr.x += (p.x - tr.x) / d * TROLL_SPEED * dt; tr.y += (p.y - tr.y) / d * TROLL_SPEED * dt; tr.moving = true;
        if ((tr.stepT -= dt) <= 0) { tr.stepT = 0.45; SFX.stomp(); st.shake = Math.max(st.shake, 0.08); } }
      else { tr.state = 'roar'; tr.t = 0; SFX.roar(); st.shake = 1.2; p.scared = 8; if (p.task && p.task.kind !== 'build') p.task = null; p.path = null; p.swing = 0; p.spin = 0; say('run'); }
    } else if (tr.state === 'roar') {
      if (tr.t > 1.7) { tr.state = 'go'; tr.t = 0; }
    } else {
      const d = dist(tr.x, tr.y, tr.hx, tr.hy); tr.face = tr.hx < tr.x ? -1 : 1;
      if (d > 0.2) { tr.x += (tr.hx - tr.x) / d * TROLL_SPEED * dt; tr.y += (tr.hy - tr.y) / d * TROLL_SPEED * dt; tr.moving = true; }
      else tr.alpha -= dt * 1.5;
      if (tr.alpha <= 0 || tr.t > 10) { st.troll = null; st.trollReady = w.t + 45; }
    }
  }

  /* ---------- belts, drawn ---------- */
  // one tile of belt coming in one way and going out another, with its arrows a little way along. Each is drawn once and kept
  const BELT_FRAMES = 12;
  function beltPicture(way, out, frame) {
    const key = ['belt', way, out, frame].join(); if (st.tints[key]) return st.tints[key];
    const s = st.ts, t = document.createElement('canvas'); t.width = t.height = Math.ceil(s * st.dpr); const c = t.getContext('2d'); c.scale(t.width / s, t.height / s);
    const [ix, iy] = WAYS[way], [ox, oy] = WAYS[out], at = k => { if (k < 0) return [(0.5 + ix * (k - 0.5)) * s, (0.5 + iy * (k - 0.5)) * s]; if (k > 1) return [(0.5 + ox * (k - 0.5)) * s, (0.5 + oy * (k - 0.5)) * s]; const a = (1 - k) * (1 - k) * 0.5, b = k * k * 0.5; return [(0.5 - ix * a + ox * b) * s, (0.5 - iy * a + oy * b) * s]; };
    const strip = (wide, colour) => { c.strokeStyle = colour; c.lineWidth = wide * s; c.beginPath(); c.moveTo((0.5 - ix * 0.52) * s, (0.5 - iy * 0.52) * s); if (way === out) c.lineTo((0.5 + ox * 0.52) * s, (0.5 + oy * 0.52) * s); else c.quadraticCurveTo(s / 2, s / 2, (0.5 + ox * 0.52) * s, (0.5 + oy * 0.52) * s); c.stroke(); };
    strip(0.82, 'rgba(30,45,20,.28)'); strip(0.76, '#8a5a2e'); strip(0.68, '#b98a52'); strip(0.56, '#4b525c'); strip(0.48, '#59616d');
    c.strokeStyle = '#ffd25a'; c.lineWidth = s * 0.065; c.lineCap = c.lineJoin = 'round';
    for (let i = -1; i < 3; i++) { const k = (i + frame / BELT_FRAMES) / 2, [x, y] = at(k), [x2, y2] = at(k + 0.01), a = Math.atan2(y2 - y, x2 - x); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-s * 0.06, -s * 0.12); c.lineTo(s * 0.06, 0); c.lineTo(-s * 0.06, s * 0.12); c.stroke(); c.restore(); }
    return (st.tints[key] = t);
  }
  // no belts yet: a hand shows how one's drawn, from a mill if there's one on the screen
  // no belt drawn yet: a hand shows how, on a building that's waiting for one
  function beltHint(c, s, now) {
    const w = st.w; if (w.beltDrawn || st.line || st.smashing || now % 7 > 2.6) return; const q = w.makers.flatMap(o => o.stubs).find(q => q.end === 'open' && inView(q.x, q.y) && inView(q.x + WAYS[q.v][0] * 4, q.y + WAYS[q.v][1] * 4)); if (!q) return;
    const [dx, dy] = WAYS[q.v], k = (now % 7) / 2.6, along = EASE(clamp((k - 0.12) / 0.6, 0, 1)) * 2.6, fade = Math.min(1, k * 8, (1 - k) * 6);
    c.globalAlpha = 0.7 * fade; for (let i = 1; i <= Math.ceil(along); i++) c.drawImage(beltPicture(q.v, q.v, 0), (q.x + dx * i) * s, (q.y + dy * i) * s, s + 0.5, s + 0.5); c.globalAlpha = fade; drawHand(c, (q.x + 0.5 + dx * (0.86 + along)) * s, (q.y + 0.5 + dy * (0.86 + along)) * s, s * 1.1); c.globalAlpha = 1;
  }
  // the end of a belt: a big arrow that beats, to take hold of. One that has arrived somewhere only has a small dot
  function drawHandles(c, s, now, x0, y0, x1, y1) {
    const L = st.line && st.line.moved ? st.line.path[st.line.path.length - 1] : null;
    for (const o of st.w.belts) {
      if (!o.end || o.x < x0 || o.x >= x1 || o.y < y0 || o.y >= y1) continue; const [x, y] = handleAt(o);
      if (o.end === 'met') { if (o.on.some(q => q.at > 0.25)) continue; circle(c, x * s, y * s, s * 0.13, OUTLINE); circle(c, x * s, y * s, s * 0.095, '#ffd84a'); continue; }
      const held = L && L[0] === o.x && L[1] === o.y, k = held ? 1.15 : 1 + Math.sin(now * 4.5) * 0.1; c.save(); c.translate(x * s, y * s); c.rotate(Math.PI / 2 * o.v); c.scale(k * s, k * s);
      circle(c, 0, 0, 0.35, OUTLINE); circle(c, 0, 0, 0.31, held ? '#fff' : '#ffd84a'); shape(c, 'M-.16 -.07 H.01 V-.18 L.21 0 L.01 .18 V.07 H-.16 Z', '#e2572e', OUTLINE, 0.035); c.restore();
    }
  }
  /* ---------- bundles and bubbles ---------- */
  // where each thing in a bundle lies, and how big they are, so that they can be counted
  const IN_BUNDLE = { 1: [[0, 0]], 2: [[-0.5, 0], [0.5, 0]], 3: [[-0.5, 0.42], [0.5, 0.42], [0, -0.42]], 4: [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.45], [0.5, -0.45]], 5: [[-0.55, 0.5], [0.55, 0.5], [0, 0], [-0.55, -0.5], [0.55, -0.5]], 6: [[-1, 0.45], [0, 0.45], [1, 0.45], [-1, -0.45], [0, -0.45], [1, -0.45]] }, BUNDLE_SIZE = [0, 0.48, 0.38, 0.36, 0.34, 0.32, 0.28];
  // a bundle with its middle at (x, y), in tiles of size s: the things, tied with a ribbon, and how many there are. ghost: only outlines
  function drawBundle(c, item, n, x, y, s, ghost = 0) {
    const size = BUNDLE_SIZE[n] * s, gap = size * 0.84, spots = IN_BUNDLE[n]; if (!ghost) {
      if (n > 1) { const wide = (Math.max(...spots.map(p => p[0])) * gap + size * 0.44), high = Math.max(...spots.map(p => p[1])) * gap + size * 0.44; c.fillStyle = 'rgba(255,244,214,.92)'; rounded(c, x - wide, y - high, wide * 2, high * 2, size * 0.3); c.fill(); c.strokeStyle = '#d2483a'; c.lineWidth = s * 0.035; c.stroke(); }
      for (const [dx, dy] of spots) drawItem(c, item, x + dx * gap, y + dy * gap, size);
      if (n > 1) { const high = Math.max(...spots.map(p => p[1])) * gap + size * 0.44; for (const side of [-1, 1]) ellipse(c, x + side * s * 0.055, y - high, s * 0.06, s * 0.038, '#d2483a'); circle(c, x, y - high, s * 0.028, '#8f2b20'); numeral(c, n, x + Math.max(...spots.map(p => p[0])) * gap + size * 0.44, y - high, s * 0.105); }
    } else spots.forEach(([dx, dy], i) => { c.globalAlpha = i < ghost - 1 ? 1 : 0.42; drawItem(c, item, x + dx * gap, y + dy * gap, size); c.globalAlpha = 1; if (i >= ghost - 1) { c.strokeStyle = '#2f6f9f'; c.lineWidth = s * 0.03; c.setLineDash([s * 0.06, s * 0.045]); c.beginPath(); c.ellipse(x + dx * gap, y + dy * gap, size * 0.44, size * 0.48, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); } });
  }
  // a white bubble with its point at (x, y), for a picture w by h tiles; draw is given its middle
  function bubble(c, s, x, y, w, h, draw) {
    const left = clamp(x - w * s / 2, st.cam.x + 6, st.cam.x + st.vw - w * s - 6), under = Math.abs(x - st.cam.x - st.vw / 2) < 90 + w * s / 2 ? 92 : 6, top = Math.max(y - (h + 0.22) * s, st.cam.y + under);   // clear of the home and pause buttons
    c.fillStyle = '#fff'; c.strokeStyle = OUTLINE; c.lineWidth = s * 0.045; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x - s * 0.13, top + h * s - 2); c.lineTo(x, top + (h + 0.2) * s); c.lineTo(x + s * 0.13, top + h * s - 2); c.fill(); c.stroke(); rounded(c, left, top, w * s, h * s, s * 0.22); c.fill(); c.stroke(); c.fillRect(x - s * 0.11, top + h * s - s * 0.06, s * 0.22, s * 0.07);
    draw(left + w * s / 2, top + h * s / 2);
  }
  /* ---------- the people, drawn ---------- */
  const SHIRTS = ['#e8503f', '#35b3a6', '#f0b83a', '#9a7be0', '#4f8fd0', '#ef7fb3'], HAIR = ['#6b3d1c', '#2a1c10', '#d99a3a', '#a8482a'], SKIN = ['#f2c79b', '#c98d5e', '#8d5a3a', '#f6d7b8'];
  // one person, feet at (x, y) in px. big: 1 for a grown-up; step: how far through a stride; bag: a suitcase
  function drawPerson(c, x, y, s, n, big, step, bag, joy = 0) {
    c.save(); c.translate(x, y - Math.abs(Math.sin(joy)) * s * 0.22); c.scale(s * big, s * big); const swing = Math.sin(step) * 0.07;
    ellipse(c, 0, 0, 0.2, 0.06, 'rgba(20,40,10,.25)'); stroke(c, '#3d4a6b', 0.1, [-0.07, -0.26], [-0.07 + swing, -0.03]); stroke(c, '#3d4a6b', 0.1, [0.07, -0.26], [0.07 - swing, -0.03]);
    const up = joy ? -0.34 : 0.16; stroke(c, SKIN[n % 4], 0.07, [-0.15, -0.5], [-0.27, -0.5 + up - swing]); stroke(c, SKIN[n % 4], 0.07, [0.15, -0.5], [0.27, -0.5 + up + swing]);
    shape(c, 'M-.17 -.24 C-.19 -.44 -.17 -.58 -.1 -.6 H.1 C.17 -.58 .19 -.44 .17 -.24 Z', SHIRTS[n % 6], OUTLINE, 0.03);
    circle(c, 0, -0.76, 0.2, OUTLINE); circle(c, 0, -0.76, 0.175, SKIN[n % 4]); c.fillStyle = HAIR[(n >> 1) % 4]; c.beginPath(); c.arc(0, -0.79, 0.18, Math.PI, 0); c.quadraticCurveTo(0, -0.84, -0.18, -0.79); c.fill(); if (n % 2) { circle(c, -0.17, -0.74, 0.06, HAIR[(n >> 1) % 4]); circle(c, 0.17, -0.74, 0.06, HAIR[(n >> 1) % 4]); }
    circle(c, -0.065, -0.75, 0.023, OUTLINE); circle(c, 0.065, -0.75, 0.023, OUTLINE); smile(c, 0, -0.71, 0.06);
    if (bag) { shape(c, 'M.2 -.3 H.44 V-.08 H.2 Z', '#a86e3a', OUTLINE, 0.03); stroke(c, OUTLINE, 0.025, [0.27, -0.3], [0.27, -0.36], [0.37, -0.36], [0.37, -0.3]); } c.restore();
  }
  const FAMILY = [[0, 1], [1, 0.95], [2, 0.62]];   // two grown-ups and a child: which, and how big
  function heart(c, x, y, r) { c.save(); c.translate(x, y); c.scale(r, r); shape(c, 'M0 .9 C-1.3 0 -.9 -.9 -.4 -.8 C-.15 -.78 0 -.5 0 -.35 C0 -.5 .15 -.78 .4 -.8 C.9 -.9 1.3 0 0 .9 Z', '#f0506a', '#fff', 0.16); c.restore(); }
  const houseSeed = o => hash(o.x, o.y) % 24, doorOf = o => [o.x + o.w / 2, o.y + o.h - 0.02];
  // the family of a house, when it's out of doors: arriving with suitcases, or having their dinner
  function drawFamily(c, s, o, now) {
    const h = o.home, since = st.w.t - h.since, [dx, dy] = doorOf(o), seed = houseSeed(o);
    if (h.phase === 'walk') {
      const [fx, fy] = h.from || [dx + (seed % 2 ? 4.5 : -4.5), dy + 0.9]; FAMILY.forEach(([n, big], i) => { const k = clamp((since - i * 0.35) / (WALK - 1), 0, 1); if (k < 1) drawPerson(c, (fx + (dx - fx) * k) * s, (fy + (dy + 0.1 - fy) * k) * s, s * (k > 0.93 ? (1 - k) / 0.07 : 1), seed + n, big, now * 11 + i, n < 2); });
    } else if (h.phase === 'eat') {
      const out = clamp(since / 0.6, 0, 1) * clamp((EAT - since) / 0.6, 0, 1); FAMILY.forEach(([n, big], i) => { const px = (dx + (i - 1) * 0.78 * out) * s, py = (dy + 0.55 * out) * s; drawPerson(c, px, py, s * Math.max(0.05, out), seed + n, big, 0, false, since * 7 + i); if (out === 1) drawItem(c, h.want.pie && i === 1 ? 'pie' : 'loaf', px, py - s * (0.5 * big + 0.1 * Math.sin(now * 12 + i)), s * 0.34 * clamp((EAT - since) / 3.5, 0, 1)); });
      for (let i = 0; i < 5; i++) { const k = (since * 0.55 + i / 5) % 1; c.globalAlpha = Math.sin(k * Math.PI) * out; heart(c, (dx + Math.sin(i * 2.4 + k * 2) * 1.1) * s, (dy - 0.6 - k * 1.9) * s, s * 0.13 * (1 + (i % 2) * 0.5)); } c.globalAlpha = 1;
    }
  }
  function drawGuest(c, s, g, now) { const walk = clamp((st.w.t - g.since) / 2, 0, 1); FAMILY.forEach(([n, big], i) => drawPerson(c, (g.x + (1 - walk) * 4 + (i - 1) * 0.55) * s, g.y * s, s, 7 + n, big, walk < 1 ? now * 11 + i : 0, n < 2, 0)); }
  // what a house would like, over its roof: a place for each, filling up as they come
  function drawWish(c, s, o, now) {
    const h = o.home, x = (o.x + o.w / 2) * s, y = (o.y - 0.3) * s; if (h.phase !== 'want') return;
    const places = Object.entries(h.want).flatMap(([it, n]) => Array.from({ length: n }, (_, i) => [it, i < (h.have[it] || 0)])), since = o.no ? st.w.t - o.no.at : 9, over = since < 4 && o.no.why === 'much' ? o.no.n - Math.max(0, leftToEat(o, o.no.item)) : 0, shake = since < 1.6 ? Math.sin(since * 22) * s * 0.07 * (1.6 - since) : 0;
    const all = [...places, ...Array(Math.max(0, over)).fill(null)]; bubble(c, s, x, y + Math.sin(now * 2 + o.x) * s * 0.03, all.length * 0.56 + 0.2, 0.78, (mx, my) => all.forEach((p, i) => {
      const px = mx + (i - (all.length - 1) / 2) * s * 0.56 + (p ? 0 : shake); c.fillStyle = !p ? '#f6b0a6' : p[1] ? '#fff0c4' : '#eef4f9'; rounded(c, px - s * 0.25, my - s * 0.27, s * 0.5, s * 0.54, s * 0.1); c.fill(); if (!p || p[1]) { drawItem(c, p ? p[0] : o.no.item, px, my, s * 0.48); return; }
      c.strokeStyle = '#2f6f9f'; c.lineWidth = s * 0.03; c.setLineDash([s * 0.07, s * 0.05]); c.stroke(); c.setLineDash([]); c.globalAlpha = 0.42; drawItem(c, p[0], px, my, s * 0.44); c.globalAlpha = 1; }));
  }
  // what a machine is doing or waiting for, over its head
  function drawThinking(c, s, o, now) {
    const { makes, works } = kindOfBuild(o), x = (o.x + o.w / 2) * s, y = (o.y - 0.12) * s, since = o.no ? st.w.t - o.no.at : 9, shake = since < 1.6 ? Math.sin(since * 22) * s * 0.07 * (1.6 - since) : 0;
    if (since < 4) {
      if (o.no.why === 'much') {   // six places, and the ones that are too many fall off the end in red
        const held = heldIn(o), all = held + o.no.n; bubble(c, s, x, y, all * 0.36 + 0.5, 0.72, (mx, my) => { for (let i = 0; i < all; i++) { const px = mx + (i - (all - 1) / 2) * s * 0.36 + (i < held ? 0 : shake), over = i >= MOST_IN_BUNDLE; c.fillStyle = over ? '#f6b0a6' : '#e8f2fb'; rounded(c, px - s * 0.165, my - s * 0.24, s * 0.33, s * 0.48, s * 0.07); c.fill(); drawItem(c, o.no.item, px, my + (over ? Math.abs(shake) : 0), s * 0.34); } }); return;
      }
      const wants = makes ? Object.entries(makes.inputs) : Object.values(o.held).slice(0, 1).map(([it, n]) => [it, n]);   // the outlines it does want, and the baker shaking his head
      bubble(c, s, x, y, wants.length * 0.9 + 0.3, 1.02, (mx, my) => wants.forEach(([it, n], i) => drawBundle(c, it, n, mx + (i - (wants.length - 1) / 2) * s * 0.9 + shake, my, s * 1.05, makes ? 1 : 0))); return;
    }
    if (works === 'combine' && (o.busy || heldIn(o))) {   // one place for each belt; when they're all there they slide together
      const parts = o.busy ? o.load.parts.map(n => [o.load.item, n]) : [...o.ins.map(key => o.held[key] || null), ...Object.keys(o.held).filter(key => !o.ins.includes(key)).map(key => o.held[key])], k = o.busy ? EASE(clamp(o.done / 0.8, 0, 1)) : 0, all = o.busy && o.done > 0.8, wide = parts.length * 0.9;
      bubble(c, s, x, y, Math.max(1, wide - (wide - 1) * k) + 0.2, 1, (mx, my) => { if (all) { const pop = 1 + Math.max(0, 1.1 - o.done) * 0.8; drawBundle(c, o.load.item, o.load.parts.reduce((a, b) => a + b, 0), mx, my, s * 1.1 * pop); } else parts.forEach((p, i) => { const px = mx + (i - (parts.length - 1) / 2) * s * 0.9 * (1 - k); if (p) drawBundle(c, p[0], p[1], px, my, s * 1.02); else { c.strokeStyle = '#9db8cc'; c.lineWidth = s * 0.03; c.setLineDash([s * 0.08, s * 0.06]); rounded(c, px - s * 0.3, my - s * 0.3, s * 0.6, s * 0.6, s * 0.12); c.stroke(); c.setLineDash([]); } }); }); return;
    }
    if (works && works !== 'combine' && o.busy) {   // one bundle comes apart into two
      const n = o.load.parts[0], [a, b] = n === 1 ? [1, 0] : works === 'take' ? [n - 1, 1] : [Math.ceil(n / 2), Math.floor(n / 2)], k = EASE(clamp((o.done - 0.35) / 0.5, 0, 1));
      bubble(c, s, x, y, 1.05 + k * (b ? 0.95 : 0), 1, (mx, my) => { if (!b || !k) drawBundle(c, o.load.item, n, mx, my, s * 1.05); else { drawBundle(c, o.load.item, a, mx - k * s * 0.47, my, s * 1.02); drawBundle(c, o.load.item, b, mx + k * s * 0.47, my - Math.sin(k * Math.PI) * s * 0.2, s * 1.02); } });
    }
  }
  // what's on a belt
  function drawLoad(c, s, o, q) { const [x, y] = onBelt(o, q), k = o.owner ? clamp((q.at - 0.2) / 0.3, 0, 1) : 1; if (!k) return; ellipse(c, x * s, y * s + s * 0.09, s * 0.19 * k, s * 0.08 * k, 'rgba(0,0,0,.25)'); drawBundle(c, q.item, q.n, x * s, y * s - s * 0.04, s * k); }
  // a building's own bit of belt, coming out of a hatch in its wall
  function drawStub(c, s, q) {
    const [dx, dy] = WAYS[q.v], frame = Math.floor(st.w.t * BELT_SPEED * 2 * BELT_FRAMES) % BELT_FRAMES, img = beltPicture(q.v, q.v, frame), n = img.width, cut = 0.3, sx = dx > 0 ? cut : 0, sy = dy > 0 ? cut : 0, w = dx ? 1 - cut : 1, h = dy ? 1 - cut : 1;
    c.drawImage(img, sx * n, sy * n, w * n, h * n, (q.x + sx) * s, (q.y + sy) * s, w * s, h * s);
    for (const thing of q.on) drawLoad(c, s, q, thing);
    c.save(); c.translate((q.x + 0.5 - dx * 0.17) * s, (q.y + 0.5 - dy * 0.17) * s); c.scale(s, s);   // the hatch hangs over where it starts
    if (dx) { shape(c, 'M-.12 -.5 H.12 V.42 H-.12 Z', '#7a4a26'); shape(c, `M${dx * 0.02 - 0.05} -.4 H${dx * 0.02 + 0.05} V.36 H${dx * 0.02 - 0.05} Z`, '#2e1c12', null); } else if (dy > 0) { shape(c, 'M-.46 .06 V-.2 C-.46 -.5 .46 -.5 .46 -.2 V.06 Z', '#7a4a26'); shape(c, 'M-.36 .08 V-.16 C-.36 -.38 .36 -.38 .36 -.16 V.08 Z', '#2e1c12', null); }
    c.restore();
  }
  // a building on its squares
  function drawStanding(c, s, o, now) {
    const [fw] = footOf(o.v), small = o.w < fw, size = s * (small ? 0.64 : 1), cx = (o.x + o.w / 2) * s, by = (o.y + o.h - 0.1) * s, store = kindOfBuild(o).stores, look = { ...o, busy: o.busy && !o.full };
    const lean = (st.smashing ? Math.sin(now * 9 + o.x * 1.7) * 0.05 : 0) + (o.wiggle > 0 ? Math.sin(now * 28) * o.wiggle * 0.12 : 0), hit = o.shake > 0 && !store ? Math.sin(now * 70) * o.shake * s * 0.08 : 0;
    for (const q of o.stubs || []) if (q.v === 3) drawStub(c, s, q);
    c.save(); c.translate(cx + hit, by); c.rotate(lean); if (o.wiggle > 0) { const k = 1 + Math.sin(now * 20) * o.wiggle * 0.06; c.scale(k, 2 - k); } drawBuild(c, 0, 0, size, look, now); c.restore();
    for (const q of o.stubs || []) if (q.v !== 3) drawStub(c, s, q);
    if (o.full) for (let i = 0; i < 2; i++) { const k = (now * 0.4 + i / 2) % 1; c.globalAlpha = Math.sin(k * Math.PI); c.fillStyle = '#fff'; c.strokeStyle = OUTLINE; c.lineWidth = s * 0.05; c.font = `800 ${Math.round(s * (0.26 + k * 0.2))}px system-ui, sans-serif`; c.textAlign = 'center'; const x = cx + s * (0.45 + k * 0.35), y = (o.y + 0.3 - k * 0.7) * s; c.strokeText('z', x, y); c.fillText('z', x, y); }   // its belt is full: it has a sleep
    c.globalAlpha = 1;
  }
  // flat on the ground, under everything that stands up
  function drawBelts(c, s, now, x0, y0, x1, y1) {
    const w = st.w, frame = Math.floor(w.t * BELT_SPEED * 2 * BELT_FRAMES) % BELT_FRAMES, seen = w.belts.filter(o => !o.owner && o.x >= x0 && o.x < x1 && o.y >= y0 && o.y < y1), wobble = st.smashing ? Math.sin(now * 9) * s * 0.04 : 0;
    for (const o of w.builds) if (o.w > 1 && o.x < x1 && o.x + o.w > x0 && o.y < y1 && o.y + o.h > y0) { c.fillStyle = 'rgba(70,50,25,.12)'; rounded(c, (o.x + 0.02) * s, (o.y + 0.06) * s, (o.w - 0.04) * s, (o.h - 0.06) * s, s * 0.18); c.fill(); c.fillStyle = 'rgba(214,186,132,.62)'; rounded(c, (o.x + 0.04) * s, (o.y + 0.04) * s, (o.w - 0.08) * s, (o.h - 0.1) * s, s * 0.16); c.fill(); c.strokeStyle = 'rgba(160,125,75,.6)'; c.lineWidth = s * 0.03; c.stroke(); }   // trodden ground: the squares it stands on
    const put = (o, way, out) => c.drawImage(beltPicture(way, out, frame), o.x * s + wobble + (st.wayOf && st.wayOf.has(o) ? Math.sin(now * 16) * s * 0.07 : 0), o.y * s, s + 0.5, s + 0.5);
    for (const o of seen) {
      for (const way of o.joins) { const [dx, dy] = WAYS[way], img = beltPicture(way, way, frame), n = img.width / 4, k = s / 4; c.drawImage(img, dx < 0 ? n * 3 : 0, dy < 0 ? n * 3 : 0, dx ? n : n * 4, dy ? n : n * 4, o.x * s + (dx < 0 ? k * 3 : 0) + wobble, o.y * s + (dy < 0 ? k * 3 : 0), dx ? k : s, dy ? k : s); }   // up to its edge
      put(o, o.bend, o.v);
    }
    const under = (o, q) => o.cross != null && q.d !== o.cross;
    for (const o of seen) for (const q of o.on) if (o.cross == null || under(o, q)) drawLoad(c, s, o, q);
    for (const o of seen) if (o.cross != null) put(o, o.cross, o.cross);                       // a crossing: the second belt goes over the first
    for (const o of seen) if (o.cross != null) for (const q of o.on) if (!under(o, q)) drawLoad(c, s, o, q);
  }

  /* ---------- drawing a frame ---------- */
  function render() {
    if (!st) return;
    const c = st.c, s = st.ts, w = st.w, t = w.t, now = performance.now() / 1000;
    c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    const sh = st.shake > 0 ? st.shake * s * 0.18 : 0, ox = -Math.round(st.cam.x) + (sh ? rnd(-sh, sh) : 0), oy = -Math.round(st.cam.y) + (sh ? rnd(-sh, sh) : 0);
    c.save(); c.translate(ox, oy);
    const x0 = Math.max(0, Math.floor(st.cam.x / s) - 1), y0 = Math.max(0, Math.floor(st.cam.y / s) - 1), x1 = Math.min(W, Math.ceil((st.cam.x + st.vw) / s) + 1), y1 = Math.min(H, Math.ceil((st.cam.y + st.vh) / s) + 3);
    // the ground
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const h = hash(x, y), img = w.mount[y * W + x] ? st.rockT[h % 4] : st.grassT[h % 4]; c.drawImage(img, x * s, y * s, s + 0.5, s + 0.5); }
    // the edge of the mountains: a darker cliff where rock meets grass below
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (w.mount[y * W + x] && y + 1 < H && !w.mount[(y + 1) * W + x]) { c.fillStyle = 'rgba(60,50,40,.45)'; c.fillRect(x * s, y * s + s * 0.7, s, s * 0.3); }
    const way = st.wayOf = st.plan && !(st.plan.drag && st.plan.drag.over) ? new Set(inTheWay(st.plan).map(q => q.o || q.y * W + q.x)) : null;   // what's in the way of the blueprint wobbles
    drawBelts(c, s, now, x0, y0, x1, y1);
    if (st.line && st.line.moved) { const [x, y] = st.line.path[st.line.path.length - 1]; gridLines(c, s, { x, y, w: 1, h: 1 }, 5); }
    // everything standing up, back to front
    const list = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, o = w.cells[i];
      if (o && o.k !== 'build' && o.k !== 'part') list.push([y + (o.k === 'grass' || o.k === 'flower' ? 0.5 : 0.9), 0, o]);
      if (w.mount[i]) { const h = hash(x, y); const inner = y + 1 < H && !w.mount[(y + 1) * W + x]; if (inner) list.push([y + 0.9, 1, x, h]); else if (h % 3 === 0) list.push([y + 0.95, 2, x, h]); }
    }
    for (const o of w.builds) if (o.x < x1 && o.x + o.w > x0 && o.y < y1 + 1 && o.y + o.h > y0) list.push([o.y + o.h - 0.1, 9, o]);
    for (const o of w.homes) if (/walk|eat/.test(o.home.phase)) list.push([o.y + o.h + 0.5, 10, o]);
    if (w.guest) list.push([w.guest.y, 11, w.guest]);
    for (const d of st.drops) list.push([d.y, 3, d]);
    for (const f of st.wolves) list.push([f.y, 4, f]);
    if (st.troll) list.push([st.troll.y, 5, st.troll]);
    list.push([st.p.y, 6, st.p]);
    for (const f of st.fx) list.push([f.y, 7, f]);
    if (st.p.task && (st.p.task.kind === 'place' || st.p.task.kind === 'build')) list.push([st.p.task.y, 8, st.p.task]);
    list.sort((a, b) => a[0] - b[0]);
    for (const e of list) {
      const kind = e[1], wobbly = way && way.size && (kind === 0 || kind === 9 ? way.has(e[2]) : kind < 3 && way.has(Math.floor(e[0]) * W + e[2]));
      if (wobbly) { const mx = (kind === 0 || kind === 9 ? e[2].x + (e[2].w || 1) / 2 : e[2] + 0.5) * s, my = (Math.floor(e[0]) + 0.9) * s; c.save(); c.translate(mx, my); c.rotate(Math.sin(now * 16) * 0.13); c.translate(-mx, -my); }
      if (kind === 0) { const o = e[2], px = o.x * s, py = o.y * s;
        if (o.k === 'tree') {   // he's behind it: the tree goes see-through so he can still be seen
          const behind = o.fall == null && st.p.y < o.y + 0.9 && st.p.y > o.y - 1.9 && Math.abs(st.p.x - o.x - 0.5) < 0.95;
          if (behind) c.globalAlpha = 0.45; drawTree(c, px, py, s, o, now); c.globalAlpha = 1; } else if (o.k === 'stump') drawStump(c, px, py, s, o, t); else if (o.k === 'sapling') drawSapling(c, px, py, s, o, t);
        else if (o.k === 'rock') drawRock(c, px, py, s, o); else if (o.k === 'grass') drawGrass(c, px, py, s, o, t); else if (o.k === 'flower') drawFlower(c, px, py, s, o, t);
        }
      else if (kind === 9) drawStanding(c, s, e[2], now);
      else if (kind === 10) drawFamily(c, s, e[2], now);
      else if (kind === 11) drawGuest(c, s, e[2], now);
      else if (kind === 1) drawBoulders(c, e[2] * s, Math.floor(e[0]) * s, s, e[3]);
      else if (kind === 2) drawPeak(c, e[2] * s, Math.floor(e[0]) * s, s, e[3]);
      else if (kind === 3) { const d = e[2], b = Math.sin(now * 3 + d.x) * s * 0.05; shadow(c, d.x * s, d.y * s, s * 0.2, s * 0.06); drawItem(c, d.item, d.x * s, d.y * s - s * 0.25 + b, s * 0.5); }
      else if (kind === 4) drawWolf(c, e[2].x * s, e[2].y * s, s, e[2], now);
      else if (kind === 5) drawTroll(c, e[2].x * s, e[2].y * s, s, e[2], now);
      else if (kind === 6) drawMan(c, st.p.x * s, st.p.y * s, s, st.p, now);
      else if (kind === 8) { const q = e[2], pulse = 0.5 + Math.sin(now * 6) * 0.15;
        if (q.kind === 'build') { const r = q.rect; c.strokeStyle = `rgba(255,255,255,${pulse + 0.2})`; c.lineWidth = Math.max(2, s * 0.05); c.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s); c.globalAlpha = 0.3 + (q.hits || 0) * 0.2; drawBuild(c, q.x * s, (r.y + r.h - 0.1) * s, s, { v: q.b }, now); }
        else { c.strokeStyle = `rgba(255,255,255,${pulse + 0.2})`; c.lineWidth = Math.max(2, s * 0.05); c.beginPath(); c.ellipse(q.x * s, q.y * s + s * 0.2, s * 0.4, s * 0.15, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 0.55; drawItem(c, q.item, q.x * s, q.y * s - s * 0.1, s * 0.6); }
        c.globalAlpha = 1; }
      else if (kind === 7) { const f = e[2];
        if (f.kind === 'log') drawItem(c, 'log', f.x * s, f.y * s - s * 0.1, s * 1.1);
        else if (f.kind === 'piece') { const k = Math.min(1, (f.max - f.life) / 0.3), x = f.x0 + (f.x - f.x0) * k, y = f.y0 + (f.y - f.y0) * k - Math.sin(k * Math.PI) * 0.5; drawItem(c, f.item || 'stone', x * s, y * s, s * 0.45); } }
      if (wobbly) c.restore();
    }
    for (const o of w.builds) if (o.x < x1 && o.x + o.w > x0 && o.y < y1 + 1 && o.y + o.h > y0) { if (o.home) drawWish(c, s, o, now); else if (o.stubs) drawThinking(c, s, o, now); }
    if (w.guest && inView(w.guest.x, w.guest.y) && t - w.guest.since > 2) bubble(c, s, w.guest.x * s, (w.guest.y - 1.05) * s, 0.9, 0.9, (mx, my) => drawBuild(c, mx, my + s * 0.38, s * 0.36, { v: HOUSE }, 0));
    if (st.plan) drawPlan(c, s, now);
    if (!st.smashing && !st.plan) { drawHandles(c, s, now, x0, y0, x1, y1); beltHint(c, s, now); }
    // bits flying about
    for (const q of st.parts) {
      const a = Math.min(1, q.life / 0.3), x = q.x * s, y = (q.y - q.z * 0.3) * s; c.globalAlpha = a;
      if (q.kind === 'spark') star(c, x, y, s * 0.06, q.col);
      else if (q.kind === 'leaf' || q.kind === 'petal') { c.save(); c.translate(x, y); c.rotate(q.r); ellipse(c, 0, 0, s * (q.kind === 'petal' ? 0.07 : 0.06), s * 0.03, q.col); c.restore(); }
      else { c.fillStyle = q.col; c.fillRect(x - s * 0.03, y - s * 0.03, s * 0.06, s * 0.06); }
    }
    c.globalAlpha = 1;
    c.restore();
    placePlanButtons();
  }
  function loop(ts) {
    if (!st || st.paused) return;
    const dt = clamp((ts - st.last) / 1000, 0, 0.05); st.last = ts;   // never backwards: a frame's time can be from just before a resume
    if (st.table) tableFrame(dt);   // the world waits while he's at the building table
    else { edgeScroll(dt); tick(dt); showMade(); showGoal(); render(); }
    st.raf = requestAnimationFrame(loop);
  }

  // a picture of the world for the picker tile and the grown-ups' list
  function thumb(wd = 320, ht = 180) {
    const cv = document.createElement('canvas'); cv.width = wd; cv.height = ht; const c = cv.getContext('2d'), s = ht / 4;
    const g = document.createElement('canvas'); g.width = g.height = Math.ceil(s); grassTile(g.getContext('2d'), s, 0);
    const r = document.createElement('canvas'); r.width = r.height = Math.ceil(s); rockTile(r.getContext('2d'), s, 1);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) c.drawImage(y === 0 ? r : g, x * s, y * s, s + 0.5, s + 0.5);
    for (let x = 0; x < 9; x++) drawPeak(c, x * s, -s * 0.15, s, x * 7 + 3);
    drawTree(c, s * 0.3, s * 1.4, s, { v: 0 }, 0); drawTree(c, s * 1.2, s * 1.1, s, { v: 1 }, 0); drawTree(c, s * 4.8, s * 1.3, s, { v: 2 }, 0);
    drawRock(c, s * 3.6, s * 2.3, s, { hp: 3 }); drawGrass(c, s * 1.4, s * 2.6, s, { born: -9, life: 99, x: 0 }, 0);
    for (let i = 0; i < 4; i++) drawFlower(c, s * (0.2 + i * 0.5), s * 2.9, s, { v: i, born: -9 }, 0);
    drawMan(c, s * 2.7, s * 3.0, s * 1.2, { face: 'right', tool: 'axe', swing: 0, spin: 0, walkT: 0, moving: false, flinch: 0, scared: 0 }, 0);
    drawWolf(c, s * 4.4, s * 3.6, s, { face: -1, id: 1, moving: false, lunge: 0, stun: 0, flash: 0, dying: null }, 0);
    return cv.toDataURL('image/png');
  }

  window.LittleWorld = { start, stop, pause, resume, reset, thumb, LINES, get running() { return !!st; }, get paused() { return !!(st && st.paused); }, _st: () => st, _path: (sx, sy, x, y) => pathTo(sx, sy, x, y),
    // for the checks: the world's time going on without waiting for it, and the lists of things
    _step: secs => { for (let t = 0; st && t < secs; t += 0.03) { if (st.table) tableFrame(0.03); else { edgeScroll(0.03); tick(0.03); showMade(); showGoal(); } } }, _lists: { BUILDS, W, H, MOST_ON_BELTS }, _save: save, _belts: { lookOver: () => lookOver(st.w), handleAt, inside } };
})();
