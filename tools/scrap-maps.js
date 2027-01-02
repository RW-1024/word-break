#!/usr/bin/env node
/* Checks the rules of Scrapyard Scramble (scrap-rules.js) without a screen. Nothing is sent anywhere.

     node tools/scrap-maps.js             a quick look, about 2 minutes: 60 maps and a few games of each kind per level
     node tools/scrap-maps.js 400 60      400 maps and 60 games of each kind per level (long: about half an hour)
     node tools/scrap-maps.js 0 40 4,5    no maps, 40 games, only levels 4 and 5
     node tools/scrap-maps.js 0 40 5 even only one part: maps, even, child, players or save

   maps     every map has to pass ScrapRules.check, come out the same from the same seed, and be made quickly
   even     the computer against itself with the same brain on both sides (without the mercy it shows a small player on levels 2 and 3): neither side may win much more than the other, and the game has to take a fair time
   child    level 1: somebody who only taps the nearest flag that isn't theirs every 8 seconds, and the enemy fort when all are
   players  three scripted players against the level's own computer: weak (one hint followed every 9 s, factories left alone), medium (every 3 s, and it picks
            what the factories make), strong (the level 5 brain)
   save     a game kept half way and opened again goes on and ends

   In every game: nothing may be stuck for 20 s while it wants to go somewhere, no numbers may go bad, no step may take long. Ends with an error if anything was wrong. */
'use strict';
const path = require('path'); require(path.join(__dirname, '..', 'scrap-rules.js')); const R = globalThis.ScrapRules;
const MAPS = process.argv[2] === undefined ? 60 : +process.argv[2], GAMES = process.argv[3] === undefined ? 6 : +process.argv[3], ONLY = (process.argv[4] || '1,2,3,4,5').split(',').map(Number), PART = process.argv[5] || 'maps,even,child,players,save', FROM = +process.env.FROM || 1;
const SPAN = { 1: [3, 7], 2: [5, 10], 3: [7, 14], 4: [9, 18], 5: [13, 27] };   // minutes a game should take, most of the time
const wrong = new Map(), fault = text => wrong.set(text, (wrong.get(text) || 0) + 1), part = name => PART.includes(name), clock = () => Number(process.hrtime.bigint()) / 1e6;
const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1], share = (a, b) => b ? `${Math.round(a / b * 100)}%` : '-', min = t => (t / 60).toFixed(1);

// plays one game to the end. each(world) is called every step; answers the world with what was seen on the way
function play(level, seed, brains, options, each, most = 45) {
  const map = R.make(level, seed), world = R.makeWorld(map, { brains, ...options }), watch = new Map(), seen = { slowest: 0, slow: 0, time: 0, stuck: 0, steps: 0, units: 0 }; let w = world;
  while (!w.over && w.t < most * 60) {
    if (each) w = each(w) || w; const a = clock(); R.step(w); const d = clock() - a; seen.time += d; if (d > 8) seen.slow++; if (d > seen.slowest) seen.slowest = d; seen.steps++; seen.units = Math.max(seen.units, w.units.length); w.news.length = 0;
    if (w.tick % 20 === 0) for (const u of w.units) {
      if (!Number.isFinite(u.x + u.y + u.hp + u.px + u.head + u.cool)) { fault(`level ${level}, seed ${seed}: a bad number in a ${u.kind}`); return { w, seen }; } for (const m of u.spots) if (!Number.isFinite(m.x + m.y)) fault(`level ${level}, seed ${seed}: a man has a bad place`); if (u.type === 'robot' && u.men !== u.spots.length) fault('men and spots differ');
      const k = watch.get(u.id); if (!u.want || !k || k.at !== (u.order && u.order.at) || Math.hypot(u.x - k.x, u.y - k.y) > 1) watch.set(u.id, { x: u.x, y: u.y, t: w.t, at: u.order && u.order.at }); else if (w.t - k.t > 20) { seen.stuck++; fault(`level ${level}: stuck for 20 s`); if (process.env.SHOW) console.log('   stuck', level, seed, Math.round(w.t), u.kind, u.x.toFixed(1), u.y.toFixed(1), JSON.stringify(u.order)); watch.delete(u.id); } }
    if (w.tick % 200 === 0) for (const b of w.buildings) if (!Number.isFinite(b.left + b.hp + b.secs)) fault(`a bad number in a ${b.kind}`);
  }
  return { w, seen };
}
// the scripted players, for side 0
const weak = w => { if (w.tick % 180 === 60) { const s = R.suggest(w, 0); if (s) R.order(w, s.ids.slice(0, 1), s.target); } };
const medium = w => { if (w.tick % 60 === 20) { const s = R.suggest(w, 0); if (s) R.order(w, s.ids, s.target); } if (w.tick % 400 === 0) for (const b of w.buildings) if (b.side === 0 && b.choices.length && b.left < 0.1) { const c = b.choices.filter(k => R.KINDS[k].type !== 'gun' && k !== 'fixer' && k !== 'hauler'); R.setMaking(w, b.id, c[(b.id + w.tick / 400) % c.length | 0]); } };
const child = w => { if (w.tick % 160 !== 60) return; const free = w.zones.filter(z => z.side !== 0); let best = null, gap = 1e9; const home = w.zones.find(z => z.home === 0).flag; for (const z of free) { let d = Math.hypot(z.flag.x - home.x, z.flag.y - home.y); if (d < gap) { gap = d; best = z; } } R.sendNearest(w, 0, best ? { zone: best.id } : { building: w.buildings.find(b => b.kind === 'fort' && b.side === 1).id }); };
const strong = { ...R.BRAINS[5] };

const speed = { steps: 0, time: 0, slowest: 0, slow: 0 }; const add = seen => { speed.steps += seen.steps; speed.time += seen.time; speed.slow += seen.slow; speed.slowest = Math.max(speed.slowest, seen.slowest); };
for (const level of ONLY) {
  if (part('maps') && MAPS) {
    const looks = {}; let time = 0, slowest = 0; for (let seed = FROM; seed < FROM + MAPS; seed++) { const a = clock(); let map; try { map = R.make(level, seed); } catch (e) { fault(String(e.message)); continue; } const d = clock() - a; time += d; slowest = Math.max(slowest, d); for (const text of R.check(map)) fault(`level ${level}, seed ${seed}: ${text}`); looks[map.look] = (looks[map.look] || 0) + 1; if (seed < FROM + 5 && JSON.stringify(R.make(level, seed)) !== JSON.stringify(map)) fault('the same seed made two maps'); }
    console.log(`level ${level}: ${MAPS} maps, ${(time / MAPS).toFixed(0)} ms each, ${slowest.toFixed(0)} at most; ${Object.entries(looks).map(([k, n]) => `${k} ${n}`).join(', ')}`); if (slowest > 400) fault(`level ${level}: a map took ${slowest.toFixed(0)} ms`);
  }
  if (part('even') && GAMES && level > 1) {
    const won = [0, 0], how = {}, times = []; let open = 0, stuck = 0; const t = { steps: 0, time: 0, slowest: 0, units: 0 };
    for (let seed = FROM; seed < FROM + GAMES; seed++) { const { w, seen } = play(level, seed, [{ mercy: 0 }, { mercy: 0 }], { lose: true }); add(seen); stuck += seen.stuck; t.steps += seen.steps; t.time += seen.time; t.slowest = Math.max(t.slowest, seen.slowest); t.units = Math.max(t.units, seen.units); if (!w.over) { open++; continue; } won[w.over.won]++; how[w.over.how] = (how[w.over.how] || 0) + 1; times.push(w.t); }
    const s = times.slice().sort((a, b) => a - b); console.log(`level ${level}: computer against itself ${won[0]} : ${won[1]}${open ? `, ${open} without an end` : ''}; ${s.length ? `${min(s[0])} to ${min(s[s.length - 1])} min, middle ${min(middle(s))}, most between ${min(s[Math.floor(s.length * 0.1)])} and ${min(s[Math.floor(s.length * 0.9)])}` : ''}; ${JSON.stringify(how)}; ${stuck} stuck; ${(t.time / t.steps).toFixed(2)} ms a step, ${t.slowest.toFixed(1)} at most, up to ${t.units} units`);
    if (open) fault(`level ${level}: ${open} games without an end`); const n = won[0] + won[1]; if (Math.abs(won[0] - n / 2) > 0.05 * n + 2 * Math.sqrt(n) / 2) fault(`level ${level}: one side wins too often`); if (GAMES > 3 && s.length && (middle(s) < SPAN[level][0] * 60 || middle(s) > SPAN[level][1] * 60)) fault(`level ${level}: games take ${min(middle(s))} minutes`);
  }
  if (part('child') && GAMES && level === 1) {
    const times = []; let won = 0; for (let seed = FROM; seed < FROM + GAMES * 2; seed++) { const { w, seen } = play(1, seed, [null, true], {}, child, 20); add(seen); if (w.over && w.over.won === 0) { won++; times.push(w.t); if (w.t < 170 || w.t > 430) fault(`level 1: a child's game of ${min(w.t)} minutes`); } else fault(`level 1, seed ${seed}: the child didn't win`); }
    const s = times.sort((a, b) => a - b); console.log(`level 1: the child wins ${won} of ${GAMES * 2}, in ${min(s[0] || 0)} to ${min(s[s.length - 1] || 0)} min, middle ${min(middle(s) || 0)}`);
  }
  if (part('players') && GAMES) {
    const row = []; for (const [name, brain, each] of [['weak', null, weak], ['medium', null, medium], ['strong', strong, null]]) { let won = 0, lost = 0; const times = []; for (let seed = FROM + 500; seed < FROM + 500 + GAMES; seed++) { const { w, seen } = play(level, seed, [brain, true], {}, each, 45); add(seen); if (w.over) { if (w.over.won === 0) won++; else lost++; times.push(w.t); } } if (lost && !R.LEVELS[level].lose) fault(`level ${level}: the player lost`); row.push(`${name} ${share(won, GAMES)}${won + lost < GAMES ? ` (${GAMES - won - lost} open)` : ''} in ${times.length ? min(middle(times)) : '-'} min`); }
    console.log(`level ${level}: wins against the computer: ${row.join(', ')}`);
  }
  if (part('save') && GAMES) {
    let most = 0, done = 0; const n = Math.min(GAMES, 4); for (let seed = FROM + 900; seed < FROM + 900 + n; seed++) { let text = '', swapped = false; const { w, seen } = play(level, seed, [strong, true], {}, now => { if (!swapped && now.t >= 150) { swapped = true; text = R.save(now); const again = R.load(text); if (!again) { fault('a kept game could not be opened'); return null; } if (again.map.ground.length !== now.map.ground.length || !(again.map.ground instanceof Uint8Array) || R.save(again) !== text) fault('a kept game came back different'); return again; } return null; }); add(seen); most = Math.max(most, text.length); if (w.over) done++; else fault(`level ${level}, seed ${seed}: a kept game didn't end`); }
    console.log(`level ${level}: ${done} of ${n} kept games went on to an end; ${Math.round(most / 1024)} KB at most`); if (most > 400 * 1024) fault('a kept game is too big'); if (R.load('{}') || R.load('not a game') || R.load('{"version":0}')) fault('a broken game was opened');
  }
}
if (speed.steps) { console.log(`${speed.steps} steps, ${(speed.time / speed.steps).toFixed(3)} ms each, ${speed.slowest.toFixed(1)} at most, ${speed.slow} over 8 ms`); if (speed.time / speed.steps > 1.5) fault('steps are slow'); if (speed.slow > speed.steps / 20000) fault(`${speed.slow} steps over 8 ms`); }
for (const [text, n] of wrong) console.log('  WRONG', text, n > 1 ? `(${n} times)` : ''); process.exit(wrong.size ? 1 : 0);
