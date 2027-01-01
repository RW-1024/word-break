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
    elbow: { from: 1, often: 1.2, ways: [0, 1, 2, 3], cells: [[0, 0], [0, 1], [1, 1]] }, cushion: { from: 2, often: 1.1, ways: [0], cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    log: { from: 2, often: .45, ways: [0, 1], cells: [[0, 0], [1, 0], [2, 0], [3, 0]] }, hill: { from: 3, often: 1.5, ways: [0, 1, 2, 3], cells: [[1, 0], [0, 1], [1, 1], [2, 1]] } };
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
    if (memo.run === undefined || r() < [0, .4, .35, .22][level]) memo.run = floor(r() * L.colours);
    const colour = r() < [0, .35, .35, .5][level] ? memo.run : floor(r() * L.colours), egg = one.name === 'dot' && !(memo.eggs > 0 && memo.count - memo.eggAt < 14) && memo.count > 2; if (egg) { memo.eggs = (memo.eggs || 0) + 1; memo.eggAt = memo.count; }
    return { ...one, colour, egg };
  }
  // too full: how many rows go to bed. The top row has something in it
  const BED = 3, tooFull = B => topOf(B) <= 0;
  const rules = { LEVELS, SHAPES, TALL, makeBoard, at, fits, dropTo, put, lift, loose, missing, fullRows, topOf, takeRows, settle, rate, bestPlace, offer, tooFull, BED, turned, waysOf, wideOf, highOf, random };

  /* ================= pictures, each drawn once. Written in hundredths of a square ================= */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  // a picture x0..x1, y0..y1 around its own 0, 0, at the size this screen needs (dots: how many to a square)
  let dots = 96;
  function pic(x0, y0, x1, y1, draw, res = dots) { const k = res / 100, c = canvas((x1 - x0) * k, (y1 - y0) * k), g = c.getContext('2d'); g.scale(k, k); g.translate(-x0, -y0); g.lineCap = g.lineJoin = 'round'; draw(g); return { c, x: x0, y: y0, w: c.width / k, h: c.height / k }; }
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const line = (g, colour, w, ...pts) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); if (pts.length === 4) g.lineTo(pts[2], pts[3]); else for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); g.stroke(); };
  const shape = (g, d, fill, edge, w = 4) => { const p = new Path2D(d); if (edge) { g.strokeStyle = edge; g.lineWidth = w * 2; g.stroke(p); } if (fill) { g.fillStyle = fill; g.fill(p); } };
  const shade = (g, x0, y0, x1, y1, ...cols) => { const s = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  // five garden creatures, one for each colour: a ladybird, a bee, a frog, a bird and a mouse
  const SKINS = {
    red: { light: '#ff9c93', main: '#f4695f', dark: '#b93a3c', mark: '#a93238', wing: '#ffb9a8' }, yellow: { light: '#ffe699', main: '#ffcb47', dark: '#c48718', mark: '#b57a1c', wing: '#fff0b8' },
    green: { light: '#b9ecae', main: '#78cc78', dark: '#3c8e55', mark: '#4ea965', wing: '#d9f7b8' }, blue: { light: '#b5e2fb', main: '#69b9ec', dark: '#2f76b0', mark: '#3f8fcc', wing: '#cdf0ff' },
    purple: { light: '#dcc8fa', main: '#b291ea', dark: '#7450b4', mark: '#8d68cd', wing: '#f0d8ff' }, egg: { light: '#fffdf4', main: '#fff1cf', dark: '#c9a25f', mark: '#f0a95c', wing: '#fff' } };
  const INK = '#4a3340';
  const has = (cells, x, y) => cells.some(c => c[0] === x && c[1] === y);
  function bodyPath(cells) {
    const p = new Path2D(), box = (x, y, w, h) => p.rect(x, y, w, h);
    for (const [a, b] of cells) { const x = a * 100, y = b * 100; p.roundRect(x + 5, y + 5, 90, 90, 36); const r = has(cells, a + 1, b), d = has(cells, a, b + 1); if (r) box(x + 50, y + 5, 100, 90); if (d) box(x + 5, y + 50, 90, 100); if (r && d && has(cells, a + 1, b + 1)) box(x + 50, y + 50, 100, 100); }
    return p;
  }
  // where a piece's face goes: its middle if that's on it, otherwise the square nearest the middle
  function faceAt(cells) { const mx = cells.reduce((n, c) => n + c[0], 0) / cells.length, my = cells.reduce((n, c) => n + c[1], 0) / cells.length, n = cells.length; if (n === 2 || n === 4 && (wideOf(cells) === 4 || highOf(cells) === 4 || wideOf(cells) === highOf(cells))) return [mx, my]; return cells.slice().sort((a, b) => hypot(a[0] - mx, a[1] - my) - hypot(b[0] - mx, b[1] - my))[0]; }
  function marks(g, col, x, y, n) {   // the creature's own pattern, on the square whose corner is x, y
    const S = SKINS[col];
    if (col === 'red') for (const [a, b, r] of [[20, 24, 9], [80, 28, 8], [24, 78, 8], [76, 76, 9]]) oval(g, x + a, y + b, r, r, S.mark);
    else if (col === 'yellow') for (const a of [12, 88]) { g.fillStyle = S.mark; g.globalAlpha = .75; g.beginPath(); g.roundRect(x + a - 6, y, 12, 100, 6); g.fill(); g.globalAlpha = 1; }
    else if (col === 'green') for (const [a, b, r] of [[20, 20, 7], [82, 22, 5], [84, 74, 7], [18, 80, 5]]) { g.globalAlpha = .7; oval(g, x + a, y + b, r, r * .8, S.mark); g.globalAlpha = 1; }
    else if (col === 'blue') { g.globalAlpha = .6; for (const [a, b] of [[16, 72], [84, 72], [16, 26], [84, 26]]) line(g, S.mark, 5, x + a - 9, y + b, x + a, y + b + 11, x + a + 9, y + b); g.globalAlpha = 1; }
    else if (col === 'purple') { g.globalAlpha = .55; for (const [a, b] of [[17, 22], [83, 22], [18, 80], [82, 80]]) { oval(g, x + a - 4, y + b, 5, 6, S.mark); oval(g, x + a + 4, y + b, 5, 6, S.mark); } g.globalAlpha = 1; }
    else for (const [a, b, c, r] of [[22, 30, '#ff9d8a', 7], [78, 26, '#8fd0f2', 6], [26, 78, '#a5da8f', 6], [76, 76, '#ffc95e', 7], [50, 14, '#c9aef2', 5]]) oval(g, x + a, y + b, r, r, c);
  }
  function crest(g, col, x, y) {   // what sticks up behind the face: feelers, ears, a tuft
    const S = SKINS[col];
    if (col === 'red' || col === 'yellow') for (const e of [-1, 1]) { line(g, INK, 4.5, x + e * 10, y + 9, x + e * 13, y - 8, x + e * 22, y - 9); oval(g, x + e * 22, y - 9, 5.5, 5.5, col === 'red' ? INK : S.dark); }
    else if (col === 'green') for (const e of [-1, 1]) { oval(g, x + e * 21, y + 6, 17, 17, S.dark); oval(g, x + e * 21, y + 7, 13, 13, S.main); }
    else if (col === 'blue') for (const a of [-.5, 0, .5]) { g.save(); g.translate(x, y + 9); g.rotate(a); oval(g, 0, -12, 6, 14, S.dark); oval(g, 0, -11, 3, 10, S.light); g.restore(); }
    else if (col === 'purple') for (const e of [-1, 1]) { oval(g, x + e * 27, y + 3, 17, 17, S.dark); oval(g, x + e * 27, y + 4, 13, 13, S.main); oval(g, x + e * 27, y + 5, 8, 8, '#ffc4dc'); }
  }
  function bodyPic(cells, col) {
    const S = SKINS[col], w = wideOf(cells), h = highOf(cells), path = bodyPath(cells), [fx] = faceAt(cells), fc = round(fx), top = min(...cells.filter(c => c[0] === fc).map(c => c[1]));
    return pic(-20, -24, w * 100 + 20, h * 100 + 14, g => {
      crest(g, col, fx * 100 + 50, top * 100 + 5);
      g.strokeStyle = S.dark; g.lineWidth = 8; g.stroke(path); g.fillStyle = S.main; g.fill(path); g.save(); g.clip(path);
      for (const [a, b] of cells) { const x = a * 100, y = b * 100; if (!has(cells, a, b + 1)) { g.globalAlpha = .2; g.fillStyle = S.dark; g.fillRect(x, y + 78, 100, 30); g.globalAlpha = 1; } }
      for (const [a, b] of cells) marks(g, col, a * 100, b * 100);
      g.globalAlpha = .55; g.fillStyle = S.light; for (const [a, b] of cells) if (!has(cells, a, b - 1)) { const l = has(cells, a - 1, b) && !has(cells, a - 1, b - 1), r = has(cells, a + 1, b) && !has(cells, a + 1, b - 1); g.beginPath(); g.roundRect(a * 100 + (l ? -1 : 26), b * 100 + 10, 100 - (l ? 0 : 26) - (r ? -1 : 26), 11, l || r ? 4 : 6); g.fill(); } g.globalAlpha = 1;
      g.restore();
    });
  }
  // where it will sit: the same shape, see-through with a bright edge
  const ghostPic = (cells, col) => pic(-22, -22, wideOf(cells) * 100 + 22, highOf(cells) * 100 + 22, g => { const S = SKINS[col], path = bodyPath(cells); for (const [w, c, a] of [[40, S.main, .3], [26, S.light, .8], [13, S.dark, 1]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(path); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.fill(path); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .5; g.fillStyle = S.main; g.fill(path); });
  // faces: open, left, right, blink, happy, sleepy, yawn, oh
  function facePic(col, mood) {
    return pic(-46, -44, 46, 44, g => {
      const up = col === 'green' ? -7 : 0, ey = -8 + up, ex = col === 'green' ? 20 : 18, shut = ['blink', 'happy', 'sleepy', 'yawn'].includes(mood);
      for (const e of [-1, 1]) oval(g, e * 31, 9, 8, 5.5, col === 'red' ? 'rgba(255,190,180,.75)' : 'rgba(255,120,130,.45)');
      if (col === 'yellow' || col === 'egg' || col === 'blue') { g.globalAlpha = .55; oval(g, 0, 0, 37, 27, SKINS[col].light); g.globalAlpha = 1; for (const e of [-1, 1]) oval(g, e * 31, 9, 8, 5.5, 'rgba(255,120,130,.5)'); }
      for (const e of [-1, 1]) {
        if (shut) { const d = mood === 'happy' ? -9 : 8; line(g, INK, 5.5, e * ex - 9, ey + (mood === 'happy' ? 3 : -1), e * ex, ey + d, e * ex + 9, ey + (mood === 'happy' ? 3 : -1)); continue; }
        const r = mood === 'oh' ? 14 : 13, look = mood === 'left' ? -5 : mood === 'right' ? 5 : 0; oval(g, e * ex, ey, r + 1.5, r + 2.5, INK); oval(g, e * ex, ey, r - 1, r, '#fff'); oval(g, e * ex + look - e * 1.5 * !look, ey + 1, 8, 9, INK); oval(g, e * ex + look - 3, ey - 3, 3, 3.4, '#fff');
      }
      if (col === 'blue') { shape(g, mood === 'happy' || mood === 'yawn' || mood === 'oh' ? 'M-10 8 L0 3 L10 8 L0 24 Z' : 'M-10 8 L0 3 L10 8 L0 17 Z', '#ffb545', '#c9791d', 1.5); return; }
      if (col === 'purple') oval(g, 0, 6, 5, 3.6, '#ef6f9c');
      const my = col === 'purple' ? 14 : 12;
      if (mood === 'happy') { g.beginPath(); g.moveTo(-12, my - 2); g.quadraticCurveTo(0, my + 24, 12, my - 2); g.closePath(); g.fillStyle = '#8e2f48'; g.fill(); oval(g, 0, my + 7, 5, 3.4, '#ff8a9c'); } else if (mood === 'yawn') { oval(g, 0, my + 5, 9, 11, '#8e2f48'); oval(g, 0, my + 10, 5, 4, '#ff8a9c'); } else if (mood === 'oh') oval(g, 0, my + 3, 5.5, 6.5, '#8e2f48');
      else if (mood === 'sleepy') oval(g, 0, my + 3, 4, 3.5, '#8e2f48'); else line(g, INK, 4.5, -9, my, 0, my + 10, 9, my);
    });
  }
  // the caterpillar: round bits, feet, a head, hats
  const ballPic = (col, r) => pic(-66, -66, 66, 66, g => { const S = SKINS[col]; oval(g, 0, 0, r + 4, r + 4, S.dark); oval(g, 0, 0, r, r, S.main); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.globalAlpha = .22; oval(g, 0, r * .95, r * 1.1, r * .62, S.dark); g.globalAlpha = 1; marks(g, col, -50, -50); g.globalAlpha = .55; oval(g, -r * .3, -r * .62, r * .34, r * .15, S.light, -.35); g.restore(); });
  const HATS = {
    party: g => { shape(g, 'M-24 4 L2 -58 L26 4 Q0 12 -24 4 Z', '#ff7ca8', '#b93c6c', 3); for (const [x, y, c] of [[-4, -12, '#ffe27a'], [9, -24, '#9be7ff'], [10, -4, '#fff'], [-14, -1, '#c5f29b']]) oval(g, x, y, 5, 5, c); oval(g, 2, -60, 9, 9, '#ffe27a'); },
    top: g => { shape(g, 'M-20 -2 L-23 -46 Q0 -54 23 -46 L20 -2 Z', '#5b4b8a', '#37295f', 3); shape(g, 'M-22 -16 Q0 -8 22 -16 L21 -4 Q0 4 -21 -4 Z', '#ffcb47'); shape(g, 'M-38 0 Q0 -12 38 0 Q0 16 -38 0 Z', '#5b4b8a', '#37295f', 3); },
    flower: g => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; oval(g, cos(a) * 17, -14 + sin(a) * 17, 13, 13, '#d9688f'); } for (let i = 0; i < 6; i++) { const a = i * TAU / 6; oval(g, cos(a) * 17, -14 + sin(a) * 17, 10.5, 10.5, '#ffc2d6'); } oval(g, 0, -14, 11, 11, '#ffcf4d'); },
    bow: g => { for (const e of [-1, 1]) { g.save(); g.scale(e, 1); shape(g, 'M0 -12 C12 -36 40 -34 36 -10 C38 10 12 8 0 -12 Z', '#67c7e8', '#2f83ad', 3); g.restore(); } oval(g, 0, -12, 10, 10, '#2f83ad'); oval(g, 0, -12, 7, 7, '#b8ecfb'); },
    woolly: g => { shape(g, 'M-30 0 C-32 -46 32 -46 30 0 Z', '#ff9a4d', '#c0601c', 3); shape(g, 'M-34 -4 Q0 -14 34 -4 L34 8 Q0 -2 -34 8 Z', '#fff3dd', '#c0601c', 3); oval(g, 0, -42, 12, 12, '#c0601c'); oval(g, 0, -42, 9, 9, '#fff3dd'); },
    straw: g => { shape(g, 'M-22 -4 C-22 -38 22 -38 22 -4 Z', '#f6d98b', '#b98a35', 3); shape(g, 'M-23 -14 Q0 -6 23 -14 L23 -4 Q0 4 -23 -4 Z', '#e8636b'); shape(g, 'M-46 0 Q0 -14 46 0 Q0 18 -46 0 Z', '#f6d98b', '#b98a35', 3); },
    sprout: g => { line(g, '#3c8e55', 6, 0, 4, -2, -14, 0, -26); shape(g, 'M0 -26 C-8 -48 -34 -46 -38 -34 C-28 -18 -10 -18 0 -26 Z', '#a5e07a', '#3c8e55', 3); shape(g, 'M0 -26 C8 -48 34 -46 38 -34 C28 -18 10 -18 0 -26 Z', '#8cd268', '#3c8e55', 3); },
    shell: g => { oval(g, 0, -16, 27, 24, '#b56a3c'); oval(g, 0, -16, 23, 20, '#f7b98a'); line(g, '#b56a3c', 5, 14, -10, 10, -32, -6, -27, -19, -18, -6, -8, 5, -5, 5, -16); },
    crown: g => { shape(g, 'M-30 2 L-34 -36 L-15 -18 L0 -46 L15 -18 L34 -36 L30 2 Q0 10 -30 2 Z', '#ffd447', '#b9851a', 3); for (const [x, y, c] of [[-34, -37, '#ff7ca8'], [0, -47, '#69c9f0'], [34, -37, '#8fdc7c'], [0, -9, '#f4695f'], [-16, -8, '#fff'], [16, -8, '#fff']]) oval(g, x, y, 6, 6, c); },
    rainbow: g => { ['#f4695f', '#ffb04a', '#ffe15a', '#7dd07c', '#69b9ec', '#b291ea'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 6.5; g.beginPath(); g.arc(0, 4, 44 - i * 6, PI, TAU); g.stroke(); }); for (const e of [-1, 1]) { oval(g, e * 30, 2, 15, 10, '#fff'); oval(g, e * 20, -2, 9, 8, '#fff'); oval(g, e * 40, 2, 9, 7, '#fff'); } },
  };
  const PLAIN_HATS = ['party', 'top', 'flower', 'bow', 'woolly', 'straw', 'sprout', 'shell'];
  // one wing, going right from 0, 0, in the colours of the caterpillar it was
  const wingPic = (a, b, c) => pic(-6, -100, 110, 88, g => { shape(g, 'M0 -4 C10 -60 60 -104 92 -84 C116 -66 92 -14 52 0 Z', SKINS[a].main, SKINS[a].dark, 4); shape(g, 'M0 2 C30 -6 78 6 80 38 C80 74 40 86 22 54 C12 38 4 18 0 2 Z', SKINS[b].main, SKINS[b].dark, 4); g.globalAlpha = .8; shape(g, 'M18 -16 C26 -48 58 -80 78 -70 C90 -58 76 -28 50 -14 Z', SKINS[a].wing); g.globalAlpha = 1; oval(g, 62, -52, 13, 13, SKINS[c].main); oval(g, 36, -28, 7, 7, '#fff'); oval(g, 46, 38, 14, 14, SKINS[c].wing); oval(g, 46, 38, 7, 7, SKINS[c].main); for (const [x, y] of [[86, -74], [92, -60], [72, 52]]) oval(g, x, y, 4, 4, '#fff'); });
  function makeArt(q) {
    dots = q; const A = { faces: {}, balls: {}, heads: {}, hats: {} };
    A.face = (col, mood) => A.faces[col + mood] || (A.faces[col + mood] = facePic(col, mood)); A.ball = col => A.balls[col] || (A.balls[col] = ballPic(col, 48)); A.head = col => A.heads[col] || (A.heads[col] = ballPic(col, 56)); A.hat = k => A.hats[k] || (A.hats[k] = pic(-56, -76, 56, 24, HATS[k]));
    A.foot = pic(-20, -14, 20, 14, g => { oval(g, 0, 0, 16, 11, '#7a4a2f'); oval(g, -1, -2, 12, 7, '#a86b46'); });
    A.feeler = pic(-34, -44, 34, 6, g => { for (const e of [-1, 1]) { line(g, INK, 5, e * 12, 2, e * 14, -22, e * 25, -32); oval(g, e * 25, -33, 7, 7, INK); oval(g, e * 24, -35, 2.4, 2.4, '#fff'); } });
    A.chick = pic(-44, -62, 44, 12, g => { oval(g, 0, -20, 30, 27, '#c48718'); oval(g, 0, -20, 26, 23, '#ffdc62'); for (const a of [-.4, .1, .5]) { g.save(); g.translate(0, -42); g.rotate(a); oval(g, 0, -7, 4, 9, '#ffcb47'); g.restore(); } for (const e of [-1, 1]) { oval(g, e * 10, -25, 4.4, 5.4, INK); oval(g, e * 10 - 1.3, -27, 1.6, 1.8, '#fff'); oval(g, e * 18, -17, 4.5, 3, 'rgba(255,120,110,.55)'); oval(g, e * 27, -14, 7, 11, '#f2b838', e * -.4); } shape(g, 'M-6 -19 L0 -22 L6 -19 L0 -12 Z', '#ff9a3d'); });
    A.shellTop = pic(-50, -44, 50, 14, g => { shape(g, 'M-38 6 C-36 -44 36 -44 38 6 L26 -6 L14 6 L2 -6 L-12 6 L-25 -6 Z', '#fff1cf', '#c9a25f', 4); oval(g, -12, -18, 6, 6, '#ff9d8a'); oval(g, 14, -20, 5, 5, '#8fd0f2'); });
    A.umbrella = pic(-130, -120, 130, 66, g => { for (const x of [-74, -28, 28, 74]) line(g, 'rgba(92,120,64,.75)', 3.5, x, -30, x * .2, 62); shape(g, 'M-118 -22 C-110 -92 -46 -116 4 -112 C58 -112 112 -84 120 -24 C96 -40 78 -38 60 -24 C40 -40 18 -40 0 -24 C-18 -40 -40 -40 -60 -24 C-78 -38 -98 -38 -118 -22 Z', '#93d362', '#4c8c3d', 4); g.globalAlpha = .55; shape(g, 'M-94 -50 C-76 -88 -34 -102 0 -101 C-36 -90 -66 -74 -94 -50 Z', '#d8f5a2'); g.globalAlpha = 1; line(g, '#5da447', 4.5, 2, -111, -2, -70, 0, -28); line(g, '#5da447', 3.5, 0, -100, -34, -76, -60, -28); line(g, '#5da447', 3.5, 0, -100, 34, -76, 60, -28); line(g, '#4c8c3d', 7, 3, -112, 4, -120, 12, -117); });
    A.hand = pic(-40, -12, 48, 92, g => shape(g, 'M-9 4 C-9 -8 11 -8 11 4 L11 32 C14 26 24 27 24 34 C28 29 37 32 36 39 C41 37 45 42 44 49 C44 66 38 74 32 86 L0 86 C-8 74 -26 58 -28 48 C-26 39 -16 44 -9 54 Z', '#fff6e6', '#8a5a44', 3.5));
    A.shine = pic(-130, -130, 130, 130, g => { const a = g.createRadialGradient(0, 0, 10, 0, 0, 128); a.addColorStop(0, 'rgba(255,236,130,.95)'); a.addColorStop(.5, 'rgba(255,226,110,.45)'); a.addColorStop(1, 'rgba(255,226,110,0)'); g.fillStyle = a; g.fillRect(-130, -130, 260, 260); }, 40);
    A.ring = pic(-60, -60, 60, 60, g => { g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.stroke(); g.strokeStyle = '#ff9d3f'; g.lineWidth = 6; g.stroke(); });
    A.star = pic(-26, -26, 26, 26, g => { const p = k => { let d = ''; for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = (i % 2 ? 10 : 22) * k; d += (i ? 'L' : 'M') + cos(a) * r + ' ' + sin(a) * r; } return d + 'Z'; }; shape(g, p(1), '#ffd84d', '#e79d22', 1.5); g.globalAlpha = .6; oval(g, -4, -5, 4, 3, '#fff'); });
    A.heart = pic(-26, -26, 26, 26, g => { shape(g, 'M0 18 C-30 -2 -16 -24 0 -8 C16 -24 30 -2 0 18 Z', '#ff7ba6', '#fff', 2); oval(g, -8, -7, 4, 3, 'rgba(255,255,255,.8)', -.6); });
    A.spark = pic(-26, -26, 26, 26, g => { const d = k => `M0 ${-22 * k} Q${3 * k} ${-3 * k} ${22 * k} 0 Q${3 * k} ${3 * k} 0 ${22 * k} Q${-3 * k} ${3 * k} ${-22 * k} 0 Q${-3 * k} ${-3 * k} 0 ${-22 * k} Z`; shape(g, d(1), '#ffb52e'); shape(g, d(.66), '#fff8d8'); });
    A.petals = ['#ff9cbd', '#ffd75e', '#9fdcf7', '#c8adf5', '#fff'].map(c => pic(-16, -12, 16, 12, g => { oval(g, 0, 0, 13, 8, c); oval(g, -3, -2, 6, 3, 'rgba(255,255,255,.5)'); }));
    A.puff = pic(-26, -26, 26, 26, g => oval(g, 0, 0, 22, 22, 'rgba(255,255,255,.8)'));
    A.zed = pic(-20, -20, 20, 20, g => { line(g, '#fff', 13, -10, -11, 10, -11); line(g, '#fff', 13, 10, -11, -10, 11); line(g, '#fff', 13, -10, 11, 10, 11); line(g, '#7a6bb5', 6.5, -10, -11, 10, -11); line(g, '#7a6bb5', 6.5, 10, -11, -10, 11); line(g, '#7a6bb5', 6.5, -10, 11, 10, 11); });
    A.nightcap = pic(-50, -62, 64, 20, g => { shape(g, 'M-32 2 C-28 -44 8 -58 30 -40 C48 -26 50 -14 48 -2 C38 -18 30 -14 32 4 Q0 -10 -32 2 Z', '#7fa8ea', '#4467a8', 3.5); for (const [x, y] of [[-12, -16], [6, -32], [14, -12], [34, -30]]) oval(g, x, y, 4, 4, '#fff6c9'); shape(g, 'M-36 0 Q0 -14 36 2 L35 14 Q0 -2 -36 13 Z', '#fff', '#4467a8', 3); oval(g, 49, 0, 10, 10, '#4467a8'); oval(g, 49, 0, 7.5, 7.5, '#fff'); });
    A.pod = pic(-44, -74, 44, 74, g => { shape(g, 'M0 -66 C34 -60 40 -6 28 32 C20 58 8 68 0 70 C-8 68 -20 58 -28 32 C-40 -6 -34 -60 0 -66 Z', '#bfe08a', '#6c9440', 4); g.globalAlpha = .6; for (const y of [-34, -8, 18, 42]) line(g, '#7fa84c', 5, -30 + abs(y - 4) * .22, y, 0, y + 15, 30 - abs(y - 4) * .22, y); oval(g, -12, -34, 6, 14, '#f0ffd0', .2); g.globalAlpha = 1; line(g, '#6c9440', 6, 0, -66, 0, -74); });
    A.flyBody = pic(-16, -20, 16, 66, g => { oval(g, 0, 24, 13, 38, '#4a3340'); for (const y of [8, 26, 44]) line(g, '#a8798c', 5, -9, y, 0, y + 6, 9, y); });
    A.button = [0, 1].map(pressed => pic(-120, -120, 120, 120, g => {
      oval(g, 0, 10, 108, 106, 'rgba(60,90,40,.28)'); oval(g, 0, 4, 104, 103, '#b5561c'); oval(g, 0, pressed ? 2 : -6, 99, 98, pressed ? '#f08a34' : '#ff9f45'); if (!pressed) { g.globalAlpha = .6; oval(g, 0, -50, 62, 32, '#ffc98a'); g.globalAlpha = 1; }
      g.save(); g.translate(0, pressed ? 8 : -6); shape(g, 'M-20 -58 Q0 -66 20 -58 L20 0 L48 0 Q56 4 50 12 L8 58 Q0 64 -8 58 L-50 12 Q-56 4 -48 0 L-20 0 Z', '#fff', '#b5561c', 5); g.restore(); }));
    return A;
  }

  /* ================= the garden: painted once into a picture the size of the screen ================= */
  function paintGarden(s) {
    const { w, h, U, bx, by, q } = s, W = s.B.wide, c = canvas(w * q, h * q), g = c.getContext('2d', { alpha: false }), r = random(11); g.scale(q, q); g.lineCap = g.lineJoin = 'round';
    g.fillStyle = shade(g, 0, 0, 0, h, '#a9dff5', '#d8f1ee', '#f8f3d6'); g.fillRect(0, 0, w, h);
    { const x = s.bx + W * U + s.bx * .42, y = h * .13, R = min(44, s.bx * .17); for (const [k, a] of [[2.1, .18], [1.6, .28], [1.25, .4]]) { g.globalAlpha = a; oval(g, x, y, R * k, R * k, '#fff3b0'); } g.globalAlpha = 1; oval(g, x, y, R, R, '#ffe27a'); const awake = s.L.goal < 6; if (awake) for (const e of [-1, 1]) { line(g, '#c98a2b', 3, x + e * 15 - 6, y - 3, x + e * 15, y + 4, x + e * 15 + 6, y - 3); oval(g, x + e * 24, y + 9, 6, 4, 'rgba(255,140,90,.45)'); } if (awake) line(g, '#c98a2b', 3, x - 8, y + 9, x, y + 17, x + 8, y + 9); }
    for (const [x, y, k] of [[.12, .1, 1], [.96, .27, .6], [.5, .06, .6], [.02, .33, .5]]) for (const [a, b, d] of [[0, 0, 30], [32, 6, 22], [-32, 7, 21], [12, -13, 22], [-14, -9, 19]]) oval(g, w * x + a * k, h * y + b * k, d * k * 1.25, d * k * .85, 'rgba(255,255,255,.9)');
    const hill = (y, amp, n, ph, c0, c1) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + amp * sin(x / w * n + ph)); g.lineTo(w, h); g.closePath(); g.fillStyle = shade(g, 0, y - amp, 0, h, c0, c1); g.fill(); };
    hill(h * .44, h * .05, 7, .6, '#c9e6c2', '#a8d69b'); for (let i = 0; i < 16; i++) { const x = r() * w, y = h * .45 + h * .05 * sin(x / w * 7 + .6), k = .7 + r() * .7; for (const [a, b, d] of [[0, -16, 17], [-13, -8, 13], [13, -7, 13]]) oval(g, x + a * k, y + b * k, d * k, d * k * .95, i % 3 ? '#9fd090' : '#b2dba0'); }
    hill(h * .6, h * .045, 5, 2.4, '#aedd93', '#8ccb74'); hill(h * .86, h * .02, 6, 1, '#86c86a', '#62ac54');
    // stalks up the outside edges, and a branch for each caterpillar there is to make
    for (const side of [0, 1]) {
      const x = side ? w - 9 : 9, mine = s.perches.filter(p => p.side === side); if (!mine.length) continue;
      line(g, '#4c7f3b', 17, x, h, x + (side ? 7 : -7), h * .5, x, -20); line(g, '#77b155', 10, x, h, x + (side ? 7 : -7), h * .5, x, -20);
      for (const p of mine) {
        const d = side ? -1 : 1, y = p.y + p.r + 7; g.save(); g.translate(x, y); g.scale(d, 1); const len = abs(p.inner - x) + p.r + 12;
        line(g, '#6f4a2c', 15, -4, 14, len * .3, 4 + p.sag, len * .55, 1 + p.sag, len * .85, -2, len, 2); line(g, '#a9764a', 9, -4, 12, len * .3, 2 + p.sag, len * .55, -1 + p.sag, len * .85, -4, len, 0);
        for (let i = 0; i < 7; i++) { const a = len * (.1 + i * .145), up = i % 2; g.save(); g.translate(a, 7 + p.sag * .8 * sin(a / len * PI)); g.rotate(up ? .9 : 2.1); oval(g, 12, 0, 13, 6.5, '#5d9f45'); oval(g, 11, -1, 10, 4, '#8ecb62'); g.restore(); }
        g.restore();
      }
    }
    s.meadow = canvas(c.width, c.height); s.meadow.getContext('2d', { alpha: false }).drawImage(c, 0, 0);
    // on each branch a pale place for each round of a caterpillar: there's one to come
    for (const p of s.perches) for (let i = 0; i < W; i++) { const [a, b] = p.spot(i); g.globalAlpha = .5; oval(g, a, b, p.r * .86, p.r * .86, '#fffdf0'); g.globalAlpha = .55; g.setLineDash([4, 5]); g.strokeStyle = '#6f9a55'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, p.r * .86, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    // grass and flowers along the bottom, in both pictures
    const both = draw => { const m = s.meadow.getContext('2d'); m.save(); m.scale(q, q); m.lineCap = m.lineJoin = 'round'; for (const to of [g, m]) draw(to, random(12)); m.restore(); };
    both((g, r) => { for (let i = 0; i < w / 7; i++) { const x = i * 7 + r() * 5, y = h - 2, t = 12 + r() * 20; g.strokeStyle = ['#5aa54b', '#74bb58', '#4c9344'][i % 3]; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - t * .6, x + (r() - .5) * 12, y - t); g.stroke(); } });
    const bloom = (g, x, y, k, col) => { line(g, '#4c9344', 3.5 * k, x, h, x + 2, (y + h) / 2, x, y); for (let i = 0; i < 6; i++) oval(g, x + cos(i * 1.047) * 7 * k, y + sin(i * 1.047) * 7 * k, 5.4 * k, 5.4 * k, col); oval(g, x, y, 4.6 * k, 4.6 * k, '#ffc93d'); };
    both((g, r) => { const flowers = (x0, x1) => { for (let x = x0; x < x1; x += 34 + r() * 30) bloom(g, x, h - 24 - r() * 26, .9 + r() * .5, ['#fff', '#ffb0cb', '#ffe07a', '#cbb4f7', '#ffa08f'][floor(r() * 5)]); };
    flowers(20, bx - 20); flowers(bx + W * U + 24, w - 12); });
    { const m = s.meadow.getContext('2d'); m.scale(q, q); for (let i = 0; i < 26; i++) { const y = h * .8 + r() * h * .17, x = bx - 10 + r() * (W * U + 20), k = .5 + (y / h - .78) * 4, col = ['#fff', '#ffb0cb', '#ffe07a', '#cbb4f7', '#ffa08f'][i % 5]; for (let n = 0; n < 6; n++) oval(m, x + cos(n * 1.047) * 7 * k, y + sin(n * 1.047) * 6 * k, 5.4 * k, 4.8 * k, col); oval(m, x, y, 4.4 * k, 4 * k, '#ffc93d'); } }
    // the board: a wicker garden bed, open at the top
    const f = max(10, U * .17), H = TALL * U; g.fillStyle = 'rgba(70,100,50,.22)'; g.beginPath(); g.roundRect(bx - f - 3, by - 2, W * U + f * 2 + 6, H + f + 12, 20); g.fill();
    g.fillStyle = '#8a5d38'; g.beginPath(); g.roundRect(bx - f, by - 6, W * U + f * 2, H + f + 6, [10, 10, 18, 18]); g.fill(); g.fillStyle = '#bd8a56'; g.beginPath(); g.roundRect(bx - f + 3, by - 3, W * U + f * 2 - 6, H + f, [8, 8, 15, 15]); g.fill();
    for (let y = by + 4; y < by + H; y += 15) for (const x of [bx - f / 2, bx + W * U + f / 2]) line(g, '#99693f', 3, x - f / 2 + 4, y, x, y + 5, x + f / 2 - 4, y); for (let x = bx + 4; x < bx + W * U; x += 17) line(g, '#99693f', 3, x, by + H + 3, x + 4, by + H + f / 2, x, by + H + f - 4);
    g.fillStyle = '#fff9e8'; g.fillRect(bx, by - 4, W * U, H + 4); for (let y = 0; y < TALL; y++) for (let x = 0; x < W; x++) { g.fillStyle = (x + y) % 2 ? '#f5ecd2' : '#faf3df'; g.beginPath(); g.roundRect(bx + x * U + 2.5, by + y * U + 2.5, U - 5, U - 5, U * .2); g.fill(); }
    g.fillStyle = shade(g, 0, by - 4, 0, by + U * .5, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)'); g.fillRect(bx, by - 4, W * U, U * .5);
    for (const e of [0, 1]) { const x = e ? bx + W * U + f / 2 : bx - f / 2; for (const [a, b, t] of [[-5, 0, 2.4], [6, 2, .7], [0, -4, 1.6]]) { g.save(); g.translate(x + a, by - 2 + b); g.rotate(-t); oval(g, 13, 0, 15, 7.5, '#4f9644'); oval(g, 12, -1, 11, 4.5, '#8ecb62'); g.restore(); } for (let i = 0; i < 5; i++) oval(g, x + cos(i * 1.257) * 7, by - 5 + sin(i * 1.257) * 7, 5.4, 5.4, '#ff9cbd'); oval(g, x, by - 5, 4.6, 4.6, '#ffd84d'); }
    return c;
  }

  /* ================= starting and stopping ================= */
  const HELP = 15, HELP_FIRST = 6, WATCH = 18, REST = 45;   // seconds with nobody touching: help shows (sooner if they've never dragged), it stops coming down, drawing stops
  const SPEED = { slow: .55, normal: .9 };                  // squares a second
  const LONGEST = { 1: 420, 2: 540, 3: 660 };               // seconds of play before the ending comes anyway
  const LIFT = .5;                                          // how far above the finger a piece is carried, in squares
  const CSS = `
  .rowsGarden { position: absolute; inset: 0; overflow: hidden; background: #d8f1ee; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .rowsGarden canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  `;
  function start(o) {
    stop();
    if (!document.getElementById('rowsCss')) { const c = document.createElement('style'); c.id = 'rowsCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'rowsGarden'; wrap.innerHTML = '<canvas></canvas><canvas></canvas>'; o.root.appendChild(wrap);
    const level = lim(round(+o.level || 1), 1, 3), L = LEVELS[level], rnd = random(o.seed ?? floor(Math.random() * 1e9)), [cb, cf] = wrap.children;
    const s = st = { o, wrap, cb, cf, gb: cb.getContext('2d', { alpha: false }), gf: cf.getContext('2d'), level, L, rnd, B: makeBoard(L.wide), memo: { since: 0 }, mode: 'play', t: 0, played: 0, idle: 0, w: 0, h: 0, q: min(1.35, max(1, devicePixelRatio || 1)), frames: 0, slow: 0,
      fall: null, hold: null, sinks: [], walkers: [], made: [], coming: false, leaving: 0, bed: null, beds: 0, count: 0, wait: .5, gaps: [], saidGap: '', drags: 0, sinceRow: 0, press: [0, 0], fingers: new Map(), inbox: [], bits: [], jobs: [], words: {}, glance: null, nextGlance: 2, drawn: 0, started: 0 };
    s.fq = s.q; s.hats = PLAIN_HATS.slice(); for (let i = s.hats.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [s.hats[i], s.hats[j]] = [s.hats[j], s.hats[i]]; }
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s);
    const sounds = o.sounds !== false && window.readyNow ? Object.keys(SOUNDS).filter(k => !soundReady.has(k)).sort((a, b) => SOUNDS[a][0] - SOUNDS[b][0]) : [], soon = sounds.filter(k => SOUNDS[k][0] < .35);   // the short ones, which are heard first, then pictures, then the long ones
    for (const k of soon) s.jobs.push(soundMaker(k));
    const A = () => s.art; for (const col of [...COLOURS.slice(0, L.colours), 'egg']) { for (const mood of ['open', 'happy', 'oh', 'blink', 'left', 'right', 'yawn', 'sleepy']) s.jobs.push(() => A().face(col, mood)); s.jobs.push(() => { A().ball(col); A().head(col); }); } for (const k of [...s.hats.slice(0, L.goal), 'crown', 'rainbow']) s.jobs.push(() => A().hat(k));
    for (const k of sounds) if (!soon.includes(k)) s.jobs.push(soundMaker(k));
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) wrap.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    draw(s); s.raf = requestAnimationFrame(loop);
  }
  const drop = c => { if (c) c.width = c.height = 0; };   // gives a picture's memory back straight away
  function dropArt(s) { if (!s.art) return; const A = s.art; for (const v of [...Object.values(A), ...Object.values(A.faces), ...Object.values(A.balls), ...Object.values(A.heads), ...Object.values(A.hats), ...A.petals, ...A.button]) if (v && v.c) drop(v.c); s.art = null; }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); clearTimeout(s.sayTimer); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = 0;
    for (const c of [s.cb, s.cf, s.garden, s.meadow]) drop(c); dropArt(s); for (const p of allPieces(s)) dropPiece(p); for (const c of s.made) if (c.wing) drop(c.wing.c);
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  const allPieces = s => [...s.B.pieces, ...s.sinks, ...(s.fall ? [s.fall] : []), ...(s.hold && s.hold.p !== s.fall ? [s.hold.p] : []), ...(s.bed ? s.bed.parts : [])];
  function fit(s) {
    const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.left = b.left; s.top = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.h) return; if (s.w) { letGo(s); takeIn(s); }
    const W = s.L.wide; s.w = w; s.h = h; const U = s.U = max(18, floor(min(h / (TALL + 2.75), (w - 2 * max(120, w * .2)) / W))); s.bx = round((w - W * U) / 2); s.by = round(h - U * (TALL + .42));
    const side = s.bx, r = lim(min(side * .29, h * .105), 34, 86); s.buttons = [0, 1].map(i => ({ x: i ? w - side * .46 : side * .46, y: h - r - 14, r }));
    // the branches: shared out left and right, from the top down
    const n = s.L.goal; s.perches = Array.from({ length: n }, (_, i) => { const e = i % 2, many = e ? floor(n / 2) : ceil(n / 2), room = s.buttons[0].y - r - 16, y = room * (floor(i / 2) + .78) / many, inner = e ? w - side + U * .2 + 34 : side - U * .2 - 34, outer = e ? w - 46 : 46, gap = min(44, (abs(inner - outer)) / (W - 1 + .7), room / many * .5), p = { side: e, y: round(y), r: gap * .56, gap, sag: 7 }; p.inner = e ? inner + p.r : inner - p.r; p.outer = e ? p.inner + gap * (W - 1) : p.inner - gap * (W - 1); p.spot = i => { const u = i / (W - 1), x = lerp(p.inner, p.outer, u); return [x, p.y + 6 * sin(u * PI)]; }; return p; });
    for (const [c, q] of [[s.cb, s.q], [s.cf, s.fq]]) { c.width = round(w * q); c.height = round(h * q); }
    const q = round(U * s.q); if (!s.art || dots !== q) { dropArt(s); s.art = makeArt(q); for (const p of allPieces(s)) dress(p); }
    drop(s.garden); drop(s.meadow); s.garden = paintGarden(s); { const g = s.garden.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); for (const b of s.buttons) stamp(g, s.q, s.art.button[0], b.x, b.y, b.r / 100); }
    for (const c of [...s.walkers, ...s.made]) route(s, c); s.touchUp = null; if (s.mode !== 'play' && s.show.meadow >= 1) bare(s); else bake(s, 0, 0, w, h); s.drawNext = true; if (s.paused) draw(s);
  }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop);
    if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16; s.last = now; if (s.manual) return;
    let left = min(gap, 50) / 1000 * (s.rate || 1); while (left > 0 && st === s) { const d = min(left, .025); step(s, d); left -= d; } if (st !== s) return;
    draw(s); if (s.jobs.length) nextJob(s); else tooSlow(s, gap);
  }
  // what's made ready a little each frame: a job that says true isn't finished yet
  const nextJob = s => { const job = s.jobs.shift(); if (job() === true) s.jobs.unshift(job); };
  // most frames late for two seconds: fewer, bigger dots for what's moving
  function tooSlow(s, gap) { if (gap > 200) return; s.frames++; if (gap > 21) s.slow++; if (s.frames < 100) return; if (s.slow > 50 && s.fq > .7) { s.fq = s.fq > 1 ? 1 : s.fq > .8 ? .8 : .66; s.cf.width = round(s.w * s.fq); s.cf.height = round(s.h * s.fq); s.drawNext = true; } s.frames = s.slow = 0; }

  /* ---------- words and sounds ---------- */
  // one at a time, never cutting one off. much: 1 now and then, 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s) return; const now = s.t; if (much < 3 && now - (s.words[k] ?? -99) < (much === 1 ? 16 : 5)) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    if (much === 1 && now - (s.spoke ?? -99) < 4) return;
    s.words[k] = s.spoke = now; const talk = s.talking = { until: now + 3 }, go = () => Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .2); });
    if (s.manual) go(); else s.sayTimer = setTimeout(() => { if (st === s) go(); });   // after this frame is on the screen, as starting to speak can be slow
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 2.5) word(n.k, n.much); } }
  const noise = random(1), fade = (t, d) => Math.exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = t => min(1, t * 150), up = n => 2 ** (n / 12);
  const reed = (f, t, d) => on(t) * (tone(f, t) + .32 * tone(f * 2, t) * fade(t, 4) + .18 * tone(f * 3.01, t) * fade(t, 9)) * fade(t, d), run = (t, gap, notes, one) => notes.reduce((v, n, i) => t < i * gap ? v : v + one(n, t - i * gap), 0);
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const SOUNDS = {   // [seconds, wave, volume]
    lift: [.16, t => .6 * on(t) * sin(TAU * (330 * t + 900 * t * t)) * fade(t, 14), .5], plop1: [.26, t => .8 * on(t) * sin(TAU * (420 * t - 560 * t * t)) * fade(t, 15) + .1 * (noise() * 2 - 1) * fade(t, 70), .6], plop2: [.28, t => .8 * on(t) * sin(TAU * (320 * t - 400 * t * t)) * fade(t, 14) + .1 * (noise() * 2 - 1) * fade(t, 60), .65], plop3: [.32, t => .85 * on(t) * sin(TAU * (235 * t - 260 * t * t)) * fade(t, 12) + .12 * (noise() * 2 - 1) * fade(t, 50), .7],
    down: [.3, t => .5 * on(t) * sin(TAU * (760 * t - 1050 * t * t)) * fade(t, 7), .4], turn: [.2, t => .45 * on(t) * sin(TAU * (480 * t + 700 * t * t) + 1.2 * sin(TAU * 30 * t)) * fade(t, 11), .45], giggle: [.42, t => [0, .11, .22].reduce((v, d, i) => t < d ? v : v + .4 * on(t - d) * sin(TAU * (640 + i * 90) * (t - d) + 2 * sin(TAU * 21 * (t - d))) * fade(t - d, 20), 0), .4], up: [.35, t => .4 * sin(TAU * (260 * t + 620 * t * t)) * sin(PI * t / .35), .35],
    more: [.8, t => run(t, .13, [12, 16, 19], (n, u) => .3 * reed(392 * up(n), u, 7)), .4], full: [1.5, t => run(t, .1, [0, 4, 7, 12, 16, 12, 19], (n, u) => .26 * reed(330 * up(n), u, 3.6)), .6], hat: [.22, t => .6 * on(t) * sin(TAU * (300 * t + 1900 * t * t)) * fade(t, 15), .45], wiggle: [.9, t => .3 * sin(TAU * 420 * t + 5 * sin(TAU * 5.5 * t)) * sin(PI * t / .9), .35],
    home: [1.3, t => run(t, .12, [0, 7, 12, 16], (n, u) => .28 * reed(262 * up(n), u, 4)), .5], hearts: [.5, t => run(t, .1, [16, 21], (n, u) => .28 * reed(440 * up(n), u, 9)), .3], crack: [.3, t => .5 * (noise() * 2 - 1) * (fade(t, 30) + (t > .12 ? fade(t - .12, 34) : 0)), .45], cheep: [.4, t => (t < .14 || t > .2 && t < .36) ? .4 * sin(TAU * (2100 * t + 30 * sin(TAU * 12 * t))) * sin(PI * (t > .2 ? t - .2 : t) / .16) : 0, .3],
    yawn: [1, t => .35 * sin(TAU * (330 * t - 100 * t * t)) * sin(PI * t) * (1 + .2 * tone(6, t)), .45], bed: [1.5, t => run(t, .28, [12, 9, 7, 0], (n, u) => .3 * reed(262 * up(n), u, 3)), .4], pod: [.5, t => .3 * (noise() * 2 - 1) * sin(PI * t / .5) * (.5 + .5 * sin(TAU * 11 * t)), .25], pop: [.3, t => .7 * on(t) * sin(TAU * (260 * t + 1500 * t * t)) * fade(t, 12), .55], flit: [.6, t => .28 * sin(TAU * (700 + 160 * sin(TAU * 9 * t)) * t) * sin(PI * t / .6), .25], grand: [2.6, t => run(t, .12, [0, 4, 7, 11, 14, 19, 16, 23], (n, u) => .2 * reed(294 * up(n), u, 1.8)), .6],
  };
  SCALE.forEach((n, i) => { SOUNDS['note' + i] = [.6, t => .55 * reed(330 * up(n), t, 7), .5]; if (i < 4) SOUNDS['step' + i] = [.12, t => .5 * on(t) * tone(200 + i * 45, t) * fade(t, 32), .28]; });
  // a sound is worked out a few thousandths of a second at a time, then handed to audio.js, which keeps it. Until then it isn't played: working it all out at once would hold up the picture
  const soundReady = new Set(), SAMPLES = 24000, SLICE = 4;   // SAMPLES: as many a second as audio.js uses
  function soundMaker(k) { const [secs, wave] = SOUNDS[k], n = ceil(secs * SAMPLES), made = new Float32Array(n); let i = 0; return () => { const stopAt = performance.now() + SLICE; while (i < n) { for (const end = min(n, i + 200); i < end; i++) made[i] = wave(i / SAMPLES); if (performance.now() > stopAt) return true; } readyNow('rows' + k, secs, t => made[min(n - 1, round(t * SAMPLES))]); soundReady.add(k); }; }
  function sound(k, loud = 1) { const s = st; if (!s || s.silent || !soundReady.has(k) || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('rows' + k, secs, wave, vol * loud); }

  /* ---------- fingers: these only note what happened; step() acts on it ----------
     One finger carries a piece, and nothing any other finger does changes that. A palm resting on an empty place does nothing: an empty place only
     counts once the finger has moved (then the piece comes to it) or has been a quick tap (then the piece floats across to there). */
  function onDown(e) { const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {} const x = e.clientX - s.left, y = e.clientY - s.top, f = { id: e.pointerId, x, y, x0: x, y0: y, at: s.t, far: 0, movedAt: s.t }; s.fingers.set(f.id, f); s.inbox.push({ kind: 'down', f }); }
  function onMove(e) { const s = st; if (!s) return; const f = s.fingers.get(e.pointerId); if (!f) return; const x = e.clientX - s.left, y = e.clientY - s.top; if (hypot(x - f.x, y - f.y) > 2) f.movedAt = s.t; f.x = x; f.y = y; f.far = max(f.far, hypot(x - f.x0, y - f.y0)); }
  function onUp(e) { const s = st; if (!s) return; const f = s.fingers.get(e.pointerId); if (!f) return; if (e.type === 'pointerup') onMove(e); s.fingers.delete(e.pointerId); s.inbox.push({ kind: e.type === 'pointerup' ? 'up' : 'cancel', f }); }
  const letGo = s => { takeIn(s); s.fingers.clear(); if (s.hold) release(s, true); };
  const takeIn = s => { while (s.inbox.length) { const { kind, f } = s.inbox.shift(); if (kind === 'down') fingerDown(s, f); else fingerUp(s, f, kind === 'cancel'); } };
  const SLOP = 14, TAP = .35;
  function fingerDown(s, f) {   // where it came down, though it may have moved since
    s.idle = 0; s.help = null; if (s.mode !== 'play') { s.lure = f; return; }
    const i = s.buttons.findIndex(b => hypot(f.x0 - b.x, f.y0 - b.y) < b.r * 1.2);
    if (i >= 0) { if (!s.hold) { s.press[i] = .2; goDown(s); } return; }
    if (s.hold) { if (!(s.hold.called && s.t - s.hold.f.movedAt > .3)) return; release(s, true); }   // a palm that slid a little had called the piece over: a new finger takes it
    const cx = (f.x0 - s.bx) / s.U, cy = (f.y0 - s.by) / s.U, away = p => max(p.px - cx, cx - p.px - wideOf(p.cells), p.py - cy, cy - p.py - highOf(p.cells), 0), movers = [s.fall, ...s.sinks].filter(Boolean).sort((a, b) => away(a) - away(b)), near = movers[0], under = cx >= 0 && cx < s.B.wide && cy < TALL && cy >= -OVER ? at(s.B, floor(cx), floor(cy)) : null;
    if (near && away(near) < .05 && !near.stuck) return grab(s, near, f);
    if (under && !busy(s) && loose(s.B, under)) return grab(s, under, f);
    if (near && away(near) < (under ? .4 : 1)) return grab(s, near, f);
    if (under) { giggle(s, under); return; }
    f.empty = true;
  }
  function fingerUp(s, f, cancelled) {
    s.idle = 0; if (s.lure === f) s.lure = null;
    if (s.hold && s.hold.f === f) { if (!cancelled && f.far < SLOP && s.t - f.at < TAP) tap(s); else release(s, cancelled); return; }
    if (f.empty && !cancelled && f.far < SLOP && s.t - f.at < .5 && s.fall && !s.hold && s.mode === 'play' && s.fall.mode !== 'sink') steer(s, (f.x - s.bx) / s.U);
  }

  /* ---------- pieces ---------- */
  const busy = s => s.leaving > 0 || s.coming || !!s.bed;
  function dress(p) { dropPiece(p); const col = p.egg ? 'egg' : p.col; p.w = wideOf(p.cells); p.hgt = highOf(p.cells); p.face = faceAt(p.cells); p.body = bodyPic(p.cells, col); p.ghost = ghostPic(p.cells, col); return p; }
  function dropPiece(p) { if (p.body) drop(p.body.c); if (p.ghost) drop(p.ghost.c); p.body = p.ghost = null; }
  const newPiece = (cells, col, more) => dress({ cells, col, egg: false, px: 0, py: 0, x: 0, y: 0, off: 0, sq: 0, glad: 0, rot: 0, leaf: 0, live: true, ...more });
  const cutPiece = (p, cells) => newPiece(cells, p.col, { glad: p.glad });
  function bring(s) {
    // the first is a little way off its good place, so the hand that helps shows a move across; then over the good place while they're getting the idea, or if a row has been a long time coming; otherwise a little way off
    const { cells, colour, egg, best } = offer(s.B, s.level, s.rnd, s.memo), w = wideOf(cells), most = s.B.wide - w, easy = (s.level === 1 && s.count > 0 && s.count < 3) || s.sinceRow > 60 || s.played > LONGEST[s.level] * .7;
    const turnedToo = !sameCells(best.cells, cells); let x = min(best.x, most); if (!easy) { const spots = []; for (let i = 0; i <= most; i++) if (abs(i - best.x) > 0 && abs(i - best.x) < 4) spots.push(i); if (spots.length) x = spots[floor(s.rnd() * spots.length)]; }
    s.fall = newPiece(easy && turnedToo ? best.cells : cells, COLOURS[colour], { egg, mode: 'enter', leaf: 1 }); dress(s.fall); const p = s.fall; p.tx = min(x, s.B.wide - p.w); p.px = p.tx; p.py = -p.hgt - 2.4; s.count++; s.plan = null; if (egg) word('egg', 2);
  }
  function setLive(s, p, live) { if (p.live === live) return; p.live = live; spoil(s, p); }
  const spoil = (s, p) => { const U = s.U, m = U * .28, x = s.bx + p.x * U, y = s.by + p.y * U; patch(s, x - m, y - m, x + p.w * U + m, y + p.hgt * U + m); };
  function patch(s, x0, y0, x1, y1) { const b = s.touchUp; s.touchUp = b ? [min(b[0], x0), min(b[1], y0), max(b[2], x1), max(b[3], y1)] : [x0, y0, x1, y1]; }

  function grab(s, p, f, called) {
    const B = s.B, placed = B.pieces.has(p); if (s.mode !== 'play') return;
    if (placed) { lift(B, p); p.px = p.x; p.py = p.y; p.live = true; spoil(s, p); s.gaps = []; s.saidGap = ''; } s.sinks = s.sinks.filter(q => q !== p);
    const from = called ? [f.x, f.y] : [f.x0, f.y0], fx = (from[0] - s.bx) / s.U, fy = (from[1] - s.by) / s.U, h = s.hold = { p, f, called, placed: placed || p.placed, home: placed ? [p.x, p.y] : null, ox: p.px - fx, oy: p.py - fy, wx: 0, wy: 0, target: null, t: 0 };
    h.wx = p.w < 1.5 ? -p.w / 2 : lim(h.ox, -p.w + .4, -.4); h.wy = lim(h.oy, -p.hgt + .2, -.35) - LIFT; if (called) h.wx = -p.w / 2;
    p.placed = h.placed; p.rot = 0; sound('lift'); if (s.drags > 1) word('up');
  }
  /* Where a carried piece would go if it were let go now: { x, y: where it sits, from: the row it drops from, how: 'here' or 'top' }.
     The nearest place with room, a little nearer if it would finish a row or fill a snug gap; if there's none, the top of the pile in that column. */
  function target(s, h) {
    const B = s.B, p = h.p, { cells } = p, px = lim(p.px, 0, B.wide - p.w), py = min(p.py, TALL - p.hgt); let best = null;
    for (let x = max(0, floor(px - .4)); x <= min(B.wide - p.w, ceil(px + .4)); x++) for (let y = max(-p.hgt, floor(py - .6)); y <= min(TALL - p.hgt, ceil(py + .6)); y++) {
      if (!fits(B, cells, x, y)) continue; let d = hypot(x - px, (y - py) * .9); if (d > 1.25) continue; const low = dropTo(B, cells, x, y), was = h.target && h.target.x === x && h.target.y === low;
      const full = d < 1.2 && rate(B, cells, x, low).full > 0; d -= (was ? .14 : 0) + (full ? .4 : 0) + (low === y ? .12 : 0); if (d < .68 && (!best || d < best.d)) best = { d, x, y: low, from: y, how: 'here' };
    }
    if (best && p.py + p.hgt < 1.1) best.how = 'top';
    if (!best) { const x = lim(round(px), 0, B.wide - p.w); best = { x, y: dropTo(B, cells, x, -p.hgt), from: -p.hgt, how: 'over' }; }
    return best;
  }
  function release(s, quietly) {
    const h = s.hold, p = h.p; s.hold = null; if (!quietly) s.drags++; const to = h.target || target(s, h), from = dropTo(s.B, p.cells, to.x, to.from); p.tx = to.x; p.v = 2;
    if (to.how === 'over') { p.mode = 'rise'; p.ty = max(-p.hgt, to.y - 1.6); sound('up'); } else if (h.placed || (to.how === 'here' && !quietly)) { p.mode = 'sink'; p.ty = from; } else p.mode = 'drift';
    if (p !== s.fall) s.sinks.push(p); s.plan = null;
  }
  function tap(s) {   // a quick touch on a piece: it turns, or giggles. Put back just where it was
    const h = s.hold, p = h.p; if (h.placed) { p.glad = s.t + 1; sound('giggle'); h.target = { x: h.home ? h.home[0] : round(p.px), y: 0, from: h.home ? h.home[1] : round(p.py), how: 'here' }; release(s, true); return; }
    s.hold = null; p.mode = 'drift'; p.tx = lim(round(p.px), 0, s.B.wide - p.w); if (s.L.turning) turnPiece(s, p); else giggle(s, p);
  }
  function giggle(s, p) { p.glad = s.t + 1; p.sq = .45; if (s.B.pieces.has(p)) setLive(s, p, true); sound('giggle'); }
  function turnPiece(s, p) {
    const cells = turned(p.cells); p.glad = s.t + .7; sound('turn'); word('turn'); s.plan = null; s.turns = (s.turns || 0) + 1;
    if (sameCells(cells, p.cells)) { p.rot = -TAU; return; }   // looks the same all ways round: right round once, so there's something to see
    const mx = p.px + p.w / 2, my = p.py + p.hgt / 2; p.cells = cells; dress(p); p.px = mx - p.w / 2; p.py = my - p.hgt / 2; p.tx = lim(round(p.px), 0, s.B.wide - p.w); p.rot = -PI / 2;
    let y = ceil(p.py); while (y > -p.hgt && !(fits(s.B, p.cells, p.tx, y) && fits(s.B, p.cells, p.tx, max(-OVER, y - 1)))) y--; if (y < ceil(p.py)) p.py = y;
  }
  function steer(s, cx) { const p = s.fall; p.tx = lim(round(cx - p.w / 2), 0, s.B.wide - p.w); p.mode = 'drift'; s.plan = null; sound('up', .6); const a = min(p.tx, round(p.px)), b = max(p.tx, round(p.px)); for (let x = a; x <= b; x++) if (!fits(s.B, p.cells, x, ceil(p.py)) || p.py > -p.hgt && !fits(s.B, p.cells, x, floor(p.py))) { let y = ceil(p.py); while (y > -p.hgt && ![...Array(b - a + 1)].every((_, i) => fits(s.B, p.cells, a + i, y))) y--; p.ty = max(-p.hgt, y - .3); p.mode = 'rise'; break; } }
  function goDown(s) { const p = s.fall; if (!p || busy(s) || p.mode === 'sink') { sound('plop1', .4); return; } p.px = clampX(s, p); p.tx = round(p.px); if (!fits(s.B, p.cells, p.tx, max(-OVER, ceil(p.py)))) p.py = -p.hgt; p.ty = dropTo(s.B, p.cells, p.tx, max(-p.hgt, ceil(p.py))); p.mode = 'sink'; p.v = 6; sound('down'); word('down'); }
  const clampX = (s, p) => lim(p.mode === 'drift' || p.mode === 'enter' ? p.tx : p.px, 0, s.B.wide - p.w);

  /* ================= moving everything on ================= */
  function step(s, d) {
    s.t += d; takeIn(s); if (st !== s) return; if (s.hold) { s.idle = 0; s.help = null; } else s.idle += d; if (s.idle < 20) s.played += d; s.sinceRow += s.idle < 20 ? d : 0; talking(s); for (const i of [0, 1]) if (s.press[i] > 0) { s.press[i] -= d; s.drawNext = true; }
    if (s.mode === 'play') play(s, d); else if (finale(s, d)) return;
    for (let i = s.bits.length - 1; i >= 0; i--) { const b = s.bits[i]; b.t += d; if (b.t > b.life) { s.bits[i] = s.bits[s.bits.length - 1]; s.bits.pop(); s.drawNext = true; continue; } if (b.t > 0) { b.vy += b.g * d; b.x += b.vx * d; b.y += b.vy * d; b.a += b.va * d; } }
  }
  const near = (v, to, k, d) => v + (to - v) * (1 - Math.exp(-k * d));
  function play(s, d) {
    const B = s.B;
    for (const f of s.fingers.values()) if (f.empty && f.far > SLOP && !s.hold && s.fall && s.fall.mode !== 'sink') { f.empty = false; grab(s, s.fall, f, true); }
    const h = s.hold; if (h) {
      h.t += d; const fx = (h.f.x - s.bx) / s.U, fy = (h.f.y - s.by) / s.U; h.ox = near(h.ox, h.wx, 20, d); h.oy = near(h.oy, h.wy, 20, d); h.p.px = fx + h.ox; h.p.py = fy + h.oy; h.p.leaf = max(0, h.p.leaf - d * 7); h.p.rot = 0; h.target = target(s, h);
    }
    for (const p of [...B.pieces, ...s.sinks, s.fall, s.hold && s.hold.p]) if (p) { if (p.sq > 0) p.sq = max(0, p.sq - d); if (p.rot) p.rot = abs(p.rot) < .02 ? 0 : near(p.rot, 0, p.rot < -2 ? 7 : 15, d); if (B.pieces.has(p) && p.live && !p.sq && !p.off && !(p.glad > s.t) && !s.coming && !s.leaving && !s.bed) setLive(s, p, false); }
    if (!busy(s)) for (const p of s.sinks.slice()) travel(s, p, d);
    const p = s.fall; if (p && p !== (h && h.p) && !busy(s)) travel(s, p, d);
    if (p && p.mode === 'enter' && busy(s)) travel(s, p, d);
    walkOn(s, d); if (s.bed) bedtime(s, d); if (s.coming) comeDown(s, d);
    if (s.played > LONGEST[s.level] && !busy(s) && !s.hold && !s.walkers.length && !s.sinks.length && !s.ending) { s.ending = true; if (!s.made.length) { let y = TALL - 1; for (let r = TALL - 1; r >= 0; r--) if (missing(B, r).length < missing(B, y).length) y = r; if (missing(B, y).length < B.wide) goParade(s, [y]); else s.ending = false; } }
    const enough = s.made.length + s.walkers.length >= s.L.goal || (s.ending && s.made.length + s.walkers.length > 0);
    if (enough && !busy(s) && !s.walkers.length && !s.hold) { begin(s); return; }
    if (!s.fall && !busy(s) && !enough) { s.wait -= d; if (s.wait <= 0) bring(s); }
    // somebody looks about or blinks now and then
    if (s.glance && s.t > s.glance.until) { s.glance = null; s.drawNext = true; } if (s.t > s.nextGlance && s.idle < REST) { s.nextGlance = s.t + 1.2 + s.rnd() * 2; const all = [...B.pieces]; if (all.length) s.glance = { p: all[floor(s.rnd() * all.length)], mood: ['blink', 'blink', 'left', 'right', 'happy'][floor(s.rnd() * 5)], until: s.t + .16 + s.rnd() * .1 }; if (s.glance && s.glance.mood !== 'blink') s.glance.until += .7; }
    if (s.o.hint !== false && !s.help && s.fall && !s.hold && !busy(s) && s.fall.mode === 'drift' && s.idle > (s.drags || s.count > 2 ? HELP : HELP_FIRST)) { const way = bestPlace(B, s.fall.cells, s.L.turning); if (way) s.help = { ...way, t: 0, turn: !sameCells(way.cells, s.fall.cells), ghost: sameCells(way.cells, s.fall.cells) ? null : ghostPic(way.cells, s.fall.egg ? 'egg' : s.fall.col) }; }
    if (s.help) { s.help.t += d; if (!s.fall || s.fall.mode !== 'drift' || busy(s)) s.help = null; }
  }
  // a piece on its own: coming in, floating down, sinking into its place, or rising to the top of the pile
  function travel(s, p, d) {
    const B = s.B; p.px = near(p.px, p.tx, 14, d); if (abs(p.px - p.tx) < .004) p.px = p.tx; const open = p.mode === 'drift' || p.mode === 'enter' || (p.mode === 'rise' && p === s.fall); p.leaf = lim(p.leaf + (open ? 5 : -8) * d, 0, 1);
    if (p.mode === 'enter') { const in0 = max(-p.hgt, -1.5); p.py = near(p.py, in0 + .02, 6, d); if (p.py > in0 - .05) p.mode = 'drift'; return; }
    if (p.mode === 'rise') { p.py = near(p.py, p.ty, 9, d); if (abs(p.py - p.ty) < .05 && abs(p.px - p.tx) < .1) { if (p === s.fall) p.mode = 'drift'; else { p.mode = 'sink'; p.v = 2; } } return; }
    if (p.mode === 'sink') {   // to its place: down, or up a little if it was held lower than that
      if (!fits(B, p.cells, p.tx, p.ty)) { while (p.ty > -OVER && !fits(B, p.cells, p.tx, p.ty)) p.ty--; } else p.ty = dropTo(B, p.cells, p.tx, p.ty);
      if (p.py > p.ty) { p.py = near(p.py, p.ty, 20, d); if (p.py < p.ty + .04) p.py = p.ty; } else { p.v = min(24, p.v + 46 * d); p.py = min(p.ty, p.py + p.v * d); } if (p.py === p.ty && abs(p.px - p.tx) < .3) land(s, p, p.ty); return;
    }
    const row = max(-OVER, ceil(p.py - .02)); if (!fits(B, p.cells, p.tx, row)) { let y = row; while (y > -p.hgt && !fits(B, p.cells, p.tx, y)) y--; p.ty = y - .4; p.mode = 'rise'; return; }   // something has been put there
    const low = dropTo(B, p.cells, p.tx, row);
    if (s.idle < WATCH && !s.hold && !s.walkers.length) p.py += SPEED[s.o.speed === 'normal' ? 'normal' : 'slow'] * d;
    if (p.py >= low - .001 && abs(p.px - p.tx) < .3) land(s, p, low); else p.py = min(p.py, low);
  }
  function land(s, p, y) {
    const B = s.B; put(B, p, p.tx, y); p.px = p.x; p.py = y; p.sq = .4; p.leaf = 0; p.live = true; p.placed = true; if (p === s.fall) { s.fall = null; s.wait = .3; } s.sinks = s.sinks.filter(q => q !== p); s.plan = null;
    sound('plop' + min(3, p.cells.length)); word('plop'); const U = s.U; for (const [a, b] of p.cells) if (!has(p.cells, a, b + 1)) for (const e of [-1, 1]) bit(s, 'puff', s.bx + (p.x + a + .5 + e * .4) * U, s.by + (y + b + 1) * U - 4, { vx: e * 50, vy: -24, life: .35, size: .3 });
    // friends of the same colour next to it: both are pleased
    const friends = new Set(); for (const [a, b] of p.cells) for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = p.x + a + da, Y = y + b + db, q = inside(B, X, Y) && at(B, X, Y); if (q && q !== p && q.col === p.col && !q.egg && !p.egg && !friends.has(q)) { friends.add(q); bit(s, 'heart', s.bx + (p.x + a + .5 + da / 2) * U, s.by + (y + b + .5 + db / 2) * U, { vy: -60, life: .9, size: .42 }); } } if (friends.size) { p.glad = s.t + 1.1; for (const q of friends) { q.glad = s.t + 1.1; q.sq = max(q.sq, .3); setLive(s, q, true); } sound('hearts'); }
    after(s);
  }
  // after anything lands: full rows, too full, or nearly there
  function after(s) {
    const B = s.B, rows = fullRows(B); s.gaps = []; if (rows.length) { goParade(s, rows); return; }
    if (tooFull(B)) { s.bed = { t: 0, parts: [], said: false }; s.beds++; for (const p of B.pieces) setLive(s, p, true); sound('yawn'); return; }
    let one = ''; for (let y = 0; y < TALL; y++) { const left = missing(B, y); if (!left.length || left.length > 2) continue; for (const x of left) s.gaps.push({ x, y, one: left.length === 1 }); if (left.length === 1 && !one) one = y + ':' + left[0]; }
    if (one && one !== s.saidGap) { sound('more'); word('more', 2); } s.saidGap = one; s.drawNext = true;
  }

  /* ---------- a full row comes alive ---------- */
  function goParade(s, rows) {
    const { taken } = takeRows(s.B, rows, cutPiece), { U, bx, by } = s; s.glance = null; for (const p of s.B.pieces) { p.glad = s.t + 2.6; p.live = true; } patch(s, bx - U * .3, by - U * .3, bx + U * (s.B.wide + .3), by + U * (TALL + .3)); s.sinceRow = 0; s.memo.since = 0;
    taken.forEach((row, n) => {
      const i = s.made.length + s.walkers.length, perch = s.perches[i] || null, side = perch ? perch.side : i % 2, order = side ? row.slice().reverse() : row, cols = order.map(c => c.p.col), kinds = new Set(cols), kind = kinds.size === 1 && row.length > 2 ? 'same' : kinds.size >= (s.level === 1 ? 4 : 5) ? 'rainbow' : '';
      const c = { perch, side, kind, t: -.5 * n, segs: order.map(q => ({ col: q.p.egg ? 'egg' : q.p.col, x: bx + (q.x + .5) * U, y: by + (q.y + .5) * U })), row: row[0].y, hat: kind === 'same' ? 'crown' : kind ? 'rainbow' : s.hats[i % s.hats.length], baby: order.findIndex(q => q.p.egg), H: 0, v: 0, popped: 0, feet: 0, on: true }; if (c.baby === 0) c.baby = 1;
      for (const g of c.segs) if (g.col === 'egg') g.col = cols.find(k => k) || 'yellow'; route(s, c); c.H = c.H0; s.walkers.push(c); s.leaving++;
    });
    for (const q of new Set(taken.flat().map(c => c.p))) dropPiece(q);
  }
  // the way it walks: along its row, off the side, up the stalk at the outside edge, and in along its branch
  function route(s, c) {
    const { U, bx, by } = s, W = s.B.wide, y = by + (c.row + .5) * U, dir = c.side ? 1 : -1, x0 = c.side ? bx + .5 * U : bx + (W - .5) * U, edge = c.side ? bx + W * U : bx, pts = [[x0, y]], p = c.perch;
    if (p) { const out = p.side ? s.w - 16 - p.r : 16 + p.r, turn = p.side ? max(p.outer, out - 30) : min(p.outer, out + 30); pts.push([edge + dir * U * .3, y]); if (y < p.y + 70) pts.push([(edge + out) / 2, p.y + 80]); pts.push([out, max(y, p.y + 80)], [out, p.y + 4], [turn, p.y]); for (let i = W - 1; i >= 0; i--) pts.push(p.spot(i)); } else pts.push([edge + dir * s.bx * 1.6, y]);
    // corners rounded off, then a dot every few pixels
    const P = [pts[0]], R = 34; for (let i = 1; i < pts.length - 1; i++) { const [a, b, e] = [pts[i - 1], pts[i], pts[i + 1]], la = hypot(a[0] - b[0], a[1] - b[1]), le = hypot(e[0] - b[0], e[1] - b[1]); if (la < 1 || le < 1) continue; const r = min(R, la / 2, le / 2), A = [lerp(b[0], a[0], r / la), lerp(b[1], a[1], r / la)], E = [lerp(b[0], e[0], r / le), lerp(b[1], e[1], r / le)]; for (let k = 0; k <= 5; k++) { const u = k / 5, v = 1 - u; P.push([v * v * A[0] + 2 * u * v * b[0] + u * u * E[0], v * v * A[1] + 2 * u * v * b[1] + u * u * E[1]]); } } P.push(pts[pts.length - 1]);
    const far = [0]; for (let i = 1; i < P.length; i++) far.push(far[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); c.P = P; c.far = far; c.len = far[far.length - 1]; c.H0 = (c.segs.length - 1) * U * .96; c.out = W * U; if (!c.on) c.H = c.len;
  }
  const spot = [0, 0, 0];   // x, y and which way it's going, of the last place asked for
  function along(c, d) { const { P, far } = c; let a = 0, b = far.length - 1; if (d <= 0) { spot[0] = P[0][0] - (P[1][0] > P[0][0] ? d * -1 : d); spot[1] = P[0][1]; spot[2] = P[1][0] - P[0][0]; return spot; } while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= d) a = m; else b = m; } const u = min(1, (d - far[a]) / (far[b] - far[a] || 1)); spot[0] = lerp(P[a][0], P[b][0], u); spot[1] = lerp(P[a][1], P[b][1], u); spot[2] = P[b][0] - P[a][0]; return spot; }
  const shrink = (s, c) => c.perch ? ease((c.H - c.out) / max(1, c.len - c.out - 40)) : 0;
  const gapOf = (s, c) => c.perch ? lerp(s.U * .96, c.perch.gap, shrink(s, c)) : s.U * .96;
  const JOIN = .085, HEAD = .25, WIGGLE = 1.15;   // seconds: each one joining on, the hat, the wiggle
  function walkOn(s, d) {
    for (const c of s.walkers.slice()) {
      const was = c.t, n = c.segs.length, { U } = s, joined = n * JOIN + .1, go = joined + HEAD + WIGGLE; c.t += d; const t = c.t;
      while (c.popped < n && t > c.popped * JOIN) { const g = c.segs[n - 1 - c.popped]; sound('note' + min(7, c.popped)); for (let i = 0; i < 3; i++) bit(s, i % 2 ? 'star' : 'petal', g.x, g.y, { vx: (s.rnd() - .5) * 220, vy: -120 - s.rnd() * 130, g: 420, life: .9, size: .34 + s.rnd() * .2, va: 5 }); c.popped++; }
      if (was < joined && t >= joined) { sound('hat'); sound('full'); const same = c.kind === 'same' && c.segs[0].col; word(same || (c.kind ? 'rainbow' : 'full'), 3); burst(s, c.segs[0].x, c.segs[0].y - U * .4, c.kind ? 16 : 10); for (let i = 0; i < 22; i++) bit(s, ['petal', 'petal', 'star'][i % 3], s.bx + s.rnd() * s.B.wide * U, s.by - 30 - s.rnd() * 90, { vx: (s.rnd() - .5) * 70, vy: 90 + s.rnd() * 110, g: 90, life: 2.1 + s.rnd(), size: .4 + s.rnd() * .2, va: 3 * (s.rnd() - .5) }); if (c.baby > 0) { sound('crack'); } }
      if (c.baby > 0 && was < joined + .55 && t >= joined + .55) { sound('cheep'); word('hatch', 2); }
      if (was < joined + HEAD && t >= joined + HEAD) { sound('wiggle'); word('wiggle', 2); }
      if (t < go) continue;
      c.v = min(c.v + U * 9 * d, c.H < c.out ? U * 4.6 : U * 6.2); c.H += c.v * d; const k = floor(c.H / (U * .55)); if (k !== c.feet) { c.feet = k; sound('step' + k % 4); }
      if (c.kind && s.rnd() < d * 14) { const [x, y] = along(c, max(0, c.H - s.rnd() * c.H0)); bit(s, c.kind === 'same' ? 'spark' : 'star', x, y - 14, { vy: -30, life: .7, size: .3 }); }
      if (c.on && c.H - (n - 1) * gapOf(s, c) > c.out + U * .1) { c.on = false; if (!--s.leaving) fallIn(s); }
      if (c.H >= c.len) { c.H = c.len; s.walkers = s.walkers.filter(q => q !== c); if (c.on) { c.on = false; if (!--s.leaving) fallIn(s); } if (!c.perch) continue; s.made.push(c); c.live = true; c.cheer = s.t + 1.4; for (const m of s.made) { m.live = true; m.cheer = s.t + 1.4; patchPerch(s, m.perch); } sound('home'); word('n' + min(8, s.made.length), 3); const [x, y] = c.perch.spot(0); burst(s, x, y, 9); s.jobs.push(() => { if (!c.wing) { const k = c.segs.map(g => g.col), many = [...new Set(k)].sort((a, b) => k.filter(v => v === b).length - k.filter(v => v === a).length); c.wing = wingPic(many[0], many[1] || many[0], many[2] || many[0]); } }); }
    }
    for (const c of s.made) if (c.live && s.t > c.cheer && s.mode === 'play') { c.live = false; patchPerch(s, c.perch); }
  }
  const patchPerch = (s, p) => patch(s, min(p.inner, p.outer) - p.r * 2, p.y - p.r * 3.6, max(p.inner, p.outer) + p.r * 2, p.y + p.r * 2);
  // everything left with nothing under it comes down
  function fallIn(s) { for (const [p, n] of settle(s.B)) p.off = n; s.coming = true; s.comingV = 0; }
  function comeDown(s, d) { s.comingV = min(16, s.comingV + 26 * d); let any = false, hit = false; for (const p of s.B.pieces) if (p.off > 0) { p.off -= s.comingV * d; if (p.off <= 0) { p.off = 0; p.sq = .4; hit = true; } else any = true; } if (hit) sound('plop3'); if (!any) { s.coming = false; after(s); } }
  // too full: a yawn, the lowest rows go down to bed, and the rest comes down
  function bedtime(s, d) {
    const b = s.bed, was = b.t; b.t += d;
    if (was < 1.1 && b.t >= 1.1) { const { taken } = takeRows(s.B, Array.from({ length: BED }, (_, i) => TALL - 1 - i), cutPiece), by = new Map(); for (const c of taken.flat()) { if (!by.has(c.p)) by.set(c.p, []); by.get(c.p).push([c.x, c.y]); } for (const [p, cells] of by) { const q = newPiece(tidy(cells), p.col, { egg: p.egg }); q.px = min(...cells.map(c => c[0])); q.py = min(...cells.map(c => c[1])); b.parts.push(q); dropPiece(p); } sound('bed'); word('bed', 3); s.sinceRow += 20; }
    if (b.t > 1.5 && floor(b.t / .3) !== floor(was / .3)) bit(s, 'zed', s.bx + (1 + s.rnd() * (s.B.wide - 2)) * s.U, s.by + (TALL - .6) * s.U, { vx: 16, vy: -70, life: 1.4, size: .5 });
    if (b.t > 2.9) { for (const p of b.parts) dropPiece(p); s.bed = null; fallIn(s); }
  }
  const MOST_BITS = 90;
  function bit(s, kind, x, y, o) { if (s.bits.length < MOST_BITS) s.bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, a: kind === 'petal' || kind === 'star' ? s.rnd() * 6 : 0, va: 0, t: 0, life: 1, size: .4, n: floor(s.rnd() * 5), ...o }); }
  function burst(s, x, y, many) { for (let i = 0; i < many; i++) { const a = -PI * (.1 + .8 * s.rnd()), v = 190 + s.rnd() * 260; bit(s, ['petal', 'star', 'petal', 'heart'][i % 4], x, y, { vx: cos(a) * v, vy: sin(a) * v, g: 560, life: 1.1 + s.rnd() * .5, size: .4 + s.rnd() * .25, va: 6 * (s.rnd() - .5) }); } }

  /* ---------- the end: they all become butterflies, counted one by one ---------- */
  function begin(s) {
    s.mode = 'finale'; s.gaps = []; s.help = null; s.glance = null; const n = s.made.length; s.show = { left: [], t: 0, meadow: 0, next: 1.1, i: 0, all: 0, off: 0 };
    for (const p of [...s.B.pieces, ...s.sinks, ...(s.fall ? [s.fall] : [])]) { if (s.B.pieces.has(p)) { p.px = p.x; p.py = p.y; } s.show.left.push(p); p.bye = s.rnd() * .5; } s.fall = null; s.sinks = []; s.B = makeBoard(s.L.wide);
    for (const c of s.made) { c.live = true; } const rows = n <= 4 ? [n] : [ceil(n / 2), floor(n / 2)], size = min(s.w * .74 / rows[0], s.h * (rows.length > 1 ? .34 : .5), 270); s.show.size = size;
    s.show.slots = rows.flatMap((many, r) => Array.from({ length: many }, (_, i) => [s.w / 2 + (i - (many - 1) / 2) * size * 1.06, s.h * (rows.length > 1 ? .3 + r * .32 : .42)])); bake(s, 0, 0, s.w, s.h); sound('full');
  }
  const bare = s => { const g = s.gb; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(s.meadow, 0, 0); };
  function finale(s, d) {
    const q = s.show; q.t += d; s.drawNext = true;
    for (const p of q.left.slice()) if (q.t > p.bye) { if (!p.gone) { p.gone = 1; const x = s.bx + (p.px + p.w / 2) * s.U, y = s.by + (p.py + p.hgt / 2) * s.U; for (let i = 0; i < 4; i++) bit(s, 'petal', x, y, { vx: (s.rnd() - .5) * 200, vy: -80 - s.rnd() * 160, g: 260, life: 1.2, size: .5, va: 4 }); } p.gone = max(0, p.gone - d * 4); if (!p.gone) { q.left.splice(q.left.indexOf(p), 1); dropPiece(p); } }
    if (q.t > .7 && q.meadow < 1) { q.meadow = min(1, q.meadow + d * 1.8); const g = s.gb; if (q.meadow < 1) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = min(1, d * 1.8 / (1.0001 - q.meadow + d * 1.8)); g.drawImage(s.meadow, 0, 0); g.globalAlpha = 1; } else bare(s); }
    q.next -= d; if (q.i < s.made.length && q.next <= 0 && (!s.talking || q.next < -1.8)) { const c = s.made[q.i]; c.pod = { t: 0, n: q.i }; q.i++; q.next = s.L.goal > 5 ? 1.15 : 1.45; }
    for (const c of s.made) if (c.pod) {
      const f = c.pod, was = f.t; f.t += d; const mid = c.perch.spot((s.B.wide - 1) / 2); if (was < .5 && f.t >= .5) sound('pod');
      if (was < 1.05 && f.t >= 1.05) { const slot = q.slots[f.n]; f.x = f.x0 = mid[0]; f.y = f.y0 = c.perch.y + 20; f.sx = slot[0]; f.sy = slot[1]; f.fly = 0; sound('pop'); sound('note' + min(7, f.n)); word('n' + (f.n + 1), 3); burst(s, f.x, f.y, 10); }
      if (f.fly === undefined) continue; f.fly += d; const u = ease(f.fly / .95), bob = sin(s.t * 2.1 + f.n * 1.3); let x = lerp(f.x0, f.sx, u), y = lerp(f.y0, f.sy, u) - sin(u * PI) * 70 + bob * 9;
      if (q.all > 0) { const a = q.all * 1.25 * (f.n % 2 ? -1 : 1), k = ease(q.all / 1.2); x += sin(a + f.n) * 64 * k - sin(f.n) * 64 * k; y += (cos(a * 1.3 + f.n * 2) * 44 - cos(f.n * 2) * 44) * k; if (s.lure && !q.off) { x = lerp(x, s.lure.x + cos(f.n * 2.4) * 110, .8); y = lerp(y, s.lure.y + sin(f.n * 2.4) * 80 - 60, .8); } }
      if (q.off > 0) { const e = max(0, q.off - f.n * .07); y -= e * e * 620; x += (f.n % 2 ? 1 : -1) * e * 90; }
      f.x = near(f.x, x, 9, d); f.y = near(f.y, y, 9, d); if (s.rnd() < d * 3) bit(s, 'spark', f.x + (s.rnd() - .5) * q.size * .6, f.y + q.size * .2, { vy: 40, life: .8, size: .28 });
    }
    const out = s.made.length && s.made.every(c => c.pod && c.pod.fly > 1.25);
    if (out) { const was = q.all; q.all += d; if (!was) { sound('grand'); word('fly', 3); for (let i = 0; i < 4; i++) burst(s, s.w * (.2 + .2 * i), s.h * .55, 9); } if (was < 4.4 && q.all >= 4.4) { sound('flit'); word('bye', 3); } if (q.all > 4.6) q.off += d; }
    if (q.off > 1.9 || (q.t > 60)) { const o = s.o, r = { tries: 1, rows: s.made.length, goal: s.L.goal, pieces: s.count, level: s.level }; stop(); o.onDone && o.onDone(r); return true; }
    return false;
  }

  /* ================= drawing ================= */
  // a picture with its 0, 0 at x, y on the screen. k: how big, in screen pixels for a hundredth. dx, dy: the point of the picture that's put there and turned about
  function stamp(g, q, p, x, y, k, a = 0, sx = 1, sy = 1, al = 1, dx = 0, dy = 0) { if (al <= .01) return; g.globalAlpha = min(1, al); const m = q * k; if (a) { const c = cos(a) * m, z = sin(a) * m; g.setTransform(c * sx, z * sx, -z * sy, c * sy, x * q, y * q); } else g.setTransform(m * sx, 0, 0, m * sy, x * q, y * q); g.drawImage(p.c, p.x - dx, p.y - dy, p.w, p.h); }
  // a piece with its corner at px, py (in squares)
  function pieceAt(s, g, q, p, px, py, mood, a = 0, sx = 1, sy = 1, al = 1) {
    const { U } = s, k = U / 100, mid = a !== 0, dx = p.w * 50, dy = mid ? p.hgt * 50 : p.hgt * 100, x = s.bx + (px + p.w / 2) * U, y = s.by + (py + (mid ? p.hgt / 2 : p.hgt)) * U; stamp(g, q, p.body, x, y, k, a, sx, sy, al, dx, dy);
    const f = s.art.face(p.egg ? 'egg' : p.col, p.egg && mood === 'open' ? 'sleepy' : mood), big = p.cells.length > 2 ? 1.16 : p.cells.length > 1 ? 1.08 : .96; stamp(g, q, f, x, y, k * big, a, sx, sy, al, (dx - (p.face[0] + .5) * 100) / big, (dy - (p.face[1] + .5) * 100) / big);
  }
  // the back canvas, in the box x0, y0 to x1, y1: the garden, and whoever is sitting still
  function bake(s, x0, y0, x1, y1) {
    const g = s.gb, q = s.q, { U } = s; x0 = max(0, floor(x0 * q)); y0 = max(0, floor(y0 * q)); x1 = min(s.cb.width, ceil(x1 * q)); y1 = min(s.cb.height, ceil(y1 * q)); if (x1 <= x0 || y1 <= y0) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.drawImage(s.garden, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); const m = .3 * U;
    for (const p of [...s.B.pieces].sort((a, b) => b.y + b.hgt - a.y - a.hgt)) { if (p.live) continue; const x = s.bx + p.x * U, y = s.by + p.y * U; if ((x - m) * q > x1 || (x + p.w * U + m) * q < x0 || (y - m) * q > y1 || (y + p.hgt * U + m) * q < y0) continue; pieceAt(s, g, q, p, p.x, p.y, 'open'); }
    for (const c of s.made) if (!c.live) crawler(s, g, q, c); g.restore();
  }
  // a caterpillar, from its tail to its head
  function crawler(s, g, q, c, curl = 0) {
    const n = c.segs.length, { art: A, U } = s, t = c.t, gap = gapOf(s, c), joined = n * JOIN + .1, k = gap / 96, moving = c.H > c.H0 + 1 && c.H < c.len, cheer = c.live && c.cheer > s.t ? min(1, (c.cheer - s.t) * 2) : 0, wig = t > joined + HEAD && !moving && c.H < c.len ? sin(PI * lim((t - joined - HEAD) / WIGGLE, 0, 1)) : 0, pull = ease((t - joined + .15) / .25);
    const mid = c.perch && curl ? c.perch.spot((s.B.wide - 1) / 2) : null;
    for (let i = n - 1; i >= 0; i--) {
      const seg = c.segs[i], [X, Y, dx] = along(c, c.H - i * gap); let x = X, y = Y; if (pull < 1 && c.on) { x = lerp(seg.x, x, pull); y = lerp(seg.y, y, pull); }
      if (moving) y -= max(0, sin(s.t * 13 - i * 1.15)) * gap * .17; else if (wig) { y -= sin(s.t * 15 - i * 1.1) * gap * .2 * wig; x += sin(s.t * 15 - i) * gap * .06 * wig; } else if (cheer) y -= abs(sin(s.t * 9 - i * .7)) * gap * .2 * cheer;
      if (curl) { x = lerp(x, mid[0], curl); y = lerp(y, c.perch.y + 6, curl); }
      const late = n - 1 - i, pop = t < late * JOIN ? 0 : back((t - late * JOIN) / .28), size = k * (1 - curl * .5) * (.82 + .18 * pop) * (1 + .14 * wig), dir = c.H >= c.len ? (c.side ? -1 : 1) : dx < 0 ? -1 : 1, stepping = moving ? sin(s.t * 13 - i * 1.15) : 0;
      if (pop > .1 && curl < .6) for (const e of [-1, 1]) stamp(g, q, A.foot, x + (e * 20 + stepping * e * 7) * size, y + 47 * size, size * min(1, pop));
      if (i > 0) { stamp(g, q, A.ball(seg.col), x, y, size); if (i === c.baby) chick(s, g, q, x, y - 38 * size, size, t - joined); continue; }
      const on = ease((t - joined + .05) / .2), big = size * (1 + .1 * on), happy = wig || cheer || t > joined && t < joined + .9; stamp(g, q, A.feeler, x, y - 44 * big, big * on); stamp(g, q, A.head(seg.col), x, y, big); stamp(g, q, A.face(seg.col, curl ? 'sleepy' : happy ? 'happy' : 'open'), x + dir * 4 * size, y + 4 * size, big * 1.28);
      const land = back((t - joined) / .3); if (t > joined) stamp(g, q, A.hat(c.hat), x, y - 44 * big - (1 - min(1, land)) * 60 * size, big * 1.05, .1 * sin(s.t * 5) * (moving || cheer || wig ? 1 : 0) - .08 * dir);
    }
  }
  function chick(s, g, q, x, y, k, t) { const A = s.art; if (t < .5) { stamp(g, q, A.ball('egg'), x, y + 38 * k, k, t > 0 ? .16 * sin(t * 50) : 0); return; } const u = back((t - .5) / .3); stamp(g, q, A.chick, x, y - abs(sin(s.t * 8)) * 5 * k, k * u, .08 * sin(s.t * 6)); if (t < 1.5) stamp(g, q, A.shellTop, x, y - 50 * k * u - (t - .5) * 120 * k, k, (t - .5) * 2, 1, 1, 1.5 - t); }
  function butterfly(s, g, q, c, f, size) {
    const A = s.art, grow = back(f.fly / .5), k = size / 210 * grow, flap = .28 + .72 * abs(sin(s.t * (f.fly < 1 || s.show.off ? 11 : 6) + f.n)), tip = .1 * sin(s.t * 2.3 + f.n); if (!c.wing) return;
    for (const e of [-1, 1]) stamp(g, q, c.wing, f.x, f.y, k, tip, e * flap, 1); stamp(g, q, A.flyBody, f.x, f.y, k, tip); const x = f.x + sin(tip) * 22 * k, y = f.y - 22 * k; stamp(g, q, A.feeler, x, y - 24 * k, k * .8, tip); stamp(g, q, A.head(c.segs[0].col), x, y, k * .62, tip); stamp(g, q, A.face(c.segs[0].col, 'happy'), x, y + 2 * k, k * .76, tip); stamp(g, q, A.hat(c.hat), x, y - 27 * k, k * .7, tip); if (c.baby > 0) stamp(g, q, A.chick, f.x - 3 * k, f.y + 62 * k, k * .62, tip);
  }
  const moodOf = (s, p) => s.bed && s.bed.t < 2.6 ? (s.bed.t > .15 && s.bed.t < 1.05 && p.y < 4 ? 'yawn' : 'sleepy') : p.glad > s.t ? 'happy' : s.glance && s.glance.p === p ? s.glance.mood : 'open';
  function glances(s) { const out = []; for (const q of s.gaps) if (q.one) for (const p of s.B.pieces) if (!p.live && p.y <= q.y && p.y + p.hgt > q.y && p.cells.some(c => p.y + c[1] === q.y)) out.push([p, p.x + p.face[0] < q.x ? 'right' : 'left']); return out; }
  function still(s) { return !s.drawNext && !s.hold && !s.walkers.length && !busy(s) && !s.sinks.length && !s.bits.length && !s.touchUp && s.idle > REST && s.mode === 'play' && (!s.fall || s.fall.mode === 'drift') && ![...s.B.pieces].some(p => p.live); }
  function draw(s) {
    if (s.hidden) return; if (s.touchUp) { bake(s, ...s.touchUp); s.touchUp = null; } if (still(s)) return; s.drawNext = false; s.drawn++;
    const g = s.gf, q = s.fq, { U, bx, by, art: A, t } = s, k = U / 100; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, s.cf.width, s.cf.height);
    const sx = (x, y) => [bx + x * U, by + y * U];
    for (const i of [0, 1]) if (s.press[i] > 0 && s.mode === 'play') { const b = s.buttons[i]; stamp(g, q, A.button[1], b.x, b.y, b.r / 100); }
    if (s.mode === 'play') {
      const h = s.hold;
      if (s.bed && s.bed.parts.length) { g.save(); g.setTransform(q, 0, 0, q, 0, 0); g.beginPath(); g.rect(bx - U * .2, by - U, U * (s.B.wide + .4), U * (TALL + 1)); g.clip(); const u = ease((s.bed.t - 1.2) / 1.5) * (BED + .3); for (const p of s.bed.parts) pieceAt(s, g, q, p, p.px, p.py + u, 'sleepy'); for (const c of s.bed.parts) { const [x, y] = sx(c.px + c.face[0] + .5, c.py + c.face[1] + .5 + u); stamp(g, q, A.nightcap, x - 6 * k, y - 24 * k, k * .85 * back((s.bed.t - 1.1) / .3), -.12); } g.restore(); }
      for (const c of s.walkers) if (c.on && c.t > 0) { const u = min(1, c.t * 4) * lim((c.segs.length * JOIN + 2.1 - c.t) * 2, 0, 1); if (u > 0) stamp(g, q, A.shine, bx + s.B.wide * U / 2, by + (c.row + .5) * U, k, 0, s.B.wide * .58, 1.05 + .12 * sin(t * 9), u); }
      for (const p of [...s.B.pieces].sort((a, b) => b.y - a.y)) if (p.live) { const z = p.sq > 0 ? sin(p.sq / .4 * PI * 2) * .13 * p.sq / .4 : 0, hop = s.leaving && p.glad > t && loose(s.B, p) ? abs(sin(t * 7 + p.x)) * .1 : 0; pieceAt(s, g, q, p, p.x, p.y - p.off - hop, moodOf(s, p), 0, 1 - z, 1 + z); }
      if (s.glance && s.B.pieces.has(s.glance.p) && !s.glance.p.live) pieceAt(s, g, q, s.glance.p, s.glance.p.x, s.glance.p.y, s.glance.mood);
      if (!busy(s)) for (const [p, mood] of glances(s)) pieceAt(s, g, q, p, p.x, p.y, t % 3 < .14 ? 'blink' : mood);
      // where it will sit
      const p = h ? h.p : s.fall; if (p && !busy(s)) { let to = null, al = 1; if (h) to = h.target; else if (p.mode !== 'enter' && !s.help) { const r = max(-OVER, ceil(p.py - .02)); if (fits(s.B, p.cells, p.tx, r)) { to = { x: p.tx, y: dropTo(s.B, p.cells, p.tx, r) }; al = .42; } } if (to && to.y - p.py > -.9) { const [x, y] = sx(to.x, to.y); stamp(g, q, p.ghost, x, y, k, 0, 1, 1, h ? .82 + .18 * sin(t * 6) : al); } else if (to && h) { const [x, y] = sx(to.x, to.y); stamp(g, q, p.ghost, x, y, k, 0, 1, 1, .82 + .18 * sin(t * 6)); } }
      for (const e of s.gaps) { const [x, y] = sx(e.x + .5, e.y + .5); if (at(s.B, e.x, e.y)) continue; if (e.one) { const u = t * .8 % 1; stamp(g, q, A.ring, x, y, k * (.35 + .5 * u), 0, 1, 1, 1 - u); } for (let i = 0; i < (e.one ? 3 : 1); i++) { const u = (t * .7 + i * .37 + e.x * .21) % 1, a = i * 2.4 + floor(t * .7 + i * .37 + e.x * .21) * 1.9; stamp(g, q, A.spark, x + cos(a) * U * .24, y + sin(a) * U * .24, k * .9 * sin(u * PI), u); } }
      for (const c of s.made) if (c.live) crawler(s, g, q, c);
      for (const p of s.sinks) pieceAt(s, g, q, p, p.px, p.py, p.glad > t ? 'happy' : 'oh');
      if (s.fall && (!h || h.p !== s.fall)) floating(s, g, q, s.fall);
      if (s.help && !h && s.fall) showHow(s, g, q);
      for (const c of s.walkers) crawler(s, g, q, c);
      if (h) { const u = 1 + .06 * back(h.t / .16); pieceAt(s, g, q, h.p, h.p.px, h.p.py, 'happy', 0, u, u); if (h.p.leaf > 0) umbrella(s, g, q, h.p, h.p.px, h.p.py, 0); }
    } else {
      const F = s.show; for (const p of F.left) pieceAt(s, g, q, p, p.px, p.py, 'happy', 0, p.gone ?? 1, p.gone ?? 1);
      for (const c of s.made) { const f = c.pod; if (!f) { crawler(s, g, q, c); continue; } if (f.fly === undefined) { const mid = c.perch.spot((s.B.wide - 1) / 2), u = ease(f.t / .45); if (f.t < .5) crawler(s, g, q, c, u); if (f.t > .32) stamp(g, q, A.pod, mid[0], c.perch.y + 20, k * .9 * back((f.t - .32) / .25), f.t > .55 ? .14 * sin(f.t * 42) : 0); } }
      for (const c of s.made) if (c.pod && c.pod.fly !== undefined) butterfly(s, g, q, c, c.pod, F.size);
    }
    for (const b of s.bits) { if (b.t <= 0) continue; const u = b.t / b.life, al = u < .1 ? u * 10 : min(1, (1 - u) * 2.5); stamp(g, q, b.kind === 'petal' ? A.petals[b.n] : A[b.kind], b.x, b.y, k * b.size * (b.kind === 'puff' ? .7 + u : 1) * 1.7, b.a, 1, 1, al); }
  }
  function umbrella(s, g, q, p, px, py, a) { const { U } = s, k = U / 100 * (.62 + .13 * p.w) * back(p.leaf), x = s.bx + (px + p.w / 2) * U, y = s.by + py * U + U * .1; stamp(g, q, s.art.umbrella, x - sin(a) * -40 * k, y - 62 * k, k, a * 1.6); }
  function floating(s, g, q, p) { const a = p.leaf * .055 * sin(s.t * 1.7), open = p.mode !== 'sink', x = p.px + p.leaf * .05 * sin(s.t * 1.7 + 1), big = s.help ? 1 + .05 * sin(s.t * 7) : 1, z = p.sq > 0 ? sin(p.sq / .4 * PI * 2) * .13 : 0; if (p.leaf > .05) umbrella(s, g, q, p, x, p.py, a); pieceAt(s, g, q, p, x, p.py, p.glad > s.t ? 'happy' : open ? (s.t % 3.7 < .15 ? 'blink' : 'open') : 'oh', p.rot + a || .0001, big - z, big + z); }
  // help: where it could go, and a hand that shows how, turning it first if it needs it
  function showHow(s, g, q) {
    const e = s.help, p = s.fall, { U, bx, by, art: A } = s, k = U / 100; stamp(g, q, e.ghost || p.ghost, bx + e.x * U, by + e.y * U, k, 0, 1, 1, .7 + .3 * sin(s.t * 5)); const u = e.t * .42 % 1, x0 = bx + (p.px + p.w / 2) * U, y0 = by + (p.py + p.hgt / 2) * U;
    if (e.turn) { const press = e.t % 1.1 < .5; stamp(g, q, A.hand, x0, y0 + (press ? 0 : 22 * k), k * (press ? .94 : 1.02)); return; }
    const v = ease((u - .15) / .6), x1 = bx + (e.x + wideOf(e.cells) / 2) * U, y1 = by + (e.y + highOf(e.cells) / 2) * U; stamp(g, q, A.hand, lerp(x0, x1, v), lerp(y0, y1, v), k, 0, 1, 1, min(1, u * 8, (1 - u) * 6));
  }

  window.CaterpillarParade = { start, stop, pause, resume, LINES, _st: () => st, _rules: rules, _art: { HATS, SKINS }, _draw: () => st && draw(st), _busy: () => st && busy(st),
    // for tests: what to do next, as a finger would. { from, to } a drag, { tap } to turn it, or { wait }
    _next: () => {
      const s = st; if (!s || s.mode !== 'play') return null; const p = s.fall; if (!p || busy(s) || s.hold || p.mode !== 'drift') return { wait: true };
      const way = bestPlace(s.B, p.cells, s.L.turning), spot = (x, y) => [s.bx + x * s.U, s.by + y * s.U]; if (!sameCells(way.cells, p.cells)) return { tap: spot(p.px + p.w / 2, p.py + p.hgt / 2) };
      return { from: spot(p.px + p.w / 2, p.py + p.hgt / 2), to: spot(way.x + p.w / 2, way.y + p.hgt / 2 + LIFT), x: way.x, y: way.y, full: way.full };
    },
    _touch: (kind, x, y, id = 1) => { const s = st; if (s) ({ down: onDown, move: onMove, up: onUp, cancel: onUp })[kind]({ pointerId: id, clientX: x + s.left, clientY: y + s.top, type: 'pointer' + kind, preventDefault() {} }); },
    _stepOnly: ms => { const s = st; if (!s) return; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) step(s, .016); }, _step: ms => { const s = st; if (!s) return; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) step(s, .016); if (st === s) { while (s.jobs.length) nextJob(s); draw(s); } } };
})();
