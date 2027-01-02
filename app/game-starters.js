/* What each game with an engine of its own is given when it starts: its level, its picture, its settings. */
'use strict';

/* Line-up games: the numbers or letters sit on their homes in the middle of the screen, wake up into little
   animals and scatter; the child carries each one home. A whole round is one game. Each one placed is logged
   like an answer: wrong = drops on the wrong home, picks = which homes. The faint hints in the homes fade over
   a number of rounds of that game. */
const BUG_RANGES = { '0-5': [0, 1, 2, 3, 4, 5], '1-5': [1, 2, 3, 4, 5], '0-9': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], '1-10': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], '0-10': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
const LINEUPS = {
  numbers: { p: 'bugs', items: async () => BUG_RANGES[S.bugsRange] || BUG_RANGES['0-10'] },
  // the harder number levels. Kept as a kind of their own, so progress and fading hints are counted apart from 0 to 10
  hundred: { p: 'bugs', items: async level => {
    if (level === 2) return [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    const from = 10 * Math.floor(Math.random() * 10);           // eleven in a row: 0-10, 10-20 ... 90-100
    return Array.from({ length: 11 }, (_, i) => from + i);
  } },
  // the whole alphabet has homes along the top and bottom; each level adds more letters: A-C, A-F, then all
  letters: { p: 'abc', layout: 'edges', homes: lc => lc ? GLYPHS.lower : GLYPHS.letters, phases: lc => {
    const L = lc ? GLYPHS.lower : GLYPHS.letters, lv = [S.abcL1 && L.slice(0, 3), S.abcL2 && L.slice(0, 6), S.abcL3 && L].filter(Boolean);
    return lv.length ? lv : [L.slice(0, 3)];
  } },
};
const lineupRounds = {};
const lineHint = kind => { const p = LINEUPS[kind].p, r = lineupRounds[kind] || 0;
  return !S[p + 'HintFade'] ? 1 : S[p + 'FadeRounds'] <= 0 ? 0 : Math.max(0, 1 - r / S[p + 'FadeRounds']); };
const lineHintText = kind => { const p = LINEUPS[kind].p, r = lineupRounds[kind] || 0;
  return !S[p + 'HintFade'] ? 'Hints always show.' : S[p + 'FadeRounds'] <= 0 ? 'No hints: just the boxes.'
    : `Hints at ${Math.round(lineHint(kind) * 100)}% (${Math.min(r, S[p + 'FadeRounds'])} of ${S[p + 'FadeRounds']} rounds played).`; };
async function loadRounds(kind) { lineupRounds[kind] = (await get('kv', kind + 'Rounds')) || 0; }
const lineHintHTML = kind => async () => { await loadRounds(kind);
  return `<div class="row" style="margin-top:6px"><span class="small" data-hintstate="${kind}">${lineHintText(kind)}</span><button class="btn light" data-hintreset="${kind}">↺ Bring the hints back</button></div>`; };
async function refreshHints() { for (const k in LINEUPS) { await loadRounds(k); const el = document.querySelector(`[data-hintstate="${k}"]`); if (el) el.textContent = lineHintText(k); } }
const bugSfx = k => {
  if (!S.sounds) return;
  if (k === 'squeak') tone([880, 1320], 0.07, 'sine', 0.18);
  else if (k === 'pop') tone([520 + Math.random() * 300], 0.06, 'sine', 0.15);
  else if (k === 'home') chime();
  else if (k === 'nope') tone([300, 220], 0.12, 'square', 0.12);
};
/* ---------- the games with an engine of their own (all but Pick the picture and Say the word) ----------
   Each one's entry in GAMES has its engine, its place on the screen, and prepare(), which picks the level and the picture
   and returns what the engine needs:
     options   what the engine's start() is given (say, sfx, burst and onDone are added here)
     savedAs   what it's called in Progress, if that isn't the game's id
     mistakes  () => how many, if the engine's result doesn't say
     about     r => what was played, for Progress; leave it out if it saves its own progress as it goes along
     ending    r => something extra at the end (not waited for)
     next      () => the options for another go straight after, or nothing
     endsBreak one of these is the whole break, however many games a break has */
async function playGame(id, round) {
  const game = gameOfId(id);
  $('#grid').innerHTML = ''; $('#say').classList.add('hidden'); $('#quiz').classList.remove('hidden');
  const plan = await game.prepare();
  if (quiz !== round) return;      // another game started (or a grown-up came in) while this one loaded
  leaveGame(); if (listener && listener.on) listener.stop();
  const place = $(game.place); place.classList.remove('hidden');
  const begin = options => window[game.engine].start({ root: place, say: picSay, sfx: bugSfx, burst: el => burst(el), ...options, onDone: (result = {}) => {
    if (quiz !== round) return;
    const more = plan.next && plan.next();
    if (more) begin(more); else gameFinished(round, plan, result);
  } });
  Object.assign(round, { game: plan.savedAs || id, ready: true, start: Date.now() });
  begin(plan.options);
}
// an engine counts its goes (tries) or its mistakes (wrong), and may have timed itself (ms)
function gameFinished(round, plan, result) {
  const mistakes = plan.mistakes ? plan.mistakes() : result.wrong ?? Math.max(0, result.tries - 1), ms = result.ms ?? Date.now() - round.start;
  if (plan.about) logItem(round.game, plan.about(result), mistakes, [], ms);
  roundScores.push({ mistakes, ms, result });
  if (plan.ending) plan.ending(result);
  if (plan.endsBreak) breakLeft = 0; else breakLeft--;
  gameItemDone();
  if (breakLeft > 0) nextQuestion(); else endBreak();
}
// whatever is being played stops: every engine, whichever one it was
function leaveGame() {
  for (const { engine, place } of GAMES) if (engine) { if (window[engine]) window[engine].stop(); $(place).classList.add('hidden'); }
}
// the ticked levels take turns (none ticked: level 1)
async function turnLevel(kind, on) {
  const l = on.map((x, i) => x && i + 1).filter(Boolean), turn = (await get('kv', kind + 'Turn')) || 0; await put('kv', turn + 1, kind + 'Turn');
  return l.length ? l[turn % l.length] : 1;
}
// capitals or lower case, taking turns if that's the setting
async function turnLower(setting, kind, lowerFirst) {
  if (setting === 'random') return Math.random() < 0.5;
  if (setting !== 'alternate') return setting === 'lower';
  const n = (await get('kv', kind + 'CaseNext')) || 0; await put('kv', n + 1, kind + 'CaseNext');
  return n % 2 === (lowerFirst ? 0 : 1);
}
async function prepareLineup(id) {
  const level = id === 'numbers' ? await turnLevel('num', [S.numL1, S.numL2, S.numL3]) : 0, kind = level > 1 ? 'hundred' : id;   // the number levels take turns
  const L = LINEUPS[kind], p = L.p;
  await loadRounds(kind);
  const lower = kind === 'letters' && await turnLower(S.abcCase, 'abc');       // the alphabet: each game is all capitals or all lower case
  const phases = L.phases ? L.phases(lower) : [await L.items(level)];            // a game can grow in levels (the alphabet)
  const options = i => ({
    items: phases[i], roam: S[p + 'Roam'], avoid: i ? phases[i - 1] : [], homes: L.homes && L.homes(lower), layout: L.layout, alt: { U: S.abcUrchin ? 'urchin' : '' },
    order: S[p + 'Order'], movement: S[p + 'Move'], quickEnd: kind === 'letters', runners: kind === 'letters' && S.abcRunners, hint: lineHint(kind), sounds: S.sounds && S[p + 'Sounds'], ending: S[p + 'End'],
    onPlace: (n, r) => { mistakes += r.wrong; logItem(kind, n, r.wrong, r.picks, r.ms); },
  });
  let at = 0, mistakes = 0;
  return { savedAs: kind, options: options(0), endsBreak: true, mistakes: () => mistakes,
    next: () => ++at < phases.length && options(at),                             // next level: they break free and more join
    ending: () => { if (playing || playOnly) { lineupRounds[kind] = (lineupRounds[kind] || 0) + 1; put('kv', lineupRounds[kind], kind + 'Rounds'); } } };
}
/* Drawing games: one number or letter at a time (one game each). In order, it carries on from where it got to. */
const WRITING_SETS = [['drawnum', () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]], ['drawlet', () => GLYPHS.letters], ['drawsmall', () => GLYPHS.lower]];   // each keeps its own place and progress
async function prepareWriting() {
  const [kind, listOf] = WRITING_SETS[await turnLevel('writing', [S.writeNumbers, S.writeCapitals, S.writeSmall]) - 1], set = listOf();
  let i = (await get('kv', kind + 'Next')) || 0;
  if (S.drawOrder === 'random') i = Math.floor(Math.random() * set.length);
  const glyph = set[i % set.length];
  await put('kv', (i + 1) % set.length, kind + 'Next');
  return { savedAs: kind, about: () => glyph, ending: () => burst($('#draw svg')),
    options: { glyph, title: GLYPHS.sayName(glyph), viewBox: kind === 'drawsmall' ? '0 0 100 160' : undefined, showStart: S.drawStart, showDemo: S.drawDemo, neat: S.drawNeat, levels: drawLevels() } };
}
/* Draw shapes, Draw objects (dot to dot) and Draw a scene. Each finished picture is one game. */
async function nextPicture(kind, list, order = S.picOrder) {
  let i = (await get('kv', kind + 'Next')) || 0;
  const last = (await get('kv', kind + 'Last')) ?? -1;
  if (order === 'random') { i = Math.floor(Math.random() * list.length); if (i === last && list.length > 1) i = (i + 1) % list.length; }
  i = i % list.length;
  await put('kv', (i + 1) % list.length, kind + 'Next'); await put('kv', i, kind + 'Last');
  return list[i];
}
// put away (another app, another copy of this one, the screen off): nothing it says or plays comes through
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech(); });
const picSay = t => { stopSpeech(); return speakRaw(t); };
const shapeLevels = () => { const l = [S.shapeL1 && 1, S.shapeL2 && 2, S.shapeL3 && 3].filter(Boolean); return l.length ? l : [1]; };
async function prepareShapes() {
  const sh = await nextPicture('shapes', PICTURES.SHAPES);
  return { about: () => sh.name, options: { strokes: sh.strokes, glyph: sh.name, title: sh.name, multi: true, showStart: S.drawStart, showDemo: S.drawDemo, neat: S.drawNeat, levels: shapeLevels(),
    finale: async svg => {      // it fills in with its colour and does its little move
      DotIt.ensureCss(); svg.classList.add('shapefin');
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'act act-' + (sh.action || 'bounce'));
      g.innerHTML = DrawIt.ownPicture(sh.strokes.map((_, i) => sh.open ? { col: sh.col, w: sh.w || 12 } : { col: sh.col, w: 6, fill: (sh.fills && sh.fills[i]) || sh.col }));   // their own shape, coloured in
      svg.querySelector('.arts').appendChild(g);
      picSay(sh.name + '!'); await sleep(2600);
    } } };
}
async function prepareObjects() {
  // each picture has the dots its shape needs, and that puts it in a level; the ticked levels take turns
  const level = await turnLevel('obj', [S.objL1, S.objL2, S.objL3]), obj = await nextPicture('objects' + level, PICTURES.OBJECTS.filter(o => o.level === level));
  return { about: () => obj.name.replace(/^(a|an|the) /i, ''), options: { obj, path: obj.dots } };
}
async function prepareScenes() {
  const sc = await nextPicture('scenes', scenesOn());
  // 1 just the main shapes, 2 every line, 3 every line without the boundary
  const lv = await turnLevel('scene', [S.sceneL1, S.sceneL2, S.sceneL3]), { fg, sky, back } = sceneLayers(sc);
  const lines = p => [...p.strokes.map((d, i) => [d, p.styles[i].col, i ? p.styles[i].say || null : p.name, p.styles[i]]), ...(lv >= 2 ? p.more : [])];
  const all = fg.map(lines);
  return { about: () => sc.name, options: { sky, back, strokes: all.flat().map(l => l[0]), cols: all.flat().map(l => l[3].col || l[1]), names: all.flat().map(l => l[2] || null),
    styles: all.flat().map(l => l[3]), guideArt: fg.map(p => p.art).join(''),
    parts: fg.map((p, k) => ({ n: all[k].length, name: p.name, art: p.art })), viewBox: '0 0 240 150', wide: true,
    glyph: sc.name, title: `Let's draw ${sc.name}!`, showStart: S.drawStart, showDemo: false, neat: S.drawNeat, levels: [lv === 3 ? 3 : 2],
    finale: (svg, root) => sceneFinale(sc, svg, root) } };
}
// the same scenes with a palette: any part, any colour, any order; parts fill with the colour drawn on them.
// (Kept the old key: this replaced "thing by thing" on 9 Dec.)
async function prepareSceneThings() {
  const sc = await nextPicture('scenethings', scenesOn()), { fg, sky, back } = sceneLayers(sc);
  // every line of every part (the door and the window too): its path, style, part and what it's called
  // (a rainbow is its six bands, each its own dotted line, close together so a little stricter)
  const lines = (p, k) => p.bands ? p.bands.map(([d, c], i) => [d, { col: c, w: 6.5, tol: 3.2, band: true }, k, i ? null : p.name])
    : [...p.strokes.map((d, i) => [d, p.styles[i], k, i ? p.styles[i].say || null : p.name]), ...p.more.map(m => [m[0], m[3] || {}, k, m[2]])];
  const all = fg.flatMap(lines);
  // the letters of the animals that live there, on the ground among the rest (in free spots); drawing one brings
  // its animal out to wander about the picture
  const letters = S.sceneAnimals && window.GLYPHS ? sc.animals.slice(0, 4) : [], spots = letterSpots(letters.length, all.map(l => l[0]), sc);
  letters.forEach((k, i) => { const [x, y] = spots[i]; for (const d of GLYPHS.write[k]) all.push([movePath(d, LETTER_K, x - 20 * LETTER_K, y - 20 * LETTER_K), { col: '#4e342e', w: 2.5 }, 100 + i, null]); });
  return { about: () => sc.name, options: { sky, back, strokes: all.map(l => l[0]), styles: all.map(l => l[1]), partOf: all.map(l => l[2]), names: all.map(l => l[3]),
    viewBox: '0 0 240 150', title: `Let's draw ${sc.name}!`, doneAt: Math.min(1, Math.max(0.3, (+S.freeDone || 90) / 100)),
    onPartDone: (part, svg, fd) => {
      if (part < 100 || !window.NumberBugs) return;
      const k = letters[part - 100], [x, y] = spots[part - 100], mm = svg.getScreenCTM(), r = fd.getBoundingClientRect(), a = NumberBugs.animalOf(k);
      NumberBugs.setAlt({ U: S.abcUrchin ? 'urchin' : '' });
      const px = v => mm.e - r.left + v * mm.a, py = v => mm.f - r.top + v * mm.d;
      setTimeout(() => FreeDraw.clearPart(part), 500);   // the letter fades off the picture as its animal comes out
      NumberBugs.roam({ root: fd, letter: k, x: px(x + 30 * LETTER_K), y: py(y + 108 * LETTER_K), minX: px(4), maxX: px(236), size: Math.round(26 * mm.a), sounds: S.sounds, alive: FreeDraw.alive() });
      picSay(`${GLYPHS.sayName ? GLYPHS.sayName(k) : k}! ${a ? a.name.charAt(0).toUpperCase() + a.name.slice(1) : ''}!`);
    },
    finale: async () => { bugSfx('home'); picSay(`Yay! ${sc.name.charAt(0).toUpperCase() + sc.name.slice(1)}!`); await sleep(1600); } } };
}
// play at the playground: free play, no goal; hands back after the minutes set
const preparePlayground = () => ({ about: () => 'playground', options: { say: clipSay, playMs: Math.max(0.5, +S.slideMins || 2) * 60000 } });
// little swimmer: ends at full size, or after the minutes set
const prepareSwimmer = () => ({ about: r => `level ${+S.swimmerLevel || 1}, ${r.size} pieces`, options: { level: +S.swimmerLevel || 1, playMs: clamp(+S.swimmerMins || 4, 0.5, 30) * 60000, sounds: S.sounds, say: clipSay } });
// Carrots and Cuddles: any of the level's worlds but the last one played
async function prepareBunny() {
  const level = clamp(+S.bunnyLevel || 1, 1, 3), key = 'bunnyLast' + level, names = BunnyHop.worlds(level), last = await get('kv', key), world = shuffle(names.filter(name => name !== last))[0];
  await put('kv', world, key);
  return { about: r => `level ${level}: ${world.toLowerCase()}`, options: { level, world, hint: S.bunnyHint, sounds: S.sounds, say: clipSay } };
}
// Robot Rumble: ends with a big wall of rock after the minutes set
const prepareRobot = () => ({ about: r => `${r.parts} parts, ${r.smashed} things smashed`, options: { belt: S.robotBelt, playMs: clamp(+S.robotMins || 4, 0.5, 30) * 60000, sounds: S.sounds, say: clipSay } });
// Lantern Lagoon: a new reef every time
const prepareDiver = () => { const level = clamp(+S.diverLevel || 1, 1, 3); return { about: r => `level ${level}, ${r.found || 0} found`, options: { level, playMs: clamp(+S.diverMins || 6, 0.5, 30) * 60000, hint: S.diverHint, music: S.diverMusic, sounds: S.sounds, say: clipSay } }; };
// memory game: they pick a deck, then find the pairs
const prepareMemory = async () => ({ about: r => r.deck.toLowerCase(), options: { pairs: Math.min(10, Math.max(3, +S.memPairs || 6)), decks: await memoryDecks(), say: clipSay } });
// the rest: the ticked levels take turns, one picture, board or game each
async function preparePuzzle() {
  const level = await turnLevel('puz', [S.puzL1, S.puzL2, S.puzL3]), pic = await puzzlePicture();
  return { about: () => pic.w.label, options: { picture: pic.canvas, level, faint: S.puzFaint, turned: S.puzTurned, hint: S.puzHint, say: clipSay, sayName: () => sayLine('{targetTileName}', pic.w) } };
}
async function prepareWood() {
  const complexity = +S.woodComplexity || 2, board = await nextPicture('woodc' + complexity, WoodPuzzle.boards(complexity));
  return { about: () => `${board.name.toLowerCase()} (${['easy', 'medium', 'hard'][complexity - 1]})`,
    options: { board, hints: +S.woodHints || 3, complexity, colours: S.woodColours, hint: S.woodHint, turn: S.woodTurn, say: clipSay } };
}
// marble tower: free play, carrying on with the tower that was kept
const prepareMarbles = () => ({ about: r => `${r.pieces} pieces`, options: { say: clipSay, sounds: S.sounds, level: +S.marbleLevel || 1, playMs: Math.max(0.5, +S.marbleMins || 4) * 60000 } });
// caterpillar parade: different pieces every time
const prepareRows = () => { const level = clamp(+S.rowsLevel || 1, 1, 3); return { about: r => `level ${level}: ${r.rows} caterpillar${r.rows === 1 ? '' : 's'}, ${r.pieces} pieces`, options: { level, speed: S.rowsSpeed, hint: S.rowsHint, sounds: S.sounds, say: clipSay } }; };
async function preparePipes() {
  const level = await turnLevel('pipes', [S.pipesL1, S.pipesL2, S.pipesL3]);
  const extras = Object.fromEntries(['Stars', 'Valve', 'Over', 'Ball', 'Two'].map(k => [k.toLowerCase(), +S['pipes' + k] > 0 && level >= +S['pipes' + k]]));   // each from the level set for it
  return { about: r => `level ${level}, ${Pipes.SIZES[S.pipesSize].join(' x ')}${r.stars === null ? '' : `, ${r.stars} star${r.stars === 1 ? '' : 's'}`}`,
    options: { level, size: S.pipesSize, speed: +S.pipesSpeed, show: S.pipesShow, hint: S.pipesHint, ...extras, say: clipSay } };
}
async function preparePiano() {
  const level = await turnLevel('piano', [S.pianoL1, S.pianoL2, S.pianoL3]);
  const say = t => /^[A-G]!$/.test(t) && !phraseClips[matchKey(t)] && GLYPHS.sayName ? picSay(GLYPHS.sayName(t[0].toLowerCase())) : clipSay(t);
  return { about: r => `level ${level}: ${r.tunes.join(', ')}`,
    options: { level, tunes: Math.min(10, Math.max(1, +S.pianoTunes || 2)), octaves: +S.pianoKeys || 0, letters: S.pianoLetters, quiet: () => { if (curAudio || speechSynthesis?.speaking || speechSynthesis?.pending) stopSpeech(); }, say } };
}
async function prepareDressUp() {
  const level = await turnLevel('dressup', [S.dressL1, S.dressL2, S.dressL3]);
  return { about: () => 'level ' + level, options: { level, hint: S.dressHint, say: clipSay } };
}
async function prepareStack() {
  const level = clamp(+S.stackLevel || 1, 1, 3);
  return { about: r => `level ${level}: ${r.high} blocks high`, options: { level, hint: S.stackHint, sounds: S.sounds, say: clipSay } };
}
async function prepareSlime() {
  const level = clamp(+S.slimeLevel || 2, 1, 3);
  return { about: r => `level ${level}: ${r.floors} floors, ${r.total} dots at the end`, options: { level, hint: S.slimeHint, sounds: S.sounds, say: clipSay } };
}
async function prepareCrew() {
  const level = clamp(+S.crewLevel || 2, 1, 3);
  return { about: r => `level ${level}: ${r.animal}, ${r.solved} obstacles`, options: { level, hint: S.crewHint, sounds: S.sounds, say: clipSay } };
}
async function prepareFactory() {
  const level = clamp(+S.factoryLevel || 3, 1, 3);
  return { about: r => `level ${level}: ${r.toys.join(', ')}`, options: { level, hint: S.factoryHint, sounds: S.sounds, say: clipSay } };
}
async function prepareDigger() {
  const level = +S.diggerLevel || 1;
  return { about: r => `level ${level}: ${r.gems} gems`, options: { level, goblins: S.diggerGoblins, hint: S.diggerHint, sounds: S.sounds, say: clipSay } };
}
async function prepareBlast() {
  const level = +S.blastLevel || 1;
  return { about: r => `level ${level}: ${r.booms} booms, ${r.goblins} goblins`, options: { level, goblins: S.blastGoblins, hint: S.blastHint, sounds: S.sounds, say: clipSay } };
}
/* Scrapyard Scramble. Picked from the menu it can be left with its battle kept, and nothing has to be finished first. Between other
   things (a break in a show, games first) a whole battle is too long: it's 3 minutes at a time of the same battle. */
const SCRAP_BREAK_MINS = 3;
async function prepareScrap() {
  const level = clamp(+S.scrapLevel || 1, 1, 5), picked = playOnly && chosen();
  return { about: r => `level ${level}: ${r.left ? 'part of a battle' : r.won ? 'won' : 'lost'}, ${r.flags} flags, ${r.smashed} smashed`,
    options: { level, speed: S.scrapSpeed, hint: S.scrapHint, sounds: S.sounds, say: clipSay, mins: picked ? 0 : SCRAP_BREAK_MINS, leave: picked ? () => { setChoice(null); stopPlayOnly(); renderHome(); show('home'); } : null } };
}
// crazy contraptions: the machines of a level in order the first time round, then any but the last four
async function prepareContraptions() {
  const level = +S.contraptionLevel || 1, all = Contraptions.list(level), key = 'contraptionsPlayed' + level, played = ((await get('kv', key)) || []).filter(id => all.includes(id));
  const machine = all.find(id => !played.includes(id)) || shuffle(all.filter(id => !played.slice(-4).includes(id)))[0];
  await put('kv', [...played.filter(id => id !== machine), machine], key);
  return { about: () => `${machine} (${['easy', 'medium', 'hard'][level - 1]})`, options: { machine, hint: S.contraptionHint, sounds: S.sounds, say: clipSay } };
}
async function prepareMouse() {
  const level = clamp(+S.mouseLevel, 0, 3) || 0;
  return { about: r => `${level ? `${level} cat${level === 1 ? '' : 's'}` : 'no cats'}, ${r.cheeses} cheeses${r.caught ? `, caught ${r.caught} time${r.caught === 1 ? '' : 's'}` : ''}`,
    options: { level, cats: S.mouseCats, big: S.mouseBig, hint: S.mouseHint, sounds: S.sounds, say: clipSay } };
}
async function prepareSpot() {
  const level = +S.spotLevel || 1, items = await spotItems(SpotMatch.need());
  return { about: r => `${r.found} of ${r.goal} matches`, options: { items, level, mins: clamp(+S.spotMins || 3, 0.5, 15), hint: S.spotHint, say: clipSay } };
}
// a line in the recorded voice if it's been recorded (Words tab, Recorded phrases), otherwise the tablet voice
const clipSay = t => { const clip = phraseClips[matchKey(t)]; return clip ? playBlob(clip) : picSay(t); };
/* the first of a word's pictures that loads, as an <img>, or null. The app's own pictures always load; ones from
   the web get a few seconds in all, so no signal doesn't hold the game up. */
async function firstPic(w) {
  const t0 = Date.now();
  for (const src of picList(w)) {
    const web = /^https?:/.test(src), left = web ? 4000 - (Date.now() - t0) : 4000;
    if (left <= 0) continue;
    const img = await new Promise(res => {
      const i = new Image(); i.referrerPolicy = 'no-referrer';
      const t = setTimeout(() => res(null), left);
      i.onload = () => { clearTimeout(t); res(i.naturalWidth || !web ? i : null); }; i.onerror = () => { clearTimeout(t); res(null); };
      i.src = src;
    });
    if (img) return img;
  }
  return null;
}
const wordsOrAll = id => { const on = groupWords(id); return on.length >= 3 ? on : words.filter(w => w.groupId === id); };
// a word as a picture card { name, mount(el), say() }, using the first of its pictures that loads; null if none does
async function picCard(w) {
  const img = await firstPic(w); if (!img) return null;
  const src = img.getAttribute('src'), own = src.startsWith('blob:');
  const one = { ...w, image: null, stored: null, imported: [], srcs: [src], fit: own ? 'cover' : w.fit };   // just the picture that loaded
  return { name: w.label, mount: el => { el.innerHTML = picHTML(one, 60); }, say: () => sayLine('{targetTileName}', w) };
}
/* the decks to pick from. A word is only in if one of its pictures loads (so no two cards look alike). Shapes are
   drawn by the app, and fill in for a deck without enough pictures (the dinosaurs are photos from the web, so
   they need to have been seen online once). */
async function memoryDecks() {
  const decks = (await Promise.all([['animals', 'Animals'], ['vehicles', 'Vehicles'], ['foods', 'Food'], ['dinosaurs', 'Dinosaurs']].map(async ([id, name]) => {
    const cards = (await Promise.all(wordsOrAll(id).map(picCard))).filter(Boolean);
    return cards.length >= 3 ? { id, name, cards } : null;
  }))).filter(Boolean);
  if (decks.length < 4) decks.push({ id: 'shapes', name: 'Shapes', cards: shapeCards() });
  return decks;
}
// spot the match: animals, food, vehicles, clothes, things at home, dinosaurs and shapes, all mixed; about 40 of them, different each time
async function spotItems(need) {
  const groups = ['animals', 'foods', 'vehicles', 'clothing', 'household', 'dinosaurs'].map(id => shuffle(wordsOrAll(id)));
  const shapes = shapeCards().filter(c => c.name !== 'Diamond');   // a tilted square looks just like a diamond
  const pool = [], seen = new Set();
  for (let i = 0; i < 8; i++) for (const g of groups) if (g[i] && !seen.has(g[i].label)) { seen.add(g[i].label); pool.push(g[i]); }
  const got = [...(await Promise.all(pool.map(picCard))).filter(Boolean), ...shuffle(shapes).slice(0, 4)];
  return got.length >= need ? got : [...got, ...shapes.filter(c => !got.some(g => g.name === c.name))];
}
const shapeCards = () => {
  const show = ['star', 'circle', 'heart', 'square', 'triangle', 'moon', 'diamond', 'arrow', 'cloud', 'rectangle', 'plus', 'raindrop'];
  return show.map(id => PICTURES.SHAPES.find(s => s.id === id)).filter(Boolean).map(s => ({ name: s.name, say: () => picSay(s.name),
    mount: el => { const col = s.id === 'cloud' ? '#90a4ae' : s.id === 'moon' ? '#fbc02d' : s.col; el.innerHTML = `<svg viewBox="0 22 100 100"><path d="${s.strokes.join(' ')}" fill="${s.open ? 'none' : col}" stroke="${col}" stroke-width="${s.open ? 14 : 4}" stroke-linecap="round" stroke-linejoin="round"/></svg>`; } }));
};
// the puzzle's picture: an animal photo, or a cartoon animal in one of the drawn scenes (always there, no signal needed)
const PUZZLE_PLACES = { horse: 'farm', cow: 'meadow', pig: 'farm', sheep: 'mountains', dog: 'garden', cat: 'garden', duck: 'pond', chicken: 'farm', rabbit: 'meadow', fish: 'undersea', frog: 'pond', bird: 'rainbow' };
async function puzzlePicture() {
  const turn = (await get('kv', 'puzPicTurn')) || 0; await put('kv', turn + 1, 'puzPicTurn');
  if (S.puzPics === 'photos' || (S.puzPics === 'both' && turn % 2 === 0)) {
    const list = wordsOrAll('animals-photos');
    if (list.length) {
      const w = await nextPicture('puzzlephoto', list), img = await firstPic(w), src = img && img.getAttribute('src');
      if (img && !/^img\//.test(src)) return { w, canvas: Puzzle.photo(img, frameFor(w, src)) };
    }
  }
  const list = wordsOrAll('animals').filter(w => PUZZLE_PLACES[w.label]);
  const w = list.length ? await nextPicture('puzzlecartoon', list) : { label: 'cow', srcs: ['img/cow.png'] };
  const img = await firstPic(w), src = img ? img.getAttribute('src') : '';
  if (img && !/^img\//.test(src)) return { w, canvas: Puzzle.photo(img, frameFor(w, src)) };   // a photo of their own on that word
  const place = PUZZLE_PLACES[w.label];
  return { w, canvas: await Puzzle.cartoon(img || new Image(), PICTURES.SCENES.find(s => s.id === place) || PICTURES.SCENES[0], w.label === 'fish') };
}
// letters in Draw a scene (your colours): GLYPHS' 100 x 140 box scaled down, moved to (x, y)
const LETTER_K = 0.22;
const movePath = (d, k, dx, dy) => d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, (_, a, b) => `${(+a * k + dx).toFixed(1)} ${(+b * k + dy).toFixed(1)}`);
// free spots on the ground for n letters, clear of everything else to draw and of each other, spread out
function letterSpots(n, paths, sc) {
  if (!n) return [];
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('style', 'position:absolute;left:-9999px;width:240px;height:150px'); document.body.appendChild(svg);
  const boxes = paths.map(d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); const b = p.getBBox(); return [b.x - 3, b.y - 3, b.x + b.width + 3, b.y + b.height + 3]; });
  svg.remove();
  const w = 60 * LETTER_K, h = 100 * LETTER_K, out = [], hits = (x, y) => boxes.reduce((a, [x0, y0, x1, y1]) => a + Math.max(0, Math.min(x1, x + w) - Math.max(x0, x)) * Math.max(0, Math.min(y1, y + h) - Math.max(y0, y)), 0);
  const top = Math.max(50, (sc.ground || 110) - 28);
  for (let i = 0; i < n; i++) {
    let best = null, bs = -1e9;
    for (let y = top; y <= 148 - h; y += 3) for (let x = 6; x <= 234 - w; x += 4) {
      const near = out.length ? Math.min(...out.map(([ox, oy]) => Math.hypot(ox - x, oy - y))) : 60;
      const score = -hits(x, y) * 10 + Math.min(near, 60) + Math.random() * 8;
      if (score > bs) { bs = score; best = [x, y]; }
    }
    out.push(best); boxes.push([best[0] - 4, best[1] - 4, best[0] + w + 4, best[1] + h + 4]);
  }
  return out;
}
// the sky and the big background parts (hills, ground, water, sand, mountains, fence rails) come already drawn;
// the child draws the rest
const scenesOn = () => PICTURES.SCENES.filter(sc => !(sc.unicorn && S.abcUrchin));
const sceneLayers = sc => ({ fg: sc.parts.filter(p => !p.bg), back: sc.parts.filter(p => p.bg).map(p => p.art).join(''),
  sky: `<rect x="-200" y="-200" width="640" height="550" fill="${sc.sky}"/>` });
// the finished scene: the sky fills in, then a few of the animals that live there come to enjoy it
async function sceneFinale(sc, svg, root) {
  const NSV = 'http://www.w3.org/2000/svg', sky = svg.querySelector('.sky');
  DotIt.ensureCss(); svg.classList.add('scenefin');
  let extra = '';
  if (sc.rain) extra += '<g class="act">' + Array.from({ length: 22 }, (_, i) => `<path class="drop" style="--i:${i % 6}" d="M${10 + i * 10.5} ${40 + (i * 37) % 50} l-2 7" stroke="#e1f5fe" stroke-width="1.5" stroke-linecap="round"/>`).join('') + '</g>';
  if (sc.id === 'night') extra += '<g class="act">' + [[30, 20], [70, 40], [150, 16], [228, 70], [20, 60]].map(([x, y], i) => `<circle class="twinkle" style="--i:${i}" cx="${x}" cy="${y}" r="1.6" fill="#fff9c4"/>`).join('') + '</g>';
  const had = !!sky.firstChild;   // the sky is there from the start now; only fade it in if it wasn't
  sky.innerHTML = `<rect x="-200" y="-200" width="640" height="550" fill="${sc.sky}" opacity="${had ? 1 : 0}"/>${extra}`;
  sky.getBoundingClientRect(); sky.querySelector('rect').setAttribute('opacity', '1');
  // the game can be left at any moment: nothing more is said or moves under the PIN screen, or once another game is on
  const left = () => !DrawIt.state || DrawIt.state.svg !== svg, seen = () => !left() && current !== 'pin';
  const yay = picSay(`Yay! ${sc.name.charAt(0).toUpperCase() + sc.name.slice(1)}!`);
  bugSfx('home');
  if (!S.sceneAnimals || !window.SceneVisitors) { await sleep(2900); return; }
  await spoken(yay, 1400, 2600);
  if (seen()) {
    const box = root.querySelector('.dw'), m = svg.getScreenCTM(), r = box.getBoundingClientRect();
    await SceneVisitors.visit({ root: box, scene: sc, place: { x: m.e - r.left, y: m.f - r.top, scale: m.a },
      greet: () => clipSay(SceneVisitors.LINES.greet), say: clipSay, alive: seen });
  }
  while (!left() && current === 'pin') await sleep(200);   // finishes after ✕, not under the PIN screen
}
const drawLevels = () => { const l = [S.drawL1 && 1, S.drawL2 && 2, S.drawL3 && 3].filter(Boolean); return l.length ? l : [1]; };
// the three levels, with a picture of each; none ticked means level 1 (shown as a grey tick)
const DRAW_LEVELS = [
  ['drawL1', 1, 'Slide', 'A knob on each coloured stroke: they slide it along, 1 then 2. It stays on the track, so it\'s about the shape, not being neat.'],
  ['drawL2', 2, 'Draw with a boundary', 'One stroke at a time, bright with a pale boundary in its own colour (it\'s fine to go over the line inside it). A second later a gentle white pulse shows where to start. Going outside or stopping short: "Oh!" and that stroke again.'],
  ['drawL3', 3, 'Draw on the colours', 'The same strokes in order, the next one dull until its turn, but no boundary and no start dot: stay on the line.'],
];
const SHAPE_LEVELS = DRAW_LEVELS.map(([k, n, t, d]) => ['shapeL' + n, n, t, d.replace('1 then 2', 'all the way round')]);
const shapeLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Each shape goes through every ticked level, easiest first, then fills in with colour. One shape is one game.</p>${levelCards(SHAPE_LEVELS, 'shapel')}`;
const OBJ_LEVELS = [
  ['objL1', 1, 'Up to 12 dots', 'The simpler shapes: a kite, a boat, a cup, a crown, a tent, a slice of pizza, a rocket...'],
  ['objL2', 2, '13 to 16 dots', 'A ball, a house, a car, a fish, a snowman, a cat, a plane, a train...'],
  ['objL3', 3, '17 or more', 'The ones with more curves and parts: the sun, an apple, a tree, a balloon, a bus, a cactus, a castle...'],
];
const objLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Each picture has the dots its shape needs (a dot at each corner, enough round a curve, none along a straight line), and that sets its level. The ticked levels take turns, one picture each. Every dot joins the next number; a dot they come back through has two numbers, one on each side.</p>${levelCards(OBJ_LEVELS, 'objl')}`;
const SCENE_LEVELS = [
  ['sceneL1', 1, 'The main shapes', 'The big parts only (the sun, the tree, the house, the bush), each with a pale boundary. 6 to 14 lines; the sky, hills, ground and water are already there.'],
  ['sceneL2', 2, 'Every line', 'The whole picture: the sun\'s rays, the apples, the tree\'s trunk, the bottom of the bush, the fence posts. Still with the pale boundary.'],
  ['sceneL3', 3, 'Every line, no boundary', 'The whole picture again, on the coloured lines only, so it has to be neater.'],
];
const sceneLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one scene each.</p>${levelCards(SCENE_LEVELS, 'scenel')}`;
const ABC_LEVELS = [['abcL1', 1, 'A to C', 'Three letters to start: A, B and C.'], ['abcL2', 2, 'A to F', 'They break free and D, E and F join them.'], ['abcL3', 3, 'The whole alphabet', 'All 26 homes; 7 letters come out to be carried home and the rest stay in place ("How many letters come out" below).']];
const levelCards = (list, pic) => `<div class="lvgrid">${list.map(([k, n, t, d, img]) => `<label class="lvcard"><img src="img/games/${img || pic + n}.jpg" alt=""><span><input type="checkbox" data-k="${k}" data-lv="${pic}${n}" ${S[k] ? 'checked' : ''}> <b>${n}. ${t}</b></span><small>${d}</small></label>`).join('')}</div>`;
// the same cards where only one can be picked; list: [value, title, description], k the setting, pic the start of each picture's name
const pickCards = (list, k, pic) => `<div class="lvgrid pickOne">${list.map(([v, t, d]) => `<label class="lvcard"><img src="img/games/${pic + v}.jpg" alt=""><span><input type="radio" name="pick_${k}" data-k="${k}" value="${v}" ${String(S[k]) === v ? 'checked' : ''}> <b>${v}. ${t}</b></span><small>${d}</small></label>`).join('')}</div>`;
const abcLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">One game goes through every ticked level, easiest first.</p>${levelCards(ABC_LEVELS, 'abcl')}`;
const drawLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Each drawing goes through every ticked level, easiest first, and counts as one game. Tick the higher ones to move on from sliding; untick the easier ones to skip them.</p>
  ${levelCards(DRAW_LEVELS, 'drawl')}`;
// none ticked: the first level shows a grey tick, and that's the level used
function markFirstLevels() {
  for (const cards of document.querySelectorAll('#gameList .lvgrid:not(.pickOne)')) {
    const boxes = [...cards.querySelectorAll('[data-lv]')], none = boxes.every(c => !S[c.dataset.k]);
    boxes[0].classList.toggle('implied', none); if (none) boxes[0].checked = true;
  }
}
/* Spell the word: one animal's name. The ticked levels take turns; within a level, any word or in order. */
async function prepareSpell() {
  const level = await turnLevel('spell', [S.spellL1, S.spellL2, S.spellL3]);
  const list = SpellIt.WORDS.filter(w => w[1] === level).map(w => w[0]).map(w => w === 'unicorn' && S.abcUrchin ? 'sea urchin' : w);
  const word = await nextPicture('spell' + level, list, S.spellWhich === 'order' ? 'order' : 'random'), lower = await turnLower(S.spellCase, 'spell', true);
  const first = word === 'sea urchin' ? 'u' : word[0], { photo, emoji } = window.FirstIt ? FirstIt.animal(first.toUpperCase(), S.abcUrchin) : {};   // the sea urchin is U's animal; a photo of it goes on the left
  NumberBugs.ensureCss(); NumberBugs.setAlt({ U: S.abcUrchin ? 'urchin' : '' });
  return { about: () => word, options: { word, display: word, lower, order: S.spellOrder, extra: S.spellExtra, faint: !!S.spellFaint, photo, emoji,
    hint: NumberBugs.creatureSVG(lower ? word[0].toLowerCase() : word[0].toUpperCase()) } };   // the first letter's tile is its animal
}
/* Match the first letter: three animals at a time, not the same ones as last time. */
async function prepareFirst() {
  const last = (await get('kv', 'firstLast')) || [], all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const picks = shuffle(all.filter(L => !last.includes(L))).slice(0, 3);
  await put('kv', picks, 'firstLast');
  const level = await turnLevel('first', [S.firstL1, S.firstL2]), lower = await turnLower(S.firstCase, 'first', true);
  const extras = shuffle(all.filter(L => !picks.includes(L))).slice(0, level === 1 ? 3 : 9), animals = picks.map(L => FirstIt.animal(L, S.abcUrchin));
  NumberBugs.ensureCss(); NumberBugs.setAlt({ U: S.abcUrchin ? 'urchin' : '' });
  return { about: () => animals.map(a => a.word).join(', '), options: { picks: animals, extras, lower, outline: level === 1, creature: L => NumberBugs.creatureSVG(L) } };
}
async function logItem(game, n, wrong, picks, ms) {
  if (!playing && !playOnly && !funPlaying) return;
  if (!session) beginSession();
  const now = Date.now();
  put('log', { t: now, sessionId: session.id, wordId: game + n, word: String(n), groupId: game, wrong, picks, ms,
    episode: playing ? playing.name : funPlaying ? 'Little World' : null, game });
  const ss = (await get('kv', 'sessions')) || [];
  const cur = ss.find(x => x.id === session.id);
  if (cur) cur.end = now; else ss.push({ id: session.id, start: session.start, end: now, excluded: false });
  await put('kv', ss, 'sessions');
}
