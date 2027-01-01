/* Boom Cave. Nugget, a dwarf boy with a lamp on his helmet and a stubby beard, goes in at a cave mouth and up through the mountain to a treasure chest.
   Loose rocks are in the way: drop a fizzpot (a clay jar with a cork and a fuse), run clear, boom.
   - Tap the floor: he runs there, finding his own way. Keep the finger down and he follows. Tap a rock: he goes and stands by it.
     The big button drops a fizzpot where he is. He can walk over one, so he can't shut himself in with it.
   - The squares a blast will reach are marked the moment the pot is down, and pulse faster as the fuse burns. What's marked is worked
     out by the same rules as the blast itself (predict), chain reactions and all, so it's always right.
   - A blast goes along the four ways, stops at the mountain (HARD) and breaks the first loose rock (with a stronger pot, two). It sets off
     other pots, powder barrels (a blast of their own) and crystals (a beam each way until something stops it). Puffcaps let out spores
     that send goblins to sleep. A brazier it touches lights up.
   - Under rocks: gems, which line up down the left edge, things that make him stronger, hearts, bats, a mole.
   - Goblins (KINDS) climb out of a burrow after a warning. In a blast they go up in a puff and leave their hat.
   - Level 1: nothing costs a heart. A blast gives him a sooty face and "Ouch!", and he steps clear by himself the first times, and
     again after two misses in a row. Levels 2 and 3: three hearts; out of them, he wakes up at the last lantern with all he's found.
   - A camp with a lantern lies between one part of the cave and the next. No blast or goblin gets into a camp.
   - The last door opens when its braziers are all lit, each by a blast. Behind it is the chest, and that's the end.
   - Walls that add up. Two or three times in a cave a tunnel is blocked by a wall so many slabs thick. Ordinary blasts don't touch it. By it
     is a crate of stack pots (sizes), and a pot of 3, three rings high, clears exactly three slabs. Each pot put down marks its slabs, one
     by one. When they're all marked the pots go off one after another; if some aren't, a long fuse burns first, so there's time for
     another pot, and after it he sees what's left. More than is left is "Too much!": soot in his face, and the slabs stay.
     The crate never runs out. If no pots in it could make what's left, a pot of 1 pops up in it (spare), so he can't get stuck.
     At least one wall is on the way to the chest (main); the others guard a gem and a present. No goblin or blast gets in there.
   Caves are made up from a seed (make) and checked (check): with every rock there's a place to put a pot and somewhere to run that can be
   reached in time, and it all leads to the chest. If play ever gets to a rock with no safe place by it, the rock falls apart (rescue).
   The rules (a "world" and step) know nothing of the screen, so a program can test and play them: tools/blast-caves.py.
   Drawing: the cave is painted once into strips, a bit at a time behind the intro; each frame copies those and a few small pictures. If
   frames come late the picture is made a little coarser (tooSlow). Time is the game's own: a pause or stop() stops all of it.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   BoomCave.start({ root, level, hint, goblins, sounds, seed, say(text), onDone({ tries, gems, booms, goblins, rests, ms }) })
   BoomCave.pause()  .resume()  .stop()    For tests: ._st()  ._step(ms)  ._next()  ._screen(square)  ._tray()  ._rules */
(() => {
  const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const LINES = { start: 'Into the cave!', bomb: 'Bomb!', run: 'Run!', boom: 'Boom!', big: 'Big boom!', ouch: 'Ouch!', goblin: 'Goblin!', bye: 'Bye bye, goblin!', gem: 'Gem!', reach: 'Bigger boom!', bombs: 'Two bombs!', more: 'More bombs!',
    boots: 'Faster!', power: 'Stronger!', roll: 'Roll it!', bubble: 'Bubble!', heart: 'A heart!', key: 'Key!', open: 'Open!', bats: 'Bats!', mole: 'Hello, mole!', sleepy: 'Sleepy goblin!', cart: 'Wheee!', camp: 'Safe!', again: 'Up again!',
    fire: 'Fire!', snuff: 'Cheeky goblin!', treasure: 'Treasure!', all: 'All the gems!' };
  NUMBERS.forEach((word, i) => { LINES['n' + (i + 1)] = word + '!'; });
  // at a wall: "Three!" "And two!" "Five!", or "Three!" and when it has gone off "Two left!"
  Object.assign(LINES, { wall: 'A wall!', over: 'Too much!' }); NUMBERS.slice(0, 5).forEach((word, i) => { LINES['and' + (i + 1)] = `And ${word.toLowerCase()}!`; }); NUMBERS.slice(0, 7).forEach((word, i) => { LINES['left' + (i + 1)] = word + ' left!'; });

  /* ---------- the grid ---------- */
  const C = 13;                                          // squares across; a cave is a list of squares, row after row, the chest's row first
  const FLOOR = 0, HARD = 1, SOFT = 2, BARREL = 3, CRYSTAL = 4, PUFF = 5, FIRE = 6, GATE = 7, DOOR = 8, CHEST = 9, SLAB = 10, CRATE = 11;   // what's on a square
  const breakable = k => k >= SOFT && k <= PUFF;
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], STEP = [1, C, -1, -C];   // a direction d: 0 right, 1 down (back towards the daylight), 2 left, 3 up
  const GEMS = 10, MOST_REACH = 4, LONG = 9;             // LONG: how far a crystal's beam goes
  const LEVELS = {
    1: { fuse: 3.2, reach: 1, mids: 2, high: 8, plugs: 3, fires: 2, goblins: ['grub', 'sack'], pace: 0.8, maxBombs: 2, thick: [2, 3], crates: [[1, 2]] },
    2: { fuse: 2.7, reach: 2, mids: 3, high: 7, plugs: 3, fires: 3, goblins: ['grub', 'snap', 'sack', 'snap', 'grub', 'boss'], pace: 1, maxBombs: 3, hearts: true, thick: [3, 4, 5], crates: [[1, 2, 3], [2, 3], [1, 3], [1, 2]] },
    3: { fuse: 2.3, reach: 2, mids: 3, high: 8, plugs: 4, fires: 3, goblins: ['snap', 'grub', 'drip', 'sack', 'snap', 'drip', 'snap', 'grub', 'boss'], pace: 1.2, maxBombs: 3, hearts: true, key: true, back: 28, thick: [5, 6, 7, 8], crates: [[2, 3, 4], [2, 3], [1, 3, 4], [2, 4], [2, 3, 5], [1, 2, 4], [1, 2, 5]] },
  };
  const WALK = 3.8, BOOTS = 0.8, CHAIN = 0.16, HOT = 0.28;   // squares a second; seconds
  /* speed: squares a second. grub wanders. snap sees him within 5 squares, runs at him, and gives up puffed out. sack carries a gem and runs
     away; a blast or a touch makes it drop it. drip has a bucket, and puts fuses out. boss guards the last door, and takes two blasts. */
  const KINDS = { grub: { walk: 1.15 }, snap: { walk: 1.3, chase: 2.7, secs: 5 }, sack: { walk: 1.2, flee: 2.2 }, drip: { walk: 1.3, chase: 2.5 }, boss: { walk: 0.9, chase: 1.9, secs: 6 } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), xOf = i => i % C, yOf = i => (i / C) | 0, apart = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
  const next = (i, d, n) => { if ((d === 0 && i % C === C - 1) || (d === 2 && i % C === 0)) return -1; const j = i + STEP[d]; return j < 0 || j >= n ? -1 : j; };
  const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mixed = (list, rnd) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // steps from a square to every other (-1: can't get there, or further than most). into: an array to use again
  const queue = new Int16Array(C * 80);
  function spread(n, from, open, into, most = 999) {
    const far = into || new Int16Array(n); far.fill(-1); let end = 1; queue[0] = from; far[from] = 0;
    for (let k = 0; k < end; k++) { const i = queue[k]; if (far[i] >= most) break; for (let d = 0; d < 4; d++) { const j = next(i, d, n); if (j >= 0 && far[j] < 0 && open(j)) { far[j] = far[i] + 1; queue[end++] = j; } } }
    return far;
  }
  // the cheapest way from some squares to one that will do: the squares after the first, or null. cost(j, i): of stepping onto j from i
  function way(n, from, done, cost) {
    const sum = new Float32Array(n).fill(Infinity), came = new Int16Array(n).fill(-1), edge = from.slice(); for (const i of from) sum[i] = 0;
    while (edge.length) {
      let b = 0; for (let k = 1; k < edge.length; k++) if (sum[edge[k]] < sum[edge[b]]) b = k;
      const i = edge[b]; edge[b] = edge[edge.length - 1]; edge.pop();
      if (done(i)) { const path = []; for (let j = i; came[j] >= 0; j = came[j]) path.unshift(j); path.cost = sum[i]; return path; }
      for (let d = 0; d < 4; d++) { const j = next(i, d, n); if (j < 0) continue; const s = sum[i] + cost(j, i); if (s < sum[j]) { if (sum[j] === Infinity) edge.push(j); sum[j] = s; came[j] = i; } }
    }
    return null;
  }

  /* ---------- walls that add up ---------- */
  // how many different handfuls of pots make exactly this many slabs
  const waysToMake = (n, sizes) => n === 0 ? 1 : n < 0 || !sizes.length ? 0 : waysToMake(n - sizes[0], sizes) + waysToMake(n, sizes.slice(1));
  // the biggest pot that leaves something the others can make: a good one to put down next
  const goodPot = (rest, sizes) => Math.max(0, ...sizes.filter(n => n <= rest && waysToMake(rest - n, sizes)));
  const needsSpare = (rest, sizes) => rest > 0 && !waysToMake(rest, sizes);

  /* ---------- a blast ----------
     Used for the real thing, for the marks on the floor and for checking caves, so all three agree. e: { i, reach, power }.
     cells: the squares it reaches; broke: loose rocks; hits: barrels, crystals and puffcaps; fires: braziers */
  function blast(cell, camp, e) {
    const out = { cells: [e.i], broke: [], hits: [], fires: [] };
    for (let d = 0; d < 4; d++) for (let n = 0, left = e.power, j = e.i; n < e.reach; n++) {
      j = next(j, d, cell.length); if (j < 0 || camp[j]) break;
      const k = cell[j]; if (k === HARD || k === GATE || k >= DOOR) break;
      out.cells.push(j); if (k === FIRE) { out.fires.push(j); break; }
      if (k === SOFT) { out.broke.push(j); if (--left <= 0) break; } else if (k !== FLOOR) { out.hits.push(j); break; }
    }
    return out;
  }
  // the blast that something hit by a blast makes in its turn, if it does
  const follows = (kind, i, at) => kind === BARREL ? { at: at + 0.24, i, reach: 2, power: 1, kind } : kind === CRYSTAL ? { at: at + 0.14, i, reach: LONG, power: 1, kind } : null;
  // when each square will be reached (Infinity: it won't), for blasts waiting to happen: { at, i, reach, power }
  function predict(cell, camp, waiting, when) {
    const now = Uint8Array.from(cell), list = waiting.map(e => ({ ...e })); when.fill(Infinity);
    while (list.length) {
      let b = 0; for (let k = 1; k < list.length; k++) if (list[k].at < list[b].at) b = k;
      const e = list.splice(b, 1)[0], r = blast(now, camp, e);
      for (const i of r.cells) { when[i] = Math.min(when[i], e.at); for (const q of list) if (q.i === i && !q.kind) q.at = Math.min(q.at, e.at + CHAIN); }
      for (const i of r.broke) now[i] = FLOOR; for (const i of r.hits) { const f = follows(now[i], i, e.at); now[i] = FLOOR; if (f) list.push(f); }
    }
    return when;
  }
  // from a pot on this square, the steps to the nearest place it won't reach; -1 if there's none near enough
  const scratch = new Float32Array(C * 80);
  function escape(cell, camp, i, reach, power, most) {
    const n = cell.length, when = predict(cell, camp, [{ at: 1, i, reach, power }], scratch.subarray(0, n)), far = spread(n, i, j => cell[j] === FLOOR, null, most); let best = -1;
    for (let j = 0; j < n; j++) if (far[j] >= 0 && when[j] === Infinity && (best < 0 || far[j] < best)) best = far[j];
    return best;
  }
  const stepsIn = fuse => Math.floor((fuse - 0.6) * WALK);

  /* ---------- making up a cave ---------- */
  // shapes for the little caverns, turned and flipped at random; winding tunnels join them up
  const CAVERNS = ['XXX/XXX', '.XX/XXX/XX.', 'XX/XX/XX', '.X./XXX/.X.', 'XXXX/.XX.', 'XXX/XX./X..', 'XX../XXXX', 'X.X/XXX', 'XXX/XXX/.X.', '.XXX/XXXX', 'XX./XXX/.XX', 'X../XX./XXX', 'XXXX/XXXX/.XX.', '.XX./XXXX/XXXX'].map(t => t.split('/').map(r => [...r].map(q => q === 'X')));
  const turned = m => m[0].map((_, x) => m.map(r => r[x]).reverse());
  /* One part of the cave, between two camps: h rows, in at the bottom by column inX and out at the top by outX. plugs: how many loose rocks
     are in the way at least, whichever way they go. kind: BARREL, CRYSTAL or PUFF, and how many (things). */
  function part(rnd, h, inX, outX, o) {
    const n = C * h, cell = new Uint8Array(n).fill(HARD), at = (x, y) => y * C + x, some = k => Math.floor(rnd() * k), from = at(inX, h - 1), to = at(outX, 0);
    const open = i => i >= 0 && cell[i] === FLOOR, opens = i => [0, 1, 2, 3].filter(d => open(next(i, d, n))).length;
    const fat = i => { const x = xOf(i), y = yOf(i), f = (a, b) => a >= 0 && b >= 0 && a < C && b < h && cell[at(a, b)] === FLOOR; return [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => f(x + a, y) && f(x, y + b) && f(x + a, y + b)); };
    // along a camp there's only the one way in, so nobody can go round it
    const shut = i => i !== from && i !== to && ((yOf(i) === 0 && Math.abs(xOf(i) - outX) < 3) || (yOf(i) === h - 1 && Math.abs(xOf(i) - inX) < 3));
    const rooms = []; cell[from] = cell[to] = FLOOR;
    for (let k = 0; k < 70 && rooms.length < o.rooms; k++) {
      let m = CAVERNS[some(CAVERNS.length)]; for (let t = some(4); t > 0; t--) m = turned(m);
      const w = m[0].length, x0 = some(C - w + 1), y0 = some(Math.max(1, h - m.length + 1)), list = []; if (m.length > h) continue;
      m.forEach((r, y) => r.forEach((on, x) => on && list.push(at(x0 + x, y0 + y))));
      if (list.some(i => { if (shut(i)) return true; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = xOf(i) + x, b = yOf(i) + y; if (a >= 0 && b >= 0 && a < C && b < h && cell[at(a, b)] === FLOOR) return true; } return false; })) continue;
      for (const i of list) cell[i] = FLOOR; rooms.push(list);
    }
    if (rooms.length < o.rooms - 1) return null;
    // tunnels: from what's joined up so far to the next cavern, as crooked as the numbers make them
    const wild = Float32Array.from({ length: n }, () => 1 + rnd() * 4), dig = (starts, ends) => { const path = way(n, starts, i => ends.has(i), j => shut(j) ? Infinity : open(j) ? 0.7 : wild[j] + (fat(j) ? 5 : 0) + Math.max(0, opens(j) - 1) * 1.5); if (path) for (const i of path) cell[i] = FLOOR; return path; };
    const joined = new Set([from]), waiting = mixed(rooms, rnd).sort((a, b) => yOf(b[0]) - yOf(a[0]) + (rnd() - 0.5) * 3); waiting.push([to]);
    for (const room of waiting) { const path = dig([...joined], new Set(room)); if (!path) return null; for (const i of path.concat(room)) joined.add(i); }
    for (let k = 0; k < o.loops; k++) { const [a, b] = mixed(rooms, rnd); if (b) { for (const i of joined) wild[i] = 9; const path = way(n, a, i => b.includes(i), j => shut(j) ? Infinity : open(j) ? 4 : wild[j] + (fat(j) ? 6 : 0)); if (path) for (const i of path) { cell[i] = FLOOR; joined.add(i); } } }
    // nooks off to the side, one square or two
    const nooks = []; for (const i of mixed([...Array(n).keys()], rnd)) { if (nooks.length >= o.nooks) break; if (cell[i] !== HARD || shut(i) || opens(i) !== 1 || fat(i)) continue; cell[i] = FLOOR; nooks.push(i); }
    // loose rocks: in the way first, then about the place, and where the wall between two tunnels is thin
    const near = spread(n, from, j => cell[j] === FLOOR), clear = i => near[i] >= 0 && near[i] < (o.clear || 2);
    for (let k = 0; k < 30; k++) {
      const path = way(n, [from], i => i === to, j => cell[j] === FLOOR ? 0.001 : cell[j] === SOFT ? 1 : Infinity); if (!path) return null; if (Math.floor(path.cost) >= o.plugs) break; if (k === 29) return null;
      const on = path.filter(i => i !== to && cell[i] === FLOOR && !clear(i) && opens(i) <= 2); const pick = (on.length ? on : path.filter(i => cell[i] === FLOOR && !clear(i) && i !== to)); if (!pick.length) return null; cell[pick[some(pick.length)]] = SOFT;
    }
    const scatter = (list, count) => { for (const i of mixed(list, rnd)) { if (count <= 0) break; if (i === to || clear(i) || nooks.includes(i)) continue; cell[i] = SOFT; count--; } };
    const thin = []; for (let i = 0; i < n; i++) if (cell[i] === HARD && !shut(i) && ((open(next(i, 0, n)) && open(next(i, 2, n))) || (open(next(i, 1, n)) && open(next(i, 3, n)))) && way(n, [from], j => j === to, j => j === i || cell[j] === FLOOR ? 0.001 : cell[j] === SOFT ? 1 : Infinity).cost >= o.plugs) thin.push(i);
    scatter(thin, 2); scatter([...joined].filter(i => cell[i] === FLOOR), o.loose);
    // barrels and the like, near enough to each other or to a rock for one thing to set off the next
    if (o.kind) {
      const lines = i => { const list = []; for (let d = 0; d < 4; d++) for (let j = next(i, d, n), k = 0; j >= 0 && k < 2 && cell[j] !== HARD; j = next(j, d, n), k++) list.push(j); return list; };
      const ok = i => i !== to && !clear(i) && cell[i] !== HARD && !nooks.includes(i); let left = o.things;
      for (const i of mixed([...joined], rnd)) { if (left <= 0) break; if (!ok(i) || cell[i] === o.kind) continue; const all = lines(i); if (!all.some(j => cell[j] !== FLOOR)) continue; cell[i] = o.kind; left--; const other = mixed(all.filter(j => ok(j) && cell[j] !== o.kind), rnd)[0]; if (left > 0 && other !== undefined) { cell[other] = o.kind; left--; } }
      if (left > 1) return null;
    }
    return { cell, nooks: nooks.filter(i => cell[i] === FLOOR), rooms };
  }
  /* The last part: a hall with braziers let into its walls, the big door, and the chest's own little cave behind it. */
  function vault(rnd, inX, o) {
    const h = 8, n = C * h, cell = new Uint8Array(n).fill(HARD), at = (x, y) => y * C + x, set = (list, k) => list.forEach(([x, y]) => { cell[at(x, y)] = k; });
    set([[5, 1], [7, 1], [6, 1], [5, 0], [7, 0]], FLOOR); cell[at(6, 0)] = CHEST; cell[at(6, 2)] = DOOR;
    for (let y = 3; y < 7; y++) for (let x = 1; x < C - 1; x++) if (!((x < 3 || x > C - 4) && (y === 3 || y === 6) && rnd() < 0.7)) cell[at(x, y)] = FLOOR;
    set(mixed([[[4, 5], [9, 4]], [[3, 4], [8, 5]], [[4, 4], [5, 5]], [[8, 4], [9, 5]], [[3, 5], [9, 5]]], rnd)[0], HARD);
    cell[at(inX, 7)] = FLOOR; cell[at(inX, 6)] = SOFT; if (cell[at(inX, 5)] === HARD) cell[at(inX, 5)] = FLOOR;
    const fires = [[4, 2], [8, 2]]; if (o.fires > 2) fires.push(rnd() < 0.5 ? [0, 4] : [12, 4]); set(fires, FIRE); set([[4, 3], [8, 3], [6, 3]], FLOOR);
    if (o.fires > 2) { const [x, y] = fires[2]; set([[x ? 11 : 1, y]], FLOOR); }
    // rocks, and a barrel or two, in front of the braziers; the square in front of the door stays clear
    const free = []; for (let i = 0; i < n; i++) if (cell[i] === FLOOR && yOf(i) > 2 && yOf(i) < 7 && !(xOf(i) === 6 && yOf(i) < 5) && i !== at(inX, 5)) free.push(i);
    for (const i of mixed(free, rnd).slice(0, 9)) cell[i] = SOFT; cell[at(rnd() < 0.5 ? 4 : 8, 3)] = SOFT;
    for (const i of mixed(free, rnd).slice(0, o.barrels)) cell[i] = BARREL;
    return { cell, nooks: [], rooms: [[at(6, 4)]], fires: fires.map(([x, y]) => at(x, y)) };
  }
  // can everything be opened up, a pot at a time, each with somewhere near to run? Starting from the squares by the way in
  function clears(cell, camp, start, fuse, partly) {
    const now = Uint8Array.from(cell), n = now.length, lit = new Set(), most = stepsIn(fuse);
    for (;;) {
      const far = spread(n, start, j => now[j] === FLOOR), todo = []; let stuck = 0;
      for (let i = 0; i < n; i++) {
        if (!(breakable(now[i]) || (now[i] === FIRE && !lit.has(i)))) continue;
        const spots = [0, 1, 2, 3].map(d => next(i, d, n)).filter(j => j >= 0 && far[j] >= 0 && !camp[j]); if (!spots.length) continue;
        if (spots.some(j => escape(now, camp, j, MOST_REACH, 2, most) >= 0 && escape(now, camp, j, 1, 1, most) >= 0)) todo.push(i); else stuck++;
      }
      if (!todo.length) { if (stuck) return 'no safe place by a rock'; break; }
      for (const i of todo) if (now[i] === FIRE) lit.add(i); else now[i] = FLOOR;
    }
    if (!partly) for (let i = 0; i < n; i++) if (breakable(now[i]) || (now[i] === FIRE && !lit.has(i))) return "a rock can't be got at";
    return '';
  }

  /* A wall's own tunnel: three rows over a camp, in at the bottom by column x. Along the middle row: the crate, where he stands, the slabs.
     A main one comes out at the top past the slabs; any other goes straight on up, with something nice behind the slabs. */
  function wallTunnel(p, y, cell, camp) {
    const { main, count, dir, end, sizes } = p.wall, x = p.outX, at = (a, b) => (y + b) * C + a, far = x + dir * (count + 1), open = (a, b, k = FLOOR) => { cell[at(a, b)] = k; camp[at(a, b)] = 1; return at(a, b); };
    open(x, 2); open(main ? end : x, 0); const q = { main, dir, sizes, crate: open(x - dir, 1, CRATE), stand: open(x, 1), cells: [], prize: [] };
    for (let k = 1; k <= count; k++) q.cells.push(open(x + dir * k, 1, SLAB));
    if (main) for (let a = far; a !== end + dir; a += dir) open(a, 1); else for (const a of [far, far + dir]) if (a >= 0 && a < C) q.prize.push(open(a, 1));
    return q;
  }
  // which camps have a wall over them, how thick, and what's in the crate. The first is always in the way, and on level 1 the thin one
  function planWalls(L, camps, rnd) {
    const thick = (L.thick.length > 2 ? mixed(L.thick, rnd) : L.thick).slice(0, 3), others = mixed(Array.from({ length: camps - 1 }, (_, k) => k + 1), rnd), plan = [];
    thick.forEach((count, k) => { const many = L.crates.filter(q => waysToMake(count, q) > 1), some = L.crates.filter(q => waysToMake(count, q)), from = many.length && rnd() < 0.85 ? many : some; plan[k ? others.pop() : 0] = { main: k !== 1, count, sizes: from[Math.floor(rnd() * from.length)].slice() }; });
    return plan;
  }

  const KIND_OF = { mine: BARREL, glow: PUFF, crystal: CRYSTAL };
  function make(level, seed) { for (let go = 0; ; go++) { const m = build(level, seeded((seed + go * 7919) | 0)); if (m && !check(m).length) return Object.assign(m, { seed, goes: go + 1 }); } }
  function build(level, rnd) {
    const L = LEVELS[level], some = k => Math.floor(rnd() * k), mids = ['mine', 'glow', 'crystal']; if (L.mids < 3) mids.splice(some(3), 1);
    // from the daylight up: the cave mouth, a camp, a part, a camp ... the vault. Written from the bottom, so it's put the right way up after
    const parts = [], camps = [], walls = [], plan = planWalls(L, mids.length + 1, rnd); let inX = 6, side = some(2);
    ['mouth', ...mids, 'vault'].forEach((look, k) => {
      side = 1 - side; const wall = plan[k], room = wall ? wall.count : 0, outX = side ? Math.max(8 + some(3), room + 1) : Math.min(2 + some(3), 11 - room), last = k === mids.length; let p = null;
      const shut = L.key && last && look !== 'vault', size = look === 'mouth' ? 5 : L.high;
      for (let t = 0; t < 400 && !p; t++) {
        p = look === 'vault' ? vault(rnd, inX, { fires: L.fires, barrels: level })
          : part(rnd, size, inX, outX, { rooms: look === 'mouth' ? 2 : 5, loops: look === 'mouth' ? 0 : 1 + some(2), nooks: look === 'mouth' ? 1 : 3, plugs: look === 'mouth' ? 1 : L.plugs, clear: look === 'mouth' ? 3 : 2, loose: look === 'mouth' ? 2 : 7 + level, kind: KIND_OF[look], things: 3 + (level > 1) });
        if (!p) continue; 
        if (shut) {   // a gate in the only way out, and its key in a nook
          const out = outX; if ([out - 1, out + 1].some(x => p.cell[x] !== HARD) || p.cell[C + out] !== FLOOR || !p.nooks.length) { p = null; continue; }
          p.cell[out] = GATE; p.key = p.nooks.pop();
        }
        // tried out with a safe square below it, as there will be
        const n = p.cell.length, tried = new Uint8Array(n + C).fill(HARD), safe = new Uint8Array(n + C); tried.set(p.cell); tried[n + inX] = FLOOR; safe[n + inX] = 1; if (shut) tried[outX] = FLOOR;
        if (clears(tried, safe, n + inX, L.fuse)) p = null;
      }
      if (!p) return; Object.assign(p, { look, inX, outX, h: p.cell.length / C }); parts.push(p); inX = outX;
      if (wall) { const dir = side ? -1 : 1, end = side ? Math.min(outX - room - 1, 2 + some(3)) : Math.max(outX + room + 1, 8 + some(3)); p.wall = { ...wall, dir, end }; if (wall.main) { inX = end; side = 1 - side; } }
    });
    if (parts.length < mids.length + 2) return null;
    const R = parts.reduce((n, p) => n + p.h, 0) + 2 * (parts.length - 1) + 3 * parts.filter(p => p.wall).length, N = C * R, cell = new Uint8Array(N).fill(HARD), camp = new Uint8Array(N), zones = [], nooks = [], holes = []; let y = R, key = -1, fires = [];
    for (const p of parts) {
      y -= p.h; const up = i => y * C + i; for (let i = 0; i < p.cell.length; i++) cell[up(i)] = p.cell[i];
      zones.push({ look: p.look, top: y, h: p.h, rooms: p.rooms.map(r => r.map(up)) }); nooks.push(p.nooks.map(up)); if (p.key !== undefined) key = up(p.key); if (p.fires) fires = p.fires.map(up);
      if (p.look === 'vault') for (let i = 0; i < 2 * C; i++) if (cell[i] === FLOOR) camp[i] = 1;   // the chest's cave: no goblins, no blasts
      if (p.look === 'vault') break;
      y -= 2; const x0 = clamp(p.outX - 2 + some(2), 1, C - 5), w = 4, list = [];   // a camp, over the way out
      for (let q = 0; q < 2; q++) for (let x = x0; x < x0 + w; x++) if (q === 1 || x > x0 || w < 4) { const i = (y + q) * C + x; cell[i] = FLOOR; camp[i] = camps.length + 2; list.push(i); }
      camps.push({ cells: list, lamp: y * C + clamp(p.outX + 1, x0 + 1, x0 + w - 1), home: (y + 1) * C + p.outX, top: y });
      if (p.wall) { y -= 3; walls.push(wallTunnel(p, y, cell, camp)); }
    }
    // only the ways in and out touch a camp, so nobody can go round one
    for (let k = 0; k < camps.length; k++) { const b = camps[k].top + 2, a = camps[k].top - 1, out = parts[k].outX; for (let x = 0; x < C; x++) { if (x !== out && cell[b * C + x] !== HARD && camp[(b - 1) * C + x]) return null; if (x !== out && cell[a * C + x] !== HARD && camp[(a + 1) * C + x]) return null; } }
    const start = (R - 1) * C + 6, chest = 6; camp[start] = 1;
    const m = { level, R, cell, camp, camps, walls, zones, start, chest, fires, key, loot: new Array(N).fill(null), items: [], burrows: [], rails: null };
    return fill(m, rnd, nooks) ? m : null;
  }
  const inSight = (path, rnd) => path.length < 3 ? 0 : 1 + (rnd() < 0.4);
  // what's under the rocks and in the nooks, where goblins come up, and the old cart
  function fill(m, rnd, nooks) {
    const { cell, zones, level, loot } = m, L = LEVELS[level], N = cell.length, take = list => list.splice(Math.floor(rnd() * list.length), 1)[0];
    const main = way(N, [m.start], i => i === m.chest, j => cell[j] === HARD || cell[j] === CRATE ? Infinity : cell[j] === FLOOR ? 1 : 4); if (!main) return false;
    const inZone = z => i => yOf(i) >= z.top && yOf(i) < z.top + z.h, rest = z => mixed([...Array(N).keys()].filter(i => cell[i] === SOFT && !loot[i] && inZone(z)(i)), rnd);
    // what makes him stronger is under a rock he has to blow up anyway, so nobody misses it
    const GIFTS = { 1: [['reach'], ['bombs', 'boots'], ['reach', 'bubble'], ['boots']], 2: [['reach'], ['bombs', 'heart'], ['boots', 'bubble', 'heart'], ['power', 'roll', 'heart'], ['bombs', 'heart']], 3: [['bombs'], ['reach', 'heart'], ['boots', 'bubble'], ['power', 'roll', 'heart'], ['reach', 'heart']] }[level];
    let gems = GEMS - 1 - L.goblins.filter(k => k === 'sack').length - (level > 1 ? 1 : 0) - m.walls.filter(q => !q.main).length, col = Math.floor(rnd() * 6); const gem = () => ({ kind: 'gem', col: col++ % 6 });   // the chest has the last ones
    for (const q of m.walls) q.prize.forEach((i, k) => m.items.push(k ? { i, kind: 'bubble' } : { i, ...gem() }));
    zones.forEach((z, k) => {
      const on = main.filter(i => cell[i] === SOFT && inZone(z)(i)), others = rest(z).filter(i => !on.includes(i));
      GIFTS[k].forEach((kind, n) => { const i = n === 0 || (n === 1 && on.length > 1) ? on.shift() : others.shift() ?? on.shift(); if (i !== undefined) loot[i] = { kind }; });
      const want = Math.ceil(gems / (zones.length - k)); let left = want; gems -= want;
      // some in sight by the way, then in the nooks, then under rocks
      const path = main.filter(i => cell[i] === FLOOR && !m.camp[i] && inZone(z)(i) && i !== m.key), n = Math.min(left, inSight(path, rnd)); for (let q = 0, a = Math.floor(rnd() * Math.max(1, path.length - n)); q < n; q++, left--) m.items.push({ i: path[a + q], ...gem() });
      const nook = nooks[k].filter(i => cell[i] === FLOOR && i !== m.key && !m.items.some(q => q.i === i)); if (left > 0 && nook.length) { m.items.push({ i: take(nook), ...gem() }); left--; }
      const spots = mixed(on, rnd).filter(i => !loot[i]).concat(others.filter(i => !loot[i])); while (left > 0 && spots.length) { loot[spots.shift()] = gem(); left--; } gems += left;
      if (k > 0 && k < zones.length - 1 && spots.length) loot[spots.shift()] = { kind: k % 2 ? 'bats' : 'mole' };
    });
    if (m.key >= 0) m.items.push({ i: m.key, kind: 'key' });
    // burrows: well away from the way in, and not where something else is
    const list = L.goblins.slice(), halls = zones.slice(1), each = halls.map((z, k) => z.look === 'vault' ? (list.includes('boss') ? ['boss'] : []) : []); const common = list.filter(q => q !== 'boss'); common.forEach((q, n) => each[Math.floor(n * (halls.length - (level < 3 ? 1 : 0)) / common.length)].push(q));
    halls.forEach((z, k) => {
      const way0 = m.camps[k].home, near = spread(N, way0, j => cell[j] !== HARD), used = [];
      for (const kind of each[k]) {
        const ok = mixed([...Array(N).keys()].filter(i => cell[i] === FLOOR && !m.camp[i] && inZone(z)(i) && near[i] >= 5 && !m.items.some(q => q.i === i) && used.every(u => apart(u, i) > 2) && [0, 1, 2, 3].some(d => cell[next(i, d, N)] === FLOOR)), rnd)[0];
        if (ok === undefined) { m.short = true; continue; } used.push(ok); m.burrows.push({ i: kind === 'boss' ? 4 * C + 6 : ok, kind, top: z.top, end: z.top + z.h });
      }
    });
    if (m.short) return false;
    // rails through the old mine, with a cart at the near end: it runs to the other end, through anything loose
    const mine = zones.find(z => z.look === 'mine');
    if (mine) {
      const at = m.camps[zones.indexOf(mine) - 1].home, near = spread(N, at, j => cell[j] === FLOOR), starts = mixed([...Array(N).keys()].filter(i => inZone(mine)(i) && near[i] >= 2 && !m.items.some(q => q.i === i) && !m.burrows.some(q => q.i === i)), rnd); let best = null;
      for (const a of starts.slice(0, 10)) for (const room of mine.rooms) for (const b of [room[0], room[room.length - 1]]) {
        const path = way(N, [a], i => i === b, j => cell[j] === HARD || cell[j] === GATE || !inZone(mine)(j) || cell[b] !== FLOOR ? Infinity : 1 + (cell[j] === BARREL ? 9 : 0)); if (!path || path.length < 5 || path.length > 11 || path.some(i => m.burrows.some(q => q.i === i))) continue;
        const list = [a, ...path]; let bends = 0; for (let k = 2; k < list.length; k++) if (list[k] - list[k - 1] !== list[k - 1] - list[k - 2]) bends++; const score = list.length - bends * 1.5 + (list.some(i => cell[i] === SOFT) ? 1.5 : 0); if (!best || score > best.score) best = { list, score };
      }
      if (best) m.rails = best.list;
    }
    return true;
  }
  // a wall: can it be made exactly, and whatever pots he puts down in whatever order, is there always a way to finish?
  function wallWrong(q, L) {
    if (!L.thick.includes(q.cells.length)) return 'a wall is the wrong thickness'; if (!waysToMake(q.cells.length, q.sizes)) return "a crate can't make its wall";
    const todo = [[q.cells.length, q.sizes]], seen = new Set();
    while (todo.length) {
      let [rest, sizes] = todo.pop(); if (!rest) continue; if (needsSpare(rest, sizes)) sizes = [1, ...sizes]; const key = rest + ':' + sizes; if (seen.has(key)) continue; seen.add(key); let n = rest;
      for (let turn = 0; n > 0 && turn < 20; turn++) n -= goodPot(n, sizes); if (n) return 'a wall could get stuck';
      for (const size of sizes) if (size <= rest) todo.push([rest - size, sizes]);   // one that's too big changes nothing
    }
    return '';
  }
  // what's wrong with a cave, if anything
  function check(m) {
    const bad = [], { cell, camp, level, R } = m, N = cell.length, L = LEVELS[level];
    const count = k => { let n = 0; for (const q of cell) if (q === k) n++; return n; }; if (count(CHEST) !== 1 || count(DOOR) !== 1 || count(FIRE) !== L.fires || count(GATE) !== (L.key ? 1 : 0)) bad.push('the wrong number of something');
    // part by part, as gates and doors open
    const now = Uint8Array.from(cell), all = () => spread(N, m.start, j => now[j] === FLOOR || breakable(now[j]));
    if (L.key) { if (spread(N, m.start, j => now[j] === FLOOR || now[j] === SLAB || breakable(now[j]))[m.key] < 0) bad.push("the key can't be got"); for (let i = 0; i < N; i++) if (now[i] === GATE) now[i] = FLOOR; }
    // the walls: two or three, one at least in the way and none that can be walked round; and as they're opened one by one, never a rock with no safe place
    const slabs = k => { for (const q of m.walls) if (q === k) for (const i of q.cells) now[i] = FLOOR; }, mains = m.walls.filter(q => q.main); if (m.walls.length < 2 || m.walls.length > 3 || !mains.length) bad.push('the wrong number of walls');
    for (const q of m.walls) { const why = wallWrong(q, L); if (why) bad.push(why); }
    for (const q of mains) { if (clears(now, camp, m.start, L.fuse, true)) bad.push('no safe place by a rock, with a wall still up'); const seen = all(); if (seen[q.stand] < 0) bad.push("a wall can't be got at"); if (seen[m.chest + C] >= 0 || seen[2 * C + 6 + C] >= 0) bad.push('a wall can be walked round'); slabs(q); }
    for (const q of m.walls) if (!q.main) { const seen = all(); if (seen[q.stand] < 0) bad.push("a wall can't be got at"); if (q.prize.some(i => seen[i] >= 0)) bad.push("what's behind a wall isn't"); slabs(q); }
    const wrong = clears(now, camp, m.start, L.fuse); if (wrong) bad.push(wrong);
    for (const i of m.fires) if (![0, 1, 2, 3].some(d => { const j = next(i, d, N); return j >= 0 && all()[j] >= 0; })) bad.push("a brazier can't be got at");
    if (all()[m.chest + C] >= 0) bad.push('the door can be walked round'); now[2 * C + 6] = FLOOR; if (all()[m.chest + C] < 0) bad.push('no way to the chest');
    const walk = spread(N, m.start, j => cell[j] === FLOOR); if (walk[m.camps[0].home] >= 0) bad.push('no rock to blow up before the first camp');
    for (let i = 0; i < N; i++) if (cell[i] !== HARD && all()[i] < 0 && ![CHEST, FIRE, CRATE].includes(cell[i])) { bad.push('a place is shut in'); break; }
    if (R !== m.zones.reduce((n, z) => n + z.h, 0) + 2 * m.camps.length + 3 * m.walls.length) bad.push('the rows are wrong');
    const found = m.loot.filter(q => q && q.kind === 'gem').length + m.items.filter(q => q.kind === 'gem').length + m.burrows.filter(b => b.kind === 'sack').length; if (found > GEMS - 1 || found < GEMS - 3) bad.push(found + ' gems');
    m.loot.forEach((q, i) => { if (q && cell[i] !== SOFT) bad.push('something is under nothing'); });
    return bad;
  }

  /* ---------- the rules ----------
     Everything that walks is on a square (i) or on its way to the next (to, p from 0 to 1), with its middle at px, py for drawing.
     What happens goes in w.news for the screen to show and say. */
  function makeWorld(map, { rnd = Math.random, goblins = true } = {}) {
    const L = LEVELS[map.level], N = map.cell.length, w = { map, L, N, cell: Uint8Array.from(map.cell), camp: map.camp, loot: map.loot.slice(), rnd, t: 0, news: [], changed: true, done: false,
      items: map.items.map(q => ({ ...q, t: -9 })), walls: map.walls.map(q => ({ ...q, sizes: q.sizes.slice(), left: q.cells.length, set: [], used: [], at: 0, calm: 0, going: false, seen: false })), pots: [], due: [], hot: new Float32Array(N).fill(-1), when: new Float32Array(N).fill(Infinity), lit: new Set(), camps: map.camps.map(c => ({ ...c, lit: false })), home: map.start,
      hats: [], gems: [], key: false, hearts: 3, cart: map.rails && { rails: map.rails, end: 0, k: 0 }, heroFar: new Int16Array(N), potFar: new Int16Array(N), farOf: -1,
      count: { booms: 0, rocks: 0, goblins: 0, ouches: 0, rests: 0 }, idle: 0, nap: 0, wait: 0, missed: 0, shown: 0, chain: 0 };
    w.hero = { i: map.start, to: map.start, p: 0, px: xOf(map.start), py: yOf(map.start), dir: 3, path: [], state: 'on', t: 0, far: 0, safe: 0, sooty: 0, reach: L.reach, power: 1, pots: 1, boots: 0, roll: false, bubble: false, slow: 0 };
    w.goblins = (goblins ? map.burrows : map.burrows.filter(b => b.kind === 'sack')).map((b, id) => ({ id, kind: b.kind, K: KINDS[b.kind], hole: b.i, top: b.top, end: b.end, i: b.i, to: b.i, p: 0, px: xOf(b.i), py: yOf(b.i), dir: 1, state: 'wait', t: 0, far: 0, hp: b.kind === 'boss' ? 2 : 1, safe: 0, calm: 0, back: 0, gem: b.kind === 'sack' ? { kind: 'gem', col: b.i % 6 } : null }));
    return w;
  }
  const tell = (w, what, more) => { w.news.push({ what, ...more }); };
  const heroOn = w => w.hero.p > 0.5 ? w.hero.to : w.hero.i, whereIs = g => g.p > 0.5 ? g.to : g.i;
  const walkable = (w, i) => i >= 0 && (w.cell[i] === FLOOR || (w.cell[i] === GATE && w.key)), speed = w => (WALK + BOOTS * w.hero.boots);
  const danger = (w, i) => w.when[i] < Infinity || w.hot[i] > w.t;
  function foresee(w) { predict(w.cell, w.camp, w.pots.map(q => ({ at: q.at, i: q.i, reach: q.reach, power: q.power })).concat(w.due), w.when); }

  // run to a square, or as near to it as he can get; to a rock, a square beside it. Returns the square he's going to, or -1
  function goTo(w, to) {
    const h = w.hero; if (h.state !== 'on' || w.done) return -1;
    const wall = w.walls.find(q => q.left && (q.crate === to || q.prize.includes(to) || (w.cell[to] === SLAB && q.cells.includes(to)))); if (wall) to = frontOf(wall);
    const far = spread(w.N, h.to, i => walkable(w, i)); w.wantCart = w.cart && to === w.cart.rails[w.cart.end ? w.cart.rails.length - 1 : 0];
    if (far[to] < 0) { let best = -1, cost = Infinity; for (let i = 0; i < w.N; i++) if (far[i] >= 0) { const q = Math.hypot(xOf(i) - xOf(to), yOf(i) - yOf(to)) * 100 + far[i]; if (q < cost) { cost = q; best = i; } } to = best; }
    const path = way(w.N, [h.to], i => i === to, j => !walkable(w, j) ? Infinity : 1 + (w.when[j] < Infinity ? 1.5 : 0) + (w.L.hearts && w.goblins.some(g => !['wait', 'poof', 'sleep'].includes(g.state) && apart(g.to, j) < 2) ? 3 : 0)) || [];
    if (h.to !== h.i && path[0] === h.i) { path.shift(); [h.i, h.to] = [h.to, h.i]; h.p = 1 - h.p; }   // wanted back the other way: he turns round there and then
    h.path = path; if (!path.length && h.to === h.i) arrive(w); return to;
  }
  // the nearest square that no blast will reach, or -1
  function refuge(w, from = w.hero.to) { const far = spread(w.N, from, i => walkable(w, i)); let best = -1; for (let i = 0; i < w.N; i++) if (far[i] >= 0 && w.when[i] === Infinity && (best < 0 || far[i] < far[best])) best = i; return best; }

  // can a pot go down here now? '' if it can, otherwise why not
  function potStop(w) { const h = w.hero, i = heroOn(w); return h.state !== 'on' || w.done ? 'busy' : w.nap > 0 ? 'nap' : w.pots.length >= h.pots || w.wait > 0 ? 'none' : w.camp[i] || w.cell[i] !== FLOOR ? 'camp' : w.pots.some(q => q.i === i) ? 'here' : ''; }
  function dropPot(w) {
    const why = potStop(w); if (why) { tell(w, 'cant', { why }); return why; }
    const h = w.hero, i = heroOn(w), pot = { i, at: w.t + w.L.fuse, fuse: w.L.fuse, reach: h.reach, power: h.power, px: xOf(i), py: yOf(i), roll: -1, p: 0 }; w.pots.push(pot); w.wait = 0.35; foresee(w); w.changed = true;
    pot.help = !w.L.hearts && (w.shown < 2 || w.missed >= 2); if (pot.help) { w.shown++; if (w.missed >= 2) w.missed = 0; }
    tell(w, 'pot', { i, pot }); return '';
  }
  // a tap on a pot beside him rolls it away from him, once he's learned how
  function rollPot(w, pot) {
    const h = w.hero; if (!h.roll || pot.roll >= 0 || Math.hypot(pot.px - h.px, pot.py - h.py) > 1.6) return false;
    const dx = pot.px - h.px, dy = pot.py - h.py, d = Math.hypot(dx, dy) < 0.5 ? h.dir : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; if (!rollsOn(w, next(pot.i, d, w.N))) return false;
    pot.roll = d; pot.p = 0; tell(w, 'roll', { i: pot.i }); return true;
  }
  const rollsOn = (w, j) => j >= 0 && w.cell[j] === FLOOR && !w.camp[j] && !w.pots.some(q => q.i === j);
  function rolling(w, q, dt) {
    q.p += dt * 7; while (q.p >= 1) { const j = next(q.i, q.roll, w.N); q.p -= 1; if (!rollsOn(w, j)) { q.roll = -1; q.p = 0; break; } q.i = j; w.changed = true; foresee(w); if (!rollsOn(w, next(j, q.roll, w.N))) { q.roll = -1; q.p = 0; break; } }
    const d = q.roll; q.px = xOf(q.i) + (d >= 0 ? DX[d] * q.p : 0); q.py = yOf(q.i) + (d >= 0 ? DY[d] * q.p : 0);
  }

  // whatever goes off now: pots, and what they've set off
  function blasts(w) {
    let any = false;
    for (;;) {
      let e = null, pot = null; for (const q of w.pots) if (q.at <= w.t && (!e || q.at < e.at)) { e = q; pot = q; } for (const q of w.due) if (q.at <= w.t && (!e || q.at < e.at)) { e = q; pot = null; }
      if (!e) break; any = true;
      if (pot) { w.pots.splice(w.pots.indexOf(pot), 1); pot.roll = -1; w.count.booms++; w.wait = Math.max(w.wait, 0.5); } else w.due.splice(w.due.indexOf(e), 1);
      if (w.t - (w.lastBoom ?? -9) > 1) w.chain = 0; w.chain++; w.lastBoom = w.t;
      const r = blast(w.cell, w.camp, e); tell(w, 'boom', { i: e.i, kind: pot ? 'pot' : e.kind, cells: r.cells, broke: r.broke.length, chain: w.chain, reach: e.reach });
      for (const i of r.cells) { w.hot[i] = w.t + HOT; for (const q of w.pots) if (q.i === i) q.at = Math.min(q.at, e.at + CHAIN); }
      for (const i of r.broke) crumble(w, i); for (const i of r.hits) setOff(w, i, e.at);
      for (const i of r.fires) if (!w.lit.has(i)) { w.lit.add(i); tell(w, 'fire', { i }); if (w.lit.size === w.map.fires.length) { for (let j = 0; j < w.N; j++) if (w.cell[j] === DOOR) { w.cell[j] = FLOOR; w.doorAt = w.t; tell(w, 'door', { i: j }); } } r.broke.push(i); }
      if (pot) { if (r.broke.length || r.hits.length) w.idle = 0; else w.idle++; }
      for (const g of w.goblins) if (r.cells.includes(whereIs(g))) struck(w, g);
      if (r.cells.includes(heroOn(w))) caught(w, 'blast'); else if (pot && w.chain === 1) w.missed = 0;
    }
    if (any) { w.changed = true; foresee(w); if (w.idle >= 4) { w.idle = 1; w.nap = 4; tell(w, 'nap'); } }   // four in a row that did nothing: the button has a little rest
  }
  function setOff(w, i, at) {
    const kind = w.cell[i], f = follows(kind, i, at); w.cell[i] = FLOOR; w.changed = true; if (f) { w.due.push(f); tell(w, 'setoff', { i, kind }); return; }
    tell(w, 'puff', { i }); for (const g of w.goblins) if (!['wait', 'warn', 'poof'].includes(g.state) && Math.hypot(g.px - xOf(i), g.py - yOf(i)) < 3.6) { g.state = 'sleep'; g.t = 8; g.path = null; tell(w, 'sleep', { g }); }
  }
  function crumble(w, i) {
    w.cell[i] = FLOOR; w.changed = true; w.count.rocks++; const q = w.loot[i]; w.loot[i] = null; tell(w, 'crumble', { i });
    if (!q) return; if (q.kind === 'bats' || q.kind === 'mole') tell(w, q.kind, { i }); else { w.items.push({ ...q, i, t: w.t }); tell(w, 'found', { i, kind: q.kind }); }
  }
  // he's caught: by a blast or by a goblin
  function caught(w, by) {
    const h = w.hero; if (h.state !== 'on' || h.safe > 0 || w.done || w.camp[heroOn(w)]) return;
    h.safe = 2.2; if (by === 'blast') w.missed++;
    if (h.bubble) { h.bubble = false; tell(w, 'popped'); return; }
    w.count.ouches++; h.slow = 0.7; if (by === 'blast') h.sooty = 3.2; h.ouch = 1;
    if (w.L.hearts) { w.hearts--; if (w.hearts <= 0) { h.state = 'faint'; h.t = 0; h.path = []; w.count.rests++; } } tell(w, 'ouch', { by, faint: h.state === 'faint' });
  }
  function struck(w, g) {
    if (['wait', 'poof', 'gone'].includes(g.state) || g.safe > 0) return;
    if (--g.hp > 0) { g.state = 'dizzy'; g.t = 2.2; g.safe = 1; tell(w, 'bonk', { g }); return; }
    poof(w, g); w.count.goblins++; w.idle = 0;
  }
  function poof(w, g, touched) { g.state = 'poof'; g.t = 0; g.back = w.L.back || 0; w.hats.push({ kind: g.kind, px: g.px, py: g.py }); tell(w, 'poof', { g, touched }); dropGem(w, g); }
  function dropGem(w, g) { if (!g.gem) return; const at = whereIs(g); w.items.push({ ...g.gem, i: at, t: w.t }); g.gem = null; }

  function arrive(w) {
    const h = w.hero, i = h.i;
    for (let k = w.items.length - 1; k >= 0; k--) { const q = w.items[k]; if (q.i === i && w.t - q.t > 0.35) { w.items.splice(k, 1); take(w, q); } }
    const c = w.camp[i] > 1 && w.camps[w.camp[i] - 2]; if (c && !c.lit) { c.lit = true; w.home = c.home; const had = w.hearts; w.hearts = Math.min(3, w.hearts + 1); tell(w, 'camp', { c, healed: w.hearts > had }); }
    if (c && c.lit) w.home = c.home;
    if (i === w.map.chest + C || (w.camp[i] === 1 && yOf(i) < 2)) { w.done = true; h.path = []; h.dir = 3; tell(w, 'chest'); return; }
    const t = w.cart; if (t && w.wantCart && !h.path.length && i === t.rails[t.end ? t.rails.length - 1 : 0]) { w.wantCart = false; h.state = 'ride'; t.k = 0; h.safe = 1; tell(w, 'cart'); }
  }
  function take(w, q) {
    const h = w.hero, k = q.kind;
    if (k === 'gem') w.gems.push(q.col); else if (k === 'reach') h.reach = Math.min(MOST_REACH, h.reach + 1); else if (k === 'bombs') h.pots = Math.min(w.L.maxBombs, h.pots + 1); else if (k === 'boots') h.boots = Math.min(2, h.boots + 1);
    else if (k === 'power') h.power = 2; else if (k === 'roll') h.roll = true; else if (k === 'bubble') h.bubble = true; else if (k === 'heart') w.hearts = Math.min(3, w.hearts + 1); else if (k === 'key') w.key = true;
    tell(w, 'take', { q });
  }
  function stepHero(w, dt) {
    const h = w.hero; h.safe = Math.max(0, h.safe - dt); h.sooty = Math.max(0, h.sooty - dt); h.slow = Math.max(0, h.slow - dt); h.t += dt;
    if (h.state === 'faint') {   // a rest, and up again by the last lantern
      if (h.t < 2) return; Object.assign(h, { i: w.home, to: w.home, p: 0, px: xOf(w.home), py: yOf(w.home), state: 'wake', t: 0, sooty: 0, dir: 1, safe: 2.5 }); w.hearts = 3; w.pots = []; w.due = []; foresee(w); w.changed = true;
      for (const g of w.goblins) if (['alert', 'chase'].includes(g.state)) { g.state = 'walk'; g.calm = 4; } tell(w, 'again'); return;
    }
    if (h.state === 'wake') { if (h.t > 0.9) { h.state = 'on'; h.t = 0; } return; }
    if (h.state === 'ride') { ride(w, dt); return; }
    if (h.to === h.i && !h.path.length) for (const q of w.items) if (q.i === h.i && w.t - q.t > 0.35) { arrive(w); break; }
    let left = dt * speed(w) * (h.slow > 0 ? 0.35 : 1);
    while (left > 0) {
      if (h.to === h.i) {
        if (!h.path.length || w.done) break; const j = h.path[0]; if (!walkable(w, j)) { h.path = []; break; }
        if (w.cell[j] === GATE) { w.cell[j] = FLOOR; w.changed = true; foresee(w); tell(w, 'gate', { i: j }); h.slow = 0.5; }
        h.path.shift(); h.to = j; h.p = 0; for (let d = 0; d < 4; d++) if (h.i + STEP[d] === j) h.dir = d;
      }
      const go = Math.min(left, 1 - h.p); h.p += go; left -= go; h.far += go; if (h.p >= 1 - 1e-6) { h.i = h.to; h.p = 0; arrive(w); if (h.state !== 'on') return; }
    }
    h.px = xOf(h.i) + (xOf(h.to) - xOf(h.i)) * h.p; h.py = yOf(h.i) + (yOf(h.to) - yOf(h.i)) * h.p;
  }
  function ride(w, dt) {
    const h = w.hero, t = w.cart, rails = t.end ? t.rails.slice().reverse() : t.rails, was = Math.floor(t.k); t.k = Math.min(rails.length - 1, t.k + dt * (2.5 + Math.min(6, t.k * 3 + h.t * 3))); h.safe = 1;
    for (let k = was + 1; k <= Math.min(rails.length - 1, Math.ceil(t.k)); k++) { const i = rails[k]; if (w.cell[i] === SOFT) { crumble(w, i); foresee(w); } else if (w.cell[i] === PUFF || w.cell[i] === BARREL || w.cell[i] === CRYSTAL) { setOff(w, i, w.t + 0.6); foresee(w); } for (const g of w.goblins) if (whereIs(g) === i) struck(w, g); }
    const a = Math.min(rails.length - 2, Math.floor(t.k)), p = t.k - a; h.px = xOf(rails[a]) + (xOf(rails[a + 1]) - xOf(rails[a])) * p; h.py = yOf(rails[a]) + (yOf(rails[a + 1]) - yOf(rails[a])) * p; for (let d = 0; d < 4; d++) if (rails[a] + STEP[d] === rails[a + 1]) h.dir = d;
    const on = rails[Math.round(t.k)]; if (on !== h.i) { h.i = h.to = on; w.changed = true; arrive(w); }
    if (t.k >= rails.length - 1) { h.state = 'on'; h.i = h.to = rails[rails.length - 1]; h.p = 0; h.path = []; t.end = 1 - t.end; tell(w, 'cartEnd'); }
  }

  /* ---------- at a wall that adds up ----------
     set: the pots put down and not gone off yet, { size, first: the first slab it's for, t }. going: nothing more can be put down just now */
  const sizeOf = list => list.reduce((n, q) => n + q.size, 0), gone = q => q.cells.length - q.left, frontOf = q => gone(q) ? q.cells[gone(q) - 1] : q.stand;
  // the wall he's at, if it still has slabs: on the square by the crate, or where slabs have gone
  const wallHere = w => w.hero.state !== 'on' || w.done ? null : w.walls.find(q => q.left > 0 && (w.hero.to === q.stand || q.cells.indexOf(w.hero.to) >= 0)) || null;
  const WALL_FUSE = 5;   // seconds to put down another before they go off
  function setStack(w, q, size) {
    if (!q || q.going || !q.sizes.includes(size)) return false;
    const before = sizeOf(q.set), pot = { size, first: gone(q) + before, t: w.t }, rest = q.left - before - size; q.set.push(pot); q.going = rest <= 0; q.at = w.t + (rest > 0 ? WALL_FUSE : 1.3 + size * 0.17);
    tell(w, 'stack', { wall: q, pot, rest }); spare(w, q, rest); return true;
  }
  function spare(w, q, rest) { if (needsSpare(rest, q.sizes)) { q.sizes.unshift(1); tell(w, 'spare', { wall: q }); } }
  function stepWalls(w) {
    const here = wallHere(w), h = w.hero; if (here && !here.seen && h.to === h.i && !h.path.length) { here.seen = true; h.dir = here.dir > 0 ? 0 : 2; tell(w, 'wall', { wall: here }); }
    for (const q of w.walls) {
      if (!q.set.length || w.t < q.at) continue; const pot = q.set.shift(), from = gone(q), fits = pot.size <= q.left; q.going = true;
      if (fits) { const cells = q.cells.slice(from, from + pot.size); for (const i of cells) w.cell[i] = FLOOR; q.left -= pot.size; q.used.push(pot); w.changed = true; foresee(w); tell(w, 'slabs', { wall: q, cells, pot }); } else { if (here === q) { h.sooty = 2.4; h.path = []; } tell(w, 'over', { wall: q }); }
      if (q.set.length) { q.at = w.t + 0.6; continue; } q.going = false; q.calm = w.t + (fits ? 0.6 : 1.6);
      if (!q.left) tell(w, 'through', { wall: q }); else { if (fits) tell(w, 'left', { wall: q }); spare(w, q, q.left); }
    }
  }

  /* ---------- goblins ---------- */
  const goblinOpen = (w, g, i) => i >= 0 && w.cell[i] === FLOOR && !w.camp[i] && yOf(i) >= g.top && yOf(i) < g.end && !w.pots.some(q => q.i === i);
  // the next square for a goblin: nearer to something, further from it, or any old way
  function choose(w, g, far, sign) {
    let best = -1, score = sign ? (far[g.i] < 0 ? 99 : far[g.i]) * sign : -1;
    for (let k = 0, d = Math.floor(w.rnd() * 4); k < 4; k++, d = (d + 1) % 4) {
      const j = next(g.i, d, w.N); if (!goblinOpen(w, g, j)) continue;
      if (!sign) { const s = (d === (g.dir + 2) % 4 ? 0 : d === g.dir ? 2 : 1.5) + w.rnd(); if (s > score) { score = s; best = d; } } else if (far[j] >= 0 && far[j] * sign < score) { score = far[j] * sign; best = d; }
    }
    return best;
  }
  function stepGoblin(w, g, dt) {
    const h = w.hero, near = w.heroFar[g.i], K = g.K; g.safe = Math.max(0, g.safe - dt); g.calm = Math.max(0, g.calm - dt);
    if (g.state === 'poof') { g.t += dt; if (g.t > 1.3) g.state = 'gone'; return; }
    if (g.state === 'gone') { if (g.back && (g.back -= dt) <= 0 && g.kind !== 'boss' && g.kind !== 'sack') Object.assign(g, { state: 'wait', i: g.hole, to: g.hole, p: 0, px: xOf(g.hole), py: yOf(g.hole), hp: 1, back: 0 }); return; }
    if (g.state === 'wait') {
      const row = yOf(heroOn(w)); if (row < g.top || row >= g.end || w.camp[heroOn(w)] || g.calm > 0) return;
      const gap = Math.hypot(h.px - g.px, h.py - g.py); if (gap > 2.5 && gap < 6.5) { g.state = 'warn'; g.t = 1.8; tell(w, 'warn', { g }); } return;
    }
    if (g.state === 'warn' || g.state === 'sleep' || g.state === 'dizzy' || g.state === 'rest' || g.state === 'giggle') { g.t -= dt; if (g.t <= 0) { if (g.state === 'warn') tell(w, 'out', { g }); g.state = 'walk'; } if (g.state !== 'rest') return; }
    if (g.state === 'alert') { g.t -= dt; if (g.t <= 0) { g.state = 'chase'; g.t = K.secs; } return; }
    if (g.state === 'snuff') { g.t -= dt; const q = w.pots.find(p => apart(p.i, g.i) <= 1); if (!q) { g.state = 'walk'; return; } if (g.t <= 0) { w.pots.splice(w.pots.indexOf(q), 1); foresee(w); w.changed = true; g.state = 'giggle'; g.t = 1.6; g.calm = 14 + 10 * (g.did = (g.did || 0) + 1); tell(w, 'snuff', { i: q.i, g }); } return; }
    if (K.chase && g.kind !== 'drip' && g.state === 'walk' && !g.calm && near >= 0 && near <= 5 && h.state === 'on' && !w.camp[heroOn(w)] && h.safe <= 0) { g.state = 'alert'; g.t = 0.7; tell(w, 'spot', { g }); return; }
    if (g.state === 'chase') { g.t -= dt; if (g.t <= 0 || h.state !== 'on' || w.camp[heroOn(w)]) { g.state = 'rest'; g.t = 2.4; g.calm = 4; tell(w, 'puffed', { g }); } }
    const after = g.kind === 'drip' && w.potNear && !g.calm && w.potFar[g.i] >= 0 && w.potFar[g.i] <= 7, fleeing = g.kind === 'sack' && near >= 0 && near <= 3;
    let left = dt * w.L.pace * (g.state === 'rest' ? 0 : g.state === 'chase' || after ? K.chase : fleeing ? K.flee : K.walk);
    while (left > 0) {
      if (g.to === g.i) {
        if (after && w.pots.some(p => apart(p.i, g.i) <= 1)) { g.state = 'snuff'; g.t = 0.6; return; }
        let d = g.state === 'chase' ? choose(w, g, w.heroFar, 1) : after ? choose(w, g, w.potFar, 1) : fleeing ? choose(w, g, w.heroFar, -1) : -1; if (d < 0) { if (g.state === 'chase') g.t -= 1; d = choose(w, g, null, 0); }
        if (d < 0) { g.state = 'rest'; g.t = 0.6; return; } g.dir = d; g.to = g.i + STEP[d]; g.p = 0;
      }
      const go = Math.min(left, 1 - g.p); g.p += go; left -= go; g.far += go; if (g.p >= 1 - 1e-6) { g.i = g.to; g.p = 0; if (g.state === 'walk' && !after && !fleeing && w.rnd() < 0.06) { g.state = 'rest'; g.t = 0.8 + w.rnd(); } }
    }
    g.px = xOf(g.i) + (xOf(g.to) - xOf(g.i)) * g.p; g.py = yOf(g.i) + (yOf(g.to) - yOf(g.i)) * g.p;
    if (h.state === 'on' && Math.hypot(g.px - h.px, g.py - h.py) < 0.62) {
      if (g.kind === 'sack') { poof(w, g, true); return; }
      if (h.safe <= 0 && !w.camp[heroOn(w)]) { caught(w, 'goblin'); g.state = 'giggle'; g.t = 1.4; g.calm = 4; }
    }
  }

  function step(w, dt) {
    if (w.done) { w.t += dt; return; }
    w.t += dt; w.wait = Math.max(0, w.wait - dt); w.nap = Math.max(0, w.nap - dt);
    for (const q of w.pots) if (q.roll >= 0) rolling(w, q, dt);
    // on level 1 he steps clear by himself, if it's one of the first and nobody has sent him off in time
    const h = w.hero; for (const q of w.pots) if (q.help && h.state === 'on' && w.when[h.path.length ? h.path[h.path.length - 1] : h.to] < Infinity) { const to = refuge(w); if (to >= 0) { const need = spread(w.N, h.to, i => walkable(w, i))[to] / speed(w) + 0.5; if (q.at - w.t < Math.max(need, 1.6)) { goTo(w, to); tell(w, 'selfrun'); } } }
    stepHero(w, dt); if (w.done) return; blasts(w); stepWalls(w);
    if (w.changed || w.farOf !== h.to) { w.changed = false; w.farOf = h.to; spread(w.N, h.to, i => w.cell[i] === FLOOR, w.heroFar, 14); w.potNear = w.pots.length > 0; if (w.potNear) spread(w.N, w.pots[0].i, i => w.cell[i] === FLOOR, w.potFar, 9); }
    for (const g of w.goblins) stepGoblin(w, g, dt);
    if ((w.looked = (w.looked || 0) + dt) > 1.5) { w.looked = 0; rescue(w); }
  }

  /* ---------- what to do next ----------
     { to } somewhere to walk, { bomb, rock, to } a square to put a pot on and what it's for, { wall, size } a stack pot for the wall he's at
     (0: wait, they're going off); null: nothing (a pot is burning, say). any: a wall he needn't open counts too, if he's at it */
  function nextThing(w, any) {
    const { cell, map } = w, h = w.hero, cost = j => cell[j] === FLOOR ? 1 : breakable(cell[j]) || (cell[j] === GATE && w.key) ? (cell[j] === GATE ? 1 : 6) : cell[j] === SLAB ? 3 : Infinity; if (w.done) return null;
    const here = wallHere(w); if (here && (any || here.main || here.set.length || here.used.length)) return { wall: here, size: here.going ? 0 : goodPot(here.left - sizeOf(here.set), here.sizes), to: h.to, path: [] };
    const towards = (done, last) => way(w.N, [h.to], done, j => last && last(j) ? 1 : cost(j));
    let path = towards(i => i === map.chest + C); if (!path) path = towards(i => cell[i] === FIRE && !w.lit.has(i), j => cell[j] === FIRE && !w.lit.has(j)); if (!path) { const k = w.items.find(q => q.kind === 'key'); path = k && towards(i => i === k.i); }
    if (!path) return null; const all = [h.to, ...path], k = all.findIndex((i, n) => n && cell[i] !== FLOOR && cell[i] !== GATE); if (k < 0) return { to: all[all.length - 1], path };
    if (cell[all[k]] === SLAB) return { to: all[k - 1], path: path.slice(0, k - 1) };
    const rock = all[k], far = spread(w.N, h.to, i => walkable(w, i)), most = stepsIn(w.L.fuse); let best = null;
    for (let d = 0; d < 4; d++) { const j = next(rock, d, w.N); if (j < 0 || far[j] < 0 || w.camp[j] || cell[j] !== FLOOR) continue; const run = escape(cell, w.camp, j, h.reach, h.power, most); if (run >= 0 && (!best || far[j] + run < best.sum)) best = { sum: far[j] + run, bomb: j }; }
    return { rock, bomb: best ? best.bomb : -1, to: best ? best.bomb : all[k - 1], path: path.slice(0, k - 1) };
  }
  // for a program that plays: a wall he needn't open, or what was behind it. The square to go to, or -1
  function sideTrip(w) { const far = spread(w.N, w.hero.to, i => walkable(w, i)); for (const q of w.walls) if (!q.main) { if (q.left && far[q.stand] >= 0) return frontOf(q); const i = q.prize.find(i => far[i] >= 0 && w.items.some(k => k.i === i)); if (i !== undefined) return i; } return -1; }
  // a rock in the way with nowhere safe to put a pot: it falls apart by itself. It shouldn't come to this (caves are checked), but it might
  function rescue(w) { if (w.pots.length || w.due.length) return; const q = nextThing(w); if (q && q.bomb === -1 && breakable(w.cell[q.rock])) { w.rescued = (w.rescued || 0) + 1; if (w.cell[q.rock] === SOFT) crumble(w, q.rock); else w.cell[q.rock] = FLOOR; foresee(w); w.changed = true; tell(w, 'boom', { i: q.rock, kind: 'crack', cells: [q.rock], broke: 1, chain: 1, reach: 0 }); } }

  /* ---------- colours and small drawing helpers (everything is measured in squares) ---------- */
  const TAU = Math.PI * 2, { sin, cos, PI, abs, min, max, floor, round } = Math, INK = '#2b1a22';
  // top: the mountain from above, face: its side where it drops to the floor. rock: loose rocks, lighter and cracked in every part of the cave
  const LOOKS = {
    mouth: { top: '#7d8c56', top2: '#6a7a47', rim: '#a5b574', face: '#6b523c', floor: '#dfc394', floor2: '#cdac78', ink: '#3b2f22', rock: '#c9b299' },
    mine: { top: '#7b5444', top2: '#694535', rim: '#a17a60', face: '#4b3027', floor: '#c59d70', floor2: '#b3895b', ink: '#2d1b15', rock: '#cdb9a2' },
    glow: { top: '#4a4583', top2: '#3d3872', rim: '#7771b9', face: '#2b2757', floor: '#8780bf', floor2: '#7770b1', ink: '#1b183e', rock: '#c0b4cf' },
    crystal: { top: '#2a6a81', top2: '#22596e', rim: '#55a0b1', face: '#153d4f', floor: '#84bfc3', floor2: '#70aeb4', ink: '#0d2a37', rock: '#c3c9c6' },
    vault: { top: '#6c3e5b', top2: '#5a324b', rim: '#a06a8a', face: '#3b1e33', floor: '#e3bc6e', floor2: '#d2a855', ink: '#26111e', rock: '#d3bdb0' },
  };
  const GEM = [['#ef4b5f', '#a81f3c', '#ffb3b5'], ['#3fb4f0', '#1c6fb4', '#c3ecff'], ['#55c86a', '#23854a', '#c9f6c4'], ['#ffc53a', '#c9820f', '#fff0b0'], ['#b06be6', '#6b35a6', '#ead0ff'], ['#ff8f3d', '#c2541a', '#ffd9b0']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const hash = (x, y, n = 0) => { let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(n + 11, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const canvas = (w, h) => { const q = document.createElement('canvas'); q.width = max(1, Math.ceil(w)); q.height = max(1, Math.ceil(h)); return q; };
  function oval(c, x, y, rx, ry, fill, line = 0, turn = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); } }
  function line(c, col, w, ...p) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
  function shape(c, pts, fill, w = 0, col = INK) { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } }
  // a closed curve that rounds off every corner
  function curvy(c, pts) { const n = pts.length; c.beginPath(); for (let i = 0; i < n; i += 2) { const x = pts[i], y = pts[i + 1], X = pts[(i + 2) % n], Y = pts[(i + 3) % n]; if (!i) c.moveTo((pts[n - 2] + x) / 2, (pts[n - 1] + y) / 2); c.quadraticCurveTo(x, y, (x + X) / 2, (y + Y) / 2); } c.closePath(); }
  function blob(c, pts, fill, w = 0, col = INK) { curvy(c, pts); if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } }
  function box(c, x, y, w, h, r, fill, l = 0) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (l) { c.strokeStyle = INK; c.lineWidth = l; c.stroke(); } }
  const star = (c, x, y, r, fill, points = 4, inner = 0.32) => { const p = []; for (let k = 0; k < points * 2; k++) { const a = k * PI / points - PI / 2, q = k % 2 ? r * inner : r; p.push(x + cos(a) * q, y + sin(a) * q); } shape(c, p, fill); };

  /* ---------- who and what: drawn standing on 0, 0, one square is 1 ---------- */
  // Nugget, a dwarf boy: a dented steel helmet with a lamp on it, a big round nose, a stubby beard and boots a size too large
  // o: view 0 facing us, 1 from the back, 2 the side (looking right); ph 0 to 1 through a step; run 0 or 1; face; boots
  const HAIR = '#a3582a', HAIR2 = '#d08a4a', STEEL = '#7f9db5', STEEL2 = '#55728b', BRASS = '#f0b93a';
  function drawHero(c, o) {
    const { view, face } = o, sw = sin(o.ph * TAU) * o.run, lift = abs(cos(o.ph * TAU)) * 0.03 * o.run, SKIN = '#f6c49a', PINK = '#ee9277', RED = '#d8483f', RED2 = '#a92f33', BOOT = o.boots ? '#3f7fe0' : '#7a4a2c', CUFF = o.boots ? '#ffe27a' : '#a8703f', sooty = face === 'sooty', happy = face === 'happy', side = view === 2, back = view === 1;
    c.lineCap = c.lineJoin = 'round'; oval(c, 0, -0.01, 0.27, 0.075, 'rgba(25,12,20,.28)');
    const boot = (x, k) => { const up = max(0, k) * 0.08, toe = side ? 0.035 : 0; oval(c, x + toe, -0.055 - up, side ? 0.118 : 0.1, 0.068, BOOT, 0.026); box(c, x - 0.075, -0.17 - up, 0.15, 0.075, 0.03, CUFF, 0.024); if (o.boots) star(c, x + toe, -0.05 - up, 0.042, '#fff3b0'); };
    const arm = (x, y, X, Y) => { line(c, INK, 0.135, x, y, X, Y); line(c, RED, 0.088, x, y, X, Y); oval(c, X, Y, 0.056, 0.053, SKIN, 0.022); };
    const belt = (x, w) => { line(c, INK, 0.085, x - w, -0.19, x, -0.165, x + w, -0.19); line(c, '#5b3722', 0.05, x - w, -0.19, x, -0.165, x + w, -0.19); };
    // the beard: from ear to ear, cut off short, with the ends sticking out every way
    const beard = pts => { blob(c, pts, HAIR, 0.026); };
    // the helmet: a steel bowl with a brass ridge and a lamp. After a blast his hair stands up and lifts it
    const helmet = () => {
      c.save(); c.translate(0, -0.055); if (sooty) { for (let k = -3; k < 4; k++) line(c, k % 2 ? HAIR : '#3a2a30', 0.045, k * 0.05, -0.66, k * 0.07, -0.86 + abs(k) * 0.015); c.translate(0.02, -0.13); c.rotate(0.13); }
      const x = side ? 0.01 : 0; c.beginPath(); c.moveTo(x - 0.225, -0.665); c.bezierCurveTo(x - 0.24, -0.97, x + 0.24, -0.97, x + 0.225, -0.665); c.closePath(); c.fillStyle = sooty ? STEEL2 : STEEL; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.028; c.stroke(); oval(c, x - 0.11, -0.79, 0.032, 0.062, 'rgba(255,255,255,.55)', 0, 0.45);
      if (side) line(c, BRASS, 0.04, x - 0.17, -0.8, x - 0.02, -0.915, x + 0.15, -0.82); else line(c, BRASS, 0.05, x, -0.88, x, -0.69); if (!back) line(c, STEEL2, 0.02, x + (side ? -0.1 : 0.1), -0.77, x + (side ? -0.06 : 0.14), -0.75);
      box(c, x - 0.265, -0.705, 0.53, 0.065, 0.03, STEEL2, 0.026); for (const q of side ? [-0.18, 0] : [-0.19, 0.19]) oval(c, x + q, -0.672, 0.014, 0.014, BRASS);
      if (back) { c.restore(); return; } if (side) { box(c, 0.14, -0.84, 0.1, 0.135, 0.03, BRASS, 0.026); oval(c, 0.245, -0.772, 0.032, 0.072, sooty ? '#6a5a50' : '#fff6bf', 0.024); } else { oval(c, 0, -0.765, 0.088, 0.085, BRASS, 0.028); oval(c, 0, -0.765, 0.056, 0.054, sooty ? '#6a5a50' : '#fff6bf', 0.016); oval(c, -0.018, -0.783, 0.017, 0.014, '#fff'); } c.restore();
    };
    if (side) {
      boot(-0.02 + sw * 0.13, -sw); c.save(); c.translate(0, -lift); arm(0.02, -0.36, -0.02 - sw * 0.13, -0.22); oval(c, 0, -0.28, 0.175, 0.18, RED, 0.028); belt(0, 0.155); c.restore();
      boot(0.02 - sw * 0.13, sw); c.save(); c.translate(0, -lift);
      oval(c, 0.01, -0.59, 0.212, 0.2, SKIN, 0.028); blob(c, [-0.2, -0.7, -0.03, -0.69, -0.05, -0.56, -0.1, -0.49, -0.21, -0.49, -0.17, -0.53, -0.24, -0.58], HAIR, 0.024);
      beard([-0.07, -0.53, 0.02, -0.43, 0.12, -0.43, 0.21, -0.47, 0.265, -0.41, 0.2, -0.41, 0.2, -0.335, 0.13, -0.38, 0.07, -0.325, 0.02, -0.39, -0.06, -0.37, -0.05, -0.44]); for (const k of [0, 1, 2]) line(c, HAIR2, 0.018, 0.03 + k * 0.055, -0.41, 0.04 + k * 0.055, -0.38);
      oval(c, -0.03, -0.56, 0.042, 0.052, '#eeb083', 0.02); eye(c, 0.115, -0.625, face, 1.15); mouth(c, 0.14, -0.455, face, 0.8); oval(c, 0.06, -0.52, 0.035, 0.024, 'rgba(240,110,110,.45)'); oval(c, 0.232, -0.553, 0.066, 0.057, PINK, 0.025); oval(c, 0.22, -0.573, 0.02, 0.014, '#ffd0c0');
      helmet(); arm(-0.02, -0.34, 0.05 + sw * 0.13, -0.22); c.restore(); if (sooty) soot(c, 0.03); return;
    }
    boot(-0.1, sw); boot(0.1, -sw); c.save(); c.translate(0, -lift);
    for (const q of [-1, 1]) arm(q * 0.14, -0.35, q * (happy ? 0.33 : 0.25), happy ? -0.55 : -0.21 + q * sw * 0.05);
    oval(c, 0, -0.28, 0.195, 0.18, RED, 0.028); belt(0, 0.17); if (back) line(c, RED2, 0.022, 0, -0.38, 0, -0.24); else box(c, -0.05, -0.215, 0.1, 0.085, 0.02, BRASS, 0.024);
    oval(c, 0, -0.59, 0.222, 0.2, back ? HAIR : SKIN, 0.028);
    if (back) { blob(c, [-0.21, -0.66, 0.21, -0.66, 0.245, -0.52, 0.18, -0.49, 0.13, -0.42, 0.06, -0.46, 0, -0.4, -0.06, -0.46, -0.13, -0.42, -0.18, -0.49, -0.245, -0.52], HAIR, 0.026); for (const q of [-0.11, 0, 0.11]) line(c, HAIR2, 0.02, q, -0.6, q * 1.1, -0.5); } else {
      for (const q of [-1, 1]) { blob(c, [q * 0.15, -0.68, q * 0.23, -0.67, q * 0.275, -0.58, q * 0.21, -0.52, q * 0.17, -0.56], HAIR, 0.022); oval(c, q * 0.215, -0.555, 0.04, 0.048, '#eeb083', 0.02); }
      beard([-0.215, -0.53, -0.14, -0.44, 0, -0.425, 0.14, -0.44, 0.215, -0.53, 0.24, -0.42, 0.17, -0.425, 0.15, -0.345, 0.09, -0.385, 0.045, -0.325, 0, -0.375, -0.045, -0.325, -0.09, -0.385, -0.15, -0.345, -0.17, -0.425, -0.24, -0.42]); for (const q of [-1, 1]) for (const k of [0.07, 0.135]) line(c, HAIR2, 0.018, q * k, -0.41, q * k * 1.08, -0.38);
      for (const q of [-1, 1]) { eye(c, q * 0.092, -0.625, face, 1.15); oval(c, q * 0.155, -0.535, 0.036, 0.024, 'rgba(240,110,110,.45)'); } mouth(c, 0, -0.455, face, 1.05); oval(c, 0, -0.553, 0.07, 0.058, PINK, 0.025); oval(c, -0.02, -0.573, 0.02, 0.014, '#ffd0c0');
    }
    helmet(); c.restore(); if (sooty && !back) soot(c, 0);
  }
  function eye(c, x, y, face, big = 1) {
    if (face === 'happy' || face === 'blink') { c.strokeStyle = INK; c.lineWidth = 0.026; c.beginPath(); if (face === 'happy') c.arc(x, y + 0.02, 0.035, PI + 0.3, -0.3); else { c.moveTo(x - 0.035, y); c.lineTo(x + 0.035, y); } c.stroke(); return; }
    if (face === 'dizzy') { line(c, INK, 0.024, x - 0.03, y - 0.03, x + 0.03, y + 0.03); line(c, INK, 0.024, x + 0.03, y - 0.03, x - 0.03, y + 0.03); return; }
    const wide = face === 'sooty' || face === 'scared' ? 1.35 : big; oval(c, x, y, 0.045 * wide, 0.055 * wide, '#fff', 0.016); oval(c, x + 0.006, y + 0.005, 0.026 * big, 0.034 * big, '#3a2413'); oval(c, x - 0.004, y - 0.008, 0.009, 0.01, '#fff');
  }
  function mouth(c, x, y, face, k) { if (face === 'sooty' || face === 'scared') oval(c, x, y + 0.005, 0.032, 0.036, '#7a2335', 0.016); else if (face === 'happy') { c.beginPath(); c.arc(x, y - 0.02, 0.065 * k, 0.05, PI - 0.05); c.closePath(); c.fillStyle = '#7a2335'; c.fill(); } else { c.strokeStyle = '#8a3b2c'; c.lineWidth = 0.02; c.beginPath(); c.arc(x, y - 0.04, 0.05 * k, 0.5, PI - 0.5); c.stroke(); } }
  // after a blast: black smudges all over, and two round eyes
  function soot(c, x) { c.save(); c.globalAlpha = 0.62; for (const [a, b, r] of [[-0.12, -0.5, 0.07], [0.13, -0.53, 0.065], [-0.13, -0.62, 0.05], [0.05, -0.4, 0.06], [0.1, -0.27, 0.07], [-0.08, -0.22, 0.06]]) oval(c, x + a, b, r, r * 0.8, '#2a2328'); c.restore(); for (const q of x ? [0.95] : [-1, 1]) { oval(c, x + q * 0.09, -0.625, 0.066, 0.072, '#fff', 0.016); oval(c, x + q * 0.09, -0.62, 0.022, 0.026, '#3a2413'); } }

  const GOBLIN = {   // w, h: half the size of the body, which is all head
    grub: { w: 0.27, h: 0.235, skin: '#9db94e', dark: '#66802c', belly: '#c9d98a' }, snap: { w: 0.22, h: 0.265, skin: '#e07b45', dark: '#9e4620', belly: '#f6b184' }, sack: { w: 0.21, h: 0.235, skin: '#8398dc', dark: '#4c5da6', belly: '#b9c7f3' },
    drip: { w: 0.215, h: 0.285, skin: '#a3b3a6', dark: '#637468', belly: '#cfdace' }, boss: { w: 0.4, h: 0.38, skin: '#86a163', dark: '#4e6a37', belly: '#b9cc94' },
  };
  function drawHat(c, kind, y, w) {   // sitting at height y on a head w wide
    if (kind === 'grub') { blob(c, [-w * 0.95, y + 0.05, -w * 0.7, y - 0.17, 0.05, y - 0.27, w * 0.8, y - 0.15, w * 0.95, y + 0.05], '#7c4fae', 0.026); line(c, '#f3c9ff', 0.06, -w * 0.82, y + 0.02, 0, y - 0.05, w * 0.82, y + 0.02); oval(c, 0.07, y - 0.24, 0.06, 0.055, '#f3c9ff', 0.022); }
    if (kind === 'snap') { for (const q of [-1, 1]) blob(c, [q * w * 0.5, y - 0.03, q * (w + 0.08), y - 0.07, q * (w + 0.1), y - 0.25, q * (w * 0.8), y - 0.14], '#f6e8c8', 0.024); blob(c, [-w * 0.85, y + 0.06, -w * 0.7, y - 0.13, 0, y - 0.19, w * 0.7, y - 0.13, w * 0.85, y + 0.06], '#6d3b2a', 0.026); line(c, '#c9884e', 0.03, 0, y - 0.14, 0, y + 0.01); }
    if (kind === 'sack') { blob(c, [-w * 0.98, y + 0.08, -w * 0.8, y - 0.1, 0, y - 0.15, w * 0.8, y - 0.1, w * 0.98, y + 0.08, 0, y + 0.03], '#2f3a5f', 0.026); for (const x of [-0.1, 0.02, 0.13]) oval(c, x, y - 0.04, 0.02, 0.02, '#fff'); blob(c, [w * 0.8, y, w + 0.17, y - 0.08, w + 0.14, y + 0.07], '#2f3a5f', 0.022); }
    if (kind === 'drip') { oval(c, 0, y + 0.02, w * 1.35, 0.065, '#f4d03c', 0.026); blob(c, [-w * 0.75, y + 0.01, -w * 0.6, y - 0.17, 0, y - 0.22, w * 0.6, y - 0.17, w * 0.75, y + 0.01], '#f4d03c', 0.026); line(c, '#c79a17', 0.035, -w * 0.68, y - 0.03, 0, y + 0.02, w * 0.68, y - 0.03); }
    if (kind === 'boss') { box(c, -w * 0.72, y - 0.27, w * 1.44, 0.3, 0.06, '#8d99a8', 0.03); oval(c, 0, y - 0.27, w * 0.72, 0.06, '#c5ced8', 0.026); oval(c, 0, y + 0.02, w * 0.8, 0.05, '#727e8d', 0.026); line(c, INK, 0.07, w * 0.72, y - 0.14, w * 1.25, y - 0.2); line(c, '#b57c46', 0.04, w * 0.72, y - 0.14, w * 1.25, y - 0.2); line(c, '#e5ebf1', 0.035, -w * 0.5, y - 0.19, -w * 0.5, y - 0.06); }
  }
  // o: back, ph, run, face: 'mean', 'scared', 'sleep', 'sooty', 'grin'; hat: false once it's lost; gem: what it's carrying
  function drawGoblin(c, kind, o) {
    const G = GOBLIN[kind], black = o.face === 'sooty', skin = black ? '#4b4147' : G.skin, dark = black ? '#2b2429' : G.dark, sw = sin(o.ph * TAU) * o.run, y = -0.11 - G.h - abs(cos(o.ph * TAU)) * 0.035 * o.run, { w, h } = G, big = kind === 'boss' ? 1.5 : 1;
    c.lineCap = c.lineJoin = 'round'; oval(c, 0, -0.01, w * 1.05, 0.08, 'rgba(25,12,20,.28)');
    for (const q of [-1, 1]) { const u = max(0, q * sw) * 0.08; line(c, INK, 0.1 * big, q * w * 0.45, y + h * 0.8, q * w * 0.5, -0.06 - u); line(c, dark, 0.06 * big, q * w * 0.45, y + h * 0.8, q * w * 0.5, -0.06 - u); oval(c, q * w * 0.55, -0.04 - u, 0.085 * big, 0.045 * big, dark, 0.022); }
    if (kind === 'sack' && !black) { oval(c, -w * 1.1, y + 0.02, 0.15, 0.17, '#b58a5a', 0.026); line(c, '#8a6238', 0.03, -w * 1.3, y - 0.1, -w * 0.9, y - 0.08); if (o.gem) { c.save(); c.translate(-w * 1.15, y - 0.13); drawGem(c, 0, 0.2); c.restore(); } }
    // ears: droopy, pointed up, or out to the sides
    const tip = kind === 'snap' ? [0.2, -0.2] : kind === 'grub' ? [0.2, 0.13] : kind === 'drip' ? [0.13, 0.17] : [0.21, -0.05], ear = o.face === 'scared' ? 0.08 : 0; for (const q of [-1, 1]) { blob(c, [q * w * 0.8, y - 0.1, q * (w + tip[0] * 0.5 * big), y - 0.1 + tip[1] * 0.3, q * (w + tip[0] * big), y + tip[1] + ear, q * (w + tip[0] * 0.3 * big), y + 0.08], skin, 0.026); oval(c, q * (w + tip[0] * 0.42), y + tip[1] * 0.45, 0.035, 0.025, dark); }
    for (const q of [-1, 1]) { const grab = o.face === 'mean' && o.run ? -0.06 : 0.1; line(c, INK, 0.09 * big, q * w * 0.85, y + 0.08, q * (w + 0.09), y + grab + sw * q * 0.03); line(c, skin, 0.055 * big, q * w * 0.85, y + 0.08, q * (w + 0.09), y + grab + sw * q * 0.03); }
    blob(c, [-w * 0.75, y - h * 1.02, w * 0.75, y - h * 1.02, w * 1.25, y + h * 0.1, w * 0.95, y + h * 1.12, -w * 0.95, y + h * 1.12, -w * 1.25, y + h * 0.1], skin, 0.03); if (!black) oval(c, 0, y + h * 0.58, w * 0.6, h * 0.36, o.back ? skin : G.belly);
    if (kind === 'grub' && !black) for (const [a, b] of [[-0.19, 0.1], [0.2, 0.02], [0.14, 0.15]]) oval(c, a, y + b, 0.022, 0.018, dark);
    if (!o.back) {
      const e = w * 0.42, ey = y - h * 0.18, r = 0.066 * (big > 1 ? 1.35 : 1);
      for (const q of [-1, 1]) {
        if (o.face === 'sleep') { line(c, INK, 0.026, q * e - 0.05, ey, q * e, ey + 0.035, q * e + 0.05, ey); continue; }
        oval(c, q * e, ey, r, r * (o.face === 'scared' || black ? 1.2 : 0.95), black || o.face === 'scared' ? '#fff' : '#ffe96b', 0.02); oval(c, q * e + 0.008, ey + 0.008, r * 0.36, r * 0.5, '#2b1020');
        if (o.face === 'mean' || o.face === 'grin') line(c, INK, 0.045, q * (e - r * 1.05), ey - r * 0.45, q * (e + r * 1.1), ey - r * 1.35);   // one fierce eyebrow each
      }
      oval(c, 0, y + h * 0.1, 0.042 * big, 0.036 * big, dark);
      const my = y + h * 0.5; if (o.face === 'scared' || black) oval(c, 0, my, 0.06 * big, 0.055 * big, '#4a1626', 0.018); else if (o.face === 'sleep') oval(c, 0, my, 0.03, 0.03, '#4a1626'); else {
        const m = w * 0.62; c.beginPath(); c.moveTo(-m, my - 0.04); c.quadraticCurveTo(0, my + 0.03, m, my - 0.06); c.quadraticCurveTo(m * 0.6, my + 0.12 * big, 0, my + 0.1 * big); c.quadraticCurveTo(-m * 0.7, my + 0.1 * big, -m, my - 0.04); c.fillStyle = '#4a1626'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.02; c.stroke();
        for (const x of [-0.55, -0.1, 0.42]) shape(c, [x * m - 0.03, my - 0.012, x * m + 0.035, my - 0.012, x * m, my + 0.05 * big], '#fffbe6'); if (kind === 'grub') shape(c, [m * 0.5, my + 0.07, m * 0.5 + 0.05, my + 0.07, m * 0.5 + 0.03, my - 0.05], '#fffbe6', 0.014);
      }
    }
    if (kind === 'drip' && !black) { box(c, w + 0.03, y + 0.1, 0.17, 0.17, 0.03, '#7fa8c9', 0.024); oval(c, w + 0.115, y + 0.1, 0.085, 0.03, '#4fc0f0', 0.02); }
    if (o.hat !== false) drawHat(c, kind, y - h * 0.78, w);
  }
  /* A fizzpot: a clay jar with a cork, a painted zigzag, and a face that gets more worried. heat 0 to 1 as the fuse burns down */
  function drawPot(c, heat = 0, o = {}) {
    c.lineCap = c.lineJoin = 'round'; const sat = mix(o.strong ? '#8f6fd6' : '#dd7a45', '#ff5a3c', heat * 0.6), dark = o.strong ? '#5a3f9c' : '#a64c22';
    if (!o.bare) oval(c, 0, -0.01, 0.27, 0.08, 'rgba(25,12,20,.3)');
    line(c, INK, 0.06, 0.02, -0.63, 0.06, -0.78, 0.17, -0.8 + heat * 0.08); line(c, '#f3e6c4', 0.03, 0.02, -0.63, 0.06, -0.78, 0.17, -0.8 + heat * 0.08);
    blob(c, [-0.13, -0.53, 0.13, -0.53, 0.34, -0.4, 0.31, -0.06, 0.16, 0.005, -0.16, 0.005, -0.31, -0.06, -0.34, -0.4], sat, 0.034); for (const q of [-1, 1]) { c.strokeStyle = INK; c.lineWidth = 0.075; c.beginPath(); c.arc(q * 0.25, -0.4, 0.075, q > 0 ? -1.9 : PI - 1.3, q > 0 ? 1.3 : PI + 1.9); c.stroke(); c.strokeStyle = dark; c.lineWidth = 0.035; c.stroke(); }
    box(c, -0.15, -0.58, 0.3, 0.085, 0.035, dark, 0.028); box(c, -0.085, -0.66, 0.17, 0.1, 0.03, '#d9b27c', 0.026);
    c.save(); curvy(c, [-0.13, -0.53, 0.13, -0.53, 0.34, -0.4, 0.31, -0.06, 0.16, 0.005, -0.16, 0.005, -0.31, -0.06, -0.34, -0.4]); c.clip(); line(c, '#fff0cf', 0.035, -0.32, -0.1, -0.24, -0.05, -0.16, -0.1, -0.08, -0.05, 0, -0.1, 0.08, -0.05, 0.16, -0.1, 0.24, -0.05, 0.32, -0.1); if (o.strong) { line(c, '#ffd34d', 0.05, -0.35, -0.44, 0.35, -0.44); } c.restore(); oval(c, -0.18, -0.35, 0.035, 0.075, 'rgba(255,245,225,.55)', 0, 0.5);
    for (const q of [-1, 1]) { const r = 0.052 + heat * 0.02; oval(c, q * 0.095, -0.28, r, r * 1.15, '#fff', 0.018); oval(c, q * 0.095 + (o.sleep ? 0 : 0.012), -0.285 - heat * 0.015, 0.022, 0.03, INK); if (o.sleep) { oval(c, q * 0.095, -0.28, r + 0.01, r * 1.25, sat); line(c, INK, 0.022, q * 0.095 - 0.04, -0.27, q * 0.095, -0.24, q * 0.095 + 0.04, -0.27); } }
    if (heat > 0.5) oval(c, 0, -0.18, 0.03, 0.032, '#5a1626'); else line(c, INK, 0.022, -0.04, -0.19, 0, -0.165, 0.04, -0.19);
  }
  /* A stack pot: as many rings high as the slabs it clears, a dot on each, and a lid with eyes that looks out from under it */
  const STACK = { 1: '#ffc53a', 2: '#3f9be8', 3: '#ee6bb0', 4: '#55bd60', 5: '#a078e8' }, RING = 0.17;
  function drawStack(c, size, worried) {
    const col = STACK[size], dark = mix(col, INK, 0.35), top = -size * RING - 0.03; c.lineCap = c.lineJoin = 'round'; oval(c, 0, -0.01, 0.32, 0.075, 'rgba(25,12,20,.3)');
    line(c, INK, 0.06, 0.03, top - 0.2, 0.08, top - 0.31, 0.18, top - 0.3); line(c, '#f3e6c4', 0.03, 0.03, top - 0.2, 0.08, top - 0.31, 0.18, top - 0.3);
    c.beginPath(); c.moveTo(-0.23, top + 0.03); c.bezierCurveTo(-0.24, top - 0.28, 0.24, top - 0.28, 0.23, top + 0.03); c.closePath(); c.fillStyle = dark; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.03; c.stroke();
    for (const q of [-1, 1]) { oval(c, q * 0.08, top - 0.075, worried ? 0.062 : 0.052, worried ? 0.068 : 0.056, '#fff', 0.016); oval(c, q * 0.08 + 0.008, top - 0.07, 0.022, 0.028, INK); }
    for (let k = 0; k < size; k++) { const y = -(k + 1) * RING - 0.02; box(c, -0.29, y, 0.58, RING, 0.065, col, 0.03); line(c, mix(col, '#ffffff', 0.5), 0.022, -0.22, y + 0.045, -0.13, y + 0.045); oval(c, 0, y + RING / 2, 0.055, 0.05, '#fff', 0.016); }
  }
  function numeral(c, n, x, y, size, col = '#fff') { c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.font = '800 100px ui-rounded, "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 22; c.strokeText(n, 0, 6); c.fillStyle = col; c.fillText(n, 0, 6); c.restore(); }
  // one slab of a wall: squared stone with a round hole in it, which fills with the colour of the pot that's going to clear it. size 0: none yet
  function drawSlab(c, size) {
    const col = size ? STACK[size] : '', face = size ? mix('#97a3b8', col, 0.5) : '#97a3b8', top = size ? mix('#cfd7e3', col, 0.4) : '#cfd7e3'; c.lineCap = c.lineJoin = 'round'; oval(c, 0.02, 0.43, 0.46, 0.1, 'rgba(20,10,18,.35)');
    box(c, -0.41, -0.62, 0.82, 1.06, 0.09, face, 0.045); box(c, -0.41, -0.62, 0.82, 0.25, [0.09, 0.09, 0.03, 0.03], top, 0.035); line(c, 'rgba(255,255,255,.5)', 0.03, -0.33, -0.3, -0.33, 0.3); line(c, mix(face, INK, 0.45), 0.028, 0.34, 0.1, 0.24, 0.19, 0.27, 0.3); line(c, mix(face, INK, 0.45), 0.028, -0.27, -0.56, -0.18, -0.48, -0.2, -0.42);
    oval(c, 0, 0.03, 0.19, 0.19, mix(face, INK, 0.4), 0.03); if (size) { oval(c, 0, 0.03, 0.15, 0.15, col, 0.024); oval(c, 0, 0.03, 0.065, 0.065, '#fff'); }
  }
  // the crate the stack pots come out of
  function drawCrate(c, sizes) { c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.38, 0.46, 0.12, 'rgba(20,10,18,.33)'); sizes.slice(-3).forEach((n, k, all) => { c.save(); c.translate((k - (all.length - 1) / 2) * 0.27, (n * RING + 0.25) * 0.55 - 0.32); c.scale(0.55, 0.55); drawStack(c, n); c.restore(); }); box(c, -0.44, -0.13, 0.88, 0.54, 0.05, '#c98a4b', 0.042); line(c, '#8f5a2b', 0.03, -0.4, 0.13, 0.4, 0.13); for (const q of [-0.35, 0.35]) line(c, '#9c6432', 0.08, q, -0.08, q, 0.36); star(c, 0, 0.14, 0.15, '#ffe27a', 5, 0.48); }
  function drawHand(c) { c.lineCap = c.lineJoin = 'round'; for (const [col, w] of [[INK, 0.2], ['#ffe0c2', 0.13]]) { line(c, col, w, 0, 0.1, 0, 0.5); for (const [x, y] of [[0.13, 0.42], [0.25, 0.47]]) line(c, col, w, x, y, x, 0.62); line(c, col, w, -0.16, 0.5, -0.05, 0.68); } blob(c, [-0.07, 0.45, 0.31, 0.45, 0.32, 0.75, 0.2, 0.92, 0.02, 0.92, -0.08, 0.72], '#ffe0c2'); }
  // each colour has its own cut
  function drawGem(c, col, size) {
    const [a, d, l] = GEM[col], r = size / 2, cut = [[-0.55, -1, 0.55, -1, 1, -0.3, 0, 1, -1, -0.3], [0, -1, 0.75, 0, 0, 1, -0.75, 0], [-0.6, -1, 0.6, -1, 1, -0.55, 1, 0.55, 0.6, 1, -0.6, 1, -1, 0.55, -1, -0.55], [0, -1, 0.87, -0.5, 0.87, 0.5, 0, 1, -0.87, 0.5, -0.87, -0.5], [-0.95, -0.7, 0.95, -0.7, 0, 1], [-0.45, -0.95, 0.45, -0.95, 0.95, 0, 0.45, 0.95, -0.45, 0.95, -0.95, 0]][col];
    const p = cut.map(v => v * r); c.lineJoin = 'round'; shape(c, p, d, size * 0.13); shape(c, p, a); shape(c, p.map((v, i) => v * 0.52 - (i % 2 ? r * 0.08 : 0)), l); shape(c, [p[0] * 0.9, p[1] * 0.85, p[2] * 0.9, p[3] * 0.85, p[2] * 0.52, p[3] * 0.52 - r * 0.08, p[0] * 0.52, p[1] * 0.52 - r * 0.08], 'rgba(255,255,255,.55)');
  }
  // what makes him stronger: a picture on a gold coin with a scalloped edge
  function drawGift(c, kind, r = 0.36) {
    if (kind === 'heart') { heart(c, 0, 0, r * 0.95, true); return; }
    if (kind === 'key') { c.save(); c.rotate(-0.7); for (const [col, w] of [[INK, 0.15], ['#ffcf3f', 0.09]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(-0.17, 0, 0.11, 0, TAU); c.moveTo(-0.06, 0); c.lineTo(0.28, 0); c.moveTo(0.17, 0); c.lineTo(0.17, 0.12); c.moveTo(0.28, 0); c.lineTo(0.28, 0.13); c.stroke(); } c.restore(); return; }
    const p = []; for (let k = 0; k < 24; k++) { const a = k * TAU / 24, q = k % 2 ? r : r * 1.13; p.push(cos(a) * q, sin(a) * q); } blob(c, p, '#ffcf3f', 0.03); oval(c, 0, 0, r * 0.84, r * 0.84, kind === 'bubble' ? '#31587f' : '#fff3cf'); c.save(); c.scale(r / 0.36, r / 0.36);
    if (kind === 'reach') { for (let d = 0; d < 4; d++) { c.save(); c.rotate(d * PI / 2); shape(c, [-0.045, -0.05, -0.045, -0.16, -0.11, -0.16, 0, -0.285, 0.11, -0.16, 0.045, -0.16, 0.045, -0.05], '#ff6a2e', 0.022); c.restore(); } star(c, 0, 0, 0.15, '#ffe14a', 6, 0.55); }
    if (kind === 'bombs') { for (const x of [0.11, -0.1]) { c.save(); c.translate(x, 0.2 - (x > 0 ? 0.05 : 0)); c.scale(0.52, 0.52); drawPot(c, 0, { bare: true }); c.restore(); } }
    if (kind === 'power') { c.save(); c.translate(0, 0.21); c.scale(0.62, 0.62); drawPot(c, 0, { bare: true, strong: true }); c.restore(); }
    if (kind === 'boots') { blob(c, [-0.13, -0.22, 0.03, -0.22, 0.04, -0.02, 0.2, 0.04, 0.22, 0.17, -0.14, 0.17], '#3f7fe0', 0.028); line(c, '#fff', 0.03, -0.1, -0.15, 0.02, -0.15); line(c, INK, 0.04, -0.14, 0.17, 0.21, 0.17); for (const y of [-0.07, 0.03, 0.12]) line(c, '#ff9a2e', 0.03, -0.27, y, -0.19, y); }
    if (kind === 'roll') { c.save(); c.translate(0.05, 0.17); c.rotate(0.35); c.scale(0.55, 0.55); drawPot(c, 0, { bare: true }); c.restore(); for (const [y, l] of [[-0.1, 0.1], [0.02, 0.14], [0.13, 0.1]]) line(c, '#3c8ed0', 0.035, -0.28, y, -0.28 + l, y); }
    if (kind === 'bubble') { oval(c, 0, 0, 0.22, 0.22, 'rgba(150,225,255,.55)'); c.strokeStyle = '#d8f6ff'; c.lineWidth = 0.035; c.beginPath(); c.arc(0, 0, 0.22, 0, TAU); c.stroke(); oval(c, -0.08, -0.09, 0.05, 0.03, '#fff', 0, -0.7); }
    c.restore();
  }
  function heart(c, x, y, r, full) { c.save(); c.translate(x, y); c.scale(r, r); c.beginPath(); c.moveTo(0, 0.85); c.bezierCurveTo(-1.5, -0.25, -0.75, -1.15, 0, -0.42); c.bezierCurveTo(0.75, -1.15, 1.5, -0.25, 0, 0.85); c.closePath(); c.fillStyle = full ? '#f0435c' : '#4a3a44'; c.fill(); c.lineWidth = 0.14; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); if (full) oval(c, -0.42, -0.32, 0.17, 0.12, '#ffc2c6', 0, -0.6); c.restore(); }

  // loose rock: lighter than the mountain and always cracked. n: which of three
  function drawRock(c, look, n, glow) {
    const L = LOOKS[look], base = L.rock, dark = mix(base, L.ink, 0.42), light = mix(base, '#ffffff', 0.4), p = [], q = []; c.lineCap = c.lineJoin = 'round'; oval(c, 0.02, 0.33, 0.47, 0.17, 'rgba(20,10,18,.33)');
    for (let k = 0; k < 9; k++) { const a = k * TAU / 9 + n, r = 0.46 + hash(k, n, 5) * 0.1; p.push(cos(a) * r, sin(a) * r * 0.9); q.push(cos(a) * r * 0.8 - 0.02, sin(a) * r * 0.66 - 0.1); }
    blob(c, p, dark, 0.045, glow ? '#ffdf5a' : L.ink); blob(c, q, base); oval(c, -0.13, -0.22, 0.14, 0.07, light, 0, -0.4);
    const cracks = [[[0.02, -0.34, -0.06, -0.16, 0.08, -0.03, 0.0, 0.16], [-0.06, -0.16, -0.25, -0.08], [0.08, -0.03, 0.28, -0.06]], [[-0.3, -0.12, -0.1, -0.06, 0.02, -0.18, 0.24, -0.1], [-0.1, -0.06, -0.06, 0.14], [0.02, -0.18, 0.06, -0.34]], [[0.22, -0.28, 0.08, -0.12, 0.14, 0.04, 0.04, 0.18], [0.08, -0.12, -0.16, -0.14, -0.28, 0.0]]][n % 3];
    for (const k of cracks) { line(c, light, 0.03, ...k.map((v, i) => v + (i % 2 ? 0.022 : 0.018)), k[k.length - 2], k[k.length - 1]); line(c, L.ink, 0.035, ...k, k[k.length - 2], k[k.length - 1]); }
    for (let k = 0; k < 3; k++) oval(c, -0.3 + k * 0.29 + hash(k, n) * 0.08, 0.4, 0.06, 0.04, mix(base, dark, 0.4), 0.022);
  }
  function drawBarrel(c) {
    c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.36, 0.38, 0.13, 'rgba(20,10,18,.33)'); blob(c, [-0.27, -0.34, 0.27, -0.34, 0.42, -0.02, 0.29, 0.4, -0.29, 0.4, -0.42, -0.02], '#a8633a', 0.04); for (const x of [-0.15, 0, 0.15]) line(c, '#7c4425', 0.022, x * 0.9, -0.24, x * 1.3, 0.05, x * 0.9, 0.34);
    for (const y of [-0.13, 0.24]) line(c, '#56606d', 0.07, -0.345, y, 0, y + 0.1, 0.345, y); oval(c, 0, -0.3, 0.27, 0.1, '#cf8c56', 0.035); oval(c, 0, -0.3, 0.17, 0.055, '#3c2620');
    oval(c, 0, 0.09, 0.15, 0.15, '#ffe9b8', 0.024); blob(c, [-0.07, 0.15, -0.09, 0.05, -0.02, 0.06, 0.01, -0.06, 0.07, 0.03, 0.09, 0.1, 0.05, 0.17], '#ff6a2e'); line(c, INK, 0.05, 0.1, -0.34, 0.16, -0.46, 0.25, -0.45); line(c, '#f3e6c4', 0.026, 0.1, -0.34, 0.16, -0.46, 0.25, -0.45);
  }
  function drawCrystal(c) { c.lineJoin = 'round'; oval(c, 0, 0.32, 0.4, 0.13, 'rgba(10,20,40,.35)'); for (const [x, y, a, l, w, col] of [[-0.19, 0.28, -0.5, 0.48, 0.11, 3], [0.2, 0.29, 0.5, 0.45, 0.11, 3], [-0.06, 0.32, -0.12, 0.76, 0.13, 0], [0.11, 0.34, 0.2, 0.55, 0.1, 1]]) { c.save(); c.translate(x, y); c.rotate(a); const [m, d, t] = [['#5fe3f2', '#1f93b8', '#d9fbff'], ['#ff8fd0', '#c04791', '#ffe0f2'], 0, ['#8fb4ff', '#4767c9', '#dfe9ff']][col]; shape(c, [-w, 0, -w, -l * 0.72, 0, -l, w, -l * 0.72, w, 0], d, 0.04); shape(c, [-w, 0, -w, -l * 0.72, 0, -l, 0, 0], m); shape(c, [-w * 0.55, -0.05, -w * 0.55, -l * 0.66, -w * 0.1, -l * 0.8, -w * 0.15, -0.05], t); c.restore(); } }
  function drawPuffcap(c) { c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.34, 0.33, 0.11, 'rgba(10,8,40,.35)'); blob(c, [-0.13, 0, 0.13, 0, 0.2, 0.36, -0.2, 0.36], '#efe4ff', 0.034); blob(c, [-0.46, 0.06, -0.4, -0.28, 0, -0.5, 0.4, -0.28, 0.46, 0.06, 0, 0.14], '#3fd0b4', 0.036); for (const [x, y, r] of [[-0.2, -0.13, 0.075], [0.07, -0.26, 0.085], [0.24, -0.06, 0.06], [-0.02, -0.03, 0.045]]) oval(c, x, y, r, r * 0.8, '#eafff2'); for (const q of [-1, 1]) line(c, INK, 0.022, q * 0.07 - 0.035, 0.18, q * 0.07, 0.205, q * 0.07 + 0.035, 0.18); }
  function drawBrazier(c, lit, frame = 0) {
    c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.4, 0.32, 0.1, 'rgba(20,10,18,.4)'); for (const q of [-1, 1]) { line(c, INK, 0.11, q * 0.12, 0.1, q * 0.25, 0.4); line(c, '#6e7886', 0.06, q * 0.12, 0.1, q * 0.25, 0.4); }
    if (lit) { const f = [0, 0.05, -0.04][frame]; blob(c, [-0.28, 0, -0.33, -0.25, -0.17 + f, -0.3, -0.05, -0.72 - f, 0.13 + f, -0.38, 0.3, -0.35 - f, 0.28, 0], '#ff7a2e', 0.034); blob(c, [-0.17, 0, -0.18, -0.16, -0.03 - f, -0.43, 0.13, -0.18, 0.17, 0], '#ffe14a'); } else for (const [a, b] of [[-0.18, 0.5], [0.16, -0.5], [0, 0]]) { c.save(); c.translate(a, -0.07); c.rotate(b); box(c, -0.05, -0.16, 0.1, 0.25, 0.03, '#7a5336', 0.026); c.restore(); }
    blob(c, [-0.37, -0.06, 0.37, -0.06, 0.27, 0.2, -0.27, 0.2], '#8792a1', 0.036); line(c, '#c3ccd6', 0.035, -0.28, 0.02, 0, 0.06, 0.28, 0.02); shape(c, [0, 0.07, 0.05, 0.12, 0, 0.17, -0.05, 0.12], lit ? '#ffe14a' : '#56606d');
  }
  // the last door, as wide as two squares, with a lamp for each brazier. open 0 to 1: it sinks into the ground
  function drawDoor(c, lamps, lit) {
    c.lineJoin = 'round'; box(c, -0.86, -1.05, 1.72, 1.55, [0.75, 0.75, 0.06, 0.06], '#8a7a92', 0.05); box(c, -0.64, -0.82, 1.28, 1.32, [0.55, 0.55, 0, 0], '#4c2f22', 0.04); for (const x of [-0.42, -0.21, 0.21, 0.42]) line(c, '#33201a', 0.03, x, -0.68, x, 0.48); line(c, INK, 0.04, 0, -0.8, 0, 0.5); for (const y of [-0.28, 0.2]) { line(c, INK, 0.13, -0.6, y, 0.6, y); line(c, '#d9a63f', 0.08, -0.6, y, 0.6, y); }
    for (let k = 0; k < lamps; k++) { const x = (k - (lamps - 1) / 2) * 0.36, on = k < lit; oval(c, x, -0.04, 0.145, 0.145, '#d9a63f', 0.03); oval(c, x, -0.04, 0.1, 0.1, on ? '#fff3b0' : '#2b1a22'); if (on) blob(c, [x - 0.06, 0.02, x - 0.07, -0.07, x, -0.18, x + 0.07, -0.07, x + 0.06, 0.02], '#ff7a2e'); }
  }
  function drawGate(c) { c.lineCap = c.lineJoin = 'round'; box(c, -0.52, -0.5, 1.04, 0.92, 0.08, '#9a6336', 0.045); for (const x of [-0.25, 0, 0.25]) line(c, '#6f4220', 0.03, x, -0.44, x, 0.38); for (const y of [-0.3, 0.24]) line(c, '#56606d', 0.09, -0.48, y, 0.48, y); box(c, -0.18, -0.2, 0.36, 0.36, 0.08, '#ffcf3f', 0.036); oval(c, 0, -0.05, 0.06, 0.06, INK); shape(c, [-0.03, -0.03, 0.03, -0.03, 0.05, 0.1, -0.05, 0.1], INK); }
  function drawChest(c, open) {
    c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.36, 0.62, 0.15, 'rgba(20,10,18,.35)');
    if (open) { box(c, -0.56, -0.62, 1.12, 0.42, [0.25, 0.25, 0.04, 0.04], '#7a3f22', 0.04); oval(c, 0, -0.08, 0.5, 0.2, '#ffd34d', 0.03); for (let k = 0; k < 6; k++) { c.save(); c.translate(-0.38 + k * 0.15, -0.15 - (k % 2) * 0.09); drawGem(c, k, 0.24); c.restore(); } } else { box(c, -0.56, -0.42, 1.12, 0.44, [0.28, 0.28, 0.03, 0.03], '#c9763a', 0.04); for (const q of [-0.36, 0.36]) line(c, '#ffcf3f', 0.1, q, -0.38, q, 0); }
    box(c, -0.56, -0.05, 1.12, 0.42, 0.05, '#b0602c', 0.04); line(c, '#8a4620', 0.03, -0.5, 0.15, 0.5, 0.15); for (const q of [-0.36, 0.36]) line(c, '#ffcf3f', 0.1, q, 0, q, 0.33); box(c, -0.12, -0.1, 0.24, 0.26, 0.05, '#ffcf3f', 0.034); oval(c, 0, 0.02, 0.035, 0.045, INK);
  }
  function drawCart(c, side) { c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.34, 0.44, 0.12, 'rgba(20,10,18,.33)'); for (const q of side ? [-0.24, 0.24] : [-0.27, 0.27]) { oval(c, q, 0.29, 0.11, side ? 0.11 : 0.09, '#3e4650', 0.03); oval(c, q, 0.29, 0.04, 0.04, '#aab4c0'); } blob(c, [-0.5, -0.16, 0.5, -0.16, 0.36, 0.3, -0.36, 0.3], '#4f8f8a', 0.04); oval(c, 0, -0.1, 0.4, 0.1, '#2c4b4a', 0.032); line(c, '#8fd0c6', 0.04, -0.31, 0.06, 0, 0.1, 0.31, 0.06); }
  function drawLamp(c, lit) { c.lineCap = c.lineJoin = 'round'; oval(c, 0, 0.3, 0.2, 0.07, 'rgba(20,10,18,.3)'); line(c, INK, 0.11, 0, 0.3, 0, -0.5); line(c, '#8a5a34', 0.06, 0, 0.3, 0, -0.5); line(c, INK, 0.09, 0, -0.5, 0.2, -0.5); line(c, '#8a5a34', 0.045, 0, -0.5, 0.2, -0.5); box(c, 0.09, -0.42, 0.24, 0.3, 0.05, lit ? '#fff0a0' : '#5a5560', 0.034); if (lit) blob(c, [0.15, -0.18, 0.15, -0.26, 0.21, -0.38, 0.27, -0.26, 0.27, -0.18], '#ff8a2e'); box(c, 0.07, -0.46, 0.28, 0.06, 0.02, '#8d99a8', 0.024); box(c, 0.07, -0.14, 0.28, 0.05, 0.02, '#8d99a8', 0.024); }
  function drawBurrow(c, eyes) { oval(c, 0, 0.08, 0.43, 0.3, '#6d4a36', 0.03); oval(c, 0, 0.1, 0.33, 0.21, '#1c0f16'); for (const [x, y] of [[-0.4, 0.2], [0.38, 0.22], [-0.27, -0.14], [0.28, -0.12], [0.05, 0.37]]) oval(c, x, y, 0.08, 0.055, '#8d6449', 0.024); if (eyes) for (const q of [-1, 1]) { oval(c, q * 0.11, 0.08, 0.065, 0.07, '#ffe96b'); oval(c, q * 0.11, 0.09, 0.022, 0.035, INK); line(c, '#1c0f16', 0.05, q * 0.03, 0.02, q * 0.19, -0.03); } }
  function drawMole(c) { c.lineCap = 'round'; oval(c, 0, 0.3, 0.4, 0.13, '#7d5840', 0.03); blob(c, [-0.24, 0.3, -0.25, -0.15, 0, -0.38, 0.25, -0.15, 0.24, 0.3], '#5d5566', 0.032); oval(c, 0, -0.05, 0.13, 0.1, '#857b90'); oval(c, 0, -0.1, 0.055, 0.045, '#ff8fa0', 0.02); for (const q of [-1, 1]) { line(c, INK, 0.025, q * 0.1 - 0.035, -0.18, q * 0.1, -0.15, q * 0.1 + 0.035, -0.18); oval(c, q * 0.24, 0.12, 0.085, 0.06, '#ffb9a8', 0.024, q * 0.5); } line(c, INK, 0.02, -0.05, 0.02, 0, 0.05, 0.05, 0.02); }
  function drawBat(c, up) { c.lineJoin = 'round'; for (const q of [-1, 1]) shape(c, up ? [0, 0, q * 0.2, -0.24, q * 0.42, -0.2, q * 0.33, -0.05, q * 0.2, -0.03, q * 0.1, 0.07] : [0, 0, q * 0.2, 0.02, q * 0.4, 0.2, q * 0.25, 0.15, q * 0.16, 0.2, q * 0.08, 0.1], '#4a3560', 0.022); oval(c, 0, 0.02, 0.1, 0.12, '#62497c', 0.022); for (const q of [-1, 1]) { shape(c, [q * 0.03, -0.07, q * 0.09, -0.19, q * 0.1, -0.04], '#62497c', 0.018); oval(c, q * 0.04, 0, 0.022, 0.026, '#ffe96b'); } }
  // one puff of a blast. f 0 to 3: from white hot to smoke. cold: a crystal's
  function drawFlame(c, f, cold) {
    const [a, b, d] = cold ? ['#5fe3f2', '#d9fbff', '#8f7ff0'] : ['#ff8a2e', '#fff0a0', '#e8402c'], r = [0.5, 0.72, 0.7, 0.5][f], p = [], q = [];
    if (f === 3) { for (const [x, y, k] of [[-0.18, 0.06, 0.24], [0.17, 0.1, 0.22], [0.02, -0.15, 0.26]]) oval(c, x, y, k, k * 0.92, cold ? 'rgba(190,215,245,.6)' : 'rgba(112,92,98,.55)'); return; }
    for (let k = 0; k < 14; k++) { const t = k * TAU / 14, u = k % 2 ? 0.66 : 1; p.push(cos(t) * r * u, sin(t) * r * u); q.push(cos(t + 0.2) * r * u * 0.62, sin(t + 0.2) * r * u * 0.62); } blob(c, p, d); blob(c, p.map(v => v * 0.84), a); blob(c, q, b); if (f === 2) for (const [x, y, k] of [[-0.3, 0.2, 0.13], [0.3, -0.2, 0.15], [0.22, 0.28, 0.11]]) oval(c, x, y, k, k, cold ? 'rgba(190,215,245,.7)' : 'rgba(112,92,98,.6)');
  }

  /* ---------- the cave itself, painted once ----------
     A line is traced round everything that isn't solid mountain, smoothed and a little uneven, so squares look like caves. */
  const FINE = 5, AIR = 1, UNDER = 2, STRIP = 3, WALL = 0.3;   // dots across a square; rows of rock above the chest and daylight below the start; rows in a strip; how tall the walls look
  function outline(m) {
    const { cell, R } = m, W = (C + 2) * FINE + 1, H = (R + AIR + UNDER + 2) * FINE + 1, soft = t => t * t * (3 - 2 * t);
    const open = (x, y) => y >= R ? (y < R + UNDER && abs(x - 6) <= (y > R ? 2 : 1) ? 1 : 0) : x < 0 || y < 0 || x >= C || cell[y * C + x] === HARD ? 0 : 1;
    const wobble = (x, y) => { const i = floor(x), j = floor(y), a = soft(x - i), b = soft(y - j), v = (p, q) => hash(p, q, 3) * (1 - a) + hash(p + 1, q, 3) * a; return v(i, j) * (1 - b) + v(i, j + 1) * b - 0.5; };
    const f = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i / FINE - 1, y = j / FINE - 1 - AIR, a = floor(x - 0.5), b = floor(y - 0.5), s = soft(x - 0.5 - a), t = soft(y - 0.5 - b); f[j * W + i] = i && j && i < W - 1 && j < H - 1 ? (open(a, b) * (1 - s) + open(a + 1, b) * s) * (1 - t) + (open(a, b + 1) * (1 - s) + open(a + 1, b + 1) * s) * t + wobble(x * 1.9, y * 1.9) * 0.17 : 0; }
    const T = 0.5, to = new Map(), at = new Map(), cross = (i, j, k, l) => { const a = f[j * W + i], b = f[l * W + k], t = (T - a) / (b - a); return [(i + (k - i) * t) / FINE - 1, (j + (l - j) * t) / FINE - 1 - AIR]; };
    const WAYS = { 1: [[3, 0]], 2: [[0, 1]], 4: [[1, 2]], 8: [[2, 3]], 14: [[0, 3]], 13: [[1, 0]], 11: [[2, 1]], 7: [[3, 2]], 3: [[3, 1]], 12: [[1, 3]], 6: [[0, 2]], 9: [[2, 0]], 5: [[3, 0], [1, 2]], 10: [[0, 1], [2, 3]] };   // across a little square: sides 0 top, 1 right, 2 bottom, 3 left
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const k = (f[j * W + i] > T) + 2 * (f[j * W + i + 1] > T) + 4 * (f[(j + 1) * W + i + 1] > T) + 8 * (f[(j + 1) * W + i] > T); if (!WAYS[k]) continue;
      const id = [2 * (j * W + i), 2 * (j * W + i + 1) + 1, 2 * ((j + 1) * W + i), 2 * (j * W + i) + 1], point = [() => cross(i, j, i + 1, j), () => cross(i + 1, j, i + 1, j + 1), () => cross(i, j + 1, i + 1, j + 1), () => cross(i, j, i, j + 1)];
      for (const [a, b] of WAYS[k]) { to.set(id[a], id[b]); if (!at.has(id[a])) at.set(id[a], point[a]()); if (!at.has(id[b])) at.set(id[b], point[b]()); }
    }
    const path = new Path2D(); while (to.size) { const list = []; let e = to.keys().next().value; while (to.has(e)) { list.push(at.get(e)); const n = to.get(e); to.delete(e); e = n; } if (list.length < 4) continue; list.forEach((p, k) => { const q = list[(k + 1) % list.length]; if (!k) { const z = list[list.length - 1]; path.moveTo((z[0] + p[0]) / 2, (z[1] + p[1]) / 2); } path.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }); path.closePath(); }
    return path;
  }
  const zoneOf = (m, y) => m.zones.find(z => y >= z.top) || m.zones[m.zones.length - 1];   // the zones go from the daylight up, so the first that starts above this row
  function toneAt(m, y, name) { const a = LOOKS[zoneOf(m, y - 1).look][name], b = LOOKS[zoneOf(m, y + 1).look][name]; return a === b ? a : mix(a, b, 0.5); }
  function tones(c, m, y0, y1, name) { const g = c.createLinearGradient(0, y0, 0, y1); for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, toneAt(m, y0 + (y1 - y0) * k / 6, name)); return g; }
  // rows y0 to y1, on a canvas with its top left at -margin, y0
  function paintCave(c, s, y0, y1) {
    const { m, path } = s, { cell, R } = m, x0 = -MARGIN, x1 = C + MARGIN, a = floor(y0) - 1, b = Math.ceil(y1) + 1, solid = (x, y) => y < 0 || y >= R || x < 0 || x >= C ? y < R : cell[y * C + x] === HARD; c.lineCap = c.lineJoin = 'round';
    c.fillStyle = tones(c, m, y0, y1, 'top'); c.fillRect(x0, y0, x1 - x0, y1 - y0);
    // the mountain from above: big uneven slabs, and a few cracks
    for (let y = a - 1; y <= b; y++) for (let x = -1; x <= C; x++) {
      const h = hash(x, y, 1), g = hash(x, y, 14), u = hash(x, y, 15), look = LOOKS[zoneOf(m, y).look], X = x + g * 1.1, Y = y + u * 1.1, rx = 0.45 + h * 0.75, ry = 0.25 + g * 0.35; if (h > 0.62) continue;
      const p = []; for (let k = 0; k < 7; k++) { const t = k * TAU / 7 + h * 5, q = 0.7 + hash(k, x * 31 + y, 16) * 0.45; p.push(X + cos(t) * rx * q, Y + sin(t) * ry * q); } blob(c, p, look.top2 + 'b0');
      if (u > 0.55) { line(c, look.ink + '50', 0.03, X - rx * 0.4, Y, X - rx * 0.1, Y - ry * 0.25, X + rx * 0.1, Y + ry * 0.1, X + rx * 0.45, Y - ry * 0.1); line(c, look.rim + '60', 0.025, X - rx * 0.4, Y + 0.035, X - rx * 0.1, Y - ry * 0.25 + 0.035, X + rx * 0.1, Y + ry * 0.1 + 0.035); }
    }
    for (let y = a; y < b; y++) for (let x = 0; x < C; x++) if (solid(x, y) && solid(x, y - 1) && solid(x, y + 1) && solid(x - 1, y) && solid(x + 1, y)) onTop(c, zoneOf(m, y).look, x + 0.5, y + 0.5, hash(x, y, 7));
    // a soft dark edge, then the wall's side, then the floor in from it
    c.save(); c.strokeStyle = 'rgba(20,8,20,.20)'; c.lineWidth = 0.34; c.stroke(path); c.clip(path); c.fillStyle = tones(c, m, y0, y1, 'face'); c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let x = -1; x < C * 3 + 3; x++) for (let y = a; y < b; y++) { const h = hash(x, y, 9); line(c, h > 0.5 ? 'rgba(255,235,210,.10)' : 'rgba(10,4,12,.22)', 0.05 + h * 0.06, x / 3 + h * 0.3, y, x / 3 + h * 0.34, y + 1); }
    c.save(); c.translate(0, WALL); c.clip(path); c.translate(0, -WALL); c.fillStyle = tones(c, m, y0, y1, 'floor'); c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let y = a; y < b; y++) for (let x = -1; x <= C; x++) { const look = LOOKS[zoneOf(m, y).look], h = hash(x, y, 2), g = hash(x, y, 4); oval(c, x + h, y + g, 0.3 + h * 0.2, 0.12 + g * 0.1, look.floor2, 0, h - 0.5); if (g > 0.5) { oval(c, x + g, y + h, 0.05, 0.035, look.face + '88'); oval(c, x + g - 0.008, y + h - 0.012, 0.04, 0.025, mix(look.floor, '#ffffff', 0.3)); } if (h > 0.8) line(c, look.face + '55', 0.025, x + 0.2, y + 0.6, x + 0.4, y + 0.5, x + 0.55, y + 0.62); }
    onFloor(c, s, a, b);
    c.translate(0, WALL); c.strokeStyle = 'rgba(30,12,24,.26)'; c.lineWidth = 0.2; c.stroke(path); c.restore(); c.restore();
    c.save(); c.translate(0, -0.028); c.strokeStyle = tones(c, m, y0, y1, 'rim'); c.lineWidth = 0.075; c.stroke(path); c.restore(); c.strokeStyle = tones(c, m, y0, y1, 'ink'); c.lineWidth = 0.05; c.stroke(path);
    onWalls(c, s, a, b);
  }
  // things growing on the mountain, well away from where anyone walks
  function onTop(c, look, x, y, h) {
    if (h > 0.46) return; const k = h / 0.46; x += (h * 97 % 1 - 0.5) * 0.9; y += (h * 61 % 1 - 0.5) * 0.8;
    if (look === 'mouth') { if (k < 0.55) for (const [a, b, r] of [[-0.16, 0.06, 0.2], [0.17, 0.04, 0.18], [0, -0.1, 0.21]]) { oval(c, x + a, y + b, r, r * 0.9, '#4f7d3e', 0.025); oval(c, x + a - 0.05, y + b - 0.06, r * 0.45, r * 0.35, '#74a351'); } else { line(c, '#55743a', 0.03, x, y + 0.12, x, y - 0.1); oval(c, x, y - 0.13, 0.07, 0.06, k > 0.8 ? '#ffe27a' : '#f7f2ff', 0.02); } }
    else if (look === 'mine') { if (k < 0.5) { c.save(); c.translate(x, y); c.rotate(k * 2 - 0.5); for (const q of [-0.14, 0.02, 0.17]) { box(c, -0.38, q - 0.06, 0.76, 0.14, 0.04, '#a06a3c', 0.026); line(c, '#7d4d28', 0.02, -0.28, q + 0.01, 0.2, q + 0.01); } c.restore(); } else for (const [a, b, r] of [[0, 0, 0.15], [-0.2, 0.1, 0.1], [0.19, 0.08, 0.11]]) { oval(c, x + a, y + b, r, r * 0.8, '#3b3a44', 0.025); oval(c, x + a - 0.03, y + b - 0.04, r * 0.4, r * 0.25, '#6a6878'); } }
    else if (look === 'glow') { oval(c, x, y, 0.48, 0.4, k > 0.5 ? 'rgba(90,240,210,.16)' : 'rgba(255,150,225,.15)'); for (const [a, b, r] of [[0, 0.1, 0.15], [-0.2, 0.18, 0.1], [0.19, 0.2, 0.11]]) { line(c, '#d9ccff', 0.05, x + a, y + b + 0.03, x + a, y + b - r); oval(c, x + a, y + b - r, r, r * 0.62, k > 0.5 ? '#5cf0d2' : '#ff9be1', 0.024); oval(c, x + a - r * 0.3, y + b - r * 1.15, r * 0.28, r * 0.16, '#fff'); } }
    else if (look === 'crystal') { for (const [a, r, t] of [[-0.13, 0.22, -0.35], [0.13, 0.2, 0.4], [0, 0.36, 0]]) { c.save(); c.translate(x + a, y + 0.17); c.rotate(t); shape(c, [-0.07, 0, -0.07, -r * 0.7, 0, -r, 0.07, -r * 0.7, 0.07, 0], k > 0.5 ? '#57c9dd' : '#c58df0', 0.026); shape(c, [-0.045, -0.02, -0.045, -r * 0.65, -0.005, -r * 0.82, -0.005, -0.02], 'rgba(255,255,255,.6)'); c.restore(); } }
    else if (k < 0.6) { box(c, x - 0.26, y - 0.2, 0.52, 0.42, 0.06, '#8d5876', 0.028); star(c, x, y + 0.01, 0.16, '#e8b44c', 4, 0.4); } else for (const [a, b] of [[0, 0], [-0.17, 0.08], [0.17, 0.09], [0, 0.14]]) { oval(c, x + a, y + b, 0.1, 0.07, '#ffcf3f', 0.022); oval(c, x + a, y + b - 0.01, 0.05, 0.03, '#fff0b0'); }
  }
  function onFloor(c, s, a, b) {
    const { m } = s, { cell, R } = m;
    for (const k of m.camps) if (k.top > a - 3 && k.top < b + 1) { const xs = k.cells.map(xOf), x0 = min(...xs), w = max(...xs) - x0 + 1; const X = x0 + 1.1, Y = k.top + 0.66, W = w - 1.3; box(c, X, Y, W, 1.02, 0.25, '#a83c52', 0.03); box(c, X + 0.12, Y + 0.12, W - 0.24, 0.78, 0.17, '#dd6b74'); for (let q = 0; q < 3; q++) star(c, X + W * (q + 0.5) / 3, Y + 0.51, 0.17, '#ffd98a', 4, 0.42);
      c.save(); c.translate(x0 + 0.56, k.top + 1.5); c.rotate(-0.12); box(c, -0.2, -0.3, 0.42, 0.66, 0.12, '#3c8f88', 0.03); box(c, -0.2, -0.3, 0.42, 0.22, 0.09, '#fff3dc', 0.026); line(c, '#8fd0c6', 0.035, -0.14, 0.06, 0.16, 0.06); line(c, '#8fd0c6', 0.035, -0.14, 0.2, 0.16, 0.2); c.restore(); }
    if (m.rails) {   // rails: square by square, round the corners
      const P = m.rails, at = i => [xOf(i) + 0.5, yOf(i) + 0.56];
      for (let pass = 0; pass < 2; pass++) P.forEach((i, k) => {
        const [x, y] = at(i), [ax, ay] = k ? at(P[k - 1]).map((v, n) => (v + (n ? y : x)) / 2) : [x, y], [bx, by] = k < P.length - 1 ? at(P[k + 1]).map((v, n) => (v + (n ? y : x)) / 2) : [x, y];
        const along = (t, o) => { const X = (1 - t) * (1 - t) * ax + 2 * t * (1 - t) * x + t * t * bx, Y = (1 - t) * (1 - t) * ay + 2 * t * (1 - t) * y + t * t * by, dx = (1 - t) * (x - ax) + t * (bx - x), dy = (1 - t) * (y - ay) + t * (by - y), l = Math.hypot(dx, dy) || 1; return [X - dy / l * o, Y + dx / l * o]; };
        if (!pass) for (const t of [0.12, 0.37, 0.63, 0.88]) line(c, '#7a4d2c', 0.1, ...along(t, -0.3), ...along(t, 0.3)); else for (const o of [-0.19, 0.19]) line(c, '#5c6672', 0.055, ...[0.001, 0.2, 0.4, 0.6, 0.8, 0.999].flatMap(t => along(t, o)), ...along(0.999, o));
      });
    }
    for (const g of m.burrows) if (yOf(g.i) > a - 2 && yOf(g.i) < b + 1 && g.kind !== 'boss') { c.save(); c.translate(xOf(g.i) + 0.5, yOf(g.i) + 0.5); drawBurrow(c, false); c.restore(); }
    for (let y = max(0, a); y < min(R, b); y++) for (let x = 0; x < C; x++) { if (cell[y * C + x] === HARD || m.camp[y * C + x]) continue; const h = hash(x, y, 12), look = zoneOf(m, y).look; if (h > 0.22) continue;
      if (look === 'mouth') for (const q of [-0.1, 0, 0.1]) line(c, '#7f9a4a', 0.035, x + 0.2 + q * 0.5, y + 0.85, x + 0.2 + q, y + 0.7); if (look === 'glow') { oval(c, x + 0.78, y + 0.8, 0.07, 0.05, '#5cf0d2', 0.018); } if (look === 'crystal') shape(c, [x + 0.2, y + 0.9, x + 0.25, y + 0.72, x + 0.32, y + 0.9], '#d9fbff', 0.018); if (look === 'vault') { oval(c, x + 0.25, y + 0.84, 0.08, 0.055, '#ffcf3f', 0.02); oval(c, x + 0.36, y + 0.88, 0.08, 0.055, '#ffdf7a', 0.02); } }
    if (b > R - 3) { const g = c.createRadialGradient(6.5, R + 1, 0.4, 6.5, R + 1, 5.2); g.addColorStop(0, 'rgba(255,252,214,.95)'); g.addColorStop(0.45, 'rgba(255,246,190,.5)'); g.addColorStop(1, 'rgba(255,246,190,0)'); c.fillStyle = g; c.fillRect(0, R - 5, C, 8); }
  }
  // timbers holding up the old mine, roots over the cave mouth
  function onWalls(c, s, a, b) {
    const { m } = s, { cell, R } = m, N = cell.length;
    for (let y = max(1, a); y < min(R, b); y++) for (let x = 1; x < C - 1; x++) { const i = y * C + x; if (zoneOf(m, y).look !== 'mine' || m.camp[i] || cell[i] === HARD || cell[i - 1] !== HARD || cell[i + 1] !== HARD || cell[i - C] === HARD || (y + 1 < R && cell[i + C] === HARD) || hash(x, y, 21) > 0.6 || (m.camp[i - C] || m.camp[min(N - 1, i + C)])) continue;
      for (const q of [0.02, 0.86]) { box(c, x + q, y - 0.18, 0.13, 0.85, 0.03, '#96623a', 0.03); line(c, '#6f4220', 0.02, x + q + 0.06, y - 0.05, x + q + 0.06, y + 0.5); } box(c, x - 0.13, y - 0.3, 1.26, 0.18, 0.04, '#b0773f', 0.032); line(c, '#7d4d28', 0.02, x, y - 0.21, x + 0.9, y - 0.21); }
    if (b > R - 1) for (const q of [-1, 1]) for (const [d, e, r] of [[3.1, 0.55, 0.5], [3.9, 0.9, 0.6], [2.6, 1.15, 0.42], [5, 1.1, 0.7]]) { oval(c, 6.5 + q * d, R + e, r, r * 0.75, '#4f7d3e', 0.035); oval(c, 6.5 + q * d - 0.1, R + e - 0.12, r * 0.55, r * 0.35, '#79a954'); }
  }

  /* ---------- sounds, made here (audio.js plays them) ---------- */
  const GRIT = Float32Array.from({ length: 4096 }, (_, i) => hash(i, 5) * 2 - 1), noise = (t, f) => { const k = t * f, i = floor(k), a = GRIT[i & 4095]; return a + (GRIT[(i + 1) & 4095] - a) * (k - i); };
  const glide = (t, a, b, secs) => sin(TAU * (a * t + (b - a) * t * t / (2 * secs))), fade = (t, secs, up = 0.01) => min(1, t / up) * max(0, 1 - t / secs), bell = (f, t, d) => (sin(TAU * f * t) + 0.3 * sin(TAU * f * 2.01 * t) * Math.exp(-t * d)) * Math.exp(-t * d) * min(1, t * 200);
  const boom = (low, secs) => t => max(-1, min(1, (glide(t, low * 2.3, low * 0.6, secs) * 1.1 + noise(t, 900) * 0.7 * Math.exp(-t * 9) + noise(t, 260) * 0.8) * Math.exp(-t * 3.6 / secs) * min(1, t * 300)));
  const tune = (notes, gap, d) => t => notes.reduce((v, f, i) => { const u = t - i * gap; return u < 0 ? v : v + 0.36 * bell(f, u, d); }, 0);
  const SOUNDS = {   // seconds, wave, how loud
    boom: [0.75, boom(62, 0.75), 0.75], bigBoom: [1, boom(48, 1), 0.85], zing: [0.5, t => (bell(1250 - 500 * t, t, 7) + bell(1870 - 700 * t, t, 9)) * 0.5, 0.4], drop: [0.14, t => (glide(t, 300, 150, 0.14) + noise(t, 1400) * 0.3) * fade(t, 0.14), 0.45],
    fizz: [0.34, t => noise(t, 7000) * fade(t, 0.34, 0.06), 0.13], tick: [0.05, t => glide(t, 1250, 900, 0.05) * fade(t, 0.05, 0.003), 0.16], crumble: [0.4, t => noise(t, 1200) * (Math.exp(-t * 16) + 0.6 * Math.exp(-abs(t - 0.13) * 40) + 0.4 * Math.exp(-abs(t - 0.24) * 45)), 0.38],
    gem: [0.4, tune([988, 1319], 0.07, 9), 0.5], gift: [0.8, tune([523, 659, 784, 1047], 0.08, 6), 0.55], heart: [0.6, tune([659, 880], 0.12, 5), 0.5], ouch: [0.26, t => glide(t, 520, 230, 0.26) * fade(t, 0.26) * 0.8, 0.4], nope: [0.09, t => glide(t, 260, 190, 0.09) * fade(t, 0.09), 0.25],
    giggle: [0.55, t => { const k = (t * 9) % 1; return sin(TAU * (620 + 160 * sin(t * 30)) * t) * (1 - k) * fade(t, 0.55) * 0.7; }, 0.22], rumble: [0.9, t => noise(t, 150) * sin(PI * t / 0.9) * 0.9, 0.5], poof: [0.36, t => noise(t, 2600 - 4200 * t) * fade(t, 0.36, 0.02), 0.4], step: [0.03, t => noise(t, 2600) * fade(t, 0.03, 0.004), 0.06],
    whoosh: [0.45, t => noise(t, 1500 + 2600 * t) * sin(PI * t / 0.45), 0.25], flame: [0.6, t => noise(t, 900) * fade(t, 0.6, 0.05) * 0.8 + 0.2 * bell(392, t, 5), 0.4], door: [1.2, t => (noise(t, 190) * 0.8 + sin(TAU * 52 * t) * 0.5) * sin(PI * min(1, t / 1.2)) * (0.7 + 0.3 * sin(t * 50)), 0.6],
    click: [0.2, t => (bell(1500, t, 30) + (t > 0.09 ? bell(1100, t - 0.09, 26) : 0)) * 0.7, 0.4], squeak: [0.4, t => noise(t, 420) * 0.4 * fade(t, 0.4) + glide(t, 800, 1100, 0.4) * 0.15 * fade(t, 0.4, 0.1), 0.35], flap: [0.5, t => noise(t, 800) * max(0, sin(t * 75)) * fade(t, 0.5), 0.3], win: [1.6, tune([523, 659, 784, 1047, 784, 1047, 1319], 0.14, 4), 0.6], pour: [1.4, t => noise(t, 90) > 0.15 ? bell(1400 + 700 * noise(t, 17), t % 0.05, 30) * fade(t, 1.4, 0.1) : 0, 0.3],
  };
  for (let k = 0; k < 10; k++) { const f = 523 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16][k] / 12); SOUNDS['count' + k] = [0.4, t => bell(f, t, 7) * 0.8, 0.5]; }
  function sound(s, name) { if (s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, loud] = SOUNDS[name]; playNow('blast ' + name, secs, wave, loud); }
  /* One thing is said at a time, and nothing is cut off: while it's talking other lines are dropped, or the newest one that matters
     (must) waits its turn. gap: seconds before the same line again. */
  function say(s, key, gap = 0, must = false) {
    if (s.t - (s.saidAt[key] ?? -99) < gap) return; if (s.talking) { if (must) s.sayNext = { key, t: s.t }; return; }
    s.saidAt[key] = s.t; s.talking = true; const turn = ++s.turn, from = performance.now(); clearTimeout(s.talkTimer);
    const over = () => { if (st !== s || s.turn !== turn) return; clearTimeout(s.talkTimer); s.talkTimer = setTimeout(() => { if (st !== s || s.turn !== turn) return; s.talking = false; const n = s.sayNext; s.sayNext = null; if (n && s.t - n.t < 2) say(s, n.key); }, max(60, 420 - (performance.now() - from))); };
    s.talkTimer = setTimeout(over, 3000); Promise.resolve(s.o.say(LINES[key])).then(over, over);
  }

  /* ---------- starting, sizes, stopping ---------- */
  let st = null;
  const MARGIN = 0.28, LEFT = 0.95, RIGHT = 1.95, ACROSS = C + 2 * MARGIN + LEFT + RIGHT;   // squares: rock either side, the gems' shelf, the panel with the button
  const CSS = `
  .blastCave { position: absolute; inset: 0; overflow: hidden; background: #33241f; touch-action: none; user-select: none; -webkit-user-select: none; }
  .blastCave canvas { position: absolute; display: block; touch-action: none; }
  .blastCave .blastPot { position: absolute; padding: 0; border: 0; background: none; touch-action: none; -webkit-tap-highlight-color: transparent; }
  .blastCave .blastPot canvas { inset: 0; width: 100%; height: 100%; pointer-events: none; transition: transform .08s; }
  .blastCave .blastPot.blastPressed canvas { transform: scale(.9); }
  .blastCave .blastPot.blastCalls canvas { animation: blastCallsOut .7s ease-in-out infinite; }
  @keyframes blastCallsOut { 50% { transform: scale(1.1); } }`;
  function start(o) {
    stop();
    if (!document.getElementById('blastCaveCss')) { const c = document.createElement('style'); c.id = 'blastCaveCss'; c.textContent = CSS; document.head.appendChild(c); }
    const level = min(3, max(1, round(+o.level) || 1)), seed = o.seed ?? floor(Math.random() * 1e9), wrap = document.createElement('div'); wrap.className = 'blastCave';
    wrap.innerHTML = '<canvas class="blastView"></canvas><canvas class="blastShelf"></canvas><canvas class="blastPanel"></canvas><button class="blastPot" aria-label="Bomb"><canvas></canvas></button>'; o.root.appendChild(wrap);
    const [cv, shelf, panel] = wrap.querySelectorAll('canvas'), button = wrap.querySelector('button');
    const s = st = { o, wrap, cv, shelf, panel, button, face: button.firstChild, c: cv.getContext('2d', { alpha: false }), level, seed, m: null, w: null, mode: 'intro', t: 0, rate: 1, paused: false, raf: 0, last: 0, began: performance.now(), art: new Map(), strips: [], jobs: [], cam: 0, coarse: 1, plain: false, frames: 0, late: 0,
      fingers: new Map(), steer: null, bits: Array.from({ length: 110 }, () => ({ life: 0 })), bit: 0, booms: [], flying: [], shows: [], soon: [], onShelf: [], saidAt: {}, turn: 0, pulse: 0, shake: 0, tray: null, grab: null, mark: null, help: null, helpAt: 0, touched: 0, gained: 0, far: 0, boomsSeen: 0, iris: 0, feast: null, warned: 0 };
    s.onSize = () => { if (st === s && wrap.clientWidth && (wrap.clientWidth !== s.W || wrap.clientHeight !== s.H)) { s.fingers.clear(); s.steer = s.grab = null; layout(s); } }; addEventListener('resize', s.onSize);
    s.onHide = () => { if (document.hidden) { s.fingers.clear(); s.steer = s.grab = null; } s.last = 0; }; document.addEventListener('visibilitychange', s.onHide);
    cv.addEventListener('pointerdown', e => down(s, e)); cv.addEventListener('pointermove', e => moved(s, e)); cv.addEventListener('pointerup', e => up(s, e)); cv.addEventListener('pointercancel', e => up(s, e)); wrap.addEventListener('contextmenu', e => e.preventDefault());
    button.addEventListener('pointerdown', e => press(s, e)); for (const end of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(end, () => button.classList.remove('blastPressed'));
    for (const el of [shelf, panel]) el.addEventListener('pointerdown', e => e.preventDefault());
    layout(s); s.raf = requestAnimationFrame(now => loop(s, now));
  }
  function stop() {
    const s = st; st = null; if (!s) return;
    cancelAnimationFrame(s.raf); clearTimeout(s.talkTimer); removeEventListener('resize', s.onSize); document.removeEventListener('visibilitychange', s.onHide); s.wrap.remove(); s.jobs = []; empty(s); for (const q of [s.cv, s.shelf, s.panel, s.face]) q.width = q.height = 0;   // gives the memory back at once
  }
  const empty = s => { for (const q of [...s.art.values(), ...s.strips]) if (q) q.cv.width = q.cv.height = 0; s.art.clear(); s.strips = []; s.things = []; };
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; s.fingers.clear(); s.steer = s.grab = null; cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; s.touched = s.t; s.onSize(); s.raf = requestAnimationFrame(now => loop(s, now)); }
  // K: dots to a square. Everything is painted at that size once; the screen's own canvas can be coarser (s.coarse) without painting it again
  function layout(s) {
    const W = s.W = s.wrap.clientWidth || innerWidth, H = s.H = s.wrap.clientHeight || innerHeight, q = s.q = min(1.5, devicePixelRatio || 1); s.K = max(16, floor(W / ACROSS * q)); const u = s.u = s.K / q;
    s.left = round(LEFT * u); s.viewW = (C + 2 * MARGIN) * u; s.rows = H / u; s.right = W - s.left - s.viewW;
    Object.assign(s.cv.style, { left: s.left + 'px', top: 0, width: s.viewW + 'px', height: H + 'px' });
    for (const [el, x, w] of [[s.shelf, 0, s.left], [s.panel, s.left + s.viewW, s.right]]) { Object.assign(el.style, { left: x + 'px', top: 0, width: w + 1 + 'px', height: H + 'px' }); el.width = round((w + 1) * q); el.height = round(H * q); }
    const size = s.size = min(s.right * 0.94, H * 0.3); Object.assign(s.button.style, { width: size + 'px', height: size + 'px', left: s.left + s.viewW + (s.right - size) / 2 + 'px', top: H - size - max(8, H * 0.02) + 'px' }); s.face.width = s.face.height = round(size * q);
    setCoarse(s); empty(s); s.panelKey = s.faceKey = s.shelfKey = null; if (!s.w) for (const [el, w, left] of [[s.shelf, LEFT + 0.05, true], [s.panel, s.right / u + 0.05, false]]) { const c = el.getContext('2d'); c.setTransform(s.K, 0, 0, s.K, 0, 0); rockWall(c, w, s.rows, left); } prepare(s); if (s.w) { follow(s, 0, true); hud(s); }
  }
  function setCoarse(s) { s.cv.width = round(s.viewW * s.q * s.coarse); s.cv.height = round(s.H * s.q * s.coarse); }
  /* What has to be painted, a little in each frame behind the intro. After a change of size in the middle of a game the same list is
     worked through while it's played: anything not ready yet is painted the moment it's wanted. */
  function prepare(s) {
    const jobs = s.jobs = []; if (!s.w) jobs.push(() => { s.m = make(s.level, s.seed); s.w = makeWorld(s.m, { rnd: seeded(s.seed + 1), goblins: s.o.goblins }); });
    jobs.push(() => { s.path = outline(s.m); s.strips = new Array(Math.ceil((s.m.R + AIR + UNDER) / STRIP)).fill(null); for (let k = s.strips.length - 1; k >= 0; k--) s.jobs.push(() => strip(s, k)); });
    for (let face of ['ok', 'sooty', 'happy']) for (const view of [1, 2, 0]) for (let ph = 0; ph < 6; ph += 2) jobs.push(() => { heroArt(s, view, ph, 1, face, 0); heroArt(s, view, ph + 1, 1, face, 0); });
    for (const kind of new Set(LEVELS[s.level].goblins)) for (let ph = 0; ph < 4; ph++) jobs.push(() => { goblinArt(s, kind, 0, ph, 1, 'mean', true, false); goblinArt(s, kind, 1, ph, 1, 'mean', true, false); if (!ph) goblinArt(s, kind, 0, 0, 0, 'sooty', false, false); });
    for (let f = 0; f < 4; f++) jobs.push(() => { flameArt(s, f, 0); flameArt(s, f, 1); }); for (const kind of ['reach', 'bombs', 'boots', 'power', 'roll', 'bubble', 'heart']) jobs.push(() => giftArt(s, kind)); for (const n of new Set([0, 1, ...LEVELS[s.level].crates.flat()])) jobs.push(() => { slabArt(s, n); if (n) stackArt(s, n, 0); });
    if (!s.heard) { s.heard = true; for (const k in SOUNDS) if (!/^count|win|pour/.test(k)) jobs.push(() => s.o.sounds !== false && window.readyNow && readyNow('blast ' + k, SOUNDS[k][0], SOUNDS[k][1])); }
  }
  function strip(s, k) {
    if (s.strips[k]) return s.strips[k]; const K = s.K, cv = canvas((C + 2 * MARGIN) * K + 1, STRIP * K + 1), c = cv.getContext('2d', { alpha: false }), y = k * STRIP - AIR; c.setTransform(K, 0, 0, K, MARGIN * K, -y * K); paintCave(c, s, y, y + STRIP + 0.02); return s.strips[k] = { cv, y };
  }
  // a small picture, painted the first time it's wanted. w, h: its size in squares; ox, oy: where 0, 0 is in it
  function art(s, key, w, h, ox, oy, paint) { let a = s.art.get(key); if (!a) { const K = s.K, cv = canvas(w * K, h * K), c = cv.getContext('2d'); c.setTransform(K, 0, 0, K, ox * K, oy * K); paint(c); a = { cv, ox, oy, w, h }; s.art.set(key, a); } return a; }
  const heroArt = (s, view, ph, run, face, boots) => art(s, 'h' + view + ph + run + face + boots, 1.3, 1.35, 0.65, 1.2, c => drawHero(c, { view, ph: ph / 6, run, face, boots }));
  const goblinArt = (s, kind, back, ph, run, face, hat, gem) => art(s, 'g' + kind + back + ph + run + face + hat + gem, kind === 'boss' ? 1.7 : 1.3, kind === 'boss' ? 1.5 : 1.25, kind === 'boss' ? 0.85 : 0.65, kind === 'boss' ? 1.35 : 1.12, c => drawGoblin(c, kind, { back: !!back, ph: ph / 4, run, face, hat, gem }));
  const flameArt = (s, f, cold) => art(s, 'f' + f + cold, 1.7, 1.7, 0.85, 0.85, c => drawFlame(c, f, cold)), giftArt = (s, kind) => art(s, 'i' + kind, 1, 1, 0.5, 0.5, c => drawGift(c, kind)), gemArt = (s, col) => art(s, 'j' + col, 0.7, 0.7, 0.35, 0.35, c => drawGem(c, col, 0.5));
  const potArt = (s, heat, strong) => art(s, 'p' + heat + strong, 0.9, 1.05, 0.45, 0.95, c => drawPot(c, heat / 4, { strong }));
  const slabArt = (s, n) => art(s, 'slab' + n, 1.1, 1.3, 0.55, 0.7, c => drawSlab(c, n)), stackArt = (s, n, worried) => art(s, 'stack' + n + worried, 1.7, 2.6, 0.85, 2.4, c => { c.scale(2, 2); drawStack(c, n, worried); });   // painted big, for the tray
  const thingArt = (s, kind, look, n) => kind === SOFT ? art(s, 'r' + look + n, 1.2, 1.2, 0.6, 0.6, c => drawRock(c, look, n)) : kind === BARREL ? art(s, 'barrel', 1.2, 1.2, 0.6, 0.65, drawBarrel) : kind === CRYSTAL ? art(s, 'crystal', 1.2, 1.3, 0.6, 0.7, drawCrystal) : kind === PUFF ? art(s, 'puffcap', 1.2, 1.2, 0.6, 0.65, drawPuffcap) : kind === GATE ? art(s, 'gate', 1.2, 1.1, 0.6, 0.55, drawGate) : null;
  const glowArt = (s, rgb) => art(s, 'glow' + rgb, 3, 3, 1.5, 1.5, c => { const g = c.createRadialGradient(0, 0, 0.1, 0, 0, 1.5); g.addColorStop(0, `rgba(${rgb},.5)`); g.addColorStop(0.5, `rgba(${rgb},.18)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-1.5, -1.5, 3, 3); });
  const sparkArt = (s, col) => art(s, 's' + col, 0.4, 0.4, 0.2, 0.2, c => star(c, 0, 0, 0.19, col)), chipArt = (s, col) => art(s, 'c' + col, 0.24, 0.24, 0.12, 0.12, c => shape(c, [-0.08, -0.05, 0.03, -0.09, 0.09, 0.02, 0, 0.09, -0.09, 0.05], col, 0.02)), smokeArt = s => art(s, 'smoke', 0.6, 0.6, 0.3, 0.3, c => oval(c, 0, 0, 0.28, 0.27, 'rgba(235,226,222,.75)'));

  /* ---------- each frame ---------- */
  function loop(s, now) {
    if (st !== s || s.paused) return; s.raf = requestAnimationFrame(n => loop(s, n));
    if (document.hidden) { s.last = 0; return; } const gap = s.last ? now - s.last : 16; s.last = now;
    if (++s.frames % 30 === 0 && !s.wrap.offsetParent) { s.covered = true; return; } if (s.covered) { if (!s.wrap.offsetParent) return; s.covered = false; }   // covered up: nothing moves
    if (!s.manual) for (let left = min(gap, 200); left > 0 && st === s; left -= 40) for (let n = 0; n < s.rate && st === s; n++) tick(s, min(left, 40) / 1000);
    if (st !== s) return; const from = performance.now(); let worked = s.jobs.length; while (s.jobs.length && performance.now() - from < (s.mode === 'intro' ? max(9, min(40, gap * 0.5)) : 2)) s.jobs.shift()(); if (st !== s) return;
    draw(s); if (!worked && s.mode === 'play') tooSlow(s, gap);
  }
  // most frames late for two seconds: a coarser picture from now on, then fewer bits flying about, then coarser still
  function tooSlow(s, gap) {
    if (gap > 200) return; s.looked = (s.looked || 0) + 1; if (gap > 21) s.late++; if (s.looked < 120) return;
    if (s.late > 60) { if (s.coarse === 1) { s.coarse = 0.8; setCoarse(s); } else if (!s.plain) s.plain = true; else if (s.coarse > 0.7) { s.coarse = 0.62; setCoarse(s); } } s.looked = s.late = 0;
  }
  const later = (s, secs, fn) => s.soon.push({ t: s.t + secs, fn });
  function tick(s, dt) {
    s.t += dt;
    if (s.mode === 'intro') { if (s.t > 1.7 && !s.jobs.length) begin(s); return; }
    for (let k = 0; k < s.soon.length; k++) if (s.soon[k].t <= s.t) { const q = s.soon.splice(k--, 1)[0]; q.fn(); if (st !== s) return; }
    s.iris = min(1, s.iris + dt * 1.5); s.shake = max(0, s.shake - dt * 3.5);
    for (const b of s.bits) if (b.life > 0) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.life -= dt; }
    for (let k = 0; k < s.flying.length; k++) { const f = s.flying[k]; if ((f.p = (s.t - f.t) / f.secs) >= 1) { s.flying.splice(k--, 1); f.then(); } }
    for (let k = 0; k < s.booms.length; k++) if (s.t - s.booms[k].t > 0.62) s.booms.splice(k--, 1); for (let k = 0; k < s.shows.length; k++) if (s.t - s.shows[k].t > s.shows[k].secs) s.shows.splice(k--, 1);
    const w = s.w; if (s.feast) { feast(s, dt); return; }
    step(w, dt); if (w.news.length) { const news = w.news; w.news = []; for (const n of news) { heard(s, n); if (st !== s) return; } }
    const pot = w.pots.length ? w.pots.reduce((a, b) => b.at < a.at ? b : a) : null, left = pot ? max(0, pot.at - w.t) / pot.fuse : 1, was = s.pulse; s.pulse += dt * (pot ? 1.6 + 5.5 * (1 - left) ** 1.5 : 1.6); if (pot && floor(s.pulse) !== floor(was)) sound(s, 'tick');
    if (pot && !s.plain && s.t - (s.fizzAt || 0) > 0.06) { s.fizzAt = s.t; bit(s, pot.px + 0.67, pot.py + 0.12, (Math.random() - 0.5) * 1.5, -0.6 - Math.random(), 2, 0.3, 'spark', '#ffe27a', 0.7); }
    const h = w.hero; if (h.state === 'on' && h.far - s.far > 0.5) { s.far = h.far; sound(s, 'step'); } if (h.sooty > 0 && !s.plain && s.t - (s.smokeAt || 0) > 0.22) { s.smokeAt = s.t; bit(s, h.px + 0.5, h.py - 0.2, (Math.random() - 0.5) * 0.3, -0.7, 0, 0.8, 'smoke', '', 0.5); }
    follow(s, dt); helpOut(s); hud(s);
  }
  function begin(s) { s.mode = 'play'; s.iris = 0; s.touched = s.gained = s.helpAt = s.t; follow(s, 0, true); goTo(s.w, s.m.start - C); say(s, 'start', 0, true); hud(s); if (s.level === 1 && s.o.hint !== false) later(s, 2.2, () => { if (!s.help && !s.w.count.booms) showHelp(s, 60); }); }
  function follow(s, dt, now) {
    const h = s.w.hero, top = -AIR, end = s.m.R + 1.35 - s.rows, want = end < top ? (top + end) / 2 : min(end, max(top, h.py + 0.5 - s.rows * 0.56)); s.cam += now ? want - s.cam : (want - s.cam) * (1 - Math.exp(-dt * 4.5));
  }

  /* ---------- what happened: the sounds, words and little moves that go with it ---------- */
  const CHIPS = { mouth: '#b9a07f', mine: '#a8896a', glow: '#a89bc4', crystal: '#a5bfc2', vault: '#c2a79c' };
  function bit(s, x, y, vx, vy, g, life, kind, col, size) { const b = s.bits[s.bit = (s.bit + 1) % s.bits.length]; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.g = g; b.life = b.all = life; b.kind = kind; b.col = col; b.size = size; }
  function spray(s, x, y, n, kind, col, v = 3, g = 7) { if (s.plain) n = Math.ceil(n / 2); for (let k = 0; k < n; k++) { const a = Math.random() * TAU, q = (0.35 + Math.random() * 0.65) * v; bit(s, x, y, cos(a) * q, sin(a) * q * 0.8 - (g ? 1.6 : 0), g, 0.45 + Math.random() * 0.35, kind, col, 0.7 + Math.random() * 0.6); } }
  const gained = s => { s.gained = s.helpAt = s.t; s.help = null; };
  function heard(s, n) {
    const { w } = s, h = w.hero, x = n.i === undefined ? h.px + 0.5 : xOf(n.i) + 0.5, y = n.i === undefined ? h.py + 0.5 : yOf(n.i) + 0.5, what = n.what, seen = n.g && n.g.py > s.cam - 1 && n.g.py < s.cam + s.rows;
    if (what === 'pot') { sound(s, 'drop'); sound(s, 'fizz'); s.pulse = 0.5; s.help = null; s.helpAt = s.t; if (s.pots = (s.pots || 0) + 1, s.pots <= 3) say(s, 'bomb', 0, true); else say(s, 'bomb', 14); const pot = n.pot; later(s, s.pots <= 3 ? 0.85 : 1.1, () => { if (w.pots.includes(pot) && w.when[h.path.length ? h.path[h.path.length - 1] : h.to] < Infinity) say(s, 'run', s.level === 1 ? 2 : 6, true); }); }
    else if (what === 'cant') { s.buttonShake = s.t; if (s.t - (s.nopeAt || 0) > 0.4) { s.nopeAt = s.t; sound(s, 'nope'); } }
    else if (what === 'boom') {
      const cold = n.kind === CRYSTAL; s.booms.push({ t: s.t, cells: n.cells, i: n.i, cold }); s.shake = min(1, s.shake + 0.55); sound(s, n.kind === 'crack' ? 'crumble' : cold ? 'zing' : n.chain > 1 || n.reach > 2 ? 'bigBoom' : 'boom'); if (cold) sound(s, 'boom');
      spray(s, x, y, 8, 'spark', cold ? '#d9fbff' : '#ffe27a', 4.5, 3); for (let k = 0; k < (s.plain ? 1 : 3); k++) bit(s, x + (Math.random() - 0.5) * 0.6, y, (Math.random() - 0.5) * 0.6, -0.9 - Math.random() * 0.5, 0, 1, 'smoke', '', 1.3);
      if (n.chain >= 3) say(s, 'big', 4, true); else if (n.kind === 'pot') { s.boomsSeen++; later(s, 0.28, () => { if (w.chain < 3 && s.t - (s.saidAt.ouch ?? -9) > 1) say(s, 'boom', s.boomsSeen <= 3 ? 0 : 9); }); } if (n.broke) gained(s);
    } else if (what === 'crumble') { if (s.t - (s.crumbled || 0) > 0.08) { s.crumbled = s.t; sound(s, 'crumble'); } spray(s, x, y, 8, 'chip', CHIPS[zoneOf(s.m, yOf(n.i)).look], 3.2); }
    else if (what === 'found') later(s, 0.2, () => spray(s, x, y, 5, 'spark', '#fff3b0', 1.8, 0));
    else if (what === 'take') {
      const { kind, col } = n.q; gained(s); if (kind === 'gem') { flyGem(s, col, h.px + 0.5, h.py); say(s, 'gem', 9); return; }
      sound(s, kind === 'heart' ? 'heart' : 'gift'); spray(s, h.px + 0.5, h.py + 0.1, 10, 'spark', '#ffe27a', 2.6, 0); s.cheer = s.t; s.grown = { kind, t: s.t }; say(s, kind === 'bombs' && h.pots > 2 ? 'more' : kind, 0, true);
    } else if (what === 'ouch') { sound(s, 'ouch'); say(s, 'ouch', 1.2, true); s.hurt = s.t; s.shake = min(1, s.shake + 0.3); spray(s, h.px + 0.5, h.py, 5, 'spark', '#fff', 2.5, 4); if (n.faint) later(s, 0.9, () => sound(s, 'poof')); }
    else if (what === 'popped') { sound(s, 'click'); spray(s, h.px + 0.5, h.py + 0.1, 12, 'spark', '#bdefff', 3.2, 0); }
    else if (what === 'again') { sound(s, 'heart'); say(s, 'again', 0, true); follow(s, 0.5); }
    else if (what === 'warn') { if (seen) { sound(s, 'rumble'); say(s, 'goblin', 7, true); } } else if (what === 'out') { if (seen) sound(s, 'giggle'); spray(s, n.g.px + 0.5, n.g.py + 0.6, 7, 'chip', '#8d6449', 2.5); }
    else if (what === 'spot') { if (seen) { sound(s, 'giggle'); say(s, 'run', 8, true); } }
    else if (what === 'poof') { sound(s, 'poof'); for (let k = 0; k < 5; k++) bit(s, n.g.px + 0.5 + (Math.random() - 0.5) * 0.6, n.g.py + 0.3, (Math.random() - 0.5) * 1.4, -0.6, 0, 0.7, 'smoke', '', 1.2); spray(s, n.g.px + 0.5, n.g.py + 0.3, 6, 'spark', '#ffe27a', 3); later(s, 0.3, () => say(s, 'bye', 5, true)); gained(s); }
    else if (what === 'bonk') { sound(s, 'click'); spray(s, n.g.px + 0.5, n.g.py, 8, 'spark', '#ffe27a', 3); } else if (what === 'snuff') { sound(s, 'poof'); say(s, 'snuff', 6, true); for (let k = 0; k < 3; k++) bit(s, x, y - 0.2, (Math.random() - 0.5) * 0.8, -0.8, 0, 0.9, 'smoke', '', 1); }
    else if (what === 'puff') { sound(s, 'poof'); s.shows.push({ kind: 'spores', x, y, t: s.t, secs: 1.6 }); } else if (what === 'sleep') { if (seen) say(s, 'sleepy', 6, true); } else if (what === 'setoff') { if (n.kind === BARREL) sound(s, 'fizz'); }
    else if (what === 'bats') { sound(s, 'flap'); s.shows.push({ kind: 'bats', x, y, t: s.t, secs: 2.2 }); later(s, 0.5, () => say(s, 'bats', 0, true)); } else if (what === 'mole') { s.shows.push({ kind: 'mole', x, y, t: s.t, secs: 3 }); later(s, 0.6, () => { sound(s, 'squeak'); say(s, 'mole', 0, true); }); }
    else if (what === 'fire') { sound(s, 'flame'); gained(s); spray(s, x, y - 0.3, 10, 'spark', '#ffb347', 2.6, -1); later(s, 0.45, () => say(s, 'fire', 0, true)); } else if (what === 'door') { s.doorAt = s.t; s.shake = 1; sound(s, 'door'); later(s, 1.2, () => say(s, 'open', 0, true)); }
    else if (what === 'gate') { s.shows.push({ kind: 'gate', x, y, t: s.t, secs: 0.5 }); sound(s, 'click'); sound(s, 'gift'); say(s, 'open', 0, true); gained(s); }
    else if (what === 'camp') { sound(s, n.healed ? 'heart' : 'flame'); say(s, 'camp', 0, true); gained(s); spray(s, xOf(n.c.lamp) + 0.7, yOf(n.c.lamp) + 0.1, 8, 'spark', '#ffe27a', 2, 0); }
    else if (what === 'cart') { sound(s, 'squeak'); say(s, 'cart', 0, true); gained(s); } else if (what === 'cartEnd') sound(s, 'drop'); else if (what === 'roll') sound(s, 'whoosh');
    else if (what === 'wall') say(s, 'wall', 0, true);
    else if (what === 'stack') {
      const { wall, pot, rest } = n, others = wall.set.length + wall.used.length > 1, all = wall.cells.length; s.help = null; s.helpAt = s.wallAt = s.t; s.threw = (s.threw || 0) + 1; s.cheer = s.t - 0.45; sound(s, 'whoosh'); say(s, (others ? 'and' : 'n') + pot.size, 0, true);
      const slot = trayBox(s, wall).at(wall.sizes.indexOf(pot.size)); Object.assign(pot, s.letGo || { x: slot[0], y: slot[1] }); for (let k = 0; k < pot.size; k++) later(s, 0.35 + k * 0.17, () => sound(s, pot.first + k < all ? 'count' + (pot.first + k) : 'nope')); if (!rest && others) later(s, 0.9, () => say(s, 'n' + all, 0, true));
    } else if (what === 'spare') s.spareAt = s.t + 0.5;
    else if (what === 'slabs') { const mid = n.cells[n.cells.length >> 1]; s.booms.push({ t: s.t, cells: n.cells, i: mid }); s.shake = min(1, s.shake + 0.5); sound(s, n.pot.size > 2 ? 'bigBoom' : 'boom'); sound(s, 'crumble'); for (const i of n.cells) { spray(s, xOf(i) + 0.5, yOf(i) + 0.3, 5, 'chip', '#aeb8ca', 3.4); bit(s, xOf(i) + 0.5, yOf(i) + 0.3, (Math.random() - 0.5) * 0.6, -0.9, 0, 1, 'smoke', '', 1.3); } gained(s); s.wallAt = s.wallGain = s.t; }
    else if (what === 'over') { const { wall } = n, i = frontOf(wall), gap = 0.8 + apart(i, h.to), X = xOf(i) + 0.5, Y = yOf(i) + 0.3; wall.shook = s.t; sound(s, 'poof'); sound(s, 'boom'); s.shake = min(1, s.shake + 0.3); s.booms.push({ t: s.t, cells: [i], i }); for (let k = 0; k < (s.plain ? 6 : 16); k++)   // it all comes back down the tunnel at him
        bit(s, X + wall.dir * (0.4 - Math.random() * 0.3), Y + (Math.random() - 0.5) * 0.5, -wall.dir * Math.random() * gap * 1.5, -0.2 - Math.random() * 0.4, 0, 0.9, 'smoke', '', 1.2 + Math.random() * 0.6); s.wallAt = s.t; say(s, 'over', 0, true); }
    else if (what === 'left') later(s, 0.45, () => say(s, 'left' + n.wall.left, 0, true)); else if (what === 'through') { later(s, 0.35, () => { sound(s, 'gift'); s.cheer = s.t; for (const i of n.wall.cells) spray(s, xOf(i) + 0.5, yOf(i) + 0.5, 3, 'spark', '#ffe27a', 2, 0); }); }
    else if (what === 'chest') { s.fingers.clear(); s.steer = s.grab = null; s.help = null; s.button.classList.remove('blastCalls'); s.feast = { t: 0, n: 0, at: 0, rows: [] }; }
  }
  // off to the shelf at the left edge, where it lines up with the others
  function flyGem(s, col, x, y) { const slot = s.onShelf.length + s.flying.length; sound(s, 'gem'); s.flying.push({ col, t: s.t, secs: 0.55, p: 0, x, y, slot, then: () => { s.onShelf.push(col); hud(s); } }); }

  /* ---------- fingers ----------
     One finger leads him, and another coming down doesn't change that unless the first has been lying still (a resting thumb or palm). */
  const put = (s, f, e) => { f.x = e.clientX - s.box.left; f.y = e.clientY - s.box.top; return f; };
  function squareAt(s, f) {   // the one it's on, or the nearest beside it that isn't mountain
    const px = f.x / s.u - MARGIN, py = f.y / s.u + s.cam, x = max(0, min(C - 1, floor(px))), y = max(0, min(s.m.R - 1, floor(py))); let best = y * C + x, score = 9;
    for (let j = max(0, y - 1); j <= min(s.m.R - 1, y + 1); j++) for (let i = max(0, x - 1); i <= min(C - 1, x + 1); i++) { if (s.w.cell[j * C + i] === HARD) continue; const q = (i === x && j === y ? 0 : 0.5) + Math.hypot(px - i - 0.5, py - j - 0.5); if (q < score) { score = q; best = j * C + i; } } return best;
  }
  /* The tray: the crate's pots, big, over the wall he's standing at. A tap throws one on; or it can be dragged to the wall. */
  const trayWall = s => { const { w } = s, h = w.hero, q = s.feast ? null : wallHere(w); return q && !q.going && w.t >= q.calm && h.to === h.i && !h.path.length ? q : null; };
  function trayBox(s, q) { const gap = 1.5, W = q.sizes.length * gap + 0.3, x = clamp(xOf(q.stand) + 0.5 + q.dir * (W / 2 - 1.1) - W / 2, 0, C - W), y = yOf(q.stand) - 3.25; return { x, y, W, H: 2.05, big: min(1, 0.86 / (max(...q.sizes) * RING + 0.35)), at: k => [x + 0.15 + gap * (k + 0.5), y + 1.86] }; }
  // the pot under a finger, or the nearest along the tray; -1 if it's nowhere near
  function trayAt(s, f) { const q = trayWall(s); if (!q) return -1; const b = trayBox(s, q), x = f.x / s.u - MARGIN - b.x, y = f.y / s.u + s.cam - b.y; return x < -0.35 || x > b.W + 0.35 || y < -0.35 || y > b.H + 0.3 ? -1 : clamp(floor((x - 0.15) / 1.5), 0, q.sizes.length - 1); }
  function letGo(s, f) {
    const { grab } = s, q = grab.wall, x = f.x / s.u - MARGIN, y = f.y / s.u + s.cam, row = yOf(q.stand); s.grab = null; if (st !== s || trayWall(s) !== q) return;
    const ends = [xOf(q.crate), xOf(q.cells[q.cells.length - 1])], near = y > row - 1.6 && y < row + 2.2 && x > min(...ends) - 1 && x < max(...ends) + 2; if (trayAt(s, f) < 0 && !near) { sound(s, 'nope'); return; }   // let go of somewhere else: back in the crate
    s.letGo = grab.out ? { x, y: y + 0.3 } : null; setStack(s.w, q, grab.size);
  }
  function down(s, e) {
    e.preventDefault(); if (st !== s || s.paused || s.mode !== 'play') return; s.touched = s.t; if (!s.fingers.size) s.box = s.cv.getBoundingClientRect(); const f = put(s, { id: e.pointerId, at: s.t, moved: s.t, square: -1 }, e); f.x0 = f.sx = f.x; f.y0 = f.sy = f.y; s.fingers.set(f.id, f); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (s.feast) { spray(s, f.x / s.u - MARGIN, f.y / s.u + s.cam, 8, 'spark', '#ffe27a', 3, 0); sound(s, 'gem'); return; }
    const k = trayAt(s, f); if (k >= 0) { if (!s.grab) { const q = trayWall(s); s.grab = { f, wall: q, size: q.sizes[k], out: false }; } return; }
    const old = s.steer; if (old && !(s.t - old.moved > 0.5)) return; s.steer = f; lead(s, f, true);
  }
  function lead(s, f, first) {
    const i = squareAt(s, f), w = s.w; if (!first && i === f.square) return; f.square = i;
    if (first) { const px = f.x / s.u - MARGIN - 0.5, py = f.y / s.u + s.cam - 0.5, pot = w.pots.find(q => Math.hypot(q.px - px, q.py - py) < 0.75); if (pot && rollPot(w, pot)) return; }
    const to = goTo(w, i); if (to >= 0) s.mark = { i: to, t: s.t }; if (first && breakable(w.cell[i])) s.tapped = { i, t: s.t };
  }
  function moved(s, e) {
    const f = s.fingers.get(e.pointerId); if (!f || st !== s) return; put(s, f, e); if (Math.hypot(f.x - f.x0, f.y - f.y0) > 8) { f.x0 = f.x; f.y0 = f.y; f.moved = s.t; s.touched = s.t; } if (s.feast) return; if (s.grab && s.grab.f === f) { s.grab.out = s.grab.out || Math.hypot(f.x - f.sx, f.y - f.sy) > s.u * 0.3; return; }
    if (s.steer !== f && f.moved === s.t && (!s.steer || s.t - s.steer.moved > 0.5)) s.steer = f; if (s.steer === f) lead(s, f, false);
  }
  function up(s, e) { const f = s.fingers.get(e.pointerId); s.fingers.delete(e.pointerId); if (f && s.grab && s.grab.f === f) { if (e.type === 'pointerup') { put(s, f, e); letGo(s, f); } else s.grab = null; return; } if (f && s.steer === f) s.steer = null; }
  function press(s, e) { e.preventDefault(); if (st !== s || s.paused || s.mode !== 'play' || s.feast) return; s.touched = s.t; s.button.classList.add('blastPressed'); if (trayWall(s)) s.trayHop = s.t; dropPot(s.w); hud(s); }

  /* ---------- help when nothing much is happening ---------- */
  function showHelp(s, secs) { const q = nextThing(s.w, true); if (q) { s.help = { ...q, until: s.t + secs }; s.helpAt = s.t; } return q; }
  function helpOut(s) {
    const w = s.w, h = w.hero, first = s.level === 1 && w.count.booms < 2; if (s.help && (s.t > s.help.until || (s.help.wall && s.help.wall !== trayWall(s)))) s.help = null;
    const call = s.o.hint !== false && !w.pots.length && !potStop(w) && h.to === h.i && !h.path.length && (first || !!s.help) && [0, 1, 2, 3].some(d => { const j = next(h.i, d, w.N); return j >= 0 && (breakable(w.cell[j]) || (w.cell[j] === FIRE && !w.lit.has(j))); }); if (call !== s.calls) { s.calls = call; s.button.classList.toggle('blastCalls', call); }
    // at a wall: a hand shows the first one of all after a few seconds; later on, after 20 seconds with no pot put down, or 45 with no slab gone
    const wall = trayWall(s); if (wall !== s.wallWas) { if (wall && s.wallSeen !== wall) { s.wallSeen = wall; s.wallGain = s.t; } s.wallWas = wall; s.wallAt = s.t; }
    if (wall) { if (s.o.hint !== false && !s.help && !s.grab && (s.t - s.wallAt > (s.threw ? 20 : 4) || s.t - s.wallGain > 45)) { showHelp(s, 12); s.wallAt = s.wallGain = s.t; } return; }
    if (s.o.hint === false || s.help || h.state !== 'on' || w.pots.length || s.t - s.helpAt < 12) return; if (s.t - s.touched < 20 && s.t - s.gained < 40) return;   // nobody touching it, or touching it a lot and getting nowhere
    const q = showHelp(s, 9); s.helpAt = s.t; if (q && q.bomb >= 0) say(s, 'bomb', 8);
  }

  /* ---------- the end: the chest, the gems in a row, counted ---------- */
  const rowAt = (s, k) => { const gap = min(1.24, (C - 0.4) / GEMS); return { x: C / 2 + (k - (GEMS - 1) / 2) * gap, y: s.cam + s.rows * 0.62 }; };
  function feast(s, dt) {
    const f = s.feast, was = f.t; f.t += dt; const at = secs => was < secs && f.t >= secs, x = xOf(s.m.chest) + 0.5, y = yOf(s.m.chest) + 0.4; follow(s, dt); s.w.hero.ph = 0;
    if (at(0.5)) { f.open = true; sound(s, 'door'); say(s, 'treasure', 0, true); spray(s, x, y, 14, 'spark', '#ffe27a', 4, 2); } if (at(1)) { sound(s, 'pour'); sound(s, 'win'); }
    if (f.t > 1 && f.t < 3.2 && s.t - (f.pour || 0) > 0.05) { f.pour = s.t; bit(s, x + (Math.random() - 0.5) * 0.6, y - 0.1, (Math.random() - 0.5) * 7, -3.5 - Math.random() * 3.5, 9, 1.3, 'gem', floor(Math.random() * 6), 0.8); }
    if (at(2.4)) f.row = s.w.gems.slice(0, GEMS); if (!f.row) return;
    if (f.row.length < GEMS && f.t > 2.6 + 0.16 * (f.added || 0)) { f.added = (f.added || 0) + 1; const col = (f.row.length * 5 + s.seed) % 6; f.row.push(col); s.onShelf.push(col); hud(s); sound(s, 'gem'); }   // the chest's gems fill up the row
    if (f.t < 4.1 || f.row.length < GEMS || (s.talking && f.t - f.at < 2.4)) return;
    if (f.n < GEMS) { if (f.t - f.at < 0.62) return; f.at = f.t; const q = rowAt(s, f.n); sound(s, 'count' + f.n); f.n++; say(s, 'n' + f.n); spray(s, q.x, q.y, 6, 'spark', '#fff3b0', 2.4, 0); return; }
    if (!f.end) { if (f.t - f.at < 0.8) return; f.end = f.at = f.t; say(s, 'all', 0, true); sound(s, 'win'); for (let k = 0; k < GEMS; k++) { const q = rowAt(s, k); spray(s, q.x, q.y, 4, 'spark', '#ffe27a', 3, 1); } return; }
    if (f.t - f.end > 2.3) { const { w } = s, done = s.o.onDone, r = { tries: 1, gems: GEMS, booms: w.count.booms, goblins: w.count.goblins, rests: w.count.rests, ms: round(performance.now() - s.began) }; stop(); done && done(r); }
  }

  /* ---------- one picture ---------- */
  let G, KK, CAM;   // the canvas, dots to a square, and the row at the top: set by draw
  function show(a, x, y, big = 1, flip = false, turn = 0, tall = big) {
    const px = (x + MARGIN) * KK, py = (y - CAM) * KK;
    if (big === 1 && tall === 1 && !flip && !turn) { G.drawImage(a.cv, round(px - a.ox * KK), round(py - a.oy * KK)); return; }
    G.save(); G.translate(px, py); if (turn) G.rotate(turn); G.scale(flip ? -big : big, tall); G.drawImage(a.cv, -a.ox * KK, -a.oy * KK); G.restore();
  }
  const faded = (al, fn) => { G.globalAlpha = al; fn(); G.globalAlpha = 1; };
  function draw(s) {
    G = s.c; KK = s.K; const r = s.coarse; G.setTransform(r, 0, 0, r, 0, 0);
    if (s.mode === 'intro') { drawIntro(s); return; }
    const { w, m, t } = s, { cell } = w, h = w.hero, jolt = s.shake > 0 ? sin(t * 70) * s.shake * 0.05 : 0; CAM = round((s.cam + jolt) * KK) / KK; const y0 = max(0, floor(CAM) - 1), y1 = min(m.R, Math.ceil(CAM + s.rows) + 1);
    for (let k = max(0, floor((CAM + AIR) / STRIP)); k < s.strips.length && k * STRIP - AIR < CAM + s.rows; k++) G.drawImage(strip(s, k).cv, 0, round((k * STRIP - AIR - CAM) * KK));
    const inView = y => y > y0 - 1 && y < y1;
    // the squares a blast will reach, and when he's in it, the nearest place it won't
    if (w.pots.length || w.due.length) {
      const k = 0.5 + 0.5 * sin(s.pulse * TAU - PI / 2), a = art(s, 'mark', 1, 1, 0.5, 0.5, c => { box(c, -0.47, -0.45, 0.94, 0.9, 0.17, '#a81f1a'); box(c, -0.43, -0.41, 0.86, 0.82, 0.14, '#ff4a2a'); box(c, -0.31, -0.29, 0.62, 0.58, 0.1, '#ffcf5a'); blob(c, [-0.14, 0.18, -0.2, -0.02, -0.05, 0, 0, -0.24, 0.13, -0.05, 0.19, 0.06, 0.12, 0.19], '#ff4a2a'); });
      G.globalAlpha = 0.5 + 0.45 * k; for (let i = y0 * C; i < y1 * C; i++) if (w.when[i] < Infinity && cell[i] === FLOOR) show(a, xOf(i) + 0.5, yOf(i) + 0.56, 0.93 + 0.07 * k); G.globalAlpha = 1;
      if (h.state === 'on' && w.when[h.to] < Infinity && (s.level === 1 || w.count.booms < 3)) { if (s.refugeFor !== h.to || s.refugeIs === undefined) { s.refugeFor = h.to; s.refugeIs = refuge(w); } if (s.refugeIs >= 0) { const q = art(s, 'refuge', 1.1, 1.1, 0.55, 0.55, c => { oval(c, 0, 0, 0.44, 0.4, 'rgba(120,235,110,.55)'); c.strokeStyle = '#2e9b3c'; c.lineWidth = 0.06; c.beginPath(); c.ellipse(0, 0, 0.44, 0.4, 0, 0, TAU); c.stroke(); for (const [x, y] of [[-0.13, 0.06], [0.13, -0.06]]) { oval(c, x, y, 0.085, 0.13, '#fff', 0.025); oval(c, x, y - 0.18, 0.06, 0.045, '#fff', 0.025); } }); show(q, xOf(s.refugeIs) + 0.5, yOf(s.refugeIs) + 0.55, 1 + 0.1 * sin(t * 9)); } } else s.refugeIs = undefined;
    }
    if (s.mark && t - s.mark.t < 0.45) { const k = (t - s.mark.t) / 0.45; faded(1 - k, () => show(art(s, 'ring', 1.2, 1.2, 0.6, 0.6, c => { c.strokeStyle = '#fff'; c.lineWidth = 0.07; c.beginPath(); c.ellipse(0, 0, 0.42, 0.36, 0, 0, TAU); c.stroke(); }), xOf(s.mark.i) + 0.5, yOf(s.mark.i) + 0.6, 0.5 + k * 0.5)); }
    for (const q of w.walls) for (const pot of q.used) for (let k = 0; k < pot.size; k++) { const i = q.cells[pot.first + k]; if (inView(yOf(i))) show(art(s, 'print' + pot.size, 1, 0.9, 0.5, 0.45, c => { box(c, -0.4, -0.3, 0.8, 0.62, 0.12, STACK[pot.size] + 'a0'); oval(c, 0, 0, 0.13, 0.12, 'rgba(255,255,255,.85)'); }), xOf(i) + 0.5, yOf(i) + 0.6); }   // where slabs were, in the colours of the pots
    for (const q of w.hats) if (inView(q.py)) show(art(s, 'hat' + q.kind, 1.3, 0.9, 0.65, 0.65, c => drawHat(c, q.kind, 0, GOBLIN[q.kind].w)), q.px + 0.5, q.py + 0.74, 1, false, 0.3);
    for (const c of w.camps) if (c.lit && !s.plain && inView(c.top)) show(glowArt(s, '255,214,120'), xOf(c.lamp) + 0.7, yOf(c.lamp) + 0.25, 1.35 + 0.05 * sin(t * 5)); if (!s.plain) for (const i of w.lit) show(glowArt(s, '255,160,70'), xOf(i) + 0.5, yOf(i) + 0.3, 1.15 + 0.07 * sin(t * 7 + i));
    for (const g of w.goblins) if (g.state === 'warn' && inView(g.py)) show(art(s, 'eyes', 1.1, 1, 0.55, 0.45, c => drawBurrow(c, true)), g.px + 0.5 + sin(t * 45) * 0.025, g.py + 0.5, 1 + 0.06 * sin(t * 20));
    for (const q of w.items) if (inView(yOf(q.i))) { const age = w.t - q.t, hop = age < 0.45 ? sin(age / 0.45 * PI) * 0.45 : 0, x = xOf(q.i) + 0.5, y = yOf(q.i) + 0.5; if (age < 0.12) continue; show(art(s, 'shade', 0.8, 0.4, 0.4, 0.2, c => oval(c, 0, 0, 0.26, 0.09, 'rgba(25,12,20,.3)')), x, y + 0.36); if (q.kind !== 'gem' && !s.plain) show(glowArt(s, '255,240,150'), x, y, 0.55); show(q.kind === 'gem' ? gemArt(s, q.col) : giftArt(s, q.kind), x, y - hop + sin(t * 3 + q.i) * 0.05); }
    // rows from the back to the front, so whoever is nearer is drawn over whoever's behind
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < C; x++) {
        const i = y * C + x, k = cell[i]; if (k < SOFT || k >= SLAB) continue;
        if (breakable(k) || k === GATE) { const look = s.things[i] ? '' : zoneOf(m, y).look, wob = s.tapped && s.tapped.i === i && t - s.tapped.t < 0.4 ? sin((t - s.tapped.t) * 40) * 0.05 : 0, hot = w.when[i] < Infinity ? sin(t * 38 + i) * 0.014 : 0; show(s.things[i] || (s.things[i] = thingArt(s, k, look, k === SOFT ? floor(hash(x, y, 6) * 3) : 0)), x + 0.5 + wob + hot, y + 0.5); }
        else if (k === FIRE) { const lit = w.lit.has(i), f = lit ? floor(t * 8 + x) % 3 : 0; show(art(s, 'b' + lit + f, 1, 1.35, 0.5, 0.85, c => drawBrazier(c, lit, f)), x + 0.5, y + 0.45); } else if (k === CHEST) { const open = s.feast && s.feast.open; show(art(s, 'chest' + !!open, 1.4, 1.3, 0.7, 0.8, c => drawChest(c, open)), x + 0.5, y + 0.45, open ? 1.12 : 1 + 0.02 * sin(t * 3)); }
        else if (k === DOOR) show(doorArt(s), x + 0.5, y + 0.48);
      }
      if (y === 2 && s.doorAt !== undefined && t - s.doorAt < 1.2) { const k = (t - s.doorAt) / 1.2; G.save(); G.beginPath(); G.rect(0, 0, 99 * KK, (2.98 - CAM) * KK); G.clip(); show(doorArt(s), 6.5 + sin(t * 50) * 0.02, 2.48 + k * 1.6); G.restore(); }
      for (const q of w.walls) if (yOf(q.stand) === y) wallNow(s, q);
      for (const c of w.camps) if (yOf(c.lamp) === y) show(art(s, 'lamp' + c.lit, 0.9, 1.2, 0.35, 0.75, q => drawLamp(q, c.lit)), xOf(c.lamp) + 0.5, y + 0.35);
      const cart = w.cart; if (cart && h.state !== 'ride') { const i = cart.rails[cart.end ? cart.rails.length - 1 : 0]; if (yOf(i) === y) show(cartArt(s), xOf(i) + 0.5, y + 0.5); }
      for (const q of w.pots) if (round(q.py) === y && !under(q, h)) potNow(s, q);
      for (const g of w.goblins) if (round(g.py) === y && g.py > y0 - 1) goblinNow(s, g);
      if (round(h.py) === y) { heroNow(s); for (const q of w.pots) if (under(q, h)) potNow(s, q); }   // one at his feet is in front of her
    }
    for (const q of s.shows) showNow(s, q);
    for (const b of s.booms) { const k = t - b.t, f = k < 0.07 ? 0 : k < 0.24 ? 1 : k < 0.38 ? 2 : 3; G.globalAlpha = f === 3 ? max(0, (0.62 - k) / 0.24) : 1; for (const i of b.cells) { if (!inView(yOf(i))) continue; const far = apart(i, b.i); if (k < far * 0.018) continue; show(flameArt(s, f, b.cold ? 1 : 0), xOf(i) + 0.5, yOf(i) + 0.45, i === b.i ? 1.15 : 1, false, hash(i, 1) * 3 + k); } G.globalAlpha = 1; }
    for (const b of s.bits) if (b.life > 0) { const k = b.life / b.all; G.globalAlpha = b.kind === 'smoke' ? k * 0.9 : min(1, k * 2.5); show(b.kind === 'spark' ? sparkArt(s, b.col) : b.kind === 'chip' ? chipArt(s, b.col) : b.kind === 'gem' ? gemArt(s, b.col) : smokeArt(s), b.x, b.y, b.size * (b.kind === 'smoke' ? 1.6 - k * 0.8 : 0.6 + k * 0.4)); } G.globalAlpha = 1;
    trayNow(s); if (s.help) helpNow(s);
    for (const f of s.flying) { const k = f.p * f.p * (3 - 2 * f.p), y = CAM + (s.H - slotY(s, f.slot)) / s.u; show(gemArt(s, f.col), f.x + (-0.6 - f.x) * k, f.y + (y - f.y) * k - sin(k * PI) * 0.8, 1.15); }
    if (s.grown && t - s.grown.t < 1.5) { const k = t - s.grown.t; show(giftArt(s, s.grown.kind), h.px + 0.5, h.py - 0.75 - min(1, k * 4) * 0.35, min(1.5, 0.6 + k * 4) * (k > 1.25 ? (1.5 - k) * 4 : 1)); }
    if (s.feast && s.feast.row) { const f = s.feast, q = rowAt(s, 0); faded(0.6, () => { G.fillStyle = '#2b1a22'; G.fillRect(0, (q.y - 1 - CAM) * KK, 99 * KK, 2 * KK); }); f.row.forEach((col, k) => { const p = rowAt(s, k), on = k < f.n, now = k === f.n - 1 ? max(0, 1 - (f.t - f.at) * 2.5) : 0, dance = f.end ? sin(t * 8 + k * 0.7) * 0.14 : 0; show(gemArt(s, col), p.x, p.y - now * 0.35 + dance, (on ? 1.75 : 1.35) + now * 0.5); }); }
    if (h.state === 'faint' && h.t > 0.8) iris(s, 1 - min(1, (h.t - 0.8) * 1.3)); else if (h.state === 'wake') iris(s, min(1, h.t * 1.6)); else if (s.iris < 1) iris(s, s.iris);
  }
  /* A wall: the crate, the slabs still standing, and the pots on top of them. Under each pot's slabs is a bracket in its colour with the
     number, and under those with no pot yet a pale one */
  function wallNow(s, q) {
    const { w, t } = s, y = yOf(q.stand), n = q.cells.length, from = gone(q), shook = q.shook !== undefined ? max(0, 1 - (t - q.shook) / 0.9) : 0; show(art(s, 'crate' + q.sizes, 1.1, 1.5, 0.55, 1, c => drawCrate(c, q.sizes)), xOf(q.crate) + 0.5, y + 0.5);
    const owner = new Map(); let next0 = from; for (const pot of q.set) { const lands = w.t - pot.t - 0.35; for (let k = 0; k < pot.size; k++) if (lands > k * 0.17) owner.set(pot.first + k, [pot, lands - k * 0.17]); if (lands > 0) next0 = pot.first + pot.size; }
    for (let k = n - 1; k >= from; k--) { const on = owner.get(k), pop = on ? max(0, 1 - on[1] * 5) : 0; show(slabArt(s, on ? on[0].size : 0), xOf(q.cells[k]) + 0.5, y + 0.5, 1 + pop * 0.12, false, shook * sin(t * 30 + k) * 0.13); }
    const bracket = (a, b, col, count) => { const x0 = min(xOf(q.cells[a]), xOf(q.cells[b])) + 0.12, x1 = max(xOf(q.cells[a]), xOf(q.cells[b])) + 0.88, l = x1 - x0; show(art(s, 'span' + col + count + (b - a), l + 0.2, 0.75, l / 2 + 0.1, 0.1, c => { c.lineCap = c.lineJoin = 'round'; for (const [k, v] of [[INK, 0.12], [col, 0.065]]) line(c, k, v, -l / 2, 0, -l / 2, 0.12, l / 2, 0.12, l / 2, 0); oval(c, 0, 0.29, 0.25, 0.25, INK); oval(c, 0, 0.29, 0.21, 0.21, mix(col, INK, 0.35)); numeral(c, count, 0, 0.29, 0.34); }), (x0 + x1) / 2, y + 1.08); };
    if (wallHere(w) === q || q.set.length) { for (const pot of q.set) if (w.t - pot.t > 0.35 && pot.first < n) bracket(pot.first, min(n, pot.first + pot.size) - 1, STACK[pot.size], pot.size); if (next0 < n) bracket(next0, n - 1, '#e8e4da', n - next0); }
    for (const pot of q.set) {
      const p = min(1, (w.t - pot.t) / 0.35), last = min(n, pot.first + pot.size) - 1, X = (xOf(q.cells[min(n - 1, pot.first)]) + xOf(q.cells[last])) / 2 + 0.5, Y = y + 0.08, left = max(0, q.at - w.t), jig = p < 1 ? 0 : sin(t * (q.going ? 34 : 9)) * (q.going ? 0.05 : 0.025);
      show(stackArt(s, pot.size, q.going ? 1 : 0), pot.x + (X - pot.x) * p, pot.y + (Y - pot.y) * p - sin(p * PI) * 0.5, 0.7 - 0.26 * p, false, jig, 0.7 - 0.26 * p + (p < 1 ? 0 : 0.02 * sin(t * 12)));
      if (p === 1 && !s.plain && t - (pot.fizz || 0) > (left > 2 ? 0.12 : 0.05)) { pot.fizz = t; bit(s, X + 0.16, Y - pot.size * RING * 0.88 - 0.3, (Math.random() - 0.5) * 1.3, -0.6 - Math.random(), 2, 0.3, 'spark', '#ffe27a', 0.6); }
      // rings with no slab to go in
      for (let k = max(0, n - pot.first); k < pot.size; k++) { const age = w.t - pot.t - 0.35 - k * 0.17; if (age > 0) show(art(s, 'extra', 0.7, 0.7, 0.35, 0.35, c => { oval(c, 0, 0, 0.26, 0.26, '#ff5a3c', 0.045); oval(c, 0, 0, 0.1, 0.1, '#fff'); }), xOf(q.cells[n - 1]) + 0.5 + q.dir * (0.8 + (pot.first + k - n) * 0.55), y - 0.1 - abs(sin(age * 9)) * 0.25, min(1, age * 6)); }
    }
  }
  function trayNow(s) {
    const q = trayWall(s), { t, grab } = s; if (q && s.tray !== q) { s.tray = q; s.trayT = t; } if (!q) { s.tray = null; return; }
    const b = trayBox(s, q), n = q.sizes.length, age = t - s.trayT, up = min(1, age / 0.22), big = up < 1 ? 0.5 + up * 0.55 : 1 + max(0, 0.05 - (age - 0.22) * 0.3), hop = s.trayHop !== undefined ? max(0, 1 - (t - s.trayHop) / 0.5) : 0, cx = b.x + b.W / 2, foot = b.y + b.H, ox = xOf(q.crate) + 0.5 - cx;
    G.globalAlpha = up; show(art(s, 'tray' + n + ox, max(b.W, abs(ox) * 2) + 0.9, b.H + 1.1, max(b.W, abs(ox) * 2) / 2 + 0.45, b.H + 0.15, c => { c.lineCap = c.lineJoin = 'round'; const tip = clamp(ox, -b.W / 2 + 0.5, b.W / 2 - 0.5); shape(c, [tip - 0.3, -0.06, tip + (ox - tip) * 0.5, 0.5, tip + 0.3, -0.06], '#fff3d6', 0.06); box(c, -b.W / 2, -b.H, b.W, b.H, 0.28, '#fff3d6', 0.06); shape(c, [tip - 0.25, -0.1, tip + (ox - tip) * 0.45, 0.4, tip + 0.25, -0.1], '#fff3d6'); for (let k = 0; k < n; k++) box(c, -b.W / 2 + 0.22 + k * 1.5, -b.H + 0.14, 1.36, b.H - 0.28, 0.2, '#f0d9a8'); }), cx, foot, big);
    q.sizes.forEach((size, k) => { const [x, y] = b.at(k), held = grab && grab.size === size, fresh = k === 0 && size === 1 && s.spareAt !== undefined ? t - s.spareAt : 9; if (fresh < 0 || (held && grab.out)) return; const pop = fresh < 0.5 ? sin(fresh / 0.5 * PI) * 0.35 : 0, tip = s.help && s.help.wall === q && s.help.size === size ? abs(sin(t * 4)) * 0.1 : 0;
      show(stackArt(s, size, 0), x - 0.05, y - 0.06 - pop - hop * abs(sin(t * 18)) * 0.15 - tip - (held ? 0.14 : 0), big * b.big * (held ? 1.1 : 1), false, held ? 0 : sin(t * 2 + k) * 0.02); show(art(s, 'num' + size, 0.6, 0.6, 0.3, 0.3, c => { oval(c, 0, 0, 0.23, 0.23, mix(STACK[size], INK, 0.35), 0.035); numeral(c, size, 0, 0, 0.3); }), x + 0.46, y - 0.1, big); });
    G.globalAlpha = 1; if (grab && grab.out) show(stackArt(s, grab.size, 0), grab.f.x / s.u - MARGIN, grab.f.y / s.u + s.cam + 0.3, b.big);
  }
  const under = (q, h) => Math.hypot(q.px - h.px, q.py - h.py) < 0.5;
  function potNow(s, q) { const left = max(0, q.at - s.w.t) / q.fuse, k = 1 + (0.03 + 0.07 * (1 - left)) * sin(s.pulse * TAU), low = under(q, s.w.hero) ? 0.17 : 0; show(potArt(s, min(4, floor((1 - left) * 5)), q.power > 1), q.px + 0.5, q.py + 0.86 + low, k, false, q.roll >= 0 ? sin(q.p * TAU) * 0.35 : 0, 2 - k); }
  const doorArt = s => { const n = s.m.fires.length, lit = s.w.lit.size; return art(s, 'door' + lit, 1.9, 1.75, 0.95, 1.15, c => drawDoor(c, n, lit)); }, cartArt = s => art(s, 'cart', 1.2, 0.9, 0.6, 0.4, c => drawCart(c, true));
  function iris(s, k) { const W = s.viewW * s.q, H = s.H * s.q, h = s.w.hero; G.fillStyle = '#1a0f16'; G.beginPath(); G.rect(0, 0, W + 2, H + 2); G.arc((h.px + 0.5 + MARGIN) * KK, (h.py + 0.4 - CAM) * KK, max(0, k * k) * Math.hypot(W, H), 0, TAU, true); G.fill(); }
  function heroNow(s) {
    const { w, t } = s, h = w.hero, party = !!s.feast && s.feast.t > 0.5, cheer = party || (s.cheer !== undefined && t - s.cheer < 1), going = h.state === 'on' && (h.to !== h.i), boots = h.boots ? 1 : 0;
    let view = party ? 0 : h.dir === 1 ? 0 : h.dir === 3 ? 1 : 2, face = h.sooty > 0 ? 'sooty' : cheer ? 'happy' : h.state === 'faint' ? 'dizzy' : s.hurt !== undefined && t - s.hurt < 0.7 ? 'scared' : h.state === 'wake' ? 'blink' : t % 3.4 < 0.12 ? 'blink' : 'ok'; if (!going && (cheer || h.sooty > 0 || h.state === 'faint' || (h.state === 'on' && view === 1 && t - s.touched > 3))) view = 0;
    const ph = going ? floor(h.far * 7.5) % 6 : 0, hop = party ? abs(sin(t * 8)) * 0.16 : cheer ? abs(sin(t * 10)) * 0.13 : 0, x = h.px + 0.5, y = h.py + 0.84;
    if (h.safe > 0 && h.state === 'on' && !w.done && !h.sooty && floor(t * 11) % 2 && w.L.hearts) G.globalAlpha = 0.45;
    if (h.state === 'faint') { const k = min(1, h.t * 2.5); show(heroArt(s, 0, 0, 0, h.sooty ? 'sooty' : 'dizzy', boots), x, y - sin(k * PI) * 0.4, 1, false, k * 1.35); for (let q = 0; q < 3; q++) show(sparkArt(s, '#ffe27a'), x + cos(t * 5 + q * 2.1) * 0.35, y - 0.55 + sin(t * 5 + q * 2.1) * 0.12); return; }
    if (h.state === 'ride') { const bump = abs(sin(t * 22)) * 0.03; show(heroArt(s, h.dir === 2 || h.dir === 0 ? 2 : h.dir === 3 ? 1 : 0, 0, 0, 'happy', boots), x, y - 0.2 - bump, 0.95, h.dir === 2); show(cartArt(s), x, y - 0.32 - bump); return; }
    show(heroArt(s, view, ph, going ? 1 : 0, face, boots), x, y - hop, 1, view === 2 && h.dir === 2); G.globalAlpha = 1;
    if (w.key) show(giftArt(s, 'key'), x + 0.36, y - 0.3 - hop, 0.5); if (h.bubble) show(art(s, 'around', 1.5, 1.5, 0.75, 0.75, c => { oval(c, 0, 0, 0.66, 0.66, 'rgba(150,225,255,.12)'); c.strokeStyle = 'rgba(225,248,255,.9)'; c.lineWidth = 0.045; c.beginPath(); c.arc(0, 0, 0.66, 0, TAU); c.stroke(); oval(c, -0.28, -0.32, 0.15, 0.08, 'rgba(255,255,255,.85)', 0, -0.7); }), x, y - 0.42 - hop, 1 + 0.025 * sin(t * 4));
  }
  function goblinNow(s, g) {
    const { t } = s, x = g.px + 0.5, y = g.py + 0.84, k = g.state, run = g.to !== g.i && !['sleep', 'dizzy', 'alert', 'snuff', 'giggle'].includes(k) ? 1 : 0, ph = run ? floor(g.far * (k === 'chase' ? 7 : 6)) % 4 : 0, gem = !!g.gem; if (k === 'wait' || k === 'gone' || k === 'warn') return;
    if (k === 'poof') { const q = g.t / 1.3, way = g.id % 2 ? 1 : -1; faded(min(1, (1 - q) * 3), () => show(goblinArt(s, g.kind, 0, 0, 0, 'sooty', false, false), x + way * q * 2.2, y - 0.3 - sin(q * PI * 0.8) * 1.9, 1 - q * 0.45, false, way * q * 9)); return; }
    const scared = g.kind === 'sack' && s.w.heroFar[g.i] >= 0 && s.w.heroFar[g.i] <= 3, face = k === 'sleep' ? 'sleep' : k === 'dizzy' || scared ? 'scared' : 'mean', hop = k === 'alert' ? abs(sin(g.t * 9)) * 0.2 : k === 'giggle' ? abs(sin(t * 14)) * 0.08 : 0, hat = !(g.kind === 'boss' && g.hp < 2);
    show(goblinArt(s, g.kind, g.dir === 3 && run ? 1 : 0, ph, run, face, hat, gem), x, y - hop, 1, g.dir === 2, k === 'rest' && g.calm ? sin(t * 9) * 0.05 : 0);
    if (k === 'alert') show(art(s, 'shout', 0.5, 0.7, 0.25, 0.35, c => { box(c, -0.075, -0.3, 0.15, 0.36, 0.06, '#ff4a2a', 0.04); oval(c, 0, 0.19, 0.085, 0.085, '#ff4a2a', 0.04); }), x, y - 1.25 - hop); if (k === 'dizzy') for (let q = 0; q < 3; q++) show(sparkArt(s, '#ffe27a'), x + cos(t * 6 + q * 2.1) * 0.45, y - 0.95 + sin(t * 6 + q * 2.1) * 0.12);
    if (k === 'sleep') for (let q = 0; q < 2; q++) { const u = (t * 0.5 + q * 0.5) % 1; faded(1 - u, () => show(art(s, 'zed', 0.4, 0.4, 0.2, 0.2, c => { c.lineCap = c.lineJoin = 'round'; for (const [col, l] of [[INK, 0.11], ['#fff', 0.055]]) line(c, col, l, -0.1, -0.1, 0.1, -0.1, -0.1, 0.1, 0.1, 0.1); }), x + 0.25 + u * 0.25, y - 0.8 - u * 0.5, 0.6 + u * 0.6)); }
  }
  function showNow(s, q) {
    const k = (s.t - q.t) / q.secs, { t } = s;
    if (q.kind === 'bats') for (let n = 0; n < 5; n++) { const a = -PI / 2 + (n - 2) * 0.5, d = k * 7; show(art(s, 'bat' + (floor(t * 12 + n) % 2), 1, 0.7, 0.5, 0.35, c => drawBat(c, floor(t * 12 + n) % 2)), q.x + cos(a) * d + sin(t * 9 + n) * 0.15, q.y + sin(a) * d, 0.9 + k * 0.5); }
    if (q.kind === 'mole') { const up = min(1, k * 7, (1 - k) * 7); show(art(s, 'mole', 1, 1, 0.5, 0.55, drawMole), q.x + (k > 0.25 && k < 0.7 ? sin(t * 14) * 0.03 : 0), q.y + 0.1, 1, false, 0, max(0.02, up)); }
    if (q.kind === 'spores') for (let n = 0; n < 12; n++) { const a = n * 2.4, d = (0.5 + (n % 4) * 0.8) * min(1, k * 2.2); faded(max(0, 1 - k) * 0.85, () => show(art(s, 'spore', 0.7, 0.7, 0.35, 0.35, c => { oval(c, 0, 0, 0.33, 0.33, 'rgba(120,240,205,.4)'); oval(c, 0, 0, 0.17, 0.17, 'rgba(225,255,240,.9)'); }), q.x + cos(a) * d, q.y + sin(a) * d * 0.9 - k * 0.5, 0.8 + k)); }
    if (q.kind === 'gate') faded(1 - k, () => show(thingArt(s, GATE), q.x, q.y - k * 0.7));
  }
  // sparks along the way, and the rock to blow up glows with a pot over it
  function helpNow(s) {
    const { help, t } = s, all = help.path || [], n = all.length; for (let k = 0; k < min(n, 14); k++) { const a = (t * 1.4 - k * 0.14) % 1, i = all[k]; if (a < 0) continue; faded(max(0, sin(a * PI)), () => show(sparkArt(s, '#fff3b0'), xOf(i) + 0.5, yOf(i) + 0.55, 1.1)); }
    if (help.wall) { const b = trayBox(s, help.wall), k = help.wall.sizes.indexOf(help.size); if (k < 0) return; const [x, y] = b.at(k), dab = (t * 1.1) % 1, near = dab < 0.5 ? abs(sin(dab * TAU)) : 0; show(art(s, 'hand', 0.9, 1.4, 0.35, 0.15, drawHand), x + 0.12, y - 0.1 - near * 0.3, 1 - near * 0.06); return; }
    const mark = help.rock; if (mark === undefined || s.w.cell[mark] === FLOOR) return; const x = xOf(mark) + 0.5, y = yOf(mark) + 0.5, k = 0.5 + 0.5 * sin(t * 5); faded(0.35 + k * 0.5, () => show(glowArt(s, '255,236,120'), x, y, 0.75)); show(art(s, 'bubbleHelp', 1.1, 1.3, 0.55, 1.2, c => { c.lineJoin = 'round'; shape(c, [-0.12, -0.2, 0.12, -0.2, 0, 0], '#fffaf0', 0.05); oval(c, 0, -0.62, 0.46, 0.46, '#fffaf0', 0.04); shape(c, [-0.1, -0.24, 0.1, -0.24, 0, -0.04], '#fffaf0'); c.translate(0, -0.3); c.scale(0.82, 0.82); drawPot(c, 0, { bare: true }); }), x, y - 0.32 - k * 0.1);
  }
  function drawIntro(s) {
    const W = s.viewW * s.q, H = s.H * s.q, K = s.K, t = min(1, s.t / 1.7), cx = W / 2, by = H * 0.8, big = H / K / 4.6;
    const a = art(s, 'intro', W / K, H / K, 0, 0, c => { const w = W / K, h = H / K, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffb36b'); g.addColorStop(0.6, '#ffe0a3'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round'; oval(c, w * 0.79, h * 0.25, h * 0.09, h * 0.09, '#fff4cf'); const P = (...v) => v.map((q, i) => i % 2 ? q * h : w / 2 + q * h); blob(c, P(-1.1, 0.9, -0.8, 0.45, -0.5, 0.55, -0.35, 0.3, 0.3, 0.42, 0.7, 0.3, 1.1, 0.9), '#c98a6a'); shape(c, P(-0.72, 0.9, -0.5, 0.5, -0.36, 0.44, -0.2, 0.13, -0.06, 0.05, 0.1, 0.17, 0.22, 0.34, 0.4, 0.47, 0.7, 0.9), '#7d8c56', 0.06); shape(c, P(-0.2, 0.13, -0.06, 0.05, 0.1, 0.17, 0.05, 0.23, -0.02, 0.19, -0.1, 0.25), '#fdf5ea', 0.05); for (const [x, y] of [[-0.42, 0.6], [0.33, 0.56], [-0.3, 0.42], [0.2, 0.42]]) line(c, '#6a7a47', 0.08, w / 2 + x * h - 0.3, y * h, w / 2 + x * h, y * h - 0.15, w / 2 + x * h + 0.3, y * h); c.fillStyle = '#79a954'; c.fillRect(0, h * 0.8, w, h); blob(c, P(-0.1, 0.8, 0.1, 0.8, 0.5, 1.1, -0.5, 1.1), '#dfc394'); const mouth = P(-0.19, 0.84, -0.2, 0.62, -0.12, 0.5, 0.02, 0.47, 0.15, 0.53, 0.2, 0.66, 0.19, 0.84); blob(c, mouth, '#a5947c', 0.06); c.save(); c.beginPath(); c.rect(0, 0, w, h * 0.8); c.clip(); blob(c, P(-0.15, 0.88, -0.155, 0.64, -0.09, 0.545, 0.02, 0.52, 0.11, 0.56, 0.155, 0.67, 0.15, 0.88), '#22141d'); c.restore(); for (const x of [-0.75, -0.55, 0.52, 0.8]) { oval(c, w / 2 + x * h, h * 0.84, h * 0.075, h * 0.06, '#4f7d3e', 0.05); oval(c, w / 2 + x * h - 0.1, h * 0.825, h * 0.04, h * 0.025, '#74a351'); } });
    G.drawImage(a.cv, 0, 0); if (s.t > 0.5) { const blink = s.t % 1.1 < 0.1 ? 0.15 : 1; G.fillStyle = '#ffe96b'; for (const q of [-1, 1]) { G.beginPath(); G.ellipse(cx + H * (0.06 + q * 0.014), H * 0.63, H * 0.008, H * 0.01 * blink, 0, 0, TAU); G.fill(); } }
    const k = t < 0.72 ? t / 0.72 : 1, into = max(0, (t - 0.72) / 0.28), x = cx - W * 0.42 * (1 - k), z = big * (1 - into * 0.45) * K; G.globalAlpha = 1 - max(0, into - 0.7) * 3; G.save(); G.translate(x, by + H * 0.06 * (1 - into)); G.scale(z, z); if (into < 1) drawHero(G, { view: k < 1 ? 2 : 1, ph: s.t * 1.9 % 1, run: 1, face: 'ok' }); G.restore(); G.globalAlpha = 1;
  }

  /* ---------- the two sides: only painted when something on them changes ---------- */
  const slotY = (s, k) => s.H * 0.045 + (k + 0.5) * (s.H * 0.91 / GEMS);   // up from the bottom
  function rockWall(c, w, h, left) { c.fillStyle = '#4a3530'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = hash(x, y, left ? 31 : 32); blob(c, [x + k * 0.3, y + 0.2, x + 0.6, y + 0.05, x + 0.98, y + 0.4, x + 0.8, y + 0.92, x + 0.2, y + 0.85], k > 0.5 ? '#543d36' : '#402d29'); } const x = left ? w - 0.05 : 0.05; line(c, '#241612', 0.1, x, 0, x, h); }
  function hud(s) {
    const { w, q, K } = s, h = w.hero, U = s.u;
    const shelf = s.onShelf.join(); if (shelf !== s.shelfKey) { s.shelfKey = shelf; const c = s.shelf.getContext('2d'); c.setTransform(K, 0, 0, K, 0, 0); c.lineCap = c.lineJoin = 'round'; rockWall(c, LEFT + 0.05, s.rows, true); for (let k = 0; k < GEMS; k++) { const y = (s.H - slotY(s, k)) / U, r = min(0.37, s.rows * 0.91 / GEMS * 0.46); oval(c, LEFT / 2, y, r, r, '#2b1c1a'); c.strokeStyle = '#7a5a4c'; c.lineWidth = 0.04; c.beginPath(); c.arc(LEFT / 2, y, r, 0, TAU); c.stroke(); if (k < s.onShelf.length) { c.save(); c.translate(LEFT / 2, y); drawGem(c, s.onShelf[k], r * 1.5); c.restore(); } } }
    const row = max(0, min(s.m.R, h.py)), step = round(row * 2), side = [step, w.hearts, h.reach, h.pots, h.boots, h.power, h.roll, h.bubble, w.key, w.camps.filter(c => c.lit).length, w.pots.length, w.nap > 0, ...w.walls.map(q => q.left > 0)].join(); if (side !== s.panelKey) { s.panelKey = side; panel(s, row); }
    const why = potStop(w), rest = why === 'nap', face = (rest ? 'nap' : why === 'none' || why === 'here' ? 'wait' : why ? 'off' : 'go') + h.power; if (face !== s.faceKey) { s.faceKey = face; const c = s.face.getContext('2d'), n = s.face.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n); c.setTransform(n, 0, 0, n, 0, 0); c.lineCap = c.lineJoin = 'round'; const go = face.startsWith('go'); oval(c, 0.5, 0.53, 0.465, 0.455, '#2b1a22'); oval(c, 0.5, 0.5, 0.45, 0.44, go ? '#ffb52e' : '#8b7770'); oval(c, 0.5, 0.49, 0.395, 0.385, go ? '#ffe08a' : '#a8968e'); c.translate(0.5, 0.78); c.scale(0.86, 0.86); if (!go) c.globalAlpha = 0.6; drawPot(c, 0, { bare: true, strong: h.power > 1, sleep: rest }); c.globalAlpha = 1; if (go) star(c, 0.17, -0.8, 0.13, '#ff5a2a', 5, 0.45); }
  }
  // hearts, what he's picked up, and a picture of the mountain with him on it
  function panel(s, row) {
    const c = s.panel.getContext('2d'), { w, m, K } = s, h = w.hero, W = s.right / s.u; c.setTransform(K, 0, 0, K, 0, 0); c.lineCap = c.lineJoin = 'round'; rockWall(c, W + 0.05, s.rows, false); let y = 0.72;
    if (w.L.hearts) { for (let k = 0; k < 3; k++) heart(c, W / 2 + (k - 1) * 0.56, y, 0.25, k < w.hearts); y += 0.62; }
    const got = []; for (let k = w.L.reach; k < h.reach; k++) got.push('reach'); for (let k = 0; k < h.boots; k++) got.push('boots'); if (h.power > 1) got.push('power'); if (h.roll) got.push('roll'); if (h.bubble) got.push('bubble'); if (w.key) got.push('key');
    const foot = s.rows - s.size / s.u - 0.85, tall = foot - y - 0.1, mx = W * 0.33, mw = 0.42, at = r => y + 0.35 + (tall - 0.5) * r / m.R;
    box(c, mx - mw / 2 - 0.05, at(0) - 0.05, mw + 0.1, at(m.R) - at(0) + 0.1, 0.2, INK); m.zones.forEach((z, k) => { const first = z.top === 0, last = k === 0, end = last ? m.R : m.zones[k - 1].top - 1; box(c, mx - mw / 2, at(z.top - (first ? 0 : 1)), mw, at(end) - at(z.top - (first ? 0 : 1)), [first ? 0.17 : 0, first ? 0.17 : 0, last ? 0.17 : 0, last ? 0.17 : 0], LOOKS[z.look].floor); });
    for (const q of w.walls) if (q.main && q.left) { const r = at(yOf(q.stand) + 0.5); for (let k = 0; k < 3; k++) box(c, mx - 0.18 + k * 0.125, r - 0.07, 0.11, 0.15, 0.02, '#97a3b8', 0.024); }
    for (const k of w.camps) { const r = at(k.top + 1); oval(c, mx, r, 0.12, 0.12, k.lit ? '#ffe27a' : '#6a5a5a', 0.03); } c.save(); c.translate(mx, at(0) - 0.02); c.scale(0.5, 0.5); drawChest(c, false); c.restore();
    c.save(); c.translate(mx, at(row) + 0.5); c.scale(0.62, 0.62); c.translate(0, 0.09); c.beginPath(); c.rect(-0.6, -1.2, 1.2, 0.78); c.clip(); drawHero(c, { view: 0, ph: 0, run: 0, face: 'ok' }); c.restore();
    const size = min(0.3, tall / Math.max(7, got.length) * 0.44); got.forEach((kind, k) => { c.save(); c.translate(W * 0.75, at(m.R) - size - k * size * 2.2); drawGift(c, kind, size); c.restore(); });
    for (let k = 0; k < h.pots; k++) { c.save(); c.globalAlpha = k < h.pots - w.pots.length ? 1 : 0.3; c.translate(W / 2 + (k - (h.pots - 1) / 2) * 0.55, foot + 0.72); c.scale(0.72, 0.72); drawPot(c, 0, { bare: true, strong: h.power > 1 }); c.restore(); }
  }

  /* ---------- for tests: where a square is on the page, and the next thing a good player would do ---------- */
  const _screen = i => { const s = st, b = s.cv.getBoundingClientRect(); return [b.left + (xOf(i) + 0.5 + MARGIN) * s.u, b.top + (yOf(i) + 0.5 - s.cam) * s.u]; };
  // the pots in the tray now: { size, at: where on the page }
  const _tray = () => { const s = st, q = trayWall(s); if (!q) return []; const r = s.cv.getBoundingClientRect(), b = trayBox(s, q); return q.sizes.map((size, k) => { const [x, y] = b.at(k); return { size, at: [r.left + (x + MARGIN) * s.u, r.top + (y - 0.5 - s.cam) * s.u] }; }); };
  function _next() {
    const s = st; if (!s || s.feast) return null; if (s.mode !== 'play') return { wait: true }; const { w } = s, h = w.hero, aim = h.path.length ? h.path[h.path.length - 1] : h.to; if (h.state !== 'on') return { wait: true };
    if (w.when[aim] < Infinity) { const to = refuge(w); return to >= 0 && to !== aim ? { tap: _screen(to) } : { wait: true }; } if (h.path.length || h.to !== h.i || w.pots.length || w.due.length) return { wait: true };
    let q = nextThing(w, true); const aside = q && !q.wall ? sideTrip(w) : -1; if (aside >= 0) q = { to: aside, path: way(w.N, [h.to], i => i === aside, j => walkable(w, j) ? 1 : Infinity) };
    if (!q) return { wait: true }; if (q.wall) { const k = q.wall.sizes.indexOf(q.size); return k >= 0 && s.tray === q.wall ? { tap: _tray()[k].at, wall: q.size } : { wait: true }; } if (q.bomb >= 0 && q.bomb === h.i) return { bomb: true }; const route = q.path || []; let to = q.to; if (!route.length && q.bomb < 0) return { wait: true };
    for (const i of route) { const y = yOf(i) + 0.5 - s.cam; if (y > 0.6 && y < s.rows - 0.6) to = i; } const y = yOf(q.to) + 0.5 - s.cam; if (y > 0.6 && y < s.rows - 0.6) to = q.to; return { tap: _screen(to) };
  }
  window.BoomCave = { start, stop, pause, resume, LINES, _st: () => st, _step: ms => { const s = st; for (let left = ms; left > 0 && st === s; left -= 33) tick(s, min(33, left) / 1000); if (st === s) draw(s); }, _next, _screen, _tray, _rules: { wallHere, setStack, sideTrip, waysToMake, make, check, makeWorld, step, goTo, dropPot, rollPot, potStop, nextThing, refuge, predict, seeded, C, LEVELS } };
})();
