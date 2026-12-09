/* Draw a scene (your colours): the same scenes as Draw a scene, with the sky and background already there and the
   rest as dotted lines (in the colour each thing usually is). They pick a colour from the palette at the bottom and
   draw on the lines, in any order and in pieces. Only a stroke that runs along a line counts (a scribble straight
   across one doesn't). When most of a line is covered (80%), it locks in: a shape fills with the colour they used
   most on it, a line turns into a thick line of it, and the part's name is said the first time ("A house!"). The dotted lines on
   top (a door, a window) stay until they're drawn too. When 90% of all the dotted lines are covered, it says "Great
   job!" and a play button shows at the top; they can keep drawing as long as they like, and the button ends it.
   FreeDraw.start({ root, strokes, styles, partOf: [part index per line], names: [what each line is called],
     sky, back, viewBox, title, doneAt (0..1), say(text), sfx(kind), finale(svg, root), onDone({ tries }) })  FreeDraw.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const PALETTE = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#2e7d32', '#4fc3f7', '#1e88e5', '#8e24aa', '#ec407a', '#8d6e63', '#fafafa', '#424242'];
  const CSS = `
  .fd { position: absolute; inset: 0; background: #0c1424; display: flex; flex-direction: column; align-items: center; justify-content: center; touch-action: none; user-select: none; -webkit-user-select: none; }
  .fd > svg { width: min(100vw, (100vh - 92px) * 1.6); height: min(100vw * .625, 100vh - 92px); overflow: hidden; touch-action: none; flex: none; }
  .fd .track { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.4; stroke-dasharray: 1.6 3.2; opacity: .9; transition: opacity .4s; }
  .fd .track.done { opacity: 0; }
  .fd .ink { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .fd .fills > * { animation: fdIn .6s ease-out; }
  @keyframes fdIn { from { opacity: 0; } to { opacity: 1; } }
  .fd .sky rect { transition: opacity 1s; }
  .fd .scenefin .tracks { opacity: 0; transition: opacity .8s; }
  .fd .pal { display: flex; gap: min(1.6vw, 14px); padding: 10px 12px; flex: none; }
  .fd .pal button { width: min(6.4vw, 58px); height: min(6.4vw, 58px); border-radius: 50%; border: 3px solid rgba(255,255,255,.25); padding: 0; cursor: pointer; transition: transform .15s; }
  .fd .pal button.on { transform: scale(1.18); border-color: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.35); }
  .fd .fdplay { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); width: 76px; height: 76px; border-radius: 50%; border: 0; background: #43a047; color: #fff; font-size: 34px; box-shadow: 0 4px 14px rgba(0,0,0,.4); cursor: pointer; display: none; animation: fdPulse 1.6s ease-in-out infinite; }
  .fd .fdplay.on { display: block; }
  @keyframes fdPulse { 50% { transform: translateX(-50%) scale(1.08); } }
  `;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pd = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  // a line done, in their colour: a shape fills with it, a line becomes a thick line of it
  function lockArt(d, y, c) {
    if (y.petals) return `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="9" stroke-dasharray="3 2.2" stroke-linejoin="round"/><path d="${d}" fill="#6d4c41"/>`;
    if (y.fill) return `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="${Math.max(2.5, y.w || 2.5)}" stroke-linejoin="round"/>`;
    if (y.dash) return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2"/><path d="${d}" fill="none" stroke="${c}" stroke-width="10" stroke-dasharray="2.5 2"/>`;
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${Math.max(3, y.w || 3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function start(o) {
    stop();
    if (!document.getElementById('fdCss')) { const c = document.createElement('style'); c.id = 'fdCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lines = o.strokes, styles = o.styles || [];
    o.root.innerHTML = `<div class="dw fd"><svg viewBox="${o.viewBox || '0 0 240 150'}"><g class="sky">${o.sky || ''}</g><g class="back">${o.back || ''}</g>
      <g class="fills"></g><g class="tracks"></g><g class="inks"></g></svg>
      <div class="pal">${PALETTE.map((c, i) => `<button type="button" data-c="${c}" class="${i ? '' : 'on'}" style="background:${c}" aria-label="colour"></button>`).join('')}</div>
      <button type="button" class="fdplay" aria-label="Done">▶</button></div>`;
    const fd = o.root.querySelector('.fd'), svg = fd.querySelector('svg');
    const col = j => (styles[j] && styles[j].col) || '#fff';
    svg.querySelector('.tracks').innerHTML = lines.map((d, j) => `<path class="track" data-j="${j}" d="${d}" stroke="${col(j)}"/>`).join('');
    // each line as points 2 apart; a line that ends where it starts is a loop (a run of covered points can wrap round)
    const per = [...svg.querySelectorAll('.track')].map(p => { const L = p.getTotalLength(), pts = []; for (let l = 0; l <= L; l += 2) { const q = p.getPointAtLength(l); pts.push([q.x, q.y]); } return pts; });
    const loop = per.map(p => p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 3);
    const s = { o, svg, per, colour: PALETTE[0], covered: per.map(p => p.map(() => null)), locked: per.map(() => false), said: new Set(), done: false, great: false, tries: 1 };
    st = s;
    const total = per.reduce((a, p) => a + p.length, 0);
    fd.querySelector('.pal').addEventListener('pointerdown', e => {
      const b = e.target.closest('button[data-c]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      s.colour = b.dataset.c; fd.querySelectorAll('.pal button').forEach(x => x.classList.toggle('on', x === b));
      o.sfx && o.sfx('pop');
    });
    // a line is locked in once most of it is covered: in the colour that covers most of it
    const lockLine = j => {
      s.locked[j] = true;
      const counts = {}; s.covered[j].forEach(c => { if (c) counts[c] = (counts[c] || 0) + 1; });
      const c = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || s.colour;
      svg.querySelector('.fills').insertAdjacentHTML('beforeend', lockArt(lines[j], styles[j] || {}, c));
      svg.querySelector(`.track[data-j="${j}"]`).classList.add('done');
      o.sfx && o.sfx('home');
      // say what it is, the first time a line of that part locks in ("A house!")
      const part = o.partOf[j], name = o.names && o.names[o.partOf.indexOf(part)];
      if (!s.said.has(part)) { s.said.add(part); if (name && o.say) o.say(name + '!'); }
    };
    // a stroke counts on a line only where it runs along it: a run of at least 9 points (18 units) in a row, or
    // most of a short line. A scribble straight across a line covers only a few points, so it doesn't count.
    const judge = (pts, colour) => {
      let any = false;
      per.forEach((line, j) => {
        if (s.locked[j]) return;
        const W = Math.max(2.5, (styles[j] && styles[j].w) || 3), tol = 3.5 + W / 2, n = line.length;
        const near = line.map(q => pts.some(p => Math.abs(p[0] - q[0]) < tol && Math.abs(p[1] - q[1]) < tol && Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));
        if (!near.some(Boolean)) return;
        const need = Math.min(9, Math.ceil(n * 0.7));
        // runs of near points (a loop's run can carry on from the end round to the start)
        const runs = []; let a = -1;
        for (let i = 0; i <= n; i++) { if (i < n && near[i]) { if (a < 0) a = i; } else if (a >= 0) { runs.push([a, i - 1]); a = -1; } }
        if (loop[j] && runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === n - 1) { const last = runs.pop(); runs[0] = [last[0] - n, runs[0][1]]; }
        for (const [r0, r1] of runs) if (r1 - r0 + 1 >= need) { for (let i = r0; i <= r1; i++) s.covered[j][(i + n) % n] = colour; any = true; }
        if (s.covered[j].filter(Boolean).length / n >= 0.8) lockLine(j);
      });
      const got = s.covered.reduce((a, c) => a + c.filter(Boolean).length, 0);
      if (!s.great && got / total >= (o.doneAt || 0.9)) {
        s.great = true; fd.querySelector('.fdplay').classList.add('on');
        o.sfx && o.sfx('home');
        if (o.say) setTimeout(() => { if (st === s) o.say('Great job! Tap play when you are finished.'); }, 900);
      }
      return any;
    };
    const finishAll = async () => {
      if (s.done) return; s.done = true;
      fd.querySelector('.fdplay').classList.remove('on'); fd.querySelector('.pal').style.visibility = 'hidden';
      svg.classList.add('scenefin');
      await sleep(500); if (st !== s) return;
      if (o.finale) await o.finale(svg, o.root);
      if (st !== s) return;
      o.onDone && o.onDone({ tries: s.tries });
    };
    fd.querySelector('.fdplay').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); finishAll(); });
    // drawing: one finger at a time; a second touch (a palm) is ignored. Their strokes stay, in their colour
    let cur = null;
    const local = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
    svg.addEventListener('pointerdown', e => {
      if (cur || s.done) return;
      const p = local(e), ink = document.createElementNS(NS, 'path'); ink.setAttribute('class', 'ink');
      ink.setAttribute('stroke', s.colour); ink.setAttribute('stroke-width', 3.2);
      svg.querySelector('.inks').appendChild(ink);
      cur = { id: e.pointerId, pts: [p], ink, colour: s.colour };
      ink.setAttribute('d', pd([p, [p[0] + 0.1, p[1]]]));
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    });
    svg.addEventListener('pointermove', e => {
      if (!cur || e.pointerId !== cur.id) return;
      const p = local(e), last = cur.pts[cur.pts.length - 1], d = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (d < 0.8 || d > 30) return;                 // tiny moves, and jumps (another finger), are ignored
      for (let k = 1, n = Math.ceil(d / 1.5); k <= n; k++) cur.pts.push([last[0] + (p[0] - last[0]) * k / n, last[1] + (p[1] - last[1]) * k / n]);
      cur.ink.setAttribute('d', pd(cur.pts));
    });
    const up = e => {
      if (!cur || e.pointerId !== cur.id) return;
      const { pts, colour } = cur; cur = null;
      if (e.type === 'pointercancel' || s.done) return;
      if (judge(pts, colour)) o.sfx && o.sfx('pop');
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    (async () => {
      if (o.say && o.title) await Promise.race([o.say(o.title), sleep(2500)]);
      if (st === s && o.say) o.say('Pick a colour, and draw on the dotted lines.');
    })();
    return s;
  }
  function stop() { if (!st) return; st.done = true; st.o.root.innerHTML = ''; st = null; }
  window.FreeDraw = { start, stop, get state() { return st; } };
})();
