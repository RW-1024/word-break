/* Play on the slide: free play in a playground. Three kids wait on the path at the bottom; drag one onto the
   equipment and they do what fits where they were put, with a word or two said about it. Arrows at the sides
   change the equipment (the slide, the seesaw). Birds fly past now and then; tapping one says "Bird!".
   No goal and no wrong answers. In a break it hands back after playMs, once nobody is mid-climb or mid-slide.
   Slide: the ladder (anywhere on it) climbs up and slides down; the top slides straight away; partway down the
   slide slides from there; the sky or grass hops down; the path walks home. One kid on the ladder at a time,
   the rest line up beside it.
   Seesaw: one kid on and that side goes down; two on and it goes up and down.
   Playground.start({ root, say(text), sfx(kind), playMs, onDone({ tries }) })  Playground.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // what it says: single words and short action words
  const LINES = {
    slide: 'Slide!', seesaw: 'Seesaw!',
    climb: 'Climb!', upupup: 'Up, up, up!', wee: 'Wheee!', down: 'Down!', jump: 'Jump!',
    seesawDown: 'Down!', seesawUp: 'Up!', bird: 'Bird!', bye: 'Bye bye!',
  };
  const CSS = `
  .pg { position: absolute; inset: 0; background: #8fd3f7; touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; }
  .pg > svg { width: 100%; height: 100%; display: block; touch-action: none; overflow: visible; }
  .pg .kid, .pg .arrow, .pg .bird { cursor: pointer; }
  .pg .bird .wing { animation: pgFlap .3s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
  .pg .bird.flee .wing { animation-duration: .12s; }
  @keyframes pgFlap { from { transform: scaleY(1); } to { transform: scaleY(-.7); } }
  .pg .arrow circle { transition: transform .15s; transform-box: fill-box; transform-origin: center; }
  .pg .arrow:active circle { transform: scale(.9); }
  .pg .eq { animation: pgIn .5s ease-out; }
  @keyframes pgIn { from { opacity: 0; } to { opacity: 1; } }
  `;
  const G = 205;          // where feet stand on the grass
  const PATH_Y = 246;     // where the kids wait at the bottom
  const KIDS = [
    { shirt: '#7e57c2', pants: '#37474f', skin: '#f2c9a0', hair: '#6d4c41', style: 'short' },
    { shirt: '#26a69a', pants: '#5d4037', skin: '#c68b59', hair: '#212121', style: 'puffs' },
    { shirt: '#ff8f00', pants: '#1565c0', skin: '#ffdbb5', hair: '#f9a825', style: 'bun' },
  ];
  const HOMES = [150, 200, 250];
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (tag, attrs, html) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };

  function kidSVG(c) {
    const hair = c.style === 'puffs' ? `<circle cx="-10" cy="-50" r="5.5" fill="${c.hair}"/><circle cx="10" cy="-50" r="5.5" fill="${c.hair}"/><path d="M-10 -43 A10 10 0 0 1 10 -43 Q0 -48 -10 -43Z" fill="${c.hair}"/>`
      : c.style === 'bun' ? `<circle cy="-55" r="5" fill="${c.hair}"/><path d="M-10.5 -42 A10.5 10.5 0 0 1 10.5 -42 Q4 -47 -10.5 -40Z" fill="${c.hair}"/>`
      : `<path d="M-10.5 -41 A10.5 10.5 0 0 1 10.5 -41 Q10 -47 4 -46 Q-4 -50 -10.5 -41Z" fill="${c.hair}"/>`;
    return `<rect x="-18" y="-60" width="36" height="66" fill="transparent"/>
      <g class="legs"><path d="M-4 -15 L-4 -1 M4 -15 L4 -1" stroke="${c.pants}" stroke-width="6" stroke-linecap="round"/>
        <path d="M-6 0 h4 M4 0 h4" stroke="#263238" stroke-width="4" stroke-linecap="round"/></g>
      <g class="arms"><path d="M-9 -29 L-13 -18 M9 -29 L13 -18" stroke="${c.skin}" stroke-width="4.5" stroke-linecap="round"/></g>
      <rect x="-10" y="-33" width="20" height="20" rx="6" fill="${c.shirt}"/>
      <circle cy="-41" r="10.5" fill="${c.skin}"/>${hair}
      <circle cx="3" cy="-41" r="1.5" fill="#263238"/><circle cx="-4" cy="-41" r="1.5" fill="#263238"/>
      <path d="M-3 -36.5 Q0 -34 3 -36.5" stroke="#263238" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  }
  function place(k) {
    k.g.setAttribute('transform', `translate(${k.x.toFixed(1)} ${k.y.toFixed(1)}) rotate(${k.rot.toFixed(1)}) translate(0 ${k.sit ? 12 : 0}) scale(${k.face * (k.held ? 1.12 : 1)} ${k.held ? 1.12 : 1})`);
    k.legs.setAttribute('transform', k.sit ? 'rotate(-75 0 -15)' : '');
    k.arms.setAttribute('transform', k.sit ? 'rotate(-60 0 -29)' : k.climbing ? `rotate(${180 + Math.sin(k.y / 6) * 20} 0 -29)` : '');
  }
  // move a kid along f(u) for ms; false if something else took the kid over (or the game stopped)
  function tween(k, ms, f) {
    const s = st;
    return new Promise(res => {
      const t0 = performance.now(), tok = k.tok = {};
      (function step(t) {
        if (st !== s || k.tok !== tok) return res(false);
        const u = Math.min(1, (t - t0) / ms); f(u); place(k);
        if (u < 1) requestAnimationFrame(step); else res(true);
      })(t0);
    });
  }
  function move(k, x, y, ms, bob) {
    const x0 = k.x, y0 = k.y;
    if (x !== x0) k.face = x > x0 ? 1 : -1;
    return tween(k, ms, u => { k.x = x0 + (x - x0) * u; k.y = y0 + (y - y0) * u - (bob ? Math.abs(Math.sin(u * Math.PI * bob)) * 3 : 0); });
  }
  const say = t => { if (st) st.o.say(t); };
  const sfx = k => { if (st && st.o.sfx) st.o.sfx(k); };
  async function walkHome(k) {
    k.sit = false; k.rot = 0; k.state = 'walk';
    const [hx, hy] = k.home, dist = Math.hypot(hx - k.x, hy - k.y);
    if (k.y < G - 1) { if (!await tween(k, 300, (y0 => u => { k.y = y0 + (G - y0) * u * u; })(k.y))) return; }
    if (!await move(k, hx, k.y < PATH_Y - 20 ? G : k.y, Math.max(200, Math.abs(hx - k.x) * 9), Math.max(1, Math.round(dist / 25)))) return;
    if (!await move(k, hx, hy, 250)) return;
    k.face = 1; k.state = 'idle'; place(k);
  }

  /* ---------- the slide ---------- */
  const SLIDE_D = 'M176 83 Q252 92 282 165 Q296 205 346 205 L372 205';
  function slideEq() {
    let path, L, samples, busy = false;
    const queue = [];
    return {
      name: LINES.slide,
      draw(g) {
        const rungs = Array.from({ length: 7 }, (_, i) => `<line x1="112" y1="${190 - i * 17}" x2="134" y2="${190 - i * 17}"/>`).join('');
        g.innerHTML = `<g stroke="#546e7a" stroke-width="5" stroke-linecap="round"><line x1="112" y1="208" x2="112" y2="66"/><line x1="134" y1="208" x2="134" y2="66"/>${rungs}
          <line x1="172" y1="86" x2="172" y2="208"/><line x1="112" y1="66" x2="150" y2="66"/><line x1="134" y1="66" x2="172" y2="66"/><line x1="172" y1="66" x2="172" y2="84"/></g>
          <rect x="106" y="80" width="72" height="8" rx="2" fill="#e53935"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fdd835" stroke-width="14" stroke-linecap="round"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fbc02d" stroke-width="4" stroke-linecap="round" transform="translate(0 -6)"/>
          <path class="track" d="${SLIDE_D}" fill="none" stroke="none"/>`;
        path = g.querySelector('.track'); L = path.getTotalLength();
        samples = Array.from({ length: 81 }, (_, i) => { const p = path.getPointAtLength(L * i / 80); return { x: p.x, y: p.y, l: L * i / 80 }; });
      },
      busyKid: k => k.state === 'climb' || k.state === 'slide',
      take(k) { const i = queue.indexOf(k); if (i >= 0) { queue.splice(i, 1); lineUp(); } },
      reset() { queue.length = 0; busy = false; },
      drop(k, p) {
        if (p.x > 100 && p.x < 190 && p.y > 44 && p.y < 96) { goTop(k); return true; }
        let best = null, d = 1e9; for (const s of samples) { const dd = Math.hypot(s.x - p.x, s.y - p.y); if (dd < d) { d = dd; best = s; } }
        if (best && d < 26 && best.l < L * 0.85) { slideFrom(k, best.l); return true; }
        if (p.x > 92 && p.x < 152 && p.y > 60 && p.y < 214) { k.state = 'queued'; queue.push(k); say(LINES.climb); lineUp(); return true; }
        return false;
      },
    };
    function lineUp() {
      if (!busy && queue.length) climb(queue.shift());
      queue.forEach((q, i) => { q.state = 'queued'; move(q, 92 - i * 26, G, 350, 1).then(ok => { if (ok) { q.face = 1; place(q); } }); });
    }
    async function climb(k) {
      busy = true; k.state = 'climb';
      if (!await move(k, 123, G, 300, 1)) { busy = false; return lineUp(); }
      k.climbing = true; say(LINES.upupup);
      const ok = await tween(k, 2000, u => { k.y = G - (G - 81) * u; k.x = 123 + Math.sin(u * Math.PI * 7) * 1.5; });
      k.climbing = false;
      if (!ok) { busy = false; return lineUp(); }
      await move(k, 142, 81, 300);
      busy = false; lineUp();
      goTop(k);
    }
    async function goTop(k) {
      k.state = 'slide'; k.sit = true; k.face = 1; k.x = Math.min(Math.max(k.x, 120), 160); k.y = 81; k.rot = 0; place(k);
      if (!await move(k, 168, 81, 350)) return;
      slideFrom(k, 0);
    }
    async function slideFrom(k, l0) {
      k.state = 'slide'; k.sit = true; k.face = 1; say(LINES.wee); sfx('squeak');
      const ok = await tween(k, 1600 * (1 - l0 / L) + 200, u => {
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, l = l0 + (L - l0) * e;
        const a = path.getPointAtLength(l), b = path.getPointAtLength(Math.min(L, l + 3));
        k.x = a.x; k.y = a.y - 3; k.rot = Math.atan2(b.y - a.y, b.x - a.x) * 60 / Math.PI;
      });
      if (!ok) return;
      k.sit = false; k.rot = 0; k.y = G; place(k); say(LINES.down); sfx('pop');
      await sleep(900); if (k.state === 'slide') walkHome(k);
    }
  }

  /* ---------- the seesaw ---------- */
  function seesawEq() {
    const P = { x: 200, y: 182 }, HALF = 108, SEAT = 92, MAX = 11.5;
    let plank, angle = 0, seats = { L: null, R: null }, rockT = 0, rocks = 0, lastSign = 0, rocking = false;
    const seatPos = (side, a) => {
      const s = side === 'L' ? -1 : 1, r = a * Math.PI / 180, x = s * SEAT, y = -4;
      return { x: P.x + x * Math.cos(r) - y * Math.sin(r), y: P.y + x * Math.sin(r) + y * Math.cos(r) };
    };
    const sitOn = (k, side) => {
      const p = seatPos(side, angle);
      k.x = p.x; k.y = p.y; k.rot = angle; k.sit = true; k.face = side === 'L' ? 1 : -1; place(k);
    };
    return {
      name: LINES.seesaw,
      draw(g) {
        g.innerHTML = `<path d="M184 208 L200 180 L216 208 Z" fill="#8d6e63" stroke="#5d4037" stroke-width="2" stroke-linejoin="round"/>
          <g class="plank"><rect x="${-HALF}" y="-4" width="${HALF * 2}" height="8" rx="3" fill="#1e88e5"/>
          <path d="M-74 -4 v-12 h-8 M74 -4 v-12 h8" stroke="#546e7a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
          <circle cx="200" cy="182" r="4" fill="#37474f"/>`;
        plank = g.querySelector('.plank');
      },
      busyKid: () => false,
      take(k) {
        for (const s of ['L', 'R']) if (seats[s] === k) { seats[s] = null; k.seat = null; }
        if (!seats.L !== !seats.R) setTimeout(() => say(LINES.seesawDown), 300);
      },
      reset() { seats = { L: null, R: null }; angle = 0; rocks = 0; rocking = false; },
      drop(k, p) {
        if (p.x < 70 || p.x > 330 || p.y < 110 || p.y > 216) return false;
        let side = p.x < 180 ? 'L' : p.x > 220 ? 'R' : (seats.L ? 'R' : 'L');
        if (seats[side]) side = side === 'L' ? 'R' : 'L';
        if (seats[side]) return false;
        seats[side] = k; k.seat = side; k.state = 'seat';
        const to = seatPos(side, angle), x0 = k.x, y0 = k.y;
        k.sit = true; k.face = side === 'L' ? 1 : -1;
        tween(k, 250, u => { k.x = x0 + (to.x - x0) * u; k.y = y0 + (to.y - y0) * u; }).then(ok => {
          if (!ok || k.seat !== side) return;
          k.tok = null; sfx('pop');
          if (seats.L && seats.R) say(LINES.seesawUp);
          else say(LINES.seesawDown);
        });
        return true;
      },
      tick(t, dt) {
        const both = seats.L && seats.R;
        let target;
        const seated = both && seats.L.state === 'seat' && !seats.L.tok && seats.R.state === 'seat' && !seats.R.tok;
        if (seated && !rocking) {   // start rocking from where the plank is now
          rocking = true; rocks = 0; lastSign = 0;
          rockT = t - Math.asin(Math.max(-1, Math.min(1, -angle / MAX))) * 1300 / Math.PI;
        } else if (!seated) rocking = false;
        if (rocking) {
          const w = (t - rockT) / 1300 * Math.PI;
          target = -MAX * Math.sin(w);
          const sign = Math.sign(Math.cos(w));   // turns at the top and bottom
          if (sign !== lastSign) { if (lastSign && rocks < 6) say(rocks % 2 ? LINES.seesawUp : LINES.seesawDown); if (lastSign) rocks++; lastSign = sign; }
        } else target = both ? angle : seats.L ? -MAX : seats.R ? MAX : 0;
        const k = rocking ? 1 : Math.min(1, dt / 120);
        angle += (target - angle) * k;
        plank.setAttribute('transform', `translate(${P.x} ${P.y}) rotate(${angle.toFixed(2)})`);
        for (const s of ['L', 'R']) { const kid = seats[s]; if (kid && kid.state === 'seat' && !kid.tok) sitOn(kid, s); }
      },
    };
  }

  /* ---------- the scene ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('pgCss')) { const c = document.createElement('style'); c.id = 'pgCss'; c.textContent = CSS; document.head.appendChild(c); }
    o.root.innerHTML = '<div class="pg"></div>';
    const wrap = o.root.firstChild;
    const svg = el('svg', { viewBox: '0 0 400 250', preserveAspectRatio: 'xMidYMid meet' });
    svg.innerHTML = `<rect x="-600" y="-600" width="1600" height="776" fill="#8fd3f7"/>
      <circle cx="350" cy="38" r="20" fill="#ffd54f"/>
      <g class="clouds"></g>
      <path d="M-600 176 Q-200 150 40 168 Q130 140 230 166 Q330 146 1000 170 L1000 176 Z" fill="#81c784"/>
      <rect x="-600" y="170" width="1600" height="44" fill="#9ccc65"/>
      <rect x="-600" y="212" width="1600" height="600" fill="#ffe0b2"/>
      <line x1="-600" y1="212" x2="1000" y2="212" stroke="#d7a86e" stroke-width="1.5"/>
      <g class="eqs"></g><g class="birds"></g><g class="kids"></g>
      <g class="arrow" data-dir="-1"><circle cx="26" cy="128" r="20" fill="#ffffff" opacity=".9"/><path d="M30 118 L20 128 L30 138" stroke="#455a64" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="arrow" data-dir="1"><circle cx="374" cy="128" r="20" fill="#ffffff" opacity=".9"/><path d="M370 118 L380 128 L370 138" stroke="#455a64" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    wrap.appendChild(svg);
    st = { o, svg, wrap, eqs: [slideEq(), seesawEq()], eqI: 0, kids: [], birds: [], clouds: [], startT: performance.now(), ending: false, timers: [], nextBird: performance.now() + 4000 };
    const s = st;
    // clouds
    const cg = svg.querySelector('.clouds');
    for (const [x, y, sc] of [[60, 34, 1], [230, 22, 0.8], [420, 50, 0.9]]) {
      const c = el('g', {}, '<ellipse cx="0" cy="0" rx="22" ry="9" fill="#fff"/><ellipse cx="-11" cy="-5" rx="11" ry="8" fill="#fff"/><ellipse cx="9" cy="-7" rx="13" ry="10" fill="#fff"/>');
      cg.appendChild(c); s.clouds.push({ g: c, x, y, sc, v: 3 + sc * 2 });
    }
    // kids
    const kg = svg.querySelector('.kids');
    KIDS.forEach((c, i) => {
      const g = el('g', { class: 'kid' }, kidSVG(c)); kg.appendChild(g);
      const k = { g, legs: g.querySelector('.legs'), arms: g.querySelector('.arms'), home: [HOMES[i], PATH_Y], x: HOMES[i], y: PATH_Y, rot: 0, face: 1, sit: false, state: 'idle', tok: null };
      place(k); s.kids.push(k);
    });
    showEq(0, false);
    svg.addEventListener('pointerdown', down);
    let last = performance.now();
    (function loop(t) {
      if (st !== s) return;
      const dt = Math.min(100, t - last); last = t;
      for (const c of s.clouds) { c.x += c.v * dt / 1000; if (c.x > 460) c.x = -60; c.g.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y}) scale(${c.sc})`); }
      if (t > s.nextBird) { addBird(); s.nextBird = t + 7000 + Math.random() * 9000; }
      for (const b of s.birds.slice()) {
        b.x += b.vx * dt / 1000; b.y += (b.flee ? -40 : 0) * dt / 1000;
        b.g.setAttribute('transform', `translate(${b.x.toFixed(1)} ${(b.y + Math.sin(b.x / 18) * 4).toFixed(1)}) scale(${b.vx > 0 ? 1.4 : -1.4} 1.4)`);
        if (b.x < -80 || b.x > 480 || b.y < -80) { b.g.remove(); s.birds.splice(s.birds.indexOf(b), 1); }
      }
      const eq = s.eqs[s.eqI]; if (eq.tick) eq.tick(t, dt);
      if (!s.ending && o.playMs && t - s.startT > o.playMs && !s.kids.some(k => eq.busyKid(k) || k.held)) finish();
      requestAnimationFrame(loop);
    })(last);
  }
  function addBird() {
    const s = st, fromLeft = Math.random() < 0.5;
    const g = el('g', { class: 'bird' }, '<rect x="-14" y="-12" width="28" height="22" fill="transparent"/><ellipse cx="0" cy="0" rx="7" ry="4" fill="#37474f"/><circle cx="6" cy="-2" r="3" fill="#37474f"/><path d="M9 -2 l3 1 l-3 1" fill="#ffa000"/><path class="wing" d="M-4 -1 Q-2 -11 4 -9 Q2 -4 2 -1 Z" fill="#546e7a"/>');
    s.svg.querySelector('.birds').appendChild(g);
    s.birds.push({ g, x: fromLeft ? -40 : 440, y: 20 + Math.random() * 60, vx: (fromLeft ? 1 : -1) * (34 + Math.random() * 16), flee: false });
  }
  function showEq(i, speak = true) {
    const s = st, old = s.eqs[s.eqI];
    for (const k of s.kids) { k.seat = null; k.climbing = false; k.held = false; }
    old.reset();
    s.eqI = (i + s.eqs.length) % s.eqs.length;
    const g = s.svg.querySelector('.eqs'); g.innerHTML = '';
    const eg = el('g', { class: 'eq' }); g.appendChild(eg);
    s.eqs[s.eqI].draw(eg); s.eqs[s.eqI].reset();
    for (const k of s.kids) if (k.state !== 'idle' || k.x !== k.home[0]) { k.sit = false; k.rot = 0; k.y = Math.max(k.y, G); walkHome(k); }
    if (speak) say(s.eqs[s.eqI].name);
  }
  function pt(e) { const p = st.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(st.svg.getScreenCTM().inverse()); }
  function down(e) {
    const s = st; if (!s || s.ending) return;
    const arrow = e.target.closest('.arrow');
    if (arrow) { e.preventDefault(); sfx('pop'); showEq(s.eqI + +arrow.dataset.dir); return; }
    const bg = e.target.closest('.bird');
    if (bg) { const b = s.birds.find(x => x.g === bg); if (b && !b.flee) { b.flee = true; b.vx *= 2.2; bg.classList.add('flee'); say(LINES.bird); sfx('squeak'); } return; }
    const kg = e.target.closest('.kid'); if (!kg) return;
    const k = s.kids.find(x => x.g === kg), eq = s.eqs[s.eqI];
    if (!k || eq.busyKid(k) || k.held) return;
    e.preventDefault();
    k.tok = {}; eq.take(k); k.seat = null; k.climbing = false;
    k.state = 'drag'; k.held = true; k.sit = false; k.rot = 0;
    kg.parentNode.appendChild(kg);   // on top of the others
    sfx('pop');
    try { s.svg.setPointerCapture(e.pointerId); } catch (err) {}
    const mv = ev => { if (ev.pointerId !== e.pointerId) return; const p = pt(ev); k.x = p.x; k.y = p.y + 26; place(k); };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      s.svg.removeEventListener('pointermove', mv); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up);
      k.held = false; if (st !== s) return;
      const p = { x: k.x, y: k.y - 26 };
      if (s.ending || !s.eqs[s.eqI].drop(k, p)) {
        if (p.y < G - 20 && !s.ending) {   // let go in the sky or on the grass: hop down and stand there
          k.state = 'ground'; say(LINES.jump);
          const y0 = k.y; tween(k, 320, u => { k.y = y0 + (G - y0) * u * u; }).then(ok => { if (ok) sfx('squeak'); });
        } else if (k.y > PATH_Y - 22 || s.ending) walkHome(k);
        else { k.state = 'ground'; k.y = Math.max(k.y, G); place(k); }
      }
    };
    s.svg.addEventListener('pointermove', mv); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
    mv(e);
  }
  async function finish() {
    const s = st; s.ending = true;
    showEq(s.eqI, false);
    say(LINES.bye);
    await sleep(2200); if (st !== s) return;
    if (s.o.sfx) s.o.sfx('home');
    await sleep(600); if (st !== s) return;
    const o = s.o; stop(); o.onDone && o.onDone({ tries: 1 });
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    for (const k of s.kids) k.tok = {};
    try { s.wrap.remove(); } catch (err) {}
  }
  window.Playground = { start, stop, LINES };
})();
