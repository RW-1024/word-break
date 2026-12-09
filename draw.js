/* Draw the number / Draw the letter: one big number or letter at a time, in up to three levels. One game goes
   through every level that's ticked, easiest first:
   1 Slide: each stroke is a coloured track with a numbered knob at its start; they slide the knob along the
     track (it stays on the track), stroke 1 then stroke 2.
   2 Draw with a boundary: one stroke at a time. The stroke to draw is bright, with a pale boundary in its own
     colour (the allowed area) and, after a second, a gentle white pulse where it starts (gone once they touch down); the strokes still to come are dull. Most of
     the stroke covered and most of the drawing inside the boundary moves on to the next stroke; going well
     outside it says "Oh!" and that stroke starts again.
   3 Draw on the colours: the same, but no boundary and no start dot: the drawing has to stay on the line.
   Each level ends with the whole shape flashing green.
   Before the first level it can draw the strokes for them in order, each in its own colour.
   window.DrawIt.start({ root, glyph, levels: [1, 2, 3], showStart, showDemo, neat: 'easy'|'normal', say(text),
     sfx(kind), onDone({ tries }) })  ·  window.DrawIt.stop() */
(function () {
  const COLS = ['#1e88e5', '#fb8c00', '#e91e63', '#43a047'];
  /* each stroke is judged the moment the finger lifts, on that one line: cover = how much of the stroke it went
     along, inside = how much of it stayed in the lines, far = how far outside it may stray at most (units) */
  const NEAT = { easy: { cover: 0.8, inside: 0.85, far: 30 }, normal: { cover: 0.88, inside: 0.92, far: 24 } };
  const NS = 'http://www.w3.org/2000/svg';
  const CSS = `
  .dw { position: absolute; inset: 0; background: #0c1424; display: grid; place-items: center; touch-action: none; user-select: none; }
  .dw > svg { height: 86vh; width: min(86vh * .74, 94vw); overflow: visible; touch-action: none; }
  .dw.wide > svg { width: 100vw; height: min(100vw * .625, 100vh); }
  .dw .art { animation: dwArt .5s ease-out; }
  /* pictures drawn in their own colours (o.styles): thin lines in the real colour, a faint picture underneath to
     show how it'll look, and their own lines fill in with colour as each part is finished */
  .dw .guideart { opacity: .16; transition: opacity 1s; pointer-events: none; }
  .dw.styled .gl { display: none; }
  .dw.styled svg .track { opacity: .55; }
  .dw.styled svg .track.done { opacity: 0; }
  .dw.styled svg .track.cur { opacity: 1; }
  .dw.styled .ink { opacity: 1; }
  .dw .fills > * { animation: dwArt .6s ease-out; }
  .dw .scenefin .guideart { opacity: 0; }
  .dw .shapefin :is(.tracks, .gl, .inks, .starts) { opacity: 0; transition: opacity .5s; }
  .dw .scenefin :is(.tracks, .gl, .starts) { opacity: 0; transition: opacity .8s; }

  @keyframes dwArt { from { opacity: 0; } to { opacity: 1; } }
  .dw .sky rect { transition: opacity 1s; }
  .dw .guide { fill: none; stroke: rgba(255,255,255,.16); stroke-width: 26; stroke-linecap: round; stroke-linejoin: round; }
  .dw .lv2 .guide, .dw .lv3 .guide { stroke: transparent; }
  .dw .track { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; opacity: .55; transition: opacity .3s, stroke .3s; }
  .dw :is(.lv2, .lv3) .track { opacity: .28; }
  .dw :is(.lv2, .lv3) .track.cur { opacity: 1; }
  .dw :is(.lv2, .lv3) .track.done { opacity: .9; }
  .dw .zone { fill: none; stroke-width: 30; stroke-linecap: round; stroke-linejoin: round; opacity: .22; }
  .dw .win .track, .dw .win .ink, .dw .win .prog { stroke: #66bb6a !important; opacity: 1 !important; }
  .dw .win .guide { stroke: rgba(102,187,106,.35) !important; }
  .dw .prog { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; }
  .dw .demo { fill: none; stroke-width: 12; stroke-linecap: round; stroke-linejoin: round; }
  .dw .ink { fill: none; stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; stroke: #fff; opacity: .9; transition: stroke .3s; }
  .dw .start circle { stroke: #fff; stroke-width: 2.5; }
  .dw .start text, .dw .knob text { font: 800 9px system-ui, sans-serif; fill: #fff; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .dw .start .pulse, .dw .knob .pulse { animation: dwPulse 1.2s infinite ease-in-out; transform-box: fill-box; transform-origin: center; }
  .dw .start .soft { fill: #fff; stroke: none; opacity: 0; animation: dwSoft 1.6s infinite ease-in-out; transform-box: fill-box; transform-origin: center; pointer-events: none; }
  @keyframes dwSoft { 0%, 100% { transform: scale(.8); opacity: .15; } 50% { transform: scale(1.35); opacity: .55; } }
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
    /* any picture, not only numbers and letters: o.strokes (pen strokes), o.viewBox, o.cols (a colour per stroke),
       o.parts ([{ n: strokes in it, name, art }]: each part colours in with its art once its strokes are done),
       o.title (what it says first), o.finale(svg) (awaited at the very end, before onDone) */
    const strokes = o.strokes || (window.GLYPHS && GLYPHS.write[o.glyph]) || [];
    const levels = (o.levels && o.levels.length ? o.levels : [1]).slice().sort();
    o.root.innerHTML = `<div class="dw ${o.wide ? 'wide' : ''} ${o.styles ? 'styled' : ''}"><svg viewBox="${o.viewBox || '0 0 100 140'}"><g class="sky">${o.sky || ''}</g><g class="back">${o.back || ''}</g><g class="guideart">${o.guideArt || ''}</g><g class="gl">${strokes.map(d => `<path class="guide" d="${d}"/>`).join('')}</g>
      <g class="arts"></g><g class="fills"></g><g class="tracks"></g><g class="demos"></g><g class="inks"></g><g class="starts"></g></svg>
      <div class="lvl">${levels.map(() => '<i></i>').join('')}</div><button class="again" aria-label="Start again">↺</button></div>`;
    const svg = o.root.querySelector('svg');
    // points along each stroke, about every 2.5 units, to check against
    const per = [...o.root.querySelectorAll('.guide')].map(p => { const L = p.getTotalLength(), pts = []; for (let l = 0; l <= L; l += 2.5) { const q = p.getPointAtLength(l); pts.push([q.x, q.y]); } return pts; });
    // which part each stroke belongs to
    const partOf = []; (o.parts || []).forEach((p, k) => { for (let j = 0; j < p.n; j++) partOf.push(k); });
    st = { o, root: o.root, svg, strokes, per, levels, li: 0, inks: [], tries: 1, done: false, busy: true, timer: null, neat: NEAT[o.neat] || NEAT.easy, partOf,
      col: i => (o.cols && o.cols[i]) || COLS[i % COLS.length] };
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
    const W = i => s.o.styles ? Math.max(2.5, s.o.styles[i].w || 3) : null;
    g.innerHTML = s.strokes.map((d, i) => `<path class="zone" data-i="${i}" d="${d}" stroke="${s.col(i)}" style="display:none${W(i) ? `;stroke-width:${W(i) + 12}` : ''}"/>`).join('')
      + s.strokes.map((d, i) => `<path class="track" data-i="${i}" d="${d}" stroke="${s.col(i)}"${W(i) ? ` style="stroke-width:1.3;stroke-dasharray:1.5 3.5"` : ''}/><path class="prog" data-i="${i}" d="${d}" stroke="${s.col(i)}" style="opacity:0"/>`).join('');
    s.svg.querySelector('.fills').innerHTML = ''; s.drawn = []; s.inkOf = [];
    s.svg.classList.remove('win'); s.svg.querySelector('.arts').innerHTML = '';
    s.svg.querySelector('.inks').innerHTML = ''; s.inks = []; s.si = 0; s.cur = 0; s.strokeInk = []; s.drawing = null;
    if (L === 1) { starts(s, false); knob(s); }
    else { s.svg.querySelectorAll('.knob').forEach(k => k.remove()); focus(s); }
  }
  // levels 2 and 3: light up the stroke to draw now (its boundary and start dot on level 2)
  function focus(s) {
    const L = lvl(s);
    s.svg.querySelectorAll('.track').forEach(t => { const i = +t.dataset.i; t.classList.toggle('cur', i === s.si); t.classList.toggle('done', i < s.si); });
    s.svg.querySelectorAll('.zone').forEach(z => z.style.display = L === 2 && +z.dataset.i === s.si ? '' : 'none');
    if (s.si > 0 && s.si < s.strokes.length) sayPart(s);
    hintLater(s);
  }
  /* level 2: a second after the stroke lights up, a gentle white pulse over where it starts; it goes as soon as
     they touch down, and comes back (after a second) only if that stroke has to start again */
  // the last stroke of a part: it colours in
  function partDone(s, i) {
    const k = s.partOf[i]; if (k == null || s.partOf[i + 1] === k) return;
    if (s.o.styles) {        // their own lines, filled in
      const g = s.svg.querySelector('.fills');
      // in drawing order, so a tree's canopy goes over its trunk; their ink for this part moves into the picture
      s.partOf.forEach((kk, j) => { if (kk === k) { g.insertAdjacentHTML('beforeend', ownFill(s, j)); ((s.inkOf || [])[j] || []).forEach(p => p.remove()); } });
      return;
    }
    const g = s.svg.querySelector('.arts'), a = document.createElementNS(NS, 'g');
    a.setAttribute('class', 'art'); a.innerHTML = s.o.parts[k].art; g.appendChild(a);
  }
  /* the colour for one line, from what they drew (or the guide line if they didn't draw it, e.g. a slide level):
     fill closes it with a straight line and fills it; down fills everything below it (hills, the sea);
     rainbow draws the six bands along their arc */
  const pd = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  function ownFill(s, j, style) {
    const y = style || (s.o.styles && s.o.styles[j]) || {}, pts = (s.drawn && s.drawn[j] && s.drawn[j].length > 2) ? s.drawn[j] : s.per[j];
    if (y.down) {
      let q = pts[0][0] <= pts[pts.length - 1][0] ? pts.slice() : pts.slice().reverse();
      if (y.span) {            // half of a long line: fill across its whole half, so the two halves meet
        if (q[0][0] > y.span[0]) q.unshift([y.span[0], q[0][1]]);
        if (q[q.length - 1][0] < y.span[1]) q.push([y.span[1], q[q.length - 1][1]]);
      } else {
        if (q[0][0] < 24) q.unshift([-60, q[0][1]]);
        if (q[q.length - 1][0] > 216) q.push([300, q[q.length - 1][1]]);
      }
      return `<path d="${pd(q)} L${q[q.length - 1][0]} 240 L${q[0][0]} 240 Z" fill="${y.down}"/>`;
    }
    if (y.rainbow) {
      const [cx, cy, r] = y.rainbow;
      return ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => { const k = (r - i * 5.5) / r; return `<path d="${pd(pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]))}" stroke="${c}" stroke-width="5.8" fill="none" stroke-linecap="round"/>`; }).join('');
    }
    if (y.dash) return `<path d="${pd(pts)}" fill="none" stroke="${y.col}" stroke-width="2"/><path d="${pd(pts)}" fill="none" stroke="${y.dash}" stroke-width="10" stroke-dasharray="2.5 2"/>`;   // a fern frond: leaflets along their line
    if (y.petals) {           // a sunflower's head: petals round their circle
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      return pts.filter((_, i) => i % Math.max(1, Math.round(pts.length / 12)) === 0).map(p => { const a = Math.atan2(p[1] - cy, p[0] - cx); return `<ellipse cx="${(p[0] + Math.cos(a) * 3).toFixed(1)}" cy="${(p[1] + Math.sin(a) * 3).toFixed(1)}" rx="5" ry="2.8" fill="${y.fill}" transform="rotate(${(a * 180 / Math.PI).toFixed(0)} ${(p[0] + Math.cos(a) * 3).toFixed(1)} ${(p[1] + Math.sin(a) * 3).toFixed(1)})"/>`; }).join('') + `<path d="${pd(pts)} Z" fill="#6d4c41" stroke="${y.col}" stroke-width="2"/>`;
    }
    if (y.fill) return `<path d="${pd(pts)} Z" fill="${y.fill}" stroke="${y.col || 'none'}" stroke-width="${y.w || 3}" stroke-linejoin="round"/>`;
    return `<path d="${pd(pts)}" fill="none" stroke="${y.col || s.col(j)}" stroke-width="${y.w || 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  // their whole drawing, coloured in, as SVG (Draw shapes uses it for the end)
  const ownPicture = styles => st ? styles.map((y, j) => ownFill(st, j, y)).join('') : '';
  function sayPart(s) {
    if (s.o.names) { const n = s.o.names[s.si]; if (n && s.o.say) s.o.say(n); return; }   // what to say at each stroke, if given
    const k = s.partOf[s.si]; if (k == null || s.partOf[s.si - 1] === k || !s.o.say) return;
    s.o.say(s.o.parts[k].name);
  }
  function hintOff(s) { clearTimeout(s.hintT); const g = s.svg.querySelector('.starts'); if (g && lvl(s) !== 1) g.innerHTML = ''; }
  function hintLater(s) {
    hintOff(s);
    if (lvl(s) !== 2 || s.o.showStart === false || s.si >= s.strokes.length || s.inks.length) return;
    const show = () => {
      if (st !== s || lvl(s) !== 2 || s.si >= s.strokes.length || s.inks.length) return;
      if (s.busy) { s.hintT = setTimeout(show, 300); return; }
      const q = s.per[s.si][0];
      s.svg.querySelector('.starts').innerHTML = `<g class="start"><circle class="soft" cx="${q[0]}" cy="${q[1]}" r="7"/></g>`;
    };
    s.hintT = setTimeout(show, 1000);
  }
  function starts(s, show) {
    const g = s.svg.querySelector('.starts');
    g.innerHTML = !show ? '' : s.strokes.map((d, i) => {
      const q = s.per[i][0];
      return `<g class="start"><circle class="pulse" cx="${q[0]}" cy="${q[1]}" r="6.5" fill="${s.col(i)}"/>${s.strokes.length > 1 ? `<text x="${q[0]}" y="${q[1]}">${i + 1}</text>` : ''}</g>`;
    }).join('');
  }
  // level 1: the knob for the stroke being slid, and the coloured trail behind it
  function knob(s) {
    s.svg.querySelectorAll('.knob').forEach(k => k.remove());
    if (s.si >= s.strokes.length) return;
    const path = s.svg.querySelectorAll('.track')[s.si], q = path.getPointAtLength(s.cur);
    const k = el('g', { class: 'knob' });
    k.innerHTML = `<circle class="${s.cur ? '' : 'pulse'}" cx="${q.x}" cy="${q.y}" r="8.5" fill="${s.col(s.si)}"/>${s.strokes.length > 1 ? `<text x="${q.x}" y="${q.y}">${s.si + 1}</text>` : ''}`;
    s.svg.appendChild(k);
    const prog = s.svg.querySelector(`.prog[data-i="${s.si}"]`), L = path.getTotalLength();
    prog.style.opacity = 1; prog.style.strokeDasharray = `${s.cur} ${L + 10}`;
  }
  // draw each stroke for them, in order, each in its own colour
  async function demo(s) {
    const g = s.svg.querySelector('.demos'); g.innerHTML = '';
    for (const [i, d] of s.strokes.entries()) {
      const p = el('path', { d, class: 'demo', stroke: s.col(i) });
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
      s.o.say && s.o.say(String(s.o.title || s.o.glyph));
      await sleep(s.o.parts ? 2300 : 700); if (st !== s) return;
      if (s.o.showDemo !== false) { await demo(s); if (st !== s) return; }
    }
    s.o.say && s.o.say(s.o.names ? s.o.names[0] : s.o.parts ? s.o.parts[0].name : LINES[lvl(s)]);
    s.busy = false;
    if (lvl(s) === 2) hintLater(s);
  }
  function toLocal(s, e) {
    const pt = s.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(s.svg.getScreenCTM().inverse()); return [q.x, q.y];
  }
  function down(s, e) {
    if (st !== s || s.done || s.busy) return;
    e.preventDefault();
    clearTimeout(s.timer);
    if (lvl(s) === 1) { s.svg.setPointerCapture(e.pointerId); slide(s, e); return; }
    if (s.drawing != null) return;                           // one finger at a time: a palm or second finger is ignored
    const p0 = toLocal(s, e);
    if (s.si < s.per.length && !s.per[s.si].some(b => Math.hypot(p0[0] - b[0], p0[1] - b[1]) < 35)) return;   // a touch well away from the letter (a palm): ignored
    s.svg.setPointerCapture(e.pointerId); hintOff(s);
    s.drawing = e.pointerId;
    const pts = [p0];
    const p = el('path', { class: 'ink' }); s.svg.querySelector('.inks').appendChild(p);
    if (s.o.styles) { const y = s.o.styles[s.si]; p.style.stroke = y.col || s.col(s.si); p.style.strokeWidth = Math.max(2.5, y.w || 3); }
    const draw = () => p.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L'));
    draw();
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      const q = toLocal(s, ev), l = pts[pts.length - 1], d = Math.hypot(q[0] - l[0], q[1] - l[1]);
      if (d > 1.2 && d < 25) { pts.push(q); draw(); }          // a sudden jump is another touch, not drawing
    };
    const up = ev => { if (ev.pointerId !== e.pointerId) return; off(); s.drawing = null; s.inks.push(pts); s.strokeInk.push(p); check(s, pts); };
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
    partDone(s, s.si);
    s.si++; s.cur = 0;
    if (s.si < s.strokes.length) { knob(s); return; }
    s.svg.querySelectorAll('.knob').forEach(k => k.remove());
    levelDone(s);
  }
  // levels 2 and 3, one stroke at a time: most of the stroke covered, and the drawing inside the lines
  const near = (a, list, t) => list.some(b => Math.abs(a[0] - b[0]) < t && Math.abs(a[1] - b[1]) < t && Math.hypot(a[0] - b[0], a[1] - b[1]) < t);
  async function check(s, last) {
    const L = lvl(s), samples = s.per[s.si], w = s.o.styles ? Math.max(2.5, s.o.styles[s.si].w || 3) / 2 : 0;
    const tolInside = s.o.styles ? w + (L === 3 ? 4 : 7) : L === 3 ? 11 : 17, tolCover = s.o.styles ? w + (L === 3 ? 4 : 6) : L === 3 ? 9 : 12;
    // a tiny line (an apple, a flower): a little dash right on it is enough, but not a tap or a big circle
    const tiny = samples.length <= 10 && last.length >= 2 && last.every(a => near(a, samples, tolInside + 2));
    if (last.length < 3 && !tiny) { s.strokeInk.forEach(p => p.remove()); s.strokeInk = []; s.inks = []; return; }
    const dist = a => Math.min(...samples.map(b => Math.hypot(a[0] - b[0], a[1] - b[1])));
    const inside = last.filter(a => near(a, samples, tolInside)).length / last.length;
    const far = Math.max(...last.map(dist)), farMax = s.o.styles ? tolInside * 1.8 : s.neat.far;
    if (s.o.multi) return checkPiece(s, last, samples, { tiny, inside, far, farMax: Math.min(tolInside, 15) + 1, tolCover });   // shapes: every piece stays inside the pale boundary
    const cover = samples.filter(a => near(a, last, tolCover)).length / samples.length;
    s.last = { cover, inside, far: Math.round(far) };
    if (!tiny && (inside < s.neat.inside || far > farMax || cover < s.neat.cover)) {   // outside the lines, or not the whole stroke
      s.busy = true; s.tries++;
      s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say(cover < s.neat.cover && inside >= s.neat.inside && far <= farMax ? 'Oh! All the way along.' : 'Oh! Try again.');
      await sleep(800); if (st !== s) return;
      s.strokeInk.forEach(p => p.remove()); s.strokeInk = []; s.inks = [];
      s.busy = false; hintLater(s); return;
    }
    s.o.sfx && s.o.sfx('pop');
    s.strokeInk.forEach(p => p.setAttribute('stroke', s.col(s.si))); (s.inkOf = s.inkOf || [])[s.si] = s.strokeInk; s.strokeInk = []; s.inks = [];
    s.drawn[s.si] = last;
    partDone(s, s.si);
    s.si++;
    if (s.si < s.strokes.length) { focus(s); return; }
    focus(s); levelDone(s);
  }
  /* shapes (o.multi): as many lines as they like for each shape. Each piece is kept if it stays in the lines, and
     taken away with "Oh!" if it doesn't; the shape is done once all of it is drawn (tighter than the letters, so
     three sides of a square isn't enough) */
  async function checkPiece(s, last, samples, c) {
    if (!c.tiny && (c.inside < 0.9 || c.far > c.farMax)) {
      s.busy = true; s.tries++;
      s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say('Oh! In the lines.');
      const p = s.strokeInk.pop(); s.inks.pop();
      if (p) { p.style.transition = 'opacity .4s'; p.style.opacity = 0; }
      await sleep(600); if (st !== s) return;
      if (p) p.remove();
      s.busy = false; if (!s.inks.length) hintLater(s); return;
    }
    const all = s.inks.flat(), tol = Math.max(5, c.tolCover - 5);
    const cover = samples.filter(a => near(a, all, tol)).length / samples.length;
    s.last = { cover, inside: c.inside, far: Math.round(c.far), pieces: s.inks.length };
    if (cover < 0.9) { s.o.sfx && s.o.sfx('pop'); return; }          // good so far: keep going
    s.o.sfx && s.o.sfx('pop');
    s.strokeInk.forEach(p => p.setAttribute('stroke', s.col(s.si))); (s.inkOf = s.inkOf || [])[s.si] = s.strokeInk; s.strokeInk = []; s.inks = [];
    // their pieces in order round the shape, for colouring it in
    const idx = a => { let k = 0, m = Infinity; samples.forEach((b, i) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < m) { m = d; k = i; } }); return k; };
    s.drawn[s.si] = all.map(a => [idx(a), a]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    partDone(s, s.si);
    s.si++;
    if (s.si < s.strokes.length) { focus(s); return; }
    focus(s); levelDone(s);
  }
  async function levelDone(s) {
    clearTimeout(s.timer);
    s.busy = true;
    if (!s.o.parts) s.svg.classList.add('win');
    s.o.sfx && s.o.sfx('home');
    if (s.li < s.levels.length - 1) {
      s.o.say && s.o.say('Yes!');
      await sleep(1300); if (st !== s) return;
      s.li++; begin(s, false); return;
    }
    hintOff(s); s.done = true; s.svg.classList.add('done'); starts(s, false);
    if (s.o.finale) { await s.o.finale(s.svg, s.root); if (st !== s) return; }
    else { s.o.say && s.o.say(`Yes! ${s.o.title || s.o.glyph}!`); await sleep(1800); if (st !== s) return; }
    s.o.onDone && s.o.onDone({ tries: s.tries, ...(s.last || {}) });
  }
  async function restart(s, sayIt) {
    clearTimeout(s.timer);
    if (s.done) return;
    s.tries++;
    if (sayIt) { s.busy = true; s.o.sfx && s.o.sfx('nope'); s.o.say && s.o.say("Let's try again!"); await sleep(900); if (st !== s) return; }
    begin(s, false);
  }
  function stop() { if (!st) return; clearTimeout(st.timer); clearTimeout(st.hintT); st.o.root.innerHTML = ''; st = null; }
  window.DrawIt = { start, stop, ownPicture, get state() { return st; } };
})();
