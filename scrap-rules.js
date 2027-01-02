/* Scrapyard Scramble, the rules: maps, units, fighting and the computer's side. No screen, no clock, no sounds; the same file runs in node.

   THE GAME IN PLAIN WORDS
   Two robot armies start at opposite ends of a map cut into rectangular territories, each with a flag. Whoever touches a flag last owns the territory and
   the buildings in it. There is no money. Factories build all the time; the more land a side holds, the faster ALL its factories go. A factory that changes
   hands carries on where it was, so a nearly finished tank can be stolen. Empty vehicles and guns belong to whoever climbs in. The game is won by knocking
   down the other fort, by getting a robot squad through its door (its two guns have to be silenced first, or the fort badly damaged), or when the other side
   has no units and no working factory.

   HOW THE PARTS WORK
   Maps      made from a seed: one half is laid out and turned half a turn for the other. check() proves that a map is fair and that everything can be reached.
   Finding   one distance field per place and per class (on foot, on tracks), shared by everybody who goes there. A few are made in each step, oldest wish
     the way first; when a bridge falls or a rock goes, a field is used as it is until its turn comes to be made again.
   Units     a squad is one unit; x, y is its middle, and each man walks by himself to his place beside it (spots). Units push each other softly, so they
             keep apart but never lock. A unit that has wanted to move and hasn't for a while walks through the others for a moment.
   Orders    are followed to the end. Only units without an order have ideas of their own (mind), and those give way to any order.
   Shots     fly for real and land where they were aimed, so slow ones can miss. They fly over cliffs, rocks and buildings.
   Brain     the computer's commander. It goes by the same rules, speeds and orders as the player; on the easy levels it is only slower.

   Positions: units, flags, rocks, drums, crates and decor give their MIDDLE (so 3.5, 7.5 is the middle of tile 3, 7); zones, buildings and bridges give
   their top left tile. Everything in a world can be written down as JSON, except what is under world._ (remade by load). */
(function () {
'use strict';
const STEP = 0.05, VERSION = 1;
const GROUND = 0, ROAD = 1, WATER = 2, CLIFF = 3, DEEP = 4, ROUGH = 5, PAVED = 6;
const FAR = 65535;                                   // in a distance field: can't be reached

// ------------------------------------------------------------------------------------------------------------------------------ tables
/* damage is for one shot of one man (or vehicle); a squad's men take turns, so a whole squad fires `men` shots per reload.
   versus = how well the weapon works on [robots, vehicles and guns, buildings]. worth = rough strength, for the computer's sums. grip = how many
   magnet pulls it takes to get the driver out. secs are with one territory; holding most of the map makes them about 2.3 times as short. */
const KINDS = {
  scout:     { name: 'Scout',     type: 'robot',   men: 3, hp: 39, speed: 2.7, range: 5,   damage: 3,  reload: 0.75, shot: 'bullet', versus: [1, 0.45, 0.4],  secs: 72,  worth: 3 },
  rivet:     { name: 'Rivet',     type: 'robot',   men: 3, hp: 57, speed: 2.3, range: 5.5, damage: 4,  reload: 0.55, shot: 'rivet',  versus: [1, 0.5, 0.45],  secs: 100,  worth: 5 },
  thumper:   { name: 'Thumper',   type: 'robot',   men: 2, hp: 97, speed: 1.8, range: 6.5, damage: 24, reload: 2.4,  shot: 'rocket', splash: 0.9, versus: [0.5, 1.25, 1.1], secs: 132, worth: 8 },
  magnet:    { name: 'Magnet',    type: 'robot',   men: 2, hp: 63, speed: 2.2, range: 9,   damage: 0,  reload: 6,    shot: 'pull',   versus: [0, 1, 0],       secs: 132,  worth: 7, side: { shot: 'bullet', range: 5, damage: 4, reload: 0.8, versus: [1, 0.3, 0.4] } },
  scorcher:  { name: 'Scorcher',  type: 'robot',   men: 2, hp: 105, speed: 2.3, range: 3.2, damage: 6,  reload: 0.3,  shot: 'flame',  versus: [0.9, 1.3, 1.5],  secs: 148,  worth: 9 },
  beamer:    { name: 'Beamer',    type: 'robot',   men: 2, hp: 109, speed: 2,   range: 7,   damage: 36, reload: 2.2,  shot: 'beam',   versus: [0.9, 1.1, 1],   secs: 192,  worth: 14 },
  buggy:     { name: 'Buggy',     type: 'vehicle', men: 1, hp: 184, speed: 4.2, range: 5.5, damage: 5, reload: 0.35, shot: 'bullet', versus: [1, 0.4, 0.35],  secs: 104,  worth: 6, grip: 1 },
  tank:      { name: 'Tank',      type: 'vehicle', men: 1, hp: 351, speed: 3.1, range: 6,   damage: 22, reload: 1.5, shot: 'shell', splash: 1.1, versus: [0.8, 1, 0.9],  secs: 152,  worth: 10, grip: 1 },
  bruiser:   { name: 'Bruiser',   type: 'vehicle', men: 1, hp: 579, speed: 2.6, range: 6.5, damage: 34, reload: 1.8, shot: 'shell', splash: 1.2, versus: [0.8, 1, 0.9],  secs: 216, worth: 17, grip: 2 },
  crawler:   { name: 'Crawler',   type: 'vehicle', men: 1, hp: 948, speed: 2,   range: 7,   damage: 54, reload: 2.2, shot: 'shell', splash: 1.4, versus: [0.8, 1, 1],    secs: 312, worth: 27, grip: 3 },
  rocketeer: { name: 'Rocketeer', type: 'vehicle', men: 1, hp: 404, speed: 1.8, range: 11,  damage: 95, reload: 5.5, shot: 'rocket', splash: 2, versus: [0.7, 1, 1.5], secs: 292, worth: 20, grip: 1, still: true },
  hauler:    { name: 'Hauler',    type: 'vehicle', men: 1, hp: 667, speed: 3.2, range: 0,   damage: 0,  reload: 1,   shot: null, versus: [0, 0, 0], secs: 168, worth: 8, grip: 2 },
  fixer:     { name: 'Fixer',     type: 'vehicle', men: 1, hp: 404, speed: 2.8, range: 0,   damage: 0,  reload: 1,   shot: null, versus: [0, 0, 0], secs: 140, worth: 2, grip: 1, mends: 24 },
  popper:    { name: 'Popper',    type: 'gun',     men: 1, hp: 228, speed: 0, range: 7,  damage: 5,  reload: 0.3, shot: 'bullet', versus: [1, 0.45, 0.35], secs: 88,  worth: 7, grip: 1 },
  cannon:    { name: 'Cannon',    type: 'gun',     men: 1, hp: 369, speed: 0, range: 8,  damage: 32, reload: 1.9, shot: 'shell', splash: 1.2, versus: [0.8, 1, 0.9], secs: 140, worth: 12, grip: 1 },
  lobber:    { name: 'Lobber',    type: 'gun',     men: 1, hp: 316, speed: 0, range: 12, least: 2.5, damage: 46, reload: 3.8, shot: 'mortar', splash: 1.8, versus: [1, 0.9, 1], secs: 192, worth: 13, grip: 1 },
  launcher:  { name: 'Launcher',  type: 'gun',     men: 1, hp: 421, speed: 0, range: 11, damage: 84, reload: 4.6, shot: 'rocket', splash: 1.9, versus: [0.7, 1, 1.2], secs: 248, worth: 19, grip: 1 },
};
// tiles a second. Bullets, rivets, flames and beams land on whoever they were fired at if he's still about there; the rest burst where they fall
const SHOT_SPEED = { bullet: 20, rivet: 17, flame: 11, beam: 90, pull: 13, shell: 11, rocket: 8.5, mortar: 6.5, bomb: 6 };
const BURSTS = { shell: 1, rocket: 1, mortar: 1, bomb: 1 };
const ARC = { mortar: 3.5, bomb: 1.4, shell: 0.3 };  // how high they go, in tiles
const BOMB = { damage: 85, splash: 1.5, range: 3.6, versus: [0.8, 1.1, 1.2], reload: 1.3, each: 3 };   // one crate gives 3
const BUILDINGS = { fort: { w: 9, h: 7, hp: 1800 }, robotworks: { w: 6, h: 5, hp: 620 }, motorworks: { w: 7, h: 5, hp: 720 }, radar: { w: 4, h: 4, hp: 420 }, garage: { w: 5, h: 4, hp: 520 } };
const ROCK_HP = 55, DRUM_HP = 12, BRIDGE_HP = 380, CRATE_BACK = 110;   // a taken crate is there again after 110 s
const MAKES = { fort: 1, robotworks: 1, motorworks: 1 };
const LOOKS = { easy: ['scrap', 'jungle', 'frost'], all: ['scrap', 'ember', 'frost', 'jungle', 'city'] };

/* What the computer's commander is like.
   think: seconds between thoughts; orders: most jobs it starts at each; fronts: most places it goes for at once; fort: whether it goes for the fort;
   gather: big attacks meet at a flag of their own first; mercy: with this little land left the player isn't attacked any more; early: seconds before it thinks of going for the fort; guard: the most of its units (a share) that it posts at its factories; bold: how much stronger than the defenders it wants to be (lower = bolder); pace: its factories' speed against the player's (1 = the same). */
const BRAINS = {
  1: { think: 6,   orders: 1,  fronts: 1, fort: false, defend: false, grab: false, counter: false, gather: false, early: 0, mercy: 2, guard: 0, home: false, bold: 1.6, pace: 0.6 },
  2: { think: 6,   orders: 1,  fronts: 2, fort: true,  defend: false, grab: false, counter: false, gather: false, early: 240, mercy: 4, guard: 0, home: true, bold: 1.5, pace: 0.58 },
  3: { think: 6,   orders: 1,  fronts: 2, fort: true,  defend: true,  grab: true,  counter: false, gather: false, early: 540, mercy: 3, guard: 0, home: true, bold: 1.8, pace: 0.75 },
  4: { think: 4,   orders: 2,  fronts: 4, fort: true,  defend: true,  grab: true,  counter: true,  gather: true, early: 480, mercy: 1, guard: 0, home: true, bold: 1.35, pace: 0.8 },
  5: { think: 1,   orders: 10, fronts: 9, fort: true,  defend: true,  grab: true,  counter: true,  gather: true, early: 660, mercy: 0, guard: 0.25, home: true, bold: 1.15, pace: 1 },
};
/* go: how fast everything walks and drives (slower for small children).
   fort: hit points of the fort and of each of its two guns, and what those do. look: how far idle units look for something to do (player, computer).
   start: what each side has; empty: vehicles lying about for each half; guns likewise; more in the generator. */
const LEVELS = {
  1: { go: 0.36, w: 48, h: 30, cols: [19, 10, 19], rows: [15, 15], zones: 6, robots: ['scout', 'rivet'], vehicles: ['buggy'], guns: [], cap: 8, lose: false, looks: LOOKS.easy, look: [12, 5],
    fort: { hp: 1500, gun: 300, damage: 2, reload: 0.9, range: 6, shot: 'bullet' }, start: ['rivet', 'scout', 'rivet'], foe: ['scout', 'scout'], works: ['motorworks', 'robotworks'], empty: [], emptyGuns: [], rocks: 2, drums: 0, crates: 0, cliffs: 0.12, bridges: 0, brain: BRAINS[1] },
  2: { go: 0.42, w: 60, h: 54, cols: [20, 20, 20], rows: [18, 18, 18], zones: 9, robots: ['scout', 'rivet', 'thumper'], vehicles: ['buggy', 'tank'], guns: ['popper'], cap: 14, lose: false, looks: LOOKS.easy, look: [8, 6],
    fort: { hp: 6000, gun: 1900, damage: 9, reload: 0.5, range: 7, shot: 'bullet' }, start: ['rivet', 'scout', 'rivet'], works: ['motorworks', 'robotworks', 'motorworks'], empty: ['buggy', 'tank'], emptyGuns: ['popper'], rocks: 6, drums: 0, crates: 0, cliffs: 0.4, bridges: 0, brain: BRAINS[2] },
  3: { go: 0.52, w: 84, h: 80, cols: [28, 28, 28], rows: [20, 20, 20, 20], zones: 12, robots: ['scout', 'rivet', 'thumper', 'magnet'], vehicles: ['buggy', 'tank', 'bruiser'], guns: ['popper', 'cannon'], cap: 20, lose: true, looks: LOOKS.all, look: [7, 7],
    fort: { hp: 12000, gun: 4000, damage: 36, reload: 1.1, range: 7.5, shot: 'shell' }, start: ['rivet', 'scout', 'rivet', 'buggy'], works: ['motorworks', 'robotworks', 'motorworks', 'garage', 'robotworks'], empty: ['tank', 'buggy'], emptyGuns: ['popper', 'cannon'], rocks: 8, drums: 5, crates: 2, cliffs: 0.55, bridges: 2, brain: BRAINS[3] },
  4: { go: 0.6, w: 104, h: 104, cols: [26, 26, 26, 26], rows: [26, 26, 26, 26], zones: 14, robots: ['scout', 'rivet', 'thumper', 'magnet', 'scorcher'], vehicles: ['buggy', 'tank', 'bruiser', 'hauler', 'fixer'], guns: ['popper', 'cannon', 'lobber'], cap: 25, lose: true, looks: LOOKS.all, look: [7, 7],
    fort: { hp: 22000, gun: 8000, damage: 55, reload: 1, range: 8, shot: 'shell' }, start: ['rivet', 'scout', 'rivet', 'thumper', 'tank'], works: ['motorworks', 'robotworks', 'motorworks', 'radar', 'garage', 'robotworks'], empty: ['tank', 'bruiser', 'hauler'], emptyGuns: ['popper', 'cannon', 'lobber'], rocks: 12, drums: 8, crates: 3, cliffs: 0.6, bridges: 3, broken: 1, brain: BRAINS[4] },
  5: { go: 0.56, w: 128, h: 128, cols: [32, 32, 32, 32], rows: [32, 32, 32, 32], zones: 16, robots: ['scout', 'rivet', 'thumper', 'magnet', 'scorcher', 'beamer'], vehicles: ['buggy', 'tank', 'bruiser', 'crawler', 'rocketeer', 'hauler', 'fixer'], guns: ['popper', 'cannon', 'lobber', 'launcher'], cap: 30, lose: true, looks: LOOKS.all, look: [7, 7],
    fort: { hp: 48000, gun: 21000, damage: 85, reload: 0.9, range: 8.5, shot: 'shell' }, start: ['rivet', 'scout', 'rivet', 'thumper', 'scout', 'tank'], works: ['motorworks', 'robotworks', 'motorworks', 'robotworks', 'motorworks', 'radar', 'garage'], empty: ['crawler', 'bruiser', 'tank', 'rocketeer'], emptyGuns: ['popper', 'cannon', 'lobber', 'launcher'], rocks: 18, drums: 12, crates: 4, cliffs: 0.65, bridges: 4, broken: 1, brain: BRAINS[5] },
};

// ------------------------------------------------------------------------------------------------------------------------------ small helpers
function mulberry(a) { return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function mix(a, b) { let h = (a | 0) ^ 0x9E3779B9; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) ^ Math.imul(b | 0, 0xC2B2AE35); return (h ^ (h >>> 13)) | 0; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shuffle(list, rnd) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), v = list[i]; list[i] = list[j]; list[j] = v; } return list; }
function dirOf(dx, dy) { return Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7; }
function rectGap(b, x, y) { const dx = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0, dy = y < b.y ? b.y - y : y > b.y + b.h ? y - b.y - b.h : 0; return Math.sqrt(dx * dx + dy * dy); }
function doorOf(b) { return { x: b.x + b.w / 2, y: b.y + b.h + 0.5 }; }

// ------------------------------------------------------------------------------------------------------------------------------ distance fields
/* Grids for finding the way have a border of one blocked tile, so nothing has to look whether it is still on the map: tile x, y is at (y + 1) * (w + 2) + x + 1.
   cost: 0 = blocked, 10 = one tile at normal speed. Costs are small whole numbers, so a ring of 128 buckets does instead of a sorted heap. */
let poolNode = new Int32Array(0), poolNext = new Int32Array(0);
const ringHead = new Int32Array(128);
function flood(cost, stride, goals, out, until) {
  const n = cost.length; if (poolNode.length < n * 8) { poolNode = new Int32Array(n * 8); poolNext = new Int32Array(n * 8); }
  const node = poolNode, next = poolNext, head = ringHead; head.fill(-1); out.fill(FAR);
  let used = 0, waiting = 0;
  for (let i = 0; i < goals.length; i++) { const g = goals[i]; out[g] = 0; node[used] = g; next[used] = head[0]; head[0] = used++; waiting++; }
  for (let d = 0; waiting > 0 && d < FAR - 200; d++) {
    const b = d & 127;
    while (head[b] >= 0) {
      const e = head[b], c = node[e]; head[b] = next[e]; waiting--; if (out[c] !== d) continue;
      if (c === until) return;
      const cc = cost[c] || 10, E = cost[c + 1], W = cost[c - 1], S = cost[c + stride], N = cost[c - stride];
      let k, nd;
      if (E) { k = c + 1; nd = d + ((cc + E) >> 1); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (W) { k = c - 1; nd = d + ((cc + W) >> 1); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (S) { k = c + stride; nd = d + ((cc + S) >> 1); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (N) { k = c - stride; nd = d + ((cc + N) >> 1); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      // round a corner only where both sides of it are free
      if (S && E && cost[c + stride + 1]) { k = c + stride + 1; nd = d + (((cc + cost[k]) * 181) >> 8); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (S && W && cost[c + stride - 1]) { k = c + stride - 1; nd = d + (((cc + cost[k]) * 181) >> 8); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (N && E && cost[c - stride + 1]) { k = c - stride + 1; nd = d + (((cc + cost[k]) * 181) >> 8); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
      if (N && W && cost[c - stride - 1]) { k = c - stride - 1; nd = d + (((cc + cost[k]) * 181) >> 8); if (nd < out[k]) { out[k] = nd; node[used] = k; next[used] = head[nd & 127]; head[nd & 127] = used++; waiting++; } }
    }
  }
}
// which tiles hang together: 0 = blocked, otherwise the number of the piece
function pieces(cost, stride, out) {
  out.fill(0); if (poolNode.length < cost.length * 8) { poolNode = new Int32Array(cost.length * 8); poolNext = new Int32Array(cost.length * 8); }
  const stack = poolNode; let name = 0;
  for (let i = 0; i < cost.length; i++) if (cost[i] && !out[i]) {
    let top = 0; stack[top++] = i; out[i] = ++name;
    while (top) { const c = stack[--top]; for (let k = 0; k < 4; k++) { const j = k === 0 ? c + 1 : k === 1 ? c - 1 : k === 2 ? c + stride : c - stride; if (cost[j] && !out[j]) { out[j] = name; stack[top++] = j; } } }
  }
  return name;
}

// what every tile costs on foot [0] and on tracks [1]. Bridges, buildings, rocks and drums are laid over the ground
const COSTS = [[10, 10, 24, 0, 0, 11, 10], [10, 7, 0, 0, 0, 17, 9]];
const PACE = [[1, 1.05, 0.42, 1, 1, 0.9, 1], [1, 1.35, 0.5, 1, 1, 0.6, 1.1]];   // and how fast they go there
function makeGrids(map, rocks, drums, bridges) {
  const w = map.w, h = map.h, stride = w + 2, n = stride * (h + 2), base = [new Uint8Array(n), new Uint8Array(n)], solid = new Uint8Array(n);
  const g = { w, h, stride, n, base, solid, cost: [new Uint8Array(n), new Uint8Array(n)], deck: new Uint8Array(n) };
  for (const b of map.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) solid[(y + 1) * stride + x + 1] = 1;
  for (const r of rocks) solid[(Math.floor(r.y) + 1) * stride + Math.floor(r.x) + 1] = 2;
  for (const r of drums) solid[(Math.floor(r.y) + 1) * stride + Math.floor(r.x) + 1] = 3;
  for (const b of bridges) if (!b.broken) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) g.deck[(y + 1) * stride + x + 1] = 1;
  gridCosts(g, map.ground, 0, 0, w - 1, h - 1); return g;
}
function gridCosts(g, ground, x0, y0, x1, y1) {
  const { w, h, stride, base, cost, solid, deck } = g;
  for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) {
    const i = (y + 1) * stride + x + 1, code = deck[i] ? ROAD : ground[y * w + x]; base[0][i] = solid[i] ? 0 : COSTS[0][code]; base[1][i] = solid[i] ? 0 : COSTS[1][code];
  }
  // keeping off the walls: a tile beside something blocked costs a little more, much more on tracks, so tanks take the middle of a gap
  for (let c = 0; c < 2; c++) { const b = base[c], out = cost[c], more = c ? 7 : 2;
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(w - 1, x1 + 1); x++) {
      const i = (y + 1) * stride + x + 1; out[i] = b[i] && (b[i - 1] && b[i + 1] && b[i - stride] && b[i + stride] && b[i - stride - 1] && b[i - stride + 1] && b[i + stride - 1] && b[i + stride + 1] ? b[i] : b[i] + more);
    } }
}

// ------------------------------------------------------------------------------------------------------------------------------ making maps
/* One half is thought up and every single thing is put down twice, the second time turned half a turn, so the two sides can't differ. In order: territories,
   the river (an odd curve through the middle, so it joins itself), its crossings, buildings, flags, roads, things worth having, cliffs, rough ground, rocks.
   Roads are found with the same flood as the units use and keep the cliffs off themselves, which is why the map hangs together. */
function make(level, seed) {
  level = clamp(Math.round(level) || 1, 1, 5); seed = Math.floor(Math.abs(seed || 0)) % 2147483647;
  for (let go = 0; go < 80; go++) { const map = tryMap(level, seed, go); if (map && !check(map).length) return map; }
  throw new Error(`no map for level ${level}, seed ${seed}`);
}
// smooth noise that is the same after half a turn
function makeNoise(w, h, size, rnd) {
  const gw = Math.ceil(w / size) + 2, gh = Math.ceil(h / size) + 2, v = new Float32Array(gw * gh); for (let i = 0; i < v.length; i++) v[i] = rnd();
  const one = (x, y) => { x /= size; y /= size; const a = Math.floor(x), b = Math.floor(y); let p = x - a, q = y - b; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i = b * gw + a; return (v[i] * (1 - p) + v[i + 1] * p) * (1 - q) + (v[i + gw] * (1 - p) + v[i + gw + 1] * p) * q; };
  return (x, y) => (one(x, y) + one(w - 1 - x, h - 1 - y)) / 2;
}
function tryMap(level, seed, go) {
  const L = LEVELS[level], w = L.w, h = L.h, n = w * h, rnd = mulberry(mix(mix(seed + 1, level * 7919), go * 104729)), plain = go >= 40;   // after many tries: no cliffs
  const ground = new Uint8Array(n), keep = new Uint8Array(n);   // keep: 0 free, 1 has to stay open, 2 something stands here
  const look = L.looks[Math.floor(rnd() * L.looks.length)], map = { level, seed, w, h, look, ground, zones: [], buildings: [], rocks: [], drums: [], crates: [], bridges: [], guns: [], units: [], decor: [] };
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h, at = (x, y) => y * w + x;
  const twice = (x, y, f) => { if (inside(x, y)) { f(at(x, y)); f(n - 1 - at(x, y)); } };
  const between = (a, b) => a + rnd() * (b - a);

  // territories: a grid, on level 4 with two cells joined at each of two opposite places
  const cols = L.cols.length, rows = L.rows.length, left = [0], top = [0]; for (const c of L.cols) left.push(left[left.length - 1] + c); for (const r of L.rows) top.push(top[top.length - 1] + r);
  const joined = level === 4 ? [[1, 0, 2, 0], [0, 1, 0, 2], [1, 1, 1, 2], [1, 1, 2, 1]][Math.floor(rnd() * 4)] : null, owner = new Array(cols * rows).fill(-1);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (owner[r * cols + c] < 0) {
    let c2 = c, r2 = r; if (joined) { const [a, b, d, e] = joined; if (c === a && r === b) { c2 = d; r2 = e; } const a2 = cols - 1 - d, b2 = rows - 1 - e; if (c === a2 && r === b2) { c2 = cols - 1 - a; r2 = rows - 1 - b; } }
    const id = map.zones.length; for (let y = r; y <= r2; y++) for (let x = c; x <= c2; x++) owner[y * cols + x] = id;
    map.zones.push({ id, x: left[c], y: top[r], w: left[c2 + 1] - left[c], h: top[r2 + 1] - top[r], side: -1, flag: null, home: undefined });
  }
  const zones = map.zones, twin = z => zones.find(o => o.x === w - z.x - z.w && o.y === h - z.y - z.h);
  // the player starts on the left on the easy levels, in any corner later on
  const homeCol = level < 3 || rnd() < 0.5 ? 0 : cols - 1, homeRow = rnd() < 0.5 ? 0 : rows - 1, home = zones[owner[homeRow * cols + homeCol]], cornerX = homeCol ? w : 0, cornerY = homeRow ? h : 0;
  const far = z => Math.hypot(z.x + z.w / 2 - cornerX, z.y + z.h / 2 - cornerY), mine = [];
  for (const z of zones) { const t = twin(z); if (t === z) continue; const a = far(z), b = far(t); if (a < b - 0.01 || (Math.abs(a - b) <= 0.01 && z.id < t.id && rnd() < 0.5) || (Math.abs(a - b) <= 0.01 && z.id > t.id && !mine.includes(t))) mine.push(z); }
  mine.sort((a, b) => far(a) - far(b) || a.id - b.id); home.home = 0; home.side = 0; const away = twin(home); away.home = 1; away.side = 1;

  // the river (or chasm, or lava)
  const bed = look === 'ember' ? DEEP : level > 3 && rnd() < 0.35 ? DEEP : WATER;
  if (L.bridges) {
    const toHome = Math.atan2(cornerY - h / 2, cornerX - w / 2), along = toHome + Math.PI / 2 + between(-0.3, 0.3), ax = Math.cos(along), ay = Math.sin(along);
    const wave = between(0.035, 0.06) * w * (rnd() < 0.5 ? -1 : 1), ripple = between(0.01, 0.022) * w, k1 = Math.PI * 2 / (w * between(0.6, 0.85)), k2 = Math.PI * 2 / (w * between(0.24, 0.33)), wide = between(1.8, 2.3) + level * 0.08;
    const main = s => { const f = wave * Math.sin(s * k1) + ripple * Math.sin(s * k2); return [w / 2 - 0.5 + ax * s - ay * f, h / 2 - 0.5 + ay * s + ax * f]; };
    const leaves = curve => { let s = 0; for (;;) { const [x, y] = curve(s); if (!inside(Math.round(x), Math.round(y)) || s > 400) return s; s += 0.5; } };
    const stamp = (curve, from, to, size, gap) => { for (let s = from; s <= to; s += 0.5) { if (gap && Math.abs(s - gap) < 2.6 + size) continue; const [x, y] = curve(s), r = size + 0.35 * Math.cos(s * 0.3); for (let j = Math.floor(y - r); j <= y + r + 1; j++) for (let i = Math.floor(x - r); i <= x + r + 1; i++) if ((i - x) * (i - x) + (j - y) * (j - y) <= r * r) twice(i, j, t => { ground[t] = bed; }); } };
    // a bridge straight over, wherever the banks let it lie
    const crossing = (curve, s, broken) => {
      for (const off of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 7.5, -7.5]) {
        const [px, py] = curve(s + off), [qx, qy] = curve(s + off + 1), up = Math.abs(qx - px) > Math.abs(qy - py), x0 = Math.round(px), y0 = Math.round(py); if (!inside(x0, y0)) continue;
        const wet = (a, b) => { const x = up ? a : b, y = up ? b : a; return inside(x, y) && ground[at(x, y)] === bed; }, a0 = (up ? x0 : y0) - 2, mid = up ? y0 : x0, limit = up ? h : w; let lo = 1e9, hi = -1, good = true;
        for (let a = a0; a < a0 + 4; a++) { if (!wet(a, mid)) { good = false; break; } let b = mid; while (wet(a, b - 1)) b--; lo = Math.min(lo, b); b = mid; while (wet(a, b + 1)) b++; hi = Math.max(hi, b); }
        if (!good || hi - lo > 12 || lo < 5 || hi > limit - 6) continue;
        for (let a = a0 - 1; a <= a0 + 4 && good; a++) for (const b of [lo - 1, lo - 2, lo - 3, hi + 1, hi + 2, hi + 3]) { const x = up ? a : b, y = up ? b : a; if (!inside(x, y) || ground[at(x, y)] !== GROUND || keep[at(x, y)]) good = false; }
        if (!good) continue;
        const b = up ? { x: a0, y: lo, w: 4, h: hi - lo + 1, way: 'v' } : { x: lo, y: a0, w: hi - lo + 1, h: 4, way: 'h' }; let clash = false; for (const o of map.bridges) if (b.x < o.x + o.w + 4 && o.x < b.x + b.w + 4 && b.y < o.y + o.h + 4 && o.y < b.y + b.h + 4) clash = true; const ox = w - b.x - b.w, oy = h - b.y - b.h; if (b.x < ox + b.w + 3 && ox < b.x + b.w + 3 && b.y < oy + b.h + 3 && oy < b.y + b.h + 3) clash = true; if (clash) continue;
        for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) twice(x, y, t => { ground[t] = bed; keep[t] = 1; });
        for (let a = a0 - 1; a <= a0 + 4; a++) for (let d = 1; d <= 3; d++) for (const c of [lo - d, hi + d]) twice(up ? a : c, up ? c : a, t => { keep[t] = 1; if (a >= a0 && a < a0 + 4) ground[t] = ROAD; });
        map.bridges.push({ id: map.bridges.length + 1, ...b, broken: !!broken }); map.bridges.push({ id: map.bridges.length + 1, ...b, x: ox, y: oy, broken: !!broken }); return true;
      }
      return false;
    };
    const end = leaves(main), dry = end * between(0.8, 0.87); stamp(main, 0, end + 6, wide, dry);
    const onMain = level < 4 ? L.bridges : L.bridges - 1, places = []; for (let i = 0; i < onMain; i++) places.push(end * (0.13 + 0.5 * (onMain > 1 ? i / (onMain - 1) : 0.5)) + between(-1.5, 1.5));
    let side = null, sideEnd = 0;
    if (level > 3) {   // a side stream through each half, from the river out to the edge, with a bridge and a dry place of its own
      const from = end * 0.38, [bx, by] = main(from), turn = Math.atan2(cornerY - h / 2, cornerX - w / 2), lean = Math.sin(along - turn) > 0 ? 1 : -1, dir = turn + lean * between(0.75, 0.95), cx = Math.cos(dir), cy = Math.sin(dir), sway = between(0.02, 0.035) * w * (rnd() < 0.5 ? -1 : 1), k = Math.PI * 2 / (w * between(0.35, 0.5));
      side = s => { const f = sway * Math.sin(s * k); return [bx + cx * s - cy * f, by + cy * s + cx * f]; }; sideEnd = leaves(side); if (sideEnd < 24) return null; stamp(side, 0, sideEnd + 4, wide * 0.8, sideEnd * between(0.68, 0.78));
    }
    const brokenOne = L.broken ? 1 + Math.floor(rnd() * (onMain - 1)) : -1;
    for (let i = 0; i < places.length; i++) if (!crossing(main, places[i], i === brokenOne)) return null;
    if (side && !crossing(side, sideEnd * between(0.3, 0.42), false)) return null;
  }

  // buildings. They stand upright in both halves, so the ground is kept clear above AND below each: its twin has the door on the other side
  const free = (x0, y0, x1, y1) => { if (x0 < 0 || y0 < 0 || x1 >= w || y1 >= h) return false; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (ground[at(x, y)] !== GROUND || keep[at(x, y)]) return false; return true; };
  const open = (x0, y0, x1, y1) => { if (x0 < 0 || y0 < 0 || x1 >= w || y1 >= h) return false; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = at(x, y); if (keep[t] === 2 || (ground[t] !== GROUND && ground[t] !== PAVED)) return false; } return true; };
  const room = level === 1 ? 2 : 3;
  const build = (z, kind, towards) => {
    const B = BUILDINGS[kind]; let best = null, score = 1e9;
    for (let i = 0; i < 90; i++) {
      const x = z.x + 1 + Math.floor(rnd() * (z.w - B.w - 1)), y = z.y + 2 + Math.floor(rnd() * (z.h - B.h - 3)); if (y + B.h + 1 > z.y + z.h || !free(x, y, x + B.w - 1, y + B.h - 1) || !open(x - 1, y - room, x + B.w, y + B.h + room - 1)) continue;
      const s = Math.hypot(x + B.w / 2 - towards.x, y + B.h / 2 - towards.y) + rnd() * 6; if (s < score) { score = s; best = [x, y]; }
    }
    if (!best) return false; const [x, y] = best;
    for (let j = y - room; j < y + B.h + room; j++) for (let i = x - 1; i <= x + B.w; i++) { const body = j >= y && j < y + B.h && i >= x && i < x + B.w, yard = j >= y - 1 && j <= y + B.h; twice(i, j, t => { keep[t] = body ? 2 : 1; if (yard) ground[t] = PAVED; }); }
    map.buildings.push({ id: map.buildings.length + 1, kind, zone: z.id, x, y, w: B.w, h: B.h }); map.buildings.push({ id: map.buildings.length + 1, kind, zone: twin(z).id, x: w - x - B.w, y: h - y - B.h, w: B.w, h: B.h }); return true;
  };
  const centre = z => ({ x: z.x + z.w / 2, y: z.y + z.h / 2 });
  if (!build(home, 'fort', { x: cornerX ? w - 5 : 5, y: cornerY ? h - 6 : 6 }) || !build(home, 'robotworks', centre(home))) return null;
  const works = [L.works[0], ...shuffle(L.works.slice(1), rnd)]; for (let i = 1; i < mine.length; i++) if (works[i - 1] && !build(mine[i], works[i - 1], { x: mine[i].x + mine[i].w * between(0.3, 0.7), y: mine[i].y + mine[i].h * between(0.3, 0.7) })) return null;

  // flags
  const exits = map.buildings.map(b => ({ x: b.x + b.w / 2, y0: b.y - 2, y1: b.y + b.h + 2 }));
  const clearFor = (x, y, r) => { for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (!inside(i, j) || keep[at(i, j)] === 2 || (ground[at(i, j)] !== GROUND && ground[at(i, j)] !== PAVED && ground[at(i, j)] !== ROUGH)) return false; return true; };
  for (const z of mine) {
    const c = centre(z), b = map.buildings.filter(o => o.zone === z.id && o.kind !== 'fort')[0]; let best = null, score = 1e9;
    for (let i = 0; i < 120; i++) {
      const x = z.x + 2 + Math.floor(rnd() * (z.w - 4)), y = z.y + 2 + Math.floor(rnd() * (z.h - 4)); if (!clearFor(x, y, 2) || exits.some(e => Math.abs(x + 0.5 - e.x) < 2.5 && y >= e.y0 && y <= e.y1)) continue;
      const near = b ? rectGap(b, x + 0.5, y + 0.5) : 4, s = Math.hypot(x - c.x, y - c.y) * 0.6 + Math.abs(near - 4) + rnd() * 3; if (s < score) { score = s; best = [x, y]; }
    }
    if (!best) return null; const [x, y] = best; z.flag = { x: x + 0.5, y: y + 0.5 }; twin(z).flag = { x: w - x - 0.5, y: h - y - 0.5 };
    for (let j = y - 2; j <= y + 2; j++) for (let i = x - 2; i <= x + 2; i++) twice(i, j, t => { if (!keep[t]) keep[t] = 1; });
  }
  const middle = zones.find(z => !z.flag); if (middle) { middle.flag = { x: w / 2, y: h / 2 }; for (let j = h / 2 - 3; j <= h / 2; j++) for (let i = w / 2 - 3; i <= w / 2 + 2; i++) twice(i, j, t => { keep[t] = 1; }); }

  // roads: cheap along the middle of one that is there already, so they run together instead of side by side; over whole bridges only
  const stride = w + 2, plan = new Uint8Array(stride * (h + 2)), dist = new Uint16Array(plan.length), wander = makeNoise(w, h, 6, rnd), deck = new Uint8Array(n);
  for (const b of map.bridges) if (!b.broken) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) deck[at(x, y)] = 1;
  const price = t => { const g = ground[t]; if (keep[t] === 2 || (!deck[t] && (g === WATER || g === DEEP))) return 0; return deck[t] ? 8 : g === ROAD ? 5 : g === PAVED ? 10 : 12 + Math.floor(wander(t % w, (t / w) | 0) * 16); };
  for (let t = 0; t < n; t++) plan[((t / w | 0) + 1) * stride + t % w + 1] = price(t);
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * stride + x; if (plan[i] && (!plan[i - 1] || !plan[i + 1] || !plan[i - stride] || !plan[i + stride])) plan[i] = Math.min(50, plan[i] + 12); }
  const cell = p => (Math.floor(p.y) + 1) * stride + Math.floor(p.x) + 1, brush = level < 3 ? [0, 1] : [-1, 1];
  const road = (from, to) => {
    const a = cell(from), goal = cell(to); flood(plan, stride, [goal], dist, a); if (dist[a] === FAR) return false;
    for (let c = a, guard = 0; guard < 2000; guard++) {
      const x = c % stride - 1, y = (c / stride | 0) - 1;
      for (let j = brush[0]; j <= brush[1]; j++) for (let i = brush[0]; i <= brush[1]; i++) twice(x + i, y + j, t => { const p = ((t / w | 0) + 1) * stride + t % w + 1; if (keep[t] !== 2 && ground[t] === GROUND) { ground[t] = ROAD; plan[p] = 11; } if (!i && !j && plan[p]) plan[p] = 4; });
      for (let j = brush[0] - 1; j <= brush[1] + 1; j++) for (let i = brush[0] - 1; i <= brush[1] + 1; i++) twice(x + i, y + j, t => { if (!keep[t]) keep[t] = 1; });
      if (c === goal) break; let next = -1, best = dist[c];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { const k = c + j * stride + i; if (dist[k] < best && plan[k] && (!i || !j || (plan[c + i] && plan[c + j * stride]))) { best = dist[k]; next = k; } }
      if (next < 0) return false; c = next;
    }
    return true;
  };
  if (!road(home.flag, away.flag)) return null;
  for (const z of mine) { for (const b of map.buildings) if (b.zone === z.id) { if (!road(doorOf(b), z.flag)) return null; } if (z !== home && !road(z.flag, home.flag)) return null; }
  if (middle && !road(middle.flag, home.flag)) return null;
  const tied = new Set(); for (const z of mine) for (const o of zones) if (o !== z && !tied.has(o.id + z.id * 99) && ((Math.abs(o.x - z.x) < 1 && (o.y === z.y + z.h || z.y === o.y + o.h)) || (Math.abs(o.y - z.y) < 1 && (o.x === z.x + z.w || z.x === o.x + o.w))) && rnd() < 0.45) { tied.add(z.id + o.id * 99); road(z.flag, o.flag); }
  for (let i = 0; i < map.bridges.length; i += 2) { const b = map.bridges[i], v = b.way === 'v', ends = v ? [{ x: b.x + 2, y: b.y - 1 }, { x: b.x + 2, y: b.y + b.h }] : [{ x: b.x - 1, y: b.y + 2 }, { x: b.x + b.w, y: b.y + 2 }];
    for (const e of ends) { const near = zones.slice().sort((p, q) => Math.hypot(p.flag.x - e.x, p.flag.y - e.y) - Math.hypot(q.flag.x - e.x, q.flag.y - e.y)); if (!road(e, near[0].flag)) return null; } }

  // things to climb into: the best ones nearest the middle of the map, where both sides have as far to go
  const spot = (x0, y0, near, most, r) => { for (let i = 0; i < 160; i++) { const a = rnd() * Math.PI * 2, d = between(near, most), x = Math.floor(x0 + Math.cos(a) * d), y = Math.floor(y0 + Math.sin(a) * d); let good = inside(x - r, y - r) && inside(x + r, y + r) && Math.hypot(x - (w - 1 - x), y - (h - 1 - y)) > 4 && !exits.some(e => Math.abs(x + 0.5 - e.x) < 2.6 && y >= e.y0 - 2 && y <= e.y1 + 2);
    for (let j = y - r; j <= y + r && good; j++) for (let k = x - r; k <= x + r; k++) { const g = ground[at(k, j)]; if (taken[at(k, j)] || keep[at(k, j)] === 2 || (g !== GROUND && g !== PAVED) || (i < 90 && keep[at(k, j)] && g !== PAVED)) { good = false; break; } } if (good) return [x, y]; } return null; };
  const taken = new Uint8Array(n); for (const z of zones) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = Math.floor(z.flag.x) + i, y = Math.floor(z.flag.y) + j; if (inside(x, y)) taken[at(x, y)] = 1; }
  const take = (x, y, r) => { for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) twice(i, j, t => { taken[t] = 1; if (!keep[t]) keep[t] = 1; }); };
  const put = (list, kind, x, y, side) => { list.push({ kind, side, x: x + 0.5, y: y + 0.5 }); list.push({ kind, side: side < 0 ? -1 : 1 - side, x: w - x - 0.5, y: h - y - 0.5 }); };
  const others = mine.slice(1).sort((a, b) => Math.hypot(centre(a).x - w / 2, centre(a).y - h / 2) - Math.hypot(centre(b).x - w / 2, centre(b).y - h / 2));
  L.empty.forEach((kind, i) => { const z = others[i % others.length], p = spot(z.flag.x, z.flag.y, 4, 10, 1); if (p) { take(p[0], p[1], 1); put(map.units, kind, p[0], p[1], -1); } else map.short = 1; });
  L.emptyGuns.forEach((kind, i) => { const z = others[(others.length * 2 - 1 - i) % others.length], p = spot(z.flag.x, z.flag.y, 3, 7, 1); if (p) { take(p[0], p[1], 1); put(map.guns, kind, p[0], p[1], -1); } else map.short = 1; });
  if (map.short) return null;
  L.start.forEach((kind, i) => { const p = spotStart(i); if (p) { take(p[0], p[1], 0); const foe = L.foe ? L.foe[i] : kind; map.units.push({ kind, side: 0, x: p[0] + 0.5, y: p[1] + 0.5 }); if (foe) map.units.push({ kind: foe, side: 1, x: w - p[0] - 0.5, y: h - p[1] - 0.5 }); } else map.short = 1; });
  if (map.short) return null;
  function spotStart() { for (let r = 2; r < 12; r += 0.5) for (let k = 0; k < 10; k++) { const a = rnd() * Math.PI * 2, x = Math.floor(home.flag.x + Math.cos(a) * r), y = Math.floor(home.flag.y + Math.sin(a) * r); if (!clearStart(x, y) || map.units.some(u => Math.hypot(u.x - x - 0.5, u.y - y - 0.5) < 2.2)) continue; return [x, y]; } return null; }
  function clearStart(x, y) { for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (!inside(i, j) || keep[at(i, j)] === 2 || ground[at(i, j)] === bed && ground[at(i, j)] !== GROUND) return false; return true; }

  // cliffs: ridges along the borders of territories, broken where a road goes through, and some lumps between. Never on ground that has to stay open
  const rock = t => { if (!keep[t] && ground[t] === GROUND) ground[t] = CLIFF; };
  const disc = (x, y, r, f) => { for (let j = Math.floor(y - r); j <= y + r + 1; j++) for (let i = Math.floor(x - r); i <= x + r + 1; i++) if ((i - x) * (i - x) + (j - y) * (j - y) <= r * r) twice(i, j, f); };
  if (!plain) {
    for (const z of mine) for (const [x0, y0, x1, y1] of [[z.x + z.w, z.y, z.x + z.w, z.y + z.h], [z.x, z.y + z.h, z.x + z.w, z.y + z.h], [z.x, z.y, z.x, z.y + z.h], [z.x, z.y, z.x + z.w, z.y]]) {
      if (x0 < 2 && x1 < 2 || y0 < 2 && y1 < 2 || x0 > w - 2 && x1 > w - 2 || y0 > h - 2 && y1 > h - 2 || rnd() > L.cliffs * 0.75) continue;
      const long = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / long, uy = (y1 - y0) / long, a = between(0, long * 0.35), b = between(long * 0.55, long), size = between(0.9, 1.5), bend = between(0.8, 2.6), turn = rnd() * 7;
      for (let s = a; s <= b; s += 0.6) { const f = bend * Math.sin(s * 0.33 + turn); disc(x0 + ux * s - uy * f, y0 + uy * s + ux * f, size + 0.4 * Math.sin(s * 0.9 + turn), rock); }
    }
    const lumps = Math.round(L.cliffs * n / 1400); for (let i = 0; i < lumps; i++) { const x = rnd() * w, y = rnd() * h, r = between(1.2, 2.4); disc(x, y, r, rock); disc(x + between(-2, 2), y + between(-2, 2), r * 0.8, rock); }
    if (level > 2) { const edge = makeNoise(w, h, 7, rnd); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.min(x, y, w - 1 - x, h - 1 - y); if (d < 4 && d < (edge(x, y) - 0.42) * 14) rock(at(x, y)); } }
  }
  // loose crumbs of cliff go, and ground that is shut in becomes cliff
  const seen = new Uint8Array(n), stack = []; const gather = (i, same) => { const list = [i]; seen[i] = 1; stack.length = 0; stack.push(i); while (stack.length) { const c = stack.pop(), x = c % w; for (const j of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (j >= 0 && j < n && !seen[j] && same(j)) { seen[j] = 1; list.push(j); stack.push(j); } } return list; };
  for (let i = 0; i < n; i++) if (!seen[i] && ground[i] === CLIFF) { const list = gather(i, j => ground[j] === CLIFF); if (list.length < 5) for (const j of list) ground[j] = GROUND; }
  seen.fill(0); const walk = j => deck[j] || (ground[j] !== CLIFF && ground[j] !== DEEP); gather(at(Math.floor(home.flag.x), Math.floor(home.flag.y)), walk); for (let i = 0; i < n; i++) if (!seen[i] && ground[i] === GROUND && !keep[i]) ground[i] = CLIFF;

  // rough ground and pools
  const rough = makeNoise(w, h, 5, rnd), pool = makeNoise(w, h, 8, rnd); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = at(x, y); if (ground[t] !== GROUND) continue; if (level > 2 && !keep[t] && pool(x, y) > 0.74) ground[t] = bed; else if (rough(x, y) > (level < 2 ? 0.72 : 0.64)) ground[t] = ROUGH; }

  // rocks, drums, crates
  const put1 = (list, x, y) => { if (!inside(x, y)) return false; const t = at(x, y), t2 = n - 1 - t; if (keep[t] || t === t2 || (ground[t] !== GROUND && ground[t] !== ROUGH)) return false; keep[t] = keep[t2] = 2; list.push({ x: x + 0.5, y: y + 0.5 }); list.push({ x: w - x - 0.5, y: h - y - 0.5 }); return true; };
  for (let i = 0, guard = 0; i < L.rocks && guard < 400; guard++) { let x = Math.floor(rnd() * w), y = Math.floor(rnd() * h); if (!put1(map.rocks, x, y)) continue; i++; const more = 1 + Math.floor(rnd() * 5); for (let k = 0; k < more; k++) { const a = Math.floor(rnd() * 4); x += [1, -1, 0, 0][a]; y += [0, 0, 1, -1][a]; put1(map.rocks, x, y); } if (L.drums && i % 3 === 0) put1(map.drums, x + 1, y); }
  for (let i = 0, guard = 0; i < L.drums && guard < 900; guard++) { const near = guard < 400 && map.guns.length ? map.guns[Math.floor(rnd() * map.guns.length)] : null, x = Math.floor(near ? near.x + between(-7, 7) : rnd() * w), y = Math.floor(near ? near.y + between(-7, 7) : rnd() * h); if (put1(map.drums, x, y)) { i++; if (rnd() < 0.5) put1(map.drums, x + 1, y); } }
  for (let i = 0; i < L.crates; i++) { const z = mine[1 + Math.floor(rnd() * (mine.length - 1))], p = spot(z.flag.x, z.flag.y, 5, 12, 0); if (!p) return null; take(p[0], p[1], 1); keep[at(p[0], p[1])] = keep[n - 1 - at(p[0], p[1])] = 1; map.crates.push({ x: p[0] + 0.5, y: p[1] + 0.5 }, { x: w - p[0] - 0.5, y: h - p[1] - 0.5 }); }
  for (let i = 0; i < n / 45; i++) { const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), t = at(x, y); if (keep[t] !== 2 && !taken[t] && (ground[t] === GROUND || ground[t] === ROUGH)) { taken[t] = 1; map.decor.push({ x: x + 0.5, y: y + 0.5, n: Math.floor(rnd() * 8) }); } }
  return map;
}

/* Everything that would spoil a game: two things in one place, a door or a flag shut in, something out of reach on foot or on tracks (bridges that are
   broken don't count as a way), or the two halves not being the same. */
function check(map) {
  const wrong = [], L = LEVELS[map.level], { w, h, ground, zones, buildings, bridges } = map, n = w * h, used = new Uint8Array(n), fault = text => { if (wrong.length < 30) wrong.push(text); };
  if (w !== L.w || h !== L.h || ground.length !== n) fault('the size is wrong'); if (zones.length !== L.zones) fault(`${zones.length} territories`);
  const claim = (x, y, ww, hh, what, on) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) { if (i < 0 || j < 0 || i >= w || j >= h) { fault(`${what} sticks out of the map`); return; } const t = j * w + i; if (used[t]) fault(`${what} on top of something at ${i}, ${j}`); used[t] = 1; const g = ground[t], dry = g !== WATER && g !== DEEP && g !== CLIFF; if (on === 'dry' ? !dry : g !== WATER && g !== DEEP) fault(`${what} on the wrong ground at ${i}, ${j}`); } };
  for (const b of buildings) claim(b.x, b.y, b.w, b.h, b.kind, 'dry'); for (const b of bridges) claim(b.x, b.y, b.w, b.h, 'bridge', 'wet');
  for (const [list, name] of [[map.rocks, 'rock'], [map.drums, 'drum'], [map.crates, 'crate'], [map.guns, 'gun'], [map.units, 'unit']]) for (const o of list) claim(Math.floor(o.x), Math.floor(o.y), 1, 1, name, 'dry');
  for (const z of zones) { claim(Math.floor(z.flag.x), Math.floor(z.flag.y), 1, 1, 'flag', 'dry'); if (z.flag.x < z.x || z.flag.y < z.y || z.flag.x > z.x + z.w || z.flag.y > z.y + z.h) fault('a flag outside its territory'); }
  const over = new Uint8Array(n); for (const z of zones) for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) over[y * w + x]++; for (let i = 0; i < n; i++) if (over[i] !== 1) { fault('the territories don\'t fit together'); break; }
  for (const b of buildings) { const z = zones[b.zone]; if (b.x < z.x || b.y < z.y || b.x + b.w > z.x + z.w || b.y + b.h > z.y + z.h) fault(`${b.kind} outside its territory`); }
  // the same after half a turn
  for (let i = 0; i < n >> 1; i++) if (ground[i] !== ground[n - 1 - i]) { fault(`the ground differs at ${i % w}, ${i / w | 0}`); break; }
  const same = (list, name, key) => { const all = new Set(list.map(o => key(o, o.x, o.y))); for (const o of list) if (!all.has(key(o, w - o.x - (o.w || 0), h - o.y - (o.h || 0), true))) { fault(`a ${name} without a twin`); return; } };
  same(zones, 'territory', (o, x, y, t) => `${x},${y},${o.w},${o.h},${t && o.side >= 0 ? 1 - o.side : o.side}`); same(zones.map(z => z.flag), 'flag', (o, x, y) => `${x},${y}`); same(buildings, 'building', (o, x, y) => `${o.kind},${x},${y}`); same(bridges, 'bridge', (o, x, y) => `${o.way},${x},${y},${o.w},${o.h},${o.broken}`);
  same(map.rocks, 'rock', (o, x, y) => `${x},${y}`); same(map.drums, 'drum', (o, x, y) => `${x},${y}`); same(map.crates, 'crate', (o, x, y) => `${x},${y}`); same(map.guns, 'gun', (o, x, y) => `${o.kind},${x},${y}`); same(L.foe ? map.units.filter(u => u.side < 0) : map.units, 'unit', (o, x, y, t) => `${o.kind},${x},${y},${t && o.side >= 0 ? 1 - o.side : o.side}`);
  if (wrong.length) return wrong;
  // room at doors and flags
  const g = makeGrids(map, map.rocks, map.drums, bridges), s = g.stride, cell = (x, y) => (Math.floor(y) + 1) * s + Math.floor(x) + 1;
  for (const b of buildings) { const d = doorOf(b); for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) if (!g.cost[1][cell(d.x + i, d.y + j)]) { fault(`the door of ${b.kind} is shut in`); i = 2; j = 2; } }
  for (const z of zones) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!g.cost[1][cell(z.flag.x + i, z.flag.y + j)]) { fault('a flag is shut in'); i = j = 2; }
  // reach: on tracks only where two tiles side by side are free all the way, so that nothing has to squeeze
  const home = buildings.find(b => b.kind === 'fort' && zones[b.zone].home === 0); if (!home) return ['no fort'];
  for (let c = 0; c < 2; c++) {
    const pass = g.cost[c], grid = c ? new Uint8Array(g.n) : pass, part = new Uint16Array(g.n); if (c) for (let i = 0; i < g.n - s - 1; i++) grid[i] = pass[i] && pass[i + 1] && pass[i + s] && pass[i + s + 1] ? 1 : 0; pieces(grid, s, part);
    const where = (x, y) => { const i = cell(x, y); return c ? part[i] || part[i - 1] || part[i - s] || part[i - s - 1] : part[i]; }, d = doorOf(home), main = where(d.x, d.y), how = c ? 'on tracks' : 'on foot';
    for (const b of buildings) { const q = doorOf(b); if (where(q.x, q.y) !== main) fault(`${b.kind} can't be reached ${how}`); } for (const z of zones) if (where(z.flag.x, z.flag.y) !== main) fault(`a flag can't be reached ${how}`);
    for (const o of [...map.units, ...map.guns, ...map.crates]) if (where(o.x, o.y) !== main) fault(`a ${o.kind || 'crate'} can't be reached ${how}`);
  }
  // the right number of everything
  const many = kind => buildings.filter(b => b.kind === kind).length, twiceOf = kind => 2 * L.works.filter(k => k === kind).length; if (many('fort') !== 2) fault('not two forts'); if (many('robotworks') !== 2 + twiceOf('robotworks') || many('motorworks') !== twiceOf('motorworks') || many('radar') !== twiceOf('radar') || many('garage') !== twiceOf('garage')) fault('buildings are missing');
  if (bridges.length !== L.bridges * 2) fault(`${bridges.length} bridges`); if (map.guns.length !== L.emptyGuns.length * 2) fault('guns are missing');
  return wrong;
}

// ------------------------------------------------------------------------------------------------------------------------------ the world
/* world._ holds what can be worked out again: the grids, distance fields, a table of units by number. It isn't listed, so it isn't saved. */
function makeWorld(map, options) {
  options = options || {}; const L = LEVELS[map.level], seed = mix(map.seed + 11, map.level * 31);
  const world = { version: VERSION, t: 0, tick: 0, level: map.level, map, units: [], buildings: [], zones: map.zones.map(z => ({ ...z, flag: { ...z.flag }, taken: 0 })),
    rocks: map.rocks.map(r => ({ x: r.x, y: r.y, hp: ROCK_HP })), drums: map.drums.map(r => ({ x: r.x, y: r.y, hp: DRUM_HP })), crates: map.crates.map(r => ({ x: r.x, y: r.y })), gone: [], lose: options.lose === undefined ? L.lose : !!options.lose,
    bridges: map.bridges.map(b => ({ ...b, hp: b.broken ? 0 : BRIDGE_HP, maxHp: BRIDGE_HP })), shots: [], news: [], over: null, radar: [false, false],
    counts: { flags: [0, 0], smashed: [0, 0], lost: [0, 0], made: [0, 0] }, brains: [null, null], nextId: 1, dice: seed, weak: [0, 0], alarmAt: [-99, -99] };
  const given = options.brains || [null, true]; for (let s = 0; s < 2; s++) { const b = given[s]; world.brains[s] = b ? { ...L.brain, ...(b === true ? {} : b), next: 1, raids: [], raidId: 1 } : null; }
  for (const b of map.buildings) {
    const side = map.zones[b.zone].side, hp = b.kind === 'fort' ? L.fort.hp : BUILDINGS[b.kind].hp, now = { id: b.id, kind: b.kind, zone: b.zone, x: b.x, y: b.y, w: b.w, h: b.h, side, hp, maxHp: hp, wrecked: false, making: null, left: 0, secs: 0, full: false, hurtAt: -99, state: 0,
      choices: b.kind === 'fort' ? L.robots.slice(0, 2) : b.kind === 'robotworks' ? [...L.robots, ...L.guns] : b.kind === 'motorworks' ? L.vehicles.slice() : [] };
    // a fort's two guns stand half way down its sides, where they cover the same ground whichever way the fort faces the enemy; they have to be silenced before robots can get in
    if (b.kind === 'fort') { now.open = false; now.guns = [0.9, b.w - 0.9].map(x => ({ x: b.x + x, y: b.y + b.h / 2, hp: L.fort.gun, maxHp: L.fort.gun, cool: 0, aim: 2, firing: 99, target: 0 })); }
    world.buildings.push(now);
  }
  attach(world, options.rnd);
  for (const b of world.buildings) if (b.side >= 0 && MAKES[b.kind]) b.making = firstChoice(world, b);
  for (const u of map.guns) addUnit(world, u.kind, u.side, u.x, u.y); for (const u of map.units) addUnit(world, u.kind, u.side, u.x, u.y);
  countFlags(world); for (const b of world.buildings) b.secs = secsOf(world, b); return world;
}
function attach(world, rnd) {
  const g = makeGrids(world.map, world.rocks, world.drums, world.bridges), hidden = { grid: g, gen: 1, part: [new Uint16Array(g.n), new Uint16Array(g.n)], partGen: 0, fields: new Map(), spare: [], wishes: [], byId: new Map(), rnd: null };
  hidden.rnd = typeof rnd === 'function' ? rnd : () => { world.dice = (world.dice + 0x6D2B79F5) | 0; let t = Math.imul(world.dice ^ (world.dice >>> 15), 1 | world.dice); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Object.defineProperty(world, '_', { value: hidden, enumerable: false, configurable: true }); for (const u of world.units) hidden.byId.set(u.id, u);
}
function tell(world, what, x, y, side, more) { const n = { what, x, y, side }; if (more) Object.assign(n, more); if (world.news.length > 300) world.news.splice(0, 150); world.news.push(n); }
function addUnit(world, kind, side, x, y, men) {
  const K = KINDS[kind], robot = K.type === 'robot', m = robot ? men || K.men : 1, hp = K.hp * m, facing = side === 1 ? 2 : side === 0 ? 0 : (world.nextId * 3) & 7;
  const u = { id: world.nextId++, kind, type: K.type, side, x, y, px: x, py: y, dir: facing, head: facing * Math.PI / 4, aim: facing, moving: false, men: m, hp, maxHp: K.hp * (robot ? K.men : 1), driver: !robot && side >= 0 ? 'rivet' : null, riders: 0, riderKind: null, riderHp: 0, bombs: 0,
    state: 'idle', firing: 99, flash: 0, spots: [], target: null, order: null, want: false, cool: 0, bombCool: 0, scanAt: 0, mindAt: 0, seeB: 0, wayX: x, wayY: y, wayT: 0, jamX: x, jamY: y, jamT: 0, jam: 0, ghost: 0, pulled: 0, pulledAt: 0, hurtAt: -99, hurtBy: 0, dodgeX: 0, dodgeY: 0, dodgeT: 0, pushX: 0, pushY: 0, vx: 0, vy: 0, facing: false, shooter: 0, nearT: 0, raid: 0, post: -1, postAt: 0 };
  if (robot) for (let i = 0; i < m; i++) { const o = PLACES[m][i]; u.spots.push({ x: x + o[0], y: y + o[1], px: x + o[0], py: y + o[1], dir: facing, moving: false }); }
  world.units.push(u); world._.byId.set(u.id, u); return u;
}
// where the men of a squad stand round its middle (looking east)
const PLACES = { 1: [[0, 0]], 2: [[0.15, -0.5], [-0.15, 0.5]], 3: [[0.45, 0], [-0.3, -0.6], [-0.3, 0.6]] };
function unitOf(world, id) { return id ? world._.byId.get(id) : undefined; }
function manned(u) { return u.type === 'robot' || u.driver !== null; }
function buildingOf(world, id) { for (const b of world.buildings) if (b.id === id) return b; return null; }
function countFlags(world) { const f = world.counts.flags; f[0] = f[1] = 0; for (const z of world.zones) if (z.side >= 0) f[z.side]++; world.radar[0] = world.radar[1] = false; for (const b of world.buildings) if (b.kind === 'radar' && b.side >= 0 && !b.wrecked) world.radar[b.side] = true; }
function worth(u) { const K = KINDS[u.kind]; if (u.type === 'robot') return K.worth * u.hp / u.maxHp; let v = K.worth * (0.35 + 0.65 * u.hp / u.maxHp); if (u.riders) v += KINDS[u.riderKind].worth * u.riders / KINDS[u.riderKind].men * 1.5; return v; }

// --------------------------------------------------------------------------------------------------------- finding the way
function changed(world, x0, y0, x1, y1) { const s = world._; gridCosts(s.grid, world.map.ground, x0, y0, x1, y1); s.gen++; }
function partsNow(world) { const s = world._; if (s.partGen !== s.gen) { pieces(s.grid.cost[0], s.grid.stride, s.part[0]); pieces(s.grid.cost[1], s.grid.stride, s.part[1]); s.partGen = s.gen; } return s.part; }
function tileAt(g, x, y) { return (clamp(Math.floor(y), 0, g.h - 1) + 1) * g.stride + clamp(Math.floor(x), 0, g.w - 1) + 1; }
// the field to a tile for a class, or null while it still has to be made. An old one will do until the new one is ready
function fieldTo(world, cls, tile) {
  const s = world._, key = tile * 2 + cls; let f = s.fields.get(key);
  if (!f) { f = { key, cls, tile, gen: 0, used: 0, wished: false, dist: null }; s.fields.set(key, f); }
  f.used = world.tick; if (f.gen !== s.gen && !f.wished) { f.wished = true; if (f.dist) s.wishes.push(f); else s.wishes.unshift(f); }
  return f.dist;
}
const KEEP_FIELDS = 72;   // 72 fields of a level 5 map are about 2.4 MB
function makeFields(world) {
  const s = world._; let budget = s.grid.n > 9000 ? 1 : 3;   // one flood on the biggest map takes about a millisecond
  while (budget-- > 0 && s.wishes.length) {
    const f = s.wishes.shift(); if (!f.dist) { if (s.fields.size > KEEP_FIELDS) { let old = null; for (const o of s.fields.values()) if (o !== f && !o.wished && (!old || o.used < old.used)) old = o; if (old && old.used < world.tick - 20) { s.fields.delete(old.key); if (old.dist) s.spare.push(old.dist); } } f.dist = s.spare.pop() || new Uint16Array(s.grid.n); }
    goalTile[0] = f.tile; flood(s.grid.cost[f.cls], s.grid.stride, goalTile, f.dist); f.gen = s.gen; f.wished = false;
  }
}
const goalTile = [0], SIZE = [0.2, 0.45];   // half the room a unit needs to stand on
function canStand(g, cls, x, y) {
  const r = SIZE[cls], b = g.base[cls], s = g.stride; if (x < r || y < r || x > g.w - r || y > g.h - r) return false;
  const a = Math.floor(x - r) + 1, c = Math.floor(x + r) + 1, p = (Math.floor(y - r) + 1) * s, q = (Math.floor(y + r) + 1) * s; return b[p + a] !== 0 && b[p + c] !== 0 && b[q + a] !== 0 && b[q + c] !== 0;
}
// can it walk straight there without touching anything, over ground no dearer than `dear`
function clearWalk(g, cls, x0, y0, x1, y1, dear) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.45), c = g.cost[cls]; if (!canStand(g, cls, x1, y1)) return false;
  for (let i = 1; i <= n; i++) { const x = x0 + dx * i / n, y = y0 + dy * i / n; if (!canStand(g, cls, x, y) || c[(Math.floor(y) + 1) * g.stride + Math.floor(x) + 1] > dear) return false; } return true;
}
// the nearest tile to x, y that hangs together with where the unit stands
function reachable(world, u, x, y) {
  const g = world._.grid, cls = u.type === 'robot' ? 0 : 1, part = partsNow(world)[cls], here = part[tileAt(g, u.x, u.y)], t = tileAt(g, x, y); if (part[t] === here || !here) return t;
  let best = -1, score = 1e9; for (let r = 1; r < 60 && (best < 0 || r * r < score); r++) for (let k = -r; k <= r; k++) for (let e = 0; e < 4; e++) {
    const i = Math.floor(x) + (e === 0 ? k : e === 1 ? k : e === 2 ? -r : r), j = Math.floor(y) + (e === 0 ? -r : e === 1 ? r : k); if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue; const d = (i + 0.5 - x) * (i + 0.5 - x) + (j + 0.5 - y) * (j + 0.5 - y); if (d < score && part[(j + 1) * g.stride + i + 1] === here) { score = d; best = (j + 1) * g.stride + i + 1; } }
  return best < 0 ? tileAt(g, u.x, u.y) : best;
}
// Sets the unit's next point to walk to on its way to x, y. Answers false when it is as near as it can get
const trail = new Int32Array(12);
function findWay(world, u, x, y, straight) {
  const g = world._.grid, cls = u.type === 'robot' ? 0 : 1, s = g.stride, o = u.order; u.wayT = 0.3 + world._.rnd() * 0.15;
  const near = Math.hypot(x - u.x, y - u.y); if ((straight || near < 9) && clearWalk(g, cls, u.x, u.y, x, y, cls ? 17 : 14)) { u.wayX = x; u.wayY = y; return true; }
  let tile = o && o.wayTile; if (!o || o.wayGen !== world._.gen || Math.abs(o.wayX - x) > 2 || Math.abs(o.wayY - y) > 2) { tile = reachable(world, u, x, y); if (o) { o.wayTile = tile; o.wayGen = world._.gen; o.wayX = x; o.wayY = y; } }
  const here = tileAt(g, u.x, u.y); if (here === tile) { u.wayX = tile % s - 0.5; u.wayY = (tile / s | 0) - 0.5; return Math.hypot(u.wayX - u.x, u.wayY - u.y) > 0.3; }
  const f = fieldTo(world, cls, tile); if (!f) { u.wayT = 0.05; u.wayX = u.x; u.wayY = u.y; return true; }
  if (f[here] === FAR) { u.wayX = here % s - 0.5; u.wayY = (here / s | 0) - 0.5; return true; }
  const c = g.cost[cls]; let at = here, n = 0, dear = c[here];
  while (n < 9 && at !== tile) { let best = f[at], to = -1; const E = c[at + 1], W = c[at - 1], S = c[at + s], N = c[at - s]; if (E && f[at + 1] < best) { best = f[at + 1]; to = at + 1; } if (W && f[at - 1] < best) { best = f[at - 1]; to = at - 1; } if (S && f[at + s] < best) { best = f[at + s]; to = at + s; } if (N && f[at - s] < best) { best = f[at - s]; to = at - s; }
    if (E && S && c[at + s + 1] && f[at + s + 1] < best) { best = f[at + s + 1]; to = at + s + 1; } if (W && S && c[at + s - 1] && f[at + s - 1] < best) { best = f[at + s - 1]; to = at + s - 1; } if (E && N && c[at - s + 1] && f[at - s + 1] < best) { best = f[at - s + 1]; to = at - s + 1; } if (W && N && c[at - s - 1] && f[at - s - 1] < best) { best = f[at - s - 1]; to = at - s - 1; }
    if (to < 0) break; trail[n++] = to; at = to; }
  // the farthest of those tiles that it can walk to in a straight line, over nothing worse than the way itself
  let k = 0; for (let i = 0; i < n; i++) { dear = Math.max(dear, c[trail[i]]); const tx = trail[i] % s - 0.5, ty = (trail[i] / s | 0) - 0.5; if (clearWalk(g, cls, u.x, u.y, tx, ty, dear)) k = i + 1; else if (i > k + 2) break; }
  // none: first to the middle of its own tile, and from there the next tile is always free (it slides along the edge)
  if (!k && n && Math.hypot(here % s - 0.5 - u.x, (here / s | 0) - 0.5 - u.y) < 0.3) k = 1;
  const to = k ? trail[k - 1] : here; u.wayX = to % s - 0.5; u.wayY = (to / s | 0) - 0.5; return true;
}
// roughly how many seconds the way to a flag takes, by its field if there is one
function secondsTo(world, u, x, y) {
  const g = world._.grid, cls = u.type === 'robot' ? 0 : 1, speed = (KINDS[u.kind].speed || 1) * LEVELS[world.level].go, tile = tileAt(g, x, y), f = fieldTo(world, cls, tile), gap = Math.hypot(x - u.x, y - u.y); if (!f) return gap * 1.35 / speed;
  const d = f[tileAt(g, u.x, u.y)]; return d === FAR ? 1e9 : d / 10 / speed;
}

// --------------------------------------------------------------------------------------------------------- orders
/* unit.order: { to: 'go'|'flag'|'hit'|'board'|'siege'|'mend'|'span'|'garage'|'blast', x, y, id, own, at }. own: its own idea or the brain's wish, not a player's order. */
function setOrder(world, u, o) { o.at = world.t; u.order = o; if (!o.raid) { u.raid = 0; u.post = -1; } u.wayT = 0; u.jam = 0; u.jamT = 0; u.ghost = 0; u.dodgeT = 0; u.jamX = u.x; u.jamY = u.y; u.target = null; }
function order(world, ids, target) { giveOrder(world, ids, target, false); }
function giveOrder(world, ids, target, own) {
  if (world.over || !target) return; if (!Array.isArray(ids)) ids = [ids];
  const all = []; for (const id of ids) { const u = unitOf(world, id); if (u && u.side >= 0 && manned(u) && !all.includes(u)) all.push(u); }
  if (!all.length) return; const side = all[0].side;
  if (target.unit) {
    const v = unitOf(world, target.unit); if (!v) return;
    let seats = 1; const near = all.slice().sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y));
    for (const u of near) {
      const ride = v.kind === 'hauler' && v.side === u.side && !v.riders; if (v === u) continue;
      if (u.type === 'gun') { if (v.side !== u.side && v.side >= 0) u.target = v.id; continue; }
      if (u.type === 'robot' && seats > 0 && ((v.side < 0 && v.type !== 'robot') || ride)) { seats--; setOrder(world, u, { to: 'board', id: v.id, own }); }
      else if (v.side >= 0 && v.side !== u.side) setOrder(world, u, { to: 'hit', id: v.id, own });
      else if (u.kind === 'fixer' && v.type !== 'robot') setOrder(world, u, { to: 'mend', unit: v.id, own });
      else goTo(world, u, v.x, v.y, 1.5, own);
    }
    return;
  }
  if (target.zone !== undefined && target.zone !== null) { const z = world.zones[target.zone]; if (!z) return; all.forEach((u, i) => { if (u.type !== 'gun') setOrder(world, u, { to: 'flag', id: z.id, place: i, own }); }); return; }
  if (target.building) {
    const b = buildingOf(world, target.building); if (!b) return; const d = doorOf(b);
    all.forEach((u, i) => {
      if (u.type === 'gun') return;
      if (b.side < 0) setOrder(world, u, { to: 'flag', id: b.zone, place: i, own });
      else if (b.side !== u.side) setOrder(world, u, { to: 'siege', id: b.id, own });
      else if (u.kind === 'fixer' && b.hp < b.maxHp) setOrder(world, u, { to: 'mend', id: b.id, own });
      else if (b.kind === 'garage' && u.type === 'vehicle') setOrder(world, u, { to: 'garage', id: b.id, own });
      else goTo(world, u, d.x, d.y + 1, i, own);
    }); return;
  }
  if (target.bridge) {
    const b = world.bridges.find(o => o.id === target.bridge); if (!b) return; const x = b.x + b.w / 2, y = b.y + b.h / 2;
    all.forEach((u, i) => { if (u.type === 'gun') return; if (u.kind === 'fixer' && b.hp < b.maxHp) setOrder(world, u, { to: 'span', id: b.id, own }); else if (target.attack && !b.broken) setOrder(world, u, { to: 'blast', x, y, bridge: b.id, own }); else goTo(world, u, x, y, i, own); }); return;
  }
  if (typeof target.x === 'number' && typeof target.y === 'number') {
    const x = clamp(target.x, 0.5, world.map.w - 0.5), y = clamp(target.y, 0.5, world.map.h - 0.5), hard = solidAt(world, x, y) > 1;
    let i = 0; for (const u of all) { if (u.type === 'gun') continue; if (hard && (u.bombs || BURSTS[KINDS[u.kind].shot])) setOrder(world, u, { to: 'blast', x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, own }); else goTo(world, u, x, y, i, own); i++; }
  }
}
function solidAt(world, x, y) { const g = world._.grid; return g.solid[tileAt(g, x, y)]; }
// each of a group gets a place of its own round the point, on ground that hangs together with it
function goTo(world, u, x, y, i, own) {
  const g = world._.grid, cls = u.type === 'robot' ? 0 : 1, goal = reachable(world, u, x, y), here = partsNow(world)[cls][goal]; if (tileAt(g, x, y) !== goal) { x = goal % g.stride - 0.5; y = (goal / g.stride | 0) - 0.5; }
  let gx = x, gy = y; for (let k = Math.floor(i), tries = 0; k > 0 && tries < 12; tries++, k++) { const a = k * 2.4, r = 1.35 * Math.sqrt(k), nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (canStand(g, cls, nx, ny) && partsNow(world)[cls][tileAt(g, nx, ny)] === here) { gx = nx; gy = ny; break; } }
  if (!canStand(g, cls, gx, gy)) { gx = Math.floor(gx) + 0.5; gy = Math.floor(gy) + 0.5; }
  setOrder(world, u, { to: 'go', x: gx, y: gy, cx: x, cy: y, place: i, own });
}
function stopUnits(world, ids) { for (const id of Array.isArray(ids) ? ids : [ids]) { const u = unitOf(world, id); if (u) { u.order = null; u.target = null; u.want = false; u.mindAt = world.t + 3; } } }
// the squad in a hauler gets out beside it
function unload(world, ids) { for (const id of Array.isArray(ids) ? ids : [ids]) { const v = unitOf(world, id); if (v && v.riders) spill(world, v, 1); } }
function spill(world, v, share) { const K = KINDS[v.riderKind], hp = v.riderHp * share, men = Math.min(v.riders, Math.ceil(hp / K.hp)); if (men > 0) { const p = freeSpot(world, 0, v.x, v.y, 1.2), u = addUnit(world, v.riderKind, v.side, p.x, p.y, men); u.hp = hp; u.mindAt = world.t + 2; v.riders = 0; v.riderKind = null; v.riderHp = 0; return u; } v.riders = 0; v.riderKind = null; v.riderHp = 0; return null; }
function freeSpot(world, cls, x, y, r) { const g = world._.grid, part = partsNow(world)[cls], here = part[tileAt(g, x, y)]; for (let i = 0; i < 40; i++) { const a = i * 2.4, d = r + i * 0.08, nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d; if (!canStand(g, cls, nx, ny) || (here && part[tileAt(g, nx, ny)] !== here)) continue; let good = true; for (const u of world.units) if (Math.abs(u.x - nx) < 1 && Math.abs(u.y - ny) < 1) { good = false; break; } if (good) return { x: nx, y: ny }; } return { x, y }; }

// --------------------------------------------------------------------------------------------------------- factories
function firstChoice(world, b) { const c = b.choices; return b.kind === 'robotworks' ? c[Math.min(1, c.length - 1)] : c[0] || null; }
// how fast a side's factories go: 1 with one territory, 2.3 with about 85 in 100 of them
function landSpeed(world, side) { const n = world.counts.flags[side], all = world.zones.length; return 1 + 1.5 * clamp((n - 1) / (all - 1), 0, 1); }
function secsOf(world, b) {
  if (b.side < 0 || !b.making || b.wrecked) return 0; const brain = world.brains[b.side]; let speed = landSpeed(world, b.side) * (brain ? brain.pace : 1); const health = b.hp / b.maxHp; if (health < 0.66) speed *= 0.5 + health * 0.75;
  if (b.kind === 'fort') speed *= unitsOf(world, b.side) < 4 ? 2 : world.counts.flags[b.side] < 4 ? 1 : 0.5; return KINDS[b.making].secs / speed;   // a fort is half as quick, but hurries when little land or hardly anybody is left
}
function setMaking(world, id, kind) {
  const b = buildingOf(world, id); if (!b || !b.choices.includes(kind) || b.making === kind) return;
  // the work done so far counts for the new thing too, but never finishes it on the spot
  if (b.making) b.left = Math.min(0.85, b.left * KINDS[b.making].secs / KINDS[kind].secs); b.making = kind; b.full = false; b.secs = secsOf(world, b);
}
function unitsOf(world, side) { let n = 0; for (const u of world.units) if (u.side === side && u.type !== 'gun') n++; return n; }
function stepBuildings(world) {
  const L = LEVELS[world.level], news = world.tick % 20 === 0;
  for (const b of world.buildings) {
    if (b.side >= 0 && b.making && !b.wrecked) {
      if (news || !b.secs) b.secs = secsOf(world, b); if (b.left < 1) b.left = Math.min(1, b.left + STEP / b.secs);
      if (b.left >= 1 && (news || !b.full)) finish(world, b, L);
    }
    // forts mend themselves too, but no more after a quarter of an hour: a long war has to end. On the easy levels the computer's never does, so small attacks add up
    if (b.kind === 'fort' && (world.lose ? world.t > 900 : b.side === 1)) { stepFort(world, b, L); continue; }
    // everything owned mends itself very slowly (a wreck works again after about a minute and a half), a fort on the easy levels quicker
    if (b.hp < b.maxHp && b.side >= 0 && world.t - b.hurtAt > 12) { const kind = b.kind === 'fort' && !world.lose && b.side === 0 ? 0.02 : 0.0035; mend(world, b, b.maxHp * kind * STEP); if (b.guns) for (const q of b.guns) if (q.hp < q.maxHp) { q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.01 * STEP); } }
    if (b.kind === 'fort') stepFort(world, b, L);
  }
}
function mend(world, b, much) {
  b.hp = Math.min(b.maxHp, b.hp + much); const was = b.state; if (b.wrecked && b.hp > b.maxHp * 0.32) b.wrecked = false; b.state = b.wrecked ? 2 : b.hp < b.maxHp * 0.6 ? 1 : 0;
  if (b.state !== was) { tell(world, 'mended', b.x + b.w / 2, b.y + b.h / 2, b.side, { building: b.id, state: b.state }); if (was === 2) countFlags(world); }
}
function finish(world, b, L) {
  const K = KINDS[b.making], d = doorOf(b); let u = null;
  if (K.type === 'gun') {
    let lying = 0; for (const o of world.units) if (o.type === 'gun' && Math.abs(o.x - d.x) < 9 && Math.abs(o.y - d.y) < 9) lying++; if (lying >= 3) { b.full = true; return; }
    const p = freeSpot(world, 1, b.x + (lying % 2 ? -0.6 : b.w + 0.6), d.y + 0.6, 0.3); u = addUnit(world, b.making, -1, p.x, p.y);
  } else {
    if (unitsOf(world, b.side) >= L.cap) { b.full = true; return; }
    u = addUnit(world, b.making, b.side, d.x, d.y); u.dir = 2; u.head = Math.PI / 2; u.aim = 2; const p = freeSpot(world, u.type === 'robot' ? 0 : 1, d.x + (world._.rnd() - 0.5) * 4, d.y + 2, 0.2); setOrder(world, u, { to: 'go', x: p.x, y: p.y, cx: p.x, cy: p.y, place: 0, own: true, out: true });
  }
  b.left = 0; b.full = false; world.counts.made[b.side]++; tell(world, 'made', d.x, d.y, b.side, { unit: u.id, building: b.id, kind: u.kind });
  const brain = world.brains[b.side]; if (brain) { setMaking(world, b.id, pick(world, b, brain)); b.left = 0; }
}
function stepFort(world, b, L) {
  const F = L.fort; let up = 0; for (const q of b.guns) { q.firing += STEP; if (q.cool > 0) q.cool -= STEP; if (q.hp <= 0) continue; up++; if (world.over || q.cool > 0) continue;
    let best = null, score = 1e9; for (const u of world.units) if (u.side >= 0 && u.side !== b.side && manned(u)) { const d = Math.hypot(u.x - q.x, u.y - q.y); if (d < F.range && d < score) { score = d; best = u; } }
    if (!best) { q.cool = 0.3; continue; } q.cool = F.reload * (0.9 + world._.rnd() * 0.2); q.firing = 0; q.aim = dirOf(best.x - q.x, best.y - q.y); fire(world, q.x, q.y - 0.6, best, null, F.shot, F.damage, F.shot === 'shell' ? 1 : 0, F.versus || FORT_VERSUS, b.side, 0); }
  b.open = up === 0 || b.hp < b.maxHp * 0.35;
}
const FORT_VERSUS = [0.9, 0.8, 0.5];

// --------------------------------------------------------------------------------------------------------- shots
function fire(world, x, y, unit, building, shot, damage, splash, versus, side, from, atX, atY) {
  const rnd = world._.rnd; let tx, ty, far;
  if (unit) { tx = unit.x; ty = unit.y; far = Math.hypot(tx - x, ty - y); const time = far / SHOT_SPEED[shot]; if (unit.moving && BURSTS[shot]) { const lead = 0.35 + rnd() * 0.8; tx += unit.vx * time * lead; ty += unit.vy * time * lead; } const off = 0.02 * far + (BURSTS[shot] ? 0.15 : 0.05); tx += (rnd() - 0.5) * off * 2; ty += (rnd() - 0.5) * off * 2;
    // a squad with nothing to do sometimes sees a slow one coming and skips aside
    if (BURSTS[shot] && unit.type === 'robot' && !unit.order && unit.dodgeT <= 0 && time > 0.35 && rnd() < 0.3) { const s = rnd() < 0.5 ? 1 : -1; unit.dodgeX = -(ty - y) / (far || 1) * s; unit.dodgeY = (tx - x) / (far || 1) * s; unit.dodgeT = 0.7; } }
  else if (building) { tx = clamp(x, building.x + 0.6, building.x + building.w - 0.6) + (rnd() - 0.5); ty = clamp(y, building.y + 0.6, building.y + building.h - 0.6) + (rnd() - 0.5); }
  else { tx = atX; ty = atY; }
  far = Math.hypot(tx - x, ty - y); const time = Math.max(0.05, far / SHOT_SPEED[shot]);
  world.shots.push({ kind: shot, x, y, z: 0.5, px: x, py: y, pz: 0.5, dir: Math.atan2(ty - y, tx - x), side, sx: x, sy: y, tx, ty, t: 0, time, damage, splash, versus, unit: unit ? unit.id : 0, building: building ? building.id : 0, from });
}
function stepShots(world) {
  const list = world.shots; let n = 0;
  for (let i = 0; i < list.length; i++) { const s = list[i]; s.px = s.x; s.py = s.y; s.pz = s.z; s.t += STEP; const k = s.t / s.time;
    if (k >= 1) { s.x = s.tx; s.y = s.ty; land(world, s); continue; } s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; s.z = 0.5 * (1 - k) + (ARC[s.kind] || 0) * 4 * k * (1 - k); list[n++] = s; }
  // what landed may have set off others; they were pushed at the end and have been walked over already
  list.length = n;
}
function land(world, s) {
  const u = unitOf(world, s.unit);
  if (s.kind === 'pull') { if (u && u.side >= 0 && u.side !== s.side && Math.hypot(u.x - s.x, u.y - s.y) < 1.5) pullOut(world, u, s); return; }
  if (!s.splash) {
    if (u && Math.hypot(u.x - s.x, u.y - s.y) < 1.1) { harm(world, u, s.damage * s.versus[u.type === 'robot' ? 0 : 1], s.side, s.from); tell(world, 'hit', s.x, s.y, s.side, { kind: s.kind, unit: u.id }); return; }
    const b = s.building ? buildingOf(world, s.building) : null; if (b && b.side !== s.side) { harmBuilding(world, b, s.damage * s.versus[2], s.side, s.x, s.y); tell(world, 'hit', s.x, s.y, s.side, { kind: s.kind, building: b.id }); return; }
    for (const d of world.drums) if (Math.abs(d.x - s.x) < 0.8 && Math.abs(d.y - s.y) < 0.8) { d.hp -= s.damage; break; } return;
  }
  burst(world, s.x, s.y, s.damage, s.splash, s.versus, s.side, s.from, s.splash > 1.6 ? 2 : 1, s.building);
}
/* An explosion: everything within `splash` tiles is hurt, less towards the edge; squads lose men all over. side: whose it was (they aren't hurt by it); -1 hurts everybody. */
function burst(world, x, y, damage, splash, versus, side, from, size, aimedAt) {
  tell(world, 'boom', x, y, side, { size }); const ground = world.map.ground[clamp(Math.floor(y), 0, world.map.h - 1) * world.map.w + clamp(Math.floor(x), 0, world.map.w - 1)]; if (ground === WATER) tell(world, 'splash', x, y, side);
  for (const u of world.units.slice()) { if (u.hp <= 0 || (u.side === side && side >= 0)) continue; const d = Math.hypot(u.x - x, u.y - y), r = splash + (u.type === 'robot' ? 0.5 : 0.7); if (d >= r) continue; const k = d < 0.6 ? 1 : 1 - 0.75 * (d - 0.6) / (r - 0.6); harm(world, u, damage * k * versus[u.type === 'robot' ? 0 : 1] * (u.side < 0 ? 0.4 : 1) * (u.type === 'robot' && u.men > 1 ? 1.25 : 1), side, from); }
  for (const b of world.buildings) if (b.side !== side || side < 0) { const d = rectGap(b, x, y); if (d < splash * 0.6) harmBuilding(world, b, damage * versus[2] * (b.id === aimedAt ? 1 : 0.4) * (1 - d / (splash + 0.01) * 0.6), side, x, y); }
  for (const r of world.rocks) if (r.hp > 0 && Math.abs(r.x - x) < splash && Math.abs(r.y - y) < splash) r.hp -= damage; for (const r of world.drums) if (r.hp > 0 && Math.abs(r.x - x) < splash && Math.abs(r.y - y) < splash) r.hp -= damage;
  for (const b of world.bridges) if (!b.broken && rectGap(b, x, y) < 0.3) { b.hp -= damage * 0.5; if (b.hp <= 0) bridgeDown(world, b); }
}
function stepThings(world) {
  const list = world.rocks; let any = false;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].hp <= 0) { const r = list[i]; list.splice(i, 1); clearTile(world, r); tell(world, 'rock', r.x, r.y, -1); any = true; }
  // drums: gone first, then the bang, so one sets off the next a step later
  for (let i = world.drums.length - 1; i >= 0; i--) if (world.drums[i].hp <= 0) { const r = world.drums[i]; world.drums.splice(i, 1); clearTile(world, r); any = true; burst(world, r.x, r.y, 60, 2.3, [1, 0.9, 0.7], -1, 0, 3, 0); }
  if (any) world._.gen++;
  if (world.tick % 20 === 0) for (let i = world.gone.length - 1; i >= 0; i--) if (world.t > world.gone[i].at) { const c = world.gone[i]; world.gone.splice(i, 1); world.crates.push({ x: c.x, y: c.y }); }
}
function clearTile(world, r) { const g = world._.grid, x = Math.floor(r.x), y = Math.floor(r.y); g.solid[(y + 1) * g.stride + x + 1] = 0; gridCosts(g, world.map.ground, x, y, x, y); }
function deckOf(world, b, on) { const g = world._.grid; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) g.deck[(y + 1) * g.stride + x + 1] = on; changed(world, b.x, b.y, b.x + b.w - 1, b.y + b.h - 1); }
function bridgeDown(world, b) {
  b.broken = true; b.hp = 0; deckOf(world, b, 0); tell(world, 'bridgeDown', b.x + b.w / 2, b.y + b.h / 2, -1, { bridge: b.id });
  // whoever was on it: tracks and deep holes don't mix; robots can wade if it's water
  const g = world._.grid; for (const u of world.units.slice()) { if (u.hp > 0 && u.x > b.x - 0.5 && u.x < b.x + b.w + 0.5 && u.y > b.y - 0.5 && u.y < b.y + b.h + 0.5 && !canStand(g, u.type === 'robot' ? 0 : 1, u.x, u.y)) { const tile = g.base[u.type === 'robot' ? 0 : 1][tileAt(g, u.x, u.y)]; if (tile) { u.x = u.px = Math.floor(u.x) + 0.5; u.y = u.py = Math.floor(u.y) + 0.5; } else harm(world, u, 1e6, -1, 0); } }
}
function bridgeUp(world, b) { b.broken = false; b.hp = b.maxHp; deckOf(world, b, 1); tell(world, 'bridgeUp', b.x + b.w / 2, b.y + b.h / 2, -1, { bridge: b.id }); }

function harm(world, u, much, side, from) {
  if (u.hp <= 0 || much <= 0) return; u.hp -= much; u.flash = 0.15; u.hurtAt = world.t; if (from) u.hurtBy = from;
  if (u.type === 'robot' && u.hp > 0) { const men = Math.ceil(u.hp / KINDS[u.kind].hp); while (u.men > men) { u.men--; const s = u.spots.pop(); tell(world, 'scrap', s.x, s.y, u.side, { kind: u.kind, unit: u.id, man: true }); } }
  if (u.hp <= 0) kill(world, u, side);
}
function kill(world, u, side) {
  const at = world.units.indexOf(u); if (at < 0) return; world.units.splice(at, 1); world._.byId.delete(u.id); u.hp = 0; u.state = 'dead';
  if (u.type === 'robot') { for (const s of u.spots) tell(world, 'scrap', s.x, s.y, u.side, { kind: u.kind, unit: u.id, man: true }); u.men = 0; u.spots.length = 0; } else tell(world, 'scrap', u.x, u.y, u.side, { kind: u.kind, unit: u.id, dir: u.dir });
  if (u.side >= 0) { world.counts.lost[u.side]++; if (side >= 0 && side !== u.side) world.counts.smashed[side]++; }
  if (u.type !== 'robot') { if (u.riders) spill(world, u, 0.6); const big = KINDS[u.kind].hp > 300; burst(world, u.x, u.y, big ? 46 : 30, big ? 2.2 : 1.8, [1, 0.6, 0.3], -1, 0, big ? 3 : 2, 0); }
}
function pullOut(world, u, s) {
  if (u.type === 'robot' || !u.driver || u.riders) { tell(world, 'hit', s.x, s.y, s.side, { kind: 'pull', unit: u.id }); return; }
  if (world.t - u.pulledAt > 12) u.pulled = 0; u.pulled++; u.pulledAt = world.t; tell(world, 'hit', s.x, s.y, s.side, { kind: 'pull', unit: u.id }); if (u.pulled < KINDS[u.kind].grip) return;
  const was = u.side; u.pulled = 0; tell(world, 'pulled', u.x, u.y, was, { unit: u.id, kind: u.driver, by: s.side }); u.driver = null; u.side = -1; u.order = null; u.target = null; u.want = false; u.moving = false; u.state = 'idle'; world.counts.lost[was]++; world.counts.smashed[s.side]++;
}
function harmBuilding(world, b, much, side, x, y) {
  if (b.wrecked && b.kind !== 'fort' || b.hp <= 0) return; b.hurtAt = world.t;
  if (b.kind === 'fort') {
    if (world.t > 900) much *= 1 + (world.t - 900) / 420;   // and they get brittle: twice as easy to hurt after 22 minutes, three times after 29
    if (b.side >= 0 && world.t - world.alarmAt[b.side] > 8) { world.alarmAt[b.side] = world.t; tell(world, 'alarm', b.x + b.w / 2, b.y + b.h / 2, b.side, { building: b.id }); }
    // most of what hits a fort goes to the nearest of its guns while there is one
    let q = null, d = 1e9; for (const o of b.guns) if (o.hp > 0) { const e = Math.hypot(o.x - x, o.y - y); if (e < d) { d = e; q = o; } } if (q) { q.hp = Math.max(0, q.hp - much * 0.7); if (q.hp <= 0) tell(world, 'boom', q.x, q.y, -1, { size: 2 }); much *= 0.5; }
    if (!world.lose && b.side === 0) { b.hp = Math.max(b.hp - much, Math.min(b.hp, b.maxHp * 0.2)); setState(world, b); return; }
  }
  b.hp -= much; if (b.hp <= 0) { b.hp = 0; b.wrecked = true; }
  setState(world, b); if (b.kind === 'fort' && b.hp <= 0) win(world, 1 - b.side, 'destroyed');
}
function setState(world, b) { const was = b.state; b.state = b.wrecked ? 2 : b.hp < b.maxHp * 0.6 ? 1 : 0; if (b.state === was) return; const x = b.x + b.w / 2, y = b.y + b.h / 2; if (b.state === 2) { tell(world, 'boom', x, y, -1, { size: 4 }); tell(world, 'wreck', x, y, b.side, { building: b.id }); countFlags(world); } else tell(world, 'damaged', x, y, b.side, { building: b.id, state: b.state }); }
function win(world, side, how) {
  if (world.over) return; world.over = { won: side, how }; for (const u of world.units) { u.order = null; u.target = null; u.want = false; u.moving = false; if (u.side === side && manned(u)) u.state = 'cheer'; } tell(world, 'over', 0, 0, side, { won: side, how });
}

// --------------------------------------------------------------------------------------------------------- one unit
function weaponOf(u) { return u.riders ? KINDS[u.riderKind] : KINDS[u.kind]; }
function sizeOf(u) { return u.type === 'robot' ? 0.2 : 0.5; }
// looks round for the best thing to shoot at
function lookRound(world, u, K) {
  const fight = K.side && !u.riders ? K.side : K; let best = null, score = 0; u.seeB = 0;
  for (const v of world.units) { if (v.side < 0 || v.side === u.side || !manned(v)) continue; const dx = v.x - u.x, dy = v.y - u.y, d = Math.sqrt(dx * dx + dy * dy) - sizeOf(v); if (d > K.range || (K.least && d < K.least)) continue;
    let s; if (K.shot === 'pull') { if (v.type !== 'robot' && !v.riders) s = 3 + KINDS[v.kind].worth * 0.1; else if (d < fight.range) s = fight.versus[v.type === 'robot' ? 0 : 1]; else continue; } else s = K.versus[v.type === 'robot' ? 0 : 1] * (BURSTS[K.shot] && v.moving ? 0.8 : 1);
    s *= (1 + 0.02 * KINDS[v.kind].worth) / (1 + d * 0.12) * (v.hp < v.maxHp * 0.4 ? 1.25 : 1) * (v.id === u.target ? 1.3 : 1); if (v.id === u.hurtBy) s *= 1.15; if (s > score) { score = s; best = v; } }
  u.target = best ? best.id : null;
  if (!best && u.type !== 'gun') { const brain = world.brains[u.side]; if (!brain || brain.fort) for (const b of world.buildings) if (b.kind === 'fort' && b.side !== u.side && !beaten(world, b) && rectGap(b, u.x, u.y) <= fight.range) { u.seeB = b.id; break; } }
}
// shoots if it can at what it has in mind; answers true if something is in range
function shoot(world, u, K) {
  const o = u.order; let v = unitOf(world, u.target), b = null, atX = 0, atY = 0, spot = false;
  if (o) { if (o.to === 'hit') { const e = unitOf(world, o.id); if (e && e.side >= 0 && e.side !== u.side && Math.hypot(e.x - u.x, e.y - u.y) - sizeOf(e) <= K.range) v = e; } else if (o.to === 'siege') { const e = buildingOf(world, o.id); if (e && e.side !== u.side && e.side >= 0 && !(e.wrecked && e.kind !== 'fort') && (!v || world.tick % 60 < 40)) { const r = K.shot === 'pull' ? K.side.range : K.range; if (rectGap(e, u.x, u.y) <= r) { b = e; v = null; } } } else if (o.to === 'blast' && Math.hypot(o.x - u.x, o.y - u.y) <= (u.bombs ? BOMB.range : K.range) && (u.bombs || BURSTS[K.shot])) { spot = true; atX = o.x; atY = o.y; v = null; } }
  if (!v && !b && !spot && u.seeB) { b = buildingOf(world, u.seeB); if (!b || b.side === u.side || rectGap(b, u.x, u.y) > K.range) b = null; }
  if (v && (v.side < 0 || v.side === u.side || v.hp <= 0)) { u.target = null; v = undefined; } if (!v && !b && !spot) return false;
  let d = v ? Math.hypot(v.x - u.x, v.y - u.y) - sizeOf(v) : b ? rectGap(b, u.x, u.y) : Math.hypot(atX - u.x, atY - u.y); const tx = v ? v.x : b ? clamp(u.x, b.x + 0.5, b.x + b.w - 0.5) : atX, ty = v ? v.y : b ? clamp(u.y, b.y + 0.5, b.y + b.h - 0.5) : atY;
  if (v && d > K.range + 0.3) { u.target = null; return false; } u.aim = dirOf(tx - u.x, ty - u.y); u.facing = true;
  // bombs out of a crate, against anything hard
  if (u.bombs && u.bombCool <= 0 && d < BOMB.range && (b || spot || (v && v.type !== 'robot'))) { u.bombCool = BOMB.reload; u.bombs--; u.firing = 0; fire(world, u.x, u.y - 0.3, v, b, 'bomb', BOMB.damage, BOMB.splash, BOMB.versus, u.side, u.id, atX, atY); tell(world, 'shot', u.x, u.y, u.side, { kind: 'bomb', unit: u.id }); return true; }
  if (u.cool > 0 || (K.still && u.moving) || (spot && !BURSTS[K.shot])) return true; let W = K, men = u.riders || u.men;
  if (K.shot === 'pull') { if (!v || v.type === 'robot' || v.riders) { W = K.side; if (d > W.range) return false; } else men = 1; }
  if (!W.shot) return false; u.cool = W.reload / men * (0.92 + world._.rnd() * 0.16); u.firing = 0; let x = u.x, y = u.y - 0.35; if (u.type === 'robot' && u.spots.length) { const s = u.spots[u.shooter = (u.shooter + 1) % u.spots.length]; x = s.x; y = s.y - 0.5; }
  fire(world, x, y, v, b, W.shot, W.damage, W.splash || 0, W.versus, u.side, u.id, atX, atY); tell(world, 'shot', x, y, u.side, { kind: W.shot, unit: u.id }); return true;
}
function boardNow(world, u, v) {
  const ride = v.side === u.side && v.kind === 'hauler'; if (ride || (v.kind === 'hauler' && u.men > 1)) { // the whole squad climbs in; with an empty one the first man drives
    if (!v.driver) { v.driver = u.kind; v.side = u.side; u.hp -= u.hp / u.men; u.men--; } v.riders = u.men; v.riderKind = u.kind; v.riderHp = u.hp; remove(world, u); }
  else { v.driver = u.kind; v.side = u.side; v.pulled = 0; const one = u.hp / u.men; u.men--; u.hp -= one; u.spots.pop(); u.order = null; u.want = false; u.mindAt = world.t + 1; if (u.men <= 0) remove(world, u); }
  v.order = null; v.target = null; v.state = 'idle'; v.mindAt = world.t + 1.5; v.px = v.x; v.py = v.y; tell(world, 'board', v.x, v.y, v.side, { unit: u.id, vehicle: v.id, kind: v.kind });
}
function remove(world, u) { const i = world.units.indexOf(u); if (i >= 0) world.units.splice(i, 1); world._.byId.delete(u.id); }

/* Follows the order: sets the point the unit wants to be at (goalX, goalY) and answers true while it still has to walk. */
let goalX = 0, goalY = 0, goalStraight = false;
function follow(world, u, K) {
  const o = u.order; goalStraight = false; const done = () => { u.order = null; u.mindAt = world.t + (o.own ? 0.3 : 1.5); return false; };
  switch (o.to) {
    case 'go': { goalX = o.x; goalY = o.y; const d = Math.hypot(o.x - u.x, o.y - u.y); if (d < 0.35 || (o.place > 0 || o.out ? d < 1.2 + 0.25 * o.place && u.jam > 0 : d < 1.6 && u.jam > 1)) return done(); return true; }
    case 'flag': { const z = world.zones[o.id], d = Math.hypot(z.flag.x - u.x, z.flag.y - u.y); goalX = z.flag.x; goalY = z.flag.y; if (z.side === u.side && d < 2 + 0.5 * Math.min(6, o.place || 0)) return done(); return true; }
    case 'hit': { const v = unitOf(world, o.id); if (!v || v.side === u.side) return done(); if (v.side < 0) { if (u.type === 'robot' && v.type !== 'robot') { o.to = 'board'; return true; } return done(); }
      goalX = v.x; goalY = v.y; const d = Math.hypot(v.x - u.x, v.y - u.y); if (o.leash && (Math.hypot(u.x - o.fromX, u.y - o.fromY) > o.leash || world.t - o.at > 15)) return done(); let r = K.shot === 'pull' && (v.type === 'robot' || v.riders) ? K.side.range : K.range || 2; if (K.least && d < K.least) return false; return d - sizeOf(v) > r * 0.9; }
    case 'board': { const v = unitOf(world, o.id); if (!v) return done(); const ride = v.kind === 'hauler' && v.side === u.side && !v.riders; if (v.side >= 0 && !ride) { if (v.side !== u.side && !o.own) { o.to = 'hit'; return true; } return done(); }
      goalX = v.x; goalY = v.y; if (Math.hypot(v.x - u.x, v.y - u.y) < 1.45) { boardNow(world, u, v); return false; } return true; }
    case 'siege': { const b = buildingOf(world, o.id), d = doorOf(b); if (b.side === u.side || b.side < 0 || (b.wrecked && b.kind !== 'fort') || beaten(world, b)) return done(); goalX = d.x; goalY = d.y; const gap = rectGap(b, u.x, u.y);
      if (b.kind === 'fort' && u.type === 'robot' && b.open && (world.lose || b.side === 1)) { const e = Math.hypot(d.x - u.x, d.y - u.y); if (e < 1) { tell(world, 'inside', d.x, d.y, u.side, { unit: u.id }); win(world, u.side, 'captured'); return false; } return true; }
      const r = K.shot === 'pull' ? K.side.range : K.range || 3; return gap > r * 0.85; }
    case 'blast': { goalX = o.x; goalY = o.y; if (o.bridge) { const b = world.bridges.find(q => q.id === o.bridge); if (!b || b.broken) return done(); } else if (solidAt(world, o.x, o.y) < 2) return done(); if (!u.bombs && !BURSTS[K.shot]) return done(); return Math.hypot(o.x - u.x, o.y - u.y) > (u.bombs ? BOMB.range : K.range) * 0.85; }
    case 'garage': { const b = buildingOf(world, o.id), d = doorOf(b); goalX = d.x; goalY = d.y + 0.3; if (b.side !== u.side || b.wrecked || u.hp >= u.maxHp) return done(); return Math.hypot(goalX - u.x, goalY - u.y) > 1.2; }
    case 'mend': { const b = o.unit ? unitOf(world, o.unit) : buildingOf(world, o.id); if (!b || b.side !== u.side || b.hp >= b.maxHp) return done(); if (o.unit) { goalX = b.x; goalY = b.y; if (Math.hypot(b.x - u.x, b.y - u.y) > 2.2) return true; b.hp = Math.min(b.maxHp, b.hp + KINDS.fixer.mends * STEP); } else { const d = doorOf(b); goalX = d.x; goalY = d.y; if (Math.hypot(d.x - u.x, d.y - u.y) > 2.2) return true; mend(world, b, KINDS.fixer.mends * STEP); } u.state = 'mend'; u.firing = 0; return false; }
    case 'span': { const b = world.bridges.find(q => q.id === o.id); if (b.hp >= b.maxHp) return done(); goalX = b.x + b.w / 2; goalY = b.y + b.h / 2; if (rectGap(b, u.x, u.y) > 2.3) return true; u.state = 'mend'; u.firing = 0; b.hp += KINDS.fixer.mends * STEP * 1.2; if (b.hp >= b.maxHp) { if (b.broken) bridgeUp(world, b); else b.hp = b.maxHp; return done(); } return false; }
  }
  return done();
}

/* The units' own ideas, only when they have no order: go for an enemy just out of range, drive to the garage, climb into something, take a flag, pick up a crate. */
function mind(world, u, K) {
  u.mindAt = world.t + 0.7 + world._.rnd() * 0.5; if (u.type === 'gun' || u.raid || world.t < 1) return; const L = LEVELS[world.level], look = L.look[world.brains[u.side] ? 1 : 0], x = u.x, y = u.y;
  let foes = 0, pals = 0, near = null, gap = look; for (const v of world.units) { if (v.side < 0 || !manned(v)) continue; const d = Math.hypot(v.x - x, v.y - y); if (d > look + 4) continue; if (v.side === u.side) pals += worth(v); else { foes += worth(v); if (d < gap) { gap = d; near = v; } } }
  const g = world._.grid, cls = u.type === 'robot' ? 0 : 1, part = partsNow(world)[cls], here = part[tileAt(g, x, y)], hurt = u.type === 'vehicle' && u.hp < u.maxHp * 0.45;
  if (u.type === 'vehicle' && u.hp < u.maxHp * 0.7) for (const b of world.buildings) if (b.kind === 'garage' && b.side === u.side && !b.wrecked) { const d = doorOf(b); if (Math.hypot(d.x - x, d.y - y) < (hurt ? 30 : 12)) { setOrder(world, u, { to: 'garage', id: b.id, own: true }); return; } }
  if (u.kind === 'fixer') { for (const b of world.buildings) if (b.side === u.side && b.hp < b.maxHp * 0.95 && rectGap(b, x, y) < 14) { setOrder(world, u, { to: 'mend', id: b.id, own: true }); return; } for (const b of world.bridges) if (b.broken && rectGap(b, x, y) < 14) { setOrder(world, u, { to: 'span', id: b.id, own: true }); return; } return; }
  if (u.target) return;
  if (near && K.range && pals >= foes * 0.75 && !hurt) { setOrder(world, u, { to: 'hit', id: near.id, own: true, leash: look, fromX: x, fromY: y }); return; }
  if (near && foes > pals) return;
  // the nearest thing worth having that nobody else of ours is after
  let best = null, score = look; const wanted = (to, id) => { for (const v of world.units) if (v.side === u.side && v !== u && v.order && v.order.to === to && v.order.id === id) return true; return false; };
  if (u.type === 'robot') for (const v of world.units) { const ride = v.kind === 'hauler' && v.side === u.side && !v.riders; if (v.type === 'robot' || (v.side >= 0 && !ride)) continue; const d = Math.hypot(v.x - x, v.y - y); if (d >= score || KINDS[v.kind].worth < K.worth * 0.7 || (v.type === 'gun' && (u.men < 2 || zoneAt(world, v.x, v.y).side === 1 - u.side)) || part[tileAt(g, v.x, v.y)] !== here || wanted('board', v.id)) continue; score = d; best = { to: 'board', id: v.id, own: true }; }
  for (const z of world.zones) { if (z.side === u.side) continue; const d = Math.hypot(z.flag.x - x, z.flag.y - y); if (d >= score || part[tileAt(g, z.flag.x, z.flag.y)] !== here || wanted('flag', z.id)) continue; if (danger(world, u.side, z.flag.x, z.flag.y, 7) > worth(u) * 0.8) continue; score = d; best = { to: 'flag', id: z.id, place: 0, own: true }; }
  if (u.type === 'robot' && !u.bombs) for (const c of world.crates) { const d = Math.hypot(c.x - x, c.y - y); if (d < score && part[tileAt(g, c.x, c.y)] === here) { score = d; best = { to: 'go', x: c.x, y: c.y, cx: c.x, cy: c.y, place: 0, own: true }; } }
  if (best && (score < 2 || secondsTo(world, u, best.to === 'go' ? best.x : best.to === 'flag' ? world.zones[best.id].flag.x : unitOf(world, best.id).x, best.to === 'go' ? best.y : best.to === 'flag' ? world.zones[best.id].flag.y : unitOf(world, best.id).y) * K.speed < look * 2.2)) setOrder(world, u, best);
}
function zoneAt(world, x, y) { for (const z of world.zones) if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z; return world.zones[0]; }
function strength(world, side) { let n = 0; for (const u of world.units) if (u.side === side && u.type !== 'gun') n += worth(u); return n; }
function danger(world, side, x, y, r, walkers) { let n = 0; for (const v of world.units) if (v.side === 1 - side && manned(v) && Math.abs(v.x - x) < r && Math.abs(v.y - y) < r) n += worth(v); if (walkers) return n; for (const b of world.buildings) if (b.kind === 'fort' && b.side === 1 - side && rectGap(b, x, y) < 8) for (const q of b.guns) if (q.hp > 0) n += 6; return n; }

function stepUnit(world, u) {
  const K = weaponOf(u), robot = u.type === 'robot', cls = robot ? 0 : 1, g = world._.grid; u.firing += STEP; if (u.cool > 0) u.cool -= STEP; if (u.bombCool > 0) u.bombCool -= STEP; if (u.flash > 0) u.flash -= STEP; u.facing = false;
  if (!world.over) { if (world.t >= u.scanAt) { u.scanAt = world.t + 0.35 + world._.rnd() * 0.1; if (K.shot) lookRound(world, u, K); } if (!u.order && world.t >= u.mindAt) mind(world, u, K); }
  let walk = false; u.state = 'idle'; if (u.order && u.type !== 'gun') { walk = follow(world, u, K); if (u.hp <= 0 || u.men <= 0 || world.over) return; }
  const fights = K.shot && !world.over && shoot(world, u, K);
  let vx = 0, vy = 0; u.want = walk;
  if (walk) {
    u.wayT -= STEP; if (u.wayT <= 0 || Math.hypot(u.wayX - u.x, u.wayY - u.y) < 0.25) walk = findWay(world, u, goalX, goalY, false);
    const dx = u.wayX - u.x, dy = u.wayY - u.y, d = Math.sqrt(dx * dx + dy * dy);
    if (!walk && u.order) { // as near as it can get: that's where this order ends
      u.want = false; u.nearT = u.nearT + STEP; if (u.nearT > 2) { u.nearT = 0; u.order = null; } } else u.nearT = 0;
    if (d > 0.02) { const code = g.deck[tileAt(g, u.x, u.y)] ? ROAD : world.map.ground[Math.floor(u.y) * g.w + Math.floor(u.x)]; let speed = KINDS[u.kind].speed * PACE[cls][code] * LEVELS[world.level].go;
      if (!robot) { let turn = Math.atan2(dy, dx) - u.head; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2; const most = (u.kind === 'buggy' ? 7 : 4.5) * STEP; u.head += clamp(turn, -most, most); speed *= Math.max(0.2, Math.cos(clamp(turn, -1.57, 1.57))); u.dir = Math.round(u.head / (Math.PI / 4)) & 7; } else u.head = Math.atan2(dy, dx);
      speed = Math.min(speed, d / STEP); vx = dx / d * speed; vy = dy / d * speed; }
  } else if (u.dodgeT > 0 && robot) { u.dodgeT -= STEP; vx = u.dodgeX * 2.6; vy = u.dodgeY * 2.6; }
  // others lean on it; a little to the side too, so that two who meet go round each other
  let sx = u.pushX, sy = u.pushY; if (walk) { const p = Math.hypot(sx, sy), most = 0.65 * Math.hypot(vx, vy); if (p > most) { sx *= most / p; sy *= most / p; } }   // a crowd can slow it down but never hold it
  let mx = vx, my = vy; if (u.type !== 'gun') { mx += sx; my += sy; if (walk) { mx -= sy * 0.6; my += sx * 0.6; } }
  u.pushX = u.pushY = 0; u.vx = vx; u.vy = vy; u.moving = Math.abs(vx) + Math.abs(vy) > 0.15;
  if (Math.abs(mx) + Math.abs(my) > 0.04) { const nx = u.x + mx * STEP, ny = u.y + my * STEP; if (canStand(g, cls, nx, ny)) { u.x = nx; u.y = ny; } else if (canStand(g, cls, nx, u.y)) u.x = nx; else if (canStand(g, cls, u.x, ny)) u.y = ny; else if (canStand(g, cls, u.x + vx * STEP, u.y + vy * STEP)) { u.x += vx * STEP; u.y += vy * STEP; } else u.wayT = 0; }
  if (u.ghost > 0) u.ghost -= STEP;
  if (u.want) { u.jamT += STEP; if (u.jamT >= 1.5) { const far = Math.hypot(u.x - u.jamX, u.y - u.jamY); u.jamT = 0; u.jamX = u.x; u.jamY = u.y; if (far < 0.45) { u.jam++; u.wayT = 0; if (u.jam > 1) { u.ghost = 1.6; if (u.jam > 3 && !canStand(g, cls, u.wayX, u.wayY)) { u.wayX = Math.floor(u.x) + 0.5; u.wayY = Math.floor(u.y) + 0.5; u.wayT = 0.5; } } } else u.jam = 0; } } else { u.jamT = 0; u.jamX = u.x; u.jamY = u.y; u.jam = 0; }
  if (u.state !== 'mend') u.state = u.order && u.order.to === 'board' ? 'board' : fights && !u.moving ? 'fight' : u.moving ? 'go' : 'idle'; if (!u.facing && u.moving) u.aim = dirOf(vx, vy);
  if (robot) { if (u.moving) u.dir = dirOf(vx, vy); else if (fights) u.dir = u.aim; walkMen(world, u, g, fights); takeCrate(world, u); }
}
function takeCrate(world, u) { const list = world.crates; if (!list.length || u.bombs >= BOMB.each) return; for (let i = 0; i < list.length; i++) { const c = list[i]; if (Math.abs(c.x - u.x) < 0.9 && Math.abs(c.y - u.y) < 0.9) { list.splice(i, 1); u.bombs = BOMB.each; world.gone.push({ x: c.x, y: c.y, at: world.t + CRATE_BACK }); tell(world, 'crate', c.x, c.y, u.side, { unit: u.id }); return; } } }
// each man goes to his own place beside the middle; if that place is a wall, to the middle itself
function walkMen(world, u, g, fights) {
  const places = PLACES[u.spots.length]; if (!places) return; const c = Math.cos(u.head), s = Math.sin(u.head), fast = KINDS[u.kind].speed * 1.35 * LEVELS[world.level].go;
  for (let i = 0; i < u.spots.length; i++) {
    const m = u.spots[i], o = places[i]; m.px = m.x; m.py = m.y; const sway = (u.id * 7 + i * 3) % 5 * 0.07 - 0.14; let tx = u.x + o[0] * c - o[1] * s + sway, ty = u.y + o[0] * s + o[1] * c - sway; if (!canStand(g, 0, tx, ty)) { tx = u.x; ty = u.y; }
    const dx = tx - m.x, dy = ty - m.y, d = Math.sqrt(dx * dx + dy * dy); if (d < (m.moving ? 0.06 : 0.3)) { m.moving = u.moving; if (u.moving) m.dir = u.dir; else if (fights) m.dir = u.aim; if (!u.moving) continue; }
    if (d < 0.001) continue; const tile = world.map.ground[Math.floor(m.y) * g.w + Math.floor(m.x)], wade = tile === WATER && !g.deck[tileAt(g, m.x, m.y)], most = Math.min(d, Math.max(fast * (wade ? 0.55 : 1), d * 1.2) * STEP), nx = m.x + dx / d * most, ny = m.y + dy / d * most; m.moving = d > 0.06 || u.moving;
    if (canStand(g, 0, nx, ny) || d > 2) { m.x = nx; m.y = ny; } else if (canStand(g, 0, nx, m.y)) m.x = nx; else if (canStand(g, 0, m.x, ny)) m.y = ny; else { m.x += (u.x - m.x) * 0.2; m.y += (u.y - m.y) * 0.2; }
    if (!fights || u.moving) m.dir = dirOf(dx, dy); else m.dir = u.aim;
  }
}
const ROOM = { robot: 0.75, vehicle: 1, gun: 0.9 };
function pushApart(world) {
  const list = world.units, n = list.length;
  for (let i = 0; i < n; i++) { const a = list[i], ra = ROOM[a.type], fixA = a.type === 'gun' || a.side < 0;
    for (let j = i + 1; j < n; j++) { const b = list[j], dx = b.x - a.x; if (dx > 2 || dx < -2) continue; const dy = b.y - a.y; if (dy > 2 || dy < -2) continue; const fixB = b.type === 'gun' || b.side < 0; if ((fixA && fixB) || a.ghost > 0 || b.ghost > 0) continue;
      if (a.order && b.order && a.order.to === 'board' && a.order.id === b.id) continue; const r = ra + ROOM[b.type], d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; if ((a.order && a.order.to === 'board' && a.order.id === b.id) || (b.order && b.order.to === 'board' && b.order.id === a.id)) continue;
      let d = Math.sqrt(d2), ux, uy; if (d < 0.05) { const q = a.id * 2.4; ux = Math.cos(q); uy = Math.sin(q); d = 0.05; } else { ux = dx / d; uy = dy / d; } const p = Math.min(1.5, (r - d) / r * 3.2);
      // who stands makes way for who goes, if they're friends
      let wa = fixA ? 0 : 1, wb = fixB ? 0 : 1; if (wa && wb && a.side === b.side) { if (a.want && !b.want) { wa = 0.35; wb = 1.4; } else if (b.want && !a.want) { wa = 1.4; wb = 0.35; } }
      a.pushX = a.pushX - ux * p * wa; a.pushY = a.pushY - uy * p * wa; b.pushX = b.pushX + ux * p * wb; b.pushY = b.pushY + uy * p * wb; } }
}
function stepFlags(world) {
  for (const z of world.zones) { let who = -1, other = false; const fx = z.flag.x, fy = z.flag.y; for (const u of world.units) { if (u.side < 0 || u.type === 'gun') continue; const dx = u.x - fx, dy = u.y - fy; if (dx > 1.1 || dx < -1.1 || dy > 1.1 || dy < -1.1) continue; if (who < 0) who = u.side; else if (who !== u.side) other = true; }
    if (who < 0 || other || who === z.side) continue; const from = z.side; z.side = who; z.taken = world.t; countFlags(world); tell(world, 'flag', fx, fy, who, { zone: z.id, from });
    for (const b of world.buildings) if (b.zone === z.id && b.kind !== 'fort') { b.side = who; if (MAKES[b.kind] && !b.making) b.making = world.brains[who] ? pick(world, b, world.brains[who]) : firstChoice(world, b); b.secs = secsOf(world, b); } countFlags(world); }
}
function stepGarages(world) { for (const b of world.buildings) if (b.kind === 'garage' && b.side >= 0 && !b.wrecked) { const d = doorOf(b); for (const u of world.units) if (u.side === b.side && u.type === 'vehicle' && u.hp < u.maxHp && !u.moving && Math.hypot(u.x - d.x, u.y - d.y) < 2) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.09 * STEP); if (u.hp >= u.maxHp) tell(world, 'mended', u.x, u.y, u.side, { unit: u.id }); } } }

function step(world) {
  world.t += STEP; world.tick++; const list = world.units; for (const u of list) { u.px = u.x; u.py = u.y; }
  if (!world.over) { for (let k = 0; k < 2; k++) { const s = (k + world.tick) & 1, b = world.brains[s]; if (b && world.t >= b.next) { b.next = world.t + b.think * (0.85 + world._.rnd() * 0.3); think(world, s, b); } } stepBuildings(world); stepGarages(world); }
  pushApart(world);
  // turn about, so that neither side always goes first
  const back = world.tick & 1, all = list.slice(); for (let i = 0; i < all.length; i++) { const u = all[back ? all.length - 1 - i : i]; if (u.hp <= 0 || u.men <= 0) continue; if (manned(u)) stepUnit(world, u); else { u.pushX = u.pushY = 0; if (u.flash > 0) u.flash -= STEP; } }
  if (!world.over) { stepFlags(world); stepEnd(world); }
  stepShots(world); stepThings(world); makeFields(world);
}
// a side with no units and no factory that works is out of the game, unless its fort makes it a new squad within 45 s
function stepEnd(world) {
  if (world.tick % 10) return; for (let s = 0; s < 2; s++) { if (s === 0 && !world.lose) continue; let any = false; for (const u of world.units) if (u.side === s && u.type !== 'gun') { any = true; break; } if (!any) for (const b of world.buildings) if (b.side === s && b.kind !== 'fort' && MAKES[b.kind] && !b.wrecked) { any = true; break; }
    if (any) world.weak[s] = 0; else if ((world.weak[s] += 0.5) > 45) { win(world, 1 - s, 'wiped'); return; } }
}

// --------------------------------------------------------------------------------------------------------- the computer's commander
/* Every so often it lists what would be worth doing (jobs), and gives its free units to them one pair at a time, the best first. A job knows how strong the
   defenders are; if what can be sent isn't enough, the units wait for company instead of trickling in. */
function pick(world, b, brain) {
  const rnd = world._.rnd, c = b.choices; if (!brain.counter) { const own = c.filter(k => KINDS[k].type !== 'gun'); return own[Math.floor(rnd() * own.length)]; }
  let soft = 1, hard = 1, robots = 1, fixers = 0, broken = 0; for (const u of world.units) { if (!manned(u)) continue; if (u.side === 1 - b.side) { if (u.type === 'robot') soft += worth(u); else hard += worth(u); } else if (u.side === b.side) { if (u.type === 'robot') robots++; if (u.kind === 'fixer') fixers++; } }
  for (const q of world.bridges) if (q.broken) broken++; for (const q of world.buildings) if (q.side === b.side && q.wrecked) broken++; const tough = hard / (hard + soft);
  let all = 0; const w = c.map(k => { const K = KINDS[k]; let v = K.type === 'gun' ? 0.12 : Math.pow(K.worth / K.secs * 8, 1.2); if (K.shot && k !== 'magnet') v *= K.versus[0] * (1 - tough) + K.versus[1] * tough + 0.25; if (k === 'magnet') v *= 0.2 + 1.6 * tough; if (k === 'hauler') v *= 0.4; if (k === 'fixer') v = fixers || !broken ? 0.02 : 0.5; if (k === 'scout' && world.t < 120) v *= 2.5; if (b.kind === 'robotworks' && robots < 4 && K.secs > 70) v *= 0.5; v *= v; all += v; return v; });
  let r = rnd() * all; for (let i = 0; i < c.length; i++) if ((r -= w[i]) <= 0) return c[i]; return c[0];
}
function listJobs(world, side, brain) {
  const jobs = [], foe = 1 - side, L = LEVELS[world.level], n = world.zones.length, mine = world.counts.flags[side], theirs = world.counts.flags[foe];
  let own = 0, other = 0; for (const u of world.units) if (u.side >= 0 && manned(u) && u.type !== 'gun') { if (u.side === side) own += worth(u); else other += worth(u); }
  const late = clamp((world.t - 900) / 600, 0, 1);   // the longer it lasts, the bolder
  const spare = side === 1 && brain.mercy && theirs <= brain.mercy;   // on the easy levels it leaves a player with little land alone
  for (const z of world.zones) {
    if (spare && z.side === foe) continue; const near = danger(world, side, z.flag.x, z.flag.y, 9);
    if (z.side !== side) { if (!brain.fort && z.home === foe) continue; let v = 10; for (const b of world.buildings) if (b.zone === z.id) v += b.kind === 'motorworks' ? 7 + 4 * b.left : b.kind === 'robotworks' ? 6 + 3 * b.left : b.kind === 'radar' ? 4 : b.kind === 'garage' ? 3 : 0; if (z.side === foe) v *= 1.25; jobs.push({ to: { zone: z.id }, x: z.flag.x, y: z.flag.y, value: v, need: near * brain.bold, sent: 0, most: 1 + Math.ceil(near / 8), flag: z.id }); }
    else if (brain.defend) { const come = danger(world, side, z.flag.x, z.flag.y, 9, true); if (come > 1) jobs.push({ to: { zone: z.id }, x: z.flag.x, y: z.flag.y, value: z.home === side ? 40 : 17, need: come * 1.1, sent: 0, most: 1 + Math.ceil(come / 4), guard: true, flag: z.id, home: z.home === side }); }
  }
  // whoever has come close to the home is gone after, guns too
  if (brain.defend) { const f = world.zones.find(z => z.home === side).flag; for (const u of world.units) if (u.side === foe && manned(u) && Math.hypot(u.x - f.x, u.y - f.y) < 12) jobs.push({ to: { unit: u.id }, x: u.x, y: u.y, value: 24, need: worth(u) * 1.2, sent: 0, most: 4, home: true }); }
  const fort = world.buildings.find(b => b.kind === 'fort' && b.side === foe);
  if (brain.fort && fort && !spare && !beaten(world, fort) && (brain.siege || world.t > brain.early)) { const d = { x: fort.x + fort.w / 2, y: fort.y + fort.h / 2 }, near = danger(world, side, d.x, d.y, 12), lead = own / (other + 1), land = mine / (theirs + mine + 0.01); let v = 0; if ((land > 0.7 && lead > 1.3) || lead > 3 || world.t > 900) v = 14 + 50 * Math.max(0, land - 0.55) + 12 * clamp(lead - 1.2, 0, 3) + 14 * late; if (fort.open) v += 25; if (brain.siege) v = Math.max(v, 5); if (v) jobs.push({ to: { building: fort.id }, x: d.x, y: d.y, value: v, need: near * brain.bold + (fort.open ? 3 : 18) * (brain.siege ? 0 : 1), sent: 0, most: 30, fort: true, doorX: doorOf(fort).x, doorY: doorOf(fort).y }); }
  if (brain.grab) for (const v of world.units) if (v.side < 0) { const gun = v.type === 'gun', w = KINDS[v.kind].worth; if (gun && zoneAt(world, v.x, v.y).side === foe) continue; const near = danger(world, side, v.x, v.y, 7); jobs.push({ to: { unit: v.id }, x: v.x, y: v.y, value: gun ? 2 + w * 0.3 : 3 + w * 1.1, need: near * 0.7, sent: 0, most: 1, robots: true, board: v.id, worth: w }); }
  for (const b of world.bridges) if (b.broken) jobs.push({ to: { bridge: b.id }, x: b.x + b.w / 2, y: b.y + b.h / 2, value: 20, need: 0, sent: 0, most: 1, fixer: true }); for (const b of world.buildings) if (b.side === side && b.hp < b.maxHp * 0.8) jobs.push({ to: { building: b.id }, x: b.x + b.w / 2, y: b.y + b.h + 1, value: b.wrecked ? 30 : 15, need: 0, sent: 0, most: 1, fixer: true });
  // fight their army where it stands, if nothing better offers
  if (brain.home) for (const u of world.units) if (u.side === foe && u.type === 'vehicle' && manned(u) && KINDS[u.kind].worth >= 10) { jobs.push({ to: { unit: u.id }, x: u.x, y: u.y, value: 6 + KINDS[u.kind].worth * 0.3, need: danger(world, side, u.x, u.y, 8) * brain.bold * 1.1, sent: 0, most: 3, hunt: true }); }
  if (late) for (const j of jobs) j.need *= 1 - 0.6 * late; return jobs;
}
// the player's fort on an easy level can't go below a fifth: no use in going on
function beaten(world, b) { return !world.lose && b.side === 0 && b.hp <= b.maxHp * 0.2; }
function jobOf(jobs, o) { for (const j of jobs) if ((o.to === 'flag' && j.flag === o.id) || (o.to === 'siege' && j.to.building === o.id && !j.fixer) || (o.to === 'board' && j.board === o.id) || (o.to === 'hit' && j.to.unit === o.id) || (o.to === 'span' && j.to.bridge === o.id) || (o.to === 'mend' && j.fixer && j.to.building === o.id)) return j; return null; }
function plan(world, side, brain, free) {
  const jobs = listJobs(world, side, brain), busy = new Set(); let fronts = 0;
  for (const u of world.units) if (u.side === side && u.order && !free.includes(u)) { const j = jobOf(jobs, u.order); if (j) { j.sent += worth(u); j.most--; if (!busy.has(j)) { busy.add(j); fronts++; } } }
  if (brain.raids) for (const raid of brain.raids) { const j = jobs.find(q => !q.fixer && ((raid.target.zone !== undefined && q.flag === raid.target.zone) || (raid.target.building && q.fort))); if (!j) continue; for (const id of raid.ids) { const u = unitOf(world, id); if (u && u.raid === raid.id) { j.sent += worth(u); j.most--; } } if (!busy.has(j)) { busy.add(j); fronts++; } }
  const pairs = []; for (const u of free) for (const j of jobs) {
    if ((j.fixer ? u.kind !== 'fixer' : u.kind === 'fixer') || (j.robots && u.type !== 'robot')) continue; if (j.board && (j.worth < KINDS[u.kind].worth * 0.8 || (u.men < 2 && j.worth < 8))) continue; if (u.type === 'vehicle' && j.fort !== true && u.hp < u.maxHp * 0.3) continue;
    const s = secondsTo(world, u, j.doorX || j.x, j.doorY || j.y); if (s > 1e8) continue; let v = j.value; if (j.fort && u.kind === 'scout') v *= 0.6; if (j.flag !== undefined && !j.need && KINDS[u.kind].worth > 15) v *= 0.7; if (j.hunt && u.type === 'robot') v *= KINDS[u.kind].versus[1]; pairs.push({ u, j, s: v / (9 + s) }); }
  pairs.sort((a, b) => b.s - a.s || a.u.id - b.u.id); const used = new Set(), out = [];
  // a job nobody has the strength for is left alone: add up who would come
  const could = new Map(); for (const p of pairs) { const c = could.get(p.j) || 0; could.set(p.j, c + worth(p.u)); }
  for (const p of pairs) { const j = p.j; if (used.has(p.u) || j.most <= 0 || (j.sent > 0 && j.sent >= j.need && !j.fort)) continue; if (j.sent + (could.get(j) || 0) < j.need && !j.home) continue; if (!busy.has(j)) { if (fronts >= brain.fronts) continue; busy.add(j); fronts++; } used.add(p.u); j.sent += worth(p.u); j.most--; for (const q of pairs) if (q.u === p.u && q.j !== j) could.set(q.j, could.get(q.j) - worth(p.u)); let o = out.find(x => x.job === j); if (!o) out.push(o = { job: j, ids: [], target: j.to }); o.ids.push(p.u.id); }
  return out;
}
function think(world, side, brain) {
  const free = [], yard = world.zones.find(z => z.home === side).flag, threat = danger(world, side, yard.x, yard.y, 9), called = brain.defend && threat > 6 && threat > 0.2 * strength(world, side);   // the home is under attack: whoever is only out for a flag comes back
  if (brain.gather) stepRaids(world, side, brain, called);
  for (const u of world.units) {
    if (u.side !== side || u.type === 'gun' || u.raid) continue; const o = u.order;
    if (u.post >= 0) { if (!called && world.zones[u.post].side === side && world.t - u.postAt < 100) continue; u.post = -1; }
    if (!o) { if (!u.target || world._.rnd() < 0.3) free.push(u); continue; } if (!o.own || o.out || o.to === 'garage') continue; if (called && !o.guard && o.to === 'flag' && world.t - o.at > 4) { free.push(u); continue; }
    if (o.to === 'flag' && world.zones[o.id].side === side && !o.guard) free.push(u);                      // somebody was there first
    else if (o.to === 'hit' && !o.leash && world.t - o.at > 20) free.push(u); }
  if (!free.length) return; const jobs = plan(world, side, brain, free); let n = 0; const used = new Set();
  for (const j of jobs) {
    if (n >= brain.orders) break; for (const id of j.ids) used.add(id); n++;
    // a big attack meets first; two or three stragglers don't go for a fort on their own
    if (brain.gather && !j.job.guard && (j.job.fort || j.job.need > 9)) { if (called) continue; if (j.ids.length > 2) { startRaid(world, side, brain, j); continue; } if (j.job.fort && j.job.sent < j.job.need * 1.5) continue; }
    giveOrder(world, j.ids, j.target, true); if (j.job.guard) for (const id of j.ids) { const u = unitOf(world, id); if (u && u.order) u.order.guard = true; } }
  if (brain.guard && world.t > 90) postGuards(world, side, brain, free, used);
}
/* An attack by a group: { id, ids, target, x, y (where they meet), until, going }. It sets off when three quarters of it are there, or when it has waited long
   enough: the tanks first, everybody on foot a few seconds behind them. */
function startRaid(world, side, brain, j) {
  let meet = null, score = 1e9; for (const z of world.zones) if (z.side === side) { const d = Math.hypot(z.flag.x - j.job.x, z.flag.y - j.job.y) + danger(world, side, z.flag.x, z.flag.y, 9) * 3; if (d < score) { score = d; meet = z; } }
  if (!meet) { giveOrder(world, j.ids, j.target, true); return; } const raid = { id: brain.raidId++, ids: j.ids.slice(), target: j.target, x: meet.flag.x, y: meet.flag.y, until: world.t + 40, going: 0 }; brain.raids.push(raid);
  j.ids.forEach((id, i) => { const u = unitOf(world, id); goTo(world, u, raid.x, raid.y, i + 1, true); u.order.raid = raid.id; u.raid = raid.id; u.post = -1; });
}
function stepRaids(world, side, brain, called) {
  for (let i = brain.raids.length - 1; i >= 0; i--) {
    const raid = brain.raids[i], list = []; for (const id of raid.ids) { const u = unitOf(world, id); if (u && u.side === side && u.raid === raid.id) list.push(u); }
    const z = raid.target.zone !== undefined ? world.zones[raid.target.zone] : null, off = called || !list.length || (z && z.side === side); if (off) { for (const u of list) { u.raid = 0; u.order = null; } brain.raids.splice(i, 1); continue; }
    if (!raid.going) { let here = 0, all = 0; for (const u of list) { const w = worth(u); all += w; if (Math.hypot(u.x - raid.x, u.y - raid.y) < 5.5) here += w; } if (here < all * 0.75 && world.t < raid.until) continue; raid.going = world.t; const lead = list.filter(u => u.type === 'vehicle' && !KINDS[u.kind].still); if (lead.length) { giveOrder(world, lead.map(u => u.id), raid.target, true); continue; } }
    if (world.t - raid.going < 3) continue; giveOrder(world, list.map(u => u.id), raid.target, true); brain.raids.splice(i, 1);
  }
}
// somebody to look after each factory and the fort, as long as that doesn't take too many
function postGuards(world, side, brain, free, used) {
  let posted = 0, all = 0; const has = new Set(); for (const u of world.units) if (u.side === side && u.type !== 'gun') { all++; if (u.post >= 0) { posted++; has.add(u.post); } }
  const zones = world.zones.filter(z => z.side === side && !has.has(z.id)).map(z => { let v = z.home === side ? 9 : 0; for (const b of world.buildings) if (b.zone === z.id && MAKES[b.kind]) v += 4; return { z, v }; }).filter(o => o.v).sort((a, b) => b.v - a.v);
  for (const { z } of zones) { if (posted + 1 > all * brain.guard) return; let best = null, score = 30; for (const u of free) { if (used.has(u.id) || u.order || u.kind === 'fixer') continue; const s = secondsTo(world, u, z.flag.x, z.flag.y) + (u.kind === 'scout' ? 10 : 0); if (s < score) { score = s; best = u; } } if (!best) continue; used.add(best.id); posted++; goTo(world, best, z.flag.x, z.flag.y, 2, true); best.post = z.id; best.postAt = world.t; }
}

// --------------------------------------------------------------------------------------------------------- what the screen asks
// the idle unit that is soonest there, sent there. Robots for what only robots can do
function sendNearest(world, side, target) {
  let x = target.x, y = target.y, robots = false; if (target.zone !== undefined && target.zone !== null) { const z = world.zones[target.zone]; if (!z) return null; x = z.flag.x; y = z.flag.y; } else if (target.building) { const b = buildingOf(world, target.building); if (!b) return null; const d = doorOf(b); x = d.x; y = d.y; robots = b.kind === 'fort' && b.side !== side && b.open; } else if (target.unit) { const u = unitOf(world, target.unit); if (!u) return null; x = u.x; y = u.y; robots = u.side < 0; } else if (target.bridge) { const b = world.bridges.find(o => o.id === target.bridge); if (!b) return null; x = b.x + b.w / 2; y = b.y + b.h / 2; }
  if (typeof x !== 'number') return null; let best = null, score = 1e8; for (const u of world.units) { if (u.side !== side || u.type === 'gun' || (robots && u.type !== 'robot') || (u.kind === 'fixer' && !target.bridge)) continue; if (u.order && !u.order.own) continue; if (u.id === target.unit) continue; const s = secondsTo(world, u, x, y) + (u.target ? 6 : 0); if (s < score) { score = s; best = u; } }
  if (!best) return null; order(world, [best.id], target); return best.id;
}
// what a finger at x, y means: people first, then flags, then buildings and bridges
function whatAt(world, x, y, radius) {
  radius = radius || 1; let best = null, score = radius; for (const u of world.units) { const d = Math.max(0, Math.hypot(u.x - x, u.y - (u.type === 'robot' ? 0.4 : 0.2) - y) - (u.type === 'robot' ? 0.5 : 0.8)) + (u.side < 0 ? 0.1 : 0); if (d < score) { score = d; best = { unit: u.id }; } } if (best && score < 0.3) return best;
  for (const z of world.zones) { const d = Math.hypot(z.flag.x - x, z.flag.y - 0.7 - y) - 0.4; if (d < score) { score = d; best = { zone: z.id }; } } if (best) return best;
  for (const b of world.buildings) if (x >= b.x && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.h) return { building: b.id }; for (const b of world.bridges) if (rectGap(b, x, y) < 0.2) return { bridge: b.id }; return null;
}
// A sensible next move for this side, for hints and for tests. If nothing looks wise, the least bad thing; null only when nobody is free at all
function suggest(world, side) {
  if (world.over) return null; const mine = world.units.filter(u => u.side === side && u.type !== 'gun'); if (!mine.length) return null; let free = mine.filter(u => !u.order || u.order.own); const L = LEVELS[world.level];
  if (!free.length) free = mine.filter(u => world.t - u.order.at > 25); if (!free.length) return null;
  for (const bold of [1.1, 0]) { const jobs = plan(world, side, { ...L.brain, fort: true, siege: bold === 0, defend: true, grab: true, home: false, fronts: 99, bold, raids: null }, free); if (jobs.length) return { ids: jobs[0].ids, target: jobs[0].target }; }
  return null;
}

// --------------------------------------------------------------------------------------------------------- keeping a game
// the ground as runs of the same kind: letter for the kind, then how many
function packGround(g) { let out = ''; for (let i = 0; i < g.length;) { let j = i; while (j < g.length && g[j] === g[i]) j++; out += String.fromCharCode(97 + g[i]) + (j - i > 1 ? (j - i).toString(10) : ''); i = j; } return out; }
function unpackGround(s, n) { const g = new Uint8Array(n); let at = 0; for (const m of s.matchAll(/([a-g])(\d*)/g)) { const k = m[2] ? +m[2] : 1; g.fill(m[1].charCodeAt(0) - 97, at, at + k); at += k; } return at === n ? g : null; }
function save(world) { return JSON.stringify({ ...world, news: [], map: { ...world.map, ground: packGround(world.map.ground) } }); }
function load(text) {
  try { const world = JSON.parse(text); if (!world || world.version !== VERSION || !LEVELS[world.level]) return null; const g = unpackGround(world.map.ground, world.map.w * world.map.h); if (!g || !Array.isArray(world.units) || !Array.isArray(world.buildings)) return null; world.map.ground = g; attach(world); return world; } catch (e) { return null; }
}
const api = { VERSION, STEP, LEVELS, KINDS, BUILDINGS, BRAINS, make, check, makeWorld, step, order, stopUnits, setMaking, sendNearest, whatAt, suggest, save, load, unload, doorOf,
  GROUND: { GROUND, ROAD, WATER, CLIFF, DEEP, ROUGH, PAVED } };
(typeof window === 'undefined' ? globalThis : window).ScrapRules = api;
})();
