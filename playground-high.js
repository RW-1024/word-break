/* More equipment for "Play at the playground" (playground.js): a trampoline, a flying fox and a climbing net.
   Each is a factory(kit, at). kit: playground.js's own functions (moving a kid, saying a line, sounds). at: { x, y, s }, the middle
   of the thing, the ground under it, and its size (1 in the foreground, smaller behind), in the scene's units.
   - Trampoline: up to three side by side, each bouncing higher and higher, with a twirl or a star jump now and then.
   - Flying fox: up the ladder to the platform, hold the handle, whizz along the rope, swing at the end, drop off and go home.
     The handle trundles back for whoever's next. Put on the platform or the rope, they go from there.
   - Climbing net: hand over hand up one side, sit at the top and wave, and down the other. Put part way, they carry on from there.
   Whatever a pose needs to know is kept on the kid, in k.hold: hands (two places in the scene that they're holding), wave, lift.
   Waiting is done with kit.tween, so it stops by itself when the kid's picked up or the game stops. */
(() => {
  const nothing = () => {};
  const smooth = u => u * u * (3 - 2 * u), part = (u, from, to) => Math.max(0, Math.min(1, (u - from) / (to - from))), mix = (a, b, u) => a + (b - a) * u;
  const n1 = v => v.toFixed(1);
  const sizeOf = k => k.size || 1;
  const shoulderX = c => c.half - 1.5;

  /* ---------- poses ---------- */
  // a place in the scene, as the kid's own drawing measures it
  function onKid(k, [x, y]) {
    const r = -k.rot * Math.PI / 180, dx = x - k.x, dy = y - k.y, z = sizeOf(k);
    return [(dx * Math.cos(r) - dy * Math.sin(r)) / z * (k.face < 0 ? -1 : 1), (dx * Math.sin(r) + dy * Math.cos(r)) / z];
  }
  // an arm from the shoulder to the hand: the elbow sticks out a little when the hand's close, and always clear of the head
  function arm(c, side, x, y, shoulder = -c.shoulder) {
    const sx = side * shoulderX(c), long = c.arm * 1.12, away = Math.hypot(x - sx, y - shoulder), out = Math.min(4, Math.sqrt(Math.max(0, long * long - away * away)) / 2);
    const ex = (sx + x) / 2 + side * (out + 1.5), ey = (shoulder + y) / 2 + out / 2;
    return [x, y, y < -c.head ? side * Math.max(c.r + 3, side * ex) : ex, ey];
  }
  const holding = (k, shoulder) => {
    const at = k.hold.hands.map(p => onKid(k, p)).sort((a, b) => a[0] - b[0]);   // left then right, whichever way they face
    return at.map(([x, y], i) => arm(k.c, i ? 1 : -1, x, y, shoulder));
  };
  // hands down by the sides, as playground.js draws them, in the scene: where a reach for something starts
  const handsDown = k => [-1, 1].map(side => [k.x + side * (k.c.half + 3.5) * sizeOf(k), k.y - (k.c.shoulder - k.c.arm) * sizeOf(k)]);
  const gripOn = { seated: false, legs: () => 0, hands: k => holding(k) };
  const zipHang = { seated: false, legs: k => k.hold.legs, hands: k => holding(k) };
  const topWave = {
    seated: true, legs: () => -12,
    hands(k) {
      const c = k.c, sh = c.bottom - 1 - c.shoulder, w = k.hold.wave, far = c.arm * 1.1;
      return [[-c.half - 4, 0, -c.half - 4, sh / 2], [c.half + far * (0.62 + 0.22 * w), sh - far * 0.95, c.half + far * 0.55, sh - 1]];
    },
  };
  // arms swing up from the sides as they fly: lift 0 is down, 1 is up over the head; star is straight out
  const bounce = {
    seated: false, legs: () => 0, spread: k => k.hold.star * 24,
    hands(k) {
      const c = k.c, turn = mix(14 + 136 * k.hold.lift, 112, k.hold.star) * Math.PI / 180, far = Math.max(13, c.arm * 1.15);
      return [-1, 1].map(side => arm(c, side, side * (shoulderX(c) + far * Math.sin(turn)), -c.shoulder + far * Math.cos(turn)));
    },
  };

  /* ---------- climbing, hand over hand ---------- */
  // up (or down) from rung to rung. way: { gap: between rungs, top: the highest a hand can go (in rungs), body(rung) -> { x, y, rot },
  // grip(rung, side) -> [x, y] }. At each step one hand goes two rungs on while the other holds, and the feet come up one.
  function climbing(k, way, from, u) {
    const up = way.to > from ? 1 : -1, low = Math.min(from, from + up), v = up > 0 ? u : 1 - u;
    const reach = Math.max(1, Math.round((k.c.shoulder + 3) * sizeOf(k) / way.gap));   // rungs from their feet to their hands
    const rung = (n, i) => Math.min(way.top, n + reach + ((n + i) % 2 ? 0 : 1));
    Object.assign(k, way.body(low + smooth(part(v, 0.25, 1))));
    k.hold.hands = [0, 1].map(i => way.grip(mix(rung(low, i), rung(low + 1, i), smooth(part(v, 0, 0.7))), i ? 1 : -1));
  }
  // false if they were taken off it. wait() is asked before each step
  async function climbAlong(kit, k, way, from, wait) {
    for (let n = from; n !== way.to; n += Math.sign(way.to - n)) {
      while (wait && wait(n)) if (!await kit.tween(k, 120, nothing)) return false;
      if (!await kit.tween(k, way.ms, u => climbing(k, way, n, u))) return false;
      way.at = n;
    }
    return true;
  }
  // from wherever they are on to the first rung, reaching for it
  function startClimb(kit, k, way, from, ms = 260) {
    const was = { x: k.x, y: k.y, rot: k.rot }, reachFrom = handsDown(k);
    k.face = 1; k.hold = { hands: reachFrom }; k.pose = 'gripOn';
    return kit.tween(k, ms, u => {
      climbing(k, way, from, 0);
      const to = { x: k.x, y: k.y, rot: k.rot }, e = smooth(u);
      for (const what in to) k[what] = mix(was[what], to[what], e);
      k.hold.hands = k.hold.hands.map((p, i) => [mix(reachFrom[i][0], p[0], e), mix(reachFrom[i][1], p[1], e)]);
    });
  }
  // stop whatever they were doing on it
  const letGo = k => { k.tok = null; k.ride = null; };
  // down on the ground at the end: stand a moment, then home
  async function finish(kit, k, off) {
    k.pose = 'stand'; k.rot = 0; k.face = 1; kit.place(k); kit.sfx('pop');
    if (!await kit.tween(k, 700, nothing)) return;
    off(k); kit.walkHome(k);
  }
  const inFront = (kit, old) => old && old.isConnected ? old : kit.front(kit.el('g', { 'pointer-events': 'none' })) || old;

  /* ---------- the trampoline ---------- */
  function trampoline(kit, at) {
    const { x: X, y: Y, s: S } = at, MAT = Y - 30 * S, RX = 55 * S, RY = 9.5 * S;
    const LINES = { trampoline: 'Trampoline!', boing: 'Boing!', high: 'So high!' };
    // three places. best: how high they get there, each a little different, so they're soon out of step
    const spots = [[-33, 40], [0, 46], [33, 43]].map(([dx, best]) => ({ x: X + dx * S, best: best * S, dip: 0, kid: null }));
    let belly, front, shades = [], drawn = '';
    const clear = () => { for (const p of spots) Object.assign(p, { kid: null, dip: 0 }); show(); };
    // the mat, hanging lower where someone's landing
    function show() {
      if (!belly) return;
      let d = `M${n1(X - RX + 6 * S)} ${n1(MAT)}`;
      for (let i = 1; i < 16; i++) {
        const x = X - RX + 6 * S + (2 * RX - 12 * S) * i / 16;
        const low = spots.reduce((sum, p) => sum + p.dip * smooth(Math.max(0, 1 - Math.abs(x - p.x) / (42 * S))), 0);
        d += `L${n1(x)} ${n1(MAT + RY * Math.sin(Math.PI * i / 16) + low * 1.5)}`;
      }
      d += `L${n1(X + RX - 6 * S)} ${n1(MAT)}Z`;
      if (d !== drawn) { belly.setAttribute('d', d); drawn = d; }
      spots.forEach((p, i) => {
        const rx = p.kid && p.kid.hold && p.kid.state === 'ride' ? n1((13 - 6 * p.up / p.best) * S) : '0';
        if (shades[i].rx !== rx) { shades[i].rx = rx; shades[i].el.setAttribute('rx', rx); }
      });
      const need = spots.some(p => p.kid) ? '' : 'none';
      if (front.style.display !== need) front.style.display = need;
    }
    const half = (rx, ry, way) => `M${n1(X - rx)} ${n1(MAT)} A${n1(rx)} ${n1(ry)} 0 0 ${way} ${n1(X + rx)} ${n1(MAT)}`;
    const pad = way => `<path d="${half(RX - 3 * S, RY - 1 * S, way)}" fill="none" stroke="#1e88e5" stroke-width="${7 * S}" stroke-linecap="round"/>
      <path d="${half(RX - 3 * S, RY - 2.5 * S, way)}" fill="none" stroke="#64b5f6" stroke-width="${2 * S}" stroke-linecap="round"/>`;
    return {
      name: LINES.trampoline, lines: LINES, poses: { bounce },
      box: { x0: X - RX - 8 * S, y0: MAT - 90 * S, x1: X + RX + 8 * S, y1: Y + 9 },
      draw(g) {
        const leg = (dx, y0, y1) => `M${n1(X + dx * S)} ${n1(y0)} V${n1(y1)}`;
        g.innerHTML = `<path d="${leg(-27, MAT, Y - 3 * S)} ${leg(27, MAT, Y - 3 * S)}" stroke="#78909c" stroke-width="${4 * S}" stroke-linecap="round"/>
          <path class="belly" fill="#37474f"/>
          <path d="${leg(-47, MAT + 4 * S, Y + 1)} ${leg(47, MAT + 4 * S, Y + 1)}" stroke="#546e7a" stroke-width="${5 * S}" stroke-linecap="round"/>
          <ellipse cx="${X}" cy="${MAT}" rx="${n1(RX - 3 * S)}" ry="${n1(RY - S)}" fill="#455a64"/>
          ${spots.map(p => `<ellipse class="shade" cx="${p.x}" cy="${n1(MAT + S)}" rx="0" ry="${n1(3 * S)}" fill="#263238"/>`).join('')}${pad(1)}${pad(0)}`;
        belly = g.querySelector('.belly'); shades = [...g.querySelectorAll('.shade')].map(e => ({ el: e, rx: '0' })); drawn = '';
        // the near edge again, in front of their feet
        front = inFront(kit, front); front.innerHTML = pad(0);
        clear();
      },
      reset() { for (const p of spots) if (p.kid) letGo(p.kid); clear(); },
      take(k) { for (const p of spots) if (p.kid === k) p.kid = null; },
      drop(k, p) {
        const b = this.box; if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) return false;
        const spot = spots.filter(q => !q.kid).sort((a, b) => Math.abs(p.x - a.x) - Math.abs(p.x - b.x))[0];
        if (!spot) return false;
        Object.assign(spot, { kid: k, t: 0, air: false, h: 3 * S, up: 0, jumps: 0, trick: '', proud: false });
        k.hold = { lift: 0, star: 0 };
        kit.getOn(k, () => ({ x: spot.x, y: MAT + S + spot.dip - spot.up, rot: 0, face: spot.face || 1 }), 'bounce');
        return true;
      },
      tick(t, dt) {
        if (!belly) return;
        for (const p of spots) {
          const k = p.kid;
          if (!k || k.state !== 'ride' || !k.ride || k.tok) { p.dip *= Math.max(0, 1 - dt / 90); if (p.dip < 0.05) p.dip = 0; continue; }
          p.t += dt; p.face = 1;
          const long = p.air ? 130 * Math.sqrt(p.h / S) : 250;   // a higher jump takes longer, as it should
          if (p.t >= long) {
            p.t -= long; p.air = !p.air;
            if (p.air) {
              p.jumps++; p.h = Math.min(p.best, p.h + 6.5 * S);
              const top = p.h >= p.best; p.trick = top && p.jumps % 3 === 0 ? (p.jumps % 2 ? 'twirl' : 'star') : '';
              if (top && !p.proud) { p.proud = true; kit.say(LINES.high); }
            } else if (p.jumps < 5) { kit.sfx('squeak'); if (p.jumps === 1 || p.jumps === 3) kit.say(LINES.boing); }
          }
          const u = Math.min(1, p.t / (p.air ? 130 * Math.sqrt(p.h / S) : 250)), arc = 4 * u * (1 - u);
          p.up = p.air ? p.h * arc : 0;
          p.dip = p.air ? p.dip * Math.max(0, 1 - dt / 60) : (2 + 6 * p.h / p.best) * S * Math.sin(Math.PI * u);
          const high = p.h / p.best;
          k.hold.lift = p.air ? high * smooth(Math.min(1, arc * 1.15)) : 0; k.hold.star = p.trick === 'star' && p.air ? smooth(part(arc, 0.25, 0.8)) : 0;
          if (p.trick === 'twirl' && p.air) { const c = Math.cos(smooth(part(u, 0.12, 0.88)) * Math.PI * 2); p.face = Math.sign(c || 1) * Math.max(0.14, Math.abs(c)); }
        }
        show();
      },
    };
  }

  /* ---------- the flying fox ---------- */
  function flyingFox(kit, at) {
    const { x: X, y: Y, s: S } = at, px = d => X + d * S, py = h => Y - h * S;
    const LINES = { flyingFox: 'Flying fox!', climb: 'Climb!', holdOn: 'Hold on!', wee: 'Wheee!' };
    const DECK = py(40), LADDER = px(-94), STAND = px(-64), RUNG = 10 * S, STRAP = 11 * S, GRIP = 12.5 * S;
    const ROPE = { x0: px(-82), y0: py(124), x1: px(106), y1: py(100) }, FROM = px(-62), TO = px(68);   // FROM, TO: as far as the handle goes
    const queue = [], jobs = new Map();
    let climber = null, rider = null, rope, handle, drawn = '';
    const car = { u: 0, turn: 0, load: 0 };   // u: how far along, 0 to 1; turn: its swing; load: how much weight's on it
    const wheel = () => { const x = mix(FROM, TO, car.u), v = (x - ROPE.x0) / (ROPE.x1 - ROPE.x0); return { x, y: mix(ROPE.y0, ROPE.y1, v) + Math.sin(Math.PI * v) * (3 + 4 * car.load) * S }; };
    const grips = () => { const w = wheel(); return [-1, 1].map(side => { const p = kit.rot(0, 0, side * GRIP, STRAP, car.turn); return [w.x + p.x, w.y + p.y]; }); };
    function show() {
      if (!handle) return;
      const w = wheel(), now = `translate(${n1(w.x)} ${n1(w.y)}) rotate(${n1(car.turn)})`;
      if (now === drawn) return;
      drawn = now; handle.setAttribute('transform', now);
      rope.setAttribute('d', `M${n1(ROPE.x0)} ${n1(ROPE.y0)} Q${n1((ROPE.x0 + w.x) / 2)} ${n1((ROPE.y0 + w.y) / 2 + S)} ${n1(w.x)} ${n1(w.y)} Q${n1((ROPE.x1 + w.x) / 2)} ${n1((ROPE.y1 + w.y) / 2 + S)} ${n1(ROPE.x1)} ${n1(ROPE.y1)}`);
    }
    // hanging from the handle: head just under it, feet wherever that leaves them
    function hang(k) {
      const w = wheel(), p = kit.rot(0, 0, 0, STRAP + (k.c.head + k.c.r + 3) * sizeOf(k), car.turn);
      k.x = w.x + p.x; k.y = w.y + p.y; k.rot = car.turn; k.hold.hands = grips();
    }
    const off = k => { jobs.delete(k); if (climber === k) climber = null; if (rider === k) rider = null; const i = queue.indexOf(k); if (i >= 0) queue.splice(i, 1); };
    // moves them on, unless they've been picked up or put somewhere else since
    const job = k => { const me = {}; jobs.set(k, me); return async going => await going && jobs.get(k) === me; };
    function lineUp() {
      if (!climber && queue.length) { const k = queue.shift(); climber = k; climb(k); }
      queue.forEach((k, i) => {
        k.state = 'queued'; k.pose = 'stand'; k.rot = 0;
        const left = px(-120 - i * 25), x = left < 30 ? px(-58 + i * 27) : left, still = job(k);   // no room beside the ladder: on the other side of the platform
        still(k.y < Y - 1 ? kit.fall(k, Y) : true).then(ok => ok && still(kit.walk(k, x, Y))).then(ok => { if (ok) { k.face = 1; kit.place(k); } });
      });
    }
    const ladder = { gap: RUNG, top: 6.4, ms: 340, to: 4, body: n => ({ x: LADDER, y: Y - n * RUNG, rot: 0 }), grip: (n, side) => [LADDER + side * 11 * S, Y - n * RUNG] };
    async function climb(k) {
      const ok = job(k); k.state = 'climb'; k.pose = 'stand'; k.rot = 0; kit.say(LINES.climb);
      if (k.y < Y - 1 && !await ok(kit.fall(k, Y))) return;
      if (!await ok(kit.walk(k, LADDER, Y))) return;
      if (!await ok(startClimb(kit, k, ladder, 0))) return;
      if (!await ok(climbAlong(kit, k, ladder, 0))) return;
      onDeck(k);
    }
    async function onDeck(k) {
      const ok = job(k); climber = k; k.state = 'climb'; k.pose = 'stand'; k.rot = 0;
      if (Math.abs(k.y - DECK) > 1 && !await ok(kit.move(k, kit.clamp(k.x, px(-80), STAND), DECK, 220))) return;
      if (!await ok(kit.walk(k, STAND, DECK))) return;
      k.face = 1; kit.place(k);
      while (rider || car.u > 0) if (!await ok(kit.tween(k, 120, nothing))) return;
      fly(k, 0);
    }
    async function fly(k, from) {
      const ok = job(k); rider = k; k.state = 'slide'; k.face = 1; kit.say(LINES.holdOn);
      const start = { x: k.x, y: k.y }, reach = handsDown(k), u0 = car.u;
      k.hold = { hands: reach, legs: 0 }; k.pose = 'zipHang';
      if (!await ok(kit.tween(k, 620, u => {   // reach up for it, then a little hop on
        car.u = mix(u0, from, smooth(part(u, 0, 0.5))); car.load = part(u, 0.6, 1);
        const e = smooth(part(u, 0.55, 1)), h = smooth(part(u, 0, 0.55)); hang(k);
        k.x = mix(start.x, k.x, e); k.y = mix(start.y, k.y, e);
        k.hold.hands = k.hold.hands.map((p, i) => [mix(reach[i][0], p[0], h), mix(reach[i][1], p[1], h)]); show();
      }))) return;
      if (climber === k) climber = null;
      lineUp(); kit.say(LINES.wee); kit.sfx('squeak');
      if (!await ok(kit.tween(k, 500 + 1700 * (1 - from), u => {
        car.u = mix(from, 1, u * u * (1.7 - 0.7 * u)); car.turn = 20 * smooth(part(u, 0, 0.45)); k.hold.legs = car.turn * 1.3; hang(k); show();
      }))) return;
      kit.sfx('pop');   // the stop: their legs swing through, and back, and settle
      if (!await ok(kit.tween(k, 1700, u => {
        const swing = Math.exp(-1.9 * u) * Math.cos(u * Math.PI * 4);
        car.u = 1 - 0.05 * Math.sin(Math.PI * Math.min(1, u * 2.5)); const calm = 1 - part(u, 0.6, 1); car.turn = 20 * swing * calm; k.hold.legs = 26 * swing * calm; hang(k); show();
      }))) return;
      rider = null;   // the handle's free to go back
      if (!await ok(kit.fall(k, Y))) return;
      finish(kit, k, off);
    }
    return {
      name: LINES.flyingFox, lines: LINES, poses: { gripOn, zipHang },
      box: { x0: px(-122), y0: py(136), x1: px(114), y1: Y + 9 },
      draw(g) {
        const line = (x0, h0, x1, h1) => `<line x1="${n1(px(x0))}" y1="${n1(py(h0))}" x2="${n1(px(x1))}" y2="${n1(py(h1))}"/>`;
        g.innerHTML = `<g stroke="#795548" stroke-width="${5 * S}" stroke-linecap="round">${line(-82, -2, -82, 128)}${line(-48, -2, -48, 38)}${line(106, -2, 106, 104)}${line(106, 84, 117, -2)}</g>
          <rect x="${n1(px(-86))}" y="${n1(DECK)}" width="${42 * S}" height="${6 * S}" rx="2" fill="#8d6e63"/>
          <path d="M${n1(px(-90))} ${n1(py(127))} L${n1(px(-82))} ${n1(py(137))} L${n1(px(-74))} ${n1(py(127))} Z" fill="#43a047"/>
          <g stroke="#546e7a" stroke-width="${4 * S}" stroke-linecap="round">${line(-105, -2, -105, 64)}${line(-83, -2, -83, 64)}${[10, 20, 30, 40].map(h => line(-105, h, -83, h)).join('')}</g>
          <path class="rope" fill="none" stroke="#455a64" stroke-width="${2.4 * S}" stroke-linecap="round"/>
          <path d="M${n1(px(82))} ${n1(py(108))} v${10 * S}" stroke="#e53935" stroke-width="${6 * S}" stroke-linecap="round"/>
          <g class="handle"><path d="M0 0 V${STRAP}" stroke="#37474f" stroke-width="${2.5 * S}"/><circle r="${4 * S}" fill="#fdd835" stroke="#37474f" stroke-width="${1.5 * S}"/>
          <path d="M${-GRIP - 3 * S} ${STRAP} H${GRIP + 3 * S}" stroke="#e53935" stroke-width="${4 * S}" stroke-linecap="round"/></g>`;
        rope = g.querySelector('.rope'); handle = g.querySelector('.handle'); drawn = ''; show();
      },
      reset() { for (const k of jobs.keys()) letGo(k); jobs.clear(); queue.length = 0; climber = rider = null; Object.assign(car, { u: 0, turn: 0, load: 0 }); show(); },
      take(k) { if (!jobs.has(k)) return; const waiting = queue.includes(k) || climber === k; off(k); if (waiting) lineUp(); },
      drop(k, p) {
        const b = this.box; if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) return false;
        k.pose = 'stand'; k.hold = null;
        const onRope = p.x > px(-44) && p.y < py(20);   // near enough to it, for a small child
        if (onRope && !rider) { fly(k, kit.clamp((p.x - FROM) / (TO - FROM), 0, 0.8)); return true; }
        if (!climber && !onRope && p.x > px(-84) && p.x < px(-40) && p.y < py(30)) { onDeck(k); return true; }
        job(k); queue.push(k); k.state = 'queued'; lineUp();
        return true;
      },
      tick(t, dt) {
        if (rider || (!car.u && !car.turn && !car.load)) return;
        car.u = Math.max(0, car.u - dt / 1900); car.load = Math.max(0, car.load - dt / 250);
        car.turn = car.u ? car.turn + (-7 + 3 * Math.sin(t / 110) - car.turn) * Math.min(1, dt / 200) : Math.abs(car.turn) < 0.3 ? 0 : car.turn * Math.max(0, 1 - dt / 150);
        show();
      },
    };
  }

  /* ---------- the climbing net ---------- */
  function climbingNet(kit, at) {
    const { x: X, y: Y, s: S } = at, HIGH = 95 * S, GAP = HIGH / 10, FOOT = 45 * S, TOP = 14 * S;   // ten rungs; half as wide as FOOT at the ground and TOP at the top
    const LINES = { climbingNet: 'Climbing net!', upupup: 'Up, up, up!', atTop: 'At the top!', down: 'Down!' };
    const SLOPE = Math.atan2(FOOT - TOP, HIGH) * 180 / Math.PI, edge = n => mix(FOOT, TOP, n / 10);
    const on = new Map(), line = [];   // who's on it, and how far over they are: 0 to 10 up, 10 to 20 down; and who's waiting at the bottom
    // one side of it. Their middle keeps the same way in from the edge, and they lean along it
    const side = (way, to) => ({ gap: GAP, top: 10, ms: 360, to, body: n => ({ x: X + way * (edge(n) - 13 * S), y: Y - n * GAP, rot: -way * SLOPE }), grip: (n, hand) => [X + way * (edge(n) - 13 * S) + hand * 11.5 * S, Y - n * GAP] });
    const highest = k => Math.floor((HIGH - k.c.bottom * sizeOf(k)) / GAP);   // the last rung for their feet, before they sit on the top
    const off = k => { on.delete(k); const i = line.indexOf(k); if (i >= 0) line.splice(i, 1); };
    // someone close ahead (or level, and there first): hold on and wait
    const behind = (k, far, gap) => { let before = true; for (const [other, o] of on) { if (other === k) before = false; else if ((o.far > far || (o.far === far && before)) && o.far - far < gap) return true; } return false; };
    const job = (k, far) => { const me = { far }; on.set(k, me); return { me, ok: async going => await going && on.get(k) === me }; };
    function lineUp() {
      while (line.length && !behind(null, -0.5, 8)) climb(line.shift());
      line.forEach((k, i) => {
        const x = Math.max(12, X - FOOT - (16 + i * 25) * S), here = k.goal = {}, still = async going => await going && k.goal === here && line.includes(k);
        still(k.y < Y - 1 ? kit.fall(k, Y) : true).then(ok => ok && still(kit.walk(k, x, Y))).then(ok => { if (ok) { k.face = 1; kit.place(k); } });
      });
    }
    async function climb(k, from = 0) {
      const { me, ok } = job(k, from), way = side(-1, highest(k));
      k.state = 'climb'; k.pose = 'stand'; k.rot = 0; kit.say(LINES.upupup);
      if (!from) {
        if (k.y < Y - 1 && !await ok(kit.fall(k, Y))) return;
        if (!await ok(kit.walk(k, way.body(0).x, Y))) return;
      }
      if (!await ok(startClimb(kit, k, way, from))) return;
      if (!await ok(climbAlong(kit, k, way, from, n => { me.far = n; return behind(k, n, 9); }))) return;
      while (behind(k, 9.5, 6)) if (!await ok(kit.tween(k, 120, nothing))) return;   // until whoever's up there has gone
      sit(k);
    }
    // one leg over, and a wave
    async function sit(k) {
      const { ok } = job(k, 10), z = sizeOf(k), was = { x: k.x, y: k.y, rot: k.rot }, grip = k.hold.hands, bar = [-1, 1].map(h => [X + h * 11.5 * S, Y - HIGH]);
      k.state = 'climb';
      if (!await ok(kit.tween(k, 480, u => {
        const e = smooth(u); k.x = mix(was.x, X, e); k.y = mix(was.y, Y - HIGH - 2 * S + (k.c.bottom - 1) * z, e); k.rot = mix(was.rot, 0, e);
        k.hold.hands = grip.map((p, i) => [mix(p[0], bar[i][0], e), mix(p[1], bar[i][1], e)]);
      }))) return;
      kit.say(LINES.atTop); k.hold.wave = 0; k.pose = 'topWave'; k.y = Y - HIGH - 2 * S;
      if (!await ok(kit.tween(k, 1500, u => { k.hold.wave = Math.sin(u * Math.PI * 8); }))) return;
      k.pose = 'gripOn'; k.y += (k.c.bottom - 1) * z; k.hold.hands = bar;
      down(k, highest(k));
    }
    async function down(k, from) {
      const { me, ok } = job(k, 20 - from), way = side(1, 0);
      k.state = 'climb'; kit.say(LINES.down);
      const held = k.pose === 'gripOn' && k.hold.hands, was = { x: k.x, y: k.y, rot: k.rot };
      if (!held) { if (!await ok(startClimb(kit, k, way, from))) return; } else if (!await ok(kit.tween(k, 480, u => {
        climbing(k, way, from, 0); const e = smooth(u);
        for (const what in was) k[what] = mix(was[what], k[what], e);
        k.hold.hands = k.hold.hands.map((p, i) => [mix(held[i][0], p[0], e), mix(held[i][1], p[1], e)]);
      }))) return;
      if (!await ok(climbAlong(kit, k, way, from, n => { me.far = 20 - n; return behind(k, 20 - n, 6); }))) return;
      on.delete(k); leaving.add(k); finish(kit, k, () => leaving.delete(k));
    }
    const leaving = new Set();   // off it, and standing a moment before going home
    return {
      name: LINES.climbingNet, lines: LINES, poses: { gripOn, topWave },
      box: { x0: X - FOOT - 12 * S, y0: Y - HIGH - 40 * S, x1: X + FOOT + 12 * S, y1: Y + 9 },
      draw(g) {
        const level = n => `M${n1(X - edge(n))} ${n1(Y - n * GAP)} H${n1(X + edge(n))}`, up = v => `M${n1(X + v * FOOT)} ${n1(Y)} L${n1(X + v * TOP)} ${n1(Y - HIGH)}`;
        g.innerHTML = `<path d="M${n1(X - TOP)} ${n1(Y - HIGH)} L${n1(X - FOOT + 14 * S)} ${n1(Y - 4 * S)} M${n1(X + TOP)} ${n1(Y - HIGH)} L${n1(X + FOOT - 14 * S)} ${n1(Y - 4 * S)}" stroke="#a1887f" stroke-width="${4 * S}" stroke-linecap="round"/>
          <path d="${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(level).join(' ')}" stroke="#fb8c00" stroke-width="${2.2 * S}"/><path d="${[-0.66, -0.33, 0, 0.33, 0.66].map(up).join(' ')}" stroke="#ffb74d" stroke-width="${2 * S}"/>
          <path d="M${n1(X - FOOT)} ${n1(Y + 2)} L${n1(X - TOP)} ${n1(Y - HIGH)} H${n1(X + TOP)} L${n1(X + FOOT)} ${n1(Y + 2)}" fill="none" stroke="#00897b" stroke-width="${5 * S}" stroke-linecap="round" stroke-linejoin="round"/>`;
      },
      reset() { for (const k of [...on.keys(), ...line, ...leaving]) letGo(k); on.clear(); line.length = 0; leaving.clear(); },
      take(k) { off(k); leaving.delete(k); lineUp(); },
      drop(k, p) {
        const b = this.box; if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) return false;
        k.pose = 'stand'; k.hold = null; k.rot = 0;
        // the rung nearest their feet, or the first one further down with nobody in the way
        const rung = Math.min(Math.round((Y - k.y) / GAP), highest(k)), up = p.x <= X;
        let n = rung; while (n > 0 && [...on.values()].some(o => Math.abs(o.far - (up ? n : 20 - n)) < 6)) n--;
        if (rung >= 1 && !up) down(k, n || rung);
        else if (n >= 1) climb(k, n);
        else { k.state = 'queued'; k.pose = 'stand'; line.push(k); lineUp(); }
        return true;
      },
      tick() { if (line.length && !behind(null, -0.5, 8)) lineUp(); },
    };
  }

  window.PlaygroundThings = Object.assign(window.PlaygroundThings || {}, { trampoline, flyingFox, climbingNet });
})();
