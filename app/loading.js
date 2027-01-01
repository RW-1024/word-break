/* Loading everything when the app opens, and bringing settings saved by older versions up to date. */
'use strict';

// what plays now: "What they can watch", or the wind-down step's folder once wind-down has started
const stageFolder = () => run.stage === 0 ? activeFolder : S[`wd${run.stage}Folder`];
const folderVideos = fid => videos.filter(v => v.visible !== false && (fid === 'all' || v.folderId === fid));
const childVideos = () => folderVideos(stageFolder());

async function loadAll() {
  const saved = await get('kv', 'settings');
  S = { ...DEFAULTS, ...(saved || {}) };
  for (const k in DEFAULTS) if (S[k] === undefined || S[k] === null) S[k] = DEFAULTS[k];
  if (saved && (saved.v || 1) < 5) {  // one-off updates to settings saved by older versions
    if (!saved.v && saved.hintAfter === 2) S.hintAfter = 4;           // v2: hint default 2 -> 4
    if ((saved.v || 1) < 3) for (const k of ['template', 'praise', 'nope'])  // v3: {word} -> {targetTileName}
      if (typeof S[k] === 'string') S[k] = S[k].replace(/\{word\}/g, '{targetTileName}');
    if ((saved.v || 1) < 3 && (saved.nope === 'No.' || saved.nope === undefined)) S.nope = DEFAULTS.nope; // v3: new wrong-tap default
    if ((saved.v || 1) < 4) S.autoNext = false;                        // v4: auto-play next now off by default
    // v5: voice lines get several versions; lines still on the old single default get the new set
    const OLD = { template: 'Which one is the {targetTileName}?', praise: 'Yes! The {targetTileName}!', nope: "No, that's the {lastClickedTileName}." };
    for (const k in OLD) if (S[k] === OLD[k]) S[k] = DEFAULTS[k];
    S.v = 5; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 6) {  // v6: Say the word only says the word while it listens
    if (S.sayQ === "What's this?\nWhat is it?\nWhat's that one?") S.sayQ = DEFAULTS.sayQ;
    if (S.sayHint === "{targetTileName}! Can you say {targetTileName}?\nIt's a {targetTileName}. You say it!") S.sayHint = DEFAULTS.sayHint;
    if (S.sayGiveUp === 30) S.sayGiveUp = 60;
    S.v = 6; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 7) {  // v7: Number bugs goes up to 10 by default
    if (S.bugsRange === '0-5') S.bugsRange = '0-10';
    S.v = 7; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 8) {  // v8: drawing goes through all three levels by default
    if (S.drawL1 && !S.drawL2 && !S.drawL3) { S.drawL2 = true; S.drawL3 = true; }
    S.v = 8; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 9) {  // v9: a wrong tap in Pick the picture gives the red screen by default
    if (S.wrongStyle === 'grey') S.wrongStyle = 'red';
    S.v = 9; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 10) {  // v10: no hint after wrong taps by default
    if (S.hintAfter === 4) S.hintAfter = 0;
    S.v = 10; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 11) {  // v11: a short red screen, then the question starts again; wrong taps ignored for 1 s
    if (S.standDown === 2) S.standDown = 0.5;
    if (S.wrongGrace === 2) S.wrongGrace = 1;
    S.v = 11; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 12) {  // v12: just "No" by default; the restart says "Horse. This is the horse." (a line, not a count)
    if (S.wrongWords === 'phrase') S.wrongWords = 'no';
    if ('redoSay' in S) { S.redoAgain = +S.redoSay > 0; delete S.redoSay; }
    S.v = 12; await put('kv', S, 'settings');
  }
  if (saved && (saved.v || 1) < 13) {  // v13: "Horse. This is the horse." with the picture; the simple question; grace while the question is asked
    if (S.intro === '{targetTileName}') S.intro = DEFAULTS.intro;
    if (S.wrongGrace === 1) S.wrongGrace = 2;
    S.v = 13; await put('kv', S, 'settings');
  }
  if (S.v < 14) {   // the piano's voice said every letter over the notes: off unless asked for
    S.pianoLetters = false; S.v = 14; await put('kv', S, 'settings');
  }
  if (S.v < 15) {   // Line up to 100 is now the harder levels of Line up the numbers, with that game's settings
    if (S.gameHundred) {
      const mode = S.bigMode || 'both';
      S.numL1 = !!S.gameNumbers; S.numL2 = mode !== 'runs'; S.numL3 = mode !== 'tens';
      if (!S.gameNumbers) for (const k of ['Order', 'Move', 'Sounds', 'End', 'Roam', 'HintFade', 'FadeRounds']) if (S['big' + k] !== undefined) S['bugs' + k] = S['big' + k];   // only this one was in use: keep how it was set
      S.gameNumbers = true;
    }
    for (const k of ['gameHundred', 'bigMode', 'bigOrder', 'bigMove', 'bigSounds', 'bigEnd', 'bigRoam', 'bigHintFade', 'bigFadeRounds']) delete S[k];
    S.v = 15; await put('kv', S, 'settings');
  }
  if (S.v < 16) {   // the pipes' water is one speed faster by default
    if (S.pipesSpeed === '2') S.pipesSpeed = '3'; S.v = 16; await put('kv', S, 'settings');
  }
  if (S.v < 17) {   // three Pick the picture games are one, and two drawing games are one
    const grid = !!S.gamePick, threes = !!S.gamePick3, building = !!S.gamePickTrain;
    // how many pictures: from the one that was on. With more than one on, building up wins, because it finds his level by itself
    S.pickCount = building ? 'learn' : grid || !threes ? String(S.gridSize || 9) : '3';
    S.pickMissExtra = S.pickCount === '3' && threes ? S.pick3Miss || 'again' : 'none'; S.pickMissMost = +S.pick3Max || 3;
    if (building && !grid && !threes && S.trainWrong) S.wrongStyle = S.trainWrong;
    S.gamePick = grid || threes || building;
    S.gameWriting = !!(S.gameDrawNum || S.gameDrawLet);
    if (S.gameWriting) { S.writeNumbers = !!S.gameDrawNum; S.writeCapitals = !!S.gameDrawLet; }
    for (const k of ['gridSize', 'gamePick3', 'gamePickTrain', 'trainWrong', 'pick3Miss', 'pick3Max', 'gameDrawNum', 'gameDrawLet']) delete S[k];
    S.v = 17; await put('kv', S, 'settings');
  }
  if (S.v < 18) {   // the piano's tunes are longer now, so two a game
    if (+S.pianoTunes === 3) S.pianoTunes = 2;
    S.v = 18; await put('kv', S, 'settings');
  }
  if (S.v < 19) {   // the wooden puzzle's levels are now how much is shown, one of three; which shapes is a setting of its own
    if (S.woodL1 || S.woodL2 || S.woodL3) S.woodHints = S.woodL3 ? '3' : S.woodL2 ? '2' : '1';
    for (const k of ['woodL1', 'woodL2', 'woodL3']) delete S[k];
    S.v = 19; await put('kv', S, 'settings');
  }
  if (S.v < 20) {   // Spot the match always has a match, and a sand timer in place of STOP; the level is one of three
    if (S.spotL1 || S.spotL2 || S.spotL3) S.spotLevel = S.spotL3 ? '3' : S.spotL2 ? '2' : '1';
    for (const k of ['spotL1', 'spotL2', 'spotL3', 'spotSecs', 'spotWins', 'spotEase']) delete S[k];
    S.v = 20; await put('kv', S, 'settings');
  }
  let groups = await get('kv', 'wordGroups');
  if (!groups) {
    groups = [];
    if (await get('kv', 'seeded')) {
      // older install: its words become the Animals group, with the bundled pictures
      const animals = BUILTIN_GROUPS.find(g => g.id === 'animals');
      groups.push(groupRecord(animals));
      for (const w of await getAll('words')) {
        if (!w.groupId) w.groupId = 'animals';
        const pic = builtinPic(animals, w.label);
        const oldDrawing = w.image && w.image.type === 'image/svg+xml';   // the frog/hen drawings from v1
        if (pic && (!w.image || oldDrawing)) { w.src = pic; w.image = null; }
        await put('words', w);
      }
      for (const g of BUILTIN_GROUPS) if (g.id !== 'animals') { groups.push(groupRecord(g)); await seedGroupWords(g); }
      groups.sort((a, b) => builtinOrder(a.id) - builtinOrder(b.id));
    } else {
      for (const g of BUILTIN_GROUPS) { groups.push(groupRecord(g)); await seedGroupWords(g); }
      await put('kv', true, 'seeded');
    }
    await put('kv', groups, 'wordGroups');
    await put('kv', GROUPS_V, 'groupsV');
  }
  if (((await get('kv', 'groupsV')) || 1) < GROUPS_V) {
    // v2: photo groups and dinosaurs added; the drawn groups get "(cartoons)" unless renamed already
    // v3: ready-made groups put back in their usual order
    for (const [id, old] of [['animals', 'Animals'], ['foods', 'Foods']]) {
      const g = groups.find(x => x.id === id);
      if (g && g.name === old) g.name = BUILTIN_GROUPS.find(b => b.id === id).name;
    }
    for (const g of BUILTIN_GROUPS) if (!groups.some(x => x.id === g.id)) { groups.push(groupRecord(g)); await seedGroupWords(g); }
    // v4: better web photos for Animals/Foods (photos), with the old pictures kept as back-ups
    // v5: a few photos swapped for better ones (re-applied to every ready-made photo group)
    // v6: the two Bluey groups (added by the line above, like any missing ready-made group)
    for (const w of await getAll('words')) {
      const g = BUILTIN_GROUPS.find(b => b.id === w.groupId && b.photos);
      if (g && applyBuiltinPics(g, w)) await put('words', w);
    }
    groups.sort((a, b) => builtinOrder(a.id) - builtinOrder(b.id));
    await put('kv', groups, 'wordGroups');
    await put('kv', GROUPS_V, 'groupsV');
  }
  wordGroups = groups;
  activeGroup = (await get('kv', 'activeGroup')) || 'animals';
  if (!groupById(activeGroup)) activeGroup = wordGroups[0] ? wordGroups[0].id : 'animals';
  editingGroup = activeGroup;
  words = (await getAll('words')).sort((a, b) => a.order - b.order);
  videos = (await getAll('videos')).sort((a, b) => a.added - b.added);
  mediaFolders = await get('kv', 'mediaFolders');
  if (!mediaFolders) {   // starter folders, to give an idea of how to sort things
    mediaFolders = ['Cartoons', 'Movies', 'Documentaries', 'Songs and music', 'Wind-down'].map(name => ({ id: uid(), name }));
    await put('kv', mediaFolders, 'mediaFolders');
  }
  activeFolder = (await get('kv', 'activeFolder')) || 'all';
  unlocked = !!(await get('kv', 'unlocked')); choice = (await get('kv', 'choice')) || null;
  recentPicks = (await get('kv', 'recentPicks')) || [];
  if ((await get('kv', 'repeatV')) !== 2) { recentPicks = []; await put('kv', [], 'recentPicks'); await put('kv', 2, 'repeatV'); }   // older versions counted a tap, not a finished play
  setTimeout(scanEmbeddedArt, 3000);
  if (activeFolder !== 'all' && !mediaFolders.some(f => f.id === activeFolder)) activeFolder = 'all';
  stopped = !!(await get('kv', 'stopped'));
  run = { ...NEW_RUN, ...((await get('kv', 'run')) || {}) };
  watched = +run.watched || 0; sinceGames = +run.since || 0;
  phraseClips = (await get('kv', 'phrases')) || {};
  // load the web photos once so the service worker keeps a copy for offline use
  setTimeout(warmPictures, 3000);
}
const saveSettings = () => put('kv', S, 'settings');
// load each word's first web picture (and the back-up if that fails) so the service worker keeps a copy
function warmPictures() {
  for (const w of words) {
    if (w.image) continue;
    const list = [...(w.imported || []), ...(w.srcs || (w.src ? [w.src] : []))].filter(u => /^https:/.test(u));
    const tryNext = i => { if (i >= list.length) return; const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onerror = () => tryNext(i + 1); im.src = list[i]; };
    tryNext(0);
  }
}

/* object URLs for stored image blobs */
const urlCache = new Map();
function blobUrl(key, blob) {
  if (!blob) return null;
  const hit = urlCache.get(key);
  if (hit && hit.blob === blob) return hit.url;
  if (hit) URL.revokeObjectURL(hit.url);
  const url = URL.createObjectURL(blob);
  urlCache.set(key, { blob, url });
  return url;
}
