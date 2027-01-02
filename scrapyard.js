/* Scrapyard Scramble. Two armies of robots, orange (the player) and teal (the computer), on a big map divided into territories.
   Touch a flag and the territory is yours, with any factory in it. Factories build all the time, faster the more land you hold.
   Knock down the other side's fort, or get a squad into it, and you've won.
   Three files: scrap-rules.js (maps, units, fighting, the computer's thinking; knows nothing of the screen), scrap-art.js (every
   picture) and this one (the screen, touch, sounds, the side panel, saving).

   Touch:
   - Drag the ground to look around. Tap or drag on the small map to jump there.
   - Tap a squad or vehicle and it's picked; tap where it should go: a flag, an enemy, an empty tank, a place. Or drag straight from it
     to there, and an arrow shows the order. Tap it twice for all of its kind on the screen.
   - Hold a finger on the ground and then drag: a box, and everyone in it is picked. The button with three robots picks all on the screen.
   - With nobody picked, a tap on a flag (or an enemy, or an empty tank) sends whoever's nearest and free. So tapping flags is enough.
   - Tap a factory for pictures of what it can make. The side panel has all your factories; a tap there goes to one.
   Drawing: the field's canvas is kept at the size of the art (one dot of art is one dot of canvas) and the browser scales it up in
   whole dots, so there's little to draw however big the screen. The ground is painted once, in pieces, nearest first.
   Time: the rules go in steps of ScrapRules.STEP; what's drawn slides between one step and the next.
   Saved on the tablet every so often, and when it's left, so a long battle can be carried on another day (SAVE_KEY).
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   ScrapyardScramble.start({ root, level 1-5, hint, speed, sounds, seed, mins, fresh, say(text), leave(), onDone({ won, level, flags, smashed, lost, ms, tries }) })
     mins: after this long it saves and ends, to be carried on next time (for a break in something else). leave: what the house button does.
   .pause()  .resume()  .stop()    For tests: ._st()  ._screen(x, y)  ._mini(x, y)  ._next()  ._saved() */
(() => {
  const R = () => window.ScrapRules, A = () => window.ScrapArt, { min, max, abs, floor, ceil, round, sin, cos, hypot, PI } = Math, TAU = PI * 2, TILE = 16;
  const lim = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, rnd = Math.random;
  const LINES = { start: 'Get the flags!', flag: 'Flag!', factory: 'A factory!', lostFlag: 'They took a flag!', robots: 'New robots!', tank: 'A tank!', car: 'A new car!', gun: 'A big gun!', boom: 'Boom!', smash: 'Smash!', ours: 'It\'s ours!',
    fort: 'Our fort!', bombs: 'Bombs!', bridge: 'The bridge!', fixed: 'All fixed!', attack: 'Get their fort!', won: 'We won!', lost: 'They won this time!', again: 'Try again!', carry: 'Carry on!', fresh: 'A new battle!', go: 'Go!' };
  const SAVE_KEY = 'scrapyardBattle', SAVE_SECS = 30, SIDE_INK = ['#ff9a3c', '#35d6bd'], PANEL = 108;   // PANEL: the side panel's width, in dots of art
  const TALL = { 1: 262, 2: 300, 3: 394, 4: 394, 5: 394 };   // about how many dots of art go down the screen: closer in on the easy levels, so everything's big enough for a small finger
  const FINGER = 26, DRAG_FROM = 11, HOLD_MS = 380;            // in screen pixels, and ms

  /* ---------- sounds ---------- */
  const noise = () => rnd() * 2 - 1, tone = (f, t) => sin(TAU * f * t), square = (f, t) => tone(f, t) > 0 ? 1 : -1, fade = (t, k) => Math.exp(-t * k), on = (t, k = 300) => min(1, t * k);
  // noise with the top taken off: a wave(t) that remembers the last dot, so it's made afresh for each sound
  const rumble = (soft, shape) => { let last = 0; return t => { last += (noise() - last) * soft(t); return last * shape(t); }; };
  const clank = (fs, k) => t => fs.reduce((sum, f, i) => sum + tone(f, t) * fade(t, k * (1 + i * .4)), 0) / fs.length;
  const tune = (notes, each, wave = square) => t => { const i = floor(t / each), f = notes[i]; if (!f) return 0; const into = t - i * each; return wave(f, t) * on(into, 200) * fade(into, 7) * .5; };
  const chatter = (low, high, count, seed) => { const fs = Array.from({ length: count }, (_, i) => low + (high - low) * abs(sin(seed * 7.3 + i * 2.1))); return t => { const i = floor(t / .07), f = fs[i]; if (!f) return 0; const into = t - i * .07; return (square(f * (1 + sin(into * 90) * .06), t) * .5 + tone(f * 2, t) * .5) * on(into, 300) * (into < .055 ? 1 : 0); }; };
  const SOUNDS = {   // [seconds, a function that makes the wave, volume]
    bullet: [.09, () => rumble(() => .75, t => fade(t, 55) * 1.3), .34], rivet: [.1, () => t => noise() * fade(t, 90) * .7 + tone(900 - t * 4000, t) * fade(t, 45) * .6, .32],
    rocket: [.5, () => rumble(t => .25 + t * .5, t => on(t, 30) * fade(t, 5) * 1.5), .42], beam: [.35, () => t => (tone(1500 - 2400 * t, t) + square(740 - 1100 * t, t) * .35) * fade(t, 9) * .6, .34], flame: [.45, () => rumble(() => .3, t => on(t, 20) * fade(t, 5) * 1.3), .3],
    shell: [.3, () => { const r = rumble(() => .22, t => fade(t, 13) * 2); return t => r(t) + tone(95 - t * 130, t) * fade(t, 12); }, .55], mortar: [.3, () => t => tone(170 - t * 260, t) * fade(t, 11) + noise() * fade(t, 50) * .4, .5], pull: [.4, () => t => tone(300 + 700 * t + sin(t * 70) * 60, t) * fade(t, 6) * .7, .4], bomb: [.2, () => t => tone(500 - 1200 * t, t) * fade(t, 12), .25],
    boom1: [.5, () => rumble(t => .4 * fade(t, 5) + .03, t => on(t) * fade(t, 8) * 2.2), .5], boom2: [.8, () => rumble(t => .3 * fade(t, 4) + .025, t => on(t) * fade(t, 5) * 2.8), .65], boom3: [1.3, () => rumble(t => .25 * fade(t, 3) + .02, t => on(t) * fade(t, 3.2) * 3.4), .8], boom4: [2.2, () => rumble(t => (.22 * fade(t, 2) + .015) * (1 + .5 * sin(t * 23)), t => on(t) * fade(t, 1.8) * 4), .95],
    scrap: [.6, () => { const a = clank([1870, 2630, 3310], 11), b = clank([1420, 2210, 2950], 13); return t => a(t) + (t > .12 ? b(t - .12) : 0) * .7 + (t > .26 ? a(t - .26) : 0) * .45 + noise() * fade(t, 40) * .5; }, .4],
    spring: [.5, () => t => tone(420 + sin(t * 60) * 160 * fade(t, 4) + t * 300, t) * fade(t, 6) * .8, .3], hit: [.12, () => clank([2100, 3150], 40), .16],
    flag: [.42, () => tune([523, 659, 784, 1047], .09), .4], lostFlag: [.4, () => tune([440, 349, 262], .12), .34], made: [.3, () => tune([392, 587], .12), .3], won: [1.7, () => tune([523, 523, 523, 659, 784, 659, 784, 1047, 1047], .17), .5], lost: [1.3, () => tune([392, 370, 349, 262, 262], .24), .42],
    pick: [.06, () => t => square(880, t) * fade(t, 40) * .5, .25], go: [.14, () => t => square(t < .06 ? 660 : 990, t) * .4 * fade(t, 9), .25], press: [.07, () => t => noise() * fade(t, 80) * .5 + tone(240, t) * fade(t, 40), .35], no: [.2, () => t => square(150, t) * .4 * fade(t, 10), .25],
    chug: [.1, () => { const r = rumble(() => .2, t => fade(t, 45) * 1.6); return t => r(t) + tone(88 - t * 300, t) * fade(t, 38) * .8; }, .2],
    board: [.35, () => t => clank([620, 930], 18)(t) + (t > .15 ? tone(80 + t * 240, t) * .8 * fade(t - .15, 6) : 0), .4], crate: [.3, () => tune([660, 880, 1175], .07), .3], alarm: [.9, () => t => square(t % .3 < .15 ? 620 : 470, t) * .35 * (t < .88 ? 1 : 0), .3], mend: [.4, () => t => clank([1250, 1900], 26)(t % .18), .25],
  };
  for (const [kind, low, high, seed] of [['scout', 700, 1300, 1], ['rivet', 420, 800, 2], ['thumper', 130, 260, 3], ['magnet', 520, 1100, 4], ['scorcher', 260, 520, 5], ['beamer', 900, 1700, 6], ['motor', 90, 180, 7]]) SOUNDS['talk ' + kind] = [.35, () => chatter(low, high, 5, seed), .22];
  const waves = {}, lastHeard = {};
  const waveOf = name => waves[name] || (waves[name] = SOUNDS[name][1]());
  function sound(s, name, loud = 1, gap = .05) {
    if (s.o.sounds === false || s.silent || document.hidden || !window.playNow || loud < .04) return; const now = performance.now() / 1000; if (now - (lastHeard[name] ?? -9) < gap) return; lastHeard[name] = now;
    const [secs, , volume] = SOUNDS[name]; s.toPlay.push([name, secs, volume * loud]);   // played after the frame is drawn
  }
  // full volume on the screen, fading with distance off it
  function soundAt(s, name, x, y, loud = 1, gap) { const v = s.view, off = max(0, v.l / TILE - x, x - v.r / TILE, v.t / TILE - y, y - v.b / TILE); sound(s, name, loud * max(0, 1 - off / 14), gap); }
  // words: one at a time, never on top of each other, and the less important ones only now and then
  function say(s, key, weight = 1) {
    if (!s.o.say || s.silent) return; const now = s.clock, wait = s.level < 3 ? [0, 2.5, 7] : [0, 6, 30]; if (now - s.saidAt < wait[weight]) return; if (now - (s.saidKey[key] ?? -99) < (weight ? (s.level < 3 ? 9 : 40) : 1)) return;
    s.saidAt = s.saidKey[key] = now; s.boss = { mood: ['lostFlag', 'fort', 'lost'].includes(key) ? 'worry' : ['won', 'flag', 'factory', 'ours'].includes(key) ? 'happy' : 'shout', until: now + 1.9 }; s.o.say(LINES[key]);
  }

  /* ---------- starting, sizes, stopping ---------- */
  let st = null;
  const CSS = `
  .scrapYard { position: absolute; inset: 0; overflow: hidden; background: #17130f; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .scrapYard canvas { position: absolute; display: block; touch-action: none; image-rendering: pixelated; image-rendering: crisp-edges; image-rendering: pixelated; }
  .scrapYard .scrapCover { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; background: rgba(18,13,10,.72); }
  .scrapYard .scrapCover[hidden] { display: none; }
  .scrapYard .scrapChoices { display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; }
  .scrapYard .scrapButton { position: relative; padding: 0; border: 0; background: none; touch-action: none; -webkit-tap-highlight-color: transparent; }
  .scrapYard .scrapButton canvas { position: static; }`;
  function start(o) {
    stop();
    if (!document.getElementById('scrapYardCss')) { const css = document.createElement('style'); css.id = 'scrapYardCss'; css.textContent = CSS; document.head.appendChild(css); }
    const wrap = document.createElement('div'); wrap.className = 'scrapYard'; wrap.innerHTML = '<canvas class="scrapField"></canvas><canvas class="scrapPanel"></canvas><div class="scrapCover" hidden></div>'; o.root.appendChild(wrap);
    const [field, side] = wrap.querySelectorAll('canvas'), level = lim(round(+o.level) || 1, 1, 5);
    const s = st = { o, wrap, field, side, cover: wrap.lastChild, c: field.getContext('2d', { alpha: false }), p: side.getContext('2d', { alpha: false }), level, w: null, mode: 'load', clock: 0, acc: 0, rate: 1, last: 0, raf: 0, paused: false, held: false, tries: 1, played: 0, savedAt: 0, began: performance.now(),
      cam: { x: 0, y: 0 }, fling: { x: 0, y: 0 }, glide: null, view: { l: 0, t: 0, r: 0, b: 0 }, fingers: new Map(), picked: new Set(), box: null, menu: null, bits: [], marks: [], wrecks: [], sheets: [], todo: [], toPlay: [], saidAt: -99, saidKey: {}, boss: null, shake: 0, touched: 0, help: null, glows: [], ending: null, buttons: [], mini: null, miniAt: -9, panelAt: -9, frames: 0, late: 0, looked: 0, tally: { flags: 0 } };
    s.onSize = () => { if (st === s && wrap.clientWidth && (wrap.clientWidth !== s.W || wrap.clientHeight !== s.H)) layout(s); }; addEventListener('resize', s.onSize);
    s.onHide = () => { s.fingers.clear(); s.box = null; s.last = 0; if (document.hidden) save(s); }; document.addEventListener('visibilitychange', s.onHide);
    for (const el of [field, side]) { el.addEventListener('pointerdown', e => down(s, e, el)); el.addEventListener('pointermove', e => moved(s, e, el)); el.addEventListener('pointerup', e => up(s, e, el)); el.addEventListener('pointercancel', e => { s.fingers.delete(e.pointerId); s.box = null; }); }
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    layout(s); const old = o.fresh ? null : saved(level);
    if (old && o.mins) open(s, old); else if (old) ask(s, old); else open(s, null);
    s.raf = requestAnimationFrame(now => loop(s, now));
  }
  function stop() {
    const s = st; if (!s) return; if (s.mode === 'play' && !s.ending) save(s); st = null;
    cancelAnimationFrame(s.raf); removeEventListener('resize', s.onSize); document.removeEventListener('visibilitychange', s.onHide); s.wrap.remove();
    for (const q of [...s.sheets, s.field, s.side, s.mini, s.land, s.scratch]) if (q) q.width = q.height = 0; s.sheets = []; if (window.hushNow) hushNow('scrap'); if (A().clear) A().clear();   // gives the memory back at once
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; s.fingers.clear(); s.box = null; cancelAnimationFrame(s.raf); save(s); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; s.touched = s.clock; s.onSize(); s.raf = requestAnimationFrame(now => loop(s, now)); }
  function layout(s) {
    const W = s.W = s.wrap.clientWidth || innerWidth, H = s.H = s.wrap.clientHeight || innerHeight, middle = s.w && { x: s.cam.x + s.vw / 2, y: s.cam.y + s.vh / 2 }; s.fingers.clear(); s.box = null;
    const half = devicePixelRatio >= 1.5 ? 2 : 1; s.z = max(1, round(H / TALL[s.level] * half) / half); s.pz = max(1, floor(min(H / 372, W / 520) * half) / half);   // screen pixels to a dot of art: on the field, and on the panel
    s.pw = round(PANEL * s.pz); s.vw = ceil((W - s.pw) / s.z); s.vh = ceil(H / s.z); s.ph = ceil(H / s.pz);
    s.field.width = s.vw; s.field.height = s.vh; Object.assign(s.field.style, { left: 0, top: 0, width: s.vw * s.z + 'px', height: s.vh * s.z + 'px' });
    s.sharp = max(1, round(s.pz * min(2, devicePixelRatio || 1))); s.side.width = PANEL * s.sharp; s.side.height = s.ph * s.sharp; Object.assign(s.side.style, { left: W - s.pw + 'px', top: 0, width: s.pw + 'px', height: s.ph * s.pz + 'px' });
    s.c.imageSmoothingEnabled = s.p.imageSmoothingEnabled = false; s.panelAt = -9; s.menu = null; if (middle) look(s, middle.x / TILE, middle.y / TILE, true);
  }

  /* ---------- a battle: a new one, or the one that was saved ---------- */
  function saved(level) { try { const q = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return q && q.level === level && q.world ? q : null; } catch (e) { return null; } }
  function save(s) {
    if (!s.w || s.mode !== 'play' || s.ending || s.w.over) return; s.savedAt = s.clock;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: s.level, world: R().save(s.w), played: s.played, tries: s.tries, tally: s.tally })); } catch (e) { /* no room: it just can't be carried on */ }
  }
  const forget = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} };
  const brains = level => [null, { level }];
  function open(s, old, seed) {
    let w = null; if (old) { try { w = R().load(old.world); } catch (e) {} }
    if (w) { s.played = old.played || 0; s.tries = old.tries || 1; s.tally = old.tally || s.tally; } else { forget(); s.played = 0; s.tally = { flags: 0 }; w = R().makeWorld(R().make(s.level, seed ?? s.o.seed ?? floor(rnd() * 1e9)), { brains: brains(s.level) }); }
    Object.assign(s, { w, mode: 'load', loadAt: s.clock, loaded: 0, picked: new Set(), menu: null, bits: [], marks: [], wrecks: [], glows: [], ending: null, help: null, acc: 0, shake: 0, urged: false }); cover(s, null); A().setLook(w.map.look); ground(s);
    const fort = w.buildings.find(b => b.kind === 'fort' && b.side === 0) || { x: w.map.w / 2, y: w.map.h / 2, w: 0, h: 0 }, away = fort.y > w.map.h / 2 ? -1 : 1; look(s, fort.x + fort.w / 2, fort.y + fort.h / 2 + away * 3, true);
    // buildings are big pictures, so every one on this map is made behind the title; the small ones after it, a few at a time while it's played
    const L = R().LEVELS[s.level], own = w.buildings.map(b => b.kind); s.jobs = []; for (const kind of new Set(own)) for (const side of kind === 'fort' ? [0, 1] : [0, 1, -1]) for (const state of [0, 1, 2]) s.jobs.push(() => { for (let f = 0; f < (kind === 'radar' ? 8 : 4); f++) A().building(kind, side, state, f); });
    for (const u of w.units) for (let f = 0; f < 4; f++) s.jobs.push(() => { if (u.type === 'robot') A().robot(u.kind, u.side, u.dir | 0, 'walk', f); else if (u.type === 'vehicle') { A().vehicle(u.kind, u.side, u.dir | 0, f); A().turret(u.kind, u.side, u.aim | 0, 0, f); } }); s.jobCount = s.jobs.length || 1;
    const wanted = { robots: L.robots, vehicles: L.vehicles, guns: L.guns, buildings: [], sides: [0, 1] }; s.art = () => A().prepare(wanted, s.plain ? 2 : 4);
    for (const name in SOUNDS) if (s.o.sounds !== false && window.readyNow) s.todo.push(() => readyNow('scrap ' + name, SOUNDS[name][0], waveOf(name)));
  }
  // a saved battle: carry on with it, or a new one?
  function ask(s, old) {
    s.mode = 'ask'; say(s, 'carry', 0);
    cover(s, [[['carry', 'Carry on', 'play'], () => { open(s, old); }], [['fresh', 'New battle', 'new'], () => { say(s, 'fresh', 0); open(s, null); }]]);
  }
  /* a dark cover with big buttons. Each is [[key, words, picture], what it does] */
  function cover(s, list) {
    s.cover.innerHTML = ''; s.cover.hidden = !list; if (!list) return; const row = document.createElement('div'); row.className = 'scrapChoices'; s.cover.appendChild(row);
    for (const [[key, words, picture], act] of list) {
      const b = document.createElement('button'), cv = document.createElement('canvas'), zoom = max(2, floor(min(s.W / 300, s.H / 200))); b.className = 'scrapButton'; b.dataset.key = key; b.setAttribute('aria-label', words); b.appendChild(cv); cv.width = 108; cv.height = 96; Object.assign(cv.style, { width: 108 * zoom + 'px', height: 96 * zoom + 'px' });
      const c = cv.getContext('2d'), size = floor(56 / SIGNS[picture].length), paint = on => { c.clearRect(0, 0, 108, 96); A().draw(c, A().panel(108, 96, on ? 'pressed' : 'button'), 0, 0); c.fillStyle = '#1b1410'; c.fillRect(8, 72, 92, 15); glyph(c, picture, 56, 42 + on, size, '#1b1410'); glyph(c, picture, 54, 40 + on, size, '#ffc14d'); word(c, words, 54, 75, '#ffe6b8'); };
      paint(0); b.addEventListener('pointerdown', e => { e.preventDefault(); paint(1); }); b.addEventListener('pointercancel', () => paint(0));
      b.addEventListener('pointerup', () => { if (st === s) { sound(s, 'press'); flush(s); act(); } }); row.appendChild(b);
    }
  }
  function word(c, text, x, y, colour) { const q = A().letters(text, colour); A().draw(c, q, round(x - q.w / 2 + q.ox), y + q.oy); }
  // small signs made of blocks, n dots to a block
  const SIGNS = { play: ['1000', '1100', '1110', '1111', '1110', '1100', '1000'], new: ['0111010', '1000110', '1001110', '1000000', '1000001', '1000010', '0111100'], house: ['0001000', '0011100', '0111110', '1111111', '0111110', '0110110', '0110110'], pause: ['11011', '11011', '11011', '11011', '11011'], cross: ['10001', '01010', '00100', '01010', '10001'] };
  function glyph(c, name, x, y, n, colour = '#2b1a10') { const sign = SIGNS[name]; c.fillStyle = colour; sign.forEach((line, j) => [...line].forEach((q, i) => { if (q === '1') c.fillRect(round(x + (i - line.length / 2) * n), round(y + (j - sign.length / 2) * n), n, n); })); }

  /* ---------- the ground: sheets of 32 x 32 tiles, painted in parts of 8 x 8, the nearest to the middle of the screen first ---------- */
  const SHEET = 32, PART = 8;
  function ground(s) {
    for (const q of s.sheets) q.width = q.height = 0; const { map } = s.w; s.across = ceil(map.w / SHEET); s.sheets = []; s.todo = []; s.parts = new Uint8Array(ceil(map.w / PART) * ceil(map.h / PART)); s.partsAcross = ceil(map.w / PART); s.partsLeft = s.parts.length;
    for (let j = 0; j < ceil(map.h / SHEET); j++) for (let i = 0; i < s.across; i++) { const cv = document.createElement('canvas'); cv.width = min(SHEET, map.w - i * SHEET) * TILE; cv.height = min(SHEET, map.h - j * SHEET) * TILE; s.sheets.push(cv); }
    if (!s.scratch) { s.scratch = document.createElement('canvas'); s.scratch.width = s.scratch.height = PART * TILE; }
    const land = s.land = s.land || document.createElement('canvas'); land.width = map.w; land.height = map.h; const c = land.getContext('2d'), col = A().mapColours(map.look), names = ['ground', 'road', 'water', 'cliff', 'deep', 'rough', 'paved'];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { c.fillStyle = col[names[map.ground[y * map.w + x]]] || col.ground; c.fillRect(x, y, 1, 1); } s.miniAt = -9;
  }
  function paintPart(s, i, j) {
    const k = j * s.partsAcross + i; if (s.parts[k]) return; s.parts[k] = 1; s.partsLeft--; const { map } = s.w, x = i * PART, y = j * PART, w = min(PART, map.w - x), h = min(PART, map.h - y), c = s.scratch.getContext('2d');
    A().paintGround(c, map, x, y, w, h); s.sheets[floor(y / SHEET) * s.across + floor(x / SHEET)].getContext('2d').drawImage(s.scratch, 0, 0, w * TILE, h * TILE, (x % SHEET) * TILE, (y % SHEET) * TILE, w * TILE, h * TILE);
  }
  function paintNext(s) {
    if (!s.partsLeft) return false; const rows = s.parts.length / s.partsAcross, mx = (s.cam.x + s.vw / 2) / TILE / PART - .5, my = (s.cam.y + s.vh / 2) / TILE / PART - .5; let best = -1, near = 1e9;
    for (let k = 0; k < s.parts.length; k++) if (!s.parts[k]) { const d = hypot(k % s.partsAcross - mx, floor(k / s.partsAcross) - my); if (d < near) { near = d; best = k; } }
    paintPart(s, best % s.partsAcross, floor(best / s.partsAcross)); return near * PART * TILE < max(s.vw, s.vh) * .75;   // true while it's one that can be seen
  }
  // a mark that stays: burnt ground after a bang
  const burn = (s, x, y) => stamp(s, A().scorch(floor(rnd() * 3)), x, y);
  function stamp(s, q, x, y) { const i = floor(x / SHEET), j = floor(y / SHEET), sheet = s.sheets[j * s.across + i]; if (sheet && s.parts[floor(y / PART) * s.partsAcross + floor(x / PART)]) A().draw(sheet.getContext('2d'), q, round((x - i * SHEET) * TILE), round((y - j * SHEET) * TILE)); }

  /* ---------- where things are on the screen ---------- */
  function look(s, x, y, now) {
    const { map } = s.w, to = { x: lim(x * TILE - s.vw / 2, min(0, map.w * TILE - s.vw) / 2, max(0, map.w * TILE - s.vw)), y: lim(y * TILE - s.vh / 2, min(0, map.h * TILE - s.vh) / 2, max(0, map.h * TILE - s.vh)) };
    s.fling.x = s.fling.y = 0; if (now) { s.cam.x = to.x; s.cam.y = to.y; s.glide = null; } else s.glide = to; sight(s);
  }
  function keepIn(s) { const { map } = s.w, wide = map.w * TILE - s.vw, high = map.h * TILE - s.vh; s.cam.x = wide < 0 ? wide / 2 : lim(s.cam.x, 0, wide); s.cam.y = high < 0 ? high / 2 : lim(s.cam.y, 0, high); sight(s); }
  const sight = s => { s.view.l = s.cam.x; s.view.t = s.cam.y; s.view.r = s.cam.x + s.vw; s.view.b = s.cam.y + s.vh; };
  const tileAt = (s, x, y) => ({ x: (x / s.z + s.cam.x) / TILE, y: (y / s.z + s.cam.y) / TILE });
  const onScreen = (s, x, y, more = 0) => x * TILE > s.view.l - more && x * TILE < s.view.r + more && y * TILE > s.view.t - more && y * TILE < s.view.b + more;

  /* ---------- fingers ---------- */
  const alive = u => u && u.hp > 0 && u.state !== 'dead', unitOf = (s, id) => s.w.units.find(u => u.id === id);
  const mine = s => s.w.units.filter(u => u.side === 0 && alive(u));
  const placeOf = (s, e, el) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const reach = s => max(.55, FINGER / s.z / TILE);
  function ownAt(s, x, y) { const q = R().whatAt(s.w, x, y, reach(s)); const u = q && q.unit !== undefined && unitOf(s, q.unit.id ?? q.unit); return u && u.side === 0 && alive(u) ? u : null; }
  function down(s, e, el) {
    e.preventDefault(); if (st !== s || s.mode !== 'play' || s.ending || s.held) return; s.touched = s.clock; s.help = null; try { el.setPointerCapture(e.pointerId); } catch (x) {}
    const [x, y] = placeOf(s, e, el), f = { el, x, y, x0: x, y0: y, at: performance.now(), far: false, kind: '' }; s.fingers.set(e.pointerId, f);
    if (el === s.side) { pressPanel(s, f); return; }
    s.glide = null; s.fling.x = s.fling.y = 0; if (s.menu) { f.kind = menuAt(s, x, y) ? 'menu' : 'shut'; return; }
    const at = tileAt(s, x, y), u = ownAt(s, at.x, at.y); if (u) { f.unit = u.id; if (s.picked.size && !s.picked.has(u.id)) f.other = true; } f.hit = at;
  }
  function moved(s, e, el) {
    const f = s.fingers.get(e.pointerId); if (!f || st !== s) return; e.preventDefault(); const [x, y] = placeOf(s, e, el), dx = x - f.x, dy = y - f.y; f.x = x; f.y = y; s.touched = s.clock;
    if (f.kind === 'mini') { miniTo(s, f); return; } if (el === s.side || f.kind === 'menu' || f.kind === 'shut') return;
    if (!f.far && hypot(x - f.x0, y - f.y0) > DRAG_FROM) { f.far = true; if (!f.kind) { if (f.unit !== undefined) { f.kind = 'order'; if (!s.picked.has(f.unit)) pick(s, [f.unit], true); } else f.kind = 'pan'; } }
    if (f.kind === 'pan') { const pans = [...s.fingers.values()].filter(q => q.kind === 'pan').length; s.cam.x -= dx / s.z / pans; s.cam.y -= dy / s.z / pans; const now = performance.now(), dt = max(8, now - (f.when || now - 16)); f.when = now; s.fling.x = mix(s.fling.x, -dx / s.z / dt * 1000, .4); s.fling.y = mix(s.fling.y, -dy / s.z / dt * 1000, .4); keepIn(s); }
    if (f.kind === 'box') s.box = [f.x0, f.y0, x, y];
  }
  function up(s, e, el) {
    const f = s.fingers.get(e.pointerId); s.fingers.delete(e.pointerId); if (!f || st !== s || s.mode !== 'play' || s.ending) return; e.preventDefault();
    if (el === s.side) { if (f.button && f.kind === 'button') { s.panelAt = -9; const b = buttonAt(s, f.x / s.pz, f.y / s.pz); if (b && b.key === f.button.key) b.act(); } return; }
    if (f.kind === 'menu') { const q = menuAt(s, f.x, f.y); if (q && q.kind) { R().setMaking(s.w, s.menu.id, q.kind); sound(s, 'press'); s.menu.shutAt = s.clock + .35; } return; }
    if (f.kind === 'shut') { s.menu = null; if (f.far) return; }
    if (f.kind === 'pan') { if (performance.now() - (f.when || 0) > 70) s.fling.x = s.fling.y = 0; return; }
    if (f.kind === 'box') { const a = tileAt(s, min(f.x0, f.x), min(f.y0, f.y)), b = tileAt(s, max(f.x0, f.x), max(f.y0, f.y)); s.box = null; pick(s, mine(s).filter(u => u.x > a.x - .3 && u.x < b.x + .3 && u.y > a.y - .3 && u.y < b.y + .6 && R().KINDS[u.kind].speed > 0).map(u => u.id)); return; }
    const at = tileAt(s, f.x, f.y);
    if (f.kind === 'order') { command(s, at.x, at.y, new Set([f.unit])); return; }
    tap(s, at, f);
  }
  function tap(s, at, f) {
    const u = ownAt(s, at.x, at.y), now = performance.now();
    if (u) {
      // on its own: picked. Twice: all of that kind here. Again later: let go. A carrier or an own gun with robots picked: they get in
      const twice = s.lastTap && s.lastTap.id === u.id && now - s.lastTap.at < 420; s.lastTap = { id: u.id, at: now };
      if (twice) pick(s, mine(s).filter(q => q.kind === u.kind && onScreen(s, q.x, q.y)).map(q => q.id));
      else if (s.picked.size && !s.picked.has(u.id) && u.kind === 'hauler' && !u.riders && [...s.picked].some(id => (unitOf(s, id) || {}).type === 'robot')) command(s, at.x, at.y);
      else if (s.picked.size === 1 && s.picked.has(u.id)) pick(s, []); else pick(s, [u.id]); return;
    }
    const what = R().whatAt(s.w, at.x, at.y, reach(s)) || {}, b = what.building !== undefined && s.w.buildings.find(q => q.id === (what.building.id ?? what.building));
    if (b && b.side === 0 && b.choices && b.choices.length && what.zone === undefined) { openMenu(s, b); return; }
    command(s, at.x, at.y);
  }
  function pick(s, ids, quiet) { s.picked = new Set(ids); s.panelAt = -9; const u = ids.length && unitOf(s, ids[0]); if (u && !quiet) { sound(s, 'pick'); sound(s, 'talk ' + (u.type === 'robot' ? u.kind : 'motor'), 1, .3); } }
  /* whoever's picked goes there; with nobody picked, whoever's nearest and free goes, as long as there's something there to go for.
     On the two easy levels they're let go of straight after, so the next tap on a flag works the same way */
  function command(s, x, y, except) {
    const what = R().whatAt(s.w, x, y, reach(s)) || {}, idOf = q => q.id ?? q; let target = null, mark = { x, y };
    if (what.unit !== undefined) { const u = unitOf(s, idOf(what.unit)); if (u && !(except && except.has(u.id)) && !(u.side === 0 && u.kind !== 'hauler')) { target = { unit: u.id }; mark = { x: u.x, y: u.y }; } }
    if (!target && what.zone !== undefined) { const z = s.w.zones.find(q => q.id === idOf(what.zone)); if (z) { target = { zone: z.id }; mark = { x: z.flag.x, y: z.flag.y }; } }
    if (!target && what.building !== undefined) { const b = s.w.buildings.find(q => q.id === idOf(what.building)); if (b && (b.side === 1 || b.kind === 'garage' || b.hp < b.maxHp)) { target = { building: b.id }; mark = { x: b.x + b.w / 2, y: b.y + b.h - .5 }; } }
    if (!target && what.bridge !== undefined) target = { bridge: idOf(what.bridge) };
    const ids = [...s.picked].filter(id => alive(unitOf(s, id)) && unitOf(s, id).side === 0);
    if (ids.length) { R().order(s.w, ids, target || { x, y }); answer(s, unitOf(s, ids[0]), mark); if (s.level < 3) pick(s, []); return; }
    if (!target || (target.zone !== undefined && s.w.zones.find(q => q.id === target.zone).side === 0)) return;
    const id = R().sendNearest(s.w, 0, target); if (id === null || id === undefined) { sound(s, 'no'); s.marks.push({ ...mark, t: s.clock, no: true }); return; }
    const u = unitOf(s, id); answer(s, u, mark); s.glows.push({ id, t: s.clock });
  }
  function answer(s, u, mark) { s.marks.push({ x: mark.x, y: mark.y, t: s.clock }); sound(s, 'go'); sound(s, 'talk ' + (u && u.type === 'robot' ? u.kind : 'motor'), .8, .3); }
  function everyone(s) { const all = mine(s).filter(u => R().KINDS[u.kind].speed > 0), here = all.filter(u => onScreen(s, u.x, u.y)); if (s.picked.size && here.length && here.every(u => s.picked.has(u.id))) pick(s, []); else pick(s, (here.length ? here : []).map(u => u.id)); if (!here.length) sound(s, 'no'); }

  /* ---------- a factory's menu: what it can make, over the field beside it ---------- */
  const CELL = 44, HIGH = 42;
  function openMenu(s, b) { sound(s, 'press'); pick(s, [], true); s.menu = { id: b.id, t: s.clock }; }
  function menuBox(s) {
    const b = s.w.buildings.find(q => q.id === s.menu.id); if (!b || b.side !== 0) return null; const n = b.choices.length, big = s.level < 3 ? 1 : max(1, round(56 / CELL / s.z * 2) / 2), across = min(n, max(2, floor((s.vw - 16) / CELL / big)), n > 4 ? ceil(n / 2) : 4), rows = ceil(n / across), w = across * CELL + 8, h = rows * HIGH + 8;
    const x = lim((b.x + b.w / 2) * TILE - s.cam.x - w * big / 2, 4, s.vw - w * big - 4), y = lim((b.y + b.h) * TILE - s.cam.y + 6, 4, s.vh - h * big - 4); return { b, x, y, w, h, across, big };
  }
  function menuAt(s, px, py) { const q = menuBox(s); if (!q) return null; const x = (px / s.z - q.x) / q.big, y = (py / s.z - q.y) / q.big; if (x < 0 || y < 0 || x > q.w || y > q.h) return null; const i = floor((x - 4) / CELL) + floor((y - 4) / HIGH) * q.across; return { kind: q.b.choices[i] }; }
  function drawMenu(s) {
    const q = menuBox(s), { c } = s; if (!q || (s.menu.shutAt && s.clock > s.menu.shutAt)) { s.menu = null; return; } c.save(); c.translate(round(q.x), round(q.y)); c.scale(q.big, q.big); A().draw(c, A().panel(q.w, q.h, 'plain'), 0, 0);
    q.b.choices.forEach((kind, i) => { const x = 4 + i % q.across * CELL, y = 4 + floor(i / q.across) * HIGH, on = q.b.making === kind, icon = A().icon(kind, 0); A().draw(c, A().panel(CELL - 2, HIGH - 2, on ? 'pressed' : 'button'), x + 1, y + 1); A().draw(c, icon, x + 5 + icon.ox, y + 2 + icon.oy); costs(c, kind, x + 5, y + HIGH - 8); });
    c.restore();
  }
  // how long it takes, as a row of small lamps: 1 for the quickest
  function costs(c, kind, x, y) { const n = lim(round(R().KINDS[kind].secs / 12), 1, 8); for (let i = 0; i < n; i++) { c.fillStyle = '#2b1a10'; c.fillRect(x + i * 4, y, 4, 4); c.fillStyle = n < 3 ? '#8fe36b' : n < 5 ? '#ffd34a' : '#ff7a3c'; c.fillRect(x + i * 4 + 1, y + 1, 2, 2); } }

  /* ---------- the side panel ---------- */
  const MAP = 100;
  function miniBox(s) { const { map } = s.w, k = min(MAP / map.w, MAP / map.h); return { k, x: 4 + (MAP - map.w * k) / 2, y: 4 + (MAP - map.h * k) / 2 }; }
  function miniTo(s, f) { const q = miniBox(s); look(s, (f.x / s.pz - q.x) / q.k, (f.y / s.pz - q.y) / q.k, f.far || f.kind === 'mini'); s.miniAt = -9; }
  const buttonAt = (s, x, y) => s.buttons.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  function pressPanel(s, f) { const x = f.x / s.pz, y = f.y / s.pz; if (y < MAP + 8) { f.kind = 'mini'; miniTo(s, f); return; } const b = buttonAt(s, x, y); if (b) { f.kind = 'button'; f.button = b; sound(s, 'press'); s.panelAt = -9; } }
  const factories = s => s.w.buildings.filter(b => b.side === 0 && b.choices && b.choices.length && b.hp > 0);
  function drawPanel(s) {
    const { p, w } = s, t = s.clock, held = new Set([...s.fingers.values()].filter(f => f.button).map(f => f.button.key)); s.panelAt = t; s.buttons = []; p.setTransform(s.sharp, 0, 0, s.sharp, 0, 0); p.imageSmoothingEnabled = false;
    A().draw(p, A().panel(PANEL, s.ph, 'plain'), 0, 0); A().draw(p, A().panel(MAP + 4, MAP + 4, 'inset'), 2, 2); drawMini(s);
    // flags held, and a cog for each one that turns: the more there are, the faster everything's built
    let y = MAP + 8; const own = w.zones.filter(z => z.side === 0).length, theirs = w.zones.filter(z => z.side === 1).length, all = w.zones.length, wide = PANEL - 10; p.fillStyle = '#1b1410'; p.fillRect(4, y, wide + 2, 9); p.fillStyle = '#6d6459'; p.fillRect(5, y + 1, wide, 7);
    const cell = wide / all; for (let i = 0; i < all; i++) { p.fillStyle = i < own ? SIDE_INK[0] : i >= all - theirs ? SIDE_INK[1] : '#8d857a'; p.fillRect(5 + i * cell, y + 1, max(1, cell - 1), 7); p.fillStyle = 'rgba(255,255,255,.3)'; p.fillRect(5 + i * cell, y + 1, max(1, cell - 1), 2); } y += 12;
    // a talking head: the boss when there's news, otherwise whoever's picked
    const talking = s.boss && t < s.boss.until, picked = [...s.picked].map(id => unitOf(s, id)).filter(alive), u = picked[0]; A().draw(p, A().panel(44, 44, 'inset'), 3, y); const mouth = floor(t * 9) % 2;
    if (talking || !u) put(p, A().portrait('boss', 0, talking ? s.boss.mood : 'calm', talking ? mouth : 0), 5, y + 2); else if (u.type === 'robot') put(p, A().portrait(u.kind, 0, u.hp < u.maxHp * .35 ? 'worry' : u.target ? 'shout' : 'calm', t - (lastHeard['talk ' + u.kind] || 0) < .4 ? mouth : 0), 5, y + 2); else { const q = A().icon(u.kind, 0); put(p, q, 8, y + 7); }
    if (u) {
      const kinds = {}; for (const q of picked) kinds[q.kind] = (kinds[q.kind] || 0) + (q.type === 'robot' ? q.men : 1); const list = Object.entries(kinds);
      if (list.length === 1 && picked.length === 1) { word(p, R().KINDS[u.kind].name, 77, y + 3, '#ffe6b8'); bar(p, 51, y + 14, 52, u.hp / u.maxHp); if (u.type === 'robot') for (let i = 0; i < u.men; i++) { const q = A().robot(u.kind, 0, 2, 'stand', 0); A().draw(p, q, 59 + i * 15, y + 41); } else if (u.driver) A().draw(p, A().robot(u.driver, 0, 2, 'stand', 0), 77, y + 41); }
      else list.slice(0, 6).forEach(([kind, n], i) => { const x = 50 + i % 2 * 28, yy = y + floor(i / 2) * 15; p.save(); p.translate(x, yy); p.scale(.45, .45); put(p, A().icon(kind, 0), 0, 0); p.restore(); word(p, String(n), x + 22, yy + 4, '#ffe6b8'); });
    } else { word(p, `${own}/${all}`, 77, y + 6, '#ffe6b8'); p.save(); p.translate(77, y + 30); cog(p, t * (.35 + own / all * 5), 10); p.restore(); }
    y += 47;
    // every factory: what it's making and how far along, with the soonest first if they don't all fit
    const bottom = s.ph - 36, rows = max(1, floor((bottom - y) / 33)), list = factories(s).sort((a, b) => a.id - b.id), shown = list.length <= rows * 2 ? list : list.sort((a, b) => b.left - a.left).slice(0, rows * 2);
    shown.forEach((b, i) => { const x = 3 + i % 2 * 51, yy = y + floor(i / 2) * 33, key = 'factory' + b.id; A().draw(p, A().panel(50, 32, held.has(key) ? 'pressed' : 'button'), x, yy); if (b.making) { const q = A().icon(b.making, 0); p.save(); p.translate(x + 9, yy + 2); p.scale(.86, .8); put(p, q, 0, 0); p.restore(); } bar(p, x + 4, yy + 26, 42, b.left || 0, '#ffd34a'); s.buttons.push({ key, x, y: yy, w: 50, h: 32, act: () => { look(s, b.x + b.w / 2, b.y + b.h); openMenu(s, b); } }); });
    const button = (key, x, w2, act, paint) => { const on = held.has(key); A().draw(p, A().panel(w2, 32, on ? 'pressed' : 'button'), x, s.ph - 35); p.save(); if (on) p.translate(0, 1); paint(x + w2 / 2, s.ph - 19); p.restore(); s.buttons.push({ key, x, y: s.ph - 35, w: w2, h: 34, act }); };
    button('everyone', 3, 58, () => everyone(s), (x, yy) => { for (const [dx, kind] of [[-16, 'scout'], [16, 'rivet'], [0, 'thumper']]) A().draw(p, A().robot(kind, 0, 2, 'stand', 0), x + dx, yy + 10); });
    button('menu', 63, 42, () => hold(s), (x, yy) => glyph(p, 'pause', x, yy, 3));
  }
  const put = (c, q, x, y) => A().draw(c, q, x + q.ox, y + q.oy);
  function bar(c, x, y, w, k, colour) { c.fillStyle = '#1b1410'; c.fillRect(x, y, w, 4); c.fillStyle = colour || (k > .6 ? '#8fe36b' : k > .3 ? '#ffd34a' : '#ff5a3c'); c.fillRect(x + 1, y + 1, max(0, round((w - 2) * lim(k, 0, 1))), 2); }
  function cog(c, a, r) { c.fillStyle = '#d9a94c'; for (let i = 0; i < 8; i++) { const q = a + i * TAU / 8; c.fillRect(round(cos(q) * r) - 2, round(sin(q) * r) - 2, 4, 4); } c.beginPath(); c.arc(0, 0, r - 1, 0, TAU); c.fill(); c.fillStyle = '#1b1410'; c.beginPath(); c.arc(0, 0, r * .4, 0, TAU); c.fill(); }
  function drawMini(s) {
    const { w, p } = s, { map } = w, q = miniBox(s), t = s.clock; if (!s.mini) s.mini = document.createElement('canvas');
    if (t - s.miniAt > .3) {
      s.miniAt = t; const n = 2, m = s.mini; if (m.width !== map.w * n) { m.width = map.w * n; m.height = map.h * n; } const c = m.getContext('2d'); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.drawImage(s.land, 0, 0, m.width, m.height);
      for (const z of w.zones) { if (z.side >= 0) { c.globalAlpha = .34; c.fillStyle = SIDE_INK[z.side]; c.fillRect(z.x * n, z.y * n, z.w * n, z.h * n); } c.globalAlpha = .55; c.fillStyle = '#1b1410'; c.fillRect(z.x * n, z.y * n, z.w * n, 1); c.fillRect(z.x * n, z.y * n, 1, z.h * n); } c.globalAlpha = 1;
      for (const b of w.buildings) { c.fillStyle = '#1b1410'; c.fillRect(b.x * n - 1, b.y * n - 1, b.w * n + 2, b.h * n + 2); c.fillStyle = b.side < 0 ? '#cfc7ba' : SIDE_INK[b.side]; c.fillRect(b.x * n, b.y * n, b.w * n, b.h * n); }
      const dot = map.w / 50 * n, blip = (x, y, colour, size) => { c.fillStyle = '#1b1410'; c.fillRect(x * n - size / 2 - 1, y * n - size / 2 - 1, size + 2, size + 2); c.fillStyle = colour; c.fillRect(x * n - size / 2, y * n - size / 2, size, size); };
      for (const z of w.zones) { const on = z.side < 0 ? '#ffffff' : SIDE_INK[z.side]; c.fillStyle = '#1b1410'; c.fillRect(z.flag.x * n - 1, z.flag.y * n - dot * 1.6, 2, dot * 2); c.fillStyle = on; c.fillRect(z.flag.x * n + 1, z.flag.y * n - dot * 1.6, dot * 1.2, dot); }
      const sees = s.level < 3 || !w.radar || w.radar[0]; for (const u of w.units) if (alive(u) && (u.side === 0 || (u.side === 1 && sees))) blip(u.x, u.y, u.side ? '#a8fff0' : '#fff0c0', dot * .55);
    }
    p.drawImage(s.mini, q.x, q.y, map.w * q.k, map.h * q.k); p.strokeStyle = '#fff'; p.lineWidth = 1; p.strokeRect(round(q.x + max(0, s.cam.x) / TILE * q.k) + .5, round(q.y + max(0, s.cam.y) / TILE * q.k) + .5, round(min(s.vw / TILE, map.w) * q.k) - 1, round(min(s.vh / TILE, map.h) * q.k) - 1);
    if (s.trouble && t - s.trouble.t < 3 && floor(t * 5) % 2) { p.strokeStyle = '#ff4a2a'; p.strokeRect(round(q.x + s.trouble.x * q.k) - 4.5, round(q.y + s.trouble.y * q.k) - 4.5, 9, 9); }
  }
  // the pause button: time stops, and there's a house to go home by (the battle is kept)
  function hold(s) {
    s.held = true; save(s); const list = [[['play', 'Carry on', 'play'], () => { s.held = false; s.last = 0; cover(s, null); }]];
    if (s.o.leave) list.push([['house', 'Save and stop', 'house'], () => { s.held = false; save(s); s.o.leave(); }]); cover(s, list);
  }

  /* ---------- what happened in the last step: bangs, bits, sounds, words ---------- */
  function bit(s, q) { if (s.bits.length > (s.plain ? 90 : 220)) s.bits.shift(); s.bits.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, ...q }); }
  function bang(s, x, y, size, quiet) { bit(s, { what: 'boom', x, y, size, life: .55 + size * .09 }); if (size > 1) { burn(s, x, y); for (let k = 0; k < size * 2; k++) bit(s, { what: 'puff', x: x + (rnd() - .5) * size * .7, y: y + (rnd() - .5) * size * .5, vz: 1 + rnd() * 1.6, vx: (rnd() - .5) * .8, life: .8 + rnd() * .8, t: -rnd() * .3 }); } if (!quiet) soundAt(s, 'boom' + size, x, y, 1, .07); if (size > 2 && onScreen(s, x, y)) s.shake = max(s.shake, size - 1); }
  // a robot or a tank flies to pieces: plates, cogs, springs, and a head that bounces off looking surprised
  function burst(s, x, y, side, many) { for (let k = 0; k < many; k++) { const a = rnd() * TAU, v = 1.5 + rnd() * 4; bit(s, { what: 'piece', side, n: k === 0 ? 4 : floor(rnd() * 12), x, y, z: .4, vx: cos(a) * v, vy: sin(a) * v * .6, vz: 5 + rnd() * 7, life: 2.6 + rnd() * 1.8, bounce: 1 }); } soundAt(s, 'scrap', x, y, 1, .09); if (rnd() < .35) soundAt(s, 'spring', x, y, .9, .3); }
  function news(s, n) {
    const { w } = s, near = n.x !== undefined && onScreen(s, n.x, n.y, 60), K = R().KINDS;
    switch (n.what) {
      case 'shot': soundAt(s, n.kind in SOUNDS ? n.kind : 'bullet', n.x, n.y, .8, n.kind === 'flame' ? .3 : .06); break;
      case 'hit': if (near) bit(s, { what: 'spark', x: n.x, y: n.y, z: .5, life: .2 }); soundAt(s, 'hit', n.x, n.y, 1, .08); break;
      case 'splash': if (near) bit(s, { what: 'splash', x: n.x, y: n.y, life: .35 }); break;
      case 'boom': bang(s, n.x, n.y, lim(n.size || 1, 1, 4)); if (n.side === 0) s.trouble = { x: n.x, y: n.y, t: s.clock }; break;
      case 'scrap': { const big = K[n.kind] && K[n.kind].type !== 'robot'; burst(s, n.x, n.y, n.side, big ? 16 : 8); if (big) s.wrecks.push({ kind: n.kind, x: n.x, y: n.y, t: s.clock }); if (n.side === 1) { if (near) say(s, rnd() < .5 ? 'smash' : 'boom', 2); } else if (n.side === 0) { s.trouble = { x: n.x, y: n.y, t: s.clock }; } break; }
      case 'flag': {
        s.miniAt = s.panelAt = -9; const z = w.zones.find(q => q.id === (n.zone.id ?? n.zone)); s.glows.push({ zone: z, t: s.clock, side: n.side }); for (let k = 0; k < 10; k++) bit(s, { what: 'star', side: n.side, x: n.x, y: n.y, z: 1, vx: (rnd() - .5) * 6, vy: (rnd() - .5) * 3, vz: 4 + rnd() * 4, life: .9 });
        if (n.side === 0) { s.tally.flags++; sound(s, 'flag', 1); say(s, w.buildings.some(b => b.zone === z.id && b.choices && b.choices.length) ? 'factory' : 'flag', 1); } else if (n.from === 0) { sound(s, 'lostFlag'); s.trouble = { x: n.x, y: n.y, t: s.clock }; say(s, 'lostFlag', 1); } break;
      }
      case 'made': { const u = n.unit && (n.unit.kind ? n.unit : unitOf(s, n.unit)); if (!u || (n.side ?? u.side) === 1) break; s.panelAt = -9; soundAt(s, 'made', u.x, u.y); const type = K[u.kind].type; say(s, type === 'robot' ? 'robots' : type === 'gun' ? 'gun' : u.kind === 'buggy' ? 'car' : 'tank', 2); break; }
      case 'board': soundAt(s, 'board', n.x, n.y); if (n.side === 0) say(s, 'ours', 2); break;
      case 'pulled': soundAt(s, 'spring', n.x, n.y); if (near) bit(s, { what: 'puff', x: n.x, y: n.y, vz: 1, life: .6 }); break;
      case 'crate': soundAt(s, 'crate', n.x, n.y); if (n.side === 0) say(s, 'bombs', 2); break;
      case 'bridgeDown': bang(s, n.x, n.y, 3); s.miniAt = -9; say(s, 'bridge', 2); break;
      case 'bridgeUp': case 'mended': soundAt(s, 'mend', n.x, n.y); if (n.side === 0 && n.what === 'bridgeUp') say(s, 'fixed', 2); break;
      case 'rock': for (let k = 0; k < 6; k++) bit(s, { what: 'chip', x: n.x, y: n.y, z: .3, vx: (rnd() - .5) * 5, vy: (rnd() - .5) * 3, vz: 3 + rnd() * 4, life: .9 }); break;
      case 'wreck': { const b = n.building && (n.building.kind ? n.building : w.buildings.find(q => q.id === n.building)); if (b) for (let k = 0; k < 6; k++) bang(s, b.x + rnd() * b.w, b.y + rnd() * b.h, 2 + floor(rnd() * 2), k > 0); break; }
      case 'alarm': if (n.side === 0) { sound(s, 'alarm', 1, 6); s.trouble = { x: n.x, y: n.y, t: s.clock }; say(s, 'fort', 1); } break;
      case 'over': finish(s); break;
    }
  }
  /* the end. The losing fort goes up in a string of bangs, everyone left cheers, then the app carries on (or, after losing, another go) */
  function finish(s) {
    if (s.ending || !s.w.over) return; const won = s.w.over.won === 0, fort = s.w.buildings.find(b => b.kind === 'fort' && b.side === (won ? 1 : 0)) || s.w.buildings.find(b => b.kind === 'fort'); forget(); s.menu = null; s.fingers.clear(); s.box = null; pick(s, [], true); s.ending = { won, t: s.clock, fort, n: 0 }; if (fort) look(s, fort.x + fort.w / 2, fort.y + fort.h / 2);
    sound(s, won ? 'won' : 'lost'); s.saidAt = -99; say(s, won ? 'won' : 'lost', 0);
  }
  function goOnEnding(s) {
    const e = s.ending, t = s.clock - e.t, b = e.fort; if (b && e.n < 16 && t > e.n * .2) { e.n++; bang(s, b.x + rnd() * b.w, b.y + rnd() * b.h, e.n % 5 === 0 ? 4 : 2 + floor(rnd() * 2)); if (e.n % 3 === 0) burst(s, b.x + rnd() * b.w, b.y + b.h / 2, b.side, 8); }
    if (t < 5.2 || e.asked) return; e.asked = true;
    if (e.won || !s.o.again && s.o.mins) { done(s, e.won); return; }
    say(s, 'again', 0); const { seed } = s.w.map; cover(s, [[['again', 'Try again', 'new'], () => { s.tries++; const tries = s.tries; open(s, null, seed); s.tries = tries; }], [['stop', 'Stop here', 'house'], () => done(s, false)]]);
  }
  function done(s, won, left) { const { tally, w } = s, ms = round(s.played * 1000), onDone = s.o.onDone; if (s.over) return; s.over = true; s.silent = true; stop(); onDone && onDone({ won, left: !!left, level: s.level, flags: tally.flags, smashed: w.counts.smashed[0], lost: w.counts.lost[0], ms, tries: s.tries }); }

  /* ---------- each frame ---------- */
  function loop(s, now) {
    if (st !== s || s.paused) return; s.raf = requestAnimationFrame(n => loop(s, n)); if (document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16; s.last = now; if (++s.frames % 30 === 0 && !s.wrap.offsetParent) { s.last = 0; return; }   // covered up: nothing moves
    const dt = min(gap, 120) / 1000; s.clock += dt;
    if (!s.w || s.mode === 'ask') { s.c.fillStyle = '#17130f'; s.c.fillRect(0, 0, s.vw, s.vh); s.p.setTransform(1, 0, 0, 1, 0, 0); s.p.fillStyle = '#17130f'; s.p.fillRect(0, 0, s.side.width, s.side.height); flush(s); return; }
    if (s.mode === 'load') { const from = performance.now(); let more = true; while (more && performance.now() - from < 40) { if (s.jobs.length) s.jobs.shift()(); else more = s.partsLeft ? paintNext(s) : false; } if (!more && s.clock - s.loadAt > 1.6) { s.mode = 'play'; s.touched = s.clock; s.savedAt = s.clock; if (s.w.t < 5) say(s, 'start', 0); } }
    else if (!s.held) {
      if (s.partsLeft && s.frames % 2) paintNext(s); else if (s.todo.length) s.todo.shift()(); else if (s.art && s.frames % 2 && !s.fingers.size && s.art()) s.art = null;
      turn(s, dt); if (st !== s) return;
    }
    if (s.mode === 'load') { title(s); flush(s); return; }
    draw(s); if (s.clock - s.panelAt > (s.fingers.size || s.glide || s.fling.x ? .05 : .12)) drawPanel(s); flush(s); if (s.mode === 'play' && !s.held) tooSlow(s, gap);
  }
  // while it's being got ready: the name, the boss, and a bar that fills
  function title(s) {
    const { c } = s, mid = (s.vw + s.pw / s.z) / 2, t = s.clock - s.loadAt, q = A().letters('SCRAPYARD SCRAMBLE', '#ffc14d'), z = max(1, floor(s.vw / q.w * .8 * 2) / 2), x = round(mid - q.w * z / 2), y = round(s.vh * .2); c.fillStyle = '#17130f'; c.fillRect(0, 0, s.vw, s.vh); s.p.setTransform(1, 0, 0, 1, 0, 0); s.p.fillStyle = '#17130f'; s.p.fillRect(0, 0, s.side.width, s.side.height); s.panelAt = -9;
    c.save(); c.translate(x, y); c.scale(z, z); put(c, q, 0, 0); c.restore(); const big = max(1, floor(s.vh / 130)), mx = round(mid - 22 * big), my = round(s.vh * .38); c.save(); c.translate(mx, my); c.scale(big, big); A().draw(c, A().panel(44, 44, 'inset'), 0, 0); put(c, A().portrait('boss', 0, 'shout', floor(t * 7) % 2), 2, 2); c.restore();
    const wide = round(s.vw * .5), k = min(t / 1.6, 1 - .96 * s.jobs.length / s.jobCount); bar(c, round(mid - wide / 2), round(s.vh * .84), wide, k, '#ffc14d'); bar(c, round(mid - wide / 2), round(s.vh * .84) + 3, wide, k, '#d98a24');
  }
  // sounds and speech come after the picture, so a touch shows at once
  function flush(s) { if (!s.toPlay.length) return; const list = s.toPlay; s.toPlay = []; for (const [name, secs, volume] of list) playNow('scrap ' + name, secs, waveOf(name), volume); }
  function tooSlow(s, gap) { if (gap > 250) return; s.looked++; if (gap > 24) s.late++; if (s.looked < 150) return; if (s.late > 75) s.plain = true; s.looked = s.late = 0; }   // most frames late: fewer bits flying about
  const SPEEDS = { slow: .75, normal: 1, fast: 1.35 };
  function turn(s, dt) {
    const { w } = s, STEP = R().STEP;
    for (const [id, f] of s.fingers) if (!f.kind && !f.far && f.unit === undefined && f.el === s.field && performance.now() - f.at > HOLD_MS) { f.kind = 'box'; s.box = [f.x0, f.y0, f.x, f.y]; sound(s, 'pick'); }
    // an arrow pulled to the edge moves the view along
    for (const f of s.fingers.values()) if (f.kind === 'order') { const edge = 42, v = 260 * dt; if (f.x < edge) s.cam.x -= v; if (f.x > s.W - s.pw - edge) s.cam.x += v; if (f.y < edge) s.cam.y -= v; if (f.y > s.H - edge) s.cam.y += v; keepIn(s); }
    if (s.glide) { const k = 1 - Math.exp(-dt * 9); s.cam.x = mix(s.cam.x, s.glide.x, k); s.cam.y = mix(s.cam.y, s.glide.y, k); if (hypot(s.cam.x - s.glide.x, s.cam.y - s.glide.y) < 1) s.glide = null; sight(s); }
    else if ((s.fling.x || s.fling.y) && ![...s.fingers.values()].some(f => f.kind === 'pan')) { s.cam.x += s.fling.x * dt; s.cam.y += s.fling.y * dt; const k = Math.exp(-dt * 4.5); s.fling.x *= k; s.fling.y *= k; if (hypot(s.fling.x, s.fling.y) < 12) s.fling.x = s.fling.y = 0; keepIn(s); }
    for (const b of s.bits) { b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.y += b.vy * dt; if (b.what === 'puff') { b.z += b.vz * dt; continue; } b.vz -= 22 * dt; b.z += b.vz * dt; if (b.z < 0) { b.z = 0; if (b.bounce && b.vz < -2.5) { b.vz *= -.45; b.vx *= .6; b.vy *= .6; } else { b.vx = b.vy = b.vz = 0; } } }
    s.bits = s.bits.filter(b => b.t < b.life); s.marks = s.marks.filter(m => s.clock - m.t < .7); s.wrecks = s.wrecks.filter(q => s.clock - q.t < 14); s.glows = s.glows.filter(g => s.clock - g.t < 1.1); s.shake = max(0, s.shake - dt * 5);
    if (s.ending) { goOnEnding(s); if (st !== s) return; } s.played += dt; s.acc += dt * (s.ending ? 1 : s.rate * (SPEEDS[s.o.speed] || 1)); let steps = 0;
    while (s.acc >= STEP && steps++ < 12 * s.rate) { s.acc -= STEP; for (const u of w.units) if (u.spots) for (const q of u.spots) { q.qx = q.x; q.qy = q.y; } R().step(w); if (w.news.length) { const list = w.news; w.news = []; for (const n of list) { news(s, n); if (st !== s) return; } } if (w.over && !s.ending) { finish(s); break; } } if (s.acc > STEP) s.acc = 0;
    for (const id of s.picked) { const u = unitOf(s, id); if (!alive(u) || u.side !== 0) { s.picked.delete(id); s.panelAt = -9; } }
    if (s.clock - s.savedAt > SAVE_SECS && !s.fingers.size && !s.ending) save(s);
    if (s.o.mins && s.played > s.o.mins * 60 + (s.startedAt ?? (s.startedAt = s.played)) && !s.ending && !s.fingers.size) { save(s); done(s, false, true); return; }
    if (!s.urged && !s.ending && w.zones.filter(z => z.side === 0).length >= w.zones.length - (s.level < 3 ? 1 : 0) - floor(s.level / 4)) { s.urged = true; say(s, 'attack', 0); const fort = w.buildings.find(b => b.kind === 'fort' && b.side === 1); if (fort) { s.trouble = { x: fort.x + fort.w / 2, y: fort.y + fort.h / 2, t: s.clock }; s.touched = -99; } }   // nearly all the land is theirs: time for the fort
    if (s.o.hint !== false && !s.ending && s.clock - s.touched > (s.level === 1 ? 9 : s.level === 2 ? 15 : 45) && s.clock - (s.helpAt || 0) > 2) { s.helpAt = s.clock; const q = R().suggest(w, 0); s.help = q && q.ids.length ? q : null; }
  }
  function aim(s, target) {   // where a target is, in tiles
    const { w } = s; if (!target) return null; if (target.unit !== undefined) { const u = unitOf(s, target.unit); return u && { x: u.x, y: u.y }; } if (target.zone !== undefined) { const z = w.zones.find(q => q.id === target.zone); return z && { x: z.flag.x, y: z.flag.y }; }
    if (target.building !== undefined) { const b = w.buildings.find(q => q.id === target.building); return b && { x: b.x + b.w / 2, y: b.y + b.h - .6 }; } if (target.bridge !== undefined) { const b = w.bridges.find(q => q.id === target.bridge); return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }; } return target.x !== undefined ? target : null;
  }

  /* ---------- drawing ---------- */
  const list = [], later = (y, fn, a, b) => { list.push({ y, fn, a, b }); };
  function draw(s) {
    const { c, w } = s, art = A(), t = s.clock, k = lim(s.acc / R().STEP, 0, 1), shake = s.shake > 0 && !s.held ? round(sin(t * 80) * min(4, s.shake * 1.3)) : 0, ox = round(s.cam.x) + shake, oy = round(s.cam.y) + (shake >> 1), { l, r, t: top, b: bottom } = s.view;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#17130f'; c.fillRect(0, 0, s.vw, s.vh); const size = SHEET * TILE;
    for (let j = max(0, floor(oy / size)); j * size < oy + s.vh; j++) for (let i = max(0, floor(ox / size)); i * size < ox + s.vw && i < s.across; i++) { const q = s.sheets[j * s.across + i]; if (q) { const sx = max(0, ox - i * size), sy = max(0, oy - j * size), sw = min(q.width - sx, ox + s.vw - i * size - sx), sh = min(q.height - sy, oy + s.vh - j * size - sy); if (sw > 0 && sh > 0) c.drawImage(q, sx, sy, sw, sh, i * size + sx - ox, j * size + sy - oy, sw, sh); } }
    const X = x => round(x * TILE) - ox, Y = y => round(y * TILE) - oy, seen = (x, y, m = 40) => x * TILE > l - m && x * TILE < r + m && y * TILE > top - m && y * TILE < bottom + m, show = (q, x, y) => q && art.draw(c, q, X(x), Y(y)); list.length = 0;
    borders(s, X, Y, seen); for (const q of w.bridges) if (seen(q.x + q.w / 2, q.y + q.h / 2, 90)) show(art.bridge(q.way, q.w, q.h, q.broken || q.hp <= 0), q.x, q.y); for (const q of w.map.decor) if (seen(q.x, q.y)) show(art.decor(q.n), q.x, q.y);
    for (const q of s.wrecks) if (seen(q.x, q.y)) { const left = 14 - (t - q.t); if (left > 2 || floor(t * 8) % 2) show(art.wreck(q.kind), q.x, q.y); if (left > 4 && floor(t * 3 + q.x * 7) % 5 === 0 && rnd() < .2) bit(s, { what: 'puff', x: q.x, y: q.y, z: .5, vz: 1.3, vx: .3, life: 1.1 }); }
    for (const q of w.crates) if (seen(q.x, q.y)) later(q.y + .4, () => show(art.crate(), q.x, q.y)); for (const q of w.drums) if (seen(q.x, q.y)) later(q.y + .4, () => show(art.drum(), q.x, q.y)); for (const q of w.rocks) if (seen(q.x, q.y)) later(q.y + .4, () => show(art.rock(floor(q.x * 7 + q.y * 3) & 3), q.x, q.y));
    for (const z of w.zones) if (seen(z.flag.x, z.flag.y)) later(z.flag.y + .3, () => show(art.flag(z.side, floor(t * 7 + z.id) % 4), z.flag.x, z.flag.y + .3));
    for (const b of w.buildings) if (seen(b.x + b.w / 2, b.y + b.h / 2, 120)) later(b.y + b.h - .3, drawBuilding, b); const ring = [];
    for (const u of w.units) { if (!alive(u) && u.hp <= 0) continue; const x = mix(u.px ?? u.x, u.x, k), y = mix(u.py ?? u.y, u.y, k); if (!seen(x, y, 50)) continue; if (s.picked.has(u.id)) ring.push([u, x, y]); drawUnit(s, u, x, y, k, show); }
    for (const [u, x, y] of ring) show(art.ring(u.type === 'robot' ? 30 : 38, 0), x, y); list.sort((a, b) => a.y - b.y); for (const q of list) q.fn(q.a, q.b);
    function drawBuilding(b) { const good = b.hp / b.maxHp, state = b.hp <= 0 ? 2 : good < .55 ? 1 : 0, frames = b.kind === 'radar' ? 8 : 4; show(art.building(b.kind, b.side, state, floor(t * (b.kind === 'radar' ? 5 : 4)) % frames), b.x, b.y); if (b.flash > 0 && floor(t * 20) % 2) { c.globalAlpha = .25; c.fillStyle = '#fff'; c.fillRect(X(b.x), Y(b.y), b.w * TILE, b.h * TILE); c.globalAlpha = 1; }
      if (good < .55) for (let n = 0; n < (good < .25 ? 3 : 1); n++) { const fx = b.x + b.w * (.25 + .27 * n), fy = b.y + b.h * (.45 + .13 * (n % 2)); show(art.flame(floor(t * 9 + n) % 4), fx, fy); if (rnd() < .03) bit(s, { what: 'puff', x: fx, y: fy, z: .8, vz: 1.7, vx: .4, life: 1.4 }); }
      if (b.side === 0 && b.making && b.hp > 0) bar(c, X(b.x + b.w / 2) - 20, Y(b.y + b.h) - 5, 40, b.left || 0, '#ffd34a'); if (b.hp > 0 && b.hp < b.maxHp) bar(c, X(b.x + b.w / 2) - 20, Y(b.y + b.h), 40, good); }
    for (const q of w.shots) { const x = mix(q.px ?? q.x, q.x, k), y = mix(q.py ?? q.y, q.y, k), z = mix(q.pz ?? q.z ?? 0, q.z ?? 0, k); if (!seen(x, y, 60)) continue; if (z > .6) { c.fillStyle = 'rgba(20,12,8,.35)'; c.fillRect(X(x) - 2, Y(y) - 1, 4, 2); } const turned = ((round((q.dir || 0) / TAU * 16) % 16) + 16) % 16; show(art.shot(q.kind, turned, floor(t * 14) % 4), x, y - z); if (q.kind === 'rocket' && !s.plain && rnd() < .5) bit(s, { what: 'puff', x, y, z, vz: .4, life: .45 }); }
    for (const b of s.bits) if (b.t >= 0 && seen(b.x, b.y)) drawBit(s, b, show, X, Y);
    for (const m of s.marks) { const q = (t - m.t) / .7; if (m.no) { c.save(); c.translate(X(m.x), Y(m.y)); glyph(c, 'cross', 0, 0, 2, '#ff5a3c'); c.restore(); } else show(art.goMark(min(3, floor(q * 4))), m.x, m.y); }
    for (const g of s.glows) if (g.zone) { c.globalAlpha = .28 * (1 - (t - g.t) / 1.1); c.fillStyle = g.side < 0 ? '#fff' : SIDE_INK[g.side]; c.fillRect(X(g.zone.x), Y(g.zone.y), g.zone.w * TILE, g.zone.h * TILE); c.globalAlpha = 1; } else { const u = unitOf(s, g.id); if (u && floor(t * 9) % 2) show(art.ring(34, 0), u.x, u.y); }
    for (const f of s.fingers.values()) if (f.kind === 'order') { const u = unitOf(s, f.unit); if (u) { const to = tileAt(s, f.x, f.y); arrow(s, X(u.x), Y(u.y), X(to.x), Y(to.y)); const what = R().whatAt(w, to.x, to.y, reach(s)) || {}, z = what.zone !== undefined && w.zones.find(q => q.id === (what.zone.id ?? what.zone)); if (z) show(art.ring(30, 0), z.flag.x, z.flag.y); } }
    if (s.box) { const [x0, y0, x1, y1] = s.box.map(v => round(v / s.z)); c.strokeStyle = '#fff3c4'; c.lineWidth = 1; c.setLineDash([4, 3]); c.strokeRect(min(x0, x1) + .5, min(y0, y1) + .5, abs(x1 - x0), abs(y1 - y0)); c.setLineDash([]); }
    if (s.help && !s.ending) helpNow(s, X, Y, show); if (s.menu) drawMenu(s); if (s.ending) banner(s);
  }
  // dashes along the edges of each territory, in the colour of whoever holds it
  function borders(s, X, Y, seen) {
    const { c, w } = s; for (const z of w.zones) { if (z.x * TILE > s.view.r || (z.x + z.w) * TILE < s.view.l || z.y * TILE > s.view.b || (z.y + z.h) * TILE < s.view.t) continue; c.fillStyle = z.side < 0 ? 'rgba(245,238,220,.5)' : SIDE_INK[z.side]; c.globalAlpha = z.side < 0 ? 1 : .75;
      const x0 = X(z.x) + 1, x1 = X(z.x + z.w) - 3, y0 = Y(z.y) + 1, y1 = Y(z.y + z.h) - 3; for (let x = x0 + 4; x < x1; x += 16) if (x > -12 && x < s.vw) { if (z.y > 0) c.fillRect(x, y0, 8, 2); if (z.y + z.h < w.map.h) c.fillRect(x, y1, 8, 2); } for (let y = y0 + 4; y < y1; y += 16) if (y > -12 && y < s.vh) { if (z.x > 0) c.fillRect(x0, y, 2, 8); if (z.x + z.w < w.map.w) c.fillRect(x1, y, 2, 8); } c.globalAlpha = 1; }
  }
  function drawUnit(s, u, x, y, k, show) {
    const art = A(), { c } = s, t = s.clock, K = R().KINDS[u.kind], firing = u.firing < .18, { map } = s.w, cheer = s.ending && (u.side === 0) === s.ending.won && u.side >= 0;
    if (u.type === 'robot') {
      (u.spots || [u]).slice(0, u.men).forEach((q, i) => { const mx = mix(q.qx ?? q.x, q.x, k), my = mix(q.qy ?? q.y, q.y, k), wet = map.ground[floor(my) * map.w + floor(mx)] === 2 && !onBridge(s.w, mx, my), beat = floor(t * 9 + i * 1.7 + u.id), pose = cheer ? 'cheer' : wet ? 'wade' : q.moving ? 'walk' : firing && (beat + i) % 2 ? 'shoot' : 'stand';
        later(my, () => { show(art.robot(u.kind, u.side, (firing && !q.moving ? u.aim ?? q.dir : q.dir ?? u.dir) | 0, pose, pose === 'walk' ? beat % 4 : pose === 'stand' ? 0 : floor(beat / 2) % 2), mx, my); if (u.flash > 0 && beat % 2) show(art.spark(beat % 4), mx, my - .5); }); });
    } else {
      const dir = u.dir | 0, turned = (u.aim ?? u.dir) | 0, kick = firing ? 1 : 0;
      later(y + .35, () => { if (u.type === 'gun') show(art.gun(u.kind, u.side, turned, kick), x, y); else { const beat = u.moving ? floor(t * 11 + u.id * .7) % 4 : 0; show(art.vehicle(u.kind, u.side, dir, beat), x, y); const top = art.turret(u.kind, u.side, turned, kick, beat); if (top) show(top, x, y); if (u.moving && u.driver) chug(s, u, x, y, dir, beat); } if (u.flash > 0 && floor(t * 20) % 2) show(art.spark(floor(t * 12) % 4), x, y - .5); if (u.hp < u.maxHp * .35 && rnd() < .05) bit(s, { what: 'puff', x, y, z: .7, vz: 1.5, life: .9 }); });
      if (u.side < 0 && u.hp > 0) later(y + 9, () => { const up = round(abs(sin(t * 3 + u.id)) * 3); show(art.arrowTip(), x, y - 1.5 - up / TILE); });   // empty: anyone's
    }
    if (u.side >= 0 && (s.picked.has(u.id) || u.hp < u.maxHp * .99 && u.type !== 'robot')) later(y + 8, () => { c.save(); bar(c, round(x * TILE) - round(s.cam.x) - 10, round(y * TILE) - round(s.cam.y) + 8, 20, u.hp / u.maxHp); c.restore(); }); void K;
  }
  // pat, pat, pat: a small puff from the back and a soft thump each time the body comes down
  function chug(s, u, x, y, dir, beat) { if (beat === u.beat) return; u.beat = beat; if (beat & 1) return; const a = dir * TAU / 8; if (A().treadMark && u.kind !== 'buggy') stamp(s, A().treadMark(dir), x, y); if (!s.plain) bit(s, { what: 'puff', x: x - cos(a) * .8, y: y - sin(a) * .6, z: .5, vx: -cos(a) * .7, vy: -sin(a) * .5, vz: .9, life: .4 }); soundAt(s, 'chug', x, y, .7, .08); }
  const onBridge = (w, x, y) => w.bridges.some(b => !b.broken && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  function drawBit(s, b, show, X, Y) {
    const art = A(), { c } = s, q = b.t / b.life; if (b.what === 'boom') show(art.boom(b.size, min(9, floor(q * 10))), b.x, b.y); else if (b.what === 'puff') show(art.puff(min(5, floor(q * 6))), b.x, b.y - b.z); else if (b.what === 'spark') show(art.spark(min(3, floor(q * 4))), b.x, b.y - b.z); else if (b.what === 'splash') show(art.splash(min(3, floor(q * 4))), b.x, b.y);
    else if (b.what === 'piece') { if (q > .75 && floor(b.t * 12) % 2) return; c.fillStyle = 'rgba(20,12,8,.3)'; if (b.z > .1) c.fillRect(X(b.x) - 2, Y(b.y), 4, 1); show(art.piece(b.side, b.n), b.x, b.y - b.z); } else if (b.what === 'star') { c.fillStyle = b.side < 0 ? '#fff' : SIDE_INK[b.side]; c.fillRect(X(b.x), Y(b.y - b.z), 2, 2); } else if (b.what === 'chip') { c.fillStyle = '#8a7560'; c.fillRect(X(b.x), Y(b.y - b.z), 3, 2); }
  }
  // dots that run along to an arrowhead
  function arrow(s, x0, y0, x1, y1) { const { c } = s, far = hypot(x1 - x0, y1 - y0), n = floor(far / 9), run = (s.clock * 2.5) % 1; if (far < 8) return; for (let i = 0; i < n; i++) { const q = (i + run) / n, x = round(mix(x0, x1, q)), y = round(mix(y0, y1, q)); c.fillStyle = '#2b1a10'; c.fillRect(x - 2, y - 2, 5, 5); c.fillStyle = '#ffe07a'; c.fillRect(x - 1, y - 1, 3, 3); } const a = Math.atan2(y1 - y0, x1 - x0); for (const [colour, more] of [['#2b1a10', 2], ['#ffe07a', 0]]) { c.fillStyle = colour; for (let i = 0; i < 10 + more; i++) { const w = i * .62 + more; for (let j = -w; j <= w; j += 1) c.fillRect(round(x1 - cos(a) * (i - more / 2) - sin(a) * j), round(y1 - sin(a) * (i - more / 2) + cos(a) * j), 2, 2); } } }
  function helpNow(s, X, Y, show) { const u = unitOf(s, s.help.ids[0]), to = aim(s, s.help.target); if (!alive(u) || !to) { s.help = null; return; } const k = (s.clock * .5) % 1.3; show(A().ring(u.type === 'robot' ? 30 : 38, 0), u.x, u.y); arrow(s, X(u.x), Y(u.y), X(mix(u.x, to.x, min(1, k))), Y(mix(u.y, to.y, min(1, k)))); }
  function banner(s) { const { c } = s, t = s.clock - s.ending.t; if (t < 1) return; const text = s.ending.won ? 'WE WON!' : 'THEY WON!', q = A().letters(text, s.ending.won ? '#ffe07a' : '#a8fff0'), z = max(2, floor(s.vw / q.w / 2.2)), w = q.w * z + 28, h = q.h * z + 22, x = round((s.vw - w) / 2), y = round(s.vh * .16 - max(0, 1.25 - t) * 260); put(c, A().panel(w, h, 'plain'), x, y); c.save(); c.translate(x + 14, y + 11); c.scale(z, z); put(c, q, 0, 0); c.restore(); }

  /* ---------- for the tests, and for the menu's pictures ---------- */
  const _screen = (x, y) => { const s = st, b = s.field.getBoundingClientRect(); return [b.left + (x * TILE - s.cam.x) * s.z, b.top + (y * TILE - s.cam.y) * s.z]; };
  const _mini = (x, y) => { const s = st, b = s.side.getBoundingClientRect(), q = miniBox(s); return [b.left + (q.x + x * q.k) * s.pz, b.top + (q.y + y * q.k) * s.pz]; };
  const _button = key => { const s = st, b = s.buttons.find(q => q.key === key), r = s.side.getBoundingClientRect(); return b && [r.left + (b.x + b.w / 2) * s.pz, r.top + (b.y + b.h / 2) * s.pz]; };
  const _next = () => { const s = st; if (!s || s.mode !== 'play' || s.ending) return null; const q = R().suggest(s.w, 0); if (!q || !q.ids.length) return null; const u = unitOf(s, q.ids[0]), to = aim(s, q.target); return u && to ? { from: { x: u.x, y: u.y }, to: { x: to.x, y: to.y }, id: u.id, target: q.target } : null; };
  window.ScrapyardScramble = { start, stop, pause, resume, LINES, _st: () => st, _screen, _mini, _button, _next, _saved: saved, _forget: forget };
})();
