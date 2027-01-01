/* Dress up (mix and match people): a row of people, each cut into three tiles: a head, a middle and legs. The tiles
   are all mixed up. Drag a tile sideways onto another one in the same row and the two swap; or tap one, then the other.
   When all three tiles of a column belong to the same person they close up into one card, the person does a little jump
   and it says who it is ("Firefighter!"). Any column can turn into any person. It's done when every column matches.
   Three levels (LEVELS): 1 three people and 2 four people, where every person has a background colour of their own;
   3 five people on the same plain background, so it's the uniforms that have to match.
   After a while with nobody touching it, two tiles that go together wiggle.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   The people are drawn here, in PEOPLE. Every tile is 260 wide and 240 high, with the middle of the body at x = 0, and
   the bodies all meet at the same places so any mix looks like a person: the head tile ends in a neck 48 wide (or a collar
   up to 68), the middle tile starts with a collar 68 wide and ends in a waist 120 wide, and the legs tile starts there.
   DressUp.start({ root, level, people, hint, say(text), sfx(kind), burst(el), onDone({ tries, people }) })
     people: how many, if not the level's own number; tries: 1 and one more for each swap that didn't help:
     it put neither tile with another of the same person, and left just as many swaps to do
   DressUp.stop() */
(() => {
  /* ---------- drawing ---------- */
  const TILE_W = 260, TILE_H = 240;
  const INK = '#33272a';
  let lastId = 0;
  const newId = () => 'duId' + ++lastId;   // clips and patterns need names of their own
  // a colour made darker (k below 1) or lighter (above 1)
  const tone = (hex, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)).toString(16).padStart(2, '0'); }).join('');
  const both = html => html + `<g transform="scale(-1 1)">${html}</g>`;   // the same on the left and the right

  // the shapes everyone shares
  // the middle goes on a little below its tile (240), behind the legs, so the waist stays closed when they dance
  const TORSO = 'M-34 0 C-36 13 -50 17 -62 21 C-77 26 -81 40 -79 58 L-66 142 C-61 176 -60 208 -60 240 V264 H60 V240 C60 208 61 176 66 142 L79 58 C81 40 77 26 62 21 C50 17 36 13 34 0 Z';
  const TROUSERS = 'M-60 0 C-63 16 -66 32 -66 52 L-62 192 L-9 192 L-4 78 Q0 68 4 78 L9 192 L62 192 L66 52 C66 32 63 16 60 0 Z';
  const ARMS = {   // the right arm: its path, where the hand is, and which way the hand points
    down: ['M63 46 Q92 88 95 146', 96, 172, 0],
    in: ['M63 46 Q110 104 88 132 Q77 147 52 146', 38, 144, 90],
    up: ['M63 52 Q96 100 102 58', 104, 34, 180],
    hold: ['M63 46 Q80 112 92 112 Q106 110 103 86', 104, 62, 180],
  };
  // a shape in one colour with its right side in shade; on: what's drawn on it, kept inside its edges
  function shaded(path, colour, on = '', side = 'M26 -20 H140 V270 H34 Q48 120 26 -20 Z') {
    const id = newId();
    return `<clipPath id="${id}"><path d="${path}"/></clipPath><path d="${path}" fill="${colour}"/><g clip-path="url(#${id})">${on}<path d="${side}" fill="#1c1040" opacity=".1"/></g>`;
  }
  // checked cloth
  function checks(a, b, size, box) {
    const id = newId(), h = size / 2;
    return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${a}"/><rect width="${h}" height="${size}" fill="${b}" opacity=".55"/><rect width="${size}" height="${h}" fill="${b}" opacity=".55"/></pattern><rect ${box} fill="url(#${id})"/>`;
  }
  // an arm and its hand. side: 1 right, -1 left; band: a stripe round the sleeve; hold: something in the hand, drawn in front of it or behind
  function arm(side, pose, { sleeve, hand, cuff, band = '', hold = '', behind = '', bare = 0 }) {
    const [d, x, y, turn] = ARMS[pose], dark = tone(sleeve, 0.76), bend = `transform="translate(${x} ${y}) rotate(${turn})"`;
    return `<g transform="scale(${side} 1)"><g class="duArm${side < 0 ? ' duLeft' : ''}"><g ${bend}>${behind}</g>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${dark}" stroke-width="39" stroke-dasharray="400" stroke-dashoffset="-30"/><path d="${d}" stroke="${sleeve}" stroke-width="33"/></g>${band}
      <g ${bend}><path d="M-15 -14 Q-17 10 -3 15 Q14 17 15 -2 L14 -14 Z" fill="${hand}"/><path d="M-13 -8 Q-23 -1 -17 7" stroke="${hand}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M-1 6 V14 M6 5 V12" stroke="${tone(hand, 0.8)}" stroke-width="2" stroke-linecap="round"/>
        <rect x="-19" y="-25" width="38" height="14" rx="6" fill="${cuff || dark}"/>${hold}</g></g></g>`;
  }
  // a boot or shoe, pointing a little outwards, for the right leg. top: how high up the leg it starts
  function boot(colour, sole, top, on = '') {
    return `<path d="M5 ${top} L64 ${top} L63 184 Q92 190 92 212 L92 218 L6 218 Z" fill="${colour}"/><path d="M50 ${top} L64 ${top} L63 184 Q92 190 92 212 L70 212 Q64 196 52 194 Z" fill="#1c1040" opacity=".14"/>${on}<path d="M4 212 H94 V219 Q94 225 88 225 H10 Q4 225 4 219 Z" fill="${sole}"/>`;
  }
  // head, ears, neck and face. back: what's behind the head; beard goes over the chin, under the mouth
  function face({ skin, brow = INK, lashes, glasses, grin, back = '', beard = '', over = '', freckles, neck = true, laugh = '#8c2f39' }) {
    const dark = tone(skin, 0.82), cheek = tone(skin, 0.9);
    return `${back}${neck ? `<path d="M-24 188 H24 V232 H-24 Z" fill="${skin}"/><path d="M-24 196 H24 V212 Q0 232 -24 212 Z" fill="${dark}"/>` : ''}
      ${both(`<ellipse cx="62" cy="146" rx="13" ry="16" fill="${skin}"/><path d="M62 138 Q69 145 63 154" fill="none" stroke="${dark}" stroke-width="3.5" stroke-linecap="round"/>`)}
      ${shaded('M0 72 C44 72 64 102 64 138 C64 182 36 208 0 208 C-36 208 -64 182 -64 138 C-64 102 -44 72 0 72 Z', skin, '', 'M36 60 Q66 140 20 214 L80 214 V60 Z')}
      ${beard}${both(`<ellipse cx="41" cy="165" rx="11" ry="8" fill="#ff5a5a" opacity=".3"/>`)}
      ${freckles ? both([[32, 158], [41, 155], [37, 163]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${tone(skin, 0.7)}"/>`).join('')) : ''}
      <path d="M-7 158 Q0 166 7 158" fill="none" stroke="${tone(skin, 0.7)}" stroke-width="4" stroke-linecap="round"/>
      ${both(`<path d="M15 118 Q26 110 36 120" fill="none" stroke="${brow}" stroke-width="5" stroke-linecap="round"/>`)}
      ${glasses ? both('<circle cx="25" cy="145" r="19" fill="#fff" opacity=".3"/>') : ''}<g class="duEyes">${both(`<ellipse cx="25" cy="144" rx="7.5" ry="9.5" fill="${INK}"/>${lashes ? `<path d="M31 137 L39 132 M33 142 L41 139" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>` : ''}`)}<circle cx="28" cy="140" r="2.8" fill="#fff"/><circle cx="-22" cy="140" r="2.8" fill="#fff"/></g>
      ${over}<path ${grin ? 'display="none"' : 'class="duSmile"'} d="M-17 177 Q0 193 17 177" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
      <g${grin ? '' : ' class="duLaugh"'}><path d="M-21 173 Q0 179 21 173 Q18 200 0 200 Q-18 200 -21 173 Z" fill="${laugh}"/><path d="M-18 174 Q0 179 18 174 L16 181 Q0 185 -16 181 Z" fill="#fff"/></g>
      ${glasses ? `<g fill="none" stroke="${glasses}" stroke-width="5"><circle cx="25" cy="145" r="19"/><circle cx="-25" cy="145" r="19"/><path d="M-6 142 Q0 138 6 142 M44 142 L60 138 M-44 142 L-60 138"/></g>` : ''}`;
  }
  const star = (x, y, r, fill) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.46 : r; return (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width="${r * 0.18}" stroke-linejoin="round"/>`;
  const legs = (colour, on = '') => shaded(TROUSERS, colour, on + '<path d="M0 66 L-3 50 M0 66 L0 192" stroke="#1c1040" stroke-opacity=".22" stroke-width="4" stroke-linecap="round" fill="none"/>', 'M40 -10 Q58 90 42 200 L80 200 V-10 Z M-5 74 Q-12 140 -22 200 L0 200 V74 Z');

  const PEOPLE = [];   // { id, name, avoid: background colours too like the uniform, head(), middle(), legs() }
  const person = (id, name, avoid, parts) => PEOPLE.push({ id, name, avoid, ...parts });

  /* ---------- the people ---------- */
  {
    const red = '#e5392f', strip = '#ffe04a', skin = '#b9784a', hair = '#3b2320';
    const tape = (x, y, w, h = 20) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${strip}"/><rect x="${x}" y="${y + h * 0.34}" width="${w}" height="${h * 0.32}" fill="#f4f7fa"/>`;
    person('firefighter', 'Firefighter', ['pink', 'orange'], {
      head: () => face({ skin, brow: hair, lashes: true,
        back: both(`<path d="M30 96 C76 92 84 130 76 158 C90 176 82 206 62 212 C46 214 40 200 44 186 Z" fill="${hair}"/><path d="M70 150 Q78 176 62 198" fill="none" stroke="#6b443a" stroke-width="4" stroke-linecap="round"/>`),
        over: `<path d="M-62 128 C-60 100 -40 92 0 92 C40 92 60 100 62 128 C44 116 20 112 0 112 C-20 112 -44 116 -62 128 Z" fill="#1c1040" opacity=".2"/>` })
        + shaded('M-68 102 C-70 44 -42 16 0 16 C42 16 70 44 68 102 Z', red, `<path d="M-34 24 Q-46 60 -44 104" fill="none" stroke="#ff8a7c" stroke-width="7" stroke-linecap="round" opacity=".8"/>`, 'M34 10 Q52 60 40 110 H90 V10 Z')
        + `<path d="M-9 8 Q0 2 9 8 L12 96 H-12 Z" fill="${tone(red, 0.78)}"/><path d="M-98 110 Q-92 92 -66 92 H66 Q92 92 98 110 Q60 100 0 100 Q-60 100 -98 110 Z" fill="${red}"/><path d="M-98 110 Q-60 98 0 98 Q60 98 98 110 Q96 119 86 117 Q48 108 0 108 Q-48 108 -86 117 Q-96 119 -98 110 Z" fill="${tone(red, 0.72)}"/>
          <path d="M0 34 L27 42 V64 Q26 84 0 94 Q-26 84 -27 64 V42 Z" fill="#ffc928" stroke="#d99a0b" stroke-width="4" stroke-linejoin="round"/><path d="M1 46 C12 58 15 64 13 72 C11 81 5 84 0 84 C-7 84 -13 79 -13 71 C-13 65 -9 62 -7 57 C-4 60 -3 62 -2 63 C2 58 2 52 1 46 Z" fill="${red}"/>`,
      middle: () => shaded(TORSO, red, tape(-90, 96, 180) + tape(-90, 186, 180) + `<path d="M0 20 V240" stroke="${tone(red, 0.7)}" stroke-width="5"/>`)
        + `<path d="M-34 0 H34 Q36 16 52 20 L24 46 L0 26 L-24 46 L-52 20 Q-36 16 -34 0 Z" fill="#3b3f4d"/><path d="M-22 0 H22 L0 22 Z" fill="#23262f"/>`
        + [66, 142, 168].map(y => `<rect x="-13" y="${y}" width="26" height="11" rx="4" fill="#d9dfe6"/><rect x="-4" y="${y}" width="8" height="11" fill="#8b95a3"/>`).join('')
        + `<path d="M38 150 C40 206 -20 208 -50 192 S-92 176 -98 178" fill="none" stroke="#b9820f" stroke-width="23" stroke-linecap="round"/><path d="M38 150 C40 206 -20 208 -50 192 S-92 176 -98 178" fill="none" stroke="#f6c443" stroke-width="16" stroke-dasharray="11 4"/>`
        + arm(-1, 'down', { sleeve: red, hand: '#3b3f4d', cuff: strip, band: `<path d="M75 112 L109 104" stroke="${strip}" stroke-width="15"/>` })
        + arm(1, 'in', { sleeve: red, hand: '#3b3f4d', cuff: strip, band: `<path d="M81 83 L107 73" stroke="${strip}" stroke-width="14"/>`,
          behind: `<g transform="rotate(-90)"><path d="M-52 -74 Q-66 -54 -52 -46 Q-38 -54 -52 -74 Z M-22 -98 Q-38 -74 -22 -65 Q-6 -74 -22 -98 Z M6 -92 Q-7 -74 6 -66 Q19 -74 6 -92 Z" fill="#3aa0f0" stroke="#fff" stroke-width="3"/><path d="M-11 -2 H11 L17 -40 H-17 Z" fill="#dfe6ec"/><path d="M4 -2 H11 L17 -40 H8 Z" fill="#8b95a3"/><rect x="-21" y="-52" width="42" height="15" rx="6" fill="#ffc928"/></g>` }),
      legs: () => legs(red, tape(-80, 104, 160, 22)) + both(boot('#33363f', strip, 146, `<path d="M5 146 H64 V160 H5 Z" fill="#4b505d"/><path d="M14 172 Q32 178 52 172" stroke="#5d6371" stroke-width="5" fill="none" stroke-linecap="round"/>`)),
    });
  }
  {
    const white = '#f5f8fc', grey = '#c3cfde', blue = '#3a7bd5', orange = '#ff8a2b', skin = '#f3c69b', hair = '#211d2b';
    person('astronaut', 'Astronaut', [], {
      head: () => `<path d="M74 60 L96 18" stroke="#9fadbf" stroke-width="7" stroke-linecap="round"/><circle cx="97" cy="16" r="10" fill="${orange}"/>
        ${shaded('M0 22 C64 22 106 66 106 126 C106 178 78 214 40 226 H-40 C-78 214 -106 178 -106 126 C-106 66 -64 22 0 22 Z', white, '', 'M56 10 Q104 120 40 240 H120 V10 Z')}
        ${both(`<rect x="90" y="98" width="27" height="58" rx="12" fill="${blue}"/><rect x="99" y="98" width="18" height="58" rx="9" fill="#1c1040" opacity=".16"/>`)}
        <ellipse cy="136" rx="88" ry="80" fill="${grey}"/><ellipse cy="137" rx="80" ry="72" fill="#22365e"/>`
        + `<g transform="translate(0 6) scale(.92)">${face({ skin, neck: false, lashes: true, brow: hair,
          back: `<path d="M-72 170 C-84 90 -50 66 0 66 C50 66 84 90 72 170 C70 192 58 200 46 198 H-46 C-58 200 -70 192 -72 170 Z" fill="${hair}"/>`,
          over: `<path d="M-64 136 C-66 84 -40 68 0 68 C40 68 66 84 64 136 C58 116 52 108 46 104 Q10 116 -30 104 Q-54 108 -64 136 Z" fill="${hair}"/><path d="M-28 84 Q0 76 26 82" stroke="#4d4660" stroke-width="5" fill="none" stroke-linecap="round"/>` })}</g>`
        + `<path d="M-62 92 Q-44 68 -14 64" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".85"/><path d="M-70 112 L-71 120" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".85"/>
        <path d="M-50 214 H50 Q54 214 52 222 L46 232 H-46 L-52 222 Q-54 214 -50 214 Z" fill="${grey}"/><path d="M-50 222 H50" stroke="#8fa0b6" stroke-width="4"/>`,
      middle: () => shaded(TORSO, white, `<path d="M-60 184 Q0 198 60 184" stroke="${grey}" stroke-width="5" fill="none"/><rect x="-80" y="214" width="160" height="56" fill="${blue}"/><rect x="-16" y="210" width="32" height="34" rx="6" fill="#dfe6ef"/>`)
        + `<path d="M-50 0 H50 L56 12 Q56 22 44 22 H-44 Q-56 22 -56 12 Z" fill="${grey}"/><path d="M-54 11 H54" stroke="#8fa0b6" stroke-width="4"/>
        <path d="M-40 128 Q-62 168 -34 200 M40 128 Q64 168 34 200" stroke="#8fa0b6" stroke-width="9" fill="none" stroke-linecap="round"/>
        <rect x="-42" y="82" width="84" height="74" rx="12" fill="${grey}"/><rect x="-36" y="86" width="72" height="62" rx="9" fill="#e6ecf4"/><rect x="-28" y="94" width="34" height="22" rx="4" fill="#22365e"/><path d="M-24 107 L-17 107 L-13 99 L-8 112 L-4 105 L2 105" stroke="#6ff0a4" stroke-width="3" fill="none"/>
        <circle cx="21" cy="105" r="9" fill="#e5392f"/><circle cx="-20" cy="133" r="7" fill="#ffc928"/><circle cx="0" cy="133" r="7" fill="#45b85b"/><circle cx="20" cy="133" r="7" fill="${blue}"/>
        <circle cx="-27" cy="54" r="17" fill="#22365e"/><circle cx="-27" cy="54" r="8.5" fill="${orange}"/><ellipse cx="-27" cy="54" rx="14.5" ry="4" fill="none" stroke="#fff" stroke-width="2.6" transform="rotate(-20 -27 54)"/>`
        + arm(-1, 'down', { sleeve: white, hand: blue, cuff: orange, band: `<path d="M74 104 Q92 108 108 98" stroke="${grey}" stroke-width="5" fill="none"/>` })
        + arm(1, 'up', { sleeve: white, hand: blue, cuff: orange }),
      legs: () => legs(white, `<rect x="-80" y="-2" width="160" height="12" fill="${blue}"/><path d="M-70 62 Q-36 72 -4 62 M4 62 Q36 72 70 62 M-70 134 Q-36 144 -4 134 M4 134 Q36 144 70 134" stroke="${grey}" stroke-width="5" fill="none"/><path d="M-66 20 L-62 190 M66 20 L62 190" stroke="${orange}" stroke-width="14"/>`)
        + both(`<rect x="13" y="82" width="44" height="40" rx="13" fill="${blue}"/><path d="M22 96 H48 M22 108 H48" stroke="#8db8f0" stroke-width="4" stroke-linecap="round"/>` + boot('#aebccd', '#5d6c82', 156, `<rect x="1" y="150" width="67" height="18" rx="8" fill="${orange}"/><path d="M14 186 H60 M14 199 H76" stroke="#8fa0b6" stroke-width="5" stroke-linecap="round"/>`)),
    });
  }
  {
    const teal = '#17a69a', coat = '#ffffff', fold = '#cbd7e2', skin = '#7d4a2d', hair = '#1f1717';
    person('doctor', 'Doctor', ['green', 'blue'], {
      head: () => face({ skin, brow: hair, lashes: true, grin: true, glasses: '#f4f0ff',
        back: both(`<circle cx="64" cy="186" r="25" fill="${hair}"/><path d="M58 172 Q76 176 78 192" stroke="#4b3a3a" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="48" y="160" width="20" height="13" rx="6" fill="#ffc928" transform="rotate(24 58 166)"/>`) })
        + shaded('M-68 116 C-80 52 -44 20 0 20 C44 20 80 52 68 116 Q36 96 0 96 Q-36 96 -68 116 Z', teal, `<path d="M-40 34 Q-60 60 -58 92" stroke="#6fd6cc" stroke-width="7" fill="none" stroke-linecap="round"/>`, 'M34 10 Q62 60 48 120 H90 V10 Z')
        + `<path d="M-70 118 Q-71 106 -70 98 Q-34 78 0 78 Q34 78 70 98 Q71 106 70 118 Q36 98 0 98 Q-36 98 -70 118 Z" fill="${tone(teal, 0.78)}"/>
          <circle cy="66" r="27" fill="#8795a5"/><circle cy="64" r="26" fill="#dfe7ef"/><circle cy="64" r="18" fill="#f9fcff"/><circle cy="64" r="5.5" fill="#8795a5"/><path d="M-12 58 Q-8 50 0 49" stroke="#b6e3f5" stroke-width="5" fill="none" stroke-linecap="round"/>`,
      middle: () => shaded(TORSO, coat, `<path d="M-30 0 L-8 240 H8 L30 0 Z" fill="${teal}"/><path d="M-22 0 L0 44 L22 0 Z" fill="${skin}"/><path d="M-26 0 L0 50 L26 0" fill="none" stroke="${tone(teal, 0.75)}" stroke-width="7"/>`)
        + `<path d="M-34 0 H-22 L2 128 L-6 240 H-12 L-8 134 L-44 84 L-38 62 L-54 50 L-50 18 Q-36 14 -34 0 Z" fill="#eaf0f6"/><path d="M34 0 H22 L-2 128 L6 240 H12 L8 134 L44 84 L38 62 L54 50 L50 18 Q36 14 34 0 Z" fill="#dde6ef"/>
          <path d="M-22 0 L2 128 V240 M22 0 L-1 128" fill="none" stroke="${fold}" stroke-width="4"/><circle cx="16" cy="188" r="5" fill="${fold}"/><circle cx="17" cy="214" r="5" fill="${fold}"/>
          <path d="M-58 168 H-22 V204 Q-22 212 -30 212 H-50 Q-58 212 -58 204 Z" fill="#eaf0f6" stroke="${fold}" stroke-width="4"/><path d="M-48 150 V176 M-38 154 V176" stroke-width="6" stroke-linecap="round" stroke="#ff8a2b"/><path d="M-38 154 V176" stroke-width="6" stroke-linecap="round" stroke="${teal}"/>
          <path d="M-33 6 C-40 60 -38 92 -4 98 C30 92 42 60 33 6" fill="none" stroke="#3a4256" stroke-width="8" stroke-linecap="round"/><path d="M-4 98 C-4 118 -10 122 -18 124" fill="none" stroke="#3a4256" stroke-width="8" stroke-linecap="round"/><circle cx="-26" cy="126" r="15" fill="#8795a5"/><circle cx="-26" cy="126" r="9" fill="#eef3f8"/>`
        + arm(-1, 'down', { sleeve: '#f7fafd', hand: skin, cuff: fold })
        + arm(1, 'in', { sleeve: '#f7fafd', hand: skin, cuff: fold, behind: `<g transform="rotate(-96) translate(-17 -12)"><rect x="-32" y="-46" width="64" height="82" rx="7" fill="#b8763a"/><rect x="-26" y="-36" width="52" height="66" rx="3" fill="#fff"/><rect x="-14" y="-53" width="28" height="15" rx="5" fill="#8795a5"/><path d="M0 -12 C-5 -24 -21 -19 -16 -6 C-13 2 -4 7 0 11 C4 7 13 2 16 -6 C21 -19 5 -24 0 -12 Z" fill="#ef5470"/><path d="M-18 20 H18" stroke="#c5d0db" stroke-width="4" stroke-linecap="round"/></g>` }),
      legs: () => legs(teal, `<path d="M14 0 V40 M-14 0 V40" stroke="#e9fffc" stroke-width="5" stroke-linecap="round"/>`)
        + both(boot('#ffffff', '#ef5470', 176, `<path d="M4 176 H64 V188 H4 Z" fill="${tone(teal, 0.78)}"/><circle cx="52" cy="202" r="3.5" fill="${fold}"/><circle cx="66" cy="203" r="3.5" fill="${fold}"/><circle cx="38" cy="202" r="3.5" fill="${fold}"/>`))
        + `<path d="M-60 0 C-66 24 -76 84 -80 126 Q-54 138 -28 132 L-10 0 Z" fill="#ffffff"/><path d="M60 0 C66 24 76 84 80 126 Q54 138 28 132 L10 0 Z" fill="#e6edf4"/><path d="M-80 126 Q-54 138 -28 132 L-10 0 M80 126 Q54 138 28 132 L10 0 M-56 34 H-38 M56 34 H38" fill="none" stroke="${fold}" stroke-width="4" stroke-linecap="round"/>`,
    });
  }
  {
    const navy = '#27408b', dark = '#1b2c63', pale = '#8fb8ee', gold = '#ffcf33', skin = '#d39a68', hair = '#3a2a22';
    person('police', 'Police officer', ['blue', 'purple'], {
      head: () => face({ skin, brow: hair,
        back: both(`<path d="M40 90 H66 Q72 120 66 142 L54 142 Z" fill="${hair}"/>`),
        over: `<path d="M-62 128 C-60 104 -40 98 0 98 C40 98 60 104 62 128 C44 118 20 114 0 114 C-20 114 -44 118 -62 128 Z" fill="#1c1040" opacity=".2"/>` })
        + shaded('M-66 84 C-100 66 -104 40 -78 30 C-50 18 -24 12 0 12 C24 12 50 18 78 30 C104 40 100 66 66 84 Z', navy, `<path d="M-78 42 Q-50 28 -18 24" stroke="#5f7cd0" stroke-width="7" fill="none" stroke-linecap="round"/>`, 'M40 0 Q70 40 50 90 H110 V0 Z')
        + `<path d="M-66 76 Q0 62 66 76 V104 Q0 92 -66 104 Z" fill="#f4f7fb"/>${[-66, -44, -22, 0, 22, 44].map((x, i) => `<rect x="${x}" y="${[75, 72, 70, 70, 70, 72][i]}" width="11" height="14" fill="${dark}"/><rect x="${x + 11}" y="${[87, 84, 83, 83, 84, 87][i]}" width="11" height="14" fill="${dark}"/>`).join('')}
          <path d="M-68 102 Q0 84 68 102 Q72 116 58 122 Q0 104 -58 122 Q-72 116 -68 102 Z" fill="#171c30"/><path d="M-44 107 Q-20 101 4 100" stroke="#5b6690" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M0 22 L24 32 V50 Q23 68 0 78 Q-23 68 -24 50 V32 Z" fill="${gold}" stroke="#d79a10" stroke-width="4" stroke-linejoin="round"/>${star(0, 50, 14, '#fff8dd')}`,
      middle: () => shaded(TORSO, navy, `<path d="M0 30 V240" stroke="${dark}" stroke-width="5"/><rect x="-90" y="206" width="180" height="64" fill="#171c30"/>`)
        + `<path d="M-34 0 H34 L22 34 L0 16 L-22 34 Z" fill="${pale}"/><path d="M-9 14 H9 L7 30 L13 92 L0 108 L-13 92 L-7 30 Z" fill="#171c30"/><path d="M-34 0 L-22 36 L0 15 L22 36 L34 0 L44 12 L24 52 L0 22 L-24 52 L-44 12 Z" fill="${dark}"/>
          <path d="M26 104 H60 V140 Q60 146 54 146 H32 Q26 146 26 140 Z" fill="${dark}"/><path d="M24 102 H62 V116 L43 124 L24 116 Z" fill="#35509f"/><circle cx="43" cy="116" r="4" fill="${gold}"/>
          <path d="M-42 74 L-20 83 V101 Q-21 118 -42 127 Q-63 118 -64 101 V83 Z" fill="${gold}" stroke="#d79a10" stroke-width="4" stroke-linejoin="round"/>${star(-42, 100, 13, '#fff8dd')}
          <rect x="-16" y="206" width="32" height="28" rx="5" fill="${gold}"/><rect x="-8" y="213" width="16" height="14" rx="2" fill="#171c30"/>
          <rect x="30" y="44" width="21" height="36" rx="5" fill="#171c30"/><path d="M35 46 V32" stroke="#171c30" stroke-width="6" stroke-linecap="round"/><path d="M36 54 H46 M36 60 H46" stroke="#7d8ab3" stroke-width="3"/><circle cx="46" cy="71" r="3" fill="#e5392f"/>`
        + both(`<path d="M58 22 Q74 26 78 42 L60 40 Z" fill="${gold}"/>`)
        + arm(-1, 'up', { sleeve: navy, hand: '#ffffff', cuff: pale })
        + arm(1, 'down', { sleeve: navy, hand: '#ffffff', cuff: pale, hold: `<g transform="translate(-2 2)"><path d="M-7 8 H7 V26 L14 38 V48 H-14 V38 L-7 26 Z" fill="#171c30"/><rect x="-14" y="46" width="28" height="8" rx="3" fill="#ffe98a"/><path d="M-4 12 V24" stroke="#5b6690" stroke-width="4" stroke-linecap="round"/></g>` }),
      legs: () => legs(navy, `<path d="M-66 6 L-60 194 M66 6 L60 194" stroke="${pale}" stroke-width="15"/>`)
        + `<rect x="-62" y="0" width="124" height="14" fill="#171c30"/>
          <g fill="none" stroke="#c9d2de" stroke-width="6"><circle cx="-44" cy="40" r="12"/><circle cx="-28" cy="60" r="12"/></g><path d="M-48 12 V28" stroke="#171c30" stroke-width="9"/>
          <rect x="26" y="8" width="30" height="40" rx="6" fill="#171c30"/><rect x="26" y="8" width="30" height="15" rx="5" fill="#3a4466"/><circle cx="41" cy="23" r="3.5" fill="${gold}"/>`
        + both(boot('#171c30', '#0c1020', 178, `<path d="M62 196 Q78 198 82 206" stroke="#66719c" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M26 192 L46 198 M26 200 L46 192" stroke="#66719c" stroke-width="3.5" stroke-linecap="round"/>`)),
    });
  }
  {
    const white = '#ffffff', fold = '#cdd6e0', red = '#e8433a', skin = '#f8d0ac', hair = '#8a4a22';
    person('chef', 'Chef', ['pink'], {
      head: () => face({ skin, brow: hair,
        back: both(`<path d="M40 92 H66 Q74 122 68 148 L54 146 Z" fill="${hair}"/>`),
        over: `${both(`<path d="M0 166 C10 158 24 160 32 168 C38 173 46 170 48 164 C52 180 38 188 24 184 C12 182 4 178 0 174 Z" fill="${hair}"/>`)}` })
        + shaded('M-62 106 L-58 74 C-98 74 -102 26 -62 26 C-54 2 -18 -2 0 14 C18 -2 54 2 62 26 C102 26 98 74 58 74 L62 106 Q0 90 -62 106 Z', white, `<path d="M-30 70 Q-36 50 -30 36 M2 68 V38 M32 70 Q40 52 34 38" stroke="${fold}" stroke-width="6" fill="none" stroke-linecap="round"/>`, 'M44 -10 Q72 50 46 110 H110 V-10 Z')
        + `<path d="M-63 84 Q0 68 63 84 L64 110 Q0 94 -64 110 Z" fill="#eef3f8"/><path d="M-63 101 Q0 85 63 101" stroke="${red}" stroke-width="8" fill="none"/>`,
      middle: () => shaded(TORSO, white, `<path d="M24 40 Q34 130 24 240" stroke="${fold}" stroke-width="5" fill="none"/>`)
        + [72, 106, 140].map(y => `<circle cx="-22" cy="${y}" r="7.5" fill="#39404f"/><circle cx="12" cy="${y}" r="7.5" fill="#39404f"/>`).join('')
        + `<path d="M-63 182 Q0 172 63 182 L60 240 V264 H-60 V240 Z" fill="${red}"/><path d="M-63 182 Q0 172 63 182 L62 194 Q0 184 -62 194 Z" fill="${tone(red, 0.78)}"/>
          <path d="M-36 0 H36 Q40 12 30 20 Q0 32 -30 20 Q-40 12 -36 0 Z" fill="${red}"/><path d="M-4 24 L-24 56 L-2 50 Z M4 24 L26 52 L6 52 Z" fill="${tone(red, 0.85)}"/><rect x="-10" y="16" width="20" height="16" rx="7" fill="${tone(red, 0.72)}"/>`
        + arm(-1, 'down', { sleeve: white, hand: skin, cuff: fold })
        + arm(1, 'in', { sleeve: white, hand: skin, cuff: fold, hold: `<path d="M-9 -6 Q0 0 9 -6" stroke="${skin}" stroke-width="12" stroke-linecap="round" fill="none"/>`,
          behind: `<g transform="rotate(-100)"><rect x="-6" y="-24" width="12" height="46" rx="6" fill="#39404f"/><g fill="none" stroke="#8b98a8" stroke-width="4.5"><path d="M0 -22 C-34 -56 -26 -84 0 -84 C26 -84 34 -56 0 -22 Z"/><path d="M0 -22 C-14 -56 -12 -84 0 -84 C12 -84 14 -56 0 -22 Z"/></g></g>` }),
      legs: () => legs('#ffffff', checks('#ffffff', '#39404f', 26, 'x="-80" y="0" width="160" height="200"'))
        + both(boot('#39404f', '#ffffff', 180, `<path d="M58 192 Q76 194 82 204" stroke="#77839a" stroke-width="5" fill="none" stroke-linecap="round"/>`))
        + `<path d="M-60 0 H60 L70 112 Q0 128 -70 112 Z" fill="${red}"/><path d="M34 0 H60 L70 112 Q56 116 42 118 Z" fill="#1c1040" opacity=".1"/><path d="M-32 34 H32 V62 Q32 78 16 78 H-16 Q-32 78 -32 62 Z" fill="${tone(red, 0.82)}"/><path d="M14 20 V44" stroke="#c98d4d" stroke-width="9" stroke-linecap="round"/><ellipse cx="14" cy="18" rx="10" ry="13" fill="#dba463"/><path d="M-32 42 H32" stroke="#ff8d84" stroke-width="5"/>`,
    });
  }
  {
    const amber = '#ffae12', shirt = '#3d6fb6', silver = '#eef3f6', leather = '#9a5a2b', skin = '#fbd5b5', hair = '#d9571e';
    const tape = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="19" fill="${silver}"/><path d="M${x} ${y} H${x + w} M${x} ${y + 19} H${x + w}" stroke="#c6820a" stroke-width="3"/>`;
    person('builder', 'Builder', ['yellow', 'orange'], {
      head: () => face({ skin, brow: tone(hair, 0.8), lashes: true, freckles: true,
        back: `<path d="M48 118 C96 110 116 140 108 176 C104 200 92 214 80 216 C88 196 80 172 58 164 Z" fill="${hair}"/><path d="M84 132 Q104 152 96 188" stroke="#f58a4e" stroke-width="5" fill="none" stroke-linecap="round"/>` + both(`<path d="M34 92 H64 Q74 120 66 146 L50 140 Z" fill="${hair}"/>`),
        over: `<path d="M-62 128 C-60 104 -40 98 0 98 C40 98 60 104 62 128 C44 118 20 112 0 112 C-20 112 -44 118 -62 128 Z" fill="${hair}"/>` })
        + shaded('M-70 100 C-72 46 -42 20 0 20 C42 20 72 46 70 100 Z', amber, `<path d="M-42 38 Q-56 62 -56 92" stroke="#ffe08a" stroke-width="8" fill="none" stroke-linecap="round"/>`, 'M36 10 Q58 60 46 110 H90 V10 Z')
        + `<path d="M-15 100 L-13 22 Q-12 12 0 12 Q12 12 13 22 L15 100 Z" fill="#ffc650"/><path d="M15 100 L13 22 Q12 14 4 12 L6 100 Z" fill="#c6820a" opacity=".5"/><path d="M-32 30 Q-36 64 -34 96 M32 30 Q36 64 34 96" stroke="#d98f08" stroke-width="5" fill="none"/>
          <path d="M-84 104 Q-82 94 -70 94 H70 Q82 94 84 104 Q84 114 72 113 Q0 102 -72 113 Q-84 114 -84 104 Z" fill="#e5950a"/>`,
      middle: () => shaded(TORSO, amber, `<path d="M-30 0 L0 66 L30 0 Z" fill="${shirt}"/>` + tape(-90, 128, 180) + tape(-90, 186, 180) + `<path d="M-52 10 V128 M52 10 V128" stroke="${silver}" stroke-width="19"/><path d="M0 62 V240" stroke="#c6820a" stroke-width="5"/>`)
        + `<path d="M-34 0 H34 L20 32 L0 14 L-20 32 Z" fill="${tone(shirt, 1.25)}"/><path d="M-14 0 H14 L0 13 Z" fill="${tone(skin, 0.9)}"/>`
        + arm(-1, 'down', { sleeve: shirt, hand: skin, cuff: tone(shirt, 1.35) })
        + arm(1, 'in', { sleeve: shirt, hand: skin, cuff: tone(shirt, 1.35), hold: `<path d="M-9 -6 Q0 0 9 -6" stroke="${skin}" stroke-width="12" stroke-linecap="round" fill="none"/>`,
          behind: `<g transform="rotate(-100)"><rect x="-7" y="-64" width="14" height="96" rx="6" fill="#d9a05b"/><path d="M-24 -82 H18 Q32 -82 36 -66 Q24 -70 18 -62 H-24 Q-30 -62 -30 -72 Q-30 -82 -24 -82 Z" fill="#6c7788"/><path d="M-24 -82 H18 Q26 -82 31 -76 H-29 Q-28 -82 -24 -82 Z" fill="#96a2b3"/></g>` }),
      legs: () => legs(amber, tape(-80, 118, 160)) + both(boot('#b06a33', '#4b3323', 164, `<path d="M4 164 H64 V176 H4 Z" fill="#d79052"/><path d="M26 184 L50 190 M26 194 L50 184 M28 202 L54 196" stroke="#ffe3bd" stroke-width="4" stroke-linecap="round"/>`))
        + `<path d="M-62 6 H62 V26 H-62 Z" fill="${leather}"/><rect x="-14" y="2" width="28" height="28" rx="5" fill="#dfe6ec"/><rect x="-6" y="9" width="12" height="14" fill="${leather}"/>
          <path d="M-52 58 L-52 18" stroke="#8b98a8" stroke-width="9"/><path d="M-62 14 A13 13 0 1 0 -42 14 L-46 24 H-58 Z" fill="#a9b5c3" transform="translate(0 -4)"/><rect x="33" y="-2" width="11" height="40" rx="5" fill="#e5392f"/><rect x="49" y="6" width="9" height="30" rx="2" fill="#ffe04a"/>
          <path d="M-68 34 H-28 V66 Q-28 76 -38 76 H-58 Q-68 76 -68 66 Z M68 34 H28 V66 Q28 76 38 76 H58 Q68 76 68 66 Z" fill="${tone(leather, 1.15)}"/><path d="M-68 34 H-28 V46 H-68 Z M68 34 H28 V46 H68 Z" fill="${tone(leather, 0.75)}"/>`,
    });
  }
  {
    const denim = '#4a86cf', deep = '#2f62a5', cloth = '#fff3ea', red = '#d63a34', straw = '#f2c75c', skin = '#f4bf98', hair = '#f1efe9', wellies = '#3f9b4a';
    person('farmer', 'Farmer', ['blue', 'yellow'], {
      head: () => face({ skin, brow: '#dcd7cc',
        back: both(`<path d="M38 96 H64 Q76 124 68 152 L52 150 Z" fill="${hair}"/>`),
        beard: `<path d="M-64 132 C-66 190 -42 224 0 224 C42 224 66 190 64 132 C58 156 42 162 30 162 Q0 150 -30 162 C-42 162 -58 156 -64 132 Z" fill="${hair}"/><path d="M-36 192 Q-26 206 -12 210 M36 192 Q26 206 12 210" stroke="#cfcabd" stroke-width="5" fill="none" stroke-linecap="round"/>`,
        over: `<path d="M-60 126 C-58 104 -40 98 0 98 C40 98 60 104 62 126 C44 116 20 113 0 113 C-20 113 -44 116 -60 126 Z" fill="#1c1040" opacity=".18"/><path d="M16 182 Q44 178 66 196" stroke="#c99a2e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M62 188 L76 192 M58 198 L74 204 M66 194 L82 200" stroke="#e0b23e" stroke-width="5" stroke-linecap="round"/>` })
        + `<path d="M-120 92 C-112 110 -66 116 0 116 C66 116 112 110 120 92 C124 78 96 84 62 84 H-62 C-96 84 -124 78 -120 92 Z" fill="${straw}"/><path d="M-120 92 C-112 110 -66 116 0 116 C66 116 112 110 120 92 C100 104 50 107 0 107 C-50 107 -100 104 -120 92 Z" fill="#cf9c34"/>`
        + shaded('M-58 92 C-58 40 -46 18 -24 20 Q0 32 24 20 C46 18 58 40 58 92 Q0 100 -58 92 Z', straw, `<path d="M-60 40 L60 52 M-60 58 L60 38 M-24 16 L-30 70 M24 16 L30 70 M0 24 V70" stroke="#d6a640" stroke-width="3.5"/><path d="M-62 66 Q0 76 62 66 V94 Q0 102 -62 94 Z" fill="${red}"/>`, 'M30 10 Q48 50 38 110 H80 V10 Z')
        + `<path d="M-112 90 Q-96 92 -80 91 M80 91 Q96 92 110 89 M-70 99 H-44 M44 99 H72" stroke="#d6a640" stroke-width="4" stroke-linecap="round" fill="none"/>`,
      middle: () => shaded(TORSO, cloth, checks(cloth, red, 28, 'x="-90" y="0" width="180" height="240"'))
        + `<path d="M-34 0 H34 L24 34 L0 14 L-24 34 Z" fill="${red}"/><path d="M-14 0 H14 L0 13 Z" fill="${tone(skin, 0.9)}"/>`
        + shaded('M-42 88 H42 L48 160 Q62 170 62 190 L60 240 V264 H-60 V240 L-62 190 Q-62 170 -48 160 Z', denim, '', 'M30 80 Q44 160 34 270 H80 V80 Z')
        + both(`<path d="M34 98 C42 60 50 40 54 18" stroke="${deep}" stroke-width="17" fill="none"/><circle cx="34" cy="100" r="9" fill="#ffcf33"/><circle cx="34" cy="100" r="4" fill="#c98d10"/>`)
        + `<path d="M-24 116 H24 V144 Q24 158 10 158 H-10 Q-24 158 -24 144 Z" fill="${deep}"/><path d="M-24 124 H24" stroke="#9cc4f2" stroke-width="3.5" stroke-dasharray="7 5"/>`
        + arm(-1, 'down', { sleeve: '#e0584f', hand: skin, cuff: cloth, band: `<path d="M71 92 L104 76 M76 124 L112 114 M78 60 Q96 92 102 142" stroke="${cloth}" stroke-opacity=".75" stroke-width="6" fill="none"/>` })
        + arm(1, 'in', { sleeve: '#e0584f', hand: skin, cuff: cloth, band: `<path d="M80 92 L110 78 M78 60 Q112 98 104 130" stroke="${cloth}" stroke-opacity=".75" stroke-width="6" fill="none"/>`, hold: `<path d="M-9 -6 Q0 0 9 -6" stroke="${skin}" stroke-width="12" stroke-linecap="round" fill="none"/>`,
          behind: `<g transform="rotate(-84)"><path d="M0 -20 C-10 -44 -30 -50 -34 -46 C-34 -36 -22 -24 -6 -18 C-10 -50 -4 -62 2 -64 C10 -56 10 -40 6 -18 C18 -40 32 -46 36 -42 C36 -32 22 -20 4 -14 Z" fill="#4fae4c"/><path d="M-20 -14 Q0 -26 20 -14 C18 20 8 44 0 58 C-8 44 -18 20 -20 -14 Z" fill="#ff8a2b"/><path d="M-14 4 H-2 M4 18 H12 M-10 30 H0" stroke="#d9660f" stroke-width="4" stroke-linecap="round"/></g>` }),
      legs: () => legs(denim, `<path d="M-50 0 Q-52 30 -66 36 M50 0 Q52 30 66 36" stroke="${deep}" stroke-width="5" fill="none"/><path d="M-60 12 V190 M60 12 V190" stroke="#9cc4f2" stroke-width="3.5" stroke-dasharray="8 6"/>`)
        + `<rect x="-52" y="76" width="36" height="36" rx="4" fill="${red}" transform="rotate(-6 -34 94)"/><path d="M-46 86 H-22 M-46 101 H-22 M-42 80 V108 M-27 80 V108" stroke="#ffd9cf" stroke-width="3.5" opacity=".85"/>`
        + both(boot(wellies, '#245c2c', 130, `<path d="M1 126 H67 Q70 126 70 131 V139 Q70 144 67 144 H1 Z" fill="#62bd69"/><path d="M50 152 V176" stroke="#8ad58c" stroke-width="6" stroke-linecap="round"/>`)) + `<ellipse cx="-70" cy="206" rx="9" ry="6" fill="#7a5230"/><ellipse cx="22" cy="204" rx="8" ry="5" fill="#7a5230"/><ellipse cx="-36" cy="196" rx="5" ry="4" fill="#7a5230"/>`,
    });
  }
  {
    const suit = '#2b2f3d', lime = '#b7e334', skin = '#9a5f3a', glass = '#7fd8f2';
    person('diver', 'Diver', ['green'], {
      head: () => `<path d="M92 24 V150 Q92 186 60 190 L30 188" stroke="${tone(lime, 0.72)}" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M92 24 V150 Q92 186 60 190" stroke="${lime}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M92 20 V44" stroke="#ff8a2b" stroke-width="18" stroke-linecap="round"/>`
        + shaded('M0 50 C54 50 78 88 76 138 C76 176 58 200 34 212 V240 H-34 V212 C-58 200 -76 176 -76 138 C-78 88 -54 50 0 50 Z', suit, `<path d="M-12 40 V100 H12 V40 Z" fill="${lime}"/><path d="M-50 74 Q-64 92 -66 116" stroke="#626a82" stroke-width="7" fill="none" stroke-linecap="round"/>`, 'M44 40 Q70 130 30 250 H90 V40 Z')
        + `<g transform="translate(0 16) scale(.9)">${face({ skin, neck: false, brow: '#2a1a14' }).replace(/<ellipse cx="62"[^>]*>/g, '').replace(/<path d="M62 138[^>]*>/g, '')}</g>`
        + `<path d="M-74 130 H-54 V154 H-74 Z M74 130 H54 V154 H74 Z" fill="#171a26"/><path d="M-60 112 Q-60 102 -48 102 H48 Q60 102 60 112 V152 Q60 170 42 170 H24 Q12 170 8 158 Q0 148 -8 158 Q-12 170 -24 170 H-42 Q-60 170 -60 152 Z" fill="${glass}" fill-opacity=".08" stroke="${lime}" stroke-width="10" stroke-linejoin="round"/><path d="M-46 126 L-36 114 M-46 142 L-24 115" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>`,
      middle: () => `<rect x="-52" y="4" width="40" height="120" rx="18" fill="#ff8a2b"/>` + both(`<path d="M28 20 C34 -2 56 -2 62 22 Z" fill="#ff8a2b"/>`)
        + shaded(TORSO, suit, `<path d="M-90 40 L-44 130 L-52 240 H-90 Z M90 40 L44 130 L52 240 H90 Z" fill="${lime}"/><path d="M0 0 V200" stroke="#626a82" stroke-width="5"/><path d="M-90 196 H90 V222 H-90 Z" fill="#171a26"/>`)
        + both(`<path d="M34 16 L44 196" stroke="#171a26" stroke-width="17"/><path d="M34 16 L44 196" stroke="#ff8a2b" stroke-width="5"/><rect x="31" y="92" width="20" height="14" rx="4" fill="#c9d2de"/>`)
        + `<path d="M-34 0 H34 L32 16 Q0 26 -32 16 Z" fill="#171a26"/><rect x="-40" y="118" width="80" height="17" rx="5" fill="#171a26"/><rect x="-10" y="114" width="20" height="25" rx="5" fill="#c9d2de"/><rect x="-16" y="194" width="32" height="30" rx="6" fill="#c9d2de"/><rect x="-7" y="201" width="14" height="16" rx="3" fill="#171a26"/>
          <path d="M-40 30 C-30 54 -14 54 -12 76" stroke="#0e111a" stroke-width="8" fill="none"/><circle cx="-12" cy="84" r="18" fill="#0e111a"/><circle cx="-12" cy="84" r="13" fill="#fff"/><path d="M-12 84 L-5 77" stroke="#e5392f" stroke-width="4" stroke-linecap="round"/>`
        + arm(-1, 'down', { sleeve: suit, hand: skin, cuff: lime, band: `<path d="M76 76 Q92 108 94 144" stroke="${lime}" stroke-width="8" fill="none" stroke-linecap="round"/>` })
        + arm(1, 'down', { sleeve: suit, hand: skin, cuff: lime, band: `<path d="M76 76 Q92 108 94 144" stroke="${lime}" stroke-width="8" fill="none" stroke-linecap="round"/>` }),
      legs: () => legs(suit, `<path d="M-72 0 L-48 90 L-54 200 H-90 V0 Z M72 0 L48 90 L54 200 H90 V0 Z" fill="${lime}"/>`)
        + both(`<rect x="15" y="86" width="36" height="34" rx="12" fill="#454b5e"/><path d="M8 166 H62 L60 184 L112 214 Q118 226 104 227 H10 Q0 227 2 214 Z" fill="${lime}"/><path d="M8 166 H62 L60 184 Q34 196 8 184 Z" fill="#171a26"/><path d="M34 200 L44 220 M52 196 L70 220 M22 202 V220" stroke="${tone(lime, 0.68)}" stroke-width="6" stroke-linecap="round"/><path d="M4 218 H114 Q114 227 104 227 H10 Q2 227 4 218 Z" fill="${tone(lime, 0.68)}"/>`),
    });
  }
  {
    const brown = '#8d5430', deep = '#643619', wool = '#fbeed6', khaki = '#d6b67e', skin = '#e2ab7c', hair = '#4a2a1c', scarf = '#f8f9fc';
    person('pilot', 'Pilot', ['orange'], {
      head: () => face({ skin, brow: hair, lashes: true,
        back: both(`<path d="M34 110 C88 110 84 160 92 184 C100 206 84 226 62 224 C44 222 40 204 46 190 Z" fill="${hair}"/><path d="M76 160 Q88 190 74 212" stroke="#7d4d37" stroke-width="5" fill="none" stroke-linecap="round"/>`) })
        + shaded('M0 30 C50 30 76 62 76 110 L78 178 Q78 190 66 190 Q54 190 52 178 L50 128 Q42 104 0 104 Q-42 104 -50 128 L-52 178 Q-54 190 -66 190 Q-78 190 -78 178 L-76 110 C-76 62 -50 30 0 30 Z', brown, `<path d="M0 26 V104" stroke="${deep}" stroke-width="4" stroke-dasharray="8 5"/>`, 'M40 20 Q76 60 62 200 H90 V20 Z')
        + `<path d="M-50 128 Q-42 104 0 104 Q42 104 50 128" stroke="${wool}" stroke-width="10" fill="none" stroke-linecap="round"/>${both(`<circle cx="65" cy="152" r="11" fill="${deep}"/><circle cx="65" cy="152" r="5" fill="#ffcf33"/>`)}
          <path d="M-76 84 Q0 62 76 84" stroke="${deep}" stroke-width="13" fill="none"/>${both(`<ellipse cx="31" cy="70" rx="31" ry="25" fill="#c98d10"/><ellipse cx="31" cy="69" rx="30" ry="24" fill="#ffcf33"/><ellipse cx="31" cy="69" rx="22" ry="17" fill="#6fc4e8"/>`)}<path d="M18 72 L30 58 M28 76 L40 62 M-44 72 L-32 58 M-34 76 L-22 62" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>`,
      middle: () => shaded(TORSO, brown, `<path d="M0 40 V240" stroke="#ffcf33" stroke-width="6" stroke-dasharray="6 4"/><path d="M-58 150 L-26 142 M58 150 L26 142" stroke="${deep}" stroke-width="6" stroke-linecap="round"/><rect x="-90" y="214" width="180" height="56" fill="${deep}"/>`)
        + `<path d="M-36 0 H36 C44 12 62 16 64 30 C60 52 40 62 22 74 C12 62 6 50 0 50 C-6 50 -12 62 -22 74 C-40 62 -60 52 -64 30 C-62 16 -44 12 -36 0 Z" fill="${wool}"/><path d="M-50 32 Q-42 40 -36 34 M50 32 Q42 40 36 34 M-30 54 Q-24 58 -20 52 M30 54 Q24 58 20 52" stroke="#e0c99f" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M-34 0 H34 Q38 16 24 24 Q0 34 -24 24 Q-38 16 -34 0 Z" fill="${scarf}"/><path d="M-6 26 Q-30 60 -14 104 L8 98 Q-4 60 12 28 Z" fill="${scarf}"/><path d="M-20 12 Q0 22 22 10 M-8 46 Q-14 70 -6 96" stroke="#c9d3e2" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M44 104 L32 100 Q22 92 12 92 Q18 108 34 110 Q44 118 54 110 Q70 108 76 92 Q66 92 56 100 Z" fill="#ffcf33" stroke="#c98d10" stroke-width="3" stroke-linejoin="round" transform="translate(-2 14)"/>`
        + arm(-1, 'down', { sleeve: brown, hand: skin, cuff: wool })
        + arm(1, 'in', { sleeve: brown, hand: skin, cuff: wool, hold: `<path d="M-9 -6 Q0 0 9 -6" stroke="${skin}" stroke-width="12" stroke-linecap="round" fill="none"/>`,
          behind: `<g transform="rotate(-90) translate(-14 -18)"><path d="M28 -14 L40 -40 Q52 -42 52 -34 L48 -4 Z" fill="#b32a22"/><path d="M-50 -6 Q-50 -22 -32 -24 L10 -22 L50 -14 Q56 -4 46 0 L-6 16 H-34 Q-50 12 -50 -6 Z" fill="#e5392f"/><path d="M-50 -2 Q-48 14 -34 16 H-6 L46 0 Q20 4 -50 -2 Z" fill="#b32a22"/><path d="M-16 -23 Q-12 -38 2 -38 Q14 -36 16 -21 Z" fill="#bfe9fb" stroke="#fff" stroke-width="3"/><path d="M-30 -2 H6 L24 14 H-20 Z" fill="#ffcf33"/><circle cx="36" cy="-10" r="5" fill="#fff"/><ellipse cx="-55" cy="-5" rx="5" ry="27" fill="#f4f7fa"/><circle cx="-54" cy="-5" r="6" fill="#ffcf33"/></g>` }),
      legs: () => shaded('M-60 0 C-72 20 -92 52 -84 92 C-80 116 -66 124 -62 136 L-62 190 H-9 L-4 78 Q0 68 4 78 L9 190 H62 L62 136 C66 124 80 116 84 92 C92 52 72 20 60 0 Z', khaki, `<path d="M0 66 V192" stroke="#1c1040" stroke-opacity=".22" stroke-width="4"/><path d="M-66 44 Q-58 76 -66 108 M66 44 Q58 76 66 108" stroke="#b08e52" stroke-width="5" fill="none" stroke-linecap="round"/>`, 'M44 -10 Q66 90 42 200 L100 200 V-10 Z M-5 74 Q-12 140 -22 200 L0 200 V74 Z')
        + `<rect x="-61" y="0" width="122" height="16" fill="${deep}"/><rect x="-14" y="-1" width="28" height="20" rx="4" fill="#ffcf33"/><rect x="-7" y="5" width="14" height="9" fill="${deep}"/>`
        + both(boot(brown, '#3d2110', 122, `<path d="M2 118 H67 V134 H2 Z" fill="${wool}"/><path d="M6 164 H64 M6 184 H62" stroke="${deep}" stroke-width="7"/><rect x="40" y="157" width="14" height="14" rx="3" fill="#ffcf33"/><rect x="40" y="177" width="14" height="14" rx="3" fill="#ffcf33"/>`)),
    });
  }
  {
    const smock = '#a869d6', deep = '#7c41ad', skin = '#cf9160', hair = '#2b1d22', pink = '#ff5fa2';
    const splat = (x, y, r, c) => `<path d="M${x - r} ${y} q0 ${-r} ${r} ${-r} q${r * 0.5} ${-r * 0.3} ${r * 0.9} ${r * 0.4} q${r * 0.7} ${r * 0.5} 0 ${r * 1.1} q${-r * 0.3} ${r} ${-r} ${r * 0.6} q${-r} 0 ${-r * 0.9} ${-r * 1.1} Z" fill="${c}"/>`;
    person('artist', 'Artist', ['purple', 'pink'], {
      head: () => face({ skin, brow: hair,
        back: both([[58, 104, 20], [70, 124, 18], [70, 146, 15]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hair}"/>`).join('')),
        beard: `<path d="M-15 196 Q0 188 15 196 Q16 220 0 222 Q-16 220 -15 196 Z" fill="${hair}"/>`,
        over: [[-46, 104, 15], [-26, 96, 16], [-4, 94, 16], [18, 96, 16], [40, 102, 16]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hair}"/>`).join('') + `<path d="M-52 102 Q-46 94 -38 98 M-8 94 Q0 88 8 94 M34 98 Q42 94 48 102" stroke="#5b4249" stroke-width="4" fill="none" stroke-linecap="round"/>` })
        + `<path d="M6 30 Q4 14 16 8" stroke="${tone(pink, 0.7)}" stroke-width="9" stroke-linecap="round" fill="none"/>`
        + shaded('M-66 88 C-76 60 -44 24 10 24 C68 24 112 50 104 78 C100 94 78 96 60 92 Q0 76 -56 98 Q-64 98 -66 88 Z', pink, `<path d="M-34 52 Q-10 36 22 36" stroke="#ffb0d1" stroke-width="8" fill="none" stroke-linecap="round"/>`, 'M60 20 Q96 50 64 100 H120 V20 Z')
        + `<path d="M-64 92 Q0 70 62 88" stroke="${tone(pink, 0.7)}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M34 164 l10 -7 l4 9 l-9 6 Z" fill="#3aa0f0"/>`,
      middle: () => shaded(TORSO, smock, `<path d="M-32 60 Q-40 150 -30 240 M30 180 Q36 210 30 240" stroke="${deep}" stroke-width="5" fill="none" stroke-linecap="round"/>` + splat(-40, 110, 14, '#ffcf33') + splat(-18, 196, 15, '#3aa0f0') + splat(34, 84, 11, '#45c46a') + splat(44, 206, 11, pink) + splat(-46, 166, 8, '#ff8a2b'))
        + `<path d="M-34 0 H34 Q52 10 48 30 Q20 46 0 24 Q-20 46 -48 30 Q-52 10 -34 0 Z" fill="#fff7fb"/><path d="M0 24 C-26 18 -40 34 -34 50 C-20 54 -6 44 0 34 C6 44 20 54 34 50 C40 34 26 18 0 24 Z" fill="${pink}"/><rect x="-8" y="21" width="16" height="17" rx="6" fill="${tone(pink, 0.72)}"/>`
        + arm(-1, 'in', { sleeve: smock, hand: skin, cuff: '#fff7fb',
          behind: `<g transform="rotate(-90) scale(-1 1) translate(16 -10) scale(1.22)"><path d="M-50 2 C-50 -30 -14 -44 18 -36 C50 -28 58 2 42 20 C32 30 22 18 12 24 C4 30 10 40 -8 40 C-34 40 -50 24 -50 2 Z" fill="#e7b777"/><path d="M-50 2 C-50 24 -34 40 -8 40 C10 40 4 30 12 24 C22 18 32 30 42 20 C36 34 24 28 14 33 C8 40 8 47 -8 47 C-36 47 -52 26 -50 2 Z" fill="#b9853f"/><circle cx="-32" cy="2" r="10" fill="#e5392f"/><circle cx="-20" cy="-18" r="10" fill="#ffcf33"/><circle cx="4" cy="-25" r="10" fill="#45c46a"/><circle cx="28" cy="-18" r="10" fill="#3aa0f0"/></g>` })
        + arm(1, 'hold', { sleeve: smock, hand: skin, cuff: '#fff7fb', hold: `<g transform="rotate(-20) translate(0 4)"><rect x="-4" y="-34" width="8" height="54" rx="4" fill="#e7b777"/><rect x="-6" y="16" width="12" height="11" fill="#c9d2de"/><path d="M-7 27 H7 Q9 38 0 47 Q-9 38 -7 27 Z" fill="#3aa0f0"/></g><path d="M-10 0 Q0 6 11 -2" stroke="${skin}" stroke-width="10" stroke-linecap="round" fill="none"/>` }),
      legs: () => legs('#5c4a8f', splat(-34, 130, 12, '#ffcf33') + splat(40, 148, 10, pink) + splat(30, 110, 7, '#3aa0f0') + splat(-46, 158, 7, '#45c46a') + `<path d="M-64 176 H-8 V192 H-64 Z M64 176 H8 V192 H64 Z" fill="#8672c4"/>`)
        + both(boot(pink, '#ffffff', 190, `<path d="M70 200 Q90 200 92 214 H66 Z" fill="#fff"/><path d="M28 196 L50 200 M28 206 L50 196" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`))
        + `<path d="M-60 0 C-66 20 -76 48 -80 76 Q-60 90 -40 80 Q-20 92 0 82 Q20 92 40 80 Q60 90 80 76 C76 48 66 20 60 0 Z" fill="${smock}"/><path d="M36 0 H60 C66 20 76 48 80 76 Q62 90 42 81 Z" fill="#1c1040" opacity=".1"/><path d="M-30 0 Q-34 40 -40 78 M0 0 V80 M30 0 Q34 40 40 78" stroke="${deep}" stroke-width="5" fill="none"/>${splat(-54, 50, 11, pink)}${splat(18, 40, 12, '#45c46a')}${splat(56, 56, 8, '#ffcf33')}`,
    });
  }
  const ROWS = ['head', 'middle', 'legs'];
  const PAPER = { yellow: '#ffd84d', blue: '#73c8f5', green: '#8ed46b', pink: '#f99cc4', orange: '#ffab63', purple: '#b9a0f2' }, PLAIN = '#b9dcea';
  const shadow = y => `<ellipse cy="${y + 224}" rx="102" ry="10" fill="#1c1040" opacity=".18"/>`;
  const floor = colour => `<path d="M-130 200 H130 V240 H-130 Z" fill="${tone(colour, 0.84)}"/>${shadow(0)}`;
  const bigHead = p => `<g transform="scale(1.07)">${p.head()}</g>`;   // drawn a little small, so there's room for the hats
  // one tile
  const tilePicture = (p, row, colour) => `<svg viewBox="-130 0 ${TILE_W} ${TILE_H}"><rect x="-131" y="-1" width="262" height="242" fill="${colour}"/>${row === 2 ? floor(colour) : ''}${row ? p[ROWS[row]]() : bigHead(p)}</svg>`;
  // the whole person, in layers that move when they jump: the head at the back, then the middle, then the legs. No background, so they can jump out of their card
  const wholePicture = p => `<svg viewBox="-130 0 ${TILE_W} ${TILE_H * 3}">${shadow(480)}<g class="duBody"><g class="duUpper"><g class="duHead">${bigHead(p)}</g><g transform="translate(0 240)">${p.middle()}</g></g><g transform="translate(0 480)">${p.legs()}</g></g></svg>`;
  const cardBackground = colour => `linear-gradient(${colour} 94.4%, ${tone(colour, 0.84)} 94.4%)`;   // with the floor

  /* ---------- the game ---------- */
  const LINES = { start: 'Mix and match!', go: 'Put the people back together!', done: 'You did it!' };
  for (const p of PEOPLE) LINES[p.id] = p.name + '!';
  const LEVELS = { 1: { people: 3, colours: true }, 2: { people: 4, colours: true }, 3: { people: 5 } };
  const TOO_ALIKE = [['firefighter', 'chef']];   // both red below the waist, so never together when there are no background colours
  const TOP = 44;          // room at the top for the dots that show games left
  const IDLE = 12000;      // how long with no touch before a hint
  const GAP = 9;           // between the tiles of a column
  const SLIDE = 260;       // how long a swap takes, ms
  const CSS = `
  .du { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 100% at 50% 0%, #b0446f, #6a2147); touch-action: none; user-select: none; -webkit-user-select: none; }
  .du svg { display: block; width: 100%; height: 100%; pointer-events: none; }
  .du .duSlot { position: absolute; border-radius: 22px; background: rgba(40,5,30,.28); }
  .du .duTile { position: absolute; left: 0; top: 0; cursor: pointer; will-change: transform; transition: transform ${SLIDE}ms cubic-bezier(.3,.9,.4,1); }
  .du .duTile.duHeld { transition: none; }
  .du .duTile.duOver { transition: transform .12s; }
  .du .duFace { width: 100%; height: 100%; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 8px rgba(30,0,20,.35); }
  .du .duTile::after { content: ''; position: absolute; inset: -5px; border-radius: 20px; border: 6px solid #fff; opacity: 0; transition: opacity .12s; pointer-events: none; }
  .du .duTile.duOver::after, .du .duTile.duPicked::after { opacity: 1; }
  .du .duTile.duPicked::after { border-color: #ffe04a; }
  .du .duTile.duHeld .duFace { box-shadow: 0 16px 24px rgba(30,0,20,.45); }
  .du .duTile.duPicked .duFace { animation: duPicked .8s ease-in-out infinite; }
  @keyframes duPicked { 50% { transform: scale(.95); } }
  .du .duTile.duWiggle .duFace { animation: duWiggle .5s ease-in-out 4; }
  @keyframes duWiggle { 25% { transform: rotate(-5deg) scale(1.04); } 75% { transform: rotate(5deg) scale(1.04); } }
  .du .duTile.duNope .duFace { animation: duNope .35s; }
  @keyframes duNope { 25% { transform: translateX(-7px); } 50% { transform: translateX(7px); } 75% { transform: translateX(-5px); } }
  .du .duCard { position: absolute; border-radius: 16px; outline: 6px solid #fff; box-shadow: 0 8px 18px rgba(30,0,20,.45); animation: duSnap .35s; }
  @keyframes duSnap { 0% { transform: scale(.97); } 50% { transform: scale(1.05); } }
  .du .duCard svg { overflow: visible; }
  .du .duLaugh { display: none; }
  .du .duHappy .duLaugh { display: inline; } .du .duHappy .duSmile { display: none; }
  .du .duBody { transform-origin: 0 704px; } .du .duUpper { transform-origin: 0 480px; } .du .duHead { transform-origin: 0 232px; } .du .duArm { transform-origin: 63px 48px; }
  .du .duHappy .duBody { animation: duHop .5s ease-in-out 3; }
  @keyframes duHop { 0%, 100% { transform: scaleY(1); } 15% { transform: scaleY(.96); } 50% { transform: translateY(-26px) scaleY(1.02); } 85% { transform: scaleY(.97); } }
  .du .duHappy .duArm { animation: duSwing .25s ease-in-out 6 alternate; }
  @keyframes duSwing { to { transform: rotate(-16deg); } }
  .du .duDance .duBody, .du .duDance .duUpper, .du .duDance .duHead, .du .duDance .duArm { animation-duration: .6s; animation-iteration-count: infinite; animation-timing-function: ease-in-out; animation-delay: calc(var(--i) * -.17s); animation-direction: normal; }
  .du .duDance .duBody { animation-name: duHop; }
  .du .duDance .duUpper { animation-name: duSway; animation-duration: 1.2s; }
  .du .duDance .duHead { animation-name: duNod; animation-duration: 1.2s; }
  .du .duDance .duArm { animation-name: duFlap; }
  @keyframes duSway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
  @keyframes duNod { 0%, 100% { transform: rotate(5deg); } 50% { transform: rotate(-5deg); } }
  @keyframes duFlap { 0%, 100% { transform: none; } 50% { transform: rotate(-20deg); } }
  `;
  let st = null, waiting = [];   // waiting: who hasn't had a turn lately, so games in a row have different people
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // say something, waiting for it to finish, but between lo and hi ms whatever the voice does
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
  const orders = list => list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [x, ...rest]));

  function choosePeople(n, plain) {
    const chosen = [], clash = p => plain && TOO_ALIKE.some(pair => pair.includes(p.id) && chosen.some(c => pair.includes(c.id)));
    while (chosen.length < n) {
      let next = waiting.find(p => !chosen.includes(p) && !clash(p));
      if (!next) { waiting = [...waiting, ...shuffle(PEOPLE.filter(p => !waiting.includes(p)))]; next = waiting.find(p => !chosen.includes(p) && !clash(p)); }
      waiting.splice(waiting.indexOf(next), 1); chosen.push(next);
    }
    return chosen;
  }
  // a different background colour for each, none of them too like that person's uniform
  function chooseColours(people) {
    for (;;) { const names = shuffle(Object.keys(PAPER)); if (people.every((p, i) => !p.avoid.includes(names[i]))) return people.map((p, i) => PAPER[names[i]]); }
  }
  // the three rows, mixed so that no column has two tiles of the same person (with only two people, so that none is finished)
  function mix(n) {
    const all = Array.from({ length: n }, (_, i) => i);
    for (;;) { const rows = ROWS.map(() => shuffle(all)); if (all.every(c => { const kinds = new Set(rows.map(r => r[c])).size; return n > 2 ? kinds === 3 : kinds > 1; })) return rows; }
  }
  const at = (s, row, col) => s.tiles.find(t => t.row === row && t.col === col);
  const whole = (s, col) => [1, 2].every(row => at(s, row, col).person === at(s, 0, col).person);
  // the fewest swaps that would finish it from here: every way the people could stand in the open columns is tried
  function swapsLeft(s) {
    const open = s.cols.map((_, c) => c).filter(c => !s.cols[c].done && !whole(s, c)), here = open.map(c => at(s, 0, c).person);
    let best = Infinity;
    for (const order of orders(here)) {
      let swaps = 0;
      for (let row = 0; row < 3 && swaps < best; row++) {
        const now = open.map(c => at(s, row, c).person);
        for (let i = 0; i < now.length; i++) if (now[i] !== order[i]) { const j = now.indexOf(order[i], i); [now[i], now[j]] = [now[j], now[i]]; swaps++; }
      }
      best = Math.min(best, swaps);
    }
    return best;
  }

  async function start(o) {
    stop();
    if (!document.getElementById('duCss')) { const c = document.createElement('style'); c.id = 'duCss'; c.textContent = CSS; document.head.appendChild(c); }
    const level = LEVELS[o.level] || LEVELS[1], n = clamp(Math.round(+o.people) || level.people, 2, 6);
    const wrap = document.createElement('div'); wrap.className = 'du'; o.root.appendChild(wrap);
    const people = choosePeople(n, !level.colours), colours = level.colours ? chooseColours(people) : people.map(() => PLAIN);
    const s = st = { o, wrap, people, colours, ready: false, drag: null, picked: null, needless: 0, z: 10, last: Date.now(), talk: Promise.resolve() };
    const add = (name, html = '') => { const el = document.createElement('div'); el.className = name; el.innerHTML = html; wrap.appendChild(el); return el; };
    s.add = add;
    s.cols = people.map(() => ({ slot: add('duSlot'), done: false, joined: false, card: null }));
    s.tiles = mix(n).flatMap((order, row) => order.map((who, col) => ({ row, col, person: people[who].id, colour: colours[who], el: add('duTile', `<div class="duFace">${tilePicture(people[who], row, colours[who])}</div>`) })));
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) { letGo(s); layout(s); } }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => down(s, e));
    wrap.addEventListener('pointermove', e => move(s, e));
    wrap.addEventListener('pointerup', e => up(s, e));
    wrap.addEventListener('pointercancel', e => up(s, e));
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    layout(s);
    // the tiles drop in, a row at a time
    for (const t of s.tiles) { t.el.classList.add('duHeld'); t.el.style.transform = `translate(${s.x[t.col]}px, ${-s.h - 30}px)`; }
    wrap.getBoundingClientRect();
    s.talk = (async () => { await spoken(o.say(LINES.start), 900, 2500); if (st === s) await spoken(o.say(LINES.go), 0, 3000); })();
    for (const row of [2, 1, 0]) {
      for (const t of s.tiles) if (t.row === row) { t.el.classList.remove('duHeld'); place(s, t); }
      o.sfx('pop'); await sleep(220); if (st !== s) return;
    }
    await sleep(SLIDE); if (st !== s) return;
    s.ready = true; s.last = Date.now();
    s.idle = setInterval(() => idle(s), 1000);
  }

  /* ---------- sizes: everything is worked out again if the screen changes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight, n = s.cols.length; if (!W || !H) return;
    const between = clamp(W * 0.02, 10, 34), side = Math.max(14, W * 0.015);
    const w = s.w = Math.floor(Math.min((W - 2 * side - (n - 1) * between) / n, (H - TOP - 26 - 2 * GAP) / 3 * TILE_W / TILE_H)), h = s.h = Math.round(w * TILE_H / TILE_W);
    const room = Math.min((W - n * w) / (n + 1), w * 0.35), left = (W - n * w - (n - 1) * room) / 2, top = TOP + (H - TOP - 12 - 3 * h - 2 * GAP) / 2;
    s.x = s.cols.map((_, c) => Math.round(left + c * (w + room))); s.y = [0, 1, 2].map(r => Math.round(top + r * (h + GAP)));
    for (const t of s.tiles) { t.el.style.width = w + 'px'; t.el.style.height = h + 'px'; place(s, t); }
    s.cols.forEach((col, c) => {
      Object.assign(col.slot.style, { left: s.x[c] - 7 + 'px', top: s.y[0] - 7 + 'px', width: w + 14 + 'px', height: 3 * h + 2 * GAP + 14 + 'px' });
      if (col.card) placeCard(s, c);
    });
  }
  const placeCard = (s, c) => Object.assign(s.cols[c].card.style, { left: s.x[c] + 'px', top: s.y[0] + GAP + 'px', width: s.w + 'px', height: 3 * s.h + 'px' });
  // where a tile is: in its place, or under the finger. The tiles of a finished column close up
  function place(s, t) {
    const d = s.drag && s.drag.tile === t ? s.drag : null, close = s.cols[t.col].joined ? (1 - t.row) * GAP : 0;
    t.el.style.transform = `translate(${(s.x[t.col] + (d ? d.dx : 0)).toFixed(1)}px, ${(s.y[t.row] + close + (d ? d.dy - 12 : 0)).toFixed(1)}px)` + (d ? ' scale(1.07)' : t === (s.drag && s.drag.over) ? ' scale(.93)' : '');
  }

  /* ---------- dragging and tapping ---------- */
  const where = (s, e) => { const r = s.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function nudge(t, name) { t.el.classList.remove('duWiggle', 'duNope'); void t.el.offsetWidth; t.el.classList.add(name); }
  function pick(s, t) { if (s.picked) s.picked.el.classList.remove('duPicked'); s.picked = t; if (t) t.el.classList.add('duPicked'); }
  // whatever is being dragged goes back to its place
  function letGo(s) {
    const d = s.drag; if (!d) return;
    s.drag = null; d.tile.el.classList.remove('duHeld'); place(s, d.tile);
    if (d.over) { d.over.el.classList.remove('duOver'); place(s, d.over); }
  }
  function down(s, e) {
    if (st !== s || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault(); s.last = Date.now(); if (!s.ready) return;
    /* One tile at a time. A tile that's being dragged isn't disturbed by another finger or a palm; one that's only being
       rested on is let go. A first finger (isPrimary) means the one before has left the screen, seen or not. */
    if (s.drag) { if (s.drag.far > s.w * 0.18 && !e.isPrimary) return; letGo(s); }
    const q = where(s, e), col = s.x.findIndex(x => q.x > x - 8 && q.x < x + s.w + 8), row = s.y.findIndex(y => q.y > y - 5 && q.y < y + s.h + 5);
    if (col < 0 || row < 0 || s.cols[col].done) return;
    const t = at(s, row, col);
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    s.drag = { tile: t, id: e.pointerId, from: q, dx: 0, dy: 0, far: 0, over: null };
    t.el.classList.remove('duWiggle', 'duNope'); t.el.classList.add('duHeld'); t.el.style.zIndex = ++s.z;
    s.o.sfx('pop'); place(s, t);
  }
  function move(s, e) {
    const d = s.drag; if (!d || d.id !== e.pointerId) return;
    s.last = Date.now();
    const q = where(s, e); d.dx = q.x - d.from.x; d.dy = q.y - d.from.y; d.far = Math.max(d.far, Math.hypot(d.dx, d.dy));
    const over = target(s, d, q);
    if (over !== d.over) {
      const was = d.over; d.over = over;
      if (was) { was.el.classList.remove('duOver'); place(s, was); }
      if (over) { over.el.classList.add('duOver'); place(s, over); }
    }
    place(s, d.tile);
  }
  // the tile it would swap with if it was let go now: the one it mostly covers, or the one under the finger, in its own row
  function target(s, d, q) {
    const t = d.tile; if (Math.abs(d.dy) > s.h * 0.95) return null;
    let col = s.x.findIndex(x => Math.abs(s.x[t.col] + d.dx - x) < s.w * 0.55);
    if (col < 0 || col === t.col) col = s.x.findIndex(x => q.x > x && q.x < x + s.w);
    return col < 0 || col === t.col || s.cols[col].done ? null : at(s, t.row, col);
  }
  function up(s, e) {
    const d = s.drag; if (!d || d.id !== e.pointerId) return;
    const { tile, over } = d, tap = !over && d.far < Math.max(16, s.w * 0.18) && e.type !== 'pointercancel';
    s.last = Date.now(); letGo(s);
    if (st !== s || !s.ready || e.type === 'pointercancel') return;
    if (over) { pick(s, null); swap(s, tile, over); return; }
    if (!tap) return;
    const first = s.picked;
    if (!first || (first !== tile && first.row !== tile.row)) { pick(s, tile); return; }   // the first tap, or a change of mind: another row
    pick(s, null);
    if (first !== tile) swap(s, first, tile);
  }
  function swap(s, a, b) {
    const before = swapsLeft(s);
    [a.col, b.col] = [b.col, a.col];
    const beside = t => s.tiles.some(x => x !== t && x.col === t.col && x.person === t.person);   // in with another tile of the same person
    if (swapsLeft(s) >= before && !beside(a) && !beside(b)) s.needless++;
    a.el.style.zIndex = ++s.z; place(s, a); place(s, b); s.o.sfx('squeak');
    for (const t of [a, b]) if (whole(s, t.col)) finishColumn(s, t.col);
  }

  /* ---------- a column that matches ---------- */
  async function finishColumn(s, c) {
    const col = s.cols[c], i = s.people.findIndex(p => p.id === at(s, 0, c).person), mine = s.tiles.filter(t => t.col === c);
    col.done = true;   // locked from now on
    if (s.picked && s.picked.col === c) pick(s, null);
    const last = s.cols.every(x => x.done); if (last) { s.ready = false; clearInterval(s.idle); letGo(s); }
    await sleep(SLIDE); if (st !== s) return;
    col.joined = true; mine.forEach(t => place(s, t));
    await sleep(160); if (st !== s) return;
    col.card = s.add('duCard duHappy', wholePicture(s.people[i])); col.card.style.background = cardBackground(s.colours[i]); col.card.style.setProperty('--i', c); placeCard(s, c);
    mine.forEach(t => { t.el.style.visibility = 'hidden'; });
    s.o.sfx('home'); s.o.burst(col.card);
    setTimeout(() => st === s && !s.dancing && col.card.classList.remove('duHappy'), 1700);
    // one name at a time
    s.talk = s.talk.then(() => st === s && spoken(s.o.say(LINES[s.people[i].id]), 900, 2200));
    if (last) finish(s);
  }
  async function finish(s) {
    await sleep(900); if (st !== s) return;
    await s.talk; if (st !== s) return;
    s.dancing = true;
    for (const col of s.cols) if (col.card) col.card.classList.add('duHappy', 'duDance');
    s.o.sfx('home'); s.cols.forEach((col, c) => setTimeout(() => st === s && col.card && s.o.burst(col.card), c * 160));
    await spoken(s.o.say(LINES.done), 3200, 4200); if (st !== s) return;
    const o = s.o, r = { tries: 1 + s.needless, people: s.people.map(p => p.name) }; stop(); o.onDone(r);
  }
  // nobody has touched it for a while: two tiles that belong together wiggle, from a person who's nearly there if there is one
  function idle(s) {
    if (st !== s || s.o.hint === false || s.drag || !s.ready || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now() - IDLE / 2;   // again in half the time
    const pairs = [];
    for (const a of s.tiles) for (const b of s.tiles) if (a.row < b.row && a.person === b.person && a.col !== b.col) {
      const third = s.tiles.find(t => t.person === a.person && t !== a && t !== b); pairs.push({ a, b, near: third.col === a.col || third.col === b.col });
    }
    const best = pairs.filter(p => p.near), pair = shuffle(best.length ? best : pairs)[0]; if (!pair) return;
    nudge(pair.a, 'duWiggle'); nudge(pair.b, 'duWiggle');
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.idle); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.DressUp = { start, stop, LINES, LEVELS, PEOPLE: PEOPLE.map(p => ({ id: p.id, name: p.name })), _people: PEOPLE, _paper: PAPER, _plain: PLAIN, _tilePicture: tilePicture, _wholePicture: wholePicture, _cardBackground: cardBackground, _swapsLeft: swapsLeft, _st: () => st };
})();
