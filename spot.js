/* Spot the match. Round cards full of little pictures: one on top of the deck, one on top of the pile. Sometimes the
   two have a picture in common, sometimes not. A timer runs down round the STOP button; at the end the deck's card
   goes onto the pile and a new one turns over. If they see a match they press STOP, which holds everything still,
   then tap the picture on both cards. Right: "Match!" and it goes in the row at the top. When the row is full, done.
   STOP with no match: "No match!" and on it goes. The wrong two pictures: "Not a match."; after two of those the
   match shows itself and isn't scored. Tapping a matching picture while the timer runs stops it too.
   Three levels (LEVELS): 5, 8 or 11 pictures on a card. Every picture on a card is a different size, a couple of big
   ones near the middle and smaller ones fitted in round them, all turned any way up. The shared picture is always a
   clearly different size, turned differently and in a different spot on the two cards.
   ease: after 3 missed matches in a row the timer gets a second longer each time (5 at most); each win takes one off.
   If nobody touches it for a while it stops and waits, with a play button.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   SpotMatch.start({ root, items, level, secs, wins, ease, hint, say(text), sfx(kind), burst(el), onDone({ tries }) })
     items: [{ name, mount(el), say() }], at least SpotMatch.need(level) of them       SpotMatch.stop() */
(() => {
  const LINES = { start: 'Spot the match!', find: 'Find the match!', match: 'Match!', none: 'No match!', nope: 'Not a match.', done: 'You did it!' };
  const LEVELS = { 1: { n: 5, ratio: 2.3 }, 2: { n: 8, ratio: 2.6 }, 3: { n: 11, ratio: 2.7 } };   // ratio: the biggest picture to the smallest
  const DIFF = 1.45;       // the shared picture is at least this much bigger on one card than on the other
  const TOP = 44, IDLE = 9000, ASLEEP = 8;   // ASLEEP: cards going by untouched before it waits
  const CSS = `
  .sp { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 100% at 50% 0%, #5b4aa8, #2a2160); touch-action: none; user-select: none; -webkit-user-select: none; font-family: system-ui, sans-serif; }
  .sp .won { position: absolute; border-radius: 50%; background: rgba(0,0,0,.2); border: 3px dashed rgba(255,255,255,.35); box-sizing: border-box; }
  .sp .won .pic1 { animation: spPop .5s cubic-bezier(.3,1.6,.5,1); }
  @keyframes spPop { from { transform: scale(0); } }
  .sp .base { position: absolute; border-radius: 50%; background: #cfcbe6; box-shadow: 0 5px 0 #aaa4cd, 0 10px 0 #cfcbe6, 0 15px 0 #aaa4cd, 0 24px 22px rgba(0,0,0,.4); }
  .sp .base.low { opacity: .25; }
  .sp .disc { position: absolute; left: 0; top: 0; transition: transform .42s cubic-bezier(.4,0,.3,1), opacity .42s; perspective: 1600px; }
  .sp .disc.fly { transition: transform .6s cubic-bezier(.5,-.1,.6,1), opacity .6s; }
  .sp .disc .flip { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .4s; }
  .sp .disc.shut .flip { transform: rotateY(180deg); }
  .sp .face, .sp .back { position: absolute; inset: 0; border-radius: 50%; box-sizing: border-box; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
  .sp .face { background: #fff; border: 5px solid #ffca28; box-shadow: 0 3px 8px rgba(0,0,0,.25); }
  .sp .back { background: repeating-radial-gradient(circle, #ffca28 0 9%, #ffb300 9% 18%); border: 5px solid #fff; transform: rotateY(180deg); }
  .sp .disc.no .flip { animation: spNo .4s; }
  @keyframes spNo { 25% { transform: translateX(-9px); } 50% { transform: translateX(9px); } 75% { transform: translateX(-6px); } }
  .sp .bit { position: absolute; border-radius: 50%; cursor: pointer; }
  .sp .bit.picked { box-shadow: 0 0 0 7px #29b6f6; background: #e1f5fe; z-index: 2; }
  .sp .bit.yes { box-shadow: 0 0 0 8px #43a047; z-index: 3; }
  .sp .bit.yes .pic1 { animation: spYes .5s ease-in-out infinite; }
  @keyframes spYes { 50% { transform: scale(1.18); } }
  .sp .bit.bad { box-shadow: 0 0 0 7px #e53935; }
  .sp .pic1 { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; display: grid; place-items: center; pointer-events: none; }
  .sp .pic1 img { width: 100%; height: 100%; object-fit: cover; }
  .sp .pic1 img.pic { object-fit: contain; padding: 3%; box-sizing: border-box; }
  .sp .pic1 svg { width: 78%; height: 78%; }
  .sp .pic1 .emoji { line-height: 1; }
  .sp .stop { position: absolute; border: 0; padding: 0; background: none; cursor: pointer; z-index: 5000; transition: transform .12s, opacity .25s; }
  .sp .stop:active { transform: scale(.92); }
  .sp .stop svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .sp .stop .left { transition: none; }
  .sp .stop.off { opacity: .3; pointer-events: none; }
  .sp .stop .go { display: none; }
  .sp .stop.wait .go { display: block; } .sp .stop.wait .sign { display: none; }
  .sp .stop.wait { animation: spYes 1s ease-in-out infinite; }
  `;
  const oct = r => Array.from({ length: 8 }, (_, i) => { const a = (22.5 + i * 45) * Math.PI / 180; return `${(60 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const LONG = 2 * Math.PI * 56;
  const STOP = `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#1c1645" stroke="rgba(255,255,255,.2)" stroke-width="8"/><circle class="left" cx="60" cy="60" r="56" fill="none" stroke="#ffeb3b" stroke-width="8" stroke-linecap="round" stroke-dasharray="${LONG}" transform="rotate(-90 60 60)"/>
    <g class="sign"><polygon points="${oct(47)}" fill="#fff"/><polygon points="${oct(43)}" fill="#e0262d"/><text x="60" y="61" text-anchor="middle" font-size="27" font-weight="800" fill="#fff" font-family="system-ui, sans-serif">STOP</text><text class="num" x="60" y="87" text-anchor="middle" font-size="24" font-weight="800" fill="#fff" font-family="system-ui, sans-serif"></text></g>
    <g class="go"><circle cx="60" cy="60" r="46" fill="#43a047"/><path d="M47 36 L86 60 L47 84 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></g></svg>`;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
  const need = level => (LEVELS[level] || LEVELS[1]).n * 2 + 2;
  let st = null;

  async function start(o) {
    stop();
    if (!document.getElementById('spCss')) { const c = document.createElement('style'); c.id = 'spCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'sp'; o.root.appendChild(wrap);
    const wins = Math.max(1, +o.wins || 5);
    wrap.innerHTML = Array.from({ length: wins }, () => '<div class="won"></div>').join('') + `<div class="base low"></div><div class="base"></div><button class="stop off" aria-label="Stop">${STOP}</button>`;
    const s = st = { o, wrap, lv: LEVELS[o.level] || LEVELS[1], wins, score: 0, tries: 1, cards: [], pile: null, deck: null, z: 10, none: 0, missed: 0, extra: 0, quiet: 0, state: 'busy', last: Date.now(), lastItem: null,
      won: [...wrap.querySelectorAll('.won')], bases: [...wrap.querySelectorAll('.base')], btn: wrap.querySelector('.stop'), ring: wrap.querySelector('.left'), num: wrap.querySelector('.num') };
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) layout(s); }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => tap(s, e));
    layout(s);
    s.tick = setInterval(() => tick(s), 50);
    await spoken(o.say(LINES.start), 900, 2000); if (st !== s) return;
    deal(s);
  }

  /* ---------- sizes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const wide = W >= H, row = Math.max(44, Math.min(84, H * 0.1, (W - 30) / s.wins - 10)), y0 = TOP + row + 14, h = H - y0 - 34;   // 34: the thickness of the deck, and a bit
    const btn = wide ? Math.min(180, W * 0.14) : Math.min(160, h * 0.15);
    const D = s.D = Math.floor(wide ? Math.min((W - btn - 56) / 2, h) : Math.min(W - 40, (h - btn - 60) / 2));
    if (wide) { const gap = (W - 2 * D - btn) / 4, y = y0 + (h - D) / 2; s.at = { pile: [gap, y], deck: [W - gap - D, y] }; }
    else s.at = { pile: [(W - D) / 2, y0], deck: [(W - D) / 2, H - 34 - D] };
    const by = wide ? s.at.pile[1] + D / 2 : (s.at.pile[1] + D + 20 + s.at.deck[1]) / 2;
    Object.assign(s.btn.style, { width: btn + 'px', height: btn + 'px', left: (W - btn) / 2 + 'px', top: by - btn / 2 + 'px' });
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
  // a card for next to the one on the pile: with one picture in common, or none
  function make(s, beside) {
    const n = s.lv.n, on = beside ? beside.items : []; let same = null;
    if (beside) {
      const match = s.none >= 2 || (s.none >= 0 && Math.random() < 0.5);   // never more than two in a row without one
      if (match) { const ok = on.filter(i => i !== s.lastItem); same = ok[Math.floor(Math.random() * ok.length)]; s.lastItem = same; s.none = 0; } else s.none++;
    }
    const others = shuffle(s.o.items.filter(i => !on.includes(i))).slice(0, n - (same ? 1 : 0));
    // the shared picture goes in a spot of a clearly different size, and the whole card is turned so it isn't in the same place
    const spots = pack(s.lv), twin = same && beside.tiles.find(t => t.it === same), items = shuffle(others); let turn = Math.random() * 6.28;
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
  // the deck's card goes onto the pile and the next one turns over
  async function deal(s) {
    s.state = 'busy'; s.btn.classList.add('off'); setRing(s, 1); s.num.textContent = '';
    const toPile = async () => {
      const c = s.deck, old = s.pile; if (!c) return;
      c.where = 'pile'; c.el.style.zIndex = ++s.z; put(s, c); s.pile = c; s.deck = null; s.o.sfx('pop');
      await sleep(430); if (st === s && old) drop(s, old);
    };
    if (!s.deck && !s.pile) { s.deck = make(s, null); s.wrap.getBoundingClientRect(); s.deck.el.classList.remove('shut'); await sleep(420); if (st !== s) return; }
    await toPile(); if (st !== s) return;
    s.deck = make(s, s.pile); s.wrap.getBoundingClientRect(); s.deck.el.classList.remove('shut'); s.o.sfx('pop');
    await sleep(440); if (st !== s) return;
    s.picks = []; s.wrong = 0; s.total = ((+s.o.secs || 3) + s.extra) * 1000; s.left = s.total; s.now = Date.now();
    s.state = 'run'; s.btn.classList.remove('off');
  }
  function setRing(s, f) { s.ring.setAttribute('stroke-dashoffset', (LONG * (1 - f)).toFixed(1)); s.ring.setAttribute('stroke', f > 0.4 ? '#ffeb3b' : '#ff7043'); }

  function tick(s) {
    if (st !== s) return;
    const t = Date.now(), gone = Math.min(250, t - s.now); s.now = t;   // a hidden or frozen page doesn't use up the time
    if (s.state === 'run' && s.wrap.offsetParent && !document.hidden) {
      s.left -= gone; setRing(s, Math.max(0, s.left / s.total)); s.num.textContent = Math.max(1, Math.ceil(s.left / 1000));
      if (s.left > 0) return;
      if (s.deck.same) { s.missed++; if (s.o.ease !== false && s.missed >= 3) s.extra = Math.min(5, s.extra + 1); }
      if (++s.quiet >= ASLEEP) { s.state = 'wait'; s.num.textContent = ''; s.btn.classList.add('wait'); return; }
      deal(s);
    } else if (s.state === 'pick' && s.o.hint !== false && t - s.last > IDLE) {
      s.last = t; both(s).forEach(x => { x.el.classList.add('yes'); setTimeout(() => s.state === 'pick' && x.el.classList.remove('yes'), 1500); });
      s.o.say(LINES.find);
    }
  }
  const both = s => [s.pile, s.deck].map(c => c.tiles.find(t => t.it === s.deck.same));

  /* ---------- touching ---------- */
  function tap(s, e) {
    if (st !== s) return;
    e.preventDefault(); s.quiet = 0; s.last = Date.now();
    if (e.target.closest('.stop')) {
      if (s.state === 'wait') { s.btn.classList.remove('wait'); s.o.say(LINES.start); deal(s); } else if (s.state === 'run') halt(s);
      return;
    }
    // the picture under the finger, or the nearest one if it only just missed
    let t = null, near = 0.8;
    for (const x of [s.pile, s.deck].flatMap(c => c ? c.tiles : [])) { const r = x.el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (x.k * s.D); if (d < near) { near = d; t = x; } }
    if (!t) return;
    if (s.state === 'run') { if (t.it !== s.deck.same) return; halt(s, true); }
    if (s.state === 'pick') choose(s, t);
  }
  async function halt(s, tapped) {
    s.btn.classList.add('off'); s.o.sfx('squeak');
    if (s.deck.same) { s.state = 'pick'; if (!tapped) s.o.say(LINES.find); return; }
    s.state = 'busy'; s.tries++; s.o.sfx('nope');
    [s.pile, s.deck].forEach(c => c.el.classList.add('no'));
    await spoken(s.o.say(LINES.none), 1100, 2000); if (st !== s) return;
    [s.pile, s.deck].forEach(c => c.el.classList.remove('no'));
    deal(s);
  }
  async function choose(s, t) {
    // one from each card: another on the same card changes the choice
    const old = s.picks.find(p => p.card === t.card);
    if (old === t) return;
    if (old) { old.el.classList.remove('picked'); s.picks = s.picks.filter(p => p !== old); }
    s.picks.push(t); t.el.classList.remove('yes'); t.el.classList.add('picked'); s.o.sfx('pop');
    const said = t.it.say();
    if (s.picks.length < 2) return;
    s.state = 'busy';
    const [a, b] = s.picks;
    if (a.it === b.it) return win(s, a, b, said);
    s.tries++; s.wrong++;
    await spoken(said, 350, 1100); if (st !== s) return;
    [a, b].forEach(x => { x.el.classList.remove('picked'); x.el.classList.add('bad'); }); s.o.sfx('nope');
    await spoken(s.o.say(LINES.nope), 900, 1800); if (st !== s) return;
    [a, b].forEach(x => x.el.classList.remove('bad')); s.picks = [];
    if (s.wrong < 2) { s.state = 'pick'; s.last = Date.now(); return; }
    // twice wrong: here it is, and on to the next
    both(s).forEach(x => x.el.classList.add('yes'));
    await spoken(s.deck.same.say(), 1900, 2600); if (st !== s) return;
    both(s).forEach(x => x.el.classList.remove('yes'));
    deal(s);
  }
  async function win(s, a, b, said) {
    [a, b].forEach(x => { x.el.classList.remove('picked'); x.el.classList.add('yes'); s.o.burst(x.el); });
    s.o.sfx('home'); s.missed = 0; s.extra = Math.max(0, s.extra - 1);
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
  async function finish(s) {
    s.state = 'busy'; s.o.sfx('home'); s.won.forEach((e, i) => setTimeout(() => st === s && s.o.burst(e), i * 130));
    await spoken(s.o.say(LINES.done), 2200, 3200); if (st !== s) return;
    const o = s.o, r = { tries: s.tries }; stop(); o.onDone(r);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.tick); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.SpotMatch = { start, stop, need, LINES, LEVELS, _st: () => st };
})();
