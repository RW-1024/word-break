/* Little World: a reward game (just for fun, not a learning game). A small top-down world with a little man.
   - Hold a finger down and he walks towards it. Tap a thing once and he walks over and works it until it's done
     (a tree chopped down, a rock broken up, a stone out of the mountain):
     tree: axe, it falls into a log (log and a sapling seed go into the bag), a stump is left that rots away
     rock: pickaxe, it breaks into three stones, pop pop pop
     grass tuft: scythe, fibre (tufts grow, dry out and die away by themselves over about 20 minutes)
     flower: picked
     mountains (the edge of the world): pickaxe, sparks, a stone now and then; they never break
   - The bag along the bottom has one slot per thing; empty slots are greyed. Drag a sapling onto the ground to
     plant it (it grows into a tree), flowers to throw a splash of flowers, anything else to put it down: he walks
     over and does it there. Dragging doesn't move him; tapping somewhere else instead cancels it.
   - The screen only moves when he leaves the middle third of the screen.
   - Wolves come out now and then; he swings his sword at one that's close by himself. Tapping a wolf is a big
     attack that stuns it with stars. A wolf hit enough times goes poof and leaves a pelt. A stunned wolf he walks
     away from runs off and leaves.
   - The build button (a little house and a hammer) builds things out of what's in the bag (a fire pit, a bench, a
     fence, a scarecrow, a flower box, a well, a tent, a little house): tap one to build it next to him, or drag it to
     a spot; he walks over and hammers it together.
   - The smash button (a sledgehammer) lets him take one down: tap it (the buildings wobble), then tap a building; he
     walks over and smashes it, and it bursts into the things it was built from, which fly back into the bag. So he
     can always get out if he builds himself in.
   - Walking is on a finer grid than the tiles (3 x 3 steps a tile): a tree or stump only blocks its trunk, so he
     (and the wolves) can slip between trees and walk behind them. Rocks, buildings and mountains block their tile.
   - Stay by the mountains too long (a random 6 to 12 s; each hit on a mountain takes 2 s off) and a troll comes
     down, walks up and roars; he runs away from the mountains by himself until they're out of view.
   - No health, no way to lose. The world (what's chopped, planted, picked and in the bag) is saved on the tablet.
   Time in the world (growing, rotting, spawning) only passes while it's played, not while it's paused or closed.
   LittleWorld.start({ root, say(text), sounds, narrate, wolves, troll })  .pause()  .resume()  .stop()
   LittleWorld.reset()  LittleWorld.thumb(w, h) -> data URL  LittleWorld.LINES */
(() => {
  const LINES = {
    tree: 'Tree!', chop: 'Chop!', timber: 'Timber!', rock: 'Rock!', smash: 'Smash!', grass: 'Grass!', swish: 'Swish!',
    flower: 'Flower!', flowers: 'Flowers!', plant: 'Plant!', wolf: 'Wolf!', bonk: 'Bonk!', poof: 'Poof!',
    troll: 'Troll!', run: 'Run!', mountain: 'Mountain!', clink: 'Clink!',
    build: 'Build!', boom: 'Boom!', fire: 'Fire!', bench: 'Bench!', fence: 'Fence!', scarecrow: 'Scarecrow!', flowerbox: 'Flower box!', well: 'Well!', tent: 'Tent!', house: 'House!',
  };
  // things to build, and what each takes from the bag
  const BUILDS = [
    { id: 'firepit', name: 'Fire pit', line: 'fire', cost: { stone: 3, log: 1 } },
    { id: 'bench', name: 'Bench', line: 'bench', cost: { log: 2 } },
    { id: 'fence', name: 'Fence', line: 'fence', cost: { log: 1 } },
    { id: 'scarecrow', name: 'Scarecrow', line: 'scarecrow', cost: { log: 1, fiber: 3 } },
    { id: 'flowerbox', name: 'Flower box', line: 'flowerbox', cost: { log: 2, flower: 3 } },
    { id: 'well', name: 'Well', line: 'well', cost: { stone: 4, log: 1 } },
    { id: 'tent', name: 'Tent', line: 'tent', cost: { pelt: 2, log: 2 } },
    { id: 'house', name: 'Little house', line: 'house', cost: { log: 6, stone: 4, fiber: 2 } },
  ];
  const ITEMS = [
    ['log', 'Log'], ['stone', 'Stone'], ['fiber', 'Fibre'], ['flower', 'Flower'], ['sapling', 'Sapling'], ['pelt', 'Wolf pelt'],
  ];
  const SAVE_KEY = 'littleWorld1';
  const W = 64, H = 48;                 // world size in tiles
  const SPEED = 3.4, WOLF_SPEED = 2.5, TROLL_SPEED = 1.7;   // tiles a second
    const STUMP_ROT = 1200;               // seconds of play before a stump rots away
  const SAPLING_GROW = 180;             // seconds of play for a sapling to become a tree
  const CSS = `
  .lw { position: absolute; inset: 0; overflow: hidden; background: #6fb64f; touch-action: none; user-select: none; -webkit-user-select: none; }
  .lw canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .lw .bag { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; gap: 6px; padding: 6px;
    background: rgba(60,40,22,.78); border: 3px solid #a87a45; border-radius: 14px; z-index: 2; }
  .lw .slot { position: relative; width: 66px; height: 66px; border-radius: 10px; background: rgba(255,240,210,.18); border: 2px solid rgba(255,230,190,.35);
    display: grid; place-items: center; touch-action: none; }
  .lw .slot img { width: 52px; height: 52px; pointer-events: none; transition: transform .15s; }
  .lw .slot b { position: absolute; right: 4px; bottom: 1px; color: #fff; font: 800 18px/1 system-ui, sans-serif; text-shadow: 0 1px 2px #000, 0 0 3px #000; pointer-events: none; }
  .lw .slot.zero img { filter: grayscale(1); opacity: .35; }
  .lw .slot.zero b { display: none; }
  .lw .slot.bump img { transform: scale(1.3); }
  .lw .fly, .lw .ghost { position: absolute; left: 0; top: 0; width: 46px; height: 46px; pointer-events: none; z-index: 3; }
  .lw .ghost { width: 64px; height: 64px; margin: -32px 0 0 -32px; opacity: .9; }
  .lw .bld, .lw .smash { background: rgba(255,214,140,.3); cursor: pointer; }
  .lw .smash { margin-right: 6px; }
  .lw .bld.on { background: rgba(255,214,140,.7); }
  .lw .smash.on { background: rgba(255,110,80,.75); border-color: #ffd0c0; }
  .lw .smash.on img { animation: lwSmash .5s ease-in-out infinite alternate; }
  @keyframes lwSmash { from { transform: rotate(-12deg); } to { transform: rotate(14deg); } }
  .lw .bmenu { position: absolute; left: 50%; bottom: 96px; transform: translateX(-50%); display: none; grid-template-columns: repeat(4, 118px); gap: 8px; padding: 10px;
    background: rgba(60,40,22,.9); border: 3px solid #a87a45; border-radius: 16px; z-index: 4; }
  .lw .bmenu.on { display: grid; }
  .lw .bcard { background: rgba(255,240,210,.16); border: 2px solid rgba(255,230,190,.35); border-radius: 12px; padding: 6px 4px; text-align: center; color: #fff;
    font: 700 13px/1.2 system-ui, sans-serif; touch-action: none; cursor: pointer; }
  .lw .bcard img.pic { width: 70px; height: 70px; display: block; margin: 0 auto 2px; pointer-events: none; }
  .lw .bcard .cost { display: flex; justify-content: center; gap: 4px; margin-top: 3px; pointer-events: none; }
  .lw .bcard .cost span { display: inline-flex; align-items: center; font-size: 13px; }
  .lw .bcard .cost img { width: 20px; height: 20px; }
  .lw .bcard .cost span.short { color: #ffb4a8; }
  .lw .bcard.no { opacity: .45; }
  .lw .bcard.no img.pic { filter: grayscale(.8); }
  @media (max-height: 520px) { .lw .slot { width: 52px; height: 52px; } .lw .slot img { width: 40px; height: 40px; } .lw .bmenu { bottom: 76px; grid-template-columns: repeat(8, 92px); } .lw .bcard img.pic { width: 52px; height: 52px; } }
  `;

  /* ---------- small helpers ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function noise(seed, scale) {   // smooth value noise, 0 to 1
    const r = rng(seed), gw = Math.ceil(W / scale) + 2, gh = Math.ceil(H / scale) + 2, g = Array.from({ length: gw * gh }, r);
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => { const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; };
  }

  /* ---------- sound (made on the spot, nothing to download) ---------- */
  let ac = null, soundsOn = true;
  function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; }
  function noiseBuf(a, secs) { const b = a.createBuffer(1, Math.ceil(a.sampleRate * secs), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function blip(freq, dur, type = 'sine', vol = 0.2, slide = 1, at = 0) {
    const a = soundsOn && audio(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(dur, vol, f1, f2, type = 'bandpass', at = 0) {
    const a = soundsOn && audio(); if (!a) return;
    const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf(a, dur); f.type = type; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + dur);
  }
  const SFX = {
    chop() { hiss(0.09, 0.5, 1800, 600); blip(140, 0.12, 'triangle', 0.35, 0.6); },
    clink() { blip(1900, 0.18, 'triangle', 0.18, 0.97); blip(2600, 0.1, 'sine', 0.1, 1); hiss(0.05, 0.25, 5000, 3000, 'highpass'); },
    crack() { hiss(0.25, 0.5, 900, 200); blip(90, 0.25, 'triangle', 0.35, 0.5); },
    swish() { hiss(0.22, 0.35, 900, 4000); },
    pick() { blip(700, 0.08, 'sine', 0.18, 1.6); },
    pop(i = 0) { blip(500 + i * 160, 0.07, 'sine', 0.22, 1.8); },
    plant() { blip(300, 0.12, 'sine', 0.2, 1.5); hiss(0.12, 0.15, 600, 300, 'lowpass'); },
    timber() { hiss(0.6, 0.35, 400, 120, 'lowpass'); blip(70, 0.4, 'triangle', 0.4, 0.6, 0.45); },
    whack() { hiss(0.07, 0.45, 2500, 900); blip(220, 0.08, 'square', 0.12, 0.6); },
    bonk() { blip(180, 0.3, 'square', 0.18, 0.4); hiss(0.15, 0.5, 2000, 400); blip(900, 0.25, 'sine', 0.15, 1.5, 0.12); },
    yelp() { blip(900, 0.14, 'sawtooth', 0.08, 1.4); },
    growl() { blip(110, 0.3, 'sawtooth', 0.07, 0.8); },
    poof() { hiss(0.35, 0.35, 3000, 500); blip(400, 0.25, 'sine', 0.12, 2); },
    stomp() { blip(60, 0.18, 'sine', 0.5, 0.5); hiss(0.1, 0.2, 300, 100, 'lowpass'); },
    roar() {   // a big bear-ish roar
      const a = soundsOn && audio(); if (!a) return;
      const t = a.currentTime, dur = 1.7, out = a.createGain(), lp = a.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(1800, t + 0.4); lp.frequency.linearRampToValueAtTime(500, t + dur);
      out.gain.setValueAtTime(0.001, t); out.gain.exponentialRampToValueAtTime(0.9, t + 0.15); out.gain.setValueAtTime(0.9, t + dur - 0.5); out.gain.exponentialRampToValueAtTime(0.001, t + dur);
      lp.connect(out).connect(a.destination);
      for (const [f, ty, v] of [[75, 'sawtooth', 0.5], [112, 'sawtooth', 0.35], [151, 'square', 0.15]]) {
        const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        o.type = ty; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.15, t + 0.5); o.frequency.linearRampToValueAtTime(f * 0.7, t + dur);
        lfo.frequency.value = 23; lg.gain.value = f * 0.12; lfo.connect(lg).connect(o.frequency);
        g.gain.value = v; o.connect(g).connect(lp); o.start(t); o.stop(t + dur); lfo.start(t); lfo.stop(t + dur);
      }
      const s = a.createBufferSource(), ng = a.createGain(); s.buffer = noiseBuf(a, dur); ng.gain.value = 0.35; s.connect(ng).connect(lp); s.start(t); s.stop(t + dur);
    },
  };

  /* ---------- drawing (each takes a canvas context, the tile's top-left in px, and the tile size) ---------- */
  function ellipse(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
  function circle(c, x, y, r, col) { ellipse(c, x, y, r, r, col); }
  const shadow = (c, x, y, rx, ry) => ellipse(c, x, y, rx, ry, 'rgba(20,40,10,.25)');
  function grassTile(c, s, v) {
    const r = rng(v * 97 + 5);
    c.fillStyle = ['#77bc54', '#76bb53', '#78bd55', '#76bc54'][v]; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 7; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r() < 0.5 ? '#5fa13f' : '#8fd068'; c.lineWidth = Math.max(1, s / 40);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * s * 0.08, y - s * 0.1); c.stroke(); }
    if (v === 3) for (let i = 0; i < 3; i++) circle(c, r() * s, r() * s, s * 0.025, '#e8f5c8');
  }
  function rockTile(c, s, v) {
    const r = rng(v * 31 + 11);
    c.fillStyle = ['#8a8378', '#857e73', '#8f887c', '#81796e'][v]; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.1)';
      c.beginPath(); c.ellipse(r() * s, r() * s, s * (0.08 + r() * 0.12), s * (0.05 + r() * 0.08), r() * 3, 0, Math.PI * 2); c.fill(); }
  }
  // a mountain peak standing on its tile, about 1.7 tiles tall, with snow on the tall ones
  function drawPeak(c, x, y, s, h) {
    const tall = 1.3 + (h % 5) * 0.12, w = 0.75 + (h % 3) * 0.12, cx = x + s * 0.5, base = y + s * 0.95, top = base - s * tall;
    c.fillStyle = '#6f675d'; c.beginPath(); c.moveTo(cx - s * w, base); c.lineTo(cx - s * 0.05, top); c.lineTo(cx + s * w, base); c.closePath(); c.fill();
    c.fillStyle = '#958d80'; c.beginPath(); c.moveTo(cx - s * w, base); c.lineTo(cx - s * 0.05, top); c.lineTo(cx + s * 0.05, base); c.closePath(); c.fill();
    if (tall > 1.5) { c.fillStyle = '#f4f6f8'; c.beginPath(); c.moveTo(cx - s * 0.05, top); c.lineTo(cx - s * 0.24, top + s * 0.32); c.lineTo(cx - s * 0.08, top + s * 0.24);
      c.lineTo(cx + s * 0.04, top + s * 0.36); c.lineTo(cx + s * 0.18, top + s * 0.28); c.closePath(); c.fill(); }
  }
  function drawBoulders(c, x, y, s, h) {
    const k = h % 3;
    ellipse(c, x + s * 0.5, y + s * 0.78, s * 0.48, s * 0.2, 'rgba(0,0,0,.18)');
    ellipse(c, x + s * (0.35 + k * 0.1), y + s * 0.55, s * 0.36, s * 0.3, '#7d7569');
    ellipse(c, x + s * 0.3, y + s * 0.46, s * 0.2, s * 0.14, '#9d958a');
    ellipse(c, x + s * 0.72, y + s * 0.66, s * 0.24, s * 0.2, '#746c61');
  }
  function drawTree(c, x, y, s, o, now) {
    const shake = o.shake > 0 ? Math.sin(now * 70) * o.shake * s * 0.25 : 0, bx = x + s * 0.5, by = y + s * 0.88;
    c.save();
    if (o.fall != null) { c.translate(bx, by); c.rotate(o.fallDir * Math.min(1, o.fall) ** 2 * Math.PI / 2); c.translate(-bx, -by); }
    else shadow(c, bx, by, s * 0.42, s * 0.14);
    c.fillStyle = '#7a4f2a'; c.fillRect(bx - s * 0.1 + shake * 0.3, by - s * 0.7, s * 0.2, s * 0.72);
    c.fillStyle = '#5e3c1f'; c.fillRect(bx + s * 0.03 + shake * 0.3, by - s * 0.7, s * 0.07, s * 0.72);
    const cx = bx + shake, cy = by - s * 1.05;
    if (o.v === 1) {   // pine
      for (let i = 0; i < 3; i++) { const w = s * (0.62 - i * 0.14), ty = cy - s * 0.15 - i * s * 0.34;
        c.fillStyle = i % 2 ? '#2f7a45' : '#286b3c'; c.beginPath(); c.moveTo(cx - w, ty + s * 0.5); c.lineTo(cx, ty - s * 0.3); c.lineTo(cx + w, ty + s * 0.5); c.closePath(); c.fill(); }
    } else {
      circle(c, cx - s * 0.28, cy + s * 0.08, s * 0.36, '#3c8a3a'); circle(c, cx + s * 0.28, cy + s * 0.08, s * 0.36, '#3c8a3a');
      circle(c, cx, cy - s * 0.2, s * 0.42, '#46a044'); circle(c, cx - s * 0.12, cy - s * 0.3, s * 0.2, '#5cb954');
      if (o.v === 2) for (const [ax, ay] of [[-0.25, 0], [0.2, -0.25], [0.15, 0.15]]) circle(c, cx + s * ax, cy + s * ay, s * 0.06, '#e2412f');
    }
    c.restore();
  }
  function drawStump(c, x, y, s, o, t) {
    const fade = clamp((STUMP_ROT - (t - o.born)) / 30, 0, 1); c.globalAlpha = fade;
    shadow(c, x + s * 0.5, y + s * 0.84, s * 0.3, s * 0.1);
    c.fillStyle = '#7a4f2a'; c.fillRect(x + s * 0.3, y + s * 0.58, s * 0.4, s * 0.26);
    ellipse(c, x + s * 0.5, y + s * 0.58, s * 0.2, s * 0.08, '#c9a06a'); ellipse(c, x + s * 0.5, y + s * 0.58, s * 0.1, s * 0.04, '#a87d4c');
    c.globalAlpha = 1;
  }
  function drawSapling(c, x, y, s, o, t) {
    const g = clamp((t - o.born) / SAPLING_GROW, 0, 1), k = 0.35 + g * 0.65, bx = x + s * 0.5, by = y + s * 0.85;
    shadow(c, bx, by, s * 0.18 * k, s * 0.06);
    c.strokeStyle = '#6b4a25'; c.lineWidth = s * 0.06 * k; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - s * 0.5 * k); c.stroke();
    if (g < 0.34) { ellipse(c, bx - s * 0.1, by - s * 0.45 * k, s * 0.1, s * 0.05, '#5cb954'); ellipse(c, bx + s * 0.1, by - s * 0.5 * k, s * 0.1, s * 0.05, '#5cb954'); }
    else { circle(c, bx, by - s * 0.6 * k, s * 0.26 * k, '#46a044'); circle(c, bx - s * 0.06, by - s * 0.66 * k, s * 0.12 * k, '#5cb954'); }
  }
  function drawRock(c, x, y, s, o) {
    const cx = x + s * 0.5, cy = y + s * 0.62, shake = o.shake > 0 ? Math.sin(performance.now() / 15) * o.shake * s * 0.12 : 0;
    shadow(c, cx, y + s * 0.84, s * 0.4, s * 0.12);
    c.fillStyle = '#8d8a86'; c.beginPath();
    c.moveTo(cx - s * 0.38 + shake, cy + s * 0.2); c.lineTo(cx - s * 0.34 + shake, cy - s * 0.1); c.lineTo(cx - s * 0.12 + shake, cy - s * 0.3);
    c.lineTo(cx + s * 0.2 + shake, cy - s * 0.26); c.lineTo(cx + s * 0.38 + shake, cy); c.lineTo(cx + s * 0.32 + shake, cy + s * 0.22); c.closePath(); c.fill();
    c.fillStyle = '#b3b0ab'; c.beginPath(); c.moveTo(cx - s * 0.3 + shake, cy - s * 0.08); c.lineTo(cx - s * 0.1 + shake, cy - s * 0.26); c.lineTo(cx + s * 0.12 + shake, cy - s * 0.22); c.lineTo(cx - s * 0.05 + shake, cy - s * 0.05); c.closePath(); c.fill();
    if (o.hp < 3) { c.strokeStyle = '#3e3b38'; c.lineWidth = Math.max(1.5, s * 0.03); c.beginPath(); c.moveTo(cx + shake, cy - s * 0.25); c.lineTo(cx - s * 0.06 + shake, cy - s * 0.05); c.lineTo(cx + s * 0.06 + shake, cy + s * 0.1);
      if (o.hp < 2) { c.moveTo(cx - s * 0.06 + shake, cy - s * 0.05); c.lineTo(cx - s * 0.25 + shake, cy + s * 0.05); c.moveTo(cx + s * 0.06 + shake, cy + s * 0.1); c.lineTo(cx + s * 0.25 + shake, cy + s * 0.15); }
      c.stroke(); }
  }
  function drawGrass(c, x, y, s, o, t) {
    const age = t - o.born, grow = clamp(age / 20, 0.2, 1), wither = clamp((age - (o.life - 200)) / 180, 0, 1), gone = clamp((age - (o.life - 20)) / 20, 0, 1), k = grow * (1 - gone * 0.8);
    const col = wither > 0 ? `rgb(${Math.round(70 + wither * 120)},${Math.round(150 - wither * 10)},${Math.round(50 - wither * 20)})` : '#3f9a35';
    const bx = x + s * 0.5, by = y + s * 0.82, sway = Math.sin(performance.now() / 500 + o.x) * s * 0.03;
    c.strokeStyle = col; c.lineWidth = Math.max(2, s * 0.05); c.lineCap = 'round';
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(bx + i * s * 0.06, by); c.quadraticCurveTo(bx + i * s * 0.1, by - s * 0.3 * k, bx + i * s * 0.16 + sway, by - s * (0.5 - Math.abs(i) * 0.06) * k); c.stroke(); }
  }
  const FLOWER_COLS = ['#e8433a', '#f6c61d', '#ef7fb3', '#9a6ae0', '#ffffff', '#f08a24'];
  function drawFlower(c, x, y, s, o, t) {
    const g = clamp((t - (o.born || -9)) / 0.6, 0.2, 1), bx = x + s * (0.35 + (o.v % 3) * 0.15), by = y + s * 0.8, hy = by - s * 0.32 * g;
    c.strokeStyle = '#3f8a30'; c.lineWidth = Math.max(1.5, s * 0.035); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, hy); c.stroke();
    ellipse(c, bx + s * 0.06, by - s * 0.12 * g, s * 0.06, s * 0.03, '#4fa53c');
    const pr = s * 0.09 * g, col = FLOWER_COLS[o.v % FLOWER_COLS.length];
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; circle(c, bx + Math.cos(a) * pr * 1.2, hy + Math.sin(a) * pr * 1.2, pr, col); }
    circle(c, bx, hy, pr * 0.8, o.v % FLOWER_COLS.length === 1 ? '#c26a12' : '#f7d33a');
  }
  function drawBuild(c, x, y, s, o, now) {
    const b = BUILDS[o.v] || BUILDS[0], cx = x + s * 0.5, by = y + s * 0.88;
    const rect = (col, x0, y0, w, h) => { c.fillStyle = col; c.fillRect(x0, y0, w, h); };
    const tri = (col, pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
    if (b.id === 'firepit') {
      ellipse(c, cx, by - s * 0.1, s * 0.5, s * 0.22, 'rgba(255,170,60,.18)');
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ellipse(c, cx + Math.cos(a) * s * 0.3, by - s * 0.1 + Math.sin(a) * s * 0.13, s * 0.09, s * 0.06, i % 2 ? '#8d8a86' : '#a7a39d'); }
      c.save(); c.translate(cx, by - s * 0.12); c.rotate(0.5); rect('#7a4f2a', -s * 0.22, -s * 0.04, s * 0.44, s * 0.08); c.rotate(-1); rect('#6b4424', -s * 0.22, -s * 0.04, s * 0.44, s * 0.08); c.restore();
      for (const [dx, h, col, ph] of [[-0.08, 0.34, '#f08a24', 0], [0.08, 0.3, '#f08a24', 2], [0, 0.42, '#e8433a', 1], [0, 0.24, '#ffd54a', 3]]) {
        const fl = 1 + Math.sin(now * 9 + ph) * 0.12, fx = cx + s * dx + Math.sin(now * 5 + ph) * s * 0.02, fy = by - s * 0.14;
        c.fillStyle = col; c.beginPath(); c.moveTo(fx - s * 0.09, fy); c.quadraticCurveTo(fx - s * 0.1, fy - s * h * fl * 0.6, fx, fy - s * h * fl); c.quadraticCurveTo(fx + s * 0.1, fy - s * h * fl * 0.6, fx + s * 0.09, fy); c.closePath(); c.fill();
      }
    } else if (b.id === 'bench') {
      shadow(c, cx, by, s * 0.45, s * 0.1);
      rect('#5e3c1f', cx - s * 0.36, by - s * 0.28, s * 0.07, s * 0.28); rect('#5e3c1f', cx + s * 0.29, by - s * 0.28, s * 0.07, s * 0.28);
      rect('#8a5a2e', cx - s * 0.44, by - s * 0.34, s * 0.88, s * 0.1);
      rect('#5e3c1f', cx - s * 0.36, by - s * 0.66, s * 0.06, s * 0.34); rect('#5e3c1f', cx + s * 0.3, by - s * 0.66, s * 0.06, s * 0.34);
      rect('#9a6a3a', cx - s * 0.44, by - s * 0.62, s * 0.88, s * 0.09); rect('#9a6a3a', cx - s * 0.44, by - s * 0.48, s * 0.88, s * 0.07);
    } else if (b.id === 'fence') {
      rect('#8a5a2e', x, by - s * 0.5, s, s * 0.08); rect('#8a5a2e', x, by - s * 0.28, s, s * 0.08);
      for (const fx of [x + s * 0.1, x + s * 0.82]) { rect('#6b4424', fx, by - s * 0.62, s * 0.09, s * 0.62); tri('#6b4424', [fx, by - s * 0.62, fx + s * 0.045, by - s * 0.7, fx + s * 0.09, by - s * 0.62]); }
    } else if (b.id === 'scarecrow') {
      shadow(c, cx, by, s * 0.25, s * 0.08);
      rect('#7a4f2a', cx - s * 0.04, by - s * 1.05, s * 0.08, s * 1.05); rect('#7a4f2a', cx - s * 0.4, by - s * 0.82, s * 0.8, s * 0.07);
      tri('#c0392b', [cx - s * 0.24, by - s * 0.82, cx + s * 0.24, by - s * 0.82, cx + s * 0.18, by - s * 0.42, cx - s * 0.18, by - s * 0.42]);
      for (const sx of [-0.44, 0.38]) { c.strokeStyle = '#e8c36a'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(cx + s * sx, by - s * 0.8); c.lineTo(cx + s * (sx + 0.06), by - s * 0.7); c.stroke(); }
      circle(c, cx, by - s * 1.02, s * 0.15, '#e8c36a'); circle(c, cx - s * 0.05, by - s * 1.04, s * 0.02, '#3e2a1a'); circle(c, cx + s * 0.05, by - s * 1.04, s * 0.02, '#3e2a1a');
      ellipse(c, cx, by - s * 1.12, s * 0.24, s * 0.05, '#6b4424'); rect('#6b4424', cx - s * 0.12, by - s * 1.32, s * 0.24, s * 0.2);
    } else if (b.id === 'flowerbox') {
      shadow(c, cx, by, s * 0.45, s * 0.1);
      for (let i = 0; i < 6; i++) { const fx = cx - s * 0.33 + i * s * 0.13, fy = by - s * 0.42 - (i % 2) * s * 0.08;
        c.strokeStyle = '#3f8a30'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(fx, by - s * 0.28); c.lineTo(fx, fy); c.stroke();
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; circle(c, fx + Math.cos(a) * s * 0.05, fy + Math.sin(a) * s * 0.05, s * 0.045, FLOWER_COLS[i % FLOWER_COLS.length]); }
        circle(c, fx, fy, s * 0.03, '#f7d33a'); }
      rect('#8a5a2e', cx - s * 0.44, by - s * 0.3, s * 0.88, s * 0.3); rect('#6b4424', cx - s * 0.44, by - s * 0.3, s * 0.88, s * 0.06);
    } else if (b.id === 'well') {
      shadow(c, cx, by, s * 0.45, s * 0.12);
      rect('#8d8a86', cx - s * 0.36, by - s * 0.42, s * 0.72, s * 0.42); ellipse(c, cx, by, s * 0.36, s * 0.08, '#7d7a76');
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rect(r % 2 ? '#a7a39d' : '#9a968f', cx - s * 0.34 + k * s * 0.18 + (r % 2) * s * 0.06, by - s * 0.4 + r * s * 0.13, s * 0.15, s * 0.1);
      ellipse(c, cx, by - s * 0.42, s * 0.36, s * 0.1, '#6f6b66'); ellipse(c, cx, by - s * 0.42, s * 0.28, s * 0.07, '#2f5d8a');
      rect('#6b4424', cx - s * 0.36, by - s * 1.02, s * 0.06, s * 0.6); rect('#6b4424', cx + s * 0.3, by - s * 1.02, s * 0.06, s * 0.6);
      tri('#a0522d', [cx - s * 0.5, by - s * 0.98, cx, by - s * 1.3, cx + s * 0.5, by - s * 0.98]);
      c.strokeStyle = '#4e342e'; c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(cx, by - s * 0.96); c.lineTo(cx, by - s * 0.62); c.stroke(); rect('#8a5a2e', cx - s * 0.06, by - s * 0.66, s * 0.12, s * 0.1);
    } else if (b.id === 'tent') {
      shadow(c, cx, by, s * 0.55, s * 0.13);
      tri('#9aa0a8', [cx - s * 0.55, by, cx, by - s * 0.95, cx + s * 0.55, by]); tri('#80868e', [cx, by - s * 0.95, cx + s * 0.55, by, cx + s * 0.18, by]);
      tri('#4a4038', [cx - s * 0.16, by, cx, by - s * 0.5, cx + s * 0.16, by]);
      rect('#6b4424', cx - s * 0.02, by - s * 1.08, s * 0.04, s * 0.16);
    } else if (b.id === 'house') {
      shadow(c, cx, by, s * 0.72, s * 0.15);
      rect('#f3e1bf', cx - s * 0.62, by - s * 0.78, s * 1.24, s * 0.78); rect('#e2cda5', cx - s * 0.62, by - s * 0.12, s * 1.24, s * 0.12);
      rect('#8a5a2e', cx + s * 0.25, by - s * 1.42, s * 0.16, s * 0.4);
      tri('#c9a24a', [cx - s * 0.78, by - s * 0.74, cx, by - s * 1.38, cx + s * 0.78, by - s * 0.74]);
      c.strokeStyle = '#a8842f'; c.lineWidth = s * 0.025; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(cx - s * 0.78 + i * s * 0.18, by - s * 0.74 - i * s * 0.15); c.lineTo(cx + s * 0.78 - i * s * 0.18, by - s * 0.74 - i * s * 0.15); c.stroke(); }
      rect('#7a4f2a', cx - s * 0.14, by - s * 0.46, s * 0.28, s * 0.46); circle(c, cx + s * 0.08, by - s * 0.22, s * 0.025, '#f7d33a');
      const glow = 0.75 + Math.sin(now * 2) * 0.08;
      rect(`rgba(255,214,110,${glow})`, cx - s * 0.5, by - s * 0.56, s * 0.24, s * 0.2); rect(`rgba(255,214,110,${glow})`, cx + s * 0.26, by - s * 0.56, s * 0.24, s * 0.2);
      c.strokeStyle = '#7a4f2a'; c.lineWidth = s * 0.03; for (const wx of [cx - s * 0.38, cx + s * 0.38]) { c.beginPath(); c.moveTo(wx, by - s * 0.56); c.lineTo(wx, by - s * 0.36); c.stroke(); }
      for (let i = 0; i < 3; i++) { const k = (now * 0.35 + i / 3) % 1; c.globalAlpha = (1 - k) * 0.5; circle(c, cx + s * 0.33 + Math.sin(k * 6 + i) * s * 0.06, by - s * 1.48 - k * s * 0.6, s * (0.06 + k * 0.08), '#e6e6e6'); }
      c.globalAlpha = 1;
    }
  }
  // a thing from the bag, drawn at (cx, cy) about size s across
  function drawItem(c, item, cx, cy, s) {
    if (item === 'log') {
      c.fillStyle = '#7a4f2a'; c.fillRect(cx - s * 0.4, cy - s * 0.16, s * 0.75, s * 0.32);
      c.fillStyle = '#5e3c1f'; c.fillRect(cx - s * 0.4, cy + s * 0.06, s * 0.75, s * 0.1);
      ellipse(c, cx + s * 0.35, cy, s * 0.1, s * 0.16, '#d2a970'); ellipse(c, cx + s * 0.35, cy, s * 0.05, s * 0.08, '#a87d4c');
    } else if (item === 'stone') {
      ellipse(c, cx, cy + s * 0.04, s * 0.34, s * 0.26, '#8d8a86'); ellipse(c, cx - s * 0.08, cy - s * 0.06, s * 0.16, s * 0.1, '#b9b6b1');
    } else if (item === 'fiber') {
      c.strokeStyle = '#4fa53c'; c.lineWidth = s * 0.07; c.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(cx + i * s * 0.07, cy + s * 0.32); c.quadraticCurveTo(cx + i * s * 0.12, cy, cx + i * s * 0.2, cy - s * 0.34); c.stroke(); }
      c.fillStyle = '#c9a06a'; c.fillRect(cx - s * 0.2, cy + s * 0.08, s * 0.4, s * 0.1);
    } else if (item === 'flower') {
      c.strokeStyle = '#3f8a30'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(cx, cy + s * 0.4); c.lineTo(cx, cy); c.stroke();
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; circle(c, cx + Math.cos(a) * s * 0.15, cy - s * 0.08 + Math.sin(a) * s * 0.15, s * 0.12, '#ef7fb3'); }
      circle(c, cx, cy - s * 0.08, s * 0.1, '#f7d33a');
    } else if (item === 'sapling') {
      ellipse(c, cx, cy + s * 0.28, s * 0.26, s * 0.1, '#8a5a2e');
      c.strokeStyle = '#6b4a25'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(cx, cy + s * 0.26); c.lineTo(cx, cy - s * 0.1); c.stroke();
      ellipse(c, cx - s * 0.14, cy - s * 0.12, s * 0.16, s * 0.08, '#5cb954'); ellipse(c, cx + s * 0.14, cy - s * 0.2, s * 0.16, s * 0.08, '#46a044');
    } else if (item === 'pelt') {
      c.fillStyle = '#8b8f96'; c.beginPath(); c.moveTo(cx - s * 0.36, cy - s * 0.2); c.lineTo(cx - s * 0.18, cy - s * 0.34); c.lineTo(cx + s * 0.18, cy - s * 0.34);
      c.lineTo(cx + s * 0.36, cy - s * 0.2); c.lineTo(cx + s * 0.26, cy + s * 0.3); c.lineTo(cx, cy + s * 0.4); c.lineTo(cx - s * 0.26, cy + s * 0.3); c.closePath(); c.fill();
      ellipse(c, cx, cy, s * 0.14, s * 0.22, '#b7bbc2');
    }
  }
  const TOOLS = {
    axe(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.5, s * 0.06, s * 0.5); c.fillStyle = '#c7ccd4'; c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 0.2, -s * 0.56); c.lineTo(s * 0.2, -s * 0.34); c.lineTo(0, -s * 0.4); c.closePath(); c.fill(); },
    pick(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.5, s * 0.06, s * 0.5); c.strokeStyle = '#9aa1ab'; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * 0.22, -s * 0.38); c.quadraticCurveTo(0, -s * 0.6, s * 0.22, -s * 0.38); c.stroke(); },
    scythe(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.55, s * 0.06, s * 0.55); c.fillStyle = '#d3d8de'; c.beginPath(); c.moveTo(0, -s * 0.55); c.quadraticCurveTo(s * 0.32, -s * 0.6, s * 0.38, -s * 0.3); c.quadraticCurveTo(s * 0.26, -s * 0.48, 0, -s * 0.47); c.closePath(); c.fill(); },
    sword(c, s) { c.fillStyle = '#e4e8ee'; c.beginPath(); c.moveTo(-s * 0.04, -s * 0.12); c.lineTo(0, -s * 0.62); c.lineTo(s * 0.04, -s * 0.12); c.closePath(); c.fill(); c.fillStyle = '#c99a2e'; c.fillRect(-s * 0.12, -s * 0.13, s * 0.24, s * 0.05); c.fillStyle = '#6b4a25'; c.fillRect(-s * 0.03, -s * 0.08, s * 0.06, s * 0.12); },
    hammer(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.03, -s * 0.48, s * 0.06, s * 0.48); c.fillStyle = '#7d848e'; c.fillRect(-s * 0.13, -s * 0.56, s * 0.26, s * 0.12); },
    sledge(c, s) { c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.035, -s * 0.66, s * 0.07, s * 0.72); c.fillStyle = '#5f6670'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.44, s * 0.22);
      c.fillStyle = '#8a929c'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.44, s * 0.06); c.fillStyle = '#4a5058'; c.fillRect(-s * 0.22, -s * 0.84, s * 0.05, s * 0.22); c.fillRect(s * 0.17, -s * 0.84, s * 0.05, s * 0.22); },
    hand() {},
  };
  function drawMan(c, px, py, s, p, now) {
    const walk = p.moving ? Math.sin(p.walkT * 14) : 0, flip = p.face === 'left' ? -1 : 1, back = p.face === 'up', side = p.face === 'left' || p.face === 'right';
    const fl = p.flinch > 0 ? Math.sin(now * 60) * s * 0.03 : 0;
    shadow(c, px, py, s * 0.26, s * 0.09);
    c.save(); c.translate(px + fl, py);
    // legs
    c.fillStyle = '#3d4a6b'; c.fillRect(-s * 0.13, -s * 0.28 + Math.max(0, walk) * s * 0.06, s * 0.1, s * 0.26 - Math.max(0, walk) * s * 0.06);
    c.fillRect(s * 0.03, -s * 0.28 + Math.max(0, -walk) * s * 0.06, s * 0.1, s * 0.26 - Math.max(0, -walk) * s * 0.06);
    c.fillStyle = '#4b2e17'; c.fillRect(-s * 0.14, -s * 0.05, s * 0.12, s * 0.06); c.fillRect(s * 0.02, -s * 0.05, s * 0.12, s * 0.06);
    // the tool, behind him when facing up
    const drawTool = () => {
      if (!p.tool || p.tool === 'hand') return;
      let a;
      if (p.spin > 0) a = (1 - p.spin) * Math.PI * 2;                       // big spin attack
      else if (p.swing > 0) a = (-1.7 + (1 - p.swing) * 2.6) * flip;         // a swing, back then down
      else a = 0.5 * flip;
      c.save(); c.translate(s * 0.2 * flip, -s * 0.48); c.rotate(a); c.scale(flip, 1); TOOLS[p.tool](c, s); c.restore();
    };
    if (back) drawTool();
    // body
    c.fillStyle = '#3c7fd1'; c.beginPath(); c.roundRect ? c.roundRect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38, s * 0.08) : c.rect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38); c.fill();
    c.fillStyle = '#8a5a2e'; c.fillRect(-s * 0.18, -s * 0.32, s * 0.36, s * 0.05);
    // arms
    c.fillStyle = '#3c7fd1'; c.fillRect(-s * 0.25, -s * 0.58 - walk * s * 0.03, s * 0.08, s * 0.24); c.fillRect(s * 0.17, -s * 0.58 + walk * s * 0.03, s * 0.08, s * 0.24);
    // head
    circle(c, 0, -s * 0.78, s * 0.19, '#f2c79b');
    // hair and hat
    c.fillStyle = '#6b3d1c'; if (back) { c.beginPath(); c.arc(0, -s * 0.78, s * 0.19, 0, Math.PI * 2); c.fill(); }
    ellipse(c, 0, -s * 0.9, s * 0.3, s * 0.08, '#d9b45a'); ellipse(c, 0, -s * 0.97, s * 0.16, s * 0.1, '#e8c66a');
    c.fillStyle = '#b8902f'; c.fillRect(-s * 0.16, -s * 0.94, s * 0.32, s * 0.03);
    if (!back) {   // face
      const ex = side ? s * 0.07 * flip : 0;
      circle(c, ex - s * 0.07, -s * 0.78, s * 0.025, '#2a1c10'); circle(c, ex + s * 0.07, -s * 0.78, s * 0.025, '#2a1c10');
      if (p.scared > 0) ellipse(c, ex, -s * 0.68, s * 0.04, s * 0.05, '#7a2a1a');
      else { c.strokeStyle = '#7a2a1a'; c.lineWidth = Math.max(1, s * 0.02); c.beginPath(); c.arc(ex, -s * 0.71, s * 0.05, 0.2, Math.PI - 0.2); c.stroke(); }
    }
    if (!back) drawTool();
    if (p.scared > 0) {   // "!" and a drop of sweat
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(-s * 0.12, -s * 1.55, s * 0.24, s * 0.4, s * 0.06) : c.rect(-s * 0.12, -s * 1.55, s * 0.24, s * 0.4); c.fill();
      c.fillStyle = '#d6332a'; c.font = `900 ${Math.round(s * 0.36)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('!', 0, -s * 1.22);
      ellipse(c, s * 0.22, -s * 0.86 + Math.sin(now * 8) * s * 0.03, s * 0.04, s * 0.07, '#7fc4ff');
    }
    if (p.spin > 0) { c.strokeStyle = `rgba(255,255,255,${p.spin * 0.8})`; c.lineWidth = s * 0.08; c.beginPath(); c.arc(0, -s * 0.45, s * 0.75, 0, Math.PI * 2 * (1 - p.spin)); c.stroke(); }
    c.restore();
  }
  function drawWolf(c, px, py, s, w, now) {
    const flip = w.face < 0 ? -1 : 1, step = w.moving ? Math.sin(now * 16 + w.id) : 0;
    c.save(); c.translate(px, py);
    if (w.dying != null) { c.globalAlpha = 1 - w.dying; c.rotate(w.dying * 5); c.scale(1 - w.dying * 0.7, 1 - w.dying * 0.7); }
    else if (w.fade != null) c.globalAlpha = clamp(w.fade, 0, 1);
    shadow(c, 0, 0, s * 0.42, s * 0.12);
    c.scale(flip, 1);
    const lunge = w.lunge > 0 ? Math.sin((1 - w.lunge) * Math.PI) * s * 0.25 : 0; c.translate(lunge, 0);
    c.fillStyle = '#5d6068';   // legs
    c.fillRect(-s * 0.3, -s * 0.2 + step * s * 0.04, s * 0.08, s * 0.2); c.fillRect(-s * 0.14, -s * 0.2 - step * s * 0.04, s * 0.08, s * 0.2);
    c.fillRect(s * 0.12, -s * 0.2 - step * s * 0.04, s * 0.08, s * 0.2); c.fillRect(s * 0.26, -s * 0.2 + step * s * 0.04, s * 0.08, s * 0.2);
    c.strokeStyle = '#6f737c'; c.lineWidth = s * 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * 0.36, -s * 0.36); c.quadraticCurveTo(-s * 0.56, -s * 0.5 + step * s * 0.05, -s * 0.6, -s * 0.36); c.stroke();
    ellipse(c, 0, -s * 0.36, s * 0.4, s * 0.2, '#7a7e87');   // body
    ellipse(c, s * 0.02, -s * 0.3, s * 0.28, s * 0.1, '#a5a9b0');
    circle(c, s * 0.38, -s * 0.52, s * 0.17, '#7a7e87');      // head
    c.fillStyle = '#7a7e87'; c.beginPath(); c.moveTo(s * 0.28, -s * 0.62); c.lineTo(s * 0.3, -s * 0.8); c.lineTo(s * 0.4, -s * 0.66); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(s * 0.4, -s * 0.66); c.lineTo(s * 0.46, -s * 0.82); c.lineTo(s * 0.5, -s * 0.62); c.closePath(); c.fill();
    ellipse(c, s * 0.55, -s * 0.47, s * 0.11, s * 0.07, '#a5a9b0'); circle(c, s * 0.64, -s * 0.49, s * 0.03, '#1d1d1f');
    if (w.stun > 0) { c.strokeStyle = '#1d1d1f'; c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(s * 0.37, -s * 0.6); c.lineTo(s * 0.45, -s * 0.54); c.moveTo(s * 0.45, -s * 0.6); c.lineTo(s * 0.37, -s * 0.54); c.stroke(); }
    else circle(c, s * 0.42, -s * 0.57, s * 0.03, '#ffd23a');
    if (w.flash > 0) { c.globalAlpha = w.flash; ellipse(c, 0, -s * 0.36, s * 0.42, s * 0.22, '#fff'); circle(c, s * 0.38, -s * 0.52, s * 0.18, '#fff'); c.globalAlpha = 1; }
    c.restore();
    if (w.stun > 0 && w.dying == null) for (let i = 0; i < 3; i++) {   // stars going round its head
      const a = now * 4 + i * Math.PI * 2 / 3; star(c, px + flip * s * 0.38 + Math.cos(a) * s * 0.28, py - s * 0.85 + Math.sin(a) * s * 0.08, s * 0.09, '#ffd23a');
    }
  }
  function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
  function drawTroll(c, px, py, s, tr, now) {
    const flip = tr.face < 0 ? -1 : 1, step = tr.moving ? Math.sin(now * 7) : 0, roar = tr.state === 'roar', k = s * 1.9;
    c.save(); c.translate(px, py); c.globalAlpha = tr.alpha;
    shadow(c, 0, 0, k * 0.42, k * 0.12); c.scale(flip, 1);
    c.fillStyle = '#4d6b3a'; c.fillRect(-k * 0.24, -k * 0.34 + step * k * 0.04, k * 0.16, k * 0.34); c.fillRect(k * 0.08, -k * 0.34 - step * k * 0.04, k * 0.16, k * 0.34);
    ellipse(c, 0, -k * 0.6, k * 0.36, k * 0.34, '#6b8f4e');                 // body
    ellipse(c, 0, -k * 0.52, k * 0.22, k * 0.2, '#8aa86a');
    c.fillStyle = '#7a5530'; c.fillRect(-k * 0.3, -k * 0.38, k * 0.6, k * 0.1);
    const arm = roar ? -0.9 : 0.2 + step * 0.2;   // arms up when it roars
    for (const sx of [-1, 1]) { c.save(); c.translate(sx * k * 0.34, -k * 0.78); c.rotate(sx * arm); ellipse(c, 0, k * 0.2, k * 0.09, k * 0.24, '#5f8245'); circle(c, 0, k * 0.42, k * 0.1, '#6b8f4e'); c.restore(); }
    circle(c, k * 0.04, -k * 1.02, k * 0.2, '#6b8f4e');                     // head
    c.fillStyle = '#e9e0c8'; c.beginPath(); c.moveTo(k * -0.06, -k * 0.94); c.lineTo(-k * 0.04, -k * 1.04); c.lineTo(-k * 0.01, -k * 0.94); c.fill();
    c.beginPath(); c.moveTo(k * 0.1, -k * 0.94); c.lineTo(k * 0.12, -k * 1.04); c.lineTo(k * 0.15, -k * 0.94); c.fill();
    circle(c, -k * 0.03, -k * 1.08, k * 0.03, '#f4e04a'); circle(c, k * 0.11, -k * 1.08, k * 0.03, '#f4e04a');
    c.strokeStyle = '#2f3d22'; c.lineWidth = k * 0.025; c.beginPath(); c.moveTo(-k * 0.08, -k * 1.14); c.lineTo(k * 0.02, -k * 1.11); c.moveTo(k * 0.16, -k * 1.14); c.lineTo(k * 0.07, -k * 1.11); c.stroke();
    if (roar) ellipse(c, k * 0.04, -k * 0.92, k * 0.09, k * 0.07 + Math.abs(Math.sin(now * 30)) * k * 0.02, '#3a1410');
    c.restore();
  }

  /* ---------- the game ---------- */
  let st = null;   // the running game

  function genWorld(seed) {
    const r = rng(seed), edge = noise(seed + 1, 5), forest = noise(seed + 2, 7), meadow = noise(seed + 3, 6);
    const mount = new Uint8Array(W * H), cells = new Array(W * H).fill(null);
    const midX = W / 2, midY = H / 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d < 2.2 + edge(x, y) * 3.2) mount[y * W + x] = 1;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (mount[i]) continue;
      if (dist(x, y, midX, midY) < 4.5) continue;   // a clear space to start in
      const f = forest(x, y), m = meadow(x, y), q = r();
      if (f > 0.6 && q < 0.4) cells[i] = { k: 'tree', x, y, hp: 4, v: r() < 0.3 ? 1 : r() < 0.15 ? 2 : 0 };
      else if (q < 0.035) cells[i] = { k: 'tree', x, y, hp: 4, v: r() < 0.3 ? 1 : 0 };
      else if (q < 0.055) cells[i] = { k: 'rock', x, y, hp: 3 };
      else if (q < 0.1) cells[i] = { k: 'grass', x, y, born: -rnd(0, 1000), life: rnd(1050, 1350) };
      else if (m > 0.6 && q < 0.25) cells[i] = { k: 'flower', x, y, v: Math.floor(r() * 6), born: -9 };
    }
    return { seed, t: 0, mount, cells, inv: { log: 0, stone: 0, fiber: 0, flower: 0, sapling: 0, pelt: 0 }, player: { x: midX + 0.5, y: midY + 0.5 } };
  }
  function save() {
    if (!st) return;
    const w = st.w, objs = [];
    for (const o of w.cells) if (o && o.fall == null) objs.push([o.k, o.x, o.y, o.hp ?? 0, o.v ?? 0, Math.round((o.born ?? 0) * 10) / 10, Math.round(o.life ?? 0)]);
    const drops = st.drops.map(d => [d.item, Math.round(d.x * 100) / 100, Math.round(d.y * 100) / 100]);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, seed: w.seed, t: Math.round(w.t), objs, drops, inv: w.inv, player: [st.p.x, st.p.y] })); } catch (e) {}
  }
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
    if (!d || d.v !== 1) { const w = genWorld((Math.random() * 1e9) | 0); return { w, drops: [] }; }
    const w = genWorld(d.seed); w.t = d.t || 0; w.cells.fill(null);
    for (const [k, x, y, hp, v, born, life] of d.objs) w.cells[y * W + x] = { k, x, y, hp, v, born, life };
    w.inv = Object.assign(w.inv, d.inv || {});
    if (d.player) w.player = { x: d.player[0], y: d.player[1] };
    return { w, drops: (d.drops || []).map(([item, x, y]) => ({ item, x, y, born: -9 })) };
  }

  const inWorld = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isMount = (x, y) => !inWorld(x, y) || st.w.mount[y * W + x] === 1;
  const BLOCKS = { tree: 1, rock: 1, stump: 1, build: 1 };
  function blocked(x, y) { if (isMount(x, y)) return true; const o = st.w.cells[y * W + x]; return !!(o && BLOCKS[o.k]); }   // the whole tile has something solid
  /* the walking grid: 3 x 3 steps a tile. A tree or stump only blocks the step its trunk stands on (the middle of
     the bottom row), so there's room to walk between trees and behind them; everything else solid blocks its tile */
  const F = 3, FW = W * F, FH = H * F;
  function fblocked(fx, fy) {
    if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) return true;
    const i = ((fy / F) | 0) * W + ((fx / F) | 0);
    if (st.w.mount[i]) return true;
    const o = st.w.cells[i]; if (!o) return false;
    if (o.k === 'tree' || o.k === 'stump') return fx % F === 1 && fy % F === 2;
    return !!BLOCKS[o.k];
  }
  const blockedAt = (x, y) => fblocked(Math.floor(x * F), Math.floor(y * F));

  // distance (in tiles) from every tile to the nearest mountain, for the troll and for running away
  function mountDist() {
    const d = new Float32Array(W * H).fill(1e9), q = [];
    for (let i = 0; i < W * H; i++) if (st.w.mount[i]) { d[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inWorld(nx, ny)) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } }
    return d;
  }

  /* A* on the walking grid (8 ways, no cutting corners). Places are in tiles (x, y, not whole numbers): goal(x, y)
     says when it's arrived and h(x, y) guesses the distance left, both asked about the middle of a step. Returns the
     places to walk through, smoothed into straight runs where nothing's in the way (null if it can't get there). */
  function findPath(sx, sy, goal, h, maxIter = 9000) {
    const fx0 = clamp(Math.floor(sx * F), 0, FW - 1), fy0 = clamp(Math.floor(sy * F), 0, FH - 1), start = fy0 * FW + fx0;
    const at = n => [((n % FW) + 0.5) / F, (((n / FW) | 0) + 0.5) / F];
    const g = new Map([[start, 0]]), from = new Map(), open = [[h(...at(start)), start]], closed = new Set();
    const push = n => { open.push(n); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    let it = 0;
    while (open.length && it++ < maxIter) {
      const [, cur] = pop(); if (closed.has(cur)) continue; closed.add(cur);
      const cx = cur % FW, cy = (cur / FW) | 0, [wx, wy] = at(cur);
      if (goal(wx, wy)) {
        if (cur === start) return [[wx, wy]];   // there already: just step to the middle of where he is
        const cells = []; let n = cur; while (n !== start) { cells.push(at(n)); n = from.get(n); }
        return smooth(sx, sy, cells.reverse());
      }
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy;
        if (fblocked(nx, ny)) continue;
        if (dx && dy && (fblocked(cx + dx, cy) || fblocked(cx, cy + dy))) continue;
        const ni = ny * FW + nx, ng = g.get(cur) + (dx && dy ? 1.414 : 1) / F;
        if (ng < (g.get(ni) ?? 1e9)) { g.set(ni, ng); from.set(ni, cur); push([ng + h(...at(ni)), ni]); }
      }
    }
    return null;
  }
  // nothing solid on the straight line from a to b
  function clearLine(ax, ay, bx, by) {
    const n = Math.ceil(dist(ax, ay, bx, by) * F * 2);
    for (let i = 1; i < n; i++) { const t = i / n; if (blockedAt(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
    return true;
  }
  // skip the zigzag: walk straight to the furthest place along the path that can be seen
  function smooth(sx, sy, pts) {
    const out = []; let ax = sx, ay = sy, i = 0;
    while (i < pts.length) {
      let j = Math.min(pts.length - 1, i + 40);
      while (j > i && !clearLine(ax, ay, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); [ax, ay] = pts[j]; i = j + 1;
    }
    return out;
  }
  const octile = (ax, ay, bx, by) => { const dx = Math.abs(ax - bx), dy = Math.abs(ay - by); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  // a path from (sx, sy) to the step that (x, y) is in
  const pathTo = (sx, sy, x, y) => { const tfx = Math.floor(x * F), tfy = Math.floor(y * F); return findPath(sx, sy, (a, b) => Math.floor(a * F) === tfx && Math.floor(b * F) === tfy, (a, b) => octile(a, b, x, y)); };
  // a path to stand next to tile (tx, ty), close enough to work on it, but not on the tile itself
  const pathNextTo = (sx, sy, tx, ty) => findPath(sx, sy, (a, b) => dist(a, b, tx + 0.5, ty + 0.5) <= 1.3 && !(Math.floor(a) === tx && Math.floor(b) === ty), (a, b) => Math.max(0, octile(a, b, tx + 0.5, ty + 0.5) - 1.3));
  // a path to within reach of a place
  const pathNear = (sx, sy, x, y, reach, maxIter) => findPath(sx, sy, (a, b) => dist(a, b, x, y) <= reach, (a, b) => Math.max(0, octile(a, b, x, y) - reach), maxIter);

  function say(key, now_ = false) {   // now_: say it even if something was said a moment ago
    if (!st || !st.o.narrate || !st.o.say) return;
    const now = performance.now(); if (!now_ && now - st.lastSay < 1800) return;
    st.lastSay = now; try { st.o.say(LINES[key]); } catch (e) {}
  }

  /* ---------- setting up ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('lw-css')) { const s = document.createElement('style'); s.id = 'lw-css'; s.textContent = CSS; document.head.appendChild(s); }
    soundsOn = o.sounds !== false;
    const { w, drops } = load();
    const root = o.root; root.innerHTML = '';
    const box = document.createElement('div'); box.className = 'lw'; root.appendChild(box);
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const bag = document.createElement('div'); bag.className = 'bag'; box.appendChild(bag);
    st = { o, w, drops, root, box, cv, c: cv.getContext('2d'), bag, slots: {}, icons: {}, paused: false, raf: 0, last: 0,
      p: { x: w.player.x, y: w.player.y, face: 'down', walkT: 0, moving: false, swing: 0, spin: 0, tool: 'hand', flinch: 0, scared: 0, path: null, task: null, workT: 0, atkT: 0, hits: 0 },
      cam: { x: 0, y: 0 }, shake: 0, parts: [], fx: [], wolves: [], troll: null, wolfNext: w.t + rnd(25, 45), trollReady: w.t + 20, edgeT: 0, trollDue: rnd(6, 12),
      timers: { grass: 0, flower: 0, rock: 0, tree: 0 }, held: null, lastSay: 0, saveT: 0, nextId: 1, md: null, view: null, smashing: false };
    if (blockedAt(st.p.x, st.p.y)) { st.p.x = W / 2 + 0.5; st.p.y = H / 2 + 0.5; }
    st.md = mountDist();
    const bb = document.createElement('div'); bb.className = 'slot bld'; bb.title = 'Build'; bb.innerHTML = `<img alt="Build" src="${toolIcon('build')}">`; bag.appendChild(bb); st.bldBtn = bb;
    const sb = document.createElement('div'); sb.className = 'slot smash'; sb.title = 'Smash a building'; sb.innerHTML = `<img alt="Smash" src="${toolIcon('smash')}">`; bag.appendChild(sb); st.smashBtn = sb;
    const menu = document.createElement('div'); menu.className = 'bmenu'; box.appendChild(menu); st.menu = menu;
    menu.innerHTML = BUILDS.map((b, i) => `<div class="bcard" data-b="${i}"><img class="pic" src="${buildIcon(i)}" alt=""><div>${b.name}</div><div class="cost">${
      Object.entries(b.cost).map(([it, n]) => `<span data-it="${it}" data-n="${n}"><img src="${icon(it)}" alt="">${n}</span>`).join('')}</div></div>`).join('');
    menu.addEventListener('pointerdown', onMenuDown);
    for (const [item, name] of ITEMS) {
      const sl = document.createElement('div'); sl.className = 'slot'; sl.dataset.item = item; sl.title = name;
      const img = document.createElement('img'); img.alt = name; img.src = icon(item); sl.appendChild(img);
      const b = document.createElement('b'); sl.appendChild(b); bag.appendChild(sl); st.slots[item] = sl;
    }
    showInv();
    resize(); st.cam.x = st.p.x * st.ts - st.vw / 2; st.cam.y = st.p.y * st.ts - st.vh / 2; clampCam();
    st.onResize = () => { resize(); clampCam(); render(); }; addEventListener('resize', st.onResize);
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    bag.addEventListener('pointerdown', onBagDown);
    st.last = performance.now(); st.raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!st) return;
    save(); cancelAnimationFrame(st.raf); removeEventListener('resize', st.onResize);
    if (st.drag) st.drag.ghost.remove();
    st.root.innerHTML = ''; st = null;
  }
  function pause() { if (!st || st.paused) return; st.paused = true; st.held = null; cancelAnimationFrame(st.raf); save(); render(); }
  function resume() { if (!st || !st.paused) return; st.paused = false; st.last = performance.now(); st.raf = requestAnimationFrame(loop); }
  function reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  function resize() {
    const r = st.box.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1);
    st.vw = Math.max(200, r.width); st.vh = Math.max(200, r.height); st.dpr = dpr;
    st.cv.width = Math.round(st.vw * dpr); st.cv.height = Math.round(st.vh * dpr);
    const ts = Math.round(clamp(Math.min(st.vh / 11.5, st.vw / 17), 34, 76));
    if (ts !== st.ts) { st.ts = ts; makeTiles(); }
  }
  function makeTiles() {
    const s = st.ts, mk = (fn, v) => { const t = document.createElement('canvas'); t.width = t.height = Math.ceil(s * st.dpr); const c = t.getContext('2d'); c.scale(st.dpr, st.dpr); fn(c, s, v); return t; };
    st.grassT = [0, 1, 2, 3].map(v => mk(grassTile, v)); st.rockT = [0, 1, 2, 3].map(v => mk(rockTile, v));
  }
  function icon(item) {
    if (st && st.icons[item]) return st.icons[item];
    const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d'); drawItem(c, item, 48, 48, 80);
    const u = t.toDataURL(); if (st) st.icons[item] = u; return u;
  }
  const have = item => st.w.inv[item] - (st.pending && st.pending[item] || 0);
  const canBuild = i => Object.entries(BUILDS[i].cost).every(([it, n]) => have(it) >= n);
  function showInv(bumpItem) {
    for (const [item] of ITEMS) {
      const n = have(item), sl = st.slots[item];
      sl.classList.toggle('zero', n <= 0); sl.querySelector('b').textContent = n > 0 ? n : '';
    }
    if (st.menu) st.menu.querySelectorAll('.bcard').forEach(cd => {
      cd.classList.toggle('no', !canBuild(+cd.dataset.b));
      cd.querySelectorAll('.cost span').forEach(sp => sp.classList.toggle('short', have(sp.dataset.it) < +sp.dataset.n));
    });
    if (bumpItem) { const sl = st.slots[bumpItem]; sl.classList.add('bump'); setTimeout(() => sl.classList.remove('bump'), 160); }
  }
  function clampCam() {
    const mw = W * st.ts - st.vw, mh = H * st.ts - st.vh;
    st.cam.x = mw < 0 ? mw / 2 : clamp(st.cam.x, 0, mw); st.cam.y = mh < 0 ? mh / 2 : clamp(st.cam.y, 0, mh);
  }
  // the screen only moves when he walks out of the middle third
  function follow() {
    const px = st.p.x * st.ts - st.cam.x, py = st.p.y * st.ts - st.cam.y, x1 = st.vw / 3, x2 = st.vw * 2 / 3, y1 = st.vh / 3, y2 = st.vh * 2 / 3;
    if (px < x1) st.cam.x -= x1 - px; else if (px > x2) st.cam.x += px - x2;
    if (py < y1) st.cam.y -= y1 - py; else if (py > y2) st.cam.y += py - y2;
    clampCam();
  }

  /* ---------- the bag: items fly in, and can be dragged out ---------- */
  function fly(item, wx, wy, delay = 0) {
    st.pending = st.pending || {}; st.w.inv[item]++; st.pending[item] = (st.pending[item] || 0) + 1;
    const el = document.createElement('img'); el.className = 'fly'; el.src = icon(item); st.box.appendChild(el);
    const br = st.box.getBoundingClientRect(), sr = st.slots[item].getBoundingClientRect();
    const x0 = wx * st.ts - st.cam.x - 23, y0 = wy * st.ts - st.cam.y - 23, x1 = sr.left - br.left + sr.width / 2 - 23, y1 = sr.top - br.top + sr.height / 2 - 23;
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 120;
    const done = () => { el.remove(); if (!st) return; st.pending[item]--; showInv(item); SFX.pop(2); };
    el.style.transform = `translate(${x0}px,${y0}px)`;
    let a; try { a = el.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)` }, { transform: `translate(${x0}px,${y0 - 40}px) scale(1.3)`, offset: 0.25 },
      { transform: `translate(${mx}px,${my}px) scale(1.1)`, offset: 0.6 }, { transform: `translate(${x1}px,${y1}px) scale(.8)` }], { duration: 750, delay, easing: 'ease-in-out', fill: 'both' }); } catch (e) {}
    if (a) a.onfinish = done; else setTimeout(done, 750 + delay);
  }
  // the build button (a little house with a hammer) and the smash button (a sledgehammer, with a crack of stars)
  function toolIcon(kind) {
    const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d');
    if (kind === 'build') {
      drawBuild(c, 12, 42, 52, { v: BUILDS.findIndex(b => b.id === 'house') }, 0.6);
      c.save(); c.translate(80, 94); c.rotate(0.45); TOOLS.hammer(c, 72); c.restore();
    } else {
      for (const [x, y, r] of [[12, 22, 8], [30, 10, 6], [10, 42, 5]]) star(c, x, y, r, '#ffd23a');
      c.save(); c.translate(66, 88); c.rotate(-0.75); TOOLS.sledge(c, 84); c.restore();
    }
    return t.toDataURL();
  }
  function buildIcon(i) {
    const t = document.createElement('canvas'); t.width = t.height = 112; const c = t.getContext('2d'), s = BUILDS[i].id === 'house' ? 52 : 64;
    drawBuild(c, 56 - s / 2, 104 - s * 0.95, s, { v: i }, 0); return t.toDataURL();
  }
  const menuOpen = on => { st.menu.classList.toggle('on', on); st.bldBtn.classList.toggle('on', on); if (on) { showInv(); smashMode(false); } };
  // smash mode: the buildings wobble, and tapping one takes it down; tapping anything else goes back to normal
  const smashMode = on => { st.smashing = on; st.smashBtn.classList.toggle('on', on); if (on) st.menu.classList.remove('on'), st.bldBtn.classList.remove('on'); };
  // a building from the menu: a tap builds it next to him; a drag puts it where it's let go
  function onMenuDown(e) {
    if (!st || st.paused) return;
    const cd = e.target.closest('.bcard'); if (!cd) return;
    e.preventDefault(); e.stopPropagation();
    const i = +cd.dataset.b; if (!canBuild(i)) { SFX.pick(); return; }
    const br = st.box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    const ghost = document.createElement('img'); ghost.className = 'ghost'; ghost.src = buildIcon(i); ghost.style.display = 'none'; st.box.appendChild(ghost);
    st.drag = { item: 'build', ghost, id: e.pointerId };
    const mv = ev => { if (ev.pointerId !== e.pointerId) return; if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12) { ghost.style.display = ''; menuOpen(false); }
      ghost.style.transform = `translate(${ev.clientX - br.left}px,${ev.clientY - br.top}px)`; };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      ghost.remove(); if (!st) return; st.drag = null;
      if (ev.type === 'pointercancel') return;
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) <= 12) { menuOpen(false); buildAt(i, null); return; }   // a tap: next to him
      const bagR = st.bag.getBoundingClientRect();
      if (ev.clientY > bagR.top - 6 && ev.clientX > bagR.left && ev.clientX < bagR.right) return;
      buildAt(i, [(ev.clientX - br.left + st.cam.x) / st.ts, (ev.clientY - br.top + st.cam.y) / st.ts]);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  // where a building goes: the spot it was dropped (or the nearest free one), or a free spot in front of him
  function buildAt(i, at) {
    const p = st.p; if (p.scared > 0) return;
    let spot;
    if (at) spot = freeNear(Math.floor(at[0]), Math.floor(at[1]), 2, emptyGround);
    else {
      const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.face] || [0, 1], px = Math.floor(p.x), py = Math.floor(p.y);
      spot = emptyGround(px + f[0], py + f[1]) ? [px + f[0], py + f[1]] : freeNear(px, py, 3, (x, y) => emptyGround(x, y) && Math.max(Math.abs(x - px), Math.abs(y - py)) >= 1);
    }
    if (!spot) return;
    p.task = { kind: 'build', b: i, tx: spot[0], ty: spot[1], x: spot[0] + 0.5, y: spot[1] + 0.5, hits: 0 }; p.path = null; p.repath = 0;
    say('build');
  }
  function onBagDown(e) {
    if (!st || st.paused) return;
    if (e.target.closest('.bld')) { e.preventDefault(); menuOpen(!st.menu.classList.contains('on')); SFX.pick(); return; }
    if (e.target.closest('.smash')) { e.preventDefault(); smashMode(!st.smashing); SFX.pick(); return; }
    const sl = e.target.closest('.slot'); if (!sl) return;
    const item = sl.dataset.item, n = st.w.inv[item] - (st.pending && st.pending[item] || 0); if (n <= 0) return;
    e.preventDefault();
    const ghost = document.createElement('img'); ghost.className = 'ghost'; ghost.src = icon(item); st.box.appendChild(ghost);
    st.drag = { item, ghost, id: e.pointerId };
    const br = st.box.getBoundingClientRect();
    const moveTo = ev => { ghost.style.transform = `translate(${ev.clientX - br.left}px,${ev.clientY - br.top}px)`; };
    moveTo(e);
    const mv = ev => { if (ev.pointerId === st.drag?.id) moveTo(ev); };
    const up = ev => {
      if (!st || !st.drag || ev.pointerId !== st.drag.id) return;
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      const { item: it } = st.drag; ghost.remove(); st.drag = null;
      const bagR = st.bag.getBoundingClientRect();
      if (ev.type === 'pointercancel' || (ev.clientY > bagR.top - 6 && ev.clientX > bagR.left && ev.clientX < bagR.right)) return;   // let go over the bag: nothing
      const wx = (ev.clientX - br.left + st.cam.x) / st.ts, wy = (ev.clientY - br.top + st.cam.y) / st.ts;
      placeAt(it, wx, wy);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  // where a sapling can go near (tx, ty)
  const saplingSpot = (tx, ty, notHim = true) => freeNear(tx, ty, 2, (x, y) => !isMount(x, y) && (!st.w.cells[y * W + x] || /grass|flower/.test(st.w.cells[y * W + x].k)) && !(notHim && Math.floor(st.p.x) === x && Math.floor(st.p.y) === y));
  function placeAt(item, wx, wy) {
    if (st.p.scared > 0) return;
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (item === 'sapling') { const sp = saplingSpot(tx, ty, false); if (!sp) return; wx = sp[0] + 0.5; wy = sp[1] + 0.5; }
    else if (isMount(tx, ty)) return;
    st.p.task = { kind: 'place', item, x: wx, y: wy, tx: Math.floor(wx), ty: Math.floor(wy) }; st.p.path = null; st.p.repath = 0;
  }
  function freeNear(tx, ty, r, ok) {
    let best = null, bd = 1e9;
    for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) { if (!inWorld(x, y) || !ok(x, y)) continue; const d = dist(x, y, tx, ty); if (d < bd) { bd = d; best = [x, y]; } }
    return best;
  }
  const emptyGround = (x, y) => !isMount(x, y) && !st.w.cells[y * W + x] && !(Math.floor(st.p.x) === x && Math.floor(st.p.y) === y);
  function dropItem(item, wx, wy) {
    const tx = Math.floor(wx), ty = Math.floor(wy), w = st.w;
    if (w.inv[item] - (st.pending && st.pending[item] || 0) <= 0) return;
    if (item === 'sapling') {
      const spot = saplingSpot(tx, ty);
      if (!spot) return;
      w.cells[spot[1] * W + spot[0]] = { k: 'sapling', x: spot[0], y: spot[1], born: w.t };
      w.inv.sapling--; showInv(); SFX.plant(); say('plant'); burst(spot[0] + 0.5, spot[1] + 0.7, 10, ['#8a5a2e', '#6b4a25', '#5cb954'], 2);
    } else if (item === 'flower') {
      w.inv.flower--; showInv(); SFX.swish(); SFX.pop(4); say('flowers');
      burst(wx, wy, 40, FLOWER_COLS, 4.5, 'petal');
      let n = 0;
      for (let y = ty - 2; y <= ty + 2 && n < 7; y++) for (let x = tx - 2; x <= tx + 2 && n < 7; x++)
        if (inWorld(x, y) && dist(x, y, tx, ty) <= 2 && emptyGround(x, y) && Math.random() < 0.7) { w.cells[y * W + x] = { k: 'flower', x, y, v: Math.floor(Math.random() * 6), born: w.t + Math.random() * 0.4 }; n++; }
    } else {
      if (isMount(tx, ty)) return;
      w.inv[item]--; showInv(); SFX.pop(0);
      st.drops.push({ item, x: wx, y: wy, born: w.t });
    }
    save();
  }

  /* ---------- touch ---------- */
  function toWorld(e) { const r = st.cv.getBoundingClientRect(); return [(e.clientX - r.left + st.cam.x) / st.ts, (e.clientY - r.top + st.cam.y) / st.ts, e.clientX - r.left, e.clientY - r.top]; }
  // what's under the finger: a wolf, a thing on the ground, a mountain, or nothing
  function pick(wx, wy) {
    if (st.smashing) {   // smash mode: a building under the finger (its picture, which stands up above its tile)
      let best = null;
      for (let ty = Math.floor(wy) - 1; ty <= Math.floor(wy) + 2; ty++) for (let tx = Math.floor(wx) - 1; tx <= Math.floor(wx) + 1; tx++) {
        if (!inWorld(tx, ty)) continue; const o = st.w.cells[ty * W + tx]; if (!o || o.k !== 'build') continue;
        if (wx >= tx - 0.2 && wx <= tx + 1.2 && wy >= ty - 0.6 && wy <= ty + 1 && (!best || o.y > best.y)) best = o;
      }
      if (best) return { build: best };
    }
    for (const w of st.wolves) if (w.dying == null && w.fade == null && dist(wx, wy, w.x + 0.1, w.y - 0.35) < 0.75) return { wolf: w };
    for (const d of st.drops) if (dist(wx, wy, d.x, d.y - 0.15) < 0.55) return { drop: d };
    let best = null;
    for (let ty = Math.floor(wy) - 1; ty <= Math.floor(wy) + 2; ty++) for (let tx = Math.floor(wx) - 1; tx <= Math.floor(wx) + 1; tx++) {
      if (!inWorld(tx, ty)) continue; const o = st.w.cells[ty * W + tx]; if (!o || o.fall != null) continue;
      let hit = false;
      if (o.k === 'tree') hit = wx >= tx - 0.1 && wx <= tx + 1.1 && wy >= ty - 1.4 && wy <= ty + 1;
      else if (o.k === 'rock' || o.k === 'grass' || o.k === 'flower') hit = wx >= tx - 0.05 && wx <= tx + 1.05 && wy >= ty && wy <= ty + 1;
      if (hit && (!best || o.y > best.y)) best = o;
    }
    if (best) return { obj: best };
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (isMount(tx, ty) && inWorld(tx, ty)) return { mount: [tx, ty] };
    return null;
  }
  function aim(wx, wy, fresh) {
    const p = st.p; if (p.scared > 0) return;
    if (!fresh && p.task && p.task.kind === 'smash') return;   // a finger left on the building it's smashing
    const h = pick(wx, wy);
    if (st.smashing && fresh) {
      if (h && h.build) { p.task = { kind: 'smash', obj: h.build, hits: 0 }; p.path = null; p.repath = 0; say('smash'); return; }
      smashMode(false);   // tapped something else: back to normal
    }
    if (h && h.wolf) { if (fresh) { p.task = { kind: 'big', wolf: h.wolf }; p.path = null; say('wolf'); } return; }
    if (h && (h.obj || h.drop || h.mount)) {
      const tgt = h.obj || h.drop || { k: 'mount', x: h.mount[0], y: h.mount[1] };
      if (p.task && p.task.kind === 'work' && (p.task.obj === tgt || (tgt.k === 'mount' && p.task.obj.k === 'mount' && p.task.obj.x === tgt.x && p.task.obj.y === tgt.y))) return;
      p.task = { kind: 'work', obj: tgt, drop: !!h.drop }; p.path = null; p.repath = 0;
      if (h.obj && fresh) say(h.obj.k === 'tree' ? 'tree' : h.obj.k === 'rock' ? 'rock' : h.obj.k === 'grass' ? 'grass' : 'flower');
      if (h.mount && fresh) say('mountain');
      return;
    }
    const gx = Math.floor(wx), gy = Math.floor(wy);
    if (!p.task || p.task.kind !== 'go' || p.task.gx !== gx || p.task.gy !== gy) { p.task = { kind: 'go', x: wx, y: wy, gx, gy }; p.path = null; p.repath = 0; }
    else { p.task.x = wx; p.task.y = wy; }
  }
  function onDown(e) {
    if (!st || st.paused) return;
    audio();
    try { st.cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (st.menu.classList.contains('on')) { menuOpen(false); return; }
    const [wx, wy, sx, sy] = toWorld(e); st.held = { id: e.pointerId, sx, sy }; aim(wx, wy, true);
  }
  function onMove(e) {
    if (!st || !st.held || st.held.id !== e.pointerId || st.paused) return;
    const [wx, wy, sx, sy] = toWorld(e); st.held.sx = sx; st.held.sy = sy; aim(wx, wy, false);
  }
  function onUp(e) { if (st && st.held && st.held.id === e.pointerId) st.held = null; }

  /* ---------- particles ---------- */
  function burst(x, y, n, cols, sp = 3, kind = 'bit') {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = rnd(0.4, 1) * sp;
      st.parts.push({ x, y, z: rnd(0, 0.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: rnd(2, 5), life: rnd(0.5, 1.1), max: 1.1, col: cols[i % cols.length], kind, r: rnd(0, 6) }); }
  }

  /* ---------- the world going on by itself ---------- */
  function tick(dt) {
    const w = st.w, t = (w.t += dt), p = st.p;
    // things growing, rotting, coming and going
    for (let i = 0; i < w.cells.length; i++) {
      const o = w.cells[i]; if (!o) continue;
      if (o.shake > 0) o.shake = Math.max(0, o.shake - dt * 2.5);
      if (o.k === 'sapling' && t - o.born >= SAPLING_GROW) {
        if (Math.floor(p.x) === o.x && Math.floor(p.y) === o.y) continue;   // not while he's standing on it
        w.cells[i] = { k: 'tree', x: o.x, y: o.y, hp: 4, v: Math.random() < 0.3 ? 1 : 0 }; burst(o.x + 0.5, o.y + 0.2, 12, ['#46a044', '#5cb954'], 2);
      } else if (o.k === 'stump' && t - o.born >= STUMP_ROT) w.cells[i] = null;
      else if (o.k === 'grass' && t - o.born > o.life) w.cells[i] = null;
      else if (o.fall != null) {
        o.fall += dt * 1.6;
        if (o.fall >= 1 && !o.landed) {
          o.landed = true; SFX.crack(); st.shake = 0.25; say('timber');
          const lx = o.x + 0.5 + o.fallDir * 1.1, ly = o.y + 0.75;
          burst(lx, ly, 16, ['#46a044', '#5cb954', '#7a4f2a'], 3, 'leaf');
          st.fx.push({ kind: 'log', x: lx, y: ly, life: 0.5, done: () => { fly('log', lx, ly - 0.2); fly('sapling', lx, ly - 0.2, 180); } });
          w.cells[i] = { k: 'stump', x: o.x, y: o.y, born: t };
        }
      }
    }
    const count = k => { let n = 0; for (const o of w.cells) if (o && o.k === k) n++; return n; };
    const randomSpot = ok => { for (let k = 0; k < 30; k++) { const x = 3 + Math.floor(Math.random() * (W - 6)), y = 3 + Math.floor(Math.random() * (H - 6)); if (ok(x, y)) return [x, y]; } return null; };
    const tm = st.timers;
    if ((tm.grass -= dt) <= 0) { tm.grass = 3; if (count('grass') < 70) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'grass', x: s[0], y: s[1], born: t, life: rnd(1050, 1350) }; } }
    if ((tm.flower -= dt) <= 0) { tm.flower = 9; if (count('flower') < 45) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'flower', x: s[0], y: s[1], v: Math.floor(Math.random() * 6), born: t }; } }
    if ((tm.rock -= dt) <= 0) { tm.rock = 40; if (count('rock') < 28) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'rock', x: s[0], y: s[1], hp: 3 }; } }
    if ((tm.tree -= dt) <= 0) { tm.tree = 30; if (count('tree') + count('sapling') < 80) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'sapling', x: s[0], y: s[1], born: t }; } }
    // picking up things put down, by walking over them
    for (let i = st.drops.length - 1; i >= 0; i--) { const d = st.drops[i]; if (t - d.born > 1.5 && dist(d.x, d.y, p.x, p.y) < 0.5) { st.drops.splice(i, 1); fly(d.item, d.x, d.y - 0.2); SFX.pick(); } }
    updateMan(dt);
    if (st.o.wolves !== false) updateWolves(dt); else st.wolves = [];
    if (st.o.troll !== false) updateTroll(dt);
    // particles and effects
    for (let i = st.parts.length - 1; i >= 0; i--) { const q = st.parts[i]; q.life -= dt; if (q.life <= 0) { st.parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 14 * dt; if (q.z < 0) { q.z = 0; q.vz *= -0.3; q.vx *= 0.6; q.vy *= 0.6; } q.r += dt * 6; }
    for (let i = st.fx.length - 1; i >= 0; i--) { const f = st.fx[i]; f.life -= dt; if (f.life <= 0) { st.fx.splice(i, 1); f.done && f.done(); } }
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt);
    if ((st.saveT += dt) > 10) { st.saveT = 0; save(); }
  }

  function walkPath(dt, speed) {
    const p = st.p; if (!p.path || !p.path.length) return false;
    const [tx, ty] = p.path[0], d = dist(p.x, p.y, tx, ty), step = speed * dt;
    if (d <= step) { p.x = tx; p.y = ty; p.path.shift(); }
    else { const dx = (tx - p.x) / d, dy = (ty - p.y) / d; p.x += dx * step; p.y += dy * step; faceTo(p, dx, dy); }
    p.moving = true; return true;
  }
  function faceTo(p, dx, dy) { p.face = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
  const TOOL_FOR = { tree: 'axe', rock: 'pick', mount: 'pick', grass: 'scythe', flower: 'hand' };

  function updateMan(dt) {
    const p = st.p, w = st.w;
    p.moving = false;
    p.flinch = Math.max(0, p.flinch - dt); p.atkT -= dt;
    if (p.swing > 0) { const before = p.swing; p.swing = Math.max(0, p.swing - dt / 0.38); if (before > 0.45 && p.swing <= 0.45 && p.onHit) { const f = p.onHit; p.onHit = null; f(); } }
    if (p.spin > 0) { const before = p.spin; p.spin = Math.max(0, p.spin - dt / 0.7); if (before > 0.5 && p.spin <= 0.5 && p.onHit) { const f = p.onHit; p.onHit = null; f(); } }
    // scared by the troll: run away from the mountains until they're out of view
    if (p.scared > 0) {
      p.scared -= dt; p.tool = 'hand';
      if (!p.path || !p.path.length) {   // the nearest place well away from the mountains, round trees and rocks
        const md = (x, y) => st.md[Math.floor(y) * W + Math.floor(x)], want = Math.max(9, md(p.x, p.y) + 4);
        const path = findPath(p.x, p.y, (x, y) => md(x, y) >= want, (x, y) => Math.max(0, want - md(x, y)), 12000);
        p.path = path && path.length ? path : null;
      }
      walkPath(dt, SPEED * 1.45); p.walkT += dt * 1.4;
      if ((st.viewT = (st.viewT || 0) - dt) <= 0) { st.viewT = 0.2; if (!mountainsInView() || p.scared < 2) { p.scared = 0; p.path = null; } }
      if (p.scared <= 0) { p.scared = 0; p.path = null; }
      follow(); return;
    }
    // a wolf close by: swing the sword at it (unless already doing the big attack)
    const near = st.wolves.filter(x => x.dying == null && x.fade == null).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
    const task = p.task;
    if (near && dist(near.x, near.y, p.x, p.y) < 1.5 && !(task && task.kind === 'big') && p.swing <= 0 && p.spin <= 0 && p.atkT <= 0) {
      p.tool = 'sword'; faceTo(p, near.x - p.x, near.y - p.y); p.swing = 1; p.atkT = 0.55;
      p.onHit = () => { if (near.dying == null && dist(near.x, near.y, p.x, p.y) < 1.8) hitWolf(near, 1, 0.55, 0); };
    }
    if (!task) { if (p.swing <= 0 && p.spin <= 0 && !near) p.tool = 'hand'; follow(); return; }
    // the finger is held on the ground: the place under it moves with the screen
    if (task.kind === 'go' && st.held) { const wx = (st.held.sx + st.cam.x) / st.ts, wy = (st.held.sy + st.cam.y) / st.ts, gx = Math.floor(wx), gy = Math.floor(wy);
      task.x = wx; task.y = wy; if (gx !== task.gx || gy !== task.gy) { task.gx = gx; task.gy = gy; p.path = null; } }
    p.repath = (p.repath || 0) - dt;
    if (task.kind === 'go') {
      if (!p.path && p.repath <= 0) {
        p.repath = 0.25;
        const tx = clamp(task.x, 0.1, W - 0.1), ty = clamp(task.y, 0.1, H - 0.1);
        if (blockedAt(tx, ty)) p.path = pathNear(p.x, p.y, tx, ty, 1.0) || [];   // something solid there: as close as he can get
        else { p.path = pathTo(p.x, p.y, tx, ty) || []; if (p.path.length) p.path[p.path.length - 1] = [tx, ty]; }
      }
      if (!walkPath(dt, SPEED) && p.path && !p.path.length) { if (!st.held) p.task = null; p.path = null; }
      p.walkT += dt; follow(); return;
    }
    if (task.kind === 'place') {   // walk over to where it was dragged, then put it there
      const onIt = Math.floor(p.x) === task.tx && Math.floor(p.y) === task.ty;
      const close = Math.max(Math.abs(Math.floor(p.x) - task.tx), Math.abs(Math.floor(p.y) - task.ty)) <= 1 && dist(p.x, p.y, task.x, task.y) < 1.6 && !(onIt && task.item === 'sapling');
      if (close) {
        p.path = null; faceTo(p, task.x - p.x, task.y - p.y); p.tool = 'hand';
        if (p.swing <= 0) { p.swing = 1; p.onHit = () => { dropItem(task.item, task.x, task.y); if (p.task === task) p.task = null; }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3;
          const path = task.item === 'sapling' || blocked(task.tx, task.ty) ? pathNextTo(p.x, p.y, task.tx, task.ty) : pathNear(p.x, p.y, task.x, task.y, 0.9);
          p.path = path || [];
          if (!path) p.task = null;
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'build') {
      const b = BUILDS[task.b];
      if (!emptyGround(task.tx, task.ty) && !(Math.floor(p.x) === task.tx && Math.floor(p.y) === task.ty)) { p.task = null; follow(); return; }   // something's there now
      const onIt = Math.floor(p.x) === task.tx && Math.floor(p.y) === task.ty;
      const close = !onIt && Math.max(Math.abs(Math.floor(p.x) - task.tx), Math.abs(Math.floor(p.y) - task.ty)) <= 1 && dist(p.x, p.y, task.x, task.y) < 1.6;
      if (close) {
        p.path = null; faceTo(p, task.x - p.x, task.y - p.y); p.tool = 'hammer';
        if (p.swing <= 0 && (p.workT -= dt) <= 0) {
          p.workT = 0.15; p.swing = 1;
          p.onHit = () => {
            if (p.task !== task) return;
            if (!canBuild(task.b)) { p.task = null; return; }
            task.hits++; SFX.chop(); burst(task.x, task.y + 0.2, 6, ['#c9a06a', '#8a5a2e', '#b3b0ab'], 2);
            if (task.hits >= 3) {
              for (const [it, n] of Object.entries(b.cost)) w.inv[it] -= n;
              w.cells[task.ty * W + task.tx] = { k: 'build', x: task.tx, y: task.ty, v: task.b, born: w.t };
              showInv(); SFX.pop(1); SFX.pop(3); st.shake = 0.1; say(b.line);
              burst(task.x, task.y, 18, ['#fff6c8', '#ffe27a', '#c9a06a'], 3, 'spark'); p.task = null; save();
            }
          };
        }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3;
          const path = pathNextTo(p.x, p.y, task.tx, task.ty);
          p.path = path || [];
          if (!path) p.task = null;
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'smash') {   // walk up to a building and smash it with the sledgehammer
      const o = task.obj;
      if (w.cells[o.y * W + o.x] !== o) { p.task = null; follow(); return; }
      const onIt = Math.floor(p.x) === o.x && Math.floor(p.y) === o.y;
      const close = !onIt && Math.max(Math.abs(Math.floor(p.x) - o.x), Math.abs(Math.floor(p.y) - o.y)) <= 1 && dist(p.x, p.y, o.x + 0.5, o.y + 0.5) < 1.6;
      if (close) {
        p.path = null; faceTo(p, o.x + 0.5 - p.x, o.y + 0.5 - p.y); p.tool = 'sledge';
        if (p.swing <= 0 && (p.workT -= dt) <= 0) { p.workT = 0.3; p.swing = 1; p.onHit = () => { if (p.task === task) smashHit(o, task); }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3; const path = pathNextTo(p.x, p.y, o.x, o.y);
          p.path = path || []; if (!path) p.task = null;
        }
        walkPath(dt, SPEED); p.walkT += dt;
      }
      follow(); return;
    }
    if (task.kind === 'big') {
      const wf = task.wolf;
      if (wf.dying != null || wf.fade != null || !st.wolves.includes(wf)) { p.task = null; follow(); return; }
      if (dist(wf.x, wf.y, p.x, p.y) <= 1.35) {
        p.path = null; faceTo(p, wf.x - p.x, wf.y - p.y);
        if (p.spin <= 0 && p.swing <= 0) { p.tool = 'sword'; p.spin = 1; p.onHit = () => { for (const x of st.wolves) if (x.dying == null && x.fade == null && dist(x.x, x.y, p.x, p.y) < 1.9) hitWolf(x, 2, 1.1, 3); SFX.bonk(); say('bonk'); st.shake = 0.15; p.task = null; }; }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) { p.repath = 0.3; p.path = pathNear(p.x, p.y, wf.x, wf.y, 1.1, 5000) || []; }
        walkPath(dt, SPEED * 1.1); p.walkT += dt;
      }
      follow(); return;
    }
    // work: walk up to it, then use the right tool on it
    const o = task.obj;
    const gone = task.drop ? !st.drops.includes(o) : o.k === 'mount' ? false : w.cells[o.y * W + o.x] !== o || o.fall != null;
    if (gone) { p.task = null; p.path = null; follow(); return; }
    const ox = task.drop ? o.x : o.x + 0.5, oy = task.drop ? o.y : o.y + 0.5;
    if (task.drop) {   // something put down: walk onto it and pick it up
      if (dist(ox, oy, p.x, p.y) < 0.45) { st.drops.splice(st.drops.indexOf(o), 1); fly(o.item, o.x, o.y - 0.2); SFX.pick(); p.task = null; follow(); return; }
      if ((!p.path || !p.path.length) && p.repath <= 0) { p.repath = 0.3;
        p.path = pathTo(p.x, p.y, o.x, o.y) || []; if (!blockedAt(o.x, o.y)) p.path.push([o.x, o.y]); }
      walkPath(dt, SPEED); p.walkT += dt; follow(); return;
    }
    const solid = o.k === 'tree' || o.k === 'rock' || o.k === 'mount';
    const close = solid ? Math.max(Math.abs(Math.floor(p.x) - o.x), Math.abs(Math.floor(p.y) - o.y)) <= 1 && dist(ox, oy, p.x, p.y) < 1.6 : dist(ox, oy, p.x, p.y) < 0.95;
    if (!close) {
      if ((!p.path || !p.path.length) && p.repath <= 0) {
        p.repath = 0.3;
        const path = solid ? pathNextTo(p.x, p.y, o.x, o.y) : pathTo(p.x, p.y, o.x + 0.5, o.y + 0.75);
        p.path = path || [];
        if (!solid && p.path.length) p.path[p.path.length - 1] = [o.x + 0.5, o.y + 0.75];
        if (!path) { p.task = null; }
      }
      walkPath(dt, SPEED); p.walkT += dt; follow(); return;
    }
    p.path = null; faceTo(p, ox - p.x, oy - p.y); p.tool = TOOL_FOR[o.k] || 'hand';
    if (p.swing <= 0 && p.spin <= 0 && (p.workT -= dt) <= 0) {
      p.workT = o.k === 'flower' ? 0.1 : 0.12; p.swing = 1; task.hits = (task.hits || 0) + 1;
      p.onHit = () => hitThing(o);
    }
    follow();
  }

  function hitThing(o) {
    const w = st.w, p = st.p;
    if (o.k === 'mount') {
      SFX.clink(); burst(o.x + 0.5, o.y + 0.7, 8, ['#ffe27a', '#fff6c8', '#ffb347'], 3, 'spark');
      p.hits = (p.hits || 0) + 1;
      if (p.hits % 3 === 0) { say('clink'); fly('stone', o.x + 0.5, o.y + 0.5); if (!st.held && p.task && p.task.obj && p.task.obj.k === 'mount') p.task = null; }   // a tap: until a stone comes out
      if (!st.troll) st.edgeT += 2;   // mining the mountain brings the troll sooner
      return;
    }
    if (w.cells[o.y * W + o.x] !== o) return;
    if (o.k === 'tree') {
      o.hp--; o.shake = 0.6; SFX.chop(); burst(o.x + 0.5, o.y + 0.5, 5, ['#c9a06a', '#8a5a2e'], 2.2); burst(o.x + 0.5, o.y - 0.7, 4, ['#46a044', '#5cb954'], 1.5, 'leaf');
      if (o.hp === 3) say('chop');
      if (o.hp <= 0) { o.fall = 0; o.fallDir = p.x <= o.x + 0.5 ? 1 : -1; SFX.timber(); p.task = null; }
    } else if (o.k === 'rock') {
      o.hp--; o.shake = 0.5; SFX.clink(); burst(o.x + 0.5, o.y + 0.6, 6, ['#8d8a86', '#b3b0ab'], 2.5);
      if (o.hp <= 0) {
        w.cells[o.y * W + o.x] = null; SFX.crack(); say('smash'); p.task = null;
        for (let i = 0; i < 3; i++) {   // three pieces pop out, then go into the bag one after the other
          const a = -Math.PI / 2 + (i - 1) * 0.9, x = o.x + 0.5 + Math.cos(a) * 0.5, y = o.y + 0.6 + Math.sin(a) * 0.2;
          st.fx.push({ kind: 'piece', x, y, x0: o.x + 0.5, y0: o.y + 0.6, life: 0.35 + i * 0.18, max: 0.35 + i * 0.18, done: () => { SFX.pop(i); fly('stone', x, y - 0.2); } });
        }
      }
    } else if (o.k === 'grass') {
      SFX.swish(); say('swish'); w.cells[o.y * W + o.x] = null; burst(o.x + 0.5, o.y + 0.6, 14, ['#3f9a35', '#5cb954', '#8fd068'], 3, 'leaf');
      fly('fiber', o.x + 0.5, o.y + 0.5); p.task = null;
    } else if (o.k === 'flower') {
      SFX.pick(); w.cells[o.y * W + o.x] = null; burst(o.x + 0.5, o.y + 0.4, 6, [FLOWER_COLS[o.v % FLOWER_COLS.length]], 1.5, 'petal');
      fly('flower', o.x + 0.5, o.y + 0.4); p.task = null;
    }
  }

  // a hit with the sledgehammer; the third one bursts the building into what it was made of, which flies back into the bag
  function smashHit(o, task) {
    const w = st.w, b = BUILDS[o.v] || BUILDS[0], cx = o.x + 0.5, cy = o.y + 0.6;
    task.hits++; o.shake = 0.8; SFX.whack(); SFX.stomp(); st.shake = 0.15;
    burst(cx, cy, 8, ['#c9a06a', '#8a5a2e', '#b3b0ab'], 2.5);
    if (task.hits < 3) return;
    w.cells[o.y * W + o.x] = null; st.p.task = null; smashMode(false);
    SFX.crack(); SFX.poof(); say('boom', true); st.shake = 0.5;
    burst(cx, cy - 0.3, 26, ['#c9a06a', '#8a5a2e', '#b3b0ab', '#e6e6e6'], 4.5); burst(cx, cy - 0.3, 14, ['#ffe27a', '#fff6c8', '#ffb347'], 4, 'spark');
    // every piece it was built from pops out in a ring, then they go into the bag one after the other
    const pieces = []; for (const [it, n] of Object.entries(b.cost)) for (let k = 0; k < n; k++) pieces.push(it);
    pieces.forEach((it, k) => {
      const a = (k / pieces.length) * Math.PI * 2 + Math.random() * 0.4, r = rnd(0.7, 1.3), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6, life = 0.6 + k * 0.14;
      st.fx.push({ kind: 'piece', item: it, x, y, x0: cx, y0: cy - 0.2, life, max: life, done: () => { SFX.pop(k % 6); fly(it, x, y - 0.2); } });
    });
    save();
  }

  /* ---------- wolves ---------- */
  function updateWolves(dt) {
    const w = st.w, p = st.p;
    if (w.t >= st.wolfNext) {
      st.wolfNext = w.t + rnd(40, 75);
      if (st.wolves.filter(x => x.dying == null && x.fade == null).length < 2) {
        for (let k = 0; k < 40; k++) {
          const a = Math.random() * Math.PI * 2, r = rnd(10, 15), x = Math.floor(p.x + Math.cos(a) * r), y = Math.floor(p.y + Math.sin(a) * r);
          if (!inWorld(x, y) || blockedAt(x + 0.5, y + 0.5) || !pathNear(x + 0.5, y + 0.5, p.x, p.y, 1.2, 5000)) continue;
          st.wolves.push({ id: st.nextId++, x: x + 0.5, y: y + 0.5, hp: 5, face: 1, path: null, repath: 0, lunge: 0, lungeT: 1, stun: 0, flash: 0, moving: false, kb: [0, 0], dying: null });
          SFX.growl(); break;
        }
      }
    }
    for (let i = st.wolves.length - 1; i >= 0; i--) {
      const f = st.wolves[i];
      f.flash = Math.max(0, f.flash - dt * 4); f.lunge = Math.max(0, f.lunge - dt * 3); f.moving = false;
      if (f.dying != null) { f.dying += dt * 1.6; if (f.dying >= 1) { st.wolves.splice(i, 1); burst(f.x, f.y - 0.3, 18, ['#e8e8ea', '#cfd2d6', '#ffffff'], 2.5); SFX.poof(); say('poof'); fly('pelt', f.x, f.y - 0.3); } continue; }
      // knocked back
      if (f.kb[0] || f.kb[1]) { const nx = f.x + f.kb[0] * dt * 6, ny = f.y + f.kb[1] * dt * 6; if (!blockedAt(nx, ny)) { f.x = nx; f.y = ny; } f.kb[0] *= 0.82; f.kb[1] *= 0.82; if (Math.hypot(...f.kb) < 0.02) f.kb = [0, 0]; }
      if (f.stun > 0) { f.stun -= dt; continue; }
      const d = dist(f.x, f.y, p.x, p.y);
      // a stunned wolf he's walked away from: it runs off the other way, fades out and is gone (no pelt)
      if (f.wary && f.fade == null && d > 2.6) { f.fade = 1; f.path = null; SFX.yelp(); }
      if (f.fade != null) {
        if (!f.path) { const want = Math.max(13, d + 8), cx = Math.floor(p.x), cy = Math.floor(p.y);
          f.path = findPath(f.x, f.y, (x, y) => dist(x, y, cx, cy) >= want, (x, y) => Math.max(0, want - dist(x, y, cx, cy)), 4000) || []; }
        if (f.path.length) { const [tx, ty] = f.path[0], dd = dist(f.x, f.y, tx, ty), step = WOLF_SPEED * 1.5 * dt; f.face = tx < f.x ? -1 : 1;
          if (dd <= step) { f.x = tx; f.y = ty; f.path.shift(); } else { f.x += (tx - f.x) / dd * step; f.y += (ty - f.y) / dd * step; } f.moving = true; }
        f.runT = (f.runT || 0) + dt;
        if (f.runT > 2.5 || !f.path.length) f.fade -= dt * 1.2;
        if (f.fade <= 0) st.wolves.splice(i, 1);
        continue;
      }
      f.face = p.x < f.x ? -1 : 1;
      if (d > 1.0) {
        f.repath -= dt;
        if ((!f.path || !f.path.length || f.repath <= 0)) { f.repath = 0.6; f.path = pathNear(f.x, f.y, p.x, p.y, 0.9, 5000) || []; if (!f.path.length) f.path.push([p.x, p.y]); }
        const [tx, ty] = f.path[0], dd = dist(f.x, f.y, tx, ty), step = WOLF_SPEED * dt;
        if (dd <= step) { f.x = tx; f.y = ty; f.path.shift(); } else { f.x += (tx - f.x) / dd * step; f.y += (ty - f.y) / dd * step; }
        f.moving = true;
      } else if ((f.lungeT -= dt) <= 0) {   // a snap at him: he flinches and gets nudged
        f.lungeT = 1.4; f.lunge = 1; SFX.growl();
        setTimeout(() => { if (!st || p.scared > 0) return; p.flinch = 0.3; const a = Math.atan2(p.y - f.y, p.x - f.x), nx = p.x + Math.cos(a) * 0.3, ny = p.y + Math.sin(a) * 0.3; if (!blockedAt(nx, ny)) { p.x = nx; p.y = ny; } }, 150);
      }
    }
  }
  function hitWolf(f, dmg, kb, stun) {
    const p = st.p, a = Math.atan2(f.y - p.y, f.x - p.x);
    f.hp -= dmg; f.flash = 1; f.kb = [Math.cos(a) * kb, Math.sin(a) * kb]; f.path = null; f.lungeT = 1.2;
    if (stun) { f.stun = stun; f.wary = true; }   // stunned: if he walks away from it now, it runs off
    SFX.whack(); SFX.yelp(); burst(f.x, f.y - 0.4, 6, ['#ffffff', '#cfd2d6'], 2);
    if (f.hp <= 0) f.dying = 0;
  }

  /* ---------- the troll ---------- */
  function mountainsInView() {
    const x0 = Math.floor(st.cam.x / st.ts), y0 = Math.floor(st.cam.y / st.ts), x1 = Math.ceil((st.cam.x + st.vw) / st.ts), y1 = Math.ceil((st.cam.y + st.vh) / st.ts);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (isMount(x, y)) return true;
    return false;
  }
  function updateTroll(dt) {
    const p = st.p, w = st.w, tr = st.troll;
    if (!tr) {
      const near = st.md[Math.floor(p.y) * W + Math.floor(p.x)] <= 3;
      st.edgeT = near && p.scared <= 0 ? st.edgeT + dt : Math.max(0, st.edgeT - dt * 2);
      if (st.edgeT <= 0) st.trollDue = rnd(6, 12);   // a new random wait each time he comes back to the mountains
      if (st.edgeT >= st.trollDue && w.t >= st.trollReady) {
        // come down from the mountain tile in view furthest from him (but not too far)
        let best = null, bd = -1;
        const x0 = Math.floor(st.cam.x / st.ts), y0 = Math.floor(st.cam.y / st.ts), x1 = Math.ceil((st.cam.x + st.vw) / st.ts), y1 = Math.ceil((st.cam.y + st.vh) / st.ts);
        for (let y = y0 + 1; y < y1 - 1; y++) for (let x = x0 + 1; x < x1 - 1; x++) if (isMount(x, y) && inWorld(x, y)) { const d = dist(x, y, p.x, p.y); if (d < 9 && d > bd) { bd = d; best = [x + 0.5, y + 0.5]; } }
        if (best) { st.troll = { x: best[0], y: best[1], hx: best[0], hy: best[1], state: 'come', face: 1, moving: false, alpha: 0, t: 0, stepT: 0 }; say('troll'); }
        st.edgeT = 0;
      }
      return;
    }
    tr.t += dt; tr.moving = false;
    if (tr.state === 'come') {
      tr.alpha = Math.min(1, tr.alpha + dt * 2);
      const d = dist(tr.x, tr.y, p.x, p.y); tr.face = p.x < tr.x ? -1 : 1;
      if (d > 2.1 && tr.t < 9) { tr.x += (p.x - tr.x) / d * TROLL_SPEED * dt; tr.y += (p.y - tr.y) / d * TROLL_SPEED * dt; tr.moving = true;
        if ((tr.stepT -= dt) <= 0) { tr.stepT = 0.45; SFX.stomp(); st.shake = Math.max(st.shake, 0.08); } }
      else { tr.state = 'roar'; tr.t = 0; SFX.roar(); st.shake = 1.2; p.scared = 8; p.task = null; p.path = null; p.swing = 0; p.spin = 0; say('run'); }
    } else if (tr.state === 'roar') {
      if (tr.t > 1.7) { tr.state = 'go'; tr.t = 0; }
    } else {
      const d = dist(tr.x, tr.y, tr.hx, tr.hy); tr.face = tr.hx < tr.x ? -1 : 1;
      if (d > 0.2) { tr.x += (tr.hx - tr.x) / d * TROLL_SPEED * dt; tr.y += (tr.hy - tr.y) / d * TROLL_SPEED * dt; tr.moving = true; }
      else tr.alpha -= dt * 1.5;
      if (tr.alpha <= 0 || tr.t > 10) { st.troll = null; st.trollReady = w.t + 45; }
    }
  }

  /* ---------- drawing a frame ---------- */
  function render() {
    if (!st) return;
    const c = st.c, s = st.ts, w = st.w, t = w.t, now = performance.now() / 1000;
    c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    const sh = st.shake > 0 ? st.shake * s * 0.18 : 0, ox = -Math.round(st.cam.x) + (sh ? rnd(-sh, sh) : 0), oy = -Math.round(st.cam.y) + (sh ? rnd(-sh, sh) : 0);
    c.save(); c.translate(ox, oy);
    const x0 = Math.max(0, Math.floor(st.cam.x / s) - 1), y0 = Math.max(0, Math.floor(st.cam.y / s) - 1), x1 = Math.min(W, Math.ceil((st.cam.x + st.vw) / s) + 1), y1 = Math.min(H, Math.ceil((st.cam.y + st.vh) / s) + 3);
    // the ground
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const h = hash(x, y), img = w.mount[y * W + x] ? st.rockT[h % 4] : st.grassT[h % 4]; c.drawImage(img, x * s, y * s, s + 0.5, s + 0.5); }
    // the edge of the mountains: a darker cliff where rock meets grass below
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (w.mount[y * W + x] && y + 1 < H && !w.mount[(y + 1) * W + x]) { c.fillStyle = 'rgba(60,50,40,.45)'; c.fillRect(x * s, y * s + s * 0.7, s, s * 0.3); }
    // everything standing up, back to front
    const list = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, o = w.cells[i];
      if (o) list.push([y + (o.k === 'grass' || o.k === 'flower' ? 0.5 : 0.9), 0, o]);
      if (w.mount[i]) { const h = hash(x, y); const inner = y + 1 < H && !w.mount[(y + 1) * W + x]; if (inner) list.push([y + 0.9, 1, x, h]); else if (h % 3 === 0) list.push([y + 0.95, 2, x, h]); }
    }
    for (const d of st.drops) list.push([d.y, 3, d]);
    for (const f of st.wolves) list.push([f.y, 4, f]);
    if (st.troll) list.push([st.troll.y, 5, st.troll]);
    list.push([st.p.y, 6, st.p]);
    for (const f of st.fx) list.push([f.y, 7, f]);
    if (st.p.task && (st.p.task.kind === 'place' || st.p.task.kind === 'build')) list.push([st.p.task.y, 8, st.p.task]);
    list.sort((a, b) => a[0] - b[0]);
    for (const e of list) {
      const kind = e[1];
      if (kind === 0) { const o = e[2], px = o.x * s, py = o.y * s;
        if (o.k === 'tree') {   // he's behind it: the tree goes see-through so he can still be seen
          const behind = o.fall == null && st.p.y < o.y + 0.9 && st.p.y > o.y - 1.9 && Math.abs(st.p.x - o.x - 0.5) < 0.95;
          if (behind) c.globalAlpha = 0.45; drawTree(c, px, py, s, o, now); c.globalAlpha = 1; } else if (o.k === 'stump') drawStump(c, px, py, s, o, t); else if (o.k === 'sapling') drawSapling(c, px, py, s, o, t);
        else if (o.k === 'rock') drawRock(c, px, py, s, o); else if (o.k === 'grass') drawGrass(c, px, py, s, o, t); else if (o.k === 'flower') drawFlower(c, px, py, s, o, t);
        else if (o.k === 'build') {
          const wob = st.smashing ? Math.sin(now * 9 + o.x * 1.7) * 0.05 : 0, hit = o.shake > 0 ? Math.sin(now * 70) * o.shake * s * 0.08 : 0;
          if (wob || hit) { c.save(); c.translate(px + s * 0.5 + hit, py + s * 0.9); c.rotate(wob); c.translate(-px - s * 0.5, -py - s * 0.9); drawBuild(c, px, py, s, o, now); c.restore(); }
          else drawBuild(c, px, py, s, o, now);
        } }
      else if (kind === 1) drawBoulders(c, e[2] * s, Math.floor(e[0]) * s, s, e[3]);
      else if (kind === 2) drawPeak(c, e[2] * s, Math.floor(e[0]) * s, s, e[3]);
      else if (kind === 3) { const d = e[2], b = Math.sin(now * 3 + d.x) * s * 0.05; shadow(c, d.x * s, d.y * s, s * 0.2, s * 0.06); drawItem(c, d.item, d.x * s, d.y * s - s * 0.25 + b, s * 0.5); }
      else if (kind === 4) drawWolf(c, e[2].x * s, e[2].y * s, s, e[2], now);
      else if (kind === 5) drawTroll(c, e[2].x * s, e[2].y * s, s, e[2], now);
      else if (kind === 6) drawMan(c, st.p.x * s, st.p.y * s, s, st.p, now);
      else if (kind === 8) { const q = e[2], pulse = 0.5 + Math.sin(now * 6) * 0.15;
        c.strokeStyle = `rgba(255,255,255,${pulse + 0.2})`; c.lineWidth = Math.max(2, s * 0.05); c.beginPath(); c.ellipse(q.x * s, q.y * s + s * 0.2, s * 0.4, s * 0.15, 0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = q.kind === 'build' ? 0.3 + (q.hits || 0) * 0.2 : 0.55;
        if (q.kind === 'build') drawBuild(c, q.tx * s, q.ty * s, s, { v: q.b }, now); else drawItem(c, q.item, q.x * s, q.y * s - s * 0.1, s * 0.6);
        c.globalAlpha = 1; }
      else if (kind === 7) { const f = e[2];
        if (f.kind === 'log') drawItem(c, 'log', f.x * s, f.y * s - s * 0.1, s * 1.1);
        else if (f.kind === 'piece') { const k = Math.min(1, (f.max - f.life) / 0.3), x = f.x0 + (f.x - f.x0) * k, y = f.y0 + (f.y - f.y0) * k - Math.sin(k * Math.PI) * 0.5; drawItem(c, f.item || 'stone', x * s, y * s, s * 0.45); } }
    }
    // bits flying about
    for (const q of st.parts) {
      const a = Math.min(1, q.life / 0.3), x = q.x * s, y = (q.y - q.z * 0.3) * s; c.globalAlpha = a;
      if (q.kind === 'spark') star(c, x, y, s * 0.06, q.col);
      else if (q.kind === 'leaf' || q.kind === 'petal') { c.save(); c.translate(x, y); c.rotate(q.r); ellipse(c, 0, 0, s * (q.kind === 'petal' ? 0.07 : 0.06), s * 0.03, q.col); c.restore(); }
      else { c.fillStyle = q.col; c.fillRect(x - s * 0.03, y - s * 0.03, s * 0.06, s * 0.06); }
    }
    c.globalAlpha = 1;
    c.restore();
  }
  function loop(ts) {
    if (!st || st.paused) return;
    const dt = Math.min(0.05, (ts - st.last) / 1000); st.last = ts;
    tick(dt); render();
    st.raf = requestAnimationFrame(loop);
  }

  // a picture of the world for the picker tile and the grown-ups' list
  function thumb(wd = 320, ht = 180) {
    const cv = document.createElement('canvas'); cv.width = wd; cv.height = ht; const c = cv.getContext('2d'), s = ht / 4;
    const g = document.createElement('canvas'); g.width = g.height = Math.ceil(s); grassTile(g.getContext('2d'), s, 0);
    const r = document.createElement('canvas'); r.width = r.height = Math.ceil(s); rockTile(r.getContext('2d'), s, 1);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) c.drawImage(y === 0 ? r : g, x * s, y * s, s + 0.5, s + 0.5);
    for (let x = 0; x < 9; x++) drawPeak(c, x * s, -s * 0.15, s, x * 7 + 3);
    drawTree(c, s * 0.3, s * 1.4, s, { v: 0 }, 0); drawTree(c, s * 1.2, s * 1.1, s, { v: 1 }, 0); drawTree(c, s * 4.8, s * 1.3, s, { v: 2 }, 0);
    drawRock(c, s * 3.6, s * 2.3, s, { hp: 3 }); drawGrass(c, s * 1.4, s * 2.6, s, { born: -9, life: 99, x: 0 }, 0);
    for (let i = 0; i < 4; i++) drawFlower(c, s * (0.2 + i * 0.5), s * 2.9, s, { v: i, born: -9 }, 0);
    drawMan(c, s * 2.7, s * 3.0, s * 1.2, { face: 'right', tool: 'axe', swing: 0, spin: 0, walkT: 0, moving: false, flinch: 0, scared: 0 }, 0);
    drawWolf(c, s * 4.4, s * 3.6, s, { face: -1, id: 1, moving: false, lunge: 0, stun: 0, flash: 0, dying: null }, 0);
    return cv.toDataURL('image/png');
  }

  window.LittleWorld = { start, stop, pause, resume, reset, thumb, LINES, get running() { return !!st; }, get paused() { return !!(st && st.paused); }, _st: () => st, _path: (sx, sy, x, y) => pathTo(sx, sy, x, y) };
})();
