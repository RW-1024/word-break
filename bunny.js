/* Carrots and Cuddles: a bunny hops home across a big storybook countryside to the pink girl rabbit, munching carrots on the way.
   Tap or hold anywhere and it hops there; it stops at edges by itself. Press the bunny itself and a dotted path grows in front of it, higher and
   longer the longer the press; let go and it jumps exactly that path, to the paw print at its end. Sliding the finger over to its other side turns it round.
   - One set of rules (jump) works out the path, the jump itself and what the checker tries: bumping into things, scrambling up an edge, bouncing on
     hay, being flung by a branch, floating under a flower, landing on things that will have moved by then. So they can't disagree.
   - Nobody loses. In the water: a splash, then a bubble back to the last safe place. A hedgehog, bees: a soft bump. A fox: back to its edge.
   - Levels are hand-made pieces (PIECES) joined into worlds (LAYOUTS), three for each level: 1 gentle, 2 more to explore, 3 big.
     check() proves that every place the bunny can land has a way on to the end, and that every carrot can be reached (tools/bunny-levels.py runs it).
   - Stuck for HELP seconds: hearts lead the way, worked out with the checker's own search, a little each frame.
   - The ending: they see each other, run, cuddle, share a carrot, count the carrots that were eaten, and go in as the sun goes down.
   The ground is painted in square patches as they're needed, everything else once as small pictures, and only what's near the screen is drawn. If frames
   are slow the picture gets a little coarser (tooSlow). Time is the game's own: nothing uses setTimeout, so stop() stops everything.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   BunnyHop.start({ root, say(text), sounds, level, world, hint, seed, onDone({ tries, carrots, of, falls, world }) })   .pause()   .resume()   .stop()
   .worlds(level) the names of its worlds (world: a name or a number).   For tests: ._st()  ._step(ms)  ._next() what to do next  ._rules */
(() => {
  'use strict';
  const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  const LINES = { hop: 'Hop!', jump: 'Jump!', big: 'Big jump!', carrot: 'Carrot!', munch: 'Munch munch!', giant: 'Giant carrot!', boing: 'Boing!', splash: 'Splash!', uhoh: 'Uh oh!', whee: 'Wheee!', pull: 'Pull!', pop: 'Pop!', hole: 'In the hole!', up: 'Going up!', float: 'Floating!', hog: 'Hello, hedgehog!', fox: 'Shh! Fox!', bees: 'Buzzy bees!', press: 'Press the bunny!', look: 'Look!', cuddle: 'Cuddle!', night: 'Night night!' };
  NUMBERS.forEach((word, i) => { LINES['n' + (i + 1)] = word + '!'; });
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, round, sqrt } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  let st = null, art = null;

  /* ================= the rules: the same ones for the dotted path, the jump itself and the checker ================= */
  const Q = 40, CELL = 80;                       // the ground is made of little squares, Q units across; levels are written in CELLs
  const HALF = 22, TALL = 74;                    // the bunny: half its width, and how tall (without the ears). Its x, y is between its feet
  const GRAV = 2100, DT = 1 / 120;
  const CATCH = 44, GRAB = 54;                   // how far past an edge still counts as landed on it, and how far below a top it can scramble up from
  const STEP = 41, DROP = 81;                    // what it climbs up and hops down by itself when walking
  const BEND = .5;                               // seconds a springy branch bends before it flings
  const FLOAT = { fall: 135, along: 215 };       // under a flower umbrella
  const MUNCH = 58;                              // how near a carrot has to be
  // a jump: how high and how far for a press of c, 0 to 1
  const jumpFor = c => { const high = 62 + 290 * c ** 1.1, far = 120 + 470 * c, up = sqrt(2 * GRAV * high); return { up, along: far / (2 * up / GRAV) }; };

  const solid = (W, qx, qy) => qx < 0 || qx >= W.cols || qy >= W.rows || (qy >= 0 && W.grid[qy * W.cols + qx] > 0);
  const col = x => floor(x / Q);
  function bodyHits(W, x, y) { const x0 = col(x - HALF), x1 = col(x + HALF - .01), y0 = floor((y - TALL) / Q), y1 = floor((y - 2) / Q); for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) if (solid(W, a, b)) return true; return false; }
  // where a moving thing is at time t; the others stay put
  const wave = u => { u -= floor(u); return u < .3 ? 0 : u < .47 ? ease((u - .3) / .17) : u < .8 ? 1 : 1 - ease((u - .8) / .2); };
  const leftOf = (p, t) => p.kind === 'log' ? p.x + p.amp * sin(TAU * t / p.T + p.ph) : p.kind === 'sail' ? p.cx + p.R * cos(p.ph - TAU * t / p.T) - p.w / 2 : p.x;
  const topOf = (p, t) => p.kind === 'mole' ? p.y - p.rise * wave(t / p.T + p.ph) : p.kind === 'sail' ? p.cy + p.R * sin(p.ph - TAU * t / p.T) : p.y;
  const MOVES = { log: 1, sail: 1, mole: 1 }, NO_WALK = { bounce: 1, fling: 1, sail: 1, log: 1 };   // NO_WALK: it has to jump on

  /* A jump from x, y, worked out to where it lands. Writes its places into out (x, y, x, y..., one for each DT).
     what: { dir, c } a press, { dir, up, along } a knock, or {} just falling.   on: marks along the way (boing, bend, umbrella)
     out.end: { what: 'land' | 'splash', x, y, p the thing it's on, grab }, and out.moving if something that moves could matter */
  function jump(W, x, y, what, t, out = {}) {
    const pts = out.pts || (out.pts = []), marks = out.marks = []; pts.length = 0; out.end = null; out.moving = false; out.t0 = t;
    let dir = what.dir || 1, { up, along } = what.up === undefined && what.c !== undefined ? jumpFor(what.c) : { up: what.up || 0, along: what.along || 0 };
    let vy = -up, vx = dir * along, floating = false, hops = 0, near = W.plats.filter(p => !p.away && p.x1 > x - 2600 && p.x0 < x + 2600);
    for (let n = 0; n < 3000; n++) {
      t += DT; const ox = x, oy = y; let g = GRAV, push = 0;
      for (const w of W.winds) if (x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1) { g *= 1 - w.lift; push = w.push; }
      if (!floating) for (const u of W.brollies) if (abs(x - u.x) < 62 && abs(y - 60 - u.y) < 74) { floating = true; marks.push({ i: n, what: 'float', u }); }
      vy += g * DT; if (floating) { if (vy > FLOAT.fall) vy += (FLOAT.fall - vy) * .12; vx = dir * max(FLOAT.along, abs(vx) * .995); }
      let nx = x + (vx + push * dir) * DT;
      if (nx !== x) {   // along, until something's in the way
        const a = col(nx + Math.sign(nx - x) * HALF), y0 = floor((y - TALL) / Q), y1 = floor((y - 3) / Q); let hit = false; for (let b = y0; b <= y1; b++) if (solid(W, a, b)) hit = true;
        if (hit) {
          const right = nx > x; nx = right ? a * Q - HALF : (a + 1) * Q + HALF;
          if (vy > -260 && solid(W, a, y1)) { let b = y1; while (b > 0 && solid(W, a, b - 1)) b--; const top = b * Q, sx = right ? a * Q + 16 : (a + 1) * Q - 16; if (y - top <= GRAB && y - top > 0 && b > 1 && !bodyHits(W, sx, top)) { pts.push(nx, y); out.end = { what: 'land', x: sx, y: top, p: null, grab: true }; return out; } }
        }
      }
      x = nx; y += vy * DT;
      if (vy < 0) { const b = floor((y - TALL) / Q); if (solid(W, col(x - HALF + 8), b) || solid(W, col(x + HALF - 8), b)) { y = (b + 1) * Q + TALL; vy = 0; } }
      else {
        let got = null;
        for (const p of near) {
          const top = topOf(p, t), was = topOf(p, t - DT), l = leftOf(p, t); if (p.swept && x > p.x0 - 90 && x < p.x1 + 90 && y > p.y0 - 260) out.moving = true;
          if (oy <= was + 1.5 && y >= top && x > l - CATCH && x < l + p.w + CATCH) { const sx = lim(x, l + 14, l + p.w - 14); if (!bodyHits(W, sx, top) && (!got || top < got.y)) got = { x: sx, y: top, p }; }
        }
        const b = ceil((oy - .01) / Q); if (b * Q <= y && b * Q >= oy - .01) for (const d of [0, CATCH, -CATCH]) { const a = col(x + d); if (solid(W, a, b) && !solid(W, a, b - 1) && !solid(W, a, b - 2)) { const sx = d > 0 ? max(x, a * Q + 14) : d < 0 ? min(x, (a + 1) * Q - 14) : x; if (bodyHits(W, sx, b * Q)) continue; if (!got || b * Q < got.y) got = { x: sx, y: b * Q, p: null }; break; } }
        if (got && got.p && (got.p.kind === 'bounce' || got.p.kind === 'fling') && hops < 9) {
          const p = got.p; hops++; x = got.x; y = got.y; floating = false;
          if (p.kind === 'fling') { marks.push({ i: n, what: 'fling', p }); dir = p.dir; for (let k = 0, m = round(BEND / DT); k < m; k++) { t += DT; pts.push(x, y + p.sag * sin(PI * .5 * min(1, k / m * 1.25))); } vy = -p.up; vx = dir * p.along; }
          else { marks.push({ i: n, what: 'bounce', p }); if (hops > 2 && hops % 2) dir = -dir; vy = -sqrt(2 * GRAV * p.high); vx = dir * p.along; }
          n = pts.length / 2; pts.push(x, y); continue;
        }
        if (got) { pts.push(x, y); out.end = { what: 'land', ...got }; return out; }
        for (const w of W.waters) if (x > w.x0 && x < w.x1 && y > w.y + 12) { pts.push(x, y); out.end = { what: 'splash', x, y: w.y, p: null }; return out; }
      }
      pts.push(x, y);
    }
    out.end = { what: 'splash', x, y, p: null, lost: true }; return out;
  }

  // what there is to stand on at x, near height y: { y, p }, or null. hold: the thing it's on already
  function floorAt(W, x, y, t, hold, upTo = STEP, downTo = DROP) {
    let best = null; const see = (fy, p) => { const d = abs(fy - y); if (fy >= y - upTo && fy <= y + downTo && (!best || d < best.d - .5)) best = { y: fy, p, d }; }, a = col(x);
    for (let b = ceil((y - upTo) / Q); b * Q <= y + downTo; b++) if (solid(W, a, b) && !solid(W, a, b - 1) && !solid(W, a, b - 2)) see(b * Q, null);
    for (const p of W.plats) { if (p.away || (NO_WALK[p.kind] && p !== hold)) continue; const l = leftOf(p, t); if (x >= l + 8 && x <= l + p.w - 8) see(topOf(p, t), p); }
    return best;
  }
  // along by d, on foot. b: { x, y, p }. Says what stopped it: '' | 'edge' | 'wall' | the turnip in the way
  function walk(W, b, d, t) {
    const nx = b.x + d, f = floorAt(W, nx, b.y, t, b.p);
    if (!f || !floorAt(W, nx + Math.sign(d) * 10, f.y, t, f.p)) { if (bodyHits(W, nx + Math.sign(d) * 4, b.y - 2) && !f) return 'wall'; if (f && bodyHits(W, nx + Math.sign(d) * 12, f.y)) return wallOr(W, nx, f.y, d); if (!f && bodyHits(W, nx + Math.sign(d) * 12, b.y)) return wallOr(W, nx, b.y, d); return 'edge'; }
    if (bodyHits(W, nx, f.y)) return wallOr(W, nx, f.y, d);
    b.x = nx; b.y = f.y; b.p = f.p; return '';
  }
  const wallOr = (W, x, y, d) => W.turnips.find(q => !q.out && y > q.y - 20 && y <= q.y + 20 + q.h && (d > 0 ? q.x0 > x - 30 && q.x0 < x + 70 : q.x1 < x + 30 && q.x1 > x - 70)) || 'wall';
  function pullTurnip(W, q) { q.out = true; for (let b = q.y / Q; b < (q.y + q.h) / Q; b++) for (let a = q.x0 / Q; a < q.x1 / Q; a++) W.grid[b * W.cols + a] = 0; }

  /* ================= the levels: hand-made pieces, joined up ================= */
  /* A piece is written in CELLs. It starts where the last one ended; x goes right and y goes down from the ground there.
     flat(w) ground to walk on   rise(h) the ground goes up (or down, if less than 0)   water(w) a gap with water in it   box: solid
     plat: something to stand on that can be jumped up through   carrot, big: middle of the carrot, or the ground under a big one */
  function builder(level, r) {
    const ops = [], tops = [], W = { level, plats: [], carrots: [], winds: [], brollies: [], waters: [], turnips: [], holes: [], hogs: [], bees: [], foxes: [], signs: [], bits: [], boxes: [], zones: [], mills: [], trees: [], rooms: [] };
    let x = 0, y = 0, x0 = 0, y0 = 0;
    const b = { W, level, r, ops, tops, piece() { x0 = x; y0 = y; }, get x() { return x; }, get y() { return y; },
      flat(w) { for (let i = 0; i < w * 2; i++) tops.push(y); x += w; }, rise(h) { y -= h; },
      water(w, deep = 2.5) { const a = x; for (let i = 0; i < w * 2; i++) tops.push(y + deep); x += w; W.waters.push({ x0: a, x1: x, y: y + .7, h: deep - .7 }); },
      box(dx, dy, w, h, skin) { ops.push([1, x0 + dx, y0 + dy, w, h]); if (skin) W.boxes.push({ x: x0 + dx, y: y0 + dy, w, h, skin }); },
      earth(dx, dy, w, h) { ops.push([1, x0 + dx, y0 + dy, w, h]); }, room(dx, dy, w, h) { ops.push([-1, x0 + dx, y0 + dy, w, h]); W.rooms.push({ x: x0 + dx, y: y0 + dy, w, h }); },
      plat(dx, dy, w, kind, more) { W.plats.push({ kind, x: x0 + dx, y: y0 + dy, w, ...more }); },
      carrot(dx, dy) { W.carrots.push({ x: x0 + dx, y: y0 + dy, size: 1 }); }, big(dx, dy = 0, gold) { W.carrots.push({ x: x0 + dx, y: y0 + dy, size: 3, gold: !!gold }); },
      put(list, dx, dy, more) { W[list].push({ x: x0 + dx, y: y0 + dy, ...more }); }, zone(name) { W.zones.push({ x, name }); } };
    // a room under the ground with a burrow down to it and one back up: a place to explore, not on the way
    b.den = dx => { b.room(dx, 2.5, 8, 4.5); b.put('holes', dx + 1.1, 0, { to: 1 }); b.put('holes', dx + 1.2, 7, { to: -1 }); b.put('holes', dx + 6.8, 7, { to: 1 }); b.put('holes', dx + 7, 0, { to: -1 }); b.plat(dx + 2.9, 5.2, 2.2, 'branch', { skin: 'root' }); b.carrot(dx + 4, 4.7); b.big(dx + 4, 7, true); };
    return b;
  }
  const PIECES = {
    start(b) { b.flat(7.5); b.put('bits', 1.1, 0, { kind: 'door' }); b.carrot(5.6, -.5); },
    // ---- meadow
    log(b) { b.flat(8); b.box(3.5, -1, 1.5, 1, 'log'); b.carrot(4.25, -1.55); b.put('bits', 6.6, 0, { kind: 'snail' }); },
    stairs(b) { b.flat(3); b.rise(1); b.flat(3); b.rise(1.5); b.flat(3); b.carrot(4.5, -1.5); b.put('bits', 7.4, -2.5, { kind: 'bush' }); },
    pond(b) { const w = [0, 2.5, 3.5, 4.5][b.level]; b.flat(2.5); b.water(w); b.flat(2.5); b.carrot(2.5 + w / 2, -2 - w * .12); b.put('bits', 2.5 + w / 2, .7, { kind: 'ducks', w }); },
    hay(b) { b.flat(9.5); b.plat(3.2, -1, 1.9, 'bounce', { high: 420, along: 215, skin: 'hay' }); b.plat(5.6, -4, 2.8, 'branch', { skin: 'shelf' }); b.big(7, -4, true); b.carrot(4.9, -4.9); b.carrot(1.6, -.5); if (b.level > 1) b.den(.6); },
    hayUp(b) { b.flat(7); b.plat(3, -1, 1.9, 'bounce', { high: 500, along: 250, skin: 'hay' }); b.rise(5.5); b.flat(3.5); b.carrot(5, -5.6); b.carrot(9, -6); },
    // ---- garden
    beds(b) { b.flat(11.5); b.box(2.5, -1, 2.5, 1, 'bed'); b.box(7, -1.5, 2, 1.5, 'crate'); b.carrot(3.7, -1.55); b.big(6, 0); if (b.level > 1) b.carrot(8, -2.1); b.put('bits', 10.4, 0, { kind: 'scarecrow' }); },
    turnip(b) { b.flat(11); b.box(4, -7.5, 3.5, 5.5, 'hedge'); b.turnip(5, 1.5); b.carrot(8.6, -.5); b.carrot(1.6, -2.2); },
    hog(b) { b.flat(10); b.put('hogs', 5, 0, { amp: 2.3, T: b.level > 2 ? 7 : 9 }); b.carrot(5, b.level > 1 ? -2.3 : -2); b.put('bits', 1.2, 0, { kind: 'cabbages' }); if (b.level > 1) { b.carrot(1.7, -.5); b.den(.9); } },
    // ---- brook
    lily(b) { const n = b.level === 1 ? 2 : 3, g = [0, 1.3, 1.9, 2.4][b.level], w = 1.8; b.flat(2); b.water(n * w + (n + 1) * g); for (let i = 0; i < n; i++) { b.plat(2 + g + i * (w + g), .5, w, 'lily', { sinks: b.level > 1 ? [0, 0, 3.2, 2.4][b.level] : 0 }); if (i === 1 || b.level > 2) b.carrot(2 + g + i * (w + g) + w / 2, i % 2 ? -.15 : -1.6); } b.flat(2.5); },
    raft(b) { const two = b.level > 2; b.flat(2); b.water(two ? 15 : 9); b.plat(two ? 3.9 : 4.2, .45, two ? 3.2 : 2.8, 'log', { amp: 1.6, T: 8, ph: 0 }); if (two) b.plat(10.9, .45, 3.2, 'log', { amp: 1.6, T: 9, ph: 2 }); b.carrot(two ? 9 : 6.2, -1.7); b.flat(2.5); },
    // ---- wood
    boughs(b) { b.flat(10); b.put('trees', 4.6, 0, { h: 7.4 }); b.plat(1.4, -2.2, 3, 'branch'); b.plat(5.2, -3.7, 3.2, 'branch'); b.carrot(2.9, -2.75); b.carrot(6.8, -4.25); b.rise(5); b.flat(3); b.carrot(11.3, -5.5); },
    bigTree(b) { b.flat(9.5); b.put('trees', 4.6, 0, { h: 12.4 }); b.plat(1, -2.4, 2.8, 'branch'); b.plat(5, -4.7, 2.8, 'branch'); b.plat(1, -7, 2.8, 'branch'); b.plat(5, -8.8, 2.8, 'branch'); b.carrot(6.4, -5.25); b.big(1.9, -7, true); b.rise(10); b.flat(3); },
    fling(b) { b.flat(4.5); b.plat(1.8, -1.5, 2, 'fling', { up: 1250, along: 760, dir: 1, sag: 40 }); b.water(10.5); b.carrot(8.9, -6.4); b.carrot(11.3, -5.2); b.flat(4.5); if (b.level < 3) b.carrot(17, -.5); },
    fox(b) { b.flat(13); b.put('foxes', 6, 0, { x0: 2, x1: 11.4 }); b.box(9, -1.5, 1.6, 1.5, 'stone'); b.carrot(9.8, -2.1); b.carrot(3.4, -.5); b.plat(3.2, -3.1, 2.4, 'branch', { skin: 'shelf' }); b.carrot(4.4, -3.65); },
    hive(b) { b.flat(9); b.put('trees', 5.6, 0, { h: 5.6 }); b.put('bees', 4.6, -1, { T: b.level > 2 ? 5.5 : 7 }); b.carrot(7.6, -.5); },
    puffs(b) { b.flat(2.5); b.water(11); for (const x of [3.3, 7.7]) b.plat(x, 0, 1.8, 'bounce', { high: 300, along: 330, skin: 'puff' }); b.carrot(6.4, -3.6); b.flat(3); },
    burrow(b) { b.flat(5.5); b.put('holes', 3.4, 0, { to: 1 }); b.rise(7); b.flat(4); b.put('holes', 7.2, -7, { to: -1 }); b.carrot(8.6, -7.5); },
    cave(b) {   // in at the bottom, through a room under the ground, and out at the top
      b.flat(10); b.room(1, 2.5, 9, 5); b.put('holes', 2.4, 0, { to: 1 }); b.put('holes', 2.2, 7.5, { to: -1 }); b.put('holes', 8.8, 7.5, { to: 1 }); b.plat(4.4, 5.6, 2.2, 'branch', { skin: 'root' }); b.carrot(5.5, 5.1); b.big(6, 7.5, true); b.rise(6.5); b.flat(4); b.put('holes', 12, -6.5, { to: -1 }); },
    lookout(b) { b.flat(9.5); b.plat(1.5, -2.3, 2.2, 'branch', { skin: 'shelf' }); b.plat(4.6, -4.4, 2.2, 'branch', { skin: 'shelf' }); b.plat(1.3, -6.6, 2.2, 'branch', { skin: 'shelf' }); b.carrot(5.7, -4.95); b.big(2.4, -6.6, true); },
    // ---- hill
    mole(b) { b.flat(7.5); b.plat(4.2, -.25, 2.2, 'mole', { rise: 5, T: 9, ph: 0 }); b.rise(6); b.flat(3.5); b.carrot(8.8, -6.5); b.carrot(1.8, -.5); },
    crumbs(b) { b.flat(2); b.water(10.5); for (let i = 0; i < 3; i++) b.plat(3.2 + i * 3.2, -1 - i, 2, 'crumb'); b.carrot(4.2, -1.6); b.carrot(10.6, -3.6); b.rise(3.5); b.flat(3); },
    mill(b) { b.flat(12); b.put('mills', 6, -5.8, { R: 4.4 }); for (let i = 0; i < 4; i++) b.W.plats.push({ kind: 'sail', x: b.x - 12, y: b.y, w: 1.7, cx: b.x - 6, cy: b.y - 5.8, R: 4.4, T: 22, ph: i * PI / 2 }); b.rise(8); b.flat(4); b.big(13.9, -8); b.carrot(2, -.5); },
    breeze(b) { const w = [0, 5, 8, 9.5][b.level]; b.flat(3); b.water(w); b.W.winds.push({ x0: b.x - w - .6, x1: b.x + .4, y0: b.y - 9, y1: b.y + 1, lift: .6, push: 40 }); b.flat(3.5); b.carrot(3 + w / 2, -4.4); },
    // ---- orchard, and ways down
    down(b) { b.flat(2.5); b.rise(-1.5); b.flat(3); b.rise(-1.5); b.flat(3); b.carrot(4, 1); b.carrot(7, 2.5); },
    float(b) { const far = b.level > 1; b.flat(3); b.put('brollies', 4.1, -2.35); b.rise(far ? -8 : -3); if (far) b.water(7); else b.flat(6); b.carrot(6.6, far ? 2 : -.4); b.flat(4); },
    dive(b) { b.flat(3); b.put('brollies', 4.1, -2.35); b.rise(-13); b.water(11); b.carrot(6.3, 3); b.carrot(10, 7.6); b.carrot(12.6, 9.5); b.flat(4); },
    meet(b) { b.flat(14); b.W.goal = { x: b.x - 4.6, y: b.y }; b.put('bits', 11.8, 0, { kind: 'house' }); b.put('trees', 8.6, 0, { h: 6.4, blossom: true }); },
  };
  // each is a walk through a few kinds of country, and always ends in the orchard
  const LAYOUTS = {
    1: [['Sunny brook', '#meadow start log pond #brook lily #wood boughs #orchard float hay meet'],
      ['Garden path', '#garden start beds turnip #meadow stairs pond #hill breeze #orchard float meet'],
      ['Little wood', '#meadow start log #wood boughs burrow #orchard float #brook lily #orchard meet']],
    2: [['Over the hill', '#meadow start hayUp #garden hog turnip #brook lily #wood burrow #hill breeze #orchard float meet'],
      ['Through the wood', '#garden start beds #wood boughs fling hive #brook float raft #hill mole #orchard meet'],
      ['The high meadow', '#garden start turnip #meadow hay #hill mole crumbs #wood cave #orchard float float meet']],
    3: [['The windmill', '#meadow start #brook raft #wood bigTree fox cave #hill crumbs mill #orchard dive meet'],
      ['Under and over', '#garden start turnip hog #wood cave puffs bigTree #hill breeze mole #orchard dive meet'],
      ['The long way round', '#brook start lily #wood bigTree fling #hill mole mill #orchard dive #garden hog #wood burrow #orchard meet']],
  };

  function makeWorld(level, n, seed = n + 1) {
    const r = random(seed), b = builder(level, r), W = b.W, [name, plan] = LAYOUTS[level][n]; W.name = name; W.id = `${level}.${n}`;
    b.turnip = (dx, w) => { const x = b.x - 11 + dx; b.ops.push([3, x, b.y - 2, w, 2]); W.turnips.push({ x0: x, x1: x + w, y: b.y - 2, h: 2 }); };
    for (const word of plan.split(' ')) { if (word[0] === '#') { b.zone(word.slice(1)); continue; } b.piece(); const from = b.x; W.signs.push({ x: from + .6, y: b.y }); PIECES[word](b); }
    // from CELLs to units, with sky above and earth below
    let hi = 1e9, lo = -1e9; for (const y of b.tops) { hi = min(hi, y); lo = max(lo, y); } for (const [, , y, , h] of b.ops) { hi = min(hi, y); lo = max(lo, y + h); } for (const p of W.plats) hi = min(hi, p.y - (p.R || 0));
    const up = 7 - hi, tall = ceil(lo + up + 3.5); W.cols = b.tops.length; W.rows = tall * 2; W.w = W.cols * Q; W.h = W.rows * Q; W.grid = new Uint8Array(W.cols * W.rows); W.cave = new Uint8Array(W.cols * W.rows);
    b.tops.forEach((y, a) => { for (let q = round((y + up) * 2); q < W.rows; q++) W.grid[q * W.cols + a] = 1; });
    for (const [v, x, y, w, h] of b.ops) for (let q = round((y + up) * 2); q < round((y + h + up) * 2); q++) for (let a = round(x * 2); a < round((x + w) * 2); a++) { W.grid[q * W.cols + a] = max(0, v); if (v < 0) W.cave[q * W.cols + a] = 1; }
    for (const q of W.boxes) for (let c = round((q.y + up) * 2); c < round((q.y + q.h + up) * 2); c++) for (let a = round(q.x * 2); a < round((q.x + q.w) * 2); a++) W.grid[c * W.cols + a] = 2;
    const big = (o, xs, ys, sizes) => { for (const k of xs) if (k in o) o[k] *= CELL; for (const k of ys) if (k in o) o[k] = (o[k] + up) * CELL; for (const k of sizes) if (k in o) o[k] *= CELL; };
    for (const k in W) if (Array.isArray(W[k])) for (const o of W[k]) big(o, k === 'hogs' || k === 'plats' ? ['x', 'cx', 'amp'] : ['x', 'x0', 'x1'], ['y', 'y0', 'y1', 'cy'], ['w', 'R', 'rise', 'h']);
    big(W.goal, ['x'], ['y'], []); W.start = { x: 2.6 * CELL, y: up * CELL };
    W.plats.forEach((p, i) => { p.id = i; p.swept = !!MOVES[p.kind]; const m = p.kind === 'log' ? p.amp : 0; p.x0 = p.R ? p.cx - p.R - p.w / 2 : p.x - m; p.x1 = p.R ? p.cx + p.R + p.w / 2 : p.x + p.w + m; p.y0 = p.R ? p.cy - p.R : p.y - (p.rise || 0); });
    W.holes.forEach((h, i) => { h.other = W.holes[i + h.to]; h.pair = min(i, i + h.to) / 2; });
    W.zones.forEach((z, i) => { z.x1 = W.zones[i + 1] ? W.zones[i + 1].x : W.w; });
    return W;
  }

  /* ================= the checker: every place it can get to, and the way on from each =================
     explore() is a generator, so the help for a stuck child can work it out a little at a time.
     A place is a spot on the ground (every 20 units) or on a thing. graph: key -> { x, y, p, on: [{ to, walk | jump | hole | pull }], far: seconds from the goal } */
  const PRESSES = Array.from({ length: 11 }, (_, i) => i / 10), keyOf = (x, y, p) => p && p.swept ? `p${p.id}:${round(lim(x, .2, .8) * 3)}` : `${round(x / 20)}:${round(y)}`;
  const mover = p => p && p.swept;
  function* explore(W, from = W.start) {
    const graph = new Map(), queue = [], out = {}, got = new Set(), eaten = pts => { for (let i = 0; i < pts.length; i += 6) near(pts[i], pts[i + 1]); };
    const near = (x, y) => { for (const c of W.carrots) if (!got.has(c) && abs(c.x - x) < MUNCH && hypot(c.x - x, c.y - (c.size > 1 ? 34 : 0) - y + 38) < MUNCH) got.add(c); };
    const node = (x, y, p, t) => { let k; if (mover(p)) k = keyOf((x - leftOf(p, t)) / p.w, 0, p); else { let rx = round(x / 20) * 20; for (const q of [rx, rx - 20, rx + 20]) { const f = floorAt(W, q, y, 0, p); if (f && abs(f.y - y) < 2 && !bodyHits(W, q, y)) { rx = q; break; } } x = rx; k = keyOf(x, y, p); } if (!graph.has(k)) { graph.set(k, { k, x, y, p, on: [], far: 1e9 }); queue.push(k); } return k; };
    node(from.x, from.y, from.p || null, 0);
    while (queue.length) {
      const k = queue.pop(), n = graph.get(k), { p } = n, ride = mover(p), at = ride ? +k.split(':')[1] / 3 : 0, times = ride ? Array.from({ length: 24 }, (_, i) => i * p.T / 24 + (i % 5) * p.T) : [0], seen = new Set();
      const edge = (to, how) => { const id = to + Object.keys(how)[0] + (how.dir || '') + (how.c ?? ''); if (to === k || seen.has(id)) return; seen.add(id); n.on.push({ to, ...how }); };
      if (!ride) near(n.x, n.y);
      for (const t of times) {
        const x = ride ? leftOf(p, t) + at * p.w : n.x, y = ride ? topOf(p, t) : n.y;
        for (const dir of [-1, 1]) {
          for (const u of p && !ride || ride ? [t] : W.plats.some(q => q.kind === 'mole' && abs(q.x + q.w / 2 - x) < q.w) ? [0, 3, 5] : [t]) { const b = { x, y, p }, stop = walk(W, b, dir * 20, u); if (!stop) edge(node(b.x, b.y, b.p, u), { walk: dir }); else if (stop.x0) { const past = dir > 0 ? stop.x1 + 30 : stop.x0 - 30; edge(node(past, n.y, null, 0), { pull: 1 }); } }
          for (const c of PRESSES) {
            jump(W, x, y, { dir, c }, t, out); let again = out.moving && !ride ? 16 : 0;
            for (let i = 0; ; i++) { const e = out.end; if (e.lost) W.lost = (W.lost || 0) + 1; eaten(out.pts); if (e.what === 'land') edge(node(e.x, e.y, e.p, out.t0 + out.pts.length / 2 * DT), { jump: 1, dir, c, wait: ride || again > 0 }); if (i >= again) break; jump(W, x, y, { dir, c }, i * 1.37 + .5, out); }
          }
        }
      }
      if (!ride) for (const h of W.holes) if (abs(h.x - n.x) < 24 && abs(h.y - n.y) < 4) edge(node(h.other.x, h.other.y, null, 0), { hole: 1 });
      if (p && (p.kind === 'crumb' || p.sinks)) { jump(W, n.x, n.y + 2, {}, 0, out); p.away = true; jump(W, n.x, n.y + 2, {}, 0, out); p.away = false; if (out.end.what === 'land') edge(node(out.end.x, out.end.y, out.end.p, 0), { fall: 1 }); }
      yield 0;
    }
    // how wide each jump is: how many presses next to each other land on the same thing
    const same = (a, b) => { const m = graph.get(a), n = graph.get(b); return m.p === n.p && abs(m.y - n.y) < 2 && abs(m.x - n.x) < 130; };
    for (const n of graph.values()) for (const e of n.on) if (e.jump) { e.wide = 1; for (const s of [-1, 1]) for (let i = 1; i < 11; i++) if (n.on.some(f => f.jump && f.dir === e.dir && abs(f.c - e.c - s * i / 10) < .01 && same(f.to, e.to))) e.wide++; else break; }
    yield 0;
    // and back from the goal: the quickest way on, with easy jumps counting as quicker
    const back = new Map(), cost = e => e.walk ? .09 : e.jump ? 2 + 5 / e.wide ** 1.5 + (e.wait ? 3 : 0) + (e.c > .85 ? .5 : 0) : e.fall ? 30 : 2; for (const n of graph.values()) for (const e of n.on) { if (!back.has(e.to)) back.set(e.to, []); back.get(e.to).push([n, e]); }
    let edge = []; for (const n of graph.values()) if (n.y === W.goal.y && n.x > W.goal.x - 500) { n.far = 0; edge.push(n); }
    for (let i = 0; edge.length; i++) { const next = new Set(); for (const n of edge) for (const [m, e] of back.get(n.k) || []) { const d = n.far + cost(e); if (d < m.far - 1e-6) { m.far = d; m.next = e; next.add(m); } } edge = [...next]; if (i % 8 === 7) yield 0; }
    return { graph, got };
  }
  const finish = g => { for (;;) { const s = g.next(); if (s.done) return s.value; } };
  // what's wrong with a level, in words; nothing if it's right
  function check(W) {
    const bad = [], { graph, got } = finish(explore(W)); let worst = 9, jumps = 0;
    const start = graph.get(keyOf(round(W.start.x / 20) * 20, W.start.y, null)); if (!start || start.far > 1e8) bad.push('no way to the end');
    const shut = [...graph.values()].filter(n => n.far > 1e8); if (shut.length) bad.push(`${shut.length} places with no way on, such as ${shut[0].k}`);
    W.carrots.forEach((c, i) => { if (!got.has(c)) bad.push(`carrot ${i + 1} at ${round(c.x / CELL * 10) / 10}, ${round(c.y / CELL * 10) / 10} can't be reached`); });
    const way = []; for (let n = start, i = 0; n && n.next && i < 3000; i++, n = graph.get(n.next.to)) { if (n.next.jump) { jumps++; worst = min(worst, n.next.wide); way.push([round(n.x), n.next.dir, n.next.c, n.next.wide, n.next.wait ? 'moving' : '']); } }
    if (W.lost) bad.push(W.lost + ' jumps that never come down');
    return { bad, places: graph.size, jumps, worst, way, carrots: W.carrots.length, screens: [round(W.w / 120) / 10, round(W.h / 80) / 10] };
  }

  /* ================= pictures, each drawn once ================= */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, al = 1) => `rgba(${c.map(round).join()},${al})`, mix = (a, b, t) => css(blend(rgb(a), rgb(b), t)), fade = (h, al) => css(rgb(h), al);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  // a picture w x h; ax, ay is the point it's placed and turned by
  function pic(w, h, draw, ax = w / 2, ay = h / 2, res = 1.5) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ax, ay); g.lineCap = g.lineJoin = 'round'; draw(g); return { c, w, h, ax, ay }; }
  const circle = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const shape = (g, d, fill, line, w = 2) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } };
  const down = (g, y0, y1, ...cols) => { const s = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const across = (g, x0, x1, ...cols) => { const s = g.createLinearGradient(x0, 0, x1, 0); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const ballOf = (g, x, y, r, light, main, dark) => { const s = g.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r); s.addColorStop(0, light); s.addColorStop(.6, main); s.addColorStop(1, dark); return s; };
  const ball = (g, x, y, r, ...cols) => circle(g, x, y, r, ballOf(g, x, y, r, ...cols));
  const turned = (g, x, y, a, draw) => { g.save(); g.translate(x, y); g.rotate(a); draw(g); g.restore(); };
  const petal = (g, len, wide, fill, rib) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .25, -wide, len * .85, -wide * .9, len, 0); g.bezierCurveTo(len * .85, wide * .9, len * .25, wide, 0, 0); g.fillStyle = fill; g.fill(); if (rib) { g.strokeStyle = rib; g.lineWidth = max(1, wide * .14); g.beginPath(); g.moveTo(len * .08, 0); g.quadraticCurveTo(len * .5, -wide * .12, len * .86, 0); g.stroke(); } };
  const glowPic = (col, r = 60) => pic(r * 2, r * 2, g => { const s = g.createRadialGradient(0, 0, 0, 0, 0, r), c = rgb(col); s.addColorStop(0, css(c, .8)); s.addColorStop(.35, css(c, .32)); s.addColorStop(.7, css(c, .08)); s.addColorStop(1, css(c, 0)); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); }, r, r, .6);
  const heartPath = (g, k) => { g.beginPath(); g.moveTo(0, 9 * k); g.bezierCurveTo(-16 * k, -3 * k, -9 * k, -15 * k, 0, -6 * k); g.bezierCurveTo(9 * k, -15 * k, 16 * k, -3 * k, 0, 9 * k); };
  // a soft round clump of leaves: many small balls, lighter towards the top left
  function leaves(g, r, x, y, rx, ry, [light, main, dark], n = 46, spot) {
    for (const [c, k, dx, dy] of [[dark, 1, 0, 7], [main, .93, -2, 0]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, q = .55 + r() * .32; circle(g, x + dx + cos(a) * rx * q * k, y + dy + sin(a) * ry * q * k, (rx + ry) * .17 * (.8 + r() * .5), c); }
    oval(g, x, y, rx * .72, ry * .72, main);
    for (let i = 0; i < n * 1.6; i++) { const a = r() * TAU, q = sqrt(r()) * .9, px = cos(a) * q, py = sin(a) * q, lit = (-px - py * 1.3) * .5 + .3; g.globalAlpha = .55; turned(g, x + px * rx, y + py * ry, r() * TAU, h => petal(h, 15 + r() * 7, 5.5, lit > r() * .8 ? light : lit < -.1 ? dark : main)); } g.globalAlpha = 1;
    if (spot) for (let i = 0; i < n * .8; i++) { const a = r() * TAU, q = sqrt(r()) * .95; spot(g, x + cos(a) * rx * q, y + sin(a) * ry * q, r); }
  }
  const flower = (g, x, y, s, col, heart = '#ffe08a', n = 5) => { for (let i = 0; i < n; i++) turned(g, x, y, i * TAU / n - PI / 2, h => petal(h, 9 * s, 4.6 * s, col)); circle(g, x, y, 2.9 * s, heart); };
  const blossomSpot = (g, x, y, r) => flower(g, x, y, .62 + r() * .35, r() < .5 ? '#ffe3ec' : '#ffc3d6', '#f58aa8');

  // ---- the kinds of country: sky (top, middle, low), grass, earth, far hills, leaves
  const LAND = {
    meadow: { sky: ['#78c6f0', '#b4e3f6', '#fdf5d8'], grass: ['#b4e566', '#84c846', '#4f9238'], earth: ['#dba876', '#bb8152', '#875539'], far: ['#b9dfc0', '#8fcf8f'], leaf: ['#c4e879', '#83c453', '#4c9146'] },
    garden: { sky: ['#83caf0', '#c6e9f2', '#fff1cd'], grass: ['#c3e673', '#92ca4c', '#5f9c3c'], earth: ['#c98e63', '#a06a47', '#6f432f'], far: ['#c6e2b4', '#a5d285'], leaf: ['#b9e27a', '#77ba58', '#438649'] },
    brook: { sky: ['#70c4de', '#b0e5e1', '#effbdd'], grass: ['#a6e6a4', '#64c17b', '#37895f'], earth: ['#d2bd9b', '#a58f70', '#6f6350'], far: ['#b2dfd0', '#84caae'], leaf: ['#b3e59a', '#62b878', '#358463'] },
    wood: { sky: ['#8acbbd', '#c0e4b4', '#f8f4c4'], grass: ['#a6d174', '#68a653', '#3b7243'], earth: ['#ab8262', '#7c5946', '#503730'], far: ['#abd3a8', '#7dba8a'], leaf: ['#a9d56f', '#5f9f54', '#336d48'] },
    hill: { sky: ['#63b2ec', '#a4d8f6', '#ffefd6'], grass: ['#d3ec78', '#a5cf52', '#6b9f40'], earth: ['#e3bc8a', '#bf8e60', '#8c6143'], far: ['#c3dfd0', '#a0cfa6'], leaf: ['#cdea7c', '#8fc455', '#578f45'] },
    orchard: { sky: ['#e59bb0', '#fbc59e', '#fff0c0'], grass: ['#e6e47a', '#bcc853', '#809b40'], earth: ['#e0a679', '#b87856', '#844f3f'], far: ['#f1c9ae', '#dfb58c'], leaf: ['#ffe4ee', '#ffbcd2', '#ee8fb0'] },
  };

  function rabbit(P) {   // the parts of a rabbit, facing right, in the colours given
    const A = {}, rim = (g, w = 2.2) => { g.strokeStyle = fade(P.dark, .75); g.lineWidth = w; g.stroke(); };
    A.body = pic(80, 90, g => { g.beginPath(); g.moveTo(-6, -34); g.bezierCurveTo(-34, -30, -38, 24, -12, 29); g.bezierCurveTo(4, 32, 24, 30, 25, 10); g.bezierCurveTo(26, -10, 18, -32, -6, -34); g.fillStyle = ballOf(g, -4, 0, 42, P.light, P.fur, P.dark); g.fill(); rim(g); oval(g, 11, 6, 13, 20, fade(P.belly, .95), -.1); g.strokeStyle = fade(P.dark, .4); g.lineWidth = 2.4; g.beginPath(); g.arc(-10, 14, 15, -2.3, .3); g.stroke(); });
    A.head = pic(86, 74, g => { g.beginPath(); g.moveTo(-22, 4); g.bezierCurveTo(-26, -24, 0, -32, 14, -25); g.bezierCurveTo(28, -19, 36, -2, 30, 10); g.bezierCurveTo(24, 24, -14, 28, -22, 4); g.fillStyle = ballOf(g, 2, -4, 38, P.light, P.fur, P.dark); g.fill(); rim(g); oval(g, 21, 9, 13, 10, P.belly); if (P.patch) { g.save(); g.clip(); g.restore(); } circle(g, -3, 10, 7.5, 'rgba(255,120,130,.34)'); shape(g, 'M23 0 C26 -3 32 -3 33 0 C32 4 29 6 28 6 C26 6 24 4 23 0 Z', P.nose); circle(g, 26.5, .2, 1.3, 'rgba(255,255,255,.8)'); g.strokeStyle = fade(P.dark, .55); g.lineWidth = 1.5; g.beginPath(); g.moveTo(13, 9); g.lineTo(-1, 6); g.moveTo(13, 12); g.lineTo(0, 14); g.stroke(); }, 36, 40, 2);
    const eyes = draw => pic(46, 34, draw, 12, 17, 2), eye = (g, x, k) => { oval(g, x, 0, 6.6 * k, 9, '#3a2b35'); oval(g, x + .4, 3.4, 4.4 * k, 4.4, '#7a5564'); circle(g, x + 2.1 * k, -3.6, 2.9 * k, '#fff'); circle(g, x - 2 * k, 3, 1.3, 'rgba(255,255,255,.9)'); };
    A.eyes = { open: eyes(g => { eye(g, 0, 1); eye(g, 19, .82); }), shut: eyes(g => { g.strokeStyle = '#3a2b35'; g.lineWidth = 2.8; for (const [x, k] of [[0, 6.5], [19, 5]]) { g.beginPath(); g.arc(x, -2, k, .35, PI - .35); g.stroke(); } }),
      glad: eyes(g => { g.strokeStyle = '#3a2b35'; g.lineWidth = 3; for (const [x, k] of [[0, 6.5], [19, 5]]) { g.beginPath(); g.arc(x, 4, k, PI + .3, -.3); g.stroke(); } }), wide: eyes(g => { for (const [x, k] of [[0, 1], [19, .84]]) { oval(g, x, -1, 8.4 * k, 11, '#fff'); oval(g, x + 1, 0, 5 * k, 7, '#3a2b35'); circle(g, x + 2.4, -3, 2.2, '#fff'); } }) };
    const mouth = draw => pic(30, 26, draw, 15, 10, 2);
    A.mouth = { smile: mouth(g => { g.strokeStyle = '#8b4a50'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 0); g.moveTo(-6, 0); g.quadraticCurveTo(-3, 4, 0, 0); g.quadraticCurveTo(3, 4, 5, 0); g.stroke(); }), open: mouth(g => { oval(g, 0, 4, 6, 6.6, '#8b3f4c'); oval(g, 0, 7.5, 4, 3, '#ff97a2'); g.fillStyle = '#fff'; g.fillRect(-2.6, -2, 5.2, 4); }), chew: mouth(g => { g.strokeStyle = '#8b4a50'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-5, 3); g.quadraticCurveTo(0, 0, 5, 3); g.stroke(); }) };
    A.cheek = pic(36, 30, g => { oval(g, 0, 0, 13, 11, ballOf(g, 0, 0, 14, P.light, P.belly, P.fur)); g.strokeStyle = fade(P.dark, .4); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 12, .3, 2.2); g.stroke(); });
    const ear = (far) => [pic(34, 46, g => { g.beginPath(); g.moveTo(-7, 4); g.bezierCurveTo(-13, -12, -13, -26, -10, -33); g.lineTo(10, -33); g.bezierCurveTo(13, -24, 11, -10, 7, 4); g.closePath(); g.fillStyle = far ? mix(P.fur, P.dark, .45) : across(g, -12, 12, P.light, P.fur); g.fill(); g.strokeStyle = fade(P.dark, .7); g.lineWidth = 2; g.beginPath(); g.moveTo(-7, 4); g.bezierCurveTo(-13, -12, -13, -26, -10, -33); g.moveTo(10, -33); g.bezierCurveTo(13, -24, 11, -10, 7, 4); g.stroke(); if (!far) { g.fillStyle = P.inner; g.beginPath(); g.moveTo(-1, 0); g.bezierCurveTo(-6, -12, -6, -26, -4, -33); g.lineTo(6, -33); g.bezierCurveTo(8, -22, 6, -8, 3, 0); g.fill(); } }, 17, 40),
      pic(34, 44, g => { const tip = P.patch && !far ? P.patch : null; g.beginPath(); g.moveTo(-10, 2); g.bezierCurveTo(-10, -16, -5, -30, 1, -33); g.bezierCurveTo(8, -28, 11, -14, 10, 2); g.closePath(); g.fillStyle = tip ? down(g, -33, 2, tip, tip, P.fur) : far ? mix(P.fur, P.dark, .45) : across(g, -12, 12, P.light, P.fur); g.fill(); g.strokeStyle = fade(P.dark, .7); g.lineWidth = 2; g.beginPath(); g.moveTo(-10, 2); g.bezierCurveTo(-10, -16, -5, -30, 1, -33); g.bezierCurveTo(8, -28, 11, -14, 10, 2); g.stroke(); if (!far) { g.fillStyle = P.inner; g.beginPath(); g.moveTo(-4, 2); g.bezierCurveTo(-4, -12, -1, -22, 2, -25); g.bezierCurveTo(6, -18, 6, -8, 6, 2); g.fill(); } }, 17, 38)];
    A.ear = ear(false); A.earFar = ear(true);
    const foot = c => pic(46, 24, g => { g.beginPath(); g.moveTo(-14, 5); g.bezierCurveTo(-18, -8, -4, -10, 6, -7); g.bezierCurveTo(18, -6, 20, 5, 14, 6); g.closePath(); g.fillStyle = c[0]; g.fill(); g.strokeStyle = fade(P.dark, .75); g.lineWidth = 2; g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(11, -2); g.lineTo(14, -1); g.moveTo(10, 2); g.lineTo(14, 2); g.stroke(); });
    A.foot = foot([P.light]); A.footFar = foot([mix(P.fur, P.dark, .4)]);
    A.paw = pic(24, 30, g => { g.beginPath(); g.ellipse(0, 7, 6.4, 10, 0, 0, TAU); g.fillStyle = P.light; g.fill(); rim(g, 1.8); }, 12, 7);
    A.tail = pic(40, 40, g => { for (let i = 0; i < 9; i++) circle(g, cos(i * .7) * 8, sin(i * .7) * 8, 7, i > 3 && i < 7 ? '#fff' : P.belly); ball(g, 0, 0, 10, '#fff', P.belly, P.light); });
    if (P.scarf) { A.scarf = pic(56, 26, g => { g.beginPath(); g.ellipse(0, 0, 22, 8.5, .08, 0, TAU); g.fillStyle = down(g, -9, 9, P.scarf[0], P.scarf[1]); g.fill(); g.strokeStyle = P.scarf[2]; g.lineWidth = 1.6; g.stroke(); for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(i * 6, -6); g.lineTo(i * 6 + 1, 7); g.globalAlpha = .4; g.stroke(); } }); A.scarfEnd = pic(44, 22, g => { g.beginPath(); g.moveTo(2, -5); g.quadraticCurveTo(-16, -9, -32, -6); g.lineTo(-31, 6); g.quadraticCurveTo(-16, 3, 2, 5); g.closePath(); g.fillStyle = P.scarf[1]; g.fill(); g.strokeStyle = P.scarf[2]; g.lineWidth = 1.6; g.stroke(); g.fillStyle = P.scarf[3]; g.fillRect(-27, -7, 4, 13); g.fillRect(-19, -7, 4, 12); }, 36, 11); }
    if (P.bow) { A.bow = pic(44, 34, g => { for (const e of [-1, 1]) { g.save(); g.scale(e, 1); shape(g, 'M0 0 C6 -14 20 -12 18 0 C20 11 6 11 0 0 Z', down(g, -12, 10, P.bow[0], P.bow[1]), P.bow[2], 1.5); g.restore(); } circle(g, 0, 0, 4.6, P.bow[0]); }); A.crown = pic(64, 30, g => { g.strokeStyle = '#6fb257'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 4, 21, 6, 0, PI, TAU); g.stroke(); for (let i = 0; i < 5; i++) flower(g, -20 + i * 10, 2 - sin(i / 4 * PI) * 5, .72, '#fff', '#ffd257', 7); }); }
    return A;
  }

  const ribbon = (g, x, y, s, c = '#ff6f9f', d = '#d8487c') => { for (const e of [-1, 1]) { g.save(); g.translate(x, y); g.scale(e * s, s); shape(g, 'M0 0 C6 -13 20 -11 18 0 C20 10 6 10 0 0 Z', c, d, 1.5); shape(g, 'M1 2 C8 10 8 18 13 26 L5 24 L1 30 C2 18 0 10 1 2 Z', c, d, 1.5); g.restore(); } circle(g, x, y, 4.5 * s, '#ff9dbd'); };
  const wood = (g, x, y, w, h, c = ['#d9a66c', '#b57f4b', '#8a5a34'], r = 4) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = w > h ? down(g, y, y + h, c[0], c[1]) : across(g, x, x + w, c[0], c[1]); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 2; g.stroke(); g.globalAlpha = .35; g.lineWidth = 1.4; g.beginPath(); if (w > h) for (let i = 1; i < 3; i++) { g.moveTo(x + 8, y + h * i / 3); g.bezierCurveTo(x + w * .3, y + h * i / 3 - 3, x + w * .6, y + h * i / 3 + 3, x + w - 8, y + h * i / 3); } else for (let i = 1; i < 3; i++) { g.moveTo(x + w * i / 3, y + 8); g.lineTo(x + w * i / 3 + 1, y + h - 8); } g.stroke(); g.globalAlpha = 1; };
  const carrotAt = (g, k, gold) => { const c = gold ? ['#fff1a0', '#ffc933', '#dd9412'] : ['#ffb864', '#ff8a2b', '#dd6512'];
    for (const [a, l] of [[-.55, 20], [.5, 20], [-.2, 27], [.18, 26]]) turned(g, 0, -16 * k, -PI / 2 + a, h => { petal(h, l * k, 5.4 * k, a < 0 ? '#7cc653' : '#5eae47', '#3f8a3a'); });
    g.beginPath(); g.moveTo(-11 * k, -13 * k); g.bezierCurveTo(-9 * k, -21 * k, 9 * k, -21 * k, 11 * k, -13 * k); g.bezierCurveTo(12 * k, 4 * k, 5 * k, 20 * k, 0, 25 * k); g.bezierCurveTo(-5 * k, 20 * k, -12 * k, 4 * k, -11 * k, -13 * k); g.fillStyle = across(g, -12 * k, 12 * k, c[0], c[1], c[2]); g.fill(); g.strokeStyle = fade(c[2], .9); g.lineWidth = 1.8; g.stroke();
    g.lineWidth = 2; g.strokeStyle = fade(c[2], .7); for (const [x, y, w] of [[-9, -6, 7], [3, 0, 6], [-6, 8, 5]]) { g.beginPath(); g.moveTo(x * k, y * k); g.quadraticCurveTo((x + w / 2) * k, (y + 2) * k, (x + w) * k, y * k); g.stroke(); } oval(g, -4 * k, -10 * k, 2.6 * k, 5 * k, 'rgba(255,255,255,.5)', .2); };

  function makeArt() {
    const A = {}, W = '#ffffff';
    A.boy = rabbit({ light: '#fbe3bf', fur: '#ecc692', dark: '#b98754', belly: '#fff6e6', inner: '#f5b3a2', nose: '#e8808a', patch: '#a9713f', scarf: ['#7fd08a', '#4faa6c', '#2f7d50', '#fff3c4'] });
    A.girl = rabbit({ light: '#ffe2ec', fur: '#fdb6cf', dark: '#d9719b', belly: '#fff7fa', inner: '#ff8fb5', nose: '#e85f8d', bow: ['#ff8cb4', '#f0538b', '#c43a70'] });
    A.carrot = pic(60, 84, g => carrotAt(g, 1), 30, 48, 1.6); A.gold = pic(60, 84, g => carrotAt(g, 1, true), 30, 48, 1.6);
    // a big one in the ground, with 0, 1 and 2 bites taken
    A.big = [false, true].map(gold => [0, 1, 2].map(n => pic(110, 130, g => { g.save(); g.beginPath(); g.rect(-60, -130, 120, 130); g.clip(); g.translate(0, -26); carrotAt(g, 2.05, gold); g.restore(); g.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[20, -48], [-18, -40]].slice(0, n)) for (const [a, b] of [[0, 0], [-4, -11], [-3, 11]]) circle(g, x + a * Math.sign(x), y + b, 12, '#000'); g.globalCompositeOperation = 'source-over'; oval(g, 0, 1, 34, 8, '#8f5b3c'); oval(g, 0, -1, 30, 5, '#b57b50'); }, 55, 118)));
    A.glow = { warm: glowPic('#ffe79a'), pink: glowPic('#ffa9c9'), white: glowPic('#ffffff'), lamp: glowPic('#ffcf70', 90) };
    A.heart = pic(36, 34, g => { heartPath(g, 1); g.fillStyle = down(g, -12, 10, '#ff9fc0', '#f4588f'); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke(); oval(g, -5, -5, 3, 2, 'rgba(255,255,255,.8)', -.6); }, 18, 17, 2);
    A.spark = pic(40, 40, g => { g.fillStyle = '#fffbe2'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = i % 2 ? 4 : 17; g.lineTo(cos(a) * q, sin(a) * q); } g.fill(); });
    A.dust = pic(36, 36, g => circle(g, 0, 0, 15, 'rgba(255,248,226,.85)')); A.drop = pic(20, 24, g => { shape(g, 'M0 -10 C6 -2 7 8 0 9 C-7 8 -6 -2 0 -10 Z', '#bdeaf6', '#fff', 1.5); });
    A.crumb = pic(14, 14, g => { g.fillStyle = '#ff9a3d'; g.beginPath(); g.roundRect(-5, -4, 10, 8, 3); g.fill(); }); A.clod = pic(24, 22, g => ball(g, 0, 0, 9, '#dba876', '#b07a4f', '#7c5138'));
    A.leaf = pic(26, 18, g => petal(g, 20, 7, '#b6d86a', '#7fa844'), 3, 9); A.petal = pic(20, 14, g => petal(g, 14, 6, '#ffc9da', '#f7a2bd'), 3, 7); A.seed = pic(26, 34, g => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.5; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(sin(i * .42) * 12, -cos(i * .42) * 12); g.stroke(); circle(g, sin(i * .42) * 12, -cos(i * .42) * 12, 1.6, W); } g.strokeStyle = '#c9b184'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 12); g.stroke(); });
    A.bubble = pic(190, 190, g => { const s = g.createRadialGradient(0, 0, 40, 0, 0, 88); s.addColorStop(0, 'rgba(255,255,255,.05)'); s.addColorStop(.8, 'rgba(214,244,255,.25)'); s.addColorStop(1, 'rgba(255,255,255,.75)'); circle(g, 0, 0, 88, s); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 88, 0, TAU); g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 70, PI * 1.08, PI * 1.4); g.stroke(); }, 95, 95, 1);
    A.dot = pic(24, 24, g => { circle(g, 0, 0, 9, '#fff'); g.strokeStyle = '#f2793a'; g.lineWidth = 3; g.stroke(); }); A.dotEnd = pic(24, 24, g => { circle(g, 0, 0, 9, '#fff'); g.strokeStyle = '#4a9fd8'; g.lineWidth = 3; g.stroke(); });
    const print = c => pic(70, 60, g => { oval(g, 0, 8, 16, 13, c); for (const [x, y, a] of [[-18, -6, -.5], [-7, -17, -.15], [7, -17, .15], [18, -6, .5]]) oval(g, x, y, 6.5, 8.5, c, a); }, 35, 32, 1.6);
    A.print = pic(110, 74, g => { oval(g, 0, 22, 44, 11, 'rgba(255,255,255,.55)'); g.strokeStyle = W; g.lineWidth = 5; for (const s of [5, 0]) { const q = print(s ? W : '#f2793a'); g.drawImage(q.c, -35 - s * .8, -35 - s * .8, 70 + s * 1.6, 60 + s * 1.6); } }, 55, 52);
    A.wet = pic(110, 74, g => { g.lineWidth = 5; for (const [rx, al] of [[42, .9], [26, 1]]) { g.strokeStyle = `rgba(255,255,255,${al})`; g.beginPath(); g.ellipse(0, 12, rx, rx * .27, 0, 0, TAU); g.stroke(); } for (const [x, y, k] of [[0, -14, 1.5], [-22, -2, 1], [22, -2, 1]]) { g.save(); g.translate(x, y); g.scale(k, k); shape(g, 'M0 -10 C6 -2 7 8 0 9 C-7 8 -6 -2 0 -10 Z', '#4a9fd8', W, 3); g.restore(); } }, 55, 52);
    A.hand = pic(70, 84, g => { shape(g, 'M-8 30 C-22 18 -30 4 -24 0 C-18 -3 -13 6 -10 8 L-10 -24 C-10 -33 3 -33 3 -24 L3 -4 C4 -9 13 -9 14 -2 C16 -6 24 -4 24 2 C27 0 32 3 31 8 C31 22 26 28 22 34 Z', '#fff3df', '#8a5a44', 3); }, 32, 8);
    A.ring = pic(210, 210, g => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 96, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(242,121,58,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 96, 0, TAU); g.stroke(); }, 105, 105, 1);
    // ---- things to stand on, as wide as they need to be
    A.made = new Map();
    // ---- who lives here
    A.hog = pic(104, 78, g => { for (let k = 0; k < 2; k++) for (let i = 0; i < 24; i++) { const a = PI * .93 + i / 23 * PI * 1.02, q = 30 - k * 7; turned(g, -6 + cos(a) * q * .9, 4 + sin(a) * q * .82, a, h => petal(h, 17, 4.6, k ? (i % 2 ? '#a87a55' : '#8f6346') : (i % 2 ? '#7b523c' : '#916447'))); } oval(g, -6, 4, 29, 24, '#8a5f45'); for (let i = 0; i < 30; i++) { const a = PI + i * 1.9 % PI, q = 6 + i * 3.1 % 20; turned(g, -6 + cos(a) * q, 4 + sin(a) * q * .8, a, h => petal(h, 10, 2.6, '#c29468')); } shape(g, 'M12 -10 C28 -12 42 4 44 12 C40 22 20 26 8 24 C4 12 6 -4 12 -10 Z', '#f6dcb8', '#a97a55', 1.8); circle(g, 44, 11, 4.4, '#4a3138'); circle(g, 26, 4, 3.8, '#3a2b35'); circle(g, 27.3, 2.7, 1.3, W); circle(g, 20, 13, 4.5, 'rgba(255,120,120,.35)'); g.strokeStyle = '#8b4a50'; g.lineWidth = 1.8; g.beginPath(); g.arc(33, 13, 5, .5, 2.2); g.stroke(); for (const x of [-20, -4, 14]) oval(g, x, 28, 7, 4, '#d9ab80'); }, 52, 46);
    A.hogBall = pic(84, 84, g => { for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; turned(g, cos(a) * (24 - k * 8), sin(a) * (24 - k * 8), a, h => petal(h, 15, 4.6, k ? '#a87a55' : i % 2 ? '#7b523c' : '#916447')); } circle(g, 0, 0, 20, '#8a5f45'); for (let i = 0; i < 16; i++) { const a = i * 2.4; turned(g, cos(a) * 11, sin(a) * 11, a, h => petal(h, 10, 2.6, '#c29468')); } oval(g, 8, 8, 8, 6, '#f6dcb8'); g.strokeStyle = '#3a2b35'; g.lineWidth = 2; g.beginPath(); g.arc(8, 6, 3, .3, PI - .3); g.stroke(); });
    A.bee = pic(44, 38, g => { oval(g, -5, -10, 8, 10, 'rgba(255,255,255,.85)', -.5); oval(g, 5, -11, 7, 9, 'rgba(255,255,255,.75)', .3); oval(g, 0, 2, 13, 9.5, '#ffd044'); g.save(); g.beginPath(); g.ellipse(0, 2, 13, 9.5, 0, 0, TAU); g.clip(); g.fillStyle = '#5b4038'; g.fillRect(-7, -9, 4, 22); g.fillRect(0, -9, 4, 22); g.restore(); circle(g, 9, 0, 2, '#3a2b35'); g.strokeStyle = '#8b4a50'; g.lineWidth = 1.4; g.beginPath(); g.arc(9, 3, 2.4, .4, 2); g.stroke(); });
    A.hive = pic(110, 120, g => { for (let i = 0; i < 6; i++) { const w = [20, 32, 40, 42, 38, 28][i]; g.beginPath(); g.roundRect(-w, -46 + i * 15, w * 2, 19, 9); g.fillStyle = across(g, -w, w, '#ffe093', '#efb54c', '#c98a32'); g.fill(); g.strokeStyle = 'rgba(160,105,40,.5)'; g.lineWidth = 1.6; g.stroke(); } oval(g, 0, 20, 11, 10, '#6b4428'); g.strokeStyle = '#8a5a34'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -62); g.stroke(); }, 55, 66);
    const foxHead = (g, x, y, face) => { g.save(); g.translate(x, y); for (const [a, b] of [[-14, -14], [10, -17]]) { shape(g, `M${a - 8} ${b + 8} L${a - 2} ${b - 16} L${a + 11} ${b + 4} Z`, '#f0853c', '#b85a24', 2); shape(g, `M${a - 3} ${b + 4} L${a} ${b - 8} L${a + 6} ${b + 3} Z`, '#5b3530'); } shape(g, 'M-24 0 C-26 -18 -8 -22 2 -21 C20 -20 24 -6 40 5 C40 10 34 13 26 13 C10 20 -20 18 -24 0 Z', down(g, -22, 16, '#ffa65c', '#ee7f36'), '#b85a24', 2); shape(g, 'M-18 10 C-4 2 8 4 24 4 C32 4 38 5 39 8 C36 13 32 13 26 13 C10 19 -10 18 -18 10 Z', '#fff2dc'); circle(g, 39, 5, 4.3, '#3a2b35'); g.strokeStyle = '#3a2b35'; g.lineWidth = 2.4; if (face === 'sleep') { g.beginPath(); g.arc(2, -4, 5.5, .3, PI - .3); g.stroke(); } else if (face === 'peep') { oval(g, 2, -3, 4.6, 3, W); circle(g, 3.4, -2.6, 2.3, '#3a2b35'); g.beginPath(); g.moveTo(-4, -5); g.lineTo(8, -5); g.stroke(); } else { oval(g, 3, -4, 4.8, 6, '#3a2b35'); circle(g, 4.6, -6, 2, W); } g.lineWidth = 2; g.strokeStyle = '#8b4a50'; g.beginPath(); g.arc(24, 7, 6, .4, 2); g.stroke(); g.restore(); };
    A.foxRun = [0, 1].map(k => pic(190, 120, g => { const L = k ? [[-34, -.6], [-24, .7], [22, -.5], [32, .6]] : [[-34, .5], [-24, -.4], [22, .5], [32, -.5]]; for (const [x, a] of L) turned(g, x, -26, PI / 2 + a, h => { h.beginPath(); h.roundRect(0, -6, 30, 12, 6); h.fillStyle = '#8f4a2c'; h.fill(); }); shape(g, 'M-38 -40 C-70 -52 -88 -40 -92 -26 C-74 -18 -56 -20 -36 -26 Z', '#f0853c', '#b85a24', 2); shape(g, 'M-92 -26 C-90 -38 -82 -44 -74 -44 C-76 -34 -78 -26 -76 -21 Z', '#fff2dc'); shape(g, 'M-44 -30 C-46 -52 -10 -52 20 -52 C42 -52 46 -36 38 -24 C20 -16 -30 -14 -44 -30 Z', down(g, -54, -16, '#ffa65c', '#ee7f36'), '#b85a24', 2); shape(g, 'M14 -28 C26 -24 36 -26 40 -32 C40 -20 26 -14 12 -20 Z', '#fff2dc'); foxHead(g, 44, -56, 'run'); }, 100, 100));
    A.foxNap = ['sleep', 'peep'].map(face => pic(170, 90, g => { shape(g, 'M-58 0 C-66 -40 -24 -52 8 -48 C44 -44 56 -20 50 0 Z', down(g, -50, 0, '#ffa65c', '#ee7f36'), '#b85a24', 2); foxHead(g, 26, -20, face); shape(g, 'M-58 2 C-62 -18 -40 -24 -12 -16 C4 -12 16 -8 24 2 Z', '#f6924a', '#b85a24', 2); shape(g, 'M24 2 C14 -10 4 -12 -4 -14 C-2 -8 2 -2 4 2 Z', '#fff2dc'); }, 85, 78));
    A.snail = pic(84, 62, g => { shape(g, 'M-34 22 C-20 10 4 14 18 12 C22 2 22 -6 28 -8 C38 -8 38 8 34 16 C32 24 -20 26 -34 22 Z', '#f8d9a8', '#b98754', 1.8); g.strokeStyle = '#b98754'; g.lineWidth = 2.5; for (const x of [27, 34]) { g.beginPath(); g.moveTo(x, -6); g.lineTo(x + 2, -19); g.stroke(); circle(g, x + 2, -20, 3.2, '#3a2b35'); } ball(g, -6, 0, 20, '#ffd9e6', '#e88fb4', '#b85f8c'); g.strokeStyle = '#a14b78'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .36, q = 17 - i * .4; g.lineTo(-6 + cos(a) * q, sin(a) * q); } g.stroke(); g.strokeStyle = '#8b4a50'; g.lineWidth = 1.6; g.beginPath(); g.arc(32, 4, 3.4, .2, 1.8); g.stroke(); }, 42, 38);
    A.duck = pic(90, 76, g => { shape(g, 'M-36 4 C-40 -8 -34 -14 -26 -10 C-12 -4 0 -6 8 -10 C28 -10 32 8 20 18 C4 26 -28 24 -36 4 Z', down(g, -12, 22, W, '#f3e7cf'), '#c3a77e', 2); circle(g, 16, -18, 14, W); g.strokeStyle = '#c3a77e'; g.lineWidth = 2; g.beginPath(); g.arc(16, -18, 14, 2.4, TAU + .9); g.stroke(); shape(g, 'M28 -20 C36 -22 42 -17 42 -14 C38 -11 32 -11 28 -13 Z', '#ffb02e', '#d98412', 1.5); circle(g, 20, -21, 2.6, '#3a2b35'); shape(g, 'M-20 2 C-8 -6 6 0 8 8 C-2 16 -16 14 -20 2 Z', '#f6ecd8', '#c3a77e', 1.6); }, 45, 50);
    A.duckling = pic(54, 48, g => { shape(g, 'M-20 4 C-22 -3 -16 -6 -12 -3 C-4 0 2 -2 6 -5 C16 -4 16 8 8 12 C-2 15 -16 14 -20 4 Z', '#ffe066', '#d9a92c', 1.6); circle(g, 8, -9, 9, '#ffe987'); shape(g, 'M15 -11 C20 -12 24 -9 24 -7 C21 -5 18 -5 15 -6 Z', '#ff9d2e'); circle(g, 11, -11, 1.9, '#3a2b35'); oval(g, -5, 4, 7, 4, '#ffd23f', .2); }, 27, 30);
    A.bird = [0, 1].map(k => pic(90, 76, g => { shape(g, 'M-20 2 L-40 -6 L-36 8 Z', '#4f8fd0'); ball(g, 0, 0, 20, '#bfe2ff', '#6fb2ec', '#4580c0'); oval(g, 6, 8, 12, 9, '#fff1d8'); circle(g, 11, -6, 3, '#3a2b35'); circle(g, 12, -7, 1, W); shape(g, 'M18 -4 L29 0 L18 4 Z', '#ffb02e'); turned(g, -4, -2, k ? -2.1 : 2.2, h => petal(h, 32, 12, '#4f8fd0', '#3a74b4')); }, 45, 42));
    A.fly = ['#ffb13d', '#8fb8ff', '#ff9fc4', '#fff3a8'].map(c => [1, .35].map(k => pic(40, 34, g => { for (const e of [-1, 1]) { g.save(); g.scale(e * k, 1); oval(g, 8, -5, 8, 8, c, .4); oval(g, 6, 6, 5.5, 6, c, -.3); circle(g, 9, -6, 2.5, 'rgba(255,255,255,.8)'); g.restore(); } g.fillStyle = '#5b4038'; g.beginPath(); g.roundRect(-1.5, -9, 3, 18, 2); g.fill(); })));
    A.ladybird = pic(36, 28, g => { shape(g, 'M-13 6 C-13 -12 11 -12 11 6 Z', '#f0524a', '#a83030', 1.6); circle(g, 12, 2, 5, '#3a2b35'); circle(g, 13.5, .5, 1.3, W); for (const [x, y] of [[-6, 0], [1, -4], [4, 3]]) circle(g, x, y, 2.3, '#3a2b35'); }, 18, 20);
    A.moleHead = pic(70, 60, g => { shape(g, 'M-26 30 C-30 -10 -14 -24 0 -24 C14 -24 30 -10 26 30 Z', down(g, -24, 30, '#8d7f94', '#665a70'), '#4a3f54', 2); oval(g, 0, 2, 13, 9, '#f3c3c0'); circle(g, 0, -3, 5, '#e8808a'); g.strokeStyle = '#2f2735'; g.lineWidth = 2.5; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * 13, -7, 4, PI + .3, -.3); g.stroke(); } g.strokeStyle = '#8b4a50'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 2, 6, .4, PI - .4); g.stroke(); shape(g, 'M-20 -16 C-18 -30 18 -30 20 -16 C10 -21 -10 -21 -20 -16 Z', '#ffcf45', '#c98f1e', 1.8); circle(g, 0, -24, 5, '#fff6c8'); }, 35, 28);
    A.lamp = pic(60, 110, g => { g.strokeStyle = '#8a6244'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -60); g.lineTo(0, -16); g.stroke(); shape(g, 'M-15 -16 L15 -16 L19 18 L-19 18 Z', '#ffe9a0', '#a8713f', 3); shape(g, 'M-17 -16 C-12 -28 12 -28 17 -16 Z', '#c98a4e', '#8a5a34', 2); circle(g, 0, 4, 7, '#fffbe0'); }, 30, 62);
    A.shroom = pic(110, 74, g => { for (const [x, h, c] of [[-34, 26, '#8fe0d0'], [-10, 46, '#c3aaff'], [16, 32, '#ffb3d0'], [36, 20, '#8fe0d0']]) { g.fillStyle = '#fff1d6'; g.beginPath(); g.roundRect(x - 4, -h, 8, h + 2, 3); g.fill(); shape(g, `M${x - 15} ${2 - h} C${x - 13} ${-22 - h} ${x + 13} ${-22 - h} ${x + 15} ${2 - h} Z`, c, 'rgba(255,255,255,.5)', 1.5); circle(g, x - 4, -h - 7, 2.4, '#fff'); } }, 55, 70);
    A.zed = pic(30, 30, g => { shape(g, 'M-8 -9 L8 -9 L-8 9 L8 9', null, '#fff', 5); shape(g, 'M-8 -9 L8 -9 L-8 9 L8 9', null, '#7f8fc8', 2.6); }); A.straw = pic(24, 10, g => { g.strokeStyle = '#f3cf6a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-9, 1); g.lineTo(9, -1); g.stroke(); });
    // little rooms in the deep earth, with somebody asleep or something kept in each
    const nook = draw => pic(230, 170, g => { shape(g, 'M-96 44 C-108 -10 -72 -66 0 -68 C74 -66 108 -8 96 44 C60 60 -60 60 -96 44 Z', '#3c2530', 'rgba(255,226,180,.28)', 7); const s = g.createRadialGradient(0, -14, 6, 0, 0, 98); s.addColorStop(0, 'rgba(255,206,120,.75)'); s.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = s; g.fillRect(-100, -66, 200, 120); shape(g, 'M-94 42 C-60 34 60 34 94 42 C60 58 -60 58 -94 42 Z', '#8a5f45'); g.strokeStyle = '#6b4a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -66); g.lineTo(0, -46); g.stroke(); shape(g, 'M-10 -46 L10 -46 L13 -26 L-13 -26 Z', '#ffe9a0', '#a8713f', 2.5); draw(g); }, 115, 90, 1.25);
    const sleepy = (g, x, y) => { g.strokeStyle = '#3a2b35'; g.lineWidth = 2.2; for (const e of [-7, 7]) { g.beginPath(); g.arc(x + e, y, 3.6, .3, PI - .3); g.stroke(); } circle(g, x, y + 6, 2.4, '#e8808a'); };
    A.nook = [nook(g => { wood(g, -58, 14, 116, 30, ['#d9a66c', '#a8713f', '#6f4726'], 8); ball(g, -26, 2, 19, '#f3d3ae', '#d0a07a', '#a87650'); for (const e of [-40, -14]) circle(g, e, -13, 8, '#d0a07a'); oval(g, -26, 12, 26, 9, '#fff6e4'); sleepy(g, -26, 1); shape(g, 'M-12 14 C0 -4 44 -4 54 14 L54 34 L-12 34 Z', '#86c5d8', '#4f93ba', 2); for (let i = 0; i < 4; i++) circle(g, 2 + i * 14, 14 + i % 2 * 9, 3.6, '#fff3c4'); }),
      nook(g => { for (const [x, y] of [[-46, 30], [-24, 32], [-2, 30], [20, 33], [42, 30], [-35, 13], [-12, 14], [10, 14], [31, 14], [-23, -3], [-1, -2], [20, -2]]) { ball(g, x, y, 11, '#f0c48a', '#c98a4e', '#935c30'); shape(g, `M${x - 12} ${y - 3} C${x - 11} ${y - 15} ${x + 11} ${y - 15} ${x + 12} ${y - 3} Z`, '#8a5f3f'); } }),
      nook(g => { g.strokeStyle = '#f2a9a0'; g.lineWidth = 17; g.beginPath(); g.moveTo(-56, 30); g.bezierCurveTo(-34, 4, -12, 50, 10, 28); g.bezierCurveTo(20, 16, 26, 10, 36, 10); g.stroke(); g.strokeStyle = 'rgba(200,110,110,.5)'; g.lineWidth = 2; for (const [x, y] of [[-40, 18], [-20, 27], [0, 32]]) { g.beginPath(); g.moveTo(x - 3, y - 7); g.lineTo(x + 3, y + 8); g.stroke(); } circle(g, 38, 9, 13, '#f7bdb4'); sleepy(g, 38, 6); shape(g, 'M24 1 C26 -18 44 -22 62 -10 C50 -10 52 -4 52 2 Z', '#7fa8e0', '#4f78b8', 2); circle(g, 62, -9, 5, '#fff'); }),
      nook(g => { for (const [x, h, c] of [[-54, 42, '#8fe0d0'], [-34, 58, '#b9a2ff'], [44, 50, '#8fe0d0'], [60, 34, '#ffb3d0']]) { g.fillStyle = '#fff1d6'; g.fillRect(x - 4, 42 - h, 8, h); shape(g, `M${x - 16} ${44 - h} C${x - 14} ${18 - h} ${x + 14} ${18 - h} ${x + 16} ${44 - h} Z`, c); } for (let i = 0; i < 26; i++) { const a = i * .5, q = 25 - i * .85; if (q > 1) circle(g, 4 + cos(a) * q, 20 + sin(a) * q, 5, i % 2 ? '#f0dfc2' : '#d9c09a'); } })];
    // ---- scenery that stands about
    const tuft = (cols, n, h) => pic(70, 60, g => { for (let i = 0; i < n; i++) { const u = i / (n - 1) - .5, x = u * 34, lean = u * 26, t = h * (.7 + .45 * abs(sin(i * 2.3))); g.fillStyle = down(g, 0, -t, cols[2], cols[i % 2]); g.beginPath(); g.moveTo(x - 3.2, 3); g.quadraticCurveTo(x - 1 + lean * .3, -t * .6, x + lean, -t); g.quadraticCurveTo(x + 3 + lean * .3, -t * .5, x + 3.2, 3); g.fill(); } }, 35, 54);
    const stalks = (draw, h = 74, w = 70) => pic(w, h, draw, w / 2, h - 6), stem = (g, x, lean, h, c = '#5ea04a') => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 2); g.quadraticCurveTo(x, -h * .5, x + lean, -h); g.stroke(); };
    A.front = {}; A.back = {};
    for (const z in LAND) { const L = LAND[z], col = { meadow: ['#fff', '#ffd6e6', '#ffe27a'], garden: ['#ff9d6e', '#ffe27a', '#ffc3de'], brook: ['#9fb8ff', '#fff', '#c8a8ff'], wood: ['#fff', '#b9a2ff', '#ffdfa0'], hill: ['#ff9fb0', '#fff', '#9ecbff'], orchard: ['#ffb1cb', '#fff3c9', '#ffd0dd'] }[z];
      A.front[z] = [tuft(L.grass, 7, 26), tuft(L.grass, 9, 36), ...col.map((c, i) => stalks(g => { for (const [x, l, h] of [[-10, -6, 30 + i * 5], [8, 7, 42 - i * 4]]) { stem(g, x, l, h); turned(g, x, -h * .35, -.6 + i, q => petal(q, 13, 4, L.grass[1])); flower(g, x + l, -h, 1.05, c, i === 1 ? '#f7a84a' : '#ffd257', 5 + i); } }))];
      A.back[z] = [pic(190, 130, g => leaves(g, random(3), 0, -40, 72, 44, L.leaf, 30, z === 'orchard' ? blossomSpot : null), 95, 112, 1.2), pic(150, 110, g => leaves(g, random(8), 0, -32, 54, 36, L.leaf, 24, z === 'garden' ? (h, x, y, r) => r() < .5 && circle(h, x, y, 3.6, '#ff7d6e') : null), 75, 96, 1.2)]; }
    A.back.garden.push(pic(190, 90, g => { for (let i = 0; i < 9; i++) wood(g, -88 + i * 20, -62 + (i % 2) * 4, 13, 64, ['#fff6e4', '#eadbc0', '#bfa684'], 6); wood(g, -92, -44, 184, 9, ['#fff6e4', '#eadbc0', '#bfa684']); wood(g, -92, -20, 184, 9, ['#fff6e4', '#eadbc0', '#bfa684']); }, 95, 84)); A.back.garden.push(stalks(g => { stem(g, 0, 4, 120, '#4f9a45'); for (const [y, a] of [[-30, -.5], [-52, -2.6], [-76, -.5]]) turned(g, 1, y, a, q => petal(q, 32, 12, '#78bd50', '#4f9a45')); for (let i = 0; i < 14; i++) turned(g, 4, -122, i * TAU / 14, q => petal(q, 34, 8, i % 2 ? '#ffc933' : '#ffb01f')); ball(g, 4, -122, 15, '#a8713f', '#7c4a2a', '#5a3320'); }, 168, 90));
    A.back.brook.push(stalks(g => { for (const [x, l, h] of [[-14, -8, 96], [0, 3, 122], [13, 10, 84]]) { stem(g, x, l, h, '#4d9a68'); g.strokeStyle = '#8a5a34'; g.lineWidth = 11; g.beginPath(); g.moveTo(x + l * .92, -h + 12); g.lineTo(x + l, -h - 10); g.stroke(); } for (const e of [-1, 1]) turned(g, e * 4, 0, -PI / 2 + e * .35, q => petal(q, 82, 7, '#6cc183', '#3f8f63')); }, 146, 80));
    A.back.wood.push(pic(150, 110, g => { for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * .38, l = 78 - abs(i - 3) * 7; for (let k = 2; k < 9; k++) { const u = k / 9, x = cos(a) * l * u, y = sin(a) * l * u + u * u * 16; for (const e of [-1, 1]) turned(g, x, y, a + e * 1.1, q => petal(q, 19 * (1.1 - u), 4.6, i % 2 ? '#6fb45c' : '#4f9654')); } } }, 75, 98)); A.back.wood.push(pic(96, 70, g => { for (const [x, h, r] of [[-20, 24, 17], [10, 36, 22], [32, 16, 12]]) { g.fillStyle = '#fff1d6'; g.beginPath(); g.roundRect(x - 5, -h, 10, h + 3, 4); g.fill(); shape(g, `M${x - r} ${-h + 3} C${x - r} ${-h - r} ${x + r} ${-h - r} ${x + r} ${-h + 3} Z`, '#e9b06a', '#b87a3c', 1.6); circle(g, x - 4, -h - 5, 2.6, '#fff1d6'); circle(g, x + 5, -h - 3, 2, '#fff1d6'); } }, 48, 62));
    A.back.hill.push(pic(130, 74, g => { shape(g, 'M-58 4 C-62 -26 -34 -44 -8 -40 C22 -52 58 -26 56 4 Z', down(g, -46, 4, '#e8e0cf', '#b6ab98'), '#8c816f', 2); shape(g, 'M-50 -10 C-30 -24 -8 -20 10 -26 M4 -8 C20 -14 36 -12 48 -6', null, 'rgba(140,129,111,.6)', 3); oval(g, -18, -33, 20, 5, '#a8cf68', -.15); }, 65, 66)); A.back.hill.push(stalks(g => { for (const [x, l, h] of [[-12, -6, 48], [10, 5, 66]]) { stem(g, x, l, h, '#8aa84e'); for (let i = 0; i < 18; i++) { const a = i * TAU / 18; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + l, -h); g.lineTo(x + l + cos(a) * 14, -h + sin(a) * 14); g.stroke(); circle(g, x + l + cos(a) * 14, -h + sin(a) * 14, 1.9, '#fff'); } circle(g, x + l, -h, 3, '#c9b184'); } }, 96, 80));
    A.back.orchard.push(pic(120, 90, g => { shape(g, 'M-44 -50 L44 -50 L36 2 L-36 2 Z', '#d9a66c', '#8a5a34', 2); for (let i = 0; i < 7; i++) ball(g, -36 + i * 12, -52 - (i % 2) * 8, 11, '#ffc2b0', '#ef6a5a', '#b83d42'); for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(138,90,52,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-42 + i * 2, -40 + i * 12); g.lineTo(42 - i * 2, -40 + i * 12); g.stroke(); } g.beginPath(); g.arc(0, -50, 40, PI * 1.05, -PI * .05); g.strokeStyle = '#a8713f'; g.lineWidth = 5; g.globalCompositeOperation = 'destination-over'; g.stroke(); }, 60, 82));
    A.post = [0, 1].map(k => pic(70, 110, g => { wood(g, -5, -88, 10, 92); ribbon(g, 0, -70, 1.15); if (k) { heartPath(g, .9); } }, 35, 104));
    A.scarecrow = pic(150, 200, g => { wood(g, -5, -120, 10, 124); wood(g, -56, -112, 112, 9); shape(g, 'M-34 -116 L34 -116 L44 -40 L-44 -40 Z', down(g, -116, -40, '#e8705c', '#c94f46'), '#933636', 2); shape(g, 'M-34 -116 L-66 -106 L-58 -84 L-34 -92 Z M34 -116 L66 -106 L58 -84 L34 -92 Z', '#d95c4e', '#933636', 2); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { g.strokeStyle = '#f0cd6a'; g.lineWidth = 3; g.beginPath(); g.moveTo(e * 60, -98 + i * 3); g.lineTo(e * 74, -102 + i * 7); g.stroke(); } ball(g, 0, -138, 24, '#fff0c0', '#f2d184', '#d1a550'); shape(g, 'M-38 -152 C-20 -164 20 -164 38 -152 C20 -148 -20 -148 -38 -152 Z M-20 -156 C-18 -184 18 -184 20 -156 Z', '#a8824c', '#6f5128', 2); circle(g, -8, -139, 3, '#3a2b35'); circle(g, 9, -139, 3, '#3a2b35'); shape(g, 'M-9 -130 Q0 -122 10 -130', null, '#8b4a50', 2.2); circle(g, 0, -134, 2.6, '#e8808a'); }, 75, 194);
    A.cabbages = pic(150, 54, g => { for (const x of [-50, 0, 50]) { for (let i = 0; i < 7; i++) turned(g, x, -6, -PI / 2 + (i - 3) * .48, q => petal(q, 30 - abs(i - 3) * 2, 12, i % 2 ? '#8ecf8a' : '#6fba78', '#c9efb8')); ball(g, x, -15, 13, '#e6f8c8', '#a8dc98', '#6fba78'); } }, 75, 48);
    A.door = pic(210, 190, g => { shape(g, 'M-96 4 C-100 -96 -50 -136 0 -138 C54 -136 100 -96 96 4 Z', down(g, -138, 4, '#a9d95f', '#6fae45'), '#4f8a38', 3); g.beginPath(); g.arc(0, -46, 46, PI, 0); g.lineTo(46, 4); g.lineTo(-46, 4); g.closePath(); g.fillStyle = '#8a5a34'; g.fill(); g.beginPath(); g.arc(0, -46, 37, PI, 0); g.lineTo(37, 4); g.lineTo(-37, 4); g.closePath(); g.fillStyle = across(g, -37, 37, '#77b8d8', '#4f93ba'); g.fill(); g.strokeStyle = 'rgba(40,80,110,.5)'; g.lineWidth = 2; for (const x of [-13, 13]) { g.beginPath(); g.moveTo(x, -80); g.lineTo(x, 2); g.stroke(); } circle(g, 24, -36, 4.5, '#ffd257'); circle(g, 0, -56, 11, '#fff3c4'); g.strokeStyle = '#8a5a34'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -56, 11, 0, TAU); g.moveTo(-11, -56); g.lineTo(11, -56); g.moveTo(0, -67); g.lineTo(0, -45); g.stroke(); for (let i = 0; i < 9; i++) flower(g, -82 + i * 20, -46 - sin(i / 8 * PI) * 74, .9, ['#fff', '#ffd6e6', '#ffe27a'][i % 3]); }, 105, 184);
    A.house = pic(330, 290, g => { shape(g, 'M-150 4 C-156 -130 -90 -206 0 -210 C92 -206 156 -130 150 4 Z', down(g, -210, 4, '#e3e27a', '#a9b84e'), '#7f9440', 3); wood(g, 62, -250, 34, 70, ['#e08a6c', '#b85f4c', '#8a3f38']); g.beginPath(); g.arc(-22, -62, 62, PI, 0); g.lineTo(40, 4); g.lineTo(-84, 4); g.closePath(); g.fillStyle = '#8a5a34'; g.fill(); g.beginPath(); g.arc(-22, -62, 51, PI, 0); g.lineTo(29, 4); g.lineTo(-73, 4); g.closePath(); g.fillStyle = '#4a2c2a'; g.fill(); const glow = g.createRadialGradient(-22, -40, 5, -22, -40, 70); glow.addColorStop(0, '#ffe9a8'); glow.addColorStop(1, 'rgba(255,170,80,.35)'); g.fillStyle = glow; g.fill(); for (const x of [84]) { circle(g, x, -84, 30, '#8a5a34'); circle(g, x, -84, 23, '#ffdf8a'); g.strokeStyle = '#8a5a34'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 24, -84); g.lineTo(x + 24, -84); g.moveTo(x, -108); g.lineTo(x, -60); g.stroke(); wood(g, x - 32, -58, 64, 12); for (let i = 0; i < 5; i++) flower(g, x - 25 + i * 12.5, -62, .95, i % 2 ? '#ff9fc0' : '#fff'); } for (let i = 0; i < 13; i++) { const u = i / 12; flower(g, -138 + u * 276, -66 - sin(u * PI) * 132, 1.15, ['#ffc3d6', '#fff', '#ff9fc0'][i % 3]); } heartPath(g, 1.5); g.save(); g.translate(-22, -140); heartPath(g, 1.4); g.fillStyle = '#ff6f9f'; g.fill(); g.restore(); }, 165, 282, 1.3);
    A.blanket = pic(260, 50, g => { shape(g, 'M-118 4 L-84 -22 L92 -22 L122 4 Z', '#fff7ea', '#d9b9a0', 2); g.save(); g.clip(new Path2D('M-118 4 L-84 -22 L92 -22 L122 4 Z')); g.fillStyle = 'rgba(255,125,160,.45)'; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(i * 36 - 8, -24); g.lineTo(i * 36 + 10, -24); g.lineTo(i * 46 + 12, 6); g.lineTo(i * 46 - 10, 6); g.fill(); } g.fillRect(-130, -13, 260, 7); g.restore(); }, 130, 42);
    A.burrow = ['#ffd27a', '#8fd6f2', '#ff9fc0', '#b6e57a', '#c9a8ff'].map(rim => pic(150, 130, g => { shape(g, 'M-70 4 C-74 -70 -36 -100 0 -102 C38 -100 74 -70 70 4 Z', down(g, -102, 4, '#c99663', '#8f5f40'), '#6f462f', 3); g.beginPath(); g.arc(0, -38, 38, PI, 0); g.lineTo(38, 4); g.lineTo(-38, 4); g.closePath(); g.fillStyle = down(g, -76, 4, '#2c1a1e', '#553428'); g.fill(); g.strokeStyle = rim; g.lineWidth = 9; g.beginPath(); g.arc(0, -38, 42, PI * .98, TAU * 1.005); g.stroke(); const q = print(rim); g.drawImage(q.c, -17, -99, 34, 29); }, 75, 122));
    A.turnip = pic(190, 240, g => { for (let i = 0; i < 7; i++) turned(g, 0, -118, -PI / 2 + (i - 3) * .36, q => petal(q, 92 - abs(i - 3) * 8, 19, i % 2 ? '#7cc653' : '#5dab4b', '#3f8a3a')); g.beginPath(); g.moveTo(0, -128); g.bezierCurveTo(50, -138, 72, -98, 66, -62); g.bezierCurveTo(60, -22, 22, -8, 5, 20); g.lineTo(-5, 20); g.bezierCurveTo(-22, -8, -60, -22, -66, -62); g.bezierCurveTo(-72, -98, -50, -138, 0, -128); g.fillStyle = down(g, -130, 10, '#c06bb6', '#e3a3d6', '#fff3ec', '#fff8ef'); g.fill(); g.strokeStyle = '#a8609c'; g.lineWidth = 2.5; g.stroke(); circle(g, -20, -66, 5, '#3a2b35'); circle(g, 20, -66, 5, '#3a2b35'); circle(g, -18, -68, 1.8, W); circle(g, 22, -68, 1.8, W); circle(g, -32, -54, 7, 'rgba(255,110,140,.4)'); circle(g, 32, -54, 7, 'rgba(255,110,140,.4)'); shape(g, 'M-7 -56 Q0 -49 7 -56', null, '#8b4a70', 2.5); }, 95, 206);
    A.brolly = pic(150, 190, g => { g.strokeStyle = '#5ea04a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 92); g.quadraticCurveTo(6, 40, 0, -30); g.stroke(); for (let i = 0; i < 9; i++) { const a = PI + (i + .5) / 9 * PI; turned(g, 0, -28, a, q => petal(q, 64, 19, i % 2 ? '#ff9fc4' : '#ffc3da', '#f0709f')); } shape(g, 'M-20 -30 C-16 -48 16 -48 20 -30 Z', '#ffd257', '#dd9a2a', 2); }, 75, 95);
    A.mill = pic(300, 560, g => { shape(g, 'M-96 4 L-62 -380 L62 -380 L96 4 Z', across(g, -96, 96, '#fff8ea', '#f2e2c6', '#d3b994'), '#a98a63', 3); shape(g, 'M-76 -376 C-66 -448 66 -448 76 -376 Z', down(g, -440, -376, '#ef8a72', '#c95a4e'), '#933f38', 3); for (const [x, y] of [[-16, -290], [18, -180]]) { g.beginPath(); g.roundRect(x - 17, y - 22, 34, 44, 15); g.fillStyle = '#8fd0ee'; g.fill(); g.strokeStyle = '#8a5a34'; g.lineWidth = 5; g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(x - 17, y); g.lineTo(x + 17, y); g.moveTo(x, y - 22); g.lineTo(x, y + 22); g.stroke(); } g.beginPath(); g.arc(-4, -56, 32, PI, 0); g.lineTo(28, 4); g.lineTo(-36, 4); g.closePath(); g.fillStyle = '#a8713f'; g.fill(); g.strokeStyle = '#6f4726'; g.lineWidth = 4; g.stroke(); }, 150, 548, 1);
    A.sailArm = pic(390, 96, g => { wood(g, 0, -5, 352, 10); g.fillStyle = 'rgba(255,250,236,.95)'; g.strokeStyle = '#c9a97c'; g.lineWidth = 2; g.beginPath(); g.rect(96, 5, 236, 40); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,145,120,.75)'; for (let i = 0; i < 3; i++) g.fillRect(112 + i * 78, 7, 34, 36); }, 6, 48, 1);
    A.cloud = [0, 1, 2].map(k => pic(340, 150, g => { const r = random(k + 4); for (const [c, d] of [['rgba(214,232,246,.9)', 8], ['rgba(255,255,255,.96)', 0]]) for (let i = 0; i < 9; i++) { const u = i / 8; circle(g, -120 + u * 240, 20 - sin(u * PI) * 34 - random(i + k * 9)() * 16 + d, 26 + sin(u * PI) * 24, c); } }, 170, 90, .7));
    A.sun = pic(460, 460, g => { const s = g.createRadialGradient(0, 0, 30, 0, 0, 228); s.addColorStop(0, 'rgba(255,250,214,1)'); s.addColorStop(.2, 'rgba(255,241,180,.85)'); s.addColorStop(.45, 'rgba(255,232,160,.28)'); s.addColorStop(1, 'rgba(255,232,160,0)'); g.fillStyle = s; g.fillRect(-230, -230, 460, 460); }, 230, 230, .5);
    return A;
  }

  // something to stand on, as wide as it is. Its top left corner is where it's placed
  function platPic(p, W) {
    const w = p.w, skin = p.skin || p.kind, leg = p.leg || 0, zone = zoneAt(W, p.x + w / 2)[0], key = [p.kind, skin, round(w), round(leg), skin === 'branch' ? zone : ''].join(); if (art.made.has(key)) return art.made.get(key);
    const L = LAND[zone], r = random(round(w) + 5), side = (h, top, draw, more = 30, res) => pic(w + more * 2, h + top, draw, more, top, res);
    const make = {
      branch: () => side(80, 46, g => { g.beginPath(); g.moveTo(-14, 2); g.bezierCurveTo(w * .3, 0, w * .7, 0, w + 10, 2); g.bezierCurveTo(w + 20, 8, w + 16, 20, w, 21); g.bezierCurveTo(w * .7, 20, w * .3, 30, -14, 32); g.closePath(); g.fillStyle = down(g, 0, 32, '#b08258', '#7f5a40'); g.fill(); g.strokeStyle = '#5f4130'; g.lineWidth = 2; g.stroke(); for (const u of [.08, .36, .68, .97]) for (let i = 0; i < 6; i++) turned(g, w * u, 16, PI * .5 + (i - 2.5) * .45, q => petal(q, 26 + r() * 10, 9, zone === 'orchard' ? ['#ffe3ec', '#ffc3d6'][i % 2] : L.leaf[i % 3], L.leaf[2])); g.fillStyle = L.grass[0]; g.beginPath(); g.moveTo(-10, 6); for (let i = 0; i <= 12; i++) g.quadraticCurveTo(-10 + (w + 20) * (i - .5) / 12, i % 2 ? 15 : 10, -10 + (w + 20) * i / 12, 7); g.lineTo(w + 8, 0); g.quadraticCurveTo(w / 2, -6, -10, 0); g.fill(); }),
      shelf: () => side(leg + 20, 20, g => { for (const x of [18, w - 30]) wood(g, x, 10, 12, leg, ['#c9a06c', '#a87c4c', '#7c5632']); wood(g, -8, 0, w + 16, 16, ['#edc98e', '#cf9f62', '#8a5a34'], 6); shape(g, `M24 18 L24 46 M${w - 24} 18 L${w - 24} 46`, null, '#8a5a34', 2); g.fillStyle = L.grass[0]; for (let i = 0; i < w / 15; i++) { g.beginPath(); g.ellipse(i * 15 + 4, 0, 10, 5 + r() * 3, 0, 0, TAU); g.fill(); } }, 24, 1.2),
      root: () => side(60, 20, g => { g.strokeStyle = '#8a6244'; g.lineWidth = 20; g.beginPath(); g.moveTo(-10, 16); g.bezierCurveTo(w * .3, 6, w * .7, 12, w + 10, 12); g.stroke(); g.strokeStyle = '#b98b60'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 9); g.bezierCurveTo(w * .3, 1, w * .7, 6, w + 10, 6); g.stroke(); g.strokeStyle = '#7c5840'; g.lineWidth = 5; for (const u of [.15, .5, .85]) { g.beginPath(); g.moveTo(w * u, 18); g.quadraticCurveTo(w * u + 8, 34, w * u - 2, 50); g.stroke(); } oval(g, w / 2, 1, w * .46, 5, '#8fb86a'); }),
      lily: () => side(40, 34, g => { oval(g, w / 2, 9, w / 2 + 8, 15, '#3d8d55'); g.beginPath(); g.ellipse(w / 2, 5, w / 2 + 8, 14, 0, .12, TAU - .12); g.lineTo(w / 2 + 6, 5); g.closePath(); g.fillStyle = down(g, -10, 20, '#b6ec8a', '#6fc46a'); g.fill(); g.strokeStyle = 'rgba(61,141,85,.6)'; g.lineWidth = 2; for (let i = 1; i < 9; i++) { const a = i * TAU / 9; g.beginPath(); g.moveTo(w / 2, 5); g.lineTo(w / 2 + cos(a) * w * .47, 5 + sin(a) * 11); g.stroke(); } for (let i = 0; i < 7; i++) turned(g, 16, 2, -PI / 2 + (i - 3) * .42, q => petal(q, 27 - abs(i - 3) * 3, 7, i % 2 ? '#fff' : '#ffd0e2')); circle(g, 16, -2, 5, '#ffd257'); }),
      log: () => side(70, 24, g => { g.beginPath(); g.roundRect(-6, 0, w + 12, 46, 22); g.fillStyle = down(g, 0, 46, '#c79464', '#94643f', '#6d472e'); g.fill(); g.strokeStyle = '#5b3a26'; g.lineWidth = 2.5; g.stroke(); oval(g, w - 8, 23, 13, 22, '#ecca95'); g.strokeStyle = '#b98a58'; g.lineWidth = 2; for (const k of [.3, .6, .85]) { g.beginPath(); g.ellipse(w - 8, 23, 13 * k, 22 * k, 0, 0, TAU); g.stroke(); } g.strokeStyle = 'rgba(91,58,38,.5)'; for (const [a, y, l] of [[16, 16, 60], [40, 28, 80], [110, 18, 40], [24, 37, 50]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(a + l, y + 1); g.stroke(); } oval(g, w * .4, 1, w * .3, 6, '#9ad277'); oval(g, w * .22, 3, 20, 6, '#7fc46c'); turned(g, 34, 0, -1.2, q => petal(q, 24, 8, '#8ed070', '#4f9654')); }),
      crumb: () => side(66, 20, g => { g.beginPath(); g.moveTo(-4, 0); g.lineTo(w + 4, 0); g.quadraticCurveTo(w + 10, 20, w - 14, 30); g.quadraticCurveTo(w * .62, 34, w * .55, 52); g.quadraticCurveTo(w * .4, 54, w * .36, 36); g.quadraticCurveTo(8, 34, -4, 0); g.fillStyle = down(g, 0, 52, '#e9c795', '#c39362', '#946745'); g.fill(); g.strokeStyle = '#7c5538'; g.lineWidth = 2; g.stroke(); shape(g, `M${w * .2} 2 l8 12 l-6 9 M${w * .5} 2 l-5 14 l9 8 l-3 10 M${w * .78} 2 l4 10 l-8 10`, null, 'rgba(124,85,56,.85)', 2.6); for (let i = 0; i < w / 17; i++) oval(g, i * 17 + 5, 0, 11, 4 + r() * 3, i % 2 ? '#d3ec78' : '#bcdc60'); }),
      fling: () => side(150, 40, g => { g.strokeStyle = '#7f5a40'; g.lineWidth = 15; g.beginPath(); g.moveTo(-6, 126); g.bezierCurveTo(-4, 40, 14, 12, w + 8, 9); g.stroke(); g.strokeStyle = '#b98b60'; g.lineWidth = 6; g.beginPath(); g.moveTo(-8, 120); g.bezierCurveTo(-6, 40, 14, 9, w + 4, 6); g.stroke(); for (const [u, n] of [[1, 8], [.66, 5], [.3, 4]]) for (let i = 0; i < n; i++) turned(g, w * u, 10, .2 + (i - n / 2) * .42, q => petal(q, 30, 9, i % 2 ? '#c4ee7a' : '#8fd05c', '#5b9c42')); g.strokeStyle = '#fff'; g.lineWidth = 3.5; for (const k of [0, 1]) { g.beginPath(); g.moveTo(w * .5 + k * 16, -12); g.lineTo(w * .5 + 9 + k * 16, -20); g.lineTo(w * .5 + k * 16, -28); g.stroke(); } }, 46),
      sail: () => side(110, 110, g => { g.strokeStyle = '#a8824c'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(4, 6); g.lineTo(w / 2, -98); g.lineTo(w - 4, 6); g.stroke(); circle(g, w / 2, -98, 7, '#8a5a34'); g.beginPath(); g.moveTo(-6, 0); g.lineTo(w + 6, 0); g.quadraticCurveTo(w - 4, 44, w - 22, 46); g.lineTo(22, 46); g.quadraticCurveTo(4, 44, -6, 0); g.fillStyle = down(g, 0, 46, '#f3cf8c', '#cf9a54'); g.fill(); g.strokeStyle = '#8a5a34'; g.lineWidth = 2; g.stroke(); g.globalAlpha = .5; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(w * i / 9, 4); g.lineTo(w * .1 + w * .8 * i / 9, 44); g.stroke(); } for (const y of [14, 28]) { g.beginPath(); g.moveTo(3, y); g.lineTo(w - 3, y); g.stroke(); } g.globalAlpha = 1; wood(g, -9, -3, w + 18, 9, ['#ffe0a6', '#dba85e', '#8a5a34'], 5); }, 14),
      mole: () => side(20, 30, g => { shape(g, `M-16 20 C0 -4 20 -2 ${w / 2} -2 C${w - 20} -2 ${w} -4 ${w + 16} 20 Z`, down(g, -4, 20, '#c99663', '#8f5f40'), '#6f462f', 2); for (let i = 0; i < 9; i++) ball(g, 4 + i * (w - 8) / 8, 3 + (i % 3) * 4, 8 + r() * 3, '#dba876', '#b07a4f', '#8a5a3c'); for (let i = 0; i < 6; i++) oval(g, 24 + i * (w - 48) / 5, -1, 13, 5, '#bfe06a'); }),
      hay: () => side(84, 20, g => { const H = 80; g.beginPath(); g.roundRect(-4, 0, w + 8, H + 2, 34); g.fillStyle = down(g, 0, H, '#ffe79a', '#eebf55', '#c58f35'); g.fill(); g.strokeStyle = '#a87628'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = 'rgba(168,118,40,.55)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = 14 + r() * (w - 28), y = 8 + r() * 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12 + r() * 12, y + r() * 6 - 3); g.stroke(); } circle(g, w / 2, 41, 34, '#f6d071'); g.strokeStyle = '#b8842f'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 80; i++) { const a = i * .25, q = 33 - i * .4; g.lineTo(w / 2 + cos(a) * q, 41 + sin(a) * q); } g.stroke(); g.strokeStyle = '#ffeeb0'; for (let i = 0; i < 12; i++) { const x = r() * w; g.beginPath(); g.moveTo(x, 3); g.lineTo(x + r() * 12 - 6, -9); g.stroke(); } }),
      puff: () => side(200, 30, g => { g.fillStyle = across(g, w / 2 - 24, w / 2 + 24, '#fff6e2', '#dcc6a4'); g.beginPath(); g.moveTo(w / 2 - 18, 30); g.quadraticCurveTo(w / 2 - 14, 110, w / 2 - 28, 190); g.lineTo(w / 2 + 28, 190); g.quadraticCurveTo(w / 2 + 14, 110, w / 2 + 18, 30); g.fill(); g.beginPath(); g.ellipse(w / 2, 27, w / 2 + 6, 31, 0, 0, TAU); g.fillStyle = ballOf(g, w / 2, 20, w * .62, '#fffdf4', '#f6e3ff', '#c8a2de'); g.fill(); g.strokeStyle = '#a983c2'; g.lineWidth = 2; g.stroke(); for (const [x, y, q] of [[.2, 20, 7], [.38, 7, 6], [.62, 24, 8], [.8, 12, 6], [.5, 40, 5]]) oval(g, w * x, y, q, q * .7, 'rgba(190,140,214,.5)'); }),
    }[skin];
    const made = make(); art.made.set(key, made); return made;
  }
  const BOXES = {   // solid things, drawn to the size they are
    hedge: (g, w, h) => { const r = random(4); for (const x of [12, w - 30]) wood(g, x, h - 20, 18, 180, ['#b48a62', '#8d6448', '#684633']); g.fillStyle = '#438649'; g.beginPath(); g.roundRect(2, 4, w - 4, h - 6, 40); g.fill(); for (let i = 0; i < 46; i++) { const u = i / 46 * 2 * (w + h), a = u < w ? [u, 8] : u < w + h ? [w - 8, u - w] : u < 2 * w + h ? [w - (u - w - h), h - 8] : [8, h - (u - 2 * w - h)]; circle(g, lim(a[0], 16, w - 16), lim(a[1], 14, h - 14), 21, i % 2 ? '#5fa852' : '#438649'); } for (let i = 0; i < 330; i++) { const x = 10 + r() * (w - 20), y = 6 + r() * (h - 14), lit = 1 - y / h + (1 - x / w) * .5; g.globalAlpha = .7; turned(g, x, y, r() * TAU, q => petal(q, 17, 6, r() < lit * .6 ? '#b9e27a' : r() < .6 ? '#77ba58' : '#5aa04f')); } g.globalAlpha = 1; for (let i = 0; i < 30; i++) flower(g, 16 + r() * (w - 32), 14 + r() * (h - 30), 1.1, ['#fff', '#ffc3de', '#ffe27a'][i % 3]); },
    log: (g, w, h) => { g.beginPath(); g.roundRect(-4, 0, w + 8, h + 3, h / 2); g.fillStyle = down(g, 0, h, '#c79464', '#94643f', '#6d472e'); g.fill(); g.strokeStyle = '#5b3a26'; g.lineWidth = 2.5; g.stroke(); oval(g, w - 14, h / 2 + 1, 19, h / 2 - 1, '#ecca95'); g.strokeStyle = '#b98a58'; g.lineWidth = 2; for (const k of [.3, .6, .85]) { g.beginPath(); g.ellipse(w - 14, h / 2 + 1, 19 * k, h / 2 * k, 0, 0, TAU); g.stroke(); } oval(g, w * .42, 2, w * .34, 8, '#a6dd6a'); oval(g, w * .24, 6, 20, 8, '#84c552'); },
    bed: (g, w, h) => { for (let i = 0; i < w / 44; i++) for (let k = 0; k < 5; k++) turned(g, 22 + i * 46, 2, -PI / 2 + (k - 2) * .5, q => petal(q, 30, 10, k % 2 ? '#8ecf6a' : '#6cb653', '#4b9440')); oval(g, w / 2, 3, w / 2 - 4, 7, '#7c5138'); for (let i = 0; i < 3; i++) wood(g, -4, 6 + i * (h - 4) / 3, w + 8, (h - 4) / 3, ['#e3b67e', '#c08c55', '#8a5a34'], 4); wood(g, -7, -2, 15, h + 5); wood(g, w - 8, -2, 15, h + 5); },
    crate: (g, w, h) => { for (let i = 0; i < 4; i++) wood(g, 2, i * h / 4, w - 4, h / 4, ['#edc68a', '#cf9a5c', '#8f6036'], 3); wood(g, -2, -2, 14, h + 5, undefined, 3); wood(g, w - 12, -2, 14, h + 5, undefined, 3); g.save(); g.translate(w / 2, h / 2); g.globalAlpha = .95; circle(g, 0, 0, 27, '#fff3dc'); g.scale(.66, .66); g.translate(0, 1); carrotAt(g, 1); g.restore(); },
    stone: (g, w, h) => { shape(g, `M-6 ${h + 4} C-14 ${h * .4} -4 2 20 0 L${w - 20} 0 C${w + 6} 2 ${w + 14} ${h * .45} ${w + 6} ${h + 4} Z`, down(g, 0, h, '#e6e0d4', '#b9b0a2', '#8f8678'), '#756c60', 2.5); shape(g, `M14 ${h * .3} q20 -10 44 -4 M${w * .5} ${h * .6} q24 -8 44 0 M10 ${h * .75} q14 -6 28 0`, null, 'rgba(117,108,96,.55)', 3); oval(g, w * .36, 3, w * .32, 8, '#9ccb6c'); },
  };
  const treePic = (h, zone, blossom) => { const tall = h * CELL, L = LAND[zone], crown = blossom ? LAND.orchard.leaf : L.leaf.map(c => `rgb(${blend(rgb(c), rgb(L.sky[1]), .18).map(round).join()})`), r = random(round(h * 9)), key = ['tree', h, zone, blossom].join(); if (art.made.has(key)) return art.made.get(key);
    const spot = blossom || zone === 'orchard' ? blossomSpot : null, made = pic(660, tall + 150, g => { g.beginPath(); g.moveTo(-54, 6); g.bezierCurveTo(-24, -30, -30, -tall * .5, -20, -tall * .8); g.lineTo(22, -tall * .8); g.bezierCurveTo(28, -tall * .5, 24, -30, 60, 6); g.closePath(); g.fillStyle = across(g, -40, 46, '#b48a62', '#8d6448', '#684633'); g.fill(); g.strokeStyle = 'rgba(80,54,38,.45)'; g.lineWidth = 3; for (let i = 0; i < tall / 46; i++) { const y = -20 - i * 46; g.beginPath(); g.moveTo(-16 + r() * 20, y); g.quadraticCurveTo(-14 + r() * 24, y - 16, -12 + r() * 22, y - 34); g.stroke(); }
      const hole = -tall * .42; oval(g, 2, hole, 14, 19, '#4a3026'); oval(g, 2, hole + 2, 10, 15, '#33201c'); const at = [[-150, .74, 110, 74], [150, .78, 116, 78], [0, .92, 190, 116], [-90, 1.02, 116, 78], [96, 1.03, 112, 76]]; if (h > 9) at.unshift([-130, .46, 78, 50], [140, .56, 84, 54]); for (const [x, u, rx, ry] of at) { if (abs(x) > 100) { g.strokeStyle = '#8d6448'; g.lineWidth = 15; g.beginPath(); g.moveTo(0, -tall * (u - .14)); g.quadraticCurveTo(x * .5, -tall * (u - .1), x * .8, -tall * u); g.stroke(); } leaves(g, r, x, -tall * u, rx, ry, crown, 30, spot); } }, 330, tall + 130, .9); art.made.set(key, made); return made; };

  /* ================= the country: blending from one kind to the next, the ground, and what's far off ================= */
  const SOFT = 340;
  const zoneAt = (W, x) => { const z = W.zones; let i = 0; while (i < z.length - 1 && z[i].x1 <= x) i++; const a = z[i]; if (i < z.length - 1 && a.x1 - x < SOFT) return [a.name, z[i + 1].name, ease(.5 - (a.x1 - x) / SOFT / 2)]; if (i && x - a.x < SOFT) return [a.name, z[i - 1].name, ease(.5 - (x - a.x) / SOFT / 2)]; return [a.name, a.name, 0]; };
  const landAt = (W, x, what, i) => { const [a, b, t] = zoneAt(W, x); return blend(rgb(LAND[a][what][i]), rgb(LAND[b][what][i]), t); };
  // far off, the colours change over a longer way
  const softLand = (W, x, what, i) => { let c = [0, 0, 0]; for (let k = -3; k <= 3; k++) { const a = landAt(W, lim(x + k * 420, 0, W.w - 1), what, i); c = c.map((v, j) => v + a[j] / 7); } return c; };
  const landFill = (g, W, x0, x1, what, i, al = 1) => { const s = g.createLinearGradient(x0, 0, x1, 0); for (let k = 0; k <= 4; k++) s.addColorStop(k / 4, css(landAt(W, lerp(x0, x1, k / 4), what, i), al)); return s; };
  const PATCH = 480, SHARP = 1.25;
  // the outline of the ground, once for each level, and the runs of ground along its tops
  function outline(W) {
    const PAD = 5, c1 = W.cols + PAD, r1 = W.rows + PAD, earth = (a, b) => a >= -PAD && a < c1 && b < r1 && (b >= W.rows || (b >= 0 && W.grid[b * W.cols + lim(a, 0, W.cols - 1)] === 1)), from = new Map(), add = (a, b, c, d) => { const k = a * 4096 + b; if (!from.has(k)) from.set(k, []); from.get(k).push([c, d]); };
    for (let b = -1; b < r1; b++) for (let a = -PAD; a < c1; a++) if (earth(a, b)) { if (!earth(a, b - 1)) add(a, b, a + 1, b); if (!earth(a + 1, b)) add(a + 1, b, a + 1, b + 1); if (!earth(a, b + 1)) add(a + 1, b + 1, a, b + 1); if (!earth(a - 1, b)) add(a, b + 1, a, b); }
    const path = new Path2D(), r = random(7), edges = [];
    for (const [k0] of from) while ((from.get(k0) || []).length) {
      const loop = []; let a = floor(k0 / 4096), b = k0 - a * 4096;
      for (let k = k0; ;) { const list = from.get(k); if (!list || !list.length) break; const [c, d] = list.pop(); loop.push([a, b, Math.sign(c - a), Math.sign(d - b)]); a = c; b = d; k = a * 4096 + b; if (k === k0) break; }
      // points along it: straight along the tops, a little uneven down the sides
      const pts = []; loop.forEach(([x, y, dx, dy], i) => { const was = loop[(i + loop.length - 1) % loop.length], turn = was[2] !== dx || was[3] !== dy, next = loop[(i + 1) % loop.length], ends = next[2] !== dx || next[3] !== dy; if (turn) pts.push([x * Q, y * Q]); const wob = dy ? r() * 7 : dx < 0 ? r() * 8 : 0; if (turn) pts.push([(x + dx * .34) * Q, (y + dy * .34) * Q]); pts.push([(x + dx * .5) * Q - dy * wob, (y + dy * .5) * Q + (dx < 0 ? -wob : 0)]); if (ends) pts.push([(x + dx * .66) * Q, (y + dy * .66) * Q]); });
      const n = pts.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; path.moveTo(...mid(pts[n - 1], pts[0])); pts.forEach((p, i) => { const a = mid(pts[(i + n - 1) % n], p), b = mid(p, pts[(i + 1) % n]); path.quadraticCurveTo(p[0], p[1], ...b); edges.push([a, p, b]); }); path.closePath();
    }
    const tops = []; for (let b = 0; b < W.rows; b++) for (let a = 0; a < W.cols; a++) if (earth(a, b) && !earth(a, b - 1)) { const a0 = a; while (a + 1 < W.cols && earth(a + 1, b) && !earth(a + 1, b - 1)) a++; tops.push({ x0: a0 * Q, x1: (a + 1) * Q, y: b * Q, left: earth(a0 - 1, b - 1) ? 0 : 1, right: earth(a + 1, b - 1) ? 0 : 1, cave: b > 0 && W.cave[(b - 1) * W.cols + a0], under: W.waters.some(w => w.x0 <= a0 * Q + 5 && w.x1 >= (a + 1) * Q - 5 && b * Q > w.y) }); }
    return { path, tops, edges };
  }
  function paintPatch(W, px, py, old) {
    const c = old || canvas(PATCH * SHARP, PATCH * SHARP), g = c.getContext('2d'), x0 = px * PATCH, y0 = py * PATCH, x1 = x0 + PATCH, y1 = y0 + PATCH, r = random(px * 977 + py * 131); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(SHARP, 0, 0, SHARP, -x0 * SHARP, -y0 * SHARP); g.lineCap = g.lineJoin = 'round';
    const a0 = max(0, floor(x0 / Q) - 1), a1 = min(W.cols - 1, ceil(x1 / Q) + 1), b0 = max(0, floor(y0 / Q) - 1), b1 = min(W.rows - 1, ceil(y1 / Q) + 1);
    // rooms under the ground
    let room = false; g.beginPath(); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (W.cave[b * W.cols + a]) { room = true; g.rect(a * Q - 22, b * Q - 22, Q + 44, Q + 44); }
    if (room) { g.fillStyle = landFill(g, W, x0, x1, 'earth', 2); g.fill(); g.fillStyle = 'rgba(46,26,40,.5)'; g.fill(); for (let i = 0; i < 26; i++) { const x = x0 + r() * PATCH, y = y0 + r() * PATCH, a = col(x), b = floor(y / Q); if (W.cave[b * W.cols + a]) oval(g, x, y, 8 + r() * 18, 6 + r() * 10, 'rgba(255,220,170,.055)', r()); } }
    const rim = new Path2D(); let end = null; for (const [a, p, b] of W.shape.edges) { if (p[0] < x0 - 150 || p[0] > x1 + 150 || p[1] < y0 - 150 || p[1] > y1 + 150) continue; if (end !== a && !(end && end[0] === a[0] && end[1] === a[1])) rim.moveTo(a[0], a[1]); rim.quadraticCurveTo(p[0], p[1], b[0], b[1]); end = b; }   // the outline near here
    g.save(); g.fillStyle = landFill(g, W, x0, x1, 'earth', 1); g.fill(W.shape.path); g.clip(W.shape.path);
    for (const [wide, i, al] of [[230, 0, .07], [200, 0, .07], [170, 0, .08], [140, 0, .09], [112, 0, .1], [86, 0, .12], [60, 0, .15], [36, 0, .2]]) { g.strokeStyle = landFill(g, W, x0, x1, 'earth', i, al); g.lineWidth = wide; g.stroke(rim); }
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { if (W.grid[b * W.cols + a] !== 1) continue; const q = random(a * 311 + b * 7919), k = q(), x = (a + q()) * Q, y = (b + q()) * Q, dark = css(landAt(W, x, 'earth', 2), .5), light = css(landAt(W, x, 'earth', 0), .75);
      if (k < .2) { oval(g, x, y, 5 + q() * 9, 4 + q() * 5, dark, q() - .5); oval(g, x - 1, y - 2, 4 + q() * 7, 2.5 + q() * 3, light, q() - .5); } else if (k < .32) { g.strokeStyle = dark; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 24, y); g.stroke(); }
      else if (k < .326 && b > 3 && W.grid[(b - 2) * W.cols + a] === 1) { g.strokeStyle = '#f2a9a0'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 18, y); g.bezierCurveTo(x - 8, y - 14, x + 4, y + 14, x + 16, y - 2); g.stroke(); circle(g, x + 15, y - 4, 1.6, '#3a2b35'); } else if (k < .332) { g.strokeStyle = light; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 26; i++) { const s = i * .42, v = 15 - i * .5; g.lineTo(x + cos(s) * v, y + sin(s) * v); } g.stroke(); } }
    g.strokeStyle = landFill(g, W, x0, x1, 'earth', 2, .55); g.lineWidth = 5; g.stroke(rim); g.restore();
    // grass along the tops, hanging over a little
    for (const t of W.shape.tops) { if (t.y < y0 - 60 || t.y > y1 + 60 || t.x1 < x0 - 40 || t.x0 > x1 + 40) continue;
      const q = random(t.x0 + t.y * 3), a = t.x0 - (t.left ? 7 : 0), e = t.x1 + (t.right ? 7 : 0), n = max(2, round((e - a) / 26)), fill = i => t.cave ? [css(rgb('#8fa86a')), css(rgb('#6a8a58')), css(rgb('#3f5a44'))][i] : t.under ? [css(rgb('#a9c9b0')), css(rgb('#86ad98')), css(rgb('#5b8479'))][i] : landFill(g, W, max(a, x0 - 40), min(e, x1 + 40), 'grass', i);
      const fringe = (deep, lift) => { g.beginPath(); g.moveTo(a, t.y + 8); g.quadraticCurveTo(a, t.y - lift, a + 10, t.y - lift); g.lineTo(e - 10, t.y - lift); g.quadraticCurveTo(e, t.y - lift, e, t.y + 8); const s = random(t.x0 + t.y * 3); for (let i = n; i > 0; i--) { const u0 = a + (e - a) * i / n, u1 = a + (e - a) * (i - 1) / n; g.quadraticCurveTo(u0 - 1, t.y + deep * (.7 + s() * .6), (u0 + u1) / 2, t.y + deep * (.75 + s() * .5)); g.quadraticCurveTo(u1 + 1, t.y + deep * .8, u1, t.y + deep * .42); } g.closePath(); g.fill(); };
      const thin = t.cave || t.under ? .6 : 1; g.fillStyle = fill(2); fringe(31 * thin, 2); g.fillStyle = fill(1); fringe(25 * thin, 4); g.fillStyle = fill(0); fringe(11 * thin, 5);
      if (!t.cave && !t.under) for (let i = 0; i < (e - a) / 34; i++) { const x = a + 8 + q() * (e - a - 16), h = 9 + q() * 11; g.fillStyle = fill(q() < .5 ? 0 : 1); g.beginPath(); g.moveTo(x - 5, t.y); g.quadraticCurveTo(x - 2, t.y - h * .7, x + q() * 10 - 5, t.y - h); g.quadraticCurveTo(x + 3, t.y - h * .5, x + 5, t.y); g.fill(); } }
    return c;
  }
  // far off: two lines of hills, painted once. across: how much slower than the ground they go by
  const hillLine = (x, k) => k ? 150 + 46 * sin(x / 210) + 26 * sin(x / 97 + 2) + 12 * sin(x / 43) : 210 + 70 * sin(x / 260 + 1) + 34 * sin(x / 118);
  const FAR = [{ across: .1, rise: .035, tall: 820, res: .55 }, { across: .3, rise: .09, tall: 700, res: .75 }], TILE = 400;
  function paintFar(W, k, i) {
    const F = FAR[k], c = canvas(TILE * F.res, F.tall * F.res), g = c.getContext('2d'), x0 = i * TILE, r = random(i * 31 + k * 7 + 1), world = x => lim((x - 700) / F.across, 0, W.w - 1); g.scale(F.res, F.res); g.translate(-x0, 0); g.lineCap = 'round';
    const tint = (x, what, n, air) => { const a = softLand(W, world(x), what, n), s = softLand(W, world(x), 'sky', 2); return css(blend(a, s, air)); }, fill = (what, n, air) => { const s = g.createLinearGradient(x0, 0, x0 + TILE, 0); for (let q = 0; q < 5; q++) s.addColorStop(q / 4, tint(x0 + TILE * q / 4, what, n, air)); return s; };
    const ridge = (lift, kk) => { g.beginPath(); g.moveTo(x0 - 5, F.tall + 9); for (let x = x0 - 10; x <= x0 + TILE + 20; x += 10) g.lineTo(x, F.tall - 330 - hillLine(x + lift * 9, kk) * (k ? .8 : 1) + lift); g.lineTo(x0 + TILE + 20, F.tall + 9); g.closePath(); };
    if (!k) { g.fillStyle = fill('far', 0, .55); ridge(0, 0); g.fill(); g.fillStyle = fill('far', 1, .38); ridge(90, 1); g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3; for (let n = 0; n < 5; n++) { const x = x0 + r() * TILE; g.beginPath(); g.moveTo(x, F.tall); g.quadraticCurveTo(x + 40, F.tall - 120, x + 20 + r() * 90, F.tall - 260); g.stroke(); } }
    else { g.fillStyle = fill('far', 1, .16); ridge(0, 1); g.fill(); g.fillStyle = fill('grass', 1, .34); ridge(120, 0); g.fill(); }
    // trees, hedges and little houses on them: whole ones only, so nothing is cut at a join (each tile draws its neighbours' too)
    for (let n = i - 1; n <= i + 1; n++) { const q = random(n * 53 + k * 11 + 5); for (let m = 0; m < (k ? 7 : 6); m++) { const x = n * TILE + q() * TILE, lift = k ? (q() < .5 ? 0 : 120) : 90, y = F.tall - 330 - hillLine(x + lift * 9, k ? (lift ? 0 : 1) : 1) * (k ? .8 : 1) + lift + 5, s = (k ? .9 : .5) * (.7 + q() * .6), dark = tint(x, 'leaf', 2, k ? .5 : .66), mid = tint(x, 'leaf', 1, k ? .3 : .5), what = q();
      if (what < .62) { g.fillStyle = dark; g.fillRect(x - 4 * s, y - 34 * s, 8 * s, 36 * s); for (const [a, b, e] of [[4, -56, 33], [-20, -44, 24], [24, -44, 25]]) circle(g, x + a * s, y + b * s, e * s, tint(x, 'leaf', 1, k ? .42 : .6)); for (const [a, b, e] of [[-3, -62, 29], [-22, -48, 19], [19, -50, 19]]) circle(g, x + a * s, y + b * s, e * s, mid); for (let e = 0; e < 7; e++) oval(g, x + (cos(e * 2.1) * 17 - 7) * s, y + (sin(e * 2.1) * 12 - 64) * s, 6 * s, 3.6 * s, tint(x, 'leaf', 0, k ? .38 : .55), e); }
      else if (what < .74) { g.fillStyle = mid; g.beginPath(); g.moveTo(x - 20 * s, y); g.quadraticCurveTo(x - 6 * s, y - 100 * s, x, y - 118 * s); g.quadraticCurveTo(x + 6 * s, y - 100 * s, x + 20 * s, y); g.fill(); }
      else if (what < .86) for (let e = 0; e < 5; e++) circle(g, x + e * 17 * s, y - 5 * s, (14 + e * 7 % 5) * s, tint(x, 'leaf', 1, k ? .36 : .55));
      else { g.fillStyle = css(blend(rgb('#fff3df'), landAt(W, world(x), 'sky', 2), .3)); g.fillRect(x - 20 * s, y - 32 * s, 40 * s, 34 * s); g.fillStyle = css(blend(rgb('#d9776a'), landAt(W, world(x), 'sky', 2), .4)); g.beginPath(); g.moveTo(x - 27 * s, y - 30 * s); g.lineTo(x, y - 56 * s); g.lineTo(x + 27 * s, y - 30 * s); g.fill(); g.fillStyle = 'rgba(255,214,120,.9)'; g.fillRect(x - 6 * s, y - 22 * s, 11 * s, 11 * s); } } }
    return c;
  }
  const paintSky = W => { const c = canvas(128, 48), g = c.getContext('2d'), d = g.createImageData(128, 48); for (let i = 0; i < 128; i++) { const x = i / 127 * W.w, s = [0, 1, 2].map(k => landAt(W, lim(x, 0, W.w - 1), 'sky', k)); for (let j = 0; j < 48; j++) { const u = j / 47, v = u < .5 ? blend(s[0], s[1], u * 2) : blend(s[1], s[2], min(1, (u - .5) * 2.6)); d.data.set([...v, 255], (j * 128 + i) * 4); } } g.putImageData(d, 0, 0); return c; };

  // the scenery along the ground: standing behind the bunny, or in front
  const BUCKET = 400;
  function dress(W) {
    const r = random(W.w), back = Array.from({ length: ceil(W.w / BUCKET) + 1 }, () => []), front = back.map(() => []), into = (list, o) => list[lim(floor(o.x / BUCKET), 0, back.length - 1)].push(o), zone = x => { const [a, b, t] = zoneAt(W, x); return r() < t ? b : a; };
    for (const t of W.trees) into(back, { tree: [t.h / CELL, zoneAt(W, t.x)[0], t.blossom], x: t.x, y: t.y + 4, s: 1, big: 1 });
    for (const m of W.mills) into(back, { p: 'mill', x: m.x, y: m.y + 5.8 * CELL + 6, s: 1, big: 1 });
    W.signs.forEach((q, i) => { if (i) into(back, { p: 'post', k: i % 2, x: q.x, y: q.y + 3, s: .95 }); });
    for (const q of W.bits) if (['door', 'scarecrow', 'cabbages', 'bush', 'house'].includes(q.kind)) into(back, q.kind === 'bush' ? { p: 'back', k: 0, zone: zone(q.x), x: q.x, y: q.y + 4, s: 1 } : { p: q.kind, x: q.x, y: q.y + 4, s: 1, big: 1 });
    // trees of their own in the wood and the orchard, and one here and there elsewhere
    const put2 = []; for (const t of W.shape.tops) if (!t.cave && !t.under) for (let x = t.x0 + 70; x < t.x1 - 60; x += 70) { const z = zone(x), gap = { wood: 330, orchard: 520, brook: 900, meadow: 1000, garden: 1300, hill: 1500 }[z]; if (put2.some(q => abs(q[0] - x) < gap * (.8 + r() * .4) && abs(q[1] - t.y) < 700) || x < 500 || W.trees.concat(W.mills).some(q => abs(q.x - x) < 420) || abs(x - W.goal.x) < 700) continue; put2.push([x, t.y]); into(back, { tree: [[5, 6.5, 4.2][floor(r() * (z === 'wood' ? 2 : 3))], z, false], x, y: t.y + 5, s: z === 'wood' ? .95 : .78, f: r() < .5 ? -1 : 1, big: 2 }); }
    into(back, { p: 'blanket', x: W.goal.x - 30, y: W.goal.y + 5, s: 1 });
    const clear = x => !W.holes.some(h => abs(h.x - x) < 110) && !W.turnips.some(q => x > q.x0 - 60 && x < q.x1 + 60) && !W.plats.some(p => p.kind === 'mole' && x > p.x - 50 && x < p.x + p.w + 50);
    for (const t of W.shape.tops) { if (t.under) continue; const along = t.x1 - t.x0;
      if (t.cave) { continue; }
      for (let x = t.x0 + 20 + r() * 30; x < t.x1 - 16; x += 30 + r() * 52) { const z = zone(x), A = art.front[z]; if (!clear(x)) continue; into(front, { p: 'front', zone: z, k: r() < .6 ? floor(r() * 2) : 2 + floor(r() * (A.length - 2)), x, y: t.y + 5, s: .62 + r() * .36, f: r() < .5 ? -1 : 1, sway: 1, ph: r() * 9 }); }
      for (let x = t.x0 + 60 + r() * 120; x < t.x1 - 60; x += 130 + r() * 190) { const z = zone(x); if (!clear(x) || along < 180 || (x > W.goal.x + 40 && x < W.goal.x + 360)) continue; into(back, { p: 'back', zone: z, k: floor(r() * art.back[z].length), x, y: t.y + 4, s: .7 + r() * .4, f: r() < .5 ? -1 : 1, sway: 1, ph: r() * 9 }); } }
    // and the little rooms, wherever there's enough earth all round
    W.nooks = []; for (let b = 7; b < W.rows - 1; b += 2) for (let a = 4 + b % 4; a < W.cols - 5; a += 3) { let full = true; for (let q = -3; q <= 3 && full; q++) for (let p = -4; p <= 4; p++) if (W.grid[min(W.rows - 1, b + q) * W.cols + a + p] !== 1) { full = false; break; } const x = a * Q, y = b * Q; if (full && r() < .5 && !W.nooks.some(n => hypot(n.x - x, (n.y - y) * 1.3) < 620)) W.nooks.push({ x, y, k: W.nooks.length % 4 }); }
    for (const list of back) list.sort((a, b) => (b.big || 0) - (a.big || 0));
    return { back, front };
  }

  /* ================= starting and stopping ================= */
  const VIEW = 800;                          // units down the screen
  const FULL_PRESS = 1.2, TINY = .12;        // seconds to grow to the biggest jump; shorter than TINY is a tiny hop
  const WALK = 220, RUN = 300, HELP = 20;
  const CSS = `
  .bunnyLand { position: absolute; inset: 0; overflow: hidden; background: #bfe6f2; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .bunnyLand canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .bunnyLand canvas.bunnyLine { inset: auto auto 6px 50%; width: auto; height: auto; transform: translateX(-50%); pointer-events: none; }
  .bunnyLand .bunnyVeil { position: absolute; inset: 0; pointer-events: none; background: #fff6e0; opacity: 1; transition: opacity .8s; }
  `;
  function start(o) {
    stop();
    if (!document.getElementById('bunnyCss')) { const c = document.createElement('style'); c.id = 'bunnyCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'bunnyLand'; wrap.innerHTML = '<canvas></canvas><canvas class="bunnyLine"></canvas><div class="bunnyVeil"></div>'; o.root.appendChild(wrap);
    art = art || makeArt();
    const level = lim(round(+o.level || 1), 1, 3), rnd = random(o.seed ?? floor(Math.random() * 1e9)), named = LAYOUTS[level].findIndex(l => l[0] === o.world), n = named >= 0 ? named : o.world >= 0 ? o.world % LAYOUTS[level].length : floor(rnd() * LAYOUTS[level].length), W = makeWorld(level, n), cv = wrap.querySelector('canvas');
    W.shape = outline(W);
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), line: wrap.querySelector('.bunnyLine'), veil: wrap.querySelector('.bunnyVeil'), W, level, rnd, t: 0, state: 'play', quality: o.quality || min(1.25, max(1, devicePixelRatio || 1)), fixed: !!o.quality, frames: 0, slow: 0, w: 0, hgt: 0,
      me: { x: W.start.x, y: W.start.y, p: null, dir: 1, mode: 'stand', mt: 0, hop: 0, lift: 0, sq: 0, sv: 0, ear: 0, earV: 0, tilt: 0, chew: 0, shake: 0, slide: 0, wobble: 0, blink: 2, look: 0, air: null, airT: 0 }, safeAt: { x: W.start.x, y: W.start.y }, safe: 0, falls: 0, eaten: 0, row: [],
      press: null, steer: null, goal: null, others: new Map(), preview: { pts: [], marks: [], end: null }, spare: { pts: [], marks: [], end: null }, bits: [], words: {}, idle: 0, bestX: W.start.x, zoom: 1, look: 130, patches: new Map(), pool: [], far: [[], []], jobs: [], ring: 0, pressed: 0, girl: { x: W.goal.x, y: W.goal.y, dir: -1, hop: 0 }, nextNote: 1.5, noteAt: 2, glimpse: null };
    s.cam = { x: W.start.x + 300, y: W.start.y - 175 };
    for (const p of W.plats) { p.load = 0; p.dip = 0; p.away = false; if (p.skin === 'shelf') { let b = ceil(p.y / Q) + 1; const a = col(p.x + p.w / 2); while (b < W.rows && !solid(W, a, b)) b++; p.leg = b * Q - p.y; } }
    for (const f of W.foxes) Object.assign(f, { home: f.x, state: 'nap', ft: 0, near: 0, face: -1 });
    s.things = dress(W); s.sky = paintSky(W);
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s);
    // what can be seen is painted now, the rest a little at a time
    view(s); for (const k of [0, 1]) for (let i = 0; i < 4; i++) s.far[k][i] = paintFar(W, k, i);
    for (const [x, y] of patchesIn(s, 60)) patchAt(s, x, y);
    if (o.sounds !== false && window.readyNow) { const zones = [...new Set(W.zones.map(z => z.name))], keys = [...Object.keys(SOUNDS).filter(k => !/^note/.test(k)), ...zones.flatMap(z => [0, 1, 2, 3, 4, 5].map(i => 'note' + z + i))]; for (const k of keys) s.jobs.push(() => readyNow('bunny' + k, SOUNDS[k][0], SOUNDS[k][1])); }
    for (const k of [0, 1]) { const many = ceil((W.w * FAR[k].across + 2600) / TILE); for (let i = 4; i < many; i++) s.jobs.push(() => { s.far[k][i] = paintFar(W, k, i); }); }
    for (const p of W.plats) s.jobs.push(() => platPic(p, W)); for (const t of W.trees) s.jobs.push(() => treePic(t.h / CELL, zoneAt(W, t.x)[0], t.blossom));
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = 0;
    for (const c of [s.cv, s.line, s.sky, s.behind, s.pool2, ...s.far.flat(), ...[...s.patches.values()].map(p => p.c), ...s.pool]) if (c) c.width = c.height = 0;   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  function fit(s) { const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.left = b.left; s.top = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.hgt && s.cv.width === round(w * s.quality)) return; if (s.w && (w !== s.w || h !== s.hgt)) letGo(s); s.w = w; s.hgt = h; s.cv.width = round(w * s.quality); s.cv.height = round(h * s.quality); drawLine(s); if (s.paused) draw(s); }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop);
    if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16; s.last = now; if (s.manual) return;
    let left = min(gap, 50) / 1000; while (left > 0 && st === s) { const d = min(left, .025); move(s, d); left -= d; } if (st !== s) return;
    draw(s); if (s.jobs.length) { s.jobs.shift()(); if (!s.opened && s.t > .25) { s.opened = true; s.veil.style.opacity = 0; } } else { paintAhead(s); tooSlow(s, gap); }
  }
  // the ground just out of sight, a patch at a time, so it's there before it's needed
  function paintAhead(s) { const p = patchesIn(s, 420).find(([x, y]) => !s.patches.has(y * 1000 + x)); if (p) patchAt(s, ...p); }
  // most frames late for two seconds: fewer, bigger dots, then no glows or swaying grass either
  function tooSlow(s, gap) {
    if (s.fixed || gap > 200) return; s.frames++; if (gap > 21) s.slow++; if (s.frames < 100) return;
    if (s.slow > 50) { if (s.quality > .95) { s.quality = .9; fit(s); } else if (!s.plain) s.plain = true; else if (s.quality > .7) { s.quality = .66; fit(s); } }
    s.frames = s.slow = 0;
  }

  /* ---------- words and sounds ---------- */
  // one at a time, never cutting one off. much: 1 now and then, 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s) return; const now = s.t; if (much < 3 && now - (s.words[k] ?? -99) < (much === 1 ? 14 : 6)) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    if (much === 1 && now - (s.spoke ?? -99) < 3) return;
    s.words[k] = s.spoke = now; const talk = s.talking = { until: now + 3 }; Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .2); });
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 2.5) word(n.k, n.much); } }
  const noise = random(1), fall = (t, d) => Math.exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = t => min(1, t * 120);
  const PLUCK = {   // the little notes of each kind of country
    meadow: (f, t) => tone(f, t) * fall(t, 7) + .35 * tone(f * 4, t) * fall(t, 22), garden: (f, t) => tone(f, t) * fall(t, 9) + .4 * tone(f * 2, t) * fall(t, 13) + .2 * tone(f * 3, t) * fall(t, 20), brook: (f, t) => tone(f * 2, t) * fall(t, 4) * .7 + .3 * tone(f * 5.4, t) * fall(t, 9),
    wood: (f, t) => (tone(f, t) + .25 * tone(f * 2, t) + .05 * tone(f * 3, t)) * min(1, t * 14) * fall(t, 3.2), hill: (f, t) => sin(TAU * f * t + .5 * sin(TAU * 5.5 * t)) * min(1, t * 10) * fall(t, 3.4), orchard: (f, t) => (tone(f, t) + .5 * tone(f * 2.005, t) * fall(t, 3) + .2 * tone(f * 3, t) * fall(t, 6)) * fall(t, 3.6) };
  const KEYS = { meadow: [262, [0, 2, 4, 7, 9, 12]], garden: [294, [0, 2, 4, 7, 9, 12]], brook: [262, [0, 4, 7, 9, 11, 14]], wood: [220, [0, 3, 5, 7, 10, 12]], hill: [294, [0, 2, 5, 7, 9, 14]], orchard: [247, [0, 4, 5, 7, 11, 12]] };
  const SOUNDS = {   // [seconds, wave, volume]
    step: [.09, t => .5 * on(t) * sin(TAU * (210 - 700 * t) * t) * fall(t, 38), .22], grow: [.07, t => .5 * on(t) * tone(620, t) * fall(t, 55), .2], grow2: [.07, t => .5 * on(t) * tone(780, t) * fall(t, 55), .2], grow3: [.07, t => .5 * on(t) * tone(980, t) * fall(t, 55), .2], grow4: [.08, t => .5 * on(t) * tone(1230, t) * fall(t, 50), .2],
    leap: [.34, t => .5 * on(t) * sin(TAU * (240 * t + 620 * t * t)) * fall(t, 7) + .08 * (noise() * 2 - 1) * sin(PI * min(1, t / .34)), .5], land: [.16, t => .7 * on(t) * sin(TAU * (130 - 260 * t) * t) * fall(t, 24) + .12 * (noise() * 2 - 1) * fall(t, 40), .5],
    bite: [.13, t => (.6 * (noise() * 2 - 1) * fall(t % .05, 70) + .3 * tone(900 - 2500 * t, t)) * fall(t, 16), .5], chime: [.9, t => [0, 4, 9].reduce((v, n, i) => { const u = t - i * .07; return u < 0 ? v : v + .3 * on(u) * (tone(784 * 2 ** (n / 12), u) + .25 * tone(2371 * 2 ** (n / 12), u)) * fall(u, 7); }, 0), .42], gold: [1.5, t => [0, 4, 7, 12, 16, 19].reduce((v, n, i) => { const u = t - i * .08; return u < 0 ? v : v + .24 * on(u) * (tone(659 * 2 ** (n / 12), u) + .25 * tone(1977 * 2 ** (n / 12), u)) * fall(u, 4.5); }, 0), .5],
    boing: [.5, t => .6 * on(t) * sin(TAU * (190 * t + 260 * t * t) + 2.4 * sin(TAU * 17 * t) * fall(t, 5)) * fall(t, 6), .55], creak: [.5, t => .3 * on(t) * sin(TAU * (90 + 130 * t) * t + 3 * sin(TAU * 31 * t)) * min(1, (.5 - t) * 9), .4], fling: [.7, t => .5 * on(t) * sin(TAU * (300 * t + 700 * t * t)) * fall(t, 4) + .16 * (noise() * 2 - 1) * fall(t, 6), .5],
    splash: [.8, t => .42 * (noise() * 2 - 1) * on(t) * fall(t, 6) + .22 * sin(TAU * (240 + 480 * t) * t) * fall(t, 8), .55], bubble: [.5, t => [0, .12, .22].reduce((v, d, i) => { const u = t - d; return u < 0 ? v : v + .32 * sin(TAU * (360 + i * 90 + 1500 * u) * u) * fall(u, 20); }, 0), .4], shake: [.45, t => .22 * (noise() * 2 - 1) * (.5 + .5 * sin(TAU * 13 * t)) * fall(t, 4), .4],
    bump: [.3, t => .7 * on(t) * sin(TAU * (170 * t - 170 * t * t)) * fall(t, 12), .5], tug: [.3, t => .4 * on(t) * sin(TAU * (120 + 260 * t) * t + 1.5 * sin(TAU * 23 * t)) * min(1, (.3 - t) * 12), .5], pop: [.3, t => .7 * on(t) * sin(TAU * (260 * t + 1500 * t * t)) * fall(t, 13), .6], dig: [.5, t => .35 * (noise() * 2 - 1) * (.5 + .5 * sin(TAU * 9 * t)) * sin(PI * t / .5), .4],
    crack: [.3, t => .5 * (noise() * 2 - 1) * (fall(t, 30) + (t > .12 ? fall(t - .12, 34) : 0)), .4], buzz: [.7, t => .24 * sin(TAU * 185 * t + 2.2 * sin(TAU * 91 * t)) * sin(PI * t / .7) * (.7 + .3 * sin(TAU * 11 * t)), .32], yawn: [.9, t => .3 * sin(TAU * (330 * t - 110 * t * t)) * sin(PI * t / .9), .35], flutter: [.6, t => .25 * sin(TAU * (700 + 160 * sin(TAU * 9 * t)) * t) * sin(PI * t / .6) * .6, .3],
    cuddle: [2.2, t => [0, 4, 7, 11, 14, 16].reduce((v, n, i) => { const u = t - i * .13; return u < 0 ? v : v + .2 * min(1, u * 40) * (tone(392 * 2 ** (n / 12), u) + .3 * tone(785 * 2 ** (n / 12), u)) * fall(u, 2); }, 0), .6], count: [.35, t => .5 * on(t) * (tone(880, t) + .3 * tone(2640, t)) * fall(t, 11), .35],
    chirp: [.4, t => (t < .14 || (t > .2 && t < .36)) ? .3 * sin(TAU * (2500 * t + 380 * sin(TAU * 12 * t) / 12)) * sin(PI * ((t > .2 ? t - .2 : t) / .15)) : 0, .12], babble: [.9, t => .2 * sin(TAU * (520 + 260 * sin(TAU * 7 * t) + 120 * sin(TAU * 17 * t)) * t * .2) * sin(PI * t / .9), .1], breeze: [1.6, (() => { let low = 0; return t => { low += ((noise() * 2 - 1) - low) * .06; return low * 1.6 * sin(PI * t / 1.6); }; })(), .3], cricket: [.5, t => .16 * tone(4100, t) * (sin(TAU * 28 * t) > .2 ? 1 : 0) * sin(PI * t / .5), .1],
  };
  for (const z in PLUCK) KEYS[z][1].forEach((n, i) => { SOUNDS['note' + z + i] = [1.1, t => .5 * min(1, t * 200) * PLUCK[z](KEYS[z][0] * 2 ** (n / 12), t) * min(1, (1.1 - t) * 8), .16]; });
  function sound(k, loud = 1) { const s = st; if (!s || s.silent || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('bunny' + k, secs, wave, vol * loud); }
  // a few quiet notes at a time, then a rest, in the sound of the country they're in
  function music(s) {
    const z = zoneAt(s.W, lim(s.me.x, 0, s.W.w - 1))[0]; if (s.t < s.nextNote) return;
    if (!s.tune || s.tune.left <= 0) { s.tune = { left: 4 + floor(s.rnd() * 4), i: floor(s.rnd() * 4) }; s.nextNote = s.t + 2.2 + s.rnd() * 2.5; const own = { brook: 'babble', hill: 'breeze', wood: 'cricket' }[z]; sound(own && s.rnd() < .6 ? own : 'chirp'); return; }
    s.tune.left--; s.tune.i = lim(s.tune.i + [-2, -1, 1, 1, 2][floor(s.rnd() * 5)], 0, 5); sound('note' + z + s.tune.i); s.nextNote = s.t + (s.rnd() < .3 ? .32 : .64);
  }

  /* ---------- fingers ----------
     On the bunny: a press. Anywhere else: where to go. One finger has the press, and nothing any other finger does changes that. A new finger
     takes over from one that's been resting; a finger already down never comes back into play by itself unless it's moving */
  const bunnyOnScreen = s => { const v = s.view; return { x: (s.me.x - v.l) * v.k, y: (s.me.y - 46 - v.t) * v.k }; };
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    const now = performance.now(), f = { id: e.pointerId, x: e.clientX - s.left, y: e.clientY - s.top, at: now, moved: now }; f.x0 = f.x; f.y0 = f.y;
    if (s.state !== 'play') { s.heartAt = f; return; }
    const b = bunnyOnScreen(s); if (!s.press && ((f.x - b.x) / 84) ** 2 + ((f.y - b.y) / 104) ** 2 < 1) { s.press = Object.assign(f, { held: 0 }); s.goal = null; if (s.steer) { s.others.set(s.steer.id, s.steer); s.steer = null; } return; }
    if (s.press || (s.steer && now - s.steer.at < 500 && now - s.steer.moved < 300)) { s.others.set(f.id, f); return; }
    if (s.steer) s.others.set(s.steer.id, s.steer); s.steer = f; s.goal = null;
  }
  function onMove(e) {
    const s = st; if (!s) return; const f = s.press && s.press.id === e.pointerId ? s.press : s.steer && s.steer.id === e.pointerId ? s.steer : s.others.get(e.pointerId); if (!f) return;
    const x = e.clientX - s.left, y = e.clientY - s.top; if (hypot(x - f.x, y - f.y) > 3) f.moved = performance.now(); f.x = x; f.y = y;
    if (!s.press && !s.steer && s.others.has(f.id) && hypot(x - f.x0, y - f.y0) > 24) { s.others.delete(f.id); s.steer = f; }
  }
  function onUp(e) {
    const s = st; if (!s) return; s.others.delete(e.pointerId);
    if (s.press && s.press.id === e.pointerId) { const p = s.press; s.press = null; if (e.type === 'pointerup') s.leap = { c: p.c, x: s.view.l + p.x / s.view.k }; else s.me.mode === 'press' && setMode(s, 'stand'); }
    else if (s.steer && s.steer.id === e.pointerId) { const f = s.steer, v = s.view; s.steer = null; if (e.type === 'pointerup' && performance.now() - f.at < 400) s.goal = { x: v.l + f.x / v.k, y: v.t + f.y / v.k }; }
  }
  const letGo = s => { s.press = s.steer = s.goal = s.leap = null; s.others.clear(); if (s.me.mode === 'press') setMode(s, 'stand'); };

  /* ================= moving everything on ================= */
  const view = s => { const k = s.hgt / VIEW * s.zoom, w = s.w / k, h = s.hgt / k; return s.view = { k, w, h, l: s.cam.x - w / 2, t: s.cam.y - h / 2, r: s.cam.x + w / 2, b: s.cam.y + h / 2 }; };
  const setMode = (s, mode) => { s.me.mode = mode; s.me.mt = 0; };
  const bit = (s, kind, x, y, vx, vy, life, size, up = 0, t = 0) => { if (s.bits.length < 140) s.bits.push({ kind, x, y, vx, vy, life, size, up, t, a: s.rnd() * TAU, spin: (s.rnd() - .5) * 6 }); };
  const burst = (s, kind, x, y, n, v, size, life = .8, up = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + s.rnd(), q = v * (.5 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * q, sin(a) * q, life * (.7 + s.rnd() * .6), size * (.6 + s.rnd() * .7), up); } };
  const dust = (s, n) => { const m = s.me; for (let i = 0; i < n; i++) bit(s, 'dust', m.x + (s.rnd() - .5) * 30, m.y - 4, (i % 2 ? 1 : -1) * (40 + s.rnd() * 90), -20 - s.rnd() * 40, .45, .4 + s.rnd() * .5); };

  function move(s, dt) {
    const was = s.t; s.t += dt; s.safe = max(0, s.safe - dt); s.ring = max(0, s.ring - dt); talking(s); music(s);
    if (s.state === 'play') { bunny(s, dt, was); if (s.state === 'play') { creatures(s, dt); help(s, dt); } } else finale(s, dt);
    things(s, dt); feel(s, dt); camera(s, dt); view(s);
    for (const b of s.bits) { b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 1.3; b.vy = b.vy * (1 - dt * 1.3) + b.up * dt; b.a += b.spin * dt; }
    if (s.bits.some(b => b.t > b.life)) s.bits = s.bits.filter(b => b.t <= b.life);
  }
  const grounded = m => m.mode === 'stand' || m.mode === 'walk' || m.mode === 'press';
  const pressOf = held => { const u = (held - TINY) / FULL_PRESS; return u <= 0 ? 0 : u < 1 ? u ** .92 : .66 + .34 * cos((u - 1) * FULL_PRESS * TAU / 3.4); };

  function bunny(s, dt, was) {
    const m = s.me, W = s.W; m.mt += dt;
    if (m.p && mover(m.p) && grounded(m)) { m.x += leftOf(m.p, s.t) - leftOf(m.p, was); m.y = topOf(m.p, s.t); }
    if (grounded(m)) {
      if (s.press && m.mode !== 'press') { setMode(s, 'press'); s.press.held = 0; s.ticks = 0; m.hop = 0; }
      if (m.mode === 'press' || s.leap) pressing(s, dt); else walking(s, dt);
      if (grounded(m)) { if (!m.p || m.p.kind === 'branch') { if (!s.safe && !W.hogs.some(h => abs(h.x - m.x) < h.amp + 90 && abs(h.y - m.y) < 60) && !W.bees.some(h => abs(h.x - m.x) < 120 && abs(h.y - m.y) < 130)) { s.safeAt.x = m.x; s.safeAt.y = m.y; s.safeAt.p = m.p; } } weight(s, dt); }
    } else if (m.mode === 'air') flying(s, dt);
    else if (m.mode === 'climb') { const u = ease(m.mt / .26), a = m.from, b = m.to; m.x = lerp(a.x, b.x, max(0, u * 1.6 - .6)); m.y = lerp(a.y, b.y, min(1, u * 1.25)); if (m.mt > .26) { m.x = b.x; m.y = b.y; setMode(s, 'stand'); dust(s, 3); } }
    else if (m.mode === 'munch') munching(s);
    else if (m.mode === 'tug') tugging(s);
    else if (m.mode === 'hole') {
      if (m.mt > .34 && !m.there) { m.there = true; m.x = m.hole.other.x; m.y = m.hole.other.y; m.p = null; m.cameOut = m.hole.other; for (let i = 0; i < 6; i++) bit(s, 'clod', m.x, m.y - 30, (s.rnd() - .5) * 200, -160 - s.rnd() * 120, .7, .6, 700, -.45); }
      if (m.mt > 1.15) { m.hole = null; setMode(s, 'stand'); s.idle = 0; s.bestX = min(s.bestX, m.x); }
    } else if (m.mode === 'splash') { m.y = m.wet + 26 - sin(min(1, m.mt / .5) * PI) * 22 + 20 * max(0, .2 - m.mt); if (m.mt > .62) { setMode(s, 'carried'); m.from = { x: m.x, y: m.y }; m.to = { ...s.safeAt }; m.secs = lim(.45 + hypot(m.to.x - m.x, m.to.y - m.y) / 1100, .6, 1.25); sound('bubble'); } }
    else if (m.mode === 'carried') { const u = ease(m.mt / m.secs), a = m.from, b = m.to; m.x = lerp(a.x, b.x, u); m.y = lerp(a.y, b.y, u) - sin(u * PI) * 90; if (m.mt >= m.secs) { m.x = b.x; m.y = b.y; m.p = b.p || null; setMode(s, 'stand'); m.shake = m.soaked ? .9 : .3; m.soaked = false; s.safe = 1.2; sound(m.shake > .5 ? 'shake' : 'pop', .8); burst(s, 'drop', m.x, m.y - 60, 9, 190, .6, .6, 500); } }
    carrotsNear(s);
    if (grounded(m) && abs(m.y - W.goal.y) < 3 && m.x > W.goal.x - 430) meet(s);
  }
  // the jump grows; let go, and it's the very path that was showing
  function pressing(s, dt) {
    const m = s.me, W = s.W, f = s.press;
    if (s.leap) {
      let j = s.preview; const { c, x } = s.leap; s.leap = null;
      // a quick tap on a burrow or a turnip right beside it is for that, though the finger was on the bunny too
      const by = !c && x && (W.holes.find(h => h !== m.cameOut && abs(h.x - x) < 50 && abs(h.x - m.x) < 110 && abs(h.y - m.y) < 4) || W.turnips.find(q => !q.out && x > q.x0 - 10 && x < q.x1 + 10 && abs(q.x0 + 60 - m.x) < 170 && abs(q.y + q.h - m.y) < 5)); if (by) { setMode(s, 'stand'); s.goal = { x: by.x || (by.x0 + by.x1) / 2, y: m.y - 50 }; return; } if (c === undefined || m.mode !== 'press' || !j.end) jump(W, m.x, m.y, { dir: m.dir, c: 0 }, s.t, j);
      s.preview = s.spare; s.preview.end = null; s.spare = j; s.pressed++; s.ring = 0; takeOff(s, j); sound('leap', .6 + .5 * (c || 0)); dust(s, 4); m.sq = -.16; if ((c || 0) > .72) word('big'); else word(c > .15 ? 'jump' : 'hop'); return;
    }
    if (!f) { setMode(s, 'stand'); return; }
    f.held += dt; f.c = pressOf(f.held);
    // the finger slid back the other way: turn round. Measured from how far it got, not from the bunny, which moves as the view does
    if (f.most === undefined || (f.x - f.most) * m.dir > 0) f.most = f.x; if ((f.most - f.x) * m.dir > 26) { m.dir = -m.dir; f.most = f.x; sound('step'); }
    jump(W, m.x, m.y, { dir: m.dir, c: f.c }, s.t, s.preview);
    const tick = floor(min(1, (f.held - TINY) / FULL_PRESS) * 8); if (f.held > TINY && tick > s.ticks) { s.ticks = tick; sound(['grow', 'grow', 'grow2', 'grow2', 'grow3', 'grow3', 'grow4', 'grow4'][tick - 1] || 'grow4'); }
  }
  function takeOff(s, j) { const m = s.me; m.air = j; m.airT = 0; m.marks = 0; m.brolly = false; m.p = null; m.lift = 0; setMode(s, 'air'); }
  function flying(s, dt) {
    const m = s.me, j = m.air, n = j.pts.length / 2, was = { x: m.x, y: m.y }; m.airT += dt; const u = min(n - 1, m.airT / DT), i = floor(u), k = u - i, a = j.pts;
    m.x = k ? lerp(a[i * 2], a[i * 2 + 2], k) : a[i * 2]; m.y = k ? lerp(a[i * 2 + 1], a[i * 2 + 3], k) : a[i * 2 + 1]; m.vx = (m.x - was.x) / dt; m.vy = (m.y - was.y) / dt; if (abs(m.vx) > 20 && !m.tumble) m.dir = Math.sign(m.vx);
    while (m.marks < j.marks.length && j.marks[m.marks].i <= u) { const k = j.marks[m.marks++]; if (k.what === 'bounce') { k.p.boing = 1; sound('boing'); word('boing'); m.brolly = false; burst(s, k.p.skin === 'puff' ? 'dust' : 'straw', m.x, k.p.y, 8, 170, .6, .6, 300); } else if (k.what === 'float') { m.brolly = true; k.u.taken = 4; sound('flutter'); word('float', 2); } else { k.p.boing = 1; m.brolly = false; sound('creak'); m.flung = s.t + BEND; } }
    if (m.flung && s.t > m.flung) { m.flung = 0; sound('fling'); word('whee', 2); }
    if (m.brolly && s.rnd() < dt * 5) bit(s, 'petal', m.x, m.y - 150, -m.dir * 30, 20, 1.6, .9, 30);
    if (u < n - 1) return;
    m.tumble = false; m.brolly = false; const e = j.end;
    if (e.what === 'splash') { s.falls++; setMode(s, 'splash'); m.wet = e.lost ? m.y : e.y; m.soaked = true; sound('splash'); word('splash', 2); for (let i = 0; i < 16; i++) bit(s, 'drop', m.x + (s.rnd() - .5) * 50, m.wet, (s.rnd() - .5) * 320, -260 - s.rnd() * 260, .9, .6 + s.rnd() * .8, 900); return; }
    m.p = e.p; if (e.grab) { m.from = { x: m.x, y: m.y }; m.to = { x: e.x, y: e.y }; setMode(s, 'climb'); sound('step'); return; }
    m.slide = m.x - e.x; m.x = e.x; m.y = e.y; if (mover(m.p)) { m.x = leftOf(m.p, s.t) + e.x - leftOf(m.p, j.t0 + n * DT); m.y = topOf(m.p, s.t); }
    setMode(s, 'stand'); m.sq = lim(abs(m.vy) / 3200, .08, .34); sound('land', .5 + m.sq); dust(s, 5); if (m.p) { m.p.dip = max(m.p.dip, 8); if (m.p.kind === 'mole') word('up', 2); } s.goal = null;
  }
  const knock = (s, dir) => { const m = s.me; s.falls++; let j = s.spare; jump(s.W, m.x, m.y - 2, { dir, up: 620, along: 260 }, s.t, j); if (j.end.what === 'splash') jump(s.W, m.x, m.y - 2, { dir, up: 560, along: 0 }, s.t, j); takeOff(s, j); m.tumble = true; s.safe = 2.2; s.goal = null; s.steer = null; sound('bump'); word('uhoh', 2); burst(s, 'spark', m.x, m.y - 50, 6, 140, .6); };

  function walking(s, dt) {   // the burrow it has just come out of (cameOut) doesn't take it straight back in
    const m = s.me, W = s.W, v = s.view; if (m.cameOut && (abs(m.cameOut.x - m.x) > 130 || abs(m.cameOut.y - m.y) > 60)) m.cameOut = null;
    let to = null, ty = 0, held = 0;
    if (s.steer) { to = v.l + s.steer.x / v.k; ty = v.t + s.steer.y / v.k; held = (performance.now() - s.steer.at) / 1000; } else if (s.goal) { to = s.goal.x; ty = s.goal.y; }
    m.wobble = max(0, m.wobble - dt); const going = m.mode === 'walk';
    if (to !== null) {
      const hole = W.holes.find(h => h !== m.cameOut && abs(h.x - to) < 62 && ty > h.y - 125 && ty < h.y + 40 && abs(h.y - m.y) < 4); if (hole) to = hole.x;
      const q = W.turnips.find(t => !t.out && to > t.x0 - 30 && to < t.x1 + 30 && abs(t.y + t.h - m.y) < 5); if (q) to = (q.x0 + q.x1) / 2;
      const d = to - m.x; if (hole && abs(d) < 12) { m.x = hole.x; m.hole = hole; m.there = false; s.goal = s.steer = null; setMode(s, 'hole'); sound('dig'); word('hole', 2); return; }
      if (abs(d) > (s.steer ? 20 : 8)) {
        const dir = Math.sign(d); if (m.dir !== dir) { m.dir = dir; m.stopped = 0; } if (!going && !(m.stopped > s.t)) setMode(s, 'walk');
        if (m.mode === 'walk') {
          let left = min(abs(d), lerp(WALK, RUN, ease((held - .6) / 1.2)) * dt * (.75 + .5 * abs(sin(m.hop * PI)))), stop = '';
          while (left > .01 && !stop) { const k = min(left, 9); stop = walk(W, m, dir * k, s.t); left -= k; }
          if (stop && stop.x0) { s.goal = s.steer = null; m.turnip = stop; m.tugs = 0; setMode(s, 'tug'); word('pull', 2); return; }
          if (stop) { s.goal = null; m.stopped = s.t + 1.4; setMode(s, 'stand'); m.lift = 0; if (stop === 'edge') { m.wobble = .7; sound('creak', .35); } else { m.sq = .1; sound('step'); } s.ring = s.pressed < 3 ? 4 : 1.6; if (!s.pressed) word('press', 2); }
        }
      } else { s.goal = null; if (going) setMode(s, 'stand'); }
    } else if (going) setMode(s, 'stand');
    // little hops as it goes: each one is finished before it stands still
    if (m.mode === 'walk' || m.hop % 1 > .04) { const h = m.hop; m.hop += dt / .33; if (floor(m.hop) > floor(h)) { if (m.mode !== 'walk') m.hop = 0; sound('step'); m.sq = max(m.sq, .07); if (m.mode === 'walk') bit(s, 'dust', m.x - m.dir * 14, m.y - 3, -m.dir * 40, -18, .35, .35); } } else m.hop = 0;
    m.lift = abs(sin(m.hop * PI)) * 21; if (m.mode === 'walk') word('hop');
  }
  // things that give way under it
  function weight(s, dt) {
    const m = s.me, p = m.p; if (!p || !(p.kind === 'crumb' || p.sinks)) return; p.load += dt; const most = p.sinks || (s.level > 2 ? 2 : 2.6);
    if (p.kind === 'crumb' && s.rnd() < dt * 9 * p.load) bit(s, 'clod', p.x + s.rnd() * p.w, p.y + 34, 0, 20, .7, .35, 800); if (p.kind === 'crumb' && p.load - dt < .7 && p.load >= .7) sound('crack'); if (p.sinks && floor(p.load * 2.5) > floor((p.load - dt) * 2.5)) sound('bubble', .5);
    if (p.load > most) { p.away = true; p.back = 2.6; p.drop = 0; m.p = null; const j = s.spare; jump(s.W, m.x, m.y + 2, {}, s.t, j); takeOff(s, j); sound(p.sinks ? 'bubble' : 'crack'); word('uhoh', 2); if (!p.sinks) burst(s, 'clod', p.x + p.w / 2, p.y + 20, 8, 130, .7, .8, 800); }
  }
  function tugging(s) {
    const m = s.me, q = m.turnip, n = floor(m.mt / .48); if (n > m.tugs && m.tugs < 3) { m.tugs++; sound('tug'); burst(s, 'clod', (q.x0 + q.x1) / 2, q.y + q.h, 4, 130, .5, .6, 700); }
    if (m.tugs >= 3) { pullTurnip(s.W, q); s.ways = s.finding = null; s.bestFar = 1e9; q.flew = .001; q.dir = m.dir; sound('pop'); word('pop', 3); burst(s, 'clod', (q.x0 + q.x1) / 2, q.y + q.h - 8, 12, 260, .8, .9, 800); burst(s, 'leaf', (q.x0 + q.x1) / 2, q.y + 20, 8, 200, .9, 1, 200); s.idle = 0; const j = s.spare; jump(s.W, m.x, m.y - 2, { dir: -m.dir, up: 420, along: 150 }, s.t, j); takeOff(s, j); m.tumble = true; }
  }
  const radiusTo = (m, c) => hypot(c.x - m.x, c.y - (c.size > 1 ? 34 : 0) - m.y + 38);
  function carrotsNear(s) {
    const m = s.me; if (!grounded(m) && m.mode !== 'air') return;
    for (const c of s.W.carrots) { if (c.gone || abs(c.x - m.x) > MUNCH || radiusTo(m, c) > MUNCH) continue;
      if (c.size === 1) { ate(s, c); m.chew = .95; sound('bite'); word(s.rnd() < .35 ? 'munch' : 'carrot'); } else if (m.mode === 'stand' || m.mode === 'walk') { m.food = c; c.bites = 0; m.dir = c.x === m.x ? m.dir : Math.sign(c.x - m.x); m.lift = 0; m.hop = 0; setMode(s, 'munch'); word(c.gold ? 'giant' : 'munch', 2); } }
  }
  function munching(s) {
    const m = s.me, c = m.food, n = floor((m.mt + .15) / .5); if (n > c.bites) { c.bites = n; m.chew = .45; sound('bite'); burst(s, 'crumb', c.x, c.y - 50, 7, 130, .8, .7, 600); if (n === 2) word('munch', 2); if (n >= 3) { ate(s, c); m.chew = 1.2; setMode(s, 'stand'); } }
  }
  function ate(s, c) { c.gone = true; s.eaten++; s.row.push(c); s.idle = 0; sound(c.size > 1 ? 'gold' : 'chime'); burst(s, 'crumb', c.x, c.y, 6, 120, .8, .7, 600); burst(s, 'spark', c.x, c.y - (c.size > 1 ? 40 : 0), c.size > 1 ? 14 : 6, c.size > 1 ? 220 : 120, .6, .7); drawLine(s); }

  // how the bunny feels: squash, ears and eyes follow along behind what it's doing
  function feel(s, dt) {
    const m = s.me, charging = m.mode === 'press' && s.press ? s.press.c || 0 : 0, want = charging ? .1 + .2 * charging : m.mode === 'air' ? -.1 * lim(abs(m.vy || 0) / 900, 0, 1) : 0;
    m.sv += (want - m.sq) * 420 * dt; m.sv *= 1 - min(1, dt * 20); m.sq = lim(m.sq + m.sv * dt, -.25, .42); m.slide *= 1 - min(1, dt * 14); m.chew = max(0, m.chew - dt); m.shake = max(0, m.shake - dt); m.blink -= dt; if (m.blink < -.12) m.blink = 1.5 + s.rnd() * 3;
    const ear = charging ? -1.15 * (.4 + .6 * charging) : m.mode === 'air' ? lim((m.vy || 0) / 900, -1, 1) * (m.vy < 0 ? .95 : -.9) - .2 : m.mode === 'walk' ? -.3 + .22 * sin(m.hop * TAU) : m.mode === 'tug' ? -.6 : .03 * sin(s.t * 1.7); m.earV += (ear - m.ear) * 190 * dt; m.earV *= 1 - min(1, dt * 11); m.ear += m.earV * dt;
    const tilt = m.mode === 'air' ? (m.tumble ? m.tilt + dt * 9 * m.dir : lim((m.vy || 0) / 1500, -.42, .36) * (m.brolly ? .2 : 1)) : 0; m.tilt = m.tumble && m.mode === 'air' ? tilt : lerp(abs(m.tilt) > 1.5 ? 0 : m.tilt, tilt, min(1, dt * 12));
  }
  function things(s, dt) {
    for (const p of s.W.plats) { p.boing = max(0, (p.boing || 0) - dt * 1.6); const on = s.me.p === p && grounded(s.me); p.dip = lerp(p.dip, on ? (p.sinks ? 7 + 22 * (p.load / p.sinks) ** 2 : p.kind === 'lily' || p.kind === 'log' ? 9 : p.kind === 'branch' ? 4 : p.kind === 'sail' ? 6 : 0) : 0, min(1, dt * 6)); if (!on && p.load) p.load = max(0, p.load - dt * 1.2); if (p.away) { p.drop += dt; p.back -= dt; if (p.back < 0) { p.away = false; p.load = 0; p.grow = 0; } } else if (p.grow !== undefined && p.grow < 1) p.grow = min(1, p.grow + dt * 2.5); }
    for (const u of s.W.brollies) u.taken = max(0, (u.taken || 0) - dt); for (const q of s.W.turnips) if (q.flew) q.flew += dt;
  }
  function camera(s, dt) {
    const m = s.me, W = s.W, base = s.w / (s.hgt / VIEW); let zoom = 1, x = m.x, y = m.y - 175; s.look = lerp(s.look, m.dir * 150, min(1, dt * 1.6)); x += s.look;
    if (s.state !== 'play') { zoom = s.show.zoom; x = s.show.x; y = s.show.y; }
    else if (m.mode === 'press' && s.preview.end) { const e = s.preview.end; zoom = lim(min(base / (abs(e.x - m.x) + 420), VIEW / (abs(e.y - m.y) + 470)), .66, 1); x = (m.x + e.x) / 2 + m.dir * 60; y = (m.y + e.y) / 2 - 150; }
    else if (m.mode === 'air') { const e = m.air.end; x = lerp(m.x, e.x, .45) + m.dir * 60; y = lerp(m.y, min(e.y, m.y + 500), .5) - 110; zoom = lim(VIEW / (abs(e.y - m.y) + 480), .72, 1); }
    else if (m.mode === 'hole') { const h = m.there ? m.hole.other : m.hole.other; x = h.x; y = h.y - 120; }
    s.zoom = lerp(s.zoom, zoom, min(1, dt * (zoom < s.zoom ? 3.2 : 1.5))); const v = view(s), quick = m.mode === 'hole' ? 4.5 : m.mode === 'air' ? 3.4 : 2.9;
    s.cam.x = lerp(s.cam.x, x, min(1, dt * quick)); s.cam.y = lerp(s.cam.y, y, min(1, dt * (m.mode === 'hole' ? 4.5 : m.mode === 'air' && m.vy > 500 ? 5 : 2.6)));
    // never out of sight, and never past the edges of the world
    const mx = v.w * .36, my = v.h * .34; if (s.state === 'play' && m.mode !== 'hole') { s.cam.x = lim(s.cam.x, m.x - mx, m.x + mx); s.cam.y = lim(s.cam.y, m.y - 40 - my, m.y - 30 + my); }
    s.cam.x = lim(s.cam.x, v.w / 2, W.w - v.w / 2); s.cam.y = min(s.cam.y, W.h - v.h / 2 - 30);
  }

  /* ---------- the others who live there ---------- */
  const hogX = (h, t) => h.x + h.amp * sin(TAU * t / h.T), beesOut = (h, t) => ease((wave(t / h.T + .2)) * 1.2 - .1);
  function creatures(s, dt) {
    const m = s.me, W = s.W, open = (grounded(m) || m.mode === 'air') && !s.safe && !m.tumble;
    for (const h of W.hogs) { if (abs(h.x - m.x) > 900) continue; const x = hogX(h, s.t); if (abs(h.x - m.x) < 420 && abs(h.y - m.y) < 80) word('hog'); if (open && abs(x - m.x) < 46 && m.y > h.y - 46 && m.y < h.y + 30) { h.shy = 1.5; knock(s, m.x < x ? -1 : 1); return; } h.shy = max(0, (h.shy || 0) - dt); }
    for (const h of W.bees) { if (abs(h.x - m.x) > 900) continue; const u = beesOut(h, s.t); if (u > .5 && (h.hum = (h.hum || 0) - dt) < 0 && abs(h.x - m.x) < 620) { h.hum = .6; sound('buzz', 1 - abs(h.x - m.x) / 900); word('bees'); } if (open && u > .8 && abs(h.x - m.x) < 58 && abs(m.y - 40 - h.y) < 80) { knock(s, m.x < h.x ? -1 : 1); return; } }
    for (const f of W.foxes) fox(s, f, dt, open);
  }
  function fox(s, f, dt, open) {
    const m = s.me, d = m.x - f.x, level = abs(m.y - f.y), near = abs(d) < 360 && level < 260; if (abs(d) > 1500 && f.state === 'nap') return; f.ft += dt; const go = (x, v) => { const q = x - f.x; f.face = q < 0 ? -1 : 1; f.x = lim(f.x + Math.sign(q) * min(abs(q), v * dt), f.x0, f.x1); return abs(q) < 8; }, to = k => { f.state = k; f.ft = 0; };
    if (f.state === 'nap') { f.near = near && s.safe < .5 ? f.near + dt * (m.mode === 'walk' ? 1 : .6) : max(0, f.near - dt); if (near) { f.peep = f.near > .5 && f.near % 2.4 > .9; if (f.near < .6) word('fox', 2); f.face = d < 0 ? -1 : 1; } else f.peep = false; if (f.near > 3.6) { to('wake'); sound('yawn'); } }
    else if (f.state === 'wake') { f.face = d < 0 ? -1 : 1; if (f.ft > 1.1) to('chase'); }
    else if (f.state === 'chase') { if (m.x > f.x0 - 30 && m.x < f.x1 + 30) go(m.x, 205); else f.ft += dt * 2; if (open && abs(d) < 56 && level < 50) { s.falls++; const left = m.x < f.home; setMode(s, 'carried'); m.from = { x: m.x, y: m.y }; m.to = { x: left ? f.x0 - 90 : f.x1 + 70, y: f.y, p: null }; m.secs = 1; s.goal = s.steer = null; s.safe = 2; sound('bubble'); word('uhoh', 2); burst(s, 'heart', f.x, f.y - 70, 4, 90, .6); to('tired'); } else if (f.ft > 4.6) to('tired'); }
    else if (f.state === 'tired') { if (f.ft > 1.2) to('home'); } else if (go(f.home, 120)) { to('nap'); f.near = -7; f.face = -1; }
  }

  /* ---------- help when stuck: hearts that lead the way ---------- */
  const nodeAt = s => { const m = s.me, G = s.ways.graph; if (mover(m.p)) { const u = (m.x - leftOf(m.p, s.t)) / m.p.w; return G.get(keyOf(u, 0, m.p)) || [...G.values()].find(n => n.p === m.p); } for (const d of [0, 20, -20, 40, -40, 60]) { const n = G.get(keyOf(m.x + d, m.y, m.p)); if (n) return n; } return null; };
  function help(s, dt) {
    const m = s.me; if (m.x > s.bestX + 140) { s.bestX = m.x; s.idle = 0; s.bestFar = 1e9; } if (m.mode !== 'press') s.idle += dt;
    if (s.ways && !s.ways.stale && grounded(m)) { const n = nodeAt(s); if (n && n.far < (s.bestFar ?? 1e9) - 5) { if (s.bestFar < 1e8) s.idle = 0; s.bestFar = n.far; } }
    if (!s.o.hint && s.o.hint !== undefined) return;
    if (s.idle > HELP * .5 && !s.ways) { s.finding = s.finding || explore(s.W); const until = performance.now() + (s.manual ? 50 : 3); while (performance.now() < until) { const q = s.finding.next(); if (q.done) { s.ways = q.value; break; } } }
    if (s.idle < HELP || !s.ways || !grounded(m) || (s.trailAt = (s.trailAt || 0) - dt) > 0) return; s.trailAt = 3.4; const way = ahead(s); if (way.hop && m.mode !== 'press') s.ring = 3; way.pts.forEach(([x, y], i) => bit(s, 'trail', x, y, 0, -6, 1.9, .8, 0, -i * .075)); if (!s.spokeHelp) { s.spokeHelp = 1; word('look', 2); }
  }
  // the next stretch of the way: some places along it, and whether it starts with a jump
  function ahead(s) {
    const pts = []; let n = nodeAt(s), hop = false, far = 0, hops = 0; const out = {};
    for (let i = 0; n && n.next && i < 90 && far < 950 && hops < 2; i++) { const e = n.next; if (e.jump) { jump(s.W, n.x, n.y, { dir: e.dir, c: e.c }, s.t, out); if (!i) hop = true; hops++; for (let k = 0; k < out.pts.length; k += 22) pts.push([out.pts[k], out.pts[k + 1] - 20]); far += 300; } else { if (i % 3 === 0) pts.push([n.x, n.y - 24]); far += 20; if (e.hole || e.pull) { pts.push([n.x, n.y - 60]); break; } } n = s.ways.graph.get(e.to); }
    return { pts, hop };
  }

  /* ---------- the ending: there she is ---------- */
  const fromT = (T, a, b) => ease((T - a) / (b - a));
  function meet(s) {
    const m = s.me, g = s.girl; s.state = 'finale'; letGo(s); setMode(s, 'stand'); m.lift = m.hop = 0; m.dir = 1; m.p = null; const x = (m.x + g.x) / 2 + 60; s.show = { T: 0, x0: m.x, mid: lim(g.x - 90, m.x + 60, g.x), zoom: 1.12, x, y: g.y - 190, said: 0, count: -1, nextAt: 0 };
    sound('chime'); word('look', 3); bit(s, 'heart', m.x + 10, m.y - 140, 0, -30, 1.3, 1.5); bit(s, 'heart', g.x, g.y - 140, 0, -30, 1.3, 1.5);
  }
  function finale(s, dt) {
    const q = s.show, m = s.me, g = s.girl, was = q.T; q.T += dt; const T = q.T, at = t => was < t && T >= t, hop = (o, on, v = 1) => { if (on || o.hop % 1 > .04) { const h = o.hop; o.hop += dt / .3 * v; if (floor(o.hop) > floor(h)) { sound('step'); if (!on) o.hop = 0; } } else o.hop = 0; o.lift = abs(sin(o.hop * PI)) * 24; }; m.mt += dt;
    if (s.heartAt) { const v = s.view, f = s.heartAt; s.heartAt = null; burst(s, 'heart', v.l + f.x / v.k, v.t + f.y / v.k, 4, 90, .9, 1.1, -60); sound('count'); }
    const apart = 47 + 9 * fromT(T, 6.4, 7) - 8 * fromT(T, 9.6, 10.2), meetL = q.mid - apart, meetR = q.mid + apart; q.zoom = T < 1.1 ? 1.12 : q.leave ? 1.15 : q.count >= 0 ? 1.3 : 1.55; q.y = g.y - (q.leave ? 190 : q.count >= 0 ? 165 : 130);
    if (T < 1.1) { hop(g, true); m.sq = .05 * sin(T * 20); } else if (T < 2.5) { m.x = lerp(q.x0, meetL, ease((T - 1.1) / 1.35)); g.x = lerp(s.W.goal.x, meetR, ease((T - 1.1) / 1.35)); hop(m, T < 2.3); hop(g, T < 2.3); } else if (!q.leave) { m.x = meetL; g.x = meetR; hop(m, false); hop(g, false); }
    q.x = lerp(q.x, q.leave ? q.mid + 200 : q.mid, min(1, dt * 1.5)); q.hug = fromT(T, 2.4, 2.9) * (1 - fromT(T, 6.3, 6.9));
    if (at(2.5)) { sound('cuddle'); word('cuddle', 3); burst(s, 'heart', q.mid, g.y - 165, 12, 210, 1.1, 1.6, -60); } if (T > 2.6 && T < 6.2 && s.rnd() < dt * 5) bit(s, 'heart', q.mid + (s.rnd() - .5) * 120, g.y - 155, (s.rnd() - .5) * 40, -50, 1.6, .5 + s.rnd() * .7, -30);
    // one carrot between the two of them
    q.share = T > 6.9 && T < 9.6 ? 1 : 0; for (const [t, n] of [[7.5, 1], [8.2, 2], [8.9, 3]]) if (at(t)) { q.bites = n; m.chew = g.chew = .6; sound('bite'); burst(s, 'crumb', q.mid, g.y - 50, 9, 140, .8, .8, 600); if (n === 1) word('munch', 3); }
    // what was eaten is lined up and counted
    if (T > 9.8 && q.count < 0) { q.count = 0; q.nextAt = T; } const n = s.row.length;
    if (q.count >= 0 && q.count < n && T >= q.nextAt && !s.talking) { q.count++; q.nextAt = T + .5; q.popAt = T; sound('count'); word('n' + min(20, q.count), 3); }
    if (q.count >= n && !q.leave && T > q.nextAt + 1.2 && !s.talking) { q.leave = T; sound('cuddle', .7); burst(s, 'heart', q.mid, g.y - 170, 8, 170, 1, 1.4, -50); }
    if (q.leave) { const L = T - q.leave, door = s.W.goal.x + 170; q.dusk = fromT(L, 0, 3); if (L > .7) { const u = ease((L - .7) / 2.6); m.dir = g.dir = 1; g.x = lerp(meetR, door, min(1, u * 1.06)); m.x = lerp(meetL, door - 6, max(0, u * 1.12 - .12)); hop(m, u > .02 && u < .96); hop(g, u < .93); g.fade = 1 - fromT(L, 2.9, 3.3); m.fade = 1 - fromT(L, 3.2, 3.6); }
      if (L > 3.5 && L - dt <= 3.5) { word('night', 3); sound('gold', .6); } if (L > 3.5 && s.rnd() < dt * 3) bit(s, 'heart', s.W.goal.x + 270, g.y - 250, (s.rnd() - .3) * 30, -50, 2, .8, -10); if (L > 5.6) s.veil.style.opacity = 1;
      if (L > 6.7) { const o = s.o, r = { tries: 1, carrots: s.eaten, of: s.W.carrots.length, falls: s.falls, world: s.W.name }; stop(); o.onDone(r); } }
  }

  /* ================= drawing ================= */
  let G = null, V = null, K = 1;   // the canvas, what's in view, and dots to a unit, while drawing
  const put = (p, x, y, a = 0, sx = 1, sy = sx, al = 1) => { if (al <= .01) return; if (al !== G.now) G.globalAlpha = G.now = min(1, al); if (a) { const c = cos(a) * K, q = sin(a) * K; G.setTransform(c * sx, q * sx, -q * sy, c * sy, (x - V.l) * K, (y - V.t) * K); } else G.setTransform(K * sx, 0, 0, K * sy, (x - V.l) * K, (y - V.t) * K); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
  const lean = (p, x, y, s, f, sway) => { if (G.now !== 1) G.globalAlpha = G.now = 1; G.setTransform(K * s * f, 0, -sway * K * s, K * s, (x - V.l) * K, (y - V.t) * K); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
  const glow = (p, x, y, s, al) => { if (!st.plain) put(p, x, y, 0, s, s, al); };
  const seen = (x, y, m) => x > V.l - m && x < V.r + m && y > V.t - m && y < V.b + m;
  const patchesIn = (s, more) => { const v = s.view, out = [], W = s.W; for (let y = max(0, floor((v.t - more) / PATCH)); y <= min(ceil(W.h / PATCH), floor((v.b + more) / PATCH)); y++) for (let x = max(0, floor((v.l - more) / PATCH)); x <= min(ceil(W.w / PATCH) - 1, floor((v.r + more) / PATCH)); x++) out.push([x, y]); return out; };
  const KEEP = 34;
  function patchAt(s, x, y) { const k = y * 1000 + x; let p = s.patches.get(k); if (!p) { const W = s.W, a0 = x * 12, b0 = y * 12; let any = false; for (let b = b0 - 1; b < b0 + 13 && !any; b++) for (let a = a0 - 1; a < a0 + 13; a++) if (b >= W.rows || (b >= 0 && a >= 0 && a < W.cols && (W.grid[b * W.cols + a] === 1 || W.cave[b * W.cols + a]))) { any = true; break; } p = { c: any ? paintPatch(W, x, y, s.pool.pop()) : null }; s.patches.set(k, p); if (s.patches.size > KEEP) { const old = [...s.patches].sort((a, b) => a[1].used - b[1].used)[0]; s.patches.delete(old[0]); if (old[1].c) s.pool.push(old[1].c); } } p.used = s.t; return p.c; }

  function drawFar(s, k, H) {
    const F = FAR[k], L = s.far[k], x0 = s.cam.x * F.across - V.w / 2 + 700, base = V.t + V.h * (k ? .99 : .86) + (s.W.h * .5 - s.cam.y) * F.rise * 1.2 - F.tall + 40; G.globalAlpha = G.now = 1;
    for (let i = max(0, floor(x0 / TILE)); i * TILE < x0 + V.w; i++) { let c = L[i]; if (!c) c = L[i] = paintFar(s.W, k, i); const a = (i * TILE - x0) * K, y = (base - V.t) * K; G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(c, floor(a), round(y), ceil(TILE * K) + 1, ceil(F.tall * K)); const foot = round(y) + ceil(F.tall * K) - 1; if (foot < H && k) { G.fillStyle = c.foot = c.foot || css(blend(softLand(s.W, lim((i * TILE - 500) / F.across, 0, s.W.w - 1), 'grass', 1), softLand(s.W, lim((i * TILE - 500) / F.across, 0, s.W.w - 1), 'sky', 2), .34)); G.fillRect(floor(a), foot, ceil(TILE * K) + 1, H - foot); } }
    return [x0, base];
  }
  // now and then she's there on the far hills, waving, and hops off as he gets near
  function far(s, x0, base) {
    const F = FAR[1], W = s.W; if (s.state !== 'play') return; for (const u of [.24, .5, .74]) { const gx = u * W.w, d = s.cam.x - gx; if (abs(d) > 760) continue; const al = lim((760 - abs(d)) / 160, 0, 1), off = d > 420 ? (d - 420) * .5 : 0, x = gx * F.across + 700 + 180 + off, y = base + F.tall - 330 - hillLine(x + 1080, 0) * .8 + 120 + 6; const X = V.l + x - x0; rabbitAt(s, art.girl, X, y, 1, { dir: off ? 1 : -1, hop: 1, lift: abs(sin(s.t * (off ? 9 : 4.5))) * 16, wave: off ? 0 : 1, scale: .62 * ease(al) + .01 }); if (floor(s.t / 1.6) % 2) put(art.heart, X + 14, y - 92 - (s.t % 1.6) * 22, .1 * sin(s.t * 4), .8, .8, al * (1 - (s.t % 1.6) / 1.6)); }
  }

  let base6 = [1, 0, 0, 1, 0, 0];
  // one rabbit: its parts, each placed on the body
  function rabbitAt(s, A, x, y, size, q) {
    const f = q.dir || 1, sq = q.sq || 0, k = K * (q.scale || 1), sx = (1 + sq * .75) * k * f, sy = (1 - sq) * k, tilt = q.tilt || 0, al = q.al ?? 1; if (al <= 0) return; G.globalAlpha = G.now = min(1, al); y -= q.lift || 0;
    // turning happens about its middle
    const c = cos(tilt), n = sin(tilt), mid = 42 * (1 - sq), X = (x - V.l) * K, Y = (y - V.t) * K - mid * k; base6 = [c * sx, n * sx, -n * sy, c * sy, X + n * mid * k, Y + c * mid * k]; if (!tilt) base6 = [sx, 0, 0, sy, X, Y + mid * k];
    const part = (p, px, py, a = 0, bx = 1, by = 1) => { G.setTransform(...base6); G.translate(px, py); if (a) G.rotate(a); if (bx !== 1 || by !== 1) G.scale(bx, by); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
    const walk = q.hop % 1 || 0, air = q.air || 0, step = sin(walk * TAU), ear = q.ear ?? .04 * sin(s.t * 2 + x), hx = 11 + (q.hx || 0), hy = -69 + (q.hy || 0), ha = q.ha || 0, flap = q.flap || 0;
    const ears = (E, ex, more) => { G.setTransform(...base6); G.translate(hx, hy); G.rotate(ha); G.translate(ex, -19); G.rotate(ear + more); G.drawImage(E[0].c, -17, -40, 34, 46); G.translate(0, -31); G.rotate(ear * .55 + flap * .5 + more); G.drawImage(E[1].c, -17, -38, 34, 44); };
    ears(A.earFar, 8, .2); part(A.tail, -30, -20 + (q.wag || 0) * 1.5, (q.wag || 0) * .3);
    part(A.footFar, 8 + step * 8 + air * 14, -6 - air * 4, air * -.5); part(A.paw, 20, -40, q.reach ? -1.5 : -.35 + step * .5 - air * .9);
    part(A.body, 0, -33); part(A.foot, -5 - step * 8 - air * 20, -6 - max(0, step) * 4, air * .75);
    if (A.scarf) { part(A.scarfEnd, -10, -50, .25 + sin(s.t * 5) * .08 + (q.stream || 0), 1, 1); part(A.scarf, 6, -50, .05); }
    part(A.paw, 10, -40, q.reach ? -1.7 : q.wave ? -2.5 + .35 * sin(s.t * 9) : q.up ? -2.9 : .15 - step * .5 - air * .7);
    part(A.head, hx, hy, ha); if (q.cheek) { G.setTransform(...base6); G.translate(hx, hy); G.rotate(ha); G.drawImage(A.cheek.c, 3 - 18, 11 - 15, 36, 30); }
    G.setTransform(...base6); G.translate(hx, hy); G.rotate(ha); const e = A.eyes[q.eyes || 'open']; G.drawImage(e.c, 6 - 12, -7 - 17, e.w, e.h); const mo = A.mouth[q.mouth || 'smile']; G.drawImage(mo.c, 24 - 15, 12 - 10 + (q.mouth === 'chew' ? sin(s.t * 24) * 1.3 : 0), mo.w, mo.h);
    if (A.crown) { G.drawImage(A.crown.c, 2 - 32, -26 - 15, 64, 30); G.drawImage(A.bow.c, -14 - 22, -18 - 17, 44, 34); }
    ears(A.ear, -3, -.06);
  }
  function bunnyNow(s) {
    const m = s.me, press = m.mode === 'press' && s.press, c = press ? s.press.c || 0 : 0, air = m.mode === 'air', hurt = m.tumble && air, blink = m.blink < 0;
    const q = { dir: m.dir, hop: m.hop, lift: m.lift, sq: m.sq, tilt: m.tilt, ear: m.ear, flap: m.earV * .03, cheek: m.chew > 0, al: m.fade ?? 1, eyes: blink ? 'shut' : 'open', mouth: m.chew > 0 ? 'chew' : 'smile', wag: press ? sin(s.t * 30) * (.4 + c) : m.mode === 'walk' ? sin(m.hop * TAU) : 0, stream: air ? lim(-(m.vy || 0) / 1400, -.5, .5) : 0 };
    if (press) { q.eyes = c > .7 ? 'wide' : 'open'; q.hy = c * 5; } if (air && !hurt) { q.air = lim(-(m.vy || 0) / 700, -.5, 1); q.mouth = m.chew > 0 ? 'chew' : 'open'; if (m.brolly) { q.up = 1; q.air = .1; q.eyes = 'glad'; } } if (hurt) { q.eyes = 'wide'; q.mouth = 'open'; }
    if (m.wobble > 0) { q.tilt = .2 * sin(m.wobble * 22) * m.wobble * 1.6; q.eyes = 'wide'; q.ear = .3 * sin(m.wobble * 20); q.reach = 1; } if (m.shake > 0) { q.tilt = .12 * sin(m.shake * 46); q.ear = .7 * sin(m.shake * 40); q.eyes = 'shut'; if (s.rnd() < .3) bit(s, 'drop', m.x, m.y - 90, (s.rnd() - .5) * 420, -120, .5, .5, 600); }
    if (m.mode === 'munch') { q.hx = 5; q.hy = 9 + 3 * sin(s.t * 22); q.ha = .22; q.mouth = 'chew'; q.cheek = true; q.eyes = 'glad'; } if (m.mode === 'tug') { const u = m.mt % .48 / .48; q.reach = 1; q.tilt = -m.dir * (.12 + .3 * sin(u * PI)); q.eyes = 'shut'; q.sq = .06 + .08 * sin(u * PI); }
    if (m.mode === 'splash') { q.eyes = 'wide'; q.mouth = 'open'; q.up = 1; q.tilt = .18 * sin(s.t * 14); q.ear = .8; } if (m.mode === 'carried') { q.tilt = .2 * sin(s.t * 4); q.ear = .5; q.hop = 0; }
    if (m.mode === 'climb') { q.reach = 1; q.tilt = -.25 * m.dir; q.air = .5; } if (m.mode === 'hole') { const u = m.there ? ease((m.mt - .6) / .3) : 1 - ease(m.mt / .3); q.scale = max(.02, .25 + .75 * u); q.al = u; }
    if (s.state !== 'play') { const h = s.show; q.eyes = h.T < 1.1 ? 'wide' : 'glad'; if (h.hug > 0) { q.ha = .16 * h.hug + .1 * h.hug * sin(h.T * 5); q.tilt = .13 * h.hug + .05 * h.hug * sin(h.T * 2.4); q.reach = h.hug > .3; q.hx = 4 * h.hug; } if (h.share) { q.hx = 5; q.hy = 6 + 2 * sin(s.t * 20); q.ha = .15; } if (h.leave) q.eyes = 'open'; q.lift = m.lift; }
    rabbitAt(s, art.boy, m.x + m.slide, m.y + (m.p ? m.p.dip : 0) + (m.p && m.p.boing && m.p.kind !== 'sail' ? 0 : 0), 1, q);
  }
  function girlNow(s) {
    const g = s.girl, q = { dir: -1, hop: g.hop, lift: g.lift || 0, al: g.fade ?? 1, eyes: s.t % 3.3 < .12 ? 'shut' : 'open', mouth: 'smile' }; if (s.state === 'play') { const near = abs(s.me.x - g.x) < 1300; q.wave = near; q.lift = near ? abs(sin(s.t * 5)) * 15 : 0; if (near && floor(s.t * 1.2) !== floor((s.t - .017) * 1.2)) bit(s, 'heart', g.x, g.y - 130, (s.rnd() - .5) * 50, -40, 1.5, .8, -20); }
    else { const h = s.show; g.chew = max(0, (g.chew || 0) - .016); q.eyes = h.leave ? 'open' : 'glad'; q.dir = g.dir; if (h.hug > 0) { q.ha = .16 * h.hug + .1 * h.hug * sin(h.T * 5 + .4); q.tilt = -.13 * h.hug + .05 * h.hug * sin(h.T * 2.4); q.reach = h.hug > .3; q.hx = 4 * h.hug; } if (h.share) { q.hx = 5; q.hy = 6 + 2 * sin(s.t * 20 + 1); q.ha = .15; } if (g.chew > 0) { q.mouth = 'chew'; q.cheek = true; } }
    rabbitAt(s, art.girl, g.x, g.y, 1, q);
  }

  function drawBits(s, which) {   // scenery
    const a = max(0, floor((V.l - 380) / BUCKET)), b = min(s.things.back.length - 1, floor((V.r + 380) / BUCKET)), t = s.t;
    for (let i = a; i <= b; i++) for (const q of s.things[which][i]) {
      const p = q.pic || (q.pic = q.tree ? treePic(...q.tree) : q.p === 'front' || q.p === 'back' ? art[q.p][q.zone][q.k] : q.p === 'post' ? art.post[q.k] : art[q.p]), w = p.ax * q.s + 20; if (q.x + w < V.l || q.x - w > V.r || q.y - p.ay * q.s > V.b || q.y + 40 < V.t) continue;
      if (q.sway && !s.plain) { const d = which === 'front' && grounded(s.me) ? q.x - s.me.x : 999, push = abs(d) < 46 && abs(q.y - s.me.y) < 30 ? Math.sign(d) * (46 - abs(d)) * .012 : 0; lean(p, q.x, q.y, q.s, q.f || 1, .05 * sin(t * 1.5 + q.ph) + .035 * sin(t * 2.7 + q.x / 200) + push); } else put(p, q.x, q.y, 0, q.s * (q.f || 1), q.s);
    }
  }
  function drawWater(s, front) {
    for (const w of s.W.waters) { if (w.x1 < V.l - 10 || w.x0 > V.r + 10 || w.y > V.b || w.y + 200 < V.t) continue; const a = (max(w.x0 - 8, V.l - 9) - V.l) * K, e = (min(w.x1 + 8, V.r + 9) - V.l) * K, y = (w.y - V.t) * K, H = (front ? w.h - 12 : w.h + 26) * K; G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = G.now = front ? .42 : .96; G.drawImage(s.pool2, 0, front ? 10 : 0, 4, front ? 54 : 64, a, y + (front ? 12 * K : 0), e - a, H);
      G.globalAlpha = G.now = front ? .5 : .95; G.fillStyle = front ? '#dffaf6' : '#f2fffb'; const n = 46; G.setTransform(K, 0, 0, K, -V.l * K, (w.y - V.t) * K); G.beginPath(); const from = max(w.x0 - 6, V.l - 30), to = min(w.x1 + 6, V.r + 30), off = front ? 11 : 0; for (let x = from; x < to; x += n) { const u = min(n, to - x), d = 3.4 * sin(s.t * 1.8 + x / 60 + off); G.moveTo(x, off + d); G.quadraticCurveTo(x + u / 2, off + d - 7, x + u, off + 3.4 * sin(s.t * 1.8 + (x + n) / 60 + off)); G.quadraticCurveTo(x + u / 2, off + d + 1, x, off + d); } G.fill();
      if (!front) for (let i = 0; i < (w.x1 - w.x0) / 130; i++) { const x = w.x0 + 50 + i * 130 + 20 * sin(s.t * .5 + i * 2), v = sin(s.t * 1.3 + i * 2.1); if (v > 0) { G.globalAlpha = G.now = v * .6; G.fillRect(x, 34 + (i % 3) * 24, 34 + 16 * v, 3.4); } } }
  }
  function drawPlats(s) {
    const t = s.t; for (const m of s.W.mills) if (seen(m.x, m.y, 560)) { for (let i = 0; i < 4; i++) { const a = i * PI / 2 - TAU * t / 22; put(art.sailArm, m.x, m.y, a); } circleAt(m.x, m.y, 20, '#8a5a34'); circleAt(m.x, m.y, 11, '#ffd257'); }
    for (const p of s.W.plats) { const x = leftOf(p, t), y = topOf(p, t); if (x > V.r + 90 || x + p.w < V.l - 90 || y > V.b + 60 || y + 300 + (p.leg || 0) < V.t) continue; const q = platPic(p, s.W); let dy = p.dip, sy = 1, al = 1, dx = 0;
      if (p.away) { dy += p.drop * p.drop * 700 * (p.sinks ? .12 : 1); al = max(0, 1 - p.drop * 1.5); } else if (p.grow !== undefined && p.grow < 1) al = p.grow; if (p.kind === 'crumb' && p.load > .5 && !p.away) dx = 2.5 * sin(t * 50);
      if (p.kind === 'bounce' && p.boing) { const u = 1 - p.boing; sy = 1 - .34 * sin(u * 16) * p.boing; const h = p.skin === 'puff' ? 90 : 82; put(q, x, y + h * (1 - sy), 0, 1, sy, al); continue; }
      if (p.kind === 'fling') { const u = p.boing ? (1 - p.boing) / (BEND * 1.6) : 0, bend = u > 0 && u < 1 ? .16 * sin(min(1, u * 1.25) * PI / 2) : u >= 1 ? -.2 * p.boing * cos((1 - p.boing) * 30) : .02 * sin(t * 2); put(q, x, y + 0, bend * p.dir, 1, 1, al); continue; }
      if (p.kind === 'lily' || p.kind === 'log') dy += 3 * sin(t * 1.7 + p.id);
      if (p.kind === 'mole') { const up = p.y - y; if (up > 4) { G.globalAlpha = G.now = 1; G.setTransform(K, 0, 0, K, (x - V.l) * K, (y - V.t) * K); G.fillStyle = '#a5714c'; G.beginPath(); G.moveTo(14, 12); G.lineTo(p.w - 14, 12); G.lineTo(p.w - 4, up + 24); G.lineTo(4, up + 24); G.fill(); G.fillStyle = '#c08a5e'; G.fillRect(20, 14, 16, up + 6); G.fillStyle = 'rgba(90,55,38,.35)'; for (let i = 0; i < up / 34; i++) G.fillRect(44 + (i % 3) * 32, 34 + i * 34, 22, 6); if (up > 60) put(art.moleHead, x + p.w / 2, y + 62, .05 * sin(t * 5)); } }
      put(q, x + dx, y + dy, 0, 1, 1, al); }
  }
  const circleAt = (x, y, r, c) => { G.setTransform(K, 0, 0, K, (x - V.l) * K, (y - V.t) * K); G.globalAlpha = G.now = 1; G.fillStyle = c; G.beginPath(); G.arc(0, 0, r, 0, TAU); G.fill(); };

  function drawLife(s) {
    const t = s.t, W = s.W, m = s.me;
    for (const q of W.boxes) if (seen(q.x + q.w / 2, q.y, 330)) put(q.pic || (q.pic = pic(q.w + 40, q.h + (q.skin === 'hedge' ? 220 : 60), g => BOXES[q.skin](g, q.w, q.h), 20, 50)), q.x, q.y);
    for (const q of W.turnips) { const x = (q.x0 + q.x1) / 2, y = q.y + q.h; if (!q.out) { if (!seen(x, y, 260)) continue; const u = m.mode === 'tug' && m.turnip === q ? m.mt % .48 / .48 : 0; put(art.turnip, x, y - 8 - sin(u * PI) * 12 * (1 + (m.tugs || 0) * .4), u ? .12 * sin(u * TAU) : .012 * sin(t * 2), .95 + .02 * sin(t * 2), .78 + .05 * sin(u * PI)); G.setTransform(K, 0, 0, K, (x - V.l) * K, (y - V.t) * K); G.fillStyle = '#9f6845'; G.beginPath(); G.ellipse(0, 3, 42, 11, 0, 0, TAU); G.fill(); } else if (q.flew < 1.7) { const u = q.flew; put(art.turnip, x + q.dir * u * 330, y - 30 - 360 * u + 520 * u * u, u * 7 * q.dir, .8, .8, min(1, (1.7 - u) * 3)); } }
    for (const q of W.rooms) if (seen(q.x + q.w / 2, q.y + q.h / 2, 600)) { for (const k of [.3, .7]) { const x = q.x + q.w * k, y = q.y + 60; glow(art.glow.lamp, x, y + 30, 3.6, .6 + .05 * sin(t * 3 + k * 9)); put(art.lamp, x, y, .05 * sin(t * 1.3 + k * 5)); } put(art.shroom, q.x + 62 + q.w * .3, q.y + q.h + 2); put(art.shroom, q.x + q.w * .8 - 40, q.y + q.h + 2, 0, -.8, .8); }
    for (const u of W.brollies) if (seen(u.x, u.y, 260)) { const al = u.taken > 0 ? lim(.9 - u.taken, 0, 1) : 1; put(art.brolly, u.x, u.y + 18, .05 * sin(t * 1.6), 1, 1, al); glow(art.glow.pink, u.x, u.y, 1.1, al * (.4 + .2 * sin(t * 3))); }
    for (const h of W.holes) if (seen(h.x, h.y, 160)) { put(art.burrow[h.pair % 5], h.x, h.y + 3); if (s.ring > 0 || abs(h.x - m.x) < 300) put(art.spark, h.x + 30 * sin(t * 2), h.y - 88 + 6 * sin(t * 5), t, .5, .5, .5 + .5 * sin(t * 4)); }
    for (const c of W.carrots) { if (c.gone || !seen(c.x, c.y, 130)) continue; if (c.size > 1) { if (c.gold) glow(art.glow.warm, c.x, c.y - 50, 1.5, .55 + .2 * sin(t * 3)); const chomp = m.food === c && m.mode === 'munch' ? .05 * sin(t * 40) : 0; put(art.big[c.gold ? 1 : 0][min(2, c.bites || 0)], c.x, c.y + 4, .03 * sin(t * 1.8 + c.x) + chomp); } else { glow(art.glow.warm, c.x, c.y, .75, .5); put(art.carrot, c.x, c.y + 5 * sin(t * 2.4 + c.x), .22 + .07 * sin(t * 2 + c.x), .86); } }
    for (const q of W.bits) { if (!seen(q.x, q.y, 400)) continue;
      if (q.kind === 'snail') { const u = t / 26 + q.x, f = cos(u * TAU) > 0 ? 1 : -1; put(art.snail, q.x + 90 * sin(u * TAU), q.y - 22, 0, f * (1 + .04 * sin(t * 3)), 1); }
      if (q.kind === 'ducks') { const span = q.w / 2 - 70, u = sin(t / 9), f = cos(t / 9) > 0 ? 1 : -1, x = q.x + span * u; if (q.w > 260) put(art.duck, x, q.y - 6 + 2 * sin(t * 2), 0, f, 1); for (let i = 0; i < 3; i++) put(art.duckling, lim(x - f * (q.w > 260 ? 62 : 0) - f * i * 38, q.x - q.w / 2 + 30, q.x + q.w / 2 - 30), q.y - 4 + 2.5 * sin(t * 3 + i), 0, f, 1); } }
    for (const h of W.hogs) { const x = hogX(h, t); if (!seen(x, h.y, 120)) continue; const v = cos(TAU * t / h.T), roll = abs(v) > .55, f = v > 0 ? 1 : -1; if (h.shy > 0 || roll) put(art.hogBall, x, h.y - 32 - (roll && !(h.shy > 0) ? 5 * abs(sin(x / 30)) : 0), h.shy > 0 ? .1 * sin(t * 30) : x / 34, 1.05); else put(art.hog, x, h.y - 30, .03 * sin(t * 12), f * 1.05, 1.05); }
    for (const h of W.bees) if (seen(h.x, h.y, 420)) { const u = beesOut(h, t), nx = h.x + 82, ny = h.y - 190; put(art.hive, nx, ny, .04 * sin(t * (u > .3 ? 20 : 2))); for (let i = 0; i < 9; i++) { const k = lim(u * 1.5 - i * .05, 0, 1); if (k <= 0) continue; const a = t * (2.2 + i % 3 * .5) + i * .9, x = lerp(nx, h.x + cos(a) * 50, k), y = lerp(ny + 20, h.y + 5 + sin(a * 1.3) * 58, k); put(art.bee, x, y, .2 * sin(t * 9 + i), (cos(a * 1 + 1.5) > 0 ? 1 : -1) * .8, .8 + .05 * sin(t * 50)); } }
    for (const f of W.foxes) if (seen(f.x, f.y, 260)) { const a = f.state; if (a === 'nap') { put(art.foxNap[f.peep ? 1 : 0], f.x, f.y + 3, 0, f.face * 1.15, 1.15 * (1 + .022 * sin(t * 2))); if (!f.peep) for (let i = 0; i < 2; i++) { const u = (t / 2.4 + i / 2) % 1; put(art.zed, f.x + f.face * (40 + u * 30), f.y - 70 - u * 60, .2 * sin(u * 5), .5 + u * .6, undefined, sin(u * PI)); } } else { const run = a === 'chase' || a === 'home'; put(art.foxRun[run ? floor(t * (a === 'chase' ? 9 : 6)) % 2 : 0], f.x, f.y + 2 - (run ? 9 * abs(sin(t * (a === 'chase' ? 14 : 9))) : 0), a === 'wake' ? -.1 * sin(f.ft * 3) : 0, f.face * 1.1, 1.1 * (a === 'tired' ? 1 + .04 * sin(t * 12) : 1)); } }
    // butterflies, a bird and a ladybird wherever he goes
    if (!s.plain && !W.rooms.some(q => m.x > q.x - 400 && m.x < q.x + q.w + 400 && m.y > q.y)) for (let i = 0; i < 4; i++) { const X = ((i * 433 + t * (16 + i * 5)) % (V.w + 200)), x = V.l - 100 + X + 40 * sin(t * .8 + i * 2), y = m.y - 190 - i * 52 + 44 * sin(t * 1.1 + i * 1.7); put(art.fly[i][floor(t * 9 + i) % 2], x, y, .3 * sin(t + i), .8); }
  }
  function drawPreview(s) {
    const m = s.me; if (m.mode !== 'press' || !s.press || !s.preview.end) return; const j = s.preview, a = j.pts, n = a.length / 2, ok = j.end.what === 'land', dot = ok ? art.dot : art.dotEnd; let far = 0, next = 46, x = a[0], y = a[1], i = 1; const flow = (s.t * 60) % 30;
    for (; i < n; i++) { const X = a[i * 2], Y = a[i * 2 + 1], d = hypot(X - x, Y - y); far += d; x = X; y = Y; if (far >= next + flow) { next += 30; put(dot, X, Y - 34 + 34 * min(1, max(0, (i - n + 24) / 24)), 0, .86 - .22 * i / n); } }
    const e = j.end, k = 1 + .07 * sin(s.t * 9); put(ok ? art.print : art.wet, e.x + (ok ? 0 : 0), e.y - (ok ? 24 : 12), 0, k * .95, k * .95);
  }

  function draw(s) {
    V = view(s); G = s.g; K = V.k * s.quality; G.now = -1; const t = s.t, W = s.cv.width, H = s.cv.height, flat = () => { G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = G.now = 1; };
    if (!s.pool2) { s.pool2 = canvas(4, 64); const g = s.pool2.getContext('2d'); g.fillStyle = down(g, 0, 64, '#9be6e6', '#5dbfd6', '#3c8fbd', '#37789f'); g.fillRect(0, 0, 4, 64); }
    // the sky and the far hills are soft, so they're put together at half size and laid down in one go
    const B = s.behind || (s.behind = canvas(2, 2)), sharp = K, bw = ceil(W / 2), bh = ceil(H / 2); if (B.width !== bw || B.height !== bh) { B.width = bw; B.height = bh; s.behindG = B.getContext('2d', { alpha: false }); } G = s.behindG; G.now = -1; K /= 2;
    flat(); { const sx = s.cam.x / s.W.w * 126, sw = max(1, V.w / s.W.w * 90); G.drawImage(s.sky, lim(sx - sw / 2, 0, 127 - sw) + .5, .5, sw, 47, 0, 0, bw, bh); }
    const day = s.cam.x / s.W.w; put(art.sun, V.l + V.w * (.8 - .1 * day), V.t + V.h * (.12 + .3 * day * day), 0, 1.15);
    for (let i = 0; i < 5; i++) { const w = V.w + 700, X = ((i * 397 + t * (5 + i * 2) - s.cam.x * (.04 + i * .012)) % w + w) % w; put(art.cloud[i % 3], V.l - 350 + X, V.t + 70 + (i * 83) % 250 + (s.W.h * .5 - s.cam.y) * .02, 0, .75 + (i % 3) * .28, undefined, .85); }
    drawFar(s, 0, bh); const hills = drawFar(s, 1, bh); G = s.g; G.now = -1; K = sharp; flat(); G.drawImage(B, 0, 0, bw * 2, bh * 2); far(s, ...hills);
    drawBits(s, 'back'); drawWater(s);
    flat(); const size = ceil(PATCH * K) + 1; let painted = 0; for (const [x, y] of patchesIn(s, 0)) { const c = patchAt(s, x, y); if (c) G.drawImage(c, floor((x * PATCH - V.l) * K), floor((y * PATCH - V.t) * K), size, size); }
    for (const q of s.W.nooks) if (seen(q.x, q.y, 130)) put(art.nook[q.k], q.x, q.y);
    drawPlats(s); drawLife(s);
    for (const w of s.W.winds) if (seen((w.x0 + w.x1) / 2, w.y1 - 300, 800)) for (let i = 0; i < 22; i++) { const u = (t * (.16 + i % 4 * .03) + i * .137) % 1, x = w.x0 + (i * 97 % (w.x1 - w.x0)) + 46 * sin(t + i), y = w.y1 - u * (w.y1 - w.y0); put(art.seed, x, y, .35 * sin(t * 1.4 + i), .95, undefined, sin(u * PI)); }
    if (s.state === 'play' || !s.show.leave) girlNow(s); else { girlNow(s); }
    const m = s.me; if (s.state !== 'play') showing(s);
    if (s.ring > 0 && grounded(m) && m.mode !== 'press' && s.state === 'play') { const u = t * .9 % 1; put(art.ring, m.x, m.y - 46, 0, .62 + .3 * u, undefined, (1 - u) * min(1, s.ring)); }
    if (m.brolly && m.mode === 'air') put(art.brolly, m.x + m.dir * 12, m.y - 128, .1 * sin(t * 3), 1.05);
    bunnyNow(s); if (s.state !== 'play' && s.show.share && (s.show.bites || 0) < 3) put(art.big[0][s.show.bites || 0], s.show.mid, s.girl.y + 4, 0, .95);
    if (m.mode === 'carried') put(art.bubble, m.x, m.y - 56, 0, .88 * (1 + .03 * sin(t * 12)), .88 * (1 - .03 * sin(t * 12)));
    drawWater(s, true); drawBits(s, 'front'); drawPreview(s);
    if (s.ring > 0 && grounded(m) && m.mode !== 'press' && s.state === 'play' && s.pressed < 3) { const u = t % 1.6, d = u < 1.1 ? 1 : 0; put(art.hand, m.x + 4, m.y - 34 - (d ? 0 : 16), 0, d ? .92 : 1, undefined, min(1, s.ring)); }
    for (const b of s.bits) { if (b.t < 0 || !seen(b.x, b.y, 40)) continue; const u = b.t / b.life, al = u < .15 ? u / .15 : 1 - (u - .15) / .85, trail = b.kind === 'trail'; put(trail ? art.heart : art[b.kind] || art.spark, b.x, b.y, b.kind === 'heart' || trail ? .2 * sin(b.t * 4 + b.a) : b.kind === 'dust' ? 0 : b.a, b.size * (b.kind === 'dust' ? .6 + u : 1), undefined, trail ? min(1, al * 2) : al); }
    if (s.state !== 'play') { const q = s.show; if (q.dusk > 0) { flat(); G.globalCompositeOperation = 'multiply'; G.fillStyle = css(blend([255, 255, 255], [150, 128, 205], q.dusk)); G.fillRect(0, 0, W, H); G.globalCompositeOperation = 'source-over'; const d = s.W.goal.x; put(art.glow.lamp, d + 170, s.W.goal.y - 50, 0, 2.1, undefined, q.dusk); put(art.glow.lamp, d + 276, s.W.goal.y - 84, 0, 1.3, undefined, q.dusk); for (let i = 0; i < 16; i++) put(art.spark, V.l + (i * 173 % 1000) / 1000 * V.w, V.t + 20 + i * 97 % 250, i, .22 + .12 * sin(t * 2 + i), undefined, q.dusk * .9); } }
  }
  // the carrot they share, and the ones that were eaten, lined up in front of them
  function showing(s) {
    const q = s.show, g = s.girl; if (q.count > 0) { const n = s.row.length, d = min(62, V.w * .86 / n), k = min(1, d / 50); for (let i = 0; i < q.count; i++) { const c = s.row[i], x = q.mid - (n - 1) * d / 2 + i * d, late = i === q.count - 1 ? s.t && ease((q.T - q.popAt) / .25) : 1, y = g.y - 232 - 26 * sin(late * PI) + 3 * sin(s.t * 3 + i * .5); put(c.size > 1 ? (c.gold ? art.gold : art.carrot) : art.carrot, x, y, .16, k * (.5 + .5 * late) * (c.size > 1 ? 1.3 : 1)); } }
  }
  // along the bottom: every carrot so far, lined up, with an empty place for each one still to find
  function drawLine(s) {
    const c = s.line, all = s.W.carrots, n = all.length, d = min(36, s.w * .8 / n), q = 2; c.width = (n * d + 16) * q; c.height = 48 * q; c.style.width = n * d + 16 + 'px'; c.style.height = '48px'; const g = c.getContext('2d'); g.scale(q, q); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(0, 1, n * d + 16, 46, 23); g.fill();
    for (let i = 0; i < n; i++) { const x = 8 + (i + .5) * d, got = s.row[i], k = min(.52, d / 62); g.save(); g.translate(x, 26); g.rotate(.18); g.scale(k, k); if (got) g.drawImage((got.gold ? art.gold : art.carrot).c, -30, -48, 60, 84); else { g.beginPath(); g.moveTo(-11, -13); g.bezierCurveTo(-9, -21, 9, -21, 11, -13); g.bezierCurveTo(12, 4, 5, 20, 0, 25); g.bezierCurveTo(-5, 20, -12, 4, -11, -13); g.moveTo(-3, -19); g.lineTo(-7, -34); g.moveTo(0, -19); g.lineTo(0, -37); g.moveTo(3, -19); g.lineTo(7, -34); g.strokeStyle = 'rgba(150,104,70,.55)'; g.lineWidth = 3; g.stroke(); } g.restore(); }
  }

  const worlds = level => LAYOUTS[lim(round(+level || 1), 1, 3)].map(l => l[0]);
  window.BunnyHop = { start, stop, pause, resume, LINES, worlds, _st: () => st,
    _rules: { makeWorld, check, jump, explore, finish, walk, floorAt, jumpFor, leftOf, topOf, pullTurnip, LAYOUTS, DT, CELL }, _press: pressOf,
    // for tests: what to do next. { go: [x, y] on the screen } or { press: [x, y], dir, good: is the path that's showing a good one? }
    _next: () => {
      const s = st; if (!s || s.state !== 'play') return null; const m = s.me, v = s.view, at = (x, y) => [lim((x - v.l) * v.k, 12, s.w - 12), lim((y - v.t) * v.k, 12, s.hgt - 70)];
      if (!s.ways) s.ways = finish(explore(s.W)); if (!grounded(m) || m.hop % 1 > .04) return { wait: m.mode }; const G = s.ways.graph, n = nodeAt(s); if (!n || !n.next) return n && !n.far ? { go: at(m.x + 200, m.y - 30) } : { wait: 'nowhere' };
      const farOf = (e, t) => { if (e.what !== 'land') return 1e9; const k = mover(e.p) ? keyOf((e.x - leftOf(e.p, t)) / e.p.w, 0, e.p) : null; for (const d of [0, 20, -20]) { const q = G.get(k || keyOf(e.x + d, e.y, e.p)); if (q) return q.far; } return 1e9; };
      if (m.mode === 'press' && s.preview.end) return { press: at(m.x, m.y - 46), good: farOf(s.preview.end, s.preview.t0 + s.preview.pts.length / 2 * DT) < n.far - 1.5, held: s.press.held, facing: m.dir };
      const e = n.next; if (e.hole || e.pull) { const q = e.pull && s.W.turnips.find(q => !q.out && abs(q.x0 - m.x) < 260); return { go: at(q ? (q.x0 + q.x1) / 2 : s.W.holes.find(h => abs(h.x - n.x) < 30).x, m.y - 50) }; }
      let a = n, steps = 0; while (a.next && a.next.walk && steps < 40) { a = G.get(a.next.to); steps++; }
      if (!steps || (steps < 6 && a.next && a.next.jump)) { const out = {}; let best = null; for (const dir of [m.dir, -m.dir]) for (let c = 0, run = 0; c <= 1.001; c += .05) { let ok = false; for (const t of mover(m.p) || s.W.plats.some(p => p.swept && abs(p.x0 - m.x) < 900) ? [0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20] : [0]) { jump(s.W, m.x, m.y, { dir, c }, s.t + t, out); if (farOf(out.end, out.t0 + out.pts.length / 2 * DT) < n.far - 1.5) { ok = true; break; } } run = ok ? run + 1 : 0; if (ok && (!best || run > best.run)) best = { run, dir, c }; } if (best && (best.run > 1 || !steps)) return { press: at(m.x, m.y - 46), dir: best.dir, c: best.c, facing: m.dir, held: 0 }; }
      if (a.next && a.next.hole) return { go: at(s.W.holes.find(h => abs(h.x - a.x) < 30).x, m.y - 50) }; const d = a.x - m.x; return { go: at(abs(d) < 110 ? m.x + Math.sign(d || 1) * 112 : a.x, m.y - 170), back: abs(d) < 60 };
    },
    _touch: (kind, x, y, id = 1, type = 'pointer' + kind) => ({ down: onDown, move: onMove, up: onUp })[kind]({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} }),
    _stepOnly: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); }, _step: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); if (st === s) { while (s.jobs.length) s.jobs.shift()(); draw(s); } }, _draw: () => st && draw(st) };
})();
