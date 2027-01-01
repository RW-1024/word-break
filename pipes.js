/* Connect the pipes. Water fills a long glass pipe along the top of the screen (that's the timer), turns the corner and
   comes down into the top left of a board. It has to run through joined-up pipes to the bottom right corner and out into
   a bath with a duck in it, with no open ends on the way: it goes down every branch, so a spare end leaks.
   Pieces: straight, corner, T, four-way and a cap (closes an end). Each piece on the board is one of
     bolt   four bolts, one in each corner: can't be turned or moved
     turn   on a silver disc: a tap turns it, but it stays on its place
     free   no plate: a tap turns it, and it can be dragged anywhere, or back to the side
   Extras, each on or off: valve, a straight pipe with two flaps that lets water through one way only (coming the other way
   it's pushed shut, so it closes an end like a cap); over, two pipes crossing without mixing; two, a second way out that
   has to have water as well; stars, three places off the shortest way that are worth a star if the water gets to them.
   ball, a ball valve: four pipes meeting at a ball with a channel through it. The piece never turns; a tap turns the ball, so
   either the up and down pipes are joined or the left and right ones are. The other two are closed by the side of the ball:
   water that gets there stops, as it does at a one-way valve that's shut, and doesn't leak. It's bolted down or loose, never
   on a silver disc. The ball always starts the wrong way round, and it's only put where that stops the water getting out.
   Rocks take up a place where nothing can go. A tank (always bolted) takes the water longer to fill.
   Levels: 1 every piece is already in its place, only turned the wrong way; 2 about half of them wait at the side, with a
   few spare, and more rocks; 3 the same with a longer way round, more rocks, bolted Ts and four-ways whose spare ends
   need closing, and bolted decoys that aren't on the way at all.
   Size and water speed are separate from the level. How long the water takes to arrive is worked out from the board:
   TURN seconds for each piece to turn and FETCH for each to bring over, times HEAD for the speed.
   Every board is made up (make) by laying a way through first and then putting the rocks round it, so it can always be done.
   Any way through counts, not just that one (check).
   Colours: orange, not joined to the water; yellow, joined up but this piece has an open end; green, joined up and this
   piece isn't leaking; red, water is coming out of it now.
   A leak isn't the end: the water keeps coming and rises from the bottom of the screen (FLOOD seconds to the top of the
   bath). Pieces can still be turned and moved with water in them. Close the leak and what's on the floor drains away. If
   it gets to the top of the bath, that's too much: a button starts the water again, with the pieces where they are.
   GO can be pressed any time. It sends the water through fast until there's a problem, then it's back to its usual speed.
   What the water does is worked out afresh from the board every frame (flow), and after every change water that's been
   cut off from the start goes (rejoin).
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Pipes.start({ root, level, size, speed, show, hint, valve, over, ball, two, stars, say(text), sfx(kind), burst(el), onDone({ tries, stars }) })
     size: a key of SIZES; speed 1 to 5; show: the colours       Pipes.stop() */
(() => {
  const LINES = { start: 'Pipes!', turn: 'Tap to turn!', pick: 'Pick the pipes!', soon: 'Here comes the water!', ready: 'Press go!', leak: 'Oh no! A leak!', fixed: 'You fixed it!', stuck: 'The water is stuck!', flood: 'Too much water leaked out!', again: 'Try again!', star: 'Star!', three: 'Three stars!', done: 'You did it!' };
  const SIZES = { s: [4, 3], m: [5, 4], l: [6, 5], x: [8, 6] };
  const TURN = 4, FETCH = 9, HEAD = [2.6, 1.8, 1.25, 0.9, 0.6], CELL = [4.5, 3.2, 2.3, 1.6, 1.1], FLOOD = [45, 36, 28, 21, 15], DRAIN = 9;   // seconds
  const TOP = 44, TAP = 14, IDLE = 20000;
  // openings: 1 up, 2 right, 4 down, 8 left. A direction d is 0 to 3 in the same order
  const TYPES = { cap: 1, straight: 5, corner: 3, tee: 7, cross: 15, valve: 5, over: 15, ball: 15 }, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const turned = (m, n) => { for (n = ((n % 4) + 4) % 4; n; n--) m = (m << 1 | m >> 3) & 15; return m; };
  const maskOf = t => turned(TYPES[t.type], t.rot), PLAIN = ['cap', 'straight', 'corner', 'tee', 'cross'];
  // which of a piece's pipes a side belongs to (only a crossing has two: 0 the one on top, 1 the one underneath), the sides
  // water leaves by when it comes in at one, and whether a valve stops it. A valve lets water in at side rot; a ball is open
  // up and down when rot is 0, left and right when it's 1
  const lane = (t, q) => t.type === 'over' ? (q + t.rot) % 2 : 0, shut = (t, from) => t.type === 'valve' ? from !== t.rot % 4 : t.type === 'ball' && from % 2 !== t.rot;
  const outsOf = (t, from) => shut(t, from) ? [] : t.type === 'over' || t.type === 'ball' ? [(from + 2) % 4] : [0, 1, 2, 3].filter(q => q !== from && maskOf(t) & 1 << q);
  const plain = t => t.type === 'cross' || t.type === 'over';   // turning it changes nothing
  const count = m => [1, 2, 4, 8].filter(b => m & b).length;
  const rnd = n => Math.floor(Math.random() * n), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let st = null;

  const CSS = `
  .pp { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(#24506b, #16303f); touch-action: none; user-select: none; -webkit-user-select: none; }
  .pp > svg { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
  .pp .ppSide { position: absolute; border-radius: 18px; background: rgba(255,255,255,.09); box-shadow: inset 0 0 0 2px rgba(255,255,255,.12); }
  .pp .ppSide[hidden] { display: none; }
  .pp .ppT { position: absolute; left: 0; top: 0; transform-origin: 0 0; transition: transform .22s cubic-bezier(.3,1.1,.5,1); z-index: 2; }
  .pp .ppT.held { transition: none; z-index: 20; filter: drop-shadow(0 8px 8px rgba(0,0,0,.4)); }
  .pp .ppT svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; display: block; }
  .pp .ppT .ppP { transition: transform .2s cubic-bezier(.3,1.2,.5,1); --pc: #e58b3a; --pd: #8d4a12; --ps: #ffc48a; }
  .pp .ppT .joined { --pc: #46b768; --pd: #1d6b37; --ps: #a5ecba; }
  .pp .ppT .open { --pc: #ffe13a; --pd: #8a7300; --ps: #fff6b0; }
  .pp .ppT .leaking { --pc: #ef4136; --pd: #7d140d; --ps: #ffa9a2; }
  .pp .flood path { fill: #35b8ff; opacity: .6; }
  .pp .ppAgain { position: absolute; z-index: 30; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 16px; border: 0; border-radius: 50px; padding: 22px 38px 22px 28px; background: #ffb300; color: #3b2a00; font: 800 32px system-ui, sans-serif; box-shadow: 0 7px 0 #b87f00, 0 0 0 100vmax rgba(8,25,38,.45); }
  .pp .ppAgain[hidden] { display: none; }
  .pp .ppAgain svg { width: 54px; height: 54px; position: static; }
  .pp .ppT.wetv .flaps { opacity: 0; }
  .pp .flaps path { fill: #fff; stroke: #c62f2f; stroke-width: 3; stroke-linejoin: round; }
  .pp .ppBall { transform-origin: 50px 50px; transition: transform .28s cubic-bezier(.3,1.2,.5,1); }
  .pp .ppStar { transition: transform .8s cubic-bezier(.4,-.2,.4,1); }
  .pp .ppStar path { fill: #ffd92e; stroke: #b07c00; stroke-width: 5; stroke-linejoin: round; }
  .pp .ppSlot path { fill: rgba(0,0,0,.28); stroke: rgba(255,255,255,.35); stroke-width: 4; stroke-linejoin: round; }
  .pp .ppT.wig { animation: ppWig .5s ease-in-out 3; }
  .pp .ppT.no { animation: ppWig .16s ease-in-out 2; }
  @keyframes ppWig { 25% { translate: -5px 0; } 75% { translate: 5px 0; } }
  .pp .wt { fill: none; stroke: #35b8ff; stroke-width: 22; }
  .pp .ppGlow { fill: rgba(255,235,59,.5); stroke: #ffd400; stroke-width: 4; opacity: 0; }
  .pp .ppGlow.on { animation: ppGlow 1s ease-in-out 3; }
  @keyframes ppGlow { 50% { opacity: 1; } }
  .pp .drop { fill: #6fd0ff; animation: ppDrop .7s ease-out infinite; }
  @keyframes ppDrop { from { transform: none; opacity: 1; } to { transform: translate(var(--x), var(--y)); opacity: 0; } }
  .pp .ppGo { position: absolute; z-index: 6; border: 0; border-radius: 50%; background: #2fae55; color: #fff; font: 800 28px system-ui, sans-serif; box-shadow: 0 6px 0 #1b7337, 0 10px 18px rgba(0,0,0,.35); padding: 0; }
  .pp .ppGo:disabled { background: #6d7f89; color: #b6c2c9; box-shadow: 0 6px 0 #4c5b64; }
  .pp .ppGo.ready { animation: ppGo 1s ease-in-out infinite; }
  @keyframes ppGo { 50% { transform: scale(1.1); } }
  .pp .duck { transition: transform 1.3s ease-out; }
  .pp.done .duck > g { animation: ppBob .8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes ppBob { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg) translateY(-5px); } }
  .pp .bathWater { transition: transform 1.3s ease-out; }
  `;

  /* ---------- making a board ---------- */
  // a way from corner to corner with bends in it: the cheapest one when every place costs something random
  function route(C, R) {
    const n = C * R, w = Array.from({ length: n }, () => 1 + Math.random() * 9), d = Array(n).fill(1e9), from = Array(n).fill(-1), done = Array(n).fill(false); d[0] = w[0];
    for (;;) {
      let i = -1; for (let k = 0; k < n; k++) if (!done[k] && (i < 0 || d[k] < d[i])) i = k;
      if (i < 0) break; done[i] = true;
      for (let q = 0; q < 4; q++) { const c = i % C + DX[q], r = Math.floor(i / C) + DY[q], j = r * C + c; if (c < 0 || r < 0 || c >= C || r >= R) continue; if (d[i] + w[j] < d[j]) { d[j] = d[i] + w[j]; from[j] = i; } }
    }
    const p = []; for (let i = n - 1; i >= 0; i = from[i]) p.unshift(i); return p;
  }
  const dirTo = (C, a, b) => b === a - C ? 0 : b === a + 1 ? 1 : b === a + C ? 2 : 3;
  // extras can fail to fit; try again, and on a small board that won't take them go without
  function make(size, level, x = {}) {
    if (x.ball) for (let i = 0; i < 400; i++) { const b = build(size, level, x, true); if (b) return b; }   // the hardest to fit with the others, so it gets more tries
    for (let i = 0; i < 120; i++) { const b = build(size, level, i < 90 ? x : { ...x, over: i < 100 && x.over, two: false }, i < 60); if (b) return b; }
    return build(size, level, {}, false);
  }
  function build(size, level, x, strict) {
    const [C, R] = SIZES[size] || SIZES.m, n = C * R, big = Object.keys(SIZES).indexOf(size), shortest = C + R - 1;
    const want = shortest + [0, 2, 2 + Math.round(n * 0.12), 2 + Math.round(n * 0.2)][level];
    const path = Array.from({ length: 40 }, () => route(C, R)).sort((a, b) => Math.abs(a.length - want) - Math.abs(b.length - want))[0];
    const m = Array(n).fill(0), join = (a, b) => { const q = dirTo(C, a, b); m[a] |= 1 << q; m[b] |= 1 << (q + 2) % 4; };
    m[0] |= 1; m[n - 1] |= 2; for (let i = 1; i < path.length; i++) join(path[i - 1], path[i]);
    const next = i => [0, 1, 2, 3].map(q => { const c = i % C + DX[q], r = Math.floor(i / C) + DY[q]; return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c; }).filter(j => j >= 0);
    // branches: a loop back to the way itself, or a spare end with a cap on it
    const branches = [0, [0, 1, 2, 3], [1, 2, 3, 4], [2, 3, 4, 6]][level][big];
    for (let b = 0; b < branches; b++) {
      const loops = [], ends = [];
      path.forEach((a, i) => next(a).forEach(j => { const k = path.indexOf(j); if (k > i + 2) loops.push([a, j]); else if (k < 0 && !m[j]) ends.push([a, j]); }));
      const open = loops.filter(([a, j]) => !(m[a] & 1 << dirTo(C, a, j)));
      const four = shuffle(ends).sort((x, y) => (count(m[y[0]]) === 3) - (count(m[x[0]]) === 3));   // a second branch at a T makes a four-way
      if (open.length && (Math.random() < (level === 3 ? 0.25 : 0.5) || !ends.length)) join(...open[rnd(open.length)]);
      else if (ends.length) {
        const [a, j] = b % 2 ? four[0] : shuffle(ends)[0]; join(a, j);
        const on = next(j).filter(k => !m[k]); if (on.length && Math.random() < 0.35) join(j, on[rnd(on.length)]);
      }
    }
    // a way over unused places from what's laid already to one of them
    const reach = (to, not = -1) => {
      if (m[to]) return true; const from = Array(n).fill(-1), seen = new Set(), q = []; for (let i = 0; i < n; i++) if (m[i] && i !== not && !over.has(i) && !balls.has(i)) { q.push(i); seen.add(i); }
      q.sort(() => Math.random() - 0.5);
      while (q.length) { const i = q.shift(); if (i === to) { for (let k = to; from[k] >= 0; k = from[k]) join(from[k], k); return true; } for (const j of shuffle(next(i))) if (!m[j] && !seen.has(j) && j !== keep) { seen.add(j); from[j] = i; q.push(j); } }
      return false;
    };
    let keep = -1; const over = new Set(), exits = [R - 1], valves = new Map(), balls = new Map();
    if (x.two) { const row = rnd(Math.max(1, R - 2)), i = row * C + C - 1; if (!reach(i)) return null; m[i] |= 2; exits.push(row); }
    // a crossing: a straight bit of the way with something going over it to a cap on the far side, or back into the pipes
    if (x.over) {
      for (const p of shuffle(path.slice(1, -1))) {
        if (over.size > (big > 1 ? 1 : 0)) break;
        if (m[p] !== 5 && m[p] !== 10) continue;
        const [a, b] = shuffle(m[p] === 5 ? [p - 1, p + 1] : [p - C, p + C]); if (!next(p).includes(a) || !next(p).includes(b) || over.has(a) || over.has(b) || (m[a] && m[b] && Math.random() < 0.5)) continue;
        keep = b; const ok = reach(a, p); keep = -1; if (!ok) continue;
        join(a, p); join(p, b); over.add(p);
      }
      if (!over.size && strict) return null;
    }
    // ball valves: on a straight bit of the way. Most have a pipe coming to one of the closed sides, some to both, so a ball
    // that's the wrong way round lets that water through instead
    if (x.ball) {
      for (const p of shuffle(path.slice(1, -1))) {
        if (balls.size > (big > 1 ? 1 : 0)) break;
        if (over.has(p) || (m[p] !== 5 && m[p] !== 10)) continue;
        const open = m[p] === 5 ? 0 : 1, sides = shuffle(open ? [p - C, p + C] : [p - 1, p + 1]).filter(a => next(p).includes(a) && !over.has(a) && !balls.has(a));
        balls.set(p, open);
        if (sides.length && Math.random() < 0.75 && reach(sides[0])) { join(sides[0], p); if (sides[1] !== undefined && m[sides[1]] && Math.random() < 0.5) join(sides[1], p); }
      }
      if (!balls.size) return null;
    }
    // valves: on the way, pointing along it, and now and then where a cap would have been, held shut by the water
    if (x.valve) {
      const on = shuffle(path.filter((i, k) => k && k < path.length - 1 && !over.has(i) && !balls.has(i) && (m[i] === 5 || m[i] === 10))).slice(0, big > 1 ? 2 : 1); on.forEach(i => valves.set(i, dirTo(C, i, path[path.indexOf(i) - 1])));
      const ends = shuffle([...m.keys()].filter(i => count(m[i]) === 1)); if (ends.length && Math.random() < 0.6) valves.set(ends[0], ([1, 2, 4, 8].indexOf(m[ends[0]]) + 2) % 4);
      if (!valves.size && strict) return null;
    }
    const tiles = [];
    for (let i = 0; i < n; i++) if (balls.has(i)) tiles.push({ type: 'ball', rot: balls.get(i), right: 15, c: i % C, r: Math.floor(i / C), kind: 'turn', order: path.indexOf(i) });
      else if (m[i] && (over.has(i) || valves.has(i))) { const v = valves.has(i); tiles.push({ type: v ? 'valve' : 'over', rot: v ? valves.get(i) : rnd(2), right: v ? turned(5, valves.get(i)) : 15, c: i % C, r: Math.floor(i / C), kind: 'turn', order: path.indexOf(i) }); }
      else if (m[i]) { const type = PLAIN.find(t => [0, 1, 2, 3].some(k => turned(TYPES[t], k) === m[i])), rot = [0, 1, 2, 3].find(k => turned(TYPES[type], k) === m[i]); tiles.push({ type, rot, right: m[i], c: i % C, r: Math.floor(i / C), kind: 'turn', order: path.indexOf(i) }); }
    const works = check({ C, R, tiles, exits }); if (!works.solved || works.seen.size !== tiles.length) return null;
    for (const t of tiles) if (t.type === 'ball') { t.rot = 1 - t.rot; const wrong = check({ C, R, tiles, exits }); t.rot = 1 - t.rot; if (wrong.solved) return null; }   // it has to matter
    let stars = [];
    if (x.stars) {   // off the shortest way first
      const fit = shuffle(tiles.filter(t => !(t.c === 0 && t.r === 0) && !(t.c === C - 1 && exits.includes(t.r)) && !works.held.has(t))).sort((a, b) => (a.order < 0 ? 0 : 1) - (b.order < 0 ? 0 : 1));
      stars = fit.slice(0, 3).map(t => ({ c: t.c, r: t.r })); if (stars.length < 3) return null;
    }
    // rocks: anywhere that's left, the straight way across first
    const left = shuffle([...m.keys()].filter(i => !m[i])).sort((a, b) => (Math.abs(a % C / (C - 1) - Math.floor(a / C) / (R - 1)) + Math.random() * 0.4) - (Math.abs(b % C / (C - 1) - Math.floor(b / C) / (R - 1)) + Math.random() * 0.4));
    const rocks = left.splice(0, Math.min(left.length, Math.round(n * [0, 0.08, 0.13, 0.17][level]) || 1));
    const spare = [];
    if (level > 1) {
      if (big > 0) { const t = shuffle(tiles.filter(t => t.type === 'straight' && t.order > 1))[0]; if (t) { t.tank = true; t.kind = 'bolt'; } }
      if (level === 3) tiles.forEach(t => { if (t.type === 'tee' || t.type === 'cross') t.kind = 'bolt'; });
      const loose = shuffle(tiles.filter(t => t.kind !== 'bolt')), half = Math.min(loose.length, Math.round(tiles.length / 2));
      loose.slice(0, half).forEach(t => { t.kind = 'free'; t.side = true; });
      loose.slice(half).forEach((t, i) => { t.kind = ['turn', 'bolt', 'turn', 'free'][i % 4]; if (t.type === 'over' && t.kind === 'turn') t.kind = 'bolt'; if (t.type === 'ball' && t.kind === 'bolt') t.kind = 'turn'; });
      for (let i = 0; i < 2 + (big > 1); i++) spare.push({ type: ['straight', 'corner', 'corner', 'cap'][rnd(4)], rot: 0, kind: 'free', side: true });
      if (x.valve) spare.push({ type: 'valve', rot: 0, kind: 'free', side: true });
      // bolted decoys that aren't on the way. Every end faces an empty place, so one that's joined up by mistake can still be capped
      if (level === 3) for (let i = 0; i < 1 + (big > 1); i++) {
        const decoys = [];
        for (const place of left) for (const type of ['tee', 'cross', 'corner', ...(x.valve ? ['valve'] : [])]) for (let rot = 0; rot < 4; rot++) {
          const decoy = { type, rot, c: place % C, r: Math.floor(place / C), kind: 'bolt', lure: true, order: -1 };
          const ends = [0, 1, 2, 3].filter(q => maskOf(decoy) & 1 << q).map(q => [decoy.c + DX[q], decoy.r + DY[q]]);
          if (ends.every(([c, r]) => c >= 0 && r >= 0 && c < C && r < R && left.includes(r * C + c))) decoys.push(decoy);
        }
        if (!decoys.length) break;
        const kinds = [...new Set(decoys.map(d => d.type))], type = kinds[rnd(kinds.length)], fair = decoys.filter(d => d.type === type), decoy = fair[rnd(fair.length)];
        tiles.push(decoy);
        // its own place and the ones its ends face are taken, so a second decoy can't block the first
        const taken = [decoy.r * C + decoy.c, ...[0, 1, 2, 3].filter(q => maskOf(decoy) & 1 << q).map(q => (decoy.r + DY[q]) * C + decoy.c + DX[q])];
        for (const place of taken) left.splice(left.indexOf(place), 1);
      }
    }
    for (const t of tiles) if (!t.lure) t.home0 = { c: t.c, r: t.r, right: t.right, rot: t.type === 'valve' || t.type === 'ball' ? t.rot : -1 };   // one way of doing it (tests use this)
    for (const t of [...tiles, ...spare]) if (t.type === 'ball') t.rot = 1 - t.home0.rot; else if (t.kind !== 'bolt') {
      t.rot += rnd(4);
      if (!t.side && !plain(t) && maskOf(t) === t.right && (t.type !== 'valve' || t.rot % 4 === t.home0.rot)) t.rot++;   // all of them need a turn
      t.rot %= 4;
    }
    return { C, R, exits, stars, tiles: [...tiles, ...spare], rocks: new Set(rocks), need: tiles.filter(t => t.kind !== 'bolt').reduce((a, t) => a + (t.side ? FETCH : plain(t) ? 0 : TURN), 6) };
  }

  /* ---------- drawing ---------- */
  const END = [[50, 0], [100, 50], [50, 100], [0, 50]];
  // the line water takes across a piece, from one side to another
  const across = (a, b) => (a + b) % 2 ? `M${END[a]}A50 50 0 0 ${(a + 1) % 4 === b ? 0 : 1} ${END[b]}` : `M${END[a]}L${END[b]}`;
  const SHAPE = { straight: across(0, 2), corner: across(0, 1), tee: 'M50 0V100M50 50H100', cross: 'M50 0V100M0 50H100', cap: 'M50 0V52', ball: 'M50 0V100M0 50H100', valve: across(0, 2) };
  // a valve's two flaps, water coming from the top: resting (and shut), or pushed open against the sides
  const FLAPS = { shut: '<path d="M31 30V50L50 68Z"/><path d="M69 30V50L50 68Z"/>', open: '<path d="M31 30V50L37 70Z"/><path d="M69 30V50L63 70Z"/>' };
  // the ball in a ball valve, open up and down: a steel ball, the channel through it and a grip on each side pointing the way it's open
  const BALL = '<g class="ppBall"><circle cx="50" cy="50" r="34" fill="url(#ppSilver)" stroke="#3a4750" stroke-width="3"/><path d="M34.5 20A34 34 0 0 1 65.5 20V80A34 34 0 0 1 34.5 80Z" fill="var(--pc)"/><path d="M38 16.3A36 36 0 0 1 62 16.3V83.7A36 36 0 0 1 38 83.7Z" fill="#20323f"/>' + [20, 72].map(x => `<rect x="${x}" y="34" width="8" height="32" rx="4" fill="#fff" stroke="#c62f2f" stroke-width="3"/>`).join('') + '</g>';
  const STAR = 'M50 4L64 35L97 39L72 61L79 95L50 78L21 95L28 61L3 39L36 35Z';
  function pipeSVG(t) {
    if (t.type === 'over') {   // the one underneath, then the one on top with a dark edge round it
      const one = (l, turn) => `<g class="l${l}" transform="rotate(${turn} 50 50)">${l ? '' : '<path d="M50 6V94" stroke="#0f232f" stroke-opacity=".45" stroke-width="58"/>'}${[[45, 'var(--pd)'], [40, 'var(--pc)'], [30, 'var(--ps)', ' opacity=".45"'], [24, '#20323f']].map(([w, c, x]) => `<path d="M50 0V100" fill="none" stroke="${c}" stroke-width="${w}"${x || ''}/>`).join('')}${[0, 180].map(a => `<rect transform="rotate(${a} 50 50)" x="23" y="1" width="54" height="11" rx="3" fill="var(--pc)" stroke="var(--pd)" stroke-width="2.5"/>`).join('')}</g>`;
      return `<svg class="ppP" viewBox="0 0 100 100">${one(1, 90)}${one(0, 0)}</svg>`;
    }
    const d = SHAPE[t.type], line = (w, c, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
    const rims = [0, 1, 2, 3].filter(q => TYPES[t.type] & 1 << q).map(q => `<g transform="rotate(${q * 90} 50 50)"><rect x="23" y="1" width="54" height="11" rx="3" fill="var(--pc)" stroke="var(--pd)" stroke-width="2.5"/></g>`).join('');
    const cap = t.type === 'cap' ? '<circle cx="50" cy="56" r="27" fill="var(--pc)" stroke="var(--pd)" stroke-width="3"/><path d="M50 40V72M34 56H66" stroke="var(--pd)" stroke-width="7" stroke-linecap="round"/>' : '';
    const tank = t.tank ? '<rect x="14" y="20" width="72" height="60" rx="16" fill="var(--pc)" stroke="var(--pd)" stroke-width="3"/><rect x="24" y="29" width="52" height="42" rx="9" fill="#20323f"/>' : '';
    return `<svg class="ppP" viewBox="0 0 100 100">${line(45, 'var(--pd)')}${line(40, 'var(--pc)')}${line(30, 'var(--ps)', 'opacity=".45"')}${line(24, '#20323f')}${t.type === 'ball' ? `<circle cx="50" cy="50" r="40" fill="var(--pc)" stroke="var(--pd)" stroke-width="3"/><path d="M50 12V88M12 50H88" stroke="#20323f" stroke-width="24"/>${BALL}` : ''}${rims}${tank}${cap}${t.type === 'valve' ? `<rect x="21" y="22" width="58" height="56" rx="12" fill="var(--pc)" stroke="var(--pd)" stroke-width="3"/><rect x="31" y="22" width="38" height="56" fill="#20323f"/><g class="flaps">${FLAPS.shut}</g>` : ''}</svg>`;
  }
  const bolt = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#dfe6ea" stroke="#3a4750" stroke-width="2"/><path d="M${x - 4} ${y - 2.5}L${x + 4} ${y + 2.5}" stroke="#3a4750" stroke-width="2.5"/>`;
  const PLATE = {
    bolt: `<svg viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" rx="8" fill="#73838d" stroke="#3f4d56" stroke-width="3"/>${bolt(13, 13)}${bolt(87, 13)}${bolt(13, 87)}${bolt(87, 87)}</svg>`,
    turn: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="url(#ppSilver)" stroke="#8b99a3" stroke-width="2"/><circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/></svg>',
    free: '',
  };
  const ROCK = '<path d="M12 76Q6 52 24 44Q28 20 50 22Q74 16 78 42Q96 50 88 76Q50 90 12 76Z" fill="#8a7f78" stroke="#544b46" stroke-width="4"/><path d="M26 48Q32 30 48 31M58 34Q68 36 69 46" fill="none" stroke="#bdb3ab" stroke-width="5" stroke-linecap="round"/><path d="M40 60L48 70L44 78M70 58L64 66" fill="none" stroke="#544b46" stroke-width="3" stroke-linecap="round"/>';
  const DUCK = '<g class="duck"><g><path d="M12 58Q8 34 30 42Q46 48 52 40Q38 12 62 8Q86 8 82 34Q92 50 80 64Q64 78 34 74Q16 72 12 58Z" fill="#ffd83b" stroke="#c99500" stroke-width="3"/><path d="M82 24L98 28L82 36Z" fill="#ff8a2b" stroke="#c25a00" stroke-width="2"/><circle cx="70" cy="22" r="4" fill="#222"/><path d="M28 54Q42 66 56 54" fill="none" stroke="#c99500" stroke-width="3" stroke-linecap="round"/></g></g>';

  function start(o) {
    stop();
    if (!document.getElementById('ppCss')) { const c = document.createElement('style'); c.id = 'ppCss'; c.textContent = CSS; document.head.appendChild(c); }
    const level = clamp(+o.level || 1, 1, 3), speed = clamp(+o.speed || 2, 1, 5) - 1, wrap = document.createElement('div'); wrap.className = 'pp'; o.root.appendChild(wrap);
    wrap.innerHTML = '<svg class="ppBack"></svg><div class="ppSide" hidden></div><svg class="ppWater" style="z-index:4"></svg><button class="ppGo" aria-label="Turn the water on">GO</button><button class="ppAgain" hidden><svg viewBox="0 0 48 48" fill="none" stroke="#3b2a00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M39 24a15 15 0 1 1-5-11M35 4v10H25"/></svg>Start again</button>';
    const b = make(o.size in SIZES ? o.size : 'm', level, level > 1 ? o : {});
    const s = st = { o, level, speed, wrap, ...b, go: wrap.querySelector('.ppGo'), side: wrap.querySelector('.ppSide'), drags: new Map(), wet: [], reached: new Set(), flood: 0, leaks: [], head: 0, headSecs: Math.max(12, b.need * HEAD[speed]), fast: false, mode: 'wait', tries: 1, last: Date.now(), z: 0 };
    s.sideSlots = s.tiles.filter(t => t.kind === 'free').length;
    let slot = 0; for (const t of shuffle(s.tiles)) if (t.side) t.slot = slot++;
    for (const t of s.tiles) {
      t.el = document.createElement('div'); t.el.className = 'ppT'; t.got = new Set(); t.el.innerHTML = PLATE[t.type === 'ball' && t.kind === 'turn' ? 'bolt' : t.kind] + pipeSVG(t); t.pipe = t.el.querySelector('.ppP'); t.turns = t.el.querySelector('.ppBall') || t.pipe; t.spin = t.rot * 90; wrap.appendChild(t.el);
    }
    layout(s); look(s);
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st !== s) return; for (const d of s.drags.values()) if (d.held) back(s, d); s.drags.clear(); layout(s); }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => down(s, e)); wrap.addEventListener('pointermove', e => move(s, e));
    wrap.addEventListener('pointerup', e => up(s, e)); wrap.addEventListener('pointercancel', e => up(s, e));
    // on the finger lifting, not on a click: the browser drops the click when a tap comes soon after a drag or wobbles
    s.go.addEventListener('pointerup', e => { const q = s.go.getBoundingClientRect(); if (!s.go.disabled && e.clientX > q.left - 20 && e.clientX < q.right + 20 && e.clientY > q.top - 20 && e.clientY < q.bottom + 20) turnOn(s); });
    s.again = wrap.querySelector('.ppAgain'); s.again.addEventListener('pointerup', () => restart(s));
    (async () => {
      await Promise.race([o.say(LINES.start), sleep(2500)]); if (st !== s) return;
      s.mode = 'run'; look(s); s.t = performance.now(); s.raf = requestAnimationFrame(() => tick(s));
      o.say(level === 1 ? LINES.turn : LINES.pick);
    })();
  }

  /* ---------- sizes: everything is worked out again if the screen changes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const { C, R } = s, wide = W >= H, tray = s.level > 1, sw = tray && wide ? clamp(W * 0.23, 150, 330) : 0, sh = tray && !wide ? H * 0.24 : 0, right = s.exits.length > 1 ? 1.75 : 1.65;
    const x0 = sw ? sw + 28 : 14, u = s.u = Math.floor(Math.min((W - x0 - 14) / (C + right), (H - TOP - sh - 12) / (R + 1.2), 190));
    const gx = s.gx = Math.round(x0 + (W - x0 - 14 - u * (C + right)) / 2), gy = s.gy = Math.round(TOP + u * 0.8 + Math.max(0, (H - TOP - sh - 12 - u * (R + 1.2)) / 2));
    s.side.hidden = !tray; s.bar = sw ? { x: 14, y: TOP + 4, w: sw, h: H - TOP - 18 } : { x: 14, y: H - sh, w: W - 28, h: sh - 12 };
    Object.assign(s.side.style, { left: s.bar.x + 'px', top: s.bar.y + 'px', width: s.bar.w + 'px', height: s.bar.h + 'px' });
    let best = null; const n = Math.max(1, s.sideSlots), top = s.stars.length ? 56 : 0;   // top: room for the stars
    const bh = s.bar.h - top;
    for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), q = Math.min(s.bar.w / c, bh / r); if (!best || q > best.q) best = { c, r, q }; }
    s.mini = Math.min(1, best.q / u / 1.14); s.slotAt = i => ({ x: s.bar.x + (i % best.c + 0.5) * s.bar.w / best.c, y: s.bar.y + top + (Math.floor(i / best.c) + 0.5) * bh / best.r });
    s.starAt = i => ({ x: s.bar.x + s.bar.w / 2 + (i - 1) * 50, y: s.bar.y + 32 });
    // the board, its rocks, the long pipe along the top (right to left, then down) and the way out to the bath
    const k = u / 100, xr = gx + (C + 1.05) * u, ty = gy - u * 0.48, x1 = gx + u / 2, q = u * 0.3, ey = gy + (R - 0.5) * u, ex = gx + C * u;
    s.inPath = `M${xr - 5 * k} ${ty}H${x1 + q}Q${x1} ${ty} ${x1} ${ty + q}V${gy}`; s.outPath = `M${ex} ${ey}H${ex + u * (s.exits[1] === undefined ? 0.5 : 0.3)}${s.exits[1] === undefined ? `Q${ex + u * 0.8} ${ey} ${ex + u * 0.8} ${ey + q}` : `Q${ex + u * 0.6} ${ey} ${ex + u * 0.6} ${ey + q}`}V${ey + u * 0.42}`;
    const e2 = gy + (s.exits[1] + 0.5) * u, out2 = s.exits[1] === undefined ? '' : `M${ex} ${e2}H${ex + u * 0.9}Q${ex + u * 1.2} ${e2} ${ex + u * 1.2} ${e2 + q}V${ey + u * 0.42}`;
    const pipe = d => [[45, '#33444f'], [40, '#9fb0bb'], [30, '#cfdae0'], [24, '#20323f']].map(([w, c]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * k}"/>`).join('');
    let cells = ''; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cells += `<g transform="translate(${gx + c * u} ${gy + r * u}) scale(${k})"><rect x="2" y="2" width="96" height="96" rx="8" fill="${(c + r) % 2 ? '#dcebe4' : '#cfe3da'}"/>${s.rocks.has(r * C + c) ? ROCK : ''}</g>`;
    const back = s.wrap.querySelector('.ppBack'), water = s.wrap.querySelector('.ppWater');
    for (const v of [back, water]) { v.setAttribute('width', W); v.setAttribute('height', H); }
    back.innerHTML = `<defs><linearGradient id="ppSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7fafc"/><stop offset=".35" stop-color="#b4c0c8"/><stop offset=".6" stop-color="#eef3f6"/><stop offset="1" stop-color="#98a6af"/></linearGradient></defs>
      <rect x="${gx - 8}" y="${gy - 8}" width="${C * u + 16}" height="${R * u + 16}" rx="14" fill="#0f232f"/>${cells}${pipe(s.inPath)}${pipe(s.outPath)}${out2 && pipe(out2)}
      <g transform="translate(${xr - 6 * k} ${ty}) scale(${k})"><rect x="0" y="-36" width="46" height="72" rx="10" fill="#d5473c" stroke="#7d1f18" stroke-width="4"/><path d="M23 -36V-46M8 -48H38" stroke="#7d1f18" stroke-width="8" stroke-linecap="round"/></g>`;
    // the bath: behind its front edge, the water comes up and the duck with it
    const bx = ex + u * 0.2, by = ey + u * 0.3;
    water.innerHTML = `<defs><clipPath id="ppCut0"><path d="M0 0H100V22H0ZM0 78H100V100H0Z"/></clipPath><clipPath id="ppCut1"><path d="M0 0H22V100H0ZM78 0H100V100H78Z"/></clipPath></defs><g class="flow"></g><path class="wt top" d="${s.inPath}" pathLength="1" stroke-dasharray="1 2" style="stroke-width:${22 * k}px"/>${[s.outPath, out2].filter(Boolean).map(d => `<path class="wt out" d="${d}" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1" style="stroke-width:${22 * k}px"/>`).join('')}<g class="bits"></g><g class="glow"></g>
      <g transform="translate(${bx} ${by}) scale(${k * 1.2})"><defs><clipPath id="ppBath"><path d="M4 -60H96V32Q96 54 74 54H26Q4 54 4 32Z"/></clipPath></defs>
      <path d="M4 14H96V32Q96 54 74 54H26Q4 54 4 32Z" fill="#b9cbd6"/><g clip-path="url(#ppBath)"><g class="duckAt" transform="translate(12 6) scale(.52)">${DUCK}</g><rect class="bathWater" x="0" y="20" width="100" height="40" fill="#35b8ff" opacity=".85" style="transform: translateY(36px)"/></g>
      <path d="M4 26H96V32Q96 54 74 54H26Q4 54 4 32Z" fill="#fff" opacity=".55"/><path d="M0 14H100" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M4 14V32Q4 54 26 54H74Q96 54 96 32V14" fill="none" stroke="#fff" stroke-width="5"/></g>
      ${s.stars.map((_, i) => `<g class="ppSlot" transform="translate(${s.starAt(i).x - 20} ${s.starAt(i).y - 20}) scale(.4)"><path d="${STAR}"/></g>`).join('')}${s.stars.map(() => `<g class="ppStar"><path d="${STAR}"/></g>`).join('')}`;
    s.starEls = [...water.querySelectorAll('.ppStar')]; s.starEls.forEach(e => { e.style.transition = 'none'; }); paintStars(s); void water.getBoundingClientRect(); s.starEls.forEach(e => { e.style.transition = ''; });
    const g = s.exits.length > 1 ? Math.min(u * 0.88, 110) : clamp(u * 0.95, 76, 120), mid = s.exits.length > 1 ? (s.exits[1] + 0.72 + R - 0.78) / 2 : (R - 1) / 2 + 0.05; Object.assign(s.go.style, { width: g + 'px', height: g + 'px', left: (s.exits.length > 1 ? ex + u * 0.48 - g / 2 : Math.min(W - g - 8, ex + u * 0.85 - g / 2)) + 'px', fontSize: g * 0.27 + 'px', top: gy + (s.exits.length > 1 ? mid * u - g / 2 : Math.max(0, (R - 1) * u / 2 - g / 2) + u * 0.05) + 'px' });
    for (const t of s.tiles) { t.el.style.width = t.el.style.height = u + 'px'; place(s, t); }
    // water on the floor: from the bottom of the screen up to the top of the bath
    s.rim = by + 14 * k * 1.2; water.insertAdjacentHTML('beforeend', `<g class="flood"><path d="M${-W * 0.2} 0 ${Array.from({ length: 14 }, () => `q${W * 0.025} -9 ${W * 0.05} 0 t${W * 0.05} 0`).join(' ')} V${H} H${-W * 0.2} Z"/></g>`); s.floodEl = water.querySelector('.flood'); s.H = H; s.leakKey = null; paintFlood(s);
    s.topEl = water.querySelector('.top'); s.outEls = [...water.querySelectorAll('.out')]; s.outEls.forEach((e, i) => { const on = s.reached.has(s.exits[i]); e.dataset.on = on ? '0' : '1'; e.style.strokeDashoffset = on ? 0 : 1; });
    for (const w of s.wet) { w.els = null; paint(s, w); }
    paintHead(s);
  }
  // t.at: where its middle is while it's carried
  function middle(s, t) { return t.at || (t.side ? s.slotAt(t.slot) : { x: s.gx + (t.c + 0.5) * s.u, y: s.gy + (t.r + 0.5) * s.u }); }
  function place(s, t) {
    const k = t.at ? 1.08 : t.side ? s.mini : 1, m = middle(s, t);
    t.el.style.transform = `translate(${m.x - s.u * k / 2}px, ${m.y - s.u * k / 2}px) scale(${k})`; t.turns.style.transform = `rotate(${t.spin}deg)`;
  }
  // a star sits in the corner of its place until the water gets there, then flies up to the row at the side
  function paintStars(s) {
    let got = 0; s.stars.forEach((x, i) => { const k = x.got ? 0.4 : s.u * 0.0036, m = x.got ? s.starAt(x.slot) : { x: s.gx + (x.c + 0.81) * s.u, y: s.gy + (x.r + 0.19) * s.u }; s.starEls[i].style.transform = `translate(${m.x - 50 * k}px, ${m.y - 50 * k}px) scale(${k})`; got += !!x.got; }); return got;
  }
  const paintHead = s => { s.topEl.style.strokeDashoffset = 1 - s.head; };

  /* ---------- is it joined up? Everything the water would reach, and where it would get out ---------- */
  const tileAt = (s, c, r) => s.tiles.find(t => !t.side && !t.at && t.c === c && t.r === r);
  function check(s) {
    const seen = new Map(), held = new Set(), open = [], out = new Set(), first = tileAt(s, 0, 0), go = [];   // seen: piece -> which of its pipes; held: valves only pushed shut
    const visit = (t, from) => { if (!seen.has(t)) { seen.set(t, new Set()); held.add(t); } if (shut(t, from)) return; const l = lane(t, from); if (seen.get(t).has(l)) return; seen.get(t).add(l); held.delete(t); go.push([t, from]); };
    if (!first || !(maskOf(first) & 1)) return { seen, held, open: [{ c: 0, r: 0 }], solved: false };
    visit(first, 0);
    while (go.length) {
      const [t, from] = go.shift();
      for (const q of outsOf(t, from)) {
        if (q === 1 && t.c === s.C - 1 && s.exits.includes(t.r)) { out.add(t.r); continue; }
        const c = t.c + DX[q], r = t.r + DY[q];
        if (c === 0 && r === -1) continue;   // back up the pipe it came from
        const x = tileAt(s, c, r);
        if (!x || !(maskOf(x) & 1 << (q + 2) % 4)) open.push({ c, r, from: t, q }); else visit(x, (q + 2) % 4);
      }
    }
    return { seen, held, open, solved: out.size === s.exits.length && !open.length };
  }
  // the colours and the GO button, after anything changes
  function look(s) {
    if (s.wet.length) rejoin(s);
    colour(s); const c = s.now;
    if (c.solved && !s.solved && s.o.show !== false && s.mode === 'run' && !s.fast && !s.leaks.length) { s.o.sfx('squeak'); s.o.say(LINES.ready); }
    s.solved = c.solved; s.stuckSaid = false; button(s);
  }
  function button(s) { const can = s.mode === 'run' && !s.fast; s.go.disabled = !can; s.go.classList.toggle('ready', can && s.solved && s.o.show !== false); }
  function colour(s) {
    const c = s.now = check(s);
    for (const t of s.tiles) for (const l of t.type === 'over' ? [0, 1] : [0]) {
      const e = t.type === 'over' ? t.pipe.querySelector('.l' + l) : t.pipe, on = c.seen.get(t), mine = o => o.from === t && lane(t, o.q) === l;
      const how = s.leaks.some(mine) ? 'leaking' : s.o.show === false || !on || !(on.has(l) || c.held.has(t)) ? '' : c.open.some(mine) ? 'open' : 'joined';
      for (const k of ['leaking', 'open', 'joined']) e.classList.toggle(k, k === how);
    }
  }

  /* ---------- the water ---------- */
  function tick(s) {
    if (st !== s) return;
    const now = performance.now(), dt = Math.min(0.1, (now - s.t) / 1000); s.t = now;
    if (s.mode === 'run' && s.wrap.offsetParent) flow(s, dt);
    if (st === s && s.mode !== 'done') { idle(s); s.raf = requestAnimationFrame(() => tick(s)); }
  }
  function flow(s, dt) {
    const leaks = [];
    if (s.head < 1) {
      const secs = s.fast ? Math.min(2, s.headSecs) : s.headSecs; s.head = Math.min(1, s.head + dt / secs); paintHead(s);
      if (!s.fast && !s.warned && (1 - s.head) * secs < 6) { s.warned = true; if (!s.solved) s.o.say(LINES.soon); }
    } else {
      const first = tileAt(s, 0, 0); if (first && maskOf(first) & 1) enter(s, first, 0); else leaks.push({ c: 0, r: 0, q: 2, x: 0.5, y: 0 });
      s.reached.clear();
      for (const w of s.wet) {
        const t = w.t;
        if (w.p < 1) { w.p = Math.min(1, w.p + dt / ((s.fast ? 0.28 : CELL[s.speed]) * (t.tank ? (s.fast ? 2 : 4) : 1))); paint(s, w); if (w.p >= 1 && !w.shut) star(s, t); }
        if (w.p < 1) continue;
        for (const q of w.outs) {
          if (q === 1 && t.c === s.C - 1 && s.exits.includes(t.r)) { s.reached.add(t.r); continue; }
          if (t.c === 0 && t.r === 0 && q === 0) continue;
          const c = t.c + DX[q], r = t.r + DY[q], x = tileAt(s, c, r);
          if (x && maskOf(x) & 1 << (q + 2) % 4) enter(s, x, (q + 2) % 4); else leaks.push({ c, r, q, from: t, x: t.c + DX[q] / 2 + 0.5, y: t.r + DY[q] / 2 + 0.5 });
        }
      }
      s.outEls.forEach((e, i) => { const on = s.reached.has(s.exits[i]) ? '0' : '1'; if (e.dataset.on !== on) { e.dataset.on = on; e.style.transition = 'stroke-dashoffset .5s linear'; e.style.strokeDashoffset = on; } });
    }
    spray(s, leaks);
    if (leaks.length) s.flood = Math.min(1, s.flood + dt / FLOOD[s.speed] * (leaks.length > 1 ? 1.5 : 1)); else if (s.flood > 0) s.flood = Math.max(0, s.flood - dt / DRAIN);
    paintFlood(s); if (s.flood >= 1) { tooMuch(s); return; }
    if (s.wet.length && !leaks.length && s.wet.every(w => w.p >= 1)) {   // nowhere left to go: it got there, or it's closed in
      if (s.reached.size === s.exits.length) win(s); else if (!s.stuckSaid) { s.stuckSaid = true; slow(s); s.o.sfx('nope'); s.o.say(LINES.stuck); s.wet.filter(w => w.shut || !w.outs.length).forEach(w => shake(w.t, 'wig')); }
    }
  }
  const slow = s => { if (s.fast) { s.fast = false; button(s); } };
  // where it's coming out: drops, the piece in red, and a word when it starts and when it's fixed
  function spray(s, leaks) {
    const key = leaks.map(l => [l.c, l.r, l.q].join()).join(' '); if (key === s.leakKey) return;
    const had = s.leaks.length; s.leakKey = key; s.leaks = leaks; colour(s);
    if (leaks.length) { slow(s); s.last = Date.now(); }
    if (leaks.length > had) { s.o.sfx('nope'); if (!had) s.o.say(LINES.leak); } else if (had && !leaks.length) { s.o.sfx('squeak'); if (s.flood > 0.06) s.o.say(LINES.fixed); }
    s.wrap.querySelector('.bits').innerHTML = leaks.map(l => { const cx = s.gx + l.x * s.u, cy = s.gy + l.y * s.u; return Array.from({ length: 12 }, (_, i) => { const a = (l.q - 1) * Math.PI / 2 + (Math.random() - 0.5) * 2.2, d = s.u * (0.35 + Math.random() * 0.5); return `<circle class="drop" cx="${cx}" cy="${cy}" r="${s.u * (0.035 + Math.random() * 0.045)}" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d + s.u * 0.25}px;animation-delay:${-i * 0.06}s"/>`; }).join(''); }).join('');
  }
  function paintFlood(s) { const y = s.H + 12 - s.flood * (s.H + 12 - s.rim); s.floodEl.setAttribute('transform', `translate(${(Math.sin(performance.now() / 700) * 14).toFixed(1)} ${y.toFixed(1)})`); s.floodEl.style.display = s.flood > 0 ? '' : 'none'; }
  function enter(s, t, from) {
    const no = shut(t, from), key = no ? 'shut' + from : lane(t, from); if (t.got.has(key)) return;
    t.got.add(key); if (t.type === 'valve') t.el.classList.add('wetv');
    s.wet.push({ t, from, key, p: 0, shut: no, outs: outsOf(t, from), rot: t.rot, c: t.c, r: t.r }); s.o.sfx('pop');
  }
  // something was turned or moved: water stays only where it still runs back to the start; the rest is gone
  function rejoin(s) {
    const same = w => !w.t.at && !w.t.side && w.t.rot === w.rot && w.t.c === w.c && w.t.r === w.r, find = (t, from) => s.wet.find(w => w.t === t && w.from === from && same(w));
    const first = tileAt(s, 0, 0), a = first && find(first, 0), keep = new Set(a ? [a] : []);
    for (const w of keep) if (w.p >= 1) for (const q of w.outs) { const x = tileAt(s, w.c + DX[q], w.r + DY[q]), n = x && find(x, (q + 2) % 4); if (n) keep.add(n); }
    for (const w of s.wet) if (!keep.has(w)) { w.t.got.delete(w.key); if (w.g) w.g.remove(); }
    s.wet = s.wet.filter(w => keep.has(w));
    for (const t of s.tiles) if (t.type === 'valve') t.el.classList.toggle('wetv', t.got.size > 0);
    s.stars.forEach(x => { if (x.got && !s.wet.some(w => w.c === x.c && w.r === x.r && !w.shut)) x.got = false; }); let n = 0; s.stars.filter(x => x.got).sort((a, b) => a.slot - b.slot).forEach(x => { x.slot = n++; }); paintStars(s);
  }
  function star(s, t) {
    const x = s.stars.find(x => !x.got && x.c === t.c && x.r === t.r); if (!x) return;
    x.slot = s.stars.filter(y => y.got).length; x.got = true; const n = paintStars(s); s.o.sfx('squeak'); if (!s.fast) s.o.say(n === 3 ? LINES.three : LINES.star);
  }
  // two openings: one line from side to side. Otherwise to the middle, then out along every arm together
  function paint(s, w) {
    if (!w.els) {
      const g = w.g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); s.wrap.querySelector('.flow').appendChild(g);
      g.setAttribute('transform', `translate(${s.gx + w.t.c * s.u} ${s.gy + w.t.r * s.u}) scale(${s.u / 100})`);
      const p = d => `<path class="wt" d="${d}" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1"/>`, a = END[w.from], deep = w.outs.length ? 0.22 : w.t.type === 'ball' ? -0.69 : w.shut ? -0.36 : -0.42, past = [50 + (50 - a[0]) * deep, 50 + (50 - a[1]) * deep];
      g.innerHTML = w.outs.length === 1 ? p(across(w.from, w.outs[0])) + (w.t.tank ? `<rect x="${24}" y="${29}" width="52" height="42" rx="9" fill="#35b8ff" opacity="0" transform="rotate(${w.t.rot * 90} 50 50)"/>` : '') : p(`M${a}L${past}`) + w.outs.map(q => p(`M50 50L${END[q]}`)).join('');
      if (w.t.type === 'valve') { g.insertAdjacentHTML('beforeend', `<g class="flaps" transform="rotate(${w.t.rot * 90} 50 50)">${w.shut ? FLAPS.shut : FLAPS.open}</g>`); }
      if (w.t.type === 'over' && lane(w.t, w.from)) g.querySelector('path').setAttribute('clip-path', `url(#ppCut${w.from % 2})`);   // the one underneath goes behind the other
      w.els = [...g.children];
    }
    if (w.outs.length === 1) { w.els[0].style.strokeDashoffset = 1 - w.p; if (w.t.tank) w.els[1].setAttribute('opacity', clamp(w.p * 1.6 - 0.3, 0, 1)); }
    else w.els.filter(e => e.matches('.wt')).forEach((e, i) => { e.style.strokeDashoffset = 1 - (i ? clamp(w.p * 2 - 1, 0, 1) : clamp(w.p * 2, 0, 1)); });
  }
  function turnOn(s) {
    if (st !== s || s.mode !== 'run' || s.fast) return;
    s.last = Date.now(); s.fast = true; s.stuckSaid = false; button(s); s.o.sfx('squeak');
    if (s.leaks.length) { s.fast = false; button(s); }   // it's leaking already: that has to be fixed first
  }
  // up to the top of the bath: that's the end of this go
  function tooMuch(s) {
    s.mode = 'flood'; for (const d of s.drags.values()) if (d.held) back(s, d); s.drags.clear(); button(s); s.o.sfx('nope'); s.o.say(LINES.flood);
    setTimeout(() => { if (st === s && s.mode === 'flood') s.again.hidden = false; }, 900);
  }
  function restart(s) {
    if (st !== s || s.mode !== 'flood') return;
    s.again.hidden = true; s.wrap.querySelector('.flow').innerHTML = ''; s.tiles.forEach(t => { t.got.clear(); t.el.classList.remove('wetv'); }); s.stars.forEach(x => { x.got = false; }); paintStars(s);
    s.outEls.forEach(e => { e.dataset.on = '1'; e.style.transition = ''; e.style.strokeDashoffset = 1; });
    Object.assign(s, { wet: [], head: 0, headSecs: s.headSecs * 1.4, fast: false, warned: false, solved: false, flood: 0, leakKey: null, mode: 'run', last: Date.now() }); s.reached.clear(); s.tries++;
    spray(s, []); paintFlood(s); paintHead(s); s.o.say(LINES.again); look(s);
  }
  async function win(s) {
    s.mode = 'done'; s.go.disabled = true; s.go.classList.remove('ready'); for (const d of s.drags.values()) if (d.held) back(s, d); s.drags.clear();
    await sleep(500); if (st !== s) return;
    const got = s.stars.filter(x => x.got).length;
    s.wrap.classList.add('done'); s.wrap.querySelector('.bathWater').style.transform = 'none'; s.wrap.querySelector('.duck').style.transform = 'translateY(-34px)';
    s.o.sfx('home'); s.o.burst(s.wrap.querySelector('.duckAt')); setTimeout(() => st === s && s.o.burst(s.go), 700);
    await Promise.all([Promise.race([(async () => { await s.o.say(LINES.done); if (st === s && got === 3) await s.o.say(LINES.three); })(), sleep(4500)]), sleep(2800)]); if (st !== s) return;
    const o = s.o, r = { tries: s.tries, stars: s.stars.length ? got : null }; stop(); o.onDone(r);
  }

  /* ---------- turning and dragging ---------- */
  const at = (s, e) => { const r = s.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function shake(t, c) { t.el.classList.remove('wig', 'no'); void t.el.offsetWidth; t.el.classList.add(c); }
  function spin(s, t) { if (t.type === 'ball') t.spin = (t.rot = 1 - t.rot) * 90; else { t.rot = (t.rot + 1) % 4; t.spin += 90; } place(s, t); s.o.sfx('pop'); look(s); }
  function down(s, e) {
    if (st !== s || e.target.closest('.ppGo, .ppAgain')) return;
    s.last = Date.now(); if (s.mode !== 'run') return;
    e.preventDefault();
    const q = at(s, e); let t = null, bd = 1e9;
    for (const x of s.tiles) { if (x.at || [...s.drags.values()].some(d => d.t === x)) continue; const m = middle(s, x), h = s.u * (x.side ? s.mini : 1) / 2 + (x.side ? 8 : 0), dx = Math.abs(q.x - m.x), dy = Math.abs(q.y - m.y); if (dx > h || dy > h) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; t = x; } }
    if (!t) return;
    if (t.kind === 'bolt') { shake(t, 'no'); return; }
    if (t.kind === 'turn') { spin(s, t); return; }   // straight away: it can't be dragged, so there's nothing to wait for
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    const m = middle(s, t); s.drags.set(e.pointerId, { t, x: q.x, y: q.y, dx: m.x - q.x, dy: m.y - q.y, from: { side: t.side, slot: t.slot, c: t.c, r: t.r }, held: false });
  }
  function move(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return;
    s.last = Date.now(); const q = at(s, e);
    if (!d.held) { if (Math.hypot(q.x - d.x, q.y - d.y) < TAP) return; d.held = true; d.t.el.classList.remove('wig', 'no'); d.t.el.classList.add('held'); s.o.sfx('pop'); }
    const first = !d.t.at; d.t.at = { x: q.x + d.dx, y: q.y + d.dy }; place(s, d.t); if (first) look(s);
  }
  function up(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return;
    s.drags.delete(e.pointerId); s.last = Date.now(); if (st !== s) return;
    const t = d.t; if (!d.held) { if (e.type !== 'pointercancel') spin(s, t); return; }
    if (e.type === 'pointercancel') { back(s, d); return; }
    const c = Math.floor((t.at.x - s.gx) / s.u), r = Math.floor((t.at.y - s.gy) / s.u);
    if (c < 0 || r < 0 || c >= s.C || r >= s.R) { aside(s, t); drop(s, t); return; }   // off the board: back to the side
    const there = tileAt(s, c, r);
    if (s.rocks.has(r * s.C + c) || (there && (there.kind !== 'free' || [...s.drags.values()].some(x => x.t === there)))) { s.o.sfx('nope'); back(s, d); return; }
    if (there) { if (d.from.side || tileAt(s, d.from.c, d.from.r)) aside(s, there); else { there.c = d.from.c; there.r = d.from.r; } place(s, there); }   // they swap
    Object.assign(t, { side: false, slot: undefined, c, r }); s.o.sfx('squeak'); drop(s, t);
  }
  function drop(s, t) { t.at = null; t.el.classList.remove('held'); place(s, t); look(s); }
  function aside(s, t) { const used = new Set(s.tiles.filter(x => x !== t && x.side).map(x => x.slot)); let i = 0; while (used.has(i)) i++; Object.assign(t, { side: true, slot: i, c: undefined, r: undefined }); }
  function back(s, d) { const t = d.t; if (d.from.side || tileAt(s, d.from.c, d.from.r)) aside(s, t); else Object.assign(t, d.from); drop(s, t); }

  // nobody has touched it for a while: on level 1 the next piece to turn wiggles; otherwise the first open end glows
  function idle(s) {
    if (s.o.hint === false || s.mode !== 'run' || s.fast || s.drags.size || Date.now() - s.last < IDLE) return;
    s.last = Date.now() - IDLE / 2;
    if (s.solved) { s.o.say(LINES.ready); return; }
    const t = s.level === 1 && s.tiles.filter(t => t.type === 'ball' ? t.rot !== t.home0.rot : !plain(t) && maskOf(t) !== t.right).sort((a, b) => (a.order < 0) - (b.order < 0) || a.order - b.order)[0];
    if (t) { shake(t, 'wig'); return; }
    const now = check(s), o = now.open[0], x = o && tileAt(s, o.c, o.r);
    if (!o) { const v = [...now.held, ...['ball', 'cap'].flatMap(type => [...now.seen.keys()].filter(t => t.type === type))].find(t => t.kind !== 'bolt'); if (v) shake(v, 'wig'); return; }   // no leaks, but closed in
    if (x && x.kind !== 'bolt') shake(x, 'wig'); else if (o.from && o.from.kind !== 'bolt') shake(o.from, 'wig');
    const c = clamp(o.c, 0, s.C - 1), r = clamp(o.r, 0, s.R - 1), glow = s.wrap.querySelector('.glow');
    glow.innerHTML = `<rect class="ppGlow on" x="${s.gx + c * s.u + 3}" y="${s.gy + r * s.u + 3}" width="${s.u - 6}" height="${s.u - 6}" rx="${s.u * 0.1}"/>`;
  }
  function stop() {
    const s = st; st = null; if (!s) return;
    cancelAnimationFrame(s.raf); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.Pipes = { start, stop, LINES, SIZES, _st: () => st, _make: make, _check: check, _mask: maskOf, _svg: pipeSVG };
})();
