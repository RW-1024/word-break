/* Match the first letter: three animals, each a photo and its name with the first letter missing ("_at").
   The letter animals bounce about underneath: the three that fit, and some that don't. They drag one to a name;
   the right one goes in ("C is for cat!") and the photo does a little move. When all three are in, the others run
   away and the photos all move.
   FirstIt.start({ root, picks: [{ word, letter, photo, emoji }], extras: [letters], lower, outline (show the letter faintly in
     each space), creature(letter) -> svg,
     say(text) -> Promise, sfx(kind), onDone({ wrong, ms }) })  FirstIt.stop()
   ANIMALS: for each letter, the word, a photo (Wikimedia Commons, freely licensed; credits in CREDITS) and an
   emoji to show if the photo can't load. */
(() => {
  const FP = f => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f) + '?width=500';
  const ANIMALS = {
    A: ['alligator', 'American_Alligator.jpg', '🐊', 'Postdlf, CC BY-SA 3.0'],
    B: ['bear', '2010-kodiak-bear-1.jpg', '🐻', 'Yathin S Krishnappa, CC BY-SA 3.0'],
    C: ['cat', 'Cat_November_2010-1a.jpg', '🐱', 'Alvesgaspar, CC BY-SA 3.0'],
    D: ['dog', 'Golden_Retriever_Dukedestiny01_drvd.jpg', '🐶', 'Janneke Vreugdenhil, public domain'],
    E: ['elephant', '178_Male_African_bush_elephant_in_Etosha_National_Park_Photo_by_Giles_Laurent.jpg', '🐘', 'Giles Laurent, CC BY-SA 4.0'],
    F: ['flamingo', 'American_Flamingo_JG.jpg', '🦩', 'JeffreyGammon, CC BY 4.0'],
    G: ['giraffe', 'Giraffe_Mikumi_National_Park.jpg', '🦒', 'Muhammad Mahdi Karim, GFDL 1.2'],
    H: ['hippo', 'Portrait_Hippopotamus_in_the_water.jpg', '🦛', 'Muhammad Mahdi Karim, CC BY-SA 4.0'],
    I: ['iguana', 'Iguana_iguana_(male_resting).jpg', '🦎', 'Hans Hillewaert, CC BY-SA 4.0'],
    J: ['jellyfish', 'Jelly_cc11.jpg', '🪼', 'Dan90266, CC BY-SA 2.0'],
    K: ['kangaroo', 'Red_kangaroo_-_melbourne_zoo.jpg', '🦘', 'fir0002 (flagstaffotos), GFDL 1.2'],
    L: ['lion', '020_The_lion_king_Snyggve_in_the_Serengeti_National_Park_Photo_by_Giles_Laurent.jpg', '🦁', 'Giles Laurent, CC BY-SA 4.0'],
    M: ['mouse', 'Mouse_white_background.jpg', '🐭', 'public domain'],
    N: ['narwhal', 'Нарвал_в_российской_Арктике.jpg', '🐋', 'Gazprom Neft press service, CC BY-SA 4.0'],
    O: ['owl', 'American_Barn_Owl_(Tyto_furcata_guatemalae),_Orange_Walk.jpg', '🦉', 'Charles J. Sharp, CC BY-SA 4.0'],
    P: ['penguin', 'SGI-2016-South_Georgia_(Fortuna_Bay)–King_penguin_(Aptenodytes_patagonicus)_04.jpg', '🐧', 'Godot13, CC BY-SA 4.0'],
    Q: ['quail', 'California_quail_(Callipepla_californica)_male_Tricao.jpg', '🐦', 'Charles J. Sharp, CC BY-SA 4.0'],
    R: ['rabbit', 'Oryctolagus_cuniculus_-_euqirneto_-_419737670_(cropped).jpeg', '🐰', 'euqirneto, CC BY 4.0'],
    S: ['snake', 'Grass_snake_(Natrix_natrix)_Pieniny.jpg', '🐍', 'Charles J. Sharp, CC BY-SA 4.0'],
    T: ['tiger', 'Bengal_tiger_(Panthera_tigris_tigris)_female_3_crop.jpg', '🐯', 'Charles J. Sharp, CC BY-SA 4.0'],
    U: ['unicorn', null, '🦄', ''],
    V: ['vulture', 'Gyps_fulvus_in_flight_-_Spain.jpg', '🦅', 'Pierre Dalous, CC BY-SA 3.0'],
    W: ['whale', 'Humpback_whale_breaching_off_Cabo_San_Lucas.jpg', '🐋', 'Juan Cruzado Cortés, CC BY 4.0'],
    X: ['X-ray fish', 'Pristella_maxillaris.jpg', '🐟', 'Richard Bartz, CC BY-SA 2.5'],
    Y: ['yak', 'Sarlyk_Yak2.jpg', '🐂', 'Alexandr Frolov, CC BY-SA 4.0'],
    Z: ['zebra', 'Equus_quagga_burchellii_-_Etosha,_2014.jpg', '🦓', 'Yathin S Krishnappa, CC BY-SA 3.0'],
  };
  const URCHIN = ['urchin', 'Tripneustes_ventricosus_(West_Indian_Sea_Egg-top)_and_Echinometra_viridis_(Reef_Urchin_-_bottom).jpg', '🦔', 'Nick Hobgood, CC BY-SA 3.0'];
  const animal = (L, urchin) => { const a = L === 'U' && urchin ? URCHIN : ANIMALS[L]; return { letter: L, word: a[0], photo: a[1] ? FP(a[1]) : null, emoji: a[2], credit: a[3] }; };
  const CSS = `
  .fl { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; }
  .fl .row { position: absolute; display: flex; align-items: center; }
  .fl .photo { position: relative; border-radius: 18px; overflow: hidden; background: #26344f center / cover no-repeat; flex: none; display: grid; place-items: center; box-shadow: 0 4px 12px rgba(0,0,0,.35); cursor: pointer; }
  .fl .photo img { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; object-fit: cover; display: block; }   /* the photo over the emoji */
  .fl .photo .emo { position: absolute; inset: 0; display: grid; place-items: center; }
  .fl .photo.move { animation: flWiggle .9s ease-in-out 2; }
  @keyframes flWiggle { 25% { transform: rotate(-5deg) scale(1.05); } 50% { transform: translateY(-8%) rotate(0); } 75% { transform: rotate(5deg) scale(1.05); } }
  .fl .slot { flex: none; border-radius: 16px; border: 3px dashed rgba(255,255,255,.35); background: rgba(255,255,255,.06); display: grid; place-items: center; color: #fff; }
  .fl .slot svg { opacity: .28; }   /* level 1: the letter faintly in its space */
  .fl .slot.full svg { opacity: 0; }
  .fl .slot.hot { border-color: rgba(255,235,59,.85); background: rgba(255,235,59,.14); }
  .fl .slot.full { border-color: transparent; background: none; }
  .fl .rest { display: flex; align-items: flex-end; color: #fff; }
  .fl .icon { flex: none; display: grid; place-items: center; line-height: 1; }   /* the emoji after the word: a drawing to go with the photo */
  .fl .rest svg { flex: none; }
  .fl .rest .gap { flex: none; }
  .fl .rest .dash { flex: none; text-align: center; font: 800 1em/1 system-ui, sans-serif; color: #fff; align-self: center; }
  .fl .crit { position: absolute; left: 0; top: 0; will-change: transform; z-index: 3; cursor: grab; }
  .fl .crit.held { z-index: 6; }
  .fl .crit.held .crt { transform: scale(1.15) rotate(-4deg); }
  .fl .crit.placed { z-index: 2; cursor: default; transition: transform .35s cubic-bezier(.3,1.3,.5,1); }
  .fl .crit.back { transition: transform .4s ease-out; }
  .fl .crit.away { transition: transform 1s ease-in; }
  .fl .crit.nope .crt { animation: flNope .45s; }
  @keyframes flNope { 20% { transform: translateX(-10%); } 40% { transform: translateX(10%); } 60% { transform: translateX(-7%); } 80% { transform: translateX(5%); } }
  .fl .crit .crt { width: 100%; height: 100%; overflow: visible; transition: transform .2s; }
  .fl .crit.bob .crt { animation: flBob .5s infinite alternate ease-in-out; }
  @keyframes flBob { to { transform: translateY(-6%) rotate(3deg); } }
  .fl .crit.yay .crt { animation: flYay .45s 3 ease-in-out; }
  @keyframes flYay { 50% { transform: translateY(-18%) scale(1.1); } }
  `;
  let st = null;
  const ensureCss = () => { if (!document.getElementById('flCss')) { const c = document.createElement('style'); c.id = 'flCss'; c.textContent = CSS; document.head.appendChild(c); } };
  const glyph = (ch, w, h) => { const d = (window.GLYPHS && GLYPHS.write[ch]) || []; return `<svg viewBox="-12 -10 124 160" style="width:${w}px;height:${h}px">${d.map(p => `<path d="${p}" fill="none" stroke="currentColor" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function start(o) {
    stop(); ensureCss();
    o.root.innerHTML = '<div class="nb fl"></div>';
    const fl = o.root.firstChild, W = fl.clientWidth || innerWidth, H = fl.clientHeight || innerHeight;
    const n = o.picks.length, cased = c => o.lower ? c.toLowerCase() : c.toUpperCase();
    const say1 = L => window.GLYPHS && GLYPHS.sayName ? GLYPHS.sayName(cased(L)) : L.toUpperCase();   // its name, as shown (lower case isn't "capital")
    // the names on top, the letter animals bouncing about underneath
    const rowsH = H * 0.64, rowH = rowsH / n, ph = Math.min(rowH * 0.84, 190), pw = ph * 1.35;
    const sw = ph * 0.84 * 160 / 190, sh = ph * 0.84;             // a space the size of a letter animal
    let rowLeft = Infinity;
    const rows = o.picks.map((p, i) => {
      const rest = [...cased(p.word).slice(1)];
      const units = rest.reduce((u, c) => u + (c === ' ' ? 0.5 : c === '-' ? 0.5 : 1), 0);
      // room for the emoji after the word, unless it would squeeze the word (a narrow screen held upright)
      let iw = ph * 0.75;
      if ((W * 0.94 - pw - sw - ph * 0.5 - iw - ph * 0.2) / Math.max(1, units) < sh * 0.45 && W < H) iw = 0;
      const avail = W * 0.94 - pw - sw - ph * 0.5 - (iw ? iw + ph * 0.2 : 0);
      const lw = Math.min(sh * 0.62, avail / Math.max(1, units)), lh = lw * 160 / 124;
      const row = document.createElement('div'); row.className = 'row';
      const total = pw + ph * 0.3 + sw + ph * 0.12 + units * lw + (iw ? ph * 0.2 + iw : 0);
      rowLeft = Math.min(rowLeft, Math.max(W * 0.03, (W - total) / 2));
      Object.assign(row.style, { top: (H * 0.02 + i * rowH + (rowH - ph) / 2) + 'px', height: ph + 'px', gap: '0px' });
      const photo = document.createElement('div'); photo.className = 'photo';
      Object.assign(photo.style, { width: pw + 'px', height: ph + 'px', marginRight: ph * 0.3 + 'px' });
      photo.innerHTML = `<div class="emo" style="font-size:${ph * 0.7}px">${p.emoji}</div>` + (p.photo ? `<img alt="" src="${p.photo}" referrerpolicy="no-referrer">` : '');
      const img = photo.querySelector('img');
      if (img) { img.onerror = () => img.remove(); img.onload = () => { const e = photo.querySelector('.emo'); if (e) e.remove(); }; }   // the emoji is only for when the photo can't load
      const slot = document.createElement('div'); slot.className = 'slot';
      Object.assign(slot.style, { width: sw + 'px', height: sh + 'px', marginRight: ph * 0.12 + 'px' });
      if (o.outline) { const g = cased(p.word[0] === 'X' || p.word[0] === 'x' ? 'X' : p.word[0]); slot.innerHTML = glyph(g, sw * 0.62, sw * 0.62 * 160 / 124); }   // level 1: the letter it needs, faintly
      const restEl = document.createElement('div'); restEl.className = 'rest';
      restEl.style.height = sh + 'px'; restEl.style.paddingBottom = sh * 0.04 + 'px';
      restEl.innerHTML = rest.map(c => c === ' ' ? `<span class="gap" style="width:${lw * 0.5}px"></span>` : c === '-' ? `<span class="dash" style="width:${lw * 0.5}px;font-size:${lw}px">-</span>` : glyph(c, lw, lh)).join('');
      const icon = document.createElement('div'); icon.className = 'icon'; if (!iw) icon.style.display = 'none';
      Object.assign(icon.style, { width: iw + 'px', height: ph + 'px', fontSize: ph * 0.55 + 'px', marginLeft: ph * 0.2 + 'px' }); icon.textContent = p.emoji;
      row.append(photo, slot, restEl, icon); fl.appendChild(row);
      photo.addEventListener('pointerup', () => { if (st && !st.done) o.say(p.word); });
      return { p, row, photo, slot, restEl, filled: false };
    });
    rows.forEach(r => { r.row.style.left = rowLeft + 'px'; });
    // letters as wide as they are (an l is narrower than an m), with a little space between
    rows.forEach(r => r.restEl.querySelectorAll('svg').forEach(svg => {
      try { const b = svg.getBBox(), pad = 14, h = parseFloat(svg.style.height), w = (b.width + pad * 2) * h / 160;
        svg.setAttribute('viewBox', `${b.x - pad} -10 ${b.width + pad * 2} 160`); svg.style.width = w + 'px'; } catch (_) {}
    }));
    // the letter animals: the right ones and the others, bouncing about in the space underneath
    const area = { x: W * 0.03, y: H * 0.66, w: W * 0.94, h: H * 0.32 };
    // the animal fills more of its box than it looks; with lots of them (level 2), smaller so they fit
    const cw = Math.min(sw * 1.4, area.h * 0.95 * 160 / 190, Math.sqrt(area.w * area.h / ((o.picks.length + o.extras.length) * 2.2 * 190 / 160))), ch = cw * 190 / 160;
    const letters = shuffle([...o.picks.map(p => p.letter), ...o.extras]);
    const crits = letters.map((L, i) => {
      const el = document.createElement('div'); el.className = 'crit bob';
      Object.assign(el.style, { width: cw + 'px', height: ch + 'px' });
      el.innerHTML = o.creature(cased(L)); const svg = el.querySelector('svg'); if (svg) svg.classList.add('awake');
      fl.appendChild(el);
      const c = { L, el, x: Math.min(Math.max(area.x, area.x + (i + 0.5) * (area.w / letters.length) - cw / 2), area.x + area.w - cw), y: area.y + Math.random() * Math.max(1, area.h - ch),
        vx: (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 35), vy: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 25), home: null, held: false };
      el.style.animationDelay = (-Math.random()) + 's';
      return c;
    });
    const put = c => { c.el.style.transform = `translate(${c.x}px, ${c.y}px)`; };
    crits.forEach(put);
    st = { o, fl, rows, crits, wrong: 0, start: Date.now(), done: false, raf: 0 };
    const me = st;
    // the bouncing
    let last = performance.now();
    const tick = now => {
      if (st !== me) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (const c of crits) {
        if (c.home || c.held || c.away || c.el.classList.contains('back')) continue;
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.x < area.x) { c.x = area.x; c.vx = Math.abs(c.vx); } if (c.x > area.x + area.w - cw) { c.x = area.x + area.w - cw; c.vx = -Math.abs(c.vx); }
        if (c.y < area.y) { c.y = area.y; c.vy = Math.abs(c.vy); } if (c.y > area.y + area.h - ch) { c.y = area.y + area.h - ch; c.vy = -Math.abs(c.vy); }
        put(c);
      }
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
    const slotAt = (px, py) => rows.find(r => { const b = r.slot.getBoundingClientRect(), f = fl.getBoundingClientRect(), m = sw * 0.45;
      return !r.filled && px > b.left - f.left - m && px < b.right - f.left + m && py > b.top - f.top - m && py < b.bottom - f.top + m; });
    const backToArea = c => {   // put down somewhere else: back down among the others
      c.el.classList.add('back');
      c.x = Math.min(Math.max(c.x, area.x), area.x + area.w - cw); c.y = Math.min(Math.max(c.y, area.y), area.y + area.h - ch); put(c);
      setTimeout(() => c.el.classList.remove('back'), 420);
    };
    const finish = async () => {
      me.done = true;
      await sleep(700); if (st !== me) return;
      // the ones that didn't fit run off the nearest side; the photos all move
      crits.filter(c => !c.home).forEach(c => { c.away = true; c.el.classList.remove('bob'); c.el.classList.add('away', 'bob'); c.x = c.x + cw / 2 < W / 2 ? -cw * 1.5 : W + cw * 0.5; c.y = c.y - ch * 0.3; put(c); });
      o.sfx && o.sfx('home');
      rows.forEach(r => { r.photo.classList.remove('move'); void r.photo.offsetWidth; r.photo.classList.add('move'); });
      crits.filter(c => c.home).forEach(c => { c.el.classList.remove('yay'); void c.el.offsetWidth; c.el.classList.add('yay'); });
      await Promise.race([o.say(rows.map(r => `${say1(r.p.letter)} is for ${r.p.word}.`).join(' ')), sleep(4500)]);
      await sleep(600);
      if (st !== me) return;
      o.onDone && o.onDone({ wrong: me.wrong, ms: Date.now() - me.start });
    };
    // dragging, one finger at a time
    let drag = null;
    fl.addEventListener('pointerdown', e => {
      if (drag || me.done) return;
      const el = e.target.closest('.crit'); if (!el) return;
      const c = crits.find(x => x.el === el); if (!c || c.home || c.away) return;
      const f = fl.getBoundingClientRect();
      drag = { c, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - f.left - c.x, dy: e.clientY - f.top - c.y, moved: false };
      c.held = true; el.classList.add('held'); el.classList.remove('back');
      try { fl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    fl.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) drag.moved = true;
      const f = fl.getBoundingClientRect(), c = drag.c;
      c.x = e.clientX - f.left - drag.dx; c.y = e.clientY - f.top - drag.dy; put(c);
      const hot = slotAt(e.clientX - f.left, e.clientY - f.top);
      rows.forEach(r => r.slot.classList.toggle('hot', r === hot));
    });
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const { c, moved } = drag; drag = null; c.held = false; c.el.classList.remove('held');
      rows.forEach(r => r.slot.classList.remove('hot'));
      const f = fl.getBoundingClientRect(), r = e.type === 'pointercancel' ? null : slotAt(e.clientX - f.left, e.clientY - f.top);
      if (!moved) { o.say(say1(c.L)); return; }     // a tap: it says its letter
      if (!r) { backToArea(c); return; }
      if (r.p.letter === c.L) {
        r.filled = true; c.home = r; r.slot.classList.add('full');
        const b = r.slot.getBoundingClientRect();
        c.el.classList.add('placed'); c.el.classList.remove('bob');
        c.x = b.left - f.left + (sw - cw) / 2; c.y = b.top - f.top + (sh - ch) / 2; put(c);
        o.sfx && o.sfx('pop');
        r.photo.classList.remove('move'); void r.photo.offsetWidth; r.photo.classList.add('move');
        if (rows.every(x => x.filled)) { finish(); return; }
        o.say(`${say1(c.L)} is for ${r.p.word}!`);
      } else {
        me.wrong++;
        o.sfx && o.sfx('nope');
        c.el.classList.remove('nope'); void c.el.offsetWidth; c.el.classList.add('nope'); setTimeout(() => c.el.classList.remove('nope'), 500);
        o.say(`That's ${say1(c.L)}.`);
        backToArea(c);
      }
    };
    fl.addEventListener('pointerup', up); fl.addEventListener('pointercancel', up);
    o.say(o.intro || 'Which letter does each one start with?');
    return st;
  }
  function stop() {
    if (!st) return;
    cancelAnimationFrame(st.raf); st.done = true;
    if (st.fl && st.fl.parentNode) st.fl.parentNode.innerHTML = '';
    st = null;
  }
  const CREDITS = () => Object.keys(ANIMALS).map(k => ANIMALS[k]).concat([URCHIN]).filter(a => a[1]).map(a => `${a[0]}: ${a[3]}`);
  window.FirstIt = { start, stop, animal, ANIMALS, CREDITS, get state() { return st; } };
})();
