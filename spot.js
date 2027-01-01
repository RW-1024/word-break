/* Spot the match. Two round cards of little pictures, and always exactly one picture is on both. They tap it on one card
   and then on the other: "Match!", it goes in the row at the top, and two new cards come. The wrong two: "Not a match.",
   and they carry on with the same cards. A sand timer in the middle runs for the whole game; it's over when the row is
   full or the sand has run out, however many they've found. The sand stops while cards move, and while nobody can see it.
   Every card has PICTURES pictures (6, like the children's version of the card game this comes from), all different sizes,
   a couple of big ones near the middle and smaller ones fitted in round them, turned any way up. The shared picture is
   always a clearly different size, turned differently and in a different spot on the two cards.
   Three levels (LEVELS): more matches to find in the same time.
   hint: with nobody touching it for a while, or after three wrong tries, the match wiggles.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   SpotMatch.start({ root, items, level, mins, hint, say(text), sfx(kind), burst(el), onDone({ tries, found, goal, timeUp }) })
     items: [{ name, mount(el), say() }], at least SpotMatch.need() of them       SpotMatch.stop() */
(() => {
  const LINES = { start: 'Spot the match!', match: 'Match!', nope: 'Not a match.', done: 'You found them all!', up: "Time's up!" };
  const LEVELS = { 1: { goal: 3 }, 2: { goal: 7 }, 3: { goal: 11 } };
  const PICTURES = { n: 6, ratio: 2.4 };   // on each card; ratio: the biggest to the smallest
  const DIFF = 1.45;       // the shared picture is at least this much bigger on one card than on the other
  const TOP = 44, IDLE = 12000, HURRY = 15000;   // HURRY: the sand changes colour for the last of it
  const CSS = `
  .spotGame { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 100% at 50% 0%, #5b4aa8, #2a2160); touch-action: none; user-select: none; -webkit-user-select: none; font-family: system-ui, sans-serif; }
  .spotGame .won { position: absolute; border-radius: 50%; background: rgba(0,0,0,.2); border: 3px dashed rgba(255,255,255,.35); box-sizing: border-box; }
  .spotGame .won .pic1 { animation: spPop .5s cubic-bezier(.3,1.6,.5,1); }
  @keyframes spPop { from { transform: scale(0); } }
  .spotGame .base { position: absolute; border-radius: 50%; background: #cfcbe6; box-shadow: 0 5px 0 #aaa4cd, 0 10px 0 #cfcbe6, 0 15px 0 #aaa4cd, 0 24px 22px rgba(0,0,0,.4); }
  .spotGame .base.low { opacity: .25; }
  .spotGame .disc { position: absolute; left: 0; top: 0; transition: transform .42s cubic-bezier(.4,0,.3,1), opacity .42s; perspective: 1600px; }
  .spotGame .disc.fly { transition: transform .6s cubic-bezier(.5,-.1,.6,1), opacity .6s; }
  .spotGame .disc .flip { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .4s; }
  .spotGame .disc.shut .flip { transform: rotateY(180deg); }
  .spotGame .face, .spotGame .back { position: absolute; inset: 0; border-radius: 50%; box-sizing: border-box; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
  .spotGame .face { background: #fff; border: 5px solid #ffca28; box-shadow: 0 3px 8px rgba(0,0,0,.25); }
  .spotGame .back { background: repeating-radial-gradient(circle, #ffca28 0 9%, #ffb300 9% 18%); border: 5px solid #fff; transform: rotateY(180deg); }
  .spotGame .disc.no .flip { animation: spNo .4s; }
  @keyframes spNo { 25% { transform: translateX(-9px); } 50% { transform: translateX(9px); } 75% { transform: translateX(-6px); } }
  .spotGame .bit { position: absolute; border-radius: 50%; cursor: pointer; }
  .spotGame .bit.picked { box-shadow: 0 0 0 7px #29b6f6; background: #e1f5fe; z-index: 2; }
  .spotGame .bit.yes { box-shadow: 0 0 0 8px #43a047; z-index: 3; }
  .spotGame .bit.yes .pic1 { animation: spYes .5s ease-in-out infinite; }
  @keyframes spYes { 50% { transform: scale(1.18); } }
  .spotGame .bit.bad { box-shadow: 0 0 0 7px #e53935; }
  .spotGame .pic1 { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; display: grid; place-items: center; pointer-events: none; }
  .spotGame .pic1 img { width: 100%; height: 100%; object-fit: cover; }
  .spotGame .pic1 img.pic { object-fit: contain; padding: 3%; box-sizing: border-box; }
  .spotGame .pic1 svg { width: 78%; height: 78%; }
  .spotGame .pic1 .emoji { line-height: 1; }
  .spotGame .sand { position: absolute; pointer-events: none; filter: drop-shadow(0 8px 10px rgba(0,0,0,.35)); }
  .spotGame .sand svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .spotGame .sand .grains { fill: #ffca28; transition: fill 1s; }
  .spotGame .sand .stream { stroke: #ffca28; stroke-width: 2.6; stroke-dasharray: 5 2; animation: spPour .25s linear infinite; transition: stroke 1s; }
  @keyframes spPour { to { stroke-dashoffset: -7; } }
  .spotGame .sand.still .stream { opacity: 0; }
  .spotGame .sand.hurry .grains { fill: #ff7043; } .spotGame .sand.hurry .stream { stroke: #ff7043; }
  .spotGame .sand.hurry:not(.still) svg { animation: spotSandShake .5s ease-in-out infinite; }
  @keyframes spotSandShake { 25% { transform: rotate(-3deg); } 75% { transform: rotate(3deg); } }
  .spotGame.over .disc, .spotGame.over .base { opacity: .25; }
  .spotGame .won.hop { animation: spotWonHop .6s calc(var(--i) * .12s) 3; }
  @keyframes spotWonHop { 50% { transform: translateY(16px) scale(1.15); } }
  `;
  // the sand timer: the glass is two bulbs meeting in the middle, from y 14 to 146, and the sand in each is cut off at a level
  const BULB = 'M22 14 H78 C78 50 54 62 53 80 H47 C46 62 22 50 22 14 Z';
  const SAND = `<svg viewBox="0 0 100 160"><defs><clipPath id="spTop"><path d="${BULB}"/></clipPath><clipPath id="spBottom"><path d="${BULB}" transform="rotate(180 50 80)"/></clipPath></defs>
    <g fill="rgba(225,240,255,.28)" stroke="rgba(255,255,255,.75)" stroke-width="3"><path d="${BULB}"/><path d="${BULB}" transform="rotate(180 50 80)"/></g>
    <g clip-path="url(#spTop)"><path class="grains high"/></g><line class="stream" x1="50" y1="76" x2="50" y2="144"/><g clip-path="url(#spBottom)"><path class="grains low"/></g>
    <path d="M30 20 C31 38 38 48 42 56" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="4" stroke-linecap="round"/>
    <g fill="#8d5a33" stroke="#5d3a1f" stroke-width="2"><rect x="12" y="4" width="76" height="11" rx="5"/><rect x="12" y="145" width="76" height="11" rx="5"/></g></svg>`;
  // f: how much of the time is left. The bulbs narrow towards the middle, so the level drops slowly at first and then faster
  function showSand(s) {
    const f = clamp(s.left / s.total, 0, 1), top = 80 - 58 * Math.sqrt(f), dip = 5 * Math.min(1, f * 6), low = 146 - 58 * (1 - Math.sqrt(f)), heap = Math.min(9, (1 - f) * 60);
    s.high.setAttribute('d', `M0 ${top} H32 Q50 ${top + dip * 2} 68 ${top} H100 V82 H0 Z`);
    s.low.setAttribute('d', `M0 148 V${low + heap} Q32 ${low + heap} 50 ${low} Q68 ${low + heap} 100 ${low + heap} V148 Z`);
    s.stream.setAttribute('y2', Math.max(84, low)); s.sand.classList.toggle('hurry', s.left < HURRY);
  }
  const need = () => PICTURES.n * 2 + 2;
  let st = null;

  async function start(o) {
    stop();
    if (!document.getElementById('spotCss')) { const c = document.createElement('style'); c.id = 'spotCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'spotGame'; o.root.appendChild(wrap);
    const wins = (LEVELS[o.level] || LEVELS[1]).goal, total = Math.max(0.05, +o.mins || 3) * 60000;
    wrap.innerHTML = Array.from({ length: wins }, (_, i) => `<div class="won" style="--i:${i}"></div>`).join('') + `<div class="base low"></div><div class="base"></div><div class="sand still">${SAND}</div>`;
    const s = st = { o, wrap, wins, total, left: total, score: 0, tries: 1, cards: [], pile: null, deck: null, z: 10, state: 'busy', last: Date.now(), now: Date.now(), lastItem: null,
      won: [...wrap.querySelectorAll('.won')], bases: [...wrap.querySelectorAll('.base')], sand: wrap.querySelector('.sand'), high: wrap.querySelector('.high'), low: wrap.querySelector('.low.grains'), stream: wrap.querySelector('.stream') };
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) layout(s); }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => tap(s, e));
    layout(s); showSand(s);
    s.tick = setInterval(() => tick(s), 50);
    await spoken(o.say(LINES.start), 900, 2000); if (st !== s) return;
    deal(s);
  }

  /* ---------- sizes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const wide = W >= H, row = Math.max(40, Math.min(84, H * 0.1, (W - 30) / s.wins - 10)), y0 = TOP + row + 14, h = H - y0 - 34;   // 34: the thickness of the deck, and a bit
    const btn = wide ? Math.min(170, W * 0.14) : Math.min(150, h * 0.14);   // the sand timer: how wide (side by side), or how tall (one above the other)
    const D = s.D = Math.floor(wide ? Math.min((W - btn - 56) / 2, h) : Math.min(W - 40, (h - btn - 60) / 2));
    if (wide) { const gap = (W - 2 * D - btn) / 4, y = y0 + (h - D) / 2; s.at = { pile: [gap, y], deck: [W - gap - D, y] }; }
    else s.at = { pile: [(W - D) / 2, y0], deck: [(W - D) / 2, H - 34 - D] };
    const by = wide ? s.at.pile[1] + D / 2 : (s.at.pile[1] + D + 20 + s.at.deck[1]) / 2;
    const sw = wide ? btn : btn / 1.6, sh = sw * 1.6;
    Object.assign(s.sand.style, { width: sw + 'px', height: sh + 'px', left: (W - sw) / 2 + 'px', top: by - sh / 2 + 'px' });
    s.won.forEach((e, i) => { e.x = (W - s.wins * (row + 10) + 10) / 2 + i * (row + 10); Object.assign(e.style, { left: e.x + 'px', top: TOP + 'px', width: row + 'px', height: row + 'px' }); }); s.row = row;
    [s.at.pile, s.at.deck].forEach(([x, y], i) => Object.assign(s.bases[i].style, { left: x + 'px', top: y + 'px', width: D + 'px', height: D + 'px' }));
    for (const c of s.cards) { c.el.style.width = c.el.style.height = D + 'px'; put(s, c); }
    s.wrap.querySelectorAll('img').forEach(i => i.complete && i.onload && i.onload());   // the app's framing goes by the size of the tile
  }
  function put(s, c) { if (c.gone) return; const [x, y] = s.at[c.where]; c.el.style.transform = `translate(${x}px, ${y}px)`; }

  /* ---------- fitting the pictures onto a card ---------- */
  // n circles, each a different size, biggest first, packed into a card: [{ x, y, k }] from the middle, k how wide, in
  // fractions of the card. They start scattered, the big ones nearest the middle, and push each other apart; the best
  // of a few goes (the one where they come out biggest) is used.
  function pack({ n, ratio }) {
    const R = 0.47, rel = Array.from({ length: n }, (_, i) => Math.pow(ratio, -i / (n - 1)) * (0.96 + Math.random() * 0.08)), sum = rel.reduce((a, r) => a + r * r, 0);
    let best = null;
    for (let go = 0; go < 8; go++) {
      const turn = Math.random() * 6.28, p = rel.map((r, i) => { const a = turn + i * 2.4 + Math.random() * 0.8, d = R * (i < 2 ? 0.35 : 0.72); return { x: d * Math.cos(a), y: d * Math.sin(a) }; });
      for (let fill = 0.8; fill > 0.4; fill -= 0.03) {
        const f = R * Math.sqrt(fill / sum); if (best && f <= best.f) break;
        let off = 1;
        for (let step = 0; step < 160 && off > 0.004; step++) {
          off = 0;
          for (let a = 0; a < n; a++) {
            for (let b = a + 1; b < n; b++) {
              const dx = p[b].x - p[a].x, dy = p[b].y - p[a].y, d = Math.hypot(dx, dy) || 1e-6, over = (rel[a] + rel[b]) * f - d;
              if (over > 0) { off = Math.max(off, over); const w = rel[b] / (rel[a] + rel[b]), ux = dx / d * over, uy = dy / d * over; p[a].x -= ux * w; p[a].y -= uy * w; p[b].x += ux * (1 - w); p[b].y += uy * (1 - w); }
            }
            const d = Math.hypot(p[a].x, p[a].y), out = d + rel[a] * f - R;
            if (out > 0) { off = Math.max(off, out); p[a].x *= (d - out) / d; p[a].y *= (d - out) / d; }
          }
        }
        if (off <= 0.004) { best = { f, at: p.map((q, i) => ({ x: q.x, y: q.y, k: 2 * rel[i] * f })) }; break; }
      }
    }
    return best.at;
  }

  /* ---------- the cards ---------- */
  // a card for next to the one on the pile: exactly one picture in common, as all the others are ones that card hasn't got
  function make(s, beside) {
    const n = PICTURES.n, on = beside ? beside.items : [], ok = on.filter(i => i !== s.lastItem), same = beside ? ok[Math.floor(Math.random() * ok.length)] : null;
    if (same) s.lastItem = same;
    const others = shuffle(s.o.items.filter(i => !on.includes(i))).slice(0, n - (same ? 1 : 0));
    // the shared picture goes in a spot of a clearly different size, and the whole card is turned so it isn't in the same place
    const spots = pack(PICTURES), twin = same && beside.tiles.find(t => t.it === same), items = shuffle(others); let turn = Math.random() * 6.28;
    if (twin) {
      const far = spots.map((p, i) => ({ i, by: Math.max(p.k / twin.k, twin.k / p.k) })), ok = far.filter(x => x.by >= DIFF), i = (ok.length ? ok[Math.floor(Math.random() * ok.length)] : far.sort((a, b) => b.by - a.by)[0]).i;
      items.splice(i, 0, same);
      const gap = a => Math.hypot(spots[i].x * Math.cos(a) - spots[i].y * Math.sin(a) - twin.x, spots[i].x * Math.sin(a) + spots[i].y * Math.cos(a) - twin.y);
      for (let g = 0; g < 12 && gap(turn) < 0.25; g++) { const a = Math.random() * 6.28; if (gap(a) > gap(turn)) turn = a; }
    }
    const el = document.createElement('div'); el.className = 'disc shut'; el.innerHTML = '<div class="flip"><div class="face"></div><div class="back"></div></div>';
    el.style.width = el.style.height = s.D + 'px'; el.style.zIndex = ++s.z;
    const c = { el, items, where: 'deck', same }, face = el.querySelector('.face');
    c.tiles = items.map((it, i) => {
      const p = spots[i], k = p.k, x = p.x * Math.cos(turn) - p.y * Math.sin(turn), y = p.x * Math.sin(turn) + p.y * Math.cos(turn);
      const rot = it === same && twin ? twin.rot + 50 + Math.random() * 260 : Math.random() * 360;   // any way up; the shared one never the same way as its twin
      const t = document.createElement('div'); t.className = 'bit';
      Object.assign(t.style, { left: (50 + (x - k / 2) * 100).toFixed(2) + '%', top: (50 + (y - k / 2) * 100).toFixed(2) + '%', width: (k * 100).toFixed(2) + '%', height: (k * 100).toFixed(2) + '%', transform: `rotate(${rot.toFixed(0)}deg)` });
      t.innerHTML = '<div class="pic1"></div>'; face.appendChild(t);
      return { el: t, it, card: c, x, y, k, rot };
    });
    put(s, c); s.cards.push(c); s.wrap.appendChild(el);
    c.tiles.forEach(t => t.it.mount(t.el.firstChild));
    return c;
  }
  function drop(s, c) { c.gone = true; s.cards = s.cards.filter(x => x !== c); c.el.remove(); }
  // two new cards: one goes onto the pile, and the next turns over beside it
  async function deal(s) {
    s.state = 'busy';
    const turnUp = async beside => { s.deck = make(s, beside); s.wrap.getBoundingClientRect(); s.deck.el.classList.remove('shut'); s.o.sfx('pop'); await sleep(430); return st === s; };
    if (!await turnUp(null)) return;
    const c = s.pile = s.deck; s.deck = null; c.where = 'pile'; c.el.style.zIndex = ++s.z; put(s, c); s.o.sfx('pop');
    await sleep(430); if (st !== s || !await turnUp(c)) return;
    Object.assign(s, { picks: [], wrong: 0, last: Date.now(), now: Date.now(), state: 'run' });
  }
  function tick(s) {
    if (st !== s) return;
    const t = Date.now(), gone = Math.min(250, t - s.now), running = s.state === 'run' && !!s.wrap.offsetParent && !document.hidden; s.now = t;   // a hidden or frozen page doesn't use up the time
    s.sand.classList.toggle('still', !running);
    if (!running) return;
    const before = Math.ceil(s.left / 1000); s.left -= gone; showSand(s);
    if (s.left <= 0) { finish(s, true); return; }
    if (s.left < 5000 && Math.ceil(s.left / 1000) < before) s.o.sfx('pop');
    if (s.o.hint !== false && (t - s.last > IDLE || s.wrong >= 3)) {
      s.last = t; s.wrong = 0;
      both(s).forEach(x => { x.el.classList.add('yes'); setTimeout(() => s.state === 'run' && x.el.classList.remove('yes'), 1500); });
    }
  }
  const both = s => [s.pile, s.deck].map(c => c.tiles.find(t => t.it === s.deck.same));

  /* ---------- touching ---------- */
  function tap(s, e) {
    if (st !== s || s.state !== 'run') return;
    e.preventDefault(); s.last = Date.now();
    // the picture under the finger, or the nearest one if it only just missed
    let t = null, near = 0.8;
    for (const x of [...s.pile.tiles, ...s.deck.tiles]) { const r = x.el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (x.k * s.D); if (d < near) { near = d; t = x; } }
    if (t) choose(s, t);
  }
  async function choose(s, t) {
    // one from each card: another on the same card changes the choice
    const old = s.picks.find(p => p.card === t.card);
    if (old === t) return;
    if (old) { old.el.classList.remove('picked'); s.picks = s.picks.filter(p => p !== old); }
    s.picks.push(t); t.el.classList.remove('yes'); t.el.classList.add('picked'); s.o.sfx('pop');
    const said = t.it.say();
    if (s.picks.length < 2) return;
    const [a, b] = s.picks;
    s.state = 'busy';
    if (a.it === b.it) return win(s, a, b, said);
    s.tries++; s.wrong++;
    await spoken(said, 300, 900); if (st !== s) return;
    [a, b].forEach(x => { x.el.classList.remove('picked'); x.el.classList.add('bad'); }); s.o.sfx('nope');
    await spoken(s.o.say(LINES.nope), 700, 1300); if (st !== s) return;
    [a, b].forEach(x => x.el.classList.remove('bad')); s.picks = []; s.last = Date.now(); s.state = 'run';
  }
  async function win(s, a, b, said) {
    [a, b].forEach(x => { x.el.classList.remove('picked'); x.el.classList.add('yes'); s.o.burst(x.el); });
    s.o.sfx('home');
    await spoken(said, 600, 1300); if (st !== s) return;
    await spoken(s.o.say(LINES.match), 800, 1500); if (st !== s) return;
    // the two cards shrink into the row at the top
    const slot = s.won[s.score++], k = s.row / s.D;
    for (const c of [s.pile, s.deck]) { c.gone = true; c.el.classList.add('fly'); c.el.style.transformOrigin = '0 0'; c.el.style.zIndex = 6000; c.el.style.transform = `translate(${slot.x}px, ${TOP}px) scale(${k})`; c.el.style.opacity = 0; }
    await sleep(430); if (st !== s) return;
    slot.style.background = '#fff'; slot.style.border = '4px solid #ffca28'; slot.innerHTML = '<div class="pic1"></div>'; a.it.mount(slot.firstChild); s.o.sfx('squeak');
    await sleep(250); if (st !== s) return;
    drop(s, s.pile); drop(s, s.deck); s.pile = s.deck = null;
    if (s.score === s.wins) return finish(s);
    deal(s);
  }
  // all found, or the sand has run out
  async function finish(s, timeUp = false) {
    s.state = 'busy'; s.sand.classList.add('still');
    const found = s.won.slice(0, s.score);
    if (timeUp) s.wrap.classList.add('over');
    found.forEach((e, i) => { e.classList.add('hop'); setTimeout(() => st === s && s.o.burst(e), i * 130); });
    if (!timeUp || s.score) s.o.sfx('home');
    await spoken(s.o.say(timeUp ? LINES.up : LINES.done), timeUp ? 1200 : 2200, 3200); if (st !== s) return;
    if (timeUp) { await spoken(s.o.say(s.score ? `You found ${s.score}!` : 'Good try!'), 1800, 2600); if (st !== s) return; }
    const o = s.o, r = { tries: s.tries, found: s.score, goal: s.wins, timeUp }; stop(); o.onDone(r);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.tick); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.SpotMatch = { start, stop, need, LINES, LEVELS, _st: () => st };
})();
