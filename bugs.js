/* Number bugs: numbers that turn into little creatures, scatter around the screen and have to be carried home.
   Each number is drawn as a thick numeral; when it wakes up, its eyes open and its creature parts pop out
   (wings, legs, shell, tentacles...). Asleep on its home it goes back to being a plain number.
   0 ladybird, 1 caterpillar, 2 duck, 3 bee, 4 butterfly, 5 frog, 6 snail, 7 crocodile, 8 spider, 9 octopus,
   10 the caterpillar and the ladybird together.
   window.NumberBugs.start({ root, numbers, order: 'any'|'count', movement: 'lots'|'little'|'still',
     say(text) -> Promise, sfx(kind: 'squeak'|'home'|'nope'|'pop'), onPlace(n, { wrong, picks, ms }), onDone() })
   window.NumberBugs.stop() */
(function () {
  const NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  // numerals drawn as strokes in a 100 x 140 box (x 20..80, y 20..120)
  const DIGIT = {
    0: 'M50 20 C27 20 20 48 20 70 C20 92 27 120 50 120 C73 120 80 92 80 70 C80 48 73 20 50 20 Z',
    1: 'M32 42 L56 22 L56 120',
    2: 'M24 46 C24 16 78 14 78 46 C78 72 42 90 24 120 L80 120',
    3: 'M26 32 C38 14 76 14 76 42 C76 62 58 68 46 68 C62 68 80 76 80 96 C80 126 36 128 22 106',
    4: 'M62 120 L62 22 L20 88 L84 88',
    5: 'M76 22 L34 22 L29 64 C40 55 80 52 80 88 C80 124 36 126 22 104',
    6: 'M72 24 C42 18 22 48 22 84 C22 108 34 120 52 120 C70 120 80 106 80 90 C80 72 68 62 52 62 C36 62 24 72 22 84',
    7: 'M20 24 L80 24 L44 120',
    8: 'M50 66 C30 66 26 54 26 44 C26 28 38 20 50 20 C62 20 74 28 74 44 C74 54 70 66 50 66 C28 66 22 82 22 94 C22 112 36 120 50 120 C64 120 78 112 78 94 C78 82 72 66 50 66 Z',
    9: 'M28 116 C58 122 78 92 78 56 C78 32 66 20 50 20 C34 20 22 32 22 48 C22 66 34 76 50 76 C64 76 76 68 78 56',
  };
  const eye = (x, y, r, d = 0) => `<g class="eye" style="--d:${d}ms"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#222" stroke-width="2"/>`
    + `<circle class="pupil" cx="${x}" cy="${y + r * 0.15}" r="${r * 0.52}" fill="#1b1b1b"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.18}" fill="#fff"/></g>`;
  const pop = (d, inner) => `<g class="pop" style="--d:${d}ms">${inner}</g>`;
  const mouth = (x, y, w, d = 200) => pop(d, `<path d="M${x - w} ${y} Q${x} ${y + w * 0.9} ${x + w} ${y}" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>`);
  const legs = (pts, col, d) => pts.map(([x1, y1, x2, y2], i) => pop(d + i * 40, `<g class="leg" style="--i:${i}"><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${col}" stroke-width="4" stroke-linecap="round"/></g>`)).join('');
  const antenna = (x1, y1, x2, y2, col, d) => pop(d, `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${y2 + 6} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="4" fill="${col}"/>`);
  const wing = (cx, cy, rx, ry, rot, fill, d, side = '') => pop(d, `<g class="wing ${side}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="${fill}" stroke="rgba(0,0,0,.25)" stroke-width="2"/></g>`);
  // each creature: colour, parts behind the numeral, parts in front
  const C = {
    0: { col: '#e53935', name: 'ladybird',
      back: wing(6, 46, 24, 12, -35, 'rgba(180,220,255,.85)', 120, 'l') + wing(94, 46, 24, 12, 35, 'rgba(180,220,255,.85)', 120, 'r')
        + legs([[22, 58, 4, 50], [20, 76, -2, 78], [22, 96, 4, 106], [78, 58, 96, 50], [80, 76, 102, 78], [78, 96, 96, 106]], '#222', 60)
        + pop(0, '<circle cx="50" cy="14" r="15" fill="#222"/>'),
      front: pop(150, '<g class="spots"><circle cx="27" cy="44" r="5"/><circle cx="73" cy="44" r="5"/><circle cx="21" cy="84" r="5"/><circle cx="79" cy="84" r="5"/><circle cx="36" cy="114" r="5"/><circle cx="64" cy="114" r="5"/></g>')
        + antenna(44, 4, 36, -14, '#222', 180) + antenna(56, 4, 64, -14, '#222', 200) + eye(43, 12, 7) + eye(57, 12, 7, 60) },
    1: { col: '#43a047', name: 'caterpillar',
      back: legs([[56, 50, 70, 56], [56, 66, 70, 72], [56, 82, 70, 88], [56, 98, 70, 104], [56, 50, 42, 56], [56, 66, 42, 72], [56, 82, 42, 88], [56, 98, 42, 104]], '#2e7d32', 60)
        + pop(40, '<path d="M48 120 Q56 130 66 120" stroke="#2e7d32" stroke-width="6" fill="none" stroke-linecap="round"/>'),
      front: pop(120, '<path class="stripe" d="M32 42 L56 22 L56 120" fill="none" stroke="#a5d6a7" stroke-width="20" stroke-dasharray="2 14" stroke-linecap="round"/>')
        + antenna(50, 12, 42, -8, '#2e7d32', 160) + antenna(62, 12, 70, -8, '#2e7d32', 180) + eye(49, 16, 8) + eye(64, 16, 8, 60) + mouth(56, 30, 5) },
    2: { col: '#fbc02d', name: 'duck',
      back: pop(80, '<path d="M40 132 l-8 8 h18 z M68 132 l-8 8 h18 z" fill="#fb8c00"/><path d="M42 124 v10 M70 124 v10" stroke="#fb8c00" stroke-width="4"/>'),
      front: pop(60, '<path d="M24 40 L4 47 L24 54 Z" fill="#fb8c00" stroke="#e65100" stroke-width="2" stroke-linejoin="round"/>')
        + pop(140, '<g class="wing r"><path d="M50 112 C56 90 82 88 90 100 C84 104 76 112 64 112 Z" fill="#fff59d" stroke="#f9a825" stroke-width="2"/></g>')
        + eye(36, 30, 8) + pop(200, '<path d="M30 18 q6 -8 12 0" stroke="#f9a825" stroke-width="3" fill="none"/>') },
    3: { col: '#ffca28', name: 'bee',
      back: wing(70, 6, 16, 10, -20, 'rgba(200,235,255,.85)', 100, 'l') + wing(88, 18, 16, 10, 25, 'rgba(200,235,255,.85)', 130, 'r')
        + pop(60, '<path d="M24 108 L8 118 L22 98 Z" fill="#222"/>'),
      front: pop(90, '<path class="stripe" d="M26 32 C38 14 76 14 76 42 C76 62 58 68 46 68 C62 68 80 76 80 96 C80 126 36 128 22 106" fill="none" stroke="#222" stroke-width="20" stroke-dasharray="9 13"/>')
        + antenna(24, 22, 14, 4, '#222', 160) + antenna(32, 18, 34, -2, '#222', 180) + eye(24, 30, 7) + eye(37, 25, 7, 60) + mouth(32, 40, 4) },
    4: { col: '#8e24aa', name: 'butterfly',
      back: pop(80, '<g class="wing l"><path d="M44 62 C10 20 -22 46 6 74 C-12 96 16 112 44 92 Z" fill="#f06292" stroke="#ad1457" stroke-width="2"/><circle cx="12" cy="58" r="7" fill="#fff59d"/><circle cx="14" cy="92" r="5" fill="#fff59d"/></g>')
        + pop(120, '<g class="wing r"><path d="M70 62 C104 20 136 46 108 74 C126 96 98 112 70 92 Z" fill="#ffb74d" stroke="#ef6c00" stroke-width="2"/><circle cx="102" cy="58" r="7" fill="#fff59d"/><circle cx="100" cy="92" r="5" fill="#fff59d"/></g>'),
      front: antenna(56, 12, 46, -8, '#4a148c', 160) + antenna(68, 12, 78, -8, '#4a148c', 180) + eye(55, 16, 7) + eye(69, 16, 7, 60) + mouth(62, 30, 4) },
    5: { col: '#66bb6a', name: 'frog',
      back: pop(80, '<path d="M30 112 C8 110 4 126 14 132 L34 128 M74 112 C96 110 100 126 90 132 L70 128" fill="#66bb6a" stroke="#2e7d32" stroke-width="4" stroke-linejoin="round"/>')
        + pop(40, '<circle cx="40" cy="12" r="12" fill="#66bb6a"/><circle cx="66" cy="12" r="12" fill="#66bb6a"/>'),
      front: eye(40, 10, 9) + eye(66, 10, 9, 60)
        + pop(180, '<path d="M38 94 Q56 112 72 92" fill="none" stroke="#1b5e20" stroke-width="4" stroke-linecap="round"/><path class="tongue" d="M56 101 L56 101" stroke="#e53935" stroke-width="5" stroke-linecap="round"/>') },
    6: { col: '#fb8c00', name: 'snail',
      back: pop(60, '<ellipse class="foot" cx="56" cy="126" rx="46" ry="9" fill="#bcaaa4" stroke="#8d6e63" stroke-width="2"/>')
        + pop(100, '<path d="M72 22 L64 2 M72 22 L82 4" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/>'),
      front: pop(120, '<path d="M52 92 m0 0 a5 5 0 1 1 6 4 a10 10 0 1 1 -14 -12 a16 16 0 1 1 22 20" fill="none" stroke="#bf360c" stroke-width="3.5" stroke-linecap="round"/>')
        + eye(63, 2, 6) + eye(83, 4, 6, 60) + mouth(76, 34, 4) },
    7: { col: '#2e7d32', name: 'crocodile',
      back: legs([[62, 70, 76, 80], [52, 92, 66, 102], [62, 70, 50, 82], [52, 92, 40, 104]], '#1b5e20', 60)
        + pop(40, '<circle cx="34" cy="14" r="10" fill="#2e7d32"/><circle cx="50" cy="14" r="10" fill="#2e7d32"/>'),
      front: pop(100, '<path d="M26 34 l5 9 l5 -9 l5 9 l5 -9 l5 9 l5 -9 l5 9 l5 -9" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>')
        + pop(130, '<path class="stripe" d="M80 24 L44 120" fill="none" stroke="#81c784" stroke-width="10" stroke-dasharray="3 12" stroke-linecap="round"/>')
        + eye(34, 12, 7) + eye(50, 12, 7, 60) + pop(160, '<circle cx="76" cy="18" r="2.5" fill="#1b5e20"/>') },
    8: { col: '#5e35b1', name: 'spider',
      back: legs([[30, 34, 0, 18], [26, 48, -6, 46], [26, 84, -6, 80], [28, 100, 0, 118], [70, 34, 100, 18], [74, 48, 106, 46], [74, 84, 106, 80], [72, 100, 100, 118]], '#311b92', 60),
      front: eye(38, 36, 6) + eye(50, 30, 7, 40) + eye(62, 36, 6, 80) + eye(42, 50, 4.5, 120) + eye(58, 50, 4.5, 160) + eye(50, 44, 4, 200)
        + pop(220, '<path d="M45 60 l2 8 l3 -6 l3 6 l2 -8" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>') },
    9: { col: '#ec407a', name: 'octopus',
      back: [[30, 70, 14, 96], [42, 76, 34, 108], [56, 76, 60, 104]].map(([x1, y1, x2, y2], i) => pop(60 + i * 50,
        `<g class="tent" style="--i:${i}"><path d="M${x1} ${y1} Q${x1 - 14} ${(y1 + y2) / 2} ${x2} ${y2} q-8 6 -2 10" fill="none" stroke="#ec407a" stroke-width="9" stroke-linecap="round"/></g>`)).join(''),
      front: pop(120, '<path class="stripe" d="M28 116 C58 122 78 92 78 56" fill="none" stroke="#f8bbd0" stroke-width="7" stroke-dasharray="1 11" stroke-linecap="round"/>')
        + eye(40, 46, 8) + eye(60, 46, 8, 60) + mouth(50, 60, 5) },
  };
  function creatureSVG(n) {
    if (n === 10) return `<svg viewBox="-30 -25 160 190" class="crt"><g transform="translate(-14 26) scale(.68)">${one(1)}</g><g transform="translate(46 26) scale(.68)">${one(0)}</g></svg>`;
    return `<svg viewBox="-30 -25 160 190" class="crt">${one(n)}</svg>`;
  }
  function one(n) {
    const c = C[n];
    return `<g class="back">${c.back}</g><path class="dg" d="${DIGIT[n]}" fill="none" stroke="${c.col}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><g class="front">${c.front}</g>`;
  }
  function homeSVG(n) {
    const g = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (n === 10) return `<svg viewBox="-30 -25 160 190"><g transform="translate(-14 26) scale(.68)">${g(DIGIT[1])}</g><g transform="translate(46 26) scale(.68)">${g(DIGIT[0])}</g></svg>`;
    return `<svg viewBox="-30 -25 160 190">${g(DIGIT[n])}</svg>`;
  }
  const CSS = `
  .nb { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(ellipse at 50% 50%, #1b2a44 0%, #0c1424 70%); touch-action: none; user-select: none; }
  .nb .homes { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); display: flex; justify-content: center; gap: var(--gap); }
  .nb .home { width: var(--w); height: var(--h); border-radius: 22px; background: rgba(255,255,255,.07); color: rgba(255,255,255,.22); display: grid; place-items: center; transition: background .3s; }
  .nb .home svg { width: 100%; height: 100%; }
  .nb .home.hot { background: rgba(255,255,255,.18); color: rgba(255,255,255,.4); }
  .nb .home.done { background: rgba(120,220,140,.16); }
  .nb .bug { position: absolute; left: 0; top: 0; width: var(--w); height: var(--h); will-change: transform; transition: transform var(--t, 0s) cubic-bezier(.4,.1,.3,1); touch-action: none; cursor: grab; z-index: 2; }
  .nb .bug .in { width: 100%; height: 100%; transition: transform .2s; }
  .nb .bug.held { z-index: 5; } .nb .bug.held .in { transform: scale(1.18) rotate(-4deg); }
  .nb .bug.athome { z-index: 1; }
  .nb .crt { width: 100%; height: 100%; overflow: visible; }
  .nb .crt :is(.pop, .eye, .pupil, .wing, .leg, .tent, .foot) { transform-box: fill-box; transform-origin: center; }
  .nb .pop { transform: scale(0); transition: transform .45s cubic-bezier(.3,1.7,.5,1) var(--d, 0ms); }
  .nb .eye { transform: scale(0); }
  .nb .awake .pop { transform: scale(1); }
  .nb .awake .eye { transform: scale(1); animation: nbOpen .7s both var(--d, 0ms), nbBlink 4.5s infinite calc(var(--d, 0ms) + 1s + var(--bd, 0s)); }
  .nb .awake .eye .pupil { animation: nbLook 3s infinite ease-in-out var(--bd, 0s); }
  .nb .awake .wing { animation: nbFlap .18s infinite alternate ease-in-out; }
  .nb .awake .wing.r { animation-delay: .09s; }
  .nb .awake .leg { animation: nbLeg .35s infinite alternate ease-in-out calc(var(--i) * 60ms); transform-origin: 0 0; }
  .nb .awake .tent { animation: nbTent 1.1s infinite alternate ease-in-out calc(var(--i) * 200ms); transform-origin: 50% 0; }
  .nb .awake .tongue { animation: nbTongue 3.5s infinite; }
  .nb .awake .stripe { animation: nbCrawl 1.2s infinite linear; }
  .nb .awake .foot { animation: nbFoot 1.4s infinite alternate ease-in-out; }
  .nb .bug.walk .in { animation: nbWalk .32s infinite alternate ease-in-out; }
  .nb .bug.next .in { animation: nbNext 1s infinite ease-in-out; }
  .nb .bug.trick .in { animation: nbTrick .9s ease-in-out; }
  .nb .bug.dance .in { animation: nbDance .5s infinite alternate ease-in-out; }
  .nb .bug.count .in { animation: nbCount .6s ease-out; }
  .nb .bug.nope .in { animation: nbNope .45s ease-in-out; }
  @keyframes nbOpen { 0% { transform: scale(1, .08); } 55% { transform: scale(1, .08); } 75% { transform: scale(1.15, 1.1); } 100% { transform: scale(1); } }
  @keyframes nbBlink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.08); } }
  @keyframes nbLook { 0%, 100% { transform: translate(0,0); } 30% { transform: translate(-1.5px,0); } 70% { transform: translate(1.5px,.5px); } }
  @keyframes nbFlap { from { transform: scaleY(1) scaleX(1); } to { transform: scaleY(.55) scaleX(.85); } }
  @keyframes nbLeg { from { transform: rotate(-10deg); } to { transform: rotate(12deg); } }
  @keyframes nbTent { from { transform: rotate(-12deg); } to { transform: rotate(14deg); } }
  @keyframes nbTongue { 0%, 80%, 100% { d: path('M56 101 L56 101'); } 86%, 90% { d: path('M56 101 L56 126'); } }
  @keyframes nbCrawl { to { stroke-dashoffset: -32; } }
  @keyframes nbFoot { from { transform: scaleX(1); } to { transform: scaleX(1.06); } }
  @keyframes nbWalk { from { transform: translateY(0) rotate(-3deg); } to { transform: translateY(-6%) rotate(3deg); } }
  @keyframes nbNext { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-10%) scale(1.08); } }
  @keyframes nbTrick { 0% { transform: rotate(0) translateY(0); } 40% { transform: rotate(-12deg) translateY(-25%); } 70% { transform: rotate(360deg) translateY(-10%); } 100% { transform: rotate(360deg) translateY(0); } }
  @keyframes nbDance { from { transform: rotate(-10deg) translateY(0); } to { transform: rotate(10deg) translateY(-12%); } }
  @keyframes nbCount { 0% { transform: scale(1); } 40% { transform: scale(1.35) translateY(-18%); } 100% { transform: scale(1); } }
  @keyframes nbNope { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-10%) rotate(-8deg); } 75% { transform: translateX(10%) rotate(8deg); } }`;
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start(o) {
    stop();
    if (!document.getElementById('nbCss')) { const s = document.createElement('style'); s.id = 'nbCss'; s.textContent = CSS; document.head.appendChild(s); }
    const root = o.root, nums = o.numbers.slice();
    root.innerHTML = '<div class="nb"><div class="homes"></div></div>';
    const nb = root.firstChild, W = nb.clientWidth || innerWidth, H = nb.clientHeight || innerHeight;
    const n = nums.length, gap = Math.max(6, Math.min(16, W * 0.012));
    const w = Math.floor(Math.min((W * 0.94 - gap * (n - 1)) / n, (H * 0.26) / 1.19, 140)), h = Math.round(w * 1.19);
    nb.style.setProperty('--w', w + 'px'); nb.style.setProperty('--h', h + 'px'); nb.style.setProperty('--gap', gap + 'px');
    const homesEl = nb.querySelector('.homes');
    st = { o, nb, W, H, w, h, timers: [], bugs: [], start: Date.now(), lastPlace: Date.now(), done: false, order: o.order || 'any', move: o.movement || 'lots' };
    homesEl.innerHTML = nums.map(k => `<div class="home" data-n="${k}">${homeSVG(k)}</div>`).join('');
    const homeAt = k => { const r = homesEl.querySelector(`[data-n="${k}"]`).getBoundingClientRect(), b = nb.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top }; };
    for (const k of nums) {
      const el = document.createElement('div');
      el.className = 'bug'; el.dataset.n = k;
      el.innerHTML = `<div class="in">${creatureSVG(k)}</div>`;
      el.querySelectorAll('.eye').forEach(e => e.style.setProperty('--bd', rnd(0, 4).toFixed(2) + 's'));
      nb.appendChild(el);
      const p = homeAt(k);
      const b = { n: k, el, x: p.x, y: p.y, home: p, placed: false, wrong: 0, picks: [], held: false };
      st.bugs.push(b); place(b, 0);
      el.addEventListener('pointerdown', e => grab(b, e));
    }
    run(st);
    return st;
  }
  function place(b, t) { b.el.style.setProperty('--t', t + 'ms'); b.el.style.transform = `translate(${b.x}px, ${b.y}px)`; }
  const crt = b => b.el.querySelector('.crt');
  const wake = (b, on) => crt(b).classList.toggle('awake', on);
  // a spot in the top or bottom band (the homes are in the middle)
  function spot(s, near) {
    const top = [s.H * 0.03, s.H * 0.37 - s.h], bot = [s.H * 0.63, s.H * 0.97 - s.h];
    let band = Math.random() < 0.5 ? top : bot, x;
    if (near) { band = near.y < s.H / 2 ? top : bot; x = Math.min(s.W - s.w - 8, Math.max(8, near.x + rnd(-s.W * 0.18, s.W * 0.18))); }
    else x = rnd(8, s.W - s.w - 8);
    return { x, y: rnd(band[0], Math.max(band[0], band[1])) };
  }
  const nextNeeded = s => s.bugs.filter(b => !b.placed).map(b => b.n).sort((a, b) => a - b)[0];
  function markNext(s) { const k = nextNeeded(s); s.bugs.forEach(b => b.el.classList.toggle('next', s.order === 'count' && !b.placed && b.n === k && !b.held)); }
  async function run(s) {
    const o = s.o;
    await sleep(900); if (st !== s) return;
    // they all wake up: eyes open, wings and legs pop out
    for (const b of s.bugs) { wake(b, true); o.sfx && o.sfx('pop'); await sleep(140); if (st !== s) return; }
    await sleep(700); if (st !== s) return;
    o.say && o.say('Help the number bugs get home!');
    // and leap off their homes
    for (const b of s.bugs) { const p = spot(s); b.x = p.x; b.y = p.y; b.el.classList.add('walk'); place(b, 700); }
    await sleep(750); if (st !== s) return;
    s.bugs.forEach(b => b.el.classList.remove('walk'));
    markNext(s);
    s.lastPlace = Date.now();
    // wandering and tricks
    const every = s.move === 'lots' ? 900 : s.move === 'little' ? 2200 : 0;
    if (every) s.timers.push(setInterval(() => {
      const free = s.bugs.filter(b => !b.placed && !b.held); if (!free.length) return;
      const b = free[Math.floor(Math.random() * free.length)];
      if (Math.random() < 0.3) { b.el.classList.remove('trick'); void b.el.offsetWidth; b.el.classList.add('trick'); return; }
      const p = spot(s, b), d = Math.hypot(p.x - b.x, p.y - b.y), t = Math.max(600, d * (s.move === 'lots' ? 6 : 10));
      b.x = p.x; b.y = p.y; b.el.classList.add('walk'); place(b, t);
      setTimeout(() => b.el.classList.remove('walk'), t);
    }, every));
    // nothing placed for a while: the one to find next hops and says its name
    s.timers.push(setInterval(() => {
      if (s.done || Date.now() - s.lastPlace < 12000) return;
      s.lastPlace = Date.now() - 4000;
      const k = s.order === 'count' ? nextNeeded(s) : s.bugs.filter(b => !b.placed)[0]?.n;
      const b = s.bugs.find(x => x.n === k); if (!b || b.held) return;
      b.el.classList.remove('trick'); void b.el.offsetWidth; b.el.classList.add('trick');
      o.say && o.say(NAMES[k] || String(k));
    }, 1000));
  }
  function grab(b, e) {
    const s = st; if (!s || b.placed || s.done) return;
    e.preventDefault();
    b.el.setPointerCapture(e.pointerId);
    b.held = true; b.el.classList.add('held'); b.el.classList.remove('walk', 'next', 'trick');
    const r = s.nb.getBoundingClientRect();
    // where the bug is right now (it may be part way along a walk)
    const cur = b.el.getBoundingClientRect(); b.x = cur.left - r.left; b.y = cur.top - r.top; place(b, 0);
    const dx = e.clientX - r.left - b.x, dy = e.clientY - r.top - b.y;
    s.o.sfx && s.o.sfx('squeak'); s.o.say && s.o.say(NAMES[b.n] || String(b.n));
    let hot = null;
    const move = ev => {
      b.x = ev.clientX - r.left - dx; b.y = ev.clientY - r.top - dy; place(b, 0);
      const h = homeUnder(s, b); if (h !== hot) { hot && hot.classList.remove('hot'); hot = h; hot && hot.classList.add('hot'); }
    };
    const up = () => {
      b.el.removeEventListener('pointermove', move); b.el.removeEventListener('pointerup', up); b.el.removeEventListener('pointercancel', up);
      hot && hot.classList.remove('hot');
      b.held = false; b.el.classList.remove('held');
      drop(s, b, homeUnder(s, b));
    };
    b.el.addEventListener('pointermove', move); b.el.addEventListener('pointerup', up); b.el.addEventListener('pointercancel', up);
  }
  function homeUnder(s, b) {
    const cx = b.x + s.w / 2, cy = b.y + s.h / 2, r = s.nb.getBoundingClientRect();
    let best = null, bd = s.w * 0.75;
    s.nb.querySelectorAll('.home').forEach(h => {
      const q = h.getBoundingClientRect(), d = Math.hypot(q.left - r.left + q.width / 2 - cx, q.top - r.top + q.height / 2 - cy);
      if (d < bd) { bd = d; best = h; }
    });
    return best;
  }
  async function drop(s, b, home) {
    const o = s.o;
    if (!home) { markNext(s); return; }                         // let go somewhere else: it just stays there
    const k = +home.dataset.n, filled = s.bugs.some(x => x.placed && x.n === k);
    const ok = k === b.n && !filled && (s.order !== 'count' || b.n === nextNeeded(s));
    if (!ok) {
      if (!filled) { b.wrong++; b.picks.push(String(k)); }
      b.el.classList.remove('nope'); void b.el.offsetWidth; b.el.classList.add('nope');
      o.sfx && o.sfx('nope');
      o.say && o.say(k === b.n && s.order === 'count' ? `Not yet! Find ${NAMES[nextNeeded(s)]} first.` : 'Uh-uh!');
      await sleep(450); if (st !== s) return;
      const p = spot(s); b.x = p.x; b.y = p.y; b.el.classList.add('walk'); place(b, 600);
      setTimeout(() => b.el.classList.remove('walk'), 600);
      markNext(s); return;
    }
    b.placed = true; s.lastPlace = Date.now();
    b.x = b.home.x; b.y = b.home.y; place(b, 250);
    b.el.classList.add('athome'); home.classList.add('done');
    o.sfx && o.sfx('home');
    setTimeout(() => wake(b, false), 500);                        // back to being a plain number
    o.onPlace && o.onPlace(b.n, { wrong: b.wrong, picks: b.picks, ms: Date.now() - s.start });
    o.say && o.say(`${NAMES[b.n] || b.n}!`);
    markNext(s);
    if (s.bugs.every(x => x.placed)) finale(s);
  }
  async function finale(s) {
    s.done = true; s.timers.forEach(clearInterval); s.timers = [];
    await sleep(1200); if (st !== s) return;
    // count them out loud, each one waking and jumping as it's counted
    for (const b of s.bugs) {
      wake(b, true); b.el.classList.remove('count'); void b.el.offsetWidth; b.el.classList.add('count');
      s.o.sfx && s.o.sfx('pop');
      await Promise.all([s.o.say ? s.o.say(NAMES[b.n] || String(b.n)) : null, sleep(650)]);
      if (st !== s) return;
    }
    s.bugs.forEach(b => b.el.classList.add('dance'));
    s.o.say && s.o.say('Yay! All home!');
    await sleep(2600); if (st !== s) return;
    s.o.onDone && s.o.onDone();
  }
  function stop() {
    if (!st) return;
    st.timers.forEach(clearInterval);
    st.o.root.innerHTML = '';
    st = null;
  }
  window.NumberBugs = { start, stop, creatureSVG, NAMES, get state() { return st; } };
})();
