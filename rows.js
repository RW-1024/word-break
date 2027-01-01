/* Caterpillar Parade: soft garden creatures float down under leaf umbrellas. Fill a row and it comes alive: the creatures join up into a caterpillar
   with feet and a hat, it wiggles, and walks off to its own branch at the side. When every branch has one, they all turn into butterflies.
   - Nobody loses and nothing hurries. A piece can be dragged anywhere there's room, up as well as down, and a glowing shape shows where it will sit.
     So can any piece with nothing on top of it, on every level: then nothing is a mistake, and there's only one rule to learn.
   - It only floats down while nobody is touching, nothing is being celebrated and somebody has touched it lately.
   - Pieces are chosen so there's always a good place for the one that comes (offer, bestPlace). tools/rows-games.py proves a row can always be finished.
   - Too full: the lowest rows go off to bed, and everything comes down.
   - Two canvases: the back one holds whatever is still and is only touched up where something changes; the front one has what's moving, and isn't
     drawn at all when nothing is. Time is the game's own, so stop() stops everything; speech is handed over between frames (sayLater).
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   CaterpillarParade.start({ root, level, speed: 'slow' | 'normal', hint, sounds, seed, say(text), onDone({ tries, rows, pieces, level }) })
   .pause()   .resume()   .stop()      For tests: ._st()  ._step(ms)  ._stepOnly(ms)  ._next() what to do next  ._touch(kind, x, y, id)  ._rules */
(() => {
  'use strict';
  const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
  const LINES = { down: 'Down!', plop: 'Plop!', up: 'Up!', turn: 'Turn!', more: 'One more!', full: 'Full row!', wiggle: 'Wiggle wiggle!', red: 'All red!', yellow: 'All yellow!', green: 'All green!', blue: 'All blue!', purple: 'All purple!', rainbow: 'Rainbow!',
    egg: 'An egg!', hatch: 'Hello, baby!', bed: 'Night night!', fly: 'Butterflies!', bye: 'Bye bye!' };
  NUMBERS.forEach((word, i) => { LINES['n' + (i + 1)] = word + '!'; });
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, round } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }, back = t => { t = lim(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
  let st = null;

  /* ================= the rules: no drawing, no time. The game, its help and the checker all use these ================= */
  const TALL = 8, OVER = 5;             // rows on the board, and hidden ones above it that a piece can stick up into
  const COLOURS = ['red', 'yellow', 'green', 'blue', 'purple'];
  const LEVELS = { 1: { wide: 6, goal: 3, colours: 4, turning: false }, 2: { wide: 7, goal: 5, colours: 5, turning: true }, 3: { wide: 8, goal: 8, colours: 5, turning: true } };
  // the pieces, as squares [x, y] with y going down. from: the first level they're in. ways: the quarter turns they come in when they can't be turned
  const SHAPES = {
    dot: { from: 1, often: .7, ways: [0], cells: [[0, 0]] }, pair: { from: 1, often: 1.3, ways: [0, 1], cells: [[0, 0], [1, 0]] }, bean: { from: 1, often: 1.2, ways: [0, 1], cells: [[0, 0], [1, 0], [2, 0]] },
    elbow: { from: 1, often: 1.2, ways: [0, 1, 2, 3], cells: [[0, 0], [0, 1], [1, 1]] }, cushion: { from: 2, often: .9, ways: [0], cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    log: { from: 2, often: .7, ways: [0, 1], cells: [[0, 0], [1, 0], [2, 0], [3, 0]] }, hill: { from: 3, often: .9, ways: [0, 1, 2, 3], cells: [[1, 0], [0, 1], [1, 1], [2, 1]] } };
  const tidy = cells => { const x = min(...cells.map(c => c[0])), y = min(...cells.map(c => c[1])); return cells.map(c => [c[0] - x, c[1] - y]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const turned = (cells, n = 1) => { for (; n > 0; n--) cells = cells.map(([x, y]) => [-y, x]); return tidy(cells); };
  const wideOf = cells => 1 + max(...cells.map(c => c[0])), highOf = cells => 1 + max(...cells.map(c => c[1]));
  const sameCells = (a, b) => a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1]);
  const waysOf = cells => { const out = [cells]; for (let n = 1; n < 4; n++) { const c = turned(cells, n); if (!out.some(o => sameCells(o, c))) out.push(c); } return out; };

  const makeBoard = wide => ({ wide, grid: new Array(wide * (TALL + OVER)).fill(null), pieces: new Set() });
  const at = (B, x, y) => B.grid[(y + OVER) * B.wide + x];
  const inside = (B, x, y) => x >= 0 && x < B.wide && y < TALL && y >= -OVER;
  const fits = (B, cells, x, y) => cells.every(([a, b]) => inside(B, x + a, y + b) && !at(B, x + a, y + b));
  const dropTo = (B, cells, x, y) => { while (fits(B, cells, x, y + 1)) y++; return y; };
  function put(B, p, x, y) { p.x = x; p.y = y; for (const [a, b] of p.cells) B.grid[(y + b + OVER) * B.wide + x + a] = p; B.pieces.add(p); }
  function lift(B, p) { for (const [a, b] of p.cells) B.grid[(p.y + b + OVER) * B.wide + p.x + a] = null; B.pieces.delete(p); }
  const loose = (B, p) => p.cells.every(([a, b]) => { const over = p.y + b - 1 < -OVER ? null : at(B, p.x + a, p.y + b - 1); return !over || over === p; });   // nothing on top of it
  const missing = (B, y) => { const out = []; for (let x = 0; x < B.wide; x++) if (!at(B, x, y)) out.push(x); return out; };
  const fullRows = B => { const out = []; for (let y = -OVER; y < TALL; y++) if (!missing(B, y).length) out.push(y); return out; };
  const topOf = B => { for (let y = -OVER; y < TALL; y++) if (missing(B, y).length < B.wide) return y; return TALL; };
  /* Take whole rows out. What's left of a piece that was cut stays together only where it's still joined, as new pieces (copy makes them).
     Returns { taken: for each row, its squares in order { x, y, p }, fresh: the new pieces } */
  function takeRows(B, rows, copy = (p, cells) => ({ ...p, cells })) {
    const taken = rows.map(y => { const out = []; for (let x = 0; x < B.wide; x++) if (at(B, x, y)) out.push({ x, y, p: at(B, x, y) }); return out; }), cut = new Set(taken.flat().map(c => c.p)), fresh = [];
    for (const p of cut) {
      lift(B, p); const left = p.cells.filter(c => !rows.includes(p.y + c[1]));
      while (left.length) { const part = [left.shift()]; for (let i = 0; i < part.length; i++) for (let k = left.length - 1; k >= 0; k--) if (abs(left[k][0] - part[i][0]) + abs(left[k][1] - part[i][1]) === 1) part.push(...left.splice(k, 1)); const x = min(...part.map(c => c[0])), y = min(...part.map(c => c[1])), q = copy(p, tidy(part)); put(B, q, p.x + x, p.y + y); fresh.push(q); }
    }
    return { taken, fresh };
  }
  // everything with nothing under it comes down together, a square at a time. Returns how far each piece fell (Map)
  function settle(B) {
    const fell = new Map();
    for (let n = 0; n < 40; n++) {
      const held = new Set(); let more = true;
      while (more) { more = false; for (const p of B.pieces) if (!held.has(p) && p.cells.some(([a, b]) => { const y = p.y + b + 1; if (y >= TALL) return true; const q = at(B, p.x + a, y); return q && q !== p && held.has(q); })) { held.add(p); more = true; } }
      const falling = [...B.pieces].filter(p => !held.has(p)); if (!falling.length) break;
      for (const p of falling) lift(B, p); for (const p of falling) { put(B, p, p.x, p.y + 1); fell.set(p, (fell.get(p) || 0) + 1); }
    }
    return fell;
  }

  /* How good a place is: rows it finishes or nearly finishes, snug, low, and no gap left covered over. covers: how many gaps it would cover */
  function rate(B, cells, x, y) {
    let score = y * 3, covers = 0, full = 0; const rows = new Set(cells.map(c => y + c[1])), mine = (a, b) => cells.some(c => c[0] + x === a && c[1] + y === b);
    for (const r of rows) { const left = missing(B, r).filter(a => !mine(a, r)).length, f = 1 - left / B.wide; if (!left) { score += 40; full++; } else score += 16 * f * f; }
    for (const [a, b] of cells) {
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1]]) { const q = a + x + da, r = b + y + db; if (q < 0 || q >= B.wide || r >= TALL || (r >= -OVER && at(B, q, r) && !mine(q, r))) score += 1.3; }
      if (!mine(a + x, b + y + 1)) for (let r = b + y + 1; r < TALL && !at(B, a + x, r); r++) covers++;
      if (b + y < 1) score -= 30;
    }
    return { score: score - covers * 18, covers, full };
  }
  // the best place on the board for these squares, turned or not: { cells, x, y, turns, score, covers, full, drop: it can just come down there }
  function bestPlace(B, cells, turning) {
    let best = null;
    (turning ? waysOf(cells) : [cells]).forEach((way, turns) => {
      const w = wideOf(way);
      for (let x = 0; x <= B.wide - w; x++) { const low = dropTo(B, way, x, -highOf(way)); for (let y = -1; y < TALL; y++) { if (!fits(B, way, x, y) || fits(B, way, x, y + 1)) continue; const r = rate(B, way, x, y), drop = y === low, score = r.score - (drop ? 0 : 5) - turns * .2; if (!best || score > best.score) best = { ...r, cells: way, x, y, turns, drop, score }; } }
    });
    return best;
  }
  /* What comes next, and where its best place is. Only ones with a place that covers nothing; the better the place, the likelier. Since a dot always
     has one (the lowest row's gaps), there's always something to offer. When a row is nearly done, or it's been a while, it's one that helps finish it.
     memo: { last, since: pieces since a row was made, run: the colour that's coming a lot, count } kept by the caller */
  function offer(B, level, r, memo) {
    const L = LEVELS[level], all = [], short = min(...Array.from({ length: TALL }, (_, y) => missing(B, y).length || 99));
    for (const name in SHAPES) { const S = SHAPES[name]; if (S.from > level) continue; for (const way of S.ways) { const cells = turned(S.cells, way), best = bestPlace(B, cells, L.turning); if (best && !best.covers) all.push({ name, cells, best, much: S.often / S.ways.length * (memo.last === name ? .35 : 1) }); } }
    const top = max(...all.map(o => o.best.score)), help = memo.since > B.wide || (short < 3 && r() < [0, .85, .65, .5][level]); let some = all.filter(o => help ? o.best.full || o.best.score > top - 1 : o.best.score > top - 26);
    if (help && some.some(o => o.best.full)) some = some.filter(o => o.best.full);
    let n = r() * some.reduce((sum, o) => sum + o.much, 0); const one = some.find(o => (n -= o.much) <= 0) || some[0];
    memo.last = one.name; memo.since++; memo.count = (memo.count || 0) + 1;
    // colours run together a little, so a row all in one colour turns up; more so for the older ones, who may be after one
    if (memo.run === undefined || r() < [0, .3, .25, .12][level]) memo.run = floor(r() * L.colours);
    const colour = r() < [0, .4, .4, .62][level] ? memo.run : floor(r() * L.colours), egg = one.name === 'dot' && !(memo.eggs > 0 && memo.count - memo.eggAt < 14) && memo.count > 2; if (egg) { memo.eggs = (memo.eggs || 0) + 1; memo.eggAt = memo.count; }
    return { ...one, colour, egg };
  }
  // too full: how many rows go to bed. The top row has something in it
  const BED = 3, tooFull = B => topOf(B) <= 0;
  const rules = { LEVELS, SHAPES, TALL, makeBoard, at, fits, dropTo, put, lift, loose, missing, fullRows, topOf, takeRows, settle, rate, bestPlace, offer, tooFull, BED, turned, waysOf, wideOf, highOf, random };
//PART2
  window.CaterpillarParade = { LINES, _rules: rules };
})();
