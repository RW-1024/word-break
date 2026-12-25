/* Piano: big piano keys with their letters on, and short tunes to play.
   Three levels (LEVELS): 1 easy, three notes one after another: the next key lights up and its letter is said;
   2 medium, three notes copied from the monkey: he plays them, then it's their turn, from memory; 3 hard, five notes
   copied from the monkey.
   A wrong key still sounds. With the monkey he then plays the tune again and they start over; after two misses in
   one tune the letters show and the next key lights up. A right letter counts in either octave.
   The keys are real notes (made here, no sound files), and the tunes only use the white ones: bits of nursery
   rhymes, and made-up ones that move in small steps.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Piano.start({ root, level, tunes, octaves (1, 2 or 0 = whatever fits), letters, say(text), sfx(kind), burst(el),
     onDone({ tries }) })       Piano.stop() */
(() => {
  const LINES = { start: 'Piano!', listen: 'Listen!', turn: 'Your turn!', oops: 'Listen again!', yes: 'Yes!', good: 'Good!', wow: 'Wow!', done: 'You did it!', C: 'C!', D: 'D!', E: 'E!', F: 'F!', G: 'G!', A: 'A!', B: 'B!' };
  const LEVELS = { 1: { notes: 3 }, 2: { notes: 3, monkey: true }, 3: { notes: 5, monkey: true } };
  const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], SEMI = [0, 2, 4, 5, 7, 9, 11], BLACK = { 0: 'C♯', 1: 'D♯', 3: 'F♯', 4: 'G♯', 5: 'A♯' };
  const COL = ['#e53935', '#f57c00', '#e0ac00', '#43a047', '#00a0b0', '#3f51b5', '#8e24aa'];
  // white keys counted from C
  const KNOWN = { 3: [[2, 1, 0], [0, 1, 2], [0, 2, 4], [4, 2, 0], [4, 5, 4], [2, 3, 4], [4, 4, 5], [4, 3, 2]], 5: [[2, 1, 0, 1, 2], [0, 0, 4, 4, 5], [2, 2, 3, 4, 4], [0, 0, 0, 1, 2], [4, 5, 4, 3, 2], [0, 1, 2, 0, 0], [0, 2, 4, 2, 0], [4, 4, 5, 4, 2]] };
  const TOP = 44, IDLE = 9000;
  const CSS = `
  .pn { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(#2b3a67, #56508f 60%, #7a5aa0); touch-action: none; user-select: none; -webkit-user-select: none; font-family: inherit; }
  .pn .strip { position: absolute; left: 0; right: 0; top: ${TOP + 16}px; display: flex; justify-content: center; gap: 14px; pointer-events: none; }
  .pn .dot { width: var(--d); height: var(--d); border-radius: 50%; box-sizing: border-box; border: 4px dashed rgba(255,255,255,.6); color: #fff; font-weight: 800; font-size: calc(var(--d) * .56); line-height: calc(var(--d) - 8px); text-align: center; transition: transform .2s; }
  .pn .dot.show { border: 4px solid #fff; background: var(--c); }
  .pn .dot.faint { opacity: .55; }
  .pn .dot.now { transform: scale(1.18); box-shadow: 0 0 0 6px rgba(255,241,118,.8); opacity: 1; }
  .pn .case { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(#5d3a22, #3e2514); border-top: 6px solid #7b5033; box-sizing: border-box; padding: 14px 10px 0; }
  .pn .case:before { content: ''; position: absolute; left: 10px; right: 10px; top: 8px; height: 6px; background: #b3202c; }
  .pn .keys { position: relative; width: 100%; height: 100%; }
  .pn .key { position: absolute; top: 0; box-sizing: border-box; cursor: pointer; }
  .pn .w { bottom: 10px; border-radius: 0 0 12px 12px; background: linear-gradient(#e9e9ee, #fff 18%, #fff 88%, #dcdce4); border: 2px solid #9a9aa8; border-top: 0; box-shadow: 0 7px 0 #b9b9c6; transition: transform .07s; }
  .pn .b { height: 56%; border-radius: 0 0 9px 9px; background: linear-gradient(#444, #111 80%); box-shadow: 0 6px 0 #000, inset 0 -10px 0 #333; z-index: 2; transition: transform .07s; }
  .pn .b span { position: absolute; left: 0; right: 0; bottom: 16px; text-align: center; color: #cfd0dc; font-weight: 700; font-size: var(--bs); }
  .pn .w span { position: absolute; left: 50%; bottom: 7%; width: var(--s); height: var(--s); margin-left: calc(var(--s) / -2); border-radius: 50%; background: var(--c); color: #fff; font-weight: 800; font-size: calc(var(--s) * .66); line-height: var(--s); text-align: center; }
  .pn .key.down { transform: translateY(5px); }
  .pn .w.down { background: linear-gradient(#e9e9ee, #fff 10%, var(--c) 140%); box-shadow: 0 2px 0 #b9b9c6; }
  .pn .w.lit { animation: pnLit .9s ease-in-out infinite; }
  @keyframes pnLit { 0%, 100% { background: #fffde7; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 4px #ffeb3b inset; } 50% { background: #ffee58; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 9px #ffc107 inset; } }
  .pn .w.lit span { animation: pnHop .9s ease-in-out infinite; }
  @keyframes pnHop { 50% { transform: translateY(-14px) scale(1.12); } }
  .pn .key.no { animation: pnNo .35s; }
  @keyframes pnNo { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .pn .monkey { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 5; transition: transform .28s cubic-bezier(.4,0,.4,1); }
  .pn .monkey svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .pn .monkey .arm { transform-origin: 84px 88px; }
  .pn .monkey .all { transform-origin: 60px 140px; }
  .pn .monkey.hit .arm { animation: pnArm .3s; }
  @keyframes pnArm { 40% { transform: rotate(42deg); } }
  .pn .monkey.hit .all { animation: pnDip .3s; }
  @keyframes pnDip { 40% { transform: scaleY(.93); } }
  .pn .monkey.yay .all { animation: pnYay .5s ease-in-out infinite; }
  @keyframes pnYay { 50% { transform: translateY(-22px) rotate(5deg); } }
  .pn .note { position: absolute; z-index: 6; pointer-events: none; font-size: 40px; color: #fff; animation: pnNote 1.1s ease-out forwards; }
  @keyframes pnNote { to { transform: translate(var(--x), -130px) rotate(14deg); opacity: 0; } }
  `;
  const MONKEY = `<svg viewBox="0 0 130 145"><g class="all">
    <path d="M30 112 q-26 4 -22 -20 q3 -14 14 -10" fill="none" stroke="#7a4a2b" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="60" cy="108" rx="31" ry="33" fill="#8a5632"/><ellipse cx="60" cy="113" rx="20" ry="23" fill="#f0cfa0"/>
    <ellipse cx="42" cy="137" rx="15" ry="8" fill="#7a4a2b"/><ellipse cx="78" cy="137" rx="15" ry="8" fill="#7a4a2b"/>
    <path d="M35 92 q-16 14 -5 30" fill="none" stroke="#7a4a2b" stroke-width="11" stroke-linecap="round"/><circle cx="31" cy="123" r="7.5" fill="#f0cfa0"/>
    <circle cx="21" cy="44" r="14" fill="#8a5632"/><circle cx="21" cy="44" r="8" fill="#f0b9a0"/><circle cx="99" cy="44" r="14" fill="#8a5632"/><circle cx="99" cy="44" r="8" fill="#f0b9a0"/>
    <circle cx="60" cy="45" r="36" fill="#8a5632"/><path d="M52 12 q4 -12 10 -6 q8 -5 7 7 z" fill="#7a4a2b"/>
    <circle cx="47" cy="40" r="15" fill="#f0cfa0"/><circle cx="73" cy="40" r="15" fill="#f0cfa0"/><ellipse cx="60" cy="60" rx="25" ry="17" fill="#f0cfa0"/>
    <circle cx="49" cy="41" r="5.5" fill="#2b1a10"/><circle cx="71" cy="41" r="5.5" fill="#2b1a10"/><circle cx="51" cy="39" r="1.9" fill="#fff"/><circle cx="73" cy="39" r="1.9" fill="#fff"/>
    <circle cx="56" cy="53" r="1.6" fill="#7a4a2b"/><circle cx="64" cy="53" r="1.6" fill="#7a4a2b"/><path d="M46 61 q14 14 28 0 q-3 13 -14 13 t-14 -13 z" fill="#a3323a"/>
    <g class="arm"><path d="M84 92 q26 6 28 36" fill="none" stroke="#7a4a2b" stroke-width="11" stroke-linecap="round"/><circle cx="112" cy="131" r="8.5" fill="#f0cfa0"/></g></g></svg>`;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
  let st = null, ac = null, out = null;

  /* ---------- the sound: a struck string, a few overtones that die away faster the higher they are ---------- */
  function play(midi, vol = 1) {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + 0.005, f = 440 * Math.pow(2, (midi - 69) / 12), g = ac.createGain(); g.gain.value = 0.42 * vol; g.connect(out);
      [[1, 1, 2.2], [2, .5, 1.5], [3, .26, 1.0], [4, .15, .7], [5, .08, .5], [6, .05, .35]].forEach(([n, a, len]) => {
        const o = ac.createOscillator(), e = ac.createGain();
        o.frequency.value = f * n * Math.sqrt(1 + 0.0004 * n * n);   // real strings are a touch sharp higher up
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(a * 0.35, t + len * 0.22); e.gain.exponentialRampToValueAtTime(0.0005, t + len);
        o.connect(e); e.connect(g); o.start(t); o.stop(t + len + 0.05);
        if (n === 1) o.onended = () => g.disconnect();
      });
    } catch (err) {}
  }

  // a tune: half the time a bit of a nursery rhyme, otherwise small steps that start on C, E or G and don't stay put
  function tune(n, last) {
    for (let k = 0; k < 20; k++) {
      let t;
      if (Math.random() < 0.5) t = pick(KNOWN[n]);
      else { t = [pick([0, 2, 4])]; while (t.length < n) { const next = t[t.length - 1] + pick([-2, -1, -1, 1, 1, 2]); if (next >= 0 && next <= 6) t.push(next); } }
      if (!last.includes(t.join())) { last.push(t.join()); return t; }
    }
    return KNOWN[n][0];
  }

  async function start(o) {
    stop();
    if (!document.getElementById('pnCss')) { const c = document.createElement('style'); c.id = 'pnCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lv = LEVELS[o.level] || LEVELS[1], wrap = document.createElement('div'); wrap.className = 'pn'; o.root.appendChild(wrap);
    wrap.innerHTML = `<div class="strip"></div>${lv.monkey ? `<div class="monkey">${MONKEY}</div>` : ''}<div class="case"><div class="keys"></div></div>`;
    const s = st = { o, lv, wrap, keys: wrap.querySelector('.keys'), monkey: wrap.querySelector('.monkey'), strip: wrap.querySelector('.strip'), turn: false, at: 0, tries: 1, last: Date.now(), used: [], mx: null };
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) layout(s); }, 120); };
    addEventListener('resize', s.onSize);
    s.keys.addEventListener('pointerdown', e => press(s, e));
    for (const ev of ['pointerup', 'pointercancel']) wrap.addEventListener(ev, e => { const k = s.held && s.held.get(e.pointerId); if (k) { k.classList.remove('down'); s.held.delete(e.pointerId); } });
    s.held = new Map();
    layout(s); drawStrip(s);
    await spoken(o.say(LINES.start), 900, 2000); if (st !== s) return;
    s.idle = setInterval(() => idle(s), 500);
    const n = Math.max(1, +o.tunes || 3);
    for (let i = 0; i < n; i++) {
      s.tune = tune(lv.notes, s.used); s.base = s.oct > 1 && Math.random() < 0.5 ? 7 : 0; s.misses = 0;
      await new Promise(async done => {
        s.next = done;
        if (lv.monkey) await show(s, LINES.listen); else yours(s);
      });
      if (st !== s) return;
      await cheer(s, i === n - 1); if (st !== s) return;
    }
    const r = { tries: s.tries }; stop(); o.onDone(r);
  }

  /* ---------- the keyboard: two octaves if the keys are still big enough for small fingers, otherwise one and a C ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const want = +s.o.octaves || (W / 14 >= 78 ? 2 : 1), n = want === 2 ? 14 : 8; s.oct = want;
    if (s.base && n < 14) s.base = 0;
    const kh = Math.round(Math.min((H - TOP) * 0.62, W / n * 5.2)), kw = (W - 20) / n;
    s.wrap.querySelector('.case').style.height = kh + 'px';
    s.wrap.style.setProperty('--s', Math.min(64, kw * 0.7) + 'px'); s.wrap.style.setProperty('--bs', Math.min(20, kw * 0.2) + 'px');
    s.stage = H - kh;
    s.wrap.style.setProperty('--d', Math.round(Math.max(38, Math.min(s.lv.monkey ? 62 : 120, (s.stage - TOP) * (s.lv.monkey ? 0.26 : 0.6), W / (s.lv.notes + 2)))) + 'px');
    let h = '';
    for (let i = 0; i < n; i++) h += `<div class="key w" data-i="${i}" style="left:${(i * kw).toFixed(1)}px;width:${kw.toFixed(1)}px;--c:${COL[i % 7]}"><span>${WHITE[i % 7]}</span></div>`;
    for (let i = 0; i < n - 1; i++) if (BLACK[i % 7]) h += `<div class="key b" data-b="${i}" style="left:${((i + 1) * kw - kw * 0.29).toFixed(1)}px;width:${(kw * 0.58).toFixed(1)}px"><span>${BLACK[i % 7]}</span></div>`;
    s.keys.innerHTML = h; s.kw = kw; s.held && s.held.clear();
    if (s.monkey) { s.mh = Math.min(230, (s.stage - TOP) * 0.68); s.mw = s.mh * 130 / 145; s.monkey.style.width = s.mw + 'px'; s.monkey.style.height = s.mh + 'px'; monkeyTo(s, s.mx); }
    if (s.turn && s.lit) light(s);
  }
  const key = (s, i) => s.keys.querySelector(`[data-i="${i}"]`);
  const midi = i => 60 + 12 * Math.floor(i / 7) + SEMI[i % 7];
  // his hand over a key, or (null) off to the side, listening
  function monkeyTo(s, i) {
    if (!s.monkey) return; s.mx = i;
    const mid = 10 + (i + 0.5) * s.kw, flip = i !== null && mid < s.mw * 0.86;   // near the left end he turns round and uses his other side
    const x = i === null ? 16 : flip ? mid - s.mw * 0.14 : mid - s.mw * 0.86;
    s.monkey.firstChild.style.transform = flip ? 'scaleX(-1)' : '';
    s.monkey.style.transform = `translate(${x.toFixed(0)}px, ${(s.stage - s.mh + 4).toFixed(0)}px)`;
  }
  function floatNote(s, el) {
    const r = el.getBoundingClientRect(), w = s.wrap.getBoundingClientRect(), d = document.createElement('div'); d.className = 'note'; d.textContent = pick(['♪', '♫', '♩']);
    d.style.left = r.left - w.left + r.width / 2 - 14 + 'px'; d.style.top = s.stage - 20 + 'px'; d.style.setProperty('--x', (Math.random() * 60 - 30).toFixed(0) + 'px');
    s.wrap.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  // the row of circles, one a note. shown: how many have their letter; rest: 'faint' shows the others too
  function drawStrip(s, shown = 0, now = -1, rest = false) {
    s.strip.innerHTML = Array.from({ length: s.lv.notes }, (_, i) => {
      const see = s.tune && (i < shown || rest), k = see ? s.tune[i] : 0;
      return `<div class="dot${see ? ' show' : ''}${see && i >= shown ? ' faint' : ''}${i === now ? ' now' : ''}" style="--c:${COL[k % 7]}">${see ? WHITE[k % 7] : ''}</div>`;
    }).join('');
  }
  function down(s, i, ms) { const k = key(s, i); if (!k) return; k.classList.add('down'); setTimeout(() => k.classList.remove('down'), ms); }

  /* ---------- the monkey plays it, then it's their turn ---------- */
  async function show(s, line) {
    s.turn = false; s.lit = false; clearLit(s); const id = s.showing = {};
    const gone = () => st !== s || s.showing !== id;
    drawStrip(s); monkeyTo(s, s.base + s.tune[0]);
    await spoken(s.o.say(line), 800, 1800); if (gone()) return;
    for (let n = 0; n < s.tune.length; n++) {
      const i = s.base + s.tune[n]; monkeyTo(s, i);
      await sleep(n ? 330 : 100); if (gone()) return;
      s.monkey.classList.remove('hit'); void s.monkey.offsetWidth; s.monkey.classList.add('hit');
      play(midi(i)); down(s, i, 480); floatNote(s, key(s, i) || s.keys); drawStrip(s, n + 1, n);
      await sleep(620); if (gone()) return;
    }
    await sleep(250); if (gone()) return;
    monkeyTo(s, null); yours(s); s.o.say(LINES.turn);
  }
  function clearLit(s) { s.keys.querySelectorAll('.lit').forEach(k => k.classList.remove('lit')); }
  function light(s) { clearLit(s); s.lit = true; const k = key(s, s.base + s.tune[s.at]); if (k) k.classList.add('lit'); }
  function yours(s) {
    s.at = 0; s.turn = true; s.last = Date.now(); s.nudged = 0; next(s, true);
  }
  // the next note they have to play: lit up on level 1, or when the monkey's tune has gone wrong twice
  function next(s, first) {
    const help = !s.lv.monkey || s.misses >= 2;
    drawStrip(s, s.at, s.at, help);
    if (help) { light(s); if (!s.lv.monkey && s.o.letters !== false) { clearTimeout(s.sayT); s.sayT = setTimeout(() => { if (st === s && s.turn) s.o.say(LINES[WHITE[s.tune[s.at] % 7]]); }, first ? 250 : 500); } } else clearLit(s);
  }
  function press(s, e) {
    if (st !== s) return;
    e.preventDefault(); s.last = Date.now();
    const k = e.target.closest('.key'); if (!k || !s.turn || Date.now() < (s.hush || 0)) return;   // while the monkey plays, the keys are his
    const black = k.dataset.b !== undefined, i = black ? +k.dataset.b : +k.dataset.i;
    clearTimeout(s.sayT);
    play(midi(i) + (black ? 1 : 0)); k.classList.add('down'); s.held.set(e.pointerId, k);
    const right = !black && i % 7 === s.tune[s.at] % 7;
    if (right) {
      floatNote(s, k); s.at++;
      if (s.at === s.tune.length) { s.turn = false; s.lit = false; clearLit(s); drawStrip(s, s.at); s.next(); return; }
      next(s); return;
    }
    s.tries++; k.classList.remove('no'); void k.offsetWidth; k.classList.add('no');
    if (!s.lv.monkey) { s.hush = Date.now() + 500; return; }   // the lit key is still lit
    s.misses++; s.turn = false; setTimeout(() => { if (st === s) show(s, LINES.oops); }, 650);
  }
  async function cheer(s, end) {
    await sleep(650); if (st !== s) return;
    if (s.monkey) { s.monkey.classList.remove('hit'); s.monkey.classList.add('yay'); }
    for (const [n, k] of s.tune.entries()) { play(midi(s.base + k), 0.8); down(s, s.base + k, 260); drawStrip(s, s.lv.notes, n); floatNote(s, key(s, s.base + k) || s.keys); await sleep(300); if (st !== s) return; }
    drawStrip(s, s.lv.notes);
    if (end) { s.o.sfx('home'); s.o.burst(s.strip); setTimeout(() => st === s && s.o.burst(s.strip), 600); }
    await spoken(s.o.say(end ? LINES.done : pick([LINES.yes, LINES.good, LINES.wow])), end ? 1900 : 900, end ? 3000 : 2000); if (st !== s) return;
    if (s.monkey) s.monkey.classList.remove('yay');
    s.tune = null; drawStrip(s);
  }
  // nobody has touched it for a while: say the letter again, or the monkey plays it again (twice at most, then the keys light up)
  function idle(s) {
    if (st !== s || !s.turn || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now();
    if (!s.lv.monkey || s.misses >= 2) { if (s.o.letters !== false) s.o.say(LINES[WHITE[s.tune[s.at] % 7]]); return; }
    s.misses++; show(s, LINES.oops);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.idle); clearTimeout(s.sizeT); clearTimeout(s.sayT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.Piano = { start, stop, play, LINES, LEVELS, _st: () => st };
})();
