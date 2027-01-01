/* Play at the playground: free play in a playground. Three kids wait on the path at the bottom; drag one onto the
   equipment and they do what fits where they were put, with a word or two said about it. Arrows at the sides
   move along to the next equipment: everything slides off, and the kids walk in after it from the side they were left on.
   Birds fly past now and then; tapping one says "Bird!". No goal and no wrong answers.
   It ends with "Time to go home!" (goHome): mum and dad walk in with a stroller, the kids get in and they all leave.
   That happens after playMs, or when the stroller button is tapped. Anyone mid-climb or mid-slide finishes first.
   The equipment (EQUIPMENT), always in this order, starting on the slide:
   - Slide: the ladder climbs up and slides down; the top slides straight away; partway down slides from there.
     One kid on the ladder at a time, the rest line up beside it.
   - Swings: two baby swings (bucket seats) and two bigger ones. Any kid can go on any of them, and swings higher and higher.
   - Seesaw: two seats a side. Kids on one side only and that side goes down; someone on both sides and it goes up and down.
   - Fort: ladder up to a fort, monkey bars across to the other fort, then down the fireman's pole. Put on any
     part, they carry on from there.
   - Roundabout: kids on it go round and round.
   - Bouncy ducks: three ducks on springs; a kid on one bounces.
   - Tunnel: in one end, out the other.
   - Sandpit: they sit and dig, and a little pile grows.
   Anywhere else in the sky or on the grass they hop down; on the path they walk home.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Playground.start({ root, say(text), sfx(kind), playMs, onDone({ tries }) })  Playground.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const LINES = {
    slide: 'Slide!', swings: 'Swings!', seesaw: 'Seesaw!', fort: 'Monkey bars!', roundabout: 'Roundabout!', ducks: 'Bouncy ducks!', tunnel: 'Tunnel!', sandpit: 'Sandpit!',
    climb: 'Climb!', upupup: 'Up, up, up!', wee: 'Wheee!', down: 'Down!', up: 'Up!', jump: 'Jump!',
    swing: 'Swing!', swingswing: 'Swing, swing!', whoosh: 'Whoosh!', round: 'Round and round!', boing: 'Boing!',
    in: 'In!', out: 'Out!', dig: 'Dig!', digdig: 'Dig, dig!', bird: 'Bird!', home: 'Time to go home!', bye: 'Bye bye!',
  };
  const CSS = `
  .pg { position: absolute; inset: 0; background: #8fd3f7; touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; }
  .pg > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; overflow: visible; }
  .pg > .eqL { will-change: transform; pointer-events: none; }
  .pg > .still { pointer-events: none; }
  .pg.going .arrow, .pg.going .homeBtn { display: none; }
  .pg .homeBtn { cursor: pointer; } .pg .homeBtn:active circle { opacity: .6; }
  .pg .wave { animation: pgWave .35s ease-in-out infinite alternate; transform-origin: -10px -67px; }
  @keyframes pgWave { from { transform: rotate(-14deg); } to { transform: rotate(16deg); } }
  .pg .kid, .pg .arrow, .pg .bird { cursor: pointer; }
  .pg .kid { transition: opacity .3s; }
  .pg .bird .wing { animation: pgFlap .3s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
  .pg .bird.flee .wing { animation-duration: .12s; }
  @keyframes pgFlap { from { transform: scaleY(1); } to { transform: scaleY(-.7); } }
  .pg .arrow:active circle { opacity: .6; }
  `;
  const G = 205;          // where feet stand on the grass
  const PATH_Y = 246;     // where the kids wait at the bottom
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
  const SWING_ROPE = 13;  // how far each rope is from the middle of a swing
  const BUSY = new Set(['climb', 'slide', 'crawl']);   // can't be picked up, and the game waits for them to finish
  let st = null;
  const el = (tag, attrs, html) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };
  // one line at a time: a new one waits for the one being said (only the newest waits, and not for long), so nothing is cut off
  function say(t) {
    const s = st; if (!s) return;
    if (s.talking) { s.nextLine = { t, at: performance.now() }; return; }
    s.talking = true;
    Promise.race([Promise.resolve(s.o.say(t)), sleep(3200)]).then(() => { s.talking = false; const n = s.nextLine; s.nextLine = null; if (st === s && n && performance.now() - n.at < 2500) say(n.t); });
  }
  const sfx = k => { if (st && st.o.sfx) st.o.sfx(k); };
  const rot = (cx, cy, x, y, deg) => { const r = deg * Math.PI / 180, dx = x - cx, dy = y - cy; return { x: cx + dx * Math.cos(r) - dy * Math.sin(r), y: cy + dx * Math.sin(r) + dy * Math.cos(r) }; };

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
    // the clear box is what a finger has to touch: as big for the smallest as for the others
    return `<rect x="-20" y="${-Math.max(62, c.head + 18)}" width="40" height="${Math.max(62, c.head + 18) + 6}" fill="transparent"/>
      <g class="legs"><path d="M${-f} ${-c.hip} L${-f} -1 M${f} ${-c.hip} L${f} -1" stroke="${c.pants}" stroke-width="6" stroke-linecap="round"/>
        <path d="M${-f - 2} 0 h4 M${f} 0 h4" stroke="#263238" stroke-width="4" stroke-linecap="round"/></g>
      <rect x="${-c.half}" y="${-c.top}" width="${c.half * 2}" height="${c.top - c.bottom}" rx="6" fill="${c.shirt}"/>
      <path class="arms" d="" stroke="${c.skin}" stroke-width="${c.limb}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path class="sleeves" d="" stroke="${c.shirt}" stroke-width="${c.limb + 1}" stroke-linecap="round" fill="none"/>
      <g transform="translate(0 ${-c.head}) scale(${(c.r / 10.5).toFixed(3)})">${behind}<circle r="10.5" fill="${c.skin}"/>${over}
        <circle cx="3.5" cy="0.5" r="1.5" fill="#263238"/><circle cx="-3.5" cy="0.5" r="1.5" fill="#263238"/>
        <circle cx="6.5" cy="4" r="1.8" fill="#f48fb1" opacity=".5"/><circle cx="-6.5" cy="4" r="1.8" fill="#f48fb1" opacity=".5"/>
        <path d="M-3 4.5 Q0 7 3 4.5" stroke="#263238" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
  }
  // poses sitting down: k.x, k.y is then where their bottom goes (standing, it's where their feet go)
  const SEATED = new Set(['sit', 'swing', 'babySwing', 'seesaw', 'duck', 'dig', 'stroller']);
  const sitDrop = c => c.bottom - 1;   // how far down the whole kid moves for that
  const poleGap = c => c.half + 2.5;   // how far beside the fireman's pole they slide down
  // where both hands are (left then right, as [x, y, elbow x, elbow y]), measured from k.x, k.y. Forwards is +x
  function hands(k) {
    const c = k.c, s = Math.sin(k.anim || 0), sh = SEATED.has(k.pose) ? sitDrop(c) - c.shoulder : -c.shoulder;
    const both = (x, y, ex, ey) => [[-x, y, -ex, ey], [x, y, ex, ey]];
    if (k.held || k.pose === 'hang') { const up = k.held ? -c.head - c.r - 2 : k.barY - k.y; return both(12.5, up, c.r + 4, -c.head + 2); }
    if (k.pose === 'climb') {   // one hand over the other up the ladder's sides, but never past the top of them
      const reach = 5 * Math.sin(k.y / 6), y = d => Math.max(k.railTop - k.y, sh - 6 + d), ey = sh + 5;
      return [[-11, y(-reach), -c.half - 3, ey], [11, y(reach), c.half + 3, ey]];
    }
    if (k.pose === 'pole') return [[poleGap(c), sh + 9, 1, sh + 9], [poleGap(c), sh + 2, c.half + 1, sh + 6]];
    if (k.pose === 'swing') return both(SWING_ROPE, sh - 3, c.half + 4, sh + 5);
    if (k.pose === 'babySwing') return both(c.half + 1, -11, c.half + 4, (sh - 11) / 2);   // on the edge of the bucket
    if (k.pose === 'seesaw') return [[11, -12, 2, sh + 7], [14, -12, c.half + 1, sh + 6]];
    if (k.pose === 'duck') return [[11, -9, 2, sh + 8], [14, -9, c.half + 1, sh + 7]];
    if (k.pose === 'dig') { const reach = c.half + c.arm * 0.7; return [[reach - 7, -3 + 3 * s, 0, sh + 8], [reach, -2 - 3 * s, c.half + 2, sh + 6]]; }
    if (k.pose === 'stroller') return both(5, -10, c.half + 1, sh + 5);   // on the edge in front of them
    if (k.pose === 'sit') return [[c.arm * 0.6, sh + 7, -c.half + 3, sh + 7], [c.half + c.arm * 0.5, sh + 5, c.half + 2, sh + 6]];
    return both(c.half + 3.5, sh + c.arm, c.half + 2, sh + c.arm * 0.5);
  }
  function place(k) {
    const c = k.c, drop = SEATED.has(k.pose) ? sitDrop(c) : 0, sc = k.held ? 1.12 : 1, n = v => v.toFixed(1);
    k.g.setAttribute('transform', `translate(${n(k.x)} ${n(k.y)}) rotate(${n(k.rot)}) translate(0 ${drop}) scale(${k.face * sc} ${sc})`);
    const turn = k.pose === 'duck' ? -40 : k.pose === 'babySwing' ? 0 : drop ? -75 : k.pose === 'pole' ? -20 : k.pose === 'hang' ? Math.sin(k.x / 9) * 14 : 0;
    k.legs.setAttribute('transform', turn ? `rotate(${n(turn)} 0 ${-c.hip})` : '');
    k.legs.style.display = k.pose === 'stroller' ? 'none' : '';   // down inside it, out of sight
    let arms = '', sleeves = '';
    hands(k).forEach(([x, y, ex, ey], i) => {
      const from = (i ? 1 : -1) * (c.half - 1.5), top = -c.shoulder;
      ey -= drop; y -= drop;
      arms += `M${n(from)} ${top} L${n(ex)} ${n(ey)} L${n(x)} ${n(y)} `;
      sleeves += `M${n(from)} ${top} L${n(from + (ex - from) * 0.55)} ${n(top + (ey - top) * 0.55)} `;
    });
    k.arms.setAttribute('d', arms); k.sleeves.setAttribute('d', sleeves);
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
    if (Math.abs(x - x0) > 0.5) k.face = x > x0 ? 1 : -1;
    return tween(k, ms, u => { k.x = x0 + (x - x0) * u; k.y = y0 + (y - y0) * u - (bob ? Math.abs(Math.sin(u * Math.PI * bob)) * 3 : 0); });
  }
  const walk = (k, x, y = k.y) => move(k, x, y, Math.max(150, Math.abs(x - k.x) * 9), Math.max(1, Math.round(Math.abs(x - k.x) / 25)));
  function fall(k, y = G) { const y0 = k.y; k.pose = 'stand'; k.rot = 0; return tween(k, Math.max(120, Math.sqrt(Math.max(0, y - y0)) * 45), u => { k.y = y0 + (y - y0) * u * u; }); }
  async function walkHome(k) {
    k.pose = 'stand'; k.rot = 0; k.state = 'walk'; k.ride = null; k.g.style.opacity = 1;
    const [hx, hy] = k.home;
    if (k.y < G - 1) { if (!await fall(k)) return; }
    if (!await walk(k, hx, k.y < PATH_Y - 20 ? G : k.y)) return;
    if (!await move(k, hx, hy, 250)) return;
    k.face = 1; k.state = 'idle'; place(k);
  }
  // ride: the equipment's tick keeps the kid in place; ridePos() gives { x, y, rot, face }
  async function getOn(k, ridePos, pose = 'sit') {
    k.state = 'ride'; k.pose = pose;
    const to = ridePos(), x0 = k.x, y0 = k.y;
    k.face = to.face;
    const ok = await tween(k, 250, u => { k.x = x0 + (to.x - x0) * u; k.y = y0 + (to.y - y0) * u; k.rot = to.rot * u; });
    if (!ok || k.state !== 'ride') return false;
    k.tok = null; k.ride = ridePos; sfx('pop');
    return true;
  }
  function rideTick(t) {
    for (const k of st.kids) if (k.state === 'ride' && k.ride && !k.tok) {
      const p = k.ride(); k.x = p.x; k.y = p.y; k.rot = p.rot || 0; k.face = p.face; if (k.pose === 'dig') k.anim = t / 160; place(k);
    }
  }

  /* ---------- the equipment ---------- */
  // the slide
  const SLIDE_D = 'M176 83 Q252 92 282 165 Q296 205 346 205 L372 205';
  function slideEq() {
    let path, L, samples, busy = false;
    const queue = [];
    const eq = {
      name: LINES.slide,
      draw(g) {
        const rungs = Array.from({ length: 7 }, (_, i) => `<line x1="112" y1="${190 - i * 17}" x2="134" y2="${190 - i * 17}"/>`).join('');
        g.innerHTML = `<g stroke="#546e7a" stroke-width="5" stroke-linecap="round"><line x1="112" y1="208" x2="112" y2="66"/><line x1="134" y1="208" x2="134" y2="66"/>${rungs}
          <line x1="172" y1="86" x2="172" y2="208"/><line x1="112" y1="66" x2="172" y2="66"/><line x1="172" y1="66" x2="172" y2="84"/></g>
          <rect x="106" y="80" width="72" height="8" rx="2" fill="#e53935"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fdd835" stroke-width="14" stroke-linecap="round"/>
          <path d="${SLIDE_D}" fill="none" stroke="#fbc02d" stroke-width="4" stroke-linecap="round" transform="translate(0 -6)"/>
          <path class="track" d="${SLIDE_D}" fill="none" stroke="none"/>`;
        path = g.querySelector('.track'); L = path.getTotalLength();
        samples = Array.from({ length: 81 }, (_, i) => { const p = path.getPointAtLength(L * i / 80); return { x: p.x, y: p.y, l: L * i / 80 }; });
      },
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
      queue.forEach((q, i) => { q.state = 'queued'; q.pose = 'stand'; move(q, 92 - i * 26, G, 350, 1).then(ok => { if (ok) { q.face = 1; place(q); } }); });
    }
    async function climb(k) {
      busy = true; k.state = 'climb'; k.pose = 'stand';
      if (k.y < G - 1 && !await fall(k)) { busy = false; return lineUp(); }
      if (!await walk(k, 123, G)) { busy = false; return lineUp(); }
      k.pose = 'climb'; k.railTop = 68; say(LINES.upupup);
      const ok = await tween(k, 2000, u => { k.y = G - (G - 81) * u; k.x = 123 + Math.sin(u * Math.PI * 7) * 1.5; });
      k.pose = 'stand';
      if (!ok) { busy = false; return lineUp(); }
      const up = await move(k, 142, 81, 300);
      busy = false; lineUp();
      if (up) goTop(k);   // not if they were taken away from it meanwhile
    }
    async function goTop(k) {
      k.state = 'slide'; k.pose = 'sit'; k.face = 1; k.x = clamp(k.x, 120, 160); k.y = 81; k.rot = 0; place(k);
      if (!await move(k, 168, 81, 350)) return;
      slideFrom(k, 0);
    }
    async function slideFrom(k, l0) {
      k.state = 'slide'; k.pose = 'sit'; k.face = 1; say(LINES.wee); sfx('squeak');
      const ok = await tween(k, 1600 * (1 - l0 / L) + 200, u => {
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, l = l0 + (L - l0) * e;
        const a = path.getPointAtLength(l), b = path.getPointAtLength(Math.min(L, l + 3));
        k.x = a.x; k.y = a.y - 3; k.rot = Math.atan2(b.y - a.y, b.x - a.x) * 60 / Math.PI;
      });
      if (!ok) return;
      k.pose = 'stand'; k.rot = 0; k.y = G; place(k); say(LINES.down); sfx('pop');
      await sleep(900); if (k.state === 'slide' && !k.held) walkHome(k);
    }
    return eq;
  }

  // the swings, on one long frame: two baby swings with bucket seats, then two bigger ones
  function swingsEq() {
    const PY = 50;
    // px: where it hangs from; len: how long its ropes are; most: how high it goes. They all keep time, so neighbours don't bump
    const sw = [{ px: 92, baby: true, col: '#fb8c00' }, { px: 146, baby: true, col: '#8e24aa' }, { px: 222, col: '#43a047' }, { px: 290, col: '#1e88e5' }];
    for (const s of sw) Object.assign(s, s.baby ? { len: 88, most: 17 } : { len: 110, most: 24 });
    const seat = s => { const r = s.a * Math.PI / 180; return { x: s.px + s.len * Math.sin(r), y: PY + s.len * Math.cos(r) }; };
    const ropes = s => `<path d="M${s.px - SWING_ROPE} ${PY} V${PY + s.len - (s.baby ? 12 : 0)} M${s.px + SWING_ROPE} ${PY} V${PY + s.len - (s.baby ? 12 : 0)}" stroke="#90a4ae" stroke-width="2" stroke-dasharray="3 1.5"/>`;
    const bucket = s => { const y = PY + s.len; return `<path d="M${s.px - 15} ${y - 13} H${s.px + 15} L${s.px + 12} ${y + 1} Q${s.px} ${y + 6} ${s.px - 12} ${y + 1} Z" fill="${s.col}"/><path d="M${s.px - 15} ${y - 12} H${s.px + 15}" stroke="#ffffff" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round"/>`; };
    const clear = () => { for (const s of sw) { Object.assign(s, { a: 0, amp: 0, ph: 0, kid: null, wees: 0, last: 0 }); if (s.front) s.front.style.display = 'none'; } };
    const aFrame = x => `<line x1="${x}" y1="${PY}" x2="${x - 16}" y2="208"/><line x1="${x}" y1="${PY}" x2="${x + 16}" y2="208"/>`;
    return {
      name: LINES.swings,
      draw(g) {
        g.innerHTML = `<g stroke="#546e7a" stroke-width="5" stroke-linecap="round">${aFrame(62)}${aFrame(184)}${aFrame(330)}<line x1="54" y1="${PY}" x2="338" y2="${PY}" stroke="#e53935" stroke-width="7"/></g>`
          + sw.map((s, i) => `<g class="sw${i}">${ropes(s)}${s.baby ? bucket(s) : `<rect x="${s.px - 16}" y="${PY + s.len - 2}" width="32" height="6" rx="2" fill="${s.col}"/>`}</g>`).join('');
        sw.forEach((s, i) => {
          s.g = g.querySelector('.sw' + i);
          if (!s.baby || s.front) return;
          // the bucket again, in front of whoever is sitting in it
          s.front = el('g', { 'pointer-events': 'none' }, bucket(s)); st.svg.querySelector('.famFront').before(s.front);
        });
        clear();
      },
      reset: clear,
      take(k) { for (const s of sw) if (s.kid === k) s.kid = null; },
      drop(k, p) {
        if (p.x < 54 || p.x > 346 || p.y < PY + 20 || p.y > 214) return false;
        const away = s => Math.abs(p.x - seat(s).x), s = sw.filter(s => !s.kid).sort((a, b) => away(a) - away(b))[0];   // the nearest free one
        if (!s) return false;
        s.kid = k; s.wees = 0;
        getOn(k, () => { const q = seat(s); return { x: q.x, y: q.y - 3, rot: -s.a, face: 1 }; }, s.baby ? 'babySwing' : 'swing').then(ok => { if (ok) say(LINES.swing); });
        return true;
      },
      tick(t, dt) {
        for (const s of sw) {
          if (!s.g) continue;
          const on = s.kid && s.kid.state === 'ride' && s.kid.ride;
          s.amp += ((on ? s.most : 0) - s.amp) * Math.min(1, dt / (on ? 2500 : 1200));
          s.ph += dt / 1000 * Math.PI * 2 / 2.6;
          s.a = s.amp * Math.sin(s.ph);
          const c = Math.sign(Math.cos(s.ph));
          if (on && c < 0 && s.last > 0 && s.amp > s.most * 0.46 && s.wees < 3) { s.wees++; say(LINES.wee); }
          s.last = c;
          const turn = `rotate(${(-s.a).toFixed(2)} ${s.px} ${PY})`;
          s.g.setAttribute('transform', turn);
          if (s.front) { s.front.setAttribute('transform', turn); s.front.style.display = s.kid && s.kid.state === 'ride' ? '' : 'none'; }
        }
      },
    };
  }

  // the seesaw: two seats a side
  function seesawEq() {
    const P = { x: 200, y: 182 }, HALF = 126, MAX = 11;
    const seats = [-108, -66, 66, 108].map(x => ({ x, side: x < 0 ? 'L' : 'R', kid: null }));
    let plank, angle = 0, rockT = 0, rocks = 0, lastSign = 0, rocking = false;
    const count = side => seats.filter(s => s.side === side && s.kid).length;
    return {
      name: LINES.seesaw,
      draw(g) {
        // each seat has a handle in front of it, towards the middle
        g.innerHTML = `<path d="M184 208 L200 180 L216 208 Z" fill="#8d6e63" stroke="#5d4037" stroke-width="2" stroke-linejoin="round"/>
          <g class="plank"><rect x="${-HALF}" y="-4" width="${HALF * 2}" height="8" rx="3" fill="#1e88e5"/>
          ${seats.map(s => `<rect x="${s.x - 10}" y="-6" width="20" height="4" rx="2" fill="#fdd835"/>`).join('')}
          <path d="${seats.map(s => { const d = Math.sign(s.x); return `M${s.x - d * 18} -4 v-12 h${d * 8}`; }).join(' ')}" stroke="#546e7a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
          <circle cx="200" cy="182" r="4" fill="#37474f"/>`;
        plank = g.querySelector('.plank');
      },
      take(k) {
        const s = seats.find(s => s.kid === k); if (!s) return;
        const both = count('L') && count('R'); s.kid = null;
        if (both && !count(s.side)) setTimeout(() => say(LINES.down), 300);   // the other side comes down
      },
      reset() { for (const s of seats) s.kid = null; angle = 0; rocks = 0; rocking = false; },
      drop(k, p) {
        if (p.x < 60 || p.x > 340 || p.y < 110 || p.y > 216) return false;
        // the nearest free seat on the side they were put; in the middle, the side with fewer on it
        const side = p.x < 180 ? 'L' : p.x > 220 ? 'R' : count('L') > count('R') ? 'R' : 'L', away = s => Math.abs(P.x + s.x - p.x) + (s.side === side ? 0 : 1000);
        const s = seats.filter(s => !s.kid).sort((a, b) => away(a) - away(b))[0];
        if (!s) return false;
        s.kid = k;
        getOn(k, () => { const q = rot(0, 0, s.x, -5, angle); return { x: P.x + q.x, y: P.y + q.y, rot: angle, face: s.side === 'L' ? 1 : -1 }; }, 'seesaw')
          .then(ok => { if (ok && s.kid === k) say(count('L') && count('R') ? LINES.up : LINES.down); });
        return true;
      },
      tick(t, dt) {
        if (!plank) return;
        const on = side => seats.some(s => s.side === side && s.kid && s.kid.state === 'ride' && s.kid.ride);
        const seated = on('L') && on('R');
        if (seated && !rocking) {   // start rocking from where the plank is now
          rocking = true; rocks = 0; lastSign = 0;
          rockT = t - Math.asin(clamp(-angle / MAX, -1, 1)) * 1300 / Math.PI;
        } else if (!seated) rocking = false;
        let target;
        if (rocking) {
          const w = (t - rockT) / 1300 * Math.PI;
          target = -MAX * Math.sin(w);
          const sign = Math.sign(Math.cos(w));   // turns at the top and bottom
          if (sign !== lastSign) { if (lastSign && rocks < 6) say(rocks % 2 ? LINES.up : LINES.down); if (lastSign) rocks++; lastSign = sign; }
        } else target = count('L') && count('R') ? angle : count('L') ? -MAX : count('R') ? MAX : 0;
        angle += (target - angle) * (rocking ? 1 : Math.min(1, dt / 120));
        plank.setAttribute('transform', `translate(${P.x} ${P.y}) rotate(${angle.toFixed(2)})`);
      },
    };
  }

  // the fort: ladder up to a fort, monkey bars across, the other fort, the fireman's pole down
  function fortEq() {
    const DECK = 110, BAR = 70, BX0 = 128, BX1 = 272, POLE = 332, HANG = BAR + 60, RAIL = DECK - 24;   // RAIL: the top of the ladder's sides
    const fort = (x0, col) => `<g stroke="#795548" stroke-width="5" stroke-linecap="round"><line x1="${x0}" y1="208" x2="${x0}" y2="48"/><line x1="${x0 + 44}" y1="208" x2="${x0 + 44}" y2="48"/></g>
      <rect x="${x0 - 4}" y="${DECK}" width="52" height="7" rx="2" fill="#8d6e63"/>
      <path d="M${x0} ${DECK - 2} v-18 M${x0 + 44} ${DECK - 2} v-18 M${x0} ${DECK - 14} h44" stroke="#a1887f" stroke-width="3" fill="none"/>
      <path d="M${x0 - 8} 48 L${x0 + 22} 24 L${x0 + 52} 48 Z" fill="${col}"/>`;
    return {
      name: LINES.fort,
      draw(g) {
        const rungs = Array.from({ length: 5 }, (_, i) => `<line x1="53" y1="${190 - i * 18}" x2="75" y2="${190 - i * 18}"/>`).join('');
        const bars = Array.from({ length: 8 }, (_, i) => `<circle cx="${BX0 + 10 + i * 18.5}" cy="${BAR}" r="3" fill="#fdd835" stroke="#455a64" stroke-width="1.5"/>`).join('');
        g.innerHTML = fort(84, '#e53935') + fort(272, '#1e88e5')
          + `<g stroke="#546e7a" stroke-width="4" stroke-linecap="round"><line x1="53" y1="208" x2="53" y2="${RAIL}"/><line x1="75" y1="208" x2="75" y2="${RAIL}"/>${rungs}</g>
          <line x1="${BX0}" y1="${BAR}" x2="${BX1}" y2="${BAR}" stroke="#455a64" stroke-width="5" stroke-linecap="round"/>${bars}
          <path d="M316 92 H${POLE} V208" stroke="#b0bec5" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      },
      reset() {}, take() {},
      drop(k, p) {
        if (p.x > 44 && p.x < 84 && p.y > DECK - 10 && p.y < 214) { go(k, 'ladder'); return true; }
        if (p.x >= 76 && p.x < BX0 && p.y > 40 && p.y < DECK + 12) { go(k, 'deckA'); return true; }
        if (p.x >= BX0 && p.x <= BX1 && p.y > 40 && p.y < HANG + 20) { go(k, 'bars', clamp(p.x, BX0 + 6, BX1 - 6)); return true; }
        if (p.x > BX1 && p.x < POLE - 8 && p.y > 40 && p.y < DECK + 12) { go(k, 'deckB'); return true; }
        if (Math.abs(p.x - POLE) < 16 && p.y > 80 && p.y < 214) { go(k, 'pole', clamp(p.y + 26, DECK, G)); return true; }
        return false;
      },
    };
    async function go(k, from, at) {
      k.state = 'climb'; k.pose = 'stand'; k.rot = 0;
      const steps = ['ladder', 'deckA', 'bars', 'deckB', 'pole'];
      for (const step of steps.slice(steps.indexOf(from))) {
        if (step === 'ladder') {
          say(LINES.climb);
          if (k.y < G - 1 && !await fall(k)) return;
          if (!await walk(k, 64, G)) return;
          k.pose = 'climb'; k.railTop = RAIL + 2; say(LINES.upupup);
          if (!await tween(k, 1500, u => { k.y = G - (G - DECK) * u; })) return;
          k.pose = 'stand';
        } else if (step === 'deckA') {
          if (from === 'deckA') { k.pose = 'stand'; k.y = DECK; k.x = clamp(k.x, 88, 124); place(k); }
          if (!await walk(k, 122, DECK)) return;
        } else if (step === 'bars') {
          k.pose = 'hang'; k.face = 1; k.barY = BAR; say(LINES.swingswing);
          const hangY = BAR + k.c.head + k.c.r + 3;   // their feet, with their head just under the bar
          const x0 = from === 'bars' ? at : BX0 + 4;
          if (!await move(k, x0, hangY, 250)) return;
          for (let x = x0; x < BX1 - 6; x += 18.5) {
            const nx = Math.min(BX1 - 6, x + 18.5);
            if (!await tween(k, 420, u => { k.x = x + (nx - x) * u; k.y = hangY + Math.sin(u * Math.PI) * -3; })) return;
          }
          k.pose = 'stand'; sfx('pop');
          if (!await move(k, BX1 + 10, DECK, 300)) return;
        } else if (step === 'deckB') {
          if (from === 'deckB') { k.pose = 'stand'; k.y = DECK; k.x = clamp(k.x, BX1 + 4, 314); place(k); }
          if (!await walk(k, 322, DECK)) return;
        } else if (step === 'pole') {
          const y0 = from === 'pole' ? at : DECK;
          if (!await move(k, POLE + poleGap(k.c), y0, 250)) return;
          k.pose = 'pole'; k.face = -1;
          say(LINES.whoosh); sfx('squeak');
          if (!await tween(k, 300 + (G - y0) * 7, u => { k.y = y0 + (G - y0) * u * u; })) return;
          k.pose = 'stand'; place(k); say(LINES.down);
          await sleep(800); if (k.state === 'climb' && !k.held) walkHome(k);
        }
      }
    }
  }

  // the roundabout
  function roundaboutEq() {
    const CX = 200, CY = 190, RX = 78, RY = 14, R = 0.68;
    let posts, spin = 0, w = 0, riders = [], said = 0;
    return {
      name: LINES.roundabout,
      draw(g) {
        g.innerHTML = `<ellipse cx="${CX}" cy="${CY + 6}" rx="${RX}" ry="${RY}" fill="#c62828"/><rect x="${CX - RX}" y="${CY}" width="${RX * 2}" height="6" fill="#c62828"/>
          <ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="#ef5350"/><g class="posts"></g>
          <line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - 40}" stroke="#546e7a" stroke-width="5" stroke-linecap="round"/><circle cx="${CX}" cy="${CY - 42}" r="5" fill="#fdd835"/>`;
        posts = g.querySelector('.posts');
      },
      reset() { riders = []; spin = 0; w = 0; },
      take(k) { riders = riders.filter(r => r.k !== k); },
      drop(k, p) {
        if (p.x < CX - RX - 14 || p.x > CX + RX + 14 || p.y < CY - 70 || p.y > CY + 26 || riders.length >= 3) return false;
        const th = Math.acos(clamp((p.x - CX) / (RX * R), -1, 1)) - spin, r = { k, th };
        riders.push(r);
        getOn(k, () => { const a = r.th + spin, sn = Math.sin(a); return { x: CX + RX * R * Math.cos(a), y: CY + RY * R * sn - 1, rot: 0, face: sn > 0 ? -1 : 1 }; }, 'stand')
          .then(ok => { if (ok && (riders.length === 1 || Date.now() - said > 4000)) { said = Date.now(); say(LINES.round); } });
        return true;
      },
      tick(t, dt) {
        if (!posts) return;
        const on = riders.some(r => r.k.state === 'ride');
        // whoever is further round the back is drawn behind, so a tall one there doesn't hide a small one in front
        const order = riders.filter(r => r.k.state === 'ride').map(r => r.k).sort((a, b) => a.y - b.y);
        for (let i = order.length - 1; i > 0; i--) if (order[i].g.compareDocumentPosition(order[i - 1].g) & Node.DOCUMENT_POSITION_FOLLOWING) order[i].g.before(order[i - 1].g);
        w += ((on ? 1.3 : 0) - w) * Math.min(1, dt / 900);
        spin += w * dt / 1000;
        posts.innerHTML = [0, 1, 2, 3].map(i => { const a = spin + i * Math.PI / 2, x = CX + RX * 0.86 * Math.cos(a), y = CY + RY * 0.86 * Math.sin(a); return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y - 24).toFixed(1)}" stroke="${i % 2 ? '#fdd835' : '#29b6f6'}" stroke-width="4" stroke-linecap="round"/>`; }).join('');
      },
    };
  }

  // three bouncy ducks on springs
  function ducksEq() {
    const BASE = 207, ducks = [{ x: 88, col: '#fdd835' }, { x: 196, col: '#f48fb1' }, { x: 304, col: '#4fc3f7' }];
    const seat = d => rot(d.x, BASE, d.x - 4, 158, d.a);
    return {
      name: LINES.ducks,
      draw(g) {
        g.innerHTML = ducks.map((d, i) => `<path d="M${d.x - 9} ${BASE} h18" stroke="#546e7a" stroke-width="5" stroke-linecap="round"/>
          <g class="dk${i}"><path d="M${d.x} ${BASE - 2} ${Array.from({ length: 5 }, (_, j) => `L${d.x + (j % 2 ? -7 : 7)} ${BASE - 6 - j * 5}`).join(' ')} L${d.x} ${BASE - 30}" stroke="#90a4ae" stroke-width="3" fill="none" stroke-linejoin="round"/>
          <ellipse cx="${d.x}" cy="${BASE - 38}" rx="25" ry="13" fill="${d.col}"/><path d="M${d.x - 24} ${BASE - 42} l-8 -6 l2 10 Z" fill="${d.col}"/>
          <circle cx="${d.x + 22}" cy="${BASE - 56}" r="10" fill="${d.col}"/><path d="M${d.x + 30} ${BASE - 58} l10 3 l-10 3 Z" fill="#ff8f00"/><circle cx="${d.x + 24}" cy="${BASE - 59}" r="1.8" fill="#263238"/>
          <path d="M${d.x + 12} ${BASE - 50} v-8 h-6" stroke="#e53935" stroke-width="3" fill="none" stroke-linecap="round"/></g>`).join('');
        ducks.forEach((d, i) => { d.g = g.querySelector('.dk' + i); });
        this.reset();
      },
      reset() { for (const d of ducks) Object.assign(d, { a: 0, amp: 0, ph: 0, kid: null, boings: 0, last: 0 }); },
      take(k) { for (const d of ducks) if (d.kid === k) d.kid = null; },
      drop(k, p) {
        const d = ducks.filter(d => !d.kid && Math.abs(p.x - d.x) < 56 && p.y > 110 && p.y < 214).sort((a, b) => Math.abs(p.x - a.x) - Math.abs(p.x - b.x))[0];
        if (!d) return false;
        d.kid = k; d.boings = 0;
        getOn(k, () => { const q = seat(d); return { x: q.x, y: q.y, rot: d.a, face: 1 }; }, 'duck').then(ok => { if (ok) say(LINES.boing); });
        return true;
      },
      tick(t, dt) {
        for (const d of ducks) {
          if (!d.g) continue;
          const on = d.kid && d.kid.state === 'ride' && d.kid.ride;
          d.amp += ((on ? 12 : 0) - d.amp) * Math.min(1, dt / (on ? 600 : 900));
          d.ph += dt / 1000 * Math.PI * 2 / 1.1;
          d.a = d.amp * Math.sin(d.ph);
          const c = Math.sign(Math.cos(d.ph));
          if (on && c < 0 && d.last > 0 && d.boings < 3) { d.boings++; if (d.boings > 1) say(LINES.boing); }
          d.last = c;
          d.g.setAttribute('transform', `rotate(${d.a.toFixed(2)} ${d.x} ${BASE})`);
        }
      },
    };
  }

  // the tunnel: in one end, out the other
  function tunnelEq() {
    const X0 = 132, X1 = 268, TOP = 168, BOT = 206;
    let tube, inside = 0;
    return {
      name: LINES.tunnel,
      draw(g) {
        const rings = Array.from({ length: 6 }, (_, i) => `<line x1="${X0 + 20 + i * 19}" y1="${TOP}" x2="${X0 + 20 + i * 19}" y2="${BOT}" stroke="#c62828" stroke-width="3"/>`).join('');
        g.innerHTML = `<g class="tube"><rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${BOT - TOP}" rx="6" fill="#ef5350"/>${rings}
          <ellipse cx="${X0}" cy="${(TOP + BOT) / 2}" rx="9" ry="${(BOT - TOP) / 2}" fill="#ef5350"/><ellipse cx="${X0}" cy="${(TOP + BOT) / 2}" rx="6" ry="${(BOT - TOP) / 2 - 4}" fill="#4e342e"/>
          <ellipse cx="${X1}" cy="${(TOP + BOT) / 2}" rx="9" ry="${(BOT - TOP) / 2}" fill="#ef5350"/><ellipse cx="${X1}" cy="${(TOP + BOT) / 2}" rx="6" ry="${(BOT - TOP) / 2 - 4}" fill="#4e342e"/></g>`;
        tube = g.querySelector('.tube');
      },
      reset() { inside = 0; }, take() {},
      drop(k, p) {
        if (p.x < X0 - 40 || p.x > X1 + 40 || p.y < TOP - 60 || p.y > BOT + 8) return false;
        crawl(k, p.x < (X0 + X1) / 2 ? 1 : -1);
        return true;
      },
      tick(t) { if (tube) tube.setAttribute('transform', inside > 0 ? `translate(0 ${(Math.sin(t / 90) * 1.2).toFixed(2)})` : ''); },
    };
    async function crawl(k, dir) {
      k.state = 'crawl'; k.pose = 'stand'; k.rot = 0;
      const a = dir > 0 ? X0 : X1, b = dir > 0 ? X1 : X0;
      if (k.y < G - 1 && !await fall(k)) return;
      if (!await walk(k, a - dir * 14, G)) return;
      k.face = dir; say(LINES.in);
      k.g.style.opacity = 0; inside++;
      let ok = await move(k, a + dir * 20, G, 400);
      ok = ok && await move(k, b - dir * 20, G, 1600);
      inside = Math.max(0, inside - 1);
      if (!ok) { k.g.style.opacity = 1; return; }
      k.g.style.opacity = 1; say(LINES.out); sfx('pop');
      if (!await move(k, b + dir * 16, G, 400)) return;
      await sleep(900); if (k.state === 'crawl' && !k.held) walkHome(k);
    }
  }

  // the sandpit: sit and dig, and a pile grows beside them
  function sandpitEq() {
    const X0 = 100, X1 = 300, TOP = 180, BOT = 210;
    let piles, diggers = [];
    return {
      name: LINES.sandpit,
      draw(g) {
        g.innerHTML = `<rect x="${X0 - 6}" y="${TOP - 4}" width="${X1 - X0 + 12}" height="${BOT - TOP + 6}" rx="3" fill="#8d6e63"/>
          <rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${BOT - TOP - 2}" rx="2" fill="#ffe082"/><g class="piles"></g>
          <path d="M276 198 l-3 -14 h20 l-3 14 Z" fill="#e53935"/><path d="M274 184 Q283 176 292 184" stroke="#e53935" stroke-width="1.5" fill="none"/>
          <path d="M118 200 l-6 -16" stroke="#1e88e5" stroke-width="2.5" stroke-linecap="round"/><path d="M110 183 l-3 -7 l6 -2 l2 7 Z" fill="#1e88e5"/>`;
        piles = g.querySelector('.piles');
      },
      reset() { diggers = []; },
      take(k) { diggers = diggers.filter(d => d.k !== k); },
      drop(k, p) {
        if (p.x < X0 - 10 || p.x > X1 + 10 || p.y < TOP - 70 || p.y > BOT + 6) return false;
        let x = clamp(p.x, X0 + 16, X1 - 40);
        for (const o of diggers) if (Math.abs(o.x - x) < 34) x = o.x + (x < o.x ? -34 : 34);
        x = clamp(x, X0 + 16, X1 - 40);
        const d = { k, x, size: 0, digs: 0, nextSay: performance.now() + 4000 };
        diggers.push(d);
        getOn(k, () => ({ x: d.x, y: 197, rot: 0, face: 1 }), 'dig').then(ok => { if (ok) say(LINES.dig); });
        return true;
      },
      tick(t, dt) {
        if (!piles) return;
        for (const d of diggers) {
          if (d.k.state !== 'ride') continue;
          d.size = Math.min(1, d.size + dt / 12000);
          if (t > d.nextSay && d.digs < 2) { d.digs++; d.nextSay = t + 6000; say(LINES.digdig); }
        }
        piles.innerHTML = diggers.map(d => `<ellipse cx="${d.x + 22}" cy="202" rx="${(3 + d.size * 9).toFixed(1)}" ry="${(1.5 + d.size * 6).toFixed(1)}" fill="#ffca28"/>`).join('');
      },
    };
  }
  const EQUIPMENT = [slideEq, swingsEq, seesawEq, fortEq, roundaboutEq, ducksEq, tunnelEq, sandpitEq];

  /* ---------- the scene ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('pgCss')) { const c = document.createElement('style'); c.id = 'pgCss'; c.textContent = CSS; document.head.appendChild(c); }
    o.root.innerHTML = '<div class="pg"></div>';
    const wrap = o.root.firstChild;
    // in layers, so what's moving doesn't redraw what isn't: the background, the clouds, the equipment, then everyone and the buttons
    const layer = cls => { const v = el('svg', { viewBox: '0 0 400 250', preserveAspectRatio: 'xMidYMid meet', class: cls }); wrap.appendChild(v); return v; };
    const back = layer('still'), sky = layer('still'), svg = layer('main');
    back.innerHTML = `<rect x="-600" y="-600" width="1600" height="776" fill="#8fd3f7"/>
      <circle cx="350" cy="30" r="18" fill="#ffd54f"/>
      <path class="hills" d="M-1000 176 ${[0, 1, 2, 3, 4, 5].map(i => `L${-1000 + i * 400} 168 q90 -28 190 -2 q100 -20 210 2`).join(' ')} V176 Z" fill="#81c784"/>
      <rect x="-600" y="170" width="1600" height="44" fill="#9ccc65"/>
      <rect x="-600" y="212" width="1600" height="600" fill="#ffe0b2"/>
      <line x1="-600" y1="212" x2="1000" y2="212" stroke="#d7a86e" stroke-width="1.5"/>`;
    sky.innerHTML = '<g class="clouds"></g>';
    svg.innerHTML = `<g class="birds"></g><g class="famBack"></g><g class="kids"></g><g class="famFront"></g>
      <g class="homeBtn"><circle cx="322" cy="228" r="18" fill="#ffffff" opacity=".95" stroke="#00897b" stroke-width="2"/><g transform="translate(322 236) scale(.62)" stroke-linecap="round"><path d="M-14 -22 A15 15 0 0 1 14 -14 L-14 -14 Z" fill="#26a69a"/><path d="M-14 -14 H14 L9 -2 H-9 Z" fill="#00796b"/><path d="M14 -16 L22 -26" stroke="#455a64" stroke-width="3.5"/><circle cx="-8" cy="4" r="4.5" fill="#37474f"/><circle cx="8" cy="4" r="4.5" fill="#37474f"/></g></g>
      <g class="arrow" data-dir="-1"><circle cx="24" cy="128" r="20" fill="#ffffff" opacity=".9"/><path d="M28 118 L18 128 L28 138" stroke="#455a64" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="arrow" data-dir="1"><circle cx="376" cy="128" r="20" fill="#ffffff" opacity=".9"/><path d="M372 118 L382 128 L372 138" stroke="#455a64" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    st = { o, svg, wrap, layers: [], hills: back.querySelector('.hills'), hillX: 0, eqs: EQUIPMENT.map(f => f()), eqI: 0, kids: [], birds: [], clouds: [], startT: performance.now(), ending: false, nextBird: performance.now() + 4000 };
    const s = st;
    const cg = sky.querySelector('.clouds');
    for (const [x, y, sc] of [[60, 26, 1], [230, 16, 0.8], [420, 40, 0.9]]) {
      const c = el('g', {}, '<ellipse cx="0" cy="0" rx="22" ry="9" fill="#fff"/><ellipse cx="-11" cy="-5" rx="11" ry="8" fill="#fff"/><ellipse cx="9" cy="-7" rx="13" ry="10" fill="#fff"/>');
      cg.appendChild(c); s.clouds.push({ g: c, x, y, sc, v: 3 + sc * 2 });
    }
    const kg = svg.querySelector('.kids');
    KIDS.forEach((c, i) => {
      const g = el('g', { class: 'kid' }, kidSVG(c)); kg.appendChild(g);
      const k = { c, g, legs: g.querySelector('.legs'), arms: g.querySelector('.arms'), sleeves: g.querySelector('.sleeves'), home: [HOMES[i], PATH_Y], x: HOMES[i], y: PATH_Y, rot: 0, face: 1, pose: 'stand', state: 'idle', tok: null };
      place(k); s.kids.push(k);
    });
    showEq(o.first || 0, false);
    svg.addEventListener('pointerdown', down);
    let last = performance.now(), cloudT = 0;
    (function loop(t) {
      if (st !== s) return;
      const dt = Math.min(100, t - last); last = t;
      if (t - cloudT > 120) { const cd = cloudT ? Math.min(400, t - cloudT) : 0; cloudT = t; for (const c of s.clouds) { c.x += c.v * cd / 1000; if (c.x > 460) c.x = -60; c.g.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y}) scale(${c.sc})`); } }   // they drift so slowly that eight times a second is plenty
      if (t > s.nextBird) { addBird(); s.nextBird = t + 7000 + Math.random() * 9000; }
      for (const b of s.birds.slice()) {
        b.x += b.vx * dt / 1000; b.y += (b.flee ? -40 : 0) * dt / 1000;
        b.g.setAttribute('transform', `translate(${b.x.toFixed(1)} ${(b.y + Math.sin(b.x / 18) * 4).toFixed(1)}) scale(${b.vx > 0 ? 1.4 : -1.4} 1.4)`);
        if (b.x < -80 || b.x > 480 || b.y < -80) { b.g.remove(); s.birds.splice(s.birds.indexOf(b), 1); }
      }
      for (const k of s.kids) if (k.held) follow(k);
      const eq = s.eqs[s.eqI]; if (eq.tick) eq.tick(t, dt);
      rideTick(t); if (s.pan) panTick(t); if (s.fam) famTick(t);
      if (!s.ending && o.playMs && t - s.startT > o.playMs && !s.pan && !s.kids.some(k => k.held)) goHome();
      requestAnimationFrame(loop);
    })(last);
  }
  function addBird() {
    const s = st, fromLeft = Math.random() < 0.5;
    const g = el('g', { class: 'bird' }, '<rect x="-14" y="-12" width="28" height="22" fill="transparent"/><ellipse cx="0" cy="0" rx="7" ry="4" fill="#37474f"/><circle cx="6" cy="-2" r="3" fill="#37474f"/><path d="M9 -2 l3 1 l-3 1" fill="#ffa000"/><path class="wing" d="M-4 -1 Q-2 -11 4 -9 Q2 -4 2 -1 Z" fill="#546e7a"/>');
    s.svg.querySelector('.birds').appendChild(g);
    s.birds.push({ g, x: fromLeft ? -40 : 440, y: 14 + Math.random() * 40, vx: (fromLeft ? 1 : -1) * (34 + Math.random() * 16), flee: false });
  }
  const wide = s => { const b = s.wrap; return Math.max(400, 250 * (b.clientWidth || 400) / (b.clientHeight || 250)); };   // how much of the scene shows across, in its own units
  // the next equipment. dir 1: along to the right, so everything slides off to the left (-1 the other way); 0: just there
  function showEq(i, speak = true, dir = 0) {
    const s = st;
    s.eqs[s.eqI].reset();
    s.eqI = (i + s.eqs.length) % s.eqs.length;
    const lay = el('svg', { viewBox: '0 0 400 250', preserveAspectRatio: 'xMidYMid meet', class: 'eqL' }), eg = el('g', { class: 'eq' }); lay.appendChild(eg); s.wrap.insertBefore(lay, s.svg);
    s.eqs[s.eqI].draw(eg); s.eqs[s.eqI].reset();
    const before = s.layers.at(-1), now = { el: lay, x: before ? before.x + dir : 0 }; s.layers.push(now);
    // whatever they were doing stops there, and they go with the scenery
    for (const k of s.kids) if (!k.held) { k.tok = null; k.ride = null; k.state = 'away'; k.g.style.opacity = 1; }
    const shift = now.x, W = wide(s), say1 = () => { if (speak) say(s.eqs[s.eqI].name); };
    if (!dir) { s.layers.splice(0, s.layers.length - 1).forEach(l => l.el.remove()); s.kids.forEach(k => { if (!k.held) { k.state = 'idle'; k.x = k.home[0]; k.y = k.home[1]; k.rot = 0; k.pose = 'stand'; place(k); } }); say1(); return; }
    s.layers.forEach(l => { l.x0 = l.x; l.el.style.transform = `translateX(${l.x * 100}%)`; });
    s.kids.forEach(k => { k.px = k.x; });
    s.pan = { t0: performance.now(), shift, W, hill: s.hillX, dir }; say1();
  }
  function panTick(t) {
    const s = st, p = s.pan, u = clamp((t - p.t0) / 500, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    for (const l of s.layers) { l.x = l.x0 - p.shift * e; l.el.style.transform = `translateX(${(l.x * 100).toFixed(2)}%)`; }
    s.hillX = p.hill - p.shift * p.W * 0.4 * e; s.hills.setAttribute('transform', `translate(${(s.hillX % 400).toFixed(1)} 0)`);
    for (const k of s.kids) if (k.state === 'away') { k.x = k.px - p.shift * p.W * e; place(k); }
    if (u < 1) return;
    s.pan = null; s.layers.splice(0, s.layers.length - 1).forEach(l => l.el.remove());
    // then they come walking in from the side they were left on, the one with furthest to go first
    const left = p.dir > 0, line = s.kids.filter(k => k.state === 'away').sort((a, b) => left ? b.home[0] - a.home[0] : a.home[0] - b.home[0]);
    line.forEach((k, i) => {
      Object.assign(k, { x: 200 + (left ? -1 : 1) * (p.W / 2 + 22 + i * 26), y: k.home[1], rot: 0, pose: 'stand', state: 'walk' }); const d = Math.abs(k.x - k.home[0]);
      move(k, k.home[0], k.home[1], d * 7, Math.round(d / 25)).then(ok => { if (ok) { k.state = 'idle'; k.face = 1; place(k); } });
    });
  }
  function down(e) {
    const s = st; if (!s || s.ending) return;
    const arrow = e.target.closest('.arrow');
    if (arrow) { e.preventDefault(); sfx('pop'); showEq(s.eqI + +arrow.dataset.dir, true, +arrow.dataset.dir); return; }
    if (e.target.closest('.homeBtn')) { e.preventDefault(); sfx('pop'); goHome(); return; }
    const bg = e.target.closest('.bird');
    if (bg) { const b = s.birds.find(x => x.g === bg); if (b && !b.flee) { b.flee = true; b.vx *= 2.2; bg.classList.add('flee'); say(LINES.bird); sfx('squeak'); } return; }
    const kg = e.target.closest('.kid'); if (!kg) return;
    const k = s.kids.find(x => x.g === kg), eq = s.eqs[s.eqI];
    if (!k || BUSY.has(k.state) || k.state === 'away' || k.held) return;
    e.preventDefault();
    k.tok = {}; k.ride = null; eq.take(k);
    k.state = 'drag'; k.held = true; k.pose = 'stand'; k.rot = 0; k.g.style.opacity = 1;
    kg.parentNode.appendChild(kg);   // on top of the others
    sfx('pop');
    try { s.svg.setPointerCapture(e.pointerId); } catch (err) {}
    // the page is measured once, and the finger followed once a frame (by the loop in start), however often it reports
    const m = s.svg.getScreenCTM().inverse();
    k.follow = null;
    const mv = ev => { if (ev.pointerId === e.pointerId) k.follow = { x: m.a * ev.clientX + m.c * ev.clientY + m.e, y: m.b * ev.clientX + m.d * ev.clientY + m.f + 26 }; };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      s.svg.removeEventListener('pointermove', mv); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up);
      follow(k); k.held = false; if (st !== s) return;
      const p = { x: k.x, y: k.y - 26 };
      if (s.ending || !s.eqs[s.eqI].drop(k, p)) {
        if (p.y < G - 20 && !s.ending) {   // let go in the sky or on the grass: hop down and stand there
          k.state = 'ground'; say(LINES.jump);
          fall(k).then(ok => { if (ok) sfx('squeak'); });
        } else if (k.y > PATH_Y - 22 || s.ending) walkHome(k);
        else { k.state = 'ground'; k.y = Math.max(k.y, G); place(k); }
      }
    };
    s.svg.addEventListener('pointermove', mv); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
    mv(e); follow(k);
  }
  function follow(k) { if (!k.follow) return; k.x = k.follow.x; k.y = k.follow.y; k.follow = null; place(k); }

  /* ---------- time to go home ---------- */
  function adultSVG(c, waving) {
    const hair = c.long ? `<path d="M-12 -84 A12 12 0 0 1 12 -84 L13 -64 Q8 -62 8 -70 L8 -86 Q0 -92 -8 -86 L-8 -70 Q-8 -62 -13 -64 Z" fill="${c.hair}"/>` : `<path d="M-11 -85 A11 11 0 0 1 11 -85 Q6 -92 -2 -91 Q-8 -91 -11 -85Z" fill="${c.hair}"/><path d="M-7 -78 Q0 -70 7 -78 Q6 -72 0 -71 Q-6 -72 -7 -78Z" fill="${c.hair}"/>`;
    return `<g class="lg"><path d="M0 0 L0 38" stroke="${c.pants}" stroke-width="8" stroke-linecap="round"/><path d="M1 39 h-8" stroke="#263238" stroke-width="5" stroke-linecap="round"/></g><g class="lg"><path d="M0 0 L0 38" stroke="${c.pants}" stroke-width="8" stroke-linecap="round"/><path d="M1 39 h-8" stroke="#263238" stroke-width="5" stroke-linecap="round"/></g>
      <path d="M9 -67 L${waving ? '15 -46' : '-14 -52'}" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/><rect x="-12" y="-73" width="24" height="36" rx="8" fill="${c.shirt}"/>
      ${waving ? `<path class="wave" d="M-10 -67 L-24 -84" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/>` : `<path d="M-9 -67 L-17 -50" stroke="${c.skin}" stroke-width="5.5" stroke-linecap="round"/>`}
      <circle cy="-83" r="11" fill="${c.skin}"/>${hair}<circle cx="-5" cy="-84" r="1.5" fill="#263238"/><circle cx="2" cy="-84" r="1.5" fill="#263238"/><path d="M-6 -79 Q-2 -76 2 -79" stroke="#263238" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  const SEATS = [-31, -3, 25], WHEELS = [-34, 0, 34];
  function famTick(t) {
    const f = st.fam, going = Math.abs(f.x - f.last) > 0.01, ph = f.x / 9; f.last = f.x;
    const at = `translate(${f.x.toFixed(1)} ${(PATH_Y + 2 - (going ? Math.abs(Math.sin(ph)) * 1.2 : 0)).toFixed(1)})`; f.back.setAttribute('transform', at); f.front.setAttribute('transform', at);
    f.legs.forEach((l, i) => l.setAttribute('transform', `translate(${i % 2 ? 5 : -5} -39) rotate(${going ? (Math.sin(ph + (i % 2) * Math.PI) * 24).toFixed(1) : 0})`));
    f.wheels.forEach((w, i) => w.setAttribute('transform', `translate(${WHEELS[i]} -8) rotate(${(f.x * 7).toFixed(0)})`));
  }
  function famTo(x, ms) {
    const s = st, f = s.fam, x0 = f.x, t0 = performance.now();
    return new Promise(res => (function step(t) { if (st !== s) return res(false); const u = clamp((t - t0) / ms, 0, 1); f.x = x0 + (x - x0) * u; if (u < 1) requestAnimationFrame(step); else res(true); })(t0));
  }
  async function goHome() {
    const s = st; if (!s || s.ending) return;
    s.ending = true; s.wrap.classList.add('going'); s.nextLine = null; say(LINES.home);
    const W = wide(s), back = s.svg.querySelector('.famBack'), front = s.svg.querySelector('.famFront');
    const hood = c => c.head + c.r - sitDrop(c) - 14;   // each seat's hood is as tall as who sits under it needs
    back.innerHTML = `<g transform="translate(-80 0)">${adultSVG({ shirt: '#2e9e4f', pants: '#1b5e20', skin: '#f9cfab', hair: '#6d4527', long: true }, true)}</g><g transform="translate(80 0)">${adultSVG({ shirt: '#1e88e5', pants: '#1a3f7a', skin: '#f9cfab', hair: '#4a4f55' })}</g>
      <path d="M42 -30 L64 -50" stroke="#455a64" stroke-width="4" stroke-linecap="round"/>${SEATS.map((x, i) => `<path d="M${x - 14.5} -34 A14.5 ${hood(KIDS[i])} 0 0 1 ${x + 14.5} -34 Z" fill="${['#ffb300', '#29b6f6', '#ef5350'][i]}"/>`).join('')}<rect x="-47" y="-36" width="92" height="24" rx="5" fill="#00695c"/>`;
    front.innerHTML = `<rect x="-49" y="-26" width="96" height="16" rx="7" fill="#26a69a"/><path d="M-17 -26 V-10 M11 -26 V-10" stroke="#00897b" stroke-width="2"/>${WHEELS.map(() => '<g class="wh"><circle r="8" fill="#37474f"/><circle r="4.5" fill="#cfd8dc"/><path d="M-4.5 0 H4.5 M0 -4.5 V4.5" stroke="#78909c" stroke-width="1.5"/></g>').join('')}`;
    s.fam = { back, front, x: 200 + W / 2 + 110, last: 0, legs: [...back.querySelectorAll('.lg')], wheels: [...front.querySelectorAll('.wh')] };
    famTick(0);
    while (s.pan) { await sleep(60); if (st !== s) return; }
    const here = famTo(206, (s.fam.x - 206) * 9);
    await Promise.all(s.kids.map(async (k, i) => {
      // whoever's climbing or sliding gets to the end of it; the rest come straight away
      const t0 = performance.now(); while (st === s && (k.held || BUSY.has(k.state)) && performance.now() - t0 < 12000) await sleep(80);
      if (st !== s) return;
      s.eqs[s.eqI].take(k); await walkHome(k); await here; await sleep(i * 350); if (st !== s) return;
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
    for (const k of s.kids) k.tok = {};
    try { s.wrap.remove(); } catch (err) {}
  }
  window.Playground = { start, stop, _st: () => st, LINES, EQUIPMENT: EQUIPMENT.length };
})();
