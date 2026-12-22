/* Jigsaw puzzle. The whole picture shows for a moment, then breaks into pieces that jumble themselves up beside the
   board. They drag each one to its place: near enough and it clicks in and stays; let go on the wrong place on the
   board and it slides back to the side. Pieces can be let go anywhere off the board, to sort them.
   Three levels (LEVELS): 1 about 3 years, 12 pieces; 2 about 4 years, 24; 3 about 5 years, 40. The easier the
   level, the clearer the faint picture on the board and the nearer enough is near enough; level 1 shows the
   outlines of the pieces too.
   After a while with nobody touching it, one piece wiggles and its place glows.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Puzzle.start({ root, picture, level, faint, hint, say(text), sayName(), sfx(kind), burst(el), onDone({ tries }) })
     picture: a 4:3 canvas or image       Puzzle.stop() */
(() => {
  const LINES = { start: 'Puzzle!', go: 'Put it together!', yes: 'Yes!', good: 'Good!', wow: 'Wow!', done: 'You did it!' };
  const LEVELS = { 1: { cols: 4, rows: 3, ghost: 0.42, lines: true, near: 0.55 }, 2: { cols: 6, rows: 4, ghost: 0.28, near: 0.45 }, 3: { cols: 8, rows: 5, ghost: 0.15, near: 0.4 } };
  const TOP = 44, PAD = 14, IDLE = 20000;
  const CSS = `
  .pz { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 100% at 30% 20%, #3d5a80, #1f2f47); touch-action: none; user-select: none; -webkit-user-select: none; }
  .pz .board { position: absolute; background: #dfe6ee; border-radius: 6px; box-shadow: 0 0 0 8px #b98a56, 0 0 0 10px #8d6538, 0 10px 26px rgba(0,0,0,.4); }
  .pz .board canvas { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 6px; }
  .pz .full { opacity: 0; transition: opacity .6s; }
  .pz .full.on { opacity: 1; }
  .pz .full.now { transition: none; }
  .pz .piece { position: absolute; left: 0; top: 0; cursor: grab; will-change: transform; transition: transform .35s cubic-bezier(.3,1.2,.5,1); pointer-events: none; }
  .pz .piece.wait { opacity: 0; }
  .pz .piece.out { transition: transform .8s cubic-bezier(.3,.9,.4,1); }
  .pz .piece.held { transition: none; }
  .pz .piece.in { transition: transform .13s; }
  .pz .piece canvas { display: block; width: 100%; height: 100%; }
  .pz .piece.wig canvas { animation: pzWig .5s ease-in-out 4; }
  @keyframes pzWig { 25% { transform: rotate(-9deg) scale(1.1); } 75% { transform: rotate(9deg) scale(1.1); } }
  .pz .piece.click canvas { animation: pzClick .35s; }
  @keyframes pzClick { 40% { filter: brightness(1.5); transform: scale(1.06); } }
  .pz .spot { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; opacity: 0; }
  .pz .spot.on { animation: pzSpot 1s ease-in-out 2; }
  .pz .spot path { fill: rgba(255,235,59,.55); stroke: #ffb300; stroke-width: 5; }
  @keyframes pzSpot { 50% { opacity: 1; } }
  .pz.done .board { animation: pzDone .7s ease-in-out 3; }
  .pz.done .piece { opacity: 0; transition: opacity .5s; }
  @keyframes pzDone { 0%, 100% { transform: none; } 40% { transform: scale(1.04) rotate(-.6deg); } 70% { transform: scale(1.02) rotate(.6deg); } }
  `;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let st = null;
  const W0 = 1600, H0 = 1200;   // the picture, 4:3
  const canvas = () => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; return c; };
  /* A photo cut to 4:3. rect [x, y, w, h], in fractions: the part that matters (the app's framing). If all of it
     can't fit, the top of it wins, since that's where the face is. */
  function photo(img, rect) {
    const iw = img.naturalWidth, ih = img.naturalHeight, [x, y, w, h] = rect || [0, 0, 1, 1];
    // as close in as the part that matters allows, but never more than twice as close as the whole photo
    const most = Math.min(iw, ih * 4 / 3), cw = Math.min(most, Math.max(w * iw * 1.06, h * ih * 1.06 * 4 / 3, most / 2)), ch = cw * 3 / 4;
    const sx = clamp((x + w / 2) * iw - cw / 2, 0, iw - cw);
    const sy = clamp(h * ih > ch ? y * ih - ch * 0.04 : (y + h / 2) * ih - ch / 2, 0, ih - ch);
    const c = canvas(), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.fillStyle = '#cfe8f5'; g.fillRect(0, 0, W0, H0); g.drawImage(img, sx, sy, cw, ch, 0, 0, W0, H0);
    return c;
  }
  // sun rays, little clouds and balloons (bubbles in the sea), so no two pieces of sky look the same
  function skyBits(sc) {
    const sea = sc.id === 'undersea', part = sc.parts.find(p => p.name === 'The sun'), m = part && part.art.match(/cx="([\d.]+)" cy="([\d.]+)"/);
    const sun = sea ? [120, -40] : m ? [+m[1], +m[2]] : [206, 28], X = x => sun[0] < 120 ? 240 - x : x;   // the balloons go on the other side from the sun
    const ray = i => { const a = i * Math.PI / 14; return `${(sun[0] + 400 * Math.cos(a)).toFixed(1)} ${(sun[1] + 400 * Math.sin(a)).toFixed(1)}`; };
    const rays = Array.from({ length: 14 }, (_, i) => `<path d="M${sun.join(' ')} L${ray(2 * i)} L${ray(2 * i + 1)} Z" fill="#fff" opacity="${sea ? .1 : .28}"/>`).join('');
    const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-12 6 a6 6 0 0 1 1 -11 a8 8 0 0 1 14 -3 a7 7 0 0 1 9 14 Z" fill="#fff" opacity=".9"/>`;
    const balloon = (x, y, c) => `<path d="M${x} ${y + 9} q3 7 0 13 q-3 5 0 9" stroke="#78909c" stroke-width=".8" fill="none"/><path d="M${x - 2} ${y + 11} l2 -3 l2 3 Z" fill="${c}"/><ellipse cx="${x}" cy="${y}" rx="7" ry="9" fill="${c}"/><ellipse cx="${x - 2.4}" cy="${y - 3}" rx="1.6" ry="2.6" fill="#fff" opacity=".6"/>`;
    const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width=".8" opacity=".8"/>`;
    return rays + (sea ? [[34, 20, 5], [48, 38, 3], [200, 16, 6], [186, 36, 3.5], [208, 62, 4], [140, 8, 3], [82, 12, 4], [36, 92, 4]].map(b => bubble(...b)).join('')
      : cloud(X(36), 76, .6) + cloud(X(150), 6, .7) + cloud(X(204), 78, .7) + balloon(X(34), 16, '#e53935') + balloon(X(48), 38, '#8e24aa') + balloon(X(180), 56, '#1e88e5') + balloon(X(72), 8, '#43a047'));
  }
  // a cartoon animal standing in one of the drawn scenes (pictures.js), or swimming in the middle of it
  async function cartoon(img, sc, swim) {
    const c = canvas(), g = c.getContext('2d'), bg = new Image();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="22 -6 196 147" width="${W0}" height="${H0}"><rect x="-200" y="-200" width="640" height="550" fill="${sc.sky}"/>${skyBits(sc)}${sc.parts.filter(p => p.bg).map(p => p.art).join('')}${sc.parts.filter(p => !p.bg).map(p => p.art).join('')}</svg>`;
    await new Promise(r => { bg.onload = bg.onerror = r; bg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    g.fillStyle = sc.sky; g.fillRect(0, 0, W0, H0);
    if (bg.naturalWidth) g.drawImage(bg, 0, 0, W0, H0);
    const z = 900, y = swim ? 170 : H0 - z - 20;
    g.imageSmoothingQuality = 'high';
    if (!swim) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(W0 / 2, y + z * 0.965, z * 0.42, z * 0.05, 0, 0, 7); g.fill(); }
    g.drawImage(img, (W0 - z) / 2, y, z, z);
    return c;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);

  /* ---------- the shapes of the pieces ---------- */
  // half of an edge's knob, across (from its middle) and out, in units of the smaller side of a piece
  const KNOB = [[-.08, 0, -.07, .02, -.07, .06], [-.14, .09, -.17, .25, 0, .25], [.17, .25, .14, .09, .07, .06], [.07, 0, .04, 0, null, 0]];
  // one side from (x0, y0) to (x1, y1); sign: 1 the knob goes out to the left of travel, -1 the other way, 0 straight
  function side(x0, y0, x1, y1, e, sign, m) {
    if (!e) return `L${x1.toFixed(2)} ${y1.toFixed(2)} `;
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = uy * sign, ny = -ux * sign, mid = L / 2 + e.shift * m;
    const P = (a, o) => { const t = a === null ? L : mid + a * m; return `${(x0 + ux * t + nx * o * m).toFixed(2)} ${(y0 + uy * t + ny * o * m).toFixed(2)}`; };
    return `L${P(-.12, 0)} ` + KNOB.map((k, i) => i === 3 ? `C${P(.07, .02)} ${P(.08, 0)} ${P(.12, 0)} L${P(null, 0)} ` : `C${P(k[0], k[1])} ${P(k[2], k[3])} ${P(k[4], k[5])} `).join('');
  }
  // the outline of piece (c, r), with its top left corner at (0, 0)
  function outline(s, c, r) {
    const { cols, rows } = s.lv, w = s.cw, h = s.ch, m = Math.min(w, h), V = s.vert, H = s.horiz;
    const t = r ? H[r - 1][c] : null, b = r < rows - 1 ? H[r][c] : null, l = c ? V[r][c - 1] : null, rt = c < cols - 1 ? V[r][c] : null;
    const flip = e => e && { shift: -e.shift };
    return 'M0 0 ' + side(0, 0, w, 0, t, t && -t.out, m) + side(w, 0, w, h, rt, rt && rt.out, m) + side(w, h, 0, h, flip(b), b && b.out, m) + side(0, h, 0, 0, flip(l), l && -l.out, m) + 'Z';
  }

  async function start(o) {
    stop();
    if (!document.getElementById('pzCss')) { const c = document.createElement('style'); c.id = 'pzCss'; c.textContent = CSS; document.head.appendChild(c); }
    const lv = LEVELS[o.level] || LEVELS[2], wrap = document.createElement('div'); wrap.className = 'pz'; o.root.appendChild(wrap);
    wrap.innerHTML = '<div class="board"><canvas class="ghost"></canvas><canvas class="full on now"></canvas></div><svg class="spot"><path/></svg>';
    const edge = () => ({ out: Math.random() < 0.5 ? 1 : -1, shift: (Math.random() - 0.5) * 0.14 });
    const s = st = { o, lv, wrap, board: wrap.querySelector('.board'), ready: false, drags: new Map(), tries: 1, placed: 0, z: 10, last: Date.now(),
      vert: Array.from({ length: lv.rows }, () => Array.from({ length: lv.cols - 1 }, edge)), horiz: Array.from({ length: lv.rows - 1 }, () => Array.from({ length: lv.cols }, edge)) };
    s.pieces = [];
    for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) {
      const el = document.createElement('div'); el.className = 'piece wait'; el.innerHTML = '<canvas></canvas>'; wrap.appendChild(el);
      s.pieces.push({ c, r, el, cv: el.firstChild, home: false, rot: (Math.random() - 0.5) * 18, jx: Math.random() - 0.5, jy: Math.random() - 0.5 });
    }
    // next to each other in the picture shouldn't mean next to each other at the side
    shuffle(s.pieces.map((_, i) => i)).forEach((slot, i) => { s.pieces[i].slot = slot; });
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) { s.drags.clear(); layout(s); } }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => down(s, e));
    wrap.addEventListener('pointermove', e => move(s, e));
    wrap.addEventListener('pointerup', e => up(s, e));
    wrap.addEventListener('pointercancel', e => up(s, e));
    layout(s);
    // the whole picture first, then it comes apart
    await spoken((async () => { await o.sayName(); if (st === s) await o.say(LINES.start); })(), 1900, 3200); if (st !== s) return;
    s.board.querySelector('.full').classList.remove('on');
    s.pieces.forEach(p => { p.el.classList.remove('wait'); p.el.classList.add('out'); });
    await sleep(450); if (st !== s) return;   // cut into pieces, still in place
    s.out = true;
    for (const p of shuffle(s.pieces)) { place(s, p); if (Math.random() < 0.5) o.sfx('pop'); await sleep(600 / s.pieces.length); if (st !== s) return; }
    o.say(LINES.go);
    await sleep(700); if (st !== s) return;
    s.pieces.forEach(p => p.el.classList.remove('out'));
    s.board.querySelector('.full').classList.remove('now');
    s.ready = true; s.last = Date.now();
    s.idle = setInterval(() => idle(s), 1000);
  }

  /* ---------- sizes: everything is worked out again if the screen changes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const { cols, rows } = s.lv, wide = W >= H, dpr = Math.min(2, devicePixelRatio || 1);
    let bw = wide ? Math.min(W * 0.6, (H - TOP - 24) * 4 / 3) : Math.min(W - 40, (H - TOP) * 0.5 * 4 / 3);
    const cw = s.cw = Math.floor(bw / cols), ch = s.ch = Math.floor(bw * 3 / 4 / rows), bh = ch * rows; bw = cw * cols;
    const bx = s.bx = wide ? 24 : (W - bw) / 2, by = s.by = wide ? Math.max(TOP, (H - bh) / 2) : TOP + 6;
    Object.assign(s.board.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' });
    const paint = (cv, alpha, lines) => {
      cv.width = bw * dpr; cv.height = bh * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
      g.globalAlpha = alpha; g.drawImage(s.o.picture, 0, 0, bw, bh); g.globalAlpha = 1;
      if (lines) { g.strokeStyle = 'rgba(60,70,90,.5)'; g.lineWidth = 2; for (const p of s.pieces) { g.save(); g.translate(p.c * cw, p.r * ch); g.stroke(new Path2D(outline(s, p.c, p.r))); g.restore(); } }
    };
    paint(s.board.querySelector('.ghost'), s.o.faint === false ? 0 : s.lv.ghost, s.lv.lines);
    paint(s.board.querySelector('.full'), 1);
    // each piece: its bit of the picture cut to shape, with a shadow and a light and a dark edge
    const k = s.k = Math.ceil(Math.min(cw, ch) * 0.3), pic = s.o.picture, pw = pic.width, ph = pic.height;
    for (const p of s.pieces) {
      const w = cw + 2 * k, h = ch + 2 * k, path = new Path2D(p.d = outline(s, p.c, p.r)), cv = p.cv;
      p.el.style.width = w + 'px'; p.el.style.height = h + 'px';
      cv.width = w * dpr; cv.height = h * dpr;
      const g = cv.getContext('2d'); g.scale(dpr, dpr); g.translate(k, k);
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5 * dpr; g.shadowOffsetY = 2 * dpr; g.fillStyle = '#888'; g.fill(path); g.restore();
      g.save(); g.clip(path);
      g.drawImage(pic, 0, 0, pw, ph, -p.c * cw, -p.r * ch, bw, bh);
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.5)'; g.translate(1, 1); g.stroke(path);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.translate(-2, -2); g.stroke(path);
      g.restore();
    }
    // the side (or underneath, on a tall screen): a loose grid, one place each, jumbled a little
    const a = s.side = wide ? { x: bx + bw + 26, y: TOP - 16, w: W - bx - bw - 26 - PAD, h: H - TOP + 16 - PAD } : { x: PAD, y: by + bh + 24, w: W - 2 * PAD, h: H - by - bh - 24 - PAD };
    const n = s.pieces.length; let best = null;
    for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), q = Math.min(a.w / c / cw, a.h / r / ch); if (!best || q > best.q) best = { c, r, q }; }
    s.mini = Math.min(1, best.q / 1.22);
    for (const p of s.pieces) {
      if (p.free) { p.x = clamp(p.x, a.x + 20, a.x + a.w - 20); p.y = clamp(p.y, a.y + 20, a.y + a.h - 20); }
      else {
        const gw = a.w / best.c, gh = a.h / best.r;
        p.x = a.x + (p.slot % best.c + 0.5 + p.jx * 0.22) * gw; p.y = a.y + (Math.floor(p.slot / best.c) + 0.5 + p.jy * 0.22) * gh;
      }
      place(s, p);
    }
  }
  const homeX = (s, p) => s.bx + (p.c + 0.5) * s.cw, homeY = (s, p) => s.by + (p.r + 0.5) * s.ch;
  // x, y: the middle of the piece on the screen
  function place(s, p) {
    const held = p.held, home = p.home || !s.out;
    const x = home ? homeX(s, p) : held ? held.x : p.x, y = home ? homeY(s, p) : held ? held.y : p.y, k = home ? 1 : held ? 1.06 : s.mini;
    p.el.style.transform = `translate(${x - s.cw / 2 - s.k}px, ${y - s.ch / 2 - s.k}px) rotate(${home || held ? 0 : p.rot}deg) scale(${k})`;
  }

  /* ---------- dragging ---------- */
  const at = (s, e) => { const r = s.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function down(s, e) {
    if (st !== s) return;
    s.last = Date.now();
    if (!s.ready) return;
    e.preventDefault();
    // the piece whose middle is nearest the finger, so a neighbour's corner on top doesn't get in the way
    const q = at(s, e), rx = s.cw * s.mini * 0.62 + 14, ry = s.ch * s.mini * 0.62 + 14; let best = null, bd = 1e9;
    for (const p of s.pieces) if (!p.home && !p.held) {
      const dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y); if (dx > rx || dy > ry) continue;
      const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    best.held = { x: q.x, y: q.y - s.ch * 0.12 }; s.drags.set(e.pointerId, best);
    best.el.classList.remove('wig'); best.el.classList.add('held'); best.el.style.zIndex = 1000 + ++s.z;
    s.o.sfx('pop'); place(s, best);
  }
  function move(s, e) {
    const p = s.drags.get(e.pointerId); if (!p) return;
    s.last = Date.now();
    const q = at(s, e); p.held = { x: q.x, y: q.y - s.ch * 0.12 }; place(s, p);
  }
  function up(s, e) {
    const p = s.drags.get(e.pointerId); if (!p) return;
    s.drags.delete(e.pointerId); s.last = Date.now();
    const { x, y } = p.held, near = s.lv.near; p.held = null; p.el.classList.remove('held');
    if (st !== s) return;
    if (e.type !== 'pointercancel' && Math.abs(x - homeX(s, p)) < s.cw * near && Math.abs(y - homeY(s, p)) < s.ch * near) {
      p.home = true; p.el.classList.add('in', 'click'); p.el.style.zIndex = 1; place(s, p);
      s.placed++; s.o.sfx('squeak');
      if (s.placed === s.pieces.length) { finish(s); return; }
      if (s.placed === 1 || s.placed % 4 === 0) s.o.say([LINES.yes, LINES.good, LINES.wow][Math.floor(s.placed / 4) % 3]);
      return;
    }
    p.el.style.zIndex = 10 + ++s.z;
    const onBoard = x > s.bx - s.cw * 0.4 && x < s.bx + s.cw * (s.lv.cols + 0.4) && y > s.by - s.ch * 0.4 && y < s.by + s.ch * (s.lv.rows + 0.4);
    if (onBoard) { if (e.type !== 'pointercancel') { s.tries++; s.o.sfx('nope'); } }   // back to where it was
    else { p.free = true; p.x = clamp(x, 30, s.wrap.clientWidth - 30); p.y = clamp(y, 30, s.wrap.clientHeight - 30); }
    place(s, p);
  }
  // nobody has touched it for a while: one piece wiggles and its place glows
  function idle(s) {
    if (st !== s || s.o.hint === false || s.drags.size || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now() - IDLE / 2;   // again in half the time
    const p = shuffle(s.pieces.filter(x => !x.home))[0]; if (!p) return;
    p.el.classList.remove('wig'); void p.el.offsetWidth; p.el.classList.add('wig'); p.el.style.zIndex = 10 + ++s.z;
    const sp = s.wrap.querySelector('.spot'), path = sp.querySelector('path');
    path.setAttribute('d', p.d); sp.style.zIndex = 5; sp.style.transform = `translate(${s.bx + p.c * s.cw}px, ${s.by + p.r * s.ch}px)`;
    sp.classList.remove('on'); void sp.getBoundingClientRect(); sp.classList.add('on');
  }
  async function finish(s) {
    s.ready = false; clearInterval(s.idle);
    await sleep(350); if (st !== s) return;
    s.board.querySelector('.full').classList.add('on'); s.wrap.classList.add('done');
    s.o.sfx('home'); s.o.burst(s.board); setTimeout(() => st === s && s.o.burst(s.board), 700);
    await spoken((async () => { await s.o.say(LINES.done); if (st === s) await s.o.sayName(); })(), 3000, 4500); if (st !== s) return;
    const o = s.o, r = { tries: s.tries }; stop(); o.onDone(r);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.idle); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.Puzzle = { start, stop, photo, cartoon, LINES, LEVELS, _st: () => st };
})();
