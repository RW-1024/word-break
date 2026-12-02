/* Draw the number / Draw the letter: one big number or letter at a time.
   The guide is the shape in faint grey. Numbered dots show where each stroke starts, then the strokes are
   drawn for them in order, each in its own colour (A: up and down in blue, then across in orange). Then it's
   their turn: they draw over it with a finger or pen. It's done when most of the shape is covered and most of
   what they drew is on the shape; it doesn't check the order or direction.
   window.DrawIt.start({ root, glyph, showStart, showDemo, neat: 'easy'|'normal', say(text), sfx(kind),
     onDone({ tries }) })  ·  window.DrawIt.stop() */
(function () {
  const COLS = ['#1e88e5', '#fb8c00', '#e91e63', '#43a047'];
  const NEAT = { easy: { tol: 17, cover: 0.72, inside: 0.62 }, normal: { tol: 13, cover: 0.82, inside: 0.75 } };
  const CSS = `
  .dw { position: absolute; inset: 0; background: #0c1424; display: grid; place-items: center; touch-action: none; user-select: none; }
  .dw svg { height: 86vh; width: min(86vh * .74, 94vw); overflow: visible; touch-action: none; }
  .dw .guide { fill: none; stroke: rgba(255,255,255,.16); stroke-width: 24; stroke-linecap: round; stroke-linejoin: round; }
  .dw .demo { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; }
  .dw .ink { fill: none; stroke-width: 11; stroke-linecap: round; stroke-linejoin: round; }
  .dw .start circle { stroke: #fff; stroke-width: 2.5; }
  .dw .start text { font: 800 9px system-ui, sans-serif; fill: #fff; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .dw .start .pulse { animation: dwPulse 1.2s infinite ease-in-out; transform-box: fill-box; transform-origin: center; }
  .dw .done .guide { stroke: rgba(120,220,140,.45); }
  .dw .again { position: absolute; right: 18px; bottom: 18px; width: 64px; height: 64px; border-radius: 50%; border: 0; background: rgba(255,255,255,.12); color: #fff; font-size: 30px; }
  @keyframes dwPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.35); } }`;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function start(o) {
    stop();
    if (!document.getElementById('dwCss')) { const s = document.createElement('style'); s.id = 'dwCss'; s.textContent = CSS; document.head.appendChild(s); }
    const strokes = (window.GLYPHS && GLYPHS.write[o.glyph]) || [];
    const root = o.root;
    root.innerHTML = `<div class="dw"><svg viewBox="0 0 100 140"><g class="gl">${strokes.map(d => `<path class="guide" d="${d}"/>`).join('')}</g>
      <g class="demos"></g><g class="inks"></g><g class="starts"></g></svg><button class="again" aria-label="Start again">↺</button></div>`;
    const svg = root.querySelector('svg');
    // points along the shape, about every 3 units, to check the drawing against
    const samples = [];
    root.querySelectorAll('.guide').forEach(p => { const L = p.getTotalLength(); for (let l = 0; l <= L; l += 3) { const q = p.getPointAtLength(l); samples.push([q.x, q.y]); } });
    st = { o, root, svg, strokes, samples, inks: [], tries: 1, done: false, busy: true, timer: null, neat: NEAT[o.neat] || NEAT.easy };
    root.querySelector('.again').addEventListener('click', () => { if (!st.done) retry(st, false); });
    svg.addEventListener('pointerdown', e => down(st, e));
    intro(st);
    return st;
  }
  function starts(s, show) {
    const g = s.svg.querySelector('.starts');
    if (!show) { g.innerHTML = ''; return; }
    g.innerHTML = s.strokes.map((d, i) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.svg.appendChild(p);
      const q = p.getPointAtLength(0); p.remove();
      return `<g class="start"><circle class="pulse" cx="${q.x}" cy="${q.y}" r="6.5" fill="${COLS[i % COLS.length]}"/>${s.strokes.length > 1 ? `<text x="${q.x}" y="${q.y}">${i + 1}</text>` : ''}</g>`;
    }).join('');
  }
  // draw each stroke for them, in order, each in its own colour
  async function demo(s) {
    const g = s.svg.querySelector('.demos'); g.innerHTML = '';
    for (const [i, d] of s.strokes.entries()) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d); p.setAttribute('class', 'demo'); p.setAttribute('stroke', COLS[i % COLS.length]);
      g.appendChild(p);
      const L = p.getTotalLength(), t = Math.max(600, L * 9);
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${t}ms ease-in-out`; p.style.strokeDashoffset = 0;
      await sleep(t + 250); if (st !== s) return;
    }
    await sleep(500); if (st !== s) return;
    g.style.transition = 'opacity .5s'; g.style.opacity = 0;
    await sleep(500); if (st !== s) return;
    g.innerHTML = ''; g.style.opacity = 1;
  }
  async function intro(s) {
    s.busy = true;
    starts(s, s.o.showStart !== false);
    s.o.say && s.o.say(String(s.o.glyph));
    await sleep(700); if (st !== s) return;
    if (s.o.showDemo !== false) { await demo(s); if (st !== s) return; }
    s.o.say && s.o.say('Your turn!');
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
    const col = COLS[s.inks.length % COLS.length], pts = [toLocal(s, e)];
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('class', 'ink'); p.setAttribute('stroke', col); s.svg.querySelector('.inks').appendChild(p);
    const draw = () => p.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L'));
    draw();
    const move = ev => { const q = toLocal(s, ev), l = pts[pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.2) { pts.push(q); draw(); } };
    const up = () => {
      s.svg.removeEventListener('pointermove', move); s.svg.removeEventListener('pointerup', up); s.svg.removeEventListener('pointercancel', up);
      s.inks.push(pts); check(s);
    };
    s.svg.addEventListener('pointermove', move); s.svg.addEventListener('pointerup', up); s.svg.addEventListener('pointercancel', up);
  }
  // how much of the shape is covered, and how much of the drawing is on the shape
  function score(s) {
    const drawn = s.inks.flat(), tol = s.neat.tol;
    if (!drawn.length) return { cover: 0, inside: 0 };
    const near = (a, list, t) => list.some(b => Math.abs(a[0] - b[0]) < t && Math.abs(a[1] - b[1]) < t && Math.hypot(a[0] - b[0], a[1] - b[1]) < t);
    const cover = s.samples.filter(a => near(a, drawn, tol)).length / s.samples.length;
    const inside = drawn.filter(a => near(a, s.samples, tol + 3)).length / drawn.length;
    return { cover, inside };
  }
  async function check(s) {
    const { cover, inside } = score(s);
    s.last = { cover, inside };
    if (cover >= s.neat.cover && inside >= s.neat.inside) {
      s.done = true; s.svg.classList.add('done'); starts(s, false);
      s.o.sfx && s.o.sfx('home');
      s.o.say && s.o.say(`Yes! ${s.o.glyph}!`);
      await sleep(1800); if (st !== s) return;
      s.o.onDone && s.o.onDone({ tries: s.tries, cover, inside });
      return;
    }
    // drawn plenty but not right: try again; otherwise wait a little for the next stroke
    const tooMuch = s.inks.length >= s.strokes.length + 3 || (inside < s.neat.inside - 0.2 && s.inks.flat().length > 40);
    if (tooMuch) { retry(s, true); return; }
    s.timer = setTimeout(() => { if (st === s && !s.done) retry(s, true); }, 8000);
  }
  async function retry(s, sayIt) {
    clearTimeout(s.timer);
    s.tries++; s.inks = [];
    s.svg.querySelector('.inks').innerHTML = '';
    if (sayIt) { s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say("Let's try again!"); await sleep(900); if (st !== s) return; }
    intro(s);
  }
  function stop() { if (!st) return; clearTimeout(st.timer); st.root.innerHTML = ''; st = null; }
  window.DrawIt = { start, stop, get state() { return st; } };
})();
