/* Draw objects: dot to dot. Numbered dots; they join them with a finger, in one go or a bit at a time. There's no
   line to follow, just an invisible "good enough" band round each line between two dots: a piece of drawing that
   wanders well outside it says "Oh!" and that piece goes. Once every line is joined, the dots turn into the real
   picture, which does its little action (bounces, flies, drives off...).
   window.DotIt.start({ root, obj, say(text), sfx(kind), onDone({ tries }) })  ·  window.DotIt.stop()
   Also the actions for finished pictures, shared with Draw shapes: DotIt.ensureCss(), class "act-<action>". */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const TOL_COVER = 9, TOL_IN = 13, FAR = 26;      // units in the 140 x 140 box
  const CSS = `
  .dd { position: absolute; inset: 0; background: #0c1424; display: grid; place-items: center; touch-action: none; user-select: none; }
  .dd svg { height: 88vh; width: min(88vh, 94vw); overflow: visible; touch-action: none; }
  .dd .dot circle { fill: #fff; transition: fill .3s, r .3s; }
  .dd .dot text { font-weight: 700; font-family: system-ui, sans-serif; fill: #ffd54f; text-anchor: middle; pointer-events: none; paint-order: stroke; stroke: #0c1424; stroke-width: 1.6px; }
  .dd .dot.got circle { fill: #66bb6a; }
  .dd .dot.got text { fill: rgba(255,255,255,.45); }
  .dd .dot.next circle { animation: ddNext 1.2s infinite ease-in-out; transform-box: fill-box; transform-origin: center; }
  @keyframes ddNext { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.7); } }
  .dd .ink { fill: none; stroke: #fff; stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; opacity: .95; }
  .dd .seg { fill: none; stroke: #4fc3f7; stroke-width: 4.5; stroke-linecap: round; opacity: 0; transition: opacity .4s; }
  .dd .seg.got { opacity: .9; }
  .dd.finished .dots, .dd.finished .inks, .dd.finished .segs { opacity: 0; transition: opacity .5s; }
  .dd .obj { opacity: 0; transform: scale(.6); transform-box: fill-box; transform-origin: center; transition: opacity .5s, transform .6s cubic-bezier(.3,1.6,.5,1); }
  .dd.finished .obj { opacity: 1; transform: scale(1); }
  .dd .again { position: absolute; right: 18px; bottom: 18px; width: 64px; height: 64px; border-radius: 50%; border: 0; background: rgba(255,255,255,.12); color: #fff; font-size: 30px; }
  .act { transform-box: fill-box; transform-origin: center; }
  .act-bounce { animation: aBounce .7s ease-in-out 3; }
  @keyframes aBounce { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-22%) scale(1.02, .98); } 80% { transform: translateY(0) scale(1.08, .92); } }
  .act-spin { animation: aSpin 2.2s ease-in-out; }
  @keyframes aSpin { to { transform: rotate(360deg); } }
  .act-sway { transform-origin: bottom center; animation: aSway 1s ease-in-out 3 alternate; }
  @keyframes aSway { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
  .act-wobble, .act-rock, .act-beat { animation: aWobble .5s ease-in-out 5 alternate; }
  @keyframes aWobble { from { transform: rotate(-7deg) scale(1); } to { transform: rotate(7deg) scale(1.05); } }
  .act-beat { animation-name: aBeat; }
  @keyframes aBeat { from { transform: scale(1); } to { transform: scale(1.15); } }
  .act-float, .act-fly { animation: aFloat 2.4s ease-in-out forwards; }
  @keyframes aFloat { 0% { transform: translate(0, 0); } 50% { transform: translate(6%, -16%) rotate(4deg); } 100% { transform: translate(-4%, -30%) rotate(-4deg); } }
  .act-swim, .act-zoom { animation: aSwim 2.4s ease-in-out; }
  @keyframes aSwim { 0% { transform: translateX(0); } 40% { transform: translateX(-30%); } 45% { transform: translateX(-30%) scaleX(-1); } 90% { transform: translateX(10%) scaleX(-1); } 100% { transform: translateX(0); } }
  .act-drive { animation: aDrive 2.6s ease-in forwards; }
  .act-launch { animation: aLaunch 2.6s ease-in forwards; }
  @keyframes aLaunch { 0%, 20% { transform: translate(0, 0); } 10% { transform: translate(2%, 0); } 15% { transform: translate(-2%, 0); } 100% { transform: translate(0, -170%); } }
  @keyframes aDrive { 0% { transform: translateX(0); } 20% { transform: translateX(-6%); } 100% { transform: translateX(160%); } }
  .act-fall { animation: aFall 2.6s ease-in-out; }
  @keyframes aFall { 0% { transform: translate(0, 0) rotate(0); } 33% { transform: translate(14%, 10%) rotate(18deg); } 66% { transform: translate(-10%, 20%) rotate(-14deg); } 100% { transform: translate(0, 0) rotate(0); } }
  .act-glow, .act-shine { animation: aGlow .7s ease-in-out 4 alternate; }
  @keyframes aGlow { from { filter: brightness(1); } to { filter: brightness(1.5) drop-shadow(0 0 6px #fff59d); } }
  .act-flash { animation: aFlash .25s steps(2) 8; }
  @keyframes aFlash { 50% { opacity: .2; } }
  .act-drop { animation: aDrop .9s ease-in 2; }
  @keyframes aDrop { 0% { transform: translateY(-20%); } 80% { transform: translateY(6%) scale(1.1, .9); } 100% { transform: translateY(0); } }
  .act .drop { animation: aRain 1s linear infinite calc(var(--i) * .17s); transform-box: fill-box; }
  @keyframes aRain { from { transform: translateY(-8px); opacity: 0; } 30% { opacity: 1; } to { transform: translateY(14px); opacity: 0; } }
  .act .steam { animation: aSteam 1.6s ease-in-out infinite calc(var(--i) * .3s); transform-box: fill-box; }
  @keyframes aSteam { from { transform: translateY(4px); opacity: 0; } 40% { opacity: 1; } to { transform: translateY(-10px); opacity: 0; } }
  .act .twinkle { animation: aTw .8s ease-in-out infinite alternate calc(var(--i) * .25s); transform-box: fill-box; transform-origin: center; }
  @keyframes aTw { from { transform: scale(.5); } to { transform: scale(1.2); } }
  .act-glow .win { animation: aWin 1s ease-in-out 3 alternate; }
  @keyframes aWin { to { fill: #ffeb3b; } }`;
  function ensureCss() { if (!document.getElementById('ddCss')) { const s = document.createElement('style'); s.id = 'ddCss'; s.textContent = CSS; document.head.appendChild(s); } }
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /* where each number goes: outward from the middle of the picture, beside its dot. Two numbers on one dot go on
     opposite sides; a number that would sit on another number, a dot or a line is turned round its dot until it's clear */
  function placeLabels(dots, fs) {
    const cx = dots.reduce((a, p) => a + p[0], 0) / dots.length, cy = dots.reduce((a, p) => a + p[1], 0) / dots.length;
    const R = fs * 1.05 + 2.2, out = [], segPts = [];
    for (let i = 1; i < dots.length; i++) for (let t = 0.15; t < 0.9; t += 0.15) segPts.push([dots[i - 1][0] + (dots[i][0] - dots[i - 1][0]) * t, dots[i - 1][1] + (dots[i][1] - dots[i - 1][1]) * t]);
    const clash = (q, i) => out.some(o => Math.abs(o[0] - q[0]) < fs * 1.15 && Math.abs(o[1] - q[1]) < fs * 0.9)
      || dots.some((p, j) => j !== i && d2(p, q) < fs * 0.75) || segPts.some(p => d2(p, q) < fs * 0.55);
    dots.forEach((p, i) => {
      let a = Math.atan2(p[1] - cy, p[0] - cx); if (!isFinite(a)) a = -Math.PI / 2;
      const twin = dots.slice(0, i).filter(q => d2(q, p) < 2).length;   // numbers already on this dot
      if (twin) a += Math.PI * twin;
      let best = null;
      for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
        const q = [p[0] + Math.cos(a + da) * R, p[1] + Math.sin(a + da) * R];
        if (!clash(q, i)) { best = q; break; }
      }
      out.push(best || [p[0] + Math.cos(a) * R, p[1] + Math.sin(a) * R]);
    });
    return out;
  }
  function start(o) {
    stop(); ensureCss();
    // o.path: the dots in order, each joined to the next (the level's path); a dot visited twice has two numbers
    const obj = o.obj, dots = o.path || obj.levels[0], segs = [];
    for (let i = 1; i < dots.length; i++) if (d2(dots[i - 1], dots[i]) > 0.5) segs.push([i - 1, i]);
    const fs = dots.length > 25 ? 4.6 : dots.length > 12 ? 6 : 7, labels = placeLabels(dots, fs);
    // points along each line between two dots
    const samples = segs.map(([a, b]) => { const A = dots[a], B = dots[b], n = Math.max(2, Math.ceil(d2(A, B) / 2)); return Array.from({ length: n + 1 }, (_, i) => [A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n]); });
    o.root.innerHTML = `<div class="dd"><svg viewBox="0 0 140 140"><g class="obj act">${obj.art}</g><g class="segs">${segs.map(([a, b], i) => `<path class="seg" data-i="${i}" d="M${dots[a][0]} ${dots[a][1]} L${dots[b][0]} ${dots[b][1]}"/>`).join('')}</g>
      <g class="inks"></g><g class="dots" style="font-size:${fs}px">${dots.map((p, i) => `<g class="dot" data-i="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="${dots.length > 25 ? 1.8 : 2.6}"/><text x="${labels[i][0].toFixed(1)}" y="${(labels[i][1] + fs * 0.36).toFixed(1)}">${i + 1}</text></g>`).join('')}</g></svg>
      <button class="again" aria-label="Start again">↺</button></div>`;
    const svg = o.root.querySelector('svg');
    st = { o, obj, svg, dots, segs, samples, got: segs.map(() => false), ink: [], tries: 1, busy: true, done: false, drawing: null };
    const s = st;
    o.root.querySelector('.again').addEventListener('click', () => { if (s.done) return; s.ink = []; s.got = s.got.map(() => false); s.svg.querySelector('.inks').innerHTML = ''; s.tries++; mark(s); });
    svg.addEventListener('pointerdown', e => down(s, e));
    mark(s);
    (async () => { o.say && o.say('Join the dots!'); await sleep(900); if (st === s) s.busy = false; })();
    return s;
  }
  // dots on a joined line go green; the first dot not joined yet pulses
  function mark(s) {
    const got = new Set(); s.segs.forEach(([a, b], i) => { if (s.got[i]) { got.add(a); got.add(b); } });
    const next = s.dots.findIndex((_, i) => !got.has(i));
    s.svg.querySelectorAll('.dot').forEach(g => { const i = +g.dataset.i; g.classList.toggle('got', got.has(i)); g.classList.toggle('next', i === next); });
    s.svg.querySelectorAll('.seg').forEach(p => p.classList.toggle('got', s.got[+p.dataset.i]));
  }
  function toLocal(s, e) { const pt = s.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(s.svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  const nearLine = (s, p, tol) => s.samples.some(list => list.some(q => Math.abs(q[0] - p[0]) < tol && Math.abs(q[1] - p[1]) < tol && d2(p, q) < tol));
  const distLine = (s, p) => Math.min(...s.samples.map(list => Math.min(...list.map(q => d2(p, q)))));
  function down(s, e) {
    if (st !== s || s.done || s.busy || s.drawing != null) return;
    e.preventDefault();
    const p0 = toLocal(s, e);
    if (!nearLine(s, p0, 20)) return;                       // well away from the dots (a palm): ignored
    s.svg.setPointerCapture(e.pointerId); s.drawing = e.pointerId;
    const pts = [p0], path = el('path', { class: 'ink' }); s.svg.querySelector('.inks').appendChild(path);
    const draw = () => path.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L'));
    draw();
    const move = ev => { if (ev.pointerId !== e.pointerId) return; const q = toLocal(s, ev), d = d2(q, pts[pts.length - 1]); if (d > 1 && d < 20) { pts.push(q); draw(); } };
    const up = ev => { if (ev.pointerId !== e.pointerId) return; off(); s.drawing = null; piece(s, pts, path); };
    const off = () => { s.svg.removeEventListener('pointermove', move); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up); };
    s.svg.addEventListener('pointermove', move); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
  }
  // judge each piece when the finger lifts: kept if it stayed near the lines, then see which lines are joined
  async function piece(s, pts, path) {
    if (pts.length < 3) { path.remove(); return; }
    const inside = pts.filter(p => nearLine(s, p, TOL_IN)).length / pts.length, far = Math.max(...pts.map(p => distLine(s, p)));
    if (inside < 0.75 || far > FAR) {
      s.busy = true; s.tries++;
      s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say('Oh! Dot to dot.');
      path.style.transition = 'opacity .4s'; path.style.opacity = 0;
      await sleep(600); path.remove(); if (st === s) s.busy = false; return;
    }
    // fill in between the points (a quick swipe leaves gaps), so a fast line counts the same as a slow one
    for (let i = 0; i < pts.length; i++) {
      if (i) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.floor(d2(pts[i - 1], pts[i]) / 1.5); for (let k = 1; k < n; k++) s.ink.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); }
      s.ink.push(pts[i]);
    }
    const before = s.got.filter(Boolean).length;
    s.segs.forEach(([a, b], i) => { if (!s.got[i] && along(s.dots[a], s.dots[b], s.ink) >= 0.8) s.got[i] = true; });
    if (s.got.filter(Boolean).length > before) s.o.sfx && s.o.sfx('pop');
    mark(s);
    // their white line goes, so the blue joined lines show what has worked
    path.style.transition = 'opacity .35s'; path.style.opacity = 0; setTimeout(() => path.remove(), 400);
    if (s.got.every(Boolean)) finish(s);
  }
  async function finish(s) {
    s.done = true; s.busy = true;
    await sleep(300); if (st !== s) return;
    s.svg.parentNode.classList.add('finished');
    s.o.sfx && s.o.sfx('home');
    await sleep(500); if (st !== s) return;
    const g = s.svg.querySelector('.obj'); g.classList.add('act-' + (s.obj.action || 'bounce'));
    s.o.say && s.o.say(s.obj.name + '!');
    await sleep(2800); if (st !== s) return;
    s.o.onDone && s.o.onDone({ tries: s.tries });
  }
  /* how much of the line from A to B their drawing runs along (0 to 1). Each bit of drawing close to the line counts
     only for the stretch of line beside it, so drawing that just touches the two dots (joining 1 to 2, then 3 to 4)
     doesn't join 2 to 3 as well */
  function along(A, B, pts) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, L = Math.sqrt(L2), r = 2.5 / L, spans = [];
    for (const p of pts) {
      const t = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2;
      if (t < -0.05 || t > 1.05) continue;
      if (Math.abs((p[0] - A[0]) * dy - (p[1] - A[1]) * dx) / L > TOL_COVER) continue;
      spans.push([Math.max(0, t - r), Math.min(1, t + r)]);
    }
    spans.sort((x, y) => x[0] - y[0]);
    let got = 0, end = 0;
    for (const [x, y] of spans) { if (y <= end) continue; got += y - Math.max(x, end); end = y; }
    return got;
  }
  function stop() { if (!st) return; st.o.root.innerHTML = ''; st = null; }
  window.DotIt = { start, stop, ensureCss, placeLabels, get state() { return st; } };
})();
