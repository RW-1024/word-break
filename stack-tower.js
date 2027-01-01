/* Sleepyhead Tower: an owl brings sleepy animals in their blankets, one at a time, and they're stacked on an old tree stump in a pond, up and up, until
   the tower reaches a little star that has gone out. A frog climbs up and lights it. Then there's a choice: done, or keep going, higher and higher.
   Touch anywhere and the animal follows the finger; let go and it comes down gently to where its shadow is. From level 2 a tap on it turns it a quarter.
   - makeSpace ... stepSpace: the physics, a small solver of its own. makeTower ... stepTower: the rules (what comes next, letting go, falling in, how
     high, holding still at the top). Neither draws anything, so tools/stack-towers.py can play thousands of towers with them.
   - Nobody loses. What falls goes splash, pops up laughing and is the next to come back. Only some height is lost.
   - Steps are always the same size, and all the chance in it comes from the seed: the same moves make the same tower.
   - Kindness: level 1 has more grip, weight low down and a pull towards straight; a piece shuffles sideways a little if that lets it go in;
     after a few falls the next ones are flat; stuck for HELP seconds, a pale one shows a good place.
   - After the star: a cloud whale, birds, a balloon, the moon, planets. The best height is kept on the tablet (stackBest) and is a flag in the sky.
   The animals are pictures made once; the sky and hills are one picture that's only painted again when the view moves; the physics takes at most
   MOST_STEPS steps for one picture, so a slow tablet slows the tower down instead of falling behind. Time is the game's own: nothing uses setTimeout.
   SleepyTower.start({ root, say(text), sounds, level, hint, seed, onDone({ tries, high, goal, best, pieces, falls }) })   .pause()   .resume()   .stop()
   For tests: ._st()  ._next() what to do next, as places on the screen  ._stepOnly(ms)  ._touch(kind, x, y, id)  ._rules */
(() => {
  'use strict';
  const LINES = { stack: 'Stack!', up: 'Up!', higher: 'Higher!', wobble: 'Wobble!', splash: 'Splash!', uhoh: 'Uh oh!', turn: 'Turn!', windy: 'Windy!', hold: 'Hold still!', win: 'You did it!', best: 'Highest ever!', whale: 'A whale!', birds: 'Birds!', balloon: 'Balloon!', moon: 'The moon!', planet: 'A planet!', night: 'Night night!' };
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, round, sqrt } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  let st = null, art = null;

  /* ================= the physics: a small solver for stacks =================
     A body is one or more convex shapes that don't move against each other. y goes up, and the top of the base is 0.
     Each step finds what touches, then takes SUBS smaller steps: push apart (a little softly), move, and push again without the softness, so nothing
     gains speed from being pushed. Last step's pushes are the first guess for this one, and touches are worked through from the top down, so the weight of
     a whole tower gets to the bottom in one go. Groups of pieces that have been still for REST seconds (or have stayed put for a bit longer) go to sleep and cost nothing until touched. */
  const BLOCK = 80, GRAVITY = 1500, STEP = 1 / 60, SUBS = 12, NEAR = 4, SLOP = .25, REST = .45, MOST = 120;
  function makeSpace(o = {}) {
    return { bodies: [], free: Array.from({ length: MOST }, (_, i) => MOST - 1 - i), touches: [], spare: [], found: new Map(), grip: o.grip || .75, upright: o.upright || 0, wind: 0, t: 0, groups: 0, awake: 0, restless: false };
  }
  /* parts: [[x, y, x, y ...] going round anticlockwise], with 0, 0 anywhere. low: how far down the middle of the weight is pulled, 0 to 1 */
  function makeBody(parts, { fixed = false, low = 0, heavy = 1 } = {}) {
    let area = 0, cx = 0, cy = 0, round = 0, bottom = 1e9;
    for (const p of parts) for (let i = 0, n = p.length; i < n; i += 2) { const x0 = p[i], y0 = p[i + 1], x1 = p[(i + 2) % n], y1 = p[(i + 3) % n], c = x0 * y1 - x1 * y0; area += c / 2; cx += (x0 + x1) * c / 6; cy += (y0 + y1) * c / 6; round += c * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12; bottom = min(bottom, y0); }
    cx /= area; cy /= area; round -= area * (cx * cx + cy * cy); cy -= (cy - bottom) * low;
    const m = area / (BLOCK * BLOCK) * heavy, I = round / (BLOCK * BLOCK) * heavy;
    return { slot: -1, fixed, cx, cy, m, w: fixed ? 0 : 1 / m, wi: fixed ? 0 : 1 / I, x: 0, y: 0, a: 0, c: 1, s: 0, vx: 0, vy: 0, va: 0, dx: 0, dy: 0, da: 0, dc: 1, ds: 0, still: 0, stayed: 0, sx: 0, sy: 0, sa: 0, asleep: false, group: 0, root: null, touching: 0, straight: 0, l: 0, r: 0, t: 0, b: 0,
      parts: parts.map(p => { const n = p.length / 2, own = new Float64Array(n * 2), edge = new Float64Array(n * 2); for (let i = 0; i < n; i++) { own[i * 2] = p[i * 2] - cx; own[i * 2 + 1] = p[i * 2 + 1] - cy; const ex = p[(i * 2 + 2) % (n * 2)] - p[i * 2], ey = p[(i * 2 + 3) % (n * 2)] - p[i * 2 + 1], d = hypot(ex, ey); edge[i * 2] = ey / d; edge[i * 2 + 1] = -ex / d; } return { n, own, edge, v: new Float64Array(n * 2), e: new Float64Array(n * 2), l: 0, r: 0, t: 0, b: 0 }; }) };
  }
  // where its corners are now
  function spread(b) {
    b.c = cos(b.a); b.s = sin(b.a); b.l = b.b = 1e9; b.r = b.t = -1e9; const { c, s, x, y } = b;
    for (const p of b.parts) { p.l = p.b = 1e9; p.r = p.t = -1e9; for (let i = 0; i < p.n * 2; i += 2) { const u = p.own[i], v = p.own[i + 1], X = x + u * c - v * s, Y = y + u * s + v * c; p.v[i] = X; p.v[i + 1] = Y; if (X < p.l) p.l = X; if (X > p.r) p.r = X; if (Y < p.b) p.b = Y; if (Y > p.t) p.t = Y; p.e[i] = p.edge[i] * c - p.edge[i + 1] * s; p.e[i + 1] = p.edge[i] * s + p.edge[i + 1] * c; }
      if (p.l < b.l) b.l = p.l; if (p.r > b.r) b.r = p.r; if (p.b < b.b) b.b = p.b; if (p.t > b.t) b.t = p.t; }
    return b;
  }
  // puts a body's 0, 0 at x, y, turned by a
  function poseBody(b, x, y, a = 0) { b.a = a; const c = cos(a), s = sin(a); b.x = x + b.cx * c - b.cy * s; b.y = y + b.cx * s + b.cy * c; return spread(b); }
  function addBody(S, b) { if (!S.free.length) return null; b.slot = S.free.pop(); b.still = 0; b.asleep = false; S.bodies.push(b); return spread(b); }
  function removeBody(S, b) {
    wakeGroup(S, b); S.bodies.splice(S.bodies.indexOf(b), 1); let n = 0;
    for (const t of S.touches) if (t.A === b || t.B === b) { if (!t.A.fixed) wakeGroup(S, t.A); if (!t.B.fixed) wakeGroup(S, t.B); S.found.delete(t.key); S.spare.push(t); } else S.touches[n++] = t;
    S.touches.length = n; S.free.push(b.slot);
  }
  function wakeGroup(S, b) { if (!b.asleep) { b.still = b.stayed = 0; return; } for (const q of S.bodies) if (q.asleep && q.group === b.group) { q.asleep = false; q.still = q.stayed = 0; } }

  // the edge of P that Q is furthest outside of. Answers in EDGE and APART
  let EDGE = 0, APART = 0;
  function furthest(P, Q) {
    EDGE = 0; APART = -1e9; const v = P.v, e = P.e, w = Q.v, m = Q.n * 2;
    for (let i = 0; i < P.n * 2; i += 2) { const nx = e[i], ny = e[i + 1], d0 = nx * v[i] + ny * v[i + 1]; let low = 1e9; for (let j = 0; j < m; j += 2) { const d = nx * w[j] + ny * w[j + 1] - d0; if (d < low) low = d; } if (low > APART) { APART = low; EDGE = i; } }
  }
  const newPoint = () => ({ id: -1, ax: 0, ay: 0, bx: 0, by: 0, gap: 0, mn: 0, mt: 0, jn: 0, jt: 0 });
  // where two shapes touch, or nearly: up to two points, in t. Keeps the pushes of points that are the same as last step's
  function meet(t) {
    const P = t.P, Q = t.Q; furthest(P, Q); const d0 = APART, e0 = EDGE; if (d0 > t.reach) { t.n = 0; return; } furthest(Q, P); const d1 = APART, e1 = EDGE; if (d1 > t.reach) { t.n = 0; return; }
    const flip = d1 > d0 + .2, R = flip ? Q : P, I = flip ? P : Q, e = flip ? e1 : e0, nx = R.e[e], ny = R.e[e + 1], x1 = R.v[e], y1 = R.v[e + 1], k = (e + 2) % (R.n * 2), x2 = R.v[k], y2 = R.v[k + 1];
    let f = 0, least = 1e9; for (let i = 0; i < I.n * 2; i += 2) { const d = nx * I.e[i] + ny * I.e[i + 1]; if (d < least - 1e-9) { least = d; f = i; } }
    const g = (f + 2) % (I.n * 2); let ax = I.v[f], ay = I.v[f + 1], bx = I.v[g], by = I.v[g + 1]; const tx = -ny, ty = nx, lo = tx * x1 + ty * y1, hi = tx * x2 + ty * y2;   // along the edge, from its first corner to its second
    let da = tx * ax + ty * ay, db = tx * bx + ty * by; if (da < lo || db > hi || da === db) { if (max(da, db) < lo || min(da, db) > hi) { t.n = 0; return; } }
    const cut = (to) => { const u = (to - da) / (db - da); return u; };
    const ux = bx - ax, uy = by - ay; let u0 = 0, u1 = 1; if (da > hi) u0 = cut(hi); else if (da < lo) u0 = cut(lo); if (db < lo) u1 = cut(lo); else if (db > hi) u1 = cut(hi);
    const X0 = ax + ux * u0, Y0 = ay + uy * u0, X1 = ax + ux * u1, Y1 = ay + uy * u1, s0 = nx * (X0 - x1) + ny * (Y0 - y1), s1 = nx * (X1 - x1) + ny * (Y1 - y1), id = (flip ? 4096 : 0) + e * 64 + f * 2;
    const { p0, p1 } = t, i0 = p0.id, i1 = p1.id, n0 = p0.jn, f0 = p0.jt, n1 = p1.jn, f1 = p1.jt, had = t.n, side = flip ? -1 : 1; t.nx = nx * side; t.ny = ny * side; t.n = 0;
    for (let q = 0; q < 2; q++) {
      const s = q ? s1 : s0; if (s > t.reach) continue; const p = t.n ? p1 : p0, x = (q ? X1 : X0) - nx * s / 2, y = (q ? Y1 : Y0) - ny * s / 2, me = id + q;
      p.id = me; p.gap = s; p.ax = x - t.A.x; p.ay = y - t.A.y; p.bx = x - t.B.x; p.by = y - t.B.y;
      if (had > 0 && i0 === me) { p.jn = n0; p.jt = f0; } else if (had > 1 && i1 === me) { p.jn = n1; p.jt = f1; } else if (had > q && ((q ? i1 : i0) & 4096) === (me & 4096)) { p.jn = q ? n1 : n0; p.jt = q ? f1 : f0; } else p.jn = p.jt = 0;
      t.n++;
    }
  }
  const rootOf = b => { while (b.root !== b) { b.root = b.root.root; b = b.root; } return b; };

  function stepSpace(S) {
    S.t += STEP; const all = S.bodies, N = all.length; let awake = 0; for (let i = 0; i < N; i++) { const b = all[i]; if (!b.fixed && !b.asleep) awake++; } S.awake = awake; if (!awake) return;
    // what's near what
    const T = S.touches; for (let i = 0; i < T.length; i++) T[i].seen = false;
    for (let i = 0; i < N; i++) { const A = all[i]; for (let j = i + 1; j < N; j++) {
      const B = all[j]; if ((A.fixed || A.asleep) && (B.fixed || B.asleep)) continue; const near = NEAR + (abs(A.vx - B.vx) + abs(A.vy - B.vy) + (abs(A.va) + abs(B.va)) * 60) * STEP; if (A.l > B.r + near || B.l > A.r + near || A.b > B.t + near || B.b > A.t + near) continue;   // further for quick ones, so nothing gets inside anything
      for (let p = 0; p < A.parts.length; p++) for (let q = 0; q < B.parts.length; q++) { const P = A.parts[p], Q = B.parts[q]; if (P.l > Q.r + near || Q.l > P.r + near || P.b > Q.t + near || Q.b > P.t + near) continue;
        const key = (A.slot * 4 + p) * 512 + B.slot * 4 + q; let t = S.found.get(key); if (!t) { t = S.spare.pop() || { key: 0, A: null, B: null, P: null, Q: null, n: 0, nx: 0, ny: 0, p0: newPoint(), p1: newPoint(), seen: false, high: 0, reach: NEAR }; t.key = key; t.A = A; t.B = B; t.P = P; t.Q = Q; t.n = 0; S.found.set(key, t); T.push(t); }
        t.seen = true; t.reach = near; t.high = max(P.b, Q.b); } } }
    let n = 0; for (let i = 0; i < T.length; i++) { const t = T[i]; if (!t.seen && !(t.A.fixed || t.A.asleep) | !(t.B.fixed || t.B.asleep)) { if (!t.seen) { S.found.delete(t.key); S.spare.push(t); continue; } } T[n++] = t; } T.length = n;
    for (let i = 0; i < n; i++) { const t = T[i], A = t.A, B = t.B; if ((A.fixed || A.asleep) && (B.fixed || B.asleep)) continue; meet(t); if (t.n && (A.asleep || B.asleep) && min(t.p0.gap, t.n > 1 ? t.p1.gap : 9) < .5) { wakeGroup(S, A.asleep ? A : B); } }
    for (let i = 1; i < n; i++) { const t = T[i]; let j = i - 1; while (j >= 0 && T[j].high < t.high - .01) { T[j + 1] = T[j]; j--; } T[j + 1] = t; }   // the highest first
    const h = STEP / SUBS, inv = 1 / h, soft = (hz, z) => { const w = TAU * hz, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2); return [w / a1, a2 * a3, a3]; }, [rate, massy, keep] = SOFT || (SOFT = soft(200, 5));
    for (let i = 0; i < n; i++) { const t = T[i], A = t.A, B = t.B; t.on = t.n > 0 && !((A.fixed || A.asleep) && (B.fixed || B.asleep)); if (!t.on) continue; const wa = A.asleep ? 0 : A.w, wb = B.asleep ? 0 : B.w, ia = A.asleep ? 0 : A.wi, ib = B.asleep ? 0 : B.wi, { nx, ny } = t;
      for (let k = 0; k < t.n; k++) { const p = k ? t.p1 : t.p0, ra = p.ax * ny - p.ay * nx, rb = p.bx * ny - p.by * nx, ta = p.ax * nx + p.ay * ny, tb = p.bx * nx + p.by * ny; p.mn = 1 / (wa + wb + ia * ra * ra + ib * rb * rb); p.mt = 1 / (wa + wb + ia * ta * ta + ib * tb * tb); p.rest = p.gap - ((p.bx - p.ax) * nx + (p.by - p.ay) * ny); } }
    for (let i = 0; i < N; i++) { const b = all[i]; b.dx = b.dy = b.da = b.ds = 0; b.dc = 1; b.move = !b.fixed && !b.asleep; }
    for (let sub = 0; sub < SUBS; sub++) {
      for (let i = 0; i < N; i++) { const b = all[i]; if (!b.move) continue; b.vy -= GRAVITY * h; b.vx += S.wind * h; const k = 1 - .15 * h; b.vx *= k; b.vy *= k; b.va *= 1 - 1.2 * h; if (S.upright && b.touching) { const off = b.a - b.straight; if (off < .5 && off > -.5) b.va -= (off * S.upright + b.va * S.upright * .1) * h; } }
      for (let i = 0; i < n; i++) { const t = T[i]; if (!t.on) continue; const A = t.A, B = t.B, { nx, ny } = t; for (let k = 0; k < t.n; k++) { const p = k ? t.p1 : t.p0, X = nx * p.jn - ny * p.jt, Y = ny * p.jn + nx * p.jt; push(A, B, p, X, Y); } }
      solve(S, T, n, inv, rate, massy, keep, true);
      for (let i = 0; i < N; i++) { const b = all[i]; if (!b.move) continue; b.dx += b.vx * h; b.dy += b.vy * h; b.da += b.va * h; b.dc = cos(b.da); b.ds = sin(b.da); }
      solve(S, T, n, inv, rate, massy, keep, false);
    }
    // where they've got to, and who's still
    for (let i = 0; i < N; i++) { const b = all[i]; b.touching = 0; b.root = b; if (!b.move) continue; b.x += b.dx; b.y += b.dy; b.a += b.da; spread(b); b.still = abs(b.vx) < 3 && abs(b.vy) < 3 && abs(b.va) < .025 ? b.still + STEP : 0;
      if (abs(b.x - b.sx) + abs(b.y - b.sy) + abs(b.a - b.sa) * 60 < .8) b.stayed += STEP; else { b.stayed = 0; b.sx = b.x; b.sy = b.y; b.sa = b.a; } }   // or shivering on the spot
    for (let i = 0; i < n; i++) { const t = T[i]; if (!t.n || min(t.p0.gap, t.n > 1 ? t.p1.gap : 9) > 1) continue; t.A.touching = t.B.touching = 1; if (t.A.fixed || t.B.fixed) continue; const a = rootOf(t.A), b = rootOf(t.B); if (a !== b) a.root = b; }
    for (let i = 0; i < N; i++) all[i].least = 1e9;
    for (let i = 0; i < N; i++) { const b = all[i]; if (!b.move) continue; const r = rootOf(b); r.least = min(r.least, b.touching ? max(b.still, b.stayed - .9) : 0); if (!r.group || r.root !== r) r.group = 0; }
    for (let i = 0; i < N; i++) { const b = all[i]; if (!b.move) continue; const r = rootOf(b); if (r.least < REST || S.restless) continue; if (!r.newGroup) r.newGroup = ++S.groups; b.group = r.newGroup; b.asleep = true; b.vx = b.vy = b.va = 0; }
    for (let i = 0; i < N; i++) all[i].newGroup = 0;
  }
  let SOFT = null;
  function push(A, B, p, X, Y) { if (A.move) { A.vx -= X * A.w; A.vy -= Y * A.w; A.va -= (p.ax * Y - p.ay * X) * A.wi; } if (B.move) { B.vx += X * B.w; B.vy += Y * B.w; B.va += (p.bx * Y - p.by * X) * B.wi; } }
  function solve(S, T, n, inv, rate, massy, keep, first) {
    for (let i = 0; i < n; i++) {
      const t = T[i]; if (!t.on) continue; const A = t.A, B = t.B, { nx, ny } = t;
      for (let k = 0; k < t.n; k++) {
        const p = k ? t.p1 : t.p0, ax = A.dc * p.ax - A.ds * p.ay, ay = A.ds * p.ax + A.dc * p.ay, bx = B.dc * p.bx - B.ds * p.by, by = B.ds * p.bx + B.dc * p.by, gap = (B.dx - A.dx + bx - ax) * nx + (B.dy - A.dy + by - ay) * ny + p.rest;
        let bias = 0, m = 1, q = 0; if (gap > 0) bias = gap * inv; else if (first) { bias = max(rate * min(0, gap + SLOP), -240); m = massy; q = keep; }
        const vn = (B.vx - B.va * p.by - A.vx + A.va * p.ay) * nx + (B.vy + B.va * p.bx - A.vy - A.va * p.ax) * ny; let j = -p.mn * m * (vn + bias) - q * p.jn; const was = p.jn; p.jn = max(0, was + j); j = p.jn - was; push(A, B, p, nx * j, ny * j);
      }
      for (let k = 0; k < t.n; k++) { const p = k ? t.p1 : t.p0, vt = -(B.vx - B.va * p.by - A.vx + A.va * p.ay) * ny + (B.vy + B.va * p.bx - A.vy - A.va * p.ax) * nx, most = S.grip * p.jn, was = p.jt; p.jt = max(-most, min(most, was - p.mt * vt)); const j = p.jt - was; push(A, B, p, -ny * j, nx * j); }
    }
  }

  /* ================= the rules ================= */
  /* What there is to stack, in BLOCKs. y goes up from the bottom left corner. parts: convex shapes for the physics   edge: the whole outline, for the
     picture   flat: level on top and wide   face: the middle of the face, and how big */
  const box = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
  const KINDS = {
    cat: { w: 2, h: 1, flat: 1, face: [.62, .52, 1], parts: [box(0, 0, 2, 1)] },
    dog: { w: 3, h: 1, flat: 1, face: [2.42, .52, 1], parts: [box(0, 0, 3, 1)] },
    pig: { w: 1.5, h: 1, flat: 1, face: [.75, .52, 1.02], parts: [box(0, 0, 1.5, 1)] },
    bear: { w: 2.5, h: 1.5, flat: 1, face: [.9, .86, 1.35], parts: [box(0, 0, 2.5, 1.5)] },
    panda: { w: 1.5, h: 1.5, face: [.75, .84, 1.2], parts: [box(0, 0, 1.5, 1.5)] },
    penguin: { w: 1, h: 2, face: [.5, 1.42, .95], parts: [box(0, 0, 1, 2)] },
    turtle: { w: 2.5, h: 1, face: [2.1, .42, .78], parts: [[0, 0, 2.5, 0, 2.5, .4, 2.05, .85, 1.7, 1, .8, 1, .45, .85, 0, .4]] },
    giraffe: { w: 2.5, h: 2, face: [2.06, 1.5, .86], parts: [box(0, 0, 2.5, 1), box(1.65, 1, .85, 1)], edge: [0, 0, 2.5, 0, 2.5, 2, 1.65, 2, 1.65, 1, 0, 1] },
    otter: { w: 3, h: 1.5, face: [2.4, 1.13, .8], parts: [box(0, 0, 2, .75), box(1, .75, 2, .75)], edge: [0, 0, 2, 0, 2, .75, 3, .75, 3, 1.5, 1, 1.5, 1, .75, 0, .75] },
    cow: { w: 3, h: 1.5, face: [.72, .96, .95], parts: [box(0, .75, 3, .75), box(0, 0, .75, .75), box(2.25, 0, .75, .75)], edge: [0, 0, .75, 0, .75, .75, 2.25, .75, 2.25, 0, 3, 0, 3, 1.5, 0, 1.5] },
    fox: { w: 2.5, h: 1.25, face: [.62, .6, .95], parts: [[0, 0, 2.5, 0, 2.5, .5, 1.2, 1.25, 0, 1.25]] },
    hedgehog: { w: 1.5, h: 1, face: [1.08, .36, .72], parts: [[0, 0, 1.5, 0, 1.5, .35, 1.25, .78, .95, 1, .55, 1, .25, .78, 0, .35]] },
  };
  for (const name in KINDS) { const k = KINDS[name]; k.name = name; k.edge = k.edge || k.parts[0]; k.solid = k.parts.map(p => p.map(v => v * BLOCK)); }
  /* base: how wide the stump is   goal: how high the star is   often: how many of each in a bag   snap: the steps it moves sideways in
     nudge: how far it shuffles sideways to go in   low: weight low down   pull: towards straight   spun: how often one comes turned */
  const LEVELS = {
    1: { base: 5, goal: 10, snap: .5, nudge: .22, grip: .95, low: .35, pull: 26, turn: false, spun: 0, often: { cat: 3, dog: 3, pig: 2, bear: 2 } },
    2: { base: 4, goal: 14, snap: .5, nudge: .15, grip: .8, low: .12, pull: 6, turn: true, spun: 0, often: { cat: 2, dog: 2, pig: 2, bear: 1, panda: 2, turtle: 1, penguin: 1, giraffe: 1 } },
    3: { base: 3, goal: 17, snap: .25, nudge: .1, grip: .75, low: 0, pull: 0, turn: true, spun: .35, wind: true, often: { cat: 2, dog: 2, bear: 1, panda: 1, turtle: 1, penguin: 1, giraffe: 1, otter: 1, cow: 1, fox: 1, hedgehog: 1 } },
  };
  const WATER = -76, DEEP = -130, HOLD = 2, FLAT = ['cat', 'dog', 'bear'], QUARTER = PI / 2, BREEZE = 34;

  function makeTower(level, seed = 1) {
    const rule = LEVELS[level], T = { level, rule, rnd: random(seed), space: makeSpace({ grip: rule.grip, upright: rule.pull }), base: null, queue: [], hand: null, falling: null, pieces: [], bag: [], news: [], t: 0, high: 0, top: 0, most: 0, placed: 0, falls: 0, recent: [], calm: 0, held: 0, won: false, beyond: false, gust: 0, nextGust: 14, goal: rule.goal * BLOCK };
    T.base = poseBody(makeBody([box(-rule.base / 2, -3, rule.base, 3).map(v => v * BLOCK)], { fixed: true }), 0, 0); addBody(T.space, T.base); fillQueue(T); return T;
  }
  function pickKind(T) {
    if (T.recent.filter(Boolean).length >= 3) return FLAT[floor(T.rnd() * FLAT.length)];   // falls among the last few: something easy
    if (!T.bag.length) { for (const k in T.rule.often) for (let i = 0; i < T.rule.often[k]; i++) T.bag.push(k); for (let i = T.bag.length - 1; i > 0; i--) { const j = floor(T.rnd() * (i + 1)), a = T.bag[i]; T.bag[i] = T.bag[j]; T.bag[j] = a; } }
    return T.bag.pop();
  }
  function fillQueue(T) { while (T.queue.length < 3) { const kind = T.placed + T.queue.length < 2 ? FLAT[1 - T.queue.length % 2] : pickKind(T); T.queue.push({ kind, coat: floor(T.rnd() * 2), turns: T.rnd() < T.rule.spun ? 1 + floor(T.rnd() * 3) : 0 }); } }
  function newPiece(T, q) { const k = KINDS[q.kind], b = makeBody(k.solid, { low: T.rule.low }); b.kind = k; b.coat = q.coat; b.turns = q.turns; b.px = b.py = b.pa = 0; b.mood = ''; return b; }
  // puts a piece that isn't in the space yet so the middle of it is at x and the bottom at y
  function placeAt(b, x, y) { poseBody(b, 0, 0, b.turns * QUARTER); const dx = x - (b.l + b.r) / 2, dy = y - b.b; b.x += dx; b.y += dy; spread(b); b.x0 = x; return b; }
  function takeNext(T) { const q = T.queue.shift(); fillQueue(T); T.hand = newPiece(T, q); placeAt(T.hand, 0, 0); return T.hand; }
  const turnPiece = (T, by = 1) => { const b = T.hand; if (!b || !T.rule.turn) return false; b.turns = (b.turns + by + 4) % 4; placeAt(b, b.x0, b.b); return true; };
  // in steps sideways, with its left side on a line
  const snapTo = (T, b, x) => { const s = T.rule.snap * BLOCK, w = b.r - b.l, far = (T.rule.base / 2 + 2.5) * BLOCK; return lim(round((x - w / 2) / s) * s + w / 2, -far, far); };

  // how high a shape is at x: the top of it, or the bottom
  function edgeAt(p, x, top) {
    let best = top ? -1e9 : 1e9; const n = p.n * 2;
    for (let i = 0; i < n; i += 2) { const ny = p.e[i + 1]; if (top ? ny < 1e-3 : ny > -1e-3) continue; const j = (i + 2) % n, x0 = p.v[i], x1 = p.v[j], lo = min(x0, x1), hi = max(x0, x1); if (x < lo - .01 || x > hi + .01) continue; const y = x1 === x0 ? p.v[i + 1] : p.v[i + 1] + (p.v[j + 1] - p.v[i + 1]) * lim((x - x0) / (x1 - x0), 0, 1); if (top ? y > best : y < best) best = y; }
    return best;
  }
  // how far b is above whatever is under it, coming straight down. touch: also collects where (x0, x1) and on what
  const UNDER = { x0: 0, x1: 0, on: [] };
  function gapUnder(T, b, touch) {
    let gap = 1e9; const all = T.space.bodies, skin = .6;
    for (let pass = 0; pass < (touch ? 2 : 1); pass++) {
      if (pass) { UNDER.x0 = 1e9; UNDER.x1 = -1e9; UNDER.on.length = 0; }
      for (const q of all) { if (q.r < b.l + skin || q.l > b.r - skin) continue;
        for (const P of b.parts) for (const Q of q.parts) { const lo = max(P.l, Q.l) + skin, hi = min(P.r, Q.r) - skin; if (hi <= lo) continue;
          for (let i = -2; i < (P.n + Q.n) * 2; i += 2) { const x = i < 0 ? lo : i < P.n * 2 ? P.v[i] : Q.v[i - P.n * 2], X = i < 0 || (x > lo && x < hi) ? x : x >= hi ? hi : lo, g = edgeAt(P, X, false) - edgeAt(Q, X, true);
            if (!pass) { if (g < gap) gap = g; } else if (g < gap + 2.5) { UNDER.x0 = min(UNDER.x0, X); UNDER.x1 = max(UNDER.x1, X); if (!UNDER.on.includes(q)) UNDER.on.push(q); } } } }
    }
    return gap;
  }
  /* Where the piece would come to rest from x: { x, y, free: nothing under it but water }. It may go a little to one side if that lets it in much lower */
  const REST_AT = { x: 0, y: 0, free: false };
  function restingPlace(T, b, x) {
    const was = b.b; let best = -1, low = 1e9; const most = T.rule.nudge * BLOCK, tries = most ? 7 : 1;
    for (let i = 0; i < tries; i++) { const d = ceil(i / 2) * (i % 2 ? 1 : -1) * most / 3; placeAt(b, x + d, 0); const y = -gapUnder(T, b); if (y < low - (best < 0 ? 0 : 18)) { low = y; best = d; } }
    REST_AT.x = x + best; REST_AT.free = low < -5e8; REST_AT.y = REST_AT.free ? DEEP - 60 : low; placeAt(b, x, was); return REST_AT;
  }
  function letGoOf(T, x, y) {
    const b = T.hand; if (!b || T.falling) return false; const at = restingPlace(T, b, x); T.hand = null; b.x1 = at.x; b.free = at.free; b.vy = -260; b.lowered = 0; placeAt(b, x, max(y, at.free ? y : at.y + 2)); T.falling = b; T.placed++; return true;
  }
  // coming down: quick, then gentle at the end. Then it belongs to the physics
  function lower(T, b) {
    b.lowered += STEP; const gap = b.free ? 999 : gapUnder(T, b), want = b.free ? 900 : min(1150, 90 + sqrt(2 * 2600 * max(0, gap))), x = b.x0 + (b.x1 - b.x0) * min(1, .22 + b.lowered); b.vy = -min(want, -b.vy + 3600 * STEP);
    const drop = min(-b.vy * STEP, max(0, gap - .4)); placeAt(b, x, b.b - drop);
    if (b.free ? b.t < DEEP : gap - drop < 1.2) { T.falling = null; if (b.free) { sink(T, b); return; } b.vx = 0; b.vy = -70; b.va = 0; b.straight = b.a; b.born = T.t; if (!addBody(T.space, b)) return; T.pieces.push(b); T.news.push({ what: 'land', b }); if (T.pieces.length > 90) { const low = T.pieces.find(q => !q.fixed); low.fixed = true; low.w = low.wi = 0; } }
  }
  function sink(T, b) { T.falls++; T.recent.push(1); if (T.recent.length > 7) T.recent.shift(); T.news.push({ what: 'splash', b }); const often = T.recent.filter(Boolean).length > 2; T.queue.splice(often ? 1 : 0, 0, { kind: often && !b.kind.flat ? FLAT[floor(T.rnd() * FLAT.length)] : b.kind.name, coat: b.coat, turns: T.rule.spun && !often ? b.turns : 0 }); if (T.queue.length > 7) T.queue.pop(); }

  function stepTower(T) {
    const S = T.space; T.t += STEP;
    if (T.rule.wind && T.high > 4 * BLOCK && !T.held) { if (T.gust > 0) T.gust -= STEP; else if (T.t > T.nextGust) { T.gust = 1.5; T.nextGust = T.t + 13 + T.rnd() * 12; T.blow = T.rnd() < .5 ? -1 : 1; T.news.push({ what: 'gust' }); for (const b of T.pieces) wakeGroup(S, b); } }
    S.wind = T.gust > 0 ? T.blow * BREEZE * sin(PI * T.gust / 1.5) : 0;
    if (T.falling) lower(T, T.falling);
    for (const b of T.pieces) { b.px = b.x; b.py = b.y; b.pa = b.a; }
    stepSpace(S);
    let top = 0, fast = 0;
    for (let i = T.pieces.length - 1; i >= 0; i--) { const b = T.pieces[i]; if (b.y < DEEP || (b.t < WATER - 10)) { T.pieces.splice(i, 1); removeBody(S, b); sink(T, b); continue; }
      if (!b.asleep && !b.fixed) fast = max(fast, hypot(b.vx, b.vy) + abs(b.va) * 60); if (b.touching || b.asleep) top = max(top, b.t); }
    T.fast = fast; T.top = top; T.calm = fast < 14 ? T.calm + STEP : 0;
    if (T.calm > .25 || !T.pieces.length) { const was = T.high; T.high = top; if (T.news.length < 50 && abs(was - top) > 6) T.news.push({ what: 'high', from: was }); if (top > T.most) T.most = top; }
    // a piece that has stayed up
    for (const b of T.pieces) if (!b.stood && T.calm > .3) { b.stood = true; T.recent.push(0); if (T.recent.length > 7) T.recent.shift(); T.news.push({ what: 'stood', b }); }
    if (!T.won && !T.falling) { const was = T.held; T.held = top > T.goal + 1 && T.calm > 0 ? T.held + STEP : 0; if (!was && T.held) T.news.push({ what: 'hold' }); if (was > .3 && !T.held) T.news.push({ what: 'slipped' }); if (T.held > HOLD) { T.won = true; T.held = 0; T.high = top; T.most = max(T.most, top); T.news.push({ what: 'won' }); } }
  }

  /* ---------- how steady it is ----------
     For each piece: everything that stands only on it (or on something that does), where the middle of that weight is, and how far it is from the nearest
     end of what holds it up. The smallest of those is how near the tower is to falling. */
  function weigh(T) {
    const all = T.pieces.slice().sort((a, b) => a.y - b.y), n = all.length, W = { all, n, mass: [], turn: [], lo: [], hi: [], over: all.map(() => new Uint8Array(n)), least: 1e9, worst: null }, under = all.map(() => []);
    all.forEach((b, i) => { b.at = i; W.lo[i] = 1e9; W.hi[i] = -1e9; }); T.base.at = -1;
    for (const t of T.space.touches) { if (!t.n || abs(t.ny) < .5) continue; const up = t.ny > 0 ? t.B : t.A, down = up === t.A ? t.B : t.A, i = up.at; if (i < 0) continue; for (let k = 0; k < t.n; k++) { const p = k ? t.p1 : t.p0; if (p.gap > 1.5) continue; const x = t.A.x + p.ax; W.lo[i] = min(W.lo[i], x); W.hi[i] = max(W.hi[i], x); if (!under[i].includes(down.at)) under[i].push(down.at); } }
    for (let i = 0; i < n; i++) { const on = W.over[i]; on[i] = 1; let m = all[i].m, x = all[i].x * m; for (let j = 0; j < n; j++) if (j !== i && under[j].length && under[j].every(k => k >= 0 && on[k])) { on[j] = 1; m += all[j].m; x += all[j].x * all[j].m; } W.mass[i] = m; W.turn[i] = x; const room = min(x / m - W.lo[i], W.hi[i] - x / m); if (W.hi[i] > W.lo[i] && room < W.least) { W.least = room; W.worst = all[i]; } }
    return W;
  }
  // good places for the piece in the hand, the best first: { x, turns, y, room }
  function goodPlaces(T, daring = .35) {
    const b = T.hand; if (!b) return []; const W = weigh(T), was = [b.x0, b.b, b.turns], out = [], s = T.rule.snap * BLOCK;
    for (let r = 0; r < (T.rule.turn ? 4 : 1); r++) { b.turns = (was[2] + r) % 4; placeAt(b, 0, 0); const w = b.r - b.l; let last = null;
      for (let x = ceil((-T.rule.base / 2 - .5) * BLOCK / s) * s + w / 2; x - w / 2 <= (T.rule.base / 2 + .5) * BLOCK - w * .3; x += s) {
        const at = restingPlace(T, b, x), rx = at.x, y = at.y; if (at.free) continue; placeAt(b, rx, y); gapUnder(T, b, true); let room = min(b.x - UNDER.x0, UNDER.x1 - b.x); if (room < 8) { placeAt(b, x, 0); continue; }
        for (let i = 0; i < W.n && room > 0; i++) if (UNDER.on.every(q => q.at >= 0 && W.over[i][q.at])) { const m = W.mass[i] + b.m, c = (W.turn[i] + b.x * b.m) / m; room = min(room, c - W.lo[i], W.hi[i] - c); }
        const level = UNDER.x1 - UNDER.x0, flat = b.parts.reduce((v, p) => { for (let i = 0; i < p.n * 2; i += 2) if (p.e[i + 1] > .999 && p.t > b.t - 1) v += abs(p.v[i] - p.v[(i + 2) % (p.n * 2)]); return v; }, 0);
        if (room > 8) out.push({ x, turns: b.turns, y, room, score: min(room, 70) + min(level, 120) * .15 + min(flat, 200) * .22 + b.t * daring - abs(b.x) * .1 - r * .01 }); placeAt(b, x, 0); } }
    b.turns = was[2]; placeAt(b, was[0], was[1]); return out.sort((p, q) => q.score - p.score);
  }

  /* ================= pictures, each made once ================= */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  const RES = 1.25;
  // a picture w x h; ax, ay is the point it's placed and turned by
  function pic(w, h, draw, ax = w / 2, ay = h / 2, res = RES) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ax, ay); g.lineCap = g.lineJoin = 'round'; draw(g); return { c, w, h, ax, ay }; }
  const circle = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const shape = (g, d, fill, line, w = 3) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } };
  const rows = (g, x0, y0, x1, y1, ...colours) => { const s = g.createLinearGradient(x0, y0, x1, y1); colours.forEach((c, i) => s.addColorStop(i / (colours.length - 1), c)); return s; };
  const glowPic = (r, colour) => pic(r * 2, r * 2, g => { const s = g.createRadialGradient(0, 0, 0, 0, 0, r); s.addColorStop(0, colour + 'ff'); s.addColorStop(.25, colour + '99'); s.addColorStop(.6, colour + '2e'); s.addColorStop(1, colour + '00'); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); }, r, r, .5);
  const starPath = (g, r, n = 5, fat = .56) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + i * PI / n, q = i % 2 ? r * fat : r; g[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } g.closePath(); };
  // the outline of a kind, with round corners; x right, y down, 0, 0 at its bottom left
  function softEdge(edge, r, grow = 0) {
    const p = new Path2D(), n = edge.length / 2, at = i => [edge[((i + n) % n) * 2] * BLOCK, -edge[((i + n) % n) * 2 + 1] * BLOCK];
    for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d0 = hypot(a[0] - b[0], a[1] - b[1]), d1 = hypot(c[0] - b[0], c[1] - b[1]), q = min(r, d0 / 2, d1 / 2), x0 = b[0] + (a[0] - b[0]) / d0 * q, y0 = b[1] + (a[1] - b[1]) / d0 * q; if (i) p.lineTo(x0, y0); else p.moveTo(x0, y0); p.quadraticCurveTo(b[0], b[1], b[0] + (c[0] - b[0]) / d1 * q, b[1] + (c[1] - b[1]) / d1 * q); }
    p.closePath(); return p;
  }
  /* The animals. coats: two each, [fur, dark, light, blanket, its pattern]
     behind: ears and tail, which the next piece covers   fur: markings   snout: nose and cheeks, round the middle of the face   wrap: where the blanket is, [x0, x1] */
  const ANIMALS = {
    cat: { coats: [['#f7a95c', '#c9702e', '#ffe3bd', '#5fb7c9', '#e8f8f6'], ['#a7a4c4', '#6d688f', '#e9e6f6', '#f2798f', '#ffe1e4']], wrap: [1.18, 1.72],
      behind(g, c) { for (const [x, l] of [[24, -5], [76, 5]]) { shape(g, `M${x - 17} -66 Q${x + l - 4} -106 ${x + l + 2} -106 Q${x + l + 8} -104 ${x + 17} -66Z`, c[0], c[1], 4); shape(g, `M${x - 7} -72 Q${x + l} -95 ${x + l + 1} -95 Q${x + 5} -90 ${x + 8} -72Z`, '#ffb9b0'); } },
      fur(g, c) { g.strokeStyle = c[1]; g.lineWidth = 7; for (const x of [40, 50, 60]) { g.beginPath(); g.moveTo(x, -80); g.lineTo(x, x === 50 ? -62 : -67); g.stroke(); } shape(g, 'M160 -14 Q138 -34 112 -18 Q104 -10 112 -4 L160 0Z', c[0], c[1], 4); },
      snout(g, c) { cheeks(g, 27); shape(g, 'M-5 2 Q0 0 5 2 Q3 8 0 8 Q-3 8 -5 2Z', '#d8576b'); g.strokeStyle = c[1]; g.lineWidth = 2; for (const s of [-1, 1]) for (const y of [3, 9]) { g.beginPath(); g.moveTo(s * 24, y); g.lineTo(s * 40, y + (y - 5) * .8); g.stroke(); } } },
    dog: { coats: [['#b9784c', '#7c4526', '#f3d5b0', '#ffcf5a', '#e8743f'], ['#f0dcc0', '#b08a63', '#fff8ea', '#7fc27a', '#eef9d8']], wrap: [.75, 1.75],
      behind(g, c) { shape(g, 'M8 -58 Q-14 -74 -8 -98 Q-2 -108 6 -98 Q8 -82 26 -68Z', c[0], c[1], 4); },
      fur(g, c) { oval(g, 18, -8, 26, 14, c[2]); oval(g, 194, -26, 34, 25, c[2]); },
      snout(g, c) { cheeks(g, 27); for (const s of [-1, 1]) shape(g, `M${s * 25} -28 Q${s * 46} -32 ${s * 45} -2 Q${s * 44} 22 ${s * 33} 18 Q${s * 24} 6 ${s * 25} -28Z`, c[1]); oval(g, 0, 4, 8, 5.5, '#3b2530'); oval(g, -2, 2.5, 2.6, 1.5, '#ffffffaa'); } },
    pig: { coats: [['#ffabb9', '#d8677f', '#ffd6db', '#8f86d8', '#e6e2ff'], ['#ffc4a3', '#d98158', '#ffe5d4', '#4fb39a', '#dcf7e6']], wrap: null,
      behind(g, c) { for (const [x, s] of [[30, -1], [90, 1]]) shape(g, `M${x - 15} -70 Q${x + s * 8} -104 ${x + s * 16} -96 Q${x + s * 18} -80 ${x + 14} -66Z`, c[0], c[1], 4); },
      fur(g, c) { oval(g, 60, 6, 50, 20, c[3]); g.fillStyle = c[4]; for (let i = 0; i < 5; i++) circle(g, 24 + i * 18, -5 - (i % 2) * 2, 3.4, c[4]); },
      snout(g, c) { cheeks(g, 32); oval(g, 0, 5, 14, 9.5, c[1]); oval(g, 0, 4, 12.5, 8, '#ffc0c9'); oval(g, -4.5, 4, 2.4, 3.4, c[1]); oval(g, 4.5, 4, 2.4, 3.4, c[1]); } },
    bear: { coats: [['#a8714a', '#6d4128', '#e9c49a', '#e9635f', '#ffe7c9'], ['#7f9fc4', '#4b6a92', '#dbe9f6', '#ffc24d', '#fff3cf']], wrap: [1.62, 2.28],
      behind(g, c) { for (const x of [30, 114]) { circle(g, x, -113, 21, c[1]); circle(g, x, -113, 17, c[0]); circle(g, x, -112, 9, c[2]); } },
      fur(g, c) { oval(g, 72, -56, 27, 20, c[2]); oval(g, 72, 4, 46, 22, c[2]); },
      snout(g) { cheeks(g, 29); oval(g, 0, 1, 8, 5.6, '#3b2530'); oval(g, -2, -.6, 2.6, 1.5, '#ffffffaa'); } },
    panda: { coats: [['#fbf6ee', '#4b4459', '#ffffff', '#6cc5a1', '#e6fbea'], ['#fbf6ee', '#5d4a72', '#ffffff', '#f58fb0', '#ffe9f0']], wrap: null,
      behind(g, c) { for (const x of [18, 102]) circle(g, x, -112, 19, c[1]); },
      fur(g, c) { oval(g, 37, -70, 16, 20, c[1], .5); oval(g, 83, -70, 16, 20, c[1], -.5); g.fillStyle = c[3]; g.fillRect(0, -30, 120, 30); g.fillStyle = c[4]; for (let i = 0; i < 6; i++) g.fillRect(8 + i * 20, -30, 8, 30); g.fillStyle = c[3]; g.fillRect(0, -32, 120, 6); },
      snout(g) { cheeks(g, 30); oval(g, 0, 2, 7, 5, '#3b2530'); } },
    penguin: { coats: [['#4f6ea8', '#2c426f', '#fdf7ea', '#ffb347', '#fff0cf'], ['#6a5a9c', '#43366e', '#fdf7ea', '#5cc0d6', '#e2f8fb']], wrap: null,
      behind(g, c) { shape(g, 'M32 -156 Q34 -178 44 -170 Q46 -182 54 -160Z', c[0], c[1], 3); },
      fur(g, c) { oval(g, 40, -112, 33, 32, c[2]); oval(g, 40, -40, 31, 46, c[2]); g.fillStyle = c[3]; g.fillRect(0, -84, 80, 17); g.fillStyle = c[4]; for (let i = 0; i < 4; i++) g.fillRect(8 + i * 20, -84, 7, 17); g.fillStyle = c[3]; g.fillRect(52, -80, 15, 40); g.fillStyle = c[4]; g.fillRect(52, -52, 15, 5); g.fillRect(52, -64, 15, 5); },
      snout(g) { cheeks(g, 24); shape(g, 'M-9 1 Q0 -5 9 1 Q4 11 0 12 Q-4 11 -9 1Z', '#ffab3d', '#d97a1f', 2); } },
    turtle: { coats: [['#7cc08a', '#3f7d57', '#d8f0c4', '#c58a5a', '#efc893'], ['#6fbfb8', '#35807c', '#d5f3e6', '#8d74b8', '#cdbbe8']], wrap: null, behind() {},
      fur(g, c) { g.save(); g.fillStyle = c[3]; g.beginPath(); g.moveTo(0, -30); g.lineTo(138, -30); g.quadraticCurveTo(150, -52, 176, -66); g.lineTo(176, -100); g.lineTo(0, -100); g.fill(); g.strokeStyle = c[4]; g.lineWidth = 5; for (const [x, y] of [[44, -52], [92, -56]]) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * PI / 3; g[i ? 'lineTo' : 'moveTo'](x + cos(a) * 21, y + sin(a) * 17); } g.stroke(); } g.beginPath(); g.moveTo(0, -29); g.lineTo(138, -29); g.stroke(); g.restore(); oval(g, 32, -6, 17, 11, c[1]); oval(g, 104, -6, 17, 11, c[1]); },
      snout(g) { cheeks(g, 24); circle(g, -3, 2, 1.6, '#2f5d45'); circle(g, 3, 2, 1.6, '#2f5d45'); } },
    giraffe: { coats: [['#ffd070', '#c98a2b', '#fff0c8', '#ec7f6a', '#ffe3d6'], ['#f6bf9a', '#b4704e', '#ffeedd', '#5aa9d6', '#dff2fc']], wrap: [.34, 1.1],
      behind(g, c) { for (const x of [148, 180]) { g.strokeStyle = c[1]; g.lineWidth = 7; g.beginPath(); g.moveTo(x, -158); g.lineTo(x, -176); g.stroke(); circle(g, x, -179, 7.5, c[1]); } shape(g, 'M0 -56 Q-16 -40 -10 -22', null, c[1], 6); },
      fur(g, c) { g.globalAlpha = .55; for (const [x, y, a, b] of [[16, -60, 12, 9], [110, -58, 11, 13], [104, -24, 13, 9], [144, -72, 9, 12], [186, -74, 10, 9], [172, -40, 14, 11], [140, -28, 9, 8], [12, -20, 9, 10]]) oval(g, x, y, a, b, c[1], x); g.globalAlpha = 1; oval(g, 165, -103, 24, 15, c[2]); },
      snout(g, c) { cheeks(g, 25); circle(g, -5, 6, 2, c[1]); circle(g, 5, 6, 2, c[1]); } },
    otter: { coats: [['#9a6b52', '#5e3b2c', '#eccfae', '#58b6b0', '#dcf6ee'], ['#8a87a0', '#55526c', '#e6e2ee', '#f0a04b', '#fff0d2']], wrap: [1.14, 1.72], lift: 60,
      behind(g, c) { for (const x of [164, 222]) { circle(g, x, -115, 11, c[1]); circle(g, x, -115, 7, c[0]); } },
      fur(g, c) { oval(g, 192, -76, 30, 17, c[2]); oval(g, 16, -18, 34, 10, c[1], -.2); oval(g, 60, 0, 40, 14, c[2]); },
      snout(g, c) { cheeks(g, 26); oval(g, 0, 1, 7.5, 5, '#3b2530'); g.strokeStyle = c[1]; g.lineWidth = 1.8; for (const s of [-1, 1]) for (const y of [5, 10]) { g.beginPath(); g.moveTo(s * 18, y); g.lineTo(s * 33, y + (y - 7)); g.stroke(); } } },
    cow: { coats: [['#fdf4ea', '#8a6a5c', '#ffc9c4', '#7aa6e0', '#e8f2ff'], ['#f4cfa6', '#99633c', '#ffe0cf', '#86b85e', '#f1f9dc']], wrap: [1.4, 2.2], lift: 60,
      behind(g, c) { for (const [x, s] of [[20, -1], [95, 1]]) { shape(g, `M${x - 6} -112 Q${x + s * 2} -138 ${x + s * 8} -137 Q${x + s * 12} -130 ${x + 7} -112Z`, '#f6e3b8', '#b59a63', 3); } },
      fur(g, c) { g.globalAlpha = .9; oval(g, 102, -104, 20, 18, c[1]); oval(g, 222, -72, 18, 24, c[1]); oval(g, 22, -96, 21, 17, c[1], .4); g.globalAlpha = 1; g.fillStyle = c[1]; g.fillRect(0, -12, 60, 12); g.fillRect(180, -12, 60, 12); },
      snout(g, c) { cheeks(g, 31); oval(g, 0, 8, 22, 12, c[2]); oval(g, -8, 6, 3, 3.6, '#b0626a'); oval(g, 8, 6, 3, 3.6, '#b0626a'); } },
    fox: { coats: [['#ef8148', '#aa4a22', '#fff0dc', '#6f8fd6', '#e3ebff'], ['#d9d5e6', '#85809f', '#ffffff', '#ee7f9c', '#ffe4ea']], wrap: [1.3, 1.9],
      behind(g, c) { for (const [x, l] of [[22, -4], [78, 6]]) { shape(g, `M${x - 17} -86 Q${x + l - 5} -130 ${x + l + 1} -130 Q${x + l + 8} -126 ${x + 17} -86Z`, c[0], c[1], 4); shape(g, `M${x - 7} -92 Q${x + l} -118 ${x + l + 1} -118 Q${x + 6} -112 ${x + 9} -92Z`, c[1]); } },
      fur(g, c) { shape(g, 'M4 -52 Q28 -50 50 -38 Q72 -50 96 -52 Q92 -14 50 -10 Q8 -14 4 -52Z', c[2]); shape(g, 'M206 0 Q150 0 156 -14 Q172 -36 206 -42Z', c[2]); },
      snout(g) { cheeks(g, 27); oval(g, 0, 3, 7, 5, '#3b2530'); } },
    hedgehog: { coats: [['#8e6a5a', '#573c33', '#f6dcbd', '#e8a13c', '#fff0cc'], ['#7a6b94', '#4b3f63', '#f3dfd4', '#63b98f', '#e3f8e6']], wrap: null,
      behind(g, c) { g.fillStyle = c[1]; for (let i = 0; i < 11; i++) { const a = PI + i / 10 * PI, x = 60 - cos(a) * -58, y = -30 + sin(a) * 50; g.save(); g.translate(x, y); g.rotate(a + PI / 2); g.beginPath(); g.moveTo(-9, 4); g.lineTo(0, -15); g.lineTo(9, 4); g.fill(); g.restore(); } },
      fur(g, c) { g.strokeStyle = c[1]; g.lineWidth = 3.5; for (const [x, y] of [[22, -40], [38, -56], [58, -64], [78, -62], [30, -24], [46, -40], [64, -48], [18, -16], [44, -16]]) { g.beginPath(); g.moveTo(x - 6, y + 7); g.lineTo(x, y - 5); g.lineTo(x + 6, y + 7); g.stroke(); } oval(g, 88, -22, 33, 28, c[2]); },
      snout(g) { cheeks(g, 22); circle(g, 0, 3, 5.5, '#3b2530'); } },
  };
  const cheeks = (g, x) => { g.globalAlpha = .55; oval(g, -x, 7, 7.5, 5, '#ff7f8c'); oval(g, x, 7, 7.5, 5, '#ff7f8c'); g.globalAlpha = 1; };
  const PAD = 34;
  function animalPic(name, coat) {
    const k = KINDS[name], a = ANIMALS[name], c = a.coats[coat], w = k.w * BLOCK, h = k.h * BLOCK, edge = softEdge(k.edge, 19);
    return pic(w + PAD * 2, h + PAD * 2, g => {
      a.behind(g, c); g.save(); g.fillStyle = c[0]; g.fill(edge); g.clip(edge);
      g.fillStyle = rows(g, 0, -h, 0, 0, '#ffffff38', '#ffffff00', '#40205012', '#4020503d'); g.fillRect(0, -h, w, h); a.fur(g, c);
      if (a.wrap) { const [x0, x1] = a.wrap.map(v => v * BLOCK), y = -(a.lift || 0) - 4; g.fillStyle = c[3]; g.fillRect(x0, -h, x1 - x0, h + y); for (let i = x0 + 4; i < x1; i += 9) oval(g, i + 1, y, 5, 5, c[4]); g.fillStyle = c[4]; const how = name.length % 3; if (how === 0) for (let i = x0 + 9; i < x1 - 4; i += 18) g.fillRect(i, -h, 6, h + y - 4); else for (let j = 0; j * 17 < h; j++) for (let i = x0 + 10 + (j % 2) * 9; i < x1 - 3; i += 18) if (-h + 12 + j * 17 < y - 6) { if (how === 1) circle(g, i, -h + 12 + j * 17, 3.6, c[4]); else { g.save(); g.translate(i, -h + 12 + j * 17); starPath(g, 6); g.fill(); g.restore(); } } g.fillStyle = '#40205026'; g.fillRect(x0 - 4, -h, 4, h); g.fillRect(x1, -h, 4, h); }
      g.strokeStyle = '#ffffff66'; g.lineWidth = 5; g.beginPath(); g.moveTo(16, -h + 7); g.lineTo(w * .42, -h + 7); g.stroke(); g.restore();
      // paws along the bottom
      if (!['turtle', 'cow', 'penguin', 'hedgehog', 'fox'].includes(name)) for (const x of name === 'dog' ? [170, 214] : [.28, .72].map(v => v * min(w, 130))) { oval(g, x, -7, 13, 8, c[1]); oval(g, x, -8.5, 11, 6.5, c[2]); } if (name === 'penguin') for (const x of [22, 58]) oval(g, x, -6, 13, 6, '#ffab3d');
      g.strokeStyle = c[1]; g.lineWidth = 4; g.stroke(edge);
      g.save(); g.translate(k.face[0] * BLOCK, -k.face[1] * BLOCK); g.scale(k.face[2], k.face[2]); a.snout(g, c); g.restore();
    }, PAD, h + PAD);
  }
  // where it will come to rest: its outline, soft
  const shadePic = name => { const k = KINDS[name], w = k.w * BLOCK, h = k.h * BLOCK, edge = softEdge(k.edge, 19); return pic(w + 20, h + 20, g => { g.fillStyle = '#fff6d8'; g.globalAlpha = .6; g.fill(edge); g.globalAlpha = 1; g.strokeStyle = '#fff3c4'; g.lineWidth = 5; g.setLineDash([9, 11]); g.stroke(edge); }, 10, h + 10); };
  // eyes and mouth, for every animal: round the middle of its face
  const INK = '#33233b';
  function facePic(mood) {
    return pic(76, 56, g => {
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 3.4; const both = f => { f(-16, -1); f(16, 1); }, arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, eye = (x, r, dx = 0, dy = 0) => { circle(g, x, -8, r + 2.2, '#fff'); circle(g, x + dx, -8 + dy, r, INK); circle(g, x + dx + r * .32, -8 + dy - r * .35, r * .36, '#fff'); };
      if (mood === 'sleep') { both(x => arc(x, -11, 7, .25, PI - .25)); arc(0, 11, 4, .2, PI - .2); }
      if (mood === 'puff') { both((x, s) => { g.beginPath(); g.moveTo(x - 6, -12 + (s < 0 ? -2 : 3)); g.lineTo(x + 5 * 1, -8); g.moveTo(x - 6, -4 + (s < 0 ? 0 : -1)); g.lineTo(x + 5, -8); g.stroke(); }); circle(g, 0, 15, 3, INK); }
      if (mood === 'open') { both(x => eye(x, 6.4, 0, 0)); arc(0, 10, 5, .15, PI - .15); }
      if (mood === 'up') { both(x => eye(x, 6.4, 0, -2)); arc(0, 10, 5, .15, PI - .15); }
      if (mood === 'worry') { both((x, s) => { eye(x, 5, 0, 1.5); g.beginPath(); g.moveTo(x - 7, -19 + (s < 0 ? 2 : -3)); g.lineTo(x + 7, -19 + (s < 0 ? -3 : 2)); g.stroke(); }); g.beginPath(); g.moveTo(-8, 15); g.quadraticCurveTo(-4, 11, 0, 15); g.quadraticCurveTo(4, 19, 8, 15); g.stroke(); }
      if (mood === 'laugh') { both(x => arc(x, -5, 7, PI + .2, -.2)); g.beginPath(); g.moveTo(-10, 11); g.quadraticCurveTo(0, 30, 10, 11); g.closePath(); g.fill(); oval(g, 0, 18, 4.5, 3, '#ff8a92'); }
      if (mood === 'sigh') { both(x => arc(x, -11, 7, .25, PI - .25)); oval(g, 0, 14, 4, 4.8, INK); }
    }, 38, 30, 1.5);
  }
  function makeArt() {
    const A = { animal: new Map(), shade: {}, face: {} }, P = (name, ...a) => { A[name] = pic(...a); };
    for (const m of ['sleep', 'puff', 'open', 'up', 'worry', 'laugh', 'sigh']) A.face[m] = facePic(m);
    A.glow = { star: glowPic(200, '#ffe27a'), moon: glowPic(300, '#fff2c8'), warm: glowPic(60, '#ffd27a') };
    // the owl: a body, a wing, and a bag strap
    P('owl', 120, 130, g => {
      for (const s of [-1, 1]) shape(g, `M${s * 20} -44 Q${s * 38} -66 ${s * 40} -60 Q${s * 42} -44 ${s * 36} -30Z`, '#8a6fb0', '#5b4684', 3);
      shape(g, 'M0 -50 C36 -50 46 -24 44 8 C42 40 24 52 0 52 C-24 52 -42 40 -44 8 C-46 -24 -36 -50 0 -50Z', '#a98bd0', '#5b4684', 4); oval(g, 0, 20, 27, 27, '#f2e2f6');
      g.strokeStyle = '#c6a9df'; g.lineWidth = 3; for (const [x, y] of [[-12, 10], [0, 10], [12, 10], [-6, 22], [6, 22], [0, 34]]) { g.beginPath(); g.arc(x, y, 5, .2, PI - .2); g.stroke(); }
      for (const x of [-16, 16]) { circle(g, x, -17, 17, '#fff7e6'); g.strokeStyle = '#e9a63b'; g.lineWidth = 3; g.beginPath(); g.arc(x, -17, 17, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(-2, -19); g.lineTo(2, -19); g.stroke(); shape(g, 'M-6 -9 L6 -9 L0 3Z', '#ffb43d', '#d27f1c', 2);
      shape(g, 'M-26 -49 Q0 -74 26 -49 Q0 -58 -26 -49Z', '#4f6fbf', '#34498a', 3); circle(g, 0, -62, 5, '#ffd75e');
    }, 60, 70);
    for (const [n, f] of [['owlEyes', g => { for (const x of [-16, 16]) { circle(g, x, 0, 9, INK); circle(g, x + 3, -3, 3, '#fff'); } }], ['owlBlink', g => { g.strokeStyle = INK; g.lineWidth = 3.4; for (const x of [-16, 16]) { g.beginPath(); g.arc(x, -3, 8, .3, PI - .3); g.stroke(); } }]]) P(n, 60, 26, f);
    P('wing', 84, 60, g => { shape(g, 'M0 0 Q20 -28 58 -20 Q76 -14 72 -4 Q66 2 60 2 Q62 12 50 12 Q44 20 34 16 Q16 22 0 10Z', '#8a6fb0', '#5b4684', 3.5); shape(g, 'M20 2 Q34 8 48 2 M30 -8 Q46 -2 62 -8', null, '#c6a9df', 3); }, 8, 32);
    P('hand', 60, 70, g => { shape(g, 'M-8 30 Q-24 12 -18 6 Q-12 2 -6 12 L-6 -20 Q-5 -29 1 -29 Q7 -29 8 -20 L8 -2 Q24 -4 25 10 Q26 26 18 32Z', '#fff', '#5b4684', 3.5); }, 30, 32);
    // the frog, and the frog jumping
    const frog = (g, up) => {
      if (up) { shape(g, 'M-14 -12 Q-26 4 -20 20 M14 -12 Q26 4 20 20', null, '#3e8f4e', 8); } else { oval(g, -17, -6, 11, 7, '#3e8f4e'); oval(g, 17, -6, 11, 7, '#3e8f4e'); }
      shape(g, 'M0 -38 C20 -38 23 -22 20 -12 C18 -2 10 0 0 0 C-10 0 -18 -2 -20 -12 C-23 -22 -20 -38 0 -38Z', '#74cf6f', '#3a7f49', 3); oval(g, 0, -9, 12, 8, '#dff7c2');
      for (const s of [-1, 1]) { circle(g, s * 11, -39, 9, '#74cf6f'); g.strokeStyle = '#3a7f49'; g.lineWidth = 3; g.beginPath(); g.arc(s * 11, -39, 9, PI * .85, PI * 2.15); g.stroke(); circle(g, s * 11, -40, 6, '#fff'); circle(g, s * 11 + 1, -40, 3.6, INK); circle(g, s * 11 + 2.4, -41.5, 1.3, '#fff'); }
      g.strokeStyle = '#2f6b3c'; g.lineWidth = 2.6; g.beginPath(); if (up) { g.fillStyle = '#7a3044'; g.arc(0, -25, 6, 0, PI); g.fill(); } else { g.arc(0, -29, 8, .3, PI - .3); g.stroke(); }
      shape(g, 'M-17 -48 Q-6 -70 18 -58 Q26 -52 24 -44 Q8 -56 -17 -48Z', '#ff8d6b', '#c9573c', 2.5); circle(g, 25, -43, 5, '#fff4d6');
    };
    P('frog', 70, 80, g => frog(g, false), 35, 74); P('frogUp', 70, 100, g => frog(g, true), 35, 74);
    // the star: gone out, and lit
    const star = lit => g => { starPath(g, 58, 5, .6); g.strokeStyle = lit ? '#ffb52e' : '#565a92'; g.lineWidth = 20; g.stroke(); g.strokeStyle = lit ? '#ffe57c' : '#8f93c6'; g.lineWidth = 13; g.stroke(); g.fillStyle = lit ? '#ffe57c' : '#8f93c6'; g.fill(); oval(g, -16, -20, 10, 6, lit ? '#fff9d8' : '#b4b8e0', -.6); cheeks(g, 27); };
    P('starOff', 160, 160, star(false)); P('starOn', 160, 160, star(true));
    P('spark', 30, 30, g => { starPath(g, 13, 4, .3); g.fillStyle = '#fff3b0'; g.fill(); }); P('sparkle', 22, 22, g => { starPath(g, 10, 5, .5); g.fillStyle = '#ffd75e'; g.fill(); });
    P('drop', 16, 20, g => { shape(g, 'M0 -9 Q7 1 5 5 Q0 11 -5 5 Q-7 1 0 -9Z', '#d8f6ff'); }); P('puff', 40, 40, g => { g.globalAlpha = .8; circle(g, 0, 0, 16, '#fff'); }); P('ring', 200, 50, g => { g.strokeStyle = '#e4f9ff'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 90, 17, 0, 0, TAU); g.stroke(); }); P('leaf', 30, 20, g => { shape(g, 'M-13 0 Q0 -10 13 0 Q0 10 -13 0Z', '#b9e08a', '#6fa05a', 2); });
    P('zed', 30, 30, g => { shape(g, 'M-8 -9 L8 -9 L-8 9 L8 9', null, '#4b3f83', 8); shape(g, 'M-8 -9 L8 -9 L-8 9 L8 9', null, '#fff', 4.5); });
    // along the ribbon
    for (const lit of [0, 1]) P('lamp' + lit, 44, 62, g => { g.strokeStyle = '#6a5596'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, -16); g.stroke(); shape(g, 'M-13 -16 L13 -16 Q20 2 11 18 L-11 18 Q-20 2 -13 -16Z', lit ? '#ffe084' : '#b9a7dc', lit ? '#e39a33' : '#6a5596', 3); oval(g, 0, 2, 6, 10, lit ? '#fffbe2' : '#d3c6ec'); }, 22, 30);
    P('flag', 84, 120, g => { g.strokeStyle = '#8a5a34'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -106); g.stroke(); shape(g, 'M2 -104 Q24 -114 40 -102 Q56 -94 70 -102 L62 -80 L70 -58 Q54 -50 40 -58 Q24 -68 2 -60Z', '#ff6f7d', '#b93a52', 3); g.translate(32, -81); starPath(g, 15); g.fillStyle = '#ffe57c'; g.fill(); }, 8, 116);
    // things to meet higher up
    const cloud = (g, s, c, c2) => { for (const [x, y, r] of [[-70, 8, 34], [-32, -14, 46], [20, -22, 54], [66, 2, 38], [0, 12, 40]]) circle(g, x * s, y * s + 6, r * s, c2); for (const [x, y, r] of [[-70, 4, 32], [-32, -18, 44], [20, -26, 52], [66, -2, 36], [0, 6, 40]]) circle(g, x * s, y * s, r * s, c); };
    for (let i = 0; i < 2; i++) P('cloud' + i, 260, 150, g => cloud(g, i ? .8 : 1, i ? '#f6e9ff' : '#fff4fb', '#d9c5f0'), 130, 88, 1);
    P('whale', 380, 240, g => { shape(g, 'M-150 20 Q-170 -70 -40 -84 Q90 -92 128 -14 Q150 -24 150 -56 Q128 -60 126 -82 Q150 -84 160 -66 Q172 -86 188 -78 Q186 -54 168 -52 Q172 40 90 62 Q-60 92 -150 20Z', '#eef3ff', '#a9b6e0', 5); shape(g, 'M-146 26 Q-60 92 90 60 Q60 42 -20 44 Q-100 44 -146 26Z', '#cfd9f6'); cloud(Object.assign(g), .001, '#fff', '#fff'); shape(g, 'M-20 40 Q0 76 34 70 Q30 46 10 34Z', '#dbe4fb', '#a9b6e0', 4); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(-96, -8, 12, .2, PI - .2); g.stroke(); g.beginPath(); g.arc(-128, 14, 14, .1, 1.5); g.stroke(); oval(g, -82, 16, 12, 7, '#ffb3bd'); }, 180, 130, 1);
    P('birds', 240, 130, g => { cloud(g, .9, '#f3e6ff', '#cdb6ea'); for (const [x, c, d] of [[-44, '#ffd166', '#d99a2b'], [0, '#7cc6e8', '#3d8db5'], [44, '#ff9aa8', '#d65f74']]) { const y = -46 - (x ? 0 : 12); shape(g, `M${x - 20} ${y + 16} Q${x - 24} ${y - 18} ${x} ${y - 20} Q${x + 24} ${y - 18} ${x + 20} ${y + 16}Z`, c, d, 3); g.strokeStyle = INK; g.lineWidth = 2.6; for (const e of [-8, 8]) { g.beginPath(); g.arc(x + e, y - 4, 4, .2, PI - .2); g.stroke(); } shape(g, `M${x - 4} ${y + 2} L${x + 4} ${y + 2} L${x} ${y + 9}Z`, '#ff9d3c'); } }, 120, 92, 1);
    P('balloon', 200, 280, g => { shape(g, 'M0 -150 C70 -150 92 -96 80 -50 C70 -14 34 18 22 40 L-22 40 C-34 18 -70 -14 -80 -50 C-92 -96 -70 -150 0 -150Z', '#ff9a76', '#c65a44', 4); shape(g, 'M0 -150 C30 -150 42 -96 36 -50 C30 -10 14 18 9 40 L-9 40 C-14 18 -30 -10 -36 -50 C-42 -96 -30 -150 0 -150Z', '#ffe3a8'); g.strokeStyle = '#8a5a34'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, 42); g.lineTo(s * 22, 76); g.stroke(); } shape(g, 'M-28 76 L28 76 L22 112 L-22 112Z', '#c98d54', '#7e4f2a', 4); circle(g, 0, 62, 17, '#f3ead8'); for (const s of [-1, 1]) { oval(g, s * 8, 40, 5, 14, '#f3ead8', s * .15); } g.strokeStyle = INK; g.lineWidth = 2.6; for (const e of [-6, 6]) { g.beginPath(); g.arc(e, 59, 4, .2, PI - .2); g.stroke(); } circle(g, 0, 67, 2.4, '#e07a8a'); }, 100, 155, 1);
    P('moon', 340, 340, g => { circle(g, 0, 0, 120, '#fff0bd'); oval(g, -46, -40, 22, 17, '#f0dc9c'); oval(g, 58, 34, 17, 13, '#f0dc9c'); oval(g, 20, 84, 24, 12, '#f0dc9c'); oval(g, -70, 40, 12, 10, '#f0dc9c'); g.strokeStyle = INK; g.lineWidth = 6; for (const e of [-34, 34]) { g.beginPath(); g.arc(e, -4, 15, .2, PI - .2); g.stroke(); } g.beginPath(); g.arc(0, 34, 12, .2, PI - .2); g.stroke(); oval(g, -60, 22, 16, 10, '#ffb7a0'); oval(g, 60, 22, 16, 10, '#ffb7a0'); shape(g, 'M-104 -66 Q-60 -176 60 -150 Q140 -130 142 -60 Q104 -100 100 -72 Q10 -124 -104 -66Z', '#6f8fe0', '#40579f', 5); shape(g, 'M-110 -58 Q0 -126 106 -62 L98 -40 Q0 -100 -100 -38Z', '#f4f1ff', '#40579f', 4); circle(g, 143, -52, 16, '#f4f1ff'); }, 170, 176, 1);
    P('planet', 300, 220, g => { g.save(); g.rotate(-.25); g.strokeStyle = '#ffd9a0'; g.lineWidth = 15; g.beginPath(); g.ellipse(0, 6, 126, 30, 0, PI, TAU); g.stroke(); g.restore(); circle(g, 0, 0, 74, '#f08fa6'); g.save(); g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.clip(); g.rotate(-.25); g.fillStyle = '#ffb4bf'; g.fillRect(-90, -44, 180, 18); g.fillRect(-90, 30, 180, 14); g.fillStyle = '#40205030'; g.beginPath(); g.arc(-30, 34, 92, 0, TAU); g.rect(200, -200, -400, 400); g.fill('evenodd'); g.restore(); g.save(); g.rotate(-.25); g.strokeStyle = '#ffe9bf'; g.lineWidth = 15; g.beginPath(); g.ellipse(0, 6, 126, 30, 0, 0, PI); g.stroke(); g.restore(); g.strokeStyle = INK; g.lineWidth = 4.5; for (const e of [-20, 20]) { g.beginPath(); g.arc(e, -18, 9, .2, PI - .2); g.stroke(); } }, 150, 110, 1);
    P('planet2', 190, 190, g => { circle(g, 0, 0, 80, '#6cc9b8'); g.save(); g.beginPath(); g.arc(0, 0, 80, 0, TAU); g.clip(); oval(g, -30, -40, 40, 22, '#a6e6c4', .3); oval(g, 44, 20, 36, 26, '#a6e6c4', -.5); oval(g, -40, 48, 26, 16, '#a6e6c4'); oval(g, 46, 54, 70, 60, '#20406030'); g.restore(); g.strokeStyle = INK; g.lineWidth = 4.5; for (const e of [-20, 20]) { g.beginPath(); g.arc(e, 2, 9, .2, PI - .2); g.stroke(); } }, 95, 95, 1);
    P('comet', 300, 130, g => { g.fillStyle = rows(g, -130, 0, 60, 0, '#aee4ff00', '#aee4ffaa'); g.beginPath(); g.moveTo(-140, 30); g.quadraticCurveTo(0, -4, 70, -44); g.lineTo(100, 20); g.quadraticCurveTo(10, 34, -140, 30); g.fill(); g.translate(80, -12); starPath(g, 42, 5, .62); g.fillStyle = '#e8fbff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3.4; for (const e of [-10, 10]) { g.beginPath(); g.arc(e, 0, 5, .2, PI - .2); g.stroke(); } }, 150, 65, 1);
    return A;
  }
  const animalOf = (name, coat) => { const k = name + coat; let p = art.animal.get(k); if (!p) art.animal.set(k, p = animalPic(name, coat)); return p; };
  const shadeOf = name => art.shade[name] || (art.shade[name] = shadePic(name));

  /* ---------- the place: a pond at dusk, with hills behind, and the sky up to the stars ---------- */
  const SKY = [[-3, '#ffc79d'], [1.5, '#ffab9c'], [6, '#d98fc0'], [12, '#8f78cf'], [19, '#5560b4'], [28, '#343c88'], [42, '#1f2359'], [70, '#100f33']], SKY_LOW = -3, SKY_HIGH = 70;
  const paintSky = () => { const c = canvas(2, 730), g = c.getContext('2d'), s = g.createLinearGradient(0, 730, 0, 0); for (const [h, colour] of SKY) s.addColorStop((h - SKY_LOW) / (SKY_HIGH - SKY_LOW), colour); g.fillStyle = s; g.fillRect(0, 0, 2, 730); return c; };
  const paintStars = () => { const c = canvas(512, 512), g = c.getContext('2d'), r = random(5); for (let i = 0; i < 90; i++) { const x = 8 + r() * 496, y = 8 + r() * 496, big = r(); g.globalAlpha = .35 + r() * .65; if (big > .9) { g.save(); g.translate(x, y); starPath(g, 6, 4, .3); g.fillStyle = '#fff8dc'; g.fill(); g.restore(); } else circle(g, x, y, .8 + big * 1.3, '#fff8e4'); } return c; };
  const LAND = { w: 2100, h: 760, res: .7, sea: 560 };   // sea: how far down the picture the water line is
  function paintLand() {
    const c = canvas(LAND.w * LAND.res, LAND.h * LAND.res), g = c.getContext('2d'), r = random(11); g.scale(LAND.res, LAND.res); g.translate(LAND.w / 2, LAND.sea); g.lineCap = g.lineJoin = 'round'; const W = LAND.w / 2;
    const ridge = (y, a, b, p, fill) => { g.beginPath(); g.moveTo(-W, 20); for (let x = -W; x <= W; x += 12) g.lineTo(x, y - a * sin(x / 260 + p) - b * sin(x / 97 + p * 2.3)); g.lineTo(W, 20); g.fillStyle = fill; g.fill(); return x => y - a * sin(x / 260 + p) - b * sin(x / 97 + p * 2.3); };
    circle(g, -520, -176, 120, '#fff0c855'); circle(g, -520, -176, 84, '#fff3cf'); ridge(-250, 70, 22, .6, '#d793bb'); ridge(-170, 52, 20, 2.4, '#b57bb4'); const back = ridge(-100, 34, 15, 4.4, '#8f68a8');
    for (let i = 0; i < 46; i++) { const x = -W + r() * W * 2, y = back(x) + 6, h = 46 + r() * 62, d = r() < .5 ? '#7d5a9b' : '#74548f'; g.fillStyle = d; for (let k = 0; k < 3; k++) { const q = h * (1 - k * .27), w = h * (.34 - k * .07); g.beginPath(); g.moveTo(x - w, y - h * k * .25); g.quadraticCurveTo(x, y - q * .5 - h * k * .2, x, y - h * .5 - h * k * .25); g.quadraticCurveTo(x, y - q * .5 - h * k * .2, x + w, y - h * k * .25); g.fill(); } }
    const shore = ridge(-30, 15, 7, 1.2, '#6a5190');
    for (const [x, s] of [[-760, 1], [690, 1.15], [860, .85], [-930, .8]]) { const y = shore(x) + 8; g.fillStyle = '#54406f'; g.beginPath(); g.moveTo(x - 15 * s, y); g.quadraticCurveTo(x - 6 * s, y - 90 * s, x - 9 * s, y - 180 * s); g.lineTo(x + 10 * s, y - 180 * s); g.quadraticCurveTo(x + 6 * s, y - 90 * s, x + 17 * s, y); g.fill(); for (const [a, b, q, k] of [[0, -230, 78, 0], [-58, -192, 54, 0], [60, -196, 56, 0], [8, -248, 62, 1], [-50, -206, 38, 1], [58, -214, 38, 1]]) circle(g, x + a * s, y + b * s, q * s, k ? '#7f67ab' : '#66508f'); }
    // little houses with their lights on
    for (const x of [-330, -255, 420]) { const y = shore(x) + 4; g.fillStyle = '#5d4680'; g.fillRect(x - 24, y - 38, 48, 42); shape(g, `M${x - 32} ${y - 36} L${x} ${y - 66} L${x + 32} ${y - 36}Z`, '#4a3768'); g.fillStyle = '#ffdc8a'; g.fillRect(x - 8, y - 28, 16, 16); }
    // the water, with the sky in it
    g.fillStyle = rows(g, 0, 0, 0, LAND.h - LAND.sea, '#f3a6b4', '#a983c4', '#5f62a8', '#454a8c'); g.fillRect(-W, 0, W * 2, LAND.h); g.fillStyle = '#ffe9c9'; for (let i = 0; i < 64; i++) { const y = 6 + r() * r() * 190, x = i < 22 ? -520 + (r() - .5) * 170 : -W + r() * W * 2; g.globalAlpha = (i < 22 ? .75 : .3) * (1 - y / 230); g.beginPath(); g.ellipse(x, y, 16 + r() * 42, 2.2, 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
    return c;
  }
  // the stump in the pond that it all stands on. Its top is 0
  const stumpPic = wide => pic(wide + 240, 250, g => {
    const w = wide / 2, r = random(wide); oval(g, 0, 92, w + 92, 20, '#3a3f7f55');
    shape(g, `M${-w} 4 L${w} 4 Q${w - 2} 50 ${w + 34} 92 Q${w + 6} 90 ${w - 18} 104 Q0 120 ${-w + 18} 104 Q${-w - 6} 90 ${-w - 34} 92 Q${-w + 2} 50 ${-w} 4Z`, rows(g, 0, 0, 0, 110, '#9a6a4e', '#7b4f45', '#5a3b46'), '#4d313c', 4);
    g.strokeStyle = '#5a3b4699'; g.lineWidth = 4; for (let i = 0; i < wide / 26; i++) { const x = -w + 14 + i * 26 + r() * 8; g.beginPath(); g.moveTo(x, 26); g.quadraticCurveTo(x + 5 - r() * 10, 56, x + (x / w) * 14, 78 + r() * 16); g.stroke(); }
    oval(g, -w * .35, 58, 15, 18, '#3d2735'); oval(g, -w * .35, 60, 11, 14, '#ffce7a'); g.fillStyle = '#3d2735'; g.fillRect(-w * .35 - 1.5, 46, 3, 28); g.fillRect(-w * .35 - 12, 58, 24, 3);
    shape(g, `M${-w - 9} 9 Q${-w - 9} 0 ${-w + 2} 0 L${w - 2} 0 Q${w + 9} 0 ${w + 9} 9 ${Array.from({ length: round(wide / 27) }, (_, i, n = round(wide / 27)) => { const x1 = w + 9 - (wide + 18) * i / n, x2 = w + 9 - (wide + 18) * (i + 1) / n; return `Q${(x1 + x2) / 2} ${24 + (i * 7 % 4) * 7} ${x2} 10`; }).join(' ')}Z`, '#8ecb74', '#4f8a57', 3.5);
    g.strokeStyle = '#c9f09d'; g.lineWidth = 4; g.beginPath(); g.moveTo(-w + 6, 5); g.lineTo(w - 6, 5); g.stroke();
    for (const [x, s] of [[-w - 22, 1], [w + 26, .8]]) { g.save(); g.translate(x, 92); g.scale(s, s); g.fillStyle = '#fff0dc'; g.fillRect(-5, -26, 10, 26); shape(g, 'M-22 -24 Q-20 -48 0 -48 Q20 -48 22 -24Z', '#f2768a', '#a93f5c', 3); circle(g, -8, -34, 4, '#ffe3e3'); circle(g, 8, -38, 3.4, '#ffe3e3'); g.restore(); }
  }, wide / 2 + 120, 60);
  const reedsPic = k => pic(220, 300, g => { const r = random(k + 3); for (let i = 0; i < 15; i++) { const x = -80 + i * 11, h = 90 + r() * 130, l = (r() - .5) * 50; g.strokeStyle = i % 3 ? '#3f3a72' : '#524a8a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x, -h * .5, x + l, -h); g.stroke(); if (i % 4 === 1) { g.strokeStyle = '#7a4a58'; g.lineWidth = 15; g.beginPath(); g.moveTo(x + l * .8, -h * .84); g.lineTo(x + l, -h); g.stroke(); } } }, 110, 250);
  const lilyPic = k => pic(170, 70, g => { oval(g, 0, 6, 70, 16, '#2d3a6a66'); g.beginPath(); g.ellipse(0, 0, 70, 16, 0, .25, TAU - .12); g.lineTo(0, 0); g.closePath(); g.fillStyle = '#6fae7c'; g.fill(); g.strokeStyle = '#3f7d62'; g.lineWidth = 3; g.stroke(); if (k) { for (const a of [-.9, -.45, 0, .45, .9]) { g.save(); g.translate(-22, -4); g.rotate(a); oval(g, 0, -15, 7, 16, abs(a) > .6 ? '#f59ab5' : '#ffc4d4'); g.restore(); } circle(g, -22, -8, 6, '#ffe07a'); } }, 85, 42);

  /* ================= starting and stopping ================= */
  const VIEW = 900, FLOOR = -190;             // units down the screen, and the lowest that's ever seen
  const SOFT_SKY = .62;                       // the sky and hills are soft, so they're painted smaller: it's what costs the most while the view moves
  const MOST_STEPS = 3, HELP = 20, TAP_MS = 280, TAP_PX = 18, BITS = 90;
  // what's in the sky past the star: [BLOCKs up, picture, x, y's bob, what's said]
  const SIGHTS = [[13, 'cloud0', -430], [16, 'birds', 400, 5, 'birds'], [20, 'cloud1', -360], [22.5, 'whale', 380, 9, 'whale'], [27, 'balloon', -390, 12, 'balloon'], [31, 'cloud0', 420], [35, 'moon', -370, 4, 'moon'], [41, 'comet', 380, 8], [46, 'planet', -380, 6, 'planet'], [52, 'planet2', 390, 6, 'planet']];
  const UP_ART = '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="#4a56b0"/><circle cx="48" cy="60" r="4" fill="#fff3b0"/><circle cx="152" cy="48" r="5" fill="#fff3b0"/><circle cx="160" cy="104" r="3.5" fill="#fff3b0"/><circle cx="40" cy="112" r="3" fill="#fff3b0"/><path d="M100 30 L146 86 L118 86 L118 124 L82 124 L82 86 L54 86Z" fill="#ffe27a" stroke="#fff8d8" stroke-width="5" stroke-linejoin="round"/><rect x="62" y="134" width="76" height="17" rx="8" fill="#f7a95c"/><rect x="52" y="154" width="96" height="17" rx="8" fill="#7cc6e8"/></svg>';
  const DONE_ART = '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="#3fa860"/><path d="M54 104 L88 138 L148 66" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const AGAIN_ART = '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="#e5813f"/><path d="M146 84 A50 50 0 1 0 150 112" fill="none" stroke="#fff" stroke-width="20" stroke-linecap="round"/><path d="M158 50 L154 98 L112 78Z" fill="#fff"/></svg>';
  const CSS = `
  .stackSky { position: absolute; inset: 0; overflow: hidden; background: #d98fc0; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .stackSky canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .stackSky button { position: absolute; border: 0; padding: 0; background: none; touch-action: none; transition: transform .25s, opacity .25s; }
  .stackSky button svg { display: block; width: 100%; height: 100%; pointer-events: none; }
  .stackSky .stackDone { left: 14px; top: 14px; width: 72px; height: 72px; }
  .stackSky .stackPick { top: 50%; width: min(32vh, 26vw); height: min(32vh, 26vw); margin-top: max(-16vh, -13vw); }
  .stackSky .stackPick.stackLeft { right: 63%; } .stackSky .stackPick.stackRight { left: 63%; }
  .stackSky button.stackAway { opacity: 0; transform: scale(.4); pointer-events: none; }
  .stackSky .stackVeil { position: absolute; inset: 0; pointer-events: none; background: #2b2a63; opacity: 1; transition: opacity .7s; }
  `;
  function readBest(level) { try { return +(JSON.parse(localStorage.getItem('stackBest') || '{}')[level]) || 0; } catch (e) { return 0; } }
  function keepBest(level, high) { try { const all = JSON.parse(localStorage.getItem('stackBest') || '{}'); all[level] = high; localStorage.setItem('stackBest', JSON.stringify(all)); } catch (e) {} }

  function start(o) {
    stop();
    if (!document.getElementById('stackCss')) { const c = document.createElement('style'); c.id = 'stackCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'stackSky'; wrap.innerHTML = `<canvas></canvas><button class="stackDone stackAway">${DONE_ART}</button><button class="stackPick stackLeft stackAway">${DONE_ART}</button><button class="stackPick stackRight stackAway">${UP_ART}</button><div class="stackVeil"></div>`; o.root.appendChild(wrap);
    art = art || makeArt();
    const level = lim(round(+o.level || 1), 1, 3), seed = o.seed ?? floor(Math.random() * 1e9), T = makeTower(level, seed), cv = wrap.querySelector('canvas'), el = q => wrap.querySelector(q);
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), veil: el('.stackVeil'), doneButton: el('.stackDone'), left: 0, topPx: 0, leftButton: el('.stackLeft'), rightButton: el('.stackRight'), T, level, seed, rnd: random(seed + 99), t: 0, mode: 'show', mt: 0, quality: o.quality || min(1.25, max(1, devicePixelRatio || 1)), fixed: !!o.quality, frames: 0, slow: 0, rate: 1, acc: 0, w: 0, hgt: 0,
      cam: { top: 0, h: 0, k: 1, l: 0, was: -1 }, finger: null, palms: new Set(), carry: { x: 0, y: 900, arrive: 0, tilt: 0, v: 0, turn: 0, snapped: 0, drop: null, rx: 0, ry: 0, free: false, stale: true }, owl: { x: 300, y: 1100, a: 0 }, wait: .3, frog: { b: null, lx: -T.rule.base * BLOCK * .36, ly: 0, x: 0, y: 0, hop: null, goal: 0 },
      swim: [], bits: Array.from({ length: BITS }, () => ({ on: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, life: 1, t: 0, size: 1, up: 0, a: 0, spin: 0 })), nextBit: 0, sway: 0, swayV: 0, edge: 99, words: {}, idle: 0, hint: null, night: 0, lit: 0, lamps: 0, best: readBest(level), bestAtStart: 0, bestSaid: false, peak: 0, highest: 0, placed: 0, falls: 0, still: 0, nextZed: 2, nextNote: 2.5, jobs: [], seen: {}, puffs: 0 };
    s.bestAtStart = s.best; s.sky = paintSky(); s.stars = paintStars(); s.land = paintLand(); s.stump = stumpPic(T.rule.base * BLOCK); s.reeds = [reedsPic(0), reedsPic(1)]; s.lily = [lilyPic(0), lilyPic(1)]; for (const k of ['back', 'clear']) { s[k] = canvas(2, 2); s[k].g = s[k].getContext('2d', { alpha: false }); }
    s.tide = pic(4, 130, g => { g.fillStyle = rows(g, 0, 0, 0, 130, '#8f7cc000', '#7d74bcd0', '#565ca4f2', '#454a8c'); g.fillRect(0, 0, 4, 130); }, 0, 0, 1);
    for (const q of T.queue) { animalOf(q.kind, q.coat); shadeOf(q.kind); }
    if (o.sounds !== false && window.readyNow) for (const k in SOUNDS) s.jobs.push(() => readyNow('stack' + k, SOUNDS[k][0], SOUNDS[k][1]));
    for (const kind in T.rule.often) { for (const coat of [0, 1]) s.jobs.push(() => animalOf(kind, coat)); s.jobs.push(() => shadeOf(kind)); }
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s);
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const b of wrap.querySelectorAll('button')) { b.addEventListener('pointerdown', e => { e.preventDefault(); b.held = s.t; }); b.addEventListener('pointerup', e => { const r = b.getBoundingClientRect(); if (st === s && !s.paused && b.held !== undefined && e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) pressed(s, b); b.held = undefined; }); }
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    aim(s, 1); draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = 0;
    for (const c of [s.cv, s.back, s.clear, s.sky, s.stars, s.land, s.stump.c]) c.width = c.height = 0;   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  function fit(s) {
    const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.left = b.left; s.topPx = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.hgt && s.cv.width === round(w * s.quality)) return;
    if (s.w && (w !== s.w || h !== s.hgt)) letGo(s); s.w = w; s.hgt = h; for (const c of [s.cv, s.clear]) { c.width = round(w * s.quality); c.height = round(h * s.quality); } s.back.width = round(w * s.quality * SOFT_SKY); s.back.height = round(h * s.quality * SOFT_SKY); s.cam.was = -1; ladderPics(s); if (s.raf) { aim(s, 1); draw(s); }
  }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop);
    if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16.7; if (s.manual) { s.last = now; return; }
    // nothing but the owl's wings moving: a picture now and then is enough
    if (s.still > 1.5 && !s.jobs.length && !s.finger && gap < 46) return;
    s.last = now; for (let n = s.rate; n > 0 && st === s; n--) move(s, min(gap, 50) / 1000); if (st !== s) return; draw(s);
    if (s.jobs.length) { s.jobs.shift()(); if (!s.opened && s.t > .2) { s.opened = true; s.veil.style.opacity = 0; } } else if (s.still < 1.5) tooSlow(s, gap);
  }
  // most frames late for two seconds: fewer, bigger dots, then no twinkles either
  function tooSlow(s, gap) { if (s.fixed || gap > 200) return; s.frames++; if (gap > 21) s.slow++; if (s.frames < 100) return; if (s.slow > 50) { if (s.quality > .95) { s.quality = .9; fit(s); } else if (!s.plain) s.plain = true; else if (s.quality > .7) { s.quality = .66; fit(s); } } s.frames = s.slow = 0; }

  /* ---------- words and sounds ---------- */
  // one at a time, never cutting one off. much: 1 now and then, 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s) return; const now = s.t; if (much < 3 && now - (s.words[k] ?? -99) < (much === 1 ? 16 : 7)) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    if (much === 1 && now - (s.spoke ?? -99) < 4) return;
    s.words[k] = s.spoke = now; const talk = s.talking = { until: now + 3 }; s.speak = () => Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .2); });
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 2.5) word(n.k, n.much); } }
  const noise = random(1), fall = (t, d) => Math.exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = t => min(1, t * 140);
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], note = i => 196 * 2 ** (SCALE[i] / 12);
  const SOUNDS = {   // [seconds, wave, volume]
    pick: [.16, t => .4 * on(t) * sin(TAU * (380 * t + 900 * t * t)) * fall(t, 18), .35], tick: [.05, t => .5 * on(t) * tone(900, t) * fall(t, 90), .16], turn: [.24, t => .3 * on(t) * sin(TAU * (300 * t + 700 * t * t)) * fall(t, 9) + .1 * (noise() * 2 - 1) * sin(PI * min(1, t / .24)), .45],
    drop: [.34, t => .3 * sin(TAU * (620 * t - 620 * t * t)) * sin(PI * min(1, t / .34)), .32], flap: [.2, t => .25 * (noise() * 2 - 1) * sin(PI * t / .2) ** 2, .14], squeak: [.2, t => .35 * on(t) * sin(TAU * (700 * t + 1400 * t * t)) * fall(t, 14), .2],
    wobble: [.9, t => .4 * sin(TAU * 170 * t + 5 * sin(TAU * 5.2 * t)) * min(1, t * 9) * fall(t, 3.2), .5], sigh: [.6, t => (.14 * (noise() * 2 - 1) + .16 * sin(TAU * (360 * t - 170 * t * t))) * sin(PI * t / .6) ** 2, .4], snore: [1.1, t => .2 * sin(TAU * (95 + 30 * t) * t) * (.6 + .4 * sin(TAU * 24 * t)) * sin(PI * t / 1.1) ** 2, .16],
    splash: [.8, t => .42 * (noise() * 2 - 1) * on(t) * fall(t, 6) + .22 * sin(TAU * (240 + 480 * t) * t) * fall(t, 8), .5], giggle: [.62, t => { const u = t % .15; return .34 * on(u) * sin(TAU * ((560 + 60 * floor(t / .15)) * u + 1300 * u * u)) * fall(u, 20) * (t < .6 ? 1 : 0); }, .4],
    ribbit: [.3, t => .34 * sin(TAU * (210 + 260 * t) * t) * (.5 + .5 * sin(TAU * 42 * t)) * sin(PI * min(1, t / .3)), .32], hop: [.2, t => .4 * on(t) * sin(TAU * (260 * t + 900 * t * t)) * fall(t, 12), .26], gust: [1.5, (() => { let low = 0; return t => { low += ((noise() * 2 - 1) - low) * .06; return 1.5 * low * sin(PI * t / 1.5); }; })(), .5],
    lamp0: [.5, t => .4 * on(t) * (tone(523, t) + .3 * tone(1569, t)) * fall(t, 7), .32], lamp1: [.5, t => .4 * on(t) * (tone(659, t) + .3 * tone(1977, t)) * fall(t, 7), .32], lamp2: [.5, t => .4 * on(t) * (tone(784, t) + .3 * tone(2352, t)) * fall(t, 7), .32], lamp3: [.5, t => .4 * on(t) * (tone(988, t) + .3 * tone(2964, t)) * fall(t, 7), .32],
    star: [2.6, t => [0, 4, 7, 12, 16, 19, 24].reduce((v, n, i) => { const u = t - i * .11; return u < 0 ? v : v + .2 * min(1, u * 60) * (tone(392 * 2 ** (n / 12), u) + .3 * tone(1178 * 2 ** (n / 12), u)) * fall(u, 2.2); }, 0), .6], best: [1.2, t => [0, 7, 12, 16].reduce((v, n, i) => { const u = t - i * .09; return u < 0 ? v : v + .25 * on(u) * tone(523 * 2 ** (n / 12), u) * fall(u, 4); }, 0), .45],
    night: [3.4, t => [7, 4, 0, 4, 2, 0].reduce((v, n, i) => { const u = t - i * .42; return u < 0 ? v : v + .28 * min(1, u * 50) * (tone(392 * 2 ** (n / 12), u) + .2 * tone(1568 * 2 ** (n / 12), u)) * fall(u, 2.6); }, 0), .45], press: [.12, t => .6 * on(t) * sin(TAU * (420 * t + 900 * t * t)) * fall(t, 24), .5],
  };
  // a soft thump with a note in it, higher up the scale as the tower grows; and a music box
  for (let i = 0; i < 8; i++) SOUNDS['land' + i] = [.5, t => .55 * on(t) * sin(TAU * (120 - 180 * min(t, .2)) * t) * fall(t, 24) + .34 * on(t) * (tone(note(i), t) + .22 * tone(note(i) * 4, t) * fall(t, 20)) * fall(t, 8), .6];
  for (let i = 0; i < 6; i++) SOUNDS['box' + i] = [1.3, t => .34 * min(1, t * 200) * (tone(note(i) * 2, t) + .18 * tone(note(i) * 5.4, t) * fall(t, 12)) * fall(t, 3.6) * min(1, (1.3 - t) * 8), .14];
  function sound(k, loud = 1) { const s = st; if (!s || s.silent || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('stack' + k, secs, wave, vol * loud); }
  // now and then a few quiet notes
  function music(s) { if (s.t < s.nextNote) return; if (!s.tune) { s.tune = 3 + floor(s.rnd() * 4); s.nextNote = s.t + 3 + s.rnd() * 4; return; } s.tune--; s.tuneAt = lim((s.tuneAt ?? 2) + [-2, -1, 1, 1, 2][floor(s.rnd() * 5)], 0, 5); sound('box' + s.tuneAt); s.nextNote = s.t + (s.rnd() < .3 ? .4 : .8); }

  /* ---------- fingers ----------
     A finger anywhere carries the animal; the handlers only note where it is. On the animal it keeps its place under the finger, anywhere else the animal
     flies to it. A quick tap: on the animal turns it (from level 2), elsewhere drops it there. One finger has it; others do nothing, unless the first
     has only been resting. */
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    const now = performance.now(), x = e.clientX - s.left, y = e.clientY - s.topPx; s.idle = 0; s.hint = null; if (s.mode === 'show' && s.mt > .5) s.mt = max(s.mt, 2.3);
    if (s.finger && (now - s.finger.at < 400 || s.finger.moved)) { s.palms.add(e.pointerId); return; } if (s.finger) s.palms.add(s.finger.id);
    s.finger = { id: e.pointerId, x, y, x0: x, y0: y, at: now, moved: false, fresh: true, onIt: false, ox: 0, oy: 0 }; s.still = 0;
  }
  function onMove(e) { const s = st; if (!s) return; const f = s.finger; if (!f || f.id !== e.pointerId) return; f.x = e.clientX - s.left; f.y = e.clientY - s.topPx; if (!f.moved && hypot(f.x - f.x0, f.y - f.y0) > TAP_PX) f.moved = true; }
  function onUp(e) {
    const s = st; if (!s) return; if (s.palms.delete(e.pointerId)) return; const f = s.finger; if (!f || f.id !== e.pointerId) return; s.finger = null; if (e.type !== 'pointerup') { s.carry.drop = null; return; }
    if (e.clientX !== undefined) { f.x = e.clientX - s.left; f.y = e.clientY - s.topPx; } f.tap = !f.moved && performance.now() - f.at < TAP_MS; s.lifted = f;
  }
  const letGo = s => { s.finger = s.lifted = null; s.palms.clear(); s.carry.drop = null; };
  function pressed(s, b) {
    if (s.t - (s.choiceAt || 0) < .6 || b.classList.contains('stackAway')) return; sound('press');
    if (b !== s.rightButton) finish(s); else if (s.mode === 'again') startAgain(s); else goOn(s);
  }
  const showPicks = (s, yes) => { s.leftButton.classList.toggle('stackAway', !yes); s.rightButton.classList.toggle('stackAway', !yes); s.choiceAt = s.t; };
  function setMode(s, mode) { s.mode = mode; s.mt = 0; }
  function goOn(s) { showPicks(s, false); s.T.beyond = true; s.peak = s.T.high; s.doneButton.classList.remove('stackAway'); setMode(s, 'play'); s.wait = .2; s.idle = 0; word('higher', 3); const top = s.T.pieces.reduce((a, b) => b.t > a.t ? b : a); hopTo(s, top); s.frog.hop.T = .7; }
  function startAgain(s) {   // everyone into the water, and a new tower
    showPicks(s, false); s.doneButton.classList.add('stackAway'); for (const b of s.T.pieces) if (b.y < s.cam.top + 50) swimmer(s, b); s.placed += s.T.placed; s.falls += s.T.falls; sound('splash'); sound('giggle');
    s.T = makeTower(s.level, ++s.seed); s.frog.b = null; s.frog.hop = null; s.frog.lx = -s.T.rule.base * BLOCK * .36; s.frog.ly = 0; s.lit = 0; s.lamps = 0; s.night = .5; s.cam.was = -1; s.peak = 0; s.carry.stale = true; s.wait = 1; s.seen = {}; setMode(s, 'play'); word('stack', 3);
  }
  function finish(s) { showPicks(s, false); s.doneButton.classList.add('stackAway'); letGo(s); s.T.hand = null; setMode(s, 'end'); word('night', 3); sound('night'); }

  /* ================= moving everything on ================= */
  const KX = (s, x) => (x - s.cam.l) * s.cam.k, KY = (s, y) => (s.cam.top - y) * s.cam.k, UX = (s, x) => x / s.cam.k + s.cam.l, UY = (s, y) => s.cam.top - y / s.cam.k;
  function bit(s, kind, x, y, vx, vy, life, size, up = 0) { const b = s.bits[s.nextBit]; s.nextBit = (s.nextBit + 1) % BITS; b.on = true; b.kind = kind; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = life; b.t = 0; b.size = size; b.up = up; b.a = s.rnd() * TAU; b.spin = (s.rnd() - .5) * 6; }
  const burst = (s, kind, x, y, n, v, size, life = .8, up = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + s.rnd(), q = v * (.5 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * q, sin(a) * q, life * (.7 + s.rnd() * .6), size * (.6 + s.rnd() * .7), up); } };
  const swayAt = (s, y) => s.sway && y > 0 ? s.sway * min(1.15, y / max(160, s.T.top)) : 0;

  // where the view is going. now: straight there
  function aim(s, now, dt = 0) {
    const c = s.cam, T = s.T, wide = s.w / s.hgt, narrow = max(VIEW, 820 / wide); let h = narrow, top = max(FLOOR + h, (s.mode === 'end' ? T.top : min(T.top, T.high + 2.5 * BLOCK)) + 475);
    if (s.mode === 'win' || s.mode === 'choose') top = max(top, T.goal + 400); if (s.mode === 'show' || s.mode === 'end') { const all = (s.mode === 'show' ? T.goal + 330 : T.top + 300) - FLOOR, u = s.mode === 'show' ? 1 - ease((s.mt - .9) / 1.6) : ease(s.mt / 1.7), wideH = max(h, all); top = lerp(top, FLOOR + wideH, u); h = lerp(h, wideH, u); }
    if (now || s.mode === 'show' || s.mode === 'end' && s.mt > .05 && (s.camGlide = true)) { if (now || s.mode === 'show') { c.top = top; c.h = h; } else { const k = 1 - Math.exp(-dt * 5); c.top += (top - c.top) * k; c.h += (h - c.h) * k; } }
    else { const k = 1 - Math.exp(-dt * (top < c.top ? 1.9 : 2.8)); c.top += abs(top - c.top) < 1.2 ? 0 : (top - c.top) * k; c.h += abs(h - c.h) < .4 ? 0 : (h - c.h) * k; }
    c.k = s.hgt / c.h; c.l = -s.w / 2 / c.k;
  }

  function move(s, dt) {
    s.t += dt; s.mt += dt; const T = s.T; if (s.speak) { const f = s.speak; s.speak = null; f(); }
    s.acc = min(s.acc + dt, STEP * MOST_STEPS + .001); while (s.acc >= STEP) { s.acc -= STEP; if (T.falling) { T.falling.px = T.falling.x; T.falling.py = T.falling.y; } stepTower(T); }
    if (T.news.length) { const news = T.news; T.news = []; for (const n of news) happened(s, n); }
    if (s.mode === 'show' && s.mt > 2.5) { setMode(s, 'play'); word('stack', 3); }
    if (s.mode === 'win') winning(s, dt); else if (s.mode === 'choose' && s.mt > 40) { finish(s); }
    if (s.mode === 'end') { s.night = min(1, s.night + dt); if (s.mt > 4.6) { ended(s); return; } }
    if (s.mode === 'play' && T.beyond) { s.peak = max(s.peak, T.high); if (T.calm > .7 && !T.falling && T.high < s.peak * .55) { s.rightButton.innerHTML = AGAIN_ART; s.doneButton.classList.add('stackAway'); setMode(s, 'again'); showPicks(s, true); letGo(s); } }
    if (s.mode === 'again' && s.mt > 40) { finish(s); }
    carrying(s, dt); frogOn(s, dt); moods(s, dt); swimming(s, dt); talking(s); if (s.mode !== 'end') music(s);
    // swaying: how the tower shows it's been bumped
    const tall = max(1, T.top / BLOCK), stiff = 10 / (1 + tall * .05); if (abs(s.sway) > .2 || abs(s.swayV) > 2) { s.swayV += (-stiff * stiff * s.sway - s.swayV * (s.edge < 16 ? 1.5 : 2.6)) * dt; s.sway = lim(s.sway + s.swayV * dt, -24, 24); } else s.sway = s.swayV = 0; if (T.gust > 0) s.swayV += T.blow * 30 * dt;
    for (const b of s.bits) if (b.on) { b.t += dt; if (b.t > b.life) { b.on = false; continue; } b.vy += b.up * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; if (b.kind === 'puff' || b.kind === 'ring') { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } if (b.kind === 'drop' && b.y < WATER - 20) b.on = false; }
    const top = s.cam.top; aim(s, 0, dt); const busy = s.finger || T.falling || T.space.awake || s.sway || s.frog.hop || s.swim.length || s.carry.arrive < 1 || s.carry.drop || s.mode !== 'play' || abs(top - s.cam.top) > .05 || s.hint; s.still = busy ? 0 : s.still + dt;
    // zzz
    if (s.t > s.nextZed) { s.nextZed = s.t + 1.6 + s.rnd() * 1.6; const all = T.pieces.filter(b => b.asleep && b.y < s.cam.top && b.y > s.cam.top - s.cam.h); if (all.length) { const b = all[floor(s.rnd() * all.length)], f = b.kind.face; bit(s, 'zed', b.x + swayAt(s, b.y) + 30, b.y + 30, 16, 34, 2, .8); if (s.rnd() < .3) sound('snore'); } }
    if (s.mode === 'play' && s.carry.arrive >= 1 && T.hand && !s.finger) { s.idle += dt; if (s.o.hint !== false && s.idle > HELP && !s.hint && !T.space.awake) { const p = goodPlaces(T, .2)[0]; if (p) { s.hint = { x: p.x, turns: p.turns, y: 0, t: 0, b: placeHint(T, p) }; } } if (s.hint) s.hint.t += dt; }
    if (T.beyond) for (const q of SIGHTS) if (q[4] && !s.seen[q[0]] && T.high > q[0] * BLOCK - 260 && T.calm > .5) { s.seen[q[0]] = true; word(q[4], 2); }
    s.rung = (s.rung || 0) + (lim(T.high / BLOCK / (s.ladderTo || T.rule.goal), 0, 1) - (s.rung || 0)) * min(1, dt * 5);
    const lamps = T.won ? 9 : T.held > 0 ? min(9, 1 + 2 * floor(T.held / HOLD * 4.6)) : 0; if (lamps !== s.lamps) { if (lamps > s.lamps && !T.won) sound('lamp' + min(3, (lamps - 1) / 2)); s.lamps = lamps; }
  }
  const placeHint = (T, p) => { const b = T.hand, was = [b.x0, b.b, b.turns]; b.turns = p.turns; placeAt(b, p.x, 0); const at = restingPlace(T, b, p.x), q = { x: 0, y: 0, a: 0 }; placeAt(b, at.x, at.y); q.x = b.x; q.y = b.y; q.a = b.a; b.turns = was[2]; placeAt(b, was[0], was[1]); return q; };
  function ended(s) { const T = s.T, r = { tries: 1, high: round(max(s.highest, T.high) / BLOCK * 2) / 2, goal: T.rule.goal, best: round(s.best * 2) / 2, pieces: s.placed + T.placed, falls: s.falls + T.falls }, done = s.o.onDone; stop(); if (done) done(r); }

  // what the rules say has happened
  function happened(s, n) {
    const T = s.T, b = n.b;
    if (n.what === 'land') {
      const W = weigh(T); s.edge = W.least; b.squash = 1; b.awake = .8; sound('land' + min(7, floor(b.y / BLOCK / max(1.4, T.rule.goal / 7)))); const near = s.edge < 14, side = b.x >= 0 ? 1 : -1; s.swayV += side * (near ? 120 : 22 + 10 * min(4, b.m)) * min(1, .35 + b.y / 700);
      for (let i = 0; i < 6; i++) bit(s, 'puff', b.l + (b.r - b.l) * (i < 3 ? 0 : 1), b.b + 6, (i < 3 ? -1 : 1) * (30 + s.rnd() * 70), 8 + s.rnd() * 26, .5, .3 + s.rnd() * .3); if (near) { sound('wobble'); word('wobble', 2); s.scare = 1.1; } s.wait = .45; if (s.frog.b === null && !s.frog.hop || (s.frog.x > b.l - 14 && s.frog.x < b.r + 14 && abs(s.frog.y - b.b) < 70)) hopTo(s, b, null, 0, true);
    }
    if (n.what === 'stood') { const up = T.high > (s.saidHigh || 0) + 20; if (up) { s.saidHigh = T.high; word(s.rnd() < .6 ? 'up' : 'higher'); } climb(s); if (T.high > s.highest) s.highest = T.high; const blocks = T.high / BLOCK; if (blocks > s.best + .2) { s.best = blocks; keepBest(s.level, blocks); if (s.bestAtStart > 2 && !s.bestSaid && T.beyond) { s.bestSaid = true; word('best', 2); sound('best'); burst(s, 'sparkle', 0, T.high + 60, 16, 260, 1, 1, -200); } } }
    if (n.what === 'high') { s.edge = weigh(T).least; if (T.high < (s.saidHigh || 0) - 120) s.saidHigh = T.high; }
    if (n.what === 'splash') { swimmer(s, b); sound('splash'); word(T.recent.filter(Boolean).length > 2 ? 'uhoh' : 'splash', 2); s.carry.stale = true; if (s.wait < .7 && !T.hand) s.wait = .7; }
    if (n.what === 'gust') { sound('gust'); word('windy', 2); s.gustBits = 1; for (let i = 0; i < 12; i++) bit(s, 'leaf', -T.blow * (s.w / s.cam.k / 2 + s.rnd() * 300), s.cam.top - s.rnd() * s.cam.h * .8, T.blow * (620 + s.rnd() * 300), (s.rnd() - .4) * 60, 1.9, .9 + s.rnd() * .5); }
    if (n.what === 'hold') word('hold', 2); if (n.what === 'won') { setMode(s, 'win'); s.win = 0; letGo(s); }
  }
  function winning(s, dt) {
    const T = s.T, was = s.win; s.win += dt; const at = t => was < t && s.win >= t;
    if (at(.05)) { const f = s.frog, y = starY(T) - 52; f.hop = { x0: f.x, y0: f.y, t: 0, T: .9, b: null, lx: 0, ly: y, high: 90 }; sound('ribbit'); }
    if (at(.95)) { s.lit = 1; sound('star'); word('win', 3); burst(s, 'spark', 0, starY(T), 22, 420, 1.2, 1.3, -120); burst(s, 'sparkle', 0, starY(T), 18, 260, 1.1, 1.6, -160); if (T.high > s.highest) s.highest = T.high; }
    if (at(1.7)) burst(s, 'sparkle', -200, starY(T) - 80, 12, 240, 1, 1.3, -200); if (at(2.2)) burst(s, 'sparkle', 210, starY(T) - 40, 12, 240, 1, 1.3, -200);
    if (s.win > 1) s.night = min(1, s.night + dt * .8); if (at(3.3)) { s.rightButton.innerHTML = UP_ART; setMode(s, 'choose'); showPicks(s, true); }
  }
  const starY = T => T.goal + 2.3 * BLOCK;

  /* ---------- the animal being carried, and the owl ---------- */
  function carrying(s, dt) {
    const T = s.T, c = s.carry, o = s.owl, camTop = s.cam.top; let b = T.hand;
    if (!b && !T.falling && !T.held && s.mode === 'play') { s.wait -= dt; if (s.wait <= 0) { b = takeNext(T); b.spin = 0; c.arrive = 0; c.x = lim(c.x, -180, 180); c.snapped = snapTo(T, b, c.x); c.y = camTop + 40; c.stale = true; c.drop = null; c.since = 0; s.lifted = null; o.x = o.x > 0 ? max(o.x, 200) : min(o.x, -200); o.y = camTop + 120; sound('flap'); } }
    if (b) {
      c.since += dt; c.arrive = min(1, c.arrive + dt / .55); const w = b.r - b.l, h = b.t - b.b, f = s.finger, hover = max(T.top + 34, camTop - 164 - h); b.spin = abs(b.spin || 0) < .01 ? 0 : b.spin * Math.exp(-dt * 16);
      let wantX = c.x, wantY = lerp(camTop + 60, hover, ease(c.arrive)), quick = 7, direct = false;
      if (f && s.mode === 'play') {
        if (f.fresh) { f.fresh = false; const X = UX(s, f.x), Y = UY(s, f.y), m = 46 / s.cam.k; f.onIt = abs(X - c.x) < w / 2 + m && Y > c.y - m && Y < c.y + h + 120 + m; f.ox = f.onIt ? c.x - X : 0; f.oy = f.onIt ? c.y - Y : -h / 2 + 46; if (f.onIt) { sound('pick'); b.awake = 9; } f.near = f.onIt; }
        if (f.onIt || f.moved || performance.now() - f.at > 130) { wantX = UX(s, f.x) + f.ox; wantY = UY(s, f.y) + f.oy; quick = 20; direct = f.near; b.awake = .5; if (!f.near && abs(wantX - c.x) < 26) f.near = true; }
      }
      const l = s.lifted; if (l) { s.lifted = null; if (s.mode === 'play' && c.since > .2) {
        if (l.tap && l.onIt && T.rule.turn) { const a = b.a; turnPiece(T); b.spin = a - b.a; if (b.spin > PI) b.spin -= TAU; sound('turn'); word('turn'); c.stale = true; }
        else { const far = (T.rule.base / 2 + 1) * BLOCK; c.drop = { x: l.onIt || l.moved ? c.x : l.tap ? lim(UX(s, l.x), -far, far) : c.x, t: 0 }; } } }
      if (c.drop) { wantX = c.drop.x; wantY = c.y; quick = 22; direct = false; c.drop.t += dt; }
      const to = snapTo(T, b, wantX), half = T.rule.snap * BLOCK; wantX = to + lim(wantX - to, -half, half) * (c.drop ? 0 : .34); if (to !== c.snapped) { c.snapped = to; c.stale = true; if (f) sound('tick'); }
      if (c.stale || T.space.awake) { const at = restingPlace(T, b, to); c.rx = at.x; c.ry = at.free ? WATER - 20 : at.y; c.free = at.free; c.stale = false; }
      const was = c.x; if (direct) c.x = wantX; else c.x += (wantX - c.x) * (1 - Math.exp(-dt * quick)); const low = abs(c.x - to) > half ? T.top + 12 : c.ry + 10; wantY = max(low, min(wantY, camTop - h - 60)); if (direct) c.y = wantY; else c.y += (wantY - c.y) * (1 - Math.exp(-dt * quick)); c.y = max(c.y, low);
      c.v += ((c.x - was) / max(dt, .004) - c.v) * min(1, dt * 12); c.tilt += (lim(-c.v * .00035, -.2, .2) - c.tilt) * min(1, dt * 14); placeAt(b, c.snapped, c.y);
      if (c.drop && (abs(c.x - to) < 14 || c.drop.t > .5)) { const y = c.y; if (letGoOf(T, to, y)) { T.falling.px = T.falling.x; T.falling.py = T.falling.y; T.falling.awake = 9; T.falling.spin = 0; sound('drop'); s.hint = null; } c.drop = null; }
    }
    // the owl, just above it; then away for the next
    const hb = T.hand, gone = camTop + 190, side = o.x >= 0 ? 1 : -1, tx = hb ? c.x : lim(o.x + side * 90, -330, 330), ty = hb ? c.y + (hb.t - hb.b) + 82 : s.mode === 'play' || s.mode === 'show' ? gone : camTop + 260, k = 1 - Math.exp(-dt * (hb ? 26 : 3)), ox = o.x; o.x += (tx - o.x) * k; o.y += (ty - o.y) * k; if (hb && o.y > ty + 160) o.y = ty + 160; o.a += (lim((o.x - ox) / max(dt, .004) * .0004, -.3, .3) - o.a) * min(1, dt * 10);
  }

  /* ---------- the frog: always on its way to the top ---------- */
  function topSpot(T, b) { let y = -1e9, x = b.x, n = 0, sum = 0; for (let i = 1; i < 8; i++) { const X = b.l + (b.r - b.l) * i / 8; let h = -1e9; for (const p of b.parts) h = max(h, edgeAt(p, X, true)); if (h > y + 3) { y = h; sum = X; n = 1; } else if (h > y - 3) { sum += X; n++; } } x = sum / n; return [x, y]; }
  function hopTo(s, b, x, y, quick) { const f = s.frog, T = s.T; if (b) { const [X, Y] = topSpot(T, b); x = X; y = Y; } const c = b ? cos(b.a) : 1, n = b ? sin(b.a) : 0, dx = b ? x - b.x : x, dy = b ? y - b.y : y; f.hop = { x0: f.x, y0: f.y, t: 0, T: quick ? .34 : .42, b, lx: dx * c + dy * n, ly: -dx * n + dy * c, high: 46 + max(0, y - f.y) * .25 }; if (f.hop.x0 === undefined) f.hop.x0 = 0; sound('hop'); }
  // one hop nearer to the top, if it isn't there
  function climb(s) {
    const T = s.T, f = s.frog; if (f.hop || s.mode === 'win' || s.mode === 'choose') return; let best = null, high = f.y + 12, top = null, most = -1; for (const b of T.pieces) { if (!b.stood || abs(b.a - b.straight) > .5) continue; const [, y] = topSpot(T, b); if (y > most) { most = y; top = b; } if (y > high && y < f.y + 2.3 * BLOCK) { high = y; best = b; } } if (!top) return;
    if (most < f.y + 12) return; hopTo(s, best || top); if (s.rnd() < .25) sound('ribbit');
  }
  function frogOn(s, dt) {
    const f = s.frog, T = s.T, h = f.hop; if (h) { if (h.b && !T.pieces.includes(h.b)) { h.b = null; h.lx = 0; h.ly = 0; } h.t += dt / h.T; const u = min(1, h.t), X = h.b ? h.b.x + h.lx * cos(h.b.a) - h.ly * sin(h.b.a) : h.lx, Y = h.b ? h.b.y + h.lx * sin(h.b.a) + h.ly * cos(h.b.a) : h.ly; f.x = lerp(h.x0, X, u); f.y = lerp(h.y0, Y, u) + sin(u * PI) * h.high; if (u >= 1) { f.b = h.b; f.lx = h.lx; f.ly = h.ly; f.hop = null; f.squash = 1; f.rest = .12; } return; }
    f.squash = max(0, (f.squash || 0) - dt * 4); const b = f.b; if (b && (!T.pieces.includes(b) || abs(b.a - b.straight) > .6)) { f.b = null; let high = null; for (const q of T.pieces) if (q.stood && q !== b && abs(q.a - q.straight) < .3 && (!high || q.t > high.t)) high = q; f.hop = null; if (high) hopTo(s, high); else hopTo(s, null, 0, 0); f.hop.T = .6; f.hop.high = 120; return; }
    if (b) { f.x = b.x + f.lx * cos(b.a) - f.ly * sin(b.a); f.y = b.y + f.lx * sin(b.a) + f.ly * cos(b.a); } else { f.x = f.lx; f.y = f.ly; } if ((f.rest = (f.rest || 0) - dt) < 0) { f.rest = .25; if (T.calm > .3) climb(s); }
  }

  /* ---------- faces ---------- */
  function moods(s, dt) {
    const T = s.T; s.scare = max(0, (s.scare || 0) - dt); let sighed = false;
    for (const b of T.pieces) { const was = b.mood, lean = abs(b.a - b.straight); b.squash = max(0, (b.squash || 0) - dt * 3.2); b.awake = max(0, (b.awake || 0) - dt); b.sigh = max(0, (b.sigh || 0) - dt);
      b.mood = s.mode === 'win' || s.mode === 'choose' ? 'laugh' : T.held > 0 && !T.won ? 'puff' : !b.asleep && !b.fixed && (hypot(b.vx, b.vy) > 34 || abs(b.va) > .22) && T.t - b.born > .25 || s.scare > 0 && b.y > T.top * .4 ? 'worry' : b.sigh > 0 ? 'sigh' : b.awake > 0 ? 'open' : lean > .2 && lean < 1.2 ? 'up' : 'sleep';
      if (was === 'worry' && b.mood !== 'worry' && b.mood !== 'laugh') { b.sigh = .9; b.mood = 'sigh'; if (!sighed && s.t - (s.sighedAt || -9) > 1.5) { sighed = true; s.sighedAt = s.t; sound('sigh'); } } }
  }
  /* ---------- in the pond: under, up with a laugh, and off to wait for the owl ---------- */
  function swimmer(s, b) { const x = lim(b.x, -s.w / s.cam.k / 2 + 90, s.w / s.cam.k / 2 - 90), low = (s.T.rule.base / 2 + .9) * BLOCK, side = x < 0 ? -1 : 1, X = abs(x) < low ? side * (low + s.rnd() * 60) : x; if (s.swim.length > 9) s.swim.shift(); s.swim.push({ kind: b.kind, coat: b.coat, x: X, t: -s.rnd() * .2, side, a: (s.rnd() - .5) * .3 }); for (let i = 0; i < 9; i++) bit(s, 'drop', X + (s.rnd() - .5) * 80, WATER, (s.rnd() - .5) * 300, 260 + s.rnd() * 330, 1.3, .8 + s.rnd() * .8, -1100); bit(s, 'ring', X, WATER - 18, 0, 0, .9, 1); }
  function swimming(s, dt) { for (let i = s.swim.length - 1; i >= 0; i--) { const q = s.swim[i], was = q.t; q.t += dt; if (was < .45 && q.t >= .45) { sound('giggle'); bit(s, 'ring', q.x, WATER - 24, 0, 0, .8, .8); } if (q.t > 1.5) q.x += q.side * 190 * dt; if (q.t > 2.7) s.swim.splice(i, 1); } }

  /* ================= drawing ================= */
  let G = null, K = 1, L = 0, U = 0;   // the context, pixels to a unit, and the left and top of the view
  function put(p, x, y, a = 0, sx = 1, sy = sx, al = 1) { if (G.now !== al) G.globalAlpha = G.now = al; const c = cos(a), n = sin(a), k = K; G.setTransform(c * sx * k, n * sx * k, -n * sy * k, c * sy * k, (x - L) * k, (U - y) * k); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); }
  const flat = () => { G.setTransform(1, 0, 0, 1, 0, 0); if (G.now !== 1) G.globalAlpha = G.now = 1; };
  // one animal: its picture, and its face. x, y: the middle of its weight; cx, cy: where that is in the picture
  function animal(s, b, x, y, a, mood, squash = 0, al = 1, size = 1) {
    const p = animalOf(b.kind.name, b.coat), q = sin(squash * 9) * squash * .09, sx = size * (1 + q), sy = size * (1 - q), k = K, c = cos(-a), n = sin(-a), tall = b.cy * q; if (G.now !== al) G.globalAlpha = G.now = al;
    G.setTransform(c * sx * k, n * sx * k, -n * sy * k, c * sy * k, (x - L) * k, (U - y + tall) * k); G.drawImage(p.c, -p.ax - b.cx, -p.ay + b.cy, p.w, p.h);
    const f = b.kind.face, e = art.face[mood] || art.face.sleep, m = f[2]; G.drawImage(e.c, f[0] * BLOCK - b.cx - e.ax * m, -f[1] * BLOCK + b.cy - e.ay * m, e.w * m, e.h * m);
  }
  // the sky, the stars, and the hills. While the view moves: a smaller one each time, quickly. Once it's still: one at full size, and that's used until it moves again
  function backdrop(s) { const c = s.cam, key = c.top + c.h * 7919 + s.night * 13, moved = key !== c.was; c.was = key; if (moved) { paintBack(s, s.back); s.sharp = false; } else if (!s.sharp) { paintBack(s, s.clear); s.sharp = true; } return s.sharp ? s.clear : s.back; }
  function paintBack(s, to) {
    const c = s.cam, g = to.g, W = to.width, H = to.height, q = H / s.hgt, k = c.k * q; g.globalAlpha = 1;
    const y = h => lim((SKY_HIGH - h / BLOCK) * 10, 0, 729), y0 = y(c.top), y1 = max(y0 + 1, y(c.top - c.h)); g.drawImage(s.sky, 0, y0, 2, y1 - y0, 0, 0, W, H);
    const shine = lim(max((c.top / BLOCK - 9) / 14, s.night * .8), 0, 1); if (shine > .02) { g.globalAlpha = shine; const t = round(512 * q * 1.1), off = (c.top * .5 * k) % t; for (let Y = off - t; Y < H; Y += t) for (let X = 0; X < W; X += t) g.drawImage(s.stars, X, Y, t, t); g.globalAlpha = 1; }
    const sea = (c.top - (WATER + 50 + (c.top - c.h - FLOOR) * .3)) * k, lw = max(LAND.w * k, W * 1.02), lh = LAND.h * k * lw / (LAND.w * k), at = sea - LAND.sea / LAND.h * lh; if (at < H) { g.drawImage(s.land, (W - lw) / 2, at, lw, lh); if (at + lh < H) { g.fillStyle = '#454a8c'; g.fillRect(0, at + lh - 1, W, H - at - lh + 2); } }
  }
  function draw(s) {
    const T = s.T, c = s.cam, t = s.t, W = s.cv.width, H = s.cv.height; G = s.g; G.now = -1; K = c.k * s.quality; L = c.l; U = c.top; const low = U - c.h, half = s.w / c.k / 2, seen = (y, r) => y < U + r && y > low - r, mix = lim(s.acc / STEP, 0, 1);
    const sky = backdrop(s); flat(); if (sky === s.clear) G.drawImage(sky, 0, 0); else G.drawImage(sky, 0, 0, W, H);
    // things in the sky
    for (let i = 0; i < 3; i++) { const y = 620 + i * 330, x = ((i * 430 + t * (5 + i * 2)) % (half * 2 + 320)) - half - 160; if (seen(y, 90) && abs(x) > 100) put(art['cloud' + i % 2], x, y, 0, .5 + i * .1, undefined, .75); }
    if (U > 1000) for (const q of SIGHTS) { const y = q[0] * BLOCK; if (!seen(y, 180)) continue; const x = lim(q[2], -half + 130, half - 210); if (q[1] === 'moon') put(art.glow.moon, x, y, 0, .9); put(art[q[1]], x, y + (q[3] || 2) * sin(t * .8 + q[0]), .02 * sin(t * .6 + q[0]), .85); }
    if (U > 58 * BLOCK) for (let n = max(58, floor(low / BLOCK / 7) * 7); n < U / BLOCK + 3; n += 7) put(art[['planet', 'cloud1', 'moon', 'planet2', 'comet'][n / 7 % 5 | 0]], (n / 7 % 2 ? 1 : -1) * 370, n * BLOCK, 0, .7);
    // the star and its ribbon
    if (seen(T.goal, 330)) ribbon(s, half);
    if (s.bestAtStart > 2 || T.beyond) { const y = s.best * BLOCK; if (s.best > 2 && seen(y, 130)) { const x = min(half - 190, (T.rule.base / 2 + 2.1) * BLOCK); put(art.cloud1, x + 10, y - 22, 0, .42); put(art.flag, x, y - 4, .03 * sin(t * 2), .9); } }
    // the pond
    if (low < 130) { put(s.reeds[0], -half + 185, -66, .012 * sin(t * .9), .8); put(s.reeds[1], half - 190, -70, .012 * sin(t * .9 + 1), .85); put(s.lily[1], -half + 300, -118 + sin(t) * 1.5, 0, 1); put(s.lily[0], half - 330, -128 + sin(t + 2) * 1.5, 0, .85); put(s.stump, 0, 0); }
    // the tower, from the bottom up
    for (const b of T.pieces) { if (!seen(b.y, 190)) continue; const m = b.asleep ? 1 : mix, x = b.asleep ? b.x : lerp(b.px, b.x, m), y = b.asleep ? b.y : lerp(b.py, b.y, m), a = b.asleep ? b.a : lerp(b.pa, b.a, m), w = swayAt(s, y); animal(s, b, x + w, y, a - (w ? s.sway / max(160, T.top) : 0), b.mood, b.squash); }
    const d = T.falling; if (d) animal(s, d, lerp(d.px, d.x, mix), lerp(d.py, d.y, mix), d.a, d.free ? 'worry' : 'open');
    // in the water
    if (low < 20 || s.swim.length) {
      for (const q of s.swim) { const up = q.t < .3 ? 0 : ease((q.t - .3) / .35), off = ease((q.t - 2.1) / .6), h = q.kind.h * BLOCK, y = WATER - 30 - h * .62 + up * h * .62 - off * (h + 30) + (q.t > .6 ? 5 * sin(q.t * 9) : 0); if (q.t < .25) continue; SWIM.kind = q.kind; SWIM.coat = q.coat; SWIM.cx = q.kind.w * 40; SWIM.cy = h / 2; animal(s, SWIM, q.x, y + h / 2, q.a + .09 * sin(q.t * 8), 'laugh', 0, 1, .92); }
      if (low < -60) { const y = WATER - 26; G.globalAlpha = G.now = 1; G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(s.tide.c, 0, 0, 4, 130, 0, (U - y) * K, W, (y - low) * K + 2); G.fillStyle = '#ffe9dc'; G.globalAlpha = G.now = .5; for (let i = 0; i < 9; i++) { const x = ((i * 211 + t * 14) % (half * 2)) - half, v = sin(t * 1.1 + i * 2); if (v > 0) { G.globalAlpha = G.now = v * .5; G.setTransform(K, 0, 0, K, (x - L) * K, (U - y + 16 + (i % 4) * 20) * K); G.fillRect(-30, 0, 60 * v, 3); } } }
    }
    const b = T.hand, e = s.carry; if (b && s.mode === 'play') { if (e.arrive >= 1 || s.finger) shadow(s, b, e, t); if (s.hint) { const h = s.hint, al = min(1, h.t) * (.68 + .24 * sin(t * 4)), w = swayAt(s, h.b.y); animal(s, b, h.b.x + w, h.b.y, h.b.a, 'sleep', 0, al); } }
    frogDraw(s, t);
    if (b) { const a = b.a + (b.spin || 0), cy = e.y + (b.t - b.b) / 2, ox = b.x - (b.l + b.r) / 2, oy = b.y - (b.b + b.t) / 2; G.globalAlpha = G.now = 1; G.setTransform(K, 0, 0, K, -L * K, U * K); G.strokeStyle = '#5b4684'; G.lineWidth = 5; const w = min(34, (b.r - b.l) * .3); G.beginPath(); for (const q of [-1, 1]) { G.moveTo(s.owl.x + q * 12, -(s.owl.y - 46)); G.lineTo(e.x + q * w, -(e.y + (b.t - b.b) - 5)); } G.stroke(); animal(s, b, e.x + ox, cy + oy, a + e.tilt, s.finger || b.awake > 0 ? (s.finger ? 'open' : 'up') : s.t % 4 < .14 ? 'sleep' : 'up'); }
    owlDraw(s, t);
    if (b && s.mode === 'play' && !s.T.placed && !s.finger && e.arrive >= 1) { const u = (s.idle % 2.6) / 2.6, drop = ease(u / .6), al = u < .1 ? u * 10 : u > .8 ? max(0, (1 - u) * 5) : 1; put(art.hand, e.x + 26, lerp(e.y + 30, e.ry + 60, drop), 0, 1.1, undefined, al); }
    if (b && s.hint && s.mode === 'play' && s.hint.turns !== b.turns) put(art.hand, e.x + 30, e.y + (b.t - b.b) / 2 - 20 + (t % 1 < .25 ? 10 : 0), 0, t % 1 < .25 ? 1 : 1.12);   // it needs a tap to turn it first
    for (const q of s.bits) { if (!q.on || !seen(q.y, 60)) continue; const u = q.t / q.life, al = u < .12 ? u / .12 : 1 - (u - .12) / .88; if (q.kind === 'zed') put(art.zed, q.x + 8 * sin(q.t * 3), q.y, .15 * sin(q.t * 3), .5 + u * .6, undefined, al); else if (q.kind === 'ring') put(art.ring, q.x, q.y, 0, q.size * (.3 + u), undefined, al); else if (q.kind === 'drop') put(art.drop, q.x, q.y, 0, q.size, undefined, 1); else if (q.kind === 'puff') put(art.puff, q.x, q.y, 0, q.size * (.6 + u), undefined, al * .8); else put(art[q.kind], q.x, q.y, q.a, q.size, undefined, al); }
    ladder(s);
  }
  const SWIM = { kind: null, coat: 0, cx: 0, cy: 0 };
  function shadow(s, b, e, t) {
    const al = (s.finger ? 1 : .7) * (.86 + .14 * sin(t * 5)); if (e.free) { put(art.ring, e.rx, WATER - 22, 0, .9 + .06 * sin(t * 5), undefined, .9); return; }
    const p = shadeOf(b.kind.name), a = b.turns * QUARTER, w = swayAt(s, e.ry), x = e.rx + b.x - (b.l + b.r) / 2 + w, y = e.ry + b.y - b.b; G.globalAlpha = G.now = al; const c = cos(-a), n = sin(-a); G.setTransform(c * K, n * K, -n * K, c * K, (x - L) * K, (U - y) * K); G.drawImage(p.c, -p.ax - b.cx, -p.ay + b.cy, p.w, p.h);
    const gap = e.y - e.ry - (b.t - b.b); if (gap > 40) for (let i = 0; i < min(7, gap / 34); i++) put(art.spark, lerp(e.rx + w, e.x, (i + .7) * 34 / (gap + 34)), e.ry + (b.t - b.b) + 18 + i * 34 - (t * 40 % 34), 0, .42, undefined, .7);
  }
  function ribbon(s, half) {
    const T = s.T, t = s.t, y = T.goal, lit = s.lit; G.globalAlpha = G.now = 1; const n = 9, gap = min(150, half * 2 / n);
    G.setTransform(K, 0, 0, K, -L * K, (U - y) * K); G.strokeStyle = s.lamps ? '#ffe9a8' : '#f6e6ff'; G.lineWidth = 5; G.beginPath(); const far = max(5, ceil(half / gap)); for (let i = -far; i <= far; i++) { const x = i * gap; if (i === -far) G.moveTo(x, -6); else G.quadraticCurveTo(x - gap / 2, 16, x, -6); } G.stroke();
    for (let i = 0; i < n; i++) { const on = abs(i - 4) <= (s.lamps - 1) / 2, x = (i - 4) * gap, yy = y - 22; if (on) put(art.glow.warm, x, yy, 0, 1.1); put(on ? art.lamp1 : art.lamp0, x, yy, .07 * sin(t * 1.4 + i), .84); }
    const Y = starY(T), up = 1 + .03 * sin(t * 2); G.globalAlpha = G.now = 1; G.setTransform(K, 0, 0, K, -L * K, (U - Y) * K); G.strokeStyle = '#f6e6ff'; G.lineWidth = 3; G.beginPath(); G.moveTo(0, -60); G.lineTo(0, -150); G.stroke(); put(art.cloud1, 0, Y + 190, 0, .8); if (lit) put(art.glow.star, 0, Y, 0, 1.5 + .1 * sin(t * 3)); put(lit ? art.starOn : art.starOff, 0, Y, .05 * sin(t * 1.3), up); put(art.face[lit ? 'laugh' : 'sleep'], 0, Y - 2, .05 * sin(t * 1.3), up * 1.05);
  }
  function frogDraw(s, t) { const f = s.frog, h = f.hop, w = swayAt(s, f.y), q = sin((f.squash || 0) * 9) * (f.squash || 0) * .2, tilt = f.b && !h ? -(f.b.a - f.b.straight) : 0; if (h) put(art.frogUp, f.x + w, f.y, 0, .92); else put(art.frog, f.x + w, f.y - 2, tilt, .92 * (1 + q), .92 * (1 - q + .02 * sin(t * 2.4))); }
  function owlDraw(s, t) { const o = s.owl, fast = s.T.hand ? 9 : 14, w = sin(t * fast) * .55, y = o.y + 5 * sin(t * fast * .5); if (y > U + 120) return; for (const q of [-1, 1]) { G.globalAlpha = G.now = 1; const a = -w * .8 - .1, c = cos(a), n = sin(a); G.setTransform(c * q * K, n * K, -n * q * K, c * K, (o.x + q * 32 - L) * K, (U - y + 2) * K); G.drawImage(art.wing.c, -art.wing.ax, -art.wing.ay, art.wing.w, art.wing.h); } put(art.owl, o.x, y, o.a, 1); put(s.t % 3.7 < .13 ? art.owlBlink : art.owlEyes, o.x + 17 * sin(o.a), y + 17, o.a, 1); }

  /* ---------- the ladder at the edge: how far up, and what's next. And who's next, at the bottom ---------- */
  function ladderPics(s) { const h = s.ladderH = round(min(s.hgt * .56, 430)), paint = lit => g => { g.strokeStyle = lit ? '#ffdf7a' : '#ffffff8c'; g.lineWidth = 7; for (const x of [-15, 15]) { g.beginPath(); g.moveTo(x, -4); g.lineTo(x, -h + 4); g.stroke(); } g.lineWidth = 6; for (let y = 16; y < h; y += 24) { g.beginPath(); g.moveTo(-15, -y); g.lineTo(15, -y); g.stroke(); } }; s.ladder = [0, 1].map(lit => pic(44, h, g => { if (!lit) { g.fillStyle = '#3c3a7a59'; g.beginPath(); g.roundRect ? g.roundRect(-22, -h, 44, h, 16) : g.rect(-22, -h, 44, h); g.fill(); } paint(lit)(g); }, 22, h)); }
  function nextSight(s) { const T = s.T; if (!T.beyond) return [T.rule.goal, null]; const high = s.peak / BLOCK; if (s.bestAtStart > high) return [s.bestAtStart, 'flag']; for (const q of SIGHTS) if (q[3] && q[0] > high + 1) return [q[0], q[1]]; return [ceil((high + 1) / 7) * 7, 'planet']; }
  function ladder(s) {
    if (s.mode === 'end' || !s.ladder) return; const T = s.T, h = s.ladderH, q = s.quality, x = (s.w - 46) * q, y1 = (s.hgt / 2 + h / 2 + 26) * q, [to, what] = nextSight(s), full = (s.rung || 0) * h; s.ladderTo = to;
    G.setTransform(q, 0, 0, q, x, y1); G.globalAlpha = G.now = 1; const [a, b] = s.ladder; G.drawImage(a.c, -22, -h, 44, h); if (full > 1) G.drawImage(b.c, 0, (h - full) * RES, b.c.width, full * RES, -22, -full, 44, full);
    const show = (p, px, py, size, al = 1) => { const k = size / max(p.w, p.h); G.globalAlpha = G.now = al; G.drawImage(p.c, px - p.w * k / 2, py - p.h * k / 2, p.w * k, p.h * k); };
    if (!what) { show(s.lit ? art.starOn : art.starOff, 0, -h - 32, 62); show(art.face[s.lit ? 'laugh' : 'sleep'], 0, -h - 33, 30); } else show(art[what], 0, -h - 34, 68); show(art.frog, 0, -full - 12, 36);
    if (s.mode === 'play') for (let i = 0; i < 2; i++) { const n = T.queue[i], k = KINDS[n.kind], p = animalOf(n.kind, n.coat), m = (i ? .2 : .29), X = 54, Y = s.hgt - 58 - i * 74; G.setTransform(q, 0, 0, q, X * q, Y * q); G.globalAlpha = G.now = i ? .6 : .9; G.fillStyle = '#3c3a7a59'; G.beginPath(); G.arc(0, 0, i ? 27 : 39, 0, TAU); G.fill(); G.save(); G.rotate(-n.turns * QUARTER); const w = k.w * BLOCK * m, hh = k.h * BLOCK * m; G.drawImage(p.c, -w / 2 - p.ax * m, hh / 2 - p.ay * m, p.w * m, p.h * m); const f = art.face.sleep, z = m * k.face[2]; G.drawImage(f.c, -w / 2 + k.face[0] * BLOCK * m - f.ax * z, hh / 2 - k.face[1] * BLOCK * m - f.ay * z, f.w * z, f.h * z); G.restore(); G.now = -1; }
  }

  /* ---------- for tests ---------- */
  function next() {
    const s = st; if (!s) return null; const T = s.T, c = s.carry; if (s.mode === 'choose') return { press: '.stackLeft', up: '.stackRight' }; if (s.mode === 'again') return { press: '.stackLeft', again: '.stackRight' }; if (s.mode !== 'play' || !T.hand || c.arrive < 1 || c.drop || T.calm < .3 && T.pieces.length) return { wait: 1 };
    const b = T.hand, h = b.t - b.b, p = goodPlaces(T)[0], at = [s.left + KX(s, c.x), s.topPx + KY(s, c.y + h / 2)]; if (!p) return { from: at, to: [s.left + KX(s, (T.rule.base / 2 + 2.3) * BLOCK), at[1]] }; if (p.turns !== b.turns) return { tap: at }; return { from: at, to: [s.left + KX(s, p.x) + (p.x - c.x > 0 ? 1 : -1) * 0, at[1] + 30] };
  }
  window.SleepyTower = { start, stop, pause, resume, LINES, _st: () => st, _next: next,
    _stepOnly: ms => { const s = st; if (!s) return; s.manual = true; for (let t = 0; t < ms && st === s; t += 1000 / 60) { move(s, 1 / 60); if (st === s && s.jobs.length) { s.jobs.length = 0; s.opened = true; s.veil.style.opacity = 0; } } }, _draw: () => st && draw(st),
    _touch: (kind, x, y, id = 1, type = 'pointer' + kind) => ({ down: onDown, move: onMove, up: onUp })[kind]({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} }),
    _rules: { LEVELS, KINDS, STEP, BLOCK, GRAVITY, makeSpace, makeBody, poseBody, addBody, stepSpace, removeBody, makeTower, stepTower, takeNext, letGoOf, turnPiece, placeAt, snapTo, restingPlace, goodPlaces, weigh, wakeGroup, random } };
})();
