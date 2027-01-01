#!/usr/bin/env python3
"""Checks the caves Boom Cave makes up (blast-cave.js), and plays some by program. Nothing is sent anywhere.

    python3 tools/blast-caves.py            2000 caves at each level, and 100 played each way; a few minutes
    python3 tools/blast-caves.py 500 20     500 caves and 20 played

Each cave: everything loose can be blown up, each from a square with somewhere near enough to run to, whether the pot is the weakest or
the strongest; the key and every brazier can be got at; the door can't be walked round; and it all leads to the chest. There are two or
three walls that add up, at least one in the way. None can be walked round, each can be made exactly from its crate, and from every amount
that any pots in any order can leave, it can still be finished (every such amount is tried, not a sample).
Each game: one careful player, who opens every wall, and one who puts any pots at all on the walls, presses and taps anywhere for a minute and then runs only half the time. It has to end every
time, a pot has to clear exactly its own number of slabs or none, no blast may reach a square that wasn't marked, and no rock should have had to fall apart by itself.
Needs Python Playwright with Chromium. Ends with an error if anything was wrong."""
import os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

caves = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
games = int(sys.argv[2]) if len(sys.argv) > 2 else 100

CHECK = """([level, from, to]) => { const bad = []; let goes = 0, slowest = 0; for (let seed = from; seed < to; seed++) { const t = performance.now(); let wrong; try { const m = BoomCave._rules.make(level, seed); goes += m.goes; slowest = Math.max(slowest, performance.now() - t); wrong = BoomCave._rules.check(m); } catch (error) { wrong = [error.message]; } if (wrong.length) bad.push(seed + ': ' + wrong.join()); } return { bad, goes, slowest }; }"""
WALLS = """([level, caves]) => { const Q = BoomCave._rules, thick = {}, ways = {}; let main = 0, all = 0; for (let seed = 1; seed <= caves; seed++) for (const q of Q.make(level, seed).walls) { const n = q.cells.length, k = Q.waysToMake(n, q.sizes); all++; main += q.main; thick[n] = (thick[n] || 0) + 1; ways[Math.min(k, 5)] = (ways[Math.min(k, 5)] || 0) + 1; }
  const list = o => Object.entries(o).map(([k, v]) => `${k}: ${Math.round(v / all * 100)}%`).join(', '); return `${(all / caves).toFixed(1)} a cave, ${(main / caves).toFixed(1)} in the way; slabs ${list(thick)}; exact answers (5: or more) ${list(ways)}`; }"""
PLAY = """([level, seed, careless, random]) => {
  const Q = BoomCave._rules, rnd = Q.seeded(seed + 5), w = Q.makeWorld(Q.make(level, seed), { rnd }), bad = new Set(); let think = 0, riding = false, standing = w.walls.map(q => q.left);
  while (!w.done && w.t < 1800) {
    const marked = Float32Array.from(w.when); Q.step(w, 1 / 30);
    for (const n of w.news) { if (n.what === 'cart') riding = true; if (n.what === 'cartEnd') riding = false; if (n.what === 'boom' && n.kind !== 'crack' && !riding && n.cells.some(i => marked[i] === Infinity)) bad.add("a blast reached a square that wasn't marked"); if (n.what === 'again' && w.hero.i !== w.home) bad.add('up again in the wrong place'); }
    w.walls.forEach((q, k) => { const fell = w.news.filter(n => n.what === 'slabs' && n.wall === q).reduce((n, e) => n + e.pot.size, 0), up = q.cells.filter(i => w.cell[i] === 10).length; if (standing[k] - q.left !== fell || up !== q.left) bad.add('the wrong number of slabs fell'); standing[k] = q.left; });
    w.news = []; if ((think -= 1 / 30) > 0 || w.done) continue; think = 0.25; const h = w.hero; if (h.state !== 'on') continue;
    const at = Q.wallHere(w), any = at && at.sizes[Math.floor(rnd() * at.sizes.length)];
    if (w.t < random) { if (at && rnd() < 0.7) Q.setStack(w, at, any); else if (rnd() < 0.35) Q.dropPot(w); else Q.goTo(w, Math.floor(rnd() * w.N)); for (const q of w.pots) if (rnd() < 0.1) Q.rollPot(w, q); continue; }
    if (w.when[h.path.length ? h.path[h.path.length - 1] : h.to] < Infinity) { const to = Q.refuge(w); if (to < 0) bad.add('nowhere to run'); else if (rnd() >= careless) Q.goTo(w, to); continue; }
    if (h.path.length || w.pots.length || w.due.length) continue;
    const q = Q.nextThing(w, true); if (q && q.wall) { if (q.size && (careless || rnd() < 0.3)) Q.setStack(w, q.wall, rnd() < careless ? any : q.size); continue; }
    const aside = Q.sideTrip(w); if (aside >= 0) { Q.goTo(w, aside); continue; } if (!q) { bad.add('nothing to do'); break; } if (q.bomb >= 0 && q.bomb === h.i) Q.dropPot(w); else Q.goTo(w, q.to);
  }
  if (!w.done) bad.add('it never ended'); if (w.walls.some(q => q.left)) bad.add('a wall was left standing'); if (w.rescued) bad.add('a rock had no safe place by it'); return { bad: [...bad], secs: w.t, gems: w.gems.length, ...w.count }; }"""

wrong = 0
with App() as app:
    for level in (1, 2, 3):
        started, bad, goes, slowest = time.time(), [], 0, 0
        for first in range(1, caves + 1, 250):
            one = app.run(CHECK, [level, first, min(first + 250, caves + 1)]); bad += one['bad']; goes += one['goes']; slowest = max(slowest, one['slowest'])
        ways = app.run(WALLS, [level, min(caves, 500)])
        print(f'level {level}: {caves} caves, {len(bad)} wrong, {(time.time() - started) * 1000 / caves:.0f} ms each, the slowest {slowest:.0f} ms, {goes / caves:.2f} goes each', *bad[:5], sep='\n   ' if bad else '', flush=True); wrong += len(bad); print('   walls:', ways, flush=True)
        for name, careless, random in (('careful', 0, 0), ('random, then careless', 0.5, 60)):
            seen = [app.run(PLAY, [level, seed, careless, random]) for seed in range(1, games + 1)]; bad = [f'seed {i + 1}: {", ".join(one["bad"])}' for i, one in enumerate(seen) if one['bad']]; wrong += len(bad)
            mean = lambda what: sum(one[what] for one in seen) / max(1, games)
            print(f'   {name}: {games} played, {len(bad)} wrong. Each: {mean("secs"):.0f} s, {mean("booms"):.0f} pots, {mean("ouches"):.1f} times caught, {mean("rests"):.1f} rests, {mean("goblins"):.1f} goblins, {mean("gems"):.1f} gems', *bad[:5], sep='\n      ' if bad else '', flush=True)
    if app.errors: print('errors in the page:', *set(app.errors)); wrong += 1
sys.exit(1 if wrong else 0)
