/* Lantern Lagoon: a diver from an island family swims down through a big reef to find dinner and treasure, and brings it up to the boat.
   Hold or drag a finger and he swims towards it in easy curves; let go and he hovers. Tap a thing and he goes to it, round the rocks if he has to,
   and does the right thing: picks it up, knocks on a clam (three taps and it's open), or snips seaweed (three snips).
   - Air: a tank with a ring of bubbles round it that pop one by one. Bubble vents and a giant friendly shell fill it up in the deep. When it's all
     gone he rides a stream of bubbles up the way he could have swum, at double speed or more, and gasps. Nobody is ever hurt or loses.
   - Bag: things line up in it by kind. Fuller is slower. Over-full, things wobble out one by one and sink. Tap or drag one in the bag to let it go.
     At the boat it's all tipped out, lined up and counted.
   - The dinner basket (WANTS) shows what the family would like. When it's all in the boat, or playMs is up, the family eats on the beach.
   - Special finds are kept on a shelf on this tablet between plays (SHELF_KEY).
   - The reef is hand-made pieces (PIECES) put together afresh, in layers with ways down between them: garden, kelp, wall, blue, deep, grotto.
     They become one smooth field (W.sdf: how far to the nearest rock, less than 0 inside it), and the same field bumps him, finds ways (flow) and is
     painted, so they can't disagree. check() proves everything can be reached with the air there is (tools/diver-worlds.py runs it).
   - Nips and stings (moray, jellyfish, crab) are a spin, a puff of bubbles and a few seconds of safety.
   - Day goes round in DAY seconds. Light is a small picture (s.lit): the colour of the water at each depth and hour, with the torch and everything that
     glows added to it. It's stretched over the scene and multiplied, so colours really are dull in the deep until the torch is on them.
   The reef is painted in square tiles ahead of need, everything else once as small pictures, and only what's near the screen is moved and drawn.
   If frames are slow the picture gets coarser (tooSlow). Time is the game's own: nothing uses setTimeout, so stop() stops everything.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   LagoonDiver.start({ root, say(text), sounds, music, level, hint, playMs, seed, onDone({ tries, found, total, full, special }) })   .pause()  .resume()  .stop()
   For tests: ._st()  ._step(ms)  ._next() what to do next  ._day(0 to 1) sets the time of day  ._touch(...)  ._rules */
(() => {
  'use strict';
  const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  const LINES = { dive: 'Dive!', shell: 'Shell!', chop: 'Chop, chop!', open: 'Open, open!', pearl: 'Pearl!', coconut: 'Coconut!', wow: 'Treasure!', full: 'Too full!', up: 'Up we go!', breath: 'Big breath!', bubbles: 'Bubbles!', ouch: 'Ouch!', light: 'Light on!', night: 'Night time!', day: 'Good morning!', turtle: 'Hello, turtle!', manta: 'Wow!', whale: 'Whale!', boat: 'To the boat!', look: 'Look!', dinner: 'Dinner time!', yum: 'Yum!', bye: 'Bye bye, whale!' };
  NUMBERS.forEach((word, i) => { LINES['n' + (i + 1)] = word + '!'; });
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, round, sqrt, exp, tan } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const shuffled = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let st = null, art = null;

  /* ================= the reef: hand-made pieces, joined up =================
     A piece is PW x PH cells. # rock   . water   s a small find   c a clam   w seaweed   x a special find   v bubbles to breathe (each sinks to the ground below it).
     Every piece has open water along its top and in rows 2 to 5 at both sides, so any piece goes next to any other. In `open` ones there's a gap in the floor,
     down to the next layer; in `shut` ones there isn't. Any of them may be turned round, left for right. */
  const CELL = 80, PW = 15, PH = 10, BANDS = ['garden', 'kelp', 'wall', 'blue', 'deep', 'grotto'], BAND = CELL * PH;
  const R = 32, REACH = 92;                       // half the diver's width, and how near is near enough to use something
  const SPEED = 265, SLOWEST = .6;
  const P = text => text.trim().split(/\s+/);
  const PIECES = {
    garden: { open: [P(`............... ............... ............... ............... ............... ...##.......... .s.###.....c... #######...##### ########...#### ########...####`),
      P(`............... ............... ............... ............... ............... ..#............ .###.......##.. #####.s..c.###. ######...###### ######...######`),
      P(`............... ............... ............... ............... ...........##.. ..........####. .w....s...####. ###...#######.# ####...######## ####...########`)],
    shut: [P(`............... ............... ............... ......###...... .....######.... ....###..###... w...##......... ##..##...x...s# ############### ###############`),
      P(`............... ............... ............... ............... ............... ......##....... ..s...##...c... .##..####.###.w ############### ###############`)] },
    kelp: { open: [P(`............... ............... ............... ............... ............... ............... ...w.......w... .w####....####s ######...###### ######...######`),
      P(`............... ............... ............... ............... .........###... ........####... .s.w......##... ####.c....##.w. #######...##### #######...#####`)],
    shut: [P(`............... ............... ............... ............... ............... ............... ...........s... w.w.w..c..###.w ############### ###############`),
      P(`............... ............... ............... ....#####...... ..#########.... ..####..####... ..##.........w. s.##.v.x.....c. ############### ###############`)] },
    wall: { open: [P(`............... ............... ....####....... ...######...... ..###..####.... .......x.###... .s........##... ####......###.. #####...####### #####...#######`),
      P(`............... ............... .######........ .#######....... ........##..... ..c......##..w. .#####....###.. #######...####. ######...###### ######...######`),
      P(`............... ............... ............... ..c...##....... ..#...###...#.. ..##.####..##.. .s##...#...##s. ####.....###### #####...####### #####...#######`)],
    shut: [P(`............... ............... ....######..... ...#########... ...###...####.. ...##.......#.. ...##..v.c..... .s##.........s. ############### ###############`)] },
    blue: { open: [P(`............... ............... ............... ............... ....##......... ....###........ ...####.....s.. .c.#####...###. ####.......#### ####.......####`),
      P(`............... ............... .......##...... .......###..... ......####..... ......###...... .....####...... .s...#####..v.. ######....##### ######....#####`),
      P(`............... ............... ............... ............... .##......x..... .####.......c.. ..##.......###. .###..s.....##. #####...####### #####...#######`),
      P(`............... ............... ............... ............... ............... .......s....... .....#####..... .c.....##....w. ###...###...### ###...###...###`)],
    shut: [P(`............... ............... ............... ............... ......#........ .....###....... .s...###....c.. .##.#####..###. ############### ###############`)] },
    deep: { open: [P(`............... ............... ............... ............... ...........##.. ..##......####. .####..c..###.. .########...... #########...### #########...###`),
      P(`............... ............... ............... ............... .......###..... .s....#####.... .##..###.###.c. ####.......###. #####...####### #####...#######`)],
    shut: [P(`............... ............... ....#######.... ...##########.. ...###...####.. ..##...x...##.. ..##........... s.##..v....c... ############### ###############`),
      P(`............... ............... ............... ............... ...#.......#... ...#...#...##.. .c.##..##..##.s .####.####.###. ############### ###############`)] },
    grotto: { open: [], shut: [P(`............... ............... .....#####..... ...#########... ..###.....###.. ..##.......##.. ..##..x........ s.##.c...v....s ############### ###############`),
      P(`............... ............... ............... ......####..... .....#######... ....###...###.. .c..##.......s. .##.##..x.....# ############### ###############`),
      P(`............... ............... ............... ............... .##.........##. .###.......###. ..##..v.s..##.. .c##..###..##x. ############### ###############`)] },
  };
  const LEVELS = [null,
    { across: 6, bands: 3, air: 90, slow: .2, morays: 1, crabs: 2, jellies: 3, kinds: 2, lunge: .8 },
    { across: 7, bands: 5, air: 72, slow: .32, morays: 4, crabs: 4, jellies: 9, kinds: 3, lunge: 1 },
    { across: 7, bands: 6, air: 56, slow: .4, morays: 6, crabs: 6, jellies: 14, kinds: 3, lunge: 1.15 }];
  const WANTS = [null,
    [{ ribbon: 2, fan: 3, pearl: 2 }, { ribbon: 2, spiral: 3, pearl: 1, coconut: 1 }, { grapes: 2, fan: 3, pearl: 1, coconut: 1 }],
    [{ ribbon: 3, fan: 3, pearl: 3, coconut: 1 }, { grapes: 3, spiral: 3, pearl: 2, coconut: 2 }, { ribbon: 2, grapes: 2, spiral: 2, fan: 3, pearl: 2 }],
    [{ ribbon: 2, grapes: 2, cowrie: 3, pearl: 4, coconut: 2 }, { ribbon: 2, grapes: 2, fan: 2, cowrie: 3, pearl: 4, coconut: 1 }, { grapes: 3, spiral: 3, cowrie: 3, pearl: 4, coconut: 1 }]];
  // what there is to find. size: places it takes in the bag. bands: the layers it's in
  const KINDS = { ribbon: { size: 1, bands: [0, 1] }, grapes: { size: 1, bands: [0, 1, 2] }, fan: { size: 1, bands: [0, 1, 2, 3] }, spiral: { size: 1, bands: [0, 1, 2, 3, 4] }, cowrie: { size: 1, bands: [3, 4, 5] }, coconut: { size: 2, bands: [0, 1, 2] }, pearl: { size: 1 },
    glassG: { size: 1 }, glassB: { size: 1 }, glassA: { size: 1 }, float: { size: 2 }, bottle: { size: 2 }, rainbow: { size: 1 }, golden: { size: 1 }, bell: { size: 2 } };
  const PEARLS = ['white', 'pink', 'gold', 'black'], SPECIAL = ['glassG', 'glassB', 'glassA', 'float', 'bottle', 'rainbow', 'golden', 'bell'], SHELF = [...PEARLS.map(c => 'pearl ' + c), ...SPECIAL];
  const ORDER = ['ribbon', 'grapes', 'fan', 'spiral', 'cowrie', 'coconut', 'pearl', ...SPECIAL], BAG = 8;
  const isShell = k => k === 'fan' || k === 'spiral' || k === 'cowrie' || k === 'golden' || k === 'rainbow';

  /* ---------- the smooth field ---------- */
  const F = 20, EDGE = 160, N = 40;                // the field's squares, how far it goes past the world's edges, and the squares ways are found on
  const hash = (i, j, s) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, s) => { const i = floor(x), j = floor(y), u = ease(x - i), v = ease(y - j); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v); };
  function read(W, field, x, y) {
    const fx = lim((x + EDGE) / F, 0, W.fw - 1.001), fy = lim((y + EDGE) / F, 0, W.fh - 1.001), i = floor(fx), j = floor(fy), u = fx - i, v = fy - j, k = j * W.fw + i;
    return (field[k] * (1 - u) + field[k + 1] * u) * (1 - v) + (field[k + W.fw] * (1 - u) + field[k + W.fw + 1] * u) * v;
  }
  const clearance = (W, x, y) => read(W, W.sdf, x, y);
  const byRock = (W, x, y) => { const d = W.sdf[round((y + EDGE) / F) * W.fw + round((x + EDGE) / F)]; return d > -2 && d < 30; };   // a quick look, before a careful one
  const away = (W, x, y) => { const a = clearance(W, x + 12, y) - clearance(W, x - 12, y), b = clearance(W, x, y + 12) - clearance(W, x, y - 12), l = hypot(a, b) || 1; return [a / l, b / l]; };   // which way is away from the rock
  const bandAt = (W, y) => lim(floor(y / BAND), 0, W.bands - 1);

  function build(W, r, seed) {
    const { across, bands } = W, cols = W.cols = across * PW, rows = W.rows = bands * PH, rock = W.rock = new Uint8Array(cols * rows); W.w = cols * CELL; W.h = rows * CELL; W.letters = [];
    for (let b = 0; b < bands; b++) {
      const set = PIECES[BANDS[b]], last = b === bands - 1, ways = last ? 0 : max(2, round(across * (.58 + r() * .18))), order = [];
      const gaps = last ? [] : shuffled(Array.from({ length: across }, (_, i) => i), r).slice(0, ways); for (const side of [[0, 1, 2], [across - 3, across - 2, across - 1]]) if (!last && !side.some(i => gaps.includes(i))) gaps.push(side[1]);   // never far to a way down
      for (let i = 0; i < across; i++) order.push(gaps.includes(i) ? 'open' : 'shut');
      let was = null; order.forEach((kind, i) => {
        let list = set[kind].filter(p => p !== was); if (!list.length) list = set[kind]; const piece = was = list[floor(r() * list.length)], flip = r() < .5;
        for (let q = 0; q < PH; q++) for (let a = 0; a < PW; a++) { const ch = piece[q][flip ? PW - 1 - a : a], c = i * PW + a, w = b * PH + q; if (ch === '#') rock[w * cols + c] = 1; else if (ch !== '.') W.letters.push({ what: ch, x: (c + .5) * CELL, y: (w + .5) * CELL }); }
      });
    }
    // the last layer's floor goes on down; the sides are the island's beach on the left and a reef flat on the right, each a slope up to the surface
    const at = (c, q) => q >= rows ? 1 : c < 0 || c >= cols ? q >= -1 : q < 0 ? 0 : rock[q * cols + c] || (q < PH && (q >= 1 + c * .9 || q >= 2 + (cols - 1 - c) * 1.1)) ? 1 : 0;
    const fw = W.fw = (W.w + EDGE * 2) / F + 1, fh = W.fh = (W.h + EDGE * 2) / F + 1, mass = W.mass = new Float32Array(fw * fh), sdf = W.sdf = new Float32Array(fw * fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = i * F - EDGE, y = j * F - EDGE, wx = x + (noise(x / 210, y / 210, seed + 3) - .5) * 50, wy = y + (noise(x / 210, y / 210, seed + 4) - .5) * 40, cx = wx / CELL - .5, cy = wy / CELL - .5, a = floor(cx), q = floor(cy), u = cx - a, v = cy - q;
      const m = lerp(lerp(at(a, q), at(a + 1, q), u), lerp(at(a, q + 1), at(a + 1, q + 1), u), v) + (noise(x / 120, y / 120, seed) - .5) * .3 + (noise(x / 46, y / 46, seed + 1) - .5) * .17;
      mass[j * fw + i] = m - .5;
    }
    // how far it is to the edge of the rock, from everywhere
    const big = 1e6, dist = new Float32Array(fw * fh).fill(big), diag = F * 1.414;
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const k = j * fw + i, v = mass[k]; for (const q of [i ? k - 1 : -1, i < fw - 1 ? k + 1 : -1, j ? k - fw : -1, j < fh - 1 ? k + fw : -1]) if (q >= 0 && v > 0 !== mass[q] > 0) dist[k] = min(dist[k], F * abs(v) / (abs(v) + abs(mass[q]) || 1)); }
    const see = (k, q, d) => { const v = dist[q] + d; if (v < dist[k]) dist[k] = v; };
    for (let j = 1; j < fh; j++) for (let i = 1; i < fw - 1; i++) { const k = j * fw + i; see(k, k - 1, F); see(k, k - fw, F); see(k, k - fw - 1, diag); see(k, k - fw + 1, diag); }
    for (let j = fh - 2; j >= 0; j--) for (let i = fw - 2; i > 0; i--) { const k = j * fw + i; see(k, k + 1, F); see(k, k + fw, F); see(k, k + fw + 1, diag); see(k, k + fw - 1, diag); }
    for (let k = 0; k < sdf.length; k++) sdf[k] = mass[k] > 0 ? -dist[k] : dist[k]; for (let j = 0; j < fh; j++) { sdf[j * fw] = sdf[j * fw + 1]; sdf[j * fw + fw - 1] = sdf[j * fw + fw - 2]; }
    // where there's rock most of the way round, it's a cave, with a back wall
    const cave = new Float32Array(cols * rows), ways = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let q = PH * 1; q < rows; q++) for (let c = 0; c < cols; c++) { let n = 0; for (const [a, b] of ways) for (let k = 1; k <= 4; k++) if (at(c + a * k, q + b * k)) { n++; break; } cave[q * cols + c] = at(c, q) || n >= 6 ? 1 : 0; }
    // only real rooms, joined to the rock: no little patches by themselves
    for (let k0 = 0; k0 < cave.length; k0++) { if (cave[k0] !== 1 || rock[k0]) continue; const room = [k0], seen = new Set(room); for (let i = 0; i < room.length; i++) { const k = room[i], c = k % cols; for (const q of [c ? k - 1 : -1, c < cols - 1 ? k + 1 : -1, k - cols, k + cols]) if (q >= 0 && q < cave.length && cave[q] && !rock[q] && !seen.has(q)) { seen.add(q); room.push(q); } } for (const k of room) cave[k] = room.length >= 9 ? 2 : 0; }
    for (let k = 0; k < cave.length; k++) cave[k] = rock[k] ? [1, -1, cols, -cols].some(q => cave[k + q] === 2) ? 1 : 0 : cave[k] === 2 ? 1 : 0;
    const cv = (c, q) => q < PH ? 0 : cave[min(q, rows - 1) * cols + lim(c, 0, cols - 1)]; W.cave = new Float32Array(fw * fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const x = i * F - EDGE, y = j * F - EDGE, cx = x / CELL - .5, cy = y / CELL - .5, a = floor(cx), q = floor(cy); W.cave[j * fw + i] = lerp(lerp(cv(a, q), cv(a + 1, q), cx - a), lerp(cv(a, q + 1), cv(a + 1, q + 1), cx - a), cy - q) - .5 + (noise(x / 60, y / 60, seed + 9) - .5) * .5; }
  }

  /* ---------- finding ways ---------- */
  function navigation(W) { W.nw = ceil(W.w / N); W.nh = ceil(W.h / N); W.free = new Uint8Array(W.nw * W.nh); for (let j = 0; j < W.nh; j++) for (let i = 0; i < W.nw; i++) W.free[j * W.nw + i] = clearance(W, (i + .5) * N, (j + .5) * N) > R + 3 ? 1 : 0; }
  const nodeAt = (W, x, y) => {   // the nearest square he fits in
    const a = lim(floor(x / N), 0, W.nw - 1), b = lim(floor(y / N), 0, W.nh - 1); if (W.free[b * W.nw + a]) return b * W.nw + a; let best = -1, d = 1e9;
    for (let q = 1; q < 7 && best < 0; q++) for (let j = b - q; j <= b + q; j++) for (let i = a - q; i <= a + q; i++) { if (max(abs(i - a), abs(j - b)) !== q || i < 0 || j < 0 || i >= W.nw || j >= W.nh || !W.free[j * W.nw + i]) continue; const e = hypot((i + .5) * N - x, (j + .5) * N - y); if (e < d) { d = e; best = j * W.nw + i; } } return best; };
  // from some squares to everywhere: dist in units (or -1), and from: the next square on the way back
  function flow(W, starts, until = -1) {
    const { nw, nh, free } = W, dist = new Int32Array(nw * nh).fill(-1), from = new Int32Array(nw * nh).fill(-1), best = new Int32Array(nw * nh).fill(1e9), ring = Array.from({ length: 64 }, () => []); let left = 0;
    for (const k of starts) if (k >= 0) { best[k] = 0; ring[0].push(k); left++; }
    for (let d = 0; left > 0; d++) { const list = ring[d % 64]; while (list.length) { const k = list.pop(); left--; if (best[k] !== d || dist[k] >= 0) continue; dist[k] = d; if (k === until) return { dist, from };
      const i = k % nw, j = (k - i) / nw; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b, q = y * nw + x; if (!(a || b) || x < 0 || y < 0 || x >= nw || y >= nh || !free[q] || (a && b && !(free[j * nw + x] && free[y * nw + i]))) continue; const e = d + (a && b ? 57 : 40); if (e < best[q]) { best[q] = e; from[q] = k; ring[e % 64].push(q); left++; } } } }
    return { dist, from };
  }
  const sees = (W, x, y, tx, ty, room = R) => { const n = ceil(hypot(tx - x, ty - y) / 18); for (let i = 1; i <= n; i++) if (clearance(W, lerp(x, tx, i / n), lerp(y, ty, i / n)) < room) return false; return true; };
  // the places along a flow back to where it started, straightened out where he can swim straight
  function wayBack(W, f, x, y) {
    let k = nodeAt(W, x, y); if (k < 0 || f.dist[k] < 0) return null; const all = [[x, y]]; while (k >= 0) { const i = k % W.nw; all.push([(i + .5) * N, ((k - i) / W.nw + .5) * N]); k = f.from[k]; }
    const out = [all[0]]; let i = 0; while (i < all.length - 1) { let j = min(all.length - 1, i + 14); while (j > i + 1 && !sees(W, ...all[i], ...all[j], R - 2)) j--; out.push(all[j]); i = j; } return out;
  }
  const wayTo = (W, x, y, tx, ty) => { const a = nodeAt(W, x, y), b = nodeAt(W, tx, ty); if (a < 0 || b < 0) return null; return wayBack(W, flow(W, [b], a), x, y); };
  const downTo = (W, x, y, most = 2400) => { for (let q = y; q < y + most; q += 8) if (clearance(W, x, q) < 0) { for (let i = 0; i < 8; i++, q--) if (clearance(W, x, q) >= 0) break; return q; } return null; };

  // the same seed is always the same world. Once in a while the pieces don't quite join: then it's put together again
  function makeWorld(level, seed, have) { for (let n = 0; ; n++) { const W = tryWorld(level, seed + n * 7919, have); if (n > 11 || !check(W).wrong.length) { W.tries = n + 1; return W; } } }
  function tryWorld(level, seed, have = []) {
    const L = LEVELS[level], r = random(seed * 7 + level), W = { level, seed, L, across: L.across, bands: L.bands }; build(W, r, seed % 1000); navigation(W);
    W.surface = Array.from({ length: W.nw }, (_, i) => W.free[i] ? i : -1); W.up = flow(W, W.surface); const reached = (x, y) => { const k = nodeAt(W, x, y - 44); return k >= 0 && W.up.dist[k] >= 0 && hypot((k % W.nw + .5) * N - x, (floor(k / W.nw) + .5) * N - y) < REACH; };
    // the floor, a place every 40 units or so: what things stand on
    W.floor = []; for (let x = 30; x < W.w - 30; x += 40) for (let y = 60; y < W.h; ) { if (clearance(W, x, y) < 0) { y += 20; continue; } const q = downTo(W, x, y, W.h + 100 - y); if (q === null) break; const [nx, ny] = away(W, x, q - 4); if (ny < -.5 && q > 150) W.floor.push({ x, y: q, nx, ny, band: bandAt(W, q), ok: reached(x, q), room: clearance(W, x, q - 90) }); y = q + 40; }
    let good = W.floor.filter(f => f.ok); const taken = [], near = (x, y, d) => taken.some(t => hypot(t.x - x, t.y - y) < d), want = W.want = { ...WANTS[level][floor(r() * WANTS[level].length)] };
    const flat = f => f.ny < -.8, spot = (bands, gap, test) => { const list = good.filter(f => bands.includes(f.band) && !near(f.x, f.y, gap) && (!test || test(f))); return list.length ? list[floor(r() * list.length)] : null; };
    const letters = what => shuffled(W.letters.filter(l => l.what === what), r).map(l => { const y = downTo(W, l.x, l.y); if (y === null) return null; let f = null, d = 130; for (const g of good) { const e = hypot(g.x - l.x, g.y - y); if (e < d && !near(g.x, g.y, 90)) { d = e; f = g; } } return f; }).filter(Boolean);
    const take = (f, gap = 0) => { taken.push(f); return { x: f.x, y: f.y, a: atan2(f.nx, -f.ny) * .6, band: f.band }; }, fill = (list, n, more) => { for (let i = 0; list.length < n && i < 40; i++) { const f = more(); if (f) list.push(f); else break; } return list; };
    // bubbles to breathe: at least one in each layer from the third down, and a giant shell
    W.vents = []; for (const f of letters('v')) if (!near(f.x, f.y, 500)) W.vents.push(take(f)); for (let b = 2; b < W.bands; b++) for (let i = W.vents.filter(v => v.band === b).length; i < (level === 3 ? 3 : 2); i++) { const f = spot([b], 800, flat) || spot([b], 400); if (f) W.vents.push(take(f)); }
    W.vents.forEach((v, i) => { v.giant = v.band >= 2 && i % 3 === 0; v.a = 0; }); if (!W.vents.some(v => v.giant) && W.vents.length) W.vents[0].giant = true;
    const air = flow(W, W.surface.concat(W.vents.map(v => nodeAt(W, v.x, v.y - 60)))); good = good.filter(f => air.dist[nodeAt(W, f.x, f.y - 44)] * 2 / (SPEED * (1 - L.slow * .6)) < L.air * .7);
    W.clams = letters('c').filter(f => !near(f.x, f.y, 260)).map(f => take(f)); fill(W.clams, (want.pearl || 0) + 3, () => { const f = spot([...Array(W.bands).keys()], 260, flat); return f && take(f); }); W.clams.forEach((c, i) => { c.pearl = i % 4 === 3 || c.band === 5 ? 'black' : PEARLS[floor(r() * 3)]; });
    W.weeds = []; const weeds = (kind, n) => { const list = kind === 'ribbon' ? letters('w') : []; let q = 0; for (const f of list) { if (near(f.x, f.y, 100)) continue; W.weeds.push({ ...take(f), kind }); q++; } while (q < n) { const f = spot(KINDS[kind].bands.filter(b => b < W.bands), 130, kind === 'grapes' ? null : flat); if (!f) break; W.weeds.push({ ...take(f), kind }); q++; } };
    weeds('ribbon', (want.ribbon || 1) * 2 + 2); weeds('grapes', (want.grapes || 1) * 2 + 2);
    W.things = []; const spots = letters('s'), thing = (kind, f) => W.things.push({ ...take(f), kind });
    for (const kind of ['cowrie', 'coconut', 'fan', 'spiral']) { const bands = KINDS[kind].bands.filter(b => b < W.bands); if (!bands.length) continue; const n = (want[kind] || 0) * 2 + (level > 1 ? 3 : 2); for (let i = 0; i < n; i++) { const at = spots.findIndex(f => bands.includes(f.band) && !near(f.x, f.y, 90)), f = at >= 0 && r() < .7 ? spots.splice(at, 1)[0] : spot(bands, 120); if (f) thing(kind, f); } }
    const fresh = shuffled(SPECIAL.filter(k => !have.includes(k)), r).concat(shuffled(SPECIAL.filter(k => have.includes(k)), r)), places = letters('x'); for (let i = 0; i < [0, 3, 4, 5][level]; i++) { const f = places.pop() || spot([...Array(W.bands).keys()].slice(1), 300); if (f) thing(fresh[i], f); }
    // the ones to keep away from, each with clear water to go round it in
    const which = L.kinds === 2 ? shuffled(['moray', 'crab', 'jelly'], r).slice(0, 2) : ['moray', 'crab', 'jelly']; W.morays = []; W.crabs = []; W.jellies = [];
    if (which.includes('moray')) { const list = []; for (let y = BAND * .6; y < W.h - 200; y += 40) for (let x = 200; x < W.w - 200; x += 20) if (byRock(W, x, y)) for (const dir of [-1, 1]) if (clearance(W, x, y) > 0 && clearance(W, x - dir * F, y) <= 0 && clearance(W, x - dir * 110, y) < -36 && clearance(W, x + dir * 130, y) > 62 && clearance(W, x + dir * 260, y) > 62 && abs(away(W, x, y)[1]) < .6) list.push({ x: x - dir * 8, y, dir }); const back = level === 1 ? f => f.y < BAND * 2.9 : () => true; for (const m of shuffled(list, r)) { if (W.morays.length >= L.morays) break; if (back(m) && !near(m.x + m.dir * 100, m.y, 230) && !W.morays.some(q => hypot(q.x - m.x, q.y - m.y) < 900)) W.morays.push(m); } for (const m of W.morays) taken.push({ x: m.x + m.dir * 90, y: m.y }); }
    if (which.includes('crab')) for (let i = 0; i < L.crabs; i++) { const f = spot([...Array(W.bands).keys()], 210, q => q.ny < -.9 && q.room > 60); if (f) W.crabs.push(take(f)); }
    if (which.includes('jelly')) for (let i = 0, tries = 0; i < L.jellies && tries < 400; tries++) { const x = 300 + r() * (W.w - 600), y = 330 + r() * (W.h - 560); if (clearance(W, x, y) > 165 && !W.jellies.some(j => hypot(j.x - x, j.y - y) < 330)) { W.jellies.push({ x, y, kind: y > BAND * 3 ? 2 : floor(r() * 2), s: .8 + r() * .5, ph: r() * 9 }); i++; } }
    W.start = { x: W.w * .32, y: 20 }; W.seaTop = []; return W;
  }

  /* ---------- the checker ---------- what's wrong with a world: nothing, it's to be hoped */
  function check(W) {
    const wrong = [], f = W.up, L = W.L, dist = (x, y) => { const k = nodeAt(W, x, y - 44); return k < 0 || hypot((k % W.nw + .5) * N - x, (floor(k / W.nw) + .5) * N - y) > REACH + 6 ? -1 : f.dist[k]; }, air = flow(W, W.surface.concat(W.vents.map(v => nodeAt(W, v.x, v.y - 60))));
    for (let b = 0; b < W.bands; b++) { let n = 0; for (let j = b * PH * 2; j < (b + 1) * PH * 2; j++) for (let i = 0; i < W.nw; i++) if (f.dist[j * W.nw + i] >= 0) n++; if (n < 120 * W.across) wrong.push(`only ${n} places in the ${BANDS[b]} can be reached`); }
    const all = [...W.things.map(t => [t.kind, t]), ...W.clams.map(t => ['clam', t]), ...W.weeds.map(t => [t.kind, t]), ...W.vents.map(t => ['vent', t])]; let far = 0;
    for (const [name, t] of all) { if (dist(t.x, t.y) < 0) { wrong.push(`${name} at ${round(t.x)}, ${round(t.y)} can't be reached`); continue; } const k = nodeAt(W, t.x, t.y - 44), secs = air.dist[k] * 2 / (SPEED * (1 - L.slow * .6)); far = max(far, secs / L.air); if (secs > L.air * .8) wrong.push(`${name} is ${round(secs)} s there and back, with ${L.air} s of air`); }
    const has = { pearl: W.clams.length }; for (const t of W.things.concat(W.weeds)) has[t.kind] = (has[t.kind] || 0) + 1; for (const k in W.want) if ((has[k] || 0) < W.want[k] + 1) wrong.push(`${has[k] || 0} of ${k}, and ${W.want[k]} wanted`);
    // the way up from everywhere he can be: it gets there, and never through rock
    let way = 0; for (let k = 0; k < f.dist.length; k += 7) if (f.dist[k] >= 0) { const x = (k % W.nw + .5) * N, y = (floor(k / W.nw) + .5) * N, p = wayBack(W, f, x, y); if (!p || p[p.length - 1][1] > N) { wrong.push(`no way up from ${x}, ${y}`); break; } way = max(way, f.dist[k]); for (let i = 1; i < p.length; i++) if (!sees(W, ...p[i - 1], ...p[i], 14)) { wrong.push(`the way up from ${x}, ${y} goes through rock`); k = 1e9; break; } }
    if (way > 13500) wrong.push(`the way up is ${way} long`);
    // and nowhere he could drift into that the ways don't know about (each place he fits has a square near it that's reached)
    for (let j = 1; j < W.nh; j++) for (let i = 0; i < W.nw; i++) { const k = j * W.nw + i; if (W.free[k] && f.dist[k] < 0) { const open = [-1, 1, -W.nw, W.nw].some(q => f.dist[k + q] >= 0); if (open) wrong.push(`a pocket at ${i * N}, ${j * N}`); } }
    if (W.morays.length + W.crabs.length + W.jellies.length < 2) wrong.push('hardly anyone to keep away from'); return { wrong, far, way, counts: { clams: W.clams.length, weeds: W.weeds.length, things: W.things.length, vents: W.vents.length, morays: W.morays.length, crabs: W.crabs.length, jellies: W.jellies.length } };
  }

  /* ================= pictures, each drawn once ================= */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = (c, al = 1) => `rgba(${c.map(round).join()},${al})`;
  const mix = (a, b, t) => css(blend(rgb(a), rgb(b), t)), fade = (h, al) => css(rgb(h), al);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  // a picture w x h; ax, ay is the point it's placed and turned by (the middle unless given)
  function pic(w, h, paint, ax = w / 2, ay = h / 2, res = 1.5) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ax, ay); g.lineCap = g.lineJoin = 'round'; paint(g); return { c, w, h, ax, ay }; }
  const circle = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const line = (g, colour, w, ...pts) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); };
  const down = (g, y0, y1, ...cols) => { const s = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const across = (g, x0, x1, ...cols) => { const s = g.createLinearGradient(x0, 0, x1, 0); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const roundly = (g, x, y, r, ...cols) => { const s = g.createRadialGradient(x - r * .35, y - r * .45, r * .08, x, y, r); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const path = d => new Path2D(d), turned = (g, x, y, a, paint) => { g.save(); g.translate(x, y); g.rotate(a); paint(g); g.restore(); };
  const haze = (g, x, y, r, colour, al = .8) => { const s = g.createRadialGradient(x, y, 0, x, y, r), c = rgb(colour); s.addColorStop(0, css(c, al)); s.addColorStop(.3, css(c, al * .42)); s.addColorStop(.65, css(c, al * .1)); s.addColorStop(1, css(c, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const glowPic = (colour, r = 64, res = .6, al = .85) => pic(r * 2, r * 2, g => haze(g, 0, 0, r, colour, al), r, r, res);
  /* Like thick paint: a shape filled, then covered in small dabs, lighter towards the top left. cols: [dark, main, light, lightest] */
  function dabs(g, shape, cols, seed, [x0, y0, x1, y1], many = 60, size = 7, flat = .55, turn = 0) {
    const r = random(seed), c = cols.map(rgb), w = x1 - x0, h = y1 - y0; g.save(); g.fillStyle = down(g, y0, y1, cols[1], cols[0]); g.fill(shape); g.clip(shape);
    for (let i = 0; i < many; i++) { const u = r(), v = r(), lit = lim(1.15 - u * .55 - v * .95 + (r() - .5) * .45, 0, 1), k = lit * (c.length - 1), a = floor(min(k, c.length - 1.01)), s = size * (.5 + r()); oval(g, x0 + u * w, y0 + v * h, s, s * flat, css(blend(c[a], c[a + 1], k - a), .75), turn + (r() - .5) * .8); }
    g.restore();
  }

  /* ---------- corals, sponges and weed: each stands on (0, 0). tips collects the places that glow at night ---------- */
  const GROWS = {
    stag(g, r, [dark, main, light, tip], tips) {   // antlers
      const arms = []; const grow = (x, y, a, len, w, n) => { const x2 = x + cos(a) * len, y2 = y + sin(a) * len, b = (r() - .5) * len * .35; arms.push([x, y, (x + x2) / 2 + b, (y + y2) / 2, x2, y2, w]); if (!n) { tips.push([x2, y2, w]); return; } const k = r() < .4 ? 3 : 2; for (let i = 0; i < k; i++) grow(x2, y2, a + (i - (k - 1) / 2) * (.7 + r() * .25) + (-PI / 2 - a) * .18, len * (.7 + r() * .2), w * .78, n - 1); };
      for (let i = -1; i < 2; i++) grow(i * 13, 4, -PI / 2 + i * .52, 30 + r() * 9, 13, 3);
      for (const [colour, dx, dy, k] of [[dark, 1.5, 2, 1.12], [main, 0, 0, .95], [light, -1.8, -1.6, .42]]) for (const [x, y, mx, my, x2, y2, w] of arms) { g.strokeStyle = colour; g.lineWidth = w * k; g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(mx + dx, my + dy, x2 + dx, y2 + dy); g.stroke(); }
      for (const [x, y, w] of tips) { circle(g, x, y, w * .62, tip); circle(g, x - 1, y - 1, w * .3, '#fffaf0'); } },
    table(g, r, [dark, main, light, tip], tips) {   // wide plates on a stem
      for (const [x, y, w] of [[10, -34, 62], [-16, -66, 74], [20, -96, 46]]) { g.fillStyle = dark; g.beginPath(); g.moveTo(-9 + x * .2, 6); g.quadraticCurveTo(-4, y * .6, x - w * .3, y + 8); g.lineTo(x + w * .3, y + 8); g.quadraticCurveTo(8, y * .5, 11 + x * .2, 6); g.fill(); }
      for (const [x, y, w] of [[10, -34, 62], [-16, -66, 74], [20, -96, 46]]) { oval(g, x, y + 7, w, 10, dark); oval(g, x, y + 1, w, 10, main); oval(g, x - 3, y - 2, w * .9, 7, light); for (let i = 0; i < w * .5; i++) { const a = r() * TAU, q = sqrt(r()); circle(g, x + cos(a) * w * q * .96, y - 1 + sin(a) * 8.5 * q, 1.5 + r() * 1.7, r() < .5 ? tip : main); } for (let i = -5; i < 6; i++) { const q = i / 5.2; circle(g, x + q * w, y + 3 + sqrt(1 - q * q) * 6, 2.6, tip); if (i % 2) tips.push([x + q * w, y + 3, 5]); } } },
    brain(g, r, [dark, main, light, tip], tips, seed) {   // a round one with a maze on it
      const s = path('M-62 6 C-68 -34 -38 -62 2 -62 C42 -62 68 -32 62 6 Z'); dabs(g, s, [dark, main, light, tip], seed, [-64, -62, 64, 6], 70, 12); g.save(); g.clip(s);
      for (const [w, colour, o] of [[5.5, fade(dark, .55), 1.5], [2.6, fade(tip, .8), -1.2]]) { g.strokeStyle = colour; g.lineWidth = w; for (let i = 0; i < 8; i++) { g.beginPath(); for (let k = 0; k <= 22; k++) { const u = k / 22, a = PI + u * PI, q = .18 + i * .125, x = cos(a) * 64 * q + sin(k * 1.3 + i * 2) * 4.5, y = 4 + sin(a) * 66 * q + cos(k * 1.7 + i) * 4; k ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o); } g.stroke(); } }
      g.restore(); for (let i = 0; i < 9; i++) { const a = PI + (i + .5) / 9 * PI; tips.push([cos(a) * (30 + r() * 24), 4 + sin(a) * (30 + r() * 24), 5]); } },
    tubes(g, r, [dark, main, light, tip], tips) { for (const [x, h, w, lean] of [[-36, 62, 12, -9], [34, 74, 13, 10], [-12, 112, 15, -5], [16, 92, 14, 6], [-54, 34, 10, -6], [52, 40, 10, 9], [2, 48, 13, 0]]) { const X = x + lean; g.fillStyle = across(g, x - w, x + w, light, main, dark); g.beginPath(); g.moveTo(x - w * .6, 6); g.bezierCurveTo(x - w, -h * .3, X - w * 1.25, -h * .7, X - w, -h); g.lineTo(X + w, -h); g.bezierCurveTo(X + w * 1.15, -h * .7, x + w * .9, -h * .3, x + w * .6, 6); g.fill(); for (let i = 0; i < h / 9; i++) { const u = r(); oval(g, lerp(x, X, u) + (r() - .6) * w * 1.3, -h * u, 2.2, 3.4, fade(r() < .5 ? tip : dark, .45)); } oval(g, X, -h, w * 1.06, w * .44, tip); oval(g, X + 1, -h + 1, w * .74, w * .27, mix(dark, '#1a0c2c', .5)); tips.push([X, -h, w * .9]); } },
    fan(g, r, [dark, main, light, tip], tips) {   // a lace fan
      const ribs = []; for (let i = -5; i <= 5; i++) { const a = -PI / 2 + i * .2, len = 126 - abs(i) * 7 - r() * 12, bend = i * 5; ribs.push([a, len, bend]); } const at = ([a, len, b], u) => [cos(a) * len * u + sin(u * 3) * b * .4, 2 + sin(a) * len * u];
      for (const [w, colour, o] of [[1.9, dark, 1.2], [1.3, main, 0]]) { g.strokeStyle = colour; g.lineWidth = w; for (let u = .2; u < 1; u += .062) { g.beginPath(); ribs.forEach((q, i) => { const [x, y] = at(q, u + (i % 2 ? .02 : -.02)); i ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o); }); g.stroke(); } }
      for (const [w, colour, o] of [[7, dark, 1.4], [5, main, 0], [1.8, light, -1]]) for (const q of ribs) { g.strokeStyle = colour; for (let k = 0; k < 8; k++) { g.lineWidth = w * (1.05 - k / 9); g.beginPath(); g.moveTo(...at(q, k / 8).map(v => v + o)); g.lineTo(...at(q, (k + 1) / 8).map(v => v + o)); g.stroke(); } }
      for (const q of ribs) { const [x, y] = at(q, 1); circle(g, x, y, 2.6, tip); tips.push([x, y, 4]); tips.push([...at(q, .6), 3]); } },
    leaves(g, r, [dark, main, light, tip], tips) {   // ruffled leaves, like a lettuce
      for (const [x, y, s, a] of [[-34, -8, .95, -.7], [34, -8, .95, .7], [-18, -16, 1.1, -.32], [20, -15, 1.1, .34], [0, -4, 1.05, 0], [-28, 4, .7, -.95], [30, 4, .7, .9]]) turned(g, x, y + 8, a, q => { q.scale(s, s); const edge = (k, lift) => { q.beginPath(); q.moveTo(0, 0); for (let i = 0; i <= 14; i++) { const t = -PI * .92 + i / 14 * PI * .84, l = (58 + (i % 2 ? 6 : -3)) * k; q.lineTo(cos(t) * l * .78, sin(t) * l + lift); } q.closePath(); }; edge(1.05, 2); q.fillStyle = dark; q.fill(); edge(1, 0); q.fillStyle = down(q, -58, 0, light, main, dark); q.fill(); q.strokeStyle = tip; q.lineWidth = 3; q.beginPath(); for (let i = 0; i <= 14; i++) { const t = -PI * .92 + i / 14 * PI * .84, l = 58 + (i % 2 ? 6 : -3); i ? q.lineTo(cos(t) * l * .78, sin(t) * l) : q.moveTo(cos(t) * l * .78, sin(t) * l); } q.stroke(); q.strokeStyle = fade(dark, .35); q.lineWidth = 1.5; for (let i = 1; i < 7; i++) { const t = -PI * .92 + i / 7 * PI * .84; q.beginPath(); q.moveTo(cos(t) * 14, sin(t) * 16); q.lineTo(cos(t) * 36, sin(t) * 46); q.stroke(); } }); for (let i = 0; i < 8; i++) tips.push([(i - 3.5) * 14, -52 + abs(i - 3.5) * 9, 4]); },
    fingers(g, r, [dark, main, light, tip], tips) { const all = []; for (let i = 0; i < 13; i++) { const u = (i - 6) / 6; all.push([u * 50 + r() * 6, 30 + (1 - u * u) * 48 + r() * 16, 8 + r() * 4, u * 15]); } all.sort((a, b) => b[1] - a[1]); for (const [x, h, w, lean] of all) { line(g, dark, w * 2 + 3, [x + 1, 4], [x + 1, -h * .5], [x + lean + 1, -h + 1]); line(g, main, w * 2, [x, 4], [x, -h * .5], [x + lean, -h]); line(g, light, w * .8, [x - w * .35, 0], [x - w * .35, -h * .5], [x + lean - w * .3, -h]); for (let k = 0; k < 7; k++) { const u = r(); circle(g, x + lean * u * u + (r() - .5) * w * 1.5, -h * u, 1.5, tip); } circle(g, x + lean - 1, -h - 1, w * .6, tip); tips.push([x + lean, -h, w * .7]); } },
    bowl(g, r, [dark, main, light, tip], tips) { oval(g, 0, 2, 26, 9, dark); g.fillStyle = across(g, -56, 56, light, main, dark); g.beginPath(); g.moveTo(-13, 6); g.bezierCurveTo(-16, -22, -56, -30, -58, -64); g.lineTo(58, -64); g.bezierCurveTo(56, -28, 16, -22, 13, 6); g.fill(); g.strokeStyle = fade(dark, .4); g.lineWidth = 3; for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(i * 2.6, 0); g.quadraticCurveTo(i * 4, -26, i * 12.5, -60); g.stroke(); } oval(g, 0, -64, 59, 17, tip); oval(g, 0, -62, 51, 13, dark); oval(g, 3, -59, 40, 9, mix(dark, '#1a0c2c', .4)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tips.push([cos(a) * 55, -64 + sin(a) * 15, 4]); } },
    star(g, r, [dark, main, light, tip], tips) { for (const [colour, w, o] of [[dark, 15, 2], [main, 12, 0]]) { g.fillStyle = g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2 + .2, q = i % 2 ? 9 : 25; g.lineTo(cos(a) * q, sin(a) * q * .55 - 9 + o); } g.closePath(); g.stroke(); g.fill(); } for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2 + .2; for (const q of [5, 12, 19, 26]) { circle(g, cos(a) * q, sin(a) * q * .55 - 10, 2.1, tip); } tips.push([cos(a) * 24, sin(a) * 13 - 9, 4]); } },
    urchin(g, r, [dark, main, light, tip], tips) { for (let i = 0; i < 40; i++) { const a = PI + r() * PI, q = 32 + r() * 14; line(g, i % 3 ? dark : main, 2.2, [0, -12], [cos(a) * q, -12 + sin(a) * q]); } circle(g, 0, -12, 17, roundly(g, 0, -12, 17, light, main, dark)); for (let i = 0; i < 7; i++) { circle(g, (r() - .5) * 22, -12 - r() * 12, 1.8, tip); } tips.push([0, -14, 12]); },
    // ---- to find: an old canoe and an old anchor, with coral growing on them
    canoe(g, r, c, tips) { turned(g, 0, -34, -.13, q => { const hull = path('M-178 -30 C-150 4 -110 14 0 14 C110 14 150 2 178 -36 C172 24 130 46 60 48 L-64 48 C-134 46 -170 22 -178 -30 Z'); dabs(q, hull, ['#4a3a44', '#7d6058', '#ae8a6c', '#dcc092'], 4, [-178, -36, 178, 48], 190, 13, .2); q.save(); q.clip(hull); for (const y of [20, 33]) line(q, 'rgba(40,24,40,.45)', 2.5, [-170, y - 24], [0, y + 8], [170, y - 28]); oval(q, 44, 30, 27, 17, 'rgba(24,16,48,.85)', .2); line(q, 'rgba(230,200,150,.6)', 3, [20, 22], [34, 11], [58, 14]); q.restore(); line(q, '#c9a878', 6, [-172, -26], [-20, 22], [172, -30]); for (const x of [-76, 10, 92]) line(q, '#6b4e48', 9, [x, 4], [x + 8, -10], [x + 30, -12]); });
      for (const [x, y, s, n, hue] of [[-118, -46, .5, 'stag', 'orange'], [-52, -38, .5, 'fingers', 'rose'], [126, -54, .55, 'tubes', 'violet'], [70, -40, .42, 'leaves', 'sun'], [-150, -8, .36, 'brain', 'teal']]) { const t2 = []; g.save(); g.translate(x, y); g.scale(s, s); GROWS[n](g, random(5), HUES[hue], t2, 5); g.restore(); for (const [a, b, w] of t2) tips.push([x + a * s, y + b * s, w * s]); } },
    anchor(g, r, c, tips) { turned(g, 0, -8, .32, q => { for (const [w, col, o] of [[19, '#7a4636', 2], [15, '#c98352', 0], [5, '#ffdca4', -3]]) { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); q.moveTo(o, -6); q.lineTo(o, -128); q.moveTo(-38, -106 + o); q.lineTo(38, -106 + o); q.stroke(); q.beginPath(); q.arc(o, -46, 50, .25, PI - .25); q.stroke(); q.beginPath(); q.arc(o, -141, 12, 0, TAU); q.stroke(); } for (const s of [-1, 1]) { q.fillStyle = '#c98352'; q.beginPath(); q.moveTo(s * 60, -62); q.lineTo(s * 34, -36); q.lineTo(s * 62, -24); q.fill(); } }); for (const [x, y, s, n, hue] of [[-30, 4, .42, 'fingers', 'orange'], [34, 4, .5, 'brain', 'rose'], [26, -92, .3, 'stag', 'cream']]) { const t2 = []; g.save(); g.translate(x, y); g.scale(s, s); GROWS[n](g, random(5), HUES[hue], t2, 5); g.restore(); for (const [a, b, w] of t2) tips.push([x + a * s, y + b * s, w * s]); } },
    // ---- these sway
    anemone(g, r, [dark, main, light, tip], tips) { for (let row = 0; row < 3; row++) for (let i = 0; i < 11; i++) { const u = (i - 5) / 5, h = 62 + row * -11 + r() * 15 - abs(u) * 14, x = u * 30, X = u * (56 - row * 6) + (r() - .5) * 8; line(g, row === 1 ? light : row ? main : dark, 7.5, [x, -12], [x + u * 4, -h * .6], [X, -h]); circle(g, X, -h, 5.2, tip); if (row === 1) tips.push([X, -h, 6]); } const s = path('M-38 6 C-46 -26 46 -26 38 6 Z'); g.fillStyle = down(g, -22, 6, main, dark); g.fill(s); for (let i = -3; i < 4; i++) line(g, fade(light, .5), 2, [i * 9, -14], [i * 10, 4]); },
    soft(g, r, [dark, main, light, tip], tips) { const puff = (x, y, s) => { circle(g, x + 1, y + 1.5, s, dark); circle(g, x, y, s, main); for (let i = 0; i < 9; i++) { const a = r() * TAU, q = s * (.4 + r() * .6); circle(g, x + cos(a) * q, y + sin(a) * q, s * .26, r() < .5 ? light : tip); } tips.push([x, y, s * .7]); }; for (const [x, h, lean] of [[-14, 62, -26], [12, 78, 18], [0, 104, -4]]) { line(g, dark, 13, [x * .5, 5], [x * .7, -h * .5], [x + lean, -h + 10]); line(g, light, 7, [x * .5 - 1, 5], [x * .7 - 1, -h * .5], [x + lean - 1, -h + 10]); for (const [a, b, s] of [[-17, 18, 9], [16, 14, 10], [-9, 2, 11], [9, -3, 11], [0, -12, 9], [-19, 34, 7], [18, 32, 7]]) puff(x + lean + a, -h + 10 + b, s); } },
    grass(g, r, [dark, main, light]) { for (let i = 0; i < 17; i++) { const x = (i - 8) * 6 + r() * 4, h = 46 + r() * 66 - abs(i - 8) * 3, lean = (i - 8) * 3 + r() * 16 - 8, w = 3.4 + r() * 2.2; g.fillStyle = down(g, 0, -h, dark, i % 3 ? main : light); g.beginPath(); g.moveTo(x - w, 5); g.quadraticCurveTo(x - w * .6, -h * .6, x + lean, -h); g.quadraticCurveTo(x + w + lean * .2, -h * .5, x + w, 5); g.fill(); } },
    whip(g, r, [dark, main, light, tip], tips) { for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, h = 96 + r() * 62 - abs(u) * 20, X = u * 50 + r() * 10; line(g, dark, 5, [u * 10, 4], [u * 16, -h * .6], [X, -h]); line(g, main, 3, [u * 10 - .6, 4], [u * 16 - .6, -h * .6], [X - .6, -h]); for (let k = 3; k < 11; k++) { const t = k / 11, x = 2 * t * (1 - t) * u * 16 + t * t * X + (1 - t) ** 2 * u * 10, y = -(2 * t * (1 - t) * h * .6 + t * t * h); circle(g, x + (k % 2 ? 4 : -4), y, 2.5, light); if (k % 3 === 0) tips.push([x + (k % 2 ? 4 : -4), y, 4]); } circle(g, X, -h, 5.5, tip); tips.push([X, -h, 8]); } },
    lamps(g, r, [dark, main, light, tip], tips) { for (const [x, h, lean, s] of [[-24, 78, -20, .9], [22, 96, 22, 1], [0, 138, -2, 1.15]]) { const X = x + lean; line(g, dark, 7, [x * .4, 5], [x, -h * .6], [X, -h]); line(g, main, 3, [x * .4 - 1, 5], [x - 1, -h * .6], [X - 1, -h]); for (let i = 0; i < 8; i++) turned(g, X, -h, -PI / 2 + (i - 3.5) * .42, q => { oval(q, 15 * s, 0, 14 * s, 5.4 * s, i % 2 ? main : light); oval(q, 18 * s, -1, 8 * s, 2.2 * s, tip); }); circle(g, X, -h - 2, 8 * s, '#fffbe2'); tips.push([X, -h - 4, 20 * s]); } },
    crystal(g, r, [dark, main, light, tip], tips) { for (const [x, h, w, a] of [[-30, 54, 12, -.45], [30, 62, 13, .4], [-12, 86, 15, -.14], [14, 106, 16, .12], [0, 48, 14, 0]]) turned(g, x, 6, a, q => { q.fillStyle = dark; q.beginPath(); q.moveTo(-w, 0); q.lineTo(-w, -h * .74); q.lineTo(0, -h); q.lineTo(w, -h * .74); q.lineTo(w, 0); q.fill(); q.fillStyle = main; q.beginPath(); q.moveTo(-w, 0); q.lineTo(-w, -h * .74); q.lineTo(0, -h); q.lineTo(w * .3, -h * .68); q.lineTo(w * .3, 0); q.fill(); q.fillStyle = light; q.beginPath(); q.moveTo(-w, -h * .74); q.lineTo(0, -h); q.lineTo(w * .3, -h * .68); q.lineTo(-w * .45, -h * .64); q.fill(); line(q, tip, 1.8, [-w * .45, -4], [-w * .45, -h * .64], [0, -h]); tips.push([x + sin(a) * h * .75, 6 - cos(a) * h * .75, 12]); }); },
  };
  const SIZES = { stag: [200, 150], table: [170, 125], brain: [140, 78], tubes: [150, 138], fan: [250, 142], leaves: [160, 90], fingers: [160, 112], bowl: [130, 96], star: [80, 50], urchin: [100, 72], anemone: [150, 92], soft: [150, 134], grass: [150, 126], whip: [170, 178], lamps: [140, 184], crystal: [140, 124], canoe: [390, 130], anchor: [190, 180] };
  const SWAYS = { anemone: 9, soft: 10, grass: 16, whip: 15, lamps: 9, fan: 4 };
  const HUES = {   // [dark, main, light, lightest]
    rose: ['#a53a68', '#ec6d92', '#ffa5b4', '#ffe0dc'], orange: ['#b34a2b', '#f58748', '#ffbd74', '#fff0c0'], sun: ['#b87a1e', '#f4b93c', '#ffe07a', '#fff8cf'], violet: ['#5b3a97', '#9468d2', '#c8a0f2', '#f2e2ff'], teal: ['#146c77', '#2fb3ae', '#7ce6cf', '#e0fff2'], lime: ['#4d7a25', '#8fbf3f', '#cbe878', '#f8ffd0'],
    red: ['#8e2338', '#d8444e', '#ff8a7a', '#ffe0c8'], blue: ['#2b4a9c', '#4f82dd', '#93c0ff', '#e4f3ff'], cream: ['#a5805e', '#e2c398', '#fbe9c6', '#ffffff'], magenta: ['#7d2078', '#c947ae', '#f48fd6', '#ffe0f8'], ink: ['#2b2560', '#4d459a', '#8378d4', '#d5ceff'], ice: ['#2c6f9c', '#57b7d8', '#a9ecf4', '#f2ffff'] };
  // what grows in each layer: [what, colour, how many of them]. The first list is painted into the rock, the second sways
  const GARDENS = {
    garden: [['stag orange', 'stag cream', 'table teal', 'table sun', 'brain sun', 'brain rose', 'fingers rose', 'leaves orange', 'tubes violet', 'star red', 'bowl magenta', 'fingers sun'], ['anemone rose', 'anemone lime', 'fan magenta', 'soft orange', 'grass lime']],
    kelp: [['brain lime', 'leaves sun', 'fingers orange', 'star orange', 'bowl cream', 'urchin violet', 'tubes sun'], ['grass lime', 'grass teal', 'anemone sun', 'soft rose', 'grass lime']],
    wall: [['tubes red', 'table violet', 'leaves rose', 'brain teal', 'fingers magenta', 'bowl orange', 'stag violet', 'star sun'], ['fan red', 'fan orange', 'soft magenta', 'soft sun', 'whip red', 'anemone teal']],
    blue: [['table blue', 'tubes ice', 'stag blue', 'brain violet', 'fingers teal', 'bowl violet', 'leaves blue'], ['fan violet', 'soft rose', 'whip orange', 'anemone blue', 'fan rose']],
    deep: [['tubes ink', 'brain ink', 'stag ice', 'fingers violet', 'table ink', 'star rose', 'urchin ice'], ['whip ice', 'lamps ice', 'anemone violet', 'soft ice', 'lamps rose']],
    grotto: [['crystal ice', 'crystal violet', 'crystal magenta', 'stag ice', 'fingers magenta', 'tubes teal'], ['lamps sun', 'lamps ice', 'lamps rose', 'anemone teal', 'whip magenta', 'soft violet']],
  };
  const GLOWS = { rose: '#ff8fc0', orange: '#ffb070', sun: '#ffe27a', violet: '#b78cff', teal: '#5affd8', lime: '#b9ff7a', red: '#ff7f90', blue: '#6fb0ff', cream: '#ffe9c0', magenta: '#ff7be6', ink: '#8f84ff', ice: '#7df2ff' };
  const made = new Map();
  function growth(name) {   // { p the picture, lit: the lights it has at night }
    let m = made.get(name); if (m) return m; const [what, colour] = name.split(' '), [w, h] = SIZES[what], seed = name.length * 31 + name.charCodeAt(0) * 7, tips = [];
    const p = pic(w, h, g => GROWS[what](g, random(seed), HUES[colour], tips, seed), w / 2, h - 10, 1.02);
    const lit = tips.length ? pic(w + 60, h + 50, g => { g.globalCompositeOperation = 'lighter'; for (const [x, y, s] of tips) { haze(g, x, y, s * 3.4 + 7, GLOWS[colour], .55); haze(g, x, y, s * .8 + 1.5, '#ffffff', .55); } }, w / 2 + 30, h + 20, .42) : null;
    made.set(name, m = { p, lit, sway: SWAYS[what] || 0, what }); return m;
  }
  // one plant of kelp, h tall: a stalk with floats, and long curling blades each side
  const kelpPic = (h, seed) => { const r = random(seed); return pic(190, h, g => {
    const at = u => [16 * sin(u * 4.6 + seed) * (.25 + u), -u * (h - 84)]; g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) for (let u = .05 + pass * .03; u < 1; u += .078) { const [x, y] = at(u), side = (round(u / .078) + pass) % 2 ? 1 : -1, len = (66 + r() * 26) * (1 - u * .32), lift = 22 + r() * 34, w = 12 + r() * 4, tx = x + side * len, ty = y - lift;
      g.fillStyle = across(g, x, tx, pass ? '#7c7a24' : '#4f5f22', pass ? '#b79a33' : '#77792a', pass ? '#ecc75a' : '#a8953a'); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + side * len * .3, y - w * 1.5 - lift * .1, x + side * len * .7, ty - w * .9, tx, ty); g.bezierCurveTo(x + side * len * .75, ty + w * 1.3, x + side * len * .3, y + w * .9, x, y); g.fill(); if (pass) { line(g, 'rgba(255,240,170,.5)', 1.6, [x + side * 6, y - 2], [x + side * len * .5, y - lift * .45 - 3], [tx - side * 8, ty + 1]); circle(g, x + side * 7, y - 2, 5.4, roundly(g, x + side * 7, y - 2, 5.4, '#fff3b8', '#cda53c', '#7e6a22')); } }
    for (const [w, colour, o] of [[7, '#4a5620', 1], [4, '#a08a30', -.6]]) { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); for (let u = 0; u <= 1; u += .04) { const [x, y] = at(u); u ? g.lineTo(x + o, y) : g.moveTo(x + o, 6); } g.stroke(); }
    for (let i = 0; i < 7; i++) line(g, '#5a5424', 5, [0, 0], [(i - 3) * 7, 2], [(i - 3) * 10, 9]);
  }, 95, h - 12, .85); };

  /* ---------- what he finds ---------- each about 50 across, drawn round its middle */
  const pearlOf = { white: ['#ffffff', '#f4ecf4', '#b9a9cf'], pink: ['#fff4f4', '#ffb9cc', '#d4719c'], gold: ['#fffbe0', '#ffd670', '#cf8a2c'], black: ['#c9c2ee', '#5b5590', '#1f1b45'] };
  const pearl = (g, c, r = 15) => { const [a, b, d] = pearlOf[c]; circle(g, 0, 0, r, roundly(g, 0, 0, r * 1.05, a, b, d)); g.globalAlpha = .55; oval(g, r * .3, r * .4, r * .5, r * .28, c === 'black' ? '#6fe0c8' : '#ffe3f4', -.6); g.globalAlpha = 1; oval(g, -r * .36, -r * .42, r * .26, r * .17, '#fff', -.6); };
  const glass = (g, [dark, main, light], d) => { const p = path(d); g.globalAlpha = .92; g.fillStyle = down(g, -20, 20, light, main, dark); g.fill(p); g.globalAlpha = 1; g.save(); g.clip(p); oval(g, -6, -9, 15, 6, 'rgba(255,255,255,.5)', -.4); oval(g, 9, 12, 12, 5, 'rgba(255,255,255,.22)', -.4); g.restore(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke(p); };
  const FINDS = {
    ribbon(g) { for (const [x, l, c, k] of [[-9, 21, '#6d6a1f', 1], [9, 20, '#7f7524', -1], [0, 24, '#c19a34', 1]]) { g.fillStyle = down(g, -l, 20, mix(c, '#fff0a0', .35), c, mix(c, '#2a3010', .3)); g.beginPath(); g.moveTo(x * .3 - 3, 20); g.bezierCurveTo(x - 12 * k, 6, x + 6 * k - 9, -8, x - 5, -l); g.quadraticCurveTo(x + 4, -l - 3, x + 8, -l + 4); g.bezierCurveTo(x + 10 * k + 7, -4, x - 4 * k + 9, 8, x * .3 + 3, 20); g.fill(); line(g, 'rgba(255,245,180,.55)', 1.5, [x * .4, 15], [x + 2 * k, 0], [x + 1, -l + 6]); } line(g, '#e8d9b0', 4.5, [-8, 13], [0, 16], [8, 13]); },
    grapes(g) { const r = random(4); line(g, '#3f7a34', 3, [0, 22], [-2, 0], [2, -20]); line(g, '#3f7a34', 2.5, [0, 12], [-9, 4], [-15, -6]); line(g, '#3f7a34', 2.5, [0, 8], [10, 0], [15, -10]); for (const [x, y] of [[2, -20], [-4, -15], [6, -13], [-3, -7], [5, -5], [-15, -8], [-19, -1], [-10, -2], [15, -12], [19, -4], [10, -3], [-5, 2], [5, 3], [-11, 7], [12, 6], [-3, 10], [5, 12], [0, 18]]) { const s = 5 + r() * 1.3; circle(g, x, y, s, roundly(g, x, y, s, '#f2ffc0', '#9bd84a', '#3f8f3a')); circle(g, x - 1.8, y - 2, 1.3, '#fff'); } },
    fan(g) { const s = path('M0 21 C-7 21 -12 17 -10 14 C-28 6 -27 -12 -17 -18 C-10 -23 -5 -21 0 -23 C5 -21 10 -23 17 -18 C27 -12 28 6 10 14 C12 17 7 21 0 21 Z'); g.fillStyle = down(g, -24, 20, '#ffe3d2', '#ff9f95', '#dd5f7c'); g.fill(s); g.save(); g.clip(s); for (let i = -4; i < 5; i++) { line(g, i % 2 ? 'rgba(190,50,90,.45)' : 'rgba(255,255,255,.6)', 2.2, [0, 17], [i * 5, -2], [i * 6.4, -24]); } for (const q of [14, 24, 33]) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 18, q, PI * 1.1, PI * 1.9); g.stroke(); } g.restore(); },
    spiral(g) { turned(g, 0, 2, -.5, q => { q.fillStyle = down(q, -14, 14, '#fff5dc', '#f0b673', '#b8683c'); q.beginPath(); q.moveTo(-25, 1); q.quadraticCurveTo(-8, -17, 11, -15); q.quadraticCurveTo(25, -10, 24, 2); q.quadraticCurveTo(21, 16, 5, 15); q.quadraticCurveTo(-10, 13, -25, 1); q.fill(); for (const [x, h] of [[-15, 6], [-7, 10], [2, 14], [12, 15]]) { line(q, '#a85a34', 2.4, [x + 2, -h], [x - 4, 0], [x + 1, h * .86]); line(q, 'rgba(255,255,255,.7)', 1.8, [x + 5, -h], [x - 1, 0], [x + 4, h * .8]); } oval(q, 15, 4, 8, 10, '#ffd9cb', .5); oval(q, 16, 5, 5, 7.5, '#d98273', .5); }); },
    cowrie(g, gold) { oval(g, 0, 2, 24, 17, gold ? roundly(g, 0, 2, 24, '#fffbd6', '#ffc944', '#c9781e') : roundly(g, 0, 2, 24, '#fff2dc', '#c98a5a', '#7a4630')); const r = random(3); if (!gold) for (let i = 0; i < 17; i++) { const a = r() * TAU, q = sqrt(r()); oval(g, cos(a) * 19 * q, 1 + sin(a) * 12 * q, 2.6, 2, i % 2 ? '#fff4dc' : '#5c3226'); } else for (let i = 0; i < 6; i++) line(g, 'rgba(255,255,255,.55)', 1.6, [-14 + i * 5, -8], [-12 + i * 5, 0], [-14 + i * 5, 9]); oval(g, -8, -6, 7, 3.4, 'rgba(255,255,255,.75)', -.4); },
    coconut(g) { circle(g, 0, 1, 22, roundly(g, 0, 1, 23, '#b98752', '#7c4c2c', '#3f2418')); const r = random(8); for (let i = 0; i < 34; i++) { const a = r() * TAU, q = 20 * sqrt(r()); line(g, i % 2 ? 'rgba(225,180,120,.5)' : 'rgba(50,25,15,.4)', 1.4, [cos(a) * q - 4, 1 + sin(a) * q], [cos(a) * q, 1 + sin(a) * q - 2], [cos(a) * q + 4, 1 + sin(a) * q + 1]); } for (const [x, y] of [[4, -7], [12, -5], [8, 2]]) circle(g, x, y, 2.7, '#2a1510'); },
    glassG: g => glass(g, ['#1f8a63', '#55d3a0', '#c8ffe2'], 'M-20 6 C-24 -8 -8 -20 6 -17 C20 -14 25 2 17 12 C8 21 -14 20 -20 6 Z'), glassB: g => glass(g, ['#2456b8', '#5c9cf2', '#d2e9ff'], 'M-22 -4 C-16 -18 8 -18 18 -12 C26 -4 18 14 6 17 C-10 19 -26 10 -22 -4 Z'), glassA: g => glass(g, ['#b5601a', '#f5a741', '#fff0bd'], 'M-16 14 C-26 4 -18 -14 -4 -19 C12 -20 24 -6 20 6 C14 18 -4 22 -16 14 Z'),
    float(g) { circle(g, 0, 0, 22, roundly(g, 0, 0, 23, '#e6fff4', '#5fd0b8', '#1d7f86')); g.strokeStyle = '#d9b67c'; g.lineWidth = 2.4; for (const k of [-1, 0, 1]) { g.beginPath(); g.ellipse(0, 0, abs(k) * 9 + 2, 22, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(0, k * 9, sqrt(1 - k * k * .17) * 22, 5, 0, 0, PI); g.stroke(); } circle(g, 0, -22, 4, '#d9b67c'); oval(g, -8, -9, 6, 3.6, 'rgba(255,255,255,.85)', -.6); },
    bottle(g) { turned(g, 0, 0, .6, q => { glass(q, ['#2b7f5a', '#63c594', '#d0ffe0'], 'M-10 24 C-13 24 -13 20 -13 16 L-13 -2 C-13 -10 -5 -11 -5 -18 L-5 -24 L5 -24 L5 -18 C5 -11 13 -10 13 -2 L13 16 C13 20 13 24 10 24 Z'); q.fillStyle = '#c99560'; q.fillRect(-4.5, -30, 9, 8); q.fillStyle = '#fdf3d6'; q.fillRect(-6, 0, 12, 17); line(q, '#d9646a', 2, [-3, 5], [0, 8], [4, 12]); }); },
    rainbow(g) { const s = path('M-23 6 C-26 -12 -6 -23 10 -18 C26 -12 27 8 14 16 C0 23 -20 20 -23 6 Z'); g.fillStyle = across(g, -24, 24, '#ff9fc6', '#ffd98a', '#8ff0c4', '#86c8ff', '#c8a0ff'); g.fill(s); g.save(); g.clip(s); for (let i = 0; i < 6; i++) { g.strokeStyle = ['rgba(255,255,255,.55)', 'rgba(120,90,200,.25)'][i % 2]; g.lineWidth = 3; g.beginPath(); g.ellipse(8, 3, 7 + i * 6, 5 + i * 5, -.3, 0, TAU); g.stroke(); } g.restore(); g.strokeStyle = '#8a6a5c'; g.lineWidth = 3; g.stroke(s); for (let i = 0; i < 5; i++) circle(g, -14 + i * 6, -11 - sin(i) * 2, 1.9, '#6b4f60'); },
    golden: g => FINDS.cowrie(g, true),
    bell(g) { g.fillStyle = across(g, -20, 20, '#fff0b0', '#e3a33c', '#9a5f22'); g.beginPath(); g.moveTo(-21, 14); g.quadraticCurveTo(-13, 6, -12, -6); g.quadraticCurveTo(-10, -18, 0, -18); g.quadraticCurveTo(10, -18, 12, -6); g.quadraticCurveTo(13, 6, 21, 14); g.fill(); oval(g, 0, 14, 21, 5, '#b9762a'); circle(g, 0, 18, 5, '#7e4c20'); g.strokeStyle = '#c58832'; g.lineWidth = 3.5; g.beginPath(); g.arc(0, -21, 4.5, 0, TAU); g.stroke(); oval(g, -13, 8, 4, 6, 'rgba(90,190,160,.6)', .5); line(g, 'rgba(255,255,255,.75)', 3, [-7, -11], [-8, -3], [-11, 5]); },
  };
  PEARLS.forEach(c => { FINDS['pearl ' + c] = g => pearl(g, c); }); FINDS.pearl = FINDS['pearl white'];

  /* ---------- people ----------   seated or standing, about 130 tall, on (0, 0), looking right (turn the picture round for left) */
  const SKIN = { a: ['#7c4a30', '#a86b45', '#cf9468'], b: ['#8a5436', '#b97a50', '#dca578'], c: ['#6d3f2a', '#96593a', '#be8158'] };
  const eye = (g, x, y, s, mood) => { if (mood === 'shut') line(g, '#35202a', 2.2 * s, [x - 4 * s, y], [x, y + 3.5 * s], [x + 4 * s, y]); else { oval(g, x, y, 3.3 * s, 4.4 * s, '#35202a'); circle(g, x + 1.1 * s, y - 1.5 * s, 1.35 * s, '#fff'); } };
  function face(g, x, y, r, skin, mood) {
    const [dark, main, light] = SKIN[skin]; circle(g, x, y, r, roundly(g, x + 2, y, r * 1.1, light, main, main, dark)); oval(g, x - r * .62, y + r * .1, r * .2, r * .26, dark);
    eye(g, x + r * .2, y - r * .06, r / 20, mood); eye(g, x + r * .68, y - r * .06, r / 20, mood); line(g, '#3c2420', 1.8, [x + r * .06, y - r * .36], [x + r * .2, y - r * .44], [x + r * .36, y - r * .38]); line(g, '#3c2420', 1.8, [x + r * .58, y - r * .38], [x + r * .7, y - r * .44], [x + r * .82, y - r * .36]);
    line(g, dark, 2, [x + r * .5, y + r * .02], [x + r * .62, y + r * .22], [x + r * .46, y + r * .25]); oval(g, x + r * .06, y + r * .34, r * .18, r * .12, 'rgba(232,96,84,.35)'); oval(g, x + r * .8, y + r * .32, r * .12, r * .11, 'rgba(232,96,84,.35)');
    g.fillStyle = '#7a2b32'; g.beginPath(); g.moveTo(x + r * .2, y + r * .44); g.quadraticCurveTo(x + r * .46, y + r * .52, x + r * .72, y + r * .42); g.quadraticCurveTo(x + r * .48, y + r * .9, x + r * .2, y + r * .44); g.fill(); g.fillStyle = '#fff6ee'; g.beginPath(); g.moveTo(x + r * .24, y + r * .46); g.quadraticCurveTo(x + r * .46, y + r * .53, x + r * .68, y + r * .44); g.quadraticCurveTo(x + r * .47, y + r * .64, x + r * .24, y + r * .46); g.fill();
  }
  const HAIRS = {
    bun(g, x, y, r, c) { circle(g, x - r * .98, y - r * .62, r * .42, c); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 1.07, PI * .78, PI * 1.9); g.quadraticCurveTo(x + r * .1, y - r * .75, x - r * .5, y - r * .1); g.fill(); },
    curls(g, x, y, r, c) { for (let i = 0; i < 9; i++) { const a = PI * .72 + i * .155 * PI; circle(g, x + cos(a) * r * .98, y + sin(a) * r * .98, r * .33, c); } for (let i = 0; i < 6; i++) { const a = PI * .95 + i * .17 * PI; circle(g, x + cos(a) * r * .74, y + sin(a) * r * .8, r * .27, c); } },
    long(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x + r * .8, y - r * .62); g.quadraticCurveTo(x, y - r * 1.5, x - r, y - r * .5); g.quadraticCurveTo(x - r * 1.5, y + r, x - r * 1.05, y + r * 2); g.quadraticCurveTo(x - r * .5, y + r * 1.9, x - r * .4, y + r * .7); g.quadraticCurveTo(x - r * .5, y - r * .3, x + r * .8, y - r * .62); g.fill(); },
    short(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 1.06, PI * .88, PI * 1.88); g.quadraticCurveTo(x + r * .2, y - r * .58, x - r * .55, y - r * .3); g.fill(); },
  };
  // leaves scattered over cloth
  const leafy = (g, shape, colour, seed, [x0, y0, x1, y1]) => { const r = random(seed); g.save(); g.clip(shape); for (let i = 0; i < 16; i++) turned(g, lerp(x0, x1, r()), lerp(y0, y1, r()), r() * 6, q => { for (const a of [-.7, 0, .7]) { q.save(); q.rotate(a); oval(q, 6, 0, 6, 2.2, colour); q.restore(); } }); g.restore(); };
  function seated(g, { skin = 'a', hair = 'short', hairColour = '#2a1c1e', top = ['#c2405a', '#ff8d86'], leaf, trousers = '#3b5f86', s = 1, mood, hat, holding }) {
    const [dark, main, light] = SKIN[skin]; g.save(); g.scale(s, s);
    if (hair === 'long') HAIRS.long(g, 4, -92, 23, hairColour);
    for (const [x, a, c] of [[-4, 1, dark], [4, -1, main]]) { g.strokeStyle = trousers; g.lineWidth = 21; g.beginPath(); g.moveTo(-14, -12); g.quadraticCurveTo(24 + x, -25, 30 + x, -9); g.stroke(); g.strokeStyle = c; g.lineWidth = 11; g.beginPath(); g.moveTo(32 + x, -9); g.lineTo(13 + x, -5); g.stroke(); oval(g, 8 + x, -5, 9, 5.5, c); }
    const body = path('M-28 -2 C-34 -40 -27 -66 -6 -72 C16 -72 26 -56 24 -30 L20 -4 Z'); g.fillStyle = across(g, -30, 26, top[1], top[0], mix(top[0], '#1f1030', .25)); g.fill(body); if (leaf) leafy(g, body, leaf, 5, [-30, -70, 24, -4]);
    oval(g, 2, -73, 9, 8, dark); face(g, 4, -92, 22, skin, mood); if (hair !== 'long') HAIRS[hair](g, 4, -92, 22, hairColour); else { g.fillStyle = hairColour; g.beginPath(); g.arc(4, -92, 23, PI * .95, PI * 1.84); g.quadraticCurveTo(0, -104, -16, -88); g.fill(); }
    if (hat) { oval(g, 2, -106, 40, 9, '#c89a52'); oval(g, 2, -108, 40, 8, '#eccb82'); g.fillStyle = across(g, -18, 24, '#fbe3a8', '#e2b866', '#b98740'); g.beginPath(); g.moveTo(-18, -109); g.bezierCurveTo(-16, -134, 20, -134, 23, -109); g.quadraticCurveTo(3, -103, -18, -109); g.fill(); line(g, '#d1554f', 5, [-18, -111], [3, -105], [23, -111]); for (let i = -3; i < 4; i++) line(g, 'rgba(150,100,40,.35)', 1.2, [2 + i * 11, -101], [2 + i * 6, -113]); }
    if (holding !== 'none') { line(g, top[0], 15, [-15, -58], [-20, -38], [-4, -31]); line(g, main, 10, [-8, -33], [6, -30], [18, -36]); circle(g, 19, -37, 6.5, light); if (holding) { g.fillStyle = '#8a5a34'; g.beginPath(); g.arc(25, -42, 14, 0, PI); g.fill(); oval(g, 25, -42, 14, 4.5, '#e9d3a0'); for (let i = 0; i < 3; i++) circle(g, 18 + i * 7, -44, 3.6, ['#8fbf3f', '#ff9f95', '#f4d27a'][i]); } }
    g.restore();
  }

  /* ---------- the diver ---------- in parts, so he can kick, reach and turn. He swims to the right; his chest is (0, 0) */
  const SUIT = ['#12304f', '#1e5f86', '#4fa6bd'], CORAL = ['#c2432f', '#ff7d4f', '#ffc07a'];
  function diverPics() {
    const A = {};
    A.leg = pic(64, 34, g => { g.fillStyle = down(g, -11, 11, SUIT[2], SUIT[1], SUIT[0]); g.beginPath(); g.moveTo(6, -11); g.quadraticCurveTo(-18, -13, -46, -6); g.quadraticCurveTo(-52, 0, -46, 6); g.quadraticCurveTo(-20, 11, 6, 10); g.quadraticCurveTo(13, 0, 6, -11); g.fill(); line(g, CORAL[1], 3.4, [-2, -4], [-22, -5], [-42, -1]); }, 52, 17, 2);
    A.fin = pic(66, 44, g => { const s = across(g, -56, 4, '#ffe29a', CORAL[1], CORAL[0]); g.fillStyle = s; g.beginPath(); g.moveTo(5, -7); g.quadraticCurveTo(-14, -9, -56, -18); g.quadraticCurveTo(-49, -8, -54, -1); g.quadraticCurveTo(-49, 7, -56, 15); g.quadraticCurveTo(-16, 10, 5, 7); g.fill(); for (const y of [-11, -1, 8]) line(g, 'rgba(255,255,255,.55)', 2, [-10, y * .35], [-46, y]); oval(g, 2, 0, 9, 7.5, SUIT[0]); }, 58, 22, 2);
    A.arm = pic(66, 30, g => { line(g, SUIT[0], 16, [0, 1], [18, 6], [30, 2]); line(g, SUIT[1], 13.5, [0, 0], [18, 5], [30, 1]); line(g, SUIT[2], 4, [0, -4], [17, 1], [28, -3]); line(g, CORAL[1], 15, [31, 1], [33, 0]); line(g, SKIN.a[1], 10, [37, 0], [45, -1]); circle(g, 48, -1, 7.5, SKIN.a[2]); line(g, SKIN.a[2], 4.5, [48, -4], [54, -7]); line(g, SKIN.a[1], 4.5, [50, 0], [57, 0]); }, 8, 15, 2);
    A.body = pic(112, 82, g => {
      // tank, then him
      turned(g, -10, -21, .07, q => { q.fillStyle = down(q, -13, 13, '#fff1ae', '#ffc53d', '#d4822a'); q.beginPath(); q.roundRect(-31, -12, 56, 24, 12); q.fill(); q.fillStyle = '#2b9aa0'; q.fillRect(-18, -12, 9, 24); q.fillStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.roundRect(-26, -8, 46, 4.5, 2); q.fill(); q.fillStyle = '#7f8ea0'; q.fillRect(24, -5, 9, 10); circle(q, 35, 0, 5, '#55657a'); });
      g.fillStyle = down(g, -17, 19, SUIT[2], SUIT[1], SUIT[0]); g.beginPath(); g.moveTo(34, -9); g.bezierCurveTo(22, -19, -12, -18, -38, -11); g.bezierCurveTo(-46, -2, -45, 8, -38, 13); g.bezierCurveTo(-14, 21, 16, 22, 30, 12); g.bezierCurveTo(38, 4, 38, -4, 34, -9); g.fill();
      line(g, CORAL[1], 5, [-41, 2], [-8, 7], [32, 3]); line(g, '#ffe3b0', 1.6, [-41, -1], [-8, 3], [32, 0]); line(g, '#1b2840', 5, [12, -16], [16, 0], [9, 18]); line(g, '#1b2840', 6, [-30, -14], [-27, 0], [-31, 16]); g.fillStyle = '#f0d9a0'; g.fillRect(-32, 4, 8, 8);
    }, 60, 46, 2);
    const head = mood => pic(96, 84, g => {
      const surfaced = mood === 'gasp', x = 20, y = -6, r = 22, [dark, main, light] = SKIN.a;
      oval(g, 4, 4, 11, 9, dark, .4);
      for (let i = 0; i < 9; i++) { const a = PI * .62 + i * .13 * PI; circle(g, x + cos(a) * 21, y + sin(a) * 20, 8, '#241618'); } for (let i = 0; i < 6; i++) { const a = PI * .7 + i * .14 * PI; circle(g, x - 2 + cos(a) * 20, y - 1 + sin(a) * 19, 3, '#4a2f2c'); }
      circle(g, x, y, r, roundly(g, x + 4, y, r * 1.15, light, main, main, dark)); oval(g, x - 12, y + 5, 5, 6.5, dark); oval(g, x - 12, y + 5, 3, 4, main);
      // helmet
      g.fillStyle = roundly(g, x - 2, y - 14, 32, '#fff6dc', '#ffb357', '#d8642f'); g.beginPath(); g.moveTo(x - 24, y - 2); g.bezierCurveTo(x - 27, y - 33, x + 18, y - 38, x + 23, y - 9); g.quadraticCurveTo(x, y - 17, x - 24, y - 2); g.fill(); line(g, '#fff3d6', 3.4, [x - 23, y - 4], [x, y - 18], [x + 22, y - 11]); line(g, 'rgba(255,255,255,.7)', 4, [x - 15, y - 20], [x - 6, y - 28], [x + 5, y - 28]);
      turned(g, x + 15, y - 24, -.12, q => { q.fillStyle = '#31445c'; q.beginPath(); q.roundRect(-8, -7, 17, 14, 4); q.fill(); oval(q, 10, 0, 4, 7.5, '#fffbe0'); oval(q, 11, 0, 2, 5, '#fff'); });
      // mask
      line(g, '#1b2840', 5, [x - 20, y - 1], [x - 6, y - 4], [x + 2, y - 3]); g.fillStyle = '#1b2840'; g.beginPath(); g.roundRect(x - 4, y - 13, 30, 23, 9); g.fill(); g.fillStyle = down(g, y - 11, y + 8, '#effeff', '#bdf0f2', '#8ad6e4'); g.beginPath(); g.roundRect(x - 1, y - 10, 24, 17, 6.5); g.fill();
      oval(g, x + 11, y, 11, 8, fade('#cf9468', .5)); if (mood === 'shut' || mood === 'gasp') { eye(g, x + 6, y - 1, 1.15, 'shut'); eye(g, x + 17, y - 1, 1.15, 'shut'); } else if (mood === 'ouch') for (const [a, k] of [[x + 6, 1], [x + 17, -1]]) { line(g, '#35202a', 2.6, [a - 3.5 * k, y - 5], [a + 2.5 * k, y - 1]); line(g, '#35202a', 2.6, [a + 2.5 * k, y - 1], [a - 3.5 * k, y + 3]); } else { const dy = mood === 'up' ? -2.5 : 0; for (const a of [x + 6, x + 17]) { oval(g, a, y - 1, 4.9, 6, '#fff'); oval(g, a + 1, y - 1 + dy, 3.3, 4.3, '#3a2026'); circle(g, a + 2, y - 3 + dy, 1.5, '#fff'); } }
      line(g, 'rgba(255,255,255,.8)', 2.2, [x + 1, y + 2], [x + 5, y - 8]);
      if (surfaced) { oval(g, x + 13, y + 15, 7.5, 6.5, '#7a2b32'); oval(g, x + 13, y + 18.5, 4.5, 2.6, '#ff9a90'); line(g, '#fff6ee', 2.4, [x + 8, y + 11], [x + 13, y + 10], [x + 18, y + 11]); }
      else { line(g, '#26364e', 5.5, [x + 14, y + 15], [x + 2, y + 31], [x - 18, y + 9]); g.fillStyle = '#33475f'; g.beginPath(); g.roundRect(x + 7, y + 9, 16, 12, 5); g.fill(); circle(g, x + 18, y + 15, 6, '#5c7693'); circle(g, x + 18, y + 15, 2.6, CORAL[1]); oval(g, x + 2, y + 12, 4.5, 3.2, 'rgba(232,96,84,.4)'); }
    }, 28, 46, 2.2);
    A.head = { calm: head('calm'), shut: head('shut'), up: head('up'), ouch: head('ouch'), gasp: head('gasp') };
    A.bag = pic(60, 64, g => { const s = path('M-7 -22 C-28 -8 -25 24 0 26 C25 24 28 -8 7 -22 Z'); g.fillStyle = down(g, -22, 26, 'rgba(244,214,150,.92)', 'rgba(203,148,82,.92)'); g.fill(s); g.save(); g.clip(s); g.strokeStyle = 'rgba(122,78,40,.6)'; g.lineWidth = 1.7; for (let i = -5; i < 9; i++) { g.beginPath(); g.moveTo(-32, i * 8 - 26); g.lineTo(32, i * 8 + 4); g.moveTo(32, i * 8 - 26); g.lineTo(-32, i * 8 + 4); g.stroke(); } g.restore(); line(g, '#8a5a34', 4, [-8, -22], [0, -19], [8, -22]); }, 30, 30, 1.8);
    return A;
  }

  /* ---------- the boat ---------- the water comes up to (.., 0) */
  function boatPics() {
    const A = {};
    A.boat = pic(560, 190, g => {
      const hull = path('M-246 -66 C-214 -30 -150 -20 0 -20 C150 -20 206 -30 244 -74 C236 -8 190 26 120 30 L-118 30 C-190 26 -236 -2 -246 -66 Z'); dabs(g, hull, ['#5a2c22', '#99502f', '#c9793f', '#eeb06a'], 9, [-246, -70, 244, 30], 240, 15, .16);
      g.save(); g.clip(hull); g.strokeStyle = 'rgba(60,25,20,.4)'; g.lineWidth = 2; for (const y of [-3, 11, 23]) { g.beginPath(); g.moveTo(-240, y - 26); g.quadraticCurveTo(-170, y, 0, y); g.quadraticCurveTo(170, y, 244, y - 28); g.stroke(); } g.restore();
      for (const [c, w, o] of [['#1c6f78', 11, 0], ['#56c9bd', 4, -1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-240, -58 + o); g.bezierCurveTo(-206, -24 + o, -150, -13 + o, 0, -13 + o); g.bezierCurveTo(150, -13 + o, 202, -24 + o, 238, -64 + o); g.stroke(); }
      for (let x = -170; x < 180; x += 34) { g.fillStyle = '#ffd98a'; g.beginPath(); g.moveTo(x, -18 + abs(x) * .012); g.lineTo(x + 9, -9); g.lineTo(x - 9, -9); g.fill(); }
      line(g, '#7a4428', 9, [-246, -66], [-214, -30], [-150, -22]); line(g, '#7a4428', 9, [150, -22], [214, -32], [244, -74]); line(g, '#e6a867', 7, [-160, -22], [0, -23], [160, -22]);
      // a lantern on a post
      line(g, '#6b3a26', 7, [188, -28], [192, -112]); line(g, '#6b3a26', 5, [192, -110], [176, -120], [166, -112]); g.fillStyle = '#39485e'; g.fillRect(156, -112, 20, 5); g.fillStyle = '#fff0b0'; g.beginPath(); g.roundRect(157, -107, 18, 22, 5); g.fill(); oval(g, 166, -95, 4.5, 7, '#ff9d3c'); g.strokeStyle = '#39485e'; g.lineWidth = 2; g.strokeRect(157, -107, 18, 22); g.fillStyle = '#39485e'; g.fillRect(156, -86, 20, 5);
      // a mat, and the trays everything is lined up in
      g.fillStyle = '#dcb671'; g.fillRect(-64, -30, 214, 9); for (let x = -62; x < 150; x += 9) line(g, 'rgba(140,90,40,.45)', 1.6, [x, -30], [x + 4, -21]);
      for (const x of [-60, 8, 76]) { g.fillStyle = '#8a512e'; g.beginPath(); g.roundRect(x, -45, 64, 18, 4); g.fill(); g.fillStyle = '#c58249'; g.beginPath(); g.roundRect(x + 2, -36, 60, 9, 3); g.fill(); }
    }, 280, 128, 1.3);
    // the float out to the side, in front, on two bent arms
    A.float = pic(430, 110, g => { for (const x of [-112, 112]) { line(g, '#5c3020', 11, [x, -58], [x + 4, -40], [x + 8, 2]); line(g, '#b06d40', 5, [x - 2, -58], [x + 2, -40], [x + 6, 0]); line(g, '#f0dcae', 4, [x - 4, -6], [x + 18, 2]); line(g, '#f0dcae', 4, [x + 18, -6], [x - 2, 4]); } const s = path('M-196 -12 C-170 4 -140 -6 0 -6 C140 -6 168 2 196 -16 C188 12 150 20 100 20 L-104 20 C-154 20 -186 10 -196 -12 Z'); dabs(g, s, ['#5f2f24', '#a25a35', '#d48a4c', '#f4bf7c'], 4, [-196, -14, 196, 20], 110, 12, .18); }, 215, 78, 1.3);
    A.gran = pic(130, 150, g => seated(g, { skin: 'b', hair: 'bun', hairColour: '#d9d3d8', top: ['#b5357c', '#f27aa8'], leaf: '#ffd1a0', trousers: '#7c2f6e', hat: true, holding: 'none' }), 62, 142, 1.5);
    A.wave = pic(74, 40, g => { line(g, '#b5357c', 15, [0, 0], [14, -2], [22, -6]); line(g, SKIN.b[1], 9, [24, -7], [38, -11], [48, -12]); circle(g, 52, -13, 7, SKIN.b[2]); for (const a of [-.7, -.25, .2]) line(g, SKIN.b[2], 3.8, [52, -13], [52 + cos(a) * 11, -13 + sin(a) * 11]); }, 9, 26, 1.5);
    A.dog = pic(90, 80, g => { oval(g, -6, -20, 24, 18, '#c98a4e'); oval(g, -8, -13, 18, 10, '#f0cfa0'); for (const x of [-20, -8, 4, 12]) line(g, '#b5743c', 8, [x, -12], [x, -2]); circle(g, 16, -40, 17, roundly(g, 16, -40, 18, '#f0bd80', '#cf8d4e', '#a8683a')); oval(g, 27, -34, 11, 8, '#f7dfb8'); oval(g, 36, -37, 4.5, 3.4, '#3a2224'); g.fillStyle = '#8a5230'; g.beginPath(); g.moveTo(6, -52); g.quadraticCurveTo(-8, -44, -2, -28); g.quadraticCurveTo(8, -32, 12, -50); g.fill(); eye(g, 20, -43, .9); line(g, '#7a2b32', 2, [28, -29], [32, -27], [36, -30]); oval(g, 32, -25, 3.4, 5, '#ff8f93'); }, 42, 76, 1.4);
    A.tail = pic(40, 30, g => line(g, '#c98a4e', 7, [0, 0], [-14, -3], [-22, -16]), 32, 24, 1.3);
    return A;
  }

  /* ---------- who lives there ---------- all looking right */
  // a fish: len and tall, its colours from back to belly, and what's painted on it. swing: how far its tail is round, 0 to 1
  function fishPic(f, swing) {
    const { len: L, tall: H, cols, fin, tail = 1, nose = .5, mark, glow } = f; return pic(L * 1.5 + 8, H * 1.9 + 8, g => {
      const body = new Path2D(); body.moveTo(L * .5, H * .03); body.bezierCurveTo(L * (.5 - nose * .25), -H * .42, L * .1, -H * .56, -L * .08, -H * .48); body.bezierCurveTo(-L * .28, -H * .38, -L * .34, -H * .12, -L * .44, -H * .09); body.lineTo(-L * .44, H * .1); body.bezierCurveTo(-L * .34, H * .14, -L * .26, H * .4, -L * .06, H * .48); body.bezierCurveTo(L * .12, H * .54, L * (.5 - nose * .25), H * .4, L * .5, H * .03);
      const rays = (n, from, to) => { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = .9; for (let i = 0; i < n; i++) { const u = i / (n - 1); g.beginPath(); g.moveTo(...from(u)); g.lineTo(...to(u)); g.stroke(); } };
      g.save(); g.translate(-L * .42, 0); g.scale(1 - swing * .55, 1); const t = L * .3 * tail, h = H * (tail > 1.1 ? .62 : .5); g.fillStyle = across(g, -t, 4, fin[1], fin[0]); g.beginPath(); g.moveTo(4, -H * .1); g.quadraticCurveTo(-t * .5, -h * .7, -t, -h); g.quadraticCurveTo(-t * .62, 0, -t, h); g.quadraticCurveTo(-t * .5, h * .7, 4, H * .1); g.fill(); rays(7, u => [0, (u - .5) * H * .15], u => [-t * (.62 + abs(u - .5) * .6), (u - .5) * h * 1.7]); g.restore();
      const back = f.high || .24; g.fillStyle = across(g, -L * .35, L * .2, fin[1], fin[0]); g.beginPath(); g.moveTo(L * .2, -H * .4); g.quadraticCurveTo(L * .02, -H * (.48 + back), -L * .24, -H * (.34 + back)); g.quadraticCurveTo(-L * .3, -H * .3, -L * .32, -H * .14); g.fill(); g.beginPath(); g.moveTo(L * .06, H * .42); g.quadraticCurveTo(-L * .1, H * (.46 + back * .8), -L * .26, H * (.3 + back * .8)); g.quadraticCurveTo(-L * .3, H * .26, -L * .32, H * .12); g.fill();
      rays(6, u => [L * (.12 - u * .38), -H * .38], u => [L * (.02 - u * .32), -H * (.42 + back * .8)]);
      if (f.streamer) { line(g, fin[1], 2.6, [-L * .02, -H * .5], [-L * .3, -H * .95], [-L * .72, -H * .82]); }
      g.fillStyle = down(g, -H * .5, H * .5, ...cols); g.fill(body); g.save(); g.clip(body); if (mark) mark(g, L, H); oval(g, L * .04, -H * .3, L * .32, H * .1, 'rgba(255,255,255,.28)', .03); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(L * (.16 - i * .066), H * (-.24 + j * .16) + (i % 2) * H * .08, L * .034, -1.2, 1.2); g.stroke(); } g.restore();
      g.fillStyle = fade(f.side || '#ffffff', .6); g.beginPath(); g.moveTo(L * .14, H * .06); g.quadraticCurveTo(-L * .02, H * (.02 + swing * .1), -L * .12, H * (.2 + swing * .14)); g.quadraticCurveTo(L * .02, H * .28, L * .14, H * .16); g.fill();
      const e = max(2.6, min(L * .07, 6.5)), ex = L * .32, ey = -H * .07; circle(g, ex, ey, e, '#fff'); circle(g, ex + e * .18, ey, e * .68, '#1f1a33'); circle(g, ex + e * .4, ey - e * .3, e * .26, '#fff'); line(g, 'rgba(60,20,40,.45)', 1.2, [L * .47, H * .09], [L * .43, H * .13], [L * .385, H * .1]);
      if (glow) for (let i = 0; i < 7; i++) { haze(g, L * (.3 - i * .1), H * .25 - abs(i - 2) * H * .02, 7, glow, .9); circle(g, L * (.3 - i * .1), H * .25 - abs(i - 2) * H * .02, 1.7, '#fff'); }
    }, L * .82 + 4, H * .95 + 4, 1.5);
  }
  const bar = (c, x, w, lean = 0) => (g, L, H) => { g.fillStyle = c; g.beginPath(); g.moveTo(L * (x - w), H); g.quadraticCurveTo(L * (x - w + .03), 0, L * (x - w + lean), -H); g.lineTo(L * (x + w + lean), -H); g.quadraticCurveTo(L * (x + w + .03), 0, L * (x + w), H); g.fill(); }, marks = (...list) => (g, L, H) => list.forEach(m => m(g, L, H));
  const stripe = (c, y, w, bend = 0) => (g, L, H) => line(g, c, H * w, [L * .5, H * y], [0, H * (y + bend)], [-L * .5, H * y]);
  const FISH = {
    lemon: { len: 58, tall: 46, cols: ['#ffd92e', '#ffec6b', '#ffc91f'], fin: ['#ffd738', '#ffb31a'], nose: 1.1, tail: .8 },
    glass: { len: 42, tall: 21, cols: ['#3fc9c4', '#a5f5dc', '#e6fff4'], fin: ['#7fe8dc', '#3bb9c9'], tail: 1.15 },
    banner: { len: 60, tall: 52, cols: ['#fff6e0', '#ffffff', '#ffe9a8'], fin: ['#ffd24a', '#fff4cc'], nose: 1.2, streamer: 1, high: .2, mark: marks(bar('#232038', .24, .07, -.05), bar('#232038', -.12, .09, .05), bar('#ffcb3a', -.36, .1)) },
    sunset: { len: 46, tall: 24, cols: ['#ff7a4d', '#ff9fa0', '#ffd9c8'], fin: ['#ff8fb4', '#c972e8'], tail: 1.35, mark: stripe('rgba(201,90,220,.35)', -.1, .1) },
    ribbonfish: { len: 64, tall: 24, cols: ['#2d6ee0', '#57b6f5', '#eafaff'], fin: ['#ffd54a', '#ff9f3c'], tail: 1.2, mark: marks(stripe('#ffdc55', -.12, .13), stripe('rgba(255,255,255,.55)', .05, .05)) },
    dotty: { len: 54, tall: 40, cols: ['#8c57d6', '#c99cf5', '#ffe2f4'], fin: ['#ffb14a', '#ff7fa8'], nose: .9, mark: (g, L, H) => { const r = random(5); for (let i = 0; i < 20; i++) circle(g, (r() - .5) * L * .8, (r() - .5) * H * .8, 2.1, 'rgba(255,255,255,.75)'); } },
    lamplight: { len: 48, tall: 23, cols: ['#3c4b9c', '#6f8ad8', '#b9d3ff'], fin: ['#8fb4ff', '#5a6fd0'], tail: 1.15, glow: '#7df2ff' },
    parrot: { len: 124, tall: 62, cols: ['#1fa79b', '#58d8b9', '#8fe8e0', '#ffb3cf'], fin: ['#ff8fb4', '#4fb7f0'], nose: .55, tail: .95, high: .14, side: '#ffd98a', mark: (g, L, H) => { g.strokeStyle = 'rgba(255,140,180,.55)'; g.lineWidth = 2.4; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(L * (.18 - i * .08), H * (-.3 + j * .17) + (i % 2) * H * .085, L * .045, -1.1, 1.1); g.stroke(); } line(g, '#ff9fc0', 5, [L * .5, H * .1], [L * .36, H * .12], [L * .22, H * .02]); } },
  };
  function creaturePics() {
    const A = { fish: {} }; for (const k in FISH) A.fish[k] = [0, .4, .9, .4].map((v, i) => i === 3 ? null : fishPic(FISH[k], v)); for (const k in A.fish) A.fish[k][3] = A.fish[k][1];
    A.guide = [0, .5, 1].map(v => fishPic({ len: 40, tall: 27, cols: ['#ffcf4a', '#fff2a8', '#fffbe0'], fin: ['#ffe57a', '#ffa94a'], tail: 1.3 }, v)); A.guide[3] = A.guide[1];
    // ---- a turtle
    A.turtle = pic(210, 120, g => { for (const [x, y, a] of [[-62, 14, 2.6], [-66, -10, 3.3]]) turned(g, x, y, a, q => { oval(q, 18, 0, 22, 9, '#4c7f4a'); oval(q, 17, -2, 16, 5, '#9cc46c'); }); dabs(g, path('M58 -12 C66 -26 92 -24 97 -7 C98 6 84 14 66 10 C58 8 54 0 58 -12 Z'), ['#3f7044', '#79a95a', '#b9d98a', '#e9f5c0'], 3, [54, -26, 98, 14], 26, 6); g.strokeStyle = 'rgba(60,90,50,.5)'; g.lineWidth = 1.4; for (const [x, y] of [[70, -14], [78, -17], [66, -3], [74, 2]]) { g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.stroke(); } eye(g, 85, -9, 1.15); line(g, '#3a5a38', 2, [96, -2], [89, 4], [82, 2]);
      const shell = path('M-76 6 C-70 -34 -20 -50 24 -40 C52 -33 66 -14 66 2 C52 24 -40 32 -76 6 Z'); dabs(g, shell, ['#5b3a24', '#96693a', '#cf9d54', '#f3d78f'], 7, [-76, -46, 66, 28], 90, 10); g.save(); g.clip(shell); g.strokeStyle = 'rgba(255,233,170,.75)'; g.lineWidth = 2.6; for (const d of ['M-46 -26 L-30 -8 L-46 14', 'M-30 -8 L2 -10 L34 -8', 'M2 -10 L10 -46', 'M2 -10 L-2 26', 'M34 -8 L44 -34', 'M34 -8 L46 18', 'M-30 -8 L-22 -44', 'M-46 -26 L-76 -18', 'M-46 14 L-70 20', 'M34 -8 L66 -2']) g.stroke(path(d)); g.restore(); g.fillStyle = '#e9dca6'; g.beginPath(); g.moveTo(-74, 8); g.quadraticCurveTo(-6, 40, 65, 4); g.quadraticCurveTo(-4, 28, -74, 8); g.fill(); }, 106, 62, 1.4);
    A.flipper = pic(100, 48, g => { g.fillStyle = across(g, 0, 88, '#5d8f4e', '#86b560', '#c6df94'); g.beginPath(); g.moveTo(-4, -9); g.bezierCurveTo(30, -24, 72, -16, 90, 8); g.bezierCurveTo(62, 8, 26, 18, -4, 9); g.fill(); g.strokeStyle = 'rgba(50,80,45,.45)'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(8 + i * 8.5, (i % 2 ? -4 : 3) - i * .2, 4.2, 0, TAU); g.stroke(); } }, 8, 26, 1.4);
    // ---- a manta ray, its wings up and down
    A.manta = [0, 1, 2, 3, 4].map(k => { const f = cos(k / 4 * PI); return pic(460, 300, g => { const wing = (s, c0, c1) => { const ty = s * (104 - 14 * f) - f * 40, tx = -46; g.fillStyle = down(g, s * 16, ty, c0, c1); g.beginPath(); g.moveTo(112, s * 12); g.bezierCurveTo(70, s * 46 - f * 18, 20, ty * .9 - f * 6, tx, ty); g.bezierCurveTo(-44, ty * .55, -72, s * 30, -106, s * 4); g.lineTo(-60, 0); g.closePath(); g.fill(); line(g, 'rgba(210,235,255,.5)', 3, [104, s * 15], [50, ty * .62 - f * 12], [tx + 4, ty - s * 3]); };
      line(g, '#24305e', 4, [-96, 0], [-160, 6 + f * 10], [-216, -4 + f * 16]); wing(-1, '#3a4f8f', '#222c5c'); wing(1, '#4a64ac', '#2b3872'); g.fillStyle = down(g, -26, 26, '#4a62a8', '#31407e', '#26306a'); g.beginPath(); g.moveTo(122, 0); g.bezierCurveTo(104, -32, 10, -30, -104, 0); g.bezierCurveTo(10, 32, 104, 32, 122, 0); g.fill(); for (const s of [-1, 1]) { g.fillStyle = '#2a3772'; g.beginPath(); g.moveTo(106, s * 18); g.quadraticCurveTo(140, s * 27, 152, s * 9); g.quadraticCurveTo(138, s * 14, 116, s * 7); g.fill(); eye(g, 98, s * 21, 1.3); turned(g, 44, s * 24, s * .5, q => { oval(q, 0, 0, 24, 8, 'rgba(225,240,255,.8)'); oval(q, -18, s * 3, 14, 6, 'rgba(225,240,255,.45)'); }); } const r = random(6); for (let i = 0; i < 16; i++) circle(g, -60 + r() * 130, (r() - .5) * 32, 2.2, 'rgba(225,240,255,.5)'); }, 230, 150, .72); });
    // ---- a seahorse, a garden eel, an octopus in two coats
    A.seahorse = pic(70, 116, g => { const c = ['#c7731f', '#f5b13d', '#ffe38a', '#fff8d0']; g.strokeStyle = c[0]; g.lineCap = 'round'; for (const [w, k, o] of [[15, 0, 1], [11, 1, 0]]) { g.strokeStyle = c[k]; for (let i = 0; i < 26; i++) { const u = i / 26, a = u * 8.5, q = (1 - u) * 13; g.lineWidth = w * (1 - u * .78); const x = -3 + sin(a) * q, y = 30 + u * 13 - cos(a) * q * .75; if (i) { g.beginPath(); g.moveTo(g.px + o, g.py + o); g.lineTo(x + o, y + o); g.stroke(); } g.px = x; g.py = y; } } dabs(g, path('M-8 -30 C10 -34 20 -12 12 6 C8 18 0 24 -7 23 C-14 10 -16 -18 -8 -30 Z'), c, 4, [-16, -32, 20, 24], 44, 5); g.strokeStyle = 'rgba(180,90,20,.5)'; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-11, -20 + i * 8); g.quadraticCurveTo(2, -15 + i * 8, 14 - i, -21 + i * 8); g.stroke(); } g.fillStyle = 'rgba(255,225,150,.85)'; g.beginPath(); g.moveTo(-11, -14); g.quadraticCurveTo(-28, -16, -25, 2); g.quadraticCurveTo(-16, 4, -11, 2); g.fill(); dabs(g, path('M-12 -32 C-14 -52 8 -56 14 -44 L31 -38 C34 -36 33 -32 30 -32 L14 -33 C8 -24 -8 -22 -12 -32 Z'), c, 8, [-13, -54, 33, -24], 30, 5); for (const [x, y] of [[-9, -48], [-3, -54], [5, -55]]) line(g, c[1], 4, [x, y], [x - 3, y - 7]); eye(g, 9, -42, 1.15); }, 34, 62, 1.7);
    A.eel = pic(44, 120, g => { for (const [w, c, o] of [[10, '#8f7c63', 1], [7.5, '#f3e6c4', 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(o, 4); g.bezierCurveTo(-7 + o, -30, 9 + o, -58, 0 + o, -86); g.quadraticCurveTo(0 + o, -98, 11 + o, -99); g.stroke(); } for (let i = 0; i < 11; i++) { const u = i / 11, y = -8 - u * 78; circle(g, sin(u * 5.6 + 2.6) * 3.2, y, 2, i % 2 ? '#c9803c' : '#5b4634'); } eye(g, 8, -100, .85); line(g, '#8f6a4a', 1.5, [15, -98], [11, -96], [8, -96]); }, 20, 112, 1.5);
    const octopus = ([dark, main, light, tip], seed) => pic(170, 140, g => { const arms = [[-44, 26, -68, 14, 1], [-32, 38, -52, 46, -1], [-14, 42, -26, 56, 1], [8, 42, 6, 58, -1], [26, 40, 38, 54, 1], [40, 30, 62, 36, -1], [44, 18, 72, 12, 1]]; for (const [c, k, o] of [[dark, 1.15, 1.5], [main, 1, 0]]) for (const [mx, my, x, y, s] of arms) { g.strokeStyle = c; for (let i = 0; i < 12; i++) { const u = i / 12, v = (i + 1) / 12, at = t => [2 * t * (1 - t) * mx + t * t * x + (t > .7 ? sin((t - .7) * 9) * 9 * s : 0), 6 + 2 * t * (1 - t) * my + t * t * y - (t > .7 ? (t - .7) * 34 : 0)]; g.lineWidth = 15 * k * (1 - u * .78); g.beginPath(); g.moveTo(...at(u).map(q => q + o)); g.lineTo(...at(v).map(q => q + o)); g.stroke(); } } for (const [mx, my, x, y] of arms) for (let i = 3; i < 9; i++) { const t = i / 11; circle(g, 2 * t * (1 - t) * mx + t * t * x, 9 + 2 * t * (1 - t) * my + t * t * y, 2.5 * (1.1 - t), tip); }
      dabs(g, path('M-28 12 C-38 -4 -46 -40 -22 -56 C2 -70 34 -58 36 -32 C36 -14 28 0 27 12 C14 24 -16 24 -28 12 Z'), [dark, main, light, tip], seed, [-44, -62, 36, 20], 80, 8); for (const x of [0, 22]) { oval(g, x, -6, 8.5, 9.5, light); oval(g, x + 1, -5, 6.5, 7.5, '#fff'); oval(g, x + 2, -4, 4.6, 5.4, '#2a1a3a'); circle(g, x + 3.6, -6.5, 1.8, '#fff'); } line(g, dark, 2.4, [7, 8], [13, 12], [20, 8]); }, 84, 72, 1.3);
    A.octopus = [octopus(['#5d4a44', '#8f7263', '#b89a80', '#d9c4a4'], 3), octopus(['#a82f58', '#ef6a80', '#ffb093', '#ffe9c4'], 3), octopus(['#1f6f86', '#37b3ae', '#96ecc8', '#f4ffd0'], 3)];
    // ---- the ones to keep away from
    A.moray = [0, 1].map(open => pic(300, 92, g => { const c = ['#3d4a1c', '#7f9a34', '#c6d75e', '#f6f3a6'], body = path(open ? 'M-180 -19 C-90 -25 10 -25 62 -36 C84 -38 102 -27 106 -19 L64 -5 L64 4 L100 17 C94 31 68 31 48 25 C0 21 -90 21 -180 19 Z' : 'M-180 -19 C-90 -25 10 -25 58 -33 C82 -35 104 -20 107 -6 C108 10 86 23 54 22 C0 21 -90 21 -180 19 Z'); dabs(g, body, c, 5, [-180, -36, 108, 30], 150, 11); const r = random(7); g.save(); g.clip(body); for (let i = 0; i < 80; i++) { oval(g, -180 + r() * 280, -32 + r() * 60, 3 + r() * 3, 2.2 + r() * 2, r() < .6 ? 'rgba(70,80,20,.55)' : 'rgba(250,245,170,.6)'); } g.fillStyle = 'rgba(190,205,80,.7)'; g.beginPath(); g.moveTo(-180, -22); for (let x = -180; x < 44; x += 14) g.quadraticCurveTo(x + 7, -40, x + 14, -24); g.lineTo(44, -18); g.lineTo(-180, -14); g.fill(); g.restore();
      if (open) { g.fillStyle = '#c9566a'; g.beginPath(); g.moveTo(104, -19); g.lineTo(60, -6); g.quadraticCurveTo(50, -1, 60, 5); g.lineTo(98, 17); g.quadraticCurveTo(76, 0, 104, -19); g.fill(); g.fillStyle = '#fffbe8'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(98 - i * 9, -18 + i * 3); g.lineTo(94 - i * 9, -9 + i * 2); g.lineTo(91 - i * 9, -16 + i * 3); g.fill(); g.beginPath(); g.moveTo(93 - i * 9, 15 - i * 3); g.lineTo(89 - i * 9, 7 - i * 2); g.lineTo(86 - i * 9, 13 - i * 3); g.fill(); } } else line(g, '#3d4a1c', 2.6, [105, 1], [84, 9], [62, 6]);
      circle(g, 72, -18, 8, '#fff6c0'); circle(g, 74, -18, 4.6, '#2a2012'); circle(g, 76, -20, 1.7, '#fff'); line(g, '#4d5a20', 3.4, [63, -27], [72, -28], [82, -23]); circle(g, 102, -15, 1.8, '#3d4a1c'); }, 184, 48, 1.35));
    A.hole = pic(96, 110, g => { oval(g, 0, 0, 40, 46, 'rgba(30,16,46,.35)'); oval(g, 2, 0, 34, 40, '#2b1838'); oval(g, 7, 2, 26, 33, '#150a22'); g.strokeStyle = 'rgba(255,225,190,.4)'; g.lineWidth = 4; g.beginPath(); g.ellipse(1, -1, 36, 42, 0, PI * .85, PI * 1.7); g.stroke(); }, 48, 55, 1);
    A.crab = [0, 1].map(k => pic(130, 76, g => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = (k ? 1 : -1) * (i % 2 ? 5 : -5); g.strokeStyle = '#a8352c'; g.lineWidth = 6; g.beginPath(); g.moveTo(s * 24, -18 + i * 3); g.quadraticCurveTo(s * (42 + i * 5), -30 + i * 10, s * (45 + i * 4) + a, 0); g.stroke(); } const s = path('M-36 -20 C-34 -44 34 -44 36 -20 C34 -4 -34 -4 -36 -20 Z'); dabs(g, s, ['#a42f2c', '#ee6142', '#ff9f66', '#ffe0a8'], 6, [-36, -42, 36, -4], 50, 7); for (const [x, y] of [[-16, -28], [14, -30], [0, -34], [-4, -20], [20, -20]]) circle(g, x, y, 2.6, 'rgba(255,235,190,.7)'); for (const x of [-11, 11]) { line(g, '#c9482f', 4.5, [x, -38], [x * 1.1, -52]); circle(g, x * 1.1, -55, 7, '#fff'); circle(g, x * 1.1 + 1, -55, 3.9, '#2a1a24'); circle(g, x * 1.1 + 2.5, -57, 1.5, '#fff'); } line(g, '#7c2222', 2.4, [-7, -15], [0, -11], [7, -15]); }, 65, 70, 1.35));
    A.claw = pic(54, 54, g => { line(g, '#c9482f', 8, [0, 0], [10, -4], [14, -14]); circle(g, 17, -24, 11, roundly(g, 17, -24, 12, '#ffb27a', '#f0623f', '#b53a2e')); g.fillStyle = '#f0623f'; g.beginPath(); g.moveTo(8, -30); g.quadraticCurveTo(8, -46, 19, -47); g.quadraticCurveTo(15, -38, 19, -32); g.fill(); g.beginPath(); g.moveTo(21, -32); g.quadraticCurveTo(27, -40, 24, -47); g.quadraticCurveTo(36, -42, 29, -26); g.fill(); }, 10, 50, 1.4);
    const JELLY = [['#ffd3e8', '#f591c4', '#ffffff'], ['#ffe6b8', '#f7a86a', '#fffbe6'], ['#bfe9ff', '#6a9cf5', '#ffffff']];
    A.jelly = JELLY.map(([a, b, c]) => { const bell = path('M-56 12 C-62 -34 -34 -62 0 -62 C34 -62 62 -34 56 12 C47 3 39 14 28 7 C19 16 9 15 0 8 C-9 15 -19 16 -28 7 C-39 14 -47 3 -56 12 Z'); return {
      bell: pic(130, 92, g => { const s = g.createRadialGradient(-8, -26, 6, 0, -12, 66); s.addColorStop(0, fade(c, .6)); s.addColorStop(.5, fade(a, .5)); s.addColorStop(1, fade(b, .9)); g.fillStyle = s; g.fill(bell); g.save(); g.clip(bell); for (let i = -3; i < 4; i++) { line(g, fade(c, .4), 2, [i * 5, -60], [i * 15, -34], [i * 17, 12]); } for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 20; g.strokeStyle = fade(b, .9); g.lineWidth = 5; g.beginPath(); g.ellipse(x, -24 + abs(i - 1.5) * 4, 8, 6, 0, PI * .1, PI * 1.5); g.stroke(); } oval(g, -20, -44, 15, 7, 'rgba(255,255,255,.65)', -.5); g.restore(); g.strokeStyle = fade(c, .85); g.lineWidth = 2.6; g.stroke(bell); }, 65, 68, 1.25),
      arms: pic(130, 210, g => { const r = random(3); for (let i = 0; i < 11; i++) { const x = (i - 5) * 9.5, h = 110 + r() * 76 - abs(i - 5) * 9, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, fade(c, .8)); q.addColorStop(1, fade(b, 0)); g.strokeStyle = q; g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, 4); for (let k = 1; k < 9; k++) g.lineTo(x + sin(k * 1.1 + i) * 3.4, h * k / 8); g.stroke(); } for (const x of [-15, 0, 15]) { const h = 92 - abs(x), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, fade(a, .95)); q.addColorStop(1, fade(b, .05)); g.fillStyle = q; g.beginPath(); g.moveTo(x - 7, 0); for (let k = 1; k < 9; k++) g.lineTo(x - 7 + (k % 2 ? -4 : 2) + sin(k) * 3, h * k / 8); for (let k = 8; k >= 0; k--) g.lineTo(x + 7 + (k % 2 ? 4 : -2) - k * .9 + sin(k) * 3, h * k / 8); g.fill(); } }, 65, 4, 1),
      glow: glowPic(b, 150, .35, .5) }; });
    // ---- a clam: its two halves, and the soft inside
    const lip = (y, s) => { let d = `M-58 ${y}`; for (let i = 0; i < 6; i++) { const x = -58 + i * 19.33; d += ` Q${x + 4.8} ${y + s * 13} ${x + 9.7} ${y + s * 3} T${x + 19.3} ${y}`; } return d; };
    const half = (up, g) => { const d = up ? lip(0, 1) + ' C60 -30 34 -44 0 -44 C-34 -44 -60 -30 -58 0 Z' : lip(0, 1) + ' C56 26 30 34 0 34 C-30 34 -56 26 -58 0 Z', s = path(d); dabs(g, s, up ? ['#8a5c78', '#c794a4', '#f0c9c4', '#fff1e2'] : ['#6f4a68', '#a87790', '#d9a9b0', '#f8dcd0'], 5, [-58, up ? -44 : 0, 58, up ? 10 : 34], 60, 8); g.save(); g.clip(s); for (let i = -4; i < 5; i++) { line(g, 'rgba(90,40,80,.35)', 3, [i * 5, up ? -44 : 34], [i * 13, up ? -20 : 18], [i * 14, 8]); line(g, 'rgba(255,255,255,.45)', 2, [i * 5 - 3, up ? -44 : 34], [i * 13 - 4, up ? -20 : 18], [i * 14 - 4, 8]); } g.restore(); g.strokeStyle = '#fff3e4'; g.lineWidth = 3.4; g.stroke(path(lip(0, 1))); };
    A.clamTop = pic(130, 64, g => half(true, g), 65, 48, 1.5); A.clamLow = pic(130, 60, g => half(false, g), 65, 14, 1.5);
    A.clamIn = pic(124, 74, g => { oval(g, 0, 0, 55, 30, '#4a1f58'); g.save(); g.beginPath(); g.ellipse(0, 0, 55, 30, 0, 0, TAU); g.clip(); for (const [y, c] of [[14, '#2f7fb8'], [17, '#49c3d2'], [21, '#8be8d8']]) { g.fillStyle = c; g.beginPath(); g.moveTo(-60, 40); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(-52.5 + i * 15, y - 12, -45 + i * 15, y); g.lineTo(60, 40); g.fill(); } const r = random(2); for (let i = 0; i < 22; i++) circle(g, -48 + r() * 96, 12 + r() * 12, 1.8, '#e9fff4'); g.restore(); }, 62, 37, 1.4);
    // ---- the giant shell that breathes, and a chimney of bubbles
    A.giant = pic(230, 190, g => { oval(g, 0, -2, 88, 12, 'rgba(40,20,60,.3)'); const s = path('M0 4 C-24 4 -34 -4 -30 -12 C-96 -34 -112 -96 -78 -126 C-60 -146 -40 -142 -26 -148 C-12 -158 12 -158 26 -148 C40 -142 60 -146 78 -126 C112 -96 96 -34 30 -12 C34 -4 24 4 0 4 Z'); dabs(g, s, ['#a5527f', '#e88aa0', '#ffc2ae', '#fff0d2'], 4, [-104, -156, 104, 4], 190, 13); g.save(); g.clip(s); for (let i = -5; i < 6; i++) { line(g, i % 2 ? 'rgba(165,70,120,.4)' : 'rgba(255,255,255,.55)', 5, [0, 0], [i * 17, -70], [i * 21, -152]); } for (const q of [70, 105, 134]) { g.strokeStyle = 'rgba(160,90,190,.25)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, q, PI * 1.05, PI * 1.95); g.stroke(); } g.restore(); for (const x of [-26, 26]) { line(g, '#5a2748', 4.5, [x - 11, -58], [x, -48], [x + 11, -58]); oval(g, x * 1.75, -42, 11, 7, 'rgba(255,90,120,.4)'); } line(g, '#5a2748', 4.5, [-10, -38], [0, -28], [10, -38]); }, 115, 176, 1.1);
    A.chimney = pic(110, 74, g => { dabs(g, path('M-44 6 C-38 -18 -26 -28 -22 -52 L16 -56 C20 -30 36 -20 44 6 Z'), ['#5b4a6a', '#8f7c93', '#c5aeb4', '#f0dccb'], 3, [-44, -56, 44, 6], 46, 9); oval(g, -3, -54, 20, 7, '#f0dccb'); oval(g, -3, -53, 14, 4.5, '#33224a'); for (const [x, y] of [[-30, -8], [26, -12], [8, -2]]) circle(g, x, y, 6, '#ffb08a'); }, 55, 66, 1.1);
    // ---- a whale, far off
    A.whale = pic(900, 300, g => { g.fillStyle = down(g, -110, 110, '#35679a', '#4f8fc0', '#a9d9ea'); g.beginPath(); g.moveTo(400, 10); g.bezierCurveTo(380, -70, 220, -112, 40, -92); g.bezierCurveTo(-120, -74, -260, -26, -340, -8); g.quadraticCurveTo(-390, -50, -430, -58); g.quadraticCurveTo(-412, -14, -372, 8); g.quadraticCurveTo(-406, 34, -420, 70); g.quadraticCurveTo(-366, 52, -328, 20); g.bezierCurveTo(-200, 50, -60, 92, 120, 96); g.bezierCurveTo(300, 98, 392, 70, 400, 10); g.fill(); g.strokeStyle = 'rgba(235,250,255,.5)'; g.lineWidth = 4; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(392 - i * 6, 26 + i * 10); g.quadraticCurveTo(240, 60 + i * 8, 90 - i * 10, 50 + i * 7); g.stroke(); } g.fillStyle = '#3a6ea2'; g.beginPath(); g.moveTo(170, 58); g.bezierCurveTo(130, 110, 60, 140, 0, 142); g.bezierCurveTo(40, 110, 60, 80, 96, 56); g.fill(); g.beginPath(); g.moveTo(-60, -76); g.quadraticCurveTo(-100, -108, -124, -104); g.quadraticCurveTo(-116, -80, -126, -60); g.fill(); line(g, '#234a72', 5, [318, 0], [330, 7], [342, 0]); }, 450, 150, .5);
    A.bubble = pic(40, 40, g => { circle(g, 0, 0, 17, roundly(g, 2, 3, 20, 'rgba(255,255,255,.05)', 'rgba(210,250,255,.14)', 'rgba(220,250,255,.5)')); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 16.5, 0, TAU); g.stroke(); oval(g, -6, -7, 4.6, 2.8, 'rgba(255,255,255,.95)', -.6); g.beginPath(); g.arc(0, 0, 12, .4, 1.3); g.stroke(); });
    return A;
  }

  /* ================= the scenery ================= */
  // the edge of the rock (or of the caves) near here, as loops of points with the rock on the right-hand side as they go round
  function trace(W, field, x0, y0, x1, y1) {
    const i0 = floor((x0 + EDGE) / F), j0 = floor((y0 + EDGE) / F), n = ceil((x1 - x0) / F) + 1, m = ceil((y1 - y0) / F) + 1, at = (i, j) => i <= 0 || j <= 0 || i >= n || j >= m ? -.3 : field[lim(j0 + j, 0, W.fh - 1) * W.fw + lim(i0 + i, 0, W.fw - 1)] || 1e-6;
    const next = new Map(), where = e => { const k = e >> 1, i = k % 256, j = (k - i) / 256, a = at(i, j), b = e & 1 ? at(i, j + 1) : at(i + 1, j), t = a / (a - b); return [(i0 + i + (e & 1 ? 0 : t)) * F - EDGE, (j0 + j + (e & 1 ? t : 0)) * F - EDGE]; };
    const SEG = [[], ['TL'], ['RT'], ['RL'], ['BR'], ['TL', 'BR'], ['BT'], ['BL'], ['LB'], ['TB'], ['RT', 'LB'], ['RB'], ['LR'], ['TR'], ['LT'], []];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const c = (at(i, j) > 0 ? 1 : 0) | (at(i + 1, j) > 0 ? 2 : 0) | (at(i + 1, j + 1) > 0 ? 4 : 0) | (at(i, j + 1) > 0 ? 8 : 0); if (!c || c === 15) continue; const k = j * 256 + i, id = { T: k * 2, B: (k + 256) * 2, L: k * 2 + 1, R: (k + 1) * 2 + 1 }; for (const s of SEG[c]) next.set(id[s[0]], id[s[1]]); }
    const loops = []; while (next.size) { const loop = [], [first] = next.keys(); for (let e = first; next.has(e);) { loop.push(where(e)); const q = next.get(e); next.delete(e); e = q; } if (loop.length > 3) loops.push(loop); } return loops;
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const loopPath = loops => { const p = new Path2D(); for (const l of loops) { const n = l.length; p.moveTo(...mid(l[n - 1], l[0])); for (let i = 0; i < n; i++) p.quadraticCurveTo(...l[i], ...mid(l[i], l[(i + 1) % n])); p.closePath(); } return p; };
  // the stretches of edge that face a way: test(nx, ny)
  function stretches(loops, test) { const out = []; for (const l of loops) { let run = null; const n = l.length; for (let i = 0; i <= n; i++) { const a = l[i % n], b = l[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1; if (test(dy / d, -dx / d)) { if (!run) { run = [a]; out.push(run); } run.push(b); } else run = null; } } return out.filter(r => r.length > 1); }
  const LAND = {   // rock: dark inside to light at the edge; cap: what lies on top; crust: what grows over it
    garden: { rock: ['#8d5c72', '#b98085', '#e2ad96', '#ffe0bd'], cap: ['#d9ae78', '#f6dca4', '#fff6d6'], crust: ['#f08ba0', '#ffb36b', '#b78ae0', '#7fd0b4'] },
    kelp: { rock: ['#7d6070', '#ab8884', '#d8b494', '#f8e2b4'], cap: ['#bda263', '#e6cf93', '#fbf0c8'], crust: ['#a9b84e', '#e2934f', '#d97a86', '#7fb089'] },
    wall: { rock: ['#744a80', '#a3668c', '#d28aa2', '#f6bdba'], cap: ['#b3608c', '#e891a8', '#ffd0cc'], crust: ['#ff8a5c', '#e85c8c', '#ffc35c', '#9a6ad8'] },
    blue: { rock: ['#4d5a9c', '#6f80c0', '#9aabdf', '#cfdaf8'], cap: ['#7f8ec6', '#b4c2ea', '#e6eeff'], crust: ['#7fd6de', '#c98ae8', '#ffa08c', '#6f9cf0'] },
    deep: { rock: ['#544f9e', '#736ec0', '#9d98e0', '#cfcbfa'], cap: ['#6f6ca8', '#a3a0d2', '#d6d4f4'], crust: ['#62b8d8', '#a878e0', '#e088b8', '#5f78d8'] },
    grotto: { rock: ['#6a3f9e', '#8a58c0', '#b27ee0', '#e4b8fa'], cap: ['#2f8a94', '#5fd0c0', '#c8ffe4'], crust: ['#62f0d8', '#ff8ad8', '#9a8cff', '#ffd27a'] },
  };
  const LANDS = BANDS.map(b => { const l = LAND[b]; return { rock: l.rock.map(rgb), cap: l.cap.map(rgb), crust: l.crust.map(rgb) }; });
  const landAt = (W, y, what, i) => { const f = lim(y / BAND - .5, 0, W.bands - 1), b = min(W.bands - 1, floor(f)), t = ease((f - b - .3) / .4); return b < W.bands - 1 ? blend(LANDS[b][what][i], LANDS[b + 1][what][i], t) : LANDS[b][what][i]; };
  const TILE = 400, SHARP = 1.08;
  function dress(W) {   // what grows where, in lists by tile
    const r = random(W.seed + 99), D = { face: new Map(), behind: new Map(), still: new Map(), sway: new Map(), lit: new Map(), kelp: new Map() }, put = (list, o) => { const k = floor(o.y / TILE) * 1000 + floor(o.x / TILE); if (!D[list].has(k)) D[list].set(k, []); D[list].get(k).push(o); };
    const busy = [...W.clams.map(c => [c.x, c.y, 82]), ...W.things.map(c => [c.x, c.y, 46]), ...W.weeds.map(c => [c.x, c.y, 54]), ...W.vents.map(c => [c.x, c.y, c.giant ? 130 : 74]), ...W.crabs.map(c => [c.x, c.y, 60])], clear = (x, y) => busy.every(b => abs(b[0] - x) > b[2] || abs(b[1] - y) > 120);
    const grow = (list, name, x, y, s, a = 0) => { const o = { name, x, y, s, f: r() < .5 ? -1 : 1, a, ph: r() * 9 }; put(list, o); if (list !== 'sway') put('lit', o); };
    // something old to find: a canoe in the second layer and an anchor in the third, on the flattest clear places
    for (const [name, b, wide] of [['canoe cream', 1, 190], ['anchor cream', 2, 80]]) { const list = W.floor.filter(f => f.band === b && f.ok && f.ny < -.9 && f.room > 60 && busy.every(q => abs(q[0] - f.x) > q[2] * .6 + wide || abs(q[1] - f.y) > 160) && [-wide * .7, wide * .7].every(d => { const y = downTo(W, f.x + d, f.y - 60, 140); return y !== null && abs(y - f.y) < 34; })); if (list.length) { const f = list[floor(r() * list.length)]; grow('still', name, f.x, f.y + (name[0] === 'c' ? 1 : 3), name[0] === 'c' ? .95 : 1); busy.push([f.x, f.y, wide + 40]); W[name.split(' ')[0]] = f; } }
    let was = ''; for (const f of W.floor) {
      const [still, sway] = GARDENS[BANDS[f.band]], x = f.x + (r() - .5) * 24, edge = f.ny > -.88; if (!clear(x, f.y)) continue; const a = atan2(f.nx, -f.ny) * .5, k = r(), pick = list => { let n; do n = list[floor(r() * list.length)]; while (n === was); return was = n; };
      if (f.band === 1 && f.ny < -.85 && r() < .46) { let up = 100; while (up < 900 && clearance(W, x, f.y - up) > 0) up += 30; if (up > 300) put('kelp', { x, y: f.y + 5, k: floor(r() * 2), s: min(1.25, (up - 50) / 560) * (.72 + r() * .3), f: r() < .5 ? -1 : 1, ph: r() * 9, front: r() < .3 }); }
      if (k < .3) grow('behind', pick(still), x, f.y + 10, .8 + r() * .5, a); else if (k < .62) grow(edge ? 'behind' : 'still', pick(still), x, f.y + (edge ? 18 : 9), .5 + r() * .38, a); if (r() < .3) grow('sway', pick(sway), f.x + (r() - .5) * 30, f.y + 6, .6 + r() * .42);
    }
    for (let y = BAND * .9; y < W.h - 60; y += 54) for (let x = 60; x < W.w - 60; x += 20) if (byRock(W, x, y)) for (const dir of [-1, 1]) if (clearance(W, x, y) > 0 && clearance(W, x - dir * F, y) <= 0 && r() < .3) { const [nx, ny] = away(W, x, y); if (ny < -.5 || W.morays.some(m => abs(m.x - x) < 90 && abs(m.y - y) < 120)) continue; const [still, sway] = GARDENS[BANDS[bandAt(W, y)]], list = (r() < .45 ? sway.filter(n => /fan|soft|whip/.test(n)) : still.filter(n => !/star|urchin|brain/.test(n))), name = list[floor(r() * list.length)]; if (name) grow('behind', name, x - nx * 14, y - ny * 14, .42 + r() * .36, atan2(nx, -ny * .6 + .55)); }
    // small corals on the face of the rock itself
    for (let y = BAND * .5; y < W.h + 60; y += 92) for (let x = 20; x < W.w; x += 92) { if (r() > .5) continue; const a = x + r() * 92, b = y + r() * 92, d = -clearance(W, a, b - 16); if (d < 34) continue; const list = GARDENS[BANDS[bandAt(W, b)]][0].filter(n => !/urchin|bowl|table/.test(n)), o = { name: list[floor(r() * list.length)], x: a, y: b, s: .3 + r() * .26, f: r() < .5 ? -1 : 1, a: (r() - .5) * .5, ph: r() * 9, dim: .55 }; put('face', o); if (r() < .5) put('lit', o); }
    return D;
  }
  const around = (D, list, i, j, see) => { for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const o of D[list].get(b * 1000 + a) || []) see(o); };
  const stamp = (g, p, x, y, s, f = 1, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s * f, s); g.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); g.restore(); };
  // one square of the reef, or null if there's only water in it
  function paintTile(W, D, i, j, old) {
    const x0 = i * TILE, y0 = j * TILE, x1 = x0 + TILE, y1 = y0 + TILE, M = 140; let some = false; for (let b = y0 - 20; b <= y1 + 20 && !some; b += 20) for (let a = x0 - 20; a <= x1 + 20; a += 20) if (read(W, W.mass, a, b) > -.02 || read(W, W.cave, a, b) > -.02) { some = true; break; }
    if (!some) for (const list of ['behind', 'still']) around(D, list, i, j, o => { if (abs(o.x - x0 - TILE / 2) < TILE / 2 + 190 && o.y > y0 && o.y - 170 < y1) some = true; }); if (!some) return null;
    const c = old || canvas(TILE * SHARP, TILE * SHARP), g = c.getContext('2d'), r = random(i * 977 + j * 131 + W.seed); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.setTransform(SHARP, 0, 0, SHARP, -x0 * SHARP, -y0 * SHARP); g.lineCap = g.lineJoin = 'round';
    const shade = (what, k, al = 1, y = 0) => { const s = g.createLinearGradient(0, y0, 0, y1); for (let q = 0; q <= 4; q++) s.addColorStop(q / 4, css(landAt(W, lerp(y0, y1, q / 4) + y, what, k), al)); return s; };
    const loops = trace(W, W.mass, x0 - M, y0 - M, x1 + M, y1 + M), rock = loopPath(loops), hollow = y1 > BAND ? trace(W, W.cave, x0 - M, y0 - M, x1 + M, y1 + M) : [];
    // the back wall of the caves
    if (hollow.length) { const back = loopPath(hollow); g.save(); const wall = g.createLinearGradient(0, y0, 0, y1); for (let q = 0; q <= 4; q++) { const y = lerp(y0, y1, q / 4); wall.addColorStop(q / 4, css(blend(blend(landAt(W, y, 'rock', 0), waterAt(y), .3), [16, 30, 84], .42))); } g.fillStyle = wall; g.fill(back); g.clip(back); for (let q = 0; q < 110; q++) { const x = x0 + r() * TILE, y = y0 + r() * TILE; oval(g, x, y, 12 + r() * 30, 5 + r() * 9, css(landAt(W, y, 'rock', r() < .5 ? 1 : 2), .09 + r() * .12), (r() - .5) * .6); }
      for (let q = 0; q < 9; q++) { const x = x0 + r() * TILE, y = y0 + r() * TILE; g.strokeStyle = 'rgba(10,6,34,.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 24, y + 14, x + 20 + r() * 40, y + 44); g.stroke(); } for (const [w, al] of [[90, .06], [64, .08], [42, .1], [22, .14]]) { g.strokeStyle = `rgba(8,10,50,${al})`; g.lineWidth = w; g.stroke(rock); } g.restore(); }
    around(D, 'behind', i, j, o => stamp(g, growth(o.name).p, o.x, o.y, o.s, o.f, o.a));
    // the rock: dark inside, lighter towards its edges, in dabs of thick paint
    if (loops.length) {
      g.save(); g.fillStyle = shade('rock', 0); g.fill(rock); g.clip(rock);
      for (const [w, k, al] of [[230, 1, .1], [200, 1, .11], [172, 1, .12], [146, 1, .14], [122, 1, .16], [98, 1, .18], [76, 1, .2], [58, 2, .12], [42, 2, .16], [26, 2, .22]]) { g.strokeStyle = shade('rock', k, al); g.lineWidth = w; g.stroke(rock); }
      for (let q = 0; q < 210; q++) { const x = x0 + r() * TILE, y = y0 + r() * TILE, d = -clearance(W, x, y); if (d < 2) continue; const [, ny] = d < 90 ? away(W, x, y) : [0, 0], lit = lim(1.5 - d / 52 - ny * .8 + (r() - .5) * .9, 0, 2.9), a = floor(lit), col = blend(landAt(W, y, 'rock', a), landAt(W, y, 'rock', min(3, a + 1)), lit - a), s = d < 60 ? 5 + r() * 9 : 9 + r() * 17; oval(g, x, y, s * 1.35, s * .62, css(col, .32 + r() * .25), (noise(x / 160, y / 160, 5) - .5) * 1.6); }
      for (let q = 0; q < 12; q++) { const x = x0 + r() * TILE, y = y0 + r() * TILE, d = -clearance(W, x, y); if (d < 26) continue; const s = 4 + r() * 8; oval(g, x + 1.5, y + 2, s * 1.2, s * .85, css(landAt(W, y, 'rock', 2), .6), .2); oval(g, x, y, s * 1.1, s * .78, css(blend(landAt(W, y, 'rock', 0), [10, 4, 30], .45), .85), .2); }
      // layers in the stone, and small corals growing on the face of it, a little dimmer than the ones on top
      for (let q = 0; q < 7; q++) { const y = y0 + (q + r() * .6) * TILE / 7, k = r() < .5; g.strokeStyle = css(landAt(W, y, 'rock', k ? 2 : 0), k ? .2 : .3); g.lineWidth = 2 + r() * 5; g.beginPath(); for (let x = x0 - 20; x <= x1 + 20; x += 24) g.lineTo(x, y + 26 * (noise(x / 150, y0 / 90 + q, 31) - .5) * 2); g.stroke(); }
      around(D, 'face', i, j, ({ x, y, s, name, f, a }) => { oval(g, x + 3, y + 3, 50 * s, 15 * s, css(blend(landAt(W, y, 'rock', 0), [20, 10, 60], .55), .5)); g.globalAlpha = .84; stamp(g, growth(name).p, x, y + 5 * s, s, f, a); g.globalAlpha = 1; for (let e = -2; e < 3; e++) oval(g, x + e * 17 * s, y + 6 * s, 15 * s, 7 * s, css(landAt(W, y, 'rock', 1), .95), e * .1); });
      // what grows over its sides and under it
      for (const l of loops) for (let q = 0; q < l.length; q++) { const [x, y] = l[q], h = hash(round(x), round(y), 3), h2 = hash(round(x), round(y), 4); if (x < x0 - 40 || x > x1 + 40 || y < y0 - 40 || y > y1 + 40) continue; const b = l[(q + 1) % l.length], up = -(b[0] - x) < -12; if (h > (up ? .1 : .3)) continue; const col = landAt(W, y, 'crust', floor(h2 * 4)), [nx, ny] = away(W, x, y), q2 = random(round(x * 7 + y)); const flatly = h2 > .5; for (let e = 0; e < (flatly ? 5 : 9); e++) { const ex = x - nx * (4 + q2() * 22) + (q2() - .5) * 40, ey = y - ny * (4 + q2() * 22) + (q2() - .5) * 40, s = 2.5 + q2() * 5; if (flatly) { const w = 9 + q2() * 9, a = atan2(ny, nx) + PI / 2; oval(g, ex + 1, ey + 1.5, w, s, css(blend(col, [30, 10, 50], .45), .6), a); oval(g, ex, ey, w, s * .9, css(col, .85), a); oval(g, ex - nx, ey - ny - 1, w * .7, s * .35, css(blend(col, [255, 255, 245], .5), .7), a); continue; } circle(g, ex + 1, ey + 1.5, s, css(blend(col, [30, 10, 50], .5), .7)); circle(g, ex, ey, s, css(col, .95)); circle(g, ex - s * .3, ey - s * .3, s * .42, css(blend(col, [255, 255, 245], .6), .85)); } }
      g.restore();
      // a dark line under it all, a light one along the tops
      g.strokeStyle = shade('rock', 0, .5); g.lineWidth = 2.5; g.stroke(rock);
      // and sand, or whatever else has settled on top, in the hollows
      for (const run of stretches(loops, (nx, ny) => ny < -.52)) { if (run.length < 3) continue; const wob = q => 10 + 15 * noise(q[0] / 34, q[1] / 34, 8), line2 = (pts, go) => { pts.forEach((p, k) => { const q = pts[k + 1] || p; k || go ? g.quadraticCurveTo(...p, ...mid(p, q)) : g.moveTo(...p); }); };
        const taper = (k, n) => min(1, min(k, n - 1 - k) / 2.2), top = run.map((p, k) => [p[0], p[1] - 4 * taper(k, run.length)]), low = k2 => run.map((p, k) => [p[0], p[1] + wob(p) * k2 * taper(k, run.length)]).reverse();
        for (const [k2, c2, al] of [[1.5, 0, .75], [1, 1, 1], [.38, 2, .95]]) { g.fillStyle = shade('cap', c2, al); g.beginPath(); line2(top, false); line2(low(k2), true); g.closePath(); g.fill(); }
        for (const p of run) { const h = hash(round(p[0]), round(p[1]), 12); circle(g, p[0] + h * 16 - 8, p[1] + 4 + h * 5, 1.2 + h, shade('cap', h < .5 ? 0 : 2, .8)); } }
      // little things hanging down
      for (const run of stretches(loops, (nx, ny) => ny > .6)) for (const [x, y] of run) { const h = hash(round(x), round(y), 21); if (h > .26) continue; const col = landAt(W, y, 'crust', floor(h * 15)), n = 1 + floor(h * 14); for (let e = 0; e < n; e++) { const a = x + (e - n / 2) * 6, len = 9 + hash(round(x), e, 22) * 24; line(g, css(blend(col, [20, 10, 50], .35), .9), 4, [a, y - 4], [a + 2, y + len * .6], [a - 1, y + len]); circle(g, a - 1, y + len, 2.6, css(blend(col, [255, 255, 240], .45))); } }
    }
    around(D, 'still', i, j, o => { stamp(g, growth(o.name).p, o.x, o.y, o.s, o.f, o.a); const w = growth(o.name).p.w * .3 * o.s; for (let e = -2; e < 3; e++) oval(g, o.x + e * w * .42, o.y + 3 * o.s + e * tan(o.a) * w * .42, w * .42, 7 * o.s, css(landAt(W, o.y, 'cap', e % 2 ? 1 : 2), .96), o.a); }); return c;
  }

  // the lights at night of everything painted into a tile, on a small picture of its own
  const DIM = .3;
  function paintLights(D, i, j) {
    const list = []; around(D, 'lit', i, j, o => { const q = growth(o.name).lit; if (q && abs(o.x - (i + .5) * TILE) < TILE / 2 + 210 && o.y > j * TILE - 40 && o.y < (j + 1) * TILE + 210) list.push([o, q]); }); if (!list.length) return null;
    const c = canvas(TILE * DIM, TILE * DIM), g = c.getContext('2d'); g.scale(DIM, DIM); g.translate(-i * TILE, -j * TILE); g.globalCompositeOperation = 'lighter'; for (const [o, q] of list) { g.globalAlpha = (o.y > BAND * 4 ? .95 : .8) * (o.dim || 1); stamp(g, q, o.x, o.y, o.s, o.f, o.a); } return c;
  }

  /* ---------- far off ---------- shapes in the haze, two lines of them for each layer, and repeating */
  const FARS = [{ p: .3, up: .62, res: .25, tint: .16 }, { p: .56, up: .8, res: .34, tint: .34 }], WIDE = 1700, TALL = 640;
  const WATER = [[0, '#93f0dc'], [260, '#5fdcd6'], [800, '#3cbfd9'], [1700, '#35a5de'], [2800, '#4494e8'], [3900, '#5f86ee'], [4800, '#8a7cf0']].map(([y, c]) => [y, rgb(c)]);
  const waterAt = y => { let i = 0; while (i < WATER.length - 2 && WATER[i + 1][0] < y) i++; return blend(WATER[i][1], WATER[i + 1][1], lim((y - WATER[i][0]) / (WATER[i + 1][0] - WATER[i][0]), 0, 1)); };
  // late and early the top of the water turns rose and gold
  const DUSK = [[0, '#ffbf92'], [200, '#f79aa6'], [520, '#b58ad0'], [1000, '#7390de'], [1500, '#4a9fe0']].map(([y, c]) => [y, rgb(c)]), DAWN = [[0, '#ffeeb0'], [330, '#c8f0c4'], [800, '#6fd0d4'], [1500, '#48a8dc']].map(([y, c]) => [y, rgb(c)]);
  const down3 = (list, y) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] < y) i++; return blend(list[i][1], list[i + 1][1], lim((y - list[i][0]) / (list[i + 1][0] - list[i][0]), 0, 1)); };
  const waterNow = (s, y) => { const k = 1 - ease((y - 900) / 900), c = waterAt(y); return k <= 0 ? c : blend(blend(c, down3(DAWN, y), s.dawn * .7 * k), down3(DUSK, y), s.sunset * .85 * k); };
  function paintFar(band, k) {
    const L = FARS[k], name = BANDS[band], r = random(band * 17 + k * 5 + 2), c = canvas(WIDE * L.res, TALL * L.res), g = c.getContext('2d'); g.scale(L.res, L.res); g.lineCap = g.lineJoin = 'round';
    const twice = (x, paint) => { for (const o of [-WIDE, 0, WIDE]) { g.save(); g.translate(x + o, 0); paint(); g.restore(); } }, ground = q => TALL - 120 - 50 * sin(q / WIDE * TAU * 2 + k) - 26 * sin(q / WIDE * TAU * 5 + band);
    g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, TALL); for (let x = 0; x <= WIDE; x += 20) g.lineTo(x, ground(x)); g.lineTo(WIDE, TALL); g.fill();
    const grown = (what, x, s) => { const q = random(floor(x)), paint = GROWS[what]; twice(x, () => { g.translate(0, ground(x) + 8); g.scale(s, s); paint(g, random(floor(x)), ['#000', '#000', '#000', '#000'], [], 3); }); };
    const spire = (x, h, w) => twice(x, () => { const b = ground(x) + 30; g.beginPath(); g.moveTo(-w, b); g.bezierCurveTo(-w * .7, b - h * .4, -w * .5, b - h * .7, -w * .28, b - h); g.quadraticCurveTo(0, b - h * 1.1, w * .25, b - h * .95); g.bezierCurveTo(w * .34, b - h * .66, w * .8, b - h * .4, w, b); g.fill(); });
    const arch = (x, h, w) => twice(x, () => { const b = ground(x) + 30; g.beginPath(); g.moveTo(-w, b); g.bezierCurveTo(-w * 1.05, b - h * 1.3, w * 1.05, b - h * 1.35, w, b); g.lineTo(w * .55, b); g.bezierCurveTo(w * .6, b - h * .75, -w * .5, b - h * .8, -w * .52, b); g.fill(); });
    if (name === 'kelp') for (let i = 0; i < 20; i++) { const x = (i + r() * .7) * WIDE / 20, h = 280 + r() * 300, b = ground(x); twice(x, () => { g.lineWidth = 7; g.beginPath(); for (let u = 0; u <= 1; u += .05) g.lineTo(18 * sin(u * 5 + i) * u, b + 10 - u * h); g.stroke(); for (let u = .1; u < 1; u += .07) { const s = round(u / .07) % 2 ? 1 : -1, X = 18 * sin(u * 5 + i) * u, Y = b + 10 - u * h; oval(g, X + s * 30, Y - 13, 34 * (1.1 - u * .4), 9, '#000', -s * .42); } }); }
    else if (name === 'wall') { for (let i = 0; i < 4; i++) { const x = (i + .2 + r() * .5) * WIDE / 4; r() < .6 ? arch(x, 260 + r() * 130, 170 + r() * 50) : spire(x, 420, 130); } for (let i = 0; i < 9; i++) grown(['fan', 'tubes', 'fingers', 'table'][i % 4], (i + r() * .6) * WIDE / 9, 1 + r() * .7); }
    else if (name === 'blue' || name === 'deep') { for (let i = 0; i < 7; i++) spire((i + r() * .7) * WIDE / 7, 170 + r() * 330, 60 + r() * 60); for (let i = 0; i < 7; i++) grown(name === 'blue' ? ['table', 'fan', 'stag'][i % 3] : ['tubes', 'whip', 'stag'][i % 3], (i + r() * .6) * WIDE / 7, .9 + r() * .7); }
    else if (name === 'grotto') { for (let i = 0; i < 13; i++) grown(['crystal', 'lamps', 'crystal', 'tubes'][i % 4], (i + r() * .6) * WIDE / 13, 1.1 + r() * 1.5); arch(WIDE * .5, 420, 260); }
    else for (let i = 0; i < 15; i++) grown(['stag', 'table', 'brain', 'fan', 'tubes', 'leaves', 'fingers'][(i * 3 + k) % 7], (i + r() * .6) * WIDE / 15, 1 + r() * 1.1);
    const hue = y => css(blend(waterAt(band * BAND + y), rgb('#0b4f8c'), L.tint)); g.globalCompositeOperation = 'source-in'; g.fillStyle = down(g, 0, TALL, hue(100), hue(450), hue(800)); g.fillRect(0, 0, WIDE, TALL);
    g.globalCompositeOperation = 'destination-in'; const s = g.createLinearGradient(0, 0, 0, TALL); s.addColorStop(0, 'rgba(0,0,0,.75)'); s.addColorStop(.72, 'rgba(0,0,0,.9)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, WIDE, TALL); return c;
  }

  /* ---------- the light of the day ---------- p is the time: 0 early morning, .25 noon, .5 sunset, .62 to .9 night */
  const keyed = (list, p) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] < p) i++; const [a, x] = list[i], [b, y] = list[i + 1]; return blend(x, y, ease((p - a) / (b - a))); };
  const SEA_LIGHT = [[0, [1, .86, .68]], [.12, [1, .97, .9]], [.24, [1, 1, 1]], [.4, [1, .98, .92]], [.5, [1, .74, .7]], [.57, [.72, .5, .7]], [.66, [.25, .36, .7]], [.88, [.25, .37, .7]], [.95, [.66, .52, .66]], [1, [1, .86, .68]]];
  const AIR_LIGHT = [[0, [1, .88, .74]], [.14, [1, 1, 1]], [.4, [1, .98, .94]], [.5, [1, .76, .62]], [.57, [.8, .55, .66]], [.66, [.44, .48, .76]], [.88, [.44, .5, .78]], [.95, [.8, .64, .72]], [1, [1, .88, .74]]];
  const nightAt = p => p < .5 ? 0 : p < .66 ? ease((p - .53) / .13) : p < .88 ? 1 : 1 - ease((p - .88) / .1), sunsetAt = p => ease((p - .4) / .1) * (1 - ease((p - .55) / .09)), dawnAt = p => p > .9 ? ease((p - .9) / .08) : 1 - ease(p / .13);
  // the colour of the light y down, at time p: red goes first, then green
  function lightAt(y, sea) { const d = max(0, y - 620), k = 1 - .5 * ease((y - 1900) / 2600); return [max(.085, sea[0] * exp(-d / 1150) * k), max(.14, sea[1] * exp(-d / 2700) * k), max(.33, sea[2] * exp(-d / 6800) * k)]; }
  // the skies, as thin strips: morning, noon, sunset, night. Brighter than they'll look, as the light of the hour is put over them too
  const skyStrip = (...cols) => { const c = canvas(2, 128), g = c.getContext('2d'); g.fillStyle = down(g, 0, 128, ...cols); g.fillRect(0, 0, 2, 128); return c; };
  function skyPics() { return {
    strips: [skyStrip('#8fc9f2', '#c9e2ee', '#ffe3b4', '#ffc88e'), skyStrip('#3f9fe8', '#7cc8f4', '#c8ecf6', '#eefaf0'), skyStrip('#6a62c0', '#d988b8', '#ffb37c', '#ffe08a'), skyStrip('#1a2468', '#2b3f92', '#4f6cc0', '#8ea6de')],
    sun: pic(300, 300, g => { haze(g, 0, 0, 150, '#fff3c0', .8); circle(g, 0, 0, 40, '#fffdf0'); }, 150, 150, .7), moon: pic(300, 300, g => { haze(g, 0, 0, 150, '#dfe9ff', .55); circle(g, 0, 0, 36, '#fffef4'); for (const [x, y, q] of [[-10, -8, 8], [12, 6, 6], [-4, 15, 5], [14, -14, 4]]) circle(g, x, y, q, '#e9eaf2'); }, 150, 150, .9),
    stars: pic(1400, 330, g => { const r = random(12); for (let i = 0; i < 130; i++) { const s = .8 + r() * r() * 2.4, x = r() * 1400, y = r() * 320, c = ['#ffffff', '#ffe9c4', '#cfe2ff'][i % 3]; circle(g, x, y, s, c); if (s > 2) haze(g, x, y, 13, c, .5); } for (let i = 0; i < 60; i++) { const x = r() * 1400; haze(g, x, 60 + x * .12 + (r() - .5) * 60, 46, '#aebcff', .05); } }, 0, 0, .62),
    clouds: [3, 8].map(seed => pic(420, 130, g => { const r = random(seed), list = Array.from({ length: 15 }, (_, i) => [(i - 7) * 23 + r() * 20, 24 - (7 - abs(i - 7)) * 7 - r() * 16, 20 + r() * 20]); for (const [dx, dy, c, k] of [[0, 8, 'rgba(190,205,232,.9)', 1], [0, 0, '#ffffff', .96]]) for (const [x, y, q] of list) circle(g, x + dx, y + dy, q * k, c); g.globalCompositeOperation = 'destination-in'; g.fillStyle = down(g, -50, 62, '#000', '#000', 'rgba(0,0,0,0)'); g.fillRect(-210, -66, 420, 130); }, 210, 66, .7)),
    island: pic(1500, 330, g => {   // steep green ridges, a beach, palms and a house with a lamp in the window
      const ridge = (pts, cols, folds) => { const p = new Path2D(); p.moveTo(pts[0][0], 330); for (const q of pts) p.lineTo(...q); p.lineTo(pts[pts.length - 1][0], 330); p.closePath(); g.fillStyle = down(g, 60, 320, ...cols); g.fill(p); g.save(); g.clip(p); const r = random(folds); for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) { const u = r(), x = lerp(pts[i][0], pts[i + 1][0], u), y = lerp(pts[i][1], pts[i + 1][1], u), s = r() < .5 ? 1 : -1; g.strokeStyle = k % 2 ? 'rgba(20,60,60,.2)' : 'rgba(240,255,190,.2)'; g.lineWidth = 4 + r() * 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 12, y + 60, x + s * (30 + r() * 30), y + 190); g.stroke(); } g.restore(); };
      ridge([[330, 300], [410, 214], [470, 190], [540, 120], [600, 92], [640, 118], [700, 84], [750, 130], [820, 160], [900, 226], [980, 246], [1090, 312]], ['#7fb6a4', '#8cc4a8', '#b9dcc0'], 2); ridge([[60, 310], [140, 250], [190, 190], [250, 140], [290, 108], [330, 146], [390, 176], [450, 232], [560, 262], [680, 306]], ['#4f9a72', '#68b47c', '#a4d494'], 5);
      dabs(g, path('M30 330 C90 282 200 288 330 296 C470 290 560 300 700 318 L760 330 Z'), ['#2f7a4c', '#4fa556', '#8fcf6a', '#d6f08e'], 3, [30, 282, 760, 330], 150, 13); g.fillStyle = '#ffe9bd'; g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(200, 310, 420, 318); g.quadraticCurveTo(640, 314, 860, 330); g.fill();
      const house = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#b9794a'; g.fillRect(-26, -26, 52, 26); g.fillStyle = '#8c5836'; g.fillRect(-26, -26, 52, 4); g.fillStyle = '#ffe28a'; g.fillRect(-17, -19, 12, 12); g.fillRect(6, -19, 12, 19); g.fillStyle = '#d6b26a'; g.beginPath(); g.moveTo(-36, -24); g.lineTo(-10, -50); g.lineTo(12, -50); g.lineTo(37, -24); g.fill(); g.strokeStyle = 'rgba(120,80,30,.5)'; g.lineWidth = 1.5; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(i * 3, -49); g.lineTo(i * 10, -25); g.stroke(); } g.restore(); }; house(300, 318, 1); house(392, 319, .8);
      for (const [x, y, h, lean] of [[180, 320, 92, 24], [214, 320, 70, -14], [248, 318, 104, 12], [452, 320, 84, -20], [480, 322, 64, 16], [540, 322, 78, 20], [350, 322, 62, -12]]) palm(g, x, y, h, lean);
    }, 0, 322, .7),
  }; }
  // a big one close by, with feathery leaves
  function tallPalm(g, x, y, h, lean, s, seed) {
    const X = x + lean, Y = y - h, r = random(seed), at = u => [lerp(lerp(x, x + lean * .1, u), lerp(x + lean * .1, X, u), u), lerp(lerp(y, y - h * .6, u), lerp(y - h * .6, Y, u), u)];
    for (const [w, c, o] of [[15, '#5a3a2c', 2], [11, '#94684a', 0], [3.5, '#d3a679', -3]]) for (let i = 0; i < 24; i++) { g.strokeStyle = c; g.lineWidth = w * s * (1.25 - i / 48); g.beginPath(); g.moveTo(at(i / 24)[0] + o, at(i / 24)[1]); g.lineTo(at((i + 1) / 24)[0] + o, at((i + 1) / 24)[1]); g.stroke(); } for (let i = 1; i < 22; i++) { const [a, b] = at(i / 22); line(g, 'rgba(60,34,26,.45)', 2, [a - 7 * s, b + 2], [a, b + 5], [a + 7 * s, b + 1]); }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 8; i++) { const a = -PI * 1.12 + i * PI * 1.24 / 7 + (r() - .5) * .16 + pass * .1, l = (118 + r() * 34) * s, tx = X + cos(a) * l, ty = Y + sin(a) * l * .55 + l * .42, mx = X + cos(a) * l * .55, my = Y + sin(a) * l * .8 - 16 * s, p = u => [(1 - u) ** 2 * X + 2 * u * (1 - u) * mx + u * u * tx, (1 - u) ** 2 * Y + 2 * u * (1 - u) * my + u * u * ty], [dark, light] = pass ? ['#3c8f52', '#a4d870'] : ['#235c46', '#3c8a55'];
      for (let k = 2; k < 27; k++) { const u = k / 27, [a1, b1] = p(u), [a2, b2] = p(min(1, u + .05)), d = atan2(b2 - b1, a2 - a1), q = 34 * s * sin(PI * min(1, .14 + u * .86)) + 5; for (const e of [-1, 1]) { const t = d + e * (1.05 - u * .45), wilt = .22 * q; g.strokeStyle = mix(dark, light, k % 3 / 3 + (e < 0 ? .2 : 0)); g.lineWidth = 4.2 * s; g.beginPath(); g.moveTo(a1, b1); g.quadraticCurveTo(a1 + cos(t) * q * .6, b1 + sin(t) * q * .6, a1 + cos(t) * q, b1 + sin(t) * q + wilt); g.stroke(); } } line(g, pass ? '#d8ec9a' : '#4f9a5c', 2.4 * s, [X, Y], [mx, my], [tx, ty]); }
    for (const [a, b] of [[-9, 9], [8, 11], [0, 15]]) circle(g, X + a * s, Y + b * s, 9 * s, roundly(g, X + a * s, Y + b * s, 9 * s, '#c08a58', '#7c4c2c', '#40261a'));
  }
  function palm(g, x, y, h, lean, s = 1) {
    const X = x + lean, Y = y - h; for (const [w, c, o] of [[6.5 * s, '#6b452f', .8], [4 * s, '#a9784c', -.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + lean * .1 + o, y - h * .6, X + o, Y); g.stroke(); }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 7; i++) { const a = -PI * 1.08 + i * PI * 1.16 / 6 + pass * .2, l = (34 + (i % 3) * 5) * s * (h / 90 + .25), tx = X + cos(a) * l, ty = Y + sin(a) * l * .6 + l * .42; g.fillStyle = pass ? '#5fb356' : '#2f7d4a'; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + cos(a) * l * .55, Y + sin(a) * l * .9 - 5 * s, tx, ty); g.quadraticCurveTo(X + cos(a) * l * .5, Y + sin(a) * l * .55 + 7 * s, X, Y); g.fill(); } circle(g, X - 3 * s, Y + 4 * s, 3.4 * s, '#7c4c2c'); circle(g, X + 3 * s, Y + 5 * s, 3.4 * s, '#8f5a34');
  }

  /* ================= words, sounds and music ================= */
  // words one at a time, never cutting one off. much: 1 now and then, 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s) return; const now = s.t; if (much < 3 && now - (s.words[k] ?? -99) < (much === 1 ? 13 : 7)) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    if (much === 1 && now - (s.spoke ?? -99) < 2.5) return; s.words[k] = s.spoke = now; const talk = s.talking = { until: now + 3, k }; s.later.push(() => Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .12); }));
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 2.5) word(n.k, n.much); } }
  const hiss = random(1), fall = (t, d) => exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = (t, a = 200) => min(1, t * a), soft = q => { let low = 0; return () => low += ((hiss() * 2 - 1) - low) * q; };
  const FIVE = [0, 2, 4, 7, 9], up5 = (f, i) => f * 2 ** ((FIVE[i % 5] + 12 * floor(i / 5)) / 12);
  const pluck = f => t => .5 * on(t, 400) * (tone(f, t) * fall(t, 4.2) + .42 * tone(f * 2.003, t) * fall(t, 6.5) + .22 * tone(f * 3.01, t) * fall(t, 10) + .1 * tone(f * 5.02, t) * fall(t, 20)) * min(1, (1.3 - t) * 6);
  const glassy = f => t => .3 * min(1, t * 5) * (sin(TAU * f * t + .6 * sin(TAU * f * 2.01 * t) * fall(t, 1.6)) + .35 * tone(f * 2.004, t) * fall(t, 1.2)) * fall(t, 1.15) * min(1, (2.6 - t) * 2.5);
  const run = (f, list, gap, d, len) => t => list.reduce((v, n, i) => { const u = t - i * gap; return u < 0 ? v : v + .26 * on(u, 300) * (tone(f * 2 ** (n / 12), u) + .3 * tone(f * 2 ** (n / 12) * 3, u) * fall(u, 6)) * fall(u, d); }, 0) * min(1, (len - t) * 8);
  const SOUNDS = {   // [seconds, wave, volume]
    bub: [.3, t => .34 * sin(TAU * (380 + 1500 * t) * t) * fall(t, 17) * on(t, 90), .22], bub2: [.34, t => .34 * sin(TAU * (270 + 1100 * t) * t) * fall(t, 14) * on(t, 90), .22], breath: [.9, (() => { const q = soft(.2); return t => q() * .9 * sin(PI * t / .9) ** 2; })(), .12], pop: [.16, t => .5 * sin(TAU * (520 + 2600 * t) * t) * fall(t, 26), .3],
    shell: [.9, run(784, [0, 4, 7], .06, 6, .9), .42], green: [.7, run(523, [0, 7], .07, 7, .7), .42], pearl: [1.6, run(659, [0, 4, 7, 12, 16], .085, 3.6, 1.6), .48], special: [2, run(587, [0, 4, 9, 12, 16, 21], .1, 3, 2), .5],
    knock1: [.28, t => .8 * on(t, 500) * (tone(300, t) * fall(t, 26) + .5 * tone(740, t) * fall(t, 44)), .6], knock2: [.3, t => .8 * on(t, 500) * (tone(370, t) * fall(t, 24) + .5 * tone(910, t) * fall(t, 40)), .6], knock3: [.6, t => .6 * on(t, 500) * (tone(460, t) * fall(t, 14) + .5 * tone(1130, t) * fall(t, 30)) + .12 * sin(TAU * (90 + 160 * t) * t) * sin(PI * t / .6), .6],
    snip: [.16, t => .5 * (hiss() * 2 - 1) * (fall(t, 60) + (t > .06 ? .9 * fall(t - .06, 55) : 0)) + .18 * tone(2600 - 5000 * t, t) * fall(t, 40), .34], plop: [.35, t => .5 * sin(TAU * (420 - 620 * t) * t) * fall(t, 11) * on(t, 120), .36], click: [.12, t => .5 * on(t, 900) * (tone(1900, t) + .5 * tone(900, t)) * fall(t, 70), .36],
    splash: [1, (() => { const q = soft(.45); return t => q() * 1.1 * on(t, 60) * fall(t, 4.6) + .16 * sin(TAU * (240 + 420 * t) * t) * fall(t, 9); })(), .55], gasp: [1, (() => { const q = soft(.55); return t => q() * .9 * (t < .55 ? (t / .55) ** 2 : fall(t - .55, 9)) * (.75 + .25 * sin(TAU * 24 * t)); })(), .5], whoosh: [1.6, (() => { const q = soft(.12); return t => q() * 2.1 * sin(PI * min(1, t / 1.6)) + .1 * sin(TAU * (160 + 190 * t) * t) * sin(PI * t / 1.6); })(), .5],
    ouch: [.5, t => .5 * on(t) * sin(TAU * (330 * t - 190 * t * t) + 2 * sin(TAU * 15 * t)) * fall(t, 6), .5], sting: [.45, t => .28 * on(t) * sin(TAU * 620 * t + 3.4 * sin(TAU * 74 * t)) * fall(t, 8), .42], warn: [.4, t => .3 * on(t, 40) * sin(TAU * (150 + 60 * sin(TAU * 9 * t)) * t) * sin(PI * t / .4), .4], air: [.8, run(440, [0, 4, 7, 12], .1, 7, .8), .3], full: [.5, run(330, [4, 0], .16, 8, .5), .42], lead: [.7, run(988, [0, 5], .12, 8, .7), .22],
    hooray: [2.2, run(523, [0, 4, 7, 12, 7, 12, 16], .12, 2.8, 2.2), .5], wash: [3.2, (() => { const q = soft(.05), q2 = soft(.3); return t => (q() * 2.4 + q2() * .25) * sin(PI * t / 3.2) ** 2; })(), .16], whale: [3.4, t => .3 * sin(TAU * (118 * t + 26 * t * t - 6.4 * t * t * t) + .8 * sin(TAU * 4.2 * t)) * sin(PI * t / 3.4) ** 1.2 + .1 * sin(TAU * (236 * t + 52 * t * t - 12.8 * t * t * t)) * sin(PI * t / 3.4) ** 2, .3], fire: [1.2, t => (hiss() < .004 ? .9 : 0) * (hiss() * 2 - 1) + .03 * (hiss() * 2 - 1) * sin(PI * t / 1.2), .3],
  };
  for (let i = 0; i < 9; i++) { SOUNDS['count' + i] = [.5, t => .5 * on(t, 500) * (tone(up5(392, i), t) + .3 * tone(up5(392, i) * 3, t) * fall(t, 12)) * fall(t, 7.5) * min(1, (.5 - t) * 10), .36]; if (i < 8) SOUNDS['sun' + i] = [1.3, pluck(up5(294, i)), .2]; if (i < 6) SOUNDS['deep' + i] = [2.6, glassy(up5(147, i + 1)), .2]; }
  const MUSICAL = /^(sun|deep|wash|whale)\d?$/;
  function sound(k, loud = 1) { const s = st; if (!s || s.silent || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; s.later.push(() => playNow('diver' + k, secs, wave, vol * loud)); }
  /* Our own tune: short phrases on five notes, with long rests. In the sun they're plucked; the deeper or later it is, the more of them are slow glassy
     tones, further apart. null is a rest of a beat */
  const PHRASES = [[2, null, 3, 4, null, 2], [4, 5, null, 3, 2], [0, 2, null, 4, null, null, 3], [5, null, 4, 2, null, 0], [3, 4, 5, null, 7, null, 5], [2, 0, null, 2, 3]];
  function music(s) {
    if (s.t < s.noteAt) return; const calm = max(s.night, ease((s.me.y - 1500) / 1700)), glassNow = s.rnd() < calm; if (!s.tune || s.tune.i >= s.tune.notes.length) { s.tune = { i: 0, notes: PHRASES[floor(s.rnd() * PHRASES.length)] }; s.noteAt = s.t + 2.6 + s.rnd() * 3 + calm * 2.5; if (s.me.y < 700 && s.rnd() < .6) sound('wash'); return; }
    const n = s.tune.notes[s.tune.i++]; if (n !== null) { if (glassNow) sound('deep' + min(5, n), .9); else { sound('sun' + n, .9); if (s.tune.i === 1 && n > 1) sound('sun0', .5); } } s.noteAt = s.t + (glassNow ? 1.05 : .52);
  }

  /* ================= playing ================= */
  const DAY = 240, VIEW = 800;                     // seconds in a day, and how many units fit down the screen
  const load = s => s.bag.reduce((n, b) => n + KINDS[b.kind].size, 0), key = b => b.kind === 'pearl' ? 'pearl ' + b.c : b.kind;
  const have = (s, kind) => (s.boxed[kind] || 0) + s.bag.filter(b => b.kind === kind).length, still = (s, kind) => max(0, (s.W.want[kind] || 0) - have(s, kind));
  const toWorld = (s, x, y) => [s.view.l + x / s.view.k, s.view.t + y / s.view.k], toScreen = (s, x, y) => [(x - s.view.l) * s.view.k, (y - s.view.t) * s.view.k];
  const bit = (s, kind, x, y, vx, vy, life, size, rise = 0, c) => { if (s.bits.length < (s.plain ? 70 : 150)) s.bits.push({ kind, x, y, vx, vy, life, size, rise, c, t: 0, a: s.rnd() * 6 }); };
  const burst = (s, kind, x, y, n, speed, size, life, rise = 0) => { for (let i = 0; i < n; i++) { const a = s.rnd() * TAU, v = speed * (.3 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * v, sin(a) * v, life * (.6 + s.rnd() * .6), size * (.5 + s.rnd() * .8), rise); } };

  /* ---------- fingers ----------
     The newest finger steers. One that was steering before gets it back if it moves while the newer one rests, so a palm doesn't take over.
     On the bag: a tap or a pull lets that thing go. Quick taps are worked out in the next frame (tapAt) */
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    const x = e.clientX - s.left, y = e.clientY - s.top, f = { id: e.pointerId, x, y, x0: x, y0: y, at: performance.now(), moved: s.t, t: s.t, far: 0 }; if (s.state !== 'play') return; s.quiet = 0;
    f.slot = slotAt(s, x, y); s.fingers.set(f.id, f); if (!f.slot) { s.steer = f; s.goal = null; }
  }
  function onMove(e) {
    const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; const x = e.clientX - s.left, y = e.clientY - s.top, d = hypot(x - f.x, y - f.y); f.x = x; f.y = y; f.far = max(f.far, hypot(x - f.x0, y - f.y0)); if (d > 1.5) f.moved = s.t;
    if (f.slot) { if (f.far > 46 && !f.done) { f.done = true; s.letGo = f.slot; } return; }
    if (s.steer !== f && d > 2 && (!s.steer || s.t - s.steer.moved > .35)) { s.steer = f; s.goal = null; }
  }
  function onUp(e) {
    const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; s.fingers.delete(f.id); const quick = s.t - f.t < .38 && f.far < 26 && e.type === 'pointerup';
    if (f.slot) { if (quick && !f.done) s.letGo = f.slot; return; }
    if (s.steer === f) { s.steer = null; if (quick) s.tapAt = [f.x, f.y]; }   // a palm left down doesn't start steering again by itself
  }
  const letGoAll = s => { s.fingers.clear(); s.steer = null; };

  // everything he can use, and where it is
  function usable(s) { const W = s.W, out = []; for (const t of W.things) if (!t.gone) out.push({ what: 'thing', t, x: t.x, y: t.y - 16 }); for (const c of W.clams) if (!c.empty) out.push({ what: 'clam', t: c, x: c.x, y: c.y - 24 }); for (const w of W.weeds) if (!(w.back > 0)) out.push({ what: 'weed', t: w, x: w.x, y: w.y - 40 }); return out; }
  const stand = (s, u) => [u.x, u.what === 'vent' ? u.y - 40 : u.y - 26];   // where he goes to use it
  function goTo(s, x, y, use = null) { const W = s.W, m = s.me; let way = sees(W, m.x, m.y, x, y, R - 6) ? [[x, y]] : wayTo(W, m.x, m.y, x, y); if (!way) way = [[x, y]]; else if (way.length > 1) way = way.slice(1); s.goal = { way, i: 0, use, t: 0, near: 1e9, last: s.t }; }
  function tapped(s, sx, sy) {
    const [x, y] = toWorld(s, sx, sy), m = s.me; let best = null, d = 100; for (const u of usable(s)) { const e = hypot(u.x - x, u.y - y); if (e < d) { d = e; best = u; } }
    if (best && best.what === 'clam' && hypot(best.x - m.x, best.y - m.y) < REACH + 20) { knock(s, best.t); return; }
    if (best) { best.t.shine = 1; goTo(s, ...stand(s, best), best); return; }
    for (const v of s.W.vents) if (hypot(v.x - x, v.y - 70 - y) < 110) { goTo(s, v.x, v.y - 90); return; }
    if (y < 30 && abs(x - s.boat.x) < 290) { goTo(s, s.boat.x + 190, 24); return; }
    for (const a of s.friends) if (hypot(a.x - x, a.y - y) < (a.r || 80)) { a.hello = 1; if (a.kind === 'turtle') word('turtle', 2); burst(s, 'spark', a.x, a.y, 5, 90, .5, .7); sound('lead'); break; }
    if (hypot(x - m.x, y - m.y) < 60) { m.spin = max(m.spin, .6); burst(s, 'bubble', m.x, m.y, 6, 80, .5, 1.2, -70); sound('bub'); return; }
    goTo(s, x, max(20, y));
  }

  /* ---------- the bag ---------- */
  function sortBag(s) { s.bag.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.c || '').localeCompare(b.c || '') || a.n - b.n); }
  function pick(s, kind, x, y, c) {
    if (load(s) >= BAG + 2) { if (s.t - (s.fullAt ?? -9) > 3) { s.fullAt = s.t; word('full', 2); sound('full'); s.bagShake = 1; } return false; }
    const [sx, sy] = toScreen(s, x, y); s.bag.push({ kind, c, n: s.found++, from: [sx, sy], t: 0 }); sortBag(s); s.quiet = 0; s.me.reach = 1; s.led = null; s.near = null;
    burst(s, 'spark', x, y, 7, 110, .6, .8); sound(kind === 'pearl' ? 'pearl' : SPECIAL.includes(kind) ? 'special' : kind === 'ribbon' || kind === 'grapes' ? 'green' : 'shell');
    if (kind === 'pearl') word('pearl', 3); else if (SPECIAL.includes(kind)) word('wow', 3); else if (kind === 'coconut') word('coconut', 2); else if (isShell(kind)) word('shell');
    if (load(s) > BAG) { s.spillIn = 1.6; word('full', 2); s.bagShake = 1; sound('full'); } return true;
  }
  // one thing out of the bag, to sink slowly to the sea floor
  function drop(s, b, wait = 5) { const i = s.bag.indexOf(b); if (i < 0) return; s.bag.splice(i, 1); const m = s.me; s.W.things.push({ kind: b.kind, c: b.c, x: m.x - cos(m.h) * 14, y: m.y + 30, a: 0, sink: 1, wait, ph: s.rnd() * 9, loose: 1 }); burst(s, 'bubble', m.x, m.y + 20, 4, 50, .35, 1, -60); sound('plop'); }
  const spare = s => { const extra = s.bag.filter(b => !s.W.want[b.kind] && !SPECIAL.includes(b.kind) || (s.boxed[b.kind] || 0) + s.bag.filter(q => q.kind === b.kind).length > (s.W.want[b.kind] || 99)); return (extra.length ? extra : s.bag).reduce((a, b) => b.n > a.n ? b : a); };   // what it can best do without
  function things(s, dt) {
    const m = s.me, W = s.W;
    for (const t of W.things) {
      if (t.gone) continue; if (t.wait > 0) t.wait -= dt; if (t.shine > 0) t.shine -= dt;
      if (t.sink) { t.x += sin(s.t * 2.2 + t.ph) * 22 * dt; t.y += 62 * dt; if (clearance(W, t.x, t.y + 4) < 3) { const [nx] = away(W, t.x, t.y); const k = nodeAt(W, t.x, t.y - 40), d = k < 0 ? 0 : hypot((k % W.nw + .5) * N - t.x, (floor(k / W.nw) + .5) * N - t.y + 30); t.y -= 62 * dt; if (d > REACH - 26 && k >= 0) { t.x += lim((k % W.nw + .5) * N - t.x, -90 * dt, 90 * dt); t.y -= 30 * dt; } else if (abs(nx) > .82) { t.x += nx * 46 * dt; t.y += 8 * dt; } else { t.sink = 0; } t.slid = (t.slid || 0) + dt; if (t.slid > 6) t.sink = 0; } t.a = sin(s.t * 2 + t.ph) * .3; }
      if (m.mode === 'swim' && !(t.wait > 0) && load(s) < BAG + 2 && abs(t.x - m.x) < 70 && abs(t.y - 14 - m.y) < 74 && hypot(t.x - m.x, t.y - 14 - m.y) < 70 && pick(s, t.kind, t.x, t.y - 14, t.c)) t.gone = 1;
    }
    for (const c of W.clams) { c.lift = lerp(c.lift || 0, c.empty ? (c.empty > 50 ? 3 : 0) : (c.open || 0), min(1, dt * 7)); if (c.shake > 0) c.shake -= dt; if (c.shine > 0) c.shine -= dt; if (c.empty > 0) { c.empty -= dt; if (c.empty <= 0) c.open = 0; } else if (c.open && c.open < 3 && s.t - c.at > 14) { c.open--; c.at = s.t; } }   // closes again, and in a while there's another pearl
    for (const w of W.weeds) { if (w.back > 0) w.back -= dt; if (w.shake > 0) w.shake -= dt; if (w.shine > 0) w.shine -= dt; w.grow = lerp(w.grow ?? 1, w.back > 0 ? 0 : 1, min(1, dt * (w.back > 0 ? 9 : 1))); }
    if (s.spillIn > 0 && (s.spillIn -= dt) <= 0) { if (load(s) > BAG && m.mode === 'swim') { drop(s, spare(s), 7); s.bagShake = 1; } s.spillIn = load(s) > BAG ? 1.5 : 0; }
    if (s.letGo) { if (m.mode === 'swim' && s.bag.includes(s.letGo)) drop(s, s.letGo); s.letGo = null; }
    if (s.bagShake > 0) s.bagShake -= dt * 1.6; for (const b of s.bag) b.t += dt;
  }
  // a knock on a clam: each one opens it a bit more, and at the third there's the pearl
  function knock(s, c) {
    if (c.empty > 0) return; if (s.t - (c.at ?? -9) < .16) return; if (load(s) >= BAG + 2) { pick(s, 'pearl', c.x, c.y, c.pearl); return; } c.at = s.t; c.open = (c.open || 0) + 1; c.shake = .3; s.quiet = 0; s.me.reach = 1; sound('knock' + min(3, c.open)); burst(s, 'bubble', c.x, c.y - 30, 4 + c.open * 2, 60, .45, 1.1, -70); if (c.open === 1) word('open', 2);
    if (c.open >= 3) s.soon.push({ in: .5, run: () => { if (!(c.empty > 0) && pick(s, 'pearl', c.x, c.y - 26, c.pearl)) c.empty = 54; } });
  }
  function use(s, u) { if (u.what === 'clam') knock(s, u.t); else if (u.what === 'weed') { if (!(u.t.back > 0)) s.snip = { w: u.t, n: 0, in: .1 }; } else u.t.wait = 0; }
  function snipping(s, dt) {
    const q = s.snip; if (!q) return; if (hypot(q.w.x - s.me.x, q.w.y - 40 - s.me.y) > REACH + 50 || s.me.mode !== 'swim') { s.snip = null; return; } if ((q.in -= dt) > 0) return; q.in = .36; q.n++; q.w.shake = .3; s.me.reach = 1; sound('snip'); burst(s, 'leaf', q.w.x, q.w.y - 40, 3, 70, .6, 1.3, 18); if (q.n === 1) word('chop', 2);
    if (q.n >= 3) { s.snip = null; if (pick(s, q.w.kind, q.w.x, q.w.y - 44)) q.w.back = 42; }
  }

  /* ---------- him ---------- */
  function diver(s, dt) {
    const m = s.me, W = s.W; m.reach = max(0, m.reach - dt * 1.7); m.blink -= dt; if (m.blink < -.13) m.blink = 2 + s.rnd() * 3.5; if (s.safe > 0) s.safe -= dt; if (m.ouch > 0) m.ouch -= dt; if (m.spin > 0) m.spin = max(0, m.spin - dt * 1.25);
    if (m.mode === 'ride') return riding(s, dt); if (m.mode === 'gasp') return gasping(s, dt); if (m.mode === 'unload') return unloading(s, dt);
    const slow = 1 - s.L.slow * min(1, load(s) / BAG), top = SPEED * slow; let tx = null, ty = null;
    if (s.steer) { [tx, ty] = toWorld(s, s.steer.x, s.steer.y); if (s.t - s.steer.t > .38 || s.steer.far > 26) s.goal = null; }
    else if (s.goal) { const q = s.goal; q.t += dt; let p = q.way[q.i]; while (q.i < q.way.length - 1 && hypot(p[0] - m.x, p[1] - m.y) < 52) p = q.way[++q.i]; [tx, ty] = p; const d = hypot(tx - m.x, ty - m.y), left = d + (q.way.length - q.i) * 1000; if (left < q.near - 8) { q.near = left; q.last = s.t; }
      const u = q.use, close = u && hypot(u.x - m.x, (u.t.y - (u.what === 'weed' ? 40 : 24)) - m.y) < REACH - 8; if (close) { use(s, u); s.goal = null; s.near = u.t; } else if (q.i === q.way.length - 1 && d < 16 || s.t - q.last > 2.5) { if (u && u.what !== 'thing' && hypot(u.x - m.x, u.y - m.y) < REACH + 46) use(s, u); s.goal = null; } }
    let wx = 0, wy = 0; if (tx !== null) { const dx = tx - m.x, dy = ty - m.y, d = hypot(dx, dy), v = top * min(1, max(0, d - 8) / 100); if (d > 8) { wx = dx / d * v; wy = dy / d * v; } }
    const k = min(1, dt * (tx !== null ? 3.1 : 1.5)); m.vx = lerp(m.vx, wx, k); m.vy = lerp(m.vy, wy, k); if (m.y < 30 && m.vy < 0) m.vy *= 1 - min(1, dt * 8);
    m.x += m.vx * dt; m.y += (m.vy + (tx === null ? sin(s.t * 1.5) * 5 : 0)) * dt; if (m.y < 16) m.y = lerp(m.y, 16, min(1, dt * 9));
    // round the rocks: pushed out softly, and sliding along
    for (let i = 0; i < 2; i++) { const d = clearance(W, m.x, m.y); if (d < R) { const [nx, ny] = away(W, m.x, m.y), into = m.vx * nx + m.vy * ny; m.x += nx * min(R - d, 260 * dt + 2); m.y += ny * min(R - d, 260 * dt + 2); if (into < 0) { m.vx -= nx * into; m.vy -= ny * into; } } } m.x = lim(m.x, 60, W.w - 60); m.y = min(m.y, W.h - 40);
    const v = m.v = hypot(m.vx, m.vy); if (v > 30 && abs(m.vx) > 14) m.dir = m.vx < 0 ? -1 : 1; m.face = lerp(m.face, m.dir, min(1, dt * 9)); const rest = m.y < 46 ? -1.15 : -.34, want = v > 34 ? lim(atan2(m.vy, abs(m.vx) + 1), -1.25, 1.25) : rest; m.tilt = lerp(m.tilt, m.y < 46 && m.vy < 40 ? rest : want, min(1, dt * 4.2)); m.h = m.dir > 0 ? m.tilt : PI - m.tilt; m.kick += dt * (2.2 + v * .034);
    // air
    const before = s.air; if (m.y < 70) { s.air = min(1, s.air + dt * .5); if (before < .98 && s.air >= .98) sound('air'); }
    else { let vent = null; for (const q of W.vents) if (abs(q.x - m.x) < 88 && m.y < q.y + 10 && m.y > q.y - 330) vent = q; if (vent) { s.air = min(1, s.air + dt * .36); vent.used = 1; if (before < .9) word('bubbles', 2); if (before < .98 && s.air >= .98) sound('air'); } else s.air -= dt / s.L.air; }
    if (s.air <= 0) { s.air = 0; ride(s); return; }
    m.breath -= dt * (s.air < .25 ? 1.9 : 1); if (m.breath < 0 && m.y > 60) { m.breath = 2.3; m.puff = 5; if (s.rnd() < .6) sound(s.rnd() < .5 ? 'bub' : 'bub2', .8); } if (m.puff > 0 && (m.puffIn = (m.puffIn || 0) - dt) < 0) { m.puff--; m.puffIn = .09; const [hx, hy] = mouthAt(s); bit(s, 'bubble', hx, hy, m.vx * .3 + (s.rnd() - .5) * 20, -30, 2.6, .22 + s.rnd() * .34, -85); }
    // the torch comes on by itself when it's dark
    const dark = s.darkness > .42; if (dark && !s.lampOn && s.t > .5) { s.lampOn = true; sound('click'); word('light', 2); } else if (!dark && s.lampOn && s.darkness < .3) { s.lampOn = false; sound('click', .6); }
    snipping(s, dt); if (m.y < 84 && abs(s.boat.x + 90 - m.x) < 250 && s.bag.length && s.bag.every(b => b.t > .7) && !(s.steer && s.t - (s.surfaced ?? 0) < .2)) { m.mode = 'unload'; s.tip = { in: .5, n: 0, side: 1 }; s.goal = null; s.snip = null; m.vx = m.vy = 0; }
    if (m.y > 84) s.surfaced = s.t;
  }
  const mouthAt = s => { const m = s.me, c = cos(m.tilt), q = sin(m.tilt); return [m.x + m.dir * (62 * c - 4 * q), m.y + 62 * q + 4 * c]; };
  // out of air, or time to go home: up the way he could have swum, on a stream of bubbles. Nothing can stop it
  function ride(s, home) {
    const m = s.me, pts = wayBack(s.W, s.W.up, m.x, m.y) || [[m.x, m.y], [m.x, 20]], lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    m.mode = 'ride'; s.ride = { pts, lens, d: 0, v: 0, top: lim(lens[lens.length - 1] / 6.5, SPEED * 2, 1700), t: 0, home }; s.goal = s.snip = null; s.air = 0; word(home ? 'dinner' : 'up', 3); sound('whoosh'); burst(s, 'bubble', m.x, m.y, 16, 150, .7, 1.4, -90); while (load(s) > BAG) drop(s, spare(s), 7);
  }
  function riding(s, dt) {
    const q = s.ride, m = s.me, all = q.lens[q.lens.length - 1]; q.t += dt; if (q.t < .45) { m.tilt = lerp(m.tilt, -1.2, dt * 6); m.y += sin(q.t * 40) * .6; return; }
    q.v = min(q.top, q.v + q.top * 1.8 * dt); q.d = min(all, q.d + q.v * dt); let i = 1; while (i < q.lens.length - 1 && q.lens[i] < q.d) i++; const a = q.pts[i - 1], b = q.pts[i], u = lim((q.d - q.lens[i - 1]) / (q.lens[i] - q.lens[i - 1] || 1), 0, 1), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u), dx = x - m.x, dy = y - m.y;
    const k0 = min(1, .12 + (q.t - .45) * 2); m.x = lerp(m.x, x, k0); m.y = lerp(m.y, y, k0); m.vx = lerp(m.vx, dx / dt * .3, .2); m.vy = lerp(m.vy, dy / dt * .3, .2); if (abs(dx) > 1.5) m.dir = dx < 0 ? -1 : 1; m.face = lerp(m.face, m.dir, min(1, dt * 9)); m.tilt = lerp(m.tilt, lim(atan2(dy, abs(dx) + 1), -1.35, .9), min(1, dt * 9)); m.kick += dt * 16;
    for (let k = 0; k < 2; k++) if (s.rnd() < dt * 34) bit(s, 'bubble', m.x - m.dir * 40 + (s.rnd() - .5) * 60, m.y + 30 + (s.rnd() - .5) * 50, (s.rnd() - .5) * 50, 40, 1.5, .3 + s.rnd() * .6, -60);
    if (q.d >= all && m.y < 46) { m.mode = 'gasp'; s.gasp = { t: 0, home: q.home }; sound('splash'); sound('gasp'); word('breath', 3); burst(s, 'drop', m.x, -6, 22, 230, .8, .9, 420); }
  }
  function gasping(s, dt) { const m = s.me, q = s.gasp; q.t += dt; m.vx = m.vy = 0; m.y = q.t < .8 ? 20 - 74 * sin(PI * q.t / .8) : 18 + sin(s.t * 2) * 3; m.tilt = lerp(m.tilt, -1.2, min(1, dt * 8)); m.face = lerp(m.face, m.dir, min(1, dt * 9)); m.kick += dt * 4; s.air = min(1, s.air + dt * .5); if (q.t > .8 && !q.down) { q.down = 1; burst(s, 'drop', m.x, 0, 10, 130, .6, .7, 420); } if (q.t > 2.05) { m.mode = 'swim'; s.air = 1; s.ride = null; sound('air'); s.safe = max(s.safe, 1); } }
  // at the boat: everything out of the bag, one at a time, lined up in the trays and counted
  const trayAt = (s, n) => [s.boat.x - 46 + (n % 12) * 17.4, s.boat.y - 50 - floor(n / 12) % 3 * 17];
  function unloading(s, dt) {
    const m = s.me, q = s.tip; m.x = lerp(m.x, s.boat.x + 196, min(1, dt * 3)); m.y = lerp(m.y, 20 + s.boat.y * .6, min(1, dt * 4)); m.tilt = lerp(m.tilt, -1.15, min(1, dt * 6)); m.dir = -1; m.face = lerp(m.face, -1, min(1, dt * 7)); m.kick += dt * 3; m.vx = m.vy = 0; s.air = min(1, s.air + dt * .5); s.quiet = 0;
    if ((q.in -= dt) > 0) return; if (s.talking && /^n\d/.test(s.talking.k) && q.in > -1) return;   // each number is said to its end
    if (s.bag.length) { const b = s.bag.shift(); q.n++; q.in = .6; m.reach = 1; s.boxed[b.kind] = (s.boxed[b.kind] || 0) + 1; const n = s.got.length; s.got.push(b); s.flying.push({ b, t: 0, from: [m.x - 30, m.y - 20], n }); sound('count' + min(8, q.n - 1)); word('n' + min(20, q.n), 3); keepFind(s, key(b)); s.gran.cheer = 1; return; }
    if (q.in > -.35 || s.flying.length) return; m.mode = 'swim'; s.tip = null; const all = Object.keys(s.W.want).every(k => (s.boxed[k] || 0) >= s.W.want[k]); sound('hooray'); s.gran.cheer = 1.6; m.vy = 0; if (all || s.timeUp) finale(s, all); else { s.surfaced = s.t; s.air = 1; }
  }
  // special finds go on the shelf, kept on this tablet
  const SHELF_KEY = 'diverShelf', readShelf = () => { try { const list = JSON.parse(localStorage.getItem(SHELF_KEY) || '[]'); return Array.isArray(list) ? list.filter(k => SHELF.includes(k)) : []; } catch (e) { return []; } };
  function keepFind(s, k) { if (!SHELF.includes(k) || s.shelf.includes(k)) return; s.shelf.push(k); s.fresh.push(k); s.later.push(() => { try { localStorage.setItem(SHELF_KEY, JSON.stringify(s.shelf)); } catch (e) {} }); }
  // a nip or a sting: a spin, a puff of bubbles, and a few seconds when nothing can touch him
  function hurt(s, x, y, how) {
    const m = s.me; if (s.safe > 0 || m.mode !== 'swim') return false; s.safe = 4; s.hurts++; m.ouch = 1.1; m.spin = 1; const a = atan2(m.y - y, m.x - x); m.vx = cos(a) * 250; m.vy = sin(a) * 210 - 30; s.goal = null; s.snip = null; word('ouch', 3); sound(how); sound('bub2'); burst(s, 'bubble', m.x, m.y, 14, 150, .6, 1.4, -70); burst(s, 'spark', m.x, m.y, 6, 140, .6, .6); if (s.level > 1 && s.bag.length && s.rnd() < .5) drop(s, spare(s), 3); else s.air = max(.06, s.air - .05 * s.level); return true;
  }

  /* ---------- everyone else ---------- */
  const SHOALS = { garden: ['lemon', 'glass', 'sunset', 'banner'], kelp: ['ribbonfish', 'glass', 'lemon', 'sunset'], wall: ['banner', 'sunset', 'dotty', 'ribbonfish'], blue: ['ribbonfish', 'dotty', 'glass'], deep: ['lamplight', 'lamplight', 'dotty'], grotto: ['lamplight', 'glass'] };
  function peopled(s) {   // who lives where
    const W = s.W, r = s.rnd, open = (b, room) => { for (let i = 0; i < 60; i++) { const x = 200 + r() * (W.w - 400), y = max(190, (b + .08 + r() * .7) * BAND); if (clearance(W, x, y) > room) return { x, y }; } return null; };
    s.shoals = []; s.friends = []; for (let b = 0; b < W.bands; b++) { for (let i = 0; i < W.across * 1.15; i++) { const at = open(b, 110), kinds = SHOALS[BANDS[b]]; if (!at) continue; const kind = kinds[i % kinds.length], n = kind === 'lemon' || kind === 'banner' || kind === 'dotty' ? 4 + floor(r() * 4) : 8 + floor(r() * 7); s.shoals.push({ ...at, kind, b, h: r() < .5 ? 0 : PI, ph: r() * 9, v: 38 + r() * 24, fish: Array.from({ length: n }, (_, k) => { const a = k * 2.4, q = 24 + sqrt(k) * 34; return { ox: cos(a) * q * 1.4, oy: sin(a) * q * .75, x: at.x + cos(a) * q, y: at.y + sin(a) * q, f: 1, px: 0, py: 0, s: .82 + r() * .3, ph: r() * 9 }; }) }); } }
    for (let b = 0; b < min(W.bands, 4); b++) { const at = open(b, 120); if (at) s.friends.push({ kind: b % 2 ? 'parrot' : 'turtle', ...at, h: r() < .5 ? 0 : PI, v: 46, ph: r() * 9, face: 1, tilt: 0, r: 110 }); const two = open(b, 110); if (two) s.friends.push({ kind: 'parrot', ...two, h: 0, v: 40, ph: r() * 9, face: 1, tilt: 0, r: 70 }); }
    const spots = W.floor.filter(f => f.ok && f.room > 50), take = (test, gap) => { for (let i = 0; i < 80; i++) { const f = spots[floor(r() * spots.length)]; if (f && test(f) && !s.friends.some(a => hypot(a.x - f.x, a.y - f.y) < gap) && !W.vents.some(v => hypot(v.x - f.x, v.y - f.y) < 150) && !W.clams.some(v => hypot(v.x - f.x, v.y - f.y) < 120)) return f; } return null; };
    for (let i = 0; i < W.bands; i++) { const o = take(f => f.band === i && f.ny < -.85, 260); if (o) s.friends.push({ kind: 'octopus', x: o.x, y: o.y - 40, coat: 0, want: 0, hide: 1, ph: r() * 9, r: 80 }); const h = take(f => f.band === i && i < 4, 200); if (h && i % 2 === 1) s.friends.push({ kind: 'seahorse', x: h.x + 20, y: h.y - 90, ph: r() * 9, r: 60 }); }
    s.eels = []; for (let b = 0; b < min(W.bands, 5); b++) for (let i = 0; i < 2; i++) { const f = take(q => q.band === b && q.ny < -.92, 260); if (f) for (let k = -3; k < 4; k++) { const x = f.x + k * 24 + r() * 8, y = downTo(W, x, f.y - 50, 110); if (y !== null && abs(y - f.y) < 40) s.eels.push({ x, y, out: 1, ph: r() * 9, s: .6 + r() * .3 }); } }
    for (const q of W.crabs) Object.assign(q, { home: q.x, state: 'walk', t: 0, dir: r() < .5 ? -1 : 1, up: 0, ph: r() * 9 }); for (const q of W.morays) Object.assign(q, { state: 'peek', t: r() * 4, out: 26 }); for (const q of W.jellies) { q.hx = q.x; q.hy = q.y; }
    s.giants = { manta: null, mantaIn: 22 + r() * 14, whale: null, whaleIn: 6 };
  }
  const about = (s, x, y, m) => x > s.view.l - m && x < s.view.r + m && y > s.view.t - m && y < s.view.b + m;
  function wander(s, a, dt, lo, hi, room) { const W = s.W, ahead = clearance(W, a.x + cos(a.h) * room, a.y + sin(a.h) * room * .6); a.h += sin(s.t * .37 + a.ph) * .35 * dt; if (ahead < room * .6) { const [nx, ny] = away(W, a.x, a.y); a.h += lim(turnTo(a.h, atan2(ny, nx + (cos(a.h) > 0 ? .4 : -.4))), -2.4 * dt, 2.4 * dt); } if (a.y < lo) a.h += lim(turnTo(a.h, cos(a.h) > 0 ? .5 : PI - .5), -2 * dt, 2 * dt); if (a.y > hi) a.h += lim(turnTo(a.h, cos(a.h) > 0 ? -.5 : PI + .5), -2 * dt, 2 * dt); a.h += lim(turnTo(a.h, cos(a.h) > 0 ? 0 : PI), -.25 * dt, .25 * dt); a.x += cos(a.h) * a.v * dt; a.y += sin(a.h) * a.v * .6 * dt; const d = clearance(W, a.x, a.y); if (d < 60) { const [nx, ny] = away(W, a.x, a.y); a.x += nx * min(60 - d, 70 * dt); a.y += ny * min(60 - d, 70 * dt); } a.x = lim(a.x, 130, W.w - 130); }
  function creatures(s, dt) {
    const m = s.me, W = s.W, play = m.mode === 'swim';
    for (const q of s.shoals) { if (!about(s, q.x, q.y, 420)) continue; wander(s, q, dt, max(150, q.b * BAND + 60), (q.b + 1) * BAND - 130, 130); const back = cos(q.h) < 0;
      for (const f of q.fish) { const dx = f.x - m.x, dy = f.y - m.y, d = hypot(dx, dy); if (d < 150) { const k = (150 - d) * 5.5 * dt; f.px += dx / (d || 1) * k; f.py += dy / (d || 1) * k; } f.px *= 1 - min(1, dt * 1.1); f.py *= 1 - min(1, dt * 1.1); const ox = f.x, k = min(1, dt * 1.9), gx = q.x + (back ? -f.ox : f.ox) + f.px + sin(s.t * .9 + f.ph) * 11, gy = q.y + f.oy + f.py + cos(s.t * .8 + f.ph) * 9; f.x = lerp(f.x, gx, k); f.y = lerp(f.y, gy, k); const go = f.x - ox; f.f = lerp(f.f, abs(go) > .12 ? (go < 0 ? -1 : 1) : back ? -1 : 1, min(1, dt * 7)); } }
    for (const a of s.friends) { if (!about(s, a.x, a.y, 520)) continue; if (a.hello > 0) a.hello -= dt * .5;
      if (a.kind === 'turtle' || a.kind === 'parrot') { const d = hypot(m.x - a.x, m.y - a.y), beside = a.kind === 'turtle' && d < 300 && m.v > 40; if (beside) { a.h += lim(turnTo(a.h, atan2(m.vy, m.vx)), -.8 * dt, .8 * dt); if (!a.met) { a.met = 1; word('turtle', 2); } } a.v = lerp(a.v, beside ? min(165, m.v * .8) : a.kind === 'turtle' ? 46 : d < 150 ? 120 : 40, min(1, dt)); wander(s, a, dt, 150, W.h - 200, 170); const f = cos(a.h) < 0 ? -1 : 1; a.face = lerp(a.face, f, min(1, dt * 3)); a.tilt = lerp(a.tilt, lim(sin(a.h), -.6, .6), min(1, dt * 3)); }
      else if (a.kind === 'octopus') { const d = hypot(m.x - a.x, m.y - a.y); a.hide = lerp(a.hide, d < 210 && !(a.hello > 0) ? 1 : 0, min(1, dt * 1.6)); } }
    for (const e of s.eels) if (about(s, e.x, e.y, 120)) { const d = hypot(m.x - e.x, m.y - e.y + 40); e.out = lerp(e.out, d < 190 ? .1 : 1, min(1, dt * (d < 190 ? 7 : .9))); }
    // jellyfish drift up and down about their own place
    for (const j of W.jellies) { j.x = j.hx + 46 * sin(s.t * .11 + j.ph * 3); j.y = j.hy + 62 * sin(s.t * .19 + j.ph) + 6 * sin(s.t * 1.7 + j.ph); if (play && abs(j.x - m.x) < 90 && abs(j.y - m.y) < 120 && hypot(j.x - m.x, (j.y + 24 * j.s - m.y) * .85) < 46 * j.s + 18 && hurt(s, j.x, j.y, 'sting')) j.zap = .6; if (j.zap > 0) j.zap -= dt; }
    // crabs put their claws up first
    for (const c of W.crabs) { if (!about(s, c.x, c.y, 300)) continue; c.t += dt; const dx = m.x - c.x, dy = m.y - (c.y - 24), d = hypot(dx, dy); let go = 0;
      if (c.state === 'walk') { go = sin(s.t * .5 + c.ph) > .2 ? c.dir * 22 : 0; if (abs(c.x + go * dt - c.home) > 60) c.dir = c.x > c.home ? -1 : 1; if (play && d < 150 && s.safe <= 0) { c.state = 'warn'; c.t = 0; sound('warn'); } } else if (c.state === 'warn') { if (d > 190) { c.state = 'walk'; c.t = 0; } else if (c.t > (s.level === 1 ? 1.5 : 1) && d < 88) { if (hurt(s, c.x, c.y, 'ouch')) { c.state = 'run'; c.t = 0; c.dir = dx > 0 ? -1 : 1; } } } else { go = c.dir * 130; if (c.t > 1.1) { c.state = 'rest'; } } if (c.state === 'rest') { go = lim(c.home - c.x, -24, 24); if (c.t > 6) c.state = 'walk'; }
      c.up = lerp(c.up, c.state === 'warn' ? 1 : 0, min(1, dt * 7)); if (go) { const nx = c.x + go * dt, y = downTo(W, nx, c.y - 46, 100); if (y !== null && abs(y - c.y) < 14) { c.x = nx; c.y = y; c.step = (c.step || 0) + abs(go) * dt * .1; } else c.dir = -c.dir; } }
    // a moray shows its eyes, then its teeth, then darts a short way out
    for (const q of W.morays) { if (!about(s, q.x, q.y, 360)) continue; q.t += dt; const dx = (m.x - q.x) * q.dir, dy = m.y - q.y, far = 168 * s.L.lunge, here = play && s.safe <= 0 && dx > 10 && dx < far + 74 && abs(dy) < 86; let to = 30 + 9 * sin(s.t * 1.1 + q.y);
      if (q.state === 'peek') { if (here && q.t > 1.6) { q.state = 'wind'; q.t = 0; sound('warn'); } } else if (q.state === 'wind') { to = 58 + sin(s.t * 30) * 2; q.aim = lim(dy, -46, 46); if (q.t > (s.level === 1 ? 1.35 : .85)) { q.state = 'dart'; q.t = 0; } } else if (q.state === 'dart') { to = far; if (q.t < .5 && hypot(m.x - (q.x + q.dir * q.out), m.y - (q.y + (q.aim || 0) * .8)) < 62) hurt(s, q.x, q.y, 'ouch'); if (q.t > .55) { q.state = 'back'; q.t = 0; } } else { to = 12; if (q.t > 3.4) { q.state = 'peek'; q.t = 0; } } q.out = lerp(q.out, to, min(1, dt * (q.state === 'dart' ? 13 : q.state === 'back' ? 3 : 5))); q.lean = lerp(q.lean || 0, q.state === 'dart' ? (q.aim || 0) * .8 : 0, min(1, dt * 8)); }
    // a manta goes by now and then, and at night a whale sings far away
    const G2 = s.giants, v = s.view; if (!G2.manta && (G2.mantaIn -= dt) < 0 && m.y > 420 && play) { const dir = s.rnd() < .5 ? -1 : 1; G2.manta = { x: m.x - dir * (v.w / 2 + 380), y: max(260, m.y - 190), dir, t: 0 }; } if (G2.manta) { const a = G2.manta; a.t += dt; a.x += a.dir * 118 * dt; a.y += sin(s.t * .5) * 9 * dt; if (!a.said && abs(a.x - m.x) < 330) { a.said = 1; word('manta', 2); } if (a.t > 5 && (a.x - s.cam.x) * a.dir > v.w / 2 + 420) { G2.manta = null; G2.mantaIn = 48 + s.rnd() * 20; } }
    if (!G2.whale && s.night > .6 && m.y > 260 && (G2.whaleIn -= dt) < 0) { const dir = s.rnd() < .5 ? -1 : 1; G2.whale = { u: 0, dir }; sound('whale'); s.soon.push({ in: 3, run: () => word('whale', 2) }); } if (G2.whale && (G2.whale.u += dt / 34) > 1) { G2.whale = null; G2.whaleIn = 8; } if (G2.whale && floor(s.t / 11) !== floor((s.t - dt) / 11)) sound('whale', .7);
  }

  /* ---------- the boat follows along above, and the way is shown when nothing's been found for a while ---------- */
  function boating(s, dt) { const b = s.boat, m = s.me, W = s.W, seen = s.view.t < 120, d = m.x - b.x - 120; if (m.mode !== 'unload' && abs(d) > (seen ? 420 : 240)) { const v = m.mode === 'ride' ? 900 : seen ? 60 : 260, go = lim(d, -v * dt, v * dt); b.x = lim(b.x + go, W.sea[0] + 250, W.sea[1] - 250); } b.y = 3.5 * sin(s.t * 1.1) + 2 * sin(s.t * .63); b.a = .012 * sin(s.t * .9); if (s.gran.cheer > 0) s.gran.cheer -= dt * .8; for (let i = s.flying.length - 1; i >= 0; i--) { s.flying[i].t += dt * 1.9; if (s.flying[i].t >= 1) s.flying.splice(i, 1); } }
  function aim(s) {   // the nearest thing the family would like, or the boat: { x, y, u } and the flow it's found by
    const m = s.me, W = s.W, full = load(s) >= BAG - 1, done = Object.keys(W.want).every(k => !still(s, k)), f = flow(W, [nodeAt(W, m.x, m.y)]), at = (x, y) => { const k = nodeAt(W, x, y); return k < 0 || f.dist[k] < 0 ? 1e9 : f.dist[k]; }; let best = null, d = 1e9;
    if (!done && !(full && s.bag.length)) for (const u of usable(s)) { const kind = u.what === 'clam' ? 'pearl' : u.t.kind; if (!still(s, kind) || load(s) + KINDS[kind].size > BAG) continue; const e = at(...stand(s, u)); if (e < d) { d = e; best = { ...u, u }; } }
    return best || (s.bag.length ? { x: lim(s.boat.x + 190, 80, W.w - 80), y: 24, boat: true } : null);
  }
  function guide(s, dt) {
    if (s.o.hint === false || s.me.mode !== 'swim') { if (s.led) s.led.out = max(0, s.led.out - dt); if (s.led && s.led.out <= 0) s.led = null; return; } s.quiet += dt; const full = load(s) >= BAG && s.quiet > 6; if (!s.led && (s.quiet > 20 || full)) { const a = aim(s); if (!a) { s.quiet = 8; return; } const [x, y] = a.boat ? [a.x, a.y] : stand(s, a), way = wayTo(s.W, s.me.x, s.me.y, x, y); if (!way) { s.quiet = 8; return; } const lens = [0]; for (let i = 1; i < way.length; i++) lens.push(lens[i - 1] + hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])); s.led = { way, lens, d: 40, x: s.me.x, y: s.me.y - 40, f: 1, out: 0, t: 0, u: a.u, boat: a.boat }; sound('lead'); word(a.boat ? 'boat' : 'look', 2); }
    const q = s.led; if (!q) return; q.t += dt; q.out = min(1, q.out + dt * 2); const all = q.lens[q.lens.length - 1]; let gone = 0, near = 1e9; for (let i = 0; i < q.way.length - 1; i++) { const [ax, ay] = q.way[i], [bx, by] = q.way[i + 1], l = hypot(bx - ax, by - ay) || 1, u = lim(((s.me.x - ax) * (bx - ax) + (s.me.y - ay) * (by - ay)) / (l * l), 0, 1), e = hypot(lerp(ax, bx, u) - s.me.x, lerp(ay, by, u) - s.me.y); if (e < near) { near = e; gone = q.lens[i] + l * u; } }
    const to = min(all, gone + 190); q.d += lim(to - q.d, -300 * dt, 300 * dt); let i = 1; while (i < q.lens.length - 1 && q.lens[i] < q.d) i++; const a = q.way[i - 1], b = q.way[i], u = lim((q.d - q.lens[i - 1]) / (q.lens[i] - q.lens[i - 1] || 1), 0, 1), x = lerp(a[0], b[0], u) + cos(s.t * 2.3) * 20, y = lerp(a[1], b[1], u) + sin(s.t * 3.1) * 13, ox = q.x; q.x = lerp(q.x, x, min(1, dt * 4)); q.y = lerp(q.y, max(40, y), min(1, dt * 4)); q.f = lerp(q.f, q.x < ox - .2 ? -1 : q.x > ox + .2 ? 1 : q.f < 0 ? -1 : 1, min(1, dt * 8)); if (s.rnd() < dt * 9) bit(s, 'spark', q.x, q.y, 0, 10, .9, .35);
    if (near > 520 || q.t > 40 || (q.u && (q.u.t.gone || q.u.t.empty > 0 || q.u.t.back > 0)) || (q.boat && !s.bag.length)) { s.led = null; s.quiet = 9; }
  }

  function daylight(s) { const p = s.day = (((s.fixedDay ?? s.t / DAY + .05) % 1) + 1) % 1, was = s.night; s.sea = keyed(SEA_LIGHT, p); s.airLight = keyed(AIR_LIGHT, p); s.night = nightAt(p); s.sunset = sunsetAt(p); s.dawn = dawnAt(p); if (was !== undefined && s.state === 'play') { if (was < .5 && s.night >= .5) word('night', 2); if (was > .5 && s.night <= .5) word('day', 2); } const l = lightAt(max(0, s.me.y), s.sea); s.darkness = darkOf(l); }
  const darkOf = l => ease((.72 - (l[0] * .3 + l[1] * .55 + l[2] * .15)) / .5);
  function move(s, dt) {
    s.t += dt; talking(s); daylight(s); if (s.state === 'show') { showing(s, dt); return; }
    for (let i = s.soon.length - 1; i >= 0; i--) if ((s.soon[i].in -= dt) <= 0) { const q = s.soon.splice(i, 1)[0]; q.run(); }
    if (s.tapAt && s.me.mode === 'swim') tapped(s, ...s.tapAt); s.tapAt = null;
    diver(s, dt); things(s, dt); creatures(s, dt); boating(s, dt); guide(s, dt);
    if (!s.timeUp && s.t > s.lasts) s.timeUp = true; if (s.timeUp && s.me.mode === 'swim') { if (s.me.y > 84) ride(s, true); else if (!s.bag.length) finale(s, Object.keys(s.W.want).every(k => (s.boxed[k] || 0) >= s.W.want[k])); else if (s.goal === null) { s.steer = null; goTo(s, s.boat.x + 190, 24); } }
    s.lamp = lerp(s.lamp, s.lampOn ? (s.me.y < 60 ? .12 : 1) : 0, min(1, dt * 3)); for (let i = s.bits.length - 1; i >= 0; i--) { const b = s.bits[i]; b.t += dt; b.vy += (b.kind === 'drop' ? b.rise : 0) * dt; b.x += b.vx * dt; b.y += (b.vy + (b.kind === 'drop' ? 0 : b.rise)) * dt; if (b.kind !== 'drop') { b.vx *= 1 - min(1, dt * 1.8); b.vy *= 1 - min(1, dt * 1.8); } if (b.kind === 'bubble') b.x += sin(s.t * 5 + b.a) * 12 * dt; if (b.t > b.life || (b.kind === 'bubble' && b.y < 4) || (b.kind === 'drop' && b.y > 6 && b.vy > 0)) { s.bits[i] = s.bits[s.bits.length - 1]; s.bits.pop(); } }
    // bubbles to breathe, and the glow he leaves behind him in the dark
    for (const v of s.W.vents) if (about(s, v.x, v.y - 120, 200)) { if (s.rnd() < dt * (v.giant ? 9 : 7)) bit(s, 'bubble', v.x + (s.rnd() - .5) * (v.giant ? 90 : 24), v.y - (v.giant ? 150 : 58), (s.rnd() - .5) * 26, -20, 3.4, .35 + s.rnd() * (v.giant ? .75 : .5), -95); }
    if (s.darkness > .35 && s.me.v > 70 && s.rnd() < dt * 30) bit(s, 'glow', s.me.x - s.me.vx * .18 + (s.rnd() - .5) * 60, s.me.y - s.me.vy * .18 + (s.rnd() - .5) * 46, -s.me.vx * .08, -s.me.vy * .08, 1.6 + s.rnd(), .25 + s.rnd() * .3);
    camera(s, dt); if (s.o.music !== false) music(s);
  }
  function camera(s, dt) { const m = s.me, v = s.view, c = s.cam, fast = m.mode === 'ride' ? 6 + (s.ride ? s.ride.v / 130 : 0) : 2.3, tx = lim(m.x + m.vx * .42, v.w / 2 - 110, s.W.w - v.w / 2 + 110), ty = lim(m.y + m.vy * .3, 74, s.W.h + 60 - v.h / 2); c.x = lerp(c.x, tx, min(1, dt * fast)); c.y = lerp(c.y, ty, min(1, dt * fast)); view(s); }
  function view(s) { const k = s.hgt / VIEW * (s.w / s.hgt < 1 ? max(.62, s.w / s.hgt) : 1), w = s.w / k, h = s.hgt / k; return s.view = { k, w, h, l: s.cam.x - w / 2, r: s.cam.x + w / 2, t: s.cam.y - h / 2, b: s.cam.y + h / 2 }; }

  /* ================= drawing ================= */
  function makeArt() {
    const A = { ...creaturePics(), ...boatPics(), me: diverPics(), sky: skyPics(), find: {}, ghost: {} };
    for (const k in FINDS) { const p = A.find[k] = pic(68, 68, FINDS[k], 34, 34, 1.9); A.ghost[k] = pic(68, 68, g => { g.globalAlpha = .62; g.drawImage(p.c, -34, -34, 68, 68); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(205,240,250,.55)'; g.fillRect(-34, -34, 68, 68); }, 34, 34, 1.2); }
    A.glow = { warm: glowPic('#ffd98a'), aqua: glowPic('#6ff5ff'), white: glowPic('#ffffff'), pink: glowPic('#ff9fdc'), violet: glowPic('#b79cff'), moon: glowPic('#a9c4ff'), fire: glowPic('#ff9a3c', 220, .3) }; A.shade = glowPic('#12081f', 64, .6, 1);
    A.spark = pic(40, 40, g => { haze(g, 0, 0, 18, '#fff3b8', .5); g.fillStyle = '#fffdf0'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = i % 2 ? 3 : 16; g.lineTo(cos(a) * q, sin(a) * q); } g.fill(); });
    A.drop = pic(20, 20, g => circle(g, 0, 0, 7, roundly(g, 0, 0, 8, '#ffffff', '#d8f8ff', '#9fdcf0'))); A.mote = pic(12, 12, g => circle(g, 0, 0, 3, 'rgba(255,255,255,.85)'));
    A.leaf = pic(30, 16, g => { g.fillStyle = across(g, -13, 13, '#8f8a2c', '#e0c452'); g.beginPath(); g.moveTo(-13, 0); g.quadraticCurveTo(0, -9, 13, 0); g.quadraticCurveTo(0, 8, -13, 0); g.fill(); });
    const beam = (a, b) => { const w = 72, h = 150, c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h), p = rgb(a), q = rgb(b); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = j / h, x = (i + .5) / w * 2 - 1, wide = .2 + v * .5, soft2 = exp(-((x / wide) ** 2) * 2.6) * (.82 + .18 * sin(x / wide * 7 + 1)), al = soft2 * (1 - v) ** 1.5 * min(1, v * 14) * .5; d.data.set([...blend(p, q, v), al * 255 * (1 - ease((abs(x) - .8) / .2))], (j * w + i) * 4); } g.putImageData(d, 0, 0); return { c, w: 340, h: 900, ax: 170, ay: 0 }; };
    A.beam = { sun: beam('#fffbe0', '#fff2c0'), dusk: beam('#ffd0a0', '#ff9f9a'), moon: beam('#d4e4ff', '#8fb0ff') };
    // the net of light on the sand
    A.net = [1, 2, 3].map(seed => pic(150, 64, g => { const r = random(seed * 9), pts = Array.from({ length: 14 }, () => [(r() - .5) * 150, (r() - .5) * 56]); g.strokeStyle = 'rgba(255,255,235,.55)'; for (let i = 0; i < pts.length; i++) { const near = pts.map((p, k) => [hypot(p[0] - pts[i][0], (p[1] - pts[i][1]) * 2), k]).sort((a, b) => a[0] - b[0]).slice(1, 4); for (const [, k] of near) { g.lineWidth = 1.2 + r() * 2.2; g.beginPath(); g.moveTo(...pts[i]); g.quadraticCurveTo((pts[i][0] + pts[k][0]) / 2 + r() * 12 - 6, (pts[i][1] + pts[k][1]) / 2 + r() * 6 - 3, ...pts[k]); g.stroke(); } } g.globalCompositeOperation = 'destination-in'; g.save(); g.scale(1, .42); const s = g.createRadialGradient(0, 0, 10, 0, 0, 74); s.addColorStop(0, '#000'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(-80, -80, 160, 160); g.restore(); }, 75, 32, 1));
    // the torch: a soft cone, worked out dot by dot. One for the light itself, one for the faint beam that's seen in the water
    const cone = (w, h, reach, wide, f) => { const c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / w * reach, y = ((j + .5) / h - .5) * reach * 1.1, q = hypot(x, y) / reach, a = abs(atan2(y, x)) / wide; d.data.set(f(max(0, 1 - q), ease(1 - a)), (j * w + i) * 4); } g.putImageData(d, 0, 0); return { c, w: reach, h: reach * 1.1, ax: 0, ay: reach * .55 }; };
    A.cone = cone(128, 140, 640, .58, (far, side) => { const v = far ** .75 * side; return [255, 238, 204, 255 * v]; }); A.ray = cone(128, 140, 560, .42, (far, side) => { const v = far ** 1.6 * side * side; return [255, 240, 205, 62 * v]; });
    A.pool = glowPic('#fff0d0', 200, .25, 1);
    // the tank with its ring of bubbles, and the woven panels things line up on
    A.tank = pic(60, 84, g => { g.fillStyle = '#6b7b90'; g.fillRect(-7, -36, 14, 9); line(g, '#55657a', 5, [-13, -35], [13, -35]); g.fillStyle = across(g, -18, 18, '#fff3b4', '#ffc53d', '#cf7c28'); g.beginPath(); g.roundRect(-18, -28, 36, 62, 15); g.fill(); g.fillStyle = '#2b9aa0'; g.fillRect(-18, -6, 36, 11); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.roundRect(-12, -21, 6, 46, 3); g.fill(); }, 30, 42, 2);
    return A;
  }
  function panel(w, h, scale) { return pic(w, h, g => { g.fillStyle = 'rgba(14,62,96,.26)'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 26); g.fill(); g.strokeStyle = 'rgba(255,240,205,.5)'; g.lineWidth = 2.5; g.stroke(); if (h > w) for (let i = 0; i < BAG; i++) { oval(g, 40, 14 + SLOT * (i + .5), 23, 22, 'rgba(6,34,66,.2)'); g.strokeStyle = 'rgba(255,240,205,.28)'; g.lineWidth = 1.6; g.stroke(); } }, 0, 0, scale); }

  let G = null, V = null, K = 1;   // the canvas, what's in view, and dots to a unit, while drawing
  const put = (p, x, y, a = 0, sx = 1, sy = sx, al = 1) => { if (al <= .01) return; const c = cos(a) * K, q = sin(a) * K; G.globalAlpha = al; G.setTransform(c * sx, q * sx, -q * sy, c * sy, (x - V.l) * K, (y - V.t) * K); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
  const add = yes => { G.globalCompositeOperation = yes ? 'lighter' : 'source-over'; }, flat = () => { G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; }, seen = (x, y, m) => x > V.l - m && x < V.r + m && y > V.t - m && y < V.b + m;
  const swayAt = (ph, u, amp) => amp * u ** 1.5 * (sin(st.t * .85 + ph + u * 2) + .3 * sin(st.t * 1.9 + ph * 2));
  // a picture standing on the floor and leaning with the water, in strips that each lean a bit more than the one below
  function lean(p, x, y, size, f, ph, amp, strips, al = 1, hang = false) {
    const H = hang ? p.h - p.ay : p.ay, res = p.c.height / p.h; G.globalAlpha = al; let o0 = 0;
    for (let i = 0; i < strips; i++) { const u0 = i / strips, u1 = (i + 1) / strips, o1 = swayAt(ph, u1, amp), k = hang ? 1 : -1, y0 = k * H * u0, y1 = k * H * u1, c = (o1 - o0) / ((y1 - y0) * size), top = min(y0, y1), sy = p.ay + top, sh = abs(y1 - y0) + (i || hang ? G.globalCompositeOperation === 'lighter' ? 0 : .8 : p.h - p.ay); G.setTransform(f * size * K, 0, c * size * K, size * K, (x + o0 - c * y0 * size - V.l) * K, (y - V.t) * K); G.drawImage(p.c, 0, sy * res, p.c.width, min(sh * res, p.c.height - sy * res), -p.ax, top, p.w, min(sh, p.h - sy)); o0 = o1; }
  }

  /* ---------- the tiles: those in view, then a few ahead of where he's going, in a limited store ---------- */
  const MOST = 22;   // tiles with a picture; empty ones cost nothing
  function tileAt(s, i, j) { const k = j * 1000 + i; let t = s.tiles.get(k); if (!t) { const old = s.painted >= MOST ? oldest(s) : s.spares.pop(), c = paintTile(s.W, s.D, i, j, old); if (c) s.painted++; else if (old) s.spares.push(old); t = { c, used: 0, lit: paintLights(s.D, i, j) }; s.tiles.set(k, t); } t.used = s.frame; return t; }
  // the canvas of the tile that's been out of sight longest, to paint again. None if they've all just been used
  function oldest(s) { let k = null, u = s.frame - 1; for (const [q, t] of s.tiles) if (t.c && t.used < u) { u = t.used; k = q; } if (k === null) return s.spares.pop(); const q = s.tiles.get(k); if (q.lit) q.lit.width = 0; s.tiles.delete(k); s.painted--; return q.c; }
  const tilesIn = (s, l, t, r, b) => { const out = [], W = s.W; for (let j = max(-1, floor(t / TILE)); j <= min(floor((W.h + 90) / TILE), floor(b / TILE)); j++) for (let i = max(-1, floor(l / TILE)); i <= min(floor((W.w + 90) / TILE), floor(r / TILE)); i++) out.push([i, j]); return out; };
  function paintAhead(s) {
    const v = s.view, m = s.me, dx = lim(m.vx * 1.4, -400, 400), dy = lim(m.vy * 1.4, -400, 400), up = m.mode === 'ride' ? 500 : 110; let first = null, spare2 = s.painted < MOST; for (const [i, j] of tilesIn(s, v.l - 110 + min(0, dx), v.t - up + min(0, dy), v.r + 110 + max(0, dx), v.b + 110 + max(0, dy))) { const t = s.tiles.get(j * 1000 + i); if (t) t.used = s.frame; else first = first || [i, j]; }
    if (!spare2) for (const t of s.tiles.values()) if (t.c && t.used < s.frame - 1) { spare2 = true; break; } if (first && spare2) tileAt(s, ...first);   // never one that's about to be needed, to make room for another
  }

  function draw(s) {
    s.frame++; G = s.g; V = view(s); if (s.state === 'show') { drawShow(s); return; }
    K = V.k * s.quality; const t = s.t, Wd = s.cv.width, Hd = s.cv.height, W = s.W, A = art, dark = s.darkness; flat(); add(false); G.imageSmoothingEnabled = true;
    // the water and the shapes far off: all soft, so they're put together small and laid down in one go
    const B = s.behind, sharp = K; if (B.width !== ceil(Wd / 2.5) || B.height !== ceil(Hd / 2.5)) { B.width = ceil(Wd / 2.5); B.height = ceil(Hd / 2.5); s.behindG = B.getContext('2d', { alpha: false }); } G = s.behindG; K /= 2.5; flat();
    { const s2 = G.createLinearGradient(0, 0, 0, B.height); for (let q = 0; q <= 4; q++) s2.addColorStop(q / 4, css(waterNow(s, lerp(V.t, V.b, q / 4)))); G.fillStyle = s2; G.fillRect(0, 0, B.width, B.height); }
    far(s, 0); if (s.giants.whale) { const q = s.giants.whale, x = V.l + V.w * (q.dir > 0 ? -.45 + q.u * 1.9 : 1.45 - q.u * 1.9); put(A.whale, x, V.t + V.h * .36 + sin(t * .4) * 16, .05 * sin(t * .5) * q.dir, q.dir * 1.05, 1.05, .78); } far(s, 1);
    add(true); if (V.t < 1500) for (let i = floor((V.l * .7 - 500) / 430); i * 430 < V.l * .7 + V.w + 300; i++) { const x = i * 430 + V.l * .3 + sin(i * 7.3) * 110; put(A.beam.sun, x, -10, -.17 + .05 * sin(t * .16 + i), .8 + .45 * sin(i * 3.1), 1.6, (1 - ease(V.t / 1500)) * (1 - s.night) * (.5 + .35 * sin(t * .31 + i * 2.2))); } add(false);
    G = s.g; K = sharp; flat(); G.drawImage(B, 0, 0, Wd, Hd);
    if (V.t < 20) sky(s);
    // the reef, and everything on it
    for (const [i, j] of tilesIn(s, V.l, V.t, V.r, V.b)) { const c = tileAt(s, i, j).c; if (!c) continue; flat(); const x = round((i * TILE - V.l) * K), y = round((j * TILE - V.t) * K); G.drawImage(c, x, y, round(((i + 1) * TILE - V.l) * K) - x, round(((j + 1) * TILE - V.t) * K) - y); }
    const T0 = floor((V.l - 160) / TILE), T1 = floor((V.r + 160) / TILE), Q0 = floor((V.t - 20) / TILE), Q1 = floor((V.b + 620) / TILE), each = (list, go) => { for (let j = Q0; j <= Q1; j++) for (let i = T0; i <= T1; i++) for (const o of s.D[list].get(j * 1000 + i) || []) go(o); };
    const kelp = front => each('kelp', o => { if (o.front === front && o.y - 660 * o.s < V.b && o.y > V.t) lean(s.kelp[o.k], o.x, o.y, o.s, o.f, o.ph, 46, s.plain ? 4 : 6, front && abs(o.x - s.me.x) < 130 && s.me.y < o.y && s.me.y > o.y - 560 * o.s ? .55 : 1); }); kelp(false);
    if (dark < .7 && !s.plain && V.t < 950) { add(true); for (let i = 0; i < W.floor.length; i += 2) { const f = W.floor[i]; if (f.y < 1000 && seen(f.x, f.y, 70)) { const al = (1 - f.y / 1050) * (1 - s.night) * .75; put(A.net[i / 2 % 3], f.x + 12 * sin(t * .5 + i), f.y + 2, f.nx * .5, 1, 1, al * (.55 + .45 * sin(t * 1.1 + i))); put(A.net[(i / 2 + 1) % 3], f.x - 12 * sin(t * .43 + i), f.y + 2, f.nx * .5, -1, 1, al * (.55 - .45 * sin(t * 1.1 + i))); } } add(false); }
    each('sway', o => { const m = growth(o.name); if (o.y - 200 * o.s < V.b && o.y > V.t - 10) lean(m.p, o.x, o.y, o.s, o.f, o.ph, m.sway, 3); });
    for (const v of W.vents) if (seen(v.x, v.y - 70, 170)) v.giant ? put(A.giant, v.x, v.y + 6, v.a * .5, 1 + .018 * sin(t * 1.6), 1 - .022 * sin(t * 1.6)) : put(A.chimney, v.x, v.y + 6, v.a);
    for (const e of s.eels) if (seen(e.x, e.y - 50, 90)) { const p = A.eel, h = 112 * e.out, res = p.c.height / p.h; G.globalAlpha = 1; G.setTransform(K * e.s * (sin(e.ph) > 0 ? 1 : -1), 0, sin(t * 1.3 + e.ph) * .09 * K, K * e.s, (e.x - V.l) * K, (e.y + 3 - V.t) * K); if (h > 3) G.drawImage(p.c, 0, 0, p.c.width, h * res, -p.ax, -h, p.w, h); }
    for (const c of W.clams) if (seen(c.x, c.y - 30, 90)) { const o = c.lift || 0, j = c.shake > 0 ? sin(t * 50) * 2.5 : 0, y = c.y - 20; if (o > .05) { put(A.clamIn, c.x + j, y - 2 - o * 3, c.a, 1, .45 + o * .2); if (!(c.empty > 0)) put(A.find['pearl ' + c.pearl], c.x + j, y - 2 - o * 4, 0, .95); } put(A.clamLow, c.x + j, y + 5, c.a); put(A.clamTop, c.x + j + sin(c.a) * o * 14, y - o * 14 + .8 * sin(t * 1.2 + c.x), c.a, 1, 1 - o * .09); }
    for (const w of W.weeds) if (seen(w.x, w.y - 50, 100)) { const k = w.grow ?? 1, j = w.shake > 0 ? sin(t * 45) * 4 : 0; if (w.kind === 'ribbon') lean(s.ribbon, w.x + j, w.y + 5, .96 * (.3 + .7 * k), 1, w.x, 15, 3); else lean(s.grapes, w.x + j, w.y + 5, .9 * (.3 + .7 * k), 1, w.x, 9, 2); }
    for (const q of W.things) if (!q.gone && seen(q.x, q.y, 50)) put(A.find[q.kind === 'pearl' ? 'pearl ' + q.c : q.kind], q.x, q.y - 15, q.a + (q.sink ? 0 : .04 * sin(t * 1.4 + q.x)), q.kind === 'coconut' || q.kind === 'float' ? .96 : .84);
    // who lives here
    for (const q of W.morays) if (seen(q.x, q.y, 260)) moray(s, q); for (const q of W.crabs) if (seen(q.x, q.y, 90)) { const u = q.up, f = floor((q.step || 0) * 1.4) % 2; for (const d of [-1, 1]) put(A.claw, q.x + d * 27, q.y - 22 - u * 12, d * (.5 - u * .75 + .08 * sin(t * (u > .5 ? 16 : 2.4) + d)), d * .82, .82); put(A.crab[f], q.x, q.y + 3 - u * 3, 0, .82); }
    if (s.giants.manta) { const q = s.giants.manta; put(A.manta[min(4, floor((.5 - .5 * cos(t * 1.5)) * 4.99))], q.x, q.y, .05 * sin(t * .5), q.dir * 1.15, 1.15); }
    for (const a of s.friends) if (seen(a.x, a.y, 150)) friend(s, a);
    for (const q of s.shoals) if (seen(q.x, q.y, 330)) { const p = A.fish[q.kind]; for (const f of q.fish) if (seen(f.x, f.y, 40)) put(p[floor(t * 7 + f.ph) & 3], f.x, f.y, .05 * sin(t * 2 + f.ph), (f.f < 0 ? -1 : 1) * max(.3, abs(f.f)) * f.s, f.s); }
    for (const j of W.jellies) if (seen(j.x, j.y, 230)) jelly(s, j);
    if (V.t < 20) boat(s); if (s.led) put(A.guide[floor(t * 9) & 3], s.led.x, s.led.y, .1 * sin(t * 4), (s.led.f < 0 ? -1 : 1) * max(.3, abs(s.led.f)) * 1.1, 1.1, s.led.out);
    drawDiver(s); if (V.t < 20) floats(s); kelp(true); if (V.t < 20) surface(s);
    for (const b of s.bits) { const u = b.t / b.life; if (b.kind === 'bubble') put(A.bubble, b.x, b.y, 0, b.size * min(1, .4 + u * 4), undefined, min(1, (1 - u) * 3)); else if (b.kind === 'leaf') put(A.leaf, b.x, b.y, b.a + b.t * 2, b.size, undefined, 1 - u); else if (b.kind === 'drop') put(A.drop, b.x, b.y, 0, b.size, undefined, 1 - u * .4); }
    if (s.plain && s.motes.length > 22) s.motes.length = 22;
    for (const m of s.motes) { const wx = V.w + 80, wy = V.h + 80; m.sx = V.l - 40 + (((m.x + t * 7 - s.cam.x * m.d) % wx) + wx) % wx; m.sy = V.t - 40 + (((m.y + sin(t * .5 + m.ph) * 20 - s.cam.y * m.d) % wy) + wy) % wy; if (m.sy > 12) put(A.mote, m.sx, m.sy, 0, m.s, undefined, .3 + .2 * sin(t + m.ph)); }
    light(s); glows(s); flat(); add(false); if (s.plain !== 2) hud(s);
  }
  function far(s, k) { const L = FARS[k], W = s.W; for (let b = 0; b < W.bands; b++) { const c = s.far[b * 2 + k]; if (!c) continue; const base = s.cam.y + ((b + 1) * BAND - 20 - s.cam.y) * L.up + 90 - k * 34, y = (base - TALL - V.t) * K, h = TALL * K; if (y > G.canvas.height || y + h < 0) continue; flat(); G.globalAlpha = .8 * (1 - s.sunset * .62 * (1 - ease((base - 1100) / 900))); const w = WIDE * K, off = ((V.l * L.p + b * 400) % WIDE + WIDE) % WIDE * K; for (let x = -off; x < G.canvas.width; x += w) G.drawImage(c, x, y, w + 1, h); } }
  const waveAt = (x, t) => 5.5 * sin(x / 118 + t * 1.05) + 3.2 * sin(x / 47 - t * 1.5) + 2 * sin(x / 23 + t * 2.1);
  function sky(s) {
    const t = s.t, y0 = -V.t * K, Wd = s.cv.width, S = art.sky, p = s.day, line2 = s.wave; G.save(); flat(); line2.length = 0; for (let x = V.l - 30; x < V.r + 60; x += 26) line2.push((x - V.l) * K, y0 + waveAt(x, t) * K); G.beginPath(); G.moveTo(-9, -9); for (let i = 0; i < line2.length; i += 2) G.lineTo(line2[i], line2[i + 1]); G.lineTo(Wd + 99, -9); G.closePath(); G.clip();
    const strip = (c, al) => { if (al > .01) { G.globalAlpha = al; G.drawImage(c, 0, 0, 2, 128, 0, y0 - 400 * K, Wd, 412 * K); } }; strip(S.strips[1], 1); strip(S.strips[0], s.dawn); strip(S.strips[2], s.sunset); strip(S.strips[3], s.night);
    if (s.night > .02) put(S.stars, V.l - 40 - (V.l * .03) % 100, -350, 0, 1, 1, s.night * .95);
    const sun = ((p > .9 ? p - 1 : p) + .05) / .6, moon = (p - .57) / .36, X = u => V.l + V.w * (.1 + .8 * u), Y = u => 12 - 285 * sin(PI * u); if (sun > -.02 && sun < 1.02) put(S.sun, X(sun), Y(sun)); s.orb = sun > -.02 && sun < 1.02 ? [X(sun), Y(sun), 0] : moon > 0 && moon < 1 ? [X(moon), Y(moon), 1] : null;
    for (let i = 0; i < 4; i++) { const w = V.w + 700, x = (((i * 530 + t * (5 + i) - V.l * .06) % w) + w) % w - 300; put(S.clouds[i % 2], V.l + x, -285 + (i * 67) % 130, 0, .8 + i * .16, .75 + i * .1, .92 - s.night * .72); }
    if (moon > 0 && moon < 1) put(S.moon, X(moon), Y(moon), 0, 1.15);
    put(S.island, lerp(V.l, s.W.w * .3, .24) - 420, 10, 0, 1); put(S.island, lerp(V.l, s.W.w * .9, .17) + 760, 10, 0, -.62, .52, .9); G.restore();
  }
  function surface(s) {   // the top of the water, over whatever floats in it
    const q = s.wave, y = d => { G.beginPath(); for (let i = 0; i < q.length; i += 2) i ? G.lineTo(q[i], q[i + 1] + d * K) : G.moveTo(q[i], q[i + 1] + d * K); }; flat(); for (const [w, c, d] of [[30, 'rgba(214,255,248,.16)', 15], [12, 'rgba(226,255,250,.3)', 6], [3.4, 'rgba(255,255,255,.9)', 0]]) { G.strokeStyle = c; G.lineWidth = w * K; y(d); G.stroke(); }
    for (let i = 0; i < 16; i++) { const x = V.l + ((i * 137 + s.t * 9) % (V.w + 100)) - 50; put(art.glow.white, x, 10 + waveAt(x, s.t), 0, .9, .05, .3 + .3 * sin(s.t * 1.7 + i * 2)); }
  }
  function boat(s) {
    const b = s.boat, A = art, t = s.t, c = s.gran.cheer > 0 ? abs(sin(t * 9)) * 7 : 0; put(A.gran, b.x - 118, b.y - 4 - c, b.a); put(A.tail, b.x - 208, b.y - 56, .1 + .45 * sin(t * (c ? 17 : 6)), .9); put(A.dog, b.x - 184, b.y - 36 - c * .7, b.a, .84); put(A.boat, b.x, b.y, b.a);
    const from = max(0, s.got.length - 36), list = s.got; for (let n = from; n < list.length; n++) if (!s.flying.some(f => f.n === n)) { const [x, y] = trayAt(s, n); put(A.find[key(list[n])], x, y, 0, .44); }
    put(A.wave, b.x - 110, b.y - 62 - c, s.gran.cheer > 0 || s.me.y < 300 ? -.55 + .28 * sin(t * 6) : .35);
  }
  const floats = s => put(art.float, s.boat.x + 6, s.boat.y * 1.3 + 30, -s.boat.a * 1.5);   // in front of him when he holds on
  function friend(s, a) {
    const t = s.t, A = art, f = (a.face < 0 ? -1 : 1) * max(.25, abs(a.face || 1));
    if (a.kind === 'turtle') { const k = sin(t * 1.5 + a.ph), tilt = a.tilt * (a.face < 0 ? -1 : 1); put(A.flipper, a.x + f * 30, a.y - 6, (f > 0 ? 1 : -1) * (1.9 + k * .55) + tilt, f * .8, .8, .95); put(A.turtle, a.x, a.y, tilt + .03 * k, f, 1); put(A.flipper, a.x + f * 34, a.y + 10, (f > 0 ? 1 : -1) * (1.25 - k * .6) + tilt, f, 1); }
    else if (a.kind === 'parrot') put(A.fish.parrot[floor(t * 4 + a.ph) & 3], a.x, a.y, a.tilt * (a.face < 0 ? -.6 : .6), f, 1);
    else if (a.kind === 'seahorse') put(A.seahorse, a.x + 8 * sin(t * .5 + a.ph), a.y + 12 * sin(t * .8 + a.ph), .08 * sin(t * .9), sin(t * .1 + a.ph) < 0 ? -.9 : .9, .9);
    else if (a.kind === 'octopus') { const bob = 1 + .03 * sin(t * 2), h = a.hide; put(A.octopus[1 + floor(a.ph * 7) % 2], a.x, a.y + h * 8, 0, 1 + h * .06, bob - h * .12); put(A.octopus[0], a.x, a.y + h * 8, 0, 1 + h * .06, bob - h * .12, h); }
  }
  function jelly(s, j) { const q = art.jelly[j.kind], u = sin(s.t * 1.7 + j.ph), z = j.zap > 0 ? .1 * sin(s.t * 60) : 0; lean(q.arms, j.x, j.y + 8 * j.s, j.s, 1, j.ph, 16, 3, .92, true); put(q.bell, j.x, j.y, .05 * sin(s.t * .6 + j.ph) + z, j.s * (1 + .07 * u), j.s * (1 - .09 * u)); }
  function moray(s, q) { const A = art, open = q.state === 'wind' || q.state === 'dart' ? 1 : 0, p = A.moray[open], res = p.c.width / p.w, w = max(20, q.out + 8), x0 = 292 - w; put(A.hole, q.x + q.dir * 2, q.y, 0, q.dir * .92, .92); G.globalAlpha = 1; const a = (q.lean || 0) / max(60, q.out) * .9 + .03 * sin(s.t * 1.3), c = cos(a) * K, n = sin(a) * K; G.setTransform(c * q.dir, n, -n * q.dir, c, (q.x + q.dir * 4 - V.l) * K, (q.y - V.t) * K); G.drawImage(p.c, x0 * res, 0, w * res, p.c.height, 0, -p.ay, w, p.h); put(A.shade, q.x - q.dir * 4, q.y, 0, .62, .95); }

  /* ---------- him, part by part ---------- */
  function drawDiver(s) {
    const m = s.me, A = art.me, t = s.t, f = (m.face < 0 ? -1 : 1) * max(.2, abs(m.face)), spin = m.spin > 0 ? ease(m.spin) * TAU : 0, a = m.tilt + spin, fast = lim((m.v || 0) / 200, 0, 1), up = m.mode === 'unload' || m.mode === 'gasp' || m.y < 46, still2 = 1 - fast, C = cos(a), S = sin(a), al = s.safe > 0 && m.ouch <= 0 && sin(t * 15) > .5 ? .72 : 1;
    const part = (p, x, y, r = 0, k = 1) => { const X = x * C - y * S, Y = x * S + y * C, c = cos(a + r) * K * k, n = sin(a + r) * K * k; G.globalAlpha = al; G.setTransform(c * f, n, -n * f, c, (m.x + X * f - V.l) * K, (m.y + Y - V.t) * K); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
    const leg = (phase, hy) => { const amp = .17 + fast * .15, r = sin(m.kick + phase) * amp - still2 * .42, q = sin(m.kick + phase - .95) * amp * 1.5 - still2 * .5, x = -36 - cos(r) * 47, y = hy - sin(r) * 47; part(A.leg, -36, hy, r); part(A.fin, x, y, q); };
    const rest = up ? 1.25 : lerp(1.15 + .12 * sin(t * 1.7), 2.75, fast), arm = r => lerp(rest + r, (up ? .75 : -.12) + r * .3, ease(m.reach * 1.5)), mood = m.ouch > 0 ? 'ouch' : m.mode === 'gasp' ? 'gasp' : up && m.mode !== 'ride' ? 'gasp' : s.air < .25 ? 'up' : m.blink < 0 ? 'shut' : 'calm';
    part(A.arm, 17, 2, arm(.35)); leg(PI, -2); part(A.bag, -18, 24, -a * .7 + .12 * sin(t * 2.4), .6 + .62 * min(1.15, load(s) / BAG)); part(A.body, 0, 0); leg(0, 5); part(A.head[mood === 'gasp' && m.mode !== 'gasp' && m.blink > 0 && m.mode !== 'unload' ? 'calm' : mood], 33, -4, up ? .75 : -a * .22 + (s.air < .25 ? -.25 : 0)); part(A.arm, 15, 7, arm(0));
  }

  /* ---------- light ---------- a small picture of how light it is everywhere, stretched over the scene and multiplied */
  function lampAt(s) { const m = s.me, f = m.face < 0 ? -1 : 1, x = 74, y = -34; return [m.x + (x * cos(m.tilt) - y * sin(m.tilt)) * f, m.y + x * sin(m.tilt) + y * cos(m.tilt), (f > 0 ? m.tilt : PI - m.tilt) + .1 * f]; }
  const visible = (s, list) => list.filter(o => seen(o.x, o.y, 200));
  function light(s) {
    const L = s.lit, w = ceil(s.w / 9), h = ceil(s.h2 / 9); if (L.width !== w || L.height !== h) { L.width = w; L.height = h; s.litG = L.getContext('2d', { alpha: false }); } const main = G, k0 = K; G = s.litG; K = V.k / 9; flat(); add(false);
    const g = G.createLinearGradient(0, 0, 0, h), at = y => lim((y - V.t) / V.h, 0, 1), col = c => css(c.map(v => v * 255)); if (V.t < 0) { const u = at(0); g.addColorStop(0, col(s.airLight)); g.addColorStop(max(0, u - .004), col(s.airLight)); } for (let q = 0; q <= 6; q++) { const y = lerp(max(0, V.t), V.b, q / 6); g.addColorStop(at(y), col(lightAt(y, s.sea))); } G.fillStyle = g; G.fillRect(0, 0, w, h);
    add(true); const A = art, d = s.darkness, t = s.t, m = s.me; if (s.lamp > .02) { const [x, y, a] = lampAt(s); put(A.cone, x, y, a, 1, 1, s.lamp * .92); } put(A.pool, m.x, m.y, 0, .62, .62, .25 + .45 * d);
    if (d > .06) { for (const j of s.W.jellies) if (seen(j.x, j.y, 200)) put(A.jelly[j.kind].glow, j.x, j.y, 0, 1.3 * j.s, undefined, d * (.5 + .15 * sin(t * 1.7 + j.ph))); for (const v of s.W.vents) if (seen(v.x, v.y - 80, 200)) put(A.glow.warm, v.x, v.y - 80, 0, v.giant ? 3.2 : 1.8, undefined, d * .7); litTiles(s, d * 1.1); litThings(s, o => { put(A.glow[o.tint], o.x, o.y - 50 * o.s, 0, 2 * o.s, 1.7 * o.s, d * (o.band > 3 ? .62 : .42)); }); if (s.led) put(A.glow.warm, s.led.x, s.led.y, 0, 2, undefined, .8); for (const q of s.W.clams) if (!(q.empty > 0) && seen(q.x, q.y, 90)) put(A.glow.warm, q.x, q.y - 28, 0, 1.6, undefined, d * .6); for (const q of s.W.things) if (!q.gone && seen(q.x, q.y, 60)) put(A.glow.warm, q.x, q.y - 14, 0, 1, undefined, d * .75); for (const q of s.W.weeds) if (!(q.back > 0) && seen(q.x, q.y, 90)) put(A.glow.warm, q.x, q.y - 50, 0, 1.3, undefined, d * .5); }
    if (V.t < 0) put(A.glow.warm, s.boat.x + 166, s.boat.y - 96, 0, 4, 3.2, s.night * .8);
    G = main; K = k0; flat(); G.globalCompositeOperation = 'multiply'; G.drawImage(L, 0, 0, s.cv.width, s.cv.height); add(false);
  }
  const TINTS = { rose: 'pink', magenta: 'pink', red: 'pink', orange: 'warm', sun: 'warm', cream: 'warm', lime: 'warm', violet: 'violet', ink: 'violet' };
  function litThings(s, go) { for (let j = floor((V.t - 30) / TILE); j <= floor((V.b + 190) / TILE); j++) for (let i = floor((V.l - 130) / TILE); i <= floor((V.r + 130) / TILE); i++) for (const o of s.D.sway.get(j * 1000 + i) || []) { if (!o.lights) { const m = growth(o.name); o.lights = m; o.tint = TINTS[o.name.split(' ')[1]] || 'aqua'; o.band = bandAt(s.W, o.y); } if (o.lights.lit && o.y - 190 * o.s < V.b && o.y > V.t) go(o); } }
  function litTiles(s, al) { const near2 = (i, j) => .88 + .12 * sin(s.t * 1.1 + i * 2.1 + j * 1.3); for (const [i, j] of tilesIn(s, V.l, V.t, V.r, V.b)) { const t = s.tiles.get(j * 1000 + i); if (!t || !t.lit) continue; G.globalAlpha = min(1, al * near2(i, j)); G.setTransform(1, 0, 0, 1, 0, 0); const x = (i * TILE - V.l) * K, y = (j * TILE - V.t) * K, w = TILE * K; G.drawImage(t.lit, x, y, w, w); } }
  const S2 = () => art.sky.moon;
  // what shines by itself, over the top of the dark
  function glows(s) {
    // the soft ones are gathered on a small picture first, and laid over the scene in one go
    const A = art, t = s.t, d = s.darkness, m = s.me, main = G, k0 = K, B = s.shine, w0 = ceil(s.cv.width / 4), h0 = ceil(s.cv.height / 4), top = 1 - ease(V.t / 1300); if (B.width !== w0 || B.height !== h0) { B.width = w0; B.height = h0; s.shineG = B.getContext('2d', { alpha: false }); } const any = s.lamp > .02 || d > .05 || top > .03;
    if (any) { G = s.shineG; K /= 4; flat(); add(false); G.fillStyle = '#000'; G.fillRect(0, 0, w0, h0); } add(true);
    if (s.lamp > .02) { const [x, y, a] = lampAt(s); put(A.ray, x, y, a, 1, 1, s.lamp); put(A.glow.warm, x, y, 0, .8, undefined, s.lamp); }
    if (d > .05) {
      litTiles(s, d * .5); litThings(s, o => lean(o.lights.lit, o.x, o.y, o.s, o.f, o.ph, o.lights.sway * .8, 1, d * (.38 + .26 * sin(t * 1.3 + o.ph)) * (o.band > 3 ? 1 : .85)));
      for (const j of s.W.jellies) if (seen(j.x, j.y, 200)) { const q = A.jelly[j.kind], u = sin(t * 1.7 + j.ph); put(q.glow, j.x, j.y, 0, .85 * j.s, undefined, d * (.36 + .18 * u)); }
      for (const q of s.motes) if (q.sy > 20) { const e = hypot(q.sx - m.x, q.sy - m.y), near = e < 190 ? 1 - e / 190 : 0; put(A.glow.aqua, q.sx, q.sy, 0, .16 + q.s * .13 + near * .2, undefined, d * (.34 + .3 * sin(t * 1.3 + q.ph) + near * .6)); }
      for (const q of s.shoals) if (q.kind === 'lamplight' && seen(q.x, q.y, 300)) for (const f of q.fish) put(A.glow.aqua, f.x, f.y + 4, 0, .5, .3, d * .6);
      if (!s.plain) { for (const c of s.W.clams) if (c.lift > .3 && !(c.empty > 0) && seen(c.x, c.y, 80)) put(A.glow.white, c.x, c.y - 26, 0, .7, undefined, .7); }
    }
    // moonlight, or the last of the sun, coming down
    if (top > .03) for (let i = floor((V.l * .85 - 400) / 620); i * 620 < V.l * .85 + V.w + 300; i++) { const x = i * 620 + V.l * .15 + sin(i * 5.1) * 150, al = top * (.7 + .35 * sin(t * .27 + i * 1.9)); if (s.night > .02) put(A.beam.moon, x, 6, -.14 + .04 * sin(t * .15 + i), 1, 1.35, al * s.night * .5); if (s.sunset > .02) put(A.beam.dusk, x, 6, -.3, 1.1, 1.3, al * s.sunset * .8); if (s.dawn + .25 * (1 - s.night) > .05 && s.sunset < .5) put(A.beam.sun, x, 6, -.13 - .05 * sin(t * .2 + i), .8, 1.3, al * (.16 + .45 * s.dawn) * (1 - s.night)); }
    if (any) { G = main; K = k0; flat(); add(true); G.drawImage(B, 0, 0, s.cv.width, s.cv.height); }
    if (d > .05 && !s.plain) for (const j of s.W.jellies) if (seen(j.x, j.y, 100)) { const u = sin(t * 1.7 + j.ph); put(A.jelly[j.kind].bell, j.x, j.y, .05 * sin(t * .6 + j.ph), j.s * (1 + .07 * u), j.s * (1 - .09 * u), d * .3); }
    if (V.t < 0 && s.orb) { const [x, y, m2] = s.orb; put(m2 ? A.glow.moon : A.glow.warm, x, y, 0, m2 ? 2.4 : 3.4, undefined, m2 ? .4 : .3 + .6 * s.sunset + .4 * s.dawn); if (m2) put(S2(), x, y, 0, 1.15, undefined, .28); for (let i = 0; i < 7; i++) put(m2 ? A.glow.white : A.glow.warm, x + 26 * sin(i * 2.4 + t * .8), 5 + i * 6, 0, 1 - i * .1, .035, (m2 ? .55 : .7 * max(s.sunset, s.dawn)) * (.6 + .4 * sin(t * 2 + i * 1.7))); }
    // what he can use close by shimmers a little
    for (const u of s.near2) { const k = .5 + .5 * sin(t * 2.6 + u.x); put(A.glow.warm, u.x, u.y, 0, .85, undefined, .22 + .22 * k); const a = t * .9 + u.x; put(A.spark, u.x + cos(a) * 30, u.y + sin(a) * 20, a, .34 + .2 * k, undefined, .85); }
    if (s.led) put(A.glow.warm, s.led.x, s.led.y, 0, 1, undefined, .7 * s.led.out); if (V.t < 0 && s.night > .02) { put(A.glow.fire, s.boat.x + 166, s.boat.y - 96, 0, .36, undefined, s.night * (.85 + .1 * sin(t * 7))); put(A.glow.fire, s.boat.x + 170, 22, 0, .7, .07, s.night * .55); }
    for (const b of s.bits) if (b.kind === 'spark' || b.kind === 'glow') { const u = b.t / b.life; if (b.kind === 'glow') put(A.glow.aqua, b.x, b.y, 0, b.size * .8, undefined, d * sin(PI * min(1, u * 1.1 + .1)) * .9); else put(A.spark, b.x, b.y, b.a + b.t * 2, b.size * (1 - u * .5), undefined, sin(PI * min(1, .15 + u))); }
    add(false);
  }

  /* ---------- the air, the bag and the basket ---------- drawn in the corners, in the same size whatever the view */
  const hudSize = s => lim(min(s.w / 1180, s.h2 / 788), .62, 1.3), SLOT = 60, BAG_TOP = 150;
  function slots(s) { let y = BAG_TOP + 14; return s.bag.map(b => { const size = KINDS[b.kind].size, q = { b, y: y + SLOT * size / 2, size }; y += SLOT * size; return q; }); }
  function slotAt(s, x, y) { const u = hudSize(s); x /= u; y /= u; if (x > 92) return null; const q = slots(s).find(q => abs(q.y - y) < SLOT * q.size / 2); return q ? q.b : null; }
  function hud(s) {
    const u = hudSize(s) * s.quality, A = art, t = s.t, at = (p, x, y, k = 1, a = 0, al = 1) => { const c = cos(a) * k * u, n = sin(a) * k * u; G.globalAlpha = al; G.setTransform(c, n, -n, c, x * u, y * u); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
    if (!s.panels || s.panels.u !== u) { const kinds = Object.entries(s.W.want), n = kinds.reduce((q, [, c]) => q + c, 0); s.panels = { u, bag: panel(80, BAG * SLOT + 28, u), want: panel(n * 46 + kinds.length * 8 + 22, 66, u), wide: n * 46 + kinds.length * 8 + 22 }; }
    // air
    const many = 12, left = s.air * many, low = s.air < .25 && s.me.mode === 'swim'; G.globalAlpha = 1; at(A.glow.aqua, 72, 74, 1.2, 0, .25); at(A.tank, 72, 74, .82 + (low ? .03 * sin(t * 6) : 0)); for (let i = 0; i < many; i++) { const a = -PI / 2 + i / many * TAU, k = lim(left - i, 0, 1), x = 72 + cos(a) * 53, y = 74 + sin(a) * 53; if (k > .02) at(A.bubble, x, y, .52 * (k > .25 ? 1 : .6 + k * 1.6 + (k < .12 ? .4 : 0)) * (1 + .05 * sin(t * 2.3 + i)), 0, k < .12 ? k * 8 : 1); else at(A.mote, x, y, .7, 0, .45); }
    // the bag
    const shake = s.bagShake > 0 ? sin(t * 38) * 4 * s.bagShake : 0; at(s.panels.bag, 8 + shake, BAG_TOP); at(A.me.bag, 48 + shake, BAG_TOP - 2, .62, .1 * shake); for (const q of slots(s)) { const k = ease(q.b.t * 1.7), y = q.y, x = 48, fx = q.b.from[0] * s.quality / u, fy = q.b.from[1] * s.quality / u, over = y > BAG_TOP + BAG * SLOT + 20; q.b.y = lerp(q.b.y ?? y, y, .2); at(A.find[key(q.b)], lerp(fx, x + shake, k), lerp(fy, q.b.y, k) - sin(PI * k) * 60 * (k < 1 ? 1 : 0), (q.size > 1 ? .98 : .8) * (1 + .3 * sin(PI * k)), over ? .2 * sin(t * 12) : .05 * sin(t * 1.4 + q.y)); }
    // what the family would like: pale until it's found, and ringed with light once it's in the boat
    let x = s.w * s.quality / u - s.panels.wide - 12; at(s.panels.want, x, 12); x += 34; for (const kind in s.W.want) { const n = s.W.want[kind], boxed = s.boxed[kind] || 0, got = have(s, kind); for (let i = 0; i < n; i++) { if (i < boxed) at(A.glow.warm, x, 45, .5, 0, .8); at(i < got ? A.find[kind] : A.ghost[kind], x, 45, i < got ? .68 : .62); x += 46; } x += 8; }
    // things on their way to the boat's trays
    for (const f of s.flying) { const [tx, ty] = trayAt(s, f.n), k = ease(f.t), X = lerp(f.from[0], tx, k), Y = lerp(f.from[1], ty, k) - sin(PI * k) * 90; K = V.k * s.quality; put(art.find[key(f.b)], X, Y, k * TAU, lerp(.8, .44, k)); }
  }

  /* ================= dinner on the beach ================= */
  function finale(s, full) {
    if (s.state !== 'play') return; s.state = 'show'; letGoAll(s); s.goal = s.led = null; const night = s.night > .4, items = s.got.slice(0, 40); s.show = { T: 0, full, night, items, next: 1.9, n: 0, after: null, shown: 0 }; s.veil.style.opacity = 1; s.lastPaint = false; word('dinner', 3);
  }
  function showing(s, dt) {
    const q = s.show; q.T += dt; if (!q.ready) { if (q.T > .85) { q.ready = true; q.T = 0; q.bg = paintBeach(s, q.night); s.veil.style.opacity = 0; } return; }
    if (q.n < q.items.length) { if ((q.next -= dt) <= 0 && !(s.talking && /^n\d/.test(s.talking.k))) { q.n++; q.next = q.items.length > 12 ? .42 : .56; q.items[q.n - 1].at = q.T; sound('count' + min(8, (q.n - 1) % 9)); if (q.n <= 20) word('n' + q.n, 3); } }
    else if (q.after === null) { q.after = q.T; } else { const a = q.T - q.after; if (a > .6 && !q.yum) { q.yum = 1; sound('hooray'); word('yum', 3); } if (a > 2.2 && !q.sang) { q.sang = 1; sound('whale'); } if (a > 3.2 && !q.bye) { q.bye = 1; word('bye', 3); } if (a > 6.3) s.veil.style.opacity = 1; if (a > 7.1) { const o = s.o, r = { tries: 1, found: s.got.length, total: Object.values(s.W.want).reduce((x, y) => x + y, 0), full: q.full, special: s.fresh.length, shelf: s.shelf.length }; s.state = 'over'; stop(); o.onDone(r); return; } }
    if (floor(q.T / 1.1) !== floor((q.T - dt) / 1.1)) sound('fire', .8); if (s.o.music !== false && q.after !== null && s.t > s.noteAt) { s.noteAt = s.t + 1.1; sound('sun' + [0, 2, 4, 5, 4, 2][floor(q.T) % 6], .7); }
  }
  const HORIZON = 330;
  function paintBeach(s, night) {
    const Vw = s.w / s.h2 * VIEW, q = min(1.1, s.h2 / VIEW * s.quality), c = canvas(Vw * q, VIEW * q), g = c.getContext('2d', { alpha: false }), r = random(4), A = art; g.scale(q, q); g.lineCap = g.lineJoin = 'round'; g.fillStyle = night ? down(g, 0, HORIZON, '#0d1440', '#22307c', '#4a5cb0', '#8a90d4') : down(g, 0, HORIZON, '#4a4a9c', '#b56aa8', '#ff9a76', '#ffdb8a'); g.fillRect(0, 0, Vw, HORIZON); const stamp2 = (p, x, y, k = 1, f = 1, al = 1) => { g.globalAlpha = al; stamp(g, p, x, y, k, f); g.globalAlpha = 1; };
    stamp2(A.sky.stars, 0, 0, max(1, Vw / 1400), 1, night ? 1 : .35); stamp2(night ? A.sky.moon : A.sky.sun, Vw * .7, night ? 120 : HORIZON - 18, night ? 1.2 : 1.7); for (let i = 0; i < 4; i++) stamp2(A.sky.clouds[i % 2], Vw * (.1 + i * .27), 170 + (i * 53) % 80, .9, 1, night ? .25 : .6);
    g.fillStyle = night ? down(g, HORIZON, 560, '#5a6ec0', '#2c408c', '#1f3478') : down(g, HORIZON, 560, '#ffc98a', '#d9809c', '#5f6ab4'); g.fillRect(0, HORIZON, Vw, 300); for (let i = 0; i < 150; i++) { const y = HORIZON + 3 + r() * r() * 190, w = (8 + r() * 34) * (1 + (y - HORIZON) / 90), x = r() < .6 ? Vw * .7 + (r() - .5) * (60 + (y - HORIZON) * 1.6) : r() * Vw; oval(g, x, y, w, 1.3 + (y - HORIZON) * .008, night ? `rgba(220,230,255,${.12 + r() * .35})` : `rgba(255,240,190,${.12 + r() * .4})`); }
    stamp2(A.sky.island, Vw * .02 - 40, HORIZON + 5, .5, 1, night ? .8 : .9); stamp2(A.boat, Vw * .2, 500, .62); stamp2(A.float, Vw * .2, 514, .62);
    const beach = y => { g.beginPath(); g.moveTo(-9, 560 + y); g.bezierCurveTo(Vw * .25, 500 + y, Vw * .6, 560 + y, Vw + 9, 480 + y); g.lineTo(Vw + 9, 809); g.lineTo(-9, 809); g.fill(); }; for (const [y, col2] of [[-16, 'rgba(255,255,255,.4)'], [-8, 'rgba(255,255,255,.75)'], [0, '#c99a72']]) { g.fillStyle = col2; beach(y); } g.fillStyle = down(g, 510, 800, '#e8bd8a', '#ffdfa8', '#f0c48a'); beach(9); for (let i = 0; i < 260; i++) { const x = r() * Vw, y = 590 + r() * 210; oval(g, x, y, 4 + r() * 22, 1.5 + r() * 3, r() < .5 ? 'rgba(255,246,214,.35)' : 'rgba(180,120,80,.16)'); }
    tallPalm(g, Vw - 34, 700, 400, -96, 1.05, 3); tallPalm(g, Vw + 14, 730, 270, -30, .85, 5); tallPalm(g, 26, 712, 430, 66, 1.1, 8); for (const [x, y, n] of [[90, 772, 'leaves'], [Vw - 120, 770, 'leaves']]) { const q2 = random(3); g.save(); g.translate(x, y); g.scale(.9, .9); GROWS[n](g, q2, ['#1f5c42', '#3d9455', '#86c85c', '#c9ef8c'], [], 3); g.restore(); }
    // a long mat for everything that was found, and a shelf of driftwood for the special things
    g.fillStyle = '#c0813f'; g.beginPath(); g.roundRect(Vw * .09, 706, Vw * .82, 66, 12); g.fill(); g.fillStyle = '#ecc888'; g.beginPath(); g.roundRect(Vw * .09, 700, Vw * .82, 64, 12); g.fill(); for (let x = Vw * .09 + 8; x < Vw * .91; x += 13) line(g, 'rgba(160,100,40,.28)', 3, [x, 704], [x + 8, 760]); for (const y of [709, 755]) line(g, '#d1554f', 4, [Vw * .09 + 10, y], [Vw * .91 - 10, y]);
    const sw = min(800, Vw - 120), sx = Vw / 2 - sw / 2; for (const x of [sx + 40, sx + sw - 40]) line(g, '#d9b67c', 4, [x, -5], [x, 92]); dabs(g, path(`M${sx - 14} 84 Q${Vw / 2} 78 ${sx + sw + 14} 86 L${sx + sw + 8} 104 Q${Vw / 2} 100 ${sx - 8} 104 Z`), ['#6b4530', '#a87650', '#d8ab7c', '#f6dcb0'], 6, [sx - 14, 80, sx + sw + 14, 104], 90, 12, .2); return c;
  }
  function family(s) { const P = (o, x) => ({ p: pic(150, 156, g => seated(g, o), 66, 146, 1.5), ...x }); return s.kin || (s.kin = [P({ skin: 'b', hair: 'bun', hairColour: '#d9d3d8', top: ['#b5357c', '#f27aa8'], leaf: '#ffd1a0', trousers: '#7c2f6e', holding: 1 }, { x: -235, f: 1 }), P({ skin: 'a', hair: 'curls', top: ['#6a4fc0', '#b79cf5'], s: .66, holding: 1 }, { x: -132, f: 1 }), P({ skin: 'a', hair: 'curls', top: [SUIT[1], SUIT[2]], trousers: SUIT[0], holding: 1 }, { x: 132, f: -1 }), P({ skin: 'b', hair: 'long', top: ['#2a8f8a', '#7fe0c4'], leaf: '#fff0b0', trousers: '#a8503c', holding: 1 }, { x: 244, f: -1 }), P({ skin: 'c', hair: 'short', top: ['#d98a2c', '#ffd070'], s: .6, holding: 1 }, { x: 336, f: -1 })]); }
  function drawShow(s) {
    const q = s.show, A = art; if (!q.ready) return; const Vw = s.w / s.h2 * VIEW; V = { l: 0, t: 0, r: Vw, b: VIEW, w: Vw, h: VIEW }; K = s.h2 / VIEW * s.quality; flat(); add(false); G.drawImage(q.bg, 0, 0, s.cv.width, s.cv.height); const t = s.t, mid2 = Vw * .5, after = q.after === null ? 0 : q.T - q.after;
    if (after > 2.4 && after < 6.5) { const u = (after - 2.4) / 4, up = sin(PI * min(1, u)) * 130, p = s.flukes || (s.flukes = pic(240, 170, g => { g.fillStyle = down(g, -80, 80, '#3a5f94', '#24406e', '#1a2c54'); g.beginPath(); g.moveTo(-16, 84); g.quadraticCurveTo(-14, 10, -4, -20); g.bezierCurveTo(-30, -44, -80, -56, -112, -78); g.bezierCurveTo(-84, -76, -30, -74, 0, -46); g.bezierCurveTo(30, -74, 84, -76, 112, -78); g.bezierCurveTo(80, -56, 30, -44, 4, -20); g.quadraticCurveTo(16, 10, 18, 84); g.fill(); line(g, 'rgba(220,240,255,.5)', 4, [-100, -74], [-50, -60], [-6, -28]); }, 120, 85, 1.2)), h = min(p.h, up), x = Vw * .6; if (h > 2) { G.globalAlpha = 1; G.setTransform(K, 0, 0, K, x * K, (HORIZON + 32) * K); G.drawImage(p.c, 0, 0, p.c.width, h / p.h * p.c.height, -p.ax, -h, p.w, h); for (const q2 of [-1, 0, 1]) put(A.glow.white, x + q2 * 34, HORIZON + 32, 0, 1.1, .16, .95); } }
    put(A.tail, mid2 - 344, 640, .2 + .5 * sin(t * 9)); put(A.dog, mid2 - 316, 660, 0, .95); for (const k of family(s)) put(k.p, mid2 + k.x, 668 + 2 * sin(t * 2 + k.x) - (after > .6 && after < 2.4 ? abs(sin(t * 7 + k.x)) * 9 : 0), 0, k.f * 1.12, 1.12);
    for (const [x, a] of [[-26, .3], [26, -.3], [0, 1.4]]) { G.setTransform(K, 0, 0, K, 0, 0); G.globalAlpha = 1; line(G, '#6b3a26', 12, [mid2 + x - cos(a) * 34, 664 - sin(a) * 8], [mid2 + x + cos(a) * 34, 660 + sin(a) * 8]); } fire(mid2, 656, t);
    flat(); G.globalCompositeOperation = 'multiply'; G.fillStyle = q.night ? '#8f9ae0' : '#ffdccc'; G.fillRect(0, 0, s.cv.width, s.cv.height); add(true); const fl = .85 + .08 * sin(t * 9) + .06 * sin(t * 23); put(A.glow.fire, mid2, 630, 0, 2.1 * fl, 1.3 * fl, q.night ? .75 : .5); put(A.glow.fire, mid2, 640, 0, .7, .7, .5); for (let i = 0; i < 9; i++) { const u = (t * .4 + i * .31) % 1; put(A.glow.warm, mid2 + sin(i * 9 + t) * 30 * u + (i - 4) * 5, 630 - u * 190, 0, .1, undefined, 1 - u); } add(false);
    // the shelf, and everything lined up
    const sw = min(800, Vw - 120), gap = sw / SHELF.length; SHELF.forEach((k, i) => { const x = Vw / 2 - sw / 2 + gap * (i + .5), fresh = s.fresh.includes(k), got = s.shelf.includes(k), u = fresh ? ease((q.T - .5 - s.fresh.indexOf(k) * .4) * 1.8) : 1; put(got && u > .02 ? A.find[k] : A.ghost[k], x, 64 - (fresh ? sin(PI * u) * 30 : 0), 0, got ? .86 * (fresh ? .4 + .6 * u : 1) : .72, undefined, got ? 1 : .55); if (fresh && u > .5) { add(true); put(A.glow.warm, x, 62, 0, .8, undefined, .4 + .3 * sin(t * 3)); put(A.spark, x + 18 * cos(t * 2 + i), 56 + 12 * sin(t * 2.4 + i), t, .5); add(false); } });
    const list = q.items, step = min(58, Vw * .8 / max(1, list.length)); list.forEach((b, i) => { if (b.at === undefined) return; const u = min(1, (q.T - b.at) * 3.2), x = mid2 + (i - (list.length - 1) / 2) * step; put(A.find[key(b)], x, 730 - sin(PI * u) * 46 + (u < 1 ? 0 : 0), 0, min(1, step / 50) * (.5 + .45 * ease(u)) * (i === q.n - 1 ? 1.12 : 1)); });
  }
  function fire(x, y, t) { G.globalAlpha = .95; G.setTransform(K, 0, 0, K, x * K, y * K); for (const [w, h, c, k] of [[34, 92, '#ff7a2c', 0], [25, 68, '#ffb03c', 2], [14, 42, '#fff0a0', 4]]) { G.fillStyle = c; G.beginPath(); G.moveTo(-w, 4); for (const [a, b] of [[-.62, .5], [-.25, .92], [.12, .62], [.42, .98], [.76, .46]]) { const j = sin(t * 9 + a * 9 + k) * 5; G.quadraticCurveTo(w * (a - .24), -h * b * .5, w * a + j, -h * b * (.9 + .12 * sin(t * 13 + a * 7 + k))); } G.quadraticCurveTo(w * .95, -h * .3, w, 4); G.quadraticCurveTo(0, 16, -w, 4); G.fill(); } }

  /* ================= starting and stopping ================= */
  const CSS = `
  .diverSea { position: absolute; inset: 0; overflow: hidden; background: #2f9fc0; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .diverSea canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .diverSea .diverVeil { position: absolute; inset: 0; pointer-events: none; background: #0f5f86; opacity: 1; transition: opacity .8s; }
  `;
  function start(o) {
    stop();
    if (!document.getElementById('diverCss')) { const c = document.createElement('style'); c.id = 'diverCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'diverSea'; wrap.innerHTML = '<canvas></canvas><div class="diverVeil"></div>'; o.root.appendChild(wrap); art = art || makeArt();
    const level = lim(round(+o.level || 1), 1, 3), seed = o.seed ?? floor(Math.random() * 1e6), shelf = o.shelf || readShelf(), W = makeWorld(level, seed, shelf), cv = wrap.querySelector('canvas'), rnd = random(seed + 5);
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), veil: wrap.querySelector('.diverVeil'), W, L: W.L, level, rnd, t: 0, state: 'play', frame: 0, quality: o.quality || min(1.25, max(1, devicePixelRatio || 1)), fixed: !!o.quality, frames: 0, slow: 0, w: 0, h2: 0, hgt: 0, lasts: max(30, (o.playMs || 360000) / 1000), plain: 0,
      me: { x: W.start.x, y: 18, vx: 0, vy: 0, v: 0, dir: 1, face: 1, tilt: -1, h: 0, mode: 'swim', kick: 0, reach: 0, blink: 2, breath: 2, puff: 0, spin: 0, ouch: 0 }, cam: { x: W.start.x, y: 74 }, air: 1, bag: [], boxed: {}, got: [], found: 0, shelf: shelf.slice(), fresh: [], flying: [], fingers: new Map(), steer: null, goal: null, quiet: 0, safe: 2, hurts: 0,
      boat: { x: W.start.x - 190, y: 0, a: 0 }, gran: { cheer: 1 }, lamp: 0, lampOn: false, bits: [], soon: [], later: [], words: {}, jobs: [], tiles: new Map(), painted: 0, spares: [], far: [], wave: [], near2: [], behind: canvas(2, 2), lit: canvas(2, 2), shine: canvas(2, 2), noteAt: 1.8, surfaced: 0 };
    { let a = 0; while (a < W.w && clearance(W, a, 110) < 60) a += 20; let b = W.w; while (b > 0 && clearance(W, b, 110) < 60) b -= 20; W.sea = [a, b]; }
    s.motes = Array.from({ length: 44 }, () => ({ x: rnd() * 2000, y: rnd() * 1400, d: .75 + rnd() * .5, s: .5 + rnd() * .8, ph: rnd() * 9 })); s.D = dress(W); peopled(s); daylight(s);
    if (!art.kelp) { art.kelp = [kelpPic(660, 2), kelpPic(560, 5)]; art.ribbon = weedPic('ribbon'); art.grapes = weedPic('grapes'); } s.kelp = art.kelp; s.ribbon = art.ribbon; s.grapes = art.grapes;
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s); view(s); for (const k of [0, 1]) s.far[k] = paintFar(0, k);
    for (const [i, j] of tilesIn(s, s.view.l, s.view.t, s.view.r, s.view.b)) tileAt(s, i, j);
    if (o.sounds !== false && window.readyNow) for (const k in SOUNDS) if (o.music !== false || !MUSICAL.test(k)) s.jobs.push(() => readyNow('diver' + k, SOUNDS[k][0], SOUNDS[k][1]));
    for (let b = 1; b < W.bands; b++) for (const k of [0, 1]) s.jobs.splice(b * 4 + k * 2, 0, () => { s.far[b * 2 + k] = paintFar(b, k); }); const names = new Set(); for (const list of ['behind', 'still', 'sway']) for (const l of s.D[list].values()) for (const q of l) names.add(q.name); for (const n of names) if (!made.has(n)) s.jobs.push(() => growth(n));
    s.onHide = () => { letGoAll(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    s.soon.push({ in: 1, run: () => { word('dive', 2); sound('wash'); } }); draw(s); s.raf = requestAnimationFrame(loop);
  }
  // the weed he can chop, standing where it grows
  const weedPic = kind => pic(130, 130, g => { const r = random(6); if (kind === 'ribbon') for (const [x, l, k] of [[-26, 74, 1], [26, 78, -1], [-13, 98, -1], [14, 104, 1], [0, 86, 1]]) { const c = ['#8a8226', '#c9a53a', '#a8942e'][floor(r() * 3)]; g.fillStyle = down(g, -l, 6, '#f2e28a', c, '#4c5620'); g.beginPath(); g.moveTo(x * .3 - 5, 6); g.bezierCurveTo(x - 20 * k, -l * .3, x + 14 * k - 12, -l * .65, x - 8, -l); g.quadraticCurveTo(x + 4, -l - 6, x + 10, -l + 6); g.bezierCurveTo(x + 15 * k + 9, -l * .6, x - 12 * k + 12, -l * .3, x * .3 + 5, 6); g.fill(); line(g, 'rgba(255,248,190,.6)', 1.8, [x * .35, -4], [x + 4 * k, -l * .5], [x, -l + 10]); } else for (const [x, h, k] of [[-28, 54, -1], [26, 60, 1], [-10, 82, 1], [12, 72, -1]]) { line(g, '#2f7a3a', 4.5, [x * .4, 6], [x, -h * .5], [x + k * 6, -h]); for (let i = 0; i < 9; i++) { const u = .2 + i * .1, y = -h * u, X = x * (.4 + .6 * u) + k * 6 * u * u + (i % 2 ? 9 : -9) * (1.1 - u * .5), q = 7.4 - u * 1.8; circle(g, X, y, q, roundly(g, X, y, q, '#f4ffc8', '#9be04c', '#3b8a38')); circle(g, X - 2, y - 2.5, 1.6, '#fff'); } } oval(g, 0, 6, 24, 6, '#4c5620'); }, 65, 118, 1.5);
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = s.later.length = s.soon.length = 0; if (window.hushNow) hushNow('diver');
    for (const c of [s.cv, s.behind, s.lit, s.shine, ...s.far, ...[...s.tiles.values()].flatMap(t => [t.c, t.lit]), ...[...made.values()].flatMap(m => [m.p.c, m.lit && m.lit.c]), ...s.spares, s.show && s.show.bg]) if (c) c.width = c.height = 0;   // gives the memory back straight away
    made.clear();
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGoAll(s); cancelAnimationFrame(s.raf); if (window.hushNow) hushNow('diver'); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  function fit(s) { const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGoAll(s); return; } s.hidden = false; s.left = b.left; s.top = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.h2 && s.cv.width === round(w * s.quality)) return; if (s.w && (w !== s.w || h !== s.h2)) { letGoAll(s); if (s.show && s.show.ready) { s.show.bg.width = 0; s.w = w; s.h2 = s.hgt = h; s.show.bg = paintBeach(s, s.show.night); } } s.w = w; s.h2 = s.hgt = h; s.cv.width = round(w * s.quality); s.cv.height = round(h * s.quality); if (s.paused) draw(s); }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop); if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16; s.last = now; if (s.manual) return; let left = min(gap, 60) / 1000; while (left > 0 && st === s) { const d = min(left, .03); move(s, d); left -= d; } if (st !== s) return;
    nearby(s); draw(s); after(s); if (s.state === 'show') return; if (s.jobs.length) { s.jobs.shift()(); if (!s.opened && s.t > .3) { s.opened = true; s.veil.style.opacity = 0; } } else tooSlow(s, gap); if (s.frame % 2 && s.opened) paintAhead(s);
  }
  // sounds and speech are handed over once the picture is done
  const after = s => { while (s.later.length) s.later.shift()(); };
  function nearby(s) { if (s.frame % 6) return; s.near2 = s.me.mode === 'swim' ? usable(s).filter(u => hypot(u.x - s.me.x, u.y - s.me.y) < 260 && !(u.t.wait > 0)).slice(0, 6) : []; }
  // most frames late for two seconds: fewer, bigger dots, then less swaying and no nets of light either
  function tooSlow(s, gap) { if (s.fixed || gap > 700) return; s.frames++; s.spent = (s.spent || 0) + gap; if (gap > 21) s.slow++; if (s.spent < 2000) return; if (s.slow > s.frames / 2) { if (s.quality > .95) { s.quality = .9; fit(s); } else if (!s.plain) s.plain = 1; else if (s.quality > .7) { s.quality = .66; fit(s); } } s.frames = s.slow = s.spent = 0; }

  /* ---------- for the tests ---------- what to do next: { tap } or { hold } a place on the screen, or { wait } */
  function next() {
    const s = st; if (!s || s.state !== 'play') return null; const m = s.me; if (m.mode !== 'swim' || s.snip || s.soon.length && m.reach > 0) return { wait: 1 }; const a = aim(s) || { x: s.boat.x + 190, y: 24, boat: true }, [x, y] = a.boat ? [a.x, a.y] : stand(s, a); if (!a.boat && hypot(a.x - m.x, a.y - m.y) < REACH + 10 && seenAt(s, a.x, a.y)) return { tap: toScreen(s, a.x, a.y), what: a.what };
    const way = wayTo(s.W, m.x, m.y, x, y); if (!way) return { wait: 1, lost: 1 }; let p = way[min(1, way.length - 1)]; if (hypot(p[0] - m.x, p[1] - m.y) < 40 && way.length > 2) p = way[2]; const d = hypot(p[0] - m.x, p[1] - m.y) || 1, k = min(1, 300 / d); return { hold: toScreen(s, m.x + (p[0] - m.x) * k, m.y + (p[1] - m.y) * k).map((v, i) => lim(v, 100, (i ? s.h2 : s.w) - 20)), boat: a.boat };
  }
  const seenAt = (s, x, y) => { const [a, b] = toScreen(s, x, y); return a > 110 && b > 10 && a < s.w - 10 && b < s.h2 - 10; };
  function memory() { const s = st, all = [], add2 = o => { if (!o) return; if (o.c instanceof HTMLCanvasElement) all.push(o.c); else if (o instanceof HTMLCanvasElement) all.push(o); else if (Array.isArray(o)) o.forEach(add2); else if (typeof o === 'object') Object.values(o).forEach(add2); }; add2(art); for (const m of made.values()) { all.push(m.p.c); if (m.lit) all.push(m.lit.c); } const sum = l => l.reduce((n, c) => n + c.width * c.height * 4, 0) / 1e6, pictures = sum([...new Set(all)]), tiles = s ? sum([...s.tiles.values()].flatMap(t => [t.c, t.lit]).filter(Boolean)) : 0, rest = s ? sum([s.behind, s.lit, s.shine, ...s.far.filter(Boolean), ...s.spares]) : 0; return { pictures, tiles, rest, screen: s ? sum([s.cv]) : 0, all: pictures + tiles + rest }; }
  window.LagoonDiver = { start, stop, pause, resume, LINES, _st: () => st, _next: next, _day: p => { st.fixedDay = p; daylight(st); }, _art: () => art, _memory: memory, _draw: () => st && draw(st),
    _rules: { makeWorld, check, wayBack, wayTo, clearance, flow, nodeAt, load, LEVELS, KINDS, BAG, SPEED, pick, ride, hurt, tapped, usable, finale, view, SHELF },
    _touch: (kind, x, y, id = 1, type = 'pointer' + kind) => ({ down: onDown, move: onMove, up: onUp })[kind]({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} }),
    _stepOnly: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); if (st === s) after(s); }, _step: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); if (st === s) { while (s.jobs.length) s.jobs.shift()(); s.frame = s.frame - s.frame % 6 + 6; nearby(s); draw(s); after(s); } } };
})();
