/* Learning games: picking one, starting it, what comes after it, and leaving. Each game's own part is elsewhere. */
'use strict';

let quiz = null;          // { target, options, wrong, locked, start }
let breakLeft = 0, lastTargetId = null, idleTimer = null, lockTimer = null;
/* quiz is the game being played now, and only one is played at a time. nextQuestion makes a new one before anything is
   loaded, so whatever is still loading or finishing for an earlier one checks it's still the same and gives up if not. */
// extra games from Pick the picture when it wasn't right first time (pickMissExtra): this round of games, and (games first) added to the dots
let extraGames = 0, unlockExtra = 0;
// stop any game, wherever it was (a break during a song, the games-first run): used when a grown-up comes in
function stopGames() {
  clearTimeout(idleTimer); clearTimeout(lockTimer);
  leaveGame(); endSay(); stopSpeech();
  quiz = null; breakLeft = 0; playOnly = false; unlockRun = false; quizGroupOverride = null;
  ['#quiz', '#intro', '#say', '#unlockDots'].forEach(k => { const e = $(k); if (e) e.classList.add('hidden'); });
  $('#quiz').classList.remove('standdown');
}

let breakGame = 'pick', gameTurn = 0;
let roundScores = [];      // one for each game or question since the break began: { mistakes, ms, result }, for the page at the end
// just the games: rounds of S.perBreak questions one after another, until a grown-up opens the corners
let playOnly = false;
/* They pick each game (S.pickGames, with S.noMedia): the home screen is a menu of the games that are on. choice is the
   one being played. It's kept until it's finished, so going out of it (the PIN screen, a reload) leaves the others locked;
   handing over from the grown-ups' screen clears it. */
let choice = null;
const pickMode = () => S.noMedia && S.pickGames;
const chosen = () => pickMode() && choice;
const setChoice = c => { choice = c; return put('kv', c, 'choice'); };
const gameOfId = id => GAMES.find(g => g.id === id);
function gameMenu() {
  const on = gamesOn(); if (choice && !on.includes(choice)) setChoice(null);
  return on.map(gameOfId).filter(Boolean).map(g => `
    <button class="ep lgame ${choice && choice !== g.id ? 'locked' : ''}" data-game-id="${g.id}">
      <div class="thumb" style="background-image:url(img/games/${g.img}.jpg)"></div>
      <div class="name">${g.icon} ${esc(g.name)}</div>
    </button>`).join('');
}
async function startChoice(id) {
  if (choice && choice !== id) { tone([330, 262], 0.14, 'sine', 0.15); return; }   // finish that one first
  setChoice(id); startPlayOnly();
}
function startPlayOnly() {
  if (quizWords().length < 2) { alert('The chosen word group needs at least 2 words switched on.'); return; }
  goFullscreen(); keepAwake();
  playOnly = true;
  if (!session) beginSession();
  warmSay();
  startBreak();
}
function stopPlayOnly() { if (!playOnly) return; playOnly = false; unlockRun = false; $('#unlockDots').classList.add('hidden'); endBreak(); }
/* Unlock mode (S.breakMode 'unlock'): S.unlockGames games first, then the library opens; they pick one, it
   plays to the end, and then it's games again. */
let unlockRun = false, unlockLeft = 0, unlocked = false;
/* How games fit with media: set in the media library (⚙ Settings) as the default, and per folder (the ⚙ on a
   folder tile). mode: 'interval' = games every so many seconds while it plays; 'unlock' = games first, then
   pick one and it plays to the end; 'none' = no games (a reward folder). A folder set to 'default' uses the
   default. */
function breakCfg(folderId) {
  const f = folderId && folderId !== 'all' && mediaFolders.find(x => x.id === folderId), b = f && f.breaks;
  const own = b && b.mode && b.mode !== 'default';
  return { mode: own ? b.mode : S.breakMode, interval: Math.max(5, +(own && b.interval) || S.interval),
    perBreak: Math.min(5, Math.max(1, +(own && b.perBreak) || S.perBreak)), unlockGames: Math.max(1, +(own && b.unlockGames) || S.unlockGames), own: !!own };
}
const curCfg = () => funPlaying && !unlockRun ? { ...breakCfg(funFolder()), perBreak: Math.min(5, Math.max(1, +S.worldPerBreak || 1)) }
  : breakCfg(playing && !unlockRun ? playing.folderId : activeFolder);
/* Games first applies file by file, by each file's own folder: so with "All media" chosen, the songs in a
   games-first folder are locked while the shows in other folders aren't. */
const fileFolder = v => v && v.folderId && mediaFolders.some(f => f.id === v.folderId) ? v.folderId : null;
const gatedFile = v => !S.noMedia && run.stage === 0 && breakCfg(fileFolder(v)).mode === 'unlock';
let unlockFolder = null;   // whose "games to unlock" number this unlock run uses
/* What the picker says, per folder: "Pick a song", "Pick a show" ... or their own words. */
const PICK_PHRASES = ["Pick what's next", 'Pick a show', 'Pick an episode', 'Pick a song', 'Pick a video', 'Pick a story', 'Pick one'];
function pickPhrase(folderId) {
  const f = folderId && folderId !== 'all' && mediaFolders.find(x => x.id === folderId), b = (f && f.breaks) || {};
  const p = b.pick === 'custom' ? (b.pickCustom || '').trim() : b.pick;
  return (p || PICK_PHRASES[0]).replace(/[.!?\s]+$/, '');
}
const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1);
/* No repeats: the files played most recently (to the end, or nearly) are greyed out until enough others have been.
   One stopped part-way (a quick trip to Settings, an update) isn't counted, so it can be picked to carry on. How many:
   the folder's own setting or the default (6), but always leaving at least repeatSlack (3) open, so 5 files
   grey out 2 and never lock them into the order they first picked. */
let recentPicks = [];     // file ids, most recent first
function repeatCfg(folderId) {
  const f = folderId && folderId !== 'all' && mediaFolders.find(x => x.id === folderId), b = (f && f.breaks) || {};
  const val = (k, d) => b[k] != null && b[k] !== '' ? +b[k] : d;
  return { gap: Math.max(0, val('repeatGap', S.repeatGap)), slack: Math.max(1, val('repeatSlack', S.repeatSlack)) };
}
// the files greyed out in this list, each with how many more picks until it opens again
function repeatBlocked(vis) {
  const { gap, slack } = repeatCfg(stageFolder()), k = Math.min(gap, Math.max(0, vis.length - slack)), ids = new Set(vis.map(v => v.id));
  const partWay = new Set(vis.filter(isPartWay).map(v => v.id));   // part-way: always free, to carry on
  const recent = recentPicks.filter(id => ids.has(id) && !partWay.has(id)).slice(0, k), out = new Map();
  recent.forEach((id, i) => out.set(id, k - i));
  return out;
}
const isPartWay = v => v.position > 5 && v.duration && v.position < v.duration - 10;
// no repeats on (for that file's folder): it can't be started again from the beginning, only carried on
const noRestart = v => repeatCfg(fileFolder(v)).gap > 0;
function notePick(id) {
  recentPicks = [id, ...recentPicks.filter(x => x !== id)].slice(0, 60);
  put('kv', recentPicks, 'recentPicks');
}
function startUnlock(folderId = activeFolder) {
  if (quizWords().length < 2) { alert('The chosen word group needs at least 2 words switched on.'); return; }
  goFullscreen(); keepAwake();
  unlockFolder = folderId;
  playOnly = true; unlockRun = true; unlockLeft = breakCfg(unlockFolder).unlockGames; extraGames = 0; unlockExtra = 0;
  unlockDots();
  if (!session) beginSession();
  warmSay();
  startBreak();
}
function unlockDots() {
  const el = $('#unlockDots'), n = breakCfg(unlockFolder).unlockGames + unlockExtra, done = n - unlockLeft;
  el.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('');
  el.classList.toggle('hidden', !unlockRun);
}
function gameItemDone() {
  if (!unlockRun) return;
  unlockLeft--; unlockDots();
  if (unlockLeft <= 0) breakLeft = 0;
}
async function finishUnlock() {
  playOnly = false; unlockRun = false; unlocked = true; sinceGames = 0; run.since = 0; saveRun(); await put('kv', true, 'unlocked');
  endSay(); leaveGame(); quiz = null;
  $('#quiz').classList.add('hidden'); $('#unlockDots').classList.add('hidden');
  if (S.sounds) chime();
  renderHome(); show('home');
  speakRaw(pickPhrase(activeFolder) + '!');
}
// the games that are switched on and ready, and which one this break plays: the ones switched on, taking turns or at random
function gamesOn() {
  const ready = g => g.kind ? sayReady(g.kind) : !g.engine || (window[g.engine] && window.PICTURES);
  return GAMES.filter(g => S[g.key] && ready(g)).map(g => g.id);
}
function pickGame() {
  if (chosen()) return choice;   // they picked it themselves
  const on = gamesOn();
  if (!on.length) return 'pick';
  if (on.length === 1) return on[0];
  return S.gameOrder === 'random' ? on[Math.floor(Math.random() * on.length)] : on[gameTurn++ % on.length];
}
const roundSize = () => chosen() ? (gameOfId(choice).quick ? Math.max(3, curCfg().perBreak) : 1) : curCfg().perBreak;
function startBreak() {
  video.pause(); hideScorePage(); roundScores = [];
  leaveGame(); $('#intro').classList.add('hidden');   // nothing left over from an earlier game
  breakLeft = roundSize();
  if (unlockRun) breakLeft = Math.min(breakLeft, unlockLeft); else extraGames = 0;
  breakGame = pickGame();
  nextQuestion();
}
function pickTarget(pool) {
  // favour words he gets wrong more often, never the same word twice in a row
  const choices = pool.filter(w => w.id !== lastTargetId);
  const list = choices.length ? choices : pool;
  const weights = list.map(w => 1 + (w._misses || 0));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}
function nextQuestion() {
  if (current === 'pin') { pinWaiting = true; return; }   // a grown-up is in the corner: it comes after ✕
  const round = quiz = { game: breakGame, locked: true, ready: false, start: Date.now() };   // ready once it can be seen and played
  $('#quiz').classList.remove('standdown');
  if (trainOverride) { quizGroupOverride = null; trainOverride = false; }   // building up can use a group of its own, for its own questions only
  if (breakGame === 'pick' && S.pickCount === 'learn') { startBuildUp(round); return; }
  if (breakGame === 'say' || breakGame === 'words') { nextSay(breakGame === 'words' ? 'words' : 'sounds', round); return; }
  if (gameOfId(breakGame).engine) { playGame(breakGame, round); return; }
  const pool = quizWords();
  if (pool.length < 2) { endBreak(); return; }
  const n = Math.min(+S.pickCount || 9, pool.length);
  const target = pickTarget(pool);
  lastTargetId = target.id;
  const options = shuffle([target, ...shuffle(pool.filter(w => w.id !== target.id)).slice(0, n - 1)]);
  quiz = { game: 'pick', ready: true, target, options, wrong: 0, picks: [], locked: false, start: Date.now(), shownAt: Date.now(), idle: 0, qline: questionLine(target), intro: !!S.introShow };
  renderGrid();
  $('#quiz').classList.remove('hidden');
  if (quiz.intro) showIntro(quiz);
  else setTimeout(() => prompt(true), 250);
}
