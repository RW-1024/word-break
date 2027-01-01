/* Pictures for the three drawing games.
   SHAPES  (Draw shapes): pen strokes in a 100 x 140 box, like the letters, with the colour they fill in at the end.
   OBJECTS (Draw objects, dot to dot): numbered dots in a 140 x 140 box. Each chain is a run of dots joined in
     order (closed: back to its first dot); the numbers carry on from chain to chain. When every line is joined,
     the dots turn into the picture (art) and it does its action.
   SCENES  (Draw a scene): a 240 x 150 picture drawn part by part (each part one or two strokes, with a pale
     boundary); each part colours in when it's done. Then a few of the animals that live there come to visit (visitors, feetAt,
     waterAt ...: see visitors.js). animals: the letters to draw in Draw a scene (your colours). */
(function () {
  const f = n => +n.toFixed(1);
  // a closed path through points, as straight lines
  const poly = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join(' L') + ' L' + f(pts[0][0]) + ' ' + f(pts[0][1]);
  const regular = (cx, cy, R, n, a0 = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [cx + Math.cos(a0 + i * 2 * Math.PI / n) * R, cy + Math.sin(a0 + i * 2 * Math.PI / n) * R]);
  const starPts = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
  const spiral = (cx, cy, turns, step) => { const pts = []; for (let t = 0; t <= turns * 2 * Math.PI; t += 0.25) pts.push([cx + Math.cos(t) * step * t, cy + Math.sin(t) * step * t]); return 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join(' L'); };
  const circlePath = (cx, cy, r) => `M${cx} ${cy - r} C${f(cx - r * .55)} ${cy - r} ${cx - r} ${f(cy - r * .55)} ${cx - r} ${cy} C${cx - r} ${f(cy + r * .55)} ${f(cx - r * .55)} ${cy + r} ${cx} ${cy + r} C${f(cx + r * .55)} ${cy + r} ${cx + r} ${f(cy + r * .55)} ${cx + r} ${cy} C${cx + r} ${f(cy - r * .55)} ${f(cx + r * .55)} ${cy - r} ${cx} ${cy - r}`;

  /* ---------------- shapes ---------------- */
  // closed: the strokes fill in with colour at the end; open ones turn into a thick coloured line
  const SHAPES = [
    { id: 'circle', name: 'Circle', col: '#e53935', strokes: [circlePath(50, 72, 32)] },
    { id: 'square', name: 'Square', col: '#1e88e5', strokes: ['M22 44 L78 44 L78 100 L22 100 L22 44'] },
    { id: 'triangle', name: 'Triangle', col: '#43a047', strokes: ['M50 38 L82 102 L18 102 L50 38'] },
    { id: 'rectangle', name: 'Rectangle', col: '#fb8c00', strokes: ['M14 52 L86 52 L86 96 L14 96 L14 52'] },
    { id: 'oval', name: 'Oval', col: '#8e24aa', strokes: ['M50 30 C30 30 24 52 24 72 C24 92 30 114 50 114 C70 114 76 92 76 72 C76 52 70 30 50 30'] },
    { id: 'star', name: 'Star', col: '#fdd835', strokes: [poly(starPts(50, 76, 38, 16))], action: 'spin' },
    { id: 'heart', name: 'Heart', col: '#e91e63', strokes: ['M50 58 C44 40 18 40 18 62 C18 82 40 94 50 108', 'M50 58 C56 40 82 40 82 62 C82 82 60 94 50 108'],
      art: 'M50 58 C44 40 18 40 18 62 C18 82 40 94 50 108 C60 94 82 82 82 62 C82 40 56 40 50 58 Z', action: 'beat' },
    { id: 'diamond', name: 'Diamond', col: '#00acc1', strokes: ['M50 32 L80 72 L50 112 L20 72 L50 32'] },
    { id: 'halfcircle', name: 'Half circle', col: '#ffb300', strokes: ['M18 92 C18 62 34 48 50 48 C66 48 82 62 82 92 L18 92'] },
    { id: 'moon', name: 'Moon', col: '#fff176', strokes: ['M62 36 C36 40 26 60 26 74 C26 96 44 110 64 108 C46 100 40 86 40 72 C40 56 48 42 62 36'], action: 'rock' },
    { id: 'plus', name: 'Plus', col: '#7cb342', strokes: ['M50 38 L50 106', 'M16 72 L84 72'], open: true },
    { id: 'arrow', name: 'Arrow', col: '#f4511e', strokes: ['M16 72 L82 72', 'M60 50 L82 72 L60 94'], open: true, action: 'zoom' },
    { id: 'zigzag', name: 'Zigzag', col: '#5e35b1', strokes: ['M14 92 L28 52 L42 92 L56 52 L70 92 L84 52'], open: true },
    { id: 'wave', name: 'Wave', col: '#039be5', strokes: ['M12 72 C20 52 30 52 38 72 C46 92 56 92 64 72 C72 52 82 52 88 68'], open: true, action: 'rock' },
    { id: 'spiral', name: 'Spiral', col: '#d81b60', strokes: [spiral(50, 72, 2, 3.2)], open: true, w: 10, action: 'spin' },
    { id: 'pentagon', name: 'Pentagon', col: '#6d4c41', strokes: [poly(regular(50, 76, 34, 5))] },
    { id: 'hexagon', name: 'Hexagon', col: '#00897b', strokes: [poly(regular(50, 74, 34, 6))] },
    { id: 'cloud', name: 'Cloud', col: '#eceff1', strokes: ['M28 96 C14 96 12 76 26 74 C24 58 44 52 50 62 C56 46 80 50 76 68 C90 68 92 96 74 96 L28 96'], action: 'float' },
    { id: 'raindrop', name: 'Raindrop', col: '#29b6f6', strokes: ['M50 34 C60 56 76 70 76 86 C76 102 64 110 50 110 C36 110 24 102 24 86 C24 70 40 56 50 34'], action: 'drop' },
    { id: 'lightning', name: 'Lightning', col: '#ffd600', strokes: ['M60 30 L32 78 L52 78 L40 114 L72 62 L52 62 L60 30'], action: 'flash' },
    { id: 'octagon', name: 'Octagon', col: '#c62828', strokes: [poly(regular(50, 74, 34, 8, -Math.PI / 2 + Math.PI / 8))] },
    { id: 'trapezoid', name: 'Trapezoid', col: '#5c6bc0', strokes: ['M30 48 L70 48 L86 100 L14 100 L30 48'] },
    { id: 'parallelogram', name: 'Parallelogram', col: '#26a69a', strokes: ['M32 50 L88 50 L68 98 L12 98 L32 50'] },
    { id: 'righttriangle', name: 'Right-angle triangle', col: '#9ccc65', strokes: ['M22 38 L22 104 L84 104 L22 38'] },
    { id: 'kiteshape', name: 'Kite', col: '#ff7043', strokes: ['M50 30 L76 64 L50 114 L24 64 L50 30'], action: 'float' },
    { id: 'arch', name: 'Arch', col: '#8d6e63', strokes: ['M14 104 L14 62 C14 34 86 34 86 62 L86 104 L66 104 L66 70 C66 54 34 54 34 70 L34 104 L14 104'] },
    { id: 'ring', name: 'Ring', col: '#f06292', strokes: [circlePath(50, 72, 32), circlePath(50, 72, 14)], fills: ['#f06292', '#0c1424'], evenodd: true, action: 'spin' },
    { id: 'egg', name: 'Egg', col: '#fff3e0', strokes: ['M50 30 C30 30 22 64 22 84 C22 104 34 112 50 112 C66 112 78 104 78 84 C78 64 70 30 50 30'], action: 'wobble' },
    { id: 'mountains', name: 'Mountains', col: '#78909c', strokes: ['M10 104 L32 52 L48 78 L66 38 L90 104 L10 104'] },
    { id: 'stairs', name: 'Stairs', col: '#ff8f00', strokes: ['M12 108 L12 88 L32 88 L32 68 L52 68 L52 48 L72 48 L72 28 L90 28'], open: true, w: 10 },
    { id: 'loops', name: 'Loops', col: '#ab47bc', strokes: ['M8 92 C26 92 38 72 30 62 C22 54 14 68 28 80 C42 92 58 72 50 62 C42 54 34 68 48 80 C62 92 78 72 70 62 C62 54 54 68 68 80 C76 88 86 90 94 86'], open: true, w: 8, action: 'rock' },
    { id: 'figure8', name: 'Figure eight', col: '#29b6f6', strokes: ['M50 72 C72 60 72 34 50 34 C28 34 28 60 50 72 C76 84 76 112 50 112 C24 112 24 84 50 72'], action: 'spin' },
    { id: 'shield', name: 'Shield', col: '#1e88e5', strokes: ['M20 40 L80 40 L80 70 C80 92 64 106 50 114 C36 106 20 92 20 70 L20 40'] },
    { id: 'bubble', name: 'Speech bubble', col: '#eceff1', strokes: ['M22 44 L78 44 C86 44 88 48 88 56 L88 80 C88 88 86 92 78 92 L46 92 L30 108 L34 92 L22 92 C14 92 12 88 12 80 L12 56 C12 48 14 44 22 44'], action: 'beat' },
    { id: 'cross', name: 'Cross', col: '#e53935', strokes: ['M22 44 L78 100', 'M78 44 L22 100'], open: true, action: 'spin' },
    { id: 'bumps', name: 'Bumps', col: '#66bb6a', strokes: ['M10 100 C10 64 30 64 30 100 C30 64 50 64 50 100 C50 64 70 64 70 100 C70 64 90 64 90 100'], open: true, w: 10, action: 'rock' },
    { id: 'houseshape', name: 'House shape', col: '#ffb74d', strokes: ['M20 106 L20 66 L50 36 L80 66 L80 106 L20 106'] },
    { id: 'bowtie', name: 'Bow tie', col: '#d81b60', strokes: ['M16 50 L50 72 L84 50 L84 96 L50 74 L16 96 L16 50'], action: 'wobble' },
    { id: 'leafshape', name: 'Leaf', col: '#7cb342', strokes: ['M50 30 C82 50 82 92 50 114 C18 92 18 50 50 30'], action: 'fall' },
    { id: 'quarter', name: 'Quarter circle', col: '#7e57c2', strokes: ['M20 106 L20 46 C54 46 80 72 80 106 L20 106'] },
  ];
  for (const s of SHAPES) s.art = s.open
    ? s.strokes.map(d => `<path d="${d}" fill="none" stroke="${s.col}" stroke-width="${s.w || 16}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
    : `<path d="${s.art || s.strokes.join(' ') + ' Z'}" fill="${s.col}" stroke="${s.col}" stroke-width="10" stroke-linejoin="round"${s.evenodd ? ' fill-rule="evenodd"' : ''}/>`;

  /* ---------------- dot to dot objects ----------------
     levels: three paths (about 9 dots, about 20 with more detail, about 45 on the same lines). Every dot joins the
     next one, so there's never a hidden line to find. Going back through a dot (round to the start, or up and down
     a boat's mast) gives that dot a second number. */
  const ring = (cx, cy, rx, ry, n, a0 = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [f(cx + Math.cos(a0 + i * 2 * Math.PI / n) * rx), f(cy + Math.sin(a0 + i * 2 * Math.PI / n) * ry)]);
  const arc = (cx, cy, r, a1, a2, n) => Array.from({ length: n }, (_, i) => { const a = a1 + (a2 - a1) * i / (n - 1); return [f(cx + Math.cos(a) * r), f(cy + Math.sin(a) * r)]; });
  const loop = pts => [...pts, pts[0]];   // back round to the first dot, which gets its own number too
  // points along an ellipse from angle a1 to a2 (degrees, either way round)
  const E = (cx, cy, rx, ry, a1, a2, n) => Array.from({ length: n }, (_, i) => { const a = (a1 + (a2 - a1) * i / (n - 1)) * Math.PI / 180; return [f(cx + Math.cos(a) * rx), f(cy + Math.sin(a) * ry)]; });
  // level 3: the level 2 picture with more dots along its lines (the longest lines split first), up to about 45
  const dense = (pts, target = 45) => { let q = pts.slice(); while (q.length < target) { let k = 0, best = -1; for (let i = 0; i + 1 < q.length; i++) { const d = Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); if (d > best) { best = d; k = i; } } if (best < 6) break; q.splice(k + 1, 0, [f((q[k][0] + q[k + 1][0]) / 2), f((q[k][1] + q[k + 1][1]) / 2)]); } return q; };
  const OBJECTS = [
    { id: 'ball', name: 'A ball', action: 'bounce', levels: [loop(ring(70, 72, 42, 42, 8)), loop(ring(70, 72, 42, 42, 14))],
      art: `<circle cx="70" cy="72" r="42" fill="#e53935"/><path d="M28 72 C50 58 90 58 112 72 M70 30 C56 52 56 92 70 114" stroke="#fff" stroke-width="6" fill="none"/><path d="M70 64 l3 7 l8 0 l-6 5 l2 8 l-7 -4 l-7 4 l2 -8 l-6 -5 l8 0 Z" fill="#fdd835"/>` },
    { id: 'sun', name: 'The sun', action: 'spin', levels: [loop(ring(70, 70, 30, 30, 8)), loop(Array.from({ length: 18 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 9, r = i % 2 ? 30 : 50; return [f(70 + Math.cos(a) * r), f(70 + Math.sin(a) * r)]; }))],
      art: Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${f(70 + Math.cos(a) * 38)} ${f(70 + Math.sin(a) * 38)} L${f(70 + Math.cos(a) * 56)} ${f(70 + Math.sin(a) * 56)}" stroke="#ffb300" stroke-width="7" stroke-linecap="round"/>`; }).join('') + `<circle cx="70" cy="70" r="30" fill="#fdd835"/><circle cx="60" cy="64" r="4" fill="#5d4037"/><circle cx="80" cy="64" r="4" fill="#5d4037"/><path d="M58 80 Q70 90 82 80" stroke="#5d4037" stroke-width="4" fill="none" stroke-linecap="round"/>` },
    { id: 'tree', name: 'A tree', action: 'sway', levels: [[[62, 126], [62, 86], [34, 72], [40, 26], [70, 14], [100, 26], [106, 72], [78, 86], [78, 126]], [[62, 126], ...E(70, 50, 44, 38, 100, 440, 15), [78, 126], [62, 126]]],
      art: `<rect x="60" y="80" width="20" height="48" rx="4" fill="#795548"/><path d="M70 12 C96 12 116 30 114 54 C114 78 96 88 70 88 C44 88 26 78 26 54 C24 30 44 12 70 12 Z" fill="#43a047"/><circle cx="52" cy="44" r="5" fill="#e53935"/><circle cx="88" cy="58" r="5" fill="#e53935"/><circle cx="72" cy="34" r="5" fill="#e53935"/>` },
    { id: 'flower', name: 'A flower', action: 'sway', levels: [[[70, 128], ...loop(ring(70, 50, 20, 20, 6, Math.PI / 2))], [[70, 128], [70, 112], [42, 96], [40, 116], [70, 112], ...loop(Array.from({ length: 12 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 6, r = i % 2 ? 32 : 20; return [f(70 + Math.cos(a) * r), f(50 + Math.sin(a) * r)]; }))]],
      art: `<path d="M70 70 L70 128" stroke="#43a047" stroke-width="7"/><path d="M70 106 C52 96 46 104 50 112 C58 116 66 112 70 106" fill="#66bb6a"/>` + Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `<circle cx="${f(70 + Math.cos(a) * 26)}" cy="${f(50 + Math.sin(a) * 26)}" r="15" fill="#ec407a"/>`; }).join('') + `<circle cx="70" cy="50" r="17" fill="#fdd835"/>` },
    { id: 'apple', name: 'An apple', action: 'wobble', levels: [[[76, 16], [70, 40], [104, 32], [116, 70], [70, 120], [24, 70], [36, 32], [70, 40]], [[76, 16], [70, 40], [84, 30], [100, 28], [112, 38], [117, 56], [114, 80], [104, 102], [88, 116], [70, 118], [52, 116], [36, 102], [26, 80], [23, 56], [28, 38], [40, 28], [56, 30], [70, 40]]],
      art: `<path d="M70 40 C82 28 116 26 116 62 C116 98 92 122 70 116 C48 122 24 98 24 62 C24 26 58 28 70 40 Z" fill="#e53935"/><path d="M70 40 L76 16" stroke="#6d4c41" stroke-width="5" stroke-linecap="round"/><path d="M76 26 C88 14 100 18 98 24 C90 30 82 30 76 26 Z" fill="#43a047"/><ellipse cx="48" cy="62" rx="6" ry="12" fill="#ef9a9a"/>` },
    { id: 'balloon', name: 'A balloon', action: 'float', levels: [[[74, 124], [62, 108], ...loop(ring(70, 52, 30, 38, 6, Math.PI / 2))], [[70, 128], [76, 114], [66, 100], ...loop(ring(70, 52, 30, 38, 14, Math.PI / 2))]],
      art: `<path d="M70 90 C60 104 80 112 70 128" stroke="#757575" stroke-width="2.5" fill="none"/><ellipse cx="70" cy="52" rx="30" ry="38" fill="#8e24aa"/><path d="M66 89 L74 89 L70 95 Z" fill="#6a1b9a"/><ellipse cx="58" cy="38" rx="6" ry="11" fill="#ce93d8"/>` },
    { id: 'kite', name: 'A kite', action: 'fly', levels: [[[66, 134], [80, 122], [60, 112], [70, 96], [36, 52], [70, 14], [104, 52], [70, 96]], [[66, 134], [82, 120], [58, 110], [70, 96], [36, 52], [70, 14], [104, 52], [70, 96], [70, 52], [70, 14]]],
      art: `<path d="M70 96 C58 108 84 118 66 134" stroke="#616161" stroke-width="2.5" fill="none"/><path d="M70 14 L104 52 L70 96 L36 52 Z" fill="#fb8c00"/><path d="M70 14 L70 96 M36 52 L104 52" stroke="#fff3e0" stroke-width="3"/><path d="M70 14 L104 52 L70 52 Z M36 52 L70 96 L70 52 Z" fill="#e53935"/><path d="M60 108 l-6 -4 l0 8 Z M74 118 l6 -4 l0 8 Z" fill="#1e88e5"/>` },
    { id: 'house', name: 'A house', action: 'glow', levels: [[[24, 124], [24, 64], [70, 22], [116, 64], [116, 124], [24, 124]], [[24, 124], [24, 64], [42, 47], [42, 22], [60, 22], [60, 31], [70, 22], [116, 64], [116, 124], [80, 124], [80, 94], [60, 94], [60, 124], [24, 124]]],
      art: `<rect x="28" y="62" width="84" height="62" fill="#ffcc80"/><rect x="42" y="22" width="18" height="34" fill="#8d6e63"/><path d="M16 66 L70 18 L124 66 Z" fill="#d84315"/><rect x="60" y="92" width="20" height="32" fill="#6d4c41"/><circle cx="76" cy="109" r="2" fill="#ffd54f"/><rect class="win" x="36" y="74" width="18" height="16" fill="#90caf9" stroke="#5d4037" stroke-width="2"/><rect class="win" x="86" y="74" width="18" height="16" fill="#90caf9" stroke="#5d4037" stroke-width="2"/>` },
    { id: 'rainbow', name: 'A rainbow', action: 'shine', levels: [arc(70, 104, 54, Math.PI, 2 * Math.PI, 7), [...E(70, 104, 54, 54, 180, 360, 9), ...E(70, 104, 24, 24, 360, 180, 6), [16, 104]]],
      art: ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => `<path d="M${16 + i * 7} 104 A${54 - i * 7} ${54 - i * 7} 0 0 1 ${124 - i * 7} 104" stroke="${c}" stroke-width="7.5" fill="none"/>`).join('') + `<ellipse cx="18" cy="106" rx="16" ry="8" fill="#eceff1"/><ellipse cx="122" cy="106" rx="16" ry="8" fill="#eceff1"/>` },
    { id: 'raincloud', name: 'A rain cloud', action: 'rain', levels: [loop([[30, 80], [24, 58], [50, 40], [80, 28], [110, 50], [114, 80]]), loop([[30, 82], [18, 72], [22, 58], [36, 54], [40, 42], [54, 38], [64, 44], [72, 30], [90, 26], [104, 36], [108, 50], [120, 56], [122, 72], [110, 82], [70, 84]])],
      art: `<path d="M30 82 C14 82 14 58 34 58 C34 40 56 36 64 46 C70 26 102 26 106 50 C122 50 126 82 110 82 Z" fill="#b0bec5"/>` + [[40, 96], [62, 104], [84, 96], [104, 104], [52, 118], [94, 118]].map(([x, y], i) => `<path class="drop" style="--i:${i}" d="M${x} ${y} q-3 6 0 8 q3 -2 0 -8 Z" fill="#29b6f6"/>`).join('') },
    { id: 'fish', name: 'A fish', action: 'swim', levels: [loop([[22, 70], [52, 46], [88, 52], [116, 36], [108, 70], [116, 104], [88, 88], [52, 94]]), loop([[22, 70], [34, 56], [52, 46], [72, 44], [92, 56], [116, 36], [112, 54], [108, 70], [112, 86], [116, 104], [92, 84], [72, 96], [52, 94], [34, 84]])],
      art: `<path d="M22 70 C36 46 72 40 92 58 L118 36 L108 70 L118 104 L92 82 C72 100 36 94 22 70 Z" fill="#fb8c00"/><path d="M60 50 C66 40 76 40 80 48 Z" fill="#ef6c00"/><circle cx="42" cy="64" r="5" fill="#fff"/><circle cx="43" cy="64" r="2.5" fill="#222"/><path d="M64 60 q6 10 0 20 M74 58 q6 12 0 24" stroke="#ffcc80" stroke-width="2.5" fill="none"/>` },
    { id: 'boat', name: 'A boat', action: 'rock', levels: [[[36, 118], [18, 92], [70, 92], [70, 20], [110, 80], [70, 92], [122, 92], [104, 118], [36, 118]], [[36, 118], [18, 92], [70, 92], [70, 80], [36, 80], [70, 20], [110, 80], [70, 80], [70, 92], [122, 92], [104, 118], [36, 118]]],
      art: `<path d="M18 92 L122 92 L104 118 L36 118 Z" fill="#8d6e63"/><path d="M70 92 L70 18" stroke="#5d4037" stroke-width="4"/><path d="M72 22 L112 80 L72 80 Z" fill="#fff"/><path d="M68 30 L36 80 L68 80 Z" fill="#ef5350"/><path d="M8 124 q10 -6 20 0 q10 6 20 0 q10 -6 20 0 q10 6 20 0 q10 -6 20 0 q10 6 20 0" stroke="#4fc3f7" stroke-width="4" fill="none"/>` },
    { id: 'car', name: 'A car', action: 'drive', levels: [loop([[16, 98], [16, 76], [40, 72], [54, 48], [92, 48], [106, 72], [124, 78], [124, 98]]), [[16, 98], [16, 78], [40, 72], [54, 50], [92, 50], [106, 72], [124, 78], [124, 98], ...E(100, 100, 13, 13, 0, -180, 3), ...E(40, 100, 13, 13, 0, -180, 3), [16, 98]]],
      art: `<path d="M16 98 L16 78 C16 74 20 72 40 72 L54 50 C56 48 90 48 92 50 L106 72 C120 74 124 76 124 80 L124 98 Z" fill="#1e88e5"/><path d="M58 54 L68 54 L68 72 L46 72 Z M74 54 L88 54 L100 72 L74 72 Z" fill="#bbdefb"/><circle cx="40" cy="100" r="13" fill="#263238"/><circle cx="40" cy="100" r="5" fill="#b0bec5"/><circle cx="100" cy="100" r="13" fill="#263238"/><circle cx="100" cy="100" r="5" fill="#b0bec5"/><circle cx="120" cy="82" r="3" fill="#ffee58"/>` },
    { id: 'snowman', name: 'A snowman', action: 'wobble', levels: [(() => { const b = ring(70, 96, 30, 30, 4, Math.PI / 2), h = ring(70, 46, 20, 20, 4, Math.PI / 2); return [b[0], b[1], b[2], h[1], h[2], h[3], h[0], b[3], b[0]]; })(), (() => { const b = ring(70, 96, 30, 30, 8, Math.PI / 2), h = ring(70, 46, 20, 20, 6, Math.PI / 2); return [...b.slice(0, 5), ...h.slice(1), h[0], ...b.slice(5), b[0]]; })()],
      art: `<circle cx="70" cy="96" r="30" fill="#fafafa"/><circle cx="70" cy="46" r="20" fill="#fafafa"/><rect x="54" y="18" width="32" height="8" fill="#212121"/><rect x="60" y="2" width="20" height="18" fill="#212121"/><circle cx="63" cy="42" r="2.5" fill="#212121"/><circle cx="77" cy="42" r="2.5" fill="#212121"/><path d="M70 47 L84 51 L70 52 Z" fill="#fb8c00"/><path d="M52 64 L88 64" stroke="#e53935" stroke-width="6" stroke-linecap="round"/><circle cx="70" cy="88" r="3" fill="#212121"/><circle cx="70" cy="102" r="3" fill="#212121"/><path d="M42 84 L18 66 M98 84 L122 66" stroke="#6d4c41" stroke-width="4" stroke-linecap="round"/>` },
    { id: 'icecream', name: 'An ice cream', action: 'wobble', levels: [[[42, 62], [98, 62], [70, 128], [42, 62], [44, 40], [70, 24], [96, 40], [98, 62]], [[98, 62], [70, 128], ...E(70, 62, 28, 38, 180, 360, 11)]],
      art: `<path d="M42 62 L98 62 L70 128 Z" fill="#ffcc80"/><path d="M48 70 L86 100 M92 70 L56 100 M60 70 L82 92" stroke="#e0a060" stroke-width="2.5"/><path d="M38 64 C34 40 50 22 70 22 C90 22 106 40 102 64 Z" fill="#f48fb1"/><circle cx="70" cy="16" r="7" fill="#e53935"/><path d="M58 44 l4 2 M78 36 l3 3 M86 52 l4 -1 M52 56 l3 -2" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>` },
    { id: 'umbrella', name: 'An umbrella', action: 'rain', levels: [[[56, 120], [70, 116], [70, 70], ...arc(70, 70, 50, Math.PI, 2 * Math.PI, 5), [70, 70]], [[56, 120], [70, 116], [70, 70], [45, 65], ...E(70, 70, 50, 50, 180, 360, 9), [95, 65], [70, 70]]],
      art: `<path d="M70 70 L70 116 C70 126 56 126 56 118" stroke="#5d4037" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M20 70 A50 50 0 0 1 120 70 Q107 62 95 70 Q83 62 70 70 Q57 62 45 70 Q33 62 20 70 Z" fill="#7e57c2"/><path d="M70 20 Q58 40 45 70 M70 20 Q82 40 95 70" stroke="#b39ddb" stroke-width="2.5" fill="none"/>` + [[30, 100], [104, 106], [92, 126], [40, 124]].map(([x, y], i) => `<path class="drop" style="--i:${i}" d="M${x} ${y} q-3 6 0 8 q3 -2 0 -8 Z" fill="#29b6f6"/>`).join('') },
    { id: 'cup', name: 'A cup', action: 'steam', levels: [[[30, 56], [94, 56], [116, 80], [92, 106], [88, 122], [36, 122], [30, 56]], [[30, 56], [94, 56], [94, 66], [112, 68], [118, 84], [110, 100], [91, 104], [88, 122], [36, 122], [30, 56]]],
      art: `<path d="M94 70 C122 70 122 108 90 106" stroke="#1565c0" stroke-width="8" fill="none"/><path d="M30 56 L94 56 L88 122 L36 122 Z" fill="#1e88e5"/><path d="M40 78 L84 78" stroke="#bbdefb" stroke-width="5"/>` + [46, 62, 78].map((x, i) => `<path class="steam" style="--i:${i}" d="M${x} 48 q-6 -8 0 -16 q6 -8 0 -16" stroke="#cfd8dc" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('') },
    { id: 'moon', name: 'The moon', action: 'glow', levels: [loop([[86, 18], [52, 26], [34, 60], [44, 102], [82, 124], [66, 96], [60, 66], [68, 38]]), loop([[86, 18], [68, 20], [52, 28], [40, 40], [32, 56], [30, 72], [33, 90], [42, 106], [56, 118], [72, 124], [84, 124], [72, 112], [62, 96], [57, 78], [58, 58], [64, 40], [74, 26]])],
      art: `<path d="M86 18 C50 18 30 44 30 72 C30 102 54 126 86 124 C64 112 56 92 56 72 C56 50 66 30 86 18 Z" fill="#fff176"/><circle cx="46" cy="58" r="4" fill="#fdd835"/><circle cx="48" cy="92" r="6" fill="#fdd835"/>` + [[106, 40], [116, 86], [96, 110]].map(([x, y], i) => `<path class="twinkle" style="--i:${i}" d="M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z" fill="#fff9c4"/>`).join('') },
    { id: 'leaf', name: 'A leaf', action: 'fall', levels: [[[24, 112], [34, 60], [66, 30], [116, 20], [108, 70], [78, 104], [24, 112], [96, 38]], [[24, 112], [26, 90], [32, 68], [44, 50], [60, 36], [80, 26], [100, 20], [116, 20], [114, 40], [108, 62], [96, 82], [78, 100], [56, 110], [24, 112], [96, 38]]],
      art: `<path d="M24 114 C26 60 56 24 116 20 C114 74 82 112 24 114 Z" fill="#7cb342"/><path d="M24 114 L98 36 M50 86 L46 62 M50 86 L76 84 M70 66 L68 44 M70 66 L92 62" stroke="#c5e1a5" stroke-width="3" fill="none" stroke-linecap="round"/>` },
    { id: 'mushroom', name: 'A mushroom', action: 'bounce', levels: [[[18, 70], [40, 30], [100, 30], [122, 70], [86, 70], [88, 120], [52, 120], [54, 70], [18, 70]], [...E(70, 70, 52, 48, 180, 360, 11), [86, 70], [90, 96], [88, 120], [52, 120], [50, 96], [54, 70], [18, 70]]],
      art: `<path d="M54 68 C54 90 48 112 52 120 L88 120 C92 112 86 90 86 68 Z" fill="#fff8e1"/><path d="M16 72 C16 40 40 20 70 20 C100 20 124 40 124 72 Z" fill="#e53935"/><circle cx="46" cy="48" r="8" fill="#fff"/><circle cx="76" cy="36" r="7" fill="#fff"/><circle cx="100" cy="56" r="8" fill="#fff"/><circle cx="64" cy="94" r="3" fill="#5d4037"/><circle cx="78" cy="94" r="3" fill="#5d4037"/><path d="M64 104 Q71 110 78 104" stroke="#5d4037" stroke-width="2.5" fill="none" stroke-linecap="round"/>` },
  ];

  /* ---------------- scenes ---------------- */
  // each part: name (said when it starts), colour of its strokes, strokes, art when done. 240 x 150, ground ~ y 110
  const P = {
    hills: (y = 100, col = '#66bb6a', dark = '#43a047') => ({ bg: true, name: 'The hills', col: dark, strokes: [`M0 ${y + 6} C30 ${y - 22} 70 ${y - 22} 104 ${y}`, `M104 ${y} C134 ${y - 26} 186 ${y - 28} 240 ${y - 2}`],
      art: `<path d="M0 ${y + 6} C30 ${y - 22} 70 ${y - 22} 104 ${y} C134 ${y - 26} 186 ${y - 28} 240 ${y - 2} L300 ${y - 2} L300 230 L-60 230 L-60 ${y + 6} Z" fill="${col}"/>` }),
    ground: (y, col, name = 'The ground', edge = col) => ({ bg: true, name, col: edge, strokes: [`M0 ${y} C30 ${y - 4} 90 ${y - 2} 120 ${y}`, `M120 ${y} C150 ${y + 2} 210 ${y + 4} 240 ${y}`], art: `<path d="M0 ${y} C60 ${y - 6} 180 ${y + 6} 240 ${y} L300 ${y} L300 230 L-60 230 L-60 ${y} Z" fill="${col}"/>` }),
    sun: (cx, cy, r = 14) => ({ name: 'The sun', col: '#ffb300', strokes: [circlePath(cx, cy, r)],
      art: Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<path d="M${f(cx + Math.cos(a) * (r + 5))} ${f(cy + Math.sin(a) * (r + 5))} L${f(cx + Math.cos(a) * (r + 15))} ${f(cy + Math.sin(a) * (r + 15))}" stroke="#ffb300" stroke-width="3.5" stroke-linecap="round"/>`; }).join('') + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fdd835"/>` }),
    cloud: (x, y, s = 1, col = '#eceff1') => ({ name: 'A cloud', col: '#90a4ae', strokes: [`M${x} ${y} C${x - 14 * s} ${y} ${x - 14 * s} ${y - 18 * s} ${x} ${y - 18 * s} C${x + 2 * s} ${y - 32 * s} ${x + 26 * s} ${y - 34 * s} ${x + 30 * s} ${y - 20 * s} C${x + 46 * s} ${y - 24 * s} ${x + 52 * s} ${y} ${x + 38 * s} ${y} L${x} ${y}`],
      art: `<path d="M${x} ${y} C${x - 14 * s} ${y} ${x - 14 * s} ${y - 18 * s} ${x} ${y - 18 * s} C${x + 2 * s} ${y - 32 * s} ${x + 26 * s} ${y - 34 * s} ${x + 30 * s} ${y - 20 * s} C${x + 46 * s} ${y - 24 * s} ${x + 52 * s} ${y} ${x + 38 * s} ${y} Z" fill="${col}"/>` }),
    rainbow: (cx, cy, r) => ({ name: 'A rainbow', col: '#e53935', strokes: [`M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`],
      bands: ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => [`M${cx - r + i * 6.5} ${cy} A${r - i * 6.5} ${r - i * 6.5} 0 0 1 ${cx + r - i * 6.5} ${cy}`, c]),
      art: ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => `<path d="M${cx - r + i * 5} ${cy} A${r - i * 5} ${r - i * 5} 0 0 1 ${cx + r - i * 5} ${cy}" stroke="${c}" stroke-width="5.5" fill="none"/>`).join('') }),
    tree: (x, y, s = 1) => ({ name: 'A tree', col: '#2e7d32', strokes: [`M${x - 4.5 * s} ${y} L${x - 4.5 * s} ${y - 18 * s} L${x + 4.5 * s} ${y - 18 * s} L${x + 4.5 * s} ${y} L${x - 4.5 * s} ${y}`, circlePath(x, y - 40 * s, 17 * s)],
      art: `<path d="M${x} ${y} L${x} ${y - 26 * s}" stroke="#795548" stroke-width="${8 * s}" stroke-linecap="round"/><circle cx="${x}" cy="${y - 40 * s}" r="${18 * s}" fill="#43a047"/><circle cx="${x - 6 * s}" cy="${y - 46 * s}" r="${2.5 * s}" fill="#e53935"/><circle cx="${x + 7 * s}" cy="${y - 36 * s}" r="${2.5 * s}" fill="#e53935"/>`, hide: [x, y] }),
    pine: (x, y, s = 1, snow = false) => ({ name: 'A pine tree', col: '#1b5e20', strokes: snow
        ? [`M${x - 16 * s} ${y - 8 * s} L${x - 8 * s} ${y - 30 * s} L${x + 8 * s} ${y - 30 * s} L${x + 16 * s} ${y - 8 * s} L${x - 16 * s} ${y - 8 * s}`,
           `M${x - 6.9 * s} ${y - 33 * s} L${x} ${y - 52 * s} L${x + 6.9 * s} ${y - 33 * s} L${x - 6.9 * s} ${y - 33 * s}`]
        : [`M${x - 16 * s} ${y - 8 * s} L${x} ${y - 52 * s} L${x + 16 * s} ${y - 8 * s} L${x - 16 * s} ${y - 8 * s}`],
      art: `<path d="M${x} ${y} L${x} ${y - 10 * s}" stroke="#5d4037" stroke-width="${6 * s}"/><path d="M${x - 17 * s} ${y - 8 * s} L${x} ${y - 53 * s} L${x + 17 * s} ${y - 8 * s} Z" fill="#2e7d32"/>${snow ? `<path d="M${x - 8 * s} ${y - 31 * s} L${x} ${y - 53 * s} L${x + 8 * s} ${y - 31 * s} Z" fill="#fafafa" stroke="#b0bec5" stroke-width="1"/>` : ''}`, hide: [x, y] }),
    bush: (x, y, s = 1) => ({ name: 'A bush', col: '#33691e', strokes: [`M${x - 18 * s} ${y} C${x - 22 * s} ${y - 14 * s} ${x - 8 * s} ${y - 20 * s} ${x - 2 * s} ${y - 14 * s} C${x + 4 * s} ${y - 22 * s} ${x + 20 * s} ${y - 16 * s} ${x + 18 * s} ${y} L${x - 18 * s} ${y}`],
      art: `<path d="M${x - 18 * s} ${y} C${x - 22 * s} ${y - 14 * s} ${x - 8 * s} ${y - 20 * s} ${x - 2 * s} ${y - 14 * s} C${x + 4 * s} ${y - 22 * s} ${x + 20 * s} ${y - 16 * s} ${x + 18 * s} ${y} Z" fill="#2e7d32"/>`, hide: [x, y] }),
    ball: (x, y, r = 7) => ({ name: 'A ball', col: '#e53935', strokes: [circlePath(x, y, r)], art: `<circle cx="${x}" cy="${y}" r="${r}" fill="#e53935"/><path d="M${x - r} ${y} Q${x} ${y - 4} ${x + r} ${y}" stroke="#fff" stroke-width="2" fill="none"/>` }),
    kite: (x, y) => ({ name: 'A kite', col: '#fb8c00', strokes: [`M${x} ${y - 14} L${x + 10} ${y} L${x} ${y + 16} L${x - 10} ${y} L${x} ${y - 14}`],
      art: `<path d="M${x} ${y + 16} C${x - 8} ${y + 26} ${x + 8} ${y + 34} ${x - 4} ${y + 46}" stroke="#757575" stroke-width="1.5" fill="none"/><path d="M${x} ${y - 14} L${x + 10} ${y} L${x} ${y + 16} L${x - 10} ${y} Z" fill="#fb8c00"/><path d="M${x} ${y - 14} L${x + 10} ${y} L${x} ${y} Z M${x - 10} ${y} L${x} ${y + 16} L${x} ${y} Z" fill="#e53935"/>` }),
    water: (y, col = '#29b6f6', name = 'The water') => ({ bg: true, name, col: '#0277bd', strokes: [`M0 ${y} C20 ${y - 8} 40 ${y - 8} 60 ${y} C80 ${y + 8} 100 ${y + 8} 120 ${y}`, `M120 ${y} C140 ${y - 8} 160 ${y - 8} 180 ${y} C200 ${y + 8} 220 ${y + 8} 240 ${y}`],
      art: `<path d="M0 ${y} C20 ${y - 8} 40 ${y - 8} 60 ${y} C80 ${y + 8} 100 ${y + 8} 120 ${y} C140 ${y - 8} 160 ${y - 8} 180 ${y} C200 ${y + 8} 220 ${y + 8} 240 ${y} L300 ${y} L300 230 L-60 230 L-60 ${y} Z" fill="${col}"/>` }),
    iceberg: (x, y) => ({ name: 'An iceberg', col: '#4fc3f7', strokes: [`M${x - 40} ${y} L${x - 26} ${y - 30} L${x - 10} ${y - 22} L${x + 4} ${y - 50} L${x + 24} ${y - 26} L${x + 40} ${y}`],
      art: `<path d="M${x - 40} ${y} L${x - 26} ${y - 30} L${x - 10} ${y - 22} L${x + 4} ${y - 50} L${x + 24} ${y - 26} L${x + 40} ${y} Z" fill="#e1f5fe"/><path d="M${x + 4} ${y - 50} L${x + 10} ${y} L${x + 40} ${y} L${x + 24} ${y - 26} Z" fill="#b3e5fc"/>` }),
    palm: (x, y) => ({ name: 'A palm tree', col: '#2e7d32', strokes: [`M${x} ${y} C${x + 2} ${y - 18} ${x + 9} ${y - 36} ${x + 6} ${y - 49}`, `M${x - 22} ${y - 46} C${x - 10} ${y - 62} ${x + 20} ${y - 64} ${x + 34} ${y - 46}`],
      art: `<path d="M${x} ${y} C${x + 2} ${y - 20} ${x + 10} ${y - 40} ${x + 6} ${y - 56}" stroke="#8d6e63" stroke-width="7" fill="none" stroke-linecap="round"/>` + [[-24, -44], [-16, -38], [34, -44], [26, -36], [6, -72]].map(([dx, dy]) => `<path d="M${x + 6} ${y - 56} Q${x + 6 + dx / 2} ${y - 56 + dy / 2 - 8} ${x + dx} ${y + dy}" stroke="#43a047" stroke-width="7" fill="none" stroke-linecap="round"/>`).join('') + `<circle cx="${x + 3}" cy="${y - 52}" r="3.5" fill="#6d4c41"/><circle cx="${x + 10}" cy="${y - 52}" r="3.5" fill="#6d4c41"/>`, hide: [x, y] }),
    seaweed: (x, y, h = 50) => ({ name: 'Seaweed', col: '#2e7d32', strokes: [`M${x} ${y} C${x - 10} ${y - h / 3} ${x + 10} ${y - h * 2 / 3} ${x} ${y - h}`],
      art: `<path d="M${x} ${y} C${x - 10} ${y - h / 3} ${x + 10} ${y - h * 2 / 3} ${x} ${y - h}" stroke="#43a047" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M${x + 8} ${y} C${x + 2} ${y - h / 4} ${x + 14} ${y - h / 2} ${x + 8} ${y - h * 0.7}" stroke="#66bb6a" stroke-width="5" fill="none" stroke-linecap="round"/>` }),
    rock: (x, y, s = 1, col = '#8d6e63') => ({ name: 'A rock', col: '#5d4037', strokes: [`M${x - 20 * s} ${y} C${x - 18 * s} ${y - 20 * s} ${x + 18 * s} ${y - 22 * s} ${x + 20 * s} ${y} L${x - 20 * s} ${y}`],
      art: `<path d="M${x - 20 * s} ${y} C${x - 18 * s} ${y - 20 * s} ${x + 18 * s} ${y - 22 * s} ${x + 20 * s} ${y} Z" fill="${col}"/>`, hide: [x, y] }),
    acacia: (x, y) => ({ name: 'A tree', col: '#33691e', strokes: [`M${x} ${y} L${x} ${y - 34}`, `M${x - 34} ${y - 40} C${x - 20} ${y - 52} ${x + 20} ${y - 52} ${x + 34} ${y - 40} L${x - 34} ${y - 40}`],
      art: `<path d="M${x} ${y} L${x} ${y - 36} M${x} ${y - 24} L${x - 12} ${y - 38} M${x} ${y - 24} L${x + 12} ${y - 38}" stroke="#6d4c41" stroke-width="5" stroke-linecap="round"/><path d="M${x - 34} ${y - 40} C${x - 20} ${y - 54} ${x + 20} ${y - 54} ${x + 34} ${y - 40} Z" fill="#689f38"/>`, hide: [x, y] }),
    leaf: (x, y, flip = 1) => ({ name: 'A big leaf', col: '#1b5e20', strokes: [`M${x} ${y} C${x + 10 * flip} ${y - 40} ${x + 40 * flip} ${y - 50} ${x + 56 * flip} ${y - 46} C${x + 50 * flip} ${y - 20} ${x + 30 * flip} ${y} ${x} ${y}`],
      art: `<path d="M${x} ${y} C${x + 10 * flip} ${y - 40} ${x + 40 * flip} ${y - 50} ${x + 56 * flip} ${y - 46} C${x + 50 * flip} ${y - 20} ${x + 30 * flip} ${y} ${x} ${y} Z" fill="#2e7d32"/><path d="M${x} ${y} L${x + 48 * flip} ${y - 40}" stroke="#81c784" stroke-width="2"/>`, hide: [x + 20 * flip, y] }),
    vine: (x) => ({ name: 'A vine', col: '#2e7d32', strokes: [`M${x} 0 C${x - 12} 20 ${x + 12} 40 ${x} 60 C${x - 10} 74 ${x + 8} 86 ${x} 96`],
      art: `<path d="M${x} 0 C${x - 12} 20 ${x + 12} 40 ${x} 60 C${x - 10} 74 ${x + 8} 86 ${x} 96" stroke="#388e3c" stroke-width="4" fill="none"/>` }),
    // a rainforest tree: a tall trunk and a wide, bumpy canopy
    jtree: (x, y) => ({ name: 'A jungle tree', col: '#1b5e20', strokes: [`M${x} ${y} C${x - 4} ${y - 26} ${x + 4} ${y - 44} ${x} ${y - 55}`, `M${x - 46} ${y - 62} C${x - 60} ${y - 84} ${x - 34} ${y - 104} ${x - 12} ${y - 96} C${x - 2} ${y - 114} ${x + 34} ${y - 110} ${x + 38} ${y - 92} C${x + 60} ${y - 88} ${x + 58} ${y - 62} ${x + 40} ${y - 60} L${x - 46} ${y - 62}`],
      art: `<path d="M${x} ${y} C${x - 4} ${y - 30} ${x + 4} ${y - 50} ${x} ${y - 64}" stroke="#5d4037" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M${x - 46} ${y - 62} C${x - 60} ${y - 84} ${x - 34} ${y - 104} ${x - 12} ${y - 96} C${x - 2} ${y - 114} ${x + 34} ${y - 110} ${x + 38} ${y - 92} C${x + 60} ${y - 88} ${x + 58} ${y - 62} ${x + 40} ${y - 60} Z" fill="#2e7d32"/><circle cx="${x - 20}" cy="${y - 80}" r="9" fill="#388e3c"/><circle cx="${x + 18}" cy="${y - 88}" r="10" fill="#388e3c"/>`, hide: [x, y] }),
    // a fern: fronds curving out from one spot (their lines get little leaflets when they colour in)
    fern: (x, y, s = 1) => ({ name: 'A fern', col: '#2e7d32', strokes: [`M${x} ${y} C${x - 8 * s} ${y - 22 * s} ${x - 24 * s} ${y - 30 * s} ${x - 38 * s} ${y - 26 * s}`, `M${x} ${y} C${x + 8 * s} ${y - 22 * s} ${x + 24 * s} ${y - 30 * s} ${x + 38 * s} ${y - 26 * s}`],
      art: [`M${x} ${y} C${x - 8 * s} ${y - 22 * s} ${x - 24 * s} ${y - 30 * s} ${x - 38 * s} ${y - 26 * s}`, `M${x} ${y} C${x + 8 * s} ${y - 22 * s} ${x + 24 * s} ${y - 30 * s} ${x + 38 * s} ${y - 26 * s}`, `M${x} ${y} C${x - 2 * s} ${y - 24 * s} ${x + 2 * s} ${y - 40 * s} ${x + 6 * s} ${y - 48 * s}`].map(d => `<path d="${d}" stroke="#1b5e20" stroke-width="2" fill="none"/><path d="${d}" stroke="#2e7d32" stroke-width="10" stroke-dasharray="2.5 2" fill="none"/>`).join(''), hide: [x, y] }),
    // a banana plant: a stem and two big leaves
    banana: (x, y) => ({ name: 'A banana plant', col: '#1b5e20', strokes: [`M${x} ${y} C${x + 2} ${y - 20} ${x - 2} ${y - 40} ${x} ${y - 54}`, `M${x} ${y - 52} C${x - 14} ${y - 72} ${x - 40} ${y - 70} ${x - 50} ${y - 52} C${x - 34} ${y - 56} ${x - 16} ${y - 50} ${x} ${y - 52}`, `M${x} ${y - 52} C${x + 14} ${y - 72} ${x + 40} ${y - 70} ${x + 50} ${y - 52} C${x + 34} ${y - 56} ${x + 16} ${y - 50} ${x} ${y - 52}`],
      art: `<path d="M${x} ${y} C${x + 2} ${y - 20} ${x - 2} ${y - 40} ${x} ${y - 54}" stroke="#558b2f" stroke-width="6" fill="none"/><path d="M${x} ${y - 52} C${x - 14} ${y - 72} ${x - 40} ${y - 70} ${x - 50} ${y - 52} C${x - 34} ${y - 56} ${x - 16} ${y - 50} ${x} ${y - 52} Z M${x} ${y - 52} C${x + 14} ${y - 72} ${x + 40} ${y - 70} ${x + 50} ${y - 52} C${x + 34} ${y - 56} ${x + 16} ${y - 50} ${x} ${y - 52} Z" fill="#43a047"/><path d="M${x + 3} ${y - 36} C${x + 12} ${y - 34} ${x + 16} ${y - 26} ${x + 14} ${y - 18}" stroke="#fdd835" stroke-width="5" fill="none" stroke-linecap="round"/>`, hide: [x, y] }),
    flower: (x, y, col = '#ec407a') => ({ name: 'A flower', col: '#43a047', strokes: [`M${x} ${y} L${x} ${y - 20}`, circlePath(x, y - 26, 6)],
      art: `<path d="M${x} ${y} L${x} ${y - 20}" stroke="#43a047" stroke-width="3"/><circle cx="${x}" cy="${y - 26}" r="6" fill="${col}"/><circle cx="${x}" cy="${y - 26}" r="2.2" fill="#fff59d"/>` }),
    sunflower: (x, y) => ({ name: 'A sunflower', col: '#43a047', strokes: [`M${x} ${y} L${x} ${y - 40}`, circlePath(x, y - 50, 10)],
      art: `<path d="M${x} ${y} L${x} ${y - 40}" stroke="#43a047" stroke-width="4"/>` + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<ellipse cx="${f(x + Math.cos(a) * 12)}" cy="${f(y - 50 + Math.sin(a) * 12)}" rx="5" ry="2.8" fill="#fdd835" transform="rotate(${i * 30} ${f(x + Math.cos(a) * 12)} ${f(y - 50 + Math.sin(a) * 12)})"/>`; }).join('') + `<circle cx="${x}" cy="${y - 50}" r="8" fill="#6d4c41"/>`, hide: [x, y] }),
    mountains: (snow = true) => ({ bg: true, name: 'The mountains', col: '#546e7a', strokes: ['M0 110 L50 40 L90 84', 'M90 84 L140 26 L190 78 L240 46'],
      art: `<path d="M0 110 L50 40 L90 84 L140 26 L190 78 L240 46 L300 46 L300 230 L-60 230 L-60 110 Z" fill="#78909c"/>${snow ? '<path d="M38 57 L50 40 L62 57 L56 53 L50 58 L44 53 Z M126 46 L140 26 L154 46 L147 42 L140 48 L133 42 Z M228 54 L240 46 L240 58 Z" fill="#fff"/>' : ''}` }),
    moon: (cx, cy) => ({ name: 'The moon', col: '#fdd835', strokes: [`M${cx + 6} ${cy - 16} C${cx - 14} ${cy - 14} ${cx - 18} ${cy + 10} ${cx + 6} ${cy + 16} C${cx - 4} ${cy + 8} ${cx - 4} ${cy - 8} ${cx + 6} ${cy - 16}`],
      art: `<path d="M${cx + 6} ${cy - 16} C${cx - 14} ${cy - 14} ${cx - 18} ${cy + 10} ${cx + 6} ${cy + 16} C${cx - 4} ${cy + 8} ${cx - 4} ${cy - 8} ${cx + 6} ${cy - 16} Z" fill="#fff176"/>` }),
    fence: (y) => ({ bg: true, name: 'A fence', col: '#8d6e63', strokes: [`M0 ${y} L120 ${y}`, `M120 ${y} L240 ${y}`],
      art: `<path d="M0 ${y} L240 ${y} M0 ${y + 10} L240 ${y + 10}" stroke="#a1887f" stroke-width="4"/>` }),
    posts: (y, xs = [20, 60, 100, 140]) => ({ name: 'The fence posts', col: '#8d6e63', strokes: xs.map(x => `M${x} ${y - 8} L${x} ${y + 18}`),
      art: xs.map(x => `<path d="M${x} ${y - 8} L${x} ${y + 18}" stroke="#8d6e63" stroke-width="5" stroke-linecap="round"/>`).join('') }),
    /* added 9 Dec, now the big background lines come already drawn */
    bird: (x, y, s = 1) => ({ name: 'A bird', col: '#37474f', strokes: [`M${x - 9 * s} ${y} Q${x - 4.5 * s} ${y - 7 * s} ${x} ${y} Q${x + 4.5 * s} ${y - 7 * s} ${x + 9 * s} ${y}`],
      art: `<path d="M${x - 9 * s} ${y} Q${x - 4.5 * s} ${y - 7 * s} ${x} ${y} Q${x + 4.5 * s} ${y - 7 * s} ${x + 9 * s} ${y}" stroke="#37474f" stroke-width="2.5" fill="none" stroke-linecap="round"/>` }),
    house: (x, y, col = '#fff3e0', roof = '#e53935') => ({ name: 'A house', col: '#8d6e63', strokes: [`M${x - 18} ${y} L${x - 18} ${y - 24} L${x + 18} ${y - 24} L${x + 18} ${y} L${x - 18} ${y}`, `M${x - 23} ${y - 27} L${x} ${y - 45} L${x + 23} ${y - 27} L${x - 23} ${y - 27}`],
      art: `<path d="M${x - 18} ${y} L${x - 18} ${y - 24} L${x + 18} ${y - 24} L${x + 18} ${y} Z" fill="${col}"/><path d="M${x - 23} ${y - 26} L${x} ${y - 45} L${x + 23} ${y - 26} Z" fill="${roof}"/><rect x="${x - 4}" y="${y - 13}" width="8" height="13" fill="#8d6e63"/><rect class="win" x="${x + 7}" y="${y - 19}" width="7" height="7" fill="#90caf9"/>` }),
    boat: (x, y) => ({ name: 'A boat', col: '#5d4037', strokes: [`M${x - 22} ${y - 10} L${x + 22} ${y - 10} L${x + 14} ${y} L${x - 14} ${y} L${x - 22} ${y - 10}`, `M${x + 3} ${y - 15} L${x + 3} ${y - 44} L${x + 21} ${y - 15} L${x + 3} ${y - 15}`],
      art: `<path d="M${x - 22} ${y - 10} L${x + 22} ${y - 10} L${x + 14} ${y} L${x - 14} ${y} Z" fill="#8d6e63"/><path d="M${x - 1} ${y - 10} L${x - 1} ${y - 46}" stroke="#5d4037" stroke-width="2"/><path d="M${x + 3} ${y - 15} L${x + 3} ${y - 44} L${x + 21} ${y - 15} Z" fill="#fafafa"/>` }),
    fish: (x, y, col = '#ff7043', fl = 1) => ({ name: 'A fish', col, strokes: [`M${x - 12 * fl} ${y} C${x - 6 * fl} ${y - 9} ${x + 8 * fl} ${y - 9} ${x + 13 * fl} ${y} C${x + 8 * fl} ${y + 9} ${x - 6 * fl} ${y + 9} ${x - 12 * fl} ${y}`, `M${x - 12 * fl} ${y} L${x - 21 * fl} ${y - 7} L${x - 21 * fl} ${y + 7} L${x - 12 * fl} ${y}`],
      art: `<path d="M${x - 12 * fl} ${y} C${x - 6 * fl} ${y - 9} ${x + 8 * fl} ${y - 9} ${x + 13 * fl} ${y} C${x + 8 * fl} ${y + 9} ${x - 6 * fl} ${y + 9} ${x - 12 * fl} ${y} Z M${x - 12 * fl} ${y} L${x - 21 * fl} ${y - 7} L${x - 21 * fl} ${y + 7} Z" fill="${col}"/><circle cx="${x + 6 * fl}" cy="${y - 2}" r="1.8" fill="#212121"/>` }),
    starfish: (x, y) => ({ name: 'A starfish', col: '#e64a19', strokes: [poly(starPts(x, y, 10, 4.5))], art: `<path d="${poly(starPts(x, y, 10, 4.5))}" fill="#ff8a65"/>` }),
    umbrella: (x, y) => ({ name: 'A beach umbrella', col: '#c62828', strokes: [`M${x} ${y} L${x} ${y - 32}`, `M${x - 24} ${y - 30} C${x - 20} ${y - 50} ${x + 20} ${y - 50} ${x + 24} ${y - 30} L${x - 24} ${y - 30}`],
      art: `<path d="M${x} ${y} L${x} ${y - 32}" stroke="#6d4c41" stroke-width="3"/><path d="M${x - 24} ${y - 30} C${x - 20} ${y - 50} ${x + 20} ${y - 50} ${x + 24} ${y - 30} Z" fill="#e53935"/><path d="M${x - 8} ${y - 30} C${x - 7} ${y - 40} ${x - 3} ${y - 44} ${x} ${y - 45} C${x + 3} ${y - 44} ${x + 7} ${y - 40} ${x + 8} ${y - 30} Z" fill="#fafafa"/>` }),
    bucket: (x, y) => ({ name: 'A bucket', col: '#f9a825', strokes: [`M${x - 9} ${y - 15} L${x + 9} ${y - 15} L${x + 6} ${y} L${x - 6} ${y} L${x - 9} ${y - 15}`],
      art: `<path d="M${x - 9} ${y - 15} L${x + 9} ${y - 15} L${x + 6} ${y} L${x - 6} ${y} Z" fill="#fdd835"/><path d="M${x - 9} ${y - 15} C${x - 8} ${y - 26} ${x + 8} ${y - 26} ${x + 9} ${y - 15}" stroke="#757575" stroke-width="1.5" fill="none"/>` }),
    mushroom: (x, y, col = '#e53935') => ({ name: 'A mushroom', col: '#b71c1c', strokes: [`M${x} ${y} L${x} ${y - 9}`, `M${x - 11} ${y - 8} C${x - 11} ${y - 21} ${x + 11} ${y - 21} ${x + 11} ${y - 8} L${x - 11} ${y - 8}`],
      art: `<path d="M${x} ${y} L${x} ${y - 9}" stroke="#efebe9" stroke-width="6"/><path d="M${x - 11} ${y - 8} C${x - 11} ${y - 21} ${x + 11} ${y - 21} ${x + 11} ${y - 8} Z" fill="${col}"/><circle cx="${x - 4}" cy="${y - 13}" r="1.8" fill="#fff"/><circle cx="${x + 4}" cy="${y - 15}" r="1.5" fill="#fff"/>` }),
    snowman: (x, y) => ({ name: 'A snowman', col: '#455a64', strokes: [circlePath(x, y - 11, 11), circlePath(x, y - 29, 7)],
      art: `<circle cx="${x}" cy="${y - 11}" r="11" fill="#fafafa" stroke="#90a4ae" stroke-width="1"/><circle cx="${x}" cy="${y - 29}" r="7" fill="#fafafa" stroke="#90a4ae" stroke-width="1"/><circle cx="${x - 2.5}" cy="${y - 31}" r="1.2" fill="#212121"/><circle cx="${x + 2.5}" cy="${y - 31}" r="1.2" fill="#212121"/><path d="M${x} ${y - 28} L${x + 7} ${y - 27} L${x} ${y - 26} Z" fill="#fb8c00"/><path d="M${x - 9} ${y - 13} L${x - 18} ${y - 20} M${x + 9} ${y - 13} L${x + 18} ${y - 20}" stroke="#6d4c41" stroke-width="2"/>` }),
    bubbles: (x, y) => ({ name: 'Bubbles', col: '#b3e5fc', strokes: [circlePath(x, y, 4), circlePath(x + 6, y - 12, 3), circlePath(x - 1, y - 22, 2.5)],
      art: [[x, y, 4], [x + 6, y - 12, 3], [x - 1, y - 22, 2.5]].map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="rgba(225,245,254,.35)" stroke="#e1f5fe" stroke-width="1.5"/>`).join('') }),
    barn: (x, y) => ({ name: 'A barn', col: '#b71c1c', strokes: [`M${x - 24} ${y} L${x - 24} ${y - 30} L${x} ${y - 50} L${x + 24} ${y - 30} L${x + 24} ${y}`],
      art: `<path d="M${x - 24} ${y} L${x - 24} ${y - 30} L${x} ${y - 50} L${x + 24} ${y - 30} L${x + 24} ${y} Z" fill="#c62828"/><path d="M${x - 28} ${y - 28} L${x} ${y - 52} L${x + 28} ${y - 28}" stroke="#eceff1" stroke-width="4" fill="none"/><rect x="${x - 10}" y="${y - 22}" width="20" height="22" fill="#eceff1"/><path d="M${x - 10} ${y - 22} L${x + 10} ${y} M${x + 10} ${y - 22} L${x - 10} ${y}" stroke="#c62828" stroke-width="2.5"/>`, hide: [x, y] }),
    reeds: (x, y) => ({ name: 'Reeds', col: '#558b2f', strokes: [`M${x} ${y} L${x - 4} ${y - 40}`, `M${x + 10} ${y} L${x + 14} ${y - 34}`],
      art: `<path d="M${x} ${y} L${x - 4} ${y - 40} M${x + 10} ${y} L${x + 14} ${y - 34} M${x + 5} ${y} L${x + 5} ${y - 28}" stroke="#33691e" stroke-width="3.5" stroke-linecap="round"/><rect x="${x - 7}" y="${y - 46}" width="6" height="14" rx="3" fill="#6d4c41"/><rect x="${x + 11}" y="${y - 40}" width="6" height="12" rx="3" fill="#6d4c41"/>`, hide: [x, y] }),
    lily: (x, y) => ({ name: 'A lily pad', col: '#2e7d32', strokes: [`M${x + 14} ${y - 2} C${x + 12} ${y + 8} ${x - 14} ${y + 8} ${x - 14} ${y} C${x - 14} ${y - 8} ${x + 10} ${y - 10} ${x + 14} ${y - 2}`],
      art: `<path d="M${x} ${y} L${x + 14} ${y - 2} C${x + 12} ${y + 8} ${x - 14} ${y + 8} ${x - 14} ${y} C${x - 14} ${y - 8} ${x + 10} ${y - 10} ${x + 14} ${y - 4} Z" fill="#43a047"/><circle cx="${x - 4}" cy="${y - 3}" r="4" fill="#f48fb1"/>` }),
    puddle: (x, y) => ({ name: 'A puddle', col: '#0277bd', strokes: [`M${x - 26} ${y} C${x - 26} ${y - 8} ${x + 26} ${y - 8} ${x + 26} ${y} C${x + 26} ${y + 8} ${x - 26} ${y + 8} ${x - 26} ${y}`],
      art: `<ellipse cx="${x}" cy="${y}" rx="26" ry="7" fill="#4fc3f7"/>` }),
    dune: (y) => ({ bg: true, name: 'The sand', col: '#e65100', strokes: [`M0 ${y} C50 ${y - 18} 90 ${y - 18} 130 ${y - 4}`, `M130 ${y - 4} C170 ${y + 8} 200 ${y - 14} 240 ${y - 8}`],
      art: `<path d="M0 ${y} C50 ${y - 18} 90 ${y - 18} 130 ${y - 4} C170 ${y + 8} 200 ${y - 14} 240 ${y - 8} L300 ${y - 8} L300 230 L-60 230 L-60 ${y} Z" fill="#e57c3a"/>` }),
    star: (x, y, r = 5) => ({ name: 'A star', col: '#fdd835', strokes: [poly(starPts(x, y, r * 2, r))], art: `<path d="${poly(starPts(x, y, r * 2, r))}" fill="#fff59d"/>` }),
    cactus: (x, y) => ({ name: 'A cactus', col: '#1b5e20', strokes: [`M${x} ${y} L${x} ${y - 40}`, `M${x - 14} ${y - 30} L${x - 14} ${y - 18} L${x} ${y - 18}`],
      art: `<path d="M${x} ${y} L${x} ${y - 40} M${x - 14} ${y - 32} L${x - 14} ${y - 18} L${x} ${y - 18} M${x + 12} ${y - 26} L${x + 12} ${y - 14} L${x} ${y - 14}" stroke="#388e3c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, hide: [x, y] }),
  };
  /* levels 2 and 3 draw every line in the picture, not just the main shapes: these are the extra lines for each
     part, as [path, colour, what it says first]. extra: art that goes with a line that's only drawn then */
  const ray = (cx, cy, r, i) => { const a = i * Math.PI / 4; return `M${f(cx + Math.cos(a) * (r + 5))} ${f(cy + Math.sin(a) * (r + 5))} L${f(cx + Math.cos(a) * (r + 15))} ${f(cy + Math.sin(a) * (r + 15))}`; };
  const dotC = (x, y, r = 2.6) => circlePath(f(x), f(y), r);
  const wave = y => `M0 ${y} C20 ${y - 6} 40 ${y - 6} 60 ${y} C80 ${y + 6} 100 ${y + 6} 120 ${y} C140 ${y - 6} 160 ${y - 6} 180 ${y} C200 ${y + 6} 220 ${y + 6} 240 ${y}`;
  const MORE = {
    sun: (cx, cy, r = 14) => Array.from({ length: 8 }, (_, i) => [ray(cx, cy, r, i), '#ffb300', i ? null : "The sun's rays"]),
    rainbow: (cx, cy, r) => [[`M${cx - r + 27} ${cy} A${r - 27} ${r - 27} 0 0 1 ${cx + r - 27} ${cy}`, '#8e24aa', 'The inside of the rainbow']],
    tree: (x, y, s = 1) => [[dotC(x - 6 * s, y - 46 * s, 2.5 * s), '#e53935', 'The apples'], [dotC(x + 7 * s, y - 36 * s, 2.5 * s), '#e53935']],
    pine: (x, y, s = 1) => [[`M${x - 3 * s} ${y} L${x - 3 * s} ${y - 5 * s} L${x + 3 * s} ${y - 5 * s} L${x + 3 * s} ${y} L${x - 3 * s} ${y}`, '#5d4037', 'The trunk']],
    ball: (x, y, r = 7) => [[`M${x - r} ${y} Q${x} ${y - 4} ${x + r} ${y}`, '#c62828', 'The stripe']],
    kite: (x, y) => [[`M${x} ${y - 14} L${x} ${y + 16}`, '#e53935', 'Across the kite'], [`M${x - 10} ${y} L${x + 10} ${y}`, '#e53935'], [`M${x} ${y + 16} C${x - 8} ${y + 26} ${x + 8} ${y + 34} ${x - 4} ${y + 46}`, '#757575', 'The tail']],
    water: y => { const w = wave(y + 16), k = w.indexOf(' C140'); return [[w.slice(0, k), '#81d4fa', 'A wave'], [`M120 ${y + 16}` + w.slice(k), '#81d4fa']]; },
    iceberg: (x, y) => [[`M${x + 4} ${y - 50} L${x + 10} ${y}`, '#4fc3f7', 'The side of the iceberg']],
    palm: (x, y) => [[-16, -38], [26, -36], [6, -72]].map(([dx, dy], i) => [`M${x + 6} ${y - 56} Q${x + 6 + dx / 2} ${y - 56 + dy / 2 - 8} ${x + dx} ${y + dy}`, '#2e7d32', i ? null : 'More leaves']),
    seaweed: (x, y, h = 50) => [[`M${x + 8} ${y} C${x + 2} ${y - h / 4} ${x + 14} ${y - h / 2} ${x + 8} ${y - h * 0.7}`, '#66bb6a', 'More seaweed']],
    acacia: (x, y) => [[`M${x} ${y - 24} L${x - 12} ${y - 38}`, '#6d4c41', 'The branches'], [`M${x} ${y - 24} L${x + 12} ${y - 38}`, '#6d4c41']],
    leaf: (x, y, flip = 1) => [[`M${x} ${y} L${x + 48 * flip} ${y - 40}`, '#81c784', 'The middle of the leaf']],
    jtree: (x, y) => [[`M${x - 3} ${y} C${x - 10} ${y - 4} ${x - 18} ${y} ${x - 22} ${y + 4}`, '#5d4037', 'The roots'], [`M${x + 3} ${y} C${x + 10} ${y - 4} ${x + 18} ${y} ${x + 22} ${y + 4}`, '#5d4037'], [`M${x} ${y - 40} L${x + 20} ${y - 58}`, '#5d4037', 'A branch']],
    fern: (x, y, s = 1) => [[`M${x} ${y} C${x - 2 * s} ${y - 24 * s} ${x + 2 * s} ${y - 40 * s} ${x + 6 * s} ${y - 48 * s}`, '#2e7d32', 'The middle frond'], [`M${x} ${y} C${x - 14 * s} ${y - 8 * s} ${x - 26 * s} ${y - 10 * s} ${x - 34 * s} ${y - 6 * s}`, '#2e7d32', 'The low fronds'], [`M${x} ${y} C${x + 14 * s} ${y - 8 * s} ${x + 26 * s} ${y - 10 * s} ${x + 34 * s} ${y - 6 * s}`, '#2e7d32']],
    banana: (x, y) => [[`M${x} ${y - 52} C${x - 16} ${y - 64} ${x - 34} ${y - 62} ${x - 48} ${y - 53}`, '#a5d6a7', 'The middle of the leaves'], [`M${x} ${y - 52} C${x + 16} ${y - 64} ${x + 34} ${y - 62} ${x + 48} ${y - 53}`, '#a5d6a7'], [`M${x + 3} ${y - 36} C${x + 12} ${y - 34} ${x + 16} ${y - 26} ${x + 14} ${y - 18}`, '#fdd835', 'The bananas']],
    flower: (x, y) => [[`M${x} ${y - 8} C${x + 8} ${y - 14} ${x + 12} ${y - 10} ${x + 10} ${y - 6}`, '#2e7d32', 'A leaf']],
    sunflower: (x, y) => [[circlePath(x, y - 50, 4), '#4e342e', 'The middle'], [`M${x} ${y - 18} C${x + 10} ${y - 26} ${x + 16} ${y - 22} ${x + 14} ${y - 16}`, '#2e7d32', 'A leaf']],
    mountains: (snow = true) => snow ? [['M38 57 L44 53 L50 58 L56 53 L62 57', '#90a4ae', 'The snow'], ['M126 46 L133 42 L140 48 L147 42 L154 46', '#90a4ae']] : [],
    fence: y => [[`M0 ${y + 10} L120 ${y + 10}`, '#8d6e63', 'The bottom rail'], [`M120 ${y + 10} L240 ${y + 10}`, '#8d6e63'], ...Array.from({ length: 6 }, (_, i) => [`M${20 + i * 40} ${y - 8} L${20 + i * 40} ${y + 18}`, '#8d6e63', i ? null : 'The posts'])],
    barn: (x, y) => [[`M${x - 10} ${y} L${x - 10} ${y - 22} L${x + 10} ${y - 22} L${x + 10} ${y}`, '#eceff1', 'The door'], [`M${x - 10} ${y - 22} L${x + 10} ${y}`, '#eceff1'], [`M${x + 10} ${y - 22} L${x - 10} ${y}`, '#eceff1']],
    reeds: (x, y) => [[`M${x + 5} ${y} L${x + 5} ${y - 28}`, '#558b2f', 'Another reed'], [`M${x - 4} ${y - 45} L${x - 4} ${y - 33}`, '#6d4c41', 'The tops'], [`M${x + 14} ${y - 39} L${x + 14} ${y - 29}`, '#6d4c41']],
    lily: (x, y) => [[dotC(x - 4, y - 3, 4), '#f48fb1', 'A flower']],
    cactus: (x, y) => [[`M${x + 12} ${y - 26} L${x + 12} ${y - 14} L${x} ${y - 14}`, '#1b5e20', 'Another arm']],
    house: (x, y) => [[`M${x - 4} ${y} L${x - 4} ${y - 13} L${x + 4} ${y - 13} L${x + 4} ${y}`, '#6d4c41', 'The door'], [`M${x + 7} ${y - 19} L${x + 14} ${y - 19} L${x + 14} ${y - 12} L${x + 7} ${y - 12} L${x + 7} ${y - 19}`, '#1e88e5', 'The window']],
    boat: (x, y) => [[`M${x - 1} ${y - 13} L${x - 1} ${y - 46}`, '#5d4037', 'The mast']],
    snowman: (x, y) => [[`M${x - 9} ${y - 13} L${x - 18} ${y - 20}`, '#6d4c41', 'The arms'], [`M${x + 9} ${y - 13} L${x + 18} ${y - 20}`, '#6d4c41']],
  };
  const EXTRA = { water: y => `<path d="${wave(y + 16)}" stroke="#81d4fa" stroke-width="2.5" fill="none"/>` };
  /* how each main line looks when they draw it, and how it colours in: col and w (their line), fill (close it and
     fill), down (fill everything below it), rainbow (the six bands along their arc). Extra lines use the 4th item. */
  const L = (col, w = 3, more = {}) => ({ col, w, ...more });
  const STYLE = {
    hills: (y = 100, col = '#66bb6a', dark = '#43a047') => [L(dark, 3, { down: col, span: [-60, 106] }), L(dark, 3, { down: col, span: [102, 300], say: 'The other hill' })],
    ground: (y, col, name, edge = col) => [L(edge, 3, { down: col, span: [-60, 122] }), L(edge, 3, { down: col, span: [118, 300], say: 'And the rest' })],
    sun: () => [L('#ffb300', 3, { fill: '#fdd835' })],
    cloud: (x, y, s = 1, col = '#eceff1') => [L('#90a4ae', 2.5, { fill: col })],
    rainbow: (cx, cy, r) => [L('#e53935', 5.8, { rainbow: [cx, cy, r] })],
    tree: (x, y, s = 1) => [L('#4e342e', 2.5, { fill: '#795548', say: 'The trunk' }), L('#2e7d32', 2.5, { fill: '#43a047' })],
    pine: (x, y, s = 1, snow = false) => snow ? [L('#1b5e20', 2.5, { fill: '#2e7d32' }), L('#90a4ae', 2.5, { fill: '#fafafa', say: 'The snow' })] : [L('#1b5e20', 2.5, { fill: '#2e7d32' })],
    bush: () => [L('#1b5e20', 2.5, { fill: '#2e7d32' })],
    ball: () => [L('#c62828', 2.5, { fill: '#e53935' })],
    kite: () => [L('#e65100', 2.5, { fill: '#fb8c00' })],
    water: (y, col = '#29b6f6') => [L('#0277bd', 3, { down: col, span: [-60, 122] }), L('#0277bd', 3, { down: col, span: [118, 300], say: 'And the rest' })],
    iceberg: () => [L('#4fc3f7', 2.5, { fill: '#e1f5fe' })],
    palm: () => [L('#8d6e63', 7), L('#43a047', 7)],
    seaweed: () => [L('#43a047', 7)],
    rock: (x, y, s = 1, col = '#8d6e63') => [L('#5d4037', 2.5, { fill: col })],
    acacia: () => [L('#6d4c41', 5), L('#33691e', 2.5, { fill: '#689f38' })],
    leaf: () => [L('#1b5e20', 2.5, { fill: '#2e7d32' })],
    vine: () => [L('#388e3c', 4)],
    jtree: () => [L('#5d4037', 9), L('#1b5e20', 2.5, { fill: '#2e7d32' })],
    fern: () => [L('#1b5e20', 3, { dash: '#2e7d32' }), L('#1b5e20', 3, { dash: '#2e7d32' })],
    banana: () => [L('#558b2f', 6), L('#1b5e20', 2.5, { fill: '#43a047' }), L('#1b5e20', 2.5, { fill: '#43a047' })],
    flower: (x, y, col = '#ec407a') => [L('#43a047', 3), L(col, 2, { fill: col })],
    sunflower: () => [L('#43a047', 4), L('#f9a825', 3, { fill: '#fdd835', petals: true })],
    mountains: () => [L('#546e7a', 3, { down: '#78909c', span: [-60, 92] }), L('#546e7a', 3, { down: '#78909c', span: [88, 300], say: 'More mountains' })],
    moon: () => [L('#fdd835', 2.5, { fill: '#fff176' })],
    fence: () => [L('#a1887f', 4), L('#a1887f', 4)],
    barn: () => [L('#b71c1c', 2.5, { fill: '#c62828' })],
    reeds: () => [L('#33691e', 3.5), L('#33691e', 3.5)],
    lily: () => [L('#2e7d32', 2.5, { fill: '#43a047' })],
    puddle: () => [L('#0277bd', 2.5, { fill: '#4fc3f7' })],
    dune: () => [L('#e65100', 3, { down: '#e57c3a', span: [-60, 132] }), L('#e65100', 3, { down: '#e57c3a', span: [128, 300], say: 'And the rest' })],
    star: () => [L('#fdd835', 2.5, { fill: '#fff59d' })],
    cactus: () => [L('#388e3c', 8), L('#388e3c', 8)],
    posts: (y, xs = [20, 60, 100, 140]) => xs.map(() => L('#8d6e63', 5)),
    bird: () => [L('#37474f', 2.5)],
    house: (x, y, col = '#fff3e0', roof = '#e53935') => [L('#8d6e63', 2.5, { fill: col }), L('#b71c1c', 2.5, { fill: roof })],
    boat: () => [L('#5d4037', 2.5, { fill: '#8d6e63' }), L('#90a4ae', 2.5, { fill: '#fafafa' })],
    fish: (x, y, col = '#ff7043') => [L(col, 2.5, { fill: col }), L(col, 2.5, { fill: col })],
    starfish: () => [L('#e64a19', 2.5, { fill: '#ff8a65' })],
    umbrella: () => [L('#6d4c41', 3), L('#c62828', 2.5, { fill: '#e53935' })],
    bucket: () => [L('#f9a825', 2.5, { fill: '#fdd835' })],
    mushroom: (x, y, col = '#e53935') => [L('#d7ccc8', 6), L('#b71c1c', 2.5, { fill: col })],
    snowman: () => [L('#455a64', 2.5, { fill: '#fafafa' }), L('#455a64', 2.5, { fill: '#fafafa' })],
    bubbles: () => [L('#e1f5fe', 1.5), L('#e1f5fe', 1.5), L('#e1f5fe', 1.5)],
  };
  // extra lines' looks, by part (the rest are a plain line in their colour)
  const MORE_STYLE = {
    sun: () => L('#ffb300', 3.5), rainbow: () => L('#8e24aa', 5.8), tree: (x, y, s = 1) => L('#e53935', 2, { fill: '#e53935' }),
    pine: (x, y, s = 1) => null, bush: () => L('#33691e', 2.5), ball: () => L('#fff', 2.5), water: () => L('#81d4fa', 2.5),
    iceberg: () => L('#81d4fa', 2.5), palm: () => L('#43a047', 7), seaweed: () => L('#66bb6a', 5), rock: () => L('#5d4037', 2.5),
    acacia: () => L('#6d4c41', 5), leaf: () => L('#81c784', 2), jtree: () => L('#5d4037', 4), fern: () => L('#1b5e20', 3, { dash: '#2e7d32' }), banana: (x, y) => null, flower: () => L('#2e7d32', 3), sunflower: () => null, mountains: () => L('#fff', 3.5),
    fence: () => L('#8d6e63', 5), house: () => L('#6d4c41', 2.5), boat: () => L('#5d4037', 2), snowman: () => L('#6d4c41', 2), barn: () => L('#eceff1', 2.5), reeds: () => null, lily: () => L('#f48fb1', 2, { fill: '#f48fb1' }), cactus: () => L('#388e3c', 8),
  };
  const BANANA_MORE = [L('#a5d6a7', 1.5), L('#a5d6a7', 1.5), L('#fdd835', 5)], SUNFLOWER_MORE = [L('#4e342e', 2, { fill: '#6d4c41' }), L('#2e7d32', 3)];
  const PINE_MORE = [L('#4e342e', 2.5, { fill: '#795548' }), L('#fff', 4)], REEDS_MORE = [L('#33691e', 3.5), L('#6d4c41', 6), L('#6d4c41', 6)], KITE_MORE = [L('#e53935', 2), L('#e53935', 2), L('#757575', 1.5)];
  for (const k of Object.keys(P)) { const base = P[k]; P[k] = (...a) => {
    const p = base(...a); p.more = MORE[k] ? MORE[k](...a) : []; if (EXTRA[k]) p.art += EXTRA[k](...a);
    p.styles = STYLE[k] ? STYLE[k](...a) : p.strokes.map(() => L(p.col));
    p.more.forEach((m, i) => { m[3] = k === 'pine' ? PINE_MORE[i] : k === 'reeds' ? REEDS_MORE[i] : k === 'kite' ? KITE_MORE[i] : k === 'banana' ? BANANA_MORE[i] : k === 'sunflower' ? SUNFLOWER_MORE[i] : (MORE_STYLE[k] && MORE_STYLE[k](...a)) || L(m[1]); });
    return p;
  }; }
  /* sky: the colour behind it all once it's finished; ground: where the animals walk (or swim, for water);
     animals: letters that suit the place (capital or lower case at random) */
  /* bg parts (hills, ground, water, sand, mountains, fence rails) come already drawn, with the sky; the rest is drawn */
  const SCENES = [
    { id: 'meadow', name: 'a sunny meadow', sky: '#81d4fa', ground: 118, animals: ['R', 'B', 'D', 'C'],
      visitors: ['rabbit', 'butterfly', 'deer', 'sheep', 'bee', 'hedgehog'], feetAt: [126, 140],
      parts: [P.hills(100), P.sun(206, 28), P.cloud(64, 42, 0.9), P.bird(140, 28), P.tree(36, 124), P.house(112, 116), P.bush(176, 124), P.ball(150, 132), P.flower(214, 136, '#e53935')] },
    { id: 'rainbow', name: 'a rainbow after the rain', sky: '#b3e5fc', ground: 118, animals: ['R', 'Q', 'C'],
      visitors: ['frog', 'snail', 'duck', 'butterfly', 'ladybird', 'rabbit'], feetAt: [126, 140],
      parts: [P.hills(104), P.rainbow(120, 96, 70), P.sun(30, 30), P.cloud(200, 34, 0.8), P.bird(84, 20), P.flower(40, 136, '#ab47bc'), P.flower(200, 136, '#e53935'), P.mushroom(124, 136)] },
    { id: 'rainy', name: 'a rainy day', sky: '#90a4ae', ground: 120, rain: true, animals: ['H', 'D', 'Q'],
      visitors: ['duck', 'frog', 'snail', 'worm', 'goose'], feetAt: [126, 142],
      parts: [P.hills(104), P.cloud(40, 50, 1.2, '#cfd8dc'), P.cloud(150, 48, 1.3, '#cfd8dc'), P.house(56, 122, '#ffe0b2', '#6d4c41'), P.tree(206, 124, 0.9), P.puddle(126, 132), P.mushroom(164, 136, '#8d6e63')] },
    { id: 'icysea', name: 'an icy sea', sky: '#b3e5fc', ground: 114, animals: ['P', 'N', 'W'],
      visitors: ['penguin', 'seal', 'polar bear', 'whale', 'fish'], feetAt: [122, 138], waterAt: [124, 140], ice: true,
      parts: [P.water(110, '#4fc3f7'), P.sun(212, 28, 12), P.cloud(30, 40, 0.9), P.iceberg(72, 110), P.iceberg(186, 112), P.bird(124, 30), P.fish(126, 134, '#4dd0e1')] },
    { id: 'beach', name: 'the beach', sky: '#80deea', ground: 124, animals: ['W', 'J', 'X', 'S'],
      visitors: ['crab', 'turtle', 'dolphin', 'seal', 'whale'], feetAt: [128, 142], waterAt: [105, 112], swimAcross: [92, 172],
      parts: [P.water(94, '#29b6f6', 'The sea'), P.ground(116, '#ffe082', 'The sand', '#f9a825'), P.sun(36, 30), P.cloud(122, 38, 0.8), P.boat(110, 98), P.palm(206, 132), P.umbrella(54, 140), P.bucket(132, 142), P.starfish(164, 134)] },
    { id: 'undersea', name: 'under the sea', sky: '#0277bd', ground: 128, animals: ['J', 'X', 'W', 'N'],
      visitors: ['octopus', 'fish', 'turtle', 'dolphin', 'jellyfish', 'shark', 'crab', 'whale'], feetAt: [138, 144], underwater: true,
      parts: [P.ground(132, '#ffe082', 'The sea floor', '#f9a825'), P.seaweed(30, 134, 56), P.rock(118, 134, 1.2, '#6d4c41'), P.seaweed(206, 134, 64), P.fish(80, 60, '#ff7043'), P.fish(170, 90, '#fdd835', -1), P.starfish(160, 138), P.bubbles(60, 110)] },
    { id: 'savanna', name: 'the savanna', sky: '#ffe0b2', ground: 120, animals: ['L', 'G', 'Z', 'E'],
      visitors: ['lion', 'zebra', 'giraffe', 'elephant', 'rhino', 'leopard'], feetAt: [126, 142],
      parts: [P.ground(112, '#d4b04c', 'The grass', '#9e7d1e'), P.sun(196, 36, 16), P.cloud(56, 40, 0.8, '#fff3e0'), P.bird(120, 30), P.acacia(70, 122), P.bush(168, 126, 0.8), P.rock(216, 130, 0.7, '#a1887f')] },
    { id: 'jungle', name: 'the jungle', sky: '#a5d6a7', ground: 122, animals: ['T', 'I', 'S'],
      visitors: ['tiger', 'monkey', 'parrot', 'snake', 'orangutan', 'gorilla'], feetAt: [126, 142],
      parts: [P.ground(112, '#558b2f', 'The ground', '#33691e'), P.jtree(150, 118), P.vine(28), P.banana(76, 126), P.fern(214, 128, 0.9), P.fern(26, 132, 0.8), P.flower(118, 136, '#e53935'), P.bird(70, 26)] },
    { id: 'outback', name: 'the outback', sky: '#ffcc80', ground: 120, animals: ['K', 'V'],
      visitors: ['kangaroo', 'lizard', 'camel', 'snake', 'parrot'], feetAt: [126, 142],
      parts: [P.dune(110), P.sun(52, 34, 16), P.bird(140, 30), P.rock(176, 122, 1.6, '#bf360c'), P.cactus(92, 124), P.cactus(226, 132), P.bush(132, 130, 0.7)] },
    { id: 'mountains', name: 'the snowy mountains', sky: '#bbdefb', ground: 124, animals: ['Y', 'M', 'G'],
      visitors: ['goat', 'eagle', 'deer', 'ram', 'fox'], feetAt: [128, 143],
      parts: [P.mountains(), P.ground(118, '#eceff1', 'The snow', '#90a4ae'), P.cloud(170, 30, 0.8), P.pine(40, 130, 1, true), P.pine(196, 130, 0.9, true), P.snowman(120, 136), P.pine(226, 136, 0.7, true)] },
    { id: 'night', name: 'a forest at night', sky: '#1a237e', ground: 122, animals: ['O', 'M', 'K'],
      visitors: ['owl', 'fox', 'hedgehog', 'bat', 'badger', 'mouse'], feetAt: [126, 142],
      parts: [P.ground(114, '#33691e', 'The ground', '#1b5e20'), P.moon(196, 34), P.star(110, 26), P.star(40, 44, 4), P.star(150, 56, 3.5), P.pine(40, 126), P.house(110, 124, '#5d4037', '#3e2723'), P.pine(176, 126, 0.8), P.mushroom(214, 136)] },
    { id: 'farm', name: 'the farm', sky: '#81d4fa', ground: 124, animals: ['D', 'C', 'Q', 'M'],
      visitors: ['cow', 'pig', 'sheep', 'horse', 'rooster', 'dog', 'duck', 'goat'], feetAt: [130, 143],
      parts: [P.hills(100), P.fence(116), P.sun(36, 28), P.cloud(110, 40, 0.9), P.barn(180, 112), P.posts(116, [12, 56, 132]), P.sunflower(96, 136), P.tree(226, 112, 0.6), P.flower(34, 138, '#e53935')] },
    { id: 'garden', name: 'a flower garden', sky: '#b3e5fc', ground: 122, animals: ['R', 'M', 'B', 'Q'],
      visitors: ['butterfly', 'bee', 'ladybird', 'snail', 'caterpillar', 'bird', 'squirrel'], feetAt: [126, 142],
      parts: [P.ground(112, '#66bb6a', 'The grass', '#2e7d32'), P.sun(206, 30), P.cloud(96, 38, 0.9), P.bird(150, 26), P.sunflower(36, 128), P.flower(82, 130, '#e53935'), P.flower(118, 130, '#ffb300'), P.bush(170, 128), P.flower(220, 132, '#ab47bc'), P.mushroom(140, 140)] },
    { id: 'pond', name: 'the pond', sky: '#b2ebf2', ground: 114, animals: ['A', 'F', 'H'],
      visitors: ['duck', 'frog', 'swan', 'turtle', 'fish', 'otter'], feetAt: [112, 117], waterAt: [129, 141],
      parts: [P.ground(104, '#66bb6a', 'The grass', '#2e7d32'), P.water(120, '#4fc3f7', 'The pond'), P.sun(206, 28, 12), P.cloud(60, 40, 0.9), P.tree(120, 108, 0.7), P.reeds(30, 120), P.lily(150, 132), P.lily(84, 140), P.reeds(210, 120), P.fish(190, 142, '#ff7043')] },
    { id: 'rainbowland', name: 'rainbow land', sky: '#f3e5f5', ground: 120, animals: ['U', 'F', 'R'],
      visitors: ['unicorn', 'dragon', 'butterfly', 'flamingo', 'peacock', 'rabbit'], feetAt: [126, 142],
      unicorn: true, parts: [P.hills(104, '#f8bbd0', '#ec407a'), P.rainbow(120, 100, 76), P.cloud(32, 36, 0.8), P.cloud(204, 28, 0.8), P.star(214, 84), P.star(20, 82, 4), P.flower(30, 136, '#ab47bc'), P.mushroom(120, 138, '#ec407a'), P.flower(210, 136, '#ffb300')] },
  ];

  /* more dot-to-dot pictures, of real things. l2 is the level 2 path (about 10 to 22 dots); level 1 is that path cut
     down to its 9 most important corners, level 3 is it with more dots along the lines. base(pts, fill, edge) fills
     the dots' own shape, so the finished picture is the shape they joined */
  const base = (pts, fill, edge = 'none', w = 3) => `<path d="M${pts.map(p => p.join(' ')).join(' L')} Z" fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const scallop = (cx, cy, r1, r2, n, a0 = 90) => Array.from({ length: n }, (_, i) => { const a = (a0 + i * 360 / n) * Math.PI / 180, r = i % 2 ? r2 : r1; return [f(cx + Math.cos(a) * r), f(cy + Math.sin(a) * r)]; });
  const MORE_OBJ = [];
  const add = (id, name, action, l2, art) => MORE_OBJ.push({ id, name, action, l2, art: typeof art === 'function' ? art(l2) : art });
  { const ring = scallop(70, 48, 20, 32, 16);
    add('sunflower', 'A sunflower', 'sway', [[70, 130], [70, 104], [50, 92], [48, 106], [70, 104], ...ring, [70, 68]],
      `<path d="M70 68 L70 130" stroke="#43a047" stroke-width="6"/><path d="M70 104 C58 88 44 92 48 106 C56 110 64 108 70 104 Z" fill="#66bb6a"/>${base(ring, '#fdd835', '#f9a825')}<circle cx="70" cy="48" r="16" fill="#6d4c41"/><circle cx="66" cy="44" r="2" fill="#4e342e"/><circle cx="74" cy="50" r="2" fill="#4e342e"/><circle cx="70" cy="40" r="2" fill="#4e342e"/>`); }
  add('tulip', 'A tulip', 'sway', [[70, 130], [70, 110], [46, 90], [52, 108], [70, 110], [70, 74], [50, 70], [44, 38], [57, 52], [70, 30], [83, 52], [96, 38], [90, 70], [70, 74]],
    p => `<path d="M70 74 L70 130" stroke="#43a047" stroke-width="5"/><path d="M70 110 C60 92 46 88 46 90 C46 100 52 108 70 110 Z" fill="#66bb6a"/>${base(p.slice(5), '#e53935', '#c62828')}<path d="M70 30 L64 66" stroke="#ef9a9a" stroke-width="2.5"/>`);
  add('cactus', 'A cactus', 'wobble', [[56, 126], [56, 84], [36, 84], [36, 58], [44, 58], [44, 74], [56, 74], [56, 34], [62, 24], [78, 24], [84, 34], [84, 64], [96, 64], [96, 44], [104, 44], [104, 74], [84, 74], [84, 126], [56, 126]],
    p => `${base(p, '#43a047', '#2e7d32', 4)}<path d="M64 40 l-4 -2 M76 52 l4 -2 M64 70 l-4 -2 M76 96 l4 -2 M64 108 l-4 2 M40 66 l-4 0 M100 52 l4 0" stroke="#e8f5e9" stroke-width="1.6" stroke-linecap="round"/><circle cx="70" cy="22" r="6" fill="#ec407a"/><path d="M40 126 L100 126 L94 138 L46 138 Z" fill="#a1887f"/>`);
  add('palm', 'A palm tree', 'sway', [[60, 130], [63, 104], [66, 78], [70, 44], [40, 54], [56, 40], [34, 24], [62, 30], [72, 8], [80, 30], [106, 22], [86, 40], [102, 56], [70, 44]],
    p => `<path d="M60 130 C62 104 66 78 70 44" stroke="#8d6e63" stroke-width="9" stroke-linecap="round" fill="none"/>${base(p.slice(3), '#43a047', '#2e7d32')}<circle cx="66" cy="50" r="5" fill="#6d4c41"/><circle cx="75" cy="51" r="5" fill="#6d4c41"/>`);
  add('pinetree', 'A pine tree', 'sway', [[62, 128], [62, 112], [30, 112], [50, 90], [36, 90], [56, 66], [44, 66], [70, 30], [96, 66], [84, 66], [104, 90], [90, 90], [110, 112], [78, 112], [78, 128], [62, 128]],
    p => `<rect x="62" y="108" width="16" height="20" fill="#6d4c41"/>${base(p.slice(1, 14), '#2e7d32', '#1b5e20')}<path d="M70 18 l3 7 l7 0 l-6 4 l2 7 l-6 -4 l-6 4 l2 -7 l-6 -4 l7 0 Z" fill="#fdd835"/><circle cx="56" cy="98" r="3" fill="#e53935"/><circle cx="84" cy="80" r="3" fill="#1e88e5"/><circle cx="66" cy="58" r="3" fill="#fdd835"/>`);
  add('acorn', 'An acorn', 'wobble', [[70, 16], [70, 30], [94, 36], [102, 52], [90, 56], [86, 84], [70, 106], [54, 84], [50, 56], [38, 52], [46, 36], [70, 30]],
    `<path d="M50 54 C50 84 60 100 70 106 C80 100 90 84 90 54 Z" fill="#d7a86e"/><path d="M38 52 C40 36 56 30 70 30 C84 30 100 36 102 52 C90 58 50 58 38 52 Z" fill="#795548"/><path d="M46 44 l6 4 M58 38 l6 4 M74 38 l6 4 M88 42 l6 4" stroke="#5d4037" stroke-width="2"/><path d="M70 30 L70 16" stroke="#5d4037" stroke-width="4" stroke-linecap="round"/>`);
  { // a banana: up the stem, along the inside curve to the tip, back round the outside, then down the middle to the tip
    const inner = [[45, 57], [53, 66], [60, 72], [67, 77], [76, 82], [87, 87], [101, 91], [114, 95]], outer = [[114, 107], [100, 110], [82, 112], [66, 110], [51, 104], [39, 94], [31, 79], [28, 62]];
    const mid = [[35, 53], [39, 68], [48, 82], [61, 92], [77, 98], [98, 101]];
    const body = [[37, 46], ...inner, [122, 100], ...outer, [31, 46]];
    add('banana', 'A banana', 'wobble', [[31, 46], [30, 34], [37, 33], ...body, ...mid, [122, 100]],
      `${base(body, '#fdd835', '#f9a825')}<path d="M${[[31, 46], ...mid, [122, 100]].map(p => p.join(' ')).join(' L')}" stroke="#f9a825" stroke-width="2.5" fill="none" stroke-linejoin="round"/><path d="M31 46 L30 34 L37 33 L37 46 Z" fill="#6d4c41"/><path d="M122 100 l4 -2 l-1 5 Z" fill="#6d4c41"/>`); }
  add('pear', 'A pear', 'wobble', [[70, 16], [70, 30], [84, 38], [88, 60], [106, 84], [104, 108], [86, 122], [54, 122], [36, 108], [34, 84], [52, 60], [56, 38], [70, 30]],
    p => `${base(p.slice(1), '#c0ca33', '#9e9d24')}<path d="M70 30 L74 16" stroke="#6d4c41" stroke-width="4" stroke-linecap="round"/><path d="M74 22 C84 12 96 16 94 22 C86 28 80 28 74 22 Z" fill="#43a047"/><ellipse cx="52" cy="96" rx="5" ry="10" fill="#e6ee9c"/>`);
  add('strawberry', 'A strawberry', 'bounce', [[70, 18], [70, 34], [92, 34], [108, 48], [104, 74], [90, 100], [70, 122], [50, 100], [36, 74], [32, 48], [48, 34], [70, 34]],
    p => `${base(p.slice(1), '#e53935', '#c62828')}` + [[56, 52], [76, 50], [92, 58], [48, 70], [66, 70], [86, 76], [56, 90], [76, 92], [68, 108]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="2.6" fill="#fff59d"/>`).join('') + `<path d="M48 34 L58 26 L64 36 L70 22 L76 36 L82 26 L92 34 L70 42 Z" fill="#43a047"/><path d="M70 22 L70 14" stroke="#2e7d32" stroke-width="3"/>`);
  add('carrot', 'A carrot', 'wobble', [[52, 14], [64, 36], [70, 8], [76, 36], [90, 14], [84, 40], [82, 70], [76, 100], [70, 126], [62, 100], [56, 70], [54, 40], [64, 36]],
    p => `<path d="M64 36 L52 14 M70 36 L70 8 M76 36 L90 14" stroke="#43a047" stroke-width="7" stroke-linecap="round"/>${base(p.slice(5), '#fb8c00', '#ef6c00')}<path d="M58 56 l8 0 M74 72 l6 0 M62 88 l6 0 M70 106 l4 0" stroke="#ef6c00" stroke-width="2.5" stroke-linecap="round"/>`);
  { const outer = E(70, 50, 56, 56, 0, 180, 9), inner = E(70, 50, 46, 46, 180, 0, 7);
    add('watermelon', 'A watermelon', 'bounce', [[14, 50], ...outer, [24, 50], ...inner.slice(1)],
      `${base(outer, '#2e7d32')}${base(E(70, 50, 50, 50, 0, 180, 13), '#e8f5e9')}${base(E(70, 50, 45, 45, 0, 180, 13), '#ef5350')}` + [[52, 64], [70, 72], [88, 64], [62, 84], [80, 84], [70, 60]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3" fill="#212121"/>`).join('')); }
  add('cupcake', 'A cupcake', 'bounce', [[48, 124], [40, 72], [34, 66], [38, 52], [50, 48], [54, 36], [70, 26], [86, 36], [90, 48], [102, 52], [106, 66], [100, 72], [92, 124], [48, 124]],
    p => `<path d="M40 72 L100 72 L92 124 L48 124 Z" fill="#4fc3f7"/><path d="M54 72 L58 124 M70 72 L70 124 M86 72 L82 124" stroke="#0288d1" stroke-width="2.5"/>${base(p.slice(1, 12), '#f8bbd0', '#ec407a')}<circle cx="70" cy="20" r="7" fill="#e53935"/><path d="M52 58 l4 2 M66 44 l3 3 M84 54 l4 -1 M74 62 l3 -2" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`);
  add('pizza', 'A slice of pizza', 'wobble', [[70, 128], [26, 34], [22, 26], [34, 18], [52, 14], [70, 12], [88, 14], [106, 18], [118, 26], [114, 34], [70, 128]],
    p => `${base(p.slice(0, 10), '#ffca28', '#e0a050', 4)}<path d="M26 34 C50 24 90 24 114 34 L118 26 C90 10 50 10 22 26 Z" fill="#d7a86e"/>` + [[60, 50], [82, 54], [70, 78], [58, 64], [74, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#e53935"/>`).join(''));
  add('bus', 'A bus', 'drive', [[16, 104], [16, 40], [22, 32], [118, 32], [124, 40], [124, 104], ...E(100, 104, 12, 12, 0, 180, 5), ...E(40, 104, 12, 12, 0, 180, 5), [16, 104]],   // down under each wheel
    `<rect x="16" y="32" width="108" height="72" rx="8" fill="#fdd835"/><rect x="24" y="42" width="18" height="18" rx="3" fill="#bbdefb"/><rect x="48" y="42" width="18" height="18" rx="3" fill="#bbdefb"/><rect x="72" y="42" width="18" height="18" rx="3" fill="#bbdefb"/><rect x="100" y="42" width="16" height="40" rx="3" fill="#90caf9"/><path d="M16 72 L96 72" stroke="#f57f17" stroke-width="4"/><circle cx="40" cy="106" r="11" fill="#263238"/><circle cx="40" cy="106" r="4" fill="#b0bec5"/><circle cx="100" cy="106" r="11" fill="#263238"/><circle cx="100" cy="106" r="4" fill="#b0bec5"/>`);
  add('train', 'A train', 'drive', [[14, 104], [14, 40], [50, 40], [50, 62], [92, 62], [92, 40], [104, 40], [104, 62], [126, 62], [126, 104], [134, 112], [14, 112], [14, 104]],
    `<rect x="14" y="40" width="36" height="66" fill="#e53935"/><rect x="22" y="48" width="20" height="16" fill="#bbdefb"/><rect x="50" y="62" width="76" height="44" fill="#1e88e5"/><rect x="92" y="34" width="12" height="28" fill="#424242"/><path d="M90 34 L106 34" stroke="#212121" stroke-width="5"/><path d="M126 104 L134 112 L14 112 L14 104 Z" fill="#616161"/><circle cx="34" cy="112" r="11" fill="#263238"/><circle cx="70" cy="112" r="9" fill="#263238"/><circle cx="104" cy="112" r="9" fill="#263238"/><circle class="steam" style="--i:0" cx="98" cy="22" r="6" fill="#eceff1"/><circle class="steam" style="--i:1" cx="106" cy="12" r="5" fill="#eceff1"/>`);
  add('rocket', 'A rocket', 'launch', [[70, 10], [86, 30], [90, 90], [106, 108], [106, 122], [90, 112], [50, 112], [34, 122], [34, 108], [50, 90], [54, 30], [70, 10]],
    p => `<path d="M58 112 L70 136 L82 112 Z" fill="#ff7043"/><path d="M50 90 L34 108 L34 122 L50 112 Z M90 90 L106 108 L106 122 L90 112 Z" fill="#e53935"/><path d="M70 10 C86 30 90 60 90 112 L50 112 C50 60 54 30 70 10 Z" fill="#eceff1"/><path d="M70 10 C78 20 82 28 84 36 L56 36 C58 28 62 20 70 10 Z" fill="#e53935"/><circle cx="70" cy="62" r="10" fill="#4fc3f7" stroke="#90a4ae" stroke-width="3"/>`);
  add('plane', 'A plane', 'fly', [[12, 74], [22, 60], [56, 60], [80, 30], [94, 30], [84, 60], [112, 60], [124, 48], [132, 48], [126, 74], [84, 74], [96, 104], [82, 104], [56, 74], [12, 74]],
    `<path d="M12 74 C12 64 18 60 30 60 L112 60 L124 48 L132 48 L126 74 Z" fill="#eceff1"/><path d="M56 60 L80 30 L94 30 L84 60 Z M56 74 L84 74 L96 104 L82 104 Z" fill="#1e88e5"/><path d="M12 74 C14 66 18 62 24 62 L24 70 Z" fill="#90caf9"/>` + [36, 48, 60, 72, 84, 96].map(x => `<circle cx="${x}" cy="66" r="2.5" fill="#90caf9"/>`).join(''));
  add('truck', 'A truck', 'drive', [[14, 100], [14, 46], [86, 46], [86, 62], [110, 62], [126, 80], [126, 100], ...E(102, 100, 11, 11, 0, 180, 5), ...E(36, 100, 11, 11, 0, 180, 5), [14, 100]],   // down under each wheel
    `<rect x="14" y="46" width="72" height="54" fill="#43a047"/><path d="M86 62 L110 62 L126 80 L126 100 L86 100 Z" fill="#e53935"/><path d="M92 68 L108 68 L118 80 L92 80 Z" fill="#bbdefb"/><circle cx="36" cy="102" r="11" fill="#263238"/><circle cx="36" cy="102" r="4" fill="#b0bec5"/><circle cx="102" cy="102" r="11" fill="#263238"/><circle cx="102" cy="102" r="4" fill="#b0bec5"/>`);
  add('catface', 'A cat', 'wobble', [[30, 72], [28, 22], [56, 44], [70, 42], [84, 44], [112, 22], [110, 72], [104, 90], [90, 104], [70, 110], [50, 104], [36, 90], [30, 72]],
    p => `${base(p, '#ffb74d', '#fb8c00')}<path d="M34 30 L52 46 L36 56 Z M106 30 L88 46 L104 56 Z" fill="#f8bbd0"/><ellipse cx="54" cy="70" rx="6" ry="8" fill="#212121"/><ellipse cx="86" cy="70" rx="6" ry="8" fill="#212121"/><circle cx="56" cy="67" r="2" fill="#fff"/><circle cx="88" cy="67" r="2" fill="#fff"/><path d="M64 84 L76 84 L70 90 Z" fill="#ec407a"/><path d="M70 90 Q64 98 58 94 M70 90 Q76 98 82 94 M60 86 L36 82 M60 90 L38 94 M80 86 L104 82 M80 90 L102 94" stroke="#5d4037" stroke-width="2" fill="none"/>`);
  add('butterfly', 'A butterfly', 'fly', [[70, 46], [54, 22], [24, 20], [16, 44], [34, 64], [24, 90], [36, 112], [58, 104], [70, 80], [82, 104], [104, 112], [116, 90], [106, 64], [124, 44], [116, 20], [86, 22], [70, 46]],
    p => `${base(p, '#ab47bc', '#7b1fa2')}<circle cx="42" cy="42" r="9" fill="#fdd835"/><circle cx="98" cy="42" r="9" fill="#fdd835"/><circle cx="46" cy="94" r="6" fill="#4fc3f7"/><circle cx="94" cy="94" r="6" fill="#4fc3f7"/><path d="M70 34 L70 104" stroke="#4e342e" stroke-width="7" stroke-linecap="round"/><path d="M70 34 L60 20 M70 34 L80 20" stroke="#4e342e" stroke-width="2.5"/>`);
  add('snail', 'A snail', 'drive', [[14, 112], ...E(64, 80, 32, 32, 90, 450, 10).slice(0, 9), [64, 112], [112, 112], [124, 100], [128, 80], [118, 98], [112, 112]],
    `<path d="M14 112 L112 112 C120 112 126 104 124 96 C122 90 116 92 112 100 C108 104 96 106 90 104 L40 104 Z" fill="#bcaaa4"/><circle cx="64" cy="80" r="32" fill="#ff8a65"/><path d="M64 80 C64 74 72 72 74 78 C76 88 62 92 56 84 C48 72 62 60 74 64 C88 70 88 92 74 100" stroke="#bf360c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M120 92 L128 78 M116 92 L118 76" stroke="#8d6e63" stroke-width="2.5"/><circle cx="128" cy="78" r="3" fill="#5d4037"/><circle cx="118" cy="76" r="3" fill="#5d4037"/>`);
  add('bird', 'A bird', 'fly', [[20, 70], [36, 54], [60, 50], [78, 30], [94, 30], [104, 40], [118, 44], [104, 50], [100, 64], [86, 84], [60, 90], [40, 84], [20, 70]],
    p => `${base(p, '#42a5f5', '#1e88e5')}<path d="M48 64 C60 56 76 62 74 74 C64 80 52 76 48 64 Z" fill="#1565c0"/><path d="M104 40 L118 44 L104 50 Z" fill="#ffb300"/><circle cx="92" cy="40" r="3.5" fill="#212121"/><path d="M60 90 L56 104 M72 88 L72 104" stroke="#ff8f00" stroke-width="3"/>`);
  add('turtle', 'A turtle', 'drive', [[16, 96], [24, 70], [44, 52], [70, 46], [96, 52], [114, 68], [122, 80], [130, 78], [132, 88], [120, 96], [110, 96], [110, 112], [96, 112], [96, 96], [44, 96], [44, 112], [30, 112], [30, 96], [16, 96]],
    `<path d="M110 96 L110 112 L96 112 L96 96 Z M44 96 L44 112 L30 112 L30 96 Z M114 76 C122 72 132 76 132 86 C130 94 122 96 116 92 Z" fill="#8bc34a"/><path d="M16 96 C18 66 42 46 70 46 C98 46 120 66 122 96 Z" fill="#2e7d32"/><path d="M50 62 L70 56 L90 62 L84 82 L56 82 Z" fill="#43a047" stroke="#1b5e20" stroke-width="2"/><circle cx="126" cy="82" r="2.5" fill="#212121"/>`);
  add('castle', 'A castle', 'glow', [[16, 124], [16, 40], [28, 40], [28, 50], [40, 50], [40, 40], [52, 40], [52, 60], [88, 60], [88, 40], [100, 40], [100, 50], [112, 50], [112, 40], [124, 40], [124, 124], [82, 124], [82, 100], [70, 90], [58, 100], [58, 124], [16, 124]],
    p => `${base(p.slice(0, 16).concat([[124, 124]]), '#b0bec5', '#78909c')}<path d="M58 124 L58 100 L70 90 L82 100 L82 124 Z" fill="#6d4c41"/><rect class="win" x="26" y="70" width="12" height="16" rx="6" fill="#455a64"/><rect class="win" x="102" y="70" width="12" height="16" rx="6" fill="#455a64"/><path d="M70 60 L70 30 L86 36 L70 42" stroke="#455a64" stroke-width="2.5" fill="#e53935"/>`);
  add('tent', 'A tent', 'wobble', [[70, 6], [86, 12], [70, 18], [130, 120], [86, 120], [70, 82], [54, 120], [10, 120], [70, 18]],
    `<path d="M70 18 L130 120 L10 120 Z" fill="#ff7043"/><path d="M70 18 L86 120 L54 120 Z" fill="#ffab91"/><path d="M70 82 L86 120 L54 120 Z" fill="#4e342e"/><path d="M70 18 L70 6" stroke="#5d4037" stroke-width="3"/><path d="M70 6 L86 12 L70 18 Z" fill="#fdd835"/>`);
  add('lighthouse', 'A lighthouse', 'glow', [[44, 128], [54, 46], [44, 46], [44, 36], [56, 36], [56, 22], [70, 10], [84, 22], [84, 36], [96, 36], [96, 46], [86, 46], [96, 128], [44, 128]],
    `<path d="M44 128 L54 46 L86 46 L96 128 Z" fill="#eceff1"/><path d="M52 64 L88 64 L90 80 L50 80 Z M48 96 L92 96 L94 112 L46 112 Z" fill="#e53935"/><rect x="44" y="36" width="52" height="10" fill="#424242"/><rect class="win" x="56" y="22" width="28" height="14" fill="#fff59d"/><path d="M56 22 L70 10 L84 22 Z" fill="#e53935"/><path d="M84 30 L130 18 L130 42 Z M56 30 L10 18 L10 42 Z" fill="#fff9c4" opacity=".55"/>`);
  add('crown', 'A crown', 'shine', [[20, 104], [20, 72], [20, 40], [32, 55], [44, 70], [57, 50], [70, 30], [83, 50], [96, 70], [108, 55], [120, 40], [120, 72], [120, 104], [70, 104], [20, 104]],
    p => `${base(p, '#fdd835', '#f9a825', 4)}<rect x="20" y="88" width="100" height="16" fill="#f9a825"/><circle cx="70" cy="30" r="6" fill="#e53935"/><circle cx="20" cy="40" r="5" fill="#1e88e5"/><circle cx="120" cy="40" r="5" fill="#1e88e5"/><circle cx="46" cy="96" r="4" fill="#43a047"/><circle cx="70" cy="96" r="4" fill="#e53935"/><circle cx="94" cy="96" r="4" fill="#43a047"/>`);
  add('bell', 'A bell', 'rock', [[70, 14], [70, 22], [52, 30], [44, 52], [42, 80], [30, 96], [30, 104], [110, 104], [110, 96], [98, 80], [96, 52], [88, 30], [70, 22]],
    p => `${base(p.slice(1), '#ffca28', '#f9a825', 4)}<circle cx="70" cy="110" r="8" fill="#f57f17"/><path d="M70 22 L70 12" stroke="#8d6e63" stroke-width="5" stroke-linecap="round"/><path d="M54 40 C50 54 50 70 48 82" stroke="#fff59d" stroke-width="4" fill="none" stroke-linecap="round"/>`);
  add('volcano', 'A volcano', 'wobble', [[8, 124], [46, 44], [58, 52], [70, 40], [82, 52], [94, 44], [132, 124], [8, 124]],
    p => `<circle class="steam" style="--i:0" cx="62" cy="28" r="9" fill="#9e9e9e"/><circle class="steam" style="--i:1" cx="78" cy="18" r="11" fill="#bdbdbd"/>${base(p, '#795548', '#5d4037')}<path d="M46 44 L58 52 L70 40 L82 52 L94 44 L86 64 L76 58 L70 76 L62 58 L54 66 Z" fill="#ff7043"/>`);
  add('shell', 'A shell', 'rock', [[58, 118], [24, 70], [30, 50], [44, 34], [56, 28], [70, 24], [84, 28], [96, 34], [110, 50], [116, 70], [82, 118], [58, 118]],
    p => `${base(p, '#f8bbd0', '#ec407a')}` + [[30, 50], [44, 34], [56, 28], [70, 24], [84, 28], [96, 34], [110, 50]].map(([x, y]) => `<path d="M70 116 L${x} ${y}" stroke="#ec407a" stroke-width="2.5"/>`).join('') + `<path d="M56 118 L84 118 L80 128 L60 128 Z" fill="#f48fb1"/>`);
  add('teapot', 'A teapot', 'steam', [[40, 112], [30, 90], [32, 64], [46, 50], [62, 46], [70, 34], [78, 46], [94, 50], [108, 64], [128, 50], [122, 66], [110, 90], [100, 112], [40, 112]],
    `<path d="M30 74 C10 70 10 100 32 98" stroke="#1e88e5" stroke-width="7" fill="none"/><path d="M108 66 L128 48 L124 66 L110 90 Z" fill="#1e88e5"/><path d="M40 112 C26 100 26 64 46 52 C60 44 80 44 94 52 C114 64 114 100 100 112 Z" fill="#42a5f5"/><path d="M50 50 C56 40 84 40 90 50 Z" fill="#1565c0"/><circle cx="70" cy="36" r="5" fill="#1565c0"/><path d="M40 82 L100 82" stroke="#bbdefb" stroke-width="5"/>` + [118, 128].map((x, i) => `<path class="steam" style="--i:${i}" d="M${x} 40 q-5 -6 0 -12 q5 -6 0 -12" stroke="#cfd8dc" stroke-width="3" fill="none" stroke-linecap="round"/>`).join(''));
  add('helicopter', 'A helicopter', 'fly', [[22, 70], [32, 54], [56, 48], [82, 54], [96, 66], [118, 62], [120, 52], [128, 52], [126, 74], [96, 80], [82, 92], [36, 92], [22, 80], [22, 70]],
    `<path d="M96 66 L118 62 L120 52 L128 52 L126 74 L96 80 Z" fill="#fb8c00"/><path d="M22 76 C22 56 38 48 56 48 C78 48 96 58 96 76 C96 88 84 92 72 92 L36 92 C26 92 22 86 22 76 Z" fill="#ffa726"/><path d="M30 66 C32 56 42 52 52 52 L52 72 L30 72 Z" fill="#bbdefb"/><path d="M56 48 L56 36 M12 34 L100 34" stroke="#455a64" stroke-width="4" stroke-linecap="round"/><path d="M36 92 L32 104 M72 92 L76 104 M22 104 L88 104" stroke="#455a64" stroke-width="3.5" stroke-linecap="round"/>`);
  /* level 1 from level 2: the 9 dots that matter most to the shape (the sharpest corners), in the same order */
  const simplify = (pts, keep = 9) => { let q = pts.map((p, i) => ({ p, i })); const area = (a, b, c) => Math.abs((b.p[0] - a.p[0]) * (c.p[1] - a.p[1]) - (c.p[0] - a.p[0]) * (b.p[1] - a.p[1]));
    while (q.length > keep) { let k = 1, m = Infinity; for (let j = 1; j < q.length - 1; j++) { const v = area(q[j - 1], q[j], q[j + 1]); if (v < m) { m = v; k = j; } } q.splice(k, 1); } return q.map(x => x.p); };
  for (const o of MORE_OBJ) OBJECTS.push({ id: o.id, name: o.name, action: o.action, art: o.art, levels: [simplify(o.l2), o.l2] });
  /* One set of dots per picture, as many as its shape needs: a dot at each corner and enough round a curve for it to
     look round, none part-way along a straight line (they'd just give the picture away). A dot that sits on the
     straight line between its neighbours is taken out; a dot the path comes back through (it has two numbers) stays.
     The picture's level is then how many dots it has: up to 12, 13 to 16, or 17 and more. */
  const straightOut = pts => {
    const key = p => p[0] + ',' + p[1], seen = {};
    pts.forEach(p => { seen[key(p)] = (seen[key(p)] || 0) + 1; });
    let q = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]), changed = true;
    while (changed) {
      changed = false;
      for (let i = 1; i + 1 < q.length; i++) {
        const [a, b, c] = [q[i - 1], q[i], q[i + 1]]; if (seen[key(b)] > 1) continue;
        const dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (L < 1) continue;
        const t = ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / (L * L), off = Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / L;
        if (t > 0 && t < 1 && off < 1.5) { q.splice(i, 1); changed = true; break; }
      }
    }
    return q;
  };
  for (const o of OBJECTS) { o.dots = straightOut(o.fix || o.levels[1]); o.level = o.dots.length <= 12 ? 1 : o.dots.length <= 16 ? 2 : 3; }
  window.PICTURES = { SHAPES, OBJECTS, SCENES };
})();
