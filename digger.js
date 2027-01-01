/* Glimmer Mine. A dwarf digs down into a mountain for gems and lines them up on a shelf.
   Control: hold a finger and he walks or digs towards it, and stops when it lifts. A quick tap sends him to that place.
   He can go anywhere but into a boulder, up as well as down, so there is nowhere to get stuck.
   Everything is on a grid (the mine): each place is dug (open) or not. The smooth tunnels are only how that's drawn.
     Gems       in the dirt, told apart by shape and colour. Ones the shelf wants go in its rows; any others go in the sack
     Boulders   dig out the place under one and it wobbles and creaks for WOBBLE seconds, then falls down the shaft and breaks.
                After a short drop it may stay whole, but only if that leaves a way to every place in the mine (roomLeft).
                On his head: a bonk, stars, and on levels 2 and 3 a gem may bounce out, to pick up again
     Goblins    sleep in caves of their own until a tunnel lets them out. They come after him for a while, slower than he walks,
                then lose interest. One that catches him holds a gem up, cackles, and runs for the top with it (steal: how many times
                in a game, the seconds between, how fast, always slower than he walks, and how long it stops now and then to look back and cackle). Catching the goblin gets the gem back; a
                flash of the lantern or a falling boulder makes it drop it. Otherwise it's off over the hill, and the mine grows
                another gem of that kind if it has to (restock), so the shelf can always be filled
     Surprises  a fossil, a treasure chest, a geode (three taps), a sleepy mole
   The cart takes him home from deep down. Nothing for FIND_HELP seconds: sparks lead to the nearest gem that's wanted.
   When the shelf is full he rides up, the gems line up outside his hut and are counted, and that's the end.
   Levels (LEVELS): 1 any six gems of three colours; 2 nine, more rocks, two goblins, and colours that aren't wanted; 3 a
   bigger mine, an order to fetch, hard stone that's slow to dig, and goblins that come looking for him.
   Mines are made up (make) from a seed and checked (check): tools/digger-mines.py does that for thousands, and plays some.
   Time is the game's own: nothing uses setTimeout, so a pause, a hidden page or stop() stops all of it.
   Drawing: the ground is kept as square pictures (chunks) with the tunnels, the gems and their glows already in them. Each is painted
   a quarter at a time, a few milliseconds a frame (catchUp), and digging only paints the new bit of tunnel. The dwarf, the goblins
   and the dark round the lantern are ready-made pictures too, so a frame is mostly putting pictures down.
   Touches only write down what's wanted; the next frame does it. Sounds are made one a frame at the start.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   GemDigger.start({ root, level, goblins, hint, sounds, say(text), onDone({ tries, gems, extra }) })   .pause()   .resume()   .stop()
     seed: the same mine every time (for tests) */
(() => {
  const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const KINDS = ['red', 'green', 'blue', 'yellow', 'purple', 'white', 'pink', 'orange'];
  const LINES = { start: 'Dig for gems!', dig: 'Dig!', rock: 'Big rock!', run: 'Run!', goblin: 'Goblin!', phew: 'Phew!', bonk: 'Bonk!', stop: 'Stop, thief!', got: 'Got it!', gone: 'Gone!', flash: 'Flash!', home: 'Going up!', fossil: 'Fossil!', chest: 'Treasure!', geode: 'Crack!', mole: 'Hello, mole!', all: 'All the gems!', done: 'You did it!' };
  for (const k of KINDS) { const name = k[0].toUpperCase() + k.slice(1); LINES[k] = name + ' gem!'; LINES[k + 's'] = name + ' gems!'; }
  NUMBERS.forEach((word, i) => { LINES['n' + (i + 1)] = word + '!'; });
  const LEVELS = {
    1: { cols: 15, rows: 17, want: [2, 2, 2], others: 0, rocks: 9, over: 1, caves: 2, goblins: 1, hard: 0, speed: 1.1, sense: 5, chase: 3, drop: 0, steal: { most: 1, gap: 60, speed: 2, rest: 1.1 } },
    2: { cols: 19, rows: 22, want: [3, 3, 3], others: 1, rocks: 18, over: 3, caves: 3, goblins: 2, hard: 0, speed: 1.7, sense: 8, chase: 7, drop: 0.5, steal: { most: 3, gap: 35, speed: 3, rest: 0.8 } },
    3: { cols: 25, rows: 30, want: [4, 3, 3, 2], others: 2, rocks: 30, over: 5, caves: 4, goblins: 3, hard: 7, speed: 2.1, sense: 13, chase: 11, drop: 0.5, roam: true, steal: { most: 5, gap: 28, speed: 3.4, rest: 0.6 } },
  };
  const WALK = 5, DIG = [0.3, 0.34, 0.42, 0.38, 0.46], HARD = 1.3, CART = 12;     // places a second; seconds a place
  const WOBBLE = 1.8, FIND_HELP = 20, FLASH_FULL = 5, FLASH_REACH = 5.5, TAP_TIME = 300, HOME = 5;   // HOME: the column his hut's door is by
  const SIDE = 4, PAINT_MS = 4, KEEP = 30;            // places across a chunk, how long a frame may spend painting them, and how many are kept
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  let st = null;

  /* ---------- making a mine ---------- */
  const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // the same number for the same place every time, for decoration
  const hash = (x, y, n = 0) => { let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(n + 11, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const layerOf = (y, rows) => clamp(Math.floor(y / rows * 5), 0, 4);

  function make(level, seed) {
    for (let go = 0; go < 200; go++) { const m = build(level, seed + go * 7919); if (m && !check(m).length) return m; }
    throw new Error('no mine for seed ' + seed);
  }
  function build(level, seed) {
    const L = LEVELS[level], { cols, rows } = L, rnd = seeded(seed), any = n => Math.floor(rnd() * n), n = cols * rows;
    const mix = list => { list = list.slice(); for (let i = list.length - 1; i > 0; i--) { const j = any(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const m = { level, seed, cols, rows, open: new Uint8Array(n), hard: new Uint8Array(n), item: Array(n).fill(null), rocks: [], homes: [], caves: [] };
    const at = (x, y) => y * cols + x, inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows, taken = [];
    const clear = (x, y, gap) => inside(x, y) && !m.open[at(x, y)] && taken.every(t => Math.max(Math.abs(t[0] - x), Math.abs(t[1] - y)) >= gap);
    const put = (x, y, item) => { m.item[at(x, y)] = item; taken.push([x, y]); };
    // caves: the first ones are the goblins', spread down the mine and away from where he comes in
    for (let i = 0; i < L.caves; i++) {
      const own = i < L.goblins;
      for (let go = 0; go < 200; go++) {
        const w = 3, h = own ? 1 : 1 + any(2), x = 1 + any(cols - w - 2), from = own ? 0.34 + 0.56 * i / L.goblins : 0.25, y = clamp(Math.floor(rows * (from + rnd() * (own ? 0.5 / L.goblins : 0.6))), 4, rows - 2 - h);
        if (m.caves.some(c => Math.abs(c.x - x) < 6 && Math.abs(c.y - y) < 4)) continue;
        m.caves.push({ x, y, w, h }); for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) m.open[at(x + a, y + b)] = 1;
        if (own) m.homes.push({ x: x + 1, y }); break;
      }
    }
    if (m.homes.length < L.goblins) return null;
    // gems: shared out from top to bottom, so the easy ones come first and there's always a reason to go deeper
    const kinds = mix(KINDS), want = mix(L.want).map((need, i) => ({ k: kinds[i], need })); m.want = want;
    const gems = mix(want.flatMap(w => Array(w.need + 1).fill(w.k)).concat(...kinds.slice(want.length, want.length + L.others).map(k => [k, k])));
    put(HOME + any(3) - 1, 2, { t: 'gem', k: want[0].k }); gems.splice(gems.indexOf(want[0].k), 1);
    for (let i = 0; i < gems.length; i++) {
      let done = false;
      for (let go = 0; go < 150 && !done; go++) {
        const band = (rows - 4) / gems.length, y = clamp(Math.floor(3 + i * band + rnd() * (band + 1 + go / 40)), 2, rows - 1), x = any(cols);
        if (clear(x, y, go < 100 ? 3 : 2)) { put(x, y, { t: 'gem', k: gems[i] }); done = true; }
      }
      if (!done) return null;
    }
    const surprises = [['chest', level > 1 ? 2 : 1], ['geode', level > 1 ? 2 : 1], ['fossil', level + 1], ['mole', 1]];
    for (const [t, count] of surprises) for (let i = 0; i < count; i++) for (let go = 0; go < 120; go++) {
      const x = any(cols), y = t === 'fossil' ? Math.floor(rows * (0.2 + rnd() * 0.3)) : 3 + any(rows - 4);
      if (clear(x, y, 2)) { put(x, y, { t, k: want[any(want.length)].k, hits: 0, v: any(2) }); break; }
    }
    // boulders: always on something solid, never touching one another, one of them over each goblin's cave (the trick for older children)
    const rock = (x, y) => { m.rocks.push({ x, y, state: 'rest', t: 0, v: 0, fell: 0 }); taken.push([x, y]); };
    if (level > 1) for (const h of m.homes) { const x = h.x + any(3) - 1, y = h.y - 2; if (clear(x, y, 2) && !m.open[at(x, y + 1)]) rock(x, y); }
    // and some right on top of a gem, so taking it brings the boulder down
    let over = L.over; for (const i of mix([...m.item.keys()].filter(j => m.item[j] && m.item[j].t === 'gem' && j >= cols * 4))) { const x = i % cols, y = Math.floor(i / cols) - 1; if (over && !m.open[at(x, y)] && taken.every(t => (t[0] === x && t[1] === y + 1) || Math.max(Math.abs(t[0] - x), Math.abs(t[1] - y)) >= 2)) { rock(x, y); over--; } }
    for (let go = 0; go < 900 && m.rocks.length < L.rocks; go++) {
      const x = any(cols), y = 1 + any(rows - 2);
      if (Math.abs(x - HOME) < 2 && y < 4) continue;
      if (taken.some(t => Math.abs(t[0] - x) + Math.abs(t[1] - y) < 2) || m.rocks.some(r => Math.max(Math.abs(r.x - x), Math.abs(r.y - y)) < 3 - (go > 500))) continue;
      if (!m.open[at(x, y)] && !m.open[at(x, y + 1)]) rock(x, y);
    }
    // hard stone: lumps of it in the lower half
    for (let i = 0; i < L.hard; i++) { const cx = any(cols), cy = Math.floor(rows * (0.45 + rnd() * 0.5)); for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (inside(x, y) && !m.open[at(x, y)] && !m.item[at(x, y)] && rnd() < 0.75 && !m.rocks.some(r => r.x === x && r.y === y)) m.hard[at(x, y)] = 1; }
    return m;
  }
  // every place he can get to from (x, y): all but the boulders can be dug or walked. y -1 is the grass
  function reach(m, x, y) {
    const { cols, rows } = m, no = solids(m), seen = new Uint8Array(cols * (rows + 1)), list = [(y + 1) * cols + x]; seen[list[0]] = 1;
    for (let i = 0; i < list.length; i++) { const a = list[i] % cols, b = Math.floor(list[i] / cols); for (let q = 0; q < 4; q++) { const c = a + DX[q], d = b + DY[q], j = d * cols + c; if (c >= 0 && d >= 0 && c < cols && d <= rows && !seen[j] && !no[j]) { seen[j] = 1; list.push(j); } } }
    return { seen, count: list.length };
  }
  function solids(m) { const no = new Uint8Array(m.cols * (m.rows + 1)); for (const r of m.rocks) if (r.state !== 'fall') no[(r.y + 1) * m.cols + r.x] = 1; return no; }
  // what's wrong with a mine as it starts, as a list (empty: nothing)
  function check(m) {
    const bad = [], { cols, rows } = m, got = reach(m, HOME, -1), L = LEVELS[m.level];
    if (got.count !== cols * (rows + 1) - m.rocks.length) bad.push('a place is shut in by boulders');
    for (const w of m.want) { let n = 0; m.item.forEach((it, i) => { if (it && it.t === 'gem' && it.k === w.k && got.seen[i + cols]) n++; }); if (n < w.need) bad.push(`only ${n} of ${w.need} ${w.k}`); }
    for (const r of m.rocks) { const i = r.y * cols + r.x; if (m.item[i] || m.open[i]) bad.push('a boulder on top of something'); if (r.y + 1 < rows && m.open[i + cols]) bad.push('a boulder with nothing under it'); }
    if (m.rocks.length < L.rocks * 0.6) bad.push('too few boulders');
    if (m.homes.length !== L.goblins) bad.push('a goblin with no cave');
    m.item.forEach((it, i) => { if (it && m.open[i]) bad.push('something in an open place'); });
    return bad;
  }

  /* ---------- what's where ---------- */
  const isOpen = (s, x, y) => y < 0 ? y === -1 && x >= 0 && x < s.cols : y < s.rows && x >= 0 && x < s.cols && !!s.open[y * s.cols + x];
  const inMine = (s, x, y) => x >= 0 && x < s.cols && y >= -1 && y < s.rows;
  const rockAt = (s, x, y) => s.rocks.find(r => r.state !== 'fall' && r.x === x && r.y === y);
  const itemAt = (s, x, y) => y >= 0 && y < s.rows && x >= 0 && x < s.cols ? s.item[y * s.cols + x] : null;
  // the cheapest way: tunnels first, round boulders, and not under one if there's another way. A list of places, or null
  function wayTo(s, x, y, goals) {
    const { cols, rows } = s, n = cols * (rows + 1), no = solids(s), cost = new Int32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), queue = [[(y + 1) * cols + x]], goal = new Set(goals.map(g => (g.y + 1) * cols + g.x)); cost[queue[0][0]] = 0;
    for (let c = 0; c < queue.length; c++) for (const i of queue[c] || []) {
      if (cost[i] !== c) continue;
      if (goal.has(i)) { const way = []; for (let k = i; from[k] >= 0; k = from[k]) way.unshift({ x: k % cols, y: Math.floor(k / cols) - 1 }); return way; }
      const a = i % cols, b = Math.floor(i / cols);
      for (let q = 0; q < 4; q++) {
        const e = a + DX[q], f = b + DY[q], j = f * cols + e; if (e < 0 || f < 0 || e >= cols || f > rows || no[j]) continue;
        const open = !f || s.open[j - cols], it = f && s.item[j - cols], step = open ? 2 : (s.hard[j - cols] ? 11 : 4) + (it && it.t === 'geode' ? 12 : 0) + (no[j - cols] ? 9 : 0);
        if (c + step < cost[j]) { cost[j] = c + step; from[j] = i; (queue[c + step] = queue[c + step] || []).push(j); }
      }
    }
    return null;
  }
  function firstStep(s, goals, id) {   // 0 to 3, -1 he's there, -2 no way
    const p = s.p, key = [p.cx, p.cy, s.rev, id].join(); if (s.stepKey !== key) { const way = wayTo(s, p.cx, p.cy, goals); s.stepKey = key; s.stepDir = !way ? -2 : way.length ? dirOf(p, way[0]) : -1; } return s.stepDir;
  }
  // how many steps along the tunnels from every open place to (x, y), for the goblins. -1: no way
  function steps(s, x, y) {
    const d = new Int16Array(s.cols * s.rows).fill(-1); if (y < 1 || !isOpen(s, x, y)) return d;
    const no = solids(s), list = [y * s.cols + x]; d[list[0]] = 0;
    for (let i = 0; i < list.length; i++) { const a = list[i] % s.cols, b = Math.floor(list[i] / s.cols); for (let q = 0; q < 4; q++) { const c = a + DX[q], e = b + DY[q], j = e * s.cols + c; if (e < 0 || !isOpen(s, c, e) || no[j + s.cols] || d[j] >= 0) continue; d[j] = d[list[i]] + 1; list.push(j); } }
    return d;
  }

  // and how many up to the daylight, for one that's stolen a gem
  function stepsUp(s) {
    if (s.upRev === s.rev) return s.up; const d = new Int16Array(s.cols * s.rows).fill(-1), no = solids(s), list = []; for (let x = 0; x < s.cols; x++) if (s.open[x] && !no[x + s.cols]) { d[x] = 0; list.push(x); }
    for (let i = 0; i < list.length; i++) { const a = list[i] % s.cols, b = Math.floor(list[i] / s.cols); for (let q = 0; q < 4; q++) { const c = a + DX[q], e = b + DY[q], j = e * s.cols + c; if (e < 0 || !isOpen(s, c, e) || no[j + s.cols] || d[j] >= 0) continue; d[j] = d[list[i]] + 1; list.push(j); } }
    s.upRev = s.rev; return s.up = d;
  }

  /* ---------- sounds ---------- */
  const noise = () => Math.random() * 2 - 1, fade = (t, secs) => Math.pow(1 - clamp(t / secs, 0, 1), 2);
  const soft = (amount, wave) => { let y = 0; return t => y += (wave(t) - y) * amount; };   // takes the hiss off
  const bell = (f, secs) => t => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.76 * t) * fade(t, secs / 2)) * fade(t, secs) * 0.5;
  const SOUNDS = {
    ...Object.fromEntries([0, 1, 2, 3].map(i => ['crunch' + i, [0.11, () => soft(0.22 + i * 0.07, t => noise() * (Math.sin(t * (260 + i * 70)) > -0.3 ? 1.5 : 0.3) * fade(t, 0.11)), 0.5]])),
    clink: [0.22, () => t => (Math.sin(TAU * 1730 * t) + Math.sin(TAU * 2480 * t) * 0.6) * fade(t, 0.2) * 0.3 + noise() * fade(t, 0.02) * 0.4, 0.5],
    ...Object.fromEntries(KINDS.map((k, i) => { const f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][i] / 12); return ['gem' + k, [0.75, () => { const a = bell(f, 0.7), b = bell(f * 1.5, 0.6); return t => a(t) + (t > 0.09 ? b(t - 0.09) : 0); }, 0.55]]; })),
    shelf: [0.16, () => t => Math.sin(TAU * (420 + 900 * t) * t) * fade(t, 0.15) * 0.6, 0.45],
    creak: [0.5, () => t => { const p = (t * (62 + 24 * Math.sin(t * 21))) % 1; return (p < 0.12 ? 1 - p * 8 : 0) * Math.sin(TAU * 410 * t) * Math.sin(Math.PI * t / 0.5) * 0.9; }, 0.6],
    trickle: [0.4, () => soft(0.5, t => (Math.random() < 0.05 ? noise() * 2 : 0) * fade(t, 0.4)), 0.5],
    crash: [0.6, () => soft(0.1, t => noise() * fade(t, 0.55) * 2 + Math.sin(TAU * 60 * t) * fade(t, 0.35)), 0.7],
    bonk: [0.5, () => t => Math.sin(TAU * (210 - 120 * t) * t) * fade(t, 0.16) * 0.9 + Math.sin(TAU * (760 + 90 * Math.sin(t * 40)) * t) * fade(t, 0.5) * 0.22, 0.7],
    cackle: [0.72, () => t => { const u = t % 0.12, i = Math.floor(t / 0.12), f = 430 + (i % 2) * 90 - i * 24; return ((f * u) % 1 * 2 - 1 + Math.sin(TAU * f * 2.02 * u)) * Math.sin(Math.PI * u / 0.12) * (1 - t / 0.9) * 0.4; }, 0.45],
    giggle: [0.65, () => t => { const u = t % 0.13, i = Math.floor(t / 0.13); return Math.sin(TAU * (640 + 110 * (i % 2) - i * 22) * u - 6 * u) * Math.sin(Math.PI * u / 0.13) * (1 - t / 0.75) * 0.5; }, 0.45],
    eek: [0.35, () => t => Math.sin(TAU * (620 + 1500 * t) * t) * fade(t, 0.35) * 0.4, 0.45],
    flash: [0.55, () => { const a = bell(990, 0.5); return t => a(t) * 0.7 + Math.sin(TAU * (300 + 1900 * t) * t) * fade(t, 0.4) * 0.3; }, 0.5],
    pop: [0.09, () => t => Math.sin(TAU * (380 + 3800 * t) * t) * fade(t, 0.09) * 0.7, 0.5],
    roll: [0.24, () => soft(0.12, t => noise() * (0.6 + 0.4 * Math.sin(t * 160)) * Math.sin(Math.PI * t / 0.24) * 2), 0.4],
    hooray: [0.82, () => { const notes = [523, 659, 784, 1047].map(f => bell(f, 0.5)); return t => notes.reduce((sum, b, i) => sum + (t > i * 0.1 ? b(t - i * 0.1) : 0), 0) * 0.5; }, 0.6],
  };
  const made = new Set(), wave = key => { const one = SOUNDS[key][1](); return t => clamp(one(t), -1, 1); };
  function play(s, key, volume = 1) {
    if (!s.o.sounds || document.hidden || s.silent) return; made.add(key);
    playNow('digger-' + key, SOUNDS[key][0], wave(key), SOUNDS[key][2] * volume);   // audio.js. No playMade when it can't: starting one of those froze an iPad for most of a second
  }
  // things that take a moment to make, one a frame when there's nothing else to do: the sounds, the dark at each depth, and the ways he and the goblins stand
  function warmUp(s) {
    s.warm = Object.keys(SOUNDS).filter(k => !made.has(k) && s.o.sounds && window.readyNow).map(key => () => { if (!made.has(key)) { made.add(key); readyNow('digger-' + key, SOUNDS[key][0], wave(key)); } });
    for (let i = 0; i < 6; i++) s.warm.push(() => darkSprite(s, i));
    for (const g of s.goblins) for (const mood of ['asleep', 'sneak', 'grab', 'fright']) for (let n = 0; n < (mood === 'asleep' ? 1 : PHASES); n++) s.warm.push(() => goblinPose(s, g.look, mood, n));
  }

  /* ---------- talking: one line at a time, never cut off. A newer line takes the place of one that's waiting; a gem's colour keeps its place ---------- */
  function say(s, key, again = 0, keep = false) {
    const now = performance.now(); if (s.silent || (again && now - (s.saidAt[key] ?? -1e9) < again * 1000)) return;
    if (s.talking) { if (!s.waiting || keep || !s.waiting.keep) s.waiting = { key, keep, at: now }; return; }
    s.saidAt[key] = now; s.talking = true;
    const over = () => { if (st !== s || !s.talking) return; s.talking = false; const next = s.waiting; s.waiting = null; if (next && performance.now() - next.at < 2600) say(s, next.key, 0, next.keep); };
    let ended = false; const end = () => { if (!ended) { ended = true; over(); } };
    Promise.resolve(s.o.say(LINES[key])).then(end, end);
  }

  /* ---------- starting and stopping ---------- */
  const CSS = `
  .diggerWrap { position: absolute; inset: 0; overflow: hidden; background: #2b1c17; touch-action: none; user-select: none; -webkit-user-select: none; }
  .diggerWrap canvas { position: absolute; display: block; }
  .diggerWrap .diggerFly { pointer-events: none; z-index: 5; left: 0; top: 0; }
  .diggerButton { position: absolute; z-index: 3; box-sizing: border-box; padding: 0; border: 5px solid #5b3a1e; border-radius: 50%; background: #ffe2a0; box-shadow: 0 6px 0 #3a2413, 0 10px 14px rgba(0,0,0,.35); transition: opacity .25s, transform .12s; }
  .diggerButton:active { transform: scale(.94); }
  .diggerButton.diggerAway { opacity: 0; pointer-events: none; }
  .diggerButton svg { position: absolute; inset: 7%; width: 86%; height: 86%; pointer-events: none; }
  .diggerLamp { background: conic-gradient(#ffd34d calc(var(--full, 1) * 360deg), #77675a 0); }
  .diggerLamp.diggerReady { box-shadow: 0 6px 0 #3a2413, 0 0 20px 6px rgba(255,214,90,.6); }
  .diggerShow { position: absolute; z-index: 4; left: 70%; top: 4%; transform: translateX(-50%); display: grid; gap: 1.2vh; padding: 2.2vh 2.4vw; border-radius: 26px; background: #7a4b27; border: 8px solid #4f2e15; box-shadow: inset 0 0 0 4px #a9713f, 0 14px 30px rgba(0,0,0,.35); }
  .diggerShow > div { display: flex; gap: 1.2vw; justify-content: flex-start; border-bottom: 6px solid #4f2e15; padding: 0 .6vw .5vh; }
  .diggerShow span { position: relative; display: block; opacity: 0; }
  .diggerShow span.diggerIn { opacity: 1; animation: diggerPopIn .35s cubic-bezier(.3,1.6,.5,1); }
  @keyframes diggerPopIn { from { transform: scale(0); } }
  .diggerShow canvas { position: static; }
  .diggerShow span.diggerCounted { animation: diggerCountHop .5s ease-out; }
  @keyframes diggerCountHop { 40% { transform: translateY(-18%) scale(1.22); } }
  .diggerShow b { position: absolute; right: -6px; bottom: -4px; min-width: 1.5em; box-sizing: border-box; padding: 0 .25em; border-radius: 1em; background: #fff8e1; color: #4f2e15; text-align: center; font: 800 clamp(18px, 3.2vh, 28px)/1.5 system-ui, sans-serif; opacity: 0; }
  .diggerShow span.diggerCounted b { opacity: 1; }
  `;
  const LAMP = '<svg viewBox="0 0 100 100"><path d="M36 26a14 14 0 0 1 28 0" fill="none" stroke="#4a3526" stroke-width="6"/><path d="M32 30h36l6 12H26zM28 80h44l4 10H24z" fill="#b5652f" stroke="#4a3526" stroke-width="4" stroke-linejoin="round"/><rect x="31" y="42" width="38" height="38" fill="#fff3b8" stroke="#4a3526" stroke-width="4"/><path d="M50 46c10 12 11 18 9 23-3 9-15 9-18 0-2-6 5-10 9-23z" fill="#ff8f1f"/><path d="M50 58c5 7 5 10 4 12-2 4-6 4-8 0-1-3 2-5 4-12z" fill="#ffe14a"/></svg>';
  const LIFT = '<svg viewBox="0 0 100 100"><path d="M50 4 30 26h12v14h16V26h12z" fill="#3f9b4f" stroke="#235c2e" stroke-width="4" stroke-linejoin="round"/><path d="M14 46h72l-9 34H23z" fill="#8d9aa6" stroke="#3b444c" stroke-width="5" stroke-linejoin="round"/><path d="M17 56h66" stroke="#3b444c" stroke-width="4"/><circle cx="34" cy="86" r="9" fill="#5b3a1e" stroke="#2c1a0c" stroke-width="4"/><circle cx="66" cy="86" r="9" fill="#5b3a1e" stroke="#2c1a0c" stroke-width="4"/></svg>';

  function start(o) {
    stop();
    if (!document.getElementById('diggerCss')) { const c = document.createElement('style'); c.id = 'diggerCss'; c.textContent = CSS; document.head.appendChild(c); }
    const level = clamp(+o.level || 1, 1, 3), seed = o.seed ?? Math.floor(Math.random() * 1e9), wrap = document.createElement('div'); wrap.className = 'diggerWrap';
    wrap.innerHTML = `<canvas class="diggerView"></canvas><canvas class="diggerShelf"></canvas><button class="diggerButton diggerLift diggerAway" aria-label="Ride home">${LIFT}</button><button class="diggerButton diggerLamp diggerReady" aria-label="Flash the lantern">${LAMP}</button>`; o.root.appendChild(wrap);
    const mine = make(level, seed), find = name => wrap.querySelector('.' + name);
    const s = st = { o, L: LEVELS[level], ...mine, rnd: seeded(seed + 1), wrap, view: find('diggerView'), shelf: find('diggerShelf'), lift: find('diggerLift'), lamp: find('diggerLamp'), c: find('diggerView').getContext('2d', { alpha: false }),
      mode: 'play', t: 0, paused: false, raf: 0, last: 0, chunks: new Map(), spareChunks: [], sprites: {}, part: new Map(), ladder: new Uint8Array(mine.cols * mine.rows), loose: [], bits: [], pets: [], script: [], scriptT: 0, saidAt: {},
      p: { x: HOME, y: -1, cx: HOME, cy: -1, to: null, k: 0, way: 1, dir: -1, face: 1, move: 0, swing: 0, dazed: 0, safe: 0, happy: 0 }, aim: null, fingers: new Map(), steer: null, touched: false,
      have: Object.fromEntries(mine.want.map(w => [w.k, 0])), sack: [], flying: 0, charge: 1, flash: 0, foundAt: 0, rev: 0, stolen: 0, stoleAt: -1e9, got: 0, away: 0, todo: [], guide: null, guideAt: -9, cam: { x: 0, y: -4 }, shake: 0, bonks: 0, pinched: 0, falls: 0, slow: [], dpr: 1, started: performance.now() };
    s.goblins = o.goblins === false ? [] : s.homes.map((h, i) => ({ x: h.x, y: h.y, cx: h.x, cy: h.y, to: null, k: 0, home: h, state: 'sleep', t: 0, rest: 0, face: 1, look: i, carry: null, move: 0 }));
    s.glows = glowsOf(s);
    s.onSize = new ResizeObserver(() => { if (st === s) layout(s); }); s.onSize.observe(wrap);
    wrap.addEventListener('pointerdown', e => down(s, e)); wrap.addEventListener('pointermove', e => moved(s, e)); wrap.addEventListener('pointerup', e => up(s, e)); wrap.addEventListener('pointercancel', e => s.fingers.delete(e.pointerId) && let_go(s, e.pointerId));
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    button(s.lamp, () => s.todo.push(() => shine(s))); button(s.lift, () => s.todo.push(() => ride(s)));
    layout(s); s.cam = camGoal(s);
    say(s, 'start');
    if (level > 1) s.want.forEach((w, i) => s.script.push({ after: i ? 0.5 : 0.3, quiet: true, run: () => order(s, w) }));   // what to fetch, and that row lights up: "Red gems!", or "Two! Red gems!" on level 3
    s.last = performance.now(); s.raf = requestAnimationFrame(() => frame(s));
  }
  // on the finger lifting over it, not on a click: the browser drops the click when a tap wobbles
  function button(el, run) { el.addEventListener('pointerup', e => { const r = el.getBoundingClientRect(); if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) run(); }); }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.onSize.disconnect(); s.wrap.remove();
    for (const c of [s.view, s.shelf, ...[...s.chunks.values()].map(k => k.cv), ...s.spareChunks]) c.width = c.height = 0;   // gives the memory back at once
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; cancelAnimationFrame(s.raf); s.fingers.clear(); s.steer = null; }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = performance.now(); s.raf = requestAnimationFrame(() => frame(s)); }
  function frame(s) {
    if (st !== s || s.paused) return; s.raf = requestAnimationFrame(() => frame(s));
    const now = performance.now(), gone = now - s.last; s.last = now;
    if (now > (s.lookAt || 0)) { s.lookAt = now + 120; s.unseen = !s.wrap.offsetParent; }
    if (document.hidden || s.unseen || !s.cs) return;   // nobody can see it: time stands still
    // a tablet that can't keep up draws fewer dots
    if (s.dpr > 1 && gone < 200) { s.slow.push(gone); if (s.slow.length === 90) { s.slow.sort((a, b) => a - b); if (s.slow[45] > 27) { s.coarse = true; layout(s); } s.slow = []; } }
    // a slow moment is made up in small steps, so the game keeps its pace on a busy tablet; after a long gap it just carries on
    for (let left = Math.min(gone, 250); left > 0 && st === s; left -= 50) tick(s, Math.min(left, 50) / 1000);
    if (st === s) { draw(s); if (!s.painting && s.warm.length) s.warm.shift()(); }
  }

  /* ---------- sizes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const sw = Math.round(clamp(W * 0.17, 120, 240)), dpr = s.coarse ? 1 : Math.min(1.25, devicePixelRatio || 1), vw = W - sw, cs = Math.round(clamp(H / 7.6, vw / (s.cols - 1), 200));
    const same = s.cs === cs && s.dpr === dpr; Object.assign(s, { W, H, sw, vw, vh: H, dpr, cs });
    size(s.view, vw, H, dpr); s.view.style.left = sw + 'px'; size(s.shelf, sw, H, dpr);
    if (!same) { for (const k of s.chunks.values()) k.cv.width = 0; s.chunks.clear(); s.spareChunks = []; s.sprites = {}; warmUp(s); }
    const b = Math.round(clamp(H * 0.155, 76, 130));
    for (const [el, left] of [[s.lift, sw + 26], [s.lamp, W - b - 26]]) Object.assign(el.style, { width: b + 'px', height: b + 'px', left: left + 'px', top: H - b - 26 + 'px' });
    s.box = s.wrap.getBoundingClientRect(); paintShelf(s);
  }
  function size(cv, w, h, dpr) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const screenOf = (s, x, y) => ({ x: s.sw + (x + 0.5 - s.cam.x) * s.cs, y: (y + 0.5 - s.cam.y) * s.cs });

  /* ---------- fingers. One steers. A palm never does; a finger that's rested in one place for a while gives way to a new one;
     while one is steering, a second has to stay a moment before it takes over, so a brush of the hand changes nothing ---------- */
  const palm = f => f.size > 120, resting = (s, f) => { const now = performance.now(); return palm(f) || now - f.movedAt > 6000 || (now - f.movedAt > 600 && !s.p.to && !s.hitting); };
  function down(s, e) {
    if (st !== s || s.paused || e.target.closest('.diggerButton')) return;
    const r = s.box, now = performance.now(), f = { x: e.clientX - r.left, y: e.clientY - r.top, at: now, movedAt: now, size: Math.max(e.width || 0, e.height || 0) }; f.x0 = f.x; f.y0 = f.y;
    if (f.x < s.sw) { s.todo.push(() => pokeShelf(s, f.y)); return; }
    s.fingers.set(e.pointerId, f); s.touched = true; const other = s.fingers.get(s.steer);
    if (!other || (!palm(f) && resting(s, other))) { s.steer = e.pointerId; s.aim = null; } else if (!palm(f)) f.takeAt = now + 250;
  }
  function moved(s, e) {
    const f = s.fingers.get(e.pointerId); if (!f) return; const r = s.box, x = e.clientX - r.left, y = e.clientY - r.top;
    if (Math.hypot(x - f.x0, y - f.y0) > 12) { f.movedAt = performance.now(); f.x0 = x; f.y0 = y; f.slid = true; if (s.steer == null && !palm(f)) { s.steer = e.pointerId; s.aim = null; } }
    f.x = x; f.y = y; f.size = Math.max(e.width || 0, e.height || 0);
  }
  function up(s, e) {
    const f = s.fingers.get(e.pointerId); if (!f) return; s.fingers.delete(e.pointerId); const was = s.steer === e.pointerId; let_go(s, e.pointerId);
    if (was && performance.now() - f.at < TAP_TIME && !f.slid) s.todo.push(() => goTo(s, f.x, f.y));
  }
  function let_go(s, id) { if (s.steer === id) s.steer = null; }
  const placeOf = (s, x, y) => ({ x: (x - s.sw) / s.cs + s.cam.x - 0.5, y: y / s.cs + s.cam.y - 0.5 });
  function goTo(s, sx, sy) {
    if (s.mode !== 'play') return; const q = placeOf(s, sx, sy), x = clamp(Math.round(q.x), 0, s.cols - 1), y = clamp(Math.round(q.y), -1, s.rows - 1);
    const sleeper = s.goblins.find(g => g.state === 'sleep' && Math.hypot(g.x - q.x, g.y - q.y) < 0.8); if (sleeper) sleeper.poke = s.t;
    const thief = s.goblins.find(g => g.carry && !g.small && (Math.hypot(g.x - q.x, g.y - q.y) < 1.3 || (g.sign && Math.hypot(g.sign.x - q.x, g.sign.y - q.y) < 1))); if (thief) { s.aim = { thief, goals: [] }; s.ping = { x: q.x, y: q.y, t: s.t }; return; }   // a tap on the thief: after it!
    const r = rockAt(s, x, y); s.aim = { x, y, rock: r, goals: r ? [0, 1, 2, 3].map(i => ({ x: x + DX[i], y: y + DY[i] })).filter(g => inMine(s, g.x, g.y) && !rockAt(s, g.x, g.y)) : [{ x, y }] }; s.ping = { x: q.x, y: q.y, t: s.t };
  }

  /* ---------- the dwarf ---------- */
  const free = (s, x, y) => inMine(s, x, y) && !rockAt(s, x, y);
  // which way he wants to go from the place he's in (0 to 3), or -1
  function wish(s) {
    const p = s.p, f = s.fingers.get(s.steer);
    if (f && !palm(f) && !(performance.now() - f.at < 120)) {
      const q = placeOf(s, f.x, f.y), dx = clamp(q.x, 0, s.cols - 1) - p.x, dy = clamp(q.y, -1, s.rows - 1) - p.y, ax = Math.abs(dx), ay = Math.abs(dy);
      if (Math.max(ax, ay) < 0.5) return -1;
      const across = dx > 0 ? 1 : 3, along = dy > 0 ? 2 : 0, keep = p.dir >= 0 && p.to ? (p.dir % 2 ? ax > 0.5 && ay < ax * 2.5 + 1.5 : !(ay > 0.5 && ax < ay * 2.5 + 1.5)) : ax > ay;   // carries on the same way rather than making stairs
      const [first, second] = keep ? [across, along] : [along, across], left = keep ? ay : ax;
      if (free(s, p.cx + DX[first], p.cy + DY[first])) return first;
      const gx = clamp(Math.round(q.x), 0, s.cols - 1), gy = clamp(Math.round(q.y), -1, s.rows - 1), r = rockAt(s, gx, gy);
      if (r && Math.abs(gx - p.cx) + Math.abs(gy - p.cy) === 1) { knock(s, r, first); return -1; }
      if (left > 0.5 && free(s, p.cx + DX[second], p.cy + DY[second])) return second;
      return r ? -1 : Math.max(-1, firstStep(s, [{ x: gx, y: gy }], gx + '/' + gy));   // round the boulder
    }
    if (!s.aim) return -1;
    const a = s.aim, g = a.thief; if (g) { if (!g.carry || g.small) { s.aim = null; return -1; } a.x = g.to ? g.to.x : g.cx; a.y = g.to ? g.to.y : g.cy; a.goals = [{ x: a.x, y: a.y }]; }
    const way = a.goals.length ? firstStep(s, a.goals, 'a' + a.x + '/' + a.y) : -2;
    if (way >= 0) return way;
    if (g) return -1;   // right behind it
    if (way === -1 && p.to) return (p.dir + 2) % 4;   // it's the place he's just leaving: back he goes
    if (a.rock && way === -1 && rockAt(s, a.x, a.y)) { p.face = a.x > p.cx ? 1 : a.x < p.cx ? -1 : p.face; knock(s, a.rock, -1); }
    s.aim = null; return -1;
  }
  const dirOf = (p, q) => q.x > p.cx ? 1 : q.x < p.cx ? 3 : q.y > p.cy ? 2 : 0;
  function knock(s, r, d) { if (s.t < (s.knockAt || 0)) return; s.knockAt = s.t + 0.5; s.p.swing = 1; s.p.hit = d; r.jolt = s.t; play(s, 'clink'); say(s, 'rock', 8); sparks(s, (r.x + s.p.cx) / 2, (r.y + s.p.cy) / 2, 6, ['#fff3b0', '#ffd34d', '#ddd']); }

  function walk(s, dt) {
    const p = s.p; p.swing = Math.max(0, p.swing - dt * 4); p.dazed = Math.max(0, p.dazed - dt); p.still = Math.max(0, (p.still || 0) - dt); p.safe = Math.max(0, p.safe - dt); p.happy = Math.max(0, p.happy - dt); p.digging = false; s.hitting = false;
    if (p.dazed || p.still || s.mode !== 'play') { p.move = 0; return; }
    let left = dt;
    for (let go = 0; go < 3 && left > 0; go++) {
      const want = wish(s);
      if (!p.to) {
        if (want < 0) { p.move = 0; p.dir = -1; return; }
        const x = p.cx + DX[want], y = p.cy + DY[want], it = itemAt(s, x, y); if (want % 2) p.face = want === 1 ? 1 : -1;
        if (it && it.t === 'geode') { s.hitting = true; p.dir = want; crack(s, it, x, y, dt); return; }
        p.to = { x, y }; p.k = 0; p.dir = want; p.way = 1;
      } else if (want < 0) { p.move = 0; return; }   // stops where he is
      else p.way = want === p.dir ? 1 : want === (p.dir + 2) % 4 ? -1 : p.k > 0.5 || isOpen(s, p.to.x, p.to.y) ? 1 : -1;
      if (p.way > 0 && rockAt(s, p.to.x, p.to.y)) p.way = -1;
      const { x, y } = p.to, i = y * s.cols + x, shut = !isOpen(s, x, y), done = shut && s.part.get(i), fresh = shut && p.way > 0 && !(done && done.d === p.dir && done.k > p.k);
      const rate = fresh ? 1 / (s.hard[i] ? HARD : DIG[layerOf(y, s.rows)]) : WALK, step = Math.min(left, (p.way > 0 ? 1 - p.k : p.k) / rate); left -= step; p.k = clamp(p.k + p.way * rate * step, 0, 1); p.move = fresh ? 0.6 : 1;
      if (p.dir % 2) p.face = (p.dir === 1) === (p.way > 0) ? 1 : -1;
      if (fresh) { p.digging = true; if (!done || done.k < p.k) s.part.set(i, { d: p.dir, k: p.k }); chips(s, dt, x, y); }
      p.x = p.cx + (x - p.cx) * p.k; p.y = p.cy + (y - p.cy) * p.k;
      if (p.k >= 1 - 1e-6 && p.way > 0) { const fromY = p.cy; p.cx = x; p.cy = y; p.x = x; p.y = y; p.to = null; if (shut) dug(s, x, y, p.dir % 2 === 0, Math.min(y, fromY)); }
      else if (p.k <= 1e-6 && p.way < 0) { p.to = null; p.x = p.cx; p.y = p.cy; }
    }
  }
  function chips(s, dt, x, y) {
    const p = s.p; if (!s.dugOnce && !s.talking && !s.script.length) { s.dugOnce = true; say(s, 'dig'); }
    if (s.t >= (s.chipAt || 0)) {
      s.chipAt = s.t + (s.hard[y * s.cols + x] ? 0.3 : 0.17); p.swing = 1; play(s, s.hard[y * s.cols + x] ? 'clink' : 'crunch' + Math.floor(Math.random() * 4), 0.8);
      const ex = p.x + DX[p.dir] * 0.45, ey = p.y + DY[p.dir] * 0.45, tone = GROUND[layerOf(y, s.rows)];
      for (let i = 0; i < 4; i++) bit(s, { x: ex, y: ey, vx: -DX[p.dir] * 1.5 + noise() * 2, vy: -2.2 * Math.random() - 0.6, g: 9, r: 0.035 + Math.random() * 0.05, life: 0.6, c: i % 2 ? tone.light : tone.base, spin: noise() * 9 });
      bit(s, { x: ex, y: ey, vx: noise() * 0.5, vy: -0.3, g: 0, r: 0.16, grow: 0.35, life: 0.55, c: tone.dust, soft: true });
    }
  }
  // a place has just been dug out
  function dug(s, x, y, ladder, top) {
    const i = y * s.cols + x; s.open[i] = 1; s.part.delete(i); if (ladder && top >= 0) s.ladder[top * s.cols + x] = 1;
    const it = s.item[i]; s.item[i] = null; s.rev++; recut(s, x, y);
    if (!it) return;
    if (it.t === 'gem') gather(s, it.k, x, y);
    else if (it.t === 'chest') { play(s, 'hooray'); say(s, 'chest'); s.pets.push({ t: 'chest', x, y, at: s.t }); sparks(s, x, y, 18, ['#ffd34d', '#fff3b0', '#ffb300']); later(s, 0.7, () => gather(s, it.k, x, y - 0.3)); }
    else if (it.t === 'fossil') { play(s, 'shelf'); say(s, 'fossil'); s.sack.push('fossil' + it.v); sparks(s, x, y, 10, ['#fff8e1', '#e8d5a8']); fly(s, 'fossil' + it.v, screenOf(s, x, y), sackSpot(s)); }
    else if (it.t === 'mole') { say(s, 'mole'); play(s, 'giggle', 0.5); s.pets.push({ t: 'mole', x, y, at: s.t }); }
  }
  function crack(s, it, x, y, dt) {
    if (s.t < (s.crackAt || 0)) return; s.crackAt = s.t + 0.45; s.p.swing = 1; it.hits++; recut(s, x, y); play(s, 'clink'); sparks(s, x, y, 5 + it.hits * 3, ['#e1bee7', '#fff', '#b39ddb']);
    if (s.aim && s.aim.x === x && s.aim.y === y) s.aim = null;   // one tap, one hit; holding carries on
    if (it.hits < 3) return;
    s.item[y * s.cols + x] = null; s.open[y * s.cols + x] = 1; s.rev++; recut(s, x, y); play(s, 'crash', 0.5); say(s, 'geode'); sparks(s, x, y, 24, ['#e1bee7', '#fff', '#9575cd', '#ffd34d']); gather(s, it.k, x, y);
  }

  /* ---------- gems and the shelf ---------- */
  const total = s => s.want.reduce((n, w) => n + s.have[w.k], 0), needed = s => s.want.reduce((n, w) => n + w.need, 0), wants = (s, k) => s.want.some(w => w.k === k && s.have[k] < w.need);
  function gather(s, k, x, y, line = k) {
    play(s, 'gem' + k); say(s, line, 0, true); sparks(s, x, y, 14, [GEMS[k].light, '#fff', GEMS[k].base]); s.p.happy = 0.7; s.foundAt = s.t; s.guide = null;
    const from = screenOf(s, x, y);
    if (!wants(s, k)) { s.sack.push(k); fly(s, k, from, sackSpot(s)); return; }
    const i = s.have[k]++; fly(s, k, from, slotSpot(s, k, i));
  }
  // something flies across the screen and lands on the shelf (or from it, to a goblin)
  function fly(s, what, from, to, back) {
    if (s.silent || !s.cs) return; const d = s.cs * 0.62, el = document.createElement('canvas'); el.className = 'diggerFly'; size(el, d, d, s.dpr); el.getContext('2d').drawImage(sprite(s, what, d), 0, 0); s.wrap.appendChild(el); s.flying++;
    const at = (q, k) => `translate(${q.x - d / 2}px, ${q.y - d / 2}px) scale(${k})`, high = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 60 };
    const landed = () => { el.remove(); if (st !== s) return; s.flying--; paintShelf(s); if (!back) play(s, 'shelf'); };
    el.animate([{ transform: at(from, 1) }, { transform: at(from, 1.35), offset: 0.25 }, { transform: at(high, 1.1), offset: 0.6 }, { transform: at(to, (to.size || d * 0.6) / d) }], { duration: back ? 500 : 850, easing: 'ease-in-out' }).finished.then(landed, landed);
  }
  const shelfRow = s => { const top = 46, sack = clamp(s.H * 0.17, 76, 140), h = (s.H - top - sack) / s.want.length, most = Math.max(2, ...s.want.map(w => w.need)); return { top, h, sack, d: Math.min(h * 0.66, (s.sw - 30) / most) }; };
  const slotSpot = (s, k, i) => { const r = shelfRow(s), row = s.want.findIndex(w => w.k === k); return { x: 15 + (i + 0.5) * r.d, y: r.top + (row + 1) * r.h - 14 - r.d / 2, size: r.d * 0.9 }; };
  const sackSpot = s => ({ x: s.sw / 2, y: s.H - shelfRow(s).sack * 0.45, size: 34 });
  function pokeShelf(s, y) {   // a tap on a row says its colour and lights up the nearest one
    const r = shelfRow(s), w = s.want[Math.floor((y - r.top) / r.h)]; if (!w || s.mode !== 'play') return;
    s.glowRow = w.k; s.glowTill = s.t + 1.4; paintShelf(s); say(s, w.k + 's', 1.5); if (wants(s, w.k)) lead(s, w.k);
  }
  function order(s, w) { if (s.mode !== 'play') return; s.glowRow = w.k; s.glowTill = s.t + 2.2; paintShelf(s); if (s.level < 3) { say(s, w.k + 's', 0, true); return; } say(s, 'n' + w.need, 0, true); s.script.unshift({ after: 0.1, quiet: true, run: () => say(s, w.k + 's', 0, true) }); }
  function paintShelf(s) {
    if (s.silent || !s.cs) return; const c = s.shelf.getContext('2d'), { sw, H } = s, r = shelfRow(s); c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    c.fillStyle = '#6b4020'; c.fillRect(0, 0, sw, H); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#734624' : '#63391b'; c.fillRect(i * sw / 5, 0, sw / 5 - 2, H); }
    c.fillStyle = '#4b2b12'; c.fillRect(sw - 9, 0, 9, H); c.fillRect(0, 0, 6, H); c.beginPath(); c.moveTo(0, 0); c.lineTo(sw, 0); c.lineTo(sw, 20); c.quadraticCurveTo(sw / 2, 46, 0, 20); c.fill();
    s.want.forEach((w, row) => {
      const y = r.top + row * r.h, lit = s.glowRow === w.k && s.t < s.glowTill;
      c.fillStyle = lit ? 'rgba(255,226,130,.55)' : 'rgba(20,8,0,.2)'; round(c, 9, y + 4, sw - 21, r.h - 12, 10); c.fill();
      c.fillStyle = '#a8713d'; c.fillRect(6, y + r.h - 12, sw - 15, 9); c.fillStyle = '#4b2b12'; c.fillRect(6, y + r.h - 3, sw - 15, 3);
      const landed = s.have[w.k];
      for (let i = 0; i < w.need; i++) { const q = slotSpot(s, w.k, i), d = r.d * 0.9; c.drawImage(sprite(s, i < landed ? w.k : w.k + ' outline', d), q.x - d / 2, q.y - d / 2, d, d); }
    });
    // the sack, for everything that isn't on the order
    const top = H - r.sack, mid = sw / 2, d = Math.min(34, sw / 5.5); s.sack.slice(-8).forEach((what, i) => c.drawImage(sprite(s, what, d), mid - d * 2 + (i % 4) * d, top + 4 + (i > 3 ? 0 : d * 0.55), d, d));
    c.fillStyle = '#c9a063'; c.beginPath(); c.moveTo(mid - sw * 0.36, top + r.sack * 0.42); c.quadraticCurveTo(mid, top + r.sack * 0.54, mid + sw * 0.36, top + r.sack * 0.42); c.quadraticCurveTo(mid + sw * 0.47, H - 6, mid + sw * 0.3, H - 8); c.lineTo(mid - sw * 0.3, H - 8); c.quadraticCurveTo(mid - sw * 0.47, H - 6, mid - sw * 0.36, top + r.sack * 0.42); c.fill();
    c.strokeStyle = '#8a6632'; c.lineWidth = 4; c.stroke(); c.lineWidth = 3; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(mid - sw * 0.3, top + r.sack * 0.6); c.quadraticCurveTo(mid, top + r.sack * 0.7, mid + sw * 0.3, top + r.sack * 0.6); c.stroke(); c.setLineDash([]);
  }

  /* ---------- boulders ---------- */
  const canDrop = (s, x, y) => y < s.rows && isOpen(s, x, y) && !rockAt(s, x, y);
  // would every place still be within reach with this boulder staying where it is?
  function roomLeft(s, r) { const was = r.state; r.state = 'rest'; const n = reach(s, s.p.cx, s.p.cy).count; const shut = s.rocks.filter(q => q.state !== 'fall').length; r.state = was; return n === s.cols * (s.rows + 1) - shut; }
  function rocks(s, dt) {
    for (const r of s.rocks.slice()) {
      if (r.state === 'rest') { if (canDrop(s, r.x, r.y + 1)) { r.state = 'wobble'; r.t = 0; r.creak = 0; if (near(s, r, 7)) say(s, 'rock', 6); } }
      else if (r.state === 'wobble') {
        r.t += dt; if (!canDrop(s, r.x, r.y + 1)) { r.state = 'rest'; continue; }
        if (r.t > r.creak) { r.creak += 0.45; if (near(s, r, 8)) { play(s, 'creak', 0.6 + r.t / 4); play(s, 'trickle'); } }
        if (Math.random() < dt * 22) bit(s, { x: r.x + noise() * 0.35, y: r.y + 0.5, vx: 0, vy: 0.5, g: 7, r: 0.03, life: 0.6, c: '#d9c3a0' });
        if (r.t >= WOBBLE) { if (Math.abs(s.p.x - r.x) < 0.9 && s.p.y > r.y && s.p.y < r.y + 7 && s.p.move) say(s, 'run', 8); r.state = 'fall'; s.falls++; r.v = 1; r.fell = 0; const i = r.y * s.cols + r.x; if (!s.open[i]) { s.open[i] = 1; recut(s, r.x, r.y); } s.rev++; r.fy = r.y; }
      } else {
        r.v = Math.min(9, r.v + 16 * dt); r.fy += r.v * dt;
        while (r.state === 'fall' && r.fy >= r.y) { if (canDrop(s, r.x, r.y + 1)) { if (r.fy < r.y + 1) break; r.y++; r.fell++; } else land(s, r); }
        if (r.state !== 'fall') continue;
        const p = s.p; if (s.mode === 'play' && !p.safe && Math.abs(p.x - r.x) < 0.7 && p.y - r.fy < 0.72 && p.y - r.fy > -0.3) { bonk(s, r); continue; }
        for (const g of s.goblins) if (Math.abs(g.x - r.x) < 1.2 && Math.abs(g.y - r.fy) < 1.3) scare(s, g);
      }
    }
  }
  function land(s, r) {
    r.fy = r.y; for (const g of s.goblins) if (Math.hypot(g.x - r.x, g.y - r.y) < 3) scare(s, g);
    const by = q => Math.hypot(q.x - r.x, q.y - r.y) < 1; if (near(s, r, 7)) s.shake = 0.3;
    if (r.fell < 3 && s.rnd() < 0.5 && !by(s.p) && !s.goblins.some(by) && !s.loose.some(by) && roomLeft(s, r)) { r.state = 'rest'; play(s, 'crash', 0.5); puff(s, r.x, r.y + 0.4); if (near(s, s.p, 9) && Math.abs(s.p.x - r.x) < 2) say(s, 'phew', 12); s.rev++; } else smash(s, r, Math.abs(s.p.x - r.x) < 2.5);
  }
  function smash(s, r, close) {
    s.rocks.splice(s.rocks.indexOf(r), 1); r.state = 'gone'; s.rev++; if (near(s, r, 9)) play(s, 'crash'); puff(s, r.x, r.fy + 0.3);
    for (let i = 0; i < 14; i++) bit(s, { x: r.x + noise() * 0.3, y: r.fy + noise() * 0.3, vx: noise() * 3, vy: -Math.random() * 3.5, g: 11, r: 0.05 + Math.random() * 0.09, life: 0.9, c: i % 2 ? '#8b8178' : '#aba095', spin: noise() * 8 });
    if (close && !s.p.dazed) say(s, 'phew', 12);
  }
  const near = (s, q, far) => Math.hypot(q.x - s.p.x, (q.fy ?? q.y) - s.p.y) < far;
  function bonk(s, r) {
    const p = s.p; r.fy = p.y - 0.7; p.dazed = 1.7; p.safe = 4.5; s.aim = null; s.bonks++; play(s, 'bonk'); say(s, 'bonk'); smash(s, r); s.shake = 0.35;
    const k = s.rnd() < s.L.drop && lose(s); if (k) { const side = [1, 3].map(q => ({ x: p.cx + DX[q], y: p.cy })).filter(q => isOpen(s, q.x, q.y) && !rockAt(s, q.x, q.y))[0] || { x: p.cx, y: p.cy }; drop(s, k, side.x, side.y); }
  }
  // a gem comes off the shelf: the end one of the longest row
  function lose(s) { const w = s.want.filter(q => s.have[q.k]).sort((a, b) => s.have[b.k] - s.have[a.k])[0]; if (!w) return null; s.have[w.k]--; paintShelf(s); return w.k; }
  function drop(s, k, x, y) { s.loose.push({ k, x, y, at: s.t, from: { x: s.p.x, y: s.p.y } }); }
  function loose(s) { for (const q of s.loose.slice()) if (s.t - q.at > 1 && !s.p.dazed && Math.hypot(q.x - s.p.x, q.y - s.p.y) < 0.6) { s.loose.splice(s.loose.indexOf(q), 1); gather(s, q.k, q.x, q.y); } }

  /* ---------- goblins ---------- */
  const TO_HOME = new Set(['home', 'flee', 'hide']);
  function scare(s, g) { if (g.state === 'off' && g.carry && !g.small) { letGo(s, g); play(s, 'eek'); return; } if (g.state === 'flee' || g.state === 'off' || g.state === 'gone' || (g.state === 'sleep' && !g.carry)) { g.poke = s.t; return; } if (g.carry) letGo(s, g); g.state = 'flee'; g.rest = 12; g.t = 0; play(s, 'eek', near(s, g, 8) ? 1 : 0.3); }
  function letGo(s, g) { g.jeer = false; drop(s, g.carry, g.cx, g.cy); s.loose[s.loose.length - 1].from = { x: g.x, y: g.y - 0.6 }; g.carry = null; }
  function goblins(s, dt) {
    if (!s.goblins.length) return; const p = s.p;
    const key = p.cy * s.cols + p.cx + ',' + s.rev; if (s.fieldAt !== key) { s.field = steps(s, p.cx, p.cy); s.fieldAt = key; }   // worked out again when he moves on or something's dug
    for (const g of s.goblins) {
      g.t += dt; g.rest = Math.max(0, g.rest - dt); g.moving = false; if (g.state === 'off' || g.state === 'gone') { offHill(s, g, dt); continue; } const far = s.field[g.cy * s.cols + g.cx], sees = !s.goblins.some(q => q.carry) && far >= 0 && far <= s.L.sense && p.cy >= 1 && !p.dazed && !p.safe && s.mode === 'play';
      if (g.state === 'sleep') {
        if (sees && !g.rest && near(s, g, 6)) { g.state = 'peep'; g.t = 0; say(s, 'goblin', 7); play(s, 'cackle', 0.5); }
        else if (s.L.roam && far >= 0 && !g.rest && g.t > 6 && s.mode === 'play' && p.cy >= 1) { g.state = 'roam'; g.t = 0; }   // goes looking for him
        continue;
      }
      if (g.state === 'peep') { g.face = p.x > g.x ? 1 : -1; if (g.t > 1.3) { g.state = 'chase'; g.t = 0; } continue; }
      if (g.state === 'roam') { if (sees && near(s, g, 6)) { g.state = 'peep'; g.t = 0; say(s, 'goblin', 7); } else if (g.t > 12 || far < 0 || p.cy < 1) { g.state = 'home'; g.rest = 6; } }
      if (g.state === 'chase') {
        if (g.t > s.L.chase || far < 0 || p.cy < 1 || p.safe || s.mode !== 'play') { g.state = 'home'; g.rest = 9; if (near(s, g, 7) && s.mode === 'play' && !p.safe) say(s, 'phew', 12); }
        else { if (far < 4) say(s, 'run', 9); if (Math.hypot(g.x - p.x, g.y - p.y) < 0.62 || (!far && !g.to)) { pinch(s, g); continue; } }
      }
      if (g.state === 'grab') { if (g.t < 1.1) continue; g.state = 'away'; g.t = 0; g.taunt = 1.8; }   // holds it up and cackles first
      if (g.carry && g.state !== 'grab') {
        if (g.t > 0.9 && !p.dazed && s.mode === 'play' && Math.hypot(g.x - p.x, g.y - p.y) < 0.75) { caught(s, g); continue; }
        // stops now and then to look back, hold it up and cackle, so there's a chance to catch up; longer if he's a long way behind
        if (!g.to && g.state === 'away' && g.t > g.taunt) { if (!g.jeer) { g.jeer = true; g.face = p.x > g.x ? 1 : -1; play(s, 'cackle', near(s, g, 9) ? 0.8 : 0.4); } if (g.t > g.taunt + s.L.steal.rest * (Math.hypot(g.x - p.x, g.y - p.y) > 5 ? 2 : 1)) { g.taunt = g.t + 1.8; g.jeer = false; } continue; }
        const up = stepsUp(s)[g.cy * s.cols + g.cx]; if (!g.to && g.state === 'away' && up < 0) { g.state = 'hide'; g.t = 0; } else if (!g.to && g.state === 'hide' && up >= 0) { g.state = 'away'; }   // no way up: off to its cave with it
      }
      // one step along the tunnels: towards him, away from him, or home
      if (!g.to) {
        const up = g.state === 'away', field = up ? stepsUp(s) : TO_HOME.has(g.state) ? steps(s, g.home.x, g.home.y) : s.field, here = field[g.cy * s.cols + g.cx], low = up || TO_HOME.has(g.state) ? 0 : 1;
        if (up && !here) { g.state = 'off'; g.t = 0; g.y0 = g.cy; continue; }
        if (TO_HOME.has(g.state) && !here) { if (g.carry) letGo(s, g); g.state = 'sleep'; g.t = 0; continue; }
        let best = null, score = here; if (here < 0) { if (g.carry) letGo(s, g); g.state = 'sleep'; g.home = { x: g.cx, y: Math.max(1, g.cy) }; g.t = 0; continue; }   // cut off by a boulder: this is home now
        for (let q = 0; q < 4; q++) { const x = g.cx + DX[q], y = g.cy + DY[q], d = isOpen(s, x, y) && y >= low ? field[y * s.cols + x] : -1; if (d >= 0 && d < score) { score = d; best = { x, y }; } }
        if (!best) continue; g.to = best; g.k = 0;
      }
      if (rockAt(s, g.to.x, g.to.y)) { g.to = null; g.x = g.cx; g.y = g.cy; continue; }
      const speed = g.state === 'flee' ? 3.6 : g.carry ? s.L.steal.speed : g.state === 'roam' ? s.L.speed * 0.7 : s.L.speed; g.moving = true; g.move += dt * speed; g.k += dt * speed; if (g.to.x !== g.cx) g.face = g.to.x > g.cx ? 1 : -1;
      if (g.k >= 1) { g.cx = g.to.x; g.cy = g.to.y; g.to = null; g.x = g.cx; g.y = g.cy; } else { g.x = g.cx + (g.to.x - g.cx) * g.k; g.y = g.cy + (g.to.y - g.cy) * g.k; }
    }
  }
  function pinch(s, g) {
    const { most, gap } = s.L.steal, w = s.stolen < most && s.t - s.stoleAt > gap && lose(s); play(s, 'cackle'); s.p.safe = 6; s.p.tickled = s.t;
    if (!w) { g.state = 'home'; g.rest = 14; g.t = 0; return; }   // only a tickle this time
    say(s, 'stop'); s.stolen++; s.stoleAt = s.t; g.carry = w; g.state = 'grab'; g.t = 0; g.to = null; s.p.still = 0.5; s.aim = null; s.guide = null;
    fly(s, w, slotSpot(s, w, s.have[w]), { ...screenOf(s, g.x, g.y - 0.7), size: s.cs * 0.5 }, true);
  }
  function caught(s, g) { const k = g.carry; g.carry = null; g.jeer = false; s.got++; s.stoleAt = s.t; g.state = 'flee'; g.t = 0; g.rest = 18; s.aim = null; play(s, 'eek'); gather(s, k, g.x, g.y - 0.5, 'got'); }
  // up in the daylight: along the grass, over the hill and away. Until it's on the hill he can still get it
  function offHill(s, g, dt) {
    const p = s.p; if (g.state === 'gone') { if (g.t > 16) Object.assign(g, { state: 'sleep', t: 0, rest: 10, x: g.home.x, y: g.home.y, cx: g.home.x, cy: g.home.y, to: null, small: 0, out: 0 }); return; }   // back in its cave, with nothing
    if (!g.out) g.out = g.cx > s.cols - 6 ? -1 : 1; g.moving = true; g.face = g.out; g.move += dt * 4; if (g.y > -1) { g.y = Math.max(-1, g.y - dt * s.L.steal.speed); g.t = 0; } else g.x += g.out * dt * (g.small ? 0.4 : 1);
    g.cx = clamp(Math.round(g.x), 0, s.cols - 1); g.cy = Math.round(g.y); g.small = clamp((g.t - 2.8) / 1.5, 0, 1);
    if (g.carry && !g.small && !p.dazed && s.mode === 'play' && Math.hypot(g.x - p.x, g.y - p.y) < 0.75) { caught(s, g); g.state = 'gone'; g.t = 0; puff(s, g.x, g.y + 0.4); return; }
    if (g.small === 1) { const k = g.carry; g.carry = null; g.state = 'gone'; g.t = 0; s.away++; s.stoleAt = s.t; if (k) { say(s, 'gone'); restock(s, k); if (s.mode === 'play') lead(s, k); } }
  }
  // there have to be as many of that kind left in the mine as the shelf has room for. A new one goes in the dirt, not far from him
  function restock(s, k) {
    const w = s.want.find(q => q.k === k), left = s.item.filter(it => it && it.t === 'gem' && it.k === k).length + s.loose.filter(q => q.k === k).length + s.goblins.filter(g => g.carry === k).length; if (left >= w.need - s.have[k]) return;
    const spots = []; for (let y = 1; y < s.rows; y++) for (let x = 0; x < s.cols; x++) { const i = y * s.cols + x; if (s.item[i] || rockAt(s, x, y) || s.part.has(i) || (x === s.p.cx && y === s.p.cy)) continue; const far = Math.hypot(x - s.p.cx, y - Math.max(3, s.p.cy)); spots.push({ x, y, i, score: (s.open[i] ? 100 : 0) + (s.hard[i] ? 20 : 0) + Math.abs(far - 4) + s.rnd() * 3 }); }
    const at = spots.sort((a, b) => a.score - b.score)[0]; if (s.open[at.i]) { s.loose.push({ k, x: at.x, y: at.y, at: s.t, from: at }); return; }
    s.item[at.i] = { t: 'gem', k }; recut(s, at.x, at.y); sparks(s, at.x, at.y, 12, [GEMS[k].light, '#fff']);
  }
  function shine(s) {
    if (s.charge < 1 || s.mode !== 'play' || s.paused) return; s.charge = 0; s.flash = 1; s.foundGlint = s.t; play(s, 'flash'); say(s, 'flash', 6); let scared = false;
    for (const g of s.goblins) if (Math.hypot(g.x - s.p.x, g.y - s.p.y) < FLASH_REACH && g.state !== 'sleep' && g.state !== 'gone') { scare(s, g); scared = true; }
    if (scared) say(s, 'phew', 5);
  }

  /* ---------- the cart, help and the ending ---------- */
  function ride(s, last) {
    const p = s.p; if (s.paused || (!last && (s.mode !== 'play' || p.cy < 4))) return;
    if (p.to) { if (p.k > 0.5 && isOpen(s, p.to.x, p.to.y)) { p.cx = p.to.x; p.cy = p.to.y; } p.to = null; }
    const way = wayTo(s, p.cx, p.cy, [{ x: HOME, y: -1 }]) || []; s.cart = { way: [{ x: p.x, y: p.y }, { x: p.cx, y: p.cy }, ...way], k: 0, last }; s.mode = 'ride'; s.aim = null; s.steer = null; p.dazed = 0; if (!last) say(s, 'home', 5);
  }
  function cart(s, dt) {
    const a = s.cart, p = s.p; if (!a) return; a.k += dt * CART * Math.min(1, 0.25 + a.k / 3); const i = Math.floor(a.k); if (s.t > (a.rollAt || 0)) { a.rollAt = s.t + 0.2; play(s, 'roll'); }
    for (let j = 1; j <= Math.min(i + 1, a.way.length - 1); j++) { const q = a.way[j], r = rockAt(s, q.x, q.y); if (r) { r.fy = r.y; smash(s, r); } if (q.y >= 0 && !isOpen(s, q.x, q.y)) { const it = itemAt(s, q.x, q.y); if (it && it.t === 'geode') { s.item[q.y * s.cols + q.x] = null; s.sack.push(it.k); } dug(s, q.x, q.y, false, 0); } }
    if (i >= a.way.length - 1) { p.x = p.cx = HOME; p.y = p.cy = -1; s.cart = null; s.rev++; puff(s, p.x, p.y + 0.4); if (a.last) finale(s); else s.mode = 'play'; return; }
    const u = a.way[i], v = a.way[i + 1], f = a.k - i; p.x = u.x + (v.x - u.x) * f; p.y = u.y + (v.y - u.y) * f; if (v.x !== u.x) p.face = v.x > u.x ? 1 : -1;
    if (Math.random() < dt * 40) bit(s, { x: p.x, y: p.y + 0.4, vx: noise() * 2, vy: -Math.random(), g: 6, r: 0.03, life: 0.4, c: '#ffd34d' });
  }
  // sparks along the way to the nearest gem that's wanted (of one colour, or any)
  function lead(s, only) {
    const goals = s.loose.filter(q => wants(s, q.k) && (!only || q.k === only)).map(q => ({ x: q.x, y: q.y })); s.item.forEach((it, i) => { if (it && it.t === 'gem' && wants(s, it.k) && (!only || it.k === only)) goals.push({ x: i % s.cols, y: Math.floor(i / s.cols) }); });
    const way = goals.length && wayTo(s, s.p.cx, s.p.cy, goals); if (way) { s.guide = { way: [{ x: s.p.cx, y: s.p.cy }, ...way], at: s.t }; s.guideAt = s.t; }
  }
  function later(s, secs, run) { s.timers = s.timers || []; s.timers.push({ at: s.t + secs, run }); }
  function finale(s) {
    s.mode = 'show'; s.loose = []; const show = document.createElement('div'), d = Math.min(s.H * 0.52 / s.want.length, s.W * 0.1, 120); show.className = 'diggerShow'; s.lamp.classList.add('diggerAway'); s.lift.classList.add('diggerAway');
    const spans = []; for (const w of s.want) { const row = document.createElement('div'); for (let i = 0; i < w.need; i++) { const el = document.createElement('span'), cv = document.createElement('canvas'); size(cv, d, d, s.dpr); cv.getContext('2d').drawImage(sprite(s, w.k, d), 0, 0); el.gem = w.k; el.append(cv, document.createElement('b')); row.appendChild(el); spans.push(el); } show.appendChild(row); }
    if (!s.silent) s.wrap.appendChild(show);
    spans.forEach((el, i) => s.script.push({ after: i ? 0.13 : 0.5, run: () => { el.classList.add('diggerIn'); play(s, 'pop'); s.have[el.gem]--; paintShelf(s); } }));
    spans.forEach((el, i) => s.script.push({ after: i ? 0.28 : 0.7, quiet: true, run: () => { el.lastChild.textContent = i + 1; el.classList.remove('diggerIn'); el.classList.add('diggerCounted'); el.style.opacity = 1; play(s, 'shelf'); say(s, 'n' + (i + 1), 0, true); } }));
    s.script.push({ after: 0.5, quiet: true, run: () => { s.party = s.t; play(s, 'hooray'); say(s, 'done', 0, true); } }, { after: 2.4, quiet: true, run: () => { const { o } = s, result = { tries: 1, gems: needed(s), extra: s.sack.length, ms: Math.round(performance.now() - s.started) }; stop(); o.onDone && o.onDone(result); } });
  }

  /* ---------- one moment of the game ---------- */
  function tick(s, dt) {
    s.t += dt; while (s.todo.length && st === s) s.todo.shift()(); const was = s.glowTill > s.t - dt && s.glowTill <= s.t; if (was) paintShelf(s);
    for (const q of (s.timers || []).slice()) if (s.t >= q.at) { s.timers.splice(s.timers.indexOf(q), 1); q.run(); if (st !== s) return; }
    if (s.script.length) { const q = s.script[0]; if (q.quiet && s.talking) s.scriptT = 0; else if ((s.scriptT += dt) >= q.after) { s.script.shift(); s.scriptT = 0; q.run(); if (st !== s) return; } }
    if (s.steer != null) { const now = performance.now(); for (const [id, f] of s.fingers) if (f.takeAt && now > f.takeAt) { f.takeAt = 0; if (id !== s.steer) { s.steer = id; s.aim = null; } } }
    // looked at every time, as the last gem can also come while he's riding the cart
    if (total(s) === needed(s) && s.mode === 'play') { s.mode = 'won'; s.aim = null; s.steer = null; s.script = [{ after: 1.1, run: () => { say(s, 'all', 0, true); play(s, 'hooray'); } }, { after: 0.6, quiet: true, run: () => ride(s, true) }]; }
    walk(s, dt); cart(s, dt); rocks(s, dt); goblins(s, dt); loose(s);
    s.charge = Math.min(1, s.charge + dt / FLASH_FULL); s.flash = Math.max(0, s.flash - dt * 1.6); s.shake = Math.max(0, s.shake - dt);
    if (s.o.hint !== false && s.mode === 'play' && s.t - Math.max(s.foundAt, s.guideAt + 12 - FIND_HELP) > FIND_HELP) lead(s);
    if (s.guide && s.t - s.guide.at > 7) s.guide = null;
    if (s.party && Math.random() < dt * 26) bit(s, { x: s.cam.x + Math.random() * s.vw / s.cs, y: s.cam.y, vx: noise(), vy: 1.5, g: 1.5, r: 0.07, life: 3, c: GEMS[KINDS[Math.floor(Math.random() * 8)]].base, spin: noise() * 6 });
    if (s.silent) return;
    for (const b of s.bits) { b.life -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.grow) b.r += b.grow * dt; } s.bits = s.bits.filter(b => b.life > 0); s.pets = s.pets.filter(q => s.t - q.at < 3.2);
    const goal = camGoal(s), ease = 1 - Math.exp(-dt * (s.mode === 'ride' ? 9 : 4.5)); s.cam.x += (goal.x - s.cam.x) * ease; s.cam.y += (goal.y - s.cam.y) * ease;
    const full = Math.floor(s.charge * 12) / 12; if (full !== s.fullShown) { s.fullShown = full; s.lamp.style.setProperty('--full', full); s.lamp.classList.toggle('diggerReady', full === 1); }
    const away = s.mode !== 'play' || s.p.cy < 4; if (away !== s.liftAway) { s.liftAway = away; s.lift.classList.toggle('diggerAway', away); }
  }
  function camGoal(s) {
    const w = s.vw / s.cs, h = s.vh / s.cs, { x, y } = s.p; if (s.mode === 'show') return { x: clamp(x + 0.5 - w / 2, 0, s.cols - w), y: 1 - h };
    return { x: clamp(x + 0.5 - w / 2, 0, Math.max(0, s.cols - w)), y: clamp(y + 0.9 - h / 2, -3.3, s.rows + 1.9 - h) };   // far enough down that the bottom row isn't under the buttons
  }
  const bit = (s, b) => { if (!s.silent && s.bits.length < 130) s.bits.push({ full: b.life, turn: 0, ...b }); };
  function sparks(s, x, y, n, colours) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2.5; bit(s, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1.5, r: 0.06 + Math.random() * 0.06, life: 0.5 + Math.random() * 0.4, c: colours[i % colours.length], star: true }); } }
  function puff(s, x, y) { for (let i = 0; i < 7; i++) bit(s, { x: x + noise() * 0.4, y, vx: noise() * 1.2, vy: -Math.random() * 0.6, g: 0, r: 0.14, grow: 0.4, life: 0.7, c: '#cdb795', soft: true }); }

  /* ---------- colours ---------- */
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  // soft earth, clay, blue stone, mushroom caves, the warm deep
  const GROUND = [['#a0693c', '#c58d57'], ['#b9603f', '#dd8c62'], ['#4d7799', '#82aecb'], ['#5d4687', '#8b70b8'], ['#843733', '#c4604a']].map(([base, light]) => ({ base, light, dark: mix(base, '#1a0c14', 0.28), dust: mix(light, '#ffffff', 0.25) }));
  const ring = (n, at) => Array.from({ length: n }, (_, i) => at(i / n));
  const GEMS = {
    red: { base: '#e5243b', shapes: [ring(6, t => [Math.sin(t * TAU) * 0.45, -Math.cos(t * TAU) * 0.47])] },
    green: { base: '#17a94d', shapes: [[[-0.2, -0.48], [0.2, -0.48], [0.35, -0.32], [0.35, 0.32], [0.2, 0.48], [-0.2, 0.48], [-0.35, 0.32], [-0.35, -0.32]]] },
    blue: { base: '#1f6fe5', shapes: [[[0, -0.5], ...ring(13, t => { const a = -0.95 + t * (Math.PI + 1.9) * 13 / 12; return [Math.cos(a) * 0.36, 0.13 + Math.sin(a) * 0.36]; })]] },
    yellow: { base: '#f7c613', shapes: [[[-0.09, -0.45], [0.09, -0.45], [0.49, 0.26], [0.4, 0.42], [-0.4, 0.42], [-0.49, 0.26]]] },
    purple: { base: '#9a3fd1', shapes: [[[-0.3, -0.26], [-0.15, -0.05], [-0.06, 0.44], [-0.26, 0.44], [-0.44, -0.02]], [[0.32, -0.16], [0.44, 0.06], [0.26, 0.44], [0.06, 0.44], [0.16, 0]], [[0, -0.5], [0.16, -0.28], [0.15, 0.46], [-0.15, 0.46], [-0.16, -0.28]]] },
    white: { base: '#cfeaf7', shapes: [[[-0.27, -0.36], [0.27, -0.36], [0.5, -0.1], [0, 0.46], [-0.5, -0.1]]] },
    pink: { base: '#ff6fae', shapes: [ring(24, t => { const a = t * TAU, x = Math.pow(Math.sin(a), 3), y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; return [x * 0.47, -y * 0.45 - 0.03]; })] },
    orange: { base: '#f5821f', shapes: [ring(12, t => [Math.cos(t * TAU) * 0.49, Math.sin(t * TAU) * 0.34])] },
  };
  for (const g of Object.values(GEMS)) g.light = mix(g.base, '#ffffff', 0.55);
  const trace = (c, pts, k = 1, x = 0, y = 0) => { c.beginPath(); pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a * k, y + b * k)); c.closePath(); };
  const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const dot = (c, x, y, rx, ry, col, turn = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); };
  const line = (c, col, w, ...pts) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
  const flash4 = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * 0.22 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * d, y - Math.cos(a) * d); } c.closePath(); c.fill(); };
  // a cut gem: a flat top in the middle, and a facet to each edge, lighter towards the top left
  function paintGem(c, k) {
    const { base, shapes } = GEMS[k], dark = mix(base, k === 'white' ? '#3f7fa8' : '#20062c', 0.45);
    for (const pts of shapes) {
      const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length, inner = pts.map(([x, y]) => [mx + (x - mx) * 0.55, my + (y - my) * 0.55]);
      trace(c, pts); c.fillStyle = base; c.fill();
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = inner[i], b = inner[(i + 1) % pts.length], nx = (p[0] + q[0]) / 2 - mx, ny = (p[1] + q[1]) / 2 - my, lit = -(nx * 0.55 + ny * 0.85) / (Math.hypot(nx, ny) || 1); trace(c, [p, q, b, a]); c.fillStyle = c.strokeStyle = lit > 0 ? mix(base, '#ffffff', lit * 0.6) : mix(base, dark, -lit * 0.75); c.lineWidth = 0.008; c.fill(); c.stroke(); });
      trace(c, inner); c.fillStyle = mix(base, '#ffffff', k === 'white' ? 0.6 : 0.28); c.fill();
      trace(c, pts); c.strokeStyle = dark; c.lineWidth = 0.045; c.lineJoin = 'round'; c.stroke();
    }
    const top = shapes[shapes.length - 1]; dot(c, top[0][0] * 0.3 - 0.1, k === 'purple' ? -0.2 : -0.14, 0.05, 0.1, 'rgba(255,255,255,.85)', 0.6);
  }
  const PAINT = {
    rock(c) {
      const pts = ring(16, t => { const r = 0.455 + 0.035 * Math.sin(t * 31) + 0.02 * Math.cos(t * 50); return [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r]; }); trace(c, pts); const g = c.createRadialGradient(-0.16, -0.2, 0.05, 0, 0, 0.52); g.addColorStop(0, '#d3cabd'); g.addColorStop(0.55, '#9b9084'); g.addColorStop(1, '#5d534b'); c.fillStyle = g; c.fill(); c.strokeStyle = '#37302b'; c.lineWidth = 0.05; c.stroke();
      line(c, '#5d534b', 0.03, [0.06, -0.3], [0.12, -0.12], [0.02, 0.02], [0.1, 0.2]); line(c, '#5d534b', 0.025, [0.12, -0.12], [0.28, -0.06]); dot(c, -0.22, 0.14, 0.07, 0.05, '#7d7268', 0.4); dot(c, 0.24, 0.2, 0.06, 0.045, '#7d7268', -0.4); dot(c, -0.2, -0.24, 0.1, 0.055, 'rgba(255,255,255,.4)', -0.7);
    },
    geode(c, hits) {
      const pts = ring(14, t => { const r = 0.43 + 0.03 * Math.sin(t * 40); return [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r * 0.92]; }); trace(c, pts); c.fillStyle = '#8f8299'; c.fill(); c.strokeStyle = '#453a50'; c.lineWidth = 0.05; c.stroke(); dot(c, -0.16, -0.2, 0.12, 0.06, 'rgba(255,255,255,.35)', -0.6);
      // a split with purple crystals shining through, wider with every hit
      c.rotate(-1); c.scale(1.15, 1); const w = 0.07 + hits * 0.07; trace(c, [[-0.3, -0.12], [-0.1, -w - 0.02], [0.06, -w + 0.03], [0.3, -0.1], [0.12, w], [-0.08, w + 0.02]]); c.fillStyle = '#4b1d78'; c.fill(); for (let i = 0; i < 5; i++) trace(c, [[-0.2 + i * 0.09, 0.03], [-0.16 + i * 0.09, -w * 0.9], [-0.12 + i * 0.09, 0.03]]), c.fillStyle = i % 2 ? '#e0b3ff' : '#b56cf0', c.fill();
    },
    chest(c, open) {
      c.lineJoin = 'round'; c.strokeStyle = '#3d210d'; c.lineWidth = 0.045; round(c, -0.38, -0.04, 0.76, 0.38, 0.05); c.fillStyle = '#9a5a2a'; c.fill(); c.stroke(); line(c, '#3d210d', 0.02, [-0.36, 0.14], [0.36, 0.14]);
      c.save(); if (open) { c.translate(0, -0.2); c.scale(1, 0.6); } c.beginPath(); c.moveTo(-0.4, -0.03); c.quadraticCurveTo(-0.38, -0.36, 0, -0.36); c.quadraticCurveTo(0.38, -0.36, 0.4, -0.03); c.closePath(); c.fillStyle = '#b8713a'; c.fill(); c.strokeStyle = '#3d210d'; c.stroke(); c.restore();
      if (open) for (let i = 0; i < 7; i++) dot(c, -0.28 + i * 0.095, -0.05 - (i % 2) * 0.05, 0.075, 0.07, i % 2 ? '#ffd34d' : '#ffb300');
      for (const x of [-0.27, 0.19]) { c.fillStyle = '#e3b23c'; c.fillRect(x, open ? 0 : -0.3, 0.08, open ? 0.33 : 0.63); } round(c, -0.07, -0.06, 0.14, 0.15, 0.03); c.fillStyle = '#ffd34d'; c.fill(); c.strokeStyle = '#8a5a00'; c.lineWidth = 0.025; c.stroke(); dot(c, 0, 0, 0.022, 0.03, '#3d210d');
    },
    fossil0(c) {   // a curled-up shell
      dot(c, 0, 0, 0.4, 0.38, '#f0dfb4'); c.strokeStyle = '#a88a55'; c.lineWidth = 0.045; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2.6, r = 0.03 + i / 60 * 0.36; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 0.95); } c.stroke(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; line(c, '#c4a66e', 0.022, [Math.cos(a) * 0.28, Math.sin(a) * 0.26], [Math.cos(a) * 0.38, Math.sin(a) * 0.36]); }
    },
    fossil1(c) {   // a fish's bones
      const b = '#f3e6c4'; line(c, b, 0.05, [-0.2, 0], [0.32, 0]); for (let i = 0; i < 5; i++) { const x = -0.06 + i * 0.08, h = 0.19 - i * 0.03; line(c, b, 0.035, [x - 0.05, -h], [x, 0], [x - 0.05, h]); } trace(c, [[0.28, 0], [0.45, -0.17], [0.41, 0], [0.45, 0.17]]); c.fillStyle = b; c.fill(); dot(c, -0.27, 0, 0.17, 0.14, b); dot(c, -0.31, -0.03, 0.035, 0.035, '#5a4326'); line(c, '#5a4326', 0.02, [-0.42, 0.04], [-0.32, 0.06]);
    },
    mole(c, awake) {
      dot(c, 0, 0.12, 0.34, 0.28, '#4e4650'); dot(c, 0, 0.2, 0.22, 0.18, '#6d6370'); dot(c, 0, -0.1, 0.24, 0.2, '#4e4650'); dot(c, 0, -0.02, 0.13, 0.09, '#8d7f8f'); dot(c, 0, -0.07, 0.065, 0.05, '#ff8fa8');
      for (const q of [-1, 1]) { if (awake) { dot(c, q * 0.1, -0.16, 0.035, 0.04, '#fff'); dot(c, q * 0.1, -0.155, 0.02, 0.025, '#111'); } else line(c, '#1d181f', 0.025, [q * 0.06, -0.155], [q * 0.1, -0.14], [q * 0.14, -0.155]); dot(c, q * (awake ? 0.34 : 0.24), awake ? -0.08 : 0.24, 0.09, 0.07, '#ffb3bf', q * 0.5); }
      line(c, '#fff', 0.035, [-0.02, 0.05], [-0.02, 0.085]); line(c, '#fff', 0.035, [0.025, 0.05], [0.025, 0.085]);
    },
  };
  // a picture of something, d across, kept so it's only made once at each size
  function sprite(s, what, d) {
    const id = what + '|' + Math.round(d); let cv = s.sprites[id]; if (cv) return cv;
    cv = s.sprites[id] = document.createElement('canvas'); const px = cv.width = cv.height = Math.max(8, Math.round(d * s.dpr)), c = cv.getContext('2d'); c.translate(px / 2, px / 2); c.scale(px * 0.96, px * 0.96);
    const [name, extra] = what.split(' ');
    if (extra === 'outline') { for (const pts of GEMS[name].shapes) { trace(c, pts); c.fillStyle = mix(GEMS[name].base, '#3a2413', 0.72); c.fill(); } c.globalCompositeOperation = 'source-over'; for (const pts of GEMS[name].shapes) { trace(c, pts); c.strokeStyle = GEMS[name].light; c.lineWidth = 0.05; c.lineJoin = 'round'; c.stroke(); } }
    else if (GEMS[name]) paintGem(c, name); else PAINT[name](c, +extra || 0);
    return cv;
  }
  function glowSprite(s, colour) {   // a soft round light
    const id = 'glow' + colour; if (s.sprites[id]) return s.sprites[id]; const cv = s.sprites[id] = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, colour); g.addColorStop(0.35, colour + '88'); g.addColorStop(1, colour + '00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return cv;
  }
  // the dark with a warm pool of light in it, for how deep he is (0 to 5): one picture, twice as wide and high as the view, so it covers it wherever he is
  const DIM = 14;
  function darkSprite(s, deep) {
    const id = 'dark' + deep; if (s.sprites[id]) return s.sprites[id]; const w = s.vw / s.cs * 2 + 2, h = s.vh / s.cs * 2 + 2, cv = s.sprites[id] = document.createElement('canvas'); cv.width = Math.ceil(w * DIM); cv.height = Math.ceil(h * DIM);
    const c = cv.getContext('2d'), x = cv.width / 2, y = cv.height / 2, most = deep ? 0.22 + deep * 0.075 : 0.1, R = (5.8 - deep * 0.15) * DIM, g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(255,176,74,${deep ? 0.3 : 0.1})`); g.addColorStop(0.2, `rgba(255,160,66,${deep ? 0.17 : 0.06})`); g.addColorStop(0.42, `rgba(70,32,34,${most * 0.3})`); g.addColorStop(1, `rgba(12,6,28,${most})`); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height); return cv;
  }

  /* ---------- the ground. Measured in places: place (x, y) covers x to x + 1 and y to y + 1, and y 0 is the top of the grass ---------- */
  const edge = (s, layer, x) => layer ? s.rows * layer / 5 + 0.22 * Math.sin(x * 1.3 + layer * 2) + 0.12 * Math.sin(x * 3.1 + layer) : 0;
  function ground(s, c, x0, y0, x1, y1) {
    if (y0 < 0) sky(s, c, x0, y0, x1);
    if (y1 <= 0) return; const top = Math.max(0, y0);
    for (let l = 0; l < 5; l++) { if (edge(s, l, 0) - 0.5 > y1 || (l < 4 && s.rows * (l + 1) / 5 + 0.5 < top)) continue; c.fillStyle = GROUND[l].base; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x0, y1); for (let x = x0; x <= x1 + 0.01; x += 0.25) c.lineTo(x, Math.min(y1, Math.max(top, edge(s, l, x)))); c.fill(); if (l) { c.strokeStyle = mix(GROUND[l].base, '#1a0c14', 0.35); c.globalAlpha = 0.5; c.lineWidth = 0.07; c.beginPath(); for (let x = x0; x <= x1 + 0.01; x += 0.25) c.lineTo(x, edge(s, l, x)); c.stroke(); c.globalAlpha = 1; } }
    for (let y = Math.floor(top) - 1; y <= y1; y++) for (let x = Math.floor(x0) - 1; x <= x1; x++) if (y >= 0 && y < s.rows) speck(s, c, x, y);
    if (y1 > s.rows) { c.fillStyle = '#3a1518'; c.fillRect(x0, s.rows, x1 - x0, y1 - s.rows); if (y1 > s.rows + 0.6) { c.fillStyle = '#e8601a'; c.fillRect(x0, s.rows + 0.62, x1 - x0, y1 - s.rows - 0.62); for (let x = Math.floor(x0) - 1; x <= x1; x++) for (let i = 0; i < 3; i++) dot(c, x + hash(x, 90 + i), s.rows + 1 + i * 0.35, 0.4 + hash(x, 93 + i) * 0.3, 0.06, i % 2 ? '#ffc13d' : '#b93f12'); } for (let x = Math.floor(x0) - 1; x <= x1; x++) { dot(c, x + 0.5, s.rows + 0.05, 0.62, 0.2, '#57242a'); dot(c, x + hash(x, 99), s.rows + 0.62, 0.7, 0.16, '#ff7a1f'); dot(c, x + hash(x, 98), s.rows + 0.66, 0.4, 0.08, '#ffc13d'); } }
    if (y0 < 1) grass(s, c, x0, x1);
  }
  // what's in the dirt at one place: lumps, pebbles, and something that belongs in that layer
  function speck(s, c, x, y) {
    const l = layerOf(y + 0.5, s.rows), tone = GROUND[l], h = n => hash(x, y, n);
    for (let i = 0; i < 3; i++) { c.globalAlpha = 0.35; dot(c, x + h(i), y + h(i + 4), 0.16 + h(i + 8) * 0.2, 0.09 + h(i + 12) * 0.1, i % 2 ? tone.light : tone.dark, h(i + 16) * 3); } c.globalAlpha = 1;
    for (let i = 0; i < 2; i++) dot(c, x + h(i + 20), y + h(i + 24), 0.035 + h(i + 28) * 0.04, 0.03 + h(i + 28) * 0.03, i ? tone.dark : tone.light, h(i + 30));
    if (s.hard[y * s.cols + x]) {   // hard stone: grey blocks with bright corners
      round(c, x + 0.03, y + 0.03, 0.94, 0.94, 0.12); c.fillStyle = '#4a4f5c'; c.fill(); for (const [a, b, w, e] of [[0.07, 0.07, 0.5, 0.38], [0.61, 0.07, 0.32, 0.38], [0.07, 0.5, 0.34, 0.42], [0.46, 0.5, 0.47, 0.42]]) { round(c, x + a, y + b, w, e, 0.07); c.fillStyle = h(a * 50 | 0) > 0.5 ? '#7d8494' : '#6c7282'; c.fill(); line(c, '#a7aebd', 0.03, [x + a + 0.07, y + b + 0.05], [x + a + w - 0.1, y + b + 0.05]); } return;
    }
    const pick = h(40), a = x + 0.25 + h(41) * 0.5, b = y + 0.3 + h(42) * 0.4; if (s.item[y * s.cols + x] || pick > 0.5) return; c.lineCap = 'round';
    if (l === 0) {
      if (pick < 0.22 && y < 3) { for (let i = 0; i < 2; i++) { c.strokeStyle = '#dcb98a'; c.lineWidth = 0.05 - i * 0.02; c.beginPath(); c.moveTo(a + i * 0.1, y); c.bezierCurveTo(a + 0.25, y + 0.3, a - 0.3, y + 0.5, a + (i ? 0.3 : -0.05), y + 0.95); c.stroke(); } }
      else if (pick < 0.34) { c.strokeStyle = '#f08f9a'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(a - 0.2, b); c.quadraticCurveTo(a - 0.1, b - 0.18, a, b); c.quadraticCurveTo(a + 0.1, b + 0.16, a + 0.2, b - 0.03); c.stroke(); dot(c, a + 0.2, b - 0.05, 0.014, 0.014, '#4a1f26'); }
      else { dot(c, a, b, 0.12, 0.09, '#c9b79d'); dot(c, a - 0.03, b - 0.03, 0.05, 0.03, '#e9dcc7'); }
    } else if (l === 1) {
      c.globalAlpha = 0.7; if (pick < 0.16) { line(c, '#f2d3ac', 0.06, [a - 0.14, b + 0.06], [a + 0.14, b - 0.06]); for (const q of [-1, 1]) { dot(c, a + q * 0.15, b - q * 0.03, 0.05, 0.05, '#f2d3ac'); dot(c, a + q * 0.16, b - q * 0.1, 0.045, 0.045, '#f2d3ac'); } }
      else if (pick < 0.3) { c.strokeStyle = '#f2d3ac'; c.lineWidth = 0.035; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(a, b + 0.1, 0.05 + i * 0.055, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); } }
      else { line(c, '#e7a27c', 0.07, [x + 0.05, b], [x + 0.45, b + 0.05], [x + 0.95, b - 0.04]); } c.globalAlpha = 1;
    } else if (l === 2) { if (pick < 0.32) for (let i = 0; i < 3; i++) { const q = (i - 1) * 0.13, t = 0.3 - Math.abs(i - 1) * 0.1; trace(c, [[a + q - 0.06, b + 0.16], [a + q * 1.5 - 0.05, b + 0.16 - t * 0.7], [a + q * 1.6, b + 0.16 - t], [a + q * 1.5 + 0.06, b + 0.16 - t * 0.7], [a + q + 0.06, b + 0.16]]); c.fillStyle = i === 1 ? '#bdeeff' : '#7fd0ef'; c.fill(); } else line(c, '#3a5b78', 0.04, [x + 0.1, y + 0.2], [a, b], [x + 0.8, y + 0.9]); }
    else if (l === 3) { if (pick < 0.34) mushroom(c, a, b + 0.2, 0.2 + h(43) * 0.12, pick < 0.17 ? '#5cf2d0' : '#ff9df0'); else for (let i = 0; i < 4; i++) dot(c, x + h(50 + i), y + h(55 + i), 0.022, 0.022, '#9dffe6'); }
    else if (pick < 0.3) { const pts = [[x + 0.1, y + h(44)], [a, b], [a + 0.15, b + 0.25], [x + 0.9, y + 0.5 + h(45) * 0.4]]; line(c, '#ff6a1f', 0.075, ...pts); line(c, '#ffd35a', 0.03, ...pts); } else trace(c, [[a - 0.12, b + 0.1], [a, b - 0.14], [a + 0.13, b + 0.1]]), c.fillStyle = '#4f1d20', c.fill();
  }
  function mushroom(c, x, y, r, cap) { line(c, '#efe6ff', r * 0.4, [x, y], [x, y - r * 0.7]); c.fillStyle = cap; c.beginPath(); c.moveTo(x - r, y - r * 0.7); c.quadraticCurveTo(x - r * 0.8, y - r * 1.7, x, y - r * 1.7); c.quadraticCurveTo(x + r * 0.8, y - r * 1.7, x + r, y - r * 0.7); c.closePath(); c.fill(); dot(c, x - r * 0.35, y - r * 1.15, r * 0.16, r * 0.13, '#fff'); dot(c, x + r * 0.3, y - r * 1.3, r * 0.12, r * 0.1, '#fff'); }
  // things that shine by themselves: the mushrooms, crystals and cracks of fire that speck draws, and mushrooms in the caves
  function glowsOf(s) {
    const list = []; s.cave = [];
    for (const k of s.caves) for (let i = 0; i < k.w; i++) if (hash(k.x + i, k.y, 60) < 0.6) { const q = { x: k.x + i + 0.25 + hash(i, k.y, 61) * 0.5, y: k.y + k.h - 0.07, r: 0.13 + hash(i, k.x, 62) * 0.08, c: ['#5cf2d0', '#ff9df0', '#ffe27a'][(k.x + i) % 3] }; s.cave.push(q); list.push({ x: q.x, y: q.y - 0.2, c: q.c, r: 1.1 }); }
    for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) { const l = layerOf(y + 0.5, s.rows), pick = hash(x, y, 40); if (l < 2 || s.item[y * s.cols + x] || s.hard[y * s.cols + x] || s.open[y * s.cols + x] || pick > [0, 0, 0.32, 0.34, 0.3][l]) continue; list.push({ x: x + 0.25 + hash(x, y, 41) * 0.5, y: y + 0.3 + hash(x, y, 42) * 0.4, c: l === 2 ? '#7fe3ff' : l === 3 ? (pick < 0.17 ? '#5cf2d0' : '#ff9df0') : '#ff7a2a', r: l === 2 ? 0.6 : 0.85, in: [x, y] }); }
    return list;
  }
  function sky(s, c, x0, y0, x1) {
    const g = c.createLinearGradient(0, -7, 0, 0); g.addColorStop(0, '#5fb6ea'); g.addColorStop(1, '#fdeccb'); c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, -y0);
    dot(c, s.cols - 3, -2.6, 0.75, 0.75, 'rgba(255,240,170,.5)'); dot(c, s.cols - 3, -2.6, 0.52, 0.52, '#ffe36e');
    for (let i = -1; i < s.cols / 3 + 1; i++) { const x = i * 3.4 + hash(i, 1) * 1.5, h = 1.5 + hash(i, 2) * 1.1; trace(c, [[x - 2.2, 0], [x, -h], [x + 2.2, 0]]); c.fillStyle = '#9fb7cf'; c.fill(); trace(c, [[x - 0.5, -h * 0.77], [x, -h], [x + 0.5, -h * 0.77], [x + 0.2, -h * 0.68], [x, -h * 0.78], [x - 0.24, -h * 0.66]]); c.fillStyle = '#fff'; c.fill(); }
    for (let i = -1; i < s.cols / 2; i++) dot(c, i * 2.3 + hash(i, 3), 0.25, 1.7, 0.85 + hash(i, 4) * 0.35, i % 2 ? '#86b85a' : '#74a94e');
    for (let i = 0; i < s.cols / 3; i++) { const x = 1.5 + i * 3.7 + hash(i, 5), y = -2.3 - hash(i, 6) * 2.6; for (const [a, b, r] of [[0, 0, 0.3], [0.32, 0.06, 0.24], [-0.32, 0.08, 0.22]]) dot(c, x + a, y + b, r * 1.25, r * 0.8, 'rgba(255,255,255,.85)'); }
    for (let i = 0; i < 4; i++) { const x = HOME + 3.4 + i * (s.cols - HOME - 4) / 4 + hash(i, 7), k = 0.75 + hash(i, 8) * 0.5; line(c, '#6d4524', 0.16 * k, [x, 0], [x, -0.7 * k]); for (const [a, b, r] of [[0, -1.25, 0.46], [-0.32, -0.92, 0.36], [0.33, -0.95, 0.36]]) dot(c, x + a * k, b * k, r * k, r * k, '#4f8f3c'); dot(c, x - 0.1 * k, -1.4 * k, 0.16 * k, 0.11 * k, '#79b85a'); }
    hut(c, HOME - 2.1);
  }
  function hut(c, x) {   // wonky timber walls on a stone foot, a steep blue slate roof, and a cart's wheel on the wall
    c.save(); c.translate(x, 0); c.lineJoin = 'round'; c.fillStyle = '#8a7768'; c.fillRect(0.5, -2.5, 0.32, 1); c.fillStyle = '#6d5b4e'; c.fillRect(0.44, -2.6, 0.44, 0.14);
    trace(c, [[-1.15, 0], [-1.2, -1.3], [1.15, -1.3], [1.1, 0]]); c.fillStyle = '#e8cf9f'; c.fill(); for (const q of [-1.14, -0.3, 1.04]) line(c, '#8a5a30', 0.11, [q, 0], [q - 0.02, -1.25]); line(c, '#8a5a30', 0.1, [-1.15, -0.72], [-0.32, -1.2]);
    for (let i = 0; i < 9; i++) dot(c, -1.02 + i * 0.26, -0.07 - (i % 2) * 0.05, 0.16, 0.11, i % 2 ? '#a19081' : '#8a7768');
    const roof = [[-1.6, -1.05], [-0.62, -2.3], [-0.05, -2.42], [0.55, -2.2], [1.5, -1.05]]; trace(c, roof); c.fillStyle = '#466a9c'; c.fill(); c.save(); trace(c, roof); c.clip(); for (let r = 0; r < 6; r++) for (let i = -8; i < 9; i++) { c.beginPath(); c.arc(i * 0.24 + (r % 2) * 0.12, -2.35 + r * 0.24, 0.13, 0, Math.PI); c.fillStyle = (i + r * 3) % 4 ? '#5b82b8' : '#7ba0cf'; c.fill(); } c.restore(); trace(c, roof); c.strokeStyle = '#2e486e'; c.lineWidth = 0.06; c.stroke();
    c.beginPath(); c.moveTo(0.02, 0); c.lineTo(0.02, -0.7); c.quadraticCurveTo(0.36, -1.12, 0.7, -0.7); c.lineTo(0.7, 0); c.closePath(); c.fillStyle = '#d9543f'; c.fill(); c.strokeStyle = '#6b2f1c'; c.lineWidth = 0.07; c.stroke(); line(c, '#a33a2a', 0.025, [0.25, -0.02], [0.25, -0.84]); line(c, '#a33a2a', 0.025, [0.47, -0.02], [0.47, -0.84]); dot(c, 0.58, -0.42, 0.045, 0.045, '#ffd34d');
    c.fillStyle = '#ffdf7c'; c.fillRect(-0.94, -0.62, 0.44, 0.36); c.strokeStyle = '#6b4020'; c.lineWidth = 0.06; c.strokeRect(-0.94, -0.62, 0.44, 0.36); line(c, '#6b4020', 0.035, [-0.72, -0.62], [-0.72, -0.26]); line(c, '#6b4020', 0.035, [-0.94, -0.44], [-0.5, -0.44]);
    c.strokeStyle = '#6b4020'; c.lineWidth = 0.05; c.beginPath(); c.arc(0, -1.78, 0.2, 0, TAU); c.stroke(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; line(c, '#6b4020', 0.035, [Math.cos(a) * 0.2, -1.78 + Math.sin(a) * 0.2], [-Math.cos(a) * 0.2, -1.78 - Math.sin(a) * 0.2]); } c.restore();
    // a sign with a gem on it, by the door
    line(c, '#6d4524', 0.1, [x + 1.55, 0], [x + 1.55, -0.95]); round(c, x + 1.22, -1.3, 0.66, 0.5, 0.06); c.fillStyle = '#b07a42'; c.fill(); c.strokeStyle = '#5b3417'; c.lineWidth = 0.045; c.stroke(); c.save(); c.translate(x + 1.55, -1.05); c.scale(0.36, 0.36); paintGem(c, 'red'); c.restore();
  }
  function grass(s, c, x0, x1) {
    c.fillStyle = '#6fb04a'; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, 0); for (let x = Math.ceil(x1 * 4); x >= Math.floor(x0 * 4); x--) c.lineTo(x / 4, 0.16 + (x % 2 ? 0.1 : 0) + hash(x, 9) * 0.05); c.fill();
    for (let x = Math.floor(x0 * 5); x <= x1 * 5; x++) { const a = x / 5 + hash(x, 12) * 0.1; line(c, x % 2 ? '#5b9c3c' : '#8ac95f', 0.035, [a, 0.04], [a + 0.05 * (hash(x, 11) - 0.5), -0.06 - hash(x, 10) * 0.09]); }
  }
  // the tunnels as one shape, half r wide: round at the ends, and rounded where two meet
  function tunnels(s, c, x0, y0, x1, y1, r) {
    const f = 0.2; c.beginPath(); const open = (x, y) => y >= 0 && isOpen(s, x, y);
    for (let y = Math.max(0, y0); y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!open(x, y)) continue; const a = x + 0.5, b = y + 0.5, right = open(x + 1, y), below = open(x, y + 1); c.moveTo(a + r, b); c.arc(a, b, r, 0, TAU);
      if (right) c.rect(a, b - r, 1, r * 2); if (below) c.rect(a - r, b, r * 2, 1); if (!y) c.rect(a - r, -0.3, r * 2, 0.8); if (right && below && open(x + 1, y + 1)) c.rect(a, b, 1, 1);
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (open(x + dx, y) && open(x, y + dy) && !open(x + dx, y + dy)) { const cx = a + dx * r, cy = b + dy * r, turn = dx * dy > 0; c.moveTo(cx, cy); if (turn) { c.lineTo(cx + dx * f, cy); c.arc(cx + dx * f, cy + dy * f, f, dy > 0 ? -Math.PI / 2 : Math.PI / 2, dx > 0 ? Math.PI : 0, true); } else { c.lineTo(cx, cy + dy * f); c.arc(cx + dx * f, cy + dy * f, f, dx > 0 ? Math.PI : 0, dy > 0 ? -Math.PI / 2 : Math.PI / 2, true); } c.closePath(); }
    }
  }
  // cut into the ground: a light rim, then the back wall in each layer's own dark. Solid colours, so it can be painted again over itself
  const WALL = GROUND.map(g => mix(g.base, '#1c0a18', 0.62));
  function cutOut(s, c, x0, y0, x1, y1) {
    c.save(); c.beginPath(); c.rect(x0 - 1, 0, x1 - x0 + 3, s.rows + 2); c.clip();
    tunnels(s, c, x0, y0, x1, y1, 0.49); c.fillStyle = mix(GROUND[layerOf((y0 + y1) / 2, s.rows)].base, '#ffe8be', 0.35); c.fill(); tunnels(s, c, x0, y0, x1, y1, 0.455); c.clip();
    for (let l = layerOf(y0 - 1, s.rows); l < 5; l++) { if (l && edge(s, l, x0) - 0.6 > y1) break; c.fillStyle = WALL[l]; c.beginPath(); c.moveTo(x1 + 1, y1 + 1); c.lineTo(x0 - 1, y1 + 1); for (let x = x0 - 1; x <= x1 + 1.01; x += 0.25) c.lineTo(x, l ? edge(s, l, x) : -1); c.fill(); }
    for (let y = Math.max(0, y0); y <= y1; y++) for (let x = x0; x <= x1; x++) if (isOpen(s, x, y)) { c.globalAlpha = 0.2; dot(c, x + hash(x, y, 1), y + hash(x, y, 4), 0.16, 0.09, GROUND[layerOf(y, s.rows)].light, hash(x, y, 7) * 3); dot(c, x + hash(x, y, 2), y + hash(x, y, 5), 0.2, 0.11, '#0c0410', hash(x, y, 8) * 3); c.globalAlpha = 1; }
    c.restore();
    for (let y = Math.max(0, y0); y < y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < s.cols && y < s.rows - 1 && s.ladder[y * s.cols + x]) { const a = x + 0.5; for (const q of [-0.15, 0.15]) line(c, '#8a5a30', 0.05, [a + q, y + 0.55], [a + q, y + 1.45]); for (let i = 0; i < 4; i++) line(c, '#b98049', 0.05, [a - 0.15, y + 0.63 + i * 0.25], [a + 0.15, y + 0.63 + i * 0.25]); }
    for (const q of s.cave) if (q.x > x0 - 1 && q.x < x1 + 2 && q.y > y0 - 1 && q.y < y1 + 2) mushroom(c, q.x, q.y, q.r, q.c);
  }
  // what's buried, and what shines by itself
  const BIG = { gem: 0.66, geode: 0.9, chest: 0.84, mole: 0.86, fossil: 0.84 };
  function buried(s, c, x0, y0, x1, y1) {
    c.globalCompositeOperation = 'lighter'; for (const g of s.glows) if (g.x > x0 - 1.2 && g.x < x1 + 1.2 && g.y > y0 - 1.2 && g.y < y1 + 1.2 && !(g.in && isOpen(s, ...g.in))) { c.globalAlpha = 0.5; c.drawImage(glowSprite(s, g.c), g.x - g.r, g.y - g.r, g.r * 2, g.r * 2); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (let y = Math.max(0, Math.floor(y0) - 1); y <= Math.min(s.rows - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0) - 1); x <= Math.min(s.cols - 1, x1); x++) { const it = s.item[y * s.cols + x]; if (!it) continue; const d = BIG[it.t]; dot(c, x + 0.5, y + 0.52, 0.42, 0.4, 'rgba(20,8,20,.3)'); c.drawImage(sprite(s, it.t === 'gem' ? it.k : it.t === 'geode' ? 'geode ' + it.hits : it.t === 'fossil' ? 'fossil' + it.v : it.t, d * s.cs), x + 0.5 - d / 2, y + 0.5 - d / 2, d, d); }
  }
  // one square of the ground, SIDE places each way
  function chunk(s, a, b) {
    const id = a + ',' + b; let k = s.chunks.get(id); if (k) { s.chunks.delete(id); s.chunks.set(id, k); return k; }
    if (s.chunks.size >= KEEP) { const [old, gone] = s.chunks.entries().next().value; s.chunks.delete(old); s.spareChunks.push(gone.cv); }
    const px = Math.round(SIDE * s.cs * s.dpr), cv = s.spareChunks.pop() || document.createElement('canvas'); if (cv.width !== px) cv.width = cv.height = px; k = { cv, c: cv.getContext('2d', { alpha: false }), a, b, todo: 4 }; s.chunks.set(id, k);
    const c = k.c; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = b < 0 ? '#bfe0ea' : GROUND[layerOf(b * SIDE + 2, s.rows)].base; c.fillRect(0, 0, px, px); return k;   // plain until it's painted, which is only ever seen for a moment
  }
  const into = (s, k) => { const q = k.cv.width / SIDE; k.c.setTransform(q, 0, 0, q, -k.a * SIDE * q, -k.b * SIDE * q); return k.c; };
  function paintChunk(s, k, x0, y0, x1, y1) {
    const c = into(s, k); c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    ground(s, c, x0, y0, x1, y1); if (y1 > 0) { cutOut(s, c, x0 - 1, y0 - 1, x1 + 1, y1 + 1); buried(s, c, x0, y0, x1, y1); } c.restore();
  }
  function quarter(s, k) { k.todo--; const x = k.a * SIDE + k.todo % 2 * SIDE / 2, y = k.b * SIDE + (k.todo >> 1) * SIDE / 2; paintChunk(s, k, x, y, x + SIDE / 2, y + SIDE / 2); }
  const pieces = (k, x, y, draw) => { const x0 = Math.max(k.a * SIDE, x - 1), y0 = Math.max(k.b * SIDE, y - 1), x1 = Math.min(k.a * SIDE + SIDE, x + 2), y1 = Math.min(k.b * SIDE + SIDE, y + 2); if (x1 > x0 && y1 > y0 && k.todo < 4) draw(x0, y0, x1, y1); };
  // after something's dug: only the new bit of tunnel, over what's there
  function recut(s, x, y) {
    if (s.silent) return; const open = isOpen(s, x, y); for (const k of s.chunks.values()) pieces(k, x, y, (x0, y0, x1, y1) => { if (!open) { const a = Math.max(x0, x), b = Math.max(y0, y), e = Math.min(x1, x + 1), f = Math.min(y1, y + 1); if (e > a && f > b) paintChunk(s, k, a, b, e, f); return; }
      const c = into(s, k); c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); cutOut(s, c, x - 2, y - 2, x + 2, y + 2); c.restore(); });
  }

  /* ---------- who's who ---------- */
  // the dwarf, standing at (0, 0), 1 tall at most. Ours: a dented copper pot for a helmet, with a leaf in it, and a ginger beard in two plaits
  function paintDwarf(c, { step, swing, way, mood }) {
    const cheer = mood === 'cheer', tickled = mood === 'tickled', dazed = mood === 'dazed';
    for (const q of [-1, 1]) { const lift = Math.max(0, q * step) * 0.07; line(c, '#35496b', 0.13, [q * 0.1, -0.2], [q * 0.1 + q * step * 0.03, -0.1 - lift]); dot(c, q * 0.1 + 0.035 + q * step * 0.04, -0.05 - lift, 0.115, 0.065, '#4a2c19'); }
    // the far arm, with the lantern
    line(c, '#56307a', 0.1, [-0.17, -0.38], [-0.27, -0.27 + step * 0.02]); lantern(c, -0.3, -0.2 + step * 0.02);
    dot(c, 0, -0.29, 0.24, 0.2, '#7b4bab'); c.fillStyle = '#56307a'; c.fillRect(-0.02, -0.3, 0.04, 0.18); line(c, '#4a2c19', 0.065, [-0.215, -0.185], [0, -0.155], [0.215, -0.185]); round(c, -0.045, -0.2, 0.09, 0.08, 0.015); c.fillStyle = '#ffd34d'; c.fill();
    // head, then the beard over it
    dot(c, 0.01, -0.55, 0.19, 0.175, '#f3bd93'); dot(c, -0.16, -0.54, 0.045, 0.055, '#e9a87b'); c.fillStyle = '#d9692a'; c.beginPath(); c.moveTo(-0.19, -0.57); c.quadraticCurveTo(-0.27, -0.33, -0.14, -0.27); c.lineTo(-0.1, -0.16); c.quadraticCurveTo(-0.05, -0.12, -0.02, -0.25); c.quadraticCurveTo(0.03, -0.27, 0.07, -0.25); c.quadraticCurveTo(0.1, -0.12, 0.15, -0.16); c.lineTo(0.18, -0.28); c.quadraticCurveTo(0.28, -0.36, 0.21, -0.55); c.quadraticCurveTo(0.1, -0.44, 0.01, -0.46); c.quadraticCurveTo(-0.1, -0.44, -0.19, -0.57); c.fill();
    line(c, '#b04f18', 0.02, [-0.13, -0.38], [-0.1, -0.24]); line(c, '#b04f18', 0.02, [0.16, -0.38], [0.13, -0.24]); for (const q of [-0.085, 0.125]) { dot(c, q, -0.2, 0.05, 0.022, '#3fc1b0'); }
    if (cheer || tickled) { dot(c, 0.04, -0.4, 0.055, 0.045, '#7a2320'); dot(c, 0.04, -0.38, 0.035, 0.02, '#ff8a80'); } else if (dazed) dot(c, 0.04, -0.405, 0.03, 0.03, '#7a2320'); else line(c, '#7a2320', 0.022, [0, -0.41], [0.045, -0.395], [0.09, -0.41]);
    for (const q of [-0.05, 0.11]) { if (dazed) { line(c, '#3a2413', 0.022, [q - 0.03, -0.63], [q + 0.03, -0.57]); line(c, '#3a2413', 0.022, [q + 0.03, -0.63], [q - 0.03, -0.57]); } else if (cheer || mood === 'blink') line(c, '#3a2413', 0.024, [q - 0.03, -0.59], [q, -0.615], [q + 0.03, -0.59]); else { dot(c, q, -0.595, 0.034, 0.042, '#fff'); dot(c, q + 0.01, -0.59, 0.02, 0.026, '#2b1a10'); } line(c, '#b04f18', 0.03, [q - 0.045, -0.655], [q + 0.04, -0.66]); }
    dot(c, 0.045, -0.515, 0.062, 0.05, '#ef8f78'); dot(c, 0.03, -0.53, 0.018, 0.013, '#ffd0c0');
    // the pot
    c.fillStyle = '#c8703a'; c.beginPath(); c.moveTo(-0.2, -0.665); c.quadraticCurveTo(-0.22, -0.89, 0, -0.9); c.quadraticCurveTo(0.23, -0.89, 0.22, -0.665); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,225,180,.55)'; c.beginPath(); c.ellipse(-0.09, -0.79, 0.035, 0.07, 0.35, 0, TAU); c.fill(); c.strokeStyle = '#96491e'; c.lineWidth = 0.025; c.beginPath(); c.arc(0.12, -0.8, 0.045, 0.3, 2.6); c.stroke(); round(c, -0.255, -0.695, 0.52, 0.055, 0.025); c.fillStyle = '#a5552a'; c.fill();
    c.save(); c.translate(-0.13, -0.85); c.rotate(-0.5 + step * 0.06); dot(c, -0.02, -0.07, 0.045, 0.1, '#58b368'); line(c, '#2f7d3e', 0.014, [0, 0], [-0.02, -0.14]); c.restore();
    // the near arm and the pick: swings when he digs, points the way he's going
    const lean = way === 0 ? -0.9 : way === 2 ? 1.25 : 0.35, angle = cheer ? -1.1 + step * 0.25 : lean - Math.sin(swing * Math.PI) * 1.1;
    const hx = 0.2 + Math.cos(angle) * 0.07, hy = cheer ? -0.55 : -0.33 + Math.sin(angle) * 0.07; line(c, '#8d5cc0', 0.1, [0.16, -0.38], [hx, hy]); c.save(); c.translate(hx, hy); c.rotate(angle); line(c, '#9a6433', 0.05, [-0.1, 0], [0.3, 0]); c.strokeStyle = '#aab6c1'; c.lineWidth = 0.065; c.beginPath(); c.arc(0.1, 0, 0.22, -0.85, 0.85); c.stroke(); c.strokeStyle = '#e4ebf0'; c.lineWidth = 0.02; c.beginPath(); c.arc(0.1, 0, 0.235, -0.6, 0.2); c.stroke(); dot(c, 0, 0, 0.055, 0.05, '#f3bd93'); c.restore();
  }
  const PHASES = 8, round8 = a => Math.floor((a / TAU % 1 + 1) % 1 * PHASES), turnOf = n => Math.sin(n / PHASES * TAU);
  // one of their poses as a picture, made the first time it's needed. The box it's in: from (-0.7, -1.25) to (0.8, 0.15), feet at (0, 0)
  function posePic(s, id, paint) {
    let cv = s.sprites[id]; if (!cv) { const q = s.cs * s.dpr; cv = s.sprites[id] = document.createElement('canvas'); cv.width = Math.ceil(1.5 * q); cv.height = Math.ceil(1.4 * q); const g = cv.getContext('2d'); g.scale(q, q); g.translate(0.7, 1.25); paint(g); } return cv;
  }
  function pose(c, cv, x, y, face, tilt, big = 1) {
    c.save(); c.translate(x, y); if (tilt) c.rotate(tilt); c.scale(face * big, big); c.drawImage(cv, -0.7, -1.25, 1.5, 1.4); c.restore();
  }
  function dwarf(s, c, sit = 0) {
    const p = s.p, t = s.t, cheer = p.happy || s.party, tickled = t - (p.tickled ?? -9) < 1, going = p.move && !p.dazed, n = going ? round8(t * 15) : cheer ? round8(t * 9) : 0, swing = Math.round((p.swing || 0) * 4) / 4, way = p.digging || p.swing ? p.dir : -1, mood = cheer ? 'cheer' : tickled ? 'tickled' : p.dazed ? 'dazed' : Math.sin(t * 1.7) > 0.985 ? 'blink' : '';
    const hop = cheer ? Math.abs(Math.sin(t * 9)) * 0.1 : going ? Math.abs(Math.cos(t * 15)) * 0.025 : 0, lean = way === 0 || way === 2 ? way : 1;
    pose(c, posePic(s, ['dwarf', n, swing, lean, mood].join(), g => paintDwarf(g, { step: turnOf(n), swing, way: lean, mood })), p.x + 0.5, p.y + 0.94 - hop - sit, p.face * 0.98, p.dazed ? Math.sin(t * 8) * 0.1 : tickled ? Math.sin(t * 40) * 0.06 : 0);
    if (p.dazed) for (let i = 0; i < 4; i++) { const a = t * 5 + i * TAU / 4; flash4(c, p.x + 0.5 + Math.cos(a) * 0.36, p.y - 0.02 + Math.sin(a) * 0.1, 0.11, '#ffe14a'); }
  }
  function lantern(c, x, y) { line(c, '#4a3526', 0.02, [x + 0.03, y - 0.07], [x, y - 0.1], [x - 0.03, y - 0.07]); round(c, x - 0.055, y - 0.07, 0.11, 0.14, 0.02); c.fillStyle = '#fff3b0'; c.fill(); dot(c, x, y + 0.01, 0.028, 0.045, '#ff9a2e'); c.fillStyle = '#8d5a2c'; c.fillRect(x - 0.065, y - 0.085, 0.13, 0.03); c.fillRect(x - 0.065, y + 0.055, 0.13, 0.03); }
  // a goblin: bent over on its toes, a long crooked nose, eyes like slits, too many teeth in the wrong places, rags held up with rope,
  // and a sack for what it takes. look: each has its own rags. mood: asleep, sneak, run, grab (holding something up), fright
  const RAGS = [['#7a5a3a', '#4f3822', '#9c4a3a'], ['#5d4a6b', '#3b2d47', '#8a8f3e'], ['#4c5f63', '#2f3d41', '#a8743a']];
  function paintGoblin(c, { step, look, mood }) {
    const [rag, dark, patch] = RAGS[look % 3], skin = '#7f9a4e', shade = '#5b7236', asleep = mood === 'asleep', fright = mood === 'fright', up = mood === 'grab', sneak = mood === 'sneak';
    // long thin legs, up on the toes
    for (const q of [-1, 1]) { const lift = Math.max(0, q * step) * (sneak ? 0.13 : 0.08), fx = q * 0.09 + q * step * 0.09; if (asleep) { dot(c, 0.1 + q * 0.07, -0.04, 0.12, 0.045, shade); continue; } line(c, q < 0 ? shade : skin, 0.055, [q * 0.06, -0.22], [fx + 0.05, -0.14 - lift], [fx - 0.02, -0.05 - lift]); trace(c, [[fx - 0.05, -0.07 - lift], [fx + 0.15, -0.035 - lift], [fx + 0.16, 0 - lift], [fx + 0.03, -0.01 - lift]]); c.fillStyle = q < 0 ? shade : skin; c.fill(); }
    c.save(); if (asleep) { c.translate(0, 0.1); c.scale(1, 0.92); } const bend = asleep ? 0.1 : up ? -0.05 : fright ? -0.12 : 0.26; c.translate(0, -0.2); c.rotate(bend);
    // the sack on its back, tied with rope
    c.fillStyle = '#b39a68'; c.beginPath(); c.moveTo(-0.12, -0.27); c.bezierCurveTo(-0.46, -0.34, -0.45, 0.06, -0.14, 0.01); c.closePath(); c.fill(); c.strokeStyle = '#6f5a33'; c.lineWidth = 0.022; c.stroke(); line(c, '#6f5a33', 0.018, [-0.33, -0.17], [-0.27, -0.12]); line(c, '#6f5a33', 0.018, [-0.33, -0.12], [-0.27, -0.17]);
    // rags: a torn hem, a patch, and a rope for a belt
    trace(c, [[-0.13, -0.3], [0.12, -0.3], [0.19, 0], [0.14, 0.07], [0.09, 0.01], [0.04, 0.09], [-0.02, 0.02], [-0.08, 0.08], [-0.12, 0.01], [-0.18, 0.05], [-0.17, -0.05]]); c.fillStyle = rag; c.fill(); c.strokeStyle = dark; c.lineWidth = 0.02; c.stroke(); trace(c, [[0.03, -0.24], [0.12, -0.22], [0.1, -0.14], [0.02, -0.15]]); c.fillStyle = patch; c.fill(); line(c, '#e8dcc0', 0.012, [0.01, -0.2], [0.05, -0.2]); line(c, '#e8dcc0', 0.012, [0.07, -0.25], [0.07, -0.2]); line(c, '#d8bf86', 0.032, [-0.175, -0.055], [0, -0.035], [0.18, -0.055]); line(c, '#d8bf86', 0.022, [0.07, -0.04], [0.1, 0.04]);
    line(c, '#8a7140', 0.025, [-0.15, -0.25], [0.13, -0.16]);
    // head, pushed forward
    c.translate(asleep ? 0.06 : 0.07, -0.43); c.rotate(-bend * 0.75 + (asleep ? 0.3 : 0));
    const droop = asleep ? 0.55 : fright ? -0.35 : 0.12 + step * 0.05; for (const q of [-1, 1]) { c.save(); c.translate(q * 0.15 - 0.03, -0.01); c.rotate(q * droop); trace(c, [[0, -0.08], [q * 0.13, -0.1], [q * 0.36, -0.15], [q * 0.22, -0.02], [q * 0.19, 0.02], [q * 0.15, 0.0], [0, 0.08]]); c.fillStyle = q < 0 ? shade : skin; c.fill(); trace(c, [[q * 0.03, -0.03], [q * 0.24, -0.1], [q * 0.12, 0.0]]); c.fillStyle = '#a8674f'; c.fill(); c.restore(); }
    c.beginPath(); c.moveTo(-0.19, -0.02); c.bezierCurveTo(-0.2, -0.22, 0.17, -0.25, 0.2, -0.04); c.bezierCurveTo(0.22, 0.06, 0.12, 0.17, 0.05, 0.18); c.bezierCurveTo(-0.08, 0.17, -0.18, 0.1, -0.19, -0.02); c.fillStyle = skin; c.fill();
    if (look % 3 === 0) { c.beginPath(); c.moveTo(-0.24, 0.02); c.bezierCurveTo(-0.27, -0.27, 0.1, -0.34, 0.2, -0.09); c.quadraticCurveTo(0, -0.18, -0.13, -0.05); c.lineTo(-0.15, 0.04); c.closePath(); c.fillStyle = dark; c.fill(); trace(c, [[-0.2, -0.16], [-0.35, -0.2], [-0.23, -0.05]]); c.fill(); } else if (look % 3 === 1) { for (let i = 0; i < 4; i++) line(c, '#2c2a20', 0.025, [-0.08 + i * 0.05, -0.17], [-0.13 + i * 0.06, -0.3 + (i % 2) * 0.05]); } else { c.save(); c.rotate(-0.1); c.fillStyle = patch; c.fillRect(-0.19, -0.17, 0.38, 0.065); c.restore(); trace(c, [[-0.18, -0.13], [-0.34, -0.16], [-0.28, -0.07], [-0.32, 0]]); c.fillStyle = patch; c.fill(); }
    for (const q of [-0.045, 0.12]) { const inner = q < 0 ? 1 : -1; if (asleep) { line(c, '#2c3518', 0.022, [q - 0.045, -0.03], [q, -0.015], [q + 0.045, -0.03]); continue; }
      if (fright) { dot(c, q, -0.05, 0.055, 0.065, '#ffe96b'); dot(c, q, -0.045, 0.018, 0.022, '#25190c'); continue; }
      c.save(); c.beginPath(); c.moveTo(q - inner * 0.06, -0.085); c.lineTo(q + inner * 0.06, -0.035); c.lineTo(q + 0.07, 0.03); c.lineTo(q - 0.07, 0.03); c.closePath(); c.clip(); dot(c, q, -0.025, 0.058, 0.046, '#ffe14a'); dot(c, q + 0.022, -0.022, 0.014, 0.032, '#25190c'); c.restore(); line(c, '#3d4c22', 0.034, [q - inner * 0.07, -0.095], [q + inner * 0.06, -0.04]); }
    // the nose, long and bent, with a wart
    trace(c, [[0.035, -0.03], [0.13, 0.0], [0.27, 0.055], [0.24, 0.1], [0.12, 0.085], [0.04, 0.06]]); c.fillStyle = '#93ad5c'; c.fill(); c.strokeStyle = shade; c.lineWidth = 0.014; c.stroke(); dot(c, 0.17, 0.025, 0.017, 0.015, '#6a4f35');
    if (fright) dot(c, 0.07, 0.125, 0.04, 0.03, '#3a1a1c'); else if (asleep) line(c, '#3a1a1c', 0.018, [-0.05, 0.11], [0.03, 0.125], [0.1, 0.11]);
    else { trace(c, [[-0.11, 0.055], [-0.03, 0.095], [0.07, 0.1], [0.15, 0.085], [0.1, 0.15], [0.02, 0.16], [-0.06, 0.13]]); c.fillStyle = '#3a1a1c'; c.fill(); c.fillStyle = '#f2e6b8'; for (const [x, y, h] of [[-0.07, 0.078, 0.035], [-0.015, 0.1, 0.025], [0.045, 0.1, 0.045], [0.1, 0.095, 0.022]]) { c.beginPath(); c.moveTo(x - 0.018, y); c.lineTo(x + 0.02, y); c.lineTo(x + 0.004, y + h); c.fill(); } c.beginPath(); c.moveTo(0, 0.158); c.lineTo(0.03, 0.155); c.lineTo(0.012, 0.118); c.fill(); }
    c.restore();
    // long arms: creeping fingers in front, or both up with the loot
    const hand = (x, y, a) => { for (let i = -1; i < 2; i++) line(c, skin, 0.02, [x, y], [x + Math.cos(a + i * 0.5) * 0.07, y + Math.sin(a + i * 0.5) * 0.07]); };
    for (const q of [-1, 1]) { const from = [0.06 + q * 0.07, -0.44], to = asleep ? [0.16 + q * 0.04, -0.12] : up ? [0.04 + q * 0.13, -0.86] : fright ? [0.05 + q * 0.27, -0.72 + step * 0.04] : [0.3 + q * 0.05, -0.38 - q * step * 0.05], mid = up ? [0.05 + q * 0.2, -0.62] : asleep ? [0.2, -0.3] : [(from[0] + to[0]) / 2, fright ? -0.5 : -0.3]; line(c, q < 0 ? shade : skin, 0.045, from, mid, to); hand(...to, up || fright ? -Math.PI / 2 : asleep ? 1.3 : 0.3 + step * 0.3); }
  }
  const goblinPose = (s, look, mood, n) => posePic(s, ['goblin', look % 3, mood, n].join(), q => paintGoblin(q, { step: turnOf(n), look, mood }));
  function goblin(s, c, g) {
    if (g.state === 'gone') return; const t = s.t, mood = g.carry ? 'grab' : g.state === 'sleep' ? 'asleep' : g.state === 'flee' ? 'fright' : 'sneak', n = g.moving ? round8(g.move * (mood === 'sneak' ? 5 : 7)) : 0, small = g.small || 0, big = 0.98 * (1 - small * 0.75);
    const hop = mood === 'asleep' ? 0 : g.state === 'grab' || g.jeer ? Math.abs(Math.sin(t * 9)) * 0.14 : g.state === 'peep' ? Math.abs(Math.sin(g.t * 7)) * 0.05 : Math.abs(turnOf(n)) * 0.04, x = g.x + 0.5, y = g.y + 0.94 - hop - Math.sin(small * Math.PI / 2) * 0.9;
    pose(c, goblinPose(s, g.look, mood, n), x, y, g.face, 0, big);
    if (g.carry) { const d = 0.52 * big; c.drawImage(sprite(s, g.carry, s.cs * 0.62), x + 0.04 * g.face - d / 2, y - 1.1 * big - d / 2, d, d); if (!small) flash4(c, x + 0.16, y - 1.22, 0.16 * Math.abs(Math.sin(t * 5)), '#fff'); }
    if (mood === 'asleep' && t - (g.poke ?? -9) > 1) for (let i = 0; i < 2; i++) { const k = (t * 0.5 + i * 0.5) % 1, a = g.x + 0.75 + k * 0.2, b = g.y + 0.3 - k * 0.5, r = 0.05 + k * 0.05; c.globalAlpha = 1 - k; line(c, '#fff', 0.03, [a - r, b - r], [a + r, b - r], [a - r, b + r], [a + r, b + r]); c.globalAlpha = 1; }
  }
  // where the thief is when it's out of sight: what it took, at the edge of the screen on that side. Touching that sends him after it too
  function sign(s, c, g, ox, oy, w, h) {
    g.sign = null; if (!g.carry || g.small || (g.x + 0.5 > ox && g.x + 0.5 < ox + w && g.y + 0.5 > oy && g.y + 0.5 < oy + h)) return;
    const x = clamp(g.x + 0.5, ox + 0.75, ox + w - 0.75), y = clamp(g.y + 0.5, oy + 0.75, oy + h - 1.9), a = Math.atan2(g.y + 0.5 - y, g.x + 0.5 - x), r = 0.46 + Math.abs(Math.sin(s.t * 5)) * 0.05; g.sign = { x: x - 0.5, y: y - 0.5 };
    trace(c, [[Math.cos(a) * 0.74, Math.sin(a) * 0.74], [Math.cos(a + 0.6) * 0.45, Math.sin(a + 0.6) * 0.45], [Math.cos(a - 0.6) * 0.45, Math.sin(a - 0.6) * 0.45]], 1, x, y); c.fillStyle = '#ffe14a'; c.fill(); dot(c, x, y, r, r, '#ffe14a'); dot(c, x, y, r - 0.06, r - 0.06, '#4b2b12'); c.drawImage(sprite(s, g.carry, s.cs * 0.62), x - 0.28, y - 0.28, 0.56, 0.56);
  }

  /* ---------- one picture ---------- */
  function draw(s) {
    const c = s.c, { cs, dpr, p, t } = s, k = cs * dpr, w = s.vw / cs, h = s.vh / cs, shake = s.shake ? Math.sin(t * 60) * s.shake * 0.12 : 0, ox = s.cam.x, oy = s.cam.y + shake, seen = (x, y, r = 1) => x > ox - r - 1 && x < ox + w + r && y > oy - r - 1 && y < oy + h + r;
    // everything below is measured in places. Whole dots for the corner, so the chunks meet without a line
    const tx = -Math.round(ox * k), ty = -Math.round(oy * k); c.setTransform(1, 0, 0, 1, 0, 0); const a0 = Math.floor(ox / SIDE), b0 = Math.floor(oy / SIDE), a1 = Math.floor((ox + w) / SIDE), b1 = Math.floor((oy + h) / SIDE), px = Math.round(SIDE * k);
    catchUp(s, a0, b0, a1, b1);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) c.drawImage(chunk(s, a, b).cv, tx + a * px, ty + b * px);   // dot for dot, which is the quickest: cs and dpr are chosen so a square is a whole number of dots
    c.setTransform(k, 0, 0, k, tx, ty);
    // the bit he's digging now, and ones he left half done
    for (const [i, q] of s.part) {
      const x = i % s.cols, y = Math.floor(i / s.cols); if (!seen(x, y)) continue; const a = x + 0.5 - DX[q.d], b = y + 0.5 - DY[q.d];   // from the middle of the place it was dug from
      [[0.98, mix(GROUND[layerOf(y, s.rows)].base, '#ffe8be', 0.35)], [0.91, WALL[layerOf(y, s.rows)]]].forEach(([wide, col], inner) => {
        c.save(); c.beginPath(); c.rect(x - 1, 0, 3, s.rows); c.clip(); c.translate(a, b); c.rotate((q.d - 1) * Math.PI / 2); c.beginPath(); c.rect(inner ? 0 : 0.45, -0.6, 2, 1.2); if (inner) { c.moveTo(0, -0.455); c.arc(0, 0, 0.455, -Math.PI / 2, Math.PI / 2); } c.clip('evenodd');
        line(c, col, wide, [0, 0], [Math.max(0.01, q.k), 0]); c.restore(); });
    }
    const pic = (what, x, y, d) => c.drawImage(sprite(s, what, d * cs), x + 0.5 - d / 2, y + 0.5 - d / 2, d, d), y0 = Math.max(0, Math.floor(oy)), y1 = Math.min(s.rows - 1, Math.ceil(oy + h)), x0 = Math.max(0, Math.floor(ox)), x1 = Math.min(s.cols - 1, Math.ceil(ox + w)), gems = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const it = s.item[y * s.cols + x]; if (it && it.t === 'gem') gems.push([x, y, it.k]); }
    for (const q of s.pets) { const age = t - q.at; if (q.t === 'chest') { c.globalAlpha = clamp((2.6 - age) * 2, 0, 1); pic('chest 1', q.x, q.y + 0.1, 0.84); } else { c.globalAlpha = clamp((3 - age) * 3, 0, 1); pic('mole 1', q.x + Math.sin(age * 12) * 0.03, q.y + Math.max(0, age - 2.2) * 0.9 - Math.abs(Math.sin(age * 5)) * 0.08, 0.86); } c.globalAlpha = 1; }
    for (const q of s.loose) { const f = Math.min(1, (t - q.at) * 2), x = q.from.x + (q.x - q.from.x) * f, y = q.from.y + (q.y - q.from.y) * f - Math.sin(f * Math.PI) * 0.6 + 0.16; pic(q.k, x, y + Math.abs(Math.sin(t * 4)) * -0.05, 0.56); gems.push([x, y, q.k]); }
    const lit = g => g.carry || g.y < 0 || (g.state !== 'sleep' && isNear(g, p, 4.5)); for (const g of s.goblins) if (seen(g.x, g.y) && !lit(g)) goblin(s, c, g);
    const boulders = moving => { for (const r of s.rocks) { if ((r.state !== 'rest') !== moving) continue; const y = r.state === 'fall' ? r.fy : r.y; if (!seen(r.x, y)) continue; const push = r.state === 'wobble' ? Math.sin(t * 38) * 0.03 * (0.5 + r.t) : t - (r.jolt ?? -9) < 0.2 ? Math.sin(t * 80) * 0.03 : 0; c.save(); c.translate(r.x + 0.5 + push, y + 0.5); c.rotate(hash(r.x, 77) * 6 + (r.state === 'wobble' ? Math.sin(t * 19) * 0.09 : r.state === 'fall' ? (r.fy - r.y) * 0.5 : 0)); c.drawImage(sprite(s, 'rock', cs), -0.5, -0.5, 1, 1); c.restore(); } };
    boulders(false);
    dark(s, c, ox, oy, w, h);
    // he and whoever is near his lantern aren't dimmed or washed out by the light
    for (const g of s.goblins) if (lit(g) && seen(g.x, g.y)) goblin(s, c, g);
    if (s.cart) { c.save(); c.translate(p.x + 0.5, p.y + 0.92); dwarfInCart(s, c); c.restore(); } else dwarf(s, c);
    boulders(true);
    // what shines through the dark: gems glint one after another, eyes in the caves, the way to go
    const glint = t - (s.foundGlint ?? -9) < 1.5; for (const [x, y, kind] of gems) { const q = (t * 0.45 + hash(x | 0, y | 0, 70)) % 1; if (q < 0.18 || glint) flash4(c, x + 0.62, y + 0.36, (glint ? 0.26 : 0.24) * Math.sin(glint ? t * 9 % Math.PI : q / 0.18 * Math.PI), '#fff'); if (s.glowRow === kind && t < s.glowTill) ringOf(c, x, y, t, GEMS[kind].light); }
    for (const g of s.goblins) if (g.state === 'sleep' && seen(g.x, g.y) && !isNear(g, p, 2.5) && isNear(g, p, 7) && Math.sin(t * 1.3 + g.look * 2) > -0.3) for (const q of [0.05, 0.2]) { const x = g.x + 0.5 + g.face * q, y = g.y + 0.6, k = q > 0.1 ? -1 : 1; trace(c, [[-0.06, -0.035 * k], [0.06, 0.02 * k], [0.05, 0.045], [-0.05, 0.045]], 1, x, y); c.fillStyle = '#ffe14a'; c.fill(); dot(c, x + 0.01, y + 0.02, 0.013, 0.026, '#25190c'); }
    for (const g of s.goblins) if (g.state === 'peep') { line(c, '#fff27a', 0.09, [g.x + 0.5, g.y - 0.35], [g.x + 0.5, g.y - 0.12]); dot(c, g.x + 0.5, g.y + 0.04, 0.05, 0.05, '#fff27a'); }
    if (s.guide) { const { way, at } = s.guide, last = way[way.length - 1]; for (let i = 0; i < way.length; i++) { const q = ((t - at) * 5 - i) / 3; if (q > 0 && q % 3 < 1) flash4(c, way[i].x + 0.5, way[i].y + 0.5, 0.2 * Math.sin((q % 3) * Math.PI), '#ffe98a'); } ringOf(c, last.x, last.y, t, '#ffe98a'); }
    for (const g of s.goblins) sign(s, c, g, ox, oy, w, h);
    if (s.ping && t - s.ping.t < 0.45) { const q = (t - s.ping.t) / 0.45; c.globalAlpha = 1 - q; c.strokeStyle = '#fff7d0'; c.lineWidth = 0.06; c.beginPath(); c.arc(s.ping.x + 0.5, s.ping.y + 0.5, 0.15 + q * 0.4, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    for (const b of s.bits) { c.globalAlpha = clamp(b.life / b.full * 1.6, 0, 1) * (b.soft ? 0.3 : 1); if (b.star) flash4(c, b.x + 0.5, b.y + 0.5, b.r * 1.5, b.c); else if (b.soft) dot(c, b.x + 0.5, b.y + 0.5, b.r, b.r, b.c); else { c.fillStyle = b.c; const a = (b.full - b.life) * (b.spin || 0), m = b.r * Math.abs(Math.cos(a)) + 0.01; c.fillRect(b.x + 0.5 - m, b.y + 0.5 - b.r, m * 2, b.r * 2); } } c.globalAlpha = 1;
    if (!s.touched && s.mode === 'play' && t > 2) hand(s, c);
  }
  const isNear = (a, b, far) => Math.hypot(a.x - b.x, a.y - b.y) < far;
  const ringOf = (c, x, y, t, col) => { const q = (t * 1.1) % 1; c.globalAlpha = 1 - q; c.strokeStyle = col; c.lineWidth = 0.08; c.beginPath(); c.arc(x + 0.5, y + 0.5, 0.38 + q * 0.35, 0, TAU); c.stroke(); c.globalAlpha = 1; };
  // paint what isn't painted yet: squares in view first, then the ones next to them, for no more than PAINT_MS of a frame
  function catchUp(s, a0, b0, a1, b1) {
    const last = Math.floor((s.cols - 1) / SIDE), deep = Math.floor(s.rows / SIDE), from = performance.now(); let did = 0; const spare = () => !did || performance.now() - from < PAINT_MS;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = chunk(s, a, b); while (k.todo && spare()) { quarter(s, k); did++; } }
    s.painting = did; if (did) return;
    for (let b = b0 - 1; b <= b1 + 1; b++) for (let a = a0 - 1; a <= a1 + 1; a++) { if ((a < a0 || a > a1) && (b < b0 || b > b1) || a < 0 || a > last || b < -1 || b > deep || (a >= a0 && a <= a1 && b >= b0 && b <= b1)) continue; if (did && !s.chunks.has(a + ',' + b)) continue; const k = chunk(s, a, b); if (k.todo && !did) { quarter(s, k); did++; } }
  }
  function dwarfInCart(s, c) {
    const p = s.p; c.save(); c.translate(-p.x - 0.5, -p.y - 1.06); dwarf(s, c, 0); c.restore(); c.save(); c.scale(p.face, 1); trace(c, [[-0.4, -0.38], [0.4, -0.38], [0.31, -0.06], [-0.31, -0.06]]); c.fillStyle = '#8d9aa6'; c.fill(); c.strokeStyle = '#3b444c'; c.lineWidth = 0.05; c.lineJoin = 'round'; c.stroke(); line(c, '#5f6b76', 0.04, [-0.36, -0.28], [0.36, -0.28]); for (const q of [-0.19, 0.19]) { dot(c, q, -0.03, 0.09, 0.09, '#3b2413'); dot(c, q, -0.03, 0.035, 0.035, '#b98049'); } c.restore();
  }
  // darker the deeper he is, with a warm pool of light round his lantern. The sky stays bright
  function dark(s, c, ox, oy, w, h) {
    const p = s.p, lx = p.x + 0.5 - p.face * 0.28, ly = p.y + 0.72, top = Math.max(0, oy); s.lampX = s.lampX === undefined ? lx : s.lampX + (lx - s.lampX) * 0.2;
    if (top < oy + h) { const cv = darkSprite(s, p.y < 0 ? 0 : 1 + Math.min(4, Math.floor((p.y + 1) / s.rows * 5))), x = clamp((ox - s.lampX) * DIM + cv.width / 2, 0, cv.width - w * DIM), y = clamp((top - ly) * DIM + cv.height / 2, 0, cv.height - (oy + h - top) * DIM); c.globalAlpha = 1 - s.flash * 0.7; c.drawImage(cv, x, y, w * DIM, (oy + h - top) * DIM, ox, top, w, oy + h - top); c.globalAlpha = 1; }
    if (s.flash) { const r = 1 + (1 - s.flash) * FLASH_REACH * 1.5; c.globalAlpha = s.flash * 0.85; c.drawImage(glowSprite(s, '#fff0b0'), lx - r, ly - r, r * 2, r * 2); c.globalAlpha = s.flash; c.strokeStyle = '#fff3c0'; c.lineWidth = 0.12; c.beginPath(); c.arc(lx, ly, r * 0.68, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  }
  function hand(s, c) {   // press here: a finger over the first gem, until he's touched the screen
    const i = s.item.findIndex(it => it && it.t === 'gem'), x = i % s.cols + 0.55, y = Math.floor(i / s.cols) + 0.55, q = (s.t * 0.8) % 1, press = q < 0.5 ? Math.sin(q * TAU) * 0.12 : 0; ringOf(c, x - 0.55, y - 0.55, s.t, '#fff');
    c.save(); c.translate(x, y + 0.12 - press); c.rotate(-0.35); c.lineJoin = 'round'; c.beginPath(); c.roundRect(-0.09, 0, 0.18, 0.5, 0.09); c.roundRect(-0.14, 0.33, 0.5, 0.42, 0.14); c.strokeStyle = '#3a2413'; c.lineWidth = 0.09; c.stroke(); c.fillStyle = '#fff'; c.fill(); for (const a of [0.1, 0.22]) line(c, '#c9bfb5', 0.025, [a, 0.37], [a, 0.52]); c.restore();
  }

  // for tests and tools/digger-mines.py
  const step = (ms, each = 33) => { for (let left = ms; left > 0 && st; left -= each) tick(st, each / 1000); };
  window.GemDigger = { start, stop, pause, resume, LINES, LEVELS, _st: () => st, _make: make, _check: check, _step: step, _reach: reach, _way: (x, y, goals) => wayTo(st, x, y, goals), _screen: (x, y) => { const q = screenOf(st, x, y), r = st.wrap.getBoundingClientRect(); return [r.left + q.x, r.top + q.y]; } };
})();
