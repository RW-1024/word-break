/* Number bugs: numbers that turn into little creatures, scatter around the screen and have to be carried home.
   Each number is drawn as a thick numeral; when it wakes up, its eyes open and its creature parts pop out
   (wings, legs, shell, tentacles...). Asleep on its home it goes back to being a plain number.
   0 ladybird, 1 caterpillar, 2 swan, 3 butterfly, 4 bee, 5 frog, 6 snail, 7 crocodile, 8 spider, 9 octopus,
   10 a dragonfly made of the 1 and the 0. Asleep they keep their markings and closed eyes.
   window.NumberBugs.start({ root, numbers, roam (how many come out; the rest stay asleep at home; 0 = all), avoid (items to keep at home if it can),
     order: 'any'|'count', movement: 'lots'|'little'|'still', hint (0..1), sounds (animal sounds on),
     say(text) -> Promise, sfx(kind: 'squeak'|'home'|'nope'|'pop'), onPlace(n, { wrong, picks, ms }), onDone(),
     runners (letters: each one put home sends its real animal, a little picture, running off the far side of the screen) })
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
  /* Parts of a creature:
     mark  - always there, also asleep on its home: spots, stripes, shell, the head the eyes sit on
     shut  - closed eyes, shown while asleep
     pop   - pops out when it wakes: wings, legs, antennae, open eyes
     mover - only while it's moving or being carried (the octopus's tentacles) */
  const eye = (x, y, r, d = 0, lid = '#1a1a1a') => '<g class="hd">' +
    `<path class="shut" d="M${x - r} ${y} Q${x} ${y + r * 0.8} ${x + r} ${y}" fill="none" stroke="${lid}" stroke-width="${Math.max(2, r * 0.32)}" stroke-linecap="round"/>`
    + `<g class="eye" style="--d:${d}ms"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#222" stroke-width="2"/>`
    + `<circle class="pupil" cx="${x}" cy="${y + r * 0.15}" r="${r * 0.52}" fill="#1b1b1b"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.18}" fill="#fff"/></g></g>`;
  const pop = (d, inner, cls = '') => `<g class="pop ${cls}" style="--d:${d}ms">${inner}</g>`;
  const mark = inner => `<g class="mark">${inner}</g>`;
  const mouth = (x, y, w, d = 200) => pop(d, `<path d="M${x - w} ${y} Q${x} ${y + w * 0.9} ${x + w} ${y}" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>`, 'hd');
  const legs = (pts, col, d, wdt = 4) => pts.map(([x1, y1, x2, y2], i) => pop(d + i * 30, `<g class="leg" style="--i:${i}"><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${col}" stroke-width="${wdt}" stroke-linecap="round"/></g>`)).join('');
  const antenna = (x1, y1, x2, y2, col, d) => pop(d, `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${y2 + 6} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="4" fill="${col}"/>`, 'hd');
  const wing = (cx, cy, rx, ry, rot, fill, d, side = '') => pop(d, `<g class="wing ${side}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="${fill}" stroke="rgba(0,0,0,.25)" stroke-width="2"/></g>`);
  const along = (d, col, w, dash, cls = '', cap = 'round') => `<path class="${cls}" d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="${cap}"/>`;
  // stripes straight across, kept inside the shape (the shape is the mask), whatever direction its lines go
  let maskN = 0;
  const bands = (paths, col, thick = 7, step = 14, w = 20) => {
    const id = 'nbm' + (++maskN), rows = [];
    for (let y = 8; y < 140; y += step) rows.push(`<rect x="-40" y="${y}" width="180" height="${thick}" fill="${col}"/>`);
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="220">${[].concat(paths).map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</mask><g mask="url(#${id})">${rows.join('')}</g>`;
  };
  const tail = (d, col, w, dl = 120) => pop(dl, `<g class="tail"><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/></g>`);
  const whiskers = (x, y, d = 220) => pop(d, `<path d="M${x - 3} ${y} l-14 -3 M${x - 3} ${y + 2} l-14 3 M${x + 3} ${y} l14 -3 M${x + 3} ${y + 2} l14 3" stroke="#333" stroke-width="1.5" stroke-linecap="round"/>`, 'hd');
  // caterpillar legs: pairs all the way down the stem
  const catLegs = [];
  for (let y = 44; y <= 112; y += 10) catLegs.push([56, y, 70, y + 5], [56, y, 42, y + 5]);
  /* octopus: the 9's own tail is one tentacle; seven more just like it come out round the body, as if the 9 were
     turned round its circle (eight in all). They grow out from under the body when it moves. */
  const TAIL = 'M78 56 C78 92 58 122 28 116';
  const tentacles = Array.from({ length: 7 }, (_, j) => {
    const i = j + 1;
    return `<g class="mover oct" style="--i:${i}"><g transform="rotate(${i * 45} 50 48)"><g class="tent oct" style="--i:${i}"><path d="${TAIL}" fill="none" stroke="#ec407a" stroke-width="15" stroke-linecap="round"/>`
      + `<path d="${TAIL}" fill="none" stroke="#f8bbd0" stroke-width="6" stroke-dasharray="1 11" stroke-linecap="round"/></g></g></g>`;
  }).join('');
  // each creature: colour, parts behind the numeral, parts in front
  const C = {
    0: { col: '#e53935', name: 'ladybird',
      back: wing(6, 46, 24, 12, -35, 'rgba(180,220,255,.85)', 120, 'l') + wing(94, 46, 24, 12, 35, 'rgba(180,220,255,.85)', 120, 'r')
        + legs([[22, 58, 4, 50], [20, 76, -2, 78], [22, 96, 4, 106], [78, 58, 96, 50], [80, 76, 102, 78], [78, 96, 96, 106]], '#222', 60)
        + mark('<circle cx="50" cy="14" r="15" fill="#222"/>'),
      front: mark('<g fill="#1a1a1a"><circle cx="27" cy="44" r="5"/><circle cx="73" cy="44" r="5"/><circle cx="21" cy="84" r="5"/><circle cx="79" cy="84" r="5"/><circle cx="36" cy="114" r="5"/><circle cx="64" cy="114" r="5"/></g>')
        + antenna(44, 4, 36, -14, '#222', 180) + antenna(56, 4, 64, -14, '#222', 200) + eye(43, 12, 7, 0, '#eee') + eye(57, 12, 7, 60, '#eee') },
    1: { col: '#2e7d32', name: 'caterpillar',
      back: legs(catLegs, '#1b5e20', 40, 3.5),
      front: mark(bands(DIGIT[1], '#9ccc65', 6, 12))
        + antenna(50, 12, 42, -8, '#1b5e20', 160) + antenna(62, 12, 70, -8, '#1b5e20', 180) + eye(49, 16, 8) + eye(64, 16, 8, 60) + mouth(57, 30, 5) },
    2: { col: '#f5f5f5', name: 'swan',
      back: pop(80, '<path class="ripple" d="M10 132 q10 -6 20 0 t20 0 t20 0 t20 0" fill="none" stroke="#90caf9" stroke-width="3" stroke-linecap="round"/>')
        + `<g class="mover" style="--i:0"><g class="wing l"><path d="M56 100 C34 56 -18 40 -28 62 C-12 66 -20 78 -6 82 C-16 92 0 100 14 98 C24 106 42 106 56 104 Z" fill="#fff" stroke="#bdbdbd" stroke-width="2" stroke-linejoin="round"/><path d="M48 98 C30 80 4 66 -14 66 M44 102 C26 92 8 86 -2 86" fill="none" stroke="#d6d6d6" stroke-width="2"/></g></g>`
        + `<g class="mover" style="--i:1"><g class="wing r"><path d="M48 100 C70 56 122 40 132 62 C116 66 124 78 110 82 C120 92 104 100 90 98 C80 106 62 106 48 104 Z" fill="#fff" stroke="#bdbdbd" stroke-width="2" stroke-linejoin="round"/><path d="M56 98 C74 80 100 66 118 66 M60 102 C78 92 96 86 106 86" fill="none" stroke="#d6d6d6" stroke-width="2"/></g></g>`,
      front: mark('<path d="M24 41 L6 47 L24 53 Z" fill="#fb8c00" stroke="#e65100" stroke-width="2" stroke-linejoin="round"/><circle cx="25" cy="41" r="5" fill="#212121"/>')
        + pop(140, '<g class="folded"><path d="M46 114 C50 84 84 80 94 96 C88 98 86 104 78 104 C82 108 76 114 64 114 Z" fill="#fff" stroke="#bdbdbd" stroke-width="2" stroke-linejoin="round"/><path d="M60 104 q10 -10 22 -8 M56 110 q12 -6 22 -4" stroke="#cfcfcf" stroke-width="2" fill="none"/></g>')
        + eye(36, 30, 7) },
    // 3 is a butterfly: the 3 is one pair of wings; when it wakes, a matching pair unfolds on the left and flaps
    3: { col: '#8e24aa', name: 'butterfly',
      back: pop(150, `<g class="mwing"><path d="M22 32 C10 14 -28 14 -28 42 C-28 62 -10 68 2 68 C-14 68 -32 76 -32 96 C-32 126 12 128 26 106" fill="none" stroke="#e1bee7" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`
          + `<path d="M22 32 C10 14 -28 14 -28 42 C-28 62 -10 68 2 68 C-14 68 -32 76 -32 96 C-32 126 12 128 26 106" fill="none" stroke="#fff59d" stroke-width="6" stroke-dasharray="1 16" stroke-linecap="round"/></g>`)
        + pop(100, '<ellipse cx="24" cy="70" rx="6" ry="40" fill="#4a148c"/>'),
      front: mark(along(DIGIT[3], '#fff59d', 6, '1 16'))
        + antenna(20, 22, 10, 2, '#4a148c', 160) + antenna(28, 22, 38, 2, '#4a148c', 180) + eye(19, 30, 6) + eye(30, 30, 6, 60) },
    // 4 is a bee: the 4 is its body with stripes, wings come off the little nub at the back, the stinger at the bottom
    4: { col: '#ffca28', name: 'bee',
      back: wing(80, 58, 16, 10, -35, 'rgba(200,235,255,.85)', 100, 'l') + wing(94, 72, 16, 10, 10, 'rgba(200,235,255,.85)', 130, 'r')
        + pop(60, '<path d="M54 126 L62 146 L70 126 Z" fill="#222"/>'),
      front: mark(bands(DIGIT[4], '#222', 8, 16))
        + antenna(56, 12, 46, -6, '#222', 160) + antenna(66, 12, 76, -6, '#222', 180) + eye(55, 18, 7, 0, '#ffe082') + eye(69, 18, 7, 60, '#ffe082') + mouth(62, 32, 4) },
    5: { col: '#66bb6a', name: 'frog',
      back: pop(80, '<path d="M30 112 C8 110 4 126 14 132 L34 128 M74 112 C96 110 100 126 90 132 L70 128" fill="#66bb6a" stroke="#2e7d32" stroke-width="4" stroke-linejoin="round"/>')
        + mark('<circle cx="40" cy="12" r="12" fill="#66bb6a"/><circle cx="66" cy="12" r="12" fill="#66bb6a"/>'),
      front: mark(along(DIGIT[5], '#2e7d32', 7, '1 15'))
        + eye(40, 10, 9) + eye(66, 10, 9, 60)
        + pop(180, '<path d="M38 94 Q56 112 72 92" fill="none" stroke="#1b5e20" stroke-width="4" stroke-linecap="round"/><path class="tongue" d="M56 101 L56 101" stroke="#e53935" stroke-width="5" stroke-linecap="round"/>') },
    6: { col: '#fb8c00', name: 'snail',
      back: pop(60, '<ellipse class="foot" cx="56" cy="126" rx="46" ry="9" fill="#bcaaa4" stroke="#8d6e63" stroke-width="2"/>')
        + mark('<path d="M72 22 L64 4 M72 22 L82 6" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/>'),
      front: mark('<path d="M52 92 m0 0 a5 5 0 1 1 6 4 a10 10 0 1 1 -14 -12 a16 16 0 1 1 22 20" fill="none" stroke="#bf360c" stroke-width="3.5" stroke-linecap="round"/>')
        + eye(63, 3, 6) + eye(83, 5, 6, 60) + mouth(76, 34, 4) },
    7: { col: '#2e7d32', name: 'crocodile',
      back: legs([[62, 70, 76, 80], [52, 92, 66, 102], [62, 70, 50, 82], [52, 92, 40, 104]], '#1b5e20', 60, 5)
        + mark('<circle cx="34" cy="14" r="10" fill="#2e7d32"/><circle cx="50" cy="14" r="10" fill="#2e7d32"/>'),
      front: pop(100, '<path d="M26 34 l5 9 l5 -9 l5 9 l5 -9 l5 9 l5 -9 l5 9 l5 -9" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>')
        + mark(along('M80 24 L44 120', '#81c784', 10, '3 12', 'stripe') + '<circle cx="76" cy="18" r="2.5" fill="#1b5e20"/>')
        + eye(34, 12, 7, 0, '#a5d6a7') + eye(50, 12, 7, 60, '#a5d6a7') },
    8: { col: '#5e35b1', name: 'spider',
      back: legs([[30, 34, 0, 18], [26, 48, -6, 46], [26, 84, -6, 80], [28, 100, 0, 118], [70, 34, 100, 18], [74, 48, 106, 46], [74, 84, 106, 80], [72, 100, 100, 118]], '#311b92', 60, 4.5),
      front: mark(along(DIGIT[8], '#9575cd', 5, '1 9'))
        + eye(41, 30, 6.5, 0, '#d1c4e9') + eye(59, 30, 6.5, 40, '#d1c4e9') + eye(31, 38, 4.5, 80, '#d1c4e9') + eye(69, 38, 4.5, 120, '#d1c4e9')
        + eye(43, 43, 4, 160, '#d1c4e9') + eye(57, 43, 4, 200, '#d1c4e9') + eye(36, 50, 3.5, 240, '#d1c4e9') + eye(64, 50, 3.5, 280, '#d1c4e9')
        + pop(300, '<path d="M45 60 l2 8 l3 -6 l3 6 l2 -8" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>') },
    9: { col: '#ec407a', name: 'octopus',
      back: tentacles,
      front: mark(along('M28 116 C58 122 78 92 78 56', '#f8bbd0', 7, '1 11'))
        + eye(40, 22, 7, 0, '#880e4f') + eye(60, 22, 7, 60, '#880e4f') + mouth(50, 36, 4) },
  };
  // 10: the caterpillar's 1 and the ladybird's 0 join up into a dragonfly (the 0 is its head, the 1 its tail),
  // then come apart into a 10 again when it falls asleep
  function ten() {
    return `<g class="t1"><path class="dg" d="${DIGIT[1]}" fill="none" stroke="${C[1].col}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>${mark(bands(DIGIT[1], '#9ccc65', 6, 12))}</g>`
      + wing(66, 56, 30, 8, -40, 'rgba(180,220,255,.85)', 200, 'l') + wing(74, 66, 28, 7, -18, 'rgba(180,220,255,.85)', 240, 'r')
      + wing(66, 108, 30, 8, 40, 'rgba(180,220,255,.85)', 220, 'l') + wing(74, 98, 28, 7, 18, 'rgba(180,220,255,.85)', 260, 'r')
      + `<g class="t0"><path class="dg" d="${DIGIT[0]}" fill="none" stroke="${C[0].col}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`
      + mark('<g fill="#1a1a1a"><circle cx="21" cy="84" r="5"/><circle cx="79" cy="84" r="5"/><circle cx="50" cy="118" r="5"/></g>')
      + eye(36, 42, 11) + eye(64, 42, 11, 60) + mouth(50, 64, 7) + '</g>';
  }
  /* How each animal gets about (travel: px per second) and plays on the spot.
     zip: ladybird zips and does a loop; wriggle: caterpillar inches along and wriggles; fly: swan flies
     (big wings out) and preens; buzz: bee zigzags and buzzes round; flutter: butterfly bobs and flutters up; hop: frog hops
     and does a big jump; slow: snail creeps and hides in its shell; shake: crocodile wiggles fast and does a
     roll; scuttle: spider scuttles and drops on a thread; swoosh: octopus swooshes and spins with its
     tentacles out; dart: dragonfly darts and hovers. */
  const MOTION = {
    0: ['zip', 700, 'loop'], 1: ['wriggle', 70, 'wriggle'], 2: ['fly', 260, 'preen'], 3: ['flutter', 220, 'flutterup'],
    4: ['buzz', 320, 'buzzround'], 5: ['hop', 300, 'jump'], 6: ['slow', 40, 'hide'], 7: ['shake', 260, 'roll'],
    8: ['scuttle', 420, 'drop'], 9: ['swoosh', 900, 'spin'], 10: ['dart', 650, 'hover'],
  };
  /* Bigger numbers: 11 to 99 are the two digit animals side by side, moving as one (the tens digit leads).
     100 is a centipede made of 1 0 0. Letters are letter animals: the letter's own shape with dots, eyes,
     antennae, little feet, and wings on every other one. */
  /* Letter animals: each letter turns into an animal that starts with it (mostly mammals and birds), picked
     to suit the letter's shape. A alligator, B bear, C cat, D dog, E elephant, F flamingo, G giraffe, H hippo,
     I iguana, J jellyfish, K kangaroo, L lion, M mouse, N narwhal, O owl, P penguin, Q quail, R rabbit, S snake,
     T tiger, U unicorn, V vulture, W whale, X X-ray fish, Y yak, Z zebra. */
  const G = () => window.GLYPHS || { write: {}, eyes: {}, letters: [] };
  const W = ch => G().write[ch] || [];
  const tri = (pts, col) => `<path d="M${pts}Z" fill="${col}"/>`;
  const LA = {
    A: { col: '#43a047', name: 'alligator', move: ['shake', 260, 'roll'],
      mark: '<circle cx="44" cy="26" r="9" fill="#43a047"/><circle cx="58" cy="26" r="9" fill="#43a047"/>' + along('M22 120 L50 20 L78 120', '#2e7d32', 5, '1 10'),
      back: tail('M78 120 C92 126 104 116 114 124', '#43a047', 10),
      front: pop(140, '<path d="M37 78 l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>', 'hd') + eye(44, 24, 6, 0, '#a5d6a7') + eye(58, 24, 6, 60, '#a5d6a7') },
    B: { col: '#8d6e63', name: 'bear', move: ['wriggle', 90, 'jump'],
      mark: '<circle cx="26" cy="12" r="9" fill="#8d6e63"/><circle cx="26" cy="12" r="4" fill="#f8bbd0"/><circle cx="58" cy="12" r="9" fill="#8d6e63"/><circle cx="58" cy="12" r="4" fill="#f8bbd0"/><ellipse cx="43" cy="34" rx="8" ry="5" fill="#d7ccc8"/><circle cx="43" cy="32" r="2.6" fill="#222"/>',
      back: pop(80, '<ellipse cx="32" cy="128" rx="9" ry="6" fill="#6d4c41"/><ellipse cx="62" cy="128" rx="9" ry="6" fill="#6d4c41"/>'),
      front: eye(36, 24, 5.5, 0, '#efebe9') + eye(50, 24, 5.5, 60, '#efebe9') + mouth(43, 39, 3) },
    C: { col: '#fb8c00', name: 'cat', move: ['zip', 600, 'jump'],
      mark: tri('30 28 L33 6 L46 20 ', '#fb8c00') + tri('52 18 L63 2 L66 24 ', '#fb8c00') + bands(W('C'), '#e65100', 5, 14) + '<circle cx="48" cy="33" r="2.5" fill="#f48fb1"/>',
      back: tail('M78 102 C96 96 102 76 92 64', '#fb8c00', 8),
      front: whiskers(48, 34) + eye(40, 25, 5.5, 0, '#ffe0b2') + eye(55, 24, 5.5, 60, '#ffe0b2') },
    D: { col: '#c49a6c', name: 'dog', move: ['hop', 320, 'spin'],
      mark: '<path d="M30 16 C12 18 8 46 18 54 C24 46 26 30 34 24 Z" fill="#6d4c41"/><circle cx="66" cy="32" r="4" fill="#222"/>',
      back: tail('M26 100 C12 96 8 84 12 72', '#c49a6c', 7),
      front: pop(180, '<path d="M58 40 q5 12 10 0 Z" fill="#f06292"/>', 'hd') + eye(42, 26, 5.5, 0, '#efebe9') + eye(55, 25, 5.5, 60, '#efebe9') },
    E: { col: '#90a4ae', name: 'elephant', move: ['slow', 60, 'preen'],
      mark: '<ellipse cx="10" cy="52" rx="15" ry="22" fill="#b0bec5" stroke="#78909c" stroke-width="2"/><path d="M60 80 q8 6 14 -2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
      back: tail('M68 70 C82 74 86 92 78 102 C74 106 70 102 72 98', '#90a4ae', 9),
      front: eye(42, 32, 6, 0, '#eceff1') },
    F: { col: '#f06292', name: 'flamingo', move: ['fly', 240, 'preen'],
      mark: '<path d="M78 16 L92 24 L80 30 Z" fill="#212121"/><path d="M76 16 L84 20 L78 26 Z" fill="#fff"/>',
      back: pop(80, '<path d="M26 120 L26 138 M26 128 L36 122" stroke="#f06292" stroke-width="3.5" fill="none" stroke-linecap="round"/>') + pop(120, '<g class="wing r"><path d="M26 50 C48 56 50 84 30 94 Z" fill="#f8bbd0" stroke="#ec407a" stroke-width="2"/></g>'),
      front: eye(64, 20, 5.5, 0, '#fce4ec') },
    G: { col: '#fbc02d', name: 'giraffe', move: ['slow', 80, 'hover'],
      mark: along(W('G')[0], '#8d6e63', 11, '5 11', '', 'butt') + '<path d="M42 18 L39 4 M56 16 L58 2" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/><circle cx="39" cy="3" r="3.5" fill="#6d4c41"/><circle cx="58" cy="1" r="3.5" fill="#6d4c41"/>',
      back: pop(80, '<ellipse cx="32" cy="16" rx="7" ry="4" fill="#fbc02d"/><ellipse cx="66" cy="14" rx="7" ry="4" fill="#fbc02d"/>'),
      front: eye(44, 24, 5.5, 0, '#6d4c41') + eye(56, 22, 5.5, 60, '#6d4c41') },
    H: { col: '#9575cd', name: 'hippo', move: ['slow', 70, 'jump'],
      mark: '<circle cx="24" cy="13" r="6" fill="#9575cd"/><circle cx="76" cy="13" r="6" fill="#9575cd"/><circle cx="46" cy="75" r="2" fill="#4527a0"/><circle cx="54" cy="75" r="2" fill="#4527a0"/>',
      back: pop(80, '<ellipse cx="24" cy="128" rx="8" ry="5" fill="#7e57c2"/><ellipse cx="76" cy="128" rx="8" ry="5" fill="#7e57c2"/>'),
      front: pop(160, '<rect x="42" y="79" width="5" height="7" fill="#fff"/><rect x="53" y="79" width="5" height="7" fill="#fff"/>', 'hd') + eye(42, 62, 6, 0, '#ede7f6') + eye(58, 62, 6, 60, '#ede7f6') },
    I: { col: '#7cb342', name: 'iguana', move: ['scuttle', 380, 'roll'],
      mark: Array.from({ length: 8 }, (_, i) => tri(`40 ${34 + i * 10} L30 ${38 + i * 10} L40 ${42 + i * 10} `, '#33691e')).join('') + along('M50 20 L50 120', '#aed581', 5, '1 10'),
      back: tail('M68 120 C86 122 98 110 92 96', '#7cb342', 7),
      front: eye(44, 21, 5, 0, '#dcedc8') + eye(56, 21, 5, 60, '#dcedc8') },
    J: { col: '#4dd0e1', name: 'jellyfish', move: ['swoosh', 700, 'spin'],
      mark: '<path d="M48 26 C48 2 86 2 86 26 Z" fill="#80deea" stroke="#26c6da" stroke-width="2"/>',
      back: [52, 76, 84].map((x, i) => pop(60 + i * 40, `<g class="tent" style="--i:${i}"><path d="M${x} 26 q-7 10 0 20 q7 10 0 20 q-7 10 0 20" fill="none" stroke="#80deea" stroke-width="4" stroke-linecap="round"/></g>`)).join(''),
      front: eye(61, 16, 5, 0, '#006064') + eye(74, 16, 5, 60, '#006064') + mouth(67, 22, 3) },
    K: { col: '#c68642', name: 'kangaroo', move: ['hop', 380, 'jump'],
      mark: tri('22 24 L16 -2 L30 14 ', '#c68642') + tri('30 20 L34 -4 L40 14 ', '#c68642') + '<circle cx="18" cy="34" r="2.5" fill="#3e2723"/>',
      back: tail('M76 120 C92 124 104 128 114 134', '#c68642', 8),
      front: pop(140, '<path d="M26 86 q12 10 0 22" stroke="#8d5524" stroke-width="3" fill="none"/>') + eye(30, 28, 5.5, 0, '#ffe0b2') },
    L: { col: '#f9a825', name: 'lion', move: ['zip', 500, 'roll'],
      mark: Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<circle cx="${(28 + Math.cos(a) * 15).toFixed(1)}" cy="${(26 + Math.sin(a) * 15).toFixed(1)}" r="7" fill="#e65100"/>`; }).join('') + '<circle cx="28" cy="26" r="12" fill="#f9a825"/><circle cx="28" cy="31" r="2.2" fill="#5d4037"/>',
      back: pop(120, '<g class="tail"><path d="M76 120 C90 118 94 104 98 96" fill="none" stroke="#f9a825" stroke-width="5" stroke-linecap="round"/><circle cx="98" cy="94" r="5" fill="#e65100"/></g>'),
      front: whiskers(28, 32) + eye(23, 24, 4.5, 0, '#fff3e0') + eye(33, 24, 4.5, 60, '#fff3e0') },
    M: { col: '#bdbdbd', name: 'mouse', move: ['scuttle', 450, 'loop'],
      mark: '<circle cx="16" cy="12" r="12" fill="#bdbdbd"/><circle cx="16" cy="12" r="7" fill="#f8bbd0"/><circle cx="84" cy="12" r="12" fill="#bdbdbd"/><circle cx="84" cy="12" r="7" fill="#f8bbd0"/><circle cx="50" cy="86" r="3" fill="#f48fb1"/>',
      back: tail('M80 120 C96 128 106 112 96 102', '#f48fb1', 3),
      front: whiskers(50, 86) + eye(44, 72, 5, 0, '#616161') + eye(56, 72, 5, 60, '#616161') },
    N: { col: '#5c8db8', name: 'narwhal', move: ['swoosh', 800, 'spin'],
      mark: along('M24 120 L24 20 L76 120 L76 20', '#bbdefb', 5, '1 12') + '<path d="M76 18 L84 -14" stroke="#fff8e1" stroke-width="5" stroke-linecap="round"/><path d="M77 12 l5 -2 M79 4 l5 -2 M81 -4 l5 -2" stroke="#d7ccc8" stroke-width="1.5"/>',
      back: pop(100, '<path d="M76 122 l12 12 l-12 -5 l-12 5 Z" fill="#5c8db8"/>'),
      front: eye(32, 40, 5, 0, '#e3f2fd') + eye(42, 52, 5, 60, '#e3f2fd') },
    O: { col: '#8d6e63', name: 'owl', move: ['fly', 260, 'hover'],
      mark: tri('28 28 L22 6 L40 22 ', '#8d6e63') + tri('72 28 L78 6 L60 22 ', '#8d6e63') + '<path d="M45 54 L55 54 L50 64 Z" fill="#ffb300"/>' + along(W('O')[0], '#d7ccc8', 5, '2 9'),
      back: pop(100, '<g class="wing l"><ellipse cx="12" cy="80" rx="9" ry="22" fill="#6d4c41"/></g><g class="wing r"><ellipse cx="88" cy="80" rx="9" ry="22" fill="#6d4c41"/></g>') + pop(80, '<path d="M40 122 l-4 8 M44 122 v9 M56 122 v9 M60 122 l4 8" stroke="#ffb300" stroke-width="3" stroke-linecap="round"/>'),
      front: eye(38, 42, 10, 0, '#ffe0b2') + eye(62, 42, 10, 60, '#ffe0b2') },
    P: { col: '#263238', name: 'penguin', move: ['wriggle', 100, 'preen'],
      mark: '<path d="M26 40 L26 114" stroke="#eceff1" stroke-width="10" stroke-linecap="round"/><path d="M78 40 L92 46 L78 52 Z" fill="#ffa000"/>',
      back: pop(80, '<path d="M14 126 h16 l-8 -6 Z M28 126 h16 l-8 -6 Z" fill="#ffa000"/>') + pop(120, '<g class="wing l"><path d="M16 56 C4 70 4 90 12 100" stroke="#263238" stroke-width="8" fill="none" stroke-linecap="round"/></g>'),
      front: eye(40, 22, 5.5, 0, '#cfd8dc') + eye(55, 22, 5.5, 60, '#cfd8dc') },
    Q: { col: '#a1887f', name: 'quail', move: ['hop', 300, 'jump'],
      mark: '<path d="M50 20 C50 6 60 0 66 4 C58 6 54 10 54 20 Z" fill="#4e342e"/><path d="M46 38 L54 38 L50 45 Z" fill="#424242"/>' + along(W('Q')[0], '#efebe9', 4, '1 8'),
      back: pop(80, '<path d="M42 122 v9 M38 131 h8 M58 122 v9 M54 131 h8" stroke="#6d4c41" stroke-width="2.5" stroke-linecap="round"/>'),
      front: eye(40, 30, 5.5, 0, '#efebe9') + eye(60, 30, 5.5, 60, '#efebe9') },
    R: { col: '#eeeeee', name: 'rabbit', move: ['hop', 420, 'jump'],
      mark: '<path d="M28 22 C22 0 24 -16 30 -18 C36 -16 36 0 34 22 Z" fill="#eeeeee"/><path d="M42 22 C40 0 44 -16 50 -16 C54 -12 50 4 46 22 Z" fill="#eeeeee"/><path d="M30 18 C28 4 29 -8 31 -12 M45 18 C45 4 47 -6 49 -10" stroke="#f8bbd0" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="41" cy="33" r="2.6" fill="#f48fb1"/>',
      back: pop(100, '<circle cx="14" cy="98" r="8" fill="#fff"/>'),
      front: whiskers(41, 34) + eye(34, 25, 5, 0, '#9e9e9e') + eye(48, 25, 5, 60, '#9e9e9e') },
    S: { col: '#2e7d32', name: 'snake', move: ['wriggle', 120, 'wriggle'],
      mark: bands(W('S'), '#a5d6a7', 5, 12),
      back: '',
      front: pop(160, '<path d="M86 40 L96 46 l4 -3 M96 46 l4 3" stroke="#e53935" stroke-width="2.5" fill="none" stroke-linecap="round"/>', 'hd') + eye(70, 28, 5, 0, '#a5d6a7') + eye(80, 35, 5, 60, '#a5d6a7') },
    T: { col: '#fb8c00', name: 'tiger', move: ['zip', 600, 'roll'],
      mark: bands(W('T'), '#212121', 5, 13) + '<circle cx="35" cy="11" r="6" fill="#fb8c00"/><circle cx="65" cy="11" r="6" fill="#fb8c00"/>',
      back: tail('M50 120 C66 128 76 116 72 104', '#fb8c00', 7),
      front: whiskers(50, 30) + eye(44, 22, 5, 0, '#fff3e0') + eye(56, 22, 5, 60, '#fff3e0') },
    U: { col: '#f5f5f5', name: 'unicorn', move: ['dart', 600, 'hover'],
      mark: '<path d="M22 14 L27 -14 L32 14 Z" fill="#ffd54f"/>' + ['#f48fb1', '#ce93d8', '#90caf9', '#a5d6a7'].map((c, i) => `<circle cx="16" cy="${28 + i * 10}" r="5" fill="${c}"/>`).join(''),
      back: tail('M78 24 C94 14 100 32 90 42', '#ce93d8', 6),
      front: eye(30, 30, 5, 0, '#9e9e9e') },
    V: { col: '#5d4037', name: 'vulture', move: ['fly', 300, 'flutterup'],
      mark: '<ellipse cx="50" cy="104" rx="13" ry="6" fill="#eeeeee"/><circle cx="50" cy="118" r="9" fill="#f8bbd0"/><path d="M50 124 q7 2 2 9" stroke="#424242" stroke-width="3" fill="none" stroke-linecap="round"/>',
      back: pop(100, along('M20 20 L50 120 L80 20', '#8d6e63', 30, '2 7', '', 'butt')),
      front: eye(46, 116, 3.5, 0, '#5d4037') + eye(54, 116, 3.5, 60, '#5d4037') },
    W: { col: '#1e88e5', name: 'whale', move: ['swoosh', 700, 'drop'],
      mark: along(W('W')[0], '#bbdefb', 5, '1 12'),
      back: pop(120, '<path d="M50 44 C44 28 40 24 32 26 M50 44 C56 28 60 24 68 26 M50 44 V24" stroke="#81d4fa" stroke-width="4" fill="none" stroke-linecap="round"/>'),
      front: eye(45, 66, 4.5, 0, '#e3f2fd') + eye(55, 66, 4.5, 60, '#e3f2fd') },
    X: { col: '#b3e5fc', name: 'X-ray fish', move: ['buzz', 300, 'buzzround'],
      mark: '<path d="M24 20 L76 120 M76 20 L24 120" stroke="#455a64" stroke-width="2.5"/>' + [30, 44, 58, 82, 96, 110].map(y => `<path d="M${50 - (70 - y) * 0.52 - 6} ${y} h12 M${50 + (70 - y) * 0.52 - 6} ${y} h12" stroke="#607d8b" stroke-width="1.5"/>`).join(''),
      back: pop(100, '<path d="M76 120 l14 4 l-6 -12 Z M24 120 l-14 4 l6 -12 Z" fill="#81d4fa"/>'),
      front: eye(44, 64, 5, 0, '#455a64') + eye(56, 64, 5, 60, '#455a64') },
    Y: { col: '#6d4c41', name: 'yak', move: ['slow', 70, 'jump'],
      mark: '<path d="M22 20 L14 6 M78 20 L86 6" stroke="#efebe9" stroke-width="8" stroke-linecap="round"/>' + along('M50 70 L50 120', '#4e342e', 26, '2 5', '', 'butt') + '<ellipse cx="50" cy="80" rx="9" ry="6" fill="#a1887f"/>',
      back: pop(80, '<ellipse cx="44" cy="128" rx="6" ry="4" fill="#3e2723"/><ellipse cx="56" cy="128" rx="6" ry="4" fill="#3e2723"/>'),
      front: eye(44, 64, 5, 0, '#d7ccc8') + eye(56, 64, 5, 60, '#d7ccc8') },
    Z: { col: '#f5f5f5', name: 'zebra', move: ['zip', 650, 'loop'],
      mark: bands(W('Z'), '#212121', 6, 13) + tri('30 14 L32 2 L38 12 ', '#f5f5f5') + tri('56 12 L60 0 L64 12 ', '#f5f5f5'),
      back: pop(80, '<g class="tail"><path d="M76 120 C88 124 92 132 90 140" stroke="#f5f5f5" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M90 138 l-3 8 l6 -2 Z" fill="#212121"/></g>'),
      front: pop(140, '<path d="M28 10 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8" fill="#212121"/>', 'hd') + eye(42, 22, 5, 0, '#9e9e9e') + eye(54, 22, 5, 60, '#9e9e9e') },
  };
  // for families who'd rather not have a fantasy animal: U can be a sea urchin instead of a unicorn
  const URCHIN = { col: '#7e57c2', name: 'sea urchin', move: ['slow', 50, 'spin'],
    mark: Array.from({ length: 16 }, (_, i) => { const a = Math.PI * (i / 15), x = 50 - Math.cos(a) * 38, y = 84 + Math.sin(a) * 40; const ex = 50 - Math.cos(a) * 50, ey = 84 + Math.sin(a) * 52; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="#4527a0" stroke-width="3" stroke-linecap="round"/>`; }).join('')
      + '<path d="M24 20 L14 12 M24 40 L12 38 M76 20 L86 12 M76 40 L88 38" stroke="#4527a0" stroke-width="3" stroke-linecap="round"/>' + along(W('U')[0], '#d1c4e9', 4, '1 9'),
    back: '', front: eye(44, 112, 5, 0, '#ede7f6') + eye(56, 112, 5, 60, '#ede7f6') };
  /* lower case: the same animal for each letter (a alligator, b bear ...), its colour and the way it moves,
     with its features fitted to the lower-case shape */
  const LL = {
    a: { mark: '<circle cx="38" cy="62" r="8" fill="#43a047"/><circle cx="52" cy="60" r="8" fill="#43a047"/>' + along(W('a')[0], '#2e7d32', 5, '1 10'),
      back: tail('M74 120 C88 126 100 116 110 124', '#43a047', 10),
      front: pop(140, '<path d="M34 104 l4 -6 l4 6 l4 -6 l4 6 l4 -6 l4 6" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>', 'hd') + eye(38, 60, 5.5, 0, '#a5d6a7') + eye(52, 58, 5.5, 60, '#a5d6a7') },
    b: { mark: '<circle cx="38" cy="58" r="8" fill="#8d6e63"/><circle cx="38" cy="58" r="3.5" fill="#f8bbd0"/><circle cx="68" cy="60" r="8" fill="#8d6e63"/><circle cx="68" cy="60" r="3.5" fill="#f8bbd0"/><ellipse cx="54" cy="90" rx="8" ry="5" fill="#d7ccc8"/><circle cx="54" cy="88" r="2.6" fill="#222"/>',
      back: pop(80, '<ellipse cx="34" cy="128" rx="9" ry="6" fill="#6d4c41"/><ellipse cx="66" cy="128" rx="9" ry="6" fill="#6d4c41"/>'),
      front: eye(47, 78, 5, 0, '#efebe9') + eye(61, 78, 5, 60, '#efebe9') + mouth(54, 96, 3) },
    c: { mark: tri('32 70 L34 50 L46 62 ', '#fb8c00') + tri('52 60 L62 46 L66 66 ', '#fb8c00') + bands(W('c'), '#e65100', 5, 14) + '<circle cx="48" cy="80" r="2.5" fill="#f48fb1"/>',
      back: tail('M76 108 C92 100 96 84 88 74', '#fb8c00', 8),
      front: whiskers(48, 82) + eye(40, 72, 5, 0, '#ffe0b2') + eye(55, 70, 5, 60, '#ffe0b2') },
    d: { mark: '<path d="M34 64 C18 66 14 90 22 98 C28 90 30 76 38 70 Z" fill="#6d4c41"/><circle cx="50" cy="86" r="3.5" fill="#222"/>',
      back: tail('M74 22 C86 14 94 22 90 32', '#c49a6c', 7),
      front: pop(180, '<path d="M46 94 q4 10 8 0 Z" fill="#f06292"/>', 'hd') + eye(44, 74, 5, 0, '#efebe9') + eye(57, 73, 5, 60, '#efebe9') },
    e: { mark: '<ellipse cx="12" cy="92" rx="12" ry="18" fill="#b0bec5" stroke="#78909c" stroke-width="2"/>',
      back: tail('M74 108 C86 112 90 126 82 132 C78 134 74 130 76 126', '#90a4ae', 8),
      front: eye(44, 76, 5.5, 0, '#eceff1') },
    f: { mark: '<path d="M68 26 L82 32 L70 38 Z" fill="#212121"/><path d="M66 26 L74 29 L68 34 Z" fill="#fff"/>',
      back: pop(80, '<path d="M44 120 L44 138 M44 128 L54 122" stroke="#f06292" stroke-width="3.5" fill="none" stroke-linecap="round"/>') + pop(120, '<g class="wing r"><path d="M46 70 C64 74 66 98 48 106 Z" fill="#f8bbd0" stroke="#ec407a" stroke-width="2"/></g>'),
      front: eye(56, 24, 5, 0, '#fce4ec') },
    g: { mark: along(W('g')[0], '#8d6e63', 10, '5 10', '', 'butt') + '<path d="M42 58 L39 46 M56 56 L58 44" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/><circle cx="39" cy="45" r="3.5" fill="#6d4c41"/><circle cx="58" cy="43" r="3.5" fill="#6d4c41"/>',
      back: pop(80, '<ellipse cx="30" cy="60" rx="7" ry="4" fill="#fbc02d"/><ellipse cx="68" cy="58" rx="7" ry="4" fill="#fbc02d"/>'),
      front: eye(44, 68, 5, 0, '#6d4c41') + eye(56, 66, 5, 60, '#6d4c41') },
    h: { mark: '<circle cx="40" cy="58" r="6" fill="#9575cd"/><circle cx="64" cy="58" r="6" fill="#9575cd"/><circle cx="46" cy="86" r="2" fill="#4527a0"/><circle cx="56" cy="86" r="2" fill="#4527a0"/>',
      back: pop(80, '<ellipse cx="28" cy="128" rx="8" ry="5" fill="#7e57c2"/><ellipse cx="74" cy="128" rx="8" ry="5" fill="#7e57c2"/>'),
      front: pop(160, '<rect x="44" y="90" width="5" height="7" fill="#fff"/><rect x="54" y="90" width="5" height="7" fill="#fff"/>', 'hd') + eye(44, 72, 5.5, 0, '#ede7f6') + eye(58, 72, 5.5, 60, '#ede7f6') },
    i: { mark: Array.from({ length: 5 }, (_, i) => tri(`40 ${72 + i * 10} L30 ${76 + i * 10} L40 ${80 + i * 10} `, '#33691e')).join('') + along('M50 62 L50 120', '#aed581', 5, '1 10'),
      back: tail('M60 120 C76 124 86 112 80 100', '#7cb342', 7),
      front: eye(45, 64, 4.5, 0, '#dcedc8') + eye(55, 64, 4.5, 60, '#dcedc8') },
    j: { mark: '<path d="M44 64 C44 42 72 42 72 64 Z" fill="#80deea" stroke="#26c6da" stroke-width="2"/>',
      back: [48, 68].map((x, i) => pop(60 + i * 40, `<g class="tent" style="--i:${i}"><path d="M${x} 64 q-6 9 0 18 q6 9 0 18 q-6 9 0 18" fill="none" stroke="#80deea" stroke-width="4" stroke-linecap="round"/></g>`)).join(''),
      front: eye(52, 54, 4.5, 0, '#006064') + eye(64, 54, 4.5, 60, '#006064') },
    k: { mark: tri('26 24 L20 -2 L34 14 ', '#c68642') + tri('34 20 L38 -4 L44 14 ', '#c68642') + '<circle cx="22" cy="34" r="2.5" fill="#3e2723"/>',
      back: tail('M72 120 C88 124 100 128 110 134', '#c68642', 8),
      front: pop(140, '<path d="M30 92 q12 10 0 22" stroke="#8d5524" stroke-width="3" fill="none"/>') + eye(34, 28, 5, 0, '#ffe0b2') },
    l: { mark: Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<circle cx="${(48 + Math.cos(a) * 14).toFixed(1)}" cy="${(26 + Math.sin(a) * 14).toFixed(1)}" r="7" fill="#e65100"/>`; }).join('') + '<circle cx="48" cy="26" r="11" fill="#f9a825"/><circle cx="48" cy="31" r="2.2" fill="#5d4037"/>',
      back: pop(120, '<g class="tail"><path d="M66 116 C80 112 84 100 88 94" fill="none" stroke="#f9a825" stroke-width="5" stroke-linecap="round"/><circle cx="88" cy="92" r="5" fill="#e65100"/></g>'),
      front: whiskers(48, 32) + eye(43, 24, 4.5, 0, '#fff3e0') + eye(53, 24, 4.5, 60, '#fff3e0') },
    m: { mark: '<circle cx="22" cy="52" r="10" fill="#bdbdbd"/><circle cx="22" cy="52" r="6" fill="#f8bbd0"/><circle cx="78" cy="52" r="10" fill="#bdbdbd"/><circle cx="78" cy="52" r="6" fill="#f8bbd0"/><circle cx="50" cy="90" r="3" fill="#f48fb1"/>',
      back: tail('M78 120 C94 128 104 112 94 102', '#f48fb1', 3),
      front: whiskers(50, 90) + eye(44, 78, 4.5, 0, '#616161') + eye(56, 78, 4.5, 60, '#616161') },
    n: { mark: along(W('n')[1], '#bbdefb', 5, '1 12') + '<path d="M28 60 L22 30" stroke="#fff8e1" stroke-width="5" stroke-linecap="round"/><path d="M27 52 l-5 -1 M26 44 l-5 -1 M24 36 l-5 -1" stroke="#d7ccc8" stroke-width="1.5"/>',
      back: pop(100, '<path d="M74 122 l12 12 l-12 -5 l-12 5 Z" fill="#5c8db8"/>'),
      front: eye(44, 72, 4.5, 0, '#e3f2fd') + eye(56, 70, 4.5, 60, '#e3f2fd') },
    o: { mark: tri('32 66 L28 48 L42 60 ', '#8d6e63') + tri('68 66 L72 48 L58 60 ', '#8d6e63') + '<path d="M46 88 L54 88 L50 96 Z" fill="#ffb300"/>' + along(W('o')[0], '#d7ccc8', 5, '2 9'),
      back: pop(100, '<g class="wing l"><ellipse cx="14" cy="94" rx="8" ry="18" fill="#6d4c41"/></g><g class="wing r"><ellipse cx="86" cy="94" rx="8" ry="18" fill="#6d4c41"/></g>') + pop(80, '<path d="M42 124 l-4 8 M46 124 v9 M54 124 v9 M58 124 l4 8" stroke="#ffb300" stroke-width="3" stroke-linecap="round"/>'),
      front: eye(40, 78, 8, 0, '#ffe0b2') + eye(60, 78, 8, 60, '#ffe0b2') },
    p: { mark: '<path d="M28 100 L28 144" stroke="#eceff1" stroke-width="10" stroke-linecap="round"/><path d="M78 84 L90 90 L78 96 Z" fill="#ffa000"/>',
      back: pop(80, '<path d="M16 158 h16 l-8 -6 Z M30 158 h16 l-8 -6 Z" fill="#ffa000"/>'),
      front: eye(46, 76, 5, 0, '#cfd8dc') + eye(60, 76, 5, 60, '#cfd8dc') },
    q: { mark: '<path d="M50 58 C50 44 60 38 66 42 C58 44 54 48 54 58 Z" fill="#4e342e"/><path d="M46 84 L54 84 L50 91 Z" fill="#424242"/>' + along(W('q')[0], '#efebe9', 4, '1 8'),
      back: pop(80, '<path d="M74 152 v6 M68 160 h12" stroke="#6d4c41" stroke-width="2.5" stroke-linecap="round"/>'),
      front: eye(40, 76, 5, 0, '#efebe9') + eye(60, 76, 5, 60, '#efebe9') },
    r: { mark: '<path d="M28 64 C22 44 24 30 30 28 C36 30 36 44 34 64 Z" fill="#eeeeee"/><path d="M40 62 C38 42 42 30 48 30 C52 34 48 48 44 62 Z" fill="#eeeeee"/><path d="M30 60 C28 48 29 38 31 34 M43 58 C43 46 45 38 47 34" stroke="#f8bbd0" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="46" cy="82" r="2.4" fill="#f48fb1"/>',
      back: pop(100, '<circle cx="20" cy="110" r="7" fill="#fff"/>'),
      front: whiskers(46, 83) + eye(40, 74, 4.5, 0, '#9e9e9e') + eye(52, 72, 4.5, 60, '#9e9e9e') },
    s: { mark: bands(W('s'), '#a5d6a7', 5, 12),
      back: '',
      front: pop(160, '<path d="M74 64 L84 60 l3 -4 M84 60 l4 2" stroke="#e53935" stroke-width="2.5" fill="none" stroke-linecap="round"/>', 'hd') + eye(58, 62, 4.5, 0, '#a5d6a7') + eye(68, 66, 4.5, 60, '#a5d6a7') },
    t: { mark: bands(W('t'), '#212121', 5, 13) + '<circle cx="38" cy="20" r="5" fill="#fb8c00"/><circle cx="54" cy="20" r="5" fill="#fb8c00"/>',
      back: tail('M68 114 C82 120 90 108 86 98', '#fb8c00', 7),
      front: whiskers(46, 40) + eye(41, 32, 4.5, 0, '#fff3e0') + eye(51, 32, 4.5, 60, '#fff3e0') },
    u: { mark: '<path d="M23 58 L28 32 L33 58 Z" fill="#ffd54f"/>' + ['#f48fb1', '#ce93d8', '#90caf9'].map((c, i) => `<circle cx="18" cy="${70 + i * 10}" r="5" fill="${c}"/>`).join(''),
      back: tail('M74 62 C88 52 96 70 86 80', '#ce93d8', 6),
      front: eye(36, 72, 4.5, 0, '#9e9e9e') },
    v: { mark: '<ellipse cx="50" cy="108" rx="11" ry="5" fill="#eeeeee"/><circle cx="50" cy="122" r="8" fill="#f8bbd0"/><path d="M50 128 q6 2 2 8" stroke="#424242" stroke-width="3" fill="none" stroke-linecap="round"/>',
      back: pop(100, along('M26 62 L50 120 L74 62', '#8d6e63', 26, '2 7', '', 'butt')),
      front: eye(46, 120, 3.2, 0, '#5d4037') + eye(54, 120, 3.2, 60, '#5d4037') },
    w: { mark: along(W('w')[0], '#bbdefb', 5, '1 12'),
      back: pop(120, '<path d="M50 74 C44 60 40 56 32 58 M50 74 C56 60 60 56 68 58 M50 74 V56" stroke="#81d4fa" stroke-width="4" fill="none" stroke-linecap="round"/>'),
      front: eye(45, 96, 4, 0, '#e3f2fd') + eye(55, 96, 4, 60, '#e3f2fd') },
    x: { mark: '<path d="M28 62 L72 120 M72 62 L28 120" stroke="#455a64" stroke-width="2.5"/>' + [68, 78, 104, 114].map(y => `<path d="M${50 - (91 - y) * 0.76 - 5} ${y} h10 M${50 + (91 - y) * 0.76 - 5} ${y} h10" stroke="#607d8b" stroke-width="1.5"/>`).join(''),
      back: pop(100, '<path d="M72 120 l12 4 l-5 -10 Z M28 120 l-12 4 l5 -10 Z" fill="#81d4fa"/>'),
      front: eye(44, 88, 4.5, 0, '#455a64') + eye(56, 88, 4.5, 60, '#455a64') },
    y: { mark: '<path d="M26 62 L18 50 M74 62 L82 50" stroke="#efebe9" stroke-width="7" stroke-linecap="round"/>' + along('M51 116 L40 152', '#4e342e', 24, '2 5', '', 'butt') + '<ellipse cx="51" cy="122" rx="8" ry="5" fill="#a1887f"/>',
      back: pop(80, '<ellipse cx="34" cy="158" rx="6" ry="4" fill="#3e2723"/><ellipse cx="46" cy="158" rx="6" ry="4" fill="#3e2723"/>'),
      front: eye(45, 108, 4.5, 0, '#d7ccc8') + eye(57, 108, 4.5, 60, '#d7ccc8') },
    z: { mark: bands(W('z'), '#212121', 6, 12) + tri('32 54 L34 44 L40 54 ', '#f5f5f5') + tri('56 54 L60 44 L64 54 ', '#f5f5f5'),
      back: pop(80, '<g class="tail"><path d="M72 120 C84 124 88 132 86 140" stroke="#f5f5f5" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M86 138 l-3 8 l6 -2 Z" fill="#212121"/></g>'),
      front: pop(140, '<path d="M30 54 l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7" fill="#212121"/>', 'hd') + eye(42, 62, 4.5, 0, '#9e9e9e') + eye(54, 62, 4.5, 60, '#9e9e9e') },
  };
  const URCHIN_L = { ...URCHIN,
    mark: Array.from({ length: 14 }, (_, i) => { const a = Math.PI * (i / 13), x = 51 - Math.cos(a) * 30, y = 96 + Math.sin(a) * 28; const ex = 51 - Math.cos(a) * 40, ey = 96 + Math.sin(a) * 38; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="#4527a0" stroke-width="3" stroke-linecap="round"/>`; }).join('') + along(W('u')[0], '#d1c4e9', 4, '1 9'),
    front: eye(44, 112, 4.5, 0, '#ede7f6') + eye(56, 112, 4.5, 60, '#ede7f6') };
  let ALT = {};
  function letterSVG(ch) {
    const up = ch.toUpperCase(), lower = ch !== up;
    const a = up === 'U' && ALT.U === 'urchin' ? (lower ? URCHIN_L : URCHIN) : lower ? (LL[ch] && { ...LA[up], ...LL[ch] }) : LA[ch]; if (!a) return '';
    const body = W(ch).map(d => `<path class="dg" d="${d}" fill="none" stroke="${a.col}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
    return `<g class="back">${a.back}</g>${body}<g class="front">${mark(a.mark)}${a.front}</g>`;
  }
  /* 11 to 99: the two digit animals join into one shared animal: the tens digit gives the head (eyes, antennae,
     mouth) and the ones digit the body (wings, legs, tentacles), and they clump together when awake. */
  function pairSVG(n) {
    const t = Math.floor(n / 10), o = n % 10;
    return `<g class="p0">${one(t)}</g><g class="p1">${one(o)}</g>`;
  }
  function centipede() {
    const plain = (d, x) => `<g transform="translate(${x} 45) scale(.5)"><path class="dg" d="${d}" fill="none" stroke="#8d6e63" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>${mark(along(d, '#ffcc80', 20, '6 6', 'stripe', 'butt'))}</g>`;
    const lg = []; for (let x = -4; x <= 94; x += 8) lg.push([x, 104, x - 5, 120]);
    return `<g class="back">${legs(lg, '#5d4037', 40, 3.5)}</g>${plain(DIGIT[1], -22)}${plain(DIGIT[0], 18)}${plain(DIGIT[0], 56)}`
      + `<g class="front">${antenna(2, 52, -6, 34, '#5d4037', 160)}${antenna(10, 52, 18, 34, '#5d4037', 180)}${eye(1, 58, 6)}${eye(12, 58, 6, 60)}</g>`;
  }
  function creatureSVG(n) {
    if (typeof n === 'string') return `<svg viewBox="-30 -25 160 190" class="crt">${letterSVG(n)}</svg>`;
    if (n === 10) return `<svg viewBox="-30 -25 160 190" class="crt ten">${ten()}</svg>`;
    if (n === 100) return `<svg viewBox="-30 -25 160 190" class="crt">${centipede()}</svg>`;
    if (n > 10) return `<svg viewBox="-30 -25 160 190" class="crt pairc">${pairSVG(n)}</svg>`;
    return `<svg viewBox="-30 -25 160 190" class="crt">${one(n)}</svg>`;
  }
  // pairs get about like their body (the ones digit) and play like their head (the tens digit)
  const motionOf = k => typeof k === 'string' ? (LA[k.toUpperCase()] ? LA[k.toUpperCase()].move : ['zip', 600, 'loop']) : k === 100 ? ['wriggle', 90, 'wriggle']
    : k > 10 ? [MOTION[k % 10][0], MOTION[k % 10][1], MOTION[Math.floor(k / 10)][2]] : MOTION[k];
  const nameOf = k => typeof k === 'number' && k <= 10 ? NAMES[k] : typeof k === 'string' && G().sayName ? G().sayName(k) : String(k).toUpperCase();   // a letter: its name (lower case spelled out, so it isn't "capital N")
  function one(n) {
    const c = C[n];
    return `<g class="back">${c.back}</g><path class="dg" d="${DIGIT[n]}" fill="none" stroke="${c.col}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><g class="front">${c.front}</g>`;
  }
  function homeSVG(n) {
    const g = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (typeof n === 'string') return `<svg viewBox="-30 -25 160 190">${(G().write[n] || []).map(g).join('')}</svg>`;
    if (n === 100) return `<svg viewBox="-30 -25 160 190">${[[1, -22], [0, 18], [0, 56]].map(([d, x]) => `<g transform="translate(${x} 45) scale(.5)">${g(DIGIT[d])}</g>`).join('')}</svg>`;
    if (n > 10) return `<svg viewBox="-30 -25 160 190"><g transform="translate(-14 26) scale(.68)">${g(DIGIT[Math.floor(n / 10)])}</g><g transform="translate(46 26) scale(.68)">${g(DIGIT[n % 10])}</g></svg>`;
    if (n === 10) return `<svg viewBox="-30 -25 160 190"><g transform="translate(-14 26) scale(.68)">${g(DIGIT[1])}</g><g transform="translate(46 26) scale(.68)">${g(DIGIT[0])}</g></svg>`;
    return `<svg viewBox="-30 -25 160 190">${g(DIGIT[n])}</svg>`;
  }
  const CSS = `
  .nb { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(ellipse at 50% 50%, #1b2a44 0%, #0c1424 70%); touch-action: none; user-select: none; }
  .nb .homes { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); display: flex; justify-content: center; gap: var(--gap); }
  .nb.edges .home { position: absolute; }
  .nb .home.off { opacity: .35; }
  .nb.visit { background: none; pointer-events: none; z-index: 3; }
  .nb .home { width: var(--w); height: var(--h); border-radius: 22px; background: rgba(255,255,255,.07); color: #fff; display: grid; place-items: center; transition: background .3s; }
  /* the faint letter: solid white lines faded as one picture, so where two lines cross it isn't any brighter */
  .nb .home.hot { background: rgba(255,255,255,.18); }
  .nb .home svg { width: 100%; height: 100%; opacity: calc(.24 * var(--hint, 1)); }
  .nb .home.hot svg { opacity: calc(.4 * var(--hint, 1)); }
  .nb .home.done { background: rgba(120,220,140,.16); }
  .nb .runner { position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; line-height: 1; will-change: transform; font-family: 'Noto Color Emoji', 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif; }
  .nb .runner span { display: block; animation: nbHop .26s ease-in-out infinite alternate; }
  .nb .runner.flip span { scale: -1 1; }
  @keyframes nbHop { from { translate: 0 0; rotate: -6deg; } to { translate: 0 -22%; rotate: 6deg; } }
  .nb .bug { position: absolute; left: 0; top: 0; width: var(--w); height: var(--h); will-change: transform; transition: transform var(--t, 0s) var(--ease, cubic-bezier(.4,.1,.3,1)); touch-action: none; cursor: grab; z-index: 2; }
  .nb .bug .in { width: 100%; height: 100%; transition: transform .2s; }
  /* while one is being carried the others hold still: their moving parts are redrawn every frame, and on a small tablet that held the finger up */
  .nb.carrying .bug:not(.held) * { animation-play-state: paused; }
  .nb .bug.held { z-index: 5; transition: none; } .nb .bug.held .in { transform: scale(1.18) rotate(-4deg); }
  .nb .bug.athome { z-index: 1; }
  .nb .crt { width: 100%; height: 100%; overflow: visible; }
  .nb .crt :is(.pop, .eye, .pupil, .wing, .leg, .tent, .foot, .mover) { transform-box: fill-box; transform-origin: center; }
  .nb .shut { transition: opacity .2s .25s; }
  .nb .awake .shut { opacity: 0; transition-delay: 0s; }
  .nb .crt .mover.oct { transform-box: view-box; transform-origin: 50px 48px; }
  .nb .crt .tent.oct { transform-box: view-box; transform-origin: 78px 56px; }
  .nb .mover { transform: scale(0); transition: transform .35s cubic-bezier(.3,1.5,.5,1) calc(var(--i) * 25ms); }
  .nb .bug:is(.walk, .held, .pl-spin, .pl-preen) .awake .mover { transform: scale(1); }
  .nb .ten .t0, .nb .ten .t1 { transition: transform .7s cubic-bezier(.4,1.3,.5,1); }
  .nb .pairc .p0, .nb .pairc .p1 { transition: transform .6s cubic-bezier(.4,1.3,.5,1); }
  .nb .pairc .p0 { transform: translate(-14px, 26px) scale(.68); }
  .nb .pairc .p1 { transform: translate(46px, 26px) scale(.68); }
  .nb .pairc.awake .p0 { transform: translate(-6px, 23px) rotate(-3deg) scale(.68); }
  .nb .pairc.awake .p1 { transform: translate(39px, 31px) rotate(4deg) scale(.68); }
  .nb .pairc .p1 .hd, .nb .pairc .p0 .pop:not(.hd), .nb .pairc .p0 .mover, .nb .pairc .p0 .mwing { display: none; }
  .nb .crt .tail { transform-box: fill-box; transform-origin: 0% 50%; }
  .nb .awake .tail { animation: nbTail .45s infinite alternate ease-in-out; }
  @keyframes nbTail { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
  .nb .ten .t1 { transform: translate(-14px, 26px) scale(.68); }
  .nb .ten .t0 { transform: translate(46px, 26px) scale(.68); }
  .nb .ten.awake .t1 { transform: translate(16px, 120px) rotate(-90deg) scale(.68); }
  .nb .ten.awake .t0 { transform: translate(-24px, 30px) scale(.68); }
  .nb .pop { transform: scale(0); transition: transform .45s cubic-bezier(.3,1.7,.5,1) var(--d, 0ms); }
  .nb .eye { transform: scale(0); }
  .nb .awake .pop { transform: scale(1); }
  .nb .awake .eye { transform: scale(1); animation: nbOpen .7s both var(--d, 0ms), nbBlink 4.5s infinite calc(var(--d, 0ms) + 1s + var(--bd, 0s)); }
  .nb .awake .eye .pupil { animation: nbLook 3s infinite ease-in-out var(--bd, 0s); }
  .nb .awake .wing { animation: nbFlap .18s infinite alternate ease-in-out; }
  .nb .awake .wing.r { animation-delay: .09s; }
  .nb .crt .mwing { transform-box: fill-box; transform-origin: 100% 50%; }
  .nb .bug:is(.walk, .held, .pl-flutterup) .awake .mwing { animation: nbMwing .22s infinite alternate ease-in-out; }
  .nb .awake .leg { animation: nbLeg .35s infinite alternate ease-in-out calc(var(--i) * 60ms); transform-origin: 0 0; }
  .nb .awake .tent { animation: nbTent .6s infinite alternate ease-in-out calc(var(--i) * 80ms); }
  .nb .awake .ripple { animation: nbRipple 1s infinite alternate ease-in-out; }
  .nb .awake .tongue { animation: nbTongue 3.5s infinite; }
  .nb .awake .stripe { animation: nbCrawl 1.2s infinite linear; }
  .nb .awake .foot { animation: nbFoot 1.4s infinite alternate ease-in-out; }
  .nb .bug.tr-zip .in { transform: rotate(10deg); }
  .nb .bug.tr-wriggle .in { animation: nbWrig .45s infinite alternate ease-in-out; }
  .nb .bug.tr-fly .in { animation: nbFly .5s infinite alternate ease-in-out; }
  .nb .bug:is(.walk, .held, .pl-preen) .folded { opacity: 0; }
  .nb .bug.tr-fly .awake .wing, .nb .bug.pl-preen .awake .wing { animation-duration: .32s; }
  .nb .bug.tr-buzz .in { animation: nbZig .14s infinite alternate linear; }
  .nb .bug.tr-flutter .in { animation: nbFlut .45s infinite alternate ease-in-out; }
  .nb .bug.tr-hop .in { animation: nbHop .42s infinite ease-out; }
  .nb .bug.tr-slow .in { animation: nbCreep 1.4s infinite alternate ease-in-out; }
  .nb .bug.tr-shake .in { animation: nbShake .11s infinite alternate linear; }
  .nb .bug.tr-scuttle .in { animation: nbScut .08s infinite alternate linear; }
  .nb .bug.tr-swoosh .in { transform: rotate(-15deg) scale(1.05); }
  .nb .bug.tr-dart .in { transform: rotate(-8deg); }
  .nb .bug.pl-loop .in { animation: nbLoop 1.1s ease-in-out; }
  .nb .bug.pl-wriggle .in { animation: nbWrig .2s 6 alternate ease-in-out; }
  .nb .bug.pl-preen .in { animation: nbPreen 1.4s ease-in-out; }
  .nb .bug.pl-buzzround .in { animation: nbLoop .55s 2 linear; }
  .nb .bug.pl-flutterup .in { animation: nbFlutUp 1.4s ease-in-out; }
  .nb .bug.pl-jump .in { animation: nbJump .9s cubic-bezier(.3,0,.4,1); }
  .nb .bug.pl-hide .in { animation: nbHide 2s ease-in-out; }
  .nb .bug.pl-roll .in { animation: nbRoll 1s ease-in-out; }
  .nb .bug.pl-drop .in { animation: nbDrop 1.6s ease-in-out; }
  .nb .bug.pl-spin .in { animation: nbSpin 1.6s ease-in-out; }
  .nb .bug.pl-hover .in { animation: nbHover 1.4s ease-in-out; }
  .nb .bug.next .in { animation: nbNext 1s infinite ease-in-out; }
  .nb .bug.dance .in { animation: nbDance .5s infinite alternate ease-in-out; }
  .nb .bug.count .in { animation: nbCount .6s ease-out; }
  .nb .bug.nope .in { animation: nbNope .45s ease-in-out; }
  @keyframes nbOpen { 0% { transform: scale(1, .08); } 55% { transform: scale(1, .08); } 75% { transform: scale(1.15, 1.1); } 100% { transform: scale(1); } }
  @keyframes nbBlink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.08); } }
  @keyframes nbLook { 0%, 100% { transform: translate(0,0); } 30% { transform: translate(-1.5px,0); } 70% { transform: translate(1.5px,.5px); } }
  @keyframes nbFlap { from { transform: scaleY(1) scaleX(1); } to { transform: scaleY(.55) scaleX(.85); } }
  @keyframes nbLeg { from { transform: rotate(-10deg); } to { transform: rotate(12deg); } }
  @keyframes nbTent { from { transform: rotate(-10deg) scale(.92); } to { transform: rotate(10deg) scale(1.05); } }
  @keyframes nbRipple { from { transform: translateX(-3px); } to { transform: translateX(3px); } }
  @keyframes nbTongue { 0%, 80%, 100% { d: path('M56 101 L56 101'); } 86%, 90% { d: path('M56 101 L56 126'); } }
  @keyframes nbCrawl { to { stroke-dashoffset: -32; } }
  @keyframes nbFoot { from { transform: scaleX(1); } to { transform: scaleX(1.06); } }
  @keyframes nbWrig { from { transform: scale(1.06, .94) skewX(7deg); } to { transform: scale(.95, 1.05) skewX(-7deg); } }
  @keyframes nbMwing { from { transform: scaleX(1); } to { transform: scaleX(.45); } }
  @keyframes nbFly { from { transform: translateY(-10%) rotate(-3deg); } to { transform: translateY(-2%) rotate(3deg); } }
  @keyframes nbBob { from { transform: translateY(-2%) rotate(-2deg); } to { transform: translateY(2%) rotate(2deg); } }
  @keyframes nbZig { from { transform: translate(-5%, -4%); } to { transform: translate(5%, 4%); } }
  @keyframes nbFlut { from { transform: translateY(-14%) rotate(-5deg); } to { transform: translateY(8%) rotate(5deg); } }
  @keyframes nbHop { 0% { transform: translateY(0) scale(1.08, .9); } 45% { transform: translateY(-38%) scale(.94, 1.08); } 85% { transform: translateY(0) scale(1, 1); } 100% { transform: translateY(0) scale(1.08, .9); } }
  @keyframes nbCreep { from { transform: scaleX(1); } to { transform: scaleX(1.07); } }
  @keyframes nbShake { from { transform: rotate(-7deg); } to { transform: rotate(7deg); } }
  @keyframes nbScut { from { transform: translateY(-3%); } to { transform: translateY(3%); } }
  @keyframes nbLoop { 0% { transform: translate(0,0) rotate(0); } 25% { transform: translate(28%,-22%) rotate(90deg); } 50% { transform: translate(0,-44%) rotate(180deg); } 75% { transform: translate(-28%,-22%) rotate(270deg); } 100% { transform: translate(0,0) rotate(360deg); } }
  @keyframes nbPreen { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg) translateY(-4%); } 50% { transform: rotate(8deg); } 75% { transform: rotate(-6deg) scale(1.05); } }
  @keyframes nbFlutUp { 0%, 100% { transform: translateY(0); } 30% { transform: translateY(-45%) rotate(-8deg); } 60% { transform: translateY(-25%) rotate(8deg); } }
  @keyframes nbJump { 0% { transform: translateY(0) scale(1.15, .8); } 15% { transform: translateY(0) scale(1.15, .8); } 50% { transform: translateY(-80%) scale(.9, 1.12); } 85% { transform: translateY(0) scale(1.1, .9); } 100% { transform: none; } }
  @keyframes nbHide { 0%, 100% { transform: scale(1); } 20%, 75% { transform: scale(.78) translateY(8%); } }
  @keyframes nbRoll { 0% { transform: perspective(400px) rotateY(0); } 100% { transform: perspective(400px) rotateY(720deg); } }
  @keyframes nbDrop { 0%, 100% { transform: translateY(0); } 40%, 60% { transform: translateY(45%); } }
  @keyframes nbSpin { 0% { transform: rotate(0) scale(1); } 50% { transform: rotate(200deg) scale(1.1); } 100% { transform: rotate(360deg) scale(1); } }
  @keyframes nbHover { 0%, 100% { transform: translate(0,0); } 25% { transform: translate(12%,-8%); } 50% { transform: translate(0,-12%); } 75% { transform: translate(-12%,-8%); } }
  @keyframes nbNext { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-10%) scale(1.08); } }
  @keyframes nbDance { from { transform: rotate(-10deg) translateY(0); } to { transform: rotate(10deg) translateY(-12%); } }
  @keyframes nbCount { 0% { transform: scale(1); } 40% { transform: scale(1.35) translateY(-18%); } 100% { transform: scale(1); } }
  @keyframes nbNope { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-10%) rotate(-8deg); } 75% { transform: translateX(10%) rotate(8deg); } }`;
  /* Animal sounds, made in code so there are no recordings to license: short (under half a second), quiet,
     at most two at a time and not more often than every 0.2 s, so they never pile up. */
  let AC = null, lastSnd = 0, active = 0;
  const ac = () => AC || (AC = new (window.AudioContext || window.webkitAudioContext)());
  function noise(c) {
    if (c._nb) return c._nb;
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (c._nb = b);
  }
  const SOUND_FOR = { zip: 'zip', wriggle: 'wriggle', fly: 'flap', buzz: 'buzz', flutter: 'flutter', hop: 'boing', slow: 'squish', shake: 'clack', scuttle: 'click',
    swoosh: 'splash', dart: 'zip', loop: 'zip', preen: 'flap', buzzround: 'buzz', flutterup: 'flutter', jump: 'boing', hide: 'squish', roll: 'roll', drop: 'drop', spin: 'splash', hover: 'flutter' };
  function animalSound(kind) {
    if (document.hidden) return;
    if (!st || !st.o.sounds || !kind) return;
    const now = performance.now(); if (now - lastSnd < 200 || active >= 2) return;
    lastSnd = now; active++;
    let c; try { c = ac(); } catch (e) { active--; return; }
    const t = c.currentTime, out = c.createGain(); out.connect(c.destination);
    const env = (g, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    const osc = (type, f0, f1, dur) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.start(t); o.stop(t + dur + 0.05); return o; };
    const nz = (dur) => { const s = c.createBufferSource(); s.buffer = noise(c); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05); return s; };
    const filt = (type, f0, f1, dur, q = 1) => { const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); return f; };
    let dur = 0.35;
    if (kind === 'buzz') {             // bzz: a rough low note wobbling fast
      dur = 0.45; const o = osc('sawtooth', 210, 0, dur), lfo = osc('sine', 28, 0, dur), lg = c.createGain(); lg.gain.value = 25; lfo.connect(lg); lg.connect(o.frequency);
      const f = filt('lowpass', 1400, 0, dur); o.connect(f); f.connect(out); env(out, 0.05, 0.04, dur - 0.04);
    } else if (kind === 'splash' || kind === 'whoosh') {   // water swoosh: noise sweeping down, with a bubble
      dur = 0.45; const s = nz(dur), f = filt('bandpass', 2200, 300, dur, 0.8); s.connect(f); f.connect(out); env(out, 0.14, 0.05, dur - 0.05);
      const b = c.createOscillator(), bg = c.createGain(); b.type = 'sine'; b.frequency.setValueAtTime(300, t + 0.2); b.frequency.exponentialRampToValueAtTime(700, t + 0.32);
      b.connect(bg); bg.connect(c.destination); bg.gain.setValueAtTime(0.0001, t + 0.2);
      bg.gain.exponentialRampToValueAtTime(0.05, t + 0.22); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); b.start(t + 0.2); b.stop(t + 0.36);
    } else if (kind === 'zip') {       // ladybird and dragonfly zipping off
      dur = 0.2; const o = osc('triangle', 600, 1500, dur); o.connect(out); env(out, 0.05, 0.02, dur - 0.02);
    } else if (kind === 'drop') {      // spider dropping on its thread
      dur = 0.3; const o = osc('sine', 900, 250, dur); o.connect(out); env(out, 0.05, 0.02, dur - 0.02);
    } else if (kind === 'boing') {     // frog hop
      dur = 0.3; const o = osc('sine', 180, 520, 0.12); o.frequency.exponentialRampToValueAtTime(260, t + dur); o.connect(out); env(out, 0.12, 0.02, dur - 0.02);
    } else if (kind === 'flutter' || kind === 'flap') {   // wings: soft noise beating on and off
      dur = 0.4; const s = nz(dur), f = filt('bandpass', kind === 'flap' ? 700 : 1400, 0, dur, 1.2), g = c.createGain(), lfo = osc('square', kind === 'flap' ? 7 : 16, 0, dur), lg = c.createGain();
      lg.gain.value = 0.5; g.gain.value = 0.5; lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(out); env(out, kind === 'flap' ? 0.12 : 0.07, 0.03, dur - 0.03);
    } else if (kind === 'click' || kind === 'clack') {  // spider scuttling, crocodile snapping along
      dur = 0.3; const n = kind === 'clack' ? 3 : 5;
      for (let i = 0; i < n; i++) { const s = c.createBufferSource(); s.buffer = noise(c); const f = filt('highpass', kind === 'clack' ? 900 : 3000, 0, 0.03), g = c.createGain();
        s.connect(f); f.connect(g); g.connect(out); const at = t + i * (dur / n); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === 'clack' ? 0.25 : 0.12, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04); s.start(at, Math.random() * 0.5); s.stop(at + 0.05); }
      out.gain.value = 1;
    } else if (kind === 'roll') {      // crocodile roll: a low tumble
      dur = 0.6; const s = nz(dur), f = filt('lowpass', 260, 0, dur), o = osc('sine', 90, 55, dur); s.connect(f); f.connect(out); o.connect(out); env(out, 0.18, 0.06, dur - 0.06);
    } else if (kind === 'squish') {    // snail
      dur = 0.3; const s = nz(dur), f = filt('lowpass', 700, 200, dur), o = osc('sine', 140, 80, dur); s.connect(f); f.connect(out); o.connect(out); env(out, 0.08, 0.03, dur - 0.03);
    } else if (kind === 'wriggle') {   // caterpillar
      dur = 0.28; const o = osc('triangle', 700, 900, dur), lfo = osc('sine', 12, 0, dur), lg = c.createGain(); lg.gain.value = 80; lfo.connect(lg); lg.connect(o.frequency); o.connect(out); env(out, 0.04, 0.03, dur - 0.03);
    }
    setTimeout(() => active--, dur * 1000 + 60);
  }
  let st = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start(o) {
    stop();
    if (!document.getElementById('nbCss')) { const s = document.createElement('style'); s.id = 'nbCss'; s.textContent = CSS; document.head.appendChild(s); }
    ALT = o.alt || {};
    const root = o.root, nums = (o.items || o.numbers).slice();
    /* layout 'edges': every home (o.homes, e.g. the whole alphabet) around the outside, with the animals in the
       middle; homes not in this round are shown dim. Reading order: along the top, a few down the right side,
       then a few down the left side and along the bottom. Each side column stops short of the far corner, so
       the right side (ending at M) doesn't run on into Z, and A doesn't run down into N. Otherwise one row. */
    const edges = o.layout === 'edges', all = edges ? (o.homes || nums).slice() : nums;
    root.innerHTML = edges ? '<div class="nb edges"></div>' : '<div class="nb"><div class="homes"></div></div>';
    const nb = root.firstChild, W = nb.clientWidth || innerWidth, H = nb.clientHeight || innerHeight;
    const gap = Math.max(4, Math.min(16, W * 0.01));
    let w, h, ring = null;
    if (edges) {
      const N = all.length, size = S => { const T = Math.ceil((N - 2 * S) / 2);
        return { S, T, w: Math.floor(Math.min((W * 0.96 - gap * (T - 1)) / T, (H * 0.97 - (S + 1) * gap) / (S + 2.6) / 1.19, 150)) }; };
      // as many down each side (3 to 6) as makes the homes biggest: 3 on a landscape tablet, more in portrait
      ring = [3, 4, 5, 6].map(size).filter(r => r.T > 0 && N - r.T - 2 * r.S > 0).reduce((a, b) => b.w > a.w ? b : a);
      w = ring.w; h = Math.round(w * 1.19);
      const { S, T } = ring, x0 = (W - (T * w + (T - 1) * gap)) / 2, y0 = H * 0.015, yb = H - H * 0.015 - h, step = w + gap, vs = h + gap;
      const xr = x0 + (T - 1) * step, pos = [];
      for (let i = 0; i < T; i++) pos.push([x0 + i * step, y0]);                 // top, left to right
      for (let j = 0; j < S; j++) pos.push([xr, y0 + (j + 1) * vs]);              // down the right side
      for (let j = 0; j < S; j++) pos.push([x0, yb - (S - j) * vs]);              // down the left side
      for (let i = 0; pos.length < N; i++) pos.push([x0 + i * step, yb]);         // along the bottom
      ring.pos = pos;
      ring.area = { x1: x0 + step + 6, x2: xr - gap - 6, y1: y0 + vs + 4, y2: yb - gap - 4 };   // the middle, for the animals
    } else w = Math.floor(Math.min((W * 0.96 - gap * (nums.length - 1)) / nums.length, (H * 0.26) / 1.19, 140)), h = Math.round(w * 1.19);
    nb.style.setProperty('--hint', o.hint == null ? 1 : Math.max(0, Math.min(1, o.hint)));
    nb.style.setProperty('--w', w + 'px'); nb.style.setProperty('--h', h + 'px'); nb.style.setProperty('--gap', gap + 'px');
    const homesEl = nb;
    st = { o, nb, W, H, w, h, edges, area: ring && ring.area, timers: [], bugs: [], start: Date.now(), lastPlace: Date.now(), done: false, order: o.order || 'any', move: o.movement || 'lots', items: nums };
    const homeHTML = k => `<div class="home ${nums.includes(k) ? '' : 'off'}" data-n="${k}">${homeSVG(k)}</div>`;
    if (edges) { nb.innerHTML = all.map(homeHTML).join(''); nb.querySelectorAll('.home').forEach((e, i) => { e.style.left = ring.pos[i][0] + 'px'; e.style.top = ring.pos[i][1] + 'px'; }); }
    else nb.querySelector('.homes').innerHTML = nums.map(homeHTML).join('');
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
      el.addEventListener('pointerdown', e => grab(whichBug(st, e, b) || b, e));
    }
    /* only some come out (o.roam): the rest stay asleep in their homes, spread through the line. The ones in
       o.avoid (done in an earlier level) stay home first */
    const roam = +o.roam || 0;
    if (roam > 0 && roam < st.bugs.length) {
      const shuffle = a => a.map(b => [Math.random(), b]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      const avoid = new Set((o.avoid || []).map(String)), fresh = shuffle(st.bugs.filter(b => !avoid.has(String(b.n)))), old = shuffle(st.bugs.filter(b => avoid.has(String(b.n))));
      const out = new Set([...fresh, ...old].slice(0, roam));
      for (const b of st.bugs) if (!out.has(b)) {
        b.placed = true; b.el.classList.add('athome');
        homesEl.querySelector(`[data-n="${b.n}"]`)?.classList.add('done');
      }
    }
    run(st);
    return st;
  }
  function place(b, t) { b.el.style.setProperty('--t', t + 'ms'); b.el.style.transform = `translate(${b.x}px, ${b.y}px)`; }
  const crt = b => b.el.querySelector('.crt');
  const wake = (b, on) => crt(b).classList.toggle('awake', on);
  // a spot in the top or bottom band (the homes are in the middle)
  function spot(s, near, range = 0.18) {
    let top = [s.H * 0.03, s.H * 0.37 - s.h], bot = [s.H * 0.63, s.H * 0.97 - s.h];
    if (s.edges) {                                         // the middle, inside the ring of homes
      const a = s.area, x2 = Math.max(a.x1, a.x2 - s.w);
      const x = near ? Math.min(x2, Math.max(a.x1, near.x + rnd(-s.W * range, s.W * range))) : rnd(a.x1, x2);
      return { x, y: rnd(a.y1, Math.max(a.y1, a.y2 - s.h)) };
    }
    let band = Math.random() < 0.5 ? top : bot, x;
    if (near) { band = near.y < s.H / 2 ? top : bot; x = Math.min(s.W - s.w - 8, Math.max(8, near.x + rnd(-s.W * range, s.W * range))); }
    else x = rnd(8, s.W - s.w - 8);
    return { x, y: rnd(band[0], Math.max(band[0], band[1])) };
  }
  const nextNeeded = s => { const b = s.bugs.find(x => !x.placed); return b ? b.n : undefined; };   // bugs are in line-up order
  function markNext(s) { const k = nextNeeded(s); s.bugs.forEach(b => b.el.classList.toggle('next', s.order === 'count' && !b.placed && b.n === k && !b.held)); }
  async function run(s) {
    const o = s.o;
    await sleep(900); if (st !== s) return;
    // they all wake up: eyes open, wings and legs pop out
    for (const b of s.bugs) { if (b.placed) continue; wake(b, true); o.sfx && o.sfx('pop'); await sleep(140); if (st !== s) return; }
    await sleep(700); if (st !== s) return;
    o.say && o.say('Help the number animals get home!');
    // and leap off their homes
    for (const b of s.bugs) { if (b.placed) continue; const p = spot(s); travel(s, b, p, 700); }
    await sleep(750); if (st !== s) return;
    markNext(s);
    s.lastPlace = Date.now();
    // out and about, each one is asleep about half the time; awake, it travels its own way or plays on the spot
    const now0 = Date.now();
    for (const b of s.bugs) { b.awake = true; b.until = now0 + rnd(1000, 4000); b.nextAt = now0 + rnd(200, 1500); }
    s.timers.push(setInterval(() => life(s), 250));
    // nothing placed for a while: the one to find next wakes, plays and says its name
    s.timers.push(setInterval(() => {
      if (s.done || Date.now() - s.lastPlace < 12000) return;
      s.lastPlace = Date.now() - 4000;
      const left = s.bugs.filter(b => !b.placed && !b.held), k = s.order === 'count' ? nextNeeded(s) : left[Math.floor(Math.random() * left.length)]?.n;
      const b = s.bugs.find(x => x.n === k); if (!b || b.held) return;
      setAwake(s, b, true, 5000); play(s, b);
      o.say && o.say(nameOf(k));
    }, 1000));
  }
  function setAwake(s, b, on, ms) {
    b.awake = on; wake(b, on);
    b.until = Date.now() + (ms || rnd(3000, 7000));
    if (!on) b.el.classList.remove('next');
  }
  function life(s) {
    if (s.done || s.bugs.some(x => x.held)) return;   // nothing new starts while one is being carried
    if (s.bugs.length && s.bugs.every(x => x.placed)) { finale(s); return; }   // safety net: all home
    const now = Date.now(), still = s.move === 'still', little = s.move === 'little';
    const next = s.order === 'count' ? nextNeeded(s) : null;
    for (const b of s.bugs) {
      if (b.placed || b.held || b.busy || now < b.nextAt) continue;
      if (b.n === next) { if (!b.awake) setAwake(s, b, true); b.nextAt = now + 1000; continue; }   // the next one stays awake and bounces
      if (now > b.until) { setAwake(s, b, !b.awake, b.awake ? rnd(8000, 14000) : rnd(2500, 5000)); b.nextAt = now + 700; continue; }   // asleep about three quarters of the time, so they read as numbers and letters
      if (!b.awake) { b.nextAt = b.until; continue; }
      if (!still && Math.random() < (little ? 0.35 : 0.65)) {
        const [kind, speed] = motionOf(b.n), far = kind === 'swoosh' || kind === 'zip' || kind === 'dart';
        const p = spot(s, far ? null : b, kind === 'slow' ? 0.05 : little ? 0.1 : 0.2);
        const t = Math.min(6000, Math.max(450, Math.hypot(p.x - b.x, p.y - b.y) / speed * 1000));
        travel(s, b, p, t); b.nextAt = now + t + rnd(300, 1200);
      } else { const t = play(s, b); b.nextAt = now + t + rnd(400, 1500); }
    }
  }
  // move with this animal's way of getting about
  function travel(s, b, p, t) {
    const kind = motionOf(b.n)[0];
    if (t > 300) animalSound(SOUND_FOR[kind]);
    b.x = p.x; b.y = p.y;
    b.el.classList.add('walk', 'tr-' + kind);
    b.el.style.setProperty('--ease', kind === 'hop' || kind === 'slow' || kind === 'wriggle' ? 'linear' : kind === 'zip' || kind === 'dart' ? 'cubic-bezier(.7,0,.2,1)' : 'cubic-bezier(.4,.1,.3,1)');
    place(b, t);
    clearTimeout(b.tt); b.tt = setTimeout(() => b.el.classList.remove('walk', 'tr-' + kind), t);
  }
  // play on the spot -> how long it takes
  function play(s, b) {
    const kind = motionOf(b.n)[2], cls = 'pl-' + kind;
    animalSound(SOUND_FOR[kind]);
    b.el.classList.remove(cls); void b.el.offsetWidth; b.el.classList.add(cls);
    b.busy = true;
    const t = { loop: 1100, wriggle: 1200, preen: 1400, buzzround: 1100, flutterup: 1400, jump: 900, hide: 2000, roll: 1000, drop: 1600, spin: 1600, hover: 1400 }[kind] || 1200;
    setTimeout(() => { b.el.classList.remove(cls); b.busy = false; }, t);
    return t;
  }
  /* which animal a touch is meant for: their boxes overlap when they wander over each other, and the top box's
     empty corners would catch the touch, so a letter underneath couldn't be picked up (the V, 15 Dec). The one
     drawn right under the finger (or within a finger's width of it) wins; otherwise the nearest middle. */
  function whichBug(s, e, b0) {   // b0: the one the touch landed on (its drawing can reach outside its box)
    if (!s) return null;
    const x0 = e.clientX, y0 = e.clientY;
    // the ones whose box the finger is in (a little bigger, for a finger's width)
    const cands = s.bugs.filter(b => { if (b.placed || b.held) return false; const q = b.el.getBoundingClientRect(); return b === b0 || (x0 > q.left - 8 && x0 < q.right + 8 && y0 > q.top - 8 && y0 < q.bottom + 8); });
    if (cands.length <= 1) return cands[0] || null;
    const mine = el => { const bg = el.closest && el.closest('.bug'); return bg && cands.find(b => b.el === bg); };
    for (const r of [0, 8, 16]) for (let k = 0; k < (r ? 8 : 1); k++) {
      const a = k / 8 * Math.PI * 2;
      for (const el of document.elementsFromPoint(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r)) { if (el.tagName === 'svg' || el.tagName === 'g' || !(el instanceof SVGElement)) continue; const b = mine(el); if (b) return b; }
    }
    let best = null, bd = 1e9;
    for (const b of cands) { const q = b.el.getBoundingClientRect(), d = Math.hypot(q.left + q.width / 2 - x0, q.top + q.height / 2 - y0); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  function grab(b, e) {
    const s = st; if (!s || b.placed || s.done) return;
    e.preventDefault();
    try { if (AC && AC.state === 'suspended') AC.resume(); } catch (err) {}
    b.el.setPointerCapture(e.pointerId);
    b.held = true; b.el.classList.add('held');
    [...b.el.classList].filter(c => /^(tr|pl)-|^walk$|^next$/.test(c)).forEach(c => b.el.classList.remove(c)); b.busy = false; clearTimeout(b.tt);
    setAwake(s, b, true, rnd(3000, 6000));
    const r = s.nb.getBoundingClientRect();
    // where the bug is right now (it may be part way along a walk)
    const cur = b.el.getBoundingClientRect(); b.x = cur.left - r.left; b.y = cur.top - r.top; place(b, 0);
    const dx = e.clientX - r.left - b.x, dy = e.clientY - r.top - b.y;
    // where the homes are, measured once: they don't move
    const homes = [...s.nb.querySelectorAll('.home')].map(h => { const q = h.getBoundingClientRect(); return { h, x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height / 2 }; });
    // it's picked up on the screen first; the sound, its name and the others stopping come straight after
    requestAnimationFrame(() => setTimeout(() => {
      if (st !== s) return;
      if (b.held) s.nb.classList.add('carrying');
      s.o.sfx && s.o.sfx('squeak'); if (b.held) s.o.say && s.o.say(nameOf(b.n));
    }, 0));
    let hot = null, due = 0;
    // once a frame, however often the finger is reported, and nothing is measured on the way
    const draw = () => {
      due = 0; b.el.style.transform = `translate(${b.x}px, ${b.y}px)`;
      const h = homeUnder(s, b, homes); if (h !== hot) { hot && hot.classList.remove('hot'); hot = h; hot && hot.classList.add('hot'); }
    };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      b.x = ev.clientX - r.left - dx; b.y = ev.clientY - r.top - dy; if (!due) due = requestAnimationFrame(draw);
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (due) { cancelAnimationFrame(due); draw(); }
      if (!s.bugs.some(x => x.held && x !== b)) s.nb.classList.remove('carrying');
      b.el.removeEventListener('pointermove', move); b.el.removeEventListener('pointerup', up); b.el.removeEventListener('pointercancel', up);
      hot && hot.classList.remove('hot');
      b.held = false; b.el.classList.remove('held');
      drop(s, b, homeUnder(s, b, homes));
    };
    b.el.addEventListener('pointermove', move); b.el.addEventListener('pointerup', up); b.el.addEventListener('pointercancel', up);
  }
  function homeUnder(s, b, homes) {
    const cx = b.x + s.w / 2, cy = b.y + s.h / 2;
    let best = null, bd = s.w * 0.75;
    for (const { h, x, y } of homes) { const d = Math.hypot(x - cx, y - cy); if (d < bd) { bd = d; best = h; } }
    return best;
  }
  async function drop(s, b, home) {
    const o = s.o;
    if (!home) {                                                // let go somewhere else: it stays there, but all of it on the screen
      const x = Math.max(0, Math.min(s.W - s.w, b.x)), y = Math.max(0, Math.min(s.H - s.h, b.y));
      if (x !== b.x || y !== b.y) { b.x = x; b.y = y; place(b, 250); }
      markNext(s); return;
    }
    const k = home.dataset.n, filled = s.bugs.some(x => x.placed && String(x.n) === k);
    const ok = k === String(b.n) && !filled && (s.order !== 'count' || b.n === nextNeeded(s));
    if (!ok) {
      if (!filled) { b.wrong++; b.picks.push(k); }
      b.el.classList.remove('nope'); void b.el.offsetWidth; b.el.classList.add('nope');
      setTimeout(() => b.el.classList.remove('nope'), 500);   // left on, it would stop the hop at the end
      o.sfx && o.sfx('nope');
      o.say && o.say(k === String(b.n) && s.order === 'count' ? `Not yet! Find ${nameOf(nextNeeded(s))} first.` : 'Uh-uh!');
      await sleep(450); if (st !== s) return;
      travel(s, b, spot(s), 600); b.nextAt = Date.now() + 900;
      markNext(s); return;
    }
    b.placed = true; s.lastPlace = Date.now();
    b.el.style.setProperty('--ease', 'cubic-bezier(.4,.1,.3,1)');
    b.x = b.home.x; b.y = b.home.y; place(b, 250);
    b.el.classList.add('athome'); home.classList.add('done');
    o.sfx && o.sfx('home');
    setTimeout(() => wake(b, false), 500);                        // back to being a plain number
    if (o.runners && typeof b.n === 'string') setTimeout(() => { if (st === s) runner(s, b); }, 300);
    o.onPlace && o.onPlace(b.n, { wrong: b.wrong, picks: b.picks, ms: Date.now() - s.start });
    o.say && o.say(`${nameOf(b.n)}!`);
    markNext(s);
    if (s.bugs.every(x => x.placed)) finale(s);
  }
  const PRAISE = ['Great job!', 'You did it!', 'Well done, everyone is home!', 'Brilliant!', 'Yay! All home!', 'Amazing!'];
  // the tablet voice doesn't always say when it has finished (some Android tablets), so never wait long on it
  const sayFor = (s, t, max) => Promise.race([s.o.say ? s.o.say(t) : null, sleep(max)]);
  async function finale(s) {
    if (s.done) return;
    s.done = true; s.timers.forEach(clearInterval); s.timers = [];
    let finished = false;
    const finish = () => { if (finished || st !== s) return; finished = true; s.o.onDone && s.o.onDone(); };
    setTimeout(finish, 1200 + s.bugs.length * 1100 + 4000);          // whatever happens, the game ends
    await sleep(900); if (st !== s) return;
    s.bugs.forEach(b => b.el.classList.remove('nope', 'next'));
    if (s.o.quickEnd) {
      // a quick wave: each one hops with a boop, all of them in about 3 seconds, no waiting on the voice
      const gap = Math.min(300, 3000 / s.bugs.length);
      for (const b of s.bugs) {
        wake(b, true); b.el.classList.remove('count'); void b.el.offsetWidth; b.el.classList.add('count');
        s.o.sfx && s.o.sfx('pop');
        await sleep(gap); if (st !== s) return;
      }
    } else if (s.o.ending !== 'praise') {
      // count them out loud, quickly, each one waking and jumping as it's counted
      for (const b of s.bugs) {
        wake(b, true); b.el.classList.remove('count'); void b.el.offsetWidth; b.el.classList.add('count');
        s.o.sfx && s.o.sfx('pop');
        await Promise.all([sayFor(s, nameOf(b.n), 900), sleep(420)]);
        if (st !== s) return;
      }
    } else s.bugs.forEach(b => wake(b, true));
    s.bugs.forEach(b => b.el.classList.add('dance'));
    s.o.sfx && s.o.sfx('home');
    await Promise.all([sayFor(s, s.o.ending === 'praise' || s.o.quickEnd ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'Yay! All home!', 2500), sleep(1800)]);
    finish();
  }
  function stop() {
    if (!st) return;
    st.timers.forEach(clearInterval);
    st.o.root.innerHTML = '';
    st = null;
  }
  // how strongly the faint numbers show in the homes, 1 = full, 0 = just the boxes
  function setHint(h) { if (st) st.nb.style.setProperty('--hint', Math.max(0, Math.min(1, h))); }
  /* Draw a scene's reward: a few animals come out and enjoy the picture for about five seconds, then go.
     o: { root (an element to put them in), letters, ys (where each one's feet go, px), size (px wide), sounds } */
  function ensureCss() { if (!document.getElementById('nbCss')) { const c = document.createElement('style'); c.id = 'nbCss'; c.textContent = CSS; document.head.appendChild(c); } }
  async function visit(o) {
    ensureCss();
    const box = document.createElement('div'); box.className = 'nb visit'; o.root.appendChild(box);
    const W = box.clientWidth || innerWidth, w = o.size, h = Math.round(w * 1.19);
    box.style.setProperty('--w', w + 'px'); box.style.setProperty('--h', h + 'px'); box.style.setProperty('--hint', 0);
    const go = (el, x, y, t, kind) => { el.style.setProperty('--t', t + 'ms'); el.classList.add('walk', 'tr-' + kind); el.style.transform = `translate(${x}px, ${y}px)`; };
    const runs = o.letters.map(async (k, i) => {
      const el = document.createElement('div'); el.className = 'bug'; el.innerHTML = `<div class="in">${creatureSVG(k)}</div>`;
      box.appendChild(el);
      const [kind, , playKind] = motionOf(k), fromLeft = i % 2 === 0, y = o.ys[i] - h;
      const x0 = fromLeft ? -w - 10 : W + 10, x1 = W * (0.22 + 0.56 * ((i * 0.37 + Math.random() * 0.3) % 1)), x2 = fromLeft ? W + 10 : -w - 10;
      el.style.transform = `translate(${x0}px, ${y}px)`;
      await sleep(250 + i * 450);
      el.querySelector('.crt').classList.add('awake');
      if (o.sounds) animalSound(SOUND_FOR[kind]);
      go(el, x1, y, 1500, kind); await sleep(1500);
      el.classList.remove('walk', 'tr-' + kind); el.classList.add('pl-' + playKind);
      if (o.sounds) animalSound(SOUND_FOR[playKind]);
      await sleep(1300);
      el.classList.remove('pl-' + playKind);
      go(el, x2, y, 1500, kind); await sleep(1500);
    });
    await Promise.all(runs);
    box.remove();
  }
  /* one letter animal wakes up where it stands and wanders about (Draw a scene, your colours: drawing its letter
     brings it out). roam({ root, letter, x, y (where its feet are, px), minX, maxX, size, sounds, alive() }) */
  function roam(o) {
    ensureCss();
    const box = document.createElement('div'); box.className = 'nb visit'; o.root.appendChild(box);
    const w = o.size, h = Math.round(w * 1.19), k = o.letter, [kind, speed, playKind] = motionOf(k);
    box.style.setProperty('--w', w + 'px'); box.style.setProperty('--h', h + 'px'); box.style.setProperty('--hint', 0);
    const el = document.createElement('div'); el.className = 'bug'; el.innerHTML = `<div class="in">${creatureSVG(k)}</div>`; box.appendChild(el);
    let x = o.x - w / 2; const y = o.y - h;
    el.style.transform = `translate(${x}px, ${y}px)`;
    (async () => {
      await sleep(60); el.querySelector('.crt').classList.add('awake');
      if (o.sounds) animalSound(SOUND_FOR[kind]);
      while (o.alive() && box.isConnected) {
        await sleep(600 + Math.random() * 1400); if (!o.alive() || !box.isConnected) break;
        if (Math.random() < 0.3) { el.classList.add('pl-' + playKind); await sleep(1300); el.classList.remove('pl-' + playKind); continue; }
        const nx = Math.max(o.minX, Math.min(o.maxX - w, x + (Math.random() < 0.5 ? -1 : 1) * (w * (1 + Math.random() * 3))));
        const t = Math.max(500, Math.min(2600, Math.abs(nx - x) / Math.max(40, (speed || 300) * 0.25) * 1000));
        el.style.setProperty('--t', t + 'ms'); el.classList.add('walk', 'tr-' + kind); el.style.transform = `translate(${nx}px, ${y}px)`;
        await sleep(t); el.classList.remove('walk', 'tr-' + kind); x = nx;
      }
      box.remove();
    })();
    return box;
  }
  /* the real animal for each letter, as a little picture (the tablet's own emoji); they face left, so they're
     flipped to run right */
  const EMOJI = { A: '🐊', B: '🐻', C: '🐱', D: '🐶', E: '🐘', F: '🦩', G: '🦒', H: '🦛', I: '🦎', J: '🪼', K: '🦘', L: '🦁', M: '🐭',
    N: '🐋', O: '🦉', P: '🐧', Q: '🐦', R: '🐰', S: '🐍', T: '🐯', U: '🦄', V: '🦅', W: '🐋', X: '🐟', Y: '🐂', Z: '🦓' };
  // a letter put home: its animal pops out beside the home (on the side facing the middle) and runs off whichever side is further
  function runner(s, b) {
    const L = String(b.n).toUpperCase(), e = L === 'U' && ALT.U === 'urchin' ? '🦔' : EMOJI[L]; if (!e) return;
    const size = Math.round(Math.max(44, Math.min(110, s.w * 0.62))), hx = b.home.x, hy = b.home.y;
    // which edge the home is on: top row, bottom row, or a side column
    let x = hx + (s.w - size) / 2, y;
    if (hy < s.H * 0.25) y = hy + s.h + 4;                       // top row: below it
    else if (hy + s.h > s.H * 0.75) y = hy - size - 4;           // bottom row: above it
    else { y = hy + (s.h - size) / 2; x = hx + s.w / 2 < s.W / 2 ? hx + s.w + 4 : hx - size - 4; }   // a side: towards the middle
    const right = x + size / 2 < s.W / 2, x2 = right ? s.W + size : -size * 2, dur = Math.max(1400, Math.abs(x2 - x) / s.W * 2600);
    const el = document.createElement('div'); el.className = 'runner' + (right ? ' flip' : ''); el.style.fontSize = size + 'px';
    el.innerHTML = `<span>${e}</span>`; s.nb.appendChild(el);
    let a = null;
    try {
      a = el.animate([{ transform: `translate(${x}px, ${y}px) scale(.2)`, opacity: 0 }, { transform: `translate(${x}px, ${y}px) scale(1.15)`, opacity: 1, offset: 0.12 },
        { transform: `translate(${x}px, ${y}px) scale(1)`, offset: 0.2 }, { transform: `translate(${x2}px, ${y}px) scale(1)` }],
        { duration: dur + 400, easing: 'ease-in', fill: 'both' });
    } catch (err) {}
    const gone = () => el.remove();
    if (a) a.onfinish = gone; else setTimeout(gone, dur + 400);
  }
  const animalOf = k => { const a = LA[String(k).toUpperCase()]; return a ? { col: a.col, name: a.name } : null; };
  const setAlt = a => { ALT = a || {}; };
  window.NumberBugs = { start, stop, setHint, creatureSVG, NAMES, visit, roam, animalOf, setAlt, ensureCss, _snd: animalSound, get state() { return st; } };
})();
