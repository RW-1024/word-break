/* Block Crew: three wooden block friends, One, Two and Three, help a small animal home to its family. They are 1, 2 and 3 blocks high. The way is
   blocked by a gap, a cliff, a high bell, a gate or a big pair of scales. The child drags friends into place, lying end to end or standing on each
   other's heads, and as soon as they make exactly the right amount the blocks light up and are counted, and the animal goes across.
   - makeJourney, makePuzzle, putFriend, takeFriend, checkPuzzle, nextMove: the rules. They draw nothing, so tools/crew-journeys.js can play
     thousands of journeys with them. A "stop" is one obstacle; a "job" is one place in it that needs an amount (level 3 has stops with two jobs).
   - Nobody loses. Too much: the last friend boings back. Too little, and nobody left who fits: they tumble, climb out laughing and can try again.
     Any friend can be taken out again at any time, so there is always a way on.
   - One unit is one block, everywhere. x goes right, y goes up, and the path is at y = 0. Every stop has its own x = 0 at stop.X in the world.
   - The sky and hills are painted once, and each stop's ground is one picture. Friends are made of ready painted blocks with a face drawn on top.
     Time is the game's own: nothing uses setTimeout.
   BlockCrew.start({ root, say(text), sounds, level, hint, seed, onDone({ tries, animal, solved }) })   .pause()   .resume()   .stop()
     tries: 1, and one more for each arrangement that didn't work   solved: how many obstacles
   For tests: ._st()   ._next() the next good move, as places on the screen   ._stepOnly(ms)   ._draw()   ._touch(kind, x, y, id)   ._rules */
(() => {
  'use strict';
  const { PI, sin, cos, hypot, min, max, abs, floor, ceil, round } = Math, TAU = PI * 2;
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
  const FRIENDS = [1, 2, 3], NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six'], capital = t => t[0].toUpperCase() + t.slice(1);

  /* ================= every line it says ================= */
  const LINES = { short: 'Too short!', long: 'Too long!', tall: 'Too tall!', light: 'Too light!', heavy: 'Too heavy!', uhoh: 'Uh oh!', home: 'Home!', hooray: 'Hooray!',
    bunny: 'Let\'s take Bunny home!', duckling: 'Let\'s take Duckling home!', hedgehog: 'Let\'s take Hedgehog home!', bear: 'Let\'s take Bear home!', squirrel: 'Let\'s take Squirrel home!', piglet: 'Let\'s take Piglet home!', fox: 'Let\'s take Fox home!' };
  // counting: 'Three and two... five!', and when part was there already, 'Two, and three more... five!'
  for (const n of FRIENDS) LINES['count' + n] = capital(NUMBER[n]) + '!';
  for (const crew of [[2, 1], [3, 1], [3, 2], [3, 2, 1]]) LINES['count' + crew.join('')] = `${capital(crew.map(n => NUMBER[n]).join(' and '))}... ${NUMBER[crew.reduce((a, b) => a + b)]}!`;
  const MOST_GIVEN = 3;
  for (let given = 1; given <= MOST_GIVEN; given++) for (let more = 1; given + more <= 6; more++) LINES[`more${given}${more}`] = `${capital(NUMBER[given])}, and ${NUMBER[more]} more... ${NUMBER[given + more]}!`;

  /* ================= the rules =================
     A job: { kind, size: how long or high it is altogether, given: how much of it is there already, need: size - given }
       gap     lie end to end as a bridge            bell   stand on each other's heads up to the bell
       gate    stand up to the notch, and hold the gate there     step   be a step this high, on the way up a cliff
       scale   weigh as much as the stones in the other basket
     A stop: { kind, jobs, ledge: how high the path is after it, stones: steps that are there already } */
  const LAST_STOPS = { 1: 4, 2: 5, 3: 6 };
  function makeJourney(level, seed = 1) {
    const rnd = random(seed * 31 + level), pick = list => list[floor(rnd() * list.length)], mix = list => { for (let i = list.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const job = (kind, size, given = 0) => ({ kind, size, given, need: size - given }), one = (kind, size, given) => ({ kind, jobs: [job(kind, size, given)] });
    const cliff = (ledge, missing) => ({ kind: 'step', ledge, stones: [1, 2, 3].filter(h => h < ledge && !missing.includes(h)), jobs: missing.map(h => job('step', h)) });
    const both = (a, b) => ({ kind: 'both', jobs: [a, b] });
    let stops;
    if (level === 1) {
      const first = pick([2, 3]), high = mix(['bell', 'gate', 'scale']);
      stops = [one('gap', first), ...mix([one('gap', ...pick([[3, 1], [3, 2], [4, 1], [4, 2]])), pick([cliff(3, [1, 2]), cliff(3, [2]), cliff(4, [2, 3])]), one(high[0], pick(high[0] === 'scale' ? [2, 3, 4] : [3, 4]))])];
    } else if (level === 2) {
      const tall = mix(['bell', 'gate']), g = pick([1, 2, 3]);
      stops = [one('gap', pick([4, 5, 5])), ...mix([one('gap', ...pick([[5, 1], [5, 2], [6, 1], [6, 2], [6, 3], [5, 3]])), one(tall[0], g + pick([2, 3, 3].filter(n => g + n > 3)), g), pick([one('scale', pick([4, 5, 6])), one('scale', pick([3, 5]))]), pick([cliff(4, [1, 2, 3]), cliff(4, [1, 3]), cliff(4, [2, 3]), one(tall[1], pick([4, 5]))])])];
    } else {
      // two jobs for one crew: what each needs. One of them has part of it done already
      const pairs = mix([[3, 3], [3, 2], [2, 3], [3, 1], [1, 3], [4, 2], [2, 4]]).slice(0, 4), others = mix(['gate', 'bell', 'gate', 'bell']);
      stops = pairs.map(([a, b], i) => { const more = i % 2 ? pick([1, 2]) : 0, under = b < 2 ? 2 : !more && b < 4 ? pick([0, 1, 2]) : 0, gap = job('gap', a + (a + more > 5 ? 1 : more), a + more > 5 ? 1 : more), high = job(others[i], b + under, under); return both(...(others[i] === 'bell' ? [high, gap] : [gap, high])); });
      stops.push(one('scale', pick([4, 5, 6])), cliff(4, [1, 2, 3])); const first = stops.shift(); stops = [first, ...mix(stops)];
    }
    return { level, animal: pick(Object.keys(ANIMALS)), stops };
  }
  // the crew at one stop: crew[j] is who is at job j, in the order they came
  const makePuzzle = stop => ({ stop, crew: stop.jobs.map(() => []) });
  const amount = crew => crew.reduce((a, b) => a + b, 0), left = (p, j) => p.stop.jobs[j].need - amount(p.crew[j]);
  const placeOf = (p, f) => p.crew.findIndex(c => c.includes(f));
  function takeFriend(p, f) { const j = placeOf(p, f); if (j >= 0) p.crew[j].splice(p.crew[j].indexOf(f), 1); return j; }
  // 'fits', 'right' (exactly enough now) or 'over': then it isn't left there
  function putFriend(p, f, j) { takeFriend(p, f); if (f > left(p, j)) return 'over'; p.crew[j].push(f); return left(p, j) ? 'fits' : 'right'; }
  // 'solved'; 'open': somebody who's free still fits somewhere; 'short': nobody does, so jobs (the unfinished ones with somebody in) come down; 'stuck': the same, but there's only what is right already
  function checkPuzzle(p) {
    const undone = p.crew.map((c, j) => j).filter(j => left(p, j)); if (!undone.length) return { is: 'solved' };
    const free = FRIENDS.filter(f => placeOf(p, f) < 0); if (undone.some(j => free.some(f => f <= left(p, j)))) return { is: 'open' };
    const jobs = undone.filter(j => p.crew[j].length); return { is: jobs.length ? 'short' : 'stuck', jobs };
  }
  // every way to do it: [where One goes, where Two goes, where Three goes], -1 for nowhere
  function solutions(stop) {
    const out = [], n = stop.jobs.length; for (let a = -1; a < n; a++) for (let b = -1; b < n; b++) for (let c = -1; c < n; c++) { const at = [a, b, c]; if (stop.jobs.every((q, j) => q.need === FRIENDS.reduce((sum, f) => sum + (at[f - 1] === j ? f : 0), 0))) out.push(at); }
    return out;
  }
  // how many moves to the nearest way to do it, and the first one: { moves, f, to }, to -1 for out of there
  function nextMove(p) {
    let best = null; for (const at of solutions(p.stop)) { const wrong = FRIENDS.filter(f => at[f - 1] !== placeOf(p, f)); if (!best || wrong.length < best.wrong.length) best = { at, wrong }; }
    if (!best || !best.wrong.length) return null; const inTheWay = best.wrong.find(f => placeOf(p, f) >= 0), f = inTheWay || best.wrong[best.wrong.length - 1], to = best.at[f - 1];
    return { moves: best.wrong.length, f, to: to >= 0 && f <= left(p, to) ? to : -1 };
  }
  // 'Three and two... five!'
  const countLine = (job, crew) => job.given ? `more${job.given}${amount(crew)}` : 'count' + crew.slice().sort((a, b) => b - a).join('');

  /* ================= where things are ================= */
  const WAIT_X = [0, .85, 2.05, 3.25], ANIMAL_X = 4.35, FIRST_X = 5.1, SCALE_UP = 1.6, DEEP = 2.15, PAN = 3.3, BEAM_Y = 5.15;
  function layOut(stops) {
    let X = 0;
    for (const s of stops) {
      let x = FIRST_X, tall = 3.5; s.X = X; s.gates = []; s.ledge = s.ledge || 0;
      if (s.kind === 'home') { s.W = 12.5; s.pitch = 24; s.H = 5.2; s.exit = 7; continue; }
      if (s.kind === 'step') { for (let h = 1; h < s.ledge; h++) { const q = s.jobs.find(q => q.size === h); if (q) q.x = x + h - 1; } s.ledgeX = x + s.ledge - 1; x = s.ledgeX + 2.1; tall = s.ledge + 2.9; }
      else if (s.kind === 'scale') { const q = s.jobs[0]; x = 4.75; q.x = x; s.basketX = x + PAN + .55; s.ledge = SCALE_UP; s.ledgeX = s.basketX + PAN + .15; x = s.ledgeX + 2; tall = 6.9; }
      else for (const q of s.jobs) {
        q.x = x;
        if (q.kind === 'gap') { q.side = (q.size + q.given + s.jobs.length) % 2 ? 1 : -1; x += q.size + 1; }   // side: which end the log is at
        if (q.kind === 'gate') { q.gateX = x + 1.3; x += 3.3; tall = max(tall, q.size + 1.3); }
        if (q.kind === 'bell') { if (s.jobs.length > 1) x += 2; else { s.gates.push(x + 2.5); x += 4; } tall = max(tall, q.size + 1.8); }
      }
      if (s.kind === 'both' && s.jobs[0].kind === 'bell') { s.gates.push(x - .15); x += 1.1; }
      s.W = x + .35; s.H = tall; s.exit = x - .55; s.pitch = s.W + 2.4 + s.ledge * .9; X += s.pitch;
    }
    return stops;
  }
  // how high the path is, x from the stop's own start (over a gap it's where the path would be)
  const groundAt = (s, x) => !s.ledge || x < s.ledgeX ? 0 : x < s.exit + .5 ? s.ledge : s.ledge * (1 - ease((x - s.exit - .5) / (s.pitch - .4 - s.exit - .5)));
  // friends and stones in a basket, in rows of 3, the longest first: [[x of the middle, row]] for each
  function rowsOf(list) { const rows = []; return list.map(n => { let r = rows.findIndex(w => w + n <= 3); if (r < 0) { r = rows.length; rows.push(0); } const x = rows[r] + n / 2; rows[r] += n; return [x, r]; }); }

  /* ================= the friends =================
     Drawn around the middle of the whole friend, one unit to a block. pose: { bend: how far the top leans, fold: 1 when the ears are tucked away,
     blink, mood: '' 'happy' 'wow' 'oops', look: [x, y], step: where the boots are in a stride, flop: how far the ears trail } */
  const LOOKS = {
    1: { wood: ['#3fb7ae', '#2a958f', '#1f7671'], light: '#8be0d6', scarf: '#f4c95d', scarf2: '#dca53a', boot: '#6b4a8f' },
    2: { wood: ['#9a62b5', '#7d4699', '#5f3279'], light: '#cda0e2', scarf: '#a9e3b5', scarf2: '#74c28b', boot: '#2f7f86' },
    3: { wood: ['#f58a93', '#df6a78', '#b94c5e'], light: '#ffc4c6', scarf: '#5b78c9', scarf2: '#43599f', boot: '#7a5138' },
  };
  function roundBox(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const dot = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  const BLOCK_PX = 150;
  // one painted wooden block, a little bigger than it is so its edge isn't cut
  function blockPicture(paint) { const c = canvas(BLOCK_PX * 1.1, BLOCK_PX * 1.1), g = c.getContext('2d'); g.scale(BLOCK_PX, BLOCK_PX); g.translate(.55, .55); paint(g); return c; }
  function woodBlock(g, [face, edge, dark], light, seed) {
    const rnd = random(seed), down = g.createLinearGradient(0, -.5, 0, .5); down.addColorStop(0, light); down.addColorStop(.14, face); down.addColorStop(.8, face); down.addColorStop(1, edge);
    roundBox(g, -.495, -.495, .99, .99, .13); g.fillStyle = dark; g.fill(); roundBox(g, -.465, -.47, .93, .92, .11); g.fillStyle = down; g.fill();
    g.save(); g.clip(); g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const y = -.42 + i * .16 + rnd() * .05, sag = (rnd() - .5) * .1; g.strokeStyle = i % 2 ? '#ffffff1f' : '#00000014'; g.lineWidth = .018 + rnd() * .016; g.beginPath(); g.moveTo(-.5, y); g.bezierCurveTo(-.2, y + sag, .15, y - sag, .5, y + sag * .5); g.stroke(); }
    if (seed % 3 === 0) { g.strokeStyle = '#00000017'; g.lineWidth = .016; for (const r of [.05, .085]) { g.beginPath(); g.ellipse(.27, .25, r * 1.5, r, .1, 0, TAU); g.stroke(); } }
    g.restore(); g.strokeStyle = light + 'b0'; g.lineWidth = .03; g.beginPath(); g.moveTo(-.34, -.425); g.lineTo(.3, -.425); g.stroke(); g.fillStyle = '#ffffff70'; dot(g, .385, -.37, .035, .025, .6);
  }
  function stoneBlock(g, seed) {
    const rnd = random(seed + 50); roundBox(g, -.495, -.495, .99, .99, .2); g.fillStyle = '#6f7589'; g.fill(); const down = g.createLinearGradient(0, -.5, 0, .5); down.addColorStop(0, '#d3d7e2'); down.addColorStop(.2, '#b4bacb'); down.addColorStop(1, '#8c93a8'); roundBox(g, -.46, -.47, .92, .91, .17); g.fillStyle = down; g.fill();
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#ffffff40' : '#5a607a2e'; dot(g, (rnd() - .5) * .7, (rnd() - .5) * .7, .02 + rnd() * .05, .015 + rnd() * .03, rnd()); }
    g.fillStyle = '#7fae5f'; g.beginPath(); g.moveTo(-.44, -.38); g.quadraticCurveTo(-.4, -.49, -.25, -.48); g.lineTo(.1, -.48); g.quadraticCurveTo(.02, -.36, -.08, -.4); g.quadraticCurveTo(-.16, -.28, -.25, -.38); g.quadraticCurveTo(-.34, -.27, -.44, -.38); g.fill();
  }
  // a slice of a log, lying down, one unit long
  function logBlock(g, seed) {
    const down = g.createLinearGradient(0, -.47, 0, .47); down.addColorStop(0, '#c79a66'); down.addColorStop(.45, '#a87646'); down.addColorStop(1, '#73492a'); g.fillStyle = '#5b3820'; g.fillRect(-.5, -.49, 1, .98); g.fillStyle = down; g.fillRect(-.485, -.46, .97, .92);
    const rnd = random(seed + 9); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y = -.38 + rnd() * .76, x = -.42 + rnd() * .5; g.strokeStyle = rnd() < .5 ? '#5b38204d' : '#e8c08c59'; g.lineWidth = .025; g.beginPath(); g.moveTo(x, y); g.lineTo(x + .12 + rnd() * .25, y + .01); g.stroke(); }
    g.fillStyle = '#7fb35c'; dot(g, -.2 + rnd() * .3, -.45, .17, .045); g.strokeStyle = '#4a2c17'; g.lineWidth = .03; g.beginPath(); g.moveTo(.487, -.46); g.lineTo(.487, .46); g.stroke();
  }
  let art = null;
  function makeArt() {
    const a = { wood: {}, stone: [], log: [] };
    for (const n of FRIENDS) a.wood[n] = Array.from({ length: n }, (_, i) => blockPicture(g => { const L = LOOKS[n]; woodBlock(g, L.wood, L.light, n * 7 + i * 5);
      if (n === 2 && i === 0) { g.fillStyle = '#ffffff3d'; for (const [x, y] of [[-.3, -.25], [.32, .3], [.33, -.22], [-.33, .22]]) dot(g, x, y, .06); }   // spots
      if (n === 3 && i === 1) { g.fillStyle = '#ffffff42'; for (const y of [-.2, .04, .28]) { roundBox(g, -.465, y - .05, .93, .1, .01); g.fill(); } }   // stripes
      if (i === 0) { g.fillStyle = '#fff4dc'; dot(g, 0, -.02, .2, .19); g.strokeStyle = L.wood[2]; g.globalAlpha = .55; g.lineWidth = .02; g.stroke(); g.globalAlpha = 1; if (n > 1) { numeral(g, n, 0, -.02, .28, L.wood[2]); } }
    })); a.wood[1][0] = blockPicture(g => woodBlock(g, LOOKS[1].wood, LOOKS[1].light, 8));   // One's tummy is its face, so its number is on its boot
    for (let i = 0; i < 4; i++) { a.stone.push(blockPicture(g => stoneBlock(g, i))); a.log.push(blockPicture(g => logBlock(g, i))); }
    return a;
  }
  // numbers are set at a big size and scaled, as some browsers won't do tiny type
  function numeral(g, n, x, y, size, colour) { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.font = '800 100px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = colour; g.fillText(n, 0, 36); g.restore(); }
  const blockAt = (g, pic, x, y) => g.drawImage(pic, x - .55, y - .55, 1.1, 1.1);

  function friendDraw(g, n, pose) {
    const L = LOOKS[n], H = n / 2, { bend = 0, fold = 0, step = 0, flop = 0, look = [0, 0], mood = '', blink = 0, arms = 0 } = pose, at = i => bend * ((i + .5) / n) ** 1.5, topY = i => H - .5 - i, head = n - 1, hx = at(head), hy = topY(head);
    // ears, behind the head
    if (fold < .98) { g.save(); g.translate(hx, hy - .42); g.scale(1, 1 - fold);
      if (n === 1) { g.strokeStyle = '#4d8b3f'; g.lineWidth = .06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, .05); g.quadraticCurveTo(.01, -.06, flop * .1, -.14); g.stroke(); for (const side of [-1, 1]) { g.save(); g.translate(flop * .1, -.13); g.rotate(side * (.95 + .1 * sin(step * 2)) + flop * .4); g.fillStyle = side < 0 ? '#8fcb5e' : '#76b84c'; g.beginPath(); g.moveTo(0, .03); g.quadraticCurveTo(.16, -.14, 0, -.36); g.quadraticCurveTo(-.16, -.14, 0, .03); g.fill(); g.strokeStyle = '#4d8b3f'; g.lineWidth = .02; g.beginPath(); g.moveTo(0, -.02); g.lineTo(0, -.26); g.stroke(); g.restore(); } }
      if (n === 2) for (const side of [-1, 1]) { g.fillStyle = L.wood[2]; dot(g, side * .29 + flop * .05, -.07, .185, .185); g.fillStyle = L.wood[0]; dot(g, side * .29 + flop * .05, -.065, .155, .155); g.fillStyle = '#f3b6d0'; dot(g, side * .29 + flop * .05, -.05, .085, .09); }
      g.restore(); }
    // boots
    for (const side of [-1, 1]) { const up = max(0, sin(step + (side > 0 ? PI : 0))) * .09; g.fillStyle = '#0000002e'; roundBox(g, side * .25 - .21, H - .17 - up, .44, .18, .08); g.fill(); }
    for (let i = 0; i < n; i++) blockAt(g, art.wood[n][i], at(i), topY(i));
    for (const side of [-1, 1]) { const up = max(0, sin(step + (side > 0 ? PI : 0))) * .1, bx = side * .24; g.fillStyle = L.boot; roundBox(g, bx - .19, H - .2 - up, .4, .2, .09); g.fill(); g.fillStyle = '#ffffff38'; roundBox(g, bx - .15, H - .185 - up, .3, .05, .025); g.fill(); if (n === 1 && side > 0) numeral(g, 1, bx + .01, H - .095 - up, .17, '#fff4dc'); }
    // Three's long ears hang down its sides, in front
    if (n === 3) for (const side of [-1, 1]) { g.save(); g.translate(hx + side * .4, hy - .4); g.rotate(-side * (.16 + .5 * (1 - fold) * abs(flop)) + flop * .5); const long = lerp(.6, .46, fold); g.fillStyle = L.wood[2]; roundBox(g, -.1, -.06, .2, long + .03, .1); g.fill(); g.fillStyle = L.wood[1]; roundBox(g, -.08, -.045, .16, long - .01, .08); g.fill(); g.fillStyle = '#ffd7d0'; roundBox(g, -.04, .1, .08, long - .22, .04); g.fill(); g.restore(); }
    // a scarf where the head meets the body
    const sy = n === 1 ? H - .27 : hy + .47, sx = n === 1 ? hx : (hx + at(head - 1)) / 2; g.fillStyle = L.scarf2; roundBox(g, sx - .47, sy - .055, .94, .14, .06); g.fill(); g.fillStyle = L.scarf; roundBox(g, sx - .47, sy - .07, .94, .12, .06); g.fill();
    g.save(); g.translate(sx - .24, sy); g.rotate(.12 + flop * .6); g.fillStyle = L.scarf2; roundBox(g, -.065, 0, .15, n === 1 ? .17 : .3, .03); g.fill(); g.fillStyle = L.scarf; roundBox(g, -.08, 0, .14, n === 1 ? .15 : .27, .03); g.fill(); g.fillStyle = L.scarf2; dot(g, 0, .01, .085, .075); g.restore();
    // mittens, when they're carried or cheering
    if (arms > .02) for (const side of [-1, 1]) { const ay = n === 1 ? .12 : hy + .62; g.save(); g.translate(hx + side * .46, ay); g.rotate(side * (-.4 - arms * 1.5) * -1); g.fillStyle = L.wood[1]; roundBox(g, -.05, -.02, .1, .2 * arms, .05); g.fill(); g.fillStyle = L.boot; dot(g, 0, .22 * arms, .085); g.restore(); }
    faceDraw(g, n, hx, hy, look, mood, blink);
  }
  function faceDraw(g, n, x, y, look, mood, blink) {
    g.save(); g.translate(x, y - (n === 1 ? .04 : 0)); const wide = [0, .2, .19, .17][n], lx = look[0] * .035, ly = look[1] * .03, ey = -.08; g.lineCap = g.lineJoin = 'round';
    g.fillStyle = n === 3 ? '#d9405a59' : '#ff8fb06b'; for (const side of [-1, 1]) dot(g, side * .33, .1, .075, .05);
    for (const side of [-1, 1]) { const ex = side * wide;
      if (mood === 'happy' || blink > .5) { g.strokeStyle = '#2d2440'; g.lineWidth = .042; g.beginPath(); if (mood === 'happy') g.arc(ex, ey + .04, .075, PI * 1.1, PI * 1.9); else { g.moveTo(ex - .07, ey + .01); g.quadraticCurveTo(ex, ey + .05, ex + .07, ey + .01); } g.stroke(); continue; }
      const r = mood === 'wow' ? 1.14 : 1; g.fillStyle = '#fffdf6'; dot(g, ex, ey, .105 * r, (n === 3 ? .135 : .12) * r); g.fillStyle = '#2d2440'; dot(g, ex + lx, ey + ly + .01, .062, .075); g.fillStyle = '#fff'; dot(g, ex + lx + .022, ey + ly - .022, .024);
      if (n === 2 && mood !== 'wow') { g.fillStyle = LOOKS[2].wood[0]; g.beginPath(); g.ellipse(ex, ey, .115, .13, 0, PI * 1.2, PI * 1.8); g.closePath(); g.fill(); g.strokeStyle = LOOKS[2].wood[2]; g.lineWidth = .022; g.beginPath(); g.moveTo(ex - .1, ey - .06); g.quadraticCurveTo(ex, ey - .1, ex + .1, ey - .06); g.stroke(); }   // Two is the calm one
      if (n === 3) { g.strokeStyle = LOOKS[3].wood[2]; g.lineWidth = .035; g.beginPath(); g.moveTo(ex - .07, ey - .19 - (mood === 'oops' ? side * .03 : 0)); g.quadraticCurveTo(ex, ey - .23, ex + .07, ey - .19 + (mood === 'oops' ? side * .03 : 0)); g.stroke(); }
    }
    g.strokeStyle = '#2d2440'; g.lineWidth = .036;
    if (mood === 'wow') { g.fillStyle = '#7a2440'; dot(g, 0, .17, .055, .07); } else if (mood === 'oops') { g.beginPath(); g.moveTo(-.09, .17); g.quadraticCurveTo(-.045, .12, 0, .165); g.quadraticCurveTo(.045, .21, .09, .16); g.stroke(); }
    else if (mood === 'happy') { g.fillStyle = '#7a2440'; g.beginPath(); g.moveTo(-.12, .09); g.quadraticCurveTo(0, .11, .12, .09); g.quadraticCurveTo(.1, .25, 0, .25); g.quadraticCurveTo(-.1, .25, -.12, .09); g.fill(); g.fillStyle = '#ff8d9c'; dot(g, 0, .215, .05, .025); }
    else { g.beginPath(); g.arc(0, .07, [0, .09, .075, .11][n], PI * .15, PI * .85); g.stroke(); if (n === 1) { g.fillStyle = '#fff'; roundBox(g, -.03, .155, .06, .05, .01); g.fill(); } }
    g.fillStyle = LOOKS[n].wood[2]; if (n > 1) dot(g, 0, .04, .035, .026); g.restore();
  }

  /* ================= the animals =================
     All the same build, side on and looking a little towards us: feet at 0, 0, facing right, about one unit high. */
  const ANIMALS = {
    bunny: { home: 'burrow', fur: '#f1e2cf', shade: '#d3b797', belly: '#fffaf0', ear: 'long', inner: '#f6b3bd', tail: 'puff', nose: '#e77f93' },
    duckling: { home: 'pond', fur: '#ffd95e', shade: '#e9ae35', belly: '#ffeda6', ear: 'tuft', inner: '#ffd95e', tail: 'point', beak: '#f58b3c', feet: '#f58b3c' },
    hedgehog: { home: 'leaves', fur: '#f0cfa6', shade: '#c99b6b', belly: '#fbe7cb', ear: 'small', inner: '#dca084', tail: 'none', nose: '#3c2c2a', quills: '#8a624a' },
    bear: { home: 'cave', fur: '#a8744c', shade: '#7f5333', belly: '#d8ae82', ear: 'round', inner: '#d8ae82', tail: 'puff', nose: '#3b2620', snout: '#e5c39c' },
    squirrel: { home: 'hollow', fur: '#d9834a', shade: '#ad5e2c', belly: '#fbe3c6', ear: 'pointed', inner: '#8c4822', tail: 'curl', nose: '#4a2a1c' },
    piglet: { home: 'barn', fur: '#f9b9c4', shade: '#dd8a9c', belly: '#fdd6dc', ear: 'flop', inner: '#e58da1', tail: 'twist', nose: '#b9566f', snout: '#f08ea3' },
    fox: { home: 'den', fur: '#ec8a45', shade: '#b95f26', belly: '#fff3e2', ear: 'pointed', inner: '#54342c', tail: 'bush', nose: '#33242a', snout: '#fff3e2' },
  };
  // pose: { step, go: 0 standing to 1 walking, mood, blink, paw: 0 to 1 testing with a paw, look }
  function animalDraw(g, name, pose = {}) {
    const A = ANIMALS[name], { step = 0, go = 0, mood = '', blink = 0, paw = 0, look = 0, t = 0 } = pose, bob = go * abs(sin(step)) * .05, wag = sin(t * (mood === 'happy' ? 14 : 3)) * (mood === 'happy' ? .25 : .08); g.lineCap = g.lineJoin = 'round';
    const leg = (x, phase, back) => { const s = sin(step + phase) * go, up = max(0, cos(step + phase)) * go * .07; g.fillStyle = back ? A.shade : A.feet || A.fur; if (A.feet) { g.fillStyle = A.feet; g.fillRect(x + s * .08 - .025, -.17 - up, .05, .14); dot(g, x + s * .1 + .04, -.03 - up, .09, .035); } else { roundBox(g, x + s * .1 - .07, -.24 - up, .15, .24, .07); g.fill(); g.fillStyle = back ? A.shade : A.belly; if (!back) dot(g, x + s * .1 + .02, -.035 - up, .07, .035); } };
    g.save(); g.translate(0, -bob);
    // tail
    g.save(); g.translate(-.34, -.32); g.rotate(wag); g.fillStyle = A.shade; g.strokeStyle = A.shade;
    if (A.tail === 'puff') { g.fillStyle = A.belly; dot(g, -.02, -.02, .1); } if (A.tail === 'point') { g.fillStyle = A.fur; g.beginPath(); g.moveTo(.1, -.1); g.quadraticCurveTo(-.12, -.1, -.16, -.2); g.quadraticCurveTo(-.12, .08, .1, .1); g.fill(); }
    if (A.tail === 'curl') { g.fillStyle = A.shade; g.beginPath(); g.moveTo(.08, .14); g.bezierCurveTo(-.4, .16, -.36, -.5, -.1, -.56); g.bezierCurveTo(.1, -.58, .1, -.32, -.03, -.34); g.bezierCurveTo(-.02, -.2, .1, -.12, .08, .14); g.fill(); g.fillStyle = A.fur; g.beginPath(); g.moveTo(.02, .06); g.bezierCurveTo(-.28, .06, -.26, -.42, -.08, -.47); g.bezierCurveTo(-.14, -.28, -.02, -.1, .02, .06); g.fill(); }
    if (A.tail === 'bush') { g.fillStyle = A.fur; g.beginPath(); g.moveTo(.08, .06); g.bezierCurveTo(-.2, .22, -.5, .0, -.46, -.28); g.bezierCurveTo(-.3, -.2, -.1, -.24, .08, -.08); g.fill(); g.fillStyle = A.belly; g.beginPath(); g.moveTo(-.46, -.28); g.bezierCurveTo(-.49, -.12, -.44, -.01, -.36, .05); g.quadraticCurveTo(-.33, -.08, -.28, -.19); g.quadraticCurveTo(-.38, -.22, -.46, -.28); g.fill(); }
    if (A.tail === 'twist') { g.lineWidth = .045; g.beginPath(); g.moveTo(.06, 0); g.bezierCurveTo(-.08, -.02, -.1, -.16, -.02, -.14); g.bezierCurveTo(.04, -.1, -.08, -.02, -.14, -.08); g.stroke(); }
    g.restore();
    leg(-.16, PI, true); if (!A.feet) leg(.17, 0, true);
    if (A.quills) { g.fillStyle = A.quills; spikes(g, -.1, -.38, .44, .37); g.fillStyle = '#a67c5f'; spikes(g, -.1, -.36, .34, .28, 9); }
    // body
    g.fillStyle = A.shade; dot(g, -.03, -.325, .36, .25); g.fillStyle = A.quills ? A.quills : A.fur; dot(g, -.03, -.34, .345, .235); if (A.quills) { g.fillStyle = '#c69a78'; for (const [x, y] of [[-.22, -.42], [-.06, -.5], [-.14, -.32], [-.28, -.28]]) { g.beginPath(); g.moveTo(x - .03, y + .05); g.lineTo(x - .05, y - .05); g.lineTo(x + .03, y + .03); g.fill(); } } g.fillStyle = A.belly; dot(g, .08, -.25, .2, .12);
    if (A.beak) { g.fillStyle = A.shade; g.save(); g.translate(-.08, -.37); g.rotate(mood === 'happy' ? -.5 + sin(t * 24) * .3 : .08); dot(g, -.06, 0, .17, .1); g.restore(); }
    leg(-.2, 0); if (paw) { g.save(); g.translate(.2, -.2); g.rotate(-1.1 * paw + sin(t * 12) * .25 * paw); g.fillStyle = A.feet || A.fur; roundBox(g, -.07, 0, .15, .26, .07); g.fill(); g.restore(); } else leg(.2, PI);
    // head
    g.translate(.17, -.66 + sin(t * 2) * .008); g.rotate(paw * .18 + (mood === 'happy' ? sin(t * 9) * .05 : 0));
    const ears = (x, tilt, back) => { g.save(); g.translate(x, -.2); g.rotate(tilt - wag * .3); g.fillStyle = back ? A.shade : A.fur;
      if (A.ear === 'long') { const droop = mood === 'oops' ? .5 : 0; g.rotate(-droop); dot(g, 0, -.24, .085, .27); g.fillStyle = A.inner; dot(g, .01, -.23, .042, .19); } if (A.ear === 'round') { dot(g, 0, -.06, .12); g.fillStyle = A.inner; dot(g, .005, -.05, .065); } if (A.ear === 'small') { dot(g, 0, -.02, .08); g.fillStyle = A.inner; dot(g, .005, -.01, .045); }
      if (A.ear === 'pointed') { g.beginPath(); g.moveTo(-.12, .06); g.quadraticCurveTo(-.06, -.15, 0, -.24); g.quadraticCurveTo(.09, -.12, .12, .06); g.fill(); g.fillStyle = A.inner; g.beginPath(); g.moveTo(-.055, .03); g.quadraticCurveTo(-.02, -.1, .005, -.15); g.quadraticCurveTo(.05, -.06, .06, .03); g.fill(); }
      if (A.ear === 'flop') { g.fillStyle = back ? A.shade : A.inner; g.beginPath(); g.moveTo(-.12, .04); g.quadraticCurveTo(-.06, -.17, .1, -.12); g.quadraticCurveTo(.2, -.02, .15, .12); g.quadraticCurveTo(.06, .02, -.12, .04); g.fill(); }
      if (A.ear === 'tuft' && !back) { g.strokeStyle = A.shade; g.lineWidth = .04; for (const a of [-.5, 0, .5]) { g.beginPath(); g.moveTo(.06, -.06); g.quadraticCurveTo(.06 + a * .1, -.14, .06 + a * .24, -.17); g.stroke(); } } g.restore(); };
    if (A.quills) { g.fillStyle = A.quills; spikes(g, -.08, -.04, .34, .33); } ears(-.17, -.3, true); ears(.13, .22, false);
    g.fillStyle = A.shade; dot(g, 0, .012, .325, .292); g.fillStyle = A.fur; dot(g, 0, 0, .315, .28); g.fillStyle = A.belly; if (A.snout !== '#f08ea3' && !A.beak) dot(g, .1, .12, .18, .13);
    g.fillStyle = '#ff7f9a66'; dot(g, -.14, .09, .06, .042); dot(g, .28, .09, .04, .04);
    const lx = .012 + look * .018; for (const ex of [-.05, .19]) { if (mood === 'happy' || blink > .5) { g.strokeStyle = '#33232e'; g.lineWidth = .035; g.beginPath(); g.arc(ex, mood === 'happy' ? .0 : -.05, .05, mood === 'happy' ? PI * 1.1 : .2, mood === 'happy' ? PI * 1.9 : PI - .2); g.stroke(); } else { g.fillStyle = '#33232e'; dot(g, ex + lx, -.02, .05, .064); g.fillStyle = '#fff'; dot(g, ex + lx + .017, -.043, .02); } if (mood === 'oops') { g.strokeStyle = A.shade; g.lineWidth = .03; g.beginPath(); g.moveTo(ex - .05, -.12 + (ex < .1 ? .01 : -.03)); g.lineTo(ex + .05, -.12 + (ex < .1 ? -.03 : .01)); g.stroke(); } }
    if (A.beak) { const open = mood === 'happy' ? .05 : 0; g.fillStyle = '#d96f25'; dot(g, .17, .1 + open, .1, .045); g.fillStyle = A.beak; g.beginPath(); g.moveTo(.06, .08); g.quadraticCurveTo(.16, -.01, .32, .075); g.quadraticCurveTo(.2, .125, .06, .08); g.fill(); }
    else { if (name === 'piglet') { g.fillStyle = A.snout; dot(g, .12, .085, .1, .075); g.fillStyle = A.nose; dot(g, .085, .085, .018, .028); dot(g, .155, .085, .018, .028); } else { g.fillStyle = A.nose; dot(g, .125, .055, .042, .032); }
      g.strokeStyle = '#33232e'; g.lineWidth = .025; const my = name === 'piglet' ? .175 : .1; if (mood === 'happy') { g.fillStyle = '#8e3046'; g.beginPath(); g.moveTo(.05, my + .01); g.quadraticCurveTo(.125, my + .05, .2, my + .01); g.quadraticCurveTo(.18, my + .11, .125, my + .11); g.quadraticCurveTo(.07, my + .11, .05, my + .01); g.fill(); } else if (mood === 'oops') { g.beginPath(); g.arc(.125, my + .09, .04, PI * 1.15, PI * 1.85); g.stroke(); } else { g.beginPath(); g.arc(.09, my, .037, .1, PI * .9); g.stroke(); g.beginPath(); g.arc(.16, my, .037, PI * .1, PI * .9); g.stroke(); } }
    g.restore();
  }
  function spikes(g, x, y, rx, ry, n = 13) { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = PI * .62 + i / (n * 2) * PI * 1.12, r = i % 2 ? 1.16 : .9; g.lineTo(x + cos(a) * rx * r, y + sin(a) * ry * r); } g.closePath(); g.fill(); }

  /* ================= the countryside ================= */
  const THEMES = [
    { sky: ['#8fd3f2', '#c9ecf5', '#fdf3d6'], sun: '#fff3b8', far: '#a9d3c9', mid: '#8cc7a4', near: '#6fb583', grass: '#7cc35a', grass2: '#58a044', soil: ['#b98557', '#9a6a43', '#7c5236'], pit: ['#5d5470', '#3f3a58'], leaf: ['#5ea553', '#74b95f', '#4b8f4b'], flower: ['#ffffff', '#ffd166', '#f78fb3'] },
    { sky: ['#f7b38a', '#fbd5a8', '#fff1cf'], sun: '#fff6cc', far: '#d9b7a8', mid: '#c9a77f', near: '#b0a365', grass: '#b8b84e', grass2: '#8f9639', soil: ['#b1754d', '#8f5a3c', '#70442f'], pit: ['#63455c', '#432f47'], leaf: ['#e08c3c', '#d96d3a', '#ecb04a'], flower: ['#fff2d8', '#ff9f68', '#e86a7a'] },
    { sky: ['#b7b5ee', '#e2cdf0', '#ffe6e6'], sun: '#fffbe0', far: '#bdbbe2', mid: '#a3bcd0', near: '#86b7a8', grass: '#82c487', grass2: '#58a06d', soil: ['#a67b70', '#875f5b', '#694848'], pit: ['#4f4a75', '#383458'], leaf: ['#f2a7c3', '#f7bfd2', '#e58db0'], flower: ['#fff', '#ffe08a', '#c79bea'] },
    { sky: ['#68c3d4', '#a9e2dc', '#eef9d9'], sun: '#fffad0', far: '#8dccc4', mid: '#6cb9a0', near: '#52a67f', grass: '#8ccf52', grass2: '#5fa83c', soil: ['#c29660', '#a17747', '#7d5a38'], pit: ['#49596f', '#323f57'], leaf: ['#3f9a68', '#57b072', '#2f8260'], flower: ['#fff', '#ffcf5a', '#ff8a7a'] },
  ];
  const hillLine = (x, W, tops) => tops.reduce((y, [n, high, at]) => y + high * sin(TAU * (n * x / W) + at), 0);
  function paintSky(c, theme) {
    const g = c.getContext('2d', { alpha: false }), w = c.width, h = c.height, down = g.createLinearGradient(0, 0, 0, h * .8); theme.sky.forEach((col, i) => down.addColorStop(i / 2, col)); g.fillStyle = down; g.fillRect(0, 0, w, h);
    const sx = w * .8, sy = h * .2, glow = g.createRadialGradient(sx, sy, 0, sx, sy, h * .5); glow.addColorStop(0, theme.sun); glow.addColorStop(.13, theme.sun); glow.addColorStop(.17, theme.sun + '88'); glow.addColorStop(1, theme.sun + '00'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
  }
  function tree(g, x, y, size, leaf, rnd, kind = floor(rnd() * 3)) {
    g.save(); g.translate(x, y); g.scale(size, size); g.fillStyle = '#7b5640'; roundBox(g, -.09, -1.1, .18, 1.14, .05); g.fill(); g.fillStyle = '#00000022'; g.fillRect(.02, -1.1, .07, 1.1);
    if (kind === 0) { g.fillStyle = leaf[2]; for (const [u, v, r] of [[-.4, -1.25, .42], [.4, -1.25, .42], [0, -1.65, .5]]) dot(g, u, v, r); g.fillStyle = leaf[0]; for (const [u, v, r] of [[-.42, -1.32, .36], [.36, -1.33, .36], [-.04, -1.72, .43]]) dot(g, u, v, r); g.fillStyle = leaf[1]; for (const [u, v, r] of [[-.5, -1.42, .17], [-.14, -1.86, .22], [.28, -1.45, .15]]) dot(g, u, v, r); }
    else if (kind === 1) { for (const [v, r] of [[-.75, .62], [-1.25, .5], [-1.7, .36]]) { g.fillStyle = leaf[2]; g.beginPath(); g.moveTo(-r, v); g.quadraticCurveTo(0, v + .2, r, v); g.quadraticCurveTo(.1, v - .35, 0, v - .8); g.quadraticCurveTo(-.1, v - .35, -r, v); g.fill(); g.fillStyle = leaf[0]; g.beginPath(); g.moveTo(-r, v); g.quadraticCurveTo(-.2, v + .1, .1, v + .08); g.quadraticCurveTo(0, v - .4, 0, v - .8); g.quadraticCurveTo(-.1, v - .35, -r, v); g.fill(); } }
    else { g.fillStyle = leaf[2]; dot(g, 0, -1.45, .5, .72); g.fillStyle = leaf[0]; dot(g, -.05, -1.5, .43, .64); g.fillStyle = leaf[1]; dot(g, -.17, -1.75, .17, .26, .3); }
    g.restore();
  }
  const bush = (g, x, y, size, leaf) => { g.fillStyle = leaf[2]; for (const [u, v, r] of [[-.42, -.14, .3], [.42, -.14, .3], [0, -.3, .4]]) dot(g, x + u * size, y + v * size, r * size); g.fillStyle = leaf[0]; for (const [u, v, r] of [[-.43, -.19, .24], [.38, -.19, .23], [-.03, -.37, .33]]) dot(g, x + u * size, y + v * size, r * size); g.fillStyle = leaf[1]; dot(g, x - .14 * size, y - .48 * size, .14 * size, .1 * size); };
  // a strip of hills that joins up with itself, so it can go past for ever
  function paintHills(c, colour, tops, base, theme, trees, rnd) {
    const g = c.getContext('2d'), w = c.width, h = c.height, y = x => h * base - h * hillLine(x, w, tops); const places = Array.from({ length: trees }, (_, i) => [(i + .2 + rnd() * .6) / trees * w, h * (.07 + rnd() * .05)]);
    for (const [x, size] of places) for (const dx of [-w, 0, w]) { g.globalAlpha = .55; tree(g, x + dx, y(x) + 3, size, theme.leaf, random(floor(x)), floor(x) % 3); g.globalAlpha = 1; }
    g.fillStyle = colour; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, y(min(x, w))); g.lineTo(w, h); g.fill(); const down = g.createLinearGradient(0, h * .3, 0, h); down.addColorStop(0, '#ffffff30'); down.addColorStop(1, '#ffffff00'); g.fillStyle = down; g.fill();
  }
  const paintCloud = () => { const c = canvas(300, 130), g = c.getContext('2d'); g.fillStyle = '#ffffffd0'; for (const [x, y, r] of [[80, 82, 36], [130, 58, 46], [186, 66, 40], [226, 88, 28]]) dot(g, x, y, r); roundBox(g, 46, 80, 208, 38, 19); g.fill(); return c; };

  // dashed squares: where blocks can go, one for each
  function marks(g, x, y, across, up, level, line = '#5d4d86') {
    const strong = [0, 1, .7, .5][level]; g.save(); g.lineCap = 'round';
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) { const X = x + i, Y = -y - j - 1; g.globalAlpha = strong; g.fillStyle = y < 0 ? '#ffffff2e' : '#ffffff73'; roundBox(g, X + .06, Y + .06, .88, .88, .13); g.fill(); g.strokeStyle = line; g.lineWidth = .05; g.setLineDash([.13, .12]); g.stroke(); }
    g.restore();
  }
  /* One stop's ground, steps, logs and plants, in units with 0, 0 on the path at the stop's left. from, to: how much of it */
  function paintStop(g, s, theme, level, from, to, seed, animal) {
    const rnd = random(seed), soil = (x0, x1, top) => { const down = g.createLinearGradient(0, 0, 0, DEEP + .6); theme.soil.forEach((col, i) => down.addColorStop(i / 2, col)); g.fillStyle = down; g.beginPath(); g.moveTo(x0, DEEP + 3); for (let x = x0; x < x1; x += .15) g.lineTo(x, -top(x)); g.lineTo(x1, -top(x1)); g.lineTo(x1, DEEP + 3); g.fill(); };
    const gaps = s.jobs.filter(q => q.kind === 'gap'), busy = x => x > 4.6 && x < s.exit - .1 || x < 4.6 && x > 0;
    // behind: trees and bushes, out of the way of where things happen
    const spots = [-6.4, -3.6, -1.1, s.exit + 1.3, s.pitch - 1.7, s.W + 7, s.W + 9.5].filter(x => x > from + .3 && x < to - .3 && !(s.kind === 'home' && abs(x - 9.4) < 4)); for (const x of spots) { const y = -groundAt(s, x); if (rnd() < .6) tree(g, x, y + .05, 1.1 + rnd() * .5, theme.leaf, rnd); else bush(g, x, y + .05, .9 + rnd() * .5, theme.leaf); }
    if (s.kind !== 'scale' && s.kind !== 'home') bush(g, 1.4 + rnd() * 2, .05, 1.2, theme.leaf);
    if (s.kind === 'home') HOMES[ANIMALS[animal].home](g, 9.4, theme, rnd);
    const level0 = () => 0; if (s.ledge) { soil(from, s.ledgeX, level0); soil(s.ledgeX, to, x => groundAt(s, x)); g.fillStyle = '#00000026'; g.fillRect(s.ledgeX, -s.ledge, .16, s.ledge); } else soil(from, to, level0);
    // in the earth: pebbles, roots, a few bones and shells
    for (let i = 0; i < (to - from) * 3; i++) { const x = from + rnd() * (to - from), y = .45 + rnd() * (DEEP - .5); g.fillStyle = rnd() < .5 ? '#ffffff1c' : '#0000001c'; dot(g, x, y, .05 + rnd() * .1, .04 + rnd() * .06, rnd()); }
    if (s.ledge) for (let i = 0; i < s.ledge * 7; i++) { const x = s.ledgeX + .4 + rnd() * (to - s.ledgeX - .6), y = rnd() * (groundAt(s, x) - .5); if (y > 0) { g.fillStyle = rnd() < .5 ? '#ffffff1c' : '#0000001c'; dot(g, x, -y, .05 + rnd() * .1, .04 + rnd() * .06, rnd()); } }
    for (let x = from + 1; x < to; x += 3 + rnd() * 3) { g.strokeStyle = '#0000001f'; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, .25); g.bezierCurveTo(x + .1, .5, x - .2, .7, x + .05, .95); g.moveTo(x + .02, .5); g.quadraticCurveTo(x + .2, .6, x + .25, .8); g.stroke(); }
    // gaps: a little ravine with a stream at the bottom
    for (const q of gaps) { const x0 = q.x, x1 = q.x + q.size, down = g.createLinearGradient(0, 0, 0, DEEP); down.addColorStop(0, theme.pit[0]); down.addColorStop(1, theme.pit[1]); g.fillStyle = down; g.fillRect(x0, -.02, q.size, DEEP + 3.1); g.fillStyle = '#ffffff0d'; for (let i = 0; i < q.size * 2; i++) { const w = .3 + rnd() * .5; roundBox(g, x0 + rnd() * (q.size - w), .15 + rnd() * 1.4, w, .2, .08); g.fill(); }
      for (const [x, way] of [[x0, 1], [x1, -1]]) { const shade = g.createLinearGradient(x, 0, x + way * .35, 0); shade.addColorStop(0, '#00000059'); shade.addColorStop(1, '#00000000'); g.fillStyle = shade; g.fillRect(min(x, x + way * .35), 0, .35, DEEP + 3); g.fillStyle = theme.grass2; for (let i = 0; i < 3; i++) dot(g, x + way * .02, .5 + i * .42 + rnd() * .1, .1, .05 + rnd() * .03); }
      marks(g, q.side < 0 ? x0 + q.given : x0, -1, q.need, 1, level, '#fff8dc');
      for (let i = 0; i < q.given; i++) blockAt(g, art.log[i % 4], (q.side < 0 ? x0 : x0 + q.need) + i + .5, .5);
      if (q.given) { const end = q.side < 0 ? x0 + q.given : x0 + q.need; g.fillStyle = '#e9c796'; dot(g, end, .5, .09, .45); g.strokeStyle = '#a87646'; g.lineWidth = .025; for (const r of [.6, .3]) { g.beginPath(); g.ellipse(end, .5, .09 * r, .45 * r, 0, 0, TAU); g.stroke(); } } }
    // grass along the top, broken at the gaps and the cliff
    const ends = [from, ...gaps.flatMap(q => [q.x, q.x + q.size]), ...(s.ledge ? [s.ledgeX, s.ledgeX] : []), to];
    for (let i = 0; i < ends.length; i += 2) grass(g, ends[i], ends[i + 1], x => s.ledge && x < s.ledgeX + 1e-6 && ends[i + 1] <= s.ledgeX ? 0 : s.ledge && x <= s.ledgeX ? s.ledge : groundAt(s, x), theme, rnd);
    // stone steps and crates that are there already, and marks for the rest
    for (const h of s.stones || []) for (let i = 0; i < h; i++) blockAt(g, art.stone[(h + i) % 4], FIRST_X + h - .5, -i - .5);
    for (const q of s.jobs) if (q.kind !== 'gap' && q.kind !== 'scale') { for (let i = 0; i < q.given; i++) blockAt(g, art.stone[i % 4], q.x + .5, -i - .5); marks(g, q.x, q.given, 1, q.need, level); }
    // flowers, toadstools and tufts in front
    for (let x = from + .5; x < to - .3; x += .7 + rnd() * 1.3) { if (busy(x) || s.kind === 'home' && x > 3 && x < 12 || gaps.some(q => x > q.x - .2 && x < q.x + q.size + .2)) continue; const y = -groundAt(s, x) + .07, k = rnd(); if (k < .7) { const col = theme.flower[floor(rnd() * 3)]; g.strokeStyle = theme.grass2; g.lineWidth = .035; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + .03, y - .12, x, y - .25); g.stroke(); g.fillStyle = col; for (let i = 0; i < 5; i++) dot(g, x + cos(i * TAU / 5) * .065, y - .27 + sin(i * TAU / 5) * .065, .048); g.fillStyle = '#f2a33a'; dot(g, x, y - .27, .038); } else if (k < .85) { g.fillStyle = '#fff3e0'; roundBox(g, x - .05, y - .2, .1, .2, .04); g.fill(); g.fillStyle = '#d9576a'; g.beginPath(); g.ellipse(x, y - .18, .16, .15, 0, PI, TAU); g.fill(); g.fillStyle = '#fff'; dot(g, x - .05, y - .25, .025); dot(g, x + .06, y - .23, .02); } }
  }
  function grass(g, x0, x1, top, theme, rnd) {
    if (x1 - x0 < .05) return; const steps = max(2, ceil((x1 - x0) / .22)), X = i => x0 + (x1 - x0) * i / steps; g.fillStyle = theme.grass2; g.beginPath(); g.moveTo(x0 - .03, -top(x0) - .03); for (let i = 1; i <= steps; i++) g.lineTo(X(i) + (i === steps ? .03 : 0), -top(X(i)) - .03); for (let i = steps; i > 0; i--) { const a = X(i), b = X(i - 1); g.quadraticCurveTo((a + b) / 2, -top((a + b) / 2) + .32 + rnd() * .1, b - (i === 1 ? .03 : 0), -top(b) + .2); } g.fill();
    g.fillStyle = theme.grass; g.beginPath(); g.moveTo(x0 - .03, -top(x0) - .03); for (let i = 1; i <= steps; i++) g.lineTo(X(i) + (i === steps ? .03 : 0), -top(X(i)) - .03); for (let i = steps; i > 0; i--) { const a = X(i), b = X(i - 1); g.quadraticCurveTo((a + b) / 2, -top((a + b) / 2) + .2 + rnd() * .08, b - (i === 1 ? .03 : 0), -top(b) + .1); } g.fill();
    g.strokeStyle = '#ffffff4d'; g.lineWidth = .035; g.beginPath(); for (let i = 0; i <= steps; i++) g.lineTo(X(i), -top(X(i)) + .015); g.stroke();
  }

  /* ---------- homes: each has its door at x, and is about 4 wide ---------- */
  const doorway = (g, x, y, w, h, frame, inside = '#3b2a33') => { const arch = (w, h) => { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, y - h + w); g.arc(x, y - h + w, w, PI, TAU); g.lineTo(x + w, y); g.closePath(); g.fill(); }; g.fillStyle = frame; arch(w + .13, h + .13); g.fillStyle = inside; arch(w, h); g.fillStyle = '#ffcf7a55'; g.beginPath(); g.ellipse(x, y, w * .8, h * .5, 0, PI, TAU); g.fill(); };
  const mound = (g, x, w, h, colour) => { g.fillStyle = colour; g.beginPath(); g.moveTo(x - w, .1); g.bezierCurveTo(x - w * .75, -h * .5, x - w * .5, -h, x, -h); g.bezierCurveTo(x + w * .5, -h, x + w * .75, -h * .5, x + w, .1); g.fill(); };
  const HOMES = {
    burrow(g, x, T, rnd) { tree(g, x + 1.9, .05, 1.7, T.leaf, rnd, 0); mound(g, x, 2.5, 2.5, T.grass2); mound(g, x - .08, 2.35, 2.36, T.grass); doorway(g, x, .05, .68, 1.55, '#c99a63'); g.fillStyle = '#e8875b'; for (const d of [-1.45, 1.5]) { g.beginPath(); g.moveTo(x + d - .07, -.35); g.lineTo(x + d + .07, -.35); g.lineTo(x + d, .02); g.fill(); } g.strokeStyle = T.grass2; g.lineWidth = .05; for (const d of [-1.45, 1.5]) for (const a of [-.14, 0, .14]) { g.beginPath(); g.moveTo(x + d, -.34); g.lineTo(x + d + a, -.62); g.stroke(); } g.fillStyle = '#fff'; for (const [u, v] of [[-.95, -1.7], [.9, -1.75], [.2, -2.2], [1.5, -1]]) { for (let i = 0; i < 5; i++) dot(g, x + u + cos(i * TAU / 5) * .07, v + sin(i * TAU / 5) * .07, .05); } },
    pond(g, x, T) { for (const [d, h] of [[-1.9, 1.5], [-1.65, 1.9], [1.5, 2.1], [1.8, 1.7], [2.05, 2]]) { g.strokeStyle = T.leaf[2]; g.lineWidth = .08; g.beginPath(); g.moveTo(x + d, .1); g.quadraticCurveTo(x + d + .05, -h * .6, x + d + .1, -h); g.stroke(); g.fillStyle = '#8a5a3b'; roundBox(g, x + d + .01, -h - .3, .18, .5, .09); g.fill(); } g.fillStyle = '#c9a05e'; g.beginPath(); g.ellipse(x, -.1, 1.25, .8, 0, PI, TAU); g.fill(); g.strokeStyle = '#a67c3f'; g.lineWidth = .05; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(x - 1.15 + i * .145, -.12); g.lineTo(x - .95 + i * .13, -.12 - .68 * sin(PI * (i + 1) / 17)); g.stroke(); } doorway(g, x, .02, .5, 1.02, '#b98d4b', '#5a4030'); g.fillStyle = '#7fd0ea'; g.beginPath(); g.ellipse(x + .2, .16, 2.4, .26, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff90'; for (const [u, v] of [[-1.2, .12], [.3, .2], [1.5, .13]]) dot(g, x + u, v, .25, .03); g.fillStyle = T.leaf[0]; dot(g, x + 1.75, .2, .3, .08); g.fillStyle = '#f7a9c4'; dot(g, x + 1.75, .1, .11, .09); },
    leaves(g, x, T, rnd) { tree(g, x - 1.7, .05, 1.8, ['#e08c3c', '#ecb04a', '#c96a35'], rnd, 0); mound(g, x + .1, 2.1, 1.95, '#b9602f'); const cols = ['#e5893d', '#d96d3a', '#f0b548', '#c4532f', '#e9a03f']; for (let i = 0; i < 150; i++) { const a = rnd() * 2 - 1, y = -rnd() * 1.95 * (1 - a * a) ** .8; g.save(); g.translate(x + .1 + a * 2, y); g.rotate(rnd() * TAU); g.fillStyle = cols[floor(rnd() * 5)]; g.beginPath(); g.moveTo(-.19, 0); g.quadraticCurveTo(0, -.16, .19, 0); g.quadraticCurveTo(0, .16, -.19, 0); g.fill(); g.restore(); } doorway(g, x, .05, .55, 1.2, '#c4532f', '#4b2b26'); },
    cave(g, x, T, rnd) { tree(g, x + 2.1, .05, 1.7, T.leaf, rnd, 1); g.fillStyle = '#7d8296'; g.beginPath(); g.moveTo(x - 2.4, .1); g.lineTo(x - 2.1, -1.1); g.lineTo(x - 1.3, -2); g.lineTo(x - .5, -2.75); g.lineTo(x + .7, -2.6); g.lineTo(x + 1.5, -1.8); g.lineTo(x + 2.2, -.9); g.lineTo(x + 2.4, .1); g.fill(); g.fillStyle = '#9aa0b4'; g.beginPath(); g.moveTo(x - 2.2, .1); g.lineTo(x - 1.95, -1.05); g.lineTo(x - 1.2, -1.9); g.lineTo(x - .45, -2.6); g.lineTo(x + .3, -2.5); g.lineTo(x - .2, -1.9); g.lineTo(x + .8, -1.7); g.lineTo(x + 1.3, .1); g.fill(); g.fillStyle = '#b6bccd'; g.beginPath(); g.moveTo(x - 1.2, -1.9); g.lineTo(x - .45, -2.6); g.lineTo(x + .1, -2.45); g.lineTo(x - .6, -1.95); g.fill(); doorway(g, x, .05, .85, 1.75, '#686d82', '#2f2936'); g.fillStyle = T.grass; for (const [u, v, r] of [[-.4, -2.68, .4], [1.35, -1.9, .3], [-1.7, -1.6, .28]]) dot(g, x + u, v, r, .11); },
    hollow(g, x, T) { g.fillStyle = T.leaf[2]; for (const [u, v, r] of [[-1.4, -3.3, 1], [1.4, -3.3, 1], [0, -3.9, 1.3]]) dot(g, x + u, v, r, r * .85); g.fillStyle = '#7c5236'; g.beginPath(); g.moveTo(x - 1.5, .1); g.bezierCurveTo(x - .9, -.3, x - .95, -1.5, x - .85, -3.4); g.lineTo(x + .85, -3.4); g.bezierCurveTo(x + .95, -1.5, x + .9, -.3, x + 1.5, .1); g.fill(); g.fillStyle = '#946645'; g.beginPath(); g.moveTo(x - 1.3, .1); g.bezierCurveTo(x - .75, -.3, x - .8, -1.5, x - .72, -3.4); g.lineTo(x + .35, -3.4); g.bezierCurveTo(x + .5, -1.5, x + .4, -.3, x + .6, .1); g.fill(); g.fillStyle = T.leaf[0]; for (const [u, v, r] of [[-1.45, -3.4, .85], [1.3, -3.42, .85], [-.1, -4, 1.1], [0, -3.3, .7]]) dot(g, x + u, v, r, r * .8); g.fillStyle = T.leaf[1]; for (const [u, v, r] of [[-1.7, -3.65, .4], [-.4, -4.4, .5], [1.1, -3.75, .4]]) dot(g, x + u, v, r, r * .6); doorway(g, x, .05, .5, 1.3, '#5f3d28'); g.fillStyle = '#a5692f'; for (const d of [-1.7, -1.45, 1.6]) { dot(g, x + d, -.08, .11, .13); g.fillStyle = '#7c4a20'; dot(g, x + d, -.17, .12, .06); g.fillStyle = '#a5692f'; } },
    barn(g, x, T, rnd) { tree(g, x + 2.3, .05, 1.6, T.leaf, rnd, 2); g.fillStyle = '#c9574d'; g.beginPath(); g.moveTo(x - 1.7, .05); g.lineTo(x - 1.7, -1.75); g.lineTo(x, -3.05); g.lineTo(x + 1.7, -1.75); g.lineTo(x + 1.7, .05); g.fill(); g.strokeStyle = '#a8433d'; g.lineWidth = .035; for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(x + i * .25, .05); g.lineTo(x + i * .25, -3.05 + abs(i * .25) * .765); g.stroke(); } g.strokeStyle = '#7f4a3f'; g.lineWidth = .24; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 1.95, -1.62); g.lineTo(x, -3.1); g.lineTo(x + 1.95, -1.62); g.stroke(); g.fillStyle = '#fff4e0'; dot(g, x, -2.3, .27); g.fillStyle = '#5a3a3a'; dot(g, x, -2.3, .2); doorway(g, x, .05, .72, 1.6, '#fff4e0'); g.fillStyle = '#f0c85a'; roundBox(g, x - 1.6, -.5, .6, .52, .1); g.fill(); g.strokeStyle = '#c99a35'; g.lineWidth = .03; for (const d of [-.42, -.28, -.14]) { g.beginPath(); g.moveTo(x - 1.55, d); g.lineTo(x - 1.05, d + .03); g.stroke(); } },
    den(g, x, T, rnd) { tree(g, x - .2, -1.4, 1.75, T.leaf, rnd, 0); mound(g, x, 2.4, 1.85, '#8b6244'); mound(g, x - .1, 2.2, 1.7, '#a2754f'); g.fillStyle = T.grass; g.beginPath(); g.moveTo(x - 1.5, -1.15); g.quadraticCurveTo(x - .8, -2.05, x, -1.95); g.quadraticCurveTo(x + .9, -2, x + 1.6, -1.05); g.quadraticCurveTo(x + 1.1, -1.3, x + .8, -1.4); g.quadraticCurveTo(x + .3, -1.1, x - .1, -1.5); g.quadraticCurveTo(x - .9, -1, x - 1.5, -1.15); g.fill(); g.strokeStyle = '#6b4730'; g.lineCap = 'round'; for (const [a, b, c] of [[-.3, -1.35, -.1], [.25, 1.35, -.05], [-.1, -.85, .05], [.15, .9, .05]]) { g.lineWidth = .13; g.beginPath(); g.moveTo(x + a, -1.75); g.bezierCurveTo(x + b * .6, -1.6, x + b * .8, -.9, x + b, c); g.stroke(); } doorway(g, x, .05, .6, 1.25, '#6b4730'); },
  };

  /* ================= starting and stopping ================= */
  const CSS = `
  .crewField { position: absolute; inset: 0; overflow: hidden; background: #bfe6ee; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .crewField canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  `;
  const HELP = 20, FIRST_HELP = 2.6, THINK = 1.15, TICK = .36, THOUGHT = 4.6, TAP_PX = 9, MOST_DOTS = 2;
  let st = null;
  function start(o) {
    stop();
    if (!document.getElementById('crewCss')) { const c = document.createElement('style'); c.id = 'crewCss'; c.textContent = CSS; document.head.appendChild(c); }
    const wrap = document.createElement('div'); wrap.className = 'crewField'; wrap.innerHTML = '<canvas></canvas>'; o.root.appendChild(wrap); art = art || makeArt();
    const level = lim(round(+o.level || 2), 1, 3), seed = o.seed ?? floor(Math.random() * 1e9), journey = makeJourney(level, seed), rnd = random(seed + 77), cv = wrap.querySelector('canvas');
    const stops = layOut([...journey.stops, { kind: 'home', jobs: [] }]); for (const q of stops) Object.assign(q, { p: makePuzzle(q), open: 0, lift: -1.3, liftV: 0, extra: 0, sway: 0, swayV: 0, done: false }); for (const q of stops) for (const job of q.jobs) Object.assign(job, { lit: 0, count: null, counted: false, litAt: [], beam: job.size - 1.3, beamV: 0 });
    const s = st = { o, wrap, cv, g: cv.getContext('2d', { alpha: false }), level, seed, rnd, journey, animal: journey.animal, stops, at: 0, mode: 'enter', mt: 0, t: 0, rate: 1, w: 0, h: 0, left: 0, top: 0, quality: o.quality || min(MOST_DOTS, max(1, devicePixelRatio || 1)), frames: 0, slow: 0,
      theme: THEMES[floor(rnd() * THEMES.length)], cam: { x: 0, k: 1, base: 0, from: null, t: 1 }, pics: new Map(), tries: 1, idle: 0, best: 9, hint: null, think: null, touched: false, bubble: 0, bits: [], words: {}, family: [],
      pet: { pet: true, x: -1.6, y: 0, r: 0, moves: [], step: 0, go: 0, mood: '', moodFor: 0, paw: 0, look: 0, blinkAt: 2, face: 1 }, friends: FRIENDS.map(n => ({ n, x: -7 + n * 1.25, y: n / 2, r: 0, moves: [], finger: null, near: -1, bend: 0, bendV: 0, flop: 0, fold: 0, mood: '', moodFor: 0, blinkAt: 1 + rnd() * 3, squash: 0, squashV: 0, step: 0, arms: 0, px: 0, lift: 0 })), jobs: [] };
    s.clouds = Array.from({ length: 5 }, (_, i) => ({ x: (i + rnd() * .6) / 5, y: .05 + rnd() * .2, size: .6 + rnd() * .6, v: .004 + rnd() * .004 })); s.cloud = paintCloud();
    if (o.sounds !== false && window.readyNow) for (const k in SOUNDS) s.jobs.push(() => readyNow('crew' + k, SOUNDS[k][0], SOUNDS[k][1]));
    s.sizer = new ResizeObserver(() => st === s && fit(s)); s.sizer.observe(wrap); fit(s);
    s.onHide = () => { letGo(s); s.last = 0; }; document.addEventListener('visibilitychange', s.onHide); addEventListener('blur', s.onHide);
    for (const [ev, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]]) cv.addEventListener(ev, f);
    for (const ev of ['touchstart', 'contextmenu', 'selectstart', 'gesturestart', 'dblclick']) wrap.addEventListener(ev, e => e.preventDefault(), { passive: false });   // no magnifier, menu or selection on a long press
    for (const a of [...s.friends, s.pet]) toNext(s, a, 0); draw(s); s.raf = requestAnimationFrame(loop);
  }
  function stop() {
    const s = st; if (!s) return; st = null; cancelAnimationFrame(s.raf); s.sizer.disconnect(); document.removeEventListener('visibilitychange', s.onHide); removeEventListener('blur', s.onHide); s.wrap.remove(); s.jobs.length = 0;
    for (const c of [s.cv, s.sky, s.far, s.mid, s.cloud, ...[...s.pics.values()].map(p => p.c)]) if (c) c.width = c.height = 0; s.pics.clear();   // gives the memory back straight away
  }
  function pause() { const s = st; if (!s || s.paused) return; s.paused = true; letGo(s); cancelAnimationFrame(s.raf); }
  function resume() { const s = st; if (!s || !s.paused) return; s.paused = false; s.last = 0; fit(s); s.raf = requestAnimationFrame(loop); }
  function fit(s) {
    const b = s.wrap.getBoundingClientRect(); if (!b.width || !b.height) { s.hidden = true; letGo(s); return; } s.hidden = false; s.left = b.left; s.top = b.top; const w = round(b.width), h = round(b.height), q = s.quality; if (w === s.w && h === s.h && s.cv.width === round(w * q)) return;
    if (s.w && (w !== s.w || h !== s.h)) letGo(s); s.w = w; s.h = h; s.cv.width = round(w * q); s.cv.height = round(h * q); for (const p of s.pics.values()) p.c.width = p.c.height = 0; s.pics.clear();
    const rnd = random(s.seed + 5), T = s.theme, soft = min(1, q), strip = ceil(w * 1.3 * soft); s.soft = soft; s.sky = s.sky || canvas(1, 1); s.sky.width = ceil(w * soft); s.sky.height = ceil(h * soft); paintSky(s.sky, T);
    s.far = s.far || canvas(1, 1); s.far.width = strip; s.far.height = ceil(h * soft); paintHills(s.far, T.far, [[1, .05, rnd() * 6], [2, .045, rnd() * 6], [5, .012, 1]], .6, T, 0, rnd); { const g = s.far.getContext('2d'); g.globalCompositeOperation = 'destination-over'; paintHills(s.far, T.far + '99', [[2, .06, rnd() * 6], [3, .03, rnd() * 6]], .5, T, 0, rnd); }
    s.mid = s.mid || canvas(1, 1); s.mid.width = strip; s.mid.height = ceil(h * soft); paintHills(s.mid, T.mid, [[1, .03, rnd() * 6], [3, .035, rnd() * 6]], .7, T, 6, rnd); paintHills(s.mid, T.near, [[2, .035, rnd() * 6], [3, .02, rnd() * 6]], .8, T, 7, rnd);
    s.cam.from = null; s.cam.t = 1; Object.assign(s.cam, viewOf(s, s.at)); if (s.raf) draw(s);
  }
  // where the view is for a stop: x is the world's middle, k pixels to a unit, base how far down the path is
  function viewOf(s, i) { const q = s.stops[i], k = min(s.w / q.W, s.h / (DEEP + q.H + .75), 128), base = s.h - max(DEEP * k, s.h * .23); return { x: q.X + q.W / 2, k, base }; }
  function loop(now) {
    const s = st; if (!s || s.paused) return; s.raf = requestAnimationFrame(loop); if (s.hidden || document.hidden) { s.last = 0; return; }
    const gap = s.last ? now - s.last : 16.7; if (s.manual) { s.last = now; return; }
    if (s.still > 1 && !s.jobs.length && gap < 30) return;   // only blinking and water: half as many pictures
    s.last = now; for (let n = s.rate; n > 0 && st === s; n--) move(s, min(gap, 50) / 1000); if (st !== s) return; draw(s);
    if (s.jobs.length) s.jobs.shift()(); else { if (s.still > .4 && s.mode === 'play' && !s.pics.has(s.at + 1)) picOf(s, s.at + 1); if (s.still < 1) tooSlow(s, gap); }
  }
  // most frames late for two seconds: fewer, bigger dots
  function tooSlow(s, gap) { if (s.o.quality || gap > 200) return; s.frames++; if (gap > 24) s.slow++; if (s.frames < 100) return; if (s.slow > 50 && s.quality > .8) { s.quality = s.quality > 1.3 ? 1.25 : s.quality > 1 ? 1 : .75; fit(s); } s.frames = s.slow = 0; }

  /* ---------- words and sounds ---------- */
  // one line at a time, never cutting one off. much: 1 now and then, 2 worth waiting for, 3 always
  function word(k, much = 1) {
    const s = st; if (!s) return; const now = s.t; if (much < 2 && now - (s.words[k] ?? -99) < 6) return;
    if (s.talking) { if (much > 1 && (!s.next || s.next.much <= much)) s.next = { k, much, at: now }; return; }
    s.words[k] = now; const talk = s.talking = { until: now + 3.4 }; s.speak = () => Promise.resolve(s.o.say(LINES[k])).catch(() => {}).then(() => { if (st === s && s.talking === talk) talk.until = min(talk.until, s.t + .1); });
  }
  function talking(s) { if (s.talking && s.t >= s.talking.until) { s.talking = null; const n = s.next; s.next = null; if (n && s.t - n.at < 3) word(n.k, n.much); } }
  const noise = random(1), fall = (t, d) => Math.exp(-t * d), tone = (f, t) => sin(TAU * f * t), on = t => min(1, t * 160), chimes = (list, gap, d) => t => list.reduce((v, n, i) => { const u = t - i * gap; return u < 0 ? v : v + .24 * min(1, u * 80) * (tone(392 * 2 ** (n / 12), u) + .3 * tone(1176 * 2 ** (n / 12), u)) * fall(u, d); }, 0);
  const SOUNDS = {   // [seconds, wave, volume]
    pick: [.16, t => .4 * on(t) * sin(TAU * (420 * t + 1000 * t * t)) * fall(t, 18), .35], clack: [.16, t => (.5 * tone(520, t) * fall(t, 60) + .4 * tone(1240, t) * fall(t, 90) + .5 * tone(190, t) * fall(t, 30)) * on(t), .6], hop: [.18, t => .4 * on(t) * sin(TAU * (280 * t + 900 * t * t)) * fall(t, 14), .2],
    boing: [.7, t => .42 * on(t) * sin(TAU * 190 * t + 6 * sin(TAU * 8 * t) * fall(t, 3)) * fall(t, 4.5), .55], splash: [.7, t => .4 * (noise() * 2 - 1) * on(t) * fall(t, 7) + .2 * sin(TAU * (240 + 480 * t) * t) * fall(t, 8), .45], giggle: [.62, t => { const u = t % .15; return .34 * on(u) * sin(TAU * ((600 + 60 * floor(t / .15)) * u + 1300 * u * u)) * fall(u, 20) * (t < .6 ? 1 : 0); }, .38],
    wobble: [.6, t => .35 * sin(TAU * 200 * t + 5 * sin(TAU * 6 * t)) * min(1, t * 9) * fall(t, 3.5), .4], creak: [.7, t => .22 * sin(TAU * (130 + 50 * sin(TAU * 2 * t)) * t) * (.5 + .5 * sin(TAU * 33 * t)) * sin(PI * min(1, t / .7)), .3], bell: [1.8, t => .3 * on(t) * (tone(784, t) * fall(t, 2.4) + .5 * tone(1881, t) * fall(t, 4) + .3 * tone(3136, t) * fall(t, 7)), .6], thunk: [.3, t => .6 * on(t) * sin(TAU * (130 - 150 * min(t, .2)) * t) * fall(t, 16) + .1 * (noise() * 2 - 1) * fall(t, 40), .55],
    right: [.9, chimes([12, 16, 19], .07, 5), .4], hooray: [2.6, chimes([0, 4, 7, 12, 7, 12, 16, 19, 24], .13, 3), .55], tap: [.2, t => .35 * on(t) * (tone(300, t) * fall(t, 40) + (t > .1 ? tone(330, t - .1) * fall(t - .1, 40) : 0)), .4],
  };
  for (let i = 1; i <= 6; i++) SOUNDS['count' + i] = [.55, t => .42 * on(t) * (tone(440 * 2 ** ([0, 0, 2, 4, 5, 7, 9][i] / 12), t) + .3 * tone(1760 * 2 ** ([0, 0, 2, 4, 5, 7, 9][i] / 12), t) * fall(t, 14)) * fall(t, 7), .55];
  function sound(k, loud = 1) { const s = st; if (!s || s.o.sounds === false || document.hidden || !window.playNow) return; const [secs, wave, vol] = SOUNDS[k]; playNow('crew' + k, secs, wave, vol * loud); }

  /* ================= where everybody belongs ================= */
  const here = s => s.stops[s.at], panY = (q, side) => SCALE_UP + side * q.lift;   // side: 1 the animal's basket, -1 the friends'
  // where friend n would be at job j, as the middle of it and how it's turned: [x, y, r]. over: it doesn't fit
  function slotAt(s, n, j, q = here(s)) {
    const job = q.jobs[j], crew = q.p.crew[j], mine = crew.indexOf(n), before = (mine < 0 ? crew : crew.slice(0, mine)).reduce((a, b) => a + b, 0), over = mine < 0 && before + n > job.need;
    if (job.kind === 'gap') { const x = q.X + job.x + (job.side < 0 ? job.given : 0) + before + n / 2; return [x, over ? -.5 + .17 * n : -.5, over ? PI / 2 - .32 : PI / 2]; }
    if (job.kind === 'scale') { const all = [...new Set([...crew, n])].sort((a, b) => b - a), [x, row] = rowsOf(all)[all.indexOf(n)]; return [q.X + job.x + .15 + x, panY(q, -1) + row + .5, PI / 2]; }
    return [q.X + job.x + .5, job.given + before + n / 2, 0];
  }
  function restAt(s, a) {
    const q = here(s); if (!a.pet) { const j = placeOf(q.p, a.n); return j >= 0 ? slotAt(s, a.n, j) : [q.X + WAIT_X[a.n] + (q.kind === 'home' ? .5 : 0), a.n / 2, 0]; }
    if (q.kind === 'scale' && !q.done) return [q.X + q.basketX + PAN / 2, panY(q, 1) + ceil(q.jobs[0].size / 3), 0]; return [q.X + (q.kind === 'home' ? 5.9 : ANIMAL_X), 0, 0];
  }

  /* ---------- moving: each of them has a list of moves to do, one after the other ----------
     walk { x, v }    hop { to: [x, y, r] or a function, T, arc, spin }    wait { T, wob: shaking, paw: testing }    Each can have start() and end() */
  const walk = (x, v, more) => ({ k: 'walk', x, v, ...more }), hop = (to, T, arc, more) => ({ k: 'hop', to, T, arc, spin: 0, ...more }), wait = (T, more) => ({ k: 'wait', T, ...more });
  const pathAt = (s, x) => { let i = s.stops.length - 1; while (i > 0 && x < s.stops[i].X) i--; return groundAt(s.stops[i], x - s.stops[i].X); };
  function advance(s, a, dt) {
    const m = a.moves[0], foot = a.pet ? 0 : a.n / 2; a.go = 0; a.paw = lerp(a.paw || 0, m && m.paw ? 1 : 0, min(1, dt * 12)); a.shake = 0;
    if (!m) { const [x, y, r] = restAt(s, a), k = 1 - Math.exp(-dt * 20); a.x += (x - a.x) * k; a.y += (y - a.y) * k; a.r += (r - a.r) * k; return false; }
    if (!m.begun) { m.begun = true; m.t = 0; m.x0 = a.x; m.y0 = a.y; m.r0 = a.r; if (m.start) m.start(); } m.t += dt; let over = false;
    if (m.k === 'wait') { over = m.t >= m.T; a.shake = m.wob ? sin(m.t * 26) * .05 * m.wob : 0; }
    else if (m.k === 'walk') { const way = m.x > a.x ? 1 : -1, far = abs(m.x - a.x), go = min(far, m.v * dt); a.face = way; a.x += way * go; a.y = pathAt(s, a.x) + foot; a.r = lerp(a.r, 0, min(1, dt * 12)); a.go = 1; a.step += go * (a.pet ? 7 : [0, 5.4, 4.2, 3.2][a.n]); over = far - go < .001; }
    else { const u = min(1, m.t / m.T), [x, y, r] = typeof m.to === 'function' ? m.to() : m.to; a.x = lerp(m.x0, x, u); a.y = lerp(m.y0, y, u) + 4 * m.arc * u * (1 - u); a.r = lerp(m.r0, r + m.spin * TAU, u); over = u >= 1; if (over) { a.r = r; a.squashV = -3.2; } }
    if (over && a.moves[0] === m) { a.moves.shift(); if (m.end) m.end(); } return true;
  }
  const timeOf = (moves, x) => moves.reduce((t, m) => { if (m.k === 'walk') { t += abs(m.x - x) / m.v; x = m.x; } else { t += m.T; if (m.k === 'hop' && Array.isArray(m.to)) x = m.to[0]; } return t; }, 0);
  const SPEED = 5.2, PET_SPEED = 3.7;
  // the way across a stop, from wherever they are to its far side
  function wayOver(s, a) {
    const q = here(s), up = a.pet ? 0 : a.n / 2, v = a.pet ? PET_SPEED : SPEED, out = [], X = q.X, onto = (x, y, T, arc) => out.push(hop([X + x, y + up, 0], T, arc, { start: () => sound('hop', a.pet ? 1 : .5) }));
    if (q.kind === 'step') { out.push(walk(X + FIRST_X - .45, v)); for (let h = 1; h < q.ledge; h++) onto(FIRST_X + h - .5, h, .36, .45); onto(q.ledgeX + .5, q.ledge, .36, .45); }
    if (q.kind === 'scale') { if (!a.pet) out.push(walk(X + q.jobs[0].x - .55, v)); onto(q.ledgeX + .6, q.ledge, a.pet ? .6 : .95, a.pet ? .9 : 3); }
    out.push(walk(X + q.exit, v)); return out;
  }
  // on to the next stop's waiting places
  function toNext(s, a, i) { const q = s.stops[i]; if (a.pet) { a.moves.push(walk(q.X + (q.kind === 'scale' ? q.basketX - .5 : q.kind === 'home' ? 5.9 : ANIMAL_X), PET_SPEED)); if (q.kind === 'scale') a.moves.push(hop(() => restAt(s, a), .6, 1.3, { start: () => sound('hop') })); } else a.moves.push(walk(q.X + WAIT_X[a.n] + (q.kind === 'home' ? .5 : 0), SPEED)); }

  /* ================= fingers =================
     Each finger that lands on a friend (or near one) has that friend until it lifts; others do nothing, so a resting palm is no trouble. The friend keeps
     its place under the finger, and turns to lie down or stand up by itself near a place for that. A tap is a little jump. */
  const UX = (s, x) => (x - s.w / 2) / s.cam.k + s.cam.x, UY = (s, y) => (s.cam.base - y) / s.cam.k, KX = (s, x) => (x - s.cam.x) * s.cam.k + s.w / 2, KY = (s, y) => s.cam.base - y * s.cam.k;
  function farFrom(f, x, y) { const c = cos(f.r), n = sin(f.r), dx = x - f.x, dy = y - f.y, u = dx * c - dy * n, v = dx * n + dy * c; return hypot(max(0, abs(u) - .5), max(0, abs(v) - f.n / 2)); }
  function onDown(e) {
    const s = st; if (!s || s.paused) return; e.preventDefault(); try { s.cv.setPointerCapture(e.pointerId); } catch (err) {} if (s.mode !== 'play') return;
    const px = e.clientX - s.left, py = e.clientY - s.top, x = UX(s, px), y = UY(s, py), now = performance.now(); let f = null, near = max(44 / s.cam.k, .5);
    for (const q of s.friends) { if (q.finger && (q.finger.moved || now - q.finger.at < 400)) continue; const d = farFrom(q, x, y); if (d < near) { near = d; f = q; } } if (!f) return;
    const c = cos(f.r), n = sin(f.r), dx = x - f.x, dy = y - f.y; f.finger = { id: e.pointerId, px, py, px0: px, py0: py, at: now, moved: false, u: dx * c - dy * n, v: dx * n + dy * c, fresh: true }; s.touched = true; s.hint = null; s.still = 0; s.bubble = min(s.bubble, .33);
  }
  function onMove(e) { const s = st, f = s && s.friends.find(q => q.finger && q.finger.id === e.pointerId); if (!f) return; const g = f.finger; g.px = lim(e.clientX - s.left, 0, s.w); g.py = lim(e.clientY - s.top, 0, s.h); if (!g.moved && hypot(g.px - g.px0, g.py - g.py0) > TAP_PX) { g.moved = true; takeOut(s, f); } }
  function onUp(e) {
    const s = st, f = s && s.friends.find(q => q.finger && q.finger.id === e.pointerId); if (!f) return; if (e.type === 'pointerup') { onMove(e); const g = f.finger; f.finger = null; if (g.moved) drop(s, f); else tapped(s, f); } else { f.finger = null; if (f.moves.length === 0) f.moves.push(hop(() => restAt(s, f), .4, .8)); }
  }
  function letGo(s) { for (const f of s.friends) if (f.finger) { f.finger = null; f.moves = [hop(() => restAt(s, f), .35, .6)]; } }
  function takeOut(s, f) { const q = here(s), j = takeFriend(q.p, f.n); f.moves.length = 0; if (j >= 0) { forget(q.jobs[j]); f.near = j; } s.think = null; sound('pick'); }
  const forget = job => { job.lit = 0; job.count = null; job.counted = false; job.litAt = []; };
  function tapped(s, f) { if (!f.moves.length) f.squashV = 5; f.mood = 'happy'; f.moodFor = .8; sound('giggle', .6); word('count' + f.n); }
  // the job a friend that's being carried is nearest to, or -1
  function nearJob(s, f) {
    const q = here(s); let best = -1, least = 1.35; q.jobs.forEach((job, j) => {
      const x = f.x - q.X, y = f.y; let d; if (job.kind === 'gap') { const a = job.x + (job.side < 0 ? job.given : 0), b = a + job.need; d = hypot(max(0, a - x, x - b), .6 * max(0, y - 1.2, -1.6 - y)); } else if (job.kind === 'scale') { const b = panY(q, -1); d = hypot(max(0, job.x - x, x - job.x - PAN), .6 * max(0, y - b - 2, b - 1 - y)); } else d = abs(x - job.x - .5) + .12 * max(0, y - job.size, -y);
      if (j === f.near) d -= .3; if (d < least) { least = d; best = j; } });
    return best;
  }
  function drop(s, f) {
    const q = here(s), j = nearJob(s, f); f.near = -1; if (j < 0) { f.moves = [hop(() => restAt(s, f), .4, .7)]; settled(s); return; }
    const job = q.jobs[j], to = slotAt(s, f.n, j), got = putFriend(q.p, f.n, j);
    if (got !== 'over') { f.moves = [hop(() => restAt(s, f), .2, .18, { end: () => { sound('clack'); dust(s, f); settled(s); } })]; s.think = 0; return; }
    // too much: it sits there a moment, sticking out, and boings back
    s.tries++; const k = job.kind, line = k === 'gap' ? 'long' : k === 'scale' ? 'heavy' : 'tall'; if (k === 'bell' || k === 'gate') to[1] = min(to[1], job.size + f.n / 2 + .1);
    f.moves = [hop(to, .2, .2, { end: () => { sound('clack'); if (k === 'scale') q.extra = f.n; if (k === 'bell') { q.swayV += 5; } if (k === 'gate') job.beamV += 3; word(line, 2); oops(s); } }), wait(k === 'scale' ? .8 : .45, { wob: 1 }), hop(() => restAt(s, f), .8, 2.2, { spin: -1, start: () => { q.extra = 0; sound('boing'); f.mood = 'wow'; f.moodFor = .7; }, end: () => { sound('giggle'); f.mood = 'happy'; f.moodFor = 1; settled(s); } })];
  }
  const oops = s => { s.pet.mood = 'oops'; s.pet.moodFor = 1.1; };
  // somebody has come to rest: is that any nearer to the answer? If so the help waits again
  function settled(s) { if (s.mode !== 'play') return; s.think = 0; const m = nextMove(here(s).p), n = m ? m.moves : 0; if (n < s.best) { s.best = n; s.idle = 0; } s.fresh = true; }

  /* ================= what happens ================= */
  function setMode(s, mode) { s.mode = mode; s.mt = 0; }
  function bit(s, kind, x, y, vx, vy, life, size, up = 0, colour = '') { if (s.bits.length > 140) s.bits.shift(); s.bits.push({ kind, x, y, vx, vy, life, t: 0, size, up, colour, a: s.rnd() * TAU, spin: (s.rnd() - .5) * 8 }); }
  const spray = (s, kind, x, y, n, v, size, life = .8, up = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + s.rnd(), q = v * (.5 + s.rnd() * .7); bit(s, kind, x, y, cos(a) * q, sin(a) * q, life * (.7 + s.rnd() * .6), size * (.6 + s.rnd() * .7), up, ['#ffd166', '#f78fb3', '#7bdcb5', '#8fb8ff', '#fff'][i % 5]); } };
  const dust = (s, f) => { for (const side of [-1, 1]) for (let i = 0; i < 3; i++) bit(s, 'puff', f.x + side * (f.r > 1 ? f.n / 2 : .5), f.y - (f.r > 1 ? .5 : f.n / 2) + .05, side * (.5 + s.rnd()), .2 + s.rnd() * .5, .45, .09 + s.rnd() * .07); };

  // looks at what the crew has made, once nobody's being carried and they've come to rest
  function thinking(s, dt) {
    const q = here(s); if (s.friends.some(f => f.finger && f.finger.moved)) { s.think = null; return; }
    if (s.think === null) { if (s.friends.every(f => !f.moves.length)) s.think = 0; return; } if (s.friends.some(f => f.moves.length)) return; s.think += dt;
    const counting = q.jobs.some(job => job.count); if (s.think > .12 && !counting) { const j = q.jobs.findIndex((job, j) => !job.counted && !left(q.p, j)); if (j >= 0) { const job = q.jobs[j]; job.count = { t: 0 }; job.lit = 0; job.litAt = []; word(countLine(job, q.p.crew[j]), 3); s.idle = 0; return; } }
    if (counting) return; const now = checkPuzzle(q.p); if (now.is === 'solved') { if (q.jobs.every(job => job.counted)) cross(s); return; }
    if (now.is === 'short' && s.think > THINK) tumble(s, now.jobs); else if (now.is === 'stuck' && s.fresh && s.think > THINK) { s.fresh = false; oops(s); word('uhoh', 2); s.idle = max(s.idle, HELP - 3.5); }
  }
  function counting(s, dt) {
    const q = here(s); q.jobs.forEach((job, j) => { if (!job.count) return; job.count.t += dt; const n = min(job.size, floor((job.count.t - .15) / TICK) + 1);
      while (job.lit < n) { job.litAt.push(s.t); job.lit++; sound('count' + job.lit); const [x, y] = cellAt(s, q, j, job.lit - 1); spray(s, 'spark', x, y, 6, 1.9, .09, .5); const f = s.friends[whoseCell(q, j, job.lit - 1) - 1]; if (f) { f.mood = 'happy'; f.moodFor = 1.4; f.squashV = f.r > 1 ? 0 : 2.2; } }
      if (job.count.t > .15 + job.size * TICK + .35) { job.count = null; job.counted = true; s.think = 0; s.pet.mood = 'happy'; s.pet.moodFor = 1.6; if (job.kind === 'bell') { sound('bell'); q.swayV += 7; } else sound('right'); if (job.kind === 'bell') sound('creak'); } });
  }
  // the squares of a job in the order they're counted: what was there already, then each friend
  function whoseCell(q, j, i) { i -= q.jobs[j].given; for (const n of q.p.crew[j]) { if (i < 0) return 0; if (i < n) return n; i -= n; } return 0; }
  function cellAt(s, q, j, i) {
    const job = q.jobs[j]; if (job.kind === 'gap') { const g = job.given, x = job.side < 0 ? i : i < g ? job.need + i : i - g; return [q.X + job.x + x + .5, -.5]; }
    if (job.kind !== 'scale') return [q.X + job.x + .5, i + .5]; for (const n of q.p.crew[j]) { if (i < n) { const [x, y] = slotAt(s, n, j, q); return [x - n / 2 + i + .5, y]; } i -= n; } return [q.X + job.x, 0];
  }
  // not enough, and nobody else fits. The animal tries it, and down they come, laughing
  function tumble(s, jobs) {
    const q = here(s); s.tries++; s.think = null;
    for (const j of jobs) { const job = q.jobs[j], crew = q.p.crew[j].slice(), gap = job.kind === 'gap', walkUp = gap && q.jobs[0] === job && !s.pet.moves.length, first = walkUp ? .95 : .35; word(gap ? 'short' : job.kind === 'scale' ? 'light' : 'short', 2);
      if (walkUp) s.pet.moves = [walk(q.X + job.x - .42, PET_SPEED), wait(.6, { paw: true, start: () => sound('tap') }), wait(.5, { start: () => oops(s) }), walk(q.X + ANIMAL_X, PET_SPEED, { end: () => { s.pet.face = 1; } })]; else oops(s);
      crew.forEach((n, i) => { const f = s.friends[n - 1], [x, y, r] = [f.x, f.y, f.r]; takeFriend(q.p, n); const back = hop(() => restAt(s, f), .75, 1.9, { spin: gap ? -1 : 0, start: () => { sound('giggle'); f.mood = 'happy'; f.moodFor = 1.3; }, end: () => { dust(s, f); settled(s); } }), fright = () => { f.mood = 'wow'; f.moodFor = .9; };
        if (gap) f.moves = [wait(first + i * .12, { start: () => { f.mood = 'oops'; f.moodFor = first + .3; } }), hop([x, -1.55, r + (i % 2 ? .25 : -.3)], .38, .15, { start: fright, end: () => { sound('splash'); for (let k = 0; k < 12; k++) bit(s, 'drop', x + (s.rnd() - .5) * n, -1.25, (s.rnd() - .5) * 3, 2.5 + s.rnd() * 2.5, .9, .07 + s.rnd() * .06, -9); } }), wait(.35 + i * .2, { wob: .7 }), back];
        else if (job.kind === 'scale') f.moves = [wait(.7 + i * .15, { wob: 1, start: () => { sound('wobble'); f.mood = 'oops'; f.moodFor = .7; } }), back];
        else f.moves = [wait(.55, { wob: 1.2, start: () => { if (!i) sound('wobble'); f.mood = 'oops'; f.moodFor = .5; } }), hop([x - .9 - i * .9, .5, -PI / 2], .4 + y * .06, .25, { start: fright, end: () => { sound('thunk', .6); dust(s, f); } }), wait(.35 + i * .2), back]; });
      forget(job); }
  }
  // it works: the animal goes over, whoever's free goes after it, and then the ones who made the way get up and follow
  function cross(s) {
    const q = here(s), free = s.friends.filter(f => placeOf(q.p, f.n) < 0), used = s.friends.filter(f => !free.includes(f)), next = s.at + 1; letGo(s); setMode(s, 'cross'); s.hint = null; q.done = true; q.away = used.length; s.pet.moves = [...wayOver(s, s.pet)]; s.pet.mood = 'happy'; s.pet.moodFor = 1.2;
    let t = timeOf(s.pet.moves, s.pet.x); s.pet.moves[s.pet.moves.length - 1].end = () => onward(s, next);
    free.forEach((f, i) => { const way = wayOver(s, f), lag = .55 + .45 * i; t = max(t, lag + timeOf(way, f.x)); f.moves = [wait(lag), ...way]; toNext(s, f, next); });
    used.sort((a, b) => b.x - a.x).forEach((f, i) => { f.moves = [wait(t + .05 + i * .22), hop([q.X + q.exit + .1 - i * .5, q.ledge + f.n / 2, 0], .65, 1.5 + (q.kind === 'scale' ? 1 : 0), { start: () => { sound('hop'); f.mood = 'happy'; f.moodFor = 1; q.away--; }, end: () => dust(s, f) })]; toNext(s, f, next); });
  }
  function onward(s, i) { s.at = i; s.best = 9; s.idle = 0; s.think = null; s.fresh = true; s.cam.from = { ...s.cam }; s.cam.t = 0; setMode(s, 'enter'); toNext(s, s.pet, i); if (s.stops[i].kind !== 'home') s.bubble = 0; }
  function arrived(s) {
    const q = here(s); if (q.kind !== 'home') { setMode(s, 'play'); s.best = nextMove(q.p).moves; return; }
    setMode(s, 'home'); const X = q.X + 9.4; s.family = [{ x: X, to: q.X + 7.95, size: 1.4, at: .1 }, { x: X, to: q.X + 9.15, size: 1.25, at: .7 }, { x: X, to: q.X + 6.85, size: .72, at: 1.2 }].map((a, i) => ({ ...a, y: 0, step: i, go: 0, in: 0 })); sound('creak');
  }
  function atHome(s, dt) {
    const was = s.mt - dt, at = t => was < t && s.mt >= t, q = here(s), X = q.X + 6.4; for (const a of s.family) { a.at -= dt; if (a.at > 0) continue; a.in = min(1, a.in + dt * 2.2); const go = min(a.x - a.to, dt * 2.6 * a.in); a.x -= go; a.go = go > .001 ? 1 : 0; a.step += go * 6; a.y = s.mt > 2.3 && !a.go ? abs(sin(s.mt * 6.5 + a.size * 5)) * .22 : 0; }
    if (at(.5)) sound('hop'); if (at(1.5)) { word('home', 3); s.pet.mood = 'happy'; s.pet.moodFor = 9; s.pet.face = 1; } if (at(2.1)) { sound('hooray'); spray(s, 'heart', X, 1.5, 10, 1.7, .2, 1.8, .8); } if (at(3.2)) { word('hooray', 3); for (let i = 0; i < 46; i++) bit(s, 'paper', q.X + s.rnd() * q.W, 5.4 + s.rnd() * 2, (s.rnd() - .5), -1.2 - s.rnd(), 3.4, .1 + s.rnd() * .06, -.3, ['#ffd166', '#f78fb3', '#7bdcb5', '#8fb8ff', '#fff'][i % 5]); } if (at(3.6)) spray(s, 'heart', X + .4, 1.7, 8, 1.5, .18, 1.8, .8);
    if (s.mt > 1.9) { for (const f of s.friends) { f.mood = 'happy'; f.moodFor = .3; f.cheer = true; if (!f.moves.length && s.rnd() < dt * 2.4) f.moves = [hop(() => restAt(s, f), .5, .5 + .25 * (3 - f.n), { start: () => sound('hop', .4) })]; } if (!s.pet.moves.length) s.pet.moves = [hop(() => restAt(s, s.pet), .42, .35)]; }
    if (s.mt > 6.6) { const r = { tries: s.tries, animal: s.animal, solved: s.journey.stops.length }, done = s.o.onDone; stop(); if (done) done(r); }
  }

  function move(s, dt) {
    s.t += dt; s.mt += dt; if (s.speak) { const f = s.speak; s.speak = null; f(); } talking(s); const q = here(s), cam = s.cam; let busy = s.mode !== 'play' || s.bits.length > 0;
    if (s.at === 0 && s.mode === 'enter' && s.mt > .5 && !s.said) { s.said = true; word(s.animal, 3); s.bubble = THOUGHT; } s.bubble = max(0, s.bubble - dt);
    if (cam.t < 1) { cam.t = min(1, cam.t + dt / 2.3); const to = viewOf(s, s.at), u = ease(cam.t); cam.x = lerp(cam.from.x, to.x, u); cam.k = lerp(cam.from.k, to.k, u); cam.base = lerp(cam.from.base, to.base, u); if (cam.t >= 1) for (const [i, p] of s.pics) if (i < s.at - 1) { p.c.width = p.c.height = 0; s.pics.delete(i); } }
    for (const f of s.friends) { if (f.finger && f.finger.moved) carry(s, f, dt); else if (advance(s, f, dt)) busy = true; if (f.finger) busy = true; body(s, f, dt); } if (advance(s, s.pet, dt)) busy = true; const pet = s.pet; if ((pet.moodFor -= dt) < 0) pet.mood = ''; pet.look = 1; if (!pet.moves.length && s.mode !== 'home') pet.face = 1;
    if (s.mode === 'enter' && cam.t >= 1 && s.friends.every(f => !f.moves.length) && (q.kind !== 'home' || !pet.moves.length)) arrived(s);
    if (s.mode === 'play') { thinking(s, dt); if (s.mode === 'play') counting(s, dt); helping(s, dt); } if (s.mode === 'home') { atHome(s, dt); if (st !== s) return; }
    for (const k of [s.at - 1, s.at]) if (s.stops[k] && workings(s, s.stops[k], dt)) busy = true;
    for (let i = s.bits.length - 1; i >= 0; i--) { const b = s.bits[i]; b.t += dt; if (b.t > b.life) { s.bits.splice(i, 1); continue; } b.vy += b.up * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; if (b.kind === 'puff' || b.kind === 'spark') { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } }
    s.still = busy || s.hint || q.jobs.some(job => job.count) ? 0 : (s.still || 0) + dt;
  }
  // a friend under a finger
  function carry(s, f, dt) {
    const g = f.finger, x = UX(s, g.px), y = UY(s, g.py), wasX = f.x; f.near = nearJob(s, f); const kind = f.near >= 0 ? here(s).jobs[f.near].kind : '', want = kind === 'gap' || kind === 'scale' ? PI / 2 : 0; if (f.r > PI || f.r < -PI) f.r = 0; f.r += (want - f.r) * (1 - Math.exp(-dt * 15));
    const c = cos(f.r), n = sin(f.r), tuck = f.r / (PI / 2), v = lerp(g.v, lim(g.v, -.6, .6), tuck); f.x = x - (g.u * c + v * n); f.y = y - (-g.u * n + v * c); const side = s.w / 2 / s.cam.k - .5; f.x = lim(f.x, s.cam.x - side, s.cam.x + side); f.y = max(f.y, UY(s, s.h) + .5);
    f.speed = lerp(f.speed || 0, (f.x - wasX) / max(dt, .001), .3); f.mood = 'wow'; f.moodFor = .15; if (g.fresh) { g.fresh = false; f.squashV = 2.5; }
  }
  // the springs in a friend: leaning, squashing, ears and eyes
  function body(s, f, dt) {
    const q = here(s), j = placeOf(q.p, f.n), held = f.finger && f.finger.moved, lying = abs(f.r) > .8; if ((f.moodFor -= dt) < 0) f.mood = '';
    const want = held ? lim(-(f.speed || 0) * .035, -.28, .28) : f.go ? [0, .03, .05, .17][f.n] * sin(f.step) : f.moves.length || j >= 0 ? 0 : sin(s.t * [0, 2.6, 1.6, 1.1][f.n]) * [0, .01, .02, .035][f.n]; f.bendV += ((want - f.bend) * 160 - f.bendV * 13) * dt; f.bend += f.bendV * dt; f.flop = lerp(f.flop, lim(-f.bendV * .5 + (held ? -(f.speed || 0) * .04 : 0), -.6, .6), min(1, dt * 10));
    f.squashV += (-f.squash * 260 - f.squashV * 15) * dt; f.squash = lim(f.squash + f.squashV * dt, -.3, .3); let under = false; if (j >= 0 && !f.moves.length) { const crew = q.p.crew[j]; under = lying || crew.indexOf(f.n) < crew.length - 1 || !left(q.p, j); } f.fold = lerp(f.fold, lying || under ? 1 : 0, min(1, dt * 14));
    f.lift = lerp(f.lift, held ? 1 : 0, min(1, dt * 18)); f.arms = lerp(f.arms, lying ? 0 : held || f.cheer || f.mood === 'wow' ? 1 : 0, min(1, dt * 12)); if (s.t > f.blinkAt + .14) f.blinkAt = s.t + 1.6 + s.rnd() * 3.4;
    const at = s.friends.find(q => q !== f && q.finger) || s.pet, dx = at.x - f.x, dy = f.y - at.y, d = hypot(dx, dy) || 1; f.look = f.look || [0, 0]; const k = min(1, dt * 7); f.look[0] = lerp(f.look[0], dx / d, k); f.look[1] = lerp(f.look[1], dy / d, k);
  }
  // baskets, gates and bells. True while any of them is moving
  function workings(s, q, dt) {
    const spring = (o, at, v, want, stiff, damp) => { o[v] += ((want - o[at]) * stiff - o[v] * damp) * dt; o[at] += o[v] * dt; return abs(o[v]) > .01 || abs(want - o[at]) > .004; }; let busy = spring(q, 'sway', 'swayV', 0, 60, 2.2);
    if (q.kind === 'scale') { const job = q.jobs[0], on = q.p.crew[0].filter(n => q.done || !s.friends[n - 1].moves.length).reduce((a, b) => a + b, 0) + q.extra; if (spring(q, 'lift', 'liftV', q.done ? 0 : 1.3 * Math.tanh((on - job.need) / 2.3), 45, 6.5)) busy = true; }
    q.jobs.forEach((job, j) => { if (job.kind !== 'gate') return; const top = job.given + q.p.crew[j].filter(n => q.done || !s.friends[n - 1].moves.length).reduce((a, b) => a + b, 0), low = job.size - 1.3, want = q.done && !q.away ? low : max(low, top), was = job.beam; if (spring(job, 'beam', 'beamV', want, 120, 13)) busy = true; if (was > low + .1 && job.beam <= low + .1 && q.done) { sound('thunk'); } });
    if (q.gates && q.gates.length) { const job = q.jobs.findIndex(job => job.kind === 'bell'), want = q.done || q.jobs[job].counted ? 1 : 0, was = q.open; q.open += lim(want - q.open, -dt * 1.5, dt * 1.5); if (q.open !== was) busy = true; } return busy;
  }
  function helping(s, dt) {
    if (s.friends.some(f => f.finger && f.finger.moved || f.moves.length)) return; const q = here(s); if (q.jobs.some(job => job.count) || checkPuzzle(q.p).is === 'solved') { s.hint = null; return; } s.idle += dt; if (s.hint) { s.hint.t += dt; return; }
    const first = !s.touched && s.at === 0 && s.idle > FIRST_HELP; if (first || s.o.hint !== false && s.idle > HELP) { const m = nextMove(q.p); if (m) s.hint = { f: m.f, to: m.to, t: 0 }; }
  }

  /* ================= drawing ================= */
  // one stop's ground, painted once: x0, y0 is its top left corner from the stop's start, in units
  function picOf(s, i) {
    const had = s.pics.get(i); if (had || i >= s.stops.length) return had; const q = s.stops[i], v = viewOf(s, i), half = s.w / 2 / v.k, x0 = i ? 0 : q.W / 2 - half - .3, x1 = q.kind === 'home' ? q.W / 2 + half + 2.5 : q.pitch, px = v.k * s.quality, deep = (s.h - v.base) / v.k + .7, high = v.base / v.k + .2;
    const c = canvas((x1 - x0 + .04) * px, (high + deep) * px), g = c.getContext('2d'); g.scale(px, px); g.translate(-x0, high); paintStop(g, q, s.theme, s.level, x0, x1 + .04, s.seed + i * 13, s.animal); const pic = { c, x0, y0: -high, w: c.width / px, h: c.height / px }; s.pics.set(i, pic); return pic;
  }
  function draw(s) {
    const g = s.g, q = s.quality, cam = s.cam, drift = cam.x * cam.k; g.setTransform(q, 0, 0, q, 0, 0); g.drawImage(s.sky, 0, 0, s.w, s.h);
    for (const c of s.clouds) { const w = 300 * c.size * s.h / 800, x = ((c.x + s.t * c.v - drift * .00004) % 1.3 + 1.3) % 1.3; g.drawImage(s.cloud, x * (s.w + w) - w, c.y * s.h, w, w * .43); }
    for (const [c, k] of [[s.far, .05], [s.mid, .14]]) { const w = c.width / s.soft; let x = -(((drift * k) % w) + w) % w; for (; x < s.w; x += w) g.drawImage(c, x, 0, w, s.h); }
    // from here on in units, with y going down from the path
    const K = cam.k * q; g.setTransform(K, 0, 0, K, (s.w / 2 - cam.x * cam.k) * q, cam.base * q); const half = s.w / 2 / cam.k, seen = []; s.stops.forEach((stop, i) => { if (stop.X + (i ? 0 : -9) < cam.x + half && stop.X + stop.pitch > cam.x - half) seen.push(i); });
    for (const i of seen) behind(s, g, s.stops[i]); for (const i of seen) { const p = picOf(s, i); g.drawImage(p.c, s.stops[i].X + p.x0, p.y0, p.w, p.h); } for (const i of seen) inside(s, g, s.stops[i]);
    if (s.family.length) for (const a of s.family) if (a.at <= 0) { g.save(); g.translate(a.x, -a.y); g.scale(-a.size * (.6 + .4 * a.in), a.size * (.6 + .4 * a.in)); g.globalAlpha = min(1, a.in * 3); animalDraw(g, s.animal, { step: a.step, go: a.go, t: s.t + a.size, mood: s.mt > 1.6 ? 'happy' : '', blink: 0 }); g.restore(); }
    const held = s.friends.filter(f => f.finger && f.finger.moved), rest = s.friends.filter(f => !held.includes(f)).sort((a, b) => (a.go || 0) - (b.go || 0));
    for (const f of held) ghost(s, g, f); for (const f of rest) friendAt(s, g, f); petAt(s, g); glow(s, g); for (const i of seen) front(s, g, s.stops[i]); for (const f of held) friendAt(s, g, f); if (s.hint) helper(s, g);
    for (const b of s.bits) bitDraw(g, b); if (s.bubble > 0) bubble(s, g); g.setTransform(q, 0, 0, q, 0, 0); trail(s, g);
  }
  const shadow = (g, x, y, rx, al = .2) => { g.fillStyle = `rgba(40,30,50,${al})`; dot(g, x, y, rx, .07); };
  function friendAt(s, g, f) {
    const held = f.lift; if (!f.finger && abs(f.r) < .5 && placeOf(here(s).p, f.n) < 0) { const y = pathAt(s, f.x), up = f.y - f.n / 2 - y; if (up > -.1) shadow(g, f.x, -y + .04, .5 * lim(1 - up * .2, .3, 1), .2 * lim(1 - up * .25, .2, 1)); }
    const walkHop = f.go ? [0, .16, .05, .03][f.n] * abs(sin(f.step)) : 0, waddle = f.go && f.n === 2 ? .07 * sin(f.step) : f.go && f.n === 1 ? .05 * sin(f.step) : 0, size = 1 + held * .05, sq = f.squash;
    g.save(); g.translate(f.x + (f.shake || 0), -f.y - walkHop); g.rotate(f.r + waddle + (f.shake || 0) * .8); if (abs(f.r) < .8) { g.translate(0, f.n / 2); g.scale(size * (1 - sq * .7), size * (1 + sq)); g.translate(0, -f.n / 2); } else g.scale(size, size * (1 + sq * .3));
    friendDraw(g, f.n, { bend: f.bend, fold: f.fold, step: f.go ? f.step : f.finger ? s.t * 9 : 0, flop: f.flop, look: abs(f.r) > .8 ? [f.look[1], -f.look[0]] : f.look, mood: f.mood, blink: s.t > f.blinkAt ? 1 : 0, arms: f.arms }); g.restore();
  }
  function petAt(s, g) {
    const a = s.pet, q = here(s); if (!a.moves.length && q.kind !== 'scale' || a.go) shadow(g, a.x, -pathAt(s, a.x) + .03, .36); g.save(); g.translate(a.x, -a.y); g.scale((a.face || 1) * 1.02, 1.02); const sq = a.squash = lerp(a.squash || 0, a.squashV < 0 ? -.14 : 0, .3); if (a.squashV) a.squashV = min(0, a.squashV + .35); g.scale(1 - sq * .6, 1 + sq);
    animalDraw(g, s.animal, { step: a.step, go: a.go, t: s.t, mood: a.mood, blink: s.t % 3.7 < .13 ? 1 : 0, paw: a.paw, look: a.moves.length ? 1 : lim(((s.friends.find(f => f.finger) || { x: a.x - 2 }).x - a.x) / 3, -1, 1) }); g.restore();
  }
  // behind the ground: posts, bells on their branches, gates that go down into the earth
  function behind(s, g, q) {
    for (const job of q.jobs) {
      const X = q.X + job.x;
      if (job.kind === 'gate') { const x0 = q.X + job.gateX, top = job.size + .55; post(g, x0 - .1, top); post(g, x0 + 1.2, top); const b = job.beam, P = job.size - 1.3; g.save(); g.beginPath(); g.rect(x0 - .1, -top - 1, 1.3, top + 1); g.clip(); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#b57f4e' : '#c48d5a'; roundBox(g, x0 + .03 + i * .3, -b, .28, P, .05); g.fill(); g.strokeStyle = '#7d5230'; g.lineWidth = .025; g.stroke(); } g.fillStyle = '#8a5a34'; g.fillRect(x0, -b + P * .25, 1.2, .1); if (P > 1) g.fillRect(x0, -b + P * .75, 1.2, .1); g.restore();
        // the notch it has to get to
        g.fillStyle = '#ffd766'; g.strokeStyle = '#b5832c'; g.lineWidth = .03; for (const x of [x0 - .1, x0 + 1.2]) { g.beginPath(); g.moveTo(x - .2, -job.size - .14); g.lineTo(x + .06, -job.size); g.lineTo(x - .2, -job.size + .14); g.closePath(); g.fill(); g.stroke(); }
        if (!q.done) { g.fillStyle = '#ffffff5c'; roundBox(g, X - .12, -job.size - .2, x0 + 1.36 - X, .2, .07); g.fill(); g.strokeStyle = '#5d4d86'; g.lineWidth = .04; g.setLineDash([.13, .12]); g.stroke(); g.setLineDash([]); }
        g.fillStyle = '#6e4527'; roundBox(g, X - .12, -b - .2, x0 + 1.36 - X, .22, .08); g.fill(); g.fillStyle = '#a06c3f'; roundBox(g, X - .12, -b - .2, x0 + 1.36 - X, .15, .07); g.fill(); g.fillStyle = '#f4f0e4'; for (const x of [X + .2, X + .8]) dot(g, x, -b - .12, .035); }
      if (job.kind === 'bell') { const px = X + 1.45, top = job.size + 1.25; post(g, px, top, '#8a5f3d', '#a97a50'); g.strokeStyle = '#8a5f3d'; g.lineWidth = .17; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, -top + .1); g.quadraticCurveTo(X + .9, -top - .12, X + .35, -top + .05); g.stroke(); g.strokeStyle = '#a97a50'; g.lineWidth = .09; g.beginPath(); g.moveTo(px, -top + .07); g.quadraticCurveTo(X + .9, -top - .15, X + .35, -top + .02); g.stroke(); g.fillStyle = s.theme.leaf[0]; for (const [x, a] of [[.25, .5], [.75, -.5], [1.1, .4]]) dot(g, X + x, -top - .1, .15, .07, a);
        g.save(); g.translate(X + .5, -top + .02); g.rotate(q.sway * .3); g.strokeStyle = '#e8dcc0'; g.lineWidth = .05; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, .5); g.stroke(); g.fillStyle = '#b98724'; dot(g, -q.sway * .1, 1.13, .11); g.fillStyle = '#d69f2e'; g.beginPath(); g.moveTo(-.42, 1.1); g.quadraticCurveTo(-.3, 1, -.28, .72); g.quadraticCurveTo(-.25, .42, 0, .42); g.quadraticCurveTo(.25, .42, .28, .72); g.quadraticCurveTo(.3, 1, .42, 1.1); g.closePath(); g.fill(); g.fillStyle = '#ffd45e'; g.beginPath(); g.moveTo(-.36, 1.04); g.quadraticCurveTo(-.24, .98, -.22, .72); g.quadraticCurveTo(-.2, .48, 0, .48); g.quadraticCurveTo(.06, .5, .08, .72); g.quadraticCurveTo(.1, .96, .2, 1.04); g.closePath(); g.fill(); g.fillStyle = '#fff3c0'; dot(g, -.11, .68, .04, .13, .15); g.fillStyle = '#b98724'; roundBox(g, -.44, 1.05, .88, .09, .045); g.fill(); g.restore(); }
    }
    for (const x of q.gates || []) { const X = q.X + x, down = ease(q.open) * 2.75; g.save(); for (let i = 0; i < 4; i++) { const u = X + i * .3 - .55, h = [1.95, 2.2, 2.2, 1.95][i]; g.fillStyle = i % 2 ? '#cf7f6a' : '#dc9078'; g.strokeStyle = '#8f4d42'; g.lineWidth = .035; g.beginPath(); g.moveTo(u, 1 + down); g.lineTo(u, .2 - h + down); g.lineTo(u + .14, down - h); g.lineTo(u + .28, .2 - h + down); g.lineTo(u + .28, 1 + down); g.closePath(); g.fill(); g.stroke(); } g.fillStyle = '#a9604f'; for (const v of [-.55, -1.5]) { roundBox(g, X - .62, v + down, 1.3, .17, .05); g.fill(); } g.fillStyle = '#ffd766'; dot(g, X + .05, -1.02 + down, .2); g.fillStyle = '#8f4d42'; dot(g, X + .05, -1.05 + down, .055); g.fillRect(X + .025, -1.04 + down, .05, .14); g.restore(); }
  }
  const post = (g, x, top, dark = '#7d5230', light = '#a3703f') => { g.fillStyle = dark; roundBox(g, x - .13, -top, .26, top + .2, .07); g.fill(); g.fillStyle = light; roundBox(g, x - .11, -top + .03, .13, top, .05); g.fill(); };
  // on top of the ground but behind the friends: water, and the scales
  function inside(s, g, q) {
    for (const job of q.jobs) { if (job.kind === 'gap') water(s, g, q.X + job.x, job.size, 1.32, '#5fb8d9', 0);
      if (job.kind === 'scale') { const mid = q.X + job.x + PAN + .28, l = q.lift, ends = [[q.X + job.x + PAN / 2, -l], [q.X + q.basketX + PAN / 2, l]]; post(g, mid, BEAM_Y + .25, '#6e4a7e', '#9069a3'); g.fillStyle = '#6e4a7e'; roundBox(g, mid - .55, -.16, 1.1, .2, .08); g.fill();
        g.strokeStyle = '#5a3d68'; g.lineWidth = .27; g.lineCap = 'round'; g.beginPath(); g.moveTo(ends[0][0], -BEAM_Y - ends[0][1]); g.lineTo(ends[1][0], -BEAM_Y - ends[1][1]); g.stroke(); g.strokeStyle = '#a77dbb'; g.lineWidth = .17; g.stroke(); g.fillStyle = '#ffd45e'; dot(g, mid, -BEAM_Y, .24); g.fillStyle = '#d69f2e'; dot(g, mid, -BEAM_Y, .1);
        // where the animal's basket has to get to: level with the ledge
        g.strokeStyle = '#ffe9a8'; g.lineWidth = .06; g.setLineDash([.16, .14]); g.beginPath(); g.moveTo(q.X + q.basketX - .1, -SCALE_UP + .02); g.lineTo(q.X + q.ledgeX, -SCALE_UP + .02); g.stroke(); g.setLineDash([]);
        for (const [x, up] of ends) { const y = -SCALE_UP - up; g.strokeStyle = '#efe2c8'; g.lineWidth = .045; g.beginPath(); for (const d of [-PAN / 2 + .08, PAN / 2 - .08]) { g.moveTo(x, -BEAM_Y - up); g.lineTo(x + d, y); } g.stroke(); g.fillStyle = '#ffd45e'; dot(g, x, -BEAM_Y - up, .09); }
        rowsOf(stonesIn(job.size)).forEach(([x, row], i) => blockAt(g, art.stone[i % 4], ends[1][0] - PAN / 2 + .15 + x, -SCALE_UP - l - row - .5)); if (!q.done) marksOn(s, g, q, job); }
    }
  }
  const stonesIn = n => Array(n).fill(1);
  // the scales' marks move with the basket, so they're drawn here: as many places as there are stones over there
  function marksOn(s, g, q, job) { g.save(); g.translate(q.X + job.x + .15, -SCALE_UP + q.lift); rowsOf(stonesIn(job.size)).forEach(([x, row]) => marks(g, x - .5, row, 1, 1, s.level)); g.restore(); }
  function water(s, g, x, w, y, colour, back) { g.fillStyle = colour; g.beginPath(); g.moveTo(x, 6); g.lineTo(x, y); for (let u = 0; u <= w + .01; u += .25) g.lineTo(x + u, y + .035 * sin(u * 4 + s.t * 2.4 + back)); g.lineTo(x + w, 6); g.fill(); g.strokeStyle = '#ffffff8c'; g.lineWidth = .035; g.beginPath(); for (let u = .1; u <= w - .05; u += .25) g.lineTo(x + u, y + .03 + .035 * sin(u * 4 + s.t * 2.4 + back)); g.stroke(); }
  // in front of the friends: the near side of the water and of the baskets
  function front(s, g, q) {
    for (const job of q.jobs) { if (job.kind === 'gap') water(s, g, q.X + job.x, job.size, 1.48, '#4aa5cbb8', 1.7);
      if (job.kind === 'scale') for (const [x, up] of [[q.X + job.x + PAN / 2, -q.lift], [q.X + q.basketX + PAN / 2, q.lift]]) { const y = -SCALE_UP - up; g.fillStyle = '#8f5f35'; roundBox(g, x - PAN / 2 - .04, y - .1, PAN + .08, .34, .1); g.fill(); g.fillStyle = '#d6a25f'; roundBox(g, x - PAN / 2, y - .1, PAN, .27, .09); g.fill(); g.strokeStyle = '#a9743c'; g.lineWidth = .03; for (let i = 1; i < 14; i++) { g.beginPath(); g.moveTo(x - PAN / 2 + i * PAN / 14 - .05, y - .07); g.lineTo(x - PAN / 2 + i * PAN / 14 + .05, y + .14); g.stroke(); } } }
  }
  // blocks that have been counted shine, and the newest shows its number
  function glow(s, g) {
    for (const i of [s.at - 1, s.at]) { const q = s.stops[i]; if (!q) continue; q.jobs.forEach((job, j) => { const fade = q.done ? lim(1 - (s.mode === 'cross' ? s.mt : 9) / .8, 0, 1) : 1; if (!job.lit || !fade) return;
      for (let c = 0; c < job.lit; c++) { const [x, y] = cellAt(s, q, j, c), age = s.t - job.litAt[c], hot = Math.exp(-age * 4); g.globalAlpha = fade * (.05 + .42 * hot); g.fillStyle = '#fffbd0'; roundBox(g, x - .5, -y - .5, 1, 1, .13); g.fill(); g.globalAlpha = fade * (.6 + .4 * hot); g.strokeStyle = '#fff6a8'; g.lineWidth = .05 + .05 * hot; g.stroke();
        const last = c === job.lit - 1, size = last ? 1 : lim(1 - (s.t - job.litAt[c + 1]) * 5, 0, 1), pop = ease(age * 6) * (1 + .35 * sin(min(1, age * 4) * PI)); g.globalAlpha = fade; if (size) { const side = job.kind === 'gap' ? [x, -y - 1.05] : job.kind === 'scale' ? [x, -y] : job.kind === 'step' ? [x, -job.size - .5] : [x + (job.x < 6 ? .95 : -.95), -y]; badge(g, c + 1, side[0], side[1], .34 * size * pop); } } g.globalAlpha = 1; }); }
  }
  const badge = (g, n, x, y, r) => { if (r < .02) return; g.fillStyle = '#5a4a78'; dot(g, x, y + .02, r * 1.1); g.fillStyle = '#fffaf0'; dot(g, x, y, r); numeral(g, n, x, y, r * 1.5, '#4b3b6b'); };
  // how a friend that's being carried would sit
  function ghost(s, g, f) { if (f.near < 0) return; const [x, y, r] = slotAt(s, f.n, f.near); g.save(); g.globalAlpha = .5; g.translate(x, -y); g.rotate(r); friendDraw(g, f.n, { fold: 1 }); g.globalAlpha = .8 + .2 * sin(s.t * 6); g.strokeStyle = '#fff'; g.lineWidth = .07; roundBox(g, -.5, -f.n / 2, 1, f.n, .13); g.stroke(); g.restore(); }
  // help: a pale friend goes to a good place, with a hand
  function helper(s, g) {
    const h = s.hint, f = s.friends[h.f - 1], t = h.t % 3, q = here(s), to = h.to >= 0 ? slotAt(s, h.f, h.to) : [q.X + WAIT_X[h.f], h.f / 2, 0], u = ease((t - .5) / 1.3), al = min(1, t * 4, (3 - t) * 3), x = lerp(f.x, to[0], u), y = lerp(f.y, to[1], u) + sin(u * PI) * 1, r = lerp(f.r, to[2], u); g.save(); g.globalAlpha = al * .6; g.translate(x, -y); g.rotate(r); friendDraw(g, h.f, { fold: u }); g.restore(); g.save(); g.globalAlpha = al; handDraw(g, x + .12, -y + .1, t < .4 || t > 2 ? 1.12 : 1); g.restore();
  }
  function handDraw(g, x, y, size) { g.save(); g.translate(x, y); g.scale(size * .95, size * .95); g.rotate(-.3); g.fillStyle = '#fff'; g.strokeStyle = '#5a4a78'; g.lineWidth = .05; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-.1, .5); g.lineTo(-.1, .05); g.quadraticCurveTo(-.1, -.06, 0, -.06); g.quadraticCurveTo(.1, -.06, .1, .05); g.lineTo(.1, .36); g.quadraticCurveTo(.2, .28, .28, .38); g.quadraticCurveTo(.38, .32, .44, .42); g.quadraticCurveTo(.56, .38, .58, .54); g.lineTo(.56, .78); g.quadraticCurveTo(.52, 1.02, .24, 1.02); g.quadraticCurveTo(0, 1.02, -.1, .84); g.lineTo(-.3, .6); g.quadraticCurveTo(-.34, .44, -.2, .44); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  function bitDraw(g, b) {
    const u = b.t / b.life, al = min(1, (1 - u) * 2.5); g.globalAlpha = al;
    if (b.kind === 'puff') { g.fillStyle = '#fff6e0'; dot(g, b.x, -b.y, b.size * (1 + u)); } else if (b.kind === 'drop') { g.fillStyle = '#9fdcf2'; dot(g, b.x, -b.y, b.size, b.size * 1.3); } else if (b.kind === 'spark') { g.fillStyle = b.colour; const r = b.size * (1 - u * .5); g.beginPath(); for (let i = 0; i < 8; i++) { const a = b.a + i * PI / 4, d = i % 2 ? r * .45 : r * 1.3; g.lineTo(b.x + cos(a) * d, -b.y + sin(a) * d); } g.fill(); }
    else if (b.kind === 'paper') { g.save(); g.translate(b.x, -b.y); g.rotate(b.a); g.scale(1, cos(b.a * 2)); g.fillStyle = b.colour; g.fillRect(-b.size, -b.size * .6, b.size * 2, b.size * 1.2); g.restore(); } else if (b.kind === 'heart') heart(g, b.x + sin(b.a) * .05, -b.y, b.size * ease(u * 6)); g.globalAlpha = 1;
  }
  const heart = (g, x, y, r) => { g.fillStyle = '#ff6f91'; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.5, y, x - r * .9, y - r * 1.1, x, y - r * .35); g.bezierCurveTo(x + r * .9, y - r * 1.1, x + r * 1.5, y, x, y + r); g.fill(); };
  // what the animal is thinking of: home
  function bubble(s, g) { const a = s.pet, t = THOUGHT - s.bubble, k = ease(t * 3) * ease(s.bubble * 3), x = a.x + .55, y = -a.y - 2.35; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#5a4a7833'; cloudShape(g, .03, .06); g.fillStyle = '#fff'; cloudShape(g, 0, 0); g.drawImage(homePic(s), -.97, -.9, 2, 1.62); g.restore(); }
  const cloudShape = (g, x, y) => { for (const [u, v, r] of [[-.65, .1, .55], [.65, .1, .55], [-.3, -.4, .62], [.4, -.4, .6], [0, .25, .68], [-.5, .95, .15], [-.62, 1.25, .09]]) dot(g, x + u, y + v, r); };
  function homePic(s) { if (!s.homeArt) { const c = s.homeArt = canvas(330, 268), g = c.getContext('2d'); g.scale(50, 50); g.translate(3, 4.75); const size = { hollow: .84, den: .82, pond: 1.22 }[ANIMALS[s.animal].home] || 1; g.scale(size, size); g.fillStyle = s.theme.grass; dot(g, 0, .1, 2.6 / size, .25); HOMES[ANIMALS[s.animal].home](g, 0, s.theme, random(3)); } return s.homeArt; }
  // along the top: how far it is, and home at the end
  function trail(s, g) {
    const n = s.stops.length - 1, gap = 58, x0 = s.w / 2 - n * gap / 2, y = 38, far = s.mode === 'home' ? n : s.at + (s.mode === 'enter' && s.at ? ease(s.cam.t) - 1 : 0); g.fillStyle = '#ffffff73'; roundBox(g, x0 - 34, y - 27, n * gap + 78, 54, 27); g.fill(); g.lineCap = 'round'; g.strokeStyle = '#8a745ca8'; g.lineWidth = 5; g.setLineDash([1, 11]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + n * gap - 16, y); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < n; i++) { g.fillStyle = s.stops[i].done ? '#ffc93c' : '#fffaf0'; g.strokeStyle = '#8a745c'; g.lineWidth = 2.5; g.beginPath(); g.arc(x0 + i * gap, y, 9, 0, TAU); g.fill(); g.stroke(); } g.drawImage(homePic(s), x0 + n * gap - 26, y - 27, 56, 50); if (far < n) { g.save(); g.translate(x0 + far * gap, y + 17); g.scale(34, 34); animalDraw(g, s.animal, { t: s.t, go: s.mode === 'enter' ? 1 : 0, step: s.t * 9 }); g.restore(); }
  }

  /* ---------- for tests ---------- */
  function next() {
    const s = st; if (!s || s.mode === 'home') return null; if (s.mode !== 'play' || s.friends.some(f => f.moves.length || f.finger)) return { wait: 1 }; const q = here(s), m = nextMove(q.p); if (!m) return { wait: 1 };
    const f = s.friends[m.f - 1], to = m.to >= 0 ? slotAt(s, m.f, m.to) : [q.X + WAIT_X[m.f], m.f / 2]; return { f: m.f, from: [s.left + KX(s, f.x), s.top + KY(s, f.y)], to: [s.left + KX(s, to[0]), s.top + KY(s, to[1])] };
  }
  window.BlockCrew = { start, stop, pause, resume, LINES, _st: () => st, _next: next,
    _stepOnly: ms => { const s = st; if (!s) return; s.manual = true; s.jobs.length = 0; for (let t = 0; t < ms && st === s; t += 1000 / 60) move(s, 1 / 60); }, _draw: () => st && draw(st),
    _touch: (kind, x, y, id = 1, type = 'pointer' + kind) => ({ down: onDown, move: onMove, up: onUp })[kind]({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} }),
    _rules: { FRIENDS, ANIMALS, makeJourney, makePuzzle, putFriend, takeFriend, checkPuzzle, nextMove, solutions, countLine, placeOf, layOut } };
})();
