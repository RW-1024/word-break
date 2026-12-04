/* Spell the word: the letter animal on the left, its name as empty spaces on the right (the letters faint in
   them, if that's on), and letter tiles underneath: the word's letters plus some that aren't in it. They drag a
   tile to its space, or tap it and it goes to the next space it fits. In order (the default), only the next
   space takes a letter. Each letter placed is said; when it's spelled it says the letters, then the word.
   The picture on the left is a photo of the animal (its emoji if the photo can't load), and the tile for the word's
   first letter is that letter's animal, as a hint to get started; the rest are plain letters.
   SpellIt.start({ root, word, display, lower, order: 'order'|'any', extra, faint, photo (url), emoji, hint (svg of the
     first letter's animal), say(text) -> Promise,
     sfx(kind), onDone({ wrong, ms }) })  SpellIt.stop()
   WORDS: the 26 animals in three levels, by how hard they are to spell. */
(() => {
  const WORDS = [
    ['cat', 1], ['dog', 1], ['owl', 1], ['yak', 1], ['bear', 1], ['lion', 1],
    ['hippo', 2], ['mouse', 2], ['snake', 2], ['tiger', 2], ['whale', 2], ['zebra', 2], ['quail', 2], ['rabbit', 2],
    ['alligator', 3], ['elephant', 3], ['flamingo', 3], ['giraffe', 3], ['iguana', 3], ['jellyfish', 3], ['kangaroo', 3],
    ['narwhal', 3], ['penguin', 3], ['unicorn', 3], ['vulture', 3], ['X-ray fish', 3],
  ];
  const COLS = ['#ffcdd2', '#ffe0b2', '#fff59d', '#c8e6c9', '#b2ebf2', '#bbdefb', '#d1c4e9', '#f8bbd0'];
  const CSS = `
  .sp { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; }
  .sp .pic { position: absolute; display: grid; place-items: center; border-radius: 22px; overflow: hidden; background: #26344f; box-shadow: 0 6px 18px rgba(0,0,0,.4); cursor: pointer; }
  .sp .pic .emo { position: absolute; inset: 0; display: grid; place-items: center; line-height: 1; }
  .sp .pic img { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; object-fit: cover; }   /* the photo over the emoji */
  .sp .tile .crt { width: 96%; height: 96%; overflow: visible; }
  .sp .pic.yay { animation: spJump .5s 3 ease-in-out; }
  @keyframes spJump { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9%) rotate(-4deg); } }
  .sp .slot { position: absolute; border-radius: 14px; background: rgba(255,255,255,.08); border: 3px solid rgba(255,255,255,.16); display: grid; place-items: center; color: #fff; }
  .sp .slot svg { width: 88%; height: 88%; opacity: .22; }
  .sp .slot.next { border-color: rgba(255,235,59,.75); animation: spPulse 1.1s infinite ease-in-out; }
  @keyframes spPulse { 50% { background: rgba(255,235,59,.18); } }
  .sp .slot.full { border-color: transparent; background: none; animation: none; }
  .sp .dash { position: absolute; display: grid; place-items: center; color: rgba(255,255,255,.6); font: 800 40px/1 system-ui, sans-serif; }
  .sp .tile { position: absolute; left: 0; top: 0; border-radius: 16px; display: grid; place-items: center; color: #263238; box-shadow: 0 4px 0 rgba(0,0,0,.28); cursor: grab; will-change: transform; transition: transform var(--t, .25s) cubic-bezier(.3,1.2,.5,1); z-index: 2; }
  .sp .tile svg { width: 84%; height: 84%; pointer-events: none; }
  .sp .tile.held { transition: none; z-index: 5; box-shadow: 0 10px 18px rgba(0,0,0,.4); }
  .sp .tile.placed { cursor: default; box-shadow: none; z-index: 1; }
  .sp .tile.shake { animation: spShake .4s; }
  @keyframes spShake { 20% { margin-left: -10px; } 40% { margin-left: 10px; } 60% { margin-left: -7px; } 80% { margin-left: 5px; } }
  .sp .tile.glow { box-shadow: 0 0 0 6px rgba(255,235,59,.85), 0 4px 0 rgba(0,0,0,.28); }
  .sp .tile.hop { animation: spHop .45s ease-in-out; }
  @keyframes spHop { 50% { margin-top: -22px; } }
  `;
  let st = null;
  const ensureCss = () => { if (!document.getElementById('spCss')) { const c = document.createElement('style'); c.id = 'spCss'; c.textContent = CSS; document.head.appendChild(c); } };
  const glyph = ch => { const d = (window.GLYPHS && GLYPHS.write[ch]) || []; return `<svg viewBox="-30 -25 160 190">${d.map(p => `<path d="${p}" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function start(o) {
    stop(); ensureCss();
    const root = o.root, word = o.lower ? o.word.toLowerCase() : o.word.toUpperCase();
    root.innerHTML = '<div class="nb sp"></div>';
    const sp = root.firstChild, W = sp.clientWidth || innerWidth, H = sp.clientHeight || innerHeight, wide = W > H * 1.1;
    const chars = [...word], letters = chars.filter(c => /[a-z]/i.test(c));
    // the tiles: the word's letters, and as many others (or fewer) that aren't in it
    const inWord = new Set(letters.map(c => c.toLowerCase()));
    const others = shuffle([...'abcdefghijklmnopqrstuvwxyz'].filter(c => !inWord.has(c)));
    const nExtra = Math.min(others.length, o.extra === 'none' ? 0 : o.extra === 'few' ? 3 : o.extra === 'half' ? Math.ceil(letters.length / 2) : letters.length);
    const pool = shuffle([...letters, ...others.slice(0, nExtra).map(c => o.lower ? c : c.toUpperCase())]);
    // where things go: the picture on the left (on top, upright), the spaces and then the tiles on the right
    const area = wide ? { x: W * 0.39, y: H * 0.06, w: W * 0.58, h: H * 0.9 } : { x: W * 0.04, y: H * 0.36, w: W * 0.92, h: H * 0.6 };
    const pw = wide ? Math.min(W * 0.34, H * 0.8 * 4 / 3) : Math.min(W * 0.7, H * 0.3 * 4 / 3), ph = pw * 0.75;   // a 4:3 photo
    const pic = document.createElement('div'); pic.className = 'pic';
    Object.assign(pic.style, { width: pw + 'px', height: ph + 'px', left: (wide ? W * 0.2 - pw / 2 : W / 2 - pw / 2) + 'px', top: (wide ? H / 2 - ph / 2 : H * 0.03) + 'px' });
    pic.innerHTML = `<div class="emo" style="font-size:${ph * 0.6}px">${o.emoji || ''}</div>` + (o.photo ? `<img alt="" src="${o.photo}" referrerpolicy="no-referrer">` : '');
    const img = pic.querySelector('img');
    if (img) { img.onerror = () => img.remove(); img.onload = () => { const e = pic.querySelector('.emo'); if (e) e.remove(); }; }   // the emoji is only for when the photo can't load
    sp.appendChild(pic);
    // the spaces: a gap for a space, a dash for a hyphen
    const units = chars.reduce((n, c) => n + (c === ' ' ? 0.6 : c === '-' ? 0.5 : 1), 0);
    const s = Math.floor(Math.min(area.h * (wide ? 0.24 : 0.22), (area.w * 0.98) / (units + (units - 1) * 0.12), 130)), gap = s * 0.12;
    const rowW = units * s + (chars.length - 1) * gap, slotY = area.y + (wide ? area.h * 0.2 : area.h * 0.05);
    let x = area.x + (area.w - rowW) / 2;
    const slots = [];
    for (const c of chars) {
      if (c === ' ') { x += s * 0.6 + gap; continue; }
      if (c === '-') { const d = document.createElement('div'); d.className = 'dash'; Object.assign(d.style, { left: x + 'px', top: slotY + 'px', width: s * 0.5 + 'px', height: s * 1.19 + 'px', fontSize: s * 0.6 + 'px' }); d.textContent = '-'; sp.appendChild(d); x += s * 0.5 + gap; continue; }
      const el = document.createElement('div'); el.className = 'slot';
      Object.assign(el.style, { left: x + 'px', top: slotY + 'px', width: s + 'px', height: s * 1.19 + 'px' });
      if (o.faint) el.innerHTML = glyph(c);
      sp.appendChild(el); slots.push({ el, ch: c, x, y: slotY, tile: null }); x += s + gap;
    }
    // the tiles, in a tidy grid under the spaces
    const top = slotY + s * 1.19 + s * 0.5, bandH = area.y + area.h - top, n = pool.length;
    let best = { t: 0 };
    for (let rows = 1; rows <= 4; rows++) {
      const cols = Math.ceil(n / rows), t = Math.min(area.w / (cols * 1.18), bandH / (rows * 1.19 * 1.15), 120);
      if (t > best.t) best = { t, rows, cols };
    }
    const t = Math.floor(best.t), th = t * 1.19, tg = t * 0.18;
    let hinted = false;     // the first letter's tile (one of them, if the word has it twice) is its letter animal
    const tiles = pool.map((ch, i) => {
      const r = Math.floor(i / best.cols), inRow = Math.min(best.cols, n - r * best.cols), c = i % best.cols;
      const hx = area.x + (area.w - (inRow * t + (inRow - 1) * tg)) / 2 + c * (t + tg), hy = top + r * (th + tg * 0.8);
      const el = document.createElement('div'); el.className = 'tile';
      Object.assign(el.style, { width: t + 'px', height: th + 'px', background: COLS[i % COLS.length] });
      if (o.hint && !hinted && ch === letters[0]) { hinted = true; el.classList.add('animal'); el.innerHTML = o.hint; const c = el.querySelector('svg'); if (c) c.classList.add('awake'); }
      else el.innerHTML = glyph(ch);
      sp.appendChild(el);
      const tl = { el, ch, hx, hy, placed: false };
      el.style.transform = `translate(${hx}px, ${hy}px)`;
      return tl;
    });
    // tiles sized to the spaces when they land
    const scale = s / t;
    st = { o, sp, slots, tiles, wrong: 0, slotWrong: 0, start: Date.now(), timers: [], done: false, word };
    const nextSlot = () => slots.find(sl => !sl.tile);
    const mark = () => { const nx = o.order === 'any' ? null : nextSlot(); slots.forEach(sl => sl.el.classList.toggle('next', sl === nx)); };
    const name = c => window.GLYPHS && GLYPHS.sayName ? GLYPHS.sayName(c) : c.toUpperCase();   // lower case by its name, so it isn't "capital N"
    const sayWord = () => o.say(o.display || o.word);
    let idle = null;
    const poke = () => {
      clearTimeout(idle);
      idle = setTimeout(async () => {     // a while with nothing: say the letter it needs and light up a tile
        if (!st || st.done) return;
        const nx = nextSlot(); if (!nx) return;
        const tl = tiles.find(x => !x.placed && x.ch === nx.ch);
        o.say(o.order === 'any' ? (o.display || o.word) : name(nx.ch));
        if (tl) { tl.el.classList.add('glow'); setTimeout(() => tl.el.classList.remove('glow'), 2500); }
        poke();
      }, 12000);
    };
    st.clearIdle = () => clearTimeout(idle);
    pic.addEventListener('pointerup', () => { if (st && !st.done) { sayWord(); poke(); } });
    const home = tl => { tl.el.style.setProperty('--t', '.3s'); tl.el.style.transform = `translate(${tl.hx}px, ${tl.hy}px)`; };
    const wrong = tl => {
      st.wrong++; st.slotWrong++;
      o.sfx && o.sfx('nope');
      tl.el.classList.remove('shake'); void tl.el.offsetWidth; tl.el.classList.add('shake');
      home(tl);
      const nx = nextSlot();
      if (st.slotWrong >= 2 && nx && o.order !== 'any') {   // second miss on a space: say the letter it needs, light it up
        o.say(name(nx.ch));
        const good = tiles.find(x => !x.placed && x.ch === nx.ch);
        if (good) { good.el.classList.add('glow'); setTimeout(() => good.el.classList.remove('glow'), 2500); }
      }
    };
    const place = async (tl, sl) => {
      tl.placed = true; sl.tile = tl; st.slotWrong = 0;
      tl.el.classList.add('placed'); tl.el.style.setProperty('--t', '.28s');
      // centred in the space, scaled to its size
      tl.el.style.transform = `translate(${sl.x + (s - t) / 2}px, ${sl.y + (s * 1.19 - th) / 2}px) scale(${scale})`;
      sl.el.classList.add('full');
      o.sfx && o.sfx('pop');
      mark();
      if (slots.every(x => x.tile)) { finish(); return; }
      o.say(name(tl.ch));
      poke();
    };
    const finish = async () => {
      st.done = true; clearTimeout(idle); slots.forEach(x => x.el.classList.remove('next'));
      await sleep(450); if (!st || st.sp !== sp) return;
      o.sfx && o.sfx('home');
      const spelled = slots.map(x => name(x.ch)).join(', ');
      const said = o.say(spelled);
      slots.forEach((x, i) => setTimeout(() => x.tile && x.tile.el.classList.add('hop'), i * 380));
      await Promise.race([said, sleep(380 * slots.length + 1200)]);
      if (!st || st.sp !== sp) return;
      pic.classList.add('yay');
      await Promise.race([o.say((o.display || o.word) + '!'), sleep(2500)]);
      await sleep(900);
      if (!st || st.sp !== sp) return;
      o.onDone && o.onDone({ wrong: st.wrong, ms: Date.now() - st.start });
    };
    // dragging and tapping, one finger at a time
    let drag = null;
    sp.addEventListener('pointerdown', e => {
      if (drag || st.done) return;
      const el = e.target.closest('.tile'); if (!el) return;
      const tl = tiles.find(x => x.el === el); if (!tl || tl.placed) return;
      const b = sp.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(el).transform);
      drag = { tl, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - b.left - m.e, dy: e.clientY - b.top - m.f, moved: false };
      el.classList.add('held'); try { sp.setPointerCapture(e.pointerId); } catch (_) {}
      poke();
    });
    sp.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) drag.moved = true;
      if (!drag.moved) return;
      const b = sp.getBoundingClientRect();
      drag.tl.el.style.transform = `translate(${e.clientX - b.left - drag.dx}px, ${e.clientY - b.top - drag.dy}px) scale(1.12)`;
    });
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const { tl, moved } = drag; drag = null; tl.el.classList.remove('held');
      const b = sp.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
      const over = slots.find(sl => px > sl.x - s * 0.3 && px < sl.x + s * 1.3 && py > sl.y - s * 0.4 && py < sl.y + s * 1.6);
      if (moved && !over && e.type !== 'pointercancel') { home(tl); return; }   // put down somewhere else: back it goes
      if (e.type === 'pointercancel') { home(tl); return; }
      // in order: only the next space; any order: the one it was dropped on, or the first free one it fits
      const nx = nextSlot();
      const target = o.order === 'any' ? ((over && !over.tile && over.ch === tl.ch) ? over : slots.find(sl => !sl.tile && sl.ch === tl.ch)) : nx;
      if (target && target.ch === tl.ch) place(tl, target); else wrong(tl);
    };
    sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
    mark();
    o.say(`Let's spell ${o.display || o.word}!`);
    poke();
    return st;
  }
  function stop() {
    if (!st) return;
    st.clearIdle && st.clearIdle(); st.done = true;
    if (st.sp && st.sp.parentNode) st.sp.parentNode.innerHTML = '';
    st = null;
  }
  window.SpellIt = { start, stop, WORDS, get state() { return st; } };
})();
