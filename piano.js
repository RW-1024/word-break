/* Piano: big piano keys with their letters on, and short tunes to play.
   Three levels (LEVELS): 1 easy, three notes one after another, its key lit up (and its letter said, if that's on); 2 medium, three
   harmonies one after another, two keys lit up at a time; 3 hard, five harmonies.
   The two keys of a harmony can go down together or one after the other: the first stays marked until the second is
   played, and if they were far apart both sound again together, so the harmony is always heard. They're always a
   third apart (C and E, D and F ...), close enough for one hand.
   A wrong key still sounds, and the right ones stay lit. A right letter counts in either octave.
   The keys are real notes (made here, no sound files), and the tunes only use the white ones: bits of nursery
   rhymes, and made-up ones that move in small steps.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Piano.start({ root, level, tunes, octaves (1, 2 or 0 = whatever fits), letters, quiet() to stop the voice, say(text), sfx(kind), burst(el),
     onDone({ tries }) })       Piano.stop() */
(() => {
  const LINES = { start: 'Piano!', yes: 'Yes!', good: 'Good!', wow: 'Wow!', done: 'You did it!', C: 'C!', D: 'D!', E: 'E!', F: 'F!', G: 'G!', A: 'A!', B: 'B!' };
  const LEVELS = { 1: { notes: 3 }, 2: { notes: 3, two: true }, 3: { notes: 5, two: true } };
  const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], SEMI = [0, 2, 4, 5, 7, 9, 11], BLACK = { 0: 'C♯', 1: 'D♯', 3: 'F♯', 4: 'G♯', 5: 'A♯' };
  const COL = ['#e53935', '#f57c00', '#e0ac00', '#43a047', '#00a0b0', '#3f51b5', '#8e24aa'];
  // white keys counted from C
  const KNOWN = { 3: [[2, 1, 0], [0, 1, 2], [0, 2, 4], [4, 2, 0], [4, 5, 4], [2, 3, 4], [4, 4, 5], [4, 3, 2]], 5: [[2, 1, 0, 1, 2], [0, 0, 4, 4, 5], [2, 2, 3, 4, 4], [0, 0, 0, 1, 2], [4, 5, 4, 3, 2], [0, 1, 2, 0, 0], [0, 2, 4, 2, 0], [4, 4, 5, 4, 2]] };
  const TOP = 44, IDLE = 9000;
  const CSS = `
  .pn { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(#2b3a67, #56508f 60%, #7a5aa0); touch-action: none; user-select: none; -webkit-user-select: none; font-family: inherit; }
  .pn .strip { position: absolute; left: 0; right: 0; top: ${TOP + 16}px; display: flex; justify-content: center; gap: 14px; pointer-events: none; }
  .pn .step { display: flex; flex-direction: column; gap: 8px; }
  .pn .dot { width: var(--d); height: var(--d); border-radius: 50%; box-sizing: border-box; border: 4px dashed rgba(255,255,255,.6); color: #fff; font-weight: 800; font-size: calc(var(--d) * .56); line-height: calc(var(--d) - 8px); text-align: center; transition: transform .2s; }
  .pn .dot.show { border: 4px solid #fff; background: var(--c); }
  .pn .dot.faint { opacity: .55; }
  .pn .dot.now { transform: scale(1.18); box-shadow: 0 0 0 6px rgba(255,241,118,.8); opacity: 1; }
  .pn .step .dot + .dot.now, .pn .step .dot.now:not(:last-child) { transform: scale(1.06); }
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
  .pn .w.got { background: #a5d6a7; }
  .pn .w.lit { animation: pnLit .9s ease-in-out infinite; }
  @keyframes pnLit { 0%, 100% { background: #fffde7; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 4px #ffeb3b inset; } 50% { background: #ffee58; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 9px #ffc107 inset; } }
  .pn .w.lit span { animation: pnHop .9s ease-in-out infinite; }
  @keyframes pnHop { 50% { transform: translateY(-14px) scale(1.12); } }
  .pn .key.no { animation: pnNo .35s; }
  @keyframes pnNo { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .pn .note { position: absolute; z-index: 6; pointer-events: none; font-size: 40px; color: #fff; animation: pnNote 1.1s ease-out forwards; }
  @keyframes pnNote { to { transform: translate(var(--x), -130px) rotate(14deg); opacity: 0; } }
  `;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
  let st = null, ac = null, out = null;

  /* ---------- the sound: a struck string, a few overtones that die away faster the higher they are ---------- */
  function play(midi, vol = 1) {
    try {
      const live = liveAudio();   // audio.js: a new one if the tablet has dropped the old
      if (live !== ac) { ac = live; out = ac.createDynamicsCompressor(); out.connect(ac.destination); }
      const t = ac.currentTime + 0.005, f = 440 * Math.pow(2, (midi - 69) / 12), g = ac.createGain(); g.gain.value = 0.6 * vol; g.connect(out);
      [[1, 1, 2.2], [2, .5, 1.5], [3, .26, 1.0], [4, .15, .7], [5, .08, .5], [6, .05, .35]].forEach(([n, a, len]) => {
        const o = ac.createOscillator(), e = ac.createGain();
        o.frequency.value = f * n * Math.sqrt(1 + 0.0004 * n * n);   // real strings are a touch sharp higher up
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(a * 0.35, t + len * 0.22); e.gain.exponentialRampToValueAtTime(0.0005, t + len);
        o.connect(e); e.connect(g); o.start(t); o.stop(t + len + 0.05);
        if (n === 1) o.onended = () => g.disconnect();
      });
    } catch (err) { console.warn('piano sound', err); }
  }

  // a tune: half the time a bit of a nursery rhyme, otherwise small steps that start on C, E or G and don't stay put
  function tune(n, last) {
    for (let k = 0; k < 20; k++) {
      let t;
      if (Math.random() < 0.5) t = pick(KNOWN[n]);
      else { t = [pick([0, 2, 4])]; while (t.length < n) { const next = t[t.length - 1] + pick([-2, -1, -1, 1, 1, 2]); if (next >= 0 && next <= 5) t.push(next); } }
      if (!last.includes(t.join())) { last.push(t.join()); return t; }
    }
    return KNOWN[n][0];
  }

  // the keys for each step: one, or two a third apart. With two octaves the tune is on top, as it's usually sung, and the
  // other note goes under it (over it for the bottom C); with one octave the other note goes over it.
  function steps(s) {
    const up = s.lv.two && s.oct > 1 ? 7 : s.oct > 1 ? s.base : 0;
    return s.tune.map(k => !s.lv.two ? [up + k] : up && k ? [up + k - 2, up + k] : [up + k, up + k + 2]);
  }

  async function start(o) {
    stop();
    if (!document.getElementById('pnCss')) { const c = document.createElement('style'); c.id = 'pnCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lv = LEVELS[o.level] || LEVELS[1], wrap = document.createElement('div'); wrap.className = 'pn'; o.root.appendChild(wrap);
    wrap.innerHTML = `<div class="strip"></div><div class="case"><div class="keys"></div></div>`;
    const s = st = { o, lv, wrap, keys: wrap.querySelector('.keys'), strip: wrap.querySelector('.strip'), turn: false, at: 0, tries: 1, last: Date.now(), used: [], got: [] };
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
      s.tune = tune(lv.notes, s.used); s.base = s.oct > 1 && Math.random() < 0.5 ? 7 : 0; s.steps = steps(s);
      await new Promise(done => { s.next = done; s.at = 0; s.got = []; s.turn = true; s.last = Date.now(); next(s, true); });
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
    if (s.tune) { s.steps = steps(s); s.got = []; }
    const kh = Math.round(Math.min((H - TOP) * 0.62, W / n * 5.2)), kw = (W - 20) / n;
    s.wrap.querySelector('.case').style.height = kh + 'px';
    s.wrap.style.setProperty('--s', Math.min(64, kw * 0.7) + 'px'); s.wrap.style.setProperty('--bs', Math.min(20, kw * 0.2) + 'px');
    s.stage = H - kh;
    s.wrap.style.setProperty('--d', Math.round(Math.max(38, Math.min(120, (s.stage - TOP) * (s.lv.two ? 0.33 : 0.6), W / (s.lv.notes + 2)))) + 'px');
    let h = '';
    for (let i = 0; i < n; i++) h += `<div class="key w" data-i="${i}" style="left:${(i * kw).toFixed(1)}px;width:${kw.toFixed(1)}px;--c:${COL[i % 7]}"><span>${WHITE[i % 7]}</span></div>`;
    for (let i = 0; i < n - 1; i++) if (BLACK[i % 7]) h += `<div class="key b" data-b="${i}" style="left:${((i + 1) * kw - kw * 0.29).toFixed(1)}px;width:${(kw * 0.58).toFixed(1)}px"><span>${BLACK[i % 7]}</span></div>`;
    s.keys.innerHTML = h; s.kw = kw; s.held && s.held.clear();
    if (s.turn) { light(s); drawStrip(s, s.at, s.at); };
  }
  const key = (s, i) => s.keys.querySelector(`[data-i="${i}"]`);
  const midi = i => 60 + 12 * Math.floor(i / 7) + SEMI[i % 7];
  function floatNote(s, el) {
    const r = el.getBoundingClientRect(), w = s.wrap.getBoundingClientRect(), d = document.createElement('div'); d.className = 'note'; d.textContent = pick(['♪', '♫', '♩']);
    d.style.left = r.left - w.left + r.width / 2 - 14 + 'px'; d.style.top = s.stage - 20 + 'px'; d.style.setProperty('--x', (Math.random() * 60 - 30).toFixed(0) + 'px');
    s.wrap.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  // the row of circles, one for each note (two together for a harmony, the higher on top). done: how many are played
  function drawStrip(s, done = 0, now = -1) {
    s.strip.innerHTML = Array.from({ length: s.lv.notes }, (_, i) => `<div class="step">${(s.tune ? s.steps[i] : s.lv.two ? [null, null] : [null]).slice().reverse().map(k =>
      k === null ? '<div class="dot"></div>' : `<div class="dot show${i >= done ? ' faint' : ''}${i === now ? ' now' : ''}" style="--c:${COL[k % 7]}">${WHITE[k % 7]}</div>`).join('')}</div>`).join('');
  }
  function down(s, i, ms) { const k = key(s, i); if (!k) return; k.classList.add('down'); setTimeout(() => k.classList.remove('down'), ms); }

  /* ---------- playing ---------- */
  // the keys still to play in this step light up; one of the two already played stays green
  function light(s) {
    s.keys.querySelectorAll('.lit, .got').forEach(k => k.classList.remove('lit', 'got'));
    if (s.turn) for (const i of s.steps[s.at]) { const k = key(s, i); if (k) k.classList.add(s.got.includes(i % 7) ? 'got' : 'lit'); }
  }
  const letter = s => { if (!s.lv.two && s.o.letters) s.o.say(LINES[WHITE[s.steps[s.at][0] % 7]]); };
  function next(s, first) {
    drawStrip(s, s.at, s.at); light(s);
    clearTimeout(s.sayT); s.sayT = setTimeout(() => { if (st === s && s.turn) letter(s); }, first ? 250 : 500);
  }
  function press(s, e) {
    if (st !== s) return;
    e.preventDefault(); s.last = Date.now();
    const k = e.target.closest('.key'); if (!k || !s.turn || Date.now() < (s.hush || 0)) return;
    const black = k.dataset.b !== undefined, i = black ? +k.dataset.b : +k.dataset.i, want = s.steps[s.at];
    clearTimeout(s.sayT); if (s.o.quiet) s.o.quiet();   // the note, not the voice
    play(midi(i) + (black ? 1 : 0)); k.classList.add('down'); s.held.set(e.pointerId, k);
    if (!black && s.got.includes(i % 7)) return;   // the one they've already played
    if (black || !want.some(w => w % 7 === i % 7)) { s.tries++; k.classList.remove('no'); void k.offsetWidth; k.classList.add('no'); s.hush = Date.now() + 500; return; }   // what's lit stays lit
    floatNote(s, k); s.got.push(i % 7);
    if (s.got.length < want.length) { s.gotAt = Date.now(); light(s); return; }
    const apart = want.length > 1 && Date.now() - s.gotAt > 250;
    if (apart) { s.hush = Date.now() + 550; setTimeout(() => { if (st === s) want.forEach(w => { play(midi(w), 0.8); down(s, w, 350); }); }, 250); }   // both together, to hear the harmony
    s.got = []; s.at++;
    if (s.at === s.steps.length) { s.turn = false; light(s); drawStrip(s, s.at); setTimeout(s.next, apart ? 700 : 0); return; }
    if (!apart) { next(s); return; }
    s.turn = false; light(s); drawStrip(s, s.at);
    setTimeout(() => { if (st === s) { s.turn = true; next(s); } }, 550);
  }
  async function cheer(s, end) {
    await sleep(650); if (st !== s) return;
    for (const [n, ks] of s.steps.entries()) { for (const k of ks) { play(midi(k), 0.8); down(s, k, 260); floatNote(s, key(s, k) || s.keys); } drawStrip(s, s.lv.notes, n); await sleep(s.lv.two ? 420 : 300); if (st !== s) return; }
    drawStrip(s, s.lv.notes);
    if (end) { s.o.sfx('home'); s.o.burst(s.strip); setTimeout(() => st === s && s.o.burst(s.strip), 600); }
    await spoken(s.o.say(end ? LINES.done : pick([LINES.yes, LINES.good, LINES.wow])), end ? 1900 : 900, end ? 3000 : 2000); if (st !== s) return;
    s.tune = null; drawStrip(s);
  }
  // nobody has touched it for a while: the letter is said again, or the harmony is played
  function idle(s) {
    if (st !== s || !s.turn || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now();
    if (s.lv.two) s.steps[s.at].forEach(k => play(midi(k), 0.6)); else letter(s);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.idle); clearTimeout(s.sizeT); clearTimeout(s.sayT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.Piano = { start, stop, play, LINES, LEVELS, _st: () => st };
})();
