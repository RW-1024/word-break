/* Toy Factory: parts on the shelf, a friendly machine in the middle, a blueprint of a toy on the right. The child drags packs of parts into the machine, the
   blueprint's empty outlines fill in, and when they're all full there's a lever to pull. The toy rolls out, comes alive and joins the parade shelf.
   - Parts come in packs of 1 to 6. Which packs to use is the adding. Too many, and the machine burps the pack back out. From level 2 there are two tools:
     the snipper cuts a pack between two parts, and the joiner clips two packs together. Some outlines are on one bar and only take a whole pack.
   - Level 3 has two machines: the first makes a part of the toy (an arm), and after the first one it makes the rest by itself; then the second makes the toy.
   - makeJob ... nextMove: the rules. They draw nothing, so tools/toy-jobs.py can play thousands of toys with them. No parts are ever lost, and what's in the
     machine can be dragged back out of the blueprint, so every toy can be finished from anywhere. nextMove says how; the help after HELP seconds uses it.
   - A toy is a list of parts and where they go (TOYS). Some parts are made of parts themselves (MADE). What's drawn is those parts, in the colours of the
     packs the child chose, so the toy really is made of what was put in.
   Places are in units: at least 1180 x 780 of them fit on the screen. Time is the game's own (after), so nothing uses setTimeout.
   ToyFactory.start({ root, say(text), sounds, level, hint, seed, toys, onDone({ tries, toys, made }) })   .pause()   .resume()   .stop()
     tries: 1, and 1 more for each pack sent back   toys: their names   made: how many
   For tests: ._st()  ._next() what to do next, as places on the screen  ._stepOnly(ms)  ._wide(pack) on the shelf  ._rules */
(() => {
  'use strict';
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, round, sqrt } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  const sum = list => list.reduce((a, b) => a + b, 0), pickOne = (rnd, list) => list[floor(rnd() * list.length)];
  const mixed = (rnd, list) => { list = list.slice(); for (let i = list.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

  /* ================= the toys =================
     Where a part goes: [kind, x, y, turned, wide, high]. Made parts are round their own middle; toys stand on y = 0, and up is less. */
  const row = (kind, xs, y, ...rest) => xs.map(x => [kind, x, y, ...rest]);
  // standing out round a point, from angle a to angle b (0 is up)
  const fan = (kind, n, x, y, far, a, b) => Array.from({ length: n }, (_, i) => { const r = lerp(a, b, n > 1 ? i / (n - 1) : .5); return [kind, x + sin(r) * far, y - cos(r) * far, r]; });
  const MADE = {
    wheel: [['tyre', 0, 0], ['hub', 0, 0], ...fan('bolt', 3, 0, 0, 9.5, 0, TAU * 2 / 3).map(p => [p[0], p[1], p[2], 0, .62, .62])],
    wagon: [...row('ball', [-18, 0, 18], -25), ['box', 0, 0], ...row('roller', [-16, 16], 25)],
    arm: [['rod', 0, -6], ['joint', 0, -38], ['joint', 0, 24], ['claw', 0, 50]],
    booster: [['tank', 0, 10], ['cone', 0, -42], ['hoop', 0, -12], ['hoop', 0, 24]],
    segment: [...row('shoe', [-13, 15], 34), ['puff', 0, 0], ['dot', -13, -6], ['dot', 1, -15], ['dot', 14, -4]],
    leg: [['tentacle', 0, 0], ['sucker', 2, -30], ['sucker', 1, -12], ['sucker', 0, 6], ['sucker', 3, 24]],
    paw: [...row('toe', [-11, 0, 11], 23), ['thigh', 0, -4]],
    rotor: [...fan('blade', 4, 0, 0, 46, PI / 4, PI * 7 / 4), ['hub', 0, 0, 0, 1.15, 1.15], ...fan('bolt', 3, 0, 0, 9, 0, TAU * 2 / 3).map(p => [p[0], p[1], p[2], 0, .6, .6])],
    drum: [['tub', 0, 0], ['hoop', 0, -24, 0, 2, 1.1], ['hoop', 0, 24, 0, 2, 1.1], ...row('bolt', [-26, -9, 9, 26], 0, 0, .9, .9)],
  };
  /* levels: at each level a toy can be made at: need: the kinds to put in, the one everything's fixed to first   with: kinds already on that one
     open: a made part that's put together in place   parts: other parts than usual   sub: what the first machine makes at level 3 */
  const TOYS = {
    robot: { parts: [['arm', -80, -106, .22], ['arm', 80, -106, -.22], ['botBody', 0, -84], ['botHead', 0, -188], ['eye', -24, -192], ['eye', 24, -192], ...row('button', [-19, 19], -120), ...row('button', [-19, 19], -84)],
      levels: { 2: { need: ['botBody', 'arm', 'eye', 'button'], with: ['botHead'] }, 3: { sub: 'arm', need: ['botBody', 'botHead', 'arm', 'eye'], with: ['button'] } } },
    car: { parts: [['pipe', -106, -110, -.25], ['pipe', -86, -113, -.25], ['pipe', -66, -116, -.25], ...row('light', [0, 32], -140), ['carBody', 0, -72], ...row('wheel', [-93, -31, 31, 93], -30)],
      levels: { 1: { need: ['carBody', 'wheel'], with: ['pipe', 'light'] }, 2: { need: ['carBody', 'wheel', 'pipe', 'light'], with: [] }, 3: { sub: 'wheel', need: ['carBody', 'wheel', 'pipe', 'light'], with: [] } } },
    train: { parts: [...row('pipe', [112, 138], -112), ['engine', 102, -58], ...row('wagon', [8, -64, -136], -40)],
      levels: { 1: { need: ['engine', 'wagon'], with: ['pipe'] }, 2: { need: ['engine', 'box', 'roller', 'pipe'], with: [], open: 'wagon' }, 3: { sub: 'wagon', need: ['engine', 'wagon', 'pipe'], with: [] } } },
    rocket: { parts: [['fin', 94, -50], ['fin', -94, -50, 0, -1], ['fin', 47, -158, 0, .7, .7], ['fin', -47, -158, 0, -.7, .7], ['hull', 0, -130], ...row('booster', [-62, 62], -74), ...[-122, -88, -54].map(y => ['port', 0, y])],
      levels: { 1: { need: ['hull', 'fin'], with: ['port', 'booster'] }, 2: { need: ['hull', 'fin', 'port', 'booster'], with: [] }, 3: { sub: 'booster', need: ['hull', 'booster', 'fin', 'port'], with: [] } } },
    caterpillar: { parts: [['antenna', 88, -122, -.25], ['antenna', 122, -122, .25], ['segment', -126, -44], ['segment', -72, -52], ['segment', -18, -58], ['segment', 36, -50], ['catHead', 104, -74]],
      levels: { 1: { need: ['catHead', 'puff'], with: ['antenna'], parts: [['antenna', 88, -110, -.25], ['antenna', 122, -110, .25], ['puff', -126, -32], ['puff', -72, -44], ['puff', -18, -50], ['puff', 36, -40], ['catHead', 104, -62]] },
        2: { need: ['catHead', 'puff', 'shoe', 'antenna'], with: [], parts: [['antenna', 72, -114, -.25], ['antenna', 106, -114, .25], ...[-106, -44, 18].flatMap((x, i) => [...row('shoe', [x - 14, x + 15], -9), ['puff', x, [-44, -52, -46][i]]]), ['catHead', 88, -66]] },
        3: { sub: 'segment', need: ['catHead', 'segment', 'antenna'], with: [] } } },
    duck: { parts: [...fan('feather', 5, -60, -88, 42, -1.9, -.55), ['key', -22, -158], ...row('foot', [-24, 26], -9), ['duckBody', 0, -84]],
      levels: { 1: { need: ['duckBody', 'feather'], with: ['foot', 'key'], parts: [...fan('feather', 4, -60, -88, 42, -1.9, -.7), ['key', -22, -158], ...row('foot', [-24, 26], -9), ['duckBody', 0, -84]] }, 2: { need: ['duckBody', 'feather', 'foot', 'key'], with: [] } } },
    octopus: { parts: [...Array.from({ length: 8 }, (_, i) => { const x = (i - 3.5) * 32; return ['leg', x, -50 - abs(x) * .14, -x * .0052]; }), ['octoHead', 0, -146], ...row('eye', [-28, 28], -142), ['hat', 0, -216]], halves: 'leg',
      levels: { 2: { need: ['octoHead', 'leg', 'eye', 'hat'], with: [] }, 3: { sub: 'leg', need: ['octoHead', 'leg', 'eye', 'hat'], with: [] } } },
    dinosaur: { parts: [['spike', -78, -116, -.45, .8, .8], ['spike', -46, -140, -.25], ['spike', -8, -150, 0, 1.1, 1.1], ['spike', 30, -142, .2], ['spike', 62, -126, .4, .8, .8], ...row('paw', [-58, -22, 22, 58], -28), ['dinoBody', 0, -92]],
      levels: { 1: { need: ['dinoBody', 'spike'], with: ['paw'], parts: [['spike', -68, -122, -.4], ['spike', -28, -146, -.1, 1.1, 1.1], ['spike', 14, -146, .1, 1.1, 1.1], ['spike', 54, -128, .35], ...row('paw', [-58, -22, 22, 58], -28), ['dinoBody', 0, -92]] },
        2: { need: ['dinoBody', 'spike', 'paw'], with: [], parts: [['spike', -94, -96, -.6, .7, .7], ['spike', -66, -122, -.4, .85, .85], ['spike', -34, -142, -.15], ['spike', 2, -148, 0], ['spike', 38, -140, .2], ['spike', 68, -122, .4, .8, .8], ...row('paw', [-58, -22, 22, 58], -28), ['dinoBody', 0, -92]] },
        3: { sub: 'paw', need: ['dinoBody', 'paw', 'spike'], with: [] } } },
    helicopter: { parts: [...row('roller', [-22, 24, 70], -15, 0, 1.15, 1.15), ['cabin', 0, -84], ['rotor', 26, -166, 0, 1.35, .5], ['rotor', -124, -108, 0, .5, .5]],
      levels: { 1: { need: ['cabin', 'blade'], with: ['roller', 'hub', 'bolt'], open: 'rotor', parts: [...row('roller', [-22, 24, 70], -15, 0, 1.15, 1.15), ['cabin', 0, -84], ['rotor', 26, -166, 0, 1.35, .5]] },
        2: { need: ['cabin', 'blade', 'roller', 'light'], with: ['hub', 'bolt'], open: 'rotor', parts: [...row('roller', [-22, 24, 70], -15, 0, 1.15, 1.15), ['light', -50, -116], ['light', -20, -130], ['cabin', 0, -84], ['rotor', 26, -166, 0, 1.35, .5]] },
        3: { sub: 'rotor', need: ['cabin', 'rotor', 'roller'], with: [] } } },
    snail: { parts: [...row('stalk', [84, 112], -116), ['snailBody', 0, -42], ['shell', -22, -92], ...fan('star', 5, -22, -92, 36, 0, TAU * .8).map(p => p.slice(0, 3))],
      levels: { 1: { need: ['snailBody', 'star'], with: ['shell', 'stalk'], parts: [...row('stalk', [84, 112], -116), ['snailBody', 0, -42], ['shell', -22, -92], ...fan('star', 4, -22, -92, 35, PI / 4, PI * 7 / 4).map(p => p.slice(0, 3))] }, 2: { need: ['snailBody', 'shell', 'stalk', 'star'], with: [] } } },
    monkey: { parts: [['monkeyBody', 0, -112], ['hat', 0, -218, 0, .9, .9], ...row('button', [-13, 13], -102, 0, .72, .72), ...row('button', [-13, 13], -76, 0, .72, .72), ['drum', -66, -27], ['drum', 66, -27], ['stick', -74, -96, .35], ['stick', 74, -96, -.35]],
      levels: { 2: { need: ['monkeyBody', 'drum', 'stick', 'button'], with: ['hat'] }, 3: { sub: 'drum', need: ['monkeyBody', 'drum', 'stick', 'hat'], with: ['button'] } } },
    teddy: { parts: [...row('ear', [-46, 46], -214), ['limb', -72, -112, .75], ['limb', 72, -112, -.75], ['bear', 0, -124], ['limb', -38, -34, .25], ['limb', 38, -34, -.25], ...[-112, -90, -68].map(y => ['button', 0, y, 0, .72, .72])],
      levels: { 1: { need: ['bear', 'limb'], with: ['ear', 'button'] }, 2: { need: ['bear', 'ear', 'limb', 'button'], with: [] } } },
  };

  /* ================= the rules ================= */
  const LONGEST = 6;   // the most parts on one pack
  const LEVELS = { 1: { toys: 3, tools: false }, 2: { toys: 3, tools: true }, 3: { toys: 2, tools: true } };
  // ways to make a number from packs
  const SPLITS = { 1: [[1]], 2: [[1, 1]], 3: [[2, 1], [1, 1, 1]], 4: [[2, 2], [3, 1], [2, 1, 1]], 5: [[3, 2], [4, 1], [2, 2, 1]], 6: [[3, 3], [4, 2], [2, 2, 2], [3, 2, 1]] };
  // packs that can only make it with one cut; and that need joining, or a cut and joining, where a whole pack is wanted
  const CUTS = { 1: [[2], [3]], 2: [[3], [4]], 3: [[4], [2, 2]], 4: [[3, 3], [5]], 5: [[3, 3], [4, 2]], 6: [[4, 4], [5, 2]] }, CUT_JOIN = { 2: [[1, 1]], 3: [[2, 2]], 4: [[3, 3], [3, 2]] };

  const partsOf = kind => MADE[kind] || null, matrix = ([, x, y, r = 0, w = 1, h = w < 0 ? -w : w]) => [cos(r) * w, sin(r) * w, -sin(r) * h, cos(r) * h, x, y];
  // the places of a toy's parts: { kind, m: where, up: the made part it's a part of when that's put together in place }
  function placesOf(parts, kinds, open) {
    const out = []; for (const p of parts) if (p[0] === open) { const up = { kind: open, m: matrix(p) }; for (const q of MADE[open]) if (kinds.includes(q[0])) out.push({ kind: q[0], m: matrix(q), up }); } else if (kinds.includes(p[0])) out.push({ kind: p[0], m: matrix(p), up: null }); return out;
  }
  /* One part is a number, its colour, or for a made part the list of its parts. */
  const plainItem = (kind, hue) => MADE[kind] ? MADE[kind].map(p => plainItem(p[0], hue)) : hue;
  let packId = 0;
  const newPack = (kind, n, hue) => ({ id: ++packId, kind, items: Array.from({ length: n }, () => plainItem(kind, hue)), at: 'shelf' });   // at: shelf, snip, join or in (the machine)

  /* A stage is one machine with its blueprint and shelf: places: where the parts go, each with the need it belongs to   needs: { kind, n, whole, packs }
     packs: everything there is, the packs in the machine too   snip, join: what's in the tools */
  function makeStage(rnd, { name, parts, need, fixed = [], open = null, tools, plan, halves, ready = null }) {
    const places = placesOf(parts, [...need, ...fixed], open), needs = [], hues = {}, hueOf = kind => hues[kind] ?? (hues[kind] = floor(rnd() * 3));
    for (const kind of need) { const here = places.filter(p => p.kind === kind), groups = kind === halves ? [here.slice(0, here.length / 2), here.slice(here.length / 2)] : [here]; for (const g of groups) { const k = needs.length; needs.push({ kind, n: g.length, whole: kind === halves, packs: [] }); g.forEach((p, i) => { p.need = k; p.i = i; }); } }
    for (const p of places) if (p.need === undefined) { p.need = 0; p.i = -1; p.item = plainItem(p.kind, hueOf(p.kind)); }   // comes with the first part
    const T = { name, places, needs, packs: [], tools, snip: null, join: null, sent: 0 };
    // which need is made harder, and how
    const some = needs.filter(q => q.n > 1 && q.kind !== halves && !(ready && ready.kind === q.kind)), hard = mixed(rnd, some); let extra = plan.extra;
    const how = new Map(); if (tools) { const wholes = hard.filter(q => q.n <= 4); if (plan.join && wholes.length) { const q = wholes[0]; q.whole = true; how.set(q, plan.join === 2 ? 'both' : 'join'); hard.splice(hard.indexOf(q), 1); } if (plan.snip && hard.length) how.set(hard[0], 'snip'); }
    const done = new Set();
    for (const q of needs) {
      if (done.has(q.kind)) continue; done.add(q.kind); let sizes;
      if (ready && ready.kind === q.kind) { for (const g of ready.groups) { const p = newPack(q.kind, g, 0); p.later = true; T.packs.push(p); } continue; }
      if (q.kind === halves) sizes = [...pickOne(rnd, [[2, 2], [3, 1]]), ...pickOne(rnd, [[2, 2], [3, 1]])];
      else { const way = how.get(q); sizes = pickOne(rnd, way === 'snip' ? CUTS[q.n] : way === 'both' ? CUT_JOIN[q.n] : way === 'join' && q.n === 4 ? [[2, 2], [3, 1]] : plan.easy ? SPLITS[q.n].slice(0, 2) : SPLITS[q.n]).slice(); q.way = way || 'add'; if (q.n > 1 && !way && extra > 0) { extra--; const other = [1, 2, 3, 4].filter(k => k !== q.n && !(k === 1 && sizes.includes(1)) && k <= q.n + 1); sizes.push(pickOne(rnd, other.length ? other : [1])); } }
      const colours = mixed(rnd, [0, 1, 2]); mixed(rnd, sizes).forEach((n, i) => T.packs.push(newPack(q.kind, n, q.n === 1 ? hueOf(q.kind) : colours[i % 3])));
    }
    if (plan.odd && T.packs.length < 8) { const odd = pickOne(rnd, ['gear', 'bow', 'spring', 'flower'].filter(k => !need.includes(k))); T.packs.push(newPack(odd, 1 + floor(rnd() * 2), floor(rnd() * 3))); }
    while (T.packs.length > 8) {   // too many to take in: two small ones become one
      const pair = T.packs.flatMap((a, i) => T.packs.slice(i + 1).map(b => [a, b])).find(([a, b]) => a.kind === b.kind && needs.some(q => q.kind === a.kind && q.way !== 'snip' && sizeOf(a) + sizeOf(b) < q.n)); if (!pair) break; pair[0].items.push(...pair[1].items); T.packs.splice(T.packs.indexOf(pair[1]), 1);
    }
    return T;
  }
  /* A job is one toy: one stage, or two at level 3. nth: 0 for the first toy of a game, which is the easiest */
  function makeJob(level, name, rnd, nth) {
    const toy = TOYS[name], spec = toy.levels[level], parts = spec.parts || toy.parts, tools = LEVELS[level].tools, stages = [];
    if (level === 3) {
      const many = parts.filter(p => p[0] === spec.sub).length, kinds = [...new Set(MADE[spec.sub].map(p => p[0]))].sort((a, b) => MADE[spec.sub].filter(p => p[0] === a).length - MADE[spec.sub].filter(p => p[0] === b).length);
      const groups = many === 8 ? [4, 4] : many === 4 ? pickOne(rnd, [[2, 2], [3, 1]]) : many === 3 ? [2, 1] : [1, 1];
      stages.push(makeStage(rnd, { name: spec.sub, parts: MADE[spec.sub], need: kinds, tools, plan: nth ? { extra: 1, snip: nth % 2, odd: 1 } : { extra: 1, easy: true } })); stages[0].makes = { kind: spec.sub, many, groups };
      stages.push(makeStage(rnd, { name, parts, need: spec.need, fixed: spec.with, tools, halves: toy.halves, ready: { kind: spec.sub, groups }, plan: nth ? { extra: 1, join: 1 } : { extra: 0, snip: 1 } }));
    } else stages.push(makeStage(rnd, { name, parts, need: spec.need, fixed: spec.with, open: spec.open, tools, halves: toy.halves, plan: level === 1 ? { extra: nth, easy: !nth } : [{ extra: 0, snip: 1, easy: true }, { extra: 0, join: 1, odd: 1 }, { extra: 1, join: 2, snip: 1 }][nth % 3] }));
    return { name, level, stages };
  }
  // which toys: none twice in a game, and none of the last ones if there are enough others
  function pickToys(level, rnd, recent = []) { const can = mixed(rnd, Object.keys(TOYS).filter(n => TOYS[n].levels[level])), fresh = can.filter(n => !recent.includes(n)), old = can.filter(n => recent.includes(n)).sort((a, b) => recent.indexOf(a) - recent.indexOf(b)); return [...fresh, ...old].slice(0, LEVELS[level].toys); }

  const sizeOf = p => p.items.length, inNeed = q => sum(q.packs.map(sizeOf)), roomIn = q => q.n - inNeed(q), isFull = T => T.needs.every(q => !roomIn(q));
  // what would happen to a pack in the machine: { need } it goes in, or { no: why it comes back out }: wrong, many, few
  function tryPack(T, p) {
    const same = T.needs.filter(q => q.kind === p.kind); if (!same.length) return { no: 'wrong' }; let no = 'many';
    for (const q of same) { const room = roomIn(q), n = sizeOf(p); if (q.whole ? room && n === q.n : n <= room) return { need: q }; if (q.whole && room && n < q.n) no = 'few'; }
    return { no };
  }
  const leaveTool = (T, p) => { if (T.snip === p) T.snip = null; if (T.join === p) T.join = null; };
  function putIn(T, p) { takeOut(T, p); const r = tryPack(T, p); if (r.no) { T.sent++; p.at = 'shelf'; } else { r.need.packs.push(p); p.at = 'in'; } return r; }
  function takeOut(T, p) { for (const q of T.needs) { const i = q.packs.indexOf(p); if (i >= 0) q.packs.splice(i, 1); } leaveTool(T, p); p.at = 'shelf'; }
  // into the snipper. What was there goes back on the shelf
  function toSnipper(T, p) { if (sizeOf(p) < 2) return false; if (T.snip && T.snip !== p) takeOut(T, T.snip); takeOut(T, p); T.snip = p; p.at = 'snip'; return true; }
  function cutPack(T, k) { const p = T.snip; if (!p || k < 1 || k >= sizeOf(p)) return null; const a = { ...newPack(p.kind, 0, 0), items: p.items.slice(0, k) }, b = { ...newPack(p.kind, 0, 0), items: p.items.slice(k) }; T.packs.splice(T.packs.indexOf(p), 1, a, b); T.snip = null; return [a, b]; }
  // into the joiner: 'first', 'joined' (T.packs has the new one), or why not: 'long'. Another kind takes the place of the first
  function toJoiner(T, p) {
    const was = T.join; if (was === p) return { first: true }; if (!was || was.kind !== p.kind) { if (was) takeOut(T, was); takeOut(T, p); T.join = p; p.at = 'join'; return { first: true }; }
    if (sizeOf(was) + sizeOf(p) > LONGEST) { takeOut(T, p); return { long: true }; }
    takeOut(T, p); const made = { ...newPack(p.kind, 0, 0), items: [...was.items, ...p.items] }; T.packs.splice(T.packs.indexOf(was), 1, made); T.packs.splice(T.packs.indexOf(p), 1); T.join = null; return { made, from: [was, p] };
  }
  /* One good move from wherever the child has got to: { do: 'put' | 'take' | 'snip' | 'cut' | 'join' | 'pull', pack, at }. Each one gets nearer the end. */
  function bestSet(packs, want) {   // packs that make exactly this many, keeping as many that are in already as it can
    let best = null, score = -1; const n = packs.length; for (let bits = 1; bits < 1 << n; bits++) { let t = 0, s = 20; for (let i = 0; i < n; i++) if (bits >> i & 1) { t += sizeOf(packs[i]); s += packs[i].at === 'in' ? 9 : -1; } if (t === want && s > score) { score = s; best = packs.filter((_, i) => bits >> i & 1); } } return best;
  }
  function nextMove(T) {
    for (const q of T.needs) {
      const room = roomIn(q); if (!room) continue; const free = T.packs.filter(p => p.kind === q.kind && p.at !== 'in' && !p.later).sort((a, b) => sizeOf(b) - sizeOf(a));
      if (q.whole) {
        const fits = free.find(p => sizeOf(p) === q.n); if (fits) return { do: 'put', pack: fits };
        const long = free.filter(p => sizeOf(p) > q.n).sort((a, b) => (b.at === 'snip') - (a.at === 'snip'))[0]; if (long) return long.at === 'snip' ? { do: 'cut', pack: long, at: q.n } : { do: 'snip', pack: long };
        const first = free.find(p => p.at === 'join') || free[0], other = free.filter(p => p !== first).sort((a, b) => (sizeOf(a) + sizeOf(first) === q.n ? -9 : 0) - (sizeOf(b) + sizeOf(first) === q.n ? -9 : 0))[0]; return { do: 'join', pack: first.at === 'join' ? other : first };
      }
      const set = bestSet([...q.packs, ...free].slice(0, 14), q.n);
      if (set) { const over = q.packs.find(p => !set.includes(p)); if (over) return { do: 'take', pack: over }; return { do: 'put', pack: set.find(p => p.at !== 'in') }; }
      const long = free.filter(p => sizeOf(p) > room).sort((a, b) => (b.at === 'snip') - (a.at === 'snip') || sizeOf(a) - sizeOf(b))[0]; if (long && T.tools) return long.at === 'snip' ? { do: 'cut', pack: long, at: room } : { do: 'snip', pack: long };
      const fits = free.find(p => sizeOf(p) <= room); return fits ? { do: 'put', pack: fits } : { do: 'take', pack: q.packs[0] };
    }
    return { do: 'pull' };
  }
  // the part in each place, or null while it's empty
  function itemAt(T, place) { const q = T.needs[place.need]; if (place.i < 0) return q.packs.length ? place.item : null; let i = place.i; for (const p of q.packs) { if (i < sizeOf(p)) return p.items[i]; i -= sizeOf(p); } return null; }
  function packAt(T, place) { let i = max(0, place.i); for (const p of T.needs[place.need].packs) { if (i < sizeOf(p)) return [p, i]; i -= sizeOf(p); } return null; }
  const _rules = { random, TOYS, MADE, LEVELS, LONGEST, makeJob, pickToys, tryPack, putIn, takeOut, toSnipper, cutPack, toJoiner, nextMove, isFull, itemAt, roomIn, sizeOf, plainItem };

  /* ================= what's said ================= */
  const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'], LINES = { many: 'Too many!', wrong: 'Not that one!', few: 'All together!', long: 'Too long!', pull: 'Pull!', again: 'And again!', snip: 'Snip!', parade: 'Toy parade!', hooray: 'Hooray!' };
  for (let n = 1; n < 9; n++) LINES['n' + n] = NUMBERS[n] + '!';
  for (let a = 1; a < 6; a++) for (let b = 1; a + b <= 6; b++) { LINES[`add${a}${b}`] = `${NUMBERS[a]} and ${NUMBERS[b].toLowerCase()}... ${NUMBERS[a + b].toLowerCase()}!`; if (a <= b) LINES[`cut${a}${b}`] = `${NUMBERS[a]} and ${NUMBERS[b].toLowerCase()}!`; }
  LINES.add44 = 'Four and four... eight!';
  const TOY_NAMES = { robot: 'Robot', car: 'Car', train: 'Train', rocket: 'Rocket', caterpillar: 'Caterpillar', duck: 'Duck', octopus: 'Octopus', dinosaur: 'Dinosaur', helicopter: 'Helicopter', snail: 'Snail', monkey: 'Monkey', teddy: 'Teddy' };
  for (const n in TOY_NAMES) LINES['toy' + n] = TOY_NAMES[n] + '!';
  const PART_NAMES = { botBody: 'Body', botHead: 'Head', carBody: 'Body', engine: 'Engine', hull: 'Body', catHead: 'Head', duckBody: 'Body', octoHead: 'Body', dinoBody: 'Body', cabin: 'Body', snailBody: 'Body', monkeyBody: 'Body', bear: 'Body', arm: 'Arm', eye: 'Eyes', button: 'Buttons', pipe: 'Pipes', light: 'Lights', wheel: 'Wheels', roller: 'Wheels', wagon: 'Wagon', box: 'Boxes', ball: 'Balls', puff: 'Balls', booster: 'Booster', fin: 'Fins', port: 'Windows', antenna: 'Feelers', segment: 'Body', shoe: 'Shoes', dot: 'Spots', feather: 'Feathers', key: 'Key', foot: 'Feet', leg: 'Legs', hat: 'Hat', tentacle: 'Leg', sucker: 'Suckers', spike: 'Spikes', paw: 'Leg', toe: 'Claws', thigh: 'Leg', rotor: 'Propeller', blade: 'Blades', hub: 'Middle', bolt: 'Bolts', stalk: 'Eyes', shell: 'Shell', star: 'Stars', drum: 'Drum', stick: 'Sticks', tub: 'Drum', hoop: 'Rings', ear: 'Ears', limb: 'Paws', tyre: 'Tyre', rod: 'Rod', joint: 'Joints', claw: 'Claw', tank: 'Tank', cone: 'Nose', gear: 'Gear', bow: 'Bow', spring: 'Spring', flower: 'Flower' };
  for (const k in PART_NAMES) LINES['part' + k] = PART_NAMES[k] + '!';
  /* ================= pictures: each one made once =================
     0, 0 is the middle of a part. c: [its colour, darker, lighter] */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, Math.ceil(w)); c.height = max(1, Math.ceil(h)); return c; };
  // a picture w x h with 0, 0 at ox, oy in it
  function pic(w, h, paint, ox = w / 2, oy = h / 2, res = 2) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ox, oy); g.lineCap = g.lineJoin = 'round'; paint(g); return { c, w, h, ox, oy }; }
  const put = (g, p, x = 0, y = 0, r = 0, sx = 1, sy = sx) => { if (r || sx !== 1 || sy !== 1) { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(sx, sy); g.drawImage(p.c, -p.ox, -p.oy, p.w, p.h); g.restore(); } else g.drawImage(p.c, x - p.ox, y - p.oy, p.w, p.h); };
  const shape = (g, path, fill, line, wide = 3.2) => { const p = typeof path === 'string' ? new Path2D(path) : path; if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(p); } };
  const oval = (g, x, y, a, b, fill, line, wide = 3.2, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(); } };
  const circle = (g, x, y, r, fill, line, wide) => oval(g, x, y, r, r, fill, line, wide);
  const box = (g, x, y, w, h, r, fill, line, wide = 3.2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(); } };
  const rows = (g, y0, y1, ...colours) => { const f = g.createLinearGradient(0, y0, 0, y1); colours.forEach((c, i) => f.addColorStop(i / (colours.length - 1), c)); return f; };
  const starPath = (g, r, n = 5, deep = .52) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n - PI / 2, q = i % 2 ? r * deep : r; g[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } g.closePath(); };
  const INK = '#3a2c44';
  const HUES = { red: ['#ff7566', '#b23a3f', '#ffb3a3'], yellow: ['#ffcb45', '#b97d17', '#ffe9a0'], blue: ['#58b1f0', '#27699f', '#aee0ff'], green: ['#79cf78', '#358047', '#c0f0ae'], purple: ['#b287e8', '#67459b', '#ddc7fb'], orange: ['#ff9c45', '#b55a1c', '#ffd09a'], pink: ['#ff97bd', '#b0487a', '#ffd2e3'], teal: ['#48c7b8', '#1a766f', '#a6eee2'], cream: ['#ffefcf', '#ae8a58', '#ffffff'], steel: ['#b7c3d8', '#5d6a86', '#eaf0fa'], brown: ['#c08a62', '#74482f', '#e8c49d'], slate: ['#5d5b7a', '#33314c', '#8d8bb0'], navy: ['#4d6fae', '#273f70', '#8fabdd'] };
  const shine = (g, x, y, a, b, turn = -.5) => { g.globalAlpha = .55; oval(g, x, y, a, b, '#fff', null, 0, turn); g.globalAlpha = 1; };
  const bodyHues = (...names) => names;
  /* w, h: how big   hues: the colours it comes in   face: x, y, size, and 'mouth' if its eyes are parts   small: on a little tray in its packs */
  const PARTS = {
    // ----- bodies
    botBody: { w: 124, h: 172, hues: bodyHues('teal', 'blue', 'orange'), draw(g, c) { for (const x of [-28, 28]) { box(g, x - 11, 34, 22, 36, 6, '#b7c3d8', '#5d6a86'); box(g, x - 22, 62, 44, 22, [14, 14, 6, 6], c[0], c[1]); } box(g, -15, -84, 30, 22, 5, '#b7c3d8', '#5d6a86'); box(g, -58, -66, 116, 108, 24, rows(g, -66, 42, c[2], c[0], c[0]), c[1], 3.6); box(g, -42, -52, 84, 80, 14, c[2], c[1], 2.4); for (const [x, y] of [[-50, -57], [50, -57], [-50, 33], [50, 33]]) circle(g, x, y, 3, c[1]); } },
    botHead: { w: 116, h: 104, hues: bodyHues('teal', 'blue', 'orange'), face: [0, 12, 1, 'mouth'], draw(g, c) { g.strokeStyle = '#5d6a86'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -34); g.lineTo(0, -44); g.stroke(); circle(g, 0, -45, 8, '#ff7566', '#b23a3f'); for (const s of [-1, 1]) box(g, s * 52 - 8, -12, 16, 30, 6, '#b7c3d8', '#5d6a86'); box(g, -50, -36, 100, 82, 26, rows(g, -36, 46, c[2], c[0]), c[1], 3.6); shine(g, -30, -24, 12, 5); } },
    carBody: { w: 260, h: 104, hues: bodyHues('red', 'yellow', 'green'), face: [18, -24, .84], draw(g, c) { shape(g, 'M-122 40 Q-132 -2 -94 -10 L-64 -14 Q-46 -50 2 -50 L26 -50 Q60 -48 78 -14 L106 -6 Q128 0 124 40Z', rows(g, -50, 44, c[2], c[0], c[0]), c[1], 3.8); shape(g, 'M-46 -12 Q-32 -40 4 -40 L26 -40 Q50 -38 64 -12 Q62 4 46 4 L-32 4 Q-46 2 -46 -12Z', '#dff5ff', c[1], 2.6); shape(g, 'M-118 20 L120 20', null, c[2], 6); circle(g, 112, 6, 9, '#fff3b8', c[1], 2.6); circle(g, -112, 6, 7, '#ff8d8d', c[1], 2.6); box(g, 92, 30, 38, 12, 6, '#eaf0fa', '#5d6a86'); } },
    engine: { w: 120, h: 118, hues: bodyHues('blue', 'red', 'green'), face: [22, -4, .74], draw(g, c) { shape(g, 'M44 34 L62 54 L40 54Z', '#b7c3d8', '#5d6a86'); box(g, -10, -30, 62, 62, [10, 30, 14, 6], rows(g, -30, 32, c[2], c[0]), c[1], 3.6); box(g, -52, -50, 48, 84, 8, c[0], c[1], 3.6); box(g, -42, -38, 27, 27, 6, '#dff5ff', c[1], 2.6); box(g, -58, -58, 60, 13, 6, c[1]); box(g, -56, 26, 108, 12, 5, c[1]); for (const x of [-30, 22]) { circle(g, x, 38, 19, '#5d5b7a', '#33314c'); circle(g, x, 38, 9, '#ffcb45', '#b97d17', 2.4); } } },
    hull: { w: 96, h: 210, hues: bodyHues('cream', 'yellow', 'pink'), face: [0, -42, .78], draw(g, c) { shape(g, 'M-20 82 L20 82 L28 102 L-28 102Z', '#8d8bb0', '#33314c'); shape(g, 'M0 -102 C40 -66 46 -20 42 30 Q38 64 26 86 L-26 86 Q-38 64 -42 30 C-46 -20 -40 -66 0 -102Z', c[0], c[1], 3.8); g.save(); g.clip(new Path2D('M0 -102 C40 -66 46 -20 42 30 Q38 64 26 86 L-26 86 Q-38 64 -42 30 C-46 -20 -40 -66 0 -102Z')); g.fillStyle = '#ff7566'; g.fillRect(-60, -110, 120, 44); g.fillStyle = '#b23a3f'; g.fillRect(-60, -68, 120, 4); g.globalAlpha = .12; g.fillStyle = INK; g.fillRect(20, -110, 40, 220); g.restore(); shape(g, 'M0 -102 C40 -66 46 -20 42 30 Q38 64 26 86 L-26 86 Q-38 64 -42 30 C-46 -20 -40 -66 0 -102Z', null, c[1], 3.8); } },
    catHead: { w: 92, h: 92, hues: bodyHues('green', 'orange', 'pink'), face: [4, 2, 1], draw(g, c) { circle(g, 0, 0, 43, rows(g, -43, 43, c[2], c[0], c[0]), c[1], 3.8); } },
    duckBody: { w: 176, h: 150, hues: bodyHues('yellow', 'cream', 'blue'), face: [40, -34, .86], draw(g, c) { shape(g, 'M-78 8 Q-80 -18 -50 -14 Q-14 -8 2 -20 C-6 -66 20 -72 40 -72 C66 -72 80 -54 78 -32 C76 -12 64 -6 62 4 C66 46 34 68 -12 68 C-56 68 -76 44 -78 8Z', rows(g, -72, 68, c[2], c[0], c[0]), c[1], 3.8); shape(g, 'M-48 18 Q-20 -4 14 16 Q10 46 -18 46 Q-42 44 -48 18Z', c[2], c[1], 3); shape(g, 'M-36 30 Q-22 36 -8 30', null, c[1], 2.4); shape(g, 'M36 -72 Q36 -86 48 -86 Q44 -80 50 -72', c[0], c[1], 3); shape(g, 'M-14 62 Q0 64 12 60', null, c[2], 4); } },
    octoHead: { w: 190, h: 138, hues: bodyHues('purple', 'pink', 'teal'), face: [0, 14, 1.15, 'mouth'], draw(g, c) { shape(g, 'M0 -64 C56 -64 82 -30 76 8 C74 24 90 34 88 50 Q84 66 62 60 Q0 74 -62 60 Q-84 66 -88 50 C-90 34 -74 24 -76 8 C-82 -30 -56 -64 0 -64Z', rows(g, -64, 66, c[2], c[0], c[0]), c[1], 3.8); shine(g, -42, -38, 16, 8); for (const [x, y, r] of [[54, -24, 7], [62, -8, 4.5], [-62, -8, 5]]) circle(g, x, y, r, c[2]); } },
    dinoBody: { w: 274, h: 150, hues: bodyHues('green', 'teal', 'purple'), face: [100, -38, .8], draw(g, c) { shape(g, 'M-132 30 Q-112 34 -96 12 C-82 -34 -42 -58 2 -58 C38 -58 54 -44 66 -50 C70 -78 102 -78 120 -62 C138 -46 136 -14 114 -8 C100 -4 92 2 88 16 C80 46 48 54 0 54 C-46 54 -72 52 -90 42 Q-118 56 -132 30Z', rows(g, -70, 54, c[2], c[0], c[0]), c[1], 3.8); shape(g, 'M-64 42 Q0 24 70 36 Q50 50 0 50 Q-44 50 -64 42Z', c[2]); for (const [x, y, r] of [[-54, -18, 9], [-28, -34, 6], [14, -30, 9], [40, -14, 6], [-82, 18, 5]]) { g.globalAlpha = .5; circle(g, x, y, r, c[1]); g.globalAlpha = 1; } } },
    cabin: { w: 260, h: 120, hues: bodyHues('orange', 'blue', 'green'), face: [72, -2, .84], draw(g, c) { g.strokeStyle = '#5d6a86'; g.lineWidth = 8; g.beginPath(); g.moveTo(26, -40); g.lineTo(26, -76); g.stroke(); shape(g, 'M-128 -34 L-106 -34 L-92 -12 L-10 -22 L-10 20 L-98 4 L-112 8Z', c[0], c[1], 3.6); shape(g, 'M-26 -20 Q0 -48 48 -48 Q112 -44 118 6 Q118 46 62 48 L0 48 Q-34 44 -34 12Z', rows(g, -48, 48, c[2], c[0], c[0]), c[1], 3.8); shape(g, 'M34 -36 Q96 -36 106 4 Q106 26 88 26 L44 26 Q32 26 32 14 L32 -32Z', '#dff5ff', c[1], 2.8); box(g, -16, -22, 34, 52, 8, c[2], c[1], 2.6); circle(g, 10, 6, 3, c[1]); } },
    snailBody: { w: 260, h: 90, hues: bodyHues('yellow', 'green', 'pink'), face: [98, -8, .84, 'mouth'], draw(g, c) { shape(g, 'M-126 40 Q-96 10 -40 12 L40 10 Q58 4 64 -16 Q70 -40 98 -40 Q126 -38 126 -10 Q128 22 108 40Z', rows(g, -40, 42, c[2], c[0], c[0]), c[1], 3.8); for (let x = -90; x < 96; x += 22) { g.globalAlpha = .45; oval(g, x, 33, 8, 4, c[1]); g.globalAlpha = 1; } } },
    monkeyBody: { w: 190, h: 220, hues: bodyHues('brown', 'orange', 'slate'), face: [0, -56, 1], draw(g, c) { const skin = '#ffdcb4'; for (const s of [-1, 1]) { g.lineCap = 'round'; for (const [col, w] of [[c[1], 27], [c[0], 20]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(s * 34, 16); g.quadraticCurveTo(s * 74, 34, s * 76, 20); g.stroke(); } circle(g, s * 77, 18, 13, skin, c[1]); oval(g, s * 27, 99, 24, 11, skin, c[1]); circle(g, s * 62, -60, 19, c[0], c[1]); circle(g, s * 62, -60, 11, skin); } shape(g, 'M0 -14 C42 -14 48 30 46 60 C44 94 26 100 0 100 C-26 100 -44 94 -46 60 C-48 30 -42 -14 0 -14Z', c[0], c[1], 3.8); box(g, -32, -4, 64, 68, 20, '#ff7566', '#b23a3f'); shape(g, 'M0 -2 L0 62', null, '#b23a3f', 2.4); circle(g, 0, -62, 57, c[0], c[1], 3.8); shape(g, 'M0 -92 Q18 -106 36 -92 Q48 -74 38 -52 Q44 -14 0 -14 Q-44 -14 -38 -52 Q-48 -74 -36 -92 Q-18 -106 0 -92Z', skin); } },
    bear: { w: 156, h: 232, hues: bodyHues('brown', 'pink', 'cream'), face: [0, -52, 1.05], draw(g, c) { shape(g, 'M0 -16 C48 -16 58 26 56 58 C54 98 32 108 0 108 C-32 108 -54 98 -56 58 C-58 26 -48 -16 0 -16Z', c[0], c[1], 3.8); oval(g, 0, 50, 36, 44, c[2]); oval(g, 0, -56, 64, 56, rows(g, -112, 0, c[2], c[0], c[0]), c[1], 3.8); oval(g, 0, -34, 27, 20, '#fff6e6'); shape(g, 'M-30 -8 Q0 8 30 -8 L34 4 Q0 20 -34 4Z', '#58b1f0', '#27699f'); shape(g, 'M10 4 L30 34 L14 32 L4 8Z', '#58b1f0', '#27699f'); } },
    // ----- made of parts
    wheel: { w: 60, h: 60 }, wagon: { w: 72, h: 86 }, arm: { w: 52, h: 122 }, booster: { w: 46, h: 132 }, segment: { w: 62, h: 76 }, leg: { w: 34, h: 104 }, paw: { w: 42, h: 64 }, rotor: { w: 130, h: 130 }, drum: { w: 84, h: 62 },
    // ----- parts
    tyre: { w: 60, h: 60, hues: ['slate', 'brown', 'navy'], draw(g, c) { g.fillStyle = c[1]; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.beginPath(); g.roundRect(-5, -30, 10, 8, 2); g.fill(); g.restore(); } circle(g, 0, 0, 26.5, c[0], c[1], 3); circle(g, 0, 0, 17, c[2], c[1], 2.4); circle(g, 0, 0, 12, c[1]); } },
    hub: { w: 38, h: 38, hues: ['yellow', 'red', 'teal'], draw(g, c) { circle(g, 0, 0, 17, c[0], c[1], 3); circle(g, 0, 0, 11, c[2]); circle(g, 0, 0, 3.4, c[1]); } },
    bolt: { w: 26, h: 26, small: true, hues: ['steel', 'yellow', 'pink'], draw(g, c) { g.beginPath(); for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](cos(i * PI / 3) * 11.5, sin(i * PI / 3) * 11.5); g.closePath(); g.fillStyle = c[0]; g.fill(); g.strokeStyle = c[1]; g.lineWidth = 2.6; g.stroke(); circle(g, 0, 0, 6.4, c[2]); g.beginPath(); g.moveTo(-3.6, -3.6); g.lineTo(3.6, 3.6); g.stroke(); } },
    pipe: { w: 26, h: 50, hues: ['steel', 'yellow', 'red'], draw(g, c) { box(g, -7, -14, 14, 36, 3, c[0], c[1], 3); box(g, -11, -22, 22, 11, 4, c[2], c[1], 3); box(g, -4, -8, 4, 26, 2, c[2]); } },
    light: { w: 32, h: 38, small: true, hues: ['yellow', 'blue', 'pink'], draw(g, c) { box(g, -11, 8, 22, 9, 3, '#8d8bb0', '#33314c', 2.6); shape(g, 'M-12 9 C-18 -24 18 -24 12 9Z', c[0], c[1], 3); shine(g, -4, -6, 3, 6, .3); } },
    box: { w: 70, h: 44, hues: ['red', 'green', 'purple'], draw(g, c) { box(g, -32, -18, 64, 36, 7, c[0], c[1], 3.4); for (const x of [-15, 1, 17]) { g.strokeStyle = c[1]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, -13); g.lineTo(x, 13); g.stroke(); } box(g, -35, -21, 70, 10, 5, c[2], c[1], 3); } },
    roller: { w: 32, h: 32, small: true, hues: ['slate', 'orange', 'blue'], draw(g, c) { circle(g, 0, 0, 14, c[0], c[1], 3); circle(g, 0, 0, 6.5, c[2], c[1], 2); circle(g, 0, -10, 1.6, c[2]); circle(g, 0, 10, 1.6, c[2]); } },
    ball: { w: 32, h: 32, small: true, hues: ['yellow', 'pink', 'blue'], draw(g, c) { circle(g, 0, 0, 14, c[0], c[1], 3); shine(g, -4, -5, 4, 2.6); } },
    puff: { w: 64, h: 64, hues: ['yellow', 'blue', 'pink'], draw(g, c) { circle(g, 0, 0, 30, rows(g, -30, 30, c[2], c[0], c[0]), c[1], 3.6); shine(g, -11, -15, 7, 4); } },
    fin: { w: 40, h: 72, hues: ['red', 'blue', 'green'], draw(g, c) { shape(g, 'M-16 -32 Q18 -14 17 32 Q0 16 -16 18Z', c[0], c[1], 3.4); shape(g, 'M-9 -14 Q6 -2 8 12', null, c[2], 4); } },
    port: { w: 38, h: 38, hues: ['yellow', 'steel', 'orange'], draw(g, c) { circle(g, 0, 0, 16.5, c[0], c[1], 3); circle(g, 0, 0, 10.5, '#9edcff', c[1], 2.4); shape(g, 'M-5 -2 Q-3 -6 1 -6', null, '#fff', 3); } },
    tank: { w: 42, h: 88, hues: ['blue', 'cream', 'purple'], draw(g, c) { shape(g, 'M-9 34 L9 34 L14 43 L-14 43Z', '#8d8bb0', '#33314c', 2.6); box(g, -18, -38, 36, 74, [6, 6, 12, 12], c[0], c[1], 3.4); box(g, -12, -32, 6, 56, 3, c[2]); } },
    cone: { w: 42, h: 38, hues: ['red', 'yellow', 'teal'], draw(g, c) { shape(g, 'M-18 15 Q-14 -10 0 -17 Q14 -10 18 15Z', c[0], c[1], 3.4); shine(g, -6, 2, 3, 7, .3); } },
    hoop: { w: 44, h: 16, hues: ['yellow', 'steel', 'pink'], draw(g, c) { box(g, -20, -6, 40, 12, 6, c[0], c[1], 2.6); box(g, -15, -3, 20, 3, 1.5, c[2]); } },
    antenna: { w: 28, h: 54, hues: ['purple', 'red', 'blue'], draw(g, c) { shape(g, 'M0 24 Q-4 4 2 -8', null, c[1], 6); circle(g, 2, -14, 10.5, c[0], c[1], 3); shine(g, -1, -18, 3, 2); } },
    shoe: { w: 36, h: 24, small: true, hues: ['red', 'blue', 'orange'], draw(g, c) { shape(g, 'M-14 8 L-14 -6 Q-8 -11 -2 -6 Q6 0 13 1 Q17 4 15 8Z', c[0], c[1], 3); box(g, -16, 5, 32, 5.5, 2.5, '#fff', c[1], 2); } },
    dot: { w: 20, h: 20, small: true, hues: ['pink', 'green', 'yellow'], draw(g, c) { circle(g, 0, 0, 7.5, c[0], c[1], 2.4); } },
    feather: { w: 30, h: 66, hues: ['orange', 'green', 'pink'], draw(g, c) { shape(g, 'M0 31 C-22 10 -14 -28 0 -31 C14 -28 22 10 0 31Z', c[0], c[1], 3.2); shape(g, 'M0 28 L0 -14 M0 8 L-6 0 M0 8 L6 0', null, c[2], 3); } },
    key: { w: 56, h: 64, hues: ['steel', 'yellow', 'red'], draw(g, c) { box(g, -5, 0, 10, 30, 3, c[0], c[1], 3); for (const s of [-1, 1]) { oval(g, s * 13, -12, 13, 14, c[0], c[1], 3.2); oval(g, s * 13, -12, 5, 6, '#fff8', c[1], 2.4); } circle(g, 0, -4, 6, c[2], c[1], 2.6); } },
    foot: { w: 44, h: 26, small: true, hues: ['orange', 'red', 'purple'], draw(g, c) { shape(g, 'M-17 9 Q-14 -10 -2 -10 Q8 -9 19 3 Q20 9 14 9 Q9 5 5 9 Q0 5 -4 9Z', c[0], c[1], 3); } },
    tentacle: { w: 34, h: 104, hues: ['purple', 'pink', 'teal'], draw(g, c) { shape(g, 'M-13 -49 L13 -49 C18 -18 14 6 14 20 C16 30 12 48 -2 48 Q-14 46 -13 36 Q-8 42 -3 34 C-10 16 -14 -14 -13 -49Z', c[0], c[1], 3.4); } },
    sucker: { w: 20, h: 20, small: true, hues: ['cream', 'yellow', 'pink'], draw(g, c) { circle(g, 0, 0, 7, c[0], c[1], 2.4); circle(g, 0, 0, 2.6, c[1]); } },
    hat: { w: 76, h: 58, hues: ['slate', 'red', 'green'], draw(g, c) { box(g, -22, -26, 44, 44, [8, 8, 2, 2], c[0], c[1], 3.4); g.fillStyle = '#ffcb45'; g.fillRect(-20.4, 4, 40.8, 10); oval(g, 0, 19, 35, 7.5, c[0], c[1], 3.4); } },
    spike: { w: 48, h: 54, hues: ['orange', 'pink', 'yellow'], draw(g, c) { shape(g, 'M-20 24 Q-16 -6 0 -24 Q16 -6 20 24 Q0 30 -20 24Z', c[0], c[1], 3.4); shape(g, 'M-8 14 Q-6 0 0 -8', null, c[2], 4); } },
    thigh: { w: 42, h: 52, hues: ['green', 'teal', 'purple'], draw(g, c) { shape(g, 'M-16 -22 Q0 -28 16 -22 Q16 4 18 18 Q0 28 -18 18 Q-16 4 -16 -22Z', c[0], c[1], 3.4); shine(g, -7, -8, 3, 8, .1); } },
    toe: { w: 20, h: 22, small: true, hues: ['cream', 'yellow', 'pink'], draw(g, c) { shape(g, 'M-7 -6 Q0 -10 7 -6 Q9 6 0 9 Q-9 6 -7 -6Z', c[0], c[1], 2.5); } },
    blade: { w: 32, h: 80, hues: ['steel', 'yellow', 'red'], draw(g, c) { shape(g, 'M-6 37 L6 37 Q15 0 12 -28 Q0 -44 -12 -28 Q-15 0 -6 37Z', c[0], c[1], 3.4); shape(g, 'M-9 -16 Q0 -12 9 -16', null, c[2], 7); } },
    shell: { w: 136, h: 132, hues: ['purple', 'red', 'teal'], draw(g, c) { circle(g, 0, 0, 63, rows(g, -63, 63, c[2], c[0], c[0]), c[1], 3.8); g.strokeStyle = c[1]; g.lineWidth = 4; g.beginPath(); for (let a = 0; a < 15; a += .2) { const r = 4 + a * 3.7; g[a ? 'lineTo' : 'moveTo'](cos(a + .6) * r, sin(a + .6) * r); } g.stroke(); } },
    stalk: { w: 34, h: 68, hues: ['yellow', 'green', 'pink'], draw(g, c) { g.strokeStyle = c[1]; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 28); g.lineTo(0, -8); g.stroke(); g.strokeStyle = c[0]; g.lineWidth = 6.5; g.stroke(); circle(g, 0, -17, 14, '#fff', c[1], 3); circle(g, 2, -17, 7, INK); circle(g, 4.5, -20, 2.5, '#fff'); } },
    star: { w: 38, h: 38, small: true, hues: ['yellow', 'pink', 'cream'], draw(g, c) { starPath(g, 16); g.fillStyle = c[0]; g.fill(); g.strokeStyle = c[1]; g.lineWidth = 3; g.stroke(); } },
    tub: { w: 82, h: 58, hues: ['red', 'blue', 'yellow'], draw(g, c) { shape(g, 'M-37 -24 L37 -24 L34 24 Q0 32 -34 24Z', c[0], c[1], 3.4); oval(g, 0, -23, 37, 6, '#fff6e6', c[1], 3); } },
    stick: { w: 22, h: 72, hues: ['brown', 'yellow', 'green'], draw(g, c) { box(g, -4, -20, 8, 54, 4, c[0], c[1], 2.8); circle(g, 0, -24, 9, '#fff3dc', c[1], 3); } },
    ear: { w: 48, h: 48, hues: ['brown', 'pink', 'cream'], draw(g, c) { circle(g, 0, 0, 21, c[0], c[1], 3.6); circle(g, 0, 2, 12, c[2]); } },
    limb: { w: 48, h: 78, hues: ['brown', 'pink', 'cream'], draw(g, c) { shape(g, 'M0 -36 C18 -36 20 -14 20 10 C22 30 12 36 0 36 C-12 36 -22 30 -20 10 C-20 -14 -18 -36 0 -36Z', c[0], c[1], 3.6); oval(g, 0, 20, 11, 9, c[2]); for (const x of [-8, 0, 8]) circle(g, x, 7 - (x ? 0 : 2), 2.8, c[2]); } },
    button: { w: 30, h: 30, small: true, hues: ['yellow', 'pink', 'blue'], draw(g, c) { circle(g, 0, 0, 13, c[0], c[1], 3); circle(g, 0, 0, 8.5, c[2]); for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) circle(g, x, y, 1.5, c[1]); } },
    eye: { w: 42, h: 42, small: true, hues: ['slate', 'blue', 'green'], draw(g, c) { circle(g, 0, 0, 18.5, '#fff', c[1], 3.2); circle(g, 2, 1, 10, c[0]); circle(g, 2, 1, 6, INK); circle(g, 5.5, -3, 3.2, '#fff'); } },
    joint: { w: 30, h: 30, small: true, hues: ['yellow', 'red', 'green'], draw(g, c) { circle(g, 0, 0, 13, c[0], c[1], 3.2); circle(g, 0, 0, 5, c[2], c[1], 2.2); } },
    rod: { w: 24, h: 74, hues: ['steel', 'blue', 'orange'], draw(g, c) { box(g, -8, -34, 16, 68, 6, c[0], c[1], 3.2); box(g, -3.5, -26, 4, 50, 2, c[2]); } },
    claw: { w: 52, h: 44, hues: ['red', 'yellow', 'purple'], draw(g, c) { shape(g, 'M0 -18 C26 -18 30 10 14 20 Q12 8 6 4 Q0 0 -6 4 Q-12 8 -14 20 C-30 10 -26 -18 0 -18Z', c[0], c[1], 3.4); shine(g, -11, -8, 6, 3); } },
    // ----- belong to no toy
    gear: { w: 54, h: 54, hues: ['teal', 'orange', 'purple'], draw(g, c) { g.fillStyle = c[0]; g.strokeStyle = c[1]; g.lineWidth = 3.2; g.beginPath(); for (let i = 0; i < 32; i++) { const a = i * TAU / 32, r = i % 4 < 2 ? 25 : 18; g[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } g.closePath(); g.fill(); g.stroke(); circle(g, 0, 0, 7, '#fff6e6', c[1]); } },
    bow: { w: 66, h: 40, hues: ['pink', 'blue', 'green'], draw(g, c) { for (const s of [-1, 1]) shape(g, `M0 0 Q${s * 20} -24 ${s * 29} -14 Q${s * 32} 0 ${s * 29} 14 Q${s * 20} 24 0 0Z`, c[0], c[1]); circle(g, 0, 0, 8, c[2], c[1]); } },
    spring: { w: 36, h: 62, hues: ['steel', 'red', 'blue'], draw(g, c) { for (const [col, w] of [[c[1], 9], [c[0], 4.5]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-12, -25); for (let i = 0; i < 5; i++) { g.lineTo(13, -20 + i * 11); g.lineTo(-13, -14 + i * 11); } g.stroke(); } } },
    flower: { w: 56, h: 56, hues: ['pink', 'blue', 'yellow'], draw(g, c) { for (let i = 0; i < 6; i++) circle(g, cos(i * PI / 3) * 16, sin(i * PI / 3) * 16, 9, c[0], c[1], 3); circle(g, 0, 0, 11, '#fff3b8', c[1]); } },
  };
  const hueOfPart = (kind, item) => HUES[PARTS[kind].hues[(typeof item === 'number' ? item : 0) % 3]];
  // eyes and mouth, 0, 0 in the middle
  function drawFace(g, mood, mouthOnly) {
    const both = f => { f(-17, -1); f(17, 1); }; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 3.4; const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
    if (!mouthOnly) { if (mood === 'sleep') both(x => arc(x, -9, 7, .25, PI - .25)); else if (mood === 'happy') both(x => arc(x, -4, 8, PI + .25, -.25)); else if (mood === 'blink') both(x => { g.beginPath(); g.moveTo(x - 7, -7); g.lineTo(x + 7, -7); g.stroke(); }); else both(x => { circle(g, x, -8, 9.5, '#fff', INK, 2.2); circle(g, x + 1.5, -7.5, 6, INK); circle(g, x + 3.6, -10.5, 2.3, '#fff'); }); }
    g.globalAlpha = .5; for (const s of [-1, 1]) oval(g, s * 30, 6, 7, 4.6, '#ff7f93'); g.globalAlpha = 1; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 3.2;
    if (mood === 'sleep') arc(0, 9, 4, .2, PI - .2); else if (mood === 'happy') { g.beginPath(); g.moveTo(-12, 7); g.quadraticCurveTo(0, 30, 12, 7); g.closePath(); g.fill(); oval(g, 0, 16, 5, 3.2, '#ff8a92'); } else arc(0, 5, 9, .25, PI - .25);
  }
  const art = { item: new Map(), edge: new Map(), face: {}, chip: new Map(), ui: null };
  const facePic = (mood, only) => art.face[mood + !!only] || (art.face[mood + !!only] = pic(90, 60, g => drawFace(g, mood, only), 45, 28, 3));
  function paintItem(g, kind, item) { const P = PARTS[kind]; if (!MADE[kind]) { g.lineCap = g.lineJoin = 'round'; P.draw(g, hueOfPart(kind, item)); return; } MADE[kind].forEach((p, i) => { g.save(); g.transform(...matrix(p)); paintItem(g, p[0], item[i]); g.restore(); }); }
  function itemPic(kind, item) { const key = kind + JSON.stringify(item); let p = art.item.get(key); if (!p) { const P = PARTS[kind], w = P.w + 12, h = P.h + 12; art.item.set(key, p = pic(w, h, g => paintItem(g, kind, item), w / 2, h / 2, lim(360 / max(w, h), 2, 5))); } return p; }
  // the empty outline of a part: pale blue inside, and a white line thick (in the part's own units) round it
  function edgePic(kind, thick, colour = '#ffffff') {
    thick = round(thick * 2) / 2 || .5; const key = kind + thick + colour; let p = art.edge.get(key); if (p) return p; const src = itemPic(kind, plainItem(kind, 0)), res = src.c.width / src.w, pad = thick + 2, w = src.w + pad * 2, h = src.h + pad * 2;
    const solid = canvas(src.c.width, src.c.height), q = solid.getContext('2d'); q.drawImage(src.c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = colour; q.fillRect(0, 0, solid.width, solid.height);
    p = pic(w, h, g => { for (let i = 0; i < 28; i++) g.drawImage(solid, -src.ox + cos(i * TAU / 28) * thick, -src.oy + sin(i * TAU / 28) * thick, src.w, src.h); g.globalCompositeOperation = 'destination-out'; g.drawImage(solid, -src.ox, -src.oy, src.w, src.h); g.globalCompositeOperation = 'source-over'; q.fillStyle = '#5b8dd6'; q.globalCompositeOperation = 'source-in'; q.fillRect(0, 0, solid.width, solid.height); g.drawImage(solid, -src.ox, -src.oy, src.w, src.h); g.globalAlpha = .2; g.drawImage(src.c, -src.ox, -src.oy, src.w, src.h); }, src.ox + pad, src.oy + pad, res); art.edge.set(key, p); return p;
  }
  const FONT = '"Arial Rounded MT Bold", ui-rounded, "Nunito", "Trebuchet MS", system-ui, sans-serif';
  const chipPic = (n, lit) => { const key = n + '/' + !!lit; let p = art.chip.get(key); if (!p) art.chip.set(key, p = pic(36, 36, g => { circle(g, 0, 0, 14, lit ? '#ffd75e' : '#fff8e8', lit ? '#b97d17' : '#7a5a44', 2.6); g.fillStyle = '#54392f'; g.font = `800 19px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 1.4); }, 18, 18, 3)); return p; };

  const COAT = ['#f0705c', '#a63a40', '#ffa48c'], BRASS = ['#f6c557', '#a8741c', '#ffe8a6'];
  function makeUi() {
    const A = {}, P = (name, ...a) => { A[name] = pic(...a); };
    // the machine, standing on the belt at y = 0: 250 wide
    P('machine', 340, 480, g => {
      // funnels and a boiler pipe
      for (const [x, h, w] of [[-62, 388, 34], [58, 372, 40]]) { box(g, x - w / 2, -h, w, 90, 6, '#b7c3d8', '#5d6a86', 4); box(g, x - w / 2 - 8, -h - 12, w + 16, 20, 8, BRASS[0], BRASS[1], 4); box(g, x - w / 2 + 6, -h + 12, 6, 60, 3, '#eaf0fa'); }
      shape(g, 'M-122 36 L-122 -230 Q-118 -322 0 -326 Q118 -322 122 -230 L122 36Z', rows(g, -326, 36, COAT[2], COAT[0], COAT[0], '#dd5b4e'), COAT[1], 5); g.globalAlpha = .1; g.fillStyle = '#400'; g.beginPath(); g.roundRect(70, -290, 48, 322, 20); g.fill(); g.globalAlpha = 1;
      shape(g, 'M-100 -236 Q-96 -296 -40 -306', null, '#ffd3c4', 8);
      box(g, -130, -150, 260, 18, 8, BRASS[0], BRASS[1], 4); for (let x = -112; x < 120; x += 32) circle(g, x, -141, 3.4, BRASS[1]);
      // openings each side for the belt, and the round window
      for (const s of [-1, 1]) { box(g, s * 102 - 26, -88, 52, 92, [20, 20, 4, 4], '#3b2b3f', '#7b2b35', 5); }
      circle(g, 0, -62, 58, BRASS[0], BRASS[1], 4.5); for (let i = 0; i < 8; i++) circle(g, cos(i * PI / 4) * 51, -62 + sin(i * PI / 4) * 51, 3.2, BRASS[1]); circle(g, 0, -62, 44, '#43314f', BRASS[1], 4);
      box(g, -134, 18, 268, 26, 9, '#8d8bb0', '#33314c', 4.5);
      for (const s of [-1, 1]) { circle(g, s * 92, -176, 6, BRASS[0], BRASS[1], 2.6); }
    }, 170, 420);
    P('glass', 100, 100, g => { g.globalAlpha = .16; circle(g, 0, 0, 43, '#bfe9ff'); g.globalAlpha = .5; shape(g, 'M-30 -8 Q-26 -28 -8 -32', null, '#fff', 7); g.globalAlpha = 1; });
    P('flap', 60, 100, g => { for (let i = 0; i < 4; i++) { box(g, -24 + i * 12, 0, 12, 84, [0, 0, 5, 5], i % 2 ? '#ffcb45' : '#4a3a55', '#2c2136', 2); } }, 30, 4);
    for (const [n, c] of [['gear0', BRASS], ['gear1', ['#b7c3d8', '#5d6a86', '#eaf0fa']]]) P(n, 110, 110, g => { g.fillStyle = c[0]; g.strokeStyle = c[1]; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * TAU / 40, r = i % 4 < 2 ? 48 : 38; g[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } g.closePath(); g.fill(); g.stroke(); circle(g, 0, 0, 24, c[2], c[1], 4); for (let i = 0; i < 5; i++) circle(g, cos(i * TAU / 5) * 31, sin(i * TAU / 5) * 31, 4, c[1]); circle(g, 0, 0, 8, c[1]); });
    P('leverBase', 90, 90, g => { box(g, -34, -4, 68, 40, 10, '#5d5b7a', '#33314c', 4); g.beginPath(); g.arc(0, 0, 27, PI, 0); g.fillStyle = '#8d8bb0'; g.fill(); g.strokeStyle = '#33314c'; g.lineWidth = 4; g.stroke(); box(g, -5, -24, 10, 26, 4, '#33314c'); });
    P('leverArm', 80, 190, g => { box(g, -7, -120, 14, 122, 6, '#b7c3d8', '#5d6a86', 4); box(g, -3, -110, 4, 96, 2, '#fff'); circle(g, 0, -132, 29, '#ff5f57', '#9c2734', 4.5); shine(g, -10, -142, 10, 6); circle(g, 0, 0, 10, BRASS[0], BRASS[1], 4); }, 40, 168);
    P('glow', 160, 160, g => { const f = g.createRadialGradient(0, 0, 8, 0, 0, 78); f.addColorStop(0, '#fff2a8'); f.addColorStop(.4, '#ffdf6a99'); f.addColorStop(1, '#ffdf6a00'); g.fillStyle = f; g.fillRect(-80, -80, 160, 160); });
    for (const s of [0, 1]) P('blade' + s, 150, 60, g => { g.scale(1, s ? -1 : 1); shape(g, 'M0 -6 L72 -3 Q74 2 66 5 L0 7Z', '#eaf0fa', '#5d6a86', 3.4); oval(g, -42, 12, 24, 15, null, '#a63a40', 12, .2); oval(g, -42, 12, 24, 15, null, '#ff7566', 6, .2); shape(g, 'M-20 4 L2 0', null, '#a63a40', 12); shape(g, 'M-20 4 L2 0', null, '#ff7566', 6); circle(g, 0, 0, 5, BRASS[0], BRASS[1], 3); }, 72, 30);
    P('hand', 90, 100, g => { shape(g, 'M-12 44 Q-34 20 -27 11 Q-19 3 -9 18 L-9 -30 Q-8 -42 1 -42 Q10 -42 11 -30 L12 -4 Q36 -6 37 14 Q38 36 28 46Z', '#fff', '#4a3550', 4.5); shape(g, 'M12 -2 L12 12 M25 0 L25 12', null, '#4a3550', 3); }, 44, 46);
    P('star', 36, 36, g => { starPath(g, 15); g.fillStyle = '#ffd75e'; g.fill(); }); P('spark', 36, 36, g => { starPath(g, 15, 4, .28); g.fillStyle = '#fff7c8'; g.fill(); });
    P('puff', 60, 60, g => { g.globalAlpha = .9; circle(g, 0, 0, 24, '#ffffff'); g.globalAlpha = .5; circle(g, -6, 6, 15, '#dfe4f2'); }); P('burp', 60, 60, g => { g.globalAlpha = .85; circle(g, 0, 0, 24, '#b5e36a'); circle(g, -7, -5, 9, '#d8f5a0'); });
    P('heart', 40, 40, g => shape(g, 'M0 14 C-26 -4 -12 -20 0 -8 C12 -20 26 -4 0 14Z', '#ff7f9f', '#c2476b', 2.6)); P('note', 36, 46, g => { oval(g, -5, 12, 8, 6, '#6a52a8', null, 0, -.3); shape(g, 'M2 11 L2 -16 Q12 -12 13 -2', null, '#6a52a8', 4); }); P('flame', 40, 56, g => { shape(g, 'M0 26 Q-18 4 -12 -20 L12 -20 Q18 4 0 26Z', '#ffab3d'); shape(g, 'M0 12 Q-9 0 -6 -20 L6 -20 Q9 0 0 12Z', '#fff3a8'); }); P('bubble', 34, 34, g => { g.globalAlpha = .7; circle(g, 0, 0, 13, '#d9f6ff', '#7cc6e8', 2.4); circle(g, -4, -4, 3, '#fff'); });
    for (const [i, c] of ['#ff7566', '#ffcb45', '#58b1f0', '#79cf78', '#b287e8', '#ff97bd'].entries()) P('paper' + i, 18, 18, g => box(g, -6, -4, 12, 8, 2, c));
    P('arrow', 60, 60, g => shape(g, 'M-9 -24 L9 -24 L9 0 L22 0 L0 24 L-22 0 L-9 0Z', '#fff3b8', '#b97d17', 3.6)); P('clip', 40, 30, g => { box(g, -15, -8, 30, 16, 8, null, '#33314c', 9); box(g, -15, -8, 30, 16, 8, null, '#ffd75e', 4.5); });
    return A;
  }

  /* ---------- the workshop: one picture, the same for each machine ---------- */
  function paintRoom(c, L, res, tools) {
    const g = c.getContext('2d'), { W, H } = L, floorY = L.belt + 44, r = random(8); g.setTransform(res, 0, 0, res, 0, 0); g.lineCap = g.lineJoin = 'round';
    g.fillStyle = rows(g, 0, floorY, '#a7dcd3', '#c8ecdf', '#e4f4dc'); g.fillRect(0, 0, W, floorY);
    // boards on the wall
    g.strokeStyle = '#8fcabf88'; g.lineWidth = 2.5; for (let x = 0; x < W; x += W / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, floorY); g.stroke(); }
    // a big round window with hills outside, behind the machine
    const wx = L.mx, wy = 226, wr = 142; circle(g, wx, wy, wr + 11, '#8a5a3c'); circle(g, wx, wy, wr + 7, '#c98d54', '#8a5a3c', 4); g.save(); g.beginPath(); g.arc(wx, wy, wr - 6, 0, TAU); g.clip(); g.fillStyle = rows(g, wy - wr, wy + wr, '#7cc9f2', '#d6f1fb', '#fff3d2'); g.fillRect(wx - wr, wy - wr, wr * 2, wr * 2); circle(g, wx - 84, wy - 66, 22, '#fff2ae'); for (const [x, y, s] of [[30, -96, 1], [-40, -36, .7], [92, -50, .7]]) for (const [a, b, q] of [[-18, 4, 13], [0, -4, 18], [19, 4, 13]]) circle(g, wx + x + a * s, wy + y + b * s, q * s, '#fff'); oval(g, wx - 70, wy + 110, 130, 62, '#a5d98a'); oval(g, wx + 90, wy + 116, 120, 70, '#86c77c'); g.restore(); g.strokeStyle = '#c98d54'; g.lineWidth = 9; g.beginPath(); g.moveTo(wx, wy - wr + 4); g.lineTo(wx, wy + wr - 4); g.moveTo(wx - wr + 4, wy); g.lineTo(wx + wr - 4, wy); g.stroke();
    // the floor
    g.fillStyle = rows(g, floorY, H, '#d8a871', '#c18d5b'); g.fillRect(0, floorY, W, H - floorY); g.strokeStyle = '#a8744788'; g.lineWidth = 2.5; for (let y = floorY, i = 0; y < H; y += 34 + i * 6, i++) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (i % 2) * 120 + 60; x < W; x += 240) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 34 + i * 6); g.stroke(); } } g.fillStyle = '#8d6a4f'; g.fillRect(0, floorY - 10, W, 12);
    // the shelf the parts are on
    const s = L.shelf, rowH = s.h / 4; box(g, s.x - 8, s.y - 10, s.w + 16, s.h + 14, 16, '#8d5b39', '#5f3b28', 4); box(g, s.x, s.y - 2, s.w, s.h - 4, 9, rows(g, s.y, s.y + s.h, '#f2cf9f', '#e6b981')); for (let i = 0; i < 4; i++) { const y = s.y + rowH * (i + 1); g.globalAlpha = .13; g.fillStyle = '#4a2a18'; g.fillRect(s.x, y - rowH, s.w, 13); g.globalAlpha = 1; box(g, s.x - 6, y - 17, s.w + 12, 15, 5, '#b97a4a', '#6d442c', 3); }
    // the bench with its mats
    if (tools) { const b = L.bench; box(g, b.x, b.y, b.w, H - b.y + 30, 18, '#a86f45', '#5f3b28', 4); box(g, b.x, b.y, b.w, 14, 8, '#d79d68', '#5f3b28', 3); for (const [m, fill, line] of [[L.snip, '#ffdcb0', '#cf7d33'], [L.join, '#c9efe6', '#2c8f86']]) { box(g, m.x, m.y, m.w, m.h, 20, fill, line, 4); g.setLineDash([8, 9]); box(g, m.x + 9, m.y + 9, m.w - 18, m.h - 18, 13, null, line + '66', 2.5); g.setLineDash([]); } const j = L.join; for (const k of [0, 1]) box(g, j.x + (k ? j.w / 2 + 14 : 50), j.y + 20, j.w / 2 - 64, j.h - 40, 14, '#ffffff88', '#2c8f8699', 3); g.globalAlpha = .8; g.strokeStyle = '#2c8f86'; g.lineWidth = 7; g.beginPath(); g.moveTo(j.x + j.w / 2 - 8, j.y + j.h / 2); g.lineTo(j.x + j.w / 2 + 8, j.y + j.h / 2); g.moveTo(j.x + j.w / 2, j.y + j.h / 2 - 8); g.lineTo(j.x + j.w / 2, j.y + j.h / 2 + 8); g.stroke(); g.globalAlpha = 1; }
    // the belt's frame
    box(g, L.belt0, L.belt + 20, W - L.belt0 + 20, 16, 4, '#5d5b7a', '#33314c', 3);
    // pictures pinned up where there's room
    for (const [x, y, f] of [[L.bp.x + 60, L.bp.y + 90, 'gear'], [L.bp.x + L.bp.w - 70, L.bp.y + 200, 'flower'], [L.bp.x + 90, L.bp.y + 300, 'star']]) { g.save(); g.translate(x, y); g.rotate((r() - .5) * .3); box(g, -36, -40, 72, 80, 4, '#fffaf0', '#d9c6a4', 2); g.scale(.9, .9); paintItem(g, f, floor(r() * 3)); g.restore(); circle(g, x, y - 34, 4, '#ff7566'); }
  }
  /* ================= starting and stopping ================= */
  const HELP = 20, TAP_MS = 260, TAP_PX = 14, GRAB = 40, BITS = 110;
  const CSS = `
  .toyWorks { position: absolute; inset: 0; overflow: hidden; background: #a7dcd3; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .toyWorks canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  `;
  let st = null;
  function readRecent() { try { const list = JSON.parse(localStorage.getItem('toyRecent') || '[]'); return Array.isArray(list) ? list.filter(n => TOYS[n]) : []; } catch (e) { return []; } }
  function keepRecent(names) { try { localStorage.setItem('toyRecent', JSON.stringify([...readRecent().filter(n => !names.includes(n)), ...names].slice(-6))); } catch (e) {} }

  function start(o) {
    stop();
    if (!document.getElementById('toyWorksCss')) { const c = document.createElement('style'); c.id = 'toyWorksCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'toyWorks'; wrap.innerHTML = '<canvas></canvas>'; o.root.appendChild(wrap); art.ui = art.ui || makeUi();
    const level = lim(round(+o.level || 3), 1, 3), seed = o.seed ?? floor(Math.random() * 1e9), rnd = random(seed), names = (o.toys || pickToys(level, rnd, readRecent())).filter(n => TOYS[n] && TOYS[n].levels[level]), cv = wrap.firstChild;
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), back: canvas(2, 2), level, rnd, names, nth: -1, job: null, stage: 0, mode: 'open', mt: 0, t: 0, todo: [], w: 0, hgt: 0, quality: min(1.5, max(1, devicePixelRatio || 1)), frames: 0, slow: 0, rate: 1, left: 0, topPx: 0,
      cam: 0, pan: null, finger: null, palms: new Set(), flyers: [], ghosts: [], bits: Array.from({ length: BITS }, () => ({ on: false })), nextBit: 0, face: 'idle', faceT: 0, blink: 2, look: [0, 0], shake: 0, belt: 0, turn: 0, lever: 0, bp: 1, ready: false, sent: 0, made: [], toy: null, toys: [], words: {}, idle: 0, quiet: 0, strikes: 0, hint: null, tried: false, jobs: [], nextNote: 3, joinT: 0, snipAt: 0, glowJoin: 0, still: 0 };
    keepRecent(names); if (o.sounds !== false && window.readyNow) for (const k in SOUNDS) s.jobs.push(() => readyNow('toy' + k, SOUNDS[k][0], SOUNDS[k][1]));
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap);
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    fit(s); nextToy(s); draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.todo.length = s.jobs.length = 0;
    s.cv.width = s.cv.height = s.back.width = s.back.height = 0; if (s.plank) s.plank.c.width = 0; art.item.clear(); art.edge.clear();   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  // where everything is, in units
  function plan(w, h, tools) {
    const k = min(w / 1180, h / 780), W = w / k, H = h / k, spare = W - 1180, L = { k, W, H, tools, top: 104 };
    L.shelf = { x: 20, y: 130, w: 364 + spare * .3, h: H - 148 }; L.belt0 = L.shelf.x + L.shelf.w + 16; L.belt = tools ? H - 206 : H - 128; L.ms = tools ? .88 : 1; L.mx = L.belt0 + 46 + 130 * L.ms + spare * .1; L.lever = { x: L.mx + 168 * L.ms, y: L.belt - 86 };
    const x = L.lever.x + 48; L.bp = { x, y: 124, w: W - x - 16, h: L.belt - 156 }; const b = L.bench = { x: L.belt0, y: H - 150, w: W - L.belt0 - 12 }, m = (b.w - 36) / 2; L.snip = { x: b.x + 12, y: H - 128, w: m, h: 116 }; L.join = { x: b.x + 24 + m, y: H - 128, w: m, h: 116 }; return L;
  }
  function fit(s) {
    const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.left = b.left; s.topPx = b.top; const w = round(b.width), h = round(b.height), q = s.quality; if (w === s.w && h === s.hgt && s.cv.width === round(w * q)) return;
    if (w !== s.w || h !== s.hgt) letGo(s); const was = s.L; s.w = w; s.hgt = h; s.cv.width = round(w * q); s.cv.height = round(h * q); const L = s.L = plan(w, h, LEVELS[s.level].tools); s.back.width = round(w * q) + 1; s.back.height = round(h * q); paintRoom(s.back, L, q * L.k, L.tools);
    s.plank = pic(L.W, 40, g => { box(g, 12, 2, L.W - 24, 15, 6, '#c98d54', '#6d442c', 3.5); box(g, 18, 4, L.W - 36, 4, 2, '#eec18a'); for (let x = 90; x < L.W; x += (L.W - 180) / 4) shape(g, `M${x - 9} 17 L${x + 9} 17 L${x} 32Z`, '#8d5b39', '#6d442c', 2.5); }, 0, 0, q * L.k);
    if (was && s.job) { s.cam = s.stage * L.W; if (s.pan) { s.cam = s.pan.to ? L.W : 0; s.pan.from = s.pan.from ? L.W : 0; s.pan.to = s.pan.to ? L.W : 0; } s.job.stages.forEach((T, i) => { fitBlueprint(s, T, i); layShelf(s, T, i, true); for (const p of T.packs) if (p.at === 'snip' || p.at === 'join') { p.anim = null; const m = p.at === 'snip' ? snipSpot(s, p, i) : joinSpot(s, p, i, 0); p.x = m.x; p.y = m.y; p.s = m.s; } }); if (s.toy) s.toy.size = showSize(s, s.toy); }
  }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop); if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16.7; if (s.manual) { s.last = now; return; } if (s.still > 1.5 && !s.finger && !s.jobs.length && gap < 32) return;   // only blinking: half the pictures are enough
    s.last = now; for (let n = s.rate; n > 0 && st === s; n--) move(s, min(gap, 50) / 1000); if (st !== s) return; draw(s); if (s.jobs.length) s.jobs.shift()(); else if (s.still < 1.5) tooSlow(s, gap);
  }
  // most pictures late for two seconds: fewer, bigger dots
  function tooSlow(s, gap) { if (gap > 200) return; s.frames++; if (gap > 24) s.slow++; if (s.frames < 120) return; if (s.slow > 60 && s.quality > .8) { s.quality = max(.75, s.quality - .25); fit(s); } s.frames = s.slow = 0; }
  const after = (s, secs, f) => s.todo.push({ at: s.t + secs, f });

  /* ---------- words and sounds ---------- */
  // one at a time, never cutting one off; the newest waits its turn. much: 1 only if it's quiet, 2 worth waiting for, 3 always
  function word(s, k, much = 2) {
    if (!LINES[k]) return; if (much < 3 && s.t - (s.words[k] ?? -99) < (much === 1 ? 6 : 1.5)) return; if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: s.t }; return; }
    s.words[k] = s.t; const talk = s.talking = { until: s.t + 3 }; s.speak = () => Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .1); });
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 2.8) word(s, n.k, 3); } }
  const noise = random(1), fall = (t, d) => Math.exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = t => min(1, t * 140), SCALE = [0, 2, 4, 5, 7, 9, 11, 12], hiss = () => noise() * 2 - 1;
  const tune = (notes, gap, base, soft) => t => notes.reduce((v, n, i) => { const u = t - i * gap; return u < 0 || n === null ? v : v + .24 * min(1, u * 90) * (tone(base * 2 ** (n / 12), u) + .3 * tone(base * 2 * 2 ** (n / 12), u)) * fall(u, soft); }, 0);
  const SOUNDS = {   // [seconds, wave, volume]
    pick: [.14, t => .4 * on(t) * sin(TAU * (420 * t + 1100 * t * t)) * fall(t, 20), .35], drop: [.2, t => .5 * on(t) * sin(TAU * (190 - 260 * t) * t) * fall(t, 20) + .1 * hiss() * fall(t, 60), .4], belt: [.4, t => .1 * hiss() * sin(PI * t / .4) + .2 * tone(90, t) * sin(PI * t / .4), .3], chew: [.3, t => .4 * sin(TAU * (130 + 60 * sin(TAU * 11 * t)) * t) * sin(PI * t / .3), .3],
    burp: [.62, t => { const f = 105 - 50 * t; return .55 * sin(PI * min(1, t / .62)) ** .6 * (sin(TAU * f * t + 2.6 * sin(TAU * 31 * t)) * (.65 + .35 * tone(23, t)) + .12 * hiss()); }, .62], pfft: [.34, t => .3 * hiss() * (.5 + .5 * tone(34, t)) * sin(PI * t / .34), .42], boing: [.5, t => .4 * on(t) * sin(TAU * (210 * t + 24 * sin(TAU * 9 * t) * fall(t, 5))) * fall(t, 6), .4],
    snip: [.24, t => { const a = t < .09 ? t : t - .11, k = t < .09 ? .3 : 1; return a < 0 ? 0 : k * (.35 * hiss() + .25 * tone(3100, a) + .2 * tone(4700, a)) * fall(a, 46); }, .55], clip: [.3, t => .6 * on(t) * tone(170, t) * fall(t, 26) + (t > .05 ? .3 * (tone(880, t) + tone(1320, t)) * fall(t - .05, 16) : 0), .5],
    clank: [.24, t => .3 * on(t) * (tone(310, t) + .7 * tone(742, t) + .5 * tone(1187, t)) * fall(t, 20) + .16 * hiss() * fall(t, 50), .34], clunk: [.26, t => .6 * on(t) * sin(TAU * (120 - 90 * t) * t) * fall(t, 15) + .15 * hiss() * fall(t, 40), .5], chug: [.2, t => .32 * hiss() * sin(PI * t / .2) ** 2, .36], steam: [.7, t => .2 * hiss() * on(t) * fall(t, 4.5), .34], rumble: [1.1, (() => { let low = 0; return t => { low += (hiss() - low) * .09; return 1.3 * low * sin(PI * t / 1.1); }; })(), .6],
    ready: [.7, tune([0, 4, 7], .1, 523, 5), .5], ding: [1.1, t => .4 * on(t) * (tone(1318, t) + .4 * tone(2637, t) + .2 * tone(3951, t)) * fall(t, 4.5), .42], tada: [1.7, tune([0, 0, 0, 4, 7, 12], .13, 392, 2.6), .6], parade: [3.7, tune([0, 4, 7, 7, 9, 7, 4, null, 2, 5, 9, 9, 7, 5, 4, 0, null, 7, 12], .19, 392, 5), .55],
    honk: [.5, t => (t < .17 || t > .24) ? .28 * (Math.sign(tone(392, t)) * .5 + tone(494, t)) * sin(PI * min(1, (t < .17 ? t / .17 : (t - .24) / .26))) ** .5 : 0, .3], vroom: [1, t => .35 * sin(TAU * (70 + 90 * t) * t + 2 * sin(TAU * 35 * t)) * sin(PI * t) + .08 * hiss() * sin(PI * t), .42], toot: [.8, t => { const u = t < .25 ? t / .25 : t < .33 ? 0 : (t - .33) / .47; return .2 * (tone(523, t) + tone(659, t) + tone(784, t) + .2 * hiss()) * sin(PI * u) ** .5; }, .42], whoosh: [1.3, t => .42 * hiss() * sin(PI * t / 1.3) ** 1.5 * (.7 + .3 * tone(19, t)) + .25 * tone(60 + 30 * t, t) * sin(PI * t / 1.3), .5],
    quack: [.24, t => .36 * Math.sign(sin(TAU * (430 - 420 * t) * t)) * (.5 + .5 * tone(62, t)) * sin(PI * t / .24), .24], roar: [1, t => .6 * sin(PI * t) ** .7 * (sin(TAU * (110 - 30 * t) * t + 3 * sin(TAU * 27 * t)) + .25 * hiss()), .5], whirr: [1, t => .3 * (tone(88, t) * (.5 + .5 * tone(13, t)) + .3 * hiss() * (.5 + .5 * tone(13, t))) * sin(PI * t), .4], tom: [.3, t => .7 * on(t) * sin(TAU * (210 - 260 * min(t, .2)) * t) * fall(t, 13), .5], giggle: [.62, t => { const u = t % .15; return .34 * on(u) * sin(TAU * ((620 + 60 * floor(t / .15)) * u + 1300 * u * u)) * fall(u, 20) * (t < .6 ? 1 : 0); }, .36], beep: [.16, t => .24 * Math.sign(tone(880, t)) * sin(PI * t / .16), .2], boop: [.16, t => .24 * Math.sign(tone(587, t)) * sin(PI * t / .16), .2], bloop: [.26, t => .4 * sin(TAU * (240 * t + 900 * t * t)) * sin(PI * t / .26), .34], stomp: [.35, t => .8 * on(t) * sin(TAU * (80 - 60 * t) * t) * fall(t, 10), .6],
  };
  for (let i = 0; i < 8; i++) { const f = 392 * 2 ** (SCALE[i] / 12); SOUNDS['pop' + i] = [.34, t => .42 * on(t) * (tone(f, t) + .25 * tone(f * 2, t) * fall(t, 10)) * fall(t, 11), .46]; SOUNDS['box' + i] = [1.1, t => .3 * min(1, t * 200) * (tone(f, t) + .16 * tone(f * 2.7, t) * fall(t, 12)) * fall(t, 4) * min(1, (1.1 - t) * 8), .1]; }
  function sound(s, k, loud = 1) { if (s.silent || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('toy' + k, secs, wave, vol * loud); }
  // now and then a few quiet notes
  function music(s) { if (s.mode !== 'build' || s.t < s.nextNote) return; if (!s.tune) { s.tune = 4 + floor(s.rnd() * 4); s.nextNote = s.t + 3 + s.rnd() * 4; return; } s.tune--; s.tuneAt = lim((s.tuneAt ?? 2) + [-2, -1, 1, 1, 2][floor(s.rnd() * 5)], 0, 7); sound(s, 'box' + s.tuneAt); s.nextNote = s.t + (s.rnd() < .3 ? .22 : .44); }

  /* ================= where things are ================= */
  const now = s => s.job.stages[s.stage], offset = (s, i = s.stage) => i * s.L.W;
  // a pack's part: how big it's drawn, and how much room it has
  function cellOf(kind) { const P = PARTS[kind], big = P.w > 112 || P.h > 140, k = big ? min(132 / P.h, 158 / P.w) : min(92 / P.h, 58 / P.w, P.small ? 1.6 : 1.45); return { k, w: max(46, P.w * k + (big ? 4 : 8)), h: max(50, P.h * k) }; }
  const wideOf = (kind, n) => n * cellOf(kind).w + (n > 1 ? 18 : 0);
  /* Every pack has its own place on the shelf and keeps it while it's away. They're as big as lets them all fit on four boards */
  function layShelf(s, T, i, at) {
    const { shelf } = s.L, x0 = offset(s, i) + shelf.x, high = shelf.h / 4, order = T.needs.map(q => q.kind), place = p => (order.indexOf(p.kind) + 1) || 9, list = T.packs.slice().sort((a, b) => place(a) - place(b)), kinds = new Set(list.map(p => p.kind)).size;
    const big = (p, size) => min(size, (high - 34) / cellOf(p.kind).h, (shelf.w - 44) / wideOf(p.kind, sizeOf(p))), wide = (p, size) => wideOf(p.kind, sizeOf(p)) * big(p, size); let size = 1.44, boards;
    for (; size > .4; size -= .04) {
      boards = [[]]; let x = 0, kind = null;
      for (const p of list) { const w = wide(p, size), other = kind !== p.kind && kinds <= 4 && boards.length < 4 && x > shelf.w * .45; if (x && (x + w > shelf.w - 26 || other)) { boards.push([]); x = 0; } boards[boards.length - 1].push(p); x += w + 20; kind = p.kind; }
      if (boards.length <= 4) break;
    }
    const skip = boards.length < 3 ? 1 : 0;
    boards.forEach((board, r) => {
      const gap = (shelf.w - sum(board.map(p => wide(p, size)))) / (board.length + 1); let x = x0 + gap;
      for (const p of board) {
        const w = wide(p, size); p.hs = big(p, size); p.hx = x + w / 2; p.hy = shelf.y + high * (r + skip + 1) - 20 - cellOf(p.kind).h * p.hs / 2; x += w + gap; if (p.at !== 'shelf' || p.held || p.later) continue;
        if (at || p.x === undefined) Object.assign(p, { anim: null, x: p.hx, y: p.hy, s: p.hs, r: 0 }); else if (!p.anim && hypot(p.x - p.hx, p.y - p.hy) > 1) goHome(s, p, .3, 0);
      }
    });
  }
  const mapPoint = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], grow = m => sqrt(abs(m[0] * m[3] - m[1] * m[2]));
  const spotOf = pl => { let [x, y] = [pl.m[4], pl.m[5]]; return pl.up ? mapPoint(pl.up.m, x, y) : [x, y]; }, growOf = pl => grow(pl.m) * (pl.up ? grow(pl.up.m) : 1);
  function roomOf(places) { let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const pl of places) { const P = PARTS[pl.kind]; for (const u of [-.5, .5]) for (const v of [-.5, .5]) { let q = mapPoint(pl.m, P.w * u, P.h * v); if (pl.up) q = mapPoint(pl.up.m, ...q); l = min(l, q[0]); r = max(r, q[0]); t = min(t, q[1]); b = max(b, q[1]); } } return { l, r, t, b }; }
  function fitBlueprint(s, T, i) { const { bp } = s.L, b = roomOf(T.places), card = T.makes ? 92 : 0, w = bp.w - 34 - card, h = bp.h - 112, k = min(w / (b.r - b.l), h / (b.b - b.t), 2.6); T.view = { k, x: offset(s, i) + bp.x + 17 + w / 2 - (b.l + b.r) / 2 * k, y: bp.y + 30 + h / 2 - (b.t + b.b) / 2 * k }; const seen = {}; for (const pl of T.places) { const key = pl.up ? pl.kind + 'up' : pl.kind; pl.k = seen[key] = (seen[key] ?? -1) + 1; if (pl.up) { const j = T.places.filter(q => q.up).map(q => q.up); pl.up.k = [...new Set(j)].indexOf(pl.up); } } }
  const onBlueprint = (T, pl) => { const [x, y] = spotOf(pl); return [T.view.x + x * T.view.k, T.view.y + y * T.view.k]; };
  const snipSpot = (s, p, i = s.stage) => { const m = s.L.snip; return { x: offset(s, i) + m.x + m.w / 2, y: m.y + m.h / 2 + 6, s: min(1.1, (m.w - 40) / wideOf(p.kind, sizeOf(p)), (m.h - 30) / cellOf(p.kind).h) }; };
  const joinSpot = (s, p, i, side) => { const m = s.L.join; return { x: offset(s, i) + m.x + (side === 2 ? m.w / 2 : side ? m.w * .75 - 9 : m.w * .25 + 9), y: m.y + m.h / 2, s: min(1, ((side === 2 ? m.w : m.w / 2) - 72) / wideOf(p.kind, sizeOf(p)), (m.h - 34) / cellOf(p.kind).h) }; };

  /* ---------- moving packs ---------- */
  function glide(s, p, x, y, size, T, { arc = 0, spin = 0, wait = 0, then = null, behind = false } = {}) { p.anim = { t: -wait, T, x0: p.x, y0: p.y, s0: p.s, r0: p.r || 0, x, y, size, arc, spin, then, behind }; }
  const goHome = (s, p, T = .34, arc = 30, more) => glide(s, p, p.hx, p.hy, p.hs, T, { arc, ...more });
  function movePacks(s, dt) { for (const p of [...s.job.stages.flatMap(T => T.packs), ...s.ghosts]) { p.bump = max(0, (p.bump || 0) - dt * 3); const a = p.anim; if (!a) continue; a.t += dt; if (a.t < 0) continue; const u = min(1, a.t / a.T), e = a.arc ? lerp(u, ease(u), .5) : ease(u); p.x = lerp(a.x0, a.x, e); p.y = lerp(a.y0, a.y, e) - sin(PI * u) * a.arc; p.s = lerp(a.s0, a.size, e); p.r = a.r0 * (1 - u) + a.spin * u * TAU; if (u >= 1) { p.anim = null; p.r = 0; p.bump = 1; if (a.then) a.then(); } } }

  /* ================= the game ================= */
  function setMode(s, mode) { s.mode = mode; s.mt = 0; }
  const made = s => s.made.length;
  function nextToy(s) {
    s.nth++; if (s.nth >= s.names.length) { startParade(s); return; }
    const job = s.job = makeJob(s.level, s.names[s.nth], s.rnd, s.nth); s.stage = 0; s.ready = false; s.lever = 0; s.bp = 0; s.toy = null; s.idle = s.quiet = s.strikes = 0; s.hint = null; s.face = 'idle'; s.ghosts.length = s.flyers.length = 0;
    job.stages.forEach((T, i) => { T.packs.forEach(p => { p.landed = 0; }); fitBlueprint(s, T, i); layShelf(s, T, i, true); });
    const two = job.stages.length > 1; s.stage = two ? 1 : 0; s.cam = offset(s); setMode(s, 'open'); word(s, 'toy' + job.name, 3);
    // the parts drop onto the shelf
    job.stages[0].packs.forEach((p, i) => { p.y = -130; p.s *= .8; goHome(s, p, .42, 0, { wait: (two ? 2.2 : .25) + i * .07, then: () => sound(s, 'drop', .5) }); });
    if (two) { after(s, 2.1, () => { if (s.mode === 'open') { s.pan = { from: offset(s, 1), to: 0, t: 0, T: 1.1 }; s.stage = 0; } }); after(s, 3.3, () => { setMode(s, 'build'); word(s, 'part' + job.stages[0].name, 2); }); } else after(s, .9, () => setMode(s, 'build'));
  }
  const progress = s => { s.idle = 0; s.strikes = 0; s.hint = null; };
  function setFace(s, face, secs = .8) { s.face = face; s.faceT = secs; }
  const windowSpot = s => [offset(s) + s.L.mx, s.L.belt - 62 * s.L.ms], mouthSpot = s => [offset(s) + s.L.mx, s.L.belt - 190 * s.L.ms];

  // a pack let go over the machine
  function feed(s, p) {
    const T = now(s), same = T.needs.filter(q => q.kind === p.kind), before = sum(same.map(inNeed)), r = putIn(T, p), n = sizeOf(p), belt = s.L.belt, x = offset(s) + s.L.belt0, high = cellOf(p.kind).h; s.quiet = 0; if (r.no) s.sent++; else progress(s);
    p.landed = 0; p.busy = true; const size = min(p.s, 1); sound(s, 'belt');
    glide(s, p, max(x + 30, min(p.x, x + 34)), belt - high * size / 2 + 8, size, .2, { then: () => glide(s, p, offset(s) + s.L.mx - 30, belt - high * size / 2 + 8, size, .3, { behind: true, then: () => {
      p.hide = true; if (r.no) { sendBack(s, p, r.no); return; } setFace(s, 'chew', .35 + n * .13); sound(s, 'chew');
      const all = same.reduce((a, q) => a + q.n, 0); word(s, all === 1 ? 'part' + p.kind : before ? LINES[`add${before}${n}`] ? `add${before}${n}` : 'n' + (before + n) : 'n' + n, 2);
      p.items.forEach((item, i) => after(s, .1 + i * .15, () => { const pl = T.places.find(q => q.i >= 0 && packAt(T, q) && packAt(T, q)[0] === p && packAt(T, q)[1] === i); const [wx, wy] = windowSpot(s); if (!pl) return; s.flyers.push({ kind: p.kind, item, x0: wx, y0: wy, t: 0, T: .36, to: () => [...onBlueprint(T, pl), growOf(pl) * T.view.k], then: () => { p.landed = i + 1; sound(s, 'pop' + min(7, before + i)); const [a, b] = onBlueprint(T, pl); burst(s, 'spark', a, b, 5, 120, .4, .6); if (p.landed === n) { p.busy = false; if (isFull(T) && T.packs.every(q => q.at !== 'in' || q.landed === sizeOf(q))) getReady(s); } } }); }));
    } }) });
  }
  function getReady(s) { if (s.ready || s.mode !== 'build') return; s.ready = true; s.idle = 0; sound(s, 'ready'); word(s, 'pull', 3); setFace(s, 'glad', 1.2); }
  // what didn't fit comes back out of its mouth
  function sendBack(s, p, why) {
    s.strikes++; setFace(s, why === 'many' ? 'full' : 'no', .5); if (why === 'many') s.swell = 1;
    after(s, why === 'many' ? .5 : .28, () => { const [x, y] = mouthSpot(s); p.hide = false; p.x = x; p.y = y; p.s = .35; setFace(s, 'burp', .7); sound(s, why === 'many' ? 'burp' : 'pfft'); word(s, why, 3); for (let i = 0; i < (why === 'many' ? 9 : 4); i++) bit(s, why === 'many' ? 'burp' : 'puff', x, y, -60 - s.rnd() * 190, -40 - s.rnd() * 120, .9, .4 + s.rnd() * .6); if (why === 'few') s.glowJoin = 3.5; goHome(s, p, .75, 130, { spin: -1, then: () => { p.busy = false; sound(s, 'boing'); } }); });
  }
  function dropPack(s, p, from) {
    const T = now(s), L = s.L, x = p.x - offset(s), y = p.y, n = sizeOf(p); s.quiet = 0;
    if (L.tools && y > L.bench.y - 14 && x > L.belt0 - 20) {
      if (x < (L.snip.x + L.snip.w + L.join.x) / 2) { if (toSnipper(T, p)) { const m = snipSpot(s, p); glide(s, p, m.x, m.y, m.s, .2); sound(s, 'drop'); p.landed = 0; homeless(s, T); s.idle = s.usedTool ? min(s.idle, 8) : 5; return; } sound(s, 'boing'); takeOut(T, p); goHome(s, p, .4, 70); return; }
      const first = T.join, r = toJoiner(T, p); if (r.long) { word(s, 'long', 3); sound(s, 'boing'); goHome(s, p, .5, 110); return; }
      if (r.first) { const m = joinSpot(s, p, s.stage, 0); glide(s, p, m.x, m.y, m.s, .2); sound(s, 'drop'); homeless(s, T); s.idle = s.usedTool ? min(s.idle, 8) : 5; return; }
      const [a, b] = r.from, m = joinSpot(s, r.made, s.stage, 2), c = cellOf(p.kind).w * m.s, na = sizeOf(a), nb = sizeOf(b); a.at = b.at = 'gone'; s.ghosts.push(a, b); s.joinT = 1; const side = joinSpot(s, b, s.stage, 1); Object.assign(r.made, { x: m.x, y: m.y, s: m.s, r: 0, hide: true, busy: true, landed: 0 }); progress(s); s.usedTool = true;
      glide(s, b, side.x, side.y, side.s, .16, { then: () => { for (const [q, dx] of [[a, -nb], [b, na]]) glide(s, q, m.x + dx * c / 2, m.y, m.s, .2); after(s, .2, () => { s.ghosts = s.ghosts.filter(q => q !== a && q !== b); r.made.hide = false; r.made.bump = 1; sound(s, 'clip'); burst(s, 'spark', m.x, m.y, 10, 260, .5, .9); word(s, `add${na}${nb}`, 3); after(s, .55, () => { r.made.busy = false; layShelf(s, T, job0(s, T)); goHome(s, r.made, .5, 120); }); }); } }); return;
    }
    if (x > L.belt0 - 24) { feed(s, p); return; }
    takeOut(T, p); goHome(s, p, .26, 16, { then: () => sound(s, 'drop', .6) });
  }
  const job0 = (s, T) => s.job.stages.indexOf(T);
  // anything the rules have put back on the shelf that isn't there yet
  function homeless(s, T) { for (const q of T.packs) if (q.at === 'shelf' && !q.anim && !q.held && !q.busy && hypot(q.x - q.hx, q.y - q.hy) > 2) goHome(s, q, .45, 80); }
  function snipAt(s, x) {
    const T = now(s), p = T.snip; if (!p || p.anim || p.held) return; const n = sizeOf(p), c = cellOf(p.kind).w * p.s, k = lim(round((x - p.x) / c + n / 2), 1, n - 1), x0 = p.x, y0 = p.y, cutX = x0 + (k - n / 2) * c; s.snipX = cutX; s.snipT = .5; sound(s, 'snip'); const both = cutPack(T, k); progress(s); s.usedTool = true;
    both.forEach((q, i) => { Object.assign(q, { x: x0 + (i ? k / 2 : (k - n) / 2) * c, y: y0, s: p.s, r: 0, landed: 0, busy: true }); glide(s, q, q.x + (i ? 26 : -26), y0, q.s, .22, { arc: 22 }); }); burst(s, 'paper' + floor(s.rnd() * 6), cutX, y0, 8, 190, .5, .8, 500); const [a, b] = [k, n - k].sort(); word(s, LINES[`cut${a}${b}`] ? `cut${a}${b}` : 'snip', 3);
    after(s, .75, () => { both.forEach(q => { q.busy = false; }); layShelf(s, T, job0(s, T)); both.forEach(q => { if (q.at === 'shelf' && !q.held) goHome(s, q, .5, 110); }); });
  }

  /* ---------- the machine running ---------- */
  function pullLever(s) { if (s.mode !== 'build' || !s.ready) return; letGo(s); setMode(s, 'run'); s.hint = null; s.tossing = now(s).places.map(pl => [pl.kind, itemAt(now(s), pl), s.rnd() * TAU, 20 + s.rnd() * 16]); sound(s, 'clunk'); sound(s, 'rumble'); s.out = null; }
  function steamUp(s, big = 1) { const L = s.L, x = offset(s) + L.mx; for (const [dx, dy] of [[-62, 402], [58, 386]]) for (let i = 0; i < 2 * big; i++) bit(s, 'puff', x + dx * L.ms, L.belt - dy * L.ms, (s.rnd() - .5) * 70, -90 - s.rnd() * 90, 1.1, .5 + s.rnd() * .7); }
  function running(s, dt) {
    const T = now(s), was = s.mt - dt, at = t => was < t && s.mt >= t, every = (gap, from, to) => s.mt > from && s.mt < to && floor(was / gap) !== floor(s.mt / gap); s.lever = min(1, s.lever + dt * 5); s.bp = max(0, 1 - s.mt * 2.2); s.face = 'run'; s.faceT = .2;
    if (s.mt < 2.3) { s.shake = 1; if (every(.28, 0, 2.3)) { sound(s, floor(s.mt / .28) % 2 ? 'clank' : 'chug', .9); steamUp(s); } } if (at(1.15)) sound(s, 'rumble'); if (at(2.3)) { s.shake = 0; sound(s, 'ding'); sound(s, 'steam'); steamUp(s, 4); setFace(s, 'glad', 2); }
    if (T.makes) { if (!s.out && s.mt > 2.4) startMaking(s, T); if (s.out) making(s, T, dt); } else if (at(2.4)) rollOut(s, T);
  }
  // level 3: the first part comes out, and then the machine makes the rest without being asked
  function startMaking(s, T) {
    const next = s.job.stages[1], packs = next.packs.filter(p => p.later), item = T.places.map(pl => itemAt(T, pl)), P = PARTS[T.makes.kind], L = s.L, c = cellOf(T.makes.kind), x0 = offset(s) + L.mx + 206 * L.ms, room = offset(s) + L.W - 20 - x0, all = sum(packs.map(p => wideOf(p.kind, sizeOf(p)))) + 24 * packs.length, k = min(1.9, room / all, 190 / c.h); let x = x0 + (room - all * k) / 2 + 12 * k; s.out = { list: [], t: 0, n: 0, next: 0 };
    for (const p of packs) { const w = wideOf(p.kind, sizeOf(p)) * k; p.items = p.items.map(() => item); Object.assign(p, { x: x + w / 2, y: L.belt - c.h * k / 2 + 6, s: k, r: 0, shown: 0, busy: true, out: true }); x += w + 24 * k; for (let i = 0; i < sizeOf(p); i++) s.out.list.push([p, i]); }
  }
  function making(s, T, dt) {
    const o = s.out, L = s.L, all = o.list.length; o.t += dt;
    if (o.n < all && o.t >= o.next) { const [p, i] = o.list[o.n], n = ++o.n, c = cellOf(p.kind); sound(s, 'pop' + min(7, n - 1)); sound(s, 'steam', .5); steamUp(s); s.kick = 1; s.flyers.push({ kind: p.kind, item: p.items[0], x0: offset(s) + L.mx + 90 * L.ms, y0: L.belt - 50, t: 0, T: .42, s0: .3, to: () => [p.x + (i - (sizeOf(p) - 1) / 2) * c.w * p.s, p.y, c.k * p.s], then: () => { p.shown = i + 1; p.bump = .6; } });
      if (n === 1) { word(s, 'part' + p.kind, 3); o.next = o.t + 1.5; } else { if (n > 2 || all === 2) word(s, 'n' + n, 2); o.next = o.t + (all > 4 ? .42 : .7); } if (n === all) o.done = o.t + 1.1; }
    if (o.n === 1 && o.next - o.t < .85 && !o.again) { o.again = true; word(s, 'again', 2); sound(s, 'rumble', .7); } if (o.again && o.n < all) s.shake = .6; else if (o.n === all) s.shake = 0;
    if (o.done && o.t > o.done) {   // on to the next machine
      s.out = null; s.lever = 0; s.ready = false; setMode(s, 'pan'); s.pan = { from: offset(s, 0), to: offset(s, 1), t: 0, T: 1.5 }; s.stage = 1; s.bp = 1; s.idle = 0; sound(s, 'belt'); s.tried = true;
      for (const p of s.job.stages[1].packs) if (p.out) { p.out = false; p.later = false; goHome(s, p, 1.5, 60, { then: () => { p.busy = false; sound(s, 'drop'); } }); } after(s, 1.55, () => { setMode(s, 'build'); progress(s); });
    }
  }
  /* ---------- the toy comes alive ---------- */
  const showSize = (s, toy) => min(1.35, (s.L.W - s.L.mx - 150 * s.L.ms) / (toy.room.r - toy.room.l), (s.L.belt - 130) / -toy.room.t * .8);
  function rollOut(s, T) {
    const places = T.places.map(pl => ({ kind: pl.kind, m: pl.m, up: pl.up, k: pl.k, item: itemAt(T, pl) })), toy = s.toy = { name: s.job.name, places, room: roomOf(places), v: { x: 0, y: 0, get X() { return toy.x + this.x; }, get Y() { return toy.y + this.y; } }, t: 0, spin: 0, whirl: 0, go: 0, mood: 'sleep' }; toy.size = showSize(s, toy); toy.x0 = offset(s) + s.L.mx; toy.home = offset(s) + (s.L.mx + 150 * s.L.ms + s.L.W) / 2; toy.x = toy.x0; toy.y = s.L.belt + 4; setMode(s, 'show'); s.ready = false;
  }
  const SHOW = 6.4, OUT = 1.1;   // all of it, and how long it takes to roll out
  /* What each toy does, for t from 0 to about 4 seconds. v: x, y moved (units), X, Y where that is, r turned, w, h stretched. at(t): true once, at t. */
  const ACTS = {
    robot(v, t, s, at) { v.y = -abs(sin(t * 7)) * 22; v.r = sin(t * 3.5) * .13; v.w = 1 + sin(t * 14) * .04; for (let i = 0; i < 9; i++) if (at(.2 + i * .42)) { sound(s, i % 3 ? 'beep' : 'boop'); bit(s, 'note', v.X + (i % 2 ? 90 : -90), v.Y - 230, (i % 2 ? 50 : -50), -90, 1.1, 1); } },
    car(v, t, s, at) { const W = s.L.W; if (at(.05)) sound(s, 'honk'); if (at(.7)) sound(s, 'vroom'); if (at(1.9)) sound(s, 'vroom'); if (t < .7) { v.x = -ease(t / .7) * 40; v.r = -.03 + sin(t * 60) * .012; v.spin = 30; } else if (t < 1.6) { v.x = -40 + ((t - .7) / .9) ** 2 * W * .8; v.r = -.12; v.spin = 26; } else if (t < 3) { v.x = lerp(-W * 1.1, 0, 1 - (1 - (t - 1.6) / 1.4) ** 2); v.r = -.16 * sin(PI * (t - 1.6) / 1.4); v.spin = 20; } else { v.y = -abs(sin((t - 3) * 6.3)) * 46 * max(0, 1 - (t - 3) / 1.3); v.spin = 3; } if (at(3.1)) sound(s, 'honk'); if (t > .1 && t < 2.8 && s.rnd() < .35) bit(s, 'puff', v.X - 130, v.Y - 16, -80, -30, .6, .6); },
    train(v, t, s, at) { const W = s.L.W; if (at(.1) || at(2.6)) sound(s, 'toot'); v.x = t < 1.7 ? (max(0, t - .3) / 1.4) ** 2 * W * .85 : t < 3.3 ? lerp(-W * 1.1, 0, 1 - (1 - (t - 1.7) / 1.6) ** 2) : 0; v.spin = t < 3.3 ? 12 : 2; v.y = -abs(sin(t * 16)) * 4; for (let i = 0; i < 12; i++) if (at(.25 + i * .3)) { sound(s, 'chug', .8); bit(s, 'puff', v.X + 125 * v.S, v.Y - 165 * v.S, -60, -120, 1.2, .9); } },
    rocket(v, t, s, at) { if (at(.1)) sound(s, 'rumble'); if (at(.9)) sound(s, 'whoosh'); if (at(2.5)) sound(s, 'whoosh', .7); if (t < .9) { v.x = sin(t * 70) * 4; v.h = 1 - .05 * sin(t * 9); } else if (t < 1.9) { v.y = -(((t - .9) / 1) ** 2) * 1000; } else if (t < 2.3) v.y = -1100; else if (t < 3.7) { const u = 1 - (t - 2.3) / 1.4; v.y = -u * u * 800; v.r = sin(t * 9) * .08 * u; } if (at(3.7)) { burst(s, 'puff', v.X, v.Y, 12, 240, .8, 1); sound(s, 'clunk'); } if (t < 1.9 || (t > 2.3 && t < 3.6)) for (let i = 0; i < 2; i++) bit(s, s.rnd() < .7 ? 'flame' : 'puff', v.X + (s.rnd() - .5) * 60, v.Y - 10, (s.rnd() - .5) * 130, 150 + s.rnd() * 150, .45, .9); },
    caterpillar(v, t, s, at) { const c = abs(sin(t * 3)); v.w = 1 - .16 * c; v.h = 1 + .12 * c; v.x = sin(t * 1.55) * 70; for (let i = 0; i < 5; i++) if (at(.4 + i * .75)) { sound(s, 'bloop'); bit(s, 'heart', v.X + 90, v.Y - 170, 20, -80, 1.1, .8); } },
    duck(v, t, s, at) { v.r = sin(t * 9) * .15; v.x = sin(t * 1.57) * 90; v.y = -abs(sin(t * 9)) * 10; for (const a of [.3, .6, 1.7, 2, 3, 3.25, 3.5]) if (at(a)) sound(s, 'quack'); if (at(2)) burst(s, 'paper1', v.X - 80, v.Y - 120, 8, 200, .9, 1, 260); },
    octopus(v, t, s, at) { v.y = -40 - sin(t * 3.2) * 34; v.r = sin(t * 2.2) * .14; v.h = 1 + sin(t * 6.4) * .07; v.w = 1 - sin(t * 6.4) * .05; for (let i = 0; i < 6; i++) if (at(.3 + i * .6)) sound(s, 'bloop'); if (s.rnd() < .22) bit(s, 'bubble', v.X + (s.rnd() - .5) * 220, v.Y - 60, 0, -110, 1.5, .5 + s.rnd() * .8); },
    dinosaur(v, t, s, at) { const step = t * 1.9 % 1; v.y = -sin(PI * min(1, step * 1.3)) * 26; v.x = sin(t * 1.55) * 60; v.r = sin(t * 6) * .04; for (let i = 0; i < 7; i++) if (at(.42 + i * .526)) { sound(s, 'stomp'); s.thud = 1; burst(s, 'puff', v.X, v.Y, 6, 150, .5, .6); } if (at(.1)) sound(s, 'roar'); if (at(2.4)) sound(s, 'roar'); if (t > 2.3 && t < 3.2) v.r = -.2 * sin(PI * (t - 2.3) / .9); },
    helicopter(v, t, s, at) { const up = ease(t / 1) * ease((4.1 - t) / .9); v.whirl = 26; v.y = -up * 150 + sin(t * 5) * 6; v.x = -up * (90 + 100 * sin((t - .5) * 1.9)); v.r = up * cos((t - .5) * 1.9) * -.13; for (let i = 0; i < 5; i++) if (at(i * .85)) sound(s, 'whirr'); if (t < .8 || t > 3.3) if (s.rnd() < .3) bit(s, 'puff', v.X + (s.rnd() - .5) * 160, v.Y, (s.rnd() - .5) * 240, -10, .5, .6); },
    snail(v, t, s, at) { const W = s.L.W; if (t < 1.5) { v.x = t * 14; v.w = 1 + sin(t * 8) * .07; } else if (t < 2.2) v.x = 21 + ((t - 1.5) / .7) ** 2 * W * .7; else if (t < 3.1) v.x = lerp(-W * 1.1, 0, 1 - (1 - (t - 2.2) / .9) ** 3); else v.r = sin((t - 3.1) * 14) * .09 * max(0, 1 - (t - 3.1)); if (at(.3)) sound(s, 'bloop'); if (at(1.5)) { sound(s, 'whoosh'); sound(s, 'giggle'); } if (t > 1.5 && t < 2.9) { v.w = 1.15; v.h = .9; bit(s, 'star', v.X - 120, v.Y - 30 - s.rnd() * 70, -60, 0, .6, .8); } },
    monkey(v, t, s, at) { v.y = -abs(sin(t * 7.5)) * 9; v.r = sin(t * 3.75) * .05; for (let i = 0; i < 17; i++) if (i % 8 !== 7 && at(.15 + i * .21)) { sound(s, 'tom', i % 2 ? .7 : 1); bit(s, 'note', v.X + (i % 2 ? 80 : -80), v.Y - 130, (i % 2 ? 60 : -60), -120, 1, .9); } if (at(3.8)) sound(s, 'giggle'); },
    teddy(v, t, s, at) { v.r = sin(t * 4) * .1; v.y = -abs(sin(t * 4)) * 18; if (at(.3) || at(2.3)) sound(s, 'giggle'); for (let i = 0; i < 8; i++) if (at(.3 + i * .45)) bit(s, 'heart', v.X + (i % 2 ? 80 : -80), v.Y - 200, (i % 2 ? 30 : -30), -90, 1.3, .7 + s.rnd() * .6); },
  };
  function showing(s, dt) {
    const toy = s.toy, L = s.L, v = toy.v, was = s.mt - dt, t = s.mt - OUT, at = a => was - OUT < a && t >= a; s.lever = max(0, s.lever - dt * 3); Object.assign(v, { x: 0, y: 0, r: 0, w: 1, h: 1, spin: 0, whirl: 0, S: toy.size });
    if (s.mt < OUT) { const u = ease(s.mt / OUT); toy.x = lerp(toy.x0, toy.home, u); v.spin = 7; s.beltGo = 1; toy.size2 = lerp(.5, 1, min(1, u * 1.4)); }
    else if (t < 4.3) { if (at(0)) { toy.mood = 'happy'; sound(s, 'tada'); word(s, 'toy' + toy.name, 3); for (const x of [-150, 0, 150]) for (let i = 0; i < 12; i++) bit(s, 'paper' + floor(s.rnd() * 6), toy.x + x, L.belt - 340, (s.rnd() - .5) * 300, -120 - s.rnd() * 160, 2.2, 1, 330); } toy.go = min(1, toy.go + dt * 4); toy.x = toy.home; ACTS[toy.name](v, t, s, at); }
    else {   // up to the parade shelf
      if (at(4.3)) { toy.go = .3; sound(s, 'boing'); toy.up = { x: toy.x, y: toy.y }; } const u = ease((t - 4.3) / .9), p = shelfSpot(s, s.toys.length); toy.x = lerp(toy.up.x, offset(s) + p.x, u); toy.y = lerp(toy.up.y, p.y, u) - sin(PI * u) * 70; v.r = sin(PI * u) * .25; toy.size2 = lerp(1, shelfSize(toy) / toy.size, u);
      if (s.mt > SHOW) { s.toys.push(toy); s.made.push(toy.name); toy.size2 = 1; toy.v = {}; toy.up = null; sound(s, 'ding', .6); burst(s, 'star', offset(s) + p.x, p.y - 40, 9, 160, .7, .8); s.toy = null; nextToy(s); return; }
    }
    toy.spin += v.spin * dt; toy.whirl += v.whirl * dt; toy.t += dt;
  }
  const shelfSize = toy => min(88 / -toy.room.t, 118 / (toy.room.r - toy.room.l)), shelfSpot = (s, i) => ({ x: s.L.W / 2 + (i - (s.names.length - 1) / 2) * 156, y: s.L.top - 4 });
  // the end: they all come down and go past
  function startParade(s) { setMode(s, 'parade'); s.nth = s.names.length - 1; s.hint = null; sound(s, 'parade'); word(s, 'parade', 3); s.toys.forEach(toy => { toy.mood = 'happy'; toy.go = 1; }); }
  function parading(s, dt) {
    const was = s.mt - dt, at = t => was < t && s.mt >= t, { W, H } = s.L; if (at(3.3)) word(s, 'hooray', 2); if (s.mt < 5 && s.rnd() < .3) bit(s, 'paper' + floor(s.rnd() * 6), offset(s) + s.rnd() * W, -20, (s.rnd() - .5) * 60, 60, 3, 1.2, 130);
    s.toys.forEach((toy, i) => { toy.t += dt; toy.spin += dt * 9; toy.whirl += dt * 24; const k = s.toys.length, u = (s.mt - .3) / 5.4, x = lerp(W + 180 + (k - 1) * 330 - i * 330, 0, 0); toy.px = lerp(-200 - i * 330, W + 200 + (k - 1 - i) * 330, u); toy.py = H - 36 - abs(sin(s.mt * 6 + i)) * 20; });
    if (s.mt > 5.8) finish(s);
  }
  function finish(s) { const r = { tries: 1 + s.sent, toys: s.made.slice(), made: s.made.length }, done = s.o.onDone; stop(); if (done) done(r); }

  /* ---------- fingers ----------
     One finger carries a pack; the handlers only note where it is, and it moves in the next picture. Others do nothing while it does, but a finger that
     has only been resting gives way to a new one. */
  function toUnits(s, e) { return [(e.clientX - s.left) / s.L.k + s.cam, (e.clientY - s.topPx) / s.L.k]; }
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    const f = s.finger, [x, y] = toUnits(s, e), t = performance.now(); if (f) { if (f.moved || t - f.at < 400) { s.palms.add(e.pointerId); return; } const id = f.id; letGo(s); s.palms.add(id); }
    s.finger = { id: e.pointerId, x, y, x0: x, y0: y, at: t, moved: false, ...grabbed(s, x, y) }; const p = s.finger.p; s.hint = null; s.quiet = 0; s.still = 0; if (p && !s.finger.wait) lift(s, p, x, y);
  }
  // what's under a finger, or near it
  function grabbed(s, x, y) {
    if (s.mode !== 'build') return {}; const T = now(s), L = s.L, X = x - offset(s), lev = L.lever;
    if (X > lev.x - 46 && X < lev.x + 46 && y > lev.y - 190 && y < lev.y + 70) return { lever: true };
    const m = L.snip; if (T.snip && !T.snip.anim && X > m.x && X < m.x + m.w && y > m.y && y < m.y + m.h) return { p: T.snip, cut: true, wait: true };
    let best = null, near = GRAB + .01; for (const p of T.packs) { if (p.at === 'in' || p.hide || p.busy || p.later) continue; const c = cellOf(p.kind), dx = max(0, abs(x - p.x) - wideOf(p.kind, sizeOf(p)) * p.s / 2), dy = max(0, abs(y - p.y) - c.h * p.s / 2), d = hypot(dx, dy) + hypot(x - p.x, y - p.y) * .002; if (d < near) { near = d; best = p; } } if (best && near < 12) return { p: best };
    let part = null, close = 1; for (const pl of T.places) { const a = packAt(T, pl); if (!a || a[0].busy || a[0].landed < sizeOf(a[0])) continue; const [px, py] = onBlueprint(T, pl), P = PARTS[pl.kind], k = growOf(pl) * T.view.k, d = max(abs(x - px) / max(30, P.w * k / 2 + 8), abs(y - py) / max(30, P.h * k / 2 + 8)) * (.6 + .4 * min(1, P.w * P.h / 9000)); if (d < close && d <= 1) { close = d; part = a[0]; } } if (part) return { p: part, wait: true };
    return best ? { p: best } : {};
  }
  function lift(s, p, x, y) { const T = now(s), f = s.finger; f.from = p.at; f.wait = false; if (p.at === 'in') { p.x = x; p.y = y; p.s = .9; } p.anim = null; p.held = true; p.hide = false; f.ox = p.x - x; f.oy = p.y - y; f.up = 0; if (p.at !== 'shelf') { takeOut(T, p); p.landed = 0; s.ready = false; } sound(s, 'pick'); }
  function onMove(e) { const s = st; if (!s) return; const f = s.finger; if (!f || f.id !== e.pointerId) return; [f.x, f.y] = toUnits(s, e); if (!f.moved && hypot(f.x - f.x0, f.y - f.y0) * s.L.k > TAP_PX) { f.moved = true; if (f.p && f.wait) lift(s, f.p, f.x, f.y); } }
  function onUp(e) {
    const s = st; if (!s) return; if (s.palms.delete(e.pointerId)) return; const f = s.finger; if (!f || f.id !== e.pointerId) return; if (e.type !== 'pointerup') { letGo(s); return; } [f.x, f.y] = toUnits(s, e); s.finger = null; const tap = !f.moved, p = f.p;
    if (f.lever) { if (s.ready) pullLever(s); else { s.lever = .25; sound(s, 'clunk'); setFace(s, 'no', .6); s.flash = 1; } return; }
    if (f.cut && f.wait) { snipAt(s, f.x); return; } if (!p || f.wait) return; p.held = false;
    if (tap && f.from === 'shelf') { goHome(s, p, .25, 34); word(s, 'part' + p.kind, 1); return; }
    // what counts is where the pack is, or the finger if that's further along
    if (!tap) { const x = f.x - offset(s), y = f.y; p.x = f.x + f.ox * .4; p.y = lerp(f.y, p.y, x > s.L.belt0 && y > s.L.bench.y ? 0 : .5); if (x > s.L.belt0 - 24) p.x = max(p.x, offset(s) + s.L.belt0); } dropPack(s, p, f.from);
  }
  // the pack in the hand goes back on the shelf, whatever happened to the finger
  function letGo(s) { const f = s.finger; s.finger = null; s.palms.clear(); if (f && f.p && f.p.held) { f.p.held = false; if (s.job) { takeOut(now(s), f.p); goHome(s, f.p); } } }

  /* ================= moving everything on ================= */
  function bit(s, kind, x, y, vx, vy, life, size, down = 0) { const b = s.bits[s.nextBit]; s.nextBit = (s.nextBit + 1) % BITS; Object.assign(b, { on: true, kind, x, y, vx, vy, life, t: 0, size, down, a: kind[0] === 'p' && kind !== 'puff' ? s.rnd() * TAU : 0, spin: kind.startsWith('paper') ? (s.rnd() - .5) * 12 : kind === 'star' ? 3 : 0 }); }
  const burst = (s, kind, x, y, n, v, life, size, down = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + s.rnd(), q = v * (.5 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * q, sin(a) * q, life * (.7 + s.rnd() * .6), size * (.6 + s.rnd() * .7), down); } };
  function move(s, dt) {
    s.t += dt; s.mt += dt; if (s.speak) { const f = s.speak; s.speak = null; f(); }
    for (let i = 0; i < s.todo.length; i++) if (s.todo[i].at <= s.t) { const { f } = s.todo.splice(i--, 1)[0]; f(); if (st !== s) return; }
    if (s.pan) { const q = s.pan; q.t += dt; s.cam = lerp(q.from, q.to, ease(q.t / q.T)); if (q.t >= q.T) { s.cam = q.to; s.pan = null; } }
    s.beltGo = 0; if (s.mode === 'run') running(s, dt); else if (s.mode === 'show') showing(s, dt); else if (s.mode === 'parade') parading(s, dt); if (st !== s) return;
    if (s.mode === 'open' || s.mode === 'build' || s.mode === 'pan') s.bp = min(1, s.bp + dt * 2.4); if (s.mode === 'build' && !(s.finger && s.finger.lever)) s.lever = max(0, s.lever - dt * 4);
    const f = s.finger; if (f && f.lever && s.mode === 'build') { s.lever = lim((f.y - f.y0) / 150, 0, s.ready ? 1 : .25); if (s.ready && s.lever > .85) pullLever(s); }
    if (f && f.p && f.p.held) { const p = f.p, u = f.up = min(1, f.up + dt * 7), size = max(p.hs || 1, .95) * 1.1; p.x = f.x + f.ox * (1 - u * .6); p.y = f.y + f.oy * (1 - u) - u * 26; p.s += (size - p.s) * min(1, dt * 14); p.r = lim((f.x - (f.lx ?? f.x)) * .012, -.25, .25) * .3 + (p.r || 0) * .7; f.lx = f.x; }
    if (s.job) movePacks(s, dt); for (let i = 0; i < s.flyers.length; i++) { const q = s.flyers[i]; q.t += dt; if (q.t >= q.T) { s.flyers.splice(i--, 1); q.then(); } }
    for (const b of s.bits) if (b.on) { b.t += dt; if (b.t > b.life) { b.on = false; continue; } b.vy += b.down * dt; if (b.kind === 'puff' || b.kind === 'burp') { b.vx *= 1 - 2 * dt; b.vy *= 1 - 1.4 * dt; } else if (b.kind.startsWith('paper')) { b.vx *= 1 - .8 * dt; b.vy = min(b.vy, 210); } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; }
    for (const toy of s.toys) if (s.mode !== 'parade') toy.t += dt; talking(s); music(s);
    for (const k of ['swell', 'kick', 'thud', 'flash', 'joinT', 'glowJoin', 'snipT']) s[k] = max(0, (s[k] || 0) - dt * (k === 'glowJoin' || k === 'snipT' ? 1 : k === 'joinT' ? 2.2 : 2.4)); s.faceT -= dt; if (s.faceT <= 0) s.face = 'idle'; s.blink -= dt; if (s.blink < -.14) s.blink = 1.6 + s.rnd() * 3; if (s.mode === 'run') s.turn += dt * 7; else s.turn += dt * (s.face === 'chew' ? 4 : .25);
    // it looks at what's in the hand, or round the room
    const [ex, ey] = [offset(s) + s.L.mx, s.L.belt - 246 * s.L.ms], to = f ? [f.x - ex, f.y - ey] : s.toy ? [s.toy.x + (s.toy.v.x || 0) - ex, s.toy.y - 80 - ey] : [sin(s.t * .7) * 160, 130], d = hypot(...to) || 1, u = min(1, dt * 9); s.look[0] += (to[0] / d * min(1, d / 90) - s.look[0]) * u; s.look[1] += (to[1] / d * min(1, d / 90) - s.look[1]) * u;
    // help
    if (s.mode === 'build') {
      if (!f) s.quiet += dt; s.idle += dt; if (now(s).packs.some(p => p.at === 'in')) s.tried = true;
      const first = !s.tried && s.nth === 0 && !s.sent, soon = first ? 3.5 : s.strikes > 2 || s.ready ? 6 : 9;
      if (s.o.hint !== false && !s.hint && !f && s.idle > soon && s.quiet > (first ? 1.5 : 2.5)) { const m = nextMove(now(s)), newTool = !s.usedTool && ['snip', 'cut', 'join'].includes(m.do); if ((soon < 9 || newTool || s.idle > HELP) && !(m.pack && (m.pack.busy || m.pack.anim))) s.hint = { m, t: 0 }; }   // sooner for the very first move, the first time a tool is needed, and after a few that came back
      if (s.hint) s.hint.t += dt;
    } else s.hint = null;
    const busy = f || s.mode !== 'build' || s.flyers.length || s.hint || s.ready || s.job.stages.some(T => T.packs.some(p => p.anim || p.busy)) || s.pan; s.still = busy ? 0 : s.still + dt;
  }

  /* ================= drawing ================= */
  function drawPack(s, g, p, shown = sizeOf(p), pale) {
    const n = sizeOf(p), c = cellOf(p.kind), P = PARTS[p.kind], w = n * c.w, hop = 1 + (p.bump ? sin(p.bump * PI) * .07 : 0); g.save(); g.translate(p.x, p.y); if (p.r) g.rotate(p.r); g.scale(p.s * hop, p.s * (2 - hop)); if (pale) g.globalAlpha = pale;
    if (p.held) { g.globalAlpha *= .2; oval(g, 6, c.h / 2 + 24, w / 2, 9, '#3a2014'); g.globalAlpha = pale || 1; }
    if (n > 1 && shown === n) { if (P.small) { box(g, -w / 2 - 8, c.h * -.5 + 2, w + 16, c.h - 4, 15, '#e9c08c', '#8a5a34', 3); box(g, -w / 2 - 2, c.h * -.5 + 8, w + 4, c.h - 16, 11, '#d6a46b'); } else { box(g, -w / 2 - 9, -5, w + 18, 10, 5, '#e3ab68', '#8a5a34', 3); for (const k of [-1, 1]) circle(g, k * (w / 2 + 6), 0, 8.5, '#f0c184', '#8a5a34', 3); } }
    for (let i = 0; i < shown; i++) { const x = (i - (n - 1) / 2) * c.w; put(g, itemPic(p.kind, p.items[i]), x, 0, 0, c.k); if (P.face && !pale) { const [fx, fy, k, only] = P.face; put(g, facePic('sleep', only), x + fx * c.k, fy * c.k, 0, k * c.k); } }
    if (n > 1 && shown === n && !pale) put(g, chipPic(n), w / 2 + 2, c.h / 2 - 4, 0, 1.05); g.restore();
  }
  // one part where it belongs: how: the way it moves, when the toy's alive
  function placePart(g, pl, p, how) { g.save(); if (pl.up) { g.transform(...pl.up.m); if (how) how(g, pl.up.kind, pl.up.k); } g.transform(...pl.m); if (how) how(g, pl.kind, pl.k); g.drawImage(p.c, -p.ox, -p.oy, p.w, p.h); return g; }
  const about = (g, x, y, r) => { g.translate(x, y); g.rotate(r); g.translate(-x, -y); };
  // how a toy's parts move while it's alive. go: how much, 0 to 1
  const livelyParts = (toy, go) => (g, kind, i) => {
    const t = toy.t, side = i % 2 ? 1 : -1; if (kind === 'wheel' || kind === 'roller') g.rotate(toy.spin); else if (kind === 'rotor') g.rotate(toy.whirl * (i ? -1.3 : 1)); else if (!go) return;
    else if (kind === 'arm') about(g, 0, -38, go * (sin(t * 7 + i * PI) * .75 + side * -.5)); else if (kind === 'limb') about(g, 0, -30, go * (i < 2 ? -side * .5 + sin(t * 8 + i * 2) * .5 : sin(t * 8 + i * PI) * .16)); else if (kind === 'leg') about(g, 0, -46, go * sin(t * 5 + i * .9) * .28); else if (kind === 'antenna' || kind === 'stalk') about(g, 0, 24, go * sin(t * 6 + i) * .24); else if (kind === 'feather') about(g, 0, 30, go * sin(t * 9 + i * .5) * .17); else if (kind === 'key') g.scale(cos(t * 5 * go), 1); else if (kind === 'stick') about(g, side * 2, 30, go * -side * (abs(sin(t * 7.5 + i * PI / 2)) * .9 - .3)); else if (kind === 'ear') g.translate(0, go * sin(t * 10 + i * PI) * 4); else if (kind === 'paw') g.translate(0, -go * max(0, sin(t * 10 + i * 2.4)) * 12); else if (kind === 'shoe') g.translate(0, -go * max(0, sin(t * 10 + i * 2.1)) * 8); else if (kind === 'segment' || kind === 'puff') g.translate(0, go * sin(t * 6 - i * 1.1) * 8); else if (kind === 'foot') about(g, -12, 8, -go * max(0, sin(t * 9 + i * PI)) * .5); else if (kind === 'hat') g.translate(0, -go * abs(sin(t * 7)) * 11); else if (kind === 'star' || kind === 'light' || kind === 'port') { const k = 1 + go * sin(t * 9 + i) * .12; g.scale(k, k); } else if (kind === 'drum') g.translate(0, go * max(0, sin(t * 15 + i * PI)) * 3); else if (kind === 'wagon') g.translate(0, -go * abs(sin(t * 9 - i)) * 6); else if (kind === 'spike') g.scale(1, 1 + go * sin(t * 8 - i * .8) * .14); else if (kind === 'pipe') g.scale(1, 1 + go * sin(t * 16 + i) * .07);
  };
  function drawToy(s, g, toy, x, y, size, v = {}) {
    const go = toy.go, how = livelyParts(toy, go), blink = toy.mood === 'happy' && sin(toy.t * 1.3 + toy.room.l) > .5 ? 'open' : toy.mood; g.save(); g.translate(x + (v.x || 0), y + (v.y || 0)); if (v.r) { const m = -toy.room.t * size * .45; about(g, 0, -m * (abs(v.r) > .2 ? 1 : .3), v.r); } g.scale(size * (v.w || 1), size * (v.h || 1));
    for (const pl of toy.places) { placePart(g, pl, itemPic(pl.kind, pl.item), how); const face = PARTS[pl.kind].face; if (face) put(g, facePic(blink, face[3]), face[0], face[1], 0, face[2]); g.restore(); } g.restore();
  }
  function drawBlueprint(s, g, T, i, open) {
    if (open <= 0) return; const b = s.L.bp, x = offset(s, i) + b.x, y = b.y, h = b.h * ease(open), A = art.ui, v = T.view; g.save();
    box(g, x + 5, y + 7, b.w, h, 10, '#2a3a5a33'); g.beginPath(); g.roundRect(x, y, b.w, h, 10); g.fillStyle = '#3f78c9'; g.fill(); g.save(); g.clip();
    g.strokeStyle = '#ffffff1f'; g.lineWidth = 1.5; g.beginPath(); for (let q = 22; q < b.w; q += 30) { g.moveTo(x + q, y); g.lineTo(x + q, y + h); } for (let q = 22; q < b.h; q += 30) { g.moveTo(x, y + q); g.lineTo(x + b.w, y + q); } g.stroke(); g.strokeStyle = '#cfe4ff'; g.lineWidth = 2.5; g.strokeRect(x + 9, y + 9, b.w - 18, b.h - 18);
    g.save(); g.translate(v.x, v.y); g.scale(v.k, v.k); const pulse = s.flash ? .5 + .5 * sin(s.t * 18) : 0;
    for (const pl of T.places) { const a = packAt(T, pl), inIt = a && (pl.i < 0 ? a[0].landed > 0 : a[0].landed > a[1]); if (inIt) { placePart(g, pl, itemPic(pl.kind, itemAt(T, pl))); const f = PARTS[pl.kind].face; if (f) put(g, facePic('sleep', f[3]), f[0], f[1], 0, f[2]); } else { const gold = s.hint && s.hint.m.pack && s.hint.m.do === 'put' && s.hint.m.pack.kind === pl.kind && pl.i >= 0 || (s.mode === 'open' && s.mt > .9 && s.job.stages.length > 1 && pl.kind === s.job.stages[0].name); const p = edgePic(pl.kind, 3 / (v.k * growOf(pl)), gold || pulse > .5 ? '#ffe27a' : '#ffffff'); g.globalAlpha = pl.i < 0 && T.needs[0].kind !== pl.kind ? .5 : 1; placePart(g, pl, p); } g.restore(); g.globalAlpha = 1; }
    g.restore();
    // the bar that whole packs go on
    for (const q of T.needs) { if (!q.whole || q.packs.some(p => p.landed)) continue; const all = T.places.filter(pl => T.needs[pl.need] === q && pl.i >= 0).map(pl => onBlueprint(T, pl)); for (const [c, w] of [['#8a5a34', 15], ['#e3ab68', 9]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); all.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](...p)); g.stroke(); } for (const p of all) circle(g, p[0], p[1], 9, '#f0c184', '#8a5a34', 3); }
    // how many of each, small, along the bottom
    const kinds = [...new Set(T.needs.map(q => q.kind))], gap = (b.w - 30) / kinds.length; kinds.forEach((kind, j) => { const all = T.needs.filter(q => q.kind === kind), n = sum(all.map(q => q.n)), got = sum(all.flatMap(q => q.packs.map(p => p.landed))), P = PARTS[kind], cx = x + 15 + gap * (j + .5), cy = y + b.h - 42, k = min(44 / P.w, 44 / P.h, 1.3); box(g, cx - min(44, gap / 2 - 3), cy - 25, min(88, gap - 6), 50, 14, got >= n ? '#ffffff55' : '#ffffff22'); put(g, itemPic(kind, plainItem(kind, 0)), cx - 15, cy, 0, k); put(g, chipPic(n, got >= n), cx + 23, cy + 3); });
    // at the first machine: what it's for
    if (T.makes) { const N = s.job.stages[1], r = roomOf(N.places), k = min(78 / (r.r - r.l), 78 / (r.b - r.t)), cx = x + b.w - 62, cy = y + 66; box(g, cx - 46, cy - 46, 92, 92, 12, '#2f5fa6', '#cfe4ff', 2.5); g.save(); g.translate(cx - (r.l + r.r) / 2 * k, cy - (r.t + r.b) / 2 * k); g.scale(k, k); for (const pl of N.places) { const sub = pl.kind === T.makes.kind; g.globalAlpha = sub ? 1 : .75; placePart(g, pl, sub ? edgePic(pl.kind, 7, '#ffd75e') : itemPic(pl.kind, pl.item ?? plainItem(pl.kind, 0))); g.restore(); if (sub) { g.globalAlpha = .75 + .25 * sin(s.t * 4); placePart(g, pl, itemPic(pl.kind, plainItem(pl.kind, 0))); g.restore(); } } g.restore(); g.globalAlpha = 1; }
    g.restore(); box(g, x - 8, y - 9, b.w + 16, 17, 8, '#e9f1ff', '#27699f', 3); box(g, x - 8, y + h - 8, b.w + 16, 16, 8, '#e9f1ff', '#27699f', 3); for (const q of [x + 24, x + b.w - 24]) circle(g, q, y, 6, '#ff7566', '#b23a3f', 2.5); g.restore();
  }
  function drawBelt(s, g, i) { const L = s.L, x0 = offset(s, i) + L.belt0, x1 = offset(s, i) + L.W + 1, y = L.belt; g.fillStyle = '#4a4766'; g.beginPath(); g.roundRect(x0, y, x1 - x0, 24, [12, 0, 0, 12]); g.fill(); g.fillStyle = '#6f6b96'; g.fillRect(x0 + 6, y + 2, x1 - x0 - 6, 7); g.strokeStyle = '#ffcb45'; g.lineWidth = 4; g.beginPath(); for (let x = x0 + 14 + s.belt % 44; x < x1 - 8; x += 44) { g.moveTo(x, y + 12); g.lineTo(x + 7, y + 16); g.lineTo(x, y + 20); } g.stroke(); for (let x = x0 + 30; x < x1; x += 74) circle(g, x, y + 29, 7, '#b7c3d8', '#33314c', 2.6); }
  function drawMachine(s, g, i) {
    const L = s.L, A = art.ui, here = i === s.stage, run = here && s.shake, x = offset(s, i) + L.mx, face = here ? s.face : 'idle', jx = run ? sin(s.t * 61) * 4 * s.shake : 0, jy = run ? sin(s.t * 47) * 3 * s.shake : 0, puffed = here ? sin(min(1, s.swell || 0) * PI) * .09 + (s.kick || 0) * .05 : 0, breathe = sin(s.t * 2) * .004;
    for (const [k, dx, dy, z, d] of [[0, -104, -300, .8, 1], [1, 118, -262, .66, -1.25]]) { g.save(); g.translate(x + dx * L.ms, L.belt + dy * L.ms); g.rotate(s.turn * d * (here ? 1 : .2)); g.scale(z, z); put(g, A['gear' + k]); g.restore(); }
    g.save(); g.translate(x + jx, L.belt + 36 * L.ms + jy); g.scale(L.ms * (1 + puffed + (run ? sin(s.t * 23) * .02 : 0)), L.ms * (1 - puffed * .5 + breathe - (run ? sin(s.t * 23) * .02 : 0))); g.translate(0, -36); put(g, A.machine);
    for (const q of [-1, 1]) { const swing = here && (q < 0 ? s.flapIn : s.flapOut) || 0; g.save(); g.translate(q * 102, -84); g.scale(1, 1 - swing * .5); g.transform(1, 0, swing * .5, 1, 0, 0); put(g, A.flap); g.restore(); }
    // what's in it, through the window
    if (here && s.mode === 'run' && s.tossing && s.mt < 2.5) { g.save(); g.beginPath(); g.arc(0, -62, 43, 0, TAU); g.clip(); s.tossing.slice(0, 9).forEach(([kind, item, a, r], j) => { const u = s.mt * 7 + a, P = PARTS[kind]; put(g, itemPic(kind, item), cos(u) * r, -62 + sin(u * 1.3) * r, u * 1.5, 34 / max(P.w, P.h)); }); g.restore(); } else { g.fillStyle = '#ffcf6a'; for (let j = 0; j < 3; j++) { g.globalAlpha = .35 + .3 * sin(s.t * 2 + j * 2); g.beginPath(); g.arc(-18 + j * 18, -62, 5, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    put(g, A.glass, 0, -62);
    for (const q of [-1, 1]) { g.globalAlpha = face === 'run' || (here && s.ready) ? .6 + .4 * sin(s.t * 12 + q * 1.5) : .25; circle(g, q * 92, -176, 5, '#fff6c0'); } g.globalAlpha = 1;
    // its face
    const shut = s.blink < 0 && here || face === 'burp', glad = face === 'glad'; for (const q of [-1, 1]) { const ex = q * 44, ey = -246; if (shut || glad) { g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); if (glad) g.arc(ex, ey + 8, 17, PI + .3, -.3); else if (face === 'burp') { g.moveTo(ex - q * 13, ey - 10); g.lineTo(ex + q * 11, ey); g.lineTo(ex - q * 13, ey + 10); } else g.arc(ex, ey - 6, 17, .3, PI - .3); g.stroke(); } else { const big = face === 'full' ? 1.16 : 1; circle(g, ex, ey, 27 * big, '#fffdf5', COAT[1], 4.5); const lx = here ? s.look[0] * 11 : 0, ly = here ? s.look[1] * 11 : 8, roll = face === 'run' ? s.t * 14 * q : null, px = ex + (roll === null ? lx : cos(roll) * 9), py = ey + (roll === null ? ly : sin(roll) * 9); circle(g, px, py, 13, INK); circle(g, px + 4, py - 5, 4.4, '#fff'); } }
    g.globalAlpha = .5; for (const q of [-1, 1]) oval(g, q * 84, -212, 13, 8, '#ff9a9a'); g.globalAlpha = 1; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 5.5; g.lineCap = 'round'; const my = -196;
    if (face === 'burp') { oval(g, 0, my, 26, 19, INK); oval(g, 0, my + 9, 15, 7, '#ff8a92'); } else if (face === 'full') { for (const q of [-1, 1]) circle(g, q * 30, my, 17, COAT[2], COAT[1], 3.5); g.beginPath(); g.moveTo(-10, my); g.quadraticCurveTo(0, my - 6, 10, my); g.stroke(); } else if (face === 'chew' || face === 'run') { const u = abs(sin(s.t * 15)); box(g, -24, my - 4 - u * 6, 48, 8 + u * 12, 8, INK); g.fillStyle = '#fff'; g.fillRect(-16, my - 3 - u * 6, 13, 4 + u * 2); g.fillRect(3, my - 3 - u * 6, 13, 4 + u * 2); } else if (face === 'no') { g.beginPath(); g.moveTo(-18, my + 2); g.quadraticCurveTo(-9, my - 8, 0, my + 2); g.quadraticCurveTo(9, my + 11, 18, my + 2); g.stroke(); } else if (glad || (here && s.ready)) { g.beginPath(); g.moveTo(-26, my - 7); g.quadraticCurveTo(0, my + 30, 26, my - 7); g.closePath(); g.fill(); oval(g, 0, my + 7, 10, 5, '#ff8a92'); } else { g.beginPath(); g.arc(0, my - 16, 22, .5, PI - .5); g.stroke(); }
    g.restore();
  }
  function drawLever(s, g, i) { const L = s.L, A = art.ui, here = i === s.stage, x = offset(s, i) + L.lever.x, y = L.lever.y, u = here ? s.lever : 0, high = cos(u * 2.5), lit = here && s.ready && s.mode === 'build'; box(g, x - 56, y + 6, 40, 16, 5, '#8d8bb0', '#33314c', 3.5); put(g, A.leverBase, x, y); const ky = y - 126 * high; if (lit) { g.globalAlpha = .7 + .3 * sin(s.t * 6); put(g, A.glow, x, ky, 0, 1.15 + sin(s.t * 6) * .12); g.globalAlpha = 1; } g.lineCap = 'round'; for (const [c, w] of [['#5d6a86', 17], ['#b7c3d8', 10]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, ky); g.stroke(); } circle(g, x, y, 11, BRASS[0], BRASS[1], 4); const r = (high < 0 ? 31 : 27) * (lit ? 1 + sin(s.t * 6) * .07 : 1); circle(g, x, ky, r, lit || u ? '#ff5f57' : '#c98a8a', lit || u ? '#9c2734' : '#8a5a62', 4.5); shine(g, x - 9, ky - 10, 9, 5); if (lit && !s.finger) put(g, A.arrow, x, y - 52 + sin(s.t * 6) * 10, 0, .9); }
  function drawTools(s, g, T, i) {
    const L = s.L, A = art.ui, o = offset(s, i), here = i === s.stage, m = L.snip, p = T.snip, cx = o + m.x + m.w / 2, cy = m.y + m.h / 2, j = L.join, jy = j.y + j.h / 2;
    const scissors = (x, y, r, k, open) => { for (const q of [0, 1]) { g.save(); g.translate(x, y); g.rotate(r + (q ? 1 : -1) * open); g.scale(k, k); put(g, A['blade' + q]); g.restore(); } };
    if (!p && !(s.snipT && here)) scissors(cx + 14, cy, 0, 1.05, .22 + sin(s.t * 1.6) * .05);
    // pushers at each end of the joiner
    const push = here ? sin(min(1, s.joinT) * PI) * 46 : 0, glow = here && s.glowJoin; if (glow) { g.globalAlpha = .5 + .5 * sin(s.t * 9); box(g, o + j.x, j.y, j.w, j.h, 20, null, '#ffcb45', 9); g.globalAlpha = 1; } for (const q of [-1, 1]) { const x = o + (q < 0 ? j.x + 6 : j.x + j.w - 6) - q * push; g.fillStyle = '#5d6a86'; g.fillRect(q < 0 ? o + j.x : x, jy - 7, push + 14, 14); box(g, x - (q < 0 ? -6 : 24), jy - 33, 18, 66, 7, '#ff9c45', '#b55a1c', 3.6); }
  }
  // the scissors over the pack, in front of it
  function drawCuts(s, g, T) {
    const p = T.snip; if (s.snipT) { const u = 1 - s.snipT / .5; for (const q of [0, 1]) { g.save(); g.translate(s.snipX, s.L.snip.y + 30 + u * 30); g.rotate(PI / 2 + (q ? 1 : -1) * .5 * max(0, 1 - u * 3)); g.scale(.8, .8); put(g, art.ui['blade' + q], -40, 0); g.restore(); } } if (!p || p.held || p.anim) return;
    const n = sizeOf(p), c = cellOf(p.kind), h = c.h * p.s / 2 + 8, which = s.hint && s.hint.m.do === 'cut' ? s.hint.m.at : 1 + floor(s.t * .9) % (n - 1); g.lineCap = 'round'; for (let k = 1; k < n; k++) { const x = p.x + (k - n / 2) * c.w * p.s; g.setLineDash([7, 9]); for (const [col, w] of [['#fff', 9], ['#e2483f', 4.5]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, p.y - h); g.lineTo(x, p.y + h); g.stroke(); } g.setLineDash([]); if (k === which) for (const q of [0, 1]) { g.save(); g.translate(x, p.y - h - 2); g.rotate(PI / 2 + (q ? 1 : -1) * (.3 + .16 * sin(s.t * 8))); g.scale(.62, .62); put(g, art.ui['blade' + q], -14, 0); g.restore(); } }
  }
  const handPath = [[0, .0], [.35, 0], [1.35, 1], [1.8, 1]];
  // where the help's hand goes: from, and to if it's a drag
  function guide(s, m) {
    const T = now(s), L = s.L, o = offset(s); if (m.do === 'pull') return { a: [o + L.lever.x, L.lever.y - 126], b: [o + L.lever.x, L.lever.y + 60] }; const p = m.pack, a = [p.x, p.y];
    if (m.do === 'cut') return { a: [p.x + (m.at - sizeOf(p) / 2) * cellOf(p.kind).w * p.s, p.y] }; if (m.do === 'snip') return { a, b: [o + L.snip.x + L.snip.w / 2, L.snip.y + L.snip.h / 2], p }; if (m.do === 'join') return { a, b: [o + L.join.x + L.join.w * (T.join ? .72 : .28), L.join.y + L.join.h / 2], p };
    if (m.do === 'take') { const pl = T.places.find(q => q.i >= 0 && packAt(T, q) && packAt(T, q)[0] === p); return { a: onBlueprint(T, pl), b: [o + L.shelf.x + L.shelf.w / 2, L.shelf.y + L.shelf.h * .45], p }; } return { a, b: [o + L.belt0 + 50, L.belt - 60], p };
  }
  function drawHint(s, g) {
    const h = s.hint; if (!h || s.finger) return; const { a, b, p } = guide(s, h.m), t = h.t % 2.5, u = b ? ease((t - .45) / 1.05) : 0, x = b ? lerp(a[0], b[0], u) : a[0], y = b ? lerp(a[1], b[1], u) : a[1], down = b ? t > .3 && t < 1.7 : t % .9 < .35, fade = min(1, t * 5, (2.5 - t) * 4);
    g.globalAlpha = max(0, fade); if (p && t > .4 && t < 1.8) drawPack(s, g, { ...p, x, y: y - 10, s: .95, r: 0, bump: 0, held: false, hide: false }, sizeOf(p), .55 * fade); g.globalAlpha = max(0, fade); put(g, art.ui.hand, x + 16, y + 34 + (down ? 0 : 12), -.12, down ? .92 : 1.05); g.globalAlpha = 1;
  }
  function draw(s) {
    const g = s.g, L = s.L, q = s.quality * L.k, W = L.W; if (!L || !s.job) return; g.setTransform(1, 0, 0, 1, 0, 0); const thud = s.thud ? sin(s.t * 50) * 5 * s.thud : 0, left = round(s.cam * q); for (let i = floor(s.cam / W - .001) < 0 ? 0 : floor(s.cam / W); i <= s.cam / W + .999 && i < 2; i++) g.drawImage(s.back, round(i * W * q) - left, round(thud * q)); g.lineCap = g.lineJoin = 'round';
    const world = () => g.setTransform(q, 0, 0, q, -s.cam * q, thud * q); if (s.mode === 'run' || s.beltGo || s.mode === 'pan' || s.job.stages[s.stage].packs.some(p => p.anim && p.anim.behind)) s.belt += 2.4; world();
    s.job.stages.forEach((T, i) => {
      const x = offset(s, i); if (x + W < s.cam + 1 || x > s.cam + W - 1) return; const here = i === s.stage; drawBelt(s, g, i); drawBlueprint(s, g, T, i, here ? s.bp : s.mode === 'run' ? 0 : 1); if (L.tools) drawTools(s, g, T, i);
      for (const p of T.packs) if (!p.hide && p.at === 'in' && p.anim && p.anim.behind || p.anim && p.anim.behind && !p.hide) drawPack(s, g, p); if (here && s.toy && s.mode === 'show' && s.mt < OUT) drawToy(s, g, s.toy, s.toy.x, s.toy.y, s.toy.size * (s.toy.size2 || 1), s.toy.v);
      drawMachine(s, g, i); drawLever(s, g, i);
      for (const p of T.packs) { if (p.later) { if (!p.out) { g.save(); g.setLineDash([9, 9]); const w = wideOf(p.kind, sizeOf(p)) * p.hs, h = cellOf(p.kind).h * p.hs; box(g, p.hx - w / 2, p.hy - h / 2, w, h, 14, '#ffffff33', '#8d5b39aa', 3); g.restore(); } continue; } if (p.hide || p.held || p.at === 'in' && !p.anim || p.anim && (p.anim.behind || p.anim.arc > 50)) continue; drawPack(s, g, p); } if (L.tools) drawCuts(s, g, T);
      // the machine that isn't being used is in the dark
      const dark = here ? (s.pan ? 1 - ease(s.pan.t / s.pan.T) : s.mode === 'open' && s.job.stages.length > 1 && s.stage === 1 ? .0 : 0) : s.pan ? ease(s.pan.t / s.pan.T) : 1; if (dark > 0) { g.fillStyle = `rgba(28,26,60,${.5 * dark})`; g.fillRect(x, 0, W, L.H); }
    });
    for (const p of s.ghosts) drawPack(s, g, p); if (s.out || s.mode === 'pan' || s.mode === 'run') for (const p of s.job.stages[1] ? s.job.stages[1].packs : []) if (p.out) drawPack(s, g, p, p.shown);
    // the parade shelf stays where it is
    g.setTransform(q, 0, 0, q, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(s.plank.c, 0, round((L.top - 2) * q)); g.restore();
    s.names.forEach((n, i) => { const p = shelfSpot(s, i), toy = s.toys[i]; if (!toy || s.mode === 'parade') { g.globalAlpha = .55; oval(g, p.x, p.y - 2, 44, 7, '#8d5b39'); g.globalAlpha = 1; starPathAt(g, p.x, p.y - 36, 20 + (i === s.toys.length && s.mode !== 'parade' ? sin(s.t * 3) * 2 : 0)); g.fillStyle = '#ffffff66'; g.fill(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 3; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]); } else drawToy(s, g, toy, p.x, p.y, shelfSize(toy)); });
    world(); for (const f of s.flyers) { const u = ease(f.t / f.T), [x, y, k] = f.to(), x1 = lerp(f.x0, x, u), y1 = lerp(f.y0, y, u) - sin(PI * u) * 50; put(g, itemPic(f.kind, f.item), x1, y1, (1 - u) * 5, lerp(f.s0 || .45, k, u)); }
    for (const T of s.job.stages) for (const p of T.packs) if (!p.hide && !p.held && !p.later && p.anim && !p.anim.behind && p.anim.arc > 50) drawPack(s, g, p); if (s.toy && s.mode === 'show' && s.mt >= OUT) drawToy(s, g, s.toy, s.toy.x, s.toy.y, s.toy.size * (s.toy.size2 || 1), s.toy.v);
    if (s.mode === 'parade') { const x = offset(s), u = ease(s.mt / .5) * ease((6 - s.mt) / .4); g.fillStyle = `rgba(28,26,60,${.35 * u})`; g.fillRect(x, 0, W, L.H); box(g, x - 20, L.H - 62 * u, W + 40, 80, 10, '#e2574c', '#9c2734', 4); g.fillStyle = '#ffcb45'; g.fillRect(x, L.H - 52 * u, W, 6); for (const toy of s.toys) if (toy.px !== undefined) drawToy(s, g, toy, x + toy.px, toy.py, min(1.25, 300 / -toy.room.t, 300 / (toy.room.r - toy.room.l)), { r: sin(s.mt * 6 + toy.px * .004) * .07 }); }
    for (const b of s.bits) if (b.on) { const u = b.t / b.life; g.globalAlpha = min(1, (1 - u) * 2.2); put(g, art.ui[b.kind], b.x, b.y, b.a, b.size * (b.kind === 'puff' || b.kind === 'burp' ? .6 + u * .8 : 1)); } g.globalAlpha = 1;
    if (s.finger && s.finger.p && s.finger.p.held) drawPack(s, g, s.finger.p); drawHint(s, g);
  }
  const starPathAt = (g, x, y, r) => { g.save(); g.translate(x, y); starPath(g, r); g.restore(); };

  /* ---------- for the tests ---------- */
  // what to do next, as places on the screen: { from, to } to drag, { tap }, or { wait }. null once it's over
  function _next() {
    const s = st; if (!s) return null; if (s.mode !== 'build' || s.finger) return { wait: s.mode }; const T = now(s); if (T.packs.some(p => p.anim || p.busy) || s.ghosts.length || s.flyers.length) return { wait: 'moving' }; const m = nextMove(T), to = ([x, y]) => [(x - s.cam) * s.L.k + s.left, y * s.L.k + s.topPx], { a, b } = guide(s, m); if (m.do === 'pull' && !s.ready) return { wait: 'ready' }; return b ? { do: m.do, from: to(a), to: to(b) } : { do: m.do, tap: to(a) };
  }
  const _stepOnly = (ms, unseen) => { const s = st; if (!s) return; s.manual = true; move(s, ms / 1000); if (st === s && !unseen) draw(s); };   // unseen: without a picture, which is quicker
  window.ToyFactory = { start, stop, pause, resume, LINES, _st: () => st, _next, _stepOnly, _wide: p => wideOf(p.kind, sizeOf(p)) * p.hs, _rules };
})();
