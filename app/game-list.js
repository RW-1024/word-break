/* The list of learning games, and the settings and levels each one shows on the Learning games tab. */
'use strict';

const GAME_FIELDS = [
  ['#', 'When more than one game is on'],
  ['gameOrder', 'Which game each break', 'select', '', [['turns', 'Take turns'], ['random', 'At random']]],
];
const SAY_SHARED_FIELDS = [
  ['#', 'Talking and timing', 'Shared by both Say the word games. While it waits for a try it only says the word, so it is talking as little as possible. Touching the picture says the word too.'],
  ['sayRemind', 'Say the word again after this many seconds of quiet', 'number', 'Then after twice and three times this. Any sound from them restarts the count'],
  ['sayGiveUp', 'Say the word and move on after (seconds)', 'number', ''],
  ['sayListenTalk', 'Keep listening while the tablet talks (test)', 'check', 'Pieces heard meanwhile are marked 🔈 in the live list. If it catches its own voice, turn this off'],
  ['#', 'What it hears', 'Shared by both Say the word games. The live list shows each piece it hears: the sounds in plain letters and IPA (speech therapy) or the words it wrote (dictation), the match against the word, the words it sounds most like, and how long it took.'],
  ['sayDebug', 'Show what it hears, live', 'check', 'On the right of the picture. Just to look at: nothing in it can be tapped unless the buttons below are on'],
  ['sayButtons', 'Show ✓ Accept and Skip buttons', 'check', 'Above the live list, for a grown-up to accept a try or move on. Off when children play alone, since they can tap them'],
  ['sayWorkers', 'Copies of each speech model (1 to 3)', 'number', 'More copies check pieces side by side, so less waiting, but each uses a few hundred MB of memory'],
  ['#', 'Voice lines', 'Shared by both Say the word games. One version per line. They can be recorded in pieces like the other lines (Words tab).'],
  ['sayQ', 'First, when the picture shows', 'lines', ''],
  ['sayHint', 'Again, after the quiet above', 'lines', ''],
  ['sayEnd', 'Moving on', 'lines', ''],
];
const SOUNDS_FIELDS = [
  ['#', 'How close is close enough', 'It compares the sounds it hears with the word and gives a match from 0 to 100%. Each miss lowers what it needs, so a try that gets near the word is caught; it goes back to the start for the next word.'],
  ['sayStart', 'Match needed at first (%)', 'number', 'e.g. 75'],
  ['sayStep', 'Lower it by (%) each miss', 'number', 'e.g. 5'],
  ['sayFloor', 'Never below (%)', 'number', 'e.g. 55. Lower catches more, including other words'],
  ...SAY_SHARED_FIELDS,
];
const WORDS_FIELDS = [
  ['#', 'How close is close enough', 'It writes down the words it hears and checks them against the word, by spelling and by sound (\"bandana\" for banana scores 86%). Stricter to start with than speech therapy, since older children say whole words.'],
  ['wordsStart', 'Match needed at first (%)', 'number', 'e.g. 90'],
  ['wordsStep', 'Lower it by (%) each miss', 'number', 'e.g. 5'],
  ['wordsFloor', 'Never below (%)', 'number', 'e.g. 75'],
  ...SAY_SHARED_FIELDS,
];
// settings every line-up game has (p = its settings prefix)
const lineupFields = (p, what, first) => [
  ['#', 'The round'], ...first,
  [p + 'Roam', `How many ${what}s come out`, 'number', `The rest stay asleep in their homes, spread through the line, so there are only this many to carry home. 0 = all of them${p === 'abc' ? '. For the whole alphabet; A to C and A to F have fewer anyway, and the whole alphabet leaves the ones just done in A to F at home' : ''}`],
  [p + 'Order', 'Which order', 'select', `Counting order: only the next ${what} can go home, and it stays awake and bounces`, [['any', 'Any order'], ['count', 'Counting order']]],
  [p + 'Move', 'How much they move', 'select', 'Out of their homes they each sleep about half the time; awake, they move about or play on the spot', [['lots', 'Lots'], ['little', 'A little'], ['still', 'Play on the spot only']]],
  [p + 'End', 'When they\'re all home', 'select', `Counting is good while they're learning the ${what}s; once they know them, a quick "Great job!" saves the wait`, [['count', `Count them all out loud`], ['praise', 'Just say well done (Great job!, You did it! ...)']]],
  [p + 'Sounds', 'Animal sounds', 'check', 'Short sounds as they move and play: buzzing, splashing, boings. Made by the app, so no recordings needed'],
  ['#', 'Hints in the homes', `Each home can show its ${what} faintly. Round by round it fades into the box until there are just empty boxes, so they have to remember the order.`],
  [p + 'HintFade', 'Fade the hints away', 'check', `Off: the faint ${what}s always show`],
  [p + 'FadeRounds', 'Fade them out over (rounds)', 'number', '0 = no hints from the start'],
];
const BUGS_FIELDS = lineupFields('bugs', 'number', [['bugsRange', 'Level 1 numbers', 'select', '', [['0-10', '0 to 10'], ['1-10', '1 to 10'], ['0-5', '0 to 5'], ['1-5', '1 to 5'], ['0-9', '0 to 9']]]]);
const NUM_LEVELS = [
  ['numL1', 1, '0 to 10', 'The first numbers. Which ones is set below.', 'numbers'],
  ['numL2', 2, 'Tens to 100', '0, 10, 20 and so on. Two-digit numbers are two animals together, and 100 is a centipede.', 'hundred'],
  ['numL3', 3, 'Eleven in a row', 'From any ten: 30 to 40, 40 to 50, up to 90 to 100.', 'hundred'],
];
const numLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one round each. The settings here are for all of them.</p>${levelCards(NUM_LEVELS, 'numl')}<p class="secnote">Level 1 hints</p>${await lineHintHTML('numbers')()}<p class="secnote">Levels 2 and 3 hints</p>${await lineHintHTML('hundred')()}`;
const ABC_FIELDS = lineupFields('abc', 'letter', [['abcCase', 'Capitals or lower case', 'select', 'Each game is all capitals or all lower case, with the same animal for each letter', [['alternate', 'Take turns: capitals, then lower case'], ['random', 'Either, at random'], ['upper', 'Capitals only'], ['lower', 'Lower case only']]], ['abcUrchin', 'Sea urchin instead of the unicorn (U)', 'check', 'For families who\'d rather not have a fantasy animal'], ['abcRunners', 'The real animal runs off', 'check', 'Each letter put in its home sends its animal (a little picture: an alligator for A) running off the far side of the screen']]);
const DRAW_FIELDS = [
  ['#', 'What to draw', 'The ticked ones take turns, one each. Each carries on from where it got to.'],
  ['writeNumbers', 'Numbers, 0 to 9', 'check', ''], ['writeCapitals', 'Capital letters', 'check', ''], ['writeSmall', 'Small letters', 'check', ''],
  ['#', 'Drawing'],
  ['drawOrder', 'Which one next', 'select', 'In order carries on from where it got to', [['order', 'In order'], ['random', 'Any']]],
  ['drawStart', 'Show where to start (level 2)', 'check', 'A dot at the start of each stroke, numbered when there is more than one'],
  ['drawDemo', 'Draw it for them first', 'check', 'Each stroke in order, in its own colour (A: up and down, then across)'],
  ['drawNeat', 'How neat it has to be', 'select', 'Easy: most of it covered and most of the drawing on the shape. It doesn\'t check the order or direction', [['easy', 'Easy'], ['normal', 'Tidier']]],
];

const PIC_ORDER = ['picOrder', 'Which one next', 'select', 'Shared by the three picture games. Any: a different one each time', [['random', 'Any'], ['order', 'In order']]];
const SHAPE_FIELDS = [['#', 'Drawing', 'Shapes use the same "show where to start", "draw it for them first" and "how neat" settings as the numbers and letters.'], PIC_ORDER];
const OBJ_FIELDS = [['#', 'Dot to dot', 'Joining the dots in any order counts; the numbers show the way round.'], PIC_ORDER];   // levels below
const SCENE_FIELDS = [
  ['#', 'Scenes', 'The parts are drawn one at a time; each colours in as it is finished. Uses the same "how neat" setting as the letters.'],
  ['sceneAnimals', 'Animals come out to play at the end', 'check', 'Three or four animals that live there come in one at a time, and it says their names. In "your colours" it is the letter animals, one for each letter they draw'],
  PIC_ORDER];
const SPELL_FIELDS = [
  ['#', 'Spelling', 'One word is one game.'],
  ['spellCase', 'Capitals or lower case', 'select', '', [['lower', 'Lower case'], ['upper', 'Capitals'], ['alternate', 'Take turns']]],
  ['spellOrder', 'Which order', 'select', 'Left to right: only the next space takes a letter, and it glows. A second miss on a space says the letter it needs', [['order', 'Left to right'], ['any', 'Any order']]],
  ['spellExtra', 'Letters that aren\'t in the word', 'select', 'Extra tiles to choose from', [['same', 'As many as the word has'], ['half', 'Half as many'], ['few', 'Three'], ['none', 'None']]],
  ['spellFaint', 'Show the word faintly in the spaces', 'check', 'Off: just empty spaces, so they have to know the spelling'],
  ['spellWhich', 'Which word next', 'select', 'Within the level', [['random', 'Any'], ['order', 'In order']]],
  ['abcUrchin', 'Sea urchin instead of the unicorn (U)', 'check', 'Shared with Line up the letters'],
];
const SPELL_LEVELS = [
  ['spellL1', 1, 'Short words', '3 or 4 letters: cat, dog, owl, yak, bear, lion.'],
  ['spellL2', 2, '5 or 6 letters', 'hippo, mouse, snake, tiger, whale, zebra, quail, rabbit.'],
  ['spellL3', 3, 'Long words', 'alligator, elephant, flamingo, giraffe, iguana, jellyfish, kangaroo, narwhal, penguin, unicorn, vulture, X-ray fish.'],
];
const spellLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one word each.</p>${levelCards(SPELL_LEVELS, 'spelll')}`;
const SLIDE_FIELDS = [
  ['#', 'Play at the playground', 'Free play: no goal and no wrong answers. One go is one game.'],
  ['slideMins', 'Minutes of play', 'number', 'How long one go lasts before it\'s time to go home: mum and dad come with the stroller, the kids get in and they leave (anyone mid-slide finishes first). The stroller button does the same at any time. Default 2.'],
];
const SWIMMER_FIELDS = [
  ['#', 'Little Swimmer', 'One swim is one game. Nobody loses, and being bitten isn\'t counted.'],
  ['swimmerMins', 'Minutes of swimming, at most', 'number', 'Default 4. It ends sooner if it grows to full size. The ending is the same either way'],
];
const SWIMMER_LEVELS = [
  ['1', 'Calm', 'Mostly eating. One slow biter now and then. 22 pieces is full size.'],
  ['2', 'More to swim away from', 'More biters, an otter that dives from the top and an osprey that splashes down. 26 pieces.'],
  ['3', 'Bigger or smaller?', 'Round grumps come too. One that\'s bigger than the swimmer chases it; one that\'s smaller can be eaten. 30 pieces.'],
];
const swimmerLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(SWIMMER_LEVELS, 'swimmerLevel', 'swimmerl')}`;
const STACK_FIELDS = [
  ['#', 'Sleepyhead Tower', 'One tower is one game, about 2 to 5 minutes, or as long as they like once the star is lit. Nobody loses: what falls in the pond comes back. The best height at each level is kept on this tablet, and is a flag in the sky.'],
  ['stackHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, a pale animal shows a good place for the next one'],
];
const STACK_LEVELS = [
  ['1', 'Friendly', 'A wide stump and flat animals that stay where they\'re put. The star is 10 blocks up.'],
  ['2', 'More shapes', 'A narrower stump, with turtles, penguins and giraffes too. A tap turns them. 14 blocks.'],
  ['3', 'Wobbly', 'A small stump, awkward shapes that may come turned, smaller steps sideways, and a breeze now and then. 17 blocks.'],
];
const stackLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(STACK_LEVELS, 'stackLevel', 'stackl')}`;
const SLIME_FIELDS = [
  ['#', 'Slip and Split', 'One trip down is one game, about 3 to 6 minutes. Nobody can get stuck: slimes can always be joined again, and the floors are made from the dots there are.'],
  ['slimeHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nothing done, a hand shows one good move. How to split, move and join is always shown the first time'],
];
const SLIME_LEVELS = [
  ['1', 'Small', 'A slime with 4 or 5 dots. 4 floors, with one thing to do on each.'],
  ['2', 'Ten', 'Ten dots, 5 floors, and 2 or 3 places on a floor. Doors, scales, a water wheel and a low tunnel.'],
  ['3', 'Two steps', 'Ten dots, 6 floors. Split one way to open the door, then another way to get out. Babies join in and a flower drinks some, so the dots change.'],
];
const slimeLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(SLIME_LEVELS, 'slimeLevel', 'slimel')}`;
const CREW_FIELDS = [
  ['#', 'Block Crew', 'One journey is one game, about 3 to 6 minutes, with a different animal and obstacles each time. Nobody loses. The stars are for how few arrangements didn\'t work: three for none, two for up to 3.'],
  ['crewHint', 'Help when they\'re stuck', 'check', 'After 20 seconds without getting any nearer, a hand shows one good move'],
];
const CREW_LEVELS = [
  ['1', 'To 3 or so', 'Amounts up to 3 or 4, made by one or two friends, with strong marks to match. 4 obstacles.'],
  ['2', 'To 6', 'Amounts up to 6, and some with part of it there already: a gap of 5 with a log of 2 in it. 5 obstacles.'],
  ['3', 'Two jobs at once', 'A gap and a gate to do with the same three friends, so who goes where matters. 6 obstacles.'],
];
const crewLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(CREW_LEVELS, 'crewLevel', 'crewl')}`;
const FACTORY_FIELDS = [
  ['#', 'Toy Factory', 'Two or three toys are one game, about 3 to 7 minutes. Nobody loses: what doesn\'t fit comes back out of the machine. The stars are for few packs sent back.'],
  ['factoryHint', 'Help when they\'re stuck', 'check', 'After 20 seconds without getting any further, a hand shows a good move. It also shows the very first one'],
];
const FACTORY_LEVELS = [
  ['1', 'One machine', 'Two kinds of part, up to 4 of each. They pick which packs add up. 3 toys.'],
  ['2', 'Snip and join', 'Three or four kinds, up to 6 of each. A snipper cuts a pack in two, a joiner clips two together. 3 toys.'],
  ['3', 'Two machines', 'The first machine makes part of the toy, like an arm, then makes the rest of them by itself. The second puts the whole toy together. 2 toys.'],
];
const factoryLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(FACTORY_LEVELS, 'factoryLevel', 'factoryl')}`;
const BUNNY_FIELDS = [
  ['#', 'Carrots and Cuddles', 'One way home is one game, about 3 to 6 minutes. Nobody loses, and falling in isn\'t counted.'],
  ['bunnyHint', 'Help when they\'re stuck', 'check', 'After 20 seconds without getting any further, hearts lead the way to go'],
];
const BUNNY_LEVELS = [
  ['1', 'Gentle', 'Wide places to land, and one clear way. Little streams, a turnip to pull, a bouncy hay roll, a burrow.'],
  ['2', 'More to explore', 'Longer, with rooms under the ground and ways up high. Floating logs, a hedgehog, bees, ledges that crumble and a branch that flings.'],
  ['3', 'Big adventure', 'The biggest worlds, with tall trees to climb, windmill baskets to ride, a mole that lifts the ground and a sleepy fox.'],
];
const bunnyLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one. There are three worlds in each, and never the same one twice running.</p>${pickCards(BUNNY_LEVELS, 'bunnyLevel', 'bunnyl')}`;
const ROBOT_FIELDS = [
  ['#', 'Robot Rumble', 'One trip through the jungle is one game. Nobody loses, and there is no wrong place for a part.'],
  ['robotMins', 'Minutes of building', 'number', 'Default 4. Then a wall of rock comes, and the robot charges through it'],
  ['robotBelt', 'How fast the parts go past', 'select', 'Slower gives longer to choose', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]],
];
const DIVER_FIELDS = [
  ['#', 'Lantern Lagoon', 'One dinner is one game, about 4 to 6 minutes. Nobody loses, and bites and stings aren\'t counted.'],
  ['diverMins', 'Minutes of diving, at most', 'number', 'Default 6. It ends sooner if the dinner basket is full. The ending is the same either way, with whatever was found'],
  ['diverHint', 'Help when nothing\'s been found', 'check', 'After 20 seconds with nothing found, a little golden fish leads the way to something the family wants, or to the boat when the bag is full'],
  ['diverMusic', 'Quiet music', 'check', 'Slow, soft notes that change with the depth and the time of day'],
];
const DIVER_LEVELS = [
  ['1', 'Sunny reef', 'Plenty of air, the top half of the reef, and only two kinds of animal to keep away from, both slow. 7 things for dinner.'],
  ['2', 'Down the wall', 'Deeper, with less air, a heavier bag, and jellyfish, crabs and morays. 10 or 11 things.'],
  ['3', 'All the way down', 'The whole reef, down to a secret cave full of lights. Bubbles to breathe on the way matter, and some things only live deep down. 13 or 14 things.'],
];
const diverLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one. The reef is new every time.</p>${pickCards(DIVER_LEVELS, 'diverLevel', 'diverl')}`;
const MEMORY_FIELDS = [
  ['#', 'Memory game', 'They pick a deck, then find the pairs. One deck is one game.'],
  ['memPairs', 'Pairs to find', 'select', '6 pairs (12 cards) suits most 4-year-olds. A deck with fewer pictures than this uses all it has', [['3', '3 (6 cards)'], ['4', '4 (8 cards)'], ['5', '5 (10 cards)'], ['6', '6 (12 cards)'], ['8', '8 (16 cards)'], ['10', '10 (20 cards)']]],
];
const PUZZLE_FIELDS = [
  ['#', 'Jigsaw puzzle', 'One puzzle is one game.'],
  ['puzPics', 'Pictures', 'select', 'The photos are the ones in Animals (photos) on the Words tab, so your own photos there are used too. With no signal and no saved copy, it uses a cartoon', [['both', 'Photos and cartoons, taking turns'], ['photos', 'Animal photos'], ['cartoons', 'Cartoon animals']]],
  ['puzFaint', 'Show the picture faintly on the board', 'check', 'Fainter on the harder levels. Off: an empty board they can work on. Loose pieces stay where they\'re put, pieces that belong together join up, and a button puts the loose ones back at the side'],
  ['puzTurned', 'Turn the pieces', 'check', 'They spin as they come off and land any way round. A tap turns a piece a quarter turn. They can work on the board here too, as above'],
  ['puzHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, a piece wiggles and its place glows'],
];
const PUZZLE_LEVELS = [
  ['puzL1', 1, 'About 3 years: 12 pieces', 'Big pieces, a clear faint picture with the outlines of the pieces, and close is close enough.'],
  ['puzL2', 2, 'About 4 years: 24 pieces', 'A fainter picture and no outlines.'],
  ['puzL3', 3, 'About 5 years: 40 pieces', 'Small pieces and a very faint picture; they have to be closer to the right place.'],
];
const puzzleLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one puzzle each.</p>${levelCards(PUZZLE_LEVELS, 'puzl')}`;
const WOOD_FIELDS = [
  ['#', 'Wooden shape puzzle', 'One shape is one game.'],
  ['woodColours', 'Say each piece\'s colour as it goes in', 'check', '"Red!", "Blue!"'],
  ['woodTurn', 'Just a grid: tap a piece to turn it', 'check', 'A quarter turn, or a sixth on a triangle grid. Pieces start the right way up, so it can be done without turning any'],
  ['woodHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, a piece wiggles. If the pieces in so far allow it, a place for it glows too. On the easier shapes, a button to start again comes up if they stay stuck'],
];
const WOOD_COMPLEXITY = [
  ['1', 'Easy: 4 to 6 big pieces', 'A T, a tree, an ice cream, a house, a boat, a heart and more.'],
  ['2', 'Medium: 6 to 9 pieces', 'An egg, a circle, a star, and the same kinds of shapes cut into more pieces.'],
  ['3', 'Hard: 9 to 13 pieces', 'A big square of blocks, a castle, a train, an elephant, a robot and a big star. They start with one piece\'s place shaded, and with 3 pieces left a button offers to start again with one more.'],
];
const WOOD_HINTS = [
  ['1', 'Coloured places', 'Where each piece goes is shown in faint colours.'],
  ['2', 'Outlines only', 'The outlines of the pieces, with no colours.'],
  ['3', 'Just a grid', 'Nothing shows where pieces go. They snap to a grid, and any way that fits is right. (The egg and the butterflies are an empty shape, as they have no grid.)'],
];
const woodLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Which shapes</h3><p class="secnote">Pick one. Each picture shows every shape at that level.</p>${pickCards(WOOD_COMPLEXITY, 'woodComplexity', 'woodc')}
  <h3 class="sec" style="margin-top:16px">How much help the board gives</h3><p class="secnote">Pick one. It works with any of the shapes.</p>${pickCards(WOOD_HINTS, 'woodHints', 'woodl')}`;
const ROWS_FIELDS = [
  ['#', 'Caterpillar Parade', 'One garden of caterpillars is one game, about 2 to 5 minutes. Nobody loses, and nothing speeds up.'],
  ['rowsSpeed', 'How fast they float down', 'select', 'They stop in the air while a finger is on one, while something is being celebrated, and when nobody has touched it for a while', [['slow', 'Slow'], ['normal', 'A bit quicker']]],
  ['rowsHint', 'Help when they\'re stuck', 'check', 'After 15 seconds with nobody touching it, a hand shows a good place for the piece (sooner the very first time)'],
];
const ROWS_LEVELS = [
  ['1', 'Little ones', '6 squares across and 3 caterpillars. Small pieces that come the right way round.'],
  ['2', 'Tap to turn', '7 across and 5 caterpillars. Bigger pieces too, and a tap turns one.'],
  ['3', 'Long caterpillars', '8 across and 8 caterpillars. Every shape, and more chances to make a row all in one colour.'],
];
const rowsLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Level</h3><p class="secnote">Pick one.</p>${pickCards(ROWS_LEVELS, 'rowsLevel', 'rowsl')}`;
const PIANO_FIELDS = [
  ['#', 'Piano', 'The keys sound even if the app\'s other sounds are off.'],
  ['pianoTunes', 'Tunes in one game', 'number', 'Default 2'],
  ['pianoKeys', 'Keys on the screen', 'select', '', [['0', 'As many as fit'], ['1', 'One octave (C to C), bigger keys'], ['2', 'Two octaves']]],
  ['pianoLetters', 'Easy level: say each letter as its key lights up', 'check', 'Off to start with, so the notes can be heard'],
];
const PIANO_LEVELS = [
  ['pianoL1', 1, 'Easy: one note at a time', 'The start of a well-known tune. The next key lights up.'],
  ['pianoL2', 2, 'Medium: some harmonies', 'The same tunes, with two keys to play together on some of the notes.'],
  ['pianoL3', 3, 'Hard: mostly harmonies', 'Two keys on most notes, and some of the tunes are longer.'],
];
const pianoLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one game each.</p>${levelCards(PIANO_LEVELS, 'pianol')}`;
const PIPES_FROM = [['0', 'Off'], ['3', 'Level 3 only'], ['2', 'Levels 2 and 3']];
const PIPES_FIELDS = [
  ['#', 'Connect the pipes', 'One board is one game. The level, the size and the speed are separate, so any of them can be made harder on its own.'],
  ['pipesSize', 'Size of the board', 'select', 'More places, more pipes to work out', [['s', 'Small: 4 x 3'], ['m', 'Medium: 5 x 4'], ['l', 'Large: 6 x 5'], ['x', 'Extra large: 8 x 6']]],
  ['pipesSpeed', 'Speed of the water', 'select', 'How long they have before it gets to the board is worked out from how many pipes there are to turn and bring over', [['1', '1: very slow'], ['2', '2: slow'], ['3', '3: medium'], ['4', '4: fast'], ['5', '5: very fast']]],
  ['pipesShow', 'Colour the pipes that are joined up', 'check', 'Yellow: joined to the water, but water would leak out of that pipe. Green: joined up and not leaking. Orange: not joined up yet. Off: they stay orange. A pipe that\'s leaking always goes red'],
  ['pipesHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, a pipe wiggles or an open end glows'],
  ['#', 'Extra pieces and challenges', 'Each can be off, on level 3 only, or on levels 2 and 3.'],
  ['pipesStars', 'Three stars to collect', 'select', 'Three places worth a star if the water goes through them. They don\'t need them to finish, and all three can always be got', PIPES_FROM],
  ['pipesValve', 'One-way valves', 'select', 'Two flaps in a straight pipe. Water goes through the way they point and is stopped the other way, so it can close an end too', PIPES_FROM],
  ['pipesOver', 'Crossovers', 'select', 'Two pipes that cross without mixing', PIPES_FROM],
  ['pipesBall', 'Ball valves', 'select', 'Four pipes that meet at a ball. A tap turns the ball, not the pipe: it joins the two side pipes or the up and down ones, and blocks the other two', PIPES_FROM],
  ['pipesTwo', 'Two ways out', 'select', 'The water has to reach both', PIPES_FROM],
];
const PIPES_LEVELS = [
  ['pipesL1', 1, 'Turn the pipes', 'Every pipe is already in the right place on a silver disc. Tap to turn them until the water can get through.'],
  ['pipesL2', 2, 'Bring the pipes', 'About half the pipes wait at the side, with a few spare. Some on the board are bolted down, some only turn. More rocks. Any way through counts.'],
  ['pipesL3', 3, 'Stop the leaks', 'A longer way round, more rocks, and bolted Ts and four-ways whose spare ends have to be closed off. Some bolted pipes lead nowhere.'],
];
const pipesLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one board each.</p>${levelCards(PIPES_LEVELS, 'pipesl')}`;
const CONTRAPTION_FIELDS = [
  ['#', 'Crazy contraptions', 'One machine is one game.'],
  ['contraptionHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, or three goes that didn\'t get there, a hand shows where one part goes. On Easy it shows them once at the start too'],
];
const CONTRAPTION_LEVELS = [
  ['1', 'Easy: one or two parts missing', 'The machine does a lot by itself and stops near the end. A faint picture shows what goes where.'],
  ['2', 'Medium: three to five missing', 'Empty places with no picture, only their size, and one part too many.'],
  ['3', 'Hard: seven or eight missing', 'Big machines. Parts go anywhere on the board, a tap turns one round, and there are one or two too many. Any way that gets to the end counts.'],
];
const contraptionLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Pick one. There are 8 machines in each.</p>${pickCards(CONTRAPTION_LEVELS, 'contraptionLevel', 'contraptionl')}`;
const MOUSE_FIELDS = [
  ['#', 'Push and Squeak', 'One maze is one game, and every maze is different.'],
  ['mouseCats', 'How fast the cats run', 'select', 'A mouse with no cheese is always faster', [['slow', 'Slower'], ['normal', 'Normal'], ['fast', 'Faster']]],
  ['mouseBig', 'Bigger squares', 'check', 'Half as big again, and the view follows the mouse. Easier to touch, but the cats can be out of sight. Off: the whole maze is on the screen'],
  ['mouseHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, the next crate to move or cheese to get glows'],
];
const MOUSE_LEVELS = [
  ['0', 'No cats', 'Practice: 3 cheeses, and nothing to run from. Just running, pushing and pulling.'],
  ['1', 'One cat', '4 cheeses. The sleepy cat: slow, and it sits down a lot.'],
  ['2', 'Two cats', '5 cheeses. A curious one comes too, and goes to see when it hears a crate move.'],
  ['3', 'Three cats', '6 cheeses. The third is quick, so more than one cheese at a time is a risk.'],
];
const mouseLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">How many cats</h3><p class="secnote">Pick one.</p>${pickCards(MOUSE_LEVELS, 'mouseLevel', 'mousel')}`;
const DRESS_FIELDS = [
  ['#', 'Mix and match people', 'One row of people is one game.'],
  ['dressHint', 'Help when they\'re stuck', 'check', 'After 12 seconds with nobody touching it, two tiles that go together wiggle'],
];
const DRESS_LEVELS = [
  ['dressL1', 1, '3 people, with colours', 'Every person has a background colour of their own, so matching the colours is enough.'],
  ['dressL2', 2, '4 people, with colours', 'The same with one more person.'],
  ['dressL3', 3, '5 people, no colours', 'All the backgrounds are the same, so it\'s the uniforms that have to match.'],
];
const dressLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, one row of people each.</p>${levelCards(DRESS_LEVELS, 'dressupl')}`;
const SPOT_FIELDS = [
  ['#', 'Spot the match', 'Uses the ticked words in Animals, Foods, Vehicles, Clothing, Household items and Dinosaurs, plus some shapes. Your own photos on those words are used too.'],
  ['spotMins', 'Minutes of sand in the timer', 'number', 'Default 3. The sand stops while the cards change'],
  ['spotHint', 'Help when they\'re stuck', 'check', 'After 12 seconds with nobody touching it, or three wrong tries, the match wiggles'],
];
const SPOT_LEVELS = [
  ['1', '3 matches', 'About a minute for each one.'],
  ['2', '7 matches', 'About 25 seconds each.'],
  ['3', '11 matches', 'About 16 seconds each.'],
];
const spotLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">How many to find</h3><p class="secnote">Pick one. They all have to be found before the sand runs out. (The times are with 3 minutes of sand.)</p>${pickCards(SPOT_LEVELS, 'spotLevel', 'spotl')}`;
const MARBLE_FIELDS = [
  ['#', 'Marble tower', 'Free play: no goal and no wrong answers. One go is one game. The tower is kept on this tablet and carried on next time.'],
  ['marbleMins', 'Minutes of play', 'number', 'Then marbles pour down the whole tower, and that\'s the end of this go. A green tick at the top right does the same, once they\'ve played a little. Default 4'],
];
const MARBLE_LEVELS = [
  ['1', 'Gentle pieces', 'Back and forth, round and round, steps, bells and chimes. All one block wide, so anything goes on anything. Long slanting runs join one tower to the next.'],
  ['2', 'Lively pieces too', 'A loop, a jump, trampolines, a see-saw, pieces that make two towers or join them, and a magnet that shoots the ball up a ramp.'],
  ['3', 'Magnets and machines too', 'A magnet arm, a magnet wheel, a hammer, a tipping bucket, dominoes, a spring, and a magnet that holds a ball until the next one knocks it free.'],
];
const marbleLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Which pieces</h3><p class="secnote">Pick one. Each has all the pieces of the ones before it, and the same tower is used for them all.</p>${pickCards(MARBLE_LEVELS, 'marbleLevel', 'marblel')}`;
const DIGGER_FIELDS = [
  ['#', 'Glimmer Mine', 'One shelf of gems is one game.'],
  ['diggerGoblins', 'Goblins', 'check', 'They come out of their caves and after him. One that catches him runs for the top with a gem. Catching it, a flash of the lantern or a falling boulder gets the gem back; if it gets away, there is always another one to find. At level 1 it happens once at most'],
  ['diggerHint', 'Help when they\'re stuck', 'check', 'After 20 seconds without finding a gem, sparks lead to the nearest one the shelf needs'],
];
const DIGGER_LEVELS = [
  ['1', '6 gems', 'Three colours. A few boulders, and one sleepy goblin that hardly chases.'],
  ['2', '9 gems', 'It says which three colours to find, and there are others about. More boulders, and two goblins.'],
  ['3', '12 gems', 'An order to fetch, such as 2 red and 3 blue, in a bigger and deeper mine. Hard stone that\'s slow to dig, and three goblins that go looking for him.'],
];
const diggerLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Pick one. Every mine is a new one.</p>${pickCards(DIGGER_LEVELS, 'diggerLevel', 'diggerl')}`;
const BLAST_FIELDS = [
  ['#', 'Boom Cave', 'One cave is one game, about 3 to 6 minutes, and every cave is new.'],
  ['blastGoblins', 'Goblins', 'check', 'They climb out of burrows after a warning. Catch one in a blast and it goes up in a puff. Off: only the one that carries a gem, which just runs away'],
  ['blastHint', 'Help when they\'re stuck', 'check', 'After 20 seconds with nobody touching it, sparks lead the way and the rock to blow up glows. At a wall, a hand points to a pot that fits. On Easy it shows the first rock straight away'],
];
const BLAST_LEVELS = [
  ['1', 'Easy', 'A slow fuse, and a blast or a goblin never costs anything: a sooty face and "Ouch!". He runs clear by himself the first times. Two slow goblins, three screens. Walls two or three slabs thick, with pots of 1 and 2.'],
  ['2', 'Medium', 'Three hearts, and blasts and goblins count. Out of hearts, he wakes up at the last lantern with everything kept. More goblins and four screens. Walls three to five slabs thick, with pots of 1, 2 and 3.'],
  ['3', 'Hard', 'A quicker fuse, more goblins (some put fuses out), more rocks in the way, and a gate that needs a key. Walls five to eight slabs thick, with pots up to 5.'],
];
const blastLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Pick one.</p>${pickCards(BLAST_LEVELS, 'blastLevel', 'blastl')}`;
const SCRAP_FIELDS = [
  ['#', 'Scrapyard Scramble', 'One battle is one game, and every map is new. A long one can be left with the pause button and its house: the battle is kept on this tablet, and next time there are two buttons, Carry on or New battle.'],
  ['scrapSpeed', 'Speed', 'select', 'How fast the whole battle goes', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]],
  ['scrapHint', 'Help when they\'re stuck', 'check', 'After a while with nobody touching it, an arrow shows a good move: 9 seconds on level 1, 15 on level 2, 45 on the rest'],
];
const SCRAP_LEVELS = [
  ['1', 'First battle', 'A small, open map with 6 territories. Tapping a flag is enough: the nearest robots run there. The other side only goes for flags, one squad at a time, and never for the fort, so it can\'t be lost. A few minutes.'],
  ['2', 'Easy', '9 territories. Rocket robots, the first tanks, guns to climb into and empty tanks to grab. Their own fort can\'t be knocked down, so it still can\'t be lost.'],
  ['3', 'Medium', '12 territories, with rivers, bridges, bombs to pick up and magnet robots that pull the driver out of a tank. It can be lost.'],
  ['4', 'Hard', '14 territories on a big map. Flame robots, carriers, crane trucks that mend bridges, long-range guns, and a radar that shows the other side on the small map.'],
  ['5', 'Full strength', 'A full-size war for a grown-up: 16 territories, 12 factories, every robot, tank and gun, and an opponent that attacks on several sides at once, by the same rules as the player.'],
];
const scrapLevelsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">Pick one.</p>${pickCards(SCRAP_LEVELS, 'scrapLevel', 'scrapl')}`;
const FIRST_FIELDS = [
  ['#', 'First letters', 'Three animals is one game.'],
  ['firstCase', 'Capitals or lower case', 'select', '', [['lower', 'Lower case'], ['upper', 'Capitals'], ['alternate', 'Take turns']]],
  ['abcUrchin', 'Sea urchin instead of the unicorn (U)', 'check', 'Shared with Line up the letters'],
];
const FIRST_LEVELS = [
  ['firstL1', 1, 'Outlines', 'Each space shows its letter faintly, and 3 letter animals that don\'t fit bounce about with the 3 that do.'],
  ['firstL2', 2, 'No outlines, more letters', 'Empty spaces, and 9 that don\'t fit with the 3 that do (12 in all).'],
];
const firstCreditsHTML = async () => `<h3 class="sec" style="margin-top:12px">Levels</h3><p class="secnote">The ticked levels take turns, three animals each.</p>${levelCards(FIRST_LEVELS, 'firstl')}<details class="credits" style="margin-top:12px"><summary>Photo credits (Wikimedia Commons)</summary><p class="secnote">${FirstIt.CREDITS().map(esc).join('<br>')}</p></details>`;
const FREE_FIELDS = [
  ['#', 'Your colours', 'No levels: every line of the picture is dotted, and any colour goes. Only strokes that run along a dotted line count, so a scribble across the picture doesn\'t finish it. With "animals" on, the letters of the animals that live there are dotted on the ground too: drawing one brings its animal out to wander about the picture.'],
  ['freeDone', 'Cover this much of the dotted lines before "Great job!" and the play button (%)', 'number', 'e.g. 90. They can keep drawing after that; the play button ends it'],
  ['sceneAnimals', 'Animals: their letters to draw, and they come out', 'check', 'Shared with Draw a scene (there, they come out at the end)'],
  PIC_ORDER];
// kinds of game: folders on the menu, like a phone's (app/game-folders.js), and the parts of the Learning games tab. In menu order
const GAME_FOLDERS = [
  { id: 'words', icon: '💬', name: 'Words' },
  { id: 'letters', icon: '🔢', name: 'Numbers and letters' },
  { id: 'drawing', icon: '🖍', name: 'Drawing' },
  { id: 'puzzles', icon: '🧩', name: 'Puzzles' },
  { id: 'matching', icon: '🃏', name: 'Matching' },
  { id: 'music', icon: '🎵', name: 'Music' },
  { id: 'pretend', icon: '🛝', name: 'Pretend play' },
];
/* Every learning game, in the order of the menu (and of taking turns). One entry here is all the app needs to know about it:
     key       its on/off setting. Its id is the rest of that in small letters: gamePipes is 'pipes'
     folder    which of GAME_FOLDERS it's in
     img, icon, name, short, note     its picture (img/games/), and what the menu and the Learning games tab say
     fields, extra     its settings there, and its levels
     engine, place, prepare     see playGame(). Not for Pick the picture and Say the word, which have no engine
     kind      the speech model it waits for
     quick     over in a moment, so picking it from the menu plays a few
     score     what the page at the end shows, if it isn't the usual stars for few mistakes: see score-page.js
     progress  what Progress calls each thing it saves (old ones too, so old results still have a name)
   An engine's LINES go on the list of lines to record by themselves. The rest of a new game: its file's script line near the top of the page and
   its name in sw.js, its settings in DEFAULTS, and how to play it in tools/tests/players.py. */
const GAMES = [
  { key: 'gamePick', folder: 'words', img: 'pick', short: 'Hear a word, tap its picture. From 1 to 9 pictures, or building up as he learns.', icon: '🖼', name: 'Pick the picture', note: 'Hears the question and taps the right picture. "Builds up as he learns" is for getting started: step 1 is one picture to tap, step 2 adds one from a different word group, so it looks nothing like it (a dog and a banana), step 3 adds two, and step 4 is three from the same group. Right first time a few times in a row goes up a step; a few questions with a miss goes back down.', fields: () => PICK_FIELDS(), extra: () => buildUpStepHTML(),
    quick: true, progress: { picktrain: 'pick the picture (building up)', pick3: 'pick the picture (3 in a row)' } },
  { key: 'gameSay', folder: 'words', img: 'say', short: 'See a picture, say it. Listens for the speech sounds; for younger children.', kind: 'sounds', icon: '🗣', name: 'Say the word (speech therapy)', note: 'For younger children. One big picture; the tablet says the word and listens. It checks the speech sounds, so a close try ("nana" for banana) can count. Each miss makes it a bit easier.', fields: () => SOUNDS_FIELDS,
    quick: true },
  { key: 'gameWords', folder: 'words', img: 'words', short: 'See a picture, say it. Listens for the real word; for older children.', kind: 'words', icon: '💬', name: 'Say the word (dictation)', note: 'For older children. Same game, but it writes down the words it hears, like dictation, and checks them against the word. Stricter: it needs the real word.', fields: () => WORDS_FIELDS,
    quick: true },
  { key: 'gameNumbers', folder: 'letters', img: 'numbers', short: 'Carry the number animals home, in order: 0 to 10, the tens, or up to 100.', icon: '🐞', name: 'Line up the numbers', note: 'The numbers wake up into little animals (a ladybird 0, a caterpillar 1, a swan 2...) and scatter. They carry each one back to its home in the middle, in order; then they all count out loud. One round is one game. Three levels: 0 to 10, the tens to 100, and eleven in a row up to 100.', fields: () => BUGS_FIELDS, extra: numLevelsHTML,
    engine: 'NumberBugs', place: '#bugs', prepare: () => prepareLineup('numbers'), progress: { numbers: 'line up 0 to 10', hundred: 'line up to 100' } },
  { key: 'gameLetters', folder: 'letters', img: 'letters', short: 'Line up the alphabet: A to C, then A to F, then all 26.', icon: '🔤', name: 'Line up the letters', note: 'The whole alphabet has homes along the top and bottom of the screen, and the letters turn into animals that start with them (alligator, bear, cat...). One game goes through the ticked levels: A to C, then they break free and D to F join, then the whole alphabet. Hints are off to start.', fields: () => ABC_FIELDS, extra: async () => (await abcLevelsHTML()) + (await lineHintHTML('letters')()),
    engine: 'NumberBugs', place: '#bugs', prepare: () => prepareLineup('letters'), progress: { letters: 'line up the letters' } },
  { key: 'gameWriting', folder: 'letters', img: 'writing', short: 'Draw a big number or letter over the guide, stroke by stroke.', icon: '✏️', name: 'Draw numbers and letters', note: 'One big number or letter at a time. It shows where to start and draws it in order, each stroke in its own colour, then they draw over it with a finger or pen. Done when most of it is covered and the drawing is mostly on the lines.', fields: () => DRAW_FIELDS, extra: drawLevelsHTML,
    engine: 'DrawIt', prepare: prepareWriting, progress: { drawnum: 'draw the number', drawlet: 'draw the letter', drawsmall: 'draw the small letter' } },
  { key: 'gameShapes', folder: 'drawing', img: 'shapes', short: 'Draw a shape, then it fills in with colour.', icon: '⭐', name: 'Draw shapes', note: '40 shapes: circle, square, triangle, star, heart, moon, zigzag, spiral, octagon, ring, stairs, figure 8 and more. Each goes through the ticked levels like the letters (slide, then draw with a boundary, then just the lines), then fills in with colour and does a little move.', fields: () => SHAPE_FIELDS, extra: shapeLevelsHTML,
    engine: 'DrawIt', prepare: prepareShapes, progress: { shapes: 'draw shapes' } },
  { key: 'gameObjects', folder: 'drawing', img: 'objects', short: 'Dot to dot: join the numbers, and it turns into the real thing.', icon: '🔢', name: 'Draw objects (dot to dot)', note: '52 things: a ball, a kite, a house, a snowman, a sunflower, a cactus, a strawberry, a train, a rocket, a turtle, a lighthouse... Numbered dots to join with a finger, in one go or a bit at a time: about 9, 20 or 45 dots (three levels, taking turns). Wandering well away from the dots says "Oh!" and that bit goes. When every line is joined it turns into the picture, which bounces, flies, swims or drives off.', fields: () => OBJ_FIELDS, extra: objLevelsHTML,
    engine: 'DotIt', prepare: prepareObjects, progress: { objects: 'draw objects' } },
  { key: 'gameScenes', folder: 'drawing', img: 'scenes', short: 'Draw a whole picture, part by part; then animals come out to play.', icon: '🏞', name: 'Draw a scene', note: '15 places: a sunny meadow, a rainbow after rain, an icy sea, the beach, under the sea, the savanna, the jungle, the outback, snowy mountains, a forest at night, the farm, a flower garden, the pond and more. The sky and the big background (hills, grass, sand, water, mountains) are already drawn; it says each part to draw (the sun, a tree, a house, a boat) and each colours in when it\'s drawn. Three levels take turns: the main shapes, then every line, then every line without the boundary. At the end three or four animals that live there come in one at a time (a lion and a giraffe on the savanna, a cow at the farm), and it says their names.', fields: () => SCENE_FIELDS, extra: sceneLevelsHTML,
    engine: 'DrawIt', prepare: prepareScenes, progress: { scenes: 'draw a scene' } },
  { key: 'gameSceneThings', folder: 'drawing', img: 'scenethings', short: 'The same scenes with a palette: colour any part, any colour, any order.', icon: '🖍', name: 'Draw a scene (your colours)', note: 'The same 15 scenes as Draw a scene, with the sky and background already there and the rest as dotted lines. They pick a colour from the palette at the bottom and draw on the lines in any order. Only strokes that run along a line count (a scribble across doesn\'t). When most of a line is covered, that part fills in with the colour they used and its name is said ("A house!"); dotted lines on top, like a door or a window, stay until they\'re drawn too. When 90% of the lines are covered it says "Great job!" and a play button shows at the top: they can keep drawing as long as they like, and the button ends it (then the animals come out).', fields: () => FREE_FIELDS,
    engine: 'FreeDraw', score: () => ({ stars: 0, line: '' }), prepare: prepareSceneThings, progress: { scenethings: 'draw a scene (your colours)', freescenes: 'draw a scene (free)' } },
  { key: 'gameSpell', folder: 'letters', img: 'spell', short: 'Spell the animal\'s name with letter tiles.', icon: '🔡', name: 'Spell the word', note: 'The letter animals (alligator, bear, cat ... zebra) one at a time: the animal on the left, its name as spaces on the right, and letter tiles underneath, with some that aren\'t in the word. They drag each letter to its space (or tap it), left to right; each one is said as it goes in. When it\'s spelled it says the letters, then the word. Three levels take turns: short words, 5 or 6 letters, long words.', fields: () => SPELL_FIELDS, extra: spellLevelsHTML,
    engine: 'SpellIt', place: '#spell', prepare: prepareSpell, progress: { spell: 'spell the word' } },
  { key: 'gameFirst', folder: 'letters', img: 'first', short: 'Three animal photos: match each to the letter it starts with.', icon: '🔠', name: 'Match the first letter', note: 'Three animals at a time, each a photo with its name written next to it, the first letter missing ("_at"). The letter animals bounce about underneath: the three that fit and some that don\'t. Level 1 (the default) shows each letter faintly in its space with 3 that don\'t fit; level 2 has empty spaces and 9 that don\'t fit. They drag one to a name: the right one goes in ("C is for cat!") and the photo moves; a wrong one says its letter and goes back. When all three are in, the others run away and the photos all move. The photos come from the internet the first time, then are kept on the tablet.', fields: () => FIRST_FIELDS, extra: firstCreditsHTML,
    quick: true, engine: 'FirstIt', place: '#first', prepare: prepareFirst, progress: { first: 'match the first letter' } },
  { key: 'gameSlide', folder: 'pretend', img: 'playslide', short: 'Drag the kids onto the playground equipment and watch them play.', icon: '🛝', name: 'Play at the playground', note: 'Free play in a playground, with no goal and no wrong answers. Three kids wait on the path at the bottom; drag one onto the equipment and they do what fits where they were put, with a word or two said about it. They can be picked up again at any time, whatever they\'re doing. The arrows at the sides change the page. There are seven, each with one thing further back and one in front: the slide and the sandpit; the swings (two baby swings, two ordinary ones and a big basket they can all sit in) and the balance logs (they line up and cross one behind the other); the grassy mound (run up, roll down) and the trampoline; the fort with monkey bars and a fireman\'s pole, and the bouncy ducks; the flying fox and water play (a pump, a bucket that tips and a puddle); the climbing net and the seesaw; the tunnel and the roundabout. Let go in the sky or on the grass and they hop down. Birds fly past now and then; tapping one says "Bird!". Every line it says is in the Recorded phrases list on the Words tab, so it can say them in your voice. It hands back after the minutes set below.', fields: () => SLIDE_FIELDS,
    engine: 'Playground', score: () => ({ stars: 0, line: '' }), prepare: preparePlayground, progress: { slide: 'play at the playground' } },
  { key: 'gameSwimmer', folder: 'pretend', img: 'swimmer', short: 'Swim about a big sea, eat to grow longer and longer, and swim away from the biters.', icon: '🌊', name: 'Little Swimmer', note: 'A small sea creature in a big sea. They hold or drag a finger and it swims towards it. Every leaf, berry, krill and little fish it eats becomes a piece of its body, so it grows longer and longer, with fins, a tail, lights and a crest along the way; the pieces line up along the bottom too. Little biters puff up and then chase it for a few seconds, slower than it swims, and lose it in the kelp and the caves. A bite is a soft bump: two or three pieces drift off and can be eaten back. The sea has sunny shallows, a kelp forest, a coral garden, open water and a deep part with lights. Two ideas in words: "Eat!" and "Swim away!"', fields: () => SWIMMER_FIELDS, extra: swimmerLevelsHTML,
    engine: 'LittleSwimmer', score: ([{ result: r }]) => ({ stars: 0, line: r.ate ? `🌿 ${r.ate.plants} plants<br>🦐 ${r.ate.krill} krill${r.ate.fish ? `<br>🐟 ${r.ate.fish} fish` : ''}` : '' }), prepare: prepareSwimmer, progress: { swimmer: 'little swimmer' } },
  { key: 'gameBunny', folder: 'pretend', img: 'bunny', short: 'Hop and jump across the countryside, munch the carrots, and find the pink rabbit for a cuddle.', icon: '🐰', name: 'Carrots and Cuddles', note: 'A bunny hops home across a big storybook countryside. Tap to the left or right and it hops there; it stops at edges by itself. To jump, they press the bunny: a dotted path grows in front of it, higher and longer the longer they press, and when they let go it jumps exactly that path, to the paw print at the end. Sliding the finger to its other side turns it round. Carrots along the way are munched on the spot and line up along the bottom. There are lily pads, hay rolls to bounce on, burrows, a turnip to pull out, a flower to float down under and lots more. Falling in the water is a splash and a bubble ride back. At the end it finds the pink rabbit: they run to each other and cuddle, and count the carrots.', fields: () => BUNNY_FIELDS, extra: bunnyLevelsHTML,
    engine: 'BunnyHop', score: ([{ result: r }]) => ({ stars: 3, line: `🥕 ${r.carrots || 0} carrot${r.carrots === 1 ? '' : 's'}<br>💗 One big cuddle` }), prepare: prepareBunny, progress: { bunny: 'carrots and cuddles' } },
  { key: 'gameRobot', folder: 'pretend', img: 'robot', short: 'Build a robot bigger and bigger while it rolls along, until it flattens the whole jungle.', icon: '🤖', name: 'Robot Rumble', note: 'A little robot rolls through the jungle and never stops. Parts ride past on a belt along the bottom, different ones all the time: blocks, wheels, legs, drills, saws, hammers, chomping jaws, rockets, cannons, flags and more. They drag one onto the robot, or just tap it and it flies to a good place. Every part fits somewhere. At first even a bush slows the robot down; each part makes it bigger and stronger, until trees and boulders go flying. A tap above the belt makes it jump and land with a stomp. Animals in the trees are never hurt: they hop on and ride along. At the end it charges through a wall of rock.', fields: () => ROBOT_FIELDS,
    engine: 'RobotRumble', score: ([{ result: r }]) => ({ stars: 0, line: `🔩 ${r.parts || 0} part${r.parts === 1 ? '' : 's'}<br>💥 ${r.smashed || 0} smashed${r.riders ? `<br>🐵 ${r.riders} animal${r.riders === 1 ? '' : 's'} along for the ride` : ''}` }), prepare: prepareRobot, progress: { robot: 'robot rumble' } },
  { key: 'gameDiver', folder: 'pretend', img: 'diver', short: 'Dive down a beautiful reef for dinner and treasure, and bring it up to the boat.', icon: '🤿', name: 'Lantern Lagoon', note: 'A diver from an island family swims down through a big warm reef to find their dinner. They hold or drag a finger and he swims towards it; tap something and he goes to it and does the right thing: picks up a shell, snips seaweed, or knocks on a clam (three taps and it opens, with a pearl inside). What he finds lines up in his bag, which makes him slower as it fills, and things float out if it\'s too full. The boat above counts it all out. A ring of bubbles shows his air; when it\'s gone he whooshes up to the top by himself and takes a big breath. Day turns to night as they play: the reef glows, and the torch on his helmet comes on. The pictures at the top are what the family would like for dinner. When they\'re all in the boat, everyone eats together on the beach. Special finds are kept on a shelf from one game to the next.', fields: () => DIVER_FIELDS, extra: diverLevelsHTML,
    engine: 'LagoonDiver', score: ([{ result: r }]) => ({ stars: 0, line: `🐚 ${r.found || 0} thing${r.found === 1 ? '' : 's'} found${r.full ? '<br>🧺 A full dinner basket' : ''}${r.special ? `<br>✨ ${r.special} new on the treasure shelf` : ''}` }), prepare: prepareDiver, progress: { diver: 'lantern lagoon' } },
  { key: 'gameMemory', folder: 'matching', img: 'memory', short: 'Pick a deck, then turn over cards to find the matching pairs.', icon: '🃏', name: 'Memory game', note: 'They pick a deck (animals, vehicles, food or dinosaurs), and two of each card are dealt face down. Tap one and it turns over and says its name, then another. A match goes "Match!" and the pair flies up to line up at the top of the screen; otherwise "Not a match." and both turn back over. Tapping another card straight away covers the last two at once, so they can go as fast as they like. Shapes take the place of a deck whose pictures can\'t load.', fields: () => MEMORY_FIELDS,
    engine: 'MemoryGame', score: ([{ mistakes, result: r }]) => ({ stars: mistakes <= r.pairs * 0.75 ? 3 : mistakes <= r.pairs * 1.5 ? 2 : 1, line: `🃏 ${r.pairs} pairs in ${r.pairs + mistakes} goes` }), prepare: prepareMemory, progress: { memory: 'memory game' } },
  { key: 'gamePuzzle', folder: 'puzzles', img: 'puzzle', short: 'Put a picture of an animal back together. 12, 24 or 40 pieces.', icon: '🧩', name: 'Jigsaw puzzle', note: 'A picture of an animal shows whole, then breaks into jigsaw pieces that jumble up at the side. They drag each piece to its place; near enough and it clicks in. On the wrong place it slides back. Three levels: about 3, 4 and 5 years old. To make any level harder, take the picture off the board, turn the pieces, or both.', fields: () => PUZZLE_FIELDS, extra: puzzleLevelsHTML,
    engine: 'Puzzle', prepare: preparePuzzle, progress: { puzzle: 'jigsaw puzzle' } },
  { key: 'gameWood', folder: 'puzzles', img: 'wood', short: 'Fit painted wooden pieces back into a shape: a T, an egg, a house, a heart.', icon: '🔶', name: 'Wooden shape puzzle', note: 'Like the wooden four-in-one boards. A shape made of painted pieces shows whole, then the pieces lift out and wait at the side, already the right way up. They fill the hollow again, any way that fits. A piece can go anywhere there is room and be moved again later; it is only sent back if it overlaps another piece or the edge. Pieces snap to a grid on the boards that have one, and to corners on the rest. With just a grid, a tap turns a piece. It is finished when they are all in. 26 shapes in three sizes of difficulty, and three amounts of help.', fields: () => WOOD_FIELDS, extra: woodLevelsHTML,
    engine: 'WoodPuzzle', prepare: prepareWood, progress: { wood: 'wooden shape puzzle' } },
  { key: 'gameStack', folder: 'puzzles', img: 'stack', short: 'Stack sleepy animals higher and higher, until the tower reaches the star.', icon: '🦉', name: 'Sleepyhead Tower', note: 'An owl brings sleepy animals in their blankets, one at a time, and they stack them on a tree stump in a pond. Touch anywhere and the animal follows the finger, for as long as they like; a pale shadow shows where it will come to rest. Let go, and it comes down gently. Then it is real weight and balance: a good tower stands still, a bad one leans, wobbles and topples, and the animals look worried. Whoever falls goes splash, pops up laughing and is the next to come back. A little frog climbs up as it grows. When the tower is past the lanterns and stands still for two seconds, the frog lights the star. Then there are two big buttons: done, or keep going up, past birds, a cloud whale and the moon, to beat the flag at their best height.', fields: () => STACK_FIELDS, extra: stackLevelsHTML,
    engine: 'SleepyTower', score: ([{ result: r }]) => ({ stars: 3, line: `⭐ ${r.high} blocks high${r.best > r.high ? `<br>🚩 Best: ${r.best}` : ''}` }), prepare: prepareStack, progress: { stack: 'sleepyhead tower' } },
  { key: 'gameRows', folder: 'puzzles', img: 'rows', short: 'Fill a row with garden creatures, and it turns into a caterpillar that walks away.', icon: '🐛', name: 'Caterpillar Parade', note: 'Soft little creatures float down under leaf umbrellas. They drag one wherever there is room, up as well as down, and a glowing shape shows where it will sit. Any creature with nothing on top can be picked up and moved again, so nothing is a mistake. The orange button on each side drops the piece at once, and a tap on an empty place sends it across to there. When a row is full its creatures join up into a caterpillar with feet and a hat, wiggle, and walk off to a branch at the side. A row all in one colour gets a crown, one with lots of colours a rainbow, and an egg in a row hatches. If it gets too full, the lowest ones yawn and go off to bed. At the end every caterpillar turns into a butterfly, and they are counted one by one.', fields: () => ROWS_FIELDS, extra: rowsLevelsHTML,
    engine: 'CaterpillarParade', score: ([{ result: r }]) => ({ stars: r.rows < r.goal ? 2 : 3, line: `🐛 ${r.rows || 0} caterpillar${r.rows === 1 ? '' : 's'}<br>🦋 ${r.rows || 0} butterfl${r.rows === 1 ? 'y' : 'ies'}` }), prepare: prepareRows, progress: { rows: 'caterpillar parade' } },
  { key: 'gameSlime', folder: 'puzzles', img: 'slime', short: 'Split the slime and join it up again, to get everyone down through the drains.', icon: '🫧', name: 'Slip and Split', note: 'A jelly slime with dots in its belly goes down through old drains and caves to the pool where its family lives. Hold it (or tap twice) and a bubble shows every way to split it in two: 4 is 1 and 3, or 2 and 2. Drag a slime onto another and they join: "Three and two... five!" Each drain only fits one size. Too big gets stuck like a cork, and too small rattles about and climbs out. There are also plates that need somebody heavy, scales to balance, a wheel that wants two the same, low tunnels, a mushroom to bounce on, doors with locks, a lost baby and a thirsty flower. Everyone waits in their place until the last one is in, and then they all go down together. Nobody loses, and it can always be done from wherever they have got to.', fields: () => SLIME_FIELDS, extra: slimeLevelsHTML,
    engine: 'SlimeDrop', prepare: prepareSlime, progress: { slime: 'slip and split' } },
  { key: 'gameCrew', folder: 'letters', img: 'crew', short: 'Three block friends make bridges, stairs and towers to get a small animal home.', icon: '🧱', name: 'Block Crew', note: 'Three wooden block friends, One, Two and Three, are 1, 2 and 3 blocks high. They help a small animal home to its family: a bunny to its burrow, a duckling to its pond, and five more. Things are in the way, and the friends have to make exactly the right amount. They lie end to end across a gap, stand side by side as stairs, stand on each other\'s heads to reach a bell or hold up a gate, or balance a pile of stones. Sometimes part of it is there already, like a log in the gap. They drag a friend, and a pale one shows how it will sit; any way that adds up is right. When it works, the blocks light up one by one and it says "Three and two... five!", and the animal goes across. Too long boings back, too short and they tumble in the stream and climb out giggling. Any friend can be taken out again at any time.', fields: () => CREW_FIELDS, extra: crewLevelsHTML,
    engine: 'BlockCrew', prepare: prepareCrew, progress: { crew: 'block crew' } },
  { key: 'gameFactory', folder: 'puzzles', img: 'factory', short: 'Feed the machine the right parts, pull the lever, and a toy comes out alive.', icon: '🏭', name: 'Toy Factory', note: 'Parts on a shelf, a friendly machine, and a blueprint of a toy with an empty outline for every part it needs. They drag packs of parts into the machine and the outlines fill in. Parts come in packs of 1, 2, 3 or more, so 4 wheels might be 2 and 2, or 3 and 1. Too many, and the machine burps the pack back out. Anything can be dragged out of the blueprint again. When every outline is full there is a big lever to pull: the machine shakes and puffs, and the toy rolls out, comes alive and joins the parade shelf. From level 2 a snipper cuts a pack in two and a joiner clips two together; outlines on one wooden bar only take one whole pack. At level 3 there are two machines: the first makes a part, like the arm of a robot, and then makes the rest of them by itself. 12 toys, different ones each time, in the colours of the packs they chose.', fields: () => FACTORY_FIELDS, extra: factoryLevelsHTML,
    engine: 'ToyFactory', score: ([{ mistakes, result: r }]) => ({ stars: !mistakes ? 3 : mistakes <= 3 ? 2 : 1, line: `🧸 ${r.toys.join('<br>🧸 ')}` }), prepare: prepareFactory, progress: { factory: 'toy factory' } },
  { key: 'gameDressUp', folder: 'matching', img: 'dressup', short: 'Swap heads, middles and legs until every firefighter, doctor and astronaut is back together.', icon: '🧑‍🚒', name: 'Mix and match people', note: 'A row of people at work, each cut into three tiles: head, middle and legs, all mixed up. They drag a tile sideways onto another in the same row and the two swap, or tap one and then the other. When a column matches, it closes up into one card, the person does a little jump and it says who it is: "Firefighter!" Any column can turn into any person, and a finished one stays put. It is done when they all match, and then they all dance. 10 people, different ones each time: firefighter, astronaut, doctor, police officer, chef, builder, farmer, diver, pilot and artist.', fields: () => DRESS_FIELDS, extra: dressLevelsHTML,
    engine: 'DressUp', prepare: prepareDressUp, progress: { dressup: 'mix and match people' } },
  { key: 'gamePiano', folder: 'music', img: 'piano', short: 'Play the start of a well-known tune, key by key, then hear it played back.', icon: '🎹', name: 'Piano', note: 'Big keys that play real notes, each white key with its letter. They play the start of a well-known tune (17 of them: Twinkle Twinkle, Jingle Bells, Ode to Joy, Old MacDonald...), at their own speed, with the next key lit up and the whole tune along the top. Then it is played back in its proper rhythm and says its name. Medium and hard light up two keys at a time on some notes, to play as a harmony. The two can go down together or one after the other. Every key sounds the moment it is hit, and notes ring on over each other. A wrong key still sounds, and the right ones stay lit. A right letter counts in either octave.', fields: () => PIANO_FIELDS, extra: pianoLevelsHTML,
    engine: 'Piano', score: ([{ mistakes, result: r }]) => ({ stars: mistakes <= 2 ? 3 : mistakes <= 8 ? 2 : 1, line: `🎵 ${r.tunes.join('<br>🎵 ')}` }), prepare: preparePiano, progress: { piano: 'piano' } },
  { key: 'gameSpot', folder: 'matching', img: 'spot', short: 'Two round cards, and one picture is on both. Find it, again and again, before the sand runs out.', icon: '⏳', name: 'Spot the match', note: 'Two round cards with 6 pictures each: a mix of animals, food, vehicles, clothes, things at home and shapes. There is always one picture that is on both, and only one. They tap it on one card and then on the other, it goes in the row at the top, and two new cards come. The pictures are all different sizes and turned any way up, so the match might be a small dog on one card and a big dog on the other. The wrong two: "Not a match.", and they keep looking. A sand timer in the middle runs for the whole game: it ends when the row is full, or when the sand runs out, however many they have found.', fields: () => SPOT_FIELDS, extra: spotLevelsHTML,
    engine: 'SpotMatch', score: ([{ result: r }]) => ({ stars: r.found === r.goal ? 3 : r.found >= r.goal / 2 ? 2 : 1, line: `🔍 ${r.found} of ${r.goal} matches${r.timeUp ? ' before the sand ran out' : ''}` }), prepare: prepareSpot, progress: { spot: 'spot the match' } },
  { key: 'gamePipes', folder: 'puzzles', img: 'pipes', short: 'Turn and place pipes so the water gets to the duck\'s bath without leaking.', icon: '🚰', name: 'Connect the pipes', note: 'Water fills a long pipe along the top, then comes down into the board. They join the pipes up so it gets to the bath in the bottom corner, round the rocks, with no open ends. Tap a pipe to turn it. On levels 2 and 3 they also drag pipes over from the side. Four bolts: it can\'t be moved or turned. A silver disc: it turns but doesn\'t move. A tank takes the water longer to fill. Levels 2 and 3 can also have three stars to collect, one-way valves, crossovers and two ways out. GO sends the water through fast, any time, and it slows down again if there\'s a problem. A leak can be fixed while the water is running: the water on the floor rises, and drains away once the leak is closed. If it gets to the top of the bath, too much has leaked and they start the water again, with the pipes where they are.', fields: () => PIPES_FIELDS, extra: pipesLevelsHTML,
    engine: 'Pipes', score: ([{ result: r }]) => r.stars === null ? null : { stars: r.stars, line: `⭐ ${r.stars} of 3 stars` }, prepare: preparePipes, progress: { pipes: 'connect the pipes' } },
  { key: 'gameMarbles', folder: 'pretend', img: 'marbles', short: 'Build a marble run, higher and higher, and send steel balls down it.', icon: '🔵', name: 'Marble tower', note: 'They build a marble run from the ground up, out of chunky blocks that are cut open so the ball can always be seen. Drag a piece over from the side and a glowing place shows where it goes (or just tap it, and it goes on top). Long runs slant down from one tower to another: rails, wavy rails, see-through tubes and a jump over a gap. Both ends light up while one is dragged, and if there is no tower at the other end, one is started. There is no way to build one that doesn\'t work: gaps are filled with a clear tube. The big red button drops a steel ball in at the top, as many as they like, and the screen follows it down. Swipe the sky to look up and down. A tap turns a piece round, dragging it away takes it off, the blue arrow undoes, and the grey one starts again if it is held down. In the ground there can be a tray, a big bell, a xylophone or a spinning bowl, where the balls line up.', fields: () => MARBLE_FIELDS, extra: marbleLevelsHTML,
    engine: 'MarbleTower', score: () => ({ stars: 0, line: '' }), prepare: prepareMarbles, progress: { marbles: 'marble tower' } },
  { key: 'gameDigger', folder: 'pretend', img: 'digger', short: 'Dig down into the mountain for gems, and mind the boulders and the goblins.', icon: '💎', name: 'Glimmer Mine', note: 'A dwarf with a lantern digs tunnels down through the mountain: soft earth, clay, blue stone, glowing mushroom caves and the warm deep. Hold a finger down and he digs towards it, or tap a place to send him there. He can climb back up any tunnel. Each gem he digs out goes on the shelf, in a row with the others of its colour. Dig under a boulder and it wobbles and creaks for a moment before it falls. Sneaky goblins creep along the tunnels after him, and one that gets hold of him runs off with a gem: tap it to chase it, or flash the lantern to make it drop the gem. The cart button takes him home. There is nothing to lose: a bump only makes him see stars, and if a gem is lost there is always another to dig up. When the shelf is full he rides home and the gems are counted.', fields: () => DIGGER_FIELDS, extra: diggerLevelsHTML,
    engine: 'GemDigger', score: ([{ result: r }]) => ({ stars: 3, line: `💎 ${r.gems || 0} gems on the shelf${r.extra ? `, and ${r.extra} more in the sack` : ''}` }), prepare: prepareDigger, progress: { digger: 'glimmer mine' } },
  { key: 'gameBlast', folder: 'pretend', img: 'blast', short: 'Drop a fizzpot, run clear, boom! Blow up rocks all the way to the treasure chest.', icon: '💥', name: 'Boom Cave', note: 'Seen from above, Nugget, a dwarf boy, goes in at the mouth of a cave and up through the mountain to a treasure chest: an old mine, glowing mushrooms, crystals, and a vault with a big door. Tap the floor and he runs there. The big button drops a fizzpot, and the squares its blast will reach light up, faster and faster, so they can see where to run. The blast breaks cracked rocks, sets off barrels and crystals, and sends goblins off in a puff. Under the rocks are gems, which line up down the side, and things that make him stronger: a bigger blast, more fizzpots, quicker boots, a bubble. Two or three tunnels are blocked by a wall so many slabs thick, with a crate of special pots: a pot of 3 clears exactly three. So a wall of 5 takes a 3 and a 2, or whatever else makes five. Too few leaves some standing, for another pot; too many puffs soot in his face and that pot clears nothing. Lanterns on the way are safe places. Nobody can lose: out of hearts, he wakes up at the last lantern.', fields: () => BLAST_FIELDS, extra: blastLevelsHTML,
    engine: 'BoomCave', score: ([{ result: r }]) => ({ stars: r.rests > 3 ? 2 : 3, line: `💎 ${r.gems} gems<br>💥 ${r.booms} booms` }), prepare: prepareBlast, progress: { blast: 'boom cave' } },
  { key: 'gameScrap', folder: 'pretend', img: 'scrap', short: 'Send robots to grab flags and factories, build an army, and knock down the other fort.', icon: '🤖', name: 'Scrapyard Scramble', note: 'Two armies of robots, orange (theirs) and teal (the tablet\'s), on a map divided into territories. Get a robot to a flag and the territory is theirs, and so is any factory in it. Factories build new robots and tanks all the time, and the more flags they hold, the faster they go. They win by knocking down the other fort, or getting inside it. They drag the ground to look around, tap the small map to jump somewhere, and tap robots and then a place to send them, or drag straight from a robot to a flag. Robots with nothing to do grab flags and empty tanks by themselves. Beaten robots fly to pieces: cogs, springs and a surprised head. Five levels, from a first battle that can\'t be lost to a full-size war for a grown-up.', fields: () => SCRAP_FIELDS, extra: scrapLevelsHTML,
    engine: 'ScrapyardScramble', score: ([{ result: r }]) => r.left ? null : ({ stars: r.won ? 3 : 1, line: `🚩 ${r.flags} flag${r.flags === 1 ? '' : 's'}<br>⚙️ ${r.smashed} smashed` }), prepare: prepareScrap, progress: { scrap: 'scrapyard scramble' } },
  { key: 'gameContraptions', folder: 'puzzles', img: 'contraptions', short: 'Put the missing parts into a crazy machine, press GO and watch it run.', icon: '⚙️', name: 'Crazy contraptions', note: 'A machine where one thing sets off the next: a ball rolls down a ramp, dominoes fall, a fan blows, a cannon goes off, a guinea pig runs. At the end something good happens, and the picture at the top shows what: a bell rings, a puppy gets its dinner, the cat wakes up, a rocket goes up. Some parts are missing and wait in the tray. They drag them in and press GO. If it doesn\'t get to the end, everything goes back to the start, the parts they put in stay, and the place it got to glows. They can have as many goes as they like, and can press GO any time just to watch. 24 machines: 8 easy, 8 medium and 8 hard. Starts count as mistakes only once every place is filled, and the first one is free.', fields: () => CONTRAPTION_FIELDS, extra: contraptionLevelsHTML,
    engine: 'Contraptions', score: ([{ result: r }]) => ({ stars: !(r.fails > 1) ? 3 : r.fails <= 5 ? 2 : 1, line: r.tries > 1 ? `🔧 It worked on go number ${r.tries}` : '🔧 It worked first go' }), prepare: prepareContraptions, progress: { contraptions: 'crazy contraptions' } },
  { key: 'gameMouse', folder: 'puzzles', img: 'mouse', short: 'Push crates about a maze and bring the cheeses home, while the cats aren\'t looking.', icon: '🐭', name: 'Push and Squeak', note: 'A mouse pushes a crate out of its doorway and runs about a maze for the cheeses, then brings them home to its hole. Tap the floor and it runs there. A crate next to it lights up with arrows: drag it away from the mouse to push it, or towards the mouse to pull it. A tap pushes too. One crate is easy to push; two in a row, or pulling one, is slower, and three won\'t move. Brick walls never move. The cats wander about and see in a straight line, shown as a pale beam, until a crate or a wall is in the way, so a crate is something to hide behind. A cat shut in with crates curls up and goes to sleep. The more cheese the mouse carries, the slower it runs. If it\'s caught, the cat gulps it down, a mouse pops out of the hole, and the cheese it was carrying is left where it was: nothing that\'s home is lost, and it never ends until all the cheese is in. A new maze every time.', fields: () => MOUSE_FIELDS, extra: mouseLevelsHTML,
    engine: 'PushAndSqueak', score: ([{ result: r }]) => ({ stars: r.caught <= 2 ? 3 : 2, line: `🧀 ${r.cheeses} cheeses home` }), prepare: prepareMouse, progress: { mouse: 'push and squeak' } },
];
for (const game of GAMES) { game.id = game.key.slice(4).toLowerCase(); if (game.engine && !game.place) game.place = '#draw'; }
