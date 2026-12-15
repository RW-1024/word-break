/* Draw a scene (your colours): the same scenes as Draw a scene, with the sky and background already there and the
   rest as dotted lines (in the colour each thing usually is). They pick a colour from the palette at the bottom and
   draw on the lines, in any order and in pieces. Only a stroke that runs along a line counts (a scribble straight
   across one doesn't). When most of a line is covered (80%), it locks in: a shape fills with the colour they used
   most on it, out to their own line (a line is left as they drew it, the dotted line just goes; a rainbow band,
   a thick line meant to be coloured, is drawn thick in their colour on top), and the part's name is said the first time ("A house!"). The dotted lines on
   top (a door, a window) stay until they're drawn too. An undo button takes back the last stroke, as many times as
   they like. When 90% of all the dotted lines are covered, it says "Great
   job!" and a play button shows at the top; they can keep drawing as long as they like, and the button ends it.
   FreeDraw.start({ root, strokes, styles, partOf: [part index per line], names: [what each line is called],
     sky, back, viewBox, title, doneAt (0..1), say(text), sfx(kind), finale(svg, root), onDone({ tries }) })  FreeDraw.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const PALETTE = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#2e7d32', '#4fc3f7', '#1e88e5', '#8e24aa', '#ec407a', '#a1887f', '#6d4c41', '#bdbdbd', '#fafafa', '#212121'];
  // a dotted line shows on any background: dark lines get a light edge, light lines a dark one
  const lum = c => { const n = parseInt(String(c).slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
  const CSS = `
  .fd { position: absolute; inset: 0; background: #0c1424; display: flex; flex-direction: column; align-items: center; justify-content: center; touch-action: none; user-select: none; -webkit-user-select: none; }
  .fd > svg { width: min(100vw, (100vh - 92px) * 1.6); height: min(100vw * .625, 100vh - 92px); overflow: hidden; touch-action: none; flex: none; }
  .fd .trk { transition: opacity .4s; }
  .fd .trk.done { opacity: 0; }
  .fd .track, .fd .halo { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.4; stroke-dasharray: 1.6 3.2; }
  .fd .halo { stroke-width: 2.6; opacity: .55; }
  .fd .ink { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .fd .fills > *, .fd .tops > * { animation: fdIn .6s ease-out; }
  @keyframes fdIn { from { opacity: 0; } to { opacity: 1; } }
  .fd .sky rect { transition: opacity 1s; }
  .fd .scenefin .tracks { opacity: 0; transition: opacity .8s; }
  .fd .pal { display: flex; gap: min(1.1vw, 10px); padding: 10px 12px; flex: none; align-items: center; }
  .fd .pal button { width: min(5.4vw, 54px); height: min(5.4vw, 54px); border-radius: 50%; border: 3px solid rgba(255,255,255,.25); padding: 0; cursor: pointer; transition: transform .15s; }
  .fd .pal .undo { background: #37474f; color: #fff; font-size: min(3vw, 28px); border-radius: 14px; margin-right: min(1.6vw, 14px); }
  .fd .pal .undo:disabled { opacity: .35; }
  .fd .pal button.on { transform: scale(1.18); border-color: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.35); }
  .fd .fdplay { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); width: 76px; height: 76px; border-radius: 50%; border: 0; background: #43a047; color: #fff; font-size: 34px; box-shadow: 0 4px 14px rgba(0,0,0,.4); cursor: pointer; display: none; animation: fdPulse 1.6s ease-in-out infinite; }
  .fd .fdplay.on { display: block; }
  @keyframes fdPulse { 50% { transform: translateX(-50%) scale(1.08); } }
  `;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pd = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  // a shape done: filled in their colour, out to their own line (where they drew it, not the dotted one; where
  // they missed a bit, the dotted line), with no outline of ours. A line done gets nothing drawn over it: their line is it
  const fillArt = (pts, y, c) => y.fill || y.petals ? `<path d="${pd(pts)} Z" fill="${c}"/>` : '';
  // the in-between kind: a thick line meant to be coloured in (a rainbow band), drawn thick in their colour on top
  const bandArt = (d, y, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${y.w || 6}" stroke-linecap="butt"/>`;

  function start(o) {
    stop();
    if (!document.getElementById('fdCss')) { const c = document.createElement('style'); c.id = 'fdCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lines = o.strokes, styles = o.styles || [];
    o.root.innerHTML = `<div class="dw fd"><svg viewBox="${o.viewBox || '0 0 240 150'}"><g class="sky">${o.sky || ''}</g><g class="back">${o.back || ''}</g>
      <g class="fills"></g><g class="tracks"></g><g class="inks"></g><g class="tops"></g></svg>
      <div class="pal"><button type="button" class="undo" aria-label="Undo" disabled>↶</button>${PALETTE.map((c, i) => `<button type="button" data-c="${c}" class="${i ? '' : 'on'}" style="background:${c}" aria-label="colour"></button>`).join('')}</div>
      <button type="button" class="fdplay" aria-label="Done">▶</button></div>`;
    const fd = o.root.querySelector('.fd'), svg = fd.querySelector('svg');
    const col = j => (styles[j] && styles[j].col) || '#fff';
    svg.querySelector('.tracks').innerHTML = lines.map((d, j) => `<g class="trk" data-j="${j}"><path class="halo" d="${d}" stroke="${lum(col(j)) > 0.6 ? '#263238' : '#fff'}"/><path class="track" d="${d}" stroke="${col(j)}"/></g>`).join('');
    // each line as points 2 apart; a line that ends where it starts is a loop (a run of covered points can wrap round)
    const per = [...svg.querySelectorAll('.track')].map(p => { const L = p.getTotalLength(), pts = []; for (let l = 0; l <= L; l += 2) { const q = p.getPointAtLength(l); pts.push([q.x, q.y]); } return pts; });
    const loop = per.map(p => p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 3);
    const s = { o, svg, per, colour: PALETTE[0], covered: per.map(p => p.map(() => null)), hit: per.map(p => p.map(() => null)), locked: per.map(() => false), fillEl: per.map(() => null), said: new Set(), done: false, great: false, tries: 1, history: [] };
    const undoBtn = fd.querySelector('.pal .undo');
    st = s;
    const total = per.reduce((a, p) => a + p.length, 0);
    const coveredShare = () => s.covered.reduce((a, c) => a + c.filter(Boolean).length, 0) / total;
    // undo: takes back the last stroke, with any colouring in it did; again and again, back to the start
    const undo = () => {
      const rec = s.history.pop(); if (!rec) return;
      rec.ink.remove();
      for (const j of rec.locks) { s.locked[j] = false; s.fillEl[j]?.remove(); s.fillEl[j] = null; svg.querySelector(`.trk[data-j="${j}"]`).classList.remove('done'); }
      for (let i = rec.cov.length - 1; i >= 0; i--) { const [j, k, was, at] = rec.cov[i]; s.covered[j][k] = was; s.hit[j][k] = at; }
      if (s.great && coveredShare() < (o.doneAt || 0.9)) { s.great = false; fd.querySelector('.fdplay').classList.remove('on'); }
      undoBtn.disabled = !s.history.length;
    };
    fd.querySelector('.pal').addEventListener('pointerdown', e => {
      if (e.target.closest('.undo')) { e.preventDefault(); e.stopPropagation(); if (!s.done) { undo(); o.sfx && o.sfx('pop'); } return; }
      const b = e.target.closest('button[data-c]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      s.colour = b.dataset.c; fd.querySelectorAll('.pal button').forEach(x => x.classList.toggle('on', x === b));
      o.sfx && o.sfx('pop');
    });
    // a line is locked in once most of it is covered: in the colour that covers most of it
    const lockLine = j => {
      s.locked[j] = true;
      const counts = {}; s.covered[j].forEach(c => { if (c) counts[c] = (counts[c] || 0) + 1; });
      const c = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || s.colour;
      const y = styles[j] || {}, g = document.createElementNS(NS, 'g');
      g.innerHTML = y.band ? bandArt(lines[j], y, c) : fillArt(per[j].map((q, k) => s.hit[j][k] || q), y, c);
      svg.querySelector(y.band ? '.tops' : '.fills').appendChild(g); s.fillEl[j] = g;
      svg.querySelector(`.trk[data-j="${j}"]`).classList.add('done');
      o.sfx && o.sfx('home');
      // say what it is, the first time a line of that part locks in ("A house!")
      const part = o.partOf[j], name = o.names && o.names[o.partOf.indexOf(part)];
      if (!s.said.has(part)) { s.said.add(part); if (name && o.say) o.say(name + '!'); }
      // a whole part done (each line of a letter): tell the game, once
      if (o.onPartDone && !s.partDone?.has(part) && o.partOf.every((q, i) => q !== part || s.locked[i])) { (s.partDone = s.partDone || new Set()).add(part); o.onPartDone(part, svg, o.root.querySelector('.fd')); }
    };
    // a stroke counts on a line only where it runs along it: a run of at least 9 points (18 units) in a row, or
    // most of a short line. A scribble straight across a line covers only a few points, so it doesn't count.
    const judge = (pts, colour, rec) => {
      let any = false;
      per.forEach((line, j) => {
        if (s.locked[j]) return;
        const W = Math.max(2.5, (styles[j] && styles[j].w) || 3), tol = (styles[j] && styles[j].tol) || 3.5 + W / 2, n = line.length;
        const nearest = line.map(q => { let best = null, bd = tol; for (const p of pts) { if (Math.abs(p[0] - q[0]) >= bd || Math.abs(p[1] - q[1]) >= bd) continue; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = p; } } return best; });
        const near = nearest.map(Boolean);
        if (!near.some(Boolean)) return;
        const need = Math.min(9, Math.ceil(n * 0.7));
        // runs of near points (a loop's run can carry on from the end round to the start)
        const runs = []; let a = -1;
        for (let i = 0; i <= n; i++) { if (i < n && near[i]) { if (a < 0) a = i; } else if (a >= 0) { runs.push([a, i - 1]); a = -1; } }
        if (loop[j] && runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === n - 1) { const last = runs.pop(); runs[0] = [last[0] - n, runs[0][1]]; }
        for (const [r0, r1] of runs) if (r1 - r0 + 1 >= need) { for (let i = r0; i <= r1; i++) { const k = (i + n) % n; rec.cov.push([j, k, s.covered[j][k], s.hit[j][k]]); s.covered[j][k] = colour; s.hit[j][k] = nearest[k]; } any = true; }
        if (s.covered[j].filter(Boolean).length / n >= 0.8) { lockLine(j); rec.locks.push(j); }
      });
      if (!s.great && coveredShare() >= (o.doneAt || 0.9)) {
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
    /* drawing: one finger at a time; their strokes stay, in their colour. A big touch (the side of a hand) still
       draws if it's the only one, but a finger coming down while it's there takes over from it (it was the hand
       resting). A second touch while a finger is drawing is ignored. (Until 15 Dec big touches were always
       ignored, and some tablets report a normal fingertip as big, so nothing drew at all.) */
    let cur = null; const down = new Set();
    const gone = e => down.delete(e.pointerId);   // let go anywhere, even off the picture
    addEventListener('pointerup', gone, true); addEventListener('pointercancel', gone, true);
    s.unlisten = () => { removeEventListener('pointerup', gone, true); removeEventListener('pointercancel', gone, true); };
    const local = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
    const moved = c => { const a = c.pts[0]; return c.pts.reduce((m, p) => Math.max(m, Math.hypot(p[0] - a[0], p[1] - a[1])), 0); };
    svg.addEventListener('pointerdown', e => {
      down.add(e.pointerId);
      if (s.done) return;
      const big = e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > 40;
      if (cur) {
        if ((cur.big && !big) || moved(cur) <= 2) { cur.ink.remove(); cur = null; }   // the hand, or a touch that hasn't moved: the new finger draws
        else { cur.crowded = true; return; }
      }
      const p = local(e), ink = document.createElementNS(NS, 'path'); ink.setAttribute('class', 'ink');
      ink.setAttribute('stroke', s.colour); ink.setAttribute('stroke-width', 3.6);
      svg.querySelector('.inks').appendChild(ink);
      cur = { id: e.pointerId, pts: [p], ink, colour: s.colour, crowded: down.size > 1, big };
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
      down.delete(e.pointerId);
      if (!cur || e.pointerId !== cur.id) return;
      const c = cur, { pts, colour, ink } = c; cur = null;
      if (e.type === 'pointercancel' || s.done || (c.crowded && moved(c) < 3)) { ink.remove(); return; }
      const rec = { ink, cov: [], locks: [], pts };
      s.history.push(rec); undoBtn.disabled = false;
      if (judge(pts, colour, rec)) o.sfx && o.sfx('pop');
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    /* take a finished part off the picture (a letter whose animal has come out): its colouring, and their strokes
       that went on it (on its lines and nowhere else, or scribbled on it without counting anywhere) fade away.
       It still counts as drawn; undo skips it. */
    s.clearPart = part => {
      const js = new Set(o.partOf.map((q, j) => q === part ? j : -1).filter(j => j >= 0)); if (!js.size) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const j of js) for (const [x, y] of per[j]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      x0 -= 5; y0 -= 5; x1 += 5; y1 += 5;
      const fade = el => { if (!el) return; el.style.transition = 'opacity .7s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 750); };
      for (const j of js) { fade(s.fillEl[j]); s.fillEl[j] = null; }
      s.history = s.history.filter(rec => {
        const lines = new Set(rec.cov.map(c => c[0]));
        const onIt = lines.size ? [...lines].every(j => js.has(j)) : rec.pts.filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1).length >= rec.pts.length * 0.7;
        if (onIt) fade(rec.ink);
        return !onIt;
      });
      undoBtn.disabled = !s.history.length;
    };
    (async () => {
      if (o.say && o.title) await Promise.race([o.say(o.title), sleep(2500)]);
      if (st === s && o.say) o.say('Pick a colour, and draw on the dotted lines.');
    })();
    return s;
  }
  function stop() { if (!st) return; st.done = true; st.unlisten && st.unlisten(); st.o.root.innerHTML = ''; st = null; }
  window.FreeDraw = { start, stop, clearPart: part => st && st.clearPart && st.clearPart(part), alive: () => { const s = st; return () => st === s && !!s && !s.done; }, get state() { return st; } };
})();
