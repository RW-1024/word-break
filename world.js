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
   - The build button (a little house and a hammer) shows what can be built; choosing one opens the building table, and
     the world waits. The table shows the building's blueprint with an empty place for every log, stone and so on, and
     along the bottom bundles of one to four of each from the bag. Bundles are dragged onto the blueprint until every
     place is full; one with too many for the places left bounces back. Nothing leaves the bag until the last piece is
     in, so closing the table (or the app) part way gives everything back.
   - A finished building goes into the "just built" place at the start of the bag (up to three kinds side by side, the
     newest first), and its see-through blueprint comes up near him: green where it fits, red where it doesn't. Drag it
     about (at the edge of the screen the view moves along), then the tick: he walks over and hammers it up. If he can't
     get there it goes up anyway. The other button, or dropping it on the bag, puts it back for later.
   - The smash button (a sledgehammer) lets him take one down: tap it (the buildings wobble), then tap a building; he
     walks over and smashes it, and it bursts into the things it was built from, which fly back into the bag. So he
     can always get out if he builds himself in.
   - The sawmill makes logs and the quarry makes stones, by themselves, one about every 10 seconds of play, and push them
     out of one side: onto a belt if one leads away, otherwise it waits beside the building and nothing more is made.
   - The belt button: draw a line with a finger and belts appear along it, going the way the finger went (free, as many as
     he likes). Going back along the line undoes it. Over another belt it makes a crossing, ending on one joins it. Drawn
     backwards along a belt it takes it up, and so does the smash button. A tap goes back to walking. Belts can be walked on.
   - What reaches a storehouse by belt goes into the bag. At the end of a belt that goes nowhere things wait, and the belt
     backs up to the mill, which stops. A tap takes something off a belt, and dropping something from the bag puts it on.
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
    sawmill: 'Sawmill!', quarry: 'Quarry!', storehouse: 'Storehouse!', belt: 'Belt!', tooMany: 'Too many!', made: 'Ta-da!',
  };
  /* things to build. A saved world keeps each building as its place in this list, so new ones only go at the end.
     cost: what it takes from the bag
     size: how wide and tall the picture is, in tiles
     spots: where each piece goes on the blueprint, as parts of its width and height from the top left
     makes: for one that works by itself: inputs (what it needs from belts each time, or none), output (what it makes) and
       seconds (how long it takes). To add one that turns things into other things, this line and a picture in drawBuild are
       all it needs, for example makes: { inputs: { log: 2 }, output: 'stone', seconds: 8 }
     stores: what comes to it by belt goes into the bag */
  const BUILDS = [
    { id: 'firepit', name: 'Fire pit', line: 'fire', cost: { stone: 3, log: 1 }, size: [0.95, 0.62], spots: { stone: [[0.2, 0.82], [0.5, 0.9], [0.8, 0.82]], log: [[0.5, 0.5]] } },
    { id: 'bench', name: 'Bench', line: 'bench', cost: { log: 2 }, size: [0.98, 0.72], spots: { log: [[0.5, 0.25], [0.5, 0.62]] } },
    { id: 'fence', name: 'Fence', line: 'fence', cost: { log: 1 }, size: [1.05, 0.75], spots: { log: [[0.5, 0.5]] } },
    { id: 'scarecrow', name: 'Scarecrow', line: 'scarecrow', cost: { log: 1, fiber: 3 }, size: [1, 1.38], spots: { fiber: [[0.2, 0.42], [0.5, 0.2], [0.8, 0.42]], log: [[0.5, 0.8]] } },
    { id: 'flowerbox', name: 'Flower box', line: 'flowerbox', cost: { log: 2, flower: 3 }, size: [1, 0.66], spots: { flower: [[0.2, 0.25], [0.5, 0.25], [0.8, 0.25]], log: [[0.28, 0.8], [0.72, 0.8]] } },
    { id: 'well', name: 'Well', line: 'well', cost: { stone: 4, log: 1 }, size: [1.05, 1.35], spots: { log: [[0.5, 0.18]], stone: [[0.32, 0.74], [0.68, 0.74], [0.32, 0.92], [0.68, 0.92]] } },
    { id: 'tent', name: 'Tent', line: 'tent', cost: { pelt: 2, log: 2 }, size: [1.16, 1.1], spots: { pelt: [[0.38, 0.45], [0.62, 0.45]], log: [[0.24, 0.88], [0.76, 0.88]] } },
    { id: 'house', name: 'Little house', line: 'house', cost: { log: 6, stone: 4, fiber: 2 }, size: [1.6, 1.45], spots: { fiber: [[0.36, 0.3], [0.64, 0.3]], log: [[0.2, 0.57], [0.5, 0.57], [0.8, 0.57], [0.2, 0.72], [0.5, 0.72], [0.8, 0.72]], stone: [[0.17, 0.93], [0.39, 0.93], [0.61, 0.93], [0.83, 0.93]] } },
    { id: 'sawmill', name: 'Sawmill', line: 'sawmill', cost: { log: 3, stone: 2 }, size: [1.38, 1.32], spots: { log: [[0.5, 0.18], [0.2, 0.5], [0.8, 0.5]], stone: [[0.3, 0.86], [0.7, 0.86]] }, makes: { output: 'log', seconds: 10 } },
    { id: 'quarry', name: 'Quarry', line: 'quarry', cost: { log: 2, stone: 3 }, size: [1.25, 1.3], spots: { log: [[0.24, 0.24], [0.66, 0.24]], stone: [[0.2, 0.86], [0.5, 0.86], [0.8, 0.86]] }, makes: { output: 'stone', seconds: 10 } },
    { id: 'storehouse', name: 'Storehouse', line: 'storehouse', cost: { log: 4, fiber: 2 }, size: [1.4, 1.34], spots: { fiber: [[0.34, 0.22], [0.66, 0.22]], log: [[0.24, 0.62], [0.76, 0.62], [0.24, 0.86], [0.76, 0.86]] }, stores: true },
  ];
  // what the voice says as the pieces go in: "Three!", then "Three and two... five!"
  const BUNDLE = 4;                     // the biggest bundle on the building table
  const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], capital = word => word[0].toUpperCase() + word.slice(1);
  const sumKey = (had, more) => `sum${had}and${more}`;
  for (let most = Math.max(...BUILDS.flatMap(b => Object.values(b.cost))), all = 1; all <= most; all++) for (let more = Math.min(BUNDLE, all); more >= 1; more--) {
    const had = all - more; LINES[sumKey(had, more)] = had ? `${capital(NUMBERS[had])} and ${NUMBERS[more]}... ${NUMBERS[all]}!` : capital(NUMBERS[all]) + '!';
  }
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
  .lw .bld, .lw .smash, .lw .beltTool { background: rgba(255,214,140,.3); cursor: pointer; }
  .lw .beltTool { margin-right: 6px; }
  .lw .beltTool.on { background: rgba(255,210,90,.85); border-color: #fff; }
  .lw .bld.on { background: rgba(255,214,140,.7); }
  .lw .smash.on { background: rgba(255,110,80,.75); border-color: #ffd0c0; }
  .lw .smash.on img { animation: lwSmash .5s ease-in-out infinite alternate; }
  @keyframes lwSmash { from { transform: rotate(-12deg); } to { transform: rotate(14deg); } }
  .lw .bmenu { position: absolute; left: 50%; bottom: 96px; transform: translateX(-50%); display: none; grid-template-columns: repeat(6, 134px); gap: 8px; padding: 10px;
    background: rgba(60,40,22,.94); border: 3px solid #a87a45; border-radius: 16px; z-index: 4; }
  .lw .bmenu.on { display: grid; }
  .lw .bcard { background: rgba(255,240,210,.16); border: 2px solid rgba(255,230,190,.3); border-radius: 12px; padding: 5px 4px 7px; text-align: center; color: #fff;
    font: 700 13px/1.2 system-ui, sans-serif; touch-action: none; cursor: pointer; }
  .lw .bcard.can { border-color: #ffe27a; background: rgba(255,226,122,.3); }
  .lw .bcard.down { transform: scale(.95); }
  .lw .bcard * { pointer-events: none; }
  .lw .bcard img.pic { width: 72px; height: 72px; display: block; margin: 0 auto; }
  .lw .bcard .cost { display: flex; justify-content: center; height: 19px; margin-top: 2px; }
  .lw .bcard .cost img { width: 20px; height: 20px; margin: 0 -1px; }
  .lw .bcard .cost img.short { filter: grayscale(1) brightness(1.5); opacity: .38; }
  @media (max-width: 920px) { .lw .bmenu { grid-template-columns: repeat(4, 134px); } }
  .lw .madeSlot { border-style: dashed; border-color: #ffe27a; background: rgba(255,226,122,.16); cursor: pointer; }
  .lw .madeSlot.full { border-style: solid; background: rgba(255,226,122,.42); }
  .lw .madeSlot img { width: 58px; height: 58px; }
  .lw .madeSlot:not(.full) img { opacity: .22; filter: grayscale(1) brightness(1.8); }
  .lw .madeSlot.gone { display: none; }
  .lw .bag .gap { width: 2px; margin: 6px 2px; border-radius: 2px; background: rgba(255,230,190,.4); }
  .lw .planBtn { position: absolute; left: 0; top: 0; display: none; place-items: center; border-radius: 50%; border: 4px solid #fff; z-index: 3; touch-action: none; cursor: pointer; }
  .lw .planBtn.on { display: grid; }
  .lw .planBtn canvas { position: static; width: 62%; height: 62%; pointer-events: none; }
  .lw .planYes { width: 78px; height: 78px; background: #3fae49; }
  .lw .planYes.no { background: #a9a49a; }
  .lw .planBack { width: 60px; height: 60px; background: #a87a45; }
  .lw canvas.buildTable { z-index: 4; }
  @media (max-height: 520px) { .lw .slot { width: 52px; height: 52px; } .lw .slot img { width: 40px; height: 40px; } .lw .madeSlot img { width: 46px; height: 46px; } .lw .bmenu { bottom: 76px; } .lw .bcard img.pic { width: 42px; height: 42px; } }
  @media (max-width: 1000px) { .lw .bag { gap: 4px; } .lw .slot { width: 56px; height: 56px; } .lw .slot img { width: 44px; height: 44px; } }
  `;

  /* ---------- small helpers ---------- */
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
    boing() { blip(190, 0.34, 'triangle', 0.3, 2.4); blip(330, 0.22, 'sine', 0.16, 0.5, 0.16); },
    tada() { [523, 659, 784, 1047].forEach((f, i) => blip(f, i === 3 ? 0.5 : 0.14, 'triangle', 0.22, 1, i * 0.11)); },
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
    } else if (b.id === 'sawmill') {
      const turn = o.busy && !o.out ? now * 9 : 0.3, along = o.busy && !o.out ? (o.done || 0) / b.makes.seconds : 0.25;
      shadow(c, cx, by, s * 0.62, s * 0.14);
      rect('#6b4424', cx - s * 0.5, by - s * 0.98, s * 0.07, s * 0.98); rect('#6b4424', cx + s * 0.43, by - s * 0.98, s * 0.07, s * 0.98);
      rect('#7c5b3a', cx - s * 0.43, by - s * 0.9, s * 0.86, s * 0.5);                                    // the dark inside
      c.save(); c.beginPath(); c.rect(cx - s * 0.5, by - s * 0.92, s, s * 0.56); c.clip();   // the saw, half below the table, going round
      c.translate(cx + s * 0.06, by - s * 0.4); c.rotate(turn); c.fillStyle = '#dfe5ec'; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = s * (i % 2 ? 0.25 : 0.31); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
      circle(c, 0, 0, s * 0.1, '#9aa4b0'); circle(c, s * 0.15, 0, s * 0.03, '#9aa4b0'); circle(c, -s * 0.15, 0, s * 0.03, '#9aa4b0'); c.restore();
      const lx = cx - s * 0.4 + along * s * 0.34; rect('#7a4f2a', lx, by - s * 0.52, s * 0.4, s * 0.14); rect('#5e3c1f', lx, by - s * 0.43, s * 0.4, s * 0.05); ellipse(c, lx, by - s * 0.45, s * 0.045, s * 0.07, '#d2a970');
      rect('#a8743e', cx - s * 0.54, by - s * 0.39, s * 1.08, s * 0.1); rect('#8a5a2e', cx - s * 0.48, by - s * 0.29, s * 0.96, s * 0.29); rect('#774a24', cx - s * 0.48, by - s * 0.16, s * 0.96, s * 0.03);
      for (let i = 0; i < 3; i++) ellipse(c, cx - s * 0.28 + i * s * 0.28, by - s * 0.02, s * 0.12, s * 0.05, i % 2 ? '#f0d9a0' : '#e6c98a');   // sawdust
      tri('#c8472f', [cx - s * 0.68, by - s * 0.9, cx, by - s * 1.3, cx + s * 0.68, by - s * 0.9]); tri('#a93621', [cx, by - s * 1.3, cx + s * 0.68, by - s * 0.9, cx + s * 0.3, by - s * 0.9]);
      rect('#f3e1bf', cx - s * 0.68, by - s * 0.93, s * 1.36, s * 0.05);
      if (o.busy && !o.out) for (let i = 0; i < 3; i++) { const k = (now * 1.6 + i / 3) % 1; circle(c, cx + s * (0.2 + k * 0.28), by - s * (0.5 + Math.sin(k * 3) * 0.16), s * 0.022, '#f4dca0'); }
    } else if (b.id === 'quarry') {
      const swing = o.busy && !o.out ? Math.pow(Math.abs(Math.sin(now * 2.2)), 3) : 0.35;
      shadow(c, cx, by, s * 0.6, s * 0.14);
      ellipse(c, cx + s * 0.18, by - s * 0.14, s * 0.36, s * 0.2, '#77716a'); ellipse(c, cx + s * 0.16, by - s * 0.17, s * 0.27, s * 0.14, '#4d4843');   // the pit
      for (const [dx, dy, r, col] of [[0.44, 0.1, 0.13, '#8d8a86'], [0.5, 0.24, 0.1, '#a7a39d'], [-0.02, 0.06, 0.1, '#a19d97'], [0.2, 0.03, 0.11, '#b3b0ab']]) ellipse(c, cx + s * dx, by - s * dy, s * r, s * r * 0.75, col);
      c.strokeStyle = '#6b4424'; c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - s * 0.52, by - s * 0.02); c.lineTo(cx - s * 0.28, by - s * 1.1); c.lineTo(cx - s * 0.1, by - s * 0.02); c.moveTo(cx - s * 0.43, by - s * 0.4); c.lineTo(cx - s * 0.17, by - s * 0.4); c.stroke();
      c.save(); c.translate(cx - s * 0.28, by - s * 1.08); c.rotate(-0.3 + swing * 0.42);   // the arm, and the pick hanging from it
      rect('#e0a030', -s * 0.24, -s * 0.05, s * 0.88, s * 0.1); rect('#b87c1c', -s * 0.24, s * 0.02, s * 0.88, s * 0.03); rect('#5f6670', -s * 0.34, -s * 0.1, s * 0.16, s * 0.24);
      c.translate(s * 0.58, 0); c.rotate(0.3 - swing * 0.42); c.strokeStyle = '#3e3b38'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s * 0.34); c.stroke(); rect('#8a5a2e', -s * 0.03, s * 0.32, s * 0.06, s * 0.3);
      c.strokeStyle = '#dfe5ec'; c.lineWidth = s * 0.075; c.beginPath(); c.moveTo(-s * 0.19, s * 0.66); c.quadraticCurveTo(0, s * 0.48, s * 0.19, s * 0.66); c.stroke(); c.restore();
      circle(c, cx - s * 0.28, by - s * 1.08, s * 0.065, '#5f6670');
      if (swing > 0.9) for (let i = 0; i < 4; i++) star(c, cx + s * (0.02 + i * 0.13), by - s * (0.3 + (i % 2) * 0.13), s * 0.045, '#ffe27a');
    } else if (b.id === 'storehouse') {
      const lid = o.shake > 0 ? Math.sin(Math.min(1, o.shake) * Math.PI) * 0.12 : 0;   // the roof lifts like the lid of a chest when something comes in
      shadow(c, cx, by, s * 0.66, s * 0.15);
      rect('#b5402f', cx - s * 0.56, by - s * 0.72, s * 1.12, s * 0.72); for (let i = 1; i < 7; i++) rect('#9c3324', cx - s * 0.56 + i * s * 0.16, by - s * 0.72, s * 0.018, s * 0.72);
      rect('#4a2e1c', cx - s * 0.56, by - s * (0.72 + lid), s * 1.12, s * lid + 1);
      rect('#f6ead2', cx - s * 0.3, by - s * 0.56, s * 0.6, s * 0.56); rect('#8a5a2e', cx - s * 0.25, by - s * 0.51, s * 0.5, s * 0.51);
      c.strokeStyle = '#f6ead2'; c.lineWidth = s * 0.045; c.beginPath(); c.moveTo(cx - s * 0.25, by - s * 0.5); c.lineTo(cx + s * 0.25, by); c.moveTo(cx + s * 0.25, by - s * 0.5); c.lineTo(cx - s * 0.25, by); c.stroke();
      c.save(); c.translate(0, -s * lid); c.fillStyle = '#7b5a3a'; c.beginPath(); c.moveTo(cx - s * 0.68, by - s * 0.7); c.lineTo(cx - s * 0.54, by - s * 1.04); c.lineTo(cx, by - s * 1.28); c.lineTo(cx + s * 0.54, by - s * 1.04); c.lineTo(cx + s * 0.68, by - s * 0.7); c.closePath(); c.fill();
      c.strokeStyle = '#f6ead2'; c.lineWidth = s * 0.05; c.lineJoin = 'round'; c.stroke(); rect('#e3a92f', cx - s * 0.68, by - s * 0.78, s * 1.36, s * 0.08);
      rect('#e3a92f', cx - s * 0.09, by - s * 0.82, s * 0.18, s * 0.2); circle(c, cx, by - s * 0.73, s * 0.035, '#5a3a12');   // a big lock, as on a chest
      circle(c, cx, by - s * 1.02, s * 0.1, '#f6ead2'); drawItem(c, 'log', cx, by - s * 1.02, s * 0.15); c.restore();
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
    return { seed, t: 0, mount, cells, inv: { log: 0, stone: 0, fiber: 0, flower: 0, sapling: 0, pelt: 0 }, waiting: [], tableSeen: false, player: { x: midX + 0.5, y: midY + 0.5 } };
  }
  function save() {
    if (!st) return;
    const w = st.w, objs = [];
    const tenth = v => Math.round(v * 10) / 10;
    for (const o of w.cells) if (o && o.fall == null && o.k !== 'belt') objs.push([o.k, o.x, o.y, o.hp ?? 0, o.v ?? 0, tenth(o.born ?? 0), Math.round(o.life ?? 0), ...(kindOfBuild(o).makes ? [{ side: o.side, out: o.out, got: o.got, done: tenth(o.done), busy: o.busy }] : [])]);
    const belts = w.belts.map(o => [o.x, o.y, o.v, o.cross, o.on.map(q => [q.item, Math.round(q.at * 100) / 100, q.d])]);
    // what's on its way to the bag counts as there already (pieces of a smashed building or a rock, a tree coming down)
    const inv = { ...w.inv };
    for (const f of st.fx) for (const it of f.gives || []) inv[it]++;
    for (const o of w.cells) if (o && o.fall != null) { inv.log++; inv.sapling++; objs.push(['stump', o.x, o.y, 0, 0, Math.round(w.t), 0]); }
    const drops = st.drops.map(d => [d.item, Math.round(d.x * 100) / 100, Math.round(d.y * 100) / 100]);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, seed: w.seed, t: Math.round(w.t), objs, drops, belts, inv, waiting: w.waiting, tableSeen: w.tableSeen, player: [st.p.x, st.p.y] })); } catch (e) {}
  }
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
    if (!d || d.v !== 1) { const w = genWorld((Math.random() * 1e9) | 0); return { w, drops: [] }; }
    const w = genWorld(d.seed); w.t = d.t || 0; w.cells.fill(null);
    for (const [k, x, y, hp, v, born, life, more] of d.objs) w.cells[y * W + x] = { k, x, y, hp, v, born, life, ...more };
    for (const [x, y, v, cross, on] of d.belts || []) if (!w.cells[y * W + x]) w.cells[y * W + x] = { k: 'belt', x, y, v, cross, on: on.map(([item, at, way]) => ({ item, at, d: way, step: -1 })) };
    w.inv = Object.assign(w.inv, d.inv || {});
    w.waiting = (d.waiting || []).filter(b => BUILDS[b]); w.tableSeen = !!d.tableSeen;   // built, not put down yet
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

  /* ---------- belts and the buildings that make things ----------
     A belt is a tile, { k: 'belt', v: the way it goes, cross: a second way across it (or null), on: what's on it }. A thing
     on a belt is { item, at: how far along the tile (0 to 1), d: the way it was going when it came in }, furthest along
     first. Ways are 0 right, 1 down, 2 left, 3 up. Nothing in this part draws: the checks play it without a screen.
     A building with makes: { inputs, output, seconds } in BUILDS works by itself: it takes its inputs from belts that
     run into it, and puts what it makes onto a belt that leads away. One with stores: true puts all that comes into the bag. */
  const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]], turned = way => (way + 2) % 4;
  const BELT_SPEED = 1.1, BELT_GAP = 0.5, BELT_REST = 0.85;   // tiles a second; how far apart things keep; where the first one waits when it can't go on
  const MOST_ON_BELTS = 400;            // with this many out, the mills wait, so the game stays quick
  const cellAt = (w, x, y) => inWorld(x, y) ? w.cells[y * W + x] : null;
  const nextTo = (w, o, way) => cellAt(w, o.x + WAYS[way][0], o.y + WAYS[way][1]);
  const kindOfBuild = o => o && o.k === 'build' ? BUILDS[o.v] || BUILDS[0] : {};
  const leadsIn = (o, way) => o.cross != null ? way === o.v || way === o.cross : way !== turned(o.v);   // can things come onto this belt going this way? Not head on
  const wayOut = (o, q) => o.cross != null ? q.d : o.v;
  const sameLane = (o, way) => q => o.cross == null || q.d % 2 === way % 2;
  // is there somewhere for a thing to go: a belt with room, a storehouse, or a building that needs it
  function canTake(o, item, way) {
    if (!o) return false; if (o.k === 'belt') return leadsIn(o, way) && o.on.every(q => !sameLane(o, way)(q) || q.at >= BELT_GAP);
    const { stores, makes } = kindOfBuild(o); return !!stores || !!(makes && makes.inputs && (o.got[item] || 0) < (makes.inputs[item] || 0) * 2);
  }
  function handOn(o, item, way, at, store) {
    if (o.k === 'belt') o.on.push({ item, at, d: way, step: -1 }); else if (kindOfBuild(o).stores) store(item, o); else o.got[item] = (o.got[item] || 0) + 1;
  }
  // after a belt or building comes or goes: the lists of them, and which way round each belt is drawn
  function lookOver(w) {
    w.belts = w.cells.filter(o => o && o.k === 'belt'); w.makers = w.cells.filter(o => kindOfBuild(o).makes);
    for (const o of w.makers) { o.side ??= 0; o.out ??= null; o.got ??= {}; o.done ??= 0; o.busy ??= false; }
    for (const o of w.belts) {
      const from = way => { const q = nextTo(w, o, turned(way)); return q && ((q.k === 'belt' && (q.v === way || q.cross === way)) || (!!kindOfBuild(q).makes && o.v !== turned(way))); };
      const sides = [0, 1, 2, 3].filter(way => way !== turned(o.v) && way !== o.v && from(way)); o.bend = o.cross == null && !from(o.v) && sides.length === 1 ? sides[0] : o.v;   // the way in
      o.joins = o.cross == null && o.bend === o.v ? sides : [];   // and others that run into its side
      if (o.cross != null) for (const q of o.on) if (q.d !== o.v && q.d !== o.cross) q.d = o.v;
      o.on.sort((a, b) => b.at - a.at);
    }
  }
  // which side a building puts things out: where it did last time if that still goes somewhere, otherwise wherever a belt leads away
  function outSide(w, o) {
    const open = way => { const q = nextTo(w, o, way); return q && (q.k === 'belt' ? leadsIn(q, way) : kindOfBuild(q).stores || kindOfBuild(q).makes?.inputs?.[o.out]); };
    if (open(o.side)) return o.side; const ways = [0, 1, 2, 3].filter(open); return ways.find(way => nextTo(w, o, way).v === way) ?? ways[0] ?? -1;
  }
  // everything that moves, once a frame. store(item, storehouse) is told of each thing that arrives in one
  function runBelts(w, dt, store) {
    const step = w.beltStep = (w.beltStep || 0) + 1; let out = 0;
    for (const o of w.belts) for (let i = 0; i < o.on.length; i++) {
      const q = o.on[i]; out++; if (q.step === step) continue; q.step = step;
      const way = wayOut(o, q), want = q.at + BELT_SPEED * dt, lane = sameLane(o, q.d); let ahead = null; for (let k = i - 1; k >= 0 && !ahead; k--) if (lane(o.on[k])) ahead = o.on[k];
      if (ahead) { q.at = Math.max(q.at, Math.min(want, ahead.at - BELT_GAP, 0.99)); continue; }
      const next = nextTo(w, o, way), free = canTake(next, q.item, way);
      if (!free) q.at = Math.max(q.at, Math.min(want, BELT_REST)); else if (want < 1) q.at = want;
      else { o.on.splice(i--, 1); handOn(next, q.item, way, want - 1, store); if (next.k === 'belt') next.on[next.on.length - 1].step = step; }
    }
    for (const o of w.makers) {
      const { inputs = {}, output, seconds } = kindOfBuild(o).makes;
      if (o.out) {   // finished, and waiting for room to go
        const side = outSide(w, o); if (side >= 0) { o.side = side; const next = nextTo(w, o, side); if (out < MOST_ON_BELTS && canTake(next, o.out, side)) { handOn(next, o.out, side, 0, store); o.out = null; out++; } }
      }
      if (!o.out && !o.busy && Object.entries(inputs).every(([it, n]) => (o.got[it] || 0) >= n)) { o.busy = true; for (const [it, n] of Object.entries(inputs)) o.got[it] -= n; }
      if (!o.out && o.busy && (o.done += dt) >= seconds) { o.done = 0; o.busy = false; o.out = output; o.made = true; }
    }
  }
  // what's inside a building that makes things, if it's taken down
  const inside = o => !kindOfBuild(o).makes ? [] : [...(o.out ? [o.out] : []), ...Object.entries(o.got).flatMap(([it, n]) => Array(n).fill(it)), ...(o.busy ? Object.entries(kindOfBuild(o).makes.inputs || {}).flatMap(([it, n]) => Array(n).fill(it)) : [])];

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
    const { w, drops } = load(); lookOver(w);
    const root = o.root; root.innerHTML = '';
    const box = document.createElement('div'); box.className = 'lw'; root.appendChild(box);
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const bag = document.createElement('div'); bag.className = 'bag'; box.appendChild(bag);
    st = { o, w, drops, root, box, cv, c: cv.getContext('2d'), bag, slots: {}, icons: {}, paused: false, raf: 0, last: 0,
      p: { x: w.player.x, y: w.player.y, face: 'down', walkT: 0, moving: false, swing: 0, spin: 0, tool: 'hand', flinch: 0, scared: 0, path: null, task: null, workT: 0, atkT: 0, hits: 0 },
      cam: { x: 0, y: 0 }, shake: 0, parts: [], fx: [], wolves: [], troll: null, wolfNext: w.t + rnd(25, 45), trollReady: w.t + 20, edgeT: 0, trollDue: rnd(6, 12),
      timers: { grass: 0, flower: 0, rock: 0, tree: 0 }, held: null, lastSay: 0, saveT: 0, nextId: 1, md: null, view: null, smashing: false,
      fingers: new Set(), line: null, belting: false, plan: null, table: null, tints: {}, camBack: false };
    if (blockedAt(st.p.x, st.p.y)) { st.p.x = W / 2 + 0.5; st.p.y = H / 2 + 0.5; }
    st.md = mountDist();
    // just built, waiting to be put down: always one place, up to three when there are more kinds
    st.made = [0, 1, 2].map(() => { const sl = document.createElement('div'); sl.className = 'slot madeSlot'; sl.title = 'Just built'; sl.innerHTML = '<img alt="Just built"><b></b>'; bag.appendChild(sl); return sl; });
    bag.insertAdjacentHTML('beforeend', '<div class="gap"></div>');
    const bb = document.createElement('div'); bb.className = 'slot bld'; bb.title = 'Build'; bb.innerHTML = `<img alt="Build" src="${toolIcon('build')}">`; bag.appendChild(bb); st.bldBtn = bb;
    const sb = document.createElement('div'); sb.className = 'slot smash'; sb.title = 'Smash a building'; sb.innerHTML = `<img alt="Smash" src="${toolIcon('smash')}">`; bag.appendChild(sb); st.smashBtn = sb;
    const belt = document.createElement('div'); belt.className = 'slot beltTool'; belt.title = 'Draw a belt'; belt.innerHTML = `<img alt="Belt" src="${toolIcon('belt')}">`; bag.appendChild(belt); st.beltBtn = belt;
    const menu = document.createElement('div'); menu.className = 'bmenu'; box.appendChild(menu); st.menu = menu;
    menu.innerHTML = BUILDS.map((b, i) => `<div class="bcard" data-b="${i}"><img class="pic" src="${buildIcon(i)}" alt=""><div>${b.name}</div>${
      Object.entries(b.cost).map(([it, n]) => `<div class="cost" data-it="${it}">${`<img src="${icon(it)}" alt="">`.repeat(n)}</div>`).join('')}</div>`).join('');
    st.yes = planButton('planYes', drawTick, planBuild); st.back = planButton('planBack', drawIntoBag, planBack);
    menu.addEventListener('pointerdown', onMenuDown);
    for (const [item, name] of ITEMS) {
      const sl = document.createElement('div'); sl.className = 'slot'; sl.dataset.item = item; sl.title = name;
      const img = document.createElement('img'); img.alt = name; img.src = icon(item); sl.appendChild(img);
      const b = document.createElement('b'); sl.appendChild(b); bag.appendChild(sl); st.slots[item] = sl;
    }
    showInv();
    showMade(); resize(); st.cam.x = st.p.x * st.ts - st.vw / 2; st.cam.y = st.p.y * st.ts - st.vh / 2; clampCam();
    st.onResize = () => { resize(); clampCam(); if (st.table) layTable(); render(); }; addEventListener('resize', st.onResize);
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    bag.addEventListener('pointerdown', onBagDown);
    st.last = performance.now(); st.raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!st) return;
    save(); cancelAnimationFrame(st.raf); removeEventListener('resize', st.onResize);
    letGo();
    st.root.innerHTML = ''; st = null;
  }
  function pause() { if (!st || st.paused) return; st.paused = true; st.held = null; letGo(); cancelAnimationFrame(st.raf); save(); render(); if (st.table) paintTable(); }
  function resume() { if (!st || !st.paused) return; st.paused = false; st.last = performance.now(); st.raf = requestAnimationFrame(loop); }
  function reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  function resize() {
    const r = st.box.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1);
    st.vw = Math.max(200, r.width); st.vh = Math.max(200, r.height); st.dpr = dpr;
    st.cv.width = Math.round(st.vw * dpr); st.cv.height = Math.round(st.vh * dpr);
    const ts = Math.round(clamp(Math.min(st.vh / 11.5, st.vw / 17), 34, 76));
    if (ts !== st.ts) { st.ts = ts; st.tints = {}; makeTiles(); }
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
  const enough = b => Object.entries(b.cost).every(([it, n]) => have(it) >= n);
  function showInv(bumpItem) {
    for (const [item] of ITEMS) {
      const n = have(item), sl = st.slots[item];
      sl.classList.toggle('zero', n <= 0); sl.querySelector('b').textContent = n > 0 ? n : '';
    }
    if (st.menu) st.menu.querySelectorAll('.bcard').forEach(cd => {   // one little picture for each piece: in colour if it's in the bag
      cd.classList.toggle('can', enough(BUILDS[+cd.dataset.b]));
      cd.querySelectorAll('.cost').forEach(row => [...row.children].forEach((img, n) => img.classList.toggle('short', have(row.dataset.it) <= n)));
    });
    if (st.table) st.table.dirty = true;
    if (bumpItem) { const sl = st.slots[bumpItem]; sl.classList.add('bump'); setTimeout(() => sl.classList.remove('bump'), 160); }
  }
  function clampCam() {
    const mw = W * st.ts - st.vw, mh = H * st.ts - st.vh;
    st.cam.x = mw < 0 ? mw / 2 : clamp(st.cam.x, 0, mw); st.cam.y = mh < 0 ? mh / 2 : clamp(st.cam.y, 0, mh);
  }
  // the screen only moves when he walks out of the middle third. Not while something's being put down; after that it eases back to him
  function follow() {
    if (st.plan || st.belting) { st.camBack = true; return; }
    const px = st.p.x * st.ts - st.cam.x, py = st.p.y * st.ts - st.cam.y, x1 = st.vw / 3, x2 = st.vw * 2 / 3, y1 = st.vh / 3, y2 = st.vh * 2 / 3;
    let dx = px < x1 ? px - x1 : px > x2 ? px - x2 : 0, dy = py < y1 ? py - y1 : py > y2 ? py - y2 : 0;
    if (st.camBack) { const far = Math.hypot(dx, dy); if (far < 4) st.camBack = false; else { const k = Math.min(1, Math.max(0.1, 5 / far)); dx *= k; dy *= k; } }
    st.cam.x += dx; st.cam.y += dy; clampCam();
  }
  const inView = (x, y) => { const px = x * st.ts - st.cam.x, py = y * st.ts - st.cam.y; return px > 0 && py > 0 && px < st.vw && py < st.vh; };

  // follow one finger until it lifts: move(event), then up(event). up(null) means it was taken away (a pause, or the game stopped)
  function track(id, move, up) {
    const end = ev => { removeEventListener('pointermove', onMv); removeEventListener('pointerup', onEnd); removeEventListener('pointercancel', onEnd); if (st) st.fingers.delete(let_go); up(ev); };
    const onMv = ev => { if (ev.pointerId === id && st) move(ev); }, onEnd = ev => { if (ev.pointerId === id) end(st && ev.type === 'pointerup' ? ev : null); }, let_go = () => end(null);
    addEventListener('pointermove', onMv); addEventListener('pointerup', onEnd); addEventListener('pointercancel', onEnd); st.fingers.add(let_go);
  }
  const letGo = () => { for (const end of [...st.fingers]) end(); if (st.plan) st.plan.drag = null; if (st.table) st.table.drag = null; if (st.line) endLine(); };
  const overBag = (x, y) => { const r = st.bag.getBoundingClientRect(); return y > r.top - 6 && x > r.left && x < r.right; };

  /* ---------- the bag: items fly in, and can be dragged out ---------- */
  function fly(item, wx, wy, delay = 0) {
    st.pending = st.pending || {}; st.w.inv[item]++; st.pending[item] = (st.pending[item] || 0) + 1;
    const el = document.createElement('img'); el.className = 'fly'; el.src = icon(item); st.box.appendChild(el);
    const br = st.box.getBoundingClientRect(), sr = st.slots[item].getBoundingClientRect();
    const x0 = wx * st.ts - st.cam.x - 23, y0 = wy * st.ts - st.cam.y - 23, x1 = sr.left - br.left + sr.width / 2 - 23, y1 = sr.top - br.top + sr.height / 2 - 23;
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 120;
    const mine = st, done = () => { el.remove(); if (st !== mine) return; st.pending[item]--; showInv(item); SFX.pop(2); };
    el.style.transform = `translate(${x0}px,${y0}px)`;
    let a; try { a = el.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)` }, { transform: `translate(${x0}px,${y0 - 40}px) scale(1.3)`, offset: 0.25 },
      { transform: `translate(${mx}px,${my}px) scale(1.1)`, offset: 0.6 }, { transform: `translate(${x1}px,${y1}px) scale(.8)` }], { duration: 750, delay, easing: 'ease-in-out', fill: 'both' }); } catch (e) {}
    if (a) a.onfinish = done; else setTimeout(done, 750 + delay);
  }
  // into the bag: flying there if it can be seen, otherwise quietly
  function gain(item, x, y, delay) { if (inView(x, y)) fly(item, x, y, delay); else { st.w.inv[item]++; showInv(); } }
  // the build button (a little house with a hammer) and the smash button (a sledgehammer, with a crack of stars)
  function toolIcon(kind) {
    const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d');
    if (kind === 'build') {
      drawBuild(c, 12, 42, 52, { v: BUILDS.findIndex(b => b.id === 'house') }, 0.6);
      c.save(); c.translate(80, 94); c.rotate(0.45); TOOLS.hammer(c, 72); c.restore();
    } else if (kind === 'belt') {   // a corner of belt with a log on it
      const s = 64; c.lineCap = 'butt'; for (const [wide, col] of [[40, '#8a5a2e'], [33, '#b98a52'], [26, '#59616d']]) { c.strokeStyle = col; c.lineWidth = wide; c.beginPath(); c.moveTo(2, 64); c.lineTo(36, 64); c.quadraticCurveTo(64, 64, 64, 36); c.lineTo(64, 4); c.stroke(); }
      c.strokeStyle = '#ffd25a'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(55, 24); c.lineTo(64, 14); c.lineTo(73, 24); c.stroke(); drawItem(c, 'log', 28, 60, s * 0.74);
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
  const menuOpen = on => { st.menu.classList.toggle('on', on); st.bldBtn.classList.toggle('on', on); if (on) { showInv(); smashMode(false); beltMode(false); } };
  // smash mode: the buildings wobble, and tapping one takes it down; tapping anything else goes back to normal
  const smashMode = on => { st.smashing = on; st.smashBtn.classList.toggle('on', on); if (on) { st.menu.classList.remove('on'); st.bldBtn.classList.remove('on'); beltMode(false); } };
  // choosing a building opens the table, even when there isn't enough for it yet: then it shows what's still missing
  function onMenuDown(e) {
    if (!st || st.paused) return;
    const cd = e.target.closest('.bcard'); if (!cd) return;
    e.preventDefault(); e.stopPropagation(); cd.classList.add('down');
    track(e.pointerId, () => {}, ev => { cd.classList.remove('down'); const r = cd.getBoundingClientRect(); if (ev && !st.paused && ev.clientX > r.left - 20 && ev.clientX < r.right + 20 && ev.clientY > r.top - 20 && ev.clientY < r.bottom + 20) { menuOpen(false); openTable(+cd.dataset.b); } });
  }

  /* ---------- just built, and putting it down ---------- */
  // the waiting buildings, by kind, newest first. The one he's putting down or hammering up isn't in the bag meanwhile
  function waitingKinds() {
    const out = st.plan ? st.plan.b : st.p.task && st.p.task.kind === 'build' ? st.p.task.b : null, left = [...st.w.waiting], at = left.lastIndexOf(out); if (at >= 0) left.splice(at, 1);
    return [...new Set(left.reverse())].map(b => ({ b, n: left.filter(x => x === b).length }));
  }
  function showMade() {
    const kinds = waitingKinds(), sig = JSON.stringify(kinds); if (sig === st.madeSig || st.fingers.size) return; st.madeSig = sig;   // not while a finger's down: it may be on one of these
    st.made.forEach((sl, i) => {
      const k = kinds[i]; sl.classList.toggle('full', !!k); sl.classList.toggle('gone', !k && i > 0);
      sl.querySelector('img').src = buildIcon(k ? k.b : BUILDS.findIndex(b => b.id === 'house')); sl.querySelector('b').textContent = k && k.n > 1 ? k.n : '';
    });
  }
  // a tap brings its blueprint out near him, a drag brings it out under the finger
  function onMadeDown(e, i) {
    const kind = waitingKinds()[i];
    if (!kind) { if (st.plan) planBack(); SFX.pick(); return; }   // its blueprint is out: back in
    const x0 = e.clientX, y0 = e.clientY; let out = false; SFX.pick();
    track(e.pointerId, ev => {
      if (!out && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 14) { out = true; openPlan(kind.b); st.plan.drag = { dx: 0, dy: 0.3 }; }
      if (out && st.plan && st.plan.drag) planTo(ev);
    }, ev => { if (!out) { if (ev && !st.paused) openPlan(kind.b); } else if (ev) planDrop(ev); });
  }
  // could a building stand here? Grass and flowers don't mind: they go into the bag
  const soft = o => !o || o.k === 'grass' || o.k === 'flower';
  const fits = (x, y) => inWorld(x, y) && !isMount(x, y) && soft(st.w.cells[y * W + x]);
  function openPlan(b, at) {
    menuOpen(false); smashMode(false); beltMode(false); st.held = null; const p = st.p;
    if (!at) { const f = { left: [-2, 0], right: [2, 0], up: [0, -2], down: [0, 2] }[p.face] || [0, 2], px = Math.floor(p.x), py = Math.floor(p.y);
      at = freeNear(px + f[0], py + f[1], 5, (x, y) => fits(x, y) && Math.max(Math.abs(x - px), Math.abs(y - py)) > 1) || [px + f[0], py + f[1]]; }
    st.plan = { b, x: at[0], y: at[1], drag: null, no: 0 };
  }
  function planBack() { if (!st.plan) return; st.plan = null; SFX.pick(); }
  function planDown(e) {
    const q = st.plan, [wx, wy] = toWorld(e), on = Math.abs(wx - q.x - 0.5) < 1.1 && wy > q.y - 1 && wy < q.y + 1.4;
    if (q.drag && !on) return;   // a second finger resting on the screen
    q.drag = on ? { dx: q.x + 0.5 - wx, dy: q.y + 0.5 - wy } : { dx: 0, dy: 0 }; const mine = q.drag; planTo(e);   // touched somewhere else: it comes to the finger
    track(e.pointerId, ev => { if (st.plan === q && q.drag === mine) planTo(ev); }, ev => { if (ev && st.plan === q && q.drag === mine) planDrop(ev); });
  }
  function planTo(ev) { const q = st.plan, [, , sx, sy] = toWorld(ev); Object.assign(q.drag, { sx, sy, over: overBag(ev.clientX, ev.clientY) }); planSnap(); }
  function planSnap() {
    const q = st.plan, x = clamp(Math.floor((q.drag.sx + st.cam.x) / st.ts + q.drag.dx), 0, W - 1), y = clamp(Math.floor((q.drag.sy + st.cam.y) / st.ts + q.drag.dy), 0, H - 1);
    if (x !== q.x || y !== q.y) { q.x = x; q.y = y; if (!q.drag.over) blip(fits(x, y) ? 620 : 300, 0.04, 'sine', 0.08); }
  }
  function planDrop(ev) { const q = st.plan; if (!q || !q.drag) return; planTo(ev); const over = q.drag.over; q.drag = null; if (over) planBack(); }
  function planBuild() {
    const q = st.plan, p = st.p; if (!q) return;
    if (!fits(q.x, q.y)) { q.no = 0.5; SFX.boing(); return; }
    p.task = { kind: 'build', b: q.b, tx: q.x, ty: q.y, x: q.x + 0.5, y: q.y + 0.5, hits: 0 }; p.path = null; p.repath = 0; st.plan = null; say('build');
  }
  // the building goes up: out of the waiting ones and into the world, in one go
  function putUp(b, x, y) {
    const w = st.w, i = y * W + x, was = w.cells[i], at = w.waiting.lastIndexOf(b); if (at < 0) return; w.waiting.splice(at, 1);
    w.cells[i] = { k: 'build', x, y, v: b, born: w.t }; lookOver(w);
    if (was) gain(was.k === 'grass' ? 'fiber' : 'flower', x + 0.5, y + 0.4);
    for (let k = st.drops.length - 1; k >= 0; k--) { const d = st.drops[k]; if (Math.floor(d.x) === x && Math.floor(d.y) === y) { st.drops.splice(k, 1); gain(d.item, d.x, d.y); } }   // nothing's left underneath
    SFX.pop(1); SFX.pop(3); st.shake = 0.1; say(BUILDS[b].line); burst(x + 0.5, y + 0.5, 18, ['#fff6c8', '#ffe27a', '#c9a06a'], 3, 'spark'); save();
  }
  // a finger dragging something near the edge of the screen moves the view along
  function edgeScroll(dt) {
    const f = st.line && st.line.moved ? st.line : st.plan && st.plan.drag; if (!f || f.sx == null || f.over) return;
    const zone = 70, bagTop = st.vh - 92, push = v => clamp(v / zone, 0, 1) * 10 * st.ts * dt;
    const dx = push(f.sx - st.vw + zone) - push(zone - f.sx), dy = push(f.sy - bagTop + zone) - push(zone - f.sy); if (!dx && !dy) return;
    st.cam.x += dx; st.cam.y += dy; clampCam(); if (st.line) lineHere(); else planSnap();
  }
  // a building all in one colour, like a drawing of it. Made once for each size and colour
  function tinted(b, s, colour, strength) {
    const key = [b, s, colour].join(); if (st.tints[key]) return st.tints[key];
    const w = s * 2.4, h = s * 2.6, t = document.createElement('canvas'); t.width = Math.ceil(w * st.dpr); t.height = Math.ceil(h * st.dpr); const c = t.getContext('2d'); c.scale(st.dpr, st.dpr);
    drawBuild(c, s * 0.7, s * 1.4, s, { v: b }, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = strength; c.fillStyle = colour; c.fillRect(0, 0, w, h);
    return (st.tints[key] = { t, w, h, draw(to, x, y) { to.drawImage(t, x - s * 0.7, y - s * 1.4, w, h); } });   // x, y: the top left of its tile
  }
  function drawPlan(c, s, now) {
    const q = st.plan; if (q.drag && q.drag.over) return;
    const ok = fits(q.x, q.y), x = q.x * s, y = q.y * s;
    gridLines(c, s, q.x, q.y, 3);
    c.fillStyle = ok ? 'rgba(70,220,90,.5)' : 'rgba(235,60,45,.5)'; c.fillRect(x, y, s, s);
    c.strokeStyle = ok ? '#eaffea' : '#ffe0da'; c.lineWidth = Math.max(2, s * 0.05); c.strokeRect(x, y, s, s);
    if (q.no > 0) q.no = Math.max(0, q.no - 1 / 60);
    c.save(); c.translate(Math.sin(q.no * 40) * s * 0.12, q.drag ? -s * 0.12 : Math.sin(now * 3) * s * 0.03); c.globalAlpha = 0.88;
    tinted(q.b, s, ok ? '#d6ffdb' : '#ff8f7f', 0.4).draw(c, x, y); c.restore(); c.globalAlpha = 1;
  }
  // faint lines between the tiles around one, fading out with distance
  function gridLines(c, s, tx, ty, far) {
    c.lineWidth = 1.5;
    for (let y = ty - far; y <= ty + far; y++) for (let x = tx - far; x <= tx + far; x++) { const d = dist(x, y, tx, ty); if (d > far + 0.3) continue; c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - d / (far + 1))})`; c.strokeRect(x * s, y * s, s, s); }
  }
  function planButton(name, draw, press) {
    const el = document.createElement('div'); el.className = 'planBtn ' + name; const t = document.createElement('canvas'); t.width = t.height = 96; draw(t.getContext('2d')); el.appendChild(t); st.box.appendChild(el);
    el.addEventListener('pointerdown', e => { if (!st || st.paused) return; e.preventDefault(); el.style.scale = 0.9;
      track(e.pointerId, () => {}, ev => { el.style.scale = ''; const r = el.getBoundingClientRect(); if (ev && !st.paused && dist(ev.clientX, ev.clientY, r.left + r.width / 2, r.top + r.height / 2) < r.width) press(); }); });
    return el;
  }
  function drawTick(c) { c.strokeStyle = '#fff'; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(14, 52); c.lineTo(38, 76); c.lineTo(83, 20); c.stroke(); }
  function drawIntoBag(c) {   // an arrow down into a box
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(12, 56); c.lineTo(12, 86); c.lineTo(84, 86); c.lineTo(84, 56); c.stroke();
    c.beginPath(); c.moveTo(48, 10); c.lineTo(48, 62); c.moveTo(28, 44); c.lineTo(48, 64); c.lineTo(68, 44); c.stroke();
  }
  // under the blueprint, or above it when there's no room; out of the way while it's being dragged
  function placePlanButtons() {
    const q = st.plan, on = !!q && !q.drag; st.yes.classList.toggle('on', on); st.back.classList.toggle('on', on); if (!on) return;
    const s = st.ts, cx = clamp((q.x + 0.5) * s - st.cam.x, 70, st.vw - 120), low = (q.y + 1) * s - st.cam.y + 14, y = clamp(low + 78 > st.vh - 96 ? (q.y - 0.75) * s - st.cam.y - 86 : low, 8, st.vh - 180);
    st.yes.classList.toggle('no', !fits(q.x, q.y)); st.yes.style.transform = `translate(${Math.round(cx - 39)}px,${Math.round(y)}px)`; st.back.style.transform = `translate(${Math.round(cx + 52)}px,${Math.round(y + 9)}px)`;
  }

  /* ---------- the building table ----------
     st.table: b the building, in: how many of each are in, cells: the bundles on the shelf, places: the places on the
     blueprint (full once a piece has landed in it), moving: pieces on their way, done: every place is filled and paid for.
     The bag isn't touched until the last piece is in. */
  function openTable(b) {
    planBack(); smashMode(false); beltMode(false); st.held = null;
    const cv = document.createElement('canvas'); cv.className = 'buildTable'; st.box.appendChild(cv);
    st.table = { b, cv, c: cv.getContext('2d'), in: Object.fromEntries(Object.keys(BUILDS[b].cost).map(it => [it, 0])), cells: [], places: [], moving: [], drag: null, t: 0, quiet: 0, dirty: true, done: 0, hop: null, sayLine: 0 };
    cv.addEventListener('pointerdown', onTableDown); layTable(); say(BUILDS[b].line, true); paintTable();
  }
  function closeTable() { if (!st.table) return; const done = st.table.done; if (st.table.drag) st.table.drag = null; st.table.cv.remove(); const b = st.table.b; st.table = null; st.last = performance.now(); showInv(); if (done) openPlan(b); showMade(); render(); }
  const tableLeft = item => have(item) - st.table.in[item];                     // still in the bag
  const tableEmpty = item => BUILDS[st.table.b].cost[item] - st.table.in[item];  // places still empty

  // where everything goes, for this screen
  function layTable() {
    const T = st.table, b = BUILDS[T.b], w = st.vw, h = st.vh, full = new Set(T.places.filter(p => p.full).map(p => p.item + p.i));
    T.cv.width = Math.round(w * st.dpr); T.cv.height = Math.round(h * st.dpr); T.w = w; T.h = h; T.sprites = {};
    const top = h < 560 ? 14 : 96, shelf = T.shelf = h - clamp(h * 0.235, 116, 186);   // top: clear of the home and pause buttons
    const s = T.s = Math.min((shelf - top - 30) / b.size[1], (w - 280) / b.size[0], 620), bw = b.size[0] * s, bh = b.size[1] * s; T.ground = shelf - 26; T.box = { x: w / 2 - bw / 2, y: T.ground - bh, w: bw, h: bh };
    const items = Object.keys(b.cost), widest = Math.max(...items.map(it => new Set(b.spots[it].map(p => p[0])).size)); T.piece = clamp(bw / widest * 0.92, 44, 130);
    T.places = items.flatMap(item => b.spots[item].map(([x, y], i) => ({ item, i, x: T.box.x + x * bw, y: T.box.y + y * bh, full: full.has(item + i) || (!T.moving.some(m => m.place === item + i) && i < T.in[item]), glow: 1 })));
    T.places.forEach(p => { p.cell = nearestTo(p, T.places, [T.box.x - s * 0.5, T.box.y - s * 0.6, T.box.x + bw + s * 0.5, T.ground + s * 0.3]); });
    T.groups = items.map(item => { const ps = T.places.filter(p => p.item === item), a = T.piece * 0.5, v = T.piece * (item === 'log' ? 0.3 : 0.45);
      const x = Math.min(...ps.map(p => p.x)) - a, y = Math.min(...ps.map(p => p.y)) - v; return { item, x, y, w: Math.max(...ps.map(p => p.x)) + a - x, h: Math.max(...ps.map(p => p.y)) + v - y }; });
    // the shelf: bundles of one to four of each thing it needs
    const gap = 26, cw = Math.min(118, (w - 40 - gap * (items.length - 1)) / (items.length * BUNDLE)), all = items.length * BUNDLE * cw + gap * (items.length - 1); let x = (w - all) / 2; T.cells = [];
    T.panels = items.map(item => { const panel = { item, x: x - 8, y: shelf + 10, w: cw * BUNDLE + 16, h: h - shelf - 20 }; for (let n = 1; n <= BUNDLE; n++) { T.cells.push({ item, n, x: x + cw / 2, y: shelf + 10 + (h - shelf - 20) / 2, w: cw, h: h - shelf - 20, back: null }); x += cw; } x += gap; return panel; });
    T.close = { x: w - 76, y: top + 46, r: 36 };
    // the building in colour, and the same as a pale blue drawing
    const pic = pale => { const t = document.createElement('canvas'); t.width = T.cv.width; t.height = T.cv.height; const c = t.getContext('2d'); c.scale(st.dpr, st.dpr); c.beginPath(); c.rect(14, 12, w - 28, shelf - 22); c.clip(); drawBuild(c, w / 2 - s / 2, T.ground - s * 0.88, s, { v: T.b }, 0.4);
      if (pale) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.8; c.fillStyle = '#a9cdea'; c.fillRect(0, 0, w, h); } return t; };
    T.colour = pic(false); T.pale = pic(true); T.back = tableBack(T); T.dirty = true;
  }
  // the part of a box that's nearer to one place than to any other: that part of the building appears with its piece
  function nearestTo(p, all, [x0, y0, x1, y1]) {
    let shape = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const q of all) {
      if (q === p) continue; const nx = q.x - p.x, ny = q.y - p.y, mid = (q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y) / 2, side = ([x, y]) => x * nx + y * ny - mid, next = [];
      shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length], sa = side(a), sb = side(b); if (sa <= 0) next.push(a); if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) { const k = sa / (sa - sb); next.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }); shape = next;
    }
    return shape;
  }
  const rounded = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  // what doesn't change: the blueprint paper and the wooden shelf
  function tableBack(T) {
    const t = document.createElement('canvas'), { w, h, shelf } = T, r = rng(5); t.width = T.cv.width; t.height = T.cv.height; const c = t.getContext('2d'); c.scale(st.dpr, st.dpr);
    c.fillStyle = '#9a6a3a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 46) { c.fillStyle = y / 46 % 2 ? '#a07040' : '#94643a'; c.fillRect(0, y, w, 44); c.strokeStyle = 'rgba(70,40,15,.25)'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const x = r() * w, l = 40 + r() * 160; c.beginPath(); c.moveTo(x, y + 8 + r() * 28); c.lineTo(x + l, y + 8 + r() * 28); c.stroke(); } }
    c.fillStyle = 'rgba(50,25,8,.3)'; rounded(c, 18, 20, w - 32, shelf - 24, 14); c.fill();
    c.fillStyle = '#e6f2fb'; rounded(c, 14, 12, w - 28, shelf - 22, 12); c.fill(); c.save(); c.clip();
    c.strokeStyle = '#cfe3f3'; c.lineWidth = 1; for (let x = 14; x < w; x += 28) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, shelf); c.stroke(); } for (let y = 12; y < shelf; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#8fb8d8'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, T.ground + 2); c.lineTo(w - 40, T.ground + 2); c.stroke(); c.restore();
    for (const [x, y] of [[30, 28], [w - 30, 28], [30, shelf - 26], [w - 30, shelf - 26]]) { circle(c, x, y, 7, '#d2483a'); circle(c, x - 2, y - 2, 2.5, '#ffb0a0'); }
    c.fillStyle = '#6b4424'; c.fillRect(0, shelf, w, h - shelf); c.fillStyle = '#85572f'; c.fillRect(0, shelf, w, 6);
    for (const p of T.panels) { c.fillStyle = '#f3e1bf'; rounded(c, p.x, p.y, p.w, p.h, 14); c.fill(); }
    for (const q of T.cells) if (q.n > 1) { c.strokeStyle = 'rgba(120,80,40,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x - q.w / 2, q.y - q.h * 0.36); c.lineTo(q.x - q.w / 2, q.y + q.h * 0.36); c.stroke(); }
    return t;
  }
  // a picture kept for next time
  function tableSprite(key, w, h, draw) {
    const T = st.table; if (T.sprites[key]) return T.sprites[key];
    const t = document.createElement('canvas'); t.width = Math.ceil(w * st.dpr * 1.4); t.height = Math.ceil(h * st.dpr * 1.4); const c = t.getContext('2d'); c.scale(st.dpr * 1.4, st.dpr * 1.4); draw(c, w, h); return (T.sprites[key] = { t, w, h });
  }
  const allOne = (c, w, h, colour, strength) => { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = strength; c.fillStyle = colour; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
  // where each thing in a bundle lies, in sizes of the thing: logs on top of each other like steps, the rest like the dots on a die
  const bundleSpots = (item, n) => item === 'log' ? Array.from({ length: n }, (_, i) => [0, ((n - 1) / 2 - i) * 0.37]) : { 1: [[0, 0]], 2: [[-0.4, 0], [0.4, 0]], 3: [[-0.4, 0.36], [0.4, 0.36], [0, -0.36]], 4: [[-0.4, 0.36], [0.4, 0.36], [-0.4, -0.36], [0.4, -0.36]] }[n];
  function bundleSprite(item, n, grey) {
    const q = st.table.cells[0], size = item === 'log' ? Math.min(q.w * 0.96, (q.h - 34) / 1.5) : Math.min(q.w * 0.52, (q.h - 24) * 0.56);
    return tableSprite(`bundle ${item} ${n} ${grey}`, size * 2.1, size * 2.1, (c, w, h) => {
      for (const [x, y] of bundleSpots(item, n)) drawItem(c, item, w / 2 + x * size, h / 2 + y * size, size);
      if (n > 1 && item === 'log') { const tall = (n * 0.37 + 0.04) * size; c.fillStyle = '#e8c36a'; c.fillRect(w / 2 - size * 0.24, h / 2 - tall / 2, size * 0.07, tall); c.fillRect(w / 2 + size * 0.1, h / 2 - tall / 2, size * 0.07, tall); }   // tied up with straw
      if (grey) allOne(c, w, h, '#cbbda2', 0.88);
    });
  }
  // an empty place: the shape of the thing, in white with a blue edge
  function placeSprite(item, colour) {
    const size = st.table.piece; return tableSprite(`place ${item} ${colour}`, size * 1.3, size * 1.3, (c, w, h) => {
      const inner = document.createElement('canvas'); inner.width = Math.ceil(w * 3); inner.height = Math.ceil(h * 3); const ic = inner.getContext('2d'); ic.scale(3, 3); drawItem(ic, item, w / 2, h / 2, size * 0.92); allOne(ic, w, h, '#ffffff', 1);
      const edge = document.createElement('canvas'); edge.width = inner.width; edge.height = inner.height; const ec = edge.getContext('2d'); ec.drawImage(inner, 0, 0); ec.globalCompositeOperation = 'source-atop'; ec.fillStyle = colour; ec.fillRect(0, 0, edge.width, edge.height);
      const e = 3; for (let a = 0; a < 12; a++) c.drawImage(edge, Math.cos(a * Math.PI / 6) * e, Math.sin(a * Math.PI / 6) * e, w, h); c.drawImage(inner, 0, 0, w, h);
    });
  }
  const stamp = (c, sp, x, y, k = 1) => c.drawImage(sp.t, x - sp.w * k / 2, y - sp.h * k / 2, sp.w * k, sp.h * k);

  function onTableDown(e) {
    const T = st && st.table; if (!T || st.paused) return; e.preventDefault(); audio();
    const r = T.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (dist(x, y, T.close.x, T.close.y) < T.close.r + 14) { track(e.pointerId, () => {}, ev => { if (ev && st.table === T && !st.paused && dist(ev.clientX - r.left, ev.clientY - r.top, T.close.x, T.close.y) < T.close.r + 30) { SFX.pick(); closeTable(); } }); return; }
    if (T.drag || T.done) return;
    const near = T.cells.filter(q => Math.abs(x - q.x) < q.w / 2 + 14 && y > T.shelf - 30).sort((a, b) => Math.abs(x - a.x) - Math.abs(x - b.x))[0]; if (!near || near.back) return;
    T.quiet = 0; T.dirty = true;
    if (near.n > tableLeft(near.item)) { near.no = 0.4; SFX.pick(); return; }   // not that many in the bag
    const d = T.drag = { cell: near, x, y }; SFX.pick();
    const at = ev => { d.x = ev.clientX - r.left; d.y = ev.clientY - r.top; T.dirty = true; T.quiet = 0; };
    track(e.pointerId, ev => { if (T.drag === d) at(ev); }, ev => {
      if (st?.table !== T || T.drag !== d) return; T.drag = null; T.dirty = true; if (!ev) return; at(ev);
      if (d.y < T.shelf + 4) putBundle(near, d.x, d.y - 34); else near.back = { x: d.x, y: d.y - 34, t: 0, dur: 0.18 };
    });
  }
  // a bundle let go over the blueprint: its pieces go into the empty places one after the other, or it bounces back
  function putBundle(cell, x, y) {
    const T = st.table, { item, n } = cell, g = T.groups.find(q => q.item === item), had = T.in[item];
    if (n > tableEmpty(item)) { cell.back = { x, y, via: [g.x + g.w / 2, g.y + g.h / 2], t: 0, dur: 0.75 }; g.no = 0.6; setSaid(0.28, () => { SFX.boing(); say('tooMany', true); }); return false; }
    T.in[item] += n; const size = bundleSpots(item, n);
    T.places.filter(p => p.item === item).slice(had, had + n).forEach((p, k) => T.moving.push({ place: p.item + p.i, item, x: x + size[k][0] * 50, y: y + size[k][1] * 50, t: -k * 0.13, dur: 0.24, k: had + k }));
    setSaid(0.1, () => say(sumKey(had, n), true));
    if (Object.keys(T.in).every(it => !tableEmpty(it))) {   // the last piece is in: paid for and waiting to be put down, whatever happens next
      for (const [it, count] of Object.entries(BUILDS[T.b].cost)) st.w.inv[it] -= count;
      st.w.waiting.push(T.b); st.w.tableSeen = true; T.done = 0.001; save();
    }
    return true;
  }
  function setSaid(wait, run) { st.table.later = { wait, run }; }   // in a moment, in the table's own time (so a pause holds it too)

  const EASE = k => 1 - (1 - k) ** 3;
  function tableFrame(dt) {
    const T = st.table; T.t += dt; T.quiet += dt;
    if (T.later && (T.later.wait -= dt) <= 0) { const { run } = T.later; T.later = null; run(); }
    for (const q of T.cells) { if (q.no > 0) { q.no = Math.max(0, q.no - dt); T.dirty = true; } if (q.back) { T.dirty = true; if ((q.back.t += dt) >= q.back.dur) q.back = null; } }
    for (const g of T.groups) if (g.no > 0) { g.no = Math.max(0, g.no - dt); T.dirty = true; }
    for (const p of T.places) if (p.full && p.glow < 1) { p.glow = Math.min(1, p.glow + dt * 3); T.dirty = true; }
    for (const m of [...T.moving]) { T.dirty = true; m.t += dt; if (m.t >= m.dur) { T.moving.splice(T.moving.indexOf(m), 1); const p = T.places.find(q => q.item + q.i === m.place); p.full = true; p.glow = 0; SFX.pop(m.k); SFX.chop(); } }
    if (T.done && !T.moving.length) {
      const was = T.done; T.done += dt; T.dirty = true; const at = t => was < t && T.done >= t;
      if (at(1.5)) { SFX.tada(); say('made', true); T.bits = Array.from({ length: 46 }, (_, i) => ({ x: T.w / 2, y: T.ground - T.box.h * 0.5, vx: rnd(-1, 1) * 520, vy: rnd(-760, -120), r: rnd(0, 6), col: FLOWER_COLS[i % 6] })); }
      if (T.bits) for (const q of T.bits) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 1000 * dt; q.r += dt * 7; }
      if (T.done > 3.3) { closeTable(); return; }
    }
    const hint = tableHint(); if (hint || T.hinting) T.dirty = true; T.hinting = !!hint;
    if (!T.done && !Object.keys(T.in).some(it => tableEmpty(it) && tableLeft(it) > 0)) T.dirty = true;   // nothing more to put in: the way out beats
    if (T.dirty) { T.dirty = false; paintTable(hint); }
  }
  // a hand shows one good bundle to drag: straight away the first time ever, and after 20 s of nothing happening
  function tableHint() {
    const T = st.table, first = !st.w.tableSeen && !Object.values(T.in).some(n => n); if (T.drag || T.done || T.moving.length || T.quiet < (first ? 1.2 : 20)) return null;
    const item = Object.keys(T.in).find(it => tableEmpty(it) && tableLeft(it) > 0); if (!item) return null;
    const n = Math.min(BUNDLE, tableEmpty(item), tableLeft(item)), cell = T.cells.find(q => q.item === item && q.n === n), g = T.groups.find(q => q.item === item), k = ((T.quiet - (first ? 1.2 : 20)) % 2.6) / 2.6;
    return { cell, k, x: cell.x + (g.x + g.w / 2 - cell.x) * EASE(clamp((k - 0.15) / 0.55, 0, 1)), y: cell.y + (g.y + g.h / 2 - cell.y) * EASE(clamp((k - 0.15) / 0.55, 0, 1)) };
  }
  function paintTable(hint) {
    const T = st.table, c = T.c, { w, h } = T; c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0); c.globalAlpha = 1; c.drawImage(T.back, 0, 0, w, h);
    const party = T.done > 1.5 ? T.done - 1.5 : 0;
    if (party) {   // finished: it hops about in full colour, then goes off to the bag
      const leave = EASE(clamp((party - 1.3) / 0.5, 0, 1)), sl = st.made[0].getBoundingClientRect(), br = st.box.getBoundingClientRect(), tx = sl.left - br.left + 33, ty = sl.top - br.top + 60;
      const hop = Math.abs(Math.sin(party * 7)) * Math.max(0, 1 - party / 1.2), flat = 1 + Math.cos(party * 14) * 0.06 * Math.max(0, 1 - party / 1.2), k = 1 - leave * 0.86;
      c.save(); c.translate(w / 2, T.ground - T.box.h / 2); c.rotate(party * 0.4); c.globalAlpha = 0.5 * (1 - leave); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-50, -w); c.lineTo(50, -w); c.closePath(); c.fill(); } c.restore();
      c.save(); c.translate(w / 2 + (tx - w / 2) * leave, T.ground - hop * 60 + (ty - T.ground) * leave); c.scale(k * flat, k / flat); c.drawImage(T.colour, -w / 2, -T.ground, w, h); c.restore();
      for (const q of T.bits || []) { c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.fillStyle = q.col; c.fillRect(-7, -4, 14, 8); c.restore(); }
    } else {
      c.globalAlpha = 0.62; c.drawImage(T.pale, 0, 0, w, h); c.globalAlpha = 1;
      for (const p of T.places) if (p.full) { c.save(); c.globalAlpha = p.glow; c.beginPath(); p.cell.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.clip(); c.drawImage(T.colour, 0, 0, w, h); c.restore(); }
      const held = T.drag && T.drag.cell;
      for (const g of T.groups) {
        const over = held && held.item === g.item, sx = g.no > 0 ? Math.sin(g.no * 45) * 9 : 0, left = tableEmpty(g.item);
        c.save(); c.translate(sx, 0); c.setLineDash([9, 7]); c.lineWidth = over ? 5 : 3; c.strokeStyle = g.no > 0 ? '#d2483a' : over ? '#f0a020' : left ? '#5f97c4' : '#58b368'; rounded(c, g.x, g.y, g.w, g.h, 18);
        c.fillStyle = over ? 'rgba(255,236,170,.6)' : 'rgba(255,255,255,.34)'; if (left) c.fill(); c.stroke(); c.restore();
      }
      const would = held && T.drag.y < T.shelf + 4 ? held.n : 0;
      for (const p of T.places) {   // pop: a full place jumps a little as its piece lands
        const waiting = p.i - T.in[p.item];   // 0 is the next empty one
        if (p.full) { const k = 1 + Math.sin(Math.min(1, p.glow) * Math.PI) * 0.35; drawItem(c, p.item, p.x, p.y, T.piece * 0.92 * k); }
        else stamp(c, placeSprite(p.item, would && held.item === p.item && waiting >= 0 && waiting < would ? '#f0a020' : '#4a87b8'), p.x + (T.groups.find(g => g.item === p.item).no > 0 ? Math.sin(T.groups.find(g => g.item === p.item).no * 45) * 9 : 0), p.y);
      }
      for (const g of T.groups) if (T.in[g.item]) numeral(c, T.in[g.item], g.x + g.w + 4, g.y + 2, 17);
    }
    for (const q of T.cells) {   // the shelf
      const held = T.drag && T.drag.cell === q, short = q.n > tableLeft(q.item) || !!T.done; if (held || q.back) { c.globalAlpha = 0.25; stamp(c, bundleSprite(q.item, q.n, true), q.x, q.y); c.globalAlpha = 1; continue; }
      stamp(c, bundleSprite(q.item, q.n, short), q.x + (q.no > 0 ? Math.sin(q.no * 50) * 6 : 0), q.y); if (!short) numeral(c, q.n, q.x + q.w * 0.5 - 15, q.y + q.h * 0.5 - 15, 11);
    }
    for (const m of T.moving) { const p = T.places.find(q => q.item + q.i === m.place), k = EASE(clamp(m.t / m.dur, 0, 1)); drawItem(c, m.item, m.x + (p.x - m.x) * k, m.y + (p.y - m.y) * k - Math.sin(k * Math.PI) * 26, T.piece * 0.92); }
    if (!T.done) {   // the way out. It beats when there's nothing more to put in: time to go gathering
      const go = !Object.keys(T.in).some(it => tableEmpty(it) && tableLeft(it) > 0), q = T.close, r = q.r * (go ? 1 + Math.sin(T.t * 5) * 0.09 : 1); circle(c, q.x, q.y, r + 4, '#fff'); circle(c, q.x, q.y, r, '#d2483a');
      c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x - r * 0.36, q.y - r * 0.36); c.lineTo(q.x + r * 0.36, q.y + r * 0.36); c.moveTo(q.x + r * 0.36, q.y - r * 0.36); c.lineTo(q.x - r * 0.36, q.y + r * 0.36); c.stroke();
    }
    for (const q of T.cells) if (q.back) {   // on its way back to the shelf, off the blueprint if it had too many
      const k = q.back.t / q.back.dur; let x, y; if (q.back.via) { const hit = 0.35; if (k < hit) { const e = k / hit; x = q.back.x + (q.back.via[0] - q.back.x) * e; y = q.back.y + (q.back.via[1] - q.back.y) * e; } else { const e = (k - hit) / (1 - hit); x = q.back.via[0] + (q.x - q.back.via[0]) * e; y = q.back.via[1] + (q.y - q.back.via[1]) * e - Math.sin(e * Math.PI) * 130; } } else { const e = EASE(k); x = q.back.x + (q.x - q.back.x) * e; y = q.back.y + (q.y - q.back.y) * e; }
      c.save(); c.translate(x, y); if (q.back.via && k > 0.35) c.rotate((k - 0.35) * 9.66); stamp(c, bundleSprite(q.item, q.n, false), 0, 0, 1.3 - k * 0.3); c.restore();
    }
    if (T.drag) { stamp(c, bundleSprite(T.drag.cell.item, T.drag.cell.n, false), T.drag.x, T.drag.y - 34, 1.3); }
    if (hint) { const fade = Math.min(1, hint.k * 8, (1 - hint.k) * 6); c.globalAlpha = fade * 0.9; stamp(c, bundleSprite(hint.cell.item, hint.cell.n, false), hint.x, hint.y, 1.2); drawHand(c, hint.x + 14, hint.y + 18, 62); c.globalAlpha = 1; }
  }
  const numeral = (c, n, x, y, r) => { circle(c, x, y, r + 2, '#fff'); circle(c, x, y, r, '#6b4424'); c.fillStyle = '#fff'; c.font = `800 ${Math.round(r * 1.35)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + 1); c.textBaseline = 'alphabetic'; };
  // a pointing hand, its fingertip at (x, y)
  function drawHand(c, x, y, s) {
    c.save(); c.translate(x, y); c.rotate(-0.35); c.scale(s / 60, s / 60); c.fillStyle = '#fff'; c.strokeStyle = '#5b4636'; c.lineWidth = 3.5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-7, 6); c.quadraticCurveTo(-7, -2, 0, -2); c.quadraticCurveTo(7, -2, 7, 6); c.lineTo(7, 28); c.quadraticCurveTo(16, 24, 19, 30); c.quadraticCurveTo(29, 27, 31, 35); c.quadraticCurveTo(39, 34, 39, 43); c.lineTo(37, 60); c.quadraticCurveTo(34, 74, 16, 74); c.quadraticCurveTo(0, 74, -7, 62); c.lineTo(-19, 46); c.quadraticCurveTo(-20, 37, -7, 42); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  function onBagDown(e) {
    if (!st || st.paused) return;
    if (e.target.closest('.bld')) { e.preventDefault(); planBack(); menuOpen(!st.menu.classList.contains('on')); SFX.pick(); return; }
    if (e.target.closest('.beltTool')) { e.preventDefault(); beltMode(!st.belting); SFX.pick(); return; }
    if (e.target.closest('.smash')) { e.preventDefault(); planBack(); smashMode(!st.smashing); SFX.pick(); return; }
    const sl = e.target.closest('.slot'); if (!sl) return;
    if (st.made.includes(sl)) { e.preventDefault(); onMadeDown(e, st.made.indexOf(sl)); return; }
    const item = sl.dataset.item, n = st.w.inv[item] - (st.pending && st.pending[item] || 0); if (n <= 0) return;
    e.preventDefault();
    const ghost = document.createElement('img'); ghost.className = 'ghost'; ghost.src = icon(item); st.box.appendChild(ghost);
    const br = st.box.getBoundingClientRect(), moveTo = ev => { ghost.style.transform = `translate(${ev.clientX - br.left}px,${ev.clientY - br.top}px)`; };
    moveTo(e);
    track(e.pointerId, moveTo, ev => {
      ghost.remove(); if (!ev || overBag(ev.clientX, ev.clientY)) return;   // let go over the bag: nothing
      placeAt(item, (ev.clientX - br.left + st.cam.x) / st.ts, (ev.clientY - br.top + st.cam.y) / st.ts);
    });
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
      const belt = cellAt(w, tx, ty); if (belt && belt.k === 'belt' && canTake(belt, item, belt.v)) { w.inv[item]--; showInv(); SFX.pop(0); handOn(belt, item, belt.v, 0); save(); return; }   // onto a belt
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
      const o = cellAt(st.w, Math.floor(wx), Math.floor(wy)); if (o && o.k === 'belt') return { belt: o };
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
    if (!fresh && st.held && st.held.took) return;                         // the finger that took something off a belt
    const h = pick(wx, wy);
    if (st.smashing && h && h.belt) { pullUp(h.belt.x, h.belt.y); if (st.held) st.held.sweep = true; save(); return; }   // belts come up at once, and a whole row with one sweep
    if (!fresh && st.held && st.held.sweep) return;
    if (fresh && !st.smashing && !(h && h.wolf) && takeOffBelt(wx, wy)) { if (st.held) st.held.took = true; return; }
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
    if (st.plan) { planDown(e); return; }
    if (st.belting) { lineDown(e); return; }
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

  /* ---------- drawing a belt with a finger ----------
     st.line: path, the tiles the finger's been through; was, what each of them was before (so going back undoes it); mine,
     the new pieces; erase, for a line that began by going back along a belt: that takes the belt up instead. */
  const beltMode = on => { if (st.line) endLine(); if (on && !st.belting) say('belt', true); st.belting = on; st.beltBtn.classList.toggle('on', on); if (on) { smashMode(false); st.menu.classList.remove('on'); st.bldBtn.classList.remove('on'); planBack(); st.held = null; if (st.p.task && st.p.task.kind === 'go') st.p.task = null; } };
  const tileKey = (x, y) => y * W + x, canBelt = (x, y) => { if (!inWorld(x, y) || isMount(x, y)) return false; const o = st.w.cells[tileKey(x, y)]; return soft(o) || o.k === 'belt'; };
  const isStop = (x, y) => { const b = kindOfBuild(cellAt(st.w, x, y)); return !!(b.makes || b.stores); };   // a building a belt can start or end at
  const wayFrom = (a, b) => WAYS.findIndex(([dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);
  function lineDown(e) {
    if (st.line && st.line.moved) return;                                  // a second finger. One that was only resting gives way
    const [wx, wy, sx, sy] = toWorld(e), x = Math.floor(wx), low = Math.floor(wy), y = !isStop(x, low) && isStop(x, low + 1) && soft(cellAt(st.w, x, low)) && wy - low > 0.2 ? low + 1 : low;   // on the roof of a mill: from the mill
    const L = st.line = { path: canBelt(x, y) || isStop(x, y) ? [[x, y]] : [], was: new Map(), mine: new Map(), erase: false, moved: false, sx, sy };
    track(e.pointerId, ev => { if (st.line !== L) return; const [, , nx, ny] = toWorld(ev); if (!L.moved && Math.hypot(nx - sx, ny - sy) < 14) return; L.moved = true; L.sx = nx; L.sy = ny; lineHere(); },
      ev => { if (st?.line !== L) return; if (ev && L.moved && !L.erase) ontoRoof(ev); endLine(); if (ev && !L.moved && !takeOffBelt(wx, wy)) { beltMode(false); aim(wx, wy, true); } });   // a tap, not a line: back to walking about
  }
  // let go on the roof of a storehouse, which stands up over the tile behind it: into the storehouse
  function ontoRoof(ev) { const L = st.line, at = L.path[L.path.length - 1], y = toWorld(ev)[1]; if (at && L.path.length > 1 && !isStop(...at) && isStop(at[0], at[1] + 1) && y - at[1] > 0.2 && y < at[1] + 1 && !L.path.some(p => p[0] === at[0] && p[1] === at[1] + 1)) lineTo(at[0], at[1] + 1); }
  function lineHere() { const L = st.line; lineTo(clamp(Math.floor((L.sx + st.cam.x) / st.ts), 0, W - 1), clamp(Math.floor((L.sy + st.cam.y) / st.ts), 0, H - 1)); }
  // the finger's on this tile now: the line goes there by the shortest way round whatever's in between
  function lineTo(x, y) {
    const L = st.line; let last = L.path[L.path.length - 1]; if (!last) { if (canBelt(x, y) || isStop(x, y)) L.path.push([x, y]); return; }
    if (last[0] === x && last[1] === y) return;
    const back = L.path.findIndex(p => p[0] === x && p[1] === y);
    if (!L.erase && back >= 0) { L.path.length = back + 1; layLine(); return; }   // gone back: the rest of it goes again
    if (L.path.length > 1 && isStop(...last) && !L.erase) { L.path.pop(); last = L.path[L.path.length - 1]; }   // on past a building it could have ended at
    if (L.erase) { const n = 4 * Math.max(Math.abs(x - last[0]), Math.abs(y - last[1])); for (let i = 1; i <= n; i++) pullUp(Math.round(last[0] + (x - last[0]) * i / n), Math.round(last[1] + (y - last[1]) * i / n)); L.path = [[x, y]]; return; }   // every belt the finger goes over
    const route = beltRoute(last, [x, y], L.path); if (!route) return;
    if (L.path.length === 1) { const first = cellAt(st.w, ...route[0]); if (first && first.k === 'belt' && first.cross == null && first.v === turned(wayFrom(last, route[0]))) { L.erase = true; pullUp(...last); for (const at of route) pullUp(...at); L.path = [[x, y]]; return; } }
    L.path.push(...route); layLine();
  }
  function beltRoute(from, to, not) {
    const end = tileKey(...to), seen = new Set(not.map(p => tileKey(...p))), came = new Map(), far = Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) + 10; let edge = [[...from]]; seen.add(tileKey(...from));
    const across = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]), ways = across ? [0, 2, 1, 3] : [1, 3, 0, 2];
    for (let n = 0; n < far && edge.length; n++) {
      const next = [];
      for (const [x, y] of edge) for (const way of ways) {
        const nx = x + WAYS[way][0], ny = y + WAYS[way][1], key = tileKey(nx, ny); if (!inWorld(nx, ny) || seen.has(key) || !(canBelt(nx, ny) || (key === end && isStop(nx, ny)))) continue;
        seen.add(key); came.set(key, [x, y]); next.push([nx, ny]);
        if (key === end) { const route = []; let at = [nx, ny]; while (at[0] !== from[0] || at[1] !== from[1]) { route.unshift(at); at = came.get(tileKey(...at)); } return route; }
      }
      edge = next;
    }
    return null;
  }
  /* the pieces along the line, each going the way the finger went. Where there's a belt already: straight over it makes a
     crossing, ending on it joins it, and turning on it (or starting on it and leaving) turns that piece the finger's way */
  function layLine() {
    const L = st.line, w = st.w; for (const [key, was] of L.was) { w.cells[key] = was.o; if (was.o && was.o.k === 'belt') { was.o.v = was.v; was.o.cross = was.cross; } }
    const on = new Set(L.path.map(p => tileKey(...p))); for (const [key, piece] of L.mine) if (!on.has(key)) { emptyBelt(piece); L.mine.delete(key); } for (const key of [...L.was.keys()]) if (!on.has(key)) L.was.delete(key);
    L.path.forEach(([x, y], i) => {
      if (isStop(x, y) || L.path.length < 2) return; const a = i ? wayFrom(L.path[i - 1], [x, y]) : null, b = i < L.path.length - 1 ? wayFrom([x, y], L.path[i + 1]) : null, key = tileKey(x, y);
      if (!L.was.has(key)) { const o = w.cells[key]; L.was.set(key, { o, v: o?.v, cross: o?.cross }); SFX.pop(i % 6); }
      const o = L.was.get(key).o;
      if (!o || o.k !== 'belt') { let piece = L.mine.get(key); if (!piece) L.mine.set(key, piece = { k: 'belt', x, y, v: 0, cross: null, on: [] }); piece.v = b ?? a; w.cells[key] = piece; return; }
      const has = way => way === o.v || way === o.cross;
      if (b == null) { if (!has(a) && o.cross != null) { o.v = a; o.cross = null; } }                       // ends here: it joins
      else if (a == null || a !== b) { if (!(o.cross == null && o.v === b)) { o.v = b; o.cross = null; } }   // starts or turns here
      else if (!has(a)) { if (a % 2 === o.v % 2) o.v = a; else o.cross = a; }                                // straight over it
    });
    lookOver(w);
  }
  function endLine() {
    const L = st.line; if (!L) return; st.line = null;
    for (const [key, was] of L.was) if (was.o && was.o.k !== 'belt') gain(was.o.k === 'grass' ? 'fiber' : 'flower', key % W + 0.5, Math.floor(key / W) + 0.4);   // it was laid over grass or a flower
    lookOver(st.w); if (L.moved) save();
  }
  const emptyBelt = o => { o.on.forEach((q, i) => gain(q.item, o.x + 0.5, o.y + 0.5, i * 90)); o.on = []; };
  // a piece of belt taken up: what's on it goes into the bag
  function pullUp(x, y) {
    const o = cellAt(st.w, x, y); if (!o || o.k !== 'belt') return false;
    st.w.cells[tileKey(x, y)] = null; emptyBelt(o); lookOver(st.w); SFX.pop(0); burst(x + 0.5, y + 0.6, 5, ['#5b6470', '#ffd25a'], 1.8); return true;
  }
  // where a thing on a belt is, in tiles: along the middle, round the corner if it came in from the side
  function onBelt(o, q) {
    const out = wayOut(o, q), [ix, iy] = WAYS[q.d === turned(out) ? out : q.d], [ox, oy] = WAYS[out], k = q.at, a = (1 - k) * (1 - k) * 0.5, b = k * k * 0.5; return [o.x + 0.5 - ix * a + ox * b, o.y + 0.5 - iy * a + oy * b];
  }
  const atDoor = o => [o.x + 0.5 + WAYS[o.side][0] * 0.78, o.y + 0.62 + WAYS[o.side][1] * 0.7];   // what a mill has made, waiting outside it
  // a tap on something on a belt, or waiting outside a mill: into the bag
  function takeOffBelt(wx, wy) {
    let best = null, near = 0.48; const w = st.w;
    for (const o of w.belts) if (Math.abs(o.x + 0.5 - wx) < 1.6 && Math.abs(o.y + 0.5 - wy) < 1.6) for (const q of o.on) { const [x, y] = onBelt(o, q), d = dist(x, y - 0.1, wx, wy); if (d < near) { near = d; best = { q, x, y, take: () => o.on.splice(o.on.indexOf(q), 1) }; } }
    for (const o of w.makers) if (o.out) { const [x, y] = atDoor(o), d = dist(x, y, wx, wy); if (d < near) { near = d; best = { q: { item: o.out }, x, y, take: () => { o.out = null; } }; } }
    if (!best) return false; best.take(); SFX.pick(); fly(best.q.item, best.x, best.y - 0.1); return true;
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
          st.fx.push({ kind: 'log', x: lx, y: ly, life: 0.5, gives: ['log', 'sapling'], done: () => { fly('log', lx, ly - 0.2); fly('sapling', lx, ly - 0.2, 180); } });
          w.cells[i] = { k: 'stump', x: o.x, y: o.y, born: t };
        }
      }
    }
    const count = k => { let n = 0; for (const o of w.cells) if (o && o.k === k) n++; return n; };
    const building = p.task && p.task.kind === 'build' ? p.task : null, randomSpot = ok => { for (let k = 0; k < 30; k++) { const x = 3 + Math.floor(Math.random() * (W - 6)), y = 3 + Math.floor(Math.random() * (H - 6)); if (ok(x, y) && !(building && building.tx === x && building.ty === y)) return [x, y]; } return null; };
    const tm = st.timers;
    if ((tm.grass -= dt) <= 0) { tm.grass = 3; if (count('grass') < 70) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'grass', x: s[0], y: s[1], born: t, life: rnd(1050, 1350) }; } }
    if ((tm.flower -= dt) <= 0) { tm.flower = 9; if (count('flower') < 45) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'flower', x: s[0], y: s[1], v: Math.floor(Math.random() * 6), born: t }; } }
    if ((tm.rock -= dt) <= 0) { tm.rock = 40; if (count('rock') < 28) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'rock', x: s[0], y: s[1], hp: 3 }; } }
    if ((tm.tree -= dt) <= 0) { tm.tree = 30; if (count('tree') + count('sapling') < 80) { const s = randomSpot(emptyGround); if (s) w.cells[s[1] * W + s[0]] = { k: 'sapling', x: s[0], y: s[1], born: t }; } }
    // picking up things put down, by walking over them
    for (let i = st.drops.length - 1; i >= 0; i--) { const d = st.drops[i]; if (t - d.born > 1.5 && dist(d.x, d.y, p.x, p.y) < 0.5) { st.drops.splice(i, 1); fly(d.item, d.x, d.y - 0.2); SFX.pick(); } }
    runBelts(w, dt, (item, o) => { o.shake = 1; if (inView(o.x + 0.5, o.y)) fly(item, o.x + 0.5, o.y); else { w.inv[item]++; showInv(); } });
    for (const o of w.makers) if (o.made) { o.made = false; if (inView(o.x + 0.5, o.y)) { SFX.pop(0); burst(...atDoor(o), 5, ['#fff6c8', '#c9a06a'], 1.6); } }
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
    if (task.kind === 'go' && st.held && !st.held.sweep && !st.held.took) { const wx = (st.held.sx + st.cam.x) / st.ts, wy = (st.held.sy + st.cam.y) / st.ts, gx = Math.floor(wx), gy = Math.floor(wy);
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
      if (!st.w.waiting.includes(task.b)) { p.task = null; follow(); return; }
      if (!fits(task.tx, task.ty)) { p.task = null; openPlan(task.b, [task.tx, task.ty]); follow(); return; }   // something's there now: choose again
      const onIt = Math.floor(p.x) === task.tx && Math.floor(p.y) === task.ty;
      const close = !onIt && Math.max(Math.abs(Math.floor(p.x) - task.tx), Math.abs(Math.floor(p.y) - task.ty)) <= 1 && dist(p.x, p.y, task.x, task.y) < 1.6;
      if (close) {
        p.path = null; faceTo(p, task.x - p.x, task.y - p.y); p.tool = 'hammer';
        if (p.swing <= 0 && (p.workT -= dt) <= 0) {
          p.workT = 0.15; p.swing = 1;
          p.onHit = () => {
            if (p.task !== task) return;
            task.hits++; SFX.chop(); burst(task.x, task.y + 0.2, 6, ['#c9a06a', '#8a5a2e', '#b3b0ab'], 2);
            if (task.hits >= 3) { p.task = null; putUp(task.b, task.tx, task.ty); }
          };
        }
      } else {
        if ((!p.path || !p.path.length) && p.repath <= 0) {
          p.repath = 0.3;
          const path = pathNextTo(p.x, p.y, task.tx, task.ty);
          p.path = path || [];
          if (!path) { p.task = null; SFX.chop(); putUp(task.b, task.tx, task.ty); }   // he can't get there: it goes up anyway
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
          st.fx.push({ kind: 'piece', x, y, x0: o.x + 0.5, y0: o.y + 0.6, life: 0.35 + i * 0.18, max: 0.35 + i * 0.18, gives: ['stone'], done: () => { SFX.pop(i); fly('stone', x, y - 0.2); } });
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
    lookOver(w); const pieces = inside(o); for (const [it, n] of Object.entries(b.cost)) for (let k = 0; k < n; k++) pieces.push(it);
    pieces.forEach((it, k) => {
      const a = (k / pieces.length) * Math.PI * 2 + Math.random() * 0.4, r = rnd(0.7, 1.3), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6, life = 0.6 + k * 0.14;
      st.fx.push({ kind: 'piece', item: it, x, y, x0: cx, y0: cy - 0.2, life, max: life, gives: [it], done: () => { SFX.pop(k % 6); fly(it, x, y - 0.2); } });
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
      else { tr.state = 'roar'; tr.t = 0; SFX.roar(); st.shake = 1.2; p.scared = 8; if (p.task && p.task.kind !== 'build') p.task = null; p.path = null; p.swing = 0; p.spin = 0; say('run'); }
    } else if (tr.state === 'roar') {
      if (tr.t > 1.7) { tr.state = 'go'; tr.t = 0; }
    } else {
      const d = dist(tr.x, tr.y, tr.hx, tr.hy); tr.face = tr.hx < tr.x ? -1 : 1;
      if (d > 0.2) { tr.x += (tr.hx - tr.x) / d * TROLL_SPEED * dt; tr.y += (tr.hy - tr.y) / d * TROLL_SPEED * dt; tr.moving = true; }
      else tr.alpha -= dt * 1.5;
      if (tr.alpha <= 0 || tr.t > 10) { st.troll = null; st.trollReady = w.t + 45; }
    }
  }

  /* ---------- belts, drawn ---------- */
  // one tile of belt coming in one way and going out another, with its arrows a little way along. Each is drawn once and kept
  const BELT_FRAMES = 12;
  function beltPicture(way, out, frame) {
    const key = ['belt', way, out, frame].join(); if (st.tints[key]) return st.tints[key];
    const s = st.ts, t = document.createElement('canvas'); t.width = t.height = Math.ceil(s * st.dpr); const c = t.getContext('2d'); c.scale(t.width / s, t.height / s);
    const [ix, iy] = WAYS[way], [ox, oy] = WAYS[out], at = k => { if (k < 0) return [(0.5 + ix * (k - 0.5)) * s, (0.5 + iy * (k - 0.5)) * s]; if (k > 1) return [(0.5 + ox * (k - 0.5)) * s, (0.5 + oy * (k - 0.5)) * s]; const a = (1 - k) * (1 - k) * 0.5, b = k * k * 0.5; return [(0.5 - ix * a + ox * b) * s, (0.5 - iy * a + oy * b) * s]; };
    const strip = (wide, colour) => { c.strokeStyle = colour; c.lineWidth = wide * s; c.beginPath(); c.moveTo((0.5 - ix * 0.52) * s, (0.5 - iy * 0.52) * s); if (way === out) c.lineTo((0.5 + ox * 0.52) * s, (0.5 + oy * 0.52) * s); else c.quadraticCurveTo(s / 2, s / 2, (0.5 + ox * 0.52) * s, (0.5 + oy * 0.52) * s); c.stroke(); };
    strip(0.82, 'rgba(30,45,20,.28)'); strip(0.76, '#8a5a2e'); strip(0.68, '#b98a52'); strip(0.56, '#4b525c'); strip(0.48, '#59616d');
    c.strokeStyle = '#ffd25a'; c.lineWidth = s * 0.065; c.lineCap = c.lineJoin = 'round';
    for (let i = -1; i < 3; i++) { const k = (i + frame / BELT_FRAMES) / 2, [x, y] = at(k), [x2, y2] = at(k + 0.01), a = Math.atan2(y2 - y, x2 - x); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-s * 0.06, -s * 0.12); c.lineTo(s * 0.06, 0); c.lineTo(-s * 0.06, s * 0.12); c.stroke(); c.restore(); }
    return (st.tints[key] = t);
  }
  // no belts yet: a hand shows how one's drawn, from a mill if there's one on the screen
  function beltHint(c, s, now) {
    const from = st.w.makers.find(o => inView(o.x - 1, o.y) && inView(o.x + 5, o.y)) || { x: Math.floor(st.p.x) - 2, y: Math.floor(st.p.y) + 1 }, k = (now % 2.6) / 2.6, along = EASE(clamp((k - 0.12) / 0.6, 0, 1)) * 3.4; c.globalAlpha = 0.75 * Math.min(1, (1 - k) * 6);
    for (let i = 1; i <= Math.ceil(along); i++) c.drawImage(beltPicture(0, 0, 0), (from.x + i) * s, from.y * s, s + 0.5, s + 0.5); c.globalAlpha = Math.min(1, k * 8, (1 - k) * 6); drawHand(c, (from.x + 0.5 + along) * s, (from.y + 0.5) * s, s * 1.1); c.globalAlpha = 1;
  }
  // flat on the ground, under everything that stands up
  function drawBelts(c, s, now, x0, y0, x1, y1) {
    const w = st.w, frame = Math.floor(w.t * BELT_SPEED * 2 * BELT_FRAMES) % BELT_FRAMES, seen = w.belts.filter(o => o.x >= x0 && o.x < x1 && o.y >= y0 && o.y < y1), wobble = st.smashing ? Math.sin(now * 9) * s * 0.04 : 0;
    const put = (o, way, out) => c.drawImage(beltPicture(way, out, frame), o.x * s + wobble, o.y * s, s + 0.5, s + 0.5);
    const load = (o, q) => { const [x, y] = onBelt(o, q); ellipse(c, x * s, y * s + s * 0.09, s * 0.19, s * 0.08, 'rgba(0,0,0,.25)'); drawItem(c, q.item, x * s, y * s - s * 0.04, s * 0.46); };
    for (const o of seen) {
      for (const way of o.joins) { const [dx, dy] = WAYS[way], img = beltPicture(way, way, frame), n = img.width / 4, k = s / 4; c.drawImage(img, dx < 0 ? n * 3 : 0, dy < 0 ? n * 3 : 0, dx ? n : n * 4, dy ? n : n * 4, o.x * s + (dx < 0 ? k * 3 : 0) + wobble, o.y * s + (dy < 0 ? k * 3 : 0), dx ? k : s, dy ? k : s); }   // up to its edge
      put(o, o.bend, o.v);
    }
    for (const o of w.makers) {   // the chute things come out of
      if (o.x < x0 || o.x >= x1 || o.y < y0 || o.y >= y1) continue; const [dx, dy] = WAYS[o.side], x = (o.x + 0.5 + dx * 0.62) * s, y = (o.y + 0.5 + dy * 0.62) * s;
      c.fillStyle = '#8a5a2e'; c.fillRect(x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6); c.fillStyle = '#c99a62'; c.fillRect(x - s * (dx ? 0.3 : 0.23), y - s * (dy ? 0.3 : 0.23), s * (dx ? 0.6 : 0.46), s * (dy ? 0.6 : 0.46));
    }
    const under = (o, q) => o.cross != null && q.d !== o.cross;
    for (const o of seen) for (const q of o.on) if (o.cross == null || under(o, q)) load(o, q);
    for (const o of seen) if (o.cross != null) put(o, o.cross, o.cross);                       // a crossing: the second belt goes over the first
    for (const o of seen) if (o.cross != null) for (const q of o.on) if (!under(o, q)) load(o, q);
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
    drawBelts(c, s, now, x0, y0, x1, y1);
    if (st.belting) { const [tx, ty] = st.line && st.line.path.length ? st.line.path[st.line.path.length - 1] : [Math.floor(st.p.x), Math.floor(st.p.y)]; gridLines(c, s, tx, ty, 5); }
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
          const store = kindOfBuild(o).stores, wob = st.smashing ? Math.sin(now * 9 + o.x * 1.7) * 0.05 : 0, hit = o.shake > 0 && !store ? Math.sin(now * 70) * o.shake * s * 0.08 : 0;
          if (wob || hit) { c.save(); c.translate(px + s * 0.5 + hit, py + s * 0.9); c.rotate(wob); c.translate(-px - s * 0.5, -py - s * 0.9); drawBuild(c, px, py, s, o, now); c.restore(); }
          else drawBuild(c, px, py, s, o, now);
          if (o.out) {   // made, and nowhere to put it: it waits outside, and the mill has a sleep
            const [x, y] = atDoor(o); drawItem(c, o.out, x * s, y * s - s * 0.1 - Math.abs(Math.sin(now * 2.5)) * s * 0.05, s * 0.5);
            for (let i = 0; i < 2; i++) { const k = (now * 0.4 + i / 2) % 1; c.globalAlpha = Math.sin(k * Math.PI); c.fillStyle = '#fff'; c.font = `800 ${Math.round(s * (0.2 + k * 0.14))}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('z', px + s * (0.75 + k * 0.25), py - s * (0.35 + k * 0.45)); } c.globalAlpha = 1;
          }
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
    if (st.plan) drawPlan(c, s, now);
    if (st.belting && !st.line && !w.belts.length) beltHint(c, s, now);
    // bits flying about
    for (const q of st.parts) {
      const a = Math.min(1, q.life / 0.3), x = q.x * s, y = (q.y - q.z * 0.3) * s; c.globalAlpha = a;
      if (q.kind === 'spark') star(c, x, y, s * 0.06, q.col);
      else if (q.kind === 'leaf' || q.kind === 'petal') { c.save(); c.translate(x, y); c.rotate(q.r); ellipse(c, 0, 0, s * (q.kind === 'petal' ? 0.07 : 0.06), s * 0.03, q.col); c.restore(); }
      else { c.fillStyle = q.col; c.fillRect(x - s * 0.03, y - s * 0.03, s * 0.06, s * 0.06); }
    }
    c.globalAlpha = 1;
    c.restore();
    placePlanButtons();
  }
  function loop(ts) {
    if (!st || st.paused) return;
    const dt = clamp((ts - st.last) / 1000, 0, 0.05); st.last = ts;   // never backwards: a frame's time can be from just before a resume
    if (st.table) tableFrame(dt);   // the world waits while he's at the building table
    else { edgeScroll(dt); tick(dt); showMade(); render(); }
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

  window.LittleWorld = { start, stop, pause, resume, reset, thumb, LINES, get running() { return !!st; }, get paused() { return !!(st && st.paused); }, _st: () => st, _path: (sx, sy, x, y) => pathTo(sx, sy, x, y),
    // for the checks: the world's time going on without waiting for it, and the lists of things
    _step: secs => { for (let t = 0; st && t < secs; t += 0.03) { if (st.table) tableFrame(0.03); else { edgeScroll(0.03); tick(0.03); showMade(); } } }, _lists: { BUILDS, W, H, MOST_ON_BELTS }, _save: save, _belts: { lookOver: () => lookOver(st.w) } };
})();
