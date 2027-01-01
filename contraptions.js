/* Crazy Contraptions. A machine on a pegboard does one thing after another (a ball rolls, dominoes fall, a fan blows, a guinea pig
   runs) until something good happens at the end: a bell rings, a puppy gets its dinner, a rocket goes up. Some of its parts are missing
   and wait in the tray at the side. They drag them in and press GO. If it doesn't get to the end, everything goes back to where
   it started, the parts they put in stay, and the place it got to glows.
   Levels: 1 the machine nearly works, with a part or two missing near the end and a faint picture where each goes; 2 more
     missing, with empty places that only show their size, and one part too many; 3 most of it is missing, parts go anywhere on the grid,
     and a tap turns one round. Any way that gets to the end counts.
   Parts: ball, claw (lets a ball go: at once, or when its wire says), balloon, ramp, plank, dominoes, seesaw, spring, tube, cannon, button,
     bucket, hatch, fan, belt, motor, gears, winder, cactus, toaster and a guinea pig. A button, a bucket or a winder sets off everything
     with its own colour, along a wire.
   The machines are in MACHINES, as text. run-tests.py checks that every one can be done, and that none works with a part left out.
   What happens is worked out in steps of a 120th of a second (step), always the same way, so the same parts in the same places always do
     the same thing. Parts that catch something let it go again from the same place at the same speed, so small differences don't add up.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Contraptions.start({ root, machine, hint, sounds, say(text), onDone({ tries, fails, wrong, machine }) })
     machine: one of list(level); fails: runs with every place filled that didn't get there       Contraptions.stop() */
(() => {
  // goals' own lines are added from GOALS, below
  const LINES = { drag: 'Drag it!', press: 'Press go!', ball: 'Ball!', roll: 'Roll!', tip: 'Knock knock!', up: 'Up!', boing: 'Boing!', whee: 'Whee!', boom: 'Boom!', push: 'Push!', in: 'In!', drop: 'Drop!', blow: 'Blow!', turn: 'Turn!', toast: 'Toast!', run: 'Run!', pop: 'Pop!', oops: 'Uh oh!', done: 'You did it!' };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const U = 80, DT = 1 / 120, FALL = 1000, TOPV = 420;   // U: a place on the grid; speeds are in pixels (of the scene) a second
  const WIND = 170;      // steps a winder has to be turned for
  const LATE = 36;       // steps a signal takes to run along its wire
  const clampTo = (v, a, b) => Math.max(a, Math.min(b, v)), near = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

  /* ---------- the parts ----------
     w, h: places it takes up. layer 'floor': it only uses the bottom edge of its places, so something can stand on it.
     floor: it has a ledge of its own along the bottom. lines: what things roll on, in its own pixels (turned with it).
     turns: a tap turns it round. zone: [x, y, w, h] where things touch it, and touch(p, s, a, lx): what happens then, lx from its
     own left side as if it weren't turned. hold: what it does each step with something it has caught. on: its colour's signal came.
     tick: each step. made: when it's put together */
  const launch = (a, vx, vy) => { a.cap = null; a.vx = vx; a.vy = vy; a.g = false; };
  const catchIt = (p, a) => { a.cap = p; a.ct = 0; a.vx = a.vy = 0; };
  const px = (p, lx) => p.x + (p.f ? p.w * U - lx : lx);   // from its own left side to the scene
  const TYPES = {
    plank: { w: 2, h: 1, layer: 'floor', floor: true },
    ball: { w: 1, h: 1, made: (p, s) => actor(s, p, 'ball', 40, U - 23) },
    claw: { w: 1, h: 1, made: (p, s) => { p.a = actor(s, p, 'ball', 40, 46); if (p.k) catchIt(p, p.a); }, hold() {}, on(p, s) { if (p.a.cap === p) { launch(p.a, 0, 0); p.open = true; note(s, 'ball', p); } },
      tick(p, s) { if (!p.k && !p.open) { p.open = true; note(s, 'ball', p); } } },
    balloon: { w: 1, h: 1, made: (p, s) => actor(s, p, 'balloon', 40, 36) },
    ramp: { w: 2, h: 1, turns: true, lines: [[0, 0, 160, 80]], zone: [20, 0, 120, 80], touch(p, s) { once(s, p, 'roll'); } },
    dominoes: { w: 2, h: 1, floor: true, made(p) { p.fell = [0, 0, 0, 0]; p.way = [1, 1, 1, 1]; }, zone: [0, 20, 160, 60],
      touch(p, s, a, lx) {
        for (let i = 0; i < 4; i++) { const gap = 20 + 40 * i - lx; if (p.fell[i] || Math.abs(gap) > a.r + 6) continue; knock(p, s, i, gap > 0 || (gap === 0 && a.vx > 0) ? 1 : -1); if (a.kind !== 'pig') a.vx *= -0.15; break; }
      },
      tick(p, s) {
        for (let i = 0; i < 4; i++) {
          if (!p.fell[i]) continue; const t = s.t - p.fell[i], way = p.way[i], x = p.x + 20 + 40 * i; if (t > 24) continue; s.busy = true;
          if (t === 9) for (const q of s.parts) if (q.type === 'dominoes' && q.y === p.y) for (let j = 0; j < 4; j++) { const d = (q.x + 20 + 40 * j - x) * way; if (d > 0 && d < 46) knock(q, s, j, way); }
          if (t === 18) poke(s, x + way * 46, p.y + U - 22, way);
        }
      } },
    seesaw: { w: 3, h: 1, turns: true, zone: [0, -20, 240, 100], made(p) { p.up = p.f ? -1 : 1; p.tip = 0; p.tips = 0; p.seat = {}; },   // up: which end is up (1 the right one), turned already
      touch(p, s, a) {
        const mid = p.x + 120, dx = a.x - mid, end = dx > 0 ? 1 : -1, top = p.y + 40 - 28 * clampTo(dx / 95, -1.1, 1.1) * p.up; if (a.kind === 'balloon' || p.tip || a.vy < -20 || a.y + a.r < top || a.y > top + 20) return;
        if (Math.abs(dx) > 48 && !p.seat[end]) {
          const hard = a.vy > 90; catchIt(p, a); a.end = end; p.seat[end] = a;
          if (end === p.up && hard && p.tips < 4) { p.tip = 1; p.tips++; note(s, 'up', p); }
        } else if (p.seat[end] && Math.abs(dx) > 48) { a.y = top - a.r; a.vy = -220; a.vx = end * 120; } else { a.y = top - a.r; a.vy = 0; a.vx -= p.up * 900 * DT; }
      },
      hold(p, s, a) { const lift = p.tip ? p.up * (1 - p.tip / 5) : p.up; a.x = near(a.x, p.x + 120 + a.end * 95, 3); a.y = p.y + 40 - 28 * a.end * lift - a.r; },
      tick(p, s) { if (!p.tip) return; s.busy = true; if (++p.tip <= 10) return; const thrown = p.seat[-p.up]; p.up = -p.up; p.tip = 0; if (thrown) { p.seat[p.up] = null; launch(thrown, p.up * 150, -740); } } },
    spring: { w: 1, h: 1, turns: true, floor: true, zone: [6, 40, 68, 40], touch(p, s, a) { if (a.kind === 'balloon' || p.a || (a.vy < 50 && a.y < p.y + 30)) return; catchIt(p, a); p.a = a; },
      hold(p, s, a) { s.busy = true; a.x = near(a.x, p.x + 40, 5); const t = a.ct; a.y = p.y + 50 - a.r + (t < 6 ? t * 3 : 36 - t * 3); if (t >= 12) { a.x = p.x + 40; launch(a, p.d * 150, -760); p.a = null; p.hit = s.t; note(s, 'boing', p); } } },
    tube: { w: 2, h: 2, turns: true, zone: [4, 0, 72, 70], touch(p, s, a) { if (a.kind === 'balloon') return; catchIt(p, a); a.from = [a.x, a.y]; note(s, 'whee', p); },
      hold(p, s, a) {
        s.busy = true; const way = [a.from, [px(p, 40), p.y + 50], [px(p, 46), p.y + 88], [px(p, 84), p.y + 122], [px(p, 148), p.y + 160 - a.r]], t = a.ct / 11, i = Math.min(3, Math.floor(t)), k = t - i; a.x = way[i][0] + (way[i + 1][0] - way[i][0]) * k; a.y = way[i][1] + (way[i + 1][1] - way[i][1]) * k; a.rot += p.d * 0.12;
        if (a.ct >= 44) launch(a, p.d * 230, 0);
      } },
    cannon: { w: 1, h: 1, turns: true, floor: true, zone: [8, 0, 64, 76], touch(p, s, a) { if (a.kind === 'balloon' || p.a || s.t - (p.shot || -99) < 60) return; catchIt(p, a); p.a = a; note(s, 'in', p); },
      hold(p, s, a) { s.busy = true; a.hide = a.ct > 8; a.x = near(a.x, p.x + 40, 5); a.y = near(a.y, p.y + 40, 5); if (a.ct >= 90) { a.hide = false; a.x = p.x + 40 + p.d * 20; a.y = p.y + 20; launch(a, p.d * 430, -640); p.a = null; p.shot = s.t; note(s, 'boom', p); } } },
    button: { w: 1, h: 1, floor: true, colours: true, zone: [14, 56, 52, 24], touch(p, s, a) { if (p.down || a.kind === 'balloon') return; p.down = s.t; note(s, 'push', p); emit(s, p); } },
    bucket: { w: 1, h: 1, colours: true, zone: [4, 24, 72, 52],
      touch(p, s, a, lx) { if (a.kind === 'balloon') return; if (!p.a && Math.abs(lx - 40) < 32 && a.y < p.y + 46) { catchIt(p, a); p.a = a; note(s, 'in', p); } else if (a.y > p.y + 30 && a.vx * (lx - 40) < 0) a.vx *= -0.3; },
      hold(p, s, a) { a.x = near(a.x, p.x + 40, 3); const t = Math.min(a.ct, 40); a.y = Math.min(p.y + 52 + t * 0.4, a.y + 5); if (a.ct <= 40) s.busy = true; if (a.ct === 40) emit(s, p); } },
    hatch: { w: 1, h: 1, layer: 'floor', colours: true, lines: [[0, 80, 80, 80]], on(p, s) { if (p.open) return; p.open = s.t; s.lines = null; note(s, 'drop', p); } },
    fan: { w: 1, h: 1, turns: true, floor: true, colours: true, on(p, s) { p.run = true; note(s, 'blow', p); }, tick(p, s) { if (!p.k && !p.run) TYPES.fan.on(p, s); } },
    belt: { w: 2, h: 1, layer: 'floor', turns: true, colours: true, lines: [[0, 80, 160, 80]], on(p) { p.run = true; }, tick(p) { if (!p.k) p.run = true; } },
    motor: { w: 1, h: 1, colours: true, gear: [0, 0], on(p, s) { p.run = true; s.started = true; note(s, 'turn', p); }, tick(p, s) { if (!p.k && !p.run) TYPES.motor.on(p, s); } },
    gear: { w: 1, h: 1, gear: [0, 0] },
    winder: { w: 1, h: 1, colours: true, gear: [0, 0], tick(p, s) { if (p.spin && p.wound < WIND) { s.busy = true; if (++p.wound === WIND) { note(s, 'ding', p); emit(s, p); } } }, made(p) { p.wound = 0; } },
    cactus: { w: 1, h: 1, floor: true, zone: [16, 8, 48, 66], touch(p, s, a) { if (a.kind === 'balloon') { a.dead = s.t; s.popped++; note(s, 'pop', { x: a.x - 40, y: a.y - 40 }); } else if (a.vx * (p.x + 40 - a.x) > 0) a.vx *= -0.3; } },
    toaster: { w: 1, h: 1, floor: true, colours: true, zone: [10, 6, 60, 70], made(p, s) { p.a = actor(s, p, 'toast', 40, 36); catchIt(p, p.a); },
      touch(p, s, a) { if (a === p.a || a.kind === 'balloon') return; if (!p.lit) TYPES.toaster.on(p, s); if (a.y < p.y + 20) { a.y = p.y + 6 - a.r; a.vy = -120; a.vx = a.vx < 0 ? -190 : 190; } else a.vx = a.x < p.x + 40 ? -60 : 60; },
      on(p, s) { if (p.lit) return; p.lit = s.t; note(s, 'push', p); }, hold(p, s, a) { if (p.lit) { s.busy = true; if (s.t - p.lit > 60) { a.x = p.x + 40; a.y = p.y + 6; launch(a, 0, -900); p.done = s.t; note(s, 'toast', p); } } } },
    pig: { w: 1, h: 1, turns: true, made: (p, s) => { const a = actor(s, p, 'pig', 40, U - 24); a.r = 24; a.d = p.d; } },
    goal: { w: 1, h: 1, made(p) { p.wind = 0; p.wound = 0; }, on(p, s) { reach(s, p); },
      tick(p, s) { const by = p.goal; if (by.gear && p.spin && p.wound < WIND) { s.busy = true; if (++p.wound === WIND) reach(s, p); } if (by.pops && s.popped >= s.balloons && s.popped) reach(s, p); },
      touch(p, s, a) { if (!p.goal.hit || a.kind === 'balloon') return; if (p.goal.eat && !s.won) { a.dead = s.t; } else if (p.goal.hard && !s.won && a.kind !== 'poke') { a.vx = a.x < p.zone[0] + p.zone[2] / 2 ? -170 : 170; a.vy = -260; } else if (p.goal.hard) a.vx *= -0.3; reach(s, p); } },
  };
  function knock(p, s, i, way) { if (p.fell[i]) return; p.fell[i] = s.t; p.way[i] = way; note(s, 'tip', p); }
  // the top of the last domino comes down here: whatever is there gets a push
  function poke(s, x, y, way) {
    for (const a of s.actors) if (!a.cap && !a.dead && Math.abs(a.y - y) < 40 && (a.x - x) * way > -12 && Math.abs(a.x - x) < a.r + 14) { if (a.kind === 'pig') wake(s, a); else a.vx = way * 260; }
    for (const p of s.parts) { const z = p.zone; if (z && p.type !== 'dominoes' && p.type !== 'ramp' && p.type !== 'seesaw' && x + 12 > z[0] && x - 12 < z[0] + z[2] && y + 14 > z[1] && y - 14 < z[1] + z[3]) p.def.touch(p, s, { kind: 'poke', x, y, r: 12, vx: way * 200, vy: 0 }, 40); }
  }
  const wake = (s, a) => { if (!a.awake) { a.awake = s.t; note(s, 'run', { x: a.x - 40, y: a.y - 40 }); } };
  // what happened, for the sounds and words, and where it last got to
  function note(s, name, p) { s.news.push(name); s.last = { x: p.x + (p.w || 1) * 40, y: p.y + (p.h || 1) * 40 }; p.notes = (p.notes || 0) + 1; if (p.notes < 9) s.fresh = s.t; }   // a ball going round and round has to end some time
  function once(s, p, name) { if (!p.said) { p.said = true; note(s, name, p); } }
  function emit(s, p) { if (!p.k) return; s.sent.push({ k: p.k, t: s.t, p }); }
  function reach(s, p) { if (s.won) return; s.won = s.t; note(s, 'goal', p); }
  function actor(s, p, kind, lx, ly) { const a = { kind, x: p.x + lx, y: p.y + ly, vx: 0, vy: 0, r: kind === 'toast' ? 20 : kind === 'balloon' ? 27 : 23, rot: 0, cap: null, p }; s.actors.push(a); return a; }

  /* ---------- a machine, put together ----------
     A part is written 'type:colour< column row': the colour and the < (turned to the left) only if it has them. plank*5 is five long */
  const read = text => { const [, type, k, f, n, c, r] = /^(\w+?)(?::(\w+))?(<)?(?:\*(\d+))? (\d+) (\d+)$/.exec(text.trim()); return { type, k: k || '', f: !!f, n: +n || 0, c: +c, r: +r }; };
  const readAll = text => text.split(',').filter(x => x.trim()).map(read);
  const size = p => p.type === 'goal' ? GOALS[p.k] : p.n ? { w: p.n, h: 1 } : TYPES[p.type];
  const sortKey = p => p.r * 1e4 + p.c * 100 + Object.keys(TYPES).indexOf(p.type);
  // placed: the parts they've put in. Always in the same order, whatever order they went in, so the same places always do the same
  function build(m, placed) {
    const s = { C: m.C, R: m.R, W: m.C * U, H: m.R * U, t: 0, parts: [], actors: [], news: [], sent: [], popped: 0, won: 0, fresh: 0, still: 0, last: null };
    for (const q of [...m.fixed, ...placed.slice().sort((a, b) => sortKey(a) - sortKey(b))]) {
      const def = TYPES[q.type], { w, h } = size(q), goal = q.type === 'goal' ? GOALS[q.k] : null, z = goal ? goal.zone || [6, 6, w * U - 12, h * U - 12] : def.zone;
      const p = { type: q.type, k: goal ? m.wire || '' : q.k, f: q.f, c: q.c, r: q.r, w, h, x: q.c * U, y: q.r * U, d: q.f ? -1 : 1, def, goal, spin: 0, ang: 0, from: q };
      p.zone = z && [p.f ? p.x + w * U - z[0] - z[2] : p.x + z[0], p.y + z[1], z[2], z[3]];
      s.parts.push(p); if (def.made) def.made(p, s);
    }
    s.balloons = s.actors.filter(a => a.kind === 'balloon').length; mesh(s); return s;
  }
  function linesOf(s) {
    const list = [[0, s.H, s.W, s.H]];
    for (const p of s.parts) {
      if (p.type === 'hatch' && p.open) continue;
      if (p.def.floor || (p.goal && p.goal.floor)) list.push([p.x, p.y + p.h * U, p.x + p.w * U, p.y + p.h * U]);
      for (const l of p.def.lines || (p.goal && p.goal.lines) || []) list.push(p.f ? [p.x + p.w * U - l[2], p.y + l[3], p.x + p.w * U - l[0], p.y + l[1], p] : [p.x + l[0], p.y + l[1], p.x + l[2], p.y + l[3], p]);
    }
    return list;
  }
  // which wheels turn, and which way: out from every motor that's on, to the wheels next to it
  const wheelAt = p => { const g = p.goal ? p.goal.gear : p.def.gear; return g && [p.c + (p.f ? p.w - 1 - g[0] : g[0]), p.r + g[1]]; };
  function mesh(s) {
    const wheels = s.parts.filter(wheelAt), go = wheels.filter(p => p.run); wheels.forEach(p => { p.spin = 0; }); go.forEach(p => { p.spin = 1; });
    while (go.length) { const a = go.shift(), [c, r] = wheelAt(a); for (const b of wheels) { const [x, y] = wheelAt(b); if (!b.spin && Math.abs(x - c) + Math.abs(y - r) === 1) { b.spin = -a.spin; go.push(b); if (b.type === 'gear' && s.t) once(s, b, 'turn'); } } }
  }

  /* ---------- one step of it, a 120th of a second ----------
     Only + - * / and square roots, in a fixed order, so it comes out the same on any tablet */
  function step(s) {
    s.t++; s.busy = false;
    for (const g of s.sent) if (s.t === g.t + LATE) { for (const p of s.parts) if (p.k === g.k && p !== g.p && (p.goal ? p.goal.sig : p.def.on)) p.def.on(p, s); } else if (s.t < g.t + LATE) s.busy = true;
    for (const p of s.parts) if (p.def.tick) p.def.tick(p, s);
    if (s.started) { s.started = false; mesh(s); } for (const p of s.parts) if (p.spin) p.ang += p.spin * 1.5 * DT;
    if (!s.lines) s.lines = linesOf(s);
    const fans = s.parts.filter(p => p.type === 'fan' && p.run);
    for (const p of s.parts) if (p.goal && p.goal.windy && fans.some(f => inWind(f, p.x + p.w * 40, p.y + p.h * U - 40))) { s.busy = true; if (++p.wind === 50) reach(s, p); }
    for (const a of s.actors) { if (a.dead) continue; if (a.cap) { a.ct++; a.cap.def.hold(a.cap, s, a); } else move(s, a, fans); }
    for (let i = 0; i < s.actors.length; i++) for (let j = i + 1; j < s.actors.length; j++) bump(s, s.actors[i], s.actors[j]);
    // is anything still going on?
    if (s.t % 30 === 0) for (const a of s.actors) { if (!a.dead && (a.px === undefined || Math.abs(a.x - a.px) + Math.abs(a.y - a.py) > 2.5)) s.busy = true; a.px = a.x; a.py = a.y; }
    s.still = s.busy ? 0 : s.still + 1;
    s.over = s.still > 70 || s.t - s.fresh > 1100 || s.t > 3600;
  }
  const inWind = (f, x, y) => { const d = (x - f.x - 40) * f.d; return y > f.y && y < f.y + U && d > 0 && d < 5.6 * U; };
  function move(s, a, fans) {
    const light = a.kind === 'balloon';
    if (light) { a.vy = near(a.vy, -95, 300 * DT); a.vx = near(a.vx, 0, 60 * DT); } else a.vy = Math.min(1000, a.vy + FALL * DT);
    for (const f of fans) if (inWind(f, a.x, a.y)) a.vx = near(a.vx, f.d * (light ? 150 : 260), (light ? 400 : 700) * DT);
    if (a.kind === 'pig') { if (a.g) a.vx = near(a.vx, a.awake ? a.d * 180 : 0, 900 * DT); } else if (a.g) a.vx = near(a.vx, 0, (a.kind === 'toast' ? 500 : 22) * DT);
    a.vx = clampTo(a.vx, a.g ? -TOPV : -460, a.g ? TOPV : 460);
    a.x += a.vx * DT; a.y += a.vy * DT; a.g = false;
    for (const l of s.lines) hitLine(s, a, l);
    if (a.x < a.r) { a.x = a.r; a.vx *= -0.3; } else if (a.x > s.W - a.r) { a.x = s.W - a.r; a.vx *= -0.3; }
    if (a.y < a.r) { a.y = a.r; a.vy = Math.max(0, a.vy); }
    if (!light) a.rot += a.kind === 'ball' ? a.vx * DT / a.r : a.kind === 'toast' && !a.g ? 0.05 : 0;
    for (const p of s.parts) { const z = p.zone; if (!z || a.cap || a.dead) continue; const nx = clampTo(a.x, z[0], z[0] + z[2]), ny = clampTo(a.y, z[1], z[1] + z[3]); if ((a.x - nx) * (a.x - nx) + (a.y - ny) * (a.y - ny) < a.r * a.r) p.def.touch(p, s, a, p.f ? p.x + p.w * U - a.x : a.x - p.x); }
  }
  function hitLine(s, a, [x1, y1, x2, y2, p]) {
    const ex = x2 - x1, ey = y2 - y1, k = clampTo(((a.x - x1) * ex + (a.y - y1) * ey) / (ex * ex + ey * ey), 0, 1), dx = a.x - x1 - ex * k, dy = a.y - y1 - ey * k, d2 = dx * dx + dy * dy;
    if (d2 >= a.r * a.r || d2 === 0) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = a.vx * nx + a.vy * ny; a.x = x1 + ex * k + nx * a.r; a.y = y1 + ey * k + ny * a.r;
    if (vn < 0) { const e = vn < -140 && a.kind === 'ball' ? 1.28 : 1; a.vx -= e * vn * nx; a.vy -= e * vn * ny; if (vn < -200 && s.t - (a.knock || 0) > 12) { a.knock = s.t; s.news.push('knock'); } }
    if (ny < -0.5) { a.g = true; if (y1 < s.H && Math.abs(a.vx) > 60) s.last = { x: a.x, y: a.y }; if (p && p.type === 'belt' && p.run) a.vx = near(a.vx, p.d * 180, 1200 * DT); }
  }
  function bump(s, a, b) {
    if (a.dead || b.dead || a.cap || b.cap) return; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, r = a.r + b.r; if (d2 >= r * r || d2 === 0) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, over = (r - d) / 2;
    a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
    if (v > 0) { const j = v * 0.8; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; if (v > 60) s.news.push('knock'); }
    for (const q of [a, b]) if (q.kind === 'pig' && (a.kind !== 'balloon' && b.kind !== 'balloon')) wake(s, q);
  }
  // all the way to the end, with nothing shown: for the tests. places: the parts as text
  function runThrough(m, placed) { const s = build(m, placed); while (!s.over && !s.won) step(s); return s; }

  /* ---------- drawing ----------
     Everything is drawn here, on one canvas, in the scene's own pixels: a place on the grid is 80 by 80. g is the canvas being drawn on */
  let g = null;
  const INK = '#43302b', WOOD = '#dfa865', DARK = '#b97a3f', CREAM = '#fff3da', STEEL = '#b9c4cc', WIRE = { red: '#e5392b', blue: '#2f7fe0', green: '#2fa04a', yellow: '#f4c61f', '': '#f0a92b' };
  const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
  const paint = (fill, edge = INK, w = 3.5) => { if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.stroke(); } };
  const box = (x, y, w, h, r, fill, edge, lw) => { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); paint(fill, edge, lw); };
  const dot = (x, y, r, fill, edge, lw) => { g.beginPath(); g.arc(x, y, r, 0, TAU); paint(fill, edge, lw); };
  const egg = (x, y, rx, ry, fill, edge, lw, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); paint(fill, edge, lw); };
  const poly = (pts, fill, edge, lw) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); paint(fill, edge, lw); };
  const line = (pts, edge = INK, lw = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = edge; g.lineWidth = lw; g.stroke(); };
  const curve = (d, fill, edge, lw) => { g.beginPath(); g.moveTo(d[0], d[1]); for (let i = 2; i < d.length; i += 6) g.bezierCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5]); paint(fill, edge, lw); };
  const arc = (x, y, r, a, b, edge = INK, lw = 3.5) => { g.beginPath(); g.arc(x, y, r, a, b); g.strokeStyle = edge; g.lineWidth = lw; g.stroke(); };
  const at = (x, y, turn, draw, sx = 1, sy = sx) => { g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (sx !== 1 || sy !== 1) g.scale(sx, sy); draw(); g.restore(); };
  const eyes = (x, y, gap, shut, r = 3.4) => { for (const d of [-1, 1]) if (shut) arc(x + d * gap, y - 1, r + 1, 0.2, Math.PI - 0.2, INK, 2.6); else { dot(x + d * gap, y, r, INK, null); dot(x + d * gap + 1, y - 1.3, r * 0.35, '#fff', null); } };
  const smile = (x, y, r, lw = 2.8) => arc(x, y, r, 0.25, Math.PI - 0.25, INK, lw);
  const starAt = (x, y, r, fill, edge, lw, turn = 0) => poly(Array.from({ length: 10 }, (_, i) => { const a = turn - Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.46 : r; return [x + cos(a) * q, y + sin(a) * q]; }), fill, edge, lw);
  const screw = (x, y) => { dot(x, y, 4.5, '#e9ddc4', INK, 1.8); line([[x - 2.4, y - 1.6], [x + 2.4, y + 1.6]], INK, 1.6); };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), pop = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  /* Lines and curves are what costs a tablet time, so everything is drawn once and kept as a picture, and a frame is mostly putting pictures
     in place. x, y, w, h: how much room it needs. again: it has changed, so draw it afresh in the same picture */
  const pictures = new Map(); let crisp = 1, plain = false;   // plain: it's a slow tablet, so leave out what isn't needed
  function picture(name, x, y, w, h, draw, again) {
    let c = pictures.get(name);
    if (!c || again) {
      const was = g; if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(w * crisp); c.height = Math.ceil(h * crisp); pictures.set(name, c); }
      g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); if (again) g.clearRect(0, 0, c.width, c.height); g.lineJoin = g.lineCap = 'round'; g.scale(c.width / w, c.height / h); g.translate(-x, -y); draw(); g = was;
    }
    if (g) g.drawImage(c, x, y, w, h);
  }
  const sprite = (name, half, draw) => picture(name, -half, -half, half * 2, half * 2, draw);
  // a wooden board whose top edge is at y
  function board(x, y, w, fill = WOOD) { box(x + 1, y, w - 2, 15, 5, fill); line([[x + 8, y + 5], [x + w - 8, y + 5]], 'rgba(255,255,255,.4)', 2.5); }
  const wheel = (r, teeth, fill) => sprite('wheel' + [r, teeth, fill], r + 8, () => cog(r, teeth, fill));
  function cog(r, teeth, fill, hub = CREAM) {
    g.beginPath(); for (let i = 0; i < teeth; i++) { const a = i * TAU / teeth, q = TAU / teeth; for (const [k, rr] of [[-0.3, r - 7], [-0.17, r + 5], [0.17, r + 5], [0.3, r - 7]]) g.lineTo(cos(a + k * q) * rr, sin(a + k * q) * rr); } g.closePath(); paint(fill);
    dot(0, 0, r * 0.62, null, 'rgba(255,255,255,.55)', 4); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; dot(cos(a) * r * 0.42, sin(a) * r * 0.42, r * 0.14, hub, INK, 2.5); } dot(0, 0, r * 0.2, hub, INK, 3);
  }
  const BALL_FACE = a => { dot(0, 0, a.r, '#f0532d'); egg(-7, -11, 8, 4.5, 'rgba(255,255,255,.55)', null, 0, -0.6); eyes(0, -2, 7, false, 3); smile(0, 3, 7); };
  // the things that move. a.rot: how far it has rolled
  const MOVERS = {
    ball: a => at(a.x, a.y, a.rot, () => sprite('ball', a.r + 4, () => BALL_FACE(a))),
    toast: a => at(a.x, a.y, a.rot, () => sprite('toast', 32, () => { curve([-19, 19, -19, 19, -18, 0, -17, -4, -27, -12, -18, -23, 0, -20, 18, -23, 27, -12, 17, -4, 18, 0, 19, 19, 19, 19, 19, 19, -19, 19, -19, 19], '#e9b566'); box(-12, -11, 24, 24, 7, '#f8dc9f', null); eyes(0, -2, 5, false, 2.4); smile(0, 1, 5, 2.2);})),
    balloon: (a, now) => at(a.x, a.y, sin(now * 2 + a.p.c) * 0.06, () => sprite('balloon' + a.p.c % 3, 56, () => { line([[0, 30], [3, 40], [-2, 50]], INK, 2); egg(0, 0, 25, 29, ['#f2639a', '#4aa8ea', '#8fcc46'][a.p.c % 3]); poly([[-5, 34], [5, 34], [0, 27]], ['#f2639a', '#4aa8ea', '#8fcc46'][a.p.c % 3], INK, 2.5); egg(-9, -12, 5, 9, 'rgba(255,255,255,.6)', null, 0, 0.5); })),
    pig: (a, now) => at(a.x, a.y + 2, 0, () => {   // a guinea pig
      const run = a.awake && Math.abs(a.vx) > 20, hop = run ? Math.abs(sin(a.x / 11)) * 4 : a.awake ? 0 : sin(now * 2) * 0.8, leg = run ? sin(a.x / 8) * 7 : 0;
      for (const [x, d] of [[-14, 1], [13, -1]]) at(x + leg * d, 19, 0, () => sprite('foot', 9, () => egg(0, 0, 6, 4.5, '#f7c9a9', INK, 2.5)));
      at(0, -hop, 0, () => sprite(a.awake ? 'pig' : 'pig asleep', 36, () => { g.beginPath(); g.ellipse(-1, 2, 30, 19, 0, 0, TAU); paint('#fff3e0'); g.save(); g.clip(); egg(-22, -2, 15, 24, '#b9672f', null); egg(24, -8, 17, 20, '#b9672f', null); g.restore(); g.beginPath(); g.ellipse(-1, 2, 30, 19, 0, 0, TAU); paint(null);
        egg(8, -14, 7, 6, '#8d4a20', INK, 2.5, -0.5); if (a.awake) { dot(18, -3, 3.6, INK, null); dot(19, -4, 1.3, '#fff', null); } else arc(18, -4, 4, 0.2, Math.PI - 0.2, INK, 2.6); dot(29, 2, 3, '#e77c85', INK, 1.6); egg(14, 6, 4.5, 3, '#f7a9a0', null); }));
      if (!a.awake) { const t = now * 0.6 % 1; at(26 + t * 10, -22 - t * 22, 0, () => { g.globalAlpha *= 1 - t; line([[-5, -6], [5, -6], [-5, 5], [5, 5]], '#4b6c9e', 3.5); }); }
    }, a.d, 1),
  };
  const lamp = (p, x, y, r = 7, on = false) => dot(x, y, r, on ? '#fff8c2' : WIRE[p.k], INK, 2.5);
  // each part, in its own pixels: already moved to its place, and turned over if it's turned. now: seconds, for things that sway
  const DRAW = {
    plank(p) { board(0, U, p.w * U); for (let x = 16; x < p.w * U; x += p.w * U - 32) screw(x, U + 8); },
    ball() {},
    claw(p, s) { line([[40, 0], [40, 14]], INK, 8); box(22, 6, 36, 15, 6, p.k ? WIRE[p.k] : '#5f9ea0'); const open = p.open ? 0.5 : 0; for (const d of [-1, 1]) at(40 + d * 14, 18, -d * open, () => { curve([0, 0, d * 20, 4, d * 20, 34, d * 2, 48], null, INK, 9); curve([0, 0, d * 20, 4, d * 20, 34, d * 2, 48], null, '#9fc9cb', 4); }); },
    balloon() {},
    ramp() { poly([[1, 0], [159, 79], [159, 93], [1, 15]], '#f2b632'); line([[10, 10], [150, 80]], 'rgba(255,255,255,.55)', 3); screw(18, 17); screw(141, 78); },
    dominoes(p, s) {
      picture('shelf', -3, U - 3, 166, 22, () => board(0, U, 160, '#c9d98a')); const C = ['#e5574a', '#f4f0e4', '#3f8fd0', '#f4f0e4'];
      const order = [0, 1, 2, 3]; if (p.way && p.way[0] > 0) order.reverse();
      for (const i of order) { const t = p.fell && p.fell[i] ? Math.min(1, (s.t - p.fell[i]) / 22) : 0, way = p.way ? p.way[i] : 1, last = !p.fell || !p.fell[i + way]; at(20 + 40 * i + way * 6 * (t ? 1 : 0), U - 1, way * t * t * (last ? 1.45 : 1.12), () => { const x = t ? (way > 0 ? -12 : 0) : -6; picture('domino' + C[i] + x, x - 2, -58, 16, 60, () => { box(x, -56, 12, 56, 3, C[i], INK, 3); dot(x + 6, -42, 2.6, INK, null); dot(x + 6, -14, 2.6, INK, null); line([[x + 2, -28], [x + 10, -28]], INK, 2); }); }); }
    },
    seesaw(p) {
      const up = p.f ? -p.up : p.up, lift = p.tip ? up * (1 - p.tip / 5) : up, a = Math.atan2(-28 * lift, 95);
      poly([[120, 36], [146, 80], [94, 80]], '#2a9d8f'); dot(120, 64, 5, CREAM, INK, 2.5); at(120, 44, a, () => { box(-118, -5, 236, 13, 6, '#e98a3a'); for (const d of [-1, 1]) curve([d * 76, -4, d * 82, 9, d * 112, 9, d * 118, -10, d * 118, 2, d * 112, 8, d * 110, 8], '#c8632a', INK, 3); }); dot(120, 44, 6, CREAM, INK, 3);
    },
    spring(p, s) {
      const t = p.a ? p.a.ct : 99, since = s.t - (p.hit || -99), down = t < 6 ? t * 3 : t < 12 ? 36 - t * 3 : since < 30 ? sin(since / 3) * (30 - since) / 4 : 0, y = 50 + Math.max(-8, down);
      board(0, U, 80, '#c9d98a'); line([[22, 78], [58, 70 - (50 - y) * 0.2], [22, 62 - (50 - y) * 0.6], [58, y + 4]], INK, 8); line([[22, 78], [58, 70 - (50 - y) * 0.2], [22, 62 - (50 - y) * 0.6], [58, y + 4]], STEEL, 4);
      box(8, y - 7, 64, 13, 6, '#8e5bd0'); poly([[34, y - 4], [50, y - 1], [34, y + 2.5]], '#fff', null);
    },
    tube() {},
    cannon(p, s) {
      const t = p.a ? p.a.ct / 90 : 0, kick = p.shot && s.t - p.shot < 14 ? (14 - (s.t - p.shot)) * 0.8 : 0, puff = t ? 1 + t * 0.14 + sin(t * 40) * 0.02 : 1;
      board(0, U, 80, '#c9d98a'); at(38 - kick, 48 + kick, -0.85, () => { at(0, 0, 0, () => { box(-26, -23, 58, 46, 21, '#2f9fc4'); box(26, -26, 13, 52, 5, '#f2b632'); line([[-6, -21], [-6, 21]], '#fff', 5); }, puff); }); dot(26, 66, 13, WOOD); dot(26, 66, 4, CREAM, INK, 2.5);
      if (t) { const n = sin(s.t) * 3; line([[14, 40], [6, 30 + t * 12]], INK, 3); starAt(6, 30 + t * 12, 9 + n, '#ffe14a', '#e5572e', 2.5, s.t); }
      if (p.shot && s.t - p.shot < 40) { const q = (s.t - p.shot) / 40; g.save(); g.globalAlpha *= 1 - q; for (let i = 0; i < 5; i++) dot(66 + q * (20 + i * 9), 16 - q * (i * 7 + 8) + i * 4, 8 + q * 12, '#fff', null); g.restore(); }
    },
    button(p) { board(0, U, 80); box(12, 69, 56, 11, 4, '#6b5a52'); const d = p.down ? 8 : 0; box(18, 55 + d, 44, 15 - d, 7, WIRE[p.k]); if (!p.down) line([[27, 60], [44, 60]], 'rgba(255,255,255,.6)', 3.5); },
    bucket(p) { line([[40, 0], [40, 8]], INK, 7); const d = p.a ? Math.min(p.a.ct, 40) * 0.4 : 0; line([[12, 34 + d], [40, 6], [68, 34 + d]], INK, 3); dot(40, 6, 7, WIRE[p.k], INK, 3); box(10, 28 + d, 60, 10, 4, '#4d8fb5'); },
    hatch(p, s) { const t = p.open ? Math.min(1, (s.t - p.open) / 18) : 0; for (const d of [0, 1]) at(d ? 79 : 1, U + 3, (d ? -1 : 1) * t * 1.5, () => { box(d ? -39 : 0, -3, 39, 13, 3, WIRE[p.k]); line(d ? [[-31, 4], [-10, 4]] : [[10, 4], [31, 4]], 'rgba(255,255,255,.7)', 3); }); dot(2, U + 3, 5, STEEL, INK, 2.5); dot(78, U + 3, 5, STEEL, INK, 2.5); },
    fan(p, s) {
      const turn = p.run ? Math.floor(s.t / 3) % 6 : -1; picture('fan' + p.k + turn, -3, -3, 86, 102, () => {
      board(0, U, 80, '#c9d98a'); box(24, 62, 32, 17, 5, '#6b5a52'); line([[38, 62], [38, 44]], INK, 8); lamp(p, 40, 71, 5, p.run);
      const a = p.run ? turn * TAU / 18 : 0.4; egg(42, 36, 15, 33, '#eaf5f7'); for (let i = 0; i < 3; i++) egg(42, 36 + sin(a + i * TAU / 3) * 15, 5 + Math.abs(cos(a + i * TAU / 3)) * 4, 13, '#e5574a', INK, 2.5); g.beginPath(); g.ellipse(42, 36, 15, 33, 0, 0, TAU); paint(null); dot(44, 36, 5, '#f2b632', INK, 2.5);
      });
      if (p.run && !plain) for (let i = 0; i < 5; i++) { const x = (s.t * 2.6 + i * 83) % 380; g.save(); g.globalAlpha *= 0.75 * Math.min(1, (380 - x) / 200); const y = 12 + (i * 29) % 58; at(66 + x, y, 0, () => picture('wind', -4, -8, 50, 16, () => curve([0, 0, 14, -9, 26, 9, 42, 0], null, '#fff', 4))); g.restore(); }
    },
    belt(p, s) { picture('belt', -2, U - 4, 164, 32, () => { box(2, U, 156, 24, 12, '#6b5a52'); for (const x of [15, 48, 80, 112, 145]) dot(x, U + 12, 7.5, STEEL, INK, 2.5); }); const m = p.run ? s.t * 1.5 % 26 : 0; for (let x = 6; x < 130; x += 26) poly([[x + m, U - 1], [x + m + 11, U + 3], [x + m, U + 7]], p.k ? WIRE[p.k] : '#ffd34d', null); },
    motor(p, s) { picture('motor' + p.k, 5, 5, 70, 70, () => box(8, 8, 64, 64, 12, p.k ? WIRE[p.k] : '#7c6a9c')); at(40, 40, p.ang, () => wheel(31, 10, '#f2b632')); if (p.run) { const b = sin(s.t / 4) * 2; line([[68 + b, 8], [76 + b, 2]], INK, 3); line([[72 + b, 16], [80 + b, 14]], INK, 3); } },
    gear(p) { at(40, 40, p.ang + (p.c + p.r) % 2 * TAU / 20, () => wheel(36, 10, '#4bb0a5')); },
    winder(p) { picture('winder', 1, 1, 78, 78, () => box(4, 4, 72, 72, 12, '#f4e3c1')); at(40, 40, p.ang + (p.c + p.r) % 2 * TAU / 20, () => wheel(35, 10, WIRE[p.k])); arc(40, 40, 26, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, (p.wound || 0) / WIND), '#ffe14a', 7); },
    cactus() { board(0, U, 80); box(22, 58, 36, 21, 5, '#d9693c'); box(18, 52, 44, 10, 4, '#e98a5a'); box(30, 8, 22, 46, 11, '#58a845'); box(12, 20, 15, 22, 7, '#58a845'); box(53, 14, 15, 24, 7, '#58a845'); box(22, 33, 12, 9, 2, '#58a845', null); box(48, 29, 12, 9, 2, '#58a845', null); for (const [x, y, d, e] of [[41, 8, 0, -9], [30, 14, -8, -4], [52, 13, 7, -5], [18, 20, -2, -8], [60, 14, 2, -8], [12, 30, -8, 0], [68, 26, 8, 0], [30, 46, -8, 2], [52, 46, 8, 2]]) line([[x, y], [x + d, y + e]], INK, 2.6); eyes(41, 24, 5, false, 2.4); smile(41, 27, 5, 2.2); },
    toaster(p) { board(0, U, 80, '#c9d98a'); const down = p.lit && !p.done ? 14 : 0; box(8, 26, 64, 52, 13, '#ef8354'); box(20, 27, 40, 7, 3, INK, null); line([[70, 42], [70, 62]], INK, 3); box(65, 40 + down, 12, 8, 3, '#f2b632', INK, 2.5); lamp(p, 23, 64, 5, p.lit); eyes(40, 50, 8, false, 3); smile(40, 54, 7); },
    pig() {},
    goal(p, s, now) { const t = s.won ? (s.t - s.won) * DT : -1; p.goal.draw(t, now, p, s); },
  };
  // drawn over the things that move, so they're behind or inside
  const FRONT = {
    tube() {
      g.save(); g.globalAlpha *= 0.45; curve([14, 20, 14, 110, 44, 158, 140, 159, 140, 159, 140, 105, 140, 105, 74, 104, 66, 84, 66, 20, 66, 20, 14, 20, 14, 20], '#8cd6ee', null); g.restore();
      curve([14, 20, 14, 110, 44, 158, 140, 159], null, INK, 4); curve([66, 20, 66, 84, 74, 104, 140, 105], null, INK, 4); curve([24, 34, 24, 96, 46, 140, 96, 147], null, 'rgba(255,255,255,.75)', 5); box(6, 8, 68, 15, 6, '#f2b632'); box(136, 99, 14, 62, 6, '#f2b632');
    },
    bucket(p) { const d = p.a ? Math.min(p.a.ct, 40) * 0.4 : 0; poly([[11, 34 + d], [69, 34 + d], [61, 74 + d], [19, 74 + d]], '#63a9cf'); line([[15, 46 + d], [65, 46 + d]], WIRE[p.k], 6); },
    toaster(p) { if (!p.done) box(9, 34, 62, 12, 3, '#ef8354', null); eyes(40, 50, 8, false, 3); },
    goal(p, s, now) { if (p.goal.front) p.goal.front(s.won ? (s.t - s.won) * DT : -1, now, p, s); },
  };
  // how a part looks while it's keeping still (the same answer, the same picture), or null while it's moving. What's still is drawn only when it changes
  const STILL = {
    goal: () => null, fan: p => p.run ? null : 0, belt: p => p.run ? null : 0, motor: p => p.spin ? null : 0, gear: p => p.spin ? null : 0, winder: p => p.spin ? null : 0, seesaw: p => p.tip ? null : p.f ? -p.up : p.up, button: p => p.down ? 1 : 0, claw: p => p.open ? 1 : 0,
    dominoes: (p, s) => p.fell.some(t => t && s.t - t < 24) ? null : p.fell.map(t => t ? 1 : 0).join('') + p.way, spring: (p, s) => p.a || s.t - (p.hit || -99) < 32 ? null : 0, cannon: (p, s) => p.a || s.t - (p.shot || -99) < 42 ? null : 0,
    bucket: p => p.a && p.a.ct < 42 ? null : p.a ? 1 : 0, hatch: (p, s) => p.open && s.t - p.open < 20 ? null : p.open ? 1 : 0, toaster: p => p.lit && !p.done ? null : p.done ? 1 : 0,
  };
  // the same for what goes in front
  const STILL_FRONT = { bucket: p => p.a ? p.a.ct > 40 ? 1 : null : 0, toaster: p => p.done ? 1 : 0, goal: () => null };
  const ROOM = 62;   // how far a part can stick out of its places
  // one part, as a picture unless it's in the middle of something
  function show(which, still, p, s, clock) {
    const look = still[p.type] ? still[p.type](p, s) : 0, draw = which[p.type]; if (look === null) { draw(p, s, clock); return; }
    picture((which === FRONT ? 'front ' : '') + [p.type, p.k, p.w, look, p.def.gear ? (p.c + p.r) % 2 : 0], -ROOM, -ROOM, p.w * U + ROOM * 2, p.h * U + ROOM * 2, () => draw(p, s, clock));
  }

  /* ---------- what each machine is for ----------
     line: what it says at the start. What sets it off: hit, something touching its zone (eat: it goes in and stays; hard: it bounces off);
     sig, its wire; gear, a wheel next to the one it has at that place; windy, a fan; pops, every balloon popped.
     draw(t, now): t seconds since it happened, or -1 while it's waiting. ready: how far on the badge's picture is, in seconds; badge: the part of it that's in
     the picture, its middle and its width */
  const rays = (x, y, a, b, n, col, turn = 0, w = 5) => { for (let i = 0; i < n; i++) { const q = turn + i * TAU / n; line([[x + cos(q) * a, y + sin(q) * a], [x + cos(q) * b, y + sin(q) * b]], col, w); } };
  const wagging = (t, now, amount, speed) => t < 0 ? 0 : sin(now * speed) * amount;
  const GOALS = {
    bell: { w: 1, h: 1, hit: true, hard: true, line: 'Ring bell!', ready: 0.2, draw(t, now) { line([[40, 0], [40, 14]], INK, 6); at(40, 10, t < 0 ? sin(now * 1.5) * 0.04 : sin(t * 16) * 0.5 * Math.max(0.25, 1 - t / 4), () => { dot(0, 54, 8, '#c9821a'); curve([-30, 48, -20, 40, -24, 6, 0, 4, 24, 6, 20, 40, 30, 48, 30, 48, -30, 48, -30, 48], '#ffc93c'); line([[-20, 41], [20, 41]], '#c9821a', 4); egg(-9, 20, 4, 10, 'rgba(255,255,255,.7)', null, 0, 0.3); }); if (t >= 0) { const q = t * 2 % 1; g.save(); g.globalAlpha *= 1 - q; for (const d of [-1, 1]) arc(40, 40, 44 + q * 24, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.6 : Math.PI + 0.6, '#f0a92b', 6); g.restore(); } } },
    pool: { w: 2, h: 1, hit: true, eat: true, zone: [30, 40, 100, 30], line: 'Splash!', ready: 0.35, draw(t, now) { egg(80, 42, 70, 15, '#57c0ee'); const up = t < 0 ? 0 : Math.abs(sin(t * 5)) * 26 * Math.max(0, 1 - t / 5); at(104, 28 - up, 0, () => { egg(0, 0, 21, 16, '#6fbf4b'); dot(-10, -14, 7.5, '#6fbf4b'); dot(10, -14, 7.5, '#6fbf4b'); eyes(0, -15, 10, false, 3.4); smile(0, -2, t < 0 ? 6 : 10); }); },
      front(t) { curve([10, 42, 10, 88, 150, 88, 150, 42, 150, 62, 10, 62, 10, 42], '#f2b632'); g.save(); g.beginPath(); g.rect(0, 56, 160, 30); g.clip(); for (const x of [34, 66, 98, 130]) dot(x, 66, 6, '#fff', null); g.restore(); if (t >= 0) for (let i = 0; i < 12; i++) { const q = (t * 1.3 + i * 0.083) % 1, d = (i - 5.5) * 13; if (t < 3) egg(70 + d * q * 1.6, 40 - 150 * q * (1 - q) - (i % 3) * 14 * q, 6, 8, '#57c0ee', INK, 2); } } },
    cat: { w: 2, h: 1, badge: [92, 42, 150], hit: true, sig: true, zone: [4, 14, 54, 62], hard: true, line: 'Wake up, cat!', ready: 0.5, draw(t, now) {
      const ring = t >= 0 && t < 2.5 ? sin(t * 60) * 3 : 0, up = t < 0.15 ? 0 : pop((t - 0.15) * 3), C = '#8d93a8';
      at(30 + ring, 48, 0, () => { for (const d of [-1, 1]) { line([[d * 12, 18], [d * 17, 29]], INK, 6); dot(d * 14, -23, 9, '#f2b632', INK, 3); } dot(0, 0, 24, '#ef6f6c'); dot(0, 0, 17, CREAM, INK, 2.5); line([[0, -10], [0, 0], [7, 4]], INK, 3); });
      box(66, 66, 92, 14, 7, '#e77c9b'); if (up) { at(112, 66, 0, () => { curve([20, -6, 50, -10, 30, -40, 42, -52], null, INK, 13); curve([20, -6, 50, -10, 30, -40, 42, -52], null, C, 7); egg(0, -20, 21, 24, C); for (const d of [-1, 1]) { poly([[d * 20, -44], [d * 17, -72], [d * 3, -60]], C); egg(d * 9, 1, 8, 5, '#fff', INK, 2.5); } egg(0, -48, 23, 19, C); eyes(0, -50, 9, false, 4.5); egg(0, -42, 3, 2.2, '#f28fb0', null); egg(0, -36, 5, 4 + sin(now * 9) * 2, '#a8323a', INK, 2); }, 1, up); }
      else { const b = sin(now * 1.8) * 1.5; egg(116, 50 - b / 2, 37, 19 + b, C); curve([146, 58, 164, 64, 130, 74, 106, 64], null, INK, 12); curve([146, 58, 164, 64, 130, 74, 106, 64], null, C, 6.5); poly([[75, 42], [74, 24], [88, 34]], C); poly([[106, 42], [108, 24], [94, 34]], C); egg(91, 48, 19, 15, C); eyes(91, 48, 8, true, 3.5); egg(91, 54, 2.6, 2, '#f28fb0', null); const q = now * 0.5 % 1; at(118 + q * 12, 18 - q * 20, 0, () => { g.globalAlpha *= 1 - q; line([[-6, -7], [6, -7], [-6, 6], [6, 6]], '#4b6c9e', 4); }); } } },
    pops: { w: 0, h: 0, zone: [0, 0, 0, 0], pops: true, line: 'Pop balloons!', ready: 0.3, draw() {} },
    lamp: { w: 1, h: 2, badge: [40, 66, 130], sig: true, line: 'Light on!', ready: 0.5, draw(t, now) { const on = t >= 0 && !(t > 0.12 && t < 0.22); if (on) { g.save(); g.globalAlpha *= 0.5 + sin(now * 4) * 0.06; const q = g.createRadialGradient(40, 50, 10, 40, 50, 190); q.addColorStop(0, '#fff3a0'); q.addColorStop(1, 'rgba(255,240,140,0)'); g.fillStyle = q; g.fillRect(-160, -150, 400, 400); g.restore(); } box(14, 147, 52, 13, 6, '#6b5a52'); line([[40, 148], [40, 72]], INK, 11); line([[40, 146], [40, 74]], '#c98a4b', 5); dot(40, 72, 13, on ? '#fff6a8' : '#d9d2c4'); poly([[20, 16], [60, 16], [76, 68], [4, 68]], on ? '#ffd84a' : '#a58fb3'); eyes(40, 44, 10, !on, 4); if (on) { smile(40, 48, 9); rays(40, 44, 54, 74, 9, '#f0a92b', now * 0.4); } } },
    dog: { w: 3, h: 2, badge: [124, 104, 190], hit: true, sig: true, hard: true, zone: [6, 14, 64, 56], line: 'Feed puppy!', ready: 1.6, floor: true, draw(t, now, p) {
      const C = '#d99a5b', fed = t > 0.9, bob = fed ? Math.abs(sin(now * 9)) * 7 : sin(now * 2) * 1.2;
      box(6, 14, 62, 52, 9, '#3f8fd0'); box(18, 2, 38, 16, 5, '#2f6fa6'); g.save(); g.fillStyle = '#fff'; at(37, 40, 0.5, () => { box(-11, -4, 22, 8, 3, '#fff', null); for (const a of [-11, 11]) for (const b of [-5, 5]) dot(a, b, 5.5, '#fff', null); }); g.restore(); at(68, 40, t < 0 ? -0.5 : 0.5, () => { line([[0, 0], [20, 0]], INK, 6); dot(22, 0, 8, '#e5392b', INK, 3); }); poly([[24, 66], [50, 66], [46, 82], [28, 82]], '#2f6fa6');
      if (t >= 0) for (let i = 0; i < 14; i++) { const q = t * 1.6 - i * 0.09; if (q > 0 && q < 1) dot(38 + sin(i * 5) * 7, 84 + q * q * 58, 5, '#9a5a2c', INK, 2); }
      const full = clampTo((t - 0.5) / 1, 0, 1); if (full) { egg(44, 138, 25 * full, 11 * full, '#9a5a2c', INK, 3); } poly([[12, 138], [76, 138], [84, 159], [4, 159]], '#ef6f6c'); line([[20, 149], [68, 149]], '#fff', 4);
      at(160, 158, 0, () => { at(40, -32, wagging(1, now, fed ? 0.6 : 0.2, fed ? 22 : 5) - 0.5, () => { line([[0, 0], [24, -10]], INK, 14); line([[0, 0], [23, -10]], C, 8); }); egg(16, -30, 32, 27, C); egg(-8, -5, 11, 6, CREAM, INK, 3); egg(30, -5, 12, 6, CREAM, INK, 3); at(-8, -58 - bob + (fed ? 12 : 0), fed ? -0.15 : 0, () => { egg(0, 0, 29, 25, C); egg(-9, 9, 17, 12, CREAM, null); for (const d of [-1, 1]) egg(d * 25 + 1, 3, 9, 19, '#9a5a2c', INK, 3, d * -0.25); eyes(-5, -5, 10, fed, 4); egg(-10, 4, 6, 4.4, INK, null); if (!fed) { egg(-8, 15, 5, 7, '#f28fb0', INK, 2); } else smile(-9, 8, 7); }); }); } },
    flower: { w: 2, h: 2, badge: [104, 84, 165], hit: true, hard: true, zone: [0, 10, 62, 54], floor: true, line: 'Water flower!', ready: 2, draw(t, now) {
      const grow = t < 0.5 ? 0 : pop((t - 0.5) / 1.1), tip = t < 0 ? 0 : 0.55 * ease(t * 3), droop = (1 - grow) * 0.9;
      poly([[96, 122], [150, 122], [143, 159], [103, 159]], '#d9693c'); box(91, 116, 64, 13, 5, '#e98a5a'); at(123, 118, 0, () => { const h = 34 + 50 * grow; g.save(); g.rotate(sin(now * 1.6) * 0.03); curve([0, 0, 0, -h * 0.5, -droop * 10, -h, -droop * 26, -h + droop * 12], null, INK, 9); curve([0, 0, 0, -h * 0.5, -droop * 10, -h, -droop * 26, -h + droop * 12], null, '#58a845', 4.5); egg(11, -14, 11, 5, '#58a845', INK, 2.5, -0.5); at(-droop * 28, -h + droop * 14, 0, () => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + now * 0.15 * grow; egg(cos(a) * 20, sin(a) * 20, 12, 8.5, grow ? '#f2639a' : '#c9a3ad', INK, 2.8, a); } dot(0, 0, 13, '#ffd34d'); eyes(0, -1, 5, !grow, 2.4); if (grow) smile(0, 2, 5, 2.2); else arc(0, 7, 4, Math.PI + 0.3, TAU - 0.3, INK, 2.2); }, 0.55 + grow * 0.6); g.restore(); });
      if (t > 0.2 && t < 2.6) for (let i = 0; i < 9; i++) { const q = (t * 1.8 + i / 9) % 1; egg(84 + q * 26 + i % 3 * 9, 44 + q * q * 62, 3.2, 5.5, '#57b9ee', INK, 1.5); }
      line([[32, 0], [32, 20]], INK, 5); at(32, 24, tip, () => { arc(-22, 20, 15, 1.2, 5, INK, 6); poly([[20, 30], [46, 4], [52, 9], [22, 42]], '#63a9cf'); poly([[41, 2], [52, -4], [60, 8], [51, 15]], '#63a9cf'); box(-22, 2, 46, 40, 8, '#63a9cf'); line([[-14, 14], [16, 14]], '#fff', 4); }); } },
    rocket: { w: 1, h: 2, badge: [40, 86, 135], sig: true, line: 'Go, rocket!', ready: 0.25, floor: true, draw(t, now, p) {
      const lift = t < 0.5 ? 0 : (t - 0.5) ** 2 * 330, shake = t >= 0 && t < 0.9 ? sin(now * 70) * 2.5 : 0; box(6, 148, 68, 12, 4, '#6b5a52'); line([[70, 148], [70, 62], [58, 62]], INK, 6);
      if (t >= 0) for (let i = 0; i < 7; i++) { const q = (t * 1.6 + i / 7) % 1; if (t < 2.4) { g.save(); g.globalAlpha *= 1 - q; dot(40 + (i - 3) * 20 * q, 146 - q * 8 - i % 2 * 10 * q, 9 + q * 15, '#fff', '#d8cfc4', 2); g.restore(); } }
      at(40 + shake, 146 - lift, 0, () => { if (t >= 0) { const f = 30 + sin(now * 50) * 9; poly([[-13, -12], [13, -12], [0, f]], '#ff9a2e', '#e5392b', 3); poly([[-6, -12], [6, -12], [0, f * 0.55]], '#ffe76a', null); } for (const d of [-1, 1]) poly([[d * 17, -44], [d * 33, -14], [d * 15, -18]], '#e5392b'); curve([-20, -14, -28, -60, -18, -104, 0, -126, 18, -104, 28, -60, 20, -14, 20, -14, -20, -14, -20, -14], '#f4f7fa'); g.save(); g.beginPath(); g.rect(-30, -130, 60, 36); g.clip(); curve([-20, -14, -28, -60, -18, -104, 0, -126, 18, -104, 28, -60, 20, -14], '#e5392b'); g.restore(); line([[-19, -94], [19, -94]], INK, 3.5); dot(0, -66, 14, '#8fd4f2'); eyes(0, -67, 5, false, 2.6); smile(0, -64, 5, 2.4); line([[-20, -30], [20, -30]], '#f2b632', 6); }); } },
    egg: { w: 1, h: 1, hit: true, hard: true, line: 'Hatch, egg!', ready: 0.8, draw(t, now) {
      const out = t < 0.35 ? 0 : pop((t - 0.35) * 2.4), rock = t < 0 ? sin(now * 2.4) * 0.07 * (sin(now * 0.9) > 0.4 ? 1 : 0.15) : t < 0.35 ? sin(t * 70) * 0.14 : 0;
      if (out) { at(40, 62 - 24 * out - Math.abs(sin(now * 8)) * 5, 0, () => { dot(0, 0, 21, '#ffd84a'); for (const d of [-1, 1]) egg(d * 21, 3 + wagging(1, now, 5, 20), 6, 11, '#ffd84a', INK, 3, d * -0.7); eyes(0, -5, 7, false, 3.3); poly([[-5, 1], [5, 1], [0, 8]], '#f28a2e', INK, 2); line([[0, -21], [-3, -29]], INK, 3); line([[0, -21], [4, -28]], INK, 3); }); }
      const shell = [[14, 46], [23, 53], [31, 45], [40, 53], [49, 45], [57, 53], [66, 46]];
      if (out) { at(40 + out * 24, 30 - 24 * sin(Math.min(1, out) * 3) + out * 8, out * 1.1, () => poly([[-24, 8], [-16, 15], [-8, 7], [0, 15], [8, 7], [16, 15], [24, 8], [18, -14], [0, -26], [-18, -14]], '#eaf4ff')); g.beginPath(); shell.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.bezierCurveTo(68, 80, 12, 80, 14, 46); g.closePath(); paint('#eaf4ff'); }
      else at(40, 70, rock, () => { curve([0, -60, 20, -60, 28, -30, 26, -14, 22, 4, -22, 4, -26, -14, -28, -30, -20, -60, 0, -60], '#eaf4ff'); for (const [x, y, r] of [[-10, -32, 5], [9, -42, 4], [11, -16, 5.5], [-8, -12, 3.5]]) dot(x, y, r, '#8fc6f2', null); if (t >= 0) line([[-20, -24], [-9, -18], [-2, -27], [7, -19], [20, -26]], INK, 3); });
      curve([4, 62, 10, 86, 70, 86, 76, 62, 60, 72, 20, 72, 4, 62], '#c98a4b'); line([[14, 72], [34, 78]], INK, 2); line([[44, 79], [66, 70]], INK, 2); } },
    jack: { w: 1, h: 1, badge: [40, 10, 150], sig: true, gear: [0, 0], line: 'Peekaboo!', ready: 0.7, draw(t, now) {
      const up = t < 0 ? 0 : pop(t * 2.2), sway = wagging(t, now, 0.14, 7); at(12, 34, t < 0 ? 0 : -1.9 * Math.min(1, t * 8), () => box(-2, -10, 60, 11, 3, '#e5574a'));
      if (up) at(40, 36, sway, () => { const h = 70 * up; for (let i = 0; i < 6; i++) egg(0, -i * h / 7, 15, 6, null, INK, 5); for (let i = 0; i < 6; i++) egg(0, -i * h / 7, 15, 6, null, '#f2b632', 2); at(0, -h - 10, 0, () => { dot(0, 0, 26, '#9b6bd6'); for (const d of [-1, 1]) { line([[d * 12, -22], [d * 20, -40]], INK, 4); dot(d * 20, -42, 7, '#ffd34d', INK, 3); } dot(-9, -5, 8, '#fff', INK, 2.5); dot(9, -5, 8, '#fff', INK, 2.5); eyes(0, -4, 9, false, 3.4); g.beginPath(); g.arc(0, 6, 11, 0, Math.PI); g.closePath(); paint('#a8323a', INK, 2.5); }); });
      const b = t < 0 ? sin(now * 2) * 1 : 0; box(10, 34 - b, 60, 44 + b, 5, '#2a9d8f'); starAt(40, 57, 15, '#ffd34d', INK, 2.5); } },
    carousel: { w: 3, h: 2, gear: [2, 1], line: 'Round and round!', ready: 1.2, draw(t, now, p) {
      const turn = p.ang ? p.ang * 0.9 : 0; line([[120, 20], [120, 120]], INK, 14); line([[120, 20], [120, 120]], '#f2b632', 7);
      const riders = [0, 1, 2, 3].map(i => { const a = turn + i * TAU / 4 + 0.5; return { x: 120 + cos(a) * 82, z: sin(a), i }; }).sort((a, b) => a.z - b.z);
      for (const { x, z, i } of riders) { const y = 66 + z * 6 + (t >= 0 ? sin(now * 5 + i * 1.6) * 7 : 0), k = 0.85 + z * 0.17, C = ['#8fd4f2', '#f28fb0', '#a5d86a', '#ffc46b'][i]; line([[x, 32], [x, 112]], INK, 5); at(x, y, 0, () => { for (const d of [-13, 11]) line([[d, 10], [d - 3, 24]], INK, 6); egg(0, 6, 23, 13, C); egg(18, -12, 11, 9, C, INK, 3, 0.4); poly([[11, -18], [13, -31], [19, -20]], C, INK, 2.5); dot(21, -13, 2.5, INK, null); line([[-21, 2], [-30, 10]], INK, 5); }, k); }
      box(8, 108, 224, 15, 7, '#e5574a'); curve([2, 38, 50, 10, 90, 2, 120, -12, 150, 2, 190, 10, 238, 38, 238, 38, 2, 38, 2, 38], '#e5574a'); for (let i = 0; i < 6; i += 1) { g.beginPath(); g.arc(22 + i * 39.4, 38, 19.7, 0, Math.PI); paint(i % 2 ? '#fff' : '#ffd34d', INK, 3); } starAt(120, -16, 14, '#ffd34d', INK, 3);
      at(200, 120, p.ang + (p.c + 2 + p.r + 1) % 2 * TAU / 20, () => wheel(36, 10, '#8e5bd0')); } },
    train: { w: 3, h: 1, badge: [92, 24, 185], sig: true, line: 'Choo choo!', ready: 0.05, floor: true, draw(t, now) {
      for (let x = 10; x < 240; x += 26) box(x, 72, 9, 8, 2, '#8d5c34', null); line([[0, 72], [240, 72]], INK, 5); const go = t < 0.4 ? 0 : (t - 0.4) ** 2 * 130; at(-go, t >= 0 ? sin(now * 30) * 0.8 : 0, 0, () => {
        box(150, 30, 78, 32, 6, '#f2b632'); for (const x of [172, 206]) { dot(x, 24, 12, x < 190 ? '#8fd4f2' : '#f28fb0'); eyes(x, 23, 4, t < 0, 2.2); } box(150, 34, 78, 28, 6, '#f2b632'); line([[136, 56], [152, 56]], INK, 6); box(34, 26, 70, 36, 12, '#2a9d8f'); box(92, 2, 46, 60, 6, '#e5574a'); box(101, 12, 27, 22, 4, '#dff3fa'); box(86, -6, 58, 11, 5, '#43302b', null); poly([[46, 28], [42, 2], [66, 2], [62, 28]], '#6b5a52'); dot(36, 44, 8, '#ffe98a', INK, 3); eyes(70, 42, 8, t < 0, 3.2); smile(70, 46, 7);
        for (const x of [52, 84, 120, 172, 208]) at(x, 62, -go / 10, () => { dot(0, 0, 11, '#f4e3c1'); line([[-8, 0], [8, 0]], INK, 2.5); line([[0, -8], [0, 8]], INK, 2.5); });
        if (t >= 0) for (let i = 0; i < 4; i++) { const q = (t * 1.2 + i / 4) % 1; g.save(); g.globalAlpha *= 1 - q; dot(54 + q * 40, -6 - q * 52, 8 + q * 14, '#fff', '#cfc6bb', 2); g.restore(); } }); } },
    cone: { w: 1, h: 2, badge: [40, 96, 120], hit: true, hard: true, zone: [6, 6, 68, 50], line: 'Ice cream!', ready: 1.2, floor: true, draw(t, now) {
      const fall = t < 0.15 ? 0 : clampTo((t - 0.15) * 2.6, 0, 1), squash = fall === 1 && t < 0.9 ? 1 + sin((t - 0.53) * 24) * 0.12 * (0.9 - t) * 3 : 1; line([[40, 0], [40, 12]], INK, 7); box(10, 8, 60, 34, 10, '#f28fb0'); at(68, 20, t < 0 ? 0 : 0.7, () => { line([[0, 0], [11, -12]], INK, 5); dot(12, -14, 6, '#e5392b', INK, 2.5); }); poly([[24, 42], [56, 42], [50, 54], [30, 54]], '#c9567c');
      poly([[22, 112], [58, 112], [40, 158]], '#e9b566'); line([[30, 114], [47, 139]], DARK, 2.5); line([[50, 114], [33, 139]], DARK, 2.5); for (const d of [-1, 1]) line([[40 + d * 30, 159], [40 + d * 12, 128]], INK, 5);
      at(40, 60 + fall * fall * 42 + (fall === 1 ? 10 : 0), 0, () => { dot(0, -8, 22, '#fff5e1'); for (const d of [-15, 0, 15]) dot(d, 5, 8.5, '#fff5e1', null); eyes(0, -9, 8, false, 3); smile(0, -6, t < 0 ? 4 : 8); if (fall === 1) { dot(0, -33, 7, '#e5392b', INK, 3); line([[0, -39], [6, -47]], INK, 2.5); for (const [x, y, c] of [[-13, -18, '#3f8fd0'], [12, -19, '#58a845'], [-17, -4, '#e5574a'], [17, -5, '#8e5bd0']]) line([[x, y], [x + 4, y + 3]], c, 3.5); } }, squash, 1 / squash); } },
    boat: { w: 3, h: 1, badge: [132, 22, 165], windy: true, line: 'Sail, boat!', ready: 1.5, floor: true, draw(t, now) {
      const go = t < 0 ? 0 : ease(t / 2.4) * 118, puff = t < 0 ? 3 : 17 + sin(now * 9) * 2; at(56 + go, 54 + sin(now * 2.6) * 2.2, sin(now * 2) * 0.05 + (t >= 0 ? 0.09 : 0), () => { line([[0, 0], [0, -66]], INK, 6); curve([4, -64, 10 + puff, -54, 10 + puff, -22, 4, -12, 4, -12, 4, -64, 4, -64], '#fff'); curve([4, -46, 4 + puff * 0.8, -42, 4 + puff * 0.9, -34, 4, -30, 4, -30, 4, -46, 4, -46], '#e5574a', null); curve([-4, -60, -12 + puff * 0.5, -46, -12 + puff * 0.5, -26, -4, -12, -4, -12, -4, -60, -4, -60], '#ffd34d'); poly([[0, -66], [-16, -73], [0, -80]], '#3f8fd0', INK, 2.5); curve([-36, -4, -28, 24, 28, 24, 38, -4, 38, -4, -36, -4, -36, -4], '#c8632a'); eyes(10, 5, 6, false, 2.8); smile(10, 8, 5, 2.4); }); },
      front(t, now) { g.beginPath(); g.moveTo(4, 58); for (let x = 4; x <= 236; x += 8) g.lineTo(x, 60 + sin(x / 15 + now * (t < 0 ? 2 : 5)) * 3.5); g.lineTo(236, 79); g.lineTo(4, 79); g.closePath(); paint('#57c0ee'); line([[24, 70], [60, 70]], 'rgba(255,255,255,.7)', 3.5); line([[140, 72], [190, 72]], 'rgba(255,255,255,.7)', 3.5); } },
    drum: { w: 2, h: 1, badge: [84, 42, 165], hit: true, hard: true, zone: [14, 26, 82, 50], line: 'Bang drum!', ready: 0.15, draw(t, now) {
      const hop = t < 0 ? 0 : Math.abs(sin(t * 7)) * 11 * Math.max(0.2, 1 - t / 5); line([[30, 0], [30, 40]], INK, 4); line([[78, 0], [78, 40]], INK, 4); box(18, 34, 72, 44, 8, '#e5574a'); for (let x = 22; x < 86; x += 16) line([[x, 40], [x + 8, 72], [x + 16, 40]], '#fff3da', 3.5); box(14, 27, 80, 13, 6, CREAM); box(14, 68, 80, 11, 5, '#f2b632');
      at(128, 56 - hop, 0, () => { for (const d of [-1, 1]) { egg(d * 9, 20, 8, 5, '#f4a340', INK, 2.5); egg(d * 21, 2 - hop, 5, 11, '#4b5870', INK, 3, d * -0.6); } egg(0, 0, 21, 23, '#4b5870'); egg(0, 5, 14, 16, '#fff', null); eyes(0, -8, 7, false, 3.2); poly([[-5, -3], [5, -3], [0, 4]], '#f4a340', INK, 2); }); if (t >= 0 && t < 3) { const q = t * 3 % 1; g.save(); g.globalAlpha *= 1 - q; rays(54, 20, 20 + q * 22, 32 + q * 30, 5, '#f0a92b', Math.PI + 0.3, 5); g.restore(); } } },
    cake: { w: 2, h: 1, badge: [80, 30, 145], windy: true, line: 'Blow candles!', ready: 0.5, floor: true, draw(t, now) {
      egg(80, 76, 70, 7, '#dfe8ee', INK, 3); box(24, 42, 112, 34, 8, '#f28fb0'); g.save(); g.beginPath(); g.rect(20, 38, 120, 24); g.clip(); for (let i = 0; i < 6; i++) dot(34 + i * 18.6, 46, 11, '#fff8ee', INK, 2.5); g.restore(); box(24, 36, 112, 14, 7, '#fff8ee'); eyes(80, 62, 12, false, 3.4); smile(80, 64, 8);
      [52, 80, 108].forEach((x, i) => { box(x - 5, 12, 10, 25, 3, ['#3f8fd0', '#ffd34d', '#58a845'][i], INK, 2.8); if (t < i * 0.12) { const f = sin(now * 9 + i) * 2; curve([x, -14 - f, x + 11, 0, x + 7, 10, x, 10, x - 7, 10, x - 11, 0, x, -14 - f], '#ffae2e', '#e5572e', 2.5); egg(x, 4, 3, 5, '#fff3a0', null); } else if (t < 2.5) { g.save(); g.globalAlpha *= Math.max(0, 0.8 - t / 3); curve([x, 8, x + 10, -4, x - 6, -14, x + 8 + t * 8, -26 - t * 6], null, '#9b938c', 4); g.restore(); } }); } },
    disco: { w: 3, h: 2, badge: [120, 76, 180], sig: true, line: 'Dance party!', ready: 0.8, floor: true, draw(t, now) {
      const on = t >= 0, C = ['#ff5f8f', '#ffd34d', '#4fc3f7', '#8bd450']; if (on) for (let i = 0; i < 6; i++) { const a = now * 0.9 + i * TAU / 6; g.save(); g.globalAlpha *= 0.4; poly([[120, 40], [120 + cos(a) * 250, 40 + sin(a) * 250], [120 + cos(a + 0.28) * 250, 40 + sin(a + 0.28) * 250]], C[i % 4], null); g.restore(); }
      line([[120, 0], [120, 16]], INK, 5); dot(120, 42, 29, on ? '#e8f4ff' : '#9aa4b0'); g.save(); g.beginPath(); g.arc(120, 42, 27, 0, TAU); g.clip(); for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const k = (r * 7 + c * 3 + Math.floor(now * 7)) % 5; if (on && k < 3) { g.fillStyle = C[k]; g.fillRect(93 + c * 9 + 1, 16 + r * 11 + 1, 8, 10); } } for (let i = -2; i < 3; i++) { line([[92, 42 + i * 11], [148, 42 + i * 11]], INK, 1.5); egg(120, 42, Math.abs(i) * 11 + 3, 27, null, INK, 1.5); } g.restore(); dot(120, 42, 29, null);
      ['#f2a24b', '#8d93a8', '#a5cf6a'].forEach((c, i) => { const x = 46 + i * 74, j = on ? Math.abs(sin(now * 8 + i * 1.3)) * 16 : 0, a = on ? sin(now * 8 + i * 1.3) : 0; at(x, 158 - j, a * 0.16, () => { for (const d of [-1, 1]) { egg(d * 10, -3, 9, 5, c, INK, 2.8); line([[d * 17, -28], [d * 32, -28 - (on ? a * d * 18 + 8 : -12)]], INK, 10); line([[d * 17, -28], [d * 31, -28 - (on ? a * d * 18 + 8 : -12)]], c, 5); if (i === 0) egg(d * 9, -74, 6, 17, c, INK, 3, d * 0.15); else if (i === 1) poly([[d * 19, -54], [d * 17, -74], [d * 5, -64]], c, INK, 3); else dot(d * 11, -64, 8, c, INK, 3); } egg(0, -25, 20, 23, c); egg(0, -49, 22, 18, c); eyes(0, i === 2 ? -64 : -51, i === 2 ? 11 : 8, !on, 3.3); if (on) smile(0, -46, 8); else line([[-4, -42], [4, -42]], INK, 2.5); }); }); } },
    hippo: { w: 3, h: 2, badge: [120, 100, 165], sig: true, line: 'Wash hippo!', ready: 1.4, floor: true, draw(t, now) {
      line([[240, 18], [150, 18], [150, 30]], INK, 13); line([[238, 18], [150, 18], [150, 30]], STEEL, 7); poly([[130, 44], [140, 28], [160, 28], [170, 44]], STEEL); const on = t >= 0;
      at(128, on ? Math.abs(sin(now * 6)) * -5 : 0, 0, () => { egg(20, 112, 62, 40, '#a58fc9'); for (const d of [-10, 46]) box(d - 10, 138, 24, 22, 7, '#a58fc9'); at(-36, 96, on ? sin(now * 6) * 0.06 : 0, () => { for (const d of [-1, 1]) dot(d * 20, -35, 8, '#a58fc9'); egg(0, -14, 31, 27, '#a58fc9'); egg(-4, 14, 40, 24, '#b9a5d9'); eyes(0, -17, 12, false, 4); dot(-18, 4, 4, INK, null); dot(8, 4, 4, INK, null); arc(-4, 14, 20, 0.3, Math.PI - 0.3, INK, 3.5); if (!on) for (const [x, y] of [[20, -22], [-28, 22], [26, 18]]) egg(x, y, 8, 5, '#8a5a35', null); }); if (!on) for (const [x, y] of [[10, 92], [46, 104], [30, 126], [64, 120]]) egg(x, y, 11, 7, '#8a5a35', null); });
      if (on) { for (let i = 0; i < 18; i++) { const q = (t * 1.9 + i / 18) % 1; egg(134 + (i * 7) % 33 + (i % 5 - 2) * q * 12, 46 + q * 66, 3, 7, '#57b9ee', INK, 1.3); } for (let i = 0; i < 9; i++) { const k = Math.min(1, t * 1.4); dot(70 + (i * 37) % 130, 78 + (i * 23) % 60 + sin(now * 2 + i) * 4, (7 + i % 4 * 4) * k, 'rgba(255,255,255,.85)', '#9fd0e6', 2); } } } },
    gift: { w: 1, h: 1, badge: [40, 24, 105], sig: true, line: 'Open present!', ready: 0.7, draw(t, now) {
      const up = t < 0.1 ? 0 : pop((t - 0.1) * 1.8); if (up) at(40, 38 - 40 * up - Math.abs(sin(now * 7)) * 5, 0, () => { for (const d of [-1, 1]) dot(d * 17, -17, 9, '#b9773f'); dot(0, 0, 23, '#b9773f'); egg(0, 7, 11, 8, '#f0cfa2', null); eyes(0, -4, 8, false, 3.3); egg(0, 3, 4, 3, INK, null); smile(0, 6, 6, 2.5); for (const d of [-1, 1]) egg(d * 22, 17, 6, 10, '#b9773f', INK, 3, d * -0.9); });
      const w = t < 0 && sin(now * 0.8) > 0.75 ? sin(now * 30) * 1.5 : 0; box(10 + w, 36, 60, 43, 4, '#8e5bd0'); box(33 + w, 36, 14, 43, 0, '#ffd34d', null); line([[33 + w, 37], [33 + w, 78]], INK, 2); line([[47 + w, 37], [47 + w, 78]], INK, 2);
      at(40 + w - up * 32, 30 - 30 * sin(Math.min(1, up) * 2.6) + up * 20, -up * 1.9, () => { box(-35, -6, 70, 15, 4, '#a779e6'); box(-7, -6, 14, 15, 0, '#ffd34d', null); for (const d of [-1, 1]) egg(d * 12, -13, 12, 7, '#ffd34d', INK, 3, d * -0.4); dot(0, -10, 5, '#ffd34d', INK, 2.5); }); } },
    sparks: { w: 2, h: 1, badge: [74, -150, 300], sig: true, line: 'Fireworks!', ready: 1.3, floor: true, draw(t, now) {
      if (t >= 0) [[30, -150, '#ff5f8f', 0], [80, -230, '#ffd34d', 0.35], [132, -140, '#4fc3f7', 0.7], [-20, -260, '#8bd450', 1.1], [170, -270, '#c58bff', 1.5]].forEach(([x, y, c, d]) => { const q = (t - d) % 2.4; if (q < 0) return; if (q < 0.5) { const k = ease(q * 2); line([[80 + (x - 80) * k, 30 + (y - 30) * k], [80 + (x - 80) * k, 46 + (y - 30) * k]], c, 6); } else { const k = (q - 0.5) / 1.3; if (k < 1) { g.save(); g.globalAlpha *= 1 - k * k; const r = 78 * (1 - (1 - k) ** 3); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + d; line([[x + cos(a) * r * 0.55, y + sin(a) * r * 0.55 + k * 18], [x + cos(a) * r, y + sin(a) * r + k * 24]], c, 6); dot(x + cos(a) * r, y + sin(a) * r + k * 24, 5, '#fff', null); } g.restore(); } } });
      box(12, 60, 136, 19, 5, WOOD); [['#ff5f8f', 32, 0], ['#ffd34d', 80, 0.35], ['#4fc3f7', 128, 0.7]].forEach(([c, x, d]) => { box(x - 14, 30, 28, 33, 4, c); line([[x - 13, 46], [x + 13, 46]], '#fff', 5); if (t < d) { poly([[x - 17, 31], [x + 17, 31], [x, 6]], '#e5392b'); } }); } },
    robot: { w: 2, h: 2, badge: [108, 74, 150], gear: [0, 1], sig: true, line: 'Wake up, robot!', ready: 0.8, floor: true, draw(t, now, p) {
      const on = t >= 0, j = on ? Math.abs(sin(now * 7)) * 9 : 0, a = on ? sin(now * 7) : 0; at(100, 158 - j, on ? a * 0.05 : 0.04, () => { for (const d of [-1, 1]) { box(d * 16 - 9, -22, 18, 22 + (on ? j * (d > 0 ? 1 : 0) : 0), 4, '#8a98a5'); at(d * 32, -68, d * (on ? -1.9 - a * 0.6 : -0.1), () => { line([[0, 0], [0, 32]], INK, 13); line([[0, 0], [0, 32]], '#8a98a5', 7); dot(0, 35, 8, '#f2b632', INK, 3); }); } box(-32, -80, 64, 60, 10, '#5fb7c9'); starAt(0, -50, 15, on ? '#ffe14a' : '#7d8c95', INK, 3); line([[0, -126], [0, -140]], INK, 4); dot(0, -144, 7, on && sin(now * 14) > 0 ? '#ff6a4d' : '#b9655a', INK, 3); box(-37, -128, 74, 44, 12, '#8fd4e0'); box(-27, -119, 54, 26, 8, '#2c3b46'); if (on) { for (const d of [-1, 1]) dot(d * 13, -107, 6.5, '#8dff8a', null); arc(0, -106, 7, 0.3, Math.PI - 0.3, '#8dff8a', 3); } else for (const d of [-1, 1]) line([[d * 13 - 6, -106], [d * 13 + 6, -106]], '#6f8794', 4); });
      at(40, 120, p.ang + (p.c + p.r + 1) % 2 * TAU / 20, () => wheel(35, 10, '#8e5bd0')); } },
    chest: { w: 2, h: 1, badge: [80, 18, 150], sig: true, line: 'Open treasure!', ready: 0.8, floor: true, draw(t, now) {
      const up = t < 0 ? 0 : pop(t * 2); if (up) { g.save(); g.globalAlpha *= 0.55; rays(80, 30, 30, 120, 9, '#ffe98a', Math.PI + 0.35 + sin(now) * 0.05, 12); g.restore(); for (let i = 0; i < 9; i++) { const q = (t * 0.9 + i / 9) % 1; if (t < 4) { const x = 80 + (i - 4) * 20 * q * 1.3, y = 30 - 320 * q * (1 - q); if (i % 2) starAt(x, y, 10, '#ffd34d', INK, 2.5, now * 3 + i); else dot(x, y, 8, ['#ff5f8f', '#4fc3f7', '#8bd450'][i % 3], INK, 2.5); } } }
      at(80, 38, 0, () => { if (up) egg(0, 0, 50, 12, '#ffd34d', INK, 3); }); at(18, 38, -up * 0.9, () => { curve([0, 0, 2, -38, 122, -38, 124, 0, 124, 0, 0, 0, 0, 0], '#b9673a'); line([[24, -25], [24, -1]], '#f2b632', 7); line([[100, -25], [100, -1]], '#f2b632', 7); }); box(18, 38, 124, 41, 6, '#c97a45'); line([[42, 40], [42, 78]], '#f2b632', 7); line([[118, 40], [118, 78]], '#f2b632', 7); box(68, 32, 24, 26, 5, '#f2b632'); dot(80, 43, 4, INK, null); line([[80, 43], [80, 51]], INK, 3.5); } },
    tree: { w: 2, h: 2, sig: true, line: 'Light tree!', ready: 1, floor: true, draw(t, now) {
      const on = t >= 0; box(68, 132, 24, 27, 4, '#8d5c34'); for (const [y, w] of [[134, 72], [98, 58], [62, 42]]) curve([80 - w, y, 80 - w * 0.4, y - 12, 80 - 18, y - 36, 80, y - 54, 98, y - 36, 80 + w * 0.4, y - 12, 80 + w, y, 80 + w * 0.5, y + 10, 80 - w * 0.5, y + 10, 80 - w, y], '#3c8f4d'); const C = ['#ff5f5f', '#ffd34d', '#4fc3f7', '#ff9de0'];
      [[50, 128], [80, 134], [112, 126], [58, 94], [90, 98], [106, 90], [72, 62], [92, 58]].forEach(([x, y], i) => { const lit = on && t > i * 0.09 && sin(now * 5 + i * 2) > -0.5; if (lit) { g.save(); g.globalAlpha *= 0.4; dot(x, y, 15, C[i % 4], null); g.restore(); } dot(x, y, 7, lit ? C[i % 4] : '#7c8f80', INK, 2.5); }); if (on) rays(80, 12, 22, 36, 8, '#f0a92b', now, 4); starAt(80, 12, 18, on ? '#ffe14a' : '#a9a58d', INK, 3); eyes(80, 82, 9, !on, 3.4); if (on) smile(80, 85, 8); } },
  };
  for (const [name, goal] of Object.entries(GOALS)) LINES['goal ' + name] = goal.line;

  /* ---------- the machines ----------
     [name, level, what's there already, what's missing (one way of doing it, in order), parts too many, the goal's wire]. Level 3 is 14 places by 9, the others 12 by 8 */
  const MACHINES = [
    ['bell', 1, 'goal:bell 10 4, motor 1 7, gear 2 7, gear 3 7, winder:red 4 7, claw:red 10 0, ramp< 9 1, dominoes 7 1, dominoes 5 1, ball 4 1, plank 3 1, tube 0 3, plank*4 2 4, plank 8 4', 'plank 6 4'],
    ['splash', 1, 'goal:pool 4 6, claw 0 0, ramp 0 1, dominoes 2 1, button:red 4 1, cactus 5 1, motor:red 0 3, gear 1 3, gear 2 3, winder:blue 3 3, claw:blue 10 1, ramp< 9 2, ramp 7 3, ramp< 9 4', 'ramp< 7 5'],
    ['dog', 1, 'goal:dog 8 5, claw 10 0, ramp< 9 1, dominoes 7 1, dominoes 5 1, button:red 4 1, motor:red 3 0, gear 2 0, gear 1 0, winder:blue 0 0, claw:blue 0 2, ramp 0 3, belt 2 3', 'spring 5 6'],
    ['cat', 1, 'goal:cat 9 5, plank*4 8 5, claw 10 0, ramp< 9 1, pig< 8 1, plank*6 3 1, button:red 2 1, motor:red 1 6, gear 2 6, gear 3 6, winder:blue 4 6, fan:blue 1 4, ball 3 4, plank*4 2 4', 'tube 6 4'],
    ['balloons', 1, 'goal:pops 0 0, claw 0 0, ramp 0 1, dominoes 2 1, dominoes 4 1, button:red 6 1, claw:red 10 1, ramp< 9 2, pig< 8 2, plank*5 4 2, button:blue 3 2, fan:blue 3 5, plank*6 4 4, balloon 5 6, balloon 7 6', 'cactus 10 5'],
    ['lamp', 1, 'goal:lamp 5 6, motor 0 6, gear 1 6, gear 2 6, winder:yellow 3 6, claw:yellow 6 2, ramp 6 3, dominoes 8 3, button:green 10 3, motor:green 11 5, gear 10 5, gear 9 5, winder:red 8 5, claw:red 10 0, ramp< 9 1, pig< 8 1, plank*4 5 1', 'plank 3 3, button:blue 2 3', '', 'blue'],
    ['rocket', 1, 'goal:rocket 10 6, motor 7 3, gear 8 3, gear 9 3, winder:yellow 10 3, claw:yellow 11 0, ramp< 10 1, pig< 9 1, plank*5 5 1, button:green 4 1, claw:green 0 0, ramp 0 1, bucket:blue 3 3, motor:blue 2 5, gear 3 5, gear 5 5, gear 6 5, winder:red 7 5', 'gear 4 5', '', 'red'],
    ['flower', 1, 'goal:flower 10 5, claw 11 0, ramp< 10 1, dominoes 8 1, button:red 7 1, cactus 6 1, motor:red 5 0, gear 4 0, gear 3 0, winder:blue 2 0, claw:blue 1 2, seesaw< 1 6, ball 3 5, plank*3 5 3', 'ramp 8 4'],

    ['egg', 2, 'goal:egg 8 5, plank 8 5, claw 0 0, dominoes 2 1, ball 6 1, plank 6 1', 'ramp 0 1, dominoes 4 1, tube 8 1, spring< 11 5', 'plank'],
    ['jack', 2, 'goal:jack 6 7, claw 2 0, ramp 2 1, dominoes 4 1, button:blue 6 1, claw:blue 9 1, ramp< 8 2, motor:red 1 4, gear 2 4, gear 3 5, gear 3 6, gear 4 7', 'bucket:red 6 4, gear 3 4, gear 3 7, gear 5 7', 'spring'],
    ['carousel', 2, 'goal:carousel 0 6, claw 0 0, fan:blue 1 3, ball 3 3, plank 2 3, motor:red 6 7, gear 4 7', 'button:blue 0 2, ramp 4 4, bucket:red 7 6, gear 5 7, gear 3 7', 'cactus'],
    ['train', 2, 'goal:train 8 7, claw 0 0, plank 2 1, pig 2 1', 'ramp 0 1, plank 4 1, dominoes 7 3, button:red 9 3', 'spring', 'red'],
    ['cone', 2, 'goal:cone 8 5, claw 0 0', 'ramp 0 1, cannon 3 3, belt< 10 3', 'dominoes'],
    ['boat', 2, 'goal:boat 8 7, claw 1 1, ball 3 4', 'seesaw< 1 5, plank 5 2, button:blue 7 2, fan:blue 5 7', 'cactus'],
    ['drum', 2, 'goal:drum 9 2, claw 0 0, ramp 0 1', 'spring 4 4, plank 6 1, toaster 9 5', 'ramp'],
    ['cake', 2, 'goal:cake 8 7, claw 0 0, dominoes 2 1, hatch:red 5 3, ball 5 3', 'ramp 0 1, button:red 4 1, button:blue 5 6, fan:blue 4 7', 'gear'],

    ['disco', 3, 'goal:disco 10 7, claw 0 0, dominoes 2 1, claw:red 8 1, ball 2 4, plank*4 1 4, button:blue 12 2, motor:green 1 7, winder:yellow 4 7', 'ramp 0 1, button:red 4 1, seesaw< 8 5, ball 10 4, fan:blue 0 4, bucket:green 6 6, gear 2 7, gear 3 7', 'spring', 'yellow'],
    ['hippo', 3, 'goal:hippo 9 7, claw 0 1, pig 3 3, plank*3 2 3, motor:blue 10 2, gear 11 2, winder:green 12 4, claw:green 1 5, ramp 1 6, bucket:red 5 7', 'tube 0 2, ramp 5 4, dominoes 7 4, button:blue 9 4, gear 12 2, gear 12 3, belt 3 6', 'cactus', 'red'],
    ['gift', 3, 'goal:gift 10 8, claw 12 0, ramp< 11 1, hatch:blue 6 4, ball 6 4, motor:red 1 6, winder:blue 3 7, button:green 11 5, motor:green 13 5, winder:yellow 13 7', 'cannon< 9 3, ramp 0 4, button:red 2 4, gear 1 7, gear 2 7, belt 6 5, spring 9 7, gear 13 6', 'plank', 'yellow'],
    ['fireworks', 3, 'goal:sparks 4 8, claw 1 1, ball 3 4, motor:red 12 6, winder:blue 9 6', 'seesaw< 1 5, belt 5 2, spring 8 5, plank 10 2, bucket:red 12 4, gear 11 6, gear 10 6', 'ramp, cactus', 'blue'],
    ['robot', 3, 'goal:robot 12 7, claw 11 0, dominoes 8 1, pig< 7 1, plank 6 1, fan:red 5 6, ball 6 6, plank*1 6 6, motor:blue 11 5, gear 11 8', 'ramp< 10 1, dominoes 3 3, button:red 2 3, ramp 7 7, bucket:blue 9 8, gear 11 6, gear 11 7', 'spring, plank'],
    ['treasure', 3, 'goal:chest 10 8, claw 6 0, claw:red 12 1, motor:blue 7 6, winder:yellow 7 8', 'seesaw 4 4, ball 4 3, belt< 1 1, tube 0 3, cannon 3 6, button:red 9 4, button:blue 12 5, gear 7 7', 'plank', 'yellow'],
    ['tree', 3, 'goal:tree 10 7, claw 0 4, motor:blue 11 1, winder:red 11 4', 'spring 0 8, spring 2 5, spring 4 2, belt 5 2, dominoes 7 3, button:blue 9 3, gear 11 2, gear 11 3', 'ramp, seesaw', 'red'],
    ['party', 3, 'goal:pops 0 0, claw 0 0, pig 4 1, plank 4 1, fan:red 0 6, plank*5 1 5, balloon 2 7, balloon 4 7, claw:red 9 0, fan:blue 8 5, plank*5 9 4, balloon 10 7', 'ramp 0 1, dominoes 2 1, button:red 7 3, cactus 6 6, ramp 9 1, bucket:blue 11 2, cactus 13 5', 'spring, tube'],
  ];

  /* ---------- sounds: made here, short, and only if the app's sounds are on ---------- */
  const hiss = t => { const q = sin(t * 91234.5) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }, fall = (t, k) => Math.exp(-k * t), hum = (t, f) => sin(TAU * f * t), slide = (t, f, to, secs) => sin(TAU * (f * t + (to - f) * t * t / (2 * secs)));
  const SOUNDS = {
    knock: [0.14, t => (hum(t, 190) + hum(t, 410) * 0.4) * fall(t, 34), 0.35], tip: [0.07, t => (hum(t, 980) + hiss(t) * 0.4) * fall(t, 75), 0.3], place: [0.12, t => (hum(t, 330) + hum(t, 660) * 0.5) * fall(t, 32), 0.45],
    boing: [0.6, t => sin(TAU * (170 * t + 90 * t * t) + 3 * sin(TAU * 11 * t)) * fall(t, 5), 0.45], whee: [0.45, t => slide(t, 480, 1000, 0.45) * Math.min(1, t * 20) * (1 - t / 0.45), 0.25], up: [0.3, t => slide(t, 260, 900, 0.3) * (1 - t / 0.3), 0.3], drop: [0.35, t => slide(t, 760, 240, 0.35) * (1 - t / 0.35), 0.3],
    boom: [0.6, t => (slide(t, 130, 40, 0.6) + hiss(t) * 0.35 * fall(t, 14)) * fall(t, 6), 0.8], push: [0.16, t => (t < 0.06 ? hum(t, 420) : hum(t, 640)) * fall(t % 0.06, 24), 0.35], pop: [0.14, t => (hiss(t) * 0.8 + slide(t, 900, 300, 0.14)) * fall(t, 32), 0.5],
    blow: [0.7, t => hiss(Math.floor(t * 5200) / 5200) * 0.5 * sin(Math.PI * t / 0.7), 0.25], turn: [0.4, t => hum(t, 700) * fall(t % 0.08, 90), 0.3], in: [0.2, t => slide(t, 420, 210, 0.2) * fall(t, 14), 0.45], run: [0.42, t => slide(t % 0.14, 1100, 1900, 0.14) * sin(Math.PI * (t % 0.14) / 0.14), 0.18],
    toast: [0.5, t => hum(t, 1318) * fall(t, 8) + hiss(t) * 0.5 * fall(t, 60), 0.35], ding: [0.5, t => hum(t, 1568) * fall(t, 8), 0.3], bell: [0.8, t => hum(t, 1046) * fall(t, 4) + hum(t, 2637) * 0.3 * fall(t, 7) + (t > 0.35 ? hum(t, 784) * fall(t - 0.35, 4) : 0), 0.4],
    hooray: [0.6, t => [660, 880, 1320].reduce((sum, f, i) => { const u = t - i * 0.13; return u < 0 ? sum : sum + hum(u, f) * fall(u, 9) * 0.6; }, 0), 0.4],   // made here, as the app's own chime is a sound file and those can be slow to start
    splash: [0.6, t => hiss(t) * fall(t, 7) * (0.6 + 0.4 * hum(t, 9)), 0.4], whoosh: [0.8, t => (hiss(Math.floor(t * 6000) / 6000) * 0.7 + slide(t, 90, 300, 0.8) * 0.4) * Math.min(1, t * 6) * (1 - t / 0.8), 0.5], choo: [0.7, t => (hum(t, 622) + hum(t, 740) + hum(t, 932)) / 3 * (t < 0.2 || t > 0.28 ? 1 : 0) * Math.min(1, (0.7 - t) * 9), 0.35],
  };
  const GOAL_SOUND = { bell: 'bell', pool: 'splash', rocket: 'whoosh', drum: 'boom', train: 'choo', sparks: 'boom', cat: 'bell', boat: 'whoosh', hippo: 'splash', flower: 'splash', egg: 'pop', jack: 'boing' };
  function play(s, name) {
    const at = performance.now(), sound = SOUNDS[name]; if (!sound || !s.o.sounds || document.hidden || at - (s.heard[name] || -999) < 70) return; s.heard[name] = at;
    const [secs, wave, volume] = sound; if (window.playNow) playNow('contraption ' + name, secs, wave, volume);   // no playMade when it can't: starting one of those froze an iPad for most of a second
  }
  // the word for what just happened: each one once in a run, and never on top of the last
  function tell(s, name, wait = 1500) { const now = performance.now(); if (!LINES[name] || s.told.has(name) || now - s.spoke < wait) return; s.told.add(name); s.spoke = now; clearTimeout(s.talk); s.talk = setTimeout(() => { if (st === s) s.o.say(LINES[name]); }, 0); }   // once the frame is out of the way: handing words to the tablet can hold it up

  /* ---------- where everything goes ----------
     The tray down the left with the button under it, the goal at the top, and the machine in the rest. On a tall screen the tray is at the bottom */
  const CSS = `
  .contraptionGame { position: absolute; inset: 0; overflow: hidden; background: #6f4528; touch-action: none; user-select: none; -webkit-user-select: none; }
  .contraptionGame canvas { position: absolute; left: 0; top: 0; }
  .contraptionGame .contraptionGo { position: absolute; z-index: 3; border: 5px solid #43302b; border-radius: 50%; background: #41b455; padding: 0; display: grid; place-items: center; box-shadow: 0 7px 0 #1f6b30; }
  .contraptionGame .contraptionGo svg { width: 62%; height: 62%; pointer-events: none; }
  .contraptionGame .contraptionGo .contraptionHalt, .contraptionGame .contraptionGo.halting .contraptionStart { display: none; }
  .contraptionGame .contraptionGo.halting { background: #ee8434; box-shadow: 0 7px 0 #9a4a12; }
  .contraptionGame .contraptionGo.halting .contraptionHalt { display: block; }
  .contraptionGame .contraptionGo.ready { animation: contraptionReady .9s ease-in-out infinite; }
  @keyframes contraptionReady { 50% { transform: scale(1.13); } }`;
  let st = null;
  const inTray = q => q.c === null, flat = p => layer(p) === 'floor', tall = p => flat(p) ? 34 : size(p).h * U, midway = p => flat(p) ? size(p).h * U + 8 : size(p).h * U / 2;   // a plank or a belt is only as tall as its board, and its middle is the board's
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const wide = W >= H, sharp = Math.min(window.devicePixelRatio || 1, 1.25) * s.quality, { C, R } = s.m, n = s.pieces.length, top = clampTo(H * 0.125, 62, 104), goSize = clampTo(Math.min(W, H) * 0.17, 84, 132);
    Object.assign(s, { W, H, wide }); s.canvas.style.width = W + 'px'; s.canvas.style.height = H + 'px';
    const tw = wide ? clampTo(W * 0.185, 150, 270) : W - goSize - 40, th = wide ? H - goSize - 46 : clampTo(H * 0.2, 120, 260); s.tray = { x: 10, y: wide ? 10 : H - th - 10, w: tw, h: th };
    const x0 = wide ? tw + 26 : 14, k = s.k = Math.min((W - x0 - 20) / (C * U), (H - top - (wide ? 24 : th + 34)) / (R * U)); s.x = Math.round(x0 + (W - x0 - 20 - C * U * k) / 2); s.y = Math.round(top + Math.max(0, H - top - (wide ? 24 : th + 34) - R * U * k) * 0.5);
    s.badge = { x: Math.max(s.x + C * U * k / 2, W / 2 + 170), y: Math.max(top, s.y - 6) / 2, r: Math.min(top, s.y) / 2 - 5 }; if (!wide) s.badge.x = W / 2 + 150;
    // the tray: as many across as makes them biggest
    const fit = (p, cw, rh) => Math.min(k, (cw - 12) / (p.w * U), (rh - 14) / (tall(p) + 8));
    let best = null; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), q = s.pieces.reduce((sum, p) => sum + Math.sqrt(fit(p, (tw - 20) / c, (th - 20) / r)), 0); if (!best || q > best.q + 1e-6) best = { c, r, q }; }
    const cw = (tw - 20) / best.c, rh = Math.min((th - 20) / best.r, 190), y0 = s.tray.y + 10 + (th - 20 - rh * best.r) / 2;
    s.pieces.forEach(p => { p.home = { x: s.tray.x + 10 + (p.slot % best.c + 0.5) * cw, y: y0 + (Math.floor(p.slot / best.c) + 0.5) * rh, w: cw, h: rh, k: fit(p, cw, rh) }; if (inTray(p) && !p.held) p.now = { ...p.home }; });
    Object.assign(s.go.style, { width: goSize + 'px', height: goSize + 'px', left: (wide ? s.tray.x + tw / 2 - goSize / 2 : W - goSize - 14) + 'px', top: (wide ? H - goSize - 18 : H - 10 - th / 2 - goSize / 2) + 'px' });
    crisp = k * sharp * 1.05; pictures.clear(); canvases(s);
  }
  function canvases(s) { s.sharp = Math.min(window.devicePixelRatio || 1, 1.25) * s.quality; for (const c of [s.canvas, s.back, s.calm]) { c.width = Math.round(s.W * s.sharp); c.height = Math.round(s.H * s.sharp); } s.stillKey = null; backdrop(s); }
  // frames coming late for a while (s.late, in ms): between runs, fewer dots to fill, then leave out the trimmings. (A tablet saving its battery gives a steady 33 ms: that's not late)
  function keepUp(s) {
    if (s.late < 37) return; s.late = 17;
    if (s.quality > 0.7) { s.quality -= 0.18; plain = s.quality < 0.7; canvases(s); }
  }
  // what never changes: the workshop wall, the pegboard and the tray
  function backdrop(s) {
    g = s.back.getContext('2d'); g.setTransform(s.sharp, 0, 0, s.sharp, 0, 0); g.lineJoin = g.lineCap = 'round'; const { W, H, k, tray, m } = s, w = m.C * U * k, h = m.R * U * k;
    g.fillStyle = '#8a5a36'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 92) { g.fillStyle = x / 92 % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.035)'; g.fillRect(x, 0, 92, H); line([[x, 0], [x, H]], 'rgba(60,30,10,.35)', 2); }
    box(s.x - 11, s.y - 11, w + 22, h + 24, 16, '#b97a3f', INK, 4); box(s.x, s.y, w, h, 6, '#f4e2bd', null);
    g.save(); g.beginPath(); g.rect(s.x, s.y, w, h); g.clip(); for (const [x, y, r, n, c] of [[0.93, 0.97, 190, 16, '#ecd5a4'], [0.72, 1.02, 110, 12, '#eedab0'], [0.04, 0.9, 130, 12, '#ecd5a4'], [0.5, 0.06, 90, 10, '#eedab0']]) at(s.x + w * x, s.y + h * y, 0.2, () => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n; for (const e of [-0.5, 0.5]) g.lineTo(cos(a + e * Math.PI / n * 0.8) * (i % 2 ? r : r * 0.86), sin(a + e * Math.PI / n * 0.8) * (i % 2 ? r : r * 0.86)); } g.closePath(); paint(c, null); dot(0, 0, r * 0.42, '#f4e2bd', null); }, k); g.restore();
    g.fillStyle = '#dfc492'; g.beginPath(); for (let c = 0; c <= m.C * 2; c++) for (let r = 0; r <= m.R * 2; r++) { const x = s.x + c * U * k / 2, y = s.y + r * U * k / 2; if (c && r && c < m.C * 2 && r < m.R * 2) { g.moveTo(x + 2.6 * k + 0.4, y); g.arc(x, y, 2.6 * k + 0.4, 0, TAU); } } g.fill();
    line([[s.x, s.y + h + 1], [s.x + w, s.y + h + 1]], INK, 3); line([[s.x - 2, s.y + h + 7], [s.x + w + 2, s.y + h + 7]], 'rgba(255,255,255,.3)', 3);
    box(tray.x, tray.y, tray.w, tray.h, 18, '#c98d52', INK, 4); box(tray.x + 8, tray.y + 8, tray.w - 16, tray.h - 16, 12, '#f1d6a6', null);
  }
  const middle = (s, p) => [s.x + (p.c + p.w / 2) * U * s.k, s.y + (p.r * U + midway(p)) * s.k];

  /* ---------- putting parts in ---------- */
  const same = (p, q) => p.type === q.type && p.k === q.k && (p.f === q.f || !TYPES[p.type].turns);
  const layer = p => p.type === 'goal' ? 'body' : TYPES[p.type].layer || 'body';
  const apart = (p, c, r, q) => { const z = size(q); return layer(p) !== layer(q) || c >= q.c + z.w || q.c >= c + p.w || r >= q.r + z.h || q.r >= r + p.h; };
  const others = (s, p) => s.pieces.filter(q => q !== p && !inTray(q) && !q.held);
  const room = (s, p, c, r) => c >= 0 && r >= 0 && c + p.w <= s.m.C && r + p.h <= s.m.R && [...s.m.fixed, ...others(s, p)].every(q => apart(p, c, r, q));
  // where a part held with its middle at x, y would go: { c, r, out } (out: the one that was there, which goes back to the tray), or null
  function aim(s, p, x, y) {
    const cx = (x - s.x) / s.k / U, cy = (y - s.y) / s.k / U; let best = null, far = s.m.level === 1 ? 2.3 : 1.5;
    if (s.m.level < 3) {
      for (const q of s.m.gaps) {
        const z = size(q), d = Math.hypot(cx - q.c - z.w / 2, cy - q.r - midway(q) / U), fits = s.m.level === 1 ? same(p, q) : p.w <= z.w && p.h <= z.h && (!flat(q) || flat(p)); if (!fits || d >= far) continue;
        far = d; best = { c: q.c, r: q.r + z.h - p.h, out: others(s, p).find(o => !(o.c >= q.c + z.w || q.c >= o.c + o.w || o.r >= q.r + z.h || q.r >= o.r + o.h)) };
      }
      return best;
    }
    const c0 = Math.round(cx - p.w / 2), r0 = Math.round(cy - midway(p) / U); for (let c = c0 - 1; c <= c0 + 1; c++) for (let r = r0 - 1; r <= r0 + 1; r++) { const d = Math.hypot(cx - c - p.w / 2, cy - r - midway(p) / U); if (d < 1.3 && d < far && room(s, p, c, r)) { far = d; best = { c, r }; } }
    return best;
  }
  // is there a part in this empty place?
  const filled = (s, q) => s.pieces.some(p => !inTray(p) && !p.held && p.c < q.c + size(q).w && q.c < p.c + p.w && p.r < q.r + size(q).h && q.r < p.r + p.h);
  const alone = p => build({ C: p.w, R: p.h, fixed: [{ ...p, c: 0, r: 0, n: 0 }] }, []);
  function rebuild(s) {
    s.sim = build(s.m, s.pieces.filter(p => !inTray(p) && !p.held)); s.changed = true;
    s.full = s.m.level < 3 ? s.m.gaps.every(q => filled(s, q)) : s.pieces.filter(p => !inTray(p)).length >= s.m.gaps.length;
    s.go.classList.toggle('ready', s.mode === 'edit' && s.full);
  }
  const point = (s, e) => ({ x: e.clientX - s.box.left, y: e.clientY - s.box.top });
  function grabbed(s, x, y) {
    let best = null, far = 1e9;
    for (const p of s.pieces) {
      if (p.held) continue; let dx, dy, d;
      if (inTray(p)) { dx = Math.abs(x - p.home.x) - p.home.w / 2; dy = Math.abs(y - p.home.y) - p.home.h / 2; if (dx > 0 || dy > 0) continue; d = 0; }
      else { const [mx, my] = middle(s, p); dx = Math.max(0, Math.abs(x - mx) - p.w * U * s.k / 2); dy = Math.max(0, Math.abs(y - my) - tall(p) * s.k / 2); d = Math.hypot(dx, dy); if (d > 16) continue; if (layer(p) === 'floor') d += 1; }
      if (d < far) { far = d; best = p; }
    }
    return best;
  }
  const LIFT = 0.45;     // held this many places above the finger, so it can be seen
  function takeHold(s, e) {
    if (st !== s || !s.W || e.target.closest('.contraptionGo')) return; e.preventDefault();
    s.box = s.wrap.getBoundingClientRect(); const q = point(s, e); s.last = Date.now(); s.demo = null;
    if (Math.hypot(q.x - s.badge.x, q.y - s.badge.y) < s.badge.r + 12) { s.ring = performance.now(); if (s.mode === 'edit') s.o.say(s.goal.line); return; }
    if (s.mode !== 'edit') return;
    const p = grabbed(s, q.x, q.y); if (!p) return;
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    s.drags.set(e.pointerId, { p, x: q.x, y: q.y, at: Date.now(), from: { c: p.c, r: p.r }, moved: false }); p.held = true; p.now = { x: q.x, y: q.y - LIFT * U * s.k, k: s.k * 1.06 }; play(s, 'pop'); rebuild(s);
  }
  function carry(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return; s.last = Date.now(); const q = point(s, e); if (Math.hypot(q.x - d.x, q.y - d.y) > 14) d.moved = true;
    d.p.now = { x: q.x, y: q.y - LIFT * U * s.k, k: s.k * 1.06 }; d.to = aim(s, d.p, d.p.now.x, d.p.now.y);
  }
  function letGo(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return; s.drags.delete(e.pointerId); s.last = Date.now(); const p = d.p; p.held = false;
    if (!d.moved || e.type === 'pointercancel') {   // a tap: turns it round on the hard level; otherwise it gives a wiggle
      settle(s, d); if (e.type === 'pointercancel') return;
      if (s.m.level === 3 && TYPES[p.type].turns) { p.f = !p.f; p.sim = alone(p); play(s, 'push'); p.wiggle = performance.now(); rebuild(s); } else { p.wiggle = performance.now(); if (inTray(p) && s.m.level < 3) { s.told.delete('drag'); tell(s, 'drag', 2500); } }
      return;
    }
    const to = aim(s, p, p.now.x, p.now.y);
    if (!to) { p.c = p.r = null; play(s, 'drop'); rebuild(s); return; }
    if (to.out && to.out !== p) { const o = to.out, [x, y] = middle(s, o); o.c = o.r = null; o.now = { x, y, k: s.k }; }
    p.c = to.c; p.r = to.r; p.wiggle = performance.now(); play(s, 'place'); rebuild(s); const [x, y] = middle(s, p); puff(s, x, y + tall(p) * s.k / 2);
    if (s.full && s.m.level === 1) { s.told.delete('press'); tell(s, 'press', 300); }
  }
  // back where it was picked up, or in the tray if that's taken
  function settle(s, d) { const p = d.p, q = d.from; p.held = false; if (q.c !== null && room(s, p, q.c, q.r)) { p.c = q.c; p.r = q.r; } else p.c = p.r = null; rebuild(s); }
  function dropAll(s) { for (const d of s.drags.values()) settle(s, d); s.drags.clear(); }

  /* ---------- GO, and what comes after ---------- */
  function pressGo(s) {
    const now = performance.now(); if (st !== s || now - s.pressed < 500) return; s.last = Date.now();
    if (s.mode === 'run') { s.pressed = now; play(s, 'push'); goBack(s); return; }
    if (s.mode !== 'edit') return;
    s.pressed = now; dropAll(s); rebuild(s); s.demo = null; s.glow = null; s.told.clear(); s.mode = 'run'; s.owed = 0; s.go.classList.remove('ready'); s.go.classList.add('halting'); play(s, 'push');
  }
  function goBack(s) {   // everything that moved goes back to where it started
    s.was = s.sim; s.mode = 'back'; s.since = performance.now(); rebuild(s); s.go.classList.remove('halting'); play(s, 'drop');
  }
  function missed(s) {
    s.mode = 'oops'; s.since = performance.now(); { const q = s.m.level < 3 && s.m.gaps.find(q => !filled(s, q)); s.glow = q ? { x: (q.c + size(q).w / 2) * U, y: flat(q) ? (q.r + 1) * U : (q.r + size(q).h / 2) * U } : s.sim.last && { ...s.sim.last }; } s.runs++; if (s.full) s.fails++; s.sinceHelp++;   // with places still empty they're only having a look
    play(s, 'in'); s.told.delete('oops'); tell(s, 'oops', 0); if (s.glow) puff(s, s.x + s.glow.x * s.k, s.y + s.glow.y * s.k);
  }
  async function won(s) {
    s.mode = 'done'; s.runs++; s.go.classList.remove('halting'); s.go.style.visibility = 'hidden'; const p = s.sim.parts.find(p => p.goal), q = s.m.goal === 'pops' ? s.sim.last : { x: p.x + p.w * 40, y: p.y + p.h * 40 }, name = s.m.goal;
    const x = s.x + q.x * s.k, y = s.y + q.y * s.k; play(s, GOAL_SOUND[name] || 'ding'); stars(s, x, y); confetti(s);
    await sleep(700); if (st !== s) return; play(s, 'hooray'); const said = s.o.say(LINES.done); await sleep(1500); if (st !== s) return; stars(s, x, y); confetti(s); if (name === 'sparks') play(s, 'boom');
    await Promise.all([Promise.race([said, sleep(3500)]), sleep(2300)]); if (st !== s) return;
    const o = s.o, r = { tries: s.runs, fails: s.fails, wrong: Math.max(0, s.fails - 1), machine: s.m.id }; stop(); o.onDone(r);
  }

  /* ---------- help: one part, and where it goes ---------- */
  function helpWith(s) {
    const used = new Set(), missing = s.m.gaps.filter(q => { const p = s.pieces.find(p => !used.has(p) && same(p, q) && p.c === q.c && p.r === q.r + size(q).h - p.h); if (p) used.add(p); return !p; }); if (!missing.length) return null;
    for (const q of missing) { const fit = s.pieces.filter(p => !used.has(p) && p.type === q.type && p.k === q.k).sort((a, b) => same(b, q) - same(a, q) || inTray(b) - inTray(a))[0]; if (fit) return { p: fit, q }; }
    return null;
  }
  function offerHelp(s) {
    s.sinceHelp = 0; s.last = Date.now(); const h = helpWith(s); if (!h) { s.go.classList.add('ready'); tell(s, 'press'); s.told.delete('press'); return; }
    s.demo = { ...h, t: performance.now() }; if (s.m.level === 1) { s.told.delete('drag'); tell(s, 'drag'); }
  }

  /* ---------- every frame ---------- */
  function puff(s, x, y) { for (let i = 0; i < 7; i++) s.bits.push({ x, y, vx: (i - 3) * 34, vy: -30 - (i * 37) % 40, r: 7, t: 0.5, max: 0.5, col: 'rgba(255,255,255,.85)' }); }
  const goldStar = () => sprite('star', 19, () => starAt(0, 0, 16, '#ffd34d', INK, 3));
  function stars(s, x, y) { for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3; s.bits.push({ x, y, vx: cos(a) * 190, vy: sin(a) * 190, r: 0, t: 1, max: 1, spin: i, star: true }); } }
  function confetti(s) { const C = ['#ff5f8f', '#ffd34d', '#4fc3f7', '#8bd450', '#c58bff', '#ff9a3d']; for (let i = 0; i < (plain ? 12 : 30); i++) s.bits.push({ x: s.x + Math.random() * s.m.C * U * s.k, y: s.y - 10 - Math.random() * 120, vx: (Math.random() - 0.5) * 80, vy: 130 + Math.random() * 130, r: 5 + Math.random() * 5, t: 3.6, max: 3.6, col: C[i % 6], spin: Math.random() * 6 }); }
  function tick(s) {
    if (st !== s) return; s.raf = requestAnimationFrame(() => tick(s));
    const now = performance.now(), dt = Math.min(0.05, (now - s.t) / 1000), since = now - s.frame; s.frame = now;
    if (now - s.looked > 250) { s.looked = now; s.seen = !!s.wrap.offsetParent; }   // asking where things are on the page is slow, so only now and then
    if (!s.seen) { s.t = now; s.last = Date.now(); return; }
    if (!s.W) layout(s);   // it was started out of sight
    if (since < 400 && s.ready) s.late += (Math.min(since, 120) - s.late) * 0.04;
    if (s.mode === 'edit' && !s.drags.size) { if (s.ready) keepUp(s); else getReady(s); }
    if (s.mode === 'edit' && !s.drags.size && !s.demo && now - s.t < 30) return;   // nothing much to see: about half as often
    s.t = now; s.clock += dt;
    if (s.mode === 'run' || s.mode === 'done') {
      s.owed += dt * 120 * SPEED; while (s.owed >= 1) { s.owed--; step(s.sim); if (s.sim.won && s.mode === 'run') break; if (s.sim.over && s.mode === 'run') break; }
      for (const name of s.sim.news) { if (name !== 'goal') { play(s, name === 'roll' ? 'knock' : name); if (s.mode === 'run') tell(s, name); } } s.sim.news.length = 0;
      if (s.mode === 'run') { if (s.sim.won) won(s); else if (s.sim.over) missed(s); }
    } else if (s.mode === 'oops' && now - s.since > 1150) goBack(s);
    else if (s.mode === 'back' && now - s.since > 620) { s.mode = 'edit'; s.was = null; s.glowAt = now; s.last = Date.now(); rebuild(s); if (s.o.hint !== false && s.sinceHelp >= 3) s.last = Date.now() - HELP + 2200; }
    if (s.mode === 'edit' && s.o.hint !== false && !s.drags.size) { const wait = s.m.level === 1 && !s.shown ? 4200 : HELP; if (Date.now() - s.last > wait) { s.shown = true; offerHelp(s); } }
    if (s.demo && now - s.demo.t > 5200) s.demo = null;
    for (const b of s.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; } s.bits = s.bits.filter(b => b.t > 0);
    for (const p of s.pieces) if (inTray(p) && !p.held) for (const key of ['x', 'y', 'k']) p.now[key] += (p.home[key] - p.now[key]) * Math.min(1, dt * 13);
    draw(s, now);
  }
  /* Made ready while nothing is happening, a little each frame: the sounds, then every picture the machine will need, by running it through to the end
     on a canvas of one dot. Nothing is then worked out in the middle of a run */
  let soundsReady = false;
  function* preparing(s) {
    if (s.o.sounds && !soundsReady && window.readyNow) { for (const name in SOUNDS) { readyNow('contraption ' + name, SOUNDS[name][0], SOUNDS[name][1]); yield; } soundsReady = true; }
    const dry = build(s.m, s.m.gaps), scrap = document.createElement('canvas').getContext('2d'); scrap.canvas.width = scrap.canvas.height = 1; let known = pictures.size; g = scrap; goldStar();
    while (!dry.won && !dry.over) {
      for (let i = 0; i < 5 && !dry.won; i++) step(dry); dry.news.length = 0;
      for (const p of [...dry.parts, ...dry.actors]) {
        if (p.goal || p.dead) continue; g = scrap; if (p.def) { show(DRAW, STILL, p, dry, 0); if (FRONT[p.type]) show(FRONT, STILL_FRONT, p, dry, 0); } else MOVERS[p.kind](p, 0);
        if (pictures.size !== known) { known = pictures.size; yield; }
      }
      yield;
    }
  }
  function getReady(s) {
    if (s.ready) return; const until = performance.now() + 2.5; if (!s.jobs) s.jobs = preparing(s);
    do s.ready = s.jobs.next().done; while (!s.ready && performance.now() < until);
  }
  const placed = (p, draw) => { g.save(); g.translate(p.x + (p.f ? p.w * U : 0), p.y); if (p.f) g.scale(-1, 1); draw(); g.restore(); };
  function paintParts(sim, clock, parts = sim.parts) {
    for (const p of parts) placed(p, () => p.goal && st && sim === st.sim ? paintGoal(st, p, 'draw', clock) : show(DRAW, STILL, p, sim, clock));
    for (const a of sim.actors) if (!a.dead && !a.hide && !(a.kind === 'toast' && a.cap && a.p.lit)) MOVERS[a.kind](a, clock);
    for (const p of sim.parts) if (FRONT[p.type]) placed(p, () => p.goal ? p.goal.front && (st && sim === st.sim ? paintGoal(st, p, 'front', clock) : p.goal.front(-1, clock, p, sim)) : show(FRONT, STILL_FRONT, p, sim, clock));
  }
  // the goal sways and breathes while it waits: a new picture of it 8 times a second, and none while a part is being carried
  function paintGoal(s, p, which, clock) {
    if (s.sim.won) { p.goal[which](s.sim.won ? (s.sim.t - s.sim.won) * DT : -1, clock, p, s.sim); return; }
    const at = which + 'At', again = clock - (s[at] ?? -1) > 0.12 && !s.drags.size; if (again) s[at] = clock;
    picture('goal ' + which, -70, -70, p.w * U + 140, p.h * U + 140, () => p.goal[which](-1, clock, p, s.sim), again);
  }
  // one part on its own, as a picture: from its corner, and with its middle at x, y
  const onePart = (p, sim) => picture('piece ' + [p.type, p.k, sim.parts[0].f], -ROOM, -ROOM, sim.W + ROOM * 2, sim.H + ROOM * 2, () => paintParts(sim, 0.5));
  function paintPiece(s, p, x, y, k) { const age = (performance.now() - (p.wiggle || -9e3)) / 1000; at(x, y, age < 0.45 ? sin(age * 28) * 0.12 * (1 - age / 0.45) : 0, () => { g.translate(-p.w * U / 2, -midway(p)); onePart(p, p.sim); }, k); }
  function turnSign(x, y, k) { at(x, y, 0, () => sprite('turn', 18, () => { dot(0, 0, 15, '#fff', INK, 2.5); line([[-8, 0], [8, 0]], INK, 3.5); for (const d of [-1, 1]) line([[d * 4, -5], [d * 9, 0], [d * 4, 5]], INK, 3.5); }), k); }
  const ENDS = { button: [40, 70], bucket: [40, 60], winder: [40, 40], fan: [40, 68], motor: [40, 40], hatch: [40, 84], belt: [80, 92], toaster: [23, 64], claw: [40, 14] };
  // sparks: only what's running along them
  function wires(sim, sparks) {
    for (const a of sim.parts) if (a.k && !a.goal && ['button', 'bucket', 'winder'].includes(a.type)) for (const b of sim.parts) if (b.k === a.k && (b.goal ? b.goal.sig : b.def.on)) {
      const e = b.goal ? [b.w * 40, b.h * 40] : ENDS[b.type], x1 = px(a, ENDS[a.type][0]), y1 = a.y + ENDS[a.type][1], x2 = px(b, e[0]), y2 = b.y + e[1], mx = (x1 + x2) / 2, my = Math.min(Math.max(y1, y2) + 46, sim.H - 10);
      if (!sparks) { for (const [c, w] of [[INK, 8], [WIRE[a.k], 4]]) { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x2, y2); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } continue; }
      const sent = sim.sent.find(q => q.p === a), t = sent ? (sim.t - sent.t) / LATE : 2; if (t >= 0 && t <= 1.15) { const q = Math.min(1, t), i = 1 - q; starAt(i * i * x1 + 2 * i * q * mx + q * q * x2, i * i * y1 + 2 * i * q * my + q * q * y2, 17, '#fff38a', WIRE[a.k], 4, t * 5); }
    }
  }
  // the wall with everything on it that's keeping still
  function calmed(s) {
    const { sim } = s, looks = sim.parts.map(p => STILL[p.type] ? STILL[p.type](p, sim) : 0), key = looks.join() + (s.changed ? s.changes = (s.changes || 0) + 1 : s.changes); s.changed = false;
    if (key !== s.stillKey) {
      s.stillKey = key; s.moving = sim.parts.filter((p, i) => looks[i] === null); g = s.calm.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(s.back, 0, 0); g.setTransform(s.sharp * s.k, 0, 0, s.sharp * s.k, s.sharp * s.x, s.sharp * s.y); g.lineJoin = g.lineCap = 'round';
      wires(sim); sim.parts.forEach((p, i) => { if (looks[i] !== null) placed(p, () => show(DRAW, STILL, p, sim, 0)); });
    }
    return s.calm;
  }
  const dashes = (x, y, w, h, r, edge, lw, fill) => { g.save(); g.setLineDash([13, 11]); box(x, y, w, h, r, fill, edge, lw); g.restore(); };
  function ringAt(x, y, r, t) { g.save(); g.globalAlpha *= 0.5 + sin(t * 6) * 0.35; at(x, y, 0, () => sprite('ring', 54, () => dot(0, 0, 50, 'rgba(255,214,60,.35)', '#ffb300', 6)), (r + sin(t * 6) * 5) / 50); g.restore(); }
  function hand(x, y, k, press) { at(x, y, -0.25, () => picture('hand', -32, -16, 72, 88, () => { curve([-8, 0, -9, -12, 9, -12, 8, 0, 8, 10, 8, 14, 8, 20, 22, 20, 34, 24, 33, 38, 33, 52, 26, 62, 12, 64, -4, 66, -14, 56, -22, 42, -28, 32, -18, 26, -8, 34, -8, 34, -8, 10, -8, 0], '#fff', INK, 4); }), k * (press ? 0.92 : 1)); }
  function draw(s, now) {
    const calm = calmed(s); g = s.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(calm, 0, 0); g.setTransform(s.sharp, 0, 0, s.sharp, 0, 0); g.lineJoin = g.lineCap = 'round'; const c = s.clock, { sim, k } = s, edit = s.mode === 'edit';
    // the machine
    g.save(); g.translate(s.x, s.y); g.scale(k, k);
    if (s.m.level < 3) for (const q of s.ghosts) if (!filled(s, q.q)) {
      const z = size(q.q), x = q.q.c * U, y = q.q.r * U, beat = sin(c * 3) * 0.5 + 0.5, aimed = [...s.drags.values()].some(d => d.to && d.to.c === q.q.c && d.to.r < q.q.r + z.h && d.to.r >= q.q.r);
      const slim = flat(q.q), my = slim ? y + U + 8 : y + z.h * 40;
      const w = z.w * U, t = slim ? 44 : z.h * U + (s.m.level === 1 ? 14 : 0); g.save(); g.translate(x, slim ? y + U - 14 : y); g.globalAlpha = aimed ? 1 : 0.7 + beat * 0.3;
      picture('place' + [w, t, aimed], -4, -4, w + 8, t + 8, () => dashes(2, 2, w - 4, t - 4, 14, aimed ? '#2fa04a' : '#8a6a45', aimed ? 7 : 4, aimed ? 'rgba(90,200,110,.35)' : 'rgba(255,255,255,.6)')); g.restore();
      g.save(); if (s.m.level === 1) { g.globalAlpha = 0.3 + beat * 0.12; g.translate(x, y); onePart(q.q, q.sim); } else { g.globalAlpha = 0.5; g.translate(x + z.w * 40, my); sprite('plus', 18, () => { line([[-13, 0], [13, 0]], '#8a6a45', 7); line([[0, -13], [0, 13]], '#8a6a45', 7); }); } g.restore();
    }
    for (const d of s.drags.values()) if (s.m.level === 3 && d.to) box(d.to.c * U + 2, d.to.r * U + midway(d.p) - tall(d.p) / 2, d.p.w * U - 4, tall(d.p), 12, 'rgba(90,200,110,.4)', '#2fa04a', 5);
    const goal = sim.parts.find(p => p.goal); if (edit && c < 5.5 && goal.w) ringAt(goal.x + goal.w * 40, goal.y + goal.h * 40, Math.max(goal.w, goal.h) * 40 + 12, c);
    if (edit && c < 5.5 && !goal.w) for (const a of sim.actors) if (a.kind === 'balloon') ringAt(a.x, a.y, 42, c);
    if (edit && s.glow && now - s.glowAt < 2600) ringAt(s.glow.x, s.glow.y, 46, (now - s.glowAt) / 1000);
    wires(sim, true);
    if (s.mode === 'back' && s.was) { const t = ease((now - s.since) / 600), home = sim.actors.map(a => [a.x, a.y]); sim.actors.forEach((a, i) => { const w = s.was.actors.find(b => b.p.from === a.p.from && b.kind === a.kind); if (w && !w.dead) { a.x = w.x + (home[i][0] - w.x) * t; a.y = w.y + (home[i][1] - w.y) * t - sin(t * Math.PI) * 40; } }); paintParts(sim, c, s.moving); sim.actors.forEach((a, i) => { [a.x, a.y] = home[i]; }); }
    else paintParts(sim, c, s.moving);
    if (edit && s.m.level === 3) for (const p of s.pieces) if (!inTray(p) && !p.held && TYPES[p.type].turns) turnSign((p.c + p.w) * U - 8, p.r * U + midway(p) - tall(p) / 2 + 8, 0.85);
    if (s.mode === 'oops' && s.glow) { const t = (now - s.since) / 1000; for (let i = 0; i < 4; i++) { const a = t * 5 + i * TAU / 4; starAt(s.glow.x + cos(a) * 44, s.glow.y - 26 + sin(a) * 15, 11, '#ffd34d', INK, 2.5, a); } }
    g.restore();
    // the goal, at the top: how it looks when it's done
    const b = s.badge, bump = 1 + Math.max(0, 0.16 - (now - (s.ring || -9e3)) / 2500); at(b.x, b.y, 0, () => sprite('badge', 62, () => {
      dot(0, 3, 50, '#5a3820', null); dot(0, 0, 50, '#fffaf0', '#f2b632', 7); g.save(); g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.clip(); s.goalPicture(50, 0.8); g.restore(); dot(0, 0, 50, null, INK, 2.5); starAt(39, 33, 17, '#ffd34d', INK, 3);
    }), bump * b.r / 50);
    // the tray and whatever's being carried
    const dull = edit ? 1 : 0.55; g.save(); g.globalAlpha = dull; for (const p of s.pieces) if (inTray(p) && !p.held && !(s.demo && s.demo.p === p && (now - s.demo.t) % 2600 > 500)) { paintPiece(s, p, p.now.x, p.now.y, p.now.k); if (s.m.level === 3 && TYPES[p.type].turns) turnSign(Math.min(p.home.x + p.w * U * p.home.k / 2 + 6, p.home.x + p.home.w / 2 - 11), Math.max(p.home.y - tall(p) * p.home.k / 2 - 4, p.home.y - p.home.h / 2 + 12), 0.72); } g.restore();
    if (s.demo) showHow(s, now);
    for (const p of s.pieces) if (p.held) { g.save(); g.globalAlpha = 0.25; egg(p.now.x, p.now.y + tall(p) * k * 0.62, p.w * U * k * 0.45, 9, '#000', null); g.restore(); paintPiece(s, p, p.now.x, p.now.y, p.now.k); }
    for (const q of s.bits) {
      g.globalAlpha = Math.min(1, q.t / q.max * 2); if (q.spin === undefined) { dot(q.x, q.y, q.r * (1.6 - q.t / q.max), q.col, null); continue; }
      at(q.x, q.y, q.spin + q.t * 4, () => { if (q.star) goldStar(); else { g.fillStyle = q.col; g.fillRect(-q.r, -q.r * 0.6, q.r * 2, q.r * 1.2); } });
    } g.globalAlpha = 1;
  }
  // help: its place glows, and a hand carries a faint copy there, twice
  function showHow(s, now) {
    const { p, q } = s.demo, t = ((now - s.demo.t) % 2600) / 1000, go = ease((t - 0.5) / 1.2), z = size(q), from = inTray(p) ? [p.home.x, p.home.y, p.home.k] : [...middle(s, p), s.k], to = [s.x + (q.c + z.w / 2) * U * s.k, s.y + (q.r * U + midway(q)) * s.k];
    const x = from[0] + (to[0] - from[0]) * go, y = from[1] + (to[1] - from[1]) * go, k = from[2] + (s.k - from[2]) * go; ringAt(to[0], to[1], Math.max(z.w * U, tall(q)) / 2 * s.k + 8, now / 1000); if (t < 0.5) ringAt(from[0], from[1], p.home.h * 0.42, now / 1000);
    if (!s.demo.sim) s.demo.sim = alone({ ...p, f: q.f }); g.save(); g.globalAlpha = t > 2.2 ? Math.max(0, (2.6 - t) / 0.4) : 0.85; paintPiece(s, { ...p, sim: s.demo.sim, wiggle: 0 }, x, y, k); hand(x + 8, y + 12, clampTo(s.k, 0.8, 1.2), t > 0.3 && t < 2); g.restore();
  }

  const SPEED = 0.85, HELP = 20000;
  function start(o) {
    stop();
    if (!document.getElementById('contraptionCss')) { const c = document.createElement('style'); c.id = 'contraptionCss'; c.textContent = CSS; document.head.appendChild(c); }
    const m = ALL.find(x => x.id === o.machine) || ALL[0], wrap = document.createElement('div'); wrap.className = 'contraptionGame'; o.root.appendChild(wrap);
    wrap.innerHTML = '<canvas></canvas><button class="contraptionGo" aria-label="Go"><svg class="contraptionStart" viewBox="0 0 48 48"><path d="M14 7L41 24L14 41Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg><svg class="contraptionHalt" viewBox="0 0 48 48"><rect x="9" y="9" width="30" height="30" rx="5" fill="#fff"/></svg></button>';
    const pieces = [...m.gaps, ...m.spare].map(q => ({ type: q.type, k: q.k, f: m.level < 3 && q.f, n: 0, w: size(q).w, h: size(q).h, c: null, r: null })); shuffled(pieces.map((_, i) => i)).forEach((slot, i) => { pieces[i].slot = slot; pieces[i].sim = alone(pieces[i]); });
    const s = st = { o, m, wrap, pieces, goal: GOALS[m.goal], canvas: wrap.querySelector('canvas'), back: document.createElement('canvas'), calm: document.createElement('canvas'), go: wrap.querySelector('button'), drags: new Map(), bits: [], mode: 'edit', clock: 0, t: performance.now(), last: Date.now(), pressed: 0, runs: 0, fails: 0, sinceHelp: 0, told: new Set(), spoke: 0, heard: {} };
    Object.assign(s, { quality: 1, late: 17, frame: performance.now(), looked: 0, seen: false }); plain = false; s.ctx = s.canvas.getContext('2d', { alpha: false }); s.ghosts = m.gaps.map(q => ({ q, sim: alone({ ...q, ...size(q) }) })); s.goalPicture = pictureOf(m);
    rebuild(s); layout(s);
    s.onSize = () => { clearTimeout(s.sizing); s.sizing = setTimeout(() => { if (st !== s) return; dropAll(s); layout(s); }, 120); }; addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => takeHold(s, e)); wrap.addEventListener('pointermove', e => carry(s, e)); for (const kind of ['pointerup', 'pointercancel']) wrap.addEventListener(kind, e => letGo(s, e));
    s.go.addEventListener('pointerup', e => { const b = s.go.getBoundingClientRect(); if (e.clientX > b.left - 20 && e.clientX < b.right + 20 && e.clientY > b.top - 20 && e.clientY < b.bottom + 20) pressGo(s); });
    s.raf = requestAnimationFrame(() => tick(s)); s.spoke = performance.now(); o.say(s.goal.line);
  }
  // the goal as it looks once it's done, to fit a circle of this size round 0, 0
  function pictureOf(m) {
    const goal = GOALS[m.goal]; if (m.goal === 'pops') return (r, now) => { const k = r / 62; at(-r * 0.25, 0, 0, () => MOVERS.balloon({ x: 0, y: 0, r: 27, p: { c: 1 } }, now), k); at(r * 0.38, -r * 0.1, 0, () => { rays(0, 0, 8, 24, 8, '#f2639a', now * 0.3, 6); }, k); };
    const p = { f: false, c: 0, r: 0, w: goal.w, h: goal.h, ang: 0, goal, k: '' }, [x, y, w] = goal.badge || [goal.w * 40, goal.h * 40, Math.max(goal.w, goal.h) * 80];
    return (r, now) => { const k = r * 1.72 / w; p.ang = now; at(0, 0, 0, () => { g.translate(-x, -y); goal.draw(goal.ready, now, p, {}); if (goal.front) goal.front(goal.ready, now, p, {}); }, k); };
  }
  const shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function stop() { const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); clearTimeout(s.sizing); clearTimeout(s.talk); removeEventListener('resize', s.onSize); s.drags.clear(); s.wrap.remove(); g = null; pictures.clear(); }

  const ALL = MACHINES.map(([id, level, fixed, gaps, spare = '', wire = '']) => { const all = readAll(fixed); return { id, level, wire, C: level === 3 ? 14 : 12, R: level === 3 ? 9 : 8, goal: all.find(p => p.type === 'goal').k, fixed: all, gaps: readAll(gaps), spare: readAll(spare.split(',').filter(x => x.trim()).map(x => x + ' 0 0').join(',')) }; });
  /* For the tests. _next: the next thing to do to build the stored answer, as places on the screen: { from, to } to drag, or { tap }; null when
     it's built. _run: a machine with only these of its parts in (their numbers in its answer), or these parts, as text: has it got there? */
  function next() {
    const s = st, b = s.wrap.getBoundingClientRect(), h = helpWith(s); if (!h) return null; const { p, q } = h, z = size(q), from = inTray(p) ? [p.home.x, p.home.y] : middle(s, p), on = ([x, y]) => [b.x + x, b.y + y];
    return same(p, q) ? { from: on(from), to: on([s.x + (q.c + p.w / 2) * U * s.k, s.y + ((q.r + z.h - p.h + LIFT) * U + midway(p)) * s.k]) } : { tap: on(from) };
  }
  function run(id, parts) { const m = ALL.find(x => x.id === id), q = runThrough(m, typeof parts === 'string' ? readAll(parts) : parts.map(i => m.gaps[i])); return { won: !!q.won, secs: q.t / 120, ends: q.actors.map(a => [a.x, a.y]) }; }
  window.Contraptions = { start, stop, LINES, list: level => ALL.filter(m => m.level === level).map(m => m.id), _st: () => st, _all: ALL, _next: next, _run: run };
})();
