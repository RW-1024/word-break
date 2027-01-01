/* Piano: big piano keys with their letters on, and the openings of well-known tunes to play.
   Three levels (LEVELS): 1 easy, the tune one note at a time, its key lit up (and its letter said, if that's on); 2 medium,
   some notes have a second one under them, two keys lit up at a time; 3 hard, most notes do, and some tunes go on for longer.
   The child plays at their own pace. Then the tune is played back in its real rhythm, and its name is shown and said.
   Every key press sounds the moment it lands, whatever else is going on, and rings on over the others. The two keys of
   a harmony can go down together or one after the other: the first stays marked until the second is played.
   A wrong key still sounds, and the right ones stay lit. A right letter counts in either octave.
   The keys are real notes (made here, no sound files), and the tunes (TUNES) only use the white ones.
   LINES are the words it says, the names of the tunes too; each can be recorded on the Words tab (phrases), and the recording is used.
   Piano.start({ root, level, tunes, octaves (1, 2 or 0 = whatever fits), letters, safe (use the backup sound), quiet() to stop the voice, say(text), sfx(kind), burst(el),
     onDone({ tries, tunes: [their names] }) })       Piano.stop() */
(() => {
  const LEVELS = { 1: {}, 2: { two: true }, 3: { two: true, hard: true } };
  const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], SEMI = [0, 2, 4, 5, 7, 9, 11], BLACK = { 0: 'C♯', 1: 'D♯', 3: 'F♯', 4: 'G♯', 5: 'A♯' };
  const COL = ['#e53935', '#f57c00', '#e0ac00', '#43a047', '#00a0b0', '#3f51b5', '#8e24aa'];
  /* The tunes: nursery rhymes, folk tunes and old classical ones, all out of copyright. No words, only notes.
     notes  the letters, from the C at the bottom to the c at the top (one octave, so they fit a small screen)
     under  the note that sounds right under each one: a capital from the medium level, a small letter only on hard, a dot for none
     beats  how long each note lasts, and beat: how many milliseconds one beat is
     short  how many of the notes the easy and medium levels play (left out: all of them)
     Most are in C. Old MacDonald, Incy Wincy and William Tell are in F, and the two dramatic ones in D minor, to stay on these keys. */
  const TUNES = [
    { name: 'Twinkle, Twinkle, Little Star', beat: 520,
      notes: 'C C G G A A G',
      under: 'e e E E f f E',
      beats: '1 1 1 1 1 1 2' },
    { name: 'Baa Baa Black Sheep', beat: 500,
      notes: 'C C G G A  B  c  A  G',
      under: 'e e E E f  g  A  f  E',
      beats: '1 1 1 1 .5 .5 .5 .5 2' },
    { name: 'Mary Had a Little Lamb', beat: 430, short: 7,
      notes: 'E D C D E E E D D D E G G',
      under: 'C b . b C C C b b b c e e',
      beats: '1 1 1 1 1 1 2 1 1 2 1 1 2' },
    { name: 'Frère Jacques', beat: 470,
      notes: 'C D E C C D E C E F G',
      under: 'e b C e e b C e C D E',
      beats: '1 1 1 1 1 1 1 1 1 1 2' },
    { name: 'London Bridge', beat: 430, short: 7,
      notes: 'G   A  G F E F G D E F E F G',
      under: 'E   f  E d C d E b c d c d e',
      beats: '1.5 .5 1 1 1 1 2 1 1 2 1 1 2' },
    { name: 'Row, Row, Row Your Boat', beat: 230,
      notes: 'C C C D E E D E F G',
      under: 'e e e . C C b C d E',
      beats: '3 3 2 1 3 2 1 2 1 6' },
    { name: 'Old MacDonald Had a Farm', beat: 400,
      notes: 'F F F C D D C A A G G F',
      under: 'C c c a f f a F F E E C',
      beats: '1 1 1 1 1 1 2 1 1 1 1 4' },
    { name: 'Incy Wincy Spider', beat: 210, short: 7,
      notes: 'C F F F G A A A G F G A F',
      under: '. C c c E F F f e c e f c',
      beats: '1 2 1 2 1 3 2 1 2 1 2 1 3' },
    { name: 'Au Clair de la Lune', beat: 450,
      notes: 'C C C D E D C E D D C',
      under: 'e e E b C B E C b b E',
      beats: '1 1 1 1 2 2 1 1 1 1 4' },
    { name: 'Jingle Bells', beat: 330,
      notes: 'E E E E E E E G C   D  E',
      under: 'c c C c c C C E e   .  C',
      beats: '1 1 2 1 1 2 1 1 1.5 .5 4' },
    { name: 'When the Saints Go Marching In', beat: 330,
      notes: 'C E F G C E F G',
      under: 'e C d E e C d E',
      beats: '1 1 1 5 1 1 1 4' },
    { name: 'Ode to Joy', beat: 430,
      notes: 'E E F G G F E D C C D E',
      under: 'C c d E E d C b e e b C',
      beats: '1 1 1 1 1 1 1 1 1 1 1 1' },
    { name: 'Brahms\' Lullaby', beat: 700,
      notes: 'E  E  G   E  E G E  G  c B   A  A G',
      under: 'c  c  E   c  c E c  e  A g   f  f E',
      beats: '.5 .5 1.5 .5 1 2 .5 .5 1 1.5 .5 1 2' },
    { name: 'Beethoven\'s Fifth', beat: 210,
      notes: 'A A A F G G G E',
      under: 'f f F D e e E a',
      beats: '1 1 1 5 1 1 1 6' },
    { name: 'In the Hall of the Mountain King', beat: 310,
      notes: 'D E F G A F A',
      under: '. . D e F D F',
      beats: '1 1 1 1 1 1 2' },
    { name: 'William Tell', beat: 130,
      notes: 'C C C C C C C C F G A',
      under: 'a a A a a A a a C E F',
      beats: '1 1 2 1 1 2 1 1 2 2 4' },
    { name: 'The Can-Can', beat: 360, short: 7,
      notes: 'C D  F  E  D  G G G  A  E  F  D D',
      under: 'e b  D  c  b  E E e  f  c  d  b b',
      beats: '2 .5 .5 .5 .5 1 1 .5 .5 .5 .5 1 1' },
  ];
  const nameLine = t => t.name + '!';
  const LINES = { start: 'Piano!', done: 'You did it!', C: 'C!', D: 'D!', E: 'E!', F: 'F!', G: 'G!', A: 'A!', B: 'B!', ...Object.fromEntries(TUNES.map(t => [t.name, nameLine(t)])) };
  const TOP = 44, IDLE = 9000;
  const CSS = `
  .pn { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(#2b3a67, #56508f 60%, #7a5aa0); touch-action: none; user-select: none; -webkit-user-select: none; font-family: inherit; }
  .pn .strip { position: absolute; left: 0; right: 0; top: ${TOP + 16}px; display: flex; justify-content: center; gap: var(--gap); pointer-events: none; }
  .pn .step { display: flex; flex-direction: column; gap: 8px; }
  .pn .dot { width: var(--d); height: var(--d); border-radius: 50%; box-sizing: border-box; border: 4px dashed rgba(255,255,255,.6); color: #fff; font-weight: 800; font-size: calc(var(--d) * .56); line-height: calc(var(--d) - 8px); text-align: center; transition: transform .2s; }
  .pn .dot.show { border: 4px solid #fff; background: var(--c); }
  .pn .dot.faint { opacity: .55; }
  .pn .dot.now { transform: scale(1.18); box-shadow: 0 0 0 6px rgba(255,241,118,.8); opacity: 1; }
  .pn .step .dot + .dot.now, .pn .step .dot.now:not(:last-child) { transform: scale(1.06); }
  .pn .strip.hooray .step { animation: pnWave .6s ease-in-out calc(var(--n) * 70ms) 2; }
  @keyframes pnWave { 50% { transform: translateY(-16px); } }
  .pn .name { position: absolute; left: 0; right: 0; padding: 0 12px; text-align: center; color: #fff; font-weight: 800; font-size: min(5vw, 6.4vh, 54px); line-height: 1.15; text-shadow: 0 3px 0 rgba(0,0,0,.3); pointer-events: none; animation: pnName .5s cubic-bezier(.3,1.6,.6,1) both; }
  @keyframes pnName { from { transform: scale(.3); opacity: 0; } }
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
  .pn .w.lit { background: #ffee58; animation: pnLit .9s ease-in-out infinite; }
  @keyframes pnLit { 0%, 100% { background: #fffde7; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 4px #ffeb3b inset; } 50% { background: #ffee58; box-shadow: 0 7px 0 #b9b9c6, 0 0 0 9px #ffc107 inset; } }
  .pn .w.lit span { animation: pnHop .9s ease-in-out infinite; }
  @keyframes pnHop { 50% { transform: translateY(-14px) scale(1.12); } }
  .pn .key.no { animation: pnNo .35s; }
  @keyframes pnNo { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .pn .note { position: absolute; z-index: 6; pointer-events: none; font-size: 40px; color: #fff; animation: pnNote 1.1s ease-out forwards; }
  @keyframes pnNote { to { transform: translate(var(--x), -130px) rotate(14deg); opacity: 0; } }
  `;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  let st = null;

  /* ---------- the sound: a struck string, a few overtones that die away faster the higher they are ---------- */
  const LEN = 2.3, PARTS = [[1, 1, 2.2], [2, .5, 1.5], [3, .26, 1.0], [4, .15, .7], [5, .08, .5], [6, .05, .35]];
  function string(midi) {
    const f = 440 * Math.pow(2, (midi - 69) / 12), parts = PARTS.map(([n, a, len]) => [2 * Math.PI * f * n * Math.sqrt(1 + 0.0004 * n * n), a, len]);   // real strings are a touch sharp higher up
    return t => {
      let v = 0;
      for (const [w, a, len] of parts) if (t < len) { const early = len * 0.22; v += Math.sin(w * t) * a * (t < early ? Math.pow(0.35, t / early) : 0.35 * Math.pow(0.0015, (t - early) / (len - early))); }
      return v * 0.4 * Math.min(1, t / 0.005);
    };
  }
  // each press sounds at once and rings on over the others; safe: the slower backup way, for a tablet that keeps the quick one silent
  let safe = false;
  const sound = m => ['piano' + m, LEN, string(m)];
  const play = (m, vol = 1, backup = safe) => backup ? playMade(...sound(m), vol) : playNow(...sound(m), vol) ? 'played' : 'The tablet is not letting sound start just now.';   // audio.js. Never the backup by itself: it freezes an iPad
  const ready = m => (safe ? readyMade : readyNow)(...sound(m));

  /* ---------- choosing tunes ---------- */
  // one tune's notes at this level, as white keys counted from C: [{ k, under (null for none), beats }]
  function notesOf(t, lv) {
    const row = text => text.trim().split(/\s+/), under = row(t.under), beats = row(t.beats), whole = lv.hard || !t.short;
    return row(t.notes).slice(0, whole ? undefined : t.short).map((n, i) => {
      const u = under[i], on = lv.two && u !== '.' && (lv.hard || u < 'a');
      return { k: n === 'c' ? 7 : WHITE.indexOf(n), under: on ? WHITE.indexOf(u.toUpperCase()) : null, beats: +beats[i] };
    });
  }
  // the keys for each note, the tune's own last: with two octaves a harmony tune goes in the top one, to leave room under it.
  // The other note is the nearest one below, or left out if the keyboard doesn't go that low.
  function steps(s, tune = s.tune, high = s.lv.two || s.high) {
    const notes = notesOf(tune, s.lv), up = high && s.oct > 1 && notes.every(n => n.k < 7) ? 7 : 0;
    return notes.map(n => {
      const k = up + n.k; if (n.under === null) return [k];
      let u = n.under + 7; while (u >= k) u -= 7;
      return u < 0 ? [k] : [u, k];
    });
  }
  // on one octave some tunes are too low to have much under them: those are left for the easy level
  const enoughPairs = (s, t) => { if (!s.lv.two) return true; const all = steps(s, t), pairs = all.filter(ks => ks.length > 1).length; return s.lv.hard ? pairs >= all.length * 0.4 : pairs >= 3; };
  // n different tunes, the ones played lately only if there aren't enough others
  const recent = [], REMEMBER = 8;
  function chooseTunes(s, n) {
    const pool = TUNES.filter(t => enoughPairs(s, t)).map(t => [recent.includes(t.name) ? 1 : 0, Math.random(), t]);
    return pool.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map(x => x[2]);
  }

  async function start(o) {
    stop(); safe = !!o.safe;
    if (!document.getElementById('pnCss')) { const c = document.createElement('style'); c.id = 'pnCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lv = LEVELS[o.level] || LEVELS[1], wrap = document.createElement('div'); wrap.className = 'pn'; o.root.appendChild(wrap);
    wrap.innerHTML = `<div class="strip"></div><div class="case"><div class="keys"></div></div>`;
    const s = st = { o, lv, wrap, keys: wrap.querySelector('.keys'), strip: wrap.querySelector('.strip'), turn: false, at: 0, tries: 1, last: Date.now(), got: [] };
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) layout(s); }, 120); };
    addEventListener('resize', s.onSize);
    s.keys.addEventListener('pointerdown', e => press(s, e));
    for (const ev of ['pointerup', 'pointercancel']) wrap.addEventListener(ev, e => { const k = s.held && s.held.get(e.pointerId); if (k) { k.classList.remove('down'); s.held.delete(e.pointerId); } });
    s.held = new Map();
    layout(s);
    const tunes = chooseTunes(s, Math.max(1, +o.tunes || 3)), begin = t => { s.tune = t; s.high = Math.random() < 0.5; s.steps = steps(s); s.at = 0; s.got = []; };
    begin(tunes[0]); drawStrip(s);
    await spoken(o.say(LINES.start), 900, 2000); if (st !== s) return;
    [...s.keys.querySelectorAll('.key')].forEach((k, n) => setTimeout(() => st === s && ready(noteOf(k)), n * 25));   // the notes made ahead, so they sound at once
    s.idle = setInterval(() => idle(s), 500);
    for (const [i, t] of tunes.entries()) {
      if (i) begin(t);
      recent.push(t.name); if (recent.length > REMEMBER) recent.shift();
      await new Promise(done => { s.next = done; s.turn = true; s.last = Date.now(); next(s, true); });
      if (st !== s) return;
      await playBack(s); if (st !== s) return;
      await cheer(s, i === tunes.length - 1); if (st !== s) return;
    }
    const r = { tries: s.tries, tunes: tunes.map(t => t.name) }; stop(); o.onDone(r);
  }

  /* ---------- the keyboard: two octaves if the keys are still big enough for small fingers, otherwise one and a C ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const want = +s.o.octaves || (W / 14 >= 78 ? 2 : 1), n = want === 2 ? 14 : 8; s.oct = want;
    if (s.tune) { s.steps = steps(s); s.got = []; }
    const kh = Math.round(Math.min((H - TOP) * 0.62, W / n * 5.2)), kw = (W - 20) / n;
    s.wrap.querySelector('.case').style.height = kh + 'px';
    s.wrap.style.setProperty('--s', Math.min(64, kw * 0.7) + 'px'); s.wrap.style.setProperty('--bs', Math.min(20, kw * 0.2) + 'px');
    s.stage = H - kh;
    let h = '';
    for (let i = 0; i < n; i++) h += `<div class="key w" data-i="${i}" style="left:${(i * kw).toFixed(1)}px;width:${kw.toFixed(1)}px;--c:${COL[i % 7]}"><span>${WHITE[i % 7]}</span></div>`;
    for (let i = 0; i < n - 1; i++) if (BLACK[i % 7]) h += `<div class="key b" data-b="${i}" style="left:${((i + 1) * kw - kw * 0.29).toFixed(1)}px;width:${(kw * 0.58).toFixed(1)}px"><span>${BLACK[i % 7]}</span></div>`;
    s.keys.innerHTML = h; s.kw = kw; s.held && s.held.clear();
    if (s.turn) light(s);
    if (s.tune) drawStrip(s, s.at, s.turn ? s.at : -1);
  }
  const key = (s, i) => s.keys.querySelector(`[data-i="${i}"]`);
  const noteOf = k => k.dataset.b !== undefined ? midi(+k.dataset.b) + 1 : midi(+k.dataset.i);
  const midi = i => 60 + 12 * Math.floor(i / 7) + SEMI[i % 7];
  function floatNote(s, el) {
    const r = el.getBoundingClientRect(), w = s.wrap.getBoundingClientRect(), d = document.createElement('div'); d.className = 'note'; d.textContent = pick(['♪', '♫', '♩']);
    d.style.left = r.left - w.left + r.width / 2 - 14 + 'px'; d.style.top = s.stage - 20 + 'px'; d.style.setProperty('--x', (Math.random() * 60 - 30).toFixed(0) + 'px');
    s.wrap.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  // the row of circles, one for each note of the tune (the one to play with it is underneath), as big as fits. done: how many are played
  function drawStrip(s, done = 0, now = -1) {
    const W = s.wrap.clientWidth, n = s.steps.length, gap = W / n > 75 ? 12 : 7;
    s.wrap.style.setProperty('--gap', gap + 'px');
    s.wrap.style.setProperty('--d', Math.floor(Math.min(120, (s.stage - TOP) * (s.lv.two ? 0.28 : 0.6), (W - 32 - gap * (n - 1)) / n)) + 'px');
    s.strip.innerHTML = s.steps.map((ks, i) => `<div class="step" style="--n:${i}">${ks.slice().reverse().map(k =>
      `<div class="dot show${i >= done ? ' faint' : ''}${i === now ? ' now' : ''}" style="--c:${COL[k % 7]}">${WHITE[k % 7]}</div>`).join('')}</div>`).join('');
  }
  function down(s, i, ms) { const k = key(s, i); if (!k) return; k.classList.add('down'); setTimeout(() => k.classList.remove('down'), ms); }

  /* ---------- playing ---------- */
  // the keys still to play in this step light up; one of the two already played stays green
  function light(s) {
    s.keys.querySelectorAll('.lit, .got, .no').forEach(k => k.classList.remove('lit', 'got', 'no'));   // a key's wobble from a wrong press would hide its yellow
    if (s.turn) for (const i of s.steps[s.at]) { const k = key(s, i); if (k) k.classList.add(s.got.includes(i % 7) ? 'got' : 'lit'); }
  }
  const letter = s => { if (!s.lv.two && s.o.letters) s.o.say(LINES[WHITE[s.steps[s.at][0] % 7]]); };
  function next(s, first) {
    drawStrip(s, s.at, s.at); light(s);
    clearTimeout(s.sayT); s.sayT = setTimeout(() => { if (st === s && s.turn) letter(s); }, first ? 250 : 500);
  }
  function press(s, e) {
    if (st !== s) return;
    const k = e.target.closest('.key'); if (!k) return;
    play(noteOf(k));   // first of all, and always
    e.preventDefault(); s.last = Date.now(); k.classList.add('down'); s.held.set(e.pointerId, k); floatNote(s, k);
    clearTimeout(s.sayT); if (s.o.quiet) s.o.quiet();   // the note, not the voice
    if (!s.turn) return;
    const black = k.dataset.b !== undefined, i = black ? +k.dataset.b : +k.dataset.i, want = s.steps[s.at];
    if (!black && s.got.includes(i % 7)) return;   // the one they've already played
    if (black || !want.some(w => w % 7 === i % 7)) { s.tries++; k.classList.remove('no'); void k.offsetWidth; k.classList.add('no'); return; }   // what's lit stays lit
    s.got.push(i % 7);
    if (s.got.length < want.length) { light(s); return; }
    s.got = []; s.at++;
    if (s.at === s.steps.length) { s.turn = false; light(s); drawStrip(s, s.at); s.next(); return; }
    next(s);
  }
  // the tune as it really goes: each note for its own length, a little louder than the one under it, the keys and circles lighting along
  async function playBack(s) {
    await sleep(900); if (st !== s) return;
    const notes = notesOf(s.tune, s.lv); let due = performance.now();   // counted from the start, so a slow moment doesn't drag the rest
    for (const [n, note] of notes.entries()) {
      const ms = note.beats * s.tune.beat, ks = s.steps[n];
      for (const k of ks) { play(midi(k), k === ks[ks.length - 1] ? 0.9 : 0.5); down(s, k, Math.min(700, ms * 0.75)); }
      floatNote(s, key(s, ks[ks.length - 1]) || s.keys); drawStrip(s, notes.length, n);
      due += ms; await sleep(Math.max(0, due - performance.now())); if (st !== s) return;
    }
    drawStrip(s, notes.length);
  }
  // then its name, with the circles dancing; more of a party after the last one
  async function cheer(s, end) {
    const name = document.createElement('div'); name.className = 'name'; name.textContent = s.tune.name; name.style.bottom = s.wrap.clientHeight - s.stage + 10 + 'px'; s.wrap.appendChild(name);
    s.strip.classList.add('hooray'); s.o.burst(s.strip);
    await spoken(s.o.say(nameLine(s.tune)), 1900, 3500); if (st !== s) return;
    if (end) {
      s.o.sfx('home'); s.o.burst(s.strip); setTimeout(() => st === s && s.o.burst(s.strip), 600);
      await spoken(s.o.say(LINES.done), 1900, 3000); if (st !== s) return;
    }
    name.remove(); s.strip.classList.remove('hooray');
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
  window.Piano = { start, stop, play, LINES, LEVELS, TUNES, _st: () => st };
})();
