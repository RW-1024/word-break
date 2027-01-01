/* Three things for "Play at the playground" (playground.js draws the kids and the place, and puts these in it):
   - Grassy mound: run up, arms up on top, then lie down and roll over and over down the far side. They sit up dizzy and go
     again, three rolls in all, then go home. Put on top or on the far side, they roll straight away.
   - Water play: a pump, a bucket up a post and a puddle, one kid at each. The pump fills the bucket, which tips by itself
     over whoever is under it.
   - Balance logs: everyone lines up, then crosses one behind the other, all stepping on the same beat so the gaps stay even,
     hops off at the end and lines up again.
   Each is factory(kit, at): at.x the middle, at.y the ground, at.s the size. The drawings are in the thing's own units (0, 0 is
   the middle of it, on the ground); where things and kids are is worked out in the scene's.
   Everything that moves is moved by tick(), from a record of each kid on the thing. So taking the record away, in take() or
   reset(), stops it: there are no timers. A kid on the thing is in the state 'ride', and their record is where they are. */
(() => {
  const near = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
  const ease = u => u * u * (3 - 2 * u);
  const sizeOf = k => k.size || 1;
  const sitDrop = c => c.bottom - 1;   // the same as in playground.js
  const both = (x, y, ex, ey) => [[-x, y, -ex, ey], [x, y, ex, ey]];
  const mix = (a, b, u) => a.map((hand, i) => hand.map((v, j) => v + (b[i][j] - v) * u));
  // a point in the scene, as the kid's own units for hands()
  function toKid(k, x, y) {
    const r = -k.rot * Math.PI / 180, dx = x - k.x, dy = y - k.y, z = sizeOf(k);
    return [(dx * Math.cos(r) - dy * Math.sin(r)) / z * k.face, (dx * Math.sin(r) + dy * Math.cos(r)) / z];
  }
  // changes an attribute only if it's different
  const set = (e, name, value) => { const was = e.wasSet || (e.wasSet = {}); if (was[name] !== value) { was[name] = value; e.setAttribute(name, value); } };
  const show = (e, on) => set(e, 'display', on ? 'inline' : 'none');
  // takes charge of a kid: from now on they are wherever r says
  function hold(k, r) { k.state = 'ride'; k.tok = null; k.rot = 0; k.ride = () => r; }
  // in front of the others on the same thing, and no further
  function toFront(r, all) { for (const o of all) if (o !== r && r.k.g.compareDocumentPosition(o.k.g) & Node.DOCUMENT_POSITION_FOLLOWING) o.k.g.after(r.k.g); }
  // the same line isn't said again for a while
  function speaker(kit) { const last = {}; return (line, gap = 5000) => { const t = performance.now(); if (t - (last[line] || -1e9) > gap) { last[line] = t; kit.say(line); } }; }
  const inBox = (b, p) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;
  const group = (kit, html) => kit.el('g', { 'pointer-events': 'none', display: 'none' }, html);

  /* Getting to the ground, and walking along it. floor(x) is how high the ground is there.
     A kid going back to the line walks past in front (r.front), a little nearer to us. */
  function drop1(r, floor, s, dt) {   // true once they're down
    const y = floor(r.x);
    if (r.y > y) { r.y = near(r.y, y, dt * 0.25 * s); return r.y === y; }   // put lower than the top of it: up they get
    r.vy = (r.vy || 0) + dt * 0.0011 * s; r.y += r.vy * dt;
    if (r.y < y) return false;
    r.y = y; r.vy = 0; return true;
  }
  function stroll(r, to, speed, floor, at, dt) {   // true once they're there
    const was = r.x, s = at.s;
    r.x = near(r.x, to, speed * s * dt / 1000);
    const there = r.x === to, far = Math.abs(r.x - to);
    if (there) r.front = false; else r.face = r.x > was ? 1 : -1;
    r.out = near(r.out || 0, r.front ? 6 * s * Math.min(1, far / (16 * s)) : 0, dt * 0.03 * s);
    r.steps = there ? 0 : (r.steps || 0) + Math.abs(r.x - was) / (9 * s);
    r.y = (r.front || r.out ? at.y : floor(r.x)) + r.out - Math.abs(Math.sin(r.steps)) * 2.5 * s;
    return there;
  }

  /* ---------- the grassy mound ---------- */
  function grassyMound(kit, at) {
    const s = at.s, WIDE = 95, HIGH = 60, END = 100, ROLLS = 3;
    const high = x => Math.abs(x) >= WIDE ? 0 : HIGH * Math.pow(Math.cos(x / WIDE * Math.PI / 2), 1.1);
    const floor = x => at.y - high((x - at.x) / s) * s;
    const spot = i => at.x - (103 + i * 24) * s;
    const lines = { run: 'Run!', top: 'On top!', roll: 'Roll, roll, roll!' }, tell = speaker(kit);
    let on = [], line = [], front = null, stars = [];

    // how the legs and hands are while rolling goes from stretched out (k.tuck 0) to curled up (1)
    const TUCK = -130;
    const poses = {
      moundRun: { seated: false, legs: k => Math.sin(k.anim) * 16, hands: k => { const c = k.c, w = Math.sin(k.anim) * 7, sh = -c.shoulder; return [[-c.half - 3 + w, sh + c.arm * 0.6, -c.half - 4, sh + c.arm * 0.5], [c.half + 3 + w, sh + c.arm * 0.6, c.half + 3, sh + c.arm * 0.6]]; } },
      moundCheer: { seated: false, legs: () => 0, hands: k => { const c = k.c, w = Math.sin(k.anim) * 2.5; return both(c.r + 8 + w, -c.head - c.r * 0.9, c.r + 4, -c.head + 7); } },
      moundRoll: {
        seated: false, legs: k => TUCK * (k.tuck || 0),
        hands: k => { const c = k.c, h = c.hip; return mix(both(6, -c.head - c.r - 5, c.r + 2, -c.head), [[h * 0.5, -h * 1.38, -c.half + 2, -c.shoulder + 7], [h * 0.66, -h * 1.5, c.half + 3, -c.shoulder + 6]], k.tuck || 0); },
      },
      moundDizzy: { seated: true, legs: () => -86, hands: k => { const c = k.c, d = sitDrop(c); return [[-c.r + 1, d - c.head - 1, -c.r - 4, d - c.shoulder + 1], [c.half + c.arm * 0.45, d - c.shoulder + c.arm * 0.6, c.half + 3, d - c.shoulder + 5]]; } },
    };

    // where to put a turning kid so they just touch the hill: the lowest they can go with no part of them inside it
    function rest(r, middle, rot, tuck) {
      const k = r.k, c = k.c, z = sizeOf(k), cos = Math.cos(rot * Math.PI / 180), sin = Math.sin(rot * Math.PI / 180), mid = -(c.hip + c.head) / 2;
      let y = 1e9;
      const touch = (px, py, round) => {
        const ox = (px * cos - (py - mid) * sin) * z, oy = (px * sin + (py - mid) * cos) * z;
        if (!round) { y = Math.min(y, floor(middle + ox) - oy); return; }
        for (let a = -1; a <= 1; a += 0.5) y = Math.min(y, floor(middle + ox + round * z * Math.sin(a)) - oy - round * z * Math.cos(a));
      };
      const a = TUCK * tuck * Math.PI / 180, fx = -c.hip * Math.sin(a), fy = -c.hip + c.hip * Math.cos(a);
      touch(fx, fy, 3); touch(0, -c.head, c.r);
      for (const x of [-c.half, c.half]) { touch(x, -c.bottom); touch(x, -c.top); }
      r.x = middle + mid * sin * z; r.y = y - mid * cos * z; r.rot = rot;
    }
    const go = (r, mode) => { r.mode = mode; r.t = 0; };
    function startRoll(r) {   // and where they'll stop: clear of whoever is still sitting there
      const taken = on.filter(o => o !== r && ['lie', 'roll', 'dizzy'].includes(o.mode)).map(o => o.end);
      r.end = [END, END - 24, END + 24].find(x => !taken.includes(x)) || END;
      r.from = r.x; r.turns = Math.max(1, Math.round(3 * (at.x + r.end * s - r.x) / (END * s))); r.k.pose = 'moundRoll'; r.k.tuck = 0; r.face = 1; go(r, 'lie');
    }
    const leave = r => { on = on.filter(o => o !== r); line = line.filter(o => o !== r); };

    return {
      name: 'Grassy mound!', lines, poses,
      box: { x0: at.x - 112 * s, y0: at.y - 150 * s, x1: at.x + 112 * s, y1: at.y + 10 * s },
      draw(g) {
        const edge = []; for (let x = -WIDE; x <= WIDE; x += 5) edge.push(`${x} ${(-high(x)).toFixed(1)}`);
        const stripe = k => { const p = []; for (let x = -WIDE; x <= WIDE; x += 5) p.push(`${(x * k).toFixed(1)} ${(-high(x) * k).toFixed(1)}`); return p.join(' L'); };
        const flower = (x, y, col) => `<path d="M${x} ${y} v7" stroke="#388e3c" stroke-width="1.6" stroke-linecap="round"/><g fill="${col}"><circle cx="${x - 2.4}" cy="${y}" r="2.1"/><circle cx="${x + 2.4}" cy="${y}" r="2.1"/><circle cx="${x}" cy="${y - 2.4}" r="2.1"/><circle cx="${x}" cy="${y + 2.4}" r="2.1"/></g><circle cx="${x}" cy="${y}" r="1.6" fill="#ffb300"/>`;
        const tuft = (x, y) => `M${x - 4} ${y} l-2 -5 M${x} ${y} v-7 M${x + 4} ${y} l2 -5 `;
        g.innerHTML = `<g transform="translate(${at.x} ${at.y}) scale(${s})"><path d="M${edge.join(' L')} Q0 9 ${-WIDE} 0 Z" fill="#66bb6a"/>
          <path d="M${stripe(0.72)} Q0 6 ${-WIDE * 0.72} 0 Z" fill="#5cb061"/>
          <path d="${tuft(-50, -6)}${tuft(-14, -40)}${tuft(28, -28)}${tuft(66, -5)}${tuft(4, -8)}" stroke="#388e3c" stroke-width="1.8" stroke-linecap="round" fill="none"/>
          ${flower(-66, -9, '#ffffff')}${flower(-34, -24, '#f48fb1')}${flower(-10, -20, '#ffffff')}${flower(14, -46, '#ce93d8')}${flower(40, -12, '#ffffff')}${flower(54, -19, '#f48fb1')}</g>`;
        if (!front) {
          front = group(kit, ''); kit.front(front);
          for (let i = 0; i < 3; i++) { const e = kit.el('path', { d: 'M0 -4 L1.2 -1.2 L4 0 L1.2 1.2 L0 4 L-1.2 1.2 L-4 0 L-1.2 -1.2 Z', fill: '#ffd54f', stroke: '#f9a825', 'stroke-width': 0.6, display: 'none' }); front.appendChild(e); stars.push(e); }
          stars = [0, 1, 2].map(n => { if (!n) return stars; return stars.map(e => { const c = e.cloneNode(); front.appendChild(c); return c; }); });
        }
      },
      reset() { on = []; line = []; if (front) { show(front, false); for (const three of stars) for (const e of three) show(e, false); } },
      take(k) { const r = on.find(o => o.k === k); if (r) leave(r); },
      drop(k, p) {
        if (!inBox(this.box, p)) return false;
        if (on.some(r => r.k === k)) return true;
        const r = { k, x: kit.clamp(k.x, spot(2), at.x + END * s), y: k.y, rot: 0, face: 1, rolls: 0 };
        on.push(r); hold(k, r); k.pose = 'stand'; go(r, 'fall');
        return true;
      },
      tick(t, dt) {
        let dizzy = 0;
        const climbing = () => on.some(r => r.mode === 'run' || r.mode === 'cheer' || r.mode === 'lie' || (r.mode === 'roll' && r.t < 700));
        for (const r of on.slice()) {
          const k = r.k, x = (r.x - at.x) / s; r.t += dt;
          if (r.mode === 'fall') {
            if (!drop1(r, floor, s, dt)) continue;
            kit.sfx('pop');
            if (x > -26 && x < WIDE - 8) { tell(lines.roll); startRoll(r); }
            else if (x < 0 && x > -WIDE && !line.length && !climbing()) { k.pose = 'moundRun'; tell(lines.run); go(r, 'run'); }
            else { r.front = x > 0; if (r.front) toFront(r, on); line.push(r); go(r, 'line'); }
          } else if (r.mode === 'line') {
            const i = line.indexOf(r);
            if (!stroll(r, spot(i), 68, floor, at, dt)) { r.t = 0; continue; }
            r.face = 1;
            if (!i && r.t > 350 && !climbing()) { line.shift(); k.pose = 'moundRun'; tell(lines.run); go(r, 'run'); }
          } else if (r.mode === 'run') {
            r.x = Math.min(at.x, r.x + (78 - 22 * Math.max(0, 1 + x / WIDE)) * s * dt / 1000);
            k.anim = (k.anim || 0) % 1000 + dt / 55;
            const slope = (floor(r.x + s) - floor(r.x - s)) / (2 * s);   // leaning into the hill, feet on the slope
            r.rot = Math.atan(slope) * 180 / Math.PI * 0.15 + 6 * Math.min(1, r.t / 200); r.face = 1;
            r.y = floor(r.x) + 1.5 * s - Math.abs(Math.sin(k.anim)) * 3 * s;
            if (r.x === at.x) { r.rot = 0; k.pose = 'moundCheer'; k.anim = 0; tell(lines.top); go(r, 'cheer'); }
          } else if (r.mode === 'cheer') {
            k.anim = r.t / 70; r.y = floor(r.x) - Math.abs(Math.sin(Math.min(r.t, 720) / 720 * Math.PI * 2)) * 6 * s;
            if (r.t > 1000) { r.y = floor(r.x); tell(lines.roll); startRoll(r); }
          } else if (r.mode === 'lie') {   // down on their side along the hill, and curl up
            const u = Math.min(1, r.t / 420);
            k.tuck = ease(kit.clamp((r.t - 850) / 250, 0, 1));
            rest(r, r.from + 12 * s * ease(u), 90 * u * u, k.tuck);
            if (r.t > 1100) { kit.sfx('squeak'); go(r, 'roll'); }
          } else if (r.mode === 'roll') {
            const u = Math.min(1, r.t / (r.turns * 720 + 150)), e = u < 0.3 ? u * u / 0.42 : u < 0.7 ? (u - 0.15) / 0.7 : 1 - (1 - u) * (1 - u) / 0.42;   // off gently, and slowing at the end
            const x0 = r.from + 12 * s, far = Math.max(r.from + 30 * s, at.x + r.end * s);
            k.tuck = 1; rest(r, x0 + (far - x0) * e, 90 + (r.turns * 360 - 90) * e, 1);
            if (u === 1) { r.rot = 0; r.x = far; r.y = floor(far); k.pose = 'moundDizzy'; r.rolls++; kit.sfx('pop'); go(r, 'dizzy'); }
          } else if (r.mode === 'dizzy') {
            const calm = 1 - r.t / 1700; r.rot = Math.sin(r.t / 130) * 9 * calm;
            const z = sizeOf(k), up = (k.c.head - sitDrop(k.c) + k.c.r + 3) * z, tip = r.rot * Math.PI / 180;
            stars[dizzy++ % 3].forEach((e, i) => { const a = r.t / 190 + i * 2.094; show(e, true); set(e, 'transform', `translate(${(r.x + up * Math.sin(tip) + Math.cos(a) * 12 * z).toFixed(1)} ${(r.y - up * Math.cos(tip) + Math.sin(a) * 4 * z).toFixed(1)}) scale(${z})`); });
            if (r.t < 1700) continue;
            dizzy--; r.rot = 0; k.pose = 'stand';
            if (r.rolls >= ROLLS) { leave(r); k.ride = null; kit.walkHome(k); continue; }
            r.front = true; toFront(r, on); line.push(r); go(r, 'line');
          }
        }
        if (!front) return;
        show(front, dizzy > 0);
        for (let i = dizzy; i < 3; i++) for (const e of stars[i]) show(e, false);
      },
    };
  }

  /* ---------- water play ---------- */
  function waterPlay(kit, at) {
    const s = at.s, X = v => at.x + v * s, Y = v => at.y + v * s;
    const PIVOT = { x: -38, y: -44 }, LEVER = 21, BUCKET = { x: 4, y: -92 }, UNDER = 17, PUDDLE = 56, FULL = 14;
    const lines = { pump: 'Pump, pump!', splash: 'Splash!', wet: 'All wet!' }, tell = speaker(kit);
    const spots = [{ name: 'pump', x: -62 }, { name: 'bucket', x: UNDER }, { name: 'puddle', x: PUDDLE }];
    const ride = name => { const sp = spots.find(o => o.name === name); return sp.k && sp.k.ride && !sp.k.tok && sp.k.state === 'ride' ? sp : null; };
    let front = null, lever, flow, stream, water, bucket, sheet, gleam, ripple, drops = [];
    let turn = 0, beat = 0, level = 0.35, run = 0, tip = 0, tipT = -1, hit = false, rippleT = 1e9;
    const grip = () => kit.rot(X(PIVOT.x), Y(PIVOT.y), X(PIVOT.x - LEVER), Y(PIVOT.y), turn);

    const poses = {
      waterPump: { seated: false, legs: () => 0, hands: k => { const g = grip(), c = k.c, [x, y] = toKid(k, g.x, g.y), sh = -c.shoulder; return [[x - 1, y, 3, (y + sh) / 2 + 3], [x + 2.5, y, c.half + 3, (y + sh) / 2 + 4]]; } },
      waterWait: { seated: false, legs: () => 0, hands: k => { const c = k.c, sh = -c.shoulder; return both(c.half + 8, sh + 2 + Math.sin(k.anim || 0) * 1.5, c.half + 4, sh + 8); } },
      waterWet: { seated: false, legs: () => 0, hands: k => { const c = k.c, sh = -c.shoulder; return k.shock ? both(c.half + 11, -c.head - 4, c.half + 7, sh - 1) : [[3, sh + c.arm * 0.75, -c.half - 4, sh + 6], [c.half - 2, sh + c.arm * 0.75, c.half + 5, sh + 6]]; } },
      waterJump: { seated: false, legs: k => -12 * (k.lift || 0), hands: k => { const c = k.c, sh = -c.shoulder; return mix(both(c.half + 7, sh + c.arm * 0.6, c.half + 3, sh + 5), both(c.half + 10, -c.head - 2, c.half + 7, sh - 2), k.lift || 0); } },
    };
    function burst(x, y, n, power) {
      for (const d of drops) { if (!n) return; if (d.on) continue; n--; const a = (Math.random() - 0.5) * 2.4; Object.assign(d, { on: true, x, y, vx: Math.sin(a) * power * s, vy: -Math.cos(a) * power * (0.7 + Math.random() * 0.5) * s, floor: Y(2 + Math.random() * 4) }); show(d.e, true); }
    }
    return {
      name: 'Water play!', lines, poses,
      box: { x0: X(-88), y0: Y(-125), x1: X(88), y1: Y(12) },
      draw(g) {
        // the clear pipe goes from the pump along the ground, up the post and over the bucket
        const PIPE = 'M-32 -7 H-17 V-110 Q-17 -116 -11 -116 H-4 Q2 -116 2 -110 V-107', pail = `M${BUCKET.x - 13} ${BUCKET.y - 11} L${BUCKET.x - 10} ${BUCKET.y + 9} H${BUCKET.x + 10} L${BUCKET.x + 13} ${BUCKET.y - 11}`;
        g.innerHTML = `<g transform="translate(${at.x} ${at.y}) scale(${s})" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <ellipse cx="38" cy="3" rx="46" ry="6.5" fill="#4fc3f7"/><ellipse cx="34" cy="1.6" rx="30" ry="3" fill="#81d4fa"/>
          <path d="M-22 3 V-96 M-22 -92 H${BUCKET.x - 15}" stroke="#8d6e63" stroke-width="6"/><path d="M-22 -72 L-6 -92" stroke="#8d6e63" stroke-width="4"/>
          <path d="${PIPE}" stroke="#90a4ae" stroke-width="7"/><path d="${PIPE}" stroke="#e1f5fe" stroke-width="4.4"/>
          <path class="flow" d="${PIPE}" stroke="#29b6f6" stroke-width="4" stroke-dasharray="7 6"/>
          <path d="M${PIVOT.x - 9} 3 h18" stroke="#546e7a" stroke-width="6"/><rect x="${PIVOT.x - 6}" y="-42" width="12" height="44" rx="2" fill="#e53935"/><rect x="${PIVOT.x - 8}" y="-46" width="16" height="7" rx="3" fill="#b71c1c"/>
          <g class="lever"><path d="M${PIVOT.x + 7} ${PIVOT.y} H${PIVOT.x - LEVER}" stroke="#546e7a" stroke-width="4"/><path d="M${PIVOT.x - LEVER - 2} ${PIVOT.y} h4" stroke="#fdd835" stroke-width="6.5"/></g><circle cx="${PIVOT.x}" cy="${PIVOT.y}" r="2.6" fill="#37474f"/>
          <path class="stream" d="M2 -107 V-88" stroke="#29b6f6" stroke-width="4" stroke-dasharray="9 2"/>
          <g class="bucket"><path d="${pail} Z" fill="#fff8e1"/><path class="water" d="" fill="#29b6f6"/><path d="${pail}" stroke="#fb8c00" stroke-width="3.4"/><path d="M${BUCKET.x - 11.5} ${BUCKET.y + 2} H${BUCKET.x + 11.5}" stroke="#fb8c00" stroke-width="2.4"/></g>
          <path d="M${BUCKET.x - 16} -92 H${BUCKET.x - 13}" stroke="#546e7a" stroke-width="5"/></g>`;
        const q = c => g.querySelector('.' + c);
        lever = q('lever'); flow = q('flow'); stream = q('stream'); water = q('water'); bucket = q('bucket');
        if (!front) {
          front = group(kit, `<g transform="translate(${at.x} ${at.y}) scale(${s})"><rect class="sheet" x="${UNDER - 9}" width="19" rx="7" fill="#4fc3f7" opacity=".9"/><rect class="gleam" x="${UNDER - 4}" width="4" rx="2" fill="#e1f5fe" opacity=".8"/><path d="M-8 2.5 Q-6 9.5 38 9.5 Q82 9.5 84 2.5 Q60 5 38 5 Q14 5 -8 2.5Z" fill="#4fc3f7"/><ellipse class="ripple" cx="${PUDDLE}" cy="4" rx="10" ry="2.4" fill="none" stroke="#e1f5fe" stroke-width="1.6"/></g>`);
          sheet = front.querySelector('.sheet'); gleam = front.querySelector('.gleam'); ripple = front.querySelector('.ripple'); kit.front(front);
          for (let i = 0; i < 18; i++) { const e = kit.el('path', { d: 'M0 -4 Q3 0 2.2 1.8 A2.5 2.5 0 0 1 -2.2 1.8 Q-3 0 0 -4Z', fill: i % 3 ? '#4fc3f7' : '#b3e5fc', stroke: '#0288d1', 'stroke-width': 0.5 }); front.appendChild(e); drops.push({ e, on: false }); }
        }
        this.reset();
      },
      reset() {
        for (const sp of spots) sp.k = null;
        turn = 0; level = 0.35; run = 0; tip = 0; tipT = -1; rippleT = 1e9;
        for (const d of drops) { d.on = false; show(d.e, false); }
        if (front) { show(front, false); this.tick(0, 0); }
      },
      take(k) { for (const sp of spots) if (sp.k === k) { sp.k = null; k.shock = false; } },
      drop(k, p) {
        if (!inBox(this.box, p)) return false;
        if (spots.some(sp => sp.k === k)) return true;
        const sp = spots.filter(o => !o.k).sort((a, b) => Math.abs(X(a.x) - p.x) - Math.abs(X(b.x) - p.x))[0];
        if (!sp) return false;
        const z = sizeOf(k), r = { x: sp.name === 'pump' ? X(PIVOT.x - LEVER) - (k.c.half + 6) * z : X(sp.x), y: Y(sp.name === 'pump' ? 0 : 2), rot: 0, face: 1, t: 0, n: 0 };
        r.ground = r.y; sp.k = k; sp.r = r; k.lift = 0; k.shock = false; k.anim = 0;
        kit.getOn(k, () => r, { pump: 'waterPump', bucket: 'waterWait', puddle: 'waterJump' }[sp.name]).then(ok => { if (ok && sp.k === k && sp.name === 'pump') tell(lines.pump, 1500); });
        return true;
      },
      tick(t, dt) {
        if (!front) return;
        const pumping = ride('pump'), under = ride('bucket'), jumping = ride('puddle'), anyone = pumping || under || jumping;
        // the pump: up and down, and the water runs while it's pumped and for a moment after
        if (pumping) {
          beat += dt / 900 * Math.PI * 2; turn = -Math.sin(beat) * 20;
          const r = pumping.r; r.rot = -Math.sin(beat) * 3.5; r.y = r.ground; r.t += dt;
          if (r.t > 7000 && r.n < 2) { r.n++; r.t = 0; tell(lines.pump); }
        } else { beat = 0; turn = near(turn, 0, dt * 0.08); }
        run = pumping ? 1 : Math.max(0, run - dt / 500);
        set(lever, 'transform', `rotate(${turn.toFixed(1)} ${PIVOT.x} ${PIVOT.y})`);
        show(flow, run > 0); show(stream, run > 0);
        if (run > 0) { set(flow, 'stroke-dashoffset', (-(t / 22) % 13).toFixed(1)); set(stream, 'stroke-dashoffset', (-(t / 14) % 11).toFixed(1)); }
        // the bucket: a trickle fills it while anyone's here, the pump much quicker; full, it tips
        if (tipT < 0 && anyone) { level = Math.min(1, level + dt / (run ? 4200 : 15000)); if (level === 1) { tipT = 0; hit = false; } }
        if (tipT >= 0) {
          tipT += dt;
          tip = tipT < 350 ? ease(tipT / 350) : tipT < 1000 ? 1 : 1 - ease(Math.min(1, (tipT - 1000) / 600));
          if (tipT > 250) level = Math.max(0, 1 - (tipT - 250) / 500);
          const top = under ? -(under.k.c.head + under.k.c.r) * sizeOf(under.k) / s + 2 : 3, y0 = BUCKET.y + 1, fall = (tipT - 230) / 260, tail = (tipT - 880) / 240, len = top - y0;
          const a = y0 + len * kit.clamp(tail, 0, 1) ** 2, b = y0 + len * kit.clamp(fall, 0, 1) ** 2;
          show(sheet, b - a > 8); show(gleam, b - a > 14); set(gleam, 'y', (a + 4).toFixed(1)); set(gleam, 'height', Math.max(0, b - a - 10).toFixed(1)); set(sheet, 'y', a.toFixed(1)); set(sheet, 'height', Math.max(0, b - a).toFixed(1));
          if (!hit && fall >= 1) {
            hit = true; kit.sfx('pop'); burst(X(UNDER), Y(top), 12, 0.13);
            if (under) { const k = under.k; k.pose = 'waterWet'; k.shock = true; under.r.t = 0; kit.sfx('squeak'); tell(lines.wet, 1000); } else tell(lines.splash);
          }
          if (tipT > 1600) { tipT = -1; tip = 0; level = 0; }
        } else { show(sheet, false); show(gleam, false); }
        set(bucket, 'transform', `rotate(${(tip * 118).toFixed(1)} ${BUCKET.x} ${BUCKET.y})`);
        const h = Math.round(level * FULL * 2) / 2, w = 10 + h * 0.15, y = BUCKET.y + 8;
        set(water, 'd', h ? `M${BUCKET.x - 10} ${y} H${BUCKET.x + 10} L${BUCKET.x + w} ${y - h} H${BUCKET.x - w} Z` : '');
        // under the bucket: waits, looking about; wet, a jump and then a laugh
        if (under) {
          const k = under.k, r = under.r; r.t += dt;
          if (k.pose === 'waterWet') {
            k.shock = r.t < 550;
            r.y = r.ground - (k.shock ? Math.sin(r.t / 550 * Math.PI) * 5 * s : Math.abs(Math.sin(r.t / 75)) * 1.6 * s);
            r.rot = k.shock ? 0 : Math.sin(r.t / 110) * 5;
            if (r.t > 2300) { k.pose = 'waterWait'; r.y = r.ground; r.rot = 0; r.t = 0; }
          } else { k.anim = r.t / 300; r.rot = Math.sin(r.t / 500) * 2; }
        }
        // in the puddle: jump, splash, and again
        if (jumping) {
          const k = jumping.k, r = jumping.r, was = r.t; r.t = (r.t + dt) % 1000;
          const u = kit.clamp(r.t / 620, 0, 1); k.lift = Math.sin(u * Math.PI); r.y = r.ground - k.lift * 20 * s; r.rot = Math.sin(r.t / 50) * 2 * (1 - u);
          if (was < 620 && r.t >= 620) { rippleT = 0; kit.sfx('pop'); burst(X(PUDDLE - 9), Y(1), 3, 0.1); burst(X(PUDDLE + 9), Y(1), 3, 0.1); if (r.n++ < 2) tell(lines.splash, 1500); }
        }
        rippleT += dt; const wide = Math.min(1, rippleT / 420); show(ripple, wide < 1);
        if (wide < 1) { set(ripple, 'rx', (8 + wide * 18).toFixed(1)); set(ripple, 'ry', (1.5 + wide * 2.5).toFixed(1)); }
        let flying = false;
        for (const d of drops) if (d.on) {
          d.vy += 0.00042 * s * dt; d.x += d.vx * dt; d.y += d.vy * dt;
          if (d.y > d.floor && d.vy > 0) { d.on = false; show(d.e, false); } else { flying = true; set(d.e, 'transform', `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) scale(${s})`); }
        }
        show(front, !!(anyone || flying || tipT >= 0));
      },
    };
  }

  /* ---------- the balance logs ---------- */
  function balanceLogs(kit, at) {
    const s = at.s, BEAT = 800, STEP = 440, GAP = 27, FIRST = -109;
    // where feet go, one a beat: x, how high. The first and last are the grass. flat: a step along the same log, not a hop
    const STOPS = [[FIRST, 0], [-84, 12], [-57, 22], [-31, 22], [0, 33], [31, 20], [57, 20], [84, 11], [112, 0]].map(([x, h], i) => ({ x: at.x + x * s, y: at.y - h * s + (h ? 0 : s), flat: i === 3 || i === 6 }));
    const LAST = STOPS.length - 1, spot = i => at.x + (FIRST - i * GAP) * s, floor = () => at.y + s;
    const lines = { line: 'Line up!', careful: 'Careful!', hop: 'Hop!' }, tell = speaker(kit);
    let all = [], line = [], going = false, ready = 0, beatT = 0;
    const crossing = () => all.filter(r => r.mode === 'on');
    const poses = {
      logsBalance: { seated: false, legs: k => k.stride || 0, hands: k => { const c = k.c, sh = -c.shoulder, w = Math.sin(k.anim || 0) * 3.5, x = c.half + c.arm * 0.95; return [[-x, sh - 1 + w, -(c.half + x) / 2, sh + 1 + w / 2], [x, sh - 1 - w, (c.half + x) / 2, sh + 1 - w / 2]]; } },
    };
    const join = r => { r.mode = 'line'; r.t = 0; r.ahead = false; r.k.pose = 'stand'; r.rot = 0; line.push(r); };
    const step = (r, to) => { r.from = { x: r.x, y: r.y }; r.stop = to; r.t = 0; r.face = 1; if (to === LAST) tell(lines.hop, 1200); };
    function onBeat() {
      for (const r of crossing()) {
        if (r.stop < LAST) step(r, r.stop + 1);
        else { r.front = true; toFront(r, all); join(r); tell(lines.line, 9000); }
      }
      const next = line[0];
      if (going && next && next.there && crossing().every(r => r.stop >= 3)) {
        line.shift(); next.mode = 'on'; next.k.pose = 'logsBalance'; tell(lines.careful, 7000); step(next, 1);
      }
      if (!line.length) going = false;
    }
    return {
      name: 'Balance logs!', lines, poses,
      box: { x0: at.x - 176 * s, y0: at.y - 125 * s, x1: at.x + 122 * s, y1: at.y + 10 * s },
      draw(g) {
        const stump = (x, h) => `<path d="M${x - 12} ${-h} V2 Q${x} 6 ${x + 12} 2 V${-h} Z" fill="#8d6e63"/><path d="M${x - 5} ${4 - h} V1 M${x + 4} ${6 - h} V2" stroke="#6d4c41" stroke-width="1.6"/><ellipse cx="${x}" cy="${-h}" rx="12" ry="3" fill="#ffcc80"/><ellipse cx="${x}" cy="${-h}" rx="6.5" ry="1.5" fill="none" stroke="#c68a4e" stroke-width="1"/>`;
        // a log lying on two short ones, its cut end towards us on the right
        const log = (x0, x1, h) => `<path d="M${x0 + 9} ${2 - h} V3 M${x1 - 9} ${2 - h} V3" stroke="#6d4c41" stroke-width="8"/><rect x="${x0}" y="${-h - 1}" width="${x1 - x0}" height="13" rx="6" fill="#a1785c"/><path d="M${x0 + 8} ${5 - h} h14 M${x0 + 20} ${8 - h} h14" stroke="#7b5743" stroke-width="1.6"/><ellipse cx="${x1 - 3}" cy="${5.5 - h}" rx="3.6" ry="6.5" fill="#ffcc80"/><ellipse cx="${x1 - 3}" cy="${5.5 - h}" rx="1.6" ry="3" fill="none" stroke="#c68a4e" stroke-width="1"/>`;
        g.innerHTML = `<g transform="translate(${at.x} ${at.y}) scale(${s})" stroke-linecap="round">${[0, 1, 2].map(i => `<ellipse cx="${FIRST - i * GAP}" cy="2.5" rx="10.5" ry="3.4" fill="${['#ef5350', '#fdd835', '#42a5f5'][i]}"/>`).join('')}
          ${stump(-84, 12)}${log(-68, -18, 22)}${log(18, 70, 20)}${stump(0, 33)}${stump(84, 11)}</g>`;
      },
      reset() { all = []; line = []; going = false; ready = beatT = 0; },
      take(k) { all = all.filter(r => r.k !== k); line = line.filter(r => r.k !== k); },
      drop(k, p) {
        if (!inBox(this.box, p)) return false;
        if (all.some(r => r.k === k)) return true;
        const r = { k, x: kit.clamp(k.x, spot(2), STOPS[LAST].x), y: k.y, rot: 0, face: 1, mode: 'fall', t: 0 }, feet = k.y;
        // put on a log, they start from there, if that leaves room for whoever is crossing
        const near = STOPS.map((p, i) => ({ i, p, d: Math.abs(p.x - r.x) })).slice(1, LAST).filter(o => o.d < 18 * s && feet < o.p.y + 24 * s && all.every(a => a.stop == null || a.mode === 'line' || Math.abs(a.stop - o.i) >= 2)).sort((a, b) => a.d - b.d)[0];
        r.stop = near ? near.i : null; r.ahead = !!near;
        if (near) r.x = near.p.x;
        all.push(r); hold(k, r); k.pose = near ? 'logsBalance' : 'stand'; k.stride = 0;
        return true;
      },
      tick(t, dt) {
        if (!all.length) return;
        if (going || crossing().length) { beatT += dt; if (beatT >= BEAT) { beatT = beatT % BEAT; onBeat(); } } else beatT = 0;
        for (const r of all) {
          const k = r.k, z = sizeOf(k); r.t += dt;
          if (r.mode === 'fall') {
            const to = r.stop == null ? null : STOPS[r.stop];
            if (!drop1(r, to ? () => to.y : floor, s, dt)) continue;
            kit.sfx('pop');
            if (to) { r.mode = 'on'; r.from = { x: to.x, y: to.y }; r.t = STEP; tell(lines.careful); }
            else { r.front = r.x > spot(0) + 4 * s; if (r.front) toFront(r, all); join(r); tell(lines.line, 4000); }
          } else if (r.mode === 'line') {
            const i = line.indexOf(r); r.there = stroll(r, spot(i), 66, floor, at, dt);
            if (r.there) r.face = 1;
          } else {
            const to = STOPS[r.stop], u = Math.min(1, r.t / STEP), e = ease(u);
            r.x = r.from.x + (to.x - r.from.x) * e;
            r.y = r.from.y + (to.y - r.from.y) * e - (to.flat ? Math.abs(Math.sin(u * Math.PI * 2)) * 2 : Math.sin(u * Math.PI) * 10) * s;
            if (u < 1) r.landed = false; else if (!r.landed) { r.landed = true; if (r.stop === LAST) { k.pose = 'stand'; kit.sfx('pop'); } }
            // wobbling once they've landed, less and less
            const w = r.stop === LAST ? 0 : Math.max(0, 1 - (r.t - STEP) / 700) * (u === 1 ? 1 : 0.3);
            k.anim = r.t / 85; r.rot = Math.sin(r.t / 85) * 4.5 * w; k.stride = to.flat && u < 1 ? Math.sin(u * Math.PI * 2) * 14 : 0;
          }
        }
        // everyone in line (but for anyone put straight onto the logs, who's gone ahead): a little hop each, first to last, and off they go
        if (!going && line.length && line.length === all.filter(r => !r.ahead).length && line.every(r => r.there)) {
          ready += dt;
          line.forEach((r, i) => { const u = (ready - 300 - i * 220) / 260; if (u > 0 && u < 1) r.y -= Math.sin(u * Math.PI) * 6 * s; });
          if (ready > 750 + line.length * 220) { ready = 0; going = true; if (!crossing().length) beatT = BEAT; }
        } else ready = 0;
      },
    };
  }

  window.PlaygroundThings = Object.assign(window.PlaygroundThings || {}, { grassyMound, waterPlay, balanceLogs });
})();
