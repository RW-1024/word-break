/* Memory game (matching pairs). They pick a deck first (animals, vehicles ...), then the cards are dealt face down,
   two of each. Tap one and it turns over and says its name; tap another. The same: "Match!", and the two fly up to
   the row at the top, side by side, where the pairs line up. Different: "Not a match." and both turn back over.
   While two are face up the other cards don't react, so quick tapping doesn't get anywhere. The row at the top
   has an empty space for every pair, so they can see how many are left.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   MemoryGame.start({ root, pairs, decks, say(text), sfx(kind), burst(el), onDone({ tries, deck }) })
     decks: [{ id, name, cards: [{ name, mount(el), say() }] }]   mount puts the picture in el; say says the name
   MemoryGame.stop() */
(() => {
  const LINES = { pick: 'Pick a deck!', match: 'Match!', nope: 'Not a match.', done: 'You found them all!',
    animals: 'Animals!', vehicles: 'Vehicles!', foods: 'Food!', dinosaurs: 'Dinosaurs!', shapes: 'Shapes!' };
  const TOP = 44;          // room at the top for the dots that show games left
  const GAP = 12;
  const CSS = `
  .mm { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 100% at 50% 0%, #2b6f6a, #17403f); touch-action: none; user-select: none; -webkit-user-select: none; font-family: system-ui, sans-serif; }
  .mm .decks { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2.4vw; align-content: center; padding: 60px 4vw 40px; }
  .mm .decks.two { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 80vh; margin: auto; }
  .mm .deck { border: 0; background: none; padding: 0; font: inherit; color: #fff; cursor: pointer; display: grid; gap: 1.5vh; justify-items: center; animation: mmIn .45s backwards cubic-bezier(.3,1.5,.5,1); }
  .mm .deck .stack { position: relative; width: 100%; aspect-ratio: 1; }
  .mm .deck .mini { position: absolute; left: 17%; top: 17%; width: 66%; height: 66%; border-radius: 12%; }
  .mm .deck .mini:nth-child(1) { transform: translate(-15%, 3%) rotate(-13deg); }
  .mm .deck .mini:nth-child(2) { transform: translate(15%, 3%) rotate(13deg); }
  .mm .deck:active .stack { transform: scale(.94); }
  .mm .deck b { font-size: clamp(20px, 3vw, 40px); }
  .mm .decks.gone { opacity: 0; transition: opacity .3s; pointer-events: none; }
  .mm .deck.chosen .stack { transform: scale(1.12); transition: transform .3s; }
  @keyframes mmIn { from { opacity: 0; transform: scale(.7); } }
  .mm .slot { position: absolute; border-radius: 10px; background: rgba(0,0,0,.18); border: 2px dashed rgba(255,255,255,.28); }
  .mm .mcard { position: absolute; left: 0; top: 0; perspective: 900px; cursor: pointer; transform-origin: 0 0; transition: transform .5s cubic-bezier(.3,.9,.4,1); }
  .mm .mcard.home { cursor: default; transition: transform .8s cubic-bezier(.4,-.15,.3,1); }
  .mm .mcard .flip { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .38s; }
  .mm .mcard.up .flip { transform: rotateY(180deg); }
  .mm .mcard.yes .flip { animation: mmYes .6s; }
  .mm .mcard.no { animation: mmNo .4s; }
  @keyframes mmYes { 0%, 100% { transform: rotateY(180deg) scale(1); } 45% { transform: rotateY(180deg) scale(1.14); } }
  @keyframes mmNo { 25% { margin-left: -7px; } 50% { margin-left: 7px; } 75% { margin-left: -5px; } }
  .mm .mcard.party .flip { animation: mmParty .55s ease-in-out 3; animation-delay: calc(var(--i) * 70ms); }
  @keyframes mmParty { 0%, 100% { transform: rotateY(180deg) translateY(0); } 40% { transform: rotateY(180deg) translateY(-22%); } }
  .mm .back, .mm .face { position: absolute; inset: 0; border-radius: 12%; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 4px 10px rgba(0,0,0,.35); }
  .mm .back { background: #ffb300; border: 5px solid #fff; display: grid; place-items: center; }
  .mm .back svg { width: 100%; height: 100%; }
  .mm .face { transform: rotateY(180deg); }
  .mm .pic0 { background: #fff; display: grid; place-items: center; overflow: hidden; }
  .mm .pic0 img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
  .mm .pic0 img.pic { object-fit: contain; padding: 9%; }
  .mm .pic0 img.pic.drawn { padding: 4%; }
  .mm .pic0 svg { width: 80%; height: 80%; }
  .mm .pic0 .emoji { line-height: 1; }
  .mm .mini { box-shadow: 0 4px 12px rgba(0,0,0,.35); }
  `;
  const BACK = `<svg viewBox="0 0 100 100"><g fill="#ffca28">${[[18, 18], [82, 18], [18, 82], [82, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</g><path d="M50 20 L58.5 40 L80 41.5 L63.5 55.5 L69 77 L50 65 L31 77 L36.5 55.5 L20 41.5 L41.5 40 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>`;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // say something, waiting for it to finish, but between lo and hi ms whatever the voice does
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);

  function start(o) {
    stop();
    if (!document.getElementById('mmCss')) { const c = document.createElement('style'); c.id = 'mmCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'mm'; o.root.appendChild(wrap);
    const s = st = { o, wrap, cards: [], open: [], found: 0, tries: 0, busy: true };
    s.onSize = () => layout(s); addEventListener('resize', s.onSize);
    s.onTap = e => { const c = e.target.closest('.mcard'); if (c) { e.preventDefault(); tap(s, s.cards.find(x => x.el === c)); } };
    wrap.addEventListener('pointerdown', s.onTap);
    if (o.decks.length === 1) deal(s, o.decks[0]); else pickDeck(s);
  }
  function pickDeck(s) {
    const box = document.createElement('div'); box.className = 'decks' + (innerHeight > innerWidth ? ' two' : ''); s.wrap.appendChild(box);
    s.o.decks.forEach((d, i) => {
      const b = document.createElement('button'); b.className = 'deck'; b.dataset.deck = d.id; b.style.animationDelay = i * 90 + 'ms';
      b.innerHTML = '<div class="stack"><div class="mini pic0"></div><div class="mini pic0"></div><div class="mini pic0"></div></div><b></b>';
      b.querySelector('b').textContent = d.name; box.appendChild(b);
      const minis = b.querySelectorAll('.mini'), three = [d.cards[1], d.cards[2], d.cards[0]];
      minis.forEach((m, k) => three[k] && three[k].mount(m));
      b.addEventListener('click', async () => {
        if (st !== s || s.deck) return;
        s.deck = d; clearInterval(s.ask); b.classList.add('chosen'); s.o.sfx('pop');
        await spoken(s.o.say(LINES[d.id] || d.name + '!'), 500, 1500); if (st !== s) return;
        box.classList.add('gone'); await sleep(300); if (st !== s) return;
        box.remove(); deal(s, d);
      });
    });
    s.o.say(LINES.pick);
    s.ask = setInterval(() => { if (st === s && !s.deck && s.wrap.offsetParent) s.o.say(LINES.pick); }, 12000);
  }
  async function deal(s, d) {
    s.deck = d;
    const picks = shuffle(d.cards).slice(0, s.o.pairs);
    s.n = picks.length;
    s.slots = picks.map(() => { const e = document.createElement('div'); e.className = 'slot'; s.wrap.appendChild(e); return e; });
    s.cards = shuffle(picks.flatMap(p => [p, p])).map((p, i) => {
      const el = document.createElement('div'); el.className = 'mcard';
      el.innerHTML = `<div class="flip"><div class="back">${BACK}</div><div class="face pic0"></div></div>`;
      s.wrap.appendChild(el); return { p, el, spot: i, slot: -1 };
    });
    const { w, h } = size(s);
    layout(s, true);
    for (const c of s.cards) { c.p.mount(c.el.querySelector('.face')); c.el.style.transition = 'none'; c.el.style.transform = `translate(${w / 2 - 50}px, ${h + 60}px)`; }
    s.wrap.getBoundingClientRect();
    for (const c of s.cards) { c.el.style.transition = ''; place(c); s.o.sfx('pop'); await sleep(70); if (st !== s) return; }
    await sleep(350); if (st !== s) return;
    s.busy = false;
  }
  const size = s => ({ w: s.wrap.clientWidth, h: s.wrap.clientHeight });
  // the row of pairs along the top, and the cards as big as they can be in what's left
  function layout(s) {
    if (st !== s || !s.n) return;
    const { w, h } = size(s); if (!w || !h) return;
    const small = Math.min(h * 0.15, (w - 40 - (s.n - 1) * GAP) / s.n / 1.75), pw = small * 1.62;
    const x0 = (w - s.n * pw - (s.n - 1) * GAP) / 2, y1 = TOP + small + 20, aw = w - 32, ah = h - y1 - 16;
    s.slotAt = Array.from({ length: s.n }, (_, i) => ({ x: x0 + i * (pw + GAP), y: TOP }));
    s.slots.forEach((e, i) => Object.assign(e.style, { left: s.slotAt[i].x - 3 + 'px', top: TOP - 3 + 'px', width: pw + 6 + 'px', height: small + 6 + 'px' }));
    const N = s.cards.length; let best = null;
    for (let cols = 1; cols <= N; cols++) {
      const rows = Math.ceil(N / cols), c = Math.min((aw - (cols - 1) * GAP) / cols, (ah - (rows - 1) * GAP) / rows), empty = cols * rows - N;
      if (!best || c - empty * 4 > best.score) best = { cols, rows, c, score: c - empty * 4 };
    }
    const { cols, rows, c } = best, top = y1 + (ah - rows * c - (rows - 1) * GAP) / 2;
    for (const k of s.cards) {
      const row = Math.floor(k.spot / cols), inRow = row === rows - 1 ? N - cols * (rows - 1) : cols;
      const left = (w - inRow * c - (inRow - 1) * GAP) / 2;
      k.at = { x: left + (k.spot % cols) * (c + GAP), y: top + row * (c + GAP) };
      k.small = small / c; k.sw = small;
      if (k.el.offsetWidth !== Math.round(c)) { k.el.style.width = k.el.style.height = Math.round(c) + 'px'; k.el.querySelectorAll('.face img').forEach(i => i.complete && i.onload && i.onload()); }
      place(k);
    }
  }
  function place(k) {
    if (k.slot < 0) { k.el.style.transform = `translate(${k.at.x}px, ${k.at.y}px)`; return; }
    const p = st.slotAt[k.slot];
    k.el.style.transform = `translate(${p.x + k.side * k.sw * 0.62}px, ${p.y}px) scale(${k.small})`;
  }
  async function tap(s, k) {
    if (st !== s || s.busy || !k || k.slot >= 0 || s.open.includes(k)) return;
    s.open.push(k); k.el.classList.add('up'); s.o.sfx('pop');
    const said = k.p.say();
    if (s.open.length < 2) return;
    s.busy = true; s.tries++;
    const [a, b] = s.open;
    await spoken(said, 850, 1900); if (st !== s) return;
    if (a.p === b.p) {
      a.el.classList.add('yes'); b.el.classList.add('yes');
      s.o.sfx('home'); s.o.burst(a.el); s.o.burst(b.el);
      await spoken(s.o.say(LINES.match), 750, 1500); if (st !== s) return;
      const n = s.found++;
      [a, b].forEach((c, i) => { c.el.classList.remove('yes'); c.el.classList.add('home'); c.slot = n; c.side = i; c.el.style.zIndex = 20 + i; place(c); });
      s.open = [];
      if (s.found === s.n) { await sleep(900); if (st === s) finish(s); return; }
      await sleep(350); if (st !== s) return;
    } else {
      a.el.classList.add('no'); b.el.classList.add('no');
      await spoken(s.o.say(LINES.nope), 1000, 2000); if (st !== s) return;
      [a, b].forEach(c => c.el.classList.remove('up', 'no'));
      s.open = [];
      await sleep(300); if (st !== s) return;
    }
    s.busy = false;
  }
  async function finish(s) {
    s.cards.forEach(c => { c.el.style.setProperty('--i', c.slot); c.el.classList.add('party'); });
    s.o.sfx('home'); s.slots.forEach((e, i) => setTimeout(() => st === s && s.o.burst(e), i * 120));
    await spoken(s.o.say(LINES.done), 2600, 3500); if (st !== s) return;
    const o = s.o, r = { tries: 1 + s.tries - s.n, deck: s.deck.name }; stop(); o.onDone(r);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.ask); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.MemoryGame = { start, stop, LINES, _st: () => st };
})();
