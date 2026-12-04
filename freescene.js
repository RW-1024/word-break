/* Draw a scene, freely: the same scenes as Draw a scene, but any order and in pieces. Every line shows as thin
   dots in its colour. Whatever they draw is checked against all the lines not yet finished: the bits that run
   along a line count and turn that line's colour; a stroke that's mostly off every line just fades. When a part's
   lines are mostly covered (85%), the part colours in from their own lines. It suggests a part ("Let's draw the
   sun"), and lights it up a little, but drawing something else is fine.
   FreeDraw.start({ root, strokes, styles, parts: [{ n, name }], guideArt, viewBox, title, level (1 to 3), say(text),
     sfx(kind), finale(svg, root), onDone({ tries }) })  FreeDraw.stop() */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const CSS = `
  .fd { position: absolute; inset: 0; background: #0c1424; display: grid; place-items: center; touch-action: none; user-select: none; -webkit-user-select: none; }
  .fd > svg { width: 100vw; height: min(100vw * .625, 100vh); overflow: visible; touch-action: none; }
  .fd .guideart { opacity: .16; transition: opacity 1s; pointer-events: none; }
  .fd .zone { fill: none; stroke-linecap: round; stroke-linejoin: round; opacity: 0; transition: opacity .4s; }
  .fd .zone.sug { opacity: .13; }   /* the pale band: only round the part it suggests */
  .fd .track { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; stroke-dasharray: 1.5 3.5; opacity: .5; transition: opacity .4s; }
  .fd .track.sug { opacity: 1; }
  .fd .track.done, .fd .zone.done { opacity: 0; }
  .fd .piece { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .fd .live { fill: none; stroke: #fff; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; opacity: .85; }
  .fd .live.fade { transition: opacity .6s; opacity: 0; }
  .fd .fills > * { animation: fdIn .6s ease-out; }
  @keyframes fdIn { from { opacity: 0; } to { opacity: 1; } }
  .fd .sky rect { transition: opacity 1s; }
  .fd .scenefin .guideart { opacity: 0; }
  .fd .scenefin :is(.tracks, .zones) { opacity: 0; transition: opacity .8s; }
  `;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pd = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  // the colour for one line from their points (the same rules as Draw a scene)
  function fillFor(y, pts, col) {
    if (y.down) {
      let q = pts[0][0] <= pts[pts.length - 1][0] ? pts.slice() : pts.slice().reverse();
      if (y.span) { if (q[0][0] > y.span[0]) q.unshift([y.span[0], q[0][1]]); if (q[q.length - 1][0] < y.span[1]) q.push([y.span[1], q[q.length - 1][1]]); }
      else { if (q[0][0] < 24) q.unshift([-60, q[0][1]]); if (q[q.length - 1][0] > 216) q.push([300, q[q.length - 1][1]]); }
      return `<path d="${pd(q)} L${q[q.length - 1][0]} 240 L${q[0][0]} 240 Z" fill="${y.down}"/>`;
    }
    if (y.rainbow) {
      const [cx, cy, r] = y.rainbow;
      return ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => { const k = (r - i * 5.5) / r; return `<path d="${pd(pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]))}" stroke="${c}" stroke-width="5.8" fill="none" stroke-linecap="round"/>`; }).join('');
    }
    if (y.dash) return `<path d="${pd(pts)}" fill="none" stroke="${y.col}" stroke-width="2"/><path d="${pd(pts)}" fill="none" stroke="${y.dash}" stroke-width="10" stroke-dasharray="2.5 2"/>`;
    if (y.petals) {
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      return pts.filter((_, i) => i % Math.max(1, Math.round(pts.length / 12)) === 0).map(p => { const a = Math.atan2(p[1] - cy, p[0] - cx), x = p[0] + Math.cos(a) * 3, yy = p[1] + Math.sin(a) * 3; return `<ellipse cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" rx="5" ry="2.8" fill="${y.fill}" transform="rotate(${(a * 180 / Math.PI).toFixed(0)} ${x.toFixed(1)} ${yy.toFixed(1)})"/>`; }).join('') + `<path d="${pd(pts)} Z" fill="#6d4c41" stroke="${y.col}" stroke-width="2"/>`;
    }
    if (y.fill) return `<path d="${pd(pts)} Z" fill="${y.fill}" stroke="${y.col || 'none'}" stroke-width="${y.w || 3}" stroke-linejoin="round"/>`;
    return `<path d="${pd(pts)}" fill="none" stroke="${y.col || col}" stroke-width="${y.w || 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function start(o) {
    stop();
    if (!document.getElementById('fdCss')) { const c = document.createElement('style'); c.id = 'fdCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lines = o.strokes, styles = o.styles || [], lv = o.level || 2;
    o.root.innerHTML = `<div class="dw fd"><svg viewBox="${o.viewBox || '0 0 240 150'}"><g class="sky"></g><g class="guideart">${o.guideArt || ''}</g><g class="arts"></g>
      <g class="fills"></g><g class="zones"></g><g class="tracks"></g><g class="pieces"></g><g class="lives"></g></svg></div>`;
    const svg = o.root.querySelector('svg');
    const col = j => (styles[j] && styles[j].col) || '#fff', W = j => Math.max(2.5, (styles[j] && styles[j].w) || 3);
    // the band each line may be drawn in (units of the 240-wide picture): wider on the easier levels
    const tol = j => W(j) / 2 + (lv >= 3 ? 5.5 : 7.5);
    svg.querySelector('.zones').innerHTML = lv >= 3 ? '' : lines.map((d, j) => `<path class="zone" data-j="${j}" d="${d}" stroke="${col(j)}" style="stroke-width:${tol(j) * 2}"/>`).join('');
    svg.querySelector('.tracks').innerHTML = lines.map((d, j) => `<path class="track" data-j="${j}" d="${d}" stroke="${col(j)}"/>`).join('');
    // points along each line, every 2 units
    const per = [...svg.querySelectorAll('.track')].map(p => { const L = p.getTotalLength(), pts = []; for (let l = 0; l <= L; l += 2) { const q = p.getPointAtLength(l); pts.push([q.x, q.y]); } return pts; });
    const partOf = []; (o.parts || []).forEach((p, k) => { for (let i = 0; i < p.n; i++) partOf.push(k); });
    const s = { o, svg, per, partOf, covered: per.map(p => p.map(() => null)), lineDone: per.map(() => false), partDone: (o.parts || []).map(() => false),
      done: false, tries: 1, sug: -1, pieces: per.map(() => []) };
    st = s;
    const linesOf = k => partOf.map((kk, j) => kk === k ? j : -1).filter(j => j >= 0);
    // the suggestion: the first part not done yet, a little brighter
    const suggest = (sayIt) => {
      const k = s.partDone.findIndex(d => !d); s.sug = k;
      svg.querySelectorAll('.track, .zone').forEach(t => t.classList.toggle('sug', partOf[+t.dataset.j] === k));
      if (sayIt && k >= 0 && o.say) o.say(`Let's draw ${o.parts[k].name.replace(/^The /, 'the ').replace(/^An? /, m => m.toLowerCase())}!`);
    };
    const finishPart = k => {
      s.partDone[k] = true;
      const g = svg.querySelector('.fills');
      for (const j of linesOf(k)) {
        // their own points, in order along the line (the line itself where they didn't quite reach)
        const pts = per[j].map((q, i) => s.covered[j][i] || q);
        g.insertAdjacentHTML('beforeend', fillFor(styles[j] || {}, pts, col(j)));
        s.pieces[j].forEach(p => p.remove()); s.pieces[j] = [];
        svg.querySelectorAll(`[data-j="${j}"]`).forEach(t => t.classList.add('done'));
      }
      o.sfx && o.sfx('home');
    };
    const judge = async pts => {
      // every point of the stroke goes to the nearest line whose band it's in (finished lines too, so going
      // over one already drawn isn't counted as off the lines)
      const near = pts.map(p => {
        let best = -1, bd = Infinity;
        for (let j = 0; j < per.length; j++) {
          const t = tol(j); let d = Infinity;
          for (const q of per[j]) { const dx = q[0] - p[0], dy = q[1] - p[1]; if (Math.abs(dx) < t && Math.abs(dy) < t) d = Math.min(d, Math.hypot(dx, dy)); }
          if (d <= t && d < bd) { bd = d; best = j; }
        }
        return best;
      });
      const off = near.filter(j => j < 0).length / near.length;
      if (off > 0.3) return false;                 // mostly off the lines: it fades
      let any = false;
      for (let j = 0; j < per.length; j++) {
        if (s.lineDone[j]) continue;
        const mine = pts.filter((_, i) => near[i] === j); if (mine.length < 3) continue;
        any = true;
        const t = tol(j);
        per[j].forEach((q, i) => {
          if (s.covered[j][i]) return;
          let bp = null, bd = t;
          for (const p of mine) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bp = p; } }
          if (bp) s.covered[j][i] = bp;
        });
        // the bits along this line, in its colour
        const runs = []; let run = [];
        pts.forEach((p, i) => { if (near[i] === j) run.push(p); else if (run.length) { runs.push(run); run = []; } });
        if (run.length) runs.push(run);
        for (const r of runs.filter(r => r.length > 1)) {
          const e = document.createElementNS(NS, 'path'); e.setAttribute('class', 'piece'); e.setAttribute('d', pd(r));
          e.setAttribute('stroke', col(j)); e.setAttribute('stroke-width', Math.max(3, W(j)));
          svg.querySelector('.pieces').appendChild(e); s.pieces[j].push(e);
        }
        if (s.covered[j].filter(Boolean).length / per[j].length >= 0.85) s.lineDone[j] = true;
      }
      if (!any) return false;
      o.sfx && o.sfx('pop');
      // any part now finished colours in
      let finished = false;
      (o.parts || []).forEach((p, k) => { if (!s.partDone[k] && linesOf(k).every(j => s.lineDone[j])) { finishPart(k); finished = true; } });
      if (s.partDone.every(Boolean)) { s.done = true; return 'all'; }
      if (finished) suggest(true); else if (s.sug >= 0 && s.partDone[s.sug]) suggest(true);
      return true;
    };
    const finishAll = async () => {
      s.done = true;
      svg.classList.add('scenefin');
      await sleep(500); if (st !== s) return;
      if (o.finale) await o.finale(svg, o.root);
      if (st !== s) return;
      o.onDone && o.onDone({ tries: s.tries });
    };
    // drawing: one finger at a time; a second touch (a palm) is ignored
    let cur = null;
    const local = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
    svg.addEventListener('pointerdown', e => {
      if (cur || s.done) return;
      const p = local(e), live = document.createElementNS(NS, 'path'); live.setAttribute('class', 'live');
      svg.querySelector('.lives').appendChild(live);
      cur = { id: e.pointerId, pts: [p], live };
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    });
    svg.addEventListener('pointermove', e => {
      if (!cur || e.pointerId !== cur.id) return;
      const p = local(e), last = cur.pts[cur.pts.length - 1], d = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (d < 0.8) return;
      if (d > 30) return;                         // a jump (another finger): ignored
      for (let k = 1, n = Math.ceil(d / 1.5); k <= n; k++) cur.pts.push([last[0] + (p[0] - last[0]) * k / n, last[1] + (p[1] - last[1]) * k / n]);
      cur.live.setAttribute('d', pd(cur.pts));
    });
    const up = async e => {
      if (!cur || e.pointerId !== cur.id) return;
      const { pts, live } = cur; cur = null;
      const len = pts.length * 1.5;
      if (len < 5 || e.type === 'pointercancel') { live.remove(); return; }
      const ok = await judge(pts);
      if (ok) live.remove();
      else { s.tries++; live.classList.add('fade'); setTimeout(() => live.remove(), 650); }
      if (ok === 'all') finishAll();
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    (async () => { if (o.say && o.title) await Promise.race([o.say(o.title), sleep(2500)]); if (st === s) suggest(true); })();
    return s;
  }
  function stop() { if (!st) return; st.done = true; st.o.root.innerHTML = ''; st = null; }
  window.FreeDraw = { start, stop, get state() { return st; } };
})();
