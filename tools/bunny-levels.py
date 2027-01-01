#!/usr/bin/env python3
"""Checks the worlds of Carrots and Cuddles (bunny.js). Nothing is sent anywhere.

    python3 tools/bunny-levels.py          every world: checked, and played 4 times, a few minutes
    python3 tools/bunny-levels.py 20       played 20 times each
    python3 tools/bunny-levels.py 0        only checked

Each world: every place the bunny can land has a way on to the end, every carrot can be reached, and no jump goes on for ever.
Each one played: a made-up child first taps, holds and presses at random for a minute and a half of the game's time; then it goes for the end,
through the same touches as a real finger. It has to get there. Ends with an error if anything was wrong."""
import os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

times = int(sys.argv[1]) if len(sys.argv) > 1 else 4
CHECK = "([level, n]) => { const R = BunnyHop._rules, { way, ...found } = R.check(R.makeWorld(level, n)); return found; }"
PLAY = """([level, world, seed]) => {
  const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); let ended = null;
  BunnyHop.start({ root, level, world, seed, sounds: false, say: () => Promise.resolve(), onDone: r => { ended = r; } }); const s = BunnyHop._st(), m = s.me; cancelAnimationFrame(s.raf); s.silent = true; s.jobs.length = 0;
  let n = seed * 31 + level; const random = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648, bad = new Set(), on = () => BunnyHop._st() === s && s.state === 'play'; let longest = 0, away = 0;
  const go = ms => { for (let t = 0; t < ms && BunnyHop._st() === s; t += 16) { BunnyHop._stepOnly(16); away = ['splash', 'carried'].includes(m.mode) ? away + 16 : 0; longest = Math.max(longest, away); if (!Number.isFinite(m.x + m.y + s.cam.x + s.cam.y + s.zoom)) { bad.add('a place that is not a number'); return; } } };
  const hand = (kind, x, y, id) => BunnyHop._touch(kind, x, y, id), me = () => [(m.x - s.view.l) * s.view.k, (m.y - 46 - s.view.t) * s.view.k];
  for (let i = 0; i < 90 && on(); i++) {
    const [x, y] = random() < .55 ? me() : [random() * s.w, random() * s.hgt]; hand('down', x, y, 1); if (random() < .2) hand('down', random() * s.w, s.hgt - 20, 2); go(random() * 1500); if (random() < .3) hand('move', x + random() * 200 - 100, y, 1); go(40); hand('up', x, y, 1); hand('up', 0, 0, 2); go(random() * 900);
    if (s.press || s.steer || s.others.size) bad.add('a finger that has gone is still counted');
  }
  const wandered = s.falls, from = s.t; let turns = 0;
  for (; on() && turns < 900; turns++) {
    const step = BunnyHop._next(); if (!step) break;
    if (step.press) { const [x, y] = step.press; hand('down', x, y, 1); go(40); if (step.facing !== step.dir) hand('move', x + 34 * step.dir, y, 1); for (let k = 0; k < 800 && on(); k++) { go(16); const now = BunnyHop._next(); if (!now || !now.press || now.good) break; } hand('up', x, y, 1); go(80); }
    else if (step.go) { hand('down', step.go[0], step.go[1], 1); go(50); hand('up', step.go[0], step.go[1], 1); go(250); }
    else go(100);
  }
  if (on()) bad.add(`it never got to the end: at ${(m.x / 80).toFixed(1)}, ${(m.y / 80).toFixed(1)}, ${m.mode}`); const secs = s.t - from, carrots = s.eaten; if (longest > 2050) bad.add(`${longest} ms to be carried back`);
  for (let k = 0; k < 400 && !ended && BunnyHop._st() === s; k++) go(250); if (!ended) bad.add('the ending never ended'); if (BunnyHop._st()) BunnyHop.stop(); root.remove();
  return { bad: [...bad], falls: s.falls, wandered, secs, carrots, of: s.W.carrots.length }; }"""

wrong = 0
with App(screen={'width': 1180, 'height': 788}) as app:
    for level in (1, 2, 3):
        for n, name in enumerate(app.run('level => BunnyHop.worlds(level)', level)):
            found = app.run(CHECK, [level, n]); wrong += len(found['bad'])
            print(f"level {level}, {name}: {found['screens'][0]} x {found['screens'][1]} screens, {found['places']} places, {found['jumps']} jumps on the way (the hardest lands for {found['worst']} of 11 presses), {found['carrots']} carrots, {len(found['bad'])} wrong", *found['bad'][:5], sep='\n   ' if found['bad'] else '', flush=True)
            if not times: continue
            seen = [app.run(PLAY, [level, n, seed]) for seed in range(1, times + 1)]; bad = [f'seed {i + 1}: {", ".join(one["bad"])}' for i, one in enumerate(seen) if one['bad']]; wrong += len(bad); mean = lambda key: sum(one[key] for one in seen) / times
            print(f"   {times} played, {len(bad)} wrong; {mean('falls'):.1f} falls and bumps, {mean('carrots'):.1f} carrots, {mean('secs'):.0f} s from there to the end", *bad[:5], sep='\n   ' if bad else '', flush=True)
    if app.errors: print('errors in the page:', *set(app.errors)); wrong += 1
sys.exit(1 if wrong else 0)
