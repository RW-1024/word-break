/* Slip and Split: a jelly slime with dots in its belly goes down and down through old drains and caves. On each floor it's pulled apart into smaller
   slimes and put back together until everybody has a place, and then they all go down together, to the pool where their family lives.
   Hold a slime: a bubble shows every way to split it in two. Drag one: it goes along the floor. Drop it on another and they join; drop it at a place and it tries it.
   - dotSpots ... goodMove: the rules. They draw nothing, so tools/slime-floors.py can play thousands of floors with them.
       floor    { total, places, gate, slimes }. Zone 0 is where they land; a gate (if there is one) is between it and zone 1, where the ways out are
       place    somewhere for one slime: a way out (drain, scales, mushroom, wheel) or part of a gate (plate, seesaw, flower, lock)
       gate     door (opened by a plate, by locks, a seesaw or a flower) or a tunnel, which is always open but low
       slime    { n: dots, zone, at: the place it waits in }
   - Never stuck: the places on a floor are made from the dots there are, waiting slimes can be taken out again, slimes can always be joined, and what has opened
     stays open. Only two things change how many dots there are, a baby that joins in and a flower that drinks two, and no floor can be left without them.
   - paintFloor ... drawFloor: the pictures. A floor's walls and ground are one picture, painted once; what moves is drawn on it.
   - Time is the game's own (nothing uses setTimeout), so a pause stops everything, and stop() leaves nothing behind.
   SlimeDrop.start({ root, say(text), sounds, level, hint, seed, onDone({ tries, floors, total }) })   .pause()   .resume()   .stop()     tries: wrong fits
   For tests: ._st()  ._next() what to do next, as places on the screen  ._stepOnly(ms)  ._touch(kind, x, y, id)  ._rules */
(() => {
  'use strict';
  const { PI, sin, cos, hypot, min, max, abs, floor, ceil, round, sqrt, exp } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }, sum = list => list.reduce((a, b) => a + b, 0);

  /* ---------- what's said ---------- */
  const MOST_DOTS = 13, NAMES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen'];
  const LINES = { tooBig: 'Too big!', tooSmall: 'Too small!', tooHeavy: 'Too heavy!', tooLight: 'Too light!', same: 'The same!', notSame: 'Not the same!', open: 'Open!', slurp: 'Slurp!', boing: 'Boing!', baby: 'A baby!', down: 'Down we go!', giggle: 'Hee hee!', splash: 'Splash!', home: 'Home!' };
  for (let n = 1; n <= MOST_DOTS; n++) LINES['n' + n] = NAMES[n] + '!';
  for (let n = 2; n <= MOST_DOTS; n++) for (let b = 1; b <= n / 2; b++) LINES[`join${n - b}and${b}`] = `${NAMES[n - b]} and ${NAMES[b].toLowerCase()}... ${NAMES[n].toLowerCase()}!`;

  /* ================= the rules ================= */
  // dots are always in the same patterns: as on dice up to five, and then five and the rest beside it, so they can be seen without counting
  const DICE = [[], [[0, 0]], [[-.55, 0], [.55, 0]], [[0, -.5], [-.58, .5], [.58, .5]], [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]], [[-.88, -.88], [.88, -.88], [0, 0], [-.88, .88], [.88, .88]]];
  const SPOTS = [];
  // { at: [[x, y, which five]], w, h } in steps of one dot to the next, around 0, 0
  function dotSpots(n) {
    if (SPOTS[n]) return SPOTS[n]; const fives = []; for (let k = n; k > 0; k -= 5) fives.push(min(5, k)); const wide = fives.map(k => [0, .87, 1.97, 2.03, 1.97, 2.63][k]), gap = .5, w = sum(wide) + gap * (fives.length - 1), at = []; let x = -w / 2;
    fives.forEach((k, i) => { for (const [dx, dy] of DICE[k]) at.push([x + wide[i] / 2 + dx, dy, i]); x += wide[i] + gap; }); return SPOTS[n] = { at, w, h: [0, .87, .87, 1.87, 1.97, 2.63][min(5, n)] };
  }
  const SCALE = { 1: 1.34, 2: 1, 3: .93 }, wideOf = (n, k) => k * (n === 1 ? 76 : 66 * sqrt(n)), tallOf = (n, k) => k * (n === 1 ? 68 : 30 + 39 * sqrt(n));

  const shuffled = (list, rnd) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOne = (list, rnd) => list[floor(rnd() * list.length)], between = (a, b, rnd) => a + floor(rnd() * (b - a + 1));
  const sameSizes = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
  function partsOf(total, count, rnd) { for (;;) { const cuts = new Set(); while (cuts.size < count - 1) cuts.add(between(1, total - 1, rnd)); const c = [0, ...[...cuts].sort((a, b) => a - b), total], parts = c.slice(1).map((v, i) => v - c[i]); if (count < 3 || max(...parts) > 2) return parts; } }

  /* The floors of one game, by level. gate: what's in the way. out: what the ways out are, the first of which is made to fit it. */
  function planGame(level, total, rnd) {
    if (level === 1) { const odd = total % 2, fun = shuffled(['mushroom', 'scales'], rnd); return [{ out: ['drain', 'drain'] }, { out: [pickOne(['drain', 'scales'], rnd)] }, { out: odd ? [fun[0], 'drain'] : ['wheel'] }, odd ? { out: [fun[1], 'drain'] } : { baby: 1, out: ['drain'] }]; }
    if (level === 2) return [{ out: ['drain', 'drain'] }, ...shuffled([{ gate: 'plate', out: ['drain', 'drain'] }, { out: [pickOne(['scales', 'mushroom'], rnd), 'drain'] }, { gate: 'tunnel', out: pickOne([['wheel'], ['drain', 'drain']], rnd) }], rnd), { out: pickOne([['wheel', 'drain'], ['mushroom', 'drain', 'drain'], ['scales', 'drain', 'drain']], rnd) }];
    const plans = shuffled([{ gate: 'seesaw', out: ['drain', 'drain'] }, { gate: 'flower', out: pickOne([['drain', 'drain'], ['mushroom', 'drain']], rnd) }, { gate: 'tunnel', out: pickOne([['wheel'], ['mushroom', 'drain']], rnd) }, { baby: 3, out: pickOne([['scales', 'drain'], ['wheel', 'drain']], rnd) }], rnd);
    return [{ gate: 'locks', out: ['drain', 'drain'] }, ...plans, { gate: 'plate', out: pickOne([['drain', 'drain'], ['wheel']], rnd) }];
  }

  const NARROW = 1120, EDGE = 14, FREE = [222, 194];   // the narrowest a floor is, and the room there always is to stand in: where they land, and past a gate
  const placeOf = (kind, need, zone, k) => { const body = wideOf(need, k), mouth = body * .84, p = { kind, need, zone, k, slime: null, off: false, x: 0, mouth, w: mouth + 38 }; if (kind === 'mushroom') p.w = max(body * 1.14, 128); if (kind === 'plate') p.w = body + 26; if (kind === 'seesaw') p.w = wideOf(need + 1, k) + 40; if (kind === 'flower') p.w = 168; if (kind === 'wheel') { p.mouth = body; p.w = body + 34; } return p; };
  /* A floor for the dots there are. had: the sizes they come in, which are never what the floor wants */
  function makeFloor(plan, level, total, had, rnd) {
    const k = SCALE[level];
    for (let go = 0; go < 400; go++) {
      const F = { level, k, gate: null, places: [], slimes: [], free: [], baby: 0, flip: false, dir: 1, w: 0 }, zone = plan.gate ? 1 : 0; let after = total;
      if (plan.baby) { F.baby = between(1, lim(12 - total, 1, plan.baby), rnd); after += F.baby; } if (plan.gate === 'flower') after -= 2; F.total = after;
      // the gate
      if (plan.gate === 'tunnel') F.gate = { kind: 'tunnel', need: between(3, 6, rnd), w: 150, places: [] };
      else if (plan.gate === 'locks') { const parts = shuffled(pickOne([[2, 3], [3, 4], [2, 5], [1, 4], [4, 4], [3, 5]], rnd), rnd); F.gate = { kind: 'locks', need: 0, w: 58, places: parts.map(n => placeOf('lock', n, 0, k)) }; }
      else if (plan.gate) { const most = max(...had), need = plan.gate === 'flower' ? 2 : plan.gate === 'plate' ? between(min(most + 1, total), total, rnd) : between(min(max(4, most), total - 1), total - 1, rnd); F.gate = { kind: plan.gate, need, w: 58, places: [placeOf(plan.gate, need, 0, k)] }; }
      if (F.gate) { F.gate.open = F.gate.kind === 'tunnel'; F.gate.x = 0; F.places.push(...F.gate.places); }
      // the ways out. A wheel takes two slimes the same
      const { out } = plan; let parts;
      if (out[0] === 'wheel') { if (out.length === 1) { if (after % 2) { if (go > 40) return makeFloor({ ...plan, out: ['drain', 'drain'] }, level, total, had, rnd); continue; } parts = [after / 2, after / 2]; } else { const m = between(1, floor((after - 1) / 2), rnd); parts = [m, m, after - 2 * m]; } }
      else parts = partsOf(after, out.length, rnd);
      const kinds = out[0] === 'wheel' ? ['wheel', 'wheel', ...out.slice(1)] : out;
      if (sameSizes(parts, had) || (parts.length > 1 && max(...parts) > 9)) continue; if (kinds[0] === 'scales' && parts[0] > 5) continue; if (kinds[0] === 'mushroom' && parts[0] > 6) continue; if (F.gate && F.gate.kind === 'locks' && sameSizes(parts, F.gate.places.map(p => p.need))) continue;
      if (plan.gate === 'flower' && had.some((n, i) => sameSizes(parts, had.map((v, j) => i === j ? v - 2 : v)))) continue; if (F.baby && sameSizes(parts, [...had, F.baby])) continue;   // something to do afterwards as well
      if (F.gate && F.gate.kind === 'tunnel' && (F.gate.need >= max(...had) && !(max(...parts) > F.gate.need))) continue;   // it has to matter
      const exits = parts.map((n, i) => placeOf(kinds[i], n, zone, k));
      if (kinds[0] === 'wheel') { exits[0].mate = exits[1]; exits[1].mate = exits[0]; }
      if (kinds[0] === 'scales') { const p = exits[0]; p.ready = level === 3 ? between(1, 2, rnd) : 0; p.pan = max(wideOf(p.need, k) + (p.ready ? wideOf(p.ready, k * .8) : 0) + 16, 112); p.far = max(wideOf(p.need + p.ready, k * .8) + 20, 112); p.w = p.pan + p.far + 42; }
      if (kinds[0] === 'wheel') F.places.push(...exits); else F.places.push(...shuffled(exits, rnd));
      if (roomFor(F) <= NARROW - EDGE * 2) return F;
    }
    return { ...makeFloor({ out: ['drain', 'drain'], baby: plan.baby }, level, total, had, rnd), plain: true };   // nothing like that fits: two drains always do
  }
  const GAP = 12;
  const exitsOf = F => F.places.filter(p => !F.gate || !F.gate.places.includes(p));
  const roomFor = F => sum(F.places.map(p => p.w + GAP)) + FREE[0] + (F.baby ? wideOf(F.baby, F.k) : 0) + (F.gate ? F.gate.w + FREE[1] : 0);
  // where everything is, on a floor this wide. flip: they land on the right and go left
  function layOut(F, wide, flip) {
    F.w = wide; F.flip = flip; F.dir = flip ? -1 : 1; const X = x => flip ? wide - x : x, spare = wide - EDGE * 2 - roomFor(F), exits = exitsOf(F), g = F.gate; let x = EDGE;
    const room = (w, zone) => { const a = X(x), b = X(x + w); F.free.push({ a: min(a, b), b: max(a, b), zone }); x += w; }, put = p => { p.x = X(x + GAP / 2 + p.w / 2); if (p.kind === 'scales') { p.hub = X(x + GAP / 2 + p.pan + 21); p.x = X(x + GAP / 2 + p.pan / 2); p.farX = X(x + GAP / 2 + p.pan + 42 + p.far / 2); } x += p.w + GAP; };
    F.free = []; const first = FREE[0] + (F.baby ? wideOf(F.baby, F.k) : 0);
    if (g) { room(first + spare * .5, 0); const a = x; g.places.forEach(put); const e = [X(a), X(x)].sort((p, q) => p - q); g.area = { a: e[0], b: e[1] }; g.x = X(x + g.w / 2); x += g.w; room(FREE[1] + spare * .3, 1); const each = spare * .2 / exits.length; for (const p of exits) { put(p); x += each; } }
    else { const main = min(spare, 150), each = (spare - main) / exits.length; room(first + main, 0); exits.forEach((p, i) => { put(p); if (each > 90 && !(p.mate && i === 0)) room(each, 0); else x += each; }); }
    return F;
  }
  // where slimes can stand. What a gate was opened with is floor again afterwards, if it's flat
  function spans(F) { const g = F.gate; if (!g || !g.open || !(g.kind === 'plate' || g.kind === 'locks')) return F.free; return F.free.map((s, i) => i ? s : { zone: 0, a: min(s.a, g.area.a), b: max(s.b, g.area.b) }); }
  const zoneAt = (F, x) => F.gate && (x - F.gate.x) * F.dir > 0 ? 1 : 0;
  const canPass = (F, n) => !F.gate || (F.gate.kind === 'tunnel' ? n <= F.gate.need : F.gate.open);
  let ids = 0; const newSlime = (n, zone = 0) => ({ id: ++ids, n, zone, at: null, baby: false });
  const freeOnes = F => F.slimes.filter(q => !q.at);
  function joinSlimes(F, a, b) { b.n += a.n; b.baby = false; F.slimes.splice(F.slimes.indexOf(a), 1); return b; }
  function splitSlime(F, q, n) { if (q.baby || n < 1 || n >= q.n) return null; q.n -= n; const other = newSlime(n, q.zone); F.slimes.splice(F.slimes.indexOf(q) + 1, 0, other); return other; }
  function takeOut(q) { if (q.at) { q.at.slime = null; q.at = null; } }
  /* A slime tries a place: 'in' and it waits there, 'open' it opened the gate, or 'big' or 'small'. */
  function tryPlace(F, q, p) {
    const into = () => { p.slime = q; q.at = p; return 'in'; }, n = q.n;
    if (p.kind === 'wheel') { const o = p.mate.slime; return !o || o.n === n ? into() : n > o.n ? 'big' : 'small'; }
    if (p.kind === 'plate') { if (n < p.need) return 'small'; F.gate.open = true; p.off = true; return 'open'; }
    if (p.kind === 'seesaw') { if (n <= p.need) return 'small'; F.gate.open = true; p.off = true; return 'open'; }
    if (p.kind === 'flower') { if (n <= 2) return 'small'; q.n -= 2; q.baby = false; F.gate.open = true; p.off = true; return 'open'; }
    if (n !== p.need) return n > p.need ? 'big' : 'small'; into();
    if (p.kind === 'lock' && F.gate.places.every(o => o.slime)) { F.gate.open = true; for (const o of F.gate.places) { o.off = true; takeOut(o.slime); } return 'open'; }
    return 'in';
  }
  const allReady = F => F.slimes.every(q => q.at) && exitsOf(F).every(p => p.slime);

  /* One good thing to do next: { split: q, n } { join: q, to } { put: q, place } { take: q } { cross: q }. Doing what it says always gets to the end */
  function fitInto(list, wanted) {
    for (const q of list) { const p = wanted.find(w => w.need === q.n); if (p) return { put: q, place: p }; }
    for (const q of list.slice().sort((a, b) => a.n - b.n)) { const fits = wanted.filter(w => w.need < q.n).sort((a, b) => b.need - a.need)[0]; if (fits) return { split: q, n: fits.need }; }
    const [a, b] = list.slice().sort((p, q) => q.n - p.n); return b ? { join: b, to: a } : null;
  }
  function goodMove(F) {
    const list = freeOnes(F), g = F.gate, baby = list.find(q => q.baby); if (allReady(F)) return null;
    if (baby) { const other = list.find(q => q !== baby); if (other) return { join: baby, to: other }; const out = F.slimes.find(q => q.at); if (out) return { take: out }; }
    if (g && !g.open) { if (g.kind === 'locks') return fitInto(list, g.places.filter(p => !p.slime)); const need = g.kind === 'plate' ? g.need : g.need + 1, strong = list.find(q => q.n >= need); if (strong) return { put: strong, place: g.places[0] }; const [a, b] = list.slice().sort((p, q) => q.n - p.n); return { join: b, to: a }; }
    const wrong = F.slimes.find(q => q.at && q.at.need !== q.n); if (wrong) return { take: wrong };
    const wanted = exitsOf(F).filter(p => !p.slime);
    if (g && g.kind === 'tunnel') { const back = list.filter(q => q.zone === 0), q = back.find(b => b.n <= g.need) || back[0]; if (q) { if (q.n > g.need) { const p = wanted.filter(w => w.need <= g.need && w.need < q.n).sort((a, b) => b.need - a.need)[0]; return { split: q, n: p ? p.need : g.need }; } const p = wanted.find(w => w.need === q.n); return p ? { put: q, place: p } : { cross: q }; } }
    return fitInto(list, wanted);
  }

  /* ================= sounds ================= */
  const noise = (() => { const r = random(7), a = Float32Array.from({ length: 48000 }, () => r() * 2 - 1); return t => a[floor(t * 24000) % 48000]; })();
  const slide = (f0, f1, d, fall) => t => sin(TAU * (f0 * t + (f1 - f0) * t * t / (2 * d))) * exp(-t * fall) * min(1, t * 200);
  const SOUNDS = {
    pick: [.12, slide(300, 520, .12, 14)], drop: [.16, slide(260, 130, .16, 16)], stretch: [.34, t => slide(160, 620, .34, 2)(t) * .6 * (1 + .4 * sin(t * 190))], pop: [.16, t => slide(900, 240, .16, 26)(t) + noise(t) * exp(-t * 130) * .5],
    join: [.34, t => slide(190, 420, .34, 7)(t) * .8 + slide(95, 210, .34, 6)(t) * .5], plop: [.3, t => slide(520, 150, .1, 16)(t) * .9 + (t > .09 ? slide(240, 620, .2, 13)(t - .09) * .7 : 0)], cork: [.22, t => slide(180, 900, .2, 10)(t) + noise(t) * exp(-t * 60) * .4],
    stuck: [.5, t => sin(TAU * (120 + 26 * sin(t * 44)) * t) * .5 * (1 - t / .5) * (.6 + .4 * sin(t * 88))], rattle: [.62, t => { const k = t % .1; return (sin(TAU * 980 * k) * .5 + noise(k + .2) * .4) * exp(-k * 62) * (1 - t); }], boing: [.55, t => sin(TAU * (190 * t + 20 * sin(t * 30) * .12 + 150 * t * t)) * exp(-t * 5.5)],
    thud: [.3, t => sin(TAU * (90 * t - 70 * t * t)) * exp(-t * 13) + noise(t) * exp(-t * 60) * .35], door: [.95, t => (noise(t * .22) * .35 + sin(TAU * 62 * t) * .3) * (.5 + .5 * sin(t * 60)) * min(1, t * 12) * (1 - t / .95)], slurp: [.75, t => (sin(TAU * (210 * t + 330 * t * t)) * .5 + noise(t * .5) * .25) * (.55 + .45 * sin(t * 95)) * min(1, t * 9) * (1 - t / .75)],
    giggle: [.44, t => { const k = t % .11, i = floor(t / .11); return sin(TAU * (620 + i % 2 * 130 + 500 * k) * k) * exp(-k * 24) * min(1, k * 300) * .7; }], whoosh: [1.5, t => noise(t * .3) * .3 * sin(PI * t / 1.5) + sin(TAU * (520 * t - 130 * t * t)) * .13 * sin(PI * t / 1.5)],
    splash: [.9, t => noise(t * .6) * exp(-t * 5) * .7 + (t > .15 ? slide(300, 800, .25, 9)(t - .15) * .4 : 0)], creak: [.3, t => sin(TAU * (300 + 90 * sin(t * 24)) * t) * .24 * (1 - t / .3)], win: [1.5, t => { let v = 0; for (const [at, f] of [[0, 523], [.13, 659], [.26, 784], [.42, 1047]]) if (t > at) v += sin(TAU * f * (t - at)) * exp(-(t - at) * 4) * .3; return v; }],
  };
  const TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  for (let i = 0; i < TUNE.length; i++) SOUNDS['note' + i] = [.34, t => { const f = 392 * 2 ** (TUNE[i] / 12); return (sin(TAU * f * t) + .35 * sin(TAU * f * 2 * t)) * exp(-t * 10) * .5 * min(1, t * 400); }];
  const sound = (k, volume = .7) => { const s = st; if (s && s.o.sounds !== false && window.playNow) playNow('slime' + k, SOUNDS[k][0], SOUNDS[k][1], volume); };

  /* ================= the pictures ================= */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = ceil(w); c.height = ceil(h); return c; };
  const circle = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, oval = (g, x, y, a, b, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
  function slab(g, x, y, w, h, r, fill, edge, line = 3) { r = min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = line; g.stroke(); } }
  const shade = (g, x0, y0, x1, y1, ...colours) => { const s = g.createLinearGradient(x0, y0, x1, y1); colours.forEach((c, i) => s.addColorStop(i / (colours.length - 1), c)); return s; };
  const glow = (g, x, y, r, colour) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, colour); s.addColorStop(1, colour.slice(0, 7) + '00'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); };
  function path(g, d, fill, edge, line = 3) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (edge) { g.strokeStyle = edge; g.lineWidth = line; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } }

  /* ---------- the slime: a wobbly pudding with a frilly hem, two soft feelers, and its dots glowing in its belly ---------- */
  const COATS = { mint: ['#d9ffe9', '#62e6b4', '#1fb394', '#0b6f6b'], baby: ['#fff0f0', '#ffb0b6', '#f47b97', '#a33a63'], lilac: ['#f6e9ff', '#c8a2ff', '#9268e0', '#54349c'], sky: ['#e4f8ff', '#7fcdf9', '#3f95dc', '#1f5595'], sun: ['#fffbe0', '#ffdc6b', '#f3a73a', '#a05f16'] };
  const DOT = ['#fffdf0', '#ffe07a', '#ffc2d8'];
  const DOT_STEP = 22, DOT_R = 9.4, dotScale = n => n > 10 ? .84 : 1;
  /* look: { sx, sy, lean, feel: how far its feelers lag, mood, blink, eyeX, eyeY, t: its own time, coat, hem: how much its hem ripples } */
  function drawSlime(g, n, k, x, y, look) {
    const w = wideOf(n, 1), h = tallOf(n, 1), { sx = 1, sy = 1, lean = 0, feel = 0, t = 0, mood = 'calm' } = look, coat = COATS[look.coat || 'mint'], q = w / 2;
    g.save(); g.translate(x, y); g.transform(k * sx, 0, -lean * k, k * sy, 0, 0);
    // feelers
    g.lineCap = g.lineJoin = 'round';
    for (const side of [-1, 1]) { const bx = side * w * .13, by = -h * .93, tx = side * (w * .17 + 7) - feel * 13 + sin(t * 2.3 + side) * 1.6, ty = -h - 15 + abs(feel) * 4 + sin(t * 3.1 + side * 2) * 1.5; g.strokeStyle = coat[3]; g.lineWidth = 8.5; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + side * 1, by - 11, tx, ty); g.stroke(); g.strokeStyle = coat[1]; g.lineWidth = 4.5; g.stroke(); circle(g, tx, ty, 7.6, coat[3]); circle(g, tx, ty, 5.6, '#fff3a6'); circle(g, tx - 1.6, ty - 1.8, 1.8, '#ffffff'); }
    // body
    const b = 1.6 * sin(t * 2.1), hem = (look.hem || 0) * 3 + 1, bumps = lim(round(w / 30), 3, 8);
    g.beginPath(); g.moveTo(-q, -7); g.bezierCurveTo(-q - 5 - b, -h * .56, -w * .37, -h - b, 0, -h - b); g.bezierCurveTo(w * .37, -h - b, q + 5 + b, -h * .56, q, -7);
    for (let i = 0; i < bumps; i++) { const x1 = q - w * i / bumps, x2 = q - w * (i + 1) / bumps, d = 9 + sin(t * 9 + i * 1.7) * hem; g.bezierCurveTo(x1 + 1, d, x2 - 1, d, x2, i === bumps - 1 ? -7 : -3); } g.closePath();
    const key = (look.coat || 'mint') + n; let fill = FILLS.get(key); if (!fill) { fill = shade(g, 0, -h, 0, 6, coat[0], coat[1], coat[2]); FILLS.set(key, fill); }
    g.globalAlpha *= .95; g.fillStyle = fill; g.fill(); g.strokeStyle = coat[3]; g.lineWidth = 3.4; g.stroke(); g.globalAlpha /= .95;
    g.globalAlpha *= .5; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(-q + 8, -14); g.bezierCurveTo(-q + 4, -h * .5, -w * .31, -h * .9, -w * .1, -h + 8); g.stroke(); g.globalAlpha /= .5; oval(g, w * .25, -h * .8, w * .05, h * .035, '#ffffffb0');
    // dots
    const spots = dotSpots(n), ds = dotScale(n), step = DOT_STEP * ds, high = spots.h * step, mid = -9 - high / 2, top = mid - high / 2;
    for (const [dx, dy, five] of spots.at) { const X = dx * step, Y = mid + dy * step; circle(g, X, Y, DOT_R * ds + 2.2, coat[3]); circle(g, X, Y, DOT_R * ds, DOT[five]); }
    drawFace(g, 0, (top - h) / 2 + 2, lim(.66 + w / 330, .85, 1.22) * min(1, (h + top - 2) / 31), look, coat);
    g.restore();
  }
  const FILLS = new Map();
  function drawFace(g, x, y, k, look, coat) {
    const { mood = 'calm', blink = 0, eyeX = 0, eyeY = 0 } = look; g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = g.fillStyle = '#23324d'; g.lineWidth = 3.2; g.lineCap = 'round'; const shut = blink > .5 || mood === 'squeeze' || mood === 'proud' || mood === 'giggle' || mood === 'sleep';
    oval(g, -27, 8, 6.5, 4.2, '#ff8fa3a8'); oval(g, 27, 8, 6.5, 4.2, '#ff8fa3a8');
    for (const s of [-1, 1]) { const ex = s * 15; g.beginPath();
      if (shut) { if (mood === 'squeeze') { g.moveTo(ex - 5 * s, -5); g.lineTo(ex + 2 * s * -1, 0); g.lineTo(ex - 5 * s * -1, 5); g.moveTo(ex + 5 * s, -5); g.lineTo(ex - 4 * s, 0); g.lineTo(ex + 5 * s, 5); } else if (mood === 'sleep' || (blink > .5 && mood !== 'proud' && mood !== 'giggle')) g.arc(ex, -2, 5.5, .25, PI - .25); else g.arc(ex, 3, 6, PI + .3, TAU - .3); g.stroke(); }
      else { const big = mood === 'ooh' ? 1.14 : 1; oval(g, ex, 0, 6.8 * big, 8.4 * big, '#23324d'); circle(g, ex + 1.8 + eyeX * 2, -3 + eyeY * 2, 2.9, '#ffffff'); circle(g, ex - 2.4 + eyeX * 2, 3.2 + eyeY * 2, 1.4, '#ffffffc0'); if (mood === 'worried' || mood === 'cry') { g.beginPath(); g.moveTo(ex - 6 * s, -14); g.lineTo(ex + 5 * s, -11); g.stroke(); } } }
    g.beginPath(); g.lineWidth = 2.8; g.strokeStyle = '#23324d';
    if (mood === 'happy' || mood === 'giggle') { g.moveTo(-7, 6); g.quadraticCurveTo(0, 8, 7, 6); g.quadraticCurveTo(6, 15, 0, 15); g.quadraticCurveTo(-6, 15, -7, 6); g.fillStyle = '#8c2f4d'; g.fill(); g.stroke(); oval(g, 0, 12.4, 3.4, 2, '#ff8fa3'); }
    else if (mood === 'ooh') { oval(g, 0, 10, 4, 5, '#8c2f4d'); } else if (mood === 'squeeze') { g.moveTo(-6, 9); g.quadraticCurveTo(-3, 6, 0, 9); g.quadraticCurveTo(3, 12, 6, 9); g.stroke(); } else if (mood === 'worried' || mood === 'cry') { g.arc(0, 13, 5, PI + .4, TAU - .4); g.stroke(); } else { g.arc(0, 5, 5.5, .35, PI - .35); g.stroke(); }
    if (mood === 'cry') { const d = (look.t * .9) % 1; for (const s of [-1, 1]) oval(g, s * 20, 6 + d * 20, 2.6, 4, '#aee6ff'); }
    g.restore();
  }
  const plaqueHigh = (n, k) => dotSpots(n).h * 21 * k + 16 * k;
  // a plaque with a ring for each dot, the first `lit` of them filled, and the number small beside it
  function plaque(g, n, x, y, k, lit, colour = '#ffe07a', back = '#1d2a3cdd', rim = '#d7a65a') {
    const s = dotSpots(n), step = 21 * k, w = s.w * step + 22 * k, h = plaqueHigh(n, k), r = 8 * k; slab(g, x - w / 2, y - h / 2, w, h, 12 * k, back, rim, 3);
    s.at.forEach(([dx, dy], i) => { const on = i < lit; circle(g, x + dx * step, y + dy * step, r + 1.8 * k, on ? '#fff7d0' : '#8ea2b5'); circle(g, x + dx * step, y + dy * step, on ? r : r - .6, on ? colour : '#101a28'); });
    label(g, n, x + w / 2 + 11, y);
  }
  function label(g, n, x, y, size = 18) { g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#17202ecc'; g.strokeText(n, x, y); g.fillStyle = '#fff6da'; g.fillText(n, x, y); }

  /* ---------- the walls: five sorts of place, and an amber one further down ---------- */
  const THEMES = {
    drain: { wall: ['#1e3d4c', '#35646a', '#24454f'], roof: '#162c38', ground: ['#4f7f83', '#2b4d59', '#182f3c'], lip: '#a7dcc6', trim: '#d7a65a' },
    cave: { wall: ['#23265c', '#454a9a', '#2c2f6c'], roof: '#1a1b47', ground: ['#6a68b8', '#3b3a80', '#1d1d50'], lip: '#b9b6f4', trim: '#e0b15f' },
    cellar: { wall: ['#452a3a', '#7c4f4c', '#4f2f3c'], roof: '#2f1b2a', ground: ['#9a6450', '#5c3740', '#33202e'], lip: '#eeb98a', trim: '#e7bd6e' },
    pipes: { wall: ['#1a2c4f', '#2f5382', '#1d3158'], roof: '#13203c', ground: ['#4c6ea0', '#273f6c', '#15233f'], lip: '#a8cdf0', trim: '#f0a35f' },
    crystal: { wall: ['#33195a', '#75429c', '#3c2068'], roof: '#241042', ground: ['#8a58bc', '#4b2a80', '#25124a'], lip: '#edc2ff', trim: '#f4c76d' },
    amber: { wall: ['#4a2a22', '#99633a', '#573226'], roof: '#331c19', ground: ['#b57c48', '#6a402c', '#38201c'], lip: '#ffdb98', trim: '#ffd071' },
  };
  const ORDER = ['drain', 'cave', 'cellar', 'pipes', 'crystal', 'amber'];
  function paintWalls(c, theme, W, H, Y0, K) {
    const g = c.getContext('2d'), T = THEMES[theme], r = random(theme.length * 31 + 5); g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; g.fillStyle = shade(g, 0, 0, 0, Y0, ...T.wall); g.fillRect(0, 0, W, H);
    const spikes = (up, colour, n, tall, base) => { g.fillStyle = colour; g.beginPath(); g.moveTo(-20, base); for (let i = 0; i <= n; i++) { const x = W * i / n, h = tall * (.35 + r() * .65), w = W / n; g.quadraticCurveTo(x - w * .2, base + up * 6, x + w * (r() - .5) * .3, base + up * h); g.quadraticCurveTo(x + w * .2, base + up * 6, x + w * .5, base); } g.lineTo(W + 20, up > 0 ? -20 : H); g.lineTo(-20, up > 0 ? -20 : H); g.fill(); };
    if (theme === 'drain') {
      for (let y = 0, row = 0; y < Y0; y += 34, row++) for (let x = -(row % 2) * 42; x < W; x += 84) { const v = r(); slab(g, x + 2, y + 2, 80, 30, 6, v < .5 ? '#ffffff0b' : v < .8 ? '#00000016' : '#8fe0c01c'); }
      for (const [x, R] of [[W * .22, 118], [W * .76, 132]]) { const y = Y0 - 210; circle(g, x, y, R + 20, '#16303a'); circle(g, x, y, R + 12, '#6d9a96'); circle(g, x, y, R, '#0f222c'); glow(g, x, y + 20, R * .95, '#58c9a055'); g.strokeStyle = '#5b8684'; g.lineWidth = 9; for (let i = -2; i <= 2; i++) { const d = i * R * .36, e = sqrt(R * R - d * d); g.beginPath(); g.moveTo(x + d, y - e); g.lineTo(x + d, y + e); g.stroke(); } for (let i = 0; i < 12; i++) circle(g, x + cos(i * TAU / 12) * (R + 6), y + sin(i * TAU / 12) * (R + 6), 4, '#2f5158'); }
      for (const x of [W * .49, W * .04, W * .96]) { glow(g, x, 190, 170, '#ffdf9066'); g.strokeStyle = '#14252e'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 166); g.stroke(); slab(g, x - 19, 164, 38, 50, 12, '#ffe6a0', '#14252e', 5); circle(g, x, 192, 9, '#ffffff'); }
      for (let i = 0; i < 34; i++) { const x = r() * W, l = 20 + r() * 74; g.strokeStyle = ['#4f9a72', '#6fbd83', '#3b7d66'][i % 3]; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + 9, 44 + l * .5, x - 2, 44 + l); g.stroke(); }
    } else if (theme === 'cave' || theme === 'amber') {
      const warm = theme === 'amber'; glow(g, W * .52, Y0 - 190, 430, warm ? '#ffc46c55' : '#8fa4ff55'); for (let i = 0; i < 3; i++) { g.fillStyle = warm ? ['#8a563466', '#754630', '#5f3828'][i] : ['#5659ab88', '#3d4089', '#30336f'][i]; g.beginPath(); g.moveTo(0, Y0); for (let x = 0; x <= W; x += 40) g.lineTo(x, Y0 - 190 + i * 62 - 46 * sin(x / (150 - i * 22) + i * 2) - 22 * sin(x / 53 + i)); g.lineTo(W, Y0); g.fill(); }
      if (warm) { const shell = (x, y, R) => { g.strokeStyle = '#ffd99a77'; g.lineWidth = 9; g.beginPath(); for (let a = 0; a < 15; a += .2) { const q = R * exp(-a * .17); g[a ? 'lineTo' : 'moveTo'](x + cos(a) * q, y + sin(a) * q); } g.stroke(); g.lineWidth = 4; for (let a = 0; a < 7; a += .35) { const q = R * exp(-a * .17); g.beginPath(); g.moveTo(x + cos(a) * q, y + sin(a) * q); g.lineTo(x + cos(a) * q * .66, y + sin(a) * q * .66); g.stroke(); } }; shell(W * .2, 250, 92); shell(W * .8, 300, 70); g.strokeStyle = '#ffe3b077'; g.lineWidth = 7; g.beginPath(); g.moveTo(W * .42, 200); g.quadraticCurveTo(W * .52, 150, W * .64, 210); g.stroke(); for (let i = 0; i < 9; i++) { const u = i / 8, x = lerp(W * .43, W * .63, u), y = 200 - sin(u * PI) * 24 + u * 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y + 26, x - 2, y + 48 - abs(u - .4) * 40); g.stroke(); } for (let i = 0; i < 16; i++) { const x = r() * W, y = 120 + r() * 360, q = 7 + r() * 13; glow(g, x, y, q * 3, '#ffc95a77'); path(g, `M${x - q} ${y} Q${x - q * .6} ${y - q * 1.3} ${x} ${y - q * 1.2} Q${x + q * 1.2} ${y - q * .7} ${x + q} ${y + q * .4} Q${x} ${y + q * 1.3} ${x - q} ${y}Z`, '#ffb938', '#a8641c', 2.5); } }
      else { for (let i = 0; i < 90; i++) { const x = r() * W, y = 60 + r() * 330, q = 1.5 + r() * 2.6; if (i % 6 === 0) glow(g, x, y, 24, '#8df0ff66'); circle(g, x, y, q, i % 3 ? '#9fe9ffcc' : '#ffffffcc'); } for (const [x, q] of [[W * .1, 1], [W * .9, 1.2], [W * .62, .7]]) for (let i = 0; i < 3; i++) path(g, `M${x - 30 * q + i * 24 * q} ${Y0} Q${x - 24 * q + i * 25 * q} ${Y0 - (80 + i % 2 * 70) * q} ${x - 16 * q + i * 24 * q} ${Y0 - (90 + i % 2 * 74) * q} Q${x - 4 * q + i * 24 * q} ${Y0 - 60 * q} ${x + 4 * q + i * 24 * q} ${Y0}Z`, '#6b6fc4', '#2a2c66', 3); }
      spikes(1, T.wall[2], 17, 150, 40);
    } else if (theme === 'cellar') {
      g.lineWidth = 3; for (let x = 0; x < W; x += 74) { g.fillStyle = x / 74 % 2 ? '#00000018' : '#ffffff09'; g.fillRect(x, 0, 74, Y0); g.strokeStyle = '#2d192a66'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Y0); g.stroke(); } for (const y of [170, 176 + 186]) { g.fillStyle = '#3a2130'; g.fillRect(0, y, W, 15); g.fillStyle = '#a06c58'; g.fillRect(0, y, W, 6); }
      for (let i = 0; i < 15; i++) { const x = 40 + i * W / 15, y = i % 4 === 2 ? 170 : 362, kind = floor(r() * 3); if (y === 170 && kind === 2) continue; if (kind === 0) { slab(g, x - 15, y - 46, 30, 46, 9, ['#7fb8a0', '#b9826a', '#9a7ab8'][i % 3], '#2d192a', 3); slab(g, x - 9, y - 58, 18, 14, 4, '#d9b48a', '#2d192a', 3); g.fillStyle = '#ffffff44'; g.fillRect(x - 9, y - 38, 5, 28); } else if (kind === 1) { oval(g, x, y - 24, 30, 24, '#8a5a48'); g.strokeStyle = '#4a2c33'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 24, 30, 24, 0, 0, TAU); g.stroke(); circle(g, x, y - 24, 6, '#3a2130'); } else { for (let q = 0; q < 3; q++) { const X = x - 16 + q * 15, h = 15 + q % 2 * 14; slab(g, X - 4, y - h, 8, h, 3, '#ffe9d2'); g.fillStyle = ['#7cf0df', '#ff9db4', '#ffd57a'][(i + q) % 3]; g.beginPath(); g.ellipse(X, y - h, 11, 10, 0, PI, TAU); g.fill(); } } }
      for (const [x, k] of [[W * .06, 1.35], [W * .94, 1.5], [W * .46, .95]]) { glow(g, x, Y0 - 110 * k, 190 * k, '#6ff3e055'); path(g, `M${x - 15 * k} ${Y0} Q${x - 9 * k} ${Y0 - 60 * k} ${x - 13 * k} ${Y0 - 108 * k} L${x + 13 * k} ${Y0 - 108 * k} Q${x + 9 * k} ${Y0 - 60 * k} ${x + 17 * k} ${Y0}Z`, '#d9f7e8', '#3b5a60', 3); path(g, `M${x - 66 * k} ${Y0 - 100 * k} Q${x - 56 * k} ${Y0 - 172 * k} ${x} ${Y0 - 174 * k} Q${x + 56 * k} ${Y0 - 172 * k} ${x + 66 * k} ${Y0 - 100 * k} Q${x} ${Y0 - 84 * k} ${x - 66 * k} ${Y0 - 100 * k}Z`, shade(g, 0, Y0 - 174 * k, 0, Y0 - 90 * k, '#8ffbe6', '#2fa6a8'), '#1e5d68', 3); for (const [a, b] of [[-32, -128], [3, -150], [34, -124]]) oval(g, x + a * k, Y0 + b * k, 8 * k, 6 * k, '#e6fff8'); }
      g.fillStyle = '#2f1b2a'; for (let x = 60; x < W; x += 240) path(g, `M${x - 13} 40 L${x + 13} 40 L${x + 11} 86 L${x - 11} 86Z`, '#5b3743');
    } else if (theme === 'pipes') {
      for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const x = i * W / 9, y = j * 140; slab(g, x + 4, y + 4, W / 9 - 8, 132, 9, (i + j) % 2 ? '#ffffff08' : '#00000014'); for (const [a, b] of [[14, 14], [W / 9 - 14, 14], [14, 126], [W / 9 - 14, 126]]) circle(g, x + a, y + b, 3, '#8fb4dd55'); }
      const pipe = (d, w, hot) => { path(g, d, null, '#0d1830', w + 8); path(g, d, null, hot ? '#c9733d' : '#4f7fae', w); g.save(); g.translate(-w * .16, -w * .2); path(g, d, null, hot ? '#f6b27a' : '#9cc8ea', w * .24); g.restore(); };
      pipe(`M-20 150 H${W * .2} Q${W * .25} 150 ${W * .25} 200 V300 Q${W * .25} 350 ${W * .31} 350 H${W * .52} Q${W * .57} 350 ${W * .57} 300 V30`, 40, true); pipe(`M${W * .1} 20 V${Y0}`, 30, false); pipe(`M${W + 20} 250 H${W * .78} Q${W * .73} 250 ${W * .73} 300 V${Y0}`, 46, false); pipe(`M${W * .9} 20 V160 Q${W * .9} 190 ${W * .87} 190 H${W * .66}`, 28, true); pipe(`M-20 430 H${W * .36} Q${W * .4} 430 ${W * .4} 470 V${Y0}`, 24, false);
      const joint = (x, y, a, b) => slab(g, x - a / 2, y - b / 2, a, b, 6, '#ffc994', '#0d1830', 4); joint(W * .14, 150, 18, 58); joint(W * .25, 255, 58, 18); joint(W * .57, 180, 58, 18); joint(W * .73, 420, 64, 18); joint(W * .44, 350, 18, 58);
      for (const [x, y, a] of [[W * .41, 200, .7], [W * .84, 360, -.9]]) { circle(g, x, y, 44, '#0d1830'); circle(g, x, y, 38, '#f2a763'); circle(g, x, y, 31, '#fff6e0'); g.strokeStyle = '#3a4a68'; g.lineWidth = 3; for (let i = -3; i <= 3; i++) { const q = i * .6 - PI / 2; g.beginPath(); g.moveTo(x + cos(q) * 23, y + sin(q) * 23); g.lineTo(x + cos(q) * 28, y + sin(q) * 28); g.stroke(); } g.strokeStyle = '#e2553f'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a - PI / 2) * 21, y + sin(a - PI / 2) * 21); g.stroke(); circle(g, x, y, 5, '#3a4a68'); }
      const X = W * .25, Y = 350; for (let i = 0; i < 6; i++) { g.save(); g.translate(X - 62, Y + 30); g.rotate(i * TAU / 6); slab(g, -5, -34, 10, 34, 5, '#ff7a66', '#0d1830', 3); g.restore(); } circle(g, X - 62, Y + 30, 11, '#ffd8a0'); glow(g, W * .5, Y0 - 120, 330, '#8fd0ff2b');
    } else {
      const gem = (x, y, h, w, a, c) => { g.save(); g.translate(x, y); g.rotate(a); glow(g, 0, -h * .5, h * .7, c[3]); path(g, `M${-w} 0 L${-w * .9} ${-h * .78} L${-w * .1} ${-h} L0 0Z`, c[0]); path(g, `M0 0 L${-w * .1} ${-h} L${w * .9} ${-h * .7} L${w} 0Z`, c[1]); path(g, `M${-w * .55} ${-h * .1} L${-w * .5} ${-h * .74}`, null, '#ffffff88', 4); path(g, `M${-w} 0 L${-w * .9} ${-h * .78} L${-w * .1} ${-h} L${w * .9} ${-h * .7} L${w} 0`, null, c[2], 3); g.restore(); };
      const pink = ['#ffb3e6', '#d865c4', '#7a2a8c', '#ff8fe055'], blue = ['#b4f2ff', '#5bb6ee', '#2c5aa8', '#79e0ff55'], gold = ['#fff0b8', '#f6bb62', '#a0602c', '#ffd98055']; glow(g, W * .5, Y0 - 180, 420, '#d99cff44');
      for (let i = 0; i < 26; i++) { const x = r() * W, y = 90 + r() * 330, q = 3 + r() * 6; path(g, `M${x} ${y - q * 1.5} L${x + q * .5} ${y} L${x} ${y + q * 1.5} L${x - q * .5} ${y}Z`, '#ffe6ffaa'); }
      for (const [x, k] of [[W * .09, 1.15], [W * .91, 1.3], [W * .5, .8], [W * .7, .62], [W * .31, .68]]) { gem(x - 40 * k, Y0 + 8, 150 * k, 24 * k, -.35, blue); gem(x + 44 * k, Y0 + 8, 130 * k, 22 * k, .4, gold); gem(x, Y0 + 8, 245 * k, 34 * k, .04, pink); }
      for (const [x, k] of [[W * .2, .8], [W * .61, .95], [W * .82, .6], [W * .4, .55]]) { gem(x, 36, 170 * k, 26 * k, PI + .12, blue); gem(x + 38 * k, 36, 110 * k, 18 * k, PI - .25, pink); }
    }
    // the roof
    g.fillStyle = T.roof; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 46); for (let x = 0; x < W; x += 70) g.quadraticCurveTo(x + 35, 46 + (r() - .2) * 26, x + 70, 44); g.lineTo(W, 0); g.fill();
    for (const [x0, x1] of [[0, 130], [W, W - 130]]) { g.fillStyle = shade(g, x0, 0, x1, 0, '#0a0e1c88', '#0a0e1c00'); g.fillRect(min(x0, x1), 0, 130, H); }
  }
  const DROP = 42, STRIP = 170, DOORWAY = 205;   // a step down after a door; rock between floors; how high a doorway is
  const stepped = F => F.gate && F.gate.kind !== 'tunnel';
  function paintGround(c, F, theme, W, H, Y0, K, spouts) {
    const g = c.getContext('2d'), T = THEMES[theme], r = random(77); g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; const parts = stepped(F) ? [[0, F.gate.x, F.flip ? DROP : 0], [F.gate.x, W, F.flip ? 0 : DROP]] : [[0, W, 0]];
    for (const [a, b, d] of parts) {
      const y = Y0 + d; g.fillStyle = shade(g, 0, y, 0, H, ...T.ground); g.fillRect(a, y, b - a, H - y); g.save(); g.beginPath(); g.rect(a, y, b - a, H - y); g.clip();
      for (let i = 0; i < 46; i++) { const x = r() * W, yy = y + 40 + r() * (H - y - 30), q = 9 + r() * 26; slab(g, x - q, yy - q * .55, q * 2, q * 1.1, q * .5, i % 2 ? '#ffffff0d' : '#00000020'); }
      for (let x = a - r() * 40; x < b;) { const w = 62 + r() * 62; slab(g, x + 1.5, y + 1, w - 3, 21 + r() * 7, 8, T.ground[0], '#0b122455', 2); g.fillStyle = T.lip; g.globalAlpha = .9; slab(g, x + 4, y + 1, w - 8, 6, 3, T.lip); g.globalAlpha = 1; x += w; } g.restore();
    }
    for (const q of spouts) { slab(g, q.x - q.w / 2 - 12, 0, q.w + 24, 44, 6, '#00000044'); slab(g, q.x - q.w / 2 - 6, -10, q.w + 12, 56, 8, '#0c1526', null); slab(g, q.x - q.w / 2 - 15, 34, q.w + 30, 20, 8, T.trim, '#3a2517', 3); }
  }
  function paintPool(c, W, H, K) {
    const g = c.getContext('2d'), r = random(12), Y = H * .56; g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.fillStyle = shade(g, 0, 0, 0, Y, '#141a4a', '#2b3f8c', '#3f7fb4'); g.fillRect(0, 0, W, H); glow(g, W / 2, Y, 620, '#7ffbe688');
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#3b4f9e', '#2c3c84', '#202c6a'][i]; g.beginPath(); g.moveTo(0, Y); for (let x = 0; x <= W; x += 30) { const edge = abs(x / W - .5) * 2; g.lineTo(x, Y - 20 - edge ** 2 * (300 - i * 70) - 24 * sin(x / (74 - i * 9) + i)); } g.lineTo(W, Y); g.fill(); }
    g.fillStyle = '#111640'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 90); for (let i = 0; i <= 15; i++) { const x = W * i / 15, h = 40 + r() * 90; g.quadraticCurveTo(x + 4, 50, x + W / 40, 50 + h); g.quadraticCurveTo(x + W / 22, 50, x + W / 15, 54); } g.lineTo(W, 0); g.fill(); for (let i = 0; i < 70; i++) { const x = r() * W, y = 70 + r() * (Y - 170); if (i % 5 === 0) glow(g, x, y, 26, '#a8fff077'); circle(g, x, y, 1.4 + r() * 2.4, i % 3 ? '#b6fff2' : '#fff2b0'); }
    g.fillStyle = shade(g, 0, Y, 0, H, '#8ffbe6', '#35b9cf', '#1c62a8', '#173a7c'); g.fillRect(0, Y, W, H - Y); for (let i = 0; i < 46; i++) { const y = Y + 8 + r() * (H - Y); oval(g, r() * W, y, 20 + r() * 50, 2.6, '#e8fffa44'); }
    for (const [x, k, f] of [[W * .07, 1.1, 1], [W * .95, 1.2, 0], [W * .2, .7, 0], [W * .83, .75, 1]]) { const y = Y + 46 * k; oval(g, x, y, 86 * k, 20 * k, '#2c8f74'); oval(g, x, y - 4, 80 * k, 16 * k, '#5fd08f'); if (f) { for (let i = -2; i <= 2; i++) { g.save(); g.translate(x, y - 8); g.rotate(i * .5); oval(g, 0, -22 * k, 10 * k, 24 * k, i % 2 ? '#ffb9dc' : '#ffe0f0'); g.restore(); } circle(g, x, y - 12 * k, 8 * k, '#ffe07a'); } }
  }

  /* ---------- the things on a floor. Each is drawn in two goes: what's behind the slime in it, and what's in front ---------- */
  // how much of a slime its dots take up, from the floor: that's the part that goes down into the glass, with its face looking out. And how deep the glass is
  const sinkOf = (n, k) => (dotSpots(n).h * DOT_STEP * dotScale(n) + 19) * k * 1.06, depthOf = p => max(62, sinkOf(p.need, p.k) + 12);
  function floorY(s, F, x) { return s.Y0 + (stepped(F) && zoneAt(F, x) ? DROP : 0); }
  // where a slime sits when it's in a place: { x, y, sx, sy }
  function seatOf(s, F, p, n) {
    const y = floorY(s, F, p.x), look = p.look;
    if (p.kind === 'drain' || p.kind === 'lock') { const sx = min(1, (p.mouth - 8) / wideOf(n, p.k)), sink = sinkOf(n, p.k); return { x: p.x, y: y + sink, sx, sy: 1.06 }; }
    if (p.kind === 'scales') { const a = look.rig.a; return { x: p.x - (p.ready ? F.dir * wideOf(p.ready, p.k * .8) * .5 : 0), y: y - 92 - tiltY(p, p.x, a) - 10, sx: 1, sy: 1 }; }
    if (p.kind === 'mushroom') return { x: p.x, y: y - 268 + sin(s.t * 1.7) * 3, sx: 1, sy: 1 };
    if (p.kind === 'wheel') { const side = p.x < p.mate.x ? -1 : 1; return { x: p.x, y: y - 34 + side * look.rig.a * 120, sx: 1, sy: 1 }; }
    return { x: p.x, y: y - 14, sx: 1, sy: 1 };
  }
  const tiltY = (p, x, a) => -(x - p.hub) * a * F_SIGN(p);   // a > 0: the slime's side is down
  const F_SIGN = p => p.x < p.hub ? -1 : 1;
  function drawTube(g, x, y, w, k, front, T, depth) {   // a glass pipe with a brass collar. k: how far it has come out, 0 to 1
    if (k <= 0) return; const q = w / 2;
    if (!front) { g.fillStyle = '#0c1830'; g.fillRect(x - q, y - 4, w, depth + 4); g.fillStyle = shade(g, x - q, 0, x + q, 0, '#bff4ff33', '#bff4ff08', '#bff4ff22'); g.fillRect(x - q, y - 4, w, depth); oval(g, x, y - 5, q + 5, 8, '#07101f'); }
    else { g.fillStyle = '#eafcff2e'; g.fillRect(x - q + 4, y + 8, 9, depth - 14); g.fillStyle = '#eafcff1c'; g.fillRect(x + q - 12, y + 8, 5, depth - 14); g.strokeStyle = '#c9f3ff88'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - q, y + 4); g.lineTo(x - q, y + depth); g.moveTo(x + q, y + 4); g.lineTo(x + q, y + depth); g.stroke(); slab(g, x - q - 15, y - 7, w + 30, 12, 6, T.trim, '#3a2517', 3); g.fillStyle = '#fff3cf99'; g.fillRect(x - q - 6, y - 4, w * .5, 2.6); }
  }
  function dottedRock(g, n, k, x, y, a = 0) {   // a boulder with dots, standing on y
    const w = wideOf(n, k), s = dotSpots(n), ds = dotScale(n) * k, step = DOT_STEP * ds, h = max(s.h * step + 24 * k, w * .6); g.save(); g.translate(x, y); g.rotate(a);
    path(g, `M${-w * .48} 0 Q${-w * .58} ${-h * .55} ${-w * .3} ${-h * .94} Q0 ${-h * 1.1} ${w * .32} ${-h * .92} Q${w * .57} ${-h * .5} ${w * .48} 0Z`, shade(g, 0, -h, 0, 0, '#c9cfdd', '#8c94ab', '#5f6781'), '#333a52', 3.4); path(g, `M${-w * .36} ${-h * .6} Q${-w * .3} ${-h * .84} ${-w * .12} ${-h * .9}`, null, '#ffffff99', 4);
    for (const [dx, dy, five] of s.at) { circle(g, dx * step, -h * .47 + dy * step, DOT_R * ds + 1.6, '#333a52'); circle(g, dx * step, -h * .47 + dy * step, DOT_R * ds, DOT[five]); } g.restore(); return h;
  }
  function placeBack(g, s, F, p, T) {
    const y = floorY(s, F, p.x), L = p.look, sh = L.shake ? sin(s.t * 60) * L.shake * 5 : 0; g.save(); g.translate(sh, 0);
    if (L.hot) { const r = p.mouth * .6 + 46; g.globalAlpha = L.hot * (.75 + .25 * sin(s.t * 8)); glow(g, p.x, y - 20, r * 1.5, '#fff0a0aa'); g.globalAlpha = 1; }
    if (p.kind === 'drain') drawTube(g, p.x, y, p.mouth, 1, false, T, s.H - y);
    if (p.kind === 'lock') { const k = 1 - L.gone; if (k > .02) { g.globalAlpha = k; drawTube(g, p.x, y, p.mouth, 1, false, T, depthOf(p)); g.globalAlpha = 1; } }
    if (p.kind === 'scales') {
      const a = L.rig.a * F_SIGN(p), b = y - 92; path(g, `M${p.hub - 30} ${y + 2} L${p.hub - 9} ${b} L${p.hub + 9} ${b} L${p.hub + 30} ${y + 2}Z`, '#8d5a3c', '#3a2517', 4); g.save(); g.translate(p.hub, b); g.rotate(Math.atan(a)); const l = p.x - p.hub, r = p.farX - p.hub; slab(g, min(l, r), -6, abs(l - r), 12, 6, T.trim, '#3a2517', 3); g.restore(); circle(g, p.hub, b, 13, L.rig.ok ? '#8dffb8' : '#ffe7ad'); g.strokeStyle = '#3a2517'; g.lineWidth = 3; g.beginPath(); g.arc(p.hub, b, 13, 0, TAU); g.stroke();
      const pan = (x, w) => { const Y = b - tiltY(p, x, L.rig.a); path(g, `M${x - w / 2} ${Y - 15} Q${x - w * .42} ${Y + 9} ${x} ${Y + 9} Q${x + w * .42} ${Y + 9} ${x + w / 2} ${Y - 15}Z`, '#e5b066', '#3a2517', 3.4); slab(g, x - w / 2 - 4, Y - 19, w + 8, 9, 4, '#ffdc9a', '#3a2517', 3); return Y - 17; };
      const Y = pan(p.farX, p.far - 8), X = pan(p.x, p.pan - 8); dottedRock(g, p.need + p.ready, p.k * .8, p.farX, Y); if (p.ready) dottedRock(g, p.ready, p.k * .8, p.x + F.dir * (p.pan / 2 - 10 - wideOf(p.ready, p.k * .8) / 2), X); label(g, p.need + p.ready, p.farX, y - 16);
    }
    if (p.kind === 'mushroom') {
      // the nest, hung from the roof
      const ny = y - 268 + sin(s.t * 1.7) * 3, w = max(wideOf(p.need, p.k) * 1.16, 118); g.strokeStyle = '#6b4a35'; g.lineWidth = 6; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(p.x + q * w * .22, 30); g.lineTo(p.x + q * w * .47, ny - 12); g.stroke(); } L.nest = [ny, w]; oval(g, p.x, ny - 6, w * .5, 13, '#4a2f2c');
      const sq = 1 - L.press * .55, h = 74 * sq, cw = p.w * (1 + L.press * .12); path(g, `M${p.x - 17} ${y + 4} Q${p.x - 10} ${y - h * .5} ${p.x - 20} ${y - h * .7} L${p.x + 20} ${y - h * .7} Q${p.x + 10} ${y - h * .5} ${p.x + 19} ${y + 4}Z`, '#ffeedd', '#7a4250', 3.4);
      path(g, `M${p.x - cw / 2} ${y - h * .5} Q${p.x - cw * .46} ${y - h - 30 * sq} ${p.x} ${y - h - 34 * sq} Q${p.x + cw * .46} ${y - h - 30 * sq} ${p.x + cw / 2} ${y - h * .5} Q${p.x} ${y - h * .28} ${p.x - cw / 2} ${y - h * .5}Z`, shade(g, 0, y - h - 34, 0, y - h * .4, '#ff9a86', '#e2475f'), '#7a2340', 4);
      L.capY = y - h - 30 * sq; plaque(g, p.need, p.x, y + 58, 1.05 * p.k, L.lit, '#ffe07a', '#7a2340e0', '#ff9a86');
    }
    if (p.kind === 'wheel' && p.x < p.mate.x) {
      const x = (p.x + p.mate.x) / 2, R = 128, c = y - 138, rig = L.rig; if (rig.ok) { const X = x + R * .7; slab(g, X - 17, 30, 34, c - 46 - R * .6, 15, '#9fe9ffaa'); for (let i = 0; i < 5; i++) { const u = (s.t * 1.6 + i / 5) % 1; slab(g, X - 11 + i * 7 % 20, 40 + u * (c - 100 - R * .6), 4, 30, 2, '#ffffffbb'); } slab(g, X - 26, 24, 52, 22, 8, T.trim, '#3a2517', 3); for (let i = 0; i < 6; i++) { const u = (s.t * 1.9 + i / 6) % 1; circle(g, X + (i - 2.5) * 13 * (.4 + u), c - R * .9 - sin(u * PI) * 24, 5 * (1 - u) + 1, '#d9f8ff'); } }
      g.save(); g.translate(x, c); g.rotate(rig.turn); g.strokeStyle = '#4a2f2c'; for (const [q, e] of [[R, 15], [R * .62, 9]]) { g.lineWidth = e + 6; g.strokeStyle = '#3a2517'; g.beginPath(); g.arc(0, 0, q, 0, TAU); g.stroke(); g.lineWidth = e; g.strokeStyle = '#b9794a'; g.stroke(); } for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); slab(g, -5, -R - 20, 10, R + 20, 4, '#d3935c', '#3a2517', 3); slab(g, -19, -R - 24, 38, 15, 5, '#8ed1e8', '#234a66', 3); } g.restore();
      const face = { mood: rig.ok ? 'happy' : 'calm', blink: s.t % 4.1 < .12 ? 1 : 0, eyeX: 0, t: s.t }; circle(g, x, c, 35, '#3a2517'); circle(g, x, c, 31, '#ffd898'); drawFace(g, x, c - 3, .86, face);
      // the beam with a tub at each end
      const a = rig.a * 120, Y = y - 34; g.strokeStyle = '#3a2517'; g.lineWidth = 17; g.beginPath(); g.moveTo(p.x, Y - a + 8); g.lineTo(p.mate.x, Y + a + 8); g.stroke(); g.strokeStyle = T.trim; g.lineWidth = 11; g.stroke();
    }
    if (p.kind === 'plate') { const d = L.press * 11; slab(g, p.x - p.w / 2, y - 15 + d, p.w, 26, 8, L.gone ? '#9be8a8' : '#ffb46b', '#3a2517', 4); g.fillStyle = '#fff3cf88'; g.fillRect(p.x - p.w / 2 + 10, y - 11 + d, p.w - 20, 4); if (L.gone < 1) { g.globalAlpha = 1 - L.gone; plaque(g, p.need, p.x, y + 62, p.k * 1.05, L.lit, '#ffe07a', '#1d2a3cdd', '#ffb46b'); g.globalAlpha = 1; } }
    if (p.kind === 'seesaw') {
      const far = F.gate.x, mid = (p.x + F.dir * p.w * .36 + far) / 2, a = L.rig.a, half = abs(far - p.x) * .5 + 34, at = (p.x + far) / 2, tilt = a * F.dir; path(g, `M${at - 26} ${y + 2} Q${at} ${y - 62} ${at + 26} ${y + 2}Z`, '#8d5a3c', '#3a2517', 4); g.save(); g.translate(at, y - 32); g.rotate(tilt); slab(g, -half - 20, -7, half * 2 + 40, 14, 7, '#d3935c', '#3a2517', 3.4); g.restore();
      if (!L.fly) dottedRock(g, p.need, p.k * .84, far - F.dir * 2, y - 38 + (far - at) * Math.tan(tilt), tilt);
    }
    if (p.kind === 'flower') drawFlower(g, s, F, p, y);
    g.restore();
  }
  function drawFlower(g, s, F, p, y) {
    const L = p.look, o = L.bloom, x = p.x + F.dir * 42, sway = sin(s.t * 1.5) * 4, hx = lerp(x - F.dir * 52, x + F.dir * 4, o) + sway, hy = lerp(y - 78 - min(1, L.sip * 4) * 34, y - 226, ease(o)) + (L.sip ? sin(s.t * 30) * 3 : 0); path(g, `M${x - 42} ${y - 34} L${x + 42} ${y - 34} L${x + 31} ${y + 2} L${x - 31} ${y + 2}Z`, '#d9805a', '#5c2c2c', 4); slab(g, x - 48, y - 46, 96, 15, 6, '#f09c70', '#5c2c2c', 4);
    const d = `M${x} ${y - 46} C${x + F.dir * 18} ${y - 110 - o * 60} ${hx + F.dir * 26 * (1 - o)} ${hy - 62 * (1 - o) + 40 * o} ${hx} ${hy}`; path(g, d, null, '#1f5d48', 15); path(g, d, null, o > .2 ? '#63cf7e' : '#8db46a', 9); for (const q of [-1, 1]) path(g, `M${x} ${y - 62} Q${x + q * 34} ${y - 92 - o * 20} ${x + q * 58} ${y - 62 - o * 22} Q${x + q * 30} ${y - 48} ${x} ${y - 62}Z`, o > .2 ? '#63cf7e' : '#8db46a', '#1f5d48', 3);
    g.save(); g.translate(hx, hy); const R = lerp(24, 62, o); for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8 + o * .4 + sin(s.t + i) * .03); g.fillStyle = i % 2 ? '#ff9ccb' : '#ffc4e0'; g.strokeStyle = '#a23c78'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -R * .74, lerp(8, 21, o), R * .52, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); } circle(g, 0, 0, 28, '#a0602c'); circle(g, 0, 0, 25, '#ffd76a'); drawFace(g, 0, -2, .74, { mood: o > .5 ? 'happy' : L.sip ? 'ooh' : 'worried', blink: s.t % 3.7 < .12 ? 1 : 0, t: s.t }); g.restore();
    if (o < .6) { const bx = p.x - F.dir * 52, by = y - 168 + sin(s.t * 2) * 3; g.globalAlpha = 1 - o / .6; slab(g, bx - 48, by - 32, 96, 62, 26, '#ffffff', '#35507a', 3); circle(g, hx - F.dir * 12, hy - 46, 5, '#fff'); circle(g, lerp(bx, hx, .55), by + 42, 8, '#fff'); for (const q of [-1, 1]) { circle(g, bx + q * 20, by, 14, '#1f8f86'); circle(g, bx + q * 20, by, 11, L.lit > (q + 1) / 2 ? '#ffe07a' : '#8ff0d0'); } g.globalAlpha = 1; }
  }
  function placeFront(g, s, F, p, T) {
    const y = floorY(s, F, p.x), L = p.look, sh = L.shake ? sin(s.t * 60) * L.shake * 5 : 0; g.save(); g.translate(sh, 0);
    if (p.kind === 'drain') { drawTube(g, p.x, y, p.mouth, 1, true, T, s.H - y); plaque(g, p.need, p.x, y + depthOf(p) + 12 + plaqueHigh(p.need, p.k * (p.k > 1.2 ? .95 : 1.05)) / 2, p.k * (p.k > 1.2 ? .95 : 1.05), L.lit); }
    if (p.kind === 'lock') { const k = 1 - L.gone; if (k > .02) { g.globalAlpha = k; drawTube(g, p.x, y, p.mouth, 1, true, { trim: '#ffd24d' }, depthOf(p)); plaque(g, p.need, p.x, y + depthOf(p) + 8 + plaqueHigh(p.need, p.k * 1.05) / 2, p.k * 1.05, L.lit, '#8dffb8', '#3a2517', '#ffd24d'); g.globalAlpha = 1; } }
    if (p.kind === 'mushroom' && L.nest) { const [ny, w] = L.nest; path(g, `M${p.x - w * .5} ${ny - 8} Q${p.x - w * .4} ${ny + 32} ${p.x} ${ny + 32} Q${p.x + w * .4} ${ny + 32} ${p.x + w * .5} ${ny - 8} Q${p.x} ${ny + 14} ${p.x - w * .5} ${ny - 8}Z`, '#b9845a', '#4a2f2c', 4); g.strokeStyle = '#7d5236'; g.lineWidth = 3; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(p.x + i * w * .12 - 6, ny + 4); g.lineTo(p.x + i * w * .11 + 8, ny + 25 - abs(i) * 3); g.stroke(); } }
    if (p.kind === 'wheel') { const q = seatOf(s, F, p, p.need), w = wideOf(p.need, p.k) + 22; path(g, `M${q.x - w / 2} ${q.y - 3} L${q.x + w / 2} ${q.y - 3} L${q.x + w * .42} ${q.y + 22} L${q.x - w * .42} ${q.y + 22}Z`, '#8ed1e8', '#234a66', 4); slab(g, q.x - w / 2 - 6, q.y - 9, w + 12, 11, 5, '#d9f5ff', '#234a66', 3); if (p.x < p.mate.x) { const x = (p.x + p.mate.x) / 2, yy = y + 54; slab(g, x - 62, yy - 25, 124, 50, 16, '#1d2a3cdd', '#8ed1e8', 3); const on = L.rig.ok; for (const e of [-1, 1]) { g.save(); g.translate(x + e * 34, yy + 13); g.scale(.3, .3); path(g, 'M-50 0 Q-56 -78 0 -80 Q56 -78 50 0Z', on ? '#62e6b4' : '#8ea2b5', '#0b1220', 8); g.restore(); } g.fillStyle = on ? '#8dffb8' : '#fff6da'; g.fillRect(x - 10, yy - 8, 20, 5); g.fillRect(x - 10, yy + 2, 20, 5); } }
    g.restore();
  }
  function drawGate(g, s, F, T) {
    const d = F.gate; if (!d) return; const L = d.look, x = d.x, w = d.w, y = s.Y0;
    if (d.kind === 'tunnel') {
      const h = tallOf(d.need, F.k) + 20, top = y - h, a = x - w / 2, sh = L.shake ? sin(s.t * 60) * L.shake * 4 : 0; g.save(); g.translate(sh, 0); g.fillStyle = '#0a1020cc'; g.fillRect(a + 4, top, w - 8, h); g.fillStyle = shade(g, a, 0, a + w, 0, T.ground[1], T.ground[0], T.ground[1]); g.fillRect(a, 0, w, top); g.fillStyle = '#0b122433'; for (let i = 0, yy = top - 32; yy > 20; yy -= 36, i++) for (let q = i % 2 ? 0 : 1; q < 4; q += 2) slab(g, a + 6 + q * (w - 12) / 4, yy, (w - 12) / 2 - 6, 28, 7, '#0b122426');
      g.strokeStyle = '#0b1224aa'; g.lineWidth = 4; g.strokeRect(a, -10, w, top + 10); slab(g, a - 10, top - 13, w + 20, 18, 8, T.trim, '#3a2517', 3); plaque(g, d.need, x, top - 62, F.k * 1.05, L.lit, '#8dffb8', '#1d2a3cee', T.trim); g.fillStyle = '#fff6da'; for (const q of [-1, 1]) path(g, `M${x + q * 20 - q * 9} ${top + 22} L${x + q * 20 + q * 9} ${top + 22} M${x + q * 20 + q * 3} ${top + 15} L${x + q * 20 + q * 10} ${top + 22} L${x + q * 20 + q * 3} ${top + 29}`, null, '#ffffff88', 4); g.restore(); return;
    }
    const top = y - DOORWAY, a = x - w / 2, base = y + DROP; g.fillStyle = '#0a1020aa'; g.fillRect(a + 3, top, w - 6, base - top);
    const o = L.o;
    if (d.kind === 'plate' || d.kind === 'locks') { const lift = ease(o) * (DOORWAY + 10), h = base - top, yy = top - lift; g.save(); g.beginPath(); g.rect(a - 30, top - 2, w + 60, h + 4); g.clip(); slab(g, a + 5, yy, w - 10, h - 2, 10, shade(g, a, 0, a + w, 0, '#b9794a', '#e0a468', '#a7683e'), '#3a2517', 4); g.strokeStyle = '#3a251788'; g.lineWidth = 3; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(a + 9, yy + h * i / 5); g.lineTo(a + w - 9, yy + h * i / 5); g.stroke(); } for (const q of [26, h - 26]) slab(g, a + 7, yy + q - 7, w - 14, 14, 3, '#7c8aa6', '#3a2517', 3); circle(g, x, yy + h * .42, 24, '#3a2517'); circle(g, x, yy + h * .42, 21, '#ffd898'); drawFace(g, x, yy + h * .42 - 3, .58, { mood: o > .02 ? 'happy' : L.bump > 0 ? 'ooh' : 'sleep', t: s.t }); g.restore(); if (o < .02) for (let i = 0; i < 2; i++) { const u = (s.t * .4 + i * .5) % 1; g.globalAlpha = sin(u * PI) * .8; label(g, 'z', x + 26 + u * 16, top + 74 - u * 46, 14 + u * 9); g.globalAlpha = 1; } }
    if (d.kind === 'flower' && o < 1) { const k = 1 - ease(o); g.globalAlpha = min(1, k * 2); for (let i = 0; i < 3; i++) { const q = (i - 1) * w * .27; let p = `M${x + q * k} ${top}`; for (let j = 1; j <= 6; j++) p += ` Q${x + q + (j % 2 ? 1 : -1) * 17} ${top + (j - .5) * (base - top) / 6 * k} ${x + q} ${top + j * (base - top) / 6 * k}`; path(g, p, null, '#1f4a3c', 14); path(g, p, null, ['#4f9a5f', '#6ab36b', '#3f8a5c'][i], 8); } for (let j = 0; j < 7; j++) { const yy = top + 20 + j * (base - top) / 7.4 * k, q = j % 2 ? 1 : -1; path(g, `M${x + q * 9} ${yy} L${x + q * 27} ${yy - 6} L${x + q * 11} ${yy + 11}Z`, '#d9e8b0', '#1f4a3c', 2.5); } g.globalAlpha = 1; }
    g.fillStyle = shade(g, a, 0, a + w, 0, T.ground[1], T.ground[0], T.ground[1]); g.fillRect(a, 0, w, top); g.strokeStyle = '#0b1224aa'; g.lineWidth = 4; g.strokeRect(a, -10, w, top + 10); slab(g, a - 10, top - 13, w + 20, 18, 8, T.trim, '#3a2517', 3);
  }
  function drawHand(g, x, y, k, press) { g.save(); g.translate(x, y); g.scale(k * (1 - press * .08), k * (1 - press * .08)); g.rotate(-.32); path(g, 'M-9 4 Q-9 -8 0 -8 Q9 -8 9 4 L9 34 Q13 27 21 30 Q26 32 26 38 Q32 35 37 40 Q40 43 40 49 Q46 48 49 54 Q51 58 50 68 Q49 92 36 104 L2 104 Q-10 92 -20 74 Q-31 58 -25 53 Q-19 48 -9 60Z', '#fffdf6', '#39435f', 4); path(g, 'M9 36 L9 52 M26 42 L26 55 M40 52 L40 60', null, '#39435f66', 3); g.restore(); }

  /* ================= starting and stopping ================= */
  const HIGH = 780, HOLD = .4, TAP_MOVE = 13, GRAB = 42, HELP = 20, SHOW_HOW = 2.6, BITS = 90;
  const CSS = `
  .slimeWorld { position: absolute; inset: 0; overflow: hidden; background: #162c38; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .slimeWorld canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }`;
  let st = null;
  function start(o) {
    stop();
    if (!document.getElementById('slimeCss')) { const c = document.createElement('style'); c.id = 'slimeCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'slimeWorld'; wrap.innerHTML = '<canvas></canvas>'; o.root.appendChild(wrap); const cv = wrap.querySelector('canvas');
    const level = lim(round(+o.level || 2), 1, 3), rnd = random(o.seed ?? floor(Math.random() * 1e9)), total = level === 1 ? between(4, 5, rnd) : 10;
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), level, rnd, total, plans: planGame(level, total, rnd), at: 0, F: null, next: null, back: canvas(2, 2), backNext: canvas(2, 2), paintedNext: '', t: 0, mode: '', mt: 0, tries: 0, cam: 0, w: 0, h: 0, W: NARROW, H: HIGH, Y0: 545, K: 1, left: 0, topPx: 0, quality: min(2, max(1, devicePixelRatio || 1)), frames: 0, slow: 0,
      finger: null, lastTap: null, menu: null, over: null, bits: Array.from({ length: BITS }, () => ({ on: false })), nextBit: 0, idle: 0, hint: null, did: {}, toldHold: false, talk: null, jobs: [], rate: 1, still: 0, bonked: false, later: [], sips: [], sparkle: null };
    s.after = (secs, f) => s.later.push({ t: s.t + secs, f });
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); measure(s);
    const first = newSlime(total); first.look = newLook(); s.F = nextFloor(s, 0, [first]); paintBack(s, s.back, s.F); beginFloor(s, true);
    if (o.sounds !== false && window.readyNow) for (const k in SOUNDS) s.jobs.push(() => readyNow('slime' + k, SOUNDS[k][0], SOUNDS[k][1])); s.jobs.push(() => paintAhead(s));
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = 0; FILLS.clear();
    for (const c of [s.cv, s.back, s.backNext]) c.width = c.height = 0;   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  // the view: always the same height (or taller, on a narrow screen), and as wide as the screen is
  function measure(s) {
    const b = s.wrap.getBoundingClientRect(); s.hidden = !b.width || !b.height; if (s.hidden) return false; s.left = b.left; s.topPx = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.h && s.cv.width === round(w * s.quality)) return false;
    s.w = w; s.h = h; s.K = min(h / HIGH, w / NARROW); s.W = w / s.K; s.H = h / s.K; s.Y0 = 545 + (s.H - HIGH) * .6; s.cv.width = round(w * s.quality); s.cv.height = round(h * s.quality); return true;
  }
  function fit(s) {
    if (!measure(s)) { if (s.hidden) letGo(s); return; } letGo(s); s.menu = s.hint = null; s.paintedNext = ''; const k = s.K * s.quality;
    if (s.mode === 'end') { paintPool(sizeBack(s, s.back), s.W, s.H, k); draw(s); return; }
    const F = s.F; for (const q of F.slimes) for (let n = 0; q.look.acts.length && n < 60; n++) { const a = q.look.acts.shift(); if (a.x === null) { a.x = q.look.x; a.y = q.look.y; } a.f(1, q.look, a); if (a.end) a.end(); }   // whatever they were doing is done
    replace(s, F); for (const q of F.slimes) if (!q.at && !q.drop) Object.assign(q.look, { x: q.look.tx, y: floorY(s, F, q.look.tx), inside: null, riding: null, falling: false }); paintBack(s, s.back, F);
    if (s.next === 'pool') paintPool(sizeBack(s, s.backNext), s.W, s.H, k); else if (s.next) { replace(s, s.next); paintBack(s, s.backNext, s.next); } if (s.mode === 'drop') s.mt = 99;   // straight to the next floor
    draw(s);
  }
  // the same floor in another width
  function replace(s, F) { const by = s.W / F.w; layOut(F, s.W, F.flip); for (const q of F.slimes) { const L = q.look; L.x *= by; if (L.tx !== undefined) L.tx *= by; } settle(s, F); for (const p of F.spouts) p.x *= by; for (const p of F.places) p.look.fly = p.look.fly && { ...p.look.fly, gone: true }; const b = F.slimes.find(q => q.baby); if (b) { b.look.x = b.look.tx; b.look.y = floorY(s, F, b.look.x); } }
  const sizeBack = (s, c) => { const w = round(s.w * s.quality), h = round(s.h * s.quality); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
  function paintBack(s, c, F) { const theme = themeAt(s, F.at), k = s.K * s.quality; if (c === s.backNext && s.paintedNext === theme) s.paintedNext = ''; else paintWalls(sizeBack(s, c), theme, s.W, s.H, s.Y0, k); paintGround(c, F, theme, s.W, s.H, s.Y0, k, F.spouts); }
  const themeAt = (s, i) => ORDER[s.level === 1 ? [0, 1, 2, 4][i] : i];
  // the next floor's walls don't depend on what will be on it, so they're painted early, when nothing is happening
  function paintAhead(s) { if (s.at + 1 < s.plans.length && s.mode !== 'drop') { const theme = themeAt(s, s.at + 1); paintWalls(sizeBack(s, s.backNext), theme, s.W, s.H, s.Y0, s.K * s.quality); s.paintedNext = theme; } }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop); if (s.hidden || document.hidden) { s.last = 0; return; } if (s.manual) return;
    const gap = s.last ? now - s.last : 16.7; if (s.still > 1.5 && !s.jobs.length && !s.finger && gap < 46) return;   // only breathing and blinking: a picture now and then is enough
    s.last = now; for (let n = s.rate; n > 0 && st === s; n--) move(s, min(gap, 50) / 1000); if (st !== s) return; draw(s);
    if (s.jobs.length) { if (!s.finger) s.jobs.shift()(); } else if (s.still < 1.5 && gap < 200) { s.frames++; if (gap > 24) s.slow++; if (s.frames > 120) { if (s.slow > 60 && s.quality > 1) { s.quality = max(1, s.quality - .5); fit(s); } s.frames = s.slow = 0; } }   // a slow tablet gets fewer, bigger dots
  }

  /* ---------- talking: one line at a time. A new one waits for the one that's being said, and takes the place of one that's waiting ---------- */
  function word(k) { const s = st; if (!s) return; if (s.talk) { s.talk.then = k; return; } speakNow(s, k); }
  function speakNow(s, k) { const talk = s.talk = { until: s.t + 3.5, then: null, k }; s.speak = () => Promise.resolve(s.o.say && s.o.say(LINES[k])).catch(() => {}).then(() => { if (s.talk === talk) talk.until = min(talk.until, s.t + .08); }); }

  /* ================= floors, one after another ================= */
  const newLook = () => ({ x: 0, y: 0, vy: 0, q: 0, qv: 0, lean: 0, feel: 0, fv: 0, mood: '', moodT: 0, t: Math.random() * 9, blinkAt: 1 + Math.random() * 4, blink: 0, tx: undefined, hop: 0, acts: [], inside: null, hem: 0, falling: false });
  const placeLook = () => ({ lit: 0, litTo: 0, shake: 0, press: 0, pressTo: 0, hot: 0, gone: 0, bloom: 0, sip: 0, fly: null, rig: { a: 0, v: 0, to: 0, ok: false, turn: 0 } });
  function nextFloor(s, at, slimes) {
    const F = layOut(makeFloor(s.plans[at], s.level, sum(slimes.map(q => q.n)), slimes.map(q => q.n), s.rnd), s.W, at % 2 === 1); F.at = at; if (F.gate) F.gate.look = { o: 0, shake: 0, lit: 0, bump: 0 };
    for (const p of F.places) { p.look = placeLook(); if (p.mate && p.mate.look) p.look.rig = p.mate.look.rig; if (p.kind === 'scales') p.look.rig.to = p.look.rig.a = -.3; if (p.kind === 'seesaw') p.look.rig.to = p.look.rig.a = .2; }
    F.slimes = slimes.map(q => ({ id: q.id, n: q.n, zone: 0, at: null, baby: false, look: q.look === undefined ? newLook() : { ...q.look, acts: [], inside: null, tx: undefined }, from: q })); if (F.baby) { const b = newSlime(F.baby); b.baby = true; b.look = newLook(); b.look.x = F.flip ? F.free[0].a + 40 : F.free[0].b - 40; F.slimes.push(b); }
    const g = F.free[0]; F.slimes.filter(q => !q.baby).sort((a, b) => a.look.x - b.look.x).forEach((q, i, all) => { q.look.tx = lerp(g.a, g.b, (i + .7) / (all.length + (F.baby ? 1.2 : .4))); if (F.baby && F.flip) q.look.tx = lerp(g.b, g.a, (all.length - i - .3) / (all.length + 1.2)); });
    settle(s, F); F.spouts = F.slimes.filter(q => !q.baby).map(q => ({ x: q.look.tx, w: wideOf(q.n, F.k) * .8 })); const b = F.slimes.find(q => q.baby); if (b) { b.look.x = b.look.tx; b.look.y = floorY(s, F, b.look.x); } return F;
  }
  function setMode(s, mode) { s.mode = mode; s.mt = 0; s.idle = 0; s.hint = null; }
  function beginFloor(s, first) { const F = s.F; setMode(s, 'land'); for (const q of F.slimes) if (!q.baby) { const L = q.look; L.x = L.tx; L.y = first ? -60 : L.y; L.falling = true; L.vy = first ? 0 : 500; } s.total = F.total; }
  /* Everybody stands where they can: kept to the floor there is, without standing on each other (or only a little, in a crowd) */
  function settle(s, F) {
    const all = spans(F), groups = all.map(() => []), held = s.finger && s.finger.drag ? s.finger.q : null;
    for (const q of F.slimes) { if (q.at || q === held) continue; const L = q.look, x = L.tx ?? L.x; let best = -1, far = 1e9; all.forEach((p, i) => { if (p.zone !== q.zone) return; const d = max(p.a - x, x - p.b, 0) + (sum(groups[i].map(o => wideOf(o.n, F.k))) + wideOf(q.n, F.k) > p.b - p.a + 20 ? 400 : 0); if (d < far) { far = d; best = i; } }); groups[best].push(q); L.tx = x; }
    groups.forEach((list, i) => { if (!list.length) return; const { a, b } = all[i], wide = list.map(q => wideOf(q.n, F.k)), need = sum(wide) * .97; list.sort((p, q) => p.look.tx - q.look.tx || p.id - q.id); list.forEach((q, j) => wide[j] = wideOf(q.n, F.k));
      if (need >= b - a) { let x = a; list.forEach((q, j) => { const w = wide[j] * .97 * (b - a) / need; q.look.tx = lim(x + w / 2, a + 24, b - 24); x += w; }); return; }
      let edge = a; list.forEach((q, j) => { q.look.tx = max(q.look.tx, edge + wide[j] / 2); edge = q.look.tx + wide[j] * .47; }); edge = b; for (let j = list.length - 1; j >= 0; j--) { const L = list[j].look; L.tx = min(L.tx, edge - wide[j] / 2); edge = L.tx - wide[j] * .47; } });
  }

  /* ---------- little shows: each slime has a list of things to do, one after another ---------- */
  const act = (q, d, f, end) => { q.look.acts.push({ d, f, end, t: 0, x: null, y: 0 }); };
  const jump = (q, x, y, high, d, end) => act(q, d, (u, L, a) => { const X = typeof x === 'function' ? x() : x, Y = typeof y === 'function' ? y() : y; L.x = lerp(a.x, X, u); L.y = lerp(a.y, Y, u) - 4 * high * u * (1 - u); L.qWant = -.14 * sin(u * PI); }, end);
  const then = (q, end) => act(q, 0, () => {}, end), feelNow = (q, mood, secs = 1) => { q.look.mood = mood; q.look.moodT = secs; }, squash = (q, v) => { q.look.qv += v; };
  function splashBits(s, x, y, n, colour, up = 260) { for (let i = 0; i < n; i++) { const b = s.bits[s.nextBit = (s.nextBit + 1) % BITS], a = -PI / 2 + (Math.random() - .5) * 2.4, v = up * (.4 + Math.random() * .8); Object.assign(b, { on: true, x, y, vx: cos(a) * v, vy: sin(a) * v, r: 3 + Math.random() * 5, t: 0, life: .5 + Math.random() * .4, colour, fall: 900 }); } }
  const ground = (s, q) => floorY(s, s.F, q.look.x);
  function lightUp(p, n) { p.look.litTo = min(n, p.need); if (p.look.lit > p.look.litTo) p.look.lit = 0; }

  // back to the floor it came from, next to the place it tried
  function goHome(s, q, high = 130) { const F = s.F, L = q.look, g = spans(F).filter(p => p.zone === q.zone).sort((a, b) => abs(lim(L.x, a.a, a.b) - L.x) - abs(lim(L.x, b.a, b.b) - L.x))[0], w = wideOf(q.n, F.k) / 2; L.tx = lim(L.x, g.a + w, max(g.a + w, g.b - w)); settle(s, F); jump(q, () => L.tx, () => floorY(s, F, L.tx), high, .5, () => { squash(q, 5); sound('drop', .5); L.inside = null; }); }

  function tryIt(s, q, p) {
    const F = s.F, L = q.look, n = q.n, got = tryPlace(F, q, p), y = floorY(s, F, p.x), wrong = got === 'big' || got === 'small', kind = p.kind, P = p.look; L.tx = undefined; L.falling = false; s.did.put = true; s.idle = 0; if (wrong) s.tries++; else if (got === 'in') L.acts.length = 0;
    if (kind === 'drain' || kind === 'lock') {
      jump(q, p.x, y - 6, 60, .26, () => { L.inside = p; lightUp(p, n); });
      if (!wrong) { const seat = seatOf(s, F, p, n); act(q, .24, (u, l, a) => { l.y = lerp(a.y, seat.y, ease(u)); l.squeeze = lerp(1, seat.sx, ease(u)); }, () => { squash(q, 4); feelNow(q, 'proud', 1e9); splashBits(s, p.x, y, 7, '#b6ffe2', 200); sound('plop'); if (got !== 'open') word('n' + n); else then(q, () => unlock(s)); }); }
      else if (got === 'big') { act(q, .75, (u, l) => { l.x = p.x + sin(s.t * 46) * 3 * u; l.y = y + 13 + sin(s.t * 31) * 2; l.qWant = .1 + u * .12; P.shake = .5 * u; }, () => { P.shake = 0; L.inside = null; sound('cork'); splashBits(s, p.x, y, 9, '#fff3c0'); word('tooBig'); P.litTo = 0; goHome(s, q, 210); }); then(q, () => {}); feelNow(q, 'squeeze', 1); sound('stuck', .5); }
      else { act(q, .22, (u, l, a) => { l.y = lerp(a.y, y + depthOf(p) - 6, u * u); }); act(q, .62, (u, l) => { l.x = p.x + sin(s.t * 38) * (p.mouth - wideOf(n, F.k) * .9) * .5; l.y = y + depthOf(p) - 6 - abs(sin(s.t * 27)) * 12; P.shake = .5; }, () => { P.shake = 0; word('tooSmall'); P.litTo = 0; }); act(q, .3, (u, l, a) => { l.x = lerp(a.x, p.x, u); l.y = lerp(a.y, y - 8, ease(u)); l.qWant = -.16 * sin(u * PI); }, () => { L.inside = null; goHome(s, q, 90); }); feelNow(q, 'ooh', 1.4); s.after(.5, () => sound('rattle')); }
    } else if (kind === 'scales') {
      jump(q, () => seatOf(s, F, p, n).x, () => seatOf(s, F, p, n).y, 90, .32, () => { sound('thud', .5); L.riding = p; squash(q, 4); P.rig.to = wrong ? got === 'big' ? .3 : -.13 : 0; if (!wrong) { P.rig.ok = true; feelNow(q, 'proud', 1e9); word('n' + n); sound('note4'); splashBits(s, p.hub, y - 92, 9, '#8dffb8'); } });
      if (wrong) { act(q, .7, (u, l) => { const e = seatOf(s, F, p, n); l.x = e.x; l.y = e.y; }, () => { L.riding = null; P.rig.to = -.3; if (got === 'small') P.rig.v = -5; word(got === 'big' ? 'tooHeavy' : 'tooLight'); sound('boing', .6); goHome(s, q, got === 'big' ? 70 : 230); }); feelNow(q, got === 'big' ? 'ooh' : 'worried', 1.2); }
    } else if (kind === 'mushroom') {
      jump(q, p.x, () => y - 96, 50, .28, () => { P.pressTo = got === 'big' ? 1 : .6; lightUp(p, n); sound('boing'); }); act(q, .16, (u, l) => { l.y = y - 96 + 42 * u * (got === 'big' ? 1.4 : 1); l.qWant = .25 * u; }, () => { P.pressTo = 0; if (got !== 'big') word('boing'); });
      if (got === 'in') jump(q, p.x, () => seatOf(s, F, p, n).y, 46, .5, () => { L.riding = p; squash(q, 5); feelNow(q, 'proud', 1e9); word('n' + n); splashBits(s, p.x, y - 268, 7, '#ffe6a0'); });
      else if (got === 'small') { act(q, .3, (u, l, a) => { l.y = lerp(a.y, 46 + tallOf(n, F.k), 1 - (1 - u) ** 2); l.qWant = -.22; }, () => { sound('thud'); squash(q, 9); feelNow(q, 'squeeze', .8); splashBits(s, p.x, 60, 8, '#ffffff'); word('tooLight'); P.litTo = 0; s.quake = .25; }); act(q, .16, () => {}); then(q, () => goHome(s, q, 20)); }
      else { jump(q, p.x, () => y - 92, 20, .24, () => { P.pressTo = 1; word('tooHeavy'); P.litTo = 0; squash(q, 7); sound('stuck', .4); }); act(q, .24, (u, l) => { l.y = y - 60; }, () => { P.pressTo = 0; goHome(s, q, 50); }); feelNow(q, 'squeeze', 1); }
    } else if (kind === 'wheel') {
      const side = p.x < p.mate.x ? -1 : 1, rig = P.rig, mate = p.mate.slime;
      jump(q, p.x, () => seatOf(s, F, p, n).y, 100, .32, () => { sound('thud', .5); L.riding = p; squash(q, 4); rig.to = got === 'in' ? mate ? 0 : side * .13 : (got === 'big' ? side : -side) * .22; if (got === 'in' && mate && mate.at) { rig.ok = true; word('same'); sound('note7'); splashBits(s, (p.x + p.mate.x) / 2, y - 138, 14, '#9fe9ff'); feelNow(q, 'proud', 1e9); } else if (got === 'in') { feelNow(q, 'happy', 2); word('n' + n); } });
      if (wrong) { act(q, .75, (u, l) => { const e = seatOf(s, F, p, n); l.x = e.x; l.y = e.y; }, () => { L.riding = null; rig.to = mate && mate.at ? -side * .13 : 0; word('notSame'); sound('boing', .6); goHome(s, q, got === 'big' ? 80 : 210); }); feelNow(q, 'ooh', 1.3); }
    } else if (kind === 'plate') {
      jump(q, p.x, y - 15, 120, .34, () => { lightUp(p, n); sound('thud'); squash(q, 7); s.quake = .3; P.pressTo = wrong ? n / p.need * .55 : 1; if (wrong) F.gate.look.bump = 1; });
      if (wrong) act(q, .75, (u, l) => { l.y = y - 15 + P.press * 11; }, () => { P.pressTo = 0; P.litTo = 0; word('tooLight'); sound('boing', .6); goHome(s, q, 90); }); else { act(q, .55, (u, l) => { l.y = y - 15 + P.press * 11; }); then(q, () => openUp(s)); } feelNow(q, wrong ? 'squeeze' : 'happy', 1.3);
    } else if (kind === 'seesaw') {
      const seat = () => y - 40 - P.rig.a * abs(F.gate.x - p.x) * .5;
      jump(q, p.x, seat, 150, .36, () => { sound('thud'); squash(q, 7); P.rig.to = wrong ? n === p.need ? 0 : .1 : -.2; if (!wrong) { const gx = F.gate.x; P.fly = { x: gx, y: y - 60, vx: F.dir * 120, vy: -1250, a: 0 }; sound('cork'); s.quake = .3; } else sound('creak'); });
      if (wrong) act(q, .7, (u, l) => { l.y = seat(); }, () => { P.rig.to = .2; P.rig.v = 2; word('tooLight'); sound('boing', .6); goHome(s, q, 110); }); else { act(q, .6, (u, l) => { l.y = seat(); }); then(q, () => openUp(s)); } feelNow(q, wrong ? 'worried' : 'happy', 1.3);
    } else if (kind === 'flower') {
      jump(q, p.x - F.dir * (34 + wideOf(n, F.k) * .3), y, 60, .3, () => { squash(q, 4); P.sip = wrong ? .4 : 1.1; if (!wrong) { lightUp({ look: P, need: 2 }, 2); q.shown = n; sound('slurp'); word('slurp'); } else sound('stuck', .3); });
      if (wrong) { act(q, .5, () => {}, () => { word('tooSmall'); goHome(s, q, 50); }); feelNow(q, 'worried', 1.2); }
      else { feelNow(q, 'giggle', 1.2); for (let i = 1; i <= 2; i++) act(q, .5, (u, l) => { l.qWant = -.12 * sin(u * PI); }, () => { q.shown = i < 2 ? n - i : undefined; squash(q, 7); sound('pop'); s.sips.push({ x: L.x, y: L.y - 40, t: 0, x1: p.x, y1: y - 74 }); }); then(q, () => { word('n' + q.n); openUp(s); }); }
    }
  }
  function openUp(s) { const F = s.F, g = F.gate; g.look.opening = true; for (const p of g.places) { p.look.going = true; if (p.kind === 'flower') p.look.blooming = true; } sound(g.kind === 'flower' ? 'win' : 'door'); word('open'); for (const q of F.slimes) if (!q.at && !q.look.acts.length) { q.look.tx ??= q.look.x; feelNow(q, 'happy', 1.4); squash(q, -5); } settle(s, F); splashBits(s, g.x, s.Y0 - 110, 14, '#ffe6a0', 340); }
  // the last lock: all of them pop out again and the door opens
  function unlock(s) { const F = s.F; for (const p of F.gate.places) { const q = F.slimes.find(o => o.look.inside === p); if (!q) continue; q.look.squeeze = 1; q.look.mood = ''; q.look.tx = p.x; squash(q, -5); act(q, .25, () => {}); then(q, () => { goHome(s, q, 120); feelNow(q, 'happy', 1.5); }); } openUp(s); }

  function splitNow(s, q, n) {
    const F = s.F; if (q.at) leavePlace(s, q); const a = splitSlime(F, q, n); if (!a) return; s.did.split = true; s.idle = 0; s.hint = null; const L = q.look, x = L.x, w = (wideOf(q.n, F.k) + wideOf(n, F.k)) / 2, y = ground(s, q); a.look = newLook(); Object.assign(a.look, { x, y, hidden: true }); L.tx = undefined; q.shown = q.n + n;
    act(q, .34, (u, l, e) => { l.y = y; l.qWant = .5 * ease(u); l.x = e.x + sin(u * 40) * 2; }, () => { q.shown = undefined; a.look.hidden = false; const left = F.flip ? 1 : -1; L.x = x + left * w * .32; a.look.x = x - left * w * .32; L.tx = x + left * w * .62; a.look.tx = x - left * w * .62; settle(s, F); for (const [o, k] of [[q, left], [a, -left]]) { jump(o, () => o.look.tx, () => ground(s, o), 62, .36, () => { squash(o, 5); sound('drop', .4); }); feelNow(o, 'happy', 1.2); } sound('pop'); splashBits(s, x, y - 40, 12, '#b6ffe2'); });
    a.look.acts.push({ d: .34, f: () => {}, t: 0, x: null }); feelNow(q, 'squeeze', .34); sound('stretch', .55);
  }
  function joinNow(s, q, to) {
    const F = s.F, a = q.n, b = to.n; s.did.join = true; s.idle = 0; if (q.baby || to.baby) s.did.baby = true; joinSlimes(F, q, to); const L = to.look; L.x = (L.x * b + q.look.x * a) / (a + b); L.tx = L.x; L.qv = 0; L.q = .3; squash(to, -6); feelNow(to, 'giggle', 1.1); settle(s, F); splashBits(s, L.x, L.y - 40, 10, '#d9ffe9'); sound('join'); s.sparkle = { q: to, t: 0 }; word(`join${max(a, b)}and${min(a, b)}`);
  }
  function leavePlace(s, q) { const p = q.at, L = q.look; takeOut(q); if (!p) return; L.inside = null; L.riding = null; L.squeeze = 1; L.mood = ''; p.look.litTo = 0; const rig = p.look.rig; rig.ok = false; if (p.kind === 'scales') rig.to = -.3; if (p.kind === 'wheel') rig.to = p.mate.slime ? (p.mate.x < p.x ? -1 : 1) * .13 : 0; L.y = min(L.y, floorY(s, s.F, p.x)); }

  /* ================= fingers ================= */
  const toX = (s, x) => (x - s.left) / s.K, toY = (s, y) => (y - s.topPx) / s.K;
  const busy = q => q.look.acts.length > 0 || q.look.hidden || q.look.falling || (q.look.inside && !q.at);
  function nearest(s, x, y) { let best = null, far = GRAB / s.K; for (const q of s.F.slimes) { if (busy(q)) continue; const L = q.look, w = wideOf(q.n, s.F.k) * .5, h = tallOf(q.n, s.F.k), d = hypot(max(0, abs(x - L.x) - w), max(0, L.y - h - y, y - L.y)) + abs(x - L.x) * .02; if (d < far) { far = d; best = q; } } return best; }
  function onDown(e) {
    const s = st; if (!s || s.paused) return; if (e.preventDefault) e.preventDefault(); if (e.target && e.target.setPointerCapture && e.pointerId !== undefined) { try { e.target.setPointerCapture(e.pointerId); } catch (_) {} }
    const x = toX(s, e.clientX), y = toY(s, e.clientY); s.still = 0; if (s.mode === 'end') { poke(s, x, y); return; } if (s.finger || s.mode !== 'play') return; s.idle = 0; s.hint = null;
    if (s.menu) { const c = s.menu.t > .12 && cardAt(s.menu, x, y); if (c) { s.finger = { id: e.pointerId, card: c }; return; } if (inMenu(s.menu, x, y)) return; s.menu = null; }
    const q = nearest(s, x, y); if (!q) return; s.finger = { id: e.pointerId, q, x0: x, y0: y, x, y, dx: q.look.x - x, dy: q.look.y - y, t: 0, drag: false }; squash(q, 2.2); feelNow(q, q.at ? 'proud' : 'ooh', q.at ? 1e9 : .5); sound('pick', .35);
  }
  function onMove(e) {
    const s = st, f = s && s.finger; if (!f || f.id !== e.pointerId || s.paused) return; f.x = toX(s, e.clientX); f.y = toY(s, e.clientY); if (f.card) return;
    if (!f.drag && !f.ring && hypot(f.x - f.x0, f.y - f.y0) > TAP_MOVE) { f.drag = true; s.bonked = false; const q = f.q; if (q.at) { leavePlace(s, q); sound('pop', .5); } q.look.tx = undefined; settle(s, s.F); }
    if (f.drag) follow(s, f);
  }
  function onUp(e) {
    const s = st, f = s && s.finger; if (!f || f.id !== e.pointerId) return; if (e.type === 'pointercancel') { letGo(s); return; } s.idle = 0;
    if (f.card) { s.finger = null; if (s.menu && cardAt(s.menu, toX(s, e.clientX), toY(s, e.clientY)) === f.card) { const m = s.menu; s.menu = null; splitNow(s, m.q, f.card.n); } return; }
    const q = f.q; if (!f.drag) { s.finger = null; tapped(s, q); return; }
    follow(s, f); const over = whatsUnder(s, q); s.finger = null; s.over = null; const L = q.look;
    if (over && over.slime) joinNow(s, q, over.slime); else if (over) tryIt(s, q, over.place); else { L.tx = L.x; settle(s, s.F); L.falling = true; L.vy = 0; }
  }
  // a finger that's gone without letting go (another app, a pause): the slime comes down where it is
  function letGo(s) { const f = s.finger; s.finger = null; s.over = null; if (f && f.drag) { f.q.look.tx = f.q.look.x; f.q.look.falling = true; f.q.look.vy = 0; settle(s, s.F); } }
  function tapped(s, q) {
    const now = s.t; if (s.lastTap && s.lastTap.q === q && now - s.lastTap.t < .36) { s.lastTap = null; openMenu(s, q); return; } s.lastTap = { q, t: now }; squash(q, 7); feelNow(q, 'giggle', .8); if (q.at) s.after(.8, () => q.at && feelNow(q, 'proud', 1e9)); sound('giggle'); if (!s.toldHold && q.n > 1 && !q.baby) { s.toldHold = true; s.hint = { move: { split: q, n: 0 }, t: -.4, once: true }; word('giggle'); }
  }
  // how far along a slime can go: up to a gate it can't pass
  function reach(F, q) { const w = wideOf(q.n, F.k) / 2; let a = EDGE + w * .8, b = F.w - EDGE - w * .8; const g = F.gate; if (g && !canPass(F, q.n)) { const edge = g.w / 2 + w * .94; if ((q.zone === 0) === (F.dir > 0)) b = min(b, g.x - edge); else a = max(a, g.x + edge); } return [min(a, b), b]; }
  function follow(s, f) {
    const F = s.F, q = f.q, L = q.look, [a, b] = reach(F, q), want = f.x + f.dx, x = lim(want, a, b), was = L.x; L.x = x; q.zone = zoneAt(F, x);
    const g = F.gate, inTunnel = g && g.kind === 'tunnel' && abs(x - g.x) < g.w / 2 + wideOf(q.n, F.k) * .4, inDoor = g && g.kind !== 'tunnel' && abs(x - g.x) < g.w / 2 + wideOf(q.n, F.k) * .4, y = floorY(s, F, x), lift = lim(y - (f.y + f.dy), 0, inTunnel ? 0 : inDoor ? max(0, DOORWAY - 20 - tallOf(q.n, F.k)) : 210); L.lift = lift; L.y = y - lift; L.fv += lim((x - was) * .5, -9, 9); L.walk = (L.walk || 0) + abs(x - was);
    if (g && abs(want - x) > 46 && !s.bonked && (want - x) * (q.zone ? -F.dir : F.dir) > 0) { s.bonked = true; squash(q, 8); sound('thud', .6); if (g.kind === 'tunnel') { s.tries++; g.look.shake = 1; g.look.lit = g.need; feelNow(q, 'squeeze', .7); word('tooBig'); } else g.look.bump = 1; }
    if (abs(want - x) < 10 && s.bonked) s.bonked = false;
  }
  // what the slime in the hand would go to if it was let go here
  function whatsUnder(s, q) {
    const F = s.F, x = q.look.x, w = wideOf(q.n, F.k); let best = null, far = 1;
    for (const p of F.places) { if (p.off || p.slime || p.zone !== q.zone) continue; const d = abs(x - p.x) / max(p.w * .5 + 16, 62); if (d < far) { far = d; best = { place: p }; } }
    for (const o of F.slimes) { if (o === q || o.at || o.look.hidden || o.zone !== q.zone || o.look.acts.length) continue; const d = abs(x - o.look.x) / ((w + wideOf(o.n, F.k)) * .41); if (d < far) { far = d; best = { slime: o }; } }
    return best;
  }

  /* ---------- the bubble with every way to split it ---------- */
  function openMenu(s, q) {
    const F = s.F; if (q.baby || q.n < 2) { squash(q, 6); feelNow(q, 'giggle', .9); sound('giggle'); return; }
    const pairs = floor(q.n / 2), k = s.level === 1 ? .95 : .7, cols = pairs === 4 ? 2 : min(3, pairs), rows = ceil(pairs / cols), gap = 12, cw = max(150, wideOf(q.n - 1, k) + wideOf(1, k) + 34, wideOf(ceil(q.n / 2), k) * 2 + 34), ch = tallOf(max(2, q.n - 1), k) + 44, w = cols * cw + (cols + 1) * gap, h = rows * ch + (rows + 1) * gap, L = q.look, x = lim(L.x - w / 2, 10, s.W - w - 10), top = L.y - tallOf(q.n, F.k) - 30, y = max(8, top - h - 14), cards = [];
    for (let i = 0; i < pairs; i++) { const row = floor(i / cols), many = min(cols, pairs - row * cols), inset = (w - many * cw - (many + 1) * gap) / 2; cards.push({ n: i + 1, big: q.n - i - 1, x: x + inset + gap + (i % cols) * (cw + gap), y: y + gap + row * (ch + gap), w: cw, h: ch }); }
    s.menu = { q, cards, x, y, w, h, k, t: 0, tip: [L.x, max(top, y + h + 12)] }; s.hint = null; s.idle = 0; sound('boing', .4); feelNow(q, 'happy', 1e9);
  }
  const cardAt = (m, x, y) => m.cards.find(c => x > c.x - 6 && x < c.x + c.w + 6 && y > c.y - 6 && y < c.y + c.h + 6), inMenu = (m, x, y) => x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h;

  /* ================= every frame ================= */
  function move(s, dt) {
    s.t += dt; s.mt += dt; const F = s.F; if (s.speak) { const f = s.speak; s.speak = null; f(); } if (s.talk && s.t > s.talk.until) { const k = s.talk.then; s.talk = null; if (k) speakNow(s, k); }
    for (let i = s.later.length - 1; i >= 0; i--) if (s.t >= s.later[i].t) s.later.splice(i, 1)[0].f();
    const f = s.finger; if (f && f.q && !f.drag) { f.t += dt; if (f.t > HOLD) { s.finger = null; openMenu(s, f.q); } } if (s.menu) s.menu.t += dt;
    s.quake = max(0, (s.quake || 0) - dt); for (const b of s.bits) if (b.on) { b.t += dt; b.vy += b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > b.life) b.on = false; } for (let i = s.sips.length - 1; i >= 0; i--) { s.sips[i].t += dt * 1.8; if (s.sips[i].t > 1) { s.sips.splice(i, 1); sound('note' + (4 + i)); } } if (s.sparkle && (s.sparkle.t += dt) > .8) s.sparkle = null;
    if (s.mode === 'end') { moveEnd(s, dt); return; }
    const before = s.mode; for (const q of F.slimes.slice()) moveSlime(s, F, q, dt); movePlaces(s, F, dt);
    if (s.mode === 'land' && F.slimes.every(q => !q.look.falling)) { setMode(s, 'play'); const b = F.slimes.find(q => q.baby); if (b) { word('baby'); squash(b, 6); } if (!F.paintedAhead) { F.paintedAhead = true; if (s.at) s.jobs.push(() => paintAhead(s)); } }
    if (s.mode === 'play') {
      s.over = f && f.drag ? whatsUnder(s, f.q) : null;
      if (!s.finger && allReady(F) && F.slimes.every(q => !busy(q))) { setMode(s, 'ready'); s.menu = null; word('down'); sound('win'); for (const q of F.slimes) feelNow(q, 'happy', 1e9); }
      else if (!s.finger) { s.idle += dt; if (!s.hint) thinkOfHint(s); else if ((s.hint.t += dt) > (s.hint.once ? 2.6 : 7)) { s.hint = null; s.idle = s.did.again ? 0 : HELP - 6; } }
    }
    if (s.mode === 'ready') { if (!s.next && s.mt > .15) { if (s.at + 1 < s.plans.length) { s.next = nextFloor(s, s.at + 1, F.slimes); paintBack(s, s.backNext, s.next); } else s.next = 'pool'; if (s.next === 'pool') paintPool(sizeBack(s, s.backNext), s.W, s.H, s.K * s.quality); } for (const q of F.slimes) if (!q.look.cheer && s.mt > .2 + (q.id % 3) * .08) { q.look.cheer = true; squash(q, -6); } if (s.mt > .95) beginDrop(s); }
    if (s.mode === 'drop') moveDrop(s);
    if (s.mode !== before) s.still = 0; const calm = s.mode === 'play' && !s.finger && !s.menu && !s.hint && !s.quake && F.slimes.every(q => !busy(q) && abs(q.look.qv) < .05 && !(abs(q.look.tx - q.look.x) > 1)) && !s.bits.some(b => b.on) && !F.places.some(p => p.look.moving); s.still = calm ? s.still + dt : 0;
  }
  function moveSlime(s, F, q, dt) {
    const L = q.look, held = s.finger && s.finger.drag && s.finger.q === q; L.t += dt; L.qWant = 0; if (L.moodT > 0 && (L.moodT -= dt) <= 0) L.mood = ''; L.blinkAt -= dt; L.blink = L.blinkAt < .12 ? 1 : 0; if (L.blinkAt < 0) L.blinkAt = 1.6 + Math.random() * 3.6; let hem = 0; const wasX = L.x;
    if (held) { const go = L.walk || 0; hem = min(1, abs(L.fv) * .3); if (!L.lift) L.y = floorY(s, F, L.x) - abs(sin(go / 34)) * 9; L.qWant = L.lift > 20 ? -.1 : .05 * sin(go / 17); if (!L.moodT) L.mood = ''; }
    else if (q.drop) { /* moveDrop has it */ }
    else if (L.acts.length) { const a = L.acts[0]; if (a.x === null) { a.x = L.x; a.y = L.y; } a.t += dt; const u = a.d ? min(1, a.t / a.d) : 1; a.f(u, L, a); if (u >= 1) { L.acts.shift(); if (a.end) a.end(); } }
    else if (q.at) { const e = seatOf(s, F, q.at, q.n); L.x = e.x; L.y = e.y - (q.at.kind === 'drain' || q.at.kind === 'lock' ? abs(sin(L.t * 1.9)) * 2 : 0); L.squeeze = e.sx; if (!L.mood) L.mood = 'proud'; }
    else if (L.inside) { /* in a lock that's about to open: it waits for the others */ }
    else if (L.falling) { const y = floorY(s, F, L.x); L.vy += 2500 * dt; L.y += L.vy * dt; L.qWant = -min(.22, L.vy / 6000); if (L.y >= y) { L.y = y; L.falling = false; squash(q, min(11, 3 + L.vy / 130)); if (L.vy > 250) sound('drop', .6); if (L.vy > 700) splashBits(s, L.x, y, 6, '#b6ffe2', 170); L.vy = 0; } }
    else { const d = (L.tx ?? L.x) - L.x, y = floorY(s, F, L.x); if (abs(d) > 1.5) { const v = min(abs(d) * 7 + 60, 430) * dt; L.x += lim(d, -v, v); L.hop += dt * 9; L.y = lerp(L.y, y - abs(sin(L.hop)) * min(18, abs(d)), .6); hem = 1; } else { L.hop = 0; L.y += (y - L.y) * min(1, dt * 20); } q.zone = zoneAt(F, L.tx ?? L.x); if (q.baby && !L.mood) { L.mood = 'cry'; L.moodT = 0; } }
    const speed = (L.x - wasX) / max(dt, .001); L.hem += (hem - L.hem) * min(1, dt * 10); L.qv += ((L.qWant - L.q) * 300 - L.qv * 15) * dt; L.q = lim(L.q + L.qv * dt, -.34, .5); if (!held) L.fv += lim(speed * .002, -1, 1); L.fv += (-L.feel * 190 - L.fv * 11) * dt; L.feel = lim(L.feel + L.fv * dt * 5, -1.5, 1.5); L.lean = L.feel * .13;
  }
  function spring(rig, dt) { rig.v += ((rig.to - rig.a) * 120 - rig.v * 9) * dt; rig.a += rig.v * dt; }
  function movePlaces(s, F, dt) {
    for (const p of F.places) {
      const L = p.look, was = floor(L.lit); if (!p.mate || p.x < p.mate.x) { spring(L.rig, dt); if (L.rig.ok) L.rig.turn += dt * 1.3; } L.press += (L.pressTo - L.press) * min(1, dt * 16); L.sip = max(0, L.sip - dt); if (L.going && p.kind !== 'seesaw') L.gone = min(1, L.gone + dt * 1.6); if (L.blooming) L.bloom = min(1, L.bloom + dt * 1.1);
      if (L.lit < L.litTo) { L.lit = min(L.litTo, L.lit + dt * 17); if (floor(L.lit) > was) sound('note' + min(12, floor(L.lit) - 1), .42); } else if (L.lit > L.litTo) L.lit = max(L.litTo, L.lit - dt * 26);
      const hot = s.over && s.over.place === p ? 1 : 0; L.hot += (hot - L.hot) * min(1, dt * 14); if (L.hot < .01) L.hot = 0; if (L.fly) { const b = L.fly; b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 7; if (b.y < 60 && !b.hit) { b.hit = true; b.gone = true; sound('thud'); s.quake = .35; splashBits(s, b.x, 70, 22, '#c9cfdd', 330); } }
      L.moving = abs(L.rig.v) > .01 || L.lit !== L.litTo || L.hot > 0 || (L.rig.ok && p.kind === 'wheel') || (L.going && L.gone < 1);
    }
    const g = F.gate; if (g) { const L = g.look; if (L.opening) L.o = min(1, L.o + dt * (g.kind === 'seesaw' ? 3 : 1.3)); L.shake = max(0, L.shake - dt * 2.4); L.bump = max(0, L.bump - dt * 1.2); if (!L.shake && g.kind === 'tunnel') L.lit = 0; }
  }

  /* ---------- everybody down ---------- */
  const IN = .55, SLIDE = 1.75;
  function beginDrop(s) {
    const F = s.F, N = s.next, far = s.H + STRIP; setMode(s, 'drop'); sound('whoosh', .8); s.hatch = F.slimes.filter(q => q.at.kind !== 'drain').map(q => ({ x: q.at.x, w: max(70, wideOf(q.n, F.k) * .84), y: floorY(s, F, q.at.x) }));
    F.slimes.forEach((q, i) => { const L = q.look, p = q.at, to = N === 'pool' ? lerp(s.W * .3, s.W * .7, F.slimes.length > 1 ? i / (F.slimes.length - 1) : .5) : N.slimes.find(o => o.from === q).look.tx; q.drop = { x: L.x, y: L.y, x0: p.x, y0: floorY(s, F, p.x), x1: to, late: i * .07, w: max(p.kind === 'drain' ? p.mouth : 0, wideOf(q.n, F.k) * .84), direct: p.kind === 'drain' }; L.riding = null; L.inside = null; });
    s.tubes = F.slimes.map(q => ({ x0: q.drop.x0, y0: q.drop.y0, x1: q.drop.x1, y1: far + 30, w: q.drop.w }));
  }
  const bend = (a, b, u) => lerp(a, b, ease(u));
  function moveDrop(s) {
    const F = s.F, far = s.H + STRIP, t = s.mt; s.cam = far * ease((t - IN + .1) / (SLIDE + .1));
    for (const q of F.slimes) { const d = q.drop, L = q.look, u = (t - IN - d.late) / SLIDE; if (u < 0) { if (!d.direct) { const v = lim(t / (IN + d.late), 0, 1); L.x = lerp(d.x, d.x0, v); L.y = lerp(d.y, d.y0 + 10, v) - 4 * 60 * v * (1 - v); L.squeeze = lerp(1, .84, v); } else L.qWant = .1; continue; } const v = lim(u, 0, 1), e = v * v * (3 - 2 * v) * .7 + v * .3, y0 = d.direct ? d.y : d.y0 + 10; L.y = lerp(y0, far + 70, e); const along = lim((L.y - tallOf(q.n, F.k) * .5 - s.H + 60) / (STRIP + 60), 0, 1); L.x = bend(d.x0, d.x1, along); L.squeeze = .82; L.q = -.16 + .05 * sin(s.t * 22 + q.id); L.feel = -.2; if (!d.sung && v > .25) { d.sung = true; sound('note' + (q.id % 6 + 3), .35); } }
    if (t < IN + SLIDE + .07 * F.slimes.length) return;
    if (s.next === 'pool') { beginEnd(s); return; }
    const N = s.next; for (const q of N.slimes) { if (!q.from) continue; const L = q.from.look; Object.assign(q.look, { x: q.look.tx, y: L.y - far, q: L.q, qv: 0, mood: 'happy', moodT: 1, squeeze: 1, riding: null, cheer: false, acts: [] }); q.from = null; } s.cam = 0; s.at++; s.F = N; s.next = null; s.tubes = s.hatch = null; [s.back, s.backNext] = [s.backNext, s.back]; s.paintedNext = ''; beginFloor(s, false);
  }

  /* ---------- home: the pool, and the family ---------- */
  function beginEnd(s) {
    const F = s.F, far = s.H + STRIP, Y = s.H * .56; s.cam = 0; [s.back, s.backNext] = [s.backNext, s.back]; s.next = null; s.tubes = s.hatch = null; setMode(s, 'end'); const W = s.W;
    const us = F.slimes.map(q => ({ n: q.n, k: F.k * 1.05, coat: 'mint', x: q.drop.x1, y: q.look.y - far, vy: 420, home: q.drop.x1, line: Y + 96 + (q.id % 2) * 26, wet: false }));
    const family = [['lilac', 7, 1.12, .13, 84], ['sky', 8, 1.1, .87, 92], ['sun', 2, .9, .27, 178], ['baby', 1, .95, .74, 170], ['sun', 1, .9, .62, 206], ['lilac', 2, .9, .4, 214]].map(([coat, n, k, x, d], i) => ({ n, k, coat, x: W * x, y: Y + d, vy: 0, home: W * x, line: Y + d, wet: true, next: 1.3 + i * .5, plain: true }));
    s.pool = family.concat(us).map((q, i) => ({ q: 0, qv: 0, t: i * 1.7, mood: 'happy', blinkAt: 1 + i * .6, next: 2.6 + i * .45, rings: [], ...q }));
  }
  function poke(s, x, y) { const q = s.pool.find(p => abs(p.x - x) < wideOf(p.n, p.k) * .6 && y < p.y + 20 && y > p.y - tallOf(p.n, p.k) - 20); if (q && q.wet) { q.next = s.mt; sound('giggle'); } }
  function moveEnd(s, dt) {
    for (const q of s.pool) {
      q.t += dt; q.blinkAt -= dt; if (q.blinkAt < 0) q.blinkAt = 2 + Math.random() * 3; for (const r of q.rings) r.t += dt; if (q.rings.length && q.rings[0].t > 1.2) q.rings.shift();
      if (!q.wet) { q.vy += 1700 * dt; q.y += q.vy * dt; q.q = -.1; if (q.y > q.line + 20 && q.vy > 0) { q.wet = true; q.qv = 8; q.vy = 0; q.rings.push({ t: 0 }, { t: -.18 }); splashBits(s, q.x, q.line, 16, '#d8fff6', 460); sound('splash', .8); if (!s.did.splash) { s.did.splash = true; word('splash'); } } }
      else { q.y += (q.line + sin(q.t * 2) * 6 - q.y) * min(1, dt * 6); if (s.mt > q.next && s.mt < 7) { q.next = s.mt + 1.7 + Math.random() * 1.6; q.wet = false; q.vy = -430 - Math.random() * 170; q.rings.push({ t: 0 }); sound('plop', .4); } }
      q.qv += (-q.q * 200 - q.qv * 9) * dt; q.q = lim(q.q + q.qv * dt, -.3, .35);
    }
    if (s.mt > 2.2 && !s.did.home) { s.did.home = true; word('home'); sound('win'); } if (s.mt > 7.8 && !s.talk) { const result = { tries: s.tries, floors: s.plans.length, total: s.F.total }, { onDone } = s.o; stop(); if (onDone) onDone(result); }
  }

  /* ---------- help: after a while with nobody doing anything, a hand does the next good thing. Sooner for what they've never done yet ---------- */
  function thinkOfHint(s) {
    if (s.menu) { if (s.idle > (s.did.split ? 7 : 1.6) && (s.o.hint !== false || !s.did.split)) { const m = goodMove(s.F); s.hint = { card: m && m.split === s.menu.q ? s.menu.cards.find(c => c.n === min(m.n, s.menu.q.n - m.n)) : s.menu.cards[0], t: 0 }; } return; }
    const moving = s.F.slimes.some(busy); if (moving) { s.idle = min(s.idle, .5); return; } const m = s.idle > SHOW_HOW && goodMove(s.F); if (!m) return; const kind = m.split ? 'split' : m.join ? 'join' : 'put', early = !s.did[kind] && !(s.level > 1 && kind === 'join' && s.at === 0);
    if (early ? true : s.o.hint !== false && s.idle > HELP) s.hint = { move: m, t: 0 };
  }
  function hintPath(s, m) { const F = s.F, mid = q => [q.look.x, q.look.y - tallOf(q.n, F.k) * .45]; if (m.split) return [mid(m.split)]; if (m.join) return [mid(m.join), mid(m.to)]; if (m.take) { const g = spans(F).find(p => p.zone === m.take.zone) || spans(F)[0]; return [mid(m.take), [(g.a + g.b) / 2, s.Y0 - 50]]; } if (m.cross) { const g = F.free.find(p => p.zone === 1); return [mid(m.cross), [(g.a + g.b) / 2, s.Y0 - 40]]; } const p = m.place; return [mid(m.put), [p.x, floorY(s, F, p.x) - 46]]; }

  /* ================= drawing it all ================= */
  function slimeAt(g, s, F, q) {
    const L = q.look; if (L.hidden) return; const held = s.finger && s.finger.q === q, over = s.over && s.over.slime === q, n = q.shown || q.n, y = L.y, e = L.q, want = s.finger && s.finger.drag && !held && !q.at && !L.acts.length ? s.finger.q : null; let eyeX = 0; if (want) eyeX = lim((want.look.x - L.x) / 130, -1.2, 1.2); else if (held && s.over) eyeX = lim(((s.over.slime ? s.over.slime.look.x : s.over.place.x) - L.x) / 60, -1, 1); else if (!L.mood) eyeX = sin(L.t * .7) * .8;
    drawSlime(g, n, F.k, L.x, y, { sx: (1 + e) * (L.squeeze || 1) * (over ? 1.05 : 1), sy: (1 - e * .8) * (L.squeeze && L.squeeze < 1 ? 1.05 : 1) * (1 + .018 * sin(L.t * 2.6)), lean: L.lean, feel: L.feel, t: L.t, mood: over ? 'happy' : L.mood || (held ? 'happy' : 'calm'), blink: L.blink, eyeX, eyeY: 0, hem: L.hem, coat: q.baby ? 'baby' : 'mint' });
  }
  const shadowAt = (g, s, F, q) => { const L = q.look; if (L.hidden || q.at || L.inside || L.riding || q.drop) return; const y = floorY(s, F, L.x), up = lim((y - L.y) / 260, 0, 1); oval(g, L.x, y + 6, wideOf(q.n, F.k) * (.54 - up * .2), 9 - up * 4, `rgba(8,12,28,${.34 - up * .2})`); };
  function drawFloor(g, s, F, theme, live) {
    const T = THEMES[theme]; if (F.gate) drawGate(g, s, F, T);
    const inside = new Map(); if (live) for (const q of F.slimes) { const p = q.look.inside || q.at || q.look.riding; if (p && !q.drop && !(q.look.acts.length && !q.look.inside && !q.look.riding)) inside.set(p, (inside.get(p) || []).concat(q)); }
    for (const p of F.places) placeBack(g, s, F, p, T); for (const p of F.places) { for (const q of inside.get(p) || []) slimeAt(g, s, F, q); placeFront(g, s, F, p, T); }
    if (live) { const rest = F.slimes.filter(q => ![...inside.values()].some(l => l.includes(q)) && !q.drop), held = s.finger && s.finger.drag ? s.finger.q : null; for (const q of rest) shadowAt(g, s, F, q); for (const q of rest) if (q !== held) slimeAt(g, s, F, q); for (const q of rest) if (q !== held && !q.look.acts.length && !q.look.falling) label(g, q.n, q.look.x, floorY(s, F, q.look.x) + 31, 17); if (held) { if (s.over && s.over.slime) { const L = s.over.slime.look; g.globalAlpha = .55 + .25 * sin(s.t * 9); glow(g, L.x, L.y - 40, wideOf(s.over.slime.n, F.k) * .95, '#fff3a0bb'); g.globalAlpha = 1; } slimeAt(g, s, F, held); } }
    else { const b = F.slimes.find(q => q.baby); if (b) slimeAt(g, s, F, b); }
    for (const p of F.places) if (p.look.fly && !p.look.fly.gone) dottedRock(g, p.need, F.k * .84, p.look.fly.x, p.look.fly.y, p.look.fly.a);
  }
  function draw(s) {
    const g = s.g, k = s.K * s.quality, far = s.H + STRIP; G0(g, s, 0); g.globalAlpha = 1;
    if (s.mode === 'end') { drawEnd(g, s, k); return; }
    const shake = s.quake ? sin(s.t * 70) * s.quake * 9 : 0, F = s.F, theme = themeAt(s, F.at), W = s.cv.width, H = s.cv.height, cam = s.mode === 'drop' ? s.cam : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); if (shake) { g.fillStyle = '#10182c'; g.fillRect(0, 0, W, H); } if (cam < s.H) g.drawImage(s.back, 0, round((shake - cam) * k)); if (cam > STRIP) g.drawImage(s.backNext, 0, round((far - cam) * k));
    if (cam > 0) { G0(g, s, cam); g.fillStyle = shade(g, 0, s.H, 0, far, THEMES[theme].ground[2], s.next === 'pool' ? '#111640' : THEMES[themeAt(s, s.at + 1)].roof); g.fillRect(0, s.H - 1, s.W, STRIP + 2); }
    if (cam < s.H) { G0(g, s, cam - shake); drawFloor(g, s, F, theme, true); }
    if (cam > 0 && s.next && s.next !== 'pool') { G0(g, s, cam - far); drawFloor(g, s, s.next, themeAt(s, s.at + 1), false); }
    if (s.mode === 'drop') {
      G0(g, s, cam); for (const t of s.tubes) { const out = ease(s.mt / .3); g.globalAlpha = out; const p = new Path2D(), y0 = s.H - 60; p.moveTo(t.x0, t.y0 + 10); p.lineTo(t.x0, y0); for (let i = 1; i <= 16; i++) p.lineTo(bend(t.x0, t.x1, i / 16), y0 + (STRIP + 60) * i / 16); p.lineTo(t.x1, t.y1); g.lineJoin = 'round'; g.lineCap = 'butt'; g.strokeStyle = '#c9f3ffaa'; g.lineWidth = t.w + 7; g.stroke(p); g.strokeStyle = '#10254a'; g.lineWidth = t.w; g.stroke(p); g.strokeStyle = '#8fe4ff30'; g.stroke(p); t.p = p; }
      for (const q of F.slimes) slimeAt(g, s, F, q); g.globalAlpha = 1; for (const t of s.tubes) { g.save(); g.translate(-t.w * .3, 0); g.strokeStyle = '#eafcff44'; g.lineWidth = 9; g.stroke(t.p); g.restore(); slab(g, t.x0 - t.w / 2 - 15, t.y0 - 7, t.w + 30, 17, 8, THEMES[theme].trim, '#3a2517', 3); }
    }
    G0(g, s, cam); for (const b of s.sips) { const u = ease(b.t); circle(g, lerp(b.x, b.x1, u), lerp(b.y, b.y1, u) - 70 * sin(u * PI), 11, '#0b6f6b'); circle(g, lerp(b.x, b.x1, u), lerp(b.y, b.y1, u) - 70 * sin(u * PI), 9, '#fffdf0'); } drawBits(g, s);
    if (s.sparkle) { const { q, t } = s.sparkle, n = 8; g.globalAlpha = 1 - t / .8; for (let i = 0; i < n; i++) { const a = i * TAU / n, d = wideOf(q.n, F.k) * .5 + 16 + t * 90; circle(g, q.look.x + cos(a) * d, q.look.y - 50 + sin(a) * d * .8, 6 * (1 - t / .8) + 1, '#fff3a6'); } g.globalAlpha = 1; }
    const f = s.finger; if (f && f.q && !f.drag && f.q.n > 1 && !f.q.baby && f.t > .1) ring(g, f.q.look.x, f.q.look.y - tallOf(f.q.n, F.k) * .5, wideOf(f.q.n, F.k) * .62 + 12, (f.t - .1) / (HOLD - .1));
    drawDepth(g, s); if (s.menu) drawMenu(g, s); if (s.hint) drawHint(g, s);
  }
  const G0 = (g, s, cam) => { const k = s.K * s.quality; g.setTransform(k, 0, 0, k, 0, -cam * k); };
  const ring = (g, x, y, r, u) => { g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = '#ffffff44'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.strokeStyle = '#fff3a6'; g.beginPath(); g.arc(x, y, r, -PI / 2, -PI / 2 + TAU * lim(u, 0, 1)); g.stroke(); };
  const drawBits = (g, s) => { for (const b of s.bits) if (b.on) circle(g, b.x, b.y, b.r * (1 - b.t / b.life * .7), b.colour); };
  // how far down: a string of beads, one for each floor, with the pool at the bottom
  function drawDepth(g, s) { const n = s.plans.length, x = s.W - 26, gap = 30, y = 74; g.strokeStyle = '#ffffff44'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + n * gap); g.stroke(); for (let i = 0; i < n; i++) { circle(g, x, y + i * gap, 9, '#0c1526aa'); circle(g, x, y + i * gap, 6.5, i < s.at ? '#62e6b4' : i === s.at ? '#fff3a6' : '#ffffff55'); } oval(g, x, y + n * gap + 2, 14, 8, '#0c1526aa'); oval(g, x, y + n * gap + 1, 11, 6, '#6fe9ff'); }
  function drawMenu(g, s) {
    const m = s.menu, u = min(1, m.t / .2), pop = u < 1 ? 1 - (1 - u) ** 2 * (1 - 1.6 * u) : 1; g.save(); g.translate(m.tip[0], m.tip[1]); g.scale(pop, pop); g.translate(-m.tip[0], -m.tip[1]); const x = lim(m.tip[0], m.x + 44, m.x + m.w - 44), low = m.y + m.h;
    path(g, `M${x - 24} ${low - 4} L${m.tip[0]} ${max(m.tip[1] + 6, low + 20)} L${x + 24} ${low - 4}Z`, '#fffdf4', '#35507a', 4); slab(g, m.x, m.y, m.w, m.h, 28, '#fffdf4', '#35507a', 4); g.fillStyle = '#fffdf4'; g.fillRect(x - 21, low - 8, 42, 8);
    for (const c of m.cards) { const on = s.finger && s.finger.card === c, tip = s.hint && s.hint.card === c, z = on ? .95 : tip ? 1 + .035 * sin(s.t * 7) : 1, cx = c.x + c.w / 2, cy = c.y + c.h / 2; g.save(); g.translate(cx, cy); g.scale(z, z); slab(g, -c.w / 2, -c.h / 2, c.w, c.h, 18, on ? '#ffe9a0' : '#dff3f1', tip ? '#f0a63a' : '#8cc7c4', tip ? 6 : 3); const a = wideOf(c.n, m.k), b = wideOf(c.big, m.k), gap = 12, x0 = -(a + b + gap) / 2, y = c.h / 2 - 25; drawSlime(g, c.n, m.k, x0 + a / 2, y, { t: s.t + c.n, mood: 'calm', blink: 0 }); drawSlime(g, c.big, m.k, x0 + a + gap + b / 2, y, { t: s.t + 2, mood: 'calm', blink: 0 }); label(g, c.n, x0 + a / 2, c.h / 2 - 9, 15); label(g, c.big, x0 + a + gap + b / 2, c.h / 2 - 9, 15); g.restore(); }
    g.restore();
  }
  function drawHint(g, s) {
    const h = s.hint, t = h.t; if (t < 0) return; if (h.card) { const c = h.card, tap = t % 1.2 < .3 ? 1 : 0; drawHand(g, c.x + c.w * .5, c.y + c.h * .72 - tap * 6, .8, tap); return; }
    const p = hintPath(s, h.move), [a, b] = p, in0 = min(1, t * 3); g.globalAlpha = in0;
    if (!b) { const u = t % 1.9, press = lim(u / .25, 0, 1), q = h.move.split; if (u > .3) ring(g, a[0], a[1], wideOf(q.n, s.F.k) * .62 + 12, (u - .3) / .9); drawHand(g, a[0] + 4, a[1] + 22 + (1 - press) * 26, .95, press); }
    else { const u = t % 2.3, v = ease((u - .45) / 1.2), x = lerp(a[0], b[0], v), y = lerp(a[1], b[1], v) - 46 * sin(v * PI), q = h.move.join || h.move.put || h.move.take || h.move.cross; g.globalAlpha = in0 * .5 * (u > 2 ? max(0, (2.3 - u) / .3) : 1); if (u > .4) drawSlime(g, q.n, s.F.k, x, y + tallOf(q.n, s.F.k) * .45, { mood: 'happy', t: s.t, coat: q.baby ? 'baby' : 'mint' }); g.globalAlpha = in0; drawHand(g, x + 4, y + 20, .95, u > .25 ? 1 : 0); }
    g.globalAlpha = 1;
  }
  function drawEnd(g, s, k) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(s.back, 0, 0); G0(g, s, 0); const Y = s.H * .56; g.globalAlpha = .3; for (let i = 0; i < 7; i++) oval(g, s.W * (.1 + i * .135) + sin(s.t * .6 + i) * 30, Y + 40 + i * 47 % 250, 60, 3.4, '#ffffff'); g.globalAlpha = 1;
    for (const q of s.pool) for (const r of q.rings) if (r.t > 0) { g.globalAlpha = .7 * (1 - r.t / 1.2); g.strokeStyle = '#eafffb'; g.lineWidth = 4; g.beginPath(); g.ellipse(q.x, q.line, 40 + r.t * 110, 10 + r.t * 26, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    for (const q of s.pool.slice().sort((a, b) => a.line - b.line)) { const w = wideOf(q.n, q.k), look = { sx: 1 + q.q, sy: 1 - q.q * .8, t: q.t, mood: q.wet ? 'happy' : 'giggle', blink: q.blinkAt < .12 ? 1 : 0, coat: q.coat, feel: sin(q.t * 2) * .3, hem: 1 }; drawSlime(g, q.n, q.k, q.x, q.y, look); if (q.wet) { g.globalAlpha = .55; oval(g, q.x, q.line + 7, w * .58, 11, '#9ffbee'); g.globalAlpha = 1; } }
    for (let i = 0; i < 16; i++) { const u = s.t * .3 + i * 2.4, x = (i * 173 % 1000) / 1000 * s.W + sin(u) * 40, y = 120 + (i * 97 % 300) + cos(u * 1.3) * 26; g.globalAlpha = .5 + .5 * sin(s.t * 2 + i); circle(g, x, y, 10, '#fff3a633'); circle(g, x, y, 3.6, '#fff3a6'); } g.globalAlpha = 1; drawBits(g, s);
  }

  /* ---------- for tests ---------- */
  function next() {
    const s = st; if (!s || s.mode === 'end') return null; const P = ([x, y]) => [s.left + x * s.K, s.topPx + y * s.K]; if (s.mode !== 'play' || s.F.slimes.some(busy) || s.F.slimes.some(q => !q.at && abs(q.look.tx - q.look.x) > 2)) return { wait: 1 }; const m = goodMove(s.F); if (!m) return { wait: 1 };
    if (s.menu) { const c = m.split === s.menu.q && s.menu.cards.find(q => q.n === min(m.n, m.split.n - m.n)); return s.menu.t < .2 ? { wait: 1 } : c ? { tap: P([c.x + c.w / 2, c.y + c.h / 2]) } : { tap: P([6, s.H - 6]) }; } const [a, b] = hintPath(s, m); return b ? { from: P(a), to: P([m.put ? m.place.x : b[0], b[1]]) } : { hold: P(a) };
  }
  window.SlimeDrop = { start, stop, pause, resume, LINES, _st: () => st, _next: next,
    _stepOnly: ms => { const s = st; if (!s) return; s.manual = true; for (let t = 0; t < ms && st === s; t += 1000 / 60) { move(s, 1 / 60); if (st === s && s.jobs.length) s.jobs.length = 0; } }, _draw: () => st && draw(st),
    _touch: (kind, x, y, id = 1, type = 'pointer' + kind) => ({ down: onDown, move: onMove, up: onUp })[kind]({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} }),
    _rules: { SCALE, NARROW, EDGE, random, planGame, makeFloor, roomFor, layOut, spans, newSlime, joinSlimes, splitSlime, takeOut, tryPlace, canPass, exitsOf, allReady, goodMove, wideOf, between } };
})();
