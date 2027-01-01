/* Play at the playground: free play in a playground. Three kids wait on the path at the bottom; drag one onto the
   equipment and they do what fits where they were put, with a word or two said about it. Each page (PAGES) has two things to
   play on: one further back, a bit smaller and higher up, and one in front. Arrows at the sides move along to the next page:
   everything slides off, and the kids walk in after it from the side they were left on. A kid can be picked up at any time,
   whatever they're doing. Let go near something, they go on it; between two, on the nearer.
   Birds fly past now and then; tapping one says "Bird!". No goal and no wrong answers.
   It ends with "Time to go home!" (goHome): mum and dad walk in with a stroller, the kids get in and they all leave.
   That happens after playMs, or when the stroller button is tapped.
   Anywhere else in the sky or on the grass they hop down; on the path they walk home.

   This file is the people and the place. The equipment is in playground-things.js, playground-high.js and playground-ground.js:
   each adds factories to window.PlaygroundThings. A factory(kit, at) gets
     at     { x, y, s }: the middle of it, the ground under it and its size (1 in front, smaller further back), in the scene's
            units: 400 across and 250 down, whatever the screen
     kit    what's in KIT below, and front(g), which puts a drawing in front of whoever is on it
   and returns
     name, lines   what's said when the page comes, and everything else it says ({ key: 'Words!' })
     box           { x0, y0, x1, y1 }: where a kid let go counts as meant for it
     poses         { name: { seated, legs(k) -> degrees, hands(k), spread(k), hideLegs } }, see POSES
     draw(g), drop(k, p) -> true if it took them (p is where the finger was), take(k) when they're picked up, reset(), tick(t, dt)
   Everyone and everything that moves while a kid is dragged is in a layer of its own and only its transform changes, so
   nothing is drawn again: that's what keeps the dragging smooth.
   The words it says (LINES) can each be recorded on the Words tab (phrases), and the recording is used.
   Playground.start({ root, say(text), sfx(kind), playMs, onDone({ tries }) })  Playground.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const LINES = { jump: 'Jump!', bird: 'Bird!', home: 'Time to go home!', bye: 'Bye bye!' };   // and the equipment's own, added below
  const CSS = `
  .pg { position: absolute; inset: 0; background: #8fd3f7; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; overflow: hidden; }
  .pg svg { position: absolute; display: block; overflow: visible; pointer-events: none; }
  .pg .place { inset: 0; width: 100%; height: 100%; }
  .pg .part { left: 0; top: 0; will-change: transform; } .pg .flat { will-change: auto; }
  .pg .button { pointer-events: auto; cursor: pointer; z-index: 100; } .pg .button:active circle { opacity: .6; }
  .pg.going .button { display: none; }
  .pg .wave { animation: pgWave .35s ease-in-out infinite alternate; transform-origin: -10px -67px; }
  @keyframes pgWave { from { transform: rotate(-14deg); } to { transform: rotate(16deg); } }
  .pg .wing { animation: pgFlap .3s steps(3, jump-none) infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
  .pg .flee .wing { animation-duration: .12s; }
  @keyframes pgFlap { from { transform: scaleY(1); } to { transform: scaleY(-.7); } }
  `;
  const G = 205;          // where feet stand on the grass in front
  const FAR = 166;        // and further back
  const PATH_Y = 246;     // where the kids wait at the bottom
  const SMALL = 0.8;      // how big they are further back
  const ARROW_Y = 72;     // the arrows are up where kids never are, so a tap on a kid is never a tap on an arrow
  const HOLD = 26;        // how far above their feet the finger has them
  // what's in front of what. Kids who aren't on anything go by where their feet are
  const Z = { clouds: 1, hills: 2, back: 10, backKids: 20, backFront: 30, between: 35, front: 40, frontKids: 50, frontFront: 60, birds: 61, family: 62, path: 65, stroller: 68, held: 90 };
  // two things to a page: [which, { x, y, s }]. gaps: where there's room to walk between the back and the path.
  // tall: how high above its ground the one in front counts, where it's in front of the other one (a number, or worked out from x)
  const PAGES = [
    { back: ['slide', { x: 205, y: FAR, s: 0.84 }], front: ['sandpit', { x: 196, y: G, s: 1 }], tall: 62, gaps: [66, 332] },
    { back: ['swings', { x: 200, y: FAR, s: 0.84 }], front: ['balanceLogs', { x: 226, y: G, s: 1 }], tall: 62, gaps: [46, 356] },
    { back: ['grassyMound', { x: 246, y: FAR, s: 0.95 }], front: ['trampoline', { x: 118, y: G, s: 1.1 }], tall: 110, gaps: [200, 356] },
    { back: ['fort', { x: 200, y: FAR, s: 0.84 }], front: ['ducks', { x: 200, y: G, s: 0.9 }], tall: 58, gaps: [54, 151, 249, 346] },
    { back: ['flyingFox', { x: 150, y: FAR, s: 0.95 }], front: ['waterPlay', { x: 300, y: G, s: 0.95 }], tall: 110, gaps: [40, 206] },
    { back: ['climbingNet', { x: 200, y: FAR, s: 1 }], front: ['seesaw', { x: 200, y: G, s: 1 }], tall: x => (Math.abs(x - 200) < 52 ? 38 : 75), gaps: [56, 344] },
    { back: ['tunnel', { x: 284, y: FAR, s: 0.9 }], front: ['roundabout', { x: 124, y: G, s: 1.1 }], tall: x => (x < 186 ? 90 : 50), gaps: [222, 364] },
  ];
  const REACH = 36;       // how near to something counts as meant for it
  // Smallest first. Their sizes are in the scene's units, measured up from the feet: hip (where the legs turn), bottom and top
  // of the body, shoulder, middle of the head (r is its radius). half: half the body's width; arm: how far down the hands hang;
  // foot: how far each leg is from the middle; limb: how thick the arms are. Everything they do is worked out from these, so
  // hands and bottoms land on the equipment whatever the size.
  const KIDS = [
    { shirt: '#ec407a', pants: '#ad1457', skin: '#f9cfab', hair: '#7a4e2d', style: 'bunches', hip: 9.5, bottom: 8, shoulder: 20, top: 23, head: 31, r: 10, half: 7.5, arm: 10, foot: 3.5, limb: 4.2 },
    { shirt: '#fb8c00', pants: '#a84300', skin: '#f9cfab', hair: '#4a2d1d', style: 'short', hip: 15, bottom: 13, shoulder: 29, top: 33, head: 41, r: 10.3, half: 9, arm: 13, foot: 4, limb: 4.5 },
    { shirt: '#7c4dff', pants: '#4527a0', skin: '#f9cfab', hair: '#c69a5b', style: 'tousled', hip: 21, bottom: 18, shoulder: 38, top: 42, head: 51.5, r: 10.5, half: 10, arm: 17, foot: 4.5, limb: 4.8 },
  ];
  const HOMES = [150, 200, 250];
  let st = null;
  const nothing = () => {};
  const el = (tag, attrs, html) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };
  // changes an attribute only if it's different
  const set = (e, name, value) => { const was = e.wasSet || (e.wasSet = {}); if (was[name] !== value) { was[name] = value; e.setAttribute(name, value); } };
  // one line at a time: a new one waits for the one being said (only the newest waits, and not for long), so nothing is cut off
  function say(t) {
    const s = st; if (!s) return;
    if (s.talking) { s.nextLine = { t, at: performance.now() }; return; }
    s.talking = true;
    Promise.race([Promise.resolve(s.o.say(t)), sleep(3200)]).then(() => { s.talking = false; const n = s.nextLine; s.nextLine = null; if (st === s && n && performance.now() - n.at < 2500) say(n.t); });
  }
  const sfx = k => { if (st && st.o.sfx) st.o.sfx(k); };
  const rot = (cx, cy, x, y, deg) => { const r = deg * Math.PI / 180, dx = x - cx, dy = y - cy; return { x: cx + dx * Math.cos(r) - dy * Math.sin(r), y: cy + dx * Math.sin(r) + dy * Math.cos(r) }; };

  /* ---------- things in layers of their own ----------
     A part is a small drawing with its own place on the screen: box is the bit of its own units it shows, and (0, 0) in those
     units goes wherever it's put. Moving it, turning it and making it bigger draws nothing again. What hardly moves is 'flat': it
     shares a layer, as every layer takes a little time in every frame. */
  function part(box, html, z, cls = '') {
    const [x, y, w, h] = box, e = el('svg', { viewBox: box.join(' '), class: 'part ' + cls }, html);
    const p = { e, box, at: '', z: null }; layerOf(p, z); sizePart(p);
    st.wrap.appendChild(e); st.parts.add(p);
    return p;
  }
  function sizePart(p) { const u = st.unit, [x, y, w, h] = p.box, css = p.e.style; css.width = w * u + 'px'; css.height = h * u + 'px'; css.left = x * u + 'px'; css.top = y * u + 'px'; css.transformOrigin = `${-x * u}px ${-y * u}px`; p.at = ''; }
  function layerOf(p, z) { if (p.z !== z) { p.z = z; p.e.style.zIndex = z; } }
  function put(p, x, y, more = '') {
    const at = `translate(${(st.left + x * st.unit).toFixed(1)}px,${(st.top + y * st.unit).toFixed(1)}px)${more}`;
    if (at !== p.at) { p.at = at; p.e.style.transform = at; }
  }
  const gone = p => { p.e.remove(); st.parts.delete(p); };
  // how big the scene is on this screen: unit is how many pixels one of its units is
  function measure() {
    const s = st, w = s.wrap.clientWidth || 400, h = s.wrap.clientHeight || 250;
    s.unit = Math.min(w / 400, h / 250); s.left = (w - 400 * s.unit) / 2; s.top = (h - 250 * s.unit) / 2; s.across = w / s.unit;
  }
  function resized() {
    const s = st; if (!s) return;
    measure(); for (const p of s.parts) sizePart(p);
    for (const k of s.kids) place(k);
    putStill();
  }

  /* ---------- the kids ---------- */
  // hair, drawn round the middle of a head of radius 10.5: what goes behind the head, and what goes over it
  const HAIR = {
    bunches: c => [`<circle cx="-10.5" cy="-7" r="4.3" fill="${c.hair}"/><circle cx="10.5" cy="-7" r="4.3" fill="${c.hair}"/>`,
      `<path d="M-11 1 A11 11.9 0 0 1 11 1 Q10 -4 6 -5.5 Q0 -3.5 -6 -5.5 Q-10 -4 -11 1Z" fill="${c.hair}"/><path d="M-9 -8.5 l2.5 3.5 M9 -8.5 l-2.5 3.5" stroke="#ffeb3b" stroke-width="2" stroke-linecap="round"/>`],
    short: c => ['', `<path d="M-11 1 A11 11.9 0 0 1 11 1 Q10.5 -4 8 -5.5 Q1 -4 -4 -7 Q-9 -5 -11 1Z" fill="${c.hair}"/>`],
    tousled: c => ['', `<path d="M-11.2 1 Q-13 -8 -8 -10.5 Q-6 -13.5 -2 -12 Q3 -14.5 6 -11 Q12.5 -9 11.2 1 Q10 -3 7.5 -5 L4 -4 L2 -6 L-2.5 -4 L-5 -6 Q-9.5 -4 -11.2 1Z" fill="${c.hair}"/>`],
  };
  function kidSVG(c) {
    const [behind, over] = HAIR[c.style](c), f = c.foot;
    const leg = x => `<g class="leg"><path d="M${x} ${-c.hip} L${x} -1" stroke="${c.pants}" stroke-width="6" stroke-linecap="round"/><path d="M${x < 0 ? x - 2 : x} 0 h4" stroke="#263238" stroke-width="4" stroke-linecap="round"/></g>`;
    return `<g class="legs">${leg(-f)}${leg(f)}</g>
      <rect x="${-c.half}" y="${-c.top}" width="${c.half * 2}" height="${c.top - c.bottom}" rx="6" fill="${c.shirt}"/>
      <path class="arms" d="" stroke="${c.skin}" stroke-width="${c.limb}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path class="sleeves" d="" stroke="${c.shirt}" stroke-width="${c.limb + 1}" stroke-linecap="round" fill="none"/>
      <g transform="translate(0 ${-c.head}) scale(${(c.r / 10.5).toFixed(3)})">${behind}<circle r="10.5" fill="${c.skin}"/>${over}
        <circle cx="3.5" cy="0.5" r="1.5" fill="#263238"/><circle cx="-3.5" cy="0.5" r="1.5" fill="#263238"/>
        <circle cx="6.5" cy="4" r="1.8" fill="#f48fb1" opacity=".5"/><circle cx="-6.5" cy="4" r="1.8" fill="#f48fb1" opacity=".5"/>
        <path d="M-3 4.5 Q0 7 3 4.5" stroke="#263238" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
  }
  const sitDrop = c => c.bottom - 1;   // how far down the whole kid moves to sit
  const both = (x, y, ex, ey) => [[-x, y, -ex, ey], [x, y, ex, ey]];
  // How they hold themselves. seated: k.x, k.y is where their bottom goes (standing, it's where their feet go). legs: how far the
  // legs turn from the hips; spread: how far apart. hands: where both are (left then right, as [x, y, elbow x, elbow y]), measured
  // from k.x, k.y in their own units (before k.size). Forwards is +x. The equipment adds its own
  const POSES = {
    stand: { legs: () => 0, hands: ({ c }) => both(c.half + 3.5, -c.shoulder + c.arm, c.half + 2, -c.shoulder + c.arm * 0.5) },
    held: { legs: () => 0, hands: ({ c }) => both(12.5, -c.head - c.r - 2, c.r + 4, -c.head + 2) },
    stroller: { seated: true, hideLegs: true, legs: () => 0, hands: ({ c }) => both(5, -10, c.half + 1, sitDrop(c) - c.shoulder + 5) },   // down inside it, hands on the edge in front of them
  };
  function place(k) {
    const c = k.c, pose = POSES[k.held ? 'held' : k.pose] || POSES.stand, drop = pose.seated ? sitDrop(c) : 0, n = v => v.toFixed(1);
    layerOf(k.part, k.held ? Z.held : k.on ? (k.on.far ? Z.backKids : Z.frontKids) : k.y < G - 3 ? Z.between : Z.path);
    put(k.part, k.x, k.y, `${k.rot ? ` rotate(${n(k.rot)}deg)` : ''}${drop ? ` translateY(${n(drop * k.size * st.unit)}px)` : ''} scale(${(k.face * k.size).toFixed(3)},${k.size.toFixed(3)})`);
    const turn = pose.legs(k), apart = pose.spread ? pose.spread(k) : 0;
    set(k.legs, 'transform', turn ? `rotate(${n(turn)} 0 ${-c.hip})` : '');
    set(k.legs, 'display', pose.hideLegs ? 'none' : 'inline');
    k.leg.forEach((l, i) => set(l, 'transform', apart ? `rotate(${n(i ? -apart : apart)} ${i ? c.foot : -c.foot} ${-c.hip})` : ''));
    let arms = '', sleeves = '';
    pose.hands(k).forEach(([x, y, ex, ey], i) => {
      const from = (i ? 1 : -1) * (c.half - 1.5), top = -c.shoulder;
      ey -= drop; y -= drop;
      arms += `M${n(from)} ${top} L${n(ex)} ${n(ey)} L${n(x)} ${n(y)} `;
      sleeves += `M${n(from)} ${top} L${n(from + (ex - from) * 0.55)} ${n(top + (ey - top) * 0.55)} `;
    });
    set(k.arms, 'd', arms); set(k.sleeves, 'd', sleeves);
  }
  // how big someone is there: smaller the further back their feet are (k.land: where they're falling to)
  const sizeAt = y => 1 - (1 - SMALL) * clamp((G - y) / (G - FAR), 0, 1);
  function sizeTick(k, dt) {
    const want = k.held ? 1.12 : k.on ? k.on.at.s : sizeAt(k.land ?? k.y);
    if (k.size === want) return;
    const step = dt / 500; k.size = k.size < want ? Math.min(want, k.size + step) : Math.max(want, k.size - step);
    place(k);
  }
  // move a kid along f(u) for ms; false if something else took the kid over (or the game stopped)
  function tween(k, ms, f) {
    const s = st;
    return new Promise(res => {
      const t0 = performance.now(), tok = k.tok = {};
      (function step(t) {
        if (st !== s || k.tok !== tok) return res(false);
        const u = clamp((t - t0) / ms, 0, 1); f(u); place(k);
        if (u < 1) requestAnimationFrame(step); else res(true);
      })(t0);
    });
  }
  function move(k, x, y, ms, bob) {
    const x0 = k.x, y0 = k.y;
    if (Math.abs(x - x0) > 0.5) k.face = x > x0 ? 1 : -1;
    return tween(k, ms, u => { k.x = x0 + (x - x0) * u; k.y = y0 + (y - y0) * u - (bob ? Math.abs(Math.sin(u * Math.PI * bob)) * 3 : 0); });
  }
  const walk = (k, x, y = k.y, pace = 9) => { const far = Math.hypot(x - k.x, y - k.y); return move(k, x, y, Math.max(150, far * pace), Math.max(1, Math.round(far / 25))); };
  async function fall(k, y = G) {
    const y0 = k.y; k.pose = 'stand'; k.rot = 0; k.land = y;
    const ok = await tween(k, Math.max(120, Math.sqrt(Math.abs(y - y0)) * 45), u => { k.y = y0 + (y - y0) * u * u; });
    if (ok) k.land = null;
    return ok;
  }
  // back to the path: down to the ground, through a gap between the things in front, and along to their own place
  async function walkHome(k) {
    const s = st, far = k.on && k.on.far, [hx, hy] = k.home;
    k.pose = 'stand'; k.rot = 0; k.state = 'walk'; k.ride = null; k.land = null;
    const ground = far ? FAR : k.on || k.y < FAR ? G : k.y;
    if (k.y < ground - 1 && !await fall(k, ground)) return;
    k.on = null;
    if (k.y < G - 2) {
      const gap = s.page.gaps.slice().sort((a, b) => Math.abs(a - k.x) + Math.abs(a - hx) * 0.3 - Math.abs(b - k.x) - Math.abs(b - hx) * 0.3)[0];
      if (!await walk(k, gap, k.y, 7) || !await walk(k, gap, G + 9, 9)) return;
    }
    if (!await walk(k, hx, k.y < PATH_Y - 20 ? Math.max(k.y, G) : k.y)) return;
    if (!await move(k, hx, hy, 250)) return;
    k.face = 1; k.state = 'idle'; place(k);
  }
  // ride: the equipment's tick keeps the kid in place; ridePos() gives { x, y, rot, face }
  async function getOn(k, ridePos, pose) {
    k.state = 'ride'; k.pose = pose;
    const to = ridePos(), x0 = k.x, y0 = k.y;
    k.face = to.face;
    const ok = await tween(k, 250, u => { const p = ridePos(); k.x = x0 + (p.x - x0) * u; k.y = y0 + (p.y - y0) * u; k.rot = (p.rot || 0) * u; });
    if (!ok || k.state !== 'ride') return false;
    k.tok = null; k.ride = ridePos; sfx('pop');
    return true;
  }
  function rideTick() {
    for (const k of st.kids) if (k.state === 'ride' && k.ride && !k.tok) { const p = k.ride(); k.x = p.x; k.y = p.y; k.rot = p.rot || 0; k.face = p.face; place(k); }
  }
  const KIT = { el, set, say, sfx, tween, move, walk, fall, walkHome, getOn, place, sleep, clamp, rot, sitDrop, both, G, kids: () => (st ? st.kids : []) };
  for (const [name, at] of PAGES.flatMap(page => [page.back, page.front])) { const thing = window.PlaygroundThings[name]({ ...KIT, front: nothing }, at); Object.assign(LINES, { [name]: thing.name }, thing.lines); }

  /* ---------- the scene ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('pgCss')) { const c = document.createElement('style'); c.id = 'pgCss'; c.textContent = CSS; document.head.appendChild(c); }
    o.root.innerHTML = '<div class="pg"></div>';
    const wrap = o.root.firstChild, now = performance.now();
    const s = st = { o, wrap, parts: new Set(), drags: new Map(), layers: [], things: [], page: null, pageI: 0, hillX: 0, kids: [], birds: [], startT: now, ending: false, nextBird: now + 4000 };
    measure();
    // what never moves is one picture, at the very back
    wrap.appendChild(el('svg', { viewBox: '0 0 400 250', class: 'place' }, `<rect x="-600" y="-600" width="1600" height="760" fill="#8fd3f7"/>
      <circle cx="350" cy="30" r="18" fill="#ffd54f"/>
      <rect x="-600" y="153" width="1600" height="61" fill="#9ccc65"/><rect x="-600" y="153" width="1600" height="22" fill="#8fc45a"/>
      <rect x="-600" y="212" width="1600" height="600" fill="#ffe0b2"/>
      <line x1="-600" y1="212" x2="1000" y2="212" stroke="#d7a86e" stroke-width="1.5"/>`));
    const tree = (x, r) => `<path d="M${x} 153 v${-r * 1.4}" stroke="#8d6e63" stroke-width="3"/><circle cx="${x}" cy="${153 - r * 1.9}" r="${r}" fill="#66a84f"/>`;
    s.hills = part([-500, 120, 1400, 34], [-1, 0, 1, 2].map(i => `<path transform="translate(${i * 400} 0)" d="M0 154 V146 q90 -24 190 -2 q100 -18 210 2 V154 Z" fill="#81c784"/>`).join('') + [-1, 0, 1, 2].map(i => tree(i * 400 + 22, 8) + tree(i * 400 + 36, 6) + tree(i * 400 + 378, 9)).join(''), Z.hills);
    s.clouds = [[60, 26, 1], [230, 16, 0.8], [420, 40, 0.9]].map(([x, y, size]) => ({ x, y, size, v: 3 + size * 2, part: part([-24, -19, 48, 30], '<ellipse cx="0" cy="0" rx="22" ry="9" fill="#fff"/><ellipse cx="-11" cy="-5" rx="11" ry="8" fill="#fff"/><ellipse cx="9" cy="-7" rx="13" ry="10" fill="#fff"/>', Z.clouds, 'flat') }));
    const arrow = dir => `<circle r="20" fill="#ffffff" opacity=".9"/><path d="M${-4 * dir} -10 L${6 * dir} 0 L${-4 * dir} 10" stroke="#455a64" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    s.buttons = [
      { x: 24, y: ARROW_Y, dir: -1, part: part([-22, -22, 44, 44], arrow(-1), 100, 'button flat') }, { x: 376, y: ARROW_Y, dir: 1, part: part([-22, -22, 44, 44], arrow(1), 100, 'button flat') },
      { x: 322, y: 228, dir: 0, part: part([-20, -20, 40, 40], '<circle r="18" fill="#ffffff" opacity=".95" stroke="#00897b" stroke-width="2"/><g transform="translate(0 8) scale(.62)" stroke-linecap="round"><path d="M-14 -22 A15 15 0 0 1 14 -14 L-14 -14 Z" fill="#26a69a"/><path d="M-14 -14 H14 L9 -2 H-9 Z" fill="#00796b"/><path d="M14 -16 L22 -26" stroke="#455a64" stroke-width="3.5"/><circle cx="-8" cy="4" r="4.5" fill="#37474f"/><circle cx="8" cy="4" r="4.5" fill="#37474f"/></g>', 100, 'button flat') },
    ];
    s.kids = KIDS.map((c, i) => {
      const p = part([-40, -84, 80, 100], kidSVG(c), Z.path), q = cls => p.e.querySelector('.' + cls);
      return { c, part: p, g: p.e, legs: q('legs'), leg: [...p.e.querySelectorAll('.leg')], arms: q('arms'), sleeves: q('sleeves'), home: [HOMES[i], PATH_Y], x: HOMES[i], y: PATH_Y, rot: 0, face: 1, size: 1, pose: 'stand', state: 'idle', tok: null, on: null, land: null };
    });
    showPage(o.first || 0, false); resized();
    wrap.addEventListener('pointerdown', down); wrap.addEventListener('pointermove', dragged);
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) wrap.addEventListener(end, letGo);
    s.watch = new ResizeObserver(resized); s.watch.observe(wrap);
    let last = now, cloudT = 0;
    (function loop(t) {
      if (st !== s) return;
      const dt = clamp(t - last, 0, 100); last = t;
      if (t - cloudT > 120) { const gone = Math.min(400, t - cloudT); cloudT = t; for (const c of s.clouds) { c.x += c.v * gone / 1000; if (c.x > 460) c.x = -60; put(c.part, c.x, c.y, ` scale(${c.size})`); } }   // they drift so slowly that eight times a second is plenty
      if (t > s.nextBird) { addBird(); s.nextBird = t + 7000 + Math.random() * 9000; }
      for (const b of s.birds.slice()) {
        b.x += b.vx * dt / 1000; b.y += (b.flee ? -40 : 0) * dt / 1000;
        put(b.part, b.x, b.y + Math.sin(b.x / 18) * 4, ` scale(${b.vx > 0 ? 1.4 : -1.4},1.4)`);
        if (b.x < -80 || b.x > 480 || b.y < -80) { gone(b.part); s.birds.splice(s.birds.indexOf(b), 1); }
      }
      for (const k of s.kids) { if (k.held) follow(k); sizeTick(k, dt); }
      for (const thing of s.things) if (thing.tick) thing.tick(t, dt);
      rideTick(); if (s.pan) panTick(t); if (s.fam) famTick();
      if (!s.ending && o.playMs && t - s.startT > o.playMs && !s.pan && !s.kids.some(k => k.held)) goHome();
      requestAnimationFrame(loop);
    })(last);
  }
  // the parts that only move when the page changes or the screen turns
  function putStill() { const s = st; put(s.hills, s.hillX % 400, 0); for (const b of s.buttons) put(b.part, b.x, b.y); for (const l of s.layers) l.e.style.transform = `translate3d(${((l.x || 0) * s.across * s.unit).toFixed(1)}px,0,0)`; }
  function addBird() {
    const s = st, fromLeft = Math.random() < 0.5;
    const p = part([-14, -14, 28, 26], '<ellipse cx="0" cy="0" rx="7" ry="4" fill="#37474f"/><circle cx="6" cy="-2" r="3" fill="#37474f"/><path d="M9 -2 l3 1 l-3 1" fill="#ffa000"/><path class="wing" d="M-4 -1 Q-2 -11 4 -9 Q2 -4 2 -1 Z" fill="#546e7a"/>', Z.birds);
    s.birds.push({ part: p, x: fromLeft ? -40 : 440, y: 14 + Math.random() * 40, vx: (fromLeft ? 1 : -1) * (34 + Math.random() * 16), flee: false });
  }
  // a page's equipment, drawn in layers: each thing, and then whatever of it goes in front of whoever is on it
  function buildPage(page, x) {
    const s = st, layer = z => { const e = el('svg', { viewBox: '0 0 400 250', class: 'place part', style: `z-index:${z}` }); s.wrap.appendChild(e); s.layers.push({ e, x }); return e; };
    return [['back', true], ['front', false]].map(([which, far]) => {
      const [name, at] = page[which], g = el('g', {}); layer(far ? Z.back : Z.front).appendChild(g);
      let over = null;
      const thing = window.PlaygroundThings[name]({ ...KIT, front: e => { over = over || layer(far ? Z.backFront : Z.frontFront); over.appendChild(e); return e; } }, at);
      Object.assign(thing, { id: name, at, far }); Object.assign(POSES, thing.poses);
      thing.draw(g); thing.reset();
      return thing;
    });
  }
  // the next page. dir 1: along to the right, so everything slides off to the left (-1 the other way); 0: just there
  function showPage(i, speak = true, dir = 0) {
    const s = st, before = s.layers.slice(), x = before.length ? before.at(-1).x + dir : 0;
    for (const thing of s.things) thing.reset();
    s.pageI = (i + PAGES.length) % PAGES.length; s.page = PAGES[s.pageI];
    s.things = buildPage(s.page, x);
    if (speak) { say(s.things[0].name); if (!s.nextLine) say(s.things[1].name); }   // both, one after the other, unless there's something else to say by then
    // whatever they were doing stops there, and they go with the scenery
    for (const k of s.kids) if (!k.held) { k.tok = null; k.ride = null; k.state = 'away'; }
    if (!dir) { s.kids.forEach(k => { if (!k.held) { Object.assign(k, { state: 'idle', x: k.home[0], y: k.home[1], rot: 0, pose: 'stand', on: null }); place(k); } }); return; }
    for (const l of s.layers) l.x0 = l.x;
    for (const k of s.kids) k.px = k.x;
    s.pan = { t0: performance.now(), shift: x, across: s.across, hill: s.hillX, dir }; putStill();
  }
  function panTick(t) {
    const s = st, p = s.pan, u = clamp((t - p.t0) / 500, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    for (const l of s.layers) l.x = l.x0 - p.shift * e;
    s.hillX = p.hill - p.shift * p.across * 0.4 * e; putStill();
    for (const k of s.kids) if (k.state === 'away') { k.x = k.px - p.shift * p.across * e; place(k); }
    if (u < 1) return;
    s.pan = null; s.layers = s.layers.filter(l => { if (Math.abs(l.x) < 0.5) { l.x = 0; return true; } l.e.remove(); return false; });
    // then they come walking in from the side they were left on, the one with furthest to go first
    const left = p.dir > 0, line = s.kids.filter(k => k.state === 'away').sort((a, b) => left ? b.home[0] - a.home[0] : a.home[0] - b.home[0]);
    line.forEach((k, i) => {
      Object.assign(k, { x: 200 + (left ? -1 : 1) * (p.across / 2 + 22 + i * 26), y: k.home[1], rot: 0, pose: 'stand', state: 'walk', on: null, land: null, size: 1 }); const d = Math.abs(k.x - k.home[0]);
      move(k, k.home[0], k.home[1], d * 7, Math.round(d / 25)).then(ok => { if (ok) { k.state = 'idle'; k.face = 1; place(k); } });
    });
  }

  /* ---------- fingers ---------- */
  // the kid nearest the finger, if it's on them or close: how far it is from the line from their feet to the top of their head
  function kidAt(x, y, nearest = 25) {
    let best = null;
    for (const k of st.kids) {
      const drop = (POSES[k.pose] || POSES.stand).seated ? sitDrop(k.c) : 0, a = rot(k.x, k.y, k.x, k.y + (drop - 4) * k.size, k.rot), b = rot(k.x, k.y, k.x, k.y + (drop - k.c.head) * k.size, k.rot);
      const along = clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2), 0, 1), d = Math.hypot(x - a.x - (b.x - a.x) * along, y - a.y - (b.y - a.y) * along);
      if (d < nearest) { nearest = d; best = k; }
    }
    return best;
  }
  function down(e) {
    const s = st; if (!s || s.ending) return;
    e.preventDefault();
    const r = s.wrap.getBoundingClientRect(), from = { x: r.left + s.left, y: r.top + s.top }, x = (e.clientX - from.x) / s.unit, y = (e.clientY - from.y) / s.unit;
    const button = s.buttons.find(b => b.part.e.contains(e.target));
    if (button && !kidAt(x, y, 12)) {   // a finger right on a kid who's passing a button is for the kid
      sfx('pop'); if (button.dir) showPage(s.pageI + button.dir, true, button.dir); else goHome();
      return;
    }
    const k = kidAt(x, y);
    if (!k) {
      const b = s.birds.find(b => Math.hypot(b.x - x, b.y - y) < 20);
      if (b && !b.flee) { b.flee = true; b.vx *= 2.2; b.part.e.classList.add('flee'); say(LINES.bird); sfx('squeak'); }
      return;
    }
    for (const [id, drag] of s.drags) if (drag.k === k) s.drags.delete(id);   // from another finger, or one that was lost
    k.tok = {}; k.ride = null; if (k.on) k.on.take(k);
    Object.assign(k, { on: null, land: null, state: 'drag', held: true, pose: 'stand', rot: 0 });
    s.drags.set(e.pointerId, { k, from });   // the page is measured this once
    k.follow = { x, y: y + HOLD }; follow(k); place(k);
    sfx('pop');
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
  }
  // the finger is followed once a frame (by the loop in start), however often it reports
  function dragged(e) {
    const s = st, drag = s && s.drags.get(e.pointerId); if (!drag) return;
    drag.k.follow = { x: (e.clientX - drag.from.x) / s.unit, y: (e.clientY - drag.from.y) / s.unit + HOLD };
  }
  function follow(k) { if (!k.follow) return; k.x = k.follow.x; k.y = k.follow.y; k.follow = null; place(k); }
  // how far a point is from where a kid let go counts as meant for this. The one in front gives way above its own height
  function farFrom(thing, p) {
    const b = thing.box, { tall } = st.page, top = thing.far ? b.y0 : Math.max(b.y0, thing.at.y - (typeof tall === 'function' ? tall(p.x) : tall));
    return Math.hypot(Math.max(0, b.x0 - p.x, p.x - b.x1), Math.max(0, top - p.y, p.y - b.y1));
  }
  function letGo(e) {
    const s = st, drag = s && s.drags.get(e.pointerId); if (!drag) return;
    const k = drag.k; s.drags.delete(e.pointerId);
    follow(k); k.held = false;
    const p = { x: k.x, y: k.y - HOLD };
    if (s.ending) { walkHome(k); return; }
    if (p.y < G + 8) {
      // the nearer one; if they're as near as each other, the one in front
      const choices = s.things.map(thing => ({ thing, d: farFrom(thing, p) })).filter(o => o.d < REACH).sort((a, b) => a.d - b.d || a.thing.far - b.thing.far);
      for (const { thing } of choices) {
        const b = thing.box; k.on = thing;
        if (thing.drop(k, { x: clamp(p.x, b.x0 + 1, b.x1 - 1), y: clamp(p.y, b.y0 + 1, b.y1 - 1) })) return;
        k.on = null;
      }
    }
    if (p.y < G - 20) {   // let go in the sky or on the grass: hop down and stand there
      k.state = 'ground'; say(LINES.jump);
      fall(k, k.y < FAR ? G : Math.min(k.y, G)).then(ok => { if (ok) sfx('squeak'); });
    } else if (k.y > PATH_Y - 22) walkHome(k);
    else { k.state = 'ground'; k.y = Math.max(k.y, G); place(k); }
  }

  /* ---------- time to go home ---------- */
  function adultSVG(c, waving) {
    const hair = c.long ? `<path d="M-12 -84 A12 12 0 0 1 12 -84 L13 -64 Q8 -62 8 -70 L8 -86 Q0 -92 -8 -86 L-8 -70 Q-8 -62 -13 -64 Z" fill="${c.hair}"/>` : `<path d="M-11 -85 A11 11 0 0 1 11 -85 Q6 -92 -2 -91 Q-8 -91 -11 -85Z" fill="${c.hair}"/><path d="M-7 -78 Q0 -70 7 -78 Q6 -72 0 -71 Q-6 -72 -7 -78Z" fill="${c.hair}"/>`;
    return `<g class="lg"><path d="M0 0 L0 38" stroke="${c.pants}" stroke-width="8" stroke-linecap="round"/><path d="M1 39 h-8" stroke="#263238" stroke-width="5" stroke-linecap="round"/></g><g class="lg"><path d="M0 0 L0 38" stroke="${c.pants}" stroke-width="8" stroke-linecap="round"/><path d="M1 39 h-8" stroke="#263238" stroke-width="5" stroke-linecap="round"/></g>
      <path d="M9 -67 L${waving ? '15 -46' : '-14 -52'}" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/><rect x="-12" y="-73" width="24" height="36" rx="8" fill="${c.shirt}"/>
      ${waving ? `<path class="wave" d="M-10 -67 L-24 -84" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/>` : `<path d="M-9 -67 L-17 -50" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/>`}
      <circle cy="-83" r="11" fill="${c.skin}"/>${hair}<circle cx="-5" cy="-84" r="1.5" fill="#263238"/><circle cx="2" cy="-84" r="1.5" fill="#263238"/><path d="M-6 -79 Q-2 -76 2 -79" stroke="#263238" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  const SEATS = [-31, -3, 25], WHEELS = [-34, 0, 34];
  function famTick() {
    const f = st.fam, going = Math.abs(f.x - f.last) > 0.01, ph = f.x / 9; f.last = f.x;
    const y = PATH_Y + 2 - (going ? Math.abs(Math.sin(ph)) * 1.2 : 0); put(f.back, f.x, y); put(f.front, f.x, y);
    f.legs.forEach((l, i) => set(l, 'transform', `translate(${i % 2 ? 5 : -5} -39) rotate(${going ? (Math.sin(ph + (i % 2) * Math.PI) * 24).toFixed(1) : 0})`));
    f.wheels.forEach((w, i) => set(w, 'transform', `translate(${WHEELS[i]} -8) rotate(${(f.x * 7).toFixed(0)})`));
  }
  function famTo(x, ms) {
    const s = st, f = s.fam, x0 = f.x, t0 = performance.now();
    return new Promise(res => (function step(t) { if (st !== s) return res(false); const u = clamp((t - t0) / ms, 0, 1); f.x = x0 + (x - x0) * u; if (u < 1) requestAnimationFrame(step); else res(true); })(t0));
  }
  async function goHome() {
    const s = st; if (!s || s.ending) return;
    s.ending = true; s.wrap.classList.add('going'); s.nextLine = null; say(LINES.home);
    const W = s.across, box = [-110, -105, 220, 115];
    const hood = c => c.head + c.r - sitDrop(c) - 14;   // each seat's hood is as tall as who sits under it needs
    const back = part(box, `<g transform="translate(-80 0)">${adultSVG({ shirt: '#2e9e4f', pants: '#1b5e20', skin: '#f9cfab', hair: '#6d4527', long: true }, true)}</g><g transform="translate(80 0)">${adultSVG({ shirt: '#1e88e5', pants: '#1a3f7a', skin: '#f9cfab', hair: '#4a4f55' })}</g>
      <path d="M42 -30 L64 -50" stroke="#455a64" stroke-width="4" stroke-linecap="round"/>${SEATS.map((x, i) => `<path d="M${x - 14.5} -34 A14.5 ${hood(KIDS[i])} 0 0 1 ${x + 14.5} -34 Z" fill="${['#ffb300', '#29b6f6', '#ef5350'][i]}"/>`).join('')}<rect x="-47" y="-36" width="92" height="24" rx="5" fill="#00695c"/>`, Z.family);
    const front = part(box, `<rect x="-49" y="-26" width="96" height="16" rx="7" fill="#26a69a"/><path d="M-17 -26 V-10 M11 -26 V-10" stroke="#00897b" stroke-width="2"/>${WHEELS.map(() => '<g class="wh"><circle r="8" fill="#37474f"/><circle r="4.5" fill="#cfd8dc"/><path d="M-4.5 0 H4.5 M0 -4.5 V4.5" stroke="#78909c" stroke-width="1.5"/></g>').join('')}`, Z.stroller);
    s.fam = { back, front, x: 200 + W / 2 + 110, last: 0, legs: [...back.e.querySelectorAll('.lg')], wheels: [...front.e.querySelectorAll('.wh')] };
    famTick();
    while (s.pan) { await sleep(60); if (st !== s) return; }
    const here = famTo(206, (s.fam.x - 206) * 9);
    await Promise.all(s.kids.map(async (k, i) => {
      // whoever's part way through something has a few seconds to get to the end of it; the rest come straight away
      const t0 = performance.now(), still = () => k.held || !['ride', 'queued', 'ground', 'idle', 'walk'].includes(k.state);
      while (st === s && still() && performance.now() - t0 < (k.held ? 12000 : 2500)) await sleep(80);
      if (st !== s) return;
      if (k.held) { k.held = false; s.drags.clear(); }
      if (k.state !== 'walk' && k.state !== 'idle') { k.tok = {}; if (k.on) k.on.take(k); }
      await walkHome(k); await here; await sleep(i * 350); if (st !== s) return;
      k.tok = null; k.state = 'walk'; k.pose = 'stand'; const x = 206 + SEATS[i], y0 = PATH_Y;
      await walk(k, x, y0); if (st !== s) return;
      k.face = -1; await tween(k, 380, u => { k.y = y0 - 15 * u - Math.sin(u * Math.PI) * 16; }); if (st !== s) return;
      k.tok = null; k.state = 'ride'; k.pose = 'stroller'; k.ride = () => ({ x: s.fam.x + SEATS[i], y: PATH_Y - 15, rot: 0, face: -1 }); sfx('squeak');
    }));
    if (st !== s) return;
    await sleep(450); if (st !== s) return;
    s.nextLine = null; say(LINES.bye); if (s.o.sfx) s.o.sfx('home');
    if (!await famTo(200 - W / 2 - 130, (206 - (200 - W / 2 - 130)) * 9)) return;
    const o = s.o; stop(); o.onDone && o.onDone({ tries: 1 });
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    s.watch.disconnect(); for (const k of s.kids) k.tok = {};
    try { s.wrap.remove(); } catch (err) {}
  }
  window.Playground = { start, stop, _st: () => st, LINES, PAGES };
})();
