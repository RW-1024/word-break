/* Equipment for "Play at the playground" (playground.js, which says what a factory gets and returns):
   - Slide: the ladder climbs up and slides down; the top slides straight away; partway down slides from there.
     One kid on the ladder at a time, the rest line up beside it.
   - Swings: two baby swings (bucket seats), a big basket in the middle that they can all sit in together, and two ordinary
     ones. Any kid can go on any of them, and swings higher and higher.
   - Seesaw: two seats a side. Kids on one side only and that side goes down; someone on both sides and it goes up and down.
   - Fort: ladder up to a fort, monkey bars across to the other fort, then down the fireman's pole. Put on any
     part, they carry on from there.
   - Roundabout: kids on it go round and round.
   - Bouncy ducks: three ducks on springs; a kid on one bounces.
   - Tunnel: in one end, out the other, and seen through its round windows on the way.
   - Sandpit: they sit and dig, and a little pile grows.
   Each is drawn in units of its own, with the ground at 205; frame() works out where that is in the scene. */
(() => {
  const GROUND = 205;
  const nothing = () => {};
  const n1 = v => v.toFixed(1);
  // a drawing's own units, with mid in the middle: x, y and p say where a point of it is in the scene, and own() the other way
  function frame(at, mid) {
    const x = v => at.x + (v - mid) * at.s, y = v => at.y + (v - GROUND) * at.s;
    return {
      x, y, s: at.s, p: q => ({ x: x(q.x), y: y(q.y) }), own: q => ({ x: mid + (q.x - at.x) / at.s, y: GROUND + (q.y - at.y) / at.s }),
      art: html => `<g transform="translate(${n1(x(0))} ${n1(y(0))}) scale(${at.s})">${html}</g>`,
      box: (x0, y0, x1, y1) => ({ x0: x(x0), y0: y(y0), x1: x(x1), y1: y(y1) }),
    };
  }
  // a drawing in front of whoever is on it, in the same units
  const over = (kit, f, html) => { const g = kit.el('g', {}, f.art(html)); kit.front(g); return g; };
  const nearest = (list, far) => list.slice().sort((a, b) => far(a) - far(b))[0];
  const ladder = (x0, x1, top, steps, gap) => `<line x1="${x0}" y1="208" x2="${x0}" y2="${top}"/><line x1="${x1}" y1="208" x2="${x1}" y2="${top}"/>${Array.from({ length: steps }, (_, i) => `<line x1="${x0}" y1="${190 - i * gap}" x2="${x1}" y2="${190 - i * gap}"/>`).join('')}`;
  // one hand over the other up a ladder's sides, but never past the top of them (k.railTop, in the scene); wide: how far out the sides are
  const ladderPose = wide => ({ legs: () => 0, hands: k => {
    const c = k.c, sh = -c.shoulder, reach = 5 * Math.sin(k.y / k.size / 6), y = d => Math.max((k.railTop - k.y) / k.size, sh - 6 + d), ey = sh + 5;
    return [[-wide, y(-reach), -c.half - 3, ey], [wide, y(reach), c.half + 3, ey]];
  } });

  /* ---------- the slide ---------- */
  const SLIDE_D = 'M176 83 Q252 92 282 165 Q296 205 346 205 L372 205';
  function slide(kit, at) {
    const f = frame(at, 224), { x: X, y: Y } = f, DECK = Y(81);
    const lines = { climb: 'Climb!', upupup: 'Up, up, up!', wee: 'Wheee!', down: 'Down!' };
    let path, long, samples, climber = null;
    const queue = [];
    function lineUp() {
      if (!climber && queue.length) climb(queue.shift());
      queue.forEach((q, i) => { q.state = 'queued'; q.pose = 'stand'; kit.move(q, X(90 - i * 26), at.y, 350, 1).then(ok => { if (ok) { q.face = 1; kit.place(q); } }); });
    }
    async function climb(k) {
      climber = k; k.state = 'climb'; k.pose = 'stand';
      if (k.y < at.y - 1 && !await kit.fall(k, at.y)) return;
      if (!await kit.walk(k, X(123), at.y)) return;
      k.pose = 'slideLadder'; k.railTop = Y(68); kit.say(lines.upupup);
      if (!await kit.tween(k, 2000, u => { k.y = at.y + (DECK - at.y) * u; k.x = X(123 + Math.sin(u * Math.PI * 7) * 1.5); })) return;
      k.pose = 'stand';
      if (!await kit.move(k, X(142), DECK, 300)) return;
      climber = null; lineUp(); goTop(k);
    }
    async function goTop(k) {
      Object.assign(k, { state: 'slide', pose: 'slideSit', face: 1, x: kit.clamp(k.x, X(120), X(160)), y: DECK, rot: 0 }); kit.place(k);
      if (await kit.move(k, X(168), DECK, 350)) slideFrom(k, 0);
    }
    async function slideFrom(k, from) {
      Object.assign(k, { state: 'slide', pose: 'slideSit', face: 1 }); kit.say(lines.wee); kit.sfx('squeak');
      const ok = await kit.tween(k, 1600 * (1 - from / long) + 200, u => {
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, l = from + (long - from) * e;
        const a = path.getPointAtLength(l), b = path.getPointAtLength(Math.min(long, l + 3));
        k.x = X(a.x); k.y = Y(a.y - 3); if (l < long - 3) k.rot = Math.atan2(b.y - a.y, b.x - a.x) * 60 / Math.PI;
      });
      if (!ok) return;
      k.pose = 'stand'; k.rot = 0; k.y = at.y; kit.place(k); kit.say(lines.down); kit.sfx('pop');
      if (await kit.tween(k, 900, nothing)) kit.walkHome(k);
    }
    return {
      name: 'Slide!', lines, box: f.box(66, 30, 378, 212),
      poses: {
        slideLadder: ladderPose(11),
        slideSit: { seated: true, legs: () => -75, hands: ({ c }) => { const sh = kit.sitDrop(c) - c.shoulder; return [[c.arm * 0.6, sh + 7, -c.half + 3, sh + 7], [c.half + c.arm * 0.5, sh + 5, c.half + 2, sh + 6]]; } },
      },
      draw(g) {
        g.innerHTML = f.art(`<g stroke="#546e7a" stroke-width="5" stroke-linecap="round">${ladder(112, 134, 66, 7, 17)}
          <line x1="172" y1="86" x2="172" y2="208"/><line x1="112" y1="66" x2="172" y2="66"/><line x1="172" y1="66" x2="172" y2="84"/></g>
          <rect x="106" y="80" width="72" height="8" rx="2" fill="#e53935"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fdd835" stroke-width="14" stroke-linecap="round"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fbc02d" stroke-width="4" stroke-linecap="round" transform="translate(0 -6)"/>
          <path class="track" d="${SLIDE_D}" fill="none" stroke="none"/>`);
        path = g.querySelector('.track'); long = path.getTotalLength();
        samples = Array.from({ length: 41 }, (_, i) => { const p = path.getPointAtLength(long * i / 40); return { x: p.x, y: p.y, l: long * i / 40 }; });
      },
      reset() { queue.length = 0; climber = null; },
      take(k) { const i = queue.indexOf(k); if (i >= 0) queue.splice(i, 1); if (climber === k) climber = null; if (i >= 0 || !climber) lineUp(); },
      drop(k, at0) {
        const p = f.own(at0), far = s => Math.hypot(s.x - p.x, s.y - 16 - p.y), best = nearest(samples, far);   // their middle is a bit above the slide
        if (p.x > 138 && p.x < 190 && p.y < 110 || p.x > 100 && p.x < 190 && p.y < 84) goTop(k);
        else if (p.x > 160 && best.l < long * 0.85 && p.y < best.y + 30) slideFrom(k, best.l);
        else { k.state = 'queued'; queue.push(k); kit.say(lines.climb); lineUp(); }
        return true;
      },
    };
  }

  /* ---------- the swings ---------- */
  function swings(kit, at) {
    const f = frame(at, 200), TOP = 46, ROPE = 13;   // ROPE: how far each rope is from the middle of a swing
    const lines = { swing: 'Swing!', wee: 'Wheee!', basket: 'Big basket!', together: 'All together!' };
    // x: where it hangs from; len: how long its ropes are; most: how high it goes; seats: how far along each place is.
    // They all keep time, so neighbours don't bump
    const all = [{ x: 58, kind: 'baby', col: '#fb8c00' }, { x: 103, kind: 'baby', col: '#8e24aa' }, { x: 200, kind: 'basket', col: '#00acc1' }, { x: 296, kind: 'big', col: '#43a047' }, { x: 345, kind: 'big', col: '#1e88e5' }];
    for (const w of all) Object.assign(w, { baby: { len: 92, most: 15, seats: [0] }, basket: { len: 119, most: 10, seats: [-25, 0, 25] }, big: { len: 113, most: 19, seats: [0] } }[w.kind], { a: 0, amp: 0, ph: 0, wees: 0, last: 0 });
    const art = {
      baby: w => `<path d="M${w.x - ROPE} ${TOP} V${TOP + w.len - 12} M${w.x + ROPE} ${TOP} V${TOP + w.len - 12}" stroke="#90a4ae" stroke-width="2" stroke-dasharray="3 1.5"/>`,
      big: w => `<path d="M${w.x - ROPE} ${TOP} V${TOP + w.len} M${w.x + ROPE} ${TOP} V${TOP + w.len}" stroke="#90a4ae" stroke-width="2" stroke-dasharray="3 1.5"/><rect x="${w.x - 16}" y="${TOP + w.len - 2}" width="32" height="6" rx="2" fill="${w.col}"/>`,
      basket: w => `<path d="M${w.x - 30} ${TOP} L${w.x - 46} ${TOP + w.len - 10} M${w.x + 30} ${TOP} L${w.x + 46} ${TOP + w.len - 10} M${w.x - 30} ${TOP} L${w.x - 36} ${TOP + w.len - 16} M${w.x + 30} ${TOP} L${w.x + 36} ${TOP + w.len - 16}" stroke="#90a4ae" stroke-width="2" stroke-dasharray="3 1.5"/><ellipse cx="${w.x}" cy="${TOP + w.len - 9}" rx="46" ry="8" fill="#006978" stroke="${w.col}" stroke-width="4"/>`,
    };
    // the near side, in front of whoever is sitting in it
    const near = {
      baby: w => { const y = TOP + w.len; return `<path d="M${w.x - 15} ${y - 13} H${w.x + 15} L${w.x + 12} ${y + 1} Q${w.x} ${y + 6} ${w.x - 12} ${y + 1} Z" fill="${w.col}"/><path d="M${w.x - 15} ${y - 12} H${w.x + 15}" stroke="#ffffff" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round"/>`; },
      basket: w => {
        const y = TOP + w.len - 9, rope = [-30, -15, 0, 15, 30].map(d => `M${w.x + d} ${y + 8 - Math.abs(d) / 12} L${w.x + d * 0.72 - 5} ${y + 17 - Math.abs(d) / 12} M${w.x + d} ${y + 8 - Math.abs(d) / 12} L${w.x + d * 0.72 + 5} ${y + 17 - Math.abs(d) / 12}`).join(' ');
        return `<path d="M${w.x - 46} ${y} Q${w.x - 40} ${y + 19} ${w.x} ${y + 19} Q${w.x + 40} ${y + 19} ${w.x + 46} ${y} Q${w.x + 30} ${y + 8} ${w.x} ${y + 8} Q${w.x - 30} ${y + 8} ${w.x - 46} ${y} Z" fill="#00838f"/><path d="${rope}" stroke="#80deea" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M${w.x - 46} ${y} Q${w.x - 32} ${y + 8} ${w.x} ${y + 8} Q${w.x + 32} ${y + 8} ${w.x + 46} ${y}" fill="none" stroke="${w.col}" stroke-width="5" stroke-linecap="round"/><path d="M${w.x - 38} ${y + 4.5} Q${w.x} ${y + 9.5} ${w.x + 38} ${y + 4.5}" fill="none" stroke="#b2ebf2" stroke-width="1.4" stroke-linecap="round"/>`;
      },
    };
    const aFrame = x => `<line x1="${x}" y1="${TOP}" x2="${x - 15}" y2="208"/><line x1="${x}" y1="${TOP}" x2="${x + 15}" y2="208"/>`;
    const riding = s => s.kid && s.kid.state === 'ride' && s.kid.ride;
    const places = all.flatMap(w => w.places = w.seats.map(dx => ({ w, dx, kid: null })));
    const clear = () => { for (const s of places) s.kid = null; for (const w of all) Object.assign(w, { a: 0, amp: 0, ph: 0, wees: 0, last: 0 }); };
    const dropped = (c, x, y) => [[-x, y, -c.half - 4, (kit.sitDrop(c) - c.shoulder + y) / 2], [x, y, c.half + 4, (kit.sitDrop(c) - c.shoulder + y) / 2]];
    return {
      name: 'Swings!', lines, box: f.box(20, 46, 380, 208),
      poses: {
        swingBig: { seated: true, legs: () => -75, hands: ({ c }) => { const sh = kit.sitDrop(c) - c.shoulder; return kit.both(ROPE, sh - 3, c.half + 4, sh + 5); } },
        swingBaby: { seated: true, legs: () => 0, hands: ({ c }) => dropped(c, c.half + 1, -11) },   // on the edge of the bucket
        swingBasket: { seated: true, hideLegs: true, legs: () => 0, hands: ({ c }) => dropped(c, c.half + 1, -5) },   // legs down in the net, hands on the edge
      },
      draw(g) {
        g.innerHTML = f.art(`<g stroke="#546e7a" stroke-width="5" stroke-linecap="round">${aFrame(30)}${aFrame(143)}${aFrame(257)}${aFrame(372)}<line x1="22" y1="${TOP}" x2="380" y2="${TOP}" stroke="#e53935" stroke-width="7"/></g>`
          + all.map(w => `<g class="swing">${art[w.kind](w)}</g>`).join(''));
        g.querySelectorAll('.swing').forEach((e, i) => { all[i].g = e; });
        for (const w of all) if (near[w.kind]) w.front = over(kit, f, `<g class="near">${near[w.kind](w)}</g>`).querySelector('.near');
      },
      reset: clear,
      take(k) { for (const s of places) if (s.kid === k) s.kid = null; },
      drop(k, at0) {
        const p = f.own(at0), s = nearest(places.filter(s => !s.kid), s => Math.max(0, Math.abs(p.x - s.w.x) - (s.w.kind === 'basket' ? 46 : 16)) * 100 + Math.abs(p.x - s.w.x - s.dx)), w = s.w;
        s.kid = k; w.wees = 0;
        const pose = { baby: 'swingBaby', big: 'swingBig', basket: 'swingBasket' }[w.kind], low = w.kind === 'basket' ? 1 : 3;
        kit.getOn(k, () => { const q = f.p(kit.rot(w.x, TOP, w.x + s.dx, TOP + w.len - low, -w.a)); return { x: q.x, y: q.y, rot: -w.a, face: 1 }; }, pose)
          .then(ok => { if (ok) kit.say(w.places.length < 2 ? lines.swing : w.places.every(s => s.kid) ? lines.together : lines.basket); });
        return true;
      },
      tick(t, dt) {
        for (const w of all) {
          const on = w.places.some(riding);
          w.amp += ((on ? w.most : 0) - w.amp) * Math.min(1, dt / (on ? 2500 : 1200)); if (!on && w.amp < 0.05) w.amp = 0;
          w.a = w.amp * Math.sin(t / 2600 * Math.PI * 2);
          const c = Math.sign(Math.cos(t / 2600 * Math.PI * 2));
          if (on && c < 0 && w.last > 0 && w.amp > w.most * 0.46 && w.wees < 3) { w.wees++; kit.say(lines.wee); }
          w.last = c;
          const turn = `rotate(${(-w.a).toFixed(2)} ${w.x} ${TOP})`;
          kit.set(w.g, 'transform', turn);
          if (w.front) kit.set(w.front, 'transform', turn);
        }
      },
    };
  }

  /* ---------- the seesaw: two seats a side ---------- */
  function seesaw(kit, at) {
    const f = frame(at, 200), P = { x: 200, y: 182 }, HALF = 126, MAX = 11, lines = { up: 'Up!', down: 'Down!' };
    const seats = [-108, -66, 66, 108].map(x => ({ x, side: x < 0 ? 'L' : 'R', kid: null }));
    let plank, angle = 0, rockT = 0, rocks = 0, lastSign = 0, rocking = false;
    const count = side => seats.filter(s => s.side === side && s.kid).length;
    return {
      name: 'Seesaw!', lines, box: f.box(62, 110, 338, 212),
      // leaning on the handle in front of them
      poses: { seesawSit: { seated: true, legs: () => -75, hands: ({ c }) => { const sh = kit.sitDrop(c) - c.shoulder; return [[11, -12, 2, sh + 7], [14, -12, c.half + 1, sh + 6]]; } } },
      draw(g) {
        // each seat has a handle in front of it, towards the middle
        g.innerHTML = f.art(`<path d="M184 208 L200 180 L216 208 Z" fill="#8d6e63" stroke="#5d4037" stroke-width="2" stroke-linejoin="round"/>
          <g class="plank"><rect x="${-HALF}" y="-4" width="${HALF * 2}" height="8" rx="3" fill="#1e88e5"/>
          ${seats.map(s => `<rect x="${s.x - 10}" y="-6" width="20" height="4" rx="2" fill="#fdd835"/>`).join('')}
          <path d="${seats.map(s => { const d = Math.sign(s.x); return `M${s.x - d * 18} -4 v-12 h${d * 8}`; }).join(' ')}" stroke="#546e7a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
          <circle cx="200" cy="182" r="4" fill="#37474f"/>`);
        plank = g.querySelector('.plank'); this.tick(0, 0);
      },
      take(k) {
        const s = seats.find(s => s.kid === k); if (!s) return;
        const was = count('L') && count('R'); s.kid = null;
        if (was && !count(s.side)) kit.say(lines.down);   // the other side comes down
      },
      reset() { for (const s of seats) s.kid = null; angle = 0; rocks = 0; rocking = false; },
      drop(k, at0) {
        // the nearest free seat on the side they were put; in the middle, the side with fewer on it
        const p = f.own(at0), side = p.x < 180 ? 'L' : p.x > 220 ? 'R' : count('L') > count('R') ? 'R' : 'L';
        const s = nearest(seats.filter(s => !s.kid), s => Math.abs(P.x + s.x - p.x) + (s.side === side ? 0 : 1000));
        s.kid = k;
        kit.getOn(k, () => { const q = f.p(kit.rot(P.x, P.y, P.x + s.x, P.y - 5, angle)); return { x: q.x, y: q.y, rot: angle, face: s.side === 'L' ? 1 : -1 }; }, 'seesawSit')
          .then(ok => { if (ok && s.kid === k) kit.say(count('L') && count('R') ? lines.up : lines.down); });
        return true;
      },
      tick(t, dt) {
        const on = side => seats.some(s => s.side === side && s.kid && s.kid.state === 'ride' && s.kid.ride);
        const seated = on('L') && on('R');
        if (seated && !rocking) {   // start rocking from where the plank is now
          rocking = true; rocks = 0; lastSign = 0;
          rockT = t - Math.asin(kit.clamp(-angle / MAX, -1, 1)) * 1300 / Math.PI;
        } else if (!seated) rocking = false;
        let target;
        if (rocking) {
          const w = (t - rockT) / 1300 * Math.PI;
          target = -MAX * Math.sin(w);
          const sign = Math.sign(Math.cos(w));   // turns at the top and bottom
          if (sign !== lastSign) { if (lastSign && rocks < 6) kit.say(rocks % 2 ? lines.up : lines.down); if (lastSign) rocks++; lastSign = sign; }
        } else target = count('L') && count('R') ? angle : count('L') ? -MAX : count('R') ? MAX : 0;
        angle += (target - angle) * (rocking ? 1 : Math.min(1, dt / 120));
        kit.set(plank, 'transform', `translate(${P.x} ${P.y}) rotate(${angle.toFixed(2)})`);
      },
    };
  }

  /* ---------- the fort: ladder up, monkey bars across, the other fort, the fireman's pole down ---------- */
  function fort(kit, at) {
    const f = frame(at, 196), { x: X, y: Y, s: S } = f, DECK = 110, BAR = 70, BX0 = 128, BX1 = 272, POLE = 332, RAIL = DECK - 24;   // RAIL: the top of the ladder's sides
    const lines = { climb: 'Climb!', upupup: 'Up, up, up!', swingswing: 'Swing, swing!', whoosh: 'Whoosh!', down: 'Down!' };
    const poleGap = c => c.half + 2.5;   // how far beside the pole they slide down
    const tower = (x0, col) => `<g stroke="#795548" stroke-width="5" stroke-linecap="round"><line x1="${x0}" y1="208" x2="${x0}" y2="48"/><line x1="${x0 + 44}" y1="208" x2="${x0 + 44}" y2="48"/></g>
      <rect x="${x0 - 4}" y="${DECK}" width="52" height="7" rx="2" fill="#8d6e63"/>
      <path d="M${x0} ${DECK - 2} v-18 M${x0 + 44} ${DECK - 2} v-18 M${x0} ${DECK - 14} h44" stroke="#a1887f" stroke-width="3" fill="none"/>
      <path d="M${x0 - 8} 48 L${x0 + 22} 24 L${x0 + 52} 48 Z" fill="${col}"/>`;
    const steps = ['ladder', 'deckA', 'bars', 'deckB', 'pole'];
    async function go(k, from, p) {
      k.state = 'climb'; k.pose = 'stand'; k.rot = 0;
      for (const step of steps.slice(steps.indexOf(from))) {
        const first = step === from;
        if (step === 'ladder') {
          kit.say(lines.climb);
          if (k.y < at.y - 1 && !await kit.fall(k, at.y)) return;
          if (!await kit.walk(k, X(64), at.y)) return;
          k.pose = 'fortLadder'; k.railTop = Y(RAIL + 2); kit.say(lines.upupup);
          if (!await kit.tween(k, 1500, u => { k.y = at.y + (Y(DECK) - at.y) * u; })) return;
          k.pose = 'stand';
        } else if (step === 'deckA') {
          if (first) { k.y = Y(DECK); k.x = kit.clamp(k.x, X(88), X(124)); kit.place(k); }
          if (!await kit.walk(k, X(122), Y(DECK))) return;
        } else if (step === 'bars') {
          const hangY = Y(BAR) + (k.c.head + k.c.r + 3) * S, end = X(BX1 - 6);   // where their feet are, with their head just under the bar
          k.barY = Y(BAR); k.pose = 'fortHang'; k.face = 1; kit.say(lines.swingswing);
          if (!await kit.move(k, first ? X(kit.clamp(p.x, BX0 + 6, BX1 - 6)) : X(BX0 + 4), hangY, 250)) return;
          k.face = 1;
          while (k.x < end - 0.1) {
            const from = k.x, to = Math.min(end, from + 18.5 * S);
            if (!await kit.tween(k, 420, u => { k.x = from + (to - from) * u; k.y = hangY + Math.sin(u * Math.PI) * -3 * S; })) return;
          }
          k.pose = 'stand'; kit.sfx('pop');
          if (!await kit.move(k, X(BX1 + 10), Y(DECK), 300)) return;
        } else if (step === 'deckB') {
          if (first) { k.y = Y(DECK); k.x = kit.clamp(k.x, X(BX1 + 4), X(314)); kit.place(k); }
          if (!await kit.walk(k, X(322), Y(DECK))) return;
        } else {
          const y0 = first ? kit.clamp(k.y, Y(DECK), at.y) : Y(DECK);
          if (!await kit.move(k, X(POLE) + poleGap(k.c) * S, y0, 250)) return;
          k.pose = 'fortPole'; k.face = -1; kit.say(lines.whoosh); kit.sfx('squeak');
          if (!await kit.tween(k, 300 + (at.y - y0) * 8, u => { k.y = y0 + (at.y - y0) * u * u; })) return;
          k.pose = 'stand'; kit.place(k); kit.say(lines.down);
          if (await kit.tween(k, 800, nothing)) kit.walkHome(k);
        }
      }
    }
    return {
      name: 'Monkey bars!', lines, box: f.box(40, 24, 352, 212),
      poses: {
        fortLadder: ladderPose(11),
        fortHang: { legs: k => Math.sin(k.x / 7) * 14, hands: k => kit.both(12.5, (k.barY - k.y) / k.size, k.c.r + 4, -k.c.head + 2) },
        fortPole: { legs: () => -20, hands: ({ c }) => { const sh = -c.shoulder; return [[poleGap(c), sh + 9, 1, sh + 9], [poleGap(c), sh + 2, c.half + 1, sh + 6]]; } },
      },
      draw(g) {
        const bars = Array.from({ length: 8 }, (_, i) => `<circle cx="${BX0 + 10 + i * 18.5}" cy="${BAR}" r="3" fill="#fdd835" stroke="#455a64" stroke-width="1.5"/>`).join('');
        g.innerHTML = f.art(tower(84, '#e53935') + tower(272, '#1e88e5')
          + `<g stroke="#546e7a" stroke-width="4" stroke-linecap="round">${ladder(53, 75, RAIL, 5, 18)}</g>
          <line x1="${BX0}" y1="${BAR}" x2="${BX1}" y2="${BAR}" stroke="#455a64" stroke-width="5" stroke-linecap="round"/>${bars}
          <path d="M316 92 H${POLE} V208" stroke="#b0bec5" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
      },
      reset: nothing, take: nothing,
      drop(k, at0) {
        const p = f.own(at0), high = p.y < DECK + 14;
        go(k, p.x < 78 ? 'ladder' : p.x < BX0 ? (high ? 'deckA' : 'ladder') : p.x <= BX1 ? (p.y < BAR + 80 ? 'bars' : 'ladder') : p.x < POLE - 12 && high ? 'deckB' : 'pole', p);
        return true;
      },
    };
  }

  /* ---------- the roundabout ---------- */
  function roundabout(kit, at) {
    const f = frame(at, 200), CX = 200, CY = 190, RX = 78, RY = 14, R = 0.68, lines = { round: 'Round and round!' };
    let posts, spin = 0, speed = 0, riders = [], said = 0;
    const post = i => `<line class="post" x1="0" y1="0" x2="0" y2="-24" stroke="${i % 2 ? '#fdd835' : '#29b6f6'}" stroke-width="4" stroke-linecap="round"/>`;
    return {
      name: 'Roundabout!', lines, box: f.box(106, 112, 294, 214), poses: {},
      draw(g) {
        g.innerHTML = f.art(`<ellipse cx="${CX}" cy="${CY + 6}" rx="${RX}" ry="${RY}" fill="#c62828"/><rect x="${CX - RX}" y="${CY}" width="${RX * 2}" height="6" fill="#c62828"/>
          <ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="#ef5350"/>${[0, 1, 2, 3].map(post).join('')}
          <line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - 40}" stroke="#546e7a" stroke-width="5" stroke-linecap="round"/><circle cx="${CX}" cy="${CY - 42}" r="5" fill="#fdd835"/>`);
        // each post is there twice: behind the kids, and in front of them for when it comes round the near side
        const front = over(kit, f, [0, 1, 2, 3].map(post).join(''));
        posts = [...g.querySelectorAll('.post')].map((e, i) => ({ behind: e, front: front.querySelectorAll('.post')[i] }));
        this.tick(0, 0);
      },
      reset() { riders = []; spin = 0; speed = 0; },
      take(k) { riders = riders.filter(r => r.k !== k); },
      drop(k, at0) {
        // where they were put, or as near as there's room
        const wanted = Math.acos(kit.clamp((f.own(at0).x - CX) / (RX * R), -1, 1)) - spin, apart = (a, b) => Math.acos(Math.cos(a - b));
        const th = nearest([0, 1, -1, 2, -2, 3].map(i => wanted + i * Math.PI / 3).filter(a => riders.every(r => apart(r.th, a) > 1.2)), a => apart(a, wanted)) ?? wanted, r = { k, th };
        riders.push(r);
        kit.getOn(k, () => { const a = r.th + spin, sn = Math.sin(a); return { ...f.p({ x: CX + RX * R * Math.cos(a), y: CY + RY * R * sn - 1 }), rot: 0, face: sn > 0 ? -1 : 1 }; }, 'stand')
          .then(ok => { if (ok && (riders.length === 1 || Date.now() - said > 4000)) { said = Date.now(); kit.say(lines.round); } });
        return true;
      },
      tick(t, dt) {
        const on = riders.some(r => r.k.state === 'ride');
        // whoever is further round the back is drawn behind, so a tall one there doesn't hide a small one in front
        const order = riders.filter(r => r.k.state === 'ride').map(r => r.k).sort((a, b) => a.y - b.y);
        for (let i = order.length - 1; i > 0; i--) if (order[i].g.compareDocumentPosition(order[i - 1].g) & Node.DOCUMENT_POSITION_FOLLOWING) order[i].g.before(order[i - 1].g);
        speed += ((on ? 1.3 : 0) - speed) * Math.min(1, dt / 900); if (!on && speed < 0.01) speed = 0;
        spin += speed * dt / 1000;
        posts.forEach((p, i) => {
          const a = spin + i * Math.PI / 2, near = Math.sin(a) > 0, where = `translate(${n1(CX + RX * 0.86 * Math.cos(a))} ${n1(CY + RY * 0.86 * Math.sin(a))})`;
          kit.set(p.behind, 'transform', where); kit.set(p.front, 'transform', where); kit.set(p.front, 'display', near ? 'inline' : 'none');
        });
      },
    };
  }

  /* ---------- three bouncy ducks on springs ---------- */
  function ducks(kit, at) {
    const f = frame(at, 198), BASE = 207, all = [{ x: 84, col: '#fdd835' }, { x: 196, col: '#f48fb1' }, { x: 308, col: '#4fc3f7' }], lines = { boing: 'Boing!' };
    return {
      name: 'Bouncy ducks!', lines, box: f.box(38, 128, 356, 214),
      poses: { duckSit: { seated: true, legs: () => -40, hands: ({ c }) => { const sh = kit.sitDrop(c) - c.shoulder; return [[11, -9, 2, sh + 8], [14, -9, c.half + 1, sh + 7]]; } } },
      draw(g) {
        g.innerHTML = f.art(all.map(d => `<path d="M${d.x - 9} ${BASE} h18" stroke="#546e7a" stroke-width="5" stroke-linecap="round"/>
          <g class="duck"><path d="M${d.x} ${BASE - 2} ${Array.from({ length: 5 }, (_, j) => `L${d.x + (j % 2 ? -7 : 7)} ${BASE - 6 - j * 5}`).join(' ')} L${d.x} ${BASE - 30}" stroke="#90a4ae" stroke-width="3" fill="none" stroke-linejoin="round"/>
          <ellipse cx="${d.x}" cy="${BASE - 38}" rx="25" ry="13" fill="${d.col}"/><path d="M${d.x - 24} ${BASE - 42} l-8 -6 l2 10 Z" fill="${d.col}"/>
          <circle cx="${d.x + 22}" cy="${BASE - 56}" r="10" fill="${d.col}"/><path d="M${d.x + 30} ${BASE - 58} l10 3 l-10 3 Z" fill="#ff8f00"/><circle cx="${d.x + 24}" cy="${BASE - 59}" r="1.8" fill="#263238"/>
          <path d="M${d.x + 12} ${BASE - 50} v-8 h-6" stroke="#e53935" stroke-width="3" fill="none" stroke-linecap="round"/></g>`).join(''));
        g.querySelectorAll('.duck').forEach((e, i) => { all[i].g = e; });
      },
      reset() { for (const d of all) Object.assign(d, { a: 0, amp: 0, ph: 0, kid: null, boings: 0, last: 0 }); },
      take(k) { for (const d of all) if (d.kid === k) d.kid = null; },
      drop(k, at0) {
        const p = f.own(at0), d = nearest(all.filter(d => !d.kid), d => Math.abs(p.x - d.x));
        d.kid = k; d.boings = 0;
        kit.getOn(k, () => ({ ...f.p(kit.rot(d.x, BASE, d.x - 4, 158, d.a)), rot: d.a, face: 1 }), 'duckSit').then(ok => { if (ok) kit.say(lines.boing); });
        return true;
      },
      tick(t, dt) {
        for (const d of all) {
          const on = d.kid && d.kid.state === 'ride' && d.kid.ride;
          d.amp += ((on ? 12 : 0) - d.amp) * Math.min(1, dt / (on ? 600 : 900)); if (!on && d.amp < 0.05) d.amp = 0;
          d.ph += dt / 1000 * Math.PI * 2 / 1.1;
          d.a = d.amp * Math.sin(d.ph);
          const c = Math.sign(Math.cos(d.ph));
          if (on && c < 0 && d.last > 0 && d.boings < 3) { d.boings++; if (d.boings > 1) kit.say(lines.boing); }
          d.last = c;
          kit.set(d.g, 'transform', `rotate(${d.a.toFixed(2)} ${d.x} ${BASE})`);
        }
      },
    };
  }

  /* ---------- the tunnel: in one end, out the other ---------- */
  function tunnel(kit, at) {
    const f = frame(at, 200), { x: X, y: Y, s: S } = f, X0 = 132, X1 = 268, TOP = 166, BOT = 207, MID = (TOP + BOT) / 2, lines = { in: 'In!', out: 'Out!' };
    const inside = new Set();
    let tubes = [];
    // on their tummy: lying along the way they're going, from their feet to their head
    async function crawl(k, dir) {
      const a = X(dir > 0 ? X0 : X1), b = X(dir > 0 ? X1 : X0), long = (k.c.head + k.c.r) * S, low = Y(MID + 5);
      k.state = 'crawl'; k.pose = 'stand'; k.rot = 0;
      if (k.y < at.y - 1 && !await kit.fall(k, at.y)) return;
      if (!await kit.walk(k, a - dir * (long * 0.85 + 8 * S), at.y)) return;
      k.face = dir; k.pose = 'tunnelCrawl'; k.anim = 0;
      if (!await kit.tween(k, 400, u => { k.rot = dir * 90 * u; k.y = at.y + (low - at.y) * u; })) return;
      kit.say(lines.in); inside.add(k);
      const from = k.x, to = b + dir * 24 * S;   // far enough out to stand up beside it
      const ok = await kit.tween(k, Math.abs(to - from) * 14 / S, u => { k.x = from + (to - from) * u; k.anim = u * 34; k.y = low + Math.sin(u * 34) * 1.2 * S; });
      inside.delete(k); if (!ok) return;
      kit.say(lines.out); kit.sfx('pop'); k.face = dir;
      if (!await kit.tween(k, 400, u => { k.rot = dir * 90 * (1 - u); k.y = low + (at.y - low) * u; })) return;
      k.pose = 'stand'; kit.place(k);
      if (await kit.tween(k, 900, nothing)) kit.walkHome(k);
    }
    return {
      name: 'Tunnel!', lines, box: f.box(X0 - 44, TOP - 50, X1 + 44, BOT + 6),
      poses: { tunnelCrawl: { legs: k => Math.sin(k.anim) * 10, hands: ({ c, anim }) => { const reach = 4 * Math.sin(anim), y = -c.head - c.r; return [[-7, y - 1 + reach, -c.r - 2, y + 9], [7, y - 1 - reach, c.r + 2, y + 9]]; } } },
      draw(g) {
        const H = (BOT - TOP) / 2, ring = (x, r, col) => `<ellipse cx="${x}" cy="${MID}" rx="${9 - r}" ry="${H - r}" fill="${col}"/>`, hole = x => `M${x - 13} ${MID} a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z`, holes = [165, 200, 235];
        g.innerHTML = f.art(`<g class="tube"><rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${BOT - TOP}" fill="#4e342e"/>${ring(X0, 0, '#ef5350')}${ring(X0, 3, '#4e342e')}${ring(X1, 0, '#ef5350')}${ring(X1, 3, '#4e342e')}</g>`);
        // the near side, with round windows in it and the near half of each end
        const end = x => `<path d="M${x} ${TOP} a9 ${H} 0 0 1 0 ${BOT - TOP}" fill="none" stroke="#c62828" stroke-width="3.5"/>`;
        const front = over(kit, f, `<g class="tube"><path d="M${X0} ${TOP} H${X1} A9 ${H} 0 0 1 ${X1} ${BOT} H${X0} A9 ${H} 0 0 0 ${X0} ${TOP} Z ${holes.map(hole).join(' ')}" fill="#ef5350" fill-rule="evenodd"/>
          <path d="M${X0 + 4} ${TOP + 5} H${X1 + 4}" stroke="#ff8a80" stroke-width="3" stroke-linecap="round"/>${holes.map(x => `<circle cx="${x}" cy="${MID}" r="13" fill="none" stroke="#c62828" stroke-width="3"/>`).join('')}${end(X0)}${end(X1)}</g>`);
        tubes = [g.querySelector('.tube'), front.querySelector('.tube')];
      },
      reset() { inside.clear(); }, take(k) { inside.delete(k); },
      drop(k, p) { crawl(k, p.x < at.x ? 1 : -1); return true; },
      tick(t) { const shake = inside.size ? `translate(0 ${(Math.sin(t / 90) * 0.8).toFixed(1)})` : ''; for (const e of tubes) kit.set(e, 'transform', shake); },
    };
  }

  /* ---------- the sandpit: sit and dig, and a pile grows beside them ---------- */
  function sandpit(kit, at) {
    const f = frame(at, 200), X0 = 96, X1 = 304, TOP = 180, BOT = 210, lines = { dig: 'Dig!', digdig: 'Dig, dig!' };
    const spots = [120, 166, 212, 256].map(x => ({ x, size: 0, kid: null, digs: 0, nextSay: 0 }));
    return {
      name: 'Sandpit!', lines, box: f.box(X0 - 8, 118, X1 + 8, 214),
      poses: { sandDig: { seated: true, legs: () => -75, hands: k => { const c = k.c, s = Math.sin(k.anim || 0), sh = kit.sitDrop(c) - c.shoulder, reach = c.half + c.arm * 0.7; return [[reach - 7, -3 + 3 * s, 0, sh + 8], [reach, -2 - 3 * s, c.half + 2, sh + 6]]; } } },
      draw(g) {
        g.innerHTML = f.art(`<rect x="${X0 - 6}" y="${TOP - 4}" width="${X1 - X0 + 12}" height="${BOT - TOP + 6}" rx="3" fill="#8d6e63"/>
          <rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${BOT - TOP - 2}" rx="2" fill="#ffe082"/>
          <path d="M283 198 l-3 -14 h20 l-3 14 Z" fill="#e53935"/><path d="M281 184 Q290 176 299 184" stroke="#e53935" stroke-width="1.5" fill="none"/>
          <path d="M108 200 l-6 -16" stroke="#1e88e5" stroke-width="2.5" stroke-linecap="round"/><path d="M100 183 l-3 -7 l6 -2 l2 7 Z" fill="#1e88e5"/>`);
        const piles = over(kit, f, spots.map(s => `<ellipse class="pile" cx="${s.x + 23}" cy="202" rx="0" ry="0" fill="#ffca28"/>`).join('')).querySelectorAll('.pile');
        spots.forEach((s, i) => { s.pile = piles[i]; });
      },
      reset() { for (const s of spots) Object.assign(s, { size: 0, kid: null }); },
      take(k) { for (const s of spots) if (s.kid === k) s.kid = null; },   // the pile stays for the next one
      drop(k, at0) {
        const p = f.own(at0), s = nearest(spots.filter(s => !s.kid), s => Math.abs(s.x - p.x));
        Object.assign(s, { kid: k, digs: 0, nextSay: performance.now() + 4000 }); k.anim = 0;
        kit.getOn(k, () => ({ ...f.p({ x: s.x, y: 197 }), rot: 0, face: 1 }), 'sandDig').then(ok => { if (ok) kit.say(lines.dig); });
        return true;
      },
      tick(t, dt) {
        for (const s of spots) {
          if (s.kid && s.kid.state === 'ride') {
            s.size = Math.min(1, s.size + dt / 12000); s.kid.anim = t / 160;
            if (t > s.nextSay && s.digs < 2) { s.digs++; s.nextSay = t + 6000; kit.say(lines.digdig); }
          }
          kit.set(s.pile, 'rx', n1(s.size && 3 + s.size * 9)); kit.set(s.pile, 'ry', n1(s.size && 1.5 + s.size * 6));
        }
      },
    };
  }

  window.PlaygroundThings = Object.assign(window.PlaygroundThings || {}, { slide, swings, seesaw, fort, roundabout, ducks, tunnel, sandpit });
})();
