/* Push and Squeak. A mouse lives in a hole in a little safe room, shut in by a wooden crate. It pushes the crate out of the way,
   runs about a maze for the cheeses and brings them home, while one, two or three cats wander about. It ends when every cheese is home.
   - Tap the floor: the mouse runs there, finding its own way. Keep the finger down and it follows. Until it has been out of the
     safe room, a tap anywhere outside pushes the crate that shuts it in, so the game can't fail to start.
   - A crate next to the mouse lights up with an arrow for each way it can go. Drag it away from the mouse to push, towards the
     mouse to pull; keep holding and it keeps going, a square at a time. A tap pushes it one square. Dragging or tapping a crate
     further off makes the mouse run over to it first.
   - Pushing one crate is quick. Pushing two in a row, or pulling one, takes twice as long. Three won't move. Brick never moves.
     Crates stay off the carpet (the safe room). A crate pushed onto a cheese flips the cheese over to the mouse.
   - Cats see straight along a row or column, the way they're facing, until a crate or a wall is in the way: that's the pale beam.
     Seeing the mouse, a cat says "!" and then chases, looking every way. Out of sight, it goes to where it last saw the mouse,
     looks about, and goes back to wandering. Cats can't move crates, and never go on the carpet.
   - A cat shut in a small space (SMALL squares or fewer) curls up and sleeps until it's let out.
   - Caught: one big gulp, and a mouse pops out of the hole. The cheese it was carrying is left where it was caught. Crates stay as
     they are and cheese at home is safe. The cats take no notice of it for a few seconds and go off away from the door.
     Caught again and again with no cheese got home, and the cats get slower each time (kindly), so it can always be done.
   - The more cheese it carries the slower it goes (LOAD), so one at a time is safe and several is quick.
   Maps are made up (makeMap): a maze of brick with loops and a few small rooms, some of its walls swapped for crates, some crates
   in the way, and some cheeses shut in behind one crate. The bricks alone never shut anything off. So there's always a way
   out in the end: if crates are in the way, and no few moves would help (wayOut), one of them falls to bits (rescue), and with no
   crates left everything can be reached.
   The rules (a "world" and step) know nothing of the screen, so they can be tested and played by a program: tools/mouse-maps.py.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   PushAndSqueak.start({ root, level, cats, hint, big, sounds, seed, say(text), sfx(kind), burst(el), onDone({ wrong, caught, cheeses, ms }) })
     level 0 no cats, 1 to 3 that many; cats: 'slow', 'normal' or 'fast'; big: bigger squares, and the view follows the mouse
   PushAndSqueak.pause()  .resume()  .stop() */
(() => {
  const LINES = { start: 'Push the block!', push: 'Push!', pull: 'Pull!', heavy: 'Too heavy!', cheese: 'Cheese!', cat: 'Cat!', run: 'Run!', gulp: 'Gulp!', pop: 'Pop!',
    night: 'Night night, cat!', wake: 'Wake up, cat!', home: 'Home!', crack: 'Crack!', n1: 'One!', n2: 'Two!', n3: 'Three!', n4: 'Four!', n5: 'Five!', n6: 'Six!', all: 'All the cheese!' };
  const C = 21, R = 13, N = C * R;                       // the maze, without the half square of wall round the edge
  const FLOOR = 0, BRICK = 1, MAT = 2, HOLE = 3;         // MAT: the carpet of the safe room
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];          // a direction d: 0 right, 1 down, 2 left, 3 up
  const RUN = 3.9, PUSH = 3.4;                           // squares a second: running, and pushing one crate, with nothing to carry
  const LOAD = [1, 0.88, 0.77, 0.67, 0.58, 0.51, 0.45];  // times that, with this many cheeses
  const CATS = [   // walk and chase: squares a second. wind: seconds of chasing before it's puffed out. rests: how often it sits down
    { id: 'sleepy', walk: 1.1, chase: 2.3, wind: 7, rests: 0.75, sit: 3.2 },
    { id: 'curious', walk: 1.4, chase: 2.75, wind: 10, rests: 0.45, sit: 2 },
    { id: 'quick', walk: 1.7, chase: 3.25, wind: 12, rests: 0.3, sit: 1.2 },
  ];
  const CAT_SPEED = { slow: 0.8, normal: 1, fast: 1.18 };
  const CHEESES = [3, 4, 5, 6], BOXED = [2, 1, 2, 2];    // for levels 0 to 3: how many, and how many of them are shut in behind a crate
  const ALERT = 0.75, GULP = 1.55, POP = 0.7, CALM = 5, SMALL = 8, TOUCH = 0.6, HELP = 20, WALLED = 75;   // seconds, squares
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), xOf = i => i % C, yOf = i => (i / C) | 0;
  const next = (i, d) => { const x = xOf(i) + DX[d], y = yOf(i) + DY[d]; return x < 0 || y < 0 || x >= C || y >= R ? -1 : y * C + x; };
  const apart = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mixed = (list, rnd) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // steps from a square to every other (-1: can't get there)
  function spread(from, open) {
    const far = new Int16Array(N).fill(-1), list = [from]; far[from] = 0;
    for (let k = 0; k < list.length; k++) for (let d = 0; d < 4; d++) { const j = next(list[k], d); if (j >= 0 && far[j] < 0 && open(j)) { far[j] = far[list[k]] + 1; list.push(j); } }
    far.list = list; return far;
  }

  /* ---------- making up a map ---------- */
  function makeMap(level, seed) { for (let go = 0; ; go++) { const m = tryMap(level, random((seed + go * 7919) | 0)); if (m) { m.seed = seed; m.goes = go + 1; return m; } } }
  function tryMap(level, rnd) {
    const cell = new Uint8Array(N).fill(BRICK), crates = new Set(), at = (x, y) => y * C + x, some = n => Math.floor(rnd() * n);
    // the safe room: 3 by 3 at the left edge, its wall round it, a doorway, and the crate just outside that
    const top = 2 + 2 * some(4), doorY = top + 2 * some(2), hole = at(0, top + 1), door = at(3, doorY), plug = at(4, doorY);
    const room = (x, y) => x <= 3 && y >= top - 1 && y <= top + 3;
    for (let y = top; y < top + 3; y++) for (let x = 0; x < 3; x++) cell[at(x, y)] = MAT;
    cell[hole] = HOLE; cell[door] = MAT;
    // the maze is on the even squares; the ones between them are openings or walls
    const nodes = []; for (let y = 0; y < R; y += 2) for (let x = 0; x < C; x += 2) if (!room(x, y)) nodes.push(at(x, y));
    const isNode = i => i >= 0 && xOf(i) % 2 === 0 && yOf(i) % 2 === 0 && !room(xOf(i), yOf(i));
    const beyond = (i, d) => { const e = next(i, d); return e < 0 || room(xOf(e), yOf(e)) ? -1 : next(e, d); };
    const ways = i => [0, 1, 2, 3].filter(d => isNode(beyond(i, d)));
    const open = (i, d) => cell[next(i, d)] === FLOOR;
    for (const i of nodes) cell[i] = FLOOR;
    const seen = new Set([plug]), trail = [plug];
    while (trail.length) {
      const i = trail[rnd() < 0.75 ? trail.length - 1 : some(trail.length)], on = ways(i).filter(d => !seen.has(beyond(i, d)));
      if (!on.length) { trail.splice(trail.indexOf(i), 1); continue; }
      const d = on[some(on.length)], j = beyond(i, d); cell[next(i, d)] = FLOOR; seen.add(j); trail.push(j);
    }
    if (seen.size < nodes.length) return null;
    // loops: most dead ends are opened up, and a few more walls come out
    for (const i of mixed(nodes, rnd)) { const shut = ways(i).filter(d => !open(i, d)); if (ways(i).length - shut.length === 1 && shut.length && rnd() < 0.72) cell[next(i, shut[some(shut.length)])] = FLOOR; }
    const walls = () => { const list = []; for (const i of nodes) for (const d of [0, 1]) if (isNode(beyond(i, d)) && !open(i, d)) list.push(next(i, d)); return list; };
    for (const e of walls()) if (rnd() < 0.14) cell[e] = FLOOR;
    // two or three little rooms
    const inRoom = new Set();
    for (let k = 0, want = 2 + some(2); k < 30 && want; k++) {
      const w = rnd() < 0.5 ? 3 : 5, x0 = 2 * some((C - w) / 2 + 1), y0 = 2 * some((R - 3) / 2 + 1), all = [];
      for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + w; x++) all.push(at(x, y));
      if (all.some(i => room(xOf(i), yOf(i)) || apart(i, plug) < 3 || inRoom.has(i) || [0, 1, 2, 3].some(d => inRoom.has(next(i, d))))) continue;
      all.forEach(i => { cell[i] = FLOOR; inRoom.add(i); }); want--;
    }
    // what can be walked to once the first crate has been pushed one square
    const first = next(plug, 0); if (cell[first] !== FLOOR || cell[next(first, 0)] === BRICK || ![1, 3].some(d => next(plug, d) >= 0 && cell[next(plug, d)] === FLOOR)) return null;
    const walk = (also = -1) => spread(plug, i => cell[i] === FLOOR && !crates.has(i) && i !== first && i !== also);
    const floor = () => { let n = 0; for (let i = 0; i < N; i++) if (cell[i] === FLOOR && !crates.has(i)) n++; return n; };
    crates.add(plug);
    // cheeses shut in: a square with one way in, and a crate in that. One push and the cheese is out
    const boxed = [];
    for (const i of mixed(nodes, rnd)) {
      if (boxed.length >= BOXED[level]) break;
      if (inRoom.has(i) || apart(i, plug) < 6 || boxed.some(b => apart(b.i, i) < 6)) continue;
      const on = ways(i).filter(d => open(i, d) && !inRoom.has(beyond(i, d))), before = walk().list.length, d = on[some(on.length)]; if (d === undefined || ways(i).some(q => open(i, q) && !on.includes(q))) continue;
      const shut = on.filter(q => q !== d).map(q => next(i, q)); shut.forEach(e => cell[e] = BRICK); crates.add(next(i, d));
      if (walk().list.length >= before - 2 - shut.length) boxed.push({ i, d }); else { shut.forEach(e => cell[e] = FLOOR); crates.delete(next(i, d)); }
    }
    if (boxed.length < BOXED[level]) return null;
    // walls that are crates instead of brick, a crate or two in each little room, and some in the way
    const keep = new Set(boxed.flatMap(b => [0, 1, 2, 3].map(d => next(b.i, d))));
    for (const e of walls()) if (!keep.has(e) && rnd() < 0.5) { cell[e] = FLOOR; crates.add(e); }
    const all = () => walk().list.length + 1 + boxed.length >= floor();
    const put = (list, n) => { for (const i of mixed(list, rnd)) { if (n <= 0) break; if (crates.has(i) || cell[i] !== FLOOR || apart(i, plug) < 3 || boxed.some(b => apart(b.i, i) < 3)) continue; crates.add(i); if (all()) n--; else crates.delete(i); } };
    if (!all()) return null;
    put([...inRoom], 3 + some(3)); put(nodes.filter(i => !inRoom.has(i)), 3 + some(3));
    // cheeses well apart and away from the door; cats further still
    const far = walk(), spots = nodes.filter(i => far[i] >= 5), cheeses = boxed.map(b => b.i);
    while (cheeses.length < CHEESES[level]) {
      const best = mixed(spots, rnd).slice(0, 12).map(i => [Math.min(...cheeses.map(c => apart(c, i)), 9) + rnd(), i]).sort((a, b) => b[0] - a[0])[0];
      if (!best || cheeses.includes(best[1])) return null; cheeses.push(best[1]);
    }
    const cats = [], dens = mixed(nodes.filter(i => far[i] >= 12), rnd);
    while (cats.length < level) { const i = dens.find(i => cats.every(c => apart(c, i) >= 6) && !cheeses.includes(i)); if (i === undefined) return null; cats.push(i); }
    let links = 0; for (const i of far.list) for (const d of [0, 1]) { const j = next(i, d); if (j >= 0 && far[j] >= 0) links++; }
    if (links - far.list.length + 1 < 7 || crates.size < 16) return null;   // ways round, and enough to push
    const map = { cell, crates: [...crates], cheeses: mixed(cheeses, rnd), cats, hole, door, plug, boxed: boxed.map(b => b.i), left: true };
    return rnd() < 0.5 ? map : mirror(map);
  }
  function mirror(m) {
    const f = i => yOf(i) * C + C - 1 - xOf(i), cell = new Uint8Array(N); for (let i = 0; i < N; i++) cell[f(i)] = m.cell[i];
    return { cell, crates: m.crates.map(f), cheeses: m.cheeses.map(f), cats: m.cats.map(f), hole: f(m.hole), door: f(m.door), plug: f(m.plug), boxed: m.boxed.map(f), left: false };
  }

  /* ---------- the rules ----------
     Everything is on a square (i) or on its way to the next (to, p from 0 to 1), with its middle at px, py for drawing.
     What happens goes in w.news for the screen to show and say. */
  function makeWorld(map, { rnd = Math.random, cats = 'normal' } = {}) {
    const w = { map, cell: map.cell, rnd, t: 0, news: [], crateAt: new Int16Array(N).fill(-1), crates: [], loose: [], home: [], total: map.cheeses.length, caught: 0, inRow: 0, calm: 0, out: false, walled: 0, noise: null, changed: true };
    map.crates.forEach((i, id) => { w.crates.push({ id, i, px: xOf(i), py: yOf(i) }); w.crateAt[i] = id; });
    w.loose = map.cheeses.map((i, kind) => ({ i, kind }));
    w.mouse = { i: map.hole, to: map.hole, p: 0, px: xOf(map.hole), py: yOf(map.hole), dir: map.left ? 0 : 2, path: [], held: [], act: null, state: 'pop', t: 0, far: 0 };
    w.cats = map.cats.map((i, n) => ({ kind: CATS[n], speed: CAT_SPEED[cats] || 1, i, to: i, p: 0, px: xOf(i), py: yOf(i), dir: Math.floor(rnd() * 4), path: [], state: 'rest', t: 1 + rnd() * 2, far: 0 }));
    return w;
  }
  const mouseOpen = (w, i) => i >= 0 && w.cell[i] !== BRICK && w.crateAt[i] < 0, catOpen = (w, i) => i >= 0 && w.cell[i] === FLOOR && w.crateAt[i] < 0;
  const safe = (w, i) => w.cell[i] === MAT || w.cell[i] === HOLE, catOn = (w, i) => w.cats.some(c => c.i === i || c.to === i);
  const load = w => LOAD[Math.min(w.mouse.held.length, LOAD.length - 1)];
  function tell(w, what, more) { w.news.push({ what, ...more }); }
  // could the crate on this square go that way, pushed? n: how many would move
  function canPush(w, i, d) {
    let n = 0, j = i; while (j >= 0 && w.crateAt[j] >= 0) { n++; j = next(j, d); }
    if (n > 2) return { ok: false, n, why: 'heavy' };
    return { ok: n > 0 && j >= 0 && w.cell[j] === FLOOR && !catOn(w, j), n, why: 'wall', end: j };
  }
  // could the mouse, on a square, pull the crate that's on its d side?
  const canPull = (w, i, d) => { const b = next(i, (d + 2) % 4); return w.cell[i] === FLOOR && !catOn(w, i) && mouseOpen(w, b) && !catOn(w, b); };
  // the crates beside a mouse standing still: { crate, d, push, pull }, d from the mouse to the crate
  function beside(w) {
    const m = w.mouse, out = []; if (m.state !== 'on' || m.act || m.to !== m.i || m.path.length) return out;
    for (let d = 0; d < 4; d++) { const j = next(m.i, d); if (j >= 0 && w.crateAt[j] >= 0) out.push({ crate: w.crates[w.crateAt[j]], d, push: canPush(w, j, d), pull: canPull(w, m.i, d) }); }
    return out;
  }
  // move the crate on the mouse's d side: away from it, or towards it. Returns what happened
  function shift(w, d, pull) {
    const m = w.mouse, j = next(m.i, d); if (m.state !== 'on' || m.act || m.to !== m.i || j < 0 || w.crateAt[j] < 0) return '';
    m.path = []; m.dir = d;
    if (pull) {
      if (!canPull(w, m.i, d)) { tell(w, 'stuck', { crates: [w.crates[w.crateAt[j]]], d: (d + 2) % 4 }); return 'stuck'; }
      const crate = w.crates[w.crateAt[j]], back = (d + 2) % 4;
      begin(w, 'pull', [crate], back, 2); return 'pull';
    }
    const can = canPush(w, j, d), crates = []; for (let k = j, n = 0; n < can.n; n++, k = next(k, d)) crates.push(w.crates[w.crateAt[k]]);
    if (!can.ok) { m.act = { kind: 'strain', t: 0, secs: 0.45, d }; tell(w, can.why === 'heavy' ? 'heavy' : 'stuck', { crates, d }); return can.why; }
    begin(w, 'push', crates, d, can.n); return 'push';
  }
  function begin(w, kind, crates, d, times) {
    const m = w.mouse;
    m.act = { kind, crates, d, t: 0, secs: times / (PUSH * load(w)), from: m.i, n: crates.length }; m.to = next(m.i, d); m.p = 0;
    for (const c of crates) w.crateAt[c.i] = -1;
    for (const c of crates) { c.from = c.i; c.i = next(c.i, d); w.crateAt[c.i] = c.id; }
    w.changed = true; w.noise = { i: crates[0].i, t: w.t }; tell(w, kind, { n: crates.length, secs: m.act.secs, d });
    for (const c of crates) { const on = w.loose.find(q => q.i === c.i); if (on) { w.loose = w.loose.filter(q => q !== on); on.hop = true; m.act.cheese = on; tell(w, 'flip', { kind: on.kind, from: c.i }); } }
  }
  function endAct(w) {
    const m = w.mouse, a = m.act; m.act = null; if (a.kind === 'strain') return;
    for (const c of a.crates) { c.px = xOf(c.i); c.py = yOf(c.i); }
    m.i = m.to; m.p = 0; m.px = xOf(m.i); m.py = yOf(m.i);
    if (a.cheese) { m.held.push(a.cheese.kind); tell(w, 'cheese', { kind: a.cheese.kind, flipped: true }); }
    arrive(w);
  }
  // how the mouse gets somewhere: the shortest way, going round a cat if there's a way round
  function wayTo(w, from, to) {
    const cost = new Float32Array(N).fill(1e9), came = new Int16Array(N).fill(-1), near = [[0, from]]; cost[from] = 0;
    while (near.length) {
      let b = 0; for (let k = 1; k < near.length; k++) if (near[k][0] < near[b][0]) b = k;
      const [c, i] = near.splice(b, 1)[0]; if (i === to) break; if (c > cost[i]) continue;
      for (let d = 0; d < 4; d++) { const j = next(i, d); if (!mouseOpen(w, j)) continue; const k = c + 1 + w.cats.reduce((n, q) => n + (q.state === 'sleep' ? 0 : Math.max(0, 3 - apart(q.to, j)) * 3), 0) * (j === to ? 0 : 1); if (k < cost[j]) { cost[j] = k; came[j] = i; near.push([k, j]); } }
    }
    if (cost[to] > 1e8) return null;
    const path = []; for (let i = to; i !== from; i = came[i]) path.unshift(i); return path;
  }
  // run to a square, or as near to it as it can get. Returns the square it's going to, or -1
  function goTo(w, to) {
    const m = w.mouse; if (m.state !== 'on' || (m.act && m.act.kind !== 'strain')) return -1;
    if (m.act) m.act = null;
    const far = spread(m.to, i => mouseOpen(w, i));
    if (far[to] < 0) to = far.list.reduce((a, b) => { const q = i => Math.hypot(xOf(i) - xOf(to), yOf(i) - yOf(to)) * 100 + far[i]; return q(b) < q(a) ? b : a; });
    let path = wayTo(w, m.to, to) || [];
    // on its way to a square and it's wanted back the other way: it turns round there and then
    if (m.to !== m.i && path[0] === m.i) { path.shift(); [m.i, m.to] = [m.to, m.i]; m.p = 1 - m.p; }
    m.path = path; return to;
  }
  // run to a square next to a crate: the side it can best be pushed from, or the side for moving it in direction d
  function goToCrate(w, crate, d = -1) {
    const m = w.mouse; if (m.state !== 'on' || m.act) return -1;
    const far = spread(m.to, i => mouseOpen(w, i)); let best = null;
    for (let q = 0; q < 4; q++) {   // standing on the q side of it
      const i = next(crate.i, q); if (i < 0 || far[i] < 0) continue;
      const push = canPush(w, crate.i, (q + 2) % 4).ok, pull = canPull(w, i, (q + 2) % 4);
      const cost = far[i] + (d >= 0 ? ((q + 2) % 4 === d && push ? 0 : q === d && pull ? 4 : 200) : push ? 0 : pull ? 12 : 30);
      if (!best || cost < best.cost) best = { i, cost };
    }
    return best && !(d >= 0 && best.cost >= 200) ? goTo(w, best.i) : -1;
  }
  function arrive(w) {
    const m = w.mouse, on = w.loose.find(q => q.i === m.i);
    if (on) { w.loose = w.loose.filter(q => q !== on); m.held.push(on.kind); tell(w, 'cheese', { kind: on.kind }); }
    if (!w.out && m.i !== w.map.door && !safe(w, m.i)) { w.out = true; tell(w, 'out'); }
    if (m.i === w.map.hole && m.held.length) { const kinds = m.held; m.held = []; w.home.push(...kinds); w.inRow = 0; tell(w, 'home', { kinds }); if (w.home.length === w.total) tell(w, 'done'); }
  }
  function stepMouse(w, dt) {
    const m = w.mouse;
    if (m.state === 'eaten') return;
    if (m.state === 'pop') { m.t += dt; if (m.t >= POP) { m.state = 'on'; m.t = 0; tell(w, 'ready'); } return; }
    if (m.act) {
      const a = m.act; a.t += dt; const k = Math.min(1, a.t / a.secs);
      if (a.kind !== 'strain') {
        m.p = k; m.px = xOf(a.from) + DX[a.d] * k; m.py = yOf(a.from) + DY[a.d] * k; m.far += dt * 2.4;
        for (const c of a.crates) { c.px = xOf(c.from) + DX[a.d] * k; c.py = yOf(c.from) + DY[a.d] * k; }
      }
      if (k >= 1) endAct(w); return;
    }
    if (m.to === m.i && !m.path.length && m.held.length && safe(w, m.i) && m.i !== w.map.hole) goTo(w, w.map.hole);   // indoors with cheese: the last bit by itself
    let left = dt * RUN * load(w);
    while (left > 0) {
      if (m.to === m.i) { if (!m.path.length) break; const j = m.path.shift(); if (!mouseOpen(w, j)) { m.path = []; break; } m.to = j; m.p = 0; }
      for (let d = 0; d < 4; d++) if (next(m.i, d) === m.to) m.dir = d;
      const go = Math.min(left, 1 - m.p); m.p += go; left -= go; m.far += go;
      if (m.p >= 1 - 1e-6) { m.i = m.to; m.p = 0; arrive(w); }
    }
    m.px = xOf(m.i) + (xOf(m.to) - xOf(m.i)) * m.p; m.py = yOf(m.i) + (yOf(m.to) - yOf(m.i)) * m.p;
  }

  // straight along a row or column with nothing in the way. d: only if it's that way
  function sees(w, from, to, d = -1) {
    if (from === to) return true;
    const dx = xOf(to) - xOf(from), dy = yOf(to) - yOf(from); if (dx && dy) return false;
    const q = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3; if (d >= 0 && q !== d) return false;
    for (let i = next(from, q); i >= 0; i = next(i, q)) { if (!catOpen(w, i)) return false; if (i === to) return true; }
    return false;
  }
  // caught more than once since a cheese last got home: each time, the cats are slower to start, slower to run and stay away longer
  const kindly = w => Math.min(5, Math.max(0, w.inRow - 1));
  const catAt = c => c.p > 0.5 ? c.to : c.i;
  function spies(w, c, every) {
    const m = w.mouse; if (w.calm > 0 || m.state !== 'on' || safe(w, m.to)) return false;
    return sees(w, catAt(c), m.to, every ? -1 : c.dir) || (!safe(w, m.i) && sees(w, catAt(c), m.i, every ? -1 : c.dir));
  }
  function catPath(w, c, to) {
    const far = spread(to, i => catOpen(w, i)), path = []; if (far[c.to] < 0) return null;
    for (let i = c.to; i !== to;) { let b = -1; for (let d = 0; d < 4; d++) { const j = next(i, d); if (j >= 0 && far[j] >= 0 && far[j] === far[i] - 1) { b = j; if (d === c.dir) break; } } i = b; path.push(i); }
    return path;
  }
  // somewhere new to wander to, never by the mouse's door
  function wander(w, c, away) {
    const far = spread(c.to, i => catOpen(w, i)), door = w.map.plug, ok = far.list.filter(i => apart(i, door) > 5 && i !== c.to); let to;
    if (ok.length) {
      if (away) to = ok.reduce((a, b) => far[b] < 16 && apart(b, door) * 2 - far[b] * 0.5 > apart(a, door) * 2 - far[a] * 0.5 ? b : a);
      else {
        const some = ok.filter(i => far[i] >= 4 && far[i] <= 14), list = some.length ? some : ok; to = list[Math.floor(w.rnd() * list.length)];
        if (c.kind.id === 'curious' && w.noise && w.t - w.noise.t < 6 && w.rnd() < 0.5) to = list.reduce((a, b) => apart(b, w.noise.i) < apart(a, w.noise.i) ? b : a);   // what was that?
      }
      c.path = catPath(w, c, to) || [];
    } else c.path = [];
    c.state = 'walk'; c.away = !!away;
  }
  function rest(w, c, secs) { c.state = 'rest'; c.t = secs; c.turn = 0.7; c.path = []; }
  function look(w, c) { c.state = 'look'; c.t = 1.9; c.turn = 0.4; c.path = []; }
  function stepCat(w, c, dt) {
    const m = w.mouse; c.hurt = Math.max(0, (c.hurt || 0) - dt);
    if (c.state === 'gulp' || c.state === 'sleep') return;
    if (c.state === 'full') { c.t -= dt; if (c.t <= 0) wander(w, c, true); return; }
    if (c.state === 'wake') { c.t -= dt; if (c.t <= 0) wander(w, c); return; }
    if (c.state === 'alert') {
      c.t -= dt; if (c.t > 0) return;
      c.state = 'chase'; c.wind = c.kind.wind; c.seen = safe(w, m.to) ? c.seen : m.to; c.path = []; tell(w, 'chase', { cat: c });
    }
    const chasing = c.state === 'chase';
    if (chasing) {
      c.wind -= dt; if (spies(w, c, true)) c.seen = m.to;
      if (c.wind <= 0) { c.puffed = 2.5; c.to === c.i ? rest(w, c, 2.5) : (c.state = 'walk', c.path = []); tell(w, 'puffed', { cat: c }); }
    } else {
      c.puffed = Math.max(0, (c.puffed || 0) - dt);
      const touching = !safe(w, m.i) && !safe(w, m.to) && m.state === 'on' && w.calm <= 0 && Math.hypot(c.px - m.px, c.py - m.py) < 0.9;
      if (!c.puffed && (touching || spies(w, c, c.state === 'look'))) { const again = c.state === 'look'; c.state = 'alert'; c.t = c.pause = (again ? 0.6 : 1) * ALERT * (1 + 0.2 * kindly(w)); c.seen = m.to; c.path = []; tell(w, 'spot', { cat: c }); return; }
    }
    if (c.state === 'rest' || c.state === 'look') {
      c.t -= dt; c.turn -= dt;
      if (c.turn <= 0) { c.turn = c.state === 'look' ? 0.45 : 1.1; const on = [1, 3, 2].map(k => (c.dir + k) % 4).filter(d => catOpen(w, next(c.i, d))); if (on.length) c.dir = on[c.state === 'look' ? 0 : Math.floor(w.rnd() * on.length)]; }
      if (c.t <= 0) wander(w, c, c.state === 'look' && apart(c.i, w.map.plug) < 6);
      return;
    }
    let left = dt * c.speed * (chasing ? 1 - 0.09 * kindly(w) : 1) * (chasing ? c.kind.chase : c.away ? c.kind.walk * 1.5 : c.kind.walk);
    while (left > 0) {
      if (c.to === c.i) {
        if (c.state === 'chase') {
          if (c.seen === c.i) { if (apart(c.i, w.map.plug) < 3) wander(w, c, true); else look(w, c); tell(w, 'lost', { cat: c }); return; }   // nobody here
          c.path = catPath(w, c, c.seen) || []; if (!c.path.length) { look(w, c); return; }
        } else if (!c.path.length) {
          if (apart(c.i, w.map.plug) > 5 && w.rnd() < c.kind.rests) { rest(w, c, c.kind.sit * (0.7 + w.rnd() * 0.6)); return; }
          wander(w, c); if (!c.path.length) { rest(w, c, 1); return; }
        }
        const j = c.path.shift(); if (!catOpen(w, j)) { c.path = []; if (c.state === 'chase') { look(w, c); return; } continue; }
        c.to = j; c.p = 0; for (let d = 0; d < 4; d++) if (next(c.i, d) === j) c.dir = d;
      }
      const go = Math.min(left, 1 - c.p); c.p += go; left -= go; c.far += go;
      if (c.p >= 1 - 1e-6) { c.i = c.to; c.p = 0; }
    }
    c.px = xOf(c.i) + (xOf(c.to) - xOf(c.i)) * c.p; c.py = yOf(c.i) + (yOf(c.to) - yOf(c.i)) * c.p;
  }
  // after crates have moved: cats shut in fall asleep, and ones let out wake up
  function checkCats(w) {
    const m = w.mouse;
    for (const c of w.cats) {
      if (c.state === 'gulp' || c.to !== c.i) { w.changed = true; continue; }   // looked at again once it's on a square
      const far = spread(c.i, i => catOpen(w, i)), shut = far.list.length <= SMALL && !(m.state === 'on' && (far[m.i] >= 0 || far[m.to] >= 0));
      if (shut && c.state !== 'sleep' && c.state !== 'full') { c.state = 'sleep'; c.path = []; c.since = w.t; tell(w, 'night', { cat: c }); }
      else if (!shut && c.state === 'sleep') { c.state = 'wake'; c.t = 1.3; tell(w, 'wake', { cat: c }); }
    }
  }
  function caughtBy(w, c) {
    const m = w.mouse, here = Math.round(m.py) * C + Math.round(m.px); if (m.act) { const drop = m.act.cheese; if (m.act.kind !== 'strain') for (const q of m.act.crates) { q.px = xOf(q.i); q.py = yOf(q.i); } if (drop) m.held.push(drop.kind); m.act = null; }
    // the cheese stays where it was caught: on that square, or the nearest free ones
    const list = spread(here, i => mouseOpen(w, i)).list.filter(i => w.cell[i] === FLOOR && w.crateAt[i] < 0 && !w.loose.some(q => q.i === i));
    const dropped = m.held.map((kind, n) => ({ i: list[n] ?? w.map.plug, kind })); w.loose.push(...dropped);
    m.held = []; m.path = []; m.state = 'eaten'; c.state = 'gulp'; c.t = 0; w.gulp = { cat: c, t: 0 }; w.caught++; w.inRow++; w.calm = GULP + POP + CALM + 2 * kindly(w);
    for (const q of w.cats) if (q !== c && q.state !== 'sleep') { q.path = []; if (q.to === q.i) rest(w, q, GULP); else q.state = 'walk'; }
    tell(w, 'gulp', { cat: c, dropped });
  }
  function step(w, dt) {
    w.t += dt; w.calm = Math.max(0, w.calm - dt);
    if (w.gulp) {
      w.gulp.t += dt;
      if (w.gulp.t >= GULP) {
        const c = w.gulp.cat, m = w.mouse; w.gulp = null; c.state = 'full'; c.t = 2.2;
        Object.assign(m, { i: w.map.hole, to: w.map.hole, p: 0, px: xOf(w.map.hole), py: yOf(w.map.hole), dir: w.map.left ? 0 : 2, state: 'pop', t: 0 });
        for (const q of w.cats) if (q !== c && q.state !== 'sleep' && q.to === q.i) wander(w, q, true);
        w.changed = true; tell(w, 'pop');
      }
    }
    stepMouse(w, dt); if (w.home.length === w.total) return;
    if (w.changed) { w.changed = false; checkCats(w); }
    for (const c of w.cats) {
      stepCat(w, c, dt); const m = w.mouse;
      if (c.state === 'chase' && m.state === 'on' && !safe(w, m.i) && !safe(w, m.to) && Math.hypot(c.px - m.px, c.py - m.py) < TOUCH) { caughtBy(w, c); break; }
    }
    if ((w.checked = (w.checked || 0) + dt) > 1) { rescue(w, w.checked); w.checked = 0; }
  }

  /* ---------- help, and never being stuck ---------- */
  // what's wanted now: the squares to get to. With cheese in hand, home; otherwise any loose cheese
  const wanted = w => w.mouse.held.length ? [w.map.hole] : w.loose.map(q => q.i);
  /* The fewest crate moves that get the mouse to one of these squares (or flip a cheese to it), trying every one, nearest first:
     { d, pull, i } for the first move, [] if it can walk there already, or null if there's none within so many tries. */
  function wayOut(w, goals, tries = 400) {
    const want = new Set(goals), start = w.crates.filter(c => !c.gone).map(c => c.i), mouse = w.mouse.to, seen = new Set(), list = [{ crates: start, mouse, first: null, moves: 0 }], grab = !w.mouse.held.length;
    for (let k = 0; k < list.length && k < tries; k++) {
      const s = list[k], full = new Uint8Array(N); for (const i of s.crates) full[i] = 1;
      const open = i => i >= 0 && w.cell[i] !== BRICK && !full[i], far = spread(s.mouse, open);
      if (goals.some(i => far[i] >= 0)) return s.first || [];
      const key = Math.min(...far.list) + ':' + s.crates.slice().sort((a, b) => a - b); if (seen.has(key)) continue; seen.add(key);
      for (const i of far.list) for (let d = 0; d < 4; d++) {
        const j = next(i, d); if (j < 0 || !full[j]) continue;
        const a = next(j, d), b = next(j, d) < 0 ? -1 : next(a, d), two = a >= 0 && full[a], end = two ? b : a, back = next(i, (d + 2) % 4);
        const add = (crates, at, pull) => list.push({ crates, mouse: at, moves: s.moves + 1, first: s.first || { i, crate: j, d, pull } });
        if (end >= 0 && !full[end] && w.cell[end] === FLOOR) {
          if (grab && want.has(end)) return s.first || { i, crate: j, d, pull: false };
          add(s.crates.map(q => q === j ? a : two && q === a ? b : q), j, false);
        }
        if (w.cell[i] === FLOOR && open(back)) add(s.crates.map(q => q === j ? i : q), back, true);
      }
    }
    return null;
  }
  // what would help now: { crate, d, pull } or { square }
  function helpFor(w) {
    const m = w.mouse; if (m.state !== 'on' || m.act) return null;
    const goals = wanted(w); if (!goals.length) return null;
    const way = wayOut(w, goals); if (way === null) return null;
    if (!Array.isArray(way)) return { crate: w.crates[w.crateAt[way.crate]], d: way.pull ? (way.d + 2) % 4 : way.d, pull: way.pull, stand: way.i };
    const far = spread(m.to, i => mouseOpen(w, i)); return { square: goals.filter(i => far[i] >= 0).sort((a, b) => far[a] - far[b])[0] };
  }
  // shut in by crates with no way out in a few moves, or for a long time: the crate in the way falls to bits
  function rescue(w, dt) {
    const m = w.mouse, goals = wanted(w); if (!w.out || m.state !== 'on' || m.act || !goals.length) return;
    const far = spread(m.to, i => mouseOpen(w, i)); if (goals.some(i => far[i] >= 0)) { w.walled = w.noWay = 0; return; }
    w.walled += dt;
    const now = w.crates.map(c => c.gone ? '' : c.i).join() + m.held.length + goals; if (now !== w.triedAt) { w.triedAt = now; w.noWay = 0; w.hopeless = wayOut(w, goals) === null; }
    if (w.hopeless) w.noWay += dt;
    if (!(w.noWay > 5 || w.walled > WALLED)) return;
    const cost = new Float32Array(N).fill(1e9), came = new Int16Array(N).fill(-1), list = [m.to]; cost[m.to] = 0;   // the way through the fewest crates
    for (let k = 0; k < list.length; k++) for (let d = 0; d < 4; d++) { const i = list[k], j = next(i, d); if (j < 0 || w.cell[j] === BRICK) continue; const c = cost[i] + 1 + (w.crateAt[j] >= 0 ? 50 : 0); if (c < cost[j]) { cost[j] = c; came[j] = i; list.push(j); } }
    let i = goals.reduce((a, b) => cost[b] < cost[a] ? b : a), crate = null; if (cost[i] > 1e8) return;
    for (; i !== m.to; i = came[i]) if (w.crateAt[i] >= 0) crate = w.crates[w.crateAt[i]];
    if (crate) { crate.gone = true; w.crateAt[crate.i] = -1; w.changed = true; w.walled = w.noWay = 0; tell(w, 'crack', { crate }); }
  }

  /* ---------- pictures ----------
     All drawn here. Animals and cheeses are drawn in a square 100 wide, standing at 0, 0 (their feet), facing right, towards us or away. */
  const INK = '#3a2f45', TAU = Math.PI * 2;
  const MOUSE = { fur: '#9fb4cf', dark: '#7e95b4', light: '#eef3fa', pink: '#f2a3b0', scarf: '#1f9d8b' };
  const FUR = {   // one look for each temper
    sleepy: { fur: '#a58bc9', dark: '#8468ad', light: '#e9def6', eye: '#ffe27a', mark: 'tips' },
    curious: { fur: '#5fbfae', dark: '#3b9484', light: '#dff6ef', eye: '#ffd1e8', mark: 'spots' },
    quick: { fur: '#ef8467', dark: '#c95a41', light: '#ffe6d8', eye: '#c9f27a', mark: 'stripes' },
  };
  function shape(c, fill, line = INK, width = 3.5) { if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); } }
  const oval = (c, x, y, rx, ry, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); };
  function curve(c, points, width, col) {   // a thick line with an edge: tails and legs
    const draw = (w, s) => { c.beginPath(); c.moveTo(points[0], points[1]); points.length === 8 ? c.bezierCurveTo(...points.slice(2)) : points.length === 6 ? c.quadraticCurveTo(...points.slice(2)) : c.lineTo(points[2], points[3]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
    draw(width + 6, INK); draw(width, col);
  }
  // six cheeses, each its own shape, so each has its own outline to fill on the shelf. About 60 across, middle at 0, 0
  const CHEESE = [
    { col: '#ffcf3f', path: 'M-31 17V3L24 -21Q33 -12 31 17Z', more: c => { holes(c, '#e0a21c', [[-10, 7, 5], [12, 1, 7], [20, -10, 3.5]]); } },
    { col: '#e2503f', path: 'M0 -27A27 27 0 1 1 -.1 -27Z', more: c => { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 27, -1.1, 0); c.closePath(); shape(c, '#ffe08a', INK, 2.5); oval(c, -9, -9, 7, 4, -0.7); shape(c, 'rgba(255,255,255,.45)', null); } },
    { col: '#fff4dc', path: 'M0 -28Q5 -28 9 -20L31 17Q33 24 24 25H-24Q-33 24 -31 17L-9 -20Q-5 -28 0 -28Z', more: c => { c.beginPath(); c.moveTo(0, -15); c.lineTo(19, 16); c.lineTo(-19, 16); c.closePath(); shape(c, '#ffe7a6', null); } },
    { col: '#ffb03a', path: 'M-20 -24H20Q27 -24 27 -17V17Q27 24 20 24H-20Q-27 24 -27 17V-17Q-27 -24 -20 -24Z', more: c => { holes(c, '#d8811a', [[-12, -9, 7], [11, 4, 8], [-9, 13, 5], [13, -14, 4]]); } },
    { col: '#f7e9ff', path: 'M-31 15A31 33 0 0 1 31 15Q31 20 26 20H-26Q-31 20 -31 15Z', more: c => { holes(c, '#7f8fd6', [[-14, 5, 4], [0, -6, 4.5], [13, 7, 4], [5, 11, 2.5], [-7, -3, 2.5]]); } },
    { col: '#ffc2cf', path: 'M0 25Q-31 4 -29 -9Q-26 -25 -12 -23Q-3 -21 0 -12Q3 -21 12 -23Q26 -25 29 -9Q31 4 0 25Z', more: c => { oval(c, -13, -11, 6, 4, -0.6); shape(c, 'rgba(255,255,255,.6)', null); } },
  ].map(q => ({ ...q, at: null }));
  const holes = (c, col, list) => { c.fillStyle = col; for (const [x, y, r] of list) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } };
  const cheesePath = kind => CHEESE[kind].at || (CHEESE[kind].at = new Path2D(CHEESE[kind].path));
  function drawCheese(c, kind, x, y, size, empty, bites = 0) {
    c.save(); c.translate(x, y); c.scale(size / 62, size / 62); const p = cheesePath(kind);
    if (bites) { c.beginPath(); c.rect(-60, -60, 120, 120); [[27, -20, 15], [-24, -14, 14], [6, -24, 13]].slice(0, bites).forEach(([bx, by, r]) => { c.moveTo(bx + r, by); c.arc(bx, by, r, 0, TAU); }); c.clip('evenodd'); }
    if (empty) { c.fillStyle = '#4c2f14'; c.fill(p); c.globalAlpha = 0.35; c.fillStyle = CHEESE[kind].col; c.fill(p); c.globalAlpha = 1; c.setLineDash([8, 6]); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(p); }
    else { c.lineJoin = 'round'; c.fillStyle = CHEESE[kind].col; c.fill(p); CHEESE[kind].more(c); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(p); }
    c.restore();
  }
  // what the mouse carries: piled on its back, two side by side from the third
  function drawPile(c, held, x, y, size) { held.forEach((kind, n) => { const wide = held.length > 2; drawCheese(c, kind, x + (wide ? (n % 2 ? size * 0.42 : -size * 0.42) : 0), y - (wide ? Math.floor(n / 2) : n) * size * 0.62, size); }); }
  function eyes(c, x1, x2, y, r, o, white) {
    for (const x of x1 === x2 ? [x1] : [x1, x2]) {
      if (o.shut) { c.beginPath(); c.arc(x, y - r * 0.3, r * 0.85, 0.25, Math.PI - 0.25, o.happy); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke(); continue; }
      if (white) { oval(c, x, y, r * (o.wide ? 1.35 : 1.1), r * (o.wide ? 1.5 : 1.25)); shape(c, white, INK, 2.5); }
      oval(c, x + (o.gaze || 0), y, r * (white ? 0.5 : 0.85), r * (white ? 0.85 : 1)); shape(c, INK, null); oval(c, x + (o.gaze || 0) + r * 0.2, y - r * 0.35, r * 0.28, r * 0.28); shape(c, '#fff', null);
    }
  }
  // o: { view: 'side' | 'front' | 'back', far: how far it's run (the legs go by it), run: 0 or 1, held, shut, strain }
  function drawMouse(c, o) {
    const ph = o.far * 7.5, swing = Math.sin(ph) * o.run, bob = Math.abs(Math.cos(ph)) * 4 * o.run, held = o.held || [], M = MOUSE, lean = o.strain ? 0.16 : 0;
    c.lineCap = c.lineJoin = 'round';
    if (o.view === 'side') {
      const leg = (x, k, col) => { const a = Math.sin(ph + k) * o.run, up = Math.max(0, Math.cos(ph + k)) * 7 * o.run; curve(c, [x, -14 - bob, x + a * 13, -4 - up], 7, col); oval(c, x + a * 13 + 4, -3 - up, 7, 4); shape(c, M.pink, INK, 2.5); };
      curve(c, [-26, -18 - bob, -42, -6, -48, -34 + swing * 9, -66, -24 - swing * 9], 4, M.pink);
      leg(-16, Math.PI, M.dark); leg(16, 0, M.dark);
      c.save(); c.translate(0, -bob); c.rotate(lean);
      oval(c, 29, -57, 12, 13); shape(c, M.dark);                       // far ear
      c.beginPath(); c.moveTo(-33, -22); c.bezierCurveTo(-34, -46, 2, -48, 16, -38); c.bezierCurveTo(28, -26, 22, -8, 0, -8); c.bezierCurveTo(-18, -7, -32, -8, -33, -22); shape(c, M.fur);
      drawPile(c, held, -12, -54, 40);
      c.beginPath(); c.moveTo(8, -50); c.bezierCurveTo(20, -62, 40, -54, 46, -42); c.bezierCurveTo(54, -38, 60, -33, 58, -28); c.bezierCurveTo(50, -20, 26, -16, 14, -24); c.bezierCurveTo(4, -30, 3, -42, 8, -50); shape(c, M.fur);
      c.beginPath(); c.moveTo(56, -27); c.bezierCurveTo(46, -19, 28, -17, 18, -22); c.bezierCurveTo(30, -26, 46, -28, 56, -27); shape(c, M.light, null);
      oval(c, 12, -58, 15, 16); shape(c, M.fur); oval(c, 12, -57, 9, 10); shape(c, M.pink, null);
      eyes(c, 37, 37, -40, 5.5, o); oval(c, 59, -32, 5, 4.5); shape(c, '#e7748a', INK, 2.5);
      curve(c, [10, -22, 15, -15, 23, -17], 6, M.scarf); curve(c, [9, -21, 0, -18 - swing * 4, -7, -14 - swing * 7], 5, M.scarf);
      c.restore();
      leg(-22, 0, M.fur); leg(10, Math.PI, M.fur);
      return;
    }
    const back = o.view === 'back', feet = k => { const a = Math.sin(ph + k) * o.run; oval(c, k ? 13 : -13, -4 + a * 5 - Math.max(0, a) * 4, 9, 6); shape(c, M.pink, INK, 2.5); };
    if (!back) curve(c, [0, -16, 34, -4, 20 + swing * 8, -40, 44 + swing * 8, -36], 4, M.pink);
    feet(0); feet(Math.PI); c.save(); c.translate(0, -bob); c.rotate(swing * 0.04);
    if (!back) drawPile(c, held, 0, -78, 40);
    oval(c, 0, -24, 25, 21); shape(c, M.fur); if (!back) { oval(c, 0, -18, 15, 13); shape(c, M.light, null); }
    for (const q of [-1, 1]) { oval(c, q * 23, -62, 15, 16); shape(c, M.fur); if (!back) { oval(c, q * 23, -61, 9, 10); shape(c, M.pink, null); } }
    oval(c, 0, -46, 25, 21); shape(c, M.fur);
    if (!back) {
      oval(c, 0, -37, 13, 10); shape(c, M.light, null); eyes(c, -10, 10, -48, 5.5, o); oval(c, 0, -40, 5, 4); shape(c, '#e7748a', INK, 2.5);
      curve(c, [-17, -28, 0, -20, 17, -28], 6, M.scarf);
    } else { curve(c, [-18, -30, 0, -24, 18, -30], 6, M.scarf); curve(c, [0, -12, -18, 4, 16 + swing * 10, 8, 6 + swing * 14, 22], 4, M.pink); drawPile(c, held, 0, -34, 42); }
    c.restore();
  }
  function catHead(c, F, o) {   // facing us, middle at 0, 0, about 56 wide
    for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 27, -2); c.quadraticCurveTo(q * 31, -28, q * 25, -36); c.quadraticCurveTo(q * 12, -30, q * 5, -19); c.closePath(); shape(c, F.mark === 'tips' ? F.dark : F.fur); if (!o.back) { c.beginPath(); c.moveTo(q * 23, -14); c.quadraticCurveTo(q * 26, -24, q * 23, -29); c.quadraticCurveTo(q * 15, -25, q * 12, -19); c.closePath(); shape(c, '#f5b3bd', null); } }
    const puff = o.cheeks || 0; c.beginPath(); c.ellipse(0, 0, 30 + puff * 13, 23 + puff * 5, 0, 0, TAU); shape(c, F.fur);
    if (F.mark === 'stripes') { c.strokeStyle = F.dark; c.lineWidth = 5; c.beginPath(); for (const x of [-9, 0, 9]) { c.moveTo(x, -20); c.lineTo(x * 0.7, -12); } c.stroke(); }
    if (F.mark === 'spots') holes(c, F.dark, [[-17, -11, 5], [-9, -16, 3.5], [19, -9, 4.5]]);
    if (o.back) return;
    if (puff) for (const q of [-1, 1]) { oval(c, q * (22 + puff * 9), 7, 11 * puff, 10 * puff); shape(c, '#ffb9b0', null); }
    if (!o.mouth) { oval(c, 0, 9, 16 + puff * 8, 10); shape(c, F.light, null); }
    eyes(c, -12, 12, -4, 6, o, F.eye);
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); for (const q of [-1, 1]) for (const k of [-1, 1]) { c.moveTo(q * 20, 7 + k * 2); c.lineTo(q * (37 + puff * 8), 6 + k * 6); } c.stroke();
    if (o.mouth) { oval(c, 0, 12, 8 + 17 * o.mouth, 3 + 21 * o.mouth); shape(c, '#7c2c42'); oval(c, 0, 14 + 14 * o.mouth, 5 + 9 * o.mouth, 2 + 6 * o.mouth); shape(c, '#f58a9b', null); }
    else { c.beginPath(); c.moveTo(-7, 12); c.quadraticCurveTo(-3, 16, 0, 11); c.quadraticCurveTo(3, 16, 7, 12); c.lineWidth = 3; c.stroke(); if (o.lick) { oval(c, 6 * Math.sin(o.lick), 16, 5, 6); shape(c, '#f58a9b', INK, 2.5); } }
    c.beginPath(); c.moveTo(-5, 3); c.lineTo(5, 3); c.lineTo(0, 9); c.closePath(); shape(c, '#e7748a', INK, 2);
  }
  // o: the same, and sit, curl (asleep), cheeks and mouth (0 to 1), lick, belly (0 to 1)
  function drawCat(c, F, o) {
    c.lineCap = c.lineJoin = 'round';
    if (o.curl) {
      const b = Math.sin(o.curl * 2) * 2; oval(c, 0, -23 - b / 2, 42, 25 + b); shape(c, F.fur); marks(c, F, 0, -30, 26);
      c.save(); c.translate(-17, -22); c.scale(0.8, 0.8); catHead(c, F, { shut: true }); c.restore();
      curve(c, [39, -18, 44, 4, 14, 3, -12, -2], 11, F.mark === 'tips' ? F.dark : F.fur); return;
    }
    const ph = o.far * 5.2, swing = Math.sin(ph) * o.run, bob = Math.abs(Math.cos(ph)) * 4 * o.run;
    if (o.view === 'side' && !o.sit) {
      const leg = (x, k, col) => { const a = Math.sin(ph + k) * o.run, up = Math.max(0, Math.cos(ph + k)) * 9 * o.run; curve(c, [x, -24 - bob, x + a * 8, -14 - up, x + a * 18, -5 - up], 10, col); oval(c, x + a * 18 + 3, -4 - up, 8, 5); shape(c, F.light, INK, 2.5); };
      curve(c, [-36, -38 - bob, -62, -34, -50, -74 + swing * 6, -66 + swing * 5, -84], 9, F.mark === 'tips' ? F.dark : F.fur);
      leg(-24, Math.PI, F.dark); leg(24, 0, F.dark);
      c.beginPath(); c.moveTo(-42, -34 - bob); c.bezierCurveTo(-42, -60 - bob, -6, -58 - bob, 20, -58 - bob); c.bezierCurveTo(40, -56 - bob, 40, -18 - bob, 18, -18 - bob); c.bezierCurveTo(-8, -12 - bob, -42, -12 - bob, -42, -34 - bob); shape(c, F.fur);
      marks(c, F, -10, -48 - bob, 24); leg(-30, 0, F.fur); leg(17, Math.PI, F.fur);
      c.save(); c.translate(38, -60 - bob); c.scale(0.92, 0.92); catHead(c, F, { ...o, gaze: 2 }); c.restore(); return;
    }
    const back = o.view === 'back', belly = o.belly || 0, foot = k => { const a = Math.sin(ph + k) * o.run; oval(c, k ? 15 : -15, -5 + a * 6 - Math.max(0, a) * 4, 11, 7); shape(c, F.light, INK, 2.5); };
    if (!back) curve(c, [18, -14, 50, -6, 34 + swing * 6, -44, 52 + swing * 6, -60], 9, F.mark === 'tips' ? F.dark : F.fur);
    foot(0); foot(Math.PI);
    oval(c, 0, -28 - bob, 27 + belly * 9, 25 + belly * 2); shape(c, F.fur); if (!back) { oval(c, 0, -22 - bob, 16 + belly * 9, 17 + belly * 2); shape(c, F.light, null); } else marks(c, F, 0, -30 - bob, 18);
    c.save(); c.translate(0, -62 - bob); c.rotate(swing * 0.05); catHead(c, F, { ...o, back }); c.restore();
    if (back) curve(c, [0, -14, -26, 2, 22 + swing * 8, -2, 14 + swing * 14, 20], 9, F.mark === 'tips' ? F.dark : F.fur);
  }
  function marks(c, F, x, y, w) {
    if (F.mark === 'stripes') { c.strokeStyle = F.dark; c.lineWidth = 6; c.beginPath(); for (const k of [-0.9, -0.1, 0.7]) { c.moveTo(x + k * w, y - 8); c.lineTo(x + k * w - 3, y + 9); } c.stroke(); }
    if (F.mark === 'spots') holes(c, F.dark, [[x - w * 0.8, y + 2, 6], [x, y - 3, 7], [x + w * 0.7, y + 6, 5]]);
  }
  const viewOf = d => d === 1 ? 'front' : d === 3 ? 'back' : 'side';

  /* ---------- the floor, walls and crates, drawn once for each size ---------- */
  const canvas = (w, h) => { const q = document.createElement('canvas'); q.width = Math.max(1, Math.ceil(w)); q.height = Math.max(1, Math.ceil(h)); return q; };
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  function drawCrate(c, x, y, u) {
    c.save(); c.translate(x, y); c.scale(u / 100, u / 100); c.lineJoin = 'round';
    c.fillStyle = '#7a4a1f'; c.fillRect(0, 0, 100, 100); c.fillStyle = '#d99a4a'; c.fillRect(3, 3, 94, 94);
    c.fillStyle = '#c98738'; for (const q of [20, 40, 60, 80]) c.fillRect(q - 1.5, 16, 3, 68);
    c.strokeStyle = '#a5692a'; c.lineWidth = 20; c.beginPath(); c.moveTo(20, 80); c.lineTo(80, 20); c.stroke(); c.strokeStyle = '#eab265'; c.lineWidth = 14; c.stroke();
    c.strokeStyle = '#a5692a'; c.lineWidth = 3; c.fillStyle = '#eab265'; for (const [a, b, w, h] of [[3, 3, 94, 15], [3, 82, 94, 15], [3, 3, 15, 94], [82, 3, 15, 94]]) { c.fillRect(a, b, w, h); c.strokeRect(a + 1.5, b + 1.5, w - 3, h - 3); }
    c.fillStyle = '#f9d597'; c.fillRect(5, 5, 90, 3); holes(c, '#7a4a1f', [[10.5, 10.5, 3], [89.5, 10.5, 3], [10.5, 89.5, 3], [89.5, 89.5, 3]]);
    c.restore();
  }
  function drawBackground(s) {
    s.poses = new Map(); const { u, dpr } = s, { map } = s.w, b = s.back = canvas(s.mw * dpr, s.mh * dpr), c = b.getContext('2d'), cell = map.cell; c.scale(dpr, dpr);
    const X = i => (xOf(i) + 0.5) * u, Y = i => (yOf(i) + 0.5) * u, brickAt = (x, y) => x < 0 || y < 0 || x >= C || y >= R || cell[y * C + x] === BRICK;
    c.fillStyle = '#4b4a78'; c.fillRect(0, 0, s.mw, s.mh);
    for (let i = 0; i < N; i++) {
      if (cell[i] === BRICK) continue; const x = X(i), y = Y(i);
      c.fillStyle = safe(s.w, i) ? '#a9d79b' : (xOf(i) + yOf(i)) % 2 ? '#f6ead0' : '#f1e2c2'; c.fillRect(x - 0.3, y - 0.3, u + 0.6, u + 0.6);
    }
    // bricks, in rows across the whole wall, with a light top edge; then a shadow on the floor under each wall
    c.save(); c.beginPath(); c.rect(0, 0, s.mw, s.mh); for (let i = 0; i < N; i++) if (cell[i] !== BRICK) c.rect(X(i), Y(i), u, u); c.clip('evenodd');
    const bh = u / 4, bw = u / 2, tones = ['#6a69a0', '#62619a', '#7271a9', '#5c5b92'];
    for (let r = 0; r * bh < s.mh; r++) for (let k = -1; k * bw < s.mw; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * bh; c.fillStyle = tones[(k * 7 + r * 13 + 40) % 4]; c.fillRect(x + 1, y + 1, bw - 2, bh - 2); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x + 1, y + 1, bw - 2, 2); }
    c.restore();
    for (let i = 0; i < N; i++) if (cell[i] !== BRICK) {
      const x = X(i), y = Y(i); if (brickAt(xOf(i), yOf(i) - 1)) { c.fillStyle = 'rgba(50,35,70,.22)'; c.fillRect(x, y, u, u * 0.13); }
      c.fillStyle = '#35345c'; const e = Math.max(2, u * 0.045);
      if (brickAt(xOf(i), yOf(i) - 1)) c.fillRect(x, y - e, u, e); if (brickAt(xOf(i), yOf(i) + 1)) c.fillRect(x, y + u, u, e);
      if (brickAt(xOf(i) - 1, yOf(i))) c.fillRect(x - e, y, e, u); if (brickAt(xOf(i) + 1, yOf(i))) c.fillRect(x + u, y, e, u);
    }
    // the carpet's edge, and the mouse hole in the outside wall
    const mats = []; for (let i = 0; i < N; i++) if (safe(s.w, i) && i !== map.door) mats.push(i);
    const mx = Math.min(...mats.map(X)), my = Math.min(...mats.map(Y)); c.strokeStyle = '#fff'; c.lineWidth = u * 0.05; c.setLineDash([u * 0.14, u * 0.1]); box(c, mx + u * 0.13, my + u * 0.13, u * 2.74, u * 2.74, u * 0.25); c.stroke(); c.setLineDash([]);
    const q = map.left ? -1 : 1, hx = X(map.hole) + u / 2 + q * u * 0.5, hy = Y(map.hole) + u / 2; c.save(); c.translate(hx, hy); c.scale(q, 1);
    c.beginPath(); c.moveTo(-u * 0.14, -u * 0.5); c.quadraticCurveTo(u * 0.5, -u * 0.5, u * 0.5, 0); c.quadraticCurveTo(u * 0.5, u * 0.5, -u * 0.14, u * 0.5); c.closePath(); c.fillStyle = '#2a1f3a'; c.fill(); c.strokeStyle = '#f0c27a'; c.lineWidth = u * 0.09; c.stroke();
    c.beginPath(); c.moveTo(-u * 0.05, -u * 0.34); c.quadraticCurveTo(u * 0.36, -u * 0.34, u * 0.36, 0); c.quadraticCurveTo(u * 0.36, u * 0.34, -u * 0.05, u * 0.34); c.closePath(); c.fillStyle = '#ffb454'; c.globalAlpha = 0.55; c.fill(); c.restore();
    // the shelf: on the wall above the room, a space for each cheese in its own shape
    const n = s.w.total, sw = u * 4, sx = map.left ? 0.25 * u : s.mw - 0.25 * u - sw, sy = my - u; box(c, sx, sy + u * 0.02, sw, u * 0.9, u * 0.14); c.fillStyle = '#8a5a2b'; c.fill(); c.strokeStyle = '#4c2f14'; c.lineWidth = u * 0.05; c.stroke(); c.fillStyle = '#c98a48'; c.fillRect(sx + u * 0.06, sy + u * 0.74, sw - u * 0.12, u * 0.13);
    s.slots = Array.from({ length: n }, (_, k) => ({ x: sx + sw * (k + 0.5) / n, y: sy + u * 0.43, size: Math.min(u * 0.76, sw / n * 0.94) }));
    s.slots.forEach((p, kind) => drawCheese(c, kind, p.x, p.y, p.size, true));
    s.crateIs = canvas(u * dpr, u * dpr); const k = s.crateIs.getContext('2d'); k.scale(dpr, dpr); drawCrate(k, 0, 0, u);
  }

  /* ---------- sounds, made here (audio.js plays them) ---------- */
  const noise = (t, f) => { const k = t * f, i = Math.floor(k), h = n => { const v = Math.sin(n * 127.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }; return h(i) + (h(i + 1) - h(i)) * (k - i); };
  const glide = (t, a, b, secs) => Math.sin(TAU * (a * t + (b - a) * t * t / (2 * secs))), fade = (t, secs, up = 0.01) => Math.min(1, t / up) * Math.max(0, 1 - t / secs);
  const SOUNDS = {   // seconds, wave, how loud
    slide: [0.26, t => (noise(t, 1500) * 0.5 + noise(t, 340)) * fade(t, 0.26, 0.05), 0.3], drag: [0.52, t => (noise(t, 1100) * 0.4 + noise(t, 210)) * fade(t, 0.52, 0.08) * (0.7 + 0.3 * Math.sin(t * 60)), 0.35],
    knock: [0.16, t => (Math.sin(TAU * 130 * t) * 0.8 + noise(t, 2200) * 0.3) * Math.exp(-t * 32), 0.5], step: [0.03, t => noise(t, 3000) * fade(t, 0.03, 0.004), 0.07],
    cheese: [0.24, t => (t < 0.09 ? glide(t, 620, 700, 0.09) * fade(t, 0.1) : glide(t - 0.09, 930, 1240, 0.15) * fade(t - 0.09, 0.15)) * 0.8, 0.3], flip: [0.3, t => glide(t, 260, 900, 0.3) * fade(t, 0.3, 0.02), 0.25],
    mew: [0.34, t => { const f = TAU * (540 * t + 70 * Math.sin(t * 9) ); return (Math.sin(f) + 0.45 * Math.sin(2 * f) + 0.2 * Math.sin(3 * f)) * 0.5 * fade(t, 0.34, 0.05); }, 0.3],
    snap: [0.12, t => (noise(t, 1800) * 0.4 + glide(t, 420, 160, 0.12)) * fade(t, 0.12, 0.004), 0.4], gulp: [0.42, t => glide(t, 430, 90, 0.42) * fade(t, 0.42, 0.03) * (0.75 + 0.25 * Math.sin(t * 95)), 0.5],
    burp: [0.34, t => { const p = (t * (92 - 40 * t)) % 1; return ((p * 2 - 1) * 0.6 + noise(t, 500) * 0.35) * fade(t, 0.34, 0.03); }, 0.26], pop: [0.12, t => glide(t, 380, 980, 0.12) * fade(t, 0.12, 0.006), 0.35],
    crunch: [0.3, t => noise(t, 1500) * (Math.exp(-t * 30) + 0.8 * Math.exp(-Math.abs(t - 0.13) * 45)), 0.35], snore: [0.8, t => noise(t, 420) * Math.sin(Math.PI * t / 0.8) * (0.6 + 0.4 * Math.sin(t * 130)), 0.1], crack: [0.4, t => noise(t, 3200) * (Math.exp(-t * 20) + 0.6 * Math.exp(-Math.abs(t - 0.12) * 40) + 0.4 * Math.exp(-Math.abs(t - 0.22) * 50)), 0.4],
  };
  function sound(s, name) { if (!s.o.sounds || document.hidden) return; const [secs, wave, loud] = SOUNDS[name], key = 'pushSqueak ' + name; if (window.playNow && !playNow(key, secs, wave, loud)) playMade(key, secs, wave, loud); }
  /* One thing is said at a time, and nothing is cut off: while it's talking other lines are dropped, or the newest one that matters
     (must) waits its turn. gap: seconds before the same line again. */
  function say(s, line, gap = 0, must = false) {
    if (s.t - (s.saidAt[line] ?? -99) < gap) return;
    if (s.talking) { if (must) s.sayNext = { line, t: s.t }; return; }
    s.saidAt[line] = s.t; s.talking = true; const turn = ++s.turn, from = performance.now();
    const over = () => { if (st !== s || s.turn !== turn) return; clearTimeout(s.talkTimer); s.talkTimer = setTimeout(() => { if (st !== s || s.turn !== turn) return; s.talking = false; const n = s.sayNext; s.sayNext = null; if (n && s.t - n.t < 2.5) say(s, n.line); }, Math.max(60, 450 - (performance.now() - from))); };
    clearTimeout(s.talkTimer); s.talkTimer = setTimeout(over, 3000); Promise.resolve(s.o.say(LINES[line])).then(over, over);
  }

  /* ---------- starting, sizes, stopping ---------- */
  let st = null;
  const CSS = `
  .pushSqueak { position: absolute; inset: 0; overflow: hidden; background: #4b4a78; touch-action: none; user-select: none; -webkit-user-select: none; }
  .pushSqueak canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }`;
  function start(o) {
    stop();
    if (!document.getElementById('pushSqueakCss')) { const c = document.createElement('style'); c.id = 'pushSqueakCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'pushSqueak'; wrap.innerHTML = '<canvas></canvas>'; o.root.appendChild(wrap);
    const level = clamp(Math.round(+(o.level ?? 1)) || 0, 0, 3), seed = o.seed ?? Math.floor(Math.random() * 1e9), cv = wrap.firstChild;
    const s = st = { o, wrap, cv, c: cv.getContext('2d'), level, w: makeWorld(makeMap(level, seed), { rnd: random(seed + 1), cats: o.cats }), t: 0, rate: 1, paused: false, raf: 0, last: 0, began: Date.now(), cam: { x: 0, y: 0 },
      fingers: new Map(), drag: null, poke: null, shakes: new Map(), flying: [], bits: [], soon: [], onShelf: new Set(), saidAt: {}, turn: 0, touched: 0, gained: 0, help: null, helpAt: 0, mark: null, feast: null };
    layout(s);
    s.onSize = () => { if (st !== s) return; letGo(s); layout(s); draw(s); }; addEventListener('resize', s.onSize);
    s.onHide = () => { if (document.hidden) letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide);
    cv.addEventListener('pointerdown', e => down(s, e)); cv.addEventListener('pointermove', e => move(s, e)); cv.addEventListener('pointerup', e => up(s, e)); cv.addEventListener('pointercancel', e => up(s, e));
    s.raf = requestAnimationFrame(now => loop(s, now));
  }
  function stop() {
    const s = st; st = null; if (!s) return;
    cancelAnimationFrame(s.raf); clearTimeout(s.talkTimer); removeEventListener('resize', s.onSize); document.removeEventListener('visibilitychange', s.onHide); s.wrap.remove();
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; s.touched = s.t; s.raf = requestAnimationFrame(now => loop(s, now)); }
  /* The whole map on the screen: 21 by 13 squares and half a square of wall all round, so a square is about 57 pixels on a 1280 x 800
     tablet. With big, half as big again, and the view follows the mouse. */
  function layout(s) {
    const W = s.wrap.clientWidth || innerWidth, H = s.wrap.clientHeight || innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1);
    const all = Math.min(W / (C + 1), H / (R + 1)), u = Math.max(8, Math.floor(all * (s.o.big ? 1.5 : 1) * 4) / 4);
    Object.assign(s, { W, H, dpr, u, mw: (C + 1) * u, mh: (R + 1) * u }); s.cv.width = Math.round(W * dpr); s.cv.height = Math.round(H * dpr);
    drawBackground(s); follow(s, true);
  }
  function follow(s, now) {
    const m = s.w.mouse, place = (at, view, size) => size <= view ? (size - view) / 2 : clamp(at - view / 2, 0, size - view);
    const x = place((m.px + 1) * s.u, s.W, s.mw), y = place((m.py + 1) * s.u, s.H, s.mh), k = now || Math.hypot(x - s.cam.x, y - s.cam.y) < 0.1 ? 1 : 0.09; s.cam.x += (x - s.cam.x) * k; s.cam.y += (y - s.cam.y) * k;
  }
  function later(s, secs, fn) { s.soon.push({ t: s.t + secs, fn }); }
  function loop(s, now) {
    if (st !== s || s.paused) return;
    s.raf = requestAnimationFrame(n => loop(s, n));
    const dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 0; s.last = now;
    if (!s.wrap.offsetParent) return;   // covered up: nothing moves
    for (let n = 0; n < s.rate && st === s; n++) tick(s, dt);
    if (st === s) draw(s);
  }
  function tick(s, dt) {
    s.t += dt;
    if (s.soon.length) { const due = s.soon.filter(q => q.t <= s.t); if (due.length) { s.soon = s.soon.filter(q => q.t > s.t); for (const q of due) { q.fn(); if (st !== s) return; } } }
    for (const q of s.flying) q.p = Math.min(1, (s.t - q.t) / q.secs);
    for (const q of s.flying) if (q.p >= 1 && q.then) { q.then(); q.then = null; } s.flying = s.flying.filter(q => q.p < 1);
    for (const b of s.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.life -= dt; } s.bits = s.bits.filter(b => b.life > 0);
    if (s.feast) { feast(s, dt); return; }
    step(s.w, dt); const news = s.w.news; s.w.news = []; for (const n of news) { heard(s, n); if (st !== s) return; }
    steer(s); follow(s);
    const m = s.w.mouse; if (m.state === 'on' && (m.path.length || m.to !== m.i) && s.t - (s.stepAt || 0) > 0.13) { s.stepAt = s.t; sound(s, 'step'); }
    if (s.t - (s.snoreAt || 0) > 3.2 && s.w.cats.some(c => c.state === 'sleep')) { s.snoreAt = s.t; sound(s, 'snore'); }
    helpOut(s);
  }

  /* ---------- what happened: the sounds, words and little moves that go with it ---------- */
  const spot = (s, i) => ({ x: (xOf(i) + 1) * s.u, y: (yOf(i) + 1) * s.u });
  function bits(s, x, y, n, cols, speed = 3, up = 2) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = (0.3 + Math.random() * 0.7) * speed * s.u; s.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - up * s.u, g: 7 * s.u, life: 0.5 + Math.random() * 0.4, col: cols[k % cols.length], r: s.u * (0.04 + Math.random() * 0.05) }); } }
  const gained = s => { s.gained = s.t; s.help = null; s.helpAt = s.t; };
  function heard(s, n) {
    const w = s.w, m = w.mouse, here = { x: (m.px + 1) * s.u, y: (m.py + 1) * s.u };
    if (n.what === 'ready') {
      if (!s.begun) { s.begun = true; goTo(w, w.map.door); say(s, 'start', 0, true); s.touched = s.gained = s.t; later(s, 3.5, () => { if (!w.out && !s.help) showHelp(s, 60); }); }
    } else if (n.what === 'out') gained(s);
    else if (n.what === 'push' || n.what === 'pull') {
      sound(s, n.secs > 0.4 ? 'drag' : 'slide'); s.help = null; s.helpAt = s.t;
      const key = n.what, count = s[key + 's'] = (s[key + 's'] || 0) + 1; say(s, key, count <= 3 ? 1.5 : 14);
    } else if (n.what === 'heavy' || n.what === 'stuck') {
      n.crates.forEach(c => s.shakes.set(c.id, { t: s.t, d: n.d })); sound(s, 'knock'); if (n.what === 'heavy') say(s, 'heavy', 4, true);
    } else if (n.what === 'flip') {
      const a = spot(s, n.from); s.flying.push({ kind: n.kind, t: s.t, secs: m.act.secs, p: 0, x0: a.x, y0: a.y, mouse: true, high: 1.5 }); sound(s, 'flip');
    } else if (n.what === 'cheese') { sound(s, 'cheese'); bits(s, here.x, here.y - s.u * 0.4, 8, ['#ffcf3f', '#fff3c4', CHEESE[n.kind].col]); say(s, 'cheese', 2.5); gained(s); }
    else if (n.what === 'home') {
      n.kinds.forEach((kind, k) => { const to = s.slots[kind]; s.flying.push({ kind, t: s.t + k * 0.16, secs: 0.5, p: 0, x0: here.x, y0: here.y - s.u * 0.3, x1: to.x, y1: to.y, size: to.size, high: 0.9, then: () => { s.onShelf.add(kind); sound(s, 'cheese'); bits(s, to.x, to.y, 7, ['#fff', '#ffe27a'], 2, 1); } }); });
      if (w.home.length < w.total) say(s, 'home', 0, true); gained(s);
    } else if (n.what === 'spot') { sound(s, 'mew'); say(s, 'cat', 5, true); }
    else if (n.what === 'chase') say(s, 'run', 9);
    else if (n.what === 'gulp') {
      letGo(s); s.help = null; n.dropped.forEach(q => { const a = spot(s, q.i); s.flying.push({ kind: q.kind, t: s.t, secs: 0.45, p: 0, x0: here.x, y0: here.y, x1: a.x, y1: a.y, high: 0.8 }); });
      later(s, GULP * 0.3, () => sound(s, 'snap')); later(s, GULP * 0.58, () => { sound(s, 'gulp'); say(s, 'gulp', 0, true); }); later(s, GULP * 0.84, () => sound(s, 'burp'));
    } else if (n.what === 'pop') { sound(s, 'pop'); say(s, 'pop', 0); bits(s, here.x, here.y, 8, ['#fff', '#d9e6f7'], 2); s.touched = s.t; }
    else if (n.what === 'night') { say(s, 'night', 4, true); gained(s); } else if (n.what === 'wake') { sound(s, 'mew'); say(s, 'wake', 6); }
    else if (n.what === 'crack') { const a = spot(s, n.crate.i); sound(s, 'crack'); bits(s, a.x, a.y, 26, ['#d99a4a', '#a5692a', '#eab265'], 4); say(s, 'crack', 0, true); gained(s); }
    else if (n.what === 'done') later(s, 1.5, () => { letGo(s); s.feast = { t: 0, n: 0, at: 0, end: 0 }; s.help = null; });
  }

  /* ---------- fingers ----------
     Each finger is followed on its own. One that lands on a crate has hold of that crate until it lifts, and other fingers or a
     resting hand change nothing meanwhile. Otherwise the newest finger leads the mouse. */
  const at = (s, f) => ({ x: (f.x + s.cam.x) / s.u - 0.5, y: (f.y + s.cam.y) / s.u - 0.5 });   // in squares
  function put(s, f, e) { const q = s.cv.getBoundingClientRect(); f.x = e.clientX - q.left; f.y = e.clientY - q.top; return f; }
  // the square a finger means: the one it's on, or the nearest next to it that isn't wall
  function squareAt(s, p) {
    const x = clamp(Math.floor(p.x), 0, C - 1), y = clamp(Math.floor(p.y), 0, R - 1); let best = null;
    for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) { if (i < 0 || j < 0 || i >= C || j >= R || s.w.cell[j * C + i] === BRICK) continue; const q = (i === x && j === y ? 0 : 0.5) + Math.hypot(p.x - i - 0.5, p.y - j - 0.5); if (!best || q < best.q) best = { q, i: j * C + i }; }
    return best ? best.i : y * C + x;
  }
  function crateAt(s, p) {   // one that's lit has a bit of room round it; any other, its own square
    const lit = beside(s.w).map(b => ({ b, q: Math.max(Math.abs(p.x - xOf(b.crate.i) - 0.5), Math.abs(p.y - yOf(b.crate.i) - 0.5)) })).filter(q => q.q < 0.72).sort((a, b) => a.q - b.q)[0];
    const i = squareAt(s, p), id = s.w.crateAt[i]; return id >= 0 && !(lit && lit.q <= 0.5) ? s.w.crates[id] : lit ? lit.b.crate : null;
  }
  function down(s, e) {
    e.preventDefault(); if (st !== s || s.paused) return; s.touched = s.t; if (s.help && s.w.out) s.help = null;
    const f = put(s, { id: e.pointerId }, e); s.fingers.set(e.pointerId, f); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (s.feast) { bits(s, f.x + s.cam.x, f.y + s.cam.y, 10, PARTY); sound(s, 'pop'); return; }
    if (s.drag) return;
    const p = at(s, f), crate = crateAt(s, p);
    if (crate) { s.drag = { f, crate, x0: p.x, y0: p.y, cx: xOf(crate.i), cy: yOf(crate.i), on: false, last: 0, still: s.t, fx: f.x, fy: f.y, started: s.t, square: squareAt(s, p) }; s.leader = null; return; }
    s.leader = f; lead(s, f, true);
  }
  function lead(s, f, first) {
    const i = squareAt(s, at(s, f)), w = s.w, home = safe(w, i) && w.mouse.held.length > 0; if (!first && i === f.square) return; f.square = i;
    if (w.crateAt[i] >= 0 && !first) return;
    if (i === w.mouse.i && first && !w.mouse.path.length) { s.hop = s.t; sound(s, 'pop'); return; }
    const shut = beside(w).filter(b => b.push.ok), stuckHere = to => to === w.mouse.i && to !== i;
    if (first && !w.out && w.mouse.i === w.map.door && shut.length && !safe(w, i)) { s.poke = { crate: shut[0].crate, t: s.t }; return; }   // the first crate of all: a tap anywhere outside the room pushes it
    const goal = home ? w.map.hole : i, to = goTo(w, goal); s.wish = null;
    if (first && stuckHere(to)) shut.forEach(b => s.shakes.set(b.crate.id, { t: s.t, d: b.d }));   // no way there: these are what's in the way
    if (to >= 0) s.mark = { i: to, t: s.t }; else s.wish = { i: goal, t: s.t };   // busy pushing, or not out of the hole yet: in a moment
  }
  function move(s, e) {
    const f = s.fingers.get(e.pointerId); if (!f || st !== s) return; put(s, f, e); s.touched = s.t; if (s.feast) return;
    const g = s.drag;
    if (g && g.f === f) {
      if (Math.hypot(f.x - g.fx, f.y - g.fy) > 7) { g.fx = f.x; g.fy = f.y; g.still = s.t; }
      const p = at(s, f), dx = p.x - g.x0, dy = p.y - g.y0; if (!g.on && Math.max(Math.abs(dx), Math.abs(dy)) > 0.32) { g.on = true; g.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; }
    } else if (s.leader === f) lead(s, f, false);
  }
  function up(s, e) {
    const f = s.fingers.get(e.pointerId); s.fingers.delete(e.pointerId); if (!f || st !== s) return; if (s.leader === f) s.leader = null;
    const g = s.drag; if (!g || g.f !== f) return; s.drag = null; if (g.on || e.type === 'pointercancel' || s.feast) return;
    if (s.w.crateAt[g.square] !== g.crate.id) { s.leader = null; lead(s, f, true); return; }   // just beside it, on the floor: a tap there
    s.poke = { crate: g.crate, t: s.t };
  }
  function letGo(s) { s.drag = s.leader = s.poke = s.wish = null; s.fingers.clear(); }
  // a tap on a crate, and a crate being dragged: one square at a time, for as long as it's held
  function steer(s) {
    const w = s.w, m = w.mouse;
    if (s.wish && m.state === 'on' && !m.act) { const { i, t } = s.wish; s.wish = null; if (s.t - t < 2.5) { const to = goTo(w, i); if (to >= 0) s.mark = { i: to, t: s.t }; } }
    if (s.poke) {
      const { crate, t } = s.poke, near = [0, 1, 2, 3].some(d => next(m.to, d) === crate.i);
      if (m.state !== 'on' || crate.gone || s.t - t > 1) s.poke = null;
      else if (!near) { const to = goToCrate(w, crate); if (to >= 0) s.mark = { i: to, t: s.t }; else s.shakes.set(crate.id, { t: s.t, d: 0 }); s.poke = null; }
      else { m.path = []; const b = beside(w).find(q => q.crate === crate); if (b) { shift(w, b.d, false); s.poke = null; } }
    }
    const g = s.drag; if (!g || !g.on) return;
    if (m.state !== 'on' || g.crate.gone) { s.drag = null; return; } if (m.act) return;
    const near = [0, 1, 2, 3].find(d => next(m.to, d) === g.crate.i);
    if (near === undefined) { if (!g.ran) { g.ran = true; const to = goToCrate(w, g.crate, g.want); if (to < 0) goToCrate(w, g.crate); } return; }   // further off: the mouse goes to it first
    if (!g.ran) m.path = []; const b = beside(w).find(q => q.crate === g.crate); if (!b) return;
    const p = at(s, g.f), ax = DX[b.d], ay = DY[b.d], ahead = (p.x - g.x0 - xOf(g.crate.i) + g.cx) * ax + (p.y - g.y0 - yOf(g.crate.i) + g.cy) * ay;   // how far the finger is past the crate, away from the mouse
    const way = ahead > 0.3 ? 1 : ahead < -0.3 ? -1 : g.last && s.t - g.still > 0.32 ? g.last : 0; if (!way || s.t < (g.wait || 0)) return;
    const did = shift(w, b.d, way < 0); if (did === 'push' || did === 'pull') { g.last = way; if (Math.abs(ahead) <= 0.3) { const d = way > 0 ? b.d : (b.d + 2) % 4; g.cx += DX[d]; g.cy += DY[d]; } }   // going on by itself: the crate has left the finger behind, which doesn't mean the other way
    else { g.last = 0; g.wait = s.t + 1.1; }
  }

  /* ---------- help when nothing much is happening ---------- */
  function showHelp(s, secs) { const h = helpFor(s.w); if (h) { s.help = { ...h, until: s.t + secs }; s.helpAt = s.t; } return h; }
  function helpOut(s) {
    if (s.help && s.t > s.help.until) s.help = null;
    if (s.o.hint === false || s.help || s.drag || s.w.mouse.state !== 'on' || s.w.mouse.act || s.t - s.helpAt < HELP * 0.6) return;
    if (s.t - s.touched < HELP && s.t - s.gained < HELP * 2) return;   // nobody touching it, or touching it a lot and getting nowhere
    const h = showHelp(s, 8); s.helpAt = s.t; if (h) say(s, h.crate ? (h.pull ? 'pull' : 'push') : h.square === s.w.map.hole ? 'home' : 'cheese', 6);
  }

  /* ---------- the end: the cheeses in a row, counted, and a little feast ---------- */
  const PARTY = ['#ffcf3f', '#ef8467', '#5fbfae', '#a58bc9', '#fff'];
  const row = (s, k) => { const n = s.w.total, gap = Math.min(s.W / (n + 1), s.H * 0.27); return { x: s.W / 2 + (k - (n - 1) / 2) * gap, y: s.H * 0.66, size: gap * 0.74 }; };
  function feast(s, dt) {
    const f = s.feast; f.t += dt; if (f.t < 0.9 || (s.talking && f.t - f.at < 2.4)) return;
    if (f.n < s.w.total) { if (f.t - f.at < 0.75) return; f.n++; f.at = f.t; sound(s, 'cheese'); say(s, 'n' + f.n); const q = row(s, f.n - 1); bits(s, q.x + s.cam.x, q.y + s.cam.y - q.size / 2, 9, PARTY); return; }
    if (!f.end) { if (f.t - f.at < 0.8) return; f.end = f.at = f.t; say(s, 'all'); s.o.sfx && s.o.sfx('home'); for (const secs of [0.9, 1.4, 1.9]) later(s, secs, () => sound(s, 'crunch')); for (let k = 0; k < 6; k++) later(s, k * 0.25, () => bits(s, s.cam.x + s.W * (0.12 + Math.random() * 0.76), s.cam.y + s.H * 0.3, 16, PARTY, 5)); return; }
    if (f.t - f.end > 2.8) { const o = s.o, w = s.w, r = { wrong: 0, caught: w.caught, cheeses: w.total, ms: Date.now() - s.began }; stop(); o.onDone(r); }
  }
  function drawFeast(s, c) {
    const f = s.feast, { W, H } = s, show = Math.min(1, f.t / 0.5); c.save(); c.globalAlpha = show;
    c.fillStyle = '#bfe3ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#9fd08c'; c.beginPath(); c.moveTo(0, H * 0.42); c.quadraticCurveTo(W * 0.3, H * 0.3, W * 0.6, H * 0.4); c.quadraticCurveTo(W * 0.85, H * 0.47, W, H * 0.38); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    // the picnic cloth
    c.save(); c.beginPath(); c.moveTo(W * 0.06, H * 0.56); c.lineTo(W * 0.94, H * 0.56); c.lineTo(W, H * 0.86); c.lineTo(0, H * 0.86); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.clip(); c.fillStyle = 'rgba(226,80,63,.35)'; for (let x = 0; x < W; x += H * 0.12) c.fillRect(x, 0, H * 0.06, H); for (let y = H * 0.56; y < H; y += H * 0.08) c.fillRect(0, y, W, H * 0.04); c.restore();
    const party = f.end ? f.t - f.end : 0;
    // the cats come along too, once it's all counted
    s.w.cats.forEach((q, k) => { if (!f.end) return; const side = k % 2 ? -1 : 1, x = W / 2 + side * (W * (0.24 + 0.13 * (k >> 1)) + (1 - Math.min(1, party * 1.6)) * W * 0.5); c.save(); c.translate(x, H * 0.54); c.scale(H / 480, H / 480); drawCat(c, FUR[q.kind.id], { view: 'front', far: f.t, run: party < 0.62 ? 1 : 0, shut: party > 0.7, happy: true, lick: party > 0.7 ? f.t * 9 : 0 }); c.restore(); });
    for (let k = 0; k < s.w.total; k++) { const q = row(s, k), since = k < f.n ? f.t - (k === f.n - 1 ? f.at : 0) : -1, hop = f.end ? Math.abs(Math.sin(party * 7 + k)) * 0.16 : k === f.n - 1 && since < 0.5 ? Math.sin(since * TAU) * 0.4 : 0; drawCheese(c, k, q.x, q.y - hop * q.size, q.size * (k < f.n ? 1.12 : 0.9), false, clamp(Math.floor((party - 0.9 - k * 0.07) / 0.5) + 1, 0, 3)); }
    // the mouse goes along behind the row, counting
    const q = row(s, clamp(f.n - 1, 0, s.w.total - 1)), goal = f.end ? W / 2 : q.x; s.partyX = s.partyX === undefined ? row(s, 0).x - W * 0.1 : s.partyX + (goal - s.partyX) * 0.14; const going = Math.abs(goal - s.partyX) > W * 0.012;
    c.save(); c.translate(s.partyX, H * 0.52 - (f.end ? Math.abs(Math.sin(party * 6)) * H * 0.07 : 0)); c.scale(H / 380 * (going && goal < s.partyX ? -1 : 1), H / 380); drawMouse(c, { view: going ? 'side' : 'front', far: s.t * 3.4, run: going ? 1 : 0, shut: !!f.end, happy: true }); c.restore();
    if (f.n && !f.end) { const k = Math.min(1, (f.t - f.at) / 0.18), z = H * 0.17 * (0.6 + 0.4 * k); c.font = `900 ${z}px system-ui, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = z * 0.16; c.strokeStyle = INK; c.strokeText(f.n, q.x, H * 0.95); c.fillStyle = '#ffcf3f'; c.fillText(f.n, q.x, H * 0.95); }
    c.restore();
  }

  /* ---------- drawing a frame ---------- */
  // key: this pose comes round again and again, so it's drawn once and kept (a run is 12 poses). Much less work for the tablet
  function animal(s, px, py, flip, size, fn, key) {
    const { c, u, dpr } = s, k = u * size / 100, x = (px + 1) * u, y = (py + 1.4) * u;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    if (!key) { c.scale(k, k); fn(c); c.restore(); return; }
    let pose = s.poses.get(key);
    if (!pose) { if (s.poses.size > 260) s.poses.clear(); pose = canvas(u * 2.6 * dpr, u * 2.9 * dpr); const q = pose.getContext('2d'); q.scale(dpr, dpr); q.translate(u * 1.3, u * 2.45); q.scale(k, k); fn(q); s.poses.set(key, pose); }
    c.drawImage(pose, -u * 1.3, -u * 2.45, u * 2.6, u * 2.9); c.restore();
  }
  const POSES = 12, poseOf = (far, legs) => (((Math.floor(far * legs / TAU * POSES) % POSES) + POSES) % POSES), farOf = (pose, legs) => pose * TAU / POSES / legs;
  function cheese(s, kind, x, y, size) {   // the same for the cheeses on the floor and the shelf
    const key = 'cheese' + kind + size; let pose = s.poses.get(key), z = size * 1.2;
    if (!pose) { pose = canvas(z * s.dpr, z * s.dpr); const q = pose.getContext('2d'); q.scale(s.dpr, s.dpr); drawCheese(q, kind, z / 2, z / 2, size); s.poses.set(key, pose); }
    s.c.drawImage(pose, x - z / 2, y - z / 2, z, z);
  }
  function arrow(c, x, y, d, size, col) { c.save(); c.translate(x, y); c.rotate(d * Math.PI / 2); c.scale(size, size); c.lineJoin = 'round'; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0, -0.46); c.lineTo(0, -0.18); c.lineTo(-0.46, -0.18); c.lineTo(-0.46, 0.18); c.lineTo(0, 0.18); c.lineTo(0, 0.46); c.closePath(); c.lineWidth = 0.2; c.strokeStyle = INK; c.stroke(); c.fillStyle = col; c.fill(); c.restore(); }
  function draw(s) {
    const { c, u, w, dpr, cam } = s, m = w.mouse; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (s.feast && s.feast.t > 0.5) { drawFeast(s, c); drawBits(s, c); return; }
    if (s.W > s.mw || s.H > s.mh) { c.fillStyle = '#4b4a78'; c.fillRect(0, 0, s.W, s.H); }
    c.translate(-cam.x, -cam.y); c.drawImage(s.back, 0, 0, s.mw, s.mh);
    for (const kind of s.onShelf) { const q = s.slots[kind]; cheese(s, kind, q.x, q.y, q.size); }
    if (s.mark && s.t - s.mark.t < 0.7) { const q = spot(s, s.mark.i), k = (s.t - s.mark.t) / 0.7; c.globalAlpha = 1 - k; c.strokeStyle = '#1f9d8b'; c.lineWidth = u * 0.08; c.beginPath(); c.arc(q.x, q.y, u * (0.18 + 0.28 * k), 0, TAU); c.stroke(); c.globalAlpha = 1; }
    // what each cat can see: a pale beam the way it's facing, that stops at a crate or a wall
    for (const q of w.cats) if (['walk', 'rest', 'look', 'alert', 'chase'].includes(q.state) && w.calm <= 0) beam(s, c, q);
    const hopping = new Set(s.flying.filter(q => q.x1 !== undefined).map(q => q.kind));
    for (const q of w.loose) if (!hopping.has(q.kind)) { const a = spot(s, q.i), b = Math.sin(s.t * 3 + q.kind) * u * 0.03; c.fillStyle = 'rgba(60,40,70,.2)'; c.beginPath(); c.ellipse(a.x, a.y + u * 0.27, u * 0.26, u * 0.07, 0, 0, TAU); c.fill(); cheese(s, q.kind, a.x, a.y - u * 0.02 + b, u * 0.68); }
    // crates, and arrows on the ones it can move now
    for (const q of w.crates) if (!q.gone) { const k = s.shakes.get(q.id), since = k ? s.t - k.t : 1; let x = 0; if (since < 0.4) x = Math.sin(since * 50) * (0.4 - since) * u * 0.16; else if (k) s.shakes.delete(q.id); c.drawImage(s.crateIs, (q.px + 0.5) * u + (k && k.d % 2 ? 0 : x), (q.py + 0.5) * u + (k && k.d % 2 ? x : 0), u, u); }
    const lit = s.drag && s.drag.on ? beside(w).filter(b => b.crate === s.drag.crate) : beside(w), glow = 0.6 + 0.4 * Math.sin(s.t * 6);
    for (const b of lit) {
      const ways = [b.push.ok && b.d, b.pull && (b.d + 2) % 4].filter(d => d !== false); if (!ways.length) continue;
      const x = (b.crate.px + 0.5) * u, y = (b.crate.py + 0.5) * u, two = ways.length > 1; c.fillStyle = `rgba(255,244,170,${0.25 + 0.2 * glow})`; c.fillRect(x, y, u, u); c.strokeStyle = '#fff6b8'; c.lineWidth = u * 0.09; c.strokeRect(x + u * 0.045, y + u * 0.045, u * 0.91, u * 0.91);
      for (const d of ways) { const push = d === b.d, far = two ? 0.24 : 0, move = Math.sin(s.t * 6) * 0.03; arrow(c, x + u * (0.5 + DX[d] * (far + move)), y + u * (0.5 + DY[d] * (far + move)), d, u * (two ? (push ? 0.5 : 0.38) : 0.62), push ? '#8be04e' : '#7cc7ff'); }
    }
    if (s.help) drawHelp(s, c);
    const all = [...w.cats.map(q => ({ y: q.py, go: () => cat(s, c, q) })), { y: m.py + 0.01, go: () => mouse(s, c) }].sort((a, b) => a.y - b.y); for (const q of all) q.go();
    for (const q of s.flying) { if (s.t < q.t) { drawCheese(c, q.kind, q.x0, q.y0, u * 0.5); continue; } const x1 = q.mouse ? (m.px + 1) * u : q.x1, y1 = q.mouse ? (m.py + 0.6) * u : q.y1; drawCheese(c, q.kind, q.x0 + (x1 - q.x0) * q.p, q.y0 + (y1 - q.y0) * q.p - Math.sin(q.p * Math.PI) * q.high * u, q.size || u * 0.68); }
    if (w.gulp) gulp(s, c, w.gulp);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); if (s.feast) drawFeast(s, c); drawBits(s, c);
  }
  function drawBits(s, c) { for (const b of s.bits) { c.globalAlpha = Math.min(1, b.life * 3); c.fillStyle = b.col; c.beginPath(); c.arc(b.x - s.cam.x, b.y - s.cam.y, b.r, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  function beam(s, c, q) {
    const { u, w } = s, from = catAt(q); let n = 0, i = next(from, q.dir); while (catOpen(w, i)) { n++; i = next(i, q.dir); } if (!n) return;
    const hot = q.state === 'chase' || q.state === 'alert', len = (n + 0.5 - ((q.px - xOf(from)) * DX[q.dir] + (q.py - yOf(from)) * DY[q.dir])) * u; c.save(); c.translate((q.px + 1) * u, (q.py + 1) * u); c.rotate(q.dir * Math.PI / 2);
    const g = c.createLinearGradient(0, 0, len, 0), col = hot ? '255,120,70' : '255,214,60'; g.addColorStop(0, `rgba(${col},.5)`); g.addColorStop(1, `rgba(${col},.2)`); c.fillStyle = g;
    c.beginPath(); c.moveTo(u * 0.2, -u * 0.12); c.lineTo(Math.min(len, u * 1.5), -u * 0.36); c.lineTo(len, -u * 0.36); c.lineTo(len, u * 0.36); c.lineTo(Math.min(len, u * 1.5), u * 0.36); c.lineTo(u * 0.2, u * 0.12); c.fill(); c.restore();
  }
  function cat(s, c, q) {
    if (q.state === 'gulp') return; const { u } = s, F = FUR[q.kind.id], x = (q.px + 1) * u, y = (q.py + 1) * u, going = (q.state === 'walk' || q.state === 'chase') && q.to !== q.i;
    c.fillStyle = 'rgba(60,40,70,.22)'; c.beginPath(); c.ellipse(x, y + u * 0.4, u * 0.42, u * 0.12, 0, 0, TAU); c.fill();
    const jump = q.state === 'alert' ? Math.abs(Math.sin(Math.min(1, (q.pause - q.t) * 3) * Math.PI)) * 0.25 : 0, blink = (s.t + q.kind.sit) % 3.7 < 0.14, pose = going ? poseOf(q.far, 5.2) : 0, wide = q.state === 'alert' || q.state === 'chase', shut = blink || q.puffed > 0, still = !['full', 'wake'].includes(q.state);
    animal(s, q.px, q.py - jump, q.dir === 2, 1, c => {
      if (q.state === 'sleep') drawCat(c, F, { curl: poseOf(s.t, 2) * Math.PI / POSES + 0.01 });
      else if (q.state === 'full') drawCat(c, F, { view: 'front', far: 0, run: 0, belly: 1, shut: true, happy: true, lick: s.t * 8 });
      else if (q.state === 'wake') drawCat(c, F, { view: 'front', far: 0, run: 0, shut: true, mouth: Math.sin(clamp(q.t / 1.3, 0, 1) * Math.PI) * 0.6 });
      else drawCat(c, F, { view: viewOf(q.dir), far: farOf(pose, 5.2), run: going ? 1 : 0, wide, shut });
    }, still && (q.state === 'sleep' ? q.kind.id + 'asleep' + poseOf(s.t, 2) : [q.kind.id, viewOf(q.dir), going, pose, wide, shut].join()));
    if (q.state === 'alert') { const k = Math.min(1, (q.pause - q.t) * 6), r = u * 0.34 * k, by = y - u * (1.05 + jump); c.beginPath(); c.arc(x, by, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = u * 0.06; c.stroke(); c.fillStyle = '#e2503f'; c.beginPath(); c.roundRect(x - r * 0.18, by - r * 0.68, r * 0.36, r * 0.8, r * 0.16); c.fill(); c.beginPath(); c.arc(x, by + r * 0.46, r * 0.2, 0, TAU); c.fill(); }
    if (q.state === 'sleep') for (let k = 0; k < 3; k++) { const p = (s.t * 0.45 + k / 3) % 1, z = u * (0.2 + p * 0.24), zx = x + u * (0.1 + p * 0.35), zy = y - u * (0.3 + p * 0.95); c.globalAlpha = Math.sin(p * Math.PI); c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(zx, zy); c.lineTo(zx + z, zy); c.lineTo(zx, zy + z); c.lineTo(zx + z, zy + z); c.strokeStyle = '#fff'; c.lineWidth = u * 0.17; c.stroke(); c.strokeStyle = '#5b4b8a'; c.lineWidth = u * 0.08; c.stroke(); c.globalAlpha = 1; }
  }
  function mouse(s, c) {
    const { u, w } = s, m = w.mouse; if (m.state === 'eaten') return;
    const pop = m.state === 'pop' ? m.t / POP : 1, out = w.map.left ? -1 : 1, going = m.to !== m.i, strain = m.act && m.act.kind === 'strain', hop = s.hop && s.t - s.hop < 0.3 ? Math.sin((s.t - s.hop) / 0.3 * Math.PI) * 0.25 : 0, size = 1.04 * (pop < 1 ? 0.35 + 0.65 * Math.min(1, pop * 1.5) + Math.sin(pop * Math.PI) * 0.18 : 1);
    const x = m.px + (1 - Math.min(1, pop * 1.5)) * out * 0.6 + (strain ? Math.sin(s.t * 60) * 0.025 : 0);
    c.fillStyle = 'rgba(60,40,70,.22)'; c.beginPath(); c.ellipse((x + 1) * u, (m.py + 1.38) * u, u * 0.36, u * 0.1, 0, 0, TAU); c.fill();
    const pulling = m.act && m.act.kind === 'pull', hard = strain || (m.act && m.act.n > 1) || pulling, shut = strain || (s.t % 4.1 < 0.13), pose = going ? poseOf(pulling ? -m.far : m.far, 7.5) : 0;
    animal(s, x, m.py - hop, m.dir === 2, size, c => drawMouse(c, { view: viewOf(m.dir), far: farOf(pose, 7.5), run: going ? 1 : 0, held: m.held, strain: hard, shut }), pop >= 1 && ['mouse', viewOf(m.dir), going, pose, m.held.join(''), !!hard, !!shut].join());
  }
  // the gulp: a great big cat, mouth open, in goes the mouse, cheeks out, down it goes, and a little burp
  function gulp(s, c, g) {
    const { u } = s, k = g.t / GULP, q = g.cat, F = FUR[q.kind.id], big = 3.1 * Math.min(1, 0.45 + k * 5), x = clamp((q.px + 1) * u - s.cam.x, u * 1.6, s.W - u * 2) + s.cam.x, y = clamp((q.py + 1.9) * u - s.cam.y, u * 3.4, s.H - u * 0.2) + s.cam.y, grow = (a, b) => clamp((k - a) / (b - a), 0, 1);
    const mouth = k < 0.3 ? Math.min(1, k / 0.12) * (1 - grow(0.24, 0.3)) : k > 0.84 ? Math.sin(grow(0.84, 0.97) * Math.PI) * 0.3 : 0, cheeks = Math.min(grow(0.28, 0.33), 1 - grow(0.6, 0.68)) * (1 + Math.sin(k * 60) * 0.12), belly = grow(0.64, 0.74);
    c.save(); c.translate(x, y); c.scale(big * u / 100, big * u / 100); c.save(); c.scale(1 + Math.sin(grow(0.6, 0.74) * Math.PI) * 0.06, 1 - Math.sin(grow(0.6, 0.74) * Math.PI) * 0.07);
    drawCat(c, F, { view: 'front', far: 0, run: 0, sit: true, mouth, cheeks, belly, wide: k < 0.55, shut: k > 0.66, happy: true, lick: k > 0.7 && k < 0.84 ? k * 50 : 0 }); c.restore();
    if (k < 0.24) { const p = k / 0.24, t = 0.42 * (1 - p * 0.55); c.save(); c.translate(-46 + 46 * p, -22 - Math.sin(p * Math.PI * 0.8) * 50 * (1 - p) - 20 * p); c.rotate(p * 5); c.scale(t, t); drawMouse(c, { view: 'side', far: k * 9, run: 1, wide: true }); c.restore(); }
    if (k > 0.86) { const p = grow(0.86, 1); c.globalAlpha = 1 - p; c.fillStyle = '#d8f0c8'; for (const [dx, dy, r] of [[0, 0, 8], [10, -7, 6], [-9, -6, 5]]) { c.beginPath(); c.arc(30 + p * 22 + dx, -56 - p * 20 + dy, r * (0.6 + p), 0, TAU); c.fill(); } }
    c.restore();
  }
  function drawHelp(s, c) {
    const { u } = s, h = s.help, i = h.crate ? h.crate.i : h.square, a = spot(s, i), k = 0.5 + 0.5 * Math.sin(s.t * 5);
    const x = clamp(a.x, s.cam.x + u, s.cam.x + s.W - u), y = clamp(a.y, s.cam.y + u, s.cam.y + s.H - u); if (Math.hypot(x - a.x, y - a.y) > u * 0.8) { arrow(c, x, y, Math.atan2(a.y - y, a.x - x) / (Math.PI / 2), u * (0.9 + k * 0.2), '#ffcf3f'); return; }   // off the screen: that way
    c.strokeStyle = `rgba(255,255,255,${0.6 + 0.4 * k})`; c.lineWidth = u * 0.16; box(c, a.x - u * (0.56 + k * 0.1), a.y - u * (0.56 + k * 0.1), u * (1.12 + k * 0.2), u * (1.12 + k * 0.2), u * 0.22); c.stroke(); c.strokeStyle = '#ff9d1e'; c.lineWidth = u * 0.08; c.stroke();
    if (h.crate) arrow(c, a.x + DX[h.d] * u * (0.75 + k * 0.2), a.y + DY[h.d] * u * (0.75 + k * 0.2), h.d, u * 0.6, '#ffcf3f');
  }

  window.PushAndSqueak = { start, stop, pause, resume, LINES, _st: () => st,
    _rules: { C, R, makeMap, makeWorld, step, goTo, goToCrate, shift, beside, canPush, canPull, sees, wayOut, helpFor, next, spread, random, mouseOpen, catOpen, SMALL, RUN, PUSH, LOAD, CATS },
    // what would help next, as a place to tap or a drag, on the screen: for the tests to play by
    _next: () => { const s = st; if (!s || s.feast || s.w.mouse.state !== 'on' || s.w.mouse.act) return null; const h = helpFor(s.w); if (!h) return null; const q = s.cv.getBoundingClientRect(), on = i => { const a = spot(s, i); return [q.left + a.x - s.cam.x, q.top + a.y - s.cam.y]; };
      const way = i => on([s.w.mouse.i, ...(wayTo(s.w, s.w.mouse.i, i) || [])].filter(j => { const a = spot(s, j); return a.x - s.cam.x > s.u / 2 && a.y - s.cam.y > s.u / 2 && a.x - s.cam.x < s.W - s.u / 2 && a.y - s.cam.y < s.H - s.u / 2 || s.mw <= s.W + s.u; }).pop() ?? i);   // as far along the way as can be seen
      return h.crate ? { from: on(h.crate.i), to: on(next(h.crate.i, h.d)), stand: way(h.stand), near: s.w.mouse.i === h.stand } : { tap: way(h.square) }; },
    _sprites: { drawMouse, drawCat, drawCheese, drawCrate, FUR } };
})();
