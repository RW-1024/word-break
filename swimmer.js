/* Little Swimmer: a small round sea creature in a big sea. Hold or drag a finger and it curves towards it; lift and it
   glides on; a tap works too. Everything it eats becomes a piece of its body, lined up behind it: a leafy piece from a leaf,
   a glowing bead from krill, a finned piece from a fish. A piece starts small and
   a few bites fill it (bitesFor). Little biters swim after it; if one
   catches it, two or three pieces drift off and can be eaten back. It never gets smaller than it started, and nobody loses.
   - The sea (WW x WD) goes from a beach at the left down to the deep at the right: sunny shallows, a kelp forest, a coral garden,
     open blue water, and the deep with its lights. The bed is one line, bedAt(x). Its left edge is the beach, its right
     edge a current that carries them back, its top the waves.
   - Growing goes in stages (stageOf): side fins, a tail fan, lights, gold edges and a second pair of fins, then a crest and ribbons.
   - Biters: notice, puff up slowly (WINDUP), chase for a few seconds, slower than the swimmer, then get tired and leave.
     They lose sight of it in the kelp and in the caves (hiding()).
   - Level 1: eating, and one slow biter now and then. 2: more biters, an otter that dives from the top and an osprey that
     splashes down, each with its shadow first. 3: grumps too: bigger than the swimmer, they chase it; smaller, they can be eaten.
   - Nothing eaten for a while: sparkles lead to the nearest food, then some drifts over.
   - It ends at full size, or when playMs is up, the same happy way: a loop with a shoal of fish all round.
   Everything is drawn once at the start as small pictures (makeArt, and the wide backgrounds a bit at a time in jobs), then only what's near
   the screen is moved and drawn. If frames are slow the picture is made a little coarser (tooSlow).
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   LittleSwimmer.start({ root, say(text), sfx(kind), sounds, level, playMs, seed, onDone({ tries, size, full, ate }) })
   LittleSwimmer.pause()  .resume()  .stop()    For tests: ._st()  ._step(ms) moves it on by hand  ._send(kind) brings a biter */
(() => {
  const LINES = { eat: 'Eat!', krill: 'Krill!', plant: 'Plant!', fish: 'Fish!', yum: 'Yum!', away: 'Swim away!', ouch: 'Ouch!', bigger: 'Bigger!', done: 'So big!' };
  const WW = 10240, WD = 4000, SKY = 200, VIEW = 800;   // the sea, in units; VIEW of them fit down the screen (before zooming)
  const START = 3, FULL = [0, 22, 26, 30];              // pieces at the start, and at full size by level
  const WORTH = { puff: 2, fish: 2, grump: 6 };         // a leaf, a berry or a krill is one bite
  const bitesFor = i => 2 + floor(i / 3.5);             // bites to fill piece i: quick at first, then slower
  const CHEW = .45;                                     // seconds between bites
  const FISH_FROM = 9;                                  // pieces it takes before little fish can be eaten
  const WINDUP = 1.7, SAFE = 4;                         // seconds
  const SPEED = 285;
  const CSS = `
  .swimmerSea { position: absolute; inset: 0; overflow: hidden; background: #7fdcdf; touch-action: none; user-select: none; -webkit-user-select: none; }
  .swimmerSea canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .swimmerSea .swimmerPaper { position: absolute; inset: 0; pointer-events: none; opacity: .5; }
  .swimmerSea .swimmerVeil { position: absolute; inset: 0; pointer-events: none; background: #eafcf4; opacity: 1; transition: opacity .9s; }
  .swimmerSea canvas.swimmerLine { inset: auto auto 8px 50%; width: auto; height: auto; transform: translateX(-50%); pointer-events: none; }
  `;
  const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, round, sqrt } = Math, TAU = PI * 2;
  let st = null, art = null;

  /* ---------- small helpers ---------- */
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, al = 1) => `rgba(${c.map(round).join()},${al})`;
  const mix = (a, b, t) => css(blend(rgb(a), rgb(b), t));
  const fade = (h, al) => css(rgb(h), al);

  /* ---------- the shape and colours of the sea ---------- */
  const BED = [[-400, -60], [0, 70], [380, 430], [900, 740], [1700, 860], [2400, 1060], [3050, 1660], [3800, 1920], [4600, 1880], [5250, 2080], [5950, 2290], [6500, 2230], [7050, 2720], [7600, 3430], [8300, 3770], [9200, 3640], [10240, 3740], [11000, 3700]];
  const bedLine = (() => {   // smooth through those points, worked out once every 20 units
    const at = x => { let i = 0; while (i < BED.length - 2 && BED[i + 1][0] < x) i++; const p = k => BED[lim(k, 0, BED.length - 1)], [x1, y1] = p(i), [x2, y2] = p(i + 1), w = x2 - x1, t = (x - x1) / w;
      const m1 = (y2 - p(i - 1)[1]) / ((x2 - p(i - 1)[0]) || 1) * w, m2 = (p(i + 2)[1] - y1) / ((p(i + 2)[0] - x1) || 1) * w, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2; };
    return Float32Array.from({ length: (WW + 800) / 20 + 2 }, (_, i) => { const x = i * 20 - 400; return at(x) + 16 * sin(x / 150) + 9 * sin(x / 61 + 1); });
  })();
  const bedAt = x => { const f = lim((x + 400) / 20, 0, bedLine.length - 1.01), i = floor(f); return bedLine[i] + (bedLine[i + 1] - bedLine[i]) * (f - i); };
  const zoneAt = (x, y) => x > 6700 ? (y > 2450 ? 'deep' : 'blue') : x < 2450 ? 'shallow' : x < 4750 ? 'kelp' : 'coral';
  const RAMP = [[0, '#c9f8e6'], [260, '#98e9e1'], [800, '#62cfdd'], [1500, '#45a8d3'], [2300, '#4c80c6'], [3100, '#5766b5'], [4300, '#504b9c']].map(([y, c]) => [y, rgb(c)]);
  const TINTS = [['#fff0b8', .30, 0, 0, 1900, 2900], ['#7fd488', .42, 2100, 3000, 4300, 5000], ['#ffabcf', .30, 4400, 5200, 6300, 7200], ['#54b6ff', .25, 6500, 7300, WW * 3, WW * 4]].map(t => [rgb(t[0]), ...t.slice(1)]);
  const DEEP = rgb('#8d62d8');
  const ramp = y => { let i = 0; while (i < RAMP.length - 2 && RAMP[i + 1][0] < y) i++; return blend(RAMP[i][1], RAMP[i + 1][1], lim((y - RAMP[i][0]) / (RAMP[i + 1][0] - RAMP[i][0]), 0, 1)); };
  function water(x, y) {
    let c = ramp(y);
    for (const [tint, k, a, b, d, e] of TINTS) { const w = ease(b > a ? (x - a) / (b - a) : 1) * (1 - ease((x - d) / (e - d))); if (w > 0) c = blend(c, tint, k * w * (1 - ease((y - 1700) / 2200) * .5)); }
    return blend(c, DEEP, .3 * ease((y - 2200) / 1100) * ease((x - 6200) / 900));
  }
  const sand = x => { const at = [[0, '#ffeec2'], [2300, '#fbe3ad'], [3400, '#c9cf9a'], [4700, '#dccdae'], [5400, '#ffd6c8'], [6500, '#eebfd0'], [7500, '#9a8cc9'], [WW, '#8880c4']]; let i = 0; while (i < at.length - 2 && at[i + 1][0] < x) i++; return blend(rgb(at[i][1]), rgb(at[i + 1][1]), lim((x - at[i][0]) / (at[i + 1][0] - at[i][0]), 0, 1)); };

  /* ---------- drawing things once, to use as pictures ---------- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  // a picture w x h; ax, ay is the point it's placed and turned by (the middle unless given)
  function pic(w, h, draw, ax = w / 2, ay = h / 2, res = 1.6) { const c = canvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res); g.translate(ax, ay); g.lineCap = g.lineJoin = 'round'; draw(g); return { c, w, h, ax, ay }; }
  const circle = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = fill; g.fill(); };
  const shape = (g, d, fill, line, w = 2) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } };
  const ball = (g, x, y, r, light, main, dark) => { const s = g.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r); s.addColorStop(0, light); s.addColorStop(.55, main); s.addColorStop(1, dark); circle(g, x, y, r, s); };
  const down = (g, y0, y1, ...cols) => { const s = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); return s; };
  const glowPic = (col, r = 64) => ({ ...pic(r * 2, r * 2, g => { const s = g.createRadialGradient(0, 0, 0, 0, 0, r), c = rgb(col); s.addColorStop(0, css(c, .85)); s.addColorStop(.35, css(c, .33)); s.addColorStop(.7, css(c, .08)); s.addColorStop(1, css(c, 0)); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); }, r, r, .75), glow: true });
  // a leaf or petal from (0, 0) along +x
  const petal = (g, len, wide, fill, rib, tip = .55) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .25, -wide, len * tip + len * .3, -wide * .9, len, 0); g.bezierCurveTo(len * tip + len * .3, wide * .9, len * .25, wide, 0, 0); g.fillStyle = fill; g.fill(); if (rib) { g.strokeStyle = rib; g.lineWidth = max(1, wide * .14); g.beginPath(); g.moveTo(len * .08, 0); g.quadraticCurveTo(len * .5, -wide * .12, len * .86, 0); g.stroke(); } };
  const turned = (g, x, y, a, draw) => { g.save(); g.translate(x, y); g.rotate(a); draw(g); g.restore(); };
  // a branching coral
  function branch(g, r, x, y, a, len, w, n, tips) {
    const x2 = x + cos(a) * len, y2 = y + sin(a) * len, bend = (r() - .5) * len * .4;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + bend, (y + y2) / 2, x2, y2); g.stroke();
    if (!n) { if (tips) tips.push([x2, y2, w]); return; }
    const k = r() < .35 ? 3 : 2; for (let i = 0; i < k; i++) branch(g, r, x2, y2, a + (i - (k - 1) / 2) * (.62 + r() * .25) + (-PI / 2 - a) * .12, len * (.72 + r() * .16), w * .74, n - 1, tips);
  }

  // the seabed things, each drawn in the colours given (main, light, dark), standing on (0, 0)
  const STAND = {
    fan(g, r, [main, light, dark], s) { const tips = []; for (const [c, w, off] of [[dark, 1.3, 2], [main, 1, 0]]) { const q = random(s); g.strokeStyle = c; tips.length = 0; branch(g, q, off, 4, -PI / 2, 52, 17 * w, 4, tips); } for (const [x, y, w] of tips) circle(g, x, y - 1, w * .75, light); },
    tubes(g, r, [main, light, dark]) { [[-44, 78, 17], [40, 92, 18], [-14, 138, 21], [18, 62, 16], [-66, 46, 13], [66, 50, 13]].forEach(([x, h, w]) => { const s = g.createLinearGradient(x - w, 0, x + w, 0); s.addColorStop(0, light); s.addColorStop(.45, main); s.addColorStop(1, dark); g.fillStyle = s; g.beginPath(); g.moveTo(x - w * .7, 6); g.quadraticCurveTo(x - w * .8, -h * .5, x - w, -h); g.lineTo(x + w, -h); g.quadraticCurveTo(x + w * .8, -h * .5, x + w * .7, 6); g.fill(); oval(g, x, -h, w, w * .42, light); oval(g, x, -h + 1, w * .68, w * .26, dark); }); },
    dome(g, r, [main, light, dark]) { g.save(); g.beginPath(); g.ellipse(0, 4, 82, 74, 0, PI, TAU); g.closePath(); g.fillStyle = down(g, -74, 4, light, main, dark); g.fill(); g.clip(); g.strokeStyle = fade(light, .75); g.lineWidth = 4; for (let i = -5; i < 6; i++) { g.beginPath(); for (let k = 0; k < 12; k++) { const u = k / 11, y = 4 - 74 * u, x = (i * 17 + sin(k * 1.7 + i) * 7) * sqrt(1 - u * u * .85); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.restore(); },
    shelf(g, r, [main, light, dark]) { [[0, 0, 15, 92], [-28, -52, 70, 17], [34, -82, 62, 15], [-10, -112, 48, 13]].forEach(([x, y, rx, ry], i) => { if (!i) { g.fillStyle = dark; g.beginPath(); g.moveTo(-20, 5); g.quadraticCurveTo(-4, -60, -9, -112); g.lineTo(12, -112); g.quadraticCurveTo(8, -50, 24, 5); g.fill(); return; } oval(g, x, y + 7, rx, ry, dark); oval(g, x, y, rx, ry, main); oval(g, x, y - 3, rx * .84, ry * .6, light); }); },
    rock(g, r, [main, light, dark]) { shape(g, 'M-96 8 C-108 -28 -78 -62 -46 -66 C-30 -92 16 -98 38 -74 C72 -74 104 -38 98 8 Z', down(g, -92, 8, light, main, dark)); shape(g, 'M-60 -46 C-40 -60 -20 -62 -6 -56 M14 -70 C32 -66 46 -58 52 -46 M-20 -24 C-2 -32 18 -28 30 -18', null, fade(dark, .45), 4); for (let i = 0; i < 9; i++) circle(g, -70 + r() * 140, -10 - r() * 46, 2 + r() * 3, fade(light, .6)); },
    star(g, r, [main, light]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? 9 : 24; g.lineTo(cos(a) * q, sin(a) * q * .6 - 8); } g.closePath(); g.fillStyle = g.strokeStyle = main; g.lineWidth = 9; g.stroke(); g.fill(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; for (const q of [6, 13, 20]) circle(g, cos(a) * q, sin(a) * q * .6 - 8, 1.8, light); } },
    shell(g, r, [main, light, dark]) { shape(g, 'M0 2 C-34 -2 -30 -40 0 -42 C30 -40 34 -2 0 2 Z', down(g, -42, 2, light, main)); g.strokeStyle = dark; g.lineWidth = 2; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * 9, -18, i * 7, -37 + abs(i) * 3); g.stroke(); } },
  };
  // the ones that sway: seen from above they lean with the water
  const SWAY = {
    grass(g, r, [main, light, dark]) { oval(g, 0, 2, 54, 8, dark); for (let i = 0; i < 15; i++) { const x = (i - 7) * 7 + r() * 5, h = 70 + r() * 85 - abs(i - 7) * 5, lean = (i - 7) * 4 + r() * 14 - 7, w = 5 + r() * 3; g.fillStyle = down(g, 0, -h, dark, i % 3 ? main : light); g.beginPath(); g.moveTo(x - w, 4); g.quadraticCurveTo(x - w * .6 + lean * .2, -h * .6, x + lean, -h); g.quadraticCurveTo(x + w + lean * .3, -h * .5, x + w, 4); g.fill(); } },
    anemone(g, r, [main, light, dark]) { for (let i = 0; i < 17; i++) { const a = -PI / 2 + (i - 8) * .15, h = 74 + (i % 3) * 12; g.strokeStyle = i % 2 ? main : light; g.lineWidth = 9; g.beginPath(); g.moveTo((i - 8) * 3.5, -14); g.quadraticCurveTo((i - 8) * 4 + cos(a) * h * .3, -h * .6, cos(a) * h, sin(a) * h); g.stroke(); circle(g, cos(a) * h, sin(a) * h, 6.5, i % 2 ? light : '#ffffff'); } shape(g, 'M-36 6 C-42 -26 42 -26 36 6 Z', down(g, -22, 6, main, dark)); },
    lamp(g, r, [main, light, dark]) { [[-26, 120, -24], [0, 178, 10], [28, 96, 30]].forEach(([x, h, lean]) => { g.strokeStyle = dark; g.lineWidth = 7; g.beginPath(); g.moveTo(x * .4, 4); g.quadraticCurveTo(x, -h * .6, x + lean, -h); g.stroke(); const s = g.createRadialGradient(x + lean, -h, 2, x + lean, -h, 40); s.addColorStop(0, fade(light, .8)); s.addColorStop(1, fade(light, 0)); g.fillStyle = s; g.fillRect(x + lean - 40, -h - 40, 80, 80); for (let i = 0; i < 7; i++) turned(g, x + lean, -h + 4, -PI / 2 + (i - 3) * .42, q => petal(q, 30, 8, i % 2 ? main : light)); circle(g, x + lean, -h, 8, '#fffbe0'); }); },
  };
  const COLOURS = [['#ff8fa8', '#ffd0d6', '#d65d86'], ['#ffab66', '#ffe0b0', '#dd7a4c'], ['#b89af0', '#e6d9ff', '#8467c4'], ['#ffd76e', '#fff3c0', '#dba646'], ['#7fe0c4', '#d5fbe9', '#45a99b'], ['#7fb4ff', '#d4e8ff', '#527fd0']];
  const SIZES = { fan: [330, 290], tubes: [180, 170], dome: [180, 95], shelf: [216, 150], rock: [220, 110], star: [70, 50], shell: [80, 55], grass: [190, 175], anemone: [210, 130], lamp: [170, 230] };
  const stand = (kind, cols, seed, res = 1.25) => { const [w, h] = SIZES[kind], draw = STAND[kind] || SWAY[kind]; return pic(w, h, g => draw(g, random(seed), cols, seed), w / 2, h - 10, res); };
  // one plant of kelp, h tall: three long ribbons with ruffled edges, dark at the foot and golden where the light catches them
  const kelpPic = (h, [main, light, dark], seed) => { const r = random(seed); return pic(176, h, g => {
    oval(g, 0, 1, 30, 9, dark); for (const q of [-24, 0, 24]) oval(g, q, 2, 13, 7, mix(dark, main, .3));
    for (const [lean, tall, wide, ph] of [[-38, .74, 19, 1.5], [38, .6, 18, 3.4], [0, 1, 25, 0]]) {
      const H = (h - 24) * tall, L = [], Q = [], mid = [], n = ceil(H / 9);
      for (let i = 0; i <= n; i++) { const u = i / n, x = lean * sin(u * 1.9) + 17 * sin(u * 6.5 + ph + seed), w = (wide * sin(PI * (.1 + .9 * u) ** .62) + 2.5) * min(1, .22 + u * 7), frill = 1 + .2 * sin(i * 1.25 + ph); mid.push([x, -H * u]); L.push([x - w * frill, -H * u]); Q.push([x + w * (1 + .2 * sin(i * 1.25 + ph + 2)), -H * u]); }
      const line = pts => { g.beginPath(); pts.forEach((p, i) => { const q = pts[i + 1] || p; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }); };
      line(L.concat(Q.slice().reverse())); g.fillStyle = down(g, 0, -H, dark, main, main, light); g.fill(); g.strokeStyle = fade(light, .55); g.lineWidth = 2; line(L); g.stroke();
      g.strokeStyle = fade(light, .6); g.lineWidth = 3.5; line(mid.slice(0, -2)); g.stroke(); for (let i = 4; i < n - 3; i += 7) { const [x, y] = mid[i]; g.strokeStyle = fade(dark, .28); g.lineWidth = 2; g.beginPath(); g.moveTo(x - 13, y - 9); g.lineTo(x, y); g.lineTo(x + 13, y - 9); g.stroke(); }
      for (let i = 0; i < 3; i++) { const [x, y] = mid[3 + i * 4] || mid[0]; ball(g, x + (i % 2 ? 11 : -11), y, 5 + r() * 3, '#fff6c4', light, main); }
    }
  }, 88, h - 8, .85); };

  function makeArt() {
    const A = {}, W = '#ffffff';
    A.glow = { warm: glowPic('#ffe9a0'), pink: glowPic('#ffb3d0'), aqua: glowPic('#a5fff0'), white: glowPic('#ffffff'), red: glowPic('#ff7a5c') };
    A.soft = glowPic('#ffffff', 90); A.shade = glowPic('#27508f', 90);
    A.mote = pic(12, 12, g => circle(g, 0, 0, 3.4, 'rgba(255,255,255,.9)'));
    A.bubble = pic(40, 40, g => { circle(g, 0, 0, 17, 'rgba(255,255,255,.16)'); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 16.5, 0, TAU); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, 11, PI * 1.05, PI * 1.5); g.stroke(); });
    A.shield = pic(220, 220, g => { const s = g.createRadialGradient(0, 0, 60, 0, 0, 104); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(.8, 'rgba(255,255,255,.14)'); s.addColorStop(1, 'rgba(255,255,255,.5)'); circle(g, 0, 0, 104, s); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 103, 0, TAU); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 84, PI * 1.08, PI * 1.42); g.stroke(); }, 110, 110, 1);
    A.spark = pic(40, 40, g => { g.fillStyle = '#fffbe2'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = i % 2 ? 4 : 17; g.lineTo(cos(a) * q, sin(a) * q); } g.fill(); });
    A.beam = pic(260, 700, g => { for (let i = 0; i < 12; i++) { const w = 118 - i * 9.5, s = g.createLinearGradient(0, 0, 0, 700); s.addColorStop(0, 'rgba(255,253,226,.085)'); s.addColorStop(.45, 'rgba(255,253,226,.055)'); s.addColorStop(1, 'rgba(255,253,226,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(-w * .5, 0); g.lineTo(w * .5, 0); g.lineTo(w, 700); g.lineTo(-w, 700); g.fill(); } }, 130, 0, .5);
    A.ripple = ripples();
    // ---- what there is to eat
    const leaf = (main, light, rib) => pic(74, 58, g => { petal(g, 64, 27, down(g, -22, 22, light, main), rib, .6); g.strokeStyle = fade(light, .9); g.lineWidth = 2; for (const u of [.3, .5, .68]) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 * u, 0); g.lineTo(64 * (u + .13), s * 12 * (1.25 - u)); g.stroke(); } }, 5, 29);
    A.food = {
      leaf: leaf('#8ed43f', '#e9f986', '#5ba62e'),
      berry: pic(48, 48, g => { ball(g, 0, 0, 19, '#ffd0f2', '#e668c4', '#a63ba0'); oval(g, -7, -8, 5, 3.4, 'rgba(255,255,255,.9)', -.6); for (let i = 0; i < 4; i++) turned(g, 0, -17, -PI / 2 + (i - 1.5) * .7, q => petal(q, 12, 4, '#7ed27a')); }),
      bulb: pic(54, 60, g => { ball(g, 0, 2, 19, '#f4fffb', '#7ff3e0', '#35b6c4'); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 2, 8, 18, 0, 0, TAU); g.stroke(); oval(g, 0, -18, 10, 5, '#3c8f9f'); }),
      puff: pic(70, 70, g => { for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 2 ? 29 : 23; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a) * q, sin(a) * q); g.stroke(); circle(g, cos(a) * q, sin(a) * q, 3.8, i % 2 ? '#fff2f6' : '#ffb3cf'); } ball(g, 0, 0, 13, '#fff0f5', '#ff9fc2', '#e5689c'); }),
      krill: [0, 1].map(k => pic(50, 36, g => { g.strokeStyle = '#ffc18a'; g.lineWidth = 1.8; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(9 - i * 4.4, 4); g.lineTo(7 - i * 4.4 + (k ? 4 : -4), 13); g.stroke(); } g.beginPath(); g.moveTo(15, -4); g.quadraticCurveTo(24, -13, 9, -15); g.stroke(); const s = down(g, -9, 9, '#ffe2b4', '#ff9a5e', '#f0705a'); shape(g, 'M18 -1 C16 -10 2 -11 -8 -5 C-14 -2 -17 4 -21 9 L-15 9 C-10 5 2 8 11 6 C16 5 19 3 18 -1 Z', s); shape(g, 'M-18 7 L-24 4 L-23 14 Z', '#ff9a5e'); g.strokeStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(5 - i * 5, -8 + i * 1.6); g.quadraticCurveTo(3 - i * 5, 0, 4 - i * 5, 6); g.stroke(); } circle(g, 12, -3, 2.7, '#3b2b4f'); circle(g, 12.8, -3.9, 1, W); })),
    };
    const little = (main, light, dark, d) => pic(72, 48, g => { shape(g, 'M-16 0 C-24 -8 -30 -14 -33 -15 C-30 -6 -30 6 -33 15 C-28 12 -22 7 -16 0 Z', dark); shape(g, 'M-4 -13 C-2 -22 8 -21 12 -12 Z M-2 12 C0 19 7 19 9 11 Z', dark); shape(g, 'M29 1 C22 -17 -4 -19 -21 0 C-4 19 22 18 29 1 Z', down(g, -15, 15, main, light)); shape(g, d, null, fade(W, .75), 3.5); circle(g, 17, -3, 5.4, W); circle(g, 18, -3, 3.4, '#33335a'); circle(g, 19.2, -4.2, 1.2, W); g.strokeStyle = dark; g.lineWidth = 1.8; g.beginPath(); g.arc(23, 3, 4, .6, 2); g.stroke(); });
    A.fish = [little('#5ba7f2', '#d6f0ff', '#3c7bcf', 'M2 -12 Q-3 0 2 12'), little('#ffb84d', '#fff2c2', '#ea8a3a', 'M-12 -3 L8 -4 M-12 4 L8 4'), little('#b58cf0', '#f1e2ff', '#8760cf', 'M6 -11 Q1 0 6 11 M-5 -10 Q-10 0 -5 10')];
    // ---- the plants the food grows on: [picture, where each piece is (x, y, turn)]
    A.plant = {
      leaf: [pic(150, 120, g => { for (let i = 0; i < 9; i++) turned(g, 0, 2, -PI / 2 + (i - 4) * .36, q => petal(q, 56 - abs(i - 4) * 3, 15, i % 2 ? '#4f9f57' : '#68b75c', '#3f8a50')); shape(g, 'M-26 5 C-22 -12 22 -12 26 5 Z', '#3f8a50'); }, 75, 108), [[-38, -34, -2.5], [-20, -58, -2.0], [2, -68, -1.55], [24, -56, -1.1], [40, -32, -.6]]],
      berry: [pic(150, 190, g => { g.strokeStyle = '#4b9a78'; g.lineWidth = 7; for (const d of ['M0 4 C-8 -50 12 -90 0 -160', 'M0 -50 C-20 -62 -34 -66 -42 -84', 'M2 -72 C22 -82 36 -88 42 -108', 'M4 -104 C-14 -114 -26 -122 -32 -138']) { g.stroke(new Path2D(d)); g.lineWidth = 5; } for (const [x, y, a] of [[0, -30, .3], [-2, -40, 2.7], [6, -92, -2.8], [5, -84, .1], [1, -124, -.4], [-22, -62, -2.2], [26, -82, .6]]) turned(g, x, y, a, q => petal(q, 32, 9, '#73c48c', '#4b9a78')); }, 75, 180), [[-42, -98, 0], [44, -122, 0], [-32, -152, 0], [2, -174, 0]]],
      bulb: [pic(170, 190, g => { g.strokeStyle = '#4c5fa8'; g.lineWidth = 7; for (const d of ['M0 4 C-6 -70 -24 -120 -58 -112', 'M4 4 C8 -90 24 -152 62 -136', 'M2 4 C-4 -90 -14 -170 -6 -164']) g.stroke(new Path2D(d)); for (let i = 0; i < 7; i++) turned(g, 0, 3, -PI / 2 + (i - 3) * .42, q => petal(q, 50, 11, i % 2 ? '#6f7fd0' : '#8d97e4', '#4c5fa8')); }, 85, 176), [[-60, -94, 0], [64, -118, 0], [-6, -146, 0]]],
    };
    // ---- the swimmer's pieces: a bead, and what's at each side of it (drawn pointing out along +x)
    const bead = (light, main, dark, more) => pic(44, 44, g => { ball(g, 0, 0, 19, light, main, dark); more && more(g); oval(g, -6, -9, 5.5, 3.2, 'rgba(255,255,255,.7)', -.5); });
    const side = draw => pic(56, 50, draw, 6, 25);
    A.bead = {
      own: [bead('#ffe3c4', '#ffb088', '#f08470', g => { circle(g, 6, 4, 3.4, '#fff0d8'); circle(g, -4, 8, 2.4, '#fff0d8'); }), side(g => petal(g, 22, 7, '#ffc9a4', '#f59a7e'))],
      leaf: [bead('#efffa8', '#a5dc4c', '#5fae3e', g => shape(g, 'M-12 6 Q0 -4 13 5 M0 1 L2 14', null, 'rgba(255,255,255,.6)', 2.5)), side(g => { for (const a of [-.55, .55, 0]) turned(g, 0, 0, a, q => petal(q, a ? 30 : 38, 10, a ? '#7cc748' : '#b6e65c', '#5fae3e')); })],
      berry: [bead('#ffd9f6', '#ea78ce', '#a944a8', g => { for (const [x, y] of [[7, 2], [-2, 7], [3, -7], [-9, 1]]) circle(g, x, y, 2.6, '#ffe4f8'); }), side(g => { g.strokeStyle = '#7cc98c'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, -6, 24, 0); g.stroke(); ball(g, 27, 1, 9, '#ffd9f6', '#ea78ce', '#a944a8'); })],
      krill: [bead('#fffce0', '#ffcf70', '#ff9a5c', g => { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.5; for (const x of [-7, 0, 7]) { g.beginPath(); g.arc(x - 12, 0, 14, -.7, .7); g.stroke(); } }), side(g => { g.strokeStyle = '#ffd9a0'; g.lineWidth = 3; for (const a of [-.5, 0, .5]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, a * 18 - 5, 24, a * 34); g.stroke(); circle(g, 24, a * 34, 3.4, '#fff3b8'); } })],
      bulb: [bead('#f2fffb', '#8af4e2', '#3fb9c8', g => { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, 7, 17, 0, 0, TAU); g.stroke(); }), side(g => { g.strokeStyle = '#6a86d8'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, 8, 26, -2); g.stroke(); ball(g, 29, -3, 7.5, W, '#9ffbe9', '#4cc4cf'); })],
      puff: [bead('#fff2f7', '#ffa9c8', '#e5709f', g => { for (let i = 0; i < 7; i++) circle(g, cos(i * .9) * 11, sin(i * .9) * 11, 2.2, W); }), side(g => { for (let i = -3; i < 4; i++) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; const a = i * .25, q = 32 - abs(i) * 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a) * q, sin(a) * q); g.stroke(); circle(g, cos(a) * q, sin(a) * q, 3.5, i % 2 ? '#ff9fc2' : '#ffe3ec'); } })],
      fish: [bead('#e6f8ff', '#79baf6', '#4379cf', g => { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.3; for (const x of [-8, 1, 10]) for (const y of [-7, 1, 9]) { g.beginPath(); g.arc(x - 4, y, 5, -1.1, 1.1); g.stroke(); } }), side(g => { petal(g, 40, 13, '#9cd0ff', '#4f8ade', .7); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; for (const a of [-.22, .22]) { g.beginPath(); g.moveTo(8, 0); g.lineTo(cos(a) * 32, sin(a) * 32); g.stroke(); } })],
      grump: [bead('#fff2b0', '#f0b942', '#c87f33', g => shape(g, 'M-5 -17 Q0 0 -5 17 M6 -16 Q11 0 6 16', null, '#3b9c95', 5)), side(g => { petal(g, 42, 17, '#58c3b6', '#2f8d89', .7); })],
    };
    A.gem = pic(48, 48, g => { g.strokeStyle = '#ffe28a'; g.lineWidth = 3.4; g.beginPath(); g.arc(0, 0, 20.5, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) circle(g, cos(i * TAU / 6) * 20.5, sin(i * TAU / 6) * 20.5, 2.7, '#fffbe0'); });
    // ---- its head, fins, tail and crest
    A.head = pic(104, 104, g => { ball(g, 0, 0, 44, '#ffe6c8', '#ffb48c', '#f28873'); oval(g, -14, -24, 13, 7, 'rgba(255,255,255,.55)', -.5); }, 52, 52, 2);
    A.muzzle = pic(80, 60, g => oval(g, 0, 0, 34, 24, 'rgba(255,246,228,.92)'));
    A.eye = pic(40, 44, g => { oval(g, 0, 0, 14, 16.5, W); oval(g, 0, 1, 10.5, 13.5, '#3a3560'); oval(g, 0, 6, 7, 7, '#6b5fa8'); circle(g, 4, -5, 4.6, W); circle(g, -4, 5, 2.2, 'rgba(255,255,255,.9)'); }, 20, 22, 2);
    A.blink = pic(40, 44, g => { g.strokeStyle = '#3a3560'; g.lineWidth = 4; g.beginPath(); g.arc(0, -3, 11, .35, PI - .35); g.stroke(); });
    A.wince = pic(40, 44, g => shape(g, 'M-9 -8 L7 1 L-9 9', null, '#3a3560', 4.5));
    A.cheek = pic(24, 18, g => oval(g, 0, 0, 9, 6, 'rgba(255,120,130,.5)'));
    A.smile = pic(40, 26, g => { g.strokeStyle = '#8d3f55'; g.lineWidth = 3.6; g.beginPath(); g.arc(0, -6, 10, .5, PI - .5); g.stroke(); }, 20, 13, 2);
    A.mouth = pic(44, 44, g => { oval(g, 0, 0, 14, 15, '#8d3f55'); oval(g, 0, 8, 9, 6, '#ff8f9c'); }, 22, 22, 2);
    const fin = (len, wide, cols, lines) => pic(len + 12, wide * 2 + 8, g => { const s = g.createLinearGradient(0, 0, len, 0); cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c)); g.fillStyle = s; g.beginPath(); g.moveTo(0, -5); g.bezierCurveTo(len * .3, -wide * 1.1, len * .8, -wide * 1.1, len, -wide * .55); g.quadraticCurveTo(len * .88, -wide * .25, len * .97, 0); g.quadraticCurveTo(len * .8, wide * .3, len * .78, wide * .62); g.bezierCurveTo(len * .55, wide * .9, len * .2, wide * .6, 0, 5); g.fill(); g.strokeStyle = lines; g.lineWidth = 2.2; for (const u of [-.62, -.3, .05, .38]) { g.beginPath(); g.moveTo(6, u * 5); g.quadraticCurveTo(len * .5, wide * u * .9, len * (.86 - abs(u + .2) * .12), wide * u * .85); g.stroke(); } }, 6, wide + 4, 1.5);
    A.ear = fin(46, 20, ['#ff9a86', '#ffc4a8', '#ffe9c8'], 'rgba(240,120,110,.55)');
    A.fin = fin(84, 34, ['#ff8f9c', '#ffa9c4', '#ffe2c4'], 'rgba(255,255,255,.6)');
    A.wing = fin(124, 48, ['#ff8aa6', '#d8a0f4', '#a8d8ff', '#e8fff6'], 'rgba(255,255,255,.7)');
    A.tail = pic(130, 130, g => { for (const [a, l, w] of [[-.72, 92, 19], [.72, 92, 19], [-.36, 108, 20], [.36, 108, 20], [0, 100, 18]]) turned(g, 0, 0, a, q => { const s = q.createLinearGradient(0, 0, l, 0); s.addColorStop(0, '#ff9a86'); s.addColorStop(.5, '#ffb0cc'); s.addColorStop(1, '#fff0cc'); petal(q, l, w, s, 'rgba(255,255,255,.65)', .62); }); }, 8, 65);
    A.sprig = pic(50, 70, g => { g.strokeStyle = '#f59a7e'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-4, -22, 8, -44, 20, -42); g.stroke(); ball(g, 21, -42, 8.5, W, '#ffe58c', '#ffb24d'); }, 15, 60);
    A.crest = pic(110, 90, g => { [[-.95, 42, '#ffb0cc'], [.95, 42, '#ffb0cc'], [-.5, 56, '#d9b0ff'], [.5, 56, '#d9b0ff'], [0, 68, '#ffe28a']].forEach(([a, l, c]) => turned(g, 0, 0, -PI / 2 + a, q => { petal(q, l, 12, c, 'rgba(255,255,255,.7)'); circle(q, l - 3, 0, 5, '#fffbe0'); })); }, 55, 82);
    // ---- biters: all spikes and teeth, so their outline alone says keep away. Three faces: calm, jaws open, tired
    const teeth = (g, x0, x1, y, h, n, dir) => { g.fillStyle = W; g.beginPath(); for (let i = 0; i < n; i++) { const w = (x1 - x0) / n; g.moveTo(x0 + i * w, y); g.lineTo(x0 + (i + .5) * w, y + h * dir); g.lineTo(x0 + (i + 1) * w, y); } g.fill(); };
    const glare = (g, x, y, r, mood) => { circle(g, x, y, r, mood === 2 ? '#e9dcc0' : '#ffe45c'); circle(g, x + r * .25, y + (mood === 2 ? r * .3 : 0), r * .48, '#2b1a33'); g.fillStyle = '#2b1a33'; if (mood === 2) { g.beginPath(); g.arc(x, y, r * 1.04, PI, TAU); g.fill(); } else { g.beginPath(); g.moveTo(x - r * 1.3, y - r * 1.35); g.lineTo(x + r * 1.35, y - r * .35); g.lineTo(x + r * 1.2, y - r * 1.05); g.lineTo(x - r * .9, y - r * 1.9); g.fill(); } };
    const moods = draw => [0, 1, 2].map(draw);
    A.biter = {
      burr: moods(m => pic(150, 140, g => { g.fillStyle = '#572043'; g.beginPath(); g.moveTo(-36, -8); g.lineTo(-68, -26); g.lineTo(-60, 0); g.lineTo(-70, 24); g.lineTo(-36, 10); g.fill(); g.beginPath(); for (let i = 0; i < 30; i++) { const a = i * TAU / 30, q = i % 2 ? 41 : 60; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); g.fillStyle = '#6b2850'; g.fill(); ball(g, 0, 0, 43, '#c95a80', '#96406a', '#6b2850'); g.fillStyle = '#35122c'; if (m === 1) { g.beginPath(); g.ellipse(20, 15, 25, 21, .1, 0, TAU); g.fill(); teeth(g, -1, 42, 1, 15, 4, 1); teeth(g, 1, 40, 31, -13, 4, 1); } else { g.beginPath(); g.ellipse(18, 18, 24, 8, .08, 0, TAU); g.fill(); teeth(g, -3, 39, 13, m ? 4 : 9, 5, 1); } glare(g, 20, -14, 11, m); glare(g, -6, -15, 9, m); })),
      saw: moods(m => pic(220, 110, g => { g.fillStyle = '#2c3a63'; g.beginPath(); g.moveTo(-62, 0); g.lineTo(-104, -36); g.lineTo(-88, 0); g.lineTo(-104, 36); g.fill(); g.fillStyle = '#ff8a3c'; g.beginPath(); for (let i = 0; i < 6; i++) { const x = -56 + i * 19, h = 21 - abs(i - 2.5) * 3; g.moveTo(x, -12); g.lineTo(x - 3, -18 - h); g.lineTo(x + 19, -12); } g.fill(); shape(g, 'M104 ' + (m === 1 ? -16 : -2) + ' C64 -32 -20 -32 -72 0 C-20 30 50 30 ' + (m === 1 ? '92 26 L48 6 Z' : '104 4 Z'), down(g, -28, 28, '#4f66a0', '#3b4d80', '#8fa3cf')); g.strokeStyle = '#ff8a3c'; g.lineWidth = 7; for (const x of [-34, -12, 10]) { g.beginPath(); g.moveTo(x, -17); g.lineTo(x - 9, 0); g.lineTo(x, 15); g.stroke(); } if (m === 1) { shape(g, 'M104 -16 L48 6 L92 26 Z', '#35122c'); turned(g, 48, 5, -.37, q => teeth(q, 6, 58, 0, 11, 5, 1)); turned(g, 48, 6, .42, q => teeth(q, 6, 48, 0, 10, 4, -1)); } else { g.strokeStyle = '#1d2747'; g.lineWidth = 3; g.beginPath(); g.moveTo(103, 2); g.lineTo(50, 7); g.stroke(); teeth(g, 54, 100, 5, m ? 4 : 8, 6, 1); } glare(g, 44, -11, 9, m); })),
      trap: moods(m => pic(190, 170, g => { const jaw = m === 1 ? .5 : m ? .06 : .14; for (const s of [-1, 1]) { g.save(); g.translate(-52, 0); g.scale(1, s); g.rotate(jaw); g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 7; i++) { const a = 1.5 - i * .2, q = 92 + 34 * sin((1.5 - a) * 1.25); g.quadraticCurveTo(cos(a + .1) * (q + 17), sin(a + .1) * (q + 17) * .66, cos(a) * q, sin(a) * q * .66); } g.lineTo(126, 0); g.closePath(); const f = g.createRadialGradient(0, 0, 8, 0, 0, 126); f.addColorStop(0, '#3c2a66'); f.addColorStop(.6, '#7452b0'); f.addColorStop(1, '#a98be6'); g.fillStyle = f; g.fill(); g.strokeStyle = '#3c2a66'; g.lineWidth = 3.5; g.stroke(); g.lineWidth = 4; for (let i = 1; i < 7; i++) { const a = 1.5 - i * .2; g.beginPath(); g.moveTo(cos(a) * 20, sin(a) * 14); g.lineTo(cos(a) * 92, sin(a) * 92 * .66); g.stroke(); } g.fillStyle = '#ff7f9e'; g.fillRect(16, 0, 100, 6); g.scale(1, -1); teeth(g, 24, 122, 0, 17, 6, 1); g.restore(); } circle(g, -54, 0, 13, '#3c2a66'); g.strokeStyle = '#7452b0'; g.lineWidth = 7; for (const [x, y] of [[4, -62], [34, -64]]) { g.beginPath(); g.moveTo(x - 6, y + 28); g.lineTo(x, y); g.stroke(); glare(g, x, y, 11, m); } })),
    };
    A.biterSize = { burr: 48, saw: 46, trap: 52 };
    // the grump: smooth and round, so it's its size that says whether to swim away or eat it. Faces: hungry, jaws open, worried
    A.grump = moods(m => pic(210, 150, g => { shape(g, 'M-56 0 L-96 -36 C-88 -12 -88 12 -96 36 Z', '#3aa39b'); shape(g, 'M-20 -46 C-14 -76 26 -74 34 -44 Z M-10 46 C-4 66 20 66 26 46 Z', '#3aa39b'); shape(g, 'M72 4 C72 -34 36 -54 0 -52 C-38 -50 -64 -24 -66 0 C-64 26 -38 52 0 54 C38 54 72 38 72 4 Z', down(g, -52, 54, '#ffd976', '#f2b944', '#fff0bd')); shape(g, 'M-34 -44 Q-22 0 -34 45 M-8 -52 Q4 0 -8 53', null, '#3aa39b', 11); if (m === 2) { circle(g, 36, -12, 15, W); circle(g, 40, -12, 7.5, '#33264d'); circle(g, 42, -15, 2.6, W); oval(g, 58, 20, 6, 8, '#7d3b46'); g.strokeStyle = '#a06a2c'; g.lineWidth = 4; g.beginPath(); g.moveTo(22, -36); g.lineTo(46, -31); g.stroke(); } else { circle(g, 36, -12, 14, W); circle(g, 41, -10, 7, '#33264d'); shape(g, 'M18 -34 L54 -20 L53 -27 L22 -42 Z', '#a06a2c'); if (m) { oval(g, 50, 20, 20, 19, '#5a2336', .1); teeth(g, 33, 68, 7, 10, 3, 1); teeth(g, 35, 66, 34, 9, 3, -1); } else { shape(g, 'M30 22 Q52 10 70 18', null, '#7d3b46', 5); teeth(g, 40, 62, 18, 8, 2, 1); } } }, 100, 75));
    A.grumpSize = 54;
    // ---- visitors: an otter and an osprey, and quiet company
    A.otter = [0, 1].map(k => pic(260, 130, g => { const f = '#9a6a48', d = '#7a5038', l = '#ecd2ae'; g.strokeStyle = d; g.lineWidth = 17; g.beginPath(); g.moveTo(-60, 2); g.quadraticCurveTo(-96, k ? 18 : -14, -116, k ? -6 : 10); g.stroke(); shape(g, k ? 'M-56 8 L-86 34 L-66 40 L-38 16 Z' : 'M-56 8 L-92 20 L-82 34 L-38 16 Z', d); shape(g, 'M-74 2 C-56 -30 20 -34 62 -24 C72 8 60 26 20 28 C-20 32 -60 24 -74 2 Z', down(g, -30, 30, f, f, l)); shape(g, k ? 'M34 16 L76 44 L62 52 L20 24 Z' : 'M34 16 L64 54 L48 58 L20 24 Z', d); circle(g, 62, -34, 9, d); circle(g, 82, -35, 8, d); ball(g, 76, -10, 31, '#b98660', f, d); oval(g, 92, 0, 20, 15, l); oval(g, 105, -6, 7, 5, '#3a2630'); circle(g, 82, -16, 5, '#2c1f2c'); circle(g, 83.5, -18, 1.8, W); g.strokeStyle = '#fff'; g.lineWidth = 1.6; for (const a of [-.1, .25, .55]) { g.beginPath(); g.moveTo(92, 3); g.lineTo(92 + cos(a + 1.9) * 30, 3 + sin(a + 1.9) * 24); g.stroke(); } g.strokeStyle = '#7d4a3c'; g.lineWidth = 2.5; g.beginPath(); g.arc(100, 3, 7, .4, 2.2); g.stroke(); }, 130, 65));
    A.osprey = pic(230, 260, g => { const b = '#6b5546', w = '#fbf6ea'; shape(g, 'M-14 -30 C-50 -70 -92 -96 -104 -120 C-70 -116 -30 -92 -4 -44 Z M14 -30 C50 -70 92 -96 104 -120 C70 -116 30 -92 4 -44 Z', b); shape(g, 'M-20 -40 C-46 -66 -70 -84 -88 -100 M20 -40 C46 -66 70 -84 88 -100', null, '#cdbda6', 5); shape(g, 'M-14 -52 L-20 -108 L0 -96 L20 -108 L14 -52 Z', b); shape(g, 'M-24 -52 C-30 0 -18 40 0 50 C18 40 30 0 24 -52 C10 -64 -10 -64 -24 -52 Z', w); g.strokeStyle = '#e8a63c'; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 14, 26); g.lineTo(s * 22, 66); g.stroke(); g.lineWidth = 5; for (const q of [-9, 0, 9]) { g.beginPath(); g.moveTo(s * 22, 66); g.lineTo(s * 22 + q, 80); g.stroke(); } g.lineWidth = 7; } circle(g, 0, 50, 22, w); shape(g, 'M-22 46 C-12 36 12 36 22 46 L18 54 L-18 54 Z', b); circle(g, -9, 50, 4.6, '#ffd24a'); circle(g, 9, 50, 4.6, '#ffd24a'); circle(g, -9, 51, 2.4, '#222'); circle(g, 9, 51, 2.4, '#222'); shape(g, 'M-7 60 L0 82 L7 60 Z', '#4c4652'); }, 115, 130, 1.2);
    A.birdAbove = pic(280, 90, g => shape(g, 'M-134 -12 C-90 -40 -40 -30 -14 -8 L0 -20 L14 -8 C40 -30 90 -40 134 -12 C90 -18 50 -8 18 14 L10 34 L-10 34 L-18 14 C-50 -8 -90 -18 -134 -12 Z', '#5a5468'), 140, 45, 1);
    A.jelly = [['#ffc2dc', '#fff0f6', '#ec8fbd'], ['#cbb8ff', '#f4eeff', '#9c84e6'], ['#a8f0ea', '#f0fffc', '#62c4cc']].map(([main, light, dark]) => [pic(130, 90, g => { g.globalAlpha = .88; shape(g, 'M-54 20 C-62 -58 62 -58 54 20 Q45 6 36 20 Q27 6 18 20 Q9 6 0 20 Q-9 6 -18 20 Q-27 6 -36 20 Q-45 6 -54 20 Z', down(g, -42, 22, light, main)); g.strokeStyle = dark; g.lineWidth = 3; for (const u of [-.6, 0, .6]) { g.beginPath(); g.moveTo(u * 24, -32); g.quadraticCurveTo(u * 52, -16, u * 56, 8); g.stroke(); } oval(g, -20, -20, 12, 7, 'rgba(255,255,255,.8)', -.6); }, 65, 60), pic(110, 170, g => { g.globalAlpha = .7; for (let i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? light : main; g.lineWidth = i % 2 ? 4 : 7; g.beginPath(); const x = (i - 2) * 17; g.moveTo(x, 0); g.bezierCurveTo(x - 16, 44, x + 18, 84, x - 4, 130 + (i % 2) * 24); g.stroke(); } }, 55, 4)]);
    A.whale = pic(700, 260, g => { shape(g, 'M330 10 C320 -70 190 -104 60 -92 C-80 -80 -190 -30 -262 -18 C-290 -50 -318 -66 -340 -64 C-334 -36 -322 -16 -300 -2 C-322 14 -334 36 -336 58 C-306 54 -282 34 -262 12 C-170 50 -40 92 110 88 C240 84 330 60 330 10 Z', '#fff'); shape(g, 'M60 76 C50 120 10 124 -14 118 C6 104 12 88 16 78 Z', '#fff'); }, 350, 130, .6);
    return A;
  }
  // the net of light on a shallow seabed, repeating every 256
  function ripples() {
    const n = 256, c = canvas(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), r = random(5), pts = Array.from({ length: 17 }, () => [r() * n, r() * n]);
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9; for (const p of pts) { let dx = abs(x - p[0]), dy = abs(y - p[1]); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; } else if (q < b) b = q; } const v = 1 - lim((sqrt(b) - sqrt(a)) / 15, 0, 1), i = (y * n + x) * 4; d.data[i] = 255; d.data[i + 1] = 253; d.data[i + 2] = 226; d.data[i + 3] = 105 * v * v * v; }
    g.putImageData(d, 0, 0); return c;
  }

  /* ---------- the wide backgrounds ---------- */
  function paintWater() {
    const w = 256, h = 108, c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x / (w - 1) * WW, Y = y / (h - 1) * 4300, k = 1 + .035 * sin(X / 420 + sin(Y / 300) * 1.6) * cos(Y / 260 + X / 900), q = water(X, Y), i = (y * w + x) * 4; d.data[i] = q[0] * k; d.data[i + 1] = q[1] * k; d.data[i + 2] = q[2] * k; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }
  // a layer further away, moving at p of the speed. Its bed follows the real one, so hills are behind wherever they swim
  const EDGE = 1150, HILLS = [[-9999, '#58b09a'], [2350, '#2c7f6e'], [4850, '#a8689c'], [6750, '#3b5fa8'], [8000, '#3d3484']].map(([x, c]) => [x, rgb(c)]);
  function layer(p, res, lift, tone, seed) {
    const w = WW * p + EDGE * 2, h = WD * p + 1150, c = canvas(w * res, h * res), g = c.getContext('2d'), r = random(seed), hill = l => (bedAt(l / p) - 210) * p + lift + 46 * sin(l / 190 + seed) + 22 * sin(l / 71);
    g.scale(res, res); g.translate(EDGE, 550); g.lineCap = g.lineJoin = 'round';
    const L = { c, p, res, top: 550 }, jobs = [], lights = [], colour = (l, y, k) => { const X = l / p; let to = HILLS[0][1]; for (const [a, c] of HILLS) to = blend(to, c, ease((X - a + 800) / 1600)); return css(blend(water(X, max(0, (y - lift) / p)), to, k)); };
    for (let x0 = -EDGE; x0 < WW * p + EDGE; x0 += 420) jobs.push(() => {
      for (let pass = 0; pass < 2; pass++) {
        const k = tone * (pass ? 1 : .62), up = pass ? 0 : -95;
        // what stands on the hill
        for (let x = x0 + r() * 60; x < x0 + 420; x += 46 + r() * 74) {
          const y = hill(x) + up + 14, z = zoneAt(x / p, bedAt(x / p)), s = .55 + r() * .8; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = colour(x, y, k);
          if (z === 'shallow') { for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(i * 10 - 5, 8); g.quadraticCurveTo(i * 12, -50, i * 16 + 8, -84 - r() * 50); g.quadraticCurveTo(i * 12 + 9, -40, i * 10 + 6, 8); g.fill(); } }
          else if (z === 'kelp') for (let k = -1; k < 2; k++) { const t = (330 + r() * 420) * (k ? .75 : 1), q = r() * 6, L = [], Q = []; for (let i = 0; i <= 26; i++) { const u = i / 26, x = k * 46 * sin(u * 1.8) + 20 * sin(u * 6 + q), w = 21 * sin(PI * (.1 + .9 * u) ** .62) + 3; L.push([x - w, 14 - t * u]); Q.push([x + w * (1 + .2 * sin(i * 2)), 14 - t * u]); } g.beginPath(); for (const a of L.concat(Q.reverse())) g.lineTo(...a); g.fill(); }
          else if (z === 'coral') { const q = r(); if (q < .45) branch(g, r, 0, 8, -PI / 2, 52, 17, 4); else if (q < .75) { g.beginPath(); g.ellipse(0, 10, 88, 76, 0, PI, TAU); g.fill(); } else for (const [a, b] of [[-40, 90], [0, 150], [38, 110]]) { g.beginPath(); g.roundRect(a - 17, -b, 34, b + 10, 15); g.fill(); } }
          else { const t = 120 + r() * 260; g.beginPath(); g.moveTo(-98, 60); g.bezierCurveTo(-50, -t * .4, -34, -t * .8, -8, -t); g.bezierCurveTo(24, -t * .9, 30, -t * .3, 104, 60); g.fill(); if (pass && r() < .75) for (let i = 0; i < 2; i++) lights.push([x + (r() - .5) * 60 * s, y - t * s * (.2 + r() * .6), 13 + r() * 15]); }
          g.restore();
        }
        // the hill, lighter along its top, melting into the water below
        for (let x = x0; x < x0 + 420; x += 20) { const y = min(hill(x), hill(x + 20)) + up; g.fillStyle = colour(x, y, k); g.beginPath(); g.moveTo(x - 1, hill(x) + up); g.lineTo(x + 21, hill(x + 20) + up); g.lineTo(x + 21, h); g.lineTo(x - 1, h); g.fill(); }
      }
    });
    jobs.push(() => { for (const [x, y, q] of lights) { const f = g.createRadialGradient(x, y, 1, x, y, q * 1.6); f.addColorStop(0, 'rgba(225,255,246,.9)'); f.addColorStop(.25, 'rgba(180,255,240,.45)'); f.addColorStop(1, 'rgba(170,240,255,0)'); g.fillStyle = f; g.fillRect(x - q * 2, y - q * 2, q * 4, q * 4); } });
    L.jobs = jobs; return L;
  }
  // the seabed itself, in pieces GW wide
  const GW = 640, GRES = .9;
  function paintGround(i) {
    const x0 = i * GW; let top = 1e9, low = 0; for (let x = x0; x <= x0 + GW; x += 20) { const y = bedAt(x); top = min(top, y); low = max(low, y); }
    top = floor(top - 30); const h = low + 300 - top, c = canvas(GW * GRES, h * GRES), g = c.getContext('2d'), r = random(900 + i); g.setTransform(GRES, 0, 0, GRES, 0, -top * GRES); g.lineCap = 'round';
    const col = k => { const s = g.createLinearGradient(x0, 0, x0 + GW, 0); for (const u of [0, .5, 1]) { const X = x0 + u * GW, q = blend(sand(X), water(X, bedAt(X)), .16); s.addColorStop(u, css(k < 0 ? blend(q, [255, 255, 255], -k) : blend(q, water(X, bedAt(X) + 900), k))); } return s; };
    g.translate(-x0, 0);
    const band = (dy, wob, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(x0 - 20, low + 400); for (let x = x0 - 20; x <= x0 + GW + 20; x += 20) g.lineTo(x, bedAt(x) + dy + (wob ? wob * sin(x / 97 + dy) + wob * .5 * sin(x / 41 + dy * 2) : 0)); g.lineTo(x0 + GW + 20, low + 400); g.fill(); };
    band(0, 0, col(-.5)); band(9, 2, col(0)); band(58, 12, col(.14)); band(62, 12, col(.1)); band(128, 16, col(.28)); band(132, 16, col(.24)); band(205, 18, col(.42)); band(209, 18, col(.38));
    for (let k = 0; k < 46; k++) { const x = x0 + r() * GW, y = bedAt(x) + 18 + r() * 200; oval(g, x, y, 2 + r() * 5, 1.5 + r() * 3, r() < .5 ? 'rgba(255,255,255,.35)' : css(blend(sand(x), water(x, y + 900), .45), .5)); }
    for (let k = 0; k < 7; k++) { const x = x0 + 40 + r() * (GW - 80), y = bedAt(x) + 26 + r() * 20; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 26, y); g.quadraticCurveTo(x - 8, y - 9, x + 6, y); g.quadraticCurveTo(x + 18, y + 7, x + 32, y - 2); g.stroke(); }
    return { c, x: x0, y: top, h };
  }
  // a cave: a big rock with a hollow in it. The back is drawn behind the swimmer, the front lip over it
  function cavePics(cols, x0) {
    const [main, light, dark, inside] = cols, r = random(44), rock = 'M-310 130 L-306 0 C-330 -90 -270 -200 -180 -240 C-120 -310 20 -330 110 -280 C210 -270 300 -170 300 -60 C306 -20 308 60 306 130 Z', hole = 'M-190 24 C-206 -70 -150 -190 -10 -196 C130 -196 200 -90 186 24 Z';
    const back = pic(660, 460, g => { shape(g, rock, down(g, -310, 20, light, main, dark)); for (let i = 0; i < 26; i++) { const a = r() * TAU, q = 215 + r() * 65; oval(g, cos(a) * q, -110 + sin(a) * q * .7, 8 + r() * 16, 5 + r() * 9, fade(i % 2 ? light : dark, .35)); } shape(g, hole, down(g, -196, 24, mix(inside, '#ffffff', .12), inside)); g.save(); g.clip(new Path2D(hole)); for (let i = 0; i < 12; i++) circle(g, -140 + r() * 280, -20 - r() * 140, 2 + r() * 3, 'rgba(200,255,240,.8)'); g.restore(); }, 330, 334, 1);
    const front = pic(660, 460, g => { const p = new Path2D(rock); p.addPath(new Path2D(hole)); g.save(); g.beginPath(); g.rect(-330, -340, 660, 480); g.clip(); g.globalAlpha = 1; g.fillStyle = down(g, -310, 20, light, main, dark); g.save(); g.clip(p, 'evenodd'); g.beginPath(); g.ellipse(0, -60, 232, 176, 0, 0, TAU); g.fill(); g.restore(); g.restore(); shape(g, hole.slice(0, -2), null, fade(light, .8), 7);
      const y0 = bedAt(x0) + 14; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-340, 400); for (let x = -340; x <= 340; x += 20) g.lineTo(x, bedAt(x0 + x) - y0); g.lineTo(340, 400); g.fill(); }, 330, 334, 1);   // none of it lies over the sand
    return { back, front };
  }

  // a little floating garden for the open water: flat on top, roots hanging down
  const islePic = seed => { const r = random(seed); return pic(460, 250, g => { for (let i = 0; i < 15; i++) { const x = -160 + i * 23, L = 60 + r() * 90 - abs(x) * .2; g.strokeStyle = i % 2 ? '#5f8fb0' : '#7fb0bf'; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, 20); g.bezierCurveTo(x - 14, 40 + L * .3, x + 16, 40 + L * .6, x * .9, 40 + L); g.stroke(); } shape(g, 'M-212 4 C-190 62 -110 92 -10 92 C100 92 190 62 212 4 Z', down(g, 0, 92, '#c9b6d8', '#9d92c9', '#7f83c0')); for (let i = 0; i < 16; i++) oval(g, -150 + r() * 300, 22 + r() * 46, 5 + r() * 12, 3 + r() * 5, i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(80,80,150,.22)'); shape(g, 'M-218 6 C-196 -16 -120 -20 0 -16 C120 -20 196 -16 218 6 C160 22 120 8 70 20 C20 30 -30 8 -80 20 C-130 28 -170 14 -218 6 Z', down(g, -18, 26, '#dff5b2', '#8ed08c')); }, 230, 30, 1.2); };

  /* ---------- what's in the sea ---------- */
  function fillSea(s) {
    const r = random(77), buckets = s.buckets = Array.from({ length: ceil(WW / GW) }, () => ({ back: [], front: [] })), into = (x, o, front) => { if (!front && o.y > bedAt(x)) o.y = max(o.y, bedAt(x - 30) + 2, bedAt(x + 30) + 2); buckets[lim(floor(x / GW), 0, buckets.length - 1)][front ? 'front' : 'back'].push(o); };
    const set = {}, get = (kind, c, v) => set[kind + c + v] || (set[kind + c + v] = stand(kind, COLOURS[c], v * 13 + 7)), pick = a => a[floor(r() * a.length)];
    const thing = (kind, x, c, size, front) => into(x, { p: get(kind, c, floor(r() * 2)), x, y: bedAt(x) + 6, s: size, f: r() < .5 ? -1 : 1, sway: SWAY[kind] ? 1 : 0, ph: r() * 9 }, front);
    const deepCols = [['#6c7fd8', '#a9f5ea', '#46509e'], ['#a678e0', '#ffc9ee', '#6a4aa8']].map((cols, i) => stand('lamp', cols, 3 + i)), deepRock = stand('rock', ['#6c66ac', '#a39ad8', '#4b4688'], 8), seaRock = stand('rock', ['#9fb7b0', '#dbeadb', '#6f928f'], 9);
    const grass = [['#63bf6c', '#b2e679', '#3f9468'], ['#4fae84', '#9fe0a0', '#2f8272']].map((cols, i) => stand('grass', cols, 20 + i));
    s.caves = [{ x: 1330, cols: ['#b9c7a8', '#eef3d4', '#86a08e', '#3f8d94'] }, { x: 5000, cols: ['#d79ab4', '#ffdbe2', '#a2708f', '#5b5593'] }, { x: 8750, cols: ['#7a6fbe', '#b9aef0', '#534a92', '#37306f'] }].map(c => ({ x: c.x, y: bedAt(c.x) + 14, ...cavePics(c.cols, c.x) }));
    const nearCave = (x, d = 330) => s.caves.some(c => abs(c.x - x) < d);
    for (let x = 420; x < WW - 20; x += 46 + r() * 84) {
      if (nearCave(x)) continue; const z = zoneAt(x, bedAt(x)), q = r(), y = bedAt(x) + 6, size = .7 + r() * .6;
      if (z === 'shallow') q < .55 ? into(x, { p: pick(grass), x, y, s: size, f: 1, sway: 1, ph: r() * 9 }, r() < .2) : q < .68 ? thing('star', x, pick([0, 1, 3]), .8) : q < .8 ? thing('shell', x, pick([0, 3, 5]), .8) : q < .9 ? thing('anemone', x, pick([0, 1]), .7) : into(x, { p: seaRock, x, y, s: size * .8, f: 1, sway: 0 });
      else if (z === 'kelp') q < .4 ? into(x, { p: pick(grass), x, y, s: size, f: 1, sway: 1, ph: r() * 9 }, r() < .25) : q < .6 ? into(x, { p: seaRock, x, y, s: size, f: -1, sway: 0 }) : q < .8 ? thing('tubes', x, pick([3, 4]), size * .7) : thing('star', x, pick([0, 1]), .8);
      else if (z === 'coral') { thing(q < .28 ? 'fan' : q < .44 ? 'tubes' : q < .6 ? 'dome' : q < .76 ? 'shelf' : 'anemone', x, floor(r() * 6), size * 1.1, r() < .12); if (r() < .35) thing('star', x + 30, pick([1, 3]), .7); }
      else q < .5 ? into(x, { p: pick(deepCols), x, y, s: size * 1.2, f: 1, sway: 1, ph: r() * 9, lit: 1 }) : q < .75 ? into(x, { p: deepRock, x, y, s: size * 1.1, f: r() < .5 ? -1 : 1, sway: 0 }) : thing('tubes', x, pick([2, 5]), size);
    }
    const isles = [1, 2].map(islePic), garden = []; for (const [x, y] of [[7250, 760], [7950, 1420], [8600, 640], [9250, 1260], [9800, 760], [7300, 1950], [8950, 2050]]) { garden.push([x, y]); into(x, { p: pick(isles), x, y: y + 10, s: 1, f: r() < .5 ? -1 : 1, sway: 0 }); for (const [dx, k] of [[-150, 'fan'], [-60, 'anemone'], [150, 'tubes'], [85, 'star']]) { const c = floor(r() * 6); into(x, { p: get(k, c, floor(r() * 2)), x: x + dx, y: y + 3, s: .5 + r() * .2, f: 1, sway: SWAY[k] ? 1 : 0, ph: r() * 9 }); } }
    // the kelp forest: clumps, with some strands in front to hide behind
    const strands = [0, 1, 2, 3].map(i => kelpPic([620, 820, 1020, 1180][i], i % 2 ? ['#7fae52', '#e9e083', '#2f7a63'] : ['#4fa873', '#c4e888', '#256f6a'], i + 1));
    s.kelp = [2760, 3120, 3520, 3900, 4330].map(x => ({ x, w: 150 }));
    for (const k of s.kelp) for (let i = 0; i < 5; i++) { const x = k.x + (i - 2) * 66 + r() * 24, front = i % 2 === 1; into(x, { p: strands[floor(r() * 4)], x, y: bedAt(x) + 10, s: .85 + r() * .3, f: r() < .5 ? -1 : 1, sway: 3, ph: x / 300, hide: front }, front); }
    for (let x = 2620; x < 4700; x += 170 + r() * 150) into(x, { p: strands[floor(r() * 3)], x, y: bedAt(x) + 10, s: .6 + r() * .4, f: 1, sway: 3, ph: x / 300 });
    for (const b of buckets) for (const k of ['back', 'front']) b[k].sort((a, c) => (c.sway === 3) - (a.sway === 3));
    // plants with something to eat on them
    s.plants = []; for (let x = 640; x < WW - 200; x += 210 + r() * 190) { if (nearCave(x, 250)) continue; const z = zoneAt(x, bedAt(x)), kind = z === 'shallow' ? (r() < .7 ? 'leaf' : 'berry') : z === 'deep' || z === 'blue' ? 'bulb' : r() < .7 ? 'berry' : 'leaf', size = 1 + r() * .25; s.plants.push({ kind, x, y: bedAt(x) + 8, s: size, ph: r() * 9, bits: art.plant[kind][1].map(([dx, dy, a]) => ({ dx, dy, a, back: 0 })) }); }
    for (const [x, y] of garden) for (const dx of [-105, 25]) { const kind = pick(['leaf', 'berry', 'bulb']); s.plants.push({ kind, x: x + dx, y: y + 4, s: .9, ph: r() * 9, bits: art.plant[kind][1].map(([a, b, c]) => ({ dx: a, dy: b, a: c, back: 0 })) }); }
    const q = s.rnd, somewhere = (from, to, keep = 140) => { const x = from + q() * (to - from), b = bedAt(x); return [x, 170 + q() * max(60, b - 170 - keep)]; };
    s.puffs = []; for (let i = 0; i < 30; i++) { const [x, y] = somewhere(500, WW - 300); s.puffs.push({ kind: 'puff', x, y, ph: q() * 9 }); }
    s.swarms = []; for (let i = 0; i < 22; i++) { let x = s.x + 400, y = s.y - 50; for (let k = 0; i && k < 20; k++) { [x, y] = somewhere(600, WW - 300, 200); if (s.swarms.every(w => hypot(w.x - x, w.y - y) > 620)) break; } s.swarms.push({ x, y, ph: q() * 99, far: 0, krill: Array.from({ length: 8 + floor(q() * 4) }, () => { const a = q() * TAU, far = 34 + q() * 104; return { a, r: far, v: .4 + q() * .6, x: x + cos(a) * far * 1.4, y: y + sin(a * 1.3) * far * .8 }; }) }); }
    s.shoals = []; for (let i = 0; i < 14; i++) { const [x, y] = somewhere(900, WW - 400, 240); s.shoals.push({ x, y, h: q() * TAU, ph: q() * 99, kind: i % 3, fish: Array.from({ length: 6 }, (_, k) => { const ox = (k % 3 - 1) * 58 + q() * 24, oy = (floor(k / 3) - .5) * 52 + q() * 20; return { ox, oy, x: x + ox, y: y + oy, face: 1 }; }) }); }
    s.jellies = []; for (let i = 0; i < 18; i++) { const [x, y] = somewhere(4800, WW - 200, 400); s.jellies.push({ x, y, ph: q() * 9, kind: i % 3, s: .6 + q() * .7 }); }
  }

  /* ---------- starting and stopping ---------- */
  function start(o) {
    stop();
    if (!document.getElementById('swimmerCss')) { const c = document.createElement('style'); c.id = 'swimmerCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'swimmerSea'; wrap.innerHTML = '<canvas></canvas><div class="swimmerPaper"></div><canvas class="swimmerLine"></canvas><div class="swimmerVeil"></div>'; o.root.appendChild(wrap);
    art = art || makeArt();
    const level = lim(round(+o.level || 1), 1, 3), cv = wrap.querySelector('canvas'), rnd = random(o.seed ?? Math.random() * 1e9);
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), line: wrap.querySelector('.swimmerLine'), level, full: FULL[level], rnd, left: o.playMs || 240000, state: 'play', t: 0, quality: o.quality || min(1.25, max(1, devicePixelRatio || 1)), fixed: !!o.quality,
      x: 1760, y: 500, h: 0, v: 90, pieces: [], waves: [], loose: [], bits: [], words: {}, ate: { plants: 0, krill: 0, fish: 0 }, biters: [], diver: null, sinceFood: 0, sinceTouch: 0, safe: 0, ouch: 0, open: 0, stage: 0, size: 1, tail: [], fingers: new Map(), steer: null, goal: null, nextBiter: level === 1 ? 32 : 20, nextDiver: 26, nextGrump: 9, zoom: 1.12, frames: 0, slow: 0, timers: new Set() };
    for (let i = 0; i < START; i++) s.pieces.push({ kind: 'own', x: s.x - 26 * (i + 1), y: s.y, g: 1, fill: 1 });
    s.cam = { x: s.x + 60, y: s.y };
    fillSea(s); s.water = paintWater(); s.ground = [];
    s.far = layer(.3, .32, 70, .17, 3); s.mid = layer(.55, .42, 130, .36, 8);
    // the parts they can see are painted now, the rest one piece a frame
    const near = (L, x) => abs(x * 420 - EDGE - s.x * L.p) < 1250, jobs = [], now = [];
    for (const L of [s.far, s.mid]) { const j = L.jobs; L.jobs = null; j.forEach((job, i) => (near(L, i + .5) ? now : jobs).push(job)); }
    for (let i = 0; i < WW / GW; i++) (abs(i * GW + GW / 2 - s.x) < 1300 ? now : jobs).push(() => { s.ground[i] = paintGround(i); });
    now.forEach(job => job()); jobs.sort(() => 0); s.jobs = jobs;
    wrap.querySelector('.swimmerPaper').style.background = `url(${paper()})`;
    s.motes = Array.from({ length: 46 }, () => ({ x: rnd() * 2000, y: rnd() * 1100, d: .5 + rnd() * .9, s: .35 + rnd() * .9, ph: rnd() * 9 }));
    s.onSize = () => { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; s.w = w; s.hgt = h; cv.width = round(w * s.quality); cv.height = round(h * s.quality); drawLine(s); if (s.paused) draw(s); };
    addEventListener('resize', s.onSize); s.onSize();
    s.onHide = () => { s.fingers.clear(); s.steer = null; s.last = 0; }; document.addEventListener('visibilitychange', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    for (const k in SOUNDS) window.readyNow && o.sounds !== false && readyNow('swimmer' + k, SOUNDS[k][0], SOUNDS[k][1]);
    draw(s); s.raf = requestAnimationFrame(loop);
    const veil = wrap.querySelector('.swimmerVeil'); later(60, () => { veil.style.opacity = 0; }); later(1100, () => { veil.style.visibility = 'hidden'; }); later(900, () => word('eat', 3));
  }
  function stop() {
    if (!st) return;
    const s = st; st = null; cancelAnimationFrame(s.raf); s.timers.forEach(clearTimeout); removeEventListener('resize', s.onSize); document.removeEventListener('visibilitychange', s.onHide);
    s.wrap.remove(); for (const c of [s.cv, s.behind, s.water, s.far.c, s.mid.c, ...s.ground.filter(Boolean).map(p => p.c)]) c.width = c.height = 0;   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; s.fingers.clear(); s.steer = s.goal = null; cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; s.onSize(); s.raf = requestAnimationFrame(loop); }
  const later = (ms, f) => { const s = st, id = setTimeout(() => { s.timers.delete(id); if (st === s) f(); }, ms); s.timers.add(id); };
  let paperURL = '';
  function paper() { if (paperURL) return paperURL; const n = 128, c = canvas(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), r = random(3); for (let i = 0; i < n * n; i++) { const v = r() < .5 ? 255 : 30; d.data.set([v, v, v, r() * 15], i * 4); } g.putImageData(d, 0, 0); return paperURL = c.toDataURL(); }

  function loop(now) {
    const s = st; if (!s || s.paused) return;
    s.raf = requestAnimationFrame(loop);
    if (!s.cv.offsetParent || document.hidden) { s.last = 0; return; }   // nobody can see it: it waits
    if (!s.cv.width || s.w !== s.wrap.clientWidth || s.hgt !== s.wrap.clientHeight) s.onSize();
    const gap = s.last ? now - s.last : 16; s.last = now;
    if (s.manual) return;
    move(s, min(gap, 50) / 1000); if (st !== s) return;
    draw(s);
    if (s.jobs.length) s.jobs.shift()(); else tooSlow(s, gap);
  }
  // most frames late for two seconds: fewer, bigger dots from now on, then no light beams or soft glows either
  function tooSlow(s, gap) {
    if (s.fixed || gap > 200) return;
    s.frames++; if (gap > 21) s.slow++; if (s.frames < 120) return;
    if (s.slow > 60) { if (s.quality > .9) { s.quality = .85; s.onSize(); } else if (!s.plain) s.plain = true; else if (s.quality > .7) { s.quality = .65; s.onSize(); } }
    s.frames = s.slow = 0;
  }

  /* ---------- words and sounds ---------- */
  // one at a time, never cutting one off. much: 1 a food's name (only now and then), 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s || s.state === 'over') return; const now = s.t;
    if (much < 3 && now - (s.words[k] ?? -99) < (much === 1 ? 11 : 5)) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    if (much === 1 && now - (s.spoke ?? -99) < 3.2) return;
    s.talking = true; s.words[k] = s.spoke = now;
    Promise.race([Promise.resolve(s.o.say(LINES[k])), sleep(3000)]).then(() => sleep(250)).then(() => { s.talking = false; const n = s.next; s.next = null; if (st === s && n && s.t - n.at < 2.5) word(n.k, n.much); });
  }
  const noise = random(1), SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const bell = (f, t, d) => sin(TAU * f * t) * Math.exp(-t * d) + .3 * sin(TAU * f * 2.01 * t) * Math.exp(-t * d * 1.8);
  // key: [seconds, wave, volume]. Eating climbs a little scale as they grow
  const SOUNDS = Object.fromEntries(SCALE.map((n, i) => ['eat' + i, [.38, t => { const f = 392 * 2 ** (n / 12); return .5 * min(1, t * 90) * bell(f * (1 + .18 * max(0, .07 - t) / .07), t, 12); }, .5]]).concat([
    ['grow', [1.3, t => [0, 4, 7, 12, 16].reduce((v, n, i) => { const u = t - i * .1; return u < 0 ? v : v + .26 * min(1, u * 80) * bell(523 * 2 ** (n / 12), u, 5); }, 0), .55]],
    ['bump', [.34, t => .7 * min(1, t * 120) * sin(TAU * (150 * t - 130 * t * t)) * Math.exp(-t * 11), .7]],
    ['warn', [.75, t => .42 * sin(PI * min(1, t / .75)) * sin(TAU * (t < .36 ? 185 : 156) * t + 1.5 * sin(TAU * 7 * t)), .5]],
    ['splash', [.8, t => .34 * (noise() * 2 - 1) * min(1, t * 40) * Math.exp(-t * 6) + .2 * sin(TAU * (260 + 500 * t) * t) * Math.exp(-t * 9), .5]],
    ['bubble', [.16, t => .4 * sin(TAU * (380 + 2200 * t) * t) * Math.exp(-t * 22), .25]],
  ]));
  function sound(k) { const s = st; if (!s || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('swimmer' + k, secs, wave, vol); }

  /* ---------- fingers ---------- */
  // one finger steers, and another coming down doesn't change that, unless the first has never moved (a resting thumb or palm)
  // or the second starts to drag while the first is still
  const spot = e => { const r = st.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {}
    const p = spot(e), f = { id: e.pointerId, ...p, x0: p.x, y0: p.y, at: performance.now(), moved: performance.now() }, old = s.steer; s.fingers.set(f.id, f); s.sinceTouch = 0;
    if (!old || (!old.dragged && performance.now() - old.at > 700)) { s.steer = f; s.goal = null; }
  }
  function onMove(e) {
    const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; const p = spot(e), now = performance.now();
    if (hypot(p.x - f.x, p.y - f.y) > 3) f.moved = now; f.x = p.x; f.y = p.y; const far = hypot(p.x - f.x0, p.y - f.y0); if (far > 12) f.dragged = true;
    if (s.steer !== f && (s.steer ? far > 24 && now - s.steer.moved > 300 : far > 8)) { s.steer = f; s.goal = null; }
  }
  function onUp(e) {
    const s = st, f = s && s.fingers.get(e.pointerId); if (!f) return; s.fingers.delete(f.id); if (s.steer !== f) return;
    const now = performance.now(); s.steer = [...s.fingers.values()].find(q => now - q.moved < 500) || null;
    if (!s.steer && e.type === 'pointerup' && now - f.at < 350) { const c = s.view; s.goal = { x: c.l + f.x / c.k, y: c.t + f.y / c.k, until: s.t + 3.5 }; }   // a tap: it swims to there
  }

  /* ---------- moving everything on ---------- */
  const headR = s => 27 * s.size, gapOf = s => 27 * s.size;
  const stageOf = s => { const u = (s.pieces.length - START) / (s.full - START); return u >= 1 ? 5 : u >= .8 ? 4 : u >= .6 ? 3 : u >= .38 ? 2 : u >= .16 ? 1 : 0; };
  const widthOf = (n, i, size) => size * 17 * (1 - .46 * (i / max(6, n)) ** 1.4);   // how fat piece i of n is
  const hiding = (s, x = s.x, y = s.y) => s.caves.some(c => abs(c.x - x) < 190 && y > c.y - 215) || s.kelp.some(k => abs(k.x - x) < k.w && y > bedAt(x) - 760);
  const view = s => { const k = s.hgt / VIEW * s.zoom, w = s.w / k, h = s.hgt / k; return s.view = { k, w, h, l: s.cam.x - w / 2, t: s.cam.y - h / 2, r: s.cam.x + w / 2, b: s.cam.y + h / 2 }; };

  function move(s, dt) {
    s.t += dt; s.sinceFood += dt; s.sinceTouch = s.steer ? 0 : s.sinceTouch + dt; s.safe = max(0, s.safe - dt); s.ouch = max(0, s.ouch - dt); s.chew = max(0, (s.chew || 0) - dt);
    if (s.state === 'play') { s.left -= dt * 1000; if (s.left <= 0) finale(s); }
    swim(s, dt); camera(s, dt); view(s);
    food(s, dt); company(s, dt);
    if (s.state === 'play') { dangers(s, dt); help(s, dt); } else if (s.state === 'finale') party(s, dt);
    for (const b of s.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 1.4; b.vy = b.vy * (1 - dt * 1.4) + b.up * dt; }
    if (s.bits.some(b => b.t > b.life)) s.bits = s.bits.filter(b => b.t <= b.life);
  }
  const bit = (s, kind, x, y, vx, vy, life, size, up = 0) => { if (s.bits.length < 150) s.bits.push({ kind, x, y, vx, vy, life, size, up, t: 0, a: s.rnd() * TAU }); };
  const burstAt = (s, kind, x, y, n, v, size, life = .9, up = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + s.rnd(), q = v * (.5 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * q, sin(a) * q, life * (.7 + s.rnd() * .6), size * (.6 + s.rnd() * .7), up); } };

  function swim(s, dt) {
    let to = null, want = 46; const c = s.view, f = s.steer;
    if (s.state === 'finale') { const a = s.finT * 2.1 - PI / 2, R = 165 + 40 * s.size; to = { x: s.fin.x + cos(a) * R, y: s.fin.y + sin(a) * R * .82 }; want = 420; }
    else if (f && c) { to = { x: c.l + f.x / c.k, y: c.t + f.y / c.k }; const d = hypot(to.x - s.x, to.y - s.y); want = SPEED * ease((d - headR(s) * .5) / 110); if (d < headR(s)) to = null; }
    else if (s.goal) { const d = hypot(s.goal.x - s.x, s.goal.y - s.y); if (d < 46 || s.t > s.goal.until) s.goal = null; else { to = s.goal; want = SPEED * lim(d / 120, .45, 1); } }
    if (to) { const d = turnTo(s.h, atan2(to.y - s.y, to.x - s.x)), turn = s.state === 'finale' ? 6 : 4.4; s.turn = lerp(s.turn || 0, lim(d * 5.5, -turn, turn), min(1, dt * 9)); }
    else s.turn = lerp(s.turn || 0, .5 * sin(s.t * .7) - turnTo(0, s.h) * (abs(sin(s.h)) > .5 ? .25 : 0) * sin(s.h) ** 2, min(1, dt * 2));   // drifting: gentle curves, mostly level
    s.h += s.turn * dt; s.v = lerp(s.v, want, min(1, dt * (want > s.v ? 3.4 : 1.1)));
    s.x += cos(s.h) * s.v * dt; s.y += sin(s.h) * s.v * dt;
    // soft edges: the waves, the sand, the beach, and a current at the far side
    const R = headR(s), push = (v, by) => v + by * min(1, dt * 7), top = 26 + R; if (s.y < top) { s.y = push(s.y, top - s.y); if (!f) s.h += turnTo(s.h, cos(s.h) > 0 ? .3 : PI - .3) * dt * 2; }
    const bed = bedAt(s.x) - R * .9; if (s.y > bed) { s.y = push(s.y, bed - s.y); if (s.y > bed + 8) s.y = bed + 8; if (!f) s.h += turnTo(s.h, cos(s.h) > 0 ? -.3 : PI + .3) * dt * 2; }
    const shore = bedAt(s.x) < 190 ? 1 : 0, out = s.x - (WW - 430); if (shore) s.x += 260 * dt; if (out > 0) { s.x -= out * 1.15 * dt; if (!f) s.h += turnTo(s.h, PI) * dt; } s.x = lim(s.x, 60, WW - 60);
    // it grows, and its pieces follow
    s.size = lerp(s.size, .82 + .62 * lim((s.pieces.length - START) / (s.full - START), 0, 1), min(1, dt * 1.6));
    let px = s.x, py = s.y, pa = s.h; const n = s.pieces.length, gap = gapOf(s);
    s.pieces.forEach((p, i) => { const len = i ? gap * (.55 + .45 * p.g) * (1 - .3 * i / max(8, n)) : gap * 1.25; let dx = p.x - px, dy = p.y - py, d = hypot(dx, dy) || 1; const bend = turnTo(pa + PI, atan2(dy, dx)), most = .62; let a = atan2(dy, dx); if (abs(bend) > most) a = pa + PI + most * Math.sign(bend); p.x = px + cos(a) * len; p.y = py + sin(a) * len; const b = bedAt(p.x) - 9; if (p.y > b) p.y = b; pa = a + PI; p.a = pa; px = p.x; py = p.y; p.g = min(1, p.g + dt * 2.4); });
    // the ribbons at the very end
    if (!s.tail.length) s.tail = Array.from({ length: 9 }, () => ({ x: px, y: py })); let qx = px, qy = py; for (const q of s.tail) { const dx = q.x - qx, dy = q.y - qy, d = hypot(dx, dy) || 1, len = 17 * s.size; q.x = qx + dx / d * len; q.y = qy + dy / d * len; qx = q.x; qy = q.y; }
    for (const w of s.waves) w.at += dt * 26; if (s.waves.length && s.waves[0].at > n + 3) s.waves.shift();
    if (s.v > 150 && s.rnd() < dt * 1.6) bit(s, 'bubble', s.x + cos(s.h) * R, s.y, 0, -20, 2.4, .25 + s.rnd() * .2, -50);
  }
  function camera(s, dt) {
    const zoom = s.state === 'finale' ? .8 : lerp(1.12, .88, lim((s.pieces.length - START) / (s.full - START), 0, 1)); s.zoom = lerp(s.zoom, zoom, min(1, dt * .8));
    const v = view(s), x = s.state === 'finale' ? s.fin.x : s.x + cos(s.h) * s.v * .42, y = s.state === 'finale' ? s.fin.y : s.y + sin(s.h) * s.v * .32;
    s.cam.x = lim(lerp(s.cam.x, x, min(1, dt * 2.2)), v.w / 2, WW - v.w / 2);
    s.cam.y = lerp(s.cam.y, lim(y, v.h / 2 - SKY + 20, bedAt(s.cam.x) + 175 - v.h / 2), min(1, dt * 2.4));
  }

  /* ---------- eating and growing ---------- */
  function eat(s, kind, x, y, was) {
    s.sinceFood = 0; s.open = .32; s.chew = CHEW; const n = s.pieces.length, end = s.pieces[n - 1], worth = WORTH[kind] || 1;
    // a bite fills up the last piece if that isn't full yet; otherwise it's a new little piece, the colour of what was eaten
    if (!was && end.fill < 1) end.fill = end.fill + worth / bitesFor(n - 1) > .99 ? 1 : end.fill + worth / bitesFor(n - 1);
    else if (n < s.full) s.pieces.push({ kind, x: end.x, y: end.y, a: end.a, g: 0, fill: was || min(1, worth / bitesFor(n)) });
    s.waves.push({ at: 0 }); sound('eat' + min(7, floor((n - START) / (s.full - START) * 8))); burstAt(s, 'spark', x, y, 5, 90, .5, .6);
    if (!was) { if (kind === 'krill') s.ate.krill++; else if (kind === 'fish' || kind === 'grump') s.ate.fish++; else s.ate.plants++; }
    drawLine(s); const stage = stageOf(s);
    if (stage > s.stage) { s.stage = stage; s.shine = 1; burstAt(s, 'spark', s.x, s.y, 16, 210, .9, 1.1); sound('grow'); if (stage < 5) word('bigger', 2); }
    else word(s.rnd() < .3 ? 'yum' : kind === 'krill' ? 'krill' : kind === 'fish' || kind === 'grump' ? 'fish' : 'plant');
    if (s.pieces.length >= s.full && s.pieces[s.pieces.length - 1].fill >= 1 && s.state === 'play') finale(s);
  }
  // is this near its mouth? Food close by is drawn in; returns true once it's eaten
  function taste(s, q, dt, r = 14, pull = 62) {
    if (s.state !== 'play' || s.chew > 0) return false; const R = headR(s), mx = s.x + cos(s.h) * R * .5, my = s.y + sin(s.h) * R * .5, dx = mx - q.x, dy = my - q.y, d = hypot(dx, dy);
    if (d < R + r) return true;
    if (d < R + r + pull) { const k = min(1, dt * (420 / max(30, d))); q.x += dx * k; q.y += dy * k; s.open = max(s.open, .12); }
    return false;
  }
  function food(s, dt) {
    const v = s.view, near = (x, y, m) => x > v.l - m && x < v.r + m && y > v.t - m && y < v.b + m; s.open = max(0, s.open - dt);
    for (const p of s.plants) if (near(p.x, p.y - 80, 200)) for (const b of p.bits) { if (b.back > 0) { b.back -= dt; continue; } const q = b.q || (b.q = {}), at = bitAt(s, p, b); if (b.pull) { q.x = lerp(q.x, at.x, dt * 2); q.y = lerp(q.y, at.y, dt * 2); } else { q.x = at.x; q.y = at.y; } const x = q.x, y = q.y; if (taste(s, q, dt, 20)) { b.back = 40; b.pull = 0; eat(s, p.kind, q.x, q.y); } else b.pull = q.x !== x || q.y !== y ? 1 : hypot(q.x - at.x, q.y - at.y) > 2 ? b.pull : 0; }
    for (const p of s.puffs) { if (p.away > 0) { p.away -= dt; if (p.away <= 0) { p.x = 500 + s.rnd() * (WW - 900); p.y = 170 + s.rnd() * (bedAt(p.x) - 330); } continue; } if (!near(p.x, p.y, 260)) continue; p.x += sin(s.t * .5 + p.ph) * 9 * dt; p.y += cos(s.t * .4 + p.ph) * 11 * dt; if (p.come) { const d = hypot(s.x - p.x, s.y - p.y); if (d > 90) { p.x += (s.x - p.x) / d * 75 * dt; p.y += (s.y - p.y) / d * 75 * dt; } p.y = min(p.y, bedAt(p.x) - 40); } if (taste(s, p, dt, 20)) { p.away = 6; p.come = 0; eat(s, 'puff', p.x, p.y); } }
    for (const w of s.swarms) {
      if (!near(w.x, w.y, 420)) { if (w.krill.length < 8 && (w.far += dt) > 12) { w.far = 0; w.krill.push({ a: s.rnd() * TAU, r: 34 + s.rnd() * 104, v: .5 + s.rnd() * .7, x: w.x, y: w.y }); } continue; }
      w.x += cos(s.t * .13 + w.ph) * 20 * dt; w.y = min(w.y + sin(s.t * .19 + w.ph) * 14 * dt, bedAt(w.x) - 120);
      for (let i = w.krill.length - 1; i >= 0; i--) { const k = w.krill[i]; k.a += k.v * dt; const tx = w.x + cos(k.a) * k.r * 1.4 + sin(s.t * 1.7 + k.r) * 8, ty = w.y + sin(k.a * 1.3) * k.r * .8 + cos(s.t * 2 + k.r) * 7, ox = k.x; k.x = lerp(k.x, tx, min(1, dt * 2.6)); k.y = lerp(k.y, ty, min(1, dt * 2.6)); if (abs(k.x - ox) > .15) k.f = k.x < ox ? -1 : 1; if (taste(s, k, dt, 8, 34)) { w.krill.splice(i, 1); eat(s, 'krill', k.x, k.y); } }
    }
    const can = s.pieces.length >= FISH_FROM;
    for (const h of s.shoals) {
      if (!near(h.x, h.y, 420)) { if (h.fish.length < 5 && (h.far = (h.far || 0) + dt) > 14) { h.far = 0; h.fish.push({ ox: s.rnd() * 120 - 60, oy: s.rnd() * 80 - 40, x: h.x, y: h.y, face: 1 }); } continue; }
      const d = hypot(s.x - h.x, s.y - h.y), run = d < 230; h.h += sin(s.t * .4 + h.ph) * .5 * dt; if (run) h.h += turnTo(h.h, atan2(h.y - s.y, h.x - s.x)) * dt * 1.6; if (h.y < 190) h.h += turnTo(h.h, .5) * dt * 2; if (h.y > bedAt(h.x) - 190) h.h += turnTo(h.h, -PI / 2) * dt * 2; if (h.x > WW - 500) h.h += turnTo(h.h, PI) * dt * 2; if (h.x < 800) h.h += turnTo(h.h, 0) * dt * 2;
      const sp = run ? (can ? 118 : 170) : 62; h.x += cos(h.h) * sp * dt; h.y += sin(h.h) * sp * .6 * dt;
      for (let i = h.fish.length - 1; i >= 0; i--) { const f = h.fish[i], tx = h.x + f.ox + sin(s.t * 1.1 + i) * 12, ty = h.y + f.oy + cos(s.t * 1.3 + i * 2) * 10, ox = f.x; f.x = lerp(f.x, tx, min(1, dt * 2)); f.y = lerp(f.y, ty, min(1, dt * 2)); if (abs(f.x - ox) > .2) f.face = f.x < ox ? -1 : 1; if (can && taste(s, f, dt, 18)) { h.fish.splice(i, 1); eat(s, 'fish', f.x, f.y); } }
    }
    for (let i = s.loose.length - 1; i >= 0; i--) { const p = s.loose[i]; p.t += dt; p.x += p.vx * dt; p.y = min(p.y + p.vy * dt, bedAt(p.x) - 20); p.vx *= 1 - dt * 1.7; p.vy *= 1 - dt * 1.7; p.y += sin(s.t * 2 + p.a) * 7 * dt; if (p.t > .9 && taste(s, p, dt, 22)) { s.loose.splice(i, 1); eat(s, p.kind, p.x, p.y, p.fill); } else if (p.t > 30) s.loose.splice(i, 1); }
  }
  const swayAt = (s, ph, u, amp) => amp * u ** 1.5 * sin(s.t * .9 + ph + u * 2.1);
  const bitAt = (s, p, b) => ({ x: p.x + b.dx * p.s + swayAt(s, p.ph, min(1, -b.dy / 170), 15), y: p.y + b.dy * p.s });
  // nothing eaten for a while: sparkles lead the way to the nearest food, then a few puffs come over by themselves
  function help(s, dt) {
    if (s.sinceFood < 8) { s.guide = null; return; }
    if ((s.hintAt = (s.hintAt || 0) - dt) <= 0) {
      s.hintAt = .9; let best = null, d = 1e9; const see = (x, y) => { const q = hypot(x - s.x, (y - s.y) * 1.2); if (q < d) { d = q; best = { x, y }; } };
      for (const w of s.swarms) if (w.krill.length) see(w.x, w.y); for (const p of s.puffs) if (!(p.away > 0)) see(p.x, p.y); for (const p of s.plants) { const b = p.bits.find(q => !(q.back > 0)); if (b) { const q = bitAt(s, p, b); see(q.x, q.y); } }
      s.guide = best;
      if (best) { const n = 5, L = min(d, 430); for (let i = 1; i <= n; i++) { const u = (.25 + .75 * i / n) * L / d; later(i * 90, () => bit(s, 'guide', lerp(s.x, best.x, u), lerp(s.y, best.y, u), 0, 0, 1, .9)); } }
      if (s.sinceFood > 15) { const c = s.puffs.filter(p => p.come).length; if (c < 3) { const p = s.puffs.find(q => !q.come && hypot(q.x - s.x, q.y - s.y) > 1100) || s.puffs[0], a = s.h + (s.rnd() - .5) * 2; p.away = 0; p.come = 1; p.x = lim(s.x + cos(a) * 560, 400, WW - 200); p.y = lim(s.y + sin(a) * 380, 120, bedAt(p.x) - 60); } word('eat', 2); }
    }
  }

  /* ---------- the ones to swim away from ---------- */
  const spawnAt = s => { for (let i = 0; i < 12; i++) { const side = s.rnd() < .5 ? -1 : 1, x = s.x + side * (s.view.w / 2 + 130), y = lim(s.y + (s.rnd() - .5) * 420, 210, bedAt(x) - 130); if (x > 500 && x < WW - 300 && bedAt(x) > 420) return { x, y }; } return null; };
  function send(s, kind) {
    const at = spawnAt(s); if (!at) return null; const b = { kind, ...at, h: atan2(s.y - at.y, s.x - at.x), v: 60, state: 'roam', t: 0, face: 1, ph: s.rnd() * 9 };
    if (kind === 'grump') { const n = s.pieces.length, big = s.rnd() < .5 || !s.sentBig; s.sentBig = big; b.need = big ? min(s.full - 2, n + 3 + floor(s.rnd() * 4)) : max(4, n - 2 - floor(s.rnd() * 4)); b.r = 27 * (.82 + .62 * (b.need - START) / (s.full - START)) * 1.25; }
    else b.r = s.level === 1 ? 38 : 42;
    s.biters.push(b); return b;
  }
  function dangers(s, dt) {
    const real = s.biters.filter(b => b.kind !== 'grump').length, most = s.level === 1 ? 1 : s.level === 2 ? 2 : 1, kinds = ['burr', 'saw', 'trap'];
    if (real < most && (s.nextBiter -= dt) < 0) { s.nextBiter = s.level === 1 ? 24 + s.rnd() * 14 : 15 + s.rnd() * 10; if (s.sinceTouch < 4) send(s, kinds[(s.turnB = (s.turnB ?? floor(s.rnd() * 3)) + 1) % 3]); }
    if (s.level === 3 && s.biters.length - real < 2 && (s.nextGrump -= dt) < 0) { s.nextGrump = 9 + s.rnd() * 7; send(s, 'grump'); }
    if (s.level > 1) { if (!s.diver && (s.nextDiver -= dt) < 0 && s.sinceTouch < 4) diver(s); if (s.diver) dive(s, dt); }
    const top = SPEED * (s.level === 1 ? .56 : s.level === 2 ? .64 : .66);
    for (const b of s.biters) {
      b.t += dt; let n = s, d = hypot(s.x - b.x, s.y - b.y) - headR(s) * .5; const big = b.kind !== 'grump' || s.pieces.length < b.need; if (big) for (let i = 2; i < s.pieces.length; i += 2) { const p = s.pieces[i], q = hypot(p.x - b.x, p.y - b.y); if (q < d) { d = q; n = p; } } const dx = n.x - b.x, dy = n.y - b.y, prey = b.kind === 'grump' && s.pieces.length >= b.need, go = (a, v, k) => { b.h += lim(turnTo(b.h, a), -k * dt, k * dt); b.v = lerp(b.v, v, min(1, dt * 3)); };
      if (prey) {   // smaller than they are now: it paddles off, slowly enough to be caught
        b.state = 'prey'; go(d < 330 ? atan2(-dy, -dx) : b.h + sin(s.t + b.ph) * .5, d < 330 ? 120 : 50, 2.4);
        if (taste(s, b, 0, b.r * .7)) { b.gone = 1; eat(s, 'grump', b.x, b.y); word('yum', 2); continue; }
      } else if (b.state === 'roam' || b.state === 'prey') { b.state = 'roam'; go(d > 260 ? atan2(dy, dx) + .5 * sin(s.t * .8 + b.ph) : b.h, 88, 1.6); if (d < 300 && !s.safe && s.sinceTouch < 5 && !hiding(s) && !s.biters.some(q => q !== b && (q.state === 'wind' || q.state === 'chase'))) { b.state = 'wind'; b.t = 0; word('away', 3); sound('warn'); } else if (b.t > 26) { b.state = 'leave'; b.t = 0; } }
      else if (b.state === 'wind') { go(atan2(dy, dx), -34, 5); if (b.t > WINDUP) { b.state = 'chase'; b.t = 0; } }
      else if (b.state === 'chase') { go(atan2(dy, dx), top, 2.3); if (hiding(s) && !hiding(s, b.x, b.y) || s.safe) { b.state = 'lost'; b.t = 0; } else if (b.t > (s.level === 1 ? 3.6 : 4.8)) { b.state = 'tired'; b.t = 0; for (let i = 0; i < 4; i++) bit(s, 'bubble', b.x, b.y - 20, (s.rnd() - .5) * 60, -30, 2, .5, -40); } else if (d < b.r * .75 + 12 * s.size) bite(s, b, n); }
      else if (b.state === 'lost') { go(b.h + sin(b.t * 5) * 2, 10, 3); if (b.t > 1.8) { b.state = 'leave'; b.t = 0; } }
      else if (b.state === 'tired') { go(b.h, 18, 1); if (b.t > 2) { b.state = 'leave'; b.t = 0; } }
      else if (b.state === 'leave') { go(atan2(-dy * .4, -dx), 120, 2); if (d > s.view.w * .8 || b.t > 14) b.gone = 1; }
      if (b.y < 130) b.h += turnTo(b.h, cos(b.h) > 0 ? .4 : PI - .4) * dt * 3;
      b.x += cos(b.h) * b.v * dt; b.y = min(b.y + sin(b.h) * b.v * dt, bedAt(b.x) - b.r); if (abs(cos(b.h)) > .2) b.face = cos(b.h) < 0 ? -1 : 1;
      if (b.state !== 'chase' && d > 2600) b.gone = 1;
    }
    if (s.biters.some(b => b.gone)) s.biters = s.biters.filter(b => !b.gone);
  }
  // a soft bump: two or three pieces float off, and can be eaten back. Never smaller than at the start
  function bite(s, b, where = s) {
    const a = atan2(where.y - b.y, where.x - b.x), n = min(s.pieces.length - START, s.level === 1 ? 2 : 3); s.safe = SAFE; s.ouch = 1.1; s.v = 330; if (where === s) s.h = a; s.goal = null; sound('bump'); word('ouch', 3); burstAt(s, 'bubble', where.x, where.y, 9, 130, .55, 1.3, -60);
    for (let i = 0; i < n; i++) { const p = s.pieces.pop(), q = a + PI / 2 * (i % 2 ? 1 : -1) + (s.rnd() - .5); s.loose.push({ kind: p.kind, fill: p.fill, x: p.x, y: p.y, vx: cos(q) * 150, vy: sin(q) * 120 - 20, t: 0, a: s.rnd() * 6 }); }
    s.stage = min(s.stage, stageOf(s)); drawLine(s); if (b.state) { b.state = 'leave'; b.t = 0; b.h = a + PI; } s.bites = (s.bites || 0) + 1;
  }
  // the otter and the osprey: a shadow first, over where they are, then down to that place (so swimming on is enough)
  function diver(s) { const depth = bedAt(s.x); if (s.y > 760 || depth < 380 || hiding(s)) { s.nextDiver = 3; return; } const bird = s.y < 330 && (s.lastDiver !== 'osprey' || s.rnd() < .5); s.lastDiver = bird ? 'osprey' : 'otter'; s.nextDiver = 24 + s.rnd() * 14; s.diver = { kind: s.lastDiver, t: 0, x: s.x, to: 0, dir: s.rnd() < .5 ? -1 : 1, y: -60 }; word('away', 3); sound('warn'); }
  const SHADOW = 1.9;
  function dive(s, dt) {
    const d = s.diver, was = d.t; d.t += dt; const bird = d.kind === 'osprey', long = bird ? 1.5 : 2.7;
    if (d.t < SHADOW * .75) { d.x = lerp(d.x, s.x, dt * 1.5); d.to = lim(s.y, 130, bird ? 250 : 640); return; }
    if (d.t < SHADOW) return;
    if (was < SHADOW) { sound('splash'); burstAt(s, 'bubble', d.x - (bird ? 0 : d.dir * 260), 20, 14, 170, .7, 1.6, -40); }
    const u = (d.t - SHADOW) / long; if (u >= 1) { s.diver = null; return; }
    if (bird) { d.px = d.x; d.y = -140 + (d.to + 140) * sin(min(1, u * 1.15) * PI) ** .8; d.a = 0; } else { const q = u * 2 - 1; d.px = d.x + d.dir * q * 330; d.y = -70 + (d.to + 70) * (1 - q * q); d.a = atan2(-2 * q * (d.to + 70), 330); }
    if (d.y > 20 && s.rnd() < dt * 26) bit(s, 'bubble', d.px + (s.rnd() - .5) * 40, d.y, 0, -20, 1.3, .3 + s.rnd() * .4, -70);
    const hit = s.safe ? null : [s, ...s.pieces].find(p => hypot(p.x - d.px, p.y - d.y) < (p === s ? headR(s) : 12) + (bird ? 46 : 42)); if (hit) bite(s, { x: d.px, y: d.y }, hit);
  }

  /* ---------- company, and the ending ---------- */
  function company(s, dt) { for (const j of s.jellies) { j.x += sin(s.t * .1 + j.ph) * 8 * dt; j.y += (sin(s.t * 1.5 + j.ph) * 16 + sin(s.t * .13 + j.ph) * 8) * dt; } }
  function finale(s) {
    const big = s.pieces.length >= s.full; s.state = 'finale'; s.finT = 0; s.grown = big; s.steer = s.goal = null; s.diver = null; s.safe = 0; s.biters.forEach(b => { b.state = 'leave'; });
    const depth = bedAt(s.x); s.fin = { x: lim(s.x + cos(s.h) * 120, 900, WW - 900), y: 0 }; s.fin.y = lim(s.y, 330, max(340, min(depth, bedAt(s.fin.x)) - 330));
    s.party = Array.from({ length: 34 }, (_, i) => ({ a: i / 34 * TAU * 2, r: 300 + (i % 3) * 52, kind: i % 3, x: s.fin.x + cos(i * 2.4) * 1100, y: s.fin.y + sin(i * 2.4) * 800 })); word('done', 3); sound('grow'); drawLine(s);
  }
  function party(s, dt) {
    s.finT += dt; const T = s.finT; s.biters = s.biters.filter(b => { b.x += (b.x < s.x ? -1 : 1) * 260 * dt; return abs(b.x - s.x) < 1500; });
    for (const f of s.party) { f.a += dt * (1.25 - (f.r - 300) * .002); const out = T > 7.4 ? (T - 7.4) * 260 : 0, k = min(1, dt * 2.6), x = s.fin.x + cos(f.a) * (f.r * 1.45 + out), y = s.fin.y + sin(f.a) * (f.r * .9 + out); f.h = atan2(y - f.y, x - f.x); f.x = lerp(f.x, x, k); f.y = lerp(f.y, y, k); }
    if ((s.popAt = (s.popAt ?? .5) - dt) < 0 && T < 7.2) { s.popAt = .5; const a = s.rnd() * TAU, q = 120 + s.rnd() * 260; burstAt(s, 'spark', s.fin.x + cos(a) * q * 1.3, s.fin.y + sin(a) * q * .8, 9, 130, .8, 1.2); burstAt(s, 'bubble', s.fin.x + cos(a) * q, s.fin.y + 200, 3, 60, .6, 2, -90); if (s.rnd() < .5) sound('eat' + floor(s.rnd() * 8)); }
    s.shine = max(s.shine || 0, .6);
    if (T > 7.6) { const veil = s.wrap.querySelector('.swimmerVeil').style; veil.visibility = ''; veil.opacity = 1; }
    if (T > 8.7) { const o = s.o, r = { tries: 1, size: s.pieces.length, full: s.grown, ate: s.ate }; s.state = 'over'; stop(); o.onDone(r); }
  }

  /* ---------- drawing ---------- */
  let G = null, V = null, K = 1;   // the canvas, what's in view, and dots to a unit, while drawing
  const put = (p, x, y, a = 0, sx = 1, sy = sx, al = 1) => { if (al <= .01 || (p.glow && st.plain)) return; const c = cos(a) * K, q = sin(a) * K; G.globalAlpha = al; G.setTransform(c * sx, q * sx, -q * sy, c * sy, (x - V.l) * K, (y - V.t) * K); G.drawImage(p.c, -p.ax, -p.ay, p.w, p.h); };
  const add = on => { G.globalCompositeOperation = on ? 'lighter' : 'source-over'; };
  const seen = (x, y, m) => x > V.l - m && x < V.r + m && y > V.t - m && y < V.b + m;
  // a picture standing on the bed, leaning with the water: cut across into strips, each leaning a bit more than the one below
  function lean(p, x, y, size, f, ph, amp, strips, al = 1) {
    const H = p.ay, res = p.c.height / p.h; G.globalAlpha = al; let o0 = 0;
    for (let i = 0; i < strips; i++) { const u0 = i / strips, u1 = (i + 1) / strips, o1 = swayAt(st, ph, u1, amp), y0 = -H * u0, y1 = -H * u1, c = (o1 - o0) / ((y1 - y0) * size), sy = p.ay + y1, sh = (y0 - y1) + (i ? 1 : p.h - p.ay); G.setTransform(f * size * K, 0, c * size * K, size * K, (x + o0 - c * y0 * size - V.l) * K, (y - V.t) * K); G.drawImage(p.c, 0, sy * res, p.c.width, sh * res, -p.ax, y1, p.w, sh); o0 = o1; }
  }
  function things(s, which, inKelp) {
    const a = max(0, floor((V.l - 260) / GW)), b = min(s.buckets.length - 1, floor((V.r + 260) / GW));
    for (let i = a; i <= b; i++) for (const q of s.buckets[i][which]) { const w = q.p.w * q.s / 2, h = q.p.h * q.s; if (q.x + w < V.l - 40 || q.x - w > V.r + 40 || q.y - h > V.b || q.y + 30 < V.t) continue; const al = q.hide && inKelp ? .42 : 1; if (q.sway) lean(q.p, q.x, q.y, q.s, q.f, q.ph, q.sway === 3 ? 46 : 11, q.sway === 3 ? 5 : 3, al); else put(q.p, q.x, q.y, 0, q.s * q.f, q.s); if (q.lit) { put(art.glow.aqua, q.x, q.y - 120 * q.s, 0, 1.3 * q.s, 1.3 * q.s, .3 + .14 * sin(s.t * 1.3 + q.ph)); } }
  }
  function drawLayer(s, L) { G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; const w = V.w, h = V.h, lx = s.cam.x * L.p - w / 2 + EDGE, ly = s.cam.y * L.p - h / 2 + L.top, r = L.res, x0 = max(0, lx), y0 = max(0, ly), x1 = min(L.c.width / r, lx + w), y1 = min(L.c.height / r, ly + h); if (x1 > x0 && y1 > y0) G.drawImage(L.c, x0 * r, y0 * r, (x1 - x0) * r, (y1 - y0) * r, (x0 - lx) * K, (y0 - ly) * K, (x1 - x0) * K, (y1 - y0) * K); }

  function draw(s) {
    V = view(s); G = s.g; K = V.k * s.quality; const t = s.t, W = s.cv.width, H = s.cv.height, flat = () => { G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; };
    flat(); G.imageSmoothingEnabled = true;
    // water, hills far off and light: all soft, so they're put together at half size and laid down in one go
    const B = s.behind || (s.behind = canvas(2, 2)), sharp = K; if (B.width !== ceil(W / 2) || B.height !== ceil(H / 2)) { B.width = ceil(W / 2); B.height = ceil(H / 2); s.behindG = B.getContext('2d', { alpha: false }); }
    G = s.behindG; K /= 2; flat();
    { const w = s.water, kx = (w.width - 1) / WW, ky = (w.height - 1) / 4300, y0 = max(-14, V.t), sh = (V.b - y0) * ky; G.drawImage(w, .5 + V.l * kx, .5 + max(0, y0) * ky, V.w * kx, min(sh, w.height - 1 - y0 * ky), 0, (y0 - V.t) * K, B.width, (V.b - y0) * K + 1); }
    drawLayer(s, s.far);
    if (V.r > 6200) whale(s);
    drawLayer(s, s.mid);
    if (V.t < 1500 && !s.plain) beams(s);
    G = s.g; K = sharp; flat(); G.drawImage(B, 0, 0, W, H);
    if (V.t < 30) sky(s);
    // the seabed's own things
    things(s, 'back'); for (const c of s.caves) if (seen(c.x, c.y - 150, 340)) put(c.back, c.x, c.y);
    for (const j of s.jellies) if (seen(j.x, j.y, 200)) { const p = sin(t * 1.5 + j.ph), [bell2, arms] = art.jelly[j.kind]; lean(arms, j.x, j.y + 16 * j.s, j.s, 1, j.ph, 0, 1, .8); put(bell2, j.x, j.y, .06 * p, j.s * (1 + .07 * p), j.s * (1 - .09 * p)); }
    G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1;
    for (let i = max(0, floor(V.l / GW)); i <= min(WW / GW - 1, floor(V.r / GW)); i++) { const p = s.ground[i]; if (!p) { if (s.jobs.length) s.ground[i] = paintGround(i); continue; } if (p.y > V.b) continue; const x = (p.x - V.l) * K, y = (p.y - V.t) * K, w = GW * K + 1, h = p.h * K; G.drawImage(p.c, x, y, w, h); if (y + h < H) G.drawImage(p.c, 0, p.c.height - 2, p.c.width, 1, x, y + h - 1, w, H - y - h + 2); }
    caustics(s);
    for (const p of s.plants) if (seen(p.x, p.y - 90, 190)) { lean(art.plant[p.kind][0], p.x, p.y, p.s, 1, p.ph, 15, 3); for (const b of p.bits) { const k = b.back > 0 ? max(0, 1 - b.back / 3) : 1; if (k <= 0) continue; const q = b.back > 0 || !b.q ? bitAt(s, p, b) : b.q, w = 1 + .05 * sin(t * 2.4 + b.dx); if (p.kind !== 'leaf') put(art.glow[p.kind === 'bulb' ? 'aqua' : 'pink'], q.x, q.y, 0, .62, .62, .5 * k); put(art.food[p.kind], q.x - (p.kind === 'leaf' ? cos(b.a) * 22 : 0), q.y - (p.kind === 'leaf' ? sin(b.a) * 22 : 0), p.kind === 'leaf' ? b.a + .08 * sin(t * 1.6 + b.dx) : .12 * sin(t * 1.3 + b.dx), w * k * p.s); } }
    // food, and who else is about
    for (const p of s.puffs) if (!(p.away > 0) && seen(p.x, p.y, 60)) { put(art.glow.pink, p.x, p.y, 0, .75, .75, .45); put(art.food.puff, p.x, p.y, sin(t * .6 + p.ph) * .4, 1 + .05 * sin(t * 2 + p.ph)); }
    for (const w of s.swarms) if (seen(w.x, w.y, 220)) { put(art.glow.warm, w.x, w.y, 0, 2.4, 1.7, .3); for (const k of w.krill) put(art.food.krill[floor(t * 9 + k.r) & 1], k.x, k.y, sin(t * 3 + k.r) * .2, (k.f || 1) * .86, .86); }
    const can = s.pieces.length >= FISH_FROM; for (const h of s.shoals) if (seen(h.x, h.y, 260)) for (const f of h.fish) { if (can) put(art.glow.white, f.x, f.y, 0, .62, .5, .45); put(art.fish[h.kind], f.x, f.y, sin(t * 7 + f.ox) * .06, f.face * .9, .9); }
    for (const p of s.loose) { const k = p.t > 27 ? (30 - p.t) / 3 : 1; put(art.glow.warm, p.x, p.y, 0, .8, .8, .7 * k); put(art.bead[p.kind][1], p.x, p.y, p.a + t, .8, .8, k); put(art.bead[p.kind][1], p.x, p.y, p.a + t + PI, .8, .8, k); put(art.bead[p.kind][0], p.x, p.y, 0, .95, .95, k); }
    for (const b of s.biters) if (seen(b.x, b.y, 200)) drawBiter(s, b);
    if (s.party) for (const f of s.party) { const l = cos(f.h || 0) < 0; put(art.fish[f.kind], f.x, f.y, l ? (f.h || 0) + PI : f.h || 0, l ? -1 : 1, 1); }
    drawSwimmer(s);
    if (s.diver) drawDiver(s);
    const inKelp = s.kelp.some(k => abs(k.x - s.x) < k.w + 90);
    for (const c of s.caves) if (seen(c.x, c.y - 150, 340)) put(c.front, c.x, c.y, 0, 1, 1, abs(c.x - s.x) < 300 && s.y > c.y - 330 ? .82 : 1);
    things(s, 'front', inKelp);
    // bubbles, sparkles and drifting specks
    for (const b of s.bits) { const u = b.t / b.life, al = b.kind === 'bubble' ? min(1, (1 - u) * 2) : sin(PI * min(1, u * 1.02)); if (b.kind === 'guide') { put(art.glow.warm, b.x, b.y, 0, .8, .8, al); put(art.spark, b.x, b.y, b.t * 2, b.size * al, b.size * al, al); } else put(art[b.kind], b.x, b.y, b.kind === 'spark' ? b.a + b.t * 3 : 0, b.size * (b.kind === 'spark' ? 1 - u * .6 : 1), undefined, al); }
    const deep = ease((s.cam.y - 2100) / 900), wrapW = V.w + 80, wrapH = V.h + 80; for (const m of s.motes) { const x = V.l - 40 + (((m.x + t * 9 - s.cam.x * m.d * .7) % wrapW) + wrapW) % wrapW, y = V.t - 40 + (((m.y + sin(t * .5 + m.ph) * 20 - s.cam.y * m.d * .7) % wrapH) + wrapH) % wrapH; if (y < 20 || y > bedAt(x)) continue; if (deep > .05 && m.s > .8) put(art.glow.aqua, x, y, 0, .32, .32, deep * (.55 + .4 * sin(t * 1.7 + m.ph))); put(art.mote, x, y, 0, m.s, m.s, .34 + .22 * sin(t + m.ph)); }
    if (V.r > WW - 700) current(s);
    flat();
  }
  function beams(s) { const k = 1 - ease(V.t / 1500); for (let i = floor((V.l * .8 - 600) / 560); i * 560 < V.l * .8 + V.w + 300; i++) { const x = i * 560 + V.l * .2 + sin(i * 7.3) * 90, w = .8 + .5 * sin(i * 3.1), al = k * (.72 + .28 * sin(s.t * .35 + i * 2)); put(art.beam, x, -10, -.2 + .03 * sin(s.t * .2 + i), 1.1 + w * .6, 2.1, al); } }
  function sky(s) {
    const t = s.t, y0 = (0 - V.t) * K, W = s.cv.width; G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1;
    if (!s.skyPic) s.skyPic = skyPic(); const p = s.skyPic, x = V.l * .12; G.save(); G.beginPath(); G.moveTo(0, -5); G.lineTo(W, -5);
    const wave = X => 7 * sin(X / 95 + t * 1.1) + 4 * sin(X / 41 - t * 1.5), pts = []; for (let X = V.r + 30; X > V.l - 30; X -= 30) pts.push([(X - V.l) * K, y0 + wave(X) * K]); for (const q of pts) G.lineTo(...q); G.closePath(); G.clip();
    G.drawImage(p.c, -(x % (p.w / 2)) * K, y0 - (SKY + 40) * K, p.w * K, p.h * K); G.restore();
    const line = (w, c, dy) => { G.strokeStyle = c; G.lineWidth = w * K; G.beginPath(); for (const [a, b] of pts) G.lineTo(a, b + dy * K); G.stroke(); }; line(26, 'rgba(255,255,255,.22)', 14); line(7, 'rgba(255,255,255,.92)', 1);
  }
  const skyPic = () => pic(4200, SKY + 70, g => { g.fillStyle = down(g, 0, SKY + 40, '#9fdcf6', '#d5f1f4', '#fff3d6'); g.fillRect(0, 0, 4200, 400); for (const o of [0, 2100]) { const s = g.createRadialGradient(o + 820, 70, 8, o + 820, 70, 150); s.addColorStop(0, '#fffbe0'); s.addColorStop(.26, '#fff0ae'); s.addColorStop(.3, 'rgba(255,240,180,.5)'); s.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = s; g.fillRect(o + 660, -90, 320, 320); for (const [x, y, z] of [[260, 80, 1], [1180, 60, 1.25], [1640, 110, .8], [560, 140, .6]]) for (const [a, b, r] of [[0, 0, 34], [38, 8, 27], [-38, 9, 25], [66, 16, 16], [-64, 17, 15]]) circle(g, o + x + a * z, y + b * z, r * z, 'rgba(255,255,255,.92)'); for (const [c, h, q] of [['#b9e0c6', 46, 300], ['#9ad2b4', 28, 210]]) { g.fillStyle = c; g.beginPath(); g.moveTo(o, 400); for (let x = 0; x <= 2100; x += 30) g.lineTo(o + x, SKY + 40 - h * (.5 + .5 * sin(x / 2100 * TAU * round(2100 / q / 2)) * sin(x / 2100 * TAU * 2)) - 8); g.lineTo(o + 2100, 400); g.fill(); } } }, 0, 0, .8);
  // the net of light moving over the sand where the sun reaches
  function caustics(s) { if (V.t > 1700 || s.plain) return; add(1); G.setTransform(1, 0, 0, 1, 0, 0); const n = 64, t = s.t; for (let x = floor(V.l / n) * n; x < V.r; x += n) { const y = bedAt(x + n / 2), k = (1 - ease((y - 500) / 1500)) * .55; if (k < .02 || y > V.b + 40) continue; const a = bedAt(x), b = bedAt(x + n), h = 200; for (const [sp, o] of [[13, 0], [-9, 90]]) { const u = ((x + t * sp + o) % 256 + 256) % 256, w = min(n, 256 - u); G.globalAlpha = k * (.62 + .2 * sin(t + o)); G.setTransform(K, (b - a) / n * K, 0, K, (x - V.l) * K, (a + 8 - V.t) * K); G.drawImage(art.ripple, u, (o + 20) % 60, w, 190, 0, 0, w, h * .5); if (w < n) G.drawImage(art.ripple, 0, (o + 20) % 60, n - w, 190, w, 0, n - w, h * .5); } } add(0); }
  function whale(s) { const x = 8300 + 1500 * sin(s.t * .025), p = .45, sx = s.cam.x + (x - s.cam.x) * p, sy = s.cam.y + (1250 - s.cam.y) * p, f = cos(s.t * .025) > 0 ? 1 : -1; if (seen(sx, sy, 420)) put(art.whale, sx, sy + sin(s.t * .5) * 12, .04 * sin(s.t * .4) * f, f * .9, .9, .2); }
  function current(s) { for (let i = 0; i < 12; i++) { const u = ((s.t * .35 + i * .37) % 1 + 1) % 1, x = WW - 20 - u * 420, y = V.t + ((i * 173) % 800) / 800 * V.h + sin(u * 5 + i) * 16; put(art.soft, x, y, 0, .9, .035, .55 * sin(u * PI)); } }

  function drawBiter(s, b) {
    const t = s.t, grump = b.kind === 'grump', wind = b.state === 'wind', mad = wind || b.state === 'chase', set = grump ? art.grump : art.biter[b.kind], face = b.state === 'prey' ? 2 : mad ? (b.state === 'chase' && sin(t * 11) > .2 ? 0 : 1) : grump ? 0 : b.state === 'tired' || b.state === 'lost' ? 2 : 0;
    const k = b.r / (grump ? art.grumpSize : art.biterSize[b.kind]) * 1.12, puffed = wind ? 1 + .22 * ease(b.t / WINDUP) + .035 * sin(t * 34) : 1, tilt = b.face > 0 ? b.h : turnTo(PI, b.h), shake = wind ? sin(t * 40) * 2.5 : 0;
    if (mad) { const q = wind ? ease(b.t / WINDUP) : .8; put(art.glow.red, b.x, b.y, 0, 1.9 * k * puffed, undefined, .6 * q); } else if (b.state === 'prey') put(art.glow.white, b.x, b.y, 0, 1.6 * k, undefined, .5);
    put(set[face], b.x + shake, b.y + sin(t * 3 + b.ph) * 3, lim(tilt, -.7, .7) + .05 * sin(t * (mad ? 14 : 5) + b.ph), b.face * k * puffed, k * puffed * (1 + .03 * sin(t * 6)));
  }
  function drawDiver(s) {
    const d = s.diver, bird = d.kind === 'osprey', t = s.t;
    if (d.t < SHADOW) { const u = ease(d.t / SHADOW), x = bird ? d.x : d.x - d.dir * 330 * u; put(art.shade, x, 55 + (bird ? 60 : 0), 0, 1 + u * .9, .3 + u * .25, .35 + .5 * u); for (let i = 0; i < 3; i++) { const q = (d.t * 1.1 + i / 3) % 1; put(art.soft, x, 16, 0, .4 + q * 1.6, .1, (1 - q) * .8); } if (bird) put(art.birdAbove, d.x + (1 - u) * 420 * d.dir, -108 - 40 * (1 - u), .05 * sin(t * 4), 1, 1 - .3 * sin(t * 5), 1); else put(art.otter[floor(t * 6) & 1], x, -2, 0, d.dir * .9, .9); return; }
    if (bird) put(art.osprey, d.px, d.y, 0, 1, 1); else put(art.otter[floor(t * 9) & 1], d.px, d.y, d.dir > 0 ? d.a : -d.a, d.dir);
  }

  /* ---------- the swimmer ---------- */
  function drawSwimmer(s) {
    const t = s.t, n = s.pieces.length, size = s.size, R = headR(s), stage = s.stage, h = s.h, glow = ease((s.cam.y - 1900) / 900), wig = 3 + min(6, s.v * .02); s.shine = max(0, (s.shine || 0) - .012);
    // where each piece is drawn: a wave runs down the body as it swims, and a lump as it swallows
    const at = s.pieces.map((p, i) => { const u = i / n, w = sin(t * 5.2 - i * .5) * wig * size * (.25 + u), a = p.a; let r = widthOf(n, i, size) * (.35 + .65 * p.g) * (.6 + .4 * p.fill); let lump = 0; for (const q of s.waves) lump = max(lump, Math.exp(-((i - q.at) ** 2) / 2.2)); r *= 1 + .34 * lump; return { x: p.x - sin(a) * w, y: p.y + cos(a) * w, a, r, p }; }), end = at[n - 1];
    put(art.glow.warm, s.x, s.y, 0, 2.2 * size, undefined, .16 + .3 * glow); if (stage >= 3) for (let i = 2; i < n; i += 4) put(art.glow.warm, at[i].x, at[i].y, 0, 1.15 * size, undefined, .12 + .35 * glow + .06 * sin(t * 2.5 - i * .6));
    if (stage >= 5) ribbons(s, end);
    // tail fan
    if (stage >= 2) { const k = (stage >= 4 ? .92 : .62) * size, f = .16 * sin(t * 5.2 - n * .5 - .6); put(art.tail, end.x, end.y, end.a + PI + f, k, k * (.9 + .12 * sin(t * 2.6)), .95); }
    else put(art.ear, end.x, end.y, end.a + PI + .2 * sin(t * 6), .6 * size, .7 * size, .95);
    // a smooth skin under the pieces joins them up
    const skin = (grow, col) => { G.setTransform(K, 0, 0, K, -V.l * K, -V.t * K); G.globalAlpha = 1; G.fillStyle = col; G.beginPath(); const L = [], Q = []; L.push([s.x - sin(h) * R * .62, s.y + cos(h) * R * .62]); Q.push([s.x + sin(h) * R * .62, s.y - cos(h) * R * .62]); for (const q of at) { const r = q.r * .84 + grow; L.push([q.x - sin(q.a) * r, q.y + cos(q.a) * r]); Q.push([q.x + sin(q.a) * r, q.y - cos(q.a) * r]); } const all = L.concat([[end.x - cos(end.a) * end.r, end.y - sin(end.a) * end.r]], Q.reverse()); G.moveTo((all[0][0] + all[1][0]) / 2, (all[0][1] + all[1][1]) / 2); for (let i = 1; i <= all.length; i++) { const a = all[i % all.length], b = all[(i + 1) % all.length]; G.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } G.fill(); };
    // what's at the sides goes underneath
    const flap = (i, q) => .22 * sin(t * 4.4 - i * .55) * q, sides = (q, p, k, back, al = 1) => { for (const e of [1, -1]) put(p, q.x + cos(q.a + e * PI / 2) * q.r * .55, q.y + sin(q.a + e * PI / 2) * q.r * .55, q.a + e * (PI / 2 + back + flap(at.indexOf(q), 1)), k, k * e, al); };
    for (let i = n - 1; i >= 0; i--) sides(at[i], art.bead[at[i].p.kind][1], at[i].r / 21 * (stage >= 4 ? 1.12 : .96), .62);
    if (stage >= 4) sides(at[min(7, n - 1)], art.fin, .72 * size, .7, .94); if (stage >= 1) sides(at[1], stage >= 4 ? art.wing : art.fin, (stage >= 5 ? .95 : stage >= 4 ? .8 : stage >= 2 ? .74 : .55) * size, .62, .95);
    skin(3.2 * size, '#f2937c'); skin(0, '#ffcfae');
    for (let i = n - 1; i >= 0; i--) { const q = at[i], k = q.r / 21, lit = q.p.kind === 'krill' || q.p.kind === 'bulb'; if (lit) put(art.glow[q.p.kind === 'bulb' ? 'aqua' : 'warm'], q.x, q.y, 0, k * .8, undefined, .25 + .4 * glow + .1 * sin(t * 3 + i)); put(art.bead[q.p.kind][0], q.x, q.y, q.a, k); if (stage >= 4) put(art.gem, q.x, q.y, q.a + i, k * .94, undefined, .95); if (s.shine > 0) { add(1); put(art.glow.white, q.x, q.y, 0, k * .6, undefined, s.shine * .55 * max(0, sin(t * 9 - i * .7))); add(0); } }
    // the head: a ball whose face looks where it's going, never upside down
    const fx = cos(h), fy = sin(h), k = R / 44, sq = 1 + .05 * sin(t * 5.2), up = -PI / 2 + fx * .22, hurt = s.ouch > 0;
    for (const e of [1, -1]) { const a = h + PI + e * (.95 + .16 * sin(t * 4.4) * 1); put(art.ear, s.x + cos(a) * R * .72, s.y + sin(a) * R * .72, a + e * .12, (stage >= 2 ? 1.05 : .8) * size, (stage >= 2 ? 1.05 : .8) * size * e); }
    if (stage >= 5) put(art.crest, s.x - fx * R * .3, s.y - R * .66, -fx * .3 + .05 * sin(t * 3), .86 * size);
    if (stage < 5 || 1) for (const e of stage >= 3 ? [1, -1] : [1]) { const x = s.x + fx * R * .15 + e * (stage >= 3 ? R * .32 : 0), y = s.y - R * .78, lit = stage >= 3; put(art.sprig, x, y, -fx * .35 + .12 * sin(t * 3.1 + e), .62 * size * e, .62 * size); if (lit) put(art.glow.warm, x + e * 14 * size, y - 27 * size, 0, .62 * size, undefined, .7 + .2 * sin(t * 3)); }
    put(art.head, s.x, s.y, 0, k * sq, k / sq);
    const cx = s.x + fx * R * .34, cy = s.y + fy * R * .26 + R * .04, wide = R * (.43 - .09 * abs(fx)), open = s.open > 0 ? 1 : 0, calm = (t * .31 % 1) > .035; put(art.muzzle, cx + fx * R * .1, cy + R * .34, 0, k * .92, k * .8);
    for (const e of [-1, 1]) { const far = 1 - .16 * max(0, -e * fx); if (hurt) put(art.wince, cx + e * wide, cy - R * .12, 0, -e * k * .98, k * .98); else put(calm ? art.eye : art.blink, cx + e * wide, cy - R * .12, 0, k * 1.06 * far, k * 1.06); put(art.cheek, cx + e * wide * 1.42, cy + R * .3, 0, k * far); }
    if (open || hurt) put(art.mouth, cx + fx * R * .1, cy + R * .4, 0, k * (hurt ? .6 : .95), k * (hurt ? .6 : .85 + .2 * sin(t * 20))); else put(art.smile, cx + fx * R * .1, cy + R * .4, 0, k);
    if (s.safe > 0) { const al = s.safe < 1.2 ? .45 + .45 * sin(t * 11) : .95; put(art.shield, s.x, s.y, 0, R * 1.75 / 104 * (1 + .03 * sin(t * 4)), undefined, al); }
  }
  // long see-through ribbons, at full size
  function ribbons(s, end) { G.setTransform(K, 0, 0, K, -V.l * K, -V.t * K); for (const [e, col] of [[-1, 'rgba(255,176,214,.72)'], [1, 'rgba(190,170,255,.72)'], [0, 'rgba(255,232,160,.8)']]) { const pts = [{ x: end.x, y: end.y }, ...s.tail], L = [], Q = []; pts.forEach((p, i) => { const a = atan2((pts[i + 1] || p).y - (pts[i - 1] || p).y, (pts[i + 1] || p).x - (pts[i - 1] || p).x), u = i / (pts.length - 1), w = (e * 20 * sin(u * 2.2) + 11 * sin(s.t * 4 - i * .75 + e) * u) * s.size, r = 8.5 * s.size * sin(PI * (.16 + .84 * u)) + .5; L.push([p.x - sin(a) * (w + r), p.y + cos(a) * (w + r)]); Q.push([p.x - sin(a) * (w - r), p.y + cos(a) * (w - r)]); }); const all = L.concat(Q.reverse()); G.globalAlpha = 1; G.fillStyle = col; G.beginPath(); G.moveTo(...all[0]); for (let i = 1; i < all.length; i++) { const a = all[i], b = all[(i + 1) % all.length]; G.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } G.fill(); } }

  // along the bottom: every piece so far, lined up, with an empty place for each one still to come
  function drawLine(s) {
    const c = s.line, n = s.full, d = min(30, (s.w * .78) / n), q = 2; c.width = n * d * q; c.height = (d + 4) * q; c.style.width = n * d + 'px'; c.style.height = d + 4 + 'px'; const g = c.getContext('2d'); g.scale(q, q);
    g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.roundRect(0, 1, n * d, d + 2, d / 2); g.fill();
    for (let i = 0; i < n; i++) { const x = (i + .5) * d, y = d / 2 + 2, p = s.pieces[i]; if (!p) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, d * .28, 0, TAU); g.stroke(); continue; } const r = d * (.52 + .46 * p.fill); g.drawImage(art.bead[p.kind][0].c, x - r / 2, y - r / 2, r, r); }
  }

  window.LittleSwimmer = { start, stop, pause, resume, LINES, _st: () => st, _send: kind => st && send(st, kind), _diver: kind => { const s = st; s.lastDiver = kind === 'osprey' ? 'otter' : 'osprey'; s.diver = { kind, t: 0, x: s.x, to: 0, dir: 1, y: -60 }; },
    _eat: kind => eat(st, kind, st.x, st.y), _bed: bedAt, _size: [WW, WD], _stepOnly: ms => st && move(st, ms / 1000), _step: ms => { const s = st; s.manual = true; for (let left = ms; left > 0 && st === s; left -= 16) move(s, .016); if (st === s) { while (s.jobs.length) s.jobs.shift()(); draw(s); } } };
})();
