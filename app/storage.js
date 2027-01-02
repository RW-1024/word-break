/* Keeping things: the tablet's own storage (IndexedDB), the settings and their defaults, and loading them, old versions included. */
'use strict';

// Voice line variables: {targetTileName} = the picture he's asked to find,
// {lastClickedTileName} = the picture he just tapped. ({word} is the old name for targetTileName.)
const fill = (tpl, targetTileName, lastClickedTileName = '') => String(tpl)
  .replace(/\{(targetTileName|word)\}/g, targetTileName)
  .replace(/\{lastClickedTileName\}/g, lastClickedTileName);

/* ---------------- storage ---------------- */
let db;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('wordbreak', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('videos', { keyPath: 'id' });      // metadata
      d.createObjectStore('videoBlobs');                     // id -> Blob
      d.createObjectStore('words', { keyPath: 'id' });
      d.createObjectStore('kv');
      d.createObjectStore('log', { keyPath: 'id', autoIncrement: true });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const store = (s, mode = 'readonly') => db.transaction(s, mode).objectStore(s);
const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const getAll = s => rq(store(s).getAll());
const get = (s, k) => rq(store(s).get(k));
const put = (s, v, k) => rq(k === undefined ? store(s, 'readwrite').put(v) : store(s, 'readwrite').put(v, k));
const del = (s, k) => rq(store(s, 'readwrite').delete(k));
const clearStore = s => rq(store(s, 'readwrite').clear());

const DEFAULTS = {
  interval: 30,          // seconds of watching between breaks
  perBreak: 1,           // questions per break
  pickCount: '9',        // pictures to choose from: '1', '2', '3', '4', '6', '9' or 'learn' (builds up from 1, startBuildUp)
  lockout: 3,            // seconds the grid is locked after a wrong tap (the older greyed-out way)
  wrongStyle: 'red',     // a wrong tap in Pick the picture: 'grey' (the wrong one crossed out, the rest greyed out) or 'red' (a brief "No", the screen goes red and the pictures hide, then come back in the same places)
  standDown: 0.5,        //   seconds the screen stays red after a wrong tap ('red')
  redoAgain: true,       //   then the question starts again: the picture on its own with redoLine said, then the same choices
  redoLine: '{targetTileName}. This is the {targetTileName}.',   // what's said with the picture then; one version per line, a short gap after each sentence
  wrongGrace: 2,         //   minimum seconds after the pictures show (or come back) when a wrong tap is ignored; the right one always works
  graceAsk: true,        //   and keep ignoring them until the question has been said
  wrongWords: 'no',      // what's said after a wrong tap, either style: 'no' (just "No") or 'phrase' (the longer line, "No, that's the cat", from Settings or the word group)
  // pickCount 'learn': 1 picture, then 2, then 3, going up with first-try wins
  trainGroup: '',        //   word group with the pictures to find ('' = the main word group)
  trainOther: '',        //   word group the other pictures come from ('' = a different one, picked automatically)
  trainUp: 3,            //   first-try wins in a row to go up a step
  trainDown: 2,          //   questions in a row with a miss to go down a step
  hintAfter: 0,          // pulse the right picture after this many wrong taps (0 = never)
  idleReprompt: 10,      // repeat the question after this many seconds of no tapping
  maxReprompts: 10,      // stop repeating after this many unanswered repeats
  v: 20,                 // settings version, for one-off changes to saved settings
  resume: true,          // carry on from where a media file was left
  autoNext: false,       // play the next file when one finishes
  episodeLimit: 0,       // files in a row before wind-down or stopping (0 = no limit)
  mainMinutes: 0,        // minutes of "What they can watch" before wind-down (0 = no limit)
  mainFade: false,       // lower the volume during that time too
  wd1Folder: '', wd1Minutes: 30, wd1Fade: false,   // wind-down step 1 ('' = none)
  wd2Folder: '', wd2Minutes: 30, wd2Fade: false,   // wind-down step 2
  wd3Folder: '', wd3Minutes: 0, wd3Fade: true,     // wind-down step 3 (0 minutes = no limit)
  fadeEvery: 5,          // minutes between each 10% volume drop (never below 10%)
  wd1Breaks: true, wd2Breaks: false, wd3Breaks: false,   // word breaks during each wind-down step
  pickGames: true,       // with noMedia: a menu of the learning games that are on; they pick each one, and have to finish it before the next
  noMedia: false,        // "Just the games, no media" (chosen in the media library): rounds one after another, no videos
  gamePick: true,        // games: pick the picture
  pickMissExtra: 'none', //   not right first time: 'again' (it doesn't count, there's another), 'add' (it counts, and one more is added) or 'none'
  pickMissMost: 3,       //   at most this many extra each time (so a hard run can't go on and on)
  gameSay: false,        //        say the word, speech therapy (needs the sounds model)
  gameWords: false,      //        say the word, dictation (needs the words model)
  gameNumbers: false,    //        line up the numbers (number bugs)
  numL1: true, numL2: false, numL3: false,   //   levels, taking turns: 1 the numbers in bugsRange, 2 the tens to 100, 3 eleven in a row (like 40 to 50)
  bugsRange: '0-10',     // number bugs: which numbers ('0-5', '1-5', '0-9', '1-10', '0-10')
  bugsSounds: true,      //   animal sounds as they move and play (buzz, splash, boing...)
  bugsEnd: 'count', abcEnd: 'count',   //   when they're all home: 'count' them out loud, or just 'praise' (Great job!)
  bugsHintFade: true,    //   fade the faint numbers in the homes away as they play
  bugsFadeRounds: 5,     //   over this many rounds (0 = no hints from the start)
  bugsRoam: 7, abcRoam: 7,   // line-ups: how many come out to be carried home; the rest stay in place (0 = all)
  gameLetters: false,    // line up the letters
  abcL1: true, abcL2: true, abcL3: true,   //   levels in one game: A to C, then A to F, then the whole alphabet
  abcUrchin: false,      //   U is a sea urchin instead of a unicorn
  abcRunners: true,      //   each letter put home sends its real animal (a little picture) running off the screen
  abcCase: 'alternate',  //   'alternate' (capitals one game, lower case the next), 'random', 'upper' or 'lower'
  abcOrder: 'any', abcMove: 'lots', abcSounds: true, abcHintFade: false, abcFadeRounds: 5,
  gameWriting: false,    // draw numbers and letters
  writeNumbers: true, writeCapitals: true, writeSmall: false,   //   what to draw, taking turns: 0 to 9, A to Z, a to z
  gameShapes: false,     // draw shapes (circle, star ...), through the three drawing levels
  shapeL1: true, shapeL2: true, shapeL3: true,
  gameObjects: false,    // draw objects: dot to dot, then it turns into the real thing
  objL1: true, objL2: true, objL3: true,   //   levels, taking turns: about 9 dots, about 20 with more detail, about 45
  gameScenes: false,     // draw a scene, part by part; letter animals come out to play at the end
  sceneL1: true, sceneL2: true, sceneL3: true,   //   levels, taking turns: 1 the main shapes with a boundary, 2 every line with a boundary, 3 every line, no boundary
  sceneAnimals: true,    //   the animals at the end
  gameSceneThings: false, // draw a scene, your colours: a palette, any part in any order, fills with the colour used (was thing by thing until 9 Dec)
  freeDone: 90,          //   % of the dotted lines covered before "Great job!" and the play button
  picOrder: 'random',    //   shapes, objects and scenes: 'random' or 'order'
  gameSpell: false,      // spell the word: the 26 letter animals' names
  spellL1: true, spellL2: true, spellL3: true,   //   levels, taking turns: short words (cat, owl, bear), then 5 or 6 letters, then long ones
  spellCase: 'lower',    //   'lower', 'upper' or 'alternate'
  spellOrder: 'order',   //   'order' (left to right) or 'any'
  spellExtra: 'same',    //   letters that aren't in the word: 'same' (as many as the word has), 'half', 'few' (3) or 'none'
  spellFaint: true,      //   the word shows faintly in the spaces
  spellWhich: 'random',  //   which word next within the level: 'random' or 'order'
  gameFirst: false,      // match the first letter: three animal photos with their names missing the first letter
  gameSlide: false,      // play at the playground: free play, drag kids onto the equipment
  slideMins: 2,          // minutes of play before it hands back
  gameSwimmer: true,    // little swimmer: a sea creature that eats, grows and swims away from biters
  swimmerLevel: '1',     //   '1' calm, '2' more biters, an otter and an osprey, '3' some can only be eaten once they're smaller
  swimmerMins: 4,        //   minutes before it ends, if it isn't full size by then
  gameStack: true,       // Sleepyhead Tower: an owl brings sleepy animals to stack, up to a star
  stackLevel: '1',       //   '1' wide and friendly, '2' more shapes, and a tap turns them, '3' small stump, awkward shapes, a breeze
  stackHint: true,       //   after 20 s with nobody touching it, a pale animal shows a good place
  gameSlime: true,       // Slip and Split: a slime with dots is split and joined to get down through old drains
  slimeLevel: '2',       //   '1' 4 or 5 dots, '2' ten dots, '3' ten dots, two steps on a floor, and the dots change
  slimeHint: true,       //   after 20 s with nobody doing anything, a hand shows one good move
  gameCrew: true,        // Block Crew: One, Two and Three make bridges, stairs and towers to get a small animal home
  crewLevel: '2',        //   '1' amounts to 3 or so, '2' amounts to 6, some with part done already, '3' two jobs at once
  crewHint: true,        //   after 20 s without getting any nearer, a hand shows one good move
  gameFactory: true,     // Toy Factory: packs of parts go into a machine, which makes them into a toy
  factoryLevel: '3',     //   '1' two kinds of part, '2' a snipper and a joiner, '3' two machines, the first makes part of the toy
  factoryHint: true,     //   after 20 s without getting any further, a hand shows a good move
  gameBunny: true,       // Carrots and Cuddles: a bunny hops and jumps across a big countryside to the pink girl rabbit
  bunnyLevel: '1',       //   '1' gentle, '2' more to explore, '3' big, with things that move and a fox
  bunnyHint: true,       //   after 20 s without getting any further, hearts lead the way
  gameRobot: true,       // Robot Rumble: a robot rolls through the jungle and they build it bigger as it goes
  robotMins: 4,          //   minutes before the big wall of rock at the end
  robotBelt: 'normal',   //   how fast the parts go past: 'slow', 'normal', 'fast'
  gameDiver: true,       // Lantern Lagoon: dive down a big reef for dinner and treasure, and bring it up to the boat
  diverLevel: '1',       //   '1' plenty of air, the top half of the reef; '2' deeper; '3' all the way down, where air pockets matter
  diverMins: 6,          //   minutes before it's dinner time, if the basket isn't full by then
  diverHint: true,       //   after 20 s with nothing found, a little fish leads the way
  diverMusic: true,      //   quiet notes as they swim
  gameMemory: false,     // memory game: pick a deck, then find the matching pairs
  memPairs: 6,           //   pairs to find (3 to 10)
  gamePuzzle: false,     // jigsaw puzzle of an animal
  puzL1: false, puzL2: true, puzL3: false,   //   levels, taking turns: 1 about 3 years (12 pieces), 2 about 4 (24), 3 about 5 (40)
  puzPics: 'both',       //   'photos', 'cartoons' or 'both' (taking turns)
  puzFaint: true,        //   the picture shows faintly on the board; off: nothing on it, and it's a place to work things out
  puzTurned: false,      //   the pieces land any way round, and a tap turns one
  puzHint: true,         //   after 20 s with nobody touching it, a piece wiggles and its place glows
  gameWood: false,       // wooden shape puzzle: painted pieces that fit into a hollow
  woodHints: '3',        //   how much is shown: '1' coloured places, '2' outlines, '3' just a grid
  woodComplexity: '2',   //   which shapes: '1' 4 to 6 pieces, '2' 6 to 9, '3' 9 to 13 (the big square of blocks is here)
  woodColours: true,     //   says each piece's colour as it goes in
  woodTurn: true,        //   with just a grid, a tap turns a piece
  woodHint: true,        //   after 20 s with nobody touching it, a piece wiggles and its place glows
  gameRows: true,        // Caterpillar Parade: garden creatures float down; a full row turns into a caterpillar and walks off
  rowsLevel: '1',        //   '1' 6 wide, 3 rows, '2' 7 wide, 5 rows, a tap turns a piece, '3' 8 wide, 8 rows, every shape
  rowsSpeed: 'slow',     //   how fast they float down: 'slow' or 'normal'
  rowsHint: true,        //   after 15 s with nobody touching it, a hand shows a good place
  gamePiano: false,      // piano: play short tunes on big keys
  pianoL1: true, pianoL2: false, pianoL3: false,   //   levels, taking turns: 1 three notes, each key lights up; 2 three two-note harmonies; 3 five two-note harmonies
  pianoTunes: 2,         //   tunes in one game
  pianoKeys: '0',        //   octaves on the screen: '0' as many as fit, '1' or '2'
  pianoLetters: false,   //   level 1 says each letter as its key lights up
  gamePipes: false,      // connect the pipes: turn and place pipes so the water gets to the bath
  pipesL1: true, pipesL2: false, pipesL3: false,   //   levels, taking turns: 1 turn only, 2 half the pieces at the side, 3 bolted Ts and four-ways to close off
  pipesSize: 'm',        //   the board: 's' 4 x 3, 'm' 5 x 4, 'l' 6 x 5, 'x' 8 x 6
  pipesSpeed: '3',       //   the water, '1' slowest to '5' fastest
  pipesShow: true,       //   colours: yellow, joined up but with an open end; green, joined up with no leaks
  pipesStars: '2', pipesValve: '2', pipesOver: '3', pipesBall: '2', pipesTwo: '3',   //   extras, from which level up ('0' off): three stars, one-way valves, crossings, ball valves, two ways out
  pipesHint: true,       //   after 20 s with nobody touching it, a piece wiggles
  gameSpot: false,       // spot the match: round cards of pictures; press STOP when the two have one in common
  spotLevel: '1',        //   matches to find before the sand runs out: '1' 3, '2' 7, '3' 11
  spotMins: 3,           //   minutes of sand
  spotHint: true,        //   the match wiggles if nobody taps for 12 s, or after 3 wrong tries
  gameDressUp: false,    // mix and match people: swap tiles in a row until every head, middle and legs match
  dressL1: true, dressL2: false, dressL3: false,   //   levels, taking turns: 3 people, 4 people, or 5 with no background colours
  dressHint: true,       //   two tiles that go together wiggle if nobody touches it for 12 s
  gameMarbles: true,    // marble tower: build a marble run upwards, block by block; free play
  marbleLevel: '1',      //   which pieces: '1' gentle, '2' lively ones and a magnet shooter too, '3' magnets and machines too
  marbleMins: 4,         //   minutes of play before the marble shower at the end
  gameDigger: true,     // Glimmer Mine: dig down for gems and line them up on the shelf
  diggerLevel: '1',      //   '1' 6 gems, '2' 9, '3' 12 in a bigger mine, with an order to fetch
  diggerGoblins: true,   //   goblins that come after him and pinch a gem
  diggerHint: true,      //   after 20 s without finding one, sparks lead to the nearest gem that's wanted
  gameScrap: true,      // Scrapyard Scramble: two robot armies, flags, factories and forts on a map that scrolls
  scrapLevel: '1',       //   '1' flags only and can't be lost, up to '5' the full-size war
  scrapSpeed: 'normal',  //   how fast everything goes: 'slow', 'normal', 'fast'
  scrapHint: true,       //   after a while with nobody touching it, an arrow shows a good move
  gameBlast: true,      // Boom Cave: blow up loose rocks with fizzpots, and walls with pots that add up, through a cave to the treasure chest
  blastLevel: '1',       //   '1' a blast never costs a heart, '2' three hearts and more goblins, '3' quicker, with a key and a gate
  blastGoblins: true,    //   goblins that wander about, chase him or put out fuses; off: only the one with a gem
  blastHint: true,       //   after 20 s with nobody touching it, sparks lead on and the rock to blow up glows; at a wall a hand points to a pot
  gameContraptions: true,   // crazy contraptions: put in a machine's missing parts, press GO and watch it run
  contraptionLevel: '1', //   parts missing: '1' one or two near the end, '2' more, '3' most of them
  contraptionHint: true, //   after 20 s with nobody touching it, or 3 goes that didn't get there, a hand shows where a part goes
  gameMouse: true,       // push and squeak: a mouse pushes crates about a maze and brings the cheeses home
  mouseLevel: '1',       //   how many cats: '0' to '3' (and 3, 4, 5 or 6 cheeses)
  mouseCats: 'normal',   //   how fast they run: 'slow', 'normal' or 'fast'
  mouseBig: false,       //   bigger squares, and the view follows the mouse; off: the whole maze on the screen
  mouseHint: true,       //   after 20 s with nobody touching it, the next crate or cheese glows
  rewardMedia: true,     // rewards in the picker: their shows and songs
  rewardGames: true,     // rewards in the picker: fun games
  funWorld: true,        //   Little World
  worldPlaySecs: 60,     //   seconds of play between learning games
  worldPerBreak: 1,      //   learning games each time
  worldNarrate: true, worldWolves: true, worldTroll: true,
  firstCase: 'lower',    //   'lower', 'upper' or 'alternate'
  firstL1: true, firstL2: false,   //   levels: 1 the letter faintly in each space and 3 that don't fit; 2 no outlines and 9 that don't fit
  drawOrder: 'order',    //   'order' or 'random'
  drawStart: true,       //   numbered dots where each stroke starts
  drawDemo: true,        //   draw it for them first, each stroke in its own colour
  drawNeat: 'easy',      //   how neat it has to be: 'easy' or 'normal'
  drawL1: true, drawL2: true, drawL3: true,   //   levels each drawing goes through: 1 slide, 2 draw on the guide, 3 draw on the colours
  breakMode: 'interval', // 'interval': games every so many seconds of watching; 'unlock': games first, then pick one to play to the end
  unlockGames: 5,        //   games to unlock the library
  repeatGap: 6,          // no repeats: other picks before a file can be picked again (0 = off)
  repeatSlack: 3,        //   always leave at least this many open, so a small folder doesn't lock them into one order
  bugsOrder: 'any',      //   'any' order, or 'count' (only the next one goes home)
  bugsMove: 'lots',      //   how much they wander: 'lots', 'little', 'still'
  wordsStart: 90, wordsStep: 5, wordsFloor: 75,   // dictation: % match needed (spelling or sound)
  gameOrder: 'turns',    // when both are on: 'turns' or 'random'
  sayStart: 75, sayStep: 5, sayFloor: 55,   // Say it: % match needed at first, less per miss, never below
  sayRemind: 8,          // seconds of quiet before it says the word (then 2x, 3x that)
  sayGiveUp: 60,         // seconds before the tablet says the word and moves on
  sayDebug: true,        // show what it hears, live (for grown-ups)
  sayButtons: false,     // ✓ Accept and Skip buttons above the live list (children can tap them)
  sayListenTalk: true,   // keep listening while the tablet talks (test)
  speedShow: true,       // the speed check's little readout in the top right corner
  sayWorkers: 2,         // copies of the speech model checking side by side
  sayQ: '{targetTileName}',
  sayHint: '{targetTileName}',
  sayEnd: "That's a {targetTileName}!\nIt's a {targetTileName}!",
  introShow: true,       // show the picture and say the word before the choices
  introHold: 0.5,        // seconds the picture stays after the word is said
  sayWordFirst: true,    // without the picture first: say the word on its own before the first question
  stressWord: true,      // say the word to find a little slower and higher
  sounds: true,          // happy chime on right answers
  wrongSound: false,     // soft low tone on wrong answers
  // voice lines: one per line; a different one is picked each time
  intro: '{targetTileName}. This is the {targetTileName}.',
  questionStyle: 'simple', // 'simple' (speech therapy: qSimple every time) or 'varied' (one of the template lines, or the word group's own)
  qSimple: '{targetTileName}. Which one is the {targetTileName}?',
  template: 'Which one is the {targetTileName}?\nWhere\'s the {targetTileName}?\nCan you find the {targetTileName}?\nShow me the {targetTileName}.',
  praise: 'Yes! The {targetTileName}!\nYes! That\'s the {targetTileName}!\nGood job! {targetTileName}!\nYou found the {targetTileName}!',
  nope: "No, that's the {lastClickedTileName}.\nThat's the {lastClickedTileName}. Try again.\nOops, that's the {lastClickedTileName}.",
  showTileLabels: true,  // word under each picture
  showQuestionText: true,// question written above the speaker button
  voice: '',
  pin: '1234',
};
let S = { ...DEFAULTS };
let words = [];
let videos = [];

let wordGroups = [];        // [{ id, name, question, praise, nope }]
let activeGroup = 'animals'; // group the questions are drawn from
let editingGroup = 'animals'; // group open on the Words tab
let mediaFolders = [];       // [{ id, name }]
let activeFolder = 'all';    // what the child can watch: 'all' or a folder id
