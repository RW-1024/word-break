/* Draw the number / Draw the letter: one big number or letter at a time, in up to three levels. One game goes
   through every level that's ticked, easiest first:
   1 Slide: each stroke is a coloured track with a numbered knob at its start; they slide the knob along the
     track (it stays on the track), stroke 1 then stroke 2.
   2 Draw on the guide: the coloured strokes sit inside a grey border; they draw freely. Done when most of each
     coloured stroke is covered and most of the drawing is inside the grey border. Order doesn't matter.
   3 Draw on the colours: no grey border; most of the drawing has to be on the coloured strokes.
   Before the first level it can draw the strokes for them in order, each in its own colour.
   window.DrawIt.start({ root, glyph, levels: [1, 2, 3], showStart, showDemo, neat: 'easy'|'normal', say(text),
     sfx(kind), onDone({ tries }) })  ·  window.DrawIt.stop() */
(function () {
  const COLS = ['#1e88e5', '#fb8c00', '#e91e63', '#43a047'];
  const NEAT = { easy: { cover: 0.7, inside: 0.7 }, normal: { cover: 0.82, inside: 0.82 } };
  const NS = 'http://www.w3.org/2000/svg';
  const CSS = `
  .dw { position: absolute; inset: 0; background: #0c1424; display: grid; place-items: center; touch-action: none; user-select: none; }
  .dw svg { height: 86vh; width: min(86vh * .74, 94vw); overflow: visible; touch-action: none; }
  .dw .guide { fill: none; stroke: rgba(255,255,255,.16); stroke-width: 26; stroke-linecap: round; stroke-linejoin: round; }
  .dw .lv3 .guide { stroke: transparent; }
  .dw .track { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; opacity: .55; }
  .dw .lv3 .track { stroke-width: 13; opacity: .7; }
  .dw .prog { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; }
  .dw .demo { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; }
  .dw .ink { fill: none; stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; stroke: #fff; opacity: .9; }
  .dw .start circle { stroke: #fff; stroke-width: 2.5; }
  .dw .start text, .dw .knob text { font: 800 9px system-ui, sans-serif; fill: #fff; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .dw .start .pulse, .dw .knob .pulse { animation: dwPulse 1.2s infinite ease-in-out; transform-box: fill-box; transform-origin: center; }
  .dw .knob circle { stroke: #fff; stroke-width: 3; }
  .dw .done .guide { stroke: rgba(120,220,140,.45); }
  .dw .again { position: absolute; right: 18px; bottom: 18px; width: 64px; height: 64px; border-radius: 50%; border: 0; background: rgba(255,255,255,.12); color: #fff; font-size: 30px; }
  .dw .lvl { position: absolute; left: 18px; bottom: 22px; display: flex; gap: 8px; }
  .dw .lvl i { width: 16px; height: 16px; border-radius: 50%; background: rgba(255,255,255,.15); }
  .dw .lvl i.on { background: #ffd54f; }
  @keyframes dwPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.3); } }`;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function start(o) {
    stop();
    if (!document.getElementById('dwCss')) { const s = document.createElement('style'); s.id = 'dwCss'; s.textContent = CSS; document.head.appendChild(s); }
    const strokes = (window.GLYPHS && GLYPHS.write[o.glyph]) || [];
    const levels = (o.levels && o.levels.length ? o.levels : [1]).slice().sort();
    o.root.innerHTML = `<div class="dw"><svg viewBox="0 0 100 140"><g class="gl">${strokes.map(d => `<path class="guide" d="${d}"/>`).join('')}</g>
      <g class="tracks"></g><g class="demos"></g><g class="inks"></g><g class="starts"></g></svg>
      <div class="lvl">${levels.map(() => '<i></i>').join('')}</div><button class="again" aria-label="Start again">↺</button></div>`;
    const svg = o.root.querySelector('svg');
    // points along each stroke, about every 2.5 units, to check against
    const per = [...o.root.querySelectorAll('.guide')].map(p => { const L = p.getTotalLength(), pts = []; for (let l = 0; l <= L; l += 2.5) { const q = p.getPointAtLength(l); pts.push([q.x, q.y]); } return pts; });
    st = { o, root: o.root, svg, strokes, per, levels, li: 0, inks: [], tries: 1, done: false, busy: true, timer: null, neat: NEAT[o.neat] || NEAT.easy };
    o.root.querySelector('.again').addEventListener('click', () => { if (!st.done) restart(st, false); });
    svg.addEventListener('pointerdown', e => down(st, e));
    begin(st);
    return st;
  }
  const lvl = s => s.levels[s.li];
  function paint(s) {
    const L = lvl(s), g = s.svg.querySelector('.tracks');
    s.svg.classList.remove('lv1', 'lv2', 'lv3'); s.svg.classList.add('lv' + L);
    s.root.querySelectorAll('.lvl i').forEach((x, i) => x.classList.toggle('on', i <= s.li));
    g.innerHTML = s.strokes.map((d, i) => `<path class="track" d="${d}" stroke="${COLS[i % COLS.length]}"/><path class="prog" data-i="${i}" d="${d}" stroke="${COLS[i % COLS.length]}" style="opacity:0"/>`).join('');
    s.svg.querySelector('.inks').innerHTML = ''; s.inks = [];
    starts(s, L === 1 ? false : s.o.showStart !== false);
    if (L === 1) { s.si = 0; s.cur = 0; knob(s); }
    else s.svg.querySelectorAll('.knob').forEach(k => k.remove());
  }
  function starts(s, show) {
    const g = s.svg.querySelector('.starts');
    g.innerHTML = !show ? '' : s.strokes.map((d, i) => {
      const q = s.per[i][0];
      return `<g class="start"><circle class="pulse" cx="${q[0]}" cy="${q[1]}" r="6.5" fill="${COLS[i % COLS.length]}"/>${s.strokes.length > 1 ? `<text x="${q[0]}" y="${q[1]}">${i + 1}</text>` : ''}</g>`;
    }).join('');
  }
  // level 1: the knob for the stroke being slid, and the coloured trail behind it
  function knob(s) {
    s.svg.querySelectorAll('.knob').forEach(k => k.remove());
    if (s.si >= s.strokes.length) return;
    const path = s.svg.querySelectorAll('.track')[s.si], q = path.getPointAtLength(s.cur);
    const k = el('g', { class: 'knob' });
    k.innerHTML = `<circle class="${s.cur ? '' : 'pulse'}" cx="${q.x}" cy="${q.y}" r="8.5" fill="${COLS[s.si % COLS.length]}"/>${s.strokes.length > 1 ? `<text x="${q.x}" y="${q.y}">${s.si + 1}</text>` : ''}`;
    s.svg.appendChild(k);
    const prog = s.svg.querySelector(`.prog[data-i="${s.si}"]`), L = path.getTotalLength();
    prog.style.opacity = 1; prog.style.strokeDasharray = `${s.cur} ${L + 10}`;
  }
  // draw each stroke for them, in order, each in its own colour
  async function demo(s) {
    const g = s.svg.querySelector('.demos'); g.innerHTML = '';
    for (const [i, d] of s.strokes.entries()) {
      const p = el('path', { d, class: 'demo', stroke: COLS[i % COLS.length] });
      g.appendChild(p);
      const L = p.getTotalLength(), t = Math.max(600, L * 9);
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${t}ms ease-in-out`; p.style.strokeDashoffset = 0;
      await sleep(t + 250); if (st !== s) return;
    }
    await sleep(400); if (st !== s) return;
    g.style.transition = 'opacity .5s'; g.style.opacity = 0;
    await sleep(500); if (st !== s) return;
    g.innerHTML = ''; g.style.opacity = 1;
  }
  const LINES = { 1: 'Slide it along!', 2: 'Now draw it!', 3: 'Now on the colours!' };
  async function begin(s, first = true) {
    s.busy = true;
    paint(s);
    if (first) {
      s.o.say && s.o.say(String(s.o.glyph));
      await sleep(700); if (st !== s) return;
      if (s.o.showDemo !== false) { await demo(s); if (st !== s) return; }
    }
    s.o.say && s.o.say(LINES[lvl(s)]);
    s.busy = false;
  }
  function toLocal(s, e) {
    const pt = s.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(s.svg.getScreenCTM().inverse()); return [q.x, q.y];
  }
  function down(s, e) {
    if (st !== s || s.done || s.busy) return;
    e.preventDefault(); s.svg.setPointerCapture(e.pointerId);
    clearTimeout(s.timer);
    if (lvl(s) === 1) { slide(s, e); return; }
    const pts = [toLocal(s, e)];
    const p = el('path', { class: 'ink' }); s.svg.querySelector('.inks').appendChild(p);
    const draw = () => p.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L'));
    draw();
    const move = ev => { const q = toLocal(s, ev), l = pts[pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.2) { pts.push(q); draw(); } };
    const up = () => { off(); s.inks.push(pts); check(s); };
    const off = () => { s.svg.removeEventListener('pointermove', move); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up); };
    s.svg.addEventListener('pointermove', move); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
  }
  // level 1: grab the knob and slide it; it only moves along the track, forwards
  function slide(s, e) {
    if (s.si >= s.strokes.length) return;
    const path = s.svg.querySelectorAll('.track')[s.si], L = path.getTotalLength();
    const at = path.getPointAtLength(s.cur), p0 = toLocal(s, e);
    if (Math.hypot(p0[0] - at.x, p0[1] - at.y) > 20) return;          // has to start on the knob
    const move = ev => {
      const q = toLocal(s, ev); let best = s.cur, bd = 1e9;
      for (let l = s.cur; l <= Math.min(L, s.cur + 40); l += 1) { const r = path.getPointAtLength(l), d = Math.hypot(r.x - q[0], r.y - q[1]); if (d < bd) { bd = d; best = l; } }
      if (bd < 28 && best > s.cur) { s.cur = best; knob(s); }
      if (s.cur >= L - 6) { off(); strokeDone(s); }                  // close enough to the end
    };
    const up = () => { off(); if (s.cur >= L * 0.85) strokeDone(s); };
    const off = () => { s.svg.removeEventListener('pointermove', move); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up); };
    s.svg.addEventListener('pointermove', move); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
  }
  async function strokeDone(s) {
    if (s.si >= s.strokes.length) return;
    const pr = s.svg.querySelector(`.prog[data-i="${s.si}"]`); if (pr) pr.style.strokeDasharray = 'none';
    s.o.sfx && s.o.sfx('pop');
    s.si++; s.cur = 0;
    if (s.si < s.strokes.length) { knob(s); return; }
    s.svg.querySelectorAll('.knob').forEach(k => k.remove());
    levelDone(s);
  }
  // levels 2 and 3: most of each stroke covered, and most of the drawing inside the lines
  function score(s) {
    const drawn = s.inks.flat(), L = lvl(s), tolCover = L === 3 ? 8 : 10, tolInside = L === 3 ? 10 : 15;
    if (!drawn.length) return { cover: 0, inside: 0 };
    const near = (a, list, t) => list.some(b => Math.abs(a[0] - b[0]) < t && Math.abs(a[1] - b[1]) < t && Math.hypot(a[0] - b[0], a[1] - b[1]) < t);
    const cover = Math.min(...s.per.map(pts => pts.filter(a => near(a, drawn, tolCover)).length / pts.length));   // the worst-covered stroke
    const all = s.per.flat(), inside = drawn.filter(a => near(a, all, tolInside)).length / drawn.length;
    return { cover, inside };
  }
  function check(s) {
    const { cover, inside } = score(s);
    s.last = { cover, inside };
    if (cover >= s.neat.cover && inside >= s.neat.inside) { levelDone(s); return; }
    const tooMuch = s.inks.length >= s.strokes.length + 3 || (inside < s.neat.inside - 0.25 && s.inks.flat().length > 40);
    if (tooMuch) { restart(s, true); return; }
    s.timer = setTimeout(() => { if (st === s && !s.done) restart(s, true); }, 8000);
  }
  async function levelDone(s) {
    clearTimeout(s.timer);
    s.o.sfx && s.o.sfx('home');
    if (s.li < s.levels.length - 1) {
      s.busy = true; s.o.say && s.o.say('Yes!');
      await sleep(1100); if (st !== s) return;
      s.li++; begin(s, false); return;
    }
    s.done = true; s.svg.classList.add('done'); starts(s, false);
    s.o.say && s.o.say(`Yes! ${s.o.glyph}!`);
    await sleep(1800); if (st !== s) return;
    s.o.onDone && s.o.onDone({ tries: s.tries, ...(s.last || {}) });
  }
  async function restart(s, sayIt) {
    clearTimeout(s.timer);
    s.tries++;
    if (sayIt) { s.busy = true; s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say("Let's try again!"); await sleep(900); if (st !== s) return; }
    begin(s, false);
  }
  function stop() { if (!st) return; clearTimeout(st.timer); st.o.root.innerHTML = ''; st = null; }
  window.DrawIt = { start, stop, get state() { return st; } };
})();
