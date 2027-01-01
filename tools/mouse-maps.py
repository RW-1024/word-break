#!/usr/bin/env python3
"""Push and Squeak: makes thousands of mazes and checks each one, then plays some through by program. Nothing is sent anywhere.

    python3 tools/mouse-maps.py             1000 mazes for each number of cats, and 60 games each; a few minutes
    python3 tools/mouse-maps.py 5000 200    5000 mazes and 200 games for each

Each maze: the safe room is shut in, and one push of its crate lets the mouse out; then every cheese can be walked to, or is
behind one crate that flips it out; with no crates at all nothing is shut off; the cats start well away from the door and can't see it.
Each game: first 150 pushes and pulls at random, to shut things in as badly as a child might, then it's played to the end by someone
slow who never looks at the cats. It has to be finished every time.
Needs Python Playwright with Chromium. Ends with an error if anything was wrong."""
import os, sys, time
from playwright.sync_api import sync_playwright

folder = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
mazes = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
games = int(sys.argv[2]) if len(sys.argv) > 2 else 60

CHECK = """([level, from, to]) => { const Q = PushAndSqueak._rules, wrong = [], all = { crates: 0, goes: 0, slowest: 0 };
  for (let seed = from; seed < to; seed++) { const t = performance.now(), map = Q.makeMap(level, seed), bad = text => wrong.push(`level ${level} maze ${seed}: ${text}`); all.slowest = Math.max(all.slowest, performance.now() - t); all.crates += map.crates.length; all.goes += map.goes;
    const w = Q.makeWorld(map, { rnd: Q.random(seed) }), walk = () => Q.spread(w.mouse.to, i => Q.mouseOpen(w, i)), run = secs => { for (let t = 0; t < secs; t += 0.05) { Q.step(w, 0.05); w.cats.forEach(c => { c.state = 'rest'; c.t = 9; }); } };
    if (map.cheeses.length !== [3, 4, 5, 6][level] || map.cats.length !== level || new Set([...map.cheeses, ...map.cats, ...map.crates]).size !== map.cheeses.length + map.cats.length + map.crates.length) bad('the wrong number of things, or two in one place');
    if (walk().list.some(i => map.cell[i] === 0)) bad('the safe room is open');
    for (const i of map.cats) if (Q.sees(w, i, map.plug) || Q.sees(w, i, map.door)) bad('a cat can see the door');
    const bare = Q.spread(map.hole, i => map.cell[i] !== 1); for (let i = 0; i < Q.C * Q.R; i++) if (map.cell[i] !== 1 && bare[i] < 0) { bad('bricks shut somewhere off'); break; }
    run(0.8); Q.goTo(w, map.door); run(2); const d = map.left ? 0 : 2; if (Q.shift(w, d, false) !== 'push') { bad("the door's crate can't be pushed"); continue; } run(1);
    const far = walk(); if (far.list.filter(i => map.cell[i] === 0).length < 60) bad('one push gets it nowhere');
    for (const i of map.cats) if (far[i] < 9) bad('a cat starts ' + far[i] + ' steps from the door');
    for (const i of map.cheeses) { if (far[i] >= 0) continue; const way = Q.wayOut(w, [i]); if (!way) bad("a cheese can't be got"); else if (Q.next(way.crate, way.d) !== i || way.pull) bad('a cheese takes more than one push'); }
  }
  return { wrong: wrong.slice(0, 20), count: wrong.length, ...all }; }"""
PLAY = """([level, seed, mess]) => { const Q = PushAndSqueak._rules, w = Q.makeWorld(Q.makeMap(level, seed), { rnd: Q.random(seed + 1) }), rnd = Q.random(seed + 2), m = w.mouse; let wait = 1, t = 0, moves = 0, cracks = 0;
  while (t < 1500 && w.home.length < w.total) { t += 1 / 30; Q.step(w, 1 / 30); cracks += w.news.filter(n => n.what === 'crack').length; w.news = [];
    if (m.state !== 'on' || m.act || m.to !== m.i || m.path.length) continue;
    if (moves < mess) { const next = Q.beside(w).flatMap(b => [b.push.ok && [b.d, false], b.pull && [b.d, true]]).filter(Boolean); if (next.length && rnd() < 0.7) { Q.shift(w, ...next[Math.floor(rnd() * next.length)]); moves++; continue; }
      const crates = w.crates.filter(c => !c.gone); if (Q.goToCrate(w, crates[Math.floor(rnd() * crates.length)]) === m.i || rnd() < 0.2) { const far = Q.spread(m.i, i => Q.mouseOpen(w, i)).list; Q.goTo(w, far[Math.floor(rnd() * far.length)]); } moves += 0.2; continue; }
    wait -= 1 / 30; if (wait > 0) continue; wait = 1 + rnd() * 1.5; const h = Q.helpFor(w); if (!h) continue;
    if (!h.crate) Q.goTo(w, h.square); else if (m.i !== h.stand) Q.goTo(w, h.stand); else { Q.shift(w, [0, 1, 2, 3].find(d => Q.next(m.i, d) === h.crate.i), h.pull); wait = 0.4; } }
  return { won: w.home.length === w.total, t, caught: w.caught, cracks }; }"""

problems = 0; started = time.time()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(); page = browser.new_page(); page.add_script_tag(path=os.path.join(folder, 'mouse-maze.js')); page.set_default_timeout(0)
    for level in range(4):
        wrong, crates, goes, slowest = 0, 0, 0, 0
        for start in range(0, mazes, 250):
            got = page.evaluate(CHECK, [level, start, min(mazes, start + 250)]); wrong += got['count']; crates += got['crates']; goes += got['goes']; slowest = max(slowest, got['slowest'])
            for line in got['wrong']: print('  WRONG', line)
        problems += wrong; print(f'{level} cats: {mazes} mazes, {wrong} wrong; {crates / mazes:.0f} crates each, {goes / mazes:.1f} goes to make one, the slowest {slowest:.0f} ms', flush=True)
    for mess in (0, 150):
        for level in range(4):
            all_games = [page.evaluate(PLAY, [level, 90001 + 17 * n, mess]) for n in range(games)]; stuck = [90001 + 17 * n for n, game in enumerate(all_games) if not game['won']]; problems += len(stuck)
            middle = lambda key: sorted(game[key] for game in all_games)[len(all_games) // 2]
            print(f"{level} cats, {'after 150 random moves' if mess else 'from the start'}: {games - len(stuck)} of {games} games finished, {middle('t'):.0f} s, caught {middle('caught')} times (most {max(game['caught'] for game in all_games)}), {sum(game['cracks'] for game in all_games)} crates fell to bits" + (f'  NOT FINISHED: {stuck[:9]}' if stuck else ''), flush=True)
    browser.close()
print(f'{problems} problem(s), {time.time() - started:.0f} s'); sys.exit(1 if problems else 0)
