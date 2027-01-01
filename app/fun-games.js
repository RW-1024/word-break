/* Fun games: rewards that aren't media (Little World). */
'use strict';

/* ---------------- fun games: rewards that aren't media (Little World) ----------------
   Picked in the picker like a show (Rewards tab > Fun games). While one is played, the learning games come every
   S.worldPlaySecs seconds of play, S.worldPerBreak at a time (unless the chosen media is set to no games): the
   game waits underneath, paused, then comes back with a short "Unpausing" bar so it doesn't jump straight back in.
   ⏸ pauses it, and the time to the next learning games stops too; 🏠 goes back to the picker (with games first,
   the same 20-second rule as a song). No time limit and no "no repeats" for games. Play time counts towards the
   wind-down time limit; the world is saved on the tablet by the game itself. */
const FUN_GAMES = [
  { id: 'world', key: 'funWorld', name: 'Little World', icon: '🌲', ready: () => !!window.LittleWorld,
    thumb: () => thumbCache.world || (thumbCache.world = LittleWorld.thumb(480, 270)),
    short: 'A little world to walk around in: chop trees, mine rocks, cut grass, pick flowers. Wolves and a troll.',
    note: 'He holds a finger down and the little man walks towards it. Tapping a tree, rock or the mountains gives one chop or hit; holding on it keeps going (axe, pickaxe). Grass is cut with the scythe, flowers are picked with a tap. Each goes into the bag along the bottom (logs, stones, fibre, flowers, saplings, wolf pelts) with a pop. Drag something out of the bag and he walks over and puts it there: saplings grow into trees, flowers throw a splash of flowers, anything else can be picked up again. Building: the little house button shows what can be built, with a small picture for every log, stone and so on each one takes. Choosing one (even without enough for it yet) opens the building table, and the world waits. It shows the building\'s blueprint with an empty place for each piece, and along the bottom bundles of one, two, three and four of what\'s in the bag. He drags bundles onto it until every place is full: a three, or a one and then a two. One with too many for the places left bounces back. Closing the table gives everything back. A finished building goes into the first place in the bag, and a see-through picture of it comes up on the ground: he drags it about (green where it fits, red where it doesn\'t) and presses the tick, and the man hammers it up; the other button keeps it in the bag for later. The sledgehammer button smashes a building and gives back everything it was made of. Buildings stand on squares: while he places one, the squares that something is in the way of are red, and the tree or rock wobbles and is named. The sawmill makes logs and the quarry makes stones by themselves, one about every 10 seconds of play. What they make comes out on a bit of belt with an arrow at its end: he drags the arrow and belt appears along the way his finger goes (free, as many as he likes). Dragging it back makes the belt shorter, straight over another belt makes a crossing, and ending on one joins it. Whatever a belt brings to a storehouse goes into the bag. With nowhere to go, things wait on the belt and the mill has a sleep until there is room; a tap takes something off a belt, and the sledgehammer takes up pieces of belt. What travels on a belt is a bundle of one to six, tied with a ribbon, with its number on. Farms grow bundles of one wheat. The combiner waits for one bundle from each belt that runs into it and ties them together (one and two make three; more than six will not go in); the splitter halves a bundle onto two belts (three makes two and one); the taker takes one off and sends it out of its side door. The bakery wants a bundle of exactly three wheat, as its door shows: ones and twos wait outside while the baker shakes his head, and a tap picks them up. The amounts are said aloud the first few times. Stumps rot away after about 20 minutes of play; grass grows, dries out and dies away over about 20 minutes. The mountains round the edge can be mined but never break, and mining them brings the troll sooner. Wolves come out now and then: the man swings his sword at one that comes close, and tapping a wolf does a big attack that stuns it with stars; enough hits and it goes poof and leaves a pelt. Stay by the mountains too long and a troll stomps down and roars, and the man runs away from the mountains by himself. No health and no way to lose. The world is saved on this tablet.',
    fields: () => WORLD_FIELDS },
];
const WORLD_FIELDS = [
  ['#', 'Little World', 'Learning games come every so often while it\'s played, unless the chosen media is set to "No games".'],
  ['worldPlaySecs', 'Seconds of play between learning games', 'number', 'Default 60. At least 10. Pausing (⏸) stops this clock.'],
  ['worldPerBreak', 'Learning games each time', 'number', 'Default 1 (at most 5)'],
  ['worldNarrate', 'Say single words as he plays', 'check', '"Tree!", "Chop!", "Wolf!"... Each can be recorded on the Words tab (Recorded phrases)'],
  ['worldWolves', 'Wolves', 'check', 'Wolves come out now and then and fight'],
  ['worldTroll', 'The troll', 'check', 'Comes down and roars after a while by the mountains; a bit scary'],
];
const thumbCache = {};
const funFolder = () => activeFolder === 'all' ? null : activeFolder;
const pickerVideos = () => (S.rewardMedia || run.stage > 0) ? childVideos() : [];
const funTiles = () => !S.noMedia && S.rewardGames && run.stage === 0 && !stopped ? FUN_GAMES.filter(g => S[g.key] && g.ready()) : [];
const gatedGame = () => !S.noMedia && run.stage === 0 && breakCfg(funFolder()).mode === 'unlock';
let funPlaying = null, funSecs = 0, funLast = 0, funTimer = 0, funBreak = false, funResumeN = 0;
function startFun(id) {
  if (id !== 'world' || !window.LittleWorld) return;
  goFullscreen(); keepAwake();
  if (!session) beginSession();
  funPlaying = id; funSecs = 0; funBreak = false; funResumeN++;
  $('#gPaused').classList.add('hidden'); $('#gUnpause').classList.add('hidden');
  show('game');
  // each word in the recorded voice if it's been recorded (Words tab, Recorded phrases), otherwise the tablet voice
  const say = t => { const clip = phraseClips[matchKey(t)]; return clip ? playBlob(clip) : picSay(t); };
  LittleWorld.start({ root: $('#worldRoot'), say, sounds: S.sounds, narrate: S.worldNarrate, wolves: S.worldWolves, troll: S.worldTroll });
  funLast = performance.now(); clearInterval(funTimer); funTimer = setInterval(funTick, 250);
  warmSay();
}
function funTick() {
  const now = performance.now(), d = (now - funLast) / 1000; funLast = now;
  if (!funPlaying || current !== 'game' || funBreak || quiz || LittleWorld.paused || document.hidden || !(d > 0 && d < 2)) return;
  funSecs += d; sinceGames += d; run.secs += d;
  if ((run.saveT = (run.saveT || 0) + d) > 5) { run.saveT = 0; run.since = sinceGames; saveRun(); }
  if (run.stage === 0 && stageDone()) { funWindDown(); return; }
  if (breakCfg(funFolder()).mode !== 'none' && funSecs >= Math.max(10, +S.worldPlaySecs || 60) && quizWords().length >= 2) {
    funSecs = 0; funBreak = true; LittleWorld.pause(); startBreak();
  }
}
// back from the learning games (or ▶ after a pause): a moment greyed out with a filling bar, then it carries on
function funUnpause() {
  $('#gPaused').classList.add('hidden');
  const u = $('#gUnpause'), bar = u.querySelector('i'), my = ++funResumeN;
  u.classList.remove('hidden');
  bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth;
  bar.style.transition = 'width .9s linear'; bar.style.width = '100%';
  setTimeout(() => {
    if (my !== funResumeN || !funPlaying || funBreak || current !== 'game') return;
    u.classList.add('hidden'); LittleWorld.resume(); funLast = performance.now();
  }, 1000);
}
function funPause() {
  if (!funPlaying || funBreak || current !== 'game') return;
  funResumeN++; $('#gUnpause').classList.add('hidden');
  LittleWorld.pause(); $('#gPaused').classList.remove('hidden');
}
function funBreakOver() { funBreak = false; sinceGames = 0; funUnpause(); }
function exitFun() {
  if (!funPlaying) return;
  clearInterval(funTimer); funResumeN++; funBreak = false; funPlaying = null;
  if (window.LittleWorld) LittleWorld.stop();
  $('#gPaused').classList.add('hidden'); $('#gUnpause').classList.add('hidden');
  run.since = sinceGames; saveRun();
}
// the time limit for "What they can watch" ran out while playing: on to wind-down, or all done
function funWindDown() {
  exitFun();
  const next = nextStage(0);
  if (next === -1) { stopped = true; put('kv', true, 'stopped'); renderHome(); show('home'); return; }
  run = { stage: next, secs: 0, count: 0 }; windList = []; saveRun(); playWindDown();
}
onTap($('#gPause'), () => funPause());
onTap($('#gPlay'), () => { if (funPlaying && !funBreak) funUnpause(); });
onTap($('#gHome'), () => {
  if (!funPlaying || funBreak || current !== 'game') return;
  const early = sinceGames < 20, gated = gatedGame();
  exitFun();
  if (gated && early) { unlocked = true; put('kv', true, 'unlocked'); }
  renderHome(); show('home');
  if (gated && !early) { startUnlock(funFolder()); return; }
  speakRaw(pickPhrase(stageFolder()) + '!');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && funPlaying && !funBreak && !LittleWorld.paused) funPause(); });
