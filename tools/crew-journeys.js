#!/usr/bin/env node
/* Checks the rules of Block Crew (block-crew.js) without a screen. Nothing is sent anywhere.

     node tools/crew-journeys.js          20000 journeys at each level, a few seconds
     node tools/crew-journeys.js 500      500 at each level

   For every obstacle of every journey: it can be done, its amounts suit the level, and every count has a line to say. Then from every state the crew
   can be in (all of them, not a sample) the help's own moves have to get to the end. And a child who puts anybody anywhere, and takes them out again,
   has to be able to go on from wherever that led, tumbles and all. Ends with an error if anything was wrong. */
'use strict';
const path = require('path'); global.window = global; require(path.join(__dirname, '..', 'block-crew.js'));
const R = BlockCrew._rules, LINES = BlockCrew.LINES, many = +process.argv[2] || 20000, wrong = new Map(), fault = text => wrong.set(text, (wrong.get(text) || 0) + 1);
const MOST = { 1: 4, 2: 6, 3: 6 }, STOPS = { 1: 4, 2: 5, 3: 6 }, random = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

// what the screen does with a crew that isn't enough: they come down
const comeDown = p => { const now = R.checkPuzzle(p); if (now.is === 'short') for (const j of now.jobs) p.crew[j] = []; return now.is; };
const show = stop => stop.jobs.map(q => `${q.kind} ${q.size}${q.given ? ` with ${q.given} there` : ''}`).join(' and ');
// does what the help says until it's solved. Answers how many moves it took
function finish(p, stop, from) {
  for (let moves = 0; moves < 12; moves++) { if (R.checkPuzzle(p).is === 'solved') return moves; const m = R.nextMove(p); if (!m) { fault(`no next move: ${show(stop)} from ${from}`); return 99; } if (m.to < 0) R.takeFriend(p, m.f); else if (R.putFriend(p, m.f, m.to) === 'over') { fault(`the help put too many in: ${show(stop)} from ${from}`); return 99; } comeDown(p); }
  fault(`not solved in 12 moves: ${show(stop)} from ${from}`); return 99;
}
// every way three friends can be shared out without too many anywhere, in every order
function states(stop) {
  const out = [], visit = p => { const key = JSON.stringify(p.crew); if (seen.has(key)) return; seen.add(key); out.push(p.crew.map(c => c.slice())); for (const f of R.FRIENDS) for (let j = -1; j < stop.jobs.length; j++) { const q = { stop, crew: p.crew.map(c => c.slice()) }; if (j < 0) R.takeFriend(q, f); else R.putFriend(q, f, j); visit(q); } }, seen = new Set(); visit(R.makePuzzle(stop)); return out;
}
const known = new Map();   // obstacles that have been gone through already
for (const level of [1, 2, 3]) {
  const kinds = {}, animals = new Set(); let obstacles = 0, part = 0, longest = 0;
  for (let seed = 1; seed <= many; seed++) {
    const journey = R.makeJourney(level, seed), rnd = random(seed), told = JSON.stringify(journey); animals.add(journey.animal); if (told !== JSON.stringify(R.makeJourney(level, seed))) fault('the same seed made two journeys'); if (journey.stops.length !== STOPS[level]) fault(`level ${level} has ${journey.stops.length} obstacles`);
    if (level > 1 && !journey.stops.some(stop => stop.jobs.some(q => q.given))) fault(`level ${level}, seed ${seed}: nothing is part done`); if (level === 3 && journey.stops.filter(stop => stop.kind === 'both').length < 4) fault('level 3 without two jobs at once');
    for (const stop of journey.stops) {
      obstacles++; const name = show(stop); kinds[stop.kind === 'both' ? 'two jobs' : stop.jobs[0].kind] = (kinds[stop.kind === 'both' ? 'two jobs' : stop.jobs[0].kind] || 0) + 1; if (stop.jobs.some(q => q.given)) part++;
      if (!known.has(level + name)) {
        known.set(level + name, 1); const ways = R.solutions(stop); if (!ways.length) fault(`can't be done: ${name}`);
        for (const q of stop.jobs) { if (q.size > MOST[level] || q.need < 1 || q.need + q.given !== q.size) fault(`level ${level}: ${name}`); if (q.kind === 'gate' && q.size < 2) fault('a gate too low to go under'); }
        for (const at of ways) stop.jobs.forEach((q, j) => { const crew = R.FRIENDS.filter(f => at[f - 1] === j); if (!LINES[R.countLine(q, crew)]) fault(`no line for ${crew} at ${name}`); });
        for (const crew of states(stop)) { longest = Math.max(longest, finish({ stop, crew: crew.map(c => c.slice()) }, stop, JSON.stringify(crew))); }
      }
      // a child who tries anything, then is helped from there
      const p = R.makePuzzle(stop); for (let i = 0; i < 12 && R.checkPuzzle(p).is !== 'solved'; i++) { const f = 1 + Math.floor(rnd() * 3), j = Math.floor(rnd() * (stop.jobs.length + 1)) - 1; if (j < 0) R.takeFriend(p, f); else R.putFriend(p, f, j); comeDown(p); const all = p.crew.flat(); if (new Set(all).size !== all.length) fault('a friend in two places'); }
      finish(p, stop, 'random moves');
    }
  }
  if (animals.size !== Object.keys(R.ANIMALS).length) fault(`level ${level} only has ${[...animals]}`);
  console.log(`level ${level}: ${many} journeys, ${obstacles} obstacles (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}), ${Math.round(part / obstacles * 100)}% part done; from any state, ${longest} moves at most`);
}
console.log(`${known.size} different obstacles`); for (const [text, n] of wrong) console.log('  WRONG', text, n > 1 ? `(${n} times)` : ''); process.exit(wrong.size ? 1 : 0);
