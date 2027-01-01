/* Marble Tower (working title). A marble run built from the ground up out of chunky blocks that stack, each one cut open so
   the marble can always be seen inside it. Free play: no goal, no clock to see and no wrong answers.

   HOW IT CAN'T GO WRONG. The screen has COLS columns. COLS is more than fit, so the view also goes sideways. A piece is 1, 2 or 3 columns wide, and takes a marble in at the top of
   every column it covers, in the middle. It lets them out at the bottom of some of them. An exit always leads straight down
   its column to whatever is there: the piece below, or the ground. If there's a gap, a clear tube fills it by itself (and a
   post holds up a side with no exit). So every tower works, whatever is put where, and any piece can be taken out of the
   middle: a tube takes its place, and another piece can go in the gap.

   RUNS slant from one tower to another (see RUNS). A zigzag across the whole screen is a run, a piece, a run back, a piece...

   MARBLES run along lanes: curves fixed for each piece (KINDS), with speed from gravity along the slope and some lost in the
   bends. They never leave a lane, so they can't get lost. A marble can't pass the one in front (limit), which is how they
   queue and bump, from one piece back into the next. Where lanes join, one waits for the other (zone); where they fly through
   the air it's one at a time (solo). Pieces that hold marbles back (stop) let them go by themselves after a while, so nothing
   waits for ever. All of that is in makeWorld, which knows nothing about the screen, so tests can run thousands of towers.

   Sizes are in blocks: one column is 1 wide. Inside a piece x goes right and y goes down; in the tower y goes up from the ground.
   Below the ground each column has a finish (tray, bell, xylophone or spinning bowl), where marbles line up.

   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   The tower is kept on the tablet (SAVE_KEY) and carried on next time.
   MarbleTower.start({ root, level, playMs, sounds, say(text), sfx(kind), burst(el), onDone({ tries, pieces, marbles }) })
     level: 1 gentle pieces, 2 lively ones too, 3 triggers too. playMs 0: no end (and no "all done" button)
   .pause()  .resume()  .stop()  .reset() forgets the tower */
(() => {
  const LINES = {
    go: 'Go, marble!', higher: 'Higher!', shower: 'Marble shower!', end: 'Great building!', off: 'Off!',
    drop: 'Drop!', zig: 'Back and forth!', spiral: 'Round and round!', funnel: 'Whirl, whirl!', steps: 'Bump, bump!', pegs: 'Plink, plonk!',
    wave: 'Wheee!', lights: 'Lights on!', bell: 'Ding!', chime: 'Ting, ting!', flap: 'Push!',
    slide: 'Long slide!', loop: 'Loop!', jump: 'Jump!', tramp: 'Boing!', seesaw: 'Tip!', wheel: 'Up and over!', split: 'This way, that way!', join: 'Together!',
    hold: 'Wait... go!', bucket: 'Tip it out!', spring: 'Spring!', domino: 'Dominoes!', hammer: 'Knock!', arm: 'Grab it!', shooter: 'Magnet!',
    across: 'Across!', tube: 'Through the tube!', tray: 'Line up!', xylo: 'Music!', bowl: 'Spin!',
  };
  const SAVE_KEY = 'marbleTowerSave', COLS = 11, OLD_SHIFT = 3, MOST_PIECES = 600, MOST_MARBLES = 24, LINED_UP = 4;
  const R = 0.091, D = R * 2.08;                         // a marble, and how close two can be along a lane
  const GRAV = 5.2, ROLL = 0.68, STEP = 1 / 120, DS = 0.02;
  const PATIENCE = 8;                                    // seconds a piece holds a marble back before letting it go by itself (a shooter half as long again)
  const TAU = Math.PI * 2, rnd = n => Math.floor(Math.random() * n), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- curves ----------  a point is { x, y, z, e, mark }: z is towards us, e is how far down it is for gravity, when that isn't y */
  const pt = (x, y, mark) => ({ x, y, z: 0, e: y, mark });
  // straight lines with the corners rounded off. Each corner is [x, y, mark]
  function bend(corners, round = 0.1) {
    const out = [pt(...corners[0])];
    for (let i = 1; i < corners.length - 1; i++) {
      const [ax, ay] = corners[i - 1], [bx, by, mark] = corners[i], [cx, cy] = corners[i + 1], a = Math.hypot(ax - bx, ay - by), c = Math.hypot(cx - bx, cy - by), cut = Math.min(round, a * 0.49, c * 0.49);
      const px = bx + (ax - bx) * cut / a, py = by + (ay - by) * cut / a, qx = bx + (cx - bx) * cut / c, qy = by + (cy - by) * cut / c;
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; out.push(pt(u * u * px + 2 * u * t * bx + t * t * qx, u * u * py + 2 * u * t * by + t * t * qy, k === 4 ? mark : undefined)); }
    }
    out.push(pt(...corners[corners.length - 1])); return out;
  }
  // through the air, up to height top and down again
  function hop(x0, y0, x1, y1, top, mark) {
    const a = Math.sqrt(Math.max(0, y0 - top)), b = Math.sqrt(Math.max(0, y1 - top)), out = [];
    for (let k = 1; k <= 20; k++) { const t = k / 20; out.push(pt(mix(x0, x1, t), top + (t * (a + b) - a) ** 2, k === 20 ? mark : undefined)); }
    return out;
  }
  const arc = (cx, cy, r, from, to, mark) => Array.from({ length: 41 }, (_, k) => { const a = mix(from, to, k / 40); return pt(cx + r * Math.cos(a), cy + r * Math.sin(a), k === 20 ? mark : undefined); });
  // round and round, seen from the side and a little above: far(t) is how wide it is, down(t) how low, t from 0 to 1
  const whirl = (cx, turns, far, down, flat) => Array.from({ length: Math.round(turns * 40) + 1 }, (_, k, n = Math.round(turns * 40)) => {
    const t = k / n, a = t * turns * TAU, r = far(t), y = down(t); return { x: cx + r * Math.sin(a), y: y + r * Math.cos(a) * flat, z: r * Math.cos(a), e: y };
  });
  /* A lane made ready: the curve at even steps, its slope and how much it bends. Options:
       to     where it goes next: 'x0' out of the bottom of column 0, another lane's name, or a list with pick(p) to choose
       drag, turn (speed lost in bends), least and most (speed), air (falling or flying: all of gravity)
       gap    how close two can be on it, when it's more than usual (bounces)
       zone   how far before the end to wait for a lane that joins at the same place
       solo   the mark where a marble waits until the one in front has left the lane
       train  how long a row of balls can go in together after the mark 'wait'; the next ones wait until those have gone (bowls, where a long
              row would meet itself coming round)
       stop(p, m, lane, world)   the furthest it can go for now;   at(p, s, x, y)   where it really is, on a part that moves
       pull(p, s, lane)   a magnet pulling it along;   speed(p)   carried along at this speed;   hide   no channel is cut for it */
  function lane(points, o) {
    const along = [0]; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; along.push(along[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, (b.z - a.z) * 0.9)); }
    const len = along[along.length - 1], n = Math.max(2, Math.round(len / DS)), d = len / n, x = [], y = [], e = [], z = [], marks = {};
    points.forEach((p, i) => { if (p.mark) marks[p.mark] = along[i]; });
    for (let k = 0, i = 0; k <= n; k++) { const s = k * d; while (i < points.length - 2 && along[i + 1] < s) i++; const a = points[i], b = points[i + 1], t = clamp((s - along[i]) / (along[i + 1] - along[i] || 1), 0, 1); x.push(mix(a.x, b.x, t)); y.push(mix(a.y, b.y, t)); e.push(mix(a.e, b.e, t)); z.push(mix(a.z, b.z, t)); }
    const slope = [], curve = [];
    for (let k = 0; k <= n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n, k + 1); slope.push((e[b] - e[a]) / ((b - a) * d));
      let w = 0; if (k && k < n) { w = Math.abs(Math.atan2(y[k + 1] - y[k], x[k + 1] - x[k]) - Math.atan2(y[k] - y[k - 1], x[k] - x[k - 1])); if (w > Math.PI) w = TAU - w; } curve.push(w / d);
    }
    return { drag: 0.55, turn: 0.42, least: 0.28, most: 3.1, zone: D * 1.1, with: [], ...o, len, n, d, x, y, e, z, slope, curve, marks, order: Object.entries(marks).sort((a, b) => a[1] - b[1]) };
  }

  /* ---------- the pieces ----------  w, h: size; col: colour; lanes; into: the lane each column's marbles go in by; cut: rooms cut out of
     the block as well as the channels; tick, on(p, mark, m, world): moving parts; back, mid, parts, over: drawing, see below */
  const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const near = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
  const KINDS = {
    drop: { w: 1, h: 0.5, col: '#26b5a8', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.25, 'ring'], [0.5, 0.5]]), { to: 'x0', air: true }) }, on: (p, k, m, W) => W.ev('tick', m, 0.5) },
    zig: { w: 1, h: 1.5, col: '#ff7a59', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.15, 'hit'], [0.82, 0.25], [0.82, 0.42, 'hit1'], [0.18, 0.56], [0.18, 0.73, 'hit2'], [0.82, 0.87], [0.82, 1.04, 'hit3'], [0.5, 1.15], [0.5, 1.5]], 0.11), { to: 'x0' }) }, on: (p, k, m, W) => W.ev('tock', m, 0.7) },
    spiral: { w: 1, h: 1.5, col: '#8d6bea', lanes: { a: lane([pt(0.5, 0), ...whirl(0.5, 3, t => 0.31 * Math.min(1, t * 9, (1 - t) * 9), t => 0.14 + t * 1.14, 0.17), pt(0.5, 1.5)], { to: 'x0', hide: true, turn: 0, drag: 0.2, most: 4.4, least: 1.5 }) }, cut: [[0.1, 0.1, 0.8, 1.28, 0.16]] },
    funnel: { w: 1, h: 1, col: '#21a0e8', lanes: { a: lane([pt(0.5, 0), pt(0.5, 0.1, 'wait'), ...whirl(0.5, 3.5, t => 0.345 * Math.min(1, t * 12) * (0.28 + 0.72 * (1 - t) ** 0.75), t => 0.2 + 0.1 * Math.min(1, t * 12) + 0.36 * t ** 2.2, 0.27), pt(0.5, 1)], { to: 'x0', hide: true, turn: 0, drag: 0.3, least: 1.5, most: 2.6, train: 0.45 }) }, cut: [[0.06, 0.1, 0.88, 0.62, 0.14]] },
    steps: { w: 1, h: 1.5, col: '#f6b026', lanes: { a: lane([...bend([[0.5, 0], [0.5, 0.14], [0.17, 0.25], [0.17, 0.44]]), ...hop(0.17, 0.44, 0.33, 0.58, 0.41, 'step0'), ...hop(0.33, 0.58, 0.49, 0.72, 0.51, 'step1'), ...hop(0.49, 0.72, 0.65, 0.86, 0.65, 'step2'), ...hop(0.65, 0.86, 0.82, 1, 0.79, 'step3'), ...bend([[0.82, 1], [0.82, 1.06], [0.5, 1.18], [0.5, 1.5]])], { to: 'x0', turn: 0.16, most: 1.7, gap: 0.3 }) }, cut: [[0.06, 0.12, 0.88, 1.06, 0.14]], on: (p, k, m, W) => W.ev('wood', m, 0.9, +k[4]) },
    pegs: { w: 1, h: 1, col: '#ef5da8', lanes: {
        in: lane(bend([[0.5, 0], [0.5, 0.15]]), { to: ['a', 'b'], pick: p => p.st.way, hide: true }),
        a: lane([pt(0.5, 0.15), ...hop(0.5, 0.15, 0.31, 0.31, 0.14, 'peg0'), ...hop(0.31, 0.31, 0.5, 0.48, 0.26, 'peg1'), ...hop(0.5, 0.48, 0.69, 0.65, 0.43, 'peg2'), ...hop(0.69, 0.65, 0.5, 0.84, 0.6), pt(0.5, 1)], { to: 'x0', hide: true, turn: 0.1, most: 1.5, gap: 0.4 }),
        b: lane([pt(0.5, 0.15), ...hop(0.5, 0.15, 0.69, 0.31, 0.14, 'peg3'), ...hop(0.69, 0.31, 0.5, 0.48, 0.26, 'peg1'), ...hop(0.5, 0.48, 0.31, 0.65, 0.43, 'peg4'), ...hop(0.31, 0.65, 0.5, 0.84, 0.6), pt(0.5, 1)], { to: 'x0', hide: true, turn: 0.1, most: 1.5, gap: 0.4 }) },
      cut: [[0.08, 0.1, 0.84, 0.76, 0.14]], init: () => ({ way: 'a', lit: [0, 0, 0, 0, 0] }), tick: (p, dt) => { if (!p.lanes.a.ms.length && !p.lanes.b.ms.length) p.st.fresh = true; p.st.lit = p.st.lit.map(v => Math.max(0, v - dt * 2)); },
      on: (p, k, m, W) => { p.st.lit[+k[3]] = 1; if (p.st.fresh) { p.st.fresh = false; p.st.next = p.st.way === 'a' ? 'b' : 'a'; } W.ev('bar', m, 0.45, [2, 4, 5, 3, 6][+k[3]]); },
      enter: p => { if (!p.lanes.a.ms.length && !p.lanes.b.ms.length && p.st.next) p.st.way = p.st.next; } },
    wave: { w: 1, h: 1, col: '#41b55a', lanes: { a: lane(Array.from({ length: 61 }, (_, k) => pt(0.5 + 0.31 * Math.sin(k / 60 * TAU) * Math.sin(k / 60 * Math.PI) ** 0.4, k / 60, k === 30 ? 'swish' : undefined)), { to: 'x0', turn: 0.05, drag: 0.5, most: 2.1 }) }, on: (p, k, m, W) => W.ev('swish', m, 0.5) },
    lights: { w: 1, h: 1, col: '#3b5bdb', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.13], [0.3, 0.2, 'lamp0'], [0.17, 0.26], [0.17, 0.42], [0.36, 0.48, 'lamp1'], [0.6, 0.545, 'lamp2'], [0.83, 0.61], [0.83, 0.76, 'lamp3'], [0.5, 0.86], [0.5, 1]], 0.1), { to: 'x0' }) }, init: () => ({ lit: [0, 0, 0, 0] }), tick: (p, dt) => { for (let i = 0; i < 4; i++) p.st.lit[i] = Math.max(0, p.st.lit[i] - dt * 0.4); }, on: (p, k, m, W) => { p.st.lit[+k[4]] = 1; W.ev('glow', m, 0.5, +k[4]); } },
    bell: { w: 1, h: 1, col: '#e8503a', lanes: { a: lane([...bend([[0.5, 0], [0.5, 0.17, 'dong']]), ...hop(0.5, 0.17, 0.83, 0.36, 0.11), ...bend([[0.83, 0.36], [0.83, 0.74, 'hit'], [0.5, 0.86], [0.5, 1]])], { to: 'x0', turn: 0.2, most: 1.9, gap: 0.36 }) }, cut: [[0.08, 0.06, 0.84, 0.72, 0.16]], init: () => ({ ring: 0, t: 0 }), tick: (p, dt) => { p.st.t += dt; p.st.ring = Math.max(0, p.st.ring - dt * 0.8); }, on: (p, k, m, W) => { if (k === 'dong') { p.st.ring = 1; p.st.t = 0; W.ev('bell', m, 1); } else W.ev('tock', m, 0.5); } },
    chime: { w: 1, h: 1.5, col: '#14a3a3', lanes: { a: lane([...bend([[0.5, 0], [0.5, 0.15]]), ...hop(0.5, 0.15, 0.33, 0.36, 0.14, 'ting0'), ...hop(0.33, 0.36, 0.67, 0.56, 0.28, 'ting1'), ...hop(0.67, 0.56, 0.33, 0.76, 0.48, 'ting2'), ...hop(0.33, 0.76, 0.67, 0.96, 0.68, 'ting3'), ...hop(0.67, 0.96, 0.5, 1.22, 0.9), pt(0.5, 1.5)], { to: 'x0', hide: true, turn: 0.08, most: 1.6, gap: 0.42 }) }, cut: [[0.08, 0.1, 0.84, 1.12, 0.14]], init: () => ({ lit: [0, 0, 0, 0], t: 0 }), tick: (p, dt) => { p.st.t += dt; for (let i = 0; i < 4; i++) p.st.lit[i] = Math.max(0, p.st.lit[i] - dt * 1.3); }, on: (p, k, m, W) => { p.st.lit[+k[4]] = 1; W.ev('chime', m, 0.8, 7 - 2 * +k[4]); } },
    flap: { w: 1, h: 1, col: '#9c6b3f', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.13], [0.83, 0.22], [0.83, 0.4], [0.5, 0.48, 'door0'], [0.17, 0.56], [0.17, 0.74], [0.38, 0.81, 'door1'], [0.5, 0.86], [0.5, 1]], 0.1), { to: 'x0' }) }, init: () => ({ a: [0, 0], v: [0, 0] }), tick: (p, dt) => { const s = p.st; for (let i = 0; i < 2; i++) { s.v[i] += (-60 * s.a[i] - 3 * s.v[i]) * dt; s.a[i] += s.v[i] * dt; } }, on: (p, k, m, W) => { p.st.v[+k[4]] = 8; W.ev('flap', m, 0.7, +k[4]); } },

    slide: { w: 3, h: 1, col: '#ff5f7e', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.16, 'hit'], [1.0, 0.27], [1.5, 0.41]], 0.13), { to: 'b', most: 2.6 }), i1: lane(bend([[1.5, 0], [1.5, 0.41]]), { to: 'b', air: true }),
        b: lane(bend([[1.5, 0.41], [2.0, 0.55, 'swish'], [2.5, 0.68]], 0.3), { to: 'c', most: 2.6 }), i2: lane(bend([[2.5, 0], [2.5, 0.68]]), { to: 'c', air: true }), c: lane(bend([[2.5, 0.68], [2.5, 1]]), { to: 'x2' }) },
      into: ['a', 'i1', 'i2'], on: (p, k, m, W) => W.ev(k === 'hit' ? 'tock' : 'swish', m, 0.7) },
    loop: { w: 2, h: 1.5, col: '#7a4fe0', lanes: {
        a: lane([...bend([[0.5, 0], [0.5, 0.12, 'wait'], [0.2, 0.3], [0.2, 0.9], [0.45, 1.19], [0.98, 1.19]], 0.3), ...arc(0.98, 0.82, 0.37, Math.PI / 2, Math.PI / 2 - TAU, 'top'), ...bend([[0.98, 1.19], [1.34, 1.19], [1.5, 1.28]], 0.1)], { to: 'z', drag: 0.06, turn: 0.012, least: 0.75, most: 3.2, solo: 'wait', air: true }),
        i1: lane(bend([[1.5, 0], [1.5, 0.1], [1.8, 0.22], [1.8, 1.08], [1.5, 1.28]]), { to: 'z' }), z: lane(bend([[1.5, 1.28], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], on: (p, k, m, W) => { if (k === 'top') W.ev('whoop', m, 0.9); } },
    jump: { w: 2, h: 1.5, col: '#ff8b1f', lanes: {
        a: lane([...bend([[0.5, 0], [0.5, 0.12, 'wait'], [0.19, 0.28], [0.19, 0.74], [0.42, 1.0], [0.68, 0.97], [0.84, 0.84, 'fly']], 0.26), ...hop(0.84, 0.84, 1.5, 0.92, 0.5, 'land')], { to: 'z', drag: 0.05, turn: 0.03, least: 0.8, most: 2.7, solo: 'wait', zone: 1.0, air: true, hide: true }),
        i1: lane(bend([[1.5, 0], [1.5, 0.92]]), { to: 'z', air: true, hide: true, zone: 0.62 }), z: lane(bend([[1.5, 0.92], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.07, 0.08, 1.86, 1.2, 0.18]], init: () => ({ splash: 0 }), tick: (p, dt) => { p.st.splash = Math.max(0, p.st.splash - dt * 1.4); }, on: (p, k, m, W) => { if (k === 'fly') { p.st.splash = 1; W.ev('whoop', m, 0.9); } if (k === 'land') W.ev('tock', m, 1); } },
    tramp: { w: 2, h: 1.5, col: '#12b886', lanes: {
        a: lane([...bend([[0.5, 0], [0.5, 0.14, 'wait'], [0.34, 1.0, 'boing0']], 0.05), ...hop(0.34, 1, 0.92, 1, 0.4, 'boing1'), ...hop(0.92, 1, 1.5, 0.92, 0.45, 'land')], { to: 'z', drag: 0, turn: 0, least: 0.7, most: 2.9, solo: 'wait', zone: 1.1, air: true, hide: true }),
        i1: lane(bend([[1.5, 0], [1.5, 0.92]]), { to: 'z', air: true, hide: true, zone: 0.62 }), z: lane(bend([[1.5, 0.92], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.07, 0.08, 1.86, 1.2, 0.18]], init: () => ({ dip: [0, 0] }), tick: (p, dt) => { for (let i = 0; i < 2; i++) p.st.dip[i] = Math.max(0, p.st.dip[i] - dt * 2.2); }, on: (p, k, m, W) => { if (k[0] === 'b') { p.st.dip[+k[5]] = 1; W.ev('boing', m, 1, +k[5]); } else if (k === 'land') W.ev('tock', m, 0.8); } },
    seesaw: { w: 2, h: 1, col: '#e0488b', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.99, 0.25]]), { to: 'm', zone: 0.3 }), b: lane(bend([[1.5, 0], [1.5, 0.1], [1.01, 0.25]]), { to: 'm', zone: 0.3 }),
        m: lane(bend([[1, 0.25], [1, 0.5]]), { to: ['l', 'r'], pick: p => { const side = -p.st.down; p.st.down = side; return side < 0 ? 'l' : 'r'; }, stop: (p, m, l) => p.lanes.l.ms.length || p.lanes.r.ms.length || Math.abs(p.st.a - p.st.down * 0.24) > 0.06 ? l.g.len - 0.03 : 99, hide: true }),
        ...Object.fromEntries([['l', -1], ['r', 1]].map(([name, k]) => [name, lane(bend([[1, 0.5], [1 + 0.5 * k, 0.68]]), { to: name + 'x', hide: true, least: 0.5, at: (p, s) => { const d = s * 0.95, a = p.st.a, up = R + 0.035; return [1 + k * d * Math.cos(a) + up * Math.sin(a), 0.68 + k * d * Math.sin(a) - up * Math.cos(a)]; } })])),
        lx: lane(bend([[0.5, 0.68], [0.5, 1]]), { to: 'x0' }), rx: lane(bend([[1.5, 0.68], [1.5, 1]]), { to: 'x1' }) },
      into: ['a', 'b'], cut: [[0.08, 0.3, 1.84, 0.56, 0.16]], init: () => ({ down: 1, a: 0.24 }), tick: (p, dt, W) => { const was = p.st.a, rider = p.lanes.l.ms[0] || p.lanes.r.ms[0]; if (!rider || rider.s > 0.05) p.st.a = near(p.st.a, p.st.down * 0.24, dt * 1.7); if (was !== p.st.a && p.st.a === p.st.down * 0.24) W.ev('thunk', { x: p.c + 1, y: p.y + 0.3 }, 0.7); } },
    wheel: { w: 2, h: 1.5, col: '#f0a500', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.17, 0.22], [0.17, 0.92], [0.42, 1.08], [0.677, 0.946]], 0.14), { to: 'w', most: 1.6, stop: (p, m, l) => p.st.open ? 99 : l.g.len - 0.001 }),
        w: lane(arc(1.02, 0.74, 0.4, 2.6, TAU + 0.35), { to: 'd', hide: true, speed: p => p.st.v * 0.4 }), d: lane(bend([[1.396, 0.877], [1.5, 1.02], [1.5, 1.24]]), { to: 'z', zone: 0.33 }),
        i1: lane(bend([[1.5, 0], [1.5, 0.1], [1.8, 0.22], [1.8, 1.08], [1.5, 1.24]]), { to: 'z' }), z: lane(bend([[1.5, 1.24], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.53, 0.1, 1.0, 1.2, 0.2]], init: () => ({ turn: 0, v: 0 }), tick: (p, dt) => { const s = p.st, busy = p.lanes.a.ms.length || p.lanes.w.ms.length, was = Math.floor(s.turn / (TAU / 6)); const full = p.lanes.d.ms.some(m => m.s < D * 1.3) && p.lanes.w.ms.some(m => m.s > p.lanes.w.g.len - 0.06); s.v = full ? 0 : near(s.v, busy ? 1.5 : 0, dt * (busy ? 4 : 1.2)); s.turn += s.v * dt; s.open = Math.floor(s.turn / (TAU / 6)) !== was; },
      enter: (p, m, l, W) => { if (l === p.lanes.w) W.ev('ratchet', m, 0.7); } },
    split: { w: 2, h: 1, col: '#1c9cd8', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.99, 0.25]]), { to: 'm', zone: 0.3 }), b: lane(bend([[1.5, 0], [1.5, 0.1], [1.01, 0.25]]), { to: 'm', zone: 0.3 }),
        m: lane(bend([[1, 0.25], [1, 0.47]]), { to: ['l', 'r'], pick: (p, m, W) => { const k = p.st.side; p.st.side = -k; W.ev('flap', m, 0.7, k > 0 ? 1 : 0); return k < 0 ? 'l' : 'r'; } }),
        l: lane(bend([[1, 0.47], [0.94, 0.56], [0.5, 0.72], [0.5, 1]]), { to: 'x0' }), r: lane(bend([[1, 0.47], [1.06, 0.56], [1.5, 0.72], [1.5, 1]]), { to: 'x1' }) },
      into: ['a', 'b'], init: () => ({ side: -1, a: -1 }), tick: (p, dt) => { if (![...p.lanes.l.ms, ...p.lanes.r.ms].some(m => m.s < 0.2)) p.st.a = near(p.st.a, p.st.side, dt * 8); } },
    join: { w: 2, h: 1, col: '#6cba3c', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.68]]), { to: 'z', zone: 0.3 }), b: lane(bend([[1.5, 0], [1.5, 0.18, 'hit'], [0.72, 0.5], [0.5, 0.68]], 0.14), { to: 'z', zone: 0.3 }), z: lane(bend([[0.5, 0.68], [0.5, 1]]), { to: 'x0' }) },
      into: ['a', 'b'], on: (p, k, m, W) => W.ev('tock', m, 0.7) },

    hold: { w: 1, h: 1, col: '#5b6ee1', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.13], [0.17, 0.22], [0.17, 0.43], [0.52, 0.55, 'nap'], [0.83, 0.62], [0.83, 0.78], [0.5, 0.87], [0.5, 1]], 0.1), { to: 'x0', stop: (p, m, l) => { const nap = l.g.marks.nap; return m === p.st.go || m.s > nap + 0.01 ? 99 : nap; } }) },
      init: () => ({ go: null, a: 0, wait: 0 }), tick: (p, dt, W) => {
        const s = p.st, nap = p.lanes.a.g.marks.nap; let first = null, second = null;
        for (const m of p.lanes.a.ms) if (m.s <= nap + 0.01) { if (!first || m.s > first.s) { second = first; first = m; } else if (!second || m.s > second.s) second = m; }
        if (s.go && (s.go.gone || s.go.l !== p.lanes.a || s.go.s > nap + 0.02)) s.go = null;
        const there = first && first.s > nap - 0.01; s.wait = there ? s.wait + dt : 0;
        if (there && !s.go) { const knock = second && second.s > nap - D - 0.012; if (knock || s.wait > W.patience) { s.go = first; first.v = knock ? 1.5 : 0.4; if (knock) second.v = 0; s.wait = 0; W.ev(knock ? 'knock' : 'pop', first, 1); } }
        s.up = s.up > 0 ? s.up - dt : 0; if (s.go) s.up = 0.35; s.a = near(s.a, s.up > 0 ? 1 : 0, dt * 9);
      } },
    bucket: { w: 1, h: 1.5, col: '#1aa6b7', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.18], [0.72, 0.4, 'rim'], [0.72, 0.75], [0.345, 0.75]], 0.1), { to: 'b', hide: true, stop: (p, m, l) => { const rim = l.g.marks.rim, s = p.st; if (m.s > rim) return s.a < -0.62 ? 99 : l.g.len - 0.002; return s.tip || s.a || l.ms.filter(o => o !== m && o.s > rim - 0.09).length >= 3 ? rim - 0.1 : 99; },
          at: (p, s, x, y) => { if (s < p.lanes.a.g.marks.rim || !p.st.a) return [x, y]; const c = Math.cos(p.st.a), n = Math.sin(p.st.a), dx = x - 0.3, dy = y - 0.88; return [0.3 + dx * c - dy * n, 0.88 + dx * n + dy * c]; } }),
        b: lane(bend([[0.25, 0.8], [0.18, 0.95], [0.18, 1.1, 'hit'], [0.5, 1.22], [0.5, 1.5]]), { to: 'x0', hide: true }) },
      cut: [[0.07, 0.1, 0.86, 1.14, 0.16]], init: () => ({ a: 0, tip: false, wait: 0 }), on: (p, k, m, W) => { if (k === 'rim' || k === 'hit') W.ev('tock', m, 0.7); }, tick: (p, dt, W) => {
        const s = p.st, l = p.lanes.a, inside = l.ms.filter(m => m.s > l.g.marks.rim), full = inside.length >= 3 && inside.every(m => m.held > 0.04);
        if (!s.tip) { s.wait = inside.length ? s.wait + dt : 0; if (full || s.wait > W.patience) { s.tip = true; W.ev('creak', { x: p.c + 0.5, y: p.y + 0.8 }, 0.8); } } else if (!inside.length) { s.tip = false; s.wait = 0; W.ev('thunk', { x: p.c + 0.5, y: p.y + 0.8 }, 0.6); }
        s.a = near(s.a, s.tip ? -0.95 : 0, dt * (s.tip ? 2 : 2.6)); s.n = inside.length;
      } },
    spring: { w: 2, h: 1.5, col: '#f0433a', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.84, 'hit'], [1.0, 1.1]], 0.12), { to: 'up', stop: (p, m, l) => p.lanes.up.ms.length || p.st.push > 0 ? l.g.len - 0.16 : 99 }),
        up: lane([...bend([[1, 1.1], [1, 0.5]]), ...arc(1.25, 0.46, 0.25, Math.PI, TAU, 'top'), ...bend([[1.5, 0.46], [1.5, 0.66]])], { to: 'z', air: true, drag: 0, turn: 0.02, least: 0.9, most: 3.9, zone: 99, stop: p => p.st.fire ? 99 : 0 }),
        i1: lane(bend([[1.5, 0], [1.5, 0.66]]), { to: 'z', air: true, zone: 0.62 }), z: lane(bend([[1.5, 0.66], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], init: () => ({ load: 0, push: 0, fire: false }), on: (p, k, m, W) => { if (k === 'hit') W.ev('tock', m, 0.7); }, tick: (p, dt, W) => {
        const s = p.st, m = p.lanes.up.ms[0]; s.push = Math.max(0, s.push - dt * 2.5);
        if (!m) { s.fire = false; s.load = 0; } else if (!s.fire) { s.load = Math.min(1, s.load + dt * 2); if (s.load >= 1 && !p.lanes.i1.ms.some(o => o.s > p.lanes.i1.g.len - 0.62) && p.lanes.z.ms.every(o => o.s > D)) { s.fire = true; s.push = 1; s.load = 0; W.ev('sproing', m, 1); } }
        if (m && s.fire && m.s < 0.02) m.v = 3.5;
      } },
    domino: { w: 2, h: 1, col: '#4c6ef5', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.2, 0.2], [0.2, 0.4, 'tap'], [0.2, 0.68], [1.26, 0.8, 'gate'], [1.5, 0.84]], 0.1), { to: 'z', stop: (p, m, l, W) => { const k = l.g.marks, s = p.st; if (m.s < k.tap) return s.on ? k.tap - 0.01 : 99; return m.s <= k.gate && s.t < 1.15 ? k.gate - 0.1 : 99; } }),
        i1: lane(bend([[1.5, 0], [1.5, 0.1], [1.8, 0.2], [1.8, 0.66], [1.5, 0.84]]), { to: 'z' }), z: lane(bend([[1.5, 0.84], [1.5, 1.02]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.36, 0.2, 1.2, 0.34, 0.08]], init: () => ({ on: false, t: 0, back: 0 }), on: (p, k, m, W) => { if (k === 'tap') { p.st.on = true; p.st.t = 0; p.st.back = 0; } }, tick: (p, dt, W) => {
        const s = p.st, l = p.lanes.a; if (!s.on) return; const was = s.t; s.t += dt; for (let i = 0; i < 7; i++) if (was < i * 0.15 + 0.1 && s.t >= i * 0.15 + 0.1) W.ev('wood', { x: p.c + (p.f ? 1.5 - i * 0.14 : 0.5 + i * 0.14), y: p.y + 0.6 }, 0.8, i);
        if (s.t > 1.2 && !l.ms.some(m => m.s >= l.g.marks.tap)) { s.back += dt; if (s.back > 0.5) { s.on = false; s.t = 0; s.back = 0; W.ev('tick', { x: p.c + 1, y: p.y + 0.6 }, 0.6); } }
      } },
    /* The magnet shooter. A ball resting on the far side of a magnet is ready to fire. The next one rolls in, is pulled in faster and faster and
       smacks the other side, and the one that was resting shoots off up the ramp. Then the magnet turns half way round with the new ball on it, so
       it's loaded again. Only one ball at a time goes past "pull", and only when the way is clear, so a shot can't be blocked in the air */
    shooter: { w: 2, h: 1.5, col: '#2b3f66', room: '#e2f0ff', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.17, 0.22], [0.17, 0.9], [0.17, 1.14, 'pull'], [0.5, 1.15]], 0.12), { to: 'turn', most: 4, turn: 0.55, pull: (p, s, g) => s > g.marks.pull ? 24 : 0, stop: (p, m, l) => { const s = p.st, at = l.g.marks.pull; return m.s <= at + 1e-6 ? (s.ready && !l.ms.some(o => o.s > at + 1e-6) ? 99 : at) : s.open ? 99 : l.g.len - 0.002; } }),
        turn: lane(arc(0.7, 1.15, 0.2, Math.PI, TAU), { to: 'shot', hide: true, speed: p => p.st.v }),
        shot: lane([...bend([[0.9, 1.15], [1.1, 1.14], [1.26, 0.86], [1.3, 0.6, 'fly']], 0.22), ...hop(1.3, 0.6, 1.5, 0.62, 0.34, 'land')], { to: 'z', air: true, drag: 0.02, turn: 0.02, least: 0.9, most: 4, zone: 99, stop: (p, m) => p.st.fire || m.s > 0.02 ? 99 : 0 }),
        i1: lane(bend([[1.5, 0], [1.5, 0.62]]), { to: 'z', air: true, zone: 0.6 }), z: lane(bend([[1.5, 0.62], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.38, 0.86, 0.6, 0.48, 0.14], [1.16, 0.12, 0.7, 0.72, 0.2]], init: () => ({ v: 0, pulse: 0, rest: 0, ready: true, open: false, fire: false, flash: 0, wait: 0, trail: 0 }), on: (p, k, m, W) => { if (k === 'pull') W.ev('pull', m, 1); else if (k === 'land') W.ev('tock', m, 1); },
      tick: (p, dt, W) => {
        const s = p.st, { a, turn, shot, z, i1 } = p.lanes, loaded = shot.ms.find(m => m.s < 0.02), here = a.ms.find(m => m.s > a.g.len - 0.02), coming = a.ms.some(m => m.s > a.g.marks.pull + 1e-6);
        const clear = !shot.ms.some(m => m.s >= 0.02) && z.ms.every(m => m.s > D * 1.5); s.flash = Math.max(0, s.flash - dt * 2.6); s.trail = Math.max(0, s.trail - dt * 2);
        if (s.fire && !loaded) s.fire = false;
        s.ready = !turn.ms.length && !coming && !s.fire && clear;
        if (here && !s.hit) { s.hit = true; s.rest = 0.3; s.flash = 1; if (loaded) { s.fire = true; s.trail = 1; W.ev('smack', here, 1); } else W.ev('click', here, 1); }
        if (!here) s.hit = false; s.rest = Math.max(0, s.rest - dt); s.open = !!here && !s.rest && !loaded && !turn.ms.length;
        s.wait = loaded && !coming ? s.wait + dt : 0; if (s.wait > W.patience * 1.5 && clear) { s.wait = 0; s.fire = true; s.flash = s.trail = 1; W.ev('smack', loaded, 0.6); }   // nobody came: it goes by itself
        if (loaded && s.fire) loaded.v = 3.75;
        s.pulse = (s.pulse + dt * 6) % 1; s.v = near(s.v, turn.ms.length ? 1.5 : 0, dt * 7); if (turn.ms.length) { s.v = Math.max(s.v, 0.3); s.a = Math.min(Math.PI, turn.ms[0].s / 0.2); } else s.a = 0;
      } },
    // a ball rolls over the pedal, which lets the hammer go; it swings down, knocks the ball over the gap, and is wound back up
    hammer: { w: 2, h: 1.5, col: '#c2562d', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.1], [0.17, 0.22], [0.17, 1.12, 'hit'], [0.5, 1.15, 'pedal'], [0.97, 1.17]], 0.12), { to: 'shot', least: 0.4, stop: (p, m, l) => p.st.ready || m.s > l.g.marks.hit + 0.02 ? 99 : l.g.marks.hit }),
        shot: lane([...bend([[0.97, 1.17], [1.14, 1.15], [1.24, 0.98, 'fly']], 0.14), ...hop(1.24, 0.98, 1.5, 0.94, 0.72, 'land')], { to: 'z', air: true, drag: 0.02, turn: 0.02, least: 0.8, most: 3.4, zone: 99, hide: true, stop: (p, m) => p.st.fire || m.s > 0.02 ? 99 : 0 }),
        i1: lane(bend([[1.5, 0], [1.5, 0.94]]), { to: 'z', air: true, zone: 0.62 }), z: lane(bend([[1.5, 0.94], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.24, 0.16, 1.04, 1.12, 0.16], [1.1, 0.5, 0.56, 0.66, 0.16]], init: () => ({ a: 1, v: 0, go: false, fire: false, ready: true, flash: 0 }), on: (p, k, m, W) => { if (k === 'pedal') { p.st.press = 1; W.ev('click', m, 1); } else W.ev(k === 'fly' ? 'whoop' : 'tock', m, 0.8); },
      tick: (p, dt, W) => {   // a: 1 wound up, 0 at the ball
        const s = p.st, { a, shot, z } = p.lanes, m = shot.ms.find(o => o.s < 0.02); s.flash = Math.max(0, s.flash - dt * 3); s.press = Math.max(0, (s.press || 0) - dt * 2);
        s.ready = s.a === 1 && !s.go && !shot.ms.length && !a.ms.some(o => o.s > a.g.marks.hit + 0.02) && z.ms.every(o => o.s > D * 1.5);
        if (m && !s.go && !s.fire && s.a === 1) { s.go = true; s.v = 0; }
        if (s.go) { s.v += dt * 9 * (1.15 - s.a); s.a -= s.v * dt; if (s.a <= 0) { s.a = 0; s.go = false; s.fire = true; s.flash = 1; W.ev('whack', m || { x: p.c + 1, y: p.y + 0.35 }, 1); } } else if (!m || !s.fire) { s.fire = false; if (s.a < 1) { const was = s.a; s.a = Math.min(1, s.a + dt * 1.5); if (Math.floor(was * 5) !== Math.floor(s.a * 5)) W.ev('ratchet', { x: p.c + 0.9, y: p.y + 1 }, 0.35); } }
        if (m && s.fire) m.v = 2.9;
      } },
    // a magnet on the end of an arm takes the ball, swings it across and lets go
    arm: { w: 2, h: 1.5, col: '#a33ea1', lanes: {
        a: lane(bend([[0.5, 0], [0.5, 0.5]]), { to: 'c', hide: true, most: 1.6, stop: (p, m, l) => p.st.home ? 99 : l.g.len - 0.002 }),
        c: lane(arc(1, 0.42, 0.506, Math.PI - 0.16, 0.16), { to: 'z', hide: true, zone: 1.1, stop: (p, m) => m.s < 0.31 && p.lanes.z.ms.some(o => o.s < 0.6) ? 0.3 : 99, speed: p => { const m = p.lanes.c.ms[0]; return m ? 0.25 + 1.9 * Math.sin(Math.PI * clamp(m.s / p.K.lanes.c.len, 0, 1)) : 0; } }),
        i1: lane(bend([[1.5, 0], [1.5, 0.5]]), { to: 'z', hide: true, air: true, zone: 0.45 }), z: lane(bend([[1.5, 0.5], [1.5, 1.5]]), { to: 'x1' }) },
      into: ['a', 'i1'], cut: [[0.1, 0.08, 1.8, 1.14, 0.2]], init: () => ({ a: 0, home: true, flash: 0 }), enter: (p, m, l, W) => { if (l === p.lanes.c) { p.st.flash = 1; W.ev('click', m, 1); } else if (l === p.lanes.z && p.st.a > 0.9) { p.st.flash = 1; W.ev('drop', m, 0.8); } },
      tick: (p, dt) => { const s = p.st, m = p.lanes.c.ms[0]; s.flash = Math.max(0, s.flash - dt * 3); if (m) s.a = m.s / p.K.lanes.c.len; else s.a = Math.max(0, s.a - dt * (0.25 + 1.6 * Math.sin(Math.PI * clamp(s.a, 0.08, 0.92)))); s.home = !m && s.a === 0; } },
  };
  /* Runs: a long slanting way from the top of one tower to another one, 2, 3 or 5 columns along and lower down. Only the two ends take up
     room: a block at the high end (local column 0) and one at the low end (the last column). What's between them passes in front of everything.
     How far it drops isn't fixed: it's whatever joins the two places best (DROPS, in the tower's half blocks), so each run is a family of kinds,
     one for each drop, made when they're needed (kindOf). If the piece under the high end gets no marbles any other way, every other one goes
     straight down to it (split), so a tower never goes quiet because a run was put on top of it */
  const DROPS = { 2: [1, 1.5, 2], 3: [1, 1.5, 2, 2.5], 5: [1.5, 2, 2.5, 3, 3.5] }, USUAL = { 2: 1, 3: 1.5, 5: 2 };
  const RUNS = { rail2: ['rail', 2, '#ff8b1f'], rail3: ['rail', 3, '#e8503a'], rail5: ['rail', 5, '#2b8ae0'], wavy3: ['wavy', 3, '#12a594'], wavy5: ['wavy', 5, '#d6409f'], tube3: ['tube', 3, '#7c5cff'], tube5: ['tube', 5, '#1098ad'], hop3: ['hop', 3, '#f0a500'], hop5: ['hop', 5, '#37b24d'] };
  const runKinds = new Map();
  function runKind(id, drop) {
    const key = id + drop; if (runKinds.has(key)) return runKinds.get(key);
    const [style, n, col] = RUNS[id], x0 = 1, y0 = 0.4, x1 = n, y1 = drop + 0.13, at = x => mix(y0, y1, (x - x0) / (x1 - x0)), start = [[0.5, 0.2], [0.5, 0.31], [x0, y0]], end = [[x1, y1], [n + 0.5, drop + 0.27]]; let way;
    if (style === 'wavy') { const waves = n === 3 ? 2 : 4, mid = []; for (let k = 1; k < waves * 16; k++) { const u = k / (waves * 16); mid.push(pt(mix(x0, x1, u), at(mix(x0, x1, u)) - 0.085 * Math.sin(u * waves * TAU) * Math.min(1, u * 8, (1 - u) * 8))); } way = [...bend(start, 0.1), ...mid, ...bend(end)]; }
    else if (style === 'hop') { const mid = (x0 + x1) / 2, a = mid - 0.42, b = mid + 0.42, ya = at(a) - 0.05, yb = at(b) - 0.02; way = [...bend([...start, [x0 + 0.1, at(x0 + 0.1), 'ready'], [a - 0.2, at(a - 0.2) + 0.03], [a, ya, 'x']], 0.12), ...hop(a, ya, b, yb, ya - 0.1, 'land'), ...bend([[b, yb], [b + 0.15, at(b + 0.15)], ...end])]; way[way.findIndex(p => p.x >= a - 1e-9)].mark = 'fly'; }
    else way = bend([...start, ...end], 0.14);
    const K = { w: n + 1, h: drop + 0.5, col, run: style, far: n, drop, feet: [[0, drop, drop + 0.5], [n, 0, 0.5]], lanes: {
        in: lane(bend([[0.5, 0], [0.5, 0.2]]), { to: ['r', 'down'], pick: p => { if (!p.split) return 'r'; p.st.down = !p.st.down; return p.st.down ? 'down' : 'r'; } }),
        r: lane(way, { to: 'z', zone: 0.3, drag: style === 'tube' ? 0.3 : 0.4, turn: style === 'wavy' ? 0.1 : 0.3, least: 0.7, most: 2.9, air: style === 'hop', stop: style === 'hop' ? (p, m, l) => { const k = l.g.marks; if (m.s > k.ready + 1e-6) return 99; let past = 0; for (const o of l.ms) { if (o.s > k.ready + 1e-6 && o.s < k.land) return k.ready; if (o.s >= k.land) past++; } return past > (l.g.len - k.land) / D - 1.5 ? k.ready : 99; } : undefined }),
        down: lane(bend([[0.5, 0.2], [0.5, 0.5]]), { to: 'x0', air: true }), i1: lane(bend([[n + 0.5, drop], [n + 0.5, drop + 0.27]]), { to: 'z', zone: 0.24 }), z: lane(bend([[n + 0.5, drop + 0.27], [n + 0.5, drop + 0.5]]), { to: 'x' + n }) },
      into: Object.assign([], { 0: 'in', [n]: 'i1' }), on: (p, k, m, W) => { if (k === 'fly') W.ev('whoop', m, 0.8); else if (k === 'land') W.ev('tock', m, 0.9); }, enter: (p, m, l, W) => { if (l === p.lanes.r && style !== 'hop') W.ev('swish', m, 0.6); } };
    K.init = () => ({ down: true }); ready(K, id, false); K.line = style === 'hop' ? 'jump' : style === 'tube' ? 'tube' : 'across'; K.outs = [n]; runKinds.set(key, K); return K;
  }
  const kindOf = (id, drop) => RUNS[id] ? runKind(id, DROPS[RUNS[id][1]].includes(drop) ? drop : USUAL[RUNS[id][1]]) : KINDS[id];
  // the finishes in the ground: what each one does, and then a trough along the bottom where the marbles line up
  const trough = () => lane(bend([[0.13, 0.72], [0.13, 0.86], [0.89, 0.885]], 0.13), { least: 0.3, drag: 1.5, most: 0.9 });
  const FINISH = {
    tray: { w: 1, h: 1, col: '#b9793f', lanes: { a: lane(bend([[0.5, 0], [0.5, 0.36, 'hit'], [0.13, 0.5], [0.13, 0.72]], 0.11), { to: 't' }), t: trough() }, on: (p, k, m, W) => W.ev('tock', m, 0.8) },
    bigbell: { w: 1, h: 1, col: '#d9480f', line: 'bell', lanes: { a: lane([...bend([[0.5, 0], [0.5, 0.17, 'dong']]), ...hop(0.5, 0.17, 0.14, 0.42, 0.05), ...bend([[0.14, 0.42], [0.13, 0.72]])], { to: 't', turn: 0.2, hide: true, most: 2, gap: 0.36 }), t: trough() }, cut: [[0.05, 0.04, 0.9, 0.74, 0.16]], init: () => ({ ring: 0, t: 0 }), tick: (p, dt) => { p.st.t += dt; p.st.ring = Math.max(0, p.st.ring - dt * 0.6); }, on: (p, k, m, W) => { p.st.ring = 1; p.st.t = 0; W.ev('bigbell', m, 1); } },
    xylo: { w: 1, h: 1, col: '#7048b6', lanes: { a: lane([...bend([[0.5, 0], [0.5, 0.1], [0.86, 0.17], [0.86, 0.27]], 0.08), ...hop(0.86, 0.27, 0.73, 0.35, 0.26, 'bar0'), ...hop(0.73, 0.35, 0.59, 0.4, 0.29, 'bar1'), ...hop(0.59, 0.4, 0.45, 0.45, 0.34, 'bar2'), ...hop(0.45, 0.45, 0.31, 0.5, 0.39, 'bar3'), ...hop(0.31, 0.5, 0.13, 0.6, 0.44), pt(0.13, 0.72)], { to: 't', turn: 0.08, hide: true, most: 1, gap: 0.26 }), t: trough() }, cut: [[0.05, 0.05, 0.9, 0.73, 0.14]], init: () => ({ lit: [0, 0, 0, 0] }), tick: (p, dt) => { for (let i = 0; i < 4; i++) p.st.lit[i] = Math.max(0, p.st.lit[i] - dt * 2); }, on: (p, k, m, W) => { p.st.lit[+k[3]] = 1; W.ev('bar', m, 0.9, [0, 2, 3, 5][+k[3]]); } },
    bowl: { w: 1, h: 1, col: '#1098ad', lanes: { a: lane([pt(0.5, 0), pt(0.5, 0.05, 'wait'), ...whirl(0.5, 3, t => 0.34 * Math.min(1, t * 12) * (1 - t * 0.72), t => 0.2 + 0.1 * Math.min(1, t * 12) + 0.13 * t * t, 0.25), ...bend([[0.5, 0.52], [0.5, 0.6], [0.16, 0.64], [0.13, 0.72]])], { to: 't', hide: true, turn: 0.02, drag: 0.4, least: 1.4, most: 2.3, train: 0.45 }), t: trough() }, cut: [[0.05, 0.05, 0.9, 0.73, 0.16]], init: () => ({ spin: 0, v: 0 }), tick: (p, dt) => { p.st.v = near(p.st.v, p.lanes.a.ms.length ? 5 : 0, dt * 4); p.st.spin += p.st.v * dt; }, on: () => {} },
  };
  // what can be worked out about a kind: feet are the rooms it takes up, [column, from, to] with heights from its bottom
  function ready(K, id, ground) {
    K.id = id; K.ground = ground; K.line = K.line || id; K.into = K.into || [K.lanes.in ? 'in' : 'a']; K.outs = [...new Set(Object.values(K.lanes).map(l => l.to).filter(to => /^x\d$/.test(to)).map(to => +to[1]))]; K.odd = K.w > 1 && K.outs.length < 2;
    K.feet = K.feet || Array.from({ length: K.w }, (_, n) => [n, 0, K.h]); K.foot = []; for (const f of K.feet) K.foot[f[0]] = f;
    for (const name in K.lanes) { const to = K.lanes[name].to; for (const t of [].concat(to || [])) if (K.lanes[t]) (K.lanes[t].from = K.lanes[t].from || []).push(name); }
    for (const name in K.lanes) { const l = K.lanes[name], next = K.lanes[l.to]; l.with = next && next.from.length > 1 ? next.from.filter(n => n !== name) : []; }
  }
  for (const [list, ground] of [[KINDS, false], [FINISH, true]]) for (const id in list) ready(list[id], id, ground);
  for (const id in RUNS) KINDS[id] = kindOf(id);

  /* ---------- the tower and its marbles, with no screen ---------- */
  const TUBE = new Map(), tubeLane = h => { const key = Math.round(h * 100); if (!TUBE.has(key)) TUBE.set(key, lane([pt(0.5, 0), pt(0.5, h)], { to: 'x0', air: true, hide: true })); return TUBE.get(key); };
  function makeWorld(ev = () => {}) {
    const W = { pieces: [], ground: [], ms: [], tubes: [], posts: [], open: [], ev, nextId: 1, collected: 0, rescued: 0, time: 0, done: 0, patience: PATIENCE };
    const holder = (K, c, y, f) => { const p = { K, c, y, f: !!f, st: K.init ? K.init() : {}, lanes: {}, out: {}, awake: 3 }; for (const name in K.lanes) p.lanes[name] = { g: K.lanes[name], name, p, ms: [] }; return p; };
    W.make = (kind, c, y, f, id, drop) => Object.assign(holder(kindOf(kind, drop), c, y, f), { id: id || W.nextId++ });
    W.setGround = (c, kind) => { const old = W.ground[c]; W.ground[c] = Object.assign(holder(FINISH[kind || 'tray'], c, -1, false), { chosen: !!kind }); if (old) connect(); };
    const entry = (p, c) => p.lanes[p.K.into[local(p, c)]], local = (p, c) => p.f ? p.K.w - 1 - c + p.c : c - p.c, top = p => p.y + p.K.h, main = p => p.c + (p.f ? p.K.w - 1 : 0);
    // the room a piece takes up in a column: covers says whether it does, and from where (low) to where (high)
    const foot = (p, c) => c >= p.c && c < p.c + p.K.w ? p.K.foot[local(p, c)] : undefined, covers = (p, c) => !!foot(p, c), low = (p, c) => p.y + foot(p, c)[1], high = (p, c) => p.y + foot(p, c)[2];
    Object.assign(W, { top, covers, entry, main, low, high, version: 0 });
    // the piece under a height in a column, or the ground; and the highest thing there
    const under = (c, y) => { let best = null, at = -1; for (const p of W.cols[c]) { const t = high(p, c); if (t <= y + 1e-6 && t > at) { best = p; at = t; } } return best || W.ground[c]; };
    const highest = c => { const list = W.cols[c]; return list.length ? list[list.length - 1] : W.ground[c]; };
    const pipe = (c, from, to) => { const p = { K: { w: 1, h: from - to, tube: true }, c, y: to, f: false, st: {}, lanes: {}, out: {} }; p.lanes.a = { g: tubeLane(from - to), name: 'a', p, ms: [] }; p.out.x0 = entry(under(c, to), c); return p; };
    // work out again what leads where. Marbles that were in a piece or a tube that has gone carry on from the nearest place there is
    function connect() {
      W.version++; W.cols = Array.from({ length: COLS }, (_, c) => W.pieces.filter(p => covers(p, c)).sort((a, b) => low(a, c) - low(b, c))); W.tubes = []; W.posts = []; W.used = [];   // used: columns where something comes out at the ground
      const fed = new Set(), lead = (p, n, c, below, gap) => { if (!below.id) W.used[c] = true; else fed.add(below); if (gap > 0.01) { const t = pipe(c, low(p, c), high(below, c)); W.tubes.push(t); p.out['x' + n] = t.lanes.a; } else p.out['x' + n] = entry(below, c); }, heads = [];
      for (const p of W.pieces) { p.out = {}; for (const [n] of p.K.feet) {
        const c = p.c + (p.f ? p.K.w - 1 - n : n), below = under(c, low(p, c)), gap = low(p, c) - high(below, c);
        if (p.K.outs.includes(n)) lead(p, n, c, below, gap); else if (p.K.run) heads.push({ p, n, c, below, gap }); else if (gap > 0.01) W.posts.push({ c, y: high(below, c), h: gap });
      } }
      heads.sort((a, b) => b.p.y + b.p.K.h - a.p.y - a.p.K.h); for (const { p, n, c, below, gap } of heads) {
        p.split = !!below.id && !fed.has(below) && !(below.K.run && c !== main(below)); if (p.split) lead(p, n, c, below, gap); else if (gap > 0.01) W.posts.push({ c, y: high(below, c), h: gap });
        if (!p.split) for (const m of p.lanes.down.ms.splice(0)) { m.l = p.lanes.r; m.s = 0; p.lanes.r.ms.push(m); }
      }
      // where a marble can be dropped in: the main way into each piece with nothing above that column
      W.open = W.pieces.map(p => ({ p, c: main(p) })).filter(({ p, c }) => highest(c) === p).sort((a, b) => top(b.p) - top(a.p)); W.chutes = [];
      const stay = new Set([...W.pieces, ...W.ground]);
      for (const m of W.ms) if (!stay.has(m.l.p)) { m.l.ms.splice(m.l.ms.indexOf(m), 1); rehome(m); }
    }
    W.connect = connect;
    const chute = (c, tall = 0.7) => { const t = high(highest(c), c); let q = W.chutes.find(x => x.c === c && x.y === t && x.K.h >= tall); if (!q) { q = pipe(c, t + tall, t); q.air = true; W.chutes.push(q); } return q; };
    function rehome(m) {
      const c = clamp(Math.floor(m.x), 0, COLS - 1); let p = W.cols[c].find(p => m.y > low(p, c) && m.y <= high(p, c)) || W.tubes.find(t => t.c === c && m.y > t.y - 1e-6 && m.y <= t.y + t.K.h) || (m.y <= 0 && W.ground[c]);
      if (!p) { const t = high(highest(c), c); p = m.y > t ? chute(c, Math.ceil((m.y - t) * 2 + 1) / 2) : under(c, m.y); }
      // in a piece it starts from the way in, as it can't just turn up half way through a magnet or a hammer
      let best = null; const safe = p.K.tube ? [p.lanes.a] : [entry(p, c)];
      for (const l of safe) for (let k = 0; k <= l.g.n && (p.K.tube || k < 5); k += 2) { const [x, y] = place(l, k * l.g.d), d = Math.hypot(x - m.x, y - m.y); if (!best || d < best.d) best = { l, s: k * l.g.d, d, x, y }; }
      m.ox = m.x - best.x; m.oy = m.y - best.y; m.l = best.l; m.s = best.s; m.v = Math.min(m.v, 1); best.l.ms.push(m);
    }
    // where a place on a lane is in the tower: x, y and z
    function place(l, s) {
      const g = l.g, p = l.p, k = clamp(s / g.d, 0, g.n), i = Math.min(g.n - 1, Math.floor(k)), t = k - i; let x = mix(g.x[i], g.x[i + 1], t), y = mix(g.y[i], g.y[i + 1], t); if (s < 0) y += s;
      if (g.at) [x, y] = g.at(p, s, x, y);
      return [p.c + (p.f ? p.K.w - x : x), p.y + p.K.h - y, mix(g.z[i], g.z[i + 1], t)];
    }
    W.place = place;
    const last = l => { let s = 1e9; for (const m of l.ms) if (m.s < s) s = m.s; return s; };
    const after = l => { const to = l.g.to; return !to ? [] : Array.isArray(to) ? to.map(t => l.p.lanes[t]) : [l.p.lanes[to] || l.p.out[to]].filter(Boolean); };
    // how far along its lane a marble can go: the one in front, a part that's holding it back, or another lane joining
    let ahead = null;
    function limit(m) {
      const l = m.l, g = l.g, p = l.p, gap = g.gap || D; let most = 1e9; ahead = null;
      for (const o of l.ms) if (o !== m && (o.s > m.s || (o.s === m.s && o.n < m.n)) && o.s - gap < most) { most = o.s - gap; ahead = o; }
      if (!g.to) most = Math.min(most, g.len);
      else if (!ahead) { const look = (from, done, deep) => { for (const n of after(from)) { const s = last(n); if (s < 1e8) { const room = n.g.gap || D; if (done + s - room < most) { most = done + s - room; ahead = n.ms.find(o => o.s === s); } } else if (deep && done + n.g.len - m.s < 0.5) look(n, done + n.g.len, deep - 1); } }; if (g.len - m.s < 0.5) look(l, g.len, 3); }
      if (g.stop) { const s = g.stop(p, m, l, W); if (s < most) { most = s; ahead = null; } }
      const waits = s => { if (m.s <= s + 1e-6 && s < most) { most = s; ahead = null; } };
      if (g.solo) { const at = g.marks[g.solo]; if (m.s <= at + 1e-6 && (l.ms.some(o => o.s > at + 1e-6) || after(l).some(n => last(n) < D))) waits(at); }
      if (g.train) { const at = g.marks.wait; if (m.s <= at + 1e-6 && l.ms.some(o => o.s > at + g.train)) waits(at); }
      if (g.with.length) { const at = Math.max(0.03, g.len - g.zone); if (m.s <= at + 1e-6 && g.with.some(name => { const o = p.lanes[name]; return o.ms.some(x => x.s > Math.max(0.03, o.g.len - o.g.zone) + 1e-6 || (o.g.speed && x.s > o.g.len - 0.45)); })) waits(at); }
      return most;
    }
    function move(m, dt) {
      let l = m.l, g = l.g; const i = clamp(Math.round(m.s / g.d), 0, g.n); let v = m.v;
      if (g.speed) v = g.speed(l.p);
      else { v += (GRAV * g.slope[i] * (g.air ? 1 : ROLL) - g.drag * v + (g.pull ? g.pull(l.p, m.s, g) : 0)) * dt; if (m.s >= 0) v *= Math.max(0, 1 - g.turn * g.curve[i] * v * dt); v = clamp(v, g.least, g.most); }
      const far = limit(m); let to = m.s + v * dt;
      if (to > far) { if (ahead) { const hit = v - ahead.v; if (hit > 0.35 && !ahead.l.g.speed) { ahead.v += hit * 0.45; if (W.time - (m.knock || 0) > 0.25) { m.knock = W.time; ev('click', m, Math.min(1, hit)); } } v = Math.min(v, ahead.v * 0.8); } else v = 0; to = Math.max(m.s, far); }
      m.held = to - m.s < 1e-5 ? m.held + dt : 0; m.turn += (to - m.s) / R * (l.p.f ? -1 : 1) * (g.x[g.n] >= g.x[0] ? 1 : -1);
      for (const [name, s] of g.order) if (s > m.s && s <= to && l.p.K.on) l.p.K.on(l.p, name, m, W);
      m.s = to; m.v = v;
      while (m.s >= l.g.len && l.g.to) {
        const way = l.g.pick ? l.g.pick(l.p, m, W) : l.g.to, next = l.p.lanes[way] || l.p.out[way], left = m.s - l.g.len, [ax, ay] = place(l, l.g.len);
        l.ms.splice(l.ms.indexOf(m), 1); next.ms.push(m); m.l = next; m.s = Math.min(left, next.g.len); const was = l.p; l = next;
        const [bx, by] = place(next, 0); if (Math.abs(ax - bx) + Math.abs(ay - by) > 0.004) { m.ox += ax - bx; m.oy += ay - by; }
        if (next.p !== was) { m.into = next.p; ev('enter', m, 1, next.p); }
        if (next.p.K.enter) next.p.K.enter(next.p, m, next, W);
        for (const [name, s] of l.g.order) if (s <= m.s && l.p.K.on) l.p.K.on(l.p, name, m, W);
        if (!l.g.to) { W.done++; ev('home', m, 1); if (l.ms.length > LINED_UP) collect(l.ms.reduce((a, b) => b.n < a.n ? b : a)); }
      }
      const [x, y, z] = place(m.l, m.s), keep = Math.exp(-dt * 11); m.ox *= keep; m.oy *= keep; m.x = clamp(x + m.ox, R, COLS - R); m.y = y + m.oy; m.z = z;
    }
    const resting = m => !m.l.g.to; W.resting = resting;
    const collect = m => { m.gone = true; m.l.ms.splice(m.l.ms.indexOf(m), 1); W.ms.splice(W.ms.indexOf(m), 1); W.collected++; ev('collect', m, 1); }; W.collect = collect;
    let count = 0;
    // a marble above column c (or going into piece p, for the shower at the end)
    W.add = (c, colour, p) => {   // c has to be a column the piece has a way in at
      const moving = W.ms.filter(m => !resting(m)); if (moving.length >= MOST_MARBLES) collect(moving[0]);
      const l = p ? entry(p, c) : chute(c).lanes.a; if (p && last(l) < D) return null;
      const m = { n: ++count, colour, l, s: Math.min(0, last(l) - D * 1.15), v: 0.3, x: 0, y: 0, z: 0, ox: 0, oy: 0, turn: Math.random() * 6, held: 0 }; l.ms.push(m); W.ms.push(m); [m.x, m.y] = place(l, m.s); return m;
    };
    // a piece where nothing has moved for a while is asleep: its parts aren't worked out (or drawn again) until a marble comes
    const tick = (p, dt) => { let busy = false, any = false; for (const name in p.lanes) for (const m of p.lanes[name].ms) { any = true; if (m.held < 0.3) busy = true; } p.awake = busy ? 3 : Math.max(0, p.awake - dt); if (p.K.tick && (any || p.awake)) p.K.tick(p, dt, W); };
    W.step = dt => {
      W.time += dt; for (const p of W.pieces) tick(p, dt); for (const p of W.ground) tick(p, dt);
      for (const m of W.ms.slice()) if (!m.gone) { move(m, dt); if (m.held > 60 && !resting(m)) { W.rescued++; collect(m); } }   // it can't happen (the tests look), but if it did it would be tidied up
    };
    // ----- building
    const room = (K, c, y, f, not, all) => { if (c < 0 || c + K.w > COLS || y < 0) return false; for (const [n, a, b] of K.feet) { const at = c + (f ? K.w - 1 - n : n); for (const p of all || W.cols[at]) if (p !== not && covers(p, at) && low(p, at) < y + b - 1e-6 && y + a < high(p, at) - 1e-6) return false; } return true; };
    /* Every place a piece can go: { c, y, f, swap, drop }. It rests on the ground or on a piece, and there's room. score: 0 when every way out leads straight
       into the main way in of a piece (or the ground), more for each that doesn't, so it turns round by itself when that helps */
    W.places = (kind, f = false, from = -1, to = 1e9) => {
      const K = KINDS[kind], out = []; if (K.run) return runPlaces(kind, from, to);
      for (let c = 0; c + K.w <= COLS; c++) {
        const floors = new Set([0]); for (let n = 0; n < K.w; n++) for (const p of W.cols[c + n]) floors.add(high(p, c + n));
        for (const y of floors) {
          if (y < from - 2 || y > to || !room(K, c, y, f)) continue;
          for (const turn of K.odd ? [f, !f] : [f]) { let score = turn === f ? 0 : 0.02; for (const n of K.outs) { const at = c + (turn ? K.w - 1 - n : n), u = under(at, y); if (Math.abs(high(u, at) - y) > 0.01) score += 0.45; else if (!u.id && W.pieces.length) score += 0.1; else if (u.id && at !== main(u)) score += u.K.run ? 0.1 : 0.7; } out.push({ c, y, f: turn, score }); }
        }
      }
      // a piece with something on top of it can be swapped for one the same width that fits
      for (const p of W.pieces) if (!p.K.run && p.K.w === K.w && p.K.id !== kind && !W.open.some(o => o.p === p) && p.y > from - 2 && p.y < to && room(K, p.c, p.y, p.f, p)) out.push({ c: p.c, y: p.y, f: p.f, swap: p, score: 0 });
      return out;
    };
    // a run: one end rests on something. Best is when both do; if the low end doesn't, a tube goes down from it, and if the high end doesn't, a post holds it up
    function runPlaces(kind, from, to) {
      const far = RUNS[kind][1], out = [], tops = c => [0, ...W.cols[c].map(p => high(p, c))];
      for (let c = 0; c + far < COLS; c++) for (const f of [false, true]) {
        const a = f ? c + far : c, b = f ? c : c + far, ta = tops(a), tb = tops(b);
        for (const drop of DROPS[far]) { const K = runKind(kind, drop); for (const y of new Set([...tb, ...ta.map(t => t - drop)])) {
          if (y < 0 || y + K.h < from || y > to || !room(K, c, y, f)) continue;
          const u = under(b, y), v = under(a, y + drop), hang = y - high(u, b), lift = y + drop - high(v, a);
          out.push({ c, y, f, drop, a, b, hang, lift, score: Math.abs(drop - USUAL[far]) * 0.5 + (hang > 0.01 ? 0.25 + Math.min(0.6, hang * 0.06) : 0) + (lift > 0.01 ? 0.15 + Math.min(0.4, lift * 0.04) : 0) + (hang <= 0.01 && lift <= 0.01 && v.id && u.id ? -0.3 : 0) + (v.K.run ? 0.1 : 0) });
        } }
      }
      return out;
    }
    W.put = (kind, at, id) => { if (at.swap) W.pieces.splice(W.pieces.indexOf(at.swap), 1); const p = W.make(kind, at.c, at.y, at.f, id, at.drop); W.pieces.push(p); connect(); return p; };
    W.take = p => { W.pieces.splice(W.pieces.indexOf(p), 1); connect(); };
    W.flip = p => { if (p.K.run && !room(p.K, p.c, p.y, !p.f, p)) return false; p.f = !p.f; for (const l of Object.values(p.lanes)) for (const m of l.ms) { const [x, y] = place(l, m.s); m.ox = m.x - x; m.oy = m.y - y; } connect(); return true; };
    W.height = () => W.pieces.reduce((h, p) => Math.max(h, top(p)), 0);
    W.save = () => ({ v: 2, p: W.pieces.map(p => [p.K.id, p.c, p.y * 2, p.f ? 1 : 0, p.id, ...(p.K.run ? [p.K.drop * 2] : [])]), g: W.ground.map(p => p.chosen ? p.K.id : 0) });
    // put back a tower that was kept: pieces already there stay as they are, so marbles in them carry on. Anything that makes no sense is left out.
    // v 1 is from when there were 5 columns; they're the middle ones now
    W.load = data => {
      const here = new Map(W.pieces.map(p => [p.id, p])), ids = new Set(), by = data && data.v === 1 ? OLD_SHIFT : 0; W.pieces = [];
      for (const row of (data && Array.isArray(data.p) ? data.p : []).slice(0, MOST_PIECES)) {
        const [kind, old, y2, f, id, d2] = Array.isArray(row) ? row : [], c = old + by; if (!Object.hasOwn(KINDS, kind) || !Number.isInteger(c) || !Number.isInteger(y2) || y2 < 0 || y2 > 4000) continue;
        const K = kindOf(kind, d2 / 2); if (!room(K, c, y2 / 2, !!f, null, W.pieces)) continue;
        const was = here.get(id), p = was && was.K === K && was.c === c && was.y === y2 / 2 ? was : W.make(kind, c, y2 / 2, f, Number.isInteger(id) ? id : 0, d2 / 2); p.f = !!f; if (ids.has(p.id)) p.id = W.nextId++; ids.add(p.id); W.nextId = Math.max(W.nextId, p.id + 1); W.pieces.push(p);
      }
      for (let c = 0; c < COLS; c++) { const want = data && data.g && data.g[c - by], kind = typeof want === 'string' && Object.hasOwn(FINISH, want) ? want : null; if (!W.ground[c] || W.ground[c].K.id !== (kind || 'tray')) W.ground[c] = holder(FINISH[kind || 'tray'], c, -1, false); W.ground[c].chosen = !!kind; }
      connect();
    };
    W.load(null); return W;
  }
  // two towers joined by a slant: round and round, across, back and forth, and a tune
  const STARTER = { v: 2, p: [['zig', 3, 0, 0, 1], ['drop', 3, 3, 0, 5], ['pegs', 6, 0, 0, 2], ['rail3', 3, 2, 0, 3, 2], ['spiral', 3, 5, 0, 4]], g: [0, 0, 0, 'bigbell', 0, 0, 'xylo'] };

  /* ---------- drawing ----------  A piece is a solid coloured block with the marble's way cut out of it. What never moves is drawn once into a
     picture (back, and front for what's in front of the marbles); moving parts are drawn each time: parts behind the marbles, over in front.
     Everything here is in blocks, x right and y down from the piece's top left corner */
  const tint = (hex, t) => { const n = parseInt(hex.slice(1), 16), to = t > 0 ? 255 : 0, k = Math.abs(t); return `rgb(${[16, 8, 0].map(s => Math.round(mix((n >> s) & 255, to, k))).join()})`; };
  const STEEL = ['#f7fafc', '#c3ccd6', '#8793a1', '#dfe6ec', '#6c7885'], RED = '#e5352d', BLUE = '#2b63d9', BARS = ['#ff5d5d', '#ffb02e', '#4fce6b', '#3fa9ff', '#b07cff', '#ff7ac0', '#2ed0c4', '#ffe14d'];
  const box = (c, x, y, w, h, r, fill, edge, wide = 0.014) => { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = wide; c.stroke(); } };
  const disc = (c, x, y, r, fill, edge, wide = 0.014) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = wide; c.stroke(); } };
  const shape = (c, points, fill, edge, wide = 0.014) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = wide; c.lineJoin = 'round'; c.stroke(); } };
  const line = (c, points, colour, wide) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = colour; c.lineWidth = wide; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  const metal = (c, x, y, w, h, across) => { const g = across ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); STEEL.forEach((s, i) => g.addColorStop(i / 4, s)); return g; };
  const rod = (c, x, y, w, h, r = 0.03) => box(c, x, y, w, h, r, metal(c, x, y, w, h, w < h), '#55606c', 0.01);
  const turned = (c, x, y, a, draw) => { c.save(); c.translate(x, y); c.rotate(a); draw(); c.restore(); };
  // a magnet: a red end and a blue end with steel tips, lying along x
  const magnet = (c, w, h) => { box(c, -w / 2, -h / 2, w, h, h * 0.22, RED, '#31353d', 0.016); c.save(); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h * 0.22); c.clip(); c.fillStyle = BLUE; c.fillRect(0, -h / 2, w / 2, h); c.fillStyle = '#d6dde4'; c.fillRect(-w / 2, -h / 2, w * 0.17, h); c.fillRect(w / 2 - w * 0.17, -h / 2, w * 0.17, h); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-w / 2, -h / 2, w, h * 0.3); c.restore(); box(c, -w / 2, -h / 2, w, h, h * 0.22, null, '#31353d', 0.016); };
  const burstLines = (c, x, y, t, r, colour = '#fff7c2') => { if (t <= 0) return; c.globalAlpha = Math.min(1, t * 1.4); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, far = r * (1.35 - t * 0.6); line(c, [[x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45], [x + Math.cos(a) * far, y + Math.sin(a) * far]], i % 2 ? colour : '#ffb300', 0.028 * t + 0.008); } c.globalAlpha = 1; };
  // the steel rail under part of a lane: side 1 is on the right of the way it goes
  const rail = (c, g, from, to, side, colour = '#8b97a5', wide = 0.04, off = R + 0.02) => { const out = []; for (let k = Math.round(from / g.d); k <= Math.min(g.n, Math.round(to / g.d)); k++) { const a = Math.max(0, k - 1), b = Math.min(g.n, k + 1), dx = g.x[b] - g.x[a], dy = g.y[b] - g.y[a], n = Math.hypot(dx, dy) || 1; out.push([g.x[k] - dy / n * off * side, g.y[k] + dx / n * off * side]); } line(c, out, '#4d5965', wide + 0.018); line(c, out, colour, wide); line(c, out.map(([x, y]) => [x, y - wide * 0.2]), 'rgba(255,255,255,.55)', wide * 0.25); };
  const bell = (c, x, y, size, ring, t, colour) => turned(c, x, y, Math.sin(t * 15) * ring * 0.16, () => {
    disc(c, Math.sin(t * 15 - 1) * ring * size * 0.3, size * 1.04, size * 0.13, '#7a4b10'); const g = c.createLinearGradient(-size * 0.55, 0, size * 0.55, 0); [[0, tint(colour, -0.25)], [0.3, tint(colour, 0.6)], [0.55, colour], [1, tint(colour, -0.35)]].forEach(([k, v]) => g.addColorStop(k, v));
    c.beginPath(); c.moveTo(-size * 0.58, size); c.quadraticCurveTo(-size * 0.36, size * 0.8, -size * 0.34, size * 0.42); c.bezierCurveTo(-size * 0.32, -size * 0.1, size * 0.32, -size * 0.1, size * 0.34, size * 0.42); c.quadraticCurveTo(size * 0.36, size * 0.8, size * 0.58, size); c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = tint(colour, -0.5); c.lineWidth = 0.014; c.stroke(); line(c, [[-size * 0.38, size * 0.74], [size * 0.38, size * 0.74]], tint(colour, -0.3), 0.014);
  });
  const ringWaves = (c, x, y, ring, t) => { if (ring <= 0.25) return; for (const k of [0, 1]) { const r = 0.24 + ((t * 0.9 + k * 0.5) % 1) * 0.14; c.globalAlpha = ring * 0.6; for (const a of [0, Math.PI]) { c.beginPath(); c.arc(x, y, r, a - 0.5, a + 0.5); c.strokeStyle = '#e8a400'; c.lineWidth = 0.018; c.stroke(); } } c.globalAlpha = 1; };
  const funnelLip = (c, x, y, colour) => { for (const k of [-1, 1]) shape(c, [[x + k * 0.27, y - 0.17], [x + k * 0.33, y - 0.17], [x + k * 0.17, y + 0.1], [x + k * 0.115, y + 0.1]], tint(colour, 0.1), tint(colour, -0.45)); };
  const sideTube = (c, x, from, to) => { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 0.115, from, 0.23, to - from); line(c, [[x - 0.115, from], [x - 0.115, to]], 'rgba(70,90,110,.45)', 0.014); line(c, [[x + 0.115, from], [x + 0.115, to]], 'rgba(70,90,110,.45)', 0.014); };
  const spotOf = (K, l, mark) => { const g = K.lanes[l], k = Math.round(g.marks[mark] / g.d); return [g.x[k], g.y[k]]; };
  const ART = {   // (the runs are added below)
    drop: { back(c) { for (const y of [0.16, 0.34]) rod(c, 0.33, y - 0.025, 0.34, 0.05); } },
    zig: { back(c, K) { for (const m of ['hit1', 'hit2', 'hit3']) { const [x, y] = spotOf(K, 'a', m), k = x > 0.5 ? 1 : -1; rod(c, x + k * 0.1 - 0.02, y - 0.16, 0.04, 0.2); } } },
    spiral: {
      ribbon(c, K, front) { const g = K.lanes.a; let run = []; const end = () => { if (run.length > 1) { line(c, run, front ? tint(K.col, -0.35) : tint(K.col, 0.2), front ? 0.066 : 0.05); line(c, run, front ? tint(K.col, 0.15) : tint(K.col, 0.45), front ? 0.045 : 0.034); } run = []; }; for (let k = 4; k < g.n - 4; k++) { if (g.y[k] < 0.15 || g.y[k] > 1.3) continue; if (g.z[k] >= 0 === front) run.push([g.x[k], g.y[k] + R + 0.02]); else end(); } end(); },
      back(c, K) { this.ribbon(c, K, false); }, mid(c, K) { rod(c, 0.455, 0.12, 0.09, 1.24, 0.04); disc(c, 0.5, 0.15, 0.035, '#dfe6ec', '#55606c', 0.01); this.ribbon(c, K, true); } },
    funnel: {
      back(c, K) { shape(c, [[0.08, 0.28], [0.13, 0.42], [0.3, 0.56], [0.385, 0.64], [0.385, 0.74], [0.615, 0.74], [0.615, 0.64], [0.7, 0.56], [0.87, 0.42], [0.92, 0.28]], tint(K.col, 0.45), tint(K.col, -0.3)); c.beginPath(); c.ellipse(0.5, 0.28, 0.42, 0.115, 0, 0, TAU); c.fillStyle = tint(K.col, 0.62); c.fill(); c.strokeStyle = '#8793a1'; c.lineWidth = 0.03; c.stroke(); for (const r of [0.3, 0.19]) { c.beginPath(); c.ellipse(0.5, 0.28 + (0.42 - r) * 0.5, r, r * 0.26, 0, 0, TAU); c.strokeStyle = tint(K.col, 0.3); c.lineWidth = 0.01; c.stroke(); } },
      front(c, K) { c.globalAlpha = 0.28; c.beginPath(); c.moveTo(0.08, 0.28); c.ellipse(0.5, 0.28, 0.42, 0.115, 0, Math.PI, 0, true); c.lineTo(0.87, 0.42); c.lineTo(0.7, 0.56); c.lineTo(0.615, 0.64); c.lineTo(0.385, 0.64); c.lineTo(0.3, 0.56); c.lineTo(0.13, 0.42); c.closePath(); c.fillStyle = K.col; c.fill(); c.globalAlpha = 1; c.beginPath(); c.ellipse(0.5, 0.28, 0.42, 0.115, 0, 0, Math.PI); c.strokeStyle = '#c3ccd6'; c.lineWidth = 0.03; c.stroke(); } },
    steps: { back(c, K) { [[0.33, 0.58], [0.49, 0.72], [0.65, 0.86], [0.82, 1.0]].forEach(([x, y], i) => { const top = y + R + 0.02; box(c, x - 0.08, top, 0.16, 1.16 - top - i * 0.005, 0.02, tint(K.col, 0.05), tint(K.col, -0.4), 0.012); rod(c, x - 0.085, top - 0.012, 0.17, 0.035, 0.015); }); box(c, 0.07, 0.44 + R + 0.02, 0.17, 0.66, 0.02, tint(K.col, 0.05), tint(K.col, -0.4), 0.012); rod(c, 0.07, 0.44 + R + 0.01, 0.17, 0.035, 0.015); } },
    pegs: { at: [[0.31, 0.31], [0.5, 0.48], [0.69, 0.65], [0.69, 0.31], [0.31, 0.65]], parts(c, p, K) { this.at.forEach(([x, y], i) => { const v = p.st.lit[i], yy = y + R + 0.045; if (v) { c.globalAlpha = v * 0.7; disc(c, x, yy, 0.05 + 0.06 * v, '#fff2a8'); c.globalAlpha = 1; } disc(c, x, yy, 0.048, v > 0.4 ? '#ffe14d' : '#dfe6ec', '#55606c', 0.014); disc(c, x - 0.013, yy - 0.015, 0.014, '#fff'); }); } },
    wave: { back(c, K) { rail(c, K.lanes.a, 0.14, K.lanes.a.len * 0.48, -1, '#c3ccd6', 0.022); rail(c, K.lanes.a, K.lanes.a.len * 0.52, K.lanes.a.len - 0.14, 1, '#c3ccd6', 0.022); } },
    lights: { parts(c, p, K) { ['#ff5d5d', '#ffd43b', '#51cf66', '#4dabf7'].forEach((col, i) => { let [x, y] = spotOf(K, 'a', 'lamp' + i); if (i === 3) { x = 0.62; y = 0.795; } y -= 0.185; if (!i) { x = 0.32; y = 0.4; } const v = p.st.lit[i]; if (v) { c.globalAlpha = v * 0.45; disc(c, x, y, 0.15, col); disc(c, x, y, 0.1, '#fff'); c.globalAlpha = 1; } disc(c, x, y, 0.058, '#5b6875'); disc(c, x, y, 0.045, v > 0.1 ? col : tint(col, -0.45)); disc(c, x - 0.014, y - 0.016, 0.013, v > 0.1 ? '#fff' : 'rgba(255,255,255,.5)'); }); } },
    bell: { parts(c, p, K) { ringWaves(c, 0.47, 0.5, p.st.ring, p.st.t); line(c, [[0.47, 0.27], [0.1, 0.27]], '#6c7885', 0.03); bell(c, 0.46, 0.27, 0.42, p.st.ring, p.st.t, '#ffc83d'); } },
    chime: { parts(c, p, K) { [[0.33, 0.36], [0.67, 0.56], [0.33, 0.76], [0.67, 0.96]].forEach(([x, y], i) => { const v = p.st.lit[i], k = i % 2 ? 1 : -1, len = 0.3 - i * 0.03, px = x + k * 0.03; line(c, [[x + k * 0.17, y + 0.03], [x + k * 0.26, y - 0.06]], '#55606c', 0.016); turned(c, px, y + R + 0.05, k * 0.18 + Math.sin(p.st.t * 40) * v * 0.06, () => { box(c, -len / 2, -0.03, len, 0.06, 0.03, BARS[i], tint(BARS[i], -0.4)); box(c, -len / 2 + 0.03, -0.02, len - 0.06, 0.016, 0.008, 'rgba(255,255,255,.7)'); }); if (v > 0.1) { c.globalAlpha = v; c.beginPath(); c.arc(px, y + 0.1, 0.1 + (1 - v) * 0.14, 0, TAU); c.strokeStyle = BARS[i]; c.lineWidth = 0.014; c.stroke(); c.globalAlpha = 1; } }); } },
    flap: { over(c, p, K) { [['door0', 1], ['door1', -1]].forEach(([m, k], i) => { const [x, y] = spotOf(K, 'a', m), a = clamp(p.st.a[i], -1.2, 1.35) * k; turned(c, x, y - 0.125, a, () => { box(c, -0.022, 0, 0.044, 0.215, 0.015, i ? '#4dabf7' : '#ffd43b', '#3a2a18'); }); disc(c, x, y - 0.125, 0.03, '#dfe6ec', '#55606c'); }); } },
    slide: { back(c, K) { for (let i = 0; i < 6; i++) { const x = 0.78 + i * 0.27, y = 0.445 + (x - 0.78) * 0.272; line(c, [[x - 0.03, y - 0.02], [x + 0.04, y + 0.05], [x - 0.05, y + 0.09]], tint(K.col, 0.6), 0.03); } } },
    loop: { back(c, K) { c.beginPath(); c.arc(0.98, 0.82, 0.37 + R + 0.01, 0, TAU); c.strokeStyle = '#8793a1'; c.lineWidth = 0.03; c.stroke(); c.beginPath(); c.arc(0.98, 0.82, 0.37 + R + 0.006, Math.PI * 1.1, Math.PI * 1.7); c.strokeStyle = '#f7fafc'; c.lineWidth = 0.012; c.stroke(); disc(c, 0.98, 0.82, 0.2, tint(K.col, 0.12), tint(K.col, -0.35)); for (let i = 0; i < 3; i++) turned(c, 0.98, 0.82, i * TAU / 3, () => shape(c, [[0.06, -0.13], [0.15, -0.09], [0.1, -0.01], [0.09, -0.07]], '#ffe14d')); } },
    jump: { back(c, K) { const g = K.lanes.a; rail(c, g, 0.3, g.marks.fly, 1, '#c3ccd6'); box(c, 0.86, 1.14, 0.44, 0.13, 0.05, '#35b8ff', '#1971a8'); funnelLip(c, 1.5, 1.0, K.col); box(c, 1.27, 1.13, 0.11, 0.15, 0.02, tint(K.col, 0.1), tint(K.col, -0.4)); box(c, 1.62, 1.13, 0.22, 0.15, 0.02, tint(K.col, 0.1), tint(K.col, -0.4)); this.hoop(c, 1); }, hoop(c, k) { c.beginPath(); c.ellipse(1.14, 0.53, 0.06, 0.17, 0.1, k > 0 ? Math.PI / 2 : -Math.PI / 2, k > 0 ? Math.PI * 1.5 : Math.PI / 2); c.strokeStyle = k > 0 ? '#c98a00' : '#ffd43b'; c.lineWidth = 0.035; c.stroke(); }, parts(c, p) { const v = p.st.splash; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0.96 + i * 0.12, 1.15 + Math.sin(v * 9 + i) * 0.012, 0.05, Math.PI, TAU); c.strokeStyle = '#d5f1ff'; c.lineWidth = 0.014; c.stroke(); } }, front(c) { this.hoop(c, -1); line(c, [[1.14, 0.7], [1.14, 1.14]], '#c98a00', 0.026); } },
    tramp: { back(c, K) { funnelLip(c, 1.5, 1.0, K.col); box(c, 1.27, 1.13, 0.11, 0.15, 0.02, tint(K.col, 0.1), tint(K.col, -0.4)); box(c, 1.62, 1.13, 0.22, 0.15, 0.02, tint(K.col, 0.1), tint(K.col, -0.4)); }, parts(c, p, K) { [0.34, 0.92].forEach((x, i) => { const v = p.st.dip[i], d = Math.sin(v * 14) * v * 0.055, y = 1 + R + 0.02; for (const k of [-1, 1]) line(c, [[x + k * 0.17, y], [x + k * 0.14, 1.28]], '#55606c', 0.03); c.beginPath(); c.moveTo(x - 0.19, y); c.quadraticCurveTo(x, y + d * 2, x + 0.19, y); c.lineCap = 'round'; c.strokeStyle = '#1f2d3a'; c.lineWidth = 0.062; c.stroke(); c.strokeStyle = i ? '#ff7ac0' : '#ffd43b'; c.lineWidth = 0.04; c.stroke(); for (const k of [-1, 1]) disc(c, x + k * 0.19, y, 0.035, '#dfe6ec', '#55606c'); }); } },
    seesaw: { back(c, K) { shape(c, [[1, 0.67], [1.12, 0.87], [0.88, 0.87]], '#ffd43b', '#b07c00'); }, parts(c, p, K) { turned(c, 1, 0.68, p.st.a, () => { box(c, -0.56, -0.035, 1.12, 0.06, 0.03, metal(c, 0, -0.035, 1, 0.06), '#55606c'); box(c, -0.56, -0.035, 0.1, 0.06, 0.03, RED); box(c, 0.46, -0.035, 0.1, 0.06, 0.03, BLUE); }); disc(c, 1, 0.68, 0.045, '#ffd43b', '#b07c00'); } },
    wheel: { back(c, K) { disc(c, 1.02, 0.74, 0.53, tint(K.col, 0.72)); c.beginPath(); c.arc(1.02, 0.74, 0.525, 2.75, TAU + 0.25); c.strokeStyle = '#8793a1'; c.lineWidth = 0.03; c.stroke(); }, parts(c, p, K) { turned(c, 1.02, 0.74, p.st.turn, () => { disc(c, 0, 0, 0.25, K.col, tint(K.col, -0.4)); for (let i = 0; i < 6; i++) turned(c, 0, 0, i * TAU / 6 + 2.6, () => { box(c, 0.08, -0.03, 0.15, 0.06, 0.02, tint(K.col, -0.25)); c.save(); c.translate(0.272, 0); magnet(c, 0.085, 0.13); c.restore(); }); disc(c, 0, 0, 0.07, '#dfe6ec', '#55606c'); disc(c, 0.03, 0, 0.014, '#55606c'); }); } },
    split: { parts(c, p, K) { const a = -p.st.a; shape(c, [[1, 0.6], [1.1, 0.72], [0.9, 0.72]], tint(K.col, -0.2)); turned(c, 1, 0.66, a * 0.5, () => shape(c, [[0, -0.27], [0.05, 0], [-0.05, 0]], '#ffd43b', '#8a6400')); disc(c, 1, 0.66, 0.045, '#dfe6ec', '#55606c'); const k = p.st.a; for (const side of [-1, 1]) { c.globalAlpha = side === Math.sign(k) ? 1 : 0.3; shape(c, [[1 + side * 0.32, 0.83], [1 + side * 0.18, 0.77], [1 + side * 0.18, 0.89]], '#ffe14d', tint(K.col, -0.4)); c.globalAlpha = 1; } } },
    join: { back(c, K) { shape(c, [[1.02, 0.67], [0.88, 0.61], [0.88, 0.73]], '#ffe14d', tint(K.col, -0.4)); } },
    hold: { parts(c, p, K) { const up = p.st.a * 0.055, napping = p.lanes.a.ms.some(m => Math.abs(m.s - K.lanes.a.marks.nap) < 0.02); if (napping) for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0.52, 0.31, 0.16 + i * 0.045, 0.9, Math.PI - 0.9); c.strokeStyle = `rgba(255,213,59,${0.75 - i * 0.2})`; c.lineWidth = 0.016; c.stroke(); } turned(c, 0.52, 0.375 - up, 0, () => magnet(c, 0.25, 0.13)); rod(c, 0.5, 0.25, 0.04, 0.07); } },
    bucket: {
      back(c, K) { rail(c, K.lanes.b, 0.2, K.lanes.b.len - 0.45, 1, '#c3ccd6', 0.03); },
      scoop(c, p, K, front) { turned(c, 0.3, 0.88, p.st.a, () => { c.translate(-0.3, -0.88); const edge = [[0.21, 0.7], [0.25, 0.86], [0.83, 0.86], [0.85, 0.5]]; if (front) { c.globalAlpha = 0.3; shape(c, [[0.235, 0.77], [0.25, 0.86], [0.83, 0.86], [0.842, 0.64]], K.col); c.globalAlpha = 1; [0, 1, 2].forEach(i => disc(c, 0.36 + i * 0.17, 0.925, 0.03, i < (p.st.n || 0) ? '#ffe14d' : '#4d5965', '#2b333b')); } else { box(c, 0.25, 0.87, 0.58, 0.11, 0.03, tint(K.col, -0.2), tint(K.col, -0.5)); line(c, edge, tint(K.col, -0.5), 0.062); line(c, edge, tint(K.col, 0.25), 0.04); } }); if (front) disc(c, 0.3, 0.88, 0.035, '#dfe6ec', '#55606c'); },
      parts(c, p, K) { this.scoop(c, p, K, false); }, over(c, p, K) { this.scoop(c, p, K, true); } },
    spring: { parts(c, p, K) { const s = p.st, top = 1.1 + R + 0.01 + s.load * 0.02 - s.push * 0.3 * (s.push > 0.3 ? 1 : s.push / 0.3), n = 3; box(c, 0.86, 1.36, 0.28, 0.06, 0.02, '#55606c'); const coil = []; for (let i = 0; i <= n * 2; i++) coil.push([1 + (i % 2 ? 0.07 : -0.07), mix(top + 0.03, 1.36, i / (n * 2))]); line(c, coil, '#4d5965', 0.03); line(c, coil, '#dfe6ec', 0.016); box(c, 0.9, top, 0.2, 0.045, 0.02, s.load ? '#ffe14d' : RED, '#7c1a15'); } },
    domino: { back(c, K) { rod(c, 0.36, 0.51, 1.2, 0.035, 0.01); }, parts(c, p, K) { const s = p.st; for (let i = 0; i < 7; i++) { let a = ease((s.t - i * 0.15) / 0.22) * (i === 6 ? 1.35 : 1.02); if (s.back) a *= 1 - ease(s.back / 0.45); turned(c, 0.44 + i * 0.14 + 0.02, 0.51, a, () => { box(c, -0.04, -0.27, 0.045, 0.27, 0.01, BARS[i], tint(BARS[i], -0.45)); disc(c, -0.018, -0.19, 0.012, '#fff'); disc(c, -0.018, -0.09, 0.012, '#fff'); }); } const up = s.on && !s.back ? ease((s.t - 1) / 0.2) : 0; rod(c, 1.235, 0.66 - up * 0.13, 0.04, 0.22); disc(c, 1.255, 0.655 - up * 0.13, 0.03, up > 0.5 ? '#51cf66' : RED, '#31353d'); } },
    shooter: {
      back(c, K) { const g = K.lanes.shot; rail(c, g, 0.1, g.marks.fly, 1, '#c3ccd6', 0.035); funnelLip(c, 1.5, 0.68, '#5c7ea8'); for (const [x, y, a] of [[1.08, 1.33, 0]]) for (let i = 0; i < 3; i++) turned(c, x + i * 0.11, y, a, () => shape(c, [[0, -0.05], [0.06, 0], [0, 0.05], [0.02, 0]], '#ffd43b')); },
      parts(c, p, K) {
        const s = p.st, g = K.lanes.shot; if (s.trail > 0) { c.globalAlpha = s.trail * 0.8; const pts = []; for (let k = 0; k <= g.n; k += 2) pts.push([g.x[k], g.y[k]]); line(c, pts, '#ffe98a', 0.1); line(c, pts, '#fff', 0.04); c.globalAlpha = 1; }
        const coming = p.lanes.a.ms.some(m => m.s > K.lanes.a.marks.pull), idle = !coming && !p.lanes.turn.ms.length; c.strokeStyle = coming ? '#ff8a1f' : 'rgba(240,140,40,.6)'; c.lineWidth = coming ? 0.03 : 0.016; if (coming || idle) for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0.66, 1.15, 0.24 + i * 0.07 - (coming ? s.pulse * 0.07 : 0), Math.PI - 0.5 - i * 0.05, Math.PI + 0.5 + i * 0.05); c.stroke(); }
        disc(c, 0.7, 1.15, 0.155, '#25303e', '#8793a1', 0.02); turned(c, 0.7, 1.15, s.a || 0, () => magnet(c, 0.236, 0.15)); disc(c, 0.7, 1.15, 0.03, '#dfe6ec', '#31353d');
      },
      over(c, p) { burstLines(c, 0.7, 1.15, p.st.flash, 0.3); } },
    hammer: { back(c, K) { rail(c, K.lanes.shot, 0.0, K.lanes.shot.marks.fly, 1, '#c3ccd6', 0.03); funnelLip(c, 1.5, 1.0, K.col); }, parts(c, p) { const d = (p.st.press > 0 ? 0.03 : 0); box(c, 0.42, 1.15 + R + d, 0.16, 0.05, 0.02, p.st.press > 0 ? '#ffe14d' : RED, '#7c1a15'); }, over(c, p, K) { const a = mix(0.19, 1.02, ease(p.st.a) * 0.5 + p.st.a * 0.5); turned(c, 0.97, 0.4, a, () => { rod(c, -0.026, 0, 0.052, 0.64); box(c, -0.14, 0.62, 0.23, 0.16, 0.03, metal(c, 0, 0.62, 0.2, 0.16), '#3f4a55', 0.016); box(c, 0.05, 0.635, 0.05, 0.13, 0.015, RED); }); disc(c, 0.97, 0.4, 0.06, '#ffd43b', '#8a6400'); disc(c, 0.97, 0.4, 0.02, '#8a6400'); burstLines(c, 0.88, 1.15, p.st.flash, 0.2); } },
    arm: { back(c, K) { sideTube(c, 0.5, 0.06, 0.36); funnelLip(c, 1.5, 0.72, K.col); rod(c, 0.97, 0.06, 0.06, 0.36); c.setLineDash([0.03, 0.05]); c.beginPath(); c.arc(1, 0.42, 0.506, 0.3, Math.PI - 0.3); c.strokeStyle = tint(K.col, 0.35); c.lineWidth = 0.02; c.stroke(); c.setLineDash([]); }, over(c, p, K) { const a = Math.PI - 0.16 - p.st.a * (Math.PI - 0.32); turned(c, 1, 0.42, a, () => { rod(c, 0, -0.035, 0.32, 0.07); c.save(); c.translate(0.36, 0); c.rotate(Math.PI / 2); magnet(c, 0.2, 0.11); c.restore(); }); disc(c, 1, 0.42, 0.075, '#ffd43b', '#8a6400'); disc(c, 1, 0.42, 0.025, '#8a6400'); const r = 0.47; burstLines(c, 1 + Math.cos(a) * r, 0.42 + Math.sin(a) * r, p.st.flash * 0.8, 0.15); } },
    bigbell: { parts(c, p) { ringWaves(c, 0.53, 0.5, p.st.ring, p.st.t); bell(c, 0.53, 0.26, 0.44, p.st.ring, p.st.t, '#ffc83d'); } },
    xylo: { parts(c, p) { line(c, [[0.24, 0.66], [0.82, 0.5]], '#55606c', 0.03); [[0.73, 0.35], [0.59, 0.4], [0.45, 0.45], [0.31, 0.5]].forEach(([x, y], i) => { const v = p.st.lit[i], col = [BARS[0], BARS[7], BARS[2], BARS[3]][i], yy = y + R + 0.012 + v * 0.02, h = 0.24 + i * 0.008; if (v) { c.globalAlpha = v * 0.5; box(c, x - 0.09, yy - 0.03, 0.18, h, 0.05, '#fff'); c.globalAlpha = 1; } box(c, x - 0.06, yy, 0.12, h * 0.8, 0.03, v > 0.5 ? tint(col, 0.35) : col, tint(col, -0.45)); disc(c, x, yy + 0.035, 0.013, '#fff'); disc(c, x, yy + h * 0.8 - 0.035, 0.013, '#fff'); }); } },
    bowl: { parts(c, p, K) { c.beginPath(); c.ellipse(0.5, 0.3, 0.42, 0.12, 0, 0, TAU); c.fillStyle = tint(K.col, 0.6); c.fill(); for (let i = 0; i < 6; i++) { const a = p.st.spin + i * TAU / 6; c.beginPath(); c.moveTo(0.5, 0.42); c.ellipse(0.5, 0.3, 0.42, 0.12, 0, a, a + 0.5); c.closePath(); c.fillStyle = BARS[i]; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; } c.beginPath(); c.ellipse(0.5, 0.3, 0.42, 0.12, 0, 0, TAU); c.strokeStyle = '#8793a1'; c.lineWidth = 0.03; c.stroke(); }, front(c, K) { c.globalAlpha = 0.3; c.beginPath(); c.moveTo(0.08, 0.3); c.ellipse(0.5, 0.3, 0.42, 0.12, 0, Math.PI, 0, true); c.quadraticCurveTo(0.82, 0.55, 0.62, 0.58); c.lineTo(0.38, 0.58); c.quadraticCurveTo(0.18, 0.55, 0.08, 0.3); c.fillStyle = K.col; c.fill(); c.globalAlpha = 1; c.beginPath(); c.ellipse(0.5, 0.3, 0.42, 0.12, 0, 0, Math.PI); c.strokeStyle = '#dfe6ec'; c.lineWidth = 0.03; c.stroke(); } },
  };
  // the block itself, with the channels cut out of it
  function block(c, K) {
    const { w, h, col } = K, room = K.room || tint(col, 0.86), edge = tint(col, -0.38), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, tint(col, 0.22)); g.addColorStop(0.12, col); g.addColorStop(1, tint(col, -0.16));
    box(c, 0.012, 0.012, w - 0.024, h - 0.024, 0.09, g, edge, 0.024); box(c, 0.04, 0.035, w - 0.08, 0.035, 0.018, 'rgba(255,255,255,.4)');
    for (const x of [0.065, w - 0.065]) for (const y of [0.085, h - 0.075]) { disc(c, x, y, 0.024, '#c3ccd6', tint(col, -0.4), 0.008); line(c, [[x - 0.011, y - 0.008], [x + 0.011, y + 0.008]], '#55606c', 0.007); }
    const ways = Object.values(K.lanes).filter(l => !l.hide), trace = l => { c.beginPath(); for (let k = 0; k <= l.n; k++) k ? c.lineTo(l.x[k], l.y[k]) : c.moveTo(l.x[k], l.y[k]); c.stroke(); };
    // the ways in and out, where a hidden lane has no channel of its own
    const mouths = [...Array(w)].map((_, n) => [n + 0.5, 0, 0.14]).concat((K.outs || []).map(n => [n + 0.5, h - 0.16, 0.16]));
    const cutAll = (grow, fill) => { c.fillStyle = c.strokeStyle = fill; c.lineCap = 'butt'; c.lineJoin = 'round'; for (const [x, y, cw, ch, r] of K.cut || []) { c.beginPath(); c.roundRect(x - grow, y - grow, cw + grow * 2, ch + grow * 2, r + grow); c.fill(); } c.lineWidth = 0.235 + grow * 2; ways.forEach(trace); for (const [x, y, ch] of mouths) c.fillRect(x - 0.115 - grow, y, 0.23 + grow * 2, ch); };
    cutAll(0.022, edge); cutAll(0, K.room ? '#a9c6e6' : tint(col, 0.66)); c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.translate(0.012, 0.022); cutAll(-0.014, room); c.restore();
    for (const n of Array(w).keys()) collar(c, n + 0.5, 0.0, col); if (!K.ground) for (const n of K.outs) collar(c, n + 0.5, h - 0.05, col);
  }
  /* a run: what the marble rolls on between the two ends, then a block at each end */
  function runBack(c, K) {
    const g = K.lanes.r, n = K.far, d = K.drop, col = K.col, from = g.x.findIndex(x => x > 0.9), to = g.x.findIndex(x => x > n + 0.1), fly = g.marks.fly ? Math.round(g.marks.fly / g.d) : 0, land = fly && Math.round(g.marks.land / g.d);
    const path = (a, b, off) => { const out = []; for (let k = a; k <= b; k += 2) { const i = Math.max(0, k - 1), j = Math.min(g.n, k + 1), dx = g.x[j] - g.x[i], dy = g.y[j] - g.y[i], m = Math.hypot(dx, dy) || 1; out.push([g.x[k] - dy / m * off, g.y[k] + dx / m * off]); } return out; };
    for (const [a, b] of fly ? [[from, fly], [land, to]] : [[from, to]]) {
      if (K.run === 'tube') {
        line(c, path(a, b, 0), tint(col, -0.25), 0.27); c.save(); c.globalCompositeOperation = 'destination-out'; line(c, path(a, b, 0), '#000', 0.235); c.restore(); line(c, path(a, b, 0), 'rgba(226,240,255,.62)', 0.24); line(c, path(a, b, -0.075), 'rgba(255,255,255,.9)', 0.022);
        for (let k = a + 20; k < b - 10; k += 27) { const i = path(k - 1, k + 1, 0), dx = i[1][0] - i[0][0], dy = i[1][1] - i[0][1], m = Math.hypot(dx, dy); turned(c, g.x[k], g.y[k], Math.atan2(dy / m, dx / m), () => rod(c, -0.022, -0.15, 0.044, 0.3, 0.02)); }
      } else {
        const off = R + 0.03; line(c, path(a, b, off + 0.06), tint(col, -0.42), 0.15); line(c, path(a, b, off + 0.06), col, 0.115); line(c, path(a, b, off + 0.085), tint(col, 0.3), 0.022);
        for (let k = a + 12; k < b - 4; k += 24) { const q = path(k, k, off + 0.06)[0]; disc(c, q[0], q[1], 0.026, '#dfe6ec', tint(col, -0.45), 0.01); }
        line(c, path(a, b, off - 0.005), '#4d5965', 0.05); line(c, path(a, b, off - 0.005), '#dfe6ec', 0.032); line(c, path(a, b, off - 0.014), '#fff', 0.009);
      }
    }
    if (fly) { const x = (g.x[fly] + g.x[land]) / 2, y = (g.y[fly] + g.y[land]) / 2 + 0.34, p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.055 : 0.125; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } shape(c, p, '#ffe14d', '#b07c00', 0.016); for (const k of [fly, land]) { const q = path(k, k, R + 0.03)[0]; disc(c, q[0], q[1], 0.05, RED, '#7c1a15'); } }
    for (const [x, y, names, outs] of [[0, 0, ['in', 'r', 'down'], [0]], [n, d, ['r', 'i1', 'z'], [0]]]) {
      c.save(); c.translate(x, y); c.beginPath(); c.rect(-0.01, -0.01, 1.02, 0.52); c.clip();
      block(c, { w: 1, h: 0.5, col, outs, lanes: Object.fromEntries(names.map(name => { const l = K.lanes[name]; return [name, { ...l, hide: false, x: l.x.map(v => v - x), y: l.y.map(v => v - y) }]; })) }); c.restore();
    }
  }
  // the way straight down from the high end is shut with a steel plate, unless the piece under it needs marbles
  for (const id in RUNS) ART[id] = { back: runBack, parts(c, p) { if (p.split) shape(c, [[0.43, 0.3], [0.57, 0.3], [0.5, 0.4]], '#ffc400', '#8a6400', 0.01); else { rod(c, 0.37, 0.435, 0.26, 0.045, 0.02); for (const x of [0.4, 0.6]) disc(c, x, 0.457, 0.012, '#55606c'); } } };
  const collar = (c, x, y, col) => { for (const k of [-1, 1]) box(c, k < 0 ? x - 0.185 : x + 0.105, y + 0.006, 0.08, 0.05, 0.016, metal(c, 0, y, 0.1, 0.05), '#55606c', 0.008); };
  const gloss = (c, K) => { c.save(); c.beginPath(); c.roundRect(0.03, 0.03, K.w - 0.06, K.h - 0.06, 0.08); c.clip(); c.fillStyle = 'rgba(255,255,255,.13)'; for (let x = 0.1; x < K.w + 0.5; x += 1.02) { c.beginPath(); c.moveTo(x + 0.22, 0); c.lineTo(x + 0.37, 0); c.lineTo(x + 0.37 - K.h * 0.45, K.h); c.lineTo(x + 0.22 - K.h * 0.45, K.h); c.fill(); c.beginPath(); c.moveTo(x + 0.41, 0); c.lineTo(x + 0.45, 0); c.lineTo(x + 0.45 - K.h * 0.45, K.h); c.lineTo(x + 0.41 - K.h * 0.45, K.h); c.fill(); } c.restore(); };
  // steel balls, each with a coloured band so they can be told apart (and seen to roll)
  const BALLS = ['#ff3b3b', '#2f8fff', '#ffc400', '#25c45a', '#b04bff', '#ff8a1f', '#16c5c9', '#ff5fb0'];
  function ballPics(px) {
    const size = Math.ceil(px * R * 2 + 4), mk = draw => { const t = document.createElement('canvas'); t.width = t.height = size; const c = t.getContext('2d'); c.translate(size / 2, size / 2); c.scale(px * R, px * R); draw(c); return t; };
    const steel = mk(c => { const g = c.createRadialGradient(-0.35, -0.45, 0.05, 0, 0, 1); [[0, '#ffffff'], [0.22, '#e3e9ee'], [0.5, '#a7b2bd'], [0.78, '#5b6672'], [0.93, '#39434e'], [1, '#77838f']].forEach(([k, v]) => g.addColorStop(k, v)); disc(c, 0, 0, 1, g); });
    const bands = BALLS.map(col => mk(c => { c.beginPath(); c.arc(0, 0, 0.97, 0, TAU); c.clip(); c.rotate(0.5); c.globalAlpha = 0.88; c.beginPath(); c.moveTo(-1.1, -0.34); c.quadraticCurveTo(0, 0.02, 1.1, -0.34); c.lineTo(1.1, 0.4); c.quadraticCurveTo(0, 0.76, -1.1, 0.4); c.fillStyle = col; c.fill(); c.globalAlpha = 1; disc(c, 0.02, 0.14, 0.17, '#fff'); }));
    const shine = mk(c => { const g = c.createRadialGradient(-0.3, -0.4, 0.35, 0, 0, 1.02); g.addColorStop(0, 'rgba(15,25,35,0)'); g.addColorStop(0.72, 'rgba(15,25,35,.12)'); g.addColorStop(1, 'rgba(10,18,28,.62)'); disc(c, 0, 0, 1, g); c.beginPath(); c.ellipse(-0.33, -0.47, 0.34, 0.2, -0.65, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.beginPath(); c.arc(0, 0, 0.84, 0.5, 1.5); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.1; c.stroke(); });
    const turns = 24, strips = bands.map(b => { const t = document.createElement('canvas'); t.width = size * turns; t.height = size; const c = t.getContext('2d'); for (let i = 0; i < turns; i++) { const x = (i + 0.5) * size, h = size / 2; c.drawImage(steel, x - h, 0); c.save(); c.translate(x, h); c.rotate(i / turns * TAU); c.drawImage(b, -h, -h); c.restore(); c.drawImage(shine, x - h, 0); } return t; });
    return { size, steel, bands, shine, strips, turns };
  }

  /* ---------- sounds ----------  all made here, short and quiet: [seconds, wave(t, n)] */
  const tone = (f, t) => Math.sin(TAU * f * t), hiss = t => { const v = Math.sin(t * 91357.13) * 43758.55; return (v - Math.floor(v)) * 2 - 1; }, fade = (t, k) => Math.exp(-t * k), slideTone = (from, to, secs, t) => Math.sin(TAU * (from * t + (to - from) * t * t / (2 * secs)));
  const SOUNDS = {
    tick: [0.04, t => fade(t, 140) * (tone(2900, t) * 0.5 + hiss(t) * 0.25)],
    tock: [0.09, t => fade(t, 65) * (tone(620, t) * 0.5 + tone(1730, t) * 0.25) + fade(t, 300) * hiss(t) * 0.3],
    click: [0.1, t => fade(t, 75) * (tone(3350, t) * 0.4 + tone(5230, t) * 0.25) + fade(t, 400) * hiss(t) * 0.4],   // steel on steel
    snap: [0.16, t => fade(t, 260) * hiss(t) * 0.9 + fade(t, 48) * (tone(240, t) * 0.7 + tone(1900, t) * 0.25) + (t > 0.045 ? fade(t - 0.045, 190) * (hiss(t) * 0.5 + tone(2600, t) * 0.4) : 0)],
    lift: [0.07, t => fade(t, 60) * slideTone(500, 900, 0.07, t) * 0.4],
    wood: [0.14, (t, n) => fade(t, 45) * (tone(430 + n * 55, t) * 0.6 + tone((430 + n * 55) * 2.7, t) * 0.2)],
    bar: [0.6, (t, n) => fade(t, 9) * tone(NOTES[n], t) * 0.5 + fade(t, 30) * tone(NOTES[n] * 3.9, t) * 0.18 + fade(t, 200) * hiss(t) * 0.15],
    chime: [1.1, (t, n) => fade(t, 4) * (tone(NOTES[n] * 2, t) * 0.3 + tone(NOTES[n] * 5.4, t) * fade(t, 6) * 0.14)],
    glow: [0.35, (t, n) => Math.min(1, t * 60) * fade(t, 11) * tone(NOTES[n * 2], t) * 0.35],
    bell: [1.2, t => fade(t, 3.6) * (tone(1046, t) * 0.34 + tone(2093 * 1.19, t) * 0.16 * fade(t, 3) + tone(1046 * 4.1, t) * 0.1 * fade(t, 8))],
    bigbell: [1.7, t => fade(t, 2.5) * (tone(523, t) * 0.38 + tone(1250, t) * 0.18 * fade(t, 2) + tone(2110, t) * 0.1 * fade(t, 6))],
    flap: [0.12, (t, n) => fade(t, 40) * (tone(300 + n * 90, t) * 0.5 + hiss(t) * 0.16)],
    thunk: [0.16, t => fade(t, 32) * tone(165, t) * 0.7 + fade(t, 200) * hiss(t) * 0.25],
    creak: [0.3, t => Math.sin(Math.PI * t / 0.3) * Math.sign(tone(42 + t * 60, t)) * tone(700 + t * 500, t) * 0.12],
    boing: [0.36, (t, n) => fade(t, 9) * Math.sin(TAU * (190 + n * 50) * t + 7 * Math.sin(TAU * 9 * t) * (1 - t)) * 0.6],
    sproing: [0.5, t => fade(t, 7) * Math.sin(TAU * 260 * t + 5 * Math.sin(TAU * 27 * t)) * 0.55 + fade(t, 150) * hiss(t) * 0.3],
    whoop: [0.28, t => Math.sin(Math.PI * t / 0.28) * slideTone(420, 980, 0.28, t) * 0.22],
    swish: [0.3, t => Math.sin(Math.PI * t / 0.3) ** 2 * (hiss(t) + hiss(t + 0.00004) + hiss(t + 0.00008)) * 0.09],
    pull: [0.2, t => (t / 0.2) ** 2 * slideTone(130, 520, 0.2, t) * 0.4],
    smack: [0.34, t => fade(t, 300) * hiss(t) + fade(t, 26) * (tone(2750, t) * 0.35 + tone(4410, t) * 0.25) + fade(t, 30) * tone(150, t) * 0.7],
    whack: [0.26, t => fade(t, 220) * hiss(t) * 0.9 + fade(t, 30) * (tone(210, t) * 0.7 + tone(1480, t) * 0.25)],
    knock: [0.2, t => fade(t, 45) * (tone(3050, t) * 0.4 + tone(4700, t) * 0.3) + fade(t, 300) * hiss(t) * 0.5],
    drop: [0.1, t => fade(t, 50) * slideTone(900, 300, 0.1, t) * 0.4],
    ratchet: [0.05, t => fade(t, 130) * (tone(1500, t) * 0.4 + hiss(t) * 0.3)],
    roll: [0.42, t => Math.sin(Math.PI * t / 0.42) ** 2 * (tone(95, t) * 0.3 + tone(143, t) * 0.2 + tone(61, t) * 0.3) * (0.8 + 0.2 * tone(31, t))],
    pop: [0.12, t => fade(t, 32) * slideTone(520, 1200, 0.12, t) * 0.4],
    away: [0.24, t => Math.sin(Math.PI * t / 0.24) * slideTone(760, 260, 0.24, t) * 0.25],
  };
  const WAYS = { wood: [0, 1, 2, 3, 4, 5, 6], bar: [0, 1, 2, 3, 4, 5, 6, 7], chime: [1, 3, 5, 7], glow: [0, 1, 2, 3], flap: [0, 1], boing: [0, 1] };   // the ones that come in several notes
  const LOUD = { bell: 0.5, bigbell: 0.55, chime: 0.5, smack: 0.7, whack: 0.65, snap: 0.75, click: 0.3, tick: 0.25, tock: 0.35, roll: 0.5 };

  /* ---------- the game ---------- */
  // the pieces at the side: groups, each with pages of three rows (one wide piece, or two narrow ones)
  const GROUPS = {
    runs: { pages: [[['rail3'], ['rail5'], ['rail2']], [['tube3'], ['wavy3'], ['wavy5']], [['hop3'], ['hop5'], ['tube5']]] },
    magnets: { pages: [[['arm'], ['hammer'], ['hold', 'bucket']], [['wheel'], ['spring'], ['domino']]] },
    lively: { pages: [[['shooter'], ['loop'], ['jump']], [['tramp'], ['seesaw'], ['split']], [['slide'], ['join'], ['flap']]] },
    gentle: { pages: [[['zig', 'spiral'], ['funnel', 'steps'], ['wave', 'drop']], [['pegs', 'lights'], ['bell', 'chime']]] },
    ground: { pages: [[['tray', 'bigbell'], ['xylo', 'bowl']]] },
  };
  const SETS = { 1: ['runs', 'gentle', 'ground'], 2: ['runs', 'lively', 'gentle', 'ground'], 3: ['runs', 'magnets', 'lively', 'gentle', 'ground'] };
  const TAB = { runs: '#2b8ae0', magnets: '#a33ea1', lively: '#37475f', gentle: '#ff7a59', ground: '#7a9c3a' };
  const CSS = `
  .mt { position: absolute; inset: 0; overflow: hidden; background: #bfe6ff; touch-action: none; user-select: none; -webkit-user-select: none; }
  .mt > canvas.mtView { position: absolute; left: 0; top: 0; }
  .mt .mtTray { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #33465c, #41586f); box-shadow: 3px 0 10px rgba(0,0,0,.3); transition: transform .5s ease-in; }
  .mt .mtTray.mtBin { background: linear-gradient(90deg, #8c3b3b, #b85252); }
  .mt.mtEnd .mtTray, .mt.mtEnd .mtSide { transform: translateX(-130%); }
  .mt.mtEnd .mtSide { transform: translateX(200%); }
  .mt .mtCells { position: absolute; left: 8px; right: 8px; top: 8px; bottom: 76px; display: flex; flex-direction: column; gap: 8px; }
  .mt .mtRow { flex: 1 1 0; min-height: 0; display: flex; gap: 8px; }
  .mt .mtCell { flex: 1 1 0; min-width: 0; border-radius: 14px; background: rgba(255,255,255,.14); display: grid; place-items: center; }
  .mt .mtCell.mtOut { background: rgba(255,255,255,.05); } .mt .mtCell.mtOut canvas { opacity: .25; }
  .mt .mtCell canvas, .mt .mtTab canvas { pointer-events: none; display: block; }
  .mt .mtTab { position: absolute; left: 100%; border-radius: 0 16px 16px 0; display: grid; place-items: center; box-shadow: 3px 2px 6px rgba(0,0,0,.3); }
  .mt .mtTab.mtOn { box-shadow: 3px 2px 6px rgba(0,0,0,.3), inset 0 0 0 5px #ffe14d; }
  .mt .mtNext { position: absolute; left: 8px; right: 8px; bottom: 8px; height: 60px; border-radius: 16px; background: #ffb300; display: flex; align-items: center; justify-content: center; gap: 9px; box-shadow: 0 4px 0 #b87f00; }
  .mt .mtNext i { width: 12px; height: 12px; border-radius: 50%; background: rgba(59,42,0,.28); } .mt .mtNext i.mtOn { background: #3b2a00; }
  .mt .mtNext svg { width: 34px; height: 34px; }
  .mt .mtSide { transition: transform .5s ease-in; }
  .mt .mtBtn { position: absolute; border-radius: 50%; display: grid; place-items: center; box-shadow: 0 5px 0 rgba(0,0,0,.25), 0 8px 14px rgba(0,0,0,.25); }
  .mt .mtBtn svg { width: 62%; height: 62%; pointer-events: none; }
  .mt .mtBtn.mtDown { transform: translateY(4px); } .mt .mtTab.mtDown, .mt .mtNext.mtDown { opacity: .75; }
  .mt .mtBtn.mtOff { opacity: .35; }
  .mt .mtAdd { background: radial-gradient(circle at 35% 30%, #ff8d7a, #e5352d 70%); } .mt .mtAdd canvas { position: absolute; }
  .mt .mtAdd.mtCall { animation: mtCall 1.1s ease-in-out infinite; } @keyframes mtCall { 50% { transform: scale(1.1); } }
  .mt .mtUndo { background: #3b82d6; } .mt .mtAgain { background: #7b8794; } .mt .mtDone { background: #2fae55; } .mt [hidden] { display: none !important; }
  .mt .mtAgain::before { content: ''; position: absolute; inset: -7px; border-radius: 50%; background: conic-gradient(#ffe14d var(--held, 0%), transparent 0); z-index: -1; }
  .mt .mtGhost { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 9; will-change: transform; }
  `;
  const svg = d => `<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const LOW = -1.06, SKY = [[0, [196, 233, 255]], [9, [126, 200, 250]], [17, [92, 150, 232]], [24, [250, 176, 138]], [31, [98, 80, 160]], [40, [30, 32, 84]], [60, [13, 14, 44]]];
  const skyAt = y => { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] < y) i++; const [a, ca] = SKY[i], [b, cb] = SKY[i + 1], t = clamp((y - a) / (b - a), 0, 1); return `rgb(${ca.map((v, k) => Math.round(mix(v, cb[k], t))).join()})`; };
  const BANDS = [[3, 'tree'], [8, 'bird'], [14, 'cloud'], [21, 'balloon'], [29, 'sunset'], [39, 'moon'], [1e9, 'star']], bandOf = y => BANDS.findIndex(([top]) => y < top);
  let st = null;
  const live = s => st === s && !s.paused;

  function start(o) {
    stop();
    if (!document.getElementById('mtCss')) { const e = document.createElement('style'); e.id = 'mtCss'; e.textContent = CSS; document.head.appendChild(e); }
    const level = clamp(Math.round(+o.level) || 1, 1, 3), wrap = document.createElement('div'); wrap.className = 'mt'; o.root.appendChild(wrap);
    wrap.innerHTML = `<canvas class="mtView"></canvas><div class="mtTray"><div class="mtCells"></div><div class="mtNext" data-act="next"></div></div>
      <div class="mtSide"><div class="mtBtn mtDone" data-act="done" hidden>${svg('<path d="M9 25L20 36L39 13"/>')}</div><div class="mtBtn mtAgain" data-act="again">${svg('<path d="M39 24a15 15 0 1 1-5-11M35 4v10H25"/>')}</div>
      <div class="mtBtn mtUndo" data-act="undo">${svg('<path d="M18 10L8 20L18 30M9 20H30a9 9 0 0 1 0 18H20"/>')}</div><div class="mtBtn mtAdd" data-act="add"></div></div>`;
    const s = st = { o, level, wrap, view: wrap.querySelector('canvas'), tray: wrap.querySelector('.mtTray'), cells: wrap.querySelector('.mtCells'), pics: new Map(), fx: [], past: [], presses: new Map(), group: SETS[level][0], page: 0, cam: LOW, aim: LOW, mode: 'top', modeAt: 0,
      clock: 0, played: 0, left: 0, colour: rnd(8), turn: 0, fresh: null, said: {}, talking: false, lastSaid: -9, rollAt: 0, heard: new Map(), frames: [], placed: 0, added: 0, paused: false, touched: 0, band: 0 };
    s.quality = 0; s.late = 0; s.chunks = new Map(); s.camX = s.aimX = 0; s.c = s.view.getContext('2d', { alpha: false }); s.W = makeWorld((name, at, loud, n) => happen(s, name, at, loud, n));
    let kept = null; try { kept = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {} s.W.load(kept && Array.isArray(kept.p) ? kept : STARTER); if (!s.W.pieces.length && !(kept && Array.isArray(kept.p) && !kept.p.length)) s.W.load(STARTER);
    s.band = bandOf(s.W.height());
    for (const id of SETS[level]) { const e = document.createElement('div'); e.className = 'mtTab'; e.dataset.act = 'group'; e.dataset.group = id; e.style.background = TAB[id]; s.tray.appendChild(e); }
    layout(s); goTop(s); s.cam = s.aim; s.camX = s.aimX; origin(s);
    s.toHear = o.sounds === false || !window.readyNow ? [] : Object.keys(SOUNDS).flatMap(name => (WAYS[name] || [0]).map(n => [name, n]));
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) { endDrag(s, null); layout(s); } }, 120); }; addEventListener('resize', s.onSize);
    s.onHide = () => { if (document.hidden) { keep(s); letGo(s); } s.last = 0; }; document.addEventListener('visibilitychange', s.onHide);
    for (const [name, f] of [['pointerdown', down], ['pointermove', drag], ['pointerup', up], ['pointercancel', up]]) wrap.addEventListener(name, e => { if (live(s)) f(s, e); });
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    s.raf = requestAnimationFrame(t => frame(s, t));
  }
  function stop() {
    const s = st; if (!s) return; keep(s); st = null;
    cancelAnimationFrame(s.raf); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); document.removeEventListener('visibilitychange', s.onHide); forget(s); s.wrap.remove();
  }
  function pause() { const s = st; if (!s || s.paused) return; letGo(s); keep(s); s.paused = true; cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; s.raf = requestAnimationFrame(t => frame(s, t)); }
  const reset = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} };
  const keep = s => { try { const text = JSON.stringify(s.W.save()); if (text !== s.kept) { localStorage.setItem(SAVE_KEY, text); s.kept = text; } } catch (e) {} };

  // one line at a time, never cut off; one that has to wait too long isn't said at all
  function say(s, key, gap = 0) {
    if (st !== s || s.talking || s.clock - s.lastSaid < gap || !LINES[key]) return; s.talking = true;
    Promise.race([Promise.resolve(s.o.say && s.o.say(LINES[key])), sleep(4000)]).catch(() => {}).then(() => { s.talking = false; s.lastSaid = s.clock; });
  }
  const made = (name, n) => { const [secs, wave] = SOUNDS[name]; return ['marble ' + name + n, secs, t => wave(t, n) * Math.min(1, (secs - t) * 80)]; };
  function sound(s, name, loud = 1, n = 0) {
    if (s.o.sounds === false || !SOUNDS[name] || document.hidden || !window.playNow) return; const key = name + n, now = performance.now(); if (now - (s.heard.get(key) || -99) < 45) return; s.heard.set(key, now);
    playNow(...made(name, n), clamp(loud, 0, 1) * (LOUD[name] || 0.45));
  }
  // something happened to a marble or in a piece (see ev in makeWorld): heard less the further it is from what's on the screen
  function happen(s, name, at, loud = 1, n = 0) {
    if (name === 'enter') {
      const K = n.K; if (at !== s.follow || K.tube) return; if (K.id !== 'drop' && (s.said[K.id] || -99) < s.clock - 25) { if (!s.talking && s.clock - s.lastSaid > 1.6) { s.said[K.id] = s.clock; say(s, K.line); } } return;
    }
    if (name === 'home') return;
    if (name === 'collect') { for (let i = 0; i < 6; i++) spark(s, at.x, at.y, BALLS[at.colour]); name = 'pop'; loud = 0.4; }
    const mid = s.cam + s.vh / 2, far = Math.max(0, Math.abs(at.y - mid) - s.vh / 2); if (far > 3) return;
    if (name === 'smack' || name === 'whack') for (let i = 0; i < 7; i++) spark(s, at.x, at.y, i % 2 ? '#fff7c2' : '#ffb300');
    sound(s, name, loud * (1 - far / 3), typeof n === 'number' ? n : 0);
  }
  const spark = (s, x, y, colour, fast = 1) => { if (s.fx.length < 90) { const a = Math.random() * TAU, v = (0.5 + Math.random() * 1.3) * fast; s.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.6, t: 0, most: 0.45 + Math.random() * 0.3, colour }); } };

  /* ---------- sizes and pictures ---------- */
  function layout(s) {
    const w = s.wrap.clientWidth, h = s.wrap.clientHeight; if (!w || !h) return;
    const dpr = s.dpr = Math.min(1.25, devicePixelRatio || 1); s.w = w; s.h = h; s.view.style.width = w + 'px'; s.view.style.height = h + 'px';
    const tray = s.trayW = Math.round(clamp(w * 0.165, 124, 214)), tab = Math.round(clamp(w * 0.045, 44, 58)), bar = s.bar = Math.round(clamp(w * 0.1, 84, 128)), groups = SETS[s.level];
    const wide = w - tray - tab - bar - 12, u = s.u = Math.floor(Math.min(wide / 5.9, h / 4.9) * dpr) / dpr; s.x0 = tray + tab + 6; s.vw = wide / u; s.vh = h / u; s.pics.clear(); s.stripSky = null; sharpness(s); s.ball = ballPics(s.px);
    if (!s.centred) { s.centred = true; s.aimX = s.camX = (COLS - s.vw) / 2; }
    s.tray.style.width = tray + 'px'; const th = Math.min(104, (h - 130) / groups.length - 8);
    s.wrap.querySelectorAll('.mtTab').forEach((e, i) => { Object.assign(e.style, { width: tab + 'px', height: th + 'px', top: 14 + i * (th + 8) + 'px' }); e.innerHTML = ''; e.appendChild(tabPicture(s, e.dataset.group, tab - 6)); });
    const big = Math.min(112, bar - 10), mid = Math.min(68, bar - 24), at = (q, size, top) => Object.assign(s.wrap.querySelector(q).style, { width: size + 'px', height: size + 'px', left: w - bar / 2 - size / 2 + 'px', top: top + 'px' });
    at('.mtAdd', big, h - big - 16); at('.mtUndo', mid, h - big - mid - 32); at('.mtAgain', mid * 0.8, h - big - mid * 1.8 - 54); at('.mtDone', mid * 0.9, 10); s.strip = { x: w - bar / 2 - 15, y: mid * 0.9 + 34, w: 30, h: h - big - mid * 1.8 - 54 - mid * 0.9 - 58 };
    const b = s.wrap.querySelector('.mtAdd'); b.innerHTML = ''; const pic = document.createElement('canvas'); pic.width = pic.height = big * 2; pic.style.width = pic.style.height = big + 'px'; const c = pic.getContext('2d'), big2 = ballPics(big * 0.27 * 2 / R), d = big2.size; c.translate(big, big * 0.78); for (const k of [big2.steel, big2.bands[0], big2.shine]) c.drawImage(k, -d / 2, -d / 2); shape(c, [[-big * 0.26, big * 0.66], [big * 0.26, big * 0.66], [0, big * 0.96]], '#fff', '#fff', big * 0.08); b.appendChild(pic);
    fillTray(s); clampCam(s);
  }
  // how many dots the view has: fewer if this tablet can't keep up (see frame). px is dots for one block, a whole number so the cached squares meet exactly
  function sharpness(s) { const d = [1, 0.8, 0.66][s.quality] * s.dpr; s.px = Math.round(s.u * d); s.dots = s.px / s.u; s.view.width = Math.round(s.w * s.dots); s.view.height = Math.round(s.h * s.dots); forget(s); }
  const drop = (s, key) => { const q = s.chunks.get(key); q.t.width = q.t.height = 0; s.chunks.delete(key); }, forget = s => { for (const key of [...s.chunks.keys()]) drop(s, key); };   // emptied, as some tablets are slow to give the memory back
  // a piece that never moves, ready to draw: back, mid (if it has one) and front
  function pics(s, K) {
    const key = K.run ? K.id + K.drop : K.id; let p = s.pics.get(key); if (p) return p; const px = s.px, mk = draw => { const t = document.createElement('canvas'); t.width = Math.ceil(K.w * px); t.height = Math.ceil(K.h * px); const c = t.getContext('2d'); c.scale(px, px); draw(c); return t; }, A = ART[K.id] || {};
    p = { back: mk(c => { if (!K.run) block(c, K); if (A.back) A.back(c, K); }), mid: A.mid && mk(c => A.mid(c, K)), front: !K.run && mk(c => { if (A.front) A.front(c, K); gloss(c, K); }) }; s.pics.set(key, p); return p;
  }
  const still = K => ({ K, st: K.init ? K.init() : {}, lanes: Object.fromEntries(Object.keys(K.lanes).map(n => [n, { ms: [] }])) });
  // the whole piece in a canvas of its own, as big as fits, with a marble in it where that helps
  function picture(s, id, w, h, exact) {
    const K = KINDS[id] || FINISH[id], k = exact || Math.min(w / K.w, h / K.h), t = document.createElement('canvas'), d = s.dpr; t.width = Math.ceil(K.w * k * d); t.height = Math.ceil(K.h * k * d); t.style.width = K.w * k + 'px'; t.style.height = K.h * k + 'px';
    const c = t.getContext('2d'), A = ART[K.id] || {}, p = still(K), q = pics(s, K), W = K.w, H = K.h; c.scale(k * d, k * d); c.imageSmoothingQuality = 'high'; c.drawImage(q.back, 0, 0, W, H); if (A.parts) A.parts(c, p, K); if (q.mid) c.drawImage(q.mid, 0, 0, W, H);
    for (const [name, f] of SHOW[K.id] || [[K.run ? 'r' : 'a', 0.5]]) { const g = K.lanes[name], i = Math.round(f * g.n), size = s.ball.size / s.px; for (const b of [s.ball.steel, s.ball.bands[0], s.ball.shine]) c.drawImage(b, g.x[i] - size / 2, g.y[i] - size / 2, size, size); }
    if (A.over) A.over(c, p, K); if (q.front) c.drawImage(q.front, 0, 0, W, H); return t;
  }
  // what's on each tab: two towers joined by a slant, a magnet with a ball, a loop, a zigzag and a bell
  const TAB_ART = {
    runs: c => { box(c, 0.02, 0.1, 0.24, 0.5, 0.05, '#fff'); box(c, 0.74, 0.5, 0.24, 0.42, 0.05, '#fff'); line(c, [[0.24, 0.42], [0.78, 0.7]], '#ffe14d', 0.1); return [0.5, 0.36]; },
    magnets: c => { turned(c, 0.5, 0.36, 0, () => magnet(c, 0.84, 0.36)); return [0.5, 0.74]; },
    lively: c => { c.beginPath(); c.moveTo(0.04, 0.9); c.lineTo(0.5, 0.9); c.arc(0.5, 0.52, 0.38, Math.PI / 2, Math.PI / 2 - TAU + 0.01, true); c.lineTo(0.96, 0.9); c.strokeStyle = '#fff'; c.lineWidth = 0.1; c.stroke(); return [0.63, 0.3]; },
    gentle: c => { line(c, [[0.14, 0.16], [0.82, 0.34], [0.18, 0.6], [0.84, 0.86]], '#fff', 0.1); return [0.36, 0.3]; },
    ground: c => { bell(c, 0.5, 0.06, 0.74, 0, 0, '#ffc83d'); return null; },
  };
  function tabPicture(s, id, w) {
    const t = document.createElement('canvas'), d = s.dpr; t.width = t.height = Math.ceil(w * d); t.style.width = t.style.height = w + 'px'; const c = t.getContext('2d'); c.scale(w * d, w * d); const at = TAB_ART[id](c);
    if (at) for (const b of [s.ball.steel, s.ball.bands[0], s.ball.shine]) c.drawImage(b, at[0] - 0.19, at[1] - 0.19, 0.38, 0.38); return t;
  }
  // a run's picture at the side: the real ones are so long that they'd be too thin to see, so this has big ends, and is wider for a longer one
  function runPicture(s, id, w, h) {
    const [style, far, col] = RUNS[id], W = Math.round(w * { 2: 0.62, 3: 0.8, 5: 1 }[far]), b = Math.min(52, W * 0.34), H = Math.min(h, b * 2.1), t = document.createElement('canvas'), d = s.dpr; t.width = W * d; t.height = H * d; t.style.width = W + 'px'; t.style.height = H + 'px';
    const c = t.getContext('2d'); c.scale(d, d); const x0 = b * 0.9, y0 = b * 0.5, x1 = W - b * 0.9, y1 = H - b * 0.34, way = (from, to) => Array.from({ length: 25 }, (_, i) => { const u = mix(from, to, i / 24); return [mix(x0, x1, u), mix(y0, y1, u) + (style === 'wavy' ? Math.sin(u * TAU * (far - 1)) * 6 : 0)]; }), size = b * 0.52;
    for (const [from, to] of style === 'hop' ? [[0, 0.33], [0.67, 1]] : [[0, 1]]) { const p = way(from, to); line(c, p, tint(col, -0.42), 15); line(c, p, style === 'tube' ? '#dcebfb' : col, 11); line(c, p.map(([x, y]) => [x, y - 5]), style === 'tube' ? '#fff' : '#dfe6ec', 3); }
    for (const [x, y, k] of [[1, 1, 1], [W - b - 1, H - b * 0.66 - 1, -1]]) { box(c, x, y, b, b * 0.66, 7, col, tint(col, -0.4), 2); c.fillStyle = tint(col, 0.84); c.fillRect(x + b * 0.36, k > 0 ? y + 1 : y + 1, b * 0.28, k > 0 ? b * 0.45 : b * 0.64); c.fillRect(k > 0 ? x + b * 0.5 : x + 1, y + b * 0.24, b * 0.5 - 1, b * 0.25); }
    const at = way(0.5, 0.5)[0], y = at[1] - size * 0.5 - 5 - (style === 'hop' ? 7 : 0); for (const k of [s.ball.steel, s.ball.bands[0], s.ball.shine]) c.drawImage(k, at[0] - size / 2, y - size / 2, size, size); return t;
  }
  // where the marble is in each piece's picture (lane, how far along)
  const SHOW = { drop: [['a', 0.5]], bell: [['a', 0.1]], shooter: [['a', 0.62], ['shot', 0]], hammer: [['shot', 0]], arm: [['c', 0]], wheel: [['w', 0], ['w', 0.33]], loop: [['a', 0.72]], jump: [['a', 0.78]], tramp: [['a', 0.66]], seesaw: [['l', 0.9]], split: [['a', 0.5]], hold: [['a', 0.485]], bucket: [['a', 0.7], ['a', 0.853], ['a', 0.998]], spring: [['up', 0]], domino: [['a', 0.1]], slide: [['b', 0.3]], join: [['b', 0.5]], pegs: [['a', 0.5]], tray: [['t', 1], ['t', 0.79], ['t', 0.58]], bigbell: [['a', 0.03]], xylo: [['a', 0.45]], bowl: [['a', 0.2]], funnel: [['a', 0.3]], spiral: [['a', 0.35]], steps: [['a', 0.35]], chime: [['a', 0.35]] };
  function fillTray(s) {
    const G = GROUPS[s.group], page = G.pages[s.page % G.pages.length]; s.cells.innerHTML = '';
    for (const row of page.keys()) { const r = document.createElement('div'); r.className = 'mtRow'; s.cells.appendChild(r); for (const id of page[row] || []) { const e = document.createElement('div'); e.className = 'mtCell'; e.dataset.piece = id; r.appendChild(e); } }
    const h = (s.h - 76 - 8 - 16) / page.length - 10; for (const e of s.cells.querySelectorAll('.mtCell')) { const n = e.parentNode.childElementCount; e.appendChild((RUNS[e.dataset.piece] ? runPicture : picture)(s, e.dataset.piece, (s.trayW - 16 - (n - 1) * 8) / n - 8, h)); }
    const next = s.wrap.querySelector('.mtNext'); next.style.visibility = G.pages.length > 1 ? '' : 'hidden'; next.innerHTML = G.pages.map((_, i) => `<i class="${i === s.page % G.pages.length ? 'mtOn' : ''}"></i>`).join('') + '<svg viewBox="0 0 48 48" fill="none" stroke="#3b2a00" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8L33 24L17 40"/></svg>';
    for (const e of s.wrap.querySelectorAll('.mtTab')) e.classList.toggle('mtOn', e.dataset.group === s.group);
  }

  /* ---------- the view ----------  cam is how high the bottom of the screen is. It goes to the top of the tower ('top'), or along with a marble ('follow'), or stays where they put it ('free') */
  // camX is what's at the left edge of the part between the buttons. origin: where the tower's corner is on the screen, on a whole dot
  const origin = s => { s.ox = Math.round((s.x0 - s.camX * s.u) * s.dots) / s.dots; s.oy = Math.round((s.h + s.cam * s.u) * s.dots) / s.dots; };
  const toX = (v, x) => v.ox + x * v.u, toY = (v, y) => v.oy - y * v.u, atX = (s, x) => (x - s.ox) / s.u, atY = (s, y) => (s.oy - y) / s.u;
  const roof = s => Math.max(LOW, s.W.height() + 1.35 - s.vh);   // room over the top for the next piece
  const clampCam = s => { s.aim = clamp(s.aim, LOW, Math.max(LOW, s.W.height() - s.vh * 0.4)); s.aimX = s.vw > COLS + 0.6 ? (COLS - s.vw) / 2 : clamp(s.aimX, -0.3, COLS + 0.3 - s.vw); };
  const showX = (s, x, edge) => { s.aimX = clamp(s.aimX, x + edge - s.vw, x - edge); };   // sideways only as far as it has to go
  const topNow = s => s.W.open.find(o => o.p.id === s.fresh) || s.W.open[0];
  function goTop(s) { s.mode = 'top'; s.modeAt = s.clock; s.aim = roof(s); const top = topNow(s); if (top) showX(s, top.c + 0.5, 1.6); clampCam(s); }
  function look(s, dt) {
    const f = s.follow; let quick = 5;
    if (s.mode === 'follow' && !s.drag) {
      if (f && !f.gone && !s.W.resting(f)) { s.aim = f.y - s.vh * 0.5; showX(s, f.x, Math.min(2, s.vw * 0.35)); if (f.held > 3) s.stuckFor = (s.stuckFor || 0) + dt; else s.stuckFor = 0; if (s.stuckFor > 2.5) goTop(s); quick = 7; } else { s.homeFor = (s.homeFor || 0) + dt; if (s.homeFor > 2.4) goTop(s); }
    } else if (s.mode === 'top' && !s.drag) s.aim = roof(s);
    else if (s.mode === 'pan') { s.aim = s.pan.from + (LOW - s.pan.from) * ease((s.clock - s.pan.at) / s.pan.secs); quick = 20; }
    if (s.drag && s.drag.moved) { const y = s.drag.y; if (y < s.h * 0.1) s.aim += dt * 3; else if (y > s.h * 0.93) s.aim -= dt * 3;
      const x = s.drag.x, side = s.x0 + s.vw * s.u; if (x > s.x0 + 90) s.drag.out = true; if (s.drag.out && x > side - 20) s.aimX += dt * 3; else if (s.drag.out && x < s.x0 + 30 && x > s.trayW + 8) s.aimX -= dt * 3; }
    clampCam(s); const gap = s.aim - s.cam; s.cam += gap * (1 - Math.exp(-dt * (Math.abs(gap) > 12 ? 9 : quick))); if (Math.abs(gap) < 0.0008) s.cam = s.aim;
    const over = s.aimX - s.camX; s.camX += over * (1 - Math.exp(-dt * (s.mode === 'follow' ? 7 : 4))); if (Math.abs(over) < 0.0008) s.camX = s.aimX; origin(s);
  }

  /* ---------- fingers ---------- */
  function down(s, e) {
    e.preventDefault(); s.touched = s.clock; if (s.ending) return;
    const b = e.target.closest('[data-act]'), cell = e.target.closest('[data-piece]'), r = s.rect = s.wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, press = { x, y, x0: x, y0: y, at: s.clock };
    if (b) { press.b = b; b.classList.add('mtDown'); s.presses.set(e.pointerId, press); return; }
    if (s.drag) { if (s.clock - s.drag.stillAt < 1.5) return; endDrag(s, null); }   // a hand resting on a piece doesn't stop the other one
    if (cell) { if (!cell.classList.contains('mtOut')) lift(s, e.pointerId, cell.dataset.piece, null, x, y); return; }
    if (x < s.trayW) return;
    if (Math.abs(x - s.strip.x - 15) < 34 && y > s.strip.y - 14 && y < s.strip.y + s.strip.h + 14) { press.strip = true; s.presses.set(e.pointerId, press); scrub(s, y); return; }
    const wx = atX(s, x), wy = atY(s, y), p = touched(s, wx, wy);
    if (p) { lift(s, e.pointerId, p.K.id, p, x, y); return; }
    press.scroll = true; press.cam = s.cam; press.camX = s.camX; s.presses.set(e.pointerId, press);
  }
  // the piece at a place in the tower: runs first, as they're in front, by their ends or anywhere along the slant
  function touched(s, x, y) {
    const near = p => { const K = p.K, a = p.f ? K.w - (x - p.c) : x - p.c, b = p.y + K.h - y; if (a < 0 || a > K.w || b < -0.1 || b > K.h + 0.1) return false; return a < 1 ? b < 0.5 : a > K.far ? b > K.drop : Math.abs(b - 0.08 - mix(0.4, K.drop + 0.13, (a - 1) / (K.far - 1))) < 0.24; };
    return s.W.pieces.find(p => p.K.run && near(p)) || s.W.pieces.find(p => !p.K.run && x >= p.c && x < p.c + p.K.w && y >= p.y && y < p.y + p.K.h);
  }
  function scrub(s, y) { s.mode = 'free'; s.aim = mix(s.stripTop, LOW, clamp((y - s.strip.y) / s.strip.h, 0, 1)) - s.vh * 0.4; clampCam(s); }
  // a piece comes up at once, from the side or from the tower. From the tower it only really leaves when the finger moves, as a tap turns it round
  function lift(s, id, kind, p, x, y) {
    const K = KINDS[kind] || FINISH[kind], ghost = picture(s, kind, 0, 0, s.u * 1.04); ghost.className = 'mtGhost'; s.wrap.appendChild(ghost);
    s.drag = { id, kind, K, p, ghost, x, y, x0: x, y0: y, f: p ? p.f : false, at: s.clock, stillAt: s.clock, grabX: p ? (x - toX(s, p.c + K.w / 2)) : 0, grabY: p ? y - toY(s, p.y + K.h / 2) : 0, moved: false };
    sound(s, 'lift', 0.7); moveGhost(s);
  }
  function moveGhost(s) { const d = s.drag, w = d.K.w * s.u * 1.04, h = d.K.h * s.u * 1.04, off = d.p ? 6 : Math.min(40, s.u * 0.2); d.gx = d.x - d.grabX; d.gy = d.y - d.grabY - off; d.ghost.style.transform = `translate(${d.gx - w / 2}px, ${d.gy - h / 2}px)${d.f ? ' scaleX(-1)' : ''}`; const fade = !d.moved ? 1 : d.best ? 0.8 : d.p ? 0.5 : 1; if (fade !== d.fade) d.ghost.style.opacity = d.fade = fade; }
  function drag(s, e) {
    const d = s.drag, r = s.rect; if (!r) return; const x = e.clientX - r.left, y = e.clientY - r.top;
    if (d && d.id === e.pointerId) {
      if (Math.hypot(x - d.x, y - d.y) > 3) d.stillAt = s.clock; d.x = x; d.y = y; s.touched = s.clock;
      if (!d.moved && Math.hypot(x - d.x0, y - d.y0) > 16) {
        d.moved = true; if (d.p) { remember(s); s.W.take(d.p); s.tray.classList.add('mtBin'); }
        else if (d.K.ground) { if (s.cam > LOW + 0.5) s.aim = LOW; s.mode = 'free'; }
        else if (!spots(s).length) { s.aim = roof(s); s.mode = 'free'; } else { s.aim = s.cam; s.mode = 'free'; }
      }
      d.look = true; return;   // the rest is done once a frame, however often the finger moves
    }
    const p = s.presses.get(e.pointerId); if (!p) return; s.touched = s.clock;
    if (p.strip) scrub(s, y); else if (p.scroll && (p.going || Math.hypot(x - p.x0, y - p.y0) > 8)) { p.going = true; s.mode = 'free'; s.aim = p.cam + (y - p.y0) / s.u; s.aimX = p.camX - (x - p.x0) / s.u; clampCam(s); s.cam = s.aim; s.camX = s.aimX; origin(s); p.v = (y - p.y) / s.u; }
    p.x = x; p.y = y; if (p.b && Math.hypot(x - p.x0, y - p.y0) > 60) p.off = true;
  }
  function up(s, e) {
    if (s.drag && s.drag.id === e.pointerId) { if (e.type === 'pointercancel') { const d = s.drag; if (d.p && d.moved) undo(s); endDrag(s, null); return; } drag(s, e); endDrag(s, true); return; }
    const p = s.presses.get(e.pointerId); if (!p) return; s.presses.delete(e.pointerId); s.touched = s.clock;
    if (p.scroll && p.v) { s.aim += clamp(p.v * 9, -3.5, 3.5); clampCam(s); }
    if (p.b) { p.b.classList.remove('mtDown'); p.b.style.removeProperty('--held'); if (e.type === 'pointerup' && !p.off && !p.used && s.clock - p.at < 1.2) act(s, p.b); }
  }
  // everything held is let go (the screen went off, or a pause)
  function letGo(s) { if (s.drag && s.drag.p && s.drag.moved) undo(s); endDrag(s, null); for (const p of s.presses.values()) if (p.b) { p.b.classList.remove('mtDown'); p.b.style.removeProperty('--held'); } s.presses.clear(); }
  function act(s, b) {
    const what = b.dataset.act; if (s.ending) return;
    if (what === 'add') addMarble(s);
    else if (what === 'undo') { if (undo(s)) { sound(s, 'away'); goTopIfHidden(s); } }
    else if (what === 'next') { s.page++; fillTray(s); sound(s, 'tick'); }
    else if (what === 'group') { if (s.group === b.dataset.group) s.page++; else { s.group = b.dataset.group; s.page = 0; } fillTray(s); sound(s, 'tick'); }
    else if (what === 'done') finale(s);
  }
  const remember = s => { s.past.push(JSON.stringify(s.W.save())); if (s.past.length > 40) s.past.shift(); };
  function undo(s) { if (!s.past.length) return false; s.W.load(JSON.parse(s.past.pop())); s.fresh = null; keep(s); return true; }
  const goTopIfHidden = s => { if (s.mode !== 'free' || s.cam > s.W.height()) goTop(s); };

  // places for the piece being dragged that are on the screen, best first
  function spots(s) {
    const d = s.drag, low = s.aim - 0.2, high = s.aim + s.vh; if (d.K.ground) return s.cam < 0 ? s.W.ground.map((g, c) => ({ c, y: -1, ground: g, score: 0 })) : [];
    const cx = atX(s, d.gx), cy = atY(s, d.gy);
    const left = s.aimX - 0.2, right = s.aimX + s.vw + 0.2;
    if (d.K.run) return s.W.places(d.kind, false, low, high).filter(a => a.y >= low - 0.6 && a.y + a.drop + 0.2 < high && a.c + 0.5 > left - 0.6 && a.c + d.K.w - 0.5 < right + 0.6).map(a => ({ ...a, far: Math.hypot(a.c + d.K.w / 2 - cx, (a.y + (a.drop + 0.5) / 2 - cy) * 0.9) + a.score })).sort((a, b) => a.far - b.far);
    return s.W.places(d.kind, d.f, low, high).filter(a => a.y >= low && a.y + d.K.h * 0.4 < high && a.c + d.K.w > left + 0.4 && a.c < right - 0.4 && (!a.swap || (Math.abs(cy - a.y - d.K.h / 2) < 0.24 && Math.abs(cx - a.c - d.K.w / 2) < 0.3)))
      .map(a => ({ ...a, far: Math.hypot(a.c + d.K.w / 2 - cx, (a.y + d.K.h / 2 - cy) * 0.9) + (a.swap ? -0.3 : a.score) })).sort((a, b) => a.far - b.far);
  }
  function choose(s) {
    const d = s.drag; d.look = false; d.best = null; if (!d.moved || d.x < s.trayW + 4) return;
    const all = spots(s); if (d.K.ground) { const c = clamp(Math.floor(atX(s, d.gx)), 0, COLS - 1); d.best = all.find(a => a.c === c) || null; } else if (all.length && (!d.p || all[0].far < 1.25)) d.best = all[0];
    if (d.best && !d.K.ground && d.best.f !== d.f) { d.f = d.best.f; } moveGhost(s);
  }
  function endDrag(s, drop) {
    const d = s.drag; if (!d) return; if (drop && d.moved) choose(s); s.drag = null; d.ghost.remove(); s.tray.classList.remove('mtBin'); if (!drop) return;
    if (!d.moved) { if (d.p) { remember(s); if (s.W.flip(d.p) !== false) { d.p.pop = { t: 0, turn: !d.K.run }; s.W.version++; sound(s, 'tock'); keep(s); } else { s.past.pop(); sound(s, 'tick'); } } else if (d.K.ground) ground(s, clamp(s.lastCol ?? 5, 0, COLS - 1), d.kind); else { const a = onTop(s, d.kind); if (a) { remember(s); place(s, d, a); } } return; }
    if (d.best && d.K.ground) { ground(s, d.best.c, d.kind); return; }
    if (d.best) { if (!d.p) remember(s); place(s, d, d.best); return; }
    if (d.p) { keep(s); sound(s, 'away'); say(s, 'off', 3); for (let i = 0; i < 12; i++) spark(s, atX(s, d.gx), atY(s, d.gy), d.K.col, 1.5); if (s.W.height() < s.cam + 0.5) goTop(s); }
  }
  function ground(s, c, kind) { remember(s); s.W.setGround(c, kind); s.W.ground[c].pop = { t: 0 }; s.W.version++; if (s.cam > LOW + 0.5) { s.mode = 'free'; s.aim = LOW; } snapFx(s, s.W.ground[c]); s.placed++; keep(s); }
  function snapFx(s, p) { sound(s, 'snap', 1); for (const [n, a, b] of p.K.run ? p.K.feet : [[0, 0, p.K.h]]) { const w = p.K.run ? 1 : p.K.w, c = p.K.run && p.f ? p.c + p.K.w - 1 - n : p.c + n; s.fx.push({ flash: true, c, y: p.y + a, w, h: b - a, t: 0, most: 0.32 }); for (const k of [0, w]) for (let i = 0; i < 4; i++) spark(s, c + k, Math.max(p.y + a, -1), '#fff7c2'); } }
  // where a tapped piece goes: on top of the piece that was put in last, or the tallest tower
  function onTop(s, kind) {
    const W = s.W, top = W.open.find(o => o.p.id === s.fresh) || W.open[0], x = top ? top.c : 5, y = top ? W.top(top.p) : 0;
    // a run: its low end goes there, and it comes from where there's a tower already, if it can, or else from the side with more room. So rail, piece, rail, piece goes back and forward across two towers
    if (KINDS[kind].run) { const all = W.places(kind), good = all.filter(a => a.b === x && a.hang <= 0.01 && Math.abs(a.y - y) < 0.01).map(a => ({ ...a, score: a.score - (W.cols[a.a].length ? 1 : 0) + Math.abs(a.a - COLS / 2) * 0.05 })); return (good.length ? good : all).sort((a, b) => a.score - b.score)[0]; }
    return W.places(kind, false, y - 0.1, y + 0.1).filter(a => !a.swap && Math.abs(a.y - y) < 0.01 && a.c <= x && x < a.c + KINDS[kind].w).sort((a, b) => a.score - b.score || Math.abs(a.c + KINDS[kind].w / 2 - COLS / 2) - Math.abs(b.c + KINDS[kind].w / 2 - COLS / 2))[0] || W.places(kind, false).filter(a => !a.swap).sort((a, b) => b.y - a.y)[0];
  }
  function place(s, d, a) {
    if (s.W.pieces.length >= MOST_PIECES) return; const was = s.W.height(), p = s.W.put(d.kind, a, d.p ? d.p.id : undefined), from = d.moved ? { x: atX(s, d.gx) - (p.c + p.K.w / 2), y: atY(s, d.gy) - (p.y + p.K.h / 2) } : { x: 0, y: 0.7 };
    p.pop = { t: 0, from, land: () => snapFx(s, p) }; s.W.version++; s.fresh = p.id; s.placed++; s.lastCol = s.W.main(p); keep(s);
    if (s.mode !== 'free' || p.y + p.K.h > s.cam + s.vh * 0.55 || p.y < s.cam) { if (p.y + p.K.h >= s.W.height() - 0.01 || s.mode !== 'free') goTop(s); }
    const band = bandOf(s.W.height()); if (band > s.band && s.W.height() > was) { s.band = band; say(s, 'higher'); } else if ((s.said['put' + d.kind] || -99) < s.clock - 30) { s.said['put' + d.kind] = s.clock; say(s, KINDS[d.kind].line, 0.8); }
  }
  // tops take turns, starting with the piece that has just been put in
  function addMarble(s) {
    const open = s.W.open; let top = open.find(o => o.p.id === s.fresh); if (!top && open.length) top = open[s.turn++ % open.length]; s.fresh = null;
    const c = top ? top.c : 5, m = s.W.add(c, s.colour++ % BALLS.length); s.added++; s.follow = m; s.mode = 'follow'; s.homeFor = s.stuckFor = 0; if (!s.drag) { s.aim = m.y - s.vh * 0.5; showX(s, m.x, 1.6); clampCam(s); }
    sound(s, 'pop', 0.8); say(s, 'go', s.added === 1 ? 0 : 9);
  }
  function startAgain(s) { remember(s); for (const p of s.W.pieces) for (let i = 0; i < 3; i++) if (Math.abs(p.y - s.cam - s.vh / 2) < s.vh) spark(s, p.c + Math.random() * p.K.w, p.y + Math.random() * p.K.h, p.K.col, 2); s.W.load({ ...STARTER, p: STARTER.p.map(([k, c, y, f, , d]) => [k, c, y, f, s.W.nextId++, d]) }); s.band = 0; s.fresh = null; sound(s, 'away'); goTop(s); keep(s); }

  /* ---------- the end: marbles down the whole tower at once, the view going down with them, then all the bells ---------- */
  function finale(s) {
    if (s.ending) return; letGo(s); s.ending = { at: s.clock, drops: 0, stage: 0 }; s.wrap.classList.add('mtEnd'); say(s, 'shower'); keep(s); s.W.patience = 1.2; goTop(s);
  }
  function finaleTick(s) {
    const E = s.ending, W = s.W, t = s.clock - E.at; if (!E.list) { const all = [...W.pieces].sort((a, b) => W.top(b) - W.top(a)), step = Math.max(1, all.length / 14); E.list = Array.from({ length: Math.min(14, all.length) }, (_, i) => all[Math.floor(i * step)]); }
    if (!E.stage && t > 1.1) { E.stage = 1; s.mode = 'pan'; { const used = W.used.flatMap((on, c) => on ? [c] : []); if (used.length) { s.aimX = (used[0] + used[used.length - 1] + 1 - s.vw) / 2; clampCam(s); } } s.pan = { from: s.cam, at: s.clock, secs: clamp(1.5 + W.height() * 0.45, 2.5, 9) }; }
    if (E.drops < 20 && t > 0.3 + E.drops * 0.22) { const i = E.drops++, p = i < E.list.length ? E.list[i] : null, top = W.open[i % Math.max(1, W.open.length)]; if (p) W.add(W.main(p), s.colour++ % 8, p); else W.add(top ? top.c : rnd(COLS), s.colour++ % 8); }
    // and a second lot near the ground as the view gets there, as the first ones are still on their way down a tall tower
    const near0 = E.stage === 1 ? t - s.pan.secs - 0.3 : -1; if (near0 > (E.more || 0) * 0.2 && (E.more || 0) < 14) { const low = W.pieces.filter(p => p.y < s.vh - 1.5), i = E.more = (E.more || 0) + 1, p = low[(i * 3) % Math.max(1, low.length)]; if (p) W.add(W.main(p), s.colour++ % 8, p); }
    if (E.stage === 1 && t > 1.1 + s.pan.secs + 3.4 && (W.ms.every(W.resting) || t > 1.1 + s.pan.secs + 6)) {
      E.stage = 2; E.bells = s.clock; say(s, 'end'); W.ground.forEach(g => { if (g.K.id === 'bigbell') { g.st.ring = 1; g.st.t = 0; } if (g.K.id === 'xylo') g.st.lit = [1, 1, 1, 1]; }); s.ring = 0;
    }
    if (E.stage === 2) { const u = s.clock - E.bells; if (s.ring < 8 && u > s.ring * 0.16) { const i = s.ring++; sound(s, i % 4 ? 'bar' : 'bigbell', 0.9, i % 4 ? [0, 2, 4, 5, 2, 4, 5, 7][i] : 0); for (let k = 0; k < 7; k++) spark(s, s.camX + Math.random() * s.vw, Math.random() * (s.vh - 1.4), BARS[(i + k) % 8], 2); }
      if (u > 2.6 && (!s.talking || u > 6)) { const o = s.o, result = { tries: 1, pieces: W.pieces.length, marbles: s.added }; stop(); if (o.onDone) o.onDone(result); return true; } }
    return false;
  }

  const mark = (s, q, name, on) => { const key = q + name; if (s.said[key] !== on) { s.said[key] = on; s.wrap.querySelector(q).classList.toggle(name, on); } };   // the page is only touched when something changes
  /* ---------- every frame ---------- */
  function frame(s, now) {
    if (!live(s)) return; s.raf = requestAnimationFrame(t => frame(s, t));
    if (!s.w || (s.tick = (s.tick || 0) + 1) % 20 === 0) { const seen = !!s.wrap.offsetParent; if (seen !== s.seen) { s.seen = seen; s.last = 0; if (seen && !s.w) layout(s); } }
    if (!s.seen && s.seen !== undefined || !s.w) return;
    const real = s.last ? (now - s.last) / 1000 : 0.016, dt = Math.min(0.066, real), began = performance.now(); s.last = now; s.clock += dt; s.played += Math.min(0.5, real);
    s.left += dt; let steps = 0; while (s.left >= STEP && steps++ < 9) { s.W.step(STEP); s.left -= STEP; } if (s.left > STEP) s.left = 0;
    for (const p of s.presses.values()) if (p.b && p.b.dataset.act === 'again' && !p.used) { const k = (s.clock - p.at) / 1.6; p.b.style.setProperty('--held', clamp(k, 0, 1) * 100 + '%'); if (k >= 1) { p.used = true; p.b.style.removeProperty('--held'); startAgain(s); } }
    if (s.drag && (s.drag.look || s.drag.moved && s.tick % 6 === 0)) { choose(s); moveGhost(s); }
    look(s, dt); const W = s.W;
    // the sound of rolling: short soft pieces, as loud as the fastest marble in view
    if (now > s.rollAt) { let fast = 0; for (const m of W.ms) if (!m.l.g.air && !W.resting(m) && m.held === 0 && m.y > s.cam && m.y < s.cam + s.vh) fast = Math.max(fast, m.v); if (fast > 0.35) sound(s, 'roll', fast * 0.4); s.rollAt = now + 300; }
    if (!s.ending && s.o.playMs) { if (!s.canEnd && s.played > Math.min(20, s.o.playMs / 4000) && s.added) { s.canEnd = true; s.wrap.querySelector('.mtDone').hidden = false; } if (s.played * 1000 > s.o.playMs && !s.drag) finale(s); }
    if (s.tick % 15 === 0) { mark(s, '.mtUndo', 'mtOff', !s.past.length); mark(s, '.mtAdd', 'mtCall', !s.drag && s.clock - s.touched > 5 && W.ms.every(m => W.resting(m) || m.held > 2)); }
    // pictures and sounds, one at a time, before they're needed
    if (s.tick % 4 === 0 && s.toHear.length) readyNow(...made(...s.toHear.shift())); else if (s.tick % 4 === 2) { s.toMake = s.toMake || [...Object.values(KINDS), ...Object.values(FINISH)]; const K = s.toMake.shift(); if (K) pics(s, K); }
    // late frames for a couple of seconds, once it has settled in: fewer dots from now on
    if (s.clock > 4) { s.late = real > 0.027 ? s.late + 1 : Math.max(0, s.late - 0.5); if (s.late > 50 && s.quality < 2 && !s.drag) { s.quality++; s.late = -60; s.pics.clear(); s.toMake = null; sharpness(s); s.ball = ballPics(s.px); origin(s); } }
    if (s.ending && finaleTick(s)) return;
    draw(s, dt); s.frames.push(performance.now() - began); if (s.frames.length > 600) s.frames.shift();
  }

  /* ---------- drawing a frame ---------- */
  const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  // sky and scenery for a part of the world. It stays where it is, so it's only ever drawn into the squares
  function scenery(v, c, x0, x1, y0, y1) {
    const u = v.u, X = x => toX(v, x), Y = y => toY(v, y), g = c.createLinearGradient(0, Y(y1), 0, Y(y0)); g.addColorStop(0, skyAt(y1)); g.addColorStop(0.5, skyAt((y0 + y1) / 2)); g.addColorStop(1, skyAt(y0)); c.fillStyle = g; c.fillRect(X(x0), Y(y1), (x1 - x0) * u, (y1 - y0) * u);
    const puff = (x, y) => { c.globalAlpha = 0.75; c.fillStyle = '#fff'; c.beginPath(); for (const [dx, dy, r] of [[-0.26, 0, 0.13], [-0.08, -0.08, 0.19], [0.14, -0.03, 0.16], [0.3, 0.02, 0.1]]) { c.moveTo(x + (dx + r) * u, y + dy * u); c.arc(x + dx * u, y + dy * u, r * u, 0, TAU); } c.fill(); c.globalAlpha = 1; };
    for (let i = Math.floor(x0) - 1; i <= x1 + 1; i++) for (let j = Math.max(0, Math.floor(y0) - 1); j <= y1 + 1; j++) {
      const a = hash(i, j), b = hash(i + 0.3, j + 7), x = X(i + b), y = Y(j + hash(j, i + 3)), kind = BANDS[bandOf(j + 0.01)][1];
      if (kind === 'bird' && a < 0.3) { c.beginPath(); c.moveTo(x - 0.13 * u, y - 0.03 * u); c.quadraticCurveTo(x - 0.05 * u, y - 0.07 * u, x, y); c.quadraticCurveTo(x + 0.05 * u, y - 0.07 * u, x + 0.13 * u, y - 0.03 * u); c.strokeStyle = '#47719c'; c.lineWidth = 0.025 * u; c.lineCap = 'round'; c.stroke(); }
      else if ((kind === 'bird' && a > 0.9) || (kind === 'cloud' && a < 0.3) || (kind === 'balloon' && a > 0.84) || (kind === 'sunset' && a < 0.16)) puff(x, y);
      else if (kind === 'balloon' && a < 0.12) { const col = BARS[(i + j + 80) % 8]; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 0.17 * u, 0.2 * u, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x, y, 0.06 * u, 0.2 * u, 0, 0, TAU); c.fill(); line(c, [[x - 0.1 * u, y + 0.16 * u], [x - 0.05 * u, y + 0.32 * u]], '#6b4a2b', 1.5); line(c, [[x + 0.1 * u, y + 0.16 * u], [x + 0.05 * u, y + 0.32 * u]], '#6b4a2b', 1.5); c.fillStyle = '#9c6b3f'; c.fillRect(x - 0.06 * u, y + 0.31 * u, 0.12 * u, 0.09 * u); }
      if (kind === 'star' || kind === 'moon' || (kind === 'sunset' && j > 25)) { for (let k = 0; k < 2; k++) { const sx = X(i + hash(j + k * 9, i)), sy = Y(j + hash(i, k * 5 + j)), r = (0.01 + hash(k + i, j) * 0.017) * u; c.globalAlpha = 0.9; c.fillStyle = '#fff8d6'; c.fillRect(sx - r, sy - r / 3, r * 2, r / 1.5); c.fillRect(sx - r / 3, sy - r, r / 1.5, r * 2); c.globalAlpha = 1; } }
      if (kind === 'star' && a > 0.975) { const col = BARS[(i + j + 80) % 8]; disc(c, x, y, 0.17 * u, col); c.strokeStyle = tint(col, 0.5); c.lineWidth = 0.035 * u; c.beginPath(); c.ellipse(x, y, 0.3 * u, 0.08 * u, -0.3, 0, TAU); c.stroke(); }
    }
    if (y1 > 33 && y0 < 35) { const x = X(8.6), y = Y(34); disc(c, x, y, 0.5 * u, '#fff4c4'); disc(c, x + 0.15 * u, y - 0.1 * u, 0.09 * u, '#efdf9d'); disc(c, x - 0.17 * u, y + 0.14 * u, 0.12 * u, '#efdf9d'); }
    if (y0 < 4) {   // trees behind, hills and the ground
      const y = Y(0); c.fillStyle = '#b4e0a6'; c.beginPath(); for (let k = -1; k < 6; k++) c.ellipse(X(k * 3.4), y + 0.1 * u, 2.5 * u, (0.7 + hash(k, 2) * 0.5) * u, 0, 0, TAU); c.fill();
      for (let i = -3; i < 15; i++) { const x = X(i * 1.15 + hash(i, 1) * 0.5), r = (0.26 + hash(i, 3) * 0.24) * u; c.fillStyle = '#b39a80'; c.fillRect(x - 0.04 * u, y - r * 2.1, 0.08 * u, r * 2.1); disc(c, x, y - r * 2.4, r, '#93cf96'); disc(c, x - r * 0.25, y - r * 2.65, r * 0.55, '#a8dba6'); }
      c.fillStyle = '#8a6242'; c.fillRect(X(x0), y, (x1 - x0) * u, Y(y0) - y + 2); for (let i = Math.floor(x0) * 3; i < x1 * 3; i++) disc(c, X(i / 3 + hash(i, 8) * 0.3), y + (0.25 + hash(i, 9) * 0.75) * u, (0.02 + hash(i, 5) * 0.03) * u, '#a77c58');
      c.fillStyle = '#5cb450'; c.fillRect(X(x0), y - 2, (x1 - x0) * u, 0.1 * u); c.beginPath(); for (let k = Math.floor(x0 * 6) - 1; k < x1 * 6 + 1; k++) { const x = X(k / 6); c.moveTo(x, y + 0.08 * u); c.lineTo(x + 0.05 * u, y + 0.15 * u); c.lineTo(x + 0.11 * u, y + 0.08 * u); } c.fill();
    }
  }
  // draw in a piece's own blocks, from its top left corner (mirrored if it's turned round)
  function within(v, c, p, draw) {
    const u = v.u, K = p.K; let dx = 0, dy = 0, sx = 1, sy = 1; if (p.pop) { const q = p.pop, k = q.t / 0.2; if (q.from) { const e = 1 - Math.min(1, k) ** 2; dx = q.from.x * e; dy = q.from.y * e; if (k > 1) { const b = Math.sin((k - 1) * 7) * Math.max(0, 1 - (k - 1) / 1.4) * 0.05; sy = 1 - b; sx = 1 + b * 0.6; } } else if (q.turn) { sx = Math.max(0.08, Math.abs(Math.cos(Math.min(1, k) * Math.PI))); } else sx = sy = 1 + 0.06 * Math.sin(Math.min(1, k) * Math.PI); }
    c.save(); c.translate(toX(v, p.c + K.w / 2 + dx), toY(v, p.y + dy)); c.scale(u * sx * (p.f ? -1 : 1), u * sy); c.translate(-K.w / 2, -K.h); draw(c); c.restore();
  }
  function ball(v, c, m) {
    const b = v.ball, far = m.l.g.hide && m.z ? 1 + m.z * 0.22 : 1, k = b.size / v.dots * far, x = toX(v, m.x), y = toY(v, m.y); if (y < -k || y > v.h + k || x < -k || x > v.w + k) return;
    const i = ((Math.round(m.turn / TAU * b.turns) % b.turns) + b.turns) % b.turns; c.drawImage(b.strips[m.colour], i * b.size, 0, b.size, b.size, x - k / 2, y - k / 2, k, k);
  }
  function glass(v, c, x, top, bottom) {
    const X = toX(v, x), u = v.u, y0 = Math.max(-20, toY(v, top)), y1 = Math.min(v.h + 20, toY(v, bottom)), w = 0.125 * u; if (y1 <= y0) return;
    c.fillStyle = 'rgba(235,248,255,.6)'; c.fillRect(X - w, y0, w * 2, y1 - y0); c.fillStyle = 'rgba(70,110,150,.16)'; c.fillRect(X + w * 0.35, y0, w * 0.65, y1 - y0);
    c.fillStyle = 'rgba(70,100,130,.75)'; c.fillRect(X - w - 1, y0, 3, y1 - y0); c.fillRect(X + w - 2, y0, 3, y1 - y0); c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(X - w * 0.68, y0, w * 0.22, y1 - y0);
    c.fillStyle = '#9aa7b4'; for (let y = Math.ceil(bottom * 2) / 2; y <= top + 0.01; y += 0.5) { const yy = toY(v, y); if (yy > -10 && yy < v.h + 10) { c.beginPath(); c.roundRect(X - w - 4, yy - 4, w * 2 + 8, 8, 4); c.fill(); } }
  }
  const post = (v, c, q) => { const u = v.u, x = toX(v, q.c + 0.5), a = Math.max(-9, toY(v, q.y + q.h)), b = Math.min(v.h + 9, toY(v, q.y)); c.fillStyle = '#a98a68'; c.fillRect(x - 0.06 * u, a, 0.12 * u, b - a); c.fillStyle = '#cdb08c'; c.fillRect(x - 0.06 * u, a, 0.045 * u, b - a); };
  // one piece with the marbles in it. Runs leave out their marbles, which go in front of everything
  function drawPiece(v, c, p) {
    const q = pics(v, p.K), A = ART[p.K.id] || {}; within(v, c, p, c => { c.drawImage(q.back, 0, 0, p.K.w, p.K.h); if (A.parts) A.parts(c, p, p.K); }); if (p.K.run) return;
    const mine = []; for (const name in p.lanes) for (const m of p.lanes[name].ms) mine.push(m);
    if (q.mid) { for (const m of mine) if (m.z < 0) ball(v, c, m); within(v, c, p, c => c.drawImage(q.mid, 0, 0, p.K.w, p.K.h)); for (const m of mine) if (m.z >= 0) ball(v, c, m); } else { if (mine.length > 1) mine.sort((a, b) => a.z - b.z); for (const m of mine) ball(v, c, m); }
    within(v, c, p, c => { if (A.over) A.over(c, p, p.K); c.drawImage(q.front, 0, 0, p.K.w, p.K.h); });
  }

  /* ---------- the cached squares ----------  The sky, the tubes and every piece where nothing is moving are drawn once into squares of SQ blocks, and a frame
     only puts the squares on the screen, then draws the pieces that are awake, and the marbles. A square is drawn again when what's in it changes (its list, sum),
     at most one each frame: until then the pieces in it are drawn one by one. A piece that goes to sleep is drawn once more into its squares (settle) */
  const SQ = 2, MOST_SQUARES = 60;
  function plan(s) {
    const W = s.W; s.planned = W.version; const add = (x0, y0, x1, y1, key, draw, p) => list.push({ x0, y0, x1, y1, key, draw, p }), list = s.list = [];
    for (const q of W.posts) add(q.c, q.y, q.c + 1, q.y + q.h, 'p' + [q.c, q.y, q.h], (v, c) => post(v, c, q)); for (const t of W.tubes) add(t.c, t.y, t.c + 1, t.y + t.K.h, 't' + [t.c, t.y, t.K.h], (v, c) => glass(v, c, t.c + 0.5, t.y + t.K.h, t.y));
    const piece = p => { if (!p.pop) add(p.c, p.y, p.c + p.K.w, p.y + p.K.h, [p.K.id, p.c, p.y, p.f, p.split, p.K.drop].join(), (v, c) => drawPiece(v, c, p), p); };
    s.shown = W.pieces.filter(p => !p.K.run).concat(W.ground.filter((g, c) => g.chosen || W.used[c] || g.lanes.a.ms.length || g.lanes.t.ms.length)); s.runs = W.pieces.filter(p => p.K.run); s.shown.forEach(piece); s.runs.forEach(piece);
    for (const q of s.chunks.values()) q.stale = q.stale || q.sum !== sum(s, q);
  }
  const inside = (q, a) => a.x0 < (q.i + 1) * SQ + 0.05 && a.x1 > q.i * SQ - 0.05 && a.y0 < (q.j + 1) * SQ + 0.05 && a.y1 > q.j * SQ - 0.05;
  const sum = (s, q) => s.list.filter(a => inside(q, a)).map(a => a.key).join(' ');
  function bake(s, q, only) {
    const c = q.c, v = q.v; c.setTransform(s.dots, 0, 0, s.dots, 0, 0); c.save(); if (only) { c.beginPath(); c.rect(toX(v, only.c), toY(v, only.y + only.K.h), only.K.w * v.u, only.K.h * v.u); c.clip(); } else { q.stale = false; q.sum = sum(s, q); }
    if (!only) scenery(v, c, q.i * SQ, (q.i + 1) * SQ, q.j * SQ, (q.j + 1) * SQ); for (const a of s.list) if (inside(q, a) && (!only || (a.x0 < only.c + only.K.w && a.x1 > only.c && a.y0 < only.y + only.K.h && a.y1 > only.y))) a.draw(v, c); c.restore();
  }
  function square(s, i, j) { const t = document.createElement('canvas'); t.width = t.height = SQ * s.px; const size = SQ * s.u, v = Object.create(s); v.ox = -i * size; v.oy = (j + 1) * size; v.w = v.h = size; const q = { t, c: t.getContext('2d', { alpha: false }), v, i, j }; s.chunks.set(i + ',' + j, q); bake(s, q); return q; }
  function draw(s, dt) {
    const c = s.c, W = s.W, u = s.u, px = s.px, low = s.cam, high = s.cam + s.vh, x0 = atX(s, s.ending ? 0 : s.trayW), x1 = atX(s, s.w); let left = s.planned === undefined ? 99 : s.late < -40 ? 3 : 1;   // all of them at the start, a few a frame just after the sharpness changed
    for (const p of s.popping || []) { const q = p.pop; if (!q) continue; q.t += dt; if (q.land && q.t >= 0.2) { q.land(); q.land = null; } if (q.t > 0.55) { p.pop = null; p.awake = Math.max(p.awake, 0.2); W.version++; } }
    if (s.planned !== W.version || W.ground.some((g, i) => g.lanes.a.ms.length && !g.chosen && !W.used[i] && !s.shown.includes(g))) { plan(s); s.popping = [...W.pieces, ...W.ground].filter(p => p.pop); }
    c.setTransform(1, 0, 0, 1, 0, 0); const OX = Math.round(s.ox * s.dots), OY = Math.round(s.oy * s.dots), bad = [], i0 = Math.floor(x0 / SQ), i1 = Math.floor(x1 / SQ), j0 = Math.floor(low / SQ), j1 = Math.floor(high / SQ);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const key = i + ',' + j; let q = s.chunks.get(key); if (q && !q.stale) { s.chunks.delete(key); s.chunks.set(key, q); } else if (left > 0) { left--; if (q) bake(s, q); else q = square(s, i, j); } else bad.push({ i, j });
      if (q) c.drawImage(q.t, OX + i * SQ * px, OY - (j + 1) * SQ * px); else { c.fillStyle = skyAt((j + 0.5) * SQ); c.fillRect(OX + i * SQ * px, OY - (j + 1) * SQ * px, SQ * px, SQ * px); }
    }
    if (left === 1 && s.tick % 2 === 0) for (const [i, j] of Array.from({ length: i1 - i0 + 1 }, (_, k) => [i0 + k, s.aim > s.cam + 0.01 ? j1 + 1 : j0 - 1]).concat([[i0 - 1, j0], [i1 + 1, j0], [i0 - 1, j1], [i1 + 1, j1]])) if (j >= -1 && !s.chunks.has(i + ',' + j)) { square(s, i, j); break; }   // nothing to do: get one ready that's just out of sight
    for (const [key] of s.chunks) { if (s.chunks.size <= MOST_SQUARES) break; drop(s, key); }
    c.setTransform(s.dots, 0, 0, s.dots, 0, 0); c.imageSmoothingQuality = 'low';
    const onView = p => p.y < high + 0.8 && p.y + p.K.h > low - 0.8 && p.c < x1 + 0.5 && p.c + p.K.w > x0 - 0.5, unready = p => bad.length && bad.some(q => inside(q, { x0: p.c, x1: p.c + p.K.w, y0: p.y, y1: p.y + p.K.h }));
    for (const m of W.ms) if (m.l.p.K.tube) ball(s, c, m);
    const awake = []; let settles = 1;
    for (const p of s.shown) {
      if (!p.awake && p.lit && !p.pop && settles > 0) { settles--; p.lit = false; for (const q of s.chunks.values()) if (!q.stale && inside(q, { x0: p.c, x1: p.c + p.K.w, y0: p.y, y1: p.y + p.K.h })) { if (q.i >= i0 && q.i <= i1 && q.j >= j0 && q.j <= j1) bake(s, q, p); else q.stale = true; } }
      if (p.awake) p.lit = true; if (!onView(p)) continue; if (p.lit || p.pop || unready(p)) { drawPiece(s, c, p); awake.push(p); }
    }
    for (const r of s.runs) { if (!onView(r)) continue; if (r.pop || unready(r)) { drawPiece(s, c, r); continue; }   // a run passes in front of the pieces that have just been drawn
      for (const p of awake) if (p.c < r.c + r.K.w && p.c + p.K.w > r.c && p.y < r.y + r.K.h && p.y + p.K.h > r.y) { c.save(); c.beginPath(); c.rect(toX(s, p.c) - 2, toY(s, p.y + p.K.h) - 2, p.K.w * u + 4, p.K.h * u + 4); c.clip(); drawPiece(s, c, r); c.restore(); } }
    for (const m of W.ms) if (m.l.p.K.run) { ball(s, c, m); if (m.l.p.K.run === 'tube' && m.l.name === 'r') { c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(toX(s, m.x), toY(s, m.y), R * u, 0, TAU); c.fill(); } }
    hints(s, c); if (!s.ending) heights(s, c);
  }
  // where the piece will go: its own picture, faint, in a glowing frame (one round each end of a run). With nothing in the hand, a gentle glow on top of the tower
  function hints(s, c) {
    const W = s.W, u = s.u, d = s.drag, beat = 0.5 + 0.5 * Math.sin(s.clock * 5);
    if (d && d.moved && d.best) {
      const a = d.best, K = d.K.run ? kindOf(d.kind, a.drop) : d.K, feet = K.run ? K.feet.map(([n, lo, hi]) => [a.c + (a.f ? K.w - 1 - n : n), a.y + lo, 1, hi - lo]) : [[a.c, a.y, K.w, K.h]];
      if (K.run && a.hang > 0.01) glass(s, c, a.b + 0.5, a.y, a.y - a.hang); if (K.run && a.lift > 0.01) post(s, c, { c: a.a, y: a.y + a.drop - a.lift, h: a.lift });
      c.globalAlpha = K.run ? 0.75 : 0.5; within(s, c, { K, c: a.c, y: a.y, f: a.f }, c => c.drawImage(pics(s, K).back, 0, 0, K.w, K.h)); c.globalAlpha = 1;
      for (const [x, y, w, h] of feet) { c.fillStyle = `rgba(255,240,110,${0.18 + beat * 0.2})`; c.beginPath(); c.roundRect(toX(s, x), toY(s, y + h), w * u, h * u, 0.09 * u); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 9 + beat * 5; c.stroke(); c.strokeStyle = '#ffc400'; c.lineWidth = 5 + beat * 3; c.stroke(); }
    } else if (!s.ending && !d && s.clock - s.touched > 1.5 && s.mode !== 'follow') { const top = topNow(s), x = toX(s, top ? top.c : 5), y = toY(s, (top ? W.top(top.p) : 0) + 0.9); c.globalAlpha = 0.35 + beat * 0.4; c.strokeStyle = '#fff'; c.lineWidth = 5; c.setLineDash([14, 12]); c.beginPath(); c.roundRect(x + 0.08 * u, y, 0.84 * u, 0.82 * u, 0.12 * u); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.beginPath(); const ay = y + (0.28 + beat * 0.08) * u; c.moveTo(x + 0.36 * u, ay); c.lineTo(x + 0.64 * u, ay); c.lineTo(x + 0.5 * u, ay + 0.2 * u); c.fill(); c.globalAlpha = 1; }
    const dt = Math.min(0.05, s.clock - (s.fxAt || 0)); s.fxAt = s.clock; if (!s.fx.length) return;
    for (const f of s.fx) { f.t += dt; const k = f.t / f.most; if (k >= 1) continue; if (f.flash) { c.globalAlpha = (1 - k) * 0.85; c.strokeStyle = '#fff'; c.lineWidth = 4 + 14 * (1 - k); c.beginPath(); const g = k * 0.1 * u; c.roundRect(toX(s, f.c) - g, toY(s, f.y + f.h) - g, f.w * u + g * 2, f.h * u + g * 2, 0.1 * u); c.stroke(); c.globalAlpha = (1 - k) * 0.35; c.fillStyle = '#fff'; c.fill(); } else { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 4 * dt; c.globalAlpha = 1 - k; disc(c, toX(s, f.x), toY(s, f.y), 0.035 * u * (1 - k * 0.5), f.colour); } } c.globalAlpha = 1; s.fx = s.fx.filter(f => f.t < f.most);
  }
  // the little picture of how high it is: the sky from the ground up, the tower, and what the screen is showing
  function heights(s, c) {
    const { x, y, w, h } = s.strip, tall = s.W.height(), top = s.stripTop = Math.max(12, tall * 1.18 + 2), at = v => y + h - (v - LOW) / (top - LOW) * h; if (h < 60) return;
    if (!s.stripSky || s.stripSky.tall !== tall) { const t = document.createElement('canvas'), d = s.dpr; t.width = Math.ceil((w + 4) * d); t.height = Math.ceil((h + 4) * d); const k = t.getContext('2d'); k.scale(d, d); k.translate(2 - x, 2 - y); stripPicture(k, s.strip, tall, top, at); s.stripSky = { tall, t }; }
    c.drawImage(s.stripSky.t, x - 2, y - 2, w + 4, h + 4);
    const a = clamp(at(s.cam + s.vh), y, y + h - 14), b = clamp(at(s.cam), a + 14, y + h); c.strokeStyle = '#ffc400'; c.lineWidth = 5; c.beginPath(); c.roundRect(x - 5, a, w + 10, b - a, 9); c.stroke();
  }
  function stripPicture(c, { x, y, w, h }, tall, top, at) {
    const g = c.createLinearGradient(0, y + h, 0, y); for (const [v, col] of SKY) if (v <= top) g.addColorStop(clamp((v - LOW) / (top - LOW), 0, 1), `rgb(${col.join()})`); g.addColorStop(1, skyAt(top));
    c.beginPath(); c.roundRect(x, y, w, h, 15); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.fillStyle = '#5cb450'; c.fillRect(x, at(0), w, h);
    for (const [v, kind] of [[1.2, 'tree'], [5.5, 'bird'], [11, 'cloud'], [18, 'balloon'], [34, 'moon'], [46, 'star'], [70, 'planet'], [110, 'star'], [150, 'planet']]) if (v < top) { const Y = at(v), X = x + w / 2; if (kind === 'tree') { c.fillStyle = '#8a5a34'; c.fillRect(X - 1.5, Y, 3, 8); disc(c, X, Y - 2, 6, '#3d9a4b'); } else if (kind === 'bird') line(c, [[X - 7, Y - 3], [X, Y + 1], [X + 7, Y - 3]], '#2e567e', 2.5); else if (kind === 'cloud') { disc(c, X - 5, Y, 5, '#fff'); disc(c, X + 2, Y - 2, 6, '#fff'); disc(c, X + 8, Y + 1, 4, '#fff'); } else if (kind === 'balloon') { disc(c, X, Y - 2, 6.5, RED); c.fillStyle = '#7a4f2b'; c.fillRect(X - 2, Y + 7, 4, 4); } else if (kind === 'moon') { disc(c, X, Y, 8, '#fff4c4'); disc(c, X + 4, Y - 3, 6.5, 'rgb(75,60,130)'); } else if (kind === 'planet') { disc(c, X, Y, 6, '#ffb02e'); line(c, [[X - 10, Y + 3], [X + 10, Y - 3]], '#ffe9b0', 2); } else { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.5 : 8; p.push([X + Math.cos(a) * r, Y + Math.sin(a) * r]); } shape(c, p, '#ffe14d'); } }
    c.fillStyle = 'rgba(229,53,45,.9)'; c.fillRect(x, at(tall), 7, at(0) - at(tall)); c.restore();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, h, 15); c.stroke();
  }

  window.MarbleTower = { start, stop, pause, resume, reset, LINES, _st: () => st, _lab: { COLS, kindOf, DROPS, RUNS, KINDS, FINISH, GROUPS, SETS, makeWorld, D, R, toX, toY, finale, onTop, picture, pics } };
})();
