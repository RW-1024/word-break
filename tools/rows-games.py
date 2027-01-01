#!/usr/bin/env python3
"""Checks Caterpillar Parade (rows.js). Nothing is sent anywhere.

    python3 tools/rows-games.py            2000 boards and 200 random tappers for each level, about 2 minutes
    python3 tools/rows-games.py 300 10     300 boards and 10 tappers

Boards: on each, pieces are first put in any old how, with the full rows and the ones gone to bed taken out as in the game. From wherever that
leaves it, the piece that comes must have a place that covers no gap, and using those places a row must be finished within 15 pieces. Tried twice: with pieces
dragged into any gap, and with pieces that can only be let fall (then a row is only hoped for, and how often it's made is counted).
Tappers: a made-up child pokes, drags, holds and presses at random through the same touches as a real finger, in the real game, until it ends by itself.
Ends with an error if anything was wrong."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

boards = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
tappers = int(sys.argv[2]) if len(sys.argv) > 2 else 200
BOARDS = """([level, boards]) => {
  const R = CaterpillarParade._rules, L = R.LEVELS[level], bad = []; let worst = 0, sum = 0, done = 0, dropped = 0, dropTries = 0, covered = 0, offers = 0; const shapes = {};
  const clean = B => { let rows = 0; for (let n = 0; n < 30; n++) { const full = R.fullRows(B); if (full.length) { rows += full.length; R.takeRows(B, full); R.settle(B); continue; } if (R.tooFull(B)) { R.takeRows(B, Array.from({ length: R.BED }, (_, i) => R.TALL - 1 - i)); R.settle(B); continue; } return rows; } bad.push('a board that never comes to rest'); return rows; };
  const right = B => { for (const p of B.pieces) { if (p.cells.some(([a, b]) => R.at(B, p.x + a, p.y + b) !== p)) return 'a square is lost'; } if (B.grid.filter(Boolean).length !== [...B.pieces].reduce((n, p) => n + p.cells.length, 0)) return 'squares left behind'; if (R.settle(B).size) return 'something hangs in the air'; return ''; };
  for (let n = 0; n < boards; n++) for (const falling of [false, true]) {
    const r = R.random(n * 7919 + level), B = R.makeBoard(L.wide), memo = { since: 0 };
    for (let k = Math.floor(r() * 32); k > 0; k--) { const o = R.offer(B, level, r, memo), cells = R.turned(o.cells, L.turning ? Math.floor(r() * 4) : 0), x = Math.floor(r() * (L.wide - R.wideOf(cells) + 1)); let y = R.dropTo(B, cells, x, -R.highOf(cells));
      if (r() < .3) { const spots = []; for (let q = 0; q < R.TALL; q++) if (R.fits(B, cells, x, q) && !R.fits(B, cells, x, q + 1)) spots.push(q); if (spots.length) y = spots[Math.floor(r() * spots.length)]; }
      R.put(B, { cells }, x, y); if (clean(B)) memo.since = 0; }
    const wrong = right(B); if (wrong) { bad.push(`board ${n}: ${wrong}`); continue; }
    let made = 0, pieces = 0; if (falling) dropTries++;
    while (!made && pieces < 40) {
      const o = R.offer(B, level, r, memo); offers++; shapes[o.name] = (shapes[o.name] || 0) + 1; let place = o.best;
      if (falling) { let top = null; for (const cells of L.turning ? R.waysOf(o.cells) : [o.cells]) for (let x = 0; x <= L.wide - R.wideOf(cells); x++) { const y = R.dropTo(B, cells, x, -R.highOf(cells)), s = R.rate(B, cells, x, y).score; if (!top || s > top.score) top = { cells, x, y, score: s }; } place = top; }
      else if (place.covers || !R.fits(B, place.cells, place.x, place.y)) { bad.push(`board ${n}: no good place for the ${o.name}`); break; }
      if (!place.drop) covered++; R.put(B, { cells: place.cells }, place.x, place.y); made = clean(B); pieces++;
    }
    if (falling) dropped += made ? 1 : 0; else { worst = Math.max(worst, pieces); sum += pieces; done++; if (!made || pieces > 15) bad.push(`board ${n}: ${made ? pieces + ' pieces' : 'no row'}`); }
  }
  return { bad, worst, mean: sum / done, dropped: dropped / dropTries, offers, shapes }; }"""
TAPPER = """([level, seed]) => {
  const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); let ended = null;
  const C = CaterpillarParade; C.start({ root, level, seed, speed: seed % 2 ? 'slow' : 'normal', hint: true, sounds: false, say: () => Promise.resolve(), onDone: r => { ended = r; } }); const s = C._st(); C._stepOnly(1); s.jobs.length = 0;
  const R = C._rules, r = R.random(seed * 31 + level), bad = new Set(), hand = C._touch, on = () => C._st() === s; let secs = 0, beds = 0, still = 0, was = '';
  const go = ms => { for (let t = 0; t < ms && on(); t += 32) { C._stepOnly(32); secs += .032; } };
  const look = () => { if (!on()) return; for (const p of s.B.pieces) if (!Number.isFinite(p.x + p.y) || p.cells.some(([a, b]) => R.at(s.B, p.x + a, p.y + b) !== p)) bad.add('a square is lost'); const now = s.made.length + ',' + s.count + ',' + s.mode; still = now === was ? still + 1 : 0; was = now; if (still > 260) { bad.add('nothing new for a long time: ' + s.mode); return true; } };
  const style = seed % 4;   // pokes all over, drags about, mostly the buttons, or a bit of everything with a palm resting
  while (on() && secs < 1500) {
    const where = r() < (style === 2 ? .8 : .15) ? s.buttons[r() < .5 ? 0 : 1] : { x: r() * s.w, y: r() * s.h }; if (style === 3 && r() < .3) hand('down', s.w - 20, s.h - 15, 9);
    hand('down', where.x, where.y, 1); go(30 + r() * 120); if (style === 1 || r() < .25) { for (let k = 0; k < 4; k++) { hand('move', r() * s.w, r() * s.h, 1); go(60 + r() * 200); } } if (r() < .1) hand('down', r() * s.w, r() * s.h, 2);
    hand(r() < .05 ? 'cancel' : 'up', where.x, where.y, 1); hand('up', 0, 0, 2); hand('up', 0, 0, 9); go(r() * 700); if (look()) break;
  }
  if (!ended) bad.add('it never ended'); const made = ended ? ended.rows : 0; beds = s.beds; if (on()) C.stop(); root.remove();
  return { bad: [...bad], secs, made, beds, pieces: s.count }; }"""

wrong = 0
with App(screen={'width': 1180, 'height': 788}) as app:
    for level in (1, 2, 3):
        found = app.run(BOARDS, [level, boards]); wrong += len(found['bad'])
        print(f"level {level}: {boards} boards, {len(found['bad'])} wrong; a row after {found['mean']:.1f} pieces, {found['worst']} at most; letting them fall only, {found['dropped']:.1%} got a row within 40", *found['bad'][:5], sep='\n   ' if found['bad'] else '', flush=True)
        print('   came:', ', '.join(f"{name} {n / found['offers']:.0%}" for name, n in sorted(found['shapes'].items(), key=lambda one: -one[1])), flush=True)
        if not tappers: continue
        seen = [app.run(TAPPER, [level, seed]) for seed in range(1, tappers + 1)]; bad = [f'seed {i + 1}: {", ".join(one["bad"])}' for i, one in enumerate(seen) if one['bad']]; wrong += len(bad); mean = lambda key: sum(one[key] for one in seen) / tappers
        print(f"   {tappers} random tappers, {len(bad)} wrong; {mean('made'):.1f} rows, {mean('beds'):.1f} times to bed, {mean('pieces'):.0f} pieces, {mean('secs'):.0f} s ({max(one['secs'] for one in seen):.0f} at most)", *bad[:5], sep='\n   ' if bad else '', flush=True)
    if app.errors: print('errors in the page:', *set(app.errors)); wrong += 1
sys.exit(1 if wrong else 0)
