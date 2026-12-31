/* Jigsaw puzzle. The whole picture shows for a moment, then breaks into pieces that jumble themselves up beside the
   board. They drag each one to its place: near enough and it clicks in and stays; let go on the wrong place on the
   board and it slides back to the side. Pieces can be let go anywhere off the board, to sort them.
   Three levels (LEVELS): 1 about 3 years, 12 pieces; 2 about 4 years, 24; 3 about 5 years, 40. The easier the
   level, the clearer the faint picture on the board and the nearer enough is near enough; level 1 shows the
   outlines of the pieces too.
   Two extras go with any level. faint: false, no picture on the board at all. turned: the pieces spin as they come off
   and land any way round (a quarter of them the right way up); a tap turns one a quarter turn.
   With either extra the board is somewhere to work things out (s.work): a piece let go in the wrong place stays there,
   pieces that belong side by side join up wherever they are and move and turn as one, and a button sends the loose ones
   back to the side. In its own place, the right way up, a piece still clicks in and stays, behind the loose ones.
   After a while with nobody touching it, one piece wiggles and its place glows.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   Puzzle.start({ root, picture, level, faint, turned, hint, say(text), sayName(), sfx(kind), burst(el), onDone({ tries }) })
     picture: a 4:3 canvas or image       Puzzle.stop() */
(() => {
  const LINES = { start: 'Puzzle!', go: 'Put it together!', turn: 'Tap to turn!', yes: 'Yes!', good: 'Good!', wow: 'Wow!', done: 'You did it!' };
  const LEVELS = { 1: { cols: 4, rows: 3, ghost: 0.42, lines: true, near: 0.55 }, 2: { cols: 6, rows: 4, ghost: 0.28, near: 0.45 }, 3: { cols: 8, rows: 5, ghost: 0.15, near: 0.4 } };
  const TOP = 44, PAD = 14, IDLE = 20000, TAP = 14, TAPMS = 450;   // a tap: moved less than this, and shorter than this
  const NEAR = 0.3, JOIN = 0.28;   // how near its own place, or the piece it belongs beside, is near enough when the board is for working on (in pieces)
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
  .pz .piece.out.far { transition: transform 1.15s cubic-bezier(.25,.7,.35,1); }
  .pz .tidy { position: absolute; z-index: 5; display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 18px 0 12px; border: 0; border-radius: 23px; background: #ffb300; color: #3b2a00; font: 700 18px system-ui, sans-serif; box-shadow: 0 3px 0 #b87f00, 0 6px 14px rgba(0,0,0,.35); cursor: pointer; }
  .pz .tidy[hidden] { display: none; }
  .pz .tidy:active { transform: translateY(2px); box-shadow: 0 1px 0 #b87f00; }
  .pz .tidy svg { width: 30px; height: 30px; }
  .pz.done .tidy { display: none; }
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
    wrap.innerHTML = '<div class="board"><canvas class="ghost"></canvas><canvas class="full on now"></canvas></div><svg class="spot"><path/></svg><button class="tidy" hidden><svg viewBox="0 0 30 30" fill="none" stroke="#3b2a00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15h14M12 9l6 6-6 6M24 5v20"/></svg>Put loose pieces back</button>';
    const edge = () => ({ out: Math.random() < 0.5 ? 1 : -1, shift: (Math.random() - 0.5) * 0.14 });
    const s = st = { o, lv, wrap, board: wrap.querySelector('.board'), tidy: wrap.querySelector('.tidy'), work: o.faint === false || !!o.turned, ready: false, drags: new Map(), tries: 1, placed: 0, z: 10, last: Date.now(),
      vert: Array.from({ length: lv.rows }, () => Array.from({ length: lv.cols - 1 }, edge)), horiz: Array.from({ length: lv.rows - 1 }, () => Array.from({ length: lv.cols }, edge)) };
    s.pieces = [];
    for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) {
      const el = document.createElement('div'); el.className = 'piece wait'; el.innerHTML = '<canvas></canvas>'; wrap.appendChild(el);
      s.pieces.push({ c, r, el, cv: el.firstChild, home: false, rot: (Math.random() - 0.5) * 18, jx: Math.random() - 0.5, jy: Math.random() - 0.5 });
    }
    // next to each other in the picture shouldn't mean next to each other at the side
    shuffle(s.pieces.map((_, i) => i)).forEach((slot, i) => { s.pieces[i].slot = slot; });
    s.groups = s.pieces.map(p => group([p], { c: p.c, r: p.r, x: 0, y: 0, ang: 0 }));
    // on the finger lifting, not on a click: the browser drops the click when a tap comes soon after a drag or wobbles a little
    s.tidy.addEventListener('pointerup', e => { const q = s.tidy.getBoundingClientRect(); if (e.clientX > q.left - 20 && e.clientX < q.right + 20 && e.clientY > q.top - 20 && e.clientY < q.bottom + 20) tidy(s); });
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) { for (const d of s.drags.values()) { d.g.busy = false; if (d.g.held) { d.g.held = null; Object.assign(d.g, d.was); d.g.ps.forEach(p => p.el.classList.remove('held')); } } s.drags.clear(); layout(s); } }, 120); };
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
    // turned: each goes once round, and on to any of the four ways up
    if (o.turned) for (const p of s.pieces) { p.g.ang = (Math.random() < 0.5 ? 1 : -1) * (360 + 90 * Math.floor(Math.random() * 4)); p.el.classList.add('far'); }
    for (const p of shuffle(s.pieces)) { place(s, p); if (Math.random() < 0.5) o.sfx('pop'); await sleep(600 / s.pieces.length); if (st !== s) return; }
    o.say(LINES.go);
    await sleep(o.turned ? 1150 : 700); if (st !== s) return;
    s.pieces.forEach(p => p.el.classList.remove('out', 'far'));
    s.board.querySelector('.full').classList.remove('now');
    s.ready = true; s.last = Date.now();
    s.idle = setInterval(() => idle(s), 1000);
    if (o.turned) setTimeout(() => st === s && s.ready && o.say(LINES.turn), 700);
  }

  /* ---------- sizes: everything is worked out again if the screen changes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const { cols, rows } = s.lv, wide = W >= H, bar = s.work ? 56 : 0, was = s.bw && { bx: s.bx, by: s.by, bw: s.bw, bh: s.bh, wide: s.wide }, dpr = Math.min(2, devicePixelRatio || 1);
    let bw = wide ? Math.min(W * 0.6, (H - TOP - 24 - bar) * 4 / 3) : Math.min(W - 40, (H - TOP) * 0.5 * 4 / 3);   // bar: room under the board for the button
    const cw = s.cw = Math.floor(bw / cols), ch = s.ch = Math.floor(bw * 3 / 4 / rows), bh = ch * rows; bw = cw * cols;
    const bx = s.bx = wide ? 24 : (W - bw) / 2, by = s.by = wide ? Math.max(TOP, (H - bh - bar) / 2) : TOP + 6;
    s.bw = bw; s.bh = bh; s.wide = wide;
    Object.assign(s.board.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' });
    const paint = (cv, alpha, lines) => {
      cv.width = bw * dpr; cv.height = bh * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
      g.globalAlpha = alpha; g.drawImage(s.o.picture, 0, 0, bw, bh); g.globalAlpha = 1;
      if (lines) { g.strokeStyle = 'rgba(60,70,90,.5)'; g.lineWidth = 2; for (const p of s.pieces) { g.save(); g.translate(p.c * cw, p.r * ch); g.stroke(new Path2D(outline(s, p.c, p.r))); g.restore(); } }
    };
    paint(s.board.querySelector('.ghost'), s.o.faint === false ? 0 : s.lv.ghost, s.lv.lines && s.o.faint !== false);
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
    const a = s.side = wide ? { x: bx + bw + 26, y: TOP - 16, w: W - bx - bw - 26 - PAD, h: H - TOP + 16 - PAD } : { x: PAD, y: by + bh + 24 + bar, w: W - 2 * PAD, h: H - by - bh - 24 - bar - PAD };
    const n = s.pieces.length, big = Math.max(cw, ch), pw1 = s.o.turned ? big : cw, ph1 = s.o.turned ? big : ch; let best = null;   // turned: room for it whichever way up
    for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), q = Math.min(a.w / c / pw1, a.h / r / ph1); if (!best || q > best.q) best = { c, r, q }; }
    s.mini = Math.min(1, best.q / 1.22);
    const gw = a.w / best.c, gh = a.h / best.r;
    for (const p of s.pieces) p.spot = { x: a.x + (p.slot % best.c + 0.5 + p.jx * 0.22) * gw, y: a.y + (Math.floor(p.slot / best.c) + 0.5 + p.jy * 0.22) * gh };
    for (const g of s.groups) {
      if (g.on && was) { g.x = bx + (g.x - was.bx) / was.bw * bw; g.y = by + (g.y - was.by) / was.bh * bh; }   // on the board: the same place on it
      else if (g.free) inside(s, g);
      else Object.assign(g, g.ps[0].spot);
      placeAll(s, g);
    }
    if (was && was.wide !== wide) stow(s, s.groups.filter(g => !g.on));   // the screen was turned: the side is somewhere else now
    for (const p of s.pieces) if (p.home) place(s, p);
    Object.assign(s.tidy.style, { left: bx + 'px', top: by + bh + 18 + 'px' });
  }
  const homeX = (s, p) => s.bx + (p.c + 0.5) * s.cw, homeY = (s, p) => s.by + (p.r + 0.5) * s.ch;

  /* ---------- groups: pieces joined to each other. A piece on its own is a group of one ----------
     { ps, c, r, x, y, ang, on, free, held }   x, y: where on the screen the spot (c, r) of the picture is (in pieces,
     the middle of the group); ang: how far it's turned, 0 or 360 being the right way up; on: on the board, full size;
     free: let go at the side somewhere of their own choosing */
  const group = (ps, o) => { const g = Object.assign({ on: false, free: false, held: null }, o, { ps }); ps.forEach(p => { p.g = g; }); return g; };
  // half its width and height on the screen, at scale k
  function half(s, g, k) { let w = 0, h = 0; const t = g.ang % 180 !== 0; for (const p of g.ps) { const d = reach(s, p.c - g.c, p.r - g.r, g.ang, k); w = Math.max(w, Math.abs(d.x) + (t ? s.ch : s.cw) * k / 2); h = Math.max(h, Math.abs(d.y) + (t ? s.cw : s.ch) * k / 2); } return { w, h }; }
  // small at the side; a big group smaller still, so it fits there
  function aside(s, g) { if (g.ps.length < 2) return s.mini; const b = half(s, g, 1); return Math.min(s.mini, (s.side.w / 2 - 4) / b.w, (s.side.h / 2 - 4) / b.h); }
  const scale = (s, g) => g.held ? (g.ps.length > 1 ? 1 : 1.06) : g.on ? 1 : aside(s, g);
  const upright = g => g.ang % 360 === 0;
  // from one spot of the picture to another, on the screen
  function reach(s, dc, dr, ang, k) { const t = ang * Math.PI / 180, x = dc * s.cw * k, y = dr * s.ch * k; return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t) }; }
  function where(s, p) { const g = p.g, d = reach(s, p.c - g.c, p.r - g.r, g.ang, scale(s, g)); return { x: g.x + d.x, y: g.y + d.y }; }
  function place(s, p, ang) {
    const g = p.g, home = p.home || !s.out;
    let x, y, k = 1, a = 0;
    if (home) { x = homeX(s, p); y = homeY(s, p); if (p.home) a = g.ang; }
    else {
      k = scale(s, g); a = ang === undefined ? g.ang : ang;
      const d = reach(s, p.c - g.c, p.r - g.r, a, k); x = g.x + d.x; y = g.y + d.y;
      if (!g.held && !g.on && g.ps.length === 1) a += p.rot;
    }
    p.el.style.transform = `translate(${x - s.cw / 2 - s.k}px, ${y - s.ch / 2 - s.k}px) rotate(${a}deg) scale(${k})`;
  }
  const placeAll = (s, g, ang) => g.ps.forEach(p => place(s, p, ang));
  const front = (s, g, z) => { const v = (z || 10) + ++s.z; g.ps.forEach(p => { p.el.style.zIndex = v; }); };
  // the middle of the group becomes its spot, without it moving
  function centre(s, g) {
    const cs = g.ps.map(p => p.c), rs = g.ps.map(p => p.r), c = (Math.min(...cs) + Math.max(...cs)) / 2, r = (Math.min(...rs) + Math.max(...rs)) / 2, d = reach(s, c - g.c, r - g.r, g.ang, scale(s, g));
    g.x += d.x; g.y += d.y; g.c = c; g.r = r;
  }
  const click = p => { p.el.classList.remove('click'); void p.el.offsetWidth; p.el.classList.add('click'); };
  // over its own place on the board, the right way up: it's in, and stays
  function lock(s, g) {
    const p = g.ps[0], w = where(s, p), near = s.work ? Math.min(NEAR, s.lv.near) : s.lv.near, all = g.ps.length === s.pieces.length;
    if (!g.on || !upright(g) || !(all || Math.abs(w.x - homeX(s, p)) < s.cw * near && Math.abs(w.y - homeY(s, p)) < s.ch * near)) return false;
    s.groups.splice(s.groups.indexOf(g), 1);
    for (const q of g.ps) { q.home = true; q.el.classList.add('in'); click(q); q.el.style.zIndex = 1; place(s, q); }   // behind every loose piece
    const was = s.placed; s.placed += g.ps.length; s.o.sfx('squeak');
    if (s.placed === s.pieces.length) { finish(s); return true; }
    if (!was || Math.floor(was / 4) !== Math.floor(s.placed / 4)) s.o.say([LINES.yes, LINES.good, LINES.wow][Math.floor(s.placed / 4) % 3]);
    return true;
  }
  // next to a piece it belongs beside, both the same way round: they join, wherever they are
  function join(s, g) {
    const k = scale(s, g), near = Math.min(s.cw, s.ch) * k * JOIN;
    for (const h of s.groups) {
      if (h === g || h.held || h.busy || h.on !== g.on || Math.abs(scale(s, h) - k) > 0.001 || (h.ang - g.ang) % 360) continue;
      for (const p of g.ps) for (const q of h.ps) {
        if (Math.abs(p.c - q.c) + Math.abs(p.r - q.r) !== 1) continue;
        const a = where(s, p), b = where(s, q), d = reach(s, p.c - q.c, p.r - q.r, g.ang, k), dx = b.x + d.x - a.x, dy = b.y + d.y - a.y;
        if (Math.hypot(dx, dy) > near) continue;
        g.x += dx; g.y += dy; g.free = true;
        h.ps.forEach(x => { x.g = g; x.el.style.transition = 'none'; });   // the same angle, not a whole turn away
        g.ps.push(...h.ps); s.groups.splice(s.groups.indexOf(h), 1);
        centre(s, g); placeAll(s, g); void s.wrap.offsetWidth; h.ps.forEach(x => { x.el.style.transition = ''; });
        click(p); click(q); return true;
      }
    }
    return false;
  }
  // let go, or turned: does it belong here, or beside something?
  function settle(s, g) {
    placeAll(s, g); front(s, g);
    if (s.work) { let n = 0; while (join(s, g)) n++; if (n) { front(s, g); s.o.sfx('squeak'); } }
    const done = lock(s, g); tidyShow(s); return done;
  }
  // a tap: a quarter turn, about its middle. Joined pieces go round together
  function turn(s, g) {
    const from = g.ang; g.ang += 90; front(s, g); s.o.sfx('pop');
    if (g.ps.length === 1) { settle(s, g); return; }
    const t0 = performance.now(), els = g.ps.map(p => p.el); g.busy = true; els.forEach(e => e.classList.add('held'));
    const step = () => {
      if (st !== s) return;
      const u = Math.min(1, (performance.now() - t0) / 240); placeAll(s, g, from + 90 * (1 - (1 - u) * (1 - u)));
      if (u < 1) { requestAnimationFrame(step); return; }
      els.forEach(e => e.classList.remove('held')); g.busy = false; settle(s, g);
    };
    step();
  }
  /* The button: every loose piece on the board goes back to the side. Joined ones stay joined, each group where it
     covers the least; pieces on their own go to an empty place in the grid. */
  function tidyShow(s) { s.tidy.hidden = !(s.work && s.ready && s.groups.some(g => g.on)); }
  // all of it within the side
  function inside(s, g) { const a = s.side, b = half(s, g, aside(s, g)), fit = (v, from, size, h) => 2 * h > size ? from + size / 2 : clamp(v, from + h, from + size - h); g.x = fit(g.x, a.x, a.w, b.w); g.y = fit(g.y, a.y, a.h, b.h); }
  const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x - a.w, b.x - b.w)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y - a.h, b.y - b.h));
  function stow(s, back) {
    const a = s.side, spot = g => ({ g, x: g.x, y: g.y, ...half(s, g, aside(s, g)) }), there = s.groups.filter(g => !g.on && !g.held && !back.includes(g)).map(spot);
    const put = (g, go) => {
      const b = half(s, g, aside(s, g)); let best = null;
      for (const q of go) { const o = { g, x: q.x, y: q.y, ...b }, n = there.reduce((m, t) => m + over(o, t), 0); if (!best || n < best.n - 1) best = { n, o }; }
      Object.assign(g, { on: false, free: true, x: best.o.x, y: best.o.y }); inside(s, g); there.push(spot(g)); placeAll(s, g); front(s, g); return there[there.length - 1];
    };
    const ones = back.filter(g => g.ps.length === 1);
    for (const g of back.filter(g => g.ps.length > 1).sort((x, y) => y.ps.length - x.ps.length)) {
      const b = half(s, g, aside(s, g)), go = [];
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) go.push({ x: a.x + b.w + (a.w - 2 * b.w) * i / 12, y: a.y + b.h + (a.h - 2 * b.h) * j / 12 });
      const o = put(g, go);
      // pieces it now covers move to an empty place too
      for (const t of there.filter(t => t.g.ps.length === 1 && !t.g.busy && over(o, t) > t.w * t.h * 0.6)) { there.splice(there.indexOf(t), 1); ones.push(t.g); }
    }
    for (const g of ones) put(g, [g.ps[0].spot, ...s.pieces.map(p => p.spot)]);
  }
  function tidy(s) {
    if (st !== s || !s.ready) return;
    s.last = Date.now(); stow(s, s.groups.filter(g => g.on && !g.held && !g.busy)); s.o.sfx('pop'); tidyShow(s);
  }

  /* ---------- dragging ---------- */
  const at = (s, e) => { const r = s.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function down(s, e) {
    if (st !== s || e.target.closest('.tidy')) return;
    s.last = Date.now();
    if (!s.ready) return;
    e.preventDefault();
    // the piece whose middle is nearest the finger, so a neighbour's corner on top doesn't get in the way
    const q = at(s, e); let best = null, bd = 1e9, bw = null;
    for (const p of s.pieces) if (!p.home && !p.g.held && !p.g.busy) {
      const w = where(s, p), k = scale(s, p.g), side = p.g.ang % 180 !== 0, rx = (side ? s.ch : s.cw) * k * 0.62 + 14, ry = (side ? s.cw : s.ch) * k * 0.62 + 14;
      const dx = Math.abs(q.x - w.x), dy = Math.abs(q.y - w.y); if (dx > rx || dy > ry) continue;
      const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p; bw = w; }
    }
    if (!best) return;
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    const g = best.g, k = scale(s, g), d = { p: best, g, x: q.x, y: q.y, t: Date.now(), was: { x: g.x, y: g.y, on: g.on, free: g.free } };
    // held where they took it (on the easy way of playing, by its middle, a little above the finger)
    d.gx = s.work ? (bw.x - q.x) / k : 0; d.gy = s.work ? (bw.y - q.y) / k : -s.ch * 0.12;
    s.drags.set(e.pointerId, d); g.busy = true;
    best.el.classList.remove('wig');
    if (!s.o.turned) lift(s, d, q);   // when a tap turns it, it stays put until the finger moves
  }
  function lift(s, d, q) {
    const g = d.g; g.held = d; g.ps.forEach(p => { p.el.classList.remove('wig', 'click'); p.el.classList.add('held'); }); front(s, g, 1000); s.o.sfx('pop'); follow(s, d, q);
  }
  function follow(s, d, q) {
    const g = d.g, k = scale(s, g), o = reach(s, d.p.c - g.c, d.p.r - g.r, g.ang, k);
    g.x = q.x + d.gx - o.x; g.y = q.y + d.gy - o.y; placeAll(s, g);
  }
  function move(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return;
    s.last = Date.now(); const q = at(s, e);
    if (d.g.held) follow(s, d, q); else if (Math.hypot(q.x - d.x, q.y - d.y) > TAP) lift(s, d, q);
  }
  function up(s, e) {
    const d = s.drags.get(e.pointerId); if (!d) return;
    s.drags.delete(e.pointerId); s.last = Date.now();
    const g = d.g, off = e.type === 'pointercancel'; g.busy = false;
    if (st !== s) return;
    if (!g.held) { if (!off && Date.now() - d.t < TAPMS) turn(s, g); return; }   // held still, then let go: nothing
    const w = where(s, d.p), board = w.x > s.bx - s.cw * 0.4 && w.x < s.bx + s.cw * (s.lv.cols + 0.4) && w.y > s.by - s.ch * 0.4 && w.y < s.by + s.ch * (s.lv.rows + 0.4);
    g.held = null; g.ps.forEach(p => p.el.classList.remove('held'));
    if (off) { Object.assign(g, d.was); placeAll(s, g); front(s, g); return; }
    // let go: the piece they had hold of stays under the finger, on the board or at the side
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; g.on = board; g.free = true;
    const o = reach(s, d.p.c - g.c, d.p.r - g.r, g.ang, scale(s, g)); g.x = clamp(w.x, 30, W - 30) - o.x; g.y = clamp(w.y, 30, H - 30) - o.y;
    if (!g.on && g.ps.length > 1) { const b = half(s, g, aside(s, g)); g.x = clamp(g.x, b.w, W - b.w); g.y = clamp(g.y, b.h, H - b.h); }
    if (s.work) { settle(s, g); return; }
    if (board && !lock(s, g)) { Object.assign(g, d.was); s.tries++; s.o.sfx('nope'); }   // back to where it was
    if (!g.ps[0].home) { placeAll(s, g); front(s, g); }
  }
  // nobody has touched it for a while: one piece wiggles and its place glows
  function idle(s) {
    if (st !== s || s.o.hint === false || s.drags.size || !s.ready || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now() - IDLE / 2;   // again in half the time
    const p = shuffle(s.pieces.filter(x => !x.home))[0]; if (!p) return;
    p.el.classList.remove('wig'); void p.el.offsetWidth; p.el.classList.add('wig'); front(s, p.g);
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
