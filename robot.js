/* Robot Rumble: a little robot rolls through the jungle, always to the right, and they build it bigger while it goes.
   - Parts ride past on a belt along the bottom, new ones all the time. Drag one on, or just tap it and it flies to a good place. A tap
     anywhere above the belt makes the robot jump, and it lands with a stomp.
   - The robot is a grid (s.grid: "column,row" -> thing). A block makes it bigger; anything else sits on a side of a block, and a block put where
     something already is pushes it outwards. So every part fits somewhere, and there's no wrong place. Row -1 is under the robot, row 7 the very top.
   - Everything in the way has a toughness (KINDS) and the robot has a strength (power), which goes up with each part. Less than it needs: it leans on
     the thing and shoves, slowly, until it gives. More: it goes straight through and the thing flies. That one rule takes it from a little robot that struggles
     with a bush to one that flattens the jungle. Stages (STAGES) add glowing eyes, heavy steps, torn-up ground and a wave that knocks things down in front.
   - Nobody loses. Animals are never hurt: birds fly off, and one in a tree that falls lands on the robot and rides along.
   - When playMs is up a wall of rock comes: it revs, charges, and breaks through to the evening sun.
   Parts, trees and rocks are drawn once as small pictures (makeArt). If frames are slow the picture gets coarser (tooSlow). Time is the game's own: nothing
   uses setTimeout, so stop() stops everything.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   RobotRumble.start({ root, say(text), sounds, belt, playMs, seed, onDone({ tries, parts, smashed, riders }) })   .pause()   .resume()   .stop()
   For tests: ._st()  ._step(ms) moves it on by hand  ._belt() where the parts on the belt are  ._robot() the middle of the robot  ._add(kind) */
(() => {
  'use strict';
  const { PI, sin, cos, hypot, min, max, abs, floor, ceil, round, sqrt } = Math, TAU = PI * 2;
  const LINES = { block: 'Block!', wheel: 'Wheel!', bigwheel: 'Big wheel!', track: 'Track!', leg: 'Leg!', spring: 'Spring!', drill: 'Drill!', saw: 'Saw!', hammer: 'Hammer!', glove: 'Punch!', jaws: 'Chomp!', plough: 'Scoop!', claw: 'Claw!', spike: 'Spike!',
    cannon: 'Cannon!', laser: 'Laser!', rocket: 'Rocket!', fan: 'Fan!', horn: 'Horn!', chimney: 'Smoke!', dish: 'Dish!', flag: 'Flag!', lamp: 'Light!',
    crash: 'Crash!', smash: 'Smash!', push: 'Push!', timber: 'Timber!', boom: 'Boom!', jump: 'Jump!', stomp: 'Stomp!', splash: 'Splash!', monkey: 'Monkey!', frog: 'Frog!', parrot: 'Parrot!', sloth: 'Sloth!',
    bigger: 'Bigger!', strong: 'Strong robot!', huge: 'Huge robot!', mega: 'Mega robot!', go: 'Go, robot, go!', done: 'You did it!' };
  const CELL = 64, UNDER = 74;                          // a block's size, and the gap under the robot
  const COLS = [-4, 5], ROWS = [0, 6];                  // how far blocks can go; what sits on them can be one further
  const STAGES = [5, 12, 20, 30], STAGE_WORDS = ['bigger', 'strong', 'huge', 'mega'];   // parts added
  const BELT = 112, GAP = 112;                          // the belt's height, and the space for each part on it, in screen dots
  const BELT_SPEED = { slow: 24, normal: 40, fast: 62 };
  const NODE = 430;                                     // the ground has a height every NODE units
  const HELP = 7;                                       // seconds without a touch before a hand shows what to do
  // the parts. type: where it likes to go (block anywhere, mover underneath, tool in front, top on top). power: what it adds to the robot's strength
  const PARTS = {
    red: { type: 'block', power: .5 }, blue: { type: 'block', power: .5 }, yellow: { type: 'block', power: .5 }, green: { type: 'block', power: .5 }, purple: { type: 'block', power: .5 }, engine: { type: 'block', power: .9 },
    wheel: { type: 'mover', power: .5 }, bigwheel: { type: 'mover', power: .8 }, track: { type: 'mover', power: .8 }, leg: { type: 'mover', power: .6 }, spring: { type: 'mover', power: .5 },
    drill: { type: 'tool', power: 1.6 }, saw: { type: 'tool', power: 1.5 }, hammer: { type: 'tool', power: 1.5 }, glove: { type: 'tool', power: 1.3 }, jaws: { type: 'tool', power: 1.6 }, plough: { type: 'tool', power: 1.5 }, claw: { type: 'tool', power: 1.3 }, spike: { type: 'tool', power: 1.1 },
    cannon: { type: 'tool', power: .8 }, laser: { type: 'top', power: .8 }, rocket: { type: 'back', power: 1 }, fan: { type: 'top', power: .4 }, horn: { type: 'top', power: .4 }, chimney: { type: 'top', power: .5 }, dish: { type: 'top', power: .3 }, flag: { type: 'top', power: .3 }, lamp: { type: 'top', power: .3 },
  };
  const OF_TYPE = type => Object.keys(PARTS).filter(k => PARTS[k].type === type);
  const MIX = [['block', .38], ['mover', .14], ['tool', .28], ['top', .15], ['back', .05]];
  // what's in the way. tough: strength x seconds it takes. w, h: its size. from: the robot's strength before it turns up. bits: what it bursts into
  const KINDS = {
    fern: { tough: .3, w: 70, h: 62, from: 0, often: 3, bits: 'leaf' }, bush: { tough: 1.3, w: 120, h: 92, from: 0, often: 3, bits: 'leaf' }, shroom: { tough: 1.2, w: 90, h: 110, from: 0, often: 1.5, bits: 'spore' },
    log: { tough: 2.4, w: 130, h: 62, from: 0, often: 1.3, bits: 'wood' }, bamboo: { tough: 2.6, w: 90, h: 270, from: 2, often: 2, bits: 'leaf', tree: true }, palm: { tough: 3.8, w: 70, h: 330, from: 2, often: 2.4, bits: 'leaf', tree: true },
    rock: { tough: 4.5, w: 130, h: 96, from: 2.5, often: 1.8, bits: 'stone' }, tree: { tough: 5.5, w: 90, h: 370, from: 2.5, often: 3, bits: 'leaf', tree: true }, mound: { tough: 6, w: 130, h: 190, from: 5, often: 1, bits: 'dirt' },
    boulder: { tough: 10, w: 210, h: 190, from: 7, often: 1.6, bits: 'stone' }, giant: { tough: 13, w: 170, h: 560, from: 8, often: 2.6, bits: 'leaf', tree: true }, isle: { tough: 3, w: 230, h: 90, from: 1, often: 1.1, bits: 'dirt', up: 330 },
  };
  const RIDERS = ['monkey', 'frog', 'parrot', 'sloth'];
  const CSS = `
  .robotLand { position: absolute; inset: 0; overflow: hidden; background: #bfe9e4; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .robotLand canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .robotLand .robotVeil { position: absolute; inset: 0; pointer-events: none; background: #fff6dc; opacity: 1; transition: opacity .8s; }
  `;
  let st = null, art = null;

  /* ---------- small helpers ---------- */
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  const pop = t => t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;   // 0 to 1, a little past it and back
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => round(v + (q[i] - v) * t)).join()})`; };
  const pick = (r, list) => list[floor(r() * list.length)];
  const weighted = (r, list) => { let n = r() * list.reduce((sum, [, w]) => sum + w, 0); for (const [v, w] of list) if ((n -= w) < 0) return v; return list[0][0]; };

  /* ---------- drawing things once, to use as pictures ---------- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  // a picture w x h; ax, ay is the point it's placed and turned by (the middle unless given)
  function pic(w, h, draw, ax = w / 2, ay = h / 2, res = 2) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ax, ay); g.lineCap = g.lineJoin = 'round'; draw(g); return { c, w, h, ax, ay }; }
  const INK = '#2c3350';
  const PAINT = { red: ['#ff9b86', '#ec4a4a', '#a92b42'], blue: ['#8fd0ff', '#3b8fe6', '#2557a8'], yellow: ['#fff0a0', '#fbc02d', '#d2821e'], green: ['#b9f2a0', '#4fbf5b', '#26804c'], purple: ['#dcb8ff', '#9a5fe0', '#6036a0'], steel: ['#eef3fa', '#a9b6c9', '#6a7690'], dark: ['#7b86a3', '#4a5373', '#2c3350'], orange: ['#ffd29a', '#f98a35', '#c05220'] };
  const down = (g, y0, y1, cols) => { const s = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const fillLine = (g, fill, w = 3, line = INK) => { g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
  const box = (g, x, y, w, h, r, paint, line = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); fillLine(g, Array.isArray(paint) ? down(g, y, y + h, paint) : paint, line); };
  const disc = (g, x, y, r, fill, line = 0) => { g.beginPath(); g.arc(x, y, r, 0, TAU); fillLine(g, fill, line); };
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const poly = (g, pts, fill, line = 3) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); fillLine(g, fill, line); };
  const shape = (g, d, fill, line = 3, ink = INK) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = ink; g.lineWidth = line; g.stroke(p); } };
  const ball = (g, x, y, r, [light, main, dark], line = 0) => { const s = g.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r); s.addColorStop(0, light); s.addColorStop(.55, main); s.addColorStop(1, dark); disc(g, x, y, r, s, line); };
  const glow = (col, r = 60) => pic(r * 2, r * 2, g => { const s = g.createRadialGradient(0, 0, 0, 0, 0, r), c = rgb(col).join(); s.addColorStop(0, `rgba(${c},.9)`); s.addColorStop(.4, `rgba(${c},.35)`); s.addColorStop(1, `rgba(${c},0)`); disc(g, 0, 0, r, s); }, r, r, 1);

  /* ---------- the robot's parts. Everything but a block is drawn pointing along +x, with the block it's fixed to on its left, ending at x = -32 ---------- */
  function partArt(A) {
    const P = (draw, ax, ay, w = 160, h = 160) => pic(w, h, draw, ax, ay), S = PAINT.steel, D = PAINT.dark;
    const mount = (g, tall = 34) => { box(g, -35, -tall / 2, 13, tall, 4, D); };
    const block = (paint, more) => P(g => { box(g, -34, -34, 68, 68, 11, PAINT[paint], 3.5); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(-27, -29, 54, 9, 5); g.fill(); for (const x of [-25, 25]) for (const y of [-25, 25]) { disc(g, x, y, 3.6, 'rgba(30,35,70,.55)'); disc(g, x - .8, y - .9, 1.8, 'rgba(255,255,255,.75)'); } more(g); }, 40, 40, 80, 80);
    A.blocks = {
      red: block('red', g => { box(g, -15, -13, 30, 28, 6, D, 2.5); for (let i = 0; i < 4; i++) { g.strokeStyle = '#aab6cc'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-9, -7 + i * 5.6); g.lineTo(9, -7 + i * 5.6); g.stroke(); } }),
      blue: block('blue', g => { disc(g, 0, 2, 17, down(g, -16, 18, S), 3); ball(g, 0, 2, 11.5, ['#e9fffb', '#77e3f0', '#2d8fc0'], 2.5); oval(g, -4, -2, 4, 2.6, 'rgba(255,255,255,.9)', -.6); }),
      yellow: block('yellow', g => { g.save(); g.beginPath(); g.roundRect(-26, -9, 52, 22, 4); g.clip(); g.fillStyle = '#2c3350'; g.fillRect(-26, -9, 52, 22); g.fillStyle = '#ffd94a'; for (let i = -3; i < 5; i++) { g.beginPath(); g.moveTo(i * 15, 13); g.lineTo(i * 15 + 8, 13); g.lineTo(i * 15 + 20, -9); g.lineTo(i * 15 + 12, -9); g.fill(); } g.restore(); }),
      green: block('green', g => { g.save(); g.translate(0, 2); star(g, 17, 8, '#fff6b8'); g.restore(); }),
      purple: block('purple', g => { box(g, -17, -14, 34, 30, 5, '#33254f', 2.5); [['#ff6b6b', -9, -6], ['#ffd94a', 0, -6], ['#6be38a', 9, -6], ['#6bc6ff', -9, 7], ['#ff9bd2', 0, 7], ['#ffffff', 9, 7]].forEach(([c, x, y]) => disc(g, x, y, 3.3, c)); }),
      engine: block('orange', g => { disc(g, 0, 2, 20, '#3a2340', 3); }),
    };
    function star(g, r, q, col) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, d = i % 2 ? q : r; g.lineTo(cos(a) * d, sin(a) * d); } g.closePath(); fillLine(g, col, 2.5); }
    A.cog = P(g => { g.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, d = floor(i / 2) % 2 ? 12 : 17; g.lineTo(cos(a) * d, sin(a) * d); } g.closePath(); fillLine(g, down(g, -17, 17, PAINT.yellow), 2.4); disc(g, 0, 0, 5, '#3a2340'); }, 22, 22, 44, 44);
    const tyre = (r, hub, lugs) => P(g => { g.fillStyle = INK; for (let i = 0; i < lugs; i++) { g.save(); g.rotate(i / lugs * TAU); g.beginPath(); g.roundRect(r - 5, -5, 9, 10, 3); g.fill(); g.restore(); } disc(g, 0, 0, r, '#39405e', 3); disc(g, 0, 0, r * .64, down(g, -r * .6, r * .6, PAINT[hub]), 3); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; disc(g, cos(a) * r * .38, sin(a) * r * .38, r * .11, INK); } disc(g, 0, 0, r * .15, '#fff3c0', 2); }, r + 8, r + 8, r * 2 + 16, r * 2 + 16);
    A.wheel = tyre(28, 'red', 12); A.bigwheel = tyre(38, 'yellow', 14);
    A.track = P(g => { box(g, -46, -23, 92, 46, 23, '#39405e', 3.5); box(g, -37, -14, 74, 28, 14, PAINT.green, 2.5); for (const x of [-24, 0, 24]) { disc(g, x, 0, 9, down(g, -9, 9, S), 2.5); disc(g, x, 0, 2.5, INK); } }, 52, 30, 104, 60);
    A.foot = P(g => { shape(g, 'M-20 14 L-20 2 Q-18 -14 -2 -14 Q22 -12 32 6 L32 14 Z', down(g, -14, 14, PAINT.blue)); box(g, -23, 9, 58, 8, 4, D, 2.5); }, 30, 20, 70, 40);
    A.pad = P(g => { box(g, -26, -8, 52, 16, 7, PAINT.purple); }, 30, 12, 60, 24);
    A.mount = P(g => mount(g), 40, 24, 30, 48);
    // the drill turns by sliding its stripes along: a few pictures, one after another
    A.drill = [0, 1, 2, 3].map(k => P(g => { mount(g, 46); box(g, -24, -24, 15, 48, 5, PAINT.yellow); g.beginPath(); g.moveTo(-9, -25); g.lineTo(58, 0); g.lineTo(-9, 25); g.closePath(); g.fillStyle = down(g, -25, 25, S); g.fill(); g.save(); g.clip(); g.strokeStyle = '#5c6785'; g.lineWidth = 6; for (let i = -2; i < 7; i++) { const x = -12 + i * 14 + k * 3.5; g.beginPath(); g.moveTo(x - 9, -30); g.lineTo(x + 7, 30); g.stroke(); } g.restore(); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(); }, 42, 40, 110, 80));
    A.sawArm = P(g => { mount(g); box(g, -26, -8, 42, 16, 6, PAINT.orange); }, 40, 24, 70, 48);
    A.sawBlade = P(g => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, d = i % 2 ? 26 : 34; g.lineTo(cos(a) * d, sin(a) * d); } g.closePath(); fillLine(g, down(g, -34, 34, S), 2.8); for (let i = 0; i < 4; i++) disc(g, cos(i * PI / 2) * 15, sin(i * PI / 2) * 15, 3.5, '#6a7690'); disc(g, 0, 0, 8, '#ec4a4a', 2.5); }, 38, 38, 76, 76);
    A.hammer = P(g => { box(g, -4, -6, 52, 12, 5, ['#e2a56a', '#b87340', '#8a4f2a']); box(g, 34, -26, 28, 52, 7, PAINT.steel, 3.4); box(g, 30, -12, 36, 24, 4, PAINT.red); }, 12, 34, 84, 68);
    A.glove = P(g => { shape(g, 'M-10 -14 L2 -18 Q8 -28 26 -26 Q48 -24 48 -2 Q48 22 26 24 Q8 26 2 16 L-10 14 Z', down(g, -28, 26, PAINT.red), 3.4); shape(g, 'M4 -8 Q16 -14 24 -4 Q26 6 12 6', null, 3); box(g, -16, -15, 11, 30, 4, '#fff6e6'); }, 22, 34, 76, 68);
    A.jaw = P(g => { shape(g, 'M-26 0 L-26 -14 Q-10 -36 26 -30 Q46 -26 50 -6 L50 0 Z', down(g, -34, 0, PAINT.green), 3.4); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-8 + i * 11.5, -2); g.lineTo(-2 + i * 11.5, 11); g.lineTo(4 + i * 11.5, -2); g.closePath(); g.fill(); g.stroke(); } }, 30, 40, 84, 56);
    A.plough = P(g => { mount(g, 40); box(g, -26, -7, 32, 14, 5, D); shape(g, 'M4 -40 Q26 -30 20 0 Q22 26 50 40 L8 40 Q-8 0 4 -40 Z', down(g, -40, 40, PAINT.yellow), 3.6); shape(g, 'M8 -28 Q18 0 30 32', null, 4, 'rgba(255,255,255,.6)'); }, 40, 46, 96, 92);
    A.clawArm = P(g => { mount(g); box(g, -26, -7, 40, 14, 6, S); disc(g, 14, 0, 10, '#9a5fe0', 3); }, 40, 24, 70, 48);
    A.clawHalf = P(g => shape(g, 'M-4 0 Q2 -26 28 -26 Q46 -22 48 -4 Q36 -14 24 -13 Q12 -10 8 2 Z', down(g, -28, 2, PAINT.purple), 3.2), 10, 32, 62, 42);
    A.spike = P(g => { mount(g, 54); for (const [y, l] of [[-18, 40], [18, 40], [0, 58]]) poly(g, [[-22, y - 11], [l - 4, y], [-22, y + 11]], down(g, y - 11, y + 11, S), 3); }, 42, 36, 104, 72);
    A.cannon = P(g => { mount(g, 44); box(g, -24, -19, 62, 38, 12, D, 3.4); box(g, 32, -23, 15, 46, 6, PAINT.red); disc(g, -8, 0, 7, '#fbc02d', 2.4); }, 42, 30, 96, 60);
    A.laser = P(g => { mount(g); box(g, -24, -11, 30, 22, 7, PAINT.purple); for (const x of [2, 11, 20]) box(g, x, -14 + (x - 2) * .2, 6, 28 - (x - 2) * .4, 3, S, 2.2); ball(g, 34, 0, 9, ['#fff', '#ff6bd0', '#c02a90'], 2.6); }, 40, 24, 88, 48);
    A.rocket = P(g => { mount(g, 40); shape(g, 'M-22 -18 L20 -22 L20 22 L-22 18 Z', down(g, -22, 22, PAINT.red), 3.4); box(g, 18, -25, 12, 50, 4, S); box(g, -10, -26, 20, 9, 3, PAINT.yellow, 2.4); box(g, -10, 17, 20, 9, 3, PAINT.yellow, 2.4); }, 42, 32, 82, 64);
    A.flame = P(g => { shape(g, 'M0 -17 Q34 -16 58 0 Q34 16 0 17 Z', '#ff8a2c', 0); shape(g, 'M0 -10 Q20 -9 36 0 Q20 9 0 10 Z', '#fff2a0', 0); }, 2, 20, 62, 40);
    A.post = P(g => { mount(g); box(g, -26, -5, 46, 10, 4, S, 2.6); }, 40, 24, 66, 48);
    A.blades = P(g => { for (const q of [-1, 1]) { g.beginPath(); g.ellipse(0, q * 27, 7, 26, 0, 0, TAU); fillLine(g, down(g, -50, 50, PAINT.blue), 2.8); } disc(g, 0, 0, 8, '#fbc02d', 2.6); }, 14, 58, 28, 116);
    A.horn = P(g => { mount(g); shape(g, 'M-24 -7 L8 -7 Q26 -10 36 -26 L40 -26 L40 26 L36 26 Q26 10 8 7 L-24 7 Z', down(g, -26, 26, PAINT.yellow), 3.2); g.beginPath(); g.ellipse(39, 0, 6, 27, 0, 0, TAU); fillLine(g, '#b06a16', 3); }, 40, 32, 92, 64);
    A.chimney = P(g => { mount(g, 44); box(g, -24, -14, 56, 28, 4, ['#8f9ab5', '#5b6584', '#3a4262'], 3.2); box(g, 26, -19, 14, 38, 4, PAINT.red); box(g, -2, -15, 7, 30, 2, PAINT.yellow, 2); }, 40, 26, 86, 52);
    A.dish = P(g => { mount(g); box(g, -26, -4, 30, 8, 3, S, 2.4); g.beginPath(); g.moveTo(22, -30); g.quadraticCurveTo(-14, 0, 22, 30); g.closePath(); fillLine(g, down(g, -30, 30, ['#ffffff', '#dfe7f2', '#9aa8c0']), 3.2); box(g, 10, -2.5, 26, 5, 2, D, 1.5); disc(g, 38, 0, 6, '#ec4a4a', 2.4); }, 40, 34, 88, 68);
    A.lamp = P(g => { mount(g); box(g, -24, -14, 18, 28, 5, D); shape(g, 'M-7 -17 L6 -17 Q32 -14 32 0 Q32 14 6 17 L-7 17 Z', down(g, -17, 17, ['#fffbe0', '#ffe26a', '#f5a623']), 3.2); }, 40, 24, 78, 48);
    A.neck = P(g => box(g, -14, 12, 28, 24, 5, D), 20, 0, 40, 40);
    // the head. Faces: happy, pleased with itself, fierce
    A.head = [0, 1, 2].map(k => P(g => {
      g.strokeStyle = INK; g.lineWidth = 5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 14, -30); g.lineTo(q * 22, -47); g.stroke(); disc(g, q * 23, -50, 6, k === 2 ? '#ff5a3c' : '#fbc02d', 2.6); }
      box(g, -42, -32, 84, 64, 18, k === 2 ? ['#ffb08c', '#e23f3a', '#8f1f3c'] : ['#ffffff', '#d5deeb', '#94a2bb'], 3.8); box(g, -46, -12, 9, 24, 4, PAINT.red); box(g, 37, -12, 9, 24, 4, PAINT.red);
      box(g, -32, -24, 68, 46, 13, '#223055', 3);
      if (k === 2) { shape(g, 'M-20 11 L30 11 L26 19 L-16 19 Z', '#fff', 2.2); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-10 + i * 8.5, 11); g.lineTo(-10 + i * 8.5, 19); g.strokeStyle = '#223055'; g.lineWidth = 2; g.stroke(); } }
      else if (k) shape(g, 'M-10 9 Q5 22 20 9 Z', '#fff', 2); else shape(g, 'M-6 11 Q4 19 14 11', null, 4, '#8ff0ff');
    }, 54, 62, 108, 100));
    A.eye = [0, 1, 2].map(k => P(g => { disc(g, 0, 0, 11.5, k === 2 ? '#ffdf5a' : '#dffcff'); disc(g, 3.4, 1, 6.4, k === 2 ? '#d3202c' : '#1d3d7c'); disc(g, 5.6, -2, 2.3, '#fff'); if (k) { g.fillStyle = '#223055'; g.beginPath(); g.moveTo(-14, -14); g.lineTo(14, -14); g.lineTo(14, k === 2 ? 0 : -4); g.lineTo(-14, k === 2 ? -9 : -8); g.fill(); } }, 15, 15, 30, 30));
  }

  /* ---------- the jungle ---------- */
  const TRUNK = ['#b98552', '#8f5d38', '#6a4129'];
  const trunk = (g, h, w0, w1, bend = 0, cols = TRUNK) => { g.beginPath(); g.moveTo(-w0, 6); g.quadraticCurveTo(-w1 + bend * .2, -h * .5, bend - w1, -h); g.lineTo(bend + w1, -h); g.quadraticCurveTo(w1 + bend * .2, -h * .5, w0, 6); g.closePath(); const s = g.createLinearGradient(-w0, 0, w0, 0); cols.forEach((c, i) => s.addColorStop(i / 2, c)); g.fillStyle = s; g.fill(); };
  const crown = (g, r, blobs, [light, main, dark]) => { for (const [x, y, q] of blobs) disc(g, x + 3, y + 8, q + 2, dark); for (const [x, y, q] of blobs) { const s = g.createRadialGradient(x - q * .3, y - q * .5, q * .1, x, y, q); s.addColorStop(0, light); s.addColorStop(.7, main); s.addColorStop(1, dark); disc(g, x, y, q, s); } g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; for (let i = 0; i < blobs.length * 4; i++) { const [x, y, q] = blobs[i % blobs.length], a = r() * TAU, d = r() * q * .7; g.beginPath(); g.arc(x + cos(a) * d, y + sin(a) * d, 7, PI * 1.1, PI * 1.8); g.stroke(); } };
  const frond = (g, x, y, a, len, col, dark) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -len * .34, len, len * .2); g.quadraticCurveTo(len * .5, -len * .05, 0, 0); g.fillStyle = col; g.fill(); g.strokeStyle = dark; g.lineWidth = 2; for (let i = 1; i < 8; i++) { const u = i / 8, px = len * u, py = -len * .34 * 2 * u * (1 - u) + len * .2 * u * u; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 3, py + 12 + 9 * sin(u * PI)); g.stroke(); } g.restore(); };
  const GREENS = [['#b7ea6a', '#5db948', '#2f7f3e'], ['#8fe0a0', '#36a46a', '#1b6a54'], ['#dff07a', '#9cc53c', '#5b8a2c'], ['#ffc8dc', '#f07fae', '#b04a86']];
  const rockShape = (g, w, h, r, cols = ['#d3d8dc', '#98a1ab', '#646c7c']) => { const pts = []; for (let i = 0; i <= 9; i++) { const a = PI + i / 9 * PI, q = .86 + r() * .22; pts.push([cos(a) * w / 2 * q, sin(a) * h * q]); } poly(g, [[-w / 2, 8], ...pts, [w / 2, 8]], down(g, -h, 8, cols), 0); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.beginPath(); pts.slice(1, 6).forEach(([x, y], i) => i ? g.lineTo(x * .84, y * .84) : g.moveTo(x * .84, y * .84)); g.stroke(); g.strokeStyle = 'rgba(50,56,80,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .08, -h * .8); g.lineTo(w * .16, -h * .5); g.lineTo(w * .04, -h * .24); g.stroke(); oval(g, -w * .18, -h * .84, w * .16, h * .07, '#7fbf55', -.2); };
  // each: pictures of the thing (a few that differ), and what stays in the ground when it's gone
  function jungleArt(A) {
    const r = random(11), T = (w, h, draw, res = 1.3) => pic(w, h, draw, w / 2, h - 14, res), N = n => Array.from({ length: n }, (_, i) => i);
    A.things = {
      fern: N(2).map(i => T(120, 90, g => { for (let k = 0; k < 7; k++) frond(g, 0, 2, -PI / 2 + (k - 3) * .42, 52 - abs(k - 3) * 3, k % 2 ? GREENS[i][0] : GREENS[i][1], GREENS[i][2]); })),
      bush: N(3).map(i => T(170, 125, g => { crown(g, r, [[-38, -24, 32], [38, -24, 32], [0, -44, 42], [-14, -18, 30], [18, -16, 30]], GREENS[i]); for (let k = 0; k < 7; k++) { const x = (r() - .5) * 100, y = -18 - r() * 48; ball(g, x, y, 5.5, i === 1 ? ['#ffe3e3', '#ff5a6a', '#b62a4a'] : ['#fff', '#ffd84a', '#e39a22']); } })),
      shroom: N(2).map(i => T(130, 140, g => { trunk(g, 70, 20, 14, 0, ['#fff8ea', '#f2e2c6', '#cdb594']); shape(g, 'M-52 -58 Q-46 -112 0 -114 Q46 -112 52 -58 Q0 -42 -52 -58 Z', down(g, -114, -48, i ? PAINT.purple : PAINT.red), 0); for (const [x, y, q] of [[-26, -76, 9], [6, -94, 11], [30, -72, 8], [0, -66, 6]]) oval(g, x, y, q, q * .8, '#fff8ea'); })),
      log: [T(170, 90, g => { box(g, -66, -50, 130, 54, 24, ['#c08a58', '#8f5d38', '#5f3a24'], 0); oval(g, 58, -23, 15, 26, '#e8c08c'); g.strokeStyle = '#a9733f'; g.lineWidth = 3; for (const q of [.35, .7]) { g.beginPath(); g.ellipse(58, -23, 15 * q, 26 * q, 0, 0, TAU); g.stroke(); } oval(g, -24, -50, 32, 8, '#7fbf55'); oval(g, -40, -46, 14, 9, '#95d160'); })],
      bamboo: N(2).map(i => T(190, 320, g => { for (const [x, h, c] of [[-30, 240, 1], [26, 220, 1], [-4, 275, 0]]) { const lean = x * .25; for (let y = 0; y < h; y += 44) { const X = x + lean * y / h; box(g, X - 9, -y - 44, 18, 44, 4, c ? '#6fae3f' : '#9bd255', 0); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X - 5, -y - 40, 4, 34); g.fillStyle = '#4d8030'; g.fillRect(X - 10, -y - 46, 20, 5); if (y > 60) for (const q of [-1, 1]) if (r() < .7) { oval(g, X + q * 26, -y - 52 - r() * 10, 23, 6, q > 0 ? '#8ecb4c' : '#5fa03c', q * -.4); } } } })),
      palm: N(2).map(i => T(330, 410, g => { const b = i ? 30 : -24; trunk(g, 290, 20, 12, b); g.strokeStyle = 'rgba(80,45,25,.5)'; g.lineWidth = 4; for (let y = 24; y < 285; y += 24) { const u = y / 290, x = b * u * u; g.beginPath(); g.moveTo(x - 15 + 4 * u, -y); g.quadraticCurveTo(x, -y + 7, x + 15 - 4 * u, -y); g.stroke(); } for (const a of [-2.9, -2.35, -.8, -.25, -1.95, -1.2, .25, 2.9 + .1]) { const left = cos(a) < 0; g.save(); g.translate(b, -292); if (left) g.scale(-1, 1); frond(g, 0, 0, left ? PI - a - (a > 0 ? 0 : TAU) : a, 125, a < -1 && a > -2.4 ? '#8ed34f' : '#4fa944', '#2f7f3e'); g.restore(); } for (const [x, y] of [[-12, -280], [11, -277], [0, -268]]) ball(g, b + x, y, 12, ['#d9a870', '#8f5d38', '#5a3520']); })),
      tree: N(4).map(i => T(300, 430, g => { trunk(g, 230, 30, 17); g.strokeStyle = TRUNK[2]; g.lineWidth = 12; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, -170); g.quadraticCurveTo(q * 20, -215, q * 62, -240); g.stroke(); } crown(g, r, [[-76, -256, 54], [76, -254, 54], [-40, -318, 60], [46, -316, 58], [0, -268, 64], [4, -352, 48]], GREENS[i]); for (const x of [-92, -50, 66, 100]) { g.strokeStyle = GREENS[i][2]; g.lineWidth = 4; g.beginPath(); g.moveTo(x, -220); g.quadraticCurveTo(x + 9, -190, x - 3, -150 - r() * 30); g.stroke(); } })),
      giant: N(2).map(i => T(560, 640, g => { trunk(g, 400, 72, 36); for (const q of [-1, 1]) { shape(g, `M${q * 28} -150 Q${q * 50} -30 ${q * 112} 8 L${q * 20} 8 Z`, q < 0 ? TRUNK[0] : TRUNK[2], 0); g.strokeStyle = TRUNK[1]; g.lineWidth = 24; g.beginPath(); g.moveTo(0, -310); g.quadraticCurveTo(q * 60, -400, q * 140, -430); g.stroke(); } crown(g, r, [[-178, -430, 74], [178, -430, 74], [-96, -484, 92], [100, -484, 92], [0, -436, 92], [0, -540, 78]], GREENS[i ? 1 : 0]); for (const x of [-200, -140, -70, 90, 150, 212]) { const l = 90 + r() * 90; g.strokeStyle = '#3c8a4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, -380); g.quadraticCurveTo(x + 14, -380 + l / 2, x - 4, -380 + l); g.stroke(); disc(g, x - 4, -380 + l, 7, '#f07fae'); } shape(g, 'M-16 -190 Q0 -222 16 -190 Q14 -164 0 -164 Q-14 -164 -16 -190 Z', '#4a2d1e', 0); }, 1)),
      rock: N(2).map(() => T(160, 120, g => rockShape(g, 130, 92, r))), boulder: N(2).map(() => T(250, 230, g => rockShape(g, 214, 186, r))),
      mound: [T(170, 220, g => { shape(g, 'M-66 8 Q-58 -60 -34 -96 Q-28 -150 -8 -186 Q12 -192 20 -150 Q40 -120 42 -84 Q60 -40 66 8 Z', down(g, -186, 8, ['#e8a868', '#c77a45', '#96532f']), 0); for (const [x, y] of [[-14, -120], [16, -84], [-26, -56], [28, -36], [2, -30]]) oval(g, x, y, 7, 10, '#6e3a22'); })],
      isle: N(2).map(i => pic(270, 190, g => { shape(g, 'M-112 0 Q-90 44 -46 50 Q-24 92 4 84 Q34 92 52 54 Q96 42 112 0 Z', down(g, 0, 90, ['#b9794a', '#8f5535', '#673b28']), 0); box(g, -118, -14, 236, 24, 12, ['#b7ea6a', '#6cc24a', '#4a9a3d'], 0); crown(g, r, [[-54, -32, 24], [-26, -38, 27], [-4, -28, 20]], GREENS[i ? 3 : 1]); for (const x of [34, 58, 82]) { g.strokeStyle = '#4a9a3d'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, -12); g.lineTo(x, -34); g.stroke(); for (let k = 0; k < 5; k++) disc(g, x + cos(k * 1.257) * 7, -38 + sin(k * 1.257) * 7, 5, i ? '#ffd84a' : '#ff8fb8'); disc(g, x, -38, 4, '#fff'); } }, 135, 85, 1.3)),
    };
    A.stump = pic(90, 50, g => { trunk(g, 26, 24, 19); g.beginPath(); g.moveTo(-19, -25); [[-12, -33], [-6, -26], [0, -36], [7, -27], [13, -33], [19, -25]].forEach(p => g.lineTo(...p)); g.closePath(); g.fillStyle = '#e8c08c'; g.fill(); }, 45, 38, 1.3);
    A.tuft = N(4).map(i => pic(60, 46, g => { for (let k = 0; k < 7; k++) { g.strokeStyle = GREENS[k % 2][i % 2]; g.lineWidth = 4.5; g.beginPath(); g.moveTo((k - 3) * 4, 4); g.quadraticCurveTo((k - 3) * 6, -14, (k - 3) * 8.5, -20 - r() * 10); g.stroke(); } if (i > 1) { for (let k = 0; k < 5; k++) disc(g, cos(k * 1.257) * 6, -28 + sin(k * 1.257) * 6, 4.6, i > 2 ? '#fff' : '#ff8fb8'); disc(g, 0, -28, 3.8, '#ffc93c'); } }, 30, 40, 1.3));
    A.bits = {
      leaf: N(3).map(i => pic(30, 20, g => { shape(g, 'M-13 0 Q0 -11 13 0 Q0 11 -13 0 Z', GREENS[i][1], 0); g.strokeStyle = GREENS[i][2]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.stroke(); })),
      wood: N(2).map(i => pic(40, 18, g => poly(g, [[-17, -4], [14, -7], [18, 1], [-12, 6]], i ? '#8f5d38' : '#d3a06a', 0))),
      stone: N(3).map(i => pic(50, 46, g => poly(g, [[-20, 6], [-13, -15], [6, -19], [20, -5], [14, 15], [-8, 18]], ['#aeb6bf', '#8b94a1', '#c9cfd4'][i], 0))),
      dirt: N(2).map(i => pic(26, 26, g => disc(g, 0, 0, 10 + i * 2, i ? '#8f5535' : '#b9794a'))),
      spore: [pic(20, 20, g => disc(g, 0, 0, 8, '#ffe9b0')), pic(20, 20, g => disc(g, 0, 0, 7, '#ff9bb0'))],
      spark: [pic(26, 26, g => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = i % 2 ? 3.4 : 11; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); g.fillStyle = '#fff3a0'; g.fill(); })],
      drop: [pic(18, 18, g => ball(g, 0, 0, 7, ['#fff', '#8fdcf5', '#4bb0dd']))],
      bolt: [pic(24, 24, g => { poly(g, N(6).map(i => [cos(i * PI / 3) * 9, sin(i * PI / 3) * 9]), '#a9b6c9', 2); disc(g, 0, 0, 3.4, INK); })],
      paper: ['#ff6b6b', '#ffd94a', '#6be38a', '#6bc6ff', '#d59bff'].map(c => pic(16, 12, g => { g.fillStyle = c; g.fillRect(-6, -4, 12, 8); })),
    };
    A.puff = { dust: glowPuff('#d9bd92'), smoke: glowPuff('#9aa3b8'), white: glowPuff('#ffffff') };
    A.glow = { warm: glow('#ffe08a'), red: glow('#ff5038'), pink: glow('#ff7ad8'), white: glow('#ffffff') };
    A.ball = pic(44, 44, g => ball(g, 0, 0, 18, PAINT.dark, 2.6));
    A.riders = {
      monkey: pic(80, 86, g => { g.strokeStyle = '#8a5632'; g.lineWidth = 6; g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(-36, 2, -30, -22); g.stroke(); oval(g, 0, -14, 17, 19, '#8a5632'); oval(g, 2, -12, 11, 13, '#e8c08c'); for (const q of [-1, 1]) { disc(g, q * 20, -46, 8, '#8a5632'); disc(g, q * 20, -46, 4.4, '#e8c08c'); } disc(g, 0, -46, 20, '#8a5632'); oval(g, 2, -42, 15, 13, '#f2d0a0'); face(g, 2, -46); }, 42, 72),
      frog: pic(80, 66, g => { oval(g, -17, -8, 12, 11, '#2f9a4a'); oval(g, 17, -8, 12, 11, '#2f9a4a'); oval(g, 0, -18, 24, 20, '#56c956'); oval(g, 0, -10, 15, 11, '#d8f5b0'); for (const q of [-1, 1]) { disc(g, q * 12, -38, 9, '#56c956'); disc(g, q * 12, -38, 6.4, '#fff'); disc(g, q * 12 + 1.5, -38, 3.6, INK); } shape(g, 'M-11 -22 Q0 -13 11 -22', null, 2.8); }, 40, 54),
      parrot: pic(80, 90, g => { shape(g, 'M-8 -12 L-30 12 L-14 8 Z', '#3b8fe6', 0); oval(g, 0, -24, 17, 25, '#ec4a4a', .15); oval(g, -6, -22, 9, 18, '#fbc02d', .3); oval(g, -8, -16, 7, 13, '#3b8fe6', .3); disc(g, 5, -50, 16, '#ec4a4a'); disc(g, 9, -52, 7, '#fff'); disc(g, 10.5, -52, 3.6, INK); shape(g, 'M18 -56 Q34 -52 26 -36 Q22 -44 16 -44 Z', '#4a5373', 2); }, 42, 74),
      sloth: pic(84, 78, g => { oval(g, 0, -16, 22, 20, '#a48a6c'); disc(g, 2, -42, 19, '#a48a6c'); oval(g, 4, -40, 15, 13, '#f0e0c4'); for (const q of [-1, 1]) oval(g, 4 + q * 7.5, -41, 6, 4.4, '#7b6248', q * .5); for (const q of [-1, 1]) disc(g, 4 + q * 6.5, -42, 2.6, INK); oval(g, 4, -37, 3.6, 2.6, INK); shape(g, 'M-3 -33 Q4 -28 11 -33', null, 2.2); g.strokeStyle = '#8d7356'; g.lineWidth = 8; g.beginPath(); g.moveTo(14, -18); g.lineTo(28, -36); g.stroke(); }, 42, 66),
    };
    function face(g, x, y) { for (const q of [-1, 1]) { disc(g, x + q * 6.5, y, 4.6, '#fff'); disc(g, x + q * 6.5 + 1, y, 2.8, INK); } shape(g, `M${x - 6} ${y + 9} Q${x} ${y + 15} ${x + 7} ${y + 9}`, null, 2.4); }
    A.bird = [0, 1].map(k => pic(60, 50, g => { oval(g, 0, 0, 15, 8, '#3b8fe6'); disc(g, 13, -5, 7, '#3b8fe6'); disc(g, 15, -6, 2, INK); poly(g, [[19, -6], [28, -2], [18, -1]], '#fbc02d', 0); shape(g, k ? 'M-8 0 Q-4 20 -14 22 Q6 18 8 0 Z' : 'M-8 0 Q-8 -22 -16 -24 Q6 -18 8 0 Z', '#ffd84a', 0); poly(g, [[-13, -2], [-27, -7], [-25, 4]], '#2557a8', 0); }));
    A.hand = pic(90, 110, g => { shape(g, 'M-8 0 Q-8 -12 2 -12 Q12 -12 12 0 L12 30 Q34 30 40 42 L36 76 Q34 88 20 88 L4 88 Q-8 86 -14 74 L-26 52 Q-30 42 -20 42 L-8 50 Z', '#ffffff', 4); }, 32, 14, 1.5);
    // far hills and trees: two strips that repeat
    const strip = (w, h, draw) => pic(w, h, draw, 0, h, 1), W = 1500;
    A.far = strip(W, 420, g => { for (const [h, c, n, q] of [[300, '#a9dccb', 3, 0], [210, '#86c9b0', 4, 1.3]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 10) { const u = x / W * TAU; g.lineTo(x, -h * (.62 + .2 * sin(u * n + q) + .18 * sin(u * (n + 2) + q * 2))); } g.lineTo(W, 0); g.fill(); } });
    A.near = strip(W, 380, g => { const q = random(4); g.fillStyle = '#5fae86'; g.fillRect(0, -90, W, 90); for (let i = 0; i < 22; i++) { const x = i * W / 22 + q() * 30, h = 150 + q() * 150; for (const X of [x - W, x, x + W]) { g.fillStyle = '#4d9a77'; g.fillRect(X - 7, -h, 14, h); g.fillStyle = i % 3 ? '#62b488' : '#57a780'; if (i % 4 === 1) for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(X + cos(k) * 34, -h + sin(k * 1.9) * 15, 38, 10, k * .9, 0, TAU); g.fill(); } else for (const [a, b, s] of [[-32, 8, 36], [30, 6, 38], [0, -22, 44]]) { g.beginPath(); g.arc(X + a, -h + b, s, 0, TAU); g.fill(); } } } });
  }
  const glowPuff = col => pic(80, 80, g => { const c = rgb(col).join(), s = g.createRadialGradient(0, 0, 4, 0, 0, 38); s.addColorStop(0, `rgba(${c},.95)`); s.addColorStop(.6, `rgba(${c},.6)`); s.addColorStop(1, `rgba(${c},0)`); disc(g, 0, 0, 38, s); }, 40, 40, 1);
  function makeArt() { const A = {}; partArt(A); jungleArt(A); return A; }

  /* ---------- the ground: a height at every node, gentle slopes and now and then a ledge, with ponds in the flat bits ---------- */
  const hash = (s, i) => random(s.land + i * 7919)();
  const nodeUp = (s, i) => i < 2 ? 0 : hash(s, i) * 92 - 30;
  const pondAt = (s, i) => i > 4 && i % 7 === 5;                       // in the middle of stretch i, which is flat
  function groundAt(s, x) {
    if (x > s.flatFrom) x = s.flatFrom;
    const i = floor(x / NODE), u = x / NODE - i, a = pondAt(s, i - 1) ? nodeUp(s, i - 1) : nodeUp(s, i);
    if (pondAt(s, i)) { const d = abs(u - .5) * NODE; return -nodeUp(s, i) + 44 * (1 - ease((d - 70) / 60)); }
    const b = nodeUp(s, i + 1), ledge = hash(s, i + 5000) < .35; return -lerp(a, b, ledge ? ease((u - .42) / .16) : ease(u));
  }

  /* ---------- building: where things can go ---------- */
  const DIRS = { right: [1, 0], up: [0, 1], left: [-1, 0], down: [0, -1] }, at = (c, r) => c + ',' + r;
  const isBlock = (s, c, r) => { const q = s.grid.get(at(c, r)); return !!q && q.type === 'block'; };
  const blockFits = (c, r) => c >= COLS[0] && c <= COLS[1] && r >= ROWS[0] && r <= ROWS[1];
  const ORDER = { mover: ['down', 'left', 'right', 'up'], tool: ['right', 'up', 'left', 'down'], top: ['up', 'left', 'right', 'down'], back: ['left', 'up', 'right', 'down'] };
  // the way something at (c, r) would point: away from a block next to it, whichever suits it best. Null if there's no block
  const wayOut = (s, type, c, r) => ORDER[type].find(way => isBlock(s, c - DIRS[way][0], r - DIRS[way][1])) || null;
  // every place a part can go: { c, r, way }
  function places(s, kind) {
    const type = PARTS[kind].type, out = [], seen = new Set();
    for (const q of s.grid.values()) if (q.type === 'block') for (const way in DIRS) {
      const c = q.c + DIRS[way][0], r = q.r + DIRS[way][1], k = at(c, r), there = s.grid.get(k); if (seen.has(k)) continue; seen.add(k);
      if (type === 'block' ? blockFits(c, r) && (!there || there.type !== 'block') : !there) out.push({ c, r, way: type === 'block' ? way : wayOut(s, type, c, r) });
    }
    return out;
  }
  // how good a place is for a part that was tapped: blocks keep it wide at the bottom, the rest go on the side they like
  function liking(s, kind, p) {
    const type = PARTS[kind].type;
    if (type === 'block') return -hypot((p.c - .5) * 1.05, (p.r - .3) * 1.1) - (s.grid.has(at(p.c, p.r)) ? .25 : 0) - (p.r > 0 && !isBlock(s, p.c, p.r - 1) ? 1.2 : 0);
    const away = ORDER[type].indexOf(p.way); return -away * 20 - (type === 'mover' ? p.r * 3 + abs(p.c - .5) * .4 : type === 'tool' ? abs(p.r - 1) : abs(p.c - .5) * .5) - (p.r < 0 && type !== 'mover' ? 30 : 0);
  }
  const best = (list, score) => list.reduce((a, b) => !a || score(b) > score(a) ? b : a, null);
  // the place nearest to near ([x, y] in the world), or without it the best one
  const choose = (s, kind, list, near) => best(list, q => { if (!near) return liking(s, kind, q); const [x, y] = spot(s, q.c, q.r); return -hypot(x - near[0], y - near[1]); });
  const putAt = (s, thing, c, r, way) => { thing.c = c; thing.r = r; thing.way = way; s.grid.set(at(c, r), thing); };
  // whatever was at a place a block has taken: outwards along the way it points, or wherever there's room
  function pushOut(s, thing, c, r) {
    const [dc, dr] = DIRS[thing.way]; let nc = c + dc, nr = r + dr; const there = s.grid.get(at(nc, nr));
    if (!there || there.type !== 'block') { if (there) { s.grid.delete(at(nc, nr)); flyOff(s, there); } return putAt(s, thing, nc, nr, thing.way); }
    const p = best(placesFor(s, thing), q => liking(s, thing.kind, q)); if (p) putAt(s, thing, p.c, p.r, p.way); else flyOff(s, thing);
  }
  const placesFor = (s, thing) => thing.kind === 'head' ? [...s.grid.values()].filter(q => q.type === 'block' && !s.grid.has(at(q.c, q.r + 1))).map(q => ({ c: q.c, r: q.r + 1, way: 'up' })) : places(s, thing.kind);
  function flyOff(s, thing) {   // the head never comes off: it changes places with something on top
    if (thing.kind === 'head') { const q = best([...s.grid.values()].filter(x => x.type !== 'block' && x.way === 'up'), x => x.r); if (q) { s.grid.delete(at(q.c, q.r)); putAt(s, thing, q.c, q.r, 'up'); } else { const top = best([...s.grid.values()].filter(x => x.type === 'block'), x => x.r); putAt(s, thing, top.c, top.r + 1, 'up'); } return; }
    const [x, y] = partAt(s, thing); s.bits.push({ part: thing.kind, x, y, vx: 200 + s.rnd() * 300, vy: -500 - s.rnd() * 300, a: 0, va: 7, t: 0, life: 2.4, size: s.scale });
  }
  // puts a part on. near: [x, y] in the world where it was let go; without it, the best place
  function attach(s, kind, near) {
    const { type, power } = PARTS[kind]; let list = places(s, kind);
    // tapped: under the robot is kept for what it stands on
    if (!near && type !== 'mover') list = list.filter(q => q.r >= 0);
    // no side left to put it on: another block grows first, which makes some
    for (let i = 0; i < 4 && !list.length && type !== 'block'; i++) { const q = best(places(s, 'red'), q => liking(s, 'red', q)); if (q) { const block = { kind: pick(s.rnd, OF_TYPE('block')), type: 'block', power: .5, born: s.t, act: 1, turn: 0, seed: s.rnd() * 9 }, there = s.grid.get(at(q.c, q.r)); putAt(s, block, q.c, q.r, q.way); if (there) pushOut(s, there, q.c, q.r); list = places(s, kind).filter(q => near || type === 'mover' || q.r >= 0); } }
    let p = choose(s, kind, list, near);
    if (!p) {   // full: it takes the place of one like it
      const old = best([...s.grid.values()].filter(q => q.kind !== 'head' && (type === 'block') === (q.type === 'block') && (type === 'mover') === (q.type === 'mover')), q => near ? -hypot(spot(s, q.c, q.r)[0] - near[0], spot(s, q.c, q.r)[1] - near[1]) : -q.born); if (!old) return;
      p = { c: old.c, r: old.r, way: old.way }; s.grid.delete(at(old.c, old.r)); flyOff(s, old);
    }
    const there = s.grid.get(at(p.c, p.r)); s.grid.delete(at(p.c, p.r));
    const thing = { kind, type, power, born: s.t, act: 1 + s.rnd() * 2, turn: s.rnd() * 6, seed: s.rnd() * 9 }; putAt(s, thing, p.c, p.r, p.way); if (there) pushOut(s, there, p.c, p.r);
    s.added++; measure(s); s.squash = 1;
    const [x, y] = partAt(s, thing); burst(s, 'spark', x, y, 9, 260, .5); burst(s, 'bolt', x, y, 3, 300, .9); sound('clank' + floor(s.rnd() * 3)); word(type === 'block' ? 'block' : kind, type === 'block' ? 9 : 2.5);
    const stage = STAGES.filter(n => s.added >= n).length; if (stage > s.stage) { s.stage = stage; s.flash = 1; word(STAGE_WORDS[stage - 1], 0, true); sound('grow'); s.ring.push({ x: s.x, t: 0 }); if (stage === 2) s.tornFrom = s.back; }
    for (const q of s.riders) if (s.grid.has(at(q.c, q.r))) seat(s, q);
    return thing;
  }
  // strength and size, whenever the robot changes
  function measure(s) {
    let power = 1.4, low = 0, high = 0, top = 0, front = 0; for (const q of s.grid.values()) { power += q.power || 0; low = min(low, q.c); high = max(high, q.c); top = max(top, q.r); if (q.r <= 2) front = max(front, q.c); }
    Object.assign(s, { power, low, high, top, frontCol: front, movers: [...s.grid.values()].filter(q => q.type === 'mover' && q.way === 'down').length });
  }

  /* ---------- where things are ---------- */
  // the robot's own units -> the world. Its 0, 0 is on the ground under column 0
  function toWorld(s, x, y) { const q = s.scale, c = cos(s.tilt), n = sin(s.tilt); return [s.x + (x * c - y * n) * q, s.y - s.up + (x * n + y * c) * q]; }
  const cellX = c => c * CELL, cellY = r => -UNDER - CELL / 2 - r * CELL;
  const spot = (s, c, r) => toWorld(s, cellX(c), cellY(r)), partAt = (s, q) => spot(s, q.c, q.r);
  const view = s => { const k = (s.hgt - BELT) / s.zoom, w = s.w / k; return { k, w, l: s.cam.x - w * .5, t: s.cam.y - s.zoom * .77, r: s.cam.x + w * .5, b: s.cam.y + s.zoom * .23 }; };

  /* ---------- start and stop ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('robotCss')) { const c = document.createElement('style'); c.id = 'robotCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'robotLand'; wrap.innerHTML = '<canvas></canvas><div class="robotVeil"></div>'; o.root.appendChild(wrap);
    art = art || makeArt();
    const rnd = random(o.seed ?? floor(Math.random() * 1e9)), cv = wrap.querySelector('canvas');
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), veil: wrap.querySelector('.robotVeil'), rnd, land: floor(rnd() * 1e6), t: 0, left: (o.playMs || 240000) / 1000, state: 'play', quality: min(1.25, max(1, devicePixelRatio || 1)), frames: 0, slow: 0, w: 0, hgt: 0,
      grid: new Map(), added: 0, stage: 0, x: 0, y: 0, up: 0, vy: 0, v: 0, tilt: 0, scale: 1, squash: 0, flash: 0, shake: 0, step: 0, back: -60, front: 100, flatFrom: Infinity, tornFrom: null, zoom: 560, cam: { x: 120, y: 0 }, far: 0, near: 0,
      things: [], stumps: [], tufts: [], bits: [], shots: [], beams: [], ring: [], birds: [], riders: [], nextThing: 620, nextTuft: -600, nextBird: 4, smashed: 0,
      belt: [], recent: [], fingers: new Map(), flying: [], touched: 0, words: {}, talking: null, next: null, wall: null, T: 0, blink: 2 };
    for (const [c, r, kind, way] of [[0, 0, 'red'], [1, 0, 'blue'], [0, -1, 'wheel', 'down'], [1, -1, 'wheel', 'down']]) putAt(s, { kind, type: PARTS[kind].type, power: .2, born: -9, act: 1, turn: 0, seed: c }, c, r, way || 'up');
    putAt(s, { kind: 'head', type: 'head', power: 0, born: -9, act: 1, turn: 0, seed: 0 }, 1, 1, 'up'); measure(s);
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s);
    for (let x = s.w * .12; x < (s.w || 1280) + GAP; x += GAP) s.belt.push({ x, kind: nextPart(s) });
    s.jobs = o.sounds !== false && window.readyNow ? Object.keys(SOUNDS).map(k => () => readyNow('robot' + k, SOUNDS[k][0], SOUNDS[k][1])) : [];
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });
    grow(s); draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove();
    for (const c of [s.cv, s.behind, s.hull]) if (c) c.width = c.height = 0;   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  function fit(s) { const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.screenLeft = b.left; s.screenTop = b.top; const w = round(b.width), h = round(b.height); if (w === s.w && h === s.hgt && s.cv.width === round(w * s.quality)) return; s.w = w; s.hgt = h; s.cv.width = round(w * s.quality); s.cv.height = round(h * s.quality); if (s.paused) draw(s); }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop);
    if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16; s.last = now; if (s.manual) return;
    let left = min(gap, 50) / 1000; while (left > 0 && st === s) { const d = min(left, .025); move(s, d); left -= d; } if (st !== s) return;
    draw(s); if (s.jobs.length) s.jobs.shift()(); else tooSlow(s, gap); if (!s.opened && s.t > .2) { s.opened = true; s.veil.style.opacity = 0; }
  }
  // most frames late for two seconds: fewer, bigger dots, then fewer bits flying
  function tooSlow(s, gap) { if (gap > 200) return; s.frames++; if (gap > 21) s.slow++; if (s.frames < 100) return; if (s.slow > 50) { if (s.quality > .95) { s.quality = .9; fit(s); } else if (!s.plain) s.plain = true; else if (s.quality > .7) { s.quality = .66; fit(s); } } s.frames = s.slow = 0; }

  /* ---------- talking and sounds ---------- */
  // says a line unless it was said in the last gap seconds or something's being said; big: waits its turn instead
  function word(k, gap = 6, big) {
    const s = st; if (!s || s.silent) return; if (s.talking && s.t < s.talking.until) { if (big) s.next = { k, at: s.t }; return; }
    if (!big && (s.t - (s.words[k] ?? -99) < gap || s.t - (s.spoke ?? -9) < .9)) return;
    s.words[k] = s.spoke = s.t; const talk = s.talking = { until: s.t + 3 }; Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .15); });
  }
  function talkOn(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 3) word(n.k, 0, true); } }
  const noise = () => Math.random() * 2 - 1, tone = (f, t) => sin(TAU * f * t), fall = (t, k) => Math.exp(-t * k), on = (t, k = 200) => min(1, t * k);
  const rumble = (secs, k, low) => { let v = 0; return t => { v += (noise() - v) * low; return v * 2.6 * fall(t, k) * on(t); }; };   // soft noise: lower low, deeper
  const SOUNDS = {   // [seconds, wave, volume]
    clank0: [.4, t => (tone(523, t) * .5 + tone(1318, t) * .3 + tone(2093, t) * .15) * fall(t, 13) * on(t, 900), .5], clank1: [.4, t => (tone(659, t) * .5 + tone(1661, t) * .3 + tone(2637, t) * .15) * fall(t, 13) * on(t, 900), .5], clank2: [.4, t => (tone(784, t) * .5 + tone(1975, t) * .3 + tone(3136, t) * .15) * fall(t, 13) * on(t, 900), .5],
    pick: [.09, t => tone(600 + t * 4200, t) * fall(t, 26) * on(t), .3], rustle: [.28, t => noise() * .5 * fall(t, 14) * (.6 + .4 * sin(t * 160)), .35], crack: [.3, t => (noise() * fall(t, 32) + tone(150 - t * 200, t) * .6 * fall(t, 16)) * on(t, 900), .6],
    crash: [.7, rumble(.7, 6, .22), .9], rocks: [.8, t => noise() * fall(t, 7) * (sin(t * 75) > 0 ? .7 : .25), .5], thump: [.35, t => tone(88 - t * 110, t) * fall(t, 11) * on(t), .9], stomp: [.8, t => (tone(62 - t * 30, t) + noise() * .22 * fall(t, 9)) * fall(t, 5.5) * on(t), 1],
    boom: [.9, t => (tone(95 - t * 70, t) * .8 + noise() * .5 * fall(t, 8)) * fall(t, 5) * on(t, 500), .9], zap: [.35, t => Math.sign(tone(1500 - t * 3300, t)) * .35 * fall(t, 8) * on(t), .35], jump: [.3, t => tone(220 + t * 900, t) * fall(t, 7) * on(t), .4],
    toot: [.5, t => (tone(349, t) + tone(440, t) + tone(523, t)) * .28 * on(t, 40) * min(1, (.5 - t) * 14), .5], splash: [.5, rumble(.5, 7, .6), .5], grow: [.8, t => { const f = [262, 330, 392, 523][min(3, floor(t / .11))]; return (tone(f, t) + .4 * tone(f * 2, t)) * .5 * fall(max(0, t - .33), 6) * on(t); }, .55],
    rev: [1.5, t => { const f = 42 + t * 55; return (((t * f) % 1) * 2 - 1) * .5 * on(t, 8) * min(1, (1.5 - t) * 9); }, .5], chug: [.1, t => tone(70, t) * fall(t, 34) * on(t), .28], ride: [.3, t => tone(500 + 500 * sin(t * 21), t) * fall(t, 8) * on(t), .3],
    cheer: [1.3, t => { const f = [392, 523, 659, 784, 1047][min(4, floor(t / .14))]; return (tone(f, t) + .35 * tone(f * 1.5, t)) * .45 * fall(max(0, t - .56), 3.4) * on(t); }, .6],
  };
  const heard = {};
  function sound(k, loud = 1, gap = .05) { const s = st; if (!s || s.silent || s.o.sounds === false || document.hidden || !window.playNow || s.t - (heard[k] ?? -9) < gap && s.t >= (heard[k] ?? 0)) return; heard[k] = s.t; const [secs, wave, vol] = SOUNDS[k]; playNow('robot' + k, secs, wave, vol * loud); }

  /* ---------- the belt, and fingers ---------- */
  // what comes along next: a mix, nothing just seen, and more blocks when there are few places left for the rest
  function nextPart(s) {
    const room = [...s.grid.values()].filter(q => q.type === 'block').length * 1.1 + 3 - [...s.grid.values()].filter(q => q.type !== 'block').length;
    const bare = places(s, 'wheel').filter(q => q.r < 0).length;   // nothing under it there yet
    for (let i = 0; i < 20; i++) { const type = room < 2 && s.rnd() < .6 ? 'block' : bare > 1 && s.rnd() < .25 ? 'mover' : weighted(s.rnd, MIX), kind = pick(s.rnd, OF_TYPE(type)); if (!s.recent.includes(kind)) { s.recent.push(kind); if (s.recent.length > 6) s.recent.shift(); return kind; } }
    return 'wheel';
  }
  function moveBelt(s, dt) {
    const full = ceil(s.w / GAP), missing = max(0, full - s.belt.length), v = (BELT_SPEED[s.o.belt] || BELT_SPEED.normal) * (1 + missing * .3); s.beltAt = ((s.beltAt || 0) + v * dt) % 40;
    for (const q of s.belt) q.x -= v * dt; s.belt = s.belt.filter(q => q.x > -GAP / 2);
    const last = s.belt.reduce((x, q) => max(x, q.x), -GAP); if (last < s.w - GAP * .45) s.belt.push({ x: max(last + GAP, s.w + GAP * .55), kind: nextPart(s) });
  }
  const pointOf = (s, e) => [e.clientX - s.screenLeft, e.clientY - s.screenTop], building = s => s.state === 'play' || s.state === 'wall';
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); const [x, y] = pointOf(s, e);
    if (!building(s)) return;
    if (y < s.hgt - BELT - 14) { s.touched = s.t; return jump(s); }
    const q = best(s.belt.filter(b => abs(b.x - x) < GAP * .62), b => -abs(b.x - x)); if (!q) return;
    try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    s.touched = s.t; s.belt.splice(s.belt.indexOf(q), 1); s.fingers.set(e.pointerId, { kind: q.kind, x, y, x0: x, y0: y, t0: s.t, home: q.x, far: 0 }); sound('pick');
  }
  function onMove(e) { const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; [f.x, f.y] = pointOf(s, e); f.far = max(f.far, hypot(f.x - f.x0, f.y - f.y0)); s.touched = s.t; }
  function onUp(e) {
    const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; [f.x, f.y] = pointOf(s, e); s.fingers.delete(e.pointerId); s.touched = s.t; if (!building(s)) return;
    // a tap, or let go over the belt: it goes on by itself. Carried back to the belt on purpose: it goes back
    if (f.far < 24 || (f.y > s.hgt - BELT && f.far < 70)) return fly(s, f);
    if (f.y > s.hgt - BELT) { s.belt.push({ x: f.x, kind: f.kind }); return; }
    fly(s, f, held(s, f));
  }
  function onCancel(e) { const s = st, f = s && s.fingers.get(e.pointerId); if (f) { s.fingers.delete(e.pointerId); s.belt.push({ x: f.home, kind: f.kind }); } }
  function letGo(s) { for (const f of s.fingers.values()) s.belt.push({ x: f.home, kind: f.kind }); s.fingers.clear(); }
  const held = (s, f) => { const v = view(s); return [v.l + f.x / v.k, v.t + (f.y - 34) / v.k]; };   // a carried part is just above the finger
  // from the finger to the robot
  function fly(s, f, near) { s.flying.push({ kind: f.kind, x: f.x, y: f.y - (near ? 34 : 0), near: near && [near[0] - s.x, near[1] - s.y], t: 0, secs: near ? .14 : .42 }); }
  const target = (s, kind, near) => choose(s, kind, places(s, kind).filter(q => near || PARTS[kind].type === 'mover' || q.r >= 0), near) || { c: 1, r: s.top };   // where it's heading

  function jump(s) { if (s.up > 0 || s.vy > 0) return; s.vy = 560 + 120 * s.scale * sqrt(s.stage + 1); sound('jump'); word('jump', 5); s.squash = .8; for (const q of s.grid.values()) if (q.kind === 'horn') { sound('toot'); break; } }
  function land(s) {
    s.up = 0; s.vy = 0; s.squash = 1.3; s.shake = max(s.shake, 5 + s.stage * 4); sound('stomp', .5 + s.stage * .12); word('stomp', 4); s.ring.push({ x: (s.front + s.back) / 2, t: 0 });
    const reach = 50 + s.stage * 90; for (const q of [...s.things]) if (q.x > s.back - reach && q.x < s.front + reach && !(q.kind === 'isle' && !tall(s, q))) { if (q.x < s.front + 20 || s.power * 1.5 > q.tough) smash(s, q); else q.left -= s.power; }
    for (let i = 0; i < 8; i++) puff(s, 'dust', lerp(s.back, s.front, i / 7), s.y - 6, (i - 3.5) * 50, -40, 26 * s.scale);
  }

  /* ---------- what's in the way ---------- */
  const thingTop = q => q.h * q.size;
  const tall = (s, q) => s.y - s.up - (UNDER + CELL * (s.top + .6)) * s.scale < q.y + 20;   // does it reach up to a floating island?
  function grow(s) {   // plants the jungle as it comes into view
    const v = view(s), to = v.r + 420;
    while (s.nextThing < to && s.nextThing < s.flatFrom - 500) {
      const list = Object.entries(KINDS).filter(([, k]) => s.power >= k.from).map(([name, k]) => [name, k.often * (k.tough < 2 && s.power > 9 ? .5 : 1)]), kind = weighted(s.rnd, list), K = KINDS[kind], size = .86 + s.rnd() * .3, x = s.nextThing;
      const i = floor(x / NODE), wet = pondAt(s, i) && abs(x - (i + .5) * NODE) < 160;
      if (!wet || kind === 'isle') s.things.push({ kind, x, size, w: K.w * size, h: K.h, tough: K.tough, left: K.tough, pic: pick(s.rnd, art.things[kind]), lean: 0, wob: 0, flip: s.rnd() < .5 && kind !== 'log' ? -1 : 1, y: K.up ? groundAt(s, x) - K.up - s.rnd() * 160 - s.power * 9 : 0, rider: K.tree && s.riders.length < 7 && s.rnd() < .26 ? pick(s.rnd, RIDERS.filter(k => s.riders.length > 3 || !s.riders.some(r => r.kind === k))) : null });
      s.nextThing += (K.up ? 90 : 120 + K.w * .6) + s.rnd() * max(70, 240 - s.power * 7) + (s.t < 15 ? 160 : 0);
    }
    while (s.nextTuft < to) { if (!pondAt(s, floor(s.nextTuft / NODE))) s.tufts.push({ x: s.nextTuft, pic: pick(s.rnd, art.tuft), size: .7 + s.rnd() * .7 }); s.nextTuft += 30 + s.rnd() * 90; }
    const gone = v.l - 500; for (const k of ['things', 'stumps', 'tufts']) if (s[k].length && s[k][0].x < gone) s[k] = s[k].filter(q => q.x > gone);
  }
  function burst(s, kind, x, y, n, speed, life = 1.2, size = 1) { if (s.plain) n = ceil(n / 2); for (let i = 0; i < n && s.bits.length < 220; i++) { const a = s.rnd() * TAU, v = speed * (.3 + s.rnd() * .7); s.bits.push({ pic: pick(s.rnd, art.bits[kind]), x, y, vx: cos(a) * v + s.v * .5, vy: sin(a) * v - speed * .45, a, va: (s.rnd() - .5) * 14, t: 0, life: life * (.7 + s.rnd() * .6), size: size * (.7 + s.rnd() * .7), slow: kind === 'leaf' || kind === 'paper' }); } }
  function puff(s, kind, x, y, vx, vy, size, life = .9) { if (s.bits.length < 220) s.bits.push({ puff: kind, x, y, vx, vy, t: 0, life, size }); }
  function smash(s, q) {
    const i = s.things.indexOf(q); if (i < 0) return; s.things.splice(i, 1); s.smashed++; const K = KINDS[q.kind], gy = q.kind === 'isle' ? q.y : groundAt(s, q.x), H = thingTop(q), hard = s.power / q.tough, big = sqrt(q.tough) * .5;
    burst(s, K.bits, q.x, gy - H * (K.tree ? .75 : .4), 6 + floor(big * 7), 240 + 130 * big + 40 * s.stage, 1.5, .8 + big * .35); if (K.tree) burst(s, 'wood', q.x, gy - 40, 4 + s.stage, 320, 1.1, 1.1);
    for (let k = 0; k < 2 + big; k++) puff(s, 'dust', q.x + (s.rnd() - .5) * q.w, gy - 16, (s.rnd() - .5) * 120, -50, 30 + 26 * big);
    // the whole thing: pushed over when it was a struggle, thrown when it wasn't
    if (K.tree) { s.stumps.push({ x: q.x, size: q.size * K.w / 75 * (q.kind === 'giant' ? 1 : .9) });
      if (hard < 1.3) { s.bits.push({ whole: q.pic, x: q.x, y: gy, fall: q.lean, flip: q.flip, t: 0, life: 1.05, size: q.size }); word('timber', 7); }
      else throwIt(s, q, gy, hard); }
    else if (q.tough > 2 && hard > 2.5) throwIt(s, q, gy, hard);
    const soft = q.tough < 2; sound(soft ? 'rustle' : K.bits === 'stone' || K.bits === 'dirt' ? 'rocks' : 'crack'); if (!soft) { sound('crash', min(1, .35 + big * .3), .12); s.shake = max(s.shake, 2 + big * 3 + s.stage); word(s.stage > 1 ? 'smash' : 'crash', s.stage > 2 ? 8 : 5); }
    if (q.rider) { const r = { kind: q.rider, from: [q.x, gy - H * .8], t: 0, seed: s.rnd() * 9 }; s.riders.push(r); seat(s, r); sound('ride'); word(q.rider, 3); }
  }
  function throwIt(s, q, gy, hard) { const f = min(5, hard), close = s.stage > 2 && s.rnd() < .22; s.bits.push({ whole: q.pic, x: q.x, y: gy, flip: q.flip, a: q.lean, va: (2 + s.rnd() * 5) * (s.rnd() < .85 ? 1 : -1), vx: s.v + 130 + f * 110 + s.rnd() * 160, vy: -(300 + f * 130 + s.rnd() * 260), t: 0, life: 2.2, size: q.size, close, mid: thingTop(q) / 2 }); }
  // somewhere on top for an animal to sit, out of the way of the parts
  function seat(s, r) { const free = [...s.grid.values()].filter(q => q.type === 'block' && !s.grid.has(at(q.c, q.r + 1)) && !s.riders.some(x => x !== r && x.c === q.c && x.r === q.r + 1)); const q = free.length ? pick(s.rnd, free) : best([...s.grid.values()].filter(x => x.way === 'up' && x.kind !== 'head' && x.type !== 'block' && !s.riders.some(y => y !== r && y.c === x.c)), x => x.r); if (r.c !== undefined) { r.from = spot(s, r.c, r.r); r.t = 0; } if (q) { r.c = q.c; r.r = q.r + 1; } else { r.c = 1; r.r = s.top + 1; } }

  /* ---------- each moment ---------- */
  function move(s, dt) {
    s.t += dt; talkOn(s); if (s.state !== 'party') s.left -= dt;
    const stage = s.stage, v = view(s), wide = v.w, party = s.state === 'party';
    s.scale += ((1 + min(.65, s.added * .0145)) - s.scale) * min(1, dt * 2.5); s.squash = max(0, s.squash - dt * 3.2); s.flash = max(0, s.flash - dt * 1.3); s.shake = max(0, s.shake - dt * (8 + s.shake * 3)); s.blink -= dt; if (s.blink < -.13) s.blink = 2 + s.rnd() * 3;
    s.front = s.x + (s.frontCol + .55) * CELL * s.scale; s.back = s.x + (s.low - .55) * CELL * s.scale;
    // pushing: whatever is at the front slows it down until it gives
    const reach = stage > 2 ? 30 + (stage - 2) * 50 : 0, rockets = [...s.grid.values()].filter(q => q.kind === 'rocket').length; let drag = 1; s.pushing = null;
    if (s.up < 30) for (const q of [...s.things]) {
      const edge = q.x - q.w * .38; if (edge > s.front + reach || q.x < s.back) continue; if (q.kind === 'isle' && !tall(s, q)) continue;
      q.left -= (s.power + .2) * dt * (q.tough / s.power < .5 ? 6 : 1); q.lean = min(.34, q.lean + dt * .25); q.wob = 1;
      if (q.left <= 0) { smash(s, q); continue; }
      drag = min(drag, lim(s.power / q.tough * .28, .16, .85)); q.x = max(q.x, s.front + q.w * .38); if (q.kind === 'isle') continue;
      s.pushing = q; if (q.tough / s.power > 1.2) word('push', 8); if (s.rnd() < dt * 14) { const gy = groundAt(s, q.x); puff(s, 'dust', q.x - q.w * .3, gy - 6, -60, -30, 22); if (s.rnd() < .5) burst(s, KINDS[q.kind].bits, q.x, gy - thingTop(q) * (.3 + s.rnd() * .6), 1, 120); } if (s.rnd() < dt * 5) sound('rustle', .6);
    }
    for (const q of s.things) q.wob = max(0, q.wob - dt * 1.4);
    let want = wide * .105 * (1 + min(.35, s.movers * .03) + min(.3, rockets * .08)) * drag;
    if (s.state === 'wall') want = wallMove(s, dt, want, wide); if (party) want = wide * .05;
    s.v += (want - s.v) * min(1, dt * (want > s.v ? 2.4 : 7)); const x0 = s.x; s.x += s.v * dt;
    // the ground under it
    let g = 0; for (let i = 0; i < 5; i++) g += groundAt(s, lerp(s.back, s.front, i / 4)) / 5; s.y += (g - s.y) * min(1, dt * 9); const slope = (groundAt(s, s.front) - groundAt(s, s.back)) / max(120, s.front - s.back); s.tilt += (lim(slope, -.4, .4) * .8 - (s.up > 0 ? s.vy * .00012 : 0) - (s.pushing ? -.03 : 0) - s.tilt) * min(1, dt * 7);
    if (s.up > 0 || s.vy > 0) { s.up += s.vy * dt; s.vy -= 1500 * dt; if (s.up <= 0) land(s); }
    // steps: heavier and heavier
    s.step += s.v * dt / (150 * s.scale); if (s.step > 1) { s.step -= 1; if (!s.up) { if (stage > 1) { s.shake = max(s.shake, (stage - 1) * 1.7); sound('thump', .2 + stage * .13); puff(s, 'dust', s.front - 60, s.y - 4, 70, -24, 24 * s.scale); for (const q of s.things) if (q.x < s.front + 500) q.wob = max(q.wob, .5); } else sound('chug'); } }
    // water
    for (const end of ['front', 'back']) { const i = floor(s[end] / NODE), wet = pondAt(s, i) && abs(s[end] - (i + .5) * NODE) < 105 && !s.up; if (wet && s.rnd() < dt * 26) burst(s, 'drop', s[end], -nodeUp(s, i) + 8, 3, 300 + stage * 40, .8, 1 + stage * .2); if (wet && end === 'front' && s.wetAt !== i) { s.wetAt = i; sound('splash'); word('splash', 3); } }
    for (const q of s.grid.values()) act(s, q, dt);
    for (const q of [...s.shots]) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 300 * dt; const hit = s.things.find(k => abs(k.x - q.x) < k.w * .5 && (k.kind === 'isle' ? abs(q.y - k.y) < 70 : q.y > groundAt(s, k.x) - thingTop(k))); if (hit || q.t > 1.6 || q.y > groundAt(s, q.x)) { s.shots.splice(s.shots.indexOf(q), 1); boom(s, q.x, q.y); if (hit) { hit.left -= 3 + s.power * .6; hit.wob = 1; if (hit.left <= 0) smash(s, hit); } } }
    s.beams = s.beams.filter(b => (b.t += dt) < .28); s.ring = s.ring.filter(r => (r.t += dt) < .6);
    for (const b of s.bits) {
      b.t += dt; if (b.fall !== undefined) { b.fall += (b.fall * 3.2 + .25) * dt * 1.6; if (b.fall > 1.5 && !b.down) { b.down = true; b.t = b.life; burst(s, 'leaf', b.x + 190 * b.size, b.y - 20, 12, 260); burst(s, 'wood', b.x + 110 * b.size, b.y - 20, 5, 240); for (let i = 0; i < 4; i++) puff(s, 'dust', b.x + 70 + i * 60, b.y - 8, (i - 1) * 40, -40, 40); sound('thump'); } continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.puff) { b.vx *= 1 - dt * 2; b.size += dt * 34; continue; } b.a += b.va * dt; b.vy += (b.slow ? 330 : 950) * dt; if (b.slow) { b.vx *= 1 - dt * 1.4; b.vy = min(b.vy, 150); } if (b.close && b.size < 2.4) b.size *= 1 + dt * 1.5;
      if (!b.whole && !b.part && b.vy > 0 && b.t > .1) { const gy = groundAt(s, b.x); if (b.y > gy) { b.y = gy; b.vy *= -.35; b.vx *= .6; b.va *= .5; } }
    }
    s.bits = s.bits.filter(b => b.t < b.life);
    for (const r of s.riders) r.t += dt;
    if ((s.nextBird -= dt) < 0 && !party) { s.nextBird = 5 + s.rnd() * 6; const n = 1 + floor(s.rnd() * 3); for (let i = 0; i < n; i++) s.birds.push({ x: v.r - 60 + i * 50, y: groundAt(s, v.r) - 200 - s.rnd() * 160 - i * 26, vx: s.v + 130 + s.rnd() * 60, vy: -90 - s.rnd() * 50, ph: s.rnd() * 6 }); }
    for (const b of s.birds) { b.x += b.vx * dt; b.y += b.vy * dt; } s.birds = s.birds.filter(b => b.y > v.t - 100 && b.x < v.r + 300);
    for (const f of [...s.flying]) { f.t += dt; if (f.t >= f.secs) { s.flying.splice(s.flying.indexOf(f), 1); attach(s, f.kind, f.near && [f.near[0] + s.x, f.near[1] + s.y]); } }
    if (!party) moveBelt(s, dt);
    // the camera: back a bit as it gets bigger
    const size = (UNDER + CELL * (s.top + 1.4)) * s.scale, across = (s.high - s.low + 2) * CELL * s.scale, zoom = max(560, size * 1.42 + 130, across * 1.75 * (s.hgt - BELT) / max(1, s.w)); s.zoom += (zoom - s.zoom) * min(1, dt * 1.3);
    const cx = s.x + (s.low + s.high) / 2 * CELL * s.scale + wide * (party ? .06 : .17); s.cam.x += s.x - x0; s.cam.x += (cx - s.cam.x) * min(1, dt * 1.6); s.cam.y += (s.y - s.cam.y) * min(1, dt * 2.5);
    s.far += (s.x - x0) * v.k * .1; s.near += (s.x - x0) * v.k * .28;
    grow(s);
    if (s.state === 'play' && s.left <= 0) { s.state = 'wall'; s.wall = { x: max(v.r, s.front) + 380, t: 0, step: 'come', h: (UNDER + CELL * (s.top + 2)) * s.scale * 1.12 }; s.flatFrom = s.wall.x - 300; s.things = s.things.filter(q => q.x < v.r + 60); s.stumps = s.stumps.filter(q => q.x < v.r); word('go', 0, true); }
    if (party) partyMove(s, dt);
  }
  // what some parts do by themselves
  function act(s, q, dt) {
    q.turn += dt * (q.type === 'mover' ? s.v / (30 * s.scale) : 1); q.act -= dt; if (q.act > 0) return;
    if (q.kind === 'chimney') { q.act = .22; const [x, y] = tip(s, q, 46); puff(s, 'smoke', x, y, -30, -70, 13 * s.scale, 1.3); }
    else if (q.kind === 'cannon' || q.kind === 'laser') {
      const [x, y] = tip(s, q, 46), v = view(s), goal = s.things.filter(k => k.x > s.front + 90 && k.x < v.r - 30 && k.tough > 1).sort((a, b) => a.x - b.x)[0]; q.act = .4; if (!goal || s.state !== 'play') return;
      const ty = goal.kind === 'isle' ? goal.y : groundAt(s, goal.x) - thingTop(goal) * .5;
      if (q.kind === 'cannon') { q.act = 3.4 + s.rnd(); q.kick = s.t; const secs = max(.25, (goal.x - x) / (900 + s.v)); s.shots.push({ x, y, vx: (goal.x - x) / secs, vy: (ty - y) / secs - 150 * secs, t: 0, size: s.scale }); puff(s, 'white', x, y, 80, -20, 26 * s.scale); sound('boom', .6); word('boom', 9); }
      else { q.act = 2.8 + s.rnd(); s.beams.push({ q, to: [goal.x, ty], t: 0 }); sound('zap'); burst(s, 'spark', goal.x, ty, 7, 260, .5); goal.left -= 2.5 + s.power * .5; goal.wob = 1; if (goal.left <= 0) smash(s, goal); }
    } else q.act = 1;
  }
  const tip = (s, q, far) => { const [dc, dr] = DIRS[q.way]; return toWorld(s, cellX(q.c) + dc * far, cellY(q.r) - dr * far); };
  function boom(s, x, y) { s.shake = max(s.shake, 4); puff(s, 'white', x, y, 0, -20, 44); burst(s, 'spark', x, y, 10, 380, .6, 1.3); sound('boom', .4); }
  // the wall: comes up to it, revs, and goes
  function wallMove(s, dt, want, wide) {
    const w = s.wall; w.t += dt; const gap = w.x - s.front;
    if (w.step === 'come' && gap < wide * .24) { w.step = 'rev'; w.t = 0; sound('rev'); }
    if (w.step === 'rev') { s.shake = max(s.shake, 3); if (s.rnd() < dt * 30) puff(s, 'dust', s.back - 10, s.y - 8, -220, -60, 34 * s.scale); if (w.t > 1.6) { w.step = 'charge'; sound('toot'); } return wide * .018; }
    if (w.step === 'charge') { if (gap < 10) { breakWall(s); return want; } return wide * .75; }
    return max(want, wide * .12);
  }
  function breakWall(s) {
    const w = s.wall; w.step = 'broken'; letGo(s); s.state = 'party'; s.T = 0; s.smashed++; s.shake = 26; s.flash = 1; s.ring.push({ x: w.x, t: 0 }, { x: w.x + 120, t: -.15 }); sound('stomp'); sound('crash'); sound('rocks'); word('smash', 0, true);
    for (let i = 0; i < 34; i++) { const y = s.y - s.rnd() * w.h; s.bits.push({ whole: pick(s.rnd, art.things[i % 3 ? 'rock' : 'boulder']), x: w.x + s.rnd() * 160, y, flip: 1, a: s.rnd() * 6, va: (s.rnd() - .5) * 12, vx: 250 + s.rnd() * 1100 * s.scale, vy: -200 - s.rnd() * 900 * s.scale, t: 0, life: 2.6, size: (.6 + s.rnd() * .7) * s.scale, mid: 40, close: s.rnd() < .2 }); }
    burst(s, 'stone', w.x, s.y - w.h * .5, 40, 1000 * s.scale, 1.8, 1.4 * s.scale); for (let i = 0; i < 14; i++) puff(s, 'dust', w.x + s.rnd() * 160, s.y - s.rnd() * w.h, (s.rnd() - .3) * 400, -60, 80 * s.scale, 1.5);
  }
  function partyMove(s, dt) {
    const before = s.T, T = s.T += dt, past = t => before < t && T >= t, v = view(s);
    if (past(1.6)) { sound('cheer'); word('done', 0, true); } if (past(4)) { sound('toot'); word(s.stage ? STAGE_WORDS[s.stage - 1] : 'go', 0, true); } if (past(5.6)) sound('cheer', .7);
    if (T > 1.5 && T < 7.4 && (s.nextPaper = (s.nextPaper || 0) - dt) < 0) { s.nextPaper = .28; burst(s, 'paper', v.l + s.rnd() * v.w, v.t + s.zoom * .12, 12, 320, 3, 1.5 * s.zoom / 800); }
    if (past(2.4) || past(4.2) || past(6)) { s.vy = 430 + 90 * s.scale; sound('jump'); }
    if (T > 7.4) s.veil.style.opacity = 1; if (T > 8.3) { const o = s.o, r = { tries: 1, parts: s.added, smashed: s.smashed, riders: s.riders.length }; stop(); o.onDone(r); }
  }

  /* ---------- drawing ---------- */
  let G = null, V = null, K = 1;   // the canvas, what's in view, and dots to a unit, while drawing
  const stamp = (p, x = 0, y = 0, a = 0, sx = 1, sy = sx) => { if (a || sx !== 1 || sy !== 1) { G.save(); G.translate(x, y); if (a) G.rotate(a); G.scale(sx, sy); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); G.restore(); } else G.drawImage(p.c, x - p.ax, y - p.ay, p.w, p.h); };
  function draw(s) {
    V = view(s); G = s.g; K = V.k * s.quality; const Q = s.quality, W = s.w, H = s.hgt - BELT, t = s.t, late = s.wall && s.state === 'party' ? ease(s.T / 2) : 0, day = ease(1 - s.left * 1000 / (s.o.playMs || 240000)), end = max(late, day * .55);
    const screen = () => G.setTransform(Q, 0, 0, Q, 0, 0), jx = s.shake * sin(t * 71), jy = s.shake * cos(t * 59), world = () => G.setTransform(K, 0, 0, K, (-V.l * V.k + jx) * Q, (-V.t * V.k + jy) * Q);
    const line = (s.cam.y - V.t) * V.k + jy;   // where the ground is on the screen
    // sky and far trees: all soft, so they're put together at half size and laid down in one go
    const far = s.behind || (s.behind = canvas(2, 2)), fw = ceil(W / 2), fh = ceil(H / 2); if (far.width !== fw || far.height !== fh) { far.width = fw; far.height = fh; s.behindG = far.getContext('2d', { alpha: false }); }
    G = s.behindG; G.setTransform(.5, 0, 0, .5, 0, 0);
    { const g = G.createLinearGradient(0, 0, 0, line); g.addColorStop(0, mix('#7fd0ef', '#8f6fc4', end)); g.addColorStop(.6, mix('#cdf0ea', '#ffb08a', end)); g.addColorStop(1, mix('#fdf6cf', '#ffe08a', end)); G.fillStyle = g; G.fillRect(0, 0, W, H); }
    { const y = lerp(line * .2, line * .62, end), q = 1.6 + end; stamp(art.glow.warm, W * .78, y, 0, q * 2.2); G.fillStyle = mix('#fffbe0', '#fff0b0', end); G.beginPath(); G.arc(W * .78, y, 34 + 22 * end, 0, TAU); G.fill(); }
    const small = .62 + .38 * sqrt(560 / s.zoom), rows = (p, off, k, y) => { const w = p.w * k; for (let x = -(off % w); x < W; x += w) G.drawImage(p.c, x, y - p.h * k, w + 1, p.h * k); };
    rows(art.far, s.far, 1.15 * small, line + 24); rows(art.near, s.near, 1.1 * small, line + 30); if (end > .02) { const g = G.createLinearGradient(0, line * .2, 0, line); g.addColorStop(0, 'rgba(255,120,70,0)'); g.addColorStop(1, `rgba(255,120,70,${.26 * end})`); G.fillStyle = g; G.fillRect(0, 0, W, line + 40); }
    G = s.g; screen(); G.drawImage(far, 0, 0, fw * 2, fh * 2); world();
    for (const b of s.birds) stamp(art.bird[floor(t * 9 + b.ph) & 1], b.x, b.y, -.2);
    for (const q of s.things) if (q.kind === 'isle') thing(s, q);
    ground(s, end);
    for (const q of s.tufts) if (q.x > V.l - 60 && q.x < V.r + 60) { const under = q.x > s.back && q.x < s.front, flat = under || (s.tornFrom !== null && q.x < s.front); stamp(q.pic, q.x, groundAt(s, q.x) + 3, .07 * sin(t * 1.8 + q.x), q.size, q.size * (flat ? .45 : 1)); }
    for (const q of s.stumps) stamp(art.stump, q.x, groundAt(s, q.x) + 5, 0, q.size);
    for (const q of s.things) if (q.kind !== 'isle' && q.x < V.r + 320) thing(s, q);
    if (s.wall && s.wall.step !== 'broken') wall(s);
    for (const r of s.ring) if (r.t > 0) { const u = r.t / .6; G.strokeStyle = `rgba(255,250,220,${.8 * (1 - u)})`; G.lineWidth = 16 * (1 - u) * s.scale + 2; G.beginPath(); G.ellipse(r.x, s.y - 4, (90 + 420 * u) * s.scale, (16 + 46 * u) * s.scale, 0, PI, TAU); G.stroke(); }
    robot(s);
    world(); for (const b of s.beams) { const [x, y] = tip(s, b.q, 44), al = 1 - b.t / .28; for (const [w, c] of [[20, `rgba(255,90,210,${.45 * al})`], [7, `rgba(255,240,255,${al})`]]) { G.strokeStyle = c; G.lineWidth = w * s.scale; G.beginPath(); G.moveTo(x, y); G.lineTo(...b.to); G.stroke(); } }
    for (const q of s.shots) stamp(art.ball, q.x, q.y, 0, q.size);
    for (const b of s.bits) bit(s, b);
    G.globalAlpha = 1;
    if (s.flash > 0) { screen(); G.fillStyle = `rgba(255,255,240,${s.flash * .4})`; G.fillRect(0, 0, W, H); }
    belt(s, screen);
  }
  function bit(s, b) {
    const left = 1 - b.t / b.life; if (b.x < V.l - 400 || b.x > V.r + 500) return;
    if (b.puff) { G.globalAlpha = left * .7; stamp(art.puff[b.puff], b.x, b.y, 0, b.size / 38); }
    else if (b.fall !== undefined) { G.globalAlpha = 1; stamp(b.whole, b.x, b.y, b.fall, b.size * b.flip, b.size); }
    else if (b.whole) { G.globalAlpha = min(1, left * 3); G.save(); G.translate(b.x, b.y - b.mid); G.rotate(b.a); stamp(b.whole, 0, b.mid, 0, b.size * b.flip, b.size); G.restore(); }
    else if (b.part) { G.globalAlpha = min(1, left * 3); G.save(); G.translate(b.x, b.y); G.rotate(b.a); G.scale(b.size, b.size); icon(b.part, s.t); G.restore(); }
    else { G.globalAlpha = min(1, left * 3); stamp(b.pic, b.x, b.y, b.a, b.size); }
    G.globalAlpha = 1;
  }
  function ground(s, end) {
    const step = max(16, V.w / 90), pts = []; for (let x = floor(V.l / step) * step - step; x < V.r + step * 2; x += step) pts.push([x, groundAt(s, x)]);
    // water first, so the banks are in front of it
    for (let i = floor(V.l / NODE) - 1; i * NODE < V.r; i++) if (pondAt(s, i) && (i + 1) * NODE < s.flatFrom) { const x = (i + .5) * NODE, y = -nodeUp(s, i) + 9; G.fillStyle = '#5cc3e0'; G.fillRect(x - 135, y, 270, 50); G.strokeStyle = 'rgba(255,255,255,.75)'; G.lineWidth = 4; G.beginPath(); for (let q = -128; q <= 128; q += 16) G.lineTo(x + q, y + 3 * sin(q / 20 + s.t * 3)); G.stroke(); }
    const path = dy => { G.beginPath(); pts.forEach(([x, y], i) => i ? G.lineTo(x, y + dy) : G.moveTo(x, y + dy)); };
    const fill = (dy, col) => { path(dy); G.lineTo(V.r + 60, V.b + 60); G.lineTo(V.l - 60, V.b + 60); G.closePath(); G.fillStyle = col; G.fill(); };
    fill(0, mix('#a8693f', '#96543e', end)); fill(58, mix('#8c5233', '#7c4338', end)); fill(125, mix('#70402b', '#613333', end));
    for (let i = floor(V.l / 90); i * 90 < V.r; i++) { const h = hash(s, i + 9000); oval(G, i * 90 + h * 60, groundAt(s, i * 90 + h * 60) + 40 + h * 130, 9 + h * 12, 6 + h * 6, 'rgba(255,225,180,.22)', h); }
    const band = (w, dy, col) => { path(dy); G.strokeStyle = col; G.lineWidth = w; G.lineJoin = 'round'; G.stroke(); }; band(24, 8, mix('#4a9a3d', '#5c8a3a', end)); band(13, 2, mix('#86d253', '#a3c04a', end));
    // the ground it has torn up
    if (s.tornFrom !== null && s.front > V.l) { const a = max(V.l - 20, s.tornFrom), b = s.front - 20; if (b > a) { G.beginPath(); for (let x = a; x < b; x += step) G.lineTo(x, groundAt(s, x) + 4 + 3 * sin(x * .7)); G.lineTo(b, groundAt(s, b) + 4); G.strokeStyle = '#7a4a30'; G.lineWidth = 24; G.stroke(); G.strokeStyle = '#b07a4c'; G.lineWidth = 7; G.setLineDash([26, 20]); G.stroke(); G.setLineDash([]); } }
  }
  function thing(s, q) { const y = q.kind === 'isle' ? q.y + 6 * sin(s.t + q.x) : groundAt(s, q.x) + 6, a = q.lean * (KINDS[q.kind].tree ? 1 : .5) + .012 * sin(s.t * 1.3 + q.x) + q.wob * .035 * sin(s.t * 38 + q.x); stamp(q.pic, q.x, y, a, q.size * q.flip, q.size); if (q.rider) stamp(art.riders[q.rider], q.x + 6, y - thingTop(q) * (q.kind === 'giant' ? .32 : .5), a, .95); }
  function wall(s) {
    const w = s.wall, r = random(77), n = ceil(w.h / 120); for (let i = n; i >= 0; i--) for (let k = 0; k < 3; k++) { const q = (.92 + r() * .3) * 1.1; stamp(art.things.boulder[(i + k) % 2], w.x + 110 + k * 120 + (r() - .5) * 40 + (s.wall.step === 'rev' ? 2 * sin(s.t * 50 + i) : 0), s.y + 10 - i * 116, 0, k % 2 ? -q : q, q); }
  }

  /* ---------- drawing the robot ---------- */
  function robot(s) {
    const t = s.t, sq = s.squash * .09 * sin(s.squash * 9), bob = s.up ? 0 : sin(t * (7 + s.stage)) * 1.8 + (s.state === 'party' ? 5 * abs(sin(t * 6)) : 0), c = cos(s.tilt), n = sin(s.tilt);
    G.save(); G.translate(s.x + 32 * s.scale, groundAt(s, s.x) + 6); oval(G, (s.low + s.high) / 2 * CELL * s.scale - 20, 0, (s.high - s.low + 1.4) * CELL * .55 * s.scale, 11 * s.scale, 'rgba(40,30,50,.25)'); G.restore();
    G.save(); G.translate(s.x, s.y - s.up); G.transform(c, n, -n, c, 0, 0); G.scale(s.scale * (1 + sq), s.scale * (1 - sq)); G.translate(0, -bob);
    if (s.stage > 2 && !s.plain) { G.globalAlpha = .35 + .15 * sin(t * 5); stamp(art.glow[s.stage > 3 ? 'red' : 'warm'], (s.low + s.high) / 2 * CELL, cellY(s.top / 2), 0, (s.high - s.low + 3) * .75, (s.top + 3) * .75); G.globalAlpha = 1; }
    const all = [...s.grid.values()], late = (a, b) => a.r - b.r || a.c - b.c;
    const one = q => { const k = pop(min(1, (t - q.born) / .32)); G.save(); G.translate(cellX(q.c), cellY(q.r) + sin(t * 9 + q.seed * 3) * .7); if (k !== 1) G.scale(k, k); part(s, q); G.restore(); };
    for (const q of all.filter(x => x.type === 'mover')) one(q);
    for (const q of all.filter(x => x.type !== 'mover' && x.type !== 'block' && x.kind !== 'head').sort(late)) one(q);
    const blocks = all.filter(x => x.type === 'block').sort(late); hull(s, blocks); for (const q of blocks) if (t - q.born < .4) one(q); else if (q.kind === 'engine') stamp(art.cog, cellX(q.c), cellY(q.r) + 2, t * 4);
    for (const r of s.riders) { const x = cellX(r.c), y = cellY(r.r) + CELL / 2 - 4, u = ease(r.t / .7); let X = x, Y = y; if (u < 1) { const fx = (r.from[0] - s.x) / s.scale, fy = (r.from[1] - s.y) / s.scale; X = lerp(fx, x, u); Y = lerp(fy, y, u) - 150 * sin(u * PI); } stamp(art.riders[r.kind], X, Y - 4 * abs(sin(t * 5 + r.seed)) * (s.state === 'party' ? 4 : 1), .09 * sin(t * 4 + r.seed), .86); }
    one(all.find(q => q.kind === 'head'));
    // where a carried part could go, and where this one would
    for (const f of s.fingers.values()) if (f.y < s.hgt - BELT) { const list = places(s, f.kind), goal = target(s, f.kind, held(s, f)); for (const p of list) { const mine = goal && p.c === goal.c && p.r === goal.r, r = mine ? 27 + 3 * sin(t * 9) : 9; G.beginPath(); G.arc(cellX(p.c), cellY(p.r), r, 0, TAU); G.fillStyle = mine ? 'rgba(255,240,120,.6)' : 'rgba(255,255,255,.5)'; G.fill(); G.lineWidth = mine ? 5 : 2.5; G.strokeStyle = mine ? '#fff' : 'rgba(44,51,80,.45)'; G.stroke(); } }
    G.restore();
  }
  // all the blocks that have settled, as one picture, made again when they change
  function hull(s, blocks) {
    const on = blocks.filter(q => s.t - q.born >= .4), key = on.map(q => q.c + q.kind + q.r).join(), x0 = cellX(COLS[0]) - 40, y0 = cellY(ROWS[1]) - 40;
    if (s.hullKey !== key) { s.hullKey = key; const k = 1.5, c = s.hull || (s.hull = canvas(((COLS[1] - COLS[0]) * CELL + 80) * k, ((ROWS[1] - ROWS[0]) * CELL + 80) * k)), g = c.getContext('2d'), main = G; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); G = g; for (const q of on) stamp(art.blocks[q.kind], cellX(q.c), cellY(q.r)); G = main; }
    const a = s.low, b = s.high, k = 1.5, x = cellX(max(COLS[0], a)) - 40, w = (min(COLS[1], b) - max(COLS[0], a)) * CELL + 80, y = cellY(min(ROWS[1], s.top)) - 40, h = -UNDER + 8 - y; G.drawImage(s.hull, (x - x0) * k, (y - y0) * k, w * k, h * k, x, y, w, h);
  }
  const TURN = { right: 0, up: -PI / 2, down: PI / 2 };
  const pointAlong = way => { if (way === 'left') G.scale(-1, 1); else if (TURN[way]) G.rotate(TURN[way]); };
  function part(s, q) {
    const t = s.t, busy = s.pushing || s.state === 'wall' || s.stage > 2;
    if (q.type === 'block') { stamp(art.blocks[q.kind]); if (q.kind === 'engine') stamp(art.cog, 0, 2, t * 4); return; }
    if (q.kind === 'head') { const k = 1 + s.stage * .13, f = s.stage > 2 || (s.state === 'wall' && s.wall.step !== 'come') ? 2 : s.pushing || s.stage > 1 ? 1 : 0, happy = s.state === 'party' ? 1 : f; G.translate(4, 4 - (k - 1) * 30 + sin(t * 6) * 1.5); stamp(art.neck); G.rotate(.05 * sin(t * 2.3)); G.scale(k, k); stamp(art.head[happy]); const shut = s.blink < 0 ? .12 : 1; for (const x of [-10, 16]) { if (happy === 2) { G.globalAlpha = .8; stamp(art.glow.red, x, -7, 0, .4); G.globalAlpha = 1; } stamp(art.eye[happy], x, -7, 0, 1, shut); } return; }
    if (q.type === 'mover') return q.way === 'down' ? mover(s, q) : (pointAlong(q.way), side(q.kind, q.turn, t));
    pointAlong(q.way); tool(q.kind, t + q.seed, busy, s, q);
  }
  // wheels and legs reach down to the ground wherever it is
  function mover(s, q) {
    const wx = s.x + cellX(q.c) * s.scale, air = s.up / s.scale, gy = (groundAt(s, wx) - s.y) / s.scale - cellX(q.c) * s.tilt - cellY(q.r), floorY = lim(gy, 20, 900) , foot = air > 4 ? min(floorY, max(44, floorY - 10)) : floorY;
    const post = to => { if (to > -20) { G.lineCap = 'round'; for (const [w, col] of [[15, INK], [9, '#a9b6c9']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); G.moveTo(0, -30); G.lineTo(0, to); G.stroke(); } } };
    if (q.kind === 'leg' || q.kind === 'spring') {
      const u = q.turn * .42 + q.c * 1.7, swing = q.kind === 'leg' ? sin(u) * 20 : 0, lift = s.up ? 0 : max(0, cos(u)) * 14, y = foot - lift - 14;
      if (q.kind === 'leg') { const kx = swing * .5 + 14, ky = (y - 30) / 2; G.lineCap = G.lineJoin = 'round'; for (const [w, col] of [[18, INK], [11, '#3b8fe6']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); G.moveTo(0, -30); G.lineTo(kx, ky); G.lineTo(swing, y); G.stroke(); } disc(G, kx, ky, 8, '#fbc02d', 2.6); stamp(art.foot, swing, y + 2); }
      else { const top = -28, n = 6; G.lineJoin = 'round'; for (const [w, col] of [[9, INK], [5, '#dcb8ff']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); for (let i = 0; i <= n; i++) G.lineTo(i % 2 ? 15 : -15, lerp(top, y + 2, i / n)); G.stroke(); } stamp(art.pad, 0, y + 6); }
      return;
    }
    const r = q.kind === 'wheel' ? 32 : q.kind === 'bigwheel' ? 42 : 23; post(foot - r); if (q.kind === 'track') { stamp(art.track, 0, foot - r, (s.up ? 0 : .03) * sin(q.turn)); } else stamp(art[q.kind], 0, foot - r, q.turn * (q.kind === 'wheel' ? 1 : .75));
  }
  const side = (kind, turn, t) => { stamp(art.mount); if (kind === 'leg') { stamp(art.foot, 2, 0, -PI / 2 + .3 * sin(t * 5)); } else if (kind === 'spring') { G.strokeStyle = INK; G.lineWidth = 6; G.beginPath(); const l = 30 + 9 * sin(t * 6); for (let i = 0; i <= 6; i++) G.lineTo(-24 + (l + 24) * i / 6, i % 2 ? 12 : -12); G.stroke(); stamp(art.pad, l, 0, PI / 2); } else stamp(art[kind], kind === 'track' ? 0 : 4, 0, kind === 'track' ? PI / 2 : turn); };
  function tool(kind, t, busy, s, q) {
    const fast = busy ? 2.2 : 1;
    if (kind === 'drill') return stamp(art.drill[floor(t * 12 * fast) % 4], busy ? 2 * sin(t * 50) : 0);
    if (kind === 'saw') { stamp(art.sawArm); return stamp(art.sawBlade, 24, 0, t * 6 * fast); }
    if (kind === 'hammer') { stamp(art.mount); const u = (t * .9 * fast) % 1, a = u < .6 ? -1.1 * ease(u / .6) : lerp(-1.1, .25, min(1, (u - .6) / .14)) - .25 * ease((u - .78) / .2); disc(G, -18, 0, 10, '#fbc02d', 2.8); return stamp(art.hammer, -18, 0, a); }
    if (kind === 'glove') { stamp(art.mount); const u = (t * .8 * fast) % 1, l = u < .15 ? u / .15 : max(0, 1 - (u - .15) / .5), x = 6 + 44 * l; G.lineJoin = 'round'; for (const [w, col] of [[8, INK], [4, '#eef3fa']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); for (let i = 0; i <= 6; i++) G.lineTo(lerp(-24, x - 10, i / 6), i % 2 ? 9 : -9); G.stroke(); } return stamp(art.glove, x, 0); }
    if (kind === 'jaws') { stamp(art.mount); const a = .08 + .34 * abs(sin(t * 3.2 * fast)); stamp(art.jaw, 0, 3, a, 1, -1); return stamp(art.jaw, 0, -3, -a); }
    if (kind === 'plough') return stamp(art.plough);
    if (kind === 'claw') { stamp(art.clawArm); const a = .12 + .3 * abs(sin(t * 2.6 * fast)); stamp(art.clawHalf, 14, 0, a, 1, -1); return stamp(art.clawHalf, 14, 0, -a); }
    if (kind === 'cannon') return stamp(art.cannon, q && q.kick && s.t - q.kick < .25 ? -12 * (1 - (s.t - q.kick) / .25) : 0);
    if (kind === 'laser') { G.globalAlpha = .5 + .3 * sin(t * 5); stamp(art.glow.pink, 34, 0, 0, .5); G.globalAlpha = 1; return stamp(art.laser); }
    if (kind === 'rocket') { stamp(art.flame, 28, 0, 0, .7 + .25 * sin(t * 31) + (busy ? .4 : 0), .9 + .12 * sin(t * 23)); return stamp(art.rocket); }
    if (kind === 'fan') { stamp(art.post); return stamp(art.blades, 20, 0, 0, 1, .25 + .75 * abs(cos(t * 9 * fast))); }
    if (kind === 'lamp') { G.globalAlpha = .7 + .2 * sin(t * 3); stamp(art.glow.warm, 30, 0, 0, .9); G.globalAlpha = 1; return stamp(art.lamp); }
    if (kind === 'dish') return stamp(art.dish, 0, 0, .22 * sin(t * 1.6));
    if (kind === 'horn') { const k = 1 + .05 * sin(t * 7); return stamp(art.horn, 0, 0, 0, k, k); }
    if (kind === 'flag') { G.strokeStyle = INK; G.lineWidth = 7; G.beginPath(); G.moveTo(-32, 0); G.lineTo(48, 0); G.stroke(); G.beginPath(); G.moveTo(48, 0); for (let i = 0; i <= 8; i++) G.lineTo(47 + 4 * sin(t * 7 - i * .7) * i / 8, -i * 6.4); for (let i = 8; i >= 0; i--) G.lineTo(13 + 4 * sin(t * 7 - i * .7) * i / 8, -i * 6.4); G.closePath(); fillLine(G, '#ff7a3c', 3); disc(G, 30 + 2 * sin(t * 7 - 2), -25, 8, '#fff6b8'); return; }
    stamp(art[kind]);
  }
  // a part on its own, on the belt or in the air: things that go on top stand up
  function icon(kind, t) { const type = PARTS[kind].type; if (type === 'block') { stamp(art.blocks[kind]); if (kind === 'engine') stamp(art.cog, 0, 2, t * 2); } else if (type === 'mover') { if (kind === 'leg') { G.translate(-4, 0); G.lineCap = 'round'; for (const [w, col] of [[18, INK], [11, '#3b8fe6']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); G.moveTo(0, -28); G.lineTo(10, -6); G.lineTo(0, 16); G.stroke(); } disc(G, 10, -6, 8, '#fbc02d', 2.6); stamp(art.foot, 0, 18); } else if (kind === 'spring') { for (const [w, col] of [[9, INK], [5, '#dcb8ff']]) { G.strokeStyle = col; G.lineWidth = w; G.beginPath(); for (let i = 0; i <= 6; i++) G.lineTo(i % 2 ? 15 : -15, -30 + i * 8); G.stroke(); } stamp(art.pad, 0, 24); } else stamp(art[kind], 0, 0, kind === 'track' ? 0 : t * .8); } else { if (type === 'top') G.rotate(-PI / 2); if (type === 'back') G.scale(-1, 1); G.translate(-8, 0); tool(kind, t, false); } }

  /* ---------- the belt, what's being carried, and the hand that shows how ---------- */
  function belt(s, screen) {
    screen(); const W = s.w, y = s.hgt - BELT, t = s.t, off = s.state === 'party' ? ease(s.T / .8) * (BELT + 20) : 0;
    G.fillStyle = mix('#70402b', '#613333', s.state === 'party' ? max(ease(s.T / 2), .55) : .55); G.fillRect(0, y, W, BELT); G.save(); G.translate(0, off);
    G.fillStyle = down(G, y, y + BELT, ['#56607f', '#3c4563', '#2c3350']); G.fillRect(0, y, W, BELT); G.fillStyle = '#fbc02d'; G.fillRect(0, y, W, 7); G.fillStyle = '#2c3350'; G.fillRect(0, y + 7, W, 3);
    G.strokeStyle = 'rgba(255,255,255,.09)'; G.lineWidth = 5; for (let x = -(s.beltAt || 0); x < W + 40; x += 40) { G.beginPath(); G.moveTo(x, y + 14); G.lineTo(x - 8, y + BELT); G.stroke(); }
    for (const q of s.belt) { G.save(); G.translate(q.x, y + BELT / 2 + 6); G.fillStyle = 'rgba(255,255,255,.16)'; G.beginPath(); G.roundRect(-48, -43, 96, 86, 18); G.fill(); const k = .92 + .03 * sin(t * 3 + q.x * .02); G.scale(k, k); icon(q.kind, t); G.restore(); }
    G.restore();
    const show = (kind, x, y2, k) => { G.save(); G.translate(x, y2); G.scale(k, k); icon(kind, t); G.restore(); };
    for (const f of s.flying) { const u = ease(f.t / f.secs), p = target(s, f.kind, f.near && [f.near[0] + s.x, f.near[1] + s.y]), [wx, wy] = p ? spot(s, p.c, p.r) : [s.x, s.y - 100]; show(f.kind, lerp(f.x, (wx - V.l) * V.k, u), lerp(f.y, (wy - V.t) * V.k, u) - (f.near ? 0 : 70 * sin(u * PI)), lerp(1.1, s.scale * V.k, u)); }
    for (const f of s.fingers.values()) show(f.kind, f.x, f.y - (f.far > 10 ? 34 : 8), 1.25);
    if (s.state === 'play' && !s.fingers.size && t - s.touched > (s.added ? HELP * 2 : 2.5) && (t - s.touched - 2.5) % 20 < 11 && !off) {
      const q = best(s.belt.filter(b => b.x < W * .8), b => -abs(b.x - W * .5)), u = (t % 2.8) / 2.8; if (q) { const p = target(s, q.kind), [wx, wy] = spot(s, p.c, p.r), k = ease((u - .2) / .5), x = lerp(q.x, (wx - V.l) * V.k, k), y2 = lerp(y + 60, (wy - V.t) * V.k, k); G.globalAlpha = min(1, u * 8, (1 - u) * 6); if (u > .15) show(q.kind, x, y2, lerp(1, s.scale * V.k, k)); stamp(art.hand, x + 8, y2 + 12, 0, u > .12 && u < .8 ? .86 : .96); G.globalAlpha = 1; }
    }
  }

  window.RobotRumble = { start, stop, pause, resume, LINES, _st: () => st, _parts: PARTS, _places: kind => places(st, kind), _add: (kind, near) => attach(st, kind, near), _jump: () => jump(st),
    _belt: () => st ? st.belt.filter(q => q.x > 50 && q.x < st.w - 50).map(q => ({ kind: q.kind, x: q.x + st.screenLeft, y: st.hgt - BELT / 2 + st.screenTop })) : [],
    _robot: () => { const s = st, v = view(s), [x, y] = spot(s, (s.low + s.high) / 2, s.top / 2); return [(x - v.l) * v.k + s.screenLeft, (y - v.t) * v.k + s.screenTop]; },
    _stepOnly: ms => st && move(st, ms / 1000), _step: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); if (st === s) draw(s); } };
})();
